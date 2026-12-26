// 意义引擎第六十八门 CISA 已知被利用漏洞目录 KEV 真链总装核
// (CMD254·liudi-real-s6c6-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 cveID 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted:官方 KEV 目录页与隐私政策页已抓,未见
// public-domain 或一揽子商用再分发声明,亦未见署名义务声明,
// 商用停报掌舵人),attributionRequired=false,不冒充已售卖/已验收;
// totalResults=1867 为 count 字段、全 KEV 目录口径,样本为前三条,
// 非全部条目明细;样本不收 vulnerabilityName/shortDescription/
// requiredAction/notes。
// 真读 done=官方 feed 复抓 sha 全等+样本 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateCisaKevCatalogCard, type CisaKevCatalogCard,
} from './cisa-kev-catalog-card';
import {
  buildCisaKevSendJudgePack, judgeCisaKevBaweiInitial,
  type CisaKevSendJudgePack, type CisaKevBaweiDim,
} from './cisa-kev-send-judge-pack';
import { judgeCisaKevBawei } from './cisa-kev-bawei-verdict';
import {
  validateCisaKevTrueReadback, type CisaKevTrueReadback,
} from './cisa-kev-true-readback';
import {
  validateCisaKevLicenseCheck, type CisaKevLicenseCheck,
} from './cisa-kev-license-check';

export type CisaKevChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface CisaKevChainStage {
  stage: string; state: CisaKevChainStageState; evidence: string; pending: string | null;
}
export interface CisaKevChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: CisaKevBaweiDim[];
  commercialAll: false; attributionRequired: false; catalogSha256: string;
}
export interface CisaKevTrueChain {
  source: 'cisa-kev'; kind: 'cisa-kev-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: CisaKevChainStage[];
  sendJudgePack: CisaKevSendJudgePack;
  bawei: CisaKevChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: false;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface CisaKevTrueChainInput {
  catalog: CisaKevCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleCisaKevTrueChain(input: CisaKevTrueChainInput): CisaKevTrueChain {
  const card = validateCisaKevCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildCisaKevSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: CisaKevTrueReadback | null = input.readback === undefined
    ? null : validateCisaKevTrueReadback(card, input.readback);
  const lic: CisaKevLicenseCheck | null = input.license === undefined
    ? null : validateCisaKevLicenseCheck(sha, input.license);
  let bawei: CisaKevChainBawei;
  if (rb && lic) {
    const v = judgeCisaKevBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeCisaKevBaweiInitial(card);
    bawei = {
      verdict: v.verdict === 'pass' ? 'pending' : v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,attributionRequired=false(未见署名义务声明)
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('cisa-kev true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: CisaKevChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} catalogVersion=${card.catalogVersion} totalResults=${pack.catalog.totalResults}(count 字段全 KEV 目录口径,样本前三条非全部条目明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `feed-refetch checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} refetchCatalogVersion=${rb.refetchCatalogVersion} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => `${e.cveID}:${e.vendorProject}:${e.product}:${e.cwes.join('/')}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方 feed 复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,官方 KEV 目录页与隐私政策页未见 public-domain 或一揽子商用再分发声明,commercialAll=false,商用停报掌舵人,attributionRequired=false']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'cisa-kev', kind: 'cisa-kev-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: false,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
