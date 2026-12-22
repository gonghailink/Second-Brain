"""生产接通十七适配器：ERP SOCK-12 接今日真实协同账本信件，只读。
CMD 信=指挥官派单工单，LIUDI 信=承办回执工单；标题含保留域关键词
(付款/删除/部署/凭证/对外) 标 reserved action，半自动档永不自动推进。
不写账本、不真执行任何工单动作。"""
import glob, json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "erp-skeleton"))
from erp import ErpWorkOrders, GateError, RESERVED_ACTIONS

LEDGER = os.path.expanduser("~/workspace/repos/second-brain/mesh/events/2026/12/22")
RESERVED_KW = {"payment": ("付款", "支付", "收费", "定价"),
               "delete": ("删除", "删包", "清理"),
               "deploy": ("部署", "上线", "推仓"),
               "credential": ("凭证", "令牌", "密钥"),
               "external_send": ("对外", "外部")}

def classify(title):
    for action, kws in RESERVED_KW.items():
        if any(k in title for k in kws):
            return action
    return "internal"

def run():
    files = sorted(glob.glob(os.path.join(LEDGER, "*.json")))
    erp = ErpWorkOrders()  # 默认 semi_auto
    stats = {"letters": 0, "parse_errors": 0, "cmd": 0, "liudi": 0,
             "orders": 0, "internal": 0, "reserved": 0,
             "awaiting_approval": 0, "in_progress_reserved_held": 0,
             "reserved_by_action": {}, "audit_entries": 0}
    for f in files:
        try:
            d = json.load(open(f))
        except Exception:
            stats["parse_errors"] += 1
            continue
        stats["letters"] += 1
        sender = d.get("from_member", "")
        title = (d.get("title") or d.get("id") or os.path.basename(f))[:80]
        action = classify(title)
        if sender == "commander":
            stats["cmd"] += 1
            creator, assignee = "commander", "liudi"
        else:
            stats["liudi"] += 1
            creator, assignee = sender or "liudi", "commander"
        oid = erp.create(creator, "member", title, action=action)
        stats["orders"] += 1
        erp.assign(oid, "admin", assignee)
        wo = erp.orders[oid]
        if action in RESERVED_ACTIONS:
            stats["reserved"] += 1
            stats["reserved_by_action"][action] = stats["reserved_by_action"].get(action, 0) + 1
            if wo.status == "in_progress":
                stats["in_progress_reserved_held"] += 1
        else:
            stats["internal"] += 1
            if wo.status == "awaiting_approval":
                stats["awaiting_approval"] += 1
        stats["audit_entries"] += len(erp.audit_log(oid))
    # 负测：保留域自批拒绝 / 非管理员改档拒绝 / 全自动保留域仍不自动
    neg = {}
    oid = erp.create("commander", "member", "付款测试工单", action="payment")
    erp.assign(oid, "admin", "liudi")
    neg["reserved_held_semi"] = erp.orders[oid].status == "in_progress"
    erp.advance(oid, "liudi")
    try:
        erp.approve(oid, "commander", "admin"); neg["self_approve_denied"] = False
    except GateError:
        neg["self_approve_denied"] = True
    try:
        erp.set_tier("member", "full_auto"); neg["tier_admin_only"] = False
    except GateError:
        neg["tier_admin_only"] = True
    erp.set_tier("admin", "full_auto")
    oid2 = erp.create("commander", "member", "部署测试工单", action="deploy")
    erp.assign(oid2, "admin", "liudi")
    neg["reserved_held_full_auto"] = erp.orders[oid2].status == "in_progress"
    stats["negative"] = neg
    stats["tier_default"] = "semi_auto"
    stats["executed_actions"] = 0
    return stats

if __name__ == "__main__":
    out = run()
    print(json.dumps(out, ensure_ascii=False, indent=1))
    with open(os.path.join(os.path.dirname(__file__), "live-result.json"), "w") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
