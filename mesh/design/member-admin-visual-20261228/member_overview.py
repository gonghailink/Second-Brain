"""会员总览入包模块（本地样本，未部署）。

2026-12-29 入包收口：此前 app.py 经 sys.path import 目录外
admin-member-overview/overview.py，其后还链 tiers /
membership_switch / switch_wiring / admin_skeleton 四件，
发布清单64件不含它们，包单独拿走起不来。现五件原文合并
入本模块（只去 import/sys.path/docstring、tiers 表改名避
admin_skeleton.TIERS 撞名，逻辑逐字保留），app.py 改 import
本模块，清单65件闭合，外部依赖清零。出处与入包时 sha256
记 VENDORED_SOURCES；原目录文件若再改，vendored_drift()
具名报漂移不静默双正本。入包不等于部署/上线，生产六闸
仍0/6，sellable=0 charging=false price=null（总览行 price
派生档位表 $0/$15/$35/$70 已裁口径，未收费）。
"""
import hashlib
import json
import pathlib
import re
import time

VENDORED_SOURCES = {'membership-tier-single-source-20261226/tiers.py': 'ccc809adc3cda94073a089a463602ba9cf89cfe032976006e6c8602a8e5736b2', 'membership-wiring-20261225/membership_switch.py': 'a3c81b5008d2f131f9fdc1dcd80b5c05328e9a7f76fcc48b00723d77b2095357', 'membership-switch-wiring-20261226/switch_wiring.py': '4905028633f1b5a7ac30dec2b716641ffdcde597ab002e9597d8255e2a55e67b', 'cockpit-admin-skeleton-20261226/admin_skeleton.py': 'd3981d481689e58c9f58b903f7a97b3d10ded809130d826b1ac5df8ec640700f', 'admin-member-overview-20261226/overview.py': 'dc34b4eb3b9eedaecfb9fa3119846c56e18afae4ec21029ef30ec937f9ecb40b'}


def vendored_drift(base=None):
    """原出处文件与入包时哈希比对：同版/漂移/不在盘具名，不编数。"""
    root = pathlib.Path(base) if base is not None else \
        pathlib.Path(__file__).resolve().parent.parent
    rows = []
    for rel, recorded in VENDORED_SOURCES.items():
        f = root / rel
        if not f.is_file():
            rows.append({"source": rel, "state": "source_not_on_disk",
                         "recorded_sha256": recorded, "current_sha256": None})
            continue
        cur = hashlib.sha256(f.read_bytes()).hexdigest()
        rows.append({"source": rel,
                     "state": "same" if cur == recorded else "drifted",
                     "recorded_sha256": recorded, "current_sha256": cur})
    return {"rows": rows,
            "drifted": [r["source"] for r in rows if r["state"] == "drifted"],
            "not_on_disk": [r["source"] for r in rows
                            if r["state"] == "source_not_on_disk"],
            "drift_is_deployment": False}


# ---- 入包一：tiers 单源（membership-tier-single-source-20261226/tiers.py）----
_TIER_TABLE = {
    "free":     {"label": "免费", "storage_bytes": 4_000_000,      "sources": 0, "devices": 0, "groups": 0,  "price": 0},
    "entry":    {"label": "入门", "storage_bytes": 300_000_000,    "sources": 1, "devices": 2, "groups": 0,  "price": 15},
    "medium":   {"label": "中级", "storage_bytes": 1_000_000_000,  "sources": 1, "devices": 5, "groups": 1,  "price": 35},
    "advanced": {"label": "高级", "storage_bytes": 10_000_000_000, "sources": 1, "devices": 5, "groups": 10, "price": 70},
}
_TIER_ORDER = ["free", "entry", "medium", "advanced"]
# Explicitly stated in定版 shorthand; rest inherited, adopted ruling A 2026-12-26.
EXPLICIT = {
    "free": {"storage_bytes"},
    "entry": {"storage_bytes", "sources", "devices"},
    "medium": {"storage_bytes", "devices", "groups"},
    "advanced": {"storage_bytes", "groups"},
}
FIELDS = ("storage_bytes", "sources", "devices", "groups", "price")

def inherited_fields():
    return {t: sorted(set(FIELDS) - EXPLICIT[t] - {"price"}) for t in _TIER_ORDER}

