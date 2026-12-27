# 军师路由样机（2026-12-27 S3）

代码 `liudi-strategist-proto-s3-1227`。判定：本地纯逻辑样机建成并亲跑自测 28/28；未接总线、未部署、未开通、未收费，sellable=0、charging=false。不自销账，待指挥官验收。

## 实物
- 脚本 `wiki/scripts/strategist_proto.py`（承 2026-12-26 军师串引擎骨架 `strategist_routing.py` 7 器官，扩全能力登记 9 件：意义/语义/观势/阿拉丁/翻译网关/热感知/大脑正本/数据源目录/用户数据池，开关默认全关）。

## 定版口径（判定序写死）
1. **军师 API 永不外卖第一顺位硬拒**：`sell` 标记或 `sell_strategist_api` 动作整单拒（`strategist_api_never_sold`），开关全开也顶不了；只卖其它引擎数据（James 2026-12-21 17:42）。
2. **全局禁区**：钱/写状态/会员写入/凭证/对外发送/删除/卖或盗用户数据/违法使用/外露原始用户数据/模型终裁，一律 `forbidden`；未知动作 fail-closed。
3. **只走总线**：`via != gw_bus` 拒（`bus_only_no_bypass`）；军师是挂总线的器官，不是第五系统（四系统：大脑/总线/会员/驾驶舱）。
4. **未登记能力拒、开关默认关拒、开一不连带**（会员管资格、总线验票 fail-closed）。
5. **英伟达只起草/分析**：模型登记只带用途/禁区、凭证值永不入登记；`retrieve/cross_check` 等非起草分析动作拒（`model_draft_analyze_only`），不碰钱不写状态（James 2026-12-26 用途禁区）。
6. **用户数据池内面**：只许 `analyze/retrieve` 池内意义检索与方向分析，不脱敏但不盗用、不贩卖、不违法、原始数据不外露（James 2026-12-25 纠正）；`draft` 外露面拒，法律审核硬门照旧。
7. **全过只出研判草稿**：`draft_only=true`、`final_ruling=James`（全能力接入走总线、终裁归 James，2026-12-21 定方向；研究稿待指挥官复核、James 拍板才正式接入）。
8. **审计面**：只带判定字段，序列化含凭证形态（sk-/Bearer/oat_/api_key/password）抛错拒写。

## 亲跑证据
- `python3 -m py_compile scripts/strategist_proto.py` 过。
- `python3 scripts/strategist_proto.py --selftest` exit 0：`selftest ok pass=28 fail=0 capabilities=9 sell_strategist_api=false final_ruling=James sellable=0`（含卖 API 两面硬拒、11 禁区、绕总线拒、默认关/开一不连带、英伟达起草分析通而检索拒、用户数据池内分析通而草稿拒、审计凭证形态拒写）。
- 仓头亲核：sb434 fetch 后 HEAD=origin/main=`914ffaf2`，工作树干净，与派单仓头一致。旁证 triad all PASS；REFERENCE 24,699B 子弹头 grep 1。

## 边界
只做本地判定样机，未接 gw 总线、未开任何开关、未改仓内本体、未部署、未对外开通军师接口、未收费、未推仓、未发信、未碰 D1/凭证、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。正式接入须指挥官复核排格、James 拍板，唯一操作人施工+回读。
