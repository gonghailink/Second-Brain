// Cockpit facade gaps core — 门面缺口登记 + 严格校验 (James 2026-12-23
// 奢侈又强大, 2026-12-24 18:02 最新设计评审: 骨架接近成形, 门面未完成).
// Pure logic, no bindings. 六缺口未清前 facade_ready 恒严格 false,
// 任一缺口被声称已关闭/已验收/可售卖一律拒 — 未完成不冒充.
// accepted=false, price=null until Commander acceptance / James pricing.
import { FACADE_GAPS, type FacadeGap } from "./cockpit-brand-core";

export type FacadeGapSeverity = "blocker" | "major" | "minor";
export type FacadeGapStatus = "open";

export interface FacadeGapEntry {
  id: FacadeGap;
  severity: FacadeGapSeverity;
  status: FacadeGapStatus;
  owner: string;
}

/** 六缺口登记表 (2026-12-24 评审): 顺序/严重度/责任席钉死,
 *  status 恒 open — 关闭须指挥官验收后改登记, 不得自报关闭. */
export const FACADE_GAP_REGISTRY: readonly FacadeGapEntry[] = [
  { id: "hologram-insufficient", severity: "blocker", status: "open", owner: "commander" },
  { id: "brain-occluded", severity: "blocker", status: "open", owner: "commander" },
  { id: "mixed-language", severity: "major", status: "open", owner: "liudi" },
  { id: "five-centers-absent", severity: "major", status: "open", owner: "liudi" },
  { id: "dense-small-text", severity: "minor", status: "open", owner: "liudi" },
  { id: "example-numbers", severity: "major", status: "open", owner: "liudi" },
] as const;

