-- name: CreateTodo :one
INSERT INTO todos (
    title, user_id, status, position, goal_id
) VALUES (
    sqlc.arg(title), sqlc.arg(owner_id)::uuid, sqlc.arg(status),
    (SELECT COALESCE(MAX(position), 0) + 1 FROM todos
     WHERE user_id = sqlc.arg(owner_id)::uuid AND status = sqlc.arg(status)),
    NULLIF(sqlc.arg(goal_id)::bigint, 0)
)
RETURNING id, title, created_at, updated_at, user_id, status, position, goal_id, completed_on;

-- name: ListTodos :many
SELECT
    id,
    title,
    created_at,
    updated_at,
    user_id,
    status,
    position,
    goal_id,
    completed_on
FROM todos
WHERE user_id = sqlc.arg(owner_id)::uuid
  AND title ILIKE '%' || sqlc.arg(title)::text || '%'
ORDER BY status, position, id
LIMIT sqlc.arg(page_limit)::int
OFFSET sqlc.arg(page_offset)::int;

-- name: UpdateTodo :one
UPDATE todos AS target
SET
    title = sqlc.arg(title),
    position = CASE WHEN target.status <> COALESCE(NULLIF(sqlc.arg(status)::text, ''), target.status)
        THEN (SELECT COALESCE(MAX(other.position), 0) + 1 FROM todos AS other
              WHERE other.user_id = sqlc.arg(owner_id)::uuid
                AND other.status = COALESCE(NULLIF(sqlc.arg(status)::text, ''), target.status))
        ELSE target.position END,
    status = COALESCE(NULLIF(sqlc.arg(status)::text, ''), target.status),
    updated_at = NOW()
WHERE target.id = sqlc.arg(todo_id) AND target.user_id = sqlc.arg(owner_id)::uuid
RETURNING target.id, target.title, target.created_at, target.updated_at, target.user_id, target.status, target.position, target.goal_id, target.completed_on;

-- name: DeleteTodo :one
DELETE FROM todos
WHERE id = sqlc.arg(todo_id) AND user_id = sqlc.arg(owner_id)::uuid
RETURNING id;
