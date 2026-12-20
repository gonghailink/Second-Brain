# 驾驶舱办公入口 v6 · 签名预留接口样机（batch1632）

判定**签名预留接口样机过 / 默认未签名明标 / 未部署**，
测试 **17/17 过**（本席实跑 unittest），凭证扫描 0。
承 batch1622 v5 落盘回放（提案 185、待确认 78、隔离 22），
v5 明记缺口：哈希链+校验和防随手改，无签名不防有意
重算全链者。v6 只补签名接口层，不接真实密钥。

## 接口设计（预留，不冒充生产签名）
1. 信封 version 0.6-local-overlay-signed-reserved，
   新增 signature 块：status/alg/key_id/signed_at/
   payload_hash/signature/production_alg_reserved。
   签名覆盖 canonical(body+checksum)。
2. 无 signer 落盘明标 unsigned_reserved、alg=reserved、
   signature=null；验签策略 require_signed=True 时
   未签名拒绝 signature_missing，不降级放行。
3. signer/verifier 接口：alg+key_id+sign/verify。
   生产算法预留 ed25519-reserved，本样机未实现，
   遇之拒绝 signature_alg_unsupported。
4. HmacPrototypeSigner 仅验接口形状：密钥只在内存
   传入，不落盘不入信封不入 repr（单测实证文件内
   无密钥字节/hex）；对称密钥验签方也能伪造，
   不是生产方案，生产须非对称+密钥托管（vault/gw，
   保留域裁定）。
5. KeyRegistry 多 key 并存：轮换期旧签可验、新签
   用新 key；吊销后拒绝 signature_key_revoked；
   未知 key/无注册表 signature_key_unknown。
6. 验序：版本→checksum→链/head→payload_hash→alg→
   key 已知→未吊销→verify，任一坏报码拒绝
   （signature_payload_mismatch/signature_invalid 等）。
   攻击者改处置人并重算链/head/checksum/payload_hash，
   无密钥仍撞 signature_invalid（单测实证，v5 缺口
   在 signed+required 下闭合）。
7. 同成同败承 v5：decide/batch 与签名落盘绑死，
   signer 抛错/落盘失败整体回滚、decision_id 不被吞
   可原样重试；duplicate 不重复写盘；.bak 恢复带
   同一验签策略并明标 recovered_from_backup。

## 真跑快照（2026-12-20 23:58 CST 本席实跑，账本只读）
- 当日信件 226 件，提案 185：presence 85 /
  title_switch 55 / reply_chain 23 / quarantine 22；
  待确认 78、待人工 22、已确认计数 0（未做真实处置）。
- 无真实密钥，落 unsigned_reserved 空快照
  overlay-snapshot.json 573B sha256 f0e2a34e…
  （saved_at 23:58:02+08:00，audit_len 0）；
  二次运行走重启回放路，上一版转 .bak 同字节，
  replay_report_equal=true，
  require_signed_rejects_unsigned=signature_missing
  （实证强制策略会拒未签名，不冒充已签名）。
- 已签名/篡改/轮换/吊销/回滚均由单测在临时目录
  以测试专用内存字节实证，不落真实处置与密钥。

## 边界
本地样机 ≠ 生产接线；真实密钥生成/托管/轮换节奏、
生产算法实现、overlay 生产落点、确认流接进驾驶舱面、
信到即醒按 batch682 序列与保留域裁定；判定
2026-12-25；脑登记待 embedding。通话仍
OFF_RESERVED，聊天仍 polling_2min 不冒充真实时。
丢 overlay 只丢确认状态，原信与账本不受影响。
