#!/usr/bin/env python3
"""数据炼金厂商面二样机 (batch266).

承 batch264 首卖面真器官 (VendorGate/SCOPES/PLANS/COST 不重写), 补三件:
1) 厂商入驻流程: 申请->提交->平台审核->批准开 scope/驳回->暂停/吊销/恢复,
   三圈纪律 (只有平台圈能批/驳/停), Key 只登记 id+指纹, 密钥值永不入账/入文件.
2) 配额账本: 追加式哈希链账本, 按月周期, 幂等 request_id, 余额/对账单/
   80/90/100% 阈值信号, 平台圈可记 SLA 点数抵扣 (只计点不标价, 钱不 AI 终裁).
3) SLA/webhook: 分档 SLA 目标+探针实测评估 (无探针判待补不冒充达标),
   webhook 订阅/HMAC 签名/重试退避/死信, 密钥只在内存不进订阅视图与样本输出.
未部署未接生产总线; 真鉴权/真计费/真投递属后续与保留域.
"""
import argparse, hashlib, hmac, json, math, os, sys
from collections import defaultdict

sys.path.insert(0, os.path.normpath(os.path.expanduser(
    "~/workspace/brain-maintenance/batch264/alchemy-vendor")))
from alchemy_vendor import VendorGate, SCOPES, PLANS, COST  # noqa: E402

def _hash(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True, ensure_ascii=False)
                          .encode()).hexdigest()

# ---------- 1) 厂商入驻流程 ----------
REQUIRED_PROFILE = ("legal_name", "country", "contact_email", "use_case")
STATES = ("draft", "submitted", "under_review", "approved",
          "rejected", "suspended", "revoked")

class VendorOnboarding:
    """入驻状态机. 平台圈握开关审核, 厂商不能自批; 关开关切断接口数据保留."""
    def __init__(self):
        self.gate = VendorGate()
        self.apps = {}      # vendor_id -> application dict
        self.audit = []     # append-only, seq 单调
        self._seq = 0

    def _log(self, vendor_id, action, actor_circle, detail=None):
        self._seq += 1
        self.audit.append({"seq": self._seq, "vendor": vendor_id,
                           "action": action, "actor_circle": actor_circle,
                           "detail": detail or {}})

    @staticmethod
    def _platform(actor_circle):
        if actor_circle != "platform":
            raise PermissionError("only platform circle reviews vendor onboarding")

    def apply(self, vendor_id, profile, plan="trial", requested_scopes=()):
        if vendor_id in self.apps and self.apps[vendor_id]["state"] not in ("rejected", "revoked"):
            raise ValueError(f"vendor {vendor_id} already has live application")
        if plan not in PLANS:
            raise ValueError(f"unknown plan {plan}")
        bad = set(requested_scopes) - set(SCOPES)
        if bad:
            raise ValueError(f"unknown scopes {bad}")
        if not requested_scopes:
            raise ValueError("requested_scopes must not be empty")
        self.apps[vendor_id] = {
            "vendor": vendor_id, "profile": dict(profile), "plan": plan,
            "requested_scopes": sorted(requested_scopes), "state": "draft",
            "approved_scopes": [], "key_id": None, "key_fingerprint": None,
            "reject_reason": None}
        self._log(vendor_id, "apply", "vendor", {"plan": plan})
        return self.view(vendor_id)

    def submit(self, vendor_id):
        app = self.apps[vendor_id]
        if app["state"] != "draft":
            raise ValueError(f"cannot submit from {app['state']}")
        missing = [f for f in REQUIRED_PROFILE if not app["profile"].get(f)]
        if app["profile"].get("agree_terms") is not True:
            missing.append("agree_terms")
        email = app["profile"].get("contact_email", "")
        if email and "@" not in email:
            missing.append("contact_email(valid)")
        if missing:
            raise ValueError(f"incomplete application, missing {missing}")
        app["state"] = "submitted"
        self._log(vendor_id, "submit", "vendor")
        return self.view(vendor_id)

    def begin_review(self, vendor_id, actor_circle="platform"):
        self._platform(actor_circle)
        app = self.apps[vendor_id]
        if app["state"] != "submitted":
            raise ValueError(f"cannot review from {app['state']}")
        app["state"] = "under_review"
        self._log(vendor_id, "begin_review", actor_circle)
        return self.view(vendor_id)

    def approve(self, vendor_id, scopes=None, actor_circle="platform"):
        self._platform(actor_circle)
        app = self.apps[vendor_id]
        if app["state"] not in ("submitted", "under_review", "suspended"):
            raise ValueError(f"cannot approve from {app['state']}")
        scopes = sorted(scopes or app["requested_scopes"])
        if not set(scopes) <= set(app["requested_scopes"]):
            raise ValueError("approved scopes must be subset of requested")
        if vendor_id not in self.gate.vendors:
            self.gate.apply(vendor_id, app["plan"])
        self.gate.vendors[vendor_id]["plan"] = app["plan"]
        self.gate.approve(vendor_id, scopes, by_circle="platform")
        app["state"] = "approved"; app["approved_scopes"] = scopes
        if not app["key_id"]:  # Key 只登记 id+指纹, 密钥值经总线分发不入账
            digest = _hash({"vendor": vendor_id, "seq": self._seq + 1})
            app["key_id"] = "vk_" + digest[:16]
            app["key_fingerprint"] = digest[:32]
        self._log(vendor_id, "approve", actor_circle, {"scopes": scopes})
        return self.view(vendor_id)

    def reject(self, vendor_id, reason, actor_circle="platform"):
        self._platform(actor_circle)
        if not reason:
            raise ValueError("reject reason required (留痕可申诉)")
        app = self.apps[vendor_id]
        if app["state"] not in ("submitted", "under_review"):
            raise ValueError(f"cannot reject from {app['state']}")
        app["state"] = "rejected"; app["reject_reason"] = reason
        self._log(vendor_id, "reject", actor_circle, {"reason": reason})
        return self.view(vendor_id)

    def suspend(self, vendor_id, reason, actor_circle="platform"):
        self._platform(actor_circle)
        app = self.apps[vendor_id]
        if app["state"] != "approved":
            raise ValueError(f"cannot suspend from {app['state']}")
        self.gate.revoke(vendor_id, by_circle="platform")  # 切断接口, 数据保留
        app["state"] = "suspended"
        self._log(vendor_id, "suspend", actor_circle, {"reason": reason})
        return self.view(vendor_id)

    def revoke(self, vendor_id, reason, actor_circle="platform"):
        self._platform(actor_circle)
        app = self.apps[vendor_id]
        if vendor_id in self.gate.vendors:
            self.gate.revoke(vendor_id, by_circle="platform")
        app["state"] = "revoked"; app["approved_scopes"] = []
        self._log(vendor_id, "revoke", actor_circle, {"reason": reason})
        return self.view(vendor_id)

    def view(self, vendor_id):
        app = self.apps[vendor_id]
        return {k: app[k] for k in ("vendor", "plan", "requested_scopes",
                "state", "approved_scopes", "key_id", "key_fingerprint",
                "reject_reason")}

