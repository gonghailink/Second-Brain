// 接口卡五栏：归件=器官backup｜功能=备份四证总验收台样机(四证逐项状态/证据指针/缺口汇总一页)｜输入=本地backups目录实扫+既有四证证据文件在册核查(只读)｜输出=验收台JSON+一页汇总md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不部署、不改workflow、不碰凭证值。
// 诚实口径：四证逐项判定，任一证缺真证据即unsatisfied；样机/计划/草案不算证齐；整包satisfiedCount实算，不冒充。
import { readdirSync, statSync, existsSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const BACKUPS_DIR = join(HERE, '..', '..', 'repos', 'Second-Brain', 'backups');

export const EVIDENCE_FILES = {
  breakthrough: 'backup-four-evidence-breakthrough-evidence-2026-12-23.md',
  scheduleAudit: 'backup-schedule-run-audit-evidence-2026-12-23.md',
  netdiskPlan: 'backup-netdisk-sync-plan-evidence-2026-12-23.md',
  decryptRegistry: 'backup-decrypt-reverify-registry-evidence-2026-12-23.md',
  missingAlert: 'backup-missing-day-alert-evidence-2026-12-23.md',
};

export function scanPacks(dir = BACKUPS_DIR) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((n) => /^brain-\d{4}-\d{2}-\d{2}\.json\.gpg$/.test(n))
    .sort()
    .map((name) => {
      const p = join(dir, name);
      const bytes = statSync(p).size;
      const sha256 = createHash('sha256').update(readFileSync(p)).digest('hex');
      return { name, date: name.slice(6, 16), bytes, sha256 };
    });
}

