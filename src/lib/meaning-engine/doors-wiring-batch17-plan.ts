// 意义引擎真接线余门批次准备 · 第十七批(余门9门)名单登记 (掌舵人2026-12-25 14:38令
// 开始真接线、14:40全权授权 · liudi-real-s2w8-1225)
// 快照口径:实盘 *true-chain.ts 208 件,doors-overview.ts 已 import 真接线 92 件,
// 未接 116 件;第二至十六批 plan 共登记 147 门(第二至十四批各10门、第十五批6门、
// 第十六批11门),未接集剔除已入批门后余 9 门未入批,本批全登记 pending:
// 其中 bls-labor/cdc-mortality/federalregister/loc/pubchem 5 门已在总览走
// send-judge 路径但其 true-chain 尚未 import 进总览,真链扩接仍待本批;
// thecocktaildb-search/themealdb-search/tvmaze-shows-search/ucsc-genomes 4 门
// 为第十五批字母序尾部未登门(第十六批曾内联剔除误以为第十五批已登,实盘第十五批
// 只登6门),本批补登。避重复门 96/138/139/143/145/172 与 190 pending
// (此 7 件无 true-chain 文件,不入批)。
// 本文件只登记批次名单与状态,不改 doors-overview.ts 本体(防与扩接施工冲突),
// pending≠已接线,不冒充扩接完成。
// delivered=false accepted=false price=null chainClosed=false:未经 gw 真发出、未验收、未闭环。

export interface WiringBatch17Door {
  id: string;
  trueChainFile: string;
  status: 'pending';
  note: 'send-judge-only-in-overview' | 'batch15-tail-unregistered';
}

export interface DoorsWiringBatch17Plan {
  kind: 'meaning-engine-doors-wiring-batch17-plan';
  snapshotAt: string;
  batch: 17;
  status: 'pending';
  doors: WiringBatch17Door[];
  excludedSlots: { doorNumber: number; kind: 'duplicate' | 'pending' }[];
  totals: {
    trueChainFiles: number;
    wiredInOverview: number;
    unwiredTrueChain: number;
    priorBatchDoors: number;
    batchDoors: number;
    delivered: 0;
    chainClosed: 0;
  };
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const DOORS_WIRING_BATCH17_PLAN: DoorsWiringBatch17Plan = {
  kind: 'meaning-engine-doors-wiring-batch17-plan',
  snapshotAt: '2026-12-25T15:03:00+08:00',
  batch: 17,
  status: 'pending',
  doors: [
    { id: 'bls-labor', trueChainFile: 'bls-labor-true-chain.ts', status: 'pending', note: 'send-judge-only-in-overview' },
    { id: 'cdc-mortality', trueChainFile: 'cdc-mortality-true-chain.ts', status: 'pending', note: 'send-judge-only-in-overview' },
    { id: 'federalregister', trueChainFile: 'federalregister-true-chain.ts', status: 'pending', note: 'send-judge-only-in-overview' },
    { id: 'loc', trueChainFile: 'loc-true-chain.ts', status: 'pending', note: 'send-judge-only-in-overview' },
    { id: 'pubchem', trueChainFile: 'pubchem-true-chain.ts', status: 'pending', note: 'send-judge-only-in-overview' },
    { id: 'thecocktaildb-search', trueChainFile: 'thecocktaildb-search-true-chain.ts', status: 'pending', note: 'batch15-tail-unregistered' },
    { id: 'themealdb-search', trueChainFile: 'themealdb-search-true-chain.ts', status: 'pending', note: 'batch15-tail-unregistered' },
    { id: 'tvmaze-shows-search', trueChainFile: 'tvmaze-shows-search-true-chain.ts', status: 'pending', note: 'batch15-tail-unregistered' },
    { id: 'ucsc-genomes', trueChainFile: 'ucsc-genomes-true-chain.ts', status: 'pending', note: 'batch15-tail-unregistered' },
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
    wiredInOverview: 92,
    unwiredTrueChain: 116,
    priorBatchDoors: 147,
    batchDoors: 9,
    delivered: 0,
    chainClosed: 0,
  },
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
};
