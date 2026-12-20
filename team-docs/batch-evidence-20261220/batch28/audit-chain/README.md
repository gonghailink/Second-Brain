# 审计接线串联样机 (batch28 第2线, 2026-12-20)

收口 batch27 audit-ledger 待补「各器官审计事件接线改走本账本」:
开关族(batch13)/矩阵社交(batch12)/封号申诉(batch14)/厂商接入(batch14)/
同意门(batch14) 各记各的异构内存 audit list, 经本总线适配器归一化排水进
batch27 统一 append-only 哈希链账本, 一本账对全部器官。

- 适配器五器官 + 通用适配器 (新器官零改总线接入); detail/正文只进
  summary_hash, 原文不落账 (测试实证账本文件无明文)。
- event_id 确定性 (organ:seq / organ:idxN): 全量重放幂等跳过,
  同 id 异内容 (改写重灌) 冲突拒绝。
- 游标增量排水只排新尾; 坏条目 (secret 值 / AI 冒充 human_final)
  停排且游标不越过, 修好续排不丢不跳; drain_all 一器官坏不拖累其他。
- human_final 闸透传: 含 final 的终裁动作归一化 *_human_final,
  非 human actor 账本拒绝 (封号 final 真器官条目实证)。
- 钥匙只存指纹引用放行, secret-like 键/值拒绝; checkpoint/verify/
  query_organ 透传, 重开恢复后重放仍幂等。
- 测试 12/12 过 (`python3 test_audit_chain.py`), 含真器官
  SwitchFamily/MatrixSocial/BanAppeal 实物排水进一本账。

判定: 样机串联过。待补: 器官生产代码改直写 emit()/定时 drain 节律、
真鉴权 actor 来源、账本 D1 化前读写预算 (审计写量计入 D1 写闸)、
checkpoint 外存与夜巡对账、保留期/归档 (删除属保留域)。
未部署未接生产总线。
