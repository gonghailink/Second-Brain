"""母体全链串联样机 (batch29 第2线, 2026-12-20)。

四链合一全旅程, import 各批实物非重写:
  地基链 batch26 (七检预检->开关族->双认证令牌->母体MCP守卫)
  生态链 batch26 (同意门->开关族->厂商审核->知识库节点->矩阵社交->封号梯队)
  算力链 batch26 (开关闸->双轨选路->计量扣费)
  审计总线 batch28 (各器官 audit 排水进 batch27 统一哈希链账本)

serve() 一次服务请求逐段过闸: 生态判定面 -> 地基MCP面 -> 算力计量面;
任一段不过, 下游不执行 (生态不过不调MCP不扣费; 地基不过不扣费;
算力拒绝不扣费)。违规/巡查/kill 传播到全链即时失效。
样机串联, 未部署未接生产总线, 公共面开通时点属掌舵人保留。
"""
import importlib.util
import pathlib

BASE = pathlib.Path(__file__).resolve().parents[2]


def _load(name, rel):
    spec = importlib.util.spec_from_file_location(name, BASE / rel)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


_found = _load("foundation_chain", "batch26/foundation-chain/foundation_chain.py")
_eco = _load("ecosystem_chain", "batch26/ecosystem-chain/ecosystem_chain.py")
_comp = _load("compute_chain", "batch26/compute-chain/compute_chain.py")
_bus = _load("audit_chain", "batch28/audit-chain/audit_chain.py")