class _TierSource:
    TIERS = _TIER_TABLE
    ORDER = _TIER_ORDER


tiers = _TierSource()

# ---- 入包：membership_switch（membership-wiring-20261225/membership_switch.py）----
BASIC_FEATURES = ("guanshi_qa", "chart_basic", "knowledge_base", "alchemy_view")
ADVANCED_FEATURES = ("chart_user_source", "matrix_social", "byo_key",
                     "compute_membership", "data_agent_proxy")
RESERVED_FEATURES = ("call",)  # OFF_RESERVED, off incl. admin
ALL_FEATURES = BASIC_FEATURES + ADVANCED_FEATURES + RESERVED_FEATURES

PACKAGES = {
    "creator": ("chart_user_source", "byo_key"),
    "team": ("chart_user_source", "matrix_social", "byo_key"),
    "pro": ADVANCED_FEATURES,
}
FORBIDDEN_KEYS = {"price", "amount", "currency", "payment", "pay", "fee",
                  "cost", "billing", "card", "token_price"}


class MembershipSwitch:
    def __init__(self):
        self.platform_switch = {f: True for f in ADVANCED_FEATURES}
        self.platform_switch["matrix_social"] = False  # default off
        self.single_items = {}   # user -> set(feature)
        self.packages = {}       # user -> set(package)
        self.audit = []
        self.production_decision = False
        self.billing_touched = False

    def _log(self, event, **kw):
        prev = self.audit[-1]["hash"] if self.audit else "0" * 64
        rec = {"seq": len(self.audit) + 1, "event": event, **kw, "prev": prev}
        rec["hash"] = hashlib.sha256(
            json.dumps(rec, sort_keys=True).encode()).hexdigest()
        self.audit.append(rec)
        return rec

    @staticmethod
    def _reject_money(payload):
        if isinstance(payload, dict):
            bad = FORBIDDEN_KEYS & set(payload)
            if bad:
                raise ValueError(f"reserved money fields refused: {sorted(bad)}")

    def set_platform_switch(self, actor_role, feature, on):
        if actor_role != "platform":
            raise PermissionError("only platform circle holds switches")
        if feature in BASIC_FEATURES:
            raise ValueError("basic features are free, no switch")
        if feature in RESERVED_FEATURES:
            raise ValueError("OFF_RESERVED cannot be switched on here")
        if feature not in ADVANCED_FEATURES:
            raise KeyError(feature)
        self.platform_switch[feature] = bool(on)
        self._log("platform_switch", feature=feature, on=bool(on))

    def grant_single(self, user, feature, payload=None):
        self._reject_money(payload or {})
        if feature not in ADVANCED_FEATURES:
            raise ValueError("single-item mode is for advanced features only")
        self.single_items.setdefault(user, set()).add(feature)
        self._log("grant_single", user=user, feature=feature)

    def grant_package(self, user, package, payload=None):
        self._reject_money(payload or {})
        if package not in PACKAGES:
            raise KeyError(package)
        self.packages.setdefault(user, set()).add(package)
        self._log("grant_package", user=user, package=package)

    def revoke(self, user, feature=None, package=None):
        if feature:
            self.single_items.get(user, set()).discard(feature)
        if package:
            self.packages.get(user, set()).discard(package)
        self._log("revoke", user=user, feature=feature, package=package)

    def entitled(self, user, feature):
        if feature in self.single_items.get(user, set()):
            return "single_item"
        for pkg in self.packages.get(user, set()):
            if feature in PACKAGES[pkg]:
                return f"package:{pkg}"
        return None

    def check(self, user, role, feature):
        """Return dict verdict; never raises for ordinary denial."""
        if feature not in ALL_FEATURES:
            return {"allowed": False, "reason": "unknown_feature"}
        if feature in RESERVED_FEATURES:
            return {"allowed": False, "reason": "off_reserved_incl_admin"}
        if feature in BASIC_FEATURES:
            return {"allowed": True, "reason": "basic_free", "mode": "free"}
        if not self.platform_switch[feature]:
            return {"allowed": False, "reason": "platform_switch_off"}
        if role == "admin":
            return {"allowed": True, "reason": "admin_direct_no_membership_gate",
                    "mode": "admin_direct"}
        mode = self.entitled(user, feature)
        if mode:
            return {"allowed": True, "reason": "entitled", "mode": mode}
        return {"allowed": False, "reason": "membership_required",
                "options": self.options(feature)}

    def options(self, feature):
        """Dual-mode interface: single-item and package side by side.

        No amounts: pricing is reserved domain, price is always None.
        """
        if feature not in ADVANCED_FEATURES:
            return []
        opts = [{"mode": "single_item", "feature": feature, "price": None}]
        for name, feats in PACKAGES.items():
            if feature in feats:
                opts.append({"mode": "package", "package": name,
                             "features": list(feats), "price": None})
        return opts

    def verify_audit(self):
        prev = "0" * 64
        for rec in self.audit:
            body = {k: v for k, v in rec.items() if k != "hash"}
            if rec["prev"] != prev:
                return False
            if hashlib.sha256(json.dumps(body, sort_keys=True).encode()).hexdigest() != rec["hash"]:
                return False
            prev = rec["hash"]
        return True

    def enable_production(self):
        raise PermissionError(
            "production requires owner order + pricing/payment/legal review")


