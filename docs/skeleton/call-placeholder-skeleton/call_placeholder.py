"""通话占位骨架 SOCK-11 OFF_RESERVED。UI 后贴只调接口，不改核心。
定版口径：总开关 OFF_RESERVED 三面全关（含管理员）、驾驶舱灰显占位，
暂不搞 VM、不租机不装机不建账号不买号码；开通四闸（掌舵人令+主机实价+
全成本账+合规清单）齐才许拨。2026-12-21 补：CF Realtime 仅团队测试、
免费硬条件，免费额度仅团队/管理员，900GB 警/950GB 自动停，不付费不绑定；
公共开通须先有计费+逐用户配额+计量+硬封顶。媒体不进 D1/大脑。"""
FOUR_GATES = ("helmsman_order", "host_real_price", "full_cost_ledger", "compliance_checklist")
PUBLIC_GATES = ("billing", "per_user_quota", "metering", "hard_cap")
WARN_GB, STOP_GB = 900, 950

class CallPlaceholder:
    def __init__(self):
        self.state = "OFF_RESERVED"  # OFF_RESERVED / TEAM_TEST_FREE_ONLY / PUBLIC
        self.usage_gb = 0.0
        self._audit = []

    def _log(self, actor, action, result):
        self._audit.append({"actor": actor, "action": action, "result": result, "state": self.state})

    def placeholder(self, actor_role):
        """灰显占位：所有角色（含管理员）可见不可用。"""
        return {"visible": True, "grey": True, "enabled": self.state != "OFF_RESERVED",
                "state": self.state, "reason": "OFF_RESERVED" if self.state == "OFF_RESERVED" else "enabled"}

    def _require_enabled(self, actor_role, action):
        if self.state == "OFF_RESERVED":
            self._log(actor_role, action, "DENIED_OFF_RESERVED")
            raise PermissionError("OFF_RESERVED: call face closed for all roles incl admin")
        if self.state == "TEAM_TEST_FREE_ONLY" and actor_role not in ("team", "admin", "helmsman"):
            self._log(actor_role, action, "DENIED_TEAM_TEST_ONLY")
            raise PermissionError("team-test free-only: public/vendor/user denied")

    def start_call(self, actor_role, room_id):
        self._require_enabled(actor_role, "start_call")
        if not room_id:
            raise ValueError("EMPTY_ROOM")
        self._log(actor_role, "start_call", "OK")
        return {"room_id": room_id, "state": self.state, "media_in_d1": False}

    def join_call(self, actor_role, room_id):
        self._require_enabled(actor_role, "join_call")
        self._log(actor_role, "join_call", "OK")
        return {"room_id": room_id, "joined": True}

    def provision(self, actor_role, kind):
        """不租机/不建账号/不买号码/SIP：开通前恒拒。"""
        if kind not in ("vm", "account", "number", "sip"):
            raise ValueError("BAD_KIND")
        self._log(actor_role, f"provision_{kind}", "DENIED_RESERVED")
        raise PermissionError(f"provision {kind} reserved: no VM/account/number/SIP before gates")

    def request_enable(self, actor_role, gates, scope="team_test", paid=False):
        """拨开关：仅掌舵人、四闸齐、免费硬条件、仅团队测试。"""
        if actor_role != "helmsman":
            self._log(actor_role, "request_enable", "DENIED_NOT_HELMSMAN")
            raise PermissionError("only helmsman order opens call face")
        missing = [g for g in FOUR_GATES if not gates.get(g)]
        if missing:
            self._log(actor_role, "request_enable", f"DENIED_GATES_{','.join(missing)}")
            raise PermissionError(f"four gates missing: {missing}")
        if paid:
            self._log(actor_role, "request_enable", "DENIED_PAID")
            raise PermissionError("free-only hard condition: paid CF call not developed")
        if scope != "team_test":
            self._log(actor_role, "request_enable", "DENIED_SCOPE")
            raise PermissionError("enable scope team_test only; public needs public gates")
        self.state = "TEAM_TEST_FREE_ONLY"
        self._log(actor_role, "request_enable", "OK_TEAM_TEST_FREE_ONLY")
        return {"state": self.state}

    def record_usage(self, gb):
        if self.state == "OFF_RESERVED":
            raise PermissionError("OFF_RESERVED: no usage to record")
        self.usage_gb += gb
        if self.usage_gb >= STOP_GB:
            self.state = "OFF_RESERVED"
            self._log("system", "usage_stop", f"AUTO_STOP_{self.usage_gb}GB")
            return {"usage_gb": self.usage_gb, "level": "STOP", "state": self.state}
        level = "WARN" if self.usage_gb >= WARN_GB else "OK"
        self._log("system", "usage", level)
        return {"usage_gb": self.usage_gb, "level": level, "state": self.state}

    def request_public_open(self, actor_role, gates):
        if actor_role != "helmsman":
            raise PermissionError("only helmsman opens public call")
        missing = [g for g in PUBLIC_GATES if not gates.get(g)]
        if missing:
            self._log(actor_role, "public_open", f"DENIED_{','.join(missing)}")
            raise PermissionError(f"public gates missing: {missing}")
        if self.state == "OFF_RESERVED":
            raise PermissionError("four gates + team test first")
        self.state = "PUBLIC"
        self._log(actor_role, "public_open", "OK")
        return {"state": self.state}

    def audit_log(self):
        return list(self._audit)
