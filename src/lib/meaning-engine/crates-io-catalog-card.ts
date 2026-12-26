// 意义引擎第四十八门 crates.io Rust 包注册表正式目录卡（CMD254·liudi-real-s3bd-1225）
// 草案证据（fortyeighth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=423264 为
// meta.total 注册表 crate 总数口径，样本为下载量前三，非全部 crate 明细；
// 下载量为抓取时刻快照，许可未核，商用不假设。
import {
  verifyCratesIoCatalogDraft,
  type CratesIoCatalogDraft,
} from './crates-io-catalog-draft';
export type CratesIoCatalogCard = Omit<CratesIoCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const CRATES_IO_TOTAL = 423264;
export function validateCratesIoCatalogCard(v: unknown): CratesIoCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('crates-io card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('crates-io card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as CratesIoCatalogDraft;
  const r = verifyCratesIoCatalogDraft(draft);
  if (!r.ok) throw new Error(`crates-io card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'crates per_page=3 sort=downloads') {
    throw new Error('crates-io query scope mismatch');
  }
  if (draft.totalResults !== CRATES_IO_TOTAL) {
    throw new Error('crates-io totalResults must be 423264');
  }
  for (const e of draft.entries) {
    if (!e.id || !e.name || !(e.downloads >= 0) || !(e.recentDownloads >= 0)
      || !e.maxVersion || !Number.isInteger(e.numVersions) || e.numVersions <= 0
      || !e.description || Number.isNaN(Date.parse(e.updatedAt))) {
      throw new Error('crates-io entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('crates-io fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { CratesIoCatalogDraft };
