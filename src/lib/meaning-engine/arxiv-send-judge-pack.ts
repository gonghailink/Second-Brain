// 意义引擎 arXiv 目录卡→gw/阿拉丁送判包（CMD251 真链第二步）
// 只打包待送载荷:route=gw_bus、key=gw_assigned、不直连、不冒充已送达。
// sendJudge 状态机只许 pending→ready;ready≠已送达,delivered 恒 false,八维/真读回读仍 pending。
import type { ArxivCatalogCard, ArxivEntry } from './arxiv-catalog-card';

export type SendJudgeState = 'pending' | 'ready';
export interface ArxivSendJudgePack {
  kind: 'arxiv-send-judge-pack';
  cmd: 'CMD20261225251';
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
    source: 'arxiv'; door: 'official-open-api'; endpoint: string; query: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; sampleCount: number; entryIds: string[];
  };
  entries: ArxivEntry[];
}
export function transitionSendJudge(from: SendJudgeState, to: SendJudgeState): SendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`sendJudge transition not allowed: ${from}->${to}`);
}
const SHA_RE = /^[0-9a-f]{64}$/;
const ID_RE = /^\d{4}\.\d{4,5}v\d+$/;
export function buildArxivSendJudgePack(card: unknown, opts?: { expectedSha256?: string }): ArxivSendJudgePack {
  if (!card || typeof card !== 'object' || Array.isArray(card)) throw new Error('catalog card not object');
  const c = card as Record<string, unknown>;
  if (c.source !== 'arxiv') throw new Error('catalog source not arxiv');
  if (c.door !== 'official-open-api') throw new Error('catalog door not official-open-api');
  if (c.route !== 'gw_bus') throw new Error('catalog route not gw_bus (no direct)');
  if (c.httpStatus !== 200) throw new Error('catalog httpStatus not 200');
  if (typeof c.sha256 !== 'string' || !SHA_RE.test(c.sha256)) throw new Error('catalog sha256 invalid');
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) throw new Error('catalog sha256 mismatch');
  if (c.sendJudge !== 'pending') throw new Error('catalog sendJudge not pending');
  if (!Array.isArray(c.entries) || c.entries.length === 0) throw new Error('catalog entries empty');
  if (c.sampleCount !== c.entries.length) throw new Error('catalog sampleCount != entries.length');
  if (typeof c.totalResults !== 'number' || !(c.totalResults >= c.entries.length)) throw new Error('catalog totalResults invalid');
  if (typeof c.bytes !== 'number' || !(c.bytes > 0)) throw new Error('catalog bytes invalid');
  const entries = c.entries as ArxivEntry[];
  const ids = entries.map(e => e?.id);
  if (ids.some(id => typeof id !== 'string' || !ID_RE.test(id))) throw new Error('catalog entry id invalid');
  if (new Set(ids).size !== ids.length) throw new Error('catalog entry ids duplicate');
  for (const e of entries) {
    if (!e.title || !e.updated || e.absUrl !== `https://arxiv.org/abs/${e.id}`) throw new Error('catalog entry incomplete');
  }
  return {
    kind: 'arxiv-send-judge-pack', cmd: 'CMD20261225251',
    route: 'gw_bus', keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: {
      source: 'arxiv', door: 'official-open-api',
      endpoint: String(c.endpoint ?? ''), query: String(c.query ?? ''),
      fetchedAt: String(c.fetchedAt ?? ''), httpStatus: 200,
      bytes: c.bytes, sha256: c.sha256, totalResults: c.totalResults,
      sampleCount: c.sampleCount, entryIds: ids as string[],
    },
    entries: entries.map(e => ({ ...e, pdfUrl: e.pdfUrl ?? null })),
  };
}
export type { ArxivCatalogCard };
