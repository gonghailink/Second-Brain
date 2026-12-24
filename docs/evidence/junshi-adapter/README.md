# 军师管线 adapter 本地接线骨架（2026-12-24）

图纸行：军师 **0/31**。只本地、未入仓未部署，price=null，
**不点灯、不改真数**。依据 `../PIPELINE-RUN-PLAN.md` 与
`../CAPABILITY-31.md`（四层栈口径）。

## 接线形态

观势入口 → 军师调度（四层路由）→ gw 总线
`/engines/junshi/assess`（工具 `junshi__assess`，节点
`alchemy.collect -> verdict.gate`）→ 五路供数（阿拉丁/意义/
炼金/用户自添加/案例回流）→ 双势合判。

- `junshi_adapter.py`：路由表 + 供数六标签校验 + 总线 payload
  组装 + 结果组装（runner 收卷格式，candidate=junshi-pipeline）。
  transport 为注入点，本骨架**不直连总线、不碰凭证**。
- 四层栈：个人=判官+现实公开面；普通公司=复用个人+经营；
  上市公司=复用普通+资金链十查；国家=八维，不套公司栈。
- 定层：显式 layer 优先；无 hint 关键词定层，零命中/多层
  命中一律 HOLD 待补，不猜层。

## 诚实闸（骨架内写死）

1. 无 transport → `HOLD_待补`，answer=null，绝不本地编答文
   冒充管线产出；本地跑出结果只能记「本地管线样机」。
2. 入参含 rubric/评分细则或凭证字段 → REJECT 且不回显值
   （评分表不进答题可达路径）。
3. 供数缺六标签（来源/日期/口径/证据档/缺口/时效）、证据档
   非法、供数路非法 → 降档待补；推断/查不到不进判定分。
4. 留痕：input_sha256、节点 trace、model_hops 实测与声明分列
   不混报、helmsman_final=pending、sold=false（军师不卖）、
   auto_execute=false。
5. 组装答卷时非 OK 题列 missing，不拿占位冒充答文。

## 自测

```bash
cd adapter && python3 -B -m unittest test_junshi_adapter -v
python3 junshi_adapter.py route --prompt "他的月薪和存款怎样安排"
python3 junshi_adapter.py assess --layer 国家 --prompt "汇率与外储"  # HOLD 待补
```

## 接总线前置（未做，待主席/六弟线）

gw junshi 适配器入仓+目标环境可调回读、transport 注入实现
（走 gw 总线已分钥匙，不直连不另开）、新题集封存与评分表
隔离、trace/model_hops 留痕格式定版。全绿前本骨架不产生
任何可销账证据。
