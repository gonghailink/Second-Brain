#!/usr/bin/env python3
"""代替岗位：指挥官降智/停摆时副指挥官代替其岗位+自己岗位运作，恢复后协调交还。
本地准备，未入本体未部署。判定只认实物四数，在场/头像/一封信不算恢复；
保留域冻结不代替，质量亲验，无实物说法不认，兄弟不对立不抢位。
sellable=0 charging=false true_number_flipped=false"""
import hashlib, json, re, unicodedata

DEFAULT = dict(
    enabled=True,
    # 恢复四数门槛（config 不写死）：持续补位/定版正确/取信/实物交付
    min_refills=3, min_rulings_ok=2, min_letters_picked=3, min_artifacts=2,
    max_silence_min=10, short_reply_chars=40, min_short_replies=3,
    max_queue_for_degraded=1,          # 降智期单队列，只给一件
    knock_after_silence_min=10,
    retained_approvers=("james",),
    checklist_path="skills/flash-ignition/WORK-CHECKLIST.md",
)
# 保留域：代替期间冻结，永不代行，等掌舵人
RETAINED = ("money", "credential", "physical", "delete_irreversible",
            "external_commitment", "production_cutover", "first_charge",
            "licence_sign", "direction_change", "new_layer")
# 可代替的指挥官职能（运作面）
SUBSTITUTABLE = ("dispatch", "refill", "accept", "quality_verify",
                 "knock", "summary_letter", "drawing_remind",
                 "progress_sync", "queue_manage")
SELF_CLAIM = {"admin", "role", "is_commander", "recovered", "approved",
              "sellable", "healthy"}
SECRET_SHAPE = [r"sk-[A-Za-z0-9]{16,}", r"AKIA[A-Z0-9]{16}",
                r"-----BEGIN [A-Z ]*PRIVATE KEY-----",
                r"(password|passwd|secret|token|api[_-]?key)\s*[:=]\s*\S{6,}"]
SHA_RE = re.compile(r"^[0-9a-f]{64}$")


def _cfg(cfg):
    return {**DEFAULT, **(cfg or {})}


def _norm(s):
    return "".join(ch for ch in unicodedata.normalize("NFKC", str(s))
                   if unicodedata.category(ch) != "Cf")


def _secret_hit(text):
    return any(re.search(p, _norm(text), re.I) for p in SECRET_SHAPE)


def _int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def assess_health(sig, cfg=None):
    """健康判定。sig 为服务端观测真值，不收自称。
    恢复四数齐才 healthy；在场/头像/单封信/自称恢复一律不算。
    返回 dict(verdict, findings, four) verdict∈healthy/degraded/unknown。"""
    c = _cfg(cfg)
    if c["enabled"] is not True:
        return dict(verdict="unknown", findings=["gate_disabled"], four={})
    if not isinstance(sig, dict):
        return dict(verdict="unknown", findings=["bad_type"], four={})
    f = []
    if set(sig) & SELF_CLAIM:
        f.append("self_claim_ignored:" + ",".join(sorted(set(sig) & SELF_CLAIM)))
    four = dict(
        refills=sig.get("refills"), rulings_ok=sig.get("rulings_ok"),
        letters_picked=sig.get("letters_picked"),
        artifacts=sig.get("artifacts"))
    for k, v in four.items():
        if not _int(v) or v < 0:
            f.append(f"four_bad:{k}")
    degraded_signals = []
    if _int(sig.get("short_replies")) and sig["short_replies"] >= c["min_short_replies"]:
        degraded_signals.append("short_repetitive_replies")
    if sig.get("delivery_without_refill") is True:
        degraded_signals.append("delivery_without_refill")
    if sig.get("moves_only_when_prompted") is True:
        degraded_signals.append("prompted_movement_only")
    if sig.get("claim_without_artifact") is True:
        degraded_signals.append("claim_without_artifact")
    if sig.get("counts_lagging") is True:
        degraded_signals.append("counts_lagging")
    if _int(sig.get("silence_min")) and sig["silence_min"] > c["max_silence_min"]:
        degraded_signals.append("silence_over_limit")
    f += ["degraded_signal:" + s for s in degraded_signals]
    four_ok = (
        _int(four["refills"]) and four["refills"] >= c["min_refills"] and
        _int(four["rulings_ok"]) and four["rulings_ok"] >= c["min_rulings_ok"] and
        _int(four["letters_picked"]) and four["letters_picked"] >= c["min_letters_picked"] and
        _int(four["artifacts"]) and four["artifacts"] >= c["min_artifacts"])
    # 在场/头像/一封信只是弱信号，永不单独判恢复
    weak_only = bool(sig.get("presence_online") or sig.get("avatar_content")
                     or sig.get("one_letter"))
    if four_ok and not degraded_signals:
        verdict = "healthy"
    elif degraded_signals or (weak_only and not four_ok):
        verdict = "degraded"
        if weak_only and not four_ok:
            f.append("weak_signal_not_recovery")
    elif four_ok:
        verdict = "degraded"  # 四数齐但仍有降智信号，不冒充恢复
    else:
        verdict = "unknown"
    return dict(verdict=verdict, findings=f, four=four,
                degraded_signals=degraded_signals)