# ---------- 2) 配额账本 ----------
class QuotaLedger:
    """追加式哈希链账本: 每笔带 prev_hash, 篡改可检; 按月周期独立结算."""
    THRESHOLDS = (80, 90, 100)

    def __init__(self, onboarding):
        self.onboarding = onboarding
        self.entries = []
        self._by_request = {}

    def charge(self, vendor_id, scope, request_id, units=1, period="2026-12"):
        if request_id in self._by_request:  # 幂等不重扣不重记
            return {**self._by_request[request_id], "idempotent_replay": True}
        receipt = self.onboarding.gate.charge(vendor_id, scope, request_id, units)
        entry = self._append(vendor_id, period, "charge", scope,
                             receipt["points_charged"], request_id)
        out = {**receipt, "period": period, "ledger_seq": entry["seq"],
               "entry_hash": entry["entry_hash"],
               "balance": self.balance(vendor_id, period)}
        self._by_request[request_id] = out
        return out

    def credit(self, vendor_id, points, reason, period="2026-12",
               actor_circle="platform"):
        """SLA 抵扣等点数入账: 平台圈操作, 只计点, 金额永不 AI 终裁."""
        if actor_circle != "platform":
            raise PermissionError("only platform circle credits quota points")
        if points <= 0:
            raise ValueError("credit points must be positive")
        entry = self._append(vendor_id, period, "credit", reason, -points, None)
        return {"ledger_seq": entry["seq"], "entry_hash": entry["entry_hash"],
                "balance": self.balance(vendor_id, period),
                "note": "点数抵扣非现金退款; 退款 AI 备单真人批准"}

    def _append(self, vendor_id, period, kind, label, points, request_id):
        prev = self.entries[-1]["entry_hash"] if self.entries else "GENESIS"
        entry = {"seq": len(self.entries) + 1, "vendor": vendor_id,
                 "period": period, "kind": kind, "label": label,
                 "points": points, "request_id": request_id, "prev_hash": prev}
        entry["entry_hash"] = _hash(entry)
        self.entries.append(entry)
        return entry

    def balance(self, vendor_id, period="2026-12"):
        app = self.onboarding.apps[vendor_id]
        quota = PLANS[app["plan"]]["monthly_points"]
        used = sum(e["points"] for e in self.entries
                   if e["vendor"] == vendor_id and e["period"] == period)
        pct = round(used / quota * 100, 2) if quota else None
        return {"vendor": vendor_id, "period": period, "plan": app["plan"],
                "quota_points": quota, "used_points": used,
                "remaining_points": quota - used, "used_pct": pct,
                "thresholds_crossed": [t for t in self.THRESHOLDS
                                       if pct is not None and pct >= t],
                "price": None, "price_note": "只计点不标价, 金额团队定案"}

    def statement(self, vendor_id, period="2026-12"):
        rows = [e for e in self.entries
                if e["vendor"] == vendor_id and e["period"] == period]
        return {"balance": self.balance(vendor_id, period), "entries": rows,
                "chain_valid": self.verify_chain()}

    def verify_chain(self):
        prev = "GENESIS"
        for e in self.entries:
            body = {k: v for k, v in e.items() if k != "entry_hash"}
            if e["prev_hash"] != prev or _hash(body) != e["entry_hash"]:
                return False
            prev = e["entry_hash"]
        return True

