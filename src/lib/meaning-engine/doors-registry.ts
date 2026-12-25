// 意义引擎小门注册表索引 · 真接线第一片 (掌舵人2026-12-25 14:38令开始真接线 · liudi-real-s2w1-1225)
// 注册表刷新片 liudi-real-s4w42-1225:总览扩接推进中,快照对实盘刷新(2026-12-25T16:05:00+08:00)。
// 快照口径:盘点实盘 src/lib/meaning-engine/*true-chain.ts 共 208 件;
// doors-overview.ts 以 true-chain import 真接线 208 件(wiredInOverview=true,第十七批落盘后全接),
// 未接 0 件——注册表只是索引,接进总览≠已送达≠闭环,不冒充送达完成。
// 口径差明标:总览 DoorSource 名单 208 门,原 send-judge 路径 5 门(pubchem/federalregister/loc/bls/cdc)
// 的 true-chain 已被总览 import,inOverviewViaSendJudgeOnly 全 false;208=208+0 对账。
// 重复门 96/138/139/143/145/172 与 190 pending 无 true-chain 文件,单列 excludedSlots
// (duplicate/pending 标记,doorNumber 为编号),不双计、不冒充真链;canonical 门照常在 entries。
// delivered=false accepted=false price=null chainClosed=false:未经 gw 真发出、未验收、未闭环。
// 并行 churn:新 true-chain 落盘后须重跑生成/更新本表,test 以实盘目录对账,漂移即红。

export interface DoorRegistryEntry {
  id: string;
  trueChainFile: string | null;
  wiredInOverview: boolean;
  inOverviewViaSendJudgeOnly: boolean;
  duplicate: boolean;
  pending: boolean;
  doorNumber: number | null;
  note?: string;
}

