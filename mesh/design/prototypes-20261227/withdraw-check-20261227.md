# 撤页八回读闸 · S1（2026-12-27）

代码 `liudi-withdraw-check-s1-1227`，S1。不自销账，待指挥官验收。只收尾、未弹新卡。
开工登记：ack 2026-12-27 07:54:16、taken 07:54:17 北京时间，真延迟 44.59 秒，latency_unknown=false，开工行 07:54:18。
仓头亲核：sb434 fetch 后 HEAD=origin/main=`0d530b94`（LIUDI076 回执 CMD433）、脏 0；triad all PASS；REFERENCE 24,659B 子弹头 grep 1（08:00 窗再核）。

## 实物
- 脚本 `wiki/scripts/withdraw_check.py` 5,989B，sha256 `58f73a37…3535b`，py_compile 过。
- 输入证据 JSON 逐件判定八件：路由不存在 / DNS 无会员子域 / 无重定向 / 客户端 grep 干净 / 邮件收据只驾驶舱 / 帮助分享只驾驶舱 / 错误不回显内部 host / 唯一购买面驾驶舱。
- 规则：缺证据、status 非 pass/fail、pass/fail 但 evidence 或 source 为空 => pending，假证据不冒充过；未知 key 整批拒绝 exit 2；未全过 exit 3；八件全 pass 才 `withdrawn=true` exit 0。

## 亲跑真数
- 自测 `--selftest` exit 0，**10/10**：合成全过 withdrawn、缺一 pending 不过、空 evidence 假证据 pending、无 source pending、一 fail 阻断点名、fail 无证据 pending、全空八 pending、未知 key 拒、坏 status pending、sellable=0。
- 本地仓内面亲跑（证据 `/tmp/withdraw-local-evidence.json`）：`public/index.html` checkout 命中 0、外部 URL 仅 cdn.jsdelivr.net（图标字体）、会员外部链接 0 => 客户端 grep 干净 pass 1 件；其余 7 件（路由/DNS/重定向/邮件/帮助/错误 host/唯一购买面）属生产面，未查生产 DNS、不冒充，全部 pending。判定 `withdrawn=false, state=pending, pass=1/8, pending=7`，exit 3 如预期。
- 旁证：`public/js/membership-package-page.js:354` 注释明示 never a separate purchase；仓内 checkout 入口核在 src/lib（驾驶舱面），非单独购买页。

## 边界
只做本地判定闸+仓内 grep，未查生产 DNS/路由、未撤真页、未部署、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。生产八件回读须指挥官排格唯一操作人后逐件取证填入本闸，全 pass 才称撤页完成。
