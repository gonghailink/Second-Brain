#!/usr/bin/env python3
"""批五八源签批判定闸: 签批准备, 不自签不点火。

分组(承 batch5-ruling2-20261227.md, 不升格):
  过面2   = 世行自产面 / WPP 出版物面 (WPP 批量数据文件面仍半过)
  条件半5 = IMF半过停门 / BIS有条件 / WHO有条件 / FAOSTAT有条件 / WIPO分面半过
  停1     = SIPRI 商用不过停门外
签批 != 点火: 指挥官逐源落字后仍须三锁齐(3) + 规格十节齐 + 掌舵人首装首抓放行,
才 ignitable; 未签一律 pending。IMF/SIPRI 即使误签也停门外(须书面许可/授权先到)。
WIPO 分面: 仅逐件标 CC BY 4.0 面可签; 统计转售/PATENTSCOPE 停; PCT derivative 付费停报 James。
"""
SOURCES = {
    # id: (group, signable_face, stop_reason_or_None)
    "worldbank": ("pass_face", True, None),
    "wpp": ("pass_face", False, "data_file_face_half"),  # 出版物面过, 数据文件面半过不可签整源
    "imf": ("conditional_half", False, "written_permission_required"),
    "bis": ("conditional_half", True, None),
    "who": ("conditional_half", True, None),
    "faostat": ("conditional_half", True, None),
    "wipo": ("conditional_half", False, "split_faces_only"),  # 整源不可签, 只签分面
    "sipri": ("stop", False, "commercial_not_allowed"),
}
WIPO_FACES = {
    "cc_by_marked": True,
    "ip_statistics_resell": False,
    "patentscope_bulk": False,
    "pct_derivative": False,  # 付费档, 停报 James
}

def verdict(source, signed=False, locks=0, sections=0, james_release=False):
    row = SOURCES.get(source)
    if row is None:
        return "unknown_stop"
    _group, signable, stop = row
    if stop and source in ("imf", "sipri"):
        return "stop_outside_gate"
    if not signable:
        return f"stop_{stop}"
    if not signed:
        return "pending_commander_signature"
    if locks < 3:
        return "signed_pending_three_locks"
    if sections < 10:
        return "signed_pending_spec_sections"
    if not james_release:
        return "signed_pending_james_release"
    return "ignitable"

def wipo_face_verdict(face, signed=False, locks=0, sections=0, james_release=False, paid_signed=False):
    if face not in WIPO_FACES:
        return "unknown_stop"
    if face == "pct_derivative" and not paid_signed:
        return "stop_pending_paid_license_james"
    if not WIPO_FACES[face] and face != "pct_derivative":
        return "stop_outside_gate"
    if not signed:
        return "pending_commander_signature"
    if locks < 3:
        return "signed_pending_three_locks"
    if sections < 10:
        return "signed_pending_spec_sections"
    if not james_release:
        return "signed_pending_james_release"
    return "ignitable"

def counts():
    from collections import Counter
    return Counter(g for g, _s, _r in SOURCES.values())

def selftest():
    cases = [
        (verdict("sipri", True, 3, 10, True), "stop_outside_gate"),
        (verdict("imf", True, 3, 10, True), "stop_outside_gate"),
        (verdict("wpp", True, 3, 10, True), "stop_data_file_face_half"),
        (verdict("wipo", True, 3, 10, True), "stop_split_faces_only"),
        (verdict("worldbank"), "pending_commander_signature"),
        (verdict("worldbank", True, 2, 10, True), "signed_pending_three_locks"),
        (verdict("bis", True, 3, 9, True), "signed_pending_spec_sections"),
        (verdict("who", True, 3, 10, False), "signed_pending_james_release"),
        (verdict("faostat", True, 3, 10, True), "ignitable"),
        (verdict("nope", True, 3, 10, True), "unknown_stop"),
        (wipo_face_verdict("ip_statistics_resell", True, 3, 10, True), "stop_outside_gate"),
        (wipo_face_verdict("patentscope_bulk", True, 3, 10, True), "stop_outside_gate"),
        (wipo_face_verdict("pct_derivative", True, 3, 10, True), "stop_pending_paid_license_james"),
        (wipo_face_verdict("cc_by_marked"), "pending_commander_signature"),
        (wipo_face_verdict("cc_by_marked", True, 3, 10, True), "ignitable"),
    ]
    bad = [(g, w) for g, w in cases if g != w]
    assert not bad, bad
    c = counts()
    assert c == {"pass_face": 2, "conditional_half": 5, "stop": 1}, c
    # 现状: 无一源已签, ignitable 必须为 0
    assert all(verdict(s) != "ignitable" for s in SOURCES)
    print(f"selftest ok pass={len(cases)} fail=0 sources=8 pass_face=2 conditional_half=5 stop=1 signed=0 ignitable=0 sellable=0")
    return 0

if __name__ == "__main__":
    import sys
    if "--selftest" in sys.argv:
        raise SystemExit(selftest())
    for s in SOURCES:
        print(s, SOURCES[s][0], verdict(s))
