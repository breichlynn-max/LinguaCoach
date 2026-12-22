-- quick lil note: demo cleanup helper, run it by hand only when you need a clean learner.
-- development/demo use only. do not run this automatically from the app.
--
-- Purpose:
--   Clear old practice history for ONE selected learner so the demo UI is clean.
--
-- What this deletes for the selected learner:
--   - SRS review logs linked to the learner's review cards
--   - SRS cards owned by the learner
--   - Corrections linked to the learner's practice sessions
--   - Utterances/turns linked to the learner's practice sessions
--   - Practice sessions for the learner
--
-- What this keeps:
--   - Users
--   - Scenario definitions
--   - Auth sessions
--
-- How to use with psql:
--   \set learner_id 'PUT-LEARNER-USER-ID-HERE'
--   \i backend/demo-cleanup.sql
--
-- The learner_id is required so cleanup cannot accidentally target everyone.

BEGIN;

CREATE TEMP TABLE demo_cleanup_sessions ON COMMIT DROP AS
SELECT id
FROM practice_sessions
WHERE user_id = :'learner_id'::uuid;

CREATE TEMP TABLE demo_cleanup_corrections ON COMMIT DROP AS
SELECT id
FROM corrections
WHERE practice_session_id IN (SELECT id FROM demo_cleanup_sessions);

CREATE TEMP TABLE demo_cleanup_srs_cards ON COMMIT DROP AS
SELECT id
FROM srs_cards
WHERE user_id = :'learner_id'::uuid
   OR correction_id IN (SELECT id FROM demo_cleanup_corrections);

SELECT
  (SELECT COUNT(*) FROM demo_cleanup_sessions) AS practice_sessions_to_remove,
  (SELECT COUNT(*) FROM utterances WHERE practice_session_id IN (SELECT id FROM demo_cleanup_sessions)) AS turns_to_remove,
  (SELECT COUNT(*) FROM demo_cleanup_corrections) AS corrections_to_remove,
  (SELECT COUNT(*) FROM demo_cleanup_srs_cards) AS srs_cards_to_remove,
  (SELECT COUNT(*) FROM srs_review_logs WHERE srs_card_id IN (SELECT id FROM demo_cleanup_srs_cards)) AS srs_review_logs_to_remove;

DELETE FROM srs_review_logs
WHERE srs_card_id IN (SELECT id FROM demo_cleanup_srs_cards);

DELETE FROM srs_cards
WHERE id IN (SELECT id FROM demo_cleanup_srs_cards);

DELETE FROM corrections
WHERE id IN (SELECT id FROM demo_cleanup_corrections);

DELETE FROM utterances
WHERE practice_session_id IN (SELECT id FROM demo_cleanup_sessions);

DELETE FROM practice_sessions
WHERE id IN (SELECT id FROM demo_cleanup_sessions);

COMMIT;
