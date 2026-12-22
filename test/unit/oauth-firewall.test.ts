/**
 * OAuth face firewall: authorize password brake + capped body, register
 * brake + capped body. Registry: docs/firewall-registry/README.md.
 */
import { describe, it, expect, vi } from "vitest";
import {
  capOAuthTokenRequest,
  checkOAuthAuthorizeBrake,
  checkOAuthRegisterBrake,
  checkOAuthTokenBrake,
  oauthDenyResponse,
  parseAuthorizePassword,
  OAUTH_AUTHORIZE_LIMIT_PER_MINUTE,
  OAUTH_AUTHORIZE_PAGE_LIMIT_PER_MINUTE,
  OAUTH_REGISTER_LIMIT_PER_MINUTE,
  OAUTH_TOKEN_LIMIT_PER_MINUTE,
  OAUTH_TOKEN_MAX_BODY_BYTES,
} from "../../src/lib/oauth-firewall";
import { MembershipRateLimiter } from "../../src/lib/membership-firewall";
import { augmentOAuthRegistrationRequest, CURSOR_MCP_REDIRECT_URIS } from "../../src/oauth/register";
import { handleOAuthAuthorize } from "../../src/oauth/authorize";
import { makeTestEnv } from "../helpers/make-env";
import type { Env } from "../../src/env";

function req(ip: string, path = "/oauth/authorize") {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: { "cf-connecting-ip": ip },
  });
}

describe("oauth brakes", () => {
  it("authorize brake allows the limit then refuses, per IP", () => {
    const limiter = new MembershipRateLimiter(OAUTH_AUTHORIZE_LIMIT_PER_MINUTE);
    for (let i = 0; i < OAUTH_AUTHORIZE_LIMIT_PER_MINUTE; i++) {
      expect(checkOAuthAuthorizeBrake(req("203.0.113.1"), limiter)).toBe(true);
    }
    expect(checkOAuthAuthorizeBrake(req("203.0.113.1"), limiter)).toBe(false);
    expect(checkOAuthAuthorizeBrake(req("203.0.113.2"), limiter)).toBe(true);
  });

  it("register brake allows the limit then refuses, per IP", () => {
    const limiter = new MembershipRateLimiter(OAUTH_REGISTER_LIMIT_PER_MINUTE);
    for (let i = 0; i < OAUTH_REGISTER_LIMIT_PER_MINUTE; i++) {
      expect(checkOAuthRegisterBrake(req("203.0.113.3", "/oauth/register"), limiter)).toBe(true);
    }
    expect(checkOAuthRegisterBrake(req("203.0.113.3", "/oauth/register"), limiter)).toBe(false);
    expect(checkOAuthRegisterBrake(req("203.0.113.4", "/oauth/register"), limiter)).toBe(true);
  });

  it("token brake allows the limit then refuses, per IP", () => {
    const limiter = new MembershipRateLimiter(OAUTH_TOKEN_LIMIT_PER_MINUTE);
    for (let i = 0; i < OAUTH_TOKEN_LIMIT_PER_MINUTE; i++) {
      expect(checkOAuthTokenBrake(req("203.0.113.5", "/oauth/token"), limiter)).toBe(true);
    }
    expect(checkOAuthTokenBrake(req("203.0.113.5", "/oauth/token"), limiter)).toBe(false);
    expect(checkOAuthTokenBrake(req("203.0.113.6", "/oauth/token"), limiter)).toBe(true);
  });

  it("deny response is private no-store, 429 carries Retry-After, no CORS wildcard", () => {
    const res = oauthDenyResponse(429, "rate_limited");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("retry-after")).toBe("60");
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
  });
});

describe("parseAuthorizePassword", () => {
  function post(body: string) {
    return new Request("http://localhost/oauth/authorize", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
  }

  it("reads and trims the password", async () => {
    expect(await parseAuthorizePassword(post("password=%20secret%20"))).toBe("secret");
  });

  it("missing field is empty, not null", async () => {
    expect(await parseAuthorizePassword(post("other=1"))).toBe("");
  });

  it("oversize body refuses instead of unbounded formData", async () => {
    expect(await parseAuthorizePassword(post(`password=${"x".repeat(5000)}`))).toBeNull();
  });

  it("password over 512 chars refuses, exactly 512 passes", async () => {
    expect(await parseAuthorizePassword(post(`password=${"x".repeat(513)}`))).toBeNull();
    expect(await parseAuthorizePassword(post(`password=${"x".repeat(512)}`))).toBe("x".repeat(512));
  });
});

describe("augmentOAuthRegistrationRequest body cap", () => {
  it("oversize registration body returns null (413 upstream), no KV-bound request built", async () => {
    const res = await augmentOAuthRegistrationRequest(new Request("http://localhost/oauth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ client_name: "x".repeat(20_000), redirect_uris: [] }),
    }));
    expect(res).toBeNull();
  });

  it("normal registration still merges the Cursor redirect URIs", async () => {
    const res = await augmentOAuthRegistrationRequest(new Request("http://localhost/oauth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ client_name: "c", redirect_uris: ["https://a.example/cb"] }),
    }));
    expect(res).not.toBeNull();
    const body = await res!.json() as any;
    expect(body.redirect_uris).toContain("https://a.example/cb");
    for (const uri of CURSOR_MCP_REDIRECT_URIS) expect(body.redirect_uris).toContain(uri);
  });

  it("non-JSON body passes through for the provider to refuse in its own shape", async () => {
    const original = new Request("http://localhost/oauth/register", {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: "not json",
    });
    const res = await augmentOAuthRegistrationRequest(original);
    expect(res).not.toBeNull();
    expect(await res!.text()).toBe("not json");
  });
});

