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
    ], 1_767_000_100_000);
    expect(html).toContain("数据售卖");
    expect(html).toContain("待支付");
    expect(html).toContain("支付截止");
    expect(html).toContain("矩阵社交");
    expect(html).toContain("已取消");
    expect(html).toContain("价格待定");
    expect(html).toContain("ord-1");
  });

  it("empty history renders 暂无订单, unknown sku/status zh placeholder not raw", () => {
    expect(client.renderOrders([])).toContain("暂无订单");
    const html = client.renderOrders([
      order({ status: "<script>", sku: "<b>x</b>", feature_key: "<b>x</b>" }),
    ]);
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("&lt;script&gt;");
    expect(html).not.toContain("<b>x</b>");
    expect(html).toContain("未知功能");
    expect(html).toContain("状态待确认");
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
    expect(el.innerHTML).toContain("订单历史加载失败");
    expect(el.innerHTML).not.toContain("fail-closed");
    expect(msg.textContent).toContain("请稍后重试");
    expect(msg.textContent).not.toContain("down");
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

  it("pending row wires cancel button, settled rows do not", () => {
    const html = client.renderOrders([
      order(),
      order({ order_id: "ord-2", status: "fulfilled", pending_expires_at: null }),
      order({ order_id: "ord-3", status: "cancelled", pending_expires_at: null }),
    ]);
    expect(html).toContain('data-cancel-order="ord-1"');
    expect(html).toContain("取消订单");
    expect(html).not.toContain('data-cancel-order="ord-2"');
    expect(html).not.toContain('data-cancel-order="ord-3"');
  });

  it("callCancelOrder posts membership-switch/cancel_order, fail-closed bad payload", async () => {
    let body: any;
    const fakeFetch = async (_url: string, init: any) => {
      body = JSON.parse(init.body);
      return { ok: true, json: async () => ({ ok: true, result: { ok: true, order_id: "ord-1", status: "cancelled", price: null } }) };
    };
    const r = await client.callCancelOrder(fakeFetch, "ord-1");
    expect(body).toEqual({ column: "membership-switch", method: "cancel_order", args: ["ord-1"] });
    expect(r.status).toBe("cancelled");
    const bad = (result: unknown) => async () => ({ ok: true, json: async () => ({ ok: true, result }) });
    await expect(client.callCancelOrder(bad({ ok: true, order_id: "ord-1", status: "cancelled", price: 100 }), "ord-1")).rejects.toThrow("bad_cancel_order_response");
    await expect(client.callCancelOrder(bad({ ok: true, order_id: "ord-9", status: "cancelled", price: null }), "ord-1")).rejects.toThrow("bad_cancel_order_response");
    await expect(client.callCancelOrder(fakeFetch, "")).rejects.toThrow("bad_cancel_order_response");
  });

  it("mount click on cancel button cancels then refreshes list", async () => {
    const calls: any[] = [];
    let handler: any;
    const el: any = { innerHTML: "", addEventListener: (_t: string, fn: any) => { handler = fn; } };
    const msg = { textContent: "" };
    const fakeFetch = async (_url: string, init: any) => {
      const body = JSON.parse(init.body); calls.push(body.method);
      const result = body.method === "cancel_order"
        ? { ok: true, order_id: "ord-1", status: "cancelled", price: null }
        : { ok: true, orders: calls.length > 1 ? [order({ status: "cancelled", pending_expires_at: null })] : [order()], price: null };
      return { ok: true, json: async () => ({ ok: true, result }) };
    };
    await client.mount(el, msg, fakeFetch);
    expect(el.innerHTML).toContain('data-cancel-order="ord-1"');
    const btn = { dataset: { cancelOrder: "ord-1" }, disabled: false, closest: () => btn };
    await handler({ target: btn });
    expect(calls).toEqual(["my_orders", "cancel_order", "my_orders"]);
    expect(el.innerHTML).toContain("已取消");
    expect(el.innerHTML).not.toContain("data-cancel-order");
    expect(msg.textContent).toContain("已取消");
  });

  it("backend cancel reject surfaces its zh message, not generic bad payload", async () => {
    const rejectFetch = async () => ({
      ok: true,
      json: async () => ({
        ok: true,
        result: { ok: false, reason: "order_fulfilled", code: "ORDER_NOT_CANCELLABLE", message: "该订单已生效或已结束，不可取消", status: "fulfilled", price: null },
      }),
    });
    await expect(client.callCancelOrder(rejectFetch, "ord-1")).rejects.toThrow("不可取消");
    const notFound = async () => ({
      ok: true,
      json: async () => ({ ok: true, result: { ok: false, reason: "order_not_found", code: "ORDER_NOT_FOUND", message: "订单不存在", price: null } }),
    });
    await expect(client.callCancelOrder(notFound, "ord-x")).rejects.toThrow("订单不存在");
  });

  it("confirm declined: no cancel call, button stays enabled", async () => {
    const calls: any[] = [];
    let handler: any;
    const el: any = { innerHTML: "", addEventListener: (_t: string, fn: any) => { handler = fn; } };
    const msg = { textContent: "" };
    const fakeFetch = async (_url: string, init: any) => {
      calls.push(JSON.parse(init.body).method);
      return { ok: true, json: async () => ({ ok: true, result: { ok: true, orders: [order()], price: null } }) };
    };
    await client.mount(el, msg, fakeFetch, { confirm: () => false });
    const btn = { dataset: { cancelOrder: "ord-1" }, disabled: false, closest: () => btn };
    await handler({ target: btn });
    expect(calls).toEqual(["my_orders"]);
    expect(btn.disabled).toBe(false);
  });

  it("cancel failure re-enables button, shows reason, no refresh, row stays", async () => {
    const calls: any[] = [];
    let handler: any;
    const el: any = { innerHTML: "", addEventListener: (_t: string, fn: any) => { handler = fn; } };
    const msg = { textContent: "" };
    const fakeFetch = async (_url: string, init: any) => {
      const body = JSON.parse(init.body); calls.push(body.method);
      const result = body.method === "cancel_order"
        ? { ok: false, reason: "order_fulfilled", code: "ORDER_NOT_CANCELLABLE", message: "该订单已生效或已结束，不可取消", price: null }
        : { ok: true, orders: [order()], price: null };
      return { ok: true, json: async () => ({ ok: true, result }) };
    };
    await client.mount(el, msg, fakeFetch, { confirm: () => true });
    const btn = { dataset: { cancelOrder: "ord-1" }, disabled: false, closest: () => btn };
    await handler({ target: btn });
    expect(calls).toEqual(["my_orders", "cancel_order"]);
    expect(btn.disabled).toBe(false);
    expect(msg.textContent).toContain("不可取消");
    expect(el.innerHTML).toContain('data-cancel-order="ord-1"');
  });

  it("double-click while cancelling fires one cancel call", async () => {
    const calls: any[] = [];
    let handler: any;
    const el: any = { innerHTML: "", addEventListener: (_t: string, fn: any) => { handler = fn; } };
    const msg = { textContent: "" };
    let release: any;
    const gate = new Promise((r) => { release = r; });
    const fakeFetch = async (_url: string, init: any) => {
      const body = JSON.parse(init.body); calls.push(body.method);
      if (body.method === "cancel_order") await gate;
      const result = body.method === "cancel_order"
        ? { ok: true, order_id: "ord-1", status: "cancelled", price: null }
        : { ok: true, orders: [order()], price: null };
      return { ok: true, json: async () => ({ ok: true, result }) };
    };
    await client.mount(el, msg, fakeFetch, { confirm: () => true });
    const btn = { dataset: { cancelOrder: "ord-1" }, disabled: false, closest: () => btn };
    const first = handler({ target: btn });
    await handler({ target: btn });
    release();
    await first;
    expect(calls.filter((m: string) => m === "cancel_order")).toHaveLength(1);
  });

  it("order labels cover storage/shop/ads/bundle skus in zh, no raw sku", () => {
    const html = client.renderOrders([
      order({ order_id: "o1", sku: "storage_expanded", feature_key: "storage_expanded" }),
      order({ order_id: "o2", sku: "virtual_shop", feature_key: "virtual_shop" }),
      order({ order_id: "o3", sku: "virtual_ads", feature_key: "virtual_ads" }),
      order({ order_id: "o4", sku: "bundle_data_charts", feature_key: "bundle_data_charts" }),
    ]);
    expect(html).toContain("储存扩容");
    expect(html).toContain("虚拟世界店铺");
    expect(html).toContain("广告位");
    expect(html).toContain("数据+线图");
    expect(html).not.toContain("storage_expanded");
    expect(html).not.toContain("bundle_data_charts");
  });

  it("pending past expiry renders 已到期 not 待支付, cancel still offered", () => {
    const html = client.renderOrders([order()], 1_767_001_800_001);
    expect(html).toContain("已到期");
    expect(html).not.toContain("待支付");
    expect(html).toContain('data-cancel-order="ord-1"');
    const fresh = client.renderOrders([order()], 1_767_000_100_000);
    expect(fresh).toContain("待支付");
  });

  it("validateOrders refuses non-null result price and missing sku", async () => {
    const bad = (result: unknown) => async () => ({ ok: true, json: async () => ({ ok: true, result }) });
    await expect(client.callMyOrders(bad({ ok: true, orders: [order()], price: 100 }))).rejects.toThrow("bad_my_orders_response");
    await expect(client.callMyOrders(bad({ ok: true, orders: [order({ sku: "", feature_key: "" })], price: null }))).rejects.toThrow("bad_my_orders_response");
  });
});

