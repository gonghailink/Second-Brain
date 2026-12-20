# 用户数据保存接口样机 (batch13 第4线)

口径: 2026-12-19 定版 — 保存到用户 GitHub 私仓或网盘 (R2 用户层),
统一 save/read/export/delete, 加密, 钥匙存用户层, 平台盲存,
管理员不可看他人原始数据、亲用同路。

## 实物
- `user_data_save.py`: 统一接口 + 可插拔后端 (LocalStore 模拟用户层 / MemoryStore);
  生产后端接 GitHub 私仓 / R2 只换 Store 实现, 接口不变。
- `test_user_data_save.py`: 10 项测试。

## 设计要点
- 口令 scrypt 派生加密, 平台只存密文 + 元数据 (名字/密文大小/哈希), 不存钥匙。
- actor 必须 == owner; 管理员无跨用户特权, 自己数据走同一路径。
- export 全量明文带走 (数据主权), delete 真删, 路径穿越拒绝, 篡改检出。

## 判定
样机过 (测试见回报)。诚实标注: 本机无 cryptography 库, 样机以 stdlib
scrypt + HMAC-SHA256 keystream EtM 验证流程; 生产须换 AES-256-GCM 成熟库,
钥匙托管/恢复与配额待裁, 真后端 (GitHub/R2) 接线与同意门未部署。
