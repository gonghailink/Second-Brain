# 数据源分类机器初分待审表（S2 · 2026-12-28）
判定：213 张单卡机器初分完成，**未改真卡**；待异席/指挥官复核后才单提交写卡。sellable=0、charging=false 不变，未点火未首抓。
## 方法
- 17 类闭集沿 S5c 盘点（欧盟 DCAT-AP+美国 data.gov 标尺映射）；三轴=主题类（主+次）×地理（ISO/GLOBAL/EU）×层级（portal/dataset/indicator）。
- 主题源 52 卡按 source_id 显式映射表初分；门户源 161 卡按 portal 规则标政府公共+portal 层，地理从 source_id 国家码/已知门户表提取（UK 已修正为 ISO GB）。
- 空 name 14 卡置信 low，只标待审不冒充核实；crossref source_id 缺失同 low。
## 真数
- 行数 213，唯一 source_id 125（登记 127 差 2 待对账，承 S5c）。
- 层级：portal 161 / dataset 35 / indicator 17（S5c 约 148/65 为估算，本表逐卡实数 161/52）。
- 置信：high 199 / low 14。
- 主类分布：政府公共 160、经济财政 8、教育科研 8、健康医药 5、人口社会 4、企业法人 4、人道灾害 3、地理空间 3、文化图书 3、劳动就业 2、通用知识图谱/网页语料 2、环境气候 2、农业食品 2、生物生态 2、能源 2、贸易 2、新闻事件 1。
## 错分率抽样
- 分层抽样：按主类+文件名排序每 7 取 1，共 31 卡人工核对 name/source_id 与三轴。
- 主类错分 0/31（0%）；地理初版 1/31（data.gov.uk 标 UK 非 ISO，已修正 GB，修正后 0/31）；空 name 2/31 属不可核验已标 low，不计错分但须复核补名。
- 争议待审（不计错分）：eurostat/owid/undata 主类经济财政 vs 人口社会、nasa 文化图书 vs 教育科研、hdx 人道灾害 vs 政府公共——复核时落字。
- 抽样以门户为主（与总体构成一致），主题卡为显式映射仍须异席复核；错分率 <5% 门槛本轮抽样过，**不等于定版**。
## 待审表（213 行）

