// 意义引擎第三门 EuropePMC 目录卡 + 真样本解析（CMD251）
// 真链:登记目录卡→gw/阿拉丁送判→八维判定→真读回读。本文件只做登记+解析+卡校验,
// 不冒充送判/判定/真读完成;三者恒 pending,待后续真链逐件交付。
// 第三门来历:SemanticScholar/OpenAlex 同轮 429 留证后,EuropePMC 官方开放 API 真抓 3 条。
export interface EuropePmcEntry {
  id: string;
  source: string;
  pmid: string;
  doi: string;
  title: string;
  authorString: string;
  journal: string;
  pubYear: string;
  isOpenAccess: string;
  url: string;
}
export interface EuropePmcCatalogCard {
  source: 'europepmc';
  door: 'official-open-api';
  endpoint: string;
  query: string;
  fetchedAt: string;
  httpStatus: number;
  bytes: number;
  sha256: string;
  totalResults: number;
  sampleCount: number;
  entries: EuropePmcEntry[];
  route: 'gw_bus';
  sendJudge: 'pending';
  baweiVerdict: 'pending';
  trueReadback: 'pending';
  accepted: false;
  price: null;
  cmd: 'CMD20261225251';
  status: 'catalog-registered-not-sent';
}

export const EUROPEPMC_ENDPOINT = 'https://www.ebi.ac.uk/europepmc/webservices/rest/search';
export const EUROPEPMC_QUERY =
  'query=artificial intelligence agents&format=json&pageSize=3&resultType=core';

const DOI_RE = /^10\.\d{4,9}\/\S+$/;
const SHA256_RE = /^[0-9a-f]{64}$/;
const PMID_RE = /^\d+$/;

function asRecord(v: unknown, what: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`europepmc ${what} not object`);
  return v as Record<string, unknown>;
}
function asString(v: unknown, what: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`europepmc ${what} missing`);
  return v.trim();
}

export function parseEuropePmcSearch(jsonText: string): { totalResults: number; entries: EuropePmcEntry[] } {
  let root: Record<string, unknown>;
  try {
    root = asRecord(JSON.parse(jsonText), 'root');
  } catch {
    throw new Error('europepmc json invalid');
  }
  const totalResults = root.hitCount;
  if (typeof totalResults !== 'number' || !Number.isInteger(totalResults) || totalResults < 0) {
    throw new Error('europepmc hitCount invalid');
  }
  const resultList = asRecord(root.resultList, 'resultList');
  if (!Array.isArray(resultList.result) || resultList.result.length === 0) {
    throw new Error('europepmc result empty');
  }
  const seen = new Set<string>();
  const entries: EuropePmcEntry[] = resultList.result.map((raw) => {
    const item = asRecord(raw, 'result');
    const id = asString(item.id, 'id');
    const source = asString(item.source, 'source');
    const pmid = asString(item.pmid, 'pmid');
    if (!PMID_RE.test(pmid)) throw new Error(`europepmc pmid invalid: ${pmid}`);
    if (seen.has(id)) throw new Error(`europepmc id duplicate: ${id}`);
    seen.add(id);
    const doi = asString(item.doi, 'doi');
    if (!DOI_RE.test(doi)) throw new Error(`europepmc doi invalid: ${doi}`);
    const journalInfo = asRecord(item.journalInfo, 'journalInfo');
    const journal = asRecord(journalInfo.journal, 'journal');
    const isOpenAccess = asString(item.isOpenAccess, 'isOpenAccess');
    if (isOpenAccess !== 'Y' && isOpenAccess !== 'N') {
      throw new Error(`europepmc isOpenAccess invalid: ${isOpenAccess}`);
    }
    return {
      id,
      source,
      pmid,
      doi,
      title: asString(item.title, 'title'),
      authorString: asString(item.authorString, 'authorString'),
      journal: asString(journal.title, 'journal title'),
      pubYear: asString(item.pubYear, 'pubYear'),
      isOpenAccess,
      url: `https://europepmc.org/article/${source}/${id}`,
    };
  });
  return { totalResults, entries };
}

