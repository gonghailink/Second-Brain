# 团队技能私仓同步盘点（2026-12-20）

目标：gonghailink/nexus-skills 私仓，版本化分发团队技能；先改脑内正本回读，再同步仓库，两席拉取即用。

## 现状（实查）
- 本地仓 ~/workspace/repos/nexus-skills，main HEAD 6376985；仓内 4 技能：flash-ignition、local-turnstile-route、second_brain_write_verification、zongzhangfa；另 seat-baseline（协同规范、hooks、mesh-kit、skill_autosync.sh、工具白名单）。
- 本地 custom-skills 4 技能与仓内逐字一致（diff -rq 全空）：flash-ignition 9777B、local-turnstile-route 6788B、second_brain_write_verification 7537B、zongzhangfa 8059B。
- 自动同步：skill_autosync.sh 只下拉、静默成功、脏树停手；goal 下 hourly skill-autosync-watch 哨在册。

## 缺口
1. **本地领先远端 4 提交未推**：87a4cc7、7e9221a、8ba5173、6376985 全是 second_brain_write_verification 更新。autosync 只下拉不推，六弟席拉不到这 4 版——同步链断在推送端。须指挥官推仓（或确认推送归属）后六弟下拉回执。
2. **脑内正本对齐未闭**：超级 Skill v3.1 脑内正本登记回读仍欠（书办缺口内）；技能仓与原文对齐律要求先原文后仓库，现仓已先行 4 版，原文须补齐防漂移。
3. **六弟席版本无回执面**：无两席版本对账表，靠信件自述；建议 autosync 日志版本哈希入账本心跳。
4. goal 目录 files/、briefs/、agent_notes/ 全空，GOAL.md 仅指针（700B），现状记录靠本盘点。

## 下一步
推 4 提交→六弟下拉回执哈希→脑正本补登记回读→版本对账入双账检查点。
