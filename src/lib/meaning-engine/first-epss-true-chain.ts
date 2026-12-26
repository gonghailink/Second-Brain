// 意义引擎第二百一十门 FIRST EPSS 目录真链总装核
// (CMD254·liudi-real-s1m80-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(CVE-2027-20601 | CVE-2027-20600 | CVE-2027-20599)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;许可 checked-restricted
// (EPSS 数据 freely and openly accessible,但 FIRST Services Terms 只给
// 有限许可:漏洞披露/事件响应/预防性安全用途、不去版权声明,其它用途
// 须事先书面许可),commercialAll=false、attributionRequired=true,
// 商用停报掌舵人;接口 total=434025 为 EPSS 评分记录总数口径,
// limit=3 查询量,样本前三非全部明细;样本只收 cve,不收
// epss/percentile 评分明细。真读 done=复抓同字节 392B 同哈希无漂移、
// cve match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateFirstEpssCatalogCard, type FirstEpssCatalogCard,
} from './first-epss-catalog-card';
import {
  buildFirstEpssSendJudgePack, judgeFirstEpssBaweiInitial,
  type FirstEpssSendJudgePack, type FirstEpssBaweiDim,
} from './first-epss-send-judge-pack';
import { judgeFirstEpssBawei } from './first-epss-bawei-verdict';
import {
  validateFirstEpssTrueReadback, type FirstEpssTrueReadback,
} from './first-epss-true-readback';
import {
  validateFirstEpssLicenseCheck, type FirstEpssLicenseCheck,
} from './first-epss-license-check';

export type FirstEpssChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface FirstEpssChainStage {
  stage: string; state: FirstEpssChainStageState; evidence: string; pending: string | null;
}
export interface FirstEpssChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: FirstEpssBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface FirstEpssTrueChain {
  source: 'first-epss'; kind: 'first-epss-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: FirstEpssChainStage[];
  sendJudgePack: FirstEpssSendJudgePack;
  bawei: FirstEpssChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface FirstEpssTrueChainInput {
  catalog: FirstEpssCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleFirstEpssTrueChain(
  input: FirstEpssTrueChainInput,
): FirstEpssTrueChain {
  const card = validateFirstEpssCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildFirstEpssSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: FirstEpssTrueReadback | null = input.readback === undefined
    ? null : validateFirstEpssTrueReadback(card, input.readback);
  const lic: FirstEpssLicenseCheck | null = input.license === undefined
    ? null : validateFirstEpssLicenseCheck(sha, input.license);
  let bawei: FirstEpssChainBawei;
  if (rb && lic) {
    const v = judgeFirstEpssBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeFirstEpssBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('first-epss true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: FirstEpssChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(接口 total 为 EPSS 评分记录总数口径、limit=3 查询量、样本前三非全部明细) sample=${pack.catalog.sampleCount} entries=${pack.entries.map((e) => e.cve).join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.cve).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,EPSS 数据 freely and openly accessible 但 FIRST Services Terms 只给有限许可(漏洞披露/事件响应/预防性安全用途),其它用途须事先书面许可,commercialAll=false attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'first-epss', kind: 'first-epss-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
