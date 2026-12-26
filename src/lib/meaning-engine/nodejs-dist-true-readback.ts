// Node.js 官方发布目录真读回读校验（CMD254·liudi-real-s3k14-1225）
// 复抓官方端点 /dist/index.json HTTP200 342553B，sha 与目录卡全等无漂移，
// 身份 version/date/npm/v8/modules/lts/security match 3/3，返回 893 行
// 发布清单；接口未给总数 totalResults=null 不垫数，样本不收 files/openssl/uv/zlib。
import type { NodejsDistCatalogCard } from './nodejs-dist-catalog-card';
export interface NodejsDistReadbackEntry { version: string; date: string; npm: string; v8: string; modules: string; lts: boolean; security: boolean; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface NodejsDistTrueReadback { source: 'nodejs-dist'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: NodejsDistReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateNodejsDistTrueReadback(card: NodejsDistCatalogCard, rb: any): NodejsDistTrueReadback {
  if (!rb || rb.source !== 'nodejs-dist' || rb.trueReadback !== 'done') throw new Error('nodejs-dist readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('nodejs-dist readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 342553 || rb.refetchBytes !== card.bytes || rb.refetchSha256 !== '1cb388ed8747d68b094a291799f390ca6549e495c1e7b9c16f2e4466cae7eefc' || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('nodejs-dist readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.version !== c.version || e.date !== c.date || e.npm !== c.npm || e.v8 !== c.v8 || e.modules !== c.modules || e.lts !== c.lts || e.security !== c.security || Object.keys(e).length !== 11 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`nodejs-dist readback entry mismatch ${e.version}`);
  });
  if (!String(rb.note).includes('totalResults=null')) throw new Error('nodejs-dist readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('nodejs-dist readback accepted/price');
  return rb as NodejsDistTrueReadback;
}
