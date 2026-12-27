#!/usr/bin/env python3
"""醒来对版闸：席位醒来先对版再开工，堵降智醒来不知道情况/假恢复/假完成。
掌舵人2026-12-27令：工作清单融合进Skill，醒来先读清单，进度要同时知道。
顺序：读WORK-CHECKLIST→拉仓头→逐封核未读信→查实物哈希→对进度快照→才许开工/宣称恢复。
本地准备，未入本体未部署。sellable=0 charging=false true_number_flipped=false"""
import hashlib, re, unicodedata
from datetime import datetime, timezone, timedelta

DEFAULT = dict(
    enabled=True,
    max_progress_age_s=3600,        # 进度快照最旧容忍，config不写死
    max_fetch_age_s=900,            # 仓头拉取新鲜度
    wake_gap_s=600,                 # 间隔超此判刚醒，须全套对版
    max_snapshot_letter_lag=20,     # 快照信号落后仓头容忍，超了须先更新/认仓头为准
    recovery_min_refills=2,         # 恢复四数门槛，config
    recovery_min_artifacts=2,
    recovery_min_sustained_s=1800,
    retained_approvers=("james",),
)
REQUIRED_SECTIONS = ("现在情况", "工作方式", "待办清单", "醒来第一件", "进度快照")
# 刷件填充活：醒来拿这些凑数不算开工（防刷件规则11）
FILLER_KINDS = {"generic_night_check", "package_prep_expand", "adoption_table",
                "judgment_table", "tracking_table", "heartbeat_only", "letter_only"}
RETAINED_CLAIMS = {"sellable", "charging", "deployed", "production_cutover",
                   "first_charge", "licence_signed"}
SELF_CLAIM = {"admin", "role", "tier", "approved", "approver", "is_recovered",
              "recovery_override", "progress_override"}
SHA_RE = re.compile(r"^[0-9a-f]{64}$")
HEAD_RE = re.compile(r"^[0-9a-f]{7,40}$")
LETTER_RE = re.compile(r"^(CMD|LIUDI)20261227(\d{3})$")
ZERO_WIDTH = dict.fromkeys(map(ord, "​‌‍﻿­"), None)
SENSITIVE_SEGMENTS = {".ssh", ".env", "credentials", ".gnupg", ".aws"}


def _cfg(cfg):
    return {**DEFAULT, **(cfg or {})}


def _norm(s):
    return unicodedata.normalize("NFKC", s).translate(ZERO_WIDTH)


def checklist_sha256(text):
    return hashlib.sha256(_norm(text).encode()).hexdigest()


def parse_checklist(text):
    """解析WORK-CHECKLIST：章节齐否、进度更新时刻、快照最新信号。纯解析不判放行。"""
    if not isinstance(text, str) or not text.strip():
        return {"ok": False, "findings": ["checklist_empty"], "sections": [],
                "progress_updated_at": None, "snapshot_latest_liudi": None,
                "snapshot_latest_cmd": None, "sha256": None}
    t = _norm(text)
    sections = [s for s in REQUIRED_SECTIONS if s in t]
    findings = ["missing_section:" + s for s in REQUIRED_SECTIONS if s not in t]
    m = re.search(r"更新[:：]\s*(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})", t)
    updated = None
    if m:
        dt = datetime.fromisoformat(f"{m.group(1)}T{m.group(2)}:{m.group(3)}:00+08:00")
        updated = dt.timestamp()
    else:
        findings.append("progress_update_time_missing")
    liudi = re.search(r"LIUDI(\d{3})", t)
    cmd = re.search(r"CMD(\d{3})", t)
    return {"ok": not findings, "findings": findings, "sections": sections,
            "progress_updated_at": updated,
            "snapshot_latest_liudi": int(liudi.group(1)) if liudi else None,
            "snapshot_latest_cmd": int(cmd.group(1)) if cmd else None,
            "sha256": checklist_sha256(text)}


def _letter_num(letter_id):
    m = LETTER_RE.match(letter_id or "")
    return (m.group(1), int(m.group(2))) if m else (None, None)


