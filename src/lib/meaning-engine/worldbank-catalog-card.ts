// 意义引擎第四门 WorldBank 目录卡正式化 + 真样本解析（CMD252·liudi-real-s1g-1225）
// 真链:登记目录卡→gw/阿拉丁送判→八维判定→真读回读。本文件只做登记+解析+卡校验,
// 不冒充送判/判定/真读完成;三者恒 pending,待后续真链逐件交付。
// 第四门来历:World Bank 官方开放 API(无 key)真抓国家/地区 3 条,跨域验意义引擎开门。
export interface WorldBankEntry {
  id: string;
  iso2Code: string;
  name: string;
  region: string;
  incomeLevel: string;
  capitalCity: string;
  longitude: string;
  latitude: string;
  url: string;
}
export interface WorldBankCatalogCard {
  source: 'worldbank';
  door: 'official-open-api';
  endpoint: string;
  query: string;
  fetchedAt: string;
  httpStatus: number;
  bytes: number;
  sha256: string;
  totalResults: number;
  sampleCount: number;
  entries: WorldBankEntry[];
  route: 'gw_bus';
  sendJudge: 'pending';
  baweiVerdict: 'pending';
  trueReadback: 'pending';
  accepted: false;
  price: null;
  cmd: 'CMD20261225252';
  status: 'catalog-registered-not-sent';
}

export const WORLDBANK_ENDPOINT = 'https://api.worldbank.org/v2/country/all';
export const WORLDBANK_QUERY = 'format=json&per_page=3';

const SHA256_RE = /^[0-9a-f]{64}$/;
const ID_RE = /^[A-Z]{3}$/;
const ISO2_RE = /^[A-Z]{2}$/;

function asRecord(v: unknown, what: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`worldbank ${what} not object`);
  return v as Record<string, unknown>;
}
function asString(v: unknown, what: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`worldbank ${what} missing`);
  return v.trim();
}
function asMaybeString(v: unknown, what: string): string {
  if (typeof v !== 'string') throw new Error(`worldbank ${what} not string`);
  return v.trim();
}

export function parseWorldBankCountries(jsonText: string): { totalResults: number; entries: WorldBankEntry[] } {
  let root: unknown;
  try {
    root = JSON.parse(jsonText);
  } catch {
    throw new Error('worldbank json invalid');
  }
  if (!Array.isArray(root) || root.length !== 2) throw new Error('worldbank root not [meta,entries]');
  const meta = asRecord(root[0], 'meta');
  const totalResults = meta.total;
  if (typeof totalResults !== 'number' || !Number.isInteger(totalResults) || totalResults < 0) {
    throw new Error('worldbank total invalid');
  }
  if (!Array.isArray(root[1]) || root[1].length === 0) throw new Error('worldbank entries empty');
  const seen = new Set<string>();
  const entries: WorldBankEntry[] = root[1].map((raw) => {
    const item = asRecord(raw, 'entry');
    const id = asString(item.id, 'id');
    if (!ID_RE.test(id)) throw new Error(`worldbank id invalid: ${id}`);
    if (seen.has(id)) throw new Error(`worldbank id duplicate: ${id}`);
    seen.add(id);
    const iso2Code = asString(item.iso2Code, 'iso2Code');
    if (!ISO2_RE.test(iso2Code)) throw new Error(`worldbank iso2Code invalid: ${iso2Code}`);
    const region = asRecord(item.region, 'region');
    const incomeLevel = asRecord(item.incomeLevel, 'incomeLevel');
    return {
      id,
      iso2Code,
      name: asString(item.name, 'name'),
      region: asString(region.value, 'region value'),
      incomeLevel: asString(incomeLevel.value, 'incomeLevel value'),
      capitalCity: asMaybeString(item.capitalCity, 'capitalCity'),
      longitude: asMaybeString(item.longitude, 'longitude'),
      latitude: asMaybeString(item.latitude, 'latitude'),
      url: `https://api.worldbank.org/v2/country/${id}?format=json`,
    };
  });
  return { totalResults, entries };
}

