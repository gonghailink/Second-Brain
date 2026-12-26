// 意义引擎第二十四门 GB Carbon Intensity 正式目录卡（CMD254·liudi-real-s3af-1225）
// 草案证据（twentyfourth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。响应不回总数 totalResults=null
// 不冒充；样本为查询窗前 3 个半小时区间（API 回含窗前一区间共 4 条，卡取前 3）；
// 许可未核，商用不假设。
import {
  verifyCarbonIntensityCatalogDraft,
  type CarbonIntensityCatalogDraft,
} from './carbon-intensity-catalog-draft';
export type CarbonIntensityCatalogCard = Omit<CarbonIntensityCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateCarbonIntensityCatalogCard(v: unknown): CarbonIntensityCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('carbon-intensity card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('carbon-intensity card status invalid');
  }
  // 借草案校验全字段（source/door/endpoint钉死/http200/sha/route/三pending/
  // accepted=false/price=null/区间唯一连续30分钟/index枚举），仅 status 换回。
  const draft = { ...c, status: 'draft-not-sent' } as unknown as CarbonIntensityCatalogDraft;
  const r = verifyCarbonIntensityCatalogDraft(draft);
  if (!r.ok) throw new Error(`carbon-intensity card invalid: ${r.errors.join(',')}`);
  // 正式卡加钉：查询口径钉死，三条身份齐（from/to/index），样本全 low 明标，
  // totalResults 恒 null 不垫数，抓取时刻合法。
  if (draft.query !== 'intensity/2026-12-24T17:00Z/2026-12-24T18:30Z') {
    throw new Error('carbon-intensity query scope mismatch');
  }
  for (const e of draft.entries) {
    if (!e.from || !e.to || !e.index) {
      throw new Error('carbon-intensity entry identity incomplete');
    }
    if (e.index !== 'low') {
      throw new Error('carbon-intensity entry index not sample-scoped');
    }
  }
  if (draft.totalResults !== null) {
    throw new Error('carbon-intensity totalResults must stay null');
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('carbon-intensity fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { CarbonIntensityCatalogDraft };
