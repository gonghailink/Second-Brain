#!/usr/bin/env python3
"""工作清单进度快照校验/更新闸（本地准备，未入本体未部署）。

清单融合进 Skill 后，醒来读清单同时知道进度。本件管：
- 必备节齐全（现在情况/工作方式/待办清单/醒来第一件/进度快照），缺一拒；
- 进度快照新鲜度：更新时刻可解析、不在未来、不超 config 年龄上限；
- 信号对版：快照 LIUDI/CMD 号不得领先已知仓头（领先=编造），落后超 config 容差判过期；
- 诚实闸：sellable=0 时不许声称已收费/已部署生产/闭环完成；未成真节不得空；
- 凭证形状拒入清单；重复进度节拒（防两份进度打架）；
- 更新只替换进度快照一节，其余字节原样保留；原子写+回读哈希对版。
阈值全走 config，不写死。开关非严格 True fail-closed。
"""
import hashlib
import os
import re
import tempfile
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone

BJ = timezone(timedelta(hours=8))
REQUIRED_SECTIONS = ["现在情况", "工作方式", "待办清单", "醒来第一件", "进度快照"]
CRED_RE = re.compile(r"(sk-[A-Za-z0-9]{16,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY|password\s*[:=]\s*\S+)", re.I)
FALSE_CLAIMS = ["闭环完成", "已闭环", "已收费", "生产已切换", "已部署生产", "语义已过线", "三锁已齐"]


@dataclass
class Config:
    enabled: bool = True
    max_age_minutes: int = 180
    future_tolerance_minutes: int = 5
    letter_lag_tolerance: int = 20
    min_unfinished_chars: int = 10


@dataclass
class Result:
    ok: bool
    findings: list = field(default_factory=list)
    snapshot: dict = field(default_factory=dict)


def _sections(text):
    parts = re.split(r"(?m)^##\s+", text)
    out = {}
    for p in parts[1:]:
        title = p.split("\n", 1)[0].strip()
        out.setdefault(title, []).append(p)
    return out


def parse_snapshot(text):
    secs = _sections(text)
    snap = {}
    for title, bodies in secs.items():
        if title.startswith("进度快照"):
            body = bodies[0]
            m = re.search(r"更新：(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})", body)
            if m:
                snap["updated"] = datetime.strptime(
                    m.group(1) + " " + m.group(2), "%Y-%m-%d %H:%M").replace(tzinfo=BJ)
            m = re.search(r"LIUDI(\d+)", body)
            if m:
                snap["liudi"] = int(m.group(1))
            m = re.search(r"CMD(\d+)", body)
            if m:
                snap["cmd"] = int(m.group(1))
            for key, label in [("done", "已成真"), ("unfinished", "未成真"),
                               ("who", "谁在干"), ("next", "下一硬节点")]:
                m = re.search(rf"- {label}：(.+)", body)
                if m:
                    snap[key] = m.group(1).strip()
    return snap


def validate(text, now=None, known_liudi=None, known_cmd=None, cfg=None):
    cfg = cfg or Config()
    f = []
    if cfg.enabled is not True:
        return Result(False, ["switch_not_strict_true"])
    if not isinstance(text, str) or not text.strip():
        return Result(False, ["empty_checklist"])
    if CRED_RE.search(text):
        f.append("credential_shape_in_checklist")
    secs = _sections(text)
    titles = list(secs)
    for req in REQUIRED_SECTIONS:
        if not any(t.startswith(req) for t in titles):
            f.append(f"missing_section:{req}")
    snap_titles = [t for t in titles if t.startswith("进度快照")]
    if len(snap_titles) > 1 or sum(len(secs[t]) for t in snap_titles) > 1:
        f.append("duplicate_snapshot_section")
    snap = parse_snapshot(text)
    now = now or datetime.now(BJ)
    if "updated" not in snap:
        f.append("snapshot_no_timestamp")
    else:
        age = (now - snap["updated"]).total_seconds() / 60
        if age < -cfg.future_tolerance_minutes:
            f.append("snapshot_from_future")
        elif age > cfg.max_age_minutes:
            f.append(f"snapshot_stale:{int(age)}m")
    for key, known in [("liudi", known_liudi), ("cmd", known_cmd)]:
        if known is not None and key in snap:
            if snap[key] > known:
                f.append(f"{key}_ahead_of_repo:{snap[key]}>{known}")
            elif known - snap[key] > cfg.letter_lag_tolerance:
                f.append(f"{key}_lag_stale:{known - snap[key]}")
    if len(snap.get("unfinished", "")) < cfg.min_unfinished_chars:
        f.append("unfinished_empty_or_too_short")
    for key in ["done", "who", "next"]:
        if not snap.get(key):
            f.append(f"snapshot_missing:{key}")
    if "sellable=0" in text:
        for claim in FALSE_CLAIMS:
            if claim in text:
                f.append(f"false_claim_while_sellable0:{claim}")
    if "大事冻结" not in text:
        f.append("retained_domain_freeze_missing")
    return Result(not f, f, {k: (v.isoformat() if isinstance(v, datetime) else v)
                              for k, v in snap.items()})


