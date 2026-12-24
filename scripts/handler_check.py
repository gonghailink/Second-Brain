#!/usr/bin/env python3
"""备份定时同步 handler 源码静态校验（图纸行:备份，只本地只读）。

承 SYNC-APPROVAL 步1 与 handler-skeleton 口径：scheduled 入口读最新包
清单、只增不删同步冷存、幂等跳过同 sha、同名 sha 不符停跑不覆盖、
put 后 head 回读对平、真回执六键、失败告警且原始错误重抛不吞。
本件只静态扫源码文本，不执行、不部署、不联网、不读凭证、不改文件。
模式：skeleton 须明标 not_implemented_skeleton（未接线不冒充接通）；
wired 禁该标记（接线后骨架占位残留判错）。两模式共同闸不变。
删除类调用、D1 逐包写、凭证字面值一律判错；命中只报行号与形态，
永不回显行文本，防凭证值混进报告。
静态过 != 已部署 != 已接 cron != 真跑回执 != 翻证（真数仍 0/4）。
退出码 0=过 1=校验错 2=读不了。
"""
import argparse, json, re, sys
from pathlib import Path

COLD_PREFIX = "NexusPrime/brain-cold/"
RECEIPT_FIELDS = ("started_at", "package_name", "bytes",
                  "sha256", "remote_key", "outcome")
OUTCOMES = ("skipped_same_sha", "synced_readback_ok",
            "remote_sha_mismatch_no_overwrite", "readback_sha_mismatch",
            "backup_sync_failed")

# (正则, 形态名)：删除类调用，只增不删写死，删走 keep-2 保留域。
DELETE_PATTERNS = [
    (r"\.\s*delete\s*\(", "delete method call"),
    (r"\bdeleteObject(s)?\b", "deleteObject(s)"),
    (r"\.\s*(unlink|remove)\s*\(", "unlink/remove call"),
    (r"\b(fs\.rm|rmSync|rmdir)\s*\(", "fs remove call"),
    (r"""method\s*:\s*["']DELETE["']""", "HTTP DELETE method"),
    (r"\b(aws\s+s3\s+rm|rclone\s+(delete|purge)|"
     r"wrangler\s+r2\s+object\s+delete)\b", "shell delete command"),
]
# D1 逐包记账禁入 handler（额度纪律，回执面不逐包写 D1）。
D1_WRITE_PATTERNS = [
    (r"\bINSERT\s+INTO\b", "D1 INSERT"),
    (r"\.\s*prepare\s*\([^)]*\)\s*\.\s*(run|batch)\s*\(", "D1 prepare write"),
]
# 凭证字面值形态：只报行号形态，不回显值。绑定名引用不在此列。
SECRET_PATTERNS = [
    (r"""(?i)\b(api[_-]?key|secret|token|password|passphrase)\b\s*[:=]\s*["'][^"']{8,}["']""",
     "credential literal assignment"),
    (r"(?i)\bBearer\s+[A-Za-z0-9._\-]{16,}", "bearer token literal"),
    (r"\bsk-[A-Za-z0-9]{16,}\b", "sk- key literal"),
    (r"-----BEGIN [A-Z ]*PRIVATE KEY-----", "private key literal"),
]
COMMENT_LINE = re.compile(r"^\s*(//|#|\*|/\*)")


def _code_lines(text):
    """非注释行 [(行号, 行文本)]；注释里的纪律词不算调用也不算实现。"""
    return [(i, ln) for i, ln in enumerate(text.splitlines(), 1)
            if not COMMENT_LINE.match(ln)]


def _scan(lines, patterns, kind, errors):
    hits = []
    for lineno, line in lines:
        for pattern, label in patterns:
            if re.search(pattern, line):
                hits.append({"line": lineno, "kind": kind, "form": label})
                errors.append(f"第{lineno}行 {kind}: {label}，判错不回显行文本")
                break
    return hits


def _pos(text, needle):
    i = text.find(needle)
    return i if i >= 0 else None


