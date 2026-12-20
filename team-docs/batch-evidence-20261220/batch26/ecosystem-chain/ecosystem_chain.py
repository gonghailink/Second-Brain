"""生态波样机串联 v0（本地未部署，未接生产总线）。

把已有六件样机串成一条生态接入链，不重写器官、只做编排与传播：
  同意门(batch14/consent-gate) -> 开关族(batch13/switch-family)
  -> 厂商审核(batch14/vendor-onboard) -> 知识库节点(batch14/kb-node)
  -> 矩阵社交(batch12/matrix-switch) -> 封号梯队(batch14/ban-appeal)

口径（2026-12-18/19 定版）：
- 三圈：平台握开关/审核，厂商审核开，用户付费开；矩阵社交默认关。
- 接口是唯一门：厂商不碰总线/大脑本体；钥匙只存指纹引用，值拒绝。
- 管理员超集直通不设会员门，但不看他人原始数据（同意门面）。
- 违规/退出必须传播断连：厂商冻结/退出 -> 节点撤销 + 第三方AI移除 + 开关除名，留痕。
- 统一判定面：任一闸不过即不过，逐闸给理由（过/不过），不给模糊结论。
"""
import hashlib
import importlib.util
import pathlib
import sys
import time

BASE = pathlib.Path(__file__).resolve().parents[2]


def _load(name, rel):
    spec = importlib.util.spec_from_file_location(name, BASE / rel)
    mod = importlib.util.module_from_spec(spec)
    sys.modules[name] = mod  # dataclass 等需模块在 sys.modules
    spec.loader.exec_module(mod)
    return mod


_consent = _load("consent_gate", "batch14/consent-gate/consent_gate.py")
_switch = _load("switch_family", "batch13/switch-family/switch_family.py")
_vendor = _load("vendor_onboard", "batch14/vendor-onboard/vendor_onboard.py")
_kb = _load("kb_node", "batch14/kb-node/kb_node.py")
_matrix = _load("matrix_switch", "batch12/matrix-switch/matrix_switch.py")
_ban = _load("ban_appeal", "batch14/ban-appeal/ban_appeal.py")


