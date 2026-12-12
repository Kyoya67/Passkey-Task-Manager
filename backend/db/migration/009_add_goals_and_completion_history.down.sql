DROP INDEX idx_todos_user_completed_on;
DROP INDEX idx_todos_goal_user;

ALTER TABLE todos
    DROP CONSTRAINT todos_completed_on_requires_completed_status,
    DROP CONSTRAINT todos_goal_owner_fk,
    DROP COLUMN completed_on,
    DROP COLUMN goal_id;

DROP INDEX idx_goals_user_start_due;
DROP TABLE goals;
