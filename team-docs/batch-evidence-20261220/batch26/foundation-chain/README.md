# 地基波样机串联 (batch26 第2线, 2026-12-20)
承 batch23/foundation-wire.md 接线稿, 把地基波样机真串成一条请求链 (import 各批实物, 非重写):
wave1-security 七检预检门 -> 开关族 public_mcp 开态/kill 闸 -> 双认证令牌面 verify(mcp:read)
-> 母体MCP守卫 call(保留域拦截/未标级默认approve硬闸/分档影子审计) -> 统一审计哈希链(CST时间戳, 篡改可检)。
判定: 样机串联过 (8/8); 待补: 暗锁生产核与备份 handler 未入链 (1.3/1.5 仍稿态)、真OAuth验签、
真鉴权、审计落GitHub账本、生产接线与公共面开通时点属掌舵人保留。未部署未接生产总线。
