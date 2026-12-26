// npm Registry 真读回读校验（CMD254·liudi-real-s3as-1225）
// 逐包官方 registry.npmjs.org/{name}/latest 真抓 3/3 HTTP200，
// name/version/description/license 与目录卡全字段 match 3/3。
import type { NpmCatalogCard } from './npm-registry-catalog-card';
export interface NpmReadbackEntry { name: string; version: string; description: string; license: string; httpStatus: number; bytes: number; sha256: string; match: boolean; }
export interface NpmTrueReadback { source: 'npm-registry'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: NpmReadbackEntry[]; accepted: false; price: null; }
export function validateNpmTrueReadback(card: NpmCatalogCard, rb: any): NpmTrueReadback {
  if (!rb || rb.source !== 'npm-registry' || rb.trueReadback !== 'done') throw new Error('npm readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('npm readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('npm readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.name !== c.name || e.version !== c.version || e.description !== c.description || e.license !== c.license || e.match !== true || e.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error(`npm readback entry mismatch ${e.name}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('npm readback accepted/price');
  return rb as NpmTrueReadback;
}
