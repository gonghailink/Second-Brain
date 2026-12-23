// 备份重校准重签再次恢复原频后第二轮巡检衔接/连续两轮趋势不恶化重新降频资格确认计划器（本地计划器，只出计划不改生产）
// 承再次恢复原频后首轮巡检重新降频资格判定下一储备：再次恢复原频不等于第一百零三轮自动有人巡、更不等于趋势一稳就可
// 立刻再降频——反弹已把连续好轮数清零，再次恢复后须重新攒连续两轮趋势不恶化才有重新降频资格，
// 本轮（恢复后第二轮）与上一轮同为趋势不恶化才攒满连续两轮、才有重新降频资格；上一轮趋势已恶化或本轮再恶化则连续好轮数归零，再降频判不过。须第一百零二轮闭环已宣布且独立确认在册、
// 再次恢复原频决定与原间隔/重新降频后间隔/恢复间隔登记齐（恢复间隔不大于原间隔、重新降频后间隔大于原
// 间隔且不超上限倍数默认2倍样机值）、第一百零三轮排期承接并在恢复间隔内真完成、发现清单明示登记、
// 复发指回前轮发现编号且关键复发登记根因与升级、每条发现处置期限内且处置人在名册、处置后
// 独立复核、第一百零四轮已排且落在恢复（或收紧后）间隔内、双人覆盖新鲜、独立确认才许宣布第一百零三轮
// 闭环。趋势再稳判定：复发数/复发率不高于第一百零二轮、复发率不超容忍（默认50%）、根因闭环率
// 达标（默认100%）；趋势再恶化连续好轮数归零、保持原频合法、收紧间隔（小于恢复间隔）合法、
// 再降频判不过。趋势基线未登记判待补不垫数、资格记未证。未齐宣布闭环关键不过、非关键待补；
// 齐了未宣布判待补；迟到判待补查空档，超两轮未巡关键不过；过载/保命非关键延后不丢；
// 凭证/金额形状字段含嵌套拒绝；扩容涉钱停报掌舵人、不定价。
const FORBIDDEN = /(token|secret|password|credential|api[_-]?key|amount|price|cost|money|账号|密码|金额|价格)/i;
function scanForbidden(v, path = '') {
  if (!v || typeof v !== 'object') return null;
  for (const [k, val] of Object.entries(v)) {
    if (FORBIDDEN.test(k)) return path + k;
    const hit = scanForbidden(val, path + k + '.');
    if (hit) return hit;
  }
  return null;
}
const DAY = 86400000;
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