export function buildWorldBankCatalogCard(
  jsonText: string,
  meta: { fetchedAt: string; httpStatus: number; bytes: number; sha256: string },
): WorldBankCatalogCard {
  if (meta.httpStatus !== 200) throw new Error('worldbank http not 200');
  if (meta.bytes !== new TextEncoder().encode(jsonText).length) throw new Error('worldbank bytes mismatch');
  if (!SHA256_RE.test(meta.sha256)) throw new Error('worldbank sha256 invalid');
  if (!meta.fetchedAt) throw new Error('worldbank fetchedAt missing');
  const { totalResults, entries } = parseWorldBankCountries(jsonText);
  const card: WorldBankCatalogCard = {
    source: 'worldbank',
    door: 'official-open-api',
    endpoint: WORLDBANK_ENDPOINT,
    query: WORLDBANK_QUERY,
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
    cmd: 'CMD20261225252',
    status: 'catalog-registered-not-sent',
  };
  validateWorldBankCatalogCard(card);
  return card;
}

/** 校验已登记目录卡(JSON 回读用):口径钉死,未送判三件恒 pending,不许冒充闭环。 */
export function validateWorldBankCatalogCard(card: WorldBankCatalogCard): void {
  if (card.source !== 'worldbank') throw new Error('worldbank card source invalid');
  if (card.door !== 'official-open-api') throw new Error('worldbank card door invalid');
  if (card.endpoint !== WORLDBANK_ENDPOINT) throw new Error('worldbank card endpoint invalid');
  if (card.query !== WORLDBANK_QUERY) throw new Error('worldbank card query invalid');
  if (card.httpStatus !== 200) throw new Error('worldbank card http not 200');
  if (!Number.isInteger(card.bytes) || card.bytes <= 0) throw new Error('worldbank card bytes invalid');
  if (!SHA256_RE.test(card.sha256)) throw new Error('worldbank card sha256 invalid');
  if (!Number.isInteger(card.totalResults) || card.totalResults < card.sampleCount) {
    throw new Error('worldbank card totalResults invalid');
  }
  if (!Array.isArray(card.entries) || card.entries.length === 0) throw new Error('worldbank card entries empty');
  if (card.sampleCount !== card.entries.length) throw new Error('worldbank card sampleCount mismatch');
  const seen = new Set<string>();
  for (const e of card.entries) {
    if (!ID_RE.test(e.id)) throw new Error(`worldbank card id invalid: ${e.id}`);
    if (!ISO2_RE.test(e.iso2Code)) throw new Error(`worldbank card iso2Code invalid: ${e.iso2Code}`);
    if (seen.has(e.id)) throw new Error(`worldbank card id duplicate: ${e.id}`);
    seen.add(e.id);
    if (!e.name || !e.region || !e.incomeLevel) throw new Error('worldbank card entry incomplete');
    if (typeof e.capitalCity !== 'string' || typeof e.longitude !== 'string' || typeof e.latitude !== 'string') {
      throw new Error('worldbank card entry geo fields invalid');
    }
    if (e.url !== `https://api.worldbank.org/v2/country/${e.id}?format=json`) {
      throw new Error(`worldbank card url mismatch: ${e.id}`);
    }
  }
  if (card.route !== 'gw_bus') throw new Error('worldbank card route invalid');
  if (card.sendJudge !== 'pending') throw new Error('worldbank card sendJudge must stay pending until sent');
  if (card.baweiVerdict !== 'pending') throw new Error('worldbank card baweiVerdict must stay pending until judged');
  if (card.trueReadback !== 'pending') throw new Error('worldbank card trueReadback must stay pending until read back');
  if (card.accepted !== false) throw new Error('worldbank card accepted must be false');
  if (card.price !== null) throw new Error('worldbank card price must be null');
  if (card.cmd !== 'CMD20261225252') throw new Error('worldbank card cmd invalid');
  if (card.status !== 'catalog-registered-not-sent') throw new Error('worldbank card status invalid');
}
