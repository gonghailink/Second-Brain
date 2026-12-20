# 售卖站免费面样机（batch544/storefront-free-face）

判定**样机过**，测试 **13/13 过**（本席实跑），凭证扫描 0 命中。
承图纸 batch503 v13、batch534 八形态⑧免费面、六弟 LIUDI070
「漏斗最弱环沙盒→付费」意见。免费面是非售卖的引流形态：
目录元数据 + 头条 + 沙盒试用，公式与深账不泄漏。

## 实物

- `storefront_free_face.py` 8,417B（sha256 `c360396d…d3e12a`）：
  公开目录白名单 + 头条锁值 + 泄漏闸 + 零注册沙盒 Key
- `free-face.json` 29,126B：模块真跑生成，前端/文档直接读
- `sample-output.json` 818B：沙盒 demo 真跑（发 Key→目录→粮食示例
  形状→付费 scope 被挡→升级入口，漏斗计数）
- `test_storefront_free_face.py` 3,574B，13/13

## 实数（注册表 v5 一手读，含 batch539 who-hidr 后 83 源）

- 免费目录 **83 源**全进元数据面，付费合格 **25** 只标布尔不供数，
  其余 58 fail-closed 只露目录不露数据。
- 目录白名单字段：id/domain/institution/dataset/frequency/coverage/
  licence/paid_api_eligible/freshness_sla_days；entry/probe/shelf/
  brain_pointer/conflict_check/calibre/collection 等内部字段不出，
  泄漏闸禁键+禁串双扫，出站 payload 实测 pass，注入坏字段实测拦截。
- 头条炼金七指标只露名+可售标记，数值全锁
  （value=null, paid_switch_required）；付费可售仍 **1/7** 粮食覆盖，
  其余 6 件带 deep_ledger_upsell 引流位（只在答不了时出现）。
- 沙盒：零注册发 Key、哈希存储明文只显一次、scope 只限
  catalog.read + indicator.grain.sample、付费五 scope 全挡并给
  open_switch 升级入口；示例响应形状真、数值明标 example_only
  不冒充实数；配额/过期占位（20 次/日、7 天，团队定案前不定版）；
  漏斗六环计数（目录/头条/发 Key/沙盒调用/付费挡/升级点击）。

## 回归注记

batch534 形态目录测试现 2 红（test_registry_82_paid_25、
test_free_funnel_all_catalog_only）：系 batch539 注册 who-hidr 后
注册表 82→83 源、其测试写死 82 的预期漂移，非本件改动；
本件按 83 源实读，付费合格 25 不变。batch534 目录重跑归其线。

## 待补

免费面入母体直卖/独立站前端与截图验收、沙盒配额与头条判定色
真实值口径定案、SEO/内容归因接 M12、脑内《数据炼金方式》
91b7698e 登记待 embedding 恢复亲写、施工时点保留域。
未部署、未接支付、未接生产总线，`bus_or_brain_access=false` 单测守。
