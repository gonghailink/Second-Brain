// 接口卡五栏：归件=器官backup｜功能=备份施工批准通道包(S07挂载/S08落仓合并卡清单/预检/回滚,只读本地)｜输入=真调用施工序STEPS+cron挂载草案CRON_DRAFT/MOUNT/ROLLBACK+台账LEDGER_SPEC/READBACK+批准通道预检口径(~/hooks/scripts/approved-channel-precheck.sh)｜输出=批准通道包JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不施工、不挂载、不落仓、不部署、不碰凭证。
// 真缺口：施工序只在S07写「批准通道合并一卡」一句，S08落仓几张卡、两步同场施工合计几张、预检须过什么、卡住/夜里/不在线怎样处置、回滚怎样走，全无成文——真施工时逐个弹卡正是2026-12-15/16事故重演。本包补批准通道层，不复制草案/台账规格（真调用）。
// 诚实口径：包齐≠已预检通过≠已施工；S01/S02未裁前两步恒blocked；批准≠执行；workflow/secret改动(S09/RB8)保留域不在本包卡内。
import { existsSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STEPS } from './backup-four-evidence-construction-order-2026-12-23-core.mjs';
import { CRON_DRAFT, MOUNT_STEPS_DRAFT, ROLLBACK_STEPS } from './backup-local-cron-mount-draft-2026-12-23-core.mjs';
import { LEDGER_SPEC, READBACK_CHECKLIST } from './backup-ledger-repo-landing-2026-12-23-core.mjs';
import { scanPacks } from './backup-four-evidence-acceptance-desk-2026-12-23-core.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));

// 批准通道口径（承 approved-channel-precheck.sh 原文规则，不改口径）:
// 写步合并进一次execute=1卡; 合并不了每步1卡; 下载/装机合并一个脚本=1卡未合并按步数;
// 预计>1卡开工前一次说清等点头; 不在线需卡步挂pending-james其余先干不连环重试; 夜里不弹新卡。
export const CHANNEL_RULES = {
  mergedWriteCards: 1, unmergeablePerStep: 1, mergedDownloadCards: 1,
  overOneCard: '开工前一次向掌舵人说清几张/每张干什么/为何合并不了,等点头再动',
  offline: '需卡步挂pending-james清单,其余先干,不连环重试',
  night: '夜里不弹新卡,卡住换线攒晨包',
  localFirst: '本地验证(dry-run/测试/演练)全部跑完才许开写卡',
  readFree: '读走持久只读授权不计卡',
};

