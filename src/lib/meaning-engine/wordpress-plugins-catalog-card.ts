// 意义引擎第一百六十二门 WordPress.org 插件目录正式目录卡
// (CMD254·liudi-real-s3k21-1225)
// 草案证据（hundredsixtytwo-door-catalog-draft-20261225.json）原样升级
// status，三 pending 不变。接口明示 results=80132，明标插件目录
// 查询口径，样本前三条非全部明细；样本只收 name/slug/version/
// rating/activeInstalls，不收 description/author/download_link/
// homepage/icons/tags；许可 unchecked、商用不假设。
import {
  verifyWordpressPluginsCatalogDraft,
  type WordpressPluginsCatalogDraft,
} from './wordpress-plugins-catalog-draft';
export type WordpressPluginsCatalogCard = Omit<WordpressPluginsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_SLUGS = ['elementor', 'wordpress-seo', 'contact-form-7'];
export function validateWordpressPluginsCatalogCard(v: unknown): WordpressPluginsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('wordpress-plugins card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('wordpress-plugins card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as WordpressPluginsCatalogDraft;
  const r = verifyWordpressPluginsCatalogDraft(draft);
  if (!r.ok) throw new Error(`wordpress-plugins card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== 80132) {
    throw new Error('wordpress-plugins totalResults must stay 80132 (stated query scope)');
  }
  const slugs = draft.entries.map((e) => e.slug);
  if (JSON.stringify(slugs) !== JSON.stringify(EXPECTED_SLUGS)) {
    throw new Error('wordpress-plugins entry slugs incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['description', 'author', 'download_link', 'homepage', 'icons', 'tags']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`wordpress-plugins entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('wordpress-plugins fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { WordpressPluginsCatalogDraft };
