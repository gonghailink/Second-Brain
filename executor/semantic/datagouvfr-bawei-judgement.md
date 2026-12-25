# 八维判定 · 意义引擎第六十一源 data.gouv.fr

- 源：data.gouv.fr API（法国官方开放数据门户，udata），官方门 `https://www.data.gouv.fr/api/1/datasets/?page_size=5&sort=-last_update`，无密钥、描述性 UA。
- 真抓：HTTP 200，数据集总数 78,318，真条目 5 条（FFVL 气象信标网 / Parera Mobilité IRVE 动态充电 / Grand Poitiers 投票点划分 / eSIM-iSIM 工业 IoT / Issy-les-Moulineaux 电子信息牌），带 id/slug/组织/licence/创建与修改时间/资源数/格式/标签/官方 URL。
- 探针：`sort=-last_modified` HTTP 400（API 校验拒绝该排序值，有效字段为 `-last_update`，已登记）；organizations HTTP 200 共 7,485 个组织；licenses HTTP 200 共 12 种 licence。
- licence：5/5 有 licence 字段（lov2×4、fr-lo×1），逐数据集 conditional，不可 blanket 声称全站同一 licence。

## 判定
- **过**：源可达、结构真、官方门实查（datasets 200 × organizations 200/7,485 × licenses 200/12 × 无效排序 400）。
- **待补**：gw/阿拉丁送达、逐数据集 licence 核验、资源本体未抓。

## 三角与缺信号
- 三角：官方门实查 × 活源响应 × 前六十源基线（CKAN 系目录面同构，本源为 udata 面）。
- 缺信号：按 `-last_update` 排序首屏 5 条中后 3 条 `last_modified` 明显陈旧（2026-07 / 2026-04 / 2015），说明内部 last_update 与公开 last_modified 口径不一致，排序结果不可当「最新修改」实数；首屏组织分散但非法国代表样本；只抓目录元数据未抓资源本体；count 须带抓取时点；法语标题未译。
- 定位：补法国各级政府/公共机构数据集总索引面（78,318 数据集 / 7,485 组织），dataset id/slug 作对齐硬键、organization slug 作机构过滤键，与 data.europa.eu 法国 catalogue 镜像面互补、由此直插源头。

## 诚实边界
未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻——链未闭环不销账。
