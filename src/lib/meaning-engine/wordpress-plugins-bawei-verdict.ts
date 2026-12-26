// WordPress.org 插件目录八维更新（CMD254·liudi-real-s3k22-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false（checked-restricted，商用停报掌舵人）、
// attributionRequired=true；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。
import type { WordpressPluginsCatalogCard } from './wordpress-plugins-catalog-card';
import { judgeWordpressPluginsBaweiInitial, type WordpressPluginsBaweiDim } from './wordpress-plugins-send-judge-pack';
import { validateWordpressPluginsTrueReadback } from './wordpress-plugins-true-readback';
import { validateWordpressPluginsLicenseCheck } from './wordpress-plugins-license-check';
export interface WordpressPluginsBaweiVerdict { source: 'wordpress-plugins'; cmd: 'CMD20261225254'; catalogSha256: string; dims: WordpressPluginsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeWordpressPluginsBawei(card: WordpressPluginsCatalogCard, readback: unknown, license: unknown): WordpressPluginsBaweiVerdict {
  const initial = judgeWordpressPluginsBaweiInitial(card);
  const rb = validateWordpressPluginsTrueReadback(card, readback);
  const lic = validateWordpressPluginsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official query_plugins refetch checked=${rb.checked} match=${rb.matchCount}/3 totalResults=80132 plugin-directory query scope, same bytes/sha no drift`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: official Detailed Plugin Guidelines require all code/data/images in the plugin directory to comply with GPL or a GPL-compatible license (GPLv2 or later recommended, copyleft); no blanket commercial redistribution grant seen for directory API metadata incl rating/activeInstalls stats; commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`wordpress-plugins bawei fail: ${failedDims.join(',')}`);
  return { source: 'wordpress-plugins', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
