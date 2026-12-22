import { describe, expect, it } from "vitest";
import {
  decideGate,
  parseCookie,
  parseSession,
  sessionCookieHeader,
} from "../../src/lib/cockpit-gate-core";

const now = 1_800_000_000;
const member = { userId: "usr-m", role: "member" as const, exp: now + 3600 };
const admin = { userId: "usr-a", role: "admin" as const, exp: now + 3600 };

describe("cockpit gate", () => {
  it("anonymous navigation redirects to login", () => {
    expect(decideGate("/cockpit/", null, true, now).action).toBe("redirect-login");
  });
  it("anonymous JSON direct link is 401-class", () => {
    expect(decideGate("/cockpit/junshi-unified-card-2026-12-22.json", null, false, now).action).toBe("unauthorized");
  });
  it("member full access incl. JSON", () => {
    expect(decideGate("/cockpit/index.html", member, true, now).action).toBe("allow");
    expect(decideGate("/cockpit/chair-star-index-2026-12-22.json", member, false, now).action).toBe("allow");
  });
  it("member blocked from admin surface, admin superset allowed", () => {
    expect(decideGate("/cockpit/admin", member, true, now).action).toBe("forbidden");
    expect(decideGate("/cockpit/admin", admin, true, now).action).toBe("allow");
    expect(decideGate("/cockpit/", admin, true, now).action).toBe("allow");
  });
  it("expired session = anonymous", () => {
    const dead = { ...member, exp: now - 1 };
    expect(decideGate("/cockpit/", dead, false, now).action).toBe("unauthorized");
  });
  it("login page reachable, non-cockpit untouched", () => {
    expect(decideGate("/cockpit/login", null, true, now).action).toBe("login-page");
    expect(decideGate("/entries", null, true, now).action).toBe("not-cockpit");
  });
  it("cookie parse + 7d header + session parse guards", () => {
    expect(parseCookie("a=1; sb_cockpit=abc123; b=2", "sb_cockpit")).toBe("abc123");
    expect(parseCookie(null, "sb_cockpit")).toBeNull();
    expect(sessionCookieHeader("x")).toContain("Max-Age=604800");
    expect(sessionCookieHeader("x")).toContain("HttpOnly");
    expect(parseSession('{"userId":"u","role":"member","exp":1}')).not.toBeNull();
    expect(parseSession('{"userId":"u","role":"root","exp":1}')).toBeNull();
    expect(parseSession("not-json")).toBeNull();
  });
});
