"""槽位表与储备队列正本操作库（7 干活 + 1 专线试行版）。

定版依据：
- batch68/work-mode-perfect.md §5.5「槽位表文件 + 储备队列文件建好并登记路径」、
  §8「看守只读槽位表/在制清单判定，槽位表与储备队列文件为判定正本」。
- 2026-12-20 17:51 掌舵人定：7 线程干活 + 留 1 条专线处理看信箱/对话/调度补位，
  试行至 18:44，18:00 报中途账，结束看 7 条实物产出跟 5 条比多多少、
  回话慢没慢，数据说话（六弟席同制试行，指挥官席同步落地本文件）。

纪律（写进代码，不靠记性）：
- 干活槽 S1-S7 常开，交一条补一条；在制 <7 缺几补几，满 7 静默。
- D0 专线只做对话/看信/调度补位/验收呈裁，不占干活槽、不计开发实物。
- 派单带防重 generation ID（线名+代号），已在制同 ID 拒收，防撞线双派。
- 储备任务卡五字段缺一不入队：产出路径/验收标准/估时档/保留域标记/下一单指针。
- 保留域卡只备稿不自动派（自接层只接已授权储备卡）。
- 空槽 >2 分钟（一个补位周期）判槽位卡死；储备水位 <5 触发补卡线。
- token 数拿不到标待补（None），不编造。
"""
import json
import os
import tempfile
from datetime import datetime, timezone

WORK_SLOTS = ["S1", "S2", "S3", "S4", "S5", "S6", "S7"]
DEDICATED_SLOT = "D0"
SLOT_STATES = {"empty", "running", "delivered_unaccepted", "stuck"}
CARD_FIELDS = ("output_path", "acceptance", "estimate_tier", "reserved", "next_pointer")
ESTIMATE_TIERS = {"S", "M", "L"}
RESERVE_FLOOR = 5
EMPTY_SLOT_STUCK_SECONDS = 120


def now_iso():
    return datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")


def parse_iso(text):
    return datetime.fromisoformat(text)


def empty_slot(slot_id):
    return {
        "slot": slot_id,
        "state": "empty",
        "generation_id": None,
        "line": None,
        "task": None,
        "output_path": None,
        "started_at": None,
        "emptied_at": None,
        "last_artifact_at": None,
    }


def new_table(trial_until="2026-12-20T18:44:00+08:00"):
    return {
        "version": 1,
        "mode": "7-work+1-dedicated",
        "trial_until": trial_until,
        "baseline_mode": "5-work",
        "judgement": "18:44 对账：7 条实物产出 vs 5 条基线、回话延迟、空槽分钟；数据说话",
        "updated_at": now_iso(),
        "dedicated": {
            "slot": DEDICATED_SLOT,
            "role": "对话/看信箱/调度补位/验收呈裁",
            "counts_as_development": False,
        },
        "slots": [empty_slot(s) for s in WORK_SLOTS],
        "events": [],
    }


def validate_card(card):
    missing = [f for f in CARD_FIELDS if f not in card or card[f] in (None, "")]
    if missing:
        raise ValueError("任务卡缺字段不入队: %s" % ",".join(missing))
    if card["estimate_tier"] not in ESTIMATE_TIERS:
        raise ValueError("估时档须 S/M/L: %r" % card["estimate_tier"])
    if not isinstance(card["reserved"], bool):
        raise ValueError("保留域标记须 bool")
    if not card.get("card_id"):
        raise ValueError("任务卡须 card_id（防重）")
    return card


def validate_table(table):
    ids = [s["slot"] for s in table["slots"]]
    if ids != WORK_SLOTS:
        raise ValueError("干活槽须恰为 S1-S7: %r" % ids)
    seen = set()
    for s in table["slots"]:
        if s["state"] not in SLOT_STATES:
            raise ValueError("槽位状态非法: %r" % s["state"])
        gid = s.get("generation_id")
        if s["state"] == "running":
            if not gid:
                raise ValueError("%s running 无 generation_id" % s["slot"])
            if gid in seen:
                raise ValueError("generation_id 重复在制（撞线双派）: %s" % gid)
            seen.add(gid)
    return table


def running_count(table):
    return sum(1 for s in table["slots"] if s["state"] == "running")


def refill_decision(table):
    """补位哨判定：<7 缺几补几，满 7 静默。返回 (action, empty_slots)。"""
    validate_table(table)
    empty = [s["slot"] for s in table["slots"] if s["state"] == "empty"]
    if not empty:
        return ("silent", [])
    return ("refill", empty)


