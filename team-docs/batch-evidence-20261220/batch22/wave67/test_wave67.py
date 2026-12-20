import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from wave67 import *

def expect_err(fn):
    try:
        fn(); return False
    except (ValueError, KeyError):
        return True

# 第六波 供应线台账
led = SupplyLedger()
led.register("m1", "model", "rerank", "supplierA", official_claim="官方口径:快")
led.register("d1", "dataset", "weather", "open-data")
assert led.single_point_risks() == ["rerank"]                      # 1 单点检出
assert expect_err(lambda: led.adopt_model("m1"))                   # 2 无评估资产拒采纳
led.register("ev1", "eval_asset", "rerank", "team")
assert expect_err(lambda: led.adopt_model("m1"))                   # 3 单点仍拒
led.register("m2", "model", "rerank", "supplierB")
assert led.single_point_risks() == [] and led.adopt_model("m1")   # 4 双线+评估资产过
assert expect_err(lambda: led.register("m1", "model", "x", "y"))   # 5 重复拒
# F-043 天气源闸
assert weather_source_gate(["a", "b"], 10, 100)[0] is False        # 6 三源不足拒
assert weather_source_gate(["a", "b", "c"], 200, 100)[0] is False  # 7 D1预算超拒
assert weather_source_gate(["a", "b", "c"], 50, 100)[0] is True    # 8 双闸过
# F-081/108 盲测比选
cmp = DecisionBlindCompare()
labels = cmp.run_blind({"candA": [0.9, 0.8], "candB": [0.7, 0.7]})
assert all(len(x) == 8 for x in labels)                           # 9 只回盲标
v = cmp.verdict(0.75)
assert v["adopted"] == "candA" and v["losers_registered"] == ["candB"]  # 10 只入选一
cmp2 = DecisionBlindCompare(); cmp2.run_blind({"a": [0.5], "b": [0.4]})
assert cmp2.verdict(0.75)["adopted"] is None                       # 11 不过阈值不入判定面
# 第七波
sb = SandboxDiscipline()
assert expect_err(lambda: sb.record("t", "", True, True))          # 12 未钉版本拒
assert expect_err(lambda: sb.record("t", "v1", True, False))       # 13 非沙箱拒
assert sb.record("t", "v1.2.3", True, True)["headless_json_ok"]    # 14 沙箱记录过
assert parallel_sim([{"name": "a", "files": ["x"]},
                     {"name": "b", "files": ["y"]}]) == []         # 15 独立可并行
assert parallel_sim([{"name": "a", "files": ["x"]},
                     {"name": "b", "files": ["x"]}])               # 16 同文件冲突检出
assert parallel_sim([{"name": "a", "files": [], "depends_on": ["b"]},
                     {"name": "b", "files": []}])                  # 17 依赖检出
assert query_cost(100, 40) == 2.5                                  # 18 单查询成本
ck = Checkpoint(); ck.save("s1", {"n": 1})
assert ck.resume_plan(["s1", "s2", "s3"]) == ["s2", "s3"]          # 19 断点续跑计划
assert ck.replay("s1") == {"n": 1}                                 # 20 重放幂等回存档
gc = GuardrailCost(); gc.log("t1", "money-human", 3); gc.log("t2", "money-human", 1)
assert gc.cost_per_ticket() == 2.0 and gc.guardrail_hits() == {"money-human": 2}  # 21
sv = SelfVerify()
assert expect_err(lambda: sv.record("r", "pytest", 0, ""))         # 22 过无实物拒
sv.record("r", "pytest", 0, "out.txt"); assert sv.all_passed()     # 23 自跑验证过
assert token_billing_reconcile(100000, 100050)["ok"]               # 24 计费容差内
assert not token_billing_reconcile(100000, 110000)["ok"]           # 25 计费差超容差标记
print("wave67 tests: 25/25 passed")
