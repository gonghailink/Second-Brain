// 意义引擎真接线扩接第六批准备 · 批次名单登记 (掌舵人2026-12-25 14:38令开始真接线、
// 14:40全权授权 · liudi-real-s4w4-1225)
// 快照口径:实盘 *true-chain.ts 208 件,doors-overview.ts 已 import 真接线 62 件
// (含扩接第一批与第二批10门已真接进总览),未接 146 件;本批取未接集字母序
// 第41-50门登记 pending(已剔除第二/三/四/五批各10门与 bls-labor/cdc-mortality 等
// 已在总览走 send-judge 路径的门,注册表 inOverviewViaSendJudgeOnly,不重复扩接),
// 避重复门 96/138/139/143/145/172 与 190 pending(此 7 件无 true-chain 文件,不入批)。
// 本文件只登记批次名单与状态,不改 doors-overview.ts 本体(防与扩接施工冲突),
// pending≠已接线,不冒充扩接完成。
// delivered=false accepted=false price=null chainClosed=false:未经 gw 真发出、未验收、未闭环。

export interface WiringBatch6Door {
  id: string;
  trueChainFile: string;
  status: 'pending';
}

export interface DoorsWiringBatch6Plan {
  kind: 'meaning-engine-doors-wiring-batch6-plan';
  snapshotAt: string;
  batch: 6;
  status: 'pending';
  doors: WiringBatch6Door[];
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

export const DOORS_WIRING_BATCH6_PLAN: DoorsWiringBatch6Plan = {
  kind: 'meaning-engine-doors-wiring-batch6-plan',
  snapshotAt: '2026-12-25T14:44:36+08:00',
  batch: 6,
  status: 'pending',
  doors: [
    { id: 'ecfr-titles', trueChainFile: 'ecfr-titles-true-chain.ts', status: 'pending' },
    { id: 'emojihub', trueChainFile: 'emojihub-true-chain.ts', status: 'pending' },
    { id: 'endoflife-python', trueChainFile: 'endoflife-python-true-chain.ts', status: 'pending' },
    { id: 'ensembl-species', trueChainFile: 'ensembl-species-true-chain.ts', status: 'pending' },
    { id: 'eol-search', trueChainFile: 'eol-search-true-chain.ts', status: 'pending' },
    { id: 'eonet-events', trueChainFile: 'eonet-events-true-chain.ts', status: 'pending' },
    { id: 'exchangerate-rates', trueChainFile: 'exchangerate-rates-true-chain.ts', status: 'pending' },
    { id: 'exoplanet-archive-ps', trueChainFile: 'exoplanet-archive-ps-true-chain.ts', status: 'pending' },
    { id: 'fbi-wanted', trueChainFile: 'fbi-wanted-true-chain.ts', status: 'pending' },
    { id: 'fdic-institutions', trueChainFile: 'fdic-institutions-true-chain.ts', status: 'pending' },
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
    wiredInOverview: 62,
    unwiredTrueChain: 146,
    batchDoors: 10,
    delivered: 0,
    chainClosed: 0,
  },
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
};
