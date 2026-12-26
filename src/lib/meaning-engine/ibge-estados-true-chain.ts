// 意义引擎第七十六门 IBGE 巴西州目录真链总装核（CMD254·liudi-real-s2c1-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 sigla 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted:官方页未见 public-domain 或一揽子商用再分发
// 声明,商用停报掌舵人),attributionRequired=false(未见署名义务声明),
// 不冒充已售卖/已验收;totalResults=27 为 localidades/estados 数组
// 长度巴西联邦州清单口径,样本为前三条,非全部州条文明细;样本不收
// municipios 明细。真读 done=逐 id 真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateIbgeEstadosCatalogCard,
  type IbgeEstadosCatalogCard,
} from './ibge-estados-catalog-card';
import {
  buildIbgeEstadosSendJudgePack, judgeIbgeEstadosBaweiInitial,
  type IbgeEstadosSendJudgePack, type IbgeEstadosBaweiDim,
} from './ibge-estados-send-judge-pack';
import { judgeIbgeEstadosBawei } from './ibge-estados-bawei-verdict';
import {
  validateIbgeEstadosTrueReadback, type IbgeEstadosTrueReadback,
} from './ibge-estados-true-readback';
import {
  validateIbgeEstadosLicenseCheck, type IbgeEstadosLicenseCheck,
} from './ibge-estados-license-check';

export type IbgeEstadosChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface IbgeEstadosChainStage {
  stage: string; state: IbgeEstadosChainStageState; evidence: string; pending: string | null;
}
export interface IbgeEstadosChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: IbgeEstadosBaweiDim[];
  commercialAll: false; attributionRequired: false; catalogSha256: string;
}
export interface IbgeEstadosTrueChain {
  source: 'ibge-estados'; kind: 'ibge-estados-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: IbgeEstadosChainStage[];
  sendJudgePack: IbgeEstadosSendJudgePack;
  bawei: IbgeEstadosChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: false;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface IbgeEstadosTrueChainInput {
  catalog: IbgeEstadosCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleIbgeEstadosTrueChain(input: IbgeEstadosTrueChainInput): IbgeEstadosTrueChain {
  const card = validateIbgeEstadosCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildIbgeEstadosSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: IbgeEstadosTrueReadback | null = input.readback === undefined
    ? null : validateIbgeEstadosTrueReadback(card, input.readback);
  const lic: IbgeEstadosLicenseCheck | null = input.license === undefined
    ? null : validateIbgeEstadosLicenseCheck(sha, input.license);
  let bawei: IbgeEstadosChainBawei;
  if (rb && lic) {
    const v = judgeIbgeEstadosBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeIbgeEstadosBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,attributionRequired=false 不假设
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('ibge-estados true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: IbgeEstadosChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(localidades/estados 数组长度巴西联邦州清单口径,样本前三条非全部州条文明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-id checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults}(未漂移) entries=${rb.entries.map((e) => `${e.id}:${e.sigla}:${e.name}:${e.regionSigla}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 id 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,官方页未见 public-domain 或一揽子商用再分发声明,commercialAll=false,商用停报掌舵人,attributionRequired=false']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'ibge-estados', kind: 'ibge-estados-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: false,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
