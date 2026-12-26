// FDIC 真读回读校验（CMD254·liudi-real-s3bm-1225）
// 逐机构官方 api.fdic.gov/banks/Institutions?filters=CERT:{cert}
// 复抓 3/3 HTTP200（386/350/364B），cert/name/stateName/active/
// asset/deposit 与目录卡全字段 match 3/3；清单端点复抓 647B
// sha 与目录卡全等，totalResults=4191 仍为 meta.total、
// ACTIVE:1 查询口径，样本为 CERT 升序前三条，非全部机构明细；
// 样本不收地址与联系方式，asset/deposit 为接口原值单位未核。
import type { FdicInstitutionsCatalogCard } from './fdic-institutions-catalog-card';
export interface FdicReadbackEntry { cert: number; name: string; stateName: string; active: number; asset: number; deposit: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface FdicTrueReadback { source: 'fdic-institutions'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; totalResults: number; listRefetchBytes: number; listRefetchSha256: string; entries: FdicReadbackEntry[]; accepted: false; price: null; }
export function validateFdicTrueReadback(card: FdicInstitutionsCatalogCard, rb: any): FdicTrueReadback {
  if (!rb || rb.source !== 'fdic-institutions' || rb.trueReadback !== 'done') throw new Error('fdic readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('fdic readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('fdic readback counts');
  if (rb.totalResults !== card.totalResults || rb.listRefetchBytes !== card.bytes || rb.listRefetchSha256 !== card.sha256) throw new Error('fdic readback list refetch drift');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.cert !== c.cert || e.name !== c.name || e.stateName !== c.stateName || e.active !== c.active || e.asset !== c.asset || e.deposit !== c.deposit || 'address' in e || 'contact' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`fdic readback entry mismatch ${e.cert}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('fdic readback accepted/price');
  return rb as FdicTrueReadback;
}
