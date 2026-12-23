# 技能仓 4 提交未推 · 推仓前核查清单（2026-12-20）

## 实查（本席一手）
- 仓：~/workspace/repos/nexus-skills，远端 gonghailink/nexus-skills（私有技能仓）
- 状态：main ahead origin/main 4 提交，behind 0，工作区干净（porcelain 空），fetch 成功
- 未推 4 提交（全 second_brain_write_verification 技能）：
  1. 87a4cc7 12-16 stop same-route timeout retries（+12 行）
  2. 7e9221a 12-17 send dispatch before reporting（+15/-1）
  3. 8ba5173 12-19 check every version surface（+11/-1）
  4. 6376985 12-19 dual-signal stall（+15/-6，当前 HEAD）
- 总差：2 文件（SKILL.md、skill.yaml）+50/-5；skill.yaml 增 17 条 evidence 引用、description 扩围

## 推仓前核查
- [x] 无冲突：behind 0，可快进推
- [x] 工作区干净，无夹带未提交改动
- [x] 无凭证/密钥文件在差内（仅 SKILL.md+skill.yaml）
- [ ] 脑内正本对齐律：技能优化先改脑内正本再同步仓——此 4 提交对应脑正本是否已登记回读，推前指挥官确认（超级 Skill fc945d9a）
- [ ] 六弟席同步：推后六弟拉取回执版本 6376985（技能自动同步哨 12-20 03:11 已报 version 6376985，核其来源是本地还是远端）
- [ ] 推仓方式：普通 git push 即可（非 workflow 文件，不需出远门凭证）；15 分钟推仓窗口合并防撞

## 判定
待补：差本身可推，卡点只在脑正本对齐确认一项。本清单不推仓，等指挥官批。
