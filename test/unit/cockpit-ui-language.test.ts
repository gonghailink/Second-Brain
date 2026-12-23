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
