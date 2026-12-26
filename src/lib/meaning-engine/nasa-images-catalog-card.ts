// 意义引擎第十九门 NASA 影像库正式目录卡（CMD254·liudi-real-s6aa-1225）
// 草案证据（nineteenth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=1522 为查询
// q=Apollo 11&media_type=image 的 total_hits 命中口径，非 NASA 全库馆藏；
// 许可未核，商用不假设。
import {
  verifyNasaImagesCatalogDraft,
  type NasaImagesCatalogDraft,
} from './nasa-images-catalog-draft';
export type NasaImagesCatalogCard = Omit<NasaImagesCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateNasaImagesCatalogCard(v: unknown): NasaImagesCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('nasa card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('nasa card status invalid');
  }
  // 借草案校验全字段（source/door/endpoint钉死/http200/sha/route/三pending/
  // accepted=false/price=null/nasa_id 唯一/日期格式/media_type=image/总数口径），仅 status 换回。
  const draft = { ...c, status: 'draft-not-sent' } as unknown as NasaImagesCatalogDraft;
  const r = verifyNasaImagesCatalogDraft(draft);
  if (!r.ok) throw new Error(`nasa card invalid: ${r.errors.join(',')}`);
  // 正式卡加钉：三条身份齐（nasa_id/标题/中心/日期/媒体类型），查询口径钉死，
  // 标题与查询相关（Apollo 11），抓取时刻合法，总数不缩水不垫数。
  if (draft.query !== 'q=Apollo 11&media_type=image&page_size=3') {
    throw new Error('nasa query scope mismatch');
  }
  for (const e of draft.entries) {
    if (!e.nasaId || !e.title || !e.center || !e.dateCreated || !e.mediaType) {
      throw new Error('nasa entry identity incomplete');
    }
    if (!e.title.includes('Apollo 11')) {
      throw new Error('nasa entry title not query-related');
    }
    if (Number.isNaN(Date.parse(e.dateCreated))) {
      throw new Error('nasa entry dateCreated invalid');
    }
  }
  if (draft.totalResults < draft.sampleCount) {
    throw new Error('nasa totalResults shrunk below sample');
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('nasa fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { NasaImagesCatalogDraft };
