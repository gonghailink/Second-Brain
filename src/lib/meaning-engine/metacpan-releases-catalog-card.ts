// 意义引擎第一百五十一门 MetaCPAN 发布搜索正式目录卡
// (CMD254·liudi-real-s2m9-1225)
// 草案证据（hundredfiftyone-door-catalog-draft-20261225.json）原样升级
// status，三 pending 不变。接口 hits.total=293，totalResults=293 明标
// q=distribution:Moose 查询命中口径非 CPAN 全集，样本前三条非全部发布
// 明细；样本只收 distribution/version/date/author/license/status/
// maturity，不收 abstract/dependency/metadata/resources 明细；
// 许可 unchecked、商用不假设。
import {
  verifyMetacpanCatalogDraft,
  type MetacpanCatalogDraft,
} from './metacpan-releases-catalog-draft';
export type MetacpanCatalogCard = Omit<MetacpanCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = ['Moose@0.45', 'Moose@1.9901', 'Moose@2.0102'];
export function validateMetacpanCatalogCard(v: unknown): MetacpanCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('metacpan-releases card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('metacpan-releases card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as MetacpanCatalogDraft;
  const r = verifyMetacpanCatalogDraft(draft);
  if (!r.ok) throw new Error(`metacpan-releases card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'q=distribution:Moose&size=3') {
    throw new Error('metacpan-releases query scope mismatch');
  }
  if (draft.totalResults !== 293) {
    throw new Error('metacpan-releases totalResults must stay 293 query-hit scope');
  }
  const keys = draft.entries.map((e) => `${e.distribution}@${e.version}`);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('metacpan-releases entry keys incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['abstract', 'dependency', 'metadata', 'resources']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`metacpan-releases entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('metacpan-releases fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { MetacpanCatalogDraft };
