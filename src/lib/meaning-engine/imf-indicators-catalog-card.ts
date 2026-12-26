// 意义引擎第一百三十六门 IMF DataMapper 指标目录正式卡（CMD254·liudi-real-s6k2-1225）
// 草案证据（hundredthirtysix-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变。接口未给总数 totalResults=null 诚实不垫数（indicators 目录
// 口径，样本 indicators 对象前三项 NGDP_RPCH/NGDPD/NGDPDPC 非全部指标明细）；
// 样本只收 code/label/unit/dataset/source，不收 description/last-modified 明细；
// 许可 unchecked、商用不假设。
import {
  verifyImfIndicatorsCatalogDraft,
  type ImfIndicatorsCatalogDraft,
} from './imf-indicators-catalog-draft';
export type ImfIndicatorsCatalogCard = Omit<ImfIndicatorsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_CODES = ['NGDP_RPCH', 'NGDPD', 'NGDPDPC'];
export function validateImfIndicatorsCatalogCard(v: unknown): ImfIndicatorsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('imf-indicators card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('imf-indicators card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as ImfIndicatorsCatalogDraft;
  const r = verifyImfIndicatorsCatalogDraft(draft);
  if (!r.ok) throw new Error(`imf-indicators card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'indicators') {
    throw new Error('imf-indicators query scope mismatch');
  }
  if (draft.totalResults !== null) {
    throw new Error('imf-indicators totalResults must stay null, no total given');
  }
  const codes = draft.entries.map((e) => e.code);
  if (JSON.stringify(codes) !== JSON.stringify(EXPECTED_CODES)) {
    throw new Error('imf-indicators entry codes incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['description', 'last-modified']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`imf-indicators entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('imf-indicators fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { ImfIndicatorsCatalogDraft };
