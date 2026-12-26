// 意义引擎第十四门 Federal Register 真链总装核（CMD254·liudi-real-s6x-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与条目 documentNumber 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:真读 3/3+许可 checked(1 CFR 2.6)齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍 pending 不垫数;commercialAll=true 仅指 1 CFR 2.6 无限制
// 复制/再出版联邦公报材料(署名非强制,官方 NARA/OFR 标志不使用),
// 不冒充已售卖/已验收;totalResults=null(count=10000 疑似检索窗口上限,
// 不冒充全库总数)。真读 done=per-document_number 真抓对版,不等于 gw
// 送判已回。chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,pending 清单逐项列明,不垫数、不自销账。
import { validateFederalRegisterCatalogCard, type FederalRegisterCatalogCard } from './federalregister-catalog-card';
import {
  buildFederalRegisterSendJudgePack, judgeFederalRegisterBaweiInitial,
  type FederalRegisterSendJudgePack, type FederalRegisterBaweiDim,
} from './federalregister-send-judge-pack';
import { judgeFederalRegisterBawei } from './federalregister-bawei-verdict';
import { validateFederalRegisterTrueReadback, type FederalRegisterTrueReadback } from './federalregister-true-readback';
import { validateFederalRegisterLicenseCheck, type FederalRegisterLicenseCheck } from './federalregister-license-check';

export type FederalRegisterChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface FederalRegisterChainStage {
  stage: string; state: FederalRegisterChainStageState; evidence: string; pending: string | null;
}
export interface FederalRegisterChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: FederalRegisterBaweiDim[];
  commercialAll: boolean; catalogSha256: string;
}
export interface FederalRegisterTrueChain {
  source: 'federal-register-documents'; kind: 'federalregister-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; documentNumbers: string[];
  stages: FederalRegisterChainStage[];
  sendJudgePack: FederalRegisterSendJudgePack;
  bawei: FederalRegisterChainBawei;
  baweiPass: boolean;
  commercialAll: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface FederalRegisterTrueChainInput {
  catalog: FederalRegisterCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleFederalRegisterTrueChain(input: FederalRegisterTrueChainInput): FederalRegisterTrueChain {
  const card = validateFederalRegisterCatalogCard(input.catalog);
  const sha = card.sha256;
  // 段2 送判包:内部校验 source/door/route/http/sha/文号序,造假直接抛,不进总装
  const pack = buildFederalRegisterSendJudgePack(card, { expectedSha256: sha });
  const documentNumbers = pack.catalog.documentNumbers;
  // 补维证据必须与目录卡同一把钥匙、同一批 documentNumber 同序,对不上不串链
  // (防拿别批证据拼闭环);各 validator 内含 sha/序/字段对账。
  const rb: FederalRegisterTrueReadback | null = input.readback === undefined
    ? null : validateFederalRegisterTrueReadback(card, input.readback);
  const lic: FederalRegisterLicenseCheck | null = input.license === undefined
    ? null : validateFederalRegisterLicenseCheck(sha, input.license);
  // 段3 八维判定:真读+许可齐才走更新判定;缺任一仍初判 pending,不垫数。
  let bawei: FederalRegisterChainBawei;
  if (rb && lic) {
    const v = judgeFederalRegisterBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeFederalRegisterBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('federalregister true-chain bawei sha mismatch');
  // 段4 真读回读:done 只认 checked/match 全对版
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === documentNumbers.length && rb.matchCount === documentNumbers.length;
  const stages: FederalRegisterChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=null(count=10000疑似窗口上限不冒充) sample=${pack.catalog.sampleCount} docs=${documentNumbers.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-document_number真抓 checked=${rb.checked} match=${rb.matchCount}/${documentNumbers.length} trueReadback=${rb.trueReadback}` : '无真读证据',
      pending: readbackDone ? null : '待 per-document_number 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:1 CFR 2.6 checked,commercialAll=true 仅指联邦公报材料无限制复制/再出版(署名非强制,官方 NARA/OFR 标志不使用),不冒充已售卖/已验收']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'federal-register-documents', kind: 'federalregister-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, documentNumbers, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
