# AB2H 矩阵社交会话状态机样机（batch661）

判定**状态机样机过 / 未部署**，测试 **13/13 过**（本席实跑；
batch622 回归 17 passed 不破），凭证扫描 0。

承 batch654 实时审计缺口④「矩阵社交/AB2H 群聊多 AI 在场、
发言流、第三方 AI 移除即断——缺会话状态机与流式输出协议」；
定版依据 12-19 矩阵社交开关（默认关、审核开、第三方 AI 标
身份受限可审计可移除、知识库可见范围用户划定、Key 存用户层
不进总线）、batch649 驾驶舱图纸、batch622 聊天层（开关/身份/
凭证闸 import 复用不重写）。

## 实物
- ab2h_state_machine.py 16,704B（sha256 15473cb9…）
- test_ab2h_state_machine.py 6,600B，13/13
- sample-output.json 919B 真跑（开关默认关拒绝→平台开开关→
  厂商 AI 标身份入房→流式两 chunk→end 哈希入账）

## 三台状态机 + 流式协议（单测守）
- **会话**：created→lobby→active⇄paused→closed 终态；
  suspended（开关关/冻结）存原态可 reinstate；activate 须
  ≥2 人在场；非法迁移拒绝；版本号乐观锁防双席同改。
- **参与者**：invited→present⇄muted、left 可重进、declined/
  removed 终态。**移除即断**：removed 代次+1（旧会话令牌
  失效）、进行中流立即中止、发言权递补队列下一位、再邀拒绝。
- **发言流**：发言权 FIFO 队列单持有人；stream_start→
  chunk(seq 严格递增，缺口拒绝报 expected_seq，重复 seq
  幂等去重)→end/abort；正文只存 sha256+字数；禁言者不
  能抢权、被禁言流即断；第三方 AI 引用知识库超 kb_scope
  拒绝（可见范围用户划定落闸）。
- **实时一致性**：事件 append-only 带 seq 游标，离线重连
  events_since 补拉不重不漏；在场心跳 TTL 90s（试行值，
  判定日 2026-12-25）过期标 offline 不冒充在线；平台关
  开关会话立即挂起、流中止，重开不自动恢复须 reinstate。
- **闸**：开关默认关时 open/join 拒绝；第三方 AI 未标身份
  拒绝；凭证字段（api_key 等）入参即拒；事件先内存聚合
  禁逐事件写 D1（承 batch654 预算守恒）。

## 待补
统一事件层（batch656 在制）接线后本件事件面挂其信封/死信；
推送通道 SSE 先行选型（batch654 建议、判定日 12-25）与
流式 chunk 真传输（现为进程内协议样机）；开关传播时延指标
（切断<30s）待 batch659 传播面合并验收；三圈计费/付费
开通档位与金额保留域；脑内登记待 embedding 恢复。
未部署、未建库、未接生产总线。
