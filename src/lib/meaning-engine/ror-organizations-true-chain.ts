// 意义引擎第五十六门 ROR 研究机构注册真链总装核（CMD254·liudi-real-s6bq-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 ROR id 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=true
// 仅 ROR IDs/元数据 CC0 范围,GeoNames 位置数据 CC BY 4.0 不在内,
// attributionRequired=false(CC0 无署名义务),不冒充已售卖/已验收;
// totalResults=602 为 number_of_results、country_code="GB" AND
// types="education" 查询口径,样本为第一页前三条,非全部 ROR 机构明细;
// 样本不收地址坐标与外部标识。
// 真读 done=逐 id 真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateRorOrganizationsCatalogCard,
  type RorOrganizationsCatalogCard,
} from './ror-organizations-catalog-card';
import {
  buildRorSendJudgePack, judgeRorBaweiInitial,
  type RorSendJudgePack, type RorBaweiDim,
} from './ror-organizations-send-judge-pack';
import { judgeRorBawei } from './ror-organizations-bawei-verdict';
import {
  validateRorTrueReadback,
  type RorTrueReadback,
} from './ror-organizations-true-readback';
import {
  validateRorLicenseCheck,
  type RorLicenseCheck,
} from './ror-organizations-license-check';

export type RorChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface RorChainStage {
  stage: string; state: RorChainStageState; evidence: string; pending: string | null;
}
export interface RorChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: RorBaweiDim[];
  commercialAll: boolean; attributionRequired: false; catalogSha256: string;
}
export interface RorTrueChain {
  source: 'ror-organizations'; kind: 'ror-organizations-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: RorChainStage[];
  sendJudgePack: RorSendJudgePack;
  bawei: RorChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: false;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface RorTrueChainInput {
  catalog: RorOrganizationsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleRorTrueChain(
  input: RorTrueChainInput,
): RorTrueChain {
  const card = validateRorOrganizationsCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildRorSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: RorTrueReadback | null = input.readback === undefined
    ? null : validateRorTrueReadback(card, input.readback);
  const lic: RorLicenseCheck | null = input.license === undefined
    ? null : validateRorLicenseCheck(sha, input.license);
  let bawei: RorChainBawei;
  if (rb && lic) {
    const v = judgeRorBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeRorBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,署名义务恒 false
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('ror true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: RorChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(number_of_results GB education 查询口径,样本第一页前三条非全部 ROR 机构明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-id checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} ids=${rb.entries.map((e) => `${e.id}(${e.countryCode} ${e.established})`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 id 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:ROR IDs and metadata CC0 1.0 Universal,commercialAll=true 仅 ROR IDs/元数据范围(GeoNames 位置数据 CC BY 4.0 不在内),attributionRequired=false(CC0 无署名义务)']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'ror-organizations', kind: 'ror-organizations-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: false,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
