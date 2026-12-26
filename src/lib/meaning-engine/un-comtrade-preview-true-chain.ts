// 意义引擎第一百八十七门 UN Comtrade 贸易预览真链总装核
// (CMD254·liudi-real-s2m51-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(156|2022|X|0|TOTAL / 276|2022|X|0|TOTAL /
// 842|2022|X|0|TOTAL)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;许可 checked-restricted
// (联合国 Terms of Use 只许个人非商用下载复制,无转售/再分发/衍生
// 权利;public preview 无 key 但无 blanket 商用再分发许可,不假设),
// commercialAll=false、attributionRequired=true,商用停报掌舵人;
// 接口 count=3 为本次查询口径 totalResults=3 明标、非 Comtrade 全集,
// 样本三条即本次返回全部;样本只收 reporterCode/period/flowCode/
// partnerCode/cmdCode,不收 primaryValue/fobvalue/qty/netWgt 明细。
// 真读 done=复抓同字节 2763B+五字段 match 3/3,复抓 sha 与目录卡
// 不同仅 elapsedTime 计时字段漂移,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateUnComtradePreviewCatalogCard, type UnComtradePreviewCatalogCard,
} from './un-comtrade-preview-catalog-card';
import {
  buildUnComtradePreviewSendJudgePack, judgeUnComtradePreviewBaweiInitial,
  type UnComtradePreviewSendJudgePack, type UnComtradePreviewBaweiDim,
} from './un-comtrade-preview-send-judge-pack';
import { judgeUnComtradePreviewBawei } from './un-comtrade-preview-bawei-verdict';
import {
  validateUnComtradePreviewTrueReadback, type UnComtradePreviewTrueReadback,
} from './un-comtrade-preview-true-readback';
import {
  validateUnComtradePreviewLicenseCheck, type UnComtradePreviewLicenseCheck,
} from './un-comtrade-preview-license-check';

export type UnComtradePreviewChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface UnComtradePreviewChainStage {
  stage: string; state: UnComtradePreviewChainStageState; evidence: string; pending: string | null;
}
export interface UnComtradePreviewChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: UnComtradePreviewBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface UnComtradePreviewTrueChain {
  source: 'un-comtrade-preview'; kind: 'un-comtrade-preview-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: UnComtradePreviewChainStage[];
  sendJudgePack: UnComtradePreviewSendJudgePack;
  bawei: UnComtradePreviewChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface UnComtradePreviewTrueChainInput {
  catalog: UnComtradePreviewCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleUnComtradePreviewTrueChain(
  input: UnComtradePreviewTrueChainInput,
): UnComtradePreviewTrueChain {
  const card = validateUnComtradePreviewCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildUnComtradePreviewSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: UnComtradePreviewTrueReadback | null = input.readback === undefined
    ? null : validateUnComtradePreviewTrueReadback(card, input.readback);
  const lic: UnComtradePreviewLicenseCheck | null = input.license === undefined
    ? null : validateUnComtradePreviewLicenseCheck(sha, input.license);
  let bawei: UnComtradePreviewChainBawei;
  if (rb && lic) {
    const v = judgeUnComtradePreviewBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeUnComtradePreviewBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('un-comtrade-preview true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: UnComtradePreviewChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(接口 count=3 本次查询口径、非 Comtrade 全集,样本三条即本次返回全部) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => `${e.reporterCode}|${e.period}|${e.flowCode}|${e.partnerCode}|${e.cmdCode}`).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,联合国条款限个人非商用、无转售/再分发/衍生、public preview 无 blanket 商用再分发,commercialAll=false attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'un-comtrade-preview', kind: 'un-comtrade-preview-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
