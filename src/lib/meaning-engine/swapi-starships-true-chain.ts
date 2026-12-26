// 意义引擎第一百零七门 SWAPI 星舰检索真链总装核（CMD254·liudi-real-s1g8-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 id 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,项目 open source carries a BSD licence、Star Wars
// 及相关名称 copyright Lucasfilm ltd、数据 freely collected from open
// sources such as Wookieepedia,未给星舰目录数据一揽子商用再分发声明),
// attributionRequired=true(BSD 版权声明保留),商用停报掌舵人,
// 不冒充已售卖/已验收;totalResults=15 为 count、search=star 查询口径,
// 样本为第一页前三条,非全部星舰明细;样本只收
// id/name/model/manufacturer/starshipClass/hyperdriveRating,
// 不收 pilots/films/cost/crew/passengers。真读 done=逐 id 官方
// /api/starships/{id}/ 真抓 match 3/3,清单复抓 sha 与目录卡全等,
// 不等于 gw 送判已回。chainClosed 只在 delivered+八维pass+真读done
// 全齐才 true,未真送达前恒 false,不垫数、不自销账。
import {
  validateSwapiStarshipsCatalogCard, type SwapiStarshipsCatalogCard,
} from './swapi-starships-catalog-card';
import {
  buildSwapiStarshipsSendJudgePack, judgeSwapiStarshipsBaweiInitial,
  type SwapiStarshipsSendJudgePack, type SwapiStarshipsBaweiDim,
} from './swapi-starships-send-judge-pack';
import { judgeSwapiStarshipsBawei } from './swapi-starships-bawei-verdict';
import {
  validateSwapiStarshipsTrueReadback, type SwapiStarshipsTrueReadback,
} from './swapi-starships-true-readback';
import {
  validateSwapiStarshipsLicenseCheck, type SwapiStarshipsLicenseCheck,
} from './swapi-starships-license-check';

export type SwapiStarshipsChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface SwapiStarshipsChainStage {
  stage: string; state: SwapiStarshipsChainStageState; evidence: string; pending: string | null;
}
export interface SwapiStarshipsChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: SwapiStarshipsBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface SwapiStarshipsTrueChain {
  source: 'swapi-starships'; kind: 'swapi-starships-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: SwapiStarshipsChainStage[];
  sendJudgePack: SwapiStarshipsSendJudgePack;
  bawei: SwapiStarshipsChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface SwapiStarshipsTrueChainInput {
  catalog: SwapiStarshipsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleSwapiStarshipsTrueChain(
  input: SwapiStarshipsTrueChainInput,
): SwapiStarshipsTrueChain {
  const card = validateSwapiStarshipsCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildSwapiStarshipsSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: SwapiStarshipsTrueReadback | null = input.readback === undefined
    ? null : validateSwapiStarshipsTrueReadback(card, input.readback);
  const lic: SwapiStarshipsLicenseCheck | null = input.license === undefined
    ? null : validateSwapiStarshipsLicenseCheck(sha, input.license);
  let bawei: SwapiStarshipsChainBawei;
  if (rb && lic) {
    const v = judgeSwapiStarshipsBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeSwapiStarshipsBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false;署名义务未核不假设
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('swapi-starships true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: SwapiStarshipsChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(count search=star 查询口径,样本第一页前三条非全部星舰明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-id checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.id).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 id 官方 /api/starships/{id}/ 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(项目 BSD licence、Star Wars 名称 copyright Lucasfilm ltd、数据源 Wookieepedia,无一揽子商用再分发声明),attributionRequired=true(BSD 版权声明保留),商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'swapi-starships', kind: 'swapi-starships-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
