#!/usr/bin/env python3
"""双账检查: token变化 x 实物增量 x 在制重活线, 每2小时对一次.
实数锚 2026-12-27 12:02 检查点: 额外额度已用12.0%, 剩270亿;
免费额度剩100%, 17:14刷新. 额外token平时不动, 动必有据动了必报.
判定: token平且无实物满窗=空转警报换线补单; token烧无实物=打转换结构;
心跳/看信/转报不算开发, 重活只认代码/测试/截图/采集源/生产回读实物;
件数不进验收. CF读写80/90/95压顶. 本地准备明标, 真数未翻.
"""
import hashlib, json

DEFAULTS = {"window_hours": 2.0, "warn_pct": 80.0, "slow_pct": 90.0,
            "stop_pct": 95.0, "flat_token_eps": 0}
ARTIFACT_KINDS = ("code", "test", "screenshot", "source", "prod_readback")
NON_WORK = ("heartbeat", "mail_check", "relay", "report_only", "piece_count")


def _sha(s):
    return hashlib.sha256(str(s).encode()).hexdigest()


def _num(x):
    return isinstance(x, (int, float)) and not isinstance(x, bool) and x == x


def snapshot_ok(s):
    """快照须带时刻+额外已用%+额外剩余+免费剩余%+刷新时刻, 缺一待补."""
    if not isinstance(s, dict):
        return False
    if not s.get("ts_bj") or not s.get("free_reset_bj"):
        return False
    if not (_num(s.get("extra_used_pct")) and 0 <= s["extra_used_pct"] <= 100):
        return False
    if not (_num(s.get("extra_remaining")) and s["extra_remaining"] >= 0):
        return False
    if not (_num(s.get("free_remaining_pct"))
            and 0 <= s["free_remaining_pct"] <= 100):
        return False
    return True


def implied_extra_total(s):
    """由已用%与剩余反推额外总额, 只作对账参考不冒充官方数."""
    if not snapshot_ok(s) or s["extra_used_pct"] >= 100:
        return None
    return round(s["extra_remaining"] / (1 - s["extra_used_pct"] / 100.0))


def cap_level(pct, cfg=None):
    """CF/额度压顶档: 80预警 90降速 95停非必要, 阈值走config不写死."""
    c = {**DEFAULTS, **(cfg or {})}
    if not _num(pct):
        return "待补"
    if pct >= c["stop_pct"]:
        return "stop_nonessential"
    if pct >= c["slow_pct"]:
        return "slow_down"
    if pct >= c["warn_pct"]:
        return "warn"
    return "normal"


def real_artifacts(items):
    """只认真活实物种类且带路径或提交号; 心跳看信转报件数不算."""
    out = []
    for it in items or []:
        if not isinstance(it, dict):
            continue
        if it.get("kind") in ARTIFACT_KINDS and (it.get("path") or it.get("commit")):
            out.append(it)
    return out


def check(prev, curr, artifacts=None, lines_in_progress=0,
          hours_elapsed=None, cfg=None):
    """双账对账: 上一检查点->本检查点 token变化对实物增量."""
    c = {**DEFAULTS, **(cfg or {})}
    base = {"local_preparation": True, "sellable": 0, "charging": False,
            "true_number_flipped": False}
    if not snapshot_ok(prev) or not snapshot_ok(curr):
        return {**base, "ok": False, "verdict": "待补",
                "reason": "快照缺格或坏输入, 不垫数"}
    if not _num(hours_elapsed) or hours_elapsed < 0:
        return {**base, "ok": False, "verdict": "待补",
                "reason": "窗时长缺失"}
    # token变化: 额外剩余减少=烧了; 免费剩余减少=烧了. 刷新回升单独标.
    extra_burn = prev["extra_remaining"] - curr["extra_remaining"]
    free_burn_pct = prev["free_remaining_pct"] - curr["free_remaining_pct"]
    refreshed = free_burn_pct < 0 or extra_burn < 0
    token_burned = (extra_burn > c["flat_token_eps"]) or (free_burn_pct > 0)
    token_flat = not token_burned and not refreshed
    real = real_artifacts(artifacts)
    full_window = hours_elapsed >= c["window_hours"]
    missing = []
    if token_flat and not real and full_window:
        verdict = "空转警报"          # 平且无实物满2小时: 当场换线补单
        missing.append("refill_real_work_or_waiting_sign")
    elif token_burned and not real and full_window:
        verdict = "烧而无物"          # 烧token无实物: 打转换结构
        missing.append("artifact_evidence_or_restructure")
    elif real:
        verdict = "烧而有物" if token_burned else "有物待对账"
    elif not full_window:
        verdict = "窗未满待对"
    else:
        verdict = "待补"
        missing.append("artifact_or_blocker")
    # 额外token动了必报: 额外剩余减少须带依据
    if extra_burn > 0 and not curr.get("extra_use_reason"):
        missing.append("extra_token_use_reason")
    # 在制线: 无线且无实物须挂等牌明说等什么, 不凑数
    if lines_in_progress == 0 and not real and not curr.get("waiting_sign"):
        missing.append("waiting_sign_when_no_lines")
    return {**base, "ok": True, "verdict": verdict, "missing": missing,
            "extra_used_pct": curr["extra_used_pct"],
            "extra_remaining": curr["extra_remaining"],
            "extra_burn": extra_burn,
            "free_remaining_pct": curr["free_remaining_pct"],
            "free_reset_bj": curr["free_reset_bj"],
            "free_burn_pct": round(free_burn_pct, 4),
            "refreshed": refreshed, "token_burned": token_burned,
            "token_flat": token_flat, "hours_elapsed": hours_elapsed,
            "real_artifact_count": len(real),
            "lines_in_progress": lines_in_progress,
            "cap_level_extra": cap_level(curr["extra_used_pct"], cfg),
            "implied_extra_total": implied_extra_total(curr),
            "next_step": None if not missing else f"补{missing[0]}",
            "case_sha": _sha(json.dumps(
                [prev, curr, artifacts], sort_keys=True,
                ensure_ascii=False, default=str))[:16]}


