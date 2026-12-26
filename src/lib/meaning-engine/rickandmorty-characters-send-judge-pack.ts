// 意义引擎第一百一十门 Rick and Morty 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s1h1-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=826 为 info.count、全部角色口径，样本为第一页前三条，
// 非全部角色明细；机构归属未核诚实 pending 不垫数（不拿 endpoint 域名垫
// 机构核查）；许可未核恒 pending，商用不假设；样本只收
// id/name/status/species/gender，不收 origin/location/image/episode/url/created/type。
import {
  validateRickAndMortyCharactersCatalogCard,
  type RickAndMortyCharactersCatalogCard,
} from './rickandmorty-characters-catalog-card';
import {
  RICKANDMORTY_CHARACTERS_ENDPOINT,
  type RickAndMortyCharacterEntry,
} from './rickandmorty-characters-catalog-draft';
export type RickAndMortyCharactersSendJudgeState = 'pending' | 'ready';
export type RickAndMortyCharactersDimState = 'pass' | 'pending' | 'fail';
export interface RickAndMortyCharactersBaweiDim { dim: string; state: RickAndMortyCharactersDimState; evidence: string; missing: string | null; }
export interface RickAndMortyCharactersBaweiInitialVerdict {
  source: 'rickandmorty-characters'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: RickAndMortyCharactersBaweiDim[]; verdict: RickAndMortyCharactersDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface RickAndMortyCharactersSendJudgePack {
  kind: 'rickandmorty-characters-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'rickandmorty-characters'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: number[]; };
  entries: RickAndMortyCharacterEntry[]; baweiInitial: RickAndMortyCharactersBaweiInitialVerdict;
}
export function transitionRickAndMortyCharactersSendJudge(
  from: RickAndMortyCharactersSendJudgeState, to: RickAndMortyCharactersSendJudgeState,
): RickAndMortyCharactersSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`rickandmorty-characters sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeRickAndMortyCharactersBaweiInitial(
  card: RickAndMortyCharactersCatalogCard,
): RickAndMortyCharactersBaweiInitialVerdict {
  const c = validateRickAndMortyCharactersCatalogCard(card);
  const e = c.entries;
  const dims: RickAndMortyCharactersBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 rickandmortyapi.com 官方 character API,运营机构归属未核,不拿域名垫数',
      missing: '待补:Rick and Morty API 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === RICKANDMORTY_CHARACTERS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(info.count全部角色口径,样本第一页前三条非全部角色明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,许可/再分发口径未核,不作商用假设',
      missing: '待补:Rick and Morty 角色名录许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'RickAndMorty官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://rickandmortyapi.com/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => Number.isInteger(x.id) && x.id > 0
        && x.name.length > 0 && x.status.length > 0
        && x.species.length > 0 && x.gender.length > 0
        && !('origin' in x) && !('location' in x) && !('image' in x)
        && !('episode' in x) && !('url' in x) && !('created' in x) && !('type' in x)) ? 'pass' : 'fail',
      evidence: `ids=${e.map(x => x.id).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Rick and Morty 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'rickandmorty-characters', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildRickAndMortyCharactersSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): RickAndMortyCharactersSendJudgePack {
  const c = validateRickAndMortyCharactersCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('rickandmorty-characters catalog sha256 mismatch');
  }
  const baweiInitial = judgeRickAndMortyCharactersBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`rickandmorty-characters bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'rickandmorty-characters-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionRickAndMortyCharactersSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'rickandmorty-characters', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { RickAndMortyCharactersCatalogCard };
