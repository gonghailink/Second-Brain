// 意义引擎第五十二门 GLEIF 法人识别码 LEI 记录真链总装核（CMD254·liudi-real-s2bh-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 LEI 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=true
// 仅 LEI 数据 CC0 1.0 Universal 范围,attributionRequired=false
// (CC0 无署名义务),不冒充已售卖/已验收;
// totalResults=3540294 为 meta.pagination.total LEI 记录总数口径,
// 样本为第一页三条,非全部 LEI 明细;样本不收地址与注册号。
// 真读 done=逐 LEI 真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateGleifCatalogCard,
  type GleifCatalogCard,
} from './gleif-lei-records-catalog-card';
import {
  buildGleifSendJudgePack, judgeGleifBaweiInitial,
  type GleifSendJudgePack, type GleifBaweiDim,
} from './gleif-lei-records-send-judge-pack';
import { judgeGleifBawei } from './gleif-lei-records-bawei-verdict';
import {
  validateGleifTrueReadback,
  type GleifTrueReadback,
} from './gleif-lei-records-true-readback';
import {
  validateGleifLicenseCheck,
  type GleifLicenseCheck,
} from './gleif-lei-records-license-check';

export type GleifChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface GleifChainStage {
  stage: string; state: GleifChainStageState; evidence: string; pending: string | null;
}
export interface GleifChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: GleifBaweiDim[];
  commercialAll: boolean; attributionRequired: false; catalogSha256: string;
}
export interface GleifTrueChain {
  source: 'gleif-lei-records'; kind: 'gleif-lei-records-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: GleifChainStage[];
  sendJudgePack: GleifSendJudgePack;
  bawei: GleifChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: false;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface GleifTrueChainInput {
  catalog: GleifCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleGleifTrueChain(
  input: GleifTrueChainInput,
): GleifTrueChain {
  const card = validateGleifCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildGleifSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: GleifTrueReadback | null = input.readback === undefined
    ? null : validateGleifTrueReadback(card, input.readback);
  const lic: GleifLicenseCheck | null = input.license === undefined
    ? null : validateGleifLicenseCheck(sha, input.license);
  let bawei: GleifChainBawei;
  if (rb && lic) {
    const v = judgeGleifBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeGleifBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,署名义务恒 false
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('gleif true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: GleifChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(meta.pagination.total LEI 记录总数口径,样本第一页三条非全部 LEI 明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-LEI checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} leis=${rb.entries.map((e) => `${e.lei}(${e.jurisdiction},${e.category},${e.entityStatus}/${e.registrationStatus})`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 LEI 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:LEI 数据 CC0 1.0 Universal,commercialAll=true 仅 LEI 数据范围,attributionRequired=false(CC0 无署名义务)']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'gleif-lei-records', kind: 'gleif-lei-records-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: false,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
