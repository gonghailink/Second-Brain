// 意义引擎首门 arXiv 真读回读核（CMD251）
// 真链:登记目录卡→gw/阿拉丁送判→八维判定→真读回读。本文件只做真读回读解析+对账,
// 不冒充送判已送达/八维已判定/真链已闭环。抓取失败或对不上诚实标 pending/fail,不造数。
export interface ArxivAbsReadback {
id: string; absUrl: string; title: string; authors: string[];
primaryCategory: string | null; submittedUtc: string | null;
}
export interface ArxivReadbackEntry extends ArxivAbsReadback {
catalogTitle: string; titleMatch: boolean; authorCount: number;
affiliation: 'pending'; licence: 'pending';
}
export interface ArxivTrueReadback {
source: 'arxiv'; kind: 'arxiv-true-readback'; cmd: 'CMD20261225251';
catalogSha256: string; readbackAt: string; method: 'abs-page-true-fetch';
entries: ArxivReadbackEntry[]; checkedCount: number; titleMatchCount: number;
trueReadback: 'done' | 'pending'; sendJudge: 'pending'; baweiVerdict: 'pending';
accepted: false; price: null;
}
const norm = (s: string) => s.replace(/\s+/g, ' ').trim();
// 解析 arXiv abs 页真抓文本(浏览器抽取格式):Title:/Authors:/arXiv:id/分类/提交史
export function parseArxivAbsPage(text: string, absUrl: string): ArxivAbsReadback {
const id = absUrl.replace(/^https?:\/\/arxiv\.org\/abs\//, '');
if (!/^\d{4}\.\d{4,5}v\d+$/.test(id)) throw new Error(`arxiv absUrl invalid: ${absUrl}`);
if (!text.includes(`arXiv:${id}`)) throw new Error(`arxiv abs page id mismatch: ${id}`);
const title = norm(text.match(/#?\s*Title:\s*(.+)/)?.[1]?? '');
if (!title) throw new Error(`arxiv abs title missing: ${id}`);
const authorsLine = text.match(/Authors:\s*(.+)/)?.[1]?? '';
  const authors = [...authorsLine.matchAll(/\u3010\d+\u2020([^\u3011]+)\u3011/g)].map((m) => norm(m[1])).filter(Boolean);
if (authors.length === 0) throw new Error(`arxiv abs authors missing: ${id}`);
const primaryCategory = text.match(/Current browse context:[\s\S]*?\n\s*([a-z]+\.[A-Z]{2})\s*\n/)?.[1]?? null;
const submittedUtc = text.match(/\[v\d+\][^\n]*?(\d{1,2} \w{3} \d{4} [\d:]+ UTC)/)?.[1]?? null;
return { id, absUrl, title, authors, primaryCategory, submittedUtc};
}
// 目录卡条目 × 真读结果对账:标题逐字对版才算 titleMatch,作者只记真读到的名字,
// 机构/逐篇许可 abs 页未明示→pending 不垫数。
export function buildArxivTrueReadback(
catalog: { sha256: string; entries: { id: string; title: string; absUrl: string}[]},
readbacks: ArxivAbsReadback[],
readbackAt: string,
): ArxivTrueReadback {
if (!/^[0-9a-f]{64}$/.test(catalog.sha256)) throw new Error('catalog sha256 invalid');
const byId = new Map(readbacks.map((r) => [r.id, r]));
const entries: ArxivReadbackEntry[] = catalog.entries.map((e) => {
const r = byId.get(e.id);
if (!r) throw new Error(`readback missing entry: ${e.id}`);
return {
...r, catalogTitle: e.title, titleMatch: norm(r.title) === norm(e.title),
authorCount: r.authors.length, affiliation: 'pending', licence: 'pending',
};
});
const titleMatchCount = entries.filter((e) => e.titleMatch).length;
return {
source: 'arxiv', kind: 'arxiv-true-readback', cmd: 'CMD20261225251',
catalogSha256: catalog.sha256, readbackAt, method: 'abs-page-true-fetch',
entries, checkedCount: entries.length, titleMatchCount,
trueReadback: titleMatchCount === entries.length && entries.length > 0? 'done': 'pending',
sendJudge: 'pending', baweiVerdict: 'pending', accepted: false, price: null,
};
}
