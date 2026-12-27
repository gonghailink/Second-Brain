#!/usr/bin/env node
// rae 器官管线判定本地样机纯逻辑（无网络、无抓包、无存储、不安装 rae、不首抓）
// 定版: James 2026-12-22 rae 融入意义引擎提议——抓包生成 API 客户端变意义引擎器官
//       网址→接口发现→目录卡→三源核验→采集源；选路 官方API > rae逆向 > 爬虫兜底。
// 硬门: rae 本体首装 + 采集源首抓 均须 James 放行（第三方首装/首抓保留域），
//       未放行一律停在草案/待核，不点火、不注册、不收费 sellable=0。
// 本样机只验判定逻辑：描述符由外部器官喂入（合成数据），不真抓取、不接总线。

export const ROUTES = ['official_api', 'rae_reverse', 'crawler_fallback'];
const CRED_PARAM = /[?&](api[_-]?key|access[_-]?token|token|secret|password|auth)=/i;
const API_SHAPE = /(\/api\/|\/v\d+\/|\/graphql|\.json($|\?))/i;

// 1. 网址→接口发现：只收 2xx + API 形态，路径参数归一，同接口去重计 hits
export function normalizePath(url) {
  let u; try { u = new URL(url); } catch { return null; }
  const path = u.pathname.split('/').map(seg =>
    /^\d+$/.test(seg) ? '{id}' :
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(seg) ? '{uuid}' : seg
  ).join('/');
  return { origin: u.origin, host: u.hostname, path };
}

export function discoverEndpoints(descriptors = []) {
  const found = new Map(); const rejected = [];
  for (const d of descriptors) {
    if (!d?.url || CRED_PARAM.test(d.url)) { rejected.push({ url: d?.url ?? null, reason: 'credential_in_url' }); continue; }
    if (!(d.status >= 200 && d.status < 300)) { rejected.push({ url: d.url, reason: 'non_2xx' }); continue; }
    const isApi = API_SHAPE.test(d.url) || /json/i.test(d.contentType ?? '');
    if (!isApi) { rejected.push({ url: d.url, reason: 'not_api_shape' }); continue; }
    const n = normalizePath(d.url); if (!n) { rejected.push({ url: d.url, reason: 'bad_url' }); continue; }
    const key = `${(d.method ?? 'GET').toUpperCase()} ${n.origin}${n.path}`;
    const cur = found.get(key) ?? { method: (d.method ?? 'GET').toUpperCase(), origin: n.origin, host: n.host, path: n.path, hits: 0 };
    cur.hits += 1; found.set(key, cur);
  }
  return { endpoints: [...found.values()].sort((a, b) => b.hits - a.hits), rejected };
}

// 2. 选路：官方 API > rae 逆向 > 爬虫兜底；有官方永不逆向，纯爬虫不成卡
export function pickRoute({ hasOfficialApi = false, hasRaeDiscovered = false, hasCrawlerFace = false } = {}) {
  if (hasOfficialApi) return { route: 'official_api', cardAllowed: true };
  if (hasRaeDiscovered) return { route: 'rae_reverse', cardAllowed: true };
  if (hasCrawlerFace) return { route: 'crawler_fallback', cardAllowed: false, reason: 'crawler_only_no_card' };
  return { route: null, cardAllowed: false, reason: 'no_route' };
}

// 3. 目录卡草案：Key 值永不入卡，凭证参数 URL 直接拒
export function draftCard({ id, title, officialUrl, endpoint, route, auth = 'unknown', license = 'unknown', lang = 'en' } = {}) {
  if (!id || !officialUrl || !endpoint) return { ok: false, reason: 'missing_field' };
  if (CRED_PARAM.test(officialUrl) || CRED_PARAM.test(endpoint)) return { ok: false, reason: 'credential_in_url' };
  if (!ROUTES.includes(route) || route === 'crawler_fallback') return { ok: false, reason: 'crawler_only_no_card' };
  return { ok: true, card: { id, title: title ?? id, official_url: officialUrl, api_endpoint: endpoint,
    route, auth, license, lang, status: 'draft_unverified', sellable: 0, price: null } };
}

