// 意义引擎第一百八十九门 Nationalize 姓名国籍预测真链总装核
// (CMD254·liudi-real-s1m52-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(US / DE / GB)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;许可 checked-restricted
// (官方 Terms 许合法商用集成、API 响应许可绑订阅有效期、禁转售原始
// 预测/建竞品/逆向底层数据集、无署名条款;本席无订阅/账号),
// commercialAll=false、attributionRequired=false,商用停报掌舵人;
// 接口 count=2540137 为姓名样本量口径 totalResults=null 不垫数,
// 本次实查 5 条国家预测、样本前三非全部明细;样本只收
// countryId/probability,不收 count/name 明细;预测非事实。
// 真读 done=复抓同字节 261B+sha 全等无漂移+countryId/probability
// match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateNationalizeNameCatalogCard, type NationalizeNameCatalogCard,
} from './nationalize-name-catalog-card';
import {
  buildNationalizeNameSendJudgePack, judgeNationalizeNameBaweiInitial,
  type NationalizeNameSendJudgePack, type NationalizeNameBaweiDim,
} from './nationalize-name-send-judge-pack';
import { judgeNationalizeNameBawei } from './nationalize-name-bawei-verdict';
import {
  validateNationalizeNameTrueReadback, type NationalizeNameTrueReadback,
} from './nationalize-name-true-readback';
import {
  validateNationalizeNameLicenseCheck, type NationalizeNameLicenseCheck,
} from './nationalize-name-license-check';

export type NationalizeNameChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface NationalizeNameChainStage {
  stage: string; state: NationalizeNameChainStageState; evidence: string; pending: string | null;
}
export interface NationalizeNameChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: NationalizeNameBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface NationalizeNameTrueChain {
  source: 'nationalize-name'; kind: 'nationalize-name-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: NationalizeNameChainStage[];
  sendJudgePack: NationalizeNameSendJudgePack;
  bawei: NationalizeNameChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface NationalizeNameTrueChainInput {
  catalog: NationalizeNameCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleNationalizeNameTrueChain(
  input: NationalizeNameTrueChainInput,
): NationalizeNameTrueChain {
  const card = validateNationalizeNameCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildNationalizeNameSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: NationalizeNameTrueReadback | null = input.readback === undefined
    ? null : validateNationalizeNameTrueReadback(card, input.readback);
  const lic: NationalizeNameLicenseCheck | null = input.license === undefined
    ? null : validateNationalizeNameLicenseCheck(sha, input.license);
  let bawei: NationalizeNameChainBawei;
  if (rb && lic) {
    const v = judgeNationalizeNameBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeNationalizeNameBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('nationalize-name true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: NationalizeNameChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(接口 count=2540137 为姓名样本量口径不垫数,本次实查5条国家预测、样本前三非全部明细,预测非事实) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.countryId).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,Terms 许合法商用集成但响应许可绑订阅、禁转售原始预测/建竞品/逆向、无署名条款,commercialAll=false attributionRequired=false,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'nationalize-name', kind: 'nationalize-name-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
