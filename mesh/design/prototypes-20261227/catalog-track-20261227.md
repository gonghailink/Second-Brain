# 目录卡缺口追踪表（S6 · liudi-catalog-track-s6-1227，2026-12-27）

判定：214 卡缺口全量追踪表建成，真数亲跑复算与登记对版、零漂移；缺口未清、裁定未落，不改真卡、不自裁，sellable=0、charging=false、商用双过 0、三锁齐 0/17。不自销账，待指挥官逐项落字+验收。

- begin ack 2026-12-27 09:34:33、taken 09:34:34 北京时间，真延迟 34.48 秒，latency_unknown=false，开工行 09:34:36。
- 仓头亲核：sb434 fetch 后 origin/main=`05dfc3f2`（LIUDI082 knock2 + batch8 prototypes pushed），与派单仓头一致，工作树干净。旁证 triad all PASS，REFERENCE 24,699B 子弹头 grep 1。

## 一、214 卡总盘（本单亲跑复算）

`catalog_adapter.run(sb434)` + `catalog_bite_check.py` 复算：

| 项 | 真数 | 说明 |
|---|---|---|
| 卡总数 | 214 | =127 源（承登记口径，本单未重数源数） |
| bite_ok | 162 | A 案现行口径 |
| bite_mismatch | 1 | 唯一 `companies-house-bulk` |
| adapted_valid_bite_ok | 1 | IRENA，许可 conditional_unverified，非可售 |
| duplicate_source_ids | 49 | 重复组 49，索引一源一次、历史保留不删 |
| 商用双过 | 0 | 骨架齐≠可售 |
| sellable / registered | 0 / 0 | 未点火、未首抓、未注册 |

许可类分布（214）：conditional_unverified 198、public_domain 7、us_gov_public_data 4、share_alike 3、cc-by 2。conditional 198 是最大缺口面：许可未逐源核实前不得升格标 cc-by。

## 二、字段缺口追踪（pending_by_field，214 卡）

| 缺口字段 | 卡数 | 占比 | 关闭路径 | 状态 |
|---|---|---|---|---|
| method | 208 | 97% | 逐源补采集方法（官方 API>rae>爬虫兜底序） | pending |
| updated_at | 171 | 80% | 逐源补更新时间口径 | pending |
| lang | 134 | 63% | 补语言标注（翻译网关口径） | pending |
| api_endpoint | 51 | 24% | 有 API 源补端点、无 API 标明 | pending |
| official_url | 45 | 21% | 补官方入口（其中骨架 missing 18） | pending |
| title | 13 | 6% | 补标题 | pending |
| auth_key_reserved_unresolved | 11 | 5% | 钥匙保留未办，凭证保留域不自办 | pending·保留域 |
| auth 未验四类 | 81+35+5+1=122 | 57% | no_key 预期 81／不可达 35／公开读未验 5／疑需鉴权 1，逐类核 | pending |
| official_bite | 1 | — | 见第三节裁定 | pending·待裁 |

骨架错误面（skeleton_errors_ex_bite）：missing method 208、updated_at 171、lang 134、api_endpoint 51、official_url 18、auth 17、title 13。缺口关闭须逐卡落字段+复算回读，件数不算关闭。

## 三、bite mismatch 1 卡追踪（待指挥官裁口径）

- 卡：`companieshouse-catalogue-card.json`，source_id `companies-house-bulk`；official 域 `companieshouse.gov.uk` 对 api 域 `service.gov.uk`，跨 registrable 域。
- A 案维持 mismatch（现行）：bite_ok 162／mismatch 1，CH 卡常驻 pending 或拆 bulk/API 两卡。
- B 案同主体证据表放宽：模拟 bite_ok 163／mismatch 0，翻转仅此卡；该卡另有 auth/lang/method 缺口，adapted_valid 仍不过、商用双过仍 0。
- 本单亲跑：`catalog_bite_check.py --selftest` 11/11 exit 0；复算 A 162/1、B 163/0 flipped=[companies-house-bulk]，与 08:24 登记逐数对版。裁哪案待指挥官落字（裁定十二件之⑧，倾向维持 mismatch）。

## 四、许可 13 追踪（待指挥官逐组落字）

承 `licence13-sign-20261227.md`，本单亲跑 `licence13_sign.py --selftest` 22/22 exit 0（groups=A8/B2/C2/D1 sellable=0 ignited=0 registered=0）：

| 组 | 源数 | 源 | 状态 |
|---|---|---|---|
| A 许可面过 | 8 | Census／GeoNames／OpenAlex／ROR／SEC／USGS／Wikidata／WorldBank | 未签，签后只到 licence_face_signed |
| B 有条件 | 2 | NASA 逐 item／ORCID 公开文件面 | 未签，整源不放行 |
| C share-alike | 2 | Open Food Facts／UNESCO UIS（214 卡 share_alike 共 3 含 OSM） | hold，闭源排除 vs 开放衍生面二选一未落字 |
| D 整源停 | 1 | Mauritius 逐数据集 | 永不 blanket 放行 |

签批≠可售≠点火：ignition_ready 须许可签批＋字段缺口清＋三锁齐（0/17）＋James 首装首抓放行，四件缺一即 false。

## 五、批五八源追踪（待指挥官逐源落字）

承 `batch5-sign-20261227.md`，本单亲跑 `batch5_sign.py --selftest` 15/15 exit 0（pass_face=2 conditional_half=5 stop=1 signed=0 ignitable=0）：

| 源 | 组 | 状态 |
|---|---|---|
| 世行 WDI | 过面 | pending_commander_signature |
| WPP | 过面·数据文件面半过 | stop_data_file_face_half，整源不可签 |
| IMF WEO | 条件半 | stop_outside_gate，商用/批量/LLM 训练须书面许可 |
| BIS | 条件半 | pending，套餐内含不额外收费才可签 |
| WHO | 条件半 | pending，GBD 涉付费停报 James |
| FAOSTAT | 条件半 | pending，出版物 NC-SA 停 |
| WIPO | 条件半·分面 | stop_split_faces_only，PCT 付费档停报 James |
| SIPRI | 停 | stop_outside_gate，商用不过 |

## 六、追踪判定序（裁到哪件开哪件）

1. 指挥官落字：bite 口径（⑧）→许可 13 逐组（⑥）→批五逐源（⑦）；C 组 share-alike 二选一单独落字。
2. 落字后唯一操作人逐卡补字段（method/updated_at/lang 优先大头），单提交+214 卡复算回读，缺口数下降才算关闭。
3. 三锁齐 0/17 未动前，任何签批不升 sellable、不点火；首装首抓、注册、收费等 James 放行（保留域）。
4. IMF/SIPRI/WPP 数据文件面/WIPO 整源停门外不升格；涉付费（GBD、PCT）停报 James。

边界：只做追踪表+亲跑复算，未改真卡、未改适配层、未自签、未点火、未首抓、未注册、未下载、未调用 API、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。
