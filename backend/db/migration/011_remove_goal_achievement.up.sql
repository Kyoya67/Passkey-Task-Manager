-- Goal achievement is no longer a persisted concept. Progress is derived
-- from the states and completion records of the associated todos.
ALTER TABLE goals
    DROP CONSTRAINT IF EXISTS goals_achieved_on_period_check,
    DROP COLUMN IF EXISTS achieved_on;
