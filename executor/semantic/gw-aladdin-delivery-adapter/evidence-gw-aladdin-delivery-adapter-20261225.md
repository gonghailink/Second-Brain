# gw/阿拉丁送达适配格本地真跑证据（2026-12-25）

- 范围：只本地，未部署、未调用 gw、未真送达阿拉丁。
- 实查缺口：gw 218 工具中阿拉丁仅 health/query/stats 只读；collection catalogue 为 registry_only_no_ignition 且 sources=[]；无 register/ingest 工具。
- 消费实物：arXiv 目录卡 + 10 条条目；条目文件 sha256=33e5b0661904a3b5832f21c191e671af3f3d92cbad18e78c571c4a9db94b5575。
- 送达包：idempotency_key=5dd36ea4cdea91d79f03a7fa6b97e1f8e9b35e59634aff73ff68a0d2a1ada49e；package_sha256=edc0fe535903b6f247575bd816c3583f9c697e996c86768bd5004f9ddd3168fa；估算写行=13（1 源登记+10 条目+1 审计+1 回执）。
- 场景一：本地模拟传输先失败 1 次、重试后 simulated_accepted_not_delivered，回执独立读回=true；写预算 used=69990+13 触发 warning 但未硬停。
- 场景二：同幂等键重跑=already_recorded，传输调用 2→2，不重复发送。
- 场景三：used=89995+13=90008 超 90000 硬停，状态=blocked_write_budget，传输调用=0。
- 诚实边界：deployed=false，delivered_to_gw=false，delivered_to_aladdin=false，simulation_only=true，flips_true_number=false，price=null，sellable=0。
- 下一格：gw 暴露受审计的阿拉丁 register/ingest 工具或等价总线端点后，替换本地模拟传输，真送一次并从阿拉丁读回源+条目，才可报闭环。
