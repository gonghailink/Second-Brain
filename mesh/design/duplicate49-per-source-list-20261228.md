# duplicate 49 逐源清单导出（S3夜线补位，2026-12-28）

判定：过（清单导出）/待补（去重裁定）——49 个多卡源逐件具名落仓，D1 验收项「duplicate 49 具名清单」本件闭合；删卡/拆 id 仍待指挥官裁，未删卡。

## 导出法与实数（亲跑真卡，只读）

- 源：`executor/semantic/*catalogue-card.json` 214 文件；其中 `catalogue-card.json`（arxiv-api）、`crossref-catalogue-card.json`（crossref-api）为 `cards:[...]` 包裹式各 1 卡，展开后共 **214 卡 / 127 源**，与源账核 `importCatalogueCards` 口径对版（不展开会误得 126 源/50 多卡，已排除）。
- **49 多卡源 / 87 额外卡 / 多卡源持 136 卡 / 单卡源 78**，与 duplicate49-caliber-audit-20261228.md 钉死口径一致。
- 分歧面亲核（多卡内多值计数）：name 29/49、official_gate 18/49、licence 24/49、api_gate 0/49、category_primary 0/49。证实前核漏洞属实：name/official 首卡静默代表面大，补冲突具名前不谈删卡；licence 分歧已有最严胜 fail-closed；分类零分歧。

## 49 逐源清单（source_id | 卡数 | 卡文件 | 分歧面）

