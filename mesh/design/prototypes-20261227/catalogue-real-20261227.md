# 目录许可真活（S3 · liudi-catalogue-real-s3-1227）

判定：目录 214 卡/127 源、许可候选 13（A8/B2/C2/D1）、三源三角锁齐 0/17，亲跑对版；商用双过 0、sellable=0、charging=false、registered=0，未点火未首抓未注册。缺口不在件数，在落字与证据；待验收，不自销账。

- begin ack 2026-12-27 12:49:31、taken 12:49:32 北京时间，延迟 17.87 秒，latency_unknown=false，开工行 12:49:33。

## 亲跑真数（2026-12-27 12:49 后）

- `catalog_adapter.py ~/workspace/sb434` exit 0：files=214、total=214、adapted_valid_bite_ok=1（IRENA，licence conditional_unverified 非可售）、bite_ok=162、bite_mismatch=1（Companies House 跨 registrable-domain，口径待裁）、duplicate_source_ids=49。
- 去重口径（catalog-dedup-20261226 亲跑对版）：唯一 source_id 127、重复组 49 组共 136 卡、多余复探卡 87、单卡源 78；源计数分母一律 127，214 是卡数不虚报源数。
- licence 归类合计 214：conditional_unverified 198、public_domain 7、us_gov_public_data 4、share_alike 3、cc-by 2；归类≠商用门，商用双过仍 0。
- 字段 pending：method 208、updated_at 171、lang 134、auth 未核验 122（预期无钥 81/断连 35/只明写 5/疑似鉴权 1）、api_endpoint 51、official_url 45、title 13、auth_key_reserved 11。
- `licence13_sign.py --selftest` exit 0：pass=22 fail=0 candidates=13 groups=A8/B2/C2/D1 sellable=0 ignited=0 registered=0；十三源未签、证据未落卡。
- 三锁（collection-locks-20261226）：十七类补正稿 17/17 全核，批一至四半锁/提案，批五八源实查待验收；完整三锁 0/17，公开面过/许可过/补正全核都不升格三锁齐。

## 许可 13 分组

- A 许可面过 8：Census、GeoNames、OpenAlex、ROR、SEC、USGS、Wikidata、World Bank（署名/分面义务逐源在 licence13-sign 表内）。
- B 有条件 2：NASA 逐 item 查 restriction；ORCID 只 Public Data File CC0，Public API 非商用停门外。
- C share-alike 2：Open Food Facts（ODbL/DbCL/CC BY-SA 三层）、UNESCO UIS（CC BY-SA 含提取日期）；闭源独占售卖冲突，未落字停门外，214 卡 share_alike 共 3 含 OSM 同口径。
- D 整源停 1：毛里求斯逐数据集验 license_id，永不 blanket 放行。

## 缺口谁动

1. 指挥官落字：候选 13 逐组签批（A 签许可面/B 签闸后入/C 二选一：闭源排除或另开开放衍生面/D 签整源停）；Companies House bite 口径；title 兄弟名去重 7、重复 49 组口径；批五八源验收。
2. 六弟施工（落字后唯一操作人）：证据字段落卡面（OpenAlex 卡注更新+抓取证据、NASA/ORCID 两旗、OFF 三层标）单提交回读；字段真活 method 157/lang 95/updated_at 130 回生产面补官方证据，api 无门 51 先立门，auth 复探 35/验公开读 81/立鉴权面 5。
3. 三锁补证：逐类补独立锁与许可原文（WPP 许可原文、IMF 商用申请、SIPRI 书面授权、能源/GBD 涉付费停报 James），逐类判定过/不过/待补；补正稿全核不算锁齐。
4. James 保留域：首装首抓放行、涉付费（能源/GBD/SIPRI 报价/IMF 商用）、法律门、首收价格；签批≠可售≠点火，ignition 须许可签批+字段补齐+三锁齐+James 放行四件齐。

边界：只读亲跑+汇总既有件，未改真卡、未下载、未调用 API、未点火、未首抓、未注册、未付费、未申请许可、未推仓、未发信、未碰 D1、未删件；sellable=0、charging=false、registered=0、ignited=0，embedding 仍 DEGRADED（本件不依赖向量）。