class EcosystemChain:
    """生态接入编排层：只串联与传播，不复制各器官规则。"""

    def __init__(self):
        self.consent = _consent.ConsentGate()
        self.switches = _switch.SwitchFamily()
        self.vendors = _vendor.VendorOnboard()
        self.kb = _kb.KBNodeSwitch()
        self.matrix = _matrix.MatrixSocial()
        self.ban = _ban.BanAppeal()
        self.audit = []
        self._seq = 0
        # 平台成员（矩阵社交总开关握持者）
        self.matrix.members["platform"] = _matrix.Member("platform", circle="platform")

    # ---- 统一审计哈希链 ----
    def _log(self, actor, action, detail=""):
        self._seq += 1
        prev = self.audit[-1]["hash"] if self.audit else "0" * 16
        body = f"{self._seq}|{actor}|{action}|{detail}|{prev}"
        h = hashlib.sha256(body.encode()).hexdigest()[:16]
        self.audit.append({"seq": self._seq, "ts": int(time.time()),
                           "actor": actor, "action": action,
                           "detail": detail, "hash": h})
        return h

    def verify_audit(self):
        prev = "0" * 16
        for i, e in enumerate(self.audit, 1):
            body = f"{i}|{e['actor']}|{e['action']}|{e['detail']}|{prev}"
            if hashlib.sha256(body.encode()).hexdigest()[:16] != e["hash"]:
                return False
            prev = e["hash"]
        return True

    # ---- 1. 用户入场：同意门 + 封号登记 + 矩阵成员 ----
    def onboard_user(self, user_id, email, paid=False, is_admin=False):
        self.consent.register(user_id)
        self.ban.register(user_id, email)  # 一邮箱一账号，重复抛错
        self.matrix.members[user_id] = _matrix.Member(
            user_id, circle="user", paid=paid, is_admin=is_admin)
        if paid:
            self.switches.paid_users.add(user_id)
        self._log(user_id, "onboard_user", f"paid={paid} admin={is_admin}")
        return user_id

    def accept_terms(self, user_id):
        self.consent.accept_mandatory(user_id)
        self._log(user_id, "accept_terms")
        return self.consent.can_use(user_id)

    # ---- 2. 平台开闸：开关族 + 知识库总开关 + 矩阵总开关 ----
    def platform_open(self, actor="platform"):
        # 平台档开关只有平台圈能开；会员档开关由平台预开、用户付费才可用
        self.switches.set_switch("vendor_onboard", True, "platform", actor)
        self.switches.set_switch("kb_node", True, "platform", actor)
        self.switches.set_switch("matrix_social", True, "platform", actor)
        self.kb.platform_switch(True, actor=actor)
        self.matrix.set_platform(True, actor)
        self._log(actor, "platform_open", "vendor_onboard+kb_node+matrix_social")
        return True

    # ---- 3. 厂商接入：申请 -> 审核 -> 同步三处除名/授权面 ----
    def onboard_vendor(self, vendor_id, name, protocols, contact, key_ref=""):
        v = self.vendors.apply(vendor_id, name, protocols, contact, key_ref)
        self._log(f"vendor:{vendor_id}", "vendor_apply", ",".join(protocols))
        return v

    def review_vendor(self, vendor_id, capability_ok=True, compliance_ok=True,
                      actor="platform:reviewer"):
        v = self.vendors.review(vendor_id, actor, capability_ok, compliance_ok)
        if v.status == "approved":
            # 审核通过同步：开关族厂商名单 + 矩阵厂商成员
            self.switches.vendor_approved.add(vendor_id)
            self.matrix.members[vendor_id] = _matrix.Member(
                vendor_id, circle="vendor", vendor_approved=True)
        self._log(actor, "vendor_review", f"{vendor_id}={v.status}")
        return v

    # ---- 4. 知识库节点：目录卡 -> 厂商审核 -> 用户授权开 ----
    def attach_kb_node(self, node_id, owner, name, key_ref, scopes=("read",)):
        self.kb.register(node_id, owner, name, key_ref, scopes)
        self.kb.vendor_approve(node_id)
        self.kb.authorize(node_id, owner)
        self.kb.user_switch(node_id, owner, True)
        self._log(owner, "attach_kb_node", node_id)
        return node_id

    # ---- 5. 矩阵社交：拉入第三方AI（标明身份、范围用户划定）----
    def invite_ai(self, owner_id, ai_id, label, kb_scope, key_ref=""):
        ai = _matrix.ThirdPartyAI(ai_id=ai_id, owner_id=owner_id, label=label,
                                  kb_scope=tuple(kb_scope), key_ref=key_ref)
        self.matrix.invite_ai(owner_id, ai)
        self._log(owner_id, "invite_ai", f"{ai_id} scope={','.join(kb_scope)}")
        return ai

    # ---- 统一判定面：逐闸过/不过 ----
    def can_access(self, user_id, vendor_id, node_id, ai_id=None,
                   need_tier="read_only", scope="read"):
        gates = {}

        def gate(name, ok, reason=""):
            gates[name] = {"pass": bool(ok), "reason": reason}

        gate("consent", self.consent.can_use(user_id), "强制条款未接受")
        level = self.ban.accounts.get(user_id, {}).get("level", "ok")
        gate("account", level in ("ok", "warn"), f"账号梯队={level}")
        is_admin = bool(self.matrix.members.get(user_id)
                        and self.matrix.members[user_id].is_admin)
        circle = "admin" if is_admin else "user"
        gate("switch_kb", self.switches.can_use("kb_node", circle, user_id),
             "kb_node开关/会员门")
        gate("switch_matrix",
             self.switches.can_use("matrix_social", circle, user_id)
             and self.matrix.can_use(user_id), "matrix_social开关/付费门")
        gate("vendor", self.vendors.can_call(vendor_id, need_tier),
             f"厂商状态/权限梯队<{need_tier}")
        gate("kb_node", self.kb.can_use(node_id, scope),
             "三圈开关/授权/范围")
        if ai_id is not None:
            gate("ai_scope", self.matrix.ai_can_read(ai_id, node_id),
                 "第三方AI未标明/已移除/范围外")
        verdict = all(g["pass"] for g in gates.values())
        return {"verdict": "过" if verdict else "不过", "gates": gates}

    # ---- 违规传播：厂商冻结/封号 -> 节点撤销 + AI移除 + 开关除名 ----
    def vendor_violation(self, vendor_id, severe=False, actor="platform:patrol"):
        v = self.vendors.violate(vendor_id, actor, severe=severe)
        if v.status in ("frozen", "banned", "suspended"):
            self._propagate_cut(vendor_id, f"violation:{v.status}")
        self._log(actor, "vendor_violation", f"{vendor_id}={v.status}")
        return v

    def vendor_exit(self, vendor_id, data_returned, deletion_proof,
                    actor="platform:ops"):
        v = self.vendors.exit(vendor_id, actor, data_returned, deletion_proof)
        self._propagate_cut(vendor_id, "exit")
        self._log(actor, "vendor_exit", vendor_id)
        return v

    def _propagate_cut(self, vendor_id, why):
        # 节点面：撤销该厂商名下/关联节点（owner 或节点 id 前缀约定 vendor:）
        for node_id, n in list(self.kb.nodes.items()):
            if n["owner"] == vendor_id or node_id.startswith(f"{vendor_id}:"):
                if not n["revoked"]:
                    self.kb.revoke(node_id, "platform:propagate")
                    self._log("platform:propagate", "kb_revoke",
                              f"{node_id} why={why}")
        # 矩阵面：移除该厂商拉入的第三方AI
        for ai_id, ai in list(self.matrix.ais.items()):
            if ai.owner_id == vendor_id and not ai.removed:
                self.matrix.remove_ai(ai_id, "platform")
                self._log("platform:propagate", "ai_remove",
                          f"{ai_id} why={why}")
        # 开关面：厂商除名，矩阵成员审核撤销
        self.switches.vendor_approved.discard(vendor_id)
        m = self.matrix.members.get(vendor_id)
        if m:
            m.vendor_approved = False

    # ---- 用户违规传播：巡查梯队 -> 高级开关即时失效（判定面读梯队）----
    def patrol_user(self, user_id, score, severe_illegal=False):
        level = self.ban.patrol(user_id, score, severe_illegal)
        self._log("sentinel", "patrol_user", f"{user_id}={level}")
        return level
