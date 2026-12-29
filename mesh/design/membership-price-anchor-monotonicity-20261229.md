# 会员价格锚单调性缺口补齐（S2真活 2026-12-29，本地攒批交指挥官统一推）

判定：待补——守卫核缺口已补亲测，锚低边 9/10 待指挥官裁，未接线未部署。
承 price-anchor-cleanup-stage（核 6,347B→本轮 7,265B md5 fd5ae90e，测试 2,828B→3,594B md5 5203afc3，stage 在 push-stage-s1-price-anchor/src/lib/，目标主仓 src/lib/ 同批推勿单推测试）。

缺口亲核：原核只查三面锚带分叉、目录价带外/有价无锚，跨档阶梯倒挂不报——入门锚 20–30 高于中级 9–15、或目录价入门 2500 分高于中级 1200 分，各面一致时 verdict 仍 consistent，同屏误读 hazard。

补齐：canonical 锚带 low/high 跨档（entry→medium→advanced）不得递减，违者具名 anchor_not_monotonic:<前档>=<带>:<后档>=<带>；目录价 monthly_cents 跨档不得递减，违者具名 catalog_not_monotonic:<前档>=<分>:<后档>=<分>；仅单调性阻断时 verdict=not_monotonic。数值全由配置供给，核内不写死任何价格、不选 9/10、不定价。

验证亲跑：临时落 sb434 vitest 5/5 绿（原 4 例+倒挂阶梯新例），临时副本已删无残留；未跑全量 tsc 不冒充全绿。真数格判定：本地准备，未翻格——接线（package-page/tier 表出面 blockers 非空隐锚行）+指挥官裁 9/10+白天部署回读后才算落地。

硬闸不变：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118、facade_ready=false。未推仓、未部署、未改价格、未收费、不自销账。
