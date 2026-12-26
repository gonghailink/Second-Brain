// 意义引擎第一百四十六门 RubyGems 包搜索正式目录卡
// (CMD254·liudi-real-s3k5-1225)
// 草案证据（hundredfortysix-door-catalog-draft-20261225.json）原样升级
// status，三 pending 不变。接口未给总数 totalResults=null 不垫数，
// 本页 30 条为分页口径、样本前三条非全部 gem 明细；样本只收
// name/version/downloads/licenses/platform，不收 authors/info/metadata
// 明细；许可 unchecked、商用不假设。
import {
  verifyRubyGemsCatalogDraft,
  type RubyGemsCatalogDraft,
} from './rubygems-search-catalog-draft';
export type RubyGemsCatalogCard = Omit<RubyGemsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_NAMES = ['rails', 'rails-i18n', 'rails-html-sanitizer'];
export function validateRubyGemsCatalogCard(v: unknown): RubyGemsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('rubygems-search card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('rubygems-search card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as RubyGemsCatalogDraft;
  const r = verifyRubyGemsCatalogDraft(draft);
  if (!r.ok) throw new Error(`rubygems-search card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'query=rails') throw new Error('rubygems-search query scope mismatch');
  if (draft.totalResults !== null) {
    throw new Error('rubygems-search totalResults must stay null (interface gives no total)');
  }
  const names = draft.entries.map((e) => e.name);
  if (JSON.stringify(names) !== JSON.stringify(EXPECTED_NAMES)) {
    throw new Error('rubygems-search entry names incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['authors', 'info', 'metadata']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`rubygems-search entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('rubygems-search fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { RubyGemsCatalogDraft };
