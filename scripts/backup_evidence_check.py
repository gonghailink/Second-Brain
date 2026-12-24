#!/usr/bin/env python3
"""备份证据包索引校验（图纸行:备份，只本地只读，永不联网/删除/解密）。

分工：proof_check 管单证呈报包判据，ledger_check 管四证总账，
backup_claim_check 管状态宣称句，backup_citation_check 管引用措辞；
本件专管「支撑四证的底层证据实物索引本身」——每件证据须有唯一
evidence_id、归属四证之一、种类、sha256、bytes、采集时刻、采集人
与来源引用，声明件数/总字节/覆盖证集必须与逐件派生对平。完整
证据包须四证全覆盖且每证至少两种不同证据种类（单张截图/单条
日志不冒充整证证据），同一 sha256 不得跨证/跨件复用冒充多份
证据，evidence_id 不得重复，采集时刻不倒流、不在未来。可选
--ledger 互证：总账须本身有效，pass 证的总账 evidence_sha256
必须在本包该证名下找得到，找不到即证据与总账漂移停手。证据包
完整 != 已翻证 != 已备份可恢复：flips_true_number 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空包明报无实物；
最新证据超 30 天（可调）明报 stale_evidence。bundle_hash 按规范
JSON 复算防索引后换件；凭证形态字段递归拒绝只报字段名不回显。
退出码 0 证据包完整且新鲜 / 1 无效·不完整·过期·合成·空 / 2 读不了。
入仓注意：落点须与 ledger_check/decision_check 同目录或同步改 import。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

import decision_check
import ledger_check

CST = timezone(timedelta(hours=8))
EVIDENCE_VERSION = 1
EVIDENCE_KIND = "backup-evidence-bundle"
PROOFS = ledger_check.PROOFS
KINDS = ("receipt", "log", "screenshot", "manifest", "readback",
         "approval")
COLLECTORS = ("deeprhys-chair", "liudi-seat", "sentinel")
MIN_KINDS_PER_PROOF = 2
MAX_ITEM_BYTES = 10 * 1024 ** 3
REQUIRED_KEYS = {"evidence_version", "kind", "bundle_id", "compiled_at",
                 "compiler", "items", "declared_item_count",
                 "declared_total_bytes", "declared_proofs_covered",
                 "synthetic", "bundle_hash"}
ITEM_KEYS = {"evidence_id", "proof", "kind", "sha256", "bytes",
             "captured_at", "collector", "source_ref"}
_ID_RE = re.compile(r"^backup-evidence-(\d{4}-\d{2}-\d{2})-([0-9a-z]{4,32})$")
_BUNDLE_RE = re.compile(r"^backup-bundle-(\d{4}-\d{2}-\d{2})-([0-9a-z]{4,32})$")
_SHA_RE = re.compile(r"^[0-9a-f]{64}$")


def _parse_dt(text):
    return decision_check._parse_dt(text)


def bundle_hash(rec):
    body = {k: v for k, v in rec.items() if k != "bundle_hash"} \
        if isinstance(rec, dict) else rec
    canon = json.dumps(body, ensure_ascii=False, sort_keys=True,
                       separators=(",", ":"))
    return hashlib.sha256(canon.encode("utf-8")).hexdigest()


def derive(items):
    covered = sorted({i["proof"] for i in items
                      if isinstance(i, dict) and i.get("proof") in PROOFS})
    total = sum(i["bytes"] for i in items
                if isinstance(i, dict)
                and isinstance(i.get("bytes"), int)
                and not isinstance(i.get("bytes"), bool))
    kinds = {p: sorted({i["kind"] for i in items
                        if isinstance(i, dict) and i.get("proof") == p
                        and i.get("kind") in KINDS}) for p in PROOFS}
    return covered, total, kinds


def check(rec, as_of=None, max_age_days=30, ledger=None):
    """校验证据包索引。ok=True 只算索引完整对平，不翻真数。"""
    as_of = as_of or datetime.now(CST)
    base = {"ok": False, "verdict": "invalid", "issues": [],
            "derived_item_count": 0, "derived_total_bytes": 0,
            "derived_proofs_covered": [], "missing_proofs": list(PROOFS),
            "true_number": "0/4", "flips_true_number": False,
            "price": None, "executed": False}
    if rec is None or rec == {}:
        base["verdict"] = "no_evidence"
        base["issues"] = ["无证据包实物，明报无实物不冒充已备证"]
        return base
    if not isinstance(rec, dict):
        base["issues"] = ["证据包须为 JSON 对象"]
        return base
    errors = []
    cred = decision_check._credential_fields(rec)
    if cred:
        errors.append(f"凭证形态字段拒绝（只报字段名）: {cred}")
    keys = set(rec)
    if keys != REQUIRED_KEYS:
        errors.append(f"字段集不对平 缺={sorted(REQUIRED_KEYS - keys)} "
                      f"多={sorted(keys - REQUIRED_KEYS)}")
    if rec.get("evidence_version") != EVIDENCE_VERSION:
        errors.append("evidence_version 须为 1")
    if rec.get("kind") != EVIDENCE_KIND:
        errors.append(f"kind 须为 {EVIDENCE_KIND}")
    if rec.get("synthetic") is not False:
        if rec.get("synthetic") is True:
            base["verdict"] = "synthetic"
            errors.append("synthetic 证据永不计真")
        else:
            errors.append("synthetic 须为 false")
    if rec.get("compiler") not in COLLECTORS:
        errors.append(f"compiler 须为 {COLLECTORS} 之一")
    compiled_at = _parse_dt(rec.get("compiled_at"))
    if compiled_at is None:
        errors.append("compiled_at 须带时区 ISO 时刻")
    elif compiled_at > as_of + timedelta(minutes=5):
        errors.append("compiled_at 在未来")
    bid = rec.get("bundle_id")
    m = _BUNDLE_RE.match(bid) if isinstance(bid, str) else None
    if not m:
        errors.append("bundle_id 须为 backup-bundle-<日期>-<4~32位小写标识>")
    elif compiled_at is not None \
            and m.group(1) != compiled_at.astimezone(CST).date().isoformat():
        errors.append("bundle_id 日期与 compiled_at 的 CST 日期不对平")
    if rec.get("bundle_hash") != bundle_hash(rec):
        errors.append("bundle_hash 与证据包规范 JSON 复算不对平（索引后换件）")

    items = rec.get("items")
    if not isinstance(items, list) or not items:
        errors.append("items 须为非空证据清单，空包不冒充已备证")
        items = items if isinstance(items, list) else []
    seen_ids, seen_sha = set(), set()
    prev_captured = None
    latest_captured = None
    for idx, item in enumerate(items):
        tag = f"items[{idx}]"
        if not isinstance(item, dict):
            errors.append(f"{tag} 须为 JSON 对象")
            continue
        if set(item) != ITEM_KEYS:
            errors.append(f"{tag} 字段集不对平 "
                          f"缺={sorted(ITEM_KEYS - set(item))} "
                          f"多={sorted(set(item) - ITEM_KEYS)}")
        eid = item.get("evidence_id")
        em = _ID_RE.match(eid) if isinstance(eid, str) else None
        if not em:
            errors.append(f"{tag}.evidence_id 须为 "
                          "backup-evidence-<日期>-<4~32位小写标识>")
        elif eid in seen_ids:
            errors.append(f"{tag}.evidence_id 重复，同一证据冒充多件停手")
        else:
            seen_ids.add(eid)
        if item.get("proof") not in PROOFS:
            errors.append(f"{tag}.proof 须为四证 {list(PROOFS)} 之一")
        if item.get("kind") not in KINDS:
            errors.append(f"{tag}.kind 须为 {KINDS} 之一")
        sha = item.get("sha256")
        if not (isinstance(sha, str) and _SHA_RE.match(sha)):
            errors.append(f"{tag}.sha256 须为 64 位小写哈希")
        elif sha in seen_sha:
            errors.append(f"{tag}.sha256 与他件重复，"
                          "同一证据冒充多份停手")
        else:
            seen_sha.add(sha)
        size = item.get("bytes")
        if not isinstance(size, int) or isinstance(size, bool) \
                or size <= 0 or size > MAX_ITEM_BYTES:
            errors.append(f"{tag}.bytes 须为 1..{MAX_ITEM_BYTES} 整数")
        captured = _parse_dt(item.get("captured_at"))
        if captured is None:
            errors.append(f"{tag}.captured_at 须带时区 ISO 时刻")
        else:
            if captured > as_of + timedelta(minutes=5):
                errors.append(f"{tag}.captured_at 在未来")
            if compiled_at is not None and captured > compiled_at:
                errors.append(f"{tag}.captured_at 晚于 compiled_at，"
                              "未采集先入包停手")
            if prev_captured is not None and captured < prev_captured:
                errors.append(f"{tag}.captured_at 倒流，索引须按采集序")
            if em and em.group(1) != captured.astimezone(CST).date().isoformat():
                errors.append(f"{tag}.evidence_id 日期与 captured_at "
                              "的 CST 日期不对平")
            prev_captured = captured
            if latest_captured is None or captured > latest_captured:
                latest_captured = captured
        if item.get("collector") not in COLLECTORS:
            errors.append(f"{tag}.collector 须为 {COLLECTORS} 之一")
        if not decision_check._real_text(item.get("source_ref"), 4):
            errors.append(f"{tag}.source_ref 须为真实来源引用（>=4字）")

    covered, total, kinds = derive(items)
    base["derived_item_count"] = len(items)
    base["derived_total_bytes"] = total
    base["derived_proofs_covered"] = covered
    base["missing_proofs"] = [p for p in PROOFS if p not in covered]
    if rec.get("declared_item_count") != len(items):
        errors.append(f"declared_item_count 与逐件派生 {len(items)} 不对平")
    if rec.get("declared_total_bytes") != total:
        errors.append(f"declared_total_bytes 与逐件派生 {total} 不对平")
    if rec.get("declared_proofs_covered") != covered:
        errors.append(f"declared_proofs_covered 与派生 {covered} 不对平，"
                      "覆盖不许注水/藏证")

    if ledger is not None:
        lr = ledger_check.check(ledger, as_of=as_of)
        if not lr["ok"]:
            errors.append(f"互证总账本身无效 verdict={lr['verdict']}")
        else:
            for proof in PROOFS:
                if lr["derived_current"].get(proof) != "pass":
                    continue
                latest = [e for e in ledger.get("entries", [])
                          if isinstance(e, dict)
                          and e.get("proof") == proof]
                want = latest[-1].get("evidence_sha256") if latest else None
                have = {i.get("sha256") for i in items
                        if isinstance(i, dict)
                        and i.get("proof") == proof}
                if want not in have:
                    errors.append(f"{proof} 总账 pass 证据不在本包该证名下，"
                                  "证据与总账漂移停手")

    incomplete = []
    for proof in PROOFS:
        if proof not in covered:
            incomplete.append(f"{proof} 无证据覆盖")
        elif len(kinds[proof]) < MIN_KINDS_PER_PROOF:
            incomplete.append(f"{proof} 只有 {kinds[proof]} 一种证据，"
                              f"须至少 {MIN_KINDS_PER_PROOF} 种不同种类")
    stale = latest_captured is not None \
        and as_of - latest_captured > timedelta(days=max_age_days)
    if errors:
        if base["verdict"] != "synthetic":
            base["verdict"] = "invalid"
        base["issues"] = errors
        return base
    if incomplete:
        base["verdict"] = "incomplete_coverage"
        base["issues"] = incomplete + ["证据不完整不冒充四证已备"]
        return base
    if stale:
        base["verdict"] = "stale_evidence"
        base["issues"] = [f"最新证据超 {max_age_days} 天，"
                          "明报过期不冒充现况"]
        return base
    base["ok"] = True
    base["verdict"] = "evidence_complete"
    base["issues"] = ["证据包完整只算索引对平，未翻证不冒充可恢复"]
    return base


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份证据包索引只读校验")
    ap.add_argument("path", nargs="?", help="证据包 JSON 路径，缺省查无实物")
    ap.add_argument("--ledger", help="四证总账 JSON 路径，可选互证")
    ap.add_argument("--max-age-days", type=int, default=30)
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
