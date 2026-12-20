# 注册表v3正本切换备齐(batch456,2026-12-20)

判定:**备齐过 / 切换待主会话裁**(本件未切、未写消费者、未部署)。

承 batch451 v3 落盘(74源/17边/炼金7,106,829B sha256 `f395d722…`),
v2 冻结原件 94,202B sha256 `92288d63…`,两哈希本席复算对平。

## 方案裁决(备齐,主会话一句话定)
- **B 消费者改指 v3(推荐)**:5 件补丁(见 plan.json),v2 原件冻结为历史。
- A 覆盖 v2 路径(不推荐):文件名说谎,且 merge_fao 乐观锁、
  test_registry2 计数同时破,历史靠快照才可逆。
- C 新建指针文件(不推荐现做):消费者照样要改一次,多一关节;
  下次升版若频,再议指针。

## 消费者盘点(rg 全盘 .py 实查)
运行时读 v2 的只有 3 件:batch425 who_expand、batch437 ecb_expand、
batch448 who_sex_split(均只查 registry_id 在册:who-gho/ecb);
加 registry2_audit.load() 与其计数测试共 5 件补丁。
明确不动:batch451 merge_fao 的 REG_V2(生产者乐观锁输入,切后仍读 v2)、
batch450 历史稿、证据仓 manifest 历史登记。

## 安全实证(switch_v3.py,测试 5/5 本席实跑)
- v3 严格超集:删 0 源/0 边,增 5 FAO 子源/4 边,除 fao 入口
  fenix(死521)->bulks-faostat 外条目逐字不变,炼金七指标逐字不变;
  audit(v3)=74/17/7 过,who-gho/ecb 断言切后成立。
- dry-run 零写入实证(5 件哈希前后等、无备份目录);
  沙箱 apply->审计 load 真读 v3(74)->重复切换拒收->rollback
  逐件哈希还原,全过;锚点漂移拒切实证。
- 回归:batch265 test_registry2 8/8、batch451 test_merge_fao 7/7(切前)。

## 主会话裁后三步
1. `python3 switch_v3.py --apply`(自动快照 backup-pre-switch/+manifest)
2. 回归:batch265 8/8(计数已伴随改 74)、batch451 7/7、
   batch425/437/448 各自 conflict_audit/collect 断言面
3. 出问题 `python3 switch_v3.py --rollback`(逐件哈希验还原)

待补:目录卡入台账 5356d4c6 待 embedding、FFPI 现行入口、
观势/炼金真接线、生产时点属掌舵人保留。未部署未接生产总线。
