import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from collab_chat import CollabChat, GateError, REALTIME_TIER

passed = 0
def ok(cond, name):
    global passed
    assert cond, name
    passed += 1
    print("PASS", name)
def blocked(fn, name):
    try:
        fn()
    except GateError:
        ok(True, name); return
    raise AssertionError(name + " 应被拦截")

c = CollabChat()
cid = c.create_channel("u1", "member", "协同办公")
ok(cid == "ch-1", "建频道")
blocked(lambda: c.create_channel("ai1", "third_party_ai", "x"), "第三方AI不可建频道")
blocked(lambda: c.post(cid, "u2", "member", "hi"), "非成员不可发言")
c.join(cid, "u2", "member")
s1 = c.post(cid, "u1", "member", "开工了", switch_word="开工", idempotency_key="k1")
ok(s1 == 1, "开关词发言")
ok(c.post(cid, "u1", "member", "开工了", switch_word="开工", idempotency_key="k1") == 1, "幂等不重记")
blocked(lambda: c.post(cid, "u1", "member", "x", switch_word="乱词"), "未知开关词拦截")
c.join(cid, "ai1", "third_party_ai")
blocked(lambda: c.post(cid, "ai1", "third_party_ai", "我是AI"), "第三方AI无身份标拦截")
ok(c.post(cid, "ai1", "third_party_ai", "[第三方AI] 建议") == 2, "第三方AI带标发言")
blocked(lambda: c.poll(cid, "outsider"), "非成员不可读")
msgs, cursor, tier = c.poll(cid, "u2", since_seq=0)
ok(len(msgs) == 2 and cursor == 2, "轮询增量+游标")
ok(tier == "poll_2min" and REALTIME_TIER == "poll_2min", "明标2分钟轮询非真实时")
msgs2, cursor2, _ = c.poll(cid, "u2", since_seq=cursor)
ok(msgs2 == [] and cursor2 == 2, "无增量游标不动")
ok(c.status_light(cid, now=1000) == "red", "无心跳红灯")
c.heartbeat(cid, "u1", now=1000)
ok(c.status_light(cid, now=1100) == "green", "新鲜心跳绿灯")
ok(c.status_light(cid, now=2000) == "yellow", "心跳过期黄灯")
flushed, pending = c.flush_batch(max_rows=1)
ok((flushed, pending) == (1, 1), "批量落账封顶余量留待")
ok(c.flush_batch() == (1, 0), "批量落账清空")
c.leave(cid, "u2")
blocked(lambda: c.post(cid, "u2", "member", "hi"), "退出后不可发言")
ok(len(c.audit_log(cid)) >= 6, "审计留痕")
print(f"{passed}/{passed} pass")
