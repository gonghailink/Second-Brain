# 裁定包刷新 · 指挥官待裁清单（2026-12-27 08:05 北京时间）

代码 `liudi-ruling-refresh-s1-1227`，S1。begin ack 2026-12-27 08:06:23、taken 08:06:25 北京时间，真延迟 49.12 秒，latency_unknown=false，开工行 08:06:27。
仓头亲核：sb434 fetch 后 HEAD=origin/main=`3b06bf97`（LIUDI078 撤离预核件落仓+今晨真样机清单），工作树干净。
承 `ruling-bundle-20261227.md`（02:49 版 15 件）刷新到 08:05：今晨 07:33 后真样机/补丁已把多件待裁的施工面备好（本地未部署、件数不算疗效），裁到哪件施工哪件；CMD434（08:00 双账补单）已由 LIUDI077 回执+LIUDI078 落仓预核件 `mesh/design/evac-precheck-20261227.md`（4308B sha256 `c05811c7…2596` 亲核对版）。只汇总、不自裁；不自销账，待指挥官逐件落字。08:50–09:00 敲席核恢复时一包呈裁，掌舵人不用传话。

## 逐件待裁（选项 / 倾向 / 裁后施工动作）

### 1. 矩阵开关 A/B
- 现状：`entitlement.js:46` matrix_social reservedOff 全关含管理员；后端 canUseVerdict/authorize 管理员超集直通无 reserved 检查，三面两判。A 案本地补丁已建成亲跑 20/20（`matrix-fix-patch-20261227.md`，三面 reserved 闸都在管理员直通之前，switchState 未显式 on 永远关）。
- 选项：A 开关面优先全关含管理员（六弟倾向，与现行注释一致）/ B 管理员豁免（须明文改 entitlement 注释与判定序）。
- 裁后：裁 A → 唯一操作人单提交应用 A 案补丁 + 仓内 typecheck/测试 + 生产回读三面；裁 B → A 案补丁作废另出，注释与判定序同步改齐不留双口径。裁前不称已关死/已开放，sellable=0、price=null 不变。

### 2. 五中心五档位
- 现状：对版闸 `centers-tier-check-20261227.md` 亲跑真仓五中心全 `pending_ruling`：技能 free/开 vs 开关表缺行；数据 entry/关 vs `data_interface` medium/finalized（候选 `data_sale` medium/draft）；创作 entry/关 vs `document_creation` free/finalized（候选 advanced medium/draft，主行取舍待落字）；任务 free/开 vs `task_center` medium/draft；会员 free/开 vs 缺行。任务中心样机已建成 24/24（tier_mode=pending 双报）、技能中心开关行两案补丁已备 18/18。
- 选项：逐中心裁 free 默认开 / 按本体档位（advanced/medium）/ 主行取舍（数据、创作各二选一）；六弟倾向技能/会员 free、任务裁一面定版 finalized，数据/创作主行只留一行。
- 裁后：照闸 `needs_fix_*` 面施工——补开关行/改骨架/定版 finalized，任务中心门牌+容器+JS 进本体（本体现 4/5），同步闸映射，仓内测试+截图回读。裁前不建门牌不称五中心齐。

### 3. fresh 两案
- 现状：续报 300 秒 vs fresh≤180 秒结构错位，paired_fresh 时真时假（相位轮转，非结构修好）；工作台刷新样机已建成 17/17，默认 pending 不自裁。
- 选项：A 续报 ≤150 秒（真 180 秒新鲜，须核 D1 写预算）/ B fresh ≤330 秒（六弟倾向，零额外写）。
- 裁后：按裁定口径接台面刷新自动化+两席同源+单台面收敛，样机 stale_after/lease 参数落定；裁前不称实时对齐，production_ready=false。

### 4. 生产 gw 唯一操作人交接
- 现状：CMD431 定撤离唯一操作人六弟一人、指挥官只定序验收；但生产 gw 会员面原为指挥官装机、仓内盘点覆盖不到（membership_admin/sales_stopped/superset_ok 本仓 0 命中）。预核件已落仓，卡点明列此件等 08:50 定。影子归因闸 16/16、回滚演练 21/21、mock 闭环 20/20、撤页八回读闸（本地 1/8、生产 7 pending）均已备。
- 选项：A 指挥官亲口确认交接、六弟一人切判（切前报掌舵人，生产切换属保留域）/ B 指挥官亲操生产 gw 面、六弟备件回读。
- 裁后：先盘点生产面清单（只读）→ 影子真对账（指挥官报 728/704/24 六弟未亲核，差异未归因清零不切）→ 单开关 judge_source 切流+回滚点 → 撤页八件生产回读 → 第 6 步指挥官回读验收才销账。sellable=0、charging=false 不动，首收价格掌舵人裁。

### 5. 星图冻结两裁
- 现状：五门牌本地补丁已建成（无 id 5→0、提前闭合两组删+尾补、守卫探针副本 pass），补丁副本索引重建样机 4,221 星/缺口 0/覆盖 100%（productionReady=false，不顶替正式 2,834/候选 3,543）；本体未改、守卫 fail-closed 生效中。
- 选项：①放行冻结窗+裁唯一操作人 / 不放行继续守卫；②五门牌候选名（star-map-zhixian/semantic-search/latest-architecture-blueprint-cmd067/user-full-journey/switch-family-expansion-six，零碰撞）照用或改名，布局区两件补/豁免。
- 裁后：窗内单提交应用补丁→守卫探针本体 pass→索引重建换正式→回读星数/覆盖；裁前不进窗不换索引。

