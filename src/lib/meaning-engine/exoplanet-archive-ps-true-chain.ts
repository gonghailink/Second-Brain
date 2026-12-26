// 意义引擎第一百七十三门 NASA 系外行星 ps 表真链总装核
// (CMD254·liudi-real-s1m32-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(Kepler-14 b:Kepler-14:2011 /
// KMT-2017-BLG-0428L b:KMT-2017-BLG-0428L:2023 /
// OGLE-2016-BLG-1190L b:OGLE-2016-BLG-1190L:2017)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,官方 Acknowledgements 页要求使用档案服务的
// 出版物致谢 Archive 由 Caltech 依 NASA 合同运营、具体文献引用
// 另行致谢;官方页未见 ps 表元数据 blanket 商用再分发许可,故不
// 假设 blanket 商用再分发),attributionRequired=true,商用停报
// 掌舵人,不冒充已售卖/已验收;接口未给总数 totalResults=null
// 不垫数,非 ps 表全集,样本前三非全部明细;样本只收
// plName/hostname/discYear,不收轨道/质量/半径等明细列。
// 真读 done=复抓同字节 257B+sha 全等+plName/hostname/discYear
// match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateExoplanetArchivePsCatalogCard, type ExoplanetArchivePsCatalogCard,
} from './exoplanet-archive-ps-catalog-card';
import {
  buildExoplanetArchivePsSendJudgePack, judgeExoplanetArchivePsBaweiInitial,
  type ExoplanetArchivePsSendJudgePack, type ExoplanetArchivePsBaweiDim,
} from './exoplanet-archive-ps-send-judge-pack';
import { judgeExoplanetArchivePsBawei } from './exoplanet-archive-ps-bawei-verdict';
import {
  validateExoplanetArchivePsTrueReadback, type ExoplanetArchivePsTrueReadback,
} from './exoplanet-archive-ps-true-readback';
import {
  validateExoplanetArchivePsLicenseCheck, type ExoplanetArchivePsLicenseCheck,
} from './exoplanet-archive-ps-license-check';

export type ExoplanetArchivePsChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface ExoplanetArchivePsChainStage {
  stage: string; state: ExoplanetArchivePsChainStageState; evidence: string; pending: string | null;
}
export interface ExoplanetArchivePsChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: ExoplanetArchivePsBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface ExoplanetArchivePsTrueChain {
  source: 'exoplanet-archive-ps'; kind: 'exoplanet-archive-ps-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: ExoplanetArchivePsChainStage[];
  sendJudgePack: ExoplanetArchivePsSendJudgePack;
  bawei: ExoplanetArchivePsChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface ExoplanetArchivePsTrueChainInput {
  catalog: ExoplanetArchivePsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleExoplanetArchivePsTrueChain(
  input: ExoplanetArchivePsTrueChainInput,
): ExoplanetArchivePsTrueChain {
  const card = validateExoplanetArchivePsCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildExoplanetArchivePsSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: ExoplanetArchivePsTrueReadback | null = input.readback === undefined
    ? null : validateExoplanetArchivePsTrueReadback(card, input.readback);
  const lic: ExoplanetArchivePsLicenseCheck | null = input.license === undefined
    ? null : validateExoplanetArchivePsLicenseCheck(sha, input.license);
  let bawei: ExoplanetArchivePsChainBawei;
  if (rb && lic) {
    const v = judgeExoplanetArchivePsBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeExoplanetArchivePsBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('exoplanet-archive-ps true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: ExoplanetArchivePsChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=null(接口未给总数不垫数,非ps表全集,样本前三非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.plName).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(官方致谢页要求致谢 Caltech 依 NASA 合同运营,未见 ps 表元数据 blanket 商用再分发许可,不假设 blanket 商用),attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'exoplanet-archive-ps', kind: 'exoplanet-archive-ps-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
