#!/usr/bin/env python3
"""上传堵死: fail-closed file upload gate. Local preparation only."""
import hashlib, io, os, re, zipfile
from dataclasses import dataclass, field

MAGIC = {
    "png": [b"\x89PNG\r\n\x1a\n"], "jpg": [b"\xff\xd8\xff"], "jpeg": [b"\xff\xd8\xff"],
    "gif": [b"GIF87a", b"GIF89a"], "pdf": [b"%PDF-"], "zip": [b"PK\x03\x04", b"PK\x05\x06"],
    "webp": [b"RIFF"],  # + WEBP at 8 checked separately
}
DANGEROUS = {"exe","dll","sh","bat","cmd","ps1","js","mjs","html","htm","svg","php","py","rb","pl","jar","war","com","scr","msi","dmg","app","deb","rpm","so","dylib","vbs","wsf","hta","lnk","reg","bin","run","elf"}

@dataclass
class Config:
    enabled: bool = False
    max_bytes: int = 10_000_000
    allowed_ext: frozenset = frozenset({"png","jpg","jpeg","gif","pdf","txt","md","zip","webp"})
    max_zip_entries: int = 200
    max_zip_ratio: float = 100.0
    max_zip_total: int = 50_000_000

def _ext(name):
    return name.rsplit(".",1)[-1].lower() if "." in name else ""

def check_upload(filename, data, cfg=None, owner=None):
    cfg = cfg or Config()
    def deny(reason): return {"ok": False, "reason": reason, "quarantine": True, "sellable": 0, "charging": False}
    if cfg.enabled is not True: return deny("switch_off_fail_closed")
    if not owner or not isinstance(owner, str): return deny("unknown_owner")
    if not isinstance(filename, str) or not filename or "\x00" in filename: return deny("bad_filename")
    if not isinstance(data, (bytes, bytearray)) or len(data) == 0: return deny("empty_or_bad_data")
    data = bytes(data)
    if len(data) > cfg.max_bytes: return deny("too_large")
    # path traversal / absolute / separators / control chars
    if filename != os.path.basename(filename) or "/" in filename or "\\" in filename: return deny("path_traversal")
    if filename.startswith(".") or filename.startswith("-") or re.search(r"[\x00-\x1f\x7f]", filename): return deny("hidden_or_control_name")
    parts = filename.lower().split(".")
    if len(parts) < 2 or not parts[0]: return deny("no_extension")
    ext = parts[-1]
    # double extension: file.png.exe / file.exe.png both suspicious if any inner dangerous
    if any(p in DANGEROUS for p in parts[1:]): return deny("dangerous_extension")
    if ext in DANGEROUS or ext not in cfg.allowed_ext: return deny("extension_not_allowed")
    # magic bytes must match extension (txt/md: must be clean utf-8 text, no script markup)
    if ext in MAGIC:
        if not any(data.startswith(m) for m in MAGIC[ext]): return deny("magic_mismatch")
        if ext == "webp" and data[8:12] != b"WEBP": return deny("magic_mismatch")
    elif ext in ("txt","md"):
        try: text = data.decode("utf-8")
        except UnicodeDecodeError: return deny("text_not_utf8")
        low = text.lower()
        if any(t in low for t in ("<script","<html","<?php","#!/","javascript:")): return deny("text_contains_code")
    # embedded script in image/pdf polyglot guard
    low = data[:8192].lower()
    if ext in ("png","jpg","jpeg","gif","webp","pdf") and (b"<script" in low or b"<?php" in low or b"<html" in low):
        return deny("polyglot_script")
    # zip: entry traversal, dangerous entries, zip bomb
    if ext == "zip":
        try:
            zf = zipfile.ZipFile(io.BytesIO(data))
            infos = zf.infolist()
        except Exception: return deny("bad_zip")
        if len(infos) > cfg.max_zip_entries: return deny("zip_too_many_entries")
        total = 0
        for i in infos:
            n = i.filename
            if n.startswith("/") or ".." in n.split("/") or "\\" in n or "\x00" in n: return deny("zip_entry_traversal")
            if _ext(n) in DANGEROUS: return deny("zip_dangerous_entry")
            total += i.file_size
            if i.compress_size and i.file_size / max(i.compress_size,1) > cfg.max_zip_ratio: return deny("zip_bomb_ratio")
        if total > cfg.max_zip_total: return deny("zip_bomb_total")
    safe = re.sub(r"[^A-Za-z0-9._-]", "_", filename)
    return {"ok": True, "reason": "accepted_to_user_warehouse", "safe_name": safe,
            "sha256": hashlib.sha256(data).hexdigest(), "bytes": len(data),
            "store": "user_warehouse_only", "execute": False, "sellable": 0, "charging": False}

def _zip(entries):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for n, d in entries: z.writestr(n, d)
    return buf.getvalue()

def selftest():
    cfg = Config(enabled=True)
    png = b"\x89PNG\r\n\x1a\n" + b"\x00"*32
    cases = [
        ("default off", check_upload("a.png", png, Config(), "u1")["ok"] is False),
        ("good png", check_upload("a.png", png, cfg, "u1")["ok"] is True),
        ("unknown owner", check_upload("a.png", png, cfg, None)["ok"] is False),
        ("traversal", check_upload("../a.png", png, cfg, "u1")["ok"] is False),
        ("abs path", check_upload("/etc/a.png", png, cfg, "u1")["ok"] is False),
        ("double ext exe", check_upload("a.png.exe", png, cfg, "u1")["ok"] is False),
        ("inner dangerous", check_upload("a.exe.png", png, cfg, "u1")["ok"] is False),
        ("svg rejected", check_upload("a.svg", b"<svg onload=alert(1)>", cfg, "u1")["ok"] is False),
        ("magic mismatch", check_upload("a.png", b"MZ\x90\x00evil", cfg, "u1")["ok"] is False),
        ("polyglot", check_upload("a.gif", b"GIF89a<script>alert(1)</script>", cfg, "u1")["ok"] is False),
        ("too large config", check_upload("a.png", png, Config(enabled=True, max_bytes=10), "u1")["ok"] is False),
        ("good txt", check_upload("a.txt", "hello 世界".encode(), cfg, "u1")["ok"] is True),
        ("txt script", check_upload("a.txt", b"<script>x</script>", cfg, "u1")["ok"] is False),
        ("good zip", check_upload("a.zip", _zip([("a.txt", b"hi")]), cfg, "u1")["ok"] is True),
        ("zip traversal", check_upload("a.zip", _zip([("../evil.txt", b"x")]), cfg, "u1")["ok"] is False),
        ("zip dangerous", check_upload("a.zip", _zip([("evil.sh", b"x")]), cfg, "u1")["ok"] is False),
        ("null byte", check_upload("a.png\x00.exe", png, cfg, "u1")["ok"] is False),
        ("empty", check_upload("a.png", b"", cfg, "u1")["ok"] is False),
    ]
    passed = sum(1 for _, ok in cases if ok)
    for name, ok in cases: print(("PASS" if ok else "FAIL"), name)
    print(f"{passed}/{len(cases)}")
    return 0 if passed == len(cases) else 1

if __name__ == "__main__":
    raise SystemExit(selftest())
