// 用户数据保存接口真加密补强 CMD202612190044（本地样机，未接生产）
// 二选一或双写：①GitHub私仓/目录（版本可追溯）②网盘 R2 nexuscloud 用户层目录
// 统一接口 save/read/export/delete；AES-256-GCM 静态加密，钥匙在用户层（口令派生），平台只存密文默认看不见。
// 同意撤回后停止同步（save/read 拒），导出与删除权保留。管理员同路（同一接口、各自命名空间、无明文特权）。
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';
import { mkdir, writeFile, readFile, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
const enc = (key, plain) => {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return JSON.stringify({ v: 1, alg: 'aes-256-gcm', iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), ct: ct.toString('base64') });
};
const dec = (key, blob) => {
  const o = JSON.parse(blob), d = createDecipheriv('aes-256-gcm', key, Buffer.from(o.iv, 'base64'));
  d.setAuthTag(Buffer.from(o.tag, 'base64'));
  return Buffer.concat([d.update(Buffer.from(o.ct, 'base64')), d.final()]).toString('utf8');
};
export class DirBackend {
  constructor(root, kind) { this.root = root; this.kind = kind; }
  dir(u) { return join(this.root, this.kind, u); }
  async put(u, name, blob) {
    const d = this.dir(u); await mkdir(d, { recursive: true });
    const ver = (await readdir(d).catch(() => [])).filter(f => f.startsWith(name + '.v')).length + 1;
    await writeFile(join(d, `${name}.v${ver}.enc`), blob);
    return ver;
  }
  async get(u, name) {
    const vs = (await readdir(this.dir(u))).filter(f => f.startsWith(name + '.v')).sort();
    if (!vs.length) throw new Error('not_found');
    return readFile(join(this.dir(u), vs[vs.length - 1]), 'utf8');
  }
  async list(u) { return (await readdir(this.dir(u)).catch(() => [])).sort(); }
  async remove(u) { await rm(this.dir(u), { recursive: true, force: true }); }
}
export class UserDataSave {
  constructor({ backends, mode, userId, passphrase, consent }) {
    this.backends = backends; this.mode = mode; this.userId = userId; this.consent = consent;
    this.key = scryptSync(passphrase, 'nexus-user-layer:' + userId, 32);
  }
  targets() { return this.mode === 'dual' ? this.backends : this.backends.filter(b => b.kind === this.mode); }
  guardSync() { if (!this.consent.granted) throw new Error('consent_revoked_sync_stopped'); }
  async save(name, plain) {
    this.guardSync();
    const blob = enc(this.key, plain), out = {};
    for (const b of this.targets()) out[b.kind] = await b.put(this.userId, name, blob);
    return out;
  }
  async read(name) { this.guardSync(); return dec(this.key, await this.targets()[0].get(this.userId, name)); }
  async exportAll() { const out = {}; for (const b of this.targets()) out[b.kind] = await b.list(this.userId); return out; }
  async deleteAll() { for (const b of this.backends) await b.remove(this.userId); return true; }
}
