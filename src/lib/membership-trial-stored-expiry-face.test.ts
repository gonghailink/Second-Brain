import { describe, expect, it } from "vitest";
import { planAdvancedTrial } from "./membership-trial-core";

const NOW = "2026-12-28T00:00:00.000Z";
const base = {
  current_tier: "entry",
  trial_used: true,
  prior_tier: "entry",
  now: NOW,
};

describe("member trial stored expiry face", () => {
  it("far-future stored expiry never reads active forever", () => {
    for (const exp of [
      "9999-12-31T00:00:00.000Z",
      "2027-06-01T00:00:00.000Z", // beyond 7d grant window
      "2026-12-28T00:00:00.000Z".replace("2026", "2036"),
    ]) {
      const p = planAdvancedTrial({ ...base, trial_expires_at: exp });
      expect(p.state).toBe("used");
      expect(p.effective_tier).toBe("entry");
      expect(p.expires_at).toBeNull();
      expect(p.eligible).toBe(false);
      expect(p.purchasable).toBe(false);
    }
  });

  it("lenient/malformed expiry forms are unverifiable, not echoed", () => {
    for (const exp of [
      "Jan 4 2027",
      "2027/01/04",
      "2027-01-04",
      "2027-01-04T00:00:00", // no timezone
      "2027-01-04T00:00:00.000Z\ud800",
      "x".repeat(200),
      1798761600000,
      null,
    ]) {
      const p = planAdvancedTrial({ ...base, trial_expires_at: exp });
      expect(p.state).toBe("used");
      expect(p.expires_at).toBeNull();
      expect(JSON.stringify(p)).not.toContain("\ufffd");
    }
  });

  it("producer-shaped active/expired trials still read true", () => {
    const active = planAdvancedTrial({
      ...base,
      trial_expires_at: "2027-01-04T00:00:00.000Z", // exactly +7d
    });
    expect(active.state).toBe("active");
    expect(active.effective_tier).toBe("advanced");
    expect(active.expires_at).toBe("2027-01-04T00:00:00.000Z");

    const expired = planAdvancedTrial({
      ...base,
      trial_expires_at: "2026-12-20T00:00:00.000Z",
    });
    expect(expired.state).toBe("expired");
    expect(expired.effective_tier).toBe("entry");
    expect(expired.expires_at).toBe("2026-12-20T00:00:00.000Z");

    const offset = planAdvancedTrial({
      ...base,
      trial_expires_at: "2027-01-04T08:00:00+08:00",
    });
    expect(offset.state).toBe("active");
    expect(offset.expires_at).toBe("2027-01-04T00:00:00.000Z");
  });

  it("malformed now cannot judge active or expired", () => {
    const p = planAdvancedTrial({
      ...base,
      now: "not-a-time",
      trial_expires_at: "2027-01-04T00:00:00.000Z",
    });
    expect(p.state).toBe("used");
    expect(p.expires_at).toBeNull();
  });
});
