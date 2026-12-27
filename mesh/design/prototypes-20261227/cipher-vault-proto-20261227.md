# 暗语锁文字保险柜样机（S4 · liudi-cipher-vault-proto-s4-1227）

判定：本地样机建成、亲跑自测 17/17 过；标准库形状演示、非生产密码学，
production_ready=false、开关默认关、sellable=0，不自销账待指挥官验收。

依据：暗语锁设计稿（2026-12-14 三件全批）——标准强密码学打底
（Argon2id 生钥 + XChaCha20-Poly1305）、八维口诀提熵、方法保密第二层；
首版文字保险柜最小版，找回走恢复码不留云端后门，锁芯用成熟库不手写。
既有 Node 骨架 `wiki/scripts/cipher_vault.mjs`（内置成熟实现亲跑 6/6，
见 cipher-vault-20261226.md）为生产形态参照；本件为 Python 形状对版件。

## 诚实边界（不冒充）

- Python 标准库无 AEAD，本样机加密面是 scrypt（OpenSSL 成熟 KDF）+
  HMAC-SHA256 encrypt-then-MAC 演示构造，只收合成文本
  （`synthetic=False` 整单拒绝），拒绝存真秘密。
- 生产锁芯：Argon2id（64MiB/3 passes）+ XChaCha20-Poly1305
  （libsodium / 浏览器 libsodium-wasm），信封格式同形可迁移；
  未装成熟库前不许把本演示构造当生产加密。
- 八维排序 8! = 40320 种 ≈ 15.3 bit，单独不构成硬锁，
  只作口诀提熵一层；弱口令（估算 <50 bit）建柜直接拒绝。
- 无云端后门：解锁只有 pass / recovery 两路，admin 等第三路整单拒绝；
  无明文恢复码落盘、无管理员重置；口令与恢复码全丢 = 不可恢复，明说。

## 样机形状

1. **信封**：随机 DEK 32B 加密条目；DEK 分别被口令 KEK 与恢复码 KEK
   包裹（各独立 16B 盐）。改口令只重包 DEK，条目密文不动（自测亲核）。
2. **恢复码**：建柜生成一次，20 字符去易混字母表分组显示（约 99 bit），
   小写/带连字符可入；落盘只有包裹后的 DEK。
3. **条目**：标题明文可检索 + 正文密文；篡改/错钥认证失败直接抛错，
   不降级明文、不垫数。
4. **边界**：开关默认关、高级功能；钥匙只在用户层内存，
   永不进聊天/文件/日志/总线；不碰钱、不写会员状态。

## 实物与亲跑真数

- 脚本 `wiki/scripts/cipher_vault_proto.py`（py_compile 过）
- 亲跑 2026-12-27 08:27 北京时间：`--selftest` exit 0，
  `selftest ok pass=17 fail=0 bawei_orders=40320 switch=off production_ready=false sellable=0`
  覆盖：40320/15.3bit、弱口令拒、开关默认关、真秘密拒收、口令往返、
  错口令拒、恢复码同 DEK/小写可入、无后门路、落盘无明文三面、
  篡改拒、改口令条目不动。
- 仓头亲核 sb434 HEAD=origin/main=`914ffaf2` 脏 0；triad all PASS；
  REFERENCE 24,699B 子弹头 grep 1。

下一步：指挥官验收后按 Node 骨架形态嵌驾驶舱开关面，生产换
libsodium XChaCha + Argon2id 同参数，恢复码抄写二次确认流程；
柜文件存用户仓密文。未部署、未接总线、未收费，delivered=0、chainClosed=0。
