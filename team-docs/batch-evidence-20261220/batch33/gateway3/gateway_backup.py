"""Gateway backup 3: local export core prototype.

Implements batch31 spec locally: table grading, column redaction with
fingerprints, high-entropy leak scan, manifest, mutation gate, idempotent pack.
No production access, no credential values: callers inject rows; secrets in
rows are redacted before anything is written.
"""
import hashlib, json, re

GRADES = {
 "A": "providers models model_routes model_surfaces model_tags route_pools mcp_servers mcp_server_items system_config cron_jobs users admin_users admin_roles admin_role_permissions oauth_apps oauth_clients mesh_threads".split(),
 "B": "api_keys provider_api_keys admin_api_keys mesh_seat_credentials oauth_access_tokens".split(),
 "C": "admin_sessions oauth_authorization_requests mesh_presence route_pool_sticky_bindings".split(),
 "D": "api_key_request_logs cron_run_logs user_audit_logs admin_rbac_audit admin_rbac_revision mesh_events mesh_docs mesh_doc_receipts mesh_event_status".split(),
 "E": "model_routes__kind providers__kind route_pool_sticky_bindings__kind".split(),
}
TABLE_GRADE = {t: g for g, ts in GRADES.items() for t in ts}
SENSITIVE = re.compile(r"api_key|token|secret|password|credential|private", re.I)
# long base64/hex runs or known key prefixes; fingerprints (12 hex) stay below threshold
LEAK = re.compile(r"(sk-[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{16,}|[A-Fa-f0-9]{40,}|[A-Za-z0-9+/=_-]{48,})")

class BackupError(Exception):
    pass

def fingerprint(value):
    return hashlib.sha256(str(value).encode()).hexdigest()[:12]

def redact_row(row):
    out, redacted = {}, 0
    for col, val in row.items():
        if SENSITIVE.search(col) and val not in (None, "", "REDACTED"):
            out[col] = "REDACTED"
            out[col + "_fingerprint"] = fingerprint(val)
            redacted += 1
        else:
            out[col] = val
    return out, redacted

def redact_config(row):
    # system_config: key/value rows; sensitive key name redacts its value
    if SENSITIVE.search(str(row.get("key", ""))) and row.get("value") not in (None, ""):
        return {"key": row["key"], "value": "REDACTED",
                "value_fingerprint": fingerprint(row["value"])}, 1
    return dict(row), 0

def scan_leaks(text):
    return LEAK.findall(text)

def build_pack(tables, prev_manifest=None, meta=None):
    """tables: {name: [rows]}. Returns (pack_dict, manifest). Raises BackupError
    on unknown table, empty A table, >50% row mutation vs prev, or leak hit."""
    unknown = [t for t in tables if t not in TABLE_GRADE]
    if unknown:
        raise BackupError(f"unknown tables, stop and report: {sorted(unknown)}")
    pack, entries = {}, {}
    for name in sorted(tables):
        grade, rows = TABLE_GRADE[name], tables[name]
        if grade == "A" and len(rows) == 0:
            raise BackupError(f"A-grade table empty, refuse pack: {name}")
        if prev_manifest and name in prev_manifest.get("tables", {}):
            prev_n = prev_manifest["tables"][name]["rows"]
            if prev_n and abs(len(rows) - prev_n) / prev_n > 0.5:
                raise BackupError(f"row mutation >50% vs prev pack: {name} {prev_n}->{len(rows)}")
        if grade in ("C", "D", "E"):
            entries[name] = {"grade": grade, "rows": len(rows), "exported": False,
                             "redacted_cols": 0, "sha256": None}
            continue
        redacted_total, out_rows = 0, []
        for row in rows:
            r, n = redact_config(row) if name == "system_config" else redact_row(row)
            out_rows.append(r); redacted_total += n
        blob = json.dumps(out_rows, ensure_ascii=False, sort_keys=True)
        leaks = scan_leaks(blob)
        if leaks:
            raise BackupError(f"leak scan hit in {name}: {len(leaks)} candidate(s), pack void")
        pack[name] = out_rows
        entries[name] = {"grade": grade, "rows": len(rows), "exported": True,
                         "redacted_cols": redacted_total,
                         "sha256": hashlib.sha256(blob.encode()).hexdigest()}
    manifest = {"meta": meta or {}, "tables": entries,
                "table_count": len(entries),
                "exported_tables": sum(1 for e in entries.values() if e["exported"])}
    manifest["pack_sha256"] = hashlib.sha256(
        json.dumps(pack, ensure_ascii=False, sort_keys=True).encode()).hexdigest()
    return pack, manifest

def pack_action(existing_sha, new_sha):
    """Idempotent same-day rerun: same hash skip, different hash stop, none upload."""
    if existing_sha is None:
        return "upload"
    return "skip" if existing_sha == new_sha else "conflict_stop"

def keep2_candidates(names):
    """Report-only delete candidates beyond newest 2 gw packs. Never deletes."""
    packs = sorted(n for n in names if re.fullmatch(r"gw-\d{4}-\d{2}-\d{2}\.json\.gpg", n))
    return packs[:-2] if len(packs) > 2 else []