def render_snapshot(snap):
    return ("## 进度快照（每整批更新本节，醒来同时知道进度）\n"
            f"- 更新：{snap['updated']} 北京时间。最新信 LIUDI{snap['liudi']}，"
            f"最新指挥官信 CMD{snap['cmd']}。仓库头以拉仓为准，本节落后时以仓头信件实物为准。\n"
            f"- 已成真：{snap['done']}\n"
            f"- 未成真：{snap['unfinished']}\n"
            f"- 谁在干：{snap['who']}\n"
            f"- 下一硬节点：{snap['next']}\n")


def update_snapshot(text, snap, now=None, cfg=None):
    """只替换进度快照节；新快照先过校验才许落。返回 (new_text, Result)。"""
    cfg = cfg or Config()
    for k in ["updated", "liudi", "cmd", "done", "unfinished", "who", "next"]:
        if k not in snap or snap[k] in ("", None):
            return text, Result(False, [f"update_missing:{k}"])
    if CRED_RE.search(str(snap)):
        return text, Result(False, ["credential_shape_in_update"])
    new_section = render_snapshot(snap)
    pattern = re.compile(r"(?ms)^## 进度快照.*?(?=^## |\Z)")
    if pattern.search(text):
        new_text = pattern.sub(new_section.rstrip() + "\n", text, count=1)
    else:
        new_text = text.rstrip() + "\n\n" + new_section
    # 其余节字节不变校验：去掉快照节后两版须一致
    strip = lambda t: pattern.sub("", t)
    if strip(text).strip() != strip(new_text).strip():
        return text, Result(False, ["non_snapshot_bytes_changed"])
    r = validate(new_text, now=now, known_liudi=snap["liudi"],
                 known_cmd=snap["cmd"], cfg=cfg)
    if not r.ok:
        return text, r
    return new_text, r


def write_snapshot(path, snap, now=None, cfg=None):
    """原子写+回读哈希；校验不过不落盘。"""
    with open(path, encoding="utf-8") as fh:
        old = fh.read()
    new_text, r = update_snapshot(old, snap, now=now, cfg=cfg)
    if not r.ok:
        return r
    d = os.path.dirname(os.path.abspath(path))
    fd, tmp = tempfile.mkstemp(dir=d, suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            fh.write(new_text)
        os.replace(tmp, path)
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)
    with open(path, encoding="utf-8") as fh:
        back = fh.read()
    if hashlib.sha256(back.encode()).hexdigest() != hashlib.sha256(new_text.encode()).hexdigest():
        return Result(False, ["readback_hash_mismatch"])
    r.snapshot["sha256"] = hashlib.sha256(back.encode()).hexdigest()
    r.snapshot["bytes"] = len(back.encode())
    return r


GOOD = """# 工作清单
## 现在情况（2026-12-27 12:30）
- 四系统。大事冻结等掌舵人。sellable=0，未收费。
## 工作方式（规则11/12/13）
- 防刷件防停自适应进化。
## 待办清单
1. 语义21/32待异席重封。
## 醒来第一件
拉仓头核信查实物。
## 进度快照（每整批更新本节，醒来同时知道进度）
- 更新：2026-12-27 12:31 北京时间。最新信 LIUDI165，最新指挥官信 CMD463。仓库头以拉仓为准。
- 已成真：规则11/12/13两席同版，语料29哈希对版。
- 未成真：语义21/32不过线，生产未切换，三锁0/17，sellable=0。
- 谁在干：六弟全代替滚动，指挥官单队列一件。
- 下一硬节点：CI16:23/额度17:14/备份18:00。
"""
NOW = datetime(2026, 12, 27, 12, 35, tzinfo=BJ)


