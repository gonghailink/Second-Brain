// 意义引擎真接线总览扩接批次表 · 准备片 (掌舵人2026-12-25 14:38令开始真接线 · liudi-real-s4w1-1225)
// 快照口径:实盘 src/lib/meaning-engine/*true-chain.ts 共 208 件(含并行落盘215 optimade);
// doors-overview.ts 以 true-chain import 已真接线 52 件(wiredInOverview),
// 未接 156 件按 id 字母序(域名字母序;未接门在注册表 doorNumber 多为 null,无编号可排)
// 分 6 批(每批约30:30/30/30/30/30/6),状态全 pending——批次表只是扩接排期登记,
// 不改 doors-overview.ts 本体(避免与注册表片冲突),pending≠已接线,不冒充扩接完成。
// 重复门 96/138/139/143/145/172 与 190 pending 单列 excludedSlots 不入批:
// 此 7 件无 true-chain 文件(canonical 门照常在已接/批次内),故对账为
// 批次156+已接52=实盘true-chain208;批次+已接+单列7=215 编号位,不双计。
// delivered=false accepted=false price=null chainClosed=false:未经 gw 真发出、未验收、未闭环。
// 并行 churn:新 true-chain 落盘后须更新本表,test 以实盘目录对账,漂移即红。

export interface WiringBatchDoor { id: string; trueChainFile: string; status: 'pending'; }
export interface WiringBatch { batch: number; status: 'pending'; range: string; count: number; doors: WiringBatchDoor[]; }
export interface DoorsWiringBatches {
  kind: 'meaning-engine-doors-wiring-batches';
  snapshotAt: string;
  wiredInOverview: { id: string; trueChainFile: string; status: 'wired' }[];
  batches: WiringBatch[];
  excludedSlots: { doorNumber: number; id: string; kind: 'duplicate' | 'pending'; canonical: string | null }[];
  totals: { trueChainFiles: number; wiredInOverview: number; batchEntries: number; batchCount: number; excludedSlots: number; accountedSlots: number; delivered: 0; chainClosed: 0 };
  delivered: false; accepted: false; price: null; chainClosed: false;
}

