#!/usr/bin/env python3
"""usage_meter extra 正则修复补丁样机 (2026-12-27, 只样机不套用).

根因: subscription-status 输出在 2026-12-27 02:02~04:02 间由中文行
  额外的使用额度: 已使用 12%（剩余 273 亿个词元）
切为英文行
  Additional tokens: 12% used (27B tokens left)
usage_meter.py:32 只认中文行 -> extra 两字段连续三格 null.
本样机 parse_extra() 双认中英两式; 英文 B/M/K 单位换算亿 (1B=10亿),
并明标精度: 英文行只报整数 B, 27B=270亿为粗粒度, 与旧 273亿差 3亿
是显示粒度差, 不是消耗真数, delta 跨格式须明标.
套用纪律: 主席/指挥官裁后单提交改 usage_meter.py parse(), 自测过,
下一格 10:02 自然落账验恢复; 不手动 snapshot 冒充格恢复, 不改台账旧行.
"""
import re, sys

def parse_extra(text):
    m = re.search(r"额外的使用额度:\s*已使用\s*(\d+(?:\.\d+)?)%（剩余\s*([\d.]+)\s*亿个词元）", text)
    if m:
        return float(m.group(1)), float(m.group(2)), "zh"
    m = re.search(r"Additional tokens:\s*(\d+(?:\.\d+)?)% used \(([\d.]+)\s*([BMK])? tokens left\)", text)
    if m:
        unit = {"B": 10.0, "M": 0.01, "K": 0.00001, None: 1e-8}[m.group(3)]
        return float(m.group(1)), round(float(m.group(2)) * unit, 4), "en"
    return None, None, None

CASES = [
    ("额外的使用额度: 已使用 12%（剩余 273 亿个词元）", (12.0, 273.0, "zh")),
    ("额外的使用额度:已使用12.5%（剩余273.0亿个词元）", (12.5, 273.0, "zh")),
    ("Additional tokens: 12% used (27B tokens left)", (12.0, 270.0, "en")),
    ("Additional tokens: 12.5% used (27.3B tokens left)", (12.5, 273.0, "en")),
    ("Additional tokens: 50% used (500M tokens left)", (50.0, 5.0, "en")),
    ("Additional tokens: 99% used (100K tokens left)", (99.0, 0.001, "en")),
    ("Usage: 100% of free weekly limit.", (None, None, None)),
    ("", (None, None, None)),
]

def selftest():
    ok = 0
    for text, want in CASES:
        got = parse_extra(text)
        assert got == want, (text, got, want)
        ok += 1
    print(f"selftest {ok}/{len(CASES)}")
    return 0

if __name__ == "__main__":
    if "--selftest" in sys.argv:
        sys.exit(selftest())
    print(parse_extra(sys.stdin.read()))
