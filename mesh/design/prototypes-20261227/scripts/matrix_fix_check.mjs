// matrix_fix_check.mjs — 矩阵开关 A案判定脚本（本地副本，未入本体）
// A案：开关面优先，OFF_RESERVED 全关含管理员。镜像补丁后三面判定序：
//   batch10 canUseVerdict / batch11 authorize / batch11 matrixTierGate
// 并与 entitlement.js 纯逻辑 canUse 逐格对版。裁定待指挥官，B案不施工。
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const work = join(here, "..", "matrix-patch-work");
const require = createRequire(import.meta.url);
const ent = require(join(work, "entitlement.js"));

// ---- 镜像补丁后 batch10 ----
const RESERVED_OFF_FEATURES = new Set(["matrix_social"]);
function reservedOffGate(feature, switchState) {
  if (RESERVED_OFF_FEATURES.has(feature) && switchState !== "on") {
    return { allowed: false, feature, reason: "off_reserved", price: null };
  }
  return null;
}
const BASIC = new Set(["brain_navigate"]);
const ADVANCED = new Set(["matrix_social", "data_sale"]);
function canUseVerdict(session, feature, latest, switchState) {
  const reserved = reservedOffGate(feature, switchState);
  if (reserved) return reserved;
  if (session.role === "admin") {
    return { allowed: true, feature, reason: "admin_superset_no_membership_gate", price: null };
  }
  if (BASIC.has(feature)) return { allowed: true, feature, tier: "basic_free", price: null };
  if (!ADVANCED.has(feature)) return { allowed: false, feature, reason: "unknown_feature", price: null };
  if (latest?.payload.action === "grant") {
    return { allowed: true, feature, tier: "advanced_entitlement", price: null };
  }
  return { allowed: false, feature, tier: "advanced", reason: "switch_off", price: null };
}
// ---- 镜像补丁后 batch11 ----
function authorize(session, column) {
  if (column === "matrix-social" && reservedOffGate("matrix_social")) {
    return { ok: true, allowed: false, column, reason: "off_reserved", price: null };
  }
  if (session.role === "admin") {
    return { ok: true, allowed: true, column, reason: "admin_superset", price: null };
  }
  return { ok: true, allowed: false, column, reason: "needs_entitlement", price: null };
}
function matrixTierGateRefusal() {
  if (reservedOffGate("matrix_social")) {
    return { ok: false, reason: "off_reserved", feature: "matrix_social", price: null };
  }
  return null;
}

const admin = { role: "admin" };
const member = { role: "member" };
const grant = { payload: { action: "grant", expires_at: null } };
let pass = 0, total = 0;
function check(name, cond) {
  total += 1;
  if (cond) { pass += 1; console.log(`ok ${total} ${name}`); }
  else console.log(`FAIL ${total} ${name}`);
}

// 1 管理员+reservedOff 拒（can_use 面）
let v = canUseVerdict(admin, "matrix_social", null);
check("admin+reservedOff canUseVerdict拒 off_reserved", v.allowed === false && v.reason === "off_reserved");
// 2 普通用户拒，已有 grant 休眠不放行
v = canUseVerdict(member, "matrix_social", grant);
check("member+grant reservedOff拒（grant休眠）", v.allowed === false && v.reason === "off_reserved");
// 3 开关开后管理员过
v = canUseVerdict(admin, "matrix_social", null, "on");
check("switch on 后管理员过", v.allowed === true && v.reason === "admin_superset_no_membership_gate");
// 4 开关开后 member+grant 过、无 grant 拒
check("switch on member+grant过", canUseVerdict(member, "matrix_social", grant, "on").allowed === true);
check("switch on member无grant拒", canUseVerdict(member, "matrix_social", null, "on").allowed === false);
// 5 price=null 不变（全判定）
const all = [
  canUseVerdict(admin, "matrix_social", null),
  canUseVerdict(admin, "matrix_social", null, "on"),
  canUseVerdict(member, "matrix_social", grant),
  authorize(admin, "matrix-social"),
  matrixTierGateRefusal(),
];
check("price=null 全判定不变", all.every((x) => x.price === null));
// 6 authorize 面：管理员 matrix-social 拒、其它栏管理员过、member 拒
check("authorize admin matrix-social拒", authorize(admin, "matrix-social").allowed === false
  && authorize(admin, "matrix-social").reason === "off_reserved");
check("authorize admin 其它栏过", authorize(admin, "data-sale").allowed === true);
check("authorize member matrix-social拒", authorize(member, "matrix-social").allowed === false);
// 7 matrixTierGate 写面拒（管理员配额直通被闸）
check("matrixTierGate off_reserved拒写面", matrixTierGateRefusal()?.reason === "off_reserved");
// 8 entitlement 纯逻辑对版：admin off 拒 / on 过 / member+grant off 拒
const e1 = ent.canUse("matrix_social", { isAdmin: true, tierId: "advanced" });
const e2 = ent.canUse("matrix_social", { isAdmin: true, tierId: "advanced", switchState: "on" });
const e3 = ent.canUse("matrix_social", { tierId: "medium", grants: ["matrix_social"] });
check("entitlement admin off拒 off_reserved", e1.canUse === false && e1.reason === "off_reserved");
check("entitlement admin on过 admin_superset", e2.canUse === true && e2.reason === "admin_superset");
check("entitlement member+grant off拒", e3.canUse === false && e3.reason === "off_reserved");
// 9 RESERVED 清单与 entitlement 一致
check("RESERVED清单一致 [matrix_social]",
  JSON.stringify([...RESERVED_OFF_FEATURES]) === JSON.stringify([...ent.RESERVED_OFF_FEATURES]));
// 10 非 reserved 功能不受影响
check("非reserved admin过", canUseVerdict(admin, "data_sale", null).allowed === true);
check("basic member过", canUseVerdict(member, "brain_navigate", null).allowed === true);
// 11 坏 switchState fail-closed
check("坏switchState仍拒 fail-closed",
  canUseVerdict(admin, "matrix_social", null, "yes").allowed === false
  && canUseVerdict(admin, "matrix_social", null, "").allowed === false);
// 12 补丁文本：三面 reserved 检查都在管理员直通之前
const b10 = readFileSync(join(work, "cockpit-ui-backends-batch10.ts"), "utf8");
const b11 = readFileSync(join(work, "cockpit-ui-backends-batch11.ts"), "utf8");
check("batch10 闸在admin直通前",
  b10.indexOf("const reserved = reservedOffGate") > -1
  && b10.indexOf("const reserved = reservedOffGate")
     < b10.indexOf('reason: "admin_superset_no_membership_gate"'));
check("batch11 authorize闸在admin直通前",
  b11.indexOf('column === "matrix-social" && reservedOffGate') > -1
  && b11.indexOf('column === "matrix-social" && reservedOffGate')
     < b11.indexOf('reason: "admin_superset"'));
check("batch11 matrixTierGate闸在配额探针前",
  b11.indexOf('reservedOffGate("matrix_social")') > -1
  && b11.indexOf('reservedOffGate("matrix_social")')
     < b11.indexOf("decideMatrixGroupCreate({"));

console.log(`selftest ${pass}/${total} sellable=0 price=null`);
process.exit(pass === total ? 0 : 1);
