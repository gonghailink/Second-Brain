#!/usr/bin/env python3
"""备份解密复验准备 · 合成包演练 + 四证判定面（fail-closed）。

边界：
- 只用临时目录里的合成假包演练流程，不碰真备份包、不碰任何凭证。
- 模拟加密是 XOR 流混淆，仅验证「加密→解密→哈希对版」流程形状，
  不是真加密实现，真包复验必须用真包原加密方式由唯一操作人执行。
- 四证：解密复验 / 异地同步 / 不可变 / 演练。逐件 fail-closed：
  缺失、未知值、非 True 一律不计证；缺一证 cert 不升满，
  合成全过也只是演练通过，不等于真包四证成立（真数仍 0/4）。
"""
import hashlib
import json
import os
import sys
import tempfile

CERTS = ("decrypt_verify", "offsite_sync", "immutable", "drill")
CERT_ZH = {
    "decrypt_verify": "解密复验",
    "offsite_sync": "异地同步",
    "immutable": "不可变",
    "drill": "演练",
}


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _xor_stream(data: bytes, key_material: bytes) -> bytes:
    """模拟加密/解密（对称 XOR 流）。合成演练专用，非真加密。"""
    out = bytearray(len(data))
    counter = 0
    pos = 0
    while pos < len(data):
        block = hashlib.sha256(key_material + counter.to_bytes(4, "big")).digest()
        for b in block:
            if pos >= len(data):
                break
            out[pos] = data[pos] ^ b
            pos += 1
        counter += 1
    return bytes(out)


