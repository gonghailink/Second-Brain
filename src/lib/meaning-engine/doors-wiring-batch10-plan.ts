// 意义引擎真接线扩接第十批准备 · 批次名单登记 (掌舵人2026-12-25 14:38令开始真接线、
// 14:40全权授权 · liudi-real-s4w6-1225)
// 快照口径:实盘 *true-chain.ts 208 件,doors-overview.ts 已 import 真接线 72 件
// (含扩接第一至三批已真接进总览),未接 136 件;本批取未接集字母序
// 第81-90门登记 pending(已剔除第二至九批各10门与 bls-labor/cdc-mortality/
// federalregister/loc/pubchem 等已在总览走 send-judge 路径的门,不重复扩接),
// 避重复门 96/138/139/143/145/172 与 190 pending(此 7 件无 true-chain 文件,不入批)。
// 本文件只登记批次名单与状态,不改 doors-overview.ts 本体(防与扩接施工冲突),
// pending≠已接线,不冒充扩接完成。
// delivered=false accepted=false price=null chainClosed=false:未经 gw 真发出、未验收、未闭环。

export interface WiringBatch10Door {
  id: string;
  trueChainFile: string;
  status: 'pending';
}

export interface DoorsWiringBatch10Plan {
  kind: 'meaning-engine-doors-wiring-batch10-plan';
  snapshotAt: string;
  batch: 10;
  status: 'pending';
  doors: WiringBatch10Door[];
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

export const DOORS_WIRING_BATCH10_PLAN: DoorsWiringBatch10Plan = {
  kind: 'meaning-engine-doors-wiring-batch10-plan',
  snapshotAt: '2026-12-25T14:53:33+08:00',
  batch: 10,
  status: 'pending',
  doors: [
    { id: 'lichess-leaderboard', trueChainFile: 'lichess-leaderboard-true-chain.ts', status: 'pending' },
    { id: 'mangadex-manga', trueChainFile: 'mangadex-manga-true-chain.ts', status: 'pending' },
    { id: 'maven-search', trueChainFile: 'maven-search-true-chain.ts', status: 'pending' },
    { id: 'mempool-mining-pools', trueChainFile: 'mempool-mining-pools-true-chain.ts', status: 'pending' },
    { id: 'mesh-descriptor', trueChainFile: 'mesh-descriptor-true-chain.ts', status: 'pending' },
    { id: 'met-departments', trueChainFile: 'met-departments-true-chain.ts', status: 'pending' },
    { id: 'metacpan-releases', trueChainFile: 'metacpan-releases-true-chain.ts', status: 'pending' },
    { id: 'metmuseum-collection-search', trueChainFile: 'metmuseum-collection-search-true-chain.ts', status: 'pending' },
    { id: 'mozilla-addons-search', trueChainFile: 'mozilla-addons-search-true-chain.ts', status: 'pending' },
    { id: 'musicbrainz-artists', trueChainFile: 'musicbrainz-artists-true-chain.ts', status: 'pending' },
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
