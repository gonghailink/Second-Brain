// 意义引擎第二百一十四门 Flathub 热门应用目录真链总装核
// (CMD254·liudi-real-s2m86-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(org.mozilla.firefox | org.vinegarhq.Sober | com.google.Chrome)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;许可 checked-restricted
// (逐应用 metadata_license、样本含专有 project_license、无 blanket 目录许可),
// commercialAll=false、attributionRequired=true,商用停报掌舵人;
// totalHits=3439 为接口热门集合总数口径,per_page=3 查询量,
// 样本前三非全部明细;样本只收 appId/name/mainCategory,
// 不收 description/icon 明细。
// 真读 done=复抓同字节 4654B 同哈希无漂移、appId/name/mainCategory match 3/3,
// 不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateFlathubPopularAppsCatalogCard, type FlathubPopularAppsCatalogCard,
} from './flathub-popular-apps-catalog-card';
import {
  buildFlathubPopularAppsSendJudgePack, judgeFlathubPopularAppsBaweiInitial,
  type FlathubPopularAppsSendJudgePack, type FlathubPopularAppsBaweiDim,
} from './flathub-popular-apps-send-judge-pack';
import { judgeFlathubPopularAppsBawei } from './flathub-popular-apps-bawei-verdict';
import {
  validateFlathubPopularAppsTrueReadback, type FlathubPopularAppsTrueReadback,
} from './flathub-popular-apps-true-readback';
import {
  validateFlathubPopularAppsLicenseCheck, type FlathubPopularAppsLicenseCheck,
} from './flathub-popular-apps-license-check';

export type FlathubPopularAppsChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface FlathubPopularAppsChainStage {
  stage: string; state: FlathubPopularAppsChainStageState; evidence: string; pending: string | null;
}
export interface FlathubPopularAppsChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: FlathubPopularAppsBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface FlathubPopularAppsTrueChain {
  source: 'flathub-popular-apps'; kind: 'flathub-popular-apps-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: FlathubPopularAppsChainStage[];
  sendJudgePack: FlathubPopularAppsSendJudgePack;
  bawei: FlathubPopularAppsChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface FlathubPopularAppsTrueChainInput {
  catalog: FlathubPopularAppsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleFlathubPopularAppsTrueChain(
  input: FlathubPopularAppsTrueChainInput,
): FlathubPopularAppsTrueChain {
  const card = validateFlathubPopularAppsCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildFlathubPopularAppsSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: FlathubPopularAppsTrueReadback | null = input.readback === undefined
    ? null : validateFlathubPopularAppsTrueReadback(card, input.readback);
  const lic: FlathubPopularAppsLicenseCheck | null = input.license === undefined
    ? null : validateFlathubPopularAppsLicenseCheck(sha, input.license);
  let bawei: FlathubPopularAppsChainBawei;
  if (rb && lic) {
    const v = judgeFlathubPopularAppsBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeFlathubPopularAppsBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('flathub-popular-apps true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: FlathubPopularAppsChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(totalHits接口热门集合总数口径、per_page=3查询量、样本前三非全部明细) sample=${pack.catalog.sampleCount} entries=${pack.entries.map((e) => e.appId).join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.appId).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,逐应用 metadata_license、样本含专有 project_license、无 blanket 目录许可,commercialAll=false attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'flathub-popular-apps', kind: 'flathub-popular-apps-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
