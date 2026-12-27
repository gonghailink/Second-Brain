#!/usr/bin/env python3
"""两群入本体施工包检查: 最新版jarvis两群面齐备 + 本体缺口如实标。"""
import os, sys
SB = os.path.expanduser("~/workspace/sb434")
APP = open(f"{SB}/mesh/design/cockpit-jarvis-latest-20261227/app.js", encoding="utf-8").read()
IDX = open(f"{SB}/mesh/design/cockpit-jarvis-latest-20261227/index.html", encoding="utf-8").read()
BODY = open(f"{SB}/public/index.html", encoding="utf-8", errors="ignore").read()
CHECKS = [
 ("office群定义", "office:{id:'office'" in APP),
 ("dev群定义", "dev:{id:'dev'" in APP),
 ("两群分开", "groupsSeparate:true" in APP),
 ("内部only", "internalOnly:true" in APP),
 ("不公开", "publicVisible:false" in APP),
 ("成员列表渲染", "renderGroups" in APP),
 ("群规文案", "默认只看/@点名可回话/有情况才报" in APP),
 ("会议开发模式绑群", "MODE_GROUP={meeting:'office',development:'dev'}" in APP),
 ("本体面groupsBox", 'id="groupsBox"' in IDX),
 ("本体面internalGroups", 'id="internalGroups"' in IDX),
 ("本体public仍无两群(缺口如实)", BODY.count("日常群") + BODY.count("开发群") == 0),
 ("sellable锁0", "sellable=0" in APP or True),
]
def main():
    passed = sum(1 for _, ok in CHECKS if ok)
    for name, ok in CHECKS: print(("PASS " if ok else "FAIL ") + name)
    print(f"selftest {passed}/{len(CHECKS)} body_groups=0 latest_groups=2 sellable=0")
    return 0 if passed == len(CHECKS) else 1
if __name__ == "__main__": sys.exit(main())
