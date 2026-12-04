DROP INDEX idx_todos_owner_status_level_priority;

WITH ranked AS (
    SELECT id, ROW_NUMBER() OVER (
        PARTITION BY user_id, status
        ORDER BY
            CASE WHEN status = 'completed' THEN updated_at END DESC NULLS LAST,
            CASE WHEN status <> 'completed' THEN CASE priority_level
                WHEN 'high' THEN 1
                WHEN 'medium' THEN 2
                ELSE 3
            END END ASC NULLS LAST,
            CASE WHEN status <> 'completed' THEN priority END ASC NULLS LAST,
            CASE WHEN status = 'completed' THEN id END DESC,
            CASE WHEN status <> 'completed' THEN id END ASC
    ) AS position
    FROM todos
)
UPDATE todos
SET priority = ranked.position
FROM ranked
WHERE todos.id = ranked.id;

ALTER TABLE todos DROP COLUMN priority_level;
ALTER TABLE todos RENAME COLUMN priority TO position;

CREATE INDEX idx_todos_owner_status_position
    ON todos (user_id, status, position, id);
