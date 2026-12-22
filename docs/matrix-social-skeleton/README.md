# 矩阵社交骨架（S6 / SOCK-13）· CMD145 入仓交付

来源：`docs/skeleton/matrix-social-skeleton/`（LIUDI114 自报接口卡 16/16、
保存包 131 件）；指挥官 CMD202612220145 令推入本目录带可跑测试。
本目录为顶层交付件，核心与接口卡同源，另加异常路径硬化：
群不存在/重复成员/非成员划范围/空发言一律 `GateError`，不裸抛 `KeyError`。

## 文件
- `matrix_social.py` — 骨架核心（开关默认关、三圈、key_ref 只登记指针）
- `interface-card.json` — 接口卡（SOCK-13）
- `MATRIX-SOCIAL-SKELETON.md` — 骨架说明（接口/功能/权限）
- `test_matrix_social.py` — 可跑测试：`python3 test_matrix_social.py` → 17/17 pass

## 诚实边界
本地骨架，未部署、未接总线/UI/付费/真实 Key 调用；真支付/定价/密钥值
保留域未动，price=null。生产接通 0、可开卖 0 不变。验收人指挥官，不自销账。
