// 意义引擎第一百七十六门 ECB 欧元区 HICP 通胀正式目录卡
// (CMD254·liudi-real-s6k41-1225)
// 草案证据原样升级 status，三 pending 不变。接口返回
// 2025-08..2025-12 区间 5 个月度观测，totalResults=5
// 明标区间口径、非 ECB 数据全集，样本前三非全部明细；
// 样本只收 period/value，不收 attributes 明细；
// header prepared 时间戳逐抓变化，sha 为本次抓取件指纹；
// 许可 unchecked、商用不假设。
import {
  verifyEcbIcpHicpCatalogDraft,
  type EcbIcpHicpCatalogDraft,
} from './ecb-icp-hicp-catalog-draft';
export type EcbIcpHicpCatalogCard = Omit<EcbIcpHicpCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_PERIODS = ['2025-08', '2025-09', '2025-10'];
export function validateEcbIcpHicpCatalogCard(v: unknown): EcbIcpHicpCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('ecb-icp-hicp card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('ecb-icp-hicp card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as EcbIcpHicpCatalogDraft;
  const r = verifyEcbIcpHicpCatalogDraft(draft);
  if (!r.ok) throw new Error(`ecb-icp-hicp card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== 5) {
    throw new Error('ecb-icp-hicp totalResults must stay 5 (2025-08..2025-12 range scope)');
  }
  const periods = draft.entries.map((e) => e.period);
  if (JSON.stringify(periods) !== JSON.stringify(EXPECTED_PERIODS)) {
    throw new Error('ecb-icp-hicp entry periods incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['attributes', 'obsStatus', 'obsConf']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`ecb-icp-hicp entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('ecb-icp-hicp fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { EcbIcpHicpCatalogDraft };