describe("capOAuthTokenRequest body cap", () => {
  function tokenPost(body: BodyInit) {
    return new Request("http://localhost/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
  }

  it("oversize token body returns null (413 upstream), no provider-bound request built", async () => {
    const res = await capOAuthTokenRequest(tokenPost(`refresh_token=${"x".repeat(OAUTH_TOKEN_MAX_BODY_BYTES)}`));
    expect(res).toBeNull();
  });

  it("normal exchange body passes byte-faithfully with headers preserved", async () => {
    const body = "grant_type=refresh_token&refresh_token=abc%2Bdef&client_id=c1";
    const res = await capOAuthTokenRequest(tokenPost(body));
    expect(res).not.toBeNull();
    expect(await res!.text()).toBe(body);
    expect(res!.headers.get("content-type")).toBe("application/x-www-form-urlencoded");
  });

  it("invalid UTF-8 bytes are not collapsed by a decode round-trip", async () => {
    const raw = new Uint8Array([0x63, 0x6f, 0x64, 0x65, 0x3d, 0xff, 0xfe]); // "code=" + invalid bytes
    const res = await capOAuthTokenRequest(tokenPost(raw));
    expect(res).not.toBeNull();
    expect(new Uint8Array(await res!.arrayBuffer())).toEqual(raw);
  });

  it("empty body rebuilds without a body for the provider to refuse in its own shape", async () => {
    const res = await capOAuthTokenRequest(new Request("http://localhost/oauth/token", { method: "POST" }));
    expect(res).not.toBeNull();
    expect(await res!.text()).toBe("");
  });
});

describe("handleOAuthAuthorize brake wiring", () => {
  it("the 11th password POST from one IP is 429 before any provider/D1 work", async () => {
    const env = makeTestEnv() as Env;
    const parseAuthRequest = vi.fn().mockResolvedValue({ clientId: "client-1", scope: [] });
    (env as any).OAUTH_PROVIDER = {
      parseAuthRequest,
      lookupClient: vi.fn().mockResolvedValue({}),
      completeAuthorization: vi.fn().mockResolvedValue({ redirectTo: "https://client.example/cb" }),
    };
    const post = () => new Request("http://localhost/oauth/authorize", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "cf-connecting-ip": "198.51.100.77",
      },
      body: "password=wrong",
    });
    for (let i = 0; i < OAUTH_AUTHORIZE_LIMIT_PER_MINUTE; i++) {
      const res = await handleOAuthAuthorize(post(), env);
      expect(res.status).toBe(401);
    }
    const callsBefore = parseAuthRequest.mock.calls.length;
    const blocked = await handleOAuthAuthorize(post(), env);
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("cache-control")).toBe("private, no-store");
    expect(parseAuthRequest.mock.calls.length).toBe(callsBefore);
  });
});

describe("handleOAuthAuthorize page brake wiring", () => {
  it("the 31st authorize-page GET from one IP is 429 before any provider/KV work", async () => {
    const env = makeTestEnv() as Env;
    const parseAuthRequest = vi.fn().mockResolvedValue({ clientId: "client-1", scope: [] });
    (env as any).OAUTH_PROVIDER = {
      parseAuthRequest,
      lookupClient: vi.fn().mockResolvedValue({}),
      completeAuthorization: vi.fn().mockResolvedValue({ redirectTo: "https://client.example/cb" }),
    };
    const get = () => new Request("http://localhost/oauth/authorize?client_id=client-1", {
      headers: { "cf-connecting-ip": "198.51.100.80" },
    });
    for (let i = 0; i < OAUTH_AUTHORIZE_PAGE_LIMIT_PER_MINUTE; i++) {
      const res = await handleOAuthAuthorize(get(), env);
      expect(res.status).toBe(200);
    }
    const callsBefore = parseAuthRequest.mock.calls.length;
    const blocked = await handleOAuthAuthorize(get(), env);
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("cache-control")).toBe("private, no-store");
    expect(parseAuthRequest.mock.calls.length).toBe(callsBefore);
  });
});

describe("handleOAuthAuthorize deployment-token compare", () => {
  function envWith(authToken: string) {
    const env = makeTestEnv() as Env;
    (env as any).AUTH_TOKEN = authToken;
    const completeAuthorization = vi.fn().mockResolvedValue({ redirectTo: "https://client.example/cb" });
    (env as any).OAUTH_PROVIDER = {
      parseAuthRequest: vi.fn().mockResolvedValue({ clientId: "client-1", scope: [] }),
      lookupClient: vi.fn().mockResolvedValue({}),
      completeAuthorization,
    };
    return { env, completeAuthorization };
  }
  function post(ip: string, body: string) {
    return new Request("http://localhost/oauth/authorize", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", "cf-connecting-ip": ip },
      body,
    });
  }

  it("empty deployment token never grants owner to an empty password", async () => {
    const { env, completeAuthorization } = envWith("");
    const res = await handleOAuthAuthorize(post("198.51.100.78", "other=1"), env);
    expect(res.status).toBe(401);
    expect(completeAuthorization).not.toHaveBeenCalled();
  });

  it("the real deployment token still grants", async () => {
    const { env, completeAuthorization } = envWith("test-token");
    const res = await handleOAuthAuthorize(post("198.51.100.79", "password=" + "test-token"), env);
    expect(res.status).toBe(302);
    expect(completeAuthorization).toHaveBeenCalledTimes(1);
  });
});
