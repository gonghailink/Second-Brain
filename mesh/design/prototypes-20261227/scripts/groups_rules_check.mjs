// groups_rules_check.mjs — 两群群规判定闸（2026-12-27 S3）
// 冲突四防+完善五件机器校验九件：默认只看 / @才回 / 有情况才报 / 成员列表 /
// 两群不串 / 引擎默认关 / 管理员专有 / 矩阵分离 / 配额。
// 输入样机配置逐件 pass/fail；配置面与 groups_proto 行为探针双查，缺一即 fail（fail-closed）。
// 纯逻辑：不联网、不落库、不建真群；sellable=0、charging=false 不变。

import {
  GROUPS, MEMBERS, PROTO_META,
  membersOf, canSpeak, decideReply, routeMessage,
} from "./groups_proto.mjs";

export const RULE_IDS = Object.freeze([
  "default_watch_only",   // 默认只看（冲突四防：未点名只看）
  "mention_only_reply",   // @才回（冲突四防：点名谁谁答）
  "incident_only_report", // 有情况才报（无事不刷屏）
  "member_list",          // 成员列表+状态灯
  "group_isolation",      // 两群不串
  "engine_default_off",   // 引擎默认关（冲突四防：开关默认关、用途禁区）
  "admin_only",           // 管理员专有
  "matrix_separation",    // 与矩阵社交会员面分离
  "quota",                // 配额面（数值可配不写死）
]);

// 样机默认配置：由 groups_proto 真面派生，不另造数。
export const DEFAULT_CONFIG = Object.freeze({
  defaultWatchOnly: true,
  mentionOnlyReply: true,
  incidentOnlyReport: true,
  memberList: Object.freeze({
    daily: Object.freeze(membersOf("daily").map((m) => m.id)),
    dev: Object.freeze(membersOf("dev").map((m) => m.id)),
    statusLights: true,
  }),
  groupIsolation: true,
  engineSwitchDefault: "off",
  adminOnly: true,
  publicUserAccess: false,
  separateFromMatrixSocial: true,
  quota: Object.freeze({ maxMembersPerGroup: 16, maxMsgsPerMemberPerDay: 500, configurable: true }),
});

const has = (arr, id) => Array.isArray(arr) && arr.includes(id);

function ruleResults(cfg) {
  const c = cfg ?? {};
  const ml = c.memberList ?? {};
  const q = c.quota ?? {};
  // 行为探针（groups_proto 真判定，不只看配置旗）
  const watch = decideReply({ groupId: "daily", authorId: "james", text: "大家早上好" });
  const mention = decideReply({ groupId: "dev", authorId: "james", text: "@liudi 看一下" });
  const incident = decideReply({ groupId: "dev", authorId: "liudi", text: "卡点", incident: true });
  const routeDev = routeMessage({ groupId: "dev", authorId: "liudi", text: "施工进度" });
  const routeDaily = routeMessage({ groupId: "daily", authorId: "james", text: "看全局" });
  const routeMatrix = routeMessage({ groupId: "matrix", authorId: "james", text: "x" });
  const engine = MEMBERS.find((m) => m.role === "engine");

  return [
    {
      id: "default_watch_only",
      pass: c.defaultWatchOnly === true && watch.ok && watch.reason === "default_watch_only" && watch.responders.length === 0,
      evidence: `config=${c.defaultWatchOnly} probe=${watch.reason}/${watch.responders.length}`,
    },
    {
      id: "mention_only_reply",
      pass: c.mentionOnlyReply === true && mention.ok && mention.reason === "mentioned"
        && mention.responders.join() === "liudi" && watch.responders.length === 0,
      evidence: `config=${c.mentionOnlyReply} probe=@liudi->${mention.responders.join() || "none"}`,
    },
    {
      id: "incident_only_report",
      pass: c.incidentOnlyReport === true && incident.ok && incident.reason === "incident_report"
        && incident.responders.length > 0 && watch.responders.length === 0,
      evidence: `config=${c.incidentOnlyReport} probe=incident->${incident.responders.join() || "none"},quiet->0`,
    },
    {
      id: "member_list",
      pass: ml.statusLights === true
        && ["james", "deeprhys", "liudi"].every((id) => has(ml.daily, id) && has(ml.dev, id)),
      evidence: `daily=${(ml.daily ?? []).join() || "none"} dev=${(ml.dev ?? []).join() || "none"} lights=${ml.statusLights}`,
    },
    {
      id: "group_isolation",
      pass: c.groupIsolation === true
        && routeDev.ok && routeDev.deliveredTo === "dev"
        && routeDaily.ok && routeDaily.deliveredTo === "daily"
        && Object.keys(GROUPS).sort().join() === "daily,dev",
      evidence: `config=${c.groupIsolation} route=dev->${routeDev.deliveredTo},daily->${routeDaily.deliveredTo}`,
    },
    {
      id: "engine_default_off",
      pass: c.engineSwitchDefault === "off" && PROTO_META.switchDefault === "off"
        && engine?.switchDefault === "off"
        && !canSpeak("strategist", "daily") && !canSpeak("strategist", "dev"),
      evidence: `config=${c.engineSwitchDefault} engineSpeak=daily:${canSpeak("strategist", "daily")},dev:${canSpeak("strategist", "dev")}`,
    },
    {
      id: "admin_only",
      pass: c.adminOnly === true && c.publicUserAccess === false && PROTO_META.adminOnly === true,
      evidence: `config adminOnly=${c.adminOnly} publicUserAccess=${c.publicUserAccess}`,
    },
    {
      id: "matrix_separation",
      pass: c.separateFromMatrixSocial === true && PROTO_META.separateFromMatrixSocial === true
        && !routeMatrix.ok,
      evidence: `config=${c.separateFromMatrixSocial} routeMatrix ok=${routeMatrix.ok}`,
    },
    {
      id: "quota",
      pass: q.configurable === true
        && Number.isFinite(q.maxMembersPerGroup) && q.maxMembersPerGroup >= membersOf("daily").length
        && Number.isFinite(q.maxMsgsPerMemberPerDay) && q.maxMsgsPerMemberPerDay > 0,
      evidence: `maxMembers=${q.maxMembersPerGroup} maxMsgs=${q.maxMsgsPerMemberPerDay} configurable=${q.configurable}`,
    },
  ];
}

