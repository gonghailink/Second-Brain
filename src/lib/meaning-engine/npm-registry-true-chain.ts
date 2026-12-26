// 意义引擎第三十六门 npm Registry 真链总装核（CMD254·liudi-real-s3at-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与包名序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false 单列
// (npm 无一揽子商用再分发许可,样本包各 MIT 须保留声明,
// attributionRequired=true,涉商用停报掌舵人,不冒充已售卖/已验收);
// totalResults=580852 为 text=react 查询口径,非全部 npm 包。
// 真读 done=逐包 /latest 真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,pending 清单逐项列明,不垫数、不自销账。
import { validateNpmCatalogCard, type NpmCatalogCard } from './npm-registry-catalog-card';
import {
  buildNpmSendJudgePack, judgeNpmBaweiInitial,
  type NpmSendJudgePack, type NpmBaweiDim,
} from './npm-registry-send-judge-pack';
import { judgeNpmBawei } from './npm-registry-bawei-verdict';
import { validateNpmTrueReadback, type NpmTrueReadback } from './npm-registry-true-readback';
import { validateNpmLicenseCheck, type NpmLicenseCheck } from './npm-registry-license-check';

export type NpmChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface NpmChainStage {
  stage: string; state: NpmChainStageState; evidence: string; pending: string | null;
}
export interface NpmChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: NpmBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface NpmTrueChain {
  source: 'npm-registry'; kind: 'npm-registry-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: NpmChainStage[];
  sendJudgePack: NpmSendJudgePack;
  bawei: NpmChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface NpmTrueChainInput {
  catalog: NpmCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleNpmTrueChain(input: NpmTrueChainInput): NpmTrueChain {
  const card = validateNpmCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildNpmSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: NpmTrueReadback | null = input.readback === undefined
    ? null : validateNpmTrueReadback(card, input.readback);
  const lic: NpmLicenseCheck | null = input.license === undefined
    ? null : validateNpmLicenseCheck(sha, input.license);
  let bawei: NpmChainBawei;
  if (rb && lic) {
    const v = judgeNpmBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeNpmBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:初判 commercialAll=false,许可核后仍 false(无一揽子再分发),署名须保留
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('npm true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: NpmChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(text=react查询口径非全部npm包) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-package /latest checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} packages=${rb.entries.map((e) => `${e.name}@${e.version}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐包真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:npm 无一揽子商用再分发许可,commercialAll=false,样本包各 MIT 须保留声明 attributionRequired=true,涉商用停报掌舵人,不冒充已售卖/已验收']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'npm-registry', kind: 'npm-registry-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
