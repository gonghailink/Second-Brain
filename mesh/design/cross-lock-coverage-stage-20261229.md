# 三锁交叉锁对账核查+覆盖判定核 stage（2026-12-29 S2 真活本地攒批）

判定：待补——现有强3/中3/弱3 对账核亲跑全绿，缺口已补覆盖判定核亲测 8/8；cross 锁仍 0/19、备料 9/19，未首抓、未翻格、容差未编造。

## 亲核现有核（亲读+亲跑）
- 强3 `push-stage-s1-cross-reconciliation` 核 9,306B+测试 4,608B；中3 `push-stage-s1-cross-medium3` 核 11,818B+测试 6,229B；弱3 `push-stage-s4-cross-weak3` 核 15,662B+测试 8,801B。临时落 sb434 跑 vitest **21/21 绿**（三核各 7），临时副本已删无残留；未跑全量 tsc 不冒充全绿。合成数值不冒充真数据。
- 三核共同口径属实：纯核零 IO、容差须裁定供给缺失恒 pending、同上游镜像拒、永不选赢家、永不翻锁、硬闸回显。

## 缺口与补施工
缺口：三核各判一类，19 类分母、9/19 备料覆盖、逐类翻格阻断只活在散文里，无代码账本，计数可漂移可垫数；freedom+governance 一组对照在计数里易被双算证据。
补 `push-stage-s2-cross-coverage/src/lib/`（目标主仓 `src/lib/`，推前远端重对齐，同批推勿单推测试）：
- `cross-lock-coverage-core.ts` 6,302B md5 `d0b2797d…`：19 类分母钉死（ai_compute…environment_climate 全表），备料 9 类分强/中/弱映射到三核，证据对 8（6+17 一组不双算），无备料 10 类逐类具名 `no_cross_prep`；逐类阻断账：弱档 `naming_not_ruled`、全类 `tolerance_not_ruled`/`first_fetch_not_released`/`real_data_not_reconciled`/`other_seat_not_spotchecked`，证据旗只认布尔、未知/重复类具名不垫数；声称字段（flipped/sellable/charging 等）作输入一律 `invalid_input`，getter/未知键 fail-closed；证据全齐也只清阻断，`flipped` 恒 0、翻格是指挥官/主席席外动作。
- `cross-lock-coverage-core.test.ts` 3,660B md5 `2a7312ac…`：临时落 sb434 vitest **8/8 绿**，临时副本已删。

## 卡点
指挥官裁：各类容差数值、弱档第二源定名、首试点类；掌舵人：首抓放行（保留域）。推仓归指挥官不弹卡，部署白天 12:00–20:00 指挥官操作。

硬闸不变：sellable=0、charging=false、price=null、purchasable=false、supply_ready=false、三锁 0/19、真数 0/118、facade_ready=false。未首抓、未注册、未外联、未部署、未推仓，不自销账。
