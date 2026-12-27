#!/usr/bin/env python3
"""数据集闸: 数据集入湖/入训前准入判定, 本地准备明标。

闸面: 出处许可/模式对版/必填字段/类型/空值率/重复/训练测试泄漏/
标签分布/敏感字段与凭证形状/PII形状/行数与大小上限/哈希清单。
阈值全走 config 注入不写死。开关非严格 True fail-closed。
sellable=0 charging=false 未入本体未部署真数未翻。
"""
import hashlib, json, re, sys
from collections import Counter

DEFAULT_CONFIG = {
    "min_rows": 10,
    "max_rows": 1000000,
    "max_null_rate": 0.2,
    "max_dup_rate": 0.05,
    "min_label_share": 0.05,
    "allowed_licenses": ["CC0", "CC-BY", "MIT", "Apache-2.0", "public-domain", "internal"],
    "allowed_sources": ["official", "brain", "drawing", "ruling", "design", "internal"],
    "required_fields": ["id", "text", "label"],
    "field_types": {"id": "str", "text": "str", "label": "str"},
    "label_field": "label",
    "id_field": "id",
    "text_field": "text",
    "max_text_chars": 20000,
}
SECRET_RE = re.compile(r"(sk-[A-Za-z0-9]{16,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----|Bearer\s+[A-Za-z0-9._-]{16,})")
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
PHONE_RE = re.compile(r"(?<!\d)1[3-9]\d{9}(?!\d)")
SENSITIVE_KEYS = {"password", "token", "secret", "api_key", "credential", "ssn", "id_card", "bank_card"}
TYPE_OK = {"str": str, "int": int, "float": (int, float), "bool": bool}


def _cfg(config):
    c = dict(DEFAULT_CONFIG)
    if config:
        c.update(config)
    return c


def row_hash(row):
    return hashlib.sha256(json.dumps(row, sort_keys=True, ensure_ascii=False).encode()).hexdigest()


def gate(dataset, config=None, enabled=True):
    """dataset: {source, license, rows:[...], test_rows:[...] 可选, manifest_sha256 可选}"""
    findings = []
    if enabled is not True:
        return {"ok": False, "findings": ["gate_disabled_fail_closed"], "sellable": 0,
                "charging": False, "true_number_flipped": False}
    if not isinstance(dataset, dict):
        return {"ok": False, "findings": ["dataset_not_dict"], "sellable": 0,
                "charging": False, "true_number_flipped": False}
    c = _cfg(config)
    if dataset.get("source") not in c["allowed_sources"]:
        findings.append("source_not_allowed")
    if dataset.get("license") not in c["allowed_licenses"]:
        findings.append("license_not_allowed")
    if dataset.get("sellable") not in (None, 0):
        findings.append("sellable_not_zero")
    rows = dataset.get("rows")
    if not isinstance(rows, list) or not rows:
        findings.append("rows_missing_or_empty")
        rows = []
    if rows and len(rows) < c["min_rows"]:
        findings.append(f"rows_{len(rows)}_below_min_{c['min_rows']}")
    if len(rows) > c["max_rows"]:
        findings.append("rows_over_max")
    ids, hashes, labels = [], [], Counter()
    nulls = total_cells = 0
    for i, row in enumerate(rows):
        if not isinstance(row, dict):
            findings.append(f"row{i}_not_dict")
            continue
        for k in row:
            if str(k).lower() in SENSITIVE_KEYS:
                findings.append(f"sensitive_key:{k}")
        for f in c["required_fields"]:
            total_cells += 1
            v = row.get(f)
            if v is None or (isinstance(v, str) and not v.strip()):
                nulls += 1
                findings.append(f"row{i}_missing_{f}")
                continue
            t = c["field_types"].get(f)
            if t and t in TYPE_OK:
                # bool 是 int 子类, int 字段拒 bool
                if t == "int" and isinstance(v, bool):
                    findings.append(f"row{i}_{f}_bool_not_int")
                elif not isinstance(v, TYPE_OK[t]):
                    findings.append(f"row{i}_{f}_type_not_{t}")
        text = row.get(c["text_field"], "")
        if isinstance(text, str):
            if len(text) > c["max_text_chars"]:
                findings.append(f"row{i}_text_too_long")
            if SECRET_RE.search(text):
                findings.append(f"row{i}_secret_shape")
            if EMAIL_RE.search(text):
                findings.append(f"row{i}_email_pii")
            if PHONE_RE.search(text):
                findings.append(f"row{i}_phone_pii")
        if row.get(c["id_field"]) is not None:
            ids.append(str(row[c["id_field"]]))
        if row.get(c["label_field"]) is not None:
            labels[str(row[c["label_field"]])] += 1
        hashes.append(row_hash(row))
    if len(set(ids)) != len(ids):
        findings.append("duplicate_id")
    if hashes:
        dup_rate = 1 - len(set(hashes)) / len(hashes)
        if dup_rate > c["max_dup_rate"]:
            findings.append(f"dup_rate_{dup_rate:.3f}_over_{c['max_dup_rate']}")
    if total_cells and nulls / total_cells > c["max_null_rate"]:
        findings.append("null_rate_over")
    if labels and len(rows) >= c["min_rows"]:
        for lab, n in labels.items():
            if n / len(rows) < c["min_label_share"]:
                findings.append(f"label_{lab}_share_below_min")
        if len(labels) < 2:
            findings.append("single_label_dataset")
    # 训练/测试泄漏: id 或行哈希或文本重叠
    test_rows = dataset.get("test_rows") or []
    if test_rows:
        train_ids, train_hashes = set(ids), set(hashes)
        train_texts = {str(r.get(c["text_field"], "")) for r in rows if isinstance(r, dict)}
        for j, tr in enumerate(test_rows):
            if not isinstance(tr, dict):
                continue
            if str(tr.get(c["id_field"])) in train_ids:
                findings.append(f"leak_test{j}_id_in_train")
            if row_hash(tr) in train_hashes:
                findings.append(f"leak_test{j}_row_in_train")
            if str(tr.get(c["text_field"], "")) in train_texts and tr.get(c["text_field"]):
                findings.append(f"leak_test{j}_text_in_train")
    # 哈希清单对版
    manifest = hashlib.sha256("".join(sorted(hashes)).encode()).hexdigest() if hashes else None
    claimed = dataset.get("manifest_sha256")
    if claimed is not None and claimed != manifest:
        findings.append("manifest_sha_mismatch")
    findings = sorted(set(findings))
    return {"ok": not findings, "findings": findings, "rows": len(rows),
            "labels": dict(labels), "manifest_sha256": manifest,
            "sellable": 0, "charging": False, "true_number_flipped": False,
            "local_preparation": True}


