// 意义引擎真接线余门批次准备 · 第十六批(余门)名单登记 (掌舵人2026-12-25 14:38令
// 开始真接线、14:40全权授权 · liudi-real-s4w10-1225)
// 快照口径:实盘 *true-chain.ts 208 件,doors-overview.ts 已 import 真接线 82 件,
// 未接 126 件;本批登记未接集剩余全部未入批门共 11 门(已剔除第二至十四批各10门
// 与 bls-labor/cdc-mortality/federalregister/loc/pubchem 等已在总览走 send-judge
// 路径的门;第十五批 plan 并行在制未落盘,其字母序下10门 socrata-catalog/
// spaceflight-articles/ssb-subjects/sunrisesunset-solar/swapi-starships/swpc-alerts/
// thecocktaildb-search/themealdb-search/tvmaze-shows-search/ucsc-genomes 按同一
// 字母序口径内联剔除),避重复门 96/138/139/143/145/172 与 190 pending
// (此 7 件无 true-chain 文件,不入批)。本批为余门收尾批,11 门全登记 pending。
// 本文件只登记批次名单与状态,不改 doors-overview.ts 本体(防与扩接施工冲突),
// pending≠已接线,不冒充扩接完成。
// delivered=false accepted=false price=null chainClosed=false:未经 gw 真发出、未验收、未闭环。

export interface WiringBatch16Door {
  id: string;
  trueChainFile: string;
  status: 'pending';
}

export interface DoorsWiringBatch16Plan {
  kind: 'meaning-engine-doors-wiring-batch16-plan';
  snapshotAt: string;
  batch: 16;
  status: 'pending';
  doors: WiringBatch16Door[];
  excludedSlots: { doorNumber: number; kind: 'duplicate' | 'pending' }[];
  totals: {
    trueChainFiles: number;
    wiredInOverview: number;
    unwiredTrueChain: number;
    batchDoors: number;
    delivered: 0;
    chainClosed: 0;
  };
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const DOORS_WIRING_BATCH16_PLAN: DoorsWiringBatch16Plan = {
  kind: 'meaning-engine-doors-wiring-batch16-plan',
  snapshotAt: '2026-12-25T15:00:35+08:00',
  batch: 16,
  status: 'pending',
  doors: [
    { id: 'un-comtrade-preview', trueChainFile: 'un-comtrade-preview-true-chain.ts', status: 'pending' },
    { id: 'un-sdg-goals', trueChainFile: 'un-sdg-goals-true-chain.ts', status: 'pending' },
    { id: 'unhcr-population', trueChainFile: 'unhcr-population-true-chain.ts', status: 'pending' },
    { id: 'usgs-water-streamflow', trueChainFile: 'usgs-water-streamflow-true-chain.ts', status: 'pending' },
    { id: 'vam-objects', trueChainFile: 'vam-objects-true-chain.ts', status: 'pending' },
    { id: 'wikipedia-search', trueChainFile: 'wikipedia-search-true-chain.ts', status: 'pending' },
    { id: 'wordpress-plugins', trueChainFile: 'wordpress-plugins-true-chain.ts', status: 'pending' },
    { id: 'worms-aphia-records', trueChainFile: 'worms-aphia-records-true-chain.ts', status: 'pending' },
    { id: 'ygoprodeck-cards', trueChainFile: 'ygoprodeck-cards-true-chain.ts', status: 'pending' },
    { id: 'zenodo-records', trueChainFile: 'zenodo-records-true-chain.ts', status: 'pending' },
    { id: 'zippopotam-postal', trueChainFile: 'zippopotam-postal-true-chain.ts', status: 'pending' },
  ],
  excludedSlots: [
    { doorNumber: 96, kind: 'duplicate' },
    { doorNumber: 138, kind: 'duplicate' },
    { doorNumber: 139, kind: 'duplicate' },
    { doorNumber: 143, kind: 'duplicate' },
    { doorNumber: 145, kind: 'duplicate' },
    { doorNumber: 172, kind: 'duplicate' },
    { doorNumber: 190, kind: 'pending' },
  ],
  totals: {
    trueChainFiles: 208,
    wiredInOverview: 82,
    unwiredTrueChain: 126,
    batchDoors: 11,
    delivered: 0,
    chainClosed: 0,
  },
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
};
