"""吸收第六七波 供应线判决采集 + 施工纪律成本生存 样机 (2026-12-20 batch22 wave67).

源: batch19/absorption-build-order.md
第六波 7件: F-014+F-037+F-050+F-080 供应线台账, F-043 天气采集源候选,
  F-081+F-108 决策模型盲测比选.
第七波 7件: F-010 沙箱施工纪律, F-038 多智能体并行仿真, F-039 单查询成本口径,
  F-054 长任务断点续跑, F-058 客服护栏追踪测成本, F-089 代码库即记忆自跑验证,
  F-093 Token计费单位对照.
口径: 供应线不单点依赖; 入源前三源三角+D1预算闸; 决策模型盲测不过不入判定面,
官方数字只带标签登记不作分数; 收费金额团队定案, 本样机只计量不报价.
未部署, 未接生产总线, 判定标题未逐条外核官方源/许可 (见 README 待补).
"""
import hashlib, json
from dataclasses import dataclass, field

# ---------- 第六波 ----------
@dataclass
class SupplyLedger:  # F-014/037/050/080
    entries: dict = field(default_factory=dict)  # name -> dict
    def register(self, name, kind, capability, supplier, official_claim=""):
        if kind not in ("model", "dataset", "eval_asset"):
            raise ValueError("kind must be model/dataset/eval_asset")
        if name in self.entries:
            raise ValueError("duplicate entry")
        # 官方数字只登记带标签, 不作采纳依据
        self.entries[name] = {"kind": kind, "capability": capability,
            "supplier": supplier, "official_claim_labelled": official_claim,
            "adopted": False}
        return name
    def single_point_risks(self):
        """同一能力只有一个供应商 = 单点依赖风险清单."""
        caps = {}
        for e in self.entries.values():
            if e["kind"] == "model":
                caps.setdefault(e["capability"], set()).add(e["supplier"])
        return sorted(c for c, s in caps.items() if len(s) < 2)
    def adopt_model(self, name):
        e = self.entries[name]
        if e["kind"] != "model":
            raise ValueError("only model adoptable")
        # 评估资产沉淀优先: 无 eval_asset 同能力登记不得采纳
        if not any(x["kind"] == "eval_asset" and x["capability"] == e["capability"]
                   for x in self.entries.values()):
            raise ValueError("eval asset required before adoption")
        if e["capability"] in self.single_point_risks():
            raise ValueError("single-point supplier: register a second line first")
        e["adopted"] = True
        return True

def weather_source_gate(sources, d1_write_estimate, d1_write_budget):  # F-043
    """入源前: 三源三角(>=3独立源) + D1预算闸. 返回 (过, 理由)."""
    if len(set(sources)) < 3:
        return False, "triangulation needs >=3 independent sources"
    if d1_write_estimate > d1_write_budget:
        return False, "D1 write budget exceeded"
    return True, "pass"

@dataclass
class DecisionBlindCompare:  # F-081+F-108
    candidates: tuple = ()
    scores: dict = field(default_factory=dict)  # blind label -> [scores]
    def run_blind(self, labelled_scores):
        """labelled_scores: {候选名: [盲测分]} 候选名在评分时以哈希盲标呈现,
        官方口径数字不入参, 只认盲测实分."""
        if len(labelled_scores) < 2:
            raise ValueError("blind compare needs >=2 candidates")
        self.candidates = tuple(labelled_scores)
        self.scores = {hashlib.sha256(k.encode()).hexdigest()[:8]: (k, list(v))
                       for k, v in labelled_scores.items()}
        return sorted(self.scores)  # 只回盲标
    def verdict(self, pass_threshold):
        """只入选一个: 最高均分且过阈值; 不过阈值谁都不入判定面."""
        ranked = sorted(((sum(v[1])/len(v[1]), v[0]) for v in self.scores.values()),
                        reverse=True)
        best_score, best = ranked[0]
        if best_score < pass_threshold:
            return {"adopted": None, "reason": "below threshold, register only",
                    "ranked": ranked}
        return {"adopted": best, "score": best_score, "ranked": ranked,
                "losers_registered": [n for _, n in ranked[1:]]}

# ---------- 第七波 ----------
@dataclass
class SandboxDiscipline:  # F-010
    runs: list = field(default_factory=list)
    def record(self, task, pinned_version, json_stream_ok, in_sandbox):
        if not pinned_version:
            raise ValueError("version must be pinned")
        if not in_sandbox:
            raise ValueError("construction must run in sandbox")
        row = {"task": task, "pinned": pinned_version,
               "headless_json_ok": bool(json_stream_ok)}
        self.runs.append(row)
        return row

def parallel_sim(lines):  # F-038 五线并行仿真: 查依赖与同文件冲突
    """lines: [{name, files:[...], depends_on:[...]}] 返回冲突清单, 空=可并行."""
    problems, seen = [], {}
    names = {l["name"] for l in lines}
    for l in lines:
        for d in l.get("depends_on", []):
            if d in names:
                problems.append(f"{l['name']} depends on {d}: not independent")
        for f in l.get("files", []):
            if f in seen:
                problems.append(f"file {f} shared by {seen[f]} and {l['name']}")
            seen[f] = l["name"]
    return problems

def query_cost(total_cost, queries):  # F-039 单查询成本口径
    if queries <= 0:
        raise ValueError("queries must be >0")
    return total_cost / queries

@dataclass
class Checkpoint:  # F-054 长任务断点续跑, 幂等
    state: dict = field(default_factory=dict)
    done: set = field(default_factory=set)
    def save(self, step, payload):
        self.state[step] = payload
        self.done.add(step)
    def resume_plan(self, all_steps):
        return [s for s in all_steps if s not in self.done]
    def replay(self, step):
        """已完成步重放直接回存档, 不重复执行."""
        return self.state.get(step)

@dataclass
class GuardrailCost:  # F-058 客服护栏追踪测成本
    events: list = field(default_factory=list)
    def log(self, ticket, guardrail, cost):
        if cost < 0:
            raise ValueError("cost >=0")
        self.events.append({"ticket": ticket, "guardrail": guardrail, "cost": cost})
    def cost_per_ticket(self):
        tickets = {e["ticket"] for e in self.events}
        if not tickets:
            return None
        return sum(e["cost"] for e in self.events) / len(tickets)
    def guardrail_hits(self):
        hits = {}
        for e in self.events:
            hits[e["guardrail"]] = hits.get(e["guardrail"], 0) + 1
        return hits

@dataclass
class SelfVerify:  # F-089 代码库即记忆自跑验证
    records: list = field(default_factory=list)
    def record(self, repo_ref, command, exit_code, artifact):
        row = {"repo_ref": repo_ref, "command": command,
               "passed": exit_code == 0, "artifact": artifact}
        if row["passed"] and not artifact:
            raise ValueError("pass needs artifact evidence")
        self.records.append(row)
        return row
    def all_passed(self):
        return bool(self.records) and all(r["passed"] for r in self.records)

def token_billing_reconcile(metered_tokens, billed_tokens, tolerance=0.001):  # F-093
    """统一计费单位=token; 计量与账单差超容差标记, 不静默."""
    if metered_tokens <= 0:
        raise ValueError("metered >0")
    diff_ratio = abs(billed_tokens - metered_tokens) / metered_tokens
    return {"unit": "token", "diff_ratio": diff_ratio,
            "ok": diff_ratio <= tolerance}