// 两步写步清单（提案口径，指挥官可改）：card=是否触发授权卡面；mergeGroup同组可合并一张。
export const WRITE_PLANS = {
  S07: {
    stepId: 'S07', title: '挂载本地cron报警', deps: ['S01'], ruler: 'commander', retained: false,
    surface: `本地cron job ${CRON_DRAFT.jobName}(${CRON_DRAFT.expr} ${CRON_DRAFT.timezone})`,
    writes: [
      { id: 'S07-W1', do: `创建cron job ${CRON_DRAFT.jobName} 表达式${CRON_DRAFT.expr} 时区${CRON_DRAFT.timezone}`, card: true, mergeGroup: 's07-cron-create' },
      { id: 'S07-W2', do: `初始化去重状态文件 ${CRON_DRAFT.stateFile}(空状态)`, card: true, mergeGroup: 's07-cron-create' },
      { id: 'S07-W3', do: '演练四景+去重六景(合成注入,sent恒false)', card: false, mergeGroup: null },
      { id: 'S07-W4', do: '回读job表达式/时区/下次运行与草案逐字对版', card: false, mergeGroup: null },
    ],
    downloads: 0, unmergeable: 0,
    excluded: ['workflow失败步报警(第二层,涉secret归James另单)', '真发报警信(首真运行命中才发,非施工写步)'],
    rollback: ROLLBACK_STEPS,
    readback: ['job名/表达式/时区回读对版', '演练四景+去重六景全过', '首真运行扫描与样机对版', 'ok不发信'],
  },
  S08: {
    stepId: 'S08', title: '台账LEDGER.jsonl落仓', deps: ['S02'], ruler: 'commander', retained: false,
    surface: `仓内 ${LEDGER_SPEC.path}(append-only,${LEDGER_SPEC.format})`,
    writes: [
      { id: 'S08-W1', do: '本地生成LEDGER.jsonl全量行(29包landed+3缺失日+header,哈希链)', card: false, mergeGroup: null },
      { id: 'S08-W2', do: '本地校验:行数/三同(名+字节+sha)/哈希链/禁字段全过', card: false, mergeGroup: null },
      { id: 'S08-W3', do: `落仓commit+push ${LEDGER_SPEC.path} 一次(合并一卡)`, card: true, mergeGroup: 's08-ledger-push' },
      { id: 'S08-W4', do: '远端回读文件行数与哈希链复算对版', card: false, mergeGroup: null },
    ],
    downloads: 0, unmergeable: 0,
    excluded: ['workflow加append步+repo secret(RB8保留域归James,归S09另单,不在本卡)', '历史行改写/删除(append-only恒禁,纠错走correction事件)'],
    rollback: [
      '落仓前:本地生成物直接弃置,仓面零痕迹',
      '落仓后未被后续包引用:revert该commit并push(再一张卡,开工前说清),台账面回未落仓态',
      '已被后续包append引用:不删不改历史行,append correction事件说明作废段,指挥官裁后续口径',
      '回滚后证一台账项记unsatisfied,不冒充;重新落仓须指挥官再裁',
    ],
    readback: READBACK_CHECKLIST.filter((r) => r.ruler === 'commander').map((r) => `${r.id}:${r.check}`),
  },
};

// 卡数实算（承预检脚本公式）：合并写组数 + 合并不了 + 下载合并
export function countCards(plan) {
  const groups = new Set(plan.writes.filter((w) => w.card && w.mergeGroup).map((w) => w.mergeGroup));
  const ungrouped = plan.writes.filter((w) => w.card && !w.mergeGroup).length;
  const dl = plan.downloads > 0 ? CHANNEL_RULES.mergedDownloadCards : 0;
  return { mergedGroups: [...groups], cards: groups.size + ungrouped + plan.unmergeable + dl, downloads: plan.downloads, unmergeable: plan.unmergeable };
}

// 同场合计：S07+S08不同面(本地cron创建 vs 仓push)不可合并一张，合计2卡>1须开工前说清等点头，或拆两场各1卡（提案）。
export function combinedCards() {
  const s07 = countCards(WRITE_PLANS.S07).cards, s08 = countCards(WRITE_PLANS.S08).cards;
  return { s07, s08, total: s07 + s08, mergeableAcrossSteps: false,
    reason: 'S07本地cron创建面与S08仓push面不同执行面,无单一execute可合并',
    proposal: '拆两场施工各1卡(推荐),或同场开工前一次说清2卡等掌舵人点头' };
}

// 预检判定：输入实况，输出可否开卡。任一硬闸不过=blocked逐名。
export function precheck({ stepId, rulingApproved, localVerified, mergedScriptReady, jamesOnline, isNight, rollbackReady }) {
  const plan = WRITE_PLANS[stepId];
  if (!plan) return { verdict: 'blocked', blockers: [`unknown-step:${stepId}`] };
  const blockers = [];
  if (!rulingApproved) blockers.push(`${plan.deps.join('/')}裁定回执未批准,施工恒blocked`);
  if (!localVerified) blockers.push('本地验证未跑完(dry-run/测试/演练),不许开写卡');
  if (!mergedScriptReady) blockers.push('合并脚本未写死,逐条跑会逐张弹卡');
  if (!rollbackReady) blockers.push('回滚步骤未备,不许施工');
  if (isNight) blockers.push('夜里不弹新卡,攒晨包');
  const cards = countCards(plan).cards;
  if (blockers.length) return { stepId, verdict: 'blocked', cards, blockers };
  if (!jamesOnline) return { stepId, verdict: 'hang-pending-james', cards, blockers: [], note: CHANNEL_RULES.offline };
  return { stepId, verdict: cards <= 1 ? 'ready-one-card-announce-first' : 'ready-over-one-card-need-nod', cards, blockers: [],
    announce: `开工前一句话预告:点${cards}张卡/${plan.title}/合并写步${plan.writes.filter((w) => w.card).map((w) => w.id).join('+')}` };
}

