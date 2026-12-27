# 目录核查（S1 · liudi-catalogue-s1-1227）

判定：采集目录 214 卡/127 源真数亲跑对版，与 12:49 真活件零漂移；商用双过 0、三锁齐 0/17、sellable=0、charging=false、registered=0、ignited=0，未点火未首抓未注册。待验收，不自销账。

- begin ack 2026-12-27 13:23:59、taken 13:24:01 北京时间，延迟 21.35 秒，latency_unknown=false，开工行 13:24:02。

## 亲跑真数（2026-12-27 13:24）

- `catalog_adapter.py ~/workspace/sb434` exit 0：files=214、total=214、adapted_valid_bite_ok=1（IRENA，licence conditional_unverified 非可售）、bite_ok=162、bite_mismatch=1（Companies House 跨 registrable-domain，口径待裁）、duplicate_source_ids=49。
- 去重口径：唯一 source_id 127、重复组 49 组共 136 卡、多余复探卡 87、单卡源 78；源分母 127，214 是卡数。
- licence 归类合计 214：conditional_unverified 198、public_domain 7、us_gov_public_data 4、share_alike 3、cc-by 2；归类≠商用门。
- 字段 pending：method 208、updated_at 171、lang 134、auth 未核验 122（预期无钥 81/断连 35/只明写 5/疑似鉴权 1）、api_endpoint 51、official_url 45、title 13、auth_key_reserved 11、official_bite 1。
- `licence13_sign.py --selftest` exit 0：pass=22 fail=0 candidates=13 groups=A8/B2/C2/D1 sellable=0 ignited=0 registered=0；十三源未签、证据未落卡。
- 对照 catalogue-real-20261227（12:49）：全部真数一致，零漂移。

## 缺口谁动

1. 指挥官/主席落字：候选 13 逐组签批、Companies House bite 口径、重复 49 组口径、批五八源验收。
2. 六弟施工（落字后）：证据落卡面单提交回读、字段补官方证据、api 立门、auth 复探。
3. James 保留域：首装首抓、涉付费、法律门、首收价格；签批≠可售≠点火。

边界：只读亲跑，未改真卡、未下载、未调用 API、未点火、未首抓、未注册、未付费、未推仓、未发信、未碰 D1/凭证、未删件。
