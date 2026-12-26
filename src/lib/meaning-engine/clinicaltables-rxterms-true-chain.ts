// 意义引擎第一百六十六门 NLM Clinical Tables RxTerms 药名搜索真链总装核
// (CMD254·liudi-real-s3k27-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(Aspirin (Oral Pill) / Aspirin (Chewable) /
// Aspirin/oxyCODONE (Oral Pill))。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,官方 CTSS FAQ 明示服务向公众开放免费无需注册,
// NLM/LHNCBC/NIH 名称不得未经书面许可用于背书或推广衍生产品,引用
// 致谢受欢迎,部分数据集有自有条款;官方 RxTerms 页明示 RxTerms
// 免费使用源自 RxNorm 非专有内容;未见 CTSS API 元数据 blanket 商用
// 再分发许可明示),attributionRequired=true,商用停报掌舵人,
// 不冒充已售卖/已验收;接口明示 totalResults=15 明标 terms=aspirin
// 查询口径非 RxTerms 全集,样本前三非全部明细;样本只收 name,
// 不收代码/剂型明细/处方信息。
// 真读 done=复抓同字节 169B+sha 全等+name match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateClinicalTablesRxTermsCatalogCard, type ClinicalTablesRxTermsCatalogCard,
} from './clinicaltables-rxterms-catalog-card';
import {
  buildClinicalTablesRxTermsSendJudgePack, judgeClinicalTablesRxTermsBaweiInitial,
  type ClinicalTablesRxTermsSendJudgePack, type ClinicalTablesRxTermsBaweiDim,
} from './clinicaltables-rxterms-send-judge-pack';
import { judgeClinicalTablesRxTermsBawei } from './clinicaltables-rxterms-bawei-verdict';
import {
  validateClinicalTablesRxTermsTrueReadback, type ClinicalTablesRxTermsTrueReadback,
} from './clinicaltables-rxterms-true-readback';
import {
  validateClinicalTablesRxTermsLicenseCheck, type ClinicalTablesRxTermsLicenseCheck,
} from './clinicaltables-rxterms-license-check';

export type ClinicalTablesRxTermsChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface ClinicalTablesRxTermsChainStage {
  stage: string; state: ClinicalTablesRxTermsChainStageState; evidence: string; pending: string | null;
}
export interface ClinicalTablesRxTermsChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: ClinicalTablesRxTermsBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface ClinicalTablesRxTermsTrueChain {
  source: 'clinicaltables-rxterms'; kind: 'clinicaltables-rxterms-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: ClinicalTablesRxTermsChainStage[];
  sendJudgePack: ClinicalTablesRxTermsSendJudgePack;
  bawei: ClinicalTablesRxTermsChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface ClinicalTablesRxTermsTrueChainInput {
  catalog: ClinicalTablesRxTermsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleClinicalTablesRxTermsTrueChain(
  input: ClinicalTablesRxTermsTrueChainInput,
): ClinicalTablesRxTermsTrueChain {
  const card = validateClinicalTablesRxTermsCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildClinicalTablesRxTermsSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: ClinicalTablesRxTermsTrueReadback | null = input.readback === undefined
    ? null : validateClinicalTablesRxTermsTrueReadback(card, input.readback);
  const lic: ClinicalTablesRxTermsLicenseCheck | null = input.license === undefined
    ? null : validateClinicalTablesRxTermsLicenseCheck(sha, input.license);
  let bawei: ClinicalTablesRxTermsChainBawei;
  if (rb && lic) {
    const v = judgeClinicalTablesRxTermsBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeClinicalTablesRxTermsBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('clinicaltables-rxterms true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: ClinicalTablesRxTermsChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=15(terms=aspirin 查询口径非 RxTerms 全集,样本前三非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.name).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(未见 CTSS API 元数据 blanket 商用再分发许可明示),attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'clinicaltables-rxterms', kind: 'clinicaltables-rxterms-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
