// 意义引擎第一百零六门 Maven Central 包检索真链总装核（CMD254·liudi-real-s6g8-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 id 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,Central ToS 载 Commercial Use of Central
// without express permission from Sonatype 属 Abusive Actions,
// scraping/mirroring 与 excessive consumption of artifacts or
// metadata 亦 barred,Materials 由发布开发者按 applicable
// license 许可,未给包目录数据一揽子商用再分发声明),
// attributionRequired=false(未见明示署名要求,不垫数),商用停报
// 掌舵人,不冒充已售卖/已验收;totalResults=126 为 numFound、
// q=weather 查询口径,样本为第一页三条,非全部包明细;
// 样本只收 id/groupId/artifactId/latestVersion/packaging/
// versionCount/repositoryId,不收 text/ec/timestamp。
// 真读 done=逐 g/a 官方 solrsearch 真抓 match 3/3,清单复抓
// totalResults/字节/三条身份与目录卡全等,复抓 sha 因响应头轮换
// 与目录卡不同(如实登记),不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateMavenSearchCatalogCard, type MavenSearchCatalogCard,
} from './maven-search-catalog-card';
import {
  buildMavenSearchSendJudgePack, judgeMavenSearchBaweiInitial,
  type MavenSearchSendJudgePack, type MavenSearchBaweiDim,
} from './maven-search-send-judge-pack';
import { judgeMavenSearchBawei } from './maven-search-bawei-verdict';
import {
  validateMavenSearchTrueReadback, type MavenSearchTrueReadback,
} from './maven-search-true-readback';
import {
  validateMavenSearchLicenseCheck, type MavenSearchLicenseCheck,
} from './maven-search-license-check';

export type MavenSearchChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface MavenSearchChainStage {
  stage: string; state: MavenSearchChainStageState; evidence: string; pending: string | null;
}
export interface MavenSearchChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: MavenSearchBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface MavenSearchTrueChain {
  source: 'maven-search'; kind: 'maven-search-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: MavenSearchChainStage[];
  sendJudgePack: MavenSearchSendJudgePack;
  bawei: MavenSearchChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface MavenSearchTrueChainInput {
  catalog: MavenSearchCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleMavenSearchTrueChain(
  input: MavenSearchTrueChainInput,
): MavenSearchTrueChain {
  const card = validateMavenSearchCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildMavenSearchSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: MavenSearchTrueReadback | null = input.readback === undefined
    ? null : validateMavenSearchTrueReadback(card, input.readback);
  const lic: MavenSearchLicenseCheck | null = input.license === undefined
    ? null : validateMavenSearchLicenseCheck(sha, input.license);
  let bawei: MavenSearchChainBawei;
  if (rb && lic) {
    const v = judgeMavenSearchBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeMavenSearchBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false;署名义务未核不假设
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('maven-search true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: MavenSearchChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(numFound q=weather 查询口径,样本第一页三条非全部包明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-id checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.id).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 g/a 官方 solrsearch 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(Central ToS 载 Commercial Use without express permission from Sonatype 属 Abusive Actions,scraping/mirroring 与 excessive metadata consumption 亦 barred,Materials 由发布开发者按 applicable license 许可,无一揽子商用再分发声明),attributionRequired=false,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'maven-search', kind: 'maven-search-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