# ---------- 3) SLA ----------
SLA_TARGETS = {
    "trial":      {"uptime_pct": 99.0, "p95_latency_ms": 2000, "support_response_h": 72},
    "vendor":     {"uptime_pct": 99.5, "p95_latency_ms": 1000, "support_response_h": 24},
    "enterprise": {"uptime_pct": 99.9, "p95_latency_ms": 500,  "support_response_h": 4},
}

class SLAMonitor:
    def __init__(self):
        self.probes = defaultdict(list)  # vendor -> [{ok, latency_ms}]

    def record_probe(self, vendor_id, ok, latency_ms):
        self.probes[vendor_id].append({"ok": bool(ok), "latency_ms": latency_ms})

    def evaluate(self, vendor_id, plan):
        target = SLA_TARGETS[plan]
        probes = self.probes.get(vendor_id, [])
        if not probes:  # 无探针判待补, 不冒充达标
            return {"vendor": vendor_id, "plan": plan, "status": "待补",
                    "reason": "无探针样本, 不判定达标", "target": target}
        uptime = round(sum(p["ok"] for p in probes) / len(probes) * 100, 3)
        lat = sorted(p["latency_ms"] for p in probes if p["ok"])
        p95 = lat[min(len(lat) - 1, math.ceil(0.95 * len(lat)) - 1)] if lat else None
        breaches = []
        if uptime < target["uptime_pct"]:
            breaches.append("uptime")
        if p95 is None or p95 > target["p95_latency_ms"]:
            breaches.append("p95_latency")
        budget = round(100 - target["uptime_pct"], 3)
        consumed = round(100 - uptime, 3)
        return {"vendor": vendor_id, "plan": plan,
                "status": "breach" if breaches else "ok",
                "samples": len(probes), "uptime_pct": uptime, "p95_latency_ms": p95,
                "target": target, "breaches": breaches,
                "error_budget_pct": budget,
                "error_budget_consumed_pct": consumed,
                "error_budget_remaining_pct": round(budget - consumed, 3),
                "suggested_credit_points": 500 if breaches else 0,
                "credit_note": "建议点数待平台圈确认入账, 非自动现金赔付"}

# ---------- 3b) Webhook ----------
EVENTS = ("vendor.approved", "vendor.rejected", "vendor.suspended",
          "vendor.revoked", "quota.threshold", "sla.breach",
          "indicator.updated")
RETRY_DELAYS_S = (0, 60, 300, 1800)  # 首发+3 次重试, 其后死信

def sign(secret, body_bytes):
    return "sha256=" + hmac.new(secret.encode(), body_bytes, hashlib.sha256).hexdigest()

def verify_signature(secret, body_bytes, signature):
    return hmac.compare_digest(sign(secret, body_bytes), signature or "")