export interface DoorsRegistry {
  kind: 'meaning-engine-doors-registry';
  snapshotAt: string;
  entries: DoorRegistryEntry[];
  excludedSlots: DoorRegistryEntry[];
  totals: {
    trueChainFiles: number;
    wiredInOverview: number;
    unwiredTrueChain: number;
    inOverviewViaSendJudgeOnly: number;
    overviewDoorList: number;
    duplicateExcluded: number;
    pendingExcluded: number;
    delivered: 0;
    chainClosed: 0;
  };
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const DOORS_REGISTRY: DoorsRegistry = {
  kind: 'meaning-engine-doors-registry',
  snapshotAt: '2026-12-25T16:05:00+08:00',
  entries:   [
    {
      "id": "adviceslip-search",
      "trueChainFile": "adviceslip-search-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "agify-name-age",
      "trueChainFile": "agify-name-age-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "archlinux-packages",
      "trueChainFile": "archlinux-packages-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "artic-artworks",
      "trueChainFile": "artic-artworks-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "arxiv",
      "trueChainFile": "arxiv-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "awc-metar",
      "trueChainFile": "awc-metar-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "biorxiv-preprints",
      "trueChainFile": "biorxiv-preprints-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "bitbucket-repositories",
      "trueChainFile": "bitbucket-repositories-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "bls-labor",
      "trueChainFile": "bls-labor-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "brightsky-sources",
      "trueChainFile": "brightsky-sources-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "canada-open-data-packages",
      "trueChainFile": "canada-open-data-packages-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "carbon-intensity",
      "trueChainFile": "carbon-intensity-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "catalogue-of-life-datasets",
      "trueChainFile": "catalogue-of-life-datasets-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "catfact-breeds",
      "trueChainFile": "catfact-breeds-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "cdc-mortality",
      "trueChainFile": "cdc-mortality-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "celestrak-stations",
      "trueChainFile": "celestrak-stations-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "cern-opendata-records",
      "trueChainFile": "cern-opendata-records-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "cfpb-complaints",
      "trueChainFile": "cfpb-complaints-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "chembl-molecule",
      "trueChainFile": "chembl-molecule-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "chesscom-leaderboards",
      "trueChainFile": "chesscom-leaderboards-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "chucknorris-categories",
      "trueChainFile": "chucknorris-categories-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "cisa-kev",
      "trueChainFile": "cisa-kev-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "citybikes-networks",
      "trueChainFile": "citybikes-networks-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "cleveland-art",
      "trueChainFile": "cleveland-art-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "clinicaltables-rxterms",
      "trueChainFile": "clinicaltables-rxterms-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "clinicaltrials",
      "trueChainFile": "clinicaltrials-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "cms-provider-datasets",
      "trueChainFile": "cms-provider-datasets-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "codeforces-contests",
      "trueChainFile": "codeforces-contests-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "coinbase-currencies",
      "trueChainFile": "coinbase-currencies-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "coingecko-price",
      "trueChainFile": "coingecko-price-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "coinpaprika-coins",
      "trueChainFile": "coinpaprika-coins-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "crates-io",
      "trueChainFile": "crates-io-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "crossref",
      "trueChainFile": "crossref-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "dailymed-spls",
      "trueChainFile": "dailymed-spls-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "datacite-dois",
      "trueChainFile": "datacite-dois-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "datagouvfr-datasets",
      "trueChainFile": "datagouvfr-datasets-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "datagovsg-air-temperature",
      "trueChainFile": "datagovsg-air-temperature-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "datagovuk-packages",
      "trueChainFile": "datagovuk-packages-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "datamuse-words",
      "trueChainFile": "datamuse-words-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "dbnomics-datasets",
      "trueChainFile": "dbnomics-datasets-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "dbpedia-cities",
      "trueChainFile": "dbpedia-cities-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "deezer-search",
      "trueChainFile": "deezer-search-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "defillama-chains",
      "trueChainFile": "defillama-chains-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "devto-articles",
      "trueChainFile": "devto-articles-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "dictionaryapi-entries",
      "trueChainFile": "dictionaryapi-entries-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "digimon",
      "trueChainFile": "digimon-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "disney-characters",
      "trueChainFile": "disney-characters-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "doaj-articles",
      "trueChainFile": "doaj-articles-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "docker-hub-repositories",
      "trueChainFile": "docker-hub-repositories-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "dogapi-breeds",
      "trueChainFile": "dogapi-breeds-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "ea-floods",
      "trueChainFile": "ea-floods-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "ebi-ols-ontologies",
      "trueChainFile": "ebi-ols-ontologies-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "ecb-icp-hicp",
      "trueChainFile": "ecb-icp-hicp-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "eccc-climate-stations",
      "trueChainFile": "eccc-climate-stations-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "ecfr-titles",
      "trueChainFile": "ecfr-titles-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "emojihub",
      "trueChainFile": "emojihub-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "endoflife-python",
      "trueChainFile": "endoflife-python-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "ensembl-species",
      "trueChainFile": "ensembl-species-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "eol-search",
      "trueChainFile": "eol-search-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "eonet-events",
      "trueChainFile": "eonet-events-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "epa-tri",
      "trueChainFile": "epa-tri-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "europepmc",
      "trueChainFile": "europepmc-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "eurostat",
      "trueChainFile": "eurostat-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "exchangerate-rates",
      "trueChainFile": "exchangerate-rates-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "exoplanet-archive-ps",
      "trueChainFile": "exoplanet-archive-ps-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "fbi-wanted",
      "trueChainFile": "fbi-wanted-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "fdic-institutions",
      "trueChainFile": "fdic-institutions-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "federalregister",
      "trueChainFile": "federalregister-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "fema",
      "trueChainFile": "fema-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "first-epss",
      "trueChainFile": "first-epss-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "flathub-popular-apps",
      "trueChainFile": "flathub-popular-apps-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "frankfurter-currencies",
      "trueChainFile": "frankfurter-currencies-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "fruityvice-fruits",
      "trueChainFile": "fruityvice-fruits-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "fsa-ratings",
      "trueChainFile": "fsa-ratings-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "gbif",
      "trueChainFile": "gbif-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "genderize-name-gender",
      "trueChainFile": "genderize-name-gender-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "geonet-quakes",
      "trueChainFile": "geonet-quakes-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "ghibli-films",
      "trueChainFile": "ghibli-films-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "github-repos",
      "trueChainFile": "github-repos-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "gitlab-projects",
      "trueChainFile": "gitlab-projects-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "gleif-lei-records",
      "trueChainFile": "gleif-lei-records-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "google-dns-resolve",
      "trueChainFile": "google-dns-resolve-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "govuk-bank-holidays",
      "trueChainFile": "govuk-bank-holidays-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "gutendex-books",
      "trueChainFile": "gutendex-books-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "gvp-volcanoes",
      "trueChainFile": "gvp-volcanoes-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "hal-search",
      "trueChainFile": "hal-search-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "hdx-datasets",
      "trueChainFile": "hdx-datasets-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "hex-packages",
      "trueChainFile": "hex-packages-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "hgnc-symbol-search",
      "trueChainFile": "hgnc-symbol-search-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "hipolabs-universities",
      "trueChainFile": "hipolabs-universities-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "hko-rainfall",
      "trueChainFile": "hko-rainfall-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "hn-algolia-search",
      "trueChainFile": "hn-algolia-search-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "huggingface-models",
      "trueChainFile": "huggingface-models-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "ibge-estados",
      "trueChainFile": "ibge-estados-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "imf-indicators",
      "trueChainFile": "imf-indicators-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "inaturalist-observations",
      "trueChainFile": "inaturalist-observations-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "inspire-literature",
      "trueChainFile": "inspire-literature-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "internet-archive",
      "trueChainFile": "internet-archive-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "itis-common-name-search",
      "trueChainFile": "itis-common-name-search-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "itunes-search",
      "trueChainFile": "itunes-search-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "jma-forecast",
      "trueChainFile": "jma-forecast-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "jokeapi",
      "trueChainFile": "jokeapi-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "jolpica-f1-drivers",
      "trueChainFile": "jolpica-f1-drivers-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "jpl-cad",
      "trueChainFile": "jpl-cad-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "kegg-pathway-hsa",
      "trueChainFile": "kegg-pathway-hsa-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "kraken-ticker",
      "trueChainFile": "kraken-ticker-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "languagetool-languages",
      "trueChainFile": "languagetool-languages-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "launchlibrary-upcoming",
      "trueChainFile": "launchlibrary-upcoming-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "lichess-leaderboard",
      "trueChainFile": "lichess-leaderboard-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "loc",
      "trueChainFile": "loc-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "mangadex-manga",
      "trueChainFile": "mangadex-manga-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "maven-search",
      "trueChainFile": "maven-search-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "mempool-mining-pools",
      "trueChainFile": "mempool-mining-pools-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "mesh-descriptor",
      "trueChainFile": "mesh-descriptor-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "met-departments",
      "trueChainFile": "met-departments-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "metacpan-releases",
      "trueChainFile": "metacpan-releases-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "metmuseum-collection-search",
      "trueChainFile": "metmuseum-collection-search-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "metno-locationforecast",
      "trueChainFile": "metno-locationforecast-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "mlb-teams",
      "trueChainFile": "mlb-teams-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "mozilla-addons-search",
      "trueChainFile": "mozilla-addons-search-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "musicbrainz-artists",
      "trueChainFile": "musicbrainz-artists-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "nager-holidays",
      "trueChainFile": "nager-holidays-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "nasa-images",
      "trueChainFile": "nasa-images-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "nationalize-name",
      "trueChainFile": "nationalize-name-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "nbp-rates",
      "trueChainFile": "nbp-rates-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "ncbi-einfo",
      "trueChainFile": "ncbi-einfo-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "nhl-standings",
      "trueChainFile": "nhl-standings-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "nhtsa-vpic",
      "trueChainFile": "nhtsa-vpic-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "noaa-tides",
      "trueChainFile": "noaa-tides-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "nobel-prizes",
      "trueChainFile": "nobel-prizes-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "nodejs-dist",
      "trueChainFile": "nodejs-dist-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "nominatim",
      "trueChainFile": "nominatim-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "npm-registry",
      "trueChainFile": "npm-registry-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "nsf-awards",
      "trueChainFile": "nsf-awards-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "nuget-search",
      "trueChainFile": "nuget-search-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "nvd-cve",
      "trueChainFile": "nvd-cve-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "nws-alerts",
      "trueChainFile": "nws-alerts-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "nyc311-requests",
      "trueChainFile": "nyc311-requests-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "nyfed-ref-rates",
      "trueChainFile": "nyfed-ref-rates-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "obis-occurrence",
      "trueChainFile": "obis-occurrence-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "ons-datasets",
      "trueChainFile": "ons-datasets-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "open-food-facts",
      "trueChainFile": "open-food-facts-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "openaire-publications",
      "trueChainFile": "openaire-publications-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "openalex-works",
      "trueChainFile": "openalex-works-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "opendota-heroes",
      "trueChainFile": "opendota-heroes-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "openfda",
      "trueChainFile": "openfda-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "openlibrary",
      "trueChainFile": "openlibrary-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "openligadb-leagues",
      "trueChainFile": "openligadb-leagues-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "openmeteo-geocoding",
      "trueChainFile": "openmeteo-geocoding-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "opensensemap-boxes",
      "trueChainFile": "opensensemap-boxes-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "opensky-states",
      "trueChainFile": "opensky-states-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "opentdb-counts",
      "trueChainFile": "opentdb-counts-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "opentopodata-srtm90m-elevation",
      "trueChainFile": "opentopodata-srtm90m-elevation-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "optimade-structures",
      "trueChainFile": "optimade-structures-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "orcid-expanded-search",
      "trueChainFile": "orcid-expanded-search-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "osrm-route-driving",
      "trueChainFile": "osrm-route-driving-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "packagist-search",
      "trueChainFile": "packagist-search-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "paleobiodb-occurrences",
      "trueChainFile": "paleobiodb-occurrences-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "peeringdb-networks",
      "trueChainFile": "peeringdb-networks-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "picsum",
      "trueChainFile": "picsum-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "plos-search",
      "trueChainFile": "plos-search-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "poetrydb-authors",
      "trueChainFile": "poetrydb-authors-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "pokeapi-pokemon",
      "trueChainFile": "pokeapi-pokemon-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "postcodes-uk",
      "trueChainFile": "postcodes-uk-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "pubchem",
      "trueChainFile": "pubchem-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "pubmed-esearch",
      "trueChainFile": "pubmed-esearch-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "pypi-package",
      "trueChainFile": "pypi-package-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "rcsb-pdb-entries",
      "trueChainFile": "rcsb-pdb-entries-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "reactome-search",
      "trueChainFile": "reactome-search-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "rickandmorty-characters",
      "trueChainFile": "rickandmorty-characters-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "ripestat-announced-prefixes",
      "trueChainFile": "ripestat-announced-prefixes-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "ror-organizations",
      "trueChainFile": "ror-organizations-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "rubygems-search",
      "trueChainFile": "rubygems-search-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "sampleapis-coffee",
      "trueChainFile": "sampleapis-coffee-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "scryfall-cards-search",
      "trueChainFile": "scryfall-cards-search-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "sec-edgar",
      "trueChainFile": "sec-edgar-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "socrata-catalog",
      "trueChainFile": "socrata-catalog-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "spaceflight-articles",
      "trueChainFile": "spaceflight-articles-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "ssb-subjects",
      "trueChainFile": "ssb-subjects-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "sunrisesunset-solar",
      "trueChainFile": "sunrisesunset-solar-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "swapi-starships",
      "trueChainFile": "swapi-starships-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "swpc-alerts",
      "trueChainFile": "swpc-alerts-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "tfl-tube",
      "trueChainFile": "tfl-tube-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "thecocktaildb-search",
      "trueChainFile": "thecocktaildb-search-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "themealdb-search",
      "trueChainFile": "themealdb-search-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "treasury",
      "trueChainFile": "treasury-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "tvmaze-shows-search",
      "trueChainFile": "tvmaze-shows-search-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "ucsc-genomes",
      "trueChainFile": "ucsc-genomes-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "uk-parliament-members",
      "trueChainFile": "uk-parliament-members-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "uk-police",
      "trueChainFile": "uk-police-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "un-comtrade-preview",
      "trueChainFile": "un-comtrade-preview-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "un-sdg-goals",
      "trueChainFile": "un-sdg-goals-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "unhcr-population",
      "trueChainFile": "unhcr-population-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "uniprot",
      "trueChainFile": "uniprot-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "usaspending",
      "trueChainFile": "usaspending-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "usgs",
      "trueChainFile": "usgs-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "usgs-water-streamflow",
      "trueChainFile": "usgs-water-streamflow-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "vam-objects",
      "trueChainFile": "vam-objects-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "who-gho",
      "trueChainFile": "who-gho-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "wikidata",
      "trueChainFile": "wikidata-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "wikimedia-pageviews",
      "trueChainFile": "wikimedia-pageviews-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "wikipedia-search",
      "trueChainFile": "wikipedia-search-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "wordpress-plugins",
      "trueChainFile": "wordpress-plugins-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "worldbank",
      "trueChainFile": "worldbank-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "worms-aphia-records",
      "trueChainFile": "worms-aphia-records-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "ygoprodeck-cards",
      "trueChainFile": "ygoprodeck-cards-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "zenodo-records",
      "trueChainFile": "zenodo-records-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    },
    {
      "id": "zippopotam-postal",
      "trueChainFile": "zippopotam-postal-true-chain.ts",
      "wiredInOverview": true,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": false,
      "doorNumber": null
    }
  ],
  excludedSlots:   [
    {
      "id": "tvmaze-search",
      "trueChainFile": null,
      "wiredInOverview": false,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": true,
      "pending": false,
      "doorNumber": 96,
      "note": "canonical tvmaze-shows-search-true-chain.ts"
    },
    {
      "id": "crossref-works",
      "trueChainFile": null,
      "wiredInOverview": false,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": true,
      "pending": false,
      "doorNumber": 138,
      "note": "canonical crossref-true-chain.ts"
    },
    {
      "id": "europepmc-search",
      "trueChainFile": null,
      "wiredInOverview": false,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": true,
      "pending": false,
      "doorNumber": 139,
      "note": "canonical europepmc-true-chain.ts"
    },
    {
      "id": "usgs-earthquakes",
      "trueChainFile": null,
      "wiredInOverview": false,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": true,
      "pending": false,
      "doorNumber": 143,
      "note": "canonical usgs-true-chain.ts"
    },
    {
      "id": "worldbank-countries",
      "trueChainFile": null,
      "wiredInOverview": false,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": true,
      "pending": false,
      "doorNumber": 145,
      "note": "canonical worldbank-true-chain.ts"
    },
    {
      "id": "jma-tokyo-forecast",
      "trueChainFile": null,
      "wiredInOverview": false,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": true,
      "pending": false,
      "doorNumber": 172,
      "note": "canonical jma-forecast-true-chain.ts"
    },
    {
      "id": "stackexchange-sites",
      "trueChainFile": null,
      "wiredInOverview": false,
      "inOverviewViaSendJudgeOnly": false,
      "duplicate": false,
      "pending": true,
      "doorNumber": 190,
      "note": "true-read throttled pending, no true-chain yet"
    }
  ],
  totals: {
    trueChainFiles: 208,
    wiredInOverview: 208,
    unwiredTrueChain: 0,
    inOverviewViaSendJudgeOnly: 0,
    overviewDoorList: 208,
    duplicateExcluded: 6,
    pendingExcluded: 1,
    delivered: 0,
    chainClosed: 0,
  },
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
};
