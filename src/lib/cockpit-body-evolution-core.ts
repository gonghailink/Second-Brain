// Body evolution layer 8 (演进接口入本体 2026-12-23):
// gesture / voice / eye / AI-agent intent channels wired
// INTO the single-face main interface (#cockpit-control-
// room) as a Control button panel — they were buried in
// demo sections below the first screen. Touch stays the
// active channel; the four reserved channels register as
// adapters on the same intent bus only after the user
// grants each one in-face, never auto-capture, never
// vendor cloud, AI-agent sees no bus/credentials.
// Channel/intent truth from evolution-interface core
// (single source). price=null, not deployed.
import { planCockpitEvolutionInterface } from "./cockpit-evolution-interface-core";
import { BACKDROP_TARGET_ID } from "./cockpit-body-backdrop-core";

export const BODY_EVOLUTION_ORGANS: Record<string, string> = {
  gesture: "CockpitGestureIntent",
  voice: "CockpitVoiceIntent",
  eye: "CockpitEyeIntent",
  ai_agent: "CockpitAiAgentIntent",
};

// Own-face snapshot: only own enumerable data descriptors count;
// inherited/hidden fields read absent, accessors never invoked,
// ghost/hidden/symbol keys reject the whole input.
type OwnSnap = { ok: true; fields: Map<string, unknown> } | { ok: false };
function ownSnapshot(input: unknown, allowed: ReadonlySet<string>): OwnSnap {
  if (typeof input !== "object" || input === null || Array.isArray(input))
    return { ok: false };
  const fields = new Map<string, unknown>();
  for (const k of Reflect.ownKeys(input)) {
    if (typeof k !== "string" || !allowed.has(k)) return { ok: false };
    const d = Object.getOwnPropertyDescriptor(input, k);
    if (!d || !d.enumerable || !("value" in d)) return { ok: false };
    fields.set(k, d.value);
  }
  return { ok: true, fields };
}

export function planCockpitBodyEvolution(opts: {
  enableReserved?: boolean;
} = {}) {
  const snap = ownSnapshot(opts, new Set(["enableReserved"]));
  if (!snap.ok)
    return { ok: false as const, reason: "invalid_body_evolution_input", price: null };
  const enableReserved = snap.fields.get("enableReserved");
  const base = planCockpitEvolutionInterface(
    enableReserved === undefined ? {} : { enableReserved: enableReserved as boolean });
  if (!base.ok) return base;
  return {
    ...base,
    layer: 8 as const, layer_name: "body_evolution" as const,
    target_id: BACKDROP_TARGET_ID,
    layout_mode: "single_face" as const, side_columns: 0,
    panel: {
      id: "control_panel", section_id: "cockpit-evolution-interface",
      button_id: "cockpit-panel-btn-control",
      label_en: "Control", label_zh: "全息控制",
      default_open: false, button_min_touch_px: 44,
    },
    // Reserved adapters plug into the in-face intent bus;
    // each needs its own in-face user grant before any
    // camera/mic/agent starts. Organs are the existing
    // intent clients (single source, not re-implemented).
    adapters: base.channels
      .filter((c) => c.status === "reserved")
      .map((c) => ({
        channel: c.id, organ: BODY_EVOLUTION_ORGANS[c.id],
        intents: [...c.intents], enabled: false as const,
        grant_required: true as const,
        auto_capture: false as const, vendor_cloud: false as const,
        credential_scope: "none" as const, sees_bus: false as const,
      })),
    adapter_count: 4,
    intent_bus_organ: "NexusEvolutionControl" as const,
    // Intents act on the single face: navigate opens a
    // button panel, confirm/cancel need on-screen state,
    // query never guesses an action.
    face_actions: ["navigate_panel", "select_star", "confirm_screen", "cancel_panel", "query_only"],
    asset_source: "procedural" as const,
    external_assets: [] as string[],
    summary_zh:
      "本体第八层 · 演进接口接单面 · Control按钮面板 · " +
      "触摸在用 · 手势/语音/眼动/AI代理授权后插统一意图总线 · 不自动采集不上厂商云",
  };
}

