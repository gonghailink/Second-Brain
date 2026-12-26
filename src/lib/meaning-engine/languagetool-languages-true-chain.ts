// 意义引擎第二百零一门 LanguageTool 校对语言目录真链总装核
// (CMD254·liudi-real-s1m68-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(Arabic/ar、Asturian/ast-ES、
// Belarusian/be-BY)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;许可 checked-restricted
// (核心 LGPL 2.1 or later 须保留许可声明,但托管 api.languagetool.org
// 语言表数据无单独 blanket 商用再分发许可;机构 LanguageTooler GmbH),
// commercialAll=false、attributionRequired=true,商用停报掌舵人;
// 接口裸数组未给总数字段 totalResults=null 不垫数,本次实查数组长 62
// (抓取口径)、样本前三非全部明细,/v2/languages 口径非 LanguageTool
// 全集;样本只收 name/code/longCode。
// 真读 done=复抓同字节 3425B+sha 全等无漂移+name/code/longCode
// match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateLanguagetoolLanguagesCatalogCard, type LanguagetoolLanguagesCatalogCard,
} from './languagetool-languages-catalog-card';
import {
  buildLanguagetoolLanguagesSendJudgePack, judgeLanguagetoolLanguagesBaweiInitial,
  type LanguagetoolLanguagesSendJudgePack, type LanguagetoolLanguagesBaweiDim,
} from './languagetool-languages-send-judge-pack';
import { judgeLanguagetoolLanguagesBawei } from './languagetool-languages-bawei-verdict';
import {
  validateLanguagetoolLanguagesTrueReadback, type LanguagetoolLanguagesTrueReadback,
} from './languagetool-languages-true-readback';
import {
  validateLanguagetoolLanguagesLicenseCheck, type LanguagetoolLanguagesLicenseCheck,
} from './languagetool-languages-license-check';

export type LanguagetoolLanguagesChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface LanguagetoolLanguagesChainStage {
  stage: string; state: LanguagetoolLanguagesChainStageState; evidence: string; pending: string | null;
}
export interface LanguagetoolLanguagesChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: LanguagetoolLanguagesBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface LanguagetoolLanguagesTrueChain {
  source: 'languagetool-languages'; kind: 'languagetool-languages-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: LanguagetoolLanguagesChainStage[];
  sendJudgePack: LanguagetoolLanguagesSendJudgePack;
  bawei: LanguagetoolLanguagesChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface LanguagetoolLanguagesTrueChainInput {
  catalog: LanguagetoolLanguagesCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleLanguagetoolLanguagesTrueChain(
  input: LanguagetoolLanguagesTrueChainInput,
): LanguagetoolLanguagesTrueChain {
  const card = validateLanguagetoolLanguagesCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildLanguagetoolLanguagesSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: LanguagetoolLanguagesTrueReadback | null = input.readback === undefined
    ? null : validateLanguagetoolLanguagesTrueReadback(card, input.readback);
  const lic: LanguagetoolLanguagesLicenseCheck | null = input.license === undefined
    ? null : validateLanguagetoolLanguagesLicenseCheck(sha, input.license);
  let bawei: LanguagetoolLanguagesChainBawei;
  if (rb && lic) {
    const v = judgeLanguagetoolLanguagesBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeLanguagetoolLanguagesBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('languagetool-languages true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: LanguagetoolLanguagesChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(裸数组未给总数字段不垫数,本次实查数组长62抓取口径、样本前三非全部明细,/v2/languages口径非LanguageTool全集) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.name).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,核心LGPL 2.1 or later须保留许可声明,但托管api.languagetool.org语言表数据无单独blanket商用再分发许可,commercialAll=false attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'languagetool-languages', kind: 'languagetool-languages-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
