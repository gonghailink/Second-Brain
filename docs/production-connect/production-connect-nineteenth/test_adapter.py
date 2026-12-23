import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from matrix_production_adapter import run
r = run()
checks = [
    r["letters"] == sum(r["by_seat"].values()), r["letters"] >= 219,
    r["switch_default"] == "off", "开关关闭" in r["default_off_gate"],
    "平台圈" in r["non_platform_enable"], r["group_members"] == ["commander", "liudi"],
    "未审核开通" in r["vendor_circle_gate"], "标明身份" in r["unlabelled_third_party"],
    "key_ref" in r["byo_no_key_ref"], r["third_party_tag"].startswith("[第三方AI]"),
    "非群成员" in r["non_member_post"], r["deployed"] == 0,
]
print(f"PASS {sum(checks)}/{len(checks)}")
assert all(checks)
