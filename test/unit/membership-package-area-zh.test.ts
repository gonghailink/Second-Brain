import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client, no types
import client from "../../public/js/membership-package-area.js";

// 套餐区基础/高级功能中文 (2026-12-23): package_area 后端发
// MEMBERSHIP_ADVANCED_FEATURES 全集 (含 iot_connect/data_interface),
// 前端 FEATURE_ZH 缺两项时卡片露英文 sku; 未知 sku/members
// 也不许原样露英文 (对齐订单历史未知功能占位). price=null.
const row = (over: Record<string, unknown> = {}) => ({
  sku: "iot_connect",
  kind: "single",
  members: ["iot_connect"],
  price: null,
  purchasable: false,
  owned: false,
  has_pending: false,
  order_block_message: "价格待定，暂不可下单",
  ...over,
});
const visible = (html: string) => html.replace(/data-sku="[^"]*"/g, "");

describe("membership package area zh labels", () => {
  it("iot_connect/data_interface render zh, no raw english sku label", () => {
    const html = visible(
      client.renderPackages([
        row(),
        row({ sku: "data_interface", members: ["data_interface"] }),
      ]),
    );
    expect(html).toContain("万物互联");
    expect(html).toContain("数据接口");
    expect(html).not.toContain("iot_connect");
    expect(html).not.toContain("data_interface");
  });

  it("basic features render zh if present (基础线图/大脑导航)", () => {
    const html = visible(
      client.renderPackages([
        row({ sku: "chart_basic", members: ["chart_basic"] }),
        row({ sku: "brain_navigate", members: ["brain_navigate"] }),
      ]),
    );
    expect(html).toContain("基础线图");
    expect(html).toContain("大脑导航");
    expect(html).not.toContain("chart_basic");
    expect(html).not.toContain("brain_navigate");
  });

  it("unknown sku and bundle member use zh placeholder, never raw", () => {
    const html = visible(
      client.renderPackages([
        row({ sku: "mystery_sku", members: ["mystery_sku"] }),
        row({
          sku: "bundle_data_charts",
          kind: "bundle",
          members: ["data_sale", "mystery_member"],
        }),
      ]),
    );
    expect(html).toContain("未知功能");
    expect(html).toContain("数据+线图");
    expect(html).toContain("数据售卖");
    expect(html).not.toContain("mystery_sku");
    expect(html).not.toContain("mystery_member");
  });
});

describe("membership package area zh errors", () => {
  it("load failure shows zh only, no fail-closed/bad_* english leak", async () => {
    const el: any = { innerHTML: "", querySelectorAll: () => [] };
    const msg: any = { textContent: "" };
    const fetchFn = async () => ({
      ok: false,
      status: 500,
      json: async () => ({ ok: false, reason: "bad_packages" }),
    });
    const r = await client.mount(el, msg, fetchFn);
    expect(r).toBeNull();
    expect(el.innerHTML).toContain("套餐区加载失败");
    expect(el.innerHTML).not.toContain("fail-closed");
    expect(msg.textContent).not.toContain("fail-closed");
    expect(msg.textContent).not.toContain("bad_packages");
    expect(msg.textContent).toMatch(/[\u4e00-\u9fff]/);
  });

  it("backend zh reason passes through, network english does not", async () => {
    const el: any = { innerHTML: "", querySelectorAll: () => [] };
    const msg: any = { textContent: "" };
    await client.mount(el, msg, async () => {
      throw new Error("Failed to fetch");
    });
    expect(msg.textContent).not.toContain("Failed to fetch");
    expect(msg.textContent).toMatch(/[\u4e00-\u9fff]/);
  });
});

describe("membership package area zh error codes never leak", () => {
  it("mixed code+zh backend reason shows zh part only", async () => {
    const el: any = { innerHTML: "", querySelectorAll: () => [] };
    const msg: any = { textContent: "" };
    await client.mount(el, msg, async () => ({
      ok: false,
      status: 403,
      json: async () => ({
        ok: false,
        reason: "ORDER_PRICE_PENDING 价格待定，暂不可下单",
      }),
    }));
    expect(msg.textContent).toContain("价格待定");
    expect(msg.textContent).not.toContain("ORDER_PRICE_PENDING");
  });

  it("order gate block message english/code sanitized to zh fallback", () => {
    const btn: any = {
      dataset: {
        owned: "false",
        pending: "false",
        purchasable: "false",
        blockMessage: "ORDER_NOT_SELLABLE fail-closed",
      },
    };
    const gate = client.orderGate(btn);
    expect(gate.send).toBe(false);
    expect(gate.message).toMatch(/[\u4e00-\u9fff]/);
    expect(gate.message).not.toContain("ORDER_NOT_SELLABLE");
    expect(gate.message).not.toContain("fail-closed");
  });

  it("order gate zh block message passes, mixed strips code", () => {
    const mk = (blockMessage: string) => ({
      dataset: {
        owned: "false",
        pending: "false",
        purchasable: "false",
        blockMessage,
      },
    });
    expect(client.orderGate(mk("套餐暂未开放购买")).message).toBe(
      "套餐暂未开放购买",
    );
    const mixed = client.orderGate(mk("bad_price 价格待定，暂不可下单"));
    expect(mixed.message).toContain("价格待定");
    expect(mixed.message).not.toContain("bad_price");
  });
});
