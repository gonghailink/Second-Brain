// 意义引擎第一百七十六门 ECB 欧元区 HICP 通胀
// 草案核(CMD254·liudi-real-s6k40-1225)
// 侦察真抓:欧洲中央银行(ECB)官方 Data Portal
// SDMX API(无 key),ICP/M.U2.N.000000.4.ANR
// 欧元区 HICP 总指数年率,2025-08..2025-12;
// 接口返回该区间 5 个月度观测,明标区间口径、
// 非 ECB 数据全集,样本前三非全部明细。
// 欧元区通胀/货币统计域,与既有 Frankfurter/
// ExchangeRate 汇率、Coinbase 币种、Eurostat
// 统计目录、IMF 指标不同源,已查实盘 170 件
// 草案避重,避重复门 96/138/139/143/145/172。
// 候选 iDigBio 410、crt.sh 502,均未绕。
// 样本只收 period/value,不收 attributes 明细;
// header prepared 时间戳逐抓变化,sha 为本次
// 抓取件指纹;许可未核、商用不假设,
// 送判/八维/真读恒 pending。
export interface EcbIcpEntry {
  period: string; value: number;
}
export interface EcbIcpHicpCatalogDraft {
  source: 'ecb-icp-hicp'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: EcbIcpEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const ECB_ICP_HICP_ENDPOINT = 'https://data-api.ecb.europa.eu/service/data/ICP/M.U2.N.000000.4.ANR?format=jsondata&startPeriod=2025-08&endPeriod=2025-12';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseEcbIcpHicp(jsonText: string, limit = 3): { total: number | null; entries: EcbIcpEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('ecb-icp-hicp json invalid'); }
  if (!root || typeof root !== 'object') throw new Error('ecb-icp-hicp root invalid');
  const r = root as Record<string, unknown>;
  const dataSets = r.dataSets as Array<Record<string, unknown>> | undefined;
  const structure = r.structure as Record<string, unknown> | undefined;
  const dimensions = structure?.dimensions as Record<string, unknown> | undefined;
  const obsDims = dimensions?.observation as Array<Record<string, unknown>> | undefined;
  const timeDim = obsDims?.find((d) => d.id === 'TIME_PERIOD');
  const periods = timeDim?.values as Array<Record<string, unknown>> | undefined;
  const series = dataSets?.[0]?.series as Record<string, Record<string, unknown>> | undefined;
  const firstSeries = series ? Object.values(series)[0] : undefined;
  const observations = firstSeries?.observations as Record<string, unknown> | undefined;
  if (!Array.isArray(periods) || !observations || typeof observations !== 'object') {
    throw new Error('ecb-icp-hicp structure invalid');
  }
  const entries: EcbIcpEntry[] = [];
  periods.forEach((p, i) => {
    if (!p || typeof p.id !== 'string' || !/^\d{4}-\d{2}$/.test(p.id)) {
      throw new Error('ecb-icp-hicp period invalid');
    }
    const obs = observations[String(i)];
    if (!Array.isArray(obs) || typeof obs[0] !== 'number' || !Number.isFinite(obs[0])) {
      throw new Error('ecb-icp-hicp observation invalid');
    }
    if (entries.length < limit) entries.push({ period: p.id, value: obs[0] });
  });
  return { total: periods.length, entries };
}
export function verifyEcbIcpHicpCatalogDraft(d: EcbIcpHicpCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'ecb-icp-hicp') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== ECB_ICP_HICP_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults === null || !Number.isInteger(d.totalResults) || d.totalResults < d.entries.length) errors.push('totalResults');
  if (!d.totalResultsScope.includes('2025-08')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.period));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!/^\d{4}-\d{2}$/.test(e.period) || typeof e.value !== 'number' || !Number.isFinite(e.value)) errors.push(`field:${e.period}`);
    if ('attributes' in e || 'obsStatus' in e) errors.push(`extra-detail:${e.period}`);
  }
  if (d.license !== 'unchecked' || d.commercialAssumed !== false) errors.push('license');
  if (d.delivered !== false) errors.push('delivered');
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
