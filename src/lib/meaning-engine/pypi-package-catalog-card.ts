// 意义引擎第一百五十六门 PyPI 包元数据正式目录卡
// (CMD254·liudi-real-s6k18-1225)
// 草案证据（hundredfiftysix-door-catalog-draft-20261225.json）原样升级
// status，三 pending 不变。单包元数据接口未给注册表总数，
// totalResults=null 不垫数（单包口径，非 PyPI 全集），样本一条
// 非全部包明细；样本只收 name/version/license/requiresPython/
// summary，不收 description/releases/urls 明细与作者邮箱；
// 许可 unchecked、商用不假设。
import {
  verifyPypiCatalogDraft,
  type PypiCatalogDraft,
} from './pypi-package-catalog-draft';
export type PypiCatalogCard = Omit<PypiCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_NAMES = ['requests'];
export function validatePypiCatalogCard(v: unknown): PypiCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('pypi-package card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('pypi-package card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as PypiCatalogDraft;
  const r = verifyPypiCatalogDraft(draft);
  if (!r.ok) throw new Error(`pypi-package card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('pypi-package totalResults must stay null (interface gives no total)');
  }
  const names = draft.entries.map((e) => e.name);
  if (JSON.stringify(names) !== JSON.stringify(EXPECTED_NAMES)) {
    throw new Error('pypi-package entry names incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['description', 'releases', 'urls', 'authorEmail']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`pypi-package entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('pypi-package fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { PypiCatalogDraft };
