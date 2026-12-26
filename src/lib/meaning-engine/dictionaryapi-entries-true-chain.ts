// 意义引擎第一百一十七门 DictionaryAPI 词条释义目录真链总装核（CMD254·liudi-real-s6i2-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 word:partOfSpeech 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,官网明示免费供建游戏/学习应用、仓库 GPL-3.0
// 为软件许可,无词条释义数据一揽子商用再分发声明),
// attributionRequired=false,商用停报掌舵人,不冒充已售卖/已验收;
// totalResults=5(返回词条数组长度、word=set 口径,样本为前三条,
// 非全部释义明细);样本只收 word/phonetic/meaningCount/partOfSpeech/
// definitionCount/firstDefinition,音频/同反义词/例句/sourceUrls 不收。
// 真读 done=清单复抓 sha 与目录卡全等+前三条逐条对版 match 3/3,
// 不等于 gw 送判已回。chainClosed 只在 delivered+八维pass+真读done
// 全齐才 true,未真送达前恒 false,不垫数、不自销账。
import {
  validateDictionaryApiEntriesCatalogCard, type DictionaryApiEntriesCatalogCard,
} from './dictionaryapi-entries-catalog-card';
import {
  buildDictionaryApiEntriesSendJudgePack, judgeDictionaryApiEntriesBaweiInitial,
  type DictionaryApiEntriesSendJudgePack, type DictionaryApiEntriesBaweiDim,
} from './dictionaryapi-entries-send-judge-pack';
import { judgeDictionaryApiEntriesBawei } from './dictionaryapi-entries-bawei-verdict';
import {
  validateDictionaryApiEntriesTrueReadback, type DictionaryApiEntriesTrueReadback,
} from './dictionaryapi-entries-true-readback';
import {
  validateDictionaryApiEntriesLicenseCheck, type DictionaryApiEntriesLicenseCheck,
} from './dictionaryapi-entries-license-check';

export type DictionaryApiEntriesChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface DictionaryApiEntriesChainStage {
  stage: string; state: DictionaryApiEntriesChainStageState; evidence: string; pending: string | null;
}
export interface DictionaryApiEntriesChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: DictionaryApiEntriesBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface DictionaryApiEntriesTrueChain {
  source: 'dictionaryapi-entries'; kind: 'dictionaryapi-entries-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: DictionaryApiEntriesChainStage[];
  sendJudgePack: DictionaryApiEntriesSendJudgePack;
  bawei: DictionaryApiEntriesChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface DictionaryApiEntriesTrueChainInput {
  catalog: DictionaryApiEntriesCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleDictionaryApiEntriesTrueChain(
  input: DictionaryApiEntriesTrueChainInput,
): DictionaryApiEntriesTrueChain {
  const card = validateDictionaryApiEntriesCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildDictionaryApiEntriesSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: DictionaryApiEntriesTrueReadback | null = input.readback === undefined
    ? null : validateDictionaryApiEntriesTrueReadback(card, input.readback);
  const lic: DictionaryApiEntriesLicenseCheck | null = input.license === undefined
    ? null : validateDictionaryApiEntriesLicenseCheck(sha, input.license);
  let bawei: DictionaryApiEntriesChainBawei;
  if (rb && lic) {
    const v = judgeDictionaryApiEntriesBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeDictionaryApiEntriesBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false;署名义务未核不假设
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('dictionaryapi-entries true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: DictionaryApiEntriesChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(返回词条数组长度word=set口径,样本前三条非全部释义明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => `${e.word}:${e.partOfSpeech}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(官网免费供建游戏/学习应用、仓库 GPL-3.0 为软件许可,无一揽子商用再分发声明),attributionRequired=false,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'dictionaryapi-entries', kind: 'dictionaryapi-entries-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