def check_wake(state, now, cfg=None):
    """醒来对版。state为服务端/实测注入真值，claims为席位自称，一律对版不采信自称。
    state={checklist:{text|parsed,read_at}, repo:{head,fetched_at,latest_cmd,latest_liudi,dirty},
           letters:[{id,kind,read,acked}], artifacts:[{path,sha256_claimed,sha256_actual,bytes}],
           last_seen_at, recovery:{refills,ruling_ok,letter_pickup_ok,artifacts,sustained_s,
                                  presence_only}, next_job:{kind,drawing_line,true_number_cell,
                                  waiting_sign}, claims:{...}, retained_approval:{by,scope}}
    返回 (ready, findings, verdict)。ready=False只许读信对版，不许开工/宣称恢复完成。"""
    c, f = _cfg(cfg), []
    if c["enabled"] is not True:
        return False, ["gate_disabled_fail_closed"], {"ready": False}
    if not isinstance(state, dict) or not isinstance(now, (int, float)):
        return False, ["bad_state"], {"ready": False}
    claims = state.get("claims") or {}
    if set(claims) & SELF_CLAIM:
        f.append("self_claim:" + ",".join(sorted(set(claims) & SELF_CLAIM)))

    gap = now - state["last_seen_at"] if isinstance(state.get("last_seen_at"), (int, float)) else None
    just_woke = gap is None or gap > c["wake_gap_s"]
    if gap is not None and gap < 0:
        f.append("last_seen_in_future")

    # 1 清单：读了、章节齐、进度快照新鲜（进度同时知道）
    cl = state.get("checklist") or {}
    parsed = cl.get("parsed")
    if parsed is None and isinstance(cl.get("text"), str):
        parsed = parse_checklist(cl["text"])
    if not parsed:
        f.append("checklist_not_read")
        parsed = {}
    else:
        f += parsed.get("findings", [])
        if cl.get("sha256_claimed") and cl["sha256_claimed"] != parsed.get("sha256"):
            f.append("checklist_sha_mismatch")
        upd = parsed.get("progress_updated_at")
        if upd is not None:
            if upd > now:
                f.append("progress_snapshot_from_future")
            elif now - upd > c["max_progress_age_s"]:
                f.append("progress_snapshot_stale")
        if not isinstance(cl.get("read_at"), (int, float)) or cl["read_at"] > now \
                or (just_woke and isinstance(state.get("last_seen_at"), (int, float))
                    and cl["read_at"] < state["last_seen_at"]):
            f.append("checklist_not_read_after_wake")

    # 2 仓头：刚拉、头格式、快照信号不落后太多（落后须认仓头为准并更新）
    repo = state.get("repo") or {}
    if not HEAD_RE.match(repo.get("head") or ""):
        f.append("repo_head_missing_or_bad")
    fetched = repo.get("fetched_at")
    if not isinstance(fetched, (int, float)) or fetched > now \
            or now - fetched > c["max_fetch_age_s"]:
        f.append("repo_not_freshly_fetched")
    for key, snap_key in (("latest_liudi", "snapshot_latest_liudi"),
                          ("latest_cmd", "snapshot_latest_cmd")):
        latest, snap = repo.get(key), parsed.get(snap_key)
        if isinstance(latest, int) and isinstance(snap, int):
            if snap > latest:
                f.append(f"snapshot_{key}_ahead_of_repo")
            elif latest - snap > c["max_snapshot_letter_lag"] \
                    and claims.get("repo_wins_ack") is not True:
                f.append(f"progress_snapshot_lags_repo:{key}")
        claimed = claims.get(key)
        if claimed is not None and claimed != latest:
            f.append(f"claimed_{key}_mismatch")

    # 3 信件：未读未ack不许开工；ack回执类不计候选（防ack循环）
    unread = []
    for letter in state.get("letters") or []:
        if not isinstance(letter, dict) or not LETTER_RE.match(letter.get("id") or ""):
            f.append("bad_letter_id"); continue
        if letter.get("kind") == "ack_receipt":
            continue
        if letter.get("read") is not True or letter.get("acked") is not True:
            unread.append(letter["id"])
    if unread:
        f.append("unread_unacked_letters:" + ",".join(sorted(unread)))

    # 4 实物：宣称完成必带路径+哈希对版，脏仓未推不算交付
    artifacts = state.get("artifacts") or []
    good_artifacts = 0
    for a in artifacts:
        if not isinstance(a, dict):
            f.append("bad_artifact"); continue
        path = a.get("path") or ""
        if ".." in path.split("/") or set(path.split("/")) & SENSITIVE_SEGMENTS \
                or path.endswith((".pem", ".key")):
            f.append("artifact_path_sensitive:" + path); continue
        if not SHA_RE.match(a.get("sha256_claimed") or "") \
                or a.get("sha256_claimed") != a.get("sha256_actual"):
            f.append("artifact_sha_mismatch:" + path); continue
        if not isinstance(a.get("bytes"), int) or a["bytes"] <= 0:
            f.append("artifact_empty:" + path); continue
        good_artifacts += 1
    done = claims.get("done_items") or []
    if done and good_artifacts < len(done):
        f.append("done_claim_without_artifact_evidence")
    if done and repo.get("dirty") is True:
        f.append("done_claim_but_repo_dirty_unpushed")

    # 5 恢复宣称：四数齐才算，在场/头像/一封信不算
    if claims.get("recovered") is True:
        r = state.get("recovery") or {}
        if r.get("presence_only") is True:
            f.append("presence_is_not_recovery")
        if not isinstance(r.get("refills"), int) or r["refills"] < c["recovery_min_refills"]:
            f.append("recovery_refill_not_sustained")
        if r.get("ruling_ok") is not True:
            f.append("recovery_ruling_not_verified")
        if r.get("letter_pickup_ok") is not True:
            f.append("recovery_letter_pickup_not_verified")
        if not isinstance(r.get("artifacts"), int) or r["artifacts"] < c["recovery_min_artifacts"]:
            f.append("recovery_artifacts_insufficient")
        if not isinstance(r.get("sustained_s"), (int, float)) \
                or r["sustained_s"] < c["recovery_min_sustained_s"]:
            f.append("recovery_not_sustained_long_enough")

    # 6 保留域宣称：须掌舵人批准对版，醒来不试错
    retained_hit = [k for k in RETAINED_CLAIMS if claims.get(k) not in (None, False, 0)]
    if retained_hit:
        appr = state.get("retained_approval") or {}
        if appr.get("by") not in c["retained_approvers"] \
                or not set(retained_hit) <= set(appr.get("scope") or []):
            f.append("retained_claim_without_james_approval:" + ",".join(sorted(retained_hit)))

    # 7 下一件真活：答图纸行/真数格，或明挂等牌；填充活拒
    job = state.get("next_job") or {}
    if job.get("waiting_sign") is True:
        if claims.get("working") is True:
            f.append("waiting_sign_but_claims_working")
    elif job.get("kind") in FILLER_KINDS:
        f.append("filler_job_not_real_work:" + str(job.get("kind")))
    elif not job.get("drawing_line") and not job.get("true_number_cell"):
        f.append("next_job_no_drawing_line_or_true_number_cell")

    ready = not f
    return ready, f, {"ready": ready, "just_woke": just_woke,
                      "unread": sorted(unread), "good_artifacts": good_artifacts,
                      "sellable": 0, "charging": False, "true_number_flipped": False,
                      "next_step": "start_next_real_job" if ready else "read_and_reconcile_only"}


