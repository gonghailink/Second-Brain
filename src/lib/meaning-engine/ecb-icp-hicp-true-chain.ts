// 意义引擎第一百七十六门 ECB 欧元区 HICP 通胀真链总装核
// (CMD254·liudi-real-s6k43-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(2025-08:2 / 2025-09:2.2 / 2025-10:2.1)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,官方 Disclaimer & Copyright 页:直接取得信息
// 可免费使用须准确呈现且引 ECB 为源,售卖文件须告知买家可官网免费
// 取得、修改须明示,售卖告知条件未清不假设 blanket 商用再分发,
// 商用停报掌舵人),attributionRequired=true;
// 接口返回 2025-08..2025-12 区间 5 个月度观测,totalResults=5
// 明标区间口径、非 ECB 数据全集,样本前三非全部明细;样本只收
// period/value,不收 attributes 明细。
// 真读 done=复抓同字节 4208B+sha 全等无漂移+period/value
// match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateEcbIcpHicpCatalogCard, type EcbIcpHicpCatalogCard,
} from './ecb-icp-hicp-catalog-card';
import {
  buildEcbIcpHicpSendJudgePack, judgeEcbIcpHicpBaweiInitial,
  type EcbIcpHicpSendJudgePack, type EcbIcpHicpBaweiDim,
} from './ecb-icp-hicp-send-judge-pack';
import { judgeEcbIcpHicpBawei } from './ecb-icp-hicp-bawei-verdict';
import {
  validateEcbIcpHicpTrueReadback, type EcbIcpHicpTrueReadback,
} from './ecb-icp-hicp-true-readback';
import {
  validateEcbIcpHicpLicenseCheck, type EcbIcpHicpLicenseCheck,
} from './ecb-icp-hicp-license-check';

export type EcbIcpHicpChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface EcbIcpHicpChainStage {
  stage: string; state: EcbIcpHicpChainStageState; evidence: string; pending: string | null;
}
export interface EcbIcpHicpChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: EcbIcpHicpBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface EcbIcpHicpTrueChain {
  source: 'ecb-icp-hicp'; kind: 'ecb-icp-hicp-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: EcbIcpHicpChainStage[];
  sendJudgePack: EcbIcpHicpSendJudgePack;
  bawei: EcbIcpHicpChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface EcbIcpHicpTrueChainInput {
  catalog: EcbIcpHicpCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleEcbIcpHicpTrueChain(
  input: EcbIcpHicpTrueChainInput,
): EcbIcpHicpTrueChain {
  const card = validateEcbIcpHicpCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildEcbIcpHicpSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: EcbIcpHicpTrueReadback | null = input.readback === undefined
    ? null : validateEcbIcpHicpTrueReadback(card, input.readback);
  const lic: EcbIcpHicpLicenseCheck | null = input.license === undefined
    ? null : validateEcbIcpHicpLicenseCheck(sha, input.license);
  let bawei: EcbIcpHicpChainBawei;
  if (rb && lic) {
    const v = judgeEcbIcpHicpBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeEcbIcpHicpBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('ecb-icp-hicp true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: EcbIcpHicpChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(2025-08..2025-12 区间口径、非 ECB 数据全集,样本前三非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.period).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(售卖文件须告知买家可官网免费取得、修改须明示,条件未清不假设 blanket 商用再分发,商用停报掌舵人),attributionRequired=true 必须引 ECB 为源']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'ecb-icp-hicp', kind: 'ecb-icp-hicp-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
