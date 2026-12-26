// 意义引擎第四十门 UK FSA 食品卫生评级真链总装核（CMD254·liudi-real-s3ax-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 FHRSID 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=true 仅本源
// OGL 范围,须署名,评级须用当前评级或标更新日期(复检后会变,
// 展示无效/不准评级可能违法),FHRS 图像与 FSA logo 注册商标不含、
// 不得暗示背书,不冒充已售卖/已验收;
// totalResults=140511 为 businessTypeId=1 查询口径,非全部英国食品经营场所。
// 真读 done=逐 FHRSID Establishments/{id} 真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateFsaRatingsCatalogCard,
  type FsaRatingsCatalogCard,
} from './fsa-ratings-catalog-card';
import {
  buildFsaRatingsSendJudgePack, judgeFsaRatingsBaweiInitial,
  type FsaRatingsSendJudgePack, type FsaRatingsBaweiDim,
} from './fsa-ratings-send-judge-pack';
import { judgeFsaRatingsBawei } from './fsa-ratings-bawei-verdict';
import {
  validateFsaRatingsTrueReadback,
  type FsaRatingsTrueReadback,
} from './fsa-ratings-true-readback';
import {
  validateFsaRatingsLicenseCheck,
  type FsaRatingsLicenseCheck,
} from './fsa-ratings-license-check';

export type FsaRatingsChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface FsaRatingsChainStage {
  stage: string; state: FsaRatingsChainStageState; evidence: string; pending: string | null;
}
export interface FsaRatingsChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: FsaRatingsBaweiDim[];
  commercialAll: boolean; attributionRequired: true; catalogSha256: string;
}
export interface FsaRatingsTrueChain {
  source: 'fsa-ratings'; kind: 'fsa-ratings-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: number[];
  stages: FsaRatingsChainStage[];
  sendJudgePack: FsaRatingsSendJudgePack;
  bawei: FsaRatingsChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: true;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface FsaRatingsTrueChainInput {
  catalog: FsaRatingsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleFsaRatingsTrueChain(
  input: FsaRatingsTrueChainInput,
): FsaRatingsTrueChain {
  const card = validateFsaRatingsCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildFsaRatingsSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: FsaRatingsTrueReadback | null = input.readback === undefined
    ? null : validateFsaRatingsTrueReadback(card, input.readback);
  const lic: FsaRatingsLicenseCheck | null = input.license === undefined
    ? null : validateFsaRatingsLicenseCheck(sha, input.license);
  let bawei: FsaRatingsChainBawei;
  if (rb && lic) {
    const v = judgeFsaRatingsBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeFsaRatingsBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,署名义务恒 true
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('fsa-ratings true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: FsaRatingsChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(businessTypeId=1查询口径非全部英国食品经营场所) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-FHRSID Establishments/{id} checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} establishments=${rb.entries.map((e) => `${e.fhrsId}:${e.businessName}:rating${e.ratingValue}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 FHRSID 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:OGL,commercialAll=true 仅本源范围,须署名,评级须用当前评级或标更新日期,FHRS图像/FSA logo商标不含,不得暗示背书']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'fsa-ratings', kind: 'fsa-ratings-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: true,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
