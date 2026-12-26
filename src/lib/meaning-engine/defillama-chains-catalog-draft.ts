// 意义引擎第一百八十五门 DeFiLlama 链 TVL
// 草案核(CMD254·liudi-real-s6k52-1225)
// 侦察真抓:DeFiLlama 官方 API(无 key),
// v2/chains JSON 数组;接口未给总数字段
// totalResults=null 不垫数,本次实查返回
// 426 条链,样本前三非全部明细。
// DeFi 链 TVL 域,与既有 coingecko/
// kraken/coinbase 等不同源,已查实盘
// 179 件草案避重,避重复门
// 96/138/139/143/145/172。
// 候选 Art Institute 403、Open Brewery
// 403、REST Countries 301、DataUSA 404、
// ConceptNet 502、Jikan 超时,均未绕;
// mempool.space 200 留候选未取。
// 样本只收 name/tokenSymbol/chainId,
// 不收 tvl/gecko_id/cmcId 明细;许可未核、
// 商用不假设,送判/八维/真读恒 pending。
export interface DefillamaChainsEntry {
  name: string; tokenSymbol: string; chainId: number | null;
}
export interface DefillamaChainsCatalogDraft {
  source: 'defillama-chains'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: DefillamaChainsEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const DEFILLAMA_CHAINS_ENDPOINT = 'https://api.llama.fi/v2/chains';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseDefillamaChains(payload: unknown, limit = 3): { total: number | null; entries: DefillamaChainsEntry[] } {
  if (!Array.isArray(payload) || payload.length === 0) throw new Error('defillama-chains entries empty');
  const entries: DefillamaChainsEntry[] = [];
  for (const item of payload) {
    const e = item as Record<string, unknown>;
    if (typeof e.name !== 'string' || !e.name || typeof e.tokenSymbol !== 'string' || !e.tokenSymbol) {
      throw new Error('defillama-chains field invalid');
    }
    if (e.chainId !== null && e.chainId !== undefined && typeof e.chainId !== 'number') {
      throw new Error('defillama-chains field invalid');
    }
    if (entries.length < limit) {
      entries.push({ name: e.name, tokenSymbol: e.tokenSymbol, chainId: typeof e.chainId === 'number' ? e.chainId : null });
    }
  }
  if (entries.length === 0) throw new Error('defillama-chains entries empty');
  return { total: null, entries };
}
export function verifyDefillamaChainsCatalogDraft(d: DefillamaChainsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'defillama-chains') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== DEFILLAMA_CHAINS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('426')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.name));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.name || !e.tokenSymbol) errors.push(`field:${e.name}`);
    if ('tvl' in e || 'gecko_id' in e || 'cmcId' in e) errors.push(`extra-detail:${e.name}`);
  }
  if (d.license !== 'unchecked' || d.commercialAssumed !== false) errors.push('license');
  if (d.delivered !== false) errors.push('delivered');
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
