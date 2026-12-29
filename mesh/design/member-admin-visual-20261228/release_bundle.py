"""发布包/回滚演练（生产闸准备，本地推进，未部署）。

清单只有哈希、无可复现发布包与回滚校验，是放行前真缺口。本件：
- 只收具名正本清单 EXPECTED_ARTIFACTS(65 py)+EXPECTED_DOCS(4 md)，
  顶层多出未列 .py/.md 具名拒绝不静默入包、清单文件缺失具名拒绝
  不静默少包，样本 html/__pycache__/环境与秘密文件不入包；app.py
  RELEASE_ARTIFACTS 同源引用本清单，不双正本；
- 确定性 tar.gz（排序、mtime/uid/gid 归零），同内容同哈希；
- 包内 manifest 只记逻辑名/字节/sha256，六闸0/6、deploy_allowed恒False；
- verify 校验成员闭合与哈希，路径穿越/链接/多件少件具名拒绝；
- 成员秘密内容扫描：私钥/AWS/GitHub/OpenAI 式/Slack/Google/JWT/
  硬编码口令赋值具名拒绝，只记文件+种类、值永不回显（只拦秘密
  文件名挡不住硬编码值入包）；扫描干净不等于无秘密保证；
- verify 有界读入（包/成员数/单成员/解压总量上限，防解压炸弹），
  manifest 硬闸全核（format/entry_total/六闸/deployed/online/
  sellable/charging/purchasable/price/真数逐项照实，篡改具名拒绝），
  条目须恰三键、字节真整数、sha256 六十四位小写十六进制、按名排序；
- rollback 只做预览 applied=False，真回滚覆盖等掌舵人放行；
- sellable=0、charging=False、真数0/118，包齐不等于已部署/上线。
用法：python3 release_bundle.py build|verify|preview DEST.tar.gz
"""
import gzip
import hashlib
import io
import json
import os
import pathlib
import re
import sys
import tarfile

PREFIX = "member-admin-visual"
MANIFEST_NAME = "BUNDLE-MANIFEST.json"
ALLOW_SUFFIXES = {".py", ".md"}
DENY_NAMES = {".env", "credentials.json", "secrets.json"}
# 发布清单正本（骨架缺口6）：app.py RELEASE_ARTIFACTS 同源引用，
# 包成员须与本清单+文档恰好相等，多一件少一件都具名拒绝。
EXPECTED_ARTIFACTS = [
    "app.py", "verify.py", "member_overview.py", "prod_readback.py",
    "state_store.py", "audit_chain.py", "registration.py", "privacy.py",
    "password_reset.py", "email_verification.py", "cockpit_skeleton.py", "skeleton_router.py",
    "skeleton_mounts.py", "skeleton_lifecycle.py", "skeleton_permissions.py", "skeleton_input.py",
    "skeleton_skin_contract.py", "skeleton_events.py", "skeleton_ai_face.py", "skeleton_chat_mode.py",
    "skeleton_responsive.py", "skeleton_accessibility.py", "skeleton_i18n.py", "skeleton_restore.py",
    "skeleton_fault.py", "skeleton_offline.py", "skeleton_topbar.py", "skeleton_left_rail.py",
    "skeleton_right_rail.py", "skeleton_centre_stage.py", "skeleton_overlay.py", "formal_auth.py",
    "release_preflight.py", "persistence_backup.py", "release_bundle.py", "release_smoke.py",
    "runtime_guard.py", "client_ip.py", "connection_guard.py", "access_log.py",
    "readiness_probe.py", "drain_guard.py", "request_id.py", "error_guard.py",
    "metrics_guard.py", "rate_guard.py", "header_guard.py", "body_guard.py",
    "host_guard.py", "url_guard.py", "session_guard.py", "proto_guard.py",
    "csrf_guard.py", "expect_guard.py", "request_header_guard.py", "method_guard.py",
    "version_guard.py", "upgrade_guard.py", "encoding_guard.py", "forwarded_guard.py",
    "request_line_guard.py", "authz_header_guard.py", "conditional_guard.py", "integrity_guard.py",
    "accept_guard.py",
]
EXPECTED_DOCS = ["COCKPIT-BLUEPRINT.md", "README.md",
                 "REPORT.md", "SKELETON-ACCEPTANCE.md"]
