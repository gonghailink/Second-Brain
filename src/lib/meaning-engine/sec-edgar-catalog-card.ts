// 意义引擎第六门 SEC EDGAR 正式目录卡（CMD252·liudi-real-s1k-1225）
// 草案证据（sixth-door-catalog-draft-20261225.json）原样升级 status,
// 三 pending 不变,不冒充送判/八维/真读已通。recentCount=1000 为该 CIK
// recent 段条数,archive 另 1293 条,均非全 EDGAR 总数。
import {
  validateSecEdgarDraft,
  type SecEdgarCatalogDraft,
} from './sec-edgar-catalog-draft';
export type SecEdgarCatalogCard = Omit<SecEdgarCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateSecEdgarCatalogCard(v: unknown): SecEdgarCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('sec-edgar card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('sec-edgar card status invalid');
  }
  // 借草案校验全字段（source/door/endpoint钉死/http200/sha/route/三pending/
  // accepted=false/price=null/accession唯一/recentCount）,仅 status 换回草案值。
  const draft = validateSecEdgarDraft({ ...c, status: 'draft-not-sent' });
  // 正式卡加钉:申报日期须降序（recent 段官方序）,CIK 与 endpoint 一致。
  for (let i = 1; i < draft.entries.length; i++) {
    if (draft.entries[i].filingDate > draft.entries[i - 1].filingDate) {
      throw new Error('sec-edgar filingDate order violated');
    }
  }
  if (!draft.endpoint.includes(`CIK${draft.cik}.json`)) {
    throw new Error('sec-edgar cik/endpoint mismatch');
  }
  if (!draft.name || draft.tickers.length === 0) {
    throw new Error('sec-edgar issuer identity incomplete');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { SecEdgarCatalogDraft };
