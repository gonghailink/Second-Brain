// 意义引擎第一百四十门 MusicBrainz 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s3k1-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=137383 保留接口给数并明标 count 查询口径，样本前三条非
// 全部艺术家明细；机构归属未核诚实 pending 不垫数；许可 unchecked 恒
// pending，商用不假设；样本不收 aliases/isnis/area/life-span 明细。
import {
  validateMusicBrainzArtistsCatalogCard,
  type MusicBrainzArtistsCatalogCard,
} from './musicbrainz-artists-catalog-card';
import {
  MUSICBRAINZ_ENDPOINT,
  type MusicBrainzEntry,
} from './musicbrainz-artists-catalog-draft';
export type MusicBrainzArtistsSendJudgeState = 'pending' | 'ready';
export type MusicBrainzArtistsDimState = 'pass' | 'pending' | 'fail';
export interface MusicBrainzArtistsBaweiDim { dim: string; state: MusicBrainzArtistsDimState; evidence: string; missing: string | null; }
export interface MusicBrainzArtistsBaweiInitialVerdict {
  source: 'musicbrainz-artists'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: MusicBrainzArtistsBaweiDim[]; verdict: MusicBrainzArtistsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface MusicBrainzArtistsSendJudgePack {
  kind: 'musicbrainz-artists-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'musicbrainz-artists'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: MusicBrainzEntry[]; baweiInitial: MusicBrainzArtistsBaweiInitialVerdict;
}
export function transitionMusicBrainzArtistsSendJudge(
  from: MusicBrainzArtistsSendJudgeState, to: MusicBrainzArtistsSendJudgeState,
): MusicBrainzArtistsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`musicbrainz-artists sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeMusicBrainzArtistsBaweiInitial(
  card: MusicBrainzArtistsCatalogCard,
): MusicBrainzArtistsBaweiInitialVerdict {
  const c = validateMusicBrainzArtistsCatalogCard(card);
  const e = c.entries;
  const dims: MusicBrainzArtistsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 musicbrainz.org 官方开放 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:MusicBrainz 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === MUSICBRAINZ_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(接口给数,count 艺术家搜索查询口径,样本前三条非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,元数据许可/再分发口径未核,不作商用假设',
      missing: '待补:MusicBrainz 元数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'MusicBrainz官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://musicbrainz.org/ws/2/artist/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[0-9a-f-]{36}$/.test(x.id)
        && x.name.length > 0 && Number.isInteger(x.score)) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.name}:${x.score}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 MusicBrainz 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'musicbrainz-artists', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildMusicBrainzArtistsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): MusicBrainzArtistsSendJudgePack {
  const c = validateMusicBrainzArtistsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('musicbrainz-artists catalog sha256 mismatch');
  }
  const baweiInitial = judgeMusicBrainzArtistsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`musicbrainz-artists bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'musicbrainz-artists-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionMusicBrainzArtistsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'musicbrainz-artists', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults as number, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.id}:${x.name}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { MusicBrainzArtistsCatalogCard };
