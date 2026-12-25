// 意义引擎真接线扩接第十五批准备 · 批次名单登记 (掌舵人2026-12-25 14:38令开始真接线、
// 14:40全权授权 · liudi-real-s6w8-1225)
// 快照口径:实盘 *true-chain.ts 208 件,doors-overview.ts 已 import 真接线 82 件,
// 未接 126 件;本批取未接集字母序第131-136门登记 pending(已剔除第二至十四批各10门
// 与 bls-labor/cdc-mortality/federalregister/loc/pubchem 等已在总览走 send-judge
// 路径的门,不重复扩接),避重复门 96/138/139/143/145/172 与 190 pending
// (此 7 件无 true-chain 文件,不入批)。
// 诚实标注:字母序尾部实查尚余 21 门,本批只登记下 6 门,其后 15 门待后续批次,
// 不冒充未接集已全部分批完毕。
// 本文件只登记批次名单与状态,不改 doors-overview.ts 本体(防与扩接施工冲突),
// pending≠已接线,不冒充扩接完成。
// delivered=false accepted=false price=null chainClosed=false:未经 gw 真发出、未验收、未闭环。

export interface WiringBatch15Door {
  id: string;
  trueChainFile: string;
  status: 'pending';
}

export interface DoorsWiringBatch15Plan {
  kind: 'meaning-engine-doors-wiring-batch15-plan';
  snapshotAt: string;
  batch: 15;
  status: 'pending';
  doors: WiringBatch15Door[];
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

export const DOORS_WIRING_BATCH15_PLAN: DoorsWiringBatch15Plan = {
  kind: 'meaning-engine-doors-wiring-batch15-plan',
  snapshotAt: '2026-12-25T14:58:37+08:00',
  batch: 15,
  status: 'pending',
  doors: [
    { id: 'socrata-catalog', trueChainFile: 'socrata-catalog-true-chain.ts', status: 'pending' },
    { id: 'spaceflight-articles', trueChainFile: 'spaceflight-articles-true-chain.ts', status: 'pending' },
    { id: 'ssb-subjects', trueChainFile: 'ssb-subjects-true-chain.ts', status: 'pending' },
    { id: 'sunrisesunset-solar', trueChainFile: 'sunrisesunset-solar-true-chain.ts', status: 'pending' },
    { id: 'swapi-starships', trueChainFile: 'swapi-starships-true-chain.ts', status: 'pending' },
    { id: 'swpc-alerts', trueChainFile: 'swpc-alerts-true-chain.ts', status: 'pending' },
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
    batchDoors: 6,
    delivered: 0,
    chainClosed: 0,
  },
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
};
