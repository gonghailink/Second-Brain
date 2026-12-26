// 意义引擎第一百六十四门 NSF 科研资助目录真链总装核
// (CMD254·liudi-real-s6k28-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(2636137 Louisiana State University /
// 2633627 Cornell University / 2635497 SUNY at Buffalo)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,官方 digital 政策明示多数网页文本为美国政府
// 雇员公务作品不受版权或已置公有领域可自由复制可酌情标注来源,
// 版权文本特别标明,外部制作材料仅经许可使用;本样本含受资助方
// 提供的资助标题,官方未给资助元数据 blanket 再分发许可),
// attributionRequired=true,商用停报掌舵人,不冒充已售卖/已验收;
// totalResults=10000 明标 keyword=quantum 查询口径疑似封顶值,
// 不冒充 NSF 全集,样本前三条非全部明细;样本只收
// id/title/awardeeName/fundsObligatedAmt/startDate/expDate,
// 不收 abstractText/piEmail/电话/地址。
// 真读 done=复抓同字节 14167B+sha 全等+身份 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateNsfAwardsCatalogCard, type NsfAwardsCatalogCard,
} from './nsf-awards-catalog-card';
import {
  buildNsfAwardsSendJudgePack, judgeNsfAwardsBaweiInitial,
  type NsfAwardsSendJudgePack, type NsfAwardsBaweiDim,
} from './nsf-awards-send-judge-pack';
import { judgeNsfAwardsBawei } from './nsf-awards-bawei-verdict';
import {
  validateNsfAwardsTrueReadback, type NsfAwardsTrueReadback,
} from './nsf-awards-true-readback';
import {
  validateNsfAwardsLicenseCheck, type NsfAwardsLicenseCheck,
} from './nsf-awards-license-check';

export type NsfAwardsChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface NsfAwardsChainStage {
  stage: string; state: NsfAwardsChainStageState; evidence: string; pending: string | null;
}
export interface NsfAwardsChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: NsfAwardsBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface NsfAwardsTrueChain {
  source: 'nsf-awards'; kind: 'nsf-awards-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: NsfAwardsChainStage[];
  sendJudgePack: NsfAwardsSendJudgePack;
  bawei: NsfAwardsChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface NsfAwardsTrueChainInput {
  catalog: NsfAwardsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleNsfAwardsTrueChain(
  input: NsfAwardsTrueChainInput,
): NsfAwardsTrueChain {
  const card = validateNsfAwardsCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildNsfAwardsSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: NsfAwardsTrueReadback | null = input.readback === undefined
    ? null : validateNsfAwardsTrueReadback(card, input.readback);
  const lic: NsfAwardsLicenseCheck | null = input.license === undefined
    ? null : validateNsfAwardsLicenseCheck(sha, input.license);
  let bawei: NsfAwardsChainBawei;
  if (rb && lic) {
    const v = judgeNsfAwardsBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeNsfAwardsBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('nsf-awards true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: NsfAwardsChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=10000(keyword=quantum 查询口径疑似封顶,样本前三条非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.id).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(资助标题为受资助方提供,官方未给资助元数据 blanket 再分发许可),attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'nsf-awards', kind: 'nsf-awards-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
