// 意义引擎第十一门 Eurostat 正式目录卡（CMD254·liudi-real-s6r-1225）
// 草案证据（eleventh-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=null：
// demo_pjan 维度过滤查询不返回全库总数，不冒充。许可未核，商用不假设。
import {
  verifyEurostatCatalogDraft, EUROSTAT_ENDPOINT,
  type EurostatCatalogDraft,
} from './eurostat-catalog-draft';
export type EurostatCatalogCard = Omit<EurostatCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateEurostatCatalogCard(v: unknown): EurostatCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('eurostat card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('eurostat card status invalid');
  }
  if (c.cmd !== 'CMD20261225254') throw new Error('eurostat card cmd invalid');
  // 借草案校验全字段（source/door/endpoint钉死/http200/sha/route/三pending/
  // accepted=false/price=null/geo唯一/人口正整数/totalResults=null），
  // 仅 status 换回草案值。
  const draft = { ...c, status: 'draft-not-sent' } as unknown as EurostatCatalogDraft;
  const r = verifyEurostatCatalogDraft(draft);
  if (!r.ok) throw new Error(`eurostat card invalid: ${r.errors.join(',')}`);
  // 正式卡加钉：DE/FR/IT 三国齐、time 全 2024、geoLabel 与 geo 对版、
  // status 标记只许 null 或单字母（如 FR 的 p=provisional）。
  const geos = draft.entries.map((e) => e.geo);
  for (const g of ['DE', 'FR', 'IT']) {
    if (!geos.includes(g)) throw new Error(`eurostat geo missing: ${g}`);
  }
  const labels: Record<string, string> = { DE: 'Germany', FR: 'France', IT: 'Italy' };
  for (const e of draft.entries) {
    if (e.time !== '2024') throw new Error(`eurostat time mismatch: ${e.geo}`);
    if (labels[e.geo] !== e.geoLabel) throw new Error(`eurostat label mismatch: ${e.geo}`);
    if (e.status !== null && !/^[a-z]$/.test(e.status)) {
      throw new Error(`eurostat status flag invalid: ${e.geo}`);
    }
  }
  if (draft.endpoint !== EUROSTAT_ENDPOINT) throw new Error('eurostat endpoint mismatch');
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { EurostatCatalogDraft };
