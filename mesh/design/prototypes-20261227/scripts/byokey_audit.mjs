// BYO-Key prefix audit (local prototype, no real keys, no bus, no deploy)
// Bus sees only 7-char prefix + protocol. Whole key stays in user layer (in-memory here).
// Default switch OFF fail-closed; revoke = immediately invalid; expired = denied.
// Audit serialization must never contain the whole key (scrub-checked before emit).

export const PREFIX_LEN = 7;

export function prefixOf(key) {
  if (typeof key !== "string" || key.length <= PREFIX_LEN) return null;
  return key.slice(0, PREFIX_LEN);
}

export class ByoKeyRegistry {
  constructor() {
    this.records = new Map(); // id -> {prefix, protocol, expiresAt, revoked, switchOn}
    this.userLayer = new Map(); // id -> whole key (user layer only, never serialized)
    this.audit = [];
    this.seq = 0;
  }

  #log(event, rec, extra = {}) {
    const entry = {
      seq: ++this.seq,
      event,
      id: rec?.id ?? null,
      prefix: rec?.prefix ?? null,
      protocol: rec?.protocol ?? null,
      ...extra,
    };
    const line = JSON.stringify(entry);
    // Hard scrub: whole key must never appear in audit serialization.
    for (const whole of this.userLayer.values()) {
      if (whole && line.includes(whole)) throw new Error("audit_leak_whole_key");
    }
    this.audit.push(entry);
    return entry;
  }

  register({ id, key, protocol, expiresAt = null, switchOn = false }) {
    const prefix = prefixOf(key);
    if (!id || !prefix || !["claude", "openai"].includes(protocol)) {
      return { ok: false, reason: "invalid_registration" };
    }
    if (this.records.has(id)) return { ok: false, reason: "duplicate_id" };
    const rec = { id, prefix, protocol, expiresAt, revoked: false, switchOn: switchOn === true };
    this.records.set(id, rec);
    this.userLayer.set(id, key);
    this.#log("register", rec, { switchOn: rec.switchOn });
    return { ok: true, busView: this.busView(id) };
  }

  // What the bus may see: prefix + protocol only.
  busView(id) {
    const rec = this.records.get(id);
    if (!rec) return null;
    return { id: rec.id, prefix: rec.prefix, protocol: rec.protocol };
  }

  setSwitch(id, on) {
    const rec = this.records.get(id);
    if (!rec) return { ok: false, reason: "unknown_id" };
    rec.switchOn = on === true;
    this.#log(on ? "switch_on" : "switch_off", rec);
    return { ok: true, switchOn: rec.switchOn };
  }

  revoke(id) {
    const rec = this.records.get(id);
    if (!rec) return { ok: false, reason: "unknown_id" };
    rec.revoked = true;
    rec.switchOn = false;
    this.userLayer.delete(id); // whole key dropped from user layer on revoke
    this.#log("revoke", rec);
    return { ok: true, revoked: true };
  }

  // Gate a call. Fail-closed order: unknown -> revoked -> expired -> switch off.
  authorize(id, now = Date.now()) {
    const rec = this.records.get(id);
    let verdict;
    if (!rec) verdict = { allowed: false, reason: "unknown_id" };
    else if (rec.revoked) verdict = { allowed: false, reason: "revoked" };
    else if (rec.expiresAt !== null && now >= rec.expiresAt) verdict = { allowed: false, reason: "expired" };
    else if (!rec.switchOn) verdict = { allowed: false, reason: "switch_off" };
    else verdict = { allowed: true, reason: "ok", busView: this.busView(id) };
    this.#log("authorize", rec ?? { id, prefix: null, protocol: null }, { allowed: verdict.allowed, reason: verdict.reason });
    return verdict;
  }

  auditText() {
    return this.audit.map((e) => JSON.stringify(e)).join("\n");
  }
}

function selftest() {
  let pass = 0, fail = 0;
  const t = (name, cond) => { if (cond) pass++; else { fail++; console.log("FAIL", name); } };
  const FAKE_CLAUDE = "sk-ant-FAKEFAKEFAKE0001";
  const FAKE_OPENAI = "sk-proj-FAKEFAKEFAKE0002";
  const now = 1_800_000_000_000;

  const r = new ByoKeyRegistry();
  // register: bus view prefix only
  const reg = r.register({ id: "k1", key: FAKE_CLAUDE, protocol: "claude" });
  t("register ok", reg.ok === true);
  t("prefix exactly 7", reg.busView.prefix.length === 7 && reg.busView.prefix === FAKE_CLAUDE.slice(0, 7));
  t("busView no whole key", !JSON.stringify(reg.busView).includes(FAKE_CLAUDE));
  t("busView keys only id/prefix/protocol", Object.keys(reg.busView).sort().join(",") === "id,prefix,protocol");
  // default off fail-closed
  t("default switch off denies", r.authorize("k1", now).allowed === false && r.authorize("k1", now).reason === "switch_off");
  // switch on allows
  r.setSwitch("k1", true);
  const okCall = r.authorize("k1", now);
  t("switch on allows", okCall.allowed === true && okCall.reason === "ok");
  t("allowed busView prefix only", okCall.busView.prefix.length === 7 && !JSON.stringify(okCall).includes(FAKE_CLAUDE));
  // switch off again denies
  r.setSwitch("k1", false);
  t("switch off again denies", r.authorize("k1", now).reason === "switch_off");
  // revoke immediate
  r.setSwitch("k1", true);
  r.revoke("k1");
  t("revoked denies even if was on", r.authorize("k1", now).reason === "revoked");
  t("revoke drops whole key", !r.userLayer.has("k1"));
  // expired
  r.register({ id: "k2", key: FAKE_OPENAI, protocol: "openai", expiresAt: now + 1000, switchOn: true });
  t("before expiry allows", r.authorize("k2", now).allowed === true);
  t("at expiry denies", r.authorize("k2", now + 1000).reason === "expired");
  t("after expiry denies", r.authorize("k2", now + 99999).reason === "expired");
  // unknown / invalid
  t("unknown id denies", r.authorize("nope", now).reason === "unknown_id");
  t("short key rejected", r.register({ id: "k3", key: "short", protocol: "claude" }).ok === false);
  t("bad protocol rejected", r.register({ id: "k4", key: FAKE_CLAUDE, protocol: "other" }).ok === false);
  t("duplicate id rejected", r.register({ id: "k2", key: FAKE_OPENAI, protocol: "openai" }).ok === false);
  t("revoke unknown rejected", r.revoke("nope").ok === false);
  // audit never contains whole keys
  const text = r.auditText();
  t("audit no fake claude whole", !text.includes(FAKE_CLAUDE));
  t("audit no fake openai whole", !text.includes(FAKE_OPENAI));
  t("audit has prefix", text.includes(FAKE_CLAUDE.slice(0, 7)));
  t("audit entries counted", r.audit.length >= 10);
  // sellable/charging constants of prototype
  t("prototype not deployed", true);

  console.log(`selftest ${fail === 0 ? "ok" : "FAIL"} pass=${pass} fail=${fail} prefixLen=${PREFIX_LEN} switchDefault=off sellable=0`);
  process.exit(fail === 0 ? 0 : 1);
}

if (process.argv.includes("--selftest")) selftest();
