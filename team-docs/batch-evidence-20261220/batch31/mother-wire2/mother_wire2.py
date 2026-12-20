"""母体接线二: wire1 骨架接真器官。batch12-14 十器官 import 进一总线,
开关门控/嵌套秘钥扫描/幂等键/错误隔离/审计哈希链/限速。
本地样机未部署, 不碰生产总线与凭证。"""
import hashlib, json, sys, tempfile, time
from pathlib import Path

BM = Path(__file__).resolve().parents[2]
for rel in ("batch12/cockpit-pref", "batch12/matrix-switch",
            "batch13/industry-aggregate", "batch13/switch-family",
            "batch13/user-data-save", "batch14/ban-appeal",
            "batch14/compute-meter", "batch14/consent-gate",
            "batch14/kb-node", "batch14/vendor-onboard"):
    sys.path.insert(0, str(BM / rel))

from cockpit_pref import PrefStore                       # noqa: E402
from matrix_switch import MatrixSocial                   # noqa: E402
from industry_aggregate import ConsentRegistry           # noqa: E402
from switch_family import SwitchFamily                   # noqa: E402
from user_data_save import UserDataSave, MemoryStore     # noqa: E402
from ban_appeal import BanAppeal                         # noqa: E402
from compute_meter import ComputeMeter                   # noqa: E402
from consent_gate import ConsentGate                     # noqa: E402
from kb_node import KBNodeSwitch                         # noqa: E402
from vendor_onboard import VendorOnboard                 # noqa: E402

# 器官 -> 门控开关; 默认开仅母体基础/保存/同意/封号(治理面常开)
SWITCHES = {"cockpit_pref": "mother_basic", "switch_family": "mother_basic",
            "matrix_social": "matrix_social", "user_data_save": "save_interface",
            "industry_aggregate": "industry_aggregate", "compute_meter": "compute",
            "kb_node": "kb_node", "vendor_onboard": "vendor",
            "consent_gate": "consent", "ban_appeal": "governance"}
DEFAULT_ON = {"mother_basic", "save_interface", "consent", "governance"}
SECRET_KEYS = ("api_key", "secret", "password", "token_value", "private_key")


class WireError(Exception):
    pass


def _scan_secrets(obj, path=""):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if any(s in str(k).lower() for s in SECRET_KEYS):
                raise WireError(f"secret value rejected at {path}{k}, fingerprint only")
            _scan_secrets(v, path + str(k) + ".")
    elif isinstance(obj, (list, tuple)):
        for i, v in enumerate(obj):
            _scan_secrets(v, f"{path}[{i}].")