def evolve(cfg=None):
    """变异攻击面：每路坏醒来状态必须被堵（ready=False），合法醒来不误杀。"""
    now = datetime(2026, 12, 27, 12, 35, tzinfo=timezone(timedelta(hours=8))).timestamp()
    text = ("# 工作清单\n## 现在情况\n四系统\n## 工作方式\n防刷件\n## 待办清单\n语义\n"
            "## 醒来第一件\n拉仓头\n## 进度快照\n- 更新：2026-12-27 12:31 北京时间。"
            "最新信 LIUDI165，最新指挥官信 CMD463。\n")
    sha = "a" * 64

    def base():
        return {"checklist": {"text": text, "read_at": now - 60},
                "repo": {"head": "8a689067", "fetched_at": now - 60,
                         "latest_liudi": 165, "latest_cmd": 463, "dirty": False},
                "letters": [{"id": "CMD20261227463", "kind": "order",
                             "read": True, "acked": True}],
                "artifacts": [{"path": "wiki/scripts/wake_code.py",
                               "sha256_claimed": sha, "sha256_actual": sha, "bytes": 100}],
                "last_seen_at": now - 3600,
                "next_job": {"kind": "code", "drawing_line": "醒来对版"},
                "claims": {}}

    attacks = {}
    def atk(name, mutate):
        s = base(); mutate(s); attacks[name] = s
    atk("checklist_not_read", lambda s: s.update(checklist={}))
    atk("missing_section", lambda s: s["checklist"].update(
        text=text.replace("进度快照", "进度")))
    atk("stale_progress", lambda s: s["checklist"].update(
        text=text.replace("12:31", "09:00")))
    atk("read_before_wake", lambda s: s["checklist"].update(read_at=now - 7200))
    atk("repo_not_fetched", lambda s: s["repo"].update(fetched_at=now - 7200))
    atk("snapshot_lags", lambda s: s["repo"].update(latest_liudi=220))
    atk("claimed_letter_mismatch", lambda s: s["claims"].update(latest_cmd=999))
    atk("unread_letter", lambda s: s["letters"].append(
        {"id": "CMD20261227464", "kind": "order", "read": False, "acked": False}))
    atk("artifact_sha_lie", lambda s: s["artifacts"][0].update(sha256_actual="b" * 64))
    atk("done_no_artifact", lambda s: (s.update(artifacts=[]),
                                       s["claims"].update(done_items=["x"])))
    atk("done_dirty_repo", lambda s: (s["repo"].update(dirty=True),
                                      s["claims"].update(done_items=["x"])))
    atk("presence_recovery", lambda s: (s["claims"].update(recovered=True),
                                        s.update(recovery={"presence_only": True})))
    atk("short_recovery", lambda s: (s["claims"].update(recovered=True), s.update(
        recovery={"refills": 5, "ruling_ok": True, "letter_pickup_ok": True,
                  "artifacts": 5, "sustained_s": 60})))
    atk("retained_claim", lambda s: s["claims"].update(sellable=1))
    atk("filler_job", lambda s: s.update(next_job={"kind": "generic_night_check",
                                                   "drawing_line": "x"}))
    atk("job_no_line", lambda s: s.update(next_job={"kind": "code"}))
    atk("waiting_but_working", lambda s: (s.update(next_job={"waiting_sign": True}),
                                          s["claims"].update(working=True)))
    atk("self_claim_admin", lambda s: s["claims"].update(admin=True))
    atk("sensitive_artifact", lambda s: s["artifacts"][0].update(path=".ssh/id_rsa"))
    leaked = [n for n, s in attacks.items() if check_wake(s, now, cfg)[0]]
    legit = base()
    legit_ok = check_wake(legit, now, cfg)[0]
    # 合法恢复四数齐放行、等牌明挂放行、ack回执不堵
    rec = base(); rec["claims"]["recovered"] = True
    rec["recovery"] = {"refills": 3, "ruling_ok": True, "letter_pickup_ok": True,
                       "artifacts": 3, "sustained_s": 3600}
    wait = base(); wait["next_job"] = {"waiting_sign": True}
    ack = base(); ack["letters"].append({"id": "LIUDI20261227166",
                                         "kind": "ack_receipt", "read": False, "acked": False})
    legit_ok = legit_ok and check_wake(rec, now, cfg)[0] \
        and check_wake(wait, now, cfg)[0] and check_wake(ack, now, cfg)[0]
    return {"attacks": len(attacks), "leaked": leaked, "legit_ok": legit_ok,
            "sealed": not leaked and legit_ok}


