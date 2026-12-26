// 意义引擎第四十九门 iNaturalist 公民科学观测真链总装核（CMD254·liudi-real-s2bd-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与观测 id 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (观测内容归观察者、逐件许可,平台默认 CC BY-NC,本门 3 条样本
// license_code=null 即无再用许可,商用须观察者明示授权停报掌舵人),
// attributionRequired=false 只因无许可条款附着,不构成使用许可,
// 不冒充已售卖/已验收;
// totalResults=27583 为 taxon_name=Panthera leo 查询口径,样本为按
// created_at 最新三条,非全部 iNaturalist 观测;样本不收用户身份与
// 精确坐标。真读 done=逐 id observations/{id} 真抓 match 3/3,
// 不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateINaturalistCatalogCard,
  type INaturalistCatalogCard,
} from './inaturalist-observations-catalog-card';
import {
  buildINaturalistSendJudgePack, judgeINaturalistBaweiInitial,
  type INaturalistSendJudgePack, type INaturalistBaweiDim,
} from './inaturalist-observations-send-judge-pack';
import { judgeINaturalistBawei } from './inaturalist-observations-bawei-verdict';
import {
  validateINaturalistTrueReadback,
  type INaturalistTrueReadback,
} from './inaturalist-observations-true-readback';
import {
  validateINaturalistLicenseCheck,
  type INaturalistLicenseCheck,
} from './inaturalist-observations-license-check';

export type INaturalistChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface INaturalistChainStage {
  stage: string; state: INaturalistChainStageState; evidence: string; pending: string | null;
}
export interface INaturalistChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: INaturalistBaweiDim[];
  commercialAll: false; attributionRequired: false; catalogSha256: string;
}
export interface INaturalistTrueChain {
  source: 'inaturalist-observations'; kind: 'inaturalist-observations-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: number[];
  stages: INaturalistChainStage[];
  sendJudgePack: INaturalistSendJudgePack;
  bawei: INaturalistChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: false;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface INaturalistTrueChainInput {
  catalog: INaturalistCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleINaturalistTrueChain(
  input: INaturalistTrueChainInput,
): INaturalistTrueChain {
  const card = validateINaturalistCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildINaturalistSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: INaturalistTrueReadback | null = input.readback === undefined
    ? null : validateINaturalistTrueReadback(card, input.readback);
  const lic: INaturalistLicenseCheck | null = input.license === undefined
    ? null : validateINaturalistLicenseCheck(sha, input.license);
  let bawei: INaturalistChainBawei;
  if (rb && lic) {
    const v = judgeINaturalistBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeINaturalistBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,署名义务恒 false
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('inaturalist true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: INaturalistChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(taxon_name=Panthera leo 查询口径,样本最新三条非全部观测) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-observation checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} observations=${rb.entries.map((e) => `${e.id}:${e.speciesGuess}/${e.taxonName}(${e.observedOn},${e.qualityGrade},license=${e.licenseCode})`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 id 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:观测归观察者逐件许可,平台默认 CC BY-NC,本门样本 license_code=null 无再用许可,commercialAll=false,商用须观察者明示授权停报掌舵人,attributionRequired=false 不构成许可']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'inaturalist-observations', kind: 'inaturalist-observations-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: false,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
