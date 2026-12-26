// The Met 部门目录真读回读校验（CMD254·liudi-real-s1j6-1225）
// 官方端点复抓 HTTP200 1067B sha 与目录卡全等无漂移，
// departments 数组长 19 与目录卡 totalResults 一致；
// 前三条 departmentId/displayName match 3/3；
// 样本不收作品明细。
import type { MetDepartmentsCatalogCard } from './met-departments-catalog-card';
export interface MetDepartmentsReadbackEntry { departmentId: number; displayName: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface MetDepartmentsTrueReadback { source: 'met-departments'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: MetDepartmentsReadbackEntry[]; accepted: false; price: null; }
export function validateMetDepartmentsTrueReadback(card: MetDepartmentsCatalogCard, rb: any): MetDepartmentsTrueReadback {
  if (!rb || rb.source !== 'met-departments' || rb.trueReadback !== 'done') throw new Error('met-departments readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('met-departments readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 19 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('met-departments readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.departmentId !== c.departmentId || e.displayName !== c.displayName || Object.keys(e).length !== 6 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== card.bytes || e.refetchSha256 !== card.sha256) throw new Error(`met-departments readback entry mismatch ${e.departmentId}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('met-departments readback accepted/price');
  return rb as MetDepartmentsTrueReadback;
}
