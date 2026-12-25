// 意义引擎真接线扩接第十二批准备 · 批次名单登记 (掌舵人2026-12-25 14:38令开始真接线、
// 14:40全权授权 · liudi-real-s4w7-1225)
// 快照口径:实盘 *true-chain.ts 208 件,doors-overview.ts 已 import 真接线 72 件,
// 未接 136 件;本批取未接集字母序第101-110门登记 pending(已剔除第二至十一批各10门
// 与 bls-labor/cdc-mortality/federalregister/loc/pubchem 等已在总览走 send-judge
// 路径的门,不重复扩接),避重复门 96/138/139/143/145/172 与 190 pending
// (此 7 件无 true-chain 文件,不入批)。
// 本文件只登记批次名单与状态,不改 doors-overview.ts 本体(防与扩接施工冲突),
// pending≠已接线,不冒充扩接完成。
// delivered=false accepted=false price=null chainClosed=false:未经 gw 真发出、未验收、未闭环。

export interface WiringBatch12Door {
  id: string;
  trueChainFile: string;
  status: 'pending';
}

export interface DoorsWiringBatch12Plan {
  kind: 'meaning-engine-doors-wiring-batch12-plan';
  snapshotAt: string;
  batch: 12;
  status: 'pending';
  doors: WiringBatch12Door[];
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

export const DOORS_WIRING_BATCH12_PLAN: DoorsWiringBatch12Plan = {
  kind: 'meaning-engine-doors-wiring-batch12-plan',
  snapshotAt: '2026-12-25T14:54:42+08:00',
  batch: 12,
  status: 'pending',
  doors: [
    { id: 'nyfed-ref-rates', trueChainFile: 'nyfed-ref-rates-true-chain.ts', status: 'pending' },
    { id: 'obis-occurrence', trueChainFile: 'obis-occurrence-true-chain.ts', status: 'pending' },
    { id: 'ons-datasets', trueChainFile: 'ons-datasets-true-chain.ts', status: 'pending' },
    { id: 'openaire-publications', trueChainFile: 'openaire-publications-true-chain.ts', status: 'pending' },
    { id: 'openalex-works', trueChainFile: 'openalex-works-true-chain.ts', status: 'pending' },
    { id: 'opendota-heroes', trueChainFile: 'opendota-heroes-true-chain.ts', status: 'pending' },
    { id: 'openligadb-leagues', trueChainFile: 'openligadb-leagues-true-chain.ts', status: 'pending' },
    { id: 'openmeteo-geocoding', trueChainFile: 'openmeteo-geocoding-true-chain.ts', status: 'pending' },
    { id: 'opensensemap-boxes', trueChainFile: 'opensensemap-boxes-true-chain.ts', status: 'pending' },
    { id: 'opensky-states', trueChainFile: 'opensky-states-true-chain.ts', status: 'pending' },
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
