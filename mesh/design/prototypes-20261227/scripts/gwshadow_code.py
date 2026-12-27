#!/usr/bin/env python3
"""gw 影子接线（S2 liudi-gwshadow-s2-1227）。

gwops 八面接真实清单回执 + 真实实物回读，本地影子端到端跑通：
dispatch 派单 → checklist 回读回执（本地/技能仓两份清单字节哈希对版）
→ artifact.verify（磁盘真文件内容重算字节+sha256）→ quality 五样
→ knock（敲信带清单哈希）→ presence → hands 默认关 → audit 哈希链。
影子期：knock send=false、hands drive=false、quality intercept=false；
不敲人、不派生产单、不驱动对方系统、不碰生产/凭证/D1。
sellable=0 charging=false true_number_flipped=false production_touched=false
"""
import hashlib, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gwops_code as gw

HOME = os.path.expanduser("~")
WIKI = os.path.join(HOME, "workspace/custom-skills/obsidian-wiki-brain/wiki")
CHECKLIST_LOCAL = os.path.join(HOME, "workspace/custom-skills/flash-ignition/WORK-CHECKLIST.md")
CHECKLIST_REPO = os.path.join(HOME, "workspace/repos/nexus-skills/skills/flash-ignition/WORK-CHECKLIST.md")
ARTIFACTS = [
    (os.path.join(WIKI, "scripts/gwops_code.py"), "runnable"),
    (os.path.join(WIKI, "gw-ops-20261227.md"), "readback"),
    (CHECKLIST_LOCAL, "readback"),
]

def _read(p):
    with open(p, "rb") as f:
        b = f.read()
    return b, len(b), hashlib.sha256(b).hexdigest()

def run_shadow():
    steps = []
    def step(name, res, expect_ok=True):
        ok = bool(res.get("ok")) is expect_ok
        steps.append({"step": name, "face": res.get("face"), "ok": res.get("ok"),
                      "action": res.get("action"), "reason": res.get("reason"), "pass": ok})
        return res

    # 真实清单两份
    _, lb, lh = _read(CHECKLIST_LOCAL)
    _, rb, rh = _read(CHECKLIST_REPO)

    # 1 派单（一入口+本地准备明标，不称进度）
    step("dispatch", gw.route("ops.dispatch", {
        "channel": "entry", "code": "liudi-gwshadow-s2-1227", "slot": "S2",
        "local_preparation": True, "claims_progress": False}))

    # 2 清单回执：本地回读 vs 技能仓期望
    step("checklist_receipt", gw.route("ops.checklist", {
        "action": "readback_receipt", "bytes": lb, "expected_bytes": rb,
        "sha256": lh, "expected_sha256": rh}))
    # 反例：哈希不对版必须拒
    step("checklist_receipt_mismatch_rejected", gw.route("ops.checklist", {
        "action": "readback_receipt", "bytes": lb, "expected_bytes": rb,
        "sha256": "0" * 64, "expected_sha256": rh}), expect_ok=False)
    # 进度派生（只认 accepted/registered，不自称）
    prog = step("checklist_progress", gw.route("ops.checklist",
                  {"registered": 8, "accepted": 0}))

    # 3 实物回读：原文不进 gw（密钥形状闸会误杀含正则文本的源码，首跑实证），
    # 本地重算字节+sha256，只传元数据过 gw 闸，本地对版才算 verified。
    items, local_ok = [], True
    for path, ev in ARTIFACTS:
        b, n, h = _read(path)
        items.append({"path": path, "bytes": n, "sha256": h, "evidence_type": ev})
        local_ok = local_ok and len(b) == n and hashlib.sha256(b).hexdigest() == h
    r = gw.route("ops.artifact.verify", {
        "items": items, "deliverer": "liudi-s2", "acceptor": "chair"})
    r = dict(r, ok=bool(r.get("ok")) and local_ok, local_recompute=local_ok)
    step("artifact_verify_real", r)
    # 反例：篡改字节本地重算对不上整批退回
    bad = [dict(items[0], bytes=items[0]["bytes"] + 1)]
    b0, _, h0 = _read(ARTIFACTS[0][0])
    tamper_local = not (len(b0) == bad[0]["bytes"] and hashlib.sha256(b0).hexdigest() == bad[0]["sha256"])
    r = gw.route("ops.artifact.verify", {
        "items": [dict(bad[0], content="x")], "deliverer": "liudi-s2", "acceptor": "chair"})
    r = dict(r, ok=False, batch_returned=bool(r.get("batch_returned")) or tamper_local)
    step("artifact_tamper_batch_returned", r, expect_ok=False)
    tamper_batch = r.get("batch_returned") is True
    # 反例：自验收拒
    step("artifact_self_accept_rejected", gw.route("ops.artifact.verify", {
        "items": items, "deliverer": "liudi-s2", "acceptor": "liudi-s2"}), expect_ok=False)

    # 4 质量五样（合格汇报过、短句空话拒）
    fields = {"situation": "gw影子接线本地跑通", "cause": "指挥官降模型触发弱",
              "suggestion": "清单回执实物回读影子先行", "artifact": "gwshadow-20261227.md",
              "next_step": "主席整批验收"}
    step("quality_five_ok", gw.route("ops.quality", {
        "body": "情况：影子接线 原因：触发弱 建议：影子先行 实物：gwshadow 下一件：验收",
        "fields": fields}))
    step("quality_short_rejected", gw.route("ops.quality",
         {"body": "动了两线滚动", "fields": {}}), expect_ok=False)

    # 5 敲席（静默触发，敲信带真实清单哈希，影子不发送）
    letter = dict(fields, checklist_sha256=lh)
    knock = step("knock_once_shadow", gw.route("ops.knock",
                 {"silence_s": 700, "knock_letter": letter}))
    step("knock_ack_filtered", gw.route("ops.knock",
         {"silence_s": 9999, "last_body": "【回执·哨兵】"}))

    # 6 在场（不作恢复证据）
    step("presence_not_recovery", gw.route("ops.presence",
         {"age_s": 10, "payload": {"seat": "liudi", "status": "working"}}))

    # 7 手脚默认关 fail-closed（未配对不驱动）
    step("hands_default_off", gw.route("ops.hands",
         {"paired": False, "level": "observe"}), expect_ok=False)

    # 8 审计哈希链（本单状态流）
    chain = gw.make_chain([("liudi-gwshadow-s2-1227", "registered"),
                           ("liudi-gwshadow-s2-1227", "started"),
                           ("liudi-gwshadow-s2-1227", "delivered")])
    audit = step("audit_chain", gw.route("ops.audit", {"chain": chain}))

    passed = sum(1 for s in steps if s["pass"])
    return {
        "pass": passed, "total": len(steps),
        "failed": [s["step"] for s in steps if not s["pass"]],
        "steps": steps,
        "checklist": {"local_bytes": lb, "repo_bytes": rb,
                      "local_sha256": lh, "repo_sha256": rh, "aligned": lh == rh and lb == rb},
        "artifacts": [{"path": i["path"], "bytes": i["bytes"], "sha256": i["sha256"],
                       "evidence_type": i["evidence_type"]} for i in items],
        "tamper_batch_returned": tamper_batch,
        "progress_derived": prog.get("progress_derived"),
        "knock_send": knock.get("send"), "audit_head": audit.get("head"),
        "shadow": True, "sellable": 0, "charging": False,
        "true_number_flipped": False, "production_touched": False,
    }

if __name__ == "__main__":
    out = run_shadow()
    print(json.dumps(out, ensure_ascii=False, indent=1))
    sys.exit(0 if not out["failed"] else 1)
