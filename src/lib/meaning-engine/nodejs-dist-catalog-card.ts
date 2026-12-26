// 意义引擎第一百五十四门 Node.js 官方发布目录正式目录卡
// (CMD254·liudi-real-s3k13-1225)
// 草案证据（hundredfiftyfour-door-catalog-draft-20261225.json）原样升级
// status，三 pending 不变。接口返回发布数组未给总数，totalResults=null
// 不垫数（返回 893 行发布清单口径，非全部下载文件明细），样本前三条非
// 全部明细；样本只收 version/date/npm/v8/modules/lts/security，不收
// files 下载清单/openssl/uv/zlib 明细；许可 unchecked、商用不假设。
import {
  verifyNodejsDistCatalogDraft,
  type NodejsDistCatalogDraft,
} from './nodejs-dist-catalog-draft';
export type NodejsDistCatalogCard = Omit<NodejsDistCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_VERSIONS = ['v27.0.0-alpha.0.5.0', 'v27.0.0-alpha.0.4.0', 'v27.0.0-alpha.0.3.0'];
export function validateNodejsDistCatalogCard(v: unknown): NodejsDistCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('nodejs-dist card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('nodejs-dist card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as NodejsDistCatalogDraft;
  const r = verifyNodejsDistCatalogDraft(draft);
  if (!r.ok) throw new Error(`nodejs-dist card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('nodejs-dist totalResults must stay null (interface gives no total)');
  }
  const versions = draft.entries.map((e) => e.version);
  if (JSON.stringify(versions) !== JSON.stringify(EXPECTED_VERSIONS)) {
    throw new Error('nodejs-dist entry versions incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['files', 'openssl', 'uv', 'zlib']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`nodejs-dist entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('nodejs-dist fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { NodejsDistCatalogDraft };
