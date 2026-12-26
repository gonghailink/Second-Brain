// 意义引擎第二百零六门 NCBI EInfo 数据库目录正式目录卡
// (CMD254·liudi-real-s6k81-1225)
// 草案证据原样升级 status，三 pending 不变。
// 接口未给总数字段，totalResults=null 不垫数，
// dblist 数组长 38 为抓取口径，样本前三非全部明细；
// 样本只收 name，不收 dbinfo 明细；许可 unchecked、商用不假设。
import {
  verifyNcbiEinfoCatalogDraft,
  type NcbiEinfoCatalogDraft,
} from './ncbi-einfo-catalog-draft';
export type NcbiEinfoCatalogCard = Omit<NcbiEinfoCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = ['pubmed', 'protein', 'nuccore'];
export function validateNcbiEinfoCatalogCard(v: unknown): NcbiEinfoCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('ncbi-einfo card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('ncbi-einfo card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as NcbiEinfoCatalogDraft;
  const r = verifyNcbiEinfoCatalogDraft(draft);
  if (!r.ok) throw new Error(`ncbi-einfo card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('ncbi-einfo totalResults must stay null (interface gives no total field, dblist length 38 is fetch caliber)');
  }
  const keys = draft.entries.map((e) => e.name);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('ncbi-einfo entry keys incomplete');
  }
  for (const e of draft.entries) {
    const rec = e as unknown as Record<string, unknown>;
    if ('dbinfo' in rec) {
      throw new Error('ncbi-einfo entry must not carry dbinfo detail field');
    }
    if (!e.name) {
      throw new Error('ncbi-einfo entry field invalid');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('ncbi-einfo fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { NcbiEinfoCatalogDraft };