def make_synthetic_pack(root: str) -> dict:
    """在 root 下生成合成假包 + sha256 清单，返回清单 dict。"""
    files = {
        "brain-export-synthetic.md": "# 合成假包\n非真数据，仅演练流程。\n".encode(),
        "config-synthetic.json": json.dumps({"synthetic": True, "sellable": 0}).encode(),
        "nested/notes-synthetic.txt": ("演练行\n" * 64).encode(),
    }
    manifest = {}
    for rel, data in files.items():
        path = os.path.join(root, rel)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "wb") as f:
            f.write(data)
        manifest[rel] = {"sha256": sha256_bytes(data), "bytes": len(data)}
    with open(os.path.join(root, "MANIFEST.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, sort_keys=True)
    return manifest


def verify_pack(root: str, manifest: dict) -> dict:
    """逐件核哈希；缺件/篡改/字节不符都记 bad，ok 仅当全对版。"""
    bad = []
    for rel, meta in sorted(manifest.items()):
        path = os.path.join(root, rel)
        if not os.path.isfile(path):
            bad.append({"file": rel, "reason": "missing"})
            continue
        with open(path, "rb") as f:
            data = f.read()
        if len(data) != meta["bytes"]:
            bad.append({"file": rel, "reason": "bytes_mismatch"})
        elif sha256_bytes(data) != meta["sha256"]:
            bad.append({"file": rel, "reason": "sha256_mismatch"})
    return {"ok": not bad, "checked": len(manifest), "bad": bad}


def simulate_encrypt_decrypt(root: str, manifest: dict, key_material: bytes) -> dict:
    """模拟加密整包→解密到新目录→哈希对版。返回流程结果。"""
    with tempfile.TemporaryDirectory() as enc_dir, tempfile.TemporaryDirectory() as dec_dir:
        for rel in manifest:
            with open(os.path.join(root, rel), "rb") as f:
                plain = f.read()
            enc_path = os.path.join(enc_dir, rel + ".enc")
            os.makedirs(os.path.dirname(enc_path), exist_ok=True)
            with open(enc_path, "wb") as f:
                f.write(_xor_stream(plain, key_material))
            with open(enc_path, "rb") as f:
                cipher = f.read()
            dec_path = os.path.join(dec_dir, rel)
            os.makedirs(os.path.dirname(dec_path), exist_ok=True)
            with open(dec_path, "wb") as f:
                f.write(_xor_stream(cipher, key_material))
        return verify_pack(dec_dir, manifest)


def evaluate_certs(certs: dict) -> dict:
    """四证判定面 fail-closed：只有严格 True 才计证，缺一不升满。"""
    if not isinstance(certs, dict):
        certs = {}
    per = {}
    for name in CERTS:
        per[name] = certs.get(name) is True
    count = sum(1 for v in per.values() if v)
    return {
        "per_cert": per,
        "cert_count": count,
        "cert": f"{count}/4",
        "full": count == 4,
        "missing": [CERT_ZH[n] for n in CERTS if not per[n]],
    }


def run_drill() -> dict:
    """合成全流程演练：造包→清单核→模拟加解密核→四证合成判定。"""
    with tempfile.TemporaryDirectory() as root:
        manifest = make_synthetic_pack(root)
        plain_check = verify_pack(root, manifest)
        dec_check = simulate_encrypt_decrypt(
            root, manifest, b"synthetic-only-not-a-credential"
        )
    synthetic_certs = evaluate_certs({n: True for n in CERTS})
    return {
        "synthetic": True,
        "manifest_files": len(manifest),
        "plain_check_ok": plain_check["ok"],
        "decrypt_check_ok": dec_check["ok"],
        "synthetic_certs": synthetic_certs,
        "real_cert": "0/4",
        "note": "合成演练全过不等于真包四证成立，真数仍0/4",
    }


def selftest() -> int:
    results = []

    def check(name, cond):
        results.append((name, bool(cond)))

    with tempfile.TemporaryDirectory() as root:
        manifest = make_synthetic_pack(root)
        # 1 哈希对版
        v = verify_pack(root, manifest)
        check("hash_match_ok", v["ok"] and v["checked"] == 3 and v["bad"] == [])
        # 2 篡改检出（同字节改内容）
        victim = os.path.join(root, "brain-export-synthetic.md")
        with open(victim, "rb") as f:
            data = bytearray(f.read())
        data[0] ^= 0xFF
        with open(victim, "wb") as f:
            f.write(bytes(data))
        v2 = verify_pack(root, manifest)
        check("tamper_detected", not v2["ok"] and len(v2["bad"]) == 1
              and v2["bad"][0]["reason"] == "sha256_mismatch")
        # 3 缺件检出
        os.remove(os.path.join(root, "config-synthetic.json"))
        v3 = verify_pack(root, manifest)
        check("missing_detected", not v3["ok"]
              and any(b["reason"] == "missing" for b in v3["bad"]))

    with tempfile.TemporaryDirectory() as root:
        manifest = make_synthetic_pack(root)
        # 4 模拟加解密对版
        d = simulate_encrypt_decrypt(root, manifest, b"synthetic-key-a")
        check("decrypt_roundtrip_ok", d["ok"])
        # 5 错钥解密不对版（用错钥解：模拟时加密钥与解密钥不一致）
        with tempfile.TemporaryDirectory() as enc_dir, tempfile.TemporaryDirectory() as dec_dir:
            for rel in manifest:
                with open(os.path.join(root, rel), "rb") as f:
                    plain = f.read()
                cipher = _xor_stream(plain, b"synthetic-key-a")
                dec_path = os.path.join(dec_dir, rel)
                os.makedirs(os.path.dirname(dec_path), exist_ok=True)
                with open(dec_path, "wb") as f:
                    f.write(_xor_stream(cipher, b"synthetic-key-b"))
            d2 = verify_pack(dec_dir, manifest)
        check("wrong_key_detected", not d2["ok"])

    # 6-9 缺一证不升满（逐件缺）
    for missing in CERTS:
        certs = {n: True for n in CERTS if n != missing}
        e = evaluate_certs(certs)
        check(f"missing_{missing}_no_full",
              e["cert"] == "3/4" and not e["full"]
              and CERT_ZH[missing] in e["missing"])
    # 10 未知/非True值 fail-closed
    e = evaluate_certs({"decrypt_verify": "yes", "offsite_sync": 1,
                        "immutable": None, "drill": True})
    check("non_true_fail_closed", e["cert"] == "1/4" and not e["full"])
    # 11 空判定 0/4
    e = evaluate_certs({})
    check("empty_zero", e["cert"] == "0/4" and len(e["missing"]) == 4)
    # 12 合成全过才升满
    e = evaluate_certs({n: True for n in CERTS})
    check("all_true_full", e["cert"] == "4/4" and e["full"] and e["missing"] == [])
    # 13 合成演练全流程
    drill = run_drill()
    check("drill_synthetic_ok",
          drill["plain_check_ok"] and drill["decrypt_check_ok"]
          and drill["synthetic_certs"]["full"]
          and drill["real_cert"] == "0/4")

    passed = sum(1 for _, ok in results if ok)
    for name, ok in results:
        print(f"{'PASS' if ok else 'FAIL'} {name}")
    print(f"selftest {passed}/{len(results)}")
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    if "--selftest" in sys.argv:
        sys.exit(selftest())
    print(json.dumps(run_drill(), ensure_ascii=False, indent=2))
