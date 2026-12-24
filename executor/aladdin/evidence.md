# 阿拉丁采集真跑一格证据 (2026-12-25)
- 目录卡驱动: usgs-earthquake-api 卡 (official FDSN door, public domain attribution)
- 新切片采集: minmagnitude=4.5 limit=10 (非卡面复制), HTTP 200, 真条目 10, raw 7434B
- 本地湖分区: lake/usgs-earthquake-api/minmag4.5/2026-12-25/{raw-response,entries,manifest}.json
- 幂等: entries 哈希不变复跑 skip_idempotent (raw 含 generated 时间戳故以 entries 哈希判重)
- 独立读回 verify_readback.py 8/8 PASS
- 首选 World Bank GDP 切片采集超时 (30s read timeout) 如实记, 换独立源 USGS 成功, 未重试 WB
- 边界: 只本地湖, 未送 gw/大脑, 未部署, price=null sellable=0 真数未翻
