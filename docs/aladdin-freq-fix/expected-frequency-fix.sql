-- Aladdin expected_frequency_hours registration fix (2026-12-24)
-- Root cause: monthly sources registered as daily/weekly in D1 aladdin_sources,
-- so freshness checks flagged normal monthly lag as overdue (8-leg root-cause audit).
-- Registry v6 frequency for these sources is already monthly; only D1 hours were wrong.
-- Idempotent: each UPDATE is guarded on the old wrong value; re-running is a no-op.
-- Apply against aladdin-db only. Not applied by this commit (no deploy / no ignition).

UPDATE aladdin_sources SET expected_frequency_hours = 720 WHERE id = 'stats'    AND expected_frequency_hours = 24;
UPDATE aladdin_sources SET expected_frequency_hours = 720 WHERE id = 'ndrc'     AND expected_frequency_hours = 24;
UPDATE aladdin_sources SET expected_frequency_hours = 720 WHERE id = 'pboc'     AND expected_frequency_hours = 168;
UPDATE aladdin_sources SET expected_frequency_hours = 720 WHERE id = 'safe'     AND expected_frequency_hours = 168;
UPDATE aladdin_sources SET expected_frequency_hours = 720 WHERE id = 'eurostat' AND expected_frequency_hours IS NULL;

-- Read-back (expect 5 rows, all 720):
-- SELECT id, expected_frequency_hours FROM aladdin_sources
--  WHERE id IN ('stats','ndrc','pboc','safe','eurostat') ORDER BY id;
