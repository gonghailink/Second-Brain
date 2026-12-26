// 意义引擎第八十四门 RCSB PDB 结构条目检索真链总装核（CMD254·liudi-real-s1e2-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 identifier 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数、商用不假设;
// commercialAll=true 仅 PDB archive/API 数据范围(CC0 1.0,wwPDB/RCSB
// usage policy),integrated external resource 循提供方许可已排除,
// attributionRequired=false(署名原作者为鼓励非许可条件);
// totalResults=97555 为 total_count resolution_combined<2 查询口径,
// 样本为第一页三条,非全部条目明细;样本只收 identifier/score,不收 query_id。
// 真读 done=逐 identifier 官方 data.rcsb.org entry 真抓 match 3/3,
// 清单复抓 sha 因 query_id 随机与目录卡不同如实登记,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateRcsbCatalogCard, type RcsbCatalogCard,
} from './rcsb-pdb-entries-catalog-card';
import {
  buildRcsbSendJudgePack, judgeRcsbBaweiInitial,
  type RcsbSendJudgePack, type RcsbBaweiDim,
} from './rcsb-pdb-entries-send-judge-pack';
import { judgeRcsbBawei } from './rcsb-pdb-entries-bawei-verdict';
import {
  validateRcsbTrueReadback, type RcsbTrueReadback,
} from './rcsb-pdb-entries-true-readback';
import {
  validateRcsbLicenseCheck, type RcsbLicenseCheck,
} from './rcsb-pdb-entries-license-check';

export type RcsbChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface RcsbChainStage {
  stage: string; state: RcsbChainStageState; evidence: string; pending: string | null;
}
export interface RcsbChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: RcsbBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface RcsbTrueChain {
  source: 'rcsb-pdb-entries'; kind: 'rcsb-pdb-entries-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: RcsbChainStage[];
  sendJudgePack: RcsbSendJudgePack;
  bawei: RcsbChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface RcsbTrueChainInput {
  catalog: RcsbCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleRcsbTrueChain(input: RcsbTrueChainInput): RcsbTrueChain {
  const card = validateRcsbCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildRcsbSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: RcsbTrueReadback | null = input.readback === undefined
    ? null : validateRcsbTrueReadback(card, input.readback);
  const lic: RcsbLicenseCheck | null = input.license === undefined
    ? null : validateRcsbLicenseCheck(sha, input.license);
  let bawei: RcsbChainBawei;
  if (rb && lic) {
    const v = judgeRcsbBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeRcsbBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用/免署名:commercialAll=false,attributionRequired=true
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('rcsb-pdb-entries true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: RcsbChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(total_count resolution_combined<2 查询口径,样本第一页三条非全部条目明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-identifier checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults}(未漂移) refetchSha256=${rb.refetchSha256}(query_id 随机与目录卡 sha 不同如实登记) entries=${rb.entries.map((e) => `${e.identifier}:score${e.score}:res${e.resolutionCombined.join('/')}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 identifier 官方 data.rcsb.org entry 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked,commercialAll=true 仅 PDB archive/API 数据范围(CC0 1.0,wwPDB/RCSB usage policy),integrated external resource 循提供方许可已排除,attributionRequired=false']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'rcsb-pdb-entries', kind: 'rcsb-pdb-entries-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
