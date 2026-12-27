import { describe, expect, it } from "vitest";
import {
  PANEL_NODE_GATES,
  TICKET_MINT_LIMIT_PER_MINUTE,
  createTicketMintLimiter,
  decideLitNodes,
  mintPanelTicket,
  resolveGwEnginesBase,
  resolveTicketSession,
} from "../../src/lib/panel-ticket-core";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };
const noGrant = async () => ({ allowed: false });
const allGrant = async () => ({ allowed: true });

// Independent verifier mirroring gw verifyCapabilityTicket (engines.ts).
async function gwVerify(ticket: string, secret: string, now = Date.now()) {
  const [body, sig] = ticket.split(".");
  const b64 = (s: string) =>
    Uint8Array.from(
      atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")),
      (ch) => ch.charCodeAt(0),
    );
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"],
  );
  const ok = await crypto.subtle.verify("HMAC", key, b64(sig), new TextEncoder().encode(body));
  if (!ok) return null;
  const p = JSON.parse(new TextDecoder().decode(b64(body)));
  if (!p.sub || !p.ws || !Array.isArray(p.caps) || p.exp < now) return null;
  return p;
}

describe("panel true ticket", () => {
  it("gate table is 20 = basic8 + advanced2 + team9 + platform_off1", () => {
    expect(PANEL_NODE_GATES).toHaveLength(20);
    const count = (g: string) => PANEL_NODE_GATES.filter((n) => n.gate === g).length;
    expect([count("basic"), count("advanced"), count("team_only"), count("platform_off")])
      .toEqual([8, 2, 9, 1]);
  });

  it("member no grant: lit basic7 (brain-article role_not_in_gw), rest withheld", async () => {
    const d = await decideLitNodes(member, noGrant);
    expect(d.lit).toHaveLength(7);
    expect(d.withheld).toHaveLength(13);
    expect(d.withheld).toContainEqual({ id: "brain-article", reason: "role_not_in_gw" });
    expect(d.caps).not.toContain("d1:read:articles");
    expect(d.caps).not.toContain("switch:read:data_sale");
    expect(d.caps).not.toContain("registry:read:call_gates");
    expect(d.caps).toContain("d1:read:series");
  });

  it("member with grants: data-sale lit, matrix-social role_not_in_gw, team/off withheld", async () => {
    const d = await decideLitNodes(member, allGrant);
    expect(d.lit).toHaveLength(8);
    expect(d.withheld).toContainEqual({ id: "matrix-social", reason: "role_not_in_gw" });
    expect(d.caps).not.toContain("d1:read:audit_metadata");
    expect(d.caps).toContain("switch:read:data_sale");
    expect(d.withheld.map((w) => w.id)).toContain("call-placeholder");
  });

  it("admin direct: lit19, platform_off blocks even admin", async () => {
    const d = await decideLitNodes(admin, noGrant);
    expect(d.lit).toHaveLength(19);
    expect(d.withheld).toEqual([{ id: "call-placeholder", reason: "platform_off" }]);
  });

  it("minted ticket verifies with gw algorithm; member maps to user role", async () => {
    const d = await decideLitNodes(member, noGrant);
    const m = await mintPanelTicket({
      session: member, workspaceId: "ws-1", caps: d.caps, secret: "test-secret",
    });
    const p = await gwVerify(m.ticket, "test-secret");
    expect(p.sub).toBe("usr-m");
    expect(p.ws).toBe("ws-1");
    expect(p.role).toBe("user");
    expect(p.caps).toEqual(d.caps);
    expect(await gwVerify(m.ticket, "wrong-secret")).toBeNull();
    expect(await gwVerify(m.ticket, "test-secret", m.exp + 1)).toBeNull();
  });

  it("gw_base is absolute https (panel origin != gw origin)", () => {
    expect(resolveGwEnginesBase(undefined)).toBe("https://gw.333200.xyz/engines");
    expect(resolveGwEnginesBase("https://gw.example.com/engines/"))
      .toBe("https://gw.example.com/engines");
    expect(resolveGwEnginesBase("/engines")).toBe("https://gw.333200.xyz/engines");
    expect(resolveGwEnginesBase("http://gw.333200.xyz/engines"))
      .toBe("https://gw.333200.xyz/engines");
    expect(resolveGwEnginesBase("not a url")).toBe("https://gw.333200.xyz/engines");
  });

  it("no secret fails closed", async () => {
    await expect(
      mintPanelTicket({ session: member, workspaceId: "ws-1", caps: [], secret: undefined }),
    ).rejects.toThrow("ticket_secret_missing_fail_closed");
  });

  it("mint re-reads users row: frozen/demoted session snapshot cannot mint admin", async () => {
    // Session snapshot says admin (7-day KV); row is truth at mint time.
    expect(resolveTicketSession(admin, null)).toBeNull();
    expect(resolveTicketSession(admin, { role: "admin", suspended: 1 })).toBeNull();
    expect(resolveTicketSession(admin, { role: "admin", removed_at: 123 })).toBeNull();
    const demoted = resolveTicketSession(admin, { role: "member", suspended: 0, removed_at: null });
    expect(demoted?.role).toBe("member");
    const d = await decideLitNodes(demoted!, noGrant);
    const m = await mintPanelTicket({ session: demoted!, workspaceId: "ws-1", caps: d.caps, secret: "test-secret" });
    expect((await gwVerify(m.ticket, "test-secret")).role).toBe("user");
    expect(resolveTicketSession(member, { role: "admin", suspended: 0 })?.role).toBe("admin");
  });

  it("effective-session row shape: polluted users row fails closed like identity SQL", () => {
    // Identity SQL admits only suspended = 0 AND removed_at null/0.
    // Number() coercion used to wave polluted shapes past this
    // resolver (the effective-session root for every cockpit face):
    // removed_at "abc" -> NaN not > 0, suspended ""/false/[] -> 0.
    const polluted: Array<Record<string, unknown>> = [
      { role: "admin", suspended: 0, removed_at: "abc" },
      { role: "admin", suspended: 0, removed_at: -5 },
      { role: "admin", suspended: 0, removed_at: 0.5 },
      { role: "admin", suspended: 0, removed_at: "0" },
      { role: "admin", suspended: "", removed_at: null },
      { role: "admin", suspended: false, removed_at: null },
      { role: "admin", suspended: null, removed_at: null },
      { role: "admin", suspended: [], removed_at: null },
      { role: "admin", suspended: "0", removed_at: null },
      { role: "admin", removed_at: null },
    ];
    for (const row of polluted) {
      expect(resolveTicketSession(admin, row)).toBeNull();
    }
    expect(resolveTicketSession(admin, "admin" as never)).toBeNull();
    expect(resolveTicketSession(admin, [] as never)).toBeNull();
    // Producer shapes still pass: suspended 0, removed_at null/0/absent.
    expect(resolveTicketSession(admin, { role: "admin", suspended: 0, removed_at: null })?.role).toBe("admin");
    expect(resolveTicketSession(admin, { role: "admin", suspended: 0, removed_at: 0 })?.role).toBe("admin");
    expect(resolveTicketSession(member, { role: "member", suspended: 0 })?.role).toBe("member");
  });

  it("mint brake: per-user cap, other user unaffected, window resets", () => {
    // Gap this closes: status/intent brake per session user, the ticket
    // face re-minted unbounded (each mint = D1 re-read + can_use fan-out).
    let t = 1_000_000;
    const limiter = createTicketMintLimiter(() => t);
    for (let i = 0; i < TICKET_MINT_LIMIT_PER_MINUTE; i++) {
      expect(limiter.check("usr-m")).toBe(true);
    }
    expect(limiter.check("usr-m")).toBe(false);
    expect(limiter.check("usr-other")).toBe(true);
    t += 60_000;
    expect(limiter.check("usr-m")).toBe(true);
  });
});
