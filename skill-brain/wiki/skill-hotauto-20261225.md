# hot 自动刷新规矩落地 (S5, 2026-12-25 19:39, James令: 先把Skill施工完应用起来)

## 规矩 (应用口径, 各线交付照此走)
1. **交付即记账**: 交付一律 `hot_auto.py deliver` 三步一把 flock 锁内完成:
   append log(实物指针+sha256+bytes) → 重生 hot → verify 哈希链。
   任一步失败非零退出; 不许只交付不记账、只记账不刷 hot。
2. **hot 过期判定** (`hot_auto.py check`, stale exit2 / fresh exit0), 任一命中即过期:
   hot 缺失; 生成时点行不可解析; hot 记 log行数 != log.jsonl 实际行数;
   hot 生成时点 < log 尾行 ts; hot 年龄 > 上限(默认 900s); 生成时点在未来>300s(时钟异常)。
3. **refresh**: stale 才重生 hot, fresh 不动不刷件数; 重生后复检, 仍 stale 点名非零退出。
   hot 与账冲突以账为准, refresh 只重生 hot 永不改 log/正本。
4. 醒来/交活前先 `check`, stale 先 `refresh` 再读 hot; hot 只放指针, 真相在 log/开关账/正本。
5. 不推仓: 推仓仍主席裁后 progress_sync push-plan 闸, 本脚本不自动推未验收的。

## 实物
- `wiki/scripts/hot_auto.py` 6160B sha256 `87fe8ab1cc35cbff595bc984516b8f01de36edf0eccc6b1cc39acf0df1db0dd1`
  子命令 check/refresh/deliver, 复用 progress_sync.py append/hot/verify 不另起账。

## 实测 (2026-12-25 19:38-19:39 北京时间, 本席实跑)
- 当前 check: fresh, hot生成 19:38:52, 年龄4s, hot记20行=实际20行, 尾seq20, exit0。
- 旧生成时点副本(18:00): stale 双命中「早于log尾行19:38:52」「年龄5936s超900s」, exit2。
- log行数不符副本(记1实际20): stale 点名, exit2。
- hot缺失 / 不可解析副本: stale 点名, exit2。
- 年龄超限(--now推后2h): stale「年龄7204s超900s」, exit2。
- fresh 时 refresh: refreshed=false 不刷, exit0。
- stale 时 refresh(--max-age 0 造过期): refreshed=true, hot重生 19:39:02 2833B;
  复检按900s口径 fresh exit0 (max-age0 下年龄1s仍超0属口径必然, 如实标注)。
- 本报告交付本身走 deliver: append log + 重生 hot + verify 链, 结果见交付回执 seq。

## 诚实标注
- 规矩+脚本+实测落地 ≠ 全队已改走 deliver (各线简报须带此口径, 主席派单时点名);
  并行线若仍直调 progress_sync append 不经 flock, seq 竞态未根除, 待主席定版全队走 deliver。
- 未推仓, 团队同版待主席裁合并推; 不自销账, 待指挥官验收。