export function buildEuropePmcCatalogCard(
  jsonText: string,
  meta: { fetchedAt: string; httpStatus: number; bytes: number; sha256: string },
): EuropePmcCatalogCard {
  if (meta.httpStatus !== 200) throw new Error('europepmc http not 200');
  if (meta.bytes !== new TextEncoder().encode(jsonText).length) throw new Error('europepmc bytes mismatch');
  if (!SHA256_RE.test(meta.sha256)) throw new Error('europepmc sha256 invalid');
  if (!meta.fetchedAt) throw new Error('europepmc fetchedAt missing');
  const { totalResults, entries } = parseEuropePmcSearch(jsonText);
  const card: EuropePmcCatalogCard = {
    source: 'europepmc',
    door: 'official-open-api',
    endpoint: EUROPEPMC_ENDPOINT,
    query: EUROPEPMC_QUERY,
    fetchedAt: meta.fetchedAt,
    httpStatus: meta.httpStatus,
    bytes: meta.bytes,
    sha256: meta.sha256,
    totalResults,
    sampleCount: entries.length,
    entries,
    route: 'gw_bus',
    sendJudge: 'pending',
    baweiVerdict: 'pending',
    trueReadback: 'pending',
    accepted: false,
    price: null,
    cmd: 'CMD20261225251',
    status: 'catalog-registered-not-sent',
  };
  validateEuropePmcCatalogCard(card);
  return card;
}

/** 校验已登记目录卡(JSON 回读用):口径钉死,未送判三件恒 pending,不许冒充闭环。 */
export function validateEuropePmcCatalogCard(card: EuropePmcCatalogCard): void {
  if (card.source !== 'europepmc') throw new Error('europepmc card source invalid');
  if (card.door !== 'official-open-api') throw new Error('europepmc card door invalid');
  if (card.endpoint !== EUROPEPMC_ENDPOINT) throw new Error('europepmc card endpoint invalid');
  if (card.query !== EUROPEPMC_QUERY) throw new Error('europepmc card query invalid');
  if (card.httpStatus !== 200) throw new Error('europepmc card http not 200');
  if (!Number.isInteger(card.bytes) || card.bytes <= 0) throw new Error('europepmc card bytes invalid');
  if (!SHA256_RE.test(card.sha256)) throw new Error('europepmc card sha256 invalid');
  if (!Number.isInteger(card.totalResults) || card.totalResults < card.sampleCount) {
    throw new Error('europepmc card totalResults invalid');
  }
  if (!Array.isArray(card.entries) || card.entries.length === 0) throw new Error('europepmc card entries empty');
  if (card.sampleCount !== card.entries.length) throw new Error('europepmc card sampleCount mismatch');
  const seen = new Set<string>();
  for (const e of card.entries) {
    if (!PMID_RE.test(e.pmid)) throw new Error(`europepmc card pmid invalid: ${e.pmid}`);
    if (seen.has(e.id)) throw new Error(`europepmc card id duplicate: ${e.id}`);
    seen.add(e.id);
    if (!DOI_RE.test(e.doi)) throw new Error(`europepmc card doi invalid: ${e.doi}`);
    if (!e.title || !e.authorString || !e.journal || !e.pubYear) {
      throw new Error('europepmc card entry incomplete');
    }
    if (e.isOpenAccess !== 'Y' && e.isOpenAccess !== 'N') {
      throw new Error(`europepmc card isOpenAccess invalid: ${e.isOpenAccess}`);
    }
    if (e.url !== `https://europepmc.org/article/${e.source}/${e.id}`) {
      throw new Error(`europepmc card url mismatch: ${e.id}`);
    }
  }
  if (card.route !== 'gw_bus') throw new Error('europepmc card route invalid');
  if (card.sendJudge !== 'pending') throw new Error('europepmc card sendJudge must stay pending until sent');
  if (card.baweiVerdict !== 'pending') throw new Error('europepmc card baweiVerdict must stay pending until judged');
  if (card.trueReadback !== 'pending') throw new Error('europepmc card trueReadback must stay pending until read back');
  if (card.accepted !== false) throw new Error('europepmc card accepted must be false');
  if (card.price !== null) throw new Error('europepmc card price must be null');
  if (card.cmd !== 'CMD20261225251') throw new Error('europepmc card cmd invalid');
  if (card.status !== 'catalog-registered-not-sent') throw new Error('europepmc card status invalid');
}
