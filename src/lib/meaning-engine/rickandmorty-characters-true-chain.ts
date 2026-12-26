// 意义引擎第一百一十门 Rick and Morty 角色名录真链总装核（CMD254·liudi-real-s1h3-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 id 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,官方 about 载 This API is open source and uses
// a BSD license,但 Rick and Morty 由 Justin Roiland 与 Dan Harmon 为
// Adult Swim 创作、data and images used without claim of ownership
// and belong to their respective owners,官方仓 LICENSE.md 为 BSD
// 软件许可 Copyright (c) 2018, Axel Fuhrmann 须保留版权声明,未给
// 角色名录数据一揽子商用再分发声明,商用停报掌舵人),
// attributionRequired=true;totalResults=826 为 info.count 全部角色
// 口径,样本为第一页前三条,非全部角色明细;样本只收
// id/name/status/species/gender,不收 origin/location/image/episode/
// url/created/type。真读 done=逐 id 官方 /api/character/{id} 真抓
// match 3/3,清单复抓 sha 与目录卡全等,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真
// 送达前恒 false,不垫数、不自销账。
import {
  validateRickAndMortyCharactersCatalogCard, type RickAndMortyCharactersCatalogCard,
} from './rickandmorty-characters-catalog-card';
import {
  buildRickAndMortyCharactersSendJudgePack, judgeRickAndMortyCharactersBaweiInitial,
  type RickAndMortyCharactersSendJudgePack, type RickAndMortyCharactersBaweiDim,
} from './rickandmorty-characters-send-judge-pack';
import { judgeRickAndMortyCharactersBawei } from './rickandmorty-characters-bawei-verdict';
import {
  validateRickAndMortyCharactersTrueReadback, type RickAndMortyCharactersTrueReadback,
} from './rickandmorty-characters-true-readback';
import {
  validateRickAndMortyCharactersLicenseCheck, type RickAndMortyCharactersLicenseCheck,
} from './rickandmorty-characters-license-check';

export type RickAndMortyCharactersChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface RickAndMortyCharactersChainStage {
  stage: string; state: RickAndMortyCharactersChainStageState; evidence: string; pending: string | null;
}
export interface RickAndMortyCharactersChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: RickAndMortyCharactersBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface RickAndMortyCharactersTrueChain {
  source: 'rickandmorty-characters'; kind: 'rickandmorty-characters-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: number[];
  stages: RickAndMortyCharactersChainStage[];
  sendJudgePack: RickAndMortyCharactersSendJudgePack;
  bawei: RickAndMortyCharactersChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface RickAndMortyCharactersTrueChainInput {
  catalog: RickAndMortyCharactersCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleRickAndMortyCharactersTrueChain(
  input: RickAndMortyCharactersTrueChainInput,
): RickAndMortyCharactersTrueChain {
  const card = validateRickAndMortyCharactersCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildRickAndMortyCharactersSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: RickAndMortyCharactersTrueReadback | null = input.readback === undefined
    ? null : validateRickAndMortyCharactersTrueReadback(card, input.readback);
  const lic: RickAndMortyCharactersLicenseCheck | null = input.license === undefined
    ? null : validateRickAndMortyCharactersLicenseCheck(sha, input.license);
  let bawei: RickAndMortyCharactersChainBawei;
  if (rb && lic) {
    const v = judgeRickAndMortyCharactersBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeRickAndMortyCharactersBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false;署名义务未核不假设
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('rickandmorty-characters true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: RickAndMortyCharactersChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(info.count 全部角色口径,样本第一页前三条非全部角色明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-id checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.id).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 id 官方 /api/character/{id} 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(BSD 软件许可,数据与图片权利归各自权利人,无一揽子商用再分发声明,商用停报掌舵人),attributionRequired=true(BSD 版权声明保留)']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'rickandmorty-characters', kind: 'rickandmorty-characters-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
