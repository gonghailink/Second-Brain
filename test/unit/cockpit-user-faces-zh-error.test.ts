import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-expect-error plain JS client, CommonJS export
import auth from "../../public/js/cockpit-auth.js";
// @ts-expect-error plain JS client, CommonJS export
import consent from "../../public/js/cockpit-consent.js";
// @ts-expect-error plain JS client, CommonJS export
import call from "../../public/js/cockpit-call.js";
// @ts-expect-error plain JS client, CommonJS export
import collab from "../../public/js/cockpit-collab.js";
// @ts-expect-error plain JS client, CommonJS export
import notification from "../../public/js/cockpit-notification.js";
// @ts-expect-error plain JS client, CommonJS export
import matrix from "../../public/js/cockpit-matrix.js";
// @ts-expect-error plain JS client, CommonJS export
import chartSource from "../../public/js/cockpit-chart-source.js";

// Cockpit user faces (账号/同意/通话/协同/通知/矩阵/加数据源) must
// never leak internal codes (fail-closed / bad_* / English network
// errors) to the user — membership user faces were purified first,
// these cockpit faces lagged with 契约失败 fail-closed：+e.message.
const faces: Array<[string, any, string]> = [
  ["cockpit-auth", auth, "bad_session_response"],
  ["cockpit-consent", consent, "bad_consent_response"],
  ["cockpit-call", call, "bad_call_response"],
  ["cockpit-collab", collab, "bad_collab_response"],
  ["cockpit-notification", notification, "bad_notification_response"],
  ["cockpit-matrix", matrix, "bad_matrix_response"],
  ["cockpit-chart-source", chartSource, "bad_source_response"],
];

describe("cockpit user faces zh error purification", () => {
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
    }
  });
});
