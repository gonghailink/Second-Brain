// 意义引擎第一百四十七门 Socrata 目录发现正式目录卡
// (CMD254·liudi-real-s2m5-1225)
// 草案证据（hundredfortyseven-door-catalog-draft-20261225.json）原样
// 升级 status，三 pending 不变。接口明示 resultSetSize=10000，
// totalResults=10000 明标目录检索口径（非 Socrata 全集），样本前三条
// 非全部数据集明细；样本只收 id/name/type/domain/updatedAt，不收
// description/columns/owner 明细；许可 unchecked、商用不假设。
import {
  verifySocrataCatalogDraft,
  type SocrataCatalogDraft,
} from './socrata-catalog-catalog-draft';
export type SocrataCatalogCard = Omit<SocrataCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_IDS = ['9fxf-t2tr', '3syk-w9eu', 'ryhf-m453'];
export function validateSocrataCatalogCard(v: unknown): SocrataCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('socrata-catalog card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('socrata-catalog card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as SocrataCatalogDraft;
  const r = verifySocrataCatalogDraft(draft);
  if (!r.ok) throw new Error(`socrata-catalog card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'limit=3') throw new Error('socrata-catalog query scope mismatch');
  if (draft.totalResults !== 10000 || !draft.totalResultsScope.includes('resultSetSize')) {
    throw new Error('socrata-catalog totalResults must stay 10000 resultSetSize scope');
  }
  const ids = draft.entries.map((e) => e.id);
  if (JSON.stringify(ids) !== JSON.stringify(EXPECTED_IDS)) {
    throw new Error('socrata-catalog entry ids incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['description', 'columns', 'owner']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`socrata-catalog entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('socrata-catalog fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { SocrataCatalogDraft };
