# 骨架镜像现数登记（会员0/15，2026-12-24 15:35 本地实测）

只本地登记，未改共享仓、未入仓未部署，`price=null`。**会员真数仍 0/15，镜像现数登记不销账。**

## 背景

`MIRROR-DIFF.md` 记的是同步前快照：骨架旧 7 行版「4,890B，测试 3,338B」。
骨架已同步 29 行版（主席入仓 commit `31c21baa`，见派单背景；本席未独立核
origin，本地实物为准），旧数自此只是历史快照，引用须明标同步前数，
禁止当现数（BYTE-CHAR-CALIBER-SCAN FINDING 同口径）。

## 现数（字节以文件字节为准，字符另标）

| 文件 | 字节 | 字符 | sha256 |
|---|---|---|---|
| `docs/skeleton/admin-superset-skeleton/admin_superset.py` | 6,372B | 5,908 | `719e1c5d…626c8` |
| `docs/skeleton/admin-superset-skeleton/test_admin_superset.py` | 3,908B | 3,596 | `4b0b68d5…138e` |
| staging `feature-registry-core.ts`（生产注册表副本） | 3,439B | 3,429 | `e8085928…f042` |

骨架目录另两件未同步改动：`ADMIN-SUPERSET-SKELETON.md` 962B/492 字符、
`interface-card.json` 960B/854 字符（2026-12-23 件，本登记只记数不核内容）。

## 同表实证

- 骨架 `FEATURE_REGISTRY` 29 行（basic6 + advanced23），与生产 staging
  注册表逐行同表：name/public/advanced 全序一致，column 两行同值
  （matrix_social→matrix-social、data_sale→data-sale），register_feature
  存 column——MIRROR-DIFF 建议 (a) 已落地，骨架注释「同表镜像」重新成立。
- 骨架测试实跑 `python3 test_admin_superset.py` → **23/23 pass**
  （含 6/23 计数断言、public_total 29/31 两口径）。
- 校验器 `check_skeleton_mirror_current.py` PASS：同表、29/6/23、
  三件字节/字符/sha 与本登记对版、现数不等于同步前快照数；
  自测 `test_check_skeleton_mirror_current.py` 4 测。

## 诚实边界

- 本地仓落后 origin 且工作树脏，本登记只证本地这份骨架现数，
  不证 origin 现行版同值；origin 对版须主席经 gw 只读核。
- 三补丁（matrix 开关/storage 配额/data_sale 拆分）应用后注册表
  变 30 行，骨架镜像须同批再同步并更新本登记，校验器届时必红提醒，
  不许改断言凑绿。
- 同步前旧数 4,890/3,338 当时口径（字节或字符）本地无旧实物不可核，
  历史快照不回改。
