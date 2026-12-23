// 接口卡五栏：归件=器官backup｜功能=备份缺失日报警样机(只读扫描+报警信草案,不发送)｜输入=backups目录brain-YYYY-MM-DD.json.gpg清单+阈值｜输出=扫描JSON+报警草案md｜唯一操作人=liudi-s5,验收=指挥官,不自销账不部署不改workflow不碰凭证。
import fs from 'node:fs';
import path from 'node:path';

export const DEFAULT_THRESHOLDS = { staleDays: 1, sizeRatioLow: 0.8, sizeRatioHigh: 1.25, missingLookbackDays: 7 };

const DAY = 86400000;
const toDay = (s) => Date.parse(s + 'T00:00:00Z') / DAY;
const toStr = (d) => new Date(d * DAY).toISOString().slice(0, 10);

export function scanPacks(dir) {
  const packs = [];
  for (const name of fs.readdirSync(dir)) {
    const m = name.match(/^brain-(\d{4}-\d{2}-\d{2})\.json\.gpg$/);
    if (!m) continue;
    packs.push({ date: m[1], file: name, bytes: fs.statSync(path.join(dir, name)).size });
  }
  return packs.sort((a, b) => a.date.localeCompare(b.date));
}

export function evaluate(packs, today, thresholds = DEFAULT_THRESHOLDS) {
  if (!packs.length) return { ok: false, alerts: [{ kind: 'no-packs', detail: 'backups目录无包' }], packs: 0 };
  const latest = packs[packs.length - 1];
  const staleDays = toDay(today) - toDay(latest.date);
  const have = new Set(packs.map((p) => p.date));
  const missing = [];
  for (let d = toDay(packs[0].date); d <= toDay(latest.date); d++) if (!have.has(toStr(d))) missing.push(toStr(d));
  const recentMissing = missing.filter((d) => toDay(today) - toDay(d) <= thresholds.missingLookbackDays);
  const sizeAnomalies = [];
  for (let i = 1; i < packs.length; i++) {
    const ratio = packs[i].bytes / packs[i - 1].bytes;
    if (ratio < thresholds.sizeRatioLow || ratio > thresholds.sizeRatioHigh)
      sizeAnomalies.push({ from: packs[i - 1].date, to: packs[i].date, fromBytes: packs[i - 1].bytes, toBytes: packs[i].bytes, ratio: +ratio.toFixed(3) });
  }
  const alerts = [];
  if (staleDays > thresholds.staleDays) alerts.push({ kind: 'stale', detail: `最新包${latest.date}距今${staleDays}天>阈值${thresholds.staleDays}天` });
  if (recentMissing.length) alerts.push({ kind: 'missing-recent', detail: `近${thresholds.missingLookbackDays}天缺失:${recentMissing.join(',')}` });
  for (const a of sizeAnomalies) if (toDay(today) - toDay(a.to) <= thresholds.missingLookbackDays)
    alerts.push({ kind: 'size-anomaly', detail: `${a.from}→${a.to} 尺寸比${a.ratio}(${a.fromBytes}→${a.toBytes}B)` });
  return {
    ok: alerts.length === 0, today, packs: packs.length, latest, staleDays,
    missing, recentMissing, sizeAnomalies, alerts,
    sent: false, executed: false, workflowModified: false,
  };
}

export function draftAlertLetter(result) {
  if (result.ok) return null;
  const lines = [
    `【报警草案·未发送】备份缺失日报警 ${result.today}`,
    `最新包:${result.latest?.date ?? '无'}(${result.latest?.bytes ?? 0}B) 距今${result.staleDays ?? '?'}天,共${result.packs}包`,
    ...result.alerts.map((a) => `- [${a.kind}] ${a.detail}`),
    '请指挥官查Actions brain-backup排期实跑;本草案由本地样机生成,未发送、未改workflow。',
  ];
  return lines.join('\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--execute')) { console.error('refused: prototype is dry-run only, never sends'); process.exit(2); }
  const dir = process.argv[2] ?? path.join(process.env.HOME, 'workspace/repos/Second-Brain/backups');
  const today = process.argv[3] ?? new Date().toISOString().slice(0, 10);
  const r = evaluate(scanPacks(dir), today);
  console.log(JSON.stringify(r, null, 1));
  const draft = draftAlertLetter(r);
  console.log(draft ?? 'OK 无报警');
}
