// Cockpit recurrence guard (2026-12-23): three red classes kept
// recurring across concurrent lines — (1) hardcoded colors in
// clients bypassing --holo-* vars, (2) wrong/truncated endpoint
// addresses silently never mounting, (3) truncated merges:
// handlers inserted inside another handler stealing its closure,
// whitelist entries orphaned/duplicated. One guard, named
// failures, never silent. price=null, sellable=0 hard gate
// on every judge/plan return shape.
import { BANNED_ENDPOINTS, judgeEndpoint } from "./cockpit-endpoint-guard-core";


const MAX_TEXT = 8 * 1024 * 1024;
function cleanName(v: unknown): v is string {
  return typeof v === "string" && v.length >= 1 && v.length <= 128 &&
    !/[\uD800-\uDFFF\uFFFD\u0000-\u001F\u007F]/.test(v.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, ""));
}
function ownValue<T>(table: Readonly<Record<string, T>>, key: string): T | undefined {
  const d = Object.getOwnPropertyDescriptor(table, key);
  return d && "value" in d ? (d.value as T) : undefined;
}
function boundedText(v: unknown): v is string {
  return typeof v === "string" && v.length <= MAX_TEXT;
}

export const RECURRENCE_CLASSES = Object.freeze([
  "hardcoded_color",
  "endpoint_truncation",
  "merge_truncation",
 ] as const);

const COLOR_LITERAL =
  /#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(\s*\d|\bhsla?\s*\(\s*\d/g;

export function judgeHardcodedColor(text: unknown) {
  if (!boundedText(text))
    return { ok: false, named: "hardcoded_color_not_text" , sellable: 0 as const, purchasable: false as const };
  const hits = [...text.matchAll(COLOR_LITERAL)].map((m) => m[0]);
  return hits.length
    ? { ok: false, named: "hardcoded_color:" + hits[0], hits, sellable: 0 as const, purchasable: false as const }
    : { ok: true, hits: [] as string[], sellable: 0 as const, purchasable: false as const };
}

/** Literal rgba/hsla stock at guard landing (81 in 24 files).
 *  Ratchet: counts may only fall. Hex is zero-tolerance above;
 *  new files start at zero. Lower a baseline when you clean a
 *  file; raising one is the recurrence this guard exists for. */
export const COLOR_LITERAL_BASELINE: Readonly<Record<string, number>> = Object.freeze({"cockpit-body-motion.js": 2, "cockpit-body-opening.js": 3, "cockpit-body-stardust.js": 1, "cockpit-boot-sequence.js": 5, "cockpit-control-room-layout.js": 2, "cockpit-cursor-stardust.js": 1, "cockpit-deep-space.js": 7, "cockpit-empty-nebula.js": 1, "cockpit-evolution-interface.js": 3, "cockpit-fleet-medal-rank.js": 1, "cockpit-glass-panel.js": 1, "cockpit-glow-brain.js": 5, "cockpit-head-parallax.js": 1, "cockpit-holo-button.js": 1, "cockpit-hologram-brain.js": 5, "cockpit-hologram-starmap.js": 4, "cockpit-knowledge-starmap.js": 3, "cockpit-left-column.js": 2, "cockpit-motion-light.js": 5, "cockpit-nebula-fallback.js": 16, "cockpit-reactor-ring.js": 1, "cockpit-reference-align.js": 5, "cockpit-right-market.js": 4, "cockpit-starfield.js": 1});

