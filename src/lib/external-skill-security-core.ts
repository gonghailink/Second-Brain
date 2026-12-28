// External skill security face （外部技能安全审查面
// 2026-12-23): 掌舵人警告 Skill.sh 的 Skill 被黑客注入
// 偷窃功能——Skill.sh / skills.sh 来源一律黑名单拒绝，
// 清单全过也不放行。只认官方仓白名单（GitHub 官方
// owner/repo 精确匹配，仿冒域名不算），未知来源一律
// 待审查不自动放行；白名单来源也要装前审查清单全过
// 才许装。审查结果落 admin_events 账本
// (external_skill_reviewed)，面只读本人（管理员可审计）。
// price=null, purchasable=false.
export const SKILL_BLACKLIST_HOSTS = ["skill.sh", "skills.sh"] as const;

// Official skill sources: exact github owner (any repo of
// the official org) or owner/repo pairs verified 2026-12-23
// from the 五一同学 X post links (all github.com).
export const OFFICIAL_SKILL_SOURCES = [
  { owner: "anthropics", repo: "skills", label_zh: "Anthropic 官方技能仓" },
  { owner: "remotion-dev", repo: "skills", label_zh: "Remotion 官方技能仓" },
  { owner: "obra", repo: "superpowers", label_zh: "Superpowers 技能仓" },
  { owner: "coreyhaines31", repo: "marketingskills", label_zh: "营销技能仓" },
] as const;

export const SKILL_REVIEW_CHECKLIST = [
  { key: "source_official", label_zh: "来源是官方仓白名单" },
  { key: "code_read", label_zh: "技能代码/说明已通读" },
  { key: "no_credential_access", label_zh: "不读密码/令牌/密钥" },
  { key: "no_network_exfil", label_zh: "不向外发送数据" },
  { key: "no_obfuscation", label_zh: "无混淆/加密载荷" },
  { key: "license_checked", label_zh: "许可证已核" },
  { key: "version_pinned", label_zh: "版本已钉住可回滚" },
] as const;

export type SkillSourceKind = "official" | "blacklisted" | "unknown" | "invalid";