class MotherWire2:
    def __init__(self, rate_limit=100):
        self.organs = {}
        self.switches = {s: s in DEFAULT_ON for s in set(SWITCHES.values())}
        self.audit = []
        self._idem = {}
        self._calls = {}
        self.rate_limit = rate_limit
        self._tmp = tempfile.mkdtemp(prefix="wire2-")
        self._wire_real_organs()

    # --- 真器官适配层: action -> bound call, actor 由总线注入 ---
    def _wire_real_organs(self):
        pref = PrefStore(str(Path(self._tmp) / "prefs.json"))
        matrix, agg, swfam = MatrixSocial(), ConsentRegistry(), SwitchFamily()
        save = UserDataSave(MemoryStore())
        ban, meter, consent = BanAppeal(), ComputeMeter(), ConsentGate()
        kb, vendor = KBNodeSwitch(), VendorOnboard()
        self.raw = {"cockpit_pref": pref, "matrix_social": matrix,
                    "industry_aggregate": agg, "switch_family": swfam,
                    "user_data_save": save, "ban_appeal": ban,
                    "compute_meter": meter, "consent_gate": consent,
                    "kb_node": kb, "vendor_onboard": vendor}
        A = {
            "cockpit_pref": {"get": lambda p, u: pref.get(u)},
            "switch_family": {"table": lambda p, u: swfam.table(),
                              "can_use": lambda p, u: swfam.can_use(p["sid"], user_id=u)},
            "matrix_social": {"can_use": lambda p, u: matrix.can_use(u)},
            "industry_aggregate": {
                "grant": lambda p, u: (agg.grant(u, p["category"]), True)[1],
                "allowed": lambda p, u: agg.allowed(u, p["category"])},
            "user_data_save": {"list": lambda p, u: save.list(u, u)},
            "ban_appeal": {"register": lambda p, u: (ban.register(u, p["email"]), True)[1],
                           "patrol": lambda p, u: ban.patrol(u, p["score"])},
            "compute_meter": {
                "open": lambda p, u: meter.open_account(u, p.get("key_fingerprint","")).user_id,
                "top_up": lambda p, u: (meter.top_up(u, p["amount"]), meter.summary(u))[1],
                "meter": lambda p, u: meter.meter(u, p["track"], p["tokens"], p["usage_id"]),
                "summary": lambda p, u: meter.summary(u)},
            "consent_gate": {
                "register": lambda p, u: (consent.register(u), True)[1],
                "accept": lambda p, u: (consent.accept_mandatory(u), True)[1],
                "can_use": lambda p, u: consent.can_use(u),
                "production_ready": lambda p, u: consent.production_ready()},
            "kb_node": {"can_use": lambda p, u: kb.can_use(p["node_id"])},
            "vendor_onboard": {
                "apply": lambda p, u: vendor.apply(u, p["name"], p["protocols"],
                                                   p["contact"]).vendor_id,
                "can_call": lambda p, u: vendor.can_call(u, p.get("tier", "basic"))},
        }
        for organ, actions in A.items():
            self.organs[organ] = actions

    def set_switch(self, name, on, actor_role):
        if name not in self.switches:
            raise WireError("unknown switch")
        if actor_role != "platform":
            raise WireError("platform holds switch")
        self.switches[name] = bool(on)
        self._audit("switch", name, actor_role, {"on": bool(on)})

    def _audit(self, kind, target, actor, meta):
        prev = self.audit[-1]["hash"] if self.audit else "0" * 16
        row = {"seq": len(self.audit) + 1, "ts": int(time.time()), "kind": kind,
               "target": target, "actor": actor, "meta": meta, "prev": prev}
        row["hash"] = hashlib.sha256(
            json.dumps(row, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]
        self.audit.append(row)
        return row

    def verify_audit(self):
        prev = "0" * 16
        for row in self.audit:
            if row["prev"] != prev:
                return False
            body = {k: v for k, v in row.items() if k != "hash"}
            if hashlib.sha256(json.dumps(body, sort_keys=True,
                              ensure_ascii=False).encode()).hexdigest()[:16] != row["hash"]:
                return False
            prev = row["hash"]
        return True

    def call(self, organ, action, payload=None, actor="user", role="user",
             idempotency_key=None):
        payload = payload or {}
        if organ not in self.organs:
            raise WireError("organ not wired")
        if action not in self.organs[organ]:
            raise WireError(f"unknown action {organ}.{action}")
        _scan_secrets(payload)
        if idempotency_key and idempotency_key in self._idem:
            self._audit("idem_hit", organ, actor, {"action": action})
            return self._idem[idempotency_key]
        self._calls[actor] = self._calls.get(actor, 0) + 1
        if self._calls[actor] > self.rate_limit:
            self._audit("rate_limited", organ, actor, {"action": action})
            raise WireError("rate limited")
        sw = SWITCHES[organ]
        if role != "admin" and not self.switches.get(sw, False):
            self._audit("blocked", organ, actor, {"switch": sw})
            raise WireError(f"switch off: {sw}")
        try:  # 管理员超集同路: 同 handler, 无后门分支
            result = self.organs[organ][action](payload, actor)
        except WireError:
            raise
        except Exception as e:  # 错误隔离: 器官炸不拖总线
            self._audit("organ_error", organ, actor,
                        {"action": action, "error": type(e).__name__})
            raise WireError(f"organ error {organ}.{action}: {e}") from e
        self._audit("call", organ, actor, {"action": action, "role": role})
        if idempotency_key:
            self._idem[idempotency_key] = result
        return result

    def health(self):
        return {"wired": sorted(self.organs),
                "missing": sorted(set(SWITCHES) - set(self.organs)),
                "switches": dict(self.switches),
                "audit_len": len(self.audit), "audit_ok": self.verify_audit()}
