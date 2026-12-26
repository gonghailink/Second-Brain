// 意义引擎第十二门 ClinicalTrials.gov 真链总装核（CMD254·liudi-real-s2t-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与条目 NCT 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:真读 3/3+许可 checked-restricted 齐时 8/8 pass
// (baweiPass=true),缺任一补维仍 pending 不垫数,commercialAll=false 单列
// (NLM/NCBI 政府信息公有领域,但试验记录为申办方提交的贡献材料可能受
// 版权保护,涉商用/再分发守权利人条款并停报掌舵人);
// totalResults=617293 为 countTotal=true 全库登记总数,非样本数。
// 真读 done=per-NCT 真抓对版,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒
// false,pending 清单逐项列明,不垫数、不自销账。
import { validateClinicalTrialsCatalogCard, type ClinicalTrialsCatalogCard } from './clinicaltrials-catalog-card';
import {
  buildClinicalTrialsSendJudgePack, judgeClinicalTrialsBaweiInitial,
  type ClinicalTrialsSendJudgePack, type ClinicalTrialsBaweiDim,
} from './clinicaltrials-send-judge-pack';
import { judgeClinicalTrialsBawei } from './clinicaltrials-bawei-verdict';
import { validateClinicalTrialsTrueReadback, type ClinicalTrialsTrueReadback } from './clinicaltrials-true-readback';
import { validateClinicalTrialsLicenseCheck, type ClinicalTrialsLicenseCheck } from './clinicaltrials-license-check';

export type ClinicalTrialsChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface ClinicalTrialsChainStage {
  stage: string; state: ClinicalTrialsChainStageState; evidence: string; pending: string | null;
}
export interface ClinicalTrialsChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: ClinicalTrialsBaweiDim[];
  commercialAll: false; catalogSha256: string;
}
export interface ClinicalTrialsTrueChain {
  source: 'clinicaltrials-gov-studies'; kind: 'clinicaltrials-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryNctIds: string[];
  stages: ClinicalTrialsChainStage[];
  sendJudgePack: ClinicalTrialsSendJudgePack;
  bawei: ClinicalTrialsChainBawei;
  baweiPass: boolean;
  commercialAll: false;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface ClinicalTrialsTrueChainInput {
  catalog: ClinicalTrialsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleClinicalTrialsTrueChain(input: ClinicalTrialsTrueChainInput): ClinicalTrialsTrueChain {
  const card = validateClinicalTrialsCatalogCard(input.catalog);
  const sha = card.sha256;
  // 段2 送判包:内部校验 source/door/route/http/sha/NCT序,造假直接抛,不进总装
  const pack = buildClinicalTrialsSendJudgePack(card, { expectedSha256: sha });
  const entryNctIds = pack.catalog.nctIds;
  // 补维证据必须与目录卡同一把钥匙、同一批 NCT 同序,对不上不串链
  // (防拿别批证据拼闭环);各 validator 内含 sha/NCT/字段对账。
  const rb: ClinicalTrialsTrueReadback | null = input.readback === undefined
    ? null : validateClinicalTrialsTrueReadback(card, input.readback);
  const lic: ClinicalTrialsLicenseCheck | null = input.license === undefined
    ? null : validateClinicalTrialsLicenseCheck(sha, input.license);
  // 段3 八维判定:真读+许可齐才走更新判定;缺任一仍初判 pending,不垫数。
  let bawei: ClinicalTrialsChainBawei;
  if (rb && lic) {
    const v = judgeClinicalTrialsBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeClinicalTrialsBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('clinicaltrials true-chain bawei sha mismatch');
  // 段4 真读回读:done 只认 checked/match 全对版
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryNctIds.length && rb.matchCount === entryNctIds.length;
  const stages: ClinicalTrialsChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(countTotal=true全库登记总数,非样本数) sample=${pack.catalog.sampleCount} nct=${entryNctIds.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=false`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-NCT API v2真抓 checked=${rb.checked} match=${rb.matchCount}/${entryNctIds.length} trueReadback=${rb.trueReadback}` : '无真读证据',
      pending: readbackDone ? null : '待 per-NCT 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:NLM/NCBI policies checked-restricted,政府信息公有领域但试验记录为申办方贡献材料可能受版权保护,commercialAll=false,涉商用/再分发须守权利人条款并停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'clinicaltrials-gov-studies', kind: 'clinicaltrials-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryNctIds, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
