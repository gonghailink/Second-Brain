// 意义引擎第八门 GBIF 正式目录卡（CMD254·liudi-real-s2n-1225）
// 草案证据（eighth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=75734712 为
// hasCoordinate=true&year=2026 查询口径 count，非全 GBIF 总数。
// 逐条许可不一（CC BY/CC0/CC BY-NC），商用不假设，许可维恒 pending 待核。
import {
  verifyGbifCatalogDraft, GBIF_ENDPOINT,
  type GbifCatalogDraft,
} from './gbif-catalog-draft';
export type GbifCatalogCard = Omit<GbifCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateGbifCatalogCard(v: unknown): GbifCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('gbif card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('gbif card status invalid');
  }
  if (c.cmd !== 'CMD20261225254') throw new Error('gbif card cmd invalid');
  // 借草案校验全字段（source/door/endpoint钉死/http200/sha/route/三pending/
  // accepted=false/price=null/条目唯一/坐标界/datasetKey UUID/year=2026），
  // 仅 status 换回草案值。
  const draft = { ...c, status: 'draft-not-sent' } as unknown as GbifCatalogDraft;
  const r = verifyGbifCatalogDraft(draft);
  if (!r.ok) throw new Error(`gbif card invalid: ${r.errors.join(',')}`);
  // 正式卡加钉：三界样本齐（Plantae/Animalia/Fungi 各一）、
  // species 与 scientificName 属名一致（同物异名种名可异，如 Frangula
  // dodonei vs Frangula alnus）、eventDate 以 year 开头。
  const kingdoms = draft.entries.map((e) => e.kingdom);
  for (const k of ['Plantae', 'Animalia', 'Fungi']) {
    if (!kingdoms.includes(k)) throw new Error(`gbif kingdom missing: ${k}`);
  }
  for (const e of draft.entries) {
    if (e.scientificName.split(' ')[0] !== e.species.split(' ')[0]) {
      throw new Error(`gbif species mismatch: ${e.id}`);
    }
    if (!e.eventDate.startsWith(String(e.year))) {
      throw new Error(`gbif eventDate/year mismatch: ${e.id}`);
    }
  }
  if (draft.endpoint !== GBIF_ENDPOINT) throw new Error('gbif endpoint mismatch');
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { GbifCatalogDraft };
