// 意义引擎第十七门 BLS 劳工统计正式目录卡（CMD254·liudi-real-s3x-1225）
// 草案证据（seventeenth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=23 为序列
// LNS14000000 startyear=2025&endyear=2026 窗口月度数据点数，非 BLS 全部序列；
// 无注册 key 时 catalog 被源站禁用、响应不含序列标题，不冒充已核标题；
// 许可未核，商用不假设。
import {
  verifyBlsLaborCatalogDraft,
  type BlsLaborCatalogDraft,
} from './bls-labor-catalog-draft';
export type BlsLaborCatalogCard = Omit<BlsLaborCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];
export function validateBlsLaborCatalogCard(v: unknown): BlsLaborCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('bls card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('bls card status invalid');
  }
  // 借草案校验全字段（source/door/endpoint钉死/http200/sha/route/三pending/
  // accepted=false/price=null/序列号/年月数值格式/latest 唯一/总数口径），仅 status 换回。
  const draft = { ...c, status: 'draft-not-sent' } as unknown as BlsLaborCatalogDraft;
  const r = verifyBlsLaborCatalogDraft(draft);
  if (!r.ok) throw new Error(`bls card invalid: ${r.errors.join(',')}`);
  // 正式卡加钉：三条身份齐（序列号/年/期/月名/数值），查询窗口钉死
  // startyear=2025&endyear=2026，条目年月降序且月名与期号对版，
  // latest 恰为首条，抓取时刻合法，总数不缩水不垫数。
  if (draft.query !== 'startyear=2025&endyear=2026') {
    throw new Error('bls query scope mismatch');
  }
  let prev = '';
  draft.entries.forEach((e, i) => {
    if (!e.seriesId || !e.year || !e.period || !e.periodName || !e.value) {
      throw new Error('bls entry identity incomplete');
    }
    if (e.periodName !== MONTH_NAMES[Number(e.period.slice(1)) - 1]) {
      throw new Error('bls entry periodName mismatch');
    }
    const key = `${e.year}-${e.period}`;
    if (prev && !(key < prev)) throw new Error('bls entries not descending');
    prev = key;
    if (e.latest !== (i === 0)) throw new Error('bls latest not first entry');
  });
  if (draft.totalResults < draft.sampleCount) {
    throw new Error('bls totalResults shrunk below sample');
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('bls fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { BlsLaborCatalogDraft };