export function planBackupRecalibrationResignSkillSixteenthPatrolRedowngradeConfirmation(input = {}) {
  const bad = scanForbidden(input);
  if (bad) return { verdict: 'fail', reason: 'forbidden-field:' + bad, executes: 0, deletes: 0, transfers: 0, productionReady: false };
  const tier = input.capacityTier || 'normal';
  const now = isNum(input.now) ? input.now : null;
  const items = Array.isArray(input.items) ? input.items : [];
  const roster = Array.isArray(input.roster) ? input.roster : null;
  const results = [];
  let verdict = items.length && now !== null ? 'pass' : 'pending';
  const downgrade = (v) => { if (v === 'fail') verdict = 'fail'; else if (v === 'pending' && verdict === 'pass') verdict = 'pending'; };
  let moneyGate = false, fortySixthPatrolDoneCount = 0, findingsClosedCount = 0, closureConfirmedCount = 0, recurrenceCountTotal = 0, redowngradeEligibleCount = 0;
  const rosterById = new Map();
  if (roster) for (const p of roster) if (p && p.id != null) rosterById.set(p.id, p);

  for (const it of items) {
    const critical = it.critical === true;
    const declared = it.declaredClosure === true;
    const freshDays = isNum(it.assessmentFreshDays) && it.assessmentFreshDays > 0 ? it.assessmentFreshDays : 90;
    const drillDays = isNum(it.drillFreshDays) && it.drillFreshDays > 0 ? it.drillFreshDays : 60;
    const confirmDays = isNum(it.confirmWindowDays) && it.confirmWindowDays > 0 ? it.confirmWindowDays : 7;
    const r = { id: it.id ?? null, critical, skill: it.skill ?? null, declaredClosure: declared,
      deferred: false, freshHolderCount: null, findingCount: null, openFindingCount: null,
      recurrenceCount: 0, recurrenceRate: null, rootCauseClosureRate: null, trendVerdict: null, trendBad: null,
      consecutiveTrendGoodRoundsAfterRestore: null, redowngradeEligible: null, redowngradeVerdict: null,
      criticalRecurrenceCount: 0, fortySixthPatrolDone: false, findingsClosed: false, closureConfirmed: false,
      reasons: [], verdict: 'pass', executes: 0, deletes: 0, transfers: 0 };
    const hard = declared && critical ? 'fail' : 'pending';
    const mark = (v, reason) => { r.reasons.push(reason); if (v === 'fail') r.verdict = 'fail'; else if (r.verdict === 'pass') r.verdict = 'pending'; downgrade(v); };
    if ((tier === 'overload' || tier === 'survival') && !critical) {
      r.deferred = true; mark('pending', 'capacity-defer-noncritical');
      results.push(r); continue;
    }
    if (it.pointsToExpansion === true) moneyGate = true;
    if (now === null) { mark('pending', 'now-unregistered'); results.push(r); continue; }
    if (!roster || roster.length === 0) { mark('pending', 'roster-unregistered-closure-unproven'); results.push(r); continue; }
    if (typeof it.skill !== 'string' || !it.skill) { mark('pending', 'skill-unregistered'); results.push(r); continue; }
    if (it.failedHolderId == null) { mark('pending', 'failed-holder-unregistered'); results.push(r); continue; }

    // 前置：第一百零二轮闭环已宣布且独立确认在册（不跳步）
    if (it.declaredFifteenthClosure !== true) mark(hard, 'hundred-and-second-closure-not-declared-before-hundred-and-third-patrol');
    const fortyFifthClosureAt = isNum(it.fortyFifthClosureConfirmedAt) ? it.fortyFifthClosureConfirmedAt : null;
    if (fortyFifthClosureAt === null) mark(hard, 'hundred-and-second-closure-confirmation-unregistered');
    else if (fortyFifthClosureAt > now) mark(hard, 'hundred-and-second-closure-confirmation-in-future');
    const fortyFifthPatrolAt = isNum(it.fortyFifthPatrolAt) ? it.fortyFifthPatrolAt : null;
    if (fortyFifthPatrolAt === null) mark(hard, 'hundred-and-second-patrol-time-unregistered');
    else if (fortyFifthClosureAt !== null && fortyFifthClosureAt < fortyFifthPatrolAt) mark(hard, 'hundred-and-second-closure-before-hundred-and-second-patrol');
    const priorFindingIds = Array.isArray(it.priorFindingIds) ? it.priorFindingIds.map(String) : null;
    if (priorFindingIds === null) mark('pending', 'prior-finding-ids-unregistered-recurrence-unprovable');

    // 恢复原频登记核查：本件只适用于已再次恢复原频件
    const originalIntervalDays = isNum(it.originalIntervalDays) && it.originalIntervalDays > 0 ? it.originalIntervalDays : 30;
    const redowngradedIntervalDays = isNum(it.redowngradedIntervalDays) ? it.redowngradedIntervalDays : null;
    const restoredIntervalDays = isNum(it.restoredIntervalDays) ? it.restoredIntervalDays : null;
    const maxDowngradeFactor = isNum(it.maxDowngradeFactor) && it.maxDowngradeFactor > 1 ? it.maxDowngradeFactor : 2;
    if (it.restoreDecision !== 'restore') mark(hard, 'restore-decision-not-registered-hundred-and-third-patrol-not-applicable');
    if (redowngradedIntervalDays === null) mark(hard, 'redowngraded-interval-unregistered');
    else if (redowngradedIntervalDays <= originalIntervalDays) mark(hard, 'redowngraded-interval-not-longer-than-original');
    else if (redowngradedIntervalDays > originalIntervalDays * maxDowngradeFactor) mark(hard, 'redowngraded-interval-above-max-factor');
    if (restoredIntervalDays === null) mark(hard, 'restored-interval-unregistered');
    else if (restoredIntervalDays <= 0 || restoredIntervalDays > originalIntervalDays) mark(hard, 'restored-interval-above-original');

    // 巡检责任人、第一百零三轮排期承接与真完成、第一百零四轮已排
    const patrol = (it.patrol && typeof it.patrol === 'object') ? it.patrol : null;
    const intervalDays = patrol && isNum(patrol.intervalDays) && patrol.intervalDays > 0 ? patrol.intervalDays : (restoredIntervalDays ?? originalIntervalDays);
    if (patrol && isNum(patrol.intervalDays) && restoredIntervalDays !== null && patrol.intervalDays !== restoredIntervalDays)
      mark('pending', 'patrol-interval-differs-from-restored-interval');
    let patrolOwnerId = null, fortySixthPatrolAt = null, fortySeventhPatrolAtOuter = null;
    if (!patrol) mark(hard, 'freshness-patrol-unregistered');
    else {
      patrolOwnerId = patrol.ownerId ?? null;
      if (patrolOwnerId === null) mark(hard, 'patrol-owner-unregistered');
      else if (patrolOwnerId === it.failedHolderId) mark(hard, 'patrol-owner-is-failed-holder');
      else if (!rosterById.has(patrolOwnerId)) mark('pending', 'patrol-owner-not-in-roster');
      const scheduledAt = isNum(patrol.fortySixthPatrolScheduledAt) ? patrol.fortySixthPatrolScheduledAt : null;
      if (scheduledAt === null) mark(hard, 'hundred-and-third-patrol-schedule-unregistered');
      else if (fortyFifthPatrolAt !== null && scheduledAt <= fortyFifthPatrolAt) mark(hard, 'hundred-and-third-patrol-scheduled-not-after-fortyFifth');
      else if (fortyFifthPatrolAt !== null && scheduledAt > fortyFifthPatrolAt + intervalDays * DAY)
        mark('pending', 'hundred-and-third-patrol-scheduled-beyond-restored-interval');
      fortySixthPatrolAt = isNum(patrol.fortySixthPatrolAt) ? patrol.fortySixthPatrolAt : null;
      if (fortySixthPatrolAt === null) {
        const overdue2 = fortyFifthPatrolAt !== null && now - fortyFifthPatrolAt > intervalDays * 2 * DAY;
        const overdue1 = fortyFifthPatrolAt !== null && now - fortyFifthPatrolAt > intervalDays * DAY;
        mark(overdue2 && critical ? 'fail' : hard,
          overdue2 ? 'hundred-and-third-patrol-overdue-two-intervals' : overdue1 ? 'hundred-and-third-patrol-overdue-one-interval' : 'hundred-and-third-patrol-time-unregistered');
      } else {
        if (fortySixthPatrolAt > now) mark(hard, 'hundred-and-third-patrol-in-future');
        else if (fortyFifthPatrolAt !== null && fortySixthPatrolAt <= fortyFifthPatrolAt) mark(hard, 'hundred-and-third-patrol-not-after-fortyFifth');
        else if (fortyFifthClosureAt !== null && fortySixthPatrolAt < fortyFifthClosureAt) mark(hard, 'hundred-and-third-patrol-before-hundred-and-second-closure');
        else if (fortyFifthPatrolAt !== null && fortySixthPatrolAt - fortyFifthPatrolAt > intervalDays * DAY)
          mark('pending', 'hundred-and-third-patrol-late-check-gap');
        else if (r.verdict === 'pass') { r.fortySixthPatrolDone = true; fortySixthPatrolDoneCount++; }
      }
      const fortySeventhPatrolAt = isNum(patrol.fortySeventhPatrolAt) ? patrol.fortySeventhPatrolAt : null; fortySeventhPatrolAtOuter = fortySeventhPatrolAt;
      if (fortySeventhPatrolAt === null) mark(hard, 'hundred-and-fourth-patrol-unregistered');
      else if (fortySixthPatrolAt !== null && fortySeventhPatrolAt <= fortySixthPatrolAt) mark(hard, 'hundred-and-fourth-patrol-not-after-hundred-and-third');
      else if (fortySixthPatrolAt !== null && fortySeventhPatrolAt > fortySixthPatrolAt + intervalDays * DAY &&
               !(it.redowngradeDecision === 're-downgrade' && isNum(it.proposedIntervalDays) &&
                 fortySeventhPatrolAt <= fortySixthPatrolAt + it.proposedIntervalDays * DAY))
        mark('pending', 'hundred-and-fourth-patrol-beyond-restored-interval');
      if (fortySixthPatrolAt !== null && now - fortySixthPatrolAt > intervalDays * 2 * DAY)
        mark(critical ? 'fail' : hard, 'patrol-overdue-two-intervals-after-hundred-and-third');
      else if (fortySixthPatrolAt !== null && now - fortySixthPatrolAt > intervalDays * DAY && (fortySeventhPatrolAt === null || fortySeventhPatrolAt < now))
        mark('pending', 'patrol-overdue-one-interval-after-hundred-and-third');
    }

    // 发现清单明示登记 + 复发识别 + 逐条处置/独立复核
    const findings = Array.isArray(it.findings) ? it.findings : null;
    let lastVerifiedAt = null, findingsOk = true;
    if (findings === null) { mark(hard, 'findings-list-unregistered-not-no-findings'); findingsOk = false; }
    else {
      r.findingCount = findings.length;
      let open = 0;
      for (const f of findings) {
        const fid = f && f.id != null ? String(f.id) : 'unknown';
        const fCritical = f && f.severity === 'critical';
        const fHard = fCritical && (declared || critical) ? 'fail' : hard;
        if (!f || typeof f !== 'object') { mark(hard, 'finding-malformed'); findingsOk = false; continue; }
        if (f.severity !== 'critical' && f.severity !== 'noncritical') {
          mark('pending', 'finding-severity-unregistered:' + fid); findingsOk = false; continue;
        }
        if (f.recurrenceOf != null) {
          r.recurrenceCount++; recurrenceCountTotal++; if (fCritical) r.criticalRecurrenceCount++;
          if (priorFindingIds !== null && !priorFindingIds.includes(String(f.recurrenceOf))) {
            mark('pending', 'recurrence-of-unknown-prior-finding:' + fid); findingsOk = false;
          }
          if (typeof f.rootCause !== 'string' || !f.rootCause) {
            mark(fCritical ? fHard : 'pending', 'recurrence-root-cause-unregistered:' + fid); findingsOk = false;
          }
          if (fCritical && f.escalationRegistered !== true) {
            mark(fHard, 'critical-recurrence-escalation-unregistered:' + fid); findingsOk = false;
          }
        }
        const dueAt = isNum(f.dueAt) ? f.dueAt : null;
        if (dueAt === null) { mark('pending', 'finding-due-unregistered:' + fid); findingsOk = false; }
        const disposedAt = isNum(f.disposedAt) ? f.disposedAt : null;
        if (disposedAt === null) {
          open++;
          const overdue = dueAt !== null && now > dueAt;
          mark(overdue && fCritical ? 'fail' : fHard,
            overdue ? 'finding-open-overdue:' + fid : 'finding-not-disposed:' + fid);
          findingsOk = false; continue;
        }
        if (disposedAt > now) { mark(fHard, 'finding-disposed-in-future:' + fid); findingsOk = false; continue; }
        if (fortySixthPatrolAt !== null && disposedAt < fortySixthPatrolAt) {
          mark(fHard, 'finding-disposed-before-hundred-and-third-patrol:' + fid); findingsOk = false;
        }
        if (dueAt !== null && disposedAt > dueAt) mark('pending', 'finding-disposed-late-check-gap:' + fid);
        if (typeof f.disposition !== 'string' || !f.disposition) {
          mark(fHard, 'finding-disposition-unregistered:' + fid); findingsOk = false;
        }
        if (f.disposedBy == null) { mark(fHard, 'finding-disposer-unregistered:' + fid); findingsOk = false; }
        else if (!rosterById.has(f.disposedBy)) { mark('pending', 'finding-disposer-not-in-roster:' + fid); findingsOk = false; }
        const verifiedAt = isNum(f.verifiedAt) ? f.verifiedAt : null;
        if (verifiedAt === null) {
          open++;
          mark(fHard, 'finding-disposed-not-verified:' + fid); findingsOk = false; continue;
        }
        if (verifiedAt < disposedAt) { mark(fHard, 'finding-verified-before-disposed:' + fid); findingsOk = false; }
        if (verifiedAt > now) { mark(fHard, 'finding-verified-in-future:' + fid); findingsOk = false; }
        if (f.verifiedBy == null) { mark(fHard, 'finding-verifier-unregistered:' + fid); findingsOk = false; }
        else if (f.verifiedBy === f.disposedBy) { mark(fHard, 'finding-verifier-is-disposer:' + fid); findingsOk = false; }
        else if (!rosterById.has(f.verifiedBy)) { mark('pending', 'finding-verifier-not-in-roster:' + fid); findingsOk = false; }
        if (lastVerifiedAt === null || verifiedAt > lastVerifiedAt) lastVerifiedAt = verifiedAt;
      }
      r.openFindingCount = open;
      if (findingsOk && open === 0 && r.verdict === 'pass') { r.findingsClosed = true; findingsClosedCount++; }
    }

    // 趋势再稳复核：与第一百零二轮比复发数/复发率，根因闭环率
    {
      const prevRec = isNum(it.fortyFifthRecurrenceCount) ? it.fortyFifthRecurrenceCount : null;
      const prevFindings = isNum(it.fortyFifthFindingCount) ? it.fortyFifthFindingCount : null;
      const priorRecTotal = isNum(it.priorRecurrenceTotal) ? it.priorRecurrenceTotal : null;
      const priorRecClosed = isNum(it.priorRecurrenceRootCauseClosed) ? it.priorRecurrenceRootCauseClosed : null;
      const maxRate = isNum(it.maxRecurrenceRate) && it.maxRecurrenceRate >= 0 ? it.maxRecurrenceRate : 0.5;
      const minClosure = isNum(it.minRootCauseClosureRate) && it.minRootCauseClosureRate >= 0 ? it.minRootCauseClosureRate : 1;
      if (prevRec === null || prevFindings === null || priorRecTotal === null || priorRecClosed === null) {
        mark('pending', 'recurrence-trend-baseline-unregistered'); r.trendVerdict = 'pending';
      } else if (prevFindings <= 0 || priorRecTotal < 0 || priorRecClosed < 0 || priorRecClosed > priorRecTotal) {
        mark('pending', 'recurrence-trend-baseline-invalid'); r.trendVerdict = 'pending';
      } else {
        r.recurrenceRate = r.findingCount ? r.recurrenceCount / r.findingCount : 0;
        const prevRate = prevRec / prevFindings;
        r.rootCauseClosureRate = priorRecTotal === 0 ? 1 : priorRecClosed / priorRecTotal;
        let trendBad = false;
        if (r.recurrenceCount > prevRec) { mark(hard, 'recurrence-count-worsened-vs-fortyFifth'); trendBad = true; }
        if (r.recurrenceRate > prevRate && r.recurrenceCount > 0) { mark(hard, 'recurrence-rate-worsened-vs-fortyFifth'); trendBad = true; }
        if (r.recurrenceRate > maxRate) { mark(hard, 'recurrence-rate-above-tolerance'); trendBad = true; }
        if (r.rootCauseClosureRate < minClosure) { mark(hard, 'root-cause-closure-rate-below-required'); trendBad = true; }
        r.trendBad = trendBad; r.trendVerdict = trendBad ? (hard === 'fail' ? 'fail' : 'pending') : 'pass';
      }
    }

    // 重新降频资格确认：再次恢复后已过一轮，上一轮好轮数只能0或1，本轮再稳才攒满两轮
    {
      const priorGood = isNum(it.priorConsecutiveTrendGoodRoundsAfterRestore) ? it.priorConsecutiveTrendGoodRoundsAfterRestore : null;
      const decision = it.redowngradeDecision ?? null;
      const proposed = isNum(it.proposedIntervalDays) ? it.proposedIntervalDays : null;
      if (priorGood === null || priorGood < 0 || !Number.isInteger(priorGood)) {
        mark('pending', 'prior-consecutive-trend-good-rounds-after-restore-unregistered');
      } else if (priorGood > 1) {
        // 再次恢复后只过了一轮（第一百零二轮），好轮数不可能超过1，登记矛盾不垫数、资格按未证
        mark('pending', 'prior-good-rounds-after-restore-exceeds-rounds-elapsed');
      } else if ((it.fortyFifthTrendVerdict === 'pass' && priorGood !== 1) ||
                 ((it.fortyFifthTrendVerdict === 'fail' || it.fortyFifthTrendVerdict === 'pending') && priorGood !== 0)) {
        mark('pending', 'prior-good-rounds-inconsistent-with-hundred-and-second-trend-verdict');
      } else {
        r.consecutiveTrendGoodRoundsAfterRestore = r.trendVerdict === 'pass' ? priorGood + 1 : (r.trendBad === null ? null : 0);
      }
      if (r.consecutiveTrendGoodRoundsAfterRestore !== null)
        r.redowngradeEligible = r.consecutiveTrendGoodRoundsAfterRestore >= 2;
      if (decision === null) {
        mark('pending', 'redowngrade-decision-awaiting-registration'); r.redowngradeVerdict = 'pending';
      } else if (decision === 'keep-original') {
        r.redowngradeVerdict = r.trendBad === null ? 'keep-original-trend-pending' : 'keep-original-approved-plan';
        if (r.trendBad === null) mark('pending', 'keep-original-eligibility-unproven');
      } else if (decision === 'tighten') {
        if (proposed === null) { mark(hard, 'tightened-interval-unregistered'); r.redowngradeVerdict = hard === 'fail' ? 'fail' : 'pending'; }
        else if (proposed <= 0 || (restoredIntervalDays !== null && proposed >= restoredIntervalDays)) {
          mark(hard, 'tightened-interval-not-shorter-than-restored'); r.redowngradeVerdict = hard === 'fail' ? 'fail' : 'pending';
        } else if (fortySeventhPatrolAtOuter !== null && fortySixthPatrolAt !== null && fortySeventhPatrolAtOuter > fortySixthPatrolAt + proposed * DAY) {
          mark(hard, 'hundred-and-fourth-patrol-beyond-tightened-interval'); r.redowngradeVerdict = hard === 'fail' ? 'fail' : 'pending';
        } else r.redowngradeVerdict = 'tighten-approved-plan';
      } else if (decision === 're-downgrade') {
        if (r.redowngradeEligible !== true) {
          mark(hard, 're-downgrade-before-two-consecutive-good-rounds-after-restore');
          r.redowngradeVerdict = hard === 'fail' ? 'fail' : 'pending';
        } else if (proposed === null) { mark(hard, 'reredowngraded-interval-unregistered'); r.redowngradeVerdict = hard === 'fail' ? 'fail' : 'pending'; }
        else if (proposed <= originalIntervalDays || proposed > originalIntervalDays * maxDowngradeFactor) {
          mark(hard, 'reredowngraded-interval-out-of-range'); r.redowngradeVerdict = hard === 'fail' ? 'fail' : 'pending';
        } else if (fortySeventhPatrolAtOuter !== null && fortySixthPatrolAt !== null && fortySeventhPatrolAtOuter > fortySixthPatrolAt + proposed * DAY) {
          mark(hard, 'hundred-and-fourth-patrol-beyond-reredowngraded-interval'); r.redowngradeVerdict = hard === 'fail' ? 'fail' : 'pending';
        } else { r.redowngradeVerdict = 're-downgrade-approved-plan'; redowngradeEligibleCount++; }
      } else { mark('pending', 'redowngrade-decision-invalid'); r.redowngradeVerdict = 'pending'; }
    }

    // 双人覆盖仍新鲜
    const records = (it.holderRecords && typeof it.holderRecords === 'object') ? it.holderRecords : {};
    let freshCount = 0;
    for (const p of roster) {
      if (!Array.isArray(p.skills) || !p.skills.includes(it.skill)) continue;
      if (p.id === it.failedHolderId) continue;
      const rec = records[p.id] && typeof records[p.id] === 'object' ? records[p.id] : {};
      const assessedAt = isNum(rec.lastAssessedAt) ? rec.lastAssessedAt : null;
      if (assessedAt === null) { mark('pending', 'holder-record-unregistered:' + p.id); continue; }
      if (now - assessedAt > freshDays * DAY) { mark(hard, 'holder-assessment-expired:' + p.id); continue; }
      freshCount++;
      const drillAt = isNum(rec.lastDrillAt) ? rec.lastDrillAt : null;
      if (drillAt === null) mark(hard, 'holder-drill-unregistered:' + p.id);
      else if (now - drillAt > drillDays * DAY) mark(hard, 'holder-drill-expired:' + p.id);
    }
    r.freshHolderCount = freshCount;
    if (freshCount < 2) mark(hard, 'fresh-holders-below-two-not-dual-coverage');

    // 独立确认第一百零三轮闭环
    const closure = (it.closure && typeof it.closure === 'object') ? it.closure : null;
    const confirmedAt = closure && isNum(closure.confirmedAt) ? closure.confirmedAt : null;
    const anchor = lastVerifiedAt !== null ? lastVerifiedAt : fortySixthPatrolAt;
    if (!closure || closure.confirmedBy == null) mark(hard, 'closure-confirmer-unregistered');
    else {
      if (patrolOwnerId !== null && closure.confirmedBy === patrolOwnerId) mark(hard, 'confirmer-is-patrol-owner');
      if (closure.confirmedBy === it.failedHolderId) mark(hard, 'confirmer-is-failed-holder');
      if (!rosterById.has(closure.confirmedBy)) mark('pending', 'confirmer-not-in-roster');
    }
    if (confirmedAt === null) {
      const overdue = anchor !== null && now > anchor + confirmDays * DAY;
      mark(overdue && critical ? 'fail' : hard,
        overdue ? 'closure-confirmation-overdue' : 'closure-confirmation-time-unregistered');
    } else {
      if (anchor !== null && confirmedAt < anchor) mark(hard, 'closure-confirmed-before-findings-verified');
      else if (anchor !== null && confirmedAt > anchor + confirmDays * DAY)
        mark('pending', 'closure-confirmation-late-check-gap');
      else if (r.verdict === 'pass') { r.closureConfirmed = true; closureConfirmedCount++; }
    }

    if (!declared && r.verdict === 'pass') {
      mark('pending', 'hundred-and-third-patrol-findings-closed-awaiting-closure-confirmation');
    }
    results.push(r);
  }

  return { verdict, items: results, fortySixthPatrolDoneCount, findingsClosedCount, closureConfirmedCount,
    recurrenceCountTotal, redowngradeEligibleCount, moneyGate, executes: 0, deletes: 0, transfers: 0, productionReady: false };
}
