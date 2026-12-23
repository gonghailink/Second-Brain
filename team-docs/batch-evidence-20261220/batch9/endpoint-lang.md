# 端侧统一语言规格稿 v0（五线九批第5线，2026-12-20）

定位：设备在边缘翻译为统一内部语言，脑只认此语言，不认厂商协议。主路=用户家中开源多协议网关翻译，辅路=驾驶舱轻接入直译。统一语言兼作锁层：未登记节点、未声明能力一律拒收。团队只供接口，不做硬件；总线永不暴露，用户钥匙存用户层不进总线。

## 1. 能力模型（设备自报，网关校验）
每节点登记时声明能力表，运行期只许用已声明能力：
- node_id / node_type（phone/pc/home_device/robot/vendor_ai/model）
- capabilities[]：{cap_id, kind: sense|actuate|compute|store, verb, unit, range, reversible: bool, risk: low|mid|high}
- sense 示例：temperature(℃)/humidity(%)/power(W)/presence(bool)
- actuate 示例：switch(on|off)/setpoint(℃)/move(方向+距离)
- reversible=false 或 risk=high 的动作 = 不可逆档，执行前停确认（脑判定、手执行、不可逆停确认）。

## 2. 消息格式（JSON，版本化）
统一信封，所有方向同构：
{"v":1,"msg_id":"uuid","ts":"ISO8601","from":"node_id","to":"brain|node_id",
 "type":"register|heartbeat|state|command|ack|event|revoke|estop",
 "cap_id":"...","payload":{},"idem_key":"...","sig":"节点签名"}
- state：sense 上报，payload={value,unit,quality:ok|stale|suspect}
- command：脑下发，payload={verb,args,deadline,confirm_token?}，不可逆档必带 confirm_token
- ack：{msg_id,result:done|rejected|timeout,detail}，无 ack 视为未执行，不猜成功
- event：异常/阈值触发，payload={kind,detail}
- estop：急停广播，优先级最高，节点收到即停 actuate 并回 ack
- idem_key 幂等：同键重复 command 只执行一次，重复回同一 ack

## 3. 节点生命周期
register（能力表+公钥登记）→ heartbeat（60s，失联180s标offline）→ state/command 往返 → revoke（吊销即拒收，钥匙作废）/ 离线过期（超期未心跳自动降权为只读）。与 batch6 endpoint-node 数据模型对表，字段同名。

## 4. 权限与安全
- 三圈分级：平台握开关/审核，厂商审核开，用户付费开；节点权限不得越圈。
- 执行者阈值：低风险可自动执行，中风险需脑判定留痕，高风险/不可逆需用户确认。
- 本地脱敏：原始数据先在边缘脱敏再上行；用户层隔离、平台默认不看，聚合须逐类同意（最小群50）。
- 降级路：网关离线时节点本地保命面（急停/安全阈值）照跑，脑侧标 stale 不下新令。

## 5. 版本化规则
v 只增不改义：新字段可选、旧字段不删不改义；破坏性变更升 v 并双版本并行一周期。cap_id 命名空间化（core.* / vendor.*），core 由团队定版，vendor 须登记映射到 core 或标扩展。

## 6. 验收（施工序）
1. 模拟设备端到端：register→heartbeat→state→command→ack→estop 全通，证据入仓。
2. 拒收三测：未登记节点、未声明能力、不可逆无 confirm_token，均 rejected。
3. 幂等测：同 idem_key 双发只执行一次。
4. 与三方契约/开关族逐项对表，冲突清零才接母体 MCP 公共层（时点掌舵人保留）。

判定：规格稿过（v0）；网关选型、真机验收、生产接线待补。
