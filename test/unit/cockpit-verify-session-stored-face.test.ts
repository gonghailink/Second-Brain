import { describe, expect, it } from "vitest";
import { rebuildVerifySessionFace } from "../../src/lib/cockpit-ui-backends";

// auth verify_session echoed the stored identity row and the
// session shape raw: a polluted users row put an unbounded or
// lone-surrogate user_id on the face (UTF-8 encode rewrites lone
// halves to U+FFFD, colliding identities), duplicate company
// workspace ids inflated the count, and a smuggled session
// role/exp echoed verbatim. Rebuild to producer shape; anything
// unverifiable fails closed (null -> identity_unresolved).
const session = { userId: "usr-m", role: "member", exp: 1_900_000_000 };
const identity = {
  userId: "usr-m",
  role: "member",
  companyWorkspaceIds: ["ws-1", "ws-2"],
};

describe("cockpit verify_session stored face", () => {
  it("clean identity and owner sentinel pass, duplicates do not inflate", () => {
    expect(rebuildVerifySessionFace(identity, session)).toEqual({
      ok: true, user_id: "usr-m", role: "member",
      session_role: "member", workspaces: 3, session_exp: 1_900_000_000,
    });
    expect(rebuildVerifySessionFace(
      { ...identity, companyWorkspaceIds: ["ws-1", "ws-1", "bad\ud800", "", 42, " ws-2"] },
      session,
    )).toMatchObject({ workspaces: 2 });
    // OAuth legacy sentinel maps to the bootstrap admin row.
    expect(rebuildVerifySessionFace(
      { userId: "usr-owner", role: "admin", companyWorkspaceIds: [] },
      { userId: "owner", role: "admin", exp: 1_900_000_000 },
    )).toMatchObject({ user_id: "usr-owner", role: "admin", workspaces: 1 });
  });

  it("polluted identity/session shapes fail closed, never echo raw", () => {
    const bad: [unknown, unknown][] = [
      [{ ...identity, userId: "usr\ud800m" }, session],
      [{ ...identity, userId: "x".repeat(257) }, session],
      [{ ...identity, userId: "usr-other" }, session],
      [{ ...identity, role: "Admin" }, session],
      [{ ...identity, companyWorkspaceIds: "ws-1" }, session],
      [null, session],
      [identity, { ...session, role: "admin\ud800" + "x".repeat(200) }],
      [identity, { ...session, exp: Number.NaN }],
      [identity, { ...session, exp: Number.POSITIVE_INFINITY }],
      [identity, { ...session, exp: "1900000000" }],
      [identity, { ...session, exp: 9_999_999_999 }],
      [identity, { ...session, exp: 1_900_000_000.5 }],
    ];
    for (const [idn, ses] of bad) {
      const r = rebuildVerifySessionFace(idn, ses);
      expect(r).toBeNull();
      expect(JSON.stringify(r)).not.toContain("\ufffd");
    }
  });
});