class WebhookBus:
    """订阅/签名/重试/死信. 密钥只存内存私表, 视图与投递记录不带密钥值."""
    def __init__(self):
        self.subs = {}        # sub_id -> {vendor, url, events}
        self._secrets = {}    # sub_id -> secret (内存 only, 永不序列化)
        self.deliveries = []  # 投递记录 (无密钥)
        self.dead_letters = []
        self._seen_events = set()

    def subscribe(self, sub_id, vendor_id, url, events, secret):
        if not url.startswith("https://"):
            raise ValueError("webhook url must be https")
        bad = set(events) - set(EVENTS)
        if bad:
            raise ValueError(f"unknown events {bad}")
        if not secret:
            raise ValueError("webhook secret required (经总线分发, 不入文件)")
        self.subs[sub_id] = {"sub_id": sub_id, "vendor": vendor_id,
                             "url": url, "events": sorted(events)}
        self._secrets[sub_id] = secret
        return dict(self.subs[sub_id])

    def publish(self, event_id, event_type, payload):
        if event_type not in EVENTS:
            raise ValueError(f"unknown event {event_type}")
        if event_id in self._seen_events:  # 事件幂等
            return {"event_id": event_id, "idempotent_replay": True, "queued": 0}
        self._seen_events.add(event_id)
        queued = 0
        for sub in self.subs.values():
            if event_type not in sub["events"]:
                continue
            body = json.dumps({"event_id": event_id, "event_type": event_type,
                               "payload": payload}, sort_keys=True,
                              ensure_ascii=False).encode()
            self.deliveries.append({
                "event_id": event_id, "event_type": event_type,
                "sub_id": sub["sub_id"], "vendor": sub["vendor"],
                "url": sub["url"], "body": body.decode(),
                "signature": sign(self._secrets[sub["sub_id"]], body),
                "attempts": 0, "status": "pending", "next_delay_s": 0})
            queued += 1
        return {"event_id": event_id, "queued": queued}

    def deliver_pending(self, transport):
        """transport(delivery)->bool 注入式 (样机不真发网络). 失败按退避重试."""
        results = []
        for d in self.deliveries:
            if d["status"] != "pending":
                continue
            d["attempts"] += 1
            try:
                ok = bool(transport(d))
            except Exception:
                ok = False
            if ok:
                d["status"] = "delivered"; d["next_delay_s"] = None
            elif d["attempts"] > len(RETRY_DELAYS_S) - 1:
                d["status"] = "dead_letter"; d["next_delay_s"] = None
                self.dead_letters.append(d)
            else:
                d["next_delay_s"] = RETRY_DELAYS_S[d["attempts"]]
            results.append({"event_id": d["event_id"], "sub_id": d["sub_id"],
                            "attempts": d["attempts"], "status": d["status"],
                            "next_delay_s": d["next_delay_s"]})
        return results

def demo():
    ob = VendorOnboarding()
    profile = {"legal_name": "Demo Vendor Ltd", "country": "SG",
               "contact_email": "ops@example.com",
               "use_case": "compliance screening for trade platform",
               "agree_terms": True}
    ob.apply("vendor-demo", profile, "vendor",
             ["compliance.screen", "indicator.debt"])
    ob.submit("vendor-demo"); ob.begin_review("vendor-demo")
    approved = ob.approve("vendor-demo")
    ledger = QuotaLedger(ob)
    receipt = ledger.charge("vendor-demo", "compliance.screen", "demo-req-1", units=10)
    sla = SLAMonitor()
    for i in range(200):
        sla.record_probe("vendor-demo", ok=(i != 0), latency_ms=300 + (i % 50))
    bus = WebhookBus()
    bus.subscribe("sub-1", "vendor-demo", "https://example.com/hook",
                  ["vendor.approved", "quota.threshold", "sla.breach"],
                  secret="demo-secret-not-persisted")
    bus.publish("evt-1", "vendor.approved", {"vendor": "vendor-demo"})
    delivered = bus.deliver_pending(lambda d: True)
    return {"onboarding": approved, "audit_actions": [a["action"] for a in ob.audit],
            "receipt_points": receipt["points_charged"],
            "balance": ledger.balance("vendor-demo"),
            "chain_valid": ledger.verify_chain(),
            "sla": sla.evaluate("vendor-demo", "vendor"),
            "webhook_delivered": delivered,
            "note": "样机未部署; 密钥值不入输出; 金额未定案只计点"}

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["demo"])
    ap.parse_args()
    print(json.dumps(demo(), ensure_ascii=False, indent=1))