| source_id | 卡数 | 卡文件 | 分歧面 |
|---|---:|---|---|
| data-gov-ao-angola-open-data | 3 | datagovao-catalogue-card.json, datagovao116-catalogue-card.json, datagovao190-catalogue-card.json | name/official |
| data-gov-bf-burkina-faso-open-data | 2 | datagovbf-catalogue-card.json, datagovbf147-catalogue-card.json | - |
| data-gov-bi-burundi-open-data | 4 | datagovbi-catalogue-card.json, datagovbi180-catalogue-card.json, datagovbi201-catalogue-card.json, datagovbi211-catalogue-card.json | licence |
| data-gov-bj-benin-open-data | 2 | datagovbj-catalogue-card.json, datagovbj157-catalogue-card.json | name |
| data-gov-bw-botswana-open-data | 2 | datagovbw-catalogue-card.json, datagovbw185-catalogue-card.json | name/licence |
| data-gov-ci-cote-divoire-open-data | 2 | datagovci-catalogue-card.json, datagovci153-catalogue-card.json | - |
| data-gov-cm-cameroon-open-data | 2 | datagovcm-catalogue-card.json, datagovcm150-catalogue-card.json | - |
| data-gov-cv-cabo-verde-open-data | 2 | datagovcv-catalogue-card.json, datagovcv160-catalogue-card.json | name |
| data-gov-dj-djibouti-open-data | 5 | datagovdj-catalogue-card.json, datagovdj174-catalogue-card.json, datagovdj195-catalogue-card.json, datagovdj205-catalogue-card.json, datagovdj215-catalogue-card.json | name/licence |
| data-gov-dz-algeria-open-data | 3 | datagovdz-catalogue-card.json, datagovdz143-catalogue-card.json, datagovdz166-catalogue-card.json | name |
| data-gov-eg-national-open-data-portal | 3 | datagoveg-catalogue-card.json, datagoveg140-catalogue-card.json, datagoveg169-catalogue-card.json | name/official/licence |
| data-gov-er-eritrea-open-data | 5 | datagover-catalogue-card.json, datagover135-catalogue-card.json, datagover173-catalogue-card.json, datagover204-catalogue-card.json, datagover214-catalogue-card.json | name/licence |
| data-gov-et-ethiopia-open-data | 5 | datagovet-catalogue-card.json, datagovet134-catalogue-card.json, datagovet172-catalogue-card.json, datagovet203-catalogue-card.json, datagovet213-catalogue-card.json | official/licence |
| data-gov-gh-package-list | 2 | datagovgh-catalogue-card.json, datagovgh152-catalogue-card.json | official/licence |
| data-gov-gm-gambia-open-data | 2 | datagovgm-catalogue-card.json, datagovgm164-catalogue-card.json | name/official |
| data-gov-gn-guinea-open-data | 2 | datagovgn-catalogue-card.json, datagovgn158-catalogue-card.json | name |
| data-gov-gw-guinea-bissau-open-data | 2 | datagovgw-catalogue-card.json, datagovgw159-catalogue-card.json | official |
| data-gov-ke-kenya-open-data | 6 | datagovke-catalogue-card.json, datagovke138-catalogue-card.json, datagovke176-catalogue-card.json, datagovke197-catalogue-card.json, datagovke207-catalogue-card.json, datagovke217-catalogue-card.json | name/official/licence |
| data-gov-km-comoros-open-data | 2 | datagovkm-catalogue-card.json, datagovkm192-catalogue-card.json | - |
| data-gov-lr-liberia-open-data | 2 | datagovlr-catalogue-card.json, datagovlr162-catalogue-card.json | name/licence |
| data-gov-ls-lesotho-open-data | 2 | datagovls-catalogue-card.json, datagovls187-catalogue-card.json | - |
| data-gov-ly-libya-open-data | 3 | datagovly-catalogue-card.json, datagovly141-catalogue-card.json, datagovly168-catalogue-card.json | - |
| data-gov-ma-morocco-open-data | 2 | datagovma-catalogue-card.json, datagovma144-catalogue-card.json | - |
| data-gov-mg-madagascar-open-data | 2 | datagovmg-catalogue-card.json, datagovmg191-catalogue-card.json | - |
| data-gov-ml-mali-open-data | 3 | datagovml-catalogue-card.json, datagovml146-catalogue-card.json, datagovml156-catalogue-card.json | - |
| data-gov-mr-mauritania-open-data | 2 | datagovmr-catalogue-card.json, datagovmr165-catalogue-card.json | name/official/licence |
| data-gov-mu-mauritius-open-data | 3 | datagovmu-catalogue-card.json, datagovmu120-catalogue-card.json, datagovmu194-catalogue-card.json | official/licence |
| data-gov-mw-malawi-open-data | 2 | datagovmw-catalogue-card.json, datagovmw184-catalogue-card.json | - |
| data-gov-mz-mozambique-open-data | 2 | datagovmz-catalogue-card.json, datagovmz181-catalogue-card.json | name/licence |
| data-gov-na-namibia-open-data | 2 | datagovna-catalogue-card.json, datagovna186-catalogue-card.json | name/official |
| data-gov-ne-niger-open-data | 2 | datagovne-catalogue-card.json, datagovne148-catalogue-card.json | - |
| data-gov-ng-open-data-portal | 2 | datagovng-catalogue-card.json, datagovng151-catalogue-card.json | name/official/licence |
| data-gov-rw-rwanda-data-sharing-platform | 5 | datagovrw-catalogue-card.json, datagovrw131-catalogue-card.json, datagovrw179-catalogue-card.json, datagovrw200-catalogue-card.json, datagovrw210-catalogue-card.json | official/licence |
| data-gov-sc-seychelles-open-data | 2 | datagovsc-catalogue-card.json, datagovsc193-catalogue-card.json | name |
| data-gov-sd-sudan-open-data | 3 | datagovsd-catalogue-card.json, datagovsd139-catalogue-card.json, datagovsd170-catalogue-card.json | licence |
| data-gov-sl-sierra-leone-open-data | 2 | datagovsl-catalogue-card.json, datagovsl163-catalogue-card.json | name/licence |
| data-gov-sn-senegal-open-data | 2 | datagovsn-catalogue-card.json, datagovsn154-catalogue-card.json | name/official |
| data-gov-so-somalia-open-data | 6 | datagovso-catalogue-card.json, datagovso137-catalogue-card.json, datagovso175-catalogue-card.json, datagovso196-catalogue-card.json, datagovso206-catalogue-card.json, datagovso216-catalogue-card.json | name/licence |
| data-gov-ss-south-sudan-open-data | 4 | datagovss-catalogue-card.json, datagovss171-catalogue-card.json, datagovss202-catalogue-card.json, datagovss212-catalogue-card.json | name/official/licence |
| data-gov-st-sao-tome-principe-open-data | 2 | datagovst-catalogue-card.json, datagovst161-catalogue-card.json | name |
| data-gov-sz-eswatini-open-data | 2 | datagovsz-catalogue-card.json, datagovsz188-catalogue-card.json | name/official/licence |
| data-gov-td-chad-open-data | 2 | datagovtd-catalogue-card.json, datagovtd149-catalogue-card.json | name/official/licence |
| data-gov-tg-togo-open-data | 2 | datagovtg-catalogue-card.json, datagovtg155-catalogue-card.json | name/licence |
| data-gov-tn-tunisia-open-data | 3 | datagovtn-catalogue-card.json, datagovtn142-catalogue-card.json, datagovtn167-catalogue-card.json | name/official/licence |
| data-gov-tz-tanzania-open-data | 5 | datagovtz-catalogue-card.json, datagovtz178-catalogue-card.json, datagovtz199-catalogue-card.json, datagovtz209-catalogue-card.json, datagovtz219-catalogue-card.json | name/official/licence |
| data-gov-ug-uganda-open-data | 5 | datagovug-catalogue-card.json, datagovug177-catalogue-card.json, datagovug198-catalogue-card.json, datagovug208-catalogue-card.json, datagovug218-catalogue-card.json | name/licence |
| data-gov-za-south-africa-open-data | 2 | datagovza123-catalogue-card.json, datagovza189-catalogue-card.json | name |
| data-gov-zm-zambia-open-data | 2 | datagovzm-catalogue-card.json, datagovzm182-catalogue-card.json | - |
| data-gov-zw-zimbabwe-open-data | 2 | datagovzw-catalogue-card.json, datagovzw183-catalogue-card.json | - |

## 下一步

1. 指挥官裁去重三选项（保留多卡一行多出处[现行推荐]/逐源合并删卡/拆 source_id）；未裁维持保留、零删除。
2. 施工准备：源账核补 name/official_gate 冲突具名（同 category_conflicts 式），29+18 分歧源逐件可见后再谈合并。
3. licence 24 分歧源三锁推进时逐源核最严面，不整源放行。

不变：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、商用双过 0。未删卡、未改账、未首抓、未部署。待主席验收，不自销账。
