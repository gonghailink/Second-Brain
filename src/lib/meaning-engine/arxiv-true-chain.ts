// 意义引擎首门 arXiv 真链总装核（CMD251）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一 catalogSha256 与条目 id。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构补维(CMD252 reprobe+39768源码)齐时 8/8 pass(baweiPass=true),缺补维仍 pending 不垫数;
// 真读 done=abs 真抓标题对版,不等于 gw 送判已回。chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,pending 清单逐项列明,不垫数、不自销账。
import { buildArxivSendJudgePack, type ArxivSendJudgePack } from './arxiv-send-judge-pack';
import { judgeArxivBawei, type ArxivBaweiVerdict, type BaweiEvidence } from './arxiv-bawei-verdict';

export type ChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface ChainStage { stage: string; state: ChainStageState; evidence: string; pending: string | null; }
export interface ArxivTrueChain {
  source: 'arxiv'; kind: 'arxiv-true-chain'; cmd: 'CMD20261225251';
  catalogSha256: string; entryIds: string[];
  stages: ChainStage[];
  sendJudgePack: ArxivSendJudgePack;
  bawei: ArxivBaweiVerdict;
  baweiPass: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface TrueChainInput {
  catalog: Record<string, unknown> & { sha256?: unknown; entries?: Array<{ id?: unknown }> };
  authors?: BaweiEvidence['authors'];
  license?: BaweiEvidence['license'];
  readback?: BaweiEvidence['readback'] & { trueReadback?: unknown; checkedCount?: unknown; titleMatchCount?: unknown };
  affiliation?: BaweiEvidence['affiliation'];
}
const SHA_RE = /^[0-9a-f]{64}$/;
export function assembleArxivTrueChain(input: TrueChainInput): ArxivTrueChain {
  const card = input.catalog;
  if (!card || typeof card !== 'object' || Array.isArray(card)) throw new Error('true-chain catalog not object');
  const sha = card.sha256;
  if (typeof sha !== 'string' || !SHA_RE.test(sha)) throw new Error('true-chain catalog sha256 invalid');
  // 段2 送判包:内部校验 source/door/route/http/sha/条目,造假直接抛,不进总装
  const pack = buildArxivSendJudgePack(card, { expectedSha256: sha });
  const entryIds = pack.catalog.entryIds;
  // 补维证据 sha 必须与目录卡同一把钥匙,对不上不串链(防拿别批证据拼闭环)
  const evSha: Array<[string, unknown]> = [
    ['authors.sampleSha256', input.authors?.sampleSha256],
    ['license.catalogSha256', input.license?.catalogSha256],
    ['readback.catalogSha256', input.readback?.catalogSha256],
  ];
  for (const [name, v] of evSha) {
    if (v !== undefined && v !== sha) throw new Error(`true-chain evidence sha mismatch: ${name}`);
  }
  // 段3 八维判定(纳入作者/许可/真读补维;缺证据的维 pending 不垫数)
  const bawei = judgeArxivBawei(card, { authors: input.authors, license: input.license, readback: input.readback, affiliation: input.affiliation });
  if (bawei.catalogSha256 !== sha) throw new Error('true-chain bawei sha mismatch');
  // 段4 真读回读:done 只认 checked/titleMatch 全对版
  const rb = input.readback;
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checkedCount === entryIds.length && rb.titleMatchCount === entryIds.length;
  const stages: ChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults} sample=${pack.catalog.sampleCount} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.dims.filter(d => d.state === 'pass').length}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `abs真抓 checked=${String(rb.checkedCount)} titleMatch=${String(rb.titleMatchCount)}/${entryIds.length} trueReadback=${String(rb.trueReadback)}` : '无真读证据',
      pending: readbackDone ? null : '待 abs 真抓回读标题逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter(d => d.state === 'pending' && d.missing).map(d => `八维·${d.dim}:${d.missing}`),
    ...(bawei.licenseSummary && !bawei.licenseSummary.commercialAll
      ? [`许可商用口径:ccBy=${bawei.licenseSummary.ccBy} 可商用须署名,nonexclusive=${bawei.licenseSummary.nonexclusive} 仅授权 arXiv 分发我方商用/再分发 false,commercialAll=false`] : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'arxiv', kind: 'arxiv-true-chain', cmd: 'CMD20261225251',
    catalogSha256: sha, entryIds, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0 && bawei.failedDims.length === 0,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
