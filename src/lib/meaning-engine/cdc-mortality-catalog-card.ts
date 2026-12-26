// 意义引擎第二十一门 CDC NCHS 死亡统计正式目录卡（CMD254·liudi-real-s3ab-1225）
// 草案证据（twentyfirst-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=10868 为数据集
// bi63-dtpu count(*) 全集行数（1999-2017，末年陈旧明标），非全部 CDC 数据集；
// 许可未核，商用不假设。
import {
  verifyCdcMortalityCatalogDraft,
  type CdcMortalityCatalogDraft,
} from './cdc-mortality-catalog-draft';
export type CdcMortalityCatalogCard = Omit<CdcMortalityCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateCdcMortalityCatalogCard(v: unknown): CdcMortalityCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('cdc card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('cdc card status invalid');
  }
  // 借草案校验全字段（source/door/endpoint钉死/http200/sha/route/三pending/
  // accepted=false/price=null/条目唯一/年份范围/deaths 降序/总数口径），仅 status 换回。
  const draft = { ...c, status: 'draft-not-sent' } as unknown as CdcMortalityCatalogDraft;
  const r = verifyCdcMortalityCatalogDraft(draft);
  if (!r.ok) throw new Error(`cdc card invalid: ${r.errors.join(',')}`);
  // 正式卡加钉：三条身份齐（年份/113死因/死因名/州/死亡数/AADR），查询口径钉死，
  // 样本全 United States 且同为末年 2017（陈旧明标不冒充最新），抓取时刻合法，总数不缩水。
  if (draft.query !== "$limit=3&$where=state='United States'&$order=year DESC,deaths DESC") {
    throw new Error('cdc query scope mismatch');
  }
  for (const e of draft.entries) {
    if (!e.year || !e.cause113 || !e.causeName || !e.state || !(e.deaths > 0) || !(e.aadr > 0)) {
      throw new Error('cdc entry identity incomplete');
    }
    if (e.state !== 'United States') {
      throw new Error('cdc entry state not query-scoped');
    }
    if (e.year !== 2017) {
      throw new Error('cdc entry year not dataset end year');
    }
  }
  if (draft.entries[0].causeName !== 'All causes') {
    throw new Error('cdc top entry not All causes');
  }
  if (draft.totalResults < draft.sampleCount) {
    throw new Error('cdc totalResults shrunk below sample');
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('cdc fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { CdcMortalityCatalogDraft };
