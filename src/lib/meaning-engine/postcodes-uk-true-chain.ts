// 意义引擎第一百四十二门 Postcodes.io 英国邮编目录真链总装核（CMD254·liudi-real-s6k8-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与邮编序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,GB OS OpenData 署名、NI BT 商用须许可,非无条件商用),
// attributionRequired=true,商用停报掌舵人,不冒充已售卖/已验收;
// totalResults=null(接口未给总数不垫数,样本前三条非全部明细);
// 样本只收 postcode/country/region/adminDistrict/outcode/incode。
// 真读 done=复抓 sha 与目录卡全等+三样本 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validatePostcodesUkCatalogCard, type PostcodesUkCatalogCard,
} from './postcodes-uk-catalog-card';
import {
  buildPostcodesUkSendJudgePack, judgePostcodesUkBaweiInitial,
  type PostcodesUkSendJudgePack, type PostcodesUkBaweiDim,
} from './postcodes-uk-send-judge-pack';
import { judgePostcodesBawei } from './postcodes-uk-bawei-verdict';
import {
  validatePostcodesTrueReadback, type PostcodesTrueReadback,
} from './postcodes-uk-true-readback';
import {
  validatePostcodesLicenseCheck, type PostcodesLicenseCheck,
} from './postcodes-uk-license-check';

export type PostcodesUkChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface PostcodesUkChainStage {
  stage: string; state: PostcodesUkChainStageState; evidence: string; pending: string | null;
}
export interface PostcodesUkChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: PostcodesUkBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface PostcodesUkTrueChain {
  source: 'postcodes-uk'; kind: 'postcodes-uk-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: PostcodesUkChainStage[];
  sendJudgePack: PostcodesUkSendJudgePack;
  bawei: PostcodesUkChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface PostcodesUkTrueChainInput {
  catalog: PostcodesUkCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assemblePostcodesUkTrueChain(
  input: PostcodesUkTrueChainInput,
): PostcodesUkTrueChain {
  const card = validatePostcodesUkCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildPostcodesUkSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: PostcodesTrueReadback | null = input.readback === undefined
    ? null : validatePostcodesTrueReadback(card, input.readback);
  const lic: PostcodesLicenseCheck | null = input.license === undefined
    ? null : validatePostcodesLicenseCheck(sha, input.license);
  let bawei: PostcodesUkChainBawei;
  if (rb && lic) {
    const v = judgePostcodesBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgePostcodesUkBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('postcodes-uk true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: PostcodesUkChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=null(接口未给总数不垫数,样本前三条非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=null refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => `${e.postcode}:${e.outcode}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(GB OS OpenData署名、NI BT商用须许可,非无条件商用),attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'postcodes-uk', kind: 'postcodes-uk-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
