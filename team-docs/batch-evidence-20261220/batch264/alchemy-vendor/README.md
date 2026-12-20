# 数据炼金三方用户首卖面 · 厂商/开发者样机 (batch264)

掌舵人 2026-12-20 16:12 定性: 数据炼金第一卖的就是对接的三方用户 (两天前三圈定版)。
本线把炼金指标做成厂商圈首卖产品面, 真实货架实算 batch238-248, 测试 8/8 过。

## 三圈审核开关 (对齐《生态接入三方契约》ffaeb44a)
- **平台圈**握开关审核: 厂商申请默认关闭 (pending), 平台批准才开 scope, 厂商不能自批;
  关开关 (revoke) 即切断接口、数据保留、审计留痕。
- **厂商圈**审核开: scope 五件 `compliance.screen / indicator.debt / indicator.trade /
  indicator.grain / industry.aggregate`, 未开 scope 调用直接拒。
- **用户圈**付费开通与厂商面分离; 厂商永不触总线/大脑本体, 接口是唯一门;
  用户钥匙存用户层不进总线; 管理员=公共用户超集同路亲用。

## 首卖产品面 (真实货架实算)
| API | 实算锚点 | 卖点 |
|---|---|---|
| 合规筛查 `screen/screen_batch` | OFAC 19,635 + UN 1,008 双名单分标; KIM=dual-list 信号; AEROCARIBBEAN=ofac-only; EU FSD 缺口明标未筛≠无风险 | 厂商合规刚需, 双名单=多边共识难绕, 同名只作信号不合并身份 |
| 债务指标 `debt` | 巴基斯坦外债 129.921bn, Other Multiple 21.55%/中国 17.23%, HHI 实算; 美国 IDS 未覆盖判待补缺失非零 | 债权人集中/断供杠杆, 排名截图看不到的面 |
| 贸易镜像 `trade` | 中→美 2024 镜像差 -11.99%, 两数分标不平均 | 转口/低报/绕道信号 |
| 粮食指标 `grain` | 中国小麦 2025 覆盖 9.78 月, 进口依赖 3.64% | 断供缓冲 |
| 行业聚合 `industry_aggregate` | 最小群 50 拒出防反推, 无同意剔除, 只出聚合不出原始 | 用户一线真实面回流, 数据主权/默认关可撤 |

每响应带 registry_id+口径+冲突标签+新鲜度; 指标是证据不冒充八维判定, 口径分标禁混算。

## 配额计费接口
三档 trial/vendor/enterprise 只计点不标价 (筛查 5 点/条, 指标 2 点, 聚合 10 点;
批量上限随档), `request_id` 幂等不重扣, 超配额拒, 收据带 used/quota。
金额团队拿数据定案报掌舵人, 收费施工时点属保留域; 算力双轨 (自带 Key/平台卖 Token) 并行预留。

## 待补
EU FSD 合法门、筛查模糊匹配阈值校准 (现 exact/token-subset)、真鉴权 (厂商 Key 经总线分发)、
真计费/支付接线 (保留域)、SLA/webhook 告警、行业聚合加噪实装、目录卡入台账 5356d4c6
(脑嵌入 HTTP400 阻断)、货架入仓、生产时点属掌舵人保留。未部署未接生产总线。

运行: `python3 alchemy_vendor.py demo|screen KIM|debt PAK|trade|grain`
测试: `python3 -m unittest test_alchemy_vendor` 8/8 过 (本席实跑)。
