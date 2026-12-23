# 观势 13F 入卡模板 (2026-12-20 五线八批第4线)

用途: 13F 机构持仓原始行 -> 校验 -> 按资产聚合 -> 观势评分卡 inst_13f 维度(权重.15,见 batch6/guanshi-scorecard)。
首轮目标 8 家机构入卡: 本模板不预填机构名/持仓,不编数;真实行须带 source_url+source_tag(一手SEC EDGAR/转述/估计)。

字段: asset资产名,ticker代码,filer_name机构名,filer_cik机构CIK,period_end报告期止(YYYY-MM-DD),
filed_date申报日,shares本期股数,value_usd本期市值美元,shares_prev上期股数(新进填0),
action=new/increase/decrease/exit/hold,source_url来源链接,source_tag来源标签。

校验: 必填非空;日期格式且 filed>=period;shares/value>=0;action与shares/shares_prev一致
(new:prev=0且shares>0;exit:shares=0且prev>0;increase:shares>prev>0;decrease:0<shares<prev;hold:shares=prev>0)。
不一致整行拒收并报行号,不静默修正。

聚合打分(透明可复算,团队定版前为暂定): 每资产 inst_13f = clamp(50 + 净股数变化率*100 + (新进家数-退出家数)*5, 0, 100);
净变化率=(Σshares-Σshares_prev)/Σshares_prev,Σprev=0(全新进)时取+0.3封顶项。无合格行 -> inst_13f 空=待补,不编分。
输出 scorecard_ready.csv: asset,inst_13f,source(机构家数+报告期),可直接并入评分卡 template.csv 对应行。

跑法: python3 intake.py template_13f.csv [out.csv]; 自测: python3 intake.py --self-test
待补: 8家真实13F行采集入卡、打分公式团队定版、字段入观势正本 aad60807 登记回读。
