import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-expect-error plain JS client, no types
import client from "../../public/js/membership-order-history.js";

const order = (over: Record<string, unknown> = {}) => ({
  order_id: "ord-1",
  sku: "data_sale",
  feature_key: "data_sale",
  status: "pending",
  created_at: 1_767_000_000_000,
  pending_expires_at: 1_767_001_800_000,
  price: null,
  ...over,
});

describe("membership order history frontend", () => {
  it("callMyOrders posts membership-switch/my_orders and validates", async () => {
    let body: any;
    const fakeFetch = async (_url: string, init: any) => {
      body = JSON.parse(init.body);
      return {
        ok: true,
        json: async () => ({
          ok: true,
          result: { ok: true, orders: [order()], limit: 50, price: null },
        }),
      };
    };
    const r = await client.callMyOrders(fakeFetch);
    expect(body).toEqual({
      column: "membership-switch",
      method: "my_orders",
      args: [50],
    });
    expect(r.orders).toHaveLength(1);
  });

  it("renderOrders: zh feature/status, pending expiry, 价格待定", () => {
    const html = client.renderOrders([
      order(),
      order({
        order_id: "ord-2",
        sku: "matrix_social",
        status: "cancelled",
        pending_expires_at: null,
      }),
    ]);
    expect(html).toContain("数据售卖");
    expect(html).toContain("待支付");
    expect(html).toContain("过期");
    expect(html).toContain("矩阵社交");
    expect(html).toContain("已取消");
    expect(html).toContain("价格待定");
    expect(html).toContain("ord-1");
  });

  it("empty history renders 暂无订单, unknown status shown raw-escaped", () => {
    expect(client.renderOrders([])).toContain("暂无订单");
    const html = client.renderOrders([
      order({ status: "<script>", sku: "<b>x</b>" }),
    ]);
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<b>x</b>");
  });

  it("malformed payload refused whole (fail-closed)", async () => {
    const bad = (result: unknown) => async () => ({
      ok: true,
      json: async () => ({ ok: true, result }),
    });
    await expect(
      client.callMyOrders(bad({ ok: true, orders: "nope" })),
    ).rejects.toThrow("bad_my_orders_response");
    await expect(
      client.callMyOrders(
        bad({ ok: true, orders: [order({ price: 100 })] }),
      ),
    ).rejects.toThrow("bad_my_orders_response");
    await expect(
      client.callMyOrders(bad({ ok: true, orders: [order({ order_id: "" })] })),
    ).rejects.toThrow("bad_my_orders_response");
  });

  it("mount failure renders fail-closed, no fake rows", async () => {
    const el = { innerHTML: "" };
    const msg = { textContent: "" };
    const r = await client.mount(el, msg, async () => {
      throw new Error("down");
    });
    expect(r).toBeNull();
    expect(el.innerHTML).toContain("fail-closed");
    expect(msg.textContent).toContain("down");
  });

  it("index.html wires orders host + script inside membership section", () => {
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-membership-orders"');
    expect(html).toContain('id="cockpit-membership-orders-msg"');
    expect(html).toContain("我的订单");
    expect(html).toContain('src="js/membership-order-history.js"');
    expect(html.indexOf("cockpit-membership-orders")).toBeGreaterThan(
      html.indexOf("cockpit-membership-packages-wrap"),
    );
  });
});
