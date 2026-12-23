import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";

// 套餐区前端全接线核查 (2026-12-23): 每个 membership-*.js 必须
// 主页有 defer script + 容器 div + msg, 且客户端真 mount 拉
// /cockpit/api/call 白名单方法渲染, 不许只有 render 空转空白区。
// account-cancel 是动作面 (deletion_lifecycle), package-area 是
// package_area, storage 是 storage_quota, orders 是 my_orders,
// repo 是 repo_provision; 其余方法名 = 文件名下划线形。price=null.
const METHOD: Record<string, string> = {
  "account-cancel": "deletion_lifecycle",
  "package-area": "package_area",
  storage: "storage_quota",
  "order-history": "my_orders",
  "repo-provision": "repo_provision",
};
const CONTAINER: Record<string, string> = {
  "account-cancel": "cockpit-membership-cancel",
  "package-area": "cockpit-membership-packages",
  "order-history": "cockpit-membership-orders",
  "repo-provision": "cockpit-membership-repo",
};

describe("package frontend full wiring (price=null)", () => {
  const html = readFileSync("public/index.html", "utf8");
  const api = readFileSync("src/lib/cockpit-ui-api-core.ts", "utf8");
  const files = readdirSync("public/js").filter((f) => f.startsWith("membership-") && f.endsWith(".js")).sort();

  it("every membership client is script+container+mount+whitelist wired", () => {
    expect(files.length).toBeGreaterThanOrEqual(28);
    const bad: string[] = [];
    for (const f of files) {
      const name = f.replace(/^membership-|\.js$/g, "");
      const js = readFileSync(`public/js/${f}`, "utf8");
      const method = METHOD[name] ?? name.replace(/-/g, "_");
      const container = CONTAINER[name] ?? `cockpit-membership-${name}`;
      if (!html.includes(`src="js/${f}"`)) bad.push(`${name}:no-script`);
      if (!html.includes(`id="${container}"`)) bad.push(`${name}:no-container`);
      if (!html.includes(`id="${container}-msg"`)) bad.push(`${name}:no-msg`);
      if (!js.includes("/cockpit/api/call")) bad.push(`${name}:no-call`);
      if (!js.includes(`method: "${method}"`) && !js.includes(`method:"${method}"`)) bad.push(`${name}:no-method-${method}`);
      if (!/mount/.test(js)) bad.push(`${name}:no-mount`);
      if (!api.includes(`"${method}"`)) bad.push(`${name}:not-whitelisted`);
    }
    expect(bad).toEqual([]);
  });

  it("no purchasable/price leak in package clients", () => {
    for (const f of files) {
      const js = readFileSync(`public/js/${f}`, "utf8");
      expect(js).not.toMatch(/purchasable:\s*true/);
    }
  });
});
