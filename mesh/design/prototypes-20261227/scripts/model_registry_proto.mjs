// model_registry_proto.mjs — 模型登记面本地样机（不接总线、不部署、不碰凭证）
// 登记只记用途/禁区/开关/scope/档位；凭证值字段硬拒，整 Key 永不进登记面。
import { pathToFileURL } from "node:url";

export const ALLOWED_FIELDS = new Set([
  "id", "provider", "model", "purpose", "forbidden",
  "switchOn", "scope", "minTier", "note",
]);
const CREDENTIAL_FIELD = /(key|token|secret|password|passwd|credential|auth|bearer|cookie|session)/i;
export const TIERS = ["free", "entry", "medium", "advanced"];
export const SCOPES = ["team", "user", "public"];

// 首行：英伟达大模型，备注用途禁区——只起草分析、不碰钱不写状态，开关默认关。
export const SEED_ROWS = [
  {
    id: "nvidia-bus-large",
    provider: "nvidia",
    model: "bus-large-model",
    purpose: ["draft", "analysis"],
    forbidden: ["money", "payment", "state_write", "credential", "legal_final"],
    switchOn: false,
    scope: "team",
    minTier: "medium",
    note: "英伟达大模型：只起草分析、不碰钱不写状态",
  },
];

function scanCredentialFields(value, path = "") {
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const hit = scanCredentialFields(value[i], `${path}[${i}]`);
      if (hit) return hit;
    }
    return null;
  }
  if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      if (CREDENTIAL_FIELD.test(k)) return path ? `${path}.${k}` : k;
      const hit = scanCredentialFields(v, path ? `${path}.${k}` : k);
      if (hit) return hit;
    }
  }
  return null;
}

export function validateRow(row) {
  if (!row || typeof row !== "object" || Array.isArray(row)) return { ok: false, reason: "row_not_object" };
  const cred = scanCredentialFields(row);
  if (cred) return { ok: false, reason: "credential_field_rejected", field: cred };
  for (const k of Object.keys(row)) {
    if (!ALLOWED_FIELDS.has(k)) return { ok: false, reason: "field_not_whitelisted", field: k };
  }
  for (const req of ["id", "provider", "model", "purpose", "forbidden", "scope", "minTier"]) {
    if (row[req] === undefined || row[req] === "") return { ok: false, reason: "missing_field", field: req };
  }
  if (!Array.isArray(row.purpose) || row.purpose.length === 0) return { ok: false, reason: "purpose_empty" };
  if (!Array.isArray(row.forbidden)) return { ok: false, reason: "forbidden_not_array" };
  const overlap = row.purpose.filter((p) => row.forbidden.includes(p));
  if (overlap.length) return { ok: false, reason: "purpose_forbidden_overlap", field: overlap[0] };
  if (!SCOPES.includes(row.scope)) return { ok: false, reason: "bad_scope" };
  if (!TIERS.includes(row.minTier)) return { ok: false, reason: "bad_tier" };
  if (row.switchOn !== undefined && typeof row.switchOn !== "boolean") return { ok: false, reason: "bad_switch" };
  return { ok: true };
}

export function createRegistry(seed = SEED_ROWS) {
  const rows = new Map();
  const registry = {
    register(row) {
      const v = validateRow(row);
      if (!v.ok) return v;
      if (rows.has(row.id)) return { ok: false, reason: "duplicate_id" };
      const stored = { ...row, switchOn: row.switchOn === true }; // 默认关，须显式 true
      rows.set(row.id, stored);
      return { ok: true, row: { ...stored } };
    },
    setSwitch(id, on) {
      const row = rows.get(id);
      if (!row) return { ok: false, reason: "unknown_model" };
      row.switchOn = on === true;
      return { ok: true, switchOn: row.switchOn };
    },
    list() {
      return [...rows.values()].map((r) => ({ ...r }));
    },
    // 总线调用闸：开关关拒 / 禁区用途拒 / 非登记用途拒 / 档位不足拒 / scope 不符拒，fail-closed。
    canCall(id, { purpose, tier = "free", callerScope = "team" } = {}) {
      const row = rows.get(id);
      if (!row) return { allowed: false, reason: "unknown_model" };
      if (!row.switchOn) return { allowed: false, reason: "switch_off" };
      if (!purpose) return { allowed: false, reason: "purpose_missing" };
      if (row.forbidden.includes(purpose)) return { allowed: false, reason: "forbidden_purpose" };
      if (!row.purpose.includes(purpose)) return { allowed: false, reason: "purpose_not_registered" };
      if (!TIERS.includes(tier) || TIERS.indexOf(tier) < TIERS.indexOf(row.minTier)) {
        return { allowed: false, reason: "tier_insufficient" };
      }
      if (row.scope === "team" && callerScope !== "team") return { allowed: false, reason: "scope_mismatch" };
      return { allowed: true, reason: "ok", model: row.model, provider: row.provider };
    },
  };
  for (const row of seed) {
    const r = registry.register(row);
    if (!r.ok) throw new Error(`seed rejected: ${r.reason}`);
  }
  return registry;
}