def demo():
    m = MembershipSwitch()
    out = {}
    out["basic_free"] = m.check("u1", "user", "guanshi_qa")
    out["advanced_no_membership"] = m.check("u1", "user", "byo_key")
    m.grant_single("u1", "byo_key")
    out["single_item"] = m.check("u1", "user", "byo_key")
    m.grant_package("u2", "team")
    out["package_matrix_platform_off"] = m.check("u2", "user", "matrix_social")
    m.set_platform_switch("platform", "matrix_social", True)
    out["package_matrix_on"] = m.check("u2", "user", "matrix_social")
    out["admin_direct"] = m.check("boss", "admin", "data_agent_proxy")
    out["admin_reserved_call"] = m.check("boss", "admin", "call")
    out["options_byo_key"] = m.options("byo_key")
    out["audit_ok"] = m.verify_audit()
    out["billing_touched"] = m.billing_touched
    out["production_decision"] = m.production_decision
    return out


if __name__ == "__main__":
    print(json.dumps(demo(), ensure_ascii=False, indent=2))

# ---- 入包：switch_wiring（membership-switch-wiring-20261226/switch_wiring.py）----
# Tier -> advanced features, derived from canonical tier fields:
# sources>0 unlocks user-source charts + data agent proxy;
# devices>0 unlocks BYO key; groups>0 unlocks matrix social entitlement
# (platform switch still default-off); advanced tier = all advanced.
def tier_features(tier):
    t = tiers.TIERS[tier]
    feats = set()
    if t["sources"] > 0:
        feats |= {"chart_user_source", "data_agent_proxy"}
    if t["devices"] > 0:
        feats |= {"byo_key", "compute_membership"}
    if t["groups"] > 0:
        feats |= {"matrix_social"}
    if tier == "advanced":
        feats |= set(ADVANCED_FEATURES)
    return feats

TIER_FEATURES = {t: tier_features(t) for t in tiers.ORDER}

class TierSwitch(MembershipSwitch):
    def __init__(self):
        super().__init__()
        self.user_tier = {}
    def set_tier(self, user, tier, payload=None):
        self._reject_money(payload or {})
        if tier not in tiers.TIERS:
            raise KeyError(tier)
        self.user_tier[user] = tier
        self._log("set_tier", user=user, tier=tier)
    def entitled(self, user, feature):
        mode = super().entitled(user, feature)
        if mode:
            return mode
        tier = self.user_tier.get(user, "free")
        if feature in TIER_FEATURES[tier]:
            return f"tier:{tier}"
        return None
    def tier_view(self, user):
        tier = self.user_tier.get(user, "free")
        t = tiers.TIERS[tier]
        return {"user": user, "tier": tier, "label": t["label"],
                "storage_bytes": t["storage_bytes"], "sources": t["sources"],
                "devices": t["devices"], "groups": t["groups"],
                "price": None,
                "features": sorted(TIER_FEATURES[tier])}

# ---- 入包：admin_skeleton（cockpit-admin-skeleton-20261226/admin_skeleton.py）----
DEPLOYED = False
PRICE = None

