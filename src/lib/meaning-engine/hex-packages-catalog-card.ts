// 意义引擎第一百五十门 Hex.pm 包搜索正式目录卡
// (CMD254·liudi-real-s3k9-1225)
// 草案证据（hundredfifty-door-catalog-draft-20261225.json）原样升级
// status，三 pending 不变。接口返回数组未给总数 totalResults=null
// 不垫数，本页 100 条为分页口径、样本前三条非全部包明细；样本只收
// name/latestVersion/latestStableVersion/repository/licenses/
// downloadsAll/updatedAt，不收 meta.description/links/maintainers/
// releases/configs 明细；许可 unchecked、商用不假设。
import {
  verifyHexCatalogDraft,
  type HexCatalogDraft,
} from './hex-packages-catalog-draft';
export type HexCatalogCard = Omit<HexCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_NAMES = ['a2ui', 'a2ui_phoenix', 'absinthe_graphiql'];
export function validateHexCatalogCard(v: unknown): HexCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('hex-packages card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('hex-packages card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as HexCatalogDraft;
  const r = verifyHexCatalogDraft(draft);
  if (!r.ok) throw new Error(`hex-packages card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'search=phoenix') throw new Error('hex-packages query scope mismatch');
  if (draft.totalResults !== null) {
    throw new Error('hex-packages totalResults must stay null (interface gives no total)');
  }
  const names = draft.entries.map((e) => e.name);
  if (JSON.stringify(names) !== JSON.stringify(EXPECTED_NAMES)) {
    throw new Error('hex-packages entry names incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['meta', 'description', 'links', 'maintainers', 'releases', 'configs']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`hex-packages entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('hex-packages fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { HexCatalogDraft };
