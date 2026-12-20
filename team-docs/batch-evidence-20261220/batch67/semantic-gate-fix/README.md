# 语义入层闸面两修 (batch67 逐线补位线, 2026-12-20)

修 batch64《语义入层六》两处真接缝, 照其第五节规格施工:
import batch51 `SemanticIngest` 真器官不重写管线, 子类
`SemanticGateFix` 只升闸面。

- 接缝一 cn-health domains 列表: REGISTRY 每类 `domain` ->
  `domains`; cn-health `[nhsa.gov.cn, gov.cn]` 主源在前对照在后,
  其余八类单元素承现值; `domain` 兼容键 = domains[0]
  (dims.entity 取主源域不变)。域名闸 host 命中任一登记域才过;
  `card_role=primary`/无 role 须命中首域, `cross_check` 须命中
  非首域, 串位拒; 未知 role 拒。**最长域定归属**:
  nhsa.gov.cn 本身是 gov.cn 子域, 主源 host 同时命中两域,
  取最长命中域判 role, 否则对照卡填主源域会蒙混过闸
  (本席测试首跑实证后修)。
- 接缝二 long-cn segment 类型闸: segment 非字典/缺
  page_from/page_to/页码非正整数 (bool 不算)/page_to<page_from
  一律 IngestError, 不再 AttributeError 打穿 `ingest_many`
  逐条隔离; 非 segment 类带 segment 也验类型。

测试 `test_semantic_gate_fix.py` **6/6 过**: batch64 规格四项
(双卡各过其域/主源填对照域拒/segment 字符串 IngestError 且
坏卡隔离好卡照入/字典形态过) + 九卡探针重跑 (合成填满
9/9 过闸、null 模板 9/9 拒) + 单域类不变。batch51 原
12 项回归本席复跑 12/12 不破。合成文本只验闸面不冒充语料。

判定: 样机闸面两修过。待补——原文采集存货架与真卡入层
(真卡仍 0)、货架落点/long-en 等价两裁、eu-trade 合并版与
us-sec 节选定版、盲测真数、十七类正本对齐、真嵌入/重排经
gw 总线、D1 化前读写预算。未部署未接生产总线。