# 会员档位（暂定口径，金额保留域 price=None；higher includes lower）
TIERS = {
    "free":     {"storage_bytes": 4 * 1024**2,    "sources": 0, "devices": 1, "groups": 0},
    "entry":    {"storage_bytes": 300 * 1024**2,  "sources": 1, "devices": 2, "groups": 0},
    "medium":   {"storage_bytes": 1 * 1024**3,    "sources": 3, "devices": 5, "groups": 1},
    "advanced": {"storage_bytes": 10 * 1024**3,   "sources": 10, "devices": 10, "groups": 10},
}
TIER_ORDER = ["free", "entry", "medium", "advanced"]

# 违规阶梯：警告 -> 限制 -> 暂停 -> 封禁
LADDER = ["clean", "warned", "restricted", "suspended", "banned"]

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def normalize_email(email):
    """一邮箱一账号归一：大小写、+别名、Gmail 点号变体全部归一。"""
    if not isinstance(email, str):
        return None
    e = email.strip().lower()
    if not _EMAIL_RE.match(e):
        return None
    local, domain = e.split("@", 1)
    local = local.split("+", 1)[0]
    if domain in ("gmail.com", "googlemail.com"):
        local = local.replace(".", "")
        domain = "gmail.com"
    if not local:
        return None
    return f"{local}@{domain}"


class AdminError(Exception):
    pass


class AuditChain:
    """哈希链审计：每条事件绑前一条哈希，篡改可检。"""

    def __init__(self):
        self.events = []

    def append(self, actor, action, target, detail=None):
        prev = self.events[-1]["hash"] if self.events else "GENESIS"
        body = {
            "seq": len(self.events),
            "ts": time.time(),
            "actor": actor,
            "action": action,
            "target": target,
            "detail": detail or {},
            "prev": prev,
        }
        body["hash"] = hashlib.sha256(
            json.dumps(body, sort_keys=True, ensure_ascii=False).encode()
        ).hexdigest()
        self.events.append(body)
        return body

    def verify(self):
        prev = "GENESIS"
        for i, ev in enumerate(self.events):
            if ev["seq"] != i or ev["prev"] != prev:
                return False
            body = {k: v for k, v in ev.items() if k != "hash"}
            calc = hashlib.sha256(
                json.dumps(body, sort_keys=True, ensure_ascii=False).encode()
            ).hexdigest()
            if calc != ev["hash"]:
                return False
            prev = ev["hash"]
        return True


