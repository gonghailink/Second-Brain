'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const SCHEMA_VERSION = 'gw-aladdin-delivery/v1';
const FORBIDDEN_KEY = /(api[_-]?key|access[_-]?token|refresh[_-]?token|password|secret|credential|authorization|cookie|private[_-]?key)/i;

function stable(value) {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map((k) => [k, stable(value[k])]));
  }
  return value;
}
function canonicalJson(value) { return JSON.stringify(stable(value)); }
function sha256(data) { return crypto.createHash('sha256').update(data).digest('hex'); }
function assertNoCredentialFields(value, trail = '$') {
  if (Array.isArray(value)) return value.forEach((v, i) => assertNoCredentialFields(v, `${trail}[${i}]`));
  if (!value || typeof value !== 'object') return;
  for (const [k, v] of Object.entries(value)) {
    if (FORBIDDEN_KEY.test(k)) throw Object.assign(new Error(`credential_field_rejected:${trail}.${k}`), { code: 'credential_field_rejected' });
    assertNoCredentialFields(v, `${trail}.${k}`);
  }
}
function atomicWriteJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n');
  fs.renameSync(tmp, file);
}
function readJsonIfExists(file, fallback) {
  if (!fs.existsSync(file)) return structuredClone(fallback);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function buildDeliveryPackage({ catalogueCard, entriesDocument, entriesRawBytes, sourceFiles, createdAt }) {
  assertNoCredentialFields(catalogueCard);
  assertNoCredentialFields(entriesDocument);
  const card = Array.isArray(catalogueCard.cards) ? catalogueCard.cards[0] : catalogueCard;
  if (!card || !card.source_id) throw Object.assign(new Error('catalogue_card_missing_source_id'), { code: 'invalid_catalogue_card' });
  if (card.registered !== true) throw Object.assign(new Error('catalogue_card_not_registered'), { code: 'invalid_catalogue_card' });
  const entries = entriesDocument.entries;
  if (!Array.isArray(entries) || entries.length === 0) throw Object.assign(new Error('entries_missing'), { code: 'invalid_entries' });
  const ids = entries.map((e) => e.arxiv_id || e.id);
  if (ids.some((x) => !x) || new Set(ids).size !== ids.length) throw Object.assign(new Error('entry_ids_missing_or_duplicate'), { code: 'invalid_entries' });
  const entriesSha256 = sha256(entriesRawBytes);
  const evidence = card.evidence || {};
  if (evidence.sha256 && evidence.sha256 !== entriesSha256) throw Object.assign(new Error('entries_sha256_mismatch_catalogue_card'), { code: 'evidence_mismatch' });
  if (evidence.bytes && evidence.bytes !== entriesRawBytes.length) throw Object.assign(new Error('entries_bytes_mismatch_catalogue_card'), { code: 'evidence_mismatch' });
  if (evidence.entry_count && evidence.entry_count !== entries.length) throw Object.assign(new Error('entry_count_mismatch_catalogue_card'), { code: 'evidence_mismatch' });

  const idempotencyKey = sha256(`${SCHEMA_VERSION}\n${card.source_id}\n${entriesSha256}`);
  const estimatedWriteRows = 1 + entries.length + 1 + 1; // source registry + entries + audit + receipt
  const body = {
    schema_version: SCHEMA_VERSION,
    package_type: 'semantic_source_delivery',
    created_at: createdAt,
    idempotency_key: idempotencyKey,
    target: {
      bus: 'gw',
      organ: 'aladdin',
      proposed_tools: ['aladdin__register_source', 'aladdin__ingest_entries'],
      proposed_tools_exist_on_gw: false,
      observed_gw_surface: 'aladdin health/query/stats read-only; collection catalogue registry_only_no_ignition; sources=[]; no register/ingest tool',
    },
    source: {
      source_id: card.source_id,
      name: card.name,
      registered_on_catalogue_card: true,
      licence: card.licence,
      licence_note: card.licence_note,
      official_door: card.official && card.official.door,
      rate_limit: card.rate_limit,
      drift: card.drift,
    },
    provenance: {
      source_files: sourceFiles,
      entries_file_bytes: entriesRawBytes.length,
      entries_file_sha256: entriesSha256,
      feed_updated: entriesDocument.feed_updated || evidence.feed_updated || null,
      fetched_at_cst: entriesDocument.fetched_at_cst || null,
      fetched_via: entriesDocument.fetched_via || null,
      known_gaps: ['raw_xml_bytes_not_captured', 'per_paper_licence_pending', 'category_pending', 'gw_aladdin_delivery_pending'],
    },
    entries,
    write_budget: {
      estimated_write_rows: estimatedWriteRows,
      row_model: '1 source registry + N entries + 1 audit + 1 receipt',
    },
    delivery_state: {
      deployed: false,
      delivered_to_gw: false,
      delivered_to_aladdin: false,
      simulation_only: true,
      flips_true_number: false,
      price: null,
      sellable: 0,
    },
  };
  return { ...body, package_sha256: sha256(canonicalJson(body)) };
}

function evaluateWriteBudget(pkg, budget = {}) {
  const dailyLimitRows = budget.dailyLimitRows ?? 100000;
  const warnAtRows = budget.warnAtRows ?? 70000;
  const hardStopAtRows = budget.hardStopAtRows ?? 90000;
  const usedRows = budget.usedRows ?? 0;
  const projectedRows = usedRows + pkg.write_budget.estimated_write_rows;
  return {
    daily_limit_rows: dailyLimitRows,
    warn_at_rows: warnAtRows,
    hard_stop_at_rows: hardStopAtRows,
    used_rows_before: usedRows,
    estimated_write_rows: pkg.write_budget.estimated_write_rows,
    projected_rows: projectedRows,
    warning: projectedRows >= warnAtRows,
    allowed: projectedRows <= hardStopAtRows,
    reason: projectedRows <= hardStopAtRows ? 'within_write_budget' : 'write_budget_hard_stop',
  };
}

class LocalSimulatedTransport {
  constructor({ storeFile, failuresBeforeSuccess = 0, failureCode = 'simulated_transient_failure', retryable = true }) {
    this.storeFile = storeFile;
    this.failuresBeforeSuccess = failuresBeforeSuccess;
    this.failureCode = failureCode;
    this.retryable = retryable;
    this.calls = 0;
  }
  async send(pkg) {
    this.calls += 1;
    if (this.calls <= this.failuresBeforeSuccess) {
      throw Object.assign(new Error(this.failureCode), { code: this.failureCode, retryable: this.retryable, simulated: true });
    }
    const store = readJsonIfExists(this.storeFile, { receipts: {} });
    const existing = store.receipts[pkg.idempotency_key];
    if (existing && existing.package_sha256 !== pkg.package_sha256) {
      throw Object.assign(new Error('idempotency_key_package_conflict'), { code: 'idempotency_conflict', retryable: false, simulated: true });
    }
    const receipt = existing || {
      receipt_id: `sim-${pkg.idempotency_key.slice(0, 24)}`,
      idempotency_key: pkg.idempotency_key,
      package_sha256: pkg.package_sha256,
      source_id: pkg.source.source_id,
      accepted_entry_count: pkg.entries.length,
      status: 'simulated_accepted_not_delivered',
      simulated: true,
      delivered_to_gw: false,
      delivered_to_aladdin: false,
    };
    store.receipts[pkg.idempotency_key] = receipt;
    atomicWriteJson(this.storeFile, store);
    return structuredClone(receipt);
  }
  async readReceipt(idempotencyKey) {
    const store = readJsonIfExists(this.storeFile, { receipts: {} });
    return store.receipts[idempotencyKey] ? structuredClone(store.receipts[idempotencyKey]) : null;
  }
}

async function deliverPackage({ pkg, ledgerFile, transport, budget, maxAttempts = 3, sleep = async () => {}, now = () => new Date().toISOString() }) {
  assertNoCredentialFields(pkg);
  const ledger = readJsonIfExists(ledgerFile, { schema_version: SCHEMA_VERSION, deliveries: {} });
  const existing = ledger.deliveries[pkg.idempotency_key];
  if (existing && existing.package_sha256 !== pkg.package_sha256) {
    return { status: 'idempotency_conflict', idempotency_key: pkg.idempotency_key, delivered_to_gw: false, delivered_to_aladdin: false };
  }
  if (existing && existing.status === 'simulated_accepted_not_delivered') {
    const receipt = await transport.readReceipt(pkg.idempotency_key);
    return { status: 'already_recorded', idempotency_key: pkg.idempotency_key, attempts: existing.attempts, receipt, receipt_readback_ok: Boolean(receipt && receipt.package_sha256 === pkg.package_sha256), delivered_to_gw: false, delivered_to_aladdin: false };
  }
  const gate = evaluateWriteBudget(pkg, budget);
  const record = existing || { idempotency_key: pkg.idempotency_key, package_sha256: pkg.package_sha256, source_id: pkg.source.source_id, attempts: [], status: 'prepared', created_at: now() };
  record.write_budget_gate = gate;
  if (!gate.allowed) {
    record.status = 'blocked_write_budget';
    record.updated_at = now();
    ledger.deliveries[pkg.idempotency_key] = record;
    atomicWriteJson(ledgerFile, ledger);
    return { status: record.status, idempotency_key: pkg.idempotency_key, write_budget_gate: gate, attempts: record.attempts, delivered_to_gw: false, delivered_to_aladdin: false };
  }
  let lastError = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const backoffMs = attempt === 1 ? 0 : Math.min(30000, 1000 * (2 ** (attempt - 2)));
    if (backoffMs) await sleep(backoffMs);
    try {
      const receipt = await transport.send(pkg);
      const readback = await transport.readReceipt(pkg.idempotency_key);
      const readbackOk = Boolean(readback && readback.receipt_id === receipt.receipt_id && readback.package_sha256 === pkg.package_sha256 && readback.accepted_entry_count === pkg.entries.length);
      record.attempts.push({ attempt, at: now(), backoff_ms_before_attempt: backoffMs, result: readbackOk ? 'simulated_accepted_readback_ok' : 'simulated_accepted_readback_mismatch' });
      record.status = readbackOk ? 'simulated_accepted_not_delivered' : 'receipt_readback_mismatch';
      record.receipt = receipt;
      record.receipt_readback = readback;
      record.receipt_readback_ok = readbackOk;
      record.updated_at = now();
      ledger.deliveries[pkg.idempotency_key] = record;
      atomicWriteJson(ledgerFile, ledger);
      return { status: record.status, idempotency_key: pkg.idempotency_key, write_budget_gate: gate, attempts: record.attempts, receipt, receipt_readback_ok: readbackOk, delivered_to_gw: false, delivered_to_aladdin: false };
    } catch (err) {
      lastError = err;
      record.attempts.push({ attempt, at: now(), backoff_ms_before_attempt: backoffMs, result: 'failed', error_code: err.code || 'unknown_error', retryable: err.retryable === true, simulated: err.simulated === true });
      if (err.retryable !== true || attempt === maxAttempts) break;
    }
  }
  record.status = lastError && lastError.retryable ? 'retry_exhausted' : 'failed_non_retryable';
  record.updated_at = now();
  ledger.deliveries[pkg.idempotency_key] = record;
  atomicWriteJson(ledgerFile, ledger);
  return { status: record.status, idempotency_key: pkg.idempotency_key, write_budget_gate: gate, attempts: record.attempts, error_code: lastError && lastError.code, delivered_to_gw: false, delivered_to_aladdin: false };
}

module.exports = { SCHEMA_VERSION, canonicalJson, sha256, buildDeliveryPackage, evaluateWriteBudget, LocalSimulatedTransport, deliverPackage, atomicWriteJson };
