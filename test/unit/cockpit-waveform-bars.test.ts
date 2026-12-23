import { describe, expect, it } from "vitest";
import { planCockpitWaveformBars, WAVEFORM_BAR_COUNT } from "../../src/lib/cockpit-waveform-bars-core";

describe("cockpit waveform bars", () => {
  it("16 bars beside reactor ring, log bands 80Hz-8kHz", () => {
    const r = planCockpitWaveformBars();
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.bars.count).toBe(16);
    expect(WAVEFORM_BAR_COUNT).toBe(16);
    expect(r.beside).toBe("reactor_ring");
    expect(r.bars.bands).toHaveLength(16);
    expect(r.bars.bands[0].lo_hz).toBe(80);
    expect(r.bars.bands[15].hi_hz).toBe(8000);
    for (let i = 1; i < 16; i++)
      expect(r.bars.bands[i].lo_hz).toBeGreaterThan(r.bars.bands[i - 1].lo_hz);
    expect(r.price).toBeNull();
  });
  it("no own mic, no record/upload, peak hold", () => {
    const r = planCockpitWaveformBars({ density: "basic" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.drive.own_mic).toBe(false);
    expect(r.drive.record).toBe(false);
    expect(r.drive.upload).toBe(false);
    expect(r.drive.peak_hold_ms).toBeGreaterThan(0);
    expect(r.bars.count).toBe(16);
  });
  it("reduced motion still, garbage rejected", () => {
    const r = planCockpitWaveformBars({ reducedMotion: true });
    expect(r.ok && r.motion_enabled).toBe(false);
    expect(planCockpitWaveformBars({ density: "x" as never }).ok).toBe(false);
    expect(planCockpitWaveformBars({ motion: "y" as never }).ok).toBe(false);
  });
});
