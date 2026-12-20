"""订单对账样机 (batch25 第2线, 2026-12-20)

口径对齐 (2026-12-19 定版):
- 收费双模式: 单项付费与套餐打包并行, 用户自选; 金额团队拿数据定案,
  本样机只收显式传入金额 (分, 整数), 不自定价、不接真钱。
- 管理员账号不设会员功能、全功能直通: 直通不伪造订单, 对账单列 admin_direct。
- 退款: AI 备单、人工批准, 掌舵人为默认裁决人; AI 不得自批退款。
- 先交后用: 未付款不开通权益; 金额不符停报不入账、不开通。
- 幂等: order_id 建单幂等, 渠道 txn_id 回调幂等, 重复回调不重复开通/入账。
- 三方对账: 订单账 x 支付渠道账 x 权益开通账, 差异分类只报不自动改账
  (改账须人工裁, 对账器官只出差异单)。
本地样机, 未部署, 合成数据, 不接支付渠道/真钱/真钥匙。
"""
import hashlib
import hmac
from dataclasses import dataclass, field

MODES = ("single", "package")          # 单项 / 套餐
ORDER_STATES = ("created", "paid", "fulfilled", "cancelled", "refunded")


def _check_cents(v, name):
    if not isinstance(v, int) or isinstance(v, bool) or v <= 0:
        raise ValueError(f"{name} 须为正整数分, 收到 {v!r} (金额不用浮点)")


@dataclass
class Order:
    order_id: str
    user_id: str
    mode: str
    item: str
    amount_cents: int
    state: str = "created"
    txn_id: str = ""                   # 渠道流水号, 付款后回填
    created_at: int = 0                # epoch 秒, 调用方传入 (样机不读钟)


