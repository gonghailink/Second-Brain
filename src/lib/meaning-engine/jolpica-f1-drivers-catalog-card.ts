// 意义引擎第九十四门 Jolpica F1 车手正式目录卡（CMD254·liudi-real-s1e8-1225）
// 草案证据（ninetyfourth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=37 为
// MRData.total 2026 赛季车手清单口径，样本为清单前三条，非全部 F1
// 历史车手明细；样本只收 driverId/code/nationality/permanentNumber，
// 不收姓名/出生日期/url；许可未核、商用不假设。
import {
  verifyJolpicaF1DriversCatalogDraft,
  type JolpicaF1DriversCatalogDraft,
} from './jolpica-f1-drivers-catalog-draft';
export type JolpicaCatalogCard = Omit<JolpicaF1DriversCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const DRIVER_ID_RE = /^[a-z0-9_]+$/;
const CODE_RE = /^[A-Z]{3}$/;
export function validateJolpicaCatalogCard(v: unknown): JolpicaCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('jolpica-f1-drivers card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('jolpica-f1-drivers card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as JolpicaF1DriversCatalogDraft;
  const r = verifyJolpicaF1DriversCatalogDraft(draft);
  if (!r.ok) throw new Error(`jolpica-f1-drivers card invalid: ${r.errors.join(',')}`);
  if (draft.query !== '2026/drivers?limit=3') {
    throw new Error('jolpica-f1-drivers query scope mismatch');
  }
  if (draft.totalResults !== 37) {
    throw new Error('jolpica-f1-drivers totalResults must be 37 (2026 season drivers list, not shrunk)');
  }
  for (const e of draft.entries) {
    if (!DRIVER_ID_RE.test(e.driverId) || !CODE_RE.test(e.code) || !e.nationality
      || !/^\d+$/.test(e.permanentNumber)
      || 'givenName' in e || 'familyName' in e || 'dateOfBirth' in e || 'url' in e) {
      throw new Error('jolpica-f1-drivers entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('jolpica-f1-drivers fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { JolpicaF1DriversCatalogDraft };
