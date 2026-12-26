// 意义引擎第四十一门 Open Library 作品目录真链总装核（CMD254·liudi-real-s2av-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 works key 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=true 仅目录/
// 书目数据 public domain/CC0 范围,不含图书全文/封面,
// attributionRequired=false(CC0 无署名义务),不冒充已售卖/已验收;
// totalResults=1135 为 q=the lord of the rings 查询口径,非全部 Open Library 作品。
// 真读 done=逐 works key /works/{id}.json 真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateOpenLibraryCatalogCard,
  type OpenLibraryCatalogCard,
} from './openlibrary-catalog-card';
import {
  buildOpenLibrarySendJudgePack, judgeOpenLibraryBaweiInitial,
  type OpenLibrarySendJudgePack, type OpenLibraryBaweiDim,
} from './openlibrary-send-judge-pack';
import { judgeOpenLibraryBawei } from './openlibrary-bawei-verdict';
import {
  validateOpenLibraryTrueReadback,
  type OpenLibraryTrueReadback,
} from './openlibrary-true-readback';
import {
  validateOpenLibraryLicenseCheck,
  type OpenLibraryLicenseCheck,
} from './openlibrary-license-check';

export type OpenLibraryChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface OpenLibraryChainStage {
  stage: string; state: OpenLibraryChainStageState; evidence: string; pending: string | null;
}
export interface OpenLibraryChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: OpenLibraryBaweiDim[];
  commercialAll: boolean; attributionRequired: false; catalogSha256: string;
}
export interface OpenLibraryTrueChain {
  source: 'openlibrary'; kind: 'openlibrary-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: OpenLibraryChainStage[];
  sendJudgePack: OpenLibrarySendJudgePack;
  bawei: OpenLibraryChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: false;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface OpenLibraryTrueChainInput {
  catalog: OpenLibraryCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleOpenLibraryTrueChain(
  input: OpenLibraryTrueChainInput,
): OpenLibraryTrueChain {
  const card = validateOpenLibraryCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildOpenLibrarySendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: OpenLibraryTrueReadback | null = input.readback === undefined
    ? null : validateOpenLibraryTrueReadback(card, input.readback);
  const lic: OpenLibraryLicenseCheck | null = input.license === undefined
    ? null : validateOpenLibraryLicenseCheck(sha, input.license);
  let bawei: OpenLibraryChainBawei;
  if (rb && lic) {
    const v = judgeOpenLibraryBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeOpenLibraryBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,CC0 署名义务恒 false
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('openlibrary true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: OpenLibraryChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(q=the lord of the rings查询口径非全部Open Library作品) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-works /works/{id}.json checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} works=${rb.entries.map((e) => `${e.key}:${e.title}:ed${e.editionCount}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 works key 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:目录/书目数据 public domain/CC0 1.0,commercialAll=true 仅本源目录数据范围,不含图书全文/封面,attributionRequired=false']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'openlibrary', kind: 'openlibrary-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: false,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
