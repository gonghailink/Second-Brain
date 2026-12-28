// Document template library face (文档模板库面 2026-12-23):
// common templates by category, one-click apply, switch
// decides — basic templates free, higher templates unlock
// by membership tier (admin superset). Catalog is the
// single source; own usage derives from the insert-only
// admin_events ledger (doc_template_applied), tier from
// the account record face. Apply returns a draft skeleton
// (title + sections) and the caller writes the ledger row;
// locked / unknown templates are refused by name, never a
// fake draft. No video templates exist (playback only).
// price=null, sellable=0, purchasable=false until payment opening.
import { planAccountRecordFace } from "./membership-account-record-face-core";
import {
  parseStoredPayload, validStoredCreatedAt,
} from "./membership-stored-payload-core";
import { hasLoneSurrogate } from "../text/chunk";

// Own-enumerable snapshot, read once: an inherited
// role:"admin" / userId must not impersonate an admin
// session nobody authenticated, accessor properties are
// never invoked (a flipping getter could pass the gate
// and vanish at render), and the target is a bounded
// clean code, never unbounded raw text downstream.
function ownData(obj: unknown, key: string): unknown {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return undefined;
  const d = Object.getOwnPropertyDescriptor(obj, key);
  return d && d.enumerable && "value" in d ? d.value : undefined;
}
function cleanCode(v: unknown, max: number): string | null {
  return typeof v === "string" && v.length >= 1 && v.length <= max
    && !hasLoneSurrogate(v) && !/[\u0000-\u001f\u007f]/.test(v) ? v : null;
}
function snapSession(session: unknown) {
  return {
    userId: cleanCode(ownData(session, "userId"), 128),
    role: cleanCode(ownData(session, "role"), 32),
  };
}
function cleanNow(nowMs: number): number {
  return typeof nowMs === "number" && Number.isSafeInteger(nowMs) && nowMs > 0
    ? nowMs : Date.now();
}

type TemplateDb = {
  prepare(sql: string): {
    bind(...args: unknown[]): {
      all<T>(): Promise<{ results?: T[] }>;
    };
  };
};

export const DOC_TEMPLATE_TIER_ORDER = ["free", "entry", "medium", "advanced"] as const;
export type DocTemplateTier = (typeof DOC_TEMPLATE_TIER_ORDER)[number];

export interface DocTemplate {
  template_key: string;
  name_zh: string;
  category: string;
  kind: "document" | "spreadsheet" | "presentation" | "pdf";
  min_tier: DocTemplateTier;
  sections_zh: string[];
}

export const DOC_TEMPLATES: DocTemplate[] = [
  { template_key: "work_report", name_zh: "工作汇报", category: "办公", kind: "document", min_tier: "free",
    sections_zh: ["本期完成", "遇到的问题", "下期计划"] },
  { template_key: "meeting_notes", name_zh: "会议纪要", category: "办公", kind: "document", min_tier: "free",
    sections_zh: ["参会人", "讨论要点", "决定事项", "待办分工"] },
  { template_key: "resume", name_zh: "个人简历", category: "生活", kind: "pdf", min_tier: "free",
    sections_zh: ["个人信息", "工作经历", "技能", "自我评价"] },
  { template_key: "household_ledger", name_zh: "家庭记账表", category: "生活", kind: "spreadsheet", min_tier: "free",
    sections_zh: ["日期", "类别", "收入", "支出", "结余"] },
  { template_key: "project_plan", name_zh: "项目计划书", category: "办公", kind: "document", min_tier: "entry",
    sections_zh: ["目标", "范围", "里程碑", "风险", "验收标准"] },
  { template_key: "sales_quote", name_zh: "销售报价单", category: "经营", kind: "spreadsheet", min_tier: "entry",
    sections_zh: ["客户", "明细", "单价", "数量", "总价", "条款"] },
  { template_key: "study_notes", name_zh: "学习笔记", category: "学习", kind: "document", min_tier: "entry",
    sections_zh: ["主题", "要点", "例子", "疑问", "复习提醒"] },
  { template_key: "business_plan", name_zh: "商业计划演示", category: "经营", kind: "presentation", min_tier: "medium",
    sections_zh: ["市场", "产品", "模式", "财务", "团队", "融资需求"] },
  { template_key: "financial_report", name_zh: "经营财务报表", category: "经营", kind: "spreadsheet", min_tier: "medium",
    sections_zh: ["收入", "成本", "毛利", "费用", "净利", "现金流"] },
  { template_key: "course_outline", name_zh: "课程大纲演示", category: "学习", kind: "presentation", min_tier: "medium",
    sections_zh: ["目标学员", "章节安排", "练习", "考核"] },
  { template_key: "contract_draft", name_zh: "合作合同草稿", category: "经营", kind: "pdf", min_tier: "advanced",
    sections_zh: ["双方信息", "合作内容", "付款方式", "违约责任", "签署"] },
  { template_key: "annual_review", name_zh: "年度总结演示", category: "办公", kind: "presentation", min_tier: "advanced",
    sections_zh: ["年度成果", "数据回顾", "得失分析", "明年目标"] },
];

