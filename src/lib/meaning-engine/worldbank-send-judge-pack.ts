// 意义引擎第四门 WorldBank 目录卡→gw/阿拉丁送判包 + 八维初判（CMD252 真链）
// 只打包待送载荷:route=gw_bus、key=gw_assigned、不直连、不冒充已送达。
// sendJudge 状态机只许 pending→ready;ready≠已送达,delivered 恒 false。
// 八维初判只照目录卡证据,缺维标待补不垫数;任一 pending→总判定 pending,任一 fail→fail。
import {
  validateWorldBankCatalogCard,
  type WorldBankCatalogCard,
  type WorldBankEntry,
} from './worldbank-catalog-card';

export type WorldBankSendJudgeState = 'pending' | 'ready';
export type WorldBankDimState = 'pass' | 'pending' | 'fail';
export interface WorldBankBaweiDim { dim: string; state: WorldBankDimState; evidence: string; missing: string | null; }
export interface WorldBankBaweiInitialVerdict {
  source: 'worldbank'; cmd: 'CMD20261225252'; catalogSha256: string;
  dims: WorldBankBaweiDim[]; verdict: WorldBankDimState;
  pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
}
export interface WorldBankSendJudgePack {
  kind: 'worldbank-send-judge-pack';
  cmd: 'CMD20261225252';
  route: 'gw_bus';
  keyIssuer: 'gw_assigned';
  directConnection: false;
  delivered: false;
  sendJudge: 'ready';
  baweiVerdict: 'pending';
  trueReadback: 'pending';
  accepted: false;
  price: null;
  catalog: {
    source: 'worldbank'; door: 'official-open-api'; endpoint: string; query: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; sampleCount: number; entryIds: string[];
  };
  entries: WorldBankEntry[];
  baweiInitial: WorldBankBaweiInitialVerdict;
}

export function transitionWorldBankSendJudge(
  from: WorldBankSendJudgeState,
  to: WorldBankSendJudgeState,
): WorldBankSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`worldbank sendJudge transition not allowed: ${from}->${to}`);
}

const isIso = (s: unknown): s is string => typeof s === 'string' && !Number.isNaN(Date.parse(s));

/** 八维初判:只用目录卡已登记证据;机构归属/许可/真读无补维证据,恒 pending 不垫数。 */
export function judgeWorldBankBaweiInitial(card: WorldBankCatalogCard): WorldBankBaweiInitialVerdict {
  validateWorldBankCatalogCard(card);
  const entries = card.entries;
  const dims: WorldBankBaweiDim[] = [
    {
      dim: '来源',
      state: card.source === 'worldbank' && card.httpStatus === 200
        && /^[0-9a-f]{64}$/.test(card.sha256) && card.bytes > 0 ? 'pass' : 'fail',
      evidence: `source=${card.source} http=${card.httpStatus} bytes=${card.bytes} sha256=${card.sha256}`,
      missing: null,
    },
    {
      dim: '时间',
      state: isIso(card.fetchedAt) ? 'pass' : 'fail',
      evidence: `fetchedAt=${card.fetchedAt}(国家/地区目录无逐条发布年,时间维只判抓取时刻)`,
      missing: '逐条数据 vintage/更新时刻未登记(目录层无此字段,待指标层补)',
    },
    {
      dim: '机构归属',
      state: 'pending',
      evidence: '目录卡 entries 只登记国家/地区与 region/incomeLevel,无逐条数据生产机构字段',
      missing: '待补:逐条机构归属(须回 World Bank 官方元数据核,不得猜)',
    },
    {
      dim: '可复现',
      state: card.endpoint === 'https://api.worldbank.org/v2/country/all'
        && card.query === 'format=json&per_page=3'
        && /^[0-9a-f]{64}$/.test(card.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${card.endpoint} query=${card.query} sha256=${card.sha256}`,
      missing: null,
    },
    {
      dim: '许可',
      state: 'pending',
      evidence: '目录卡无 licence 字段,不冒充商用可(World Bank 开放数据条款未逐项核)',
      missing: '待补:World Bank 数据许可/再分发口径核查(涉付费停报掌舵人)',
    },
    {
      dim: 'WorldBank官方',
      state: card.door === 'official-open-api' && entries.length > 0
        && entries.every(e => e.url === `https://api.worldbank.org/v2/country/${e.id}?format=json`) ? 'pass' : 'fail',
      evidence: `door=${card.door} urls=${entries.map(e => e.url).join(',')}`,
      missing: null,
    },
    {
      dim: '与查询相关',
      state: card.query === 'format=json&per_page=3'
        && card.sampleCount === entries.length && entries.length === 3
        && card.totalResults === 296
        && entries.every(e => /^[A-Z]{3}$/.test(e.id) && e.name && e.region) ? 'pass' : 'fail',
      evidence: `query=${card.query} totalResults=${card.totalResults} sampleCount=${card.sampleCount} ids=${entries.map(e => e.id).join(',')}`,
      missing: null,
    },
    {
      dim: '真读',
      state: 'pending',
      evidence: '目录卡 trueReadback=pending;尚未经 gw/阿拉丁送判回读原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)',
    },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const verdict: WorldBankDimState = failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass';
  return {
    source: 'worldbank', cmd: 'CMD20261225252', catalogSha256: card.sha256,
    dims, verdict, pendingDims, failedDims,
    sendJudge: 'pending', trueReadback: 'pending',
    accepted: false, price: null,
  };
}

export function buildWorldBankSendJudgePack(
  card: unknown,
  opts?: { expectedSha256?: string },
): WorldBankSendJudgePack {
  if (!card || typeof card !== 'object' || Array.isArray(card)) {
    throw new Error('worldbank catalog card not object');
  }
  const c = card as WorldBankCatalogCard;
  validateWorldBankCatalogCard(c);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('worldbank catalog sha256 mismatch');
  }
  const baweiInitial = judgeWorldBankBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`worldbank bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return {
    kind: 'worldbank-send-judge-pack', cmd: 'CMD20261225252',
    route: 'gw_bus', keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionWorldBankSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: {
      source: 'worldbank', door: 'official-open-api',
      endpoint: c.endpoint, query: c.query,
      fetchedAt: c.fetchedAt, httpStatus: 200,
      bytes: c.bytes, sha256: c.sha256, totalResults: c.totalResults,
      sampleCount: c.sampleCount, entryIds: c.entries.map(e => e.id),
    },
    entries: c.entries.map(e => ({ ...e })),
    baweiInitial,
  };
}
export type { WorldBankCatalogCard };
