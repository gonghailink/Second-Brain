// 意义引擎第一百九十一门 MangaDex 漫画目录真链总装核
// (CMD254·liudi-real-s6k63-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(dc07afaa / c3013005 / 510f29a8)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;许可 checked-restricted
// (官方 API 文档 Acceptable Usage Policy:MUST credit MangaDex、
// 读章节须 credit scanlation groups 并 honor removal requests、
// CANNOT run ads or paid services、must not be profiting、nor sell
// access to anything provided by the MangaDex API;Limitations 页
// 明示 MangaDex is a non-profit service;无 blanket 商用再分发许可),
// commercialAll=false、attributionRequired=true,商用停报掌舵人;
// 接口 total=96113 为漫画集合口径 totalResults=96113 明标、
// 非全部明细,本次实查返回 3 部、样本前三非全部明细;样本只收
// id/title/status,不收 altTitles/description/tags 明细。
// 真读 done=复抓 /manga?limit=3 11410B total=96113 与目录卡全等,
// 列表 live drift 如实登记:目录前三 dc07/c301/510f,复抓前三
// dc07/b700(Phantom Busters)/c301,列表内 match 2/3、510f 被新
// 条目挤出前三;逐 id 复抓 /manga/{id} id/title/status match 3/3,
// 不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateMangaDexMangaCatalogCard, type MangaDexMangaCatalogCard,
} from './mangadex-manga-catalog-card';
import {
  buildMangaDexMangaSendJudgePack, judgeMangaDexMangaBaweiInitial,
  type MangaDexMangaSendJudgePack, type MangaDexMangaBaweiDim,
} from './mangadex-manga-send-judge-pack';
import { judgeMangaDexMangaBawei } from './mangadex-manga-bawei-verdict';
import {
  validateMangaDexMangaTrueReadback, type MangaDexMangaTrueReadback,
} from './mangadex-manga-true-readback';
import {
  validateMangaDexMangaLicenseCheck, type MangaDexMangaLicenseCheck,
} from './mangadex-manga-license-check';

export type MangaDexMangaChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface MangaDexMangaChainStage {
  stage: string; state: MangaDexMangaChainStageState; evidence: string; pending: string | null;
}
export interface MangaDexMangaChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: MangaDexMangaBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface MangaDexMangaTrueChain {
  source: 'mangadex-manga'; kind: 'mangadex-manga-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: MangaDexMangaChainStage[];
  sendJudgePack: MangaDexMangaSendJudgePack;
  bawei: MangaDexMangaChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface MangaDexMangaTrueChainInput {
  catalog: MangaDexMangaCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleMangaDexMangaTrueChain(
  input: MangaDexMangaTrueChainInput,
): MangaDexMangaTrueChain {
  const card = validateMangaDexMangaCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildMangaDexMangaSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: MangaDexMangaTrueReadback | null = input.readback === undefined
    ? null : validateMangaDexMangaTrueReadback(card, input.readback);
  const lic: MangaDexMangaLicenseCheck | null = input.license === undefined
    ? null : validateMangaDexMangaLicenseCheck(sha, input.license);
  let bawei: MangaDexMangaChainBawei;
  if (rb && lic) {
    const v = judgeMangaDexMangaBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeMangaDexMangaBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('mangadex-manga true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: MangaDexMangaChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=96113(接口 total 漫画集合口径明标、非全部明细,本次实查返回 3 部、样本前三非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} listMatchCount=${rb.listMatchCount}/3 list live drift (510f displaced by Phantom Busters in top3) trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => `${e.id}|${e.title}|${e.status}`).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,Acceptable Usage Policy MUST credit MangaDex、CANNOT run ads or paid services、must not profit,无 blanket 商用再分发许可,commercialAll=false attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'mangadex-manga', kind: 'mangadex-manga-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
