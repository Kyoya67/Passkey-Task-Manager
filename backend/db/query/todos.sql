-- name: CreateTodo :one
INSERT INTO todos (
    title, user_id, status, position, goal_id, planned_on
) SELECT
    sqlc.arg(title), sqlc.arg(owner_id)::uuid, sqlc.arg(status),
    (SELECT COALESCE(MAX(position), 0) + 1 FROM todos
     WHERE user_id = sqlc.arg(owner_id)::uuid AND status = sqlc.arg(status)),
    NULLIF(sqlc.arg(goal_id)::bigint, 0), sqlc.narg(planned_on)::date
FROM (VALUES (1)) AS seed(n)
LEFT JOIN goals g ON g.id = sqlc.arg(goal_id)::bigint AND g.user_id = sqlc.arg(owner_id)::uuid
WHERE (sqlc.narg(planned_on)::date IS NULL OR (sqlc.arg(status)::text <> 'completed' AND sqlc.narg(planned_on)::date BETWEEN g.start_date AND g.due_date))
RETURNING id, title, created_at, updated_at, user_id, status, position, goal_id, completed_on, planned_on;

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
    completed_on, planned_on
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
    completed_on = CASE WHEN sqlc.arg(status)::text = 'in_progress' THEN NULL ELSE target.completed_on END,
    planned_on = CASE WHEN sqlc.arg(status)::text = 'completed' THEN NULL ELSE sqlc.narg(planned_on)::date END,
    updated_at = NOW()
WHERE target.id = sqlc.arg(todo_id) AND target.user_id = sqlc.arg(owner_id)::uuid
AND (sqlc.narg(planned_on)::date IS NULL OR EXISTS (SELECT 1 FROM goals g WHERE g.id = target.goal_id AND g.user_id = target.user_id AND sqlc.narg(planned_on)::date BETWEEN g.start_date AND g.due_date))
RETURNING target.id, target.title, target.created_at, target.updated_at, target.user_id, target.status, target.position, target.goal_id, target.completed_on, target.planned_on;

-- name: DeleteTodo :one
DELETE FROM todos
WHERE id = sqlc.arg(todo_id) AND user_id = sqlc.arg(owner_id)::uuid
RETURNING id;
