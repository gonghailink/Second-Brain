// 意义引擎第一百八十六门 mempool.space 矿池
// 草案核(CMD254·liudi-real-s1m45-1225)
// 侦察真抓:mempool.space 官方 API(无 key),
// v1/mining/pools/1w JSON;接口未给矿池
// 总数字段 totalResults=null 不垫数,本次
// 实查返回 15 个矿池(blockCount=883 为
// 一周区块数口径、非矿池总数),样本前三
// 非全部明细。比特币矿池域,与既有
// defillama/coingecko/kraken/coinbase 等
// 不同源,已查实盘 180 件草案避重,避
// 重复门 96/138/139/143/145/172。
// 样本只收 name/slug/rank,不收 link/
// blockCount/avgMatchRate/avgFeeDelta
// 明细;许可未核、商用不假设,送判/八维/
// 真读恒 pending。
export interface MempoolMiningPoolsEntry {
  name: string; slug: string; rank: number;
}
export interface MempoolMiningPoolsCatalogDraft {
  source: 'mempool-mining-pools'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: MempoolMiningPoolsEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const MEMPOOL_MINING_POOLS_ENDPOINT = 'https://mempool.space/api/v1/mining/pools/1w';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseMempoolMiningPools(payload: unknown, limit = 3): { total: number | null; entries: MempoolMiningPoolsEntry[] } {
  const pools = (payload as Record<string, unknown> | null)?.pools;
  if (!Array.isArray(pools) || pools.length === 0) throw new Error('mempool-mining-pools entries empty');
  const entries: MempoolMiningPoolsEntry[] = [];
  for (const item of pools) {
    const e = item as Record<string, unknown>;
    if (typeof e.name !== 'string' || !e.name || typeof e.slug !== 'string' || !e.slug || typeof e.rank !== 'number') {
      throw new Error('mempool-mining-pools field invalid');
    }
    if (entries.length < limit) entries.push({ name: e.name, slug: e.slug, rank: e.rank });
  }
  if (entries.length === 0) throw new Error('mempool-mining-pools entries empty');
  return { total: null, entries };
}
export function verifyMempoolMiningPoolsCatalogDraft(d: MempoolMiningPoolsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'mempool-mining-pools') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== MEMPOOL_MINING_POOLS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('15')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.slug));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.name || !e.slug || typeof e.rank !== 'number') errors.push(`field:${e.slug}`);
    if ('link' in e || 'blockCount' in e || 'avgMatchRate' in e || 'avgFeeDelta' in e) errors.push(`extra-detail:${e.slug}`);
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
