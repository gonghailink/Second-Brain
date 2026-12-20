# 交易影子账本骨架（shadow-first）

用途：影子训练账本——只记模拟决策与结果，不接真钱、不下真单。先影子跑出命中率/回撤，再谈真金（掌舵人定式：trading shadow-first）。

## 文件
- `ledger_template.csv` 影子账本模板（表头+示例注释行以 # 开头）
- `ledger.csv` 空账本（仅表头，测试用）
- `backtest.py` 回测脚本骨架：读账本算胜率/盈亏比/最大回撤/夏普近似，空账本安全退出
- `test_empty.sh` 空账本测试

## 字段
ts,signal_id,symbol,side,entry,exit,qty,fees,pnl,reason,source
- side: long/short；pnl 为影子盈亏（计费后）；reason 决策理由；source 信号来源（引擎/人工）

## 跑法
python3 backtest.py ledger.csv
