"""吸收第四波 语义语音驾驶舱样机 (batch22 wave4-semantic, 2026-12-20)

融合落点 (batch19 施工序第四波 11 件):
F-003 引用核验 / F-071 分解查询只 grounding / F-127 自动本体+专家认证+目录卡
F-036 云端+本机双层编排 / F-045 转录说话人分离+自定义术语
F-096+F-113 全双工语音 / F-076 语音活动管理器 / F-075 驾驶舱晨包主动面
F-085 行业去标识聚合 (batch13 已备样机, 本线只做方法面最小群抑制对账)
F-115 驾驶舱组件原语 (白名单编译, 拒脚本)

诚实边界: 语义真语料未到 (batch10 九类官方源采集未执行), 本样机只验形态;
官方数字 (幻觉率/本 体+10分等) 不引用为定论; 未部署未接生产总线。
"""
import hashlib
import json
import re
from collections import Counter, defaultdict


# ---------- F-003 引用核验 + F-071 分解查询只 grounding ----------
def _tokens(text):
    return set(re.findall(r"[a-z0-9]+|[\u4e00-\u9fff]", text.lower()))


def check_citation(claim, sources):
    """sources: {id: text}. 引用须真实存在且与论断有词面支撑; 无源=待补不编。"""
    if not sources:
        return {"verdict": "待补", "reason": "no_source"}
    ct = _tokens(claim)
    best, best_overlap = None, 0.0
    for sid, text in sources.items():
        st = _tokens(text)
        overlap = len(ct & st) / max(len(ct), 1)
        if overlap > best_overlap:
            best, best_overlap = sid, overlap
    if best_overlap >= 0.5:
        return {"verdict": "过", "source": best, "overlap": round(best_overlap, 3)}
    return {"verdict": "不过", "source": best, "overlap": round(best_overlap, 3)}


def decompose_query(query):
    parts = [p.strip() for p in re.split(r"[;；。]| and | 与 |、", query) if p.strip()]
    return parts or [query.strip()]


class GroundingQueue:
    """F-071 断线后台续跑: 子查询入队, 恢复后逐个 grounding, 无源标待补。"""

    def __init__(self):
        self.pending = []
        self.done = []

    def submit(self, query):
        subs = decompose_query(query)
        self.pending.extend(subs)
        return subs

    def run(self, sources):
        while self.pending:
            sub = self.pending.pop(0)
            r = check_citation(sub, sources)
            self.done.append({"subquery": sub, **r})
        return self.done


# ---------- F-127 自动本体 + 专家认证 + 目录卡 ----------
class Ontology:
    def __init__(self):
        self.terms = Counter()
        self.edges = Counter()
        self.certified = False

    def learn(self, docs):
        for doc in docs:
            toks = sorted(_tokens(doc))
            self.terms.update(toks)
            for i, a in enumerate(toks):
                for b in toks[i + 1:]:
                    self.edges[(a, b)] += 1
        self.certified = False  # 新学后须专家再认证
        return self

    def certify(self, expert):
        if not expert:
            raise ValueError("expert required")
        self.certified = True
        return True

    def catalogue_card(self):
        if not self.certified:
            return {"verdict": "待补", "reason": "not_certified"}
        top = [t for t, _ in self.terms.most_common(20)]
        card = {"terms": top, "edges": len(self.edges), "certified": True}
        card["hash"] = hashlib.sha256(
            json.dumps(card, ensure_ascii=False, sort_keys=True).encode()
        ).hexdigest()[:16]
        return card

    def export(self):
        return json.dumps({"terms": dict(self.terms),
                           "edges": [[a, b, n] for (a, b), n in self.edges.items()]},
                          ensure_ascii=False)

    @classmethod
    def import_(cls, payload):
        data = json.loads(payload)
        o = cls()
        o.terms = Counter(data["terms"])
        o.edges = Counter({(a, b): n for a, b, n in data["edges"]})
        return o