class MotherChain:
    """母体全链编排层: 只串联与传播, 不复制各链规则。"""

    def __init__(self, cost_c_yuan_per_1k=0.01, fee_rate=0.0, ledger_path=None):
        self.foundation = _found.FoundationChain()
        self.ecosystem = _eco.EcosystemChain()
        self.compute = _comp.ComputeChain(
            cost_c_yuan_per_1k=cost_c_yuan_per_1k, fee_rate=fee_rate)
        self.bus = _bus.AuditBus(ledger_path)
        self.audit = []          # 母体层事件, generic 适配器排水
        self.tokens = {}         # user_id -> 令牌明文 (样机内存, 生产不落)
        self.bootstrapped = False

    def _log(self, actor, action, target="mother", outcome="ok", detail=""):
        self.audit.append({"actor": actor, "action": action, "target": target,
                           "outcome": outcome, "detail": detail})

    # ---- 0. 平台开机: 七检预检 -> 地基公共面 -> 生态开闸 ----
    def bootstrap(self, bundle, tier="approve"):
        self.foundation.precheck(bundle)          # 不过抛 ChainError, 全链不开
        self.foundation.open_public(tier=tier)
        self.ecosystem.platform_open()
        self.bootstrapped = True
        self._log("platform", "bootstrap", detail=f"tier={tier}")
        return True

    # ---- 1. 用户入场: 同意+一邮箱一账号 / 算力账户 / 令牌签发 ----
    def onboard_user(self, user_id, email, paid=False, is_admin=False,
                     byo_key_fingerprint="", top_up_yuan=0.0, accept=True):
        self.ecosystem.onboard_user(user_id, email, paid=paid, is_admin=is_admin)
        if accept:
            self.ecosystem.accept_terms(user_id)
        self.compute.open_account(user_id, byo_key_fingerprint, is_admin)
        if top_up_yuan:
            self.compute.top_up(user_id, top_up_yuan)
        self.tokens[user_id] = self.foundation.auth.issue(
            user_id, ["mcp:read"])["token"]
        self._log(user_id, "onboard_user", target=user_id,
                  detail=f"paid={paid} admin={is_admin}")
        return user_id

    # ---- 2. 厂商+工具+节点+AI 入场 (生态审核与地基守卫登记同步) ----
    def onboard_vendor_tool(self, vendor_id, name, protocols, contact,
                            namespace, tool, level="readonly",
                            key_ref="", domain=None):
        self.ecosystem.onboard_vendor(vendor_id, name, protocols, contact,
                                      key_ref=key_ref)
        self.ecosystem.review_vendor(vendor_id)
        # 保留域工具在守卫登记面即拦, 不进全链
        self.foundation.guard.register(vendor_id, namespace, tool,
                                       level=level, circle="user",
                                       domain=domain)
        self._log(f"vendor:{vendor_id}", "onboard_vendor_tool",
                  target=f"{namespace}/{tool}")
        return vendor_id

    def attach_kb_node(self, node_id, owner, name, key_ref, scopes=("read",)):
        return self.ecosystem.attach_kb_node(node_id, owner, name, key_ref,
                                             scopes=scopes)

    def invite_ai(self, owner_id, ai_id, label, kb_scope, key_ref=""):
        return self.ecosystem.invite_ai(owner_id, ai_id, label, kb_scope,
                                        key_ref=key_ref)

    # ---- 3. 一次服务: 生态判定 -> 地基MCP -> 算力计量, 逐段短路 ----
    def serve(self, user_id, vendor_id, node_id, namespace, tool,
              tokens=1000, usage_id=None, ai_id=None, token=None,
              circle="user", confirmed=False, approved=False,
              prefer="byo"):
        usage_id = usage_id or f"use-{user_id}-{len(self.audit)}"
        stages = {}
        # 段1 生态判定面 (同意/账号/开关/厂商/节点/AI范围)
        eco = self.ecosystem.can_access(user_id, vendor_id, node_id,
                                        ai_id=ai_id)
        stages["ecosystem"] = eco
        if eco["verdict"] != "过":
            self._log(user_id, "serve", target=f"{namespace}/{tool}",
                      outcome="denied:ecosystem")
            return {"verdict": "不过", "stage": "ecosystem",
                    "stages": stages, "charged_yuan": 0.0}
        # 段2 地基MCP面 (开关kill/令牌/守卫分档)
        try:
            mcp = self.foundation.request(
                token if token is not None else self.tokens.get(user_id, ""),
                namespace, tool,
                # 管理员超集: 守卫三圈无 admin, 映射 platform 圈直通(审计照留)
                circle="platform" if circle == "admin" else circle,
                user_id=user_id,
                confirmed=confirmed, approved=approved)
        except _found.ChainError as e:
            stages["foundation"] = {"verdict": "不过", "why": str(e)}
            self._log(user_id, "serve", target=f"{namespace}/{tool}",
                      outcome="denied:foundation")
            return {"verdict": "不过", "stage": "foundation",
                    "stages": stages, "charged_yuan": 0.0}
        stages["foundation"] = mcp
        # 段3 算力计量面 (双轨选路/扣费, 拒绝不扣费)
        try:
            comp = self.compute.route(user_id, tokens, usage_id,
                                      prefer=prefer)
        except PermissionError as e:
            stages["compute"] = {"verdict": "不过", "why": str(e)}
            self._log(user_id, "serve", target=f"{namespace}/{tool}",
                      outcome="denied:compute")
            return {"verdict": "不过", "stage": "compute",
                    "stages": stages, "charged_yuan": 0.0}
        stages["compute"] = comp
        self._log(user_id, "serve", target=f"{namespace}/{tool}",
                  detail=f"track={comp['track']} charged={comp['charged_yuan']}")
        return {"verdict": "过", "stage": "done", "stages": stages,
                "charged_yuan": comp["charged_yuan"], "track": comp["track"]}

    # ---- 4. 传播面: 厂商违规 / 用户巡查 / 平台kill 全链即时失效 ----
    def vendor_violation(self, vendor_id, severe=False):
        v = self.ecosystem.vendor_violation(vendor_id, severe=severe)
        self._log("platform:patrol", "vendor_violation", target=vendor_id,
                  detail=f"status={v.status}")
        return v

    def patrol_user(self, user_id, score, severe_illegal=False):
        level = self.ecosystem.patrol_user(user_id, score, severe_illegal)
        self._log("sentinel", "patrol_user", target=user_id,
                  detail=f"level={level}")
        return level

    def kill_public_mcp(self):
        self.foundation.switches.kill("public_mcp")
        self._log("platform", "kill_public_mcp", outcome="kill")

    # ---- 5. 审计收口: 四链 audit 排水进一本账 ----
    def drain_audit(self):
        organs = {
            "mother_chain": self.audit,
            "foundation_chain": [
                {"actor": e["actor"], "action": e["action"],
                 "target": e["piece"],
                 "outcome": "ok" if e["verdict"] in ("过", "pass") else "denied",
                 "detail": e["ts_cst"]} for e in self.foundation.audit],
            "ecosystem_chain": self.ecosystem.audit,
            "compute_chain": [
                {"actor": str(e.get("user", "system")),
                 "action": str(e.get("type", "route")),
                 "target": str(e.get("usage_id", e.get("track", "compute"))),
                 "outcome": "denied" if e.get("type") == "denied" else "ok",
                 "detail": str(e.get("track", ""))}
                for e in self.compute.audit],
        }
        return self.bus.drain_all(organs)

    def verify_all(self):
        return {
            "foundation": self.foundation.verify_chain(),
            "ecosystem": self.ecosystem.verify_audit(),
            "compute": self.compute.verify_audit(),
            "ledger": self.bus.verify(),
        }

    def summary(self):
        return {"bootstrapped": self.bootstrapped,
                "users": sorted(self.tokens),
                "audit": self.bus.summary(),
                "verify": self.verify_all()}
