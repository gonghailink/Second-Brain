# 备份栏目骨架（保存态，UI 最后统一贴）

- 接口：`create_package / register_upload / verify_readback / keep2_plan / approve_delete / decrypt_check / audit_log`，UI 只调接口不改核心。
- 功能：加密包（哈希登记）、闪念拒入包、上传只走 gw 总线、回读哈希对版、keep-2 保留最新 2 包、旧包只列待批删清单不自动删、解密复核只走 vault 引用。节律每日 05:30 CST（骨架常量，未接真实 cron）。
- 权限：team/admin/owner 可建包上传回读；公共/厂商面拒绝；删除旧包属保留域，仅掌舵人批准，管理员不可单独删；明文口令拒收。
- 诚实边界：本地骨架半枝，未接真实 R2/总线/cron/UI，插座生产接通仍 0/20、已部署 0、可开卖 0 不变；gw-cron backup-sync 与解密复核实跑仍为欠账，未冒充闭环；未入 Skill（接近完美才定版）、未入脑（embedding 阻）。
