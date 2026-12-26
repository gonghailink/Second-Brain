// 意义引擎第七十门 NASA/JPL 小行星近距离接近正式目录卡（CMD254·liudi-real-s1c4-1225）
// 草案证据（seventieth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=31 为
// cad.api?limit=3 默认查询窗近距离接近记录口径，样本为前三条，非全部
// 接近明细；样本只收 designation/orbitId/closeApproachDate/distanceAu/
// velocityRelKmS/absoluteMagnitudeH，不收轨道不确定度明细；许可未核，
// 商用不假设。
import {
  verifyJplCadCatalogDraft,
  type JplCadCatalogDraft,
} from './jpl-cad-catalog-draft';
export type JplCadCatalogCard = Omit<JplCadCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const JPL_CAD_TOTAL = 31;
const DES_RE = /^[0-9]{4} [A-Z]{1,2}[0-9]*$/;
const DATE_RE = /^[0-9]{4}-[A-Z][a-z]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}$/;
export function validateJplCadCatalogCard(v: unknown): JplCadCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('jpl-cad card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('jpl-cad card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as JplCadCatalogDraft;
  const r = verifyJplCadCatalogDraft(draft);
  if (!r.ok) throw new Error(`jpl-cad card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'cad.api?limit=3') {
    throw new Error('jpl-cad query scope mismatch');
  }
  if (draft.totalResults !== JPL_CAD_TOTAL) {
    throw new Error('jpl-cad totalResults must be 31');
  }
  for (const e of draft.entries) {
    if (!DES_RE.test(e.designation)
      || !e.orbitId
      || !DATE_RE.test(e.closeApproachDate)
      || !(e.distanceAu > 0)
      || !(e.velocityRelKmS > 0)
      || 'orbitUncertainty' in e
      || 'description' in e) {
      throw new Error('jpl-cad entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('jpl-cad fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { JplCadCatalogDraft };
