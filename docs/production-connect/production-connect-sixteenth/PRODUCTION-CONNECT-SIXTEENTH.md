# 生产接通十六：membership-switch SOCK-15 接仓内接口卡+总线角色集真数（只读）

真数：此前已实证落地 14 件（health/collection/backup/data-sale/audit/collab/brain-article/chart/junshi/notification/guanshi/admin-superset/semantic/developer-ecosystem），本件落地计 **15/20**；并行第十件目录空未落地不计，落地后计 16/20，现不冒充。已部署 0、生产 UI 0/20、可开卖 0 不变。

接法：骨架不动骨；适配器只读仓内 20 张接口卡（id 唯一 20/20）+ 总线 ROLE_COLUMNS（user 9/public 3，membership-switch 在 user 集）。会员功能 7 件（基础 2/高级 5）逐件对真实栏目：mother_chart/user_chart_source→chart、brain_articles→brain-article、matrix_social→matrix-social、data_agent_resell→data-sale，5/5 卡实物在；算力双轨 byo_key_ai/platform_compute 为开关面无独立栏目，如实标。

实跑：PRICE=None、权益 0；管理员 can_use 7/7 无会员门；用户基础 2/2 免费；高级默认关 5/5 拒 switch_off；平台开开关 5/5 后仍 5/5 拒 advanced_requires_entitlement（开关≠开通）；负测：无支付核实发放单项/套餐均拒 payment_reserved_not_connected（收费保留域）、非平台圈改开关拒、未知功能/坏 kind 拒；audit 5 条；test 8/8 PASS，可复跑 `python3 membership_production_adapter.py`。

诚实边界：接通=真接口卡与总线角色集进骨架跑通开关/权益/保留域闸（数据面半枝），不是部署、不是 UI 上线、不是接支付/定价/开卖、不是整枝；未入仓对版（待主席串行窗）、未入 Skill 定版、未入脑（embedding 阻）。
