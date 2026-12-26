// 意义引擎第一百八十二门 KEGG 人类通路正式目录卡
// (CMD254·liudi-real-s6k49-1225)
// 草案证据原样升级 status，三 pending 不变。
// 接口未给总数字段 totalResults=null 不垫数，
// 本次实查返回 373 行通路，样本前三非全部
// 明细；样本只收 id/name，不收通路图/基因/
// 化合物明细；许可 unchecked、商用不假设。
import {
  verifyKeggPathwayHsaCatalogDraft,
  type KeggPathwayHsaCatalogDraft,
} from './kegg-pathway-hsa-catalog-draft';
export type KeggPathwayHsaCatalogCard = Omit<KeggPathwayHsaCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = ['hsa01100', 'hsa01200', 'hsa01210'];
export function validateKeggPathwayHsaCatalogCard(v: unknown): KeggPathwayHsaCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('kegg-pathway-hsa card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('kegg-pathway-hsa card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as KeggPathwayHsaCatalogDraft;
  const r = verifyKeggPathwayHsaCatalogDraft(draft);
  if (!r.ok) throw new Error(`kegg-pathway-hsa card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('kegg-pathway-hsa totalResults must stay null (interface gives no total field)');
  }
  const keys = draft.entries.map((e) => e.id);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('kegg-pathway-hsa entry keys incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['genes', 'compounds', 'map', 'image']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`kegg-pathway-hsa entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('kegg-pathway-hsa fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { KeggPathwayHsaCatalogDraft };
