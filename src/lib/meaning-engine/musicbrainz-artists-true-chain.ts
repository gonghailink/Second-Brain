// 意义引擎第一百四十门 MusicBrainz 艺术家元数据真链总装核（CMD254·liudi-real-s3k3-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与艺术家序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted 混合口径:核心数据 CC0 公共领域,补充数据
// CC BY-NC-SA 3.0 仅非商用+署名+相同方式共享,非无条件商用),
// attributionRequired=true,补充口径商用停报掌舵人,不冒充已售卖/已验收;
// totalResults=137383(接口给数 count 艺术家搜索查询口径,样本前三条非全部明细);
// 样本只收 id/name/type/country/score,不收 aliases/isnis/area/life-span。
// 真读 done=复抓同字节 17865B,sha 仅因 created 时间戳不同如实记漂移,
// 身份 match 3/3,score 一处 71->70 漂移如实记,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateMusicBrainzArtistsCatalogCard, type MusicBrainzArtistsCatalogCard,
} from './musicbrainz-artists-catalog-card';
import {
  buildMusicBrainzArtistsSendJudgePack, judgeMusicBrainzArtistsBaweiInitial,
  type MusicBrainzArtistsSendJudgePack, type MusicBrainzArtistsBaweiDim,
} from './musicbrainz-artists-send-judge-pack';
import { judgeMusicBrainzArtistsBawei } from './musicbrainz-artists-bawei-verdict';
import {
  validateMusicBrainzArtistsTrueReadback, type MusicBrainzArtistsTrueReadback,
} from './musicbrainz-artists-true-readback';
import {
  validateMusicBrainzArtistsLicenseCheck, type MusicBrainzArtistsLicenseCheck,
} from './musicbrainz-artists-license-check';

export type MusicBrainzArtistsChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface MusicBrainzArtistsChainStage {
  stage: string; state: MusicBrainzArtistsChainStageState; evidence: string; pending: string | null;
}
export interface MusicBrainzArtistsChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: MusicBrainzArtistsBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface MusicBrainzArtistsTrueChain {
  source: 'musicbrainz-artists'; kind: 'musicbrainz-artists-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: MusicBrainzArtistsChainStage[];
  sendJudgePack: MusicBrainzArtistsSendJudgePack;
  bawei: MusicBrainzArtistsChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface MusicBrainzArtistsTrueChainInput {
  catalog: MusicBrainzArtistsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleMusicBrainzArtistsTrueChain(
  input: MusicBrainzArtistsTrueChainInput,
): MusicBrainzArtistsTrueChain {
  const card = validateMusicBrainzArtistsCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildMusicBrainzArtistsSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: MusicBrainzArtistsTrueReadback | null = input.readback === undefined
    ? null : validateMusicBrainzArtistsTrueReadback(card, input.readback);
  const lic: MusicBrainzArtistsLicenseCheck | null = input.license === undefined
    ? null : validateMusicBrainzArtistsLicenseCheck(sha, input.license);
  let bawei: MusicBrainzArtistsChainBawei;
  if (rb && lic) {
    const v = judgeMusicBrainzArtistsBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeMusicBrainzArtistsBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('musicbrainz-artists true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: MusicBrainzArtistsChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(接口给数,count艺术家搜索查询口径,样本前三条非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} refetchBytes=${rb.refetchBytes} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => `${e.id}:${e.name}:${e.refetchScore}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted混合口径,commercialAll=false(核心CC0,补充CC BY-NC-SA 3.0仅非商用),attributionRequired=true,补充口径商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'musicbrainz-artists', kind: 'musicbrainz-artists-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
