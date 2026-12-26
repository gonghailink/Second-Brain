// GLEIF 真读回读校验（CMD254·liudi-real-s2bg-1225）
// 逐 LEI 官方 api.gleif.org/api/v1/lei-records/{lei} 复抓 3/3 HTTP200，
// lei/legalName/legalNameLanguage/jurisdiction/category/entityStatus/
// registrationStatus 与目录卡全字段 match 3/3；
// totalResults=3540294 仍为 meta.pagination.total LEI 记录总数口径，
// 样本为第一页三条，非全部 LEI 明细；样本不收地址与注册号。
import type { GleifCatalogCard } from './gleif-lei-records-catalog-card';
export interface GleifReadbackEntry { lei: string; legalName: string; legalNameLanguage: string; jurisdiction: string; category: string; entityStatus: string; registrationStatus: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface GleifTrueReadback { source: 'gleif-lei-records'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: GleifReadbackEntry[]; accepted: false; price: null; }
export function validateGleifTrueReadback(card: GleifCatalogCard, rb: any): GleifTrueReadback {
  if (!rb || rb.source !== 'gleif-lei-records' || rb.trueReadback !== 'done') throw new Error('gleif readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('gleif readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('gleif readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.lei !== c.lei || e.legalName !== c.legalName || e.legalNameLanguage !== c.legalNameLanguage || e.jurisdiction !== c.jurisdiction || e.category !== c.category || e.entityStatus !== c.entityStatus || e.registrationStatus !== c.registrationStatus || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`gleif readback entry mismatch ${e.lei}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('gleif readback accepted/price');
  return rb as GleifTrueReadback;
}
