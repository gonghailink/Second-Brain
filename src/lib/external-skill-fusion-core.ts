// External skill fusion list face （融合清单面 2026-12-23):
// 掌舵人令——问六弟想融合哪些、加上自己喜欢/需要的
// 一起融合，注意别重复。外部技能装进超级 Skill 前先
// 过融合登记判定：同一技能已融合=重复拒；同一能力
// 已有器官=重复拒（融合不重复，只收最强），除非
// 明说合并入已有器官，或更强且明说替换；未审查
// 待定，Skill.sh 黑名单硬拒。判定落 admin_events
// 账本 (external_skill_fusion_judged)，面从账本派生
// 去重清单，只读本人（管理员可审计）。
// price=null, purchasable=false.
import {
  classifySkillSource,
  parseExternalSkillLedgerPayload,
} from "./external-skill-security-core";

export function normalizeSkillKey(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().toLowerCase()
    .replace(/[\s_]+/g, "-").replace(/^-+|-+$/g, "")
    .replace(/[^a-z0-9-]/g, "");
}

export type FusionEntry = {
  skill_key: string;
  capability_key: string;
  source_url?: string;
  verdict?: string;
};

const ENTRY_VERDICTS = new Set(["fuse_new", "merge_into", "replace_existing"]);

export function decideSkillFusion(
  input: {
    skill_key?: unknown;
    capability_key?: unknown;
    source_url?: unknown;
    reviewed?: unknown;
    merge?: unknown;
    replaces_existing?: unknown;
    strength?: unknown;
    existing_strength?: unknown;
  },
  existing: FusionEntry[],
) {
  const skillKey = normalizeSkillKey(input.skill_key);
  const capabilityKey = normalizeSkillKey(input.capability_key);
  const base = {
    skill_key: skillKey || null,
    capability_key: capabilityKey || null,
    duplicate_of: null as string | null,
    merge_target: null as string | null,
    price: null, purchasable: false,
  };
  if (!skillKey) {
    return { ok: false as const, reason: "invalid_skill_key",
      verdict: "rejected_invalid", ...base };
  }
  if (!capabilityKey) {
    return { ok: false as const, reason: "invalid_capability_key",
      verdict: "rejected_invalid", ...base };
  }
  const src = classifySkillSource(input.source_url);
  if (src.kind === "blacklisted") {
    return { ok: false as const, reason: "skill_sh_blacklisted",
      verdict: "rejected_blacklist", ...base };
  }
  if (src.kind === "invalid") {
    return { ok: false as const, reason: "invalid_source_url",
      verdict: "rejected_invalid", ...base };
  }
  if (input.reviewed !== true) {
    return { ok: false as const, reason: "not_reviewed",
      verdict: "held_unreviewed", ...base };
  }
  const entries = existing.filter((e) => ENTRY_VERDICTS.has(e.verdict ?? ""));
  const sameSkill = entries.find(
    (e) => normalizeSkillKey(e.skill_key) === skillKey);
  if (sameSkill) {
    return { ok: false as const, reason: "already_fused",
      verdict: "duplicate_skill",
      ...base, duplicate_of: normalizeSkillKey(sameSkill.skill_key) };
  }
  const sameCapability = entries.find(
    (e) => normalizeSkillKey(e.capability_key) === capabilityKey);
  if (sameCapability) {
    const target = normalizeSkillKey(sameCapability.skill_key);
    if (input.merge === true) {
      return { ok: true as const, reason: null, verdict: "merge_into",
        ...base, merge_target: target };
    }
    const strength = typeof input.strength === "number" ? input.strength : NaN;
    const existingStrength = typeof input.existing_strength === "number"
      ? input.existing_strength : NaN;
    if (input.replaces_existing === true
      && Number.isFinite(strength) && Number.isFinite(existingStrength)
      && strength > existingStrength) {
      return { ok: true as const, reason: null, verdict: "replace_existing",
        ...base, merge_target: target };
    }
    // 融合不重复，只收最强：同能力已有器官，不再收弱者。
    return { ok: false as const, reason: "capability_already_fused",
      verdict: "duplicate_capability", ...base, duplicate_of: target };
  }
  return { ok: true as const, reason: null, verdict: "fuse_new", ...base };
}

type FusionDb = {
  prepare(sql: string): {
    bind(...args: unknown[]): {
      all<T>(): Promise<{ results?: T[] }>;
    };
  };
};

export async function loadSkillFusionLedger(
  db: FusionDb, accountId: string,
): Promise<{ entries: FusionEntry[]; counts: Record<string, number> }> {
  const rows = (
    await db
      .prepare(
        `SELECT event, payload, created_at FROM admin_events
          WHERE target_user_id = ?
            AND event = 'external_skill_fusion_judged'
          ORDER BY created_at ASC, rowid ASC LIMIT 5000`,
      )
      .bind(accountId)
      .all<{ event: string; payload: string; created_at: number }>()
  ).results ?? [];
  const bySkill = new Map<string, FusionEntry>();
  const counts = { fused: 0, merged: 0, replaced: 0,
    duplicate_blocked: 0, held: 0, rejected: 0 };
  for (const row of rows) {
    // Brain226: bounded/depth-scanned parse shared with the
    // security ledger face; corrupt rows skipped, never faked.
    const p = parseExternalSkillLedgerPayload(row.payload);
    if (p === null) continue;
    const verdict = typeof p.verdict === "string" ? p.verdict : "";
    const skillKey = normalizeSkillKey(p.skill_key);
    const capabilityKey = normalizeSkillKey(p.capability_key);
    if (verdict === "duplicate_skill" || verdict === "duplicate_capability") {
      counts.duplicate_blocked += 1;
      continue;
    }
    if (verdict === "held_unreviewed") { counts.held += 1; continue; }
    if (verdict.startsWith("rejected")) { counts.rejected += 1; continue; }
    if (!ENTRY_VERDICTS.has(verdict) || !skillKey || !capabilityKey) continue;
    if (verdict === "replace_existing") {
      // Stronger organ replaces the capability's old entry.
      for (const [k, e] of bySkill) {
        if (normalizeSkillKey(e.capability_key) === capabilityKey) {
          bySkill.delete(k);
        }
      }
      counts.replaced += 1;
    }
    if (verdict === "merge_into") counts.merged += 1;
    bySkill.set(skillKey, {
      skill_key: skillKey, capability_key: capabilityKey,
      source_url: typeof p.source_url === "string" ? p.source_url : "",
      verdict,
    });
  }
  const entries = [...bySkill.values()];
  counts.fused = entries.length;
  return { entries, counts };
}

export async function planSkillFusionFace(
  db: FusionDb,
  session: { userId: string; role: string },
  targetUserId?: string,
) {
  const accountId = targetUserId || session.userId;
  if (session.role !== "admin" && accountId !== session.userId) {
    return { ok: false as const, reason: "cannot_read_other_user", price: null };
  }
  const { entries, counts } = await loadSkillFusionLedger(db, accountId);
  return {
    ok: true as const,
    entries,
    capabilities: [...new Set(entries.map((e) => e.capability_key))],
    counts,
    rule_zh: "融合不重复，只收最强；同技能/同能力重复拒，合并入已有或更强替换须明说",
    price: null, purchasable: false,
  };
}
