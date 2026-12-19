# 接口协议 CMD041 五件证据 2026-12-19
指挥官 CMD202612190041（13:01）完善五件，六弟结合施工，待指挥官验收不自销账。未部署。
1. 轻接入 RSS/CSV文件导入/粘贴表格：协议表 light 标记，登记校验过。
2. SSE 实时推：https 实时协议，推荐逻辑优先于 WebSocket（只听广播）。
3. 接通测试：recognizeFields 字段识别（time/number/category）+ preview 样本 + recommendChart 推荐图；驾驶舱新增接通测试按钮。本地样机样本，未真拉数。
4. 限速熔断 makeSourceGuard：每分钟上限、连续失败熔断冷却、降级上次数据+新鲜度标红、无上次数据诚实空。
5. 入正本台账：protocolCatalog 九项类型标注 + catalogCard 目录卡；正本落字请指挥官登记。
验证：verify-interface-protocol 39 pass / 0 fail；回归 chart-intelligence 33/0、user-data 复跑 27/0（首跑1项波动复跑过）；HTML 内嵌 JS 语法过。
诚实边界：静态+逻辑验证，非浏览器截图；接通测试样本占位未真拉数；限速熔断生产须服务端执行；钥匙用户层生产须安全登记。
