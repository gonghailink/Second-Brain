import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  buildPresenceSignals,
  PRESENCE_SEATS,
  PRESENCE_STALE_MS,
} from "../../src/lib/presence-core";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";

const NOW = Date.parse("2026-12-23T11:45:00+08:00");

describe("presence true-signal core", () => {
  it("fresh latest event per seat becomes a sourced working signal", () => {
    const out = buildPresenceSignals(
      [
        { actor_id: PRESENCE_SEATS[0].user_id, event: "updated", created_at: NOW - 60_000 },
        { actor_id: PRESENCE_SEATS[1].user_id, event: "created", created_at: NOW - 120_000 },
      ],
      NOW,
    );
    expect(out.signals).toHaveLength(2);
    expect(out.signals[0]).toMatchObject({ seat: "deeprhys", state: "working", source: "entry_events" });
    expect(out.signals[0].activity).toContain("updated");
    expect(out.signals[1]).toMatchObject({ seat: "liudi", state: "working" });
    expect(out.realtime).toBe(false);
    expect(out.price).toBeNull();
  });

  it("stale, unknown-actor and malformed rows emit no signal (never fake)", () => {
    const out = buildPresenceSignals(
      [
        { actor_id: PRESENCE_SEATS[0].user_id, event: "updated", created_at: NOW - PRESENCE_STALE_MS - 1 },
        { actor_id: "usr-unknown", event: "updated", created_at: NOW },
        { actor_id: PRESENCE_SEATS[1].user_id, event: "", created_at: NOW },
        { actor_id: PRESENCE_SEATS[1].user_id, event: "x", created_at: Number.NaN },
      ],
      NOW,
    );
    expect(out.signals).toEqual([]);
    expect(out.seats.map((s) => s.state)).toEqual(["pending", "pending"]);
  });

  it("whitelist and frontend refresh wiring exist, fail-closed", () => {
    expect(UI_WHITELIST["collab-chat"]).toContain("presence");
    const js = readFileSync("public/js/cockpit-avatars.js", "utf8");
    expect(js).toContain("refreshPresence");
    expect(js).toContain('"collab-chat"');
    expect(js).toContain('"presence"');
    const backends = readFileSync("src/lib/cockpit-ui-backends-batch6.ts", "utf8");
    expect(backends).toContain("buildPresenceSignals");
  });
});
