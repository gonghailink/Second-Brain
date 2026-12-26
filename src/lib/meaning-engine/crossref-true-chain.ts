// 意义引擎第二门 Crossref 真链总装核（CMD252·liudi-real-s2h-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定(真读补维)→真读回读,逐段对账同一 catalogSha256 与 DOI。
// 许可核单列:Cambridge terms 已核≠可商用(commercialAll=false,商用/再分发/商用TDM全 false)。
// 诚实口径:送判 ready≠已送达(delivered 恒 false);八维作者机构/许可维 pending 不垫数;
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,现 delivered=false 恒不闭环,不自销账。
import { buildCrossrefSendJudgePack, type CrossrefSendJudgePack } from './crossref-send-judge-pack';
import { judgeCrossrefBawei, type CrossrefBaweiVerdict, type CrossrefReadbackEvidence } from './crossref-bawei-verdict';
import type { CrossrefAuthorEvidence } from './crossref-author-affiliation';
import { validateCrossrefLicenseDoc } from './crossref-license-check';
import type { CrossrefCatalogCard } from './crossref-catalog-card';

export type CrossrefChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface CrossrefChainStage { stage: string; state: CrossrefChainStageState; evidence: string; pending: string | null }
export interface CrossrefTrueChain {
  source: 'crossref'; kind: 'crossref-true-chain'; cmd: 'CMD20261225252';
  catalogSha256: string; entryDois: string[];
  stages: CrossrefChainStage[];
  sendJudgePack: CrossrefSendJudgePack;
  bawei: CrossrefBaweiVerdict;
  license: { checked: boolean; commercialAll: boolean; cambridgeTerms: number; creativeCommons: number };
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
const SHA_RE = /^[0-9a-f]{64}$/;
export function assembleCrossrefTrueChain(input: {
  catalog: CrossrefCatalogCard;
  license?: any;
  author?: CrossrefAuthorEvidence;
  readback?: CrossrefReadbackEvidence;
}): CrossrefTrueChain {
  const card = input.catalog;
  if (!card || typeof card !== 'object' || Array.isArray(card)) throw new Error('crossref true-chain catalog not object');
  if (typeof card.sha256 !== 'string' || !SHA_RE.test(card.sha256)) throw new Error('crossref true-chain catalog sha256 invalid');
  const sha = card.sha256;
  // 段2 送判包:内部校验 endpoint/query/DOI/url/三 pending 钉死,造假直接抛
  const pack = buildCrossrefSendJudgePack(card, { expectedSha256: sha });
  const entryDois = pack.catalog.entryDois;
  // 补维证据 sha 必须与目录卡同一把钥匙,防拿别批证据拼闭环
  for (const [name, v] of [['license.catalogSha256', input.license?.catalogSha256], ['readback.catalogSha256', input.readback?.catalogSha256]] as Array<[string, unknown]>) {
    if (v !== undefined && v !== sha) throw new Error(`crossref true-chain evidence sha mismatch: ${name}`);
  }
  // 许可核:有证据先过校验(分类/汇总/accepted 钉死),商用口径单列不并入八维 pass
  let license = { checked: false, commercialAll: false, cambridgeTerms: 0, creativeCommons: 0 };
  if (input.license !== undefined) {
    validateCrossrefLicenseDoc(input.license, sha);
    const doisOk = input.license.entries.every((e: any, i: number) => e.doi === entryDois[i]);
    if (!doisOk) throw new Error('crossref true-chain license doi mismatch');
    license = {
      checked: input.license.summary.verdict === 'checked',
      commercialAll: input.license.summary.commercialAll === true,
      cambridgeTerms: input.license.summary.cambridgeTerms,
      creativeCommons: input.license.summary.creativeCommons,
    };
  }
  // 段3 八维(真读+作者机构+许可补维;无补维证据恒 pending,commercialAll 单列)
  const bawei = judgeCrossrefBawei(card, input.readback, input.author, input.license);
  if (bawei.catalogSha256 !== sha) throw new Error('crossref true-chain bawei sha mismatch');
  // 段4 真读:done 只认 checked/title+published 全对版且 DOI 与目录一致
  const rb: any = input.readback;
  const rbDoisOk = !!rb && Array.isArray(rb.entries) && rb.entries.length === entryDois.length
    && rb.entries.every((e: any, i: number) => e.doi === entryDois[i] && e.titleMatch === true && e.publishedMatch === true);
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checkedCount === entryDois.length && rb.titleMatchCount === entryDois.length && rbDoisOk;
  const stages: CrossrefChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults} sample=${pack.catalog.sampleCount} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} licenseChecked=${license.checked} commercialAll=${license.commercialAll}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `逐DOI真抓 checked=${String(rb.checkedCount)} titleMatch=${String(rb.titleMatchCount)}/${entryDois.length} trueReadback=${String(rb.trueReadback)}` : '无真读证据',
      pending: readbackDone ? null : '待逐 DOI 真抓回读标题+出版逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter(d => d.state === 'pending' && d.missing).map(d => `八维·${d.dim}:${d.missing}`),
    ...(license.checked
      ? (license.commercialAll ? [] : [`许可商用口径:Cambridge terms 已核 ${license.cambridgeTerms} 篇/CC ${license.creativeCommons} 篇,commercialAll=false(商用/再分发/商用TDM false,目录元数据与全文许可分开),不冒充可商用`])
      : ['许可核未齐:逐篇商用/再分发口径待核']),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'crossref', kind: 'crossref-true-chain', cmd: 'CMD20261225252',
    catalogSha256: sha, entryDois, stages,
    sendJudgePack: pack, bawei, license,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