def assign(table, slot_id, card, at=None):
    """把储备卡派入空槽。保留域卡拒自动派；同 generation 在制拒收。"""
    validate_table(table)
    validate_card(card)
    if card["reserved"]:
        raise ValueError("保留域卡只备稿不自动派: %s" % card["card_id"])
    slot = next(s for s in table["slots"] if s["slot"] == slot_id)
    if slot["state"] != "empty":
        raise ValueError("%s 非空槽不可派: %s" % (slot_id, slot["state"]))
    gid = card["card_id"]
    if any(s.get("generation_id") == gid and s["state"] == "running" for s in table["slots"]):
        raise ValueError("generation_id 已在制拒收: %s" % gid)
    at = at or now_iso()
    slot.update({
        "state": "running",
        "generation_id": gid,
        "line": card.get("line"),
        "task": card.get("task"),
        "output_path": card["output_path"],
        "started_at": at,
        "emptied_at": None,
        "last_artifact_at": at,
    })
    table["events"].append({"at": at, "kind": "assign", "slot": slot_id, "generation_id": gid})
    table["updated_at"] = at
    return slot


def complete(table, slot_id, artifact_path, artifact_bytes, tests, verdict, at=None):
    """交付落账：槽转空（等补位），事件带实物五字段。补位由调用方同一轮执行。"""
    slot = next(s for s in table["slots"] if s["slot"] == slot_id)
    if slot["state"] != "running":
        raise ValueError("%s 非 running 不可交付: %s" % (slot_id, slot["state"]))
    at = at or now_iso()
    event = {
        "at": at, "kind": "deliver", "slot": slot_id,
        "generation_id": slot["generation_id"],
        "artifact_path": artifact_path, "artifact_bytes": artifact_bytes,
        "tests": tests, "verdict": verdict,
    }
    table["events"].append(event)
    gid = slot["generation_id"]
    slot.update(empty_slot(slot_id))
    slot["emptied_at"] = at
    table["updated_at"] = at
    return event


def stuck_slots(table, at=None):
    """空槽超一个补位周期（120s）判槽位卡死；running 超时无实物增量另由心跳判。"""
    at_dt = parse_iso(at or now_iso())
    stuck = []
    for s in table["slots"]:
        if s["state"] == "empty" and s.get("emptied_at"):
            age = (at_dt - parse_iso(s["emptied_at"])).total_seconds()
            if age > EMPTY_SLOT_STUCK_SECONDS:
                stuck.append({"slot": s["slot"], "empty_seconds": int(age)})
    return stuck


def reserve_health(queue):
    cards = queue["cards"]
    for c in cards:
        validate_card(c)
    hot = sum(1 for c in cards if c.get("layer") == "hot" and not c["reserved"])
    cold = sum(1 for c in cards if c.get("layer") == "cold" and not c["reserved"])
    usable = sum(1 for c in cards if not c["reserved"])
    return {
        "depth": len(cards),
        "usable": usable,
        "hot": hot,
        "cold": cold,
        "below_floor": usable < RESERVE_FLOOR,
        "action": "补卡线触发：占一 S 槽从大计划未成之枝切卡" if usable < RESERVE_FLOOR else "水位正常",
    }


def pop_next_card(queue):
    """取下一张可派卡（热储备优先、保留域跳过），并从队列移除。无货返回 None。"""
    for layer in ("hot", "cold"):
        for i, c in enumerate(queue["cards"]):
            if c.get("layer") == layer and not c["reserved"]:
                return queue["cards"].pop(i)
    return None


def health_snapshot(table, queue, token_change=None, at=None):
    """健康数快照（双账检查点用）。token 拿不到标待补不编造。"""
    at = at or now_iso()
    running = running_count(table)
    delivers = [e for e in table["events"] if e["kind"] == "deliver"]
    return {
        "at": at,
        "mode": table["mode"],
        "trial_until": table["trial_until"],
        "occupancy": "%d/7" % running,
        "occupancy_rate": round(running / 7, 3),
        "empty_slots": refill_decision(table)[1],
        "stuck_slots": stuck_slots(table, at=at),
        "deliveries_in_table": len(delivers),
        "artifact_bytes_in_table": sum(e.get("artifact_bytes") or 0 for e in delivers),
        "reserve": reserve_health(queue),
        "token_change": token_change if token_change is not None else "待补",
        "dedicated_slot": "D0 对话/看信/调度补位（不计开发）",
    }


def save_json(path, obj):
    """原子写：临时文件 + rename，防半截文件被看守读到。"""
    directory = os.path.dirname(os.path.abspath(path))
    fd, tmp = tempfile.mkstemp(dir=directory, suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(obj, f, ensure_ascii=False, indent=2)
            f.write("\n")
        os.replace(tmp, path)
    except BaseException:
        if os.path.exists(tmp):
            os.unlink(tmp)
        raise


def load_json(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)
