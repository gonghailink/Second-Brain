// 意义引擎第一百九十九门 Chuck Norris 笑话分类真链总装核
// (CMD254·liudi-real-s2m66-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(animal / career / celebrity)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;许可 checked-restricted
// (free JSON API 明示 free forever 但无数据许可/再分发授权,legal
// disclaimer 明示与 Chuck Norris 无隶属、商标/版权归各自所有者、
// 材料仅供幽默娱乐讽刺,无 blanket 商用数据许可;机构
// chucknorris.io by Mathias Schilling,非官方 Chuck Norris 源),
// commercialAll=false、attributionRequired=false,商用停报掌舵人;
// 裸数组未给总数字段 totalResults=null 不垫数,本次实查返回 16 个
// 分类、样本前三非全部明细,/jokes/categories 口径非笑话全集;
// 样本只收 category,不收笑话正文/icon_url/url 明细。
// 真读 done=复抓同字节 149B+sha 全等无漂移+category match 3/3,
// 不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateChucknorrisCategoriesCatalogCard, type ChucknorrisCategoriesCatalogCard,
} from './chucknorris-categories-catalog-card';
import {
  buildChucknorrisCategoriesSendJudgePack, judgeChucknorrisCategoriesBaweiInitial,
  type ChucknorrisCategoriesSendJudgePack, type ChucknorrisCategoriesBaweiDim,
} from './chucknorris-categories-send-judge-pack';
import { judgeChucknorrisCategoriesBawei } from './chucknorris-categories-bawei-verdict';
import {
  validateChucknorrisCategoriesTrueReadback, type ChucknorrisCategoriesTrueReadback,
} from './chucknorris-categories-true-readback';
import {
  validateChucknorrisCategoriesLicenseCheck, type ChucknorrisCategoriesLicenseCheck,
} from './chucknorris-categories-license-check';

export type ChucknorrisCategoriesChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface ChucknorrisCategoriesChainStage {
  stage: string; state: ChucknorrisCategoriesChainStageState; evidence: string; pending: string | null;
}
export interface ChucknorrisCategoriesChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: ChucknorrisCategoriesBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface ChucknorrisCategoriesTrueChain {
  source: 'chucknorris-categories'; kind: 'chucknorris-categories-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: ChucknorrisCategoriesChainStage[];
  sendJudgePack: ChucknorrisCategoriesSendJudgePack;
  bawei: ChucknorrisCategoriesChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface ChucknorrisCategoriesTrueChainInput {
  catalog: ChucknorrisCategoriesCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleChucknorrisCategoriesTrueChain(
  input: ChucknorrisCategoriesTrueChainInput,
): ChucknorrisCategoriesTrueChain {
  const card = validateChucknorrisCategoriesCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildChucknorrisCategoriesSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: ChucknorrisCategoriesTrueReadback | null = input.readback === undefined
    ? null : validateChucknorrisCategoriesTrueReadback(card, input.readback);
  const lic: ChucknorrisCategoriesLicenseCheck | null = input.license === undefined
    ? null : validateChucknorrisCategoriesLicenseCheck(sha, input.license);
  let bawei: ChucknorrisCategoriesChainBawei;
  if (rb && lic) {
    const v = judgeChucknorrisCategoriesBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeChucknorrisCategoriesBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('chucknorris-categories true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: ChucknorrisCategoriesChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(裸数组未给总数字段不垫数,本次实查返回16个分类、样本前三非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.category).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,free API 但无数据许可/再分发授权,与 Chuck Norris 无隶属、仅讽刺娱乐,无 blanket 商用数据许可,commercialAll=false attributionRequired=false,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'chucknorris-categories', kind: 'chucknorris-categories-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
