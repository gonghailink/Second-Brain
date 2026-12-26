// DBnomics 真读回读校验（CMD254·liudi-real-s1bt-1225）
// 逐数据集官方 api.db.nomics.world/v22/datasets/{provider}/{code}
// 复抓 3/3 HTTP200（13860/7980/100370B），code/name/providerCode/
// providerName/nbSeries 与目录卡全字段 match 3/3；nbMatchingSeries
// 为 search 查询口径、逐数据集响应无此字段，不冒充已对；
// totalResults=329 仍为 results.num_found、search q=climate 查询
// 口径，样本为第一页三条，非全部 DBnomics 数据集明细；
// 样本不收 description 长文。
import type { DbnomicsDatasetsCatalogCard } from './dbnomics-datasets-catalog-card';
export interface DbnomicsReadbackEntry { code: string; name: string; providerCode: string; providerName: string; nbSeries: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface DbnomicsTrueReadback { source: 'dbnomics-datasets'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: DbnomicsReadbackEntry[]; accepted: false; price: null; }
export function validateDbnomicsTrueReadback(card: DbnomicsDatasetsCatalogCard, rb: any): DbnomicsTrueReadback {
  if (!rb || rb.source !== 'dbnomics-datasets' || rb.trueReadback !== 'done') throw new Error('dbnomics readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('dbnomics readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('dbnomics readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.code !== c.code || e.name !== c.name || e.providerCode !== c.providerCode || e.providerName !== c.providerName || e.nbSeries !== c.nbSeries || 'description' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`dbnomics readback entry mismatch ${e.code}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('dbnomics readback accepted/price');
  return rb as DbnomicsTrueReadback;
}
