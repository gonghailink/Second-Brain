'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { checkMembershipOnboarding, validateOnboardingPolicy,
  applicableSteps } = require('../scripts/membership_onboarding_check.js');

const base = { userId: 'u1', tier: 'free' };

test('free tier gets base steps only, basic use never blocked', () => {
  const r = checkMembershipOnboarding(base);
  assert.equal(r.ok, true);
  assert.deepEqual(r.applicableSteps,
    ['profile_setup', 'security_setup', 'choose_charts']);
  assert.equal(r.basicUseBlocked, false);
  assert.equal(r.price, null);
  assert.equal(r.sellable, 0);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
});

test('paid tiers add their steps, advanced adds deep data', () => {
  assert.ok(applicableSteps('entry', false)
    .includes('connect_source'));
  assert.ok(!applicableSteps('entry', false)
    .includes('deep_data_intro'));
  assert.ok(applicableSteps('advanced', false)
    .includes('deep_data_intro'));
});

test('admin superset walks advanced steps', () => {
  const r = checkMembershipOnboarding(
    { ...base, isAdmin: true });
  assert.ok(r.applicableSteps.includes('deep_data_intro'));
});

test('policy rejects forcing, hiding skip, marketing, overcollect', () => {
  for (const p of [{ forceCompletion: true },
      { blockBasicUseUntilDone: true },
      { hideSkipEntry: true },
      { marketingStepRequired: true },
      { collectBeyondNeed: true },
      { includeMatrixSocial: true }]) {
    assert.equal(validateOnboardingPolicy(p).ok, false);
  }
});

test('reminder bounds are draft-configurable', () => {
  assert.equal(validateOnboardingPolicy(
    { maxReminders: 6 }).ok, false);
  assert.equal(validateOnboardingPolicy(
    { reminderIntervalDays: 0 }).ok, false);
  const ok = validateOnboardingPolicy(
    { maxReminders: 5, reminderIntervalDays: 30 });
  assert.equal(ok.ok, true);
  assert.equal(ok.maxReminders, 5);
});

test('progress is derived, declared mismatch stops', () => {
  const r = checkMembershipOnboarding({ ...base,
    completedSteps: ['profile_setup'],
    skippedSteps: ['security_setup'] });
  assert.equal(r.progressPct, 66);
  assert.deepEqual(r.remainingSteps, ['choose_charts']);
  assert.equal(r.nextStep, 'choose_charts');
  const bad = checkMembershipOnboarding({ ...base,
    completedSteps: ['profile_setup'],
    declaredProgressPct: 100 });
  assert.equal(bad.ok, false);
  assert.equal(bad.derivedProgressPct, 33);
});

test('all completed or skipped is done', () => {
  const r = checkMembershipOnboarding({ ...base,
    completedSteps: ['profile_setup', 'choose_charts'],
    skippedSteps: ['security_setup'] });
  assert.equal(r.decision, 'onboarding_done');
  assert.equal(r.progressPct, 100);
  assert.equal(r.mayRemind, false);
});

test('step not applicable to tier stops', () => {
  const r = checkMembershipOnboarding({ ...base,
    completedSteps: ['connect_source'] });
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'step_not_applicable_to_tier');
});

test('unknown, duplicate, or both-state steps stop', () => {
  assert.equal(checkMembershipOnboarding({ ...base,
    completedSteps: ['nope'] }).ok, false);
  assert.equal(checkMembershipOnboarding({ ...base,
    completedSteps: ['profile_setup', 'profile_setup'] })
    .ok, false);
  assert.equal(checkMembershipOnboarding({ ...base,
    completedSteps: ['profile_setup'],
    skippedSteps: ['profile_setup'] }).ok, false);
});

test('reminders capped and opt-out honoured', () => {
  assert.equal(checkMembershipOnboarding(
    { ...base, remindersSent: 3 }).mayRemind, false);
  assert.equal(checkMembershipOnboarding(
    { ...base, remindersOptedOut: true }).mayRemind, false);
  assert.equal(checkMembershipOnboarding(base).mayRemind, true);
});

test('venue never market, unknown tier stops', () => {
  assert.equal(checkMembershipOnboarding(
    { ...base, venue: 'market' }).ok, false);
  assert.equal(checkMembershipOnboarding(
    { ...base, tier: 'gold' }).ok, false);
});

test('credential fields rejected without echo', () => {
  const r = checkMembershipOnboarding(
    { ...base, nested: { apiKey: 'x' } });
  assert.equal(r.ok, false);
  assert.equal(r.field, 'apiKey');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
