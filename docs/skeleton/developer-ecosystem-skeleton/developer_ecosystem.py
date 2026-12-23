"""开发者/厂商生态骨架 SOCK-18：interface only，三圈审核，全同吃。
骨架先行：接口/功能/权限齐，UI 后贴。未部署、未接总线。
"""
from dataclasses import dataclass, field

CIRCLES = ("platform", "vendor", "user")
# 厂商永远不可触达的面：总线/大脑本体/凭证
FORBIDDEN_SCOPES = {"gw_bus", "brain_body", "credentials", "user_raw_data"}
ALLOWED_SCOPES = {"public_api", "mcp_interface", "catalogue_card", "own_product_data"}

@dataclass
class DeveloperEcosystem:
    switch_on: bool = False          # 生态开关默认关，平台圈审核拨开
    developers: dict = field(default_factory=dict)  # id -> record
    audit: list = field(default_factory=list)

    def _log(self, actor, action, target, ok, reason=""):
        self.audit.append({"actor": actor, "action": action, "target": target, "ok": ok, "reason": reason})
        return ok

    def enable(self, actor_circle):
        if actor_circle != "platform":
            return self._log(actor_circle, "enable", "-", False, "only platform circle")
        self.switch_on = True
        return self._log(actor_circle, "enable", "-", True)

    def disable(self, actor_circle):
        if actor_circle != "platform":
            return self._log(actor_circle, "disable", "-", False, "only platform circle")
        self.switch_on = False
        return self._log(actor_circle, "disable", "-", True)

    def apply(self, dev_id, capability_ok, compliance_ok, scopes, size=0):
        """全同吃：能力+合规过即入审，不设规模门槛（size 不参与判定）。"""
        if not self.switch_on:
            return self._log(dev_id, "apply", dev_id, False, "switch off")
        bad = set(scopes) & FORBIDDEN_SCOPES
        if bad:
            return self._log(dev_id, "apply", dev_id, False, f"forbidden scope {sorted(bad)}")
        if not set(scopes) <= ALLOWED_SCOPES:
            return self._log(dev_id, "apply", dev_id, False, "unknown scope")
        if not (capability_ok and compliance_ok):
            return self._log(dev_id, "apply", dev_id, False, "capability/compliance gate")
        self.developers[dev_id] = {"status": "pending", "scopes": sorted(scopes), "ladder": 0}
        return self._log(dev_id, "apply", dev_id, True)

    def review(self, actor_circle, dev_id, approve):
        if actor_circle != "platform":
            return self._log(actor_circle, "review", dev_id, False, "only platform circle")
        rec = self.developers.get(dev_id)
        if not rec or rec["status"] != "pending":
            return self._log(actor_circle, "review", dev_id, False, "not pending")
        rec["status"] = "approved" if approve else "rejected"
        return self._log(actor_circle, "review", dev_id, True)

    def call_interface(self, dev_id, scope):
        """厂商只能走接口面；关停即切断并留痕，数据保留。"""
        rec = self.developers.get(dev_id)
        if not self.switch_on or not rec or rec["status"] != "approved":
            return self._log(dev_id, "call", scope, False, "not approved/switch off")
        if scope in FORBIDDEN_SCOPES or scope not in rec["scopes"]:
            return self._log(dev_id, "call", scope, False, "scope not granted")
        return self._log(dev_id, "call", scope, True)

    def suspend(self, actor_circle, dev_id):
        if actor_circle != "platform":
            return self._log(actor_circle, "suspend", dev_id, False, "only platform circle")
        rec = self.developers.get(dev_id)
        if not rec:
            return self._log(actor_circle, "suspend", dev_id, False, "unknown dev")
        rec["status"] = "suspended"  # 切断留痕，数据保留，恢复须重新授权
        return self._log(actor_circle, "suspend", dev_id, True)

    def promote_ladder(self, actor_circle, dev_id):
        """成长阶梯：平台圈按能力/合规记录晋升，不自动。"""
        rec = self.developers.get(dev_id)
        if actor_circle != "platform" or not rec or rec["status"] != "approved":
            return self._log(actor_circle, "promote", dev_id, False, "gate")
        rec["ladder"] += 1
        return self._log(actor_circle, "promote", dev_id, True)
