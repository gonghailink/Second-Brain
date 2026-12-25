// 意义引擎真接线扩接第二批准备 · 批次名单登记 (掌舵人2026-12-25 14:38令开始真接线、
// 14:40全权授权 · liudi-real-s6w1-1225)
// 快照口径:实盘 *true-chain.ts 208 件,doors-overview.ts 已 import 真接线 52 件
// (含 S1 扩接第一批约10门),未接 156 件;本批取未接集字母序下 10 门登记 pending,
// 避 S1 第一批在制/已接门,避重复门 96/138/139/143/145/172 与 190 pending
// (此 7 件无 true-chain 文件,不入批),避 bls-labor/cdc-mortality 等已在总览
// 走 send-judge 路径的门(注册表 inOverviewViaSendJudgeOnly,不重复扩接)。
// 本文件只登记批次名单与状态,不改 doors-overview.ts 本体(防与扩接施工冲突),
// pending≠已接线,不冒充扩接完成。
// delivered=false accepted=false price=null chainClosed=false:未经 gw 真发出、未验收、未闭环。

export interface WiringBatch2Door {
  id: string;
  trueChainFile: string;
  status: 'pending';
}

export interface DoorsWiringBatch2Plan {
  kind: 'meaning-engine-doors-wiring-batch2-plan';
  snapshotAt: string;
  batch: 2;
  status: 'pending';
  doors: WiringBatch2Door[];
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

export const DOORS_WIRING_BATCH2_PLAN: DoorsWiringBatch2Plan = {
  kind: 'meaning-engine-doors-wiring-batch2-plan',
  snapshotAt: '2026-12-25T14:41:47+08:00',
  batch: 2,
  status: 'pending',
  doors: [
    { id: 'adviceslip-search', trueChainFile: 'adviceslip-search-true-chain.ts', status: 'pending' },
    { id: 'agify-name-age', trueChainFile: 'agify-name-age-true-chain.ts', status: 'pending' },
    { id: 'archlinux-packages', trueChainFile: 'archlinux-packages-true-chain.ts', status: 'pending' },
    { id: 'artic-artworks', trueChainFile: 'artic-artworks-true-chain.ts', status: 'pending' },
    { id: 'biorxiv-preprints', trueChainFile: 'biorxiv-preprints-true-chain.ts', status: 'pending' },
    { id: 'bitbucket-repositories', trueChainFile: 'bitbucket-repositories-true-chain.ts', status: 'pending' },
    { id: 'brightsky-sources', trueChainFile: 'brightsky-sources-true-chain.ts', status: 'pending' },
    { id: 'canada-open-data-packages', trueChainFile: 'canada-open-data-packages-true-chain.ts', status: 'pending' },
    { id: 'catalogue-of-life-datasets', trueChainFile: 'catalogue-of-life-datasets-true-chain.ts', status: 'pending' },
    { id: 'catfact-breeds', trueChainFile: 'catfact-breeds-true-chain.ts', status: 'pending' },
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
    wiredInOverview: 52,
    unwiredTrueChain: 156,
    batchDoors: 10,
    delivered: 0,
    chainClosed: 0,
  },
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
};
