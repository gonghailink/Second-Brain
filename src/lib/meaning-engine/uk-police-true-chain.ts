// 意义引擎第三十门 UK Police 真链总装核（CMD254·liudi-real-s2aj-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与警队 id 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=true 单列
// (仅指本源 Open Government Licence v3.0,商用/非商用可 exploit
// 须署名 attributionRequired=true,不冒充已售卖/已验收);
// totalResults=44 为 /api/forces 警队清单口径,非全部英国警务数据/犯罪记录。
// 真读 done=同 endpoint 复抓逐字节一致 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,pending 清单逐项列明,不垫数、不自销账。
import { validateUkPoliceCatalogCard, type UkPoliceCatalogCard } from './uk-police-catalog-card';
import {
  buildUkPoliceSendJudgePack, judgeUkPoliceBaweiInitial,
  type UkPoliceSendJudgePack, type UkPoliceBaweiDim,
} from './uk-police-send-judge-pack';
import { judgeUkPoliceBawei } from './uk-police-bawei-verdict';
import { validateUkPoliceTrueReadback, type UkPoliceTrueReadback } from './uk-police-true-readback';
import { validateUkPoliceLicenseCheck, type UkPoliceLicenseCheck } from './uk-police-license-check';

export type UkPoliceChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface UkPoliceChainStage {
  stage: string; state: UkPoliceChainStageState; evidence: string; pending: string | null;
}
export interface UkPoliceChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: UkPoliceBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface UkPoliceTrueChain {
  source: 'uk-police'; kind: 'uk-police-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: UkPoliceChainStage[];
  sendJudgePack: UkPoliceSendJudgePack;
  bawei: UkPoliceChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface UkPoliceTrueChainInput {
  catalog: UkPoliceCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleUkPoliceTrueChain(input: UkPoliceTrueChainInput): UkPoliceTrueChain {
  const card = validateUkPoliceCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildUkPoliceSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: UkPoliceTrueReadback | null = input.readback === undefined
    ? null : validateUkPoliceTrueReadback(card, input.readback);
  const lic: UkPoliceLicenseCheck | null = input.license === undefined
    ? null : validateUkPoliceLicenseCheck(sha, input.license);
  let bawei: UkPoliceChainBawei;
  if (rb && lic) {
    const v = judgeUkPoliceBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeUkPoliceBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:初判 commercialAll=false,许可核后 true(OGL v3.0),署名恒须
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('uk-police true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: UkPoliceChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(/api/forces警队清单口径非全部英国警务数据/犯罪记录) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `same-endpoint refetch byte-identical checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} forces=${rb.entries.map((e) => e.id).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待同 endpoint 复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:Open Government Licence v3.0,commercialAll=true 仅指本源许可,须署名,不冒充已售卖/已验收']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'uk-police', kind: 'uk-police-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
