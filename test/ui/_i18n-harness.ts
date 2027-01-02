/** Shared vm bootstrap so UI tests load dashboard i18n before utils.js. */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import vm from "node:vm";

const ROOT = resolve(import.meta.dirname, "../..");

export function installI18n(ctx: any, locale: "en" | "it" = "en") {
  if (!ctx.localStorage) {
    const m = new Map<string, string>();
    ctx.localStorage = {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => m.set(k, v),
    };
  }
  if (!ctx.navigator) ctx.navigator = { language: "en-US" };
  if (!ctx.document) ctx.document = {};
  if (!ctx.document.documentElement) ctx.document.documentElement = { lang: "en" };
  if (!ctx.document.querySelectorAll) ctx.document.querySelectorAll = () => [];
  // i18n.js applyLocale/closeLanguageMenu look up #setting-ui-language(-menu)
  // via getElementById and call setAttribute on the result. Older UI stubs
  // predate that face: supply a null-returning lookup when absent, and fill
  // in any missing element surface on stub elements when present.
  const augment = (el: any) => {
    if (!el || typeof el !== "object") return el;
    if (typeof el.setAttribute !== "function") {
      const attrs = new Map<string, string>();
      el.setAttribute = (k: string, v: string) => void attrs.set(k, String(v));
      if (typeof el.getAttribute !== "function")
        el.getAttribute = (k: string) => attrs.get(k) ?? null;
      if (typeof el.hasAttribute !== "function")
        el.hasAttribute = (k: string) => attrs.has(k);
    }
    if (!el.classList)
      el.classList = {
        add: () => {},
        remove: () => {},
        toggle: () => false,
        contains: () => false,
      };
    if (!el.dataset) el.dataset = {};
    return el;
  };
  if (typeof ctx.document.getElementById !== "function") {
    ctx.document.getElementById = () => null;
  } else {
    const orig = ctx.document.getElementById.bind(ctx.document);
    ctx.document.getElementById = (id: string) => augment(orig(id));
  }
  vm.runInContext(readFileSync(resolve(ROOT, "public/js/i18n.js"), "utf8"), ctx);
  ctx.initI18n(locale);
}