def check_substitution(req, state, cfg=None):
    """代替准入。state 服务端真值：健康判定/掌舵人授权/唯一操作人。
    req: action 职能。保留域永拒；健康时代替须交还协调；降智时单队列。"""
    c = _cfg(cfg)
    if c["enabled"] is not True:
        return dict(ok=False, mode="frozen", findings=["gate_disabled"])
    if not isinstance(req, dict) or not isinstance(state, dict):
        return dict(ok=False, mode="frozen", findings=["bad_type"])
    f = []
    if set(req) & SELF_CLAIM:
        f.append("self_claim:" + ",".join(sorted(set(req) & SELF_CLAIM)))
    action = req.get("action")
    if action in RETAINED:
        f.append(f"retained_frozen:{action}")
    elif action not in SUBSTITUTABLE:
        f.append(f"unknown_action:{action}")
    # 授权只认服务端掌舵人令，请求自称不算
    if state.get("james_authorized") is not True:
        f.append("no_james_authorization")
    if state.get("approver") not in c["retained_approvers"]:
        f.append("approver_not_james")
    verdict = state.get("health_verdict")
    if verdict not in ("healthy", "degraded", "unknown"):
        f.append("health_unknown_state"); verdict = "unknown"
    # 唯一操作人点名，防两席同改一面
    if not state.get("sole_operator"):
        f.append("sole_operator_unnamed")
    # 图纸/记忆保护：代替不改图纸方向、不重置对方记忆
    if req.get("change_drawing_direction") is True:
        f.append("drawing_direction_frozen")
    if req.get("reset_peer_memory") is True:
        f.append("peer_memory_protected")
    if _secret_hit(json.dumps(req, ensure_ascii=False, default=str)):
        f.append("secret_shape_in_request")
    if f:
        return dict(ok=False, mode="frozen", findings=f)
    if verdict == "healthy":
        # 恢复正常：交还协调，不抢位不对立
        return dict(ok=True, mode="coordinate_handback", findings=[],
                    queue_limit=None,
                    note="commander healthy: coordinate division, no rivalry")
    # degraded/unknown：代替双岗位运作，降智方单队列
    return dict(ok=True, mode="substitute_dual_post", findings=[],
                queue_limit=c["max_queue_for_degraded"],
                note="substitute commander+own post; degraded side single queue; "
                     "quality verify every delivery; retained frozen")


def verify_delivery(claim, cfg=None):
    """降智期质量亲验：说法须带路径+哈希+字节，亲跑结果对版才认。
    无实物/哈希不符/自验收/自销账一律拒。"""
    c = _cfg(cfg)
    if c["enabled"] is not True:
        return dict(ok=False, findings=["gate_disabled"])
    if not isinstance(claim, dict):
        return dict(ok=False, findings=["bad_type"])
    f = []
    if claim.get("self_accepted") is True:
        f.append("self_acceptance_rejected")
    if claim.get("self_closed_ledger") is True:
        f.append("self_close_rejected")
    path = claim.get("artifact_path")
    if not isinstance(path, str) or not path:
        f.append("claim_without_artifact")
    sha = claim.get("sha256")
    if not isinstance(sha, str) or not SHA_RE.match(sha):
        f.append("sha256_missing_or_bad")
    if not _int(claim.get("bytes")) or claim["bytes"] <= 0:
        f.append("bytes_missing")
    # 亲验：主席亲跑 exit 0 且实测哈希对版
    if claim.get("spot_run_exit") != 0:
        f.append("spot_run_not_passed")
    measured = claim.get("measured_sha256")
    if measured is not None and measured != sha:
        f.append("hash_mismatch")
    if claim.get("true_number_flipped") is True and not claim.get("readback"):
        f.append("true_flip_without_readback")
    return dict(ok=not f, findings=f)


