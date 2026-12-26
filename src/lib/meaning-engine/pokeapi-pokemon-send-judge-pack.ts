// 意义引擎第九十七门 PokéAPI 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s2e1-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=1351 为 count 字段 pokemon 清单口径，样本为清单前三条，
// 非全部宝可梦明细；机构归属未核诚实 pending 不垫数（不拿 endpoint 域名
// 垫机构核查）；许可未核恒 pending，商用不假设；样本只收 id/name，
// url/next/previous 不收。
import {
  validatePokeapiPokemonCatalogCard,
  type PokeapiPokemonCatalogCard,
} from './pokeapi-pokemon-catalog-card';
import {
  POKEAPI_POKEMON_ENDPOINT,
  type PokeapiPokemonEntry,
} from './pokeapi-pokemon-catalog-draft';
export type PokeapiPokemonSendJudgeState = 'pending' | 'ready';
export type PokeapiPokemonDimState = 'pass' | 'pending' | 'fail';
export interface PokeapiPokemonBaweiDim { dim: string; state: PokeapiPokemonDimState; evidence: string; missing: string | null; }
export interface PokeapiPokemonBaweiInitialVerdict {
  source: 'pokeapi-pokemon'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: PokeapiPokemonBaweiDim[]; verdict: PokeapiPokemonDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface PokeapiPokemonSendJudgePack {
  kind: 'pokeapi-pokemon-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'pokeapi-pokemon'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: number[]; };
  entries: PokeapiPokemonEntry[]; baweiInitial: PokeapiPokemonBaweiInitialVerdict;
}
export function transitionPokeapiPokemonSendJudge(
  from: PokeapiPokemonSendJudgeState, to: PokeapiPokemonSendJudgeState,
): PokeapiPokemonSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`pokeapi-pokemon sendJudge transition not allowed: ${from}->${to}`);
}
export function judgePokeapiPokemonBaweiInitial(
  card: PokeapiPokemonCatalogCard,
): PokeapiPokemonBaweiInitialVerdict {
  const c = validatePokeapiPokemonCatalogCard(card);
  const e = c.entries;
  const dims: PokeapiPokemonBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 pokeapi.co 官方 v2 pokemon API,运营机构归属未核,不拿域名垫数',
      missing: '待补:PokéAPI 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === POKEAPI_POKEMON_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(count 字段 pokemon 清单口径,样本清单前三条非全部宝可梦明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,许可/再分发口径未核,不作商用假设',
      missing: '待补:PokéAPI 宝可梦物种目录许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'PokéAPI官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://pokeapi.co/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => Number.isInteger(x.id) && x.id > 0
        && /^[a-z0-9-]+$/.test(x.name)
        && !('url' in x) && !('next' in x) && !('previous' in x)) ? 'pass' : 'fail',
      evidence: `ids=${e.map(x => x.id).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 PokéAPI 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'pokeapi-pokemon', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildPokeapiPokemonSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): PokeapiPokemonSendJudgePack {
  const c = validatePokeapiPokemonCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('pokeapi-pokemon catalog sha256 mismatch');
  }
  const baweiInitial = judgePokeapiPokemonBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`pokeapi-pokemon bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'pokeapi-pokemon-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionPokeapiPokemonSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'pokeapi-pokemon', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { PokeapiPokemonCatalogCard };
