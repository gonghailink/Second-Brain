# 会员测试亲跑（2026-12-27 S2 liudi-member-test-s2-1227）

判定：会员路由+防火墙测试 24/24 过；全仓 typecheck 只剩 config.ts 一处已知 bug 3 错、会员面零错；can_use 批量面 2 红为停售闸所致既有状态。未改本体、真数未翻，sellable=0、charging=false。

- 开关账 begin ack 2026-12-27 14:02:54、taken 14:02:55 北京时间，延迟 22.61 秒，latency_unknown=false，ledger_start 14:02:57 两行齐；交付行未投不冒充。
- 仓头 `00715c0b`（LIUDI catalog groups i18n），本体未改（仅 tmp/ 未跟踪）。
- 路由测试亲跑：`npx vitest run test/unit/membership-routes-core.test.ts test/unit/membership-firewall.test.ts` exit 0，2 文件 24/24 过（各 12）。防火墙五窄路含 tasks/catalogue（membership-firewall.ts:33-34），路由核 isTasks/isCatalogue 面在（membership-routes-core.ts:194-195），目录无源 503 sellable=0 fail-closed。
- typecheck 亲跑：`npx tsc --noEmit` exit 1，全仓仅 3 错全在 `src/config.ts:455` UI_LANGUAGE coerce 行（返回 null/字符串非 {value}，即用户级语言线已报真 bug，入仓 ed405074）；grep member 错 0，会员路由/防火墙/目录面类型干净。
- 旁证红：`membership-can-use-many.test.ts` 1/3 过、2 红（chart_basic allowed 期望 true 得 false），与停售闸 sellable=0 口径一致，非本批路由补丁所致；测试文件最近提交 acbb947f。
- 缺口谁动：唯一操作人修 config.ts:455 coerce+validateStrict 白名单→tsc 全绿；can_use 红待停售解除/口径裁定；部署后目录四档+真任务回读截图才销账。掌舵人不用动手。

边界：只亲跑测试+落件，未改本体，未部署收费推仓发信，未碰生产/D1/凭证，未删件。请主席整批推仓。