EXPECTED_ENTRIES = EXPECTED_ARTIFACTS + EXPECTED_DOCS
# 有界校验上限（现包约3.3MB/最大成员约1MB，留足增长不留炸弹口）：
MAX_BUNDLE_BYTES = 16 * 1024 * 1024
MAX_MEMBERS = 256
MAX_MEMBER_BYTES = 4 * 1024 * 1024
MAX_TOTAL_BYTES = 16 * 1024 * 1024


def verify_limits():
    return {"max_bundle_bytes": MAX_BUNDLE_BYTES,
            "max_members": MAX_MEMBERS,
            "max_member_bytes": MAX_MEMBER_BYTES,
            "max_total_bytes": MAX_TOTAL_BYTES,
            "verification_bounded": True,
            "limits_are_deployment": False}


class BundleError(Exception):
    pass


# 秘密内容模式（骨架缺口6）：只拦 .env 等文件名，硬编码进 .py/.md
# 的真值照样入包外发。collect 入包前与 verify 验包时双扫，命中
# 具名 bundle_secret_content:<文件>:<种类>，值永不入错误/清单。
SECRET_PATTERNS = [
    ("private_key", (b"PRIVATE KEY",), re.compile(
        rb"-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----")),
    ("aws_access_key", (b"AKIA", b"ASIA"), re.compile(rb"\b(?:AKIA|ASIA)[0-9A-Z]{16}\b")),
    ("github_token", (b"ghp_", b"gho_", b"ghu_", b"ghs_", b"ghr_", b"github_pat_"), re.compile(
        rb"\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b"
        rb"|\bgithub_pat_[A-Za-z0-9_]{20,}\b")),
    ("api_key_sk", (b"sk-",), re.compile(rb"\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}\b")),
    ("slack_token", (b"xox",), re.compile(rb"\bxox[baprs]-[A-Za-z0-9-]{10,}\b")),
    ("google_api_key", (b"AIza",), re.compile(rb"\bAIza[0-9A-Za-z_-]{35}\b")),
    ("jwt", (b"eyJ",), re.compile(
        rb"\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}"
        rb"\.[A-Za-z0-9_-]{10,}\b")),
    ("hardcoded_credential_assignment", (b"password", b"passwd", b"api_key", b"api-key", b"apikey", b"secret", b"token"), re.compile(
        rb"(?i)\b(?:password|passwd|api[_-]?key|secret|token)"
        rb"\s*[:=]\s*[\"'][^\"'\s]{12,}[\"']")),
]


def secret_scan_kinds(data):
    # 字面量预筛：无标记不跑正则，发布页不被全量扫描拖超时；
    # 赋值模式大小写不敏感，标记查小写副本。
    lowered = None
    kinds = []
    for kind, markers, pat in SECRET_PATTERNS:
        if kind == "hardcoded_credential_assignment":
            if lowered is None:
                lowered = data.lower()
            haystack = lowered
        else:
            haystack = data
        if any(marker in haystack for marker in markers) \
                and pat.search(data):
            kinds.append(kind)
    return kinds


def secret_scan_summary(named_payloads):
    findings = [{"name": name, "kinds": kinds}
                for name, data in sorted(named_payloads.items())
                if (kinds := secret_scan_kinds(data))]
    return {"scanned_total": len(named_payloads),
            "patterns": [kind for kind, _m, _p in SECRET_PATTERNS],
            "findings": findings, "clean": not findings,
            "values_included": False,
            "scan_is_no_secret_guarantee": False}


def _base(base=None):
    return pathlib.Path(base) if base else pathlib.Path(__file__).resolve().parent


def bundle_closure(base=None, expected=None):
    """包成员与具名清单双向闭合：多出未列/清单缺失逐件具名。"""
    root = _base(base)
    want = list(EXPECTED_ENTRIES if expected is None else expected)
    on_disk = sorted(x.name for x in root.iterdir()
                     if x.is_file() and x.suffix in ALLOW_SUFFIXES) \
        if root.is_dir() else []
    return {"expected_total": len(want), "on_disk_total": len(on_disk),
            "unlisted_files": sorted(set(on_disk) - set(want)),
            "missing_expected": sorted(set(want) - set(on_disk)),
            "duplicate_expected": sorted(
                {x for x in want if want.count(x) > 1}),
            "closed": set(on_disk) == set(want)
            and len(want) == len(set(want)),
            "closure_is_deployment": False}