class AdminSkeleton:
    def __init__(self):
        self.users = {}          # user_id -> record
        self.by_email = {}       # normalized email -> user_id
        self.review_queue = []   # 审核队列
        self.appeals = []        # 申诉队列
        self.audit = AuditChain()
        self._seq = 0

    def _next_id(self, prefix):
        self._seq += 1
        return f"{prefix}-{self._seq:06d}"

    # ---------- 用户册：一邮箱一账号 ----------
    def register(self, email, tier="free", role="user"):
        norm = normalize_email(email)
        if norm is None:
            raise AdminError("invalid_email")
        if tier not in TIERS:
            raise AdminError("invalid_tier")
        if norm in self.by_email:
            raise AdminError("email_already_registered")
        uid = self._next_id("usr")
        rec = {
            "user_id": uid,
            "email": norm,
            "tier": tier,
            "role": role,  # user | admin（管理员=公共用户超集+管理面）
            "status": "clean",
            "violations": 0,
            "usage": {"storage_bytes": 0, "sources": 0, "devices": 0, "groups": 0},
            "created_at": time.time(),
        }
        self.users[uid] = rec
        self.by_email[norm] = uid
        self.audit.append("system", "register", uid, {"email": norm, "tier": tier})
        return rec

    def get_by_email(self, email):
        norm = normalize_email(email)
        uid = self.by_email.get(norm) if norm else None
        return self.users.get(uid) if uid else None

    def _require_admin(self, actor_id):
        actor = self.users.get(actor_id)
        if not actor or actor["role"] != "admin":
            raise AdminError("admin_required")
        if actor["status"] in ("suspended", "banned"):
            raise AdminError("admin_suspended")
        return actor

    def _require_user(self, user_id):
        rec = self.users.get(user_id)
        if not rec:
            raise AdminError("user_not_found")
        return rec

    # ---------- 会员配额 ----------
    def quota(self, user_id):
        rec = self._require_user(user_id)
        # 管理员超集：不受会员档位限制（亲用同路，功能全开）
        if rec["role"] == "admin":
            return {k: None for k in TIERS["advanced"]}  # None=不限
        return dict(TIERS[rec["tier"]])

    def check_quota(self, user_id, kind, amount):
        """返回 (allowed, remaining)。amount 为增量。"""
        rec = self._require_user(user_id)
        if rec["status"] in ("suspended", "banned"):
            return (False, 0)
        limit = self.quota(user_id).get(kind)
        if limit is None:
            return (True, None)
        used = rec["usage"].get(kind, 0)
        remaining = limit - used
        return (amount <= remaining, remaining)

    def consume(self, user_id, kind, amount):
        ok, remaining = self.check_quota(user_id, kind, amount)
        if not ok:
            raise AdminError(f"quota_exceeded:{kind}")
        self.users[user_id]["usage"][kind] += amount
        return self.users[user_id]["usage"][kind]

    def set_tier(self, actor_id, user_id, tier):
        self._require_admin(actor_id)
        if tier not in TIERS:
            raise AdminError("invalid_tier")
        rec = self._require_user(user_id)
        old = rec["tier"]
        rec["tier"] = tier
        self.audit.append(actor_id, "set_tier", user_id, {"from": old, "to": tier})
        return rec

    # ---------- 审核队列 ----------
    def submit_review(self, user_id, kind, payload_ref):
        """payload_ref 只存引用，不存用户原始内容。"""
        self._require_user(user_id)
        item = {
            "review_id": self._next_id("rev"),
            "user_id": user_id,
            "kind": kind,
            "payload_ref": payload_ref,
            "state": "pending",
            "reason": None,
            "reviewer": None,
            "created_at": time.time(),
        }
        self.review_queue.append(item)
        self.audit.append(user_id, "submit_review", item["review_id"], {"kind": kind})
        return item

    def decide_review(self, actor_id, review_id, approve, reason=""):
        self._require_admin(actor_id)
        item = next((r for r in self.review_queue if r["review_id"] == review_id), None)
        if not item:
            raise AdminError("review_not_found")
        if item["state"] != "pending":
            raise AdminError("review_already_decided")
        if item["user_id"] == actor_id:
            raise AdminError("self_review_forbidden")
        item["state"] = "approved" if approve else "rejected"
        item["reason"] = reason
        item["reviewer"] = actor_id
        self.audit.append(actor_id, "decide_review", review_id,
                          {"state": item["state"], "reason": reason})
        return item

    def pending_reviews(self):
        return [r for r in self.review_queue if r["state"] == "pending"]

    # ---------- 违规阶梯 + 申诉 ----------
    def record_violation(self, actor_id, user_id, reason):
        self._require_admin(actor_id)
        rec = self._require_user(user_id)
        rec["violations"] += 1
        idx = min(rec["violations"], len(LADDER) - 1)
        rec["status"] = LADDER[idx]
        self.audit.append(actor_id, "violation", user_id,
                          {"reason": reason, "status": rec["status"],
                           "violations": rec["violations"]})
        return rec

    def submit_appeal(self, user_id, statement_ref):
        rec = self._require_user(user_id)
        if rec["status"] == "clean":
            raise AdminError("nothing_to_appeal")
        if any(a["user_id"] == user_id and a["state"] == "pending" for a in self.appeals):
            raise AdminError("appeal_already_pending")
        item = {
            "appeal_id": self._next_id("apl"),
            "user_id": user_id,
            "statement_ref": statement_ref,
            "state": "pending",
            "reason": None,
            "reviewer": None,
            "created_at": time.time(),
        }
        self.appeals.append(item)
        self.audit.append(user_id, "submit_appeal", item["appeal_id"],
                          {"status": rec["status"]})
        return item

    def decide_appeal(self, actor_id, appeal_id, approve, reason=""):
        self._require_admin(actor_id)
        item = next((a for a in self.appeals if a["appeal_id"] == appeal_id), None)
        if not item:
            raise AdminError("appeal_not_found")
        if item["state"] != "pending":
            raise AdminError("appeal_already_decided")
        rec = self._require_user(item["user_id"])
        item["state"] = "approved" if approve else "rejected"
        item["reason"] = reason
        item["reviewer"] = actor_id
        if approve:
            # 申诉成立：降一阶，违规计数同步降
            rec["violations"] = max(0, rec["violations"] - 1)
            rec["status"] = LADDER[min(rec["violations"], len(LADDER) - 1)]
        self.audit.append(actor_id, "decide_appeal", appeal_id,
                          {"state": item["state"], "status_after": rec["status"]})
        return item

    # ---------- 审计 ----------
    def verify_audit(self):
        return self.audit.verify()

    def summary(self):
        return {
            "deployed": DEPLOYED,
            "price": PRICE,
            "users": len(self.users),
            "pending_reviews": len(self.pending_reviews()),
            "pending_appeals": sum(1 for a in self.appeals if a["state"] == "pending"),
            "audit_events": len(self.audit.events),
            "audit_ok": self.verify_audit(),
        }

