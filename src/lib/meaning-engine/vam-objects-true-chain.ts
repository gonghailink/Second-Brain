// 意义引擎第七十五门 V&A 博物馆藏品搜索真链总装核（CMD254·liudi-real-s3bz-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 systemNumber 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted:V&A 网站条款第9节仅许非商用个人/教育用途,
// 商用须联系 V&A Images,9.3 禁售/转供 API、缓存不超四周,无一揽子
// 商用再分发,商用停报掌舵人),attributionRequired=false(第9节无
// 署名义务声明);totalResults=476 为 info.record_count 精确计数、
// q=climate 查询口径,样本为第一页三条,非全部藏品明细;样本不收
// 图片与地点明细。
// 真读 done=逐 systemNumber 官方 object 复抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateVamCatalogCard,
  type VamCatalogCard,
} from './vam-objects-catalog-card';
import {
  buildVamSendJudgePack, judgeVamBaweiInitial,
  type VamSendJudgePack, type VamBaweiDim,
} from './vam-objects-send-judge-pack';
import { judgeVamBawei } from './vam-objects-bawei-verdict';
import {
  validateVamTrueReadback,
  type VamTrueReadback,
} from './vam-objects-true-readback';
import {
  validateVamLicenseCheck,
  type VamLicenseCheck,
} from './vam-objects-license-check';

export type VamChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface VamChainStage {
  stage: string; state: VamChainStageState; evidence: string; pending: string | null;
}
export interface VamChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: VamBaweiDim[];
  commercialAll: false; attributionRequired: false; catalogSha256: string;
}
export interface VamTrueChain {
  source: 'vam-objects'; kind: 'vam-objects-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: VamChainStage[];
  sendJudgePack: VamSendJudgePack;
  bawei: VamChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: false;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface VamTrueChainInput {
  catalog: VamCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleVamTrueChain(input: VamTrueChainInput): VamTrueChain {
  const card = validateVamCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildVamSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: VamTrueReadback | null = input.readback === undefined
    ? null : validateVamTrueReadback(card, input.readback);
  const lic: VamLicenseCheck | null = input.license === undefined
    ? null : validateVamLicenseCheck(sha, input.license);
  let bawei: VamChainBawei;
  if (rb && lic) {
    const v = judgeVamBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeVamBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,署名义务恒 false
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('vam-objects true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: VamChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(info.record_count 精确计数 q=climate 查询口径,样本第一页三条非全部藏品明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `official-refetch checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults}(未漂移) objects=${rb.entries.map((e) => `${e.systemNumber}:${e.accessionNumber}:${e.objectType}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 systemNumber 官方 object 复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,V&A 网站条款第9节仅许非商用个人/教育用途,商用须联系 V&A Images,9.3 禁售/转供 API 且缓存不超四周,commercialAll=false,attributionRequired=false,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'vam-objects', kind: 'vam-objects-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: false,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
