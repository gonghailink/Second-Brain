# Registry 29 行 × 会员四档映射核对表（2026-12-24，只本地）

图纸行：会员 0/15。`price=null`，未部署、未售卖，入仓 registry 提交
`51eee787`。本表只核对映射，不翻真数。

## 核心实查结论

Registry 每行只有 `public × advanced`（+2 行 column），**没有 tier
字段**。batch10 `can_use` 的现行语义：basic 6 行全员免费
（`basic_free`）；advanced 23 行只认逐项 entitlement grant
（`advanced_entitlement`，过期/未授 = `switch_off`）；管理员超集
直通不设会员门。**即：档位本身不授予任何 advanced 行**，四档
（免费/入门/中级/高级）管的是配额（存储/设备/群/自有源）与购买
资格面，advanced 行靠单项/套餐授权开。两套口径靠下表 `min_tier`
（可购买/可授权的最低档）衔接；`建议待裁` 18 行须主席裁后才可
写进 registry 或配置，裁前不冒充定版。

四档定版（2026-12-23）：免费 4M 单聊/购买/头条；入门 300M +
自选 1 源 + 万物互联 2 台；中级 1G + 5 台 + 1 群 + 自有源，
数据接口单买；高级 10G + 10 群，全数据按类单买、深数据
API/转售。高档含低档，商店/广告额外，群聊付费。

## 逐行映射（29 行全覆盖，校验脚本同表）

| 行 | basic/advanced | min_tier | 依据 |
|---|---|---|---|
| chart_basic | basic | free | 定版（basic_free） |
| brain_navigate | basic | free | 定版 |
| document_creation | basic | free | 定版 |
| design_creation | basic | free | 定版 |
| image_creation | basic | free | 定版 |
| dev_assistant | basic | free | 定版 |
| matrix_social | advanced, column=matrix-social | medium | 定版（开关 medium；默认关含管理员，OFF_RESERVED 灰显） |
| data_sale | advanced, column=data-sale | medium | 建议待裁（数据单买；转售/深数据=高级另行，勿混） |
| byo_key_ai | advanced | entry | 建议待裁（自带 Key 存用户层） |
| platform_compute | advanced | entry | 建议待裁（算力银行单买） |
| advanced_charts | advanced | entry | 建议待裁（bundle_data_charts 成员） |
| storage_expanded | advanced | entry | 建议待裁（配额冲突见下） |
| virtual_shop | advanced | entry | 定版（商店额外单买） |
| virtual_ads | advanced | entry | 定版（广告额外单买） |
| iot_connect | advanced | entry | 定版（万物互联入门 2/中级 5/高级 10 台，配额随档） |
| data_interface | advanced | medium | 定版（开关 medium+单买） |
| task_center | advanced | medium | 建议待裁 |
| document_creation_advanced | advanced | medium | 建议待裁 |
| marketing_copy | advanced | medium | 建议待裁 |
| business_assistant | advanced | medium | 建议待裁 |
| design_creation_advanced | advanced | medium | 建议待裁 |
| image_creation_advanced | advanced | medium | 建议待裁 |
| ai_customer_service | advanced | medium | 建议待裁 |
| content_review | advanced | medium | 建议待裁 |
| dev_assistant_advanced | advanced | medium | 建议待裁 |
| health_center | advanced | medium | 建议待裁 |
| learning_center | advanced | medium | 建议待裁 |
| finance_center | advanced | medium | 建议待裁 |
| theme_skins | advanced | entry | 建议待裁 |

分布：free 6 / entry 8 / medium 15 / advanced 0。高级档无专属
registry 行——其差异全在配额（10G/10 群）与数据类单买+深数据
API/转售（后二者不在 29 行内，属数据面授权），此为实况非漏登；
若主席要高级专属行，须新增行走 registry 登记闸。

## 核对出的三处口径张力（待主席裁，不自行改）

1. **storage_expanded 配额**：batch10 存储面 paid=1GiB（中级配额）、
   data 叠加=10GiB（高级配额），与四档入门 300M 不对位——入门档
   买 storage_expanded 得 300M 还是 1G，须裁；现行代码按
   medium/advanced 配额读 tier config，入门无对应档。
2. **matrix_social 管理员**：定版默认关含管理员，但 can_use 管理员
   超集直通会放行——开关面与 can_use 面须对齐（灰显占位已在
   移动面落地，授权面待裁）。
3. **data_sale 档位**：数据单买中级起、转售高级，同一行跨两档
   语义；建议拆「买数据」与「转售」两授权，裁前 min_tier 只表
   购买下限。

## 校验

`check_registry_tier_map.py` 解析 registry 实物核 29/6/23、
全行有映射、basic 不高于 free、advanced 不在 free、column 两行
不漂移；`test_check_registry_tier_map.py` 9 测含变异必红。

## 指挥官裁定 2026-12-24 15:26
三张力：①storage配额按四档对位修（入门300M/中级1G/高级10G）施工另单；②matrix_social开关面优先于管理员直通，OFF_RESERVED全关含管理员；③data_sale拆两授权（买数据/转售）。建议待裁18行暂按表min_tier草案，施工前再核。
