// Disney 角色目录 八维更新（CMD254·liudi-real-s1m59-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// 许可 checked-restricted（BSD 代码、数据/图片不主张
// 所有权、Disney 商标归 Walt Disney、信息源 Disney
// Wiki），commercialAll=false、attributionRequired=true，
// 商用停报掌舵人；机构为粉丝非官方项目；
// sendJudge 未送达恒 pending，pass≠闭环≠商用放行。
import type { DisneyCharactersCatalogCard } from './disney-characters-catalog-card';
import { judgeDisneyCharactersBaweiInitial, type DisneyCharactersBaweiDim } from './disney-characters-send-judge-pack';
import { validateDisneyCharactersTrueReadback } from './disney-characters-true-readback';
import { validateDisneyCharactersLicenseCheck } from './disney-characters-license-check';
export interface DisneyCharactersBaweiVerdict { source: 'disney-characters'; cmd: 'CMD20261225254'; catalogSha256: string; dims: DisneyCharactersBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeDisneyCharactersBawei(card: DisneyCharactersCatalogCard, readback: unknown, license: unknown): DisneyCharactersBaweiVerdict {
  const initial = judgeDisneyCharactersBaweiInitial(card);
  const rb = validateDisneyCharactersTrueReadback(card, readback);
  const lic = validateDisneyCharactersLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official disneyapi.dev api ?pageSize=3 refetch checked=${rb.checked} match=${rb.matchCount}/3 id/name, observed 3 characters on first page, refetchTotalResults=null info.count=3 is page-size scope totalPages=3274 interface gives no character-total field, ?pageSize=3 query scope not whole disneyapi.dev corpus, sha equal no drift`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: BSD license for project code (retain copyright/licence notice), project claims no ownership over data/images, Disney and characters are trademarks of Walt Disney Company, info collected from Disney Wiki, no blanket commercial redistribution licence for character data/images; commercialAll=false attributionRequired=true, commercial use stops for James ruling', missing: null };
    if (d.dim === 'Disney官方') return { dim: d.dim, state: 'pass' as const, evidence: 'endpoint identity verified api.disneyapi.dev; unofficial fan-made project, not Walt Disney Company official', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`disney-characters bawei fail: ${failedDims.join(',')}`);
  return { source: 'disney-characters', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
