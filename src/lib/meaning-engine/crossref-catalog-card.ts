// 意义引擎第二门 Crossref 目录卡 + 真样本解析（CMD251）
// 真链:登记目录卡→gw/阿拉丁送判→八维判定→真读回读。本文件只做登记+解析+卡校验,
// 不冒充送判/判定/真读完成;三者恒 pending,待后续真链逐件交付。
export interface CrossrefEntry {
  doi: string;
  title: string;
  type: string;
  publisher: string;
  published: number[];
  url: string;
  licenseUrl: string | null;
}
export interface CrossrefCatalogCard {
  source: 'crossref';
  door: 'official-open-api';
  endpoint: string;
  query: string;
  fetchedAt: string;
  httpStatus: number;
  bytes: number;
  sha256: string;
  totalResults: number;
  sampleCount: number;
  entries: CrossrefEntry[];
  route: 'gw_bus';
  sendJudge: 'pending';
  baweiVerdict: 'pending';
  trueReadback: 'pending';
  accepted: false;
  price: null;
  cmd: 'CMD20261225251';
  status: 'catalog-registered-not-sent';
}

export const CROSSREF_ENDPOINT = 'https://api.crossref.org/works';
export const CROSSREF_QUERY =
  'query.bibliographic=artificial+intelligence+agents&rows=3&select=DOI,title,published,issued,type,publisher,URL,license,author';

const DOI_RE = /^10\.\d{4,9}\/\S+$/;
const SHA256_RE = /^[0-9a-f]{64}$/;

function asRecord(v: unknown, what: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`crossref ${what} not object`);
  return v as Record<string, unknown>;
}
function asString(v: unknown, what: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`crossref ${what} missing`);
  return v.trim();
}

export function parseCrossrefWorks(jsonText: string): { totalResults: number; entries: CrossrefEntry[] } {
  let root: Record<string, unknown>;
  try {
    root = asRecord(JSON.parse(jsonText), 'root');
  } catch {
    throw new Error('crossref json invalid');
  }
  if (root.status !== 'ok') throw new Error('crossref status not ok');
  const message = asRecord(root.message, 'message');
  const totalResults = message['total-results'];
  if (typeof totalResults !== 'number' || !Number.isInteger(totalResults) || totalResults < 0) {
    throw new Error('crossref total-results invalid');
  }
  if (!Array.isArray(message.items) || message.items.length === 0) throw new Error('crossref items empty');
  const seen = new Set<string>();
  const entries: CrossrefEntry[] = message.items.map((raw) => {
    const item = asRecord(raw, 'item');
    const doi = asString(item.DOI, 'DOI');
    if (!DOI_RE.test(doi)) throw new Error(`crossref DOI invalid: ${doi}`);
    if (seen.has(doi)) throw new Error(`crossref DOI duplicate: ${doi}`);
    seen.add(doi);
    const titles = item.title;
    if (!Array.isArray(titles) || titles.length === 0) throw new Error('crossref title missing');
    const title = asString(titles[0], 'title');
    const publishedRaw = asRecord(item.published ?? item.issued, 'published');
    const dateParts = publishedRaw['date-parts'];
    if (!Array.isArray(dateParts) || !Array.isArray(dateParts[0]) || dateParts[0].length === 0) {
      throw new Error('crossref published date-parts missing');
    }
    const published = dateParts[0].map((n) => {
      if (typeof n !== 'number' || !Number.isInteger(n)) throw new Error('crossref published not integers');
      return n;
    });
    const licenses = Array.isArray(item.license) ? item.license : [];
    const firstLicense = licenses.length > 0 ? asRecord(licenses[0], 'license') : null;
    const licenseUrl =
      firstLicense && typeof firstLicense.URL === 'string' && firstLicense.URL.trim() !== ''
        ? firstLicense.URL.trim()
        : null;
    return {
      doi,
      title,
      type: asString(item.type, 'type'),
      publisher: asString(item.publisher, 'publisher'),
      published,
      url: asString(item.URL, 'URL'),
      licenseUrl,
    };
  });
  return { totalResults, entries };
}

export function buildCrossrefCatalogCard(
  jsonText: string,
  meta: { fetchedAt: string; httpStatus: number; bytes: number; sha256: string },
): CrossrefCatalogCard {
  if (meta.httpStatus !== 200) throw new Error('crossref http not 200');
  if (meta.bytes !== new TextEncoder().encode(jsonText).length) throw new Error('crossref bytes mismatch');
  if (!SHA256_RE.test(meta.sha256)) throw new Error('crossref sha256 invalid');
  if (!meta.fetchedAt) throw new Error('crossref fetchedAt missing');
  const { totalResults, entries } = parseCrossrefWorks(jsonText);
  const card: CrossrefCatalogCard = {
    source: 'crossref',
    door: 'official-open-api',
    endpoint: CROSSREF_ENDPOINT,
    query: CROSSREF_QUERY,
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
  validateCrossrefCatalogCard(card);
  return card;
}

/** 校验已登记目录卡(JSON 回读用):口径钉死,未送判三件恒 pending,不许冒充闭环。 */
export function validateCrossrefCatalogCard(card: CrossrefCatalogCard): void {
  if (card.source !== 'crossref') throw new Error('crossref card source invalid');
  if (card.door !== 'official-open-api') throw new Error('crossref card door invalid');
  if (card.endpoint !== CROSSREF_ENDPOINT) throw new Error('crossref card endpoint invalid');
  if (card.query !== CROSSREF_QUERY) throw new Error('crossref card query invalid');
  if (card.httpStatus !== 200) throw new Error('crossref card http not 200');
  if (!Number.isInteger(card.bytes) || card.bytes <= 0) throw new Error('crossref card bytes invalid');
  if (!SHA256_RE.test(card.sha256)) throw new Error('crossref card sha256 invalid');
  if (!Number.isInteger(card.totalResults) || card.totalResults < card.sampleCount) {
    throw new Error('crossref card totalResults invalid');
  }
  if (!Array.isArray(card.entries) || card.entries.length === 0) throw new Error('crossref card entries empty');
  if (card.sampleCount !== card.entries.length) throw new Error('crossref card sampleCount mismatch');
  const seen = new Set<string>();
  for (const e of card.entries) {
    if (!DOI_RE.test(e.doi)) throw new Error(`crossref card DOI invalid: ${e.doi}`);
    if (seen.has(e.doi)) throw new Error(`crossref card DOI duplicate: ${e.doi}`);
    seen.add(e.doi);
    if (!e.title || !e.type || !e.publisher) throw new Error('crossref card entry incomplete');
    if (e.url !== `https://doi.org/${e.doi}`) throw new Error(`crossref card url mismatch: ${e.doi}`);
    if (!Array.isArray(e.published) || e.published.length === 0 || !e.published.every(Number.isInteger)) {
      throw new Error('crossref card published invalid');
    }
  }
  if (card.route !== 'gw_bus') throw new Error('crossref card route invalid');
  if (card.sendJudge !== 'pending') throw new Error('crossref card sendJudge must stay pending until sent');
  if (card.baweiVerdict !== 'pending') throw new Error('crossref card baweiVerdict must stay pending until judged');
  if (card.trueReadback !== 'pending') throw new Error('crossref card trueReadback must stay pending until read back');
  if (card.accepted !== false) throw new Error('crossref card accepted must be false');
  if (card.price !== null) throw new Error('crossref card price must be null');
  if (card.cmd !== 'CMD20261225251') throw new Error('crossref card cmd invalid');
  if (card.status !== 'catalog-registered-not-sent') throw new Error('crossref card status invalid');
}
