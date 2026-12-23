# 交易影子信号接入样机（batch15 第5线，未部署）

承 batch2 盘点缺口「无信号→影子成交→复盘闭环」与 batch4 影子账本骨架，补信号接入层。

## 实物
- `trading_signal.py`：信号校验（来源/理由/判定 pass/新鲜度闸默认 900s/未来时间拒绝）、
  影子红线（mode≠shadow 或 real_order 直接拒绝，真单属掌舵人保留域）、
  append-only JSONL 仓、signal_id 幂等接入与平仓、long/short 影子 pnl（计费后）、
  导出 batch4 账本兼容 CSV。
- `test_trading_signal.py`：8 项测试（多空 pnl、真单拒绝、过期/未来拒绝、判定与来源闸、
  幂等、未知平仓、持久化重开、CSV 兼容）。

## 验证（2026-12-20 实跑）
- `python3 -m unittest test_trading_signal`：8/8 过。
- 演示 2 条合成信号平仓导出 CSV 喂 batch4 `backtest.py`：
  trades=2 total_pnl=0.8000 win_rate=0.500 payoff=1.727 max_dd=1.1000（合成演示，非真信号）。

## 判定与待补
样机过。待补：真信号源接入（观势/阿拉丁方向信号与新鲜度标签对接）、六席漏斗判定面、
样本量/胜率/回撤门槛成文、影子转真单门槛（保留域，未议不接）、生产部署与 D1 预算。