function registrable(host) {
  const parts = String(host ?? '').toLowerCase().split('.').filter(Boolean);
  return parts.length <= 2 ? parts.join('.') : parts.slice(-2).join('.');
}

// 4. 三源核验闸（三源三角锁）：官方源 + rae 发现证据（逆向路必填）+ 独立交叉源
//    三源齐 + 域名咬合 + license 已知才 verified；任一缺失 fail-closed 留草案明标拒因
export function verifyCard(card, evidence = {}) {
  const fail = reason => ({ ok: false, status: 'draft_unverified', reason });
  if (!card) return fail('no_card');
  if (!evidence.officialSource) return fail('missing_official_source');
  if (card.route === 'rae_reverse' && !evidence.raeDiscovery) return fail('missing_rae_evidence');
  if (!evidence.crossSource) return fail('missing_cross_source');
  let oh, eh; try { oh = new URL(card.official_url).hostname; eh = new URL(card.api_endpoint).hostname; }
  catch { return fail('bad_url'); }
  if (registrable(oh) !== registrable(eh)) return fail('domain_mismatch');
  if (!card.license || card.license === 'unknown') return fail('license_unknown');
  return { ok: true, status: 'verified', reason: 'three_source_locked' };
}

// 5. 采集源判定：verified 卡 + 三锁齐 + James 首装/首抓双放行，才许生成采集源并点火
//    任一硬门未过：只出规格草案，ignition=false，绝不首抓不注册
export function judgeCollectionSource({ card, verify, locks = {}, jamesRelease = {} } = {}) {
  const blockers = [];
  if (!card || verify?.status !== 'verified') blockers.push('card_not_verified');
  for (const k of ['source', 'license', 'method']) if (!locks[k]) blockers.push(`lock_missing_${k}`);
  if (jamesRelease.firstInstall !== true) blockers.push('james_first_install_not_released');
  if (jamesRelease.firstGrab !== true) blockers.push('james_first_grab_not_released');
  const ready = blockers.length === 0;
  return { specDraft: Boolean(card), ignition: ready, registered: false,
    status: ready ? 'ready_pending_commander_order' : 'draft_blocked', blockers, sellable: 0 };
}

// 全管线：描述符→发现→选路→草案→核验→采集源判定（合成输入，不联网）
export function runPipeline({ descriptors = [], hasOfficialApi = false, card: cardIn = {}, evidence = {}, locks = {}, jamesRelease = {} } = {}) {
  const { endpoints, rejected } = discoverEndpoints(descriptors);
  const route = pickRoute({ hasOfficialApi, hasRaeDiscovered: endpoints.length > 0, hasCrawlerFace: descriptors.length > 0 });
  if (!route.cardAllowed) return { endpoints, rejected, route, card: null, verify: null,
    collection: judgeCollectionSource({}), sellable: 0 };
  const ep = endpoints[0];
  const drafted = draftCard({ ...cardIn, route: route.route,
    endpoint: cardIn.endpoint ?? (ep ? `${ep.origin}${ep.path}` : undefined) });
  if (!drafted.ok) return { endpoints, rejected, route, card: null,
    verify: { ok: false, status: 'draft_unverified', reason: drafted.reason },
    collection: judgeCollectionSource({}), sellable: 0 };
  const verify = verifyCard(drafted.card, evidence);
  const card = { ...drafted.card, status: verify.status };
  return { endpoints, rejected, route, card, verify,
    collection: judgeCollectionSource({ card, verify, locks, jamesRelease }), sellable: 0 };
}