@dataclass
class OrderReconciler:
    callback_secret_ref: str = ""      # 只存引用名, 验签密钥值不入样机
    unpaid_ttl_s: int = 1800           # 未付超时关闭窗 (样机参数)
    orders: dict = field(default_factory=dict)
    channel_txns: dict = field(default_factory=dict)   # txn_id -> {order_id, amount_cents, kind}
    entitlements: dict = field(default_factory=dict)   # order_id -> {user_id, item, active}
    admin_direct: list = field(default_factory=list)   # 管理员直通记录, 不伪造订单
    audit: list = field(default_factory=list)
    _refund_requests: dict = field(default_factory=dict)

    # ---- 建单 ----
    def create_order(self, order_id, user_id, mode, item, amount_cents, now):
        if mode not in MODES:
            raise ValueError(f"mode 须为 {MODES}, 收到 {mode!r}")
        _check_cents(amount_cents, "amount_cents")
        if order_id in self.orders:    # 幂等: 同号同参回原单, 异参拒绝
            o = self.orders[order_id]
            if (o.user_id, o.mode, o.item, o.amount_cents) != (user_id, mode, item, amount_cents):
                raise ValueError(f"order_id {order_id} 已存在且参数不一致, 拒绝覆盖")
            return o
        o = Order(order_id, user_id, mode, item, amount_cents, created_at=now)
        self.orders[order_id] = o
        self._log("create", order_id, amount_cents)
        return o

    def admin_direct_grant(self, user_id, item, now):
        """管理员直通: 全功能不设会员门, 记直通账, 绝不伪造订单/收款。"""
        rec = {"user_id": user_id, "item": item, "at": now}
        self.admin_direct.append(rec)
        self._log("admin_direct", user_id, 0)
        return rec

    # ---- 支付回调 ----
    def verify_callback(self, payload: bytes, signature: str, secret: bytes) -> bool:
        """HMAC-SHA256 验签占位: secret 由调用方进程内传入, 不落盘不入账。"""
        expect = hmac.new(secret, payload, hashlib.sha256).hexdigest()
        return hmac.compare_digest(expect, signature or "")

    def payment_callback(self, order_id, txn_id, amount_cents, now):
        """渠道付款回调。返回 (结果码, 订单)。金额不符停报: 不入账不开通。"""
        _check_cents(amount_cents, "amount_cents")
        if txn_id in self.channel_txns:                # 重复回调幂等
            prev = self.channel_txns[txn_id]
            if prev["order_id"] != order_id or prev["amount_cents"] != amount_cents:
                raise ValueError(f"txn_id {txn_id} 已入账且参数不一致, 疑似串单, 停报")
            return ("duplicate_ignored", self.orders.get(order_id))
        o = self.orders.get(order_id)
        if o is None:                                  # 有款无单: 记渠道账待对账, 不开通
            self.channel_txns[txn_id] = {"order_id": order_id,
                                          "amount_cents": amount_cents, "kind": "pay"}
            self._log("pay_no_order", order_id, amount_cents)
            return ("no_order_recorded", None)
        if o.state == "cancelled":
            self.channel_txns[txn_id] = {"order_id": order_id,
                                          "amount_cents": amount_cents, "kind": "pay"}
            self._log("pay_after_cancel", order_id, amount_cents)
            return ("paid_after_cancel", o)            # 待人工退款裁, 不开通
        if amount_cents != o.amount_cents:             # 金额不符停报
            self._log("amount_mismatch", order_id, amount_cents)
            return ("amount_mismatch_hold", o)
        self.channel_txns[txn_id] = {"order_id": order_id,
                                      "amount_cents": amount_cents, "kind": "pay"}
        o.state, o.txn_id = "paid", txn_id
        self.entitlements[order_id] = {"user_id": o.user_id, "item": o.item, "active": True}
        o.state = "fulfilled"
        self._log("paid_fulfilled", order_id, amount_cents)
        return ("ok", o)

    def expire_unpaid(self, now):
        """未付超时关闭, 返回关闭单号列表; 已付/已开通不动。"""
        closed = []
        for o in self.orders.values():
            if o.state == "created" and now - o.created_at >= self.unpaid_ttl_s:
                o.state = "cancelled"
                closed.append(o.order_id)
                self._log("expire_cancel", o.order_id, o.amount_cents)
        return closed

    # ---- 退款: AI 备单, 人工批准 ----
    def request_refund(self, order_id, reason, prepared_by):
        o = self.orders.get(order_id)
        if o is None or o.state not in ("paid", "fulfilled"):
            raise ValueError("只有已付/已开通订单可备退款单")
        req = {"order_id": order_id, "reason": reason,
               "prepared_by": prepared_by, "amount_cents": o.amount_cents,
               "status": "pending_human"}
        self._refund_requests[order_id] = req
        self._log("refund_prepared", order_id, o.amount_cents)
        return req

    def approve_refund(self, order_id, approver, approver_is_human, refund_txn_id):
        if not approver_is_human:
            raise ValueError("退款须人工批准, AI 不得自批 (掌舵人为默认裁决人)")
        req = self._refund_requests.get(order_id)
        if req is None or req["status"] != "pending_human":
            raise ValueError("无待批退款单")
        o = self.orders[order_id]
        self.channel_txns[refund_txn_id] = {"order_id": order_id,
                                             "amount_cents": o.amount_cents, "kind": "refund"}
        o.state = "refunded"
        if order_id in self.entitlements:
            self.entitlements[order_id]["active"] = False
        req["status"], req["approver"] = "approved", approver
        self._log("refund_approved", order_id, o.amount_cents)
        return req

    # ---- 三方对账 ----
    def reconcile(self):
        """订单账 x 渠道账 x 权益账。只出差异单, 不自动改账。"""
        diffs = []
        pay_by_order = {}
        for txn_id, t in self.channel_txns.items():
            if t["kind"] == "pay":
                pay_by_order.setdefault(t["order_id"], []).append((txn_id, t["amount_cents"]))
        for oid, pays in pay_by_order.items():
            if oid not in self.orders:
                diffs.append({"kind": "有款无单", "order_id": oid, "txns": pays})
            elif len(pays) > 1:
                diffs.append({"kind": "重复收款", "order_id": oid, "txns": pays})
            elif pays[0][1] != self.orders[oid].amount_cents:
                diffs.append({"kind": "金额差", "order_id": oid,
                              "order_cents": self.orders[oid].amount_cents,
                              "channel_cents": pays[0][1]})
        for oid, o in self.orders.items():
            if o.state in ("paid", "fulfilled") and oid not in pay_by_order:
                diffs.append({"kind": "有单无款", "order_id": oid})
            ent = self.entitlements.get(oid)
            if o.state == "fulfilled" and not (ent and ent["active"]):
                diffs.append({"kind": "已付未开通", "order_id": oid})
            if o.state == "refunded" and ent and ent["active"]:
                diffs.append({"kind": "已退款未关权益", "order_id": oid})
            if o.state == "cancelled" and oid in pay_by_order:
                diffs.append({"kind": "取消后收款待退", "order_id": oid})
        paid_cents = sum(t["amount_cents"] for t in self.channel_txns.values() if t["kind"] == "pay")
        refund_cents = sum(t["amount_cents"] for t in self.channel_txns.values() if t["kind"] == "refund")
        return {
            "orders": len(self.orders),
            "channel_pay_cents": paid_cents,
            "channel_refund_cents": refund_cents,
            "net_cents": paid_cents - refund_cents,
            "active_entitlements": sum(1 for e in self.entitlements.values() if e["active"]),
            "admin_direct": len(self.admin_direct),
            "diffs": diffs,
            "verdict": "平" if not diffs else f"差异{len(diffs)}件待人工裁",
        }

    def _log(self, event, ref, amount_cents):
        self.audit.append({"event": event, "ref": ref, "amount_cents": amount_cents})
