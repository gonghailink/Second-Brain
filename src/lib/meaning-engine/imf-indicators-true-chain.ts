// 意义引擎第一百三十六门 IMF 指标目录真链总装核（CMD254·liudi-real-s6k4-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与前三指标序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted:IMF Data 可下载/复制/衍生/发布/分发须准确署名
// IMF 为来源,任何潜在商用须邮件 copyright@imf.org 申请许可,停报掌舵人),
// attributionRequired=true 单列;
// 接口未给总数 totalResults=null 诚实不垫数(indicators 目录口径,
// 样本前三项 NGDP_RPCH/NGDPD/NGDPDPC 非全部指标明细);
// 样本只收 code/label/unit/dataset/source,不收 description/last-modified。
// 真读 done=复抓同字节同 sha+逐条 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateImfIndicatorsCatalogCard, type ImfIndicatorsCatalogCard,
} from './imf-indicators-catalog-card';
import {
  buildImfIndicatorsSendJudgePack, judgeImfIndicatorsBaweiInitial,
  type ImfIndicatorsSendJudgePack, type ImfIndicatorsBaweiDim,
} from './imf-indicators-send-judge-pack';
import { judgeImfIndicatorsBawei } from './imf-indicators-bawei-verdict';
import {
  validateImfIndicatorsTrueReadback, type ImfIndicatorsTrueReadback,
} from './imf-indicators-true-readback';
import {
  validateImfIndicatorsLicenseCheck, type ImfIndicatorsLicenseCheck,
} from './imf-indicators-license-check';

export type ImfIndicatorsChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface ImfIndicatorsChainStage {
  stage: string; state: ImfIndicatorsChainStageState; evidence: string; pending: string | null;
}
export interface ImfIndicatorsChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: ImfIndicatorsBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface ImfIndicatorsTrueChain {
  source: 'imf-indicators'; kind: 'imf-indicators-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: ImfIndicatorsChainStage[];
  sendJudgePack: ImfIndicatorsSendJudgePack;
  bawei: ImfIndicatorsChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface ImfIndicatorsTrueChainInput {
  catalog: ImfIndicatorsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleImfIndicatorsTrueChain(
  input: ImfIndicatorsTrueChainInput,
): ImfIndicatorsTrueChain {
  const card = validateImfIndicatorsCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildImfIndicatorsSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: ImfIndicatorsTrueReadback | null = input.readback === undefined
    ? null : validateImfIndicatorsTrueReadback(card, input.readback);
  const lic: ImfIndicatorsLicenseCheck | null = input.license === undefined
    ? null : validateImfIndicatorsLicenseCheck(sha, input.license);
  let bawei: ImfIndicatorsChainBawei;
  if (rb && lic) {
    const v = judgeImfIndicatorsBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeImfIndicatorsBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('imf-indicators true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: ImfIndicatorsChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=null(接口未给总数不垫数,indicators 目录口径,样本前三项非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=null refetchBytes=${rb.refetchBytes} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.code).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false,IMF Data 分发须准确署名 IMF 为来源,任何潜在商用须邮件 copyright@imf.org 申请许可停报掌舵人,attributionRequired=true,非无条件']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'imf-indicators', kind: 'imf-indicators-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
