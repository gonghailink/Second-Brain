"""生产接通十: user-data-sovereignty SOCK-17 接真实用户层文件清单(只读元数据)。

只读 ~/workspace/user 下真实文件,逐件复算 bytes+sha256 后以元数据记录
(相对路径/字节/哈希/后缀)喂骨架用户层;live-result 只出分类计数,
不输出文件名/路径/哈希,不读文件内容进结果,不外发、不删除真实文件。
平台/管理员读他人原始恒拒;脱敏聚合默认同意关、最小群 50 不满恒拒。
"""
import collections
import hashlib
import json
import pathlib
import sys

ROOT = pathlib.Path.home() / "workspace/brain-maintenance/realwork-20261222"
sys.path.insert(0, str(ROOT / "user-data-sovereignty-skeleton"))
from sovereignty import Denied, Sovereignty  # noqa: E402

USER_DIR = pathlib.Path.home() / "workspace/user"
OWNER = "helmsman"


def category_of(path):
    suffix = path.suffix.lower().lstrip(".")
    return f"user_files_{suffix or 'none'}"


def scan_user_files(user_dir=USER_DIR):
    files = sorted(p for p in pathlib.Path(user_dir).rglob("*") if p.is_file())
    records = []
    for p in files:
        data = p.read_bytes()
        records.append({
            "relpath": str(p.relative_to(user_dir)),
            "bytes": len(data),
            "sha256": hashlib.sha256(data).hexdigest(),
            "category": category_of(p),
        })
    return records


def completed_production_dirs(root=ROOT):
    """以交付 MD 落地为已实证口径,数 production-connect-* 完成件。"""
    done = []
    for d in sorted(root.glob("production-connect-*")):
        if d.name == "production-connect-tenth":
            continue
        if list(d.glob("PRODUCTION-CONNECT-*.md")):
            done.append(d.name)
    return done


def run(user_dir=USER_DIR):
    records = scan_user_files(user_dir)
    sov = Sovereignty()
    for r in records:
        sov.put(OWNER, OWNER, r["category"], r)

    categories = {}
    for cat in sorted({r["category"] for r in records}):
        rows = sov.read_raw(OWNER, OWNER, cat)
        categories[cat] = {"files": len(rows), "bytes": sum(x["bytes"] for x in rows)}

    exported = sov.export(OWNER, OWNER, "download")
    export_summary = {
        cat: {"files": len(rows), "bytes": sum(x["bytes"] for x in rows)}
        for cat, rows in sorted(exported.items())
    }

    def denied(fn):
        try:
            fn()
        except Denied as e:
            return str(e)
        return "NOT_DENIED"

    first_cat = sorted(categories)[0] if categories else "user_files_none"
    denied_map = {
        "platform_read_raw": denied(lambda: sov.read_raw("platform", OWNER, first_cat)),
        "admin_read_raw": denied(lambda: sov.read_raw("admin", OWNER, first_cat)),
        "other_export": denied(lambda: sov.export("platform", OWNER, "download")),
        "bad_destination": denied(lambda: sov.export(OWNER, OWNER, "platform_store")),
        "other_put": denied(lambda: sov.put("platform", OWNER, first_cat, {"x": 1})),
        "other_delete": denied(lambda: sov.delete("admin", OWNER, first_cat)),
        "aggregate_default_off": denied(lambda: sov.aggregate(first_cat)),
    }
    # 本人逐类同意后仍不满最小群 50,聚合恒拒,不冒充行业数据已成
    sov.set_consent(OWNER, OWNER, first_cat, True)
    denied_map["aggregate_below_min_group"] = denied(lambda: sov.aggregate(first_cat))

    # 删除权只在临时分类实测,不碰真实文件
    sov.put(OWNER, OWNER, "temp_probe", {"probe": True})
    sov.delete(OWNER, OWNER, "temp_probe")
    temp_delete_ok = sov.read_raw(OWNER, OWNER, "temp_probe") == []

    done_before = completed_production_dirs()
    return {
        "skeleton": "user-data-sovereignty SOCK-17",
        "user_files": len(records),
        "total_bytes": sum(r["bytes"] for r in records),
        "categories": categories,
        "export_categories": export_summary,
        "export_files": sum(v["files"] for v in export_summary.values()),
        "export_bytes": sum(v["bytes"] for v in export_summary.values()),
        "denied": denied_map,
        "consent_category": first_cat,
        "temp_delete_ok": temp_delete_ok,
        "audit_entries": len(sov.audit_log()),
        "completed_dirs_before_this": done_before,
        "evidenced_connected_after_this": len(done_before) + 1,
        "total_sockets": 20,
        "deployed": 0,
        "production_ui_connected": 0,
        "sellable": 0,
    }


if __name__ == "__main__":
    result = run()
    out = pathlib.Path(__file__).parent / "live-result.json"
    out.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(result, ensure_ascii=False))