describe("order chinese UI no raw english leak", () => {
  it("unknown sku/status render zh placeholders, no raw english", () => {
    const html = client.renderOrders([
      order({ sku: "future_feature_x", feature_key: "future_feature_x", status: "weird_state" }),
    ]);
    expect(html).toContain("未知功能");
    expect(html).toContain("状态待确认");
    expect(html).not.toContain("future_feature_x");
    expect(html).not.toContain("weird_state");
  });

  it("row labels order id and payment deadline in zh", () => {
    const html = client.renderOrders([order()], 1_767_000_100_000);
    expect(html).toContain("订单号 ord-1");
    expect(html).toContain("支付截止");
    expect(html).toContain("下单 ");
  });

  it("mount failure shows zh message, no english error code", async () => {
    const el = { innerHTML: "" };
    const msg = { textContent: "" };
    const r = await client.mount(el, msg, async () => {
      throw new Error("down");
    });
    expect(r).toBeNull();
    expect(el.innerHTML).toContain("订单历史加载失败");
    expect(el.innerHTML).not.toContain("fail-closed");
    expect(msg.textContent).toContain("请稍后重试");
    expect(msg.textContent).not.toContain("down");
    expect(msg.textContent).not.toContain("fail-closed");
  });

  it("catalogue iot/data-interface and paid status render zh, not placeholder", () => {
    const html = client.renderOrders([
      order({ order_id: "ord-iot", sku: "iot_connect", feature_key: "iot_connect", status: "paid", pending_expires_at: null }),
      order({ order_id: "ord-data", sku: "data_interface", feature_key: "data_interface", status: "fulfilled", pending_expires_at: null }),
    ]);
    expect(html).toContain("万物互联");
    expect(html).toContain("数据接口");
    expect(html).toContain("已支付");
    expect(html).not.toContain("未知功能");
    expect(html).not.toContain("状态待确认");
    expect(html).not.toContain("iot_connect");
    expect(html).not.toContain("data_interface");
  });

  it("basic catalogue chart/brain render zh, not placeholder", () => {
    const html = client.renderOrders([
      order({ order_id: "ord-chart", sku: "chart_basic", feature_key: "chart_basic", status: "fulfilled", pending_expires_at: null }),
      order({ order_id: "ord-brain", sku: "brain_navigate", feature_key: "brain_navigate", status: "fulfilled", pending_expires_at: null }),
    ]);
    expect(html).toContain("基础线图");
    expect(html).toContain("大脑导航");
    expect(html).not.toContain("未知功能");
    expect(html).not.toContain("chart_basic");
    expect(html).not.toContain("brain_navigate");
  });
});
