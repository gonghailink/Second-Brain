// 实时事件通道真跑一格:本地 WebSocket 统一事件层(只绑 127.0.0.1)
// Node 标准库手写 RFC6455 服务端帧编解码,无第三方依赖。
// 事件形状:{seq,id,type,at,payload} 判定:类型白名单/凭证字段拒绝/幂等 id。
// 事件真落本地 JSON 账本(tmp+rename 原子写+fsync),断线重连按 lastSeq 真重放。
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ALLOWED_TYPES = new Set([
  'membership.activated', 'membership.expired',
  'settlement.sold', 'settlement.released',
  'market.listing_approved', 'brain.note_added',
]);
const CREDENTIAL_RE = /(key|token|secret|password|credential)/i;

function hasCredentialField(obj) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of Object.keys(obj)) {
    if (CREDENTIAL_RE.test(k)) return k;
    const inner = hasCredentialField(obj[k]);
    if (inner) return inner;
  }
  return null;
}

function encodeFrame(text) {
  const payload = Buffer.from(text, 'utf8');
  const len = payload.length;
  let header;
  if (len < 126) { header = Buffer.alloc(2); header[1] = len; }
  else if (len < 65536) { header = Buffer.alloc(4); header[1] = 126; header.writeUInt16BE(len, 2); }
  else { header = Buffer.alloc(10); header[1] = 127; header.writeBigUInt64BE(BigInt(len), 2); }
  header[0] = 0x81; // FIN + text
  return Buffer.concat([header, payload]);
}

// 解析客户端帧(必带掩码),返回 {opcode,payload,consumed} 或 null(数据不足)
function decodeFrame(buf) {
  if (buf.length < 2) return null;
  const opcode = buf[0] & 0x0f;
  const masked = (buf[1] & 0x80) !== 0;
  let len = buf[1] & 0x7f;
  let offset = 2;
  if (len === 126) { if (buf.length < offset + 2) return null; len = buf.readUInt16BE(offset); offset += 2; }
  else if (len === 127) { if (buf.length < offset + 8) return null; len = Number(buf.readBigUInt64BE(offset)); offset += 8; }
  let mask = null;
  if (masked) { if (buf.length < offset + 4) return null; mask = buf.subarray(offset, offset + 4); offset += 4; }
  if (buf.length < offset + len) return null;
  const payload = Buffer.from(buf.subarray(offset, offset + len));
  if (mask) for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i % 4];
  return { opcode, payload, consumed: offset + len };
}

class EventChannel {
  constructor(ledgerPath) {
    this.ledgerPath = ledgerPath;
    this.clients = new Set();
    this.ledger = fs.existsSync(ledgerPath)
      ? JSON.parse(fs.readFileSync(ledgerPath, 'utf8'))
      : { events: [], nextSeq: 1 };
    this.server = http.createServer((req, res) => { res.writeHead(426); res.end('websocket only'); });
    this.server.on('upgrade', (req, socket) => this.onUpgrade(req, socket));
  }
  persist() {
    const tmp = this.ledgerPath + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.ledger, null, 2));
    const fd = fs.openSync(tmp, 'r'); fs.fsyncSync(fd); fs.closeSync(fd);
    fs.renameSync(tmp, this.ledgerPath);
  }
  onUpgrade(req, socket) {
    const key = req.headers['sec-websocket-key'];
    if (!key) { socket.destroy(); return; }
    const accept = crypto.createHash('sha1')
      .update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
    socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n'
      + `Sec-WebSocket-Accept: ${accept}\r\n\r\n`);
    const client = { socket, buf: Buffer.alloc(0), subscribed: false };
    this.clients.add(client);
    socket.on('data', (chunk) => {
      client.buf = Buffer.concat([client.buf, chunk]);
      for (;;) {
        const frame = decodeFrame(client.buf);
        if (!frame) break;
        client.buf = client.buf.subarray(frame.consumed);
        if (frame.opcode === 0x8) { socket.end(); this.clients.delete(client); return; }
        if (frame.opcode === 0x9) { // ping -> pong
          const pong = Buffer.from(frame.payload);
          const head = Buffer.from([0x8a, pong.length]);
          socket.write(Buffer.concat([head, pong])); continue;
        }
        if (frame.opcode === 0x1) this.onMessage(client, frame.payload.toString('utf8'));
      }
    });
    socket.on('close', () => this.clients.delete(client));
    socket.on('error', () => this.clients.delete(client));
  }
  send(client, obj) { client.socket.write(encodeFrame(JSON.stringify(obj))); }
  onMessage(client, text) {
    let msg;
    try { msg = JSON.parse(text); } catch { this.send(client, { kind: 'reject', reason: 'bad_json' }); return; }
    if (msg.kind === 'subscribe') {
      client.subscribed = true;
      const lastSeq = Number(msg.lastSeq || 0);
      const replay = this.ledger.events.filter((e) => e.seq > lastSeq);
      this.send(client, { kind: 'subscribed', replayCount: replay.length, headSeq: this.ledger.nextSeq - 1 });
      for (const e of replay) this.send(client, { kind: 'event', replay: true, event: e });
      return;
    }
    if (msg.kind === 'publish') {
      const ev = msg.event || {};
      if (!ALLOWED_TYPES.has(ev.type)) { this.send(client, { kind: 'reject', reason: 'type_not_allowed', type: ev.type || null }); return; }
      const cred = hasCredentialField(ev.payload || {});
      if (cred) { this.send(client, { kind: 'reject', reason: 'credential_field_rejected', field: cred }); return; }
      if (!ev.id) { this.send(client, { kind: 'reject', reason: 'missing_id' }); return; }
      const dup = this.ledger.events.find((e) => e.id === ev.id);
      if (dup) { this.send(client, { kind: 'ack', id: ev.id, seq: dup.seq, duplicate: true }); return; }
      const record = { seq: this.ledger.nextSeq++, id: ev.id, type: ev.type,
        at: new Date().toISOString(), payload: ev.payload || {} };
      this.ledger.events.push(record);
      this.persist();
      this.send(client, { kind: 'ack', id: record.id, seq: record.seq, duplicate: false });
      for (const c of this.clients) if (c.subscribed) this.send(c, { kind: 'event', replay: false, event: record });
      return;
    }
    this.send(client, { kind: 'reject', reason: 'unknown_kind' });
  }
  listen() {
    return new Promise((resolve) => this.server.listen(0, '127.0.0.1',
      () => resolve(this.server.address().port)));
  }
  close() {
    for (const c of this.clients) c.socket.destroy();
    return new Promise((resolve) => this.server.close(resolve));
  }
}
module.exports = { EventChannel, ALLOWED_TYPES };
