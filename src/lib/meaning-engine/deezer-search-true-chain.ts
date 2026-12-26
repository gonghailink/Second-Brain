// 意义引擎第九十一门 Deezer 音乐检索真链总装核（CMD254·liudi-real-s2d7-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 id 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted:Deezer 开发者条款载使用限于私人、个人、
// 非商用目的,除非与 DEEZER 另有书面明示约定;无无条件商用
// 再分发,商用停报掌舵人),attributionRequired=false,
// 不冒充已售卖/已验收;totalResults=298 为 total q=climate 查询口径,
// 样本为第一页三条,非全部 Deezer 曲目明细;
// 样本只收 id/title/duration/rank/explicitLyrics,
// 不收艺人/专辑/link/preview/isrc。
// 真读 done=清单复抓 total 未漂移(复抓 sha 因签名 preview 链接
// exp/hmac 轮换与目录卡不同,如实登记不冒充全等)+逐 id 官方
// /track/{id} 真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateDeezerCatalogCard, type DeezerCatalogCard,
} from './deezer-search-catalog-card';
import {
  buildDeezerSendJudgePack, judgeDeezerBaweiInitial,
  type DeezerSendJudgePack, type DeezerBaweiDim,
} from './deezer-search-send-judge-pack';
import { judgeDeezerBawei } from './deezer-search-bawei-verdict';
import {
  validateDeezerTrueReadback, type DeezerTrueReadback,
} from './deezer-search-true-readback';
import {
  validateDeezerLicenseCheck, type DeezerLicenseCheck,
} from './deezer-search-license-check';

export type DeezerChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface DeezerChainStage {
  stage: string; state: DeezerChainStageState; evidence: string; pending: string | null;
}
export interface DeezerChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: DeezerBaweiDim[];
  commercialAll: false; attributionRequired: boolean; catalogSha256: string;
}
export interface DeezerTrueChain {
  source: 'deezer-search'; kind: 'deezer-search-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: number[];
  stages: DeezerChainStage[];
  sendJudgePack: DeezerSendJudgePack;
  bawei: DeezerChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface DeezerTrueChainInput {
  catalog: DeezerCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleDeezerTrueChain(input: DeezerTrueChainInput): DeezerTrueChain {
  const card = validateDeezerCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildDeezerSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: DeezerTrueReadback | null = input.readback === undefined
    ? null : validateDeezerTrueReadback(card, input.readback);
  const lic: DeezerLicenseCheck | null = input.license === undefined
    ? null : validateDeezerLicenseCheck(sha, input.license);
  let bawei: DeezerChainBawei;
  if (rb && lic) {
    const v = judgeDeezerBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeDeezerBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false;署名义务未核不假设
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('deezer-search true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: DeezerChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(total q=climate 查询口径,样本第一页三条非全部 Deezer 曲目明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-track checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} refetchShaDrift=signed-preview-rotation entries=${rb.entries.map((e) => `${e.id}:${e.duration}s`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 id 官方 /track/{id} 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,Deezer 开发者条款载使用限于私人、个人、非商用目的,除非与 DEEZER 另有书面明示约定,无无条件商用再分发,commercialAll=false,商用停报掌舵人,attributionRequired=false']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'deezer-search', kind: 'deezer-search-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
