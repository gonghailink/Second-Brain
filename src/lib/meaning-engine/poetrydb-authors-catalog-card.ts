// 意义引擎第一百三十三门 PoetryDB 诗人目录正式目录卡（CMD254·liudi-real-s2j9-1225）
// 草案证据（hundredthirtythree-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=129 为 authors
// 数组长度口径，样本前三条非全部诗人明细；样本只收 authorName，不收诗作明细；
// 许可 unchecked、商用不假设，delivered=false accepted=false price=null。
import {
  verifyPoetryDbAuthorsCatalogDraft,
  type PoetryDbAuthorsCatalogDraft,
} from './poetrydb-authors-catalog-draft';
export type PoetryDbAuthorsCatalogCard = Omit<PoetryDbAuthorsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_NAMES = ['Adam Lindsay Gordon', 'Alan Seeger', 'Alexander Pope'];
export function validatePoetryDbAuthorsCatalogCard(v: unknown): PoetryDbAuthorsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('poetrydb-authors card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('poetrydb-authors card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as PoetryDbAuthorsCatalogDraft;
  const r = verifyPoetryDbAuthorsCatalogDraft(draft);
  if (!r.ok) throw new Error(`poetrydb-authors card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'author') {
    throw new Error('poetrydb-authors query scope mismatch');
  }
  if (draft.totalResults !== 129) {
    throw new Error('poetrydb-authors totalResults must stay 129 authors array length');
  }
  const names = draft.entries.map((e) => e.authorName);
  if (JSON.stringify(names) !== JSON.stringify(EXPECTED_NAMES)) {
    throw new Error('poetrydb-authors entry names incomplete');
  }
  for (const e of draft.entries) {
    if (!e.authorName) throw new Error('poetrydb-authors entry identity incomplete');
    for (const banned of ['title', 'lines', 'linecount']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`poetrydb-authors entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('poetrydb-authors fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { PoetryDbAuthorsCatalogDraft };
