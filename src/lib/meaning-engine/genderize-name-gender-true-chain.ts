// 意义引擎第一百九十四门 Genderize 姓名性别预测真链总装核
// (CMD254·liudi-real-s6k67-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(michael / mary / james)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;许可 checked-restricted
// (官方 Terms 许合法商用集成、API 响应许可绑订阅有效期、禁转售原始
// 预测/建竞品/逆向底层数据集、无署名条款;本席无订阅/账号),
// commercialAll=false、attributionRequired=false,商用停报掌舵人;
// 接口未给预测总数字段(per-name count 为样本量口径)
// totalResults=null 不垫数,本次实查 3 个姓名、样本即所查三名
// 非全部明细;样本只收 name/gender/probability,不收 count 明细;预测非事实。
// 真读 done=复抓同字节 206B+sha 全等无漂移+name/gender/probability
// match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateGenderizeNameGenderCatalogCard, type GenderizeNameGenderCatalogCard,
} from './genderize-name-gender-catalog-card';
import {
  buildGenderizeNameGenderSendJudgePack, judgeGenderizeNameGenderBaweiInitial,
  type GenderizeNameGenderSendJudgePack, type GenderizeNameGenderBaweiDim,
} from './genderize-name-gender-send-judge-pack';
import { judgeGenderizeNameGenderBawei } from './genderize-name-gender-bawei-verdict';
import {
  validateGenderizeNameGenderTrueReadback, type GenderizeNameGenderTrueReadback,
} from './genderize-name-gender-true-readback';
import {
  validateGenderizeNameGenderLicenseCheck, type GenderizeNameGenderLicenseCheck,
} from './genderize-name-gender-license-check';

export type GenderizeNameGenderChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface GenderizeNameGenderChainStage {
  stage: string; state: GenderizeNameGenderChainStageState; evidence: string; pending: string | null;
}
export interface GenderizeNameGenderChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: GenderizeNameGenderBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface GenderizeNameGenderTrueChain {
  source: 'genderize-name-gender'; kind: 'genderize-name-gender-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: GenderizeNameGenderChainStage[];
  sendJudgePack: GenderizeNameGenderSendJudgePack;
  bawei: GenderizeNameGenderChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface GenderizeNameGenderTrueChainInput {
  catalog: GenderizeNameGenderCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleGenderizeNameGenderTrueChain(
  input: GenderizeNameGenderTrueChainInput,
): GenderizeNameGenderTrueChain {
  const card = validateGenderizeNameGenderCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildGenderizeNameGenderSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: GenderizeNameGenderTrueReadback | null = input.readback === undefined
    ? null : validateGenderizeNameGenderTrueReadback(card, input.readback);
  const lic: GenderizeNameGenderLicenseCheck | null = input.license === undefined
    ? null : validateGenderizeNameGenderLicenseCheck(sha, input.license);
  let bawei: GenderizeNameGenderChainBawei;
  if (rb && lic) {
    const v = judgeGenderizeNameGenderBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeGenderizeNameGenderBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('genderize-name-gender true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: GenderizeNameGenderChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(接口未给预测总数字段,per-name count为样本量口径不垫数,本次实查3个姓名、样本即所查三名非全部明细,预测非事实) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(' | ')} sha256=${sha}`,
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
      ? ['许可商用口径:checked-restricted,Terms 许合法商用集成但响应许可绑订阅、禁转售原始预测/建竞品/逆向、无署名条款,commercialAll=false attributionRequired=false,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'genderize-name-gender', kind: 'genderize-name-gender-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
