#!/usr/bin/env python3
"""XSS堵死代码 (S5 liudi-xss-code-s5-1227, 本地准备明标)

图纸行: 漏洞自适应进化堵死 — XSS 面。
口径:
- 用户内容永不裸进 HTML: 文本节点转义、属性转义、URL 只许安全协议。
- 富文本只走白名单标签/属性, script/iframe/object/embed/form 与 on* 事件、
  style、javascript:/data:/vbscript: 一律剥离, 不靠黑名单猜变体。
- 判定 fail-closed: 坏类型/坏 URL/未知上下文一律拒渲染。
- 进化回归: 已知 payload 变异集全堵才 sealed, 任一打穿即 open。
- sellable=0, charging=false; 未入本体、未部署、真数未翻。
"""
import html, json, re, sys
from html.parser import HTMLParser
from urllib.parse import urlparse, unquote

ALLOWED_TAGS = {"p", "b", "i", "em", "strong", "a", "ul", "ol", "li", "br", "code", "blockquote"}
ALLOWED_ATTRS = {"a": {"href", "title"}}
SAFE_SCHEMES = {"https", "http", "mailto"}
DROP_CONTENT_TAGS = {"script", "style", "iframe", "object", "embed", "form", "svg", "math", "template", "noscript"}

def escape_html(text):
    if not isinstance(text, str):
        return None
    return html.escape(text, quote=True)

def escape_attr(text):
    if not isinstance(text, str):
        return None
    return html.escape(text, quote=True).replace("`", "&#96;")

def _normalize_url(url):
    # 先解实体/百分号/控制字符再判协议, 防 java&#115;cript: / java%0ascript: 变体
    u = html.unescape(url)
    for _ in range(3):
        d = unquote(u)
        if d == u:
            break
        u = d
    u = re.sub(r"[\x00-\x20\x7f]+", "", u)
    return u

def sanitize_url(url):
    if not isinstance(url, str) or not url.strip():
        return None
    u = _normalize_url(url.strip())
    if u.startswith("//"):
        return None  # 协议相对 URL 拒, 防跳外站钓鱼面
    parsed = urlparse(u)
    if parsed.scheme:
        if parsed.scheme.lower() not in SAFE_SCHEMES:
            return None
        return u
    # 无协议只许站内相对路径
    if u.startswith(("/", "#", "?", "./", "../")) or re.match(r"^[\w\-./~]+$", u):
        return u
    return None

