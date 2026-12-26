// 意义引擎第一百三十一门 The Met 部门目录正式目录卡（CMD254·liudi-real-s1j5-1225）
// 草案证据（hundredthirtyone-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=19 为 departments
// 数组长度口径，样本前三条，非全部部门明细；样本只收 departmentId/displayName，
// 不收作品明细；许可 unchecked、商用不假设。
import {
  verifyMetDepartmentsCatalogDraft,
  type MetDepartmentsCatalogDraft,
} from './met-departments-catalog-draft';
export type MetDepartmentsCatalogCard = Omit<MetDepartmentsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_IDS = [1, 3, 4];
export function validateMetDepartmentsCatalogCard(v: unknown): MetDepartmentsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('met-departments card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('met-departments card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as MetDepartmentsCatalogDraft;
  const r = verifyMetDepartmentsCatalogDraft(draft);
  if (!r.ok) throw new Error(`met-departments card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'departments') {
    throw new Error('met-departments query scope mismatch');
  }
  if (draft.totalResults !== 19) {
    throw new Error('met-departments totalResults must stay 19 array-length scope');
  }
  const ids = draft.entries.map((e) => e.departmentId);
  if (JSON.stringify(ids) !== JSON.stringify(EXPECTED_IDS)) {
    throw new Error('met-departments entry ids incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['objectIDs', 'objectID', 'title', 'primaryImage']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`met-departments entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('met-departments fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { MetDepartmentsCatalogDraft };
