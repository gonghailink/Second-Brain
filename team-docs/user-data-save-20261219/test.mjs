import { DirBackend, UserDataSave } from './prototype.mjs';
import { readFile } from 'node:fs/promises';
let pass = 0, fail = 0;
const t = (name, ok) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' ' + name); };
const root = '/tmp/user-data-save-test';
const backends = [new DirBackend(root, 'github'), new DirBackend(root, 'netdisk')];
const consent = { granted: true };
const u = new UserDataSave({ backends, mode: 'dual', userId: 'userA', passphrase: 'user-own-pass', consent });
const v1 = await u.save('note', '我的私密数据');
t('双写两路都落版', v1.github === 1 && v1.netdisk === 1);
const raw = await readFile(root + '/github/userA/note.v1.enc', 'utf8');
t('落盘只有密文无明文', !raw.includes('私密') && raw.includes('aes-256-gcm'));
t('持钥匙读回原文', (await u.read('note')) === '我的私密数据');
const v2 = await u.save('note', '第二版');
t('版本可追溯递增', v2.github === 2 && (await u.read('note')) === '第二版');
const wrong = new UserDataSave({ backends, mode: 'github', userId: 'userA', passphrase: 'wrong', consent });
let blocked = false; try { await wrong.read('note'); } catch { blocked = true; }
t('错钥匙解不开（平台默认看不见）', blocked);
const admin = new UserDataSave({ backends, mode: 'netdisk', userId: 'admin1', passphrase: 'admin-pass', consent: { granted: true } });
await admin.save('note', '管理员自己的');
t('管理员同路各自命名空间', (await admin.read('note')) === '管理员自己的' && (await u.read('note')) === '第二版');
consent.granted = false;
let syncStopped = false; try { await u.save('note', '撤回后'); } catch (e) { syncStopped = e.message === 'consent_revoked_sync_stopped'; }
t('撤回后停止同步', syncStopped);
const exp = await u.exportAll();
t('撤回后导出权保留', exp.github.length === 2 && exp.netdisk.length === 2);
t('撤回后删除权保留双路全删', (await u.deleteAll()) && (await u.exportAll()).github.length === 0);
console.log(`RESULT ${pass}/${fail}`);
process.exit(fail ? 1 : 0);
