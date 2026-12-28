import { describe, it, expect } from "vitest";
import { augmentOAuthRegistrationRequest, CURSOR_MCP_REDIRECT_URIS } from "../../src/oauth/register";

function post(body: string) {
  return new Request("http://localhost/oauth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
}

describe("brain226 oauth register depth face", () => {
  it("flat registration with brackets inside strings still merges redirect URIs", async () => {
    const res = await augmentOAuthRegistrationRequest(post(JSON.stringify({
      client_name: '[[[[[[[[["[[{',
      redirect_uris: ["https://a.example/cb"],
    })));
    expect(res).not.toBeNull();
    const body = await res!.json() as any;
    expect(body.client_name).toBe('[[[[[[[[["[[{');
    expect(body.redirect_uris).toContain("https://a.example/cb");
    for (const uri of CURSOR_MCP_REDIRECT_URIS) expect(body.redirect_uris).toContain(uri);
  });

  it("depth bomb inside the byte cap refuses instead of reaching JSON.parse", async () => {
    const bomb = `{"client_name":"c","x":${"[".repeat(2000)}${"]".repeat(2000)}}`;
    expect(bomb.length).toBeLessThan(16_384);
    expect(await augmentOAuthRegistrationRequest(post(bomb))).toBeNull();
    const objectBomb = `{"x":${'{"x":'.repeat(100)}1${"}".repeat(100)}}`;
    expect(await augmentOAuthRegistrationRequest(post(objectBomb))).toBeNull();
  });

  it("at-cap depth 8 passes, depth 9 refuses", async () => {
    const atCap = `{"client_name":"c","x":${"[".repeat(7)}${"]".repeat(7)}}`;
    const res = await augmentOAuthRegistrationRequest(post(atCap));
    expect(res).not.toBeNull();
    const body = await res!.json() as any;
    for (const uri of CURSOR_MCP_REDIRECT_URIS) expect(body.redirect_uris).toContain(uri);
    const overCap = `{"client_name":"c","x":${"[".repeat(8)}${"]".repeat(8)}}`;
    expect(await augmentOAuthRegistrationRequest(post(overCap))).toBeNull();
  });
});
