// 意义引擎第一百九十二门 endoflife.date Python 生命周期正式目录卡
// (CMD254·liudi-real-s1m54-1225)
// 草案证据原样升级 status，三 pending 不变。
// 接口为裸数组未给总数字段，totalResults=null
// 不垫数，本次实查返回 23 个周期、样本前三非
// 全部明细；样本只收 cycle/latest/eol，不收
// releaseDate/support/pep/lts/latestReleaseDate
// 明细；许可 unchecked、商用不假设。
import {
  verifyEndoflifePythonCatalogDraft,
  type EndoflifePythonCatalogDraft,
} from './endoflife-python-catalog-draft';
export type EndoflifePythonCatalogCard = Omit<EndoflifePythonCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = ['3.15', '3.14', '3.13'];
export function validateEndoflifePythonCatalogCard(v: unknown): EndoflifePythonCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('endoflife-python card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('endoflife-python card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as EndoflifePythonCatalogDraft;
  const r = verifyEndoflifePythonCatalogDraft(draft);
  if (!r.ok) throw new Error(`endoflife-python card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('endoflife-python totalResults must stay null (bare array, no total field)');
  }
  const keys = draft.entries.map((e) => e.cycle);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('endoflife-python entry keys incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['releaseDate', 'support', 'pep', 'lts', 'latestReleaseDate']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`endoflife-python entry must not carry ${banned}`);
      }
    }
    if (!e.latest || !e.eol) {
      throw new Error('endoflife-python entry field empty');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('endoflife-python fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { EndoflifePythonCatalogDraft };
