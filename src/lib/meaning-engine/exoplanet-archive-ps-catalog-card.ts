// 意义引擎第一百七十三门 NASA 系外行星档案 ps 表正式目录卡
// (CMD254·liudi-real-s1m30-1225)
// 草案证据原样升级 status，三 pending 不变。接口未给总数
// totalResults=null 不垫数，样本前三非全部明细；样本只收
// plName/hostname/discYear，不收轨道/质量/半径等明细列；
// 许可 unchecked、商用不假设。
import {
  verifyExoplanetArchivePsCatalogDraft,
  type ExoplanetArchivePsCatalogDraft,
} from './exoplanet-archive-ps-catalog-draft';
export type ExoplanetArchivePsCatalogCard = Omit<ExoplanetArchivePsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_NAMES = ['Kepler-14 b', 'KMT-2017-BLG-0428L b', 'OGLE-2016-BLG-1190L b'];
export function validateExoplanetArchivePsCatalogCard(v: unknown): ExoplanetArchivePsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('exoplanet-archive-ps card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('exoplanet-archive-ps card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as ExoplanetArchivePsCatalogDraft;
  const r = verifyExoplanetArchivePsCatalogDraft(draft);
  if (!r.ok) throw new Error(`exoplanet-archive-ps card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('exoplanet-archive-ps totalResults must stay null (no total given)');
  }
  const names = draft.entries.map((e) => e.plName);
  if (JSON.stringify(names) !== JSON.stringify(EXPECTED_NAMES)) {
    throw new Error('exoplanet-archive-ps entry names incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['pl_orbper', 'pl_bmasse', 'pl_rade', 'sy_dist']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`exoplanet-archive-ps entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('exoplanet-archive-ps fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { ExoplanetArchivePsCatalogDraft };
