// 意义引擎第七十六门 IBGE 巴西州目录正式目录卡（CMD254·liudi-real-s2bz-1225）
// 草案证据（seventysixth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=27 为
// localidades/estados 数组长度巴西联邦州清单口径，样本为前三条，
// 非全部州条文明细；样本只收 id/sigla/name/regionId/regionSigla/regionName；
// 许可未核，商用不假设。
import {
  verifyIbgeEstadosCatalogDraft,
  type IbgeEstadosCatalogDraft,
} from './ibge-estados-catalog-draft';
export type IbgeEstadosCatalogCard = Omit<IbgeEstadosCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const IBGE_ESTADOS_TOTAL = 27;
const SIGLA_RE = /^[A-Z]{2}$/;
export function validateIbgeEstadosCatalogCard(v: unknown): IbgeEstadosCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('ibge-estados card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('ibge-estados card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as IbgeEstadosCatalogDraft;
  const r = verifyIbgeEstadosCatalogDraft(draft);
  if (!r.ok) throw new Error(`ibge-estados card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'api/v1/localidades/estados') {
    throw new Error('ibge-estados query scope mismatch');
  }
  if (draft.totalResults !== IBGE_ESTADOS_TOTAL) {
    throw new Error('ibge-estados totalResults must be 27');
  }
  for (const e of draft.entries) {
    if (!Number.isInteger(e.id) || e.id <= 0
      || !SIGLA_RE.test(e.sigla)
      || !e.name
      || !Number.isInteger(e.regionId) || e.regionId <= 0
      || !e.regionSigla
      || !e.regionName) {
      throw new Error('ibge-estados entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('ibge-estados fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { IbgeEstadosCatalogDraft };
