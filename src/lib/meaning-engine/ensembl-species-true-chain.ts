// 意义引擎第六十四门 Ensembl 物种清单目录真链总装核（CMD254·liudi-real-s1by-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 species name 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=true
// 仅 Ensembl 生成物种清单元数据范围(官方 Legal Disclaimer:Ensembl
// 对数据访问/使用不设限制、项目成员生成数据无限制可用、代码
// Apache 2.0;部分含入数据/软件或受第三方约束须自行确认,第三方
// 约束数据不在内),attributionRequired=false,不冒充已售卖/已验收;
// totalResults=356 为 info/species species 数组长度、物种清单口径,
// 样本为前三条,非全部物种明细展开;样本不收 aliases/groups 长表。
// 真读 done=官方 info/species 复抓同字节、顺序漂移(sha 不同)如实
// 登记+按 name 查表逐条 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateEnsemblSpeciesCatalogCard,
  type EnsemblSpeciesCatalogCard,
} from './ensembl-species-catalog-card';
import {
  buildEnsemblSendJudgePack, judgeEnsemblBaweiInitial,
  type EnsemblSendJudgePack, type EnsemblBaweiDim,
} from './ensembl-species-send-judge-pack';
import { judgeEnsemblBawei } from './ensembl-species-bawei-verdict';
import {
  validateEnsemblTrueReadback,
  type EnsemblTrueReadback,
} from './ensembl-species-true-readback';
import {
  validateEnsemblLicenseCheck,
  type EnsemblLicenseCheck,
} from './ensembl-species-license-check';

export type EnsemblChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface EnsemblChainStage {
  stage: string; state: EnsemblChainStageState; evidence: string; pending: string | null;
}
export interface EnsemblChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: EnsemblBaweiDim[];
  commercialAll: boolean; attributionRequired: false; catalogSha256: string;
}
export interface EnsemblTrueChain {
  source: 'ensembl-species'; kind: 'ensembl-species-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: EnsemblChainStage[];
  sendJudgePack: EnsemblSendJudgePack;
  bawei: EnsemblChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: false;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface EnsemblTrueChainInput {
  catalog: EnsemblSpeciesCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleEnsemblTrueChain(
  input: EnsemblTrueChainInput,
): EnsemblTrueChain {
  const card = validateEnsemblSpeciesCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildEnsemblSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: EnsemblTrueReadback | null = input.readback === undefined
    ? null : validateEnsemblTrueReadback(card, input.readback);
  const lic: EnsemblLicenseCheck | null = input.license === undefined
    ? null : validateEnsemblLicenseCheck(sha, input.license);
  let bawei: EnsemblChainBawei;
  if (rb && lic) {
    const v = judgeEnsemblBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeEnsemblBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,署名义务恒 false
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('ensembl-species true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: EnsemblChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(info/species 数组长度清单口径,样本前三条非全部物种明细展开) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `refetch checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} species=${rb.entries.map((e) => `${e.name}:${e.taxonId}`).join(',')} 复抓同字节顺序漂移 sha 不同如实登记,按 name 查表对版` : '无真读证据',
      pending: readbackDone ? null : '待官方 info/species 复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:官方 Legal Disclaimer 明示 Ensembl 对数据访问/使用不设限制、项目成员生成数据无限制可用、代码 Apache 2.0,commercialAll=true 仅 Ensembl 生成物种清单元数据范围,部分含入数据/软件或受第三方约束须自行确认、第三方约束数据不在内,attributionRequired=false']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'ensembl-species', kind: 'ensembl-species-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: false,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