function selftest() {
  let pass = 0, fail = 0;
  const t = (name, cond) => { cond ? pass++ : (fail++, console.error('FAIL', name)); };
  const desc = [
    { url: 'https://data.example.org/api/v1/items/123', method: 'GET', status: 200, contentType: 'application/json' },
    { url: 'https://data.example.org/api/v1/items/456', method: 'GET', status: 200, contentType: 'application/json' },
    { url: 'https://data.example.org/api/v1/items/550e8400-e29b-41d4-a716-446655440000', method: 'GET', status: 200, contentType: 'application/json' },
    { url: 'https://data.example.org/about', method: 'GET', status: 200, contentType: 'text/html' },
    { url: 'https://data.example.org/api/v1/secret?api_key=SHOULD_NOT_PASS', method: 'GET', status: 200, contentType: 'application/json' },
    { url: 'https://data.example.org/api/v1/gone', method: 'GET', status: 404, contentType: 'application/json' },
  ];
  const disc = discoverEndpoints(desc);
  t('discover dedup normalize', disc.endpoints.length === 2 && disc.endpoints[0].path === '/api/v1/items/{id}' && disc.endpoints[0].hits === 2);
  t('uuid normalize', disc.endpoints.some(e => e.path.includes('{uuid}')));
  t('reject html/cred/404', disc.rejected.length === 3 &&
    disc.rejected.some(r => r.reason === 'credential_in_url') &&
    disc.rejected.some(r => r.reason === 'not_api_shape') &&
    disc.rejected.some(r => r.reason === 'non_2xx'));
  t('route official wins', pickRoute({ hasOfficialApi: true, hasRaeDiscovered: true }).route === 'official_api');
  t('route rae second', pickRoute({ hasRaeDiscovered: true, hasCrawlerFace: true }).route === 'rae_reverse');
  t('route crawler no card', pickRoute({ hasCrawlerFace: true }).cardAllowed === false);
  t('route none', pickRoute({}).route === null);
  const cardIn = { id: 'example-data', title: 'Example Data', officialUrl: 'https://example.org/data', license: 'CC-BY-4.0' };
  const full = { descriptors: desc, card: cardIn,
    evidence: { officialSource: 'official page', raeDiscovery: 'descriptor batch', crossSource: 'independent listing' },
    locks: { source: true, license: true, method: true } };
  const p1 = runPipeline(full);
  t('pipeline verified', p1.verify.status === 'verified' && p1.card.status === 'verified');
  t('no james release no ignition', p1.collection.ignition === false &&
    p1.collection.blockers.includes('james_first_install_not_released') &&
    p1.collection.blockers.includes('james_first_grab_not_released'));
  const p2 = runPipeline({ ...full, jamesRelease: { firstInstall: true, firstGrab: true } });
  t('dual release ready not registered', p2.collection.ignition === true && p2.collection.registered === false && p2.sellable === 0);
  const p3 = runPipeline({ ...full, jamesRelease: { firstInstall: true } });
  t('install only still blocked', p3.collection.ignition === false && p3.collection.blockers.length === 1);
  t('missing cross source', runPipeline({ ...full, evidence: { officialSource: 'x', raeDiscovery: 'y' } }).verify.reason === 'missing_cross_source');
  t('missing rae evidence on reverse', runPipeline({ ...full, evidence: { officialSource: 'x', crossSource: 'z' } }).verify.reason === 'missing_rae_evidence');
  t('official route no rae evidence needed', runPipeline({ ...full, hasOfficialApi: true,
    card: { ...cardIn, endpoint: 'https://api.example.org/v1/items' },
    evidence: { officialSource: 'x', crossSource: 'z' } }).verify.status === 'verified');
  t('domain mismatch', runPipeline({ ...full, card: { ...cardIn, officialUrl: 'https://other.net/data' } }).verify.reason === 'domain_mismatch');
  t('license unknown', runPipeline({ ...full, card: { ...cardIn, license: 'unknown' } }).verify.reason === 'license_unknown');
  t('lock missing blocks', runPipeline({ ...full, locks: { source: true, license: true },
    jamesRelease: { firstInstall: true, firstGrab: true } }).collection.blockers.includes('lock_missing_method'));
  t('crawler only pipeline no card', runPipeline({ descriptors: [desc[3]] }).card === null);
  t('cred in card url rejected', draftCard({ ...cardIn, endpoint: 'https://api.example.org/v1?token=abc', route: 'official_api' }).ok === false);
  t('empty pipeline safe', runPipeline({}).collection.ignition === false);
  console.log(`selftest ${fail === 0 ? 'ok' : 'FAIL'} pass=${pass} fail=${fail} routes=3 gates=james_first_install+james_first_grab sellable=0`);
  process.exit(fail === 0 ? 0 : 1);
}

if (process.argv.includes('--selftest')) selftest();
