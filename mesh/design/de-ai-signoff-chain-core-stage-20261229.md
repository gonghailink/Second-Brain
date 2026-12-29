# 去AI味样本签收链机器判定核 stage（2026-12-29，S5真活，本地攒批）

亲读现有链：签字单模板 `de-ai-signoff-sheet-template-20261228.md` 8,185B（14项+总闸4格+四行签字）、收官件 `de-ai-signoff-closing-20261228.md` 3,096B（复核4条）、等待牌 `de-ai-waiting-sign-samples-20261228.md` 1,830B（H 0/40、A-raw 0/30）、样本重构哈希件 4,584B（聚合哈希协议）。核查结论：此前只有文档链、无代码核，填单对错靠人眼——这就是缺口。样本等待牌不刷：未造样本、未填单、未签批、未跑 detect、不推仓不部署。sellable=0、charging=false、三锁 0/19、真数 0/118 不变。

## 施工实物（stage 两件，同批推勿单推测试）

- `push-stage-s5-deai-signoff/src/lib/de-ai-signoff-chain-core.ts` 8,602B md5 `4df40b29…`（目标主仓 `src/lib/`）
- `push-stage-s5-deai-signoff/src/lib/de-ai-signoff-chain-core.test.ts` 4,142B md5 `ad29c6b6…`

纯核判定（零文件IO，仅 node:crypto 算哈希）：H 40（校准20+判定20）/A-raw 30/A-team 30 逐篇 doc_id 唯一+norm 全长 sha256、聚合哈希按协议复算对版（只留前缀如 `64176817` 直接阻断，补 batch1 缺口）、A1/A2 聚合算法全文必填（收官复核1）、B3 N=1 理由+指挥官确认必填（复核2）、总闸实数与14项/H/A-raw 一致（复核3）、模板原件填单阻断（复核4）、三席互异且与签字同名、四行签字齐、B1/B3 圈选分支字段、词表版 `v2-conn-20261228`、时间戳三顺序（阈值<CSV、抽中清单<手算、签批<开跑）、抽中10篇 distinct、C1 run 标识前8按三聚合哈希冒号拼接复算。全齐只到 `ready_to_present_signoff`，`run_authorized=false`、`detect_run=false`、`sellable=0` 恒定——合成全齐单不冒充真样本/真签批/开跑授权。

## 验证亲跑

临时落 sb434 `src/lib/` 跑 vitest **8/8 绿**（等待态阻断、合成全齐只呈报、聚合复算不一致、前缀哈希、总闸分叉、B3 N=1、模板原件、时间倒序），临时副本已删无残留。未跑全量 tsc 不冒充全绿。grep 批次清单无同名重复入批（命中0），入批以批次清单为准。

## 卡点（不变，具名）

H 0/40 补源待掌舵人/指挥官指认；A-raw 0/30 生成模型定版待指挥官；三席落名+签批待指挥官派。样本齐后复制模板填单喂本核复跑，blockers 清零才呈指挥官签批，开跑另行。推仓+CF 更新交指挥官（白天12:00–20:00），stage 推前远端重对齐勿整件覆盖。

开关账 slot=S5。不自销账。
