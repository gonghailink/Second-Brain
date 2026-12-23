import { describe, expect, it } from "vitest";
import {
  UI_LANGUAGES, UI_LANGUAGE_DEFAULT, isUiLanguage,
  resolveUiLanguage, planCockpitUiLanguageFace,
} from "../../src/lib/cockpit-ui-language-core";

describe("cockpit ui language", () => {
  it("defaults to English", () => {
    expect(UI_LANGUAGE_DEFAULT).toBe("en");
    expect(resolveUiLanguage(undefined)).toBe("en");
    expect(resolveUiLanguage("xx")).toBe("en");
    expect(resolveUiLanguage(42)).toBe("en");
  });
  it("stored choice wins incl Chinese", () => {
    expect(resolveUiLanguage("zh")).toBe("zh");
    expect(resolveUiLanguage("ja")).toBe("ja");
  });
  it("developed-country languages present", () => {
    const codes = UI_LANGUAGES.map((l) => l.code);
    for (const c of ["en","zh","ja","ko","de","fr","es","it","pt","nl","sv","pl"])
      expect(codes).toContain(c);
    expect(isUiLanguage("de")).toBe(true);
    expect(isUiLanguage("xx")).toBe(false);
  });
  it("face: settings switch, en fallback, price null", () => {
    const f = planCockpitUiLanguageFace("zh");
    expect(f.current_language).toBe("zh");
    expect(f.default_language).toBe("en");
    expect(f.switch_in_settings).toBe(true);
    expect(f.fallback_language).toBe("en");
    expect(f.price).toBeNull();
    expect(planCockpitUiLanguageFace().current_language).toBe("en");
  });
});

describe("nine-language core dictionary", () => {
  it("ja/ko/de/fr/es/pt/nl/sv/pl carry expanded core keys", async () => {
    const fs = await import("node:fs");
    const src = fs.readFileSync("public/js/i18n.js", "utf8");
    const core = [
      "justNow", "minutesAgo", "greetingMorning", "greetingEvening",
      "willSearch", "willRemember", "groupData", "backupJson",
      "themeDark", "disconnect", "connecting", "invalidToken",
      "sessionExpired", "backHome", "allTags", "youAsked", "statusCount",
    ];
    for (const code of ["JA", "KO", "DE", "FR", "ES", "PT", "NL", "SV", "PL"]) {
      const m = src.match(new RegExp("const I18N_" + code + " = (\\{.*\\})"));
      expect(m, code).toBeTruthy();
      const dict = JSON.parse(m![1]);
      const flat = JSON.stringify(dict);
      for (const k of core) expect(flat, code + "." + k).toContain('"' + k + '"');
      expect(Object.keys(dict).length, code).toBeGreaterThanOrEqual(6);
    }
  });
});

describe("offline sync english default (client i18n.js executed)", () => {
  async function boot(opts: {
    stored?: string | null;
    storageThrows?: boolean;
    browserLanguage?: string;
  }) {
    const fs = await import("node:fs");
    const vm = await import("node:vm");
    const src = fs.readFileSync("public/js/i18n.js", "utf8");
    // Offline by construction: no fetch/XHR anywhere in the script,
    // so the default resolves synchronously with zero network.
    expect(src).not.toMatch(/\bfetch\s*\(/);
    expect(src).not.toContain("XMLHttpRequest");
    const store: Record<string, string> = {};
    if (opts.stored != null) store["sb-locale"] = opts.stored;
    const sandbox: Record<string, unknown> = {
      console,
      navigator: { language: opts.browserLanguage ?? "zh-CN", onLine: false },
      document: { documentElement: {} as Record<string, string> },
      localStorage: opts.storageThrows
        ? {
            getItem() { throw new Error("private mode"); },
            setItem() { throw new Error("private mode"); },
          }
        : {
            getItem: (k: string) => store[k] ?? null,
            setItem: (k: string, v: string) => { store[k] = v; },
          },
    };
    vm.createContext(sandbox);
    vm.runInContext(src, sandbox);
    return { sandbox, store };
  }

  it("no stored choice + Chinese browser + offline = English, synchronously", async () => {
    const { sandbox, store } = await boot({});
    const init = sandbox.initI18n as () => string;
    const get = sandbox.getLocale as () => string;
    const t = sandbox.t as (k: string) => string;
    // Synchronous: plain string back, never a promise to await.
    const result: unknown = init();
    expect(typeof result).toBe("string");
    expect(result).toBe("en");
    expect(get()).toBe("en");
    expect(store["sb-locale"]).toBe("en");
    const doc = sandbox.document as { documentElement: { lang?: string } };
    expect(doc.documentElement.lang).toBe("en");
    expect(t("nav.home")).toBe("Home");
  });

  it("invalid stored value falls back to English offline", async () => {
    const { sandbox, store } = await boot({ stored: "xx" });
    expect((sandbox.initI18n as () => string)()).toBe("en");
    expect(store["sb-locale"]).toBe("en");
  });

  it("storage unavailable (private mode) still defaults English, no throw", async () => {
    const { sandbox } = await boot({ storageThrows: true });
    expect(() => (sandbox.initI18n as () => string)()).not.toThrow();
    expect((sandbox.getLocale as () => string)()).toBe("en");
  });

  it("stored choice still wins offline (sync read, no network)", async () => {
    const { sandbox } = await boot({ stored: "zh" });
    expect((sandbox.initI18n as () => string)()).toBe("zh");
    expect((sandbox.getLocale as () => string)()).toBe("zh");
  });
});

describe("nine-language core completion", () => {
  it("ja/ko/de/fr/es/pt/nl/sv/pl carry all 276 core keys with placeholders", async () => {
    const fs = await import("node:fs");
    const src = fs.readFileSync("public/js/i18n.js", "utf8");
    const grab = (code: string) => {
      const m = src.match(new RegExp("const I18N_" + code + " = (\\{.*\\})"));
      expect(m, code).toBeTruthy();
      return JSON.parse(m![1]);
    };
    const flat = (o: any, p = "", r: Record<string, string> = {}) => {
      for (const k of Object.keys(o)) {
        const v = o[k];
        if (v && typeof v === "object") flat(v, p + k + ".", r);
        else r[p + k] = String(v);
      }
      return r;
    };
    const secs = ["auth","nav","home","recall","menu","common","settingsPanel","status","graph","updateBanner","limits","danger","download","invite","whatsNew","held","undo","trash"];
    for (const code of ["JA","KO","DE","FR","ES","PT","NL","SV","PL"]) {
      const d = grab(code);
      for (const sec of secs) expect(d[sec], code + "." + sec).toBeTruthy();
      const f = flat(d);
      expect(Object.keys(f).length, code).toBe(276);
      for (const [k, v] of Object.entries(f)) expect(v.trim().length, code + "." + k).toBeGreaterThan(0);
      expect(f["auth.serverError"]).toContain("{status}");
      expect(f["nav.statusCount.other"]).toContain("{n}");
      expect(f["invite.body"]).toContain("{token}");
      expect(f["limits.bannerWrite"]).toContain("{time}");
      expect(f["held.banner"]).toContain("{reason}");
      expect(f["undo.bulkSummary"]).toContain("{total}");
      expect(f["trash.intro.other"]).toContain("{n}");
    }
  });
});
