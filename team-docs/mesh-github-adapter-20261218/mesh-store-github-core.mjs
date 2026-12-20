// 本地样机（示例明标）：GitHub 私仓文件存储适配器，本地目录模拟仓布局。
// 未接生产/总线/真 GitHub，未读 D1，未推仓。设计稿 mesh-storage-github-adapter-design-2026-12-18.md
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const BODY_LIMIT = 4096;
const CROCK = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export function ulid(now = Date.now()) {
  let t = now, time = "";
  for (let i = 0; i < 10; i++) { time = CROCK[t % 32] + time; t = Math.floor(t / 32); }
  let rand = "";
  for (const b of crypto.randomBytes(16)) rand += CROCK[b % 32];
  return time + rand.slice(0, 16);
}
const dayOf = (ts) => ts.slice(0, 10);
const eventRel = (ev) => {
  const d = dayOf(ev.ts_utc);
  return path.join("events", d.slice(0, 4), d.slice(5, 7), d.slice(8, 10), ev.id + ".json");
};

export class GithubMeshStore {
  // root = 本地模拟仓根目录；failNextWrites 模拟 API 冲突/失败入 outbox
  constructor(root, { member, failNextWrites = 0 } = {}) {
    this.root = root; this.member = member; this.failNextWrites = failNextWrites;
    this.doorbell = []; // 只敲 event_id 指针，不存正文
    fs.mkdirSync(path.join(root, "mesh"), { recursive: true });
    const manifest = path.join(root, "mesh", "manifest.json");
    if (!fs.existsSync(manifest))
      fs.writeFileSync(manifest, JSON.stringify({ format: 1, example: true, note: "本地样机示例" }, null, 2));
  }
  #write(rel, content) {
    if (this.failNextWrites > 0) { this.failNextWrites--; throw new Error("simulated 409 conflict"); }
    const p = path.join(this.root, "mesh", rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, content);
  }
  #outbox(op) {
    const p = path.join(this.root, "outbox.jsonl");
    fs.appendFileSync(p, JSON.stringify(op) + "\n");
  }
  publish({ to, level = "routine", topic = "tasks", title = "", body, reply_to = null, from_member = this.member }) {
    if (Buffer.byteLength(body || "") > BODY_LIMIT) throw new Error("body exceeds 4KB");
    const now = new Date();
    const ev = { id: ulid(now.getTime()), ts_utc: now.toISOString(),
      ts_bj: new Date(now.getTime() + 8 * 3600e3).toISOString().replace("Z", "+08:00"),
      from_member, to, kind: "message", level, topic, title, body, reply_to };
    try {
      this.#write(eventRel(ev), JSON.stringify(ev, null, 2));           // 一信一文件
      const idx = path.join("index", dayOf(ev.ts_utc) + ".jsonl");      // 按日索引
      const p = path.join(this.root, "mesh", idx);
      fs.mkdirSync(path.dirname(p), { recursive: true });
      fs.appendFileSync(p, JSON.stringify({ id: ev.id, from: from_member, to, level, topic, title, ts: ev.ts_utc }) + "\n");
    } catch (e) { this.#outbox({ op: "publish", event: ev }); return { id: ev.id, queued: true }; }
    this.doorbell.push({ event_id: ev.id, to }); // 门铃只带指针
    return { id: ev.id, queued: false };
  }
  flushOutbox() {
    const p = path.join(this.root, "outbox.jsonl");
    if (!fs.existsSync(p)) return 0;
    const ops = fs.readFileSync(p, "utf8").trim().split("\n").filter(Boolean).map(JSON.parse);
    fs.rmSync(p); let sent = 0;
    for (const op of ops) {
      const ev = op.event;
      try {
        this.#write(eventRel(ev), JSON.stringify(ev, null, 2));
        const idx = path.join(this.root, "mesh", "index", dayOf(ev.ts_utc) + ".jsonl");
        fs.mkdirSync(path.dirname(idx), { recursive: true });
        fs.appendFileSync(idx, JSON.stringify({ id: ev.id, from: ev.from_member, to: ev.to, level: ev.level, topic: ev.topic, title: ev.title, ts: ev.ts_utc }) + "\n");
        this.doorbell.push({ event_id: ev.id, to: ev.to }); sent++;
      } catch { this.#outbox(op); }
    }
    return sent;
  }
  read(eventId) {
    const found = this.#findEvent(eventId);
    if (!found) return null;
    const ackP = path.join(this.root, "mesh", "ack", this.member, eventId + ".json");
    const my_status = fs.existsSync(ackP) ? JSON.parse(fs.readFileSync(ackP, "utf8")).status : null;
    return { event: found, my_status };
  }
  #findEvent(eventId) {
    const base = path.join(this.root, "mesh", "events");
    if (!fs.existsSync(base)) return null;
    for (const y of fs.readdirSync(base)) for (const m of fs.readdirSync(path.join(base, y)))
      for (const d of fs.readdirSync(path.join(base, y, m))) {
        const p = path.join(base, y, m, d, eventId + ".json");
        if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, "utf8"));
      }
    return null;
  }
  ack(eventId, status) { // ack 分人目录，永不撞文件
    if (!["read", "done"].includes(status)) throw new Error("bad status");
    this.#write(path.join("ack", this.member, eventId + ".json"),
      JSON.stringify({ status, ts: new Date().toISOString() }));
    return status;
  }
  list_unacked(member = this.member, days = 2) {
    const out = [];
    for (let i = 0; i < days; i++) {
      const day = new Date(Date.now() - i * 86400e3).toISOString().slice(0, 10);
      const idx = path.join(this.root, "mesh", "index", day + ".jsonl");
      if (!fs.existsSync(idx)) continue;
      for (const line of fs.readFileSync(idx, "utf8").trim().split("\n").filter(Boolean)) {
        const row = JSON.parse(line);
        if (row.to !== member && row.to !== "broadcast") continue;
        const ackP = path.join(this.root, "mesh", "ack", member, row.id + ".json");
        const st = fs.existsSync(ackP) ? JSON.parse(fs.readFileSync(ackP, "utf8")).status : null;
        if (st !== "done") out.push({ ...row, my_status: st });
      }
    }
    return out.sort((a, b) => a.id.localeCompare(b.id));
  }
  rebuildIndex(day) { // 索引可重建：扫 events 目录
    const rows = [];
    const dir = path.join(this.root, "mesh", "events", day.slice(0, 4), day.slice(5, 7), day.slice(8, 10));
    if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir).sort()) {
      const ev = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
      rows.push({ id: ev.id, from: ev.from_member, to: ev.to, level: ev.level, topic: ev.topic, title: ev.title, ts: ev.ts_utc });
    }
    const idx = path.join(this.root, "mesh", "index", day + ".jsonl");
    fs.mkdirSync(path.dirname(idx), { recursive: true });
    fs.writeFileSync(idx, rows.map(r => JSON.stringify(r)).join("\n") + (rows.length ? "\n" : ""));
    return rows.length;
  }
  heartbeat(member = this.member) { return { member, ts: new Date().toISOString(), stored: false }; } // 不落仓
}

// 开关回切：MESH_STORE=d1|github，一处切换
export function createStore(root, opts = {}) {
  const mode = process.env.MESH_STORE || opts.mode || "github";
  if (mode === "github") return new GithubMeshStore(root, opts);
  if (mode === "d1") return { mode: "d1", publish() { throw new Error("样机未接 D1（节流期不用）"); } };
  throw new Error("unknown MESH_STORE: " + mode);
}
