// 意义引擎真接线扩接第十四批准备 · 批次名单登记 (掌舵人2026-12-25 14:38令开始真接线、
// 14:40全权授权 · liudi-real-s4w8-1225)
// 快照口径:实盘 *true-chain.ts 208 件,doors-overview.ts 已 import 真接线 72 件,
// 未接 136 件;本批取未接集字母序第121-130门登记 pending(已剔除第二至十三批各10门
// 与 bls-labor/cdc-mortality/federalregister/loc/pubchem 等已在总览走 send-judge
// 路径的门,不重复扩接;第十三批 plan 文件并行在制未落盘,其第111-120门名单
// opentdb-counts/opentopodata-srtm90m-elevation/optimade-structures/osrm-route-driving/
// packagist-search/paleobiodb-occurrences/peeringdb-networks/picsum/plos-search/
// poetrydb-authors 按同一字母序口径内联剔除),避重复门 96/138/139/143/145/172
// 与 190 pending(此 7 件无 true-chain 文件,不入批)。
// 本文件只登记批次名单与状态,不改 doors-overview.ts 本体(防与扩接施工冲突),
// pending≠已接线,不冒充扩接完成。
// delivered=false accepted=false price=null chainClosed=false:未经 gw 真发出、未验收、未闭环。

export interface WiringBatch14Door {
  id: string;
  trueChainFile: string;
  status: 'pending';
}

export interface DoorsWiringBatch14Plan {
  kind: 'meaning-engine-doors-wiring-batch14-plan';
  snapshotAt: string;
  batch: 14;
  status: 'pending';
  doors: WiringBatch14Door[];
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

export const DOORS_WIRING_BATCH14_PLAN: DoorsWiringBatch14Plan = {
  kind: 'meaning-engine-doors-wiring-batch14-plan',
  snapshotAt: '2026-12-25T14:56:41+08:00',
  batch: 14,
  status: 'pending',
  doors: [
    { id: 'pokeapi-pokemon', trueChainFile: 'pokeapi-pokemon-true-chain.ts', status: 'pending' },
    { id: 'postcodes-uk', trueChainFile: 'postcodes-uk-true-chain.ts', status: 'pending' },
    { id: 'pubmed-esearch', trueChainFile: 'pubmed-esearch-true-chain.ts', status: 'pending' },
    { id: 'pypi-package', trueChainFile: 'pypi-package-true-chain.ts', status: 'pending' },
    { id: 'rcsb-pdb-entries', trueChainFile: 'rcsb-pdb-entries-true-chain.ts', status: 'pending' },
    { id: 'reactome-search', trueChainFile: 'reactome-search-true-chain.ts', status: 'pending' },
    { id: 'rickandmorty-characters', trueChainFile: 'rickandmorty-characters-true-chain.ts', status: 'pending' },
    { id: 'rubygems-search', trueChainFile: 'rubygems-search-true-chain.ts', status: 'pending' },
    { id: 'sampleapis-coffee', trueChainFile: 'sampleapis-coffee-true-chain.ts', status: 'pending' },
    { id: 'scryfall-cards-search', trueChainFile: 'scryfall-cards-search-true-chain.ts', status: 'pending' },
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
    wiredInOverview: 72,
    unwiredTrueChain: 136,
    batchDoors: 10,
    delivered: 0,
    chainClosed: 0,
  },
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
};
