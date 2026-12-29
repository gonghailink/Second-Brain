import type { Env } from "../env";
import { resolveIdentityFromToken, secretEquals } from "../lib/identity";
import { ownerPassword, PASSWORD_NOT_SET_MESSAGE } from "../lib/owner-password";
import { authorizeErrorHint, authorizeErrorHtml, loginHtml } from "./pages";
import { checkOAuthAuthorizeBrake, checkOAuthAuthorizePageBrake, oauthDenyResponse, parseAuthorizePassword } from "../lib/oauth-firewall";

export async function handleOAuthAuthorize(request: Request, env: Env): Promise<Response> {
  // Firewall (docs/firewall-registry/README.md): the password POST accepts
  // the AUTH_TOKEN or any member token, so it gets the same per-IP brake
  // discipline as the cockpit login face — checked before any KV/D1 work.
  if (request.method === "POST" && !checkOAuthAuthorizeBrake(request)) {
    return oauthDenyResponse(429, "rate_limited");
  }
  // The page load itself is unauthenticated and parseAuthRequest
  // below looks the client_id up in KV per load — braked on its own
  // bucket (see oauth-firewall.ts), checked before any provider work.
  if (request.method !== "POST" && !checkOAuthAuthorizePageBrake(request)) {
    return oauthDenyResponse(429, "rate_limited");
  }
  let oauthReq: any;
  try {
    // workers-oauth-provider mis-parses POST bodies; pass a URL-only GET clone
    // so parseAuthRequest reads the query params cleanly.
    const parseReq = request.method === "POST" ? new Request(request.url, { method: "GET" }) : request;
    oauthReq = await (env as any).OAUTH_PROVIDER.parseAuthRequest(parseReq);
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    console.error("OAuth authorize parse failed:", detail);
    return new Response(authorizeErrorHtml(authorizeErrorHint(detail), detail), {
      status: 400, headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }
  if (request.method === "POST") {
    const password = await parseAuthorizePassword(request);
    if (password === null) return oauthDenyResponse(413, "payload_too_large");
    let grantUserId = "owner";
    let propsUserId = "owner";
    // Constant-time compare, same secretEquals the REST/MCP
    // AUTH_TOKEN passthroughs use: this was the last plain !==
    // against the deployment password, leaking the matching
    // prefix through timing. The non-empty guard matters too —
    // with AUTH_TOKEN unset/empty, an empty password field
    // compared equal and granted owner outright.
    const ownerPw = ownerPassword(env);
    const isDeploymentToken = Boolean(ownerPw) && (await secretEquals(password, ownerPw as string));
    if (!isDeploymentToken) {
      const identity = await resolveIdentityFromToken(password, env);
      if (!identity) {
        return new Response(loginHtml(ownerPassword(env) === null ? PASSWORD_NOT_SET_MESSAGE : "Invalid token"), {
          status: 401, headers: { "Content-Type": "text/html" },
        });
      }
      grantUserId = identity.userId;
      propsUserId = identity.userId;
    }
    // BE-5: the client's own registered name, read once at sign-in so every later
    // request carries it on ctx.props at no extra cost (src/mcp/client-label.ts,
    // resolveClientLabel's source 1). Absent entirely, not stored as "", when the
    // client registered without one — an empty prop and a missing prop must not
    // read the same to a caller checking `"clientName" in props`.
    const client = await (env as any).OAUTH_PROVIDER.lookupClient(oauthReq.clientId);
    const clientName = client?.clientName;
    const { redirectTo } = await (env as any).OAUTH_PROVIDER.completeAuthorization({
      request: oauthReq,
      userId: grantUserId,
      scope: oauthReq.scope,
      props: { userId: propsUserId, clientId: oauthReq.clientId, ...(clientName ? { clientName } : {}) },
    });
    return Response.redirect(redirectTo, 302);
  }
  return new Response(loginHtml(), { headers: { "Content-Type": "text/html" } });
}
