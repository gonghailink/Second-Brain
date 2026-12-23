# 母体接线五 (batch37 第2线, 2026-12-20)

本地样机未部署。batch36 三代四件入总线, 挂回既有四域器官不另起器官名
(总线仍 14 器官一信封门, health 新增 gen3_layers 标三代层在册):
采集 collect3 / 生态 ecosystem3 联邦面 / 收费 pricing3 / 客服 service3 运营面。

- `mother_wire5.py`: 关键口径是共享状态不分裂账本——
  Collect3(engine=接线四 collect, lake2=collect2)、
  ServiceOps(gate/queue 同接线四)、联邦层 sock 指向接线四同一
  EcosystemSocket (平台开关/节点/授权一本账, fed_register 后
  vendor_approve/authorize/user_switch 走二代动作同一节点)。
  角色闸: 采集写面 (backfill/run_slot/review_quarantine) 仅
  platform/admin, 隔离复核 reviewer 只来自令牌; 生态委托须源节点
  主人亲发 (管理员也不代发)、撤销须主人或管理面、心跳须主人;
  客服运营面 (watchdog/outbox/calibration/ops_decide/drain_audit/
  checkpoint) 仅 admin/platform, 检查点恢复不走总线 (整状态替换
  属人工运维面); 收费只算数不裁定。信封不带 callable,
  run_slot 以 points_by_source 适配 fetcher (真源 fetcher 待补)。
  actor/role 自报剥离、秘钥嵌套扫描、幂等、熔断、审计哈希链承前。
- `test_mother_wire5.py`: 7/7 过。真器官实证: 采集 due never->
  run_slot 入湖->同档 skipped 防双点->目录卡无 value->健康分样本
  不足待补、补采计划/隔离复核人工面/D1 预算带假设; 生态平台关
  目录诚实空->联邦登记->发现卡无 endpoint/key_fp->协商/心跳主人闸
  ->fed_call 计量 amount=None 待定案->act 委托拒/非主人委托拒/
  撤销级联->扩 scope 升级重审后目录空; 收费 forecast 运营线过
  团队线待补 (S 未实账)、流失无基数 None、LTV 无流失率 None、
  催缴不删数据非 AI 终裁、老用户保护; 客服 ops_handle 开案通知
  正文不入箱、SLA 看门狗超时只报一次、校准样本不足待补、
  ops_decide 人工闭环、审计排水游标幂等、检查点管理面。

判定: 样机接线过。待补: 真 gw 传输与真鉴权源、审计落账本/D1 化预算、
采集真源 fetcher 与 25 源对账、生态真节点联调与配额金额团队定案、
收费 S 实账/C 询价/真流失率/法律审核、客服真通知通道与 watchdog
cron 挂载、检查点恢复人工流程、各器官自身待补不因接线消失、
生产时点属掌舵人保留。未部署未接生产总线。
