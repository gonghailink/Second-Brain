# EU FSD Actions 出口备齐（batch468，承 batch417 合法门②）

分类：阿拉丁采集源，注册表 `eu-sanctions`。batch417 定性：目录面通
（data.europa.eu，public/daily/COM_REUSE，10 分发），文件面本机出口
webgate 307 自环墙。合法门② = 官方公开文件换 GitHub Actions 出口验证，
非绕墙：诚实 UA、无 cookie、不伪造浏览器、不解验证码、被墙如实报。

## 实物（本席实跑）

- `eu_fsd_actions_fetch.py`（10,388B）：自包含采集器。文件 URL 运行时从
  官方目录 API 的 download_url 取（XML 1.1 优先），**token 不硬编码、
  不入日志/manifest**（全程 redact，单测守）；重定向链记录+自环即判
  `blocked_wall`；200 墙页 HTML 按标记识别不冒充文件；成功则解析
  sanctionEntity 落架 `eu-fsd.jsonl.gz`，每行带
  registry/calibre/conflict/do_not_merge_with/source_vintage 标签
  （承 batch417，三方分标永不覆盖，OJ authentic 文件可滞后）。
  退出码 0 成功 / 2 被墙 / 3 目录失败 / 4 校验失败；实体数 <100 拒收。
- `eu-fsd-actions-probe.yml`（2,391B）：phase1 探针 workflow。
  `workflow_dispatch` 手动触发（strict 输入可选），`permissions:
  contents: read`，**无 secret**，artifact 回收 manifest/货架保留 14 天，
  job summary 带 manifest；blocked_wall 出 warning 不判红（探针期），
  目录/校验失败判红。schedule 日采行保持注释，首跑绿后才启用。
- `test_eu_fsd_actions_fetch.py`：离线测试 **7/7 过**（分发选择/脱敏/
  无硬编码 token/墙分类/落架标签/健全性下限/workflow 纪律），
  workflow YAML 解析过。
- `local-probe-manifest.json`：本机端到端实跑证据（2026-12-20 18:13 CST）——
  目录 200、XML 1.1 分发选对、文件面首跳 307 自环被采集器当场识别、
  exit=2、token 全脱敏。证明采集器通路无误，剩下的纯是出口问题，
  正是 Actions 探针要回答的。

## 放置与触发（父席执行，本件未推仓）

1. 脚本 → `gonghailink/Second-Brain` 的 `scripts/eu-fsd/eu_fsd_actions_fetch.py`
2. workflow → 同仓 `.github/workflows/eu-fsd-actions-probe.yml`
   （workflow 文件推送按团队规矩走 workflow 权限凭证，父席处理；
   该仓 fork Actions 已于 2026-12-20 16:38 Enabled，首跑已绿的同仓先例在册）
3. Actions 页手动 dispatch 一次，回收 artifact 看 manifest：
   - `outcome=ok` + entity_total/generation_date 有数 → 出口通，进 phase2
   - `outcome=blocked_wall` → Actions 出口同墙，下一合法门=云端浏览器路
     （父席派浏览器任务），EU Login 仍属凭证保留域须掌舵人批，不硬闯

## phase2（首跑绿后，另线施工）

取消 schedule 注释改日采（目录频率 daily）；货架 commit 到 aladdin-data
（复用 harvest 既有仓 token secret，不新开钥匙，permissions 相应升
contents:write 只限该 job）；strict=true 使被墙判红进双账；
随后 OFAC/UN/EU 三方合并去重面施工，注册表 `eu-sanctions` probe
更新为实测出口结论，目录卡入《数据源总台账》待 embedding 恢复。

## 判定

**备齐过 / Actions 实跑已触发，出口同墙（blocked_wall）**。
2026-12-20 18:15 CST 经 gw 总线 workflow 凭证推仓提交 `5ab07819`
（脚本+workflow 两件，远端哈希与本地逐字全等），手动 dispatch
run `50612166215` 完成 success（探针期 blocked 不判红，job 8s）；
artifact `eu-fsd-probe-50612166215` manifest 已回收落本目录
`actions-probe-manifest.json`：目录 200、XML 1.1 分发选对、文件面
首跳 307 自环、outcome=blocked_wall、token 全脱敏。合法门②
（Actions 出口）就此答毕：与本机出口同墙。下一合法门=云端浏览器路
（父席派浏览器任务）；EU Login 仍属凭证保留域须掌舵人批，不硬闯。
名单本体未落架不冒充，未部署未接生产总线，schedule 保持注释未启用。
