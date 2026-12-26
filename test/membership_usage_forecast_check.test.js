'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateForecastPolicy, checkUsageForecast } =
  require('../scripts/membership_usage_forecast_check.js');

test('steady use projects exhaustion before cycle end', () => {
  const r = checkUsageForecast({ tier: 'entry',
    kind: 'data_calls', quota: 1000, used: 500,
    elapsedDays: 10, cycleDays: 30 });
  assert.equal(r.ok, true);
  assert.equal(r.remaining, 500);
  assert.equal(r.avgDailyUse, 50);
  assert.equal(r.projectedCycleUse, 1500);
  assert.equal(r.projectedOverage, 500);
  assert.equal(r.willExhaustBeforeCycleEnd, true);
  assert.equal(r.exhaustionDay, 20);
  assert.equal(r.daysUntilExhaustion, 10);
  assert.equal(r.level, 'watch');
  assert.equal(r.warnRequired, false);
  assert.equal(r.autoCharge, false);
  assert.equal(r.autoUpgrade, false);
  assert.equal(r.price, null);
  assert.equal(r.sellable, 0);
});
test('exhaustion inside warn lead requires essential warn', () => {
  const r = checkUsageForecast({ tier: 'free',
    kind: 'exports', quota: 100, used: 90,
    elapsedDays: 9, cycleDays: 30 });
  assert.equal(r.exhaustionDay, 10);
  assert.equal(r.daysUntilExhaustion, 1);
  assert.equal(r.level, 'warn');
  assert.equal(r.warnEssential, true);
  assert.equal(r.suggestedAction,
    'consider_addon_or_upgrade_in_shop');
  assert.equal(r.upgradeVenue, 'shop');
});
test('light use forecasts ok with no action', () => {
  const r = checkUsageForecast({ tier: 'medium',
    kind: 'compute_units', quota: 1000, used: 100,
    elapsedDays: 10, cycleDays: 30 });
  assert.equal(r.projectedCycleUse, 300);
  assert.equal(r.projectedOverage, 0);
  assert.equal(r.level, 'ok');
  assert.equal(r.suggestedAction, 'none');
});
test('zero use never exhausts', () => {
  const r = checkUsageForecast({ tier: 'entry',
    kind: 'deep_queries', quota: 100, used: 0,
    elapsedDays: 5, cycleDays: 30 });
  assert.equal(r.projectedCycleUse, 0);
  assert.equal(r.exhaustionDay, null);
  assert.equal(r.level, 'ok');
});
test('insufficient sample does not hard-compute', () => {
  const r = checkUsageForecast({ tier: 'entry',
    kind: 'data_calls', quota: 100, used: 90,
    elapsedDays: 1, cycleDays: 30 });
  assert.equal(r.decision, 'insufficient_sample');
  assert.equal(r.forecastAvailable, false);
  assert.equal(r.forecast, null);
  assert.equal(r.warnRequired, false);
});
test('already exhausted warns essential, no auto charge', () => {
  const r = checkUsageForecast({ tier: 'free',
    kind: 'exports', quota: 100, used: 100,
    elapsedDays: 2, cycleDays: 30 });
  assert.equal(r.decision, 'already_exhausted');
  assert.equal(r.level, 'exhausted');
  assert.equal(r.warnEssential, true);
  assert.equal(r.charge, 0);
});
test('host sample and warn lead configurable in bounds', () => {
  const r = checkUsageForecast({ tier: 'advanced',
    kind: 'data_calls', quota: 100, used: 50,
    elapsedDays: 1, cycleDays: 10,
    policy: { minSampleDays: 1, warnLeadDays: 14 } });
  assert.equal(r.forecastAvailable, true);
  assert.equal(r.level, 'warn');
  assert.equal(r.minSampleIsDraft, false);
});
test('declared mismatch stops with derived value', () => {
  const r = checkUsageForecast({ tier: 'entry',
    kind: 'data_calls', quota: 1000, used: 500,
    elapsedDays: 10, cycleDays: 30,
    declaredProjectedCycleUse: 1000 });
  assert.equal(r.ok, false);
  assert.equal(r.derived, 1500);
});
test('used beyond quota is overage, not forecast', () => {
  const r = checkUsageForecast({ tier: 'entry',
    kind: 'data_calls', quota: 100, used: 101,
    elapsedDays: 5, cycleDays: 30 });
  assert.equal(r.ok, false);
  assert.match(r.reason, /overage/);
});
test('policy dark patterns rejected', () => {
  for (const p of [{ autoChargeOnForecast: true },
      { autoUpgradeOnForecast: true },
      { autoBuyAddonOnForecast: true },
      { scareCopy: true }, { presentAsGuarantee: true },
      { freeTierExcluded: true }, { sellForecastData: true },
      { minSampleDays: 0 }, { warnLeadDays: 15 }]) {
    assert.equal(validateForecastPolicy(p).ok, false);
  }
});
test('unknown tier/kind and bad amounts stop', () => {
  assert.equal(checkUsageForecast({ tier: 'vip',
    kind: 'data_calls', quota: 1, used: 0,
    elapsedDays: 1, cycleDays: 30 }).ok, false);
  assert.equal(checkUsageForecast({ tier: 'free',
    kind: 'storage', quota: 1, used: 0,
    elapsedDays: 1, cycleDays: 30 }).ok, false);
  assert.equal(checkUsageForecast({ tier: 'free',
    kind: 'exports', quota: 0, used: 0,
    elapsedDays: 1, cycleDays: 30 }).ok, false);
  assert.equal(checkUsageForecast({ tier: 'free',
    kind: 'exports', quota: 10, used: 1,
    elapsedDays: 31, cycleDays: 30 }).ok, false);
});
test('admin superset same road, matrix stays reserved', () => {
  const r = checkUsageForecast({ isAdmin: true,
    kind: 'data_calls', quota: 100, used: 10,
    elapsedDays: 10, cycleDays: 30 });
  assert.equal(r.ok, true);
  assert.equal(r.tier, 'admin');
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
  assert.equal(r.guaranteed, false);
});
test('credential fields rejected without echo', () => {
  const r = checkUsageForecast({ tier: 'entry',
    kind: 'data_calls', quota: 100, used: 0,
    elapsedDays: 5, cycleDays: 30,
    nested: { apiKey: 'should-not-echo' } });
  assert.equal(r.ok, false);
  assert.equal(r.field, 'apiKey');
  assert.equal(JSON.stringify(r).includes('should-not'),
    false);
});
