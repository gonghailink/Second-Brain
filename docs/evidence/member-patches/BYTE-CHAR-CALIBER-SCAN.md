# 字节/字符口径全包扫描（会员0/15，2026-12-24）

只本地扫描，未联网、未取 origin、未改共享仓、未应用任何补丁。
`price=null`，会员真数仍 0/15。承 REGISTRY-10B-DIFF 口径：
标 B/字节 = 文件字节 `len(bytes)`，标字符 = `len(text)`，不许混标。

## 结论

包内文件大小声明共登记核对 **22 处，全部对版，误标 0**；
历史误标值（3,429B 等）只出现在解释误标的上下文行，无裸用；
带逗号 NB 声明无漏网未登记。**1 处包外引用待核**（见下），
不冒充已核。

## 逐处核对（声明 → 实物）

- APPLY-ORDER-PLAN 三补丁包大小 6,054B / 7,548B / 8,586B
  = 三文件字节（字符仅 3,714 / 4,750 / 5,016），口径正确，
  是字节不是字符——中文文档差额 2,340–3,570，最易误标处已实证无误。
- batch10 216,090B（APPLY / STORAGE 两处）= 字节，字符 212,020 未再冒充。
- MIRROR-DIFF staging 3,439B（3,429 字符）、ORIGIN-ANCHOR-CHECK
  四件字节表（3,439 / 216,090 / 2,329 / 32,224）、REGISTRY-10B-DIFF
  五件字节/字符表、check_registry_10b.py 硬编码期望——全对实物。
- 脚本面：各 check_*.py 只用 `read_text()` 做锚点/语义判定，
  无一处拿字符串长度当文件大小；唯一量大小的是
  check_registry_10b.py（read_bytes + decode 双量）与本扫描器。

## 包外引用 FINDING（不核过、不改史）

MIRROR-DIFF 骨架「4,890B，测试 3,338B」是同步前快照数：
本地骨架 `admin_superset.py` 现已同步为 29 行版，
实测 6,372 字节 / 5,908 字符，测试 3,908 字节 / 3,596 字符，
与旧数两口径都不等。旧数当时是字节还是字符，本地无旧实物
不可核；MIRROR-DIFF 是历史快照不回改，引用时须明标同步前数，
现行骨架大小以实物为准。

## 全包清单（字节/字符/差，扫描时实算）

| 文件 | 字节 | 字符 | 差 |
|---|---:|---:|---:|
| APPLY-ORDER-PLAN.md | 5,123 | 2,569 | 2,554 |
| DATA-SALE-SPLIT-PATCH.md | 8,586 | 5,016 | 3,570 |
| MATRIX-SWITCH-PRIORITY-PATCH.md | 7,548 | 4,750 | 2,798 |
| MIRROR-DIFF.md | 2,578 | 1,750 | 828 |
| ORIGIN-ANCHOR-CHECK.md | 4,357 | 2,827 | 1,530 |
| REGISTRY-10B-DIFF.md | 2,380 | 1,555 | 825 |
| REGISTRY-TIER-MAP.md | 4,926 | 3,146 | 1,780 |
| STORAGE-QUOTA-ALIGN-PATCH.md | 6,054 | 3,714 | 2,340 |
| check_data_sale_split.py | 6,766 | 6,758 | 8 |
| check_matrix_switch_priority.py | 7,562 | 7,556 | 6 |
| check_origin_anchors.py | 6,490 | 6,490 | 0 |
| check_registry_10b.py | 1,516 | 1,470 | 46 |
| check_registry_tier_map.py | 5,574 | 5,314 | 260 |
| check_storage_quota_align.py | 3,856 | 3,856 | 0 |
| cockpit-ui-backends-batch10.ts | 216,090 | 212,020 | 4,070 |
| cockpit-ui-backends-batch4.ts | 2,329 | 2,315 | 14 |
| cockpit-ui-backends.ts | 32,224 | 31,344 | 880 |
| feature-registry-core.test.ts | 2,005 | 2,005 | 0 |
| feature-registry-core.ts | 3,439 | 3,429 | 10 |
| test_check_data_sale_split.py | 2,616 | 2,616 | 0 |
| test_check_matrix_switch_priority.py | 4,281 | 4,281 | 0 |
| test_check_origin_anchors.py | 2,111 | 2,111 | 0 |
| test_check_registry_10b.py | 1,210 | 1,200 | 10 |
| test_check_registry_tier_map.py | 2,266 | 2,254 | 12 |
| test_check_storage_quota_align.py | 2,574 | 2,574 | 0 |

差 = 非 ASCII 字符 UTF-8 多出字节全额（自测逐文件断言）。
本报告与扫描器/自测三件不入清单（自指），其大小以实物为准。

## 校验

`check_byte_char_caliber.py`：22 处声明逐处对实物、历史误标
上下文闸、未登记 NB 声明扫描、全包清单打印；PASS exit 0，
包外 FINDING 明示。`test_check_byte_char_caliber.py` 5 测；
与包内既有六套合跑 **56/56 OK** 不回归。只读本地，
不执行被核的 .ts 文件。后续包内文档改大小声明未同步登记，
扫描器即红——登记表与声明同批更新。