const tierRank = (t: string | null): number =>
  t === null ? -1 : DOC_TEMPLATE_TIER_ORDER.indexOf(t as DocTemplateTier);

async function resolveTier(
  db: TemplateDb,
  snap: { userId: string | null; role: string | null },
  targetUserId: string | undefined,
  nowMs: number,
) {
  const record: any = await planAccountRecordFace(
    db as never,
    { userId: snap.userId ?? "", role: snap.role ?? "" },
    targetUserId, new Date(nowMs).toISOString());
  const summary = record.ok ? record.summary : null;
  const tier = summary ? (summary.tier_effective_now ?? summary.tier) : null;
  return { record, tier: typeof tier === "string" ? tier : null };
}

export async function planDocTemplateLibraryFace(
  db: TemplateDb,
  session: { userId: string; role: string },
  targetUserId?: string,
  nowMs: number = Date.now(),
) {
  const snap = snapSession(session);
  const target = cleanCode(targetUserId, 128);
  if (targetUserId && !target) {
    return { ok: false as const, reason: "cannot_read_other_user", price: null, sellable: 0, purchasable: false };
  }
  const accountId = target || snap.userId;
  if (!accountId || (snap.role !== "admin" && accountId !== snap.userId)) {
    return { ok: false as const, reason: "cannot_read_other_user", price: null, sellable: 0, purchasable: false };
  }
  const now = cleanNow(nowMs);
  const ceiling = now + 60_000;
  const rows = (
    await db
      .prepare(
        // Stored-face window + payload guard so future /
        // text-time polluted rows cannot eat the LIMIT
        // hiding real usage (JS filtering after cannot
        // recover them); ceiling bind after account.
        `SELECT event, payload, created_at FROM admin_events
          WHERE target_user_id = ? AND event = 'doc_template_applied'
            AND created_at > 0 AND created_at <= ?
            AND length(payload) BETWEEN 1 AND 16384
          ORDER BY created_at ASC, rowid ASC LIMIT 5000`,
      )
      .bind(accountId, ceiling)
      .all<Record<string, unknown>>()
  ).results ?? [];
  const useByKey = new Map<string, { count: number; last: number }>();
  for (const row of rows) {
    const createdAt = ownData(row, "created_at");
    if (!validStoredCreatedAt(createdAt, now)) continue;
    const payload = ownData(row, "payload");
    const p = parseStoredPayload(
      typeof payload === "string" ? payload : "");
    if (!p) continue;
    const key = typeof p.template_key === "string" ? p.template_key : "";
    if (!DOC_TEMPLATES.some((t) => t.template_key === key)) continue;
    const prev = useByKey.get(key);
    useByKey.set(key, {
      count: (prev?.count ?? 0) + 1,
      last: Math.max(prev?.last ?? 0, createdAt),
    });
  }

  const { record, tier } = await resolveTier(
    db, snap, target ?? undefined, now);
  const isAdmin = snap.role === "admin";
  const rank = tierRank(tier);
  const templates = DOC_TEMPLATES.map((t) => {
    const unlocked = isAdmin || (rank >= 0 && rank >= tierRank(t.min_tier));
    const use = useByKey.get(t.template_key);
    return {
      template_key: t.template_key,
      name_zh: t.name_zh,
      category: t.category,
      kind: t.kind,
      min_tier: t.min_tier,
      unlocked,
      locked_reason: unlocked ? null
        : rank < 0 ? "tier_unknown" : "template_tier_locked",
      sections_zh: unlocked ? t.sections_zh : [],
      use_count: use?.count ?? 0,
      last_used_at: use?.last ?? null,
    };
  }).sort((a, b) =>
    b.use_count - a.use_count ||
    Number(b.unlocked) - Number(a.unlocked) ||
    a.template_key.localeCompare(b.template_key));

  const catMap = new Map<string, { count: number; unlocked: number }>();
  for (const t of templates) {
    const c = catMap.get(t.category) ?? { count: 0, unlocked: 0 };
    c.count += 1;
    if (t.unlocked) c.unlocked += 1;
    catMap.set(t.category, c);
  }
  const categories = [...catMap.entries()]
    .map(([category, c]) => ({ category, count: c.count, unlocked_count: c.unlocked }))
    .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category));
  const unlockedCount = templates.filter((t) => t.unlocked).length;
  return {
    ok: true as const,
    account_id: accountId,
    scope: isAdmin && accountId !== snap.userId ? "admin_panel" : "session_user",
    current_tier: tier,
    current_tier_zh: record.ok ? record.current_tier_zh : "档位未知",
    templates,
    categories,
    total_count: templates.length,
    unlocked_count: unlockedCount,
    locked_count: templates.length - unlockedCount,
    summary_zh: `模板${templates.length}个 · 可用${unlockedCount} · 未解锁${templates.length - unlockedCount}`,
    price: null,
    sellable: 0,
    purchasable: false,
  };
}

