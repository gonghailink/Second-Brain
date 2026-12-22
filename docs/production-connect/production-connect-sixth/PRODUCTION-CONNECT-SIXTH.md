# 生产接通六（2026-12-22 实跑）

**真数明数：生产接通 5/20 → 6/20（collab SOCK-10 接今日真实协同账本信件，只读）。六件 = health 接 D1 / collection 接注册表 / backup 接 R2 清单 / data-sale 接许可池 / audit 接账本 / collab 接账本信件。已部署 0、生产 UI 0/20、可开卖 0 不变。**

## 接法
- collab 骨架 `collab-chat-skeleton/collab_chat.py` 不动骨；
- 适配器只读本地账本 `mesh/events/2026/12/22/*.json`（本地仓快照，不拉仓不发信），按 ts_bj+id 排序逐封 post 进频道，idempotency_key=信件 id；
- 开关词只映射骨架四词（开工/接上/交付/销账），其余（敲门/请教/补充/无）降普通消息并明数，不改账本真相；
- 明标 poll_2min 非真实时；flush_batch 批量落账封顶 1000 行/日，禁逐事件写 D1（本件零 D1 写）。

## 实跑结果（live-result.json）
- 账本文件 217、解析 217、解析错误 0、入账 post 217（commander 124 / liudi 93，与生产五 audit 口径对平）；
- 开关词映射 接上180/开工7/销账4/交付3，未映射降普通 23（敲门12/无9/补充1/请教1）；
- seq 1→217、poll 游标 217、尾部增量空、幂等复投首封不重记、非成员拒读、flush 217/pending 0、audit 219 条；
- 最新信 LIUDI20261222093（本地快照 ts 15:32，仓未拉取不冒充最新）；
- test_adapter.py 6/6 PASS，可复跑 `python3 collab_production_adapter.py`。

## 口径与边界
- 接通 = 真生产协同信件进骨架跑通频道/发言/轮询/幂等/权限/批量落账（数据面）；不是部署、不是 UI 上线、不是真实时、不是整枝；
- 未入仓对版（待主席串行窗）、未入 Skill 定版、未入脑（embedding 阻）。
