// 意义引擎第九门 PubChem 真链总装核（CMD254·liudi-real-s3q-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与条目 CID 序(目录卡=真读=沉积者三方同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:真读 3/3+许可 checked-restricted+沉积者真抓齐时 8/8 pass
// (baweiPass=true),缺任一补维仍 pending 不垫数,commercialAll=false 单列
// (NCBI 不能给分子库无限制许可,涉商用停报掌舵人);totalResults=null
// 不冒充全库总数。真读 done=per-CID 真抓对版,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒
// false,pending 清单逐项列明,不垫数、不自销账。
import { validatePubchemCatalogCard, type PubchemCatalogCard } from './pubchem-catalog-card';
import {
  buildPubchemSendJudgePack, judgePubchemBaweiInitial,
  type PubchemSendJudgePack, type PubchemBaweiDim,
} from './pubchem-send-judge-pack';
import { judgePubchemBawei } from './pubchem-bawei-verdict';
import { validatePubchemTrueReadback, type PubchemTrueReadback } from './pubchem-true-readback';
import { validatePubchemLicenseCheck, type PubchemLicenseCheck } from './pubchem-license-check';
import { validatePubchemDepositor, type PubchemDepositor } from './pubchem-depositor';

export type PubchemChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface PubchemChainStage {
  stage: string; state: PubchemChainStageState; evidence: string; pending: string | null;
}
export interface PubchemChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: PubchemBaweiDim[];
  commercialAll: false; catalogSha256: string;
}
export interface PubchemTrueChain {
  source: 'pubchem-compound'; kind: 'pubchem-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryCids: number[];
  stages: PubchemChainStage[];
  sendJudgePack: PubchemSendJudgePack;
  bawei: PubchemChainBawei;
  baweiPass: boolean;
  commercialAll: false;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface PubchemTrueChainInput {
  catalog: PubchemCatalogCard;
  readback?: unknown;
  license?: unknown;
  depositor?: unknown;
}
export function assemblePubchemTrueChain(input: PubchemTrueChainInput): PubchemTrueChain {
  const card = validatePubchemCatalogCard(input.catalog);
  const sha = card.sha256;
  // 段2 送判包:内部校验 source/door/route/http/sha/CID序,造假直接抛,不进总装
  const pack = buildPubchemSendJudgePack(card, { expectedSha256: sha });
  const entryCids = pack.catalog.entryCids;
  // 补维证据必须与目录卡同一把钥匙、同一批 CID 同序,对不上不串链
  // (防拿别批证据拼闭环);各 validator 内含 sha/CID/字段对账。
  const rb: PubchemTrueReadback | null = input.readback === undefined
    ? null : validatePubchemTrueReadback(card, input.readback);
  const lic: PubchemLicenseCheck | null = input.license === undefined
    ? null : validatePubchemLicenseCheck(sha, input.license);
  const dep: PubchemDepositor | null = input.depositor === undefined
    ? null : validatePubchemDepositor(card, input.depositor);
  // 段3 八维判定:真读+许可齐才走更新判定(沉积者可选补机构维);
  // 缺任一仍初判 pending,不垫数。
  let bawei: PubchemChainBawei;
  if (rb && lic) {
    const v = judgePubchemBawei(card, rb, lic, dep ?? undefined);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgePubchemBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('pubchem true-chain bawei sha mismatch');
  // 段4 真读回读:done 只认 checked/match 全对版
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryCids.length && rb.matchCount === entryCids.length;
  const stages: PubchemChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=null(not-returned,不冒充全库总数) sample=${pack.catalog.sampleCount} cids=${entryCids.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=false${dep ? ` uniqueDepositors=${dep.entries.map((e) => e.uniqueDepositors).join('/')}` : ''}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-CID PUG真抓 checked=${rb.checked} match=${rb.matchCount}/${entryCids.length} trueReadback=${rb.trueReadback}` : '无真读证据',
      pending: readbackDone ? null : '待 per-CID 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:NCBI policies checked-restricted,政府信息公有领域但 PubChem 含贡献/授权材料可能受版权保护,commercialAll=false,涉商用/再分发须守权利人条款并停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'pubchem-compound', kind: 'pubchem-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryCids, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