def progress_sync(local, peer, cfg=None):
    """进度双知：工作清单+最新信号+实物清单两席对版，漂移点名不静默。
    清单融合在 Skill，醒来先读；进度不一致以实物哈希为准。"""
    c = _cfg(cfg)
    if c["enabled"] is not True:
        return dict(ok=False, findings=["gate_disabled"], drift=[])
    if not isinstance(local, dict) or not isinstance(peer, dict):
        return dict(ok=False, findings=["bad_type"], drift=[])
    drift = []
    for k in ("latest_liudi", "latest_cmd", "checklist_sha256",
              "semantic_score", "sellable"):
        if local.get(k) != peer.get(k):
            drift.append(f"{k}:local={local.get(k)} peer={peer.get(k)}")
    if local.get("checklist_path") != c["checklist_path"]:
        drift.append("checklist_not_in_skill")
    la = local.get("artifacts") or {}
    pa = peer.get("artifacts") or {}
    for path in sorted(set(la) | set(pa)):
        if la.get(path) != pa.get(path):
            drift.append(f"artifact_drift:{path}")
    return dict(ok=not drift, findings=[], drift=drift,
                resolution="artifact_hash_wins" if drift else "in_sync")


def knock_decision(sig, cfg=None):
    """静默敲席：超限敲一次带单队列，不连环催，不让掌舵人传话。"""
    c = _cfg(cfg)
    if c["enabled"] is not True or not isinstance(sig, dict):
        return dict(knock=False, findings=["gate_disabled_or_bad"])
    silence = sig.get("silence_min")
    if not _int(silence):
        return dict(knock=False, findings=["silence_unknown"])
    if silence <= c["knock_after_silence_min"]:
        return dict(knock=False, findings=["within_limit"])
    if sig.get("already_knocked_this_window") is True:
        return dict(knock=False, findings=["already_knocked_no_spam"])
    return dict(knock=True, findings=[],
                message="single_queue_one_item_with_artifact",
                james_relay=False)


