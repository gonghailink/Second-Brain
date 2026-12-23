// Five-face overview navigation (AI创作中心五面总览导航
// 2026-12-23, LIUDI108): skill / data / creation / task /
// member faces each landed as its own cockpit face, but the
// user had no one entry answering "五面各有多少、哪面要我
// 处理". This core aggregates the faces' own results only —
// counts are read from each face's single source, never
// recomputed here. A face that is not wired yet (skill) or
// malformed stays honestly unavailable with count=null,
// never a fabricated zero. price=null, purchasable=false.
type FaceResult = Record<string, unknown> | null | undefined;

const intOrNull = (v: unknown): number | null =>
  typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : null;
const strOr = (v: unknown, fallback: string): string =>
  typeof v === "string" && v.length > 0 ? v : fallback;

function entry(base: Record<string, unknown>, r: FaceResult,
  count: number | null, attention: number, summary: string,
  notWiredReason: string) {
  const available = !!r && count !== null;
  return {
    ...base,
    available,
    count: available ? count : null,
    attention: available ? attention : 0,
    summary_zh: available ? summary : "暂未接通",
    reason: available ? null : r ? "face_result_malformed" : notWiredReason,
  };
}

export function buildFiveFaceOverview(input: {
  skill?: FaceResult; data?: FaceResult; creation?: FaceResult;
  task?: FaceResult; member?: FaceResult;
}) {
  const s = input.skill, d = input.data, c = input.creation,
    t = input.task, m = input.member;
  const taskCounts = (t?.counts ?? {}) as Record<string, unknown>;
  const scheduled = intOrNull(taskCounts.scheduled);
  const running = intOrNull(taskCounts.running);
  const awaiting = intOrNull(taskCounts.awaiting_decision);
  const taskTotal = scheduled !== null && running !== null && awaiting !== null
    ? scheduled + running + awaiting : null;

  const faces = [
    entry({ face: "skill", label_zh: "技能中心", column: "membership-switch",
      method: "skill_center", anchor: "cockpit-membership-skill-center-head",
      count_zh: "个技能" }, s,
      intOrNull(s?.total_count ?? s?.skill_count),
      intOrNull(s?.dusty_count) ?? 0,
      strOr(s?.summary_zh, "技能中心"), "skill_center_not_wired"),
    entry({ face: "data", label_zh: "数据中心", column: "membership-switch",
      method: "data_center", anchor: "cockpit-membership-data-center-head",
      count_zh: "个生效数据包" }, d,
      intOrNull(d?.active_pack_count),
      intOrNull(d?.expired_pack_count) ?? 0,
      strOr(d?.summary_zh, "数据中心"), "data_center_not_wired"),
    entry({ face: "creation", label_zh: "创作中心", column: "membership-switch",
      method: "creation_center", anchor: "cockpit-membership-creation-center-head",
      count_zh: "件创作" }, c,
      intOrNull(c?.total_count), 0,
      strOr(c?.summary_zh, "创作中心"), "creation_center_not_wired"),
    entry({ face: "task", label_zh: "任务中心", column: "erp",
      method: "task_center", anchor: "cockpit-erp-wrap",
      count_zh: "件任务" }, t, taskTotal,
      (awaiting ?? 0) + (intOrNull(t?.unread_notifications ?? t?.unread_count) ?? 0),
      taskTotal !== null
        ? `定时${scheduled} · 正在跑${running} · 等拍板${awaiting}` : "任务中心",
      "task_center_not_wired"),
    entry({ face: "member", label_zh: "会员中心", column: "membership-switch",
      method: "member_center", anchor: "cockpit-membership-member-center-head",
      count_zh: "个开关已开" }, m,
      intOrNull(m?.switch_on_count), 0,
      strOr(m?.summary_zh, "会员中心"), "member_center_not_wired"),
  ];
  const attention = faces.reduce((a, f) => a + f.attention, 0);
  const available = faces.filter((f) => f.available).length;
  return {
    ok: true as const,
    faces,
    available_count: available,
    attention_total: attention,
    summary_zh: `五面已接通${available}面` +
      (attention ? ` · ${attention}件待留意` : " · 无待处理"),
    price: null,
    purchasable: false,
  };
}
