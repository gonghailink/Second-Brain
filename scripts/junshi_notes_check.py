#!/usr/bin/env python3
"""Junshi notes history check: validate a series of NOTES registries.

军师盲测 v2 工作笔记登记册历史一道闸: 同目录无单册 note_check,
本件自带单册 NOTES 校验并专管多册排成的历史。笔记是施工批注,
不是事故/变更/判定: 它最危险处是泄题——盲测未解封前, 笔记
绝不许让答题管线 (junshi-pipeline) 看见题目/答案侧内容, 也不许
夹带答案钥匙或密封内容。册号与声明时刻只进不退, 已登记笔记
不许消失或改口, 关闭/撤回回执一经写下不许撤销改写。只校验,
永不记笔记/关闭/解封/点灯/翻真数: VALID_NOTES_HISTORY != 已
开工, 真数恒报 0/31 (无登记实件 -> HOLD_NOT_RECORDED),
price 恒 null。

输入形态: {"set_id": "junshi-blind-v2",
  "registries": [<NOTES 册>, ...] (按时间序),
  "true_number": "0/31", "price": null}
NOTES 册: {set_id, registry_id: junshi-blind-v2-notes-<n>,
  declared_at, declared_by, notes: [...], declared_counts:
  {total, open, closed, retracted}, registry_hash,
  true_number, price}
笔记: {note_id: junshi-note-<n>, title, summary, body_hash,
  body_bytes, stage, cell|null, author, created_at, visibility,
  visible_to: [...], unblind_at|null, contains_answer_key: false,
  contains_sealed_content: false, status: open|closed|retracted,
  closed_at, closed_by, resolution, retracted_at, retracted_by,
  retract_reason, supersedes_note_id|null}
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import blocker_check as bc
import ledger_check as lc

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
REG_NUM_RE = re.compile(r"^junshi-blind-v2-notes-([1-9][0-9]*)$")
NOTE_ID_RE = re.compile(r"^junshi-note-([1-9][0-9]*)$")
TOP_KEYS = {"set_id", "registries", "true_number", "price",
            "synthetic", "flips_true_number"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by",
            "notes", "declared_counts", "registry_hash",
            "true_number", "price", "synthetic", "flips_true_number"}
NOTE_KEYS = {"note_id", "title", "summary", "body_hash", "body_bytes",
             "stage", "cell", "author", "created_at", "visibility",
             "visible_to", "unblind_at", "contains_answer_key",
             "contains_sealed_content", "status", "closed_at",
             "closed_by", "resolution", "retracted_at",
             "retracted_by", "retract_reason", "supersedes_note_id"}
STATUSES = {"open", "closed", "retracted"}
# 可见范围钉死映射: 未解封管线永不可见; all_after_unblind 须带
# unblind_at 才许把管线放进 visible_to (解封前写进去即泄题)。
VISIBILITY = {
    "chair_only": {"deeprhys-chair"},
    "team_no_pipeline": {"user-helmsman", "deeprhys-chair",
                         "liudi-seat", "sentinel"},
    "all_after_unblind": {"user-helmsman", "deeprhys-chair",
                          "liudi-seat", "sentinel", "junshi-pipeline"},
}
IDENTITY_FIELDS = ("title", "summary", "body_hash", "body_bytes",
                   "stage", "cell", "author", "created_at",
                   "contains_answer_key",
                   "contains_sealed_content", "supersedes_note_id")
RECEIPT_FIELDS = ("closed_at", "closed_by", "resolution",
                  "retracted_at", "retracted_by", "retract_reason",
                  "unblind_at")
FUTURE_TOLERANCE = timedelta(minutes=5)


def _dt(x):
    return bc._dt(x)


def _real(x):
    return bc._real(x)


def registry_digest(reg):
    body = {k: v for k, v in reg.items() if k != "registry_hash"}
    return hashlib.sha256(lc._canon(body)).hexdigest()


def check_registry(reg, as_of=None):
    """单册校验: {status: valid|invalid, errors, pending}."""
    errors = []
    if not isinstance(reg, dict):
        return {"status": "invalid", "errors": ["registry not object"],
                "pending": []}
    cred = lc._cred_keys(reg)
    if cred:
        errors.append(f"credential fields present: {sorted(cred)}")
    extra = set(reg) - REG_KEYS
    if extra:
        errors.append(f"unknown registry fields: {sorted(extra)}")
    if reg.get("set_id") != "junshi-blind-v2":
        errors.append("set_id must be junshi-blind-v2")
    if not REG_NUM_RE.match(str(reg.get("registry_id") or "")):
        errors.append("registry_id must be junshi-blind-v2-notes-<n>")
    declared = _dt(reg.get("declared_at"))
    if declared is None:
        errors.append("declared_at must be tz-aware timestamp")
    if reg.get("declared_by") not in bc.OWNERS:
        errors.append("declared_by must be a known seat")
    if reg.get("true_number") != "0/31":
        errors.append("true_number must stay 0/31 (notes never flip)")
    if reg.get("price") is not None:
        errors.append("price must be null")
    if reg.get("synthetic"):
        errors.append("synthetic registry never counts")
    if reg.get("flips_true_number"):
        errors.append("flips_true_number claim rejected")
    now = as_of or datetime.now(timezone.utc)
    if isinstance(now, str):
        now = _dt(now) or datetime.now(timezone.utc)
    if declared is not None and declared > now + FUTURE_TOLERANCE:
        errors.append("declared_at in the future")
    notes = reg.get("notes")
    if not isinstance(notes, list):
        errors.append("notes must be a list")
        notes = []
    seen_ids, seen_bodies, seen_titles = set(), set(), set()
    counts = {"total": 0, "open": 0, "closed": 0, "retracted": 0}
    for i, n in enumerate(notes):
        tag = f"notes[{i}]"
        if not isinstance(n, dict):
            errors.append(f"{tag} not object")
            continue
        extra = set(n) - NOTE_KEYS
        if extra:
            errors.append(f"{tag} unknown fields: {sorted(extra)}")
        missing = NOTE_KEYS - set(n)
        if missing:
            errors.append(f"{tag} missing fields: {sorted(missing)}")
            continue
        nid = n.get("note_id")
        if not NOTE_ID_RE.match(str(nid or "")):
            errors.append(f"{tag} note_id must be junshi-note-<n>")
        elif nid in seen_ids:
            errors.append(f"{tag} duplicate note_id {nid}")
        seen_ids.add(nid)
        if not _real(n.get("title")):
            errors.append(f"{tag} title must be real text")
        elif (n["title"].strip(), n.get("stage")) in seen_titles:
            errors.append(f"{tag} duplicate title+stage (note twice?)")
        seen_titles.add((str(n.get("title")).strip(), n.get("stage")))
        if not _real(n.get("summary")):
            errors.append(f"{tag} summary must be real text")
        if not lc.HASH_RE.match(str(n.get("body_hash") or "")):
            errors.append(f"{tag} body_hash must be 64-hex")
        elif n["body_hash"] in seen_bodies:
            errors.append(f"{tag} body_hash reused (same note twice)")
        seen_bodies.add(n.get("body_hash"))
        bb = n.get("body_bytes")
        if not isinstance(bb, int) or isinstance(bb, bool) or bb <= 0:
            errors.append(f"{tag} body_bytes must be positive int")
        if n.get("stage") not in bc.STAGES:
            errors.append(f"{tag} stage must be a known stage")
        if n.get("cell") is not None and n.get("cell") not in lc.CELL_SET:
            errors.append(f"{tag} cell must be a known cell or null")
        if n.get("author") not in bc.OWNERS:
            errors.append(f"{tag} author must be a known seat")
        created = _dt(n.get("created_at"))
        if created is None:
            errors.append(f"{tag} created_at must be tz-aware timestamp")
        elif declared is not None and created > declared:
            errors.append(f"{tag} created_at after declared_at")
        # 防泄题三闸: 不夹答案钥匙/密封内容; 可见范围与映射逐字
        # 对版; 管线可见必须已解封。
        if n.get("contains_answer_key") is not False:
            errors.append(f"{tag} contains_answer_key must be false "
                          "(notes never carry the answer key)")
        if n.get("contains_sealed_content") is not False:
            errors.append(f"{tag} contains_sealed_content must be "
                          "false (notes never carry sealed content)")
        vis = n.get("visibility")
        visible = n.get("visible_to")
        unblind = _dt(n.get("unblind_at")) \
            if n.get("unblind_at") is not None else None
        if n.get("unblind_at") is not None and unblind is None:
            errors.append(f"{tag} unblind_at must be tz-aware or null")
        if unblind is not None and created is not None \
                and unblind < created:
            errors.append(f"{tag} unblind_at before created_at")
        if vis not in VISIBILITY:
            errors.append(f"{tag} visibility unknown: {vis!r}")
        elif not isinstance(visible, list) \
                or set(visible) != VISIBILITY[vis] \
                or len(visible) != len(set(visible)):
            errors.append(f"{tag} visible_to must match visibility "
                          f"{vis} exactly")
        if isinstance(visible, list) \
                and "junshi-pipeline" in visible and unblind is None:
            errors.append(f"{tag} pipeline visible before unblind "
                          "(blind leak)")
        if vis == "all_after_unblind" and unblind is None:
            errors.append(f"{tag} all_after_unblind requires "
                          "unblind_at (not yet unblinded: use "
                          "team_no_pipeline)")
        sup = n.get("supersedes_note_id")
        if sup is not None and (not NOTE_ID_RE.match(str(sup))
                                or sup == nid):
            errors.append(f"{tag} supersedes_note_id invalid")
        status = n.get("status")
        if status not in STATUSES:
            errors.append(f"{tag} status unknown: {status!r}")
            continue
        counts["total"] += 1
        counts[status] += 1
        closed_at = _dt(n.get("closed_at")) \
            if n.get("closed_at") is not None else None
        retracted_at = _dt(n.get("retracted_at")) \
            if n.get("retracted_at") is not None else None
        if status == "open":
            if any(n.get(k) is not None for k in
                   ("closed_at", "closed_by", "resolution",
                    "retracted_at", "retracted_by", "retract_reason")):
                errors.append(f"{tag} open note carries close/retract "
                              "receipt")
        if status in ("closed", "retracted"):
            # 关闭回执: closed 可直接撤回, 但只要写过关闭回执就
            # 必须完整; retracted 可无关闭回执 (直接撤回)。
            has_close = any(n.get(k) is not None for k in
                            ("closed_at", "closed_by", "resolution"))
            if status == "closed" or has_close:
                if closed_at is None or (created is not None
                                         and closed_at < created):
                    errors.append(f"{tag} closed_at must be >= "
                                  "created_at")
                if n.get("closed_by") not in bc.OWNERS:
                    errors.append(f"{tag} closed_by must be a known "
                                  "seat")
                if not _real(n.get("resolution")):
                    errors.append(f"{tag} resolution must be real text")
        if status == "retracted":
            if retracted_at is None or (created is not None
                                        and retracted_at < created):
                errors.append(f"{tag} retracted_at must be >= "
                              "created_at")
            if n.get("retracted_by") not in bc.OWNERS:
                errors.append(f"{tag} retracted_by must be a known seat")
            if not _real(n.get("retract_reason")):
                errors.append(f"{tag} retract_reason must be real text "
                              "(retracted notes stay visible, with "
                              "reason)")
        elif any(n.get(k) is not None for k in
                 ("retracted_at", "retracted_by", "retract_reason")):
            errors.append(f"{tag} non-retracted note carries retract "
                          "receipt")
    # supersedes 指向册内另一条已关闭/已撤回笔记 (接替须有前任落定)
    by_id = {n.get("note_id"): n for n in notes if isinstance(n, dict)}
    for n in notes:
        if not isinstance(n, dict):
            continue
        sup = n.get("supersedes_note_id")
        if sup is not None:
            target = by_id.get(sup)
            if target is None:
                errors.append(f"{n.get('note_id')} supersedes unknown "
                              f"note {sup}")
            elif target.get("status") == "open":
                errors.append(f"{n.get('note_id')} supersedes still-open "
                              f"note {sup} (close/retract it first)")
    if reg.get("declared_counts") != counts:
        errors.append(f"declared_counts {reg.get('declared_counts')} "
                      f"!= derived {counts} (hidden notes?)")
    if reg.get("registry_hash") != registry_digest(reg):
        errors.append("registry_hash mismatch (registry rewritten?)")
    pending = [n["note_id"] for n in notes
               if isinstance(n, dict) and n.get("status") == "open"]
    return {"status": "invalid" if errors else "valid",
            "errors": errors, "pending": pending, "counts": counts}


def validate(payload, as_of=None):
    """VALID_NOTES_HISTORY / PENDING / HOLD_NOT_RECORDED / INVALID."""
    base = {"true_number": "0/31", "price": None,
            "flips_true_number": False, "recorded": False}
    if payload is None:
        return {**base, "status": "HOLD_NOT_RECORDED",
                "errors": ["no notes history (not recorded)"]}
    if not isinstance(payload, dict):
        return {**base, "status": "INVALID",
                "errors": ["payload not object"]}
    errors = []
    cred = lc._cred_keys(payload)
    if cred:
        errors.append(f"credential fields present: {sorted(cred)}")
    extra = set(payload) - TOP_KEYS
    if extra:
        errors.append(f"unknown top fields: {sorted(extra)}")
    if payload.get("set_id") != "junshi-blind-v2":
        errors.append("set_id must be junshi-blind-v2")
    if payload.get("true_number") != "0/31":
        errors.append("true_number must stay 0/31 (history never flips)")
    if payload.get("price") is not None:
        errors.append("price must be null")
    if payload.get("synthetic"):
        errors.append("synthetic history never counts")
    if payload.get("flips_true_number"):
        errors.append("flips_true_number claim rejected")
    regs = payload.get("registries")
    if not isinstance(regs, list) or not regs:
        errors.append("registries must be a non-empty list")
        regs = []
    now = as_of or datetime.now(timezone.utc)
    if isinstance(now, str):
        now = _dt(now) or datetime.now(timezone.utc)
    prev_num, prev_declared, prev_notes = None, None, {}
    latest_pending = []
    for i, reg in enumerate(regs):
        if not isinstance(reg, dict):
            errors.append(f"registry[{i}] not object")
            continue
        declared = _dt(reg.get("declared_at"))
        # 单册以其声明时刻为 as_of: 旧册不因年代久远判 future/stale
        res = check_registry(reg, as_of=declared or now)
        if res["status"] == "invalid":
            errors.append(f"registry[{i}] invalid: {res['errors']}")
            continue
        latest_pending = res.get("pending") or []
        m = REG_NUM_RE.match(str(reg.get("registry_id") or ""))
        num = int(m.group(1)) if m else None
        if prev_num is not None and num is not None and num <= prev_num:
            errors.append(f"registry[{i}] number not increasing")
        prev_num = num if num is not None else prev_num
        if declared is not None and declared > now + FUTURE_TOLERANCE:
            errors.append(f"registry[{i}] declared_at in the future")
        if (prev_declared is not None and declared is not None
                and declared <= prev_declared):
            errors.append(f"registry[{i}] declared_at not increasing")
        prev_declared = declared or prev_declared
        cur = {n["note_id"]: n for n in reg.get("notes") or []
               if isinstance(n, dict) and n.get("note_id")}
        for nid, old in prev_notes.items():
            new = cur.get(nid)
            if new is None:
                errors.append(f"{nid} disappeared in registry[{i}] "
                              "(notes never vanish; retract with "
                              "reason instead)")
                continue
            for f in IDENTITY_FIELDS:
                if new.get(f) != old.get(f):
                    errors.append(f"{nid}: {f} changed across "
                                  f"registries (notes never rewritten; "
                                  "supersede with a new note)")
            # visible_to 只许随解封扩大到 all_after_unblind 映射,
            # 且旧可见者不许被悄悄踢出。
            old_vis = set(old.get("visible_to") or [])
            new_vis = set(new.get("visible_to") or [])
            if not old_vis <= new_vis:
                errors.append(f"{nid}: visible_to shrank in "
                              f"registry[{i}] (visibility never "
                              "quietly revoked)")
            if not VISIBILITY.get(old.get("visibility"), set()) \
                    <= VISIBILITY.get(new.get("visibility"), set()):
                errors.append(f"{nid}: visibility narrowed in "
                              f"registry[{i}]")
            if new_vis != old_vis and new.get("unblind_at") is None:
                errors.append(f"{nid}: visible_to widened without "
                              "unblind_at")
            # 状态只许向前 open->closed/retracted, closed->retracted;
            # retracted 终态不许重开。
            forward = {("open", "open"), ("open", "closed"),
                       ("open", "retracted"), ("closed", "closed"),
                       ("closed", "retracted"),
                       ("retracted", "retracted")}
            if (old.get("status"), new.get("status")) not in forward:
                errors.append(f"{nid}: status {old.get('status')} -> "
                              f"{new.get('status')} not forward "
                              "(reopen needs a new note_id)")
            for f in RECEIPT_FIELDS:
                if old.get(f) is not None and new.get(f) != old.get(f):
                    errors.append(f"{nid}: {f} rewritten in "
                                  f"registry[{i}] (receipts immutable)")
        prev_notes = cur
    if errors:
        return {**base, "status": "INVALID", "errors": errors}
    last = regs[-1]
    counts = check_registry(last, as_of=_dt(last.get("declared_at"))
                            or now)["counts"]
    status = "PENDING_NOTES_HISTORY" if latest_pending \
        else "VALID_NOTES_HISTORY"
    return {**base, "status": status, "registries": len(regs),
            "notes": counts["total"], "open": counts["open"],
            "closed": counts["closed"],
            "retracted": counts["retracted"],
            "pending": latest_pending, "errors": []}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--history", default=str(ROOT / "NOTES-HISTORY.json"))
    ap.add_argument("--as-of")
    a = ap.parse_args(argv)
    try:
        payload = (json.loads(Path(a.history).read_text(encoding="utf-8"))
                   if Path(a.history).exists() else None)
        res = validate(payload, as_of=a.as_of)
    except (OSError, ValueError) as e:
        print(json.dumps({"status": "UNREADABLE", "error": str(e),
                          "true_number": "0/31", "price": None}))
        return 2
    print(json.dumps(res, ensure_ascii=False, sort_keys=True))
    return 0 if res["status"] == "VALID_NOTES_HISTORY" else 1


if __name__ == "__main__":
    sys.exit(main())
