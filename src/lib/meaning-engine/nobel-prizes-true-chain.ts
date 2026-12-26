// 意义引擎第一百零九门 Nobel Prize 奖项目录真链总装核（CMD254·liudi-real-s2h1-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 id 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=true 仅限
// api/data.nobelprize.org Services 数据 CC0 口径(官方 API 使用条款载
// Services are free to use according to the Creative Commons Zero
// (CC0) license,条款冲突时以条款为准),商标受限(不得用 Nobel Prize
// Outreach 名称/logo 或暗示背书),attributionRequired=false(署名仅
// 鼓励 cite 非强制),不冒充已售卖/已验收;totalResults=688 为
// meta.count 全部奖项口径,样本为第一页前三条,非全部奖项明细;
// 样本只收 id/awardYear/category/dateAwarded/prizeAmount/laureateCount,
// 不收 laureate 姓名/motivation/links/prizeAmountAdjusted。真读 done=
// 逐奖项官方 /2.1/nobelPrize/{cat}/{year} 真抓 match 3/3,清单复抓
// sha 与目录卡全等,不等于 gw 送判已回。chainClosed 只在
// delivered+八维pass+真读done 全齐才 true,未真送达前恒 false,
// 不垫数、不自销账。
import {
  validateNobelPrizesCatalogCard, type NobelPrizesCatalogCard,
} from './nobel-prizes-catalog-card';
import {
  buildNobelPrizesSendJudgePack, judgeNobelPrizesBaweiInitial,
  type NobelPrizesSendJudgePack, type NobelPrizesBaweiDim,
} from './nobel-prizes-send-judge-pack';
import { judgeNobelPrizesBawei } from './nobel-prizes-bawei-verdict';
import {
  validateNobelPrizesTrueReadback, type NobelPrizesTrueReadback,
} from './nobel-prizes-true-readback';
import {
  validateNobelPrizesLicenseCheck, type NobelPrizesLicenseCheck,
} from './nobel-prizes-license-check';

export type NobelPrizesChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface NobelPrizesChainStage {
  stage: string; state: NobelPrizesChainStageState; evidence: string; pending: string | null;
}
export interface NobelPrizesChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: NobelPrizesBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface NobelPrizesTrueChain {
  source: 'nobel-prizes'; kind: 'nobel-prizes-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: NobelPrizesChainStage[];
  sendJudgePack: NobelPrizesSendJudgePack;
  bawei: NobelPrizesChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface NobelPrizesTrueChainInput {
  catalog: NobelPrizesCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleNobelPrizesTrueChain(
  input: NobelPrizesTrueChainInput,
): NobelPrizesTrueChain {
  const card = validateNobelPrizesCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildNobelPrizesSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: NobelPrizesTrueReadback | null = input.readback === undefined
    ? null : validateNobelPrizesTrueReadback(card, input.readback);
  const lic: NobelPrizesLicenseCheck | null = input.license === undefined
    ? null : validateNobelPrizesLicenseCheck(sha, input.license);
  let bawei: NobelPrizesChainBawei;
  if (rb && lic) {
    const v = judgeNobelPrizesBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeNobelPrizesBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false;署名义务未核不假设
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('nobel-prizes true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: NobelPrizesChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(meta.count 全部奖项口径,样本第一页前三条非全部奖项明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-prize checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.id).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐奖项官方 /2.1/nobelPrize/{cat}/{year} 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked,commercialAll=true 仅限 api/data.nobelprize.org Services 数据 CC0 口径,商标受限(不得用 Nobel Prize Outreach 名称/logo 或暗示背书),attributionRequired=false(署名仅鼓励 cite 非强制)']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'nobel-prizes', kind: 'nobel-prizes-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