function selftest() {
  let pass = 0, fail = 0;
  const eq = (name, got, want) => {
    if (got === want) pass++;
    else { fail++; console.error(`FAIL ${name}: got=${got} want=${want}`); }
  };
  const reg = createRegistry();
  const first = reg.list()[0];
  eq("seed_first_provider", first.provider, "nvidia");
  eq("seed_switch_default_off", first.switchOn, false);
  eq("seed_scope_team", first.scope, "team");
  eq("seed_note_forbidden", first.note.includes("不碰钱不写状态"), true);
  // 开关关拒（即使用途/档位都对）
  eq("gate_switch_off", reg.canCall("nvidia-bus-large", { purpose: "draft", tier: "advanced" }).reason, "switch_off");
  reg.setSwitch("nvidia-bus-large", true);
  eq("gate_draft_ok", reg.canCall("nvidia-bus-large", { purpose: "draft", tier: "medium" }).allowed, true);
  eq("gate_analysis_ok", reg.canCall("nvidia-bus-large", { purpose: "analysis", tier: "advanced" }).allowed, true);
  eq("gate_money_forbidden", reg.canCall("nvidia-bus-large", { purpose: "money", tier: "advanced" }).reason, "forbidden_purpose");
  eq("gate_state_write_forbidden", reg.canCall("nvidia-bus-large", { purpose: "state_write", tier: "advanced" }).reason, "forbidden_purpose");
  eq("gate_unregistered_purpose", reg.canCall("nvidia-bus-large", { purpose: "image", tier: "advanced" }).reason, "purpose_not_registered");
  eq("gate_tier_insufficient", reg.canCall("nvidia-bus-large", { purpose: "draft", tier: "entry" }).reason, "tier_insufficient");
  eq("gate_bad_tier", reg.canCall("nvidia-bus-large", { purpose: "draft", tier: "vip" }).reason, "tier_insufficient");
  eq("gate_scope_mismatch", reg.canCall("nvidia-bus-large", { purpose: "draft", tier: "advanced", callerScope: "public" }).reason, "scope_mismatch");
  eq("gate_unknown", reg.canCall("nope", { purpose: "draft", tier: "advanced" }).reason, "unknown_model");
  eq("gate_purpose_missing", reg.canCall("nvidia-bus-large", { tier: "advanced" }).reason, "purpose_missing");
  reg.setSwitch("nvidia-bus-large", false);
  eq("gate_reclosed", reg.canCall("nvidia-bus-large", { purpose: "draft", tier: "advanced" }).reason, "switch_off");
  // 凭证值字段硬拒（顶层/嵌套/各种命名）
  const base = { id: "x1", provider: "p", model: "m", purpose: ["draft"], forbidden: [], scope: "user", minTier: "free" };
  eq("cred_api_key", reg.register({ ...base, api_key: "FAKE" }).reason, "credential_field_rejected");
  eq("cred_token", reg.register({ ...base, id: "x2", token: "FAKE" }).reason, "credential_field_rejected");
  eq("cred_secret_nested", reg.register({ ...base, id: "x3", note: { client_secret: "FAKE" } }).reason, "credential_field_rejected");
  eq("cred_password", reg.register({ ...base, id: "x4", password: "FAKE" }).reason, "credential_field_rejected");
  eq("field_not_whitelisted", reg.register({ ...base, id: "x5", endpoint: "https://example.invalid" }).reason, "field_not_whitelisted");
  eq("missing_field", reg.register({ id: "x6" }).reason, "missing_field");
  eq("overlap_rejected", reg.register({ ...base, id: "x7", forbidden: ["draft"] }).reason, "purpose_forbidden_overlap");
  eq("bad_scope", reg.register({ ...base, id: "x8", scope: "world" }).reason, "bad_scope");
  eq("bad_tier", reg.register({ ...base, id: "x9", minTier: "vip" }).reason, "bad_tier");
  // 合法登记默认关
  const okRow = reg.register({ ...base, id: "x10" });
  eq("register_ok", okRow.ok, true);
  eq("register_default_off", okRow.row.switchOn, false);
  eq("duplicate_rejected", reg.register({ ...base, id: "x10" }).reason, "duplicate_id");
  // 登记面序列化不含凭证字段名
  eq("serialize_clean", /api_key|secret|password/i.test(JSON.stringify(reg.list())), false);
  console.log(`selftest ${fail === 0 ? "ok" : "FAIL"} pass=${pass} fail=${fail} fields=${ALLOWED_FIELDS.size} seedSwitch=off sellable=0`);
  return fail === 0 ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes("--selftest")) process.exit(selftest());
  const reg = createRegistry();
  console.log(JSON.stringify(reg.list(), null, 2));
}
