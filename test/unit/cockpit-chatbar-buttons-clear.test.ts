import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

// Desktop bottom chat bars (filter + input, in flow below the
// 100dvh room) must never cover the six buttons: CSS fallback
// anchors the row above them in conversation state, JS docks
// to the measured bar height. Home state keeps 14px.
const css = readFileSync("public/css/main.css", "utf8");
const require = createRequire(import.meta.url);
const { dockButtons } = require("../../public/js/cockpit-fullscreen-nav.js");

function fakeDoc(bars: Record<string, { offsetHeight: number; display: string }>) {
  const buttons: any = {
    style: {} as Record<string, string>,
    attrs: {} as Record<string, string>,
    setAttribute(k: string, v: string) { this.attrs[k] = v; },
    removeAttribute(k: string) { delete this.attrs[k]; },
  };
  const screen = {
    querySelector: (sel: string) => bars[sel] ?? null,
  };
  const room = { querySelector: () => buttons };
  const doc = {
    getElementById: (id: string) =>
      id === "cockpit-control-room" ? room : id === "screen-home" ? screen : null,
  };
  const win = {
    innerWidth: 1600,
    getComputedStyle: (el: any) => ({ display: el.display }),
  };
  return { doc, win, buttons };
}

describe("cockpit desktop chat bars clear of six buttons", () => {
  it("CSS fallback: conversation state anchors row above bars", () => {
    expect(css).toContain(
      '#screen-home:not(.home-visible) #cockpit-control-room[data-first-screen="true"]>.cockpit-panel-buttons',
    );
    expect(css).toContain("bottom:calc(124px + env(safe-area-inset-bottom))");
    // Home anchor unchanged.
    expect(css).toContain("bottom:calc(14px + env(safe-area-inset-bottom))");
  });

  it("JS docks row 14px above measured visible bars", () => {
    const { doc, win, buttons } = fakeDoc({
      ".filter-bar": { offsetHeight: 48, display: "block" },
      ".input-bar": { offsetHeight: 62, display: "block" },
    });
    expect(dockButtons(doc, win)).toBe(110);
    expect(buttons.style.bottom).toBe("124px");
    expect(buttons.attrs["data-chatbar-clear"]).toBe("true");
    expect(buttons.attrs["data-chatbar-px"]).toBe("110");
  });

  it("grown textarea: dock follows measured height", () => {
    const { doc, win, buttons } = fakeDoc({
      ".filter-bar": { offsetHeight: 48, display: "block" },
      ".input-bar": { offsetHeight: 118, display: "block" },
    });
    expect(dockButtons(doc, win)).toBe(166);
    expect(buttons.style.bottom).toBe("180px");
  });

  it("bars hidden (home) or phone: inline cleared, CSS rules", () => {
    const hidden = fakeDoc({
      ".filter-bar": { offsetHeight: 48, display: "none" },
      ".input-bar": { offsetHeight: 62, display: "none" },
    });
    hidden.buttons.style.bottom = "124px";
    expect(dockButtons(hidden.doc, hidden.win)).toBe(0);
    expect(hidden.buttons.style.bottom).toBe("");
    const phone = fakeDoc({
      ".filter-bar": { offsetHeight: 48, display: "block" },
      ".input-bar": { offsetHeight: 62, display: "block" },
    });
    phone.win.innerWidth = 390;
    expect(dockButtons(phone.doc, phone.win)).toBe(0);
    expect(phone.buttons.style.bottom).toBe("");
  });
});
