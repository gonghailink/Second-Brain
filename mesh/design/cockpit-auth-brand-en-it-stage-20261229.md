# 驾驶舱 auth.brand en/it 补行 stage S1 2026-12-29

判定：待补——本地 stage 已施工亲测，指挥官 A/B 裁定未回、未推仓、未部署，`facade_ready=false` 不翻。待主席验收，不自销账。

## 亲核（sb434 滞后树，推前远端重对齐再跑）
- `public/js/i18n.js` 932,187B md5 `c9f89505…`，node vm 实载摊平：12 语 en/it 各 1,250 键、余 10 语各 1,251 键；`auth.brand` 唯一分叉，10 语值全同 `"Second Brain"`，en/it 缺失。与既有核查件逐数对版。
- 补值即现值品牌专名，不编造翻译、不改现行显示（引用面 0 处承前核）。

## stage（push-stage-s1-auth-brand/，目标主仓同路径）
- `public/js/i18n.js` 932,241B md5 `371c1568…`：与原版 diff 恰 2 行插入（en auth 段、it auth 段各加 `brand: 'Second Brain',`，+54B），余逐字不变。**推前必须远端重对齐，勿整件覆盖远端新版**；远端若已变，只取两行插入。
- `scripts/verify-auth-brand.mjs` 2,034B md5 `a253f4de…`：vm 实载目录校验 6 项。

## 验证亲跑
- stage 版：`node scripts/verify-auth-brand.mjs public/js/i18n.js` **6/6 PASS**，12 语齐 1,251 键、auth.brand 12 语全同、并集=单语键数分叉清零。
- 原版对照：1/6（en/it 缺失如实 FAIL），证明校验非恒绿。

## 接线序
1. 指挥官裁 A（补 en/it，推荐）/B（删 10 行）一字；裁 B 本 stage 作废。
2. 裁 A：指挥官远端重对齐后取两行插入推仓，白天 12:00–20:00 部署回读 12 语 1,251 齐。
3. 同 en 233 键次白名单、写死串面另线，混合语言缺口未全清。

硬闸不变：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118、facade_ready=false。
