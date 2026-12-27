#!/usr/bin/env python3
"""SSRF堵死代码 (S4 liudi-ssrf-code-s4-1227, 本地准备明标)

图纸行: 漏洞自适应进化堵死 — SSRF 面。
口径 (fail-closed, 缺一拒):
- 只许 http/https, 只许配置端口 (默认 80/443), URL 带凭证/反斜杠/控制符一律拒。
- 主机必须命中配置白名单后缀; 无白名单配置 = 全拒, 不默认放行公网。
- localhost/*.local/*.internal/云元数据主机名一律拒。
- IP 字面量只许全球可路由地址: 私网/回环/链路本地(含169.254.169.254元数据)/
  CGNAT/保留/组播/未指定/文档段全拒 (ipaddress is_global 判定)。
- 混淆 IP 拒: 十进制整数(2130706433)/十六进制(0x7f000001)/八进制(0177.0.0.1)/
  简写(127.1) 先按 inet_aton 语义解码再判, 非标准四段十进制不放行。
- 域名必须经注入 resolver 解析且全部结果为全球地址才放行 (防 DNS rebinding
  一半公网一半内网); 无 resolver = dns_unverified 拒; 返回 pinned_ips 供调用方
  固定连接 IP 并校验证书主机名, 解析后换 IP 不在本判定内冒充已堵。
- 重定向逐跳复检同一判定, 跳数超上限拒; 任一跳跳内网整链拒。
- sellable=0, charging=false; 未入本体、未部署、未真抓取、真数未翻。
"""
import ipaddress, json, re, sys
from urllib.parse import urlsplit

BLOCKED_HOST_SUFFIXES = (".local", ".internal", ".localhost", ".home", ".lan", ".corp")
BLOCKED_HOSTS = {"localhost", "metadata.google.internal", "metadata", "instance-data"}
DEFAULT_PORTS = {80, 443}


def _decode_numeric_host(host):
    """inet_aton 式混淆数字主机解码; 非数字主机返回 None, 坏数字返回 'bad'。"""
    parts = host.split(".")
    if len(parts) > 4:
        return None
    vals = []
    for p in parts:
        if not p:
            return None
        try:
            if re.fullmatch(r"0[xX][0-9a-fA-F]+", p):
                vals.append(int(p, 16))
            elif re.fullmatch(r"0[0-7]+", p) and len(p) > 1:
                vals.append(int(p, 8))
            elif re.fullmatch(r"[0-9]+", p):
                vals.append(int(p, 10))
            else:
                return None
        except ValueError:
            return "bad"
    if any(v < 0 for v in vals):
        return "bad"
    # inet_aton: 最后一段吃掉剩余字节
    if len(vals) == 1:
        n = vals[0]
        if n > 0xFFFFFFFF:
            return "bad"
        return ipaddress.IPv4Address(n)
    if any(v > 255 for v in vals[:-1]):
        return "bad"
    tail_bits = 8 * (4 - (len(vals) - 1))
    if vals[-1] >= (1 << tail_bits):
        return "bad"
    n = 0
    for v in vals[:-1]:
        n = (n << 8) | v
    n = (n << tail_bits) | vals[-1]
    return ipaddress.IPv4Address(n)


def _is_canonical_ipv4(host):
    parts = host.split(".")
    return len(parts) == 4 and all(
        re.fullmatch(r"0|[1-9][0-9]*", p) and int(p) <= 255 for p in parts)


def _ip_ok(ip):
    return bool(ip.is_global) and not (
        ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved
        or ip.is_multicast or ip.is_unspecified)