def collect(base=None, expected=None):
    root = _base(base)
    want = list(EXPECTED_ENTRIES if expected is None else expected)
    # 秘密文件先具名（.env.py 等），不被未列口径掩盖。
    for path in sorted(root.iterdir(), key=lambda p: p.name):
        if path.is_dir() or path.suffix not in ALLOW_SUFFIXES:
            continue
        if path.name in DENY_NAMES or path.name.startswith(".env"):
            raise BundleError("secret_file_in_allowlist:" + path.name)
    closure = bundle_closure(base, want)
    if closure["duplicate_expected"]:
        raise BundleError("bundle_expected_duplicate:"
                          + closure["duplicate_expected"][0])
    if closure["unlisted_files"]:
        raise BundleError("bundle_unlisted_file:"
                          + closure["unlisted_files"][0])
    if closure["missing_expected"]:
        raise BundleError("bundle_expected_missing:"
                          + closure["missing_expected"][0])
    rows = []
    for name in sorted(want):
        path = root / name
        if path.is_symlink() or not path.is_file():
            raise BundleError("bundle_source_not_regular:" + name)
        data = path.read_bytes()
        kinds = secret_scan_kinds(data)
        if kinds:
            raise BundleError(
                "bundle_secret_content:" + name + ":" + kinds[0])
        rows.append({"name": name, "bytes": len(data),
                     "sha256": hashlib.sha256(data).hexdigest(),
                     "_data": data})
    if not rows:
        raise BundleError("bundle_allowlist_empty")
    return rows


def _manifest(rows):
    entries = [{k: row[k] for k in ("name", "bytes", "sha256")}
               for row in rows]
    canonical = json.dumps(entries, sort_keys=True,
                           separators=(",", ":")).encode("utf-8")
    return {"format": 1, "entries": entries,
            "entry_total": len(entries),
            "bundle_id": hashlib.sha256(canonical).hexdigest(),
            "gates_passed": 0, "gates_total": 6,
            "deploy_allowed": False, "deployed": False, "online": False,
            "bundle_is_deployment": False, "sellable": 0,
            "charging": False, "purchasable": False, "price": None,
            "true_numbers": "0/118",
            "note": "本地发布包演练，部署等掌舵人放行"}


def status(base=None):
    rows = collect(base)
    manifest = _manifest(rows)
    return {"ok": True, "allowlist_total": len(rows),
            "expected_total": len(EXPECTED_ENTRIES),
            "bundle_closure": bundle_closure(base),
            "verify_limits": verify_limits(),
            "secret_scan": secret_scan_summary(
                {row["name"]: row["_data"] for row in rows}),
            "bundle_id": manifest["bundle_id"],
            "gates_passed": 0, "gates_total": 6,
            "deploy_allowed": False, "deployed": False,
            "bundle_is_deployment": False, "rollback_applied": False,
            "sellable": 0, "charging": False, "true_numbers": "0/118"}


def build_bundle(dest, base=None, expected=None):
    dest = pathlib.Path(dest)
    if not str(dest).endswith(".tar.gz"):
        raise BundleError("bundle_dest_must_be_tar_gz")
    if dest.exists() or dest.is_symlink():
        raise BundleError("bundle_dest_already_exists")
    if not dest.parent.is_dir():
        raise BundleError("bundle_dest_parent_missing")
    rows = collect(base, expected)
    manifest = _manifest(rows)
    manifest_data = json.dumps(manifest, ensure_ascii=False,
                               sort_keys=True, indent=2).encode("utf-8")
    members = [(MANIFEST_NAME, manifest_data)]
    members += [(row["name"], row["_data"]) for row in rows]
    tmp = dest.with_name(dest.name + ".tmp")
    if tmp.exists():
        raise BundleError("bundle_tmp_already_exists")
    try:
        with open(tmp, "wb") as raw:
            os.chmod(tmp, 0o600)
            with gzip.GzipFile(filename="", mode="wb", fileobj=raw,
                               compresslevel=9, mtime=0) as gz:
                with tarfile.open(fileobj=gz, mode="w") as tar:
                    for name, data in members:
                        info = tarfile.TarInfo(PREFIX + "/" + name)
                        info.size = len(data)
                        info.mtime = 0
                        info.uid = info.gid = 0
                        info.uname = info.gname = ""
                        info.mode = 0o600
                        tar.addfile(info, io.BytesIO(data))
        os.replace(tmp, dest)
        os.chmod(dest, 0o600)
    except BaseException:
        if tmp.exists():
            tmp.unlink()
        raise
    data = dest.read_bytes()
    return {"ok": True, "bundle_id": manifest["bundle_id"],
            "entry_total": len(rows), "bytes": len(data),
            "sha256": hashlib.sha256(data).hexdigest(),
            "gates_passed": 0, "deploy_allowed": False,
            "deployed": False, "bundle_is_deployment": False,
            "sellable": 0, "charging": False, "true_numbers": "0/118"}


