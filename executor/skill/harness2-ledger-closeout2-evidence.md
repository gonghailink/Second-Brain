# harness2 改进账销账二轮 · 证据（2026-12-25）
方法正本 ../METHOD.md；承对账二轮 87/87 抓出 6 偏差，本格闭合。只本地，未推仓未部署，主席亲推。
## 闭合六偏差
1. 行1-4去向终点：trial4版13,030B → trial10版13,633B，sha256 d61b0657…1ae6，镜像同sha。
2. 行7（trial5复合意图）销账：已链入私仓现行版13,633B，六弟盲测后定版仍欠明记。
3. 行10（trial8后段零权单件）销账：同上。
4. 行12（trial10限定口语单件）销账：同上。
5. 行8（trial6权重×6）标已取代备查：未落地，后段零权取代权重微调路，备查除名不重复提。
6. 账表结构归位：行9-12移回表内（12行全在教训节前），穿插4条教训归教训节（共14条）；顺修行12教训乱码一处。
行9/11整包不过、不拼装去向原样保留，不挑单件冒充过。
## 实物
改前快照 ledger.before.md 8,374B（可逆锁）；closeout2.py 幂等（复跑 changed=false，首跑幂等bug当场修：仅行9在教训节后才归位）；账现 8,801B sha256 f7f4e6aa…9fca；私仓/镜像/trial10 composed 三件 13,633B 同sha d61b0657…1ae6 实证。独立读回 verify_readback.py 11/11 ALL PASS。
## 诚实边界
同席位方向性疗效非独立盲测，六弟新口语集盲测仍欠，落地≠定版；触发哨/登记门未装hook/cron，不冒充已自动进化；flips=false、sellable=0、price=null、真数未翻。入仓建议 executor/skill/harness2-ledger-closeout2-evidence.md，主席亲推。
