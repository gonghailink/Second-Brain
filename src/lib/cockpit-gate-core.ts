// Cockpit gate core — pure logic, no bindings. Ruling 2026-12-22: session 7d,
// member full access, admin superset (admin-only /cockpit/admin*).
export const COCKPIT_COOKIE = "sb_cockpit";
export const SESSION_TTL_SECONDS = 7 * 24 * 3600;
export const SESSION_KV_PREFIX = "cockpit-session:";
export const LOGIN_RATE_LIMIT = 10; // attempts per window per IP
export const LOGIN_RATE_WINDOW_SECONDS = 600;

export interface CockpitSession {
  userId: string;
  role: "admin" | "member";
  exp: number; // epoch seconds
}

export type GateDecision =
  | { action: "allow"; session: CockpitSession }
  | { action: "login-page" }
  | { action: "redirect-login" }
  | { action: "unauthorized" }
  | { action: "forbidden" }
  | { action: "not-cockpit" };

export function isCockpitPath(pathname: string): boolean {
  return pathname === "/cockpit" || pathname.startsWith("/cockpit/");
}

export function parseCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    if (part.slice(0, eq).trim() === name) {
      const v = part.slice(eq + 1).trim();
      return v.length > 0 ? v : null;
    }
  }
  return null;
}

export function sessionCookieHeader(sessionId: string): string {
  return `${COCKPIT_COOKIE}=${sessionId}; HttpOnly; Secure; SameSite=Lax; Path=/cockpit; Max-Age=${SESSION_TTL_SECONDS}`;
}

export function clearCookieHeader(): string {
  return `${COCKPIT_COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/cockpit; Max-Age=0`;
}

export function isNavigationRequest(request: Request): boolean {
  const mode = request.headers.get("sec-fetch-mode");
  if (mode) return mode === "navigate";
  return (request.headers.get("accept") ?? "").includes("text/html");
}

/** Decide gate outcome. session=null means anonymous / expired / revoked. */
export function decideGate(
  pathname: string,
  session: CockpitSession | null,
  navigation: boolean,
  nowSeconds: number,
): GateDecision {
  if (!isCockpitPath(pathname)) return { action: "not-cockpit" };
  if (pathname === "/cockpit/login") return { action: "login-page" };
  const live = session !== null && session.exp > nowSeconds;
  if (!live) {
    return navigation ? { action: "redirect-login" } : { action: "unauthorized" };
  }
  if (pathname.startsWith("/cockpit/admin") && session.role !== "admin") {
    return { action: "forbidden" };
  }
  return { action: "allow", session };
}

export function parseSession(raw: string | null): CockpitSession | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<CockpitSession>;
    if (
      typeof v.userId === "string" &&
      (v.role === "admin" || v.role === "member") &&
      typeof v.exp === "number"
    ) {
      return { userId: v.userId, role: v.role, exp: v.exp };
    }
  } catch {
    /* malformed KV value = anonymous */
  }
  return null;
}
