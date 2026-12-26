// 意义引擎第六十九门 DailyMed 药品标签 SPL 真链总装核（CMD254·liudi-real-s3br-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 setid 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted:NLM Web Policies 载美政府作品不受版权、可自由
// 使用须署名 NLM,但标签为公司提交 FDA 内容、NLM 不保证条目版权状态、
// 使用者自负核查,无一揽子商用再分发声明,商用停报掌舵人),
// attributionRequired=true,不冒充已售卖/已验收;totalResults=159025
// 为 metadata.total_elements SPL 标签清单口径,样本为第一页三条,非全部
// 标签明细;样本不收标签正文。
// 真读 done=逐 setid 真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateDailyMedSplsCatalogCard,
  type DailyMedSplsCatalogCard,
} from './dailymed-spls-catalog-card';
import {
  buildDailyMedSendJudgePack, judgeDailyMedBaweiInitial,
  type DailyMedSendJudgePack, type DailyMedBaweiDim,
} from './dailymed-spls-send-judge-pack';
import { judgeDailyMedBawei } from './dailymed-spls-bawei-verdict';
import {
  validateDailyMedTrueReadback, type DailyMedTrueReadback,
} from './dailymed-spls-true-readback';
import {
  validateDailyMedLicenseCheck, type DailyMedLicenseCheck,
} from './dailymed-spls-license-check';

export type DailyMedChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface DailyMedChainStage {
  stage: string; state: DailyMedChainStageState; evidence: string; pending: string | null;
}
export interface DailyMedChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: DailyMedBaweiDim[];
  commercialAll: false; attributionRequired: true; catalogSha256: string;
}
export interface DailyMedTrueChain {
  source: 'dailymed-spls'; kind: 'dailymed-spls-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: DailyMedChainStage[];
  sendJudgePack: DailyMedSendJudgePack;
  bawei: DailyMedChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: true;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface DailyMedTrueChainInput {
  catalog: DailyMedSplsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleDailyMedTrueChain(input: DailyMedTrueChainInput): DailyMedTrueChain {
  const card = validateDailyMedSplsCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildDailyMedSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: DailyMedTrueReadback | null = input.readback === undefined
    ? null : validateDailyMedTrueReadback(card, input.readback);
  const lic: DailyMedLicenseCheck | null = input.license === undefined
    ? null : validateDailyMedLicenseCheck(sha, input.license);
  let bawei: DailyMedChainBawei;
  if (rb && lic) {
    const v = judgeDailyMedBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeDailyMedBaweiInitial(card);
    bawei = {
      verdict: v.verdict === 'fail' ? 'fail' : 'pending',
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,attributionRequired=true(NLM 署名义务)
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('dailymed-spls true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: DailyMedChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(metadata.total_elements SPL 标签清单口径,样本第一页三条非全部标签明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-setid checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} labels=${rb.entries.map((e) => `${e.setid}:${e.publishedDate}:v${e.splVersion}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 setid 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,NLM Web Policies 美政府作品可自由使用须署名 NLM,标签为公司提交 FDA 内容、NLM 不保证条目版权状态,无一揽子商用再分发声明,commercialAll=false,商用停报掌舵人,attributionRequired=true']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'dailymed-spls', kind: 'dailymed-spls-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: true,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
