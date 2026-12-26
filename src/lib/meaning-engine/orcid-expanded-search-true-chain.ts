// 意义引擎第五十三门 ORCID 研究者识别码 expanded-search 真链总装核（CMD254·liudi-real-s6bm-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 ORCID iD 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=true
// 仅公开 Record Data 范围(Terms of Use 含 commercial uses、
// Public Data File CC0 1.0 Universal),链接材料与 ORCID 商标不在内,
// attributionRequired=false(条款未述署名义务),不冒充已售卖/已验收;
// totalResults=55584 为 num-found、affiliation-org-name=
// "University of Oxford" 查询口径,样本为前三条,非全部 ORCID 记录;
// 样本不收邮箱。真读 done=逐 iD 真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateOrcidCatalogCard,
  type OrcidCatalogCard,
} from './orcid-expanded-search-catalog-card';
import {
  buildOrcidSendJudgePack, judgeOrcidBaweiInitial,
  type OrcidSendJudgePack, type OrcidBaweiDim,
} from './orcid-expanded-search-send-judge-pack';
import { judgeOrcidBawei } from './orcid-expanded-search-bawei-verdict';
import {
  validateOrcidTrueReadback,
  type OrcidTrueReadback,
} from './orcid-expanded-search-true-readback';
import {
  validateOrcidLicenseCheck,
  type OrcidLicenseCheck,
} from './orcid-expanded-search-license-check';

export type OrcidChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface OrcidChainStage {
  stage: string; state: OrcidChainStageState; evidence: string; pending: string | null;
}
export interface OrcidChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: OrcidBaweiDim[];
  commercialAll: boolean; attributionRequired: false; catalogSha256: string;
}
export interface OrcidTrueChain {
  source: 'orcid-expanded-search'; kind: 'orcid-expanded-search-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: OrcidChainStage[];
  sendJudgePack: OrcidSendJudgePack;
  bawei: OrcidChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: false;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface OrcidTrueChainInput {
  catalog: OrcidCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleOrcidTrueChain(
  input: OrcidTrueChainInput,
): OrcidTrueChain {
  const card = validateOrcidCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildOrcidSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: OrcidTrueReadback | null = input.readback === undefined
    ? null : validateOrcidTrueReadback(card, input.readback);
  const lic: OrcidLicenseCheck | null = input.license === undefined
    ? null : validateOrcidLicenseCheck(sha, input.license);
  let bawei: OrcidChainBawei;
  if (rb && lic) {
    const v = judgeOrcidBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeOrcidBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,署名义务恒 false
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('orcid true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: OrcidChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(num-found affiliation-org-name University of Oxford 查询口径,样本前三条非全部 ORCID 记录) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-iD checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} ids=${rb.entries.map((e) => `${e.orcidId}(${e.givenNames} ${e.familyNames})`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 iD 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:Terms of Use 含 commercial uses、Public Data File CC0 1.0 Universal,commercialAll=true 仅公开 Record Data 范围(链接材料与 ORCID 商标不在内),attributionRequired=false(条款未述署名义务)']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'orcid-expanded-search', kind: 'orcid-expanded-search-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: false,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
