import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-expect-error plain JS client, CommonJS export
import admin from "../../public/js/cockpit-admin.js";
// @ts-expect-error plain JS client, CommonJS export
import audit from "../../public/js/cockpit-audit.js";
// @ts-expect-error plain JS client, CommonJS export
import backup from "../../public/js/cockpit-backup.js";
// @ts-expect-error plain JS client, CommonJS export
import brain from "../../public/js/cockpit-brain.js";
// @ts-expect-error plain JS client, CommonJS export
import collection from "../../public/js/cockpit-collection.js";
// @ts-expect-error plain JS client, CommonJS export
import dataSale from "../../public/js/cockpit-data-sale.js";
// @ts-expect-error plain JS client, CommonJS export
import developer from "../../public/js/cockpit-developer.js";
// @ts-expect-error plain JS client, CommonJS export
import erp from "../../public/js/cockpit-erp.js";
// @ts-expect-error plain JS client, CommonJS export
import guanshi from "../../public/js/cockpit-guanshi.js";
// @ts-expect-error plain JS client, CommonJS export
import health from "../../public/js/cockpit-health.js";
// @ts-expect-error plain JS client, CommonJS export
import junshi from "../../public/js/cockpit-junshi.js";
// @ts-expect-error plain JS client, CommonJS export
import semantic from "../../public/js/cockpit-semantic.js";

// Remaining cockpit panel faces (管理员/审计/备份/大脑/采集/数据/
// 开发者/工单/观势/健康/军师/语义) still leaked 契约失败
// fail-closed：+e.message after user faces were purified.
const faces: Array<[string, any, string]> = [
  ["cockpit-admin", admin, "bad_admin_response"],
  ["cockpit-audit", audit, "bad_audit_response"],
  ["cockpit-backup", backup, "bad_backup_response"],
  ["cockpit-brain", brain, "bad_brain_response"],
  ["cockpit-collection", collection, "bad_collection_response"],
  ["cockpit-data-sale", dataSale, "bad_data_sale_response"],
  ["cockpit-developer", developer, "bad_developer_response"],
  ["cockpit-erp", erp, "bad_erp_response"],
  ["cockpit-guanshi", guanshi, "bad_guanshi_response"],
  ["cockpit-health", health, "bad_health_response"],
  ["cockpit-junshi", junshi, "bad_junshi_response"],
  ["cockpit-semantic", semantic, "bad_semantic_response"],
];

describe("cockpit panel faces zh error purification", () => {
  it("every face exposes zhError purifying internal codes", () => {
    for (const [name, client, code] of faces) {
      expect(typeof client.zhError, name).toBe("function");
      expect(client.zhError(new Error(code)), name).toContain("已拦截");
      expect(client.zhError(new Error("Failed to fetch")), name)
        .toContain("网络或服务异常");
      expect(client.zhError(new Error("BLOCKED_CODE 保留期内不可重复申请")), name)
        .toBe("保留期内不可重复申请");
      expect(client.zhError(new Error("invalid_input")), name).toContain("已拦截");
    }
  });

  it("no face renders fail-closed / 契约失败 / raw e.message to user", () => {
    for (const [name] of faces) {
      const src = readFileSync(`public/js/${name}.js`, "utf8");
      const rendered = src.split("\n").filter((l) =>
        /innerHTML|textContent/.test(l) && !/^\s*\/\//.test(l));
      for (const line of rendered) {
        expect(line, `${name}: ${line}`).not.toMatch(/fail-closed|契约失败/);
        expect(line, `${name}: ${line}`).not.toMatch(/\+\s*e\.message/);
      }
      expect(src, name).toContain("已拦截显示");
    }
  });
});
