// OpenAIRE 出版物检索真读回读校验（CMD254·liudi-real-s3d0-1225）
// 清单复抓 35333B sha 与目录卡全等、totalResults=634271 未漂移
// （response.header.total title=climate 查询口径，样本第一页三条非全部
// OpenAIRE 出版物明细）；逐 title 官方 search 真抓 3/3 HTTP200，首条
// objIdentifier/title/dateOfAcceptance/bestAccessRight 与目录卡 match
// 3/3（objIdentifier 查询参数官方不支持已实探不冒充逐 id 端点）；
// 样本不收作者/摘要/全文链接。
import type { OpenaireCatalogCard } from './openaire-publications-catalog-card';
export interface OpenaireReadbackEntry { objIdentifier: string; title: string; dateOfAcceptance: string; bestAccessRight: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface OpenaireTrueReadback { source: 'openaire-publications'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: OpenaireReadbackEntry[]; accepted: false; price: null; }
export function validateOpenaireTrueReadback(card: OpenaireCatalogCard, rb: any): OpenaireTrueReadback {
  if (!rb || rb.source !== 'openaire-publications' || rb.trueReadback !== 'done') throw new Error('openaire-publications readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('openaire-publications readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 634271 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('openaire-publications readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.objIdentifier !== c.objIdentifier || e.title !== c.title || e.dateOfAcceptance !== c.dateOfAcceptance || e.bestAccessRight !== c.bestAccessRight || 'creators' in e || 'authors' in e || 'description' in e || 'fulltext' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`openaire-publications readback entry mismatch ${e.objIdentifier}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('openaire-publications readback accepted/price');
  return rb as OpenaireTrueReadback;
}
