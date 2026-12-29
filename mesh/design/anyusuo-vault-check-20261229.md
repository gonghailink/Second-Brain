# 暗语锁文本保险库本地施工核查（2026-12-29 S5真活）

判定：**待补——vault stage 亲读核查完成、缺口已补核+测试亲跑 9/9，暗语锁未建成、未开开关、未部署、未装新库。** 承文字保险柜 stage（2,863B `727de3ad`，核 4,994B/测试 2,918B，6/6）与成熟库选型核（推荐 @noble/hashes+@noble/ciphers，未裁未装）。观势未定版、顺位未确认，触发未到不施工锁芯、不碰口诀内容。

## 亲读发现的缺口与补法（push-stage-s5-anyusuo-vault/src/lib/，目标主仓 src/lib/，同批推勿单推测试，推前远端重对齐；取代 s2-anyusuo 旧核只推本版）

- 核 `anyusuo-vault-core.ts` 6,297B `6a0e4212`、测试 4,061B `cae9d2c0`。纯核零 IO/零时钟/零随机不变。
- 缺口一：base64 非规范填充位未拒——同一字节串可有多份信封表示（规范化绕过面）。补规范编码闸：pad=2 时末组第二字符索引须 %16=0、pad=1 时第三字符须 %4=0，否则长度闸具名拒。
- 缺口二：密文无上限——超大信封存储/解码滥用面。补 `ANYUSUO_CIPHERTEXT_MAX_BYTES=1048576`（拟定值待指挥官裁），超限 `ciphertext_too_large` 具名拒不截断。
- 缺口三：salt 与 nonce 同值复用未检（随机源失效信号）。补 `salt_nonce_reused` 具名拒。
- 缺口四：就绪闸未知字段被默默忽略——多塞 sellable/批准声称字段不报错。补未知字段 fail-closed，`unknown_field:<key>` 进 blockers，ready 恒 false。
- 未动口径：信封 version=1、argon2id 参数上下限、xchacha20-poly1305、salt 16–32B、nonce 24B、密文 ≥16B tag、口诀字段 unknown_field 拒、恢复码只验格式、六闸、40320≈15.3bit hardLockAlone=false、cloudBackdoor=false 全承旧核不变。

## 验证亲跑

临时落 sb434 跑 vitest **9/9 绿**（旧 6 例 + 新增规范填充位拒/超大密文与 salt-nonce 复用拒/就绪未知字段 fail-closed），临时副本已删无残留（亲核 sb434 内 anyusuo 文件 0）；未跑全量 tsc 不冒充全绿。未装任何新库、未引依赖。

## 卡点具名

- 指挥官：观势合流定版（前置）+顺位确认+选型 A/B 裁定与锁版/参数档+密文上限拟定值裁定；裁后批准通道装机计卡、锁芯接线联测、恢复演练、云端零后门核查。
- James：开开关/售卖拍板（保留域），未拍板不开不卖；口诀永不入文件入日志。
- 部署白天 12:00–20:00 指挥官操作，推仓归指挥官。

硬闸不变：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118、facade_ready=false。开关账 slot=S5，未自销账，待主席验收。
