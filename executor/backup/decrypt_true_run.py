#!/usr/bin/env python3
"""备份 decrypt 证本地真跑（测试包，不碰真口令/真包，只本地不联网）。

链：造测试明文包 -> gpg 对称加密（测试口令，进程内生成不落盘不打印）
    -> 真解密到临时目录 -> sha256 读回对平 -> 清理临时明文并留清理证据。
真包/真口令属保留域，本件不读、不碰；flips_decrypt_proof 恒 False。
"""
import hashlib, json, os, secrets, shutil, subprocess, sys, tempfile
from datetime import datetime, timezone, timedelta

CST = timezone(timedelta(hours=8))
HERE = os.path.dirname(os.path.abspath(__file__))
RECEIPT_DIR = os.path.join(HERE, "decrypt-true-run-receipt")

def sha256_bytes(b): return hashlib.sha256(b).hexdigest()
def sha256_file(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""): h.update(chunk)
    return h.hexdigest()

def main():
    now = datetime.now(CST)
    # 测试明文包：结构化样本，内容可复算
    payload = {
        "kind": "decrypt-proof-test-package",
        "created_at": now.isoformat(),
        "note": "TEST ONLY - not a real backup, no real passphrase involved",
        "entries": [{"id": f"entry-{i:03d}", "value": f"sample-{i}"} for i in range(50)],
    }
    plain = json.dumps(payload, ensure_ascii=False, sort_keys=True).encode()
    plain_sha = sha256_bytes(plain)

    workdir = tempfile.mkdtemp(prefix="decrypt-true-run-")
    steps = []
    try:
        plain_path = os.path.join(workdir, "test-package.json")
        enc_path = plain_path + ".gpg"
        dec_dir = os.path.join(workdir, "decrypted")
        os.makedirs(dec_dir)
        dec_path = os.path.join(dec_dir, "test-package.json")
        with open(plain_path, "wb") as f: f.write(plain)
        steps.append({"step": "create_test_package", "bytes": len(plain), "sha256": plain_sha})

        # 测试口令：进程内随机生成，经 stdin 传给 gpg，不落盘、不打印、不入回执
        test_pass = secrets.token_urlsafe(24)
        r = subprocess.run(
            ["gpg", "--batch", "--yes", "--pinentry-mode", "loopback",
             "--passphrase-fd", "0", "--symmetric", "--cipher-algo", "AES256",
             "-o", enc_path, plain_path],
            input=test_pass.encode(), capture_output=True)
        if r.returncode != 0:
            print(json.dumps({"outcome": "encrypt_failed", "stderr": r.stderr.decode()[-500:]}))
            return 1
        enc_sha = sha256_file(enc_path)
        steps.append({"step": "encrypt_test_package", "bytes": os.path.getsize(enc_path),
                      "sha256": enc_sha, "cipher": "AES256 symmetric (gpg)"})
        # 删明文原稿，证明解密产物不是原稿冒充
        os.remove(plain_path)
        steps.append({"step": "remove_plaintext_original", "exists_after": os.path.exists(plain_path)})

        r = subprocess.run(
            ["gpg", "--batch", "--yes", "--pinentry-mode", "loopback",
             "--passphrase-fd", "0", "-o", dec_path, "--decrypt", enc_path],
            input=test_pass.encode(), capture_output=True)
        if r.returncode != 0:
            print(json.dumps({"outcome": "decrypt_failed", "stderr": r.stderr.decode()[-500:]}))
            return 1
        dec_sha = sha256_file(dec_path)
        with open(dec_path, "rb") as f: dec_plain = f.read()
        entries_ok = json.loads(dec_plain.decode())["entries"] == payload["entries"]
        steps.append({"step": "decrypt_to_temp", "bytes": len(dec_plain), "sha256": dec_sha,
                      "sha_match_original": dec_sha == plain_sha, "entries_match": entries_ok})

        # 错误口令负对照：必须失败，证明闸真在拦
        bad_path = os.path.join(dec_dir, "bad.json")
        r = subprocess.run(
            ["gpg", "--batch", "--yes", "--pinentry-mode", "loopback",
             "--passphrase-fd", "0", "-o", bad_path, "--decrypt", enc_path],
            input=b"wrong-test-passphrase", capture_output=True)
        steps.append({"step": "wrong_passphrase_rejected", "returncode": r.returncode,
                      "rejected": r.returncode != 0})
    finally:
        # 清理临时目录（含解密明文与测试密文），留清理证据
        shutil.rmtree(workdir, ignore_errors=True)
    cleanup_ok = not os.path.exists(workdir)
    steps.append({"step": "cleanup_temp", "workdir_removed": cleanup_ok})

    ok = (steps[3]["sha_match_original"] and steps[3]["entries_match"]
          and steps[4]["rejected"] and cleanup_ok and not steps[2]["exists_after"])
    receipt = {
        "kind": "backup-decrypt-true-run",
        "ran_at": now.isoformat(),
        "outcome": "decrypted_and_verified" if ok else "failed",
        "test_package_only": True,
        "real_package_touched": False,
        "real_passphrase_touched": False,
        "network_used": False,
        "flips_decrypt_proof": False,
        "plain_sha256": plain_sha,
        "steps": steps,
    }
    os.makedirs(RECEIPT_DIR, exist_ok=True)
    rp = os.path.join(RECEIPT_DIR, f"decrypt-true-run-{now:%Y%m%d-%H%M%S}.json")
    with open(rp, "w") as f: json.dump(receipt, f, ensure_ascii=False, indent=2)
    print(json.dumps({"outcome": receipt["outcome"], "receipt": rp,
                      "plain_sha256": plain_sha, "cleanup_ok": cleanup_ok}, ensure_ascii=False))
    return 0 if ok else 1

if __name__ == "__main__":
    sys.exit(main())
