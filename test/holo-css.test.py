#!/usr/bin/env python3
"""holo.css 代码件测试：全息层完整性 + 与双端原型不漂移 + 不改版面纪律。
跑法：python3 -m unittest test_holo_css -v（在本目录）或 python3 test_holo_css.py
"""
import pathlib
import re
import unittest

HERE = pathlib.Path(__file__).resolve().parent
CSS = HERE / "public" / "css" / "holo.css"
PROTO_DIR = HERE.parent


def proto_holo_block(name: str) -> str:
    text = (PROTO_DIR / name).read_text(encoding="utf-8")
    start = text.index("/* 全息加强")
    end = text.index("</style>", start)
    return text[start:end].rstrip() + "\n"


class TestHoloCss(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.css = CSS.read_text(encoding="utf-8")
        cls.body = cls.css[cls.css.index("/* 全息加强"):]

    def test_file_at_repo_target_path(self):
        self.assertTrue(CSS.is_file())
        self.assertEqual(CSS.relative_to(HERE).as_posix(), "public/css/holo.css")

    def test_braces_balanced(self):
        self.assertEqual(self.css.count("{"), self.css.count("}"))
        self.assertGreater(self.css.count("{"), 10)

    def test_identical_to_both_prototypes_no_drift(self):
        # 抽件与双端原型内嵌全息块逐字一致；任一端改光效未同步本件即红
        self.assertEqual(self.body, proto_holo_block("cockpit-desktop-prototype.html"))
        self.assertEqual(self.body, proto_holo_block("cockpit-final-prototype.html"))

    def test_key_layers_present(self):
        for token in (
            "#stage::before", "#stage::after",          # 星云云团 + 网格/扫描线
            "#starfield::before", "#starfield::after",  # 模糊星云 + 扫描带
            "@keyframes holoScan", "holoScan 11s",
            "#brainWrap::before", "#brainWrap::after",  # 大脑光晕 + 投影底座
            "#brainImg", "drop-shadow",
            "--glass-shadow", "rgba(125,211,252,.58)",  # 玻璃青紫光边
            "button:hover",                              # 按钮投影感
        ):
            self.assertIn(token, self.body, token)

    def test_reduced_motion_kills_scan(self):
        self.assertIn("@media(prefers-reduced-motion:reduce)", self.body)
        self.assertRegex(self.body, r"prefers-reduced-motion:reduce\)\{#starfield::after\{animation:none")

    def test_brain_never_twinkles(self):
        # 星星闪、图谱稳：全息层不得给大脑加任何 animation（唯一动画 brainSpin 在宿主层）
        brain_rules = re.findall(r"#brainImg\{([^}]*)\}", self.body)
        self.assertTrue(brain_rules)
        for rule in brain_rules:
            self.assertNotIn("animation", rule)
        decls = re.sub(r"/\*.*?\*/", "", self.body, flags=re.S)  # 只查声明，不查注释
        self.assertNotIn("brainSpin", decls)
        self.assertEqual(re.findall(r"animation:([\w-]+)", decls),
                         ["holoScan", "none"])  # 本层动画只有背景扫描带+reduced-motion关

    def test_pseudo_layers_do_not_block_clicks(self):
        for sel in ("#starfield::before", "#starfield::after",
                    "#brainWrap::before", "#brainWrap::after"):
            rule = re.search(re.escape(sel) + r"\{([^}]*)\}", self.body)
            self.assertIsNotNone(rule, sel)
            self.assertIn("pointer-events:none", rule.group(1), sel)

    def test_no_layout_properties(self):
        # 只加光效不改版面：禁止布局属性（伪元素自身尺寸/定位除外，逐条豁免）
        banned = ("grid-template", "flex-direction", "margin", "padding",
                  "font-size", "line-height")
        for prop in banned:
            self.assertNotIn(prop, self.body, prop)

    def test_no_external_refs_no_public_bawei(self):
        self.assertNotIn("url(", self.body)
        self.assertNotIn("@import", self.css)
        self.assertNotIn("八维", self.css)  # 公共面不露八维（17:05）


if __name__ == "__main__":
    unittest.main(verbosity=2)
