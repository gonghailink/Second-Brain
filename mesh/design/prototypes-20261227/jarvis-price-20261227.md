# Jarvis 价格写死改读目录配置补丁方案（2026-12-27）

判定：补丁方案建成、逻辑实测 3/3 过；未改本体、未收费，sellable=0、charging=off，真数未翻。待唯一操作人套补丁后验收。

## 现状真数（亲核）
- `mesh/design/cockpit-jarvis-latest-20261227/app.js` 80,568B，sha256 `0b22d5c3…08c1`。
- 第 8 行写死：`const TIERS=[{id:'free',price:0},{id:'entry',price:15},{id:'medium',price:35},{id:'advanced',price:70}];`
- 引用面：第 11 行 `membership.tiers:TIERS`、44–45 行 `previewTier` 取 `t.price`、119–121 行渲染 `'$'+t.price`、253 行导出 `TIERS`。
- 违定版：价格与数值不写死，会员系统灵活设置、改数值不重新发布；目录价 $0/$15/$35/$70 只作目录数据，不进 UI 代码。

## 补丁（套本体时照此改，不另设计）
1. 第 8 行改为只留档位顺序：`const TIER_IDS=['free','entry','medium','advanced']; let TIERS=TIER_IDS.map(id=>({id,price:null}));`
2. 新增同源读目录（会员地址不暴露，只走同源相对路径）：
   ```js
   async function loadTierCatalogue(fetchFn){
     try{ const r=await (fetchFn||fetch)('/api/membership/catalogue',{credentials:'same-origin'});
       if(!r.ok) throw 0; const cat=await r.json();
       TIERS=TIER_IDS.map(id=>{const t=(cat.tiers||[]).find(x=>x.id===id);
         return {id,price:t&&Number.isFinite(t.price_cents)?t.price_cents/100:null};});
     }catch(e){ TIERS=TIER_IDS.map(id=>({id,price:null})); }
     return TIERS;
   }
   ```
3. 渲染 119–121 行：`b.textContent=t.price===null?'—':'$'+t.price;` 预览同口径，价格缺失显「—」，**禁硬编码兜底价**（目录挂了显假价比显 — 更坏）。
4. `previewTier` 返回 `price:t.price` 不变（可为 null），charging 仍 off。
5. 导出加 `TIER_IDS,loadTierCatalogue`；测试注入 fixture 目录，不连真会员系统。

## 逻辑实测（本地 /tmp 样机，3/3）
- 目录 0/1500/3500/7000 分 → 显示 0/15/35/70 美元，过。
- 目录改 entry 为 2000 分 → 显示 20；缺 medium → 显「—」无兜底，过（改价刷新即变，不重新发布）。
- 目录为空/失败 → 四档全 null 显「—」，过。

## 验收判据（套补丁后）
- grep `price:15|price:35|price:70` 在 app.js 命中 0；TIERS 只剩 id 顺序。
- fixture 改价刷新 UI 跟着变；目录失败显「—」不显旧价。
- verify 93/93 + 5/5 不退；会员域名 grep 0、checkout 0、sellable=0、charging=false。
- 证据包 8 件重新生成（旧证据字节差 -8 一并清）。

## 谁动
- 唯一操作人套补丁+重生证据；主席亲验 grep 与 fixture；指挥官验收。掌舵人不用动手，首收价格仍归掌舵人裁。
