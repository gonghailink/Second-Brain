#!/usr/bin/env python3
"""CI 依赖缓存校验（图纸行:CI，只本地）。

与 version_check（版本/缓存提及）、runner_check（舰队实物）、
job_check（单 job）分工：本件专管一个 workflow 的依赖缓存面
——cache key 必须带 OS+生态+lockfile 哈希（不带哈希=依赖变了
还命中旧缓存，假绿温床）、restore-keys 必须是 key 的真前缀
（等于 key 或宽于生态前缀=串味）、缓存路径不得指向凭证目录
或整个工作区、总容量不超托管上限 10GB、7 天未访问判淘汰
风险 pending、fork PR 不许写缓存（投毒面）、exact 命中却
lockfile 已变更判错（命中与事实打架）、声明件数/总字节对版。
缓存对版 != 命中率达标 != CI 全绿 != 已授权 cancel/清缓存，
永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区,
  "caches": [{"id": "npm-linux", "ecosystem": "npm", "os": "linux",
    "key": "linux-npm-${{ hashFiles('package-lock.json') }}",
    "restore_keys": ["linux-npm-"],
    "paths": ["~/.npm"], "size_bytes": 123456,
    "last_accessed_at": ISO带时区, "hit": "exact|restore|miss",
    "lockfile_changed": false, "source": "push|pull_request|fork_pr",
    "writes_cache": true}],
  "declared_cache_count": int, "declared_total_bytes": int,
  "synthetic": false, "price": null}
退出 0 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime, timedelta
from pathlib import Path

ECOSYSTEMS = {"npm", "yarn", "pnpm", "pip", "cargo", "go",
              "maven", "gradle", "nuget", "bundler", "composer"}
OSES = {"linux", "windows", "macos"}
OS_ALIASES = {"ubuntu": "linux", "win": "windows", "mac": "macos",
              "osx": "macos", "darwin": "macos"}
HITS = {"exact", "restore", "miss"}
SOURCES = {"push", "pull_request", "fork_pr", "schedule",
           "workflow_dispatch"}
TOTAL_LIMIT_BYTES = 10 * 1024 ** 3
STALE_AFTER = timedelta(days=7)
HASH_RE = re.compile(r"hashFiles\s*\(")
ID_RE = re.compile(r"^[A-Za-z_][A-Za-z0-9_-]*$")
FORBIDDEN_PATH_PARTS = (".ssh", ".aws", ".gnupg", ".netrc",
                        "credentials", "id_rsa")
CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token", "authorization"}


def _time(value):
    if not isinstance(value, str) or not value.strip():
        return None
    try:
        dt = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo is not None else None


def _int(value):
    return isinstance(value, int) and not isinstance(value, bool)


def _has_credential(obj):
    if isinstance(obj, dict):
        return bool(CREDENTIAL_FIELDS & set(obj)) or any(
            _has_credential(v) for v in obj.values())
    if isinstance(obj, list):
        return any(_has_credential(v) for v in obj)
    return False


def check(receipt):
    base = {"ci_green": False, "cancel_authorized": False,
            "cache_clear_authorized": False, "price": None,
            "cache_count": None, "total_bytes": None,
            "hit_counts": None, "stale_caches": None}
    if not isinstance(receipt, dict):
        return dict(base, verdict="invalid",
                    errors=["receipt_not_object"], pending=[])
    if _has_credential(receipt):
        return dict(base, verdict="invalid",
                    errors=["credential_field_rejected"], pending=[])
    if receipt.get("price") is not None:
        return dict(base, verdict="invalid",
                    errors=["price_must_be_null"], pending=[])
    if receipt.get("synthetic"):
        return dict(base, verdict="synthetic_not_counted", errors=[],
                    pending=[])
    if receipt.get("ci_green") or receipt.get("cancel_authorized") \
            or receipt.get("cache_clear_authorized"):
        return dict(base, verdict="invalid",
                    errors=["claim_out_of_scope"], pending=[])

    errors, pending = [], []
    checked_at = _time(receipt.get("checked_at"))
    if checked_at is None:
        errors.append("checked_at_missing_or_no_timezone")

    caches = receipt.get("caches")
    if not isinstance(caches, list):
        errors.append("caches_missing")
        caches = []
    elif not caches:
        pending.append("caches_empty_not_evidence")

    seen_ids, seen_keys = set(), set()
    total_bytes = 0
    hit_counts = {"exact": 0, "restore": 0, "miss": 0}
    stale = []
    for cache in caches:
        if not isinstance(cache, dict):
            errors.append("cache_entry_not_object")
            continue
        cid = cache.get("id")
        if not isinstance(cid, str) or not ID_RE.match(cid):
            errors.append("cache_id_invalid:%s" % cid)
            continue
        if cid in seen_ids:
            errors.append("cache_id_duplicate:" + cid)
        seen_ids.add(cid)

        eco = cache.get("ecosystem")
        eco = eco.strip().lower() if isinstance(eco, str) else None
        if eco is None:
            pending.append("ecosystem_missing:" + cid)
        elif eco not in ECOSYSTEMS:
            errors.append("ecosystem_unknown:%s:%s" % (cid, eco))
        os_raw = cache.get("os")
        os_name = None
        if os_raw is None:
            pending.append("os_missing:" + cid)
        else:
            os_name = OS_ALIASES.get(str(os_raw).strip().lower(),
                                     str(os_raw).strip().lower())
            if os_name not in OSES:
                errors.append("os_unknown:%s:%s" % (cid, os_raw))
                os_name = None

        key = cache.get("key")
        if not isinstance(key, str) or not key.strip():
            pending.append("key_missing:" + cid)
            key = None
        else:
            key = key.strip()
            if key in seen_keys:
                errors.append("key_duplicate:" + cid)
            seen_keys.add(key)
            if not HASH_RE.search(key):
                errors.append("key_without_lockfile_hash:" + cid)
            lowered = key.lower()
            if os_name and os_name not in lowered \
                    and str(os_raw).strip().lower() not in lowered:
                pending.append("key_without_os:" + cid)
            if eco in ECOSYSTEMS and eco not in lowered:
                pending.append("key_without_ecosystem:" + cid)

        restore = cache.get("restore_keys")
        if restore is not None:
            if not isinstance(restore, list):
                errors.append("restore_keys_not_list:" + cid)
            else:
                for item in restore:
                    if not isinstance(item, str) or not item.strip():
                        errors.append("restore_key_invalid:" + cid)
                    elif key is not None:
                        item = item.strip()
                        if item == key:
                            errors.append(
                                "restore_key_equals_key:" + cid)
                        elif not key.startswith(item):
                            errors.append(
                                "restore_key_not_key_prefix:" + cid)
                        elif eco in ECOSYSTEMS and eco not in item.lower():
                            errors.append(
                                "restore_key_broader_than_ecosystem:"
                                + cid)

        paths = cache.get("paths")
        if not isinstance(paths, list) or not paths:
            pending.append("paths_missing:" + cid)
        else:
            for path in paths:
                if not isinstance(path, str) or not path.strip():
                    errors.append("path_invalid:" + cid)
                    continue
                p = path.strip()
                if p in (".", "./", "~", "~/", "/", "**", "./**"):
                    errors.append("path_whole_workspace:" + cid)
                if any(part in p for part in FORBIDDEN_PATH_PARTS):
                    errors.append("path_credential_dir:" + cid)

        size = cache.get("size_bytes")
        if size is None:
            pending.append("size_missing:" + cid)
        elif not _int(size) or size < 0:
            errors.append("size_invalid:" + cid)
        else:
            total_bytes += size

        accessed = _time(cache.get("last_accessed_at"))
        if cache.get("last_accessed_at") is None:
            pending.append("last_accessed_missing:" + cid)
        elif accessed is None:
            errors.append("last_accessed_invalid:" + cid)
        elif checked_at is not None:
            if accessed > checked_at:
                errors.append("last_accessed_in_future:" + cid)
            elif checked_at - accessed > STALE_AFTER:
                stale.append(cid)
                pending.append("cache_stale_eviction_risk:" + cid)

        hit = cache.get("hit")
        if hit is None:
            pending.append("hit_missing:" + cid)
        elif hit not in HITS:
            errors.append("hit_unknown:%s:%s" % (cid, hit))
        else:
            hit_counts[hit] += 1
            if hit == "exact" and cache.get("lockfile_changed") is True:
                errors.append(
                    "exact_hit_but_lockfile_changed:" + cid)
        if cache.get("lockfile_changed") is not None and not isinstance(
                cache.get("lockfile_changed"), bool):
            errors.append("lockfile_changed_not_bool:" + cid)

        source = cache.get("source")
        if source is not None and source not in SOURCES:
            errors.append("source_unknown:%s:%s" % (cid, source))
        writes = cache.get("writes_cache")
        if writes is not None and not isinstance(writes, bool):
            errors.append("writes_cache_not_bool:" + cid)
        elif source == "fork_pr" and writes is True:
            errors.append("fork_pr_cache_write_poisoning:" + cid)

    if total_bytes > TOTAL_LIMIT_BYTES:
        pending.append("total_over_hosted_limit_10gb")

    base.update(cache_count=len(seen_ids), total_bytes=total_bytes,
                hit_counts=hit_counts, stale_caches=sorted(stale))
    declared_count = receipt.get("declared_cache_count")
    if declared_count is not None and (not _int(declared_count)
                                       or declared_count != len(seen_ids)):
        errors.append("declared_cache_count_mismatch")
    declared_bytes = receipt.get("declared_total_bytes")
    if declared_bytes is not None and (not _int(declared_bytes)
                                       or declared_bytes != total_bytes):
        errors.append("declared_total_bytes_mismatch")

    errors, pending = sorted(set(errors)), sorted(set(pending))
    verdict = "invalid" if errors else "pending" if pending else "ok"
    return dict(base, verdict=verdict, errors=errors, pending=pending)


def main(argv=None):
    ap = argparse.ArgumentParser(description="CI 依赖缓存校验（只本地）")
    ap.add_argument("--fixture", help="缓存回执 JSON 路径")
    ap.add_argument("receipt", nargs="?", help="缓存回执 JSON 路径")
    args = ap.parse_args(argv)
    path = args.fixture or args.receipt
    if not path:
        print(json.dumps({"mode": "dry-run-no-network",
                          "ci_green": False,
                          "cancel_authorized": False, "price": None},
                         ensure_ascii=False))
        return 0
    try:
        receipt = json.loads(Path(path).read_text())
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable", "error": str(exc),
                          "ci_green": False, "price": None},
                         ensure_ascii=False))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "ok" else 1


if __name__ == "__main__":
    sys.exit(main())
