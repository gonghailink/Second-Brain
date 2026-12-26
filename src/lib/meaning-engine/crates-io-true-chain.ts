// 意义引擎第四十八门 crates.io Rust 注册表真链总装核（CMD254·liudi-real-s3bf-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 crate id 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (官方 llms.txt 只明示 API 数据访问限,未明示注册表元数据一揽子
// 商用再分发许可,各 crate 代码自有许可,涉商用停报掌舵人),
// attributionRequired=false,不冒充已售卖/已验收;
// totalResults=423264 为 meta.total 注册表 crate 总数口径,样本为
// 下载量前三,非全部 crate 明细;下载量为抓取时刻快照,真读复抓
// meta.total 423281(+17 注册表增长漂移如实登记不藏)。
// 真读 done=逐 crate 真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateCratesIoCatalogCard,
  type CratesIoCatalogCard,
} from './crates-io-catalog-card';
import {
  buildCratesIoSendJudgePack, judgeCratesIoBaweiInitial,
  type CratesIoSendJudgePack, type CratesIoBaweiDim,
} from './crates-io-send-judge-pack';
import { judgeCratesIoBawei } from './crates-io-bawei-verdict';
import {
  validateCratesIoTrueReadback,
  type CratesIoTrueReadback,
} from './crates-io-true-readback';
import {
  validateCratesIoLicenseCheck,
  type CratesIoLicenseCheck,
} from './crates-io-license-check';

export type CratesIoChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface CratesIoChainStage {
  stage: string; state: CratesIoChainStageState; evidence: string; pending: string | null;
}
export interface CratesIoChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: CratesIoBaweiDim[];
  commercialAll: false; attributionRequired: false; catalogSha256: string;
}
export interface CratesIoTrueChain {
  source: 'crates-io'; kind: 'crates-io-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: CratesIoChainStage[];
  sendJudgePack: CratesIoSendJudgePack;
  bawei: CratesIoChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: false;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface CratesIoTrueChainInput {
  catalog: CratesIoCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleCratesIoTrueChain(
  input: CratesIoTrueChainInput,
): CratesIoTrueChain {
  const card = validateCratesIoCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildCratesIoSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: CratesIoTrueReadback | null = input.readback === undefined
    ? null : validateCratesIoTrueReadback(card, input.readback);
  const lic: CratesIoLicenseCheck | null = input.license === undefined
    ? null : validateCratesIoLicenseCheck(sha, input.license);
  let bawei: CratesIoChainBawei;
  if (rb && lic) {
    const v = judgeCratesIoBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeCratesIoBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,署名义务恒 false
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('crates-io true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: CratesIoChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(meta.total 注册表总数口径,样本下载量前三非全部 crate 明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-crate checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotal=${rb.refetchTotalResults}(+${rb.refetchTotalResults - pack.catalog.totalResults} 注册表增长漂移如实登记) crates=${rb.entries.map((e) => `${e.id}:${e.maxVersion}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 crate 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:官方 llms.txt 只明示 API 数据访问限(最高 1 次/秒+识别性 User-Agent),未明示注册表元数据一揽子商用再分发许可,commercialAll=false,各 crate 代码自有许可,涉商用停报掌舵人,attributionRequired=false']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'crates-io', kind: 'crates-io-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: false,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