export const DOORS_WIRING_BATCHES: DoorsWiringBatches = {
  "kind": "meaning-engine-doors-wiring-batches",
  "snapshotAt": "2026-12-25T14:41:00+08:00",
  "wiredInOverview": [
    {
      "id": "arxiv",
      "trueChainFile": "arxiv-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "awc-metar",
      "trueChainFile": "awc-metar-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "carbon-intensity",
      "trueChainFile": "carbon-intensity-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "chembl-molecule",
      "trueChainFile": "chembl-molecule-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "cleveland-art",
      "trueChainFile": "cleveland-art-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "clinicaltrials",
      "trueChainFile": "clinicaltrials-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "coingecko-price",
      "trueChainFile": "coingecko-price-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "crates-io",
      "trueChainFile": "crates-io-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "crossref",
      "trueChainFile": "crossref-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "datacite-dois",
      "trueChainFile": "datacite-dois-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "doaj-articles",
      "trueChainFile": "doaj-articles-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "ea-floods",
      "trueChainFile": "ea-floods-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "epa-tri",
      "trueChainFile": "epa-tri-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "europepmc",
      "trueChainFile": "europepmc-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "eurostat",
      "trueChainFile": "eurostat-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "fema",
      "trueChainFile": "fema-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "fsa-ratings",
      "trueChainFile": "fsa-ratings-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "gbif",
      "trueChainFile": "gbif-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "github-repos",
      "trueChainFile": "github-repos-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "gleif-lei-records",
      "trueChainFile": "gleif-lei-records-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "govuk-bank-holidays",
      "trueChainFile": "govuk-bank-holidays-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "hdx-datasets",
      "trueChainFile": "hdx-datasets-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "inaturalist-observations",
      "trueChainFile": "inaturalist-observations-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "internet-archive",
      "trueChainFile": "internet-archive-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "itunes-search",
      "trueChainFile": "itunes-search-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "metno-locationforecast",
      "trueChainFile": "metno-locationforecast-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "mlb-teams",
      "trueChainFile": "mlb-teams-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "nasa-images",
      "trueChainFile": "nasa-images-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "nhtsa-vpic",
      "trueChainFile": "nhtsa-vpic-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "noaa-tides",
      "trueChainFile": "noaa-tides-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "nominatim",
      "trueChainFile": "nominatim-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "npm-registry",
      "trueChainFile": "npm-registry-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "nvd-cve",
      "trueChainFile": "nvd-cve-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "nws-alerts",
      "trueChainFile": "nws-alerts-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "open-food-facts",
      "trueChainFile": "open-food-facts-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "openfda",
      "trueChainFile": "openfda-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "openlibrary",
      "trueChainFile": "openlibrary-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "orcid-expanded-search",
      "trueChainFile": "orcid-expanded-search-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "ripestat-announced-prefixes",
      "trueChainFile": "ripestat-announced-prefixes-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "ror-organizations",
      "trueChainFile": "ror-organizations-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "sec-edgar",
      "trueChainFile": "sec-edgar-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "tfl-tube",
      "trueChainFile": "tfl-tube-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "treasury",
      "trueChainFile": "treasury-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "uk-parliament-members",
      "trueChainFile": "uk-parliament-members-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "uk-police",
      "trueChainFile": "uk-police-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "uniprot",
      "trueChainFile": "uniprot-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "usaspending",
      "trueChainFile": "usaspending-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "usgs",
      "trueChainFile": "usgs-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "who-gho",
      "trueChainFile": "who-gho-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "wikidata",
      "trueChainFile": "wikidata-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "wikimedia-pageviews",
      "trueChainFile": "wikimedia-pageviews-true-chain.ts",
      "status": "wired"
    },
    {
      "id": "worldbank",
      "trueChainFile": "worldbank-true-chain.ts",
      "status": "wired"
    }
  ],
  "batches": [
    {
      "batch": 1,
      "status": "pending",
      "range": "adviceslip-search..dbnomics-datasets",
      "count": 30,
      "doors": [
        {
          "id": "adviceslip-search",
          "trueChainFile": "adviceslip-search-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "agify-name-age",
          "trueChainFile": "agify-name-age-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "archlinux-packages",
          "trueChainFile": "archlinux-packages-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "artic-artworks",
          "trueChainFile": "artic-artworks-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "biorxiv-preprints",
          "trueChainFile": "biorxiv-preprints-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "bitbucket-repositories",
          "trueChainFile": "bitbucket-repositories-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "bls-labor",
          "trueChainFile": "bls-labor-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "brightsky-sources",
          "trueChainFile": "brightsky-sources-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "canada-open-data-packages",
          "trueChainFile": "canada-open-data-packages-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "catalogue-of-life-datasets",
          "trueChainFile": "catalogue-of-life-datasets-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "catfact-breeds",
          "trueChainFile": "catfact-breeds-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "cdc-mortality",
          "trueChainFile": "cdc-mortality-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "celestrak-stations",
          "trueChainFile": "celestrak-stations-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "cern-opendata-records",
          "trueChainFile": "cern-opendata-records-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "cfpb-complaints",
          "trueChainFile": "cfpb-complaints-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "chesscom-leaderboards",
          "trueChainFile": "chesscom-leaderboards-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "chucknorris-categories",
          "trueChainFile": "chucknorris-categories-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "cisa-kev",
          "trueChainFile": "cisa-kev-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "citybikes-networks",
          "trueChainFile": "citybikes-networks-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "clinicaltables-rxterms",
          "trueChainFile": "clinicaltables-rxterms-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "cms-provider-datasets",
          "trueChainFile": "cms-provider-datasets-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "codeforces-contests",
          "trueChainFile": "codeforces-contests-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "coinbase-currencies",
          "trueChainFile": "coinbase-currencies-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "coinpaprika-coins",
          "trueChainFile": "coinpaprika-coins-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "dailymed-spls",
          "trueChainFile": "dailymed-spls-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "datagouvfr-datasets",
          "trueChainFile": "datagouvfr-datasets-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "datagovsg-air-temperature",
          "trueChainFile": "datagovsg-air-temperature-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "datagovuk-packages",
          "trueChainFile": "datagovuk-packages-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "datamuse-words",
          "trueChainFile": "datamuse-words-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "dbnomics-datasets",
          "trueChainFile": "dbnomics-datasets-true-chain.ts",
          "status": "pending"
        }
      ]
    },
    {
      "batch": 2,
      "status": "pending",
      "range": "dbpedia-cities..ghibli-films",
      "count": 30,
      "doors": [
        {
          "id": "dbpedia-cities",
          "trueChainFile": "dbpedia-cities-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "deezer-search",
          "trueChainFile": "deezer-search-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "defillama-chains",
          "trueChainFile": "defillama-chains-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "devto-articles",
          "trueChainFile": "devto-articles-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "dictionaryapi-entries",
          "trueChainFile": "dictionaryapi-entries-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "digimon",
          "trueChainFile": "digimon-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "disney-characters",
          "trueChainFile": "disney-characters-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "docker-hub-repositories",
          "trueChainFile": "docker-hub-repositories-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "dogapi-breeds",
          "trueChainFile": "dogapi-breeds-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "ebi-ols-ontologies",
          "trueChainFile": "ebi-ols-ontologies-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "ecb-icp-hicp",
          "trueChainFile": "ecb-icp-hicp-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "eccc-climate-stations",
          "trueChainFile": "eccc-climate-stations-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "ecfr-titles",
          "trueChainFile": "ecfr-titles-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "emojihub",
          "trueChainFile": "emojihub-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "endoflife-python",
          "trueChainFile": "endoflife-python-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "ensembl-species",
          "trueChainFile": "ensembl-species-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "eol-search",
          "trueChainFile": "eol-search-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "eonet-events",
          "trueChainFile": "eonet-events-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "exchangerate-rates",
          "trueChainFile": "exchangerate-rates-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "exoplanet-archive-ps",
          "trueChainFile": "exoplanet-archive-ps-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "fbi-wanted",
          "trueChainFile": "fbi-wanted-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "fdic-institutions",
          "trueChainFile": "fdic-institutions-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "federalregister",
          "trueChainFile": "federalregister-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "first-epss",
          "trueChainFile": "first-epss-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "flathub-popular-apps",
          "trueChainFile": "flathub-popular-apps-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "frankfurter-currencies",
          "trueChainFile": "frankfurter-currencies-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "fruityvice-fruits",
          "trueChainFile": "fruityvice-fruits-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "genderize-name-gender",
          "trueChainFile": "genderize-name-gender-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "geonet-quakes",
          "trueChainFile": "geonet-quakes-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "ghibli-films",
          "trueChainFile": "ghibli-films-true-chain.ts",
          "status": "pending"
        }
      ]
    },
    {
      "batch": 3,
      "status": "pending",
      "range": "gitlab-projects..met-departments",
      "count": 30,
      "doors": [
        {
          "id": "gitlab-projects",
          "trueChainFile": "gitlab-projects-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "google-dns-resolve",
          "trueChainFile": "google-dns-resolve-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "gutendex-books",
          "trueChainFile": "gutendex-books-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "gvp-volcanoes",
          "trueChainFile": "gvp-volcanoes-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "hal-search",
          "trueChainFile": "hal-search-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "hex-packages",
          "trueChainFile": "hex-packages-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "hgnc-symbol-search",
          "trueChainFile": "hgnc-symbol-search-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "hipolabs-universities",
          "trueChainFile": "hipolabs-universities-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "hko-rainfall",
          "trueChainFile": "hko-rainfall-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "hn-algolia-search",
          "trueChainFile": "hn-algolia-search-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "huggingface-models",
          "trueChainFile": "huggingface-models-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "ibge-estados",
          "trueChainFile": "ibge-estados-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "imf-indicators",
          "trueChainFile": "imf-indicators-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "inspire-literature",
          "trueChainFile": "inspire-literature-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "itis-common-name-search",
          "trueChainFile": "itis-common-name-search-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "jma-forecast",
          "trueChainFile": "jma-forecast-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "jokeapi",
          "trueChainFile": "jokeapi-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "jolpica-f1-drivers",
          "trueChainFile": "jolpica-f1-drivers-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "jpl-cad",
          "trueChainFile": "jpl-cad-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "kegg-pathway-hsa",
          "trueChainFile": "kegg-pathway-hsa-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "kraken-ticker",
          "trueChainFile": "kraken-ticker-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "languagetool-languages",
          "trueChainFile": "languagetool-languages-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "launchlibrary-upcoming",
          "trueChainFile": "launchlibrary-upcoming-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "lichess-leaderboard",
          "trueChainFile": "lichess-leaderboard-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "loc",
          "trueChainFile": "loc-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "mangadex-manga",
          "trueChainFile": "mangadex-manga-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "maven-search",
          "trueChainFile": "maven-search-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "mempool-mining-pools",
          "trueChainFile": "mempool-mining-pools-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "mesh-descriptor",
          "trueChainFile": "mesh-descriptor-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "met-departments",
          "trueChainFile": "met-departments-true-chain.ts",
          "status": "pending"
        }
      ]
    },
    {
      "batch": 4,
      "status": "pending",
      "range": "metacpan-releases..paleobiodb-occurrences",
      "count": 30,
      "doors": [
        {
          "id": "metacpan-releases",
          "trueChainFile": "metacpan-releases-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "metmuseum-collection-search",
          "trueChainFile": "metmuseum-collection-search-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "mozilla-addons-search",
          "trueChainFile": "mozilla-addons-search-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "musicbrainz-artists",
          "trueChainFile": "musicbrainz-artists-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "nager-holidays",
          "trueChainFile": "nager-holidays-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "nationalize-name",
          "trueChainFile": "nationalize-name-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "nbp-rates",
          "trueChainFile": "nbp-rates-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "ncbi-einfo",
          "trueChainFile": "ncbi-einfo-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "nhl-standings",
          "trueChainFile": "nhl-standings-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "nobel-prizes",
          "trueChainFile": "nobel-prizes-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "nodejs-dist",
          "trueChainFile": "nodejs-dist-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "nsf-awards",
          "trueChainFile": "nsf-awards-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "nuget-search",
          "trueChainFile": "nuget-search-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "nyc311-requests",
          "trueChainFile": "nyc311-requests-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "nyfed-ref-rates",
          "trueChainFile": "nyfed-ref-rates-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "obis-occurrence",
          "trueChainFile": "obis-occurrence-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "ons-datasets",
          "trueChainFile": "ons-datasets-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "openaire-publications",
          "trueChainFile": "openaire-publications-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "openalex-works",
          "trueChainFile": "openalex-works-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "opendota-heroes",
          "trueChainFile": "opendota-heroes-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "openligadb-leagues",
          "trueChainFile": "openligadb-leagues-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "openmeteo-geocoding",
          "trueChainFile": "openmeteo-geocoding-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "opensensemap-boxes",
          "trueChainFile": "opensensemap-boxes-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "opensky-states",
          "trueChainFile": "opensky-states-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "opentdb-counts",
          "trueChainFile": "opentdb-counts-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "opentopodata-srtm90m-elevation",
          "trueChainFile": "opentopodata-srtm90m-elevation-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "optimade-structures",
          "trueChainFile": "optimade-structures-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "osrm-route-driving",
          "trueChainFile": "osrm-route-driving-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "packagist-search",
          "trueChainFile": "packagist-search-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "paleobiodb-occurrences",
          "trueChainFile": "paleobiodb-occurrences-true-chain.ts",
          "status": "pending"
        }
      ]
    },
    {
      "batch": 5,
      "status": "pending",
      "range": "peeringdb-networks..vam-objects",
      "count": 30,
      "doors": [
        {
          "id": "peeringdb-networks",
          "trueChainFile": "peeringdb-networks-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "picsum",
          "trueChainFile": "picsum-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "plos-search",
          "trueChainFile": "plos-search-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "poetrydb-authors",
          "trueChainFile": "poetrydb-authors-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "pokeapi-pokemon",
          "trueChainFile": "pokeapi-pokemon-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "postcodes-uk",
          "trueChainFile": "postcodes-uk-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "pubchem",
          "trueChainFile": "pubchem-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "pubmed-esearch",
          "trueChainFile": "pubmed-esearch-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "pypi-package",
          "trueChainFile": "pypi-package-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "rcsb-pdb-entries",
          "trueChainFile": "rcsb-pdb-entries-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "reactome-search",
          "trueChainFile": "reactome-search-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "rickandmorty-characters",
          "trueChainFile": "rickandmorty-characters-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "rubygems-search",
          "trueChainFile": "rubygems-search-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "sampleapis-coffee",
          "trueChainFile": "sampleapis-coffee-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "scryfall-cards-search",
          "trueChainFile": "scryfall-cards-search-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "socrata-catalog",
          "trueChainFile": "socrata-catalog-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "spaceflight-articles",
          "trueChainFile": "spaceflight-articles-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "ssb-subjects",
          "trueChainFile": "ssb-subjects-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "sunrisesunset-solar",
          "trueChainFile": "sunrisesunset-solar-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "swapi-starships",
          "trueChainFile": "swapi-starships-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "swpc-alerts",
          "trueChainFile": "swpc-alerts-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "thecocktaildb-search",
          "trueChainFile": "thecocktaildb-search-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "themealdb-search",
          "trueChainFile": "themealdb-search-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "tvmaze-shows-search",
          "trueChainFile": "tvmaze-shows-search-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "ucsc-genomes",
          "trueChainFile": "ucsc-genomes-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "un-comtrade-preview",
          "trueChainFile": "un-comtrade-preview-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "un-sdg-goals",
          "trueChainFile": "un-sdg-goals-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "unhcr-population",
          "trueChainFile": "unhcr-population-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "usgs-water-streamflow",
          "trueChainFile": "usgs-water-streamflow-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "vam-objects",
          "trueChainFile": "vam-objects-true-chain.ts",
          "status": "pending"
        }
      ]
    },
    {
      "batch": 6,
      "status": "pending",
      "range": "wikipedia-search..zippopotam-postal",
      "count": 6,
      "doors": [
        {
          "id": "wikipedia-search",
          "trueChainFile": "wikipedia-search-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "wordpress-plugins",
          "trueChainFile": "wordpress-plugins-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "worms-aphia-records",
          "trueChainFile": "worms-aphia-records-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "ygoprodeck-cards",
          "trueChainFile": "ygoprodeck-cards-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "zenodo-records",
          "trueChainFile": "zenodo-records-true-chain.ts",
          "status": "pending"
        },
        {
          "id": "zippopotam-postal",
          "trueChainFile": "zippopotam-postal-true-chain.ts",
          "status": "pending"
        }
      ]
    }
  ],
  "excludedSlots": [
    {
      "doorNumber": 96,
      "id": "tvmaze-search",
      "kind": "duplicate",
      "canonical": "tvmaze-shows-search-true-chain.ts"
    },
    {
      "doorNumber": 138,
      "id": "crossref-works",
      "kind": "duplicate",
      "canonical": "crossref-true-chain.ts"
    },
    {
      "doorNumber": 139,
      "id": "europepmc-search",
      "kind": "duplicate",
      "canonical": "europepmc-true-chain.ts"
    },
    {
      "doorNumber": 143,
      "id": "usgs-earthquakes",
      "kind": "duplicate",
      "canonical": "usgs-true-chain.ts"
    },
    {
      "doorNumber": 145,
      "id": "worldbank-countries",
      "kind": "duplicate",
      "canonical": "worldbank-true-chain.ts"
    },
    {
      "doorNumber": 172,
      "id": "jma-tokyo-forecast",
      "kind": "duplicate",
      "canonical": "jma-forecast-true-chain.ts"
    },
    {
      "doorNumber": 190,
      "id": "stackexchange-sites",
      "kind": "pending",
      "canonical": null
    }
  ],
  "totals": {
    "trueChainFiles": 208,
    "wiredInOverview": 52,
    "batchEntries": 156,
    "batchCount": 6,
    "excludedSlots": 7,
    "accountedSlots": 215,
    "delivered": 0,
    "chainClosed": 0
  },
  "delivered": false,
  "accepted": false,
  "price": null,
  "chainClosed": false
};
