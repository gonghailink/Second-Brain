// 意义引擎第九十七门 PokéAPI 宝可梦物种真链总装核（CMD254·liudi-real-s2e3-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 id 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted:BSD 式软件许可再分发须保留版权声明,Pokémon 及
// 角色名是 Nintendo 商标,官网未给数据一揽子商用再分发声明,商用停报
// 掌舵人),attributionRequired=true,不冒充已售卖/已验收;
// totalResults=1351 为 count 字段 pokemon 清单口径,样本为清单前三条,
// 非全部宝可梦明细;样本只收 id/name,不收 url/next/previous。
// 真读 done=逐 id 官方 /api/v2/pokemon/{id}/ 真抓 match 3/3,
// 不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validatePokeapiPokemonCatalogCard, type PokeapiPokemonCatalogCard,
} from './pokeapi-pokemon-catalog-card';
import {
  buildPokeapiPokemonSendJudgePack, judgePokeapiPokemonBaweiInitial,
  type PokeapiPokemonSendJudgePack, type PokeapiPokemonBaweiDim,
} from './pokeapi-pokemon-send-judge-pack';
import { judgePokeapiBawei } from './pokeapi-pokemon-bawei-verdict';
import {
  validatePokeapiTrueReadback, type PokeapiTrueReadback,
} from './pokeapi-pokemon-true-readback';
import {
  validatePokeapiLicenseCheck, type PokeapiLicenseCheck,
} from './pokeapi-pokemon-license-check';

export type PokeapiChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface PokeapiChainStage {
  stage: string; state: PokeapiChainStageState; evidence: string; pending: string | null;
}
export interface PokeapiChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: PokeapiPokemonBaweiDim[];
  commercialAll: false; attributionRequired: boolean; catalogSha256: string;
}
export interface PokeapiTrueChain {
  source: 'pokeapi-pokemon'; kind: 'pokeapi-pokemon-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: number[];
  stages: PokeapiChainStage[];
  sendJudgePack: PokeapiPokemonSendJudgePack;
  bawei: PokeapiChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface PokeapiTrueChainInput {
  catalog: PokeapiPokemonCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assemblePokeapiTrueChain(input: PokeapiTrueChainInput): PokeapiTrueChain {
  const card = validatePokeapiPokemonCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildPokeapiPokemonSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: PokeapiTrueReadback | null = input.readback === undefined
    ? null : validatePokeapiTrueReadback(card, input.readback);
  const lic: PokeapiLicenseCheck | null = input.license === undefined
    ? null : validatePokeapiLicenseCheck(sha, input.license);
  let bawei: PokeapiChainBawei;
  if (rb && lic) {
    const v = judgePokeapiBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgePokeapiPokemonBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false;署名义务未核不假设
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('pokeapi-pokemon true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: PokeapiChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(count 字段 pokemon 清单口径,样本清单前三条非全部宝可梦明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-id checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} entries=${rb.entries.map((e) => `${e.id}:${e.name}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 id 官方 /api/v2/pokemon/{id}/ 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,BSD 式软件许可再分发须保留版权声明,Pokémon 及角色名是 Nintendo 商标,未给数据一揽子商用再分发声明,commercialAll=false,商用停报掌舵人,attributionRequired=true']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'pokeapi-pokemon', kind: 'pokeapi-pokemon-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