def judge(url, config=None, resolver=None):
    cfg = config or {}
    allow_suffixes = [s.lower().lstrip(".") for s in cfg.get("allowed_host_suffixes", [])]
    allowed_ports = set(cfg.get("allowed_ports", DEFAULT_PORTS))
    base = {"url": url if isinstance(url, str) else None, "sellable": 0,
            "charging": False, "local_preparation": True}

    def deny(reason, **kw):
        return {**base, "verdict": "deny", "allow": False, "reason": reason, **kw}

    if not isinstance(url, str) or not url or len(url) > 4096:
        return deny("bad_url")
    if any(ord(c) < 0x20 or ord(c) == 0x7F for c in url) or "\\" in url or " " in url:
        return deny("control_or_backslash_in_url")
    try:
        u = urlsplit(url)
        port = u.port
    except ValueError:
        return deny("unparseable_url")
    if u.scheme.lower() not in ("http", "https"):
        return deny("scheme_not_allowed")
    if u.username or u.password:
        return deny("credentials_in_url")
    host_raw = u.hostname
    if not host_raw:
        return deny("missing_host")
    if "%" in host_raw or "_" in host_raw:
        return deny("encoded_or_underscore_host")
    host = host_raw.rstrip(".").lower()
    if not host or ".." in host or host.startswith(".") or host.startswith("-"):
        return deny("bad_host")
    try:
        host_ascii = host.encode("idna").decode("ascii")
    except (UnicodeError, ValueError):
        return deny("bad_idna_host")
    if host_ascii in BLOCKED_HOSTS or host_ascii.endswith(BLOCKED_HOST_SUFFIXES):
        return deny("internal_hostname")
    eff_port = port if port is not None else (443 if u.scheme.lower() == "https" else 80)
    if eff_port not in allowed_ports:
        return deny("port_not_allowed", port=eff_port)
    if not allow_suffixes:
        return deny("no_allowlist_fail_closed")
    if not any(host_ascii == s or host_ascii.endswith("." + s) for s in allow_suffixes):
        return deny("host_not_allowlisted", host=host_ascii)

    # IP 字面量 (含混淆形式)
    ip = None
    try:
        ip = ipaddress.ip_address(host_ascii)
    except ValueError:
        decoded = _decode_numeric_host(host_ascii)
        if decoded == "bad":
            return deny("bad_numeric_host")
        if decoded is not None:
            if not _is_canonical_ipv4(host_ascii):
                return deny("obfuscated_ip_host", decoded=str(decoded))
            ip = decoded
    if ip is not None:
        if not _ip_ok(ip):
            return deny("non_global_ip", ip=str(ip))
        return {**base, "verdict": "allow", "allow": True, "reason": "global_ip_allowlisted",
                "host": host_ascii, "port": eff_port, "pinned_ips": [str(ip)]}

    # 域名: 必须解析且全部为全球地址
    if resolver is None:
        return deny("dns_unverified_no_resolver", host=host_ascii)
    try:
        answers = list(resolver(host_ascii))
    except Exception:
        return deny("dns_resolution_failed", host=host_ascii)
    if not answers:
        return deny("dns_empty_answer", host=host_ascii)
    pinned = []
    for a in answers:
        try:
            rip = ipaddress.ip_address(str(a))
        except ValueError:
            return deny("dns_bad_answer", host=host_ascii)
        if not _ip_ok(rip):
            return deny("dns_resolves_non_global", host=host_ascii, ip=str(rip))
        pinned.append(str(rip))
    return {**base, "verdict": "allow", "allow": True, "reason": "allowlisted_global_dns",
            "host": host_ascii, "port": eff_port, "pinned_ips": pinned,
            "pin_required": True}


def judge_redirect_chain(urls, config=None, resolver=None):
    cfg = config or {}
    max_hops = int(cfg.get("max_redirects", 5))
    if not isinstance(urls, (list, tuple)) or not urls:
        return {"verdict": "deny", "allow": False, "reason": "empty_chain",
                "sellable": 0, "charging": False, "local_preparation": True}
    if len(urls) - 1 > max_hops:
        return {"verdict": "deny", "allow": False, "reason": "too_many_redirects",
                "hops": len(urls) - 1, "sellable": 0, "charging": False,
                "local_preparation": True}
    verdicts = [judge(u, cfg, resolver) for u in urls]
    bad = [v for v in verdicts if not v["allow"]]
    if bad:
        return {"verdict": "deny", "allow": False, "reason": "redirect_hop_denied",
                "denied": bad[0]["reason"], "hops": len(urls) - 1,
                "sellable": 0, "charging": False, "local_preparation": True}
    return {"verdict": "allow", "allow": True, "reason": "all_hops_allowlisted_global",
            "hops": len(urls) - 1, "final": verdicts[-1],
            "sellable": 0, "charging": False, "local_preparation": True}


