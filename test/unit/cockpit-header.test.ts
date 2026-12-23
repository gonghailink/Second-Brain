import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Load shipped browser files exactly as served, in a sandbox global.
function loadHeader() {
  const src = readFileSync("public/js/cockpit-header.js", "utf8");
  const g: any = {};
  new Function("window", "globalThis", src)(g, g);
  return g.CockpitHeader;
}

function loadDetectHomeMode() {
  const src = readFileSync("public/js/home.js", "utf8");
  const g: any = { getLocale: () => "zh", t: (k: string) => k };
  const fn = new Function(
    "getLocale",
    "t",
    src + "\nreturn detectHomeMode;",
  );
  return fn(g.getLocale, g.t) as (s: string) => string | null;
}

describe("cockpit header strip (shipped public/js)", () => {
  it("formats a real zh date with weekday", () => {
    const h = loadHeader();
    // 2026-12-23 is a Wednesday.
    expect(h.formatCockpitDate(new Date(2026, 11, 23), "zh")).toBe("2026年12月23日 星期三");
    expect(h.formatCockpitDate(new Date(2026, 0, 1), "zh")).toBe("2026年1月1日 星期四");
    expect(h.formatCockpitDate("not-a-date", "zh")).toBe("");
  });

  it("weather is fail-closed without a complete sourced reading", () => {
    const h = loadHeader();
    expect(h.weatherView(null, "zh")).toEqual({ available: false, label: "天气待接数据源" });
    expect(h.weatherView({ temp_c: 20 }, "zh").available).toBe(false);
    expect(
      h.weatherView({ temp_c: "20", condition: "晴", source: "x", freshness: "t" }, "zh").available,
    ).toBe(false);
    expect(
      h.weatherView({ temp_c: 20.4, condition: "晴", source: "src", freshness: "2026-12-23T11:00+08:00" }, "zh"),
    ).toEqual({
      available: true,
      label: "晴 20°C",
      source: "src",
      freshness: "2026-12-23T11:00+08:00",
    });
  });

  it("headerView carries date plus pending weather, never a fake temp", () => {
    const h = loadHeader();
    const v = h.headerView({ now: new Date(2026, 11, 23), locale: "zh" });
    expect(v.date_label).toBe("2026年12月23日 星期三");
    expect(v.weather.available).toBe(false);
    expect(v.weather.label).not.toMatch(/°C/);
  });

  it("index.html wires the topbar slot and script", () => {
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-header"');
    expect(html).toContain('src="js/cockpit-header.js"');
    const css = readFileSync("public/css/main.css", "utf8");
    expect(css).toContain(".cockpit-header");
  });
});

describe("one-box intent switch, Chinese signals (shipped home.js)", () => {
  it("Chinese questions ask, even without a question mark", () => {
    const detect = loadDetectHomeMode();
    expect(detect("我昨天记了什么")).toBe("ask");
    expect(detect("会员系统搞好了吗")).toBe("ask");
    expect(detect("六弟那边怎么样了呢")).toBe("ask");
    expect(detect("提醒我昨天说了什么")).toBe("ask");
    expect(detect("这个月花了多少？")).toBe("ask");
  });

  it("Chinese capture verbs remember, plain statements still remember", () => {
    const detect = loadDetectHomeMode();
    expect(detect("记住明天开会")).toBe("remember");
    expect(detect("记一下这个想法")).toBe("remember");
    expect(detect("提醒我明天开会")).toBe("remember");
    expect(detect("今天团队效率不错")).toBe("remember");
    expect(detect("")).toBeNull();
  });

  it("English signals unchanged", () => {
    const detect = loadDetectHomeMode();
    expect(detect("what am I working on")).toBe("ask");
    expect(detect("remember that the bus is live")).toBe("remember");
    expect(detect("shipped the chart switch")).toBe("remember");
  });
});

describe("weather refresh wiring (shipped public/js)", () => {
  it("bad coords zero requests, good coords call health.weather", async () => {
    const h = loadHeader();
    const el: any = {
      textContent: "", children: [] as any[],
      ownerDocument: { createElement: () => ({ className: "", textContent: "", title: "", setAttribute() {} }) },
      appendChild(c: any) { this.children.push(c); },
    };
    let calls = 0;
    const fetchFn = async (_u: string, init: any) => {
      calls++;
      expect(JSON.parse(init.body)).toEqual({ column: "health", method: "weather", args: [31.23, 121.47, "zh"] });
      return { json: async () => ({ ok: true, result: { available: true, temp_c: 18.6, condition: "晴间多云", source: "open-meteo", freshness: "2026-12-23T03:00:00.000Z" } }) };
    };
    await h.refreshWeather(el, { locale: "zh", lat: 999, lon: 0, fetchFn });
    expect(calls).toBe(0);
    const view = await h.refreshWeather(el, { locale: "zh", lat: 31.23, lon: 121.47, fetchFn });
    expect(calls).toBe(1);
    expect(view.weather).toMatchObject({ available: true, label: "晴间多云 19°C", source: "open-meteo" });
  });
});