export function classifySkillSource(sourceUrl: unknown): {
  kind: SkillSourceKind; host: string | null; owner: string | null;
  repo: string | null;
} {
  let url: URL;
  try {
    url = new URL(String(sourceUrl ?? ""));
  } catch {
    return { kind: "invalid", host: null, owner: null, repo: null };
  }
  if (url.protocol !== "https:") {
    return { kind: "invalid", host: url.hostname || null, owner: null, repo: null };
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if ((SKILL_BLACKLIST_HOSTS as readonly string[]).some(
    (b) => host === b || host.endsWith(`.${b}`))) {
    return { kind: "blacklisted", host, owner: null, repo: null };
  }
  if (host === "github.com") {
    const parts = url.pathname.split("/").filter(Boolean);
    const owner = (parts[0] ?? "").toLowerCase();
    const repo = (parts[1] ?? "").toLowerCase().replace(/\.git$/, "");
    if (OFFICIAL_SKILL_SOURCES.some(
      (s) => s.owner === owner && s.repo === repo)) {
      return { kind: "official", host, owner, repo };
    }
    return { kind: "unknown", host, owner: owner || null, repo: repo || null };
  }
  return { kind: "unknown", host, owner: null, repo: null };
}

export function reviewExternalSkill(input: {
  source_url?: unknown;
  checklist?: Record<string, unknown> | null;
}) {
  const src = classifySkillSource(input.source_url);
  const checklist = input.checklist ?? {};
  const missing = SKILL_REVIEW_CHECKLIST
    .filter((c) => checklist[c.key] !== true)
    .map((c) => c.key);
  const base = {
    source_kind: src.kind, host: src.host, owner: src.owner, repo: src.repo,
    missing_checks: missing, price: null, purchasable: false,
  };
  if (src.kind === "invalid") {
    return { ok: false as const, reason: "invalid_source_url",
      verdict: "rejected_invalid", install_allowed: false, ...base };
  }
  if (src.kind === "blacklisted") {
    // 黑名单硬拒：清单全过也不放行（注入偷窃功能前科）。
    return { ok: false as const, reason: "skill_sh_blacklisted",
      verdict: "rejected_blacklist", install_allowed: false, ...base };
  }
  if (src.kind === "unknown") {
    return { ok: false as const, reason: "source_not_whitelisted",
      verdict: "held", install_allowed: false, ...base };
  }
  if (missing.length > 0) {
    return { ok: false as const, reason: "checklist_incomplete",
      verdict: "held", install_allowed: false, ...base };
  }
  return { ok: true as const, reason: null,
    verdict: "allowed", install_allowed: true, ...base };
}

// Brain226: both external-skill ledger faces (reviewed here, fusion
// judged in the sibling core) JSON.parsed every stored payload
// unbounded — up to 5000 rows per face read, so one polluted row
// could nest thousands deep inside an unknown field and hand the
// parser a depth bomb on every face load, and a "null" payload
// crashed the loop outright (p.verdict on null). The producer
// writes one flat verdict record. Bound the raw text and scan
// bracket depth before parsing (brackets inside strings/escapes
// do not count); anything else reads as a corrupt row, skipped
// exactly like unparseable JSON, never faked into a verdict.
export const EXTERNAL_SKILL_LEDGER_MAX_PAYLOAD_CHARS = 16_384;
export const EXTERNAL_SKILL_LEDGER_MAX_DEPTH = 8;

export function parseExternalSkillLedgerPayload(
  payload: unknown,
): Record<string, unknown> | null {
  if (typeof payload !== "string" ||
      payload.length > EXTERNAL_SKILL_LEDGER_MAX_PAYLOAD_CHARS) {
    return null;
  }
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (const ch of payload) {
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{" || ch === "[") {
      depth += 1;
      if (depth > EXTERNAL_SKILL_LEDGER_MAX_DEPTH) return null;
    } else if (ch === "}" || ch === "]") {
      depth -= 1;
    }
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(payload);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return null;
  }
  return parsed as Record<string, unknown>;
}

type SecurityDb = {
  prepare(sql: string): {
    bind(...args: unknown[]): {
      all<T>(): Promise<{ results?: T[] }>;
    };
  };
};

export async function planExternalSkillSecurityFace(
  db: SecurityDb,
  session: { userId: string; role: string },
  targetUserId?: string,
) {
  const accountId = targetUserId || session.userId;
  if (session.role !== "admin" && accountId !== session.userId) {
    return { ok: false as const, reason: "cannot_read_other_user", price: null };
  }
  const rows = (
    await db
      .prepare(
        `SELECT event, payload, created_at FROM admin_events
          WHERE target_user_id = ?
            AND event = 'external_skill_reviewed'
          ORDER BY created_at ASC, rowid ASC LIMIT 5000`,
      )
      .bind(accountId)
      .all<{ event: string; payload: string; created_at: number }>()
  ).results ?? [];
  const counts = { allowed: 0, rejected_blacklist: 0, held: 0 };
  const reviews: { source_url: string; verdict: string; created_at: number }[] = [];
  for (const row of rows) {
    const p = parseExternalSkillLedgerPayload(row.payload);
    if (p === null) continue; // corrupt ledger row skipped, never faked
    const verdict = typeof p.verdict === "string" ? p.verdict : "";
    if (verdict === "allowed") counts.allowed += 1;
    else if (verdict === "rejected_blacklist") counts.rejected_blacklist += 1;
    else if (verdict === "held" || verdict === "rejected_invalid") counts.held += 1;
    else continue;
    reviews.push({
      source_url: typeof p.source_url === "string" ? p.source_url : "",
      verdict, created_at: row.created_at,
    });
  }
  return {
    ok: true as const,
    blacklist_hosts: [...SKILL_BLACKLIST_HOSTS],
    official_sources: OFFICIAL_SKILL_SOURCES.map((s) => ({
      owner: s.owner, repo: s.repo, label_zh: s.label_zh,
      url: `https://github.com/${s.owner}/${s.repo}`,
    })),
    checklist: SKILL_REVIEW_CHECKLIST.map((c) => ({ ...c })),
    review_counts: counts,
    reviews: reviews.slice(-50),
    price: null, purchasable: false,
  };
}
