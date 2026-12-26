// 意义引擎第六十五门 EBI OLS 本体注册表真链总装核（CMD254·liudi-real-s6c2-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 ontologyId 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false 单列
// (EMBL-EBI Terms of Use:对他人生成数据不加超出数据所有者条款的
// 额外限制、期望署名;逐本体许可归本体所有者,样本 config.license
// 为 null,无一揽子商用再分发声明,商用逐本体核停报掌舵人),
// attributionRequired=true,不冒充已售卖/已验收;
// totalResults=296 为 page.totalElements 本体注册表清单口径,样本为
// 第一页三条,非全部本体明细展开;样本不收 description/fileLocation。
// 真读 done=逐本体官方 ontologies/{id} 3/3 match+清单复抓 sha 全等,
// 不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateEbiOlsOntologiesCatalogCard,
  type EbiOlsOntologiesCatalogCard,
} from './ebi-ols-ontologies-catalog-card';
import {
  buildEbiOlsSendJudgePack, judgeEbiOlsBaweiInitial,
  type EbiOlsSendJudgePack, type EbiOlsBaweiDim,
} from './ebi-ols-ontologies-send-judge-pack';
import { judgeEbiOlsBawei } from './ebi-ols-ontologies-bawei-verdict';
import {
  validateEbiOlsTrueReadback,
  type EbiOlsTrueReadback,
} from './ebi-ols-ontologies-true-readback';
import {
  validateEbiOlsLicenseCheck,
  type EbiOlsLicenseCheck,
} from './ebi-ols-ontologies-license-check';

export type EbiOlsChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface EbiOlsChainStage {
  stage: string; state: EbiOlsChainStageState; evidence: string; pending: string | null;
}
export interface EbiOlsChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: EbiOlsBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface EbiOlsTrueChain {
  source: 'ebi-ols-ontologies'; kind: 'ebi-ols-ontologies-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: EbiOlsChainStage[];
  sendJudgePack: EbiOlsSendJudgePack;
  bawei: EbiOlsChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface EbiOlsTrueChainInput {
  catalog: EbiOlsOntologiesCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleEbiOlsTrueChain(
  input: EbiOlsTrueChainInput,
): EbiOlsTrueChain {
  const card = validateEbiOlsOntologiesCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildEbiOlsSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: EbiOlsTrueReadback | null = input.readback === undefined
    ? null : validateEbiOlsTrueReadback(card, input.readback);
  const lic: EbiOlsLicenseCheck | null = input.license === undefined
    ? null : validateEbiOlsLicenseCheck(sha, input.license);
  let bawei: EbiOlsChainBawei;
  if (rb && lic) {
    const v = judgeEbiOlsBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeEbiOlsBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用/署名:commercialAll=false,attributionRequired=true(期望署名不垫掉)
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('ebi-ols-ontologies true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: EbiOlsChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(page.totalElements 本体注册表清单口径,样本第一页三条非全部本体明细展开) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `refetch checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} ontologies=${rb.entries.map((e) => `${e.ontologyId}:${e.preferredPrefix}`).join(',')} 清单复抓 sha 与目录卡全等` : '无真读证据',
      pending: readbackDone ? null : '待逐本体官方 ontologies/{id} 复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:EMBL-EBI Terms of Use 对他人生成数据不加超出数据所有者条款的额外限制、期望署名,逐本体许可归本体所有者(样本 config.license 为 null),无一揽子商用再分发声明,commercialAll=false,商用逐本体核停报掌舵人,attributionRequired=true']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'ebi-ols-ontologies', kind: 'ebi-ols-ontologies-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
