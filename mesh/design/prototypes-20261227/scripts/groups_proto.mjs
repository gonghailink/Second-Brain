// groups_proto.mjs — 驾驶舱内部两群本地样机纯逻辑（2026-12-27 S3）
// 照 wiki/groups-build-20261227.md 六步：日常群/开发群分离、成员列表、
// 默认只看、@成员才回话、有情况才报、James 全可见可发言、两兄弟双群在位。
// 纯逻辑：不联网、不落库、不接后端；sellable=0、charging=false、开关默认关。

export const GROUPS = Object.freeze({
  daily: Object.freeze({ id: "daily", name: "日常群", purpose: "掌舵人主持看全局" }),
  dev: Object.freeze({ id: "dev", name: "开发群", purpose: "专走开发通讯" }),
});

// 成员：James 全可见可发言；两兄弟双群在位；引擎成员默认关（开关面裁后开）。
export const MEMBERS = Object.freeze([
  Object.freeze({ id: "james", name: "James（掌舵人）", role: "host", groups: ["daily", "dev"], canSpeak: true, seesAll: true }),
  Object.freeze({ id: "deeprhys", name: "DeepRhys（指挥官）", role: "brother", groups: ["daily", "dev"], canSpeak: true, seesAll: false }),
  Object.freeze({ id: "liudi", name: "六弟", role: "brother", groups: ["daily", "dev"], canSpeak: true, seesAll: false }),
  Object.freeze({ id: "strategist", name: "军师引擎", role: "engine", groups: ["daily", "dev"], canSpeak: false, seesAll: false, switchDefault: "off" }),
]);

export function membersOf(groupId) {
  if (!GROUPS[groupId]) return [];
  return MEMBERS.filter((m) => m.groups.includes(groupId));
}

export function canView(memberId, groupId) {
  const m = MEMBERS.find((x) => x.id === memberId);
  if (!m || !GROUPS[groupId]) return false;
  return m.seesAll || m.groups.includes(groupId);
}

export function canSpeak(memberId, groupId) {
  const m = MEMBERS.find((x) => x.id === memberId);
  if (!m || !canView(memberId, groupId)) return false;
  return m.canSpeak === true; // 引擎开关默认关 -> 不可发言
}

// 解析 @点名：返回被点名成员 id 列表（只认本群成员）
export function parseMentions(text, groupId) {
  const ids = new Set(membersOf(groupId).map((m) => m.id));
  const out = [];
  for (const hit of String(text ?? "").matchAll(/@([a-z0-9_-]+)/gi)) {
    const id = hit[1].toLowerCase();
    if (ids.has(id) && !out.includes(id)) out.push(id);
  }
  return out;
}

// 群规判定：默认只看；@点名谁谁可回话，未点名静默；有情况（incident）才主动报。
export function decideReply({ groupId, authorId, text, incident = false }) {
  if (!GROUPS[groupId]) return { ok: false, reason: "unknown_group", responders: [] };
  if (!canSpeak(authorId, groupId)) return { ok: false, reason: "author_cannot_speak", responders: [] };
  const mentions = parseMentions(text, groupId).filter((id) => id !== authorId);
  const responders = mentions.filter((id) => canSpeak(id, groupId));
  if (responders.length > 0) return { ok: true, reason: "mentioned", responders };
  if (incident) return { ok: true, reason: "incident_report", responders: membersOf(groupId).filter((m) => m.role === "brother").map((m) => m.id) };
  return { ok: true, reason: "default_watch_only", responders: [] };
}

// 两群消息隔离：消息只进所属群，跨群投递拒绝。
export function routeMessage({ groupId, authorId, text }) {
  if (!GROUPS[groupId]) return { ok: false, reason: "unknown_group" };
  if (!canSpeak(authorId, groupId)) return { ok: false, reason: "author_cannot_speak" };
  return { ok: true, deliveredTo: groupId, visibleTo: membersOf(groupId).map((m) => m.id) };
}

export const PROTO_META = Object.freeze({
  sellable: 0, charging: false, backendConnected: false, deployed: false,
  switchDefault: "off", adminOnly: true, separateFromMatrixSocial: true,
});

function selftest() {
  let pass = 0, total = 0;
  const check = (name, cond) => { total++; if (cond) pass++; else console.error("FAIL", name); };
  // 成员面
  check("daily members>=4", membersOf("daily").length >= 4);
  check("dev members>=4", membersOf("dev").length >= 4);
  check("james sees daily", canView("james", "daily"));
  check("james sees dev", canView("james", "dev"));
  check("james speaks daily", canSpeak("james", "daily"));
  check("james speaks dev", canSpeak("james", "dev"));
  check("brothers both groups", canSpeak("deeprhys", "daily") && canSpeak("deeprhys", "dev") && canSpeak("liudi", "daily") && canSpeak("liudi", "dev"));
  check("engine switch off cannot speak", !canSpeak("strategist", "daily") && !canSpeak("strategist", "dev"));
  check("unknown member cannot view", !canView("nobody", "daily"));
  check("unknown group empty", membersOf("nope").length === 0);
  // @触发 / 未@静默
  const r1 = decideReply({ groupId: "dev", authorId: "james", text: "@liudi 看一下 CI" });
  check("@liudi triggers liudi only", r1.ok && r1.reason === "mentioned" && r1.responders.join() === "liudi");
  const r2 = decideReply({ groupId: "daily", authorId: "james", text: "大家早上好" });
  check("no mention watch only", r2.ok && r2.reason === "default_watch_only" && r2.responders.length === 0);
  const r3 = decideReply({ groupId: "dev", authorId: "liudi", text: "卡点：macos 排队", incident: true });
  check("incident reports to brothers", r3.ok && r3.reason === "incident_report" && r3.responders.includes("deeprhys"));
  const r4 = decideReply({ groupId: "daily", authorId: "strategist", text: "@james 建议" });
  check("engine cannot author", !r4.ok && r4.reason === "author_cannot_speak");
  check("mentions parse dedup", parseMentions("@liudi @liudi @deeprhys", "dev").join() === "liudi,deeprhys");
  check("mention nonmember ignored", parseMentions("@ghost hi", "dev").length === 0);
  // 两群不串话
  const m1 = routeMessage({ groupId: "dev", authorId: "liudi", text: "施工进度" });
  check("dev msg only dev", m1.ok && m1.deliveredTo === "dev");
  const m2 = routeMessage({ groupId: "daily", authorId: "james", text: "看全局" });
  check("daily msg only daily", m2.ok && m2.deliveredTo === "daily");
  check("unknown group rejected", !routeMessage({ groupId: "matrix", authorId: "james", text: "x" }).ok);
  // 边界
  check("sellable0 charging false", PROTO_META.sellable === 0 && PROTO_META.charging === false);
  check("not deployed no backend", !PROTO_META.deployed && !PROTO_META.backendConnected);
  console.log(`selftest ${pass === total ? "ok" : "FAIL"} ${pass}/${total}`);
  if (pass !== total) process.exit(1);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes("--selftest")) selftest();
  else console.log(JSON.stringify({ groups: Object.values(GROUPS), members: MEMBERS, meta: PROTO_META }, null, 2));
}