export interface FacadeGapsClaim {
  enabled: boolean;
  total_gaps: number;
  open_gaps: number;
  blocker_gaps: number;
  gaps: FacadeGapEntry[];
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface FacadeGapsVerdict {
  ok: boolean;
  facade_ready: false;
  defects: string[];
}

// 同形字折叠: 西里尔/希腊/全角/零宽伪装键名一律规范化后比对.
const FOLD: Record<string, string> = {
  "а": "a", "с": "c", "е": "e", "о": "o", "р": "p", "х": "x",
  "у": "y", "і": "i", "ј": "j", "ѕ": "s", "т": "t", "ԁ": "d",
  "ο": "o", "α": "a",
};
function foldKey(k: string): string {
  let out = "";
  for (const ch of k.normalize("NFKC")) {
    if (ch === "​" || ch === "‌" || ch === "‍" || ch === "﻿") continue;
    out += FOLD[ch] ?? FOLD[ch.toLowerCase()] ?? ch;
  }
  return out.toLowerCase();
}

function checkExactKeys(
  rec: Record<string, unknown>,
  allowed: ReadonlySet<string>,
  defects: string[],
  prefix: string,
): void {
  const seen = new Set<string>();
  for (const k of Object.keys(rec)) {
    const folded = foldKey(k);
    if (k !== folded || !allowed.has(k)) defects.push(`${prefix}bad-key:${k}`);
    if (seen.has(folded)) defects.push(`${prefix}dup-key:${folded}`);
    seen.add(folded);
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing:${k}`);
  }
}

const CLAIM_KEYS = new Set([
  "enabled", "total_gaps", "open_gaps", "blocker_gaps",
  "gaps", "facade_ready", "accepted", "price",
]);
const ENTRY_KEYS = new Set(["id", "severity", "status", "owner"]);
const SEVERITIES = new Set(["blocker", "major", "minor"]);
const OWNERS = new Set(["commander", "liudi"]);

function isStrictCount(v: unknown): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 999;
}

/** 严格校验一份门面缺口声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键全拒, 折叠查重); enabled 严格 boolean;
 *  三计数须与登记表重算全等 (字符串数/NaN/Infinity/boolean 冒充拒);
 *  gaps 恰六条且逐条与登记表全等 (id 顺序/严重度/owner 钉死,
 *  status 恒 open, 声称 closed/fixed 一律拒);
 *  facade_ready/accepted 恒严格 false, price 恒 null.
 *  Fail-closed, 不抛错. */
export function validateFacadeGapsClaim(input: unknown): FacadeGapsVerdict {
  const defects: string[] = [];
  const done = (): FacadeGapsVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const rec = input as Record<string, unknown>;
  checkExactKeys(rec, CLAIM_KEYS, defects, "");
  if ("enabled" in rec && typeof rec.enabled !== "boolean") {
    defects.push("enabled-not-boolean");
  }
  const expected = {
    total_gaps: FACADE_GAP_REGISTRY.length,
    open_gaps: FACADE_GAP_REGISTRY.filter((g) => g.status === "open").length,
    blocker_gaps: FACADE_GAP_REGISTRY.filter((g) => g.severity === "blocker").length,
  } as const;
  for (const k of ["total_gaps", "open_gaps", "blocker_gaps"] as const) {
    if (k in rec && (!isStrictCount(rec[k]) || rec[k] !== expected[k])) {
      defects.push(`count-mismatch:${k}`);
    }
  }
  if ("facade_ready" in rec && rec.facade_ready !== false) {
    defects.push("facade-claimed-ready");
  }
  if ("accepted" in rec && rec.accepted !== false) {
    defects.push("accepted-claimed");
  }
  if ("price" in rec && rec.price !== null) {
    defects.push("price-claimed");
  }
  if ("gaps" in rec) {
    const g = rec.gaps;
    if (!Array.isArray(g) || g.length !== FACADE_GAPS.length) {
      defects.push("gaps-mismatch");
    } else {
      g.forEach((entry, i) => {
        const want = FACADE_GAP_REGISTRY[i];
        if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
          defects.push(`gap-not-object:${i}`);
          return;
        }
        const e = entry as Record<string, unknown>;
        checkExactKeys(e, ENTRY_KEYS, defects, `gap${i}:`);
        if ("id" in e && e.id !== want.id) defects.push(`gap-id-mismatch:${i}`);
        if ("severity" in e && (typeof e.severity !== "string" || !SEVERITIES.has(e.severity) || e.severity !== want.severity)) {
          defects.push(`gap-severity-mismatch:${i}`);
        }
        if ("status" in e && e.status !== "open") {
          defects.push(`gap-claimed-closed:${i}`);
        }
        if ("owner" in e && (typeof e.owner !== "string" || !OWNERS.has(e.owner) || e.owner !== want.owner)) {
          defects.push(`gap-owner-mismatch:${i}`);
        }
      });
    }
  }
  return done();
}

/** 当前实盘声明: 六缺口全 open, facade 未完成. */
export function currentFacadeGapsClaim(): FacadeGapsClaim {
  return {
    enabled: true,
    total_gaps: FACADE_GAP_REGISTRY.length,
    open_gaps: FACADE_GAP_REGISTRY.length,
    blocker_gaps: FACADE_GAP_REGISTRY.filter((g) => g.severity === "blocker").length,
    gaps: FACADE_GAP_REGISTRY.map((g) => ({ ...g })),
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 缺口清单行 (供面板/呈裁引用): 非法或 disabled 返回空数组,
 *  不假装无缺口. */
export function facadeGapLines(claim: unknown): string[] {
  if (!validateFacadeGapsClaim(claim).ok) return [];
  const c = claim as FacadeGapsClaim;
  if (!c.enabled) return [];
  return c.gaps.map((g) => `${g.id}:${g.severity}:${g.status}:${g.owner}`);
}

export interface FacadeGapsPlan {
  ok: boolean;
  facade_ready: false;
  open_gaps: number;
  reason?: string;
}

const PLAN_KEYS = new Set(["claim", "reducedMotion"]);

/** 规划门面缺口面: opts 精确键集严格校验 (camelCase 合法,
 *  同形字键仍挡); 只规划不施工, facade_ready 恒 false. */
export function planCockpitFacadeGaps(opts: unknown): FacadeGapsPlan {
  const fail = (reason: string): FacadeGapsPlan => ({
    ok: false, facade_ready: false, open_gaps: FACADE_GAP_REGISTRY.length, reason,
  });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("not-object");
  }
  const rec = opts as Record<string, unknown>;
  const defects: string[] = [];
  // plan 键 camelCase: 只查伪装/多余, 缺失由下行单独判.
  for (const k of Object.keys(rec)) {
    if (!PLAN_KEYS.has(k)) defects.push(`bad-key:${k}`);
    else if (foldKey(k) !== k.toLowerCase()) defects.push(`bad-key:${k}`);
  }
  if (defects.length > 0) return fail(defects.join(","));
  if ("reducedMotion" in rec && typeof rec.reducedMotion !== "boolean") {
    return fail("reducedMotion-not-boolean");
  }
  const claim = "claim" in rec ? rec.claim : currentFacadeGapsClaim();
  const verdict = validateFacadeGapsClaim(claim);
  if (!verdict.ok) return fail(verdict.defects.join(","));
  return {
    ok: true,
    facade_ready: false,
    open_gaps: (claim as FacadeGapsClaim).open_gaps,
  };
}