| file | source_id | 主类 | 次类 | 地理 | 层级 | 置信 |
|---|---|---|---|---|---|---|
| bis | bis-cbpol-bulk | 经济财政 |  | GLOBAL | indicator | high |
| bls | bls-public-api | 劳动就业 | 经济财政 | US | indicator | high |
| census | us-census-popest-bulk | 人口社会 |  | US | dataset | high |
| clinicaltrials | clinicaltrials-api | 健康医药 | 教育科研 | US | dataset | high |
| commoncrawl | common-crawl-collinfo-api | 通用知识图谱/网页语料 |  | GLOBAL | dataset | high |
| companieshouse | companies-house-bulk | 企业法人 |  | GB | dataset | high |
| crossref |  | 教育科研 |  | GLOBAL | dataset | low |
| dadosgovbr | dados-gov-br-api-publico-conjuntos-dados | 政府公共 |  | BR | portal | high |
| dadosgovmz | dados-gov-mz-mozambique-open-data | 政府公共 |  | MZ | portal | high |
| datacite | datacite-rest-api | 教育科研 | 环境气候 | GLOBAL | dataset | high |
| dataeuropa | data-europa-hub-search | 政府公共 |  | EU | portal | high |
| datagokr | data-go-kr-dataset-list | 政府公共 |  | KR | portal | high |
| datagouvfr | data-gouv-fr-api-datasets | 政府公共 |  | FR | portal | high |
| datagov | datagov-catalog-api-v4 | 政府公共 |  | US | portal | high |
| datagovao | data-gov-ao-angola-open-data | 政府公共 |  | AO | portal | high |
| datagovao116 | data-gov-ao-angola-open-data | 政府公共 |  | AO | portal | high |
| datagovao190 | data-gov-ao-angola-open-data | 政府公共 |  | AO | portal | high |
| datagovau | data-gov-au-ckan-package-search | 政府公共 |  | AU | portal | high |
| datagovbf | data-gov-bf-burkina-faso-open-data | 政府公共 |  | BF | portal | high |
| datagovbf147 | data-gov-bf-burkina-faso-open-data | 政府公共 |  | BF | portal | high |
| datagovbi | data-gov-bi-burundi-open-data | 政府公共 |  | BI | portal | high |
| datagovbi180 | data-gov-bi-burundi-open-data | 政府公共 |  | BI | portal | high |
| datagovbi201 | data-gov-bi-burundi-open-data | 政府公共 |  | BI | portal | low |
| datagovbi211 | data-gov-bi-burundi-open-data | 政府公共 |  | BI | portal | high |
| datagovbj | data-gov-bj-benin-open-data | 政府公共 |  | BJ | portal | high |
| datagovbj157 | data-gov-bj-benin-open-data | 政府公共 |  | BJ | portal | high |
| datagovbw | data-gov-bw-botswana-open-data | 政府公共 |  | BW | portal | high |
| datagovbw185 | data-gov-bw-botswana-open-data | 政府公共 |  | BW | portal | high |
| datagovcd | data-gov-cd-drc-open-data | 政府公共 |  | CD | portal | high |
| datagovcf | data-gov-cf-central-african-republic-open-data | 政府公共 |  | CF | portal | high |
| datagovcg | data-gov-cg-congo-open-data | 政府公共 |  | CG | portal | high |
| datagovci | data-gov-ci-cote-divoire-open-data | 政府公共 |  | CI | portal | high |
| datagovci153 | data-gov-ci-cote-divoire-open-data | 政府公共 |  | CI | portal | high |
| datagovcm | data-gov-cm-cameroon-open-data | 政府公共 |  | CM | portal | high |
| datagovcm150 | data-gov-cm-cameroon-open-data | 政府公共 |  | CM | portal | high |
| datagovcv | data-gov-cv-cabo-verde-open-data | 政府公共 |  | CV | portal | high |
| datagovcv160 | data-gov-cv-cabo-verde-open-data | 政府公共 |  | CV | portal | high |
| datagovdj | data-gov-dj-djibouti-open-data | 政府公共 |  | DJ | portal | high |
| datagovdj174 | data-gov-dj-djibouti-open-data | 政府公共 |  | DJ | portal | high |
| datagovdj195 | data-gov-dj-djibouti-open-data | 政府公共 |  | DJ | portal | high |
| datagovdj205 | data-gov-dj-djibouti-open-data | 政府公共 |  | DJ | portal | high |
| datagovdj215 | data-gov-dj-djibouti-open-data | 政府公共 |  | DJ | portal | high |
| datagovdz | data-gov-dz-algeria-open-data | 政府公共 |  | DZ | portal | high |
| datagovdz143 | data-gov-dz-algeria-open-data | 政府公共 |  | DZ | portal | high |
| datagovdz166 | data-gov-dz-algeria-open-data | 政府公共 |  | DZ | portal | high |
| datagoveg | data-gov-eg-national-open-data-portal | 政府公共 |  | EG | portal | high |
| datagoveg140 | data-gov-eg-national-open-data-portal | 政府公共 |  | EG | portal | high |
| datagoveg169 | data-gov-eg-national-open-data-portal | 政府公共 |  | EG | portal | high |
| datagover | data-gov-er-eritrea-open-data | 政府公共 |  | ER | portal | low |
| datagover135 | data-gov-er-eritrea-open-data | 政府公共 |  | ER | portal | high |
| datagover173 | data-gov-er-eritrea-open-data | 政府公共 |  | ER | portal | high |
| datagover204 | data-gov-er-eritrea-open-data | 政府公共 |  | ER | portal | low |
| datagover214 | data-gov-er-eritrea-open-data | 政府公共 |  | ER | portal | high |
| datagovet | data-gov-et-ethiopia-open-data | 政府公共 |  | ET | portal | high |
| datagovet134 | data-gov-et-ethiopia-open-data | 政府公共 |  | ET | portal | high |
| datagovet172 | data-gov-et-ethiopia-open-data | 政府公共 |  | ET | portal | high |
| datagovet203 | data-gov-et-ethiopia-open-data | 政府公共 |  | ET | portal | high |
| datagovet213 | data-gov-et-ethiopia-open-data | 政府公共 |  | ET | portal | low |
| datagovga | data-gov-ga-gabon-open-data | 政府公共 |  | GA | portal | high |
| datagovgh | data-gov-gh-package-list | 政府公共 |  | GH | portal | high |
| datagovgh152 | data-gov-gh-package-list | 政府公共 |  | GH | portal | high |
| datagovgm | data-gov-gm-gambia-open-data | 政府公共 |  | GM | portal | high |
| datagovgm164 | data-gov-gm-gambia-open-data | 政府公共 |  | GM | portal | high |
| datagovgn | data-gov-gn-guinea-open-data | 政府公共 |  | GN | portal | high |
| datagovgn158 | data-gov-gn-guinea-open-data | 政府公共 |  | GN | portal | high |
| datagovgq | data-gov-gq-equatorial-guinea-open-data | 政府公共 |  | GQ | portal | high |
| datagovgw | data-gov-gw-guinea-bissau-open-data | 政府公共 |  | GW | portal | high |
| datagovgw159 | data-gov-gw-guinea-bissau-open-data | 政府公共 |  | GW | portal | high |
| datagovin | data-gov-in-ogd-resource-list | 政府公共 |  | IN | portal | high |
| datagovke | data-gov-ke-kenya-open-data | 政府公共 |  | KE | portal | high |
| datagovke138 | data-gov-ke-kenya-open-data | 政府公共 |  | KE | portal | high |
| datagovke176 | data-gov-ke-kenya-open-data | 政府公共 |  | KE | portal | high |
| datagovke197 | data-gov-ke-kenya-open-data | 政府公共 |  | KE | portal | low |
| datagovke207 | data-gov-ke-kenya-open-data | 政府公共 |  | KE | portal | low |
| datagovke217 | data-gov-ke-kenya-open-data | 政府公共 |  | KE | portal | high |
| datagovkm | data-gov-km-comoros-open-data | 政府公共 |  | KM | portal | high |
| datagovkm192 | data-gov-km-comoros-open-data | 政府公共 |  | KM | portal | high |
| datagovlr | data-gov-lr-liberia-open-data | 政府公共 |  | LR | portal | high |
| datagovlr162 | data-gov-lr-liberia-open-data | 政府公共 |  | LR | portal | high |
| datagovls | data-gov-ls-lesotho-open-data | 政府公共 |  | LS | portal | low |
| datagovls187 | data-gov-ls-lesotho-open-data | 政府公共 |  | LS | portal | low |
| datagovly | data-gov-ly-libya-open-data | 政府公共 |  | LY | portal | high |
| datagovly141 | data-gov-ly-libya-open-data | 政府公共 |  | LY | portal | high |
| datagovly168 | data-gov-ly-libya-open-data | 政府公共 |  | LY | portal | high |
| datagovma | data-gov-ma-morocco-open-data | 政府公共 |  | MA | portal | high |
| datagovma144 | data-gov-ma-morocco-open-data | 政府公共 |  | MA | portal | high |
| datagovmg | data-gov-mg-madagascar-open-data | 政府公共 |  | MG | portal | high |
| datagovmg191 | data-gov-mg-madagascar-open-data | 政府公共 |  | MG | portal | high |
| datagovml | data-gov-ml-mali-open-data | 政府公共 |  | ML | portal | high |
| datagovml146 | data-gov-ml-mali-open-data | 政府公共 |  | ML | portal | high |
| datagovml156 | data-gov-ml-mali-open-data | 政府公共 |  | ML | portal | high |
| datagovmr | data-gov-mr-mauritania-open-data | 政府公共 |  | MR | portal | high |
| datagovmr165 | data-gov-mr-mauritania-open-data | 政府公共 |  | MR | portal | high |
| datagovmu | data-gov-mu-mauritius-open-data | 政府公共 |  | MU | portal | high |
| datagovmu120 | data-gov-mu-mauritius-open-data | 政府公共 |  | MU | portal | high |
| datagovmu194 | data-gov-mu-mauritius-open-data | 政府公共 |  | MU | portal | high |
| datagovmw | data-gov-mw-malawi-open-data | 政府公共 |  | MW | portal | low |
| datagovmw184 | data-gov-mw-malawi-open-data | 政府公共 |  | MW | portal | low |
| datagovmz | data-gov-mz-mozambique-open-data | 政府公共 |  | MZ | portal | high |
| datagovmz181 | data-gov-mz-mozambique-open-data | 政府公共 |  | MZ | portal | high |
| datagovna | data-gov-na-namibia-open-data | 政府公共 |  | NA | portal | high |
| datagovna186 | data-gov-na-namibia-open-data | 政府公共 |  | NA | portal | high |
| datagovne | data-gov-ne-niger-open-data | 政府公共 |  | NE | portal | high |
| datagovne148 | data-gov-ne-niger-open-data | 政府公共 |  | NE | portal | high |
| datagovng | data-gov-ng-open-data-portal | 政府公共 |  | NG | portal | high |
| datagovng151 | data-gov-ng-open-data-portal | 政府公共 |  | NG | portal | high |
| datagovrw | data-gov-rw-rwanda-data-sharing-platform | 政府公共 |  | RW | portal | high |
| datagovrw131 | data-gov-rw-rwanda-data-sharing-platform | 政府公共 |  | RW | portal | high |
| datagovrw179 | data-gov-rw-rwanda-data-sharing-platform | 政府公共 |  | RW | portal | high |
| datagovrw200 | data-gov-rw-rwanda-data-sharing-platform | 政府公共 |  | RW | portal | high |
| datagovrw210 | data-gov-rw-rwanda-data-sharing-platform | 政府公共 |  | RW | portal | high |
| datagovsc | data-gov-sc-seychelles-open-data | 政府公共 |  | SC | portal | high |
| datagovsc193 | data-gov-sc-seychelles-open-data | 政府公共 |  | SC | portal | high |
| datagovsd | data-gov-sd-sudan-open-data | 政府公共 |  | SD | portal | high |
| datagovsd139 | data-gov-sd-sudan-open-data | 政府公共 |  | SD | portal | high |
| datagovsd170 | data-gov-sd-sudan-open-data | 政府公共 |  | SD | portal | high |
| datagovsg | data-gov-sg-v2-public-datasets | 政府公共 |  | SG | portal | high |
| datagovsl | data-gov-sl-sierra-leone-open-data | 政府公共 |  | SL | portal | high |
| datagovsl163 | data-gov-sl-sierra-leone-open-data | 政府公共 |  | SL | portal | high |
| datagovsn | data-gov-sn-senegal-open-data | 政府公共 |  | SN | portal | high |
| datagovsn154 | data-gov-sn-senegal-open-data | 政府公共 |  | SN | portal | high |
| datagovso | data-gov-so-somalia-open-data | 政府公共 |  | SO | portal | high |
| datagovso137 | data-gov-so-somalia-open-data | 政府公共 |  | SO | portal | high |
| datagovso175 | data-gov-so-somalia-open-data | 政府公共 |  | SO | portal | high |
| datagovso196 | data-gov-so-somalia-open-data | 政府公共 |  | SO | portal | high |
| datagovso206 | data-gov-so-somalia-open-data | 政府公共 |  | SO | portal | high |
| datagovso216 | data-gov-so-somalia-open-data | 政府公共 |  | SO | portal | high |
| datagovss | data-gov-ss-south-sudan-open-data | 政府公共 |  | SS | portal | high |
| datagovss171 | data-gov-ss-south-sudan-open-data | 政府公共 |  | SS | portal | high |
| datagovss202 | data-gov-ss-south-sudan-open-data | 政府公共 |  | SS | portal | high |
| datagovss212 | data-gov-ss-south-sudan-open-data | 政府公共 |  | SS | portal | low |
| datagovst | data-gov-st-sao-tome-principe-open-data | 政府公共 |  | ST | portal | high |
| datagovst161 | data-gov-st-sao-tome-principe-open-data | 政府公共 |  | ST | portal | high |
| datagovsz | data-gov-sz-eswatini-open-data | 政府公共 |  | SZ | portal | high |
| datagovsz188 | data-gov-sz-eswatini-open-data | 政府公共 |  | SZ | portal | high |
| datagovtd | data-gov-td-chad-open-data | 政府公共 |  | TD | portal | high |
| datagovtd149 | data-gov-td-chad-open-data | 政府公共 |  | TD | portal | high |
| datagovtg | data-gov-tg-togo-open-data | 政府公共 |  | TG | portal | high |
| datagovtg155 | data-gov-tg-togo-open-data | 政府公共 |  | TG | portal | high |
| datagovtn | data-gov-tn-tunisia-open-data | 政府公共 |  | TN | portal | high |
| datagovtn142 | data-gov-tn-tunisia-open-data | 政府公共 |  | TN | portal | high |
| datagovtn167 | data-gov-tn-tunisia-open-data | 政府公共 |  | TN | portal | high |
| datagovtnz | data-govt-nz-ckan-package-search | 政府公共 |  | NZ | portal | high |
| datagovtz | data-gov-tz-tanzania-open-data | 政府公共 |  | TZ | portal | high |
| datagovtz178 | data-gov-tz-tanzania-open-data | 政府公共 |  | TZ | portal | high |
| datagovtz199 | data-gov-tz-tanzania-open-data | 政府公共 |  | TZ | portal | high |
| datagovtz209 | data-gov-tz-tanzania-open-data | 政府公共 |  | TZ | portal | high |
| datagovtz219 | data-gov-tz-tanzania-open-data | 政府公共 |  | TZ | portal | high |
| datagovug | data-gov-ug-uganda-open-data | 政府公共 |  | UG | portal | high |
| datagovug177 | data-gov-ug-uganda-open-data | 政府公共 |  | UG | portal | high |
| datagovug198 | data-gov-ug-uganda-open-data | 政府公共 |  | UG | portal | high |
| datagovug208 | data-gov-ug-uganda-open-data | 政府公共 |  | UG | portal | high |
| datagovug218 | data-gov-ug-uganda-open-data | 政府公共 |  | UG | portal | high |
| datagovuk | data-gov-uk-ckan-package-search | 政府公共 |  | GB | portal | high |
| datagovza | data-gov-za-ckan-package-search | 政府公共 |  | ZA | portal | high |
| datagovza123 | data-gov-za-south-africa-open-data | 政府公共 |  | ZA | portal | high |
| datagovza189 | data-gov-za-south-africa-open-data | 政府公共 |  | ZA | portal | high |
| datagovzm | data-gov-zm-zambia-open-data | 政府公共 |  | ZM | portal | low |
| datagovzm182 | data-gov-zm-zambia-open-data | 政府公共 |  | ZM | portal | low |
| datagovzw | data-gov-zw-zimbabwe-open-data | 政府公共 |  | ZW | portal | high |
| datagovzw183 | data-gov-zw-zimbabwe-open-data | 政府公共 |  | ZW | portal | high |
| dataoverheidnl | data-overheid-nl-ckan-package-search | 政府公共 |  | NL | portal | high |
| datigovit | dati-gov-it-ckan-package-search | 政府公共 |  | IT | portal | high |
| datosgobes | datos-gob-es-apidata-catalog-dataset | 政府公共 |  | ES | portal | high |
| dbnomics | dbnomics-api-v22 | 经济财政 |  | GLOBAL | indicator | high |
| ecb | ecb-data-api | 经济财政 |  | EU | indicator | high |
| egovjapan | egov-japan-ckan-package-search | 政府公共 |  | JP | portal | high |
| epa | epa-envirofacts-api | 环境气候 |  | US | dataset | high |
| europepmc | europepmc-api | 健康医药 | 教育科研 | GLOBAL | dataset | high |
| eurostat | eurostat-dissemination-api | 经济财政 | 人口社会 | EU | indicator | high |
| faostat | faostat-qcl-bulk | 农业食品 |  | GLOBAL | dataset | high |
| fema | fema-openfema-api | 人道灾害 |  | US | dataset | high |
| fred | fred-fredgraph-csv | 经济财政 |  | US | indicator | high |
| gbif | gbif-api | 生物生态 |  | GLOBAL | dataset | high |
| gdelt | gdelt-doc-api-v2 | 新闻事件 |  | GLOBAL | dataset | high |
| geonames | geonames-countryinfo-dump | 地理空间 |  | GLOBAL | dataset | high |
| gleif | gleif-lei-api | 企业法人 |  | GLOBAL | dataset | high |
| govdatade | govdata-de-ckan-package-search | 政府公共 |  | DE | portal | high |
| hdx | hdx-ckan-package-search | 人道灾害 | 政府公共 | GLOBAL | portal | high |
| iea | iea-mes-api | 能源 |  | GLOBAL | indicator | high |
| ilostat | ilostat-rplumber-api | 劳动就业 |  | GLOBAL | indicator | high |
| imf | imf-datamapper-api | 经济财政 |  | GLOBAL | indicator | high |
| inaturalist | inaturalist-api-v1-observations | 生物生态 |  | GLOBAL | dataset | high |
| internetarchive | internet-archive-advancedsearch-api | 文化图书 | 通用知识图谱/网页语料 | GLOBAL | dataset | high |
| irena | irena-pxweb-api | 能源 |  | GLOBAL | indicator | high |
| nasa | nasa-images-api | 文化图书 | 教育科研 | US | dataset | high |
| oecd | oecd-sdmx-api | 经济财政 |  | GLOBAL | indicator | high |
| openalex | openalex-api | 教育科研 |  | GLOBAL | dataset | high |
| openaq | openaq-aws-archive | 环境气候 | 健康医药 | GLOBAL | dataset | high |
| opencorporates | opencorporates-api | 企业法人 |  | GLOBAL | dataset | high |
| opendatagotz | opendata-go-tz-ckan-package-search | 政府公共 |  | TZ | portal | high |
| openfda | openfda-api | 健康医药 |  | US | dataset | high |
| openfoodfacts | openfoodfacts-api | 农业食品 | 健康医药 | GLOBAL | dataset | high |
| opengovcanada | open-government-canada-ckan-package-search | 政府公共 |  | CA | portal | high |
| openlibrary | openlibrary-search-api | 文化图书 |  | GLOBAL | dataset | high |
| orcid | orcid-public-api | 教育科研 |  | GLOBAL | dataset | high |
| osm | osm-nominatim-api | 地理空间 |  | GLOBAL | dataset | high |
| owid | owid-grapher-api | 人口社会 | 经济财政 | GLOBAL | indicator | high |
| pubmed | pubmed-eutils | 健康医药 | 教育科研 | GLOBAL | dataset | high |
| reliefweb | reliefweb-updates-rss | 人道灾害 |  | GLOBAL | dataset | high |
| ror | ror-api-v2 | 教育科研 | 企业法人 | GLOBAL | dataset | high |
| sec-edgar | sec-edgar-api | 企业法人 | 经济财政 | US | dataset | high |
| semanticscholar | semantic-scholar-graph-api | 教育科研 |  | GLOBAL | dataset | high |
| uncomtrade | un-comtrade-preview-api | 贸易 |  | GLOBAL | dataset | high |
| undata | undata-sdmx-sdg-glh | 人口社会 | 经济财政 | GLOBAL | indicator | high |
| unesco | unesco-uis-api | 教育科研 | 人口社会 | GLOBAL | indicator | high |
| unicef | unicef-sdmx-api | 人口社会 | 健康医药 | GLOBAL | indicator | high |
| unpaywall | unpaywall-api-v2 | 教育科研 |  | GLOBAL | dataset | high |
| usgs | usgs-earthquake-api | 地理空间 | 人道灾害 | US | dataset | high |
| who | who-gho-api | 健康医药 |  | GLOBAL | indicator | high |
| wikidata | wikidata-api | 通用知识图谱/网页语料 |  | GLOBAL | dataset | high |
| worldbank | worldbank-api | 经济财政 | 人口社会 | GLOBAL | indicator | high |
| wto | wto-rss-api | 贸易 | 新闻事件 | GLOBAL | dataset | high |

## 下一步
异席复核本表（重点 low 14+争议 5）→ 指挥官落字 17 类闭集 → 单提交写卡 category_primary/secondary+geo_code+level+adapter 闭集校验+复算回读（未分类 213→0 才关）。分类补齐不升 sellable，首抓/许可/付费保留域不变。