# ---- 入包：overview（admin-member-overview-20261226/overview.py）----
DEPLOYED = False
PRICES = {t: tiers.TIERS[t]["price"] for t in tiers.ORDER}
PAID_TIERS = ("entry", "medium", "advanced")

class MemberOverview:
    """管理员只读总览，包在既有用户册之上，不另建册。"""
    def __init__(self, admin=None):
        self.admin = admin or AdminSkeleton()

    def _require_admin(self, actor_id):
        return self.admin._require_admin(actor_id)

    def _opened_at(self, user_id):
        """开通时间从审计链推导：最近一次 set_tier 到付费档，或注册即付费档的 register 事件。"""
        opened = None
        for ev in self.admin.audit.events:
            if ev["target"] != user_id:
                continue
            if ev["action"] == "register" and ev["detail"].get("tier") in PAID_TIERS:
                opened = ev["ts"]
            elif ev["action"] == "set_tier" and ev["detail"].get("to") in PAID_TIERS:
                opened = ev["ts"]
            elif ev["action"] == "set_tier" and ev["detail"].get("to") == "free":
                opened = None
        return opened

    def member_row(self, rec):
        t = tiers.TIERS[rec["tier"]]
        is_admin = rec["role"] == "admin"
        return {
            "user_id": rec["user_id"], "email": rec["email"], "role": rec["role"],
            "tier": rec["tier"], "tier_label": t["label"],
            "opened": is_admin or rec["tier"] in PAID_TIERS,
            "opened_at": None if is_admin else self._opened_at(rec["user_id"]),
            "expires_at": None,  # 未接计费，无到期概念，如实 null
            "status": rec["status"], "violations": rec["violations"],
            "created_at": rec["created_at"],
            "quota": {k: (None if is_admin else t[k]) for k in ("storage_bytes","sources","devices","groups")},
            "usage": dict(rec["usage"]),
            "features": sorted(TIER_FEATURES[rec["tier"]]),
            "price": t["price"],
        }

    def overview(self, actor_id, tier=None, status=None, query=None, limit=100, offset=0):
        self._require_admin(actor_id)
        users = list(self.admin.users.values())
        by_tier = {t: sum(1 for u in users if u["tier"] == t and u["role"] != "admin") for t in tiers.ORDER}
        by_status = {}
        for u in users:
            by_status[u["status"]] = by_status.get(u["status"], 0) + 1
        rows = [self.member_row(u) for u in users]
        if tier:
            rows = [r for r in rows if r["tier"] == tier]
        if status:
            rows = [r for r in rows if r["status"] == status]
        if query:
            q = query.lower()
            rows = [r for r in rows if q in r["email"]]
        rows.sort(key=lambda r: r["created_at"])
        total = len(rows)
        page = rows[offset:offset+limit]
        return {
            "deployed": DEPLOYED, "prices": dict(PRICES),
            "total_users": len(users),
            "admins": sum(1 for u in users if u["role"] == "admin"),
            "members_by_tier": by_tier,
            "opened_paid": sum(by_tier[t] for t in PAID_TIERS),
            "by_status": by_status,
            "audit_ok": self.admin.verify_audit(),
            "filtered_total": total, "rows": page,
        }