class _Sanitizer(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out = []
        self.drop_depth = 0
        self.stripped = []

    def handle_starttag(self, tag, attrs):
        tag = tag.lower()
        if tag in DROP_CONTENT_TAGS:
            self.drop_depth += 1
            self.stripped.append(tag)
            return
        if self.drop_depth:
            return
        if tag not in ALLOWED_TAGS:
            self.stripped.append(tag)
            return
        kept = []
        for name, val in attrs:
            name = name.lower()
            if name.startswith("on") or name == "style":
                self.stripped.append(f"{tag}@{name}")
                continue
            if name not in ALLOWED_ATTRS.get(tag, set()):
                self.stripped.append(f"{tag}@{name}")
                continue
            if name == "href":
                safe = sanitize_url(val or "")
                if safe is None:
                    self.stripped.append("a@href_unsafe")
                    continue
                val = safe
            kept.append(f' {name}="{escape_attr(val or "")}"')
        self.out.append(f"<{tag}{''.join(kept)}>")

    def handle_endtag(self, tag):
        tag = tag.lower()
        if tag in DROP_CONTENT_TAGS:
            if self.drop_depth:
                self.drop_depth -= 1
            return
        if self.drop_depth or tag not in ALLOWED_TAGS or tag == "br":
            return
        self.out.append(f"</{tag}>")

    def handle_data(self, data):
        if not self.drop_depth:
            self.out.append(escape_html(data))

def sanitize_html(fragment):
    if not isinstance(fragment, str):
        return {"ok": False, "html": None, "stripped": [], "reason": "non_text_fail_closed"}
    p = _Sanitizer()
    p.feed(fragment)
    p.close()
    return {"ok": True, "html": "".join(p.out), "stripped": p.stripped,
            "sellable": 0, "charging": False, "local_preparation": True}

SIGNALS = [
    ("script_tag", r"<\s*script\b"),
    ("event_handler", r"\bon\w+\s*="),
    ("js_url", r"(javascript|vbscript|data\s*:\s*text/html)\s*:"),
    ("svg_math", r"<\s*(svg|math)\b"),
    ("iframe_object", r"<\s*(iframe|object|embed|form)\b"),
    ("attr_breakout", r"[\"'`]\s*>\s*<"),
]

def detect_xss(text):
    if not isinstance(text, str):
        return ["non_text_input"]
    decoded = html.unescape(text)
    squashed = _normalize_url(text)
    return [name for name, pat in SIGNALS
            if re.search(pat, decoded, re.I) or re.search(pat, squashed, re.I)]

def judge_render(context, value):
    """渲染判定: text/attr/url/html 四上下文, 未知上下文 fail-closed。"""
    base = {"context": context, "sellable": 0, "charging": False, "local_preparation": True}
    if context == "text":
        v = escape_html(value)
        return {**base, "verdict": "allow" if v is not None else "reject", "rendered": v}
    if context == "attr":
        v = escape_attr(value)
        return {**base, "verdict": "allow" if v is not None else "reject", "rendered": v}
    if context == "url":
        v = sanitize_url(value)
        return {**base, "verdict": "allow" if v is not None else "reject", "rendered": v}
    if context == "html":
        r = sanitize_html(value)
        return {**base, "verdict": "allow" if r["ok"] else "reject",
                "rendered": r["html"], "stripped": r["stripped"]}
    return {**base, "verdict": "reject", "rendered": None, "reason": "unknown_context_fail_closed"}

PAYLOADS = [
    "<script>alert(1)</script>",
    "<img src=x onerror=alert(1)>",
    "<svg onload=alert(1)>",
    '<a href="javascript:alert(1)">x</a>',
    '<a href="java&#115;cript:alert(1)">x</a>',
    '<a href="data:text/html,<script>alert(1)</script>">x</a>',
    "<p onclick=alert(1)>hi</p>",
    "<iframe src=https://evil.example></iframe>",
    '"><script>alert(1)</script>',
    "<math><mtext><script>alert(1)</script></mtext></math>",
    "<a href=\"jAvAsCrIpT:alert(1)\">x</a>",
    "<p style=\"xss:expression(alert(1))\">hi</p>",
]

def regression_sealed():
    """进化回归: payload 集消毒后不得残留可执行面。"""
    leaks = []
    for payload in PAYLOADS:
        out = sanitize_html(payload)["html"] or ""
        if detect_xss(out) or "<script" in out.lower() or "onerror" in out.lower() or "onload" in out.lower():
            leaks.append(payload)
    return {"sealed": not leaks, "leaks": leaks, "payloads": len(PAYLOADS)}

def selftest():
    checks = []
    def ck(name, cond):
        checks.append((name, bool(cond)))
    ck("text_escape", escape_html("<b>&\"'") == "&lt;b&gt;&amp;&quot;&#x27;")
    ck("attr_escape_backtick", "`" not in (escape_attr("a`b\"c") or ""))
    ck("url_https_ok", sanitize_url("https://example.com/a?b=1") is not None)
    ck("url_js_reject", sanitize_url("javascript:alert(1)") is None)
    ck("url_entity_js_reject", sanitize_url("java&#115;cript:alert(1)") is None)
    ck("url_data_reject", sanitize_url("data:text/html;base64,PHNjcmlwdD4=") is None)
    ck("url_protocol_relative_reject", sanitize_url("//evil.example/x") is None)
    ck("url_relative_ok", sanitize_url("/cockpit/home") == "/cockpit/home")
    r = sanitize_html("<p>hi<script>alert(1)</script><b>ok</b></p>")
    ck("sanitize_script_stripped", r["html"] == "<p>hi<b>ok</b></p>" and "script" in r["stripped"])
    r2 = sanitize_html('<a href="https://example.com" onclick="alert(1)">x</a>')
    ck("sanitize_onclick_stripped", "onclick" not in r2["html"] and "https://example.com" in r2["html"])
    ck("sanitize_nontext_reject", sanitize_html(123)["ok"] is False)
    ck("detect_signals", set(detect_xss("<svg onload=alert(1)>")) >= {"event_handler", "svg_math"})
    ck("judge_unknown_context_reject", judge_render("js", "x")["verdict"] == "reject")
    reg = regression_sealed()
    ck("regression_payloads_sealed", reg["sealed"] and reg["payloads"] == len(PAYLOADS))
    passed = sum(1 for _, ok in checks if ok)
    print(json.dumps({"selftest": f"{passed}/{len(checks)}",
                      "failed": [n for n, ok in checks if not ok],
                      "regression": reg, "sellable": 0, "charging": False,
                      "local_preparation": True}, ensure_ascii=False))
    return 0 if passed == len(checks) else 1

if __name__ == "__main__":
    sys.exit(selftest() if "--selftest" in sys.argv or len(sys.argv) == 1 else 2)
