# 备份湖异地副本真跑 (2026-12-25)

- 源: keep2 冷仓加密包 2 件 (g004/g005, 各 2695B), sha256 登记 registry
- 异地双副本: 本地模拟 site-a/site-b 两站点, tmp+rename 原子复制, 两站逐包哈希与 registry 一致, 两站 registry 逐字节一致
- 首轮 copied site-a 2 / site-b 2; 重跑幂等 copied 0/0
- 分歧检修: site-b 副本篡改 1 字节被哈希检出, 从 site-a 修复恢复一致
- 站点丢失模拟: 只从 site-b 恢复 2 件, 逐包哈希与 registry 一致
- 检查 6/6 全 true; 独立读回 verify_readback.py 5/5 ALL PASS
- 诚实边界: 只本地双站点模拟, 未送 R2/真异地, 测试包真口令保留域, flips=false, sellable=0, 备份真数 0/4 未翻。入仓建议 `executor/backup/lake-offsite-evidence.md`。