// ---- merged increment (liudi-merge-push2-1224): strict-validation core appended, origin implementation above preserved ----
// Cockpit body evolution core — 驾驶舱本体演进 + 严格校验.
// Pure logic, no bindings. 实盘本体未改: body_modified / append_ready /
// facade_ready 恒严格 false, ERP 已追加 0/29, 存量债 7 — 未完成不冒充,
// 任何声称已改本体/可追加/门面完成一律拒. accepted=false, price=null
// until Commander acceptance / James pricing. Not deployed.
export const BODY_EVOLUTION_STAGES = [
  "skeleton", "facade-stacking", "unified-ui", "acceptance",
] as const;
export type BodyEvolutionStage = (typeof BODY_EVOLUTION_STAGES)[number];

export const BODY_EVOLUTION_LIMITS = {
  sections_min: 0, sections_max: 100000,
  debt_min: 0, debt_max: 1000,
  erp_total: 29,
} as const;

export interface BodyEvolutionClaim {
  stage: string;
  sections_total: number;
  sections_unique: number;
  sections_no_id: number;
  debt: number;
  erp_appended: number;
  erp_total: number;
  body_modified: boolean;
  append_ready: boolean;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface BodyEvolutionVerdict {
  ok: boolean;
  body_modified: false;
  append_ready: false;
  facade_ready: false;
  duplicate_sections: number | null;
  defects: string[];
}

// 同形字折叠: 西里尔/希腊/全角/零宽伪装键名一律规范化后比对.
const FOLD: Record<string, string> = {
  "а": "a", "с": "c", "е": "e", "о": "o", "р": "p", "х": "x",
  "у": "y", "і": "i", "ј": "j", "ѕ": "s", "т": "t", "ԁ": "d",
};
function foldKey(k: string): string {
  let out = "";
  for (const ch of k.normalize("NFKC")) {
    if (ch === "​" || ch === "‌" || ch === "‍" || ch === "﻿") continue;
    out += FOLD[ch] ?? FOLD[ch.toLowerCase()] ?? ch;
  }
  return out.toLowerCase();
}

const ALLOWED_KEYS = new Set([
  "stage", "sections_total", "sections_unique", "sections_no_id",
  "debt", "erp_appended", "erp_total", "body_modified", "append_ready",
  "facade_ready", "accepted", "price",
]);

function isIntIn(v: unknown, lo: number, hi: number): v is number {
  return typeof v === "number" && Number.isFinite(v) &&
    Number.isInteger(v) && v >= lo && v <= hi;
}

/** 严格校验一份本体演进声明. 精确键集 (多余/缺失/同形字/零宽/全角
 *  伪装键一律拒); stage 须在白名单; sections 三数整数且
 *  unique+no_id<=total (重复数由此导出, 负数即拒); debt 整数
 *  0..1000; erp_total 恒 29 且 erp_appended 整数 0..29;
 *  body_modified/append_ready/facade_ready/accepted 恒严格 false;
 *  price 恒 null. 字符串数/NaN/Infinity/boolean 冒充数一律拒.
 *  Fail-closed, 不抛错. */
export function validateBodyEvolutionClaim(
  input: unknown,
): BodyEvolutionVerdict {
  const defects: string[] = [];
  let duplicate: number | null = null;
  const done = (): BodyEvolutionVerdict => ({
    ok: defects.length === 0,
    body_modified: false,
    append_ready: false,
    facade_ready: false,
    duplicate_sections: duplicate,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  // Own-face: inherited/hidden claim fields read absent (missing),
  // ghost/hidden/symbol/accessor keys are bad-keys, getters never run.
  const rec: Record<string, unknown> = Object.create(null);
  const seen = new Set<string>();
  for (const k of Reflect.ownKeys(input)) {
    if (typeof k !== "string") { defects.push("bad-key:symbol"); continue; }
    const folded = foldKey(k);
    const d = Object.getOwnPropertyDescriptor(input, k);
    if (k !== folded || !ALLOWED_KEYS.has(k) || !d || !d.enumerable ||
        !("value" in d)) defects.push(`bad-key:${k}`);
    else rec[k] = d.value;
    if (seen.has(folded)) defects.push(`dup-key:${folded}`);
    seen.add(folded);
  }
  for (const k of ALLOWED_KEYS) {
    if (!(k in rec)) defects.push(`missing:${k}`);
  }
  if ("stage" in rec &&
      !(BODY_EVOLUTION_STAGES as readonly string[]).includes(
        rec.stage as string)) {
    defects.push("stage-not-allowed");
  }
  const sectionKeys = ["sections_total", "sections_unique", "sections_no_id"];
  let sectionsOk = true;
  for (const k of sectionKeys) {
    if (k in rec && !isIntIn(rec[k], BODY_EVOLUTION_LIMITS.sections_min,
        BODY_EVOLUTION_LIMITS.sections_max)) {
      defects.push(`${k}-out-of-range`);
      sectionsOk = false;
    }
  }
  if (sectionsOk && sectionKeys.every((k) => k in rec)) {
    duplicate = (rec.sections_total as number) -
      (rec.sections_unique as number) - (rec.sections_no_id as number);
    if (duplicate < 0) defects.push("sections-inconsistent");
  }
  if ("debt" in rec && !isIntIn(rec.debt, BODY_EVOLUTION_LIMITS.debt_min,
      BODY_EVOLUTION_LIMITS.debt_max)) {
    defects.push("debt-out-of-range");
  }
  if ("erp_total" in rec && rec.erp_total !== BODY_EVOLUTION_LIMITS.erp_total) {
    defects.push("erp-total-not-29");
  }
  if ("erp_appended" in rec &&
      !isIntIn(rec.erp_appended, 0, BODY_EVOLUTION_LIMITS.erp_total)) {
    defects.push("erp-appended-out-of-range");
  }
  for (const k of ["body_modified", "append_ready", "facade_ready",
      "accepted"]) {
    if (k in rec && rec[k] !== false) defects.push(`${k}-claimed`);
  }
  if ("price" in rec && rec.price !== null) defects.push("price-claimed");
  return done();
}

/** 当前实盘声明: 本体 4221 节/4216 唯一/5 无 id/重复 0, 债 7,
 *  ERP 0/29, 本体未改不可追加. 供组装后过 validateBodyEvolutionClaim. */
export function currentBodyEvolutionClaim(): BodyEvolutionClaim {
  return {
    stage: "facade-stacking",
    sections_total: 4221,
    sections_unique: 4216,
    sections_no_id: 5,
    debt: 7,
    erp_appended: 0,
    erp_total: BODY_EVOLUTION_LIMITS.erp_total,
    body_modified: false,
    append_ready: false,
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 规划演进下一步: opts 精确键集严格校验; 只规划不施工, 返回声明
 *  恒 body_modified/append_ready/facade_ready=false, price 恒 null.
 *  非法输入返回 ok=false + reason, 不抛错. */
export function planCockpitBodyEvolutionStrict(opts: {
  stage?: string; debt?: number; erpAppended?: number;
} = {}) {
  const fail = (reason: string) => ({
    ok: false as const, reason, body_modified: false as const,
    append_ready: false as const, facade_ready: false as const,
    price: null,
  });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const snap = ownSnapshot(opts, new Set(["stage", "debt", "erpAppended"]));
  if (!snap.ok) return fail("invalid_body_evolution_input");
  const stage = snap.fields.get("stage");
  const debt = snap.fields.get("debt");
  const erpAppended = snap.fields.get("erpAppended");
  const claim: BodyEvolutionClaim = {
    ...currentBodyEvolutionClaim(),
    ...(stage !== undefined ? { stage: stage as string } : {}),
    ...(debt !== undefined ? { debt: debt as number } : {}),
    ...(erpAppended !== undefined
      ? { erp_appended: erpAppended as number } : {}),
  };
  const verdict = validateBodyEvolutionClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    duplicate_sections: verdict.duplicate_sections,
    body_modified: false as const,
    append_ready: false as const,
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    summary_zh:
      `本体演进规划 · 阶段 ${claim.stage} · 债 ${claim.debt} · ` +
      `ERP ${claim.erp_appended}/${claim.erp_total} · 本体未改不可追加`,
  };
}
