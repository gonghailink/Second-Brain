#!/usr/bin/env python3
"""CI dependabot 配置声明校验（图纸行:CI，只本地）。

与 pin_check（uses 钉版）、version_check（版本声明）、
schedule_check（cron 触发）分工：本件专管 .github/dependabot.yml
的 updates 声明面——ecosystem 拼错则该生态永不更新且不报错、
同生态同目录重复声明互相覆盖、open-pull-requests-limit 为 0
等于关掉更新、insecure-external-code-execution: allow 让外部
代码在更新时执行（供应链面）、registry 引用未声明则更新静默失败。
dependabot 对版 != CI 全绿 != 已授权 cancel，永不联网。
合成永不计，凭证字段整单拒绝不回显。price=null。

输入 JSON：{"checked_at": ISO带时区,
  "registries": [{"name": "npm-private", "type": "npm-registry",
                  "url": "https://registry.example.com"}],
  "updates": [{"package_ecosystem": "github-actions",
               "directory": "/", "schedule_interval": "weekly",
               "open_pull_requests_limit": 5,
               "insecure_external_code_execution": "deny",
               "rebase_strategy": "auto",
               "versioning_strategy": "auto",
               "labels": ["dependencies"],
               "groups": [{"name": "minor", "patterns": ["*"]}],
               "ignore_dependency_names": [],
               "registries": []}],
  "declared_update_count": int, "declared_ecosystem_count": int,
  "declared_group_count": int,
  "synthetic": false, "price": null}
退出 0 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "secret_value", "credential", "token",
                     "authorization", "username"}
ECOSYSTEMS = {"bundler", "cargo", "composer", "devcontainers", "docker",
              "elm", "github-actions", "gitsubmodule", "gomod", "gradle",
              "hex", "maven", "npm", "nuget", "pip", "pub", "terraform",
              "uv", "dotnet-sdk", "julia", "swift", "conda"}
INTERVALS = {"daily", "weekly", "monthly"}
REBASE = {"auto", "disabled"}
VERSIONING = {"auto", "lockfile-only", "increase",
              "increase-if-necessary", "widen"}
REGISTRY_TYPES = {"composer-repository", "docker-registry",
                  "git", "hex-organization", "hex-repository",
                  "maven-repository", "npm-registry", "nuget-feed",
                  "python-index", "rubygems-server", "terraform-registry",
                  "cargo-registry", "pub-repository"}
MAX_PR_LIMIT = 25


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
    base = {"ci_green": False, "cancel_authorized": False, "price": None,
            "update_count": None, "ecosystem_count": None,
            "group_count": None, "ecosystems": None}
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
        return dict(base, verdict="synthetic_not_counted",
                    errors=[], pending=[])
    if receipt.get("ci_green") or receipt.get("cancel_authorized"):
        return dict(base, verdict="invalid",
                    errors=["claim_out_of_scope"], pending=[])

    errors, pending = [], []
    if _time(receipt.get("checked_at")) is None:
        errors.append("checked_at_missing_or_no_timezone")

    declared_registries = {}
    registries = receipt.get("registries", [])
    if registries is None:
        registries = []
    if not isinstance(registries, list):
        errors.append("registries_not_list")
        registries = []
    for idx, reg in enumerate(registries):
        where = "registry_" + str(idx)
        if not isinstance(reg, dict):
            errors.append("registry_not_object:" + where)
            continue
        name = reg.get("name")
        if not isinstance(name, str) or not name.strip():
            errors.append("registry_name_missing:" + where)
            continue
        name = name.strip()
        if name in declared_registries:
            errors.append("registry_name_duplicate:" + name)
        declared_registries[name] = reg
        if reg.get("type") not in REGISTRY_TYPES:
            errors.append("registry_type_unknown:" + name)
        url = reg.get("url")
        if not isinstance(url, str) or not url.startswith("https://"):
            errors.append("registry_url_not_https:" + name)

    updates = receipt.get("updates")
    if not isinstance(updates, list):
        errors.append("updates_missing")
        updates = []
    elif not updates:
        pending.append("updates_empty_not_evidence")

    seen_pairs = set()
    ecosystems = {}
    group_count = 0
    for idx, upd in enumerate(updates):
        where = "update_" + str(idx)
        if not isinstance(upd, dict):
            errors.append("update_not_object:" + where)
            continue
        eco = upd.get("package_ecosystem")
        if eco not in ECOSYSTEMS:
            errors.append("ecosystem_unknown_never_updates:"
                          + where + ":" + str(eco))
            eco = str(eco)
        else:
            ecosystems[eco] = ecosystems.get(eco, 0) + 1
        directory = upd.get("directory")
        if not isinstance(directory, str) or not directory.strip():
            errors.append("directory_missing:" + where)
            directory = "?"
        else:
            directory = directory.strip()
            if not directory.startswith("/"):
                errors.append("directory_not_rooted:" + eco
                              + ":" + directory)
            if ".." in directory.split("/") or "\\" in directory:
                errors.append("directory_traversal:" + eco
                              + ":" + directory)
            if eco == "github-actions" and directory != "/":
                errors.append("github_actions_directory_must_be_root:"
                              + directory)
        where = eco + ":" + directory
        pair = (eco, directory)
        if pair in seen_pairs:
            errors.append("update_pair_duplicate:" + where)
        seen_pairs.add(pair)

        interval = upd.get("schedule_interval")
        if interval not in INTERVALS:
            errors.append("schedule_interval_unknown:" + where
                          + ":" + str(interval))

        limit = upd.get("open_pull_requests_limit")
        if limit is not None:
            if not _int(limit) or limit < 0:
                errors.append("pr_limit_not_nonnegative_int:" + where)
            elif limit == 0:
                pending.append("pr_limit_zero_updates_disabled:"
                               + where)
            elif limit > MAX_PR_LIMIT:
                pending.append("pr_limit_flood:" + where)

        insecure = upd.get("insecure_external_code_execution")
        if insecure == "allow":
            errors.append("insecure_external_code_allow:" + where)
        elif insecure not in (None, "deny"):
            errors.append("insecure_value_unknown:" + where)

        rebase = upd.get("rebase_strategy")
        if rebase is not None and rebase not in REBASE:
            errors.append("rebase_strategy_unknown:" + where)
        elif rebase == "disabled":
            pending.append("rebase_disabled_stale_prs:" + where)

        versioning = upd.get("versioning_strategy")
        if versioning is not None and versioning not in VERSIONING:
            errors.append("versioning_strategy_unknown:" + where)

        labels = upd.get("labels", [])
        if labels is None:
            labels = []
        if not isinstance(labels, list) or not all(
                isinstance(x, str) and x.strip() for x in labels):
            errors.append("labels_invalid:" + where)
        elif len(set(labels)) != len(labels):
            errors.append("labels_duplicate:" + where)

        groups = upd.get("groups", [])
        if groups is None:
            groups = []
        if not isinstance(groups, list):
            errors.append("groups_not_list:" + where)
            groups = []
        group_names = set()
        for grp in groups:
            group_count += 1
            if not isinstance(grp, dict):
                errors.append("group_not_object:" + where)
                continue
            gname = grp.get("name")
            if not isinstance(gname, str) or not gname.strip():
                errors.append("group_name_missing:" + where)
                continue
            if gname in group_names:
                errors.append("group_name_duplicate:" + where
                              + ":" + gname)
            group_names.add(gname)
            patterns = grp.get("patterns")
            if not isinstance(patterns, list) or not patterns or not all(
                    isinstance(p, str) and p.strip() for p in patterns):
                errors.append("group_patterns_empty:" + where
                              + ":" + gname)

        ignores = upd.get("ignore_dependency_names", [])
        if ignores is None:
            ignores = []
        if not isinstance(ignores, list):
            errors.append("ignore_not_list:" + where)
        elif "*" in ignores:
            pending.append("ignore_all_dependencies:" + where)

        refs = upd.get("registries", [])
        if refs is None:
            refs = []
        if not isinstance(refs, list):
            errors.append("registry_refs_not_list:" + where)
        else:
            for ref in refs:
                if ref == "*":
                    if not declared_registries:
                        pending.append(
                            "registry_star_but_none_declared:" + where)
                elif ref not in declared_registries:
                    errors.append("registry_ref_undeclared:" + where
                                  + ":" + str(ref))

    base.update(update_count=len(updates),
                ecosystem_count=len(ecosystems),
                group_count=group_count,
                ecosystems={k: ecosystems[k] for k in sorted(ecosystems)})
    for field, actual in (
            ("declared_update_count", len(updates)),
            ("declared_ecosystem_count", len(ecosystems)),
            ("declared_group_count", group_count)):
        declared = receipt.get(field)
        if declared is not None and (not _int(declared)
                                     or declared != actual):
            errors.append(field + "_mismatch")

    errors, pending = sorted(set(errors)), sorted(set(pending))
    verdict = "invalid" if errors else "pending" if pending else "ok"
    return dict(base, verdict=verdict, errors=errors, pending=pending)


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="CI dependabot 配置声明校验（只本地）")
    ap.add_argument("--fixture", help="dependabot 回执 JSON 路径")
    ap.add_argument("receipt", nargs="?", help="dependabot 回执 JSON 路径")
    args = ap.parse_args(argv)
    path = args.fixture or args.receipt
    if not path:
        print(json.dumps({"mode": "dry-run-no-network", "ci_green": False,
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
