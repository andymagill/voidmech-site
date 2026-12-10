-- Each index is one more row written per crash report, against D1's free
-- 100,000 a day for the whole site. Nothing in the code reads these two; a
-- triage query by fingerprint or version scans the table, which costs only
-- reads. The install + fingerprint index stays: every report's duplicate
-- check reads it.
DROP INDEX IF EXISTS idx_crash_reports_fingerprint_created_at;
DROP INDEX IF EXISTS idx_crash_reports_version_created_at;
