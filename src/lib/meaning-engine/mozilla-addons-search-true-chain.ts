// 意义引擎第一百零一门 Mozilla Add-ons 浏览器扩展检索真链总装核（CMD254·liudi-real-s1f9-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 id 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,Mozilla Terms 不授予条款未明示的知识产权,
// 每件扩展许可由开发者自定,未给扩展目录数据一揽子商用再分发
// 声明),attributionRequired=false(未见明示署名要求,不垫数),
// 商用停报掌舵人,不冒充已售卖/已验收;totalResults=357 为
// count、q=climate&type=extension 查询口径,样本为第一页三条,
// 非全部扩展明细;样本只收 id/slug/name/type/averageDailyUsers,
// 不收 authors/description/current_version/icons。
// 真读 done=逐 slug 官方 /api/v5/addons/addon/{slug}/ 真抓
// match 3/3,清单复抓 sha 因签名链接轮换与目录卡不同已如实
// 登记,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateMozillaAddonsSearchCatalogCard, type MozillaAddonsSearchCatalogCard,
} from './mozilla-addons-search-catalog-card';
import {
  buildMozillaAddonsSearchSendJudgePack, judgeMozillaAddonsSearchBaweiInitial,
  type MozillaAddonsSearchSendJudgePack, type MozillaAddonsSearchBaweiDim,
} from './mozilla-addons-search-send-judge-pack';
import { judgeMozillaAddonsSearchBawei } from './mozilla-addons-search-bawei-verdict';
import {
  validateMozillaAddonsSearchTrueReadback, type MozillaAddonsSearchTrueReadback,
} from './mozilla-addons-search-true-readback';
import {
  validateMozillaAddonsSearchLicenseCheck, type MozillaAddonsSearchLicenseCheck,
} from './mozilla-addons-search-license-check';

export type MozillaAddonsSearchChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface MozillaAddonsSearchChainStage {
  stage: string; state: MozillaAddonsSearchChainStageState; evidence: string; pending: string | null;
}
export interface MozillaAddonsSearchChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: MozillaAddonsSearchBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface MozillaAddonsSearchTrueChain {
  source: 'mozilla-addons-search'; kind: 'mozilla-addons-search-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: number[];
  stages: MozillaAddonsSearchChainStage[];
  sendJudgePack: MozillaAddonsSearchSendJudgePack;
  bawei: MozillaAddonsSearchChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface MozillaAddonsSearchTrueChainInput {
  catalog: MozillaAddonsSearchCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleMozillaAddonsSearchTrueChain(
  input: MozillaAddonsSearchTrueChainInput,
): MozillaAddonsSearchTrueChain {
  const card = validateMozillaAddonsSearchCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildMozillaAddonsSearchSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: MozillaAddonsSearchTrueReadback | null = input.readback === undefined
    ? null : validateMozillaAddonsSearchTrueReadback(card, input.readback);
  const lic: MozillaAddonsSearchLicenseCheck | null = input.license === undefined
    ? null : validateMozillaAddonsSearchLicenseCheck(sha, input.license);
  let bawei: MozillaAddonsSearchChainBawei;
  if (rb && lic) {
    const v = judgeMozillaAddonsSearchBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeMozillaAddonsSearchBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false;署名义务未核不假设
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('mozilla-addons-search true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: MozillaAddonsSearchChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(count q=climate&type=extension 查询口径,样本第一页三条非全部扩展明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-slug checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} refetchSha differs by signed-link rotation honestly recorded entries=${rb.entries.map((e) => `${e.id}:${e.slug}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 slug 官方 /api/v5/addons/addon/{slug}/ 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(Mozilla Terms 不授予条款未明示知识产权,每件扩展许可由开发者自定,无一揽子商用再分发声明),attributionRequired=false,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'mozilla-addons-search', kind: 'mozilla-addons-search-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
