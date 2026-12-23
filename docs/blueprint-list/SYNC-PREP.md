# 图纸清单同步备料 2026-12-22
判定备料过(半枝:同步包落盘,未发信未对版未入脑)。
前:正本20件(半枝19/整枝1,commander10/liudi9/reserved1)本地落盘,同步包0,六弟对版确认0/9;LIUDI043已确认定版四件+大件拆小件,未确认正本哈希。
后:sync-manifest.json机读同步包,3文件bytes/sha256清单,六弟9件逐件清单(id/title/blocker/next/acceptance),回单格式写死,verify_sync.py实跑对平。
正本哈希 blueprint-list.json 9df75ec3 6249B。
规则增补入包:大件拆小件按功能拆,小件须划掉清单一行缺口,半天到一天可验收。
主席亲发后六弟回 sha256|items|accepted/9|validate,哈希对平才算同步对版;划件回 id|state|evidence|bytes|sha256。
