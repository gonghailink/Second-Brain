"""审计落账本样机测试 (batch27 第2线). python3 test_audit_ledger.py"""
import json
import os
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from audit_ledger import AuditLedger, AuditError

passed = failed = 0


def check(name, cond):
    global passed, failed
    if cond:
        passed += 1
        print(f"  ok {name}")
    else:
        failed += 1
        print(f"  FAIL {name}")


def raises(fn):
    try:
        fn()
        return False
    except AuditError:
        return True


tmp = tempfile.mkdtemp()
path = os.path.join(tmp, "audit.jsonl")
led = AuditLedger(path)

# 1 正常落账 + 哈希链
r1 = led.append("e1", "admin", "admin", "switch.set", "matrix_social",
                "ok", summary="平台开矩阵社交", meta={"key_fingerprint": "fp123"}, ts=1000)
r2 = led.append("e2", "ai-svc", "ai", "service.triage", "ticket-9",
                "pending", summary="客服分诊", ts=1001)
check("落账 seq/链", r1["seq"] == 1 and r2["seq"] == 2 and r2["prev_hash"] == r1["hash"])
check("verify 过", led.verify()[0])

# 2 summary 原文不落账, 只存哈希
raw = open(path, encoding="utf-8").read()
check("summary 原文不落账", "平台开矩阵社交" not in raw and r1["summary_hash"])

# 3 幂等: 同 id 同内容不重复; 异内容冲突
r1b = led.append("e1", "admin", "admin", "switch.set", "matrix_social",
                 "ok", summary="平台开矩阵社交", meta={"key_fingerprint": "fp123"}, ts=2000)
check("幂等回既有", r1b["seq"] == 1 and len(led.records) == 2)
check("同 id 异内容拒绝", raises(lambda: led.append(
    "e1", "admin", "admin", "switch.set", "other", "ok", ts=2001)))

# 4 human_final 闸
check("AI 终裁拒绝", raises(lambda: led.append(
    "e3", "ai-svc", "ai", "refund.human_final", "order-1", "ok", ts=1002)))
r3 = led.append("e3", "boss", "human", "refund.human_final", "order-1", "ok", ts=1003)
check("human 终裁落账", r3["seq"] == 3)

# 5 secret 拒绝 (键与值), 指纹引用放行
check("secret 键拒绝", raises(lambda: led.append(
    "e4", "u1", "user", "key.register", "byo", "ok", meta={"api_key": "x"}, ts=1004)))
check("secret 值拒绝", raises(lambda: led.append(
    "e4", "u1", "user", "key.register", "byo", "ok",
    meta={"note": "sk-abcdefgh12345678"}, ts=1004)))
check("指纹引用放行", led.append(
    "e4", "u1", "user", "key.register", "byo", "ok",
    meta={"key_fingerprint": "fp9"}, ts=1004)["seq"] == 4)

# 6 枚举/必填校验
check("actor_type 非枚举拒绝", raises(lambda: led.append(
    "e5", "x", "robot", "a.b", "t", "ok", ts=1005)))
check("outcome 非枚举拒绝", raises(lambda: led.append(
    "e5", "x", "user", "a.b", "t", "maybe", ts=1005)))

# 7 查询过滤
check("query actor", len(led.query(actor="admin")) == 1)
check("query 时间窗", len(led.query(since_ts=1001, until_ts=1003)) == 2)
check("query outcome", len(led.query(outcome="pending")) == 1)

# 8 checkpoint 对账 + 截尾检出
cp = led.checkpoint()
check("checkpoint 对平", led.verify_checkpoint(cp)[0])
popped = led.records.pop()
check("截尾检出", not led.verify_checkpoint(cp)[0])
led.records.append(popped)

# 9 重开恢复 + 篡改检出
led2 = AuditLedger(path)
check("重开恢复", len(led2.records) == 4 and led2.verify()[0])
lines = open(path, encoding="utf-8").read().splitlines()
tampered = json.loads(lines[0])
tampered["outcome"] = "deny"
lines[0] = json.dumps(tampered, ensure_ascii=False, sort_keys=True)
bad = os.path.join(tmp, "bad.jsonl")
open(bad, "w", encoding="utf-8").write("\n".join(lines) + "\n")
check("篡改重开拒绝", raises(lambda: AuditLedger(bad)))

# 10 空账本 checkpoint
empty = AuditLedger(os.path.join(tmp, "empty.jsonl"))
check("空账本", empty.verify()[0] and empty.checkpoint()["seq"] == 0
      and empty.verify_checkpoint(empty.checkpoint())[0])

print(f"\n{passed} passed, {failed} failed")
sys.exit(1 if failed else 0)
