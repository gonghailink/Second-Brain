// taskcenter_proto.mjs — 任务中心本地样机纯逻辑 (S5 liudi-taskcenter-proto-s5-1227)
// 照 taskcenter-build-20261227.md 五步的本地样机面: 不改仓内本体、不部署、不接后端。
// 档位口径冲突未裁: tier_mode=pending 双报, 不自裁。
export const STATES = ["todo", "doing", "review", "done", "blocked"];
export const STATE_LABELS = { todo: "待办", doing: "在制", review: "待验收", done: "已完成", blocked: "卡点" };
export const TRANSITIONS = {
  todo: ["doing", "blocked"],
  doing: ["review", "blocked", "todo"],
  review: ["done", "doing", "blocked"],
  done: ["todo"],
  blocked: ["todo", "doing"],
};
export const DOORPLATE_ID = "cockpit-membership-task-center-head";
export const CONTAINER_ID = "cockpit-membership-task-center";
export const MSG_ID = "cockpit-membership-task-center-msg";

export function createStore() { return { seq: 0, tasks: [] }; }

export function addTask(store, title, state = "todo") {
  if (!title || !String(title).trim()) throw new Error("title_required");
  if (!STATES.includes(state)) throw new Error("bad_state:" + state);
  const task = { id: "t" + (++store.seq), title: String(title).trim(), state };
  store.tasks.push(task);
  return task;
}
export function findTask(store, id) {
  const t = store.tasks.find((x) => x.id === id);
  if (!t) throw new Error("task_not_found:" + id);
  return t;
}
export function updateTask(store, id, patch = {}) {
  const t = findTask(store, id);
  if (patch.title !== undefined) {
    if (!String(patch.title).trim()) throw new Error("title_required");
    t.title = String(patch.title).trim();
  }
  return t;
}
export function removeTask(store, id) {
  const i = store.tasks.findIndex((x) => x.id === id);
  if (i < 0) throw new Error("task_not_found:" + id);
  return store.tasks.splice(i, 1)[0];
}
export function transition(store, id, next) {
  const t = findTask(store, id);
  if (!STATES.includes(next)) throw new Error("bad_state:" + next);
  if (!TRANSITIONS[t.state].includes(next)) throw new Error(`illegal_transition:${t.state}->${next}`);
  t.state = next;
  return t;
}
export function counts(store) {
  const c = Object.fromEntries(STATES.map((s) => [s, 0]));
  for (const t of store.tasks) c[t.state]++;
  c.total = store.tasks.length;
  return c;
}
// 语音意图落点: task_center 意图 -> 新门牌锚点 (施工单第4步), 非任务意图不落此门牌
export function voiceIntent(text) {
  const s = String(text || "");
  if (/任务中心|我的任务|任务列表|看任务/.test(s))
    return { intent: "task_center", anchor: DOORPLATE_ID, container: CONTAINER_ID, action: "open" };
  if (/新建任务|加个任务|添加任务/.test(s))
    return { intent: "task_center", anchor: DOORPLATE_ID, container: CONTAINER_ID, action: "create" };
  return { intent: null, anchor: null, container: null, action: null };
}
// 档位双报: pending 时两口径并列, locked 判定不自裁 (null)
export function tierReport(tierMode = "pending", userTier = "free") {
  const skeleton = { source: "five_centers_skeleton", level: "free", default: "on", minTier: "free" };
  const entitlement = { source: "entitlement.js:56", level: "advanced", minTier: "medium", minTierStatus: "draft" };
  if (tierMode === "pending")
    return { tier_mode: "pending", ruling: "pending_commander", skeleton, entitlement, locked: null, price: null, sellable: 0 };
  if (tierMode === "free") return { tier_mode: "free", skeleton, entitlement, locked: false, price: null, sellable: 0 };
  if (tierMode === "advanced") {
    const rank = { free: 0, entry: 1, medium: 2, advanced: 3 };
    return { tier_mode: "advanced", skeleton, entitlement, locked: (rank[userTier] ?? 0) < rank.medium, price: null, sellable: 0 };
  }
  throw new Error("bad_tier_mode:" + tierMode);
}
// 响应校验 fail-closed (施工单第3步形态): price 非 null / counts 对不上 / locked 带标题 -> 整单拒绝
export function validateResponse(resp) {
  if (!resp || typeof resp !== "object") return { ok: false, reason: "not_object" };
  if (resp.price !== null) return { ok: false, reason: "price_not_null" };
  const buckets = resp.buckets || {};
  for (const s of STATES) if (!Array.isArray(buckets[s])) return { ok: false, reason: "missing_bucket:" + s };
  const c = resp.counts || {};
  for (const s of STATES) if (c[s] !== buckets[s].length) return { ok: false, reason: "count_mismatch:" + s };
  if (resp.locked && STATES.some((s) => buckets[s].some((t) => t && t.title)))
    return { ok: false, reason: "locked_with_titles" };
  return { ok: true, reason: "ok" };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let n = 0; const ok = (cond, name) => { if (!cond) { console.error("FAIL", name); process.exit(1); } n++; };
  const throws = (fn, name) => { try { fn(); } catch { n++; return; } console.error("FAIL(no throw)", name); process.exit(1); };
  const s = createStore();
  const a = addTask(s, "写样机"); ok(a.state === "todo" && a.id === "t1", "add_default_todo");
  const b = addTask(s, "等裁定", "blocked"); ok(b.state === "blocked", "add_blocked");
  throws(() => addTask(s, "  "), "empty_title_rejected");
  throws(() => addTask(s, "x", "nope"), "bad_state_rejected");
  transition(s, a.id, "doing"); ok(a.state === "doing", "todo_to_doing");
  transition(s, a.id, "review"); transition(s, a.id, "done"); ok(a.state === "done", "doing_review_done");
  throws(() => transition(s, a.id, "doing"), "done_to_doing_illegal");
  transition(s, a.id, "todo"); ok(a.state === "todo", "done_reopen_todo");
  transition(s, b.id, "doing"); ok(b.state === "doing", "blocked_to_doing");
  updateTask(s, a.id, { title: "写样机v2" }); ok(a.title === "写样机v2", "update_title");
  throws(() => updateTask(s, "t99", { title: "x" }), "update_missing_rejected");
  const c = counts(s); ok(c.total === 2 && c.todo === 1 && c.doing === 1 && c.done === 0, "counts_five_states");
  removeTask(s, b.id); ok(counts(s).total === 1, "remove_task");
  throws(() => removeTask(s, b.id), "remove_twice_rejected");
  const v = voiceIntent("打开我的任务中心"); ok(v.intent === "task_center" && v.anchor === DOORPLATE_ID, "voice_open_anchor");
  ok(voiceIntent("新建任务").action === "create", "voice_create");
  ok(voiceIntent("今天天气").intent === null, "voice_non_task_null");
  const tr = tierReport("pending"); ok(tr.locked === null && tr.skeleton.level === "free" && tr.entitlement.minTier === "medium" && tr.price === null && tr.sellable === 0, "tier_pending_dual_report");
  ok(tierReport("free").locked === false, "tier_free_unlocked");
  ok(tierReport("advanced", "free").locked === true && tierReport("advanced", "medium").locked === false, "tier_advanced_gate");
  const good = { price: null, locked: false, buckets: { todo: [{ title: "a" }], doing: [], review: [], done: [], blocked: [] }, counts: { todo: 1, doing: 0, review: 0, done: 0, blocked: 0 } };
  ok(validateResponse(good).ok, "validate_good");
  ok(!validateResponse({ ...good, price: 100 }).ok, "validate_price_rejected");
  ok(!validateResponse({ ...good, counts: { ...good.counts, todo: 2 } }).ok, "validate_count_mismatch_rejected");
  ok(!validateResponse({ ...good, locked: true }).ok, "validate_locked_titles_rejected");
  console.log(`selftest ok ${n} states=${STATES.length} tier_mode=pending sellable=0`);
}
