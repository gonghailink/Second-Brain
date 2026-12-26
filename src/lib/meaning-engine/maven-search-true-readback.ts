// Maven 真读回读校验（CMD254·liudi-real-s6g7-1225）
// 清单复抓 HTTP200 1288B、totalResults=126 未漂移
// （numFound q=weather 查询口径，样本第一页三条非全部包
// 明细）；复抓 sha 与目录卡不同（响应头 QTime 等轮换，
// 三条身份/总数/字节全等，如实登记不冒充 sha 全等）；
// 逐 g/a 官方 solrsearch 真抓 3/3 HTTP200，id/groupId/
// artifactId/latestVersion/packaging/versionCount/
// repositoryId 与目录卡 match 3/3；样本不收
// text/ec/timestamp。
import type { MavenSearchCatalogCard } from './maven-search-catalog-card';
export interface MavenSearchReadbackEntry { id: string; groupId: string; artifactId: string; latestVersion: string; packaging: string; versionCount: number; repositoryId: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface MavenSearchTrueReadback { source: 'maven-search'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: MavenSearchReadbackEntry[]; accepted: false; price: null; }
export function validateMavenSearchTrueReadback(card: MavenSearchCatalogCard, rb: any): MavenSearchTrueReadback {
  if (!rb || rb.source !== 'maven-search' || rb.trueReadback !== 'done') throw new Error('maven-search readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('maven-search readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 126 || rb.refetchBytes !== 1288 || !/^[0-9a-f]{64}$/.test(rb.refetchSha256) || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('maven-search readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.groupId !== c.groupId || e.artifactId !== c.artifactId || e.latestVersion !== c.latestVersion || e.packaging !== c.packaging || e.versionCount !== c.versionCount || e.repositoryId !== c.repositoryId || 'text' in e || 'ec' in e || 'timestamp' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`maven-search readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('maven-search readback accepted/price');
  return rb as MavenSearchTrueReadback;
}
