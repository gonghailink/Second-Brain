// Catalogue of Life 真读回读校验（CMD254·liudi-real-s3bi-1225）
// 逐数据集官方 api.catalogueoflife.org/dataset/{key} 复抓 3/3
// HTTP200（10155/3184/2772B），key/title/alias/type/origin/
// version/size 与目录卡全字段 match 3/3；逐数据集 license 字段
// 如实登记（cc by/cc by/cc0）；totalResults=65722 仍为 total、
// 数据集注册表总数口径，样本为第一页三条，非全部数据集明细；
// 样本不收 publisher/contact/creator 邮箱与地址。
import type { CatalogueOfLifeDatasetsCatalogCard } from './catalogue-of-life-datasets-catalog-card';
export interface CatalogueOfLifeReadbackEntry { key: number; title: string; alias: string; type: string; origin: string; version: string; size: number; license: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface CatalogueOfLifeTrueReadback { source: 'catalogue-of-life-datasets'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: CatalogueOfLifeReadbackEntry[]; accepted: false; price: null; }
const LICENSES = ['cc by', 'cc by', 'cc0'];
export function validateCatalogueOfLifeTrueReadback(card: CatalogueOfLifeDatasetsCatalogCard, rb: any): CatalogueOfLifeTrueReadback {
  if (!rb || rb.source !== 'catalogue-of-life-datasets' || rb.trueReadback !== 'done') throw new Error('catalogue-of-life readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('catalogue-of-life readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('catalogue-of-life readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.key !== c.key || e.title !== c.title || e.alias !== c.alias || e.type !== c.type || e.origin !== c.origin || e.version !== c.version || e.size !== c.size || e.license !== LICENSES[i] || 'publisher' in e || 'email' in e || 'address' in e || 'contact' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`catalogue-of-life readback entry mismatch ${e.key}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('catalogue-of-life readback accepted/price');
  return rb as CatalogueOfLifeTrueReadback;
}