def _read_bundle(path):
    path = pathlib.Path(path)
    if path.is_symlink() or not path.is_file():
        raise BundleError("bundle_missing")
    if path.stat().st_size > MAX_BUNDLE_BYTES:
        raise BundleError("bundle_too_large")
    try:
        with tarfile.open(path, "r:gz") as tar:
            members = tar.getmembers()
            if len(members) > MAX_MEMBERS:
                raise BundleError("bundle_too_many_members")
            payloads = {}
            total = 0
            for member in members:
                name = member.name
                if (name.startswith("/") or ".." in pathlib.PurePosixPath(name).parts
                        or member.issym() or member.islnk()
                        or not member.isfile()):
                    raise BundleError("bundle_member_unsafe:" + name)
                if not name.startswith(PREFIX + "/"):
                    raise BundleError("bundle_member_outside_prefix:" + name)
                short = name[len(PREFIX) + 1:]
                if "/" in short or short in payloads:
                    raise BundleError("bundle_member_duplicate_or_nested:" + short)
                if member.size < 0 or member.size > MAX_MEMBER_BYTES:
                    raise BundleError("bundle_member_too_large:" + short)
                total += member.size
                if total > MAX_TOTAL_BYTES:
                    raise BundleError("bundle_total_too_large")
                extracted = tar.extractfile(member)
                if extracted is None:
                    raise BundleError("bundle_member_unreadable:" + short)
                data = extracted.read(MAX_MEMBER_BYTES + 1)
                if len(data) > MAX_MEMBER_BYTES:
                    raise BundleError("bundle_member_too_large:" + short)
                if len(data) != member.size:
                    raise BundleError("bundle_member_size_mismatch:" + short)
                payloads[short] = data
    except BundleError:
        raise
    except Exception as exc:
        raise BundleError("bundle_unreadable:" + type(exc).__name__) from exc
    if MANIFEST_NAME not in payloads:
        raise BundleError("bundle_manifest_missing")
    manifest_data = payloads.pop(MANIFEST_NAME)
    kinds = secret_scan_kinds(manifest_data)
    if kinds:
        raise BundleError(
            "bundle_secret_content:" + MANIFEST_NAME + ":" + kinds[0])
    try:
        manifest = json.loads(manifest_data.decode("utf-8"))
    except Exception as exc:
        raise BundleError("bundle_manifest_invalid") from exc
    return manifest, payloads


