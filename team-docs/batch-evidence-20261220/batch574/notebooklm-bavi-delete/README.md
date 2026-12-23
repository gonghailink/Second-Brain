# google/notebooklm-bavi 删除记录

- 掌舵人 2026-12-20 19:25 问要不要删，指挥官判定可删应删；19:27 掌舵人截图 gw-admin 点「删除模型」删不掉（页面弹 Contact an administrator，关联路由 0），令亲手删。
- 删前一手核：gw D1 `models` 表该行在（2026-11-27 09:47 建，note 为 NotebookLM 八维答案引擎桥说明）；model_routes/model_surfaces/model_tags 关联行均为 0；models 共 6 行。
- 删前快照：row-snapshot-pre-delete.json（1,349B，可回滚重插）。
- 删除：`DELETE FROM models WHERE id='google/notebooklm-bavi'`，changes=1，rows_written=1。
- 回读验收：models 余 5 行——mistralai/mistral-large-4-1t-a52b、moonshotai/kimi-k3.1-pro、nvidia/nemotron-3-ultra-550b-a55b、nvidia/nemotron-3.5-embed-8b、nvidia/nemotron-3.5-super-vl-120b-a12b；notebooklm-bavi 不在。
- 界面删不掉归因待补：关联路由为 0、外键无拦路，疑 admin 删除接口权限/校验问题，未深挖；D1 直删已绕过。admin 删除接口为何报错另案（不影响本次结果）。