### 6. 许可 13 组
- 现状：候选 13 逐件细标 13/13：A 过 8（Census/GeoNames/OpenAlex/ROR/SEC/USGS/Wikidata/World Bank）、B 有条件 2（NASA 逐件/ORCID 公开字段）、C share-alike 2（Open Food Facts/UNESCO UIS）、D 整源不过 1（毛里求斯逐数据集）。商用双过仍 0、sellable=0。
- 选项：逐组落字过/有条件/停；C 组二选一：排除闭源售卖面（六弟倾向先行）/ 另设同许可开放衍生面（七闸 fail-closed 骨架已备，open_derivative_ready=0）。
- 裁后：落字只解锁目录卡标注，不等于可售/点火；仍须字段缺口补齐+三源锁+掌舵人首装首抓放行。

### 7. 批五八源
- 现状：`batch5-ruling2-20261227.md` 八源：过面 2 / 有条件半过 5 / 停 1。世行自产过；BIS/WHO/FAOSTAT 有条件；IMF 半过停门（商用/自动批量/LLM 训练须书面许可，申请包备好未发）；WPP 数据文件面半过不升格；WIPO 半过停（统计面不转售、PATENTSCOPE 不自动抓、PCT 涉钱停报掌舵人）；SIPRI 商用不过停门。
- 选项：逐源落字；细口径一并裁：IMF 申请渠道、WPP 数据文件升格与否、BIS 高档价差、FAO 纯售卖 vs 推广边界、SIPRI 替代锁、WIPO 三面。
- 裁后：落字后仍须掌舵人首装/首抓放行才点火；三锁齐仍 0/17，不注册不首抓。

### 8. Companies House bite
- 现状：目录 214 卡/127 源、bite_ok=162、mismatch=1（Companies House 跨 registrable-domain）、adapted_valid_bite_ok=1（IRENA，许可 conditional 未核不可售）、重复 49 组；字段缺口 method208/lang134/updated_at171/api51/official45/title13。
- 选项：bite 判定口径裁跨域算过/算 mismatch（六弟倾向维持 mismatch、单列跨域白名单须逐件落字）；title 兄弟名去重、重复 49 组口径一并落字。
- 裁后：按裁定口径重跑分类器计数对版，目录卡逐源一份、历史保留不删；骨架齐不等于可售。

### 9. 商店广告档位
- 现状：骨架广告 medium 及以上、entry 只开店 vs 本体 `virtual_ads minTier=entry`（advanced/entry/finalized，前端 JS 在位，price=null purchasable=false）。佣金三口径分开不变：商品 10%、广告费 0、数据代理平台 60–70%。
- 选项：裁以骨架为准（改本体 minTier=medium）/ 以本体为准（改骨架 entry 可投）；六弟倾向骨架口径，广告是高级开关。
- 裁后：另一面同步改齐+开关表测试回读；店铺/广告经会员开通、内容存用户仓，法律门+掌舵人定价前不收费。

### 10. 客服类目
- 现状：骨架 10 类目、硬门 7 类（钱/退款/处罚/承诺/隐私/凭证/法律只分诊不终裁）vs 本体 5 话题、`needs_human_review` 只标退款与申诉，其余硬门落「其它」不标；驾驶舱客服前端缺。
- 选项：裁骨架 10 类/7 硬门为准（六弟倾向，掌舵人 2026-12-14 定版只分诊）/ 本体 5 话题为准（须明文改硬门范围）。
- 裁后：同步改齐类目表+硬门标记+前端面，测试覆盖七硬门逐件升级人工；裁前不称客服面闭合。

### 11. 语言 12 语扩展口径
- 现状：`i18n.js` 12 语（en/zh/ja/ko/de/fr/es/it/pt/nl/sv/pl），首批 7 种全在、多出 it/pt/nl/sv/pl 五种；默认 en、缺词回退 en。第二入口撤除补丁已建成（i18n 测试 13/13，含第三处牵连与孤儿词条清理）、服务端记忆样机 18/18，均本地未进本体。
- 选项：12 语扩批落字照收（六弟倾向，发达国家语言+中文、总设置唯一入口不变）/ 回退首批 7 种（删五语词表）；reload 即时切换二选一一并落字。
- 裁后：唯一操作人单提交应用第二入口补丁+截图回读，服务端偏好列另单施工（跨设备恢复）；裁前语言面不称全闭合（no_server_memory 偏差在）。

### 12. 试跑四槽
- 现状：三引擎试链冻结包 sha `c8c31bc0…9034` 不改，12 题/48 跑/25 格参数冻结，run_ready=False；四槽空：基座模型版本、检索快照 sha（embedding DEGRADED 须明标降级面）、盲评两评者+分歧第三评、指挥官确认开跑。CMD434 未填槽。
- 选项：填齐四槽确认开跑（同题同预算，胜负线 D−A≥0.15 单调）/ 暂缓等 embedding 恢复再跑（六弟倾向：槽可先填、检索快照等恢复或明标降级二选一落字）。
- 裁后：开跑只验方法不施工，接近完美才呈掌舵人定版；缺一槽不开跑、不改冻结包哈希。

## 掌舵人保留域（晨包只报，不代裁）
首笔真收费与价格（sellable=0、charging=false、法律 12 门未送审）；采集首装/首抓/注册放行与涉付费源；用户仓真建仓点头（生命周期样机 26/26 已备，warehouse_created=false）；通话开闸；OAuth 扩白名单/写 scope/钱配额。军师 API 永不外卖不变。

## 边界
只刷新待裁清单，未自裁任何一件，未改本体、未部署、未收费、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED（07:15 timeout）、书办 250 闭合 0。REFERENCE 子弹头 08:00 窗又被整点覆盖、主席已重落 24,699B grep1 行126，根治等 canonical 同步+sync_verify。不自销账，待指挥官逐件落字验收。