export function buildPackage({ packs }) {
  const steps = ['S07', 'S08'].map((id) => {
    const s = STEPS.find((x) => x.id === id);
    const plan = WRITE_PLANS[id];
    return { ...plan, constructionStep: s.step, phase: s.phase, cardCount: countCards(plan),
      precheckNow: precheck({ stepId: id, rulingApproved: false, localVerified: true, mergedScriptReady: false, jamesOnline: true, isNight: false, rollbackReady: true }),
      status: 'pending-ruling' };
  });
  return {
    package: 'backup-construction-approved-channel', date: '2026-12-23', operator: 'liudi-s5',
    organ: 'backup', packs: packs.length, latest: packs.at(-1)?.name ?? null,
    channelRules: CHANNEL_RULES, steps, combined: combinedCards(),
    precheckScript: '~/hooks/scripts/approved-channel-precheck.sh',
    precheckCommands: [
      'bash ~/hooks/scripts/approved-channel-precheck.sh 备份S07挂载本地cron --writes 2',
      'bash ~/hooks/scripts/approved-channel-precheck.sh 备份S08台账落仓 --writes 1',
    ],
    executed: false, mounted: false, remoteWritten: false, workflowModified: false,
    credentialTouched: false, deployed: false, accepted: false, ruling: null,
  };
}

export function validatePackage(p) {
  const errs = [];
  if (!p || p.operator !== 'liudi-s5') errs.push('operator');
  if (p.executed || p.mounted || p.remoteWritten || p.workflowModified || p.credentialTouched || p.deployed || p.accepted) errs.push('boundary-flag');
  if (p.ruling !== null) errs.push('ruling');
  for (const id of ['S07', 'S08']) {
    const s = p.steps?.find((x) => x.stepId === id);
    if (!s) { errs.push(`missing:${id}`); continue; }
    if (s.retained) errs.push(`retained-drift:${id}`);
    if (s.cardCount.cards !== countCards(WRITE_PLANS[id]).cards) errs.push(`cards-drift:${id}`);
    if (!s.rollback?.length) errs.push(`rollback-missing:${id}`);
    if (!s.excluded?.length) errs.push(`excluded-missing:${id}`);
    if (s.status !== 'pending-ruling') errs.push(`status:${id}`);
    if (s.precheckNow.verdict !== 'blocked') errs.push(`precheck-not-blocked:${id}`);
  }
  if (p.combined?.total !== 2 || p.combined?.mergeableAcrossSteps !== false) errs.push('combined-drift');
  if (!JSON.stringify(p).includes('RB8') && !JSON.stringify(p).includes('保留域')) errs.push('retained-exclusion-missing');
  return errs;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.some((a) => ['--execute', '--mount', '--push', '--construct'].includes(a))) {
    console.error('拒绝: 本包只读本地,不施工不挂载不落仓'); process.exit(2);
  }
  const packs = scanPacks(join(process.env.HOME, 'workspace/repos/Second-Brain/backups'));
  const pkg = buildPackage({ packs });
  const errs = validatePackage(pkg);
  if (errs.length) { console.error('validate fail', errs); process.exit(1); }
  if (args.includes('--write')) {
    writeFileSync(join(HERE, 'backup-construction-approved-channel-status-2026-12-23.json'), JSON.stringify(pkg, null, 2) + '\n');
    console.log('written status json');
  }
  console.log(JSON.stringify({ packs: pkg.packs, latest: pkg.latest, s07Cards: pkg.steps[0].cardCount.cards, s08Cards: pkg.steps[1].cardCount.cards, combined: pkg.combined, precheckNow: pkg.steps.map((s) => s.precheckNow.verdict) }, null, 2));
}
