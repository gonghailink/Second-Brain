import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import {
  planCockpitEnLabels,
  translateCockpitLabel,
  translateLayerLabel,
  layerLabelEntries,
  COCKPIT_LAYER_LABELS,
  COCKPIT_LAYER_LABEL_LOCALES,
} from "../../src/lib/cockpit-en-labels-core";

const CJK = /[\u4e00-\u9fff]/;
const NATIVE = new Set(["中文", "日本語"]);

function zhSegments(): string[] {
  const segs = new Set<string>();
  const add = (t: string) => {
    for (const m of t.matchAll(/[\u4e00-\u9fff][\u4e00-\u9fff0-9A-Za-z ·/：:，、（）()-]*/g)) {
      const s = m[0].replace(/^[ ·/：:，、（）()-]+|[ ·/：:，、（）()-]+$/g, "");
      if (s) segs.add(s);
    }
  };
  const root = join(__dirname, "../..");
  add(readFileSync(join(root, "public/index.html"), "utf8")
    .replace(/<!--[\s\S]*?-->/g, ""));
  for (const f of readdirSync(join(root, "public/js"))
    .filter((x) => x.endsWith(".js") && x !== "i18n.js")) {
    const t = readFileSync(join(root, "public/js", f), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "");
    for (const lit of t.matchAll(/"([^"\\]*(?:\\.[^"\\]*)*)"|'([^'\\]*(?:\\.[^'\\]*)*)'|`([^`\\]*(?:\\.[^`\\]*)*)`/g)) {
      const s = lit[1] ?? lit[2] ?? lit[3] ?? "";
      if (CJK.test(s)) add(s);
    }
  }
  return [...segs];
}

describe("cockpit en labels", () => {
  it("glossary plan ok, sorted longest-first, price null", () => {
    const r = planCockpitEnLabels({});
    if (!r.ok) throw new Error("expected ok");
    expect(r.layer_name).toBe("en_labels");
    expect(r.entry_count).toBeGreaterThanOrEqual(200);
    expect(r.entry_count).toBe(r.entries.length);
    expect(r.apply_when_locale_not_zh).toBe(true);
    expect(r.native_language_names_kept).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    for (let i = 1; i < r.entries.length; i++)
      expect(r.entries[i - 1][0].length).toBeGreaterThanOrEqual(r.entries[i][0].length);
    for (const [, en] of r.entries) expect(CJK.test(en)).toBe(false);
  });
  it("every hardcoded Chinese label in all client js translates to zero CJK", () => {
    const segs = zhSegments().filter((s) => !NATIVE.has(s));
    expect(segs.length).toBeGreaterThan(900);
    const bad = segs
      .map((s) => [s, translateCockpitLabel(s, "en")] as const)
      .filter(([, out]) => CJK.test(out));
    expect(bad).toEqual([]);
  });
  it("offline banner defaults to English, Chinese only in zh", () => {
    const root = join(__dirname, "../..");
    const html = readFileSync(join(root, "public/index.html"), "utf8");
    const banner = html.match(/id="cockpit-offline"[^>]*>([^<]*)</)?.[1] ?? "";
    expect(banner).toContain("Offline");
    expect(CJK.test(banner)).toBe(false);
    const js = readFileSync(join(root, "public/js/cockpit-offline.js"), "utf8");
    expect(js).toContain("Offline · Data may not be up to date");
    expect(js).toContain('lang === "zh"');
    expect(
      translateCockpitLabel("离线中 · 数据可能不是最新，恢复连接后自动收起", "en"),
    ).toBe("Offline · Data may not be up to date; this banner clears when the connection returns");
    expect(
      translateCockpitLabel("离线中 · 数据可能不是最新，恢复连接后自动收起", "zh"),
    ).toContain("离线中");
  });
  it("zh locale kept, english untouched, garbage rejected", () => {
    expect(translateCockpitLabel("会员套餐", "zh")).toBe("会员套餐");
    expect(translateCockpitLabel("Status", "en")).toBe("Status");
    expect(translateCockpitLabel("会员套餐", "en")).toContain("Membership");
    expect(planCockpitEnLabels({ locale: "english" }).ok).toBe(false);
    expect(planCockpitEnLabels({ locale: 7 as never }).ok).toBe(false);
  });

  it("layer labels truly switch per locale", () => {
    expect(COCKPIT_LAYER_LABEL_LOCALES).toEqual(
      ["zh","ja","ko","de","fr","es","it","pt","nl","sv","pl"]);
    for (const vals of Object.values(COCKPIT_LAYER_LABELS))
      expect(vals.length).toBe(11);
    expect(translateLayerLabel("Status Market Control", "zh"))
      .toBe("状态 市场 控制");
    expect(translateLayerLabel("Status", "ja")).toBe("ステータス");
    expect(translateLayerLabel("Market", "de")).toBe("Markt");
    expect(translateLayerLabel("Status", "en")).toBe("Status");
    expect(translateLayerLabel("StatusBar", "zh")).toBe("StatusBar");
    const zh = planCockpitEnLabels({ locale: "zh" });
    if (!zh.ok) throw new Error("zh ok");
    expect(zh.apply_layer_labels).toBe(true);
    expect(zh.layer_label_count).toBeGreaterThanOrEqual(24);
    expect(zh.layer_labels).toContainEqual(["Status", "状态"]);
    expect(layerLabelEntries("en")).toEqual([]);
    const client = readFileSync(
      join(__dirname, "../../public/js/cockpit-en-labels.js"), "utf8");
    expect(client).toContain("makeLayerTranslator");
    expect(client).not.toContain("zh-kept");
  });

  it("canvas labels and title carry no Chinese residue in en", async () => {
    const root = join(__dirname, "../..");
    const brain = readFileSync(join(root, "public/js/cockpit-hologram-brain.js"), "utf8");
    const star = readFileSync(join(root, "public/js/cockpit-knowledge-starmap.js"), "utf8");
    const labels = readFileSync(join(root, "public/js/cockpit-en-labels.js"), "utf8");
    expect(brain).not.toContain("fillText(n.label_zh");
    expect(brain).toContain("n.label_en");
    expect(star).toContain("cfg.growth_hint_en");
    expect(star).toContain("cfg.summary_en");
    expect(labels).toContain("doc.title");
    const { planCockpitHologramBrain } = await import(
      "../../src/lib/cockpit-hologram-brain-core");
    const plan = planCockpitHologramBrain({});
    if (!plan.ok) throw new Error("brain ok");
    for (const n of plan.nodes) expect(CJK.test(n.label_en)).toBe(false);
    expect(plan.nodes.find((n) => n.id === "brain")?.label_en).toBe("Brain");
  });
});