export function checkGroupsRules(config = DEFAULT_CONFIG) {
  const results = ruleResults(config);
  const passCount = results.filter((r) => r.pass).length;
  return {
    ok: passCount === RULE_IDS.length,
    passCount,
    total: RULE_IDS.length,
    results,
    sellable: 0,
    charging: false,
  };
}

function selftest() {
  let pass = 0, total = 0;
  const check = (name, cond) => { total++; if (cond) pass++; else console.error("FAIL", name); };
  const clone = () => JSON.parse(JSON.stringify(DEFAULT_CONFIG));

  // 基线：样机默认配置九件全过
  const base = checkGroupsRules();
  check("baseline 9/9", base.ok && base.passCount === 9 && base.total === 9);
  check("rule ids exact", base.results.map((r) => r.id).join() === RULE_IDS.join());
  check("sellable0 charging false", base.sellable === 0 && base.charging === false);

  // 合成违规逐件检出：翻一件，该件必 fail 且总闸不过
  const violations = [
    ["default_watch_only", (c) => { c.defaultWatchOnly = false; }],
    ["mention_only_reply", (c) => { c.mentionOnlyReply = false; }],
    ["incident_only_report", (c) => { c.incidentOnlyReport = false; }],
    ["member_list", (c) => { c.memberList.dev = c.memberList.dev.filter((id) => id !== "liudi"); }],
    ["member_list", (c) => { c.memberList.statusLights = false; }],
    ["group_isolation", (c) => { c.groupIsolation = false; }],
    ["engine_default_off", (c) => { c.engineSwitchDefault = "on"; }],
    ["admin_only", (c) => { c.publicUserAccess = true; }],
    ["matrix_separation", (c) => { c.separateFromMatrixSocial = false; }],
    ["quota", (c) => { c.quota.maxMembersPerGroup = 2; }],
    ["quota", (c) => { c.quota.configurable = false; }],
  ];
  for (const [id, mutate] of violations) {
    const cfg = clone(); mutate(cfg);
    const r = checkGroupsRules(cfg);
    check(`violation ${id} detected`, !r.ok && r.results.find((x) => x.id === id)?.pass === false);
  }

  // fail-closed：空/缺配置全不过，不冒充
  const empty = checkGroupsRules({});
  check("empty config fail-closed", !empty.ok && empty.passCount === 0);
  const nul = checkGroupsRules(null);
  check("null config fail-closed", !nul.ok && nul.passCount === 0);

  console.log(`selftest ${pass === total ? "ok" : "FAIL"} pass=${pass} fail=${total - pass} rules=${RULE_IDS.length} sellable=0`);
  if (pass !== total) process.exit(1);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes("--selftest")) selftest();
  else console.log(JSON.stringify(checkGroupsRules(), null, 2));
}
