#!/usr/bin/env python3
"""备份状态宣称校验（图纸行:备份，只本地只读，永不联网/删除/解密）。

分工：ledger_check 管四证总账本身，proof_check 管单证呈报包，
backup_citation_check 管引用某包时的状态措辞；本件专管「对外/对内
宣称四证现况的那句话本身」——宣称须恰列四证、逐证状态与 pass 数/
真数派生对平，pass 必带互不相同的证据哈希、非 pass 不得带哈希
冒充已过，宣称不得高于证据（overclaim）、也不得藏起已 pass
（underclaim 同样与总账漂移）。可选 --ledger 互证：总账须本身
有效、逐证最新状态与宣称逐字对平、pass 证据须等于总账该证最新
evidence、ledger_hash 须等于宣称引用的账本哈希，账本换代旧宣称
自动失效。audience=external 时额外闸：未四证全 pass 不得宣称
all_pass/restorable，措辞等级不得超派生。宣称有效 != 已翻证 !=
已备份可恢复：flips_true_number 恒 false，真数仍 0/4（派生只
对平不对现况背书），price=null；synthetic 永不计真，空宣称明报
无实物；宣称超 7 天（可调）明报 stale_claim。claim_hash 按规范
JSON 复算防宣称后改口；凭证形态字段递归拒绝只报字段名不回显。
退出码 0 宣称有效且新鲜 / 1 无效·过期·合成·空 / 2 读不了。
入仓注意：落点须与 ledger_check/decision_check 同目录或同步改 import。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

import decision_check
import ledger_check

CST = timezone(timedelta(hours=8))
CLAIM_VERSION = 1
CLAIM_KIND = "backup-status-claim"
PROOFS = ledger_check.PROOFS
STATUSES = ledger_check.STATUSES
CLAIMANTS = ("deeprhys-chair", "liudi-seat", "sentinel")
AUDIENCES = ("internal", "external")
WORDINGS = ("not_ready", "partial", "all_pass", "restorable")
REQUIRED_KEYS = {"claim_version", "kind", "claim_id", "claimed_at",
                 "claimant", "audience", "wording", "claimed_current",
                 "claimed_pass_count", "claimed_true_number",
                 "evidence_refs", "ledger_hash", "synthetic",
                 "claim_hash"}
_ID_RE = re.compile(r"^backup-claim-(\d{4}-\d{2}-\d{2})-([0-9a-z]{4,32})$")
_SHA_RE = re.compile(r"^[0-9a-f]{64}$")


def _parse_dt(text):
    return decision_check._parse_dt(text)


def claim_hash(rec):
    body = {k: v for k, v in rec.items() if k != "claim_hash"} \
        if isinstance(rec, dict) else rec
    canon = json.dumps(body, ensure_ascii=False, sort_keys=True,
                       separators=(",", ":"))
    return hashlib.sha256(canon.encode("utf-8")).hexdigest()


def derive_wording(current):
    passes = sum(1 for s in current.values() if s == "pass")
    if passes == len(PROOFS):
        return "all_pass"
    return "partial" if passes else "not_ready"


def check(rec, as_of=None, max_age_days=7, ledger=None):
    """校验状态宣称。ok=True 只算宣称与证据对平且新鲜，不翻真数。"""
    as_of = as_of or datetime.now(CST)
    base = {"ok": False, "verdict": "invalid", "issues": [],
            "derived_pass_count": 0, "derived_wording": None,
            "true_number": "0/4", "flips_true_number": False,
            "price": None, "executed": False}
    if rec is None or rec == {}:
        base["verdict"] = "no_claim"
        base["issues"] = ["无状态宣称实物，明报无实物不冒充已宣/已过"]
        return base
    if not isinstance(rec, dict):
        base["issues"] = ["宣称须为 JSON 对象"]
        return base
    errors = []
    cred = decision_check._credential_fields(rec)
    if cred:
        errors.append(f"凭证形态字段拒绝（只报字段名）: {cred}")
    keys = set(rec)
    if keys != REQUIRED_KEYS:
        errors.append(f"字段集不对平 缺={sorted(REQUIRED_KEYS - keys)} "
                      f"多={sorted(keys - REQUIRED_KEYS)}")
    if rec.get("claim_version") != CLAIM_VERSION:
        errors.append("claim_version 须为 1")
    if rec.get("kind") != CLAIM_KIND:
        errors.append(f"kind 须为 {CLAIM_KIND}")
    if rec.get("synthetic") is not False:
        if rec.get("synthetic") is True:
            base["verdict"] = "synthetic"
            errors.append("synthetic 宣称永不计真")
        else:
            errors.append("synthetic 须为 false")
    if rec.get("claimant") not in CLAIMANTS:
        errors.append(f"claimant 须为 {CLAIMANTS} 之一")
    if rec.get("audience") not in AUDIENCES:
        errors.append(f"audience 须为 {AUDIENCES} 之一")
    if rec.get("wording") not in WORDINGS:
        errors.append(f"wording 须为 {WORDINGS} 之一")
    claimed_at = _parse_dt(rec.get("claimed_at"))
    if claimed_at is None:
        errors.append("claimed_at 须带时区 ISO 时刻")
    elif claimed_at > as_of + timedelta(minutes=5):
        errors.append("claimed_at 在未来")
    cid = rec.get("claim_id")
    m = _ID_RE.match(cid) if isinstance(cid, str) else None
    if not m:
        errors.append("claim_id 须为 backup-claim-<日期>-<4~32位小写标识>")
    elif claimed_at is not None \
            and m.group(1) != claimed_at.astimezone(CST).date().isoformat():
        errors.append("claim_id 日期与 claimed_at 的 CST 日期不对平")
    if not (isinstance(rec.get("ledger_hash"), str)
            and _SHA_RE.match(rec["ledger_hash"])):
        errors.append("ledger_hash 须为 64 位小写哈希（宣称须锚定账本代）")
    if rec.get("claim_hash") != claim_hash(rec):
        errors.append("claim_hash 与宣称规范 JSON 复算不对平（宣称后改口）")

    current = rec.get("claimed_current")
    if not isinstance(current, dict) or set(current) != set(PROOFS):
        errors.append(f"claimed_current 须恰列四证 {list(PROOFS)}，"
                      "缺证/多证停手")
        current = current if isinstance(current, dict) else {}
    for proof in PROOFS:
        if proof in current and current[proof] not in STATUSES:
            errors.append(f"claimed_current.{proof} 须为 {STATUSES} 之一")
    passes = sum(1 for p in PROOFS if current.get(p) == "pass")
    base["derived_pass_count"] = passes
    derived = derive_wording(current)
    base["derived_wording"] = derived
    if rec.get("claimed_pass_count") != passes:
        errors.append(f"claimed_pass_count 与逐证派生 {passes} 不对平")
    if rec.get("claimed_true_number") != f"{passes}/4":
        errors.append(f"claimed_true_number 须为派生 {passes}/4，"
                      "真数不许宣称注水/藏证")
    wording = rec.get("wording")
    if wording == "restorable":
        errors.append("restorable 须四证全 pass 且另有恢复演练证据，"
                      "本宣称件永不背书可恢复")
    elif wording in WORDINGS and wording != derived:
        errors.append(f"wording={wording} 与派生 {derived} 不对平，"
                      "措辞不得高于证据也不得藏证")
    if rec.get("audience") == "external" and passes < len(PROOFS) \
            and wording in ("all_pass", "restorable"):
        errors.append("对外宣称未四证全 pass 不得称 all_pass/restorable")

    refs = rec.get("evidence_refs")
    if not isinstance(refs, dict) or set(refs) != set(PROOFS):
        errors.append("evidence_refs 须恰列四证")
        refs = refs if isinstance(refs, dict) else {}
    seen = set()
    for proof in PROOFS:
        ref = refs.get(proof)
        if current.get(proof) == "pass":
            if not (isinstance(ref, str) and _SHA_RE.match(ref)):
                errors.append(f"{proof} 宣称 pass 必须带 evidence 哈希")
            elif ref in seen:
                errors.append(f"{proof} evidence 与他证重复，"
                              "同一证据冒充多证停手")
            else:
                seen.add(ref)
        elif ref is not None:
            errors.append(f"{proof} 未 pass 不得带 evidence 哈希冒充已过")

    if ledger is not None:
        lr = ledger_check.check(ledger, as_of=as_of)
        if not lr["ok"]:
            errors.append(f"互证总账本身无效 verdict={lr['verdict']}")
        else:
            if rec.get("ledger_hash") != ledger.get("ledger_hash"):
                errors.append("宣称锚定的 ledger_hash 与总账不对平，"
                              "账本已换代旧宣称失效")
            for proof in PROOFS:
                if lr["derived_current"].get(proof) != current.get(proof):
                    errors.append(f"{proof} 宣称 {current.get(proof)} 与"
                                  f"总账最新 {lr['derived_current'].get(proof)}"
                                  " 不对平，over/underclaim 停手")
                if current.get(proof) == "pass":
                    latest = [e for e in ledger.get("entries", [])
                              if isinstance(e, dict)
                              and e.get("proof") == proof]
                    if not latest \
                            or latest[-1].get("evidence_sha256") != refs.get(proof):
                        errors.append(f"{proof} evidence 与总账最新条目不对平")

    stale = claimed_at is not None \
        and as_of - claimed_at > timedelta(days=max_age_days)
    if errors:
        if base["verdict"] != "synthetic":
            base["verdict"] = "invalid"
        base["issues"] = errors
        return base
    if stale:
        base["verdict"] = "stale_claim"
        base["issues"] = [f"宣称超 {max_age_days} 天，明报过期不冒充现况"]
        return base
    base["ok"] = True
    base["verdict"] = "claim_valid"
    if passes < len(PROOFS):
        base["issues"] = [f"宣称有效但四证未全过 {passes}/4，"
                          "未过不冒充可恢复"]
    return base


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份状态宣称只读校验")
    ap.add_argument("path", nargs="?", help="宣称 JSON 路径，缺省查无实物")
    ap.add_argument("--ledger", help="四证总账 JSON 路径，可选互证")
    ap.add_argument("--max-age-days", type=int, default=7)
    args = ap.parse_args(argv)
    rec = ledger = None
    try:
        if args.path:
            with open(args.path, encoding="utf-8") as fh:
                rec = json.load(fh)
        if args.ledger:
            with open(args.ledger, encoding="utf-8") as fh:
                ledger = json.load(fh)
    except (OSError, ValueError) as exc:
        print(json.dumps({"ok": False, "verdict": "unreadable",
                          "issues": [str(exc)], "true_number": "0/4",
                          "flips_true_number": False, "price": None},
                         ensure_ascii=False))
        return 2
    result = check(rec, max_age_days=args.max_age_days, ledger=ledger)
    print(json.dumps(result, ensure_ascii=False, sort_keys=True))
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