def verify_bundle(path, expected=None):
    manifest, payloads = _read_bundle(path)
    if not isinstance(manifest, dict):
        raise BundleError("bundle_manifest_invalid")
    entries = manifest.get("entries")
    if not isinstance(entries, list) or not entries:
        raise BundleError("bundle_manifest_entries_invalid")
    # 硬闸全核：任一宣称与本地未部署口径不符即具名拒绝，
    # 不许包自称已部署/已上线/可售/已收费/真数已翻。
    if (type(manifest.get("format")) is not int
            or manifest.get("format") != 1
            or type(manifest.get("entry_total")) is not int
            or manifest.get("entry_total") != len(entries)
            or type(manifest.get("gates_passed")) is not int
            or manifest.get("gates_passed") != 0
            or type(manifest.get("gates_total")) is not int
            or manifest.get("gates_total") != 6
            or manifest.get("deploy_allowed") is not False
            or manifest.get("deployed") is not False
            or manifest.get("online") is not False
            or manifest.get("bundle_is_deployment") is not False
            or type(manifest.get("sellable")) is not int
            or manifest.get("sellable") != 0
            or manifest.get("charging") is not False
            or manifest.get("purchasable") is not False
            or manifest.get("price") is not None
            or manifest.get("true_numbers") != "0/118"):
        raise BundleError("bundle_gate_claim_invalid")
    entries_by_name = {}
    for entry in entries:
        name = entry.get("name") if isinstance(entry, dict) else None
        if (not isinstance(name, str)
                or pathlib.Path(name).suffix not in ALLOW_SUFFIXES
                or name in DENY_NAMES or name.startswith(".env")):
            raise BundleError("bundle_manifest_entry_not_allowlisted")
        if set(entry) != {"name", "bytes", "sha256"}:
            raise BundleError("bundle_manifest_entry_invalid:" + name)
        if (type(entry["bytes"]) is not int or entry["bytes"] < 0
                or entry["bytes"] > MAX_MEMBER_BYTES
                or not isinstance(entry["sha256"], str)
                or len(entry["sha256"]) != 64
                or any(c not in "0123456789abcdef"
                       for c in entry["sha256"])):
            raise BundleError("bundle_manifest_entry_invalid:" + name)
        if name in entries_by_name:
            raise BundleError("bundle_manifest_entry_duplicate:" + name)
        entries_by_name[name] = entry
    if [e["name"] for e in entries] != sorted(entries_by_name):
        raise BundleError("bundle_manifest_entries_not_sorted")
    if (not isinstance(manifest.get("bundle_id"), str)
            or len(manifest["bundle_id"]) != 64
            or any(c not in "0123456789abcdef"
                   for c in manifest["bundle_id"])):
        raise BundleError("bundle_id_invalid")
    if set(payloads) != set(entries_by_name):
        raise BundleError("bundle_member_closure_mismatch")
    want = list(EXPECTED_ENTRIES if expected is None else expected)
    if set(entries_by_name) != set(want):
        extra = sorted(set(entries_by_name) - set(want))
        missing = sorted(set(want) - set(entries_by_name))
        raise BundleError(
            "bundle_expected_closure_mismatch:"
            + ",".join("unlisted=" + x for x in extra)
            + ("," if extra and missing else "")
            + ",".join("missing=" + x for x in missing))
    for name, entry in entries_by_name.items():
        data = payloads[name]
        if len(data) != entry.get("bytes"):
            raise BundleError("bundle_entry_bytes_mismatch:" + name)
        if hashlib.sha256(data).hexdigest() != entry.get("sha256"):
            raise BundleError("bundle_entry_hash_mismatch:" + name)
    rebuilt = _manifest([{"name": e["name"], "bytes": e["bytes"],
                           "sha256": e["sha256"]} for e in entries])
    if manifest.get("bundle_id") != rebuilt["bundle_id"]:
        raise BundleError("bundle_id_mismatch")
    scan = secret_scan_summary(payloads)
    if not scan["clean"]:
        first = scan["findings"][0]
        raise BundleError("bundle_secret_content:" + first["name"]
                          + ":" + first["kinds"][0])
    return {"ok": True, "verified": True, "secret_scan": scan,
            "bundle_id": manifest["bundle_id"],
            "entry_total": len(entries), "gates_passed": 0,
            "verify_limits": verify_limits(),
            "deploy_allowed": False, "deployed": False,
            "bundle_is_deployment": False, "sellable": 0,
            "charging": False, "true_numbers": "0/118"}


def rollback_preview(path, target=None):
    verified = verify_bundle(path)
    manifest, _payloads = _read_bundle(path)
    root = _base(target)
    targets = {}
    for entry in manifest["entries"]:
        dest = root / entry["name"]
        targets[entry["name"]] = {
            "exists": dest.is_file(),
            "would_overwrite": dest.is_file(),
            "same_hash": bool(dest.is_file() and hashlib.sha256(
                dest.read_bytes()).hexdigest() == entry["sha256"])}
    return {"ok": True, "verified": verified["verified"],
            "bundle_id": verified["bundle_id"], "targets": targets,
            "applied": False, "executed": False,
            "rollback_requires_helmsman_release": True,
            "gates_passed": 0, "deploy_allowed": False,
            "deployed": False, "sellable": 0, "charging": False,
            "true_numbers": "0/118"}


def main(argv=None):
    argv = sys.argv[1:] if argv is None else argv
    if len(argv) != 2 or argv[0] not in ("build", "verify", "preview"):
        print("用法: release_bundle.py build|verify|preview DEST.tar.gz")
        return 2
    try:
        if argv[0] == "build":
            result = build_bundle(argv[1])
        elif argv[0] == "verify":
            result = verify_bundle(argv[1])
        else:
            result = rollback_preview(argv[1])
    except BundleError as exc:
        print("具名拒绝:", exc, "（本地演练，未部署，sellable=0，真数0/118）")
        return 2
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
