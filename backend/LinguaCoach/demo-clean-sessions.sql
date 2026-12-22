-- quick lil note: local demo cleanup for active sessions, use it only on your dev db.
-- this keeps users, scenarios, and completed sessions.
-- for each learner + scenario, it keeps only the latest incomplete session.

BEGIN;

-- Find older duplicate in-progress sessions. The newest incomplete session for
-- each learner + scenario is kept so the learner can continue it.
CREATE TEMP TABLE demo_duplicate_incomplete_sessions ON COMMIT DROP AS
SELECT id
FROM (
    SELECT
        id,
        ROW_NUMBER() OVER (
            PARTITION BY user_id, scenario_id
            ORDER BY started_at DESC, id DESC
        ) AS row_number
    FROM practice_sessions
    WHERE is_completed = FALSE
) ranked_sessions
WHERE row_number > 1;

-- Corrections belong to practice sessions. Save their IDs so related SRS cards
-- can be removed before the corrections are deleted.
CREATE TEMP TABLE demo_duplicate_session_corrections ON COMMIT DROP AS
SELECT id
FROM corrections
WHERE practice_session_id IN (
    SELECT id FROM demo_duplicate_incomplete_sessions
);

-- SRS cards only point to corrections, not directly to sessions. Delete only
-- cards linked to corrections from duplicate sessions.
CREATE TEMP TABLE demo_duplicate_session_srs_cards ON COMMIT DROP AS
SELECT id
FROM srs_cards
WHERE correction_id IN (
    SELECT id FROM demo_duplicate_session_corrections
);

-- Remove SRS review logs before deleting their cards.
DELETE FROM srs_review_logs
WHERE srs_card_id IN (
    SELECT id FROM demo_duplicate_session_srs_cards
);

-- Remove only the SRS cards linked to deleted duplicate-session corrections.
DELETE FROM srs_cards
WHERE id IN (
    SELECT id FROM demo_duplicate_session_srs_cards
);

-- Remove corrections for older duplicate incomplete sessions.
DELETE FROM corrections
WHERE practice_session_id IN (
    SELECT id FROM demo_duplicate_incomplete_sessions
);

-- Remove transcript turns for older duplicate incomplete sessions.
DELETE FROM utterances
WHERE practice_session_id IN (
    SELECT id FROM demo_duplicate_incomplete_sessions
);

-- Finally remove the older duplicate incomplete practice sessions.
DELETE FROM practice_sessions
WHERE id IN (
    SELECT id FROM demo_duplicate_incomplete_sessions
);

COMMIT;
