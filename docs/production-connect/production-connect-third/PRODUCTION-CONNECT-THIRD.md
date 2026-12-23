# 生产接通三（2026-12-22 实跑）

**真数：生产接通 2/20 → 3/20（backup 骨架接远端 R2 清单真数，只读不删）。
已部署 0、生产 UI 0/20、可开卖 0 不变。**

## 接法
- backup 骨架 `backup-skeleton/backup.py` 不动骨；
- 远端清单源 = `backup-acceptance-prep/acceptance-evidence.json`
  （2026-12-22 11:10 只读验收逐包拉回 sha256 对版 5/5 的证据，
  远端目录 `NexusPrime/brain-cold/`）；本线不连远端、不碰凭证；
- 适配器当场复算本地五包（`second-brain/backups/`）sha256，
  与证据 local/remote 两面三方对平后，逐包喂骨架
  create_package（真 payload 字节）→ register_upload(gw_bus)
  → verify_readback(remote_sha256) → keep2_plan。

## 实跑结果（live-result.json）
- 远端包 5、骨架登记 5/5、sha 三方对平 5/5、骨架回读 ok 5/5、审计 15 条；
- keep 最新2 = 12-21（528,793B）+ 12-22（528,794B）；
- 待批删 3 = 12-17/12-18/12-19（只列不删，C4 keep-2 仍未守）；
- 保留域实证：管理员 approve_delete 当场拒 `RESERVED_HELMSMAN_ONLY`，未真删；
- 证据判据原样带出：C1/C2/C3 过，C4/C5/C6 未过（keep-2 待批删、
  gw-cron 未挂、解密复验口令保留域）；本地缺包日 11-27/12-11/12-20。
- test_adapter.py 9/9 PASS（含垃圾证据拒绝），可复跑
  `python3 backup_production_adapter.py`。

## 口径与边界
- 接通 = 真生产备份清单数据进骨架跑通登记/回读/keep2/删拒
  （数据面第三件，首件 health 接 D1、二件 collection 接注册表）；
  不是部署、不是 UI 上线、不是整枝；
- 远端清单为今日 11:10 验收证据数，本窗未再连远端复查
  （删前复核清单在 keep2 备批件，须掌舵人批删除后主席亲跑）；
- 未入仓对版（待主席串行窗）、未入 Skill 定版、未入脑（embedding 阻）；
- 下一件候选同法：data-sale 骨架接许可池 17 分片真数（只读，
  sellable 仍 0）/ audit 骨架接账本信件哈希链。