export function judgeColorRatchet(file: unknown, text: unknown) {
  if (!cleanName(file) || !boundedText(text))
    return { ok: false, named: "color_ratchet_not_text" , sellable: 0 as const, purchasable: false as const };
  const hex = text.match(/#[0-9a-fA-F]{3,8}\b/g) ?? [];
  if (hex.length)
    return { ok: false, named: "hardcoded_color:" + file + ":" + hex[0] , sellable: 0 as const, purchasable: false as const };
  const count = (text.match(/\brgba?\s*\(\s*\d|\bhsla?\s*\(\s*\d/g) ?? [])
    .length;
  const allowed = ownValue(COLOR_LITERAL_BASELINE, file) ?? 0;
  return count <= allowed
    ? { ok: true, count, allowed, sellable: 0 as const, purchasable: false as const }
    : {
        ok: false,
        named: "hardcoded_color_recurrence:" + file + ":" + count + ">" + allowed,
        count,
        allowed,
        sellable: 0 as const,
        purchasable: false as const,
      };
}

export function judgeEndpointText(text: unknown) {
  if (!boundedText(text))
    return { ok: false, named: "endpoint_not_text" , sellable: 0 as const, purchasable: false as const };
  for (const banned of Object.keys(BANNED_ENDPOINTS))
    if (text.includes('"' + banned + '"') || text.includes("'" + banned + "'"))
      return {
        ok: false,
        named: "endpoint_wrong:" + banned,
        rewrite: BANNED_ENDPOINTS[banned],
        sellable: 0 as const,
        purchasable: false as const,
      };
  // Truncated address: a fetch target cut mid-path, e.g. "/cockpit/api/ca"
  // or an unterminated endpoint string at end of text.
  const cut = text.match(/["'](\/(?:cockpit|api)[a-zA-Z0-9_./-]*)$/);
  if (cut) return { ok: false, named: "endpoint_truncated:" + cut[1] , sellable: 0 as const, purchasable: false as const };
  return { ok: true , sellable: 0 as const, purchasable: false as const };
}

export { judgeEndpoint };

function prevSignificant(text: string, i: number): string {
  for (let j = i - 1; j >= 0; j--) {
    if (!/\s/.test(text[j])) return text[j];
  }
  return "{";
}

/** Balance scan ignoring strings/comments: catches a handler
 *  inserted inside another handler (stolen closure) and any
 *  truncated merge tail. */
export function judgeTruncation(text: unknown) {
  if (!boundedText(text))
    return { ok: false, named: "truncation_not_text" , sellable: 0 as const, purchasable: false as const };
  const stack: string[] = [];
  const pair: Record<string, string> = { "}": "{", ")": "(", "]": "[" };
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    const next = text[i + 1] ?? "";
    if (c === "/" && next === "/") {
      while (i < text.length && text[i] !== "\n") i++;
      continue;
    }
    if (c === "/" && next === "*") {
      const end = text.indexOf("*/", i + 2);
      if (end < 0) return { ok: false, named: "truncation_unclosed_comment" , sellable: 0 as const, purchasable: false as const };
      i = end + 2;
      continue;
    }
    if (
      c === "/" &&
      "(,=:[!&|?;{".includes(prevSignificant(text, i))
    ) {
      // Regex literal (may contain quotes/braces): skip to close.
      i++;
      let inClass = false;
      while (i < text.length && (inClass || text[i] !== "/")) {
        if (text[i] === "\\") i++;
        else if (text[i] === "[") inClass = true;
        else if (text[i] === "]") inClass = false;
        else if (text[i] === "\n")
          return { ok: false, named: "truncation_unclosed_regex" , sellable: 0 as const, purchasable: false as const };
        i++;
      }
      if (i >= text.length)
        return { ok: false, named: "truncation_unclosed_regex" , sellable: 0 as const, purchasable: false as const };
      i++;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") {
      i++;
      while (i < text.length && text[i] !== c) {
        if (text[i] === "\\") i++;
        i++;
      }
      if (i >= text.length)
        return { ok: false, named: "truncation_unclosed_string" , sellable: 0 as const, purchasable: false as const };
      i++;
      continue;
    }
    if (c === "{" || c === "(" || c === "[") stack.push(c);
    else if (c === "}" || c === ")" || c === "]") {
      if (stack.pop() !== pair[c])
        return { ok: false, named: "truncation_mismatched:" + c + "@" + i , sellable: 0 as const, purchasable: false as const };
    }
    i++;
  }
  return stack.length
    ? { ok: false, named: "truncation_unclosed:" + stack.join(""), sellable: 0 as const, purchasable: false as const }
    : { ok: true, sellable: 0 as const, purchasable: false as const };
}

/** Whitelist <-> handler correspondence: no duplicated method,
 *  no whitelist entry without a handler (orphan from a truncated
 *  union), no handler missing from the whitelist. */
export function judgeCorrespondence(
  whitelist: unknown,
  handlers: unknown,
) {
  const dense = (v: unknown): string[] | null => {
    if (!Array.isArray(v) || v.length > 4096) return null;
    const out: string[] = [];
    for (let i = 0; i < v.length; i++) {
      const d = Object.getOwnPropertyDescriptor(v, i);
      if (!d || !d.enumerable || !("value" in d) || !cleanName(d.value))
        return null;
      out.push(d.value);
    }
    return out;
  };
  const wl = dense(whitelist);
  const hd = dense(handlers);
  if (!wl || !hd) return { ok: false, named: "correspondence_bad_method" , sellable: 0 as const, purchasable: false as const };
  const seen = new Set<string>();
  for (const m of wl) {
    if (seen.has(m)) return { ok: false, named: "whitelist_duplicate:" + m , sellable: 0 as const, purchasable: false as const };
    seen.add(m);
  }
  const handlerSet = new Set<string>(hd);
  for (const m of seen)
    if (!handlerSet.has(m))
      return { ok: false, named: "whitelist_orphan:" + m , sellable: 0 as const, purchasable: false as const };
  for (const h of handlerSet)
    if (!seen.has(h)) return { ok: false, named: "handler_unlisted:" + h , sellable: 0 as const, purchasable: false as const };
  return { ok: true, count: seen.size , sellable: 0 as const, purchasable: false as const };
}

/** Every client layer that calls holoVar must define it in-file:
 *  layers are IIFEs, a sibling layer's definition is not in scope,
 *  so a missing definition is a runtime ReferenceError that kills
 *  the draw loop (hologram-starmap, 2026-12-23). */
export function judgeHoloVarDefined(file: unknown, text: unknown) {
  if (!cleanName(file) || !boundedText(text))
    return { ok: false, named: "holovar_not_text" , sellable: 0 as const, purchasable: false as const };
  const uses = (text.match(/\bholoVar\s*\(/g) ?? []).length;
  const defs = (text.match(/function\s+holoVar\s*\(/g) ?? []).length;
  if (uses > 0 && defs === 0)
    return { ok: false, named: "holovar_undefined:" + file, uses , sellable: 0 as const, purchasable: false as const };
  return { ok: true, uses, defs , sellable: 0 as const, purchasable: false as const };
}

/** Every animated layer must paint its first frame synchronously
 *  at mount (indent-4 frame/draw/step call), rAF only continues:
 *  rAF-only starts are blank on first paint / still capture /
 *  throttled frames, which is how whole hologram layers kept
 *  missing from screenshots (2026-12-23/24). Exemptions are
 *  named: fps measurement, DOM text already visible, and the
 *  interaction-only button ripple. */
export const FIRST_FRAME_EXEMPT: Readonly<Record<string, string>> = Object.freeze({
  "cockpit-fps-guard.js": "measurement_only_no_paint",
  "cockpit-en-labels.js": "dom_text_already_visible",
  "cockpit-holo-button.js": "interaction_ripple_only",
});

export function judgeFirstFrameSync(file: unknown, text: unknown) {
  if (!cleanName(file) || !boundedText(text))
    return { ok: false, named: "first_frame_not_text" , sellable: 0 as const, purchasable: false as const };
  if (!text.includes("requestAnimationFrame")) return { ok: true , sellable: 0 as const, purchasable: false as const };
  const exempt = ownValue(FIRST_FRAME_EXEMPT, file);
  if (exempt) return { ok: true, exempt , sellable: 0 as const, purchasable: false as const };
  const sync = text
    .split("\n")
    .some(
      (line) =>
        /^ {4}\S/.test(line) &&
        !line.includes("addEventListener") &&
        !line.includes("function start") &&
        /(?:^\s*|;\s*|\{\s*|if \([^)]*\)\s*)(?:frame|draw|step)\((?:0|performance\.now\(\)|typeof performance[^;]*|)\);/.test(
          line,
        ),
    );
  return sync
    ? { ok: true, sellable: 0 as const, purchasable: false as const }
    : { ok: false, named: "first_frame_raf_only:" + file, sellable: 0 as const, purchasable: false as const };
}

export function planCockpitRecurrenceGuard(input: { silent?: unknown } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw new Error("invalid_recurrence_guard_input");
  let silent: unknown;
  for (const key of Reflect.ownKeys(input)) {
    const d = Object.getOwnPropertyDescriptor(input, key)!;
    if (key !== "silent" || !d.enumerable || !("value" in d))
      throw new Error("invalid_recurrence_guard_input");
    silent = d.value;
  }
  if (silent === true)
    throw new Error("recurrence_guard_silent_forbidden");
  return {
    classes: [...RECURRENCE_CLASSES],
    hardcoded_color: "clients_use_holo_vars_only",
    endpoint: "registered_or_named_never_silent",
    truncation: "balanced_and_corresponding_or_named",
    holovar: "defined_in_every_layer_that_calls_it",
    first_frame: "sync_first_paint_raf_only_continues",
    silent: false,
    price: null,
    sellable: 0 as const,
    purchasable: false as const,
  };
}
