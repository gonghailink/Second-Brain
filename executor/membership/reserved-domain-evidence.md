# 会员真链保留域清单真样本(2026-12-25,只本地)

12 道保留域闸逐项登记:支付开闸/价格正式批准/支付回调验签/生产DB/gw总线接线/驾驶舱注入/部署上线/账号凭证/法律条款/退款批准/死信重放鉴权/多租户隔离。
每闸 owner=helmsman、status=RESERVED_NOT_OPEN、flips_true_number=false;本地对应格存在 8/12(脚本实查目录存在性)。
清单 reserved-domain-list.json 4,208B sha256 68b35268…;独立读回 7/7 ALL PASS。
诚实边界:本地格存在不等于开闸;任一闸未过掌舵人保留域确认,会员真数 0/15 不翻、price=null、sellable=0、未部署。
入仓建议 executor/membership/reserved-domain-evidence.md。
