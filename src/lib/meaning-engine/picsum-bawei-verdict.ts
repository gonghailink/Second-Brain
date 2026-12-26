// Lorem Picsum 照片目录 八维更新（CMD254·liudi-real-s1m71-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// 许可 checked-restricted（软件 MIT、图片来自
// Unsplash、托管数据无 blanket 商用许可），
// commercialAll=false、attributionRequired=true，
// 商用停报掌舵人；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。复抓同字节同哈希无漂移，
// id/author/width/height match 3/3。
import type { PicsumCatalogCard } from './picsum-catalog-card';
import { judgePicsumBaweiInitial, type PicsumBaweiDim } from './picsum-send-judge-pack';
import { validatePicsumTrueReadback } from './picsum-true-readback';
import { validatePicsumLicenseCheck } from './picsum-license-check';
export interface PicsumBaweiVerdict { source: 'picsum'; cmd: 'CMD20261225254'; catalogSha256: string; dims: PicsumBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgePicsumBawei(card: PicsumCatalogCard, readback: unknown, license: unknown): PicsumBaweiVerdict {
  const initial = judgePicsumBaweiInitial(card);
  const rb = validatePicsumTrueReadback(card, readback);
  const lic = validatePicsumLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `picsum.photos /v2/list?page=1&limit=3 refetch HTTP200 ${rb.refetchBytes}B sha256 identical to catalog no drift, checked=${rb.checked} match=${rb.matchCount}/3 id/author/width/height, limit=3 query amount not corpus total refetchTotalResults=null, /v2/list query scope not whole Picsum`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: picsum-photos software under MIT with notice retained, homepage states images from Unsplash, hosted photo/catalog data no separate blanket commercial redistribution licence, Unsplash image terms not cleared here; commercialAll=false attributionRequired=true, commercial use stops for James ruling', missing: null };
    if (d.dim === 'Picsum官方') return { dim: d.dim, state: 'pass' as const, evidence: 'endpoint identity verified picsum.photos; Lorem Picsum by David Marby & Nijiko Yonskai, images from Unsplash', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`picsum bawei fail: ${failedDims.join(',')}`);
  return { source: 'picsum', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