def anchor_1202():
    """12:02检查点锚: 额外12.0%剩270亿, 免费100%剩, 17:14刷新."""
    return {"ts_bj": "2026-12-27T12:02:00+08:00", "extra_used_pct": 12.0,
            "extra_remaining": 27_000_000_000, "free_remaining_pct": 100.0,
            "free_reset_bj": "2026-12-27T17:14:00+08:00"}


def selftest():
    n = ok = 0

    def t(cond):
        nonlocal n, ok
        n += 1
        ok += bool(cond)

    a = anchor_1202()
    t(snapshot_ok(a))
    t(implied_extra_total(a) == round(27_000_000_000 / 0.88))
    t(cap_level(12.0) == "normal" and cap_level(80) == "warn")
    t(cap_level(90) == "slow_down" and cap_level(95) == "stop_nonessential")
    t(cap_level(85, {"warn_pct": 70, "slow_pct": 82, "stop_pct": 99})
      == "slow_down")                                   # 阈值走config
    prev = {**a, "ts_bj": "2026-12-27T10:02:00+08:00"}
    # 烧而有物: 免费烧5% + 代码实物
    curr = {**a, "free_remaining_pct": 95.0}
    r = check(prev, curr, [{"kind": "code", "path": "scripts/x.py"}],
              lines_in_progress=3, hours_elapsed=2.0)
    t(r["verdict"] == "烧而有物" and r["missing"] == [])
    # 空转: token平无实物满2小时
    r = check(prev, a, [], lines_in_progress=0, hours_elapsed=2.0)
    t(r["verdict"] == "空转警报")
    t("waiting_sign_when_no_lines" in r["missing"])     # 无线须挂等牌
    r = check(prev, {**a, "waiting_sign": "等指挥官判分"}, [],
              lines_in_progress=0, hours_elapsed=2.0)
    t("waiting_sign_when_no_lines" not in r["missing"])
    # 烧而无物: 只有心跳看信不算实物
    r = check(prev, curr, [{"kind": "heartbeat", "path": "hb.json"},
                           {"kind": "piece_count", "path": "n.txt"}],
              lines_in_progress=2, hours_elapsed=2.0)
    t(r["verdict"] == "烧而无物" and r["real_artifact_count"] == 0)
    # 实物无路径无提交不算
    r = check(prev, curr, [{"kind": "code"}], 2, 2.0)
    t(r["real_artifact_count"] == 0)
    # 窗未满不误报空转
    r = check(prev, a, [], lines_in_progress=1, hours_elapsed=0.5)
    t(r["verdict"] == "窗未满待对")
    # 额外token动了无依据必报
    curr2 = {**a, "extra_remaining": 26_000_000_000, "extra_used_pct": 15.0}
    r = check(prev, curr2, [{"kind": "test", "commit": "abc123"}], 2, 2.0)
    t("extra_token_use_reason" in r["missing"])
    r = check(prev, {**curr2, "extra_use_reason": "语义判分"}, 
              [{"kind": "test", "commit": "abc123"}], 2, 2.0)
    t("extra_token_use_reason" not in r["missing"])
    # 刷新回升不算烧
    prev3 = {**a, "free_remaining_pct": 20.0}
    r = check(prev3, a, [{"kind": "prod_readback", "path": "r.md"}], 1, 2.0)
    t(r["refreshed"] is True and r["token_burned"] is False)
    # 坏输入待补不垫数
    t(check({}, a, [], 1, 2.0)["verdict"] == "待补")
    t(check(prev, {**a, "extra_used_pct": 120}, [], 1, 2.0)["ok"] is False)
    t(check(prev, a, [], 1, None)["ok"] is False)
    t(check(prev, a, [], 1, 2.0)["sellable"] == 0)
    print(f"dualcheck_code selftest {ok}/{n}")
    return ok == n


if __name__ == "__main__":
    raise SystemExit(0 if selftest() else 1)