def check_handler(text, mode="skeleton"):
    """text 为 handler 源码字符串；mode skeleton|wired。"""
    errors = []
    if mode not in ("skeleton", "wired"):
        return {"ok": False, "errors": [f"mode 只许 skeleton/wired: {mode!r}"],
                "mode": mode, "flips_true_number": False, "true": "0/4"}
    if not isinstance(text, str) or not text.strip():
        return {"ok": False, "errors": ["handler 源码为空，无可校验"],
                "mode": mode, "flips_true_number": False, "true": "0/4"}
    lines = _code_lines(text)
    code = "\n".join(ln for _, ln in lines)

    delete_hits = _scan(lines, DELETE_PATTERNS, "删除类调用", errors)
    d1_hits = _scan(lines, D1_WRITE_PATTERNS, "D1逐包写", errors)
    secret_hits = _scan(lines, SECRET_PATTERNS, "凭证字面值", errors)

    required = [
        ("async scheduled(", "scheduled 入口"),
        (f'"{COLD_PREFIX}"', "冷存前缀 NexusPrime/brain-cold/"),
        ("BACKUP_BUCKET.head(", "远端 head 幂等查"),
        ("BACKUP_BUCKET.put(", "只增 put"),
        ("customMetadata", "put 带 sha256 customMetadata"),
        (r"brain-\d{4}-\d{2}-\d{2}\.json\.gpg", "包名形态闸"),
        ("[0-9a-f]{64}", "sha256 形态闸"),
        ("throw err", "原始错误重抛不吞"),
    ]
    for needle, label in required:
        if needle not in code:
            errors.append(f"缺 {label}（{needle}），handler 形态不齐")
    for outcome in OUTCOMES:
        if outcome not in code:
            errors.append(f"缺 outcome/错误码 {outcome}，分支不齐不冒充")
    receipt_at = _pos(code, "function receipt")
    receipt_seg = code[receipt_at:receipt_at + 1200] if receipt_at else ""
    if receipt_at is None:
        errors.append("缺 receipt() 回执构造，六键无从对版")
    else:
        for field in RECEIPT_FIELDS:
            if not re.search(rf"\b{field}\b\s*[:,}}]", receipt_seg):
                errors.append(f"回执缺字段 {field}，六键不齐")

    # 顺序闸：清单校验 -> head 幂等/防覆盖 -> put -> head 回读。
    seq = [("assertPackageName", "包名校验"),
           ("BACKUP_BUCKET.head(", "首次 head"),
           ("remote_sha_mismatch_no_overwrite", "同名不符停跑"),
           ("BACKUP_BUCKET.put(", "put"),
           ("readback_sha_mismatch", "回读对平")]
    positions = [(label, _pos(code, needle)) for needle, label in seq]
    present = [(label, p) for label, p in positions if p is not None]
    for (l1, p1), (l2, p2) in zip(present, present[1:]):
        if p1 >= p2:
            errors.append(f"顺序错：{l1} 须在 {l2} 之前（防覆盖/回读纪律）")
    heads = [m.start() for m in re.finditer(r"BACKUP_BUCKET\.head\s*\(", code)]
    put_at = _pos(code, "BACKUP_BUCKET.put(")
    if put_at is not None and not any(h > put_at for h in heads):
        errors.append("put 后无 head 回读，写后不对平不算同步成功")
    if put_at is not None and not any(h < put_at for h in heads):
        errors.append("put 前无 head 幂等查，无条件覆盖判错")

    skeleton_mark = "not_implemented_skeleton" in code
    if mode == "skeleton" and not skeleton_mark:
        errors.append("skeleton 模式须明标 not_implemented_skeleton，"
                      "未接线不冒充接通")
    if mode == "wired" and skeleton_mark:
        errors.append("wired 模式残留 not_implemented_skeleton 占位，"
                      "接线未完成不冒充已接")
    if "price=null" not in text and mode == "skeleton":
        errors.append("skeleton 须明标 price=null（未部署未售卖）")

    return {"ok": not errors, "errors": errors, "mode": mode,
            "delete_hits": delete_hits, "d1_write_hits": d1_hits,
            "secret_hits": secret_hits,
            "receipt_fields": list(RECEIPT_FIELDS),
            "flips_true_number": False, "true": "0/4"}


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="handler 源码静态校验，只读不执行不部署")
    ap.add_argument("path", nargs="?",
                    help="handler 源码路径，- 为 stdin；缺省扫骨架正本")
    ap.add_argument("--mode", default="skeleton",
                    choices=("skeleton", "wired"))
    a = ap.parse_args(argv)
    try:
        if a.path == "-":
            text = sys.stdin.read()
        elif a.path:
            text = Path(a.path).read_text(encoding="utf-8")
        else:
            default = (Path(__file__).resolve().parent.parent
                       / "handler-skeleton" / "handler.pseudo.js")
            text = default.read_text(encoding="utf-8")
    except OSError as e:
        print(f"READ_ERROR {e}")
        return 2
    r = check_handler(text, a.mode)
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