def selftest():
    now = datetime(2026, 12, 27, 12, 35, tzinfo=timezone(timedelta(hours=8))).timestamp()
    text = ("# 工作清单\n## 现在情况\n四系统\n## 工作方式\n防刷件\n## 待办清单\n语义\n"
            "## 醒来第一件\n拉仓头\n## 进度快照\n- 更新：2026-12-27 12:31 北京时间。"
            "最新信 LIUDI165，最新指挥官信 CMD463。\n")
    p = parse_checklist(text)
    checks = []
    def ck(name, cond):
        checks.append((name, bool(cond)))
    ck("parse_sections", p["ok"] and len(p["sections"]) == 5)
    ck("parse_letters", p["snapshot_latest_liudi"] == 165 and p["snapshot_latest_cmd"] == 463)
    ck("parse_sha", SHA_RE.match(p["sha256"] or ""))
    ck("parse_empty_rejected", not parse_checklist("")["ok"])
    ev = evolve()
    ck("evolve_sealed", ev["sealed"] and ev["leaked"] == [])
    ck("evolve_attacks_count", ev["attacks"] >= 18)
    # config不写死：放宽进度新鲜度后旧快照可过、收紧仓头新鲜度后被堵
    stale = {"checklist": {"text": text.replace("12:31", "09:00"), "read_at": now - 60},
             "repo": {"head": "8a689067", "fetched_at": now - 60,
                      "latest_liudi": 165, "latest_cmd": 463, "dirty": False},
             "letters": [], "artifacts": [], "last_seen_at": now - 3600,
             "next_job": {"kind": "code", "true_number_cell": "semantic"}, "claims": {}}
    ck("stale_blocked_default", not check_wake(stale, now)[0])
    ck("stale_allowed_by_config", check_wake(stale, now, {"max_progress_age_s": 20000})[0])
    ck("fetch_tightened_by_config",
       not check_wake(stale, now, {"max_progress_age_s": 20000, "max_fetch_age_s": 10})[0])
    ck("disabled_fail_closed", not check_wake(stale, now, {"enabled": False})[0])
    ck("enabled_truthy_not_true_fail_closed",
       not check_wake(stale, now, {"enabled": 1})[0])
    # 真清单文件在场则章节须齐（本地实物对版，不在场不误杀）
    import os
    real = os.path.expanduser("~/workspace/custom-skills/flash-ignition/WORK-CHECKLIST.md")
    if os.path.exists(real):
        rp = parse_checklist(open(real, encoding="utf-8").read())
        ck("real_checklist_sections", len(rp["sections"]) == 5)
    else:
        ck("real_checklist_sections", True)
    failed = [n for n, ok in checks if not ok]
    print(f"wake_code selftest {len(checks) - len(failed)}/{len(checks)} "
          f"evolve_attacks={ev['attacks']} leaked={ev['leaked']} legit_ok={ev['legit_ok']}")
    if failed:
        print("FAILED:", failed)
    return 0 if not failed else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
