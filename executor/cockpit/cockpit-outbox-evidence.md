# 驾驶舱独立格真读 outbox 待发摘要真链 · 证据 2026-12-25

- 独立格 `cockpit_outbox_cell.html` 轮询(500ms)真读宿主 `GET /host/cockpit/host-user` 的 outbox 摘要(total/pending/sent/deadLetter),DOM 徽标随账本变;本地 harness 同源代理 `/host/*` 到宿主端口,格子只用相对路径。
- 真跑: 初始 DOM 待发 0/free → 通道断开支付回调激活 medium,DOM 待发 1(截图 `cockpit-outbox-pending-390x844.png`) → 通道恢复补发,DOM 清零/已发 1 → 通道再断+到期 sweep 回收 free,DOM 待发再 1 → 通道恢复补发,DOM 清零/已发 2/死信 0(截图 `cockpit-outbox-clear-390x844.png`)。
- 账本: 会员账本 5173B sha256 `aeaafda88148468956822a274de2229a5bd9f70c268097c1900b77425e27ca53`;事件账本 1823B sha256 `0f424177f4283ae5ba98456897f9223db58813e3beba648d0bdf6ac13dd65405`。
- 冻结驾驶舱未动: mobile sha256 `5ad438fb6f54a5898ca4ce907d41b9a3ac54de5a19ca25f2f0f3ee5528e5c50a`,desktop sha256 `e4db58fc214bd48d0f77ec7ac24c745f41a17a30342d501b40792affe9813c31`,独立格未注入冻结 HTML。
- 边界: 只本地 127.0.0.1;模拟支付回调无真扣款/签名;未接 gw 总线统一事件层、无鉴权/多租户;price=null、sellable=0、真数未翻。
- 入仓建议: `executor/cockpit/cockpit_outbox_cell.html` + 本证据档,主席亲推。
