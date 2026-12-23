import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-expect-error plain JS client, no types
import client from "../../public/js/cockpit-chart-source.js";

describe("cockpit chart source frontend (自添加源入口)", () => {
  it("callAddSource posts chart/add_source kind=user and validates echo", async () => {
    let body: any;
    const fakeFetch = async (_url: string, init: any) => {
      body = JSON.parse(init.body);
      return {
        ok: true,
        json: async () => ({
          ok: true,
          result: { sid: "stablecoin", kind: "user", key_ref: "my-key" },
        }),
      };
    };
    const r = await client.callAddSource(fakeFetch, "stablecoin", "my-key");
    expect(body).toEqual({
      column: "chart",
      method: "add_source",
      args: [{ sid: "stablecoin", kind: "user", key_ref: "my-key" }],
    });
    expect(r.sid).toBe("stablecoin");
  });

  it("garbage refused locally with zero requests (bad sid / no key_ref / key value shape)", async () => {
    let calls = 0;
    const fakeFetch = async () => {
      calls++;
      throw new Error("should not fetch");
    };
    await expect(client.callAddSource(fakeFetch, "bad sid!", "k")).rejects.toThrow("bad_sid");
    await expect(client.callAddSource(fakeFetch, "ok-sid", "")).rejects.toThrow(
      "user_key_ref_required",
    );
    await expect(
      client.callAddSource(fakeFetch, "ok-sid", "sk-" + "a".repeat(48)),
    ).rejects.toThrow("bad_key_ref");
    expect(calls).toBe(0);
  });

  it("backend error and mismatched echo surface fail-closed", async () => {
    const errFetch = async () => ({
      ok: false,
      status: 403,
      json: async () => ({ ok: false, reason: "source_limit" }),
    });
    await expect(client.callAddSource(errFetch, "s1", "k1")).rejects.toThrow("source_limit");
    const badEcho = async () => ({
      ok: true,
      json: async () => ({
        ok: true,
        result: { sid: "other", kind: "user", key_ref: "k1" },
      }),
    });
    await expect(client.callAddSource(badEcho, "s1", "k1")).rejects.toThrow(
      "bad_add_source_response",
    );
  });

  it("form says reference-name only, added row escapes sid", () => {
    const form = client.renderForm();
    expect(form).toContain("自添加数据源");
    expect(form).toContain("不填钥匙值");
    expect(form).toContain("cockpit-chart-source-add");
    const html = client.renderAdded({
      sid: "<b>x</b>",
      kind: "user",
      key_ref: "my-key",
    });
    expect(html).toContain("&lt;b&gt;");
    expect(html).not.toContain("<b>x</b>");
  });

  it("index.html wires container + msg + script in chart section", () => {
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-chart-source"');
    expect(html).toContain('id="cockpit-chart-source-msg"');
    expect(html).toContain("js/cockpit-chart-source.js");
    expect(html.indexOf('id="cockpit-chart-source"')).toBeGreaterThan(
      html.indexOf('id="cockpit-chart-section"'),
    );
    expect(html.indexOf('id="cockpit-chart-source"')).toBeLessThan(
      html.indexOf('id="cockpit-membership-packages-wrap"'),
    );
  });
});
