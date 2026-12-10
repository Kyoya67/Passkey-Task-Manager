-- name: CreateGoal :one
INSERT INTO goals (user_id, name, color, start_date, due_date)
VALUES (sqlc.arg(owner_id)::uuid, sqlc.arg(name), sqlc.arg(color), sqlc.arg(start_date), sqlc.arg(due_date))
RETURNING id, user_id, name, color, start_date, due_date, achieved_on, created_at, updated_at;

-- name: ListGoals :many
SELECT id, user_id, name, color, start_date, due_date, achieved_on, created_at, updated_at
FROM goals
WHERE user_id = sqlc.arg(owner_id)::uuid
ORDER BY start_date, due_date, id;

-- name: GetGoal :one
SELECT id, user_id, name, color, start_date, due_date, achieved_on, created_at, updated_at
FROM goals
WHERE id = sqlc.arg(goal_id) AND user_id = sqlc.arg(owner_id)::uuid;

-- name: UpdateGoal :one
UPDATE goals
SET name = sqlc.arg(name), color = sqlc.arg(color),
    start_date = sqlc.arg(start_date), due_date = sqlc.arg(due_date),
    updated_at = NOW()
WHERE id = sqlc.arg(goal_id) AND user_id = sqlc.arg(owner_id)::uuid
RETURNING id, user_id, name, color, start_date, due_date, achieved_on, created_at, updated_at;

-- name: UpdateGoalAchievement :one
UPDATE goals
SET achieved_on = sqlc.arg(achieved_on), updated_at = NOW()
WHERE id = sqlc.arg(goal_id) AND user_id = sqlc.arg(owner_id)::uuid
RETURNING id, user_id, name, color, start_date, due_date, achieved_on, created_at, updated_at;

-- name: DeleteGoal :exec
DELETE FROM goals
WHERE id = sqlc.arg(goal_id) AND user_id = sqlc.arg(owner_id)::uuid;

-- name: ListGoalTodos :many
SELECT id, title, created_at, updated_at, user_id, status, position, goal_id, completed_on
FROM todos
WHERE user_id = sqlc.arg(owner_id)::uuid AND goal_id = sqlc.arg(goal_id)
ORDER BY status, position, id;

-- name: RecordCompletedTodos :execrows
UPDATE todos
SET completed_on = sqlc.arg(completed_on)
WHERE user_id = sqlc.arg(owner_id)::uuid
  AND status = 'completed'
  AND completed_on IS NULL
  AND goal_id IS NOT NULL;

-- name: UpdateTodoCompletion :one
UPDATE todos
SET title = sqlc.arg(title), completed_on = sqlc.arg(completed_on), updated_at = NOW()
WHERE id = sqlc.arg(todo_id)
  AND user_id = sqlc.arg(owner_id)::uuid
  AND completed_on IS NOT NULL
RETURNING id, title, created_at, updated_at, user_id, status, position, goal_id, completed_on;