export function missingDays(packs) {
  if (packs.length < 2) return [];
  const have = new Set(packs.map((p) => p.date));
  const out = [];
  const d = new Date(packs[0].date + 'T00:00:00Z');
  const end = new Date(packs[packs.length - 1].date + 'T00:00:00Z');
  while (d <= end) {
    const s = d.toISOString().slice(0, 10);
    if (!have.has(s)) out.push(s);
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

// 真证据输入：只有真施工回读数才能把证翻satisfied；样机状态一律不翻。
// facts: { scheduleStreak, netdiskLatestVerified, decryptVerifiedPass, alertMounted }
export function buildDesk({ packs, evidencePresent, facts = {} }) {
  const latest = packs[packs.length - 1] || null;
  const missing = missingDays(packs);
  const ptr = (key) => evidencePresent[key] ? `comms-methods/${EVIDENCE_FILES[key]}` : null;
  const proofs = [
    {
      id: 'proof1-github-pack-and-schedule', name: '证一·GitHub包在位+排期实跑',
      status: latest && (facts.scheduleStreak ?? 0) >= 2 ? 'satisfied' : 'unsatisfied',
      detail: latest ? `包${packs.length}个，最新${latest.name} ${latest.bytes}B sha256 ${latest.sha256.slice(0, 8)}…；排期连跑streak=${facts.scheduleStreak ?? 0}（须≥2）` : '无包',
      evidence: [ptr('breakthrough'), ptr('scheduleAudit')].filter(Boolean),
      gap: (facts.scheduleStreak ?? 0) >= 2 ? null : '排期挂了没实跑：bot入仓偏离cron窗，疑手动dispatch；须Actions侧核查修复后连续2天排期自动commit',
      acceptance: '连续2天排期时刻自动commit（手动dispatch不算）+包哈希登记',
      ruler: 'commander', retained: 'secret登记属保留域报James',
    },
    {
      id: 'proof2-netdisk-timed-sync', name: '证二·网盘定时同步',
      status: facts.netdiskLatestVerified ? 'satisfied' : 'unsatisfied',
      detail: '网盘已知仅2026-12-17首包518,508B哈希对版；同步dry-run计划upload2/delete0已备，未真写',
      evidence: [ptr('netdiskPlan'), ptr('breakthrough')].filter(Boolean),
      gap: facts.netdiskLatestVerified ? null : 'workflow无网盘同步步，定时同步未挂；真写须指挥官放行+repo secret登记',
      acceptance: '回读网盘最新2份名+字节+sha256与GitHub逐一对版+旧份未删+登记落账',
      ruler: 'commander', retained: 'repo secret与网盘写档扩面须James点头',
    },
    {
      id: 'proof3-decrypt-reverify-registry', name: '证三·解密独立复验登记',
      status: (facts.decryptVerifiedPass ?? 0) >= 1 ? 'satisfied' : 'unsatisfied',
      detail: `登记骨架可跑，verifiedPass=${facts.decryptVerifiedPass ?? 0}，最新包仅pending登记；真解密须持口令面`,
      evidence: [ptr('decryptRegistry'), ptr('breakthrough')].filter(Boolean),
      gap: (facts.decryptVerifiedPass ?? 0) >= 1 ? null : '无独立复验登记行（entries/明文哈希未落账）；本地无口令面做不了真解密',
      acceptance: '登记行含日期/entries>=30/明文哈希/复验人≠生产者/口令面在册，哈希链验真',
      ruler: 'commander', retained: '口令登记属保留域须James点头',
    },
    {
      id: 'proof4-missing-day-alert', name: '证四·缺失日失败报警',
      status: facts.alertMounted ? 'satisfied' : 'unsatisfied',
      detail: `缺失${missing.length}天（${missing.join('/') || '无'}）；报警样机可跑、草案未发送，挂载未挂`,
      evidence: [ptr('missingAlert'), ptr('breakthrough')].filter(Boolean),
      gap: facts.alertMounted ? null : '报警未挂载（workflow失败步/本地cron未定），静默漏包仍无人知',
      acceptance: '挂载后故意缺日演练报警真触发+收件席确认收到+登记落账',
      ruler: 'commander', retained: '挂载涉workflow改动走批准通道',
    },
  ];
  const satisfiedCount = proofs.filter((p) => p.status === 'satisfied').length;
  return {
    desk: 'backup-four-evidence-acceptance-desk', date: '2026-12-23', operator: 'liudi-s5',
    packs: packs.length, latest: latest ? { name: latest.name, bytes: latest.bytes, sha256: latest.sha256 } : null,
    missingDays: missing, proofs, satisfiedCount, total: 4,
    overall: `${satisfiedCount}/4`,
    gaps: proofs.filter((p) => p.gap).map((p) => ({ id: p.id, gap: p.gap, ruler: p.ruler, retained: p.retained })),
    executed: false, workflowModified: false, credentialTouched: false, deployed: false, accepted: false,
  };
}

export function validateDesk(d) {
  const errors = [];
  if (!d || !Array.isArray(d.proofs) || d.proofs.length !== 4) errors.push('proofs!=4');
  else {
    const recount = d.proofs.filter((p) => p.status === 'satisfied').length;
    if (d.satisfiedCount !== recount) errors.push('satisfiedCount-mismatch');
    if (d.overall !== `${recount}/4`) errors.push('overall-mismatch');
    for (const p of d.proofs) {
      if (!p.evidence || p.evidence.length === 0) errors.push(`${p.id}:no-evidence-pointer`);
      if (p.status === 'satisfied' && p.gap) errors.push(`${p.id}:satisfied-with-gap`);
      if (p.status === 'unsatisfied' && !p.gap) errors.push(`${p.id}:unsatisfied-no-gap`);
      if (!p.acceptance) errors.push(`${p.id}:no-acceptance-criterion`);
    }
    if (d.gaps.length !== d.proofs.filter((p) => p.gap).length) errors.push('gaps-count-mismatch');
  }
  for (const k of ['executed', 'workflowModified', 'credentialTouched', 'deployed', 'accepted'])
    if (d[k] !== false) errors.push(`${k}!=false`);
  if (d.operator !== 'liudi-s5') errors.push('operator!=liudi-s5');
  return { valid: errors.length === 0, errors };
}

export function renderPage(d) {
  const rows = d.proofs.map((p) =>
    `| ${p.name} | ${p.status === 'satisfied' ? '✓ satisfied' : '✗ unsatisfied'} | ${p.detail} | ${p.evidence.join('<br>')} | ${p.gap || '—'} | ${p.acceptance} |`).join('\n');
  return `# 备份四证总验收台（一页，2026-12-23）\n\n整包 **${d.overall}**（实算，不冒充）｜包${d.packs}个，最新${d.latest?.name} ${d.latest?.bytes}B｜缺失${d.missingDays.length}天：${d.missingDays.join('/') || '无'}\n\n| 证 | 状态 | 实数 | 证据指针 | 缺口 | 验收标准 |\n|---|---|---|---|---|---|\n${rows}\n\n缺口汇总${d.gaps.length}项，裁定席指挥官；保留域：secret/口令登记、网盘写档扩面报James。样机/计划/草案不算证齐。executed/workflowModified/credentialTouched/deployed/accepted全false，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--execute')) { console.error('refused: acceptance desk is read-only'); process.exit(2); }
  const evidencePresent = Object.fromEntries(Object.entries(EVIDENCE_FILES).map(([k, f]) => [k, existsSync(join(HERE, f))]));
  const desk = buildDesk({ packs: scanPacks(), evidencePresent });
  const v = validateDesk(desk);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-four-evidence-acceptance-desk-status-2026-12-23.json'), JSON.stringify({ ...desk, validation: v }, null, 2));
    writeFileSync(join(HERE, 'backup-four-evidence-acceptance-desk-page-2026-12-23.md'), renderPage(desk));
  }
  console.log(JSON.stringify({ overall: desk.overall, packs: desk.packs, latest: desk.latest?.name, missingDays: desk.missingDays, gaps: desk.gaps.length, validation: v }, null, 2));
}
