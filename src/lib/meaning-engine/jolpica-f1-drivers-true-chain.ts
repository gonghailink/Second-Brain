// 意义引擎第九十四门 Jolpica F1 车手真链总装核（CMD254·liudi-real-s1f1-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 driverId 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted:官方 Terms of Use 载 API freely available for
// non-commercial use,数据 CC BY-NC-SA 4.0,未经书面同意+商用许可
// 转售严格禁止,商用停报掌舵人),attributionRequired=true,
// 不冒充已售卖/已验收;
// totalResults=37 为 MRData.total 2026 赛季车手清单口径,样本为清单
// 前三条,非全部 F1 历史车手明细;样本只收 driverId/code/nationality/
// permanentNumber,不收姓名/出生日期/url。
// 真读 done=逐 driverId 官方 /ergast/f1/drivers/{id}.json 真抓 match 3/3,
// 不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateJolpicaCatalogCard, type JolpicaCatalogCard,
} from './jolpica-f1-drivers-catalog-card';
import {
  buildJolpicaSendJudgePack, judgeJolpicaBaweiInitial,
  type JolpicaSendJudgePack, type JolpicaBaweiDim,
} from './jolpica-f1-drivers-send-judge-pack';
import { judgeJolpicaBawei } from './jolpica-f1-drivers-bawei-verdict';
import {
  validateJolpicaTrueReadback, type JolpicaTrueReadback,
} from './jolpica-f1-drivers-true-readback';
import {
  validateJolpicaLicenseCheck, type JolpicaLicenseCheck,
} from './jolpica-f1-drivers-license-check';

export type JolpicaChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface JolpicaChainStage {
  stage: string; state: JolpicaChainStageState; evidence: string; pending: string | null;
}
export interface JolpicaChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: JolpicaBaweiDim[];
  commercialAll: false; attributionRequired: boolean; catalogSha256: string;
}
export interface JolpicaTrueChain {
  source: 'jolpica-f1-drivers'; kind: 'jolpica-f1-drivers-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: JolpicaChainStage[];
  sendJudgePack: JolpicaSendJudgePack;
  bawei: JolpicaChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface JolpicaTrueChainInput {
  catalog: JolpicaCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleJolpicaTrueChain(input: JolpicaTrueChainInput): JolpicaTrueChain {
  const card = validateJolpicaCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildJolpicaSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: JolpicaTrueReadback | null = input.readback === undefined
    ? null : validateJolpicaTrueReadback(card, input.readback);
  const lic: JolpicaLicenseCheck | null = input.license === undefined
    ? null : validateJolpicaLicenseCheck(sha, input.license);
  let bawei: JolpicaChainBawei;
  if (rb && lic) {
    const v = judgeJolpicaBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeJolpicaBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false;署名义务未核不假设
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('jolpica-f1-drivers true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: JolpicaChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(MRData.total 2026 赛季车手清单口径,样本清单前三条非全部 F1 历史车手明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-driver checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} entries=${rb.entries.map((e) => `${e.driverId}:${e.code}/${e.nationality}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 driverId 官方 /ergast/f1/drivers/{id}.json 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,API freely available for non-commercial use,数据 CC BY-NC-SA 4.0,未经书面同意+商用许可转售严格禁止,commercialAll=false,商用停报掌舵人,attributionRequired=true']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'jolpica-f1-drivers', kind: 'jolpica-f1-drivers-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