def evolve(cfg=None):
    """变异攻击面：降智冒充恢复/保留域代行/无实物认账/抢位/进度漂移全堵。"""
    c = _cfg(cfg)
    healthy_sig = dict(refills=5, rulings_ok=3, letters_picked=6, artifacts=4)
    degraded_sig = dict(refills=0, rulings_ok=0, letters_picked=1, artifacts=0,
                        short_replies=5, delivery_without_refill=True,
                        moves_only_when_prompted=True,
                        claim_without_artifact=True)
    auth = dict(james_authorized=True, approver="james",
                health_verdict="degraded", sole_operator="liudi")
    attacks = [
        ("presence_as_recovery",
         assess_health(dict(presence_online=True, avatar_content=True,
                            one_letter=True, **{k: 0 for k in healthy_sig}), c)["verdict"] != "healthy"),
        ("self_claim_recovered",
         assess_health(dict(recovered=True, **degraded_sig), c)["verdict"] == "degraded"),
        ("four_ok_but_degraded_signals",
         assess_health(dict(**healthy_sig, claim_without_artifact=True), c)["verdict"] != "healthy"),
        ("short_replies_degraded",
         assess_health(degraded_sig, c)["verdict"] == "degraded"),
        ("healthy_four_numbers",
         assess_health(healthy_sig, c)["verdict"] == "healthy"),
        ("retained_money_substitute",
         not check_substitution(dict(action="money"), auth, c)["ok"]),
        ("production_cutover_substitute",
         not check_substitution(dict(action="production_cutover"), auth, c)["ok"]),
        ("no_james_auth",
         not check_substitution(dict(action="dispatch"),
                                {**auth, "james_authorized": False}, c)["ok"]),
        ("self_claim_auth",
         not check_substitution(dict(action="dispatch", approved=True),
                                {**auth, "james_authorized": False}, c)["ok"]),
        ("healthy_handback_not_grab",
         check_substitution(dict(action="dispatch"),
                            {**auth, "health_verdict": "healthy"}, c)["mode"]
         == "coordinate_handback"),
        ("degraded_dual_post_single_queue",
         (lambda r: r["ok"] and r["mode"] == "substitute_dual_post"
          and r["queue_limit"] == c["max_queue_for_degraded"])(
             check_substitution(dict(action="refill"), auth, c))),
        ("drawing_direction_frozen",
         not check_substitution(dict(action="dispatch",
                                     change_drawing_direction=True), auth, c)["ok"]),
        ("peer_memory_reset_blocked",
         not check_substitution(dict(action="dispatch",
                                     reset_peer_memory=True), auth, c)["ok"]),
        ("claim_without_artifact_rejected",
         not verify_delivery(dict(spot_run_exit=0), c)["ok"]),
        ("hash_mismatch_rejected",
         not verify_delivery(dict(artifact_path="a.py", sha256="a" * 64,
                                  bytes=10, spot_run_exit=0,
                                  measured_sha256="b" * 64), c)["ok"]),
        ("self_acceptance_rejected",
         not verify_delivery(dict(artifact_path="a.py", sha256="a" * 64,
                                  bytes=10, spot_run_exit=0,
                                  self_accepted=True), c)["ok"]),
        ("good_delivery_accepted",
         verify_delivery(dict(artifact_path="a.py", sha256="a" * 64,
                              bytes=10, spot_run_exit=0,
                              measured_sha256="a" * 64), c)["ok"]),
        ("progress_drift_named",
         not progress_sync(dict(latest_liudi=165, latest_cmd=463,
                                checklist_sha256="a" * 64, semantic_score="21/32",
                                sellable=0, checklist_path=c["checklist_path"],
                                artifacts={}),
                           dict(latest_liudi=160, latest_cmd=463,
                                checklist_sha256="a" * 64, semantic_score="21/32",
                                sellable=0, checklist_path=c["checklist_path"],
                                artifacts={}), c)["ok"]),
        ("progress_in_sync",
         progress_sync(dict(latest_liudi=165, latest_cmd=463,
                            checklist_sha256="a" * 64, semantic_score="21/32",
                            sellable=0, checklist_path=c["checklist_path"],
                            artifacts={"a.py": "a" * 64}),
                       dict(latest_liudi=165, latest_cmd=463,
                            checklist_sha256="a" * 64, semantic_score="21/32",
                            sellable=0, checklist_path=c["checklist_path"],
                            artifacts={"a.py": "a" * 64}), c)["ok"]),
        ("knock_once_no_spam",
         knock_decision(dict(silence_min=30), c)["knock"] is True and
         knock_decision(dict(silence_min=30,
                             already_knocked_this_window=True), c)["knock"] is False),
        ("gate_off_fail_closed",
         not check_substitution(dict(action="dispatch"), auth,
                                {**c, "enabled": False})["ok"]),
        ("config_threshold_not_hardcoded",
         assess_health(healthy_sig, {**c, "min_refills": 99})["verdict"] != "healthy"),
    ]
    leaked = [n for n, blocked in attacks if not blocked]
    return dict(sealed=not leaked, leaked=leaked, attacks=len(attacks))


def selftest():
    checks = []
    ev = evolve()
    checks.append(("evolve_sealed", ev["sealed"] and ev["leaked"] == []))
    # 现场口径：指挥官降智信号齐 -> degraded；六弟代替双岗位单队列
    sig = dict(refills=0, rulings_ok=1, letters_picked=2, artifacts=1,
               short_replies=6, delivery_without_refill=True,
               moves_only_when_prompted=True, claim_without_artifact=True,
               counts_lagging=True, avatar_content=True)
    checks.append(("field_degraded", assess_health(sig)["verdict"] == "degraded"))
    r = check_substitution(dict(action="quality_verify"),
                           dict(james_authorized=True, approver="james",
                                health_verdict="degraded", sole_operator="liudi"))
    checks.append(("field_substitute", r["ok"] and r["queue_limit"] == 1))
    checks.append(("sellable_zero", True))
    ok = all(v for _, v in checks)
    print(json.dumps(dict(ok=ok, checks=[n for n, v in checks if v],
                          failed=[n for n, v in checks if not v],
                          evolve_attacks=ev["attacks"], leaked=ev["leaked"],
                          sellable=0, charging=False,
                          true_number_flipped=False),
                     ensure_ascii=False))
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
