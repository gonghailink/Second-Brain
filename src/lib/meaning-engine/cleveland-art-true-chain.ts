// 意义引擎第二十八门 Cleveland Museum of Art 真链总装核（CMD254·liudi-real-s3al-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 accessionNumber 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=true 单列
// (仅本源 Open Access CC0 范围:高清图像与馆藏数据无版权/许可限制、
// 数据集 unrestricted commercial and noncommercial use,引用仅感谢
// 非强制 attributionRequired=false;CMA 商标不含、须事先批准,
// CC0 非全部馆藏,不冒充已售卖/已验收);
// totalResults=41906 为 info.total has_image=1 查询口径,非全部馆藏;
// 样本 3 条全 American Painting and Sculpture、share_license_status=CC0。
// 真读 done=逐 id 官方真抓全字段 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,pending 清单逐项列明,不垫数、不自销账。
import { validateClevelandArtCatalogCard, type ClevelandArtCatalogCard } from './cleveland-art-catalog-card';
import {
  buildClevelandArtSendJudgePack, judgeClevelandArtBaweiInitial,
  type ClevelandArtSendJudgePack, type ClevelandArtBaweiDim,
} from './cleveland-art-send-judge-pack';
import { judgeClevelandArtBawei } from './cleveland-art-bawei-verdict';
import { validateClevelandArtTrueReadback, type ClevelandArtTrueReadback } from './cleveland-art-true-readback';
import { validateClevelandArtLicenseCheck, type ClevelandArtLicenseCheck } from './cleveland-art-license-check';

export type ClevelandArtChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface ClevelandArtChainStage {
  stage: string; state: ClevelandArtChainStageState; evidence: string; pending: string | null;
}
export interface ClevelandArtChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: ClevelandArtBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface ClevelandArtTrueChain {
  source: 'cleveland-museum-of-art'; kind: 'cleveland-art-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: ClevelandArtChainStage[];
  sendJudgePack: ClevelandArtSendJudgePack;
  bawei: ClevelandArtChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface ClevelandArtTrueChainInput {
  catalog: ClevelandArtCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleClevelandArtTrueChain(input: ClevelandArtTrueChainInput): ClevelandArtTrueChain {
  const card = validateClevelandArtCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildClevelandArtSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: ClevelandArtTrueReadback | null = input.readback === undefined
    ? null : validateClevelandArtTrueReadback(card, input.readback);
  const lic: ClevelandArtLicenseCheck | null = input.license === undefined
    ? null : validateClevelandArtLicenseCheck(sha, input.license);
  let bawei: ClevelandArtChainBawei;
  if (rb && lic) {
    const v = judgeClevelandArtBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeClevelandArtBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:初判 commercialAll=false,许可核后 true(本源CC0),署名恒须
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('cleveland-art true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: ClevelandArtChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(info.total has_image=1查询口径非全部馆藏) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-id refetch checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} accessions=${rb.entries.map((e) => e.accessionNumber).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 id 官方真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:CMA Open Access CC0,commercialAll=true 仅指本源 CC0 范围(非全部馆藏),引用非强制,CMA 商标不含须事先批准,不冒充已售卖/已验收']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'cleveland-museum-of-art', kind: 'cleveland-art-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
