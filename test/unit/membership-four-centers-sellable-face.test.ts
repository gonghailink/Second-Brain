import { describe, expect, it } from "vitest";
import { decideBusinessAssistantDispatch, planBusinessAssistantFace } from "../../src/lib/membership-business-assistant-face-core";
import { decideCustomerServiceSubmit, planCustomerServiceFace } from "../../src/lib/membership-customer-service-face-core";
import { decideFinanceCenterRecord, planFinanceCenterFace } from "../../src/lib/membership-finance-center-face-core";
import { decideHealthCenterRecord, planHealthCenterFace } from "../../src/lib/membership-health-center-face-core";
const db = { prepare: () => ({ bind: () => ({ all: async () => ({ results: [] }) }) }) };
const gate = (r: any) => [r.price, r.sellable, r.purchasable];
describe("four centers sellable face", () => {
  it("decide shapes all carry sellable=0 hard gate", () => {
    const rows: any[] = [
      decideBusinessAssistantDispatch(null, "customer", "跟进🚀"),
      decideBusinessAssistantDispatch({ allowed: true }, "nope", "x"),
      decideBusinessAssistantDispatch({ allowed: true }, "customer", "跟进🚀"),
      decideCustomerServiceSubmit(null, "account", "咨询"),
      decideCustomerServiceSubmit({ allowed: true }, "account", "咨询🚀"),
      decideFinanceCenterRecord(null, "income", "工资", 100),
      decideFinanceCenterRecord({ allowed: true }, "income", "工资", -1),
      decideFinanceCenterRecord({ allowed: true }, "income", "工资🚀", 100),
      decideHealthCenterRecord(null, "sleep", "早睡"),
      decideHealthCenterRecord({ allowed: true }, "sleep", "早睡🚀"),
    ];
    for (const r of rows) expect(gate(r)).toEqual([null, 0, false]);
    expect(JSON.stringify(rows).includes("\ufffd")).toBe(false);
  });
  it("face ok/denied shapes carry sellable=0", async () => {
    const plans = [planBusinessAssistantFace, planCustomerServiceFace, planFinanceCenterFace, planHealthCenterFace];
    for (const plan of plans) {
      const ok: any = await (plan as any)(db, { userId: "u1", role: "user" }, null);
      expect([ok.ok, ...gate(ok)]).toEqual([true, null, 0, false]);
      const other: any = await (plan as any)(db, { userId: "u1", role: "user" }, null, "u2");
      expect([other.ok, other.reason, ...gate(other)]).toEqual([false, "cannot_read_other_user", null, 0, false]);
    }
  });
});