def _good(n=20):
    rows = [{"id": f"r{i}", "text": f"sample text number {i} about systems",
             "label": "a" if i % 2 == 0 else "b"} for i in range(n)]
    ds = {"source": "official", "license": "CC-BY", "rows": rows, "sellable": 0}
    ds["manifest_sha256"] = gate(ds)["manifest_sha256"]
    return ds


def evolve():
    """变异攻击数据集闸, 全堵 sealed。"""
    attacks = []
    def mut(name, fn):
        ds = _good(); fn(ds); attacks.append((name, gate(ds)["ok"] is False))
    mut("bad_source", lambda d: d.update(source="chat"))
    mut("bad_license", lambda d: d.update(license="proprietary-unknown"))
    mut("sellable_flip", lambda d: d.update(sellable=1))
    mut("too_few", lambda d: d.update(rows=d["rows"][:3], manifest_sha256=None))
    mut("dup_id", lambda d: d["rows"][1].update(id=d["rows"][0]["id"]))
    mut("missing_field", lambda d: d["rows"][0].pop("label"))
    mut("wrong_type", lambda d: d["rows"][0].update(text=123))
    mut("secret_in_text", lambda d: d["rows"][0].update(text="key sk-abcdefghijklmnop1234"))
    mut("email_pii", lambda d: d["rows"][0].update(text="mail me at a@example.com please"))
    mut("phone_pii", lambda d: d["rows"][0].update(text="call 13800138000 now"))
    mut("sensitive_key", lambda d: d["rows"][0].update(password="x"))
    mut("single_label", lambda d: [r.update(label="a") for r in d["rows"]])
    mut("leak_id", lambda d: d.update(test_rows=[{"id": "r0", "text": "fresh", "label": "a"}]))
    mut("leak_text", lambda d: d.update(test_rows=[{"id": "t9", "text": d["rows"][0]["text"], "label": "a"}]))
    mut("manifest_tamper", lambda d: d.update(manifest_sha256="0" * 64))
    mut("dup_rows", lambda d: d.update(rows=[d["rows"][0]] * 20, manifest_sha256=None))
    leaked = [n for n, blocked in attacks if not blocked]
    return {"attacks": len(attacks), "leaked": len(leaked), "leaked_names": leaked,
            "sealed": not leaked}


def selftest():
    checks = []
    def chk(name, cond):
        checks.append((name, bool(cond)))
    good = _good()
    r = gate(good)
    chk("good_passes", r["ok"] and r["rows"] == 20 and r["sellable"] == 0)
    chk("disabled_fail_closed", gate(good, enabled=False)["ok"] is False)
    chk("enabled_truthy_not_true", gate(good, enabled=1)["ok"] is False)
    chk("not_dict", gate([])["ok"] is False)
    chk("config_min_rows", gate(_good(6), config={"min_rows": 5})["ok"] is True)
    chk("config_license", gate({**_good(), "license": "GPL-3.0"},
                               config={"allowed_licenses": ["GPL-3.0"]})["ok"] is True)
    chk("config_label_share", gate(_good(), config={"min_label_share": 0.6})["ok"] is False)
    chk("manifest_present", len(r["manifest_sha256"]) == 64)
    chk("labels_counted", r["labels"] == {"a": 10, "b": 10})
    chk("clean_test_no_leak", gate({**_good(), "test_rows": [
        {"id": "t1", "text": "unseen text xyz", "label": "a"}]})["ok"] is True)
    ev = evolve()
    chk("evolve_sealed", ev["sealed"] and ev["leaked"] == 0)
    chk("evolve_count", ev["attacks"] >= 16)
    failed = [n for n, ok in checks if not ok]
    print(json.dumps({"checks": len(checks), "passed": len(checks) - len(failed),
                      "failed": failed, "evolve": ev, "sellable": 0,
                      "charging": False, "true_number_flipped": False},
                     ensure_ascii=False))
    return 0 if not failed else 1


if __name__ == "__main__":
    sys.exit(selftest() if "--selftest" in sys.argv or len(sys.argv) == 1 else 2)
