DROP INDEX idx_todos_owner_status_position;

ALTER TABLE todos RENAME COLUMN position TO priority;
ALTER TABLE todos ADD COLUMN priority_level TEXT NOT NULL DEFAULT 'medium'
    CHECK (priority_level IN ('high', 'medium', 'low'));

CREATE INDEX idx_todos_owner_status_level_priority
    ON todos (user_id, status, priority_level, priority, id);
