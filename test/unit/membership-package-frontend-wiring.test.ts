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
  close: "membership_close",
  "cockpit-close-check": "membership_cockpit_close_check",
  "business-assistant": "business_assistant_face",
  "content-review": "content_review_face",
  "finance-center": "finance_center_face",
  "health-center": "health_center_face",
  "lightup-moment": "lightup_moment_face",
  "marketing-copy": "marketing_copy_face",
};
const CONTAINER: Record<string, string> = {
  "account-cancel": "cockpit-membership-cancel",
  "package-area": "cockpit-membership-packages",
  "order-history": "cockpit-membership-orders",
  "repo-provision": "cockpit-membership-repo",
  "cockpit-close-check": "membership-cockpit-close-check",
  "lightup-moment": "cockpit-membership-lightup",
};
// tier-config-admin-form 走管理员专路 /cockpit/admin/api/... (admin-only),
// 不走 /cockpit/api/call 白名单; 单独钉其专路存在于后端核心。
// load-fallback 是失败汇总工具件, 不是会员面: 无容器/方法/白名单,
// 钉其真契约 (summary 容器 id 自建 + script 已挂)。
const UTILITY_CLIENTS: Record<string, string> = {
  "load-fallback": "membership-load-fallback-summary",
};
const ADMIN_PATH_CLIENTS: Record<string, { path: string; core: string }> = {
  "tier-config-admin-form": { path: "/cockpit/admin/api/membership/tier-config", core: "src/lib/membership-tier-config-admin-core.ts" },
  "flexible-pricing-admin-form": { path: "/cockpit/admin/api/membership/flexible-pricing", core: "src/lib/membership-flexible-pricing-admin-core.ts" },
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
      const utility = UTILITY_CLIENTS[name];
      if (utility) {
        if (!js.includes(utility)) bad.push(`${name}:no-utility-contract`);
        continue;
      }
      if (!html.includes(`id="${container}"`)) bad.push(`${name}:no-container`);
      if (!html.includes(`id="${container}-msg"`)) bad.push(`${name}:no-msg`);
      const admin = ADMIN_PATH_CLIENTS[name];
      if (admin) {
        if (!js.includes(admin.path)) bad.push(`${name}:no-admin-path`);
        const core = readFileSync(admin.core, "utf8");
        if (!core.includes(admin.path)) bad.push(`${name}:admin-path-not-in-core`);
      } else {
        if (!js.includes("/cockpit/api/call")) bad.push(`${name}:no-call`);
        if (!js.includes(`method: "${method}"`) && !js.includes(`method:"${method}"`)) bad.push(`${name}:no-method-${method}`);
        if (!api.includes(`"${method}"`)) bad.push(`${name}:not-whitelisted`);
      }
      if (!/mount/.test(js)) bad.push(`${name}:no-mount`);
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
