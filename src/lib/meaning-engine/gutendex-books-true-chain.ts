// 意义引擎第九十门 Gutendex 书目检索真链总装核（CMD254·liudi-real-s1e6-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 id 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted:书文不受美国版权法限制,但 Project Gutenberg
// 商标与许可非公有领域,再分发受商标许可约束尤其商用再分发、带 PG
// 引用分发须显著展示许可句;Gutendex 文档未给 API 元数据一揽子商用
// 再分发声明,商用停报掌舵人),attributionRequired=true,
// 不冒充已售卖/已验收;totalResults=24 为 count search=climate 查询口径,
// 样本为第一页三条,非全部 Project Gutenberg 书目明细;
// 样本只收 id/title/downloadCount/languages/copyright/mediaType,
// 不收作者/主题/格式链接。
// 真读 done=逐 id 官方 ids 端点真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateGutendexCatalogCard, type GutendexCatalogCard,
} from './gutendex-books-catalog-card';
import {
  buildGutendexSendJudgePack, judgeGutendexBaweiInitial,
  type GutendexSendJudgePack, type GutendexBaweiDim,
} from './gutendex-books-send-judge-pack';
import { judgeGutendexBawei } from './gutendex-books-bawei-verdict';
import {
  validateGutendexTrueReadback, type GutendexTrueReadback,
} from './gutendex-books-true-readback';
import {
  validateGutendexLicenseCheck, type GutendexLicenseCheck,
} from './gutendex-books-license-check';

export type GutendexChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface GutendexChainStage {
  stage: string; state: GutendexChainStageState; evidence: string; pending: string | null;
}
export interface GutendexChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: GutendexBaweiDim[];
  commercialAll: false; attributionRequired: boolean; catalogSha256: string;
}
export interface GutendexTrueChain {
  source: 'gutendex-books'; kind: 'gutendex-books-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: number[];
  stages: GutendexChainStage[];
  sendJudgePack: GutendexSendJudgePack;
  bawei: GutendexChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface GutendexTrueChainInput {
  catalog: GutendexCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleGutendexTrueChain(input: GutendexTrueChainInput): GutendexTrueChain {
  const card = validateGutendexCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildGutendexSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: GutendexTrueReadback | null = input.readback === undefined
    ? null : validateGutendexTrueReadback(card, input.readback);
  const lic: GutendexLicenseCheck | null = input.license === undefined
    ? null : validateGutendexLicenseCheck(sha, input.license);
  let bawei: GutendexChainBawei;
  if (rb && lic) {
    const v = judgeGutendexBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeGutendexBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false;署名义务未核不假设
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('gutendex-books true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: GutendexChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(count search=climate 查询口径,样本第一页三条非全部 Project Gutenberg 书目明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-id checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} entries=${rb.entries.map((e) => `${e.id}:${e.downloadCount}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 id 官方 ids 端点真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,书文不受美国版权法限制但 Project Gutenberg 商标与许可非公有领域,再分发受商标许可约束尤其商用再分发、带 PG 引用分发须显著展示许可句,Gutendex 文档未给 API 元数据一揽子商用再分发声明,commercialAll=false,商用停报掌舵人,attributionRequired=true']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'gutendex-books', kind: 'gutendex-books-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
