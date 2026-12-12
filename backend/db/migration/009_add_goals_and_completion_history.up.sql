CREATE TABLE goals (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    color TEXT NOT NULL,
    start_date DATE NOT NULL,
    due_date DATE NOT NULL,
    achieved_on DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT goals_start_date_before_due_date
        CHECK (start_date <= due_date),
    CONSTRAINT goals_id_user_id_unique
        UNIQUE (id, user_id)
);

CREATE INDEX idx_goals_user_start_due
    ON goals (user_id, start_date, due_date, id);

ALTER TABLE todos
    ADD COLUMN goal_id BIGINT,
    ADD COLUMN completed_on DATE,
    ADD CONSTRAINT todos_goal_owner_fk
        FOREIGN KEY (goal_id, user_id)
        REFERENCES goals (id, user_id),
    ADD CONSTRAINT todos_completed_on_requires_completed_status
        CHECK (completed_on IS NULL OR status = 'completed');

CREATE INDEX idx_todos_goal_user
    ON todos (goal_id, user_id)
    WHERE goal_id IS NOT NULL;

CREATE INDEX idx_todos_user_completed_on
    ON todos (user_id, completed_on, id)
    WHERE completed_on IS NOT NULL;
