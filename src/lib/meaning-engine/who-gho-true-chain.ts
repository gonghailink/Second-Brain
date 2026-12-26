// 意义引擎第二十三门 WHO GHO 全球卫生观察站真链总装核（CMD254·liudi-real-s1ag-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 indicatorCode 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false 单列
// (WHO checked-restricted:CC BY-NC-SA 3.0 IGO 非商用/署名/相同方式
// 共享,商用须 WHO 许可,WHO 徽标未经书面授权不得用;涉商用停报
// 掌舵人);totalResults=3099 为 @odata.count 英文指标口径,非全部
// 语言/全部 WHO 数据;样本 2/3 指标源内明标 Archived 不冒充现行。
// 真读 done=逐 indicatorCode 官方 Indicator?$filter 真抓 match 3/3,
// 不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,pending 清单逐项列明,不垫数、不自销账。
import { validateWhoGhoCatalogCard, type WhoGhoCatalogCard } from './who-gho-catalog-card';
import {
  buildWhoGhoSendJudgePack, judgeWhoGhoBaweiInitial,
  type WhoGhoSendJudgePack, type WhoGhoBaweiDim,
} from './who-gho-send-judge-pack';
import { judgeWhoGhoBawei } from './who-gho-bawei-verdict';
import { validateWhoGhoTrueReadback, type WhoGhoTrueReadback } from './who-gho-true-readback';
import { validateWhoGhoLicenseCheck, type WhoGhoLicenseCheck } from './who-gho-license-check';

export type WhoGhoChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface WhoGhoChainStage {
  stage: string; state: WhoGhoChainStageState; evidence: string; pending: string | null;
}
export interface WhoGhoChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: WhoGhoBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface WhoGhoTrueChain {
  source: 'who-gho'; kind: 'who-gho-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: WhoGhoChainStage[];
  sendJudgePack: WhoGhoSendJudgePack;
  bawei: WhoGhoChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface WhoGhoTrueChainInput {
  catalog: WhoGhoCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleWhoGhoTrueChain(input: WhoGhoTrueChainInput): WhoGhoTrueChain {
  const card = validateWhoGhoCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildWhoGhoSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: WhoGhoTrueReadback | null = input.readback === undefined
    ? null : validateWhoGhoTrueReadback(card, input.readback);
  const lic: WhoGhoLicenseCheck | null = input.license === undefined
    ? null : validateWhoGhoLicenseCheck(sha, input.license);
  let bawei: WhoGhoChainBawei;
  if (rb && lic) {
    const v = judgeWhoGhoBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeWhoGhoBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:初判 commercialAll=false,许可核后仍 false(CC BY-NC-SA 非商用),署名恒须
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('who-gho true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: WhoGhoChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(@odata.count英文指标口径非全部WHO数据) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-indicatorCode official refetch checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} ids=${rb.entries.map((e) => e.indicatorCode).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 indicatorCode 官方真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(WHO CC BY-NC-SA 3.0 IGO 非商用/署名/相同方式共享,商用须 WHO 许可,徽标未经书面授权不得用),涉商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'who-gho', kind: 'who-gho-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
