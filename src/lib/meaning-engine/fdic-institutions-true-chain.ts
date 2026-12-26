// 意义引擎第六十六门 FDIC BankFind 银行机构注册表真链总装核（CMD254·liudi-real-s3bn-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 cert 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted:官方 BankFind API 文档载 publicly available
// bank data 可构建应用、key 目前不要求,未见 public-domain/一揽子
// 商用再分发声明,商用停报掌舵人),attributionRequired=false
// (未见署名义务声明),不冒充已售卖/已验收;totalResults=4191 为
// meta.total、ACTIVE:1 查询口径,样本为 CERT 升序前三条,非全部
// 机构明细;样本不收地址与联系方式,asset/deposit 接口原值单位未核。
// 真读 done=逐机构真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateFdicInstitutionsCatalogCard,
  type FdicInstitutionsCatalogCard,
} from './fdic-institutions-catalog-card';
import {
  buildFdicSendJudgePack, judgeFdicBaweiInitial,
  type FdicSendJudgePack, type FdicBaweiDim,
} from './fdic-institutions-send-judge-pack';
import { judgeFdicBawei } from './fdic-institutions-bawei-verdict';
import {
  validateFdicTrueReadback, type FdicTrueReadback,
} from './fdic-institutions-true-readback';
import {
  validateFdicLicenseCheck, type FdicLicenseCheck,
} from './fdic-institutions-license-check';

export type FdicChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface FdicChainStage {
  stage: string; state: FdicChainStageState; evidence: string; pending: string | null;
}
export interface FdicChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: FdicBaweiDim[];
  commercialAll: false; attributionRequired: false; catalogSha256: string;
}
export interface FdicTrueChain {
  source: 'fdic-institutions'; kind: 'fdic-institutions-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: number[];
  stages: FdicChainStage[];
  sendJudgePack: FdicSendJudgePack;
  bawei: FdicChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: false;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface FdicTrueChainInput {
  catalog: FdicInstitutionsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleFdicTrueChain(input: FdicTrueChainInput): FdicTrueChain {
  const card = validateFdicInstitutionsCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildFdicSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: FdicTrueReadback | null = input.readback === undefined
    ? null : validateFdicTrueReadback(card, input.readback);
  const lic: FdicLicenseCheck | null = input.license === undefined
    ? null : validateFdicLicenseCheck(sha, input.license);
  let bawei: FdicChainBawei;
  if (rb && lic) {
    const v = judgeFdicBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeFdicBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,attributionRequired=false(未见署名义务声明)
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('fdic-institutions true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: FdicChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(meta.total ACTIVE:1 查询口径,样本 CERT 升序前三条非全部机构明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-institution checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} institutions=${rb.entries.map((e) => `${e.cert}:${e.name}:${e.stateName}:asset=${e.asset}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐机构真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,官方 BankFind API 文档载 publicly available bank data 可构建应用,未见 public-domain/一揽子商用再分发声明,commercialAll=false,商用停报掌舵人,attributionRequired=false']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'fdic-institutions', kind: 'fdic-institutions-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: false,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