def selftest():
    cfg = {"allowed_host_suffixes": ["example.com", "8.8.8.8", "127.0.0.1",
                                     "2130706433", "0x7f000001", "0177.0.0.1",
                                     "127.1", "169.254.169.254", "10.0.0.5",
                                     "[::1]", "::1"]}
    pub = lambda h: ["93.184.216.34"]
    cases = []
    def chk(name, cond): cases.append((name, bool(cond)))
    chk("allowlisted_public_dns_allow",
        judge("https://www.example.com/a", cfg, pub)["allow"] is True)
    chk("no_allowlist_fail_closed",
        judge("https://www.example.com/", {}, pub)["reason"] == "no_allowlist_fail_closed")
    chk("host_not_allowlisted_deny",
        judge("https://evil.com/", cfg, pub)["allow"] is False)
    chk("scheme_file_deny", judge("file:///etc/passwd", cfg, pub)["allow"] is False)
    chk("scheme_gopher_deny", judge("gopher://example.com/", cfg, pub)["allow"] is False)
    chk("credentials_in_url_deny",
        judge("https://user:pass@www.example.com/", cfg, pub)["reason"] == "credentials_in_url")
    chk("at_confusion_deny",
        judge("https://www.example.com@evil.com/", cfg, pub)["allow"] is False)
    chk("loopback_ip_deny", judge("http://127.0.0.1/", cfg, pub)["allow"] is False)
    chk("metadata_ip_deny", judge("http://169.254.169.254/latest/meta-data/", cfg, pub)["allow"] is False)
    chk("private_ip_deny", judge("http://10.0.0.5/", cfg, pub)["allow"] is False)
    chk("ipv6_loopback_deny", judge("http://[::1]/", cfg, pub)["allow"] is False)
    chk("decimal_int_ip_obfuscation_deny",
        judge("http://2130706433/", cfg, pub)["reason"] == "obfuscated_ip_host")
    chk("hex_ip_obfuscation_deny",
        judge("http://0x7f000001/", cfg, pub)["reason"] == "obfuscated_ip_host")
    chk("octal_ip_obfuscation_deny",
        judge("http://0177.0.0.1/", cfg, pub)["reason"] == "obfuscated_ip_host")
    chk("shorthand_ip_deny", judge("http://127.1/", cfg, pub)["allow"] is False)
    chk("localhost_deny", judge("http://localhost/", cfg, pub)["allow"] is False)
    chk("internal_suffix_deny",
        judge("https://svc.internal/", {"allowed_host_suffixes": ["svc.internal"]}, pub)["allow"] is False)
    chk("bad_port_deny", judge("https://www.example.com:22/", cfg, pub)["reason"] == "port_not_allowed")
    chk("dns_rebinding_mixed_deny",
        judge("https://www.example.com/", cfg, lambda h: ["93.184.216.34", "127.0.0.1"])["reason"]
        == "dns_resolves_non_global")
    chk("dns_no_resolver_fail_closed",
        judge("https://www.example.com/", cfg)["reason"] == "dns_unverified_no_resolver")
    chk("dns_empty_deny",
        judge("https://www.example.com/", cfg, lambda h: [])["allow"] is False)
    chk("redirect_to_private_deny",
        judge_redirect_chain(["https://www.example.com/", "http://127.0.0.1/"], cfg, pub)["allow"] is False)
    chk("redirect_chain_ok",
        judge_redirect_chain(["https://www.example.com/", "https://api.example.com/"], cfg, pub)["allow"] is True)
    chk("too_many_redirects_deny",
        judge_redirect_chain(["https://www.example.com/"] * 8, cfg, pub)["reason"] == "too_many_redirects")
    chk("backslash_deny", judge("https://www.example.com\\@evil.com/", cfg, pub)["allow"] is False)
    chk("sellable_zero", judge("https://www.example.com/", cfg, pub)["sellable"] == 0)
    failed = [n for n, ok in cases if not ok]
    print(json.dumps({"selftest": f"{len(cases)-len(failed)}/{len(cases)}",
                      "ok": not failed, "failed": failed}, ensure_ascii=False))
    return 0 if not failed else 1


if __name__ == "__main__":
    sys.exit(selftest() if "--selftest" in sys.argv or len(sys.argv) == 1 else 2)
