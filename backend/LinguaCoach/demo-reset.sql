-- quick lil note: local demo reset script, only run this against your dev db.
-- it keeps user accounts, clears old practice data, and leaves only the
-- three starter scenario templates when they already exist.

BEGIN;

-- Remove SRS review history first because each review log belongs to an SRS card.
DELETE FROM srs_review_logs;

-- Remove SRS cards before corrections so no review data points at deleted corrections.
DELETE FROM srs_cards;

-- Remove correction records created during old practice sessions.
DELETE FROM corrections;

-- Remove transcript turns from old practice sessions.
DELETE FROM utterances;

-- Remove old active/completed practice sessions. Users are intentionally kept.
DELETE FROM practice_sessions;

-- If old duplicate starter templates exist for the same language and CEFR level,
-- keep the newest row and delete the extras.
WITH ranked_basic_scenarios AS (
    SELECT
        id,
        ROW_NUMBER() OVER (
            PARTITION BY LOWER(TRIM(title)), language, cefr_level
            ORDER BY created_at DESC, id DESC
        ) AS row_number
    FROM scenarios
    WHERE LOWER(TRIM(title)) IN (
        'ordering at a restaurant',
        'hotel check-in',
        'asking for medicine at a pharmacy'
    )
)
DELETE FROM scenarios AS scenario
USING ranked_basic_scenarios AS ranked
WHERE scenario.id = ranked.id
  AND ranked.row_number > 1;

-- Remove old generated/test scenarios so the final demo starts clean.
-- The backend will reseed any missing starter templates automatically when a
-- learner signs up, saves preferences, or loads the scenario list.
DELETE FROM scenarios
WHERE LOWER(TRIM(title)) NOT IN (
    'ordering at a restaurant',
    'hotel check-in',
    'asking for medicine at a pharmacy'
);

COMMIT;
