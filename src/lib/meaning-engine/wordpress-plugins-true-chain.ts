// 意义引擎第一百六十二门 WordPress.org 插件目录真链总装核
// (CMD254·liudi-real-s3k23-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(elementor/wordpress-seo/contact-form-7)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,官方 Detailed Plugin Guidelines 明示插件目录
// 托管的一切 code/data/images 须遵守 GPL 或 GPL 兼容许可、
// GPLv2 or later 强烈推荐 copyleft,目录 API 元数据含 rating/
// activeInstalls 统计未见无条件 blanket 商用再分发许可授予),
// attributionRequired=true,商用停报掌舵人,不冒充已售卖/已验收;
// totalResults=80132 明标插件目录查询口径,样本前三条非全部明细;
// 样本只收 name/slug/version/rating/activeInstalls,不收
// description/author/download_link/homepage/icons/tags。
// 真读 done=复抓同字节 38360B+sha 全等+身份 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateWordpressPluginsCatalogCard, type WordpressPluginsCatalogCard,
} from './wordpress-plugins-catalog-card';
import {
  buildWordpressPluginsSendJudgePack, judgeWordpressPluginsBaweiInitial,
  type WordpressPluginsSendJudgePack, type WordpressPluginsBaweiDim,
} from './wordpress-plugins-send-judge-pack';
import { judgeWordpressPluginsBawei } from './wordpress-plugins-bawei-verdict';
import {
  validateWordpressPluginsTrueReadback, type WordpressPluginsTrueReadback,
} from './wordpress-plugins-true-readback';
import {
  validateWordpressPluginsLicenseCheck, type WordpressPluginsLicenseCheck,
} from './wordpress-plugins-license-check';

export type WordpressPluginsChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface WordpressPluginsChainStage {
  stage: string; state: WordpressPluginsChainStageState; evidence: string; pending: string | null;
}
export interface WordpressPluginsChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: WordpressPluginsBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface WordpressPluginsTrueChain {
  source: 'wordpress-plugins'; kind: 'wordpress-plugins-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: WordpressPluginsChainStage[];
  sendJudgePack: WordpressPluginsSendJudgePack;
  bawei: WordpressPluginsChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface WordpressPluginsTrueChainInput {
  catalog: WordpressPluginsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleWordpressPluginsTrueChain(
  input: WordpressPluginsTrueChainInput,
): WordpressPluginsTrueChain {
  const card = validateWordpressPluginsCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildWordpressPluginsSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: WordpressPluginsTrueReadback | null = input.readback === undefined
    ? null : validateWordpressPluginsTrueReadback(card, input.readback);
  const lic: WordpressPluginsLicenseCheck | null = input.license === undefined
    ? null : validateWordpressPluginsLicenseCheck(sha, input.license);
  let bawei: WordpressPluginsChainBawei;
  if (rb && lic) {
    const v = judgeWordpressPluginsBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeWordpressPluginsBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('wordpress-plugins true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: WordpressPluginsChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=80132(插件目录查询口径,样本前三条非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.slug).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(插件目录一切 code/data/images 须 GPL 或 GPL 兼容许可,目录 API 元数据无 blanket 商用再分发许可),attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'wordpress-plugins', kind: 'wordpress-plugins-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