// One-click apply decision: pure gate over the face's tier
// truth. Caller writes doc_template_applied on ok only.
export async function planDocTemplateApply(
  db: TemplateDb,
  session: { userId: string; role: string },
  templateKey: string,
  nowMs: number = Date.now(),
) {
  const key = cleanCode(templateKey, 128);
  const tpl = key
    ? DOC_TEMPLATES.find((t) => t.template_key === key) : undefined;
  if (!tpl) {
    return { ok: false as const, reason: "unknown_template", price: null, sellable: 0, purchasable: false };
  }
  const snap = snapSession(session);
  const { tier } = await resolveTier(db, snap, undefined, cleanNow(nowMs));
  const isAdmin = snap.role === "admin";
  const rank = tierRank(tier);
  if (!isAdmin && rank < 0) {
    return { ok: false as const, reason: "tier_unknown", price: null, sellable: 0, purchasable: false };
  }
  if (!isAdmin && rank < tierRank(tpl.min_tier)) {
    return {
      ok: false as const, reason: "template_tier_locked",
      min_tier: tpl.min_tier, current_tier: tier, price: null, sellable: 0, purchasable: false,
    };
  }
  return {
    ok: true as const,
    template_key: tpl.template_key,
    name_zh: tpl.name_zh,
    category: tpl.category,
    kind: tpl.kind,
    draft: {
      title_zh: tpl.name_zh,
      sections_zh: tpl.sections_zh,
      body_zh: tpl.sections_zh.map((s) => `## ${s}\n`).join("\n"),
    },
    price: null,
    sellable: 0,
    purchasable: false,
  };
}
