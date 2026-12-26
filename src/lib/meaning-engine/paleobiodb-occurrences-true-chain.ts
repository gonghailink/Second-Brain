// 意义引擎第五十九门 Paleobiology Database 化石产出目录真链总装核（CMD254·liudi-real-s6bu-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 occ id 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (官方 FAQ 明示 CC BY-NC-ND 3.0,须署名、禁未授权衍生与未授权商用,
// 2013 年 CC BY 4.0 决定报道与现行 FAQ 冲突不冒充商用可,商用停报掌舵人),
// attributionRequired=true,不冒充已售卖/已验收;
// totalResults=710 为 records_found、base_name=Canis 查询口径,样本为
// 第一页三条,非全部化石产出明细;样本不收采集者与文献个人字段。
// 真读 done=逐 id 真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validatePaleobiodbOccurrencesCatalogCard,
  type PaleobiodbOccurrencesCatalogCard,
} from './paleobiodb-occurrences-catalog-card';
import {
  buildPaleobiodbSendJudgePack, judgePaleobiodbBaweiInitial,
  type PaleobiodbSendJudgePack, type PaleobiodbBaweiDim,
} from './paleobiodb-occurrences-send-judge-pack';
import { judgePaleobiodbBawei } from './paleobiodb-occurrences-bawei-verdict';
import {
  validatePaleobiodbTrueReadback,
  type PaleobiodbTrueReadback,
} from './paleobiodb-occurrences-true-readback';
import {
  validatePaleobiodbLicenseCheck,
  type PaleobiodbLicenseCheck,
} from './paleobiodb-occurrences-license-check';

export type PaleobiodbChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface PaleobiodbChainStage {
  stage: string; state: PaleobiodbChainStageState; evidence: string; pending: string | null;
}
export interface PaleobiodbChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: PaleobiodbBaweiDim[];
  commercialAll: boolean; attributionRequired: true; catalogSha256: string;
}
export interface PaleobiodbTrueChain {
  source: 'paleobiodb-occurrences'; kind: 'paleobiodb-occurrences-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: PaleobiodbChainStage[];
  sendJudgePack: PaleobiodbSendJudgePack;
  bawei: PaleobiodbChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: true;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface PaleobiodbTrueChainInput {
  catalog: PaleobiodbOccurrencesCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assemblePaleobiodbTrueChain(
  input: PaleobiodbTrueChainInput,
): PaleobiodbTrueChain {
  const card = validatePaleobiodbOccurrencesCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildPaleobiodbSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: PaleobiodbTrueReadback | null = input.readback === undefined
    ? null : validatePaleobiodbTrueReadback(card, input.readback);
  const lic: PaleobiodbLicenseCheck | null = input.license === undefined
    ? null : validatePaleobiodbLicenseCheck(sha, input.license);
  let bawei: PaleobiodbChainBawei;
  if (rb && lic) {
    const v = judgePaleobiodbBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgePaleobiodbBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,署名义务保守恒 true
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('paleobiodb true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: PaleobiodbChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(records_found base_name=Canis 查询口径,样本第一页三条非全部化石产出明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-id checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} ids=${rb.entries.map((e) => `${e.id}(${e.taxonName} ${e.earlyInterval})`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 id 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:官方 FAQ 明示 CC BY-NC-ND 3.0,commercialAll=false(须署名、禁未授权衍生与未授权商用,商用停报掌舵人),attributionRequired=true']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'paleobiodb-occurrences', kind: 'paleobiodb-occurrences-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: true,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
