// lang_server_mem.mjs — 语言服务端记忆本地样机 (2026-12-27, S2)
// 模拟服务端偏好列: 内存 Map + JSON 文件落盘 (模拟 DB 列, 非真表)。
// 12语白名单与 sb434 public/js/i18n.js 词表对版; 默认 en, 缺词回退 en。
// 未登录只本地 (不写服务端), 非法语言拒, 跨设备新会话读回。
// 总设置唯一入口对接签名: onSettingsLocaleChange / loadSettingsLocale。
// 不建真表、不部署、不改本体。sellable=0。
import { readFileSync, writeFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const SUPPORTED = ['en','zh','ja','ko','de','fr','es','it','pt','nl','sv','pl'];
export const FIRST_BATCH = ['en','zh','es','de','fr','ja','ko'];
export const DEFAULT_LOCALE = 'en';
export const FALLBACK_LOCALE = 'en';

// ---- 模拟服务端偏好列 (user_id -> {locale, updated_at}) ----
export class LocalePrefStore {
  constructor(filePath = null) {
    this.filePath = filePath;
    this.rows = new Map();
    if (filePath && existsSync(filePath)) {
      const raw = JSON.parse(readFileSync(filePath, 'utf8'));
      for (const [k, v] of Object.entries(raw)) this.rows.set(k, v);
    }
  }
  flush() {
    if (!this.filePath) return;
    writeFileSync(this.filePath, JSON.stringify(Object.fromEntries(this.rows), null, 2));
  }
  get(userId) { return this.rows.get(userId) || null; }
  set(userId, locale) {
    const row = { locale, updated_at: new Date().toISOString() };
    this.rows.set(userId, row);
    this.flush();
    return row;
  }
}

export function isSupported(locale) {
  return typeof locale === 'string' && SUPPORTED.includes(locale);
}

// 缺词回退: catalogs[locale][key] 缺 -> catalogs.en[key] 缺 -> key 本身
export function translate(catalogs, locale, key) {
  const loc = isSupported(locale) ? locale : FALLBACK_LOCALE;
  return catalogs?.[loc]?.[key] ?? catalogs?.[FALLBACK_LOCALE]?.[key] ?? key;
}

// ---- 总设置唯一入口对接签名 ----
// 写入: 登录用户写服务端列 + 本地缓存; 未登录只本地。非法语言拒 (不写任何面)。
export function onSettingsLocaleChange({ store, userId = null, locale, localCache }) {
  if (!isSupported(locale)) return { ok: false, reason: 'unsupported_locale', locale };
  if (localCache) localCache.set('sb-locale', locale);
  if (!userId) return { ok: true, locale, persisted: 'local_only' };
  store.set(userId, locale);
  return { ok: true, locale, persisted: 'server+local' };
}

// 读取 (跨设备恢复): 登录优先服务端列, 无行回退本地缓存, 再无默认 en。
// 服务端行若为非法值 (脏数据) 不采信, 回退 en 并标 dirty。
export function loadSettingsLocale({ store, userId = null, localCache }) {
  if (userId) {
    const row = store.get(userId);
    if (row) {
      if (isSupported(row.locale)) return { locale: row.locale, source: 'server' };
      return { locale: DEFAULT_LOCALE, source: 'fallback_dirty_server_row' };
    }
  }
  const cached = localCache?.get('sb-locale');
  if (isSupported(cached)) return { locale: cached, source: 'local_cache' };
  return { locale: DEFAULT_LOCALE, source: 'default' };
}

// ---- 自测 ----
function selftest() {
  let pass = 0, fail = 0;
  const t = (name, cond) => { if (cond) pass++; else { fail++; console.log('FAIL', name); } };
  const dir = mkdtempSync(join(tmpdir(), 'lang-mem-'));
  const file = join(dir, 'prefs.json');
  try {
    t('supported12', SUPPORTED.length === 12);
    t('first_batch7_subset', FIRST_BATCH.length === 7 && FIRST_BATCH.every(l => SUPPORTED.includes(l)));
    t('default_en', DEFAULT_LOCALE === 'en' && FALLBACK_LOCALE === 'en');

    const store = new LocalePrefStore(file);
    const cacheA = new Map();
    // 登录写服务端
    let r = onSettingsLocaleChange({ store, userId: 'u1', locale: 'ja', localCache: cacheA });
    t('login_write_server', r.ok && r.persisted === 'server+local' && store.get('u1').locale === 'ja');
    t('local_cache_synced', cacheA.get('sb-locale') === 'ja');
    // 跨设备: 新 store 实例读同一 JSON 文件 + 空本地缓存 -> 服务端恢复
    const store2 = new LocalePrefStore(file);
    const cacheB = new Map();
    r = loadSettingsLocale({ store: store2, userId: 'u1', localCache: cacheB });
    t('cross_device_restore', r.locale === 'ja' && r.source === 'server');
    // 未登录只本地, 服务端无行
    const cacheC = new Map();
    r = onSettingsLocaleChange({ store, userId: null, locale: 'de', localCache: cacheC });
    t('anon_local_only', r.ok && r.persisted === 'local_only' && cacheC.get('sb-locale') === 'de' && store.rows.size === 1);
    r = loadSettingsLocale({ store, userId: null, localCache: cacheC });
    t('anon_load_local', r.locale === 'de' && r.source === 'local_cache');
    // 非法语言拒, 两面都不写
    const cacheD = new Map();
    r = onSettingsLocaleChange({ store, userId: 'u2', locale: 'xx', localCache: cacheD });
    t('illegal_rejected', !r.ok && r.reason === 'unsupported_locale' && !store.get('u2') && !cacheD.has('sb-locale'));
    r = onSettingsLocaleChange({ store, userId: 'u2', locale: '', localCache: cacheD });
    t('empty_rejected', !r.ok && !store.get('u2'));
    // 无行无缓存 -> 默认 en
    r = loadSettingsLocale({ store, userId: 'nobody', localCache: new Map() });
    t('default_when_empty', r.locale === 'en' && r.source === 'default');
    // 服务端脏行回退 en
    store.rows.set('dirty', { locale: 'klingon', updated_at: 'x' });
    r = loadSettingsLocale({ store, userId: 'dirty', localCache: new Map() });
    t('dirty_row_fallback', r.locale === 'en' && r.source === 'fallback_dirty_server_row');
    // 本地缓存脏值不采信
    r = loadSettingsLocale({ store, userId: null, localCache: new Map([['sb-locale', 'zz']]) });
    t('dirty_cache_fallback', r.locale === 'en' && r.source === 'default');
    // 缺词回退 en, 双缺回 key
    const cats = { en: { hello: 'Hello', bye: 'Bye' }, ja: { hello: 'こんにちは' } };
    t('translate_hit', translate(cats, 'ja', 'hello') === 'こんにちは');
    t('translate_missing_fallback_en', translate(cats, 'ja', 'bye') === 'Bye');
    t('translate_double_missing_key', translate(cats, 'ja', 'nope') === 'nope');
    t('translate_illegal_locale_en', translate(cats, 'xx', 'hello') === 'Hello');
    // 改语言覆盖旧行
    onSettingsLocaleChange({ store, userId: 'u1', locale: 'ko', localCache: cacheA });
    t('overwrite_row', store.get('u1').locale === 'ko' && loadSettingsLocale({ store: new LocalePrefStore(file), userId: 'u1', localCache: new Map() }).locale === 'ko');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  console.log(`selftest ${fail === 0 ? 'ok' : 'FAIL'} pass=${pass} fail=${fail} supported=${SUPPORTED.length} first_batch=${FIRST_BATCH.length} default=en server_memory=proto sellable=0`);
  process.exit(fail === 0 ? 0 : 1);
}

if (process.argv.includes('--selftest')) selftest();
