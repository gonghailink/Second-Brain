"""ERP 工单骨架核心（SOCK-12）：接口/功能/权限，UI 后贴。
定版口径（2026-12-20 蓝图682）：ERP 通讯办公半自动工单三档，
张力明标、掌舵人一句话可推翻改全自动——故档位是配置不是写死，
默认半自动；不可逆/对外/花钱/删除/部署任何档位都留人批。
确定性代码，0 模型跳。骨架跑通 != 整枝：未部署、未接 UI、未接总线。
"""
from dataclasses import dataclass, field

TIERS = ("manual", "semi_auto", "full_auto")  # 三档，默认半自动
DEFAULT_TIER = "semi_auto"
ROLES = ("member", "assignee", "approver", "admin")
# 保留域动作：任何档位（含全自动）都必须人批，不可自动执行
RESERVED_ACTIONS = ("external_send", "payment", "delete", "deploy", "credential")
STATUSES = ("open", "in_progress", "awaiting_approval", "done", "rejected")


class GateError(Exception):
    pass


@dataclass
class WorkOrder:
    order_id: str
    title: str
    creator_id: str
    assignee_id: str = ""
    action: str = "internal"  # internal 或 RESERVED_ACTIONS 之一
    status: str = "open"
    audit: list = field(default_factory=list)


class ErpWorkOrders:
    """骨架接口面：UI 只调这些接口，不改核心。"""

    def __init__(self, tier=DEFAULT_TIER):
        if tier not in TIERS:
            raise GateError(f"未知档位 {tier}")
        self.tier = tier
        self.orders = {}

    # --- 档位（掌舵人一句话可推翻：配置切换，不改代码） ---
    def set_tier(self, actor_role, tier):
        if actor_role != "admin":
            raise GateError("档位切换归管理员（掌舵人令）")
        if tier not in TIERS:
            raise GateError(f"未知档位 {tier}")
        self.tier = tier
        return self.tier

    # --- 功能 ---
    def create(self, creator_id, creator_role, title, action="internal"):
        if creator_role not in ROLES:
            raise GateError(f"未知角色 {creator_role}")
        if not title:
            raise GateError("工单须有标题")
        oid = f"wo-{len(self.orders) + 1}"
        wo = WorkOrder(oid, title, creator_id, action=action)
        wo.audit.append(("create", creator_id, action))
        self.orders[oid] = wo
        return oid

    def assign(self, oid, actor_role, assignee_id):
        if actor_role not in ("approver", "admin"):
            raise GateError("派单归审批人/管理员")
        wo = self.orders[oid]
        if wo.status != "open":
            raise GateError(f"状态 {wo.status} 不可派单")
        wo.assignee_id = assignee_id
        wo.status = "in_progress"
        wo.audit.append(("assign", assignee_id))
        # 半自动/全自动：内部动作派单即自动推进到待验收；
        # 手动档停在 in_progress 等人推进。保留域动作永不自动推进。
        if self.tier in ("semi_auto", "full_auto") and wo.action not in RESERVED_ACTIONS:
            wo.status = "awaiting_approval"
            wo.audit.append(("auto_advance", self.tier))
        return wo.status

    def advance(self, oid, actor_id):
        """手动推进：只有承办人本人，in_progress -> awaiting_approval。"""
        wo = self.orders[oid]
        if actor_id != wo.assignee_id:
            raise GateError("只有承办人可推进工单")
        if wo.status != "in_progress":
            raise GateError(f"状态 {wo.status} 不可推进")
        wo.status = "awaiting_approval"
        wo.audit.append(("advance", actor_id))
        return wo.status

    def approve(self, oid, actor_id, actor_role):
        wo = self.orders[oid]
        if wo.status != "awaiting_approval":
            raise GateError(f"状态 {wo.status} 不可批准")
        # 保留域：必须人批且批准人不能是创建人（防自批自过）
        if wo.action in RESERVED_ACTIONS and actor_id == wo.creator_id:
            raise GateError("保留域动作不可自批")
        if actor_role not in ("approver", "admin"):
            # 全自动档仅内部动作可免人批自动销账；保留域永不免
            if self.tier == "full_auto" and wo.action not in RESERVED_ACTIONS:
                wo.status = "done"
                wo.audit.append(("auto_approve", self.tier))
                return wo.status
            raise GateError("批准归审批人/管理员")
        wo.status = "done"
        wo.audit.append(("approve", actor_id))
        return wo.status

    def reject(self, oid, actor_id, actor_role, reason):
        if actor_role not in ("approver", "admin"):
            raise GateError("驳回归审批人/管理员")
        if not reason:
            raise GateError("驳回须写明理由（留痕）")
        wo = self.orders[oid]
        if wo.status not in ("in_progress", "awaiting_approval"):
            raise GateError(f"状态 {wo.status} 不可驳回")
        wo.status = "rejected"
        wo.audit.append(("reject", actor_id, reason))
        return wo.status

    def audit_log(self, oid):
        return list(self.orders[oid].audit)
