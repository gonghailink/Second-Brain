// WoRMS 八维更新（CMD254·liudi-real-s3d4-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=true 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { WormsAphiaRecordsCatalogCard } from './worms-aphia-records-catalog-card';
import { judgeWormsAphiaRecordsBaweiInitial, type WormsAphiaRecordsBaweiDim } from './worms-aphia-records-send-judge-pack';
import { validateWormsAphiaRecordsTrueReadback } from './worms-aphia-records-true-readback';
import { validateWormsAphiaRecordsLicenseCheck } from './worms-aphia-records-license-check';
export interface WormsAphiaRecordsBaweiVerdict { source: 'worms-aphia-records'; cmd: 'CMD20261225254'; catalogSha256: string; dims: WormsAphiaRecordsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeWormsAphiaRecordsBawei(card: WormsAphiaRecordsCatalogCard, readback: unknown, license: unknown): WormsAphiaRecordsBaweiVerdict {
  const initial = judgeWormsAphiaRecordsBaweiInitial(card);
  const rb = validateWormsAphiaRecordsTrueReadback(card, readback);
  const lic = validateWormsAphiaRecordsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official WoRMS REST refetch bytes=${rb.refetchBytes} sha equal totalResults=null(not padded) per-AphiaID checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.aphiaId).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: WoRMS page text CC-BY unrestricted use provided cited unless stated otherwise, images default CC BY-NC-SA, entire-database redistribution not permitted without prior written agreement; commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`worms-aphia-records bawei fail: ${failedDims.join(',')}`);
  return { source: 'worms-aphia-records', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
