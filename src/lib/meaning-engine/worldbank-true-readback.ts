// 意义引擎第四门 WorldBank 真读回读核（CMD252·liudi-real-s1h-1225）
// 逐条真抓官方 country/{id} 对目录卡对账;不冒充送判已送达/八维已过/真链闭环。
import { parseWorldBankCountries, type WorldBankCatalogCard } from './worldbank-catalog-card';
export interface WorldBankReadbackEntry {
  id: string; url: string; name: string; catalogName: string; nameMatch: boolean;
  iso2Match: boolean; regionMatch: boolean; incomeLevelMatch: boolean; capitalCityMatch: boolean;
  readbackHttpStatus: number; readbackBytes: number; readbackSha256: string; total: number;
}
export interface WorldBankTrueReadback {
  source: 'worldbank'; kind: 'worldbank-true-readback'; cmd: 'CMD20261225252';
  catalogSha256: string; readbackAt: string; method: 'country-id-api-true-fetch';
  entries: WorldBankReadbackEntry[]; checkedCount: number; nameMatchCount: number;
  trueReadback: 'done' | 'pending'; sendJudge: 'pending'; baweiVerdict: 'pending';
  accepted: false; price: null;
}
const norm = (s: string) => s.replace(/\s+/g, ' ').trim();
export function buildWorldBankTrueReadback(
  card: WorldBankCatalogCard,
  fetched: { id: string; httpStatus: number; bytes: number; sha256: string; jsonText: string }[],
  readbackAt: string,
): WorldBankTrueReadback {
  if (!/^[0-9a-f]{64}$/.test(card.sha256)) throw new Error('catalog sha256 invalid');
  const byId = new Map(fetched.map((f) => [f.id, f]));
  const entries = card.entries.map((e) => {
    const f = byId.get(e.id);
    if (!f) throw new Error(`readback missing: ${e.id}`);
    if (f.httpStatus !== 200) throw new Error(`readback http!=200: ${e.id}`);
    if (!/^[0-9a-f]{64}$/.test(f.sha256) || f.bytes !== new TextEncoder().encode(f.jsonText).length) {
      throw new Error(`readback evidence invalid: ${e.id}`);
    }
    const parsed = parseWorldBankCountries(f.jsonText);
    if (parsed.totalResults !== 1 || parsed.entries.length !== 1 || parsed.entries[0].id !== e.id) {
      throw new Error(`readback id/total mismatch: ${e.id}`);
    }
    const r = parsed.entries[0];
    return {
      id: e.id, url: e.url, name: r.name, catalogName: e.name,
      nameMatch: norm(r.name) === norm(e.name), iso2Match: r.iso2Code === e.iso2Code,
      regionMatch: norm(r.region) === norm(e.region),
      incomeLevelMatch: norm(r.incomeLevel) === norm(e.incomeLevel),
      capitalCityMatch: norm(r.capitalCity) === norm(e.capitalCity),
      readbackHttpStatus: f.httpStatus, readbackBytes: f.bytes, readbackSha256: f.sha256,
      total: parsed.totalResults,
    };
  });
  const nameMatchCount = entries.filter((x) => x.nameMatch).length;
  const done = entries.length > 0 && entries.every((x) =>
    x.nameMatch && x.iso2Match && x.regionMatch && x.incomeLevelMatch && x.capitalCityMatch);
  return {
    source: 'worldbank', kind: 'worldbank-true-readback', cmd: 'CMD20261225252',
    catalogSha256: card.sha256, readbackAt, method: 'country-id-api-true-fetch',
    entries, checkedCount: entries.length, nameMatchCount,
    trueReadback: done ? 'done' : 'pending', sendJudge: 'pending', baweiVerdict: 'pending',
    accepted: false, price: null,
  };
}
export function validateWorldBankTrueReadback(doc: WorldBankTrueReadback): boolean {
  if (doc.source !== 'worldbank' || doc.kind !== 'worldbank-true-readback') return false;
  if (doc.sendJudge !== 'pending' || doc.baweiVerdict !== 'pending') return false;
  if (doc.accepted !== false || doc.price !== null) return false;
  if (doc.checkedCount !== doc.entries.length || doc.entries.length === 0) return false;
  if (doc.nameMatchCount !== doc.entries.filter((e) => e.nameMatch).length) return false;
  const done = doc.entries.every((e) => e.nameMatch && e.iso2Match && e.regionMatch
    && e.incomeLevelMatch && e.capitalCityMatch && e.total === 1 && e.readbackHttpStatus === 200);
  return doc.trueReadback === (done ? 'done' : 'pending');
}