def evolve():
    attacks = {
        "stale": GOOD.replace("12:31", "08:00"),
        "future": GOOD.replace("12:31", "13:31"),
        "liudi_ahead": GOOD.replace("LIUDI165", "LIUDI999"),
        "cmd_ahead": GOOD.replace("CMD463", "CMD999"),
        "lag_stale": GOOD.replace("LIUDI165", "LIUDI100"),
        "missing_section": GOOD.replace("## 待办清单", "## 别的"),
        "duplicate_snapshot": GOOD + "\n" + GOOD.split("## 进度快照")[1].join(["## 进度快照", ""]),
        "false_closed": GOOD.replace("语义21/32不过线", "闭环完成语义已过线"),
        "false_charged": GOOD.replace("未收费", "已收费"),
        "no_freeze": GOOD.replace("大事冻结等掌舵人。", ""),
        "empty_unfinished": GOOD.replace("语义21/32不过线，生产未切换，三锁0/17，sellable=0。", "无"),
        "credential": GOOD + "\nkey sk-1234567890abcdefghij\n",
        "no_timestamp": GOOD.replace("更新：2026-12-27 12:31", "更新：刚才"),
        "empty": "",
    }
    leaked = [name for name, t in attacks.items()
              if validate(t, now=NOW, known_liudi=165, known_cmd=463).ok]
    return {"attacks": len(attacks), "leaked": leaked, "sealed": not leaked}


def selftest():
    checks = []
    def ck(name, cond):
        checks.append((name, bool(cond)))
    r = validate(GOOD, now=NOW, known_liudi=165, known_cmd=463)
    ck("good_passes", r.ok)
    ck("snapshot_parsed", r.snapshot.get("liudi") == 165 and r.snapshot.get("cmd") == 463)
    ck("switch_fail_closed", not validate(GOOD, now=NOW, cfg=Config(enabled=1)).ok)
    ck("config_age_not_hardcoded",
       validate(GOOD.replace("12:31", "08:00"), now=NOW,
                cfg=Config(max_age_minutes=600)).ok)
    snap = {"updated": "2026-12-27 12:40", "liudi": 166, "cmd": 463,
            "done": "清单进度代码本地能跑。", "unfinished": "语义21/32不过线，sellable=0。",
            "who": "六弟全代替滚动。", "next": "CI16:23。"}
    new_text, r2 = update_snapshot(GOOD, snap, now=datetime(2026, 12, 27, 12, 41, tzinfo=BJ))
    ck("update_ok", r2.ok and "LIUDI166" in new_text)
    ck("update_preserves_rest", new_text.split("## 进度快照")[0] == GOOD.split("## 进度快照")[0])
    bad = dict(snap, unfinished="闭环完成")
    _, r3 = update_snapshot(GOOD, bad, now=NOW)
    ck("update_false_claim_rejected", not r3.ok)
    _, r4 = update_snapshot(GOOD, dict(snap, done=""), now=NOW)
    ck("update_missing_rejected", not r4.ok)
    with tempfile.TemporaryDirectory() as d:
        p = os.path.join(d, "WORK-CHECKLIST.md")
        open(p, "w", encoding="utf-8").write(GOOD)
        r5 = write_snapshot(p, snap, now=datetime(2026, 12, 27, 12, 41, tzinfo=BJ))
        ck("atomic_write_readback", r5.ok and r5.snapshot.get("sha256"))
        before = open(p, encoding="utf-8").read()
        r6 = write_snapshot(p, bad, now=NOW)
        ck("bad_write_not_landed", not r6.ok and open(p, encoding="utf-8").read() == before)
    real = os.path.expanduser("~/workspace/custom-skills/flash-ignition/WORK-CHECKLIST.md")
    if os.path.exists(real):
        text = open(real, encoding="utf-8").read()
        snap_r = parse_snapshot(text)
        now_r = snap_r["updated"] + timedelta(minutes=5) if "updated" in snap_r else NOW
        rr = validate(text, now=now_r, known_liudi=snap_r.get("liudi"),
                      known_cmd=snap_r.get("cmd"))
        ck("real_checklist_passes", rr.ok)
    ev = evolve()
    ck("evolve_sealed", ev["sealed"] and ev["attacks"] >= 12)
    failed = [n for n, ok in checks if not ok]
    print(f"checklist_code selftest {len(checks)-len(failed)}/{len(checks)} "
          f"evolve {ev['attacks']} attacks leaked={len(ev['leaked'])}")
    if failed:
        print("FAILED:", failed, ev["leaked"])
    return 0 if not failed else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
