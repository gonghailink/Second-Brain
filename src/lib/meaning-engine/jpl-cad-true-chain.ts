// 意义引擎第七十门 NASA/JPL 小行星近距离接近 CAD 真链总装核（CMD254·liudi-real-s1c6-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 designation 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted:NASA 媒体使用指南载 NASA 内容在美国一般不受
// 版权保护、可用于教育或信息目的,NASA 徽记/标志/标识不在公共领域
// 且排除在外,CAD 数据无一揽子商用再分发假设,商用停报掌舵人),
// attributionRequired=false(未见署名义务声明),不冒充已售卖/已验收;
// totalResults=31 为 cad.api?limit=3 默认查询窗近距离接近记录口径,
// 样本为前三条,非全部接近明细;样本不收轨道不确定度明细。
// 真读 done=逐 designation 真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateJplCadCatalogCard,
  type JplCadCatalogCard,
} from './jpl-cad-catalog-card';
import {
  buildJplCadSendJudgePack, judgeJplCadBaweiInitial,
  type JplCadSendJudgePack, type JplCadBaweiDim,
} from './jpl-cad-send-judge-pack';
import { judgeJplCadBawei } from './jpl-cad-bawei-verdict';
import {
  validateJplCadTrueReadback, type JplCadTrueReadback,
} from './jpl-cad-true-readback';
import {
  validateJplCadLicenseCheck, type JplCadLicenseCheck,
} from './jpl-cad-license-check';

export type JplCadChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface JplCadChainStage {
  stage: string; state: JplCadChainStageState; evidence: string; pending: string | null;
}
export interface JplCadChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: JplCadBaweiDim[];
  commercialAll: false; attributionRequired: false; catalogSha256: string;
}
export interface JplCadTrueChain {
  source: 'jpl-cad'; kind: 'jpl-cad-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: JplCadChainStage[];
  sendJudgePack: JplCadSendJudgePack;
  bawei: JplCadChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: false;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface JplCadTrueChainInput {
  catalog: JplCadCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleJplCadTrueChain(input: JplCadTrueChainInput): JplCadTrueChain {
  const card = validateJplCadCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildJplCadSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: JplCadTrueReadback | null = input.readback === undefined
    ? null : validateJplCadTrueReadback(card, input.readback);
  const lic: JplCadLicenseCheck | null = input.license === undefined
    ? null : validateJplCadLicenseCheck(sha, input.license);
  let bawei: JplCadChainBawei;
  if (rb && lic) {
    const v = judgeJplCadBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeJplCadBaweiInitial(card);
    bawei = {
      verdict: v.verdict === 'fail' ? 'fail' : 'pending',
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,attributionRequired=false(未见署名义务声明)
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('jpl-cad true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: JplCadChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(cad.api?limit=3 默认查询窗近距离接近记录口径,样本前三条非全部接近明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-designation checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} labels=${rb.entries.map((e) => `${e.designation}:${e.closeApproachDate}:${e.distanceAu}AU`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 designation 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,NASA 内容在美国一般不受版权保护、可用于教育或信息目的,徽记/标志/标识排除在外,CAD 数据无一揽子商用再分发假设,commercialAll=false,商用停报掌舵人,attributionRequired=false']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'jpl-cad', kind: 'jpl-cad-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: false,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
