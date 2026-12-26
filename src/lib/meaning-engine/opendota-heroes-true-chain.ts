// 意义引擎第一百零八门 OpenDota 英雄名录真链总装核（CMD254·liudi-real-s6h3-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 id 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,odota/core 官方仓 MIT License 为软件许可、
// raw data comes from the WebAPI provided by Valve,未给英雄名录数据
// 一揽子商用再分发声明),attributionRequired=true(MIT 版权声明保留),
// 商用停报掌舵人,不冒充已售卖/已验收;totalResults=128 为返回数组
// 长度、全英雄名录口径,样本为清单前三条,非全部英雄明细;样本只收
// id/name/localizedName/primaryAttr/attackType/legs,不收 roles。
// 真读 done=官方 /api/constants/heroes 按 id 键核 match 3/3(逐 id
// /api/constants/heroes/{id} 探针 404 如实留痕不绕),清单复抓 sha
// 与目录卡全等,不等于 gw 送判已回。chainClosed 只在 delivered+
// 八维pass+真读done 全齐才 true,未真送达前恒 false,不垫数、不自销账。
import {
  validateOpendotaHeroesCatalogCard, type OpendotaHeroesCatalogCard,
} from './opendota-heroes-catalog-card';
import {
  buildOpendotaHeroesSendJudgePack, judgeOpendotaHeroesBaweiInitial,
  type OpendotaHeroesSendJudgePack, type OpendotaHeroesBaweiDim,
} from './opendota-heroes-send-judge-pack';
import { judgeOpendotaHeroesBawei } from './opendota-heroes-bawei-verdict';
import {
  validateOpendotaHeroesTrueReadback, type OpendotaHeroesTrueReadback,
} from './opendota-heroes-true-readback';
import {
  validateOpendotaHeroesLicenseCheck, type OpendotaHeroesLicenseCheck,
} from './opendota-heroes-license-check';

export type OpendotaHeroesChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface OpendotaHeroesChainStage {
  stage: string; state: OpendotaHeroesChainStageState; evidence: string; pending: string | null;
}
export interface OpendotaHeroesChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: OpendotaHeroesBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface OpendotaHeroesTrueChain {
  source: 'opendota-heroes'; kind: 'opendota-heroes-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: number[];
  stages: OpendotaHeroesChainStage[];
  sendJudgePack: OpendotaHeroesSendJudgePack;
  bawei: OpendotaHeroesChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface OpendotaHeroesTrueChainInput {
  catalog: OpendotaHeroesCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleOpendotaHeroesTrueChain(
  input: OpendotaHeroesTrueChainInput,
): OpendotaHeroesTrueChain {
  const card = validateOpendotaHeroesCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildOpendotaHeroesSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: OpendotaHeroesTrueReadback | null = input.readback === undefined
    ? null : validateOpendotaHeroesTrueReadback(card, input.readback);
  const lic: OpendotaHeroesLicenseCheck | null = input.license === undefined
    ? null : validateOpendotaHeroesLicenseCheck(sha, input.license);
  let bawei: OpendotaHeroesChainBawei;
  if (rb && lic) {
    const v = judgeOpendotaHeroesBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeOpendotaHeroesBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false;署名义务未核不假设
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('opendota-heroes true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: OpendotaHeroesChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(返回数组长度全名录口径,样本清单前三条非全部英雄明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `constants-key checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.id).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方 /api/constants/heroes 按 id 键核真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(odota/core MIT 为软件许可、raw data 来自 Valve WebAPI,无一揽子商用再分发声明),attributionRequired=true(MIT 版权声明保留),商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'opendota-heroes', kind: 'opendota-heroes-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
