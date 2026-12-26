// 意义引擎第九十八门 Canada Open Government 数据集真链总装核（CMD254·liudi-real-s1f5-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 id 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=true 仅
// ca-ogl-lgo(Open Government Licence - Canada)许可数据集口径,
// 非全目录一揽子,须署名 attributionRequired=true,豁免个人信息/
// 第三方权利/名称徽章 logo/其他知识产权,不冒充已售卖/已验收;
// totalResults=2912 为 result.count q=climate 查询口径,样本为第一页
// 三条,非全部加拿大开放数据集明细;样本只收 id/title/
// metadataModified/licenseId/organizationName,不收 author_email/
// maintainer/资源链接/描述。
// 真读 done=逐 id 官方 package_show 真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateCanadaOpenDataPackagesCatalogCard, type CanadaOpenDataPackagesCatalogCard,
} from './canada-open-data-packages-catalog-card';
import {
  buildCanadaOpenDataPackagesSendJudgePack, judgeCanadaOpenDataPackagesBaweiInitial,
  type CanadaOpenDataPackagesSendJudgePack, type CanadaOpenDataPackagesBaweiDim,
} from './canada-open-data-packages-send-judge-pack';
import { judgeCanadaOpenDataPackagesBawei } from './canada-open-data-packages-bawei-verdict';
import {
  validateCanadaOpenDataPackagesTrueReadback, type CanadaOpenDataPackagesTrueReadback,
} from './canada-open-data-packages-true-readback';
import {
  validateCanadaOpenDataPackagesLicenseCheck, type CanadaOpenDataPackagesLicenseCheck,
} from './canada-open-data-packages-license-check';

export type CanadaOpenDataPackagesChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface CanadaOpenDataPackagesChainStage {
  stage: string; state: CanadaOpenDataPackagesChainStageState; evidence: string; pending: string | null;
}
export interface CanadaOpenDataPackagesChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: CanadaOpenDataPackagesBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface CanadaOpenDataPackagesTrueChain {
  source: 'canada-open-data-packages'; kind: 'canada-open-data-packages-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: CanadaOpenDataPackagesChainStage[];
  sendJudgePack: CanadaOpenDataPackagesSendJudgePack;
  bawei: CanadaOpenDataPackagesChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface CanadaOpenDataPackagesTrueChainInput {
  catalog: CanadaOpenDataPackagesCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleCanadaOpenDataPackagesTrueChain(
  input: CanadaOpenDataPackagesTrueChainInput,
): CanadaOpenDataPackagesTrueChain {
  const card = validateCanadaOpenDataPackagesCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildCanadaOpenDataPackagesSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: CanadaOpenDataPackagesTrueReadback | null = input.readback === undefined
    ? null : validateCanadaOpenDataPackagesTrueReadback(card, input.readback);
  const lic: CanadaOpenDataPackagesLicenseCheck | null = input.license === undefined
    ? null : validateCanadaOpenDataPackagesLicenseCheck(sha, input.license);
  let bawei: CanadaOpenDataPackagesChainBawei;
  if (rb && lic) {
    const v = judgeCanadaOpenDataPackagesBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeCanadaOpenDataPackagesBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false;署名义务未核不假设
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('canada-open-data-packages true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: CanadaOpenDataPackagesChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(result.count q=climate 查询口径,样本第一页三条非全部加拿大开放数据集明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-id checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} entries=${rb.entries.map((e) => `${e.id}:${e.title}/${e.licenseId}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 id 官方 package_show 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked,commercialAll=true 仅 ca-ogl-lgo(Open Government Licence - Canada)许可数据集口径非全目录一揽子,attributionRequired=true 须署名,豁免个人信息/第三方权利/名称徽章logo/其他知识产权']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'canada-open-data-packages', kind: 'canada-open-data-packages-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
