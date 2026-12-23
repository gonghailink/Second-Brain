import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client, CommonJS export
import storage from "../../public/js/membership-storage.js";
// @ts-expect-error plain JS client, CommonJS export
import repo from "../../public/js/membership-repo-provision.js";
// @ts-expect-error plain JS client, CommonJS export
import cancel from "../../public/js/membership-account-cancel.js";

// User-facing membership faces must never leak internal codes
// (fail-closed / bad_* / English network errors) to the user —
// package area and order history were purified, these three lagged.
const badFetch = (reason: string) => async () => ({
  status: 502,
  json: async () => ({ ok: false, reason }),
});
const netFetch = async () => { throw new Error("Failed to fetch"); };

describe("membership user faces zh error purification", () => {
  it("storage mount failure shows Chinese only, no internal codes", async () => {
    const el: any = { innerHTML: "" };
    const msg: any = { textContent: "" };
    expect(await storage.mount(el, msg, badFetch("bad_storage_quota_response"))).toBeNull();
    expect(el.innerHTML).toContain("储存容量加载失败");
    expect(el.innerHTML).not.toContain("fail-closed");
    expect(msg.textContent).not.toMatch(/fail-closed|bad_|契约/);
    expect(msg.textContent).toContain("已拦截显示");
    const msg2: any = { textContent: "" };
    await storage.mount({ innerHTML: "" }, msg2, netFetch);
    expect(msg2.textContent).toContain("网络或服务异常");
    expect(msg2.textContent).not.toContain("Failed");
  });

  it("repo provision mount failure shows Chinese only", async () => {
    const el: any = { innerHTML: "" };
    const msg: any = { textContent: "" };
    expect(await repo.mount(el, msg, badFetch("REPO_PROVISION_PENDING 仓待开通"))).toBeNull();
    expect(el.innerHTML).toContain("自动建仓状态加载失败");
    expect(el.innerHTML).not.toContain("fail-closed");
    expect(msg.textContent).toContain("仓待开通");
    expect(msg.textContent).not.toMatch(/fail-closed|REPO_|契约/);
  });

  it("account cancel failure shows Chinese only, backend zh kept", async () => {
    // zhError is the shared purifier each face exposes for its mount path
    expect(typeof cancel.zhError).toBe("function");
    expect(cancel.zhError(new Error("bad_cancel_response"))).toContain("已拦截");
    expect(cancel.zhError(new Error("Failed to fetch"))).toContain("网络或服务异常");
    expect(cancel.zhError(new Error("CANCEL_BLOCKED 保留期内不可重复申请")))
      .toBe("保留期内不可重复申请");
    expect(storage.zhError(new Error("invalid_used_bytes"))).toContain("已拦截");
    expect(repo.zhError(new Error("bad_repo_provision_response"))).toContain("已拦截");
  });
});
