// 意义引擎第一百三十一门 The Met 部门目录真链总装核（CMD254·liudi-real-s1j7-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与部门序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=true 仅
// Open Access 数据集口径(CC0,不受限商用/非商用),不无条件覆盖
// 版权作品图/数据,attributionRequired=false 单列,不冒充已售卖/已验收;
// totalResults=19 为 departments 数组长度口径,样本前三条非全部明细;
// 样本只收 departmentId/displayName,作品明细不收。真读 done=
// 复抓 sha 与目录卡全等+逐条 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateMetDepartmentsCatalogCard, type MetDepartmentsCatalogCard,
} from './met-departments-catalog-card';
import {
  buildMetDepartmentsSendJudgePack, judgeMetDepartmentsBaweiInitial,
  type MetDepartmentsSendJudgePack, type MetDepartmentsBaweiDim,
} from './met-departments-send-judge-pack';
import { judgeMetDepartmentsBawei } from './met-departments-bawei-verdict';
import {
  validateMetDepartmentsTrueReadback, type MetDepartmentsTrueReadback,
} from './met-departments-true-readback';
import {
  validateMetDepartmentsLicenseCheck, type MetDepartmentsLicenseCheck,
} from './met-departments-license-check';

export type MetDepartmentsChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface MetDepartmentsChainStage {
  stage: string; state: MetDepartmentsChainStageState; evidence: string; pending: string | null;
}
export interface MetDepartmentsChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: MetDepartmentsBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface MetDepartmentsTrueChain {
  source: 'met-departments'; kind: 'met-departments-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: MetDepartmentsChainStage[];
  sendJudgePack: MetDepartmentsSendJudgePack;
  bawei: MetDepartmentsChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface MetDepartmentsTrueChainInput {
  catalog: MetDepartmentsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleMetDepartmentsTrueChain(
  input: MetDepartmentsTrueChainInput,
): MetDepartmentsTrueChain {
  const card = validateMetDepartmentsCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildMetDepartmentsSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: MetDepartmentsTrueReadback | null = input.readback === undefined
    ? null : validateMetDepartmentsTrueReadback(card, input.readback);
  const lic: MetDepartmentsLicenseCheck | null = input.license === undefined
    ? null : validateMetDepartmentsLicenseCheck(sha, input.license);
  let bawei: MetDepartmentsChainBawei;
  if (rb && lic) {
    const v = judgeMetDepartmentsBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeMetDepartmentsBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false;署名义务未核不假设
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('met-departments true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: MetDepartmentsChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(departments数组长度口径,样本前三条非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.displayName).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-open CC0,commercialAll=true 仅 Open Access 数据集口径,不无条件覆盖版权作品图/数据,attributionRequired=false']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'met-departments', kind: 'met-departments-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