# ---------- F-036 云端+本机双层编排 ----------
def route_task(task):
    """私密/小任务走本机, 大推理走云端; 私密永不上云。"""
    if task.get("sensitive"):
        return "local"
    if task.get("size", 0) > 8000 or task.get("needs_cloud_model"):
        return "cloud"
    return "local"


# ---------- F-045 转录说话人分离 + 自定义术语 ----------
def transcribe(segments, glossary=None):
    glossary = glossary or {}
    out = []
    for seg in segments:
        text = seg["text"]
        for wrong, right in glossary.items():
            text = text.replace(wrong, right)
        if out and out[-1]["speaker"] == seg["speaker"]:
            out[-1]["text"] += text
            out[-1]["end"] = seg["end"]
        else:
            out.append({"speaker": seg["speaker"], "start": seg["start"],
                        "end": seg["end"], "text": text})
    return out


# ---------- F-096+F-113 全双工 + F-076 活动管理器 ----------
class VoiceSession:
    """同时听说; 用户插话 barge-in 打断播报; 工具调用有叙述事件。"""

    def __init__(self):
        self.listening = True
        self.speaking = False
        self.events = []

    def speak(self, text):
        self.speaking = True
        self.events.append(("speak", text))

    def barge_in(self, text):
        if self.speaking:
            self.events.append(("interrupted", None))
            self.speaking = False
        self.events.append(("heard", text))
        return text

    def narrate_tool(self, name):
        self.events.append(("tool", name))


class ActivityManager:
    """并行多请求; 挂断后继续跑并通知; 逐步进度可见。"""

    def __init__(self):
        self.activities = {}
        self.notifications = []
        self._seq = 0

    def start(self, label, steps):
        self._seq += 1
        aid = f"act-{self._seq}"
        self.activities[aid] = {"label": label, "steps": list(steps),
                                "done": 0, "hung_up": False, "finished": False}
        return aid

    def advance(self, aid):
        a = self.activities[aid]
        if a["done"] < len(a["steps"]):
            a["done"] += 1
        if a["done"] == len(a["steps"]) and not a["finished"]:
            a["finished"] = True
            if a["hung_up"]:
                self.notifications.append(aid)
        return a["done"], len(a["steps"])

    def hangup(self, aid):
        self.activities[aid]["hung_up"] = True  # 继续跑, 不取消


# ---------- F-075 驾驶舱晨包 ----------
def morning_rundown(items, privacy_off=()):
    """items: {title, priority, conflict, source}; 隐私关掉的源不进晨包。"""
    visible = [i for i in items if i["source"] not in set(privacy_off)]
    return {
        "priorities": sorted([i["title"] for i in visible if i["priority"] >= 8]),
        "conflicts": [i["title"] for i in visible if i.get("conflict")],
        "inbox": len(visible),
        "hidden_by_privacy": len(items) - len(visible),
    }


# ---------- F-085 行业去标识聚合 (方法面对账, 本体在 batch13) ----------
def aggregate_deidentified(records, min_cohort=50):
    groups = defaultdict(list)
    for r in records:
        groups[r["category"]].append(r["value"])
    out = {}
    for cat, vals in groups.items():
        if len(vals) < min_cohort:
            out[cat] = {"verdict": "抑制", "n": len(vals)}
        else:
            out[cat] = {"verdict": "发布", "n": len(vals),
                        "mean": round(sum(vals) / len(vals), 4)}
    return out


# ---------- F-115 组件原语白名单编译 ----------
PRIMITIVES = {"chart", "table", "card", "list", "badge", "text"}


def compile_components(spec):
    """Markdown+组件原语现搭界面: 只许白名单原语, 脚本/未知原语拒绝。"""
    tree = []
    for node in spec:
        kind = node.get("type")
        if kind not in PRIMITIVES:
            raise ValueError(f"primitive not allowed: {kind}")
        if any(k in node for k in ("script", "onClick", "html")):
            raise ValueError("script-bearing node rejected")
        tree.append({"type": kind, "props": node.get("props", {})})
    return {"render_tree": tree, "count": len(tree)}
