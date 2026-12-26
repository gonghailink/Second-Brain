// 意义引擎第二百零八门 OpenAlex 作品目录真链总装核
// (CMD254·liudi-real-s2m78-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(W1775749144 | W1979290264 | W2194775991)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;许可 checked CC0,
// commercialAll=true 仅源数据口径、attributionRequired=false,
// 作品本身与全文不由此门授权、本门亦不收;
// meta.count=301454250 为接口作品总数口径,per-page=3 是查询量,
// 样本前三非全部明细,works 查询口径非 OpenAlex 全集明细;
// 样本只收 id/title/publicationYear,不收 authorships/abstract 明细。
// 真读 done=复抓同字节 1199B,哈希漂移仅 meta.db_response_time_ms
// 活字段,match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateOpenalexWorksCatalogCard, type OpenalexWorksCatalogCard,
} from './openalex-works-catalog-card';
import {
  buildOpenalexWorksSendJudgePack, judgeOpenalexWorksBaweiInitial,
  type OpenalexWorksSendJudgePack, type OpenalexWorksBaweiDim,
} from './openalex-works-send-judge-pack';
import { judgeOpenalexWorksBawei } from './openalex-works-bawei-verdict';
import {
  validateOpenalexWorksTrueReadback, type OpenalexWorksTrueReadback,
} from './openalex-works-true-readback';
import {
  validateOpenalexWorksLicenseCheck, type OpenalexWorksLicenseCheck,
} from './openalex-works-license-check';

export type OpenalexWorksChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface OpenalexWorksChainStage {
  stage: string; state: OpenalexWorksChainStageState; evidence: string; pending: string | null;
}
export interface OpenalexWorksChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: OpenalexWorksBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface OpenalexWorksTrueChain {
  source: 'openalex-works'; kind: 'openalex-works-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: OpenalexWorksChainStage[];
  sendJudgePack: OpenalexWorksSendJudgePack;
  bawei: OpenalexWorksChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface OpenalexWorksTrueChainInput {
  catalog: OpenalexWorksCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleOpenalexWorksTrueChain(
  input: OpenalexWorksTrueChainInput,
): OpenalexWorksTrueChain {
  const card = validateOpenalexWorksCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildOpenalexWorksSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: OpenalexWorksTrueReadback | null = input.readback === undefined
    ? null : validateOpenalexWorksTrueReadback(card, input.readback);
  const lic: OpenalexWorksLicenseCheck | null = input.license === undefined
    ? null : validateOpenalexWorksLicenseCheck(sha, input.license);
  let bawei: OpenalexWorksChainBawei;
  if (rb && lic) {
    const v = judgeOpenalexWorksBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeOpenalexWorksBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('openalex-works true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: OpenalexWorksChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(meta.count接口作品总数口径、per-page=3查询量、样本前三非全部明细) sample=${pack.catalog.sampleCount} entries=${pack.entries.map((e) => e.id).join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.id).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked CC0,commercialAll=true 仅源数据口径 attributionRequired=false,作品本身与全文不由此门授权、本门亦不收']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'openalex-works', kind: 'openalex-works-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
