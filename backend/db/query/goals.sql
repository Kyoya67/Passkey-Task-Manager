-- name: CreateGoal :one
INSERT INTO goals (user_id, name, color, start_date, due_date)
VALUES (sqlc.arg(owner_id)::uuid, sqlc.arg(name), sqlc.arg(color), sqlc.arg(start_date), sqlc.arg(due_date))
RETURNING id, user_id, name, color, start_date, due_date, created_at, updated_at;

-- name: ListGoals :many
SELECT id, user_id, name, color, start_date, due_date, created_at, updated_at
FROM goals
WHERE user_id = sqlc.arg(owner_id)::uuid
ORDER BY start_date, due_date, id;

-- name: GetGoal :one
SELECT id, user_id, name, color, start_date, due_date, created_at, updated_at
FROM goals
WHERE id = sqlc.arg(goal_id) AND user_id = sqlc.arg(owner_id)::uuid;

-- name: UpdateGoal :one
UPDATE goals
SET name = sqlc.arg(name), color = sqlc.arg(color),
    start_date = sqlc.arg(start_date), due_date = sqlc.arg(due_date),
    updated_at = NOW()
WHERE goals.id = sqlc.arg(goal_id) AND goals.user_id = sqlc.arg(owner_id)::uuid
  AND NOT EXISTS (SELECT 1 FROM todos t WHERE t.goal_id = goals.id
      AND COALESCE(t.completed_on, t.planned_on) NOT BETWEEN sqlc.arg(start_date)::date AND sqlc.arg(due_date)::date)
RETURNING id, user_id, name, color, start_date, due_date, created_at, updated_at;

-- name: DeleteGoal :exec
DELETE FROM goals
WHERE id = sqlc.arg(goal_id) AND user_id = sqlc.arg(owner_id)::uuid;

-- name: ListGoalTodos :many
SELECT id, title, created_at, updated_at, user_id, status, position, goal_id, completed_on, planned_on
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

-- name: HasOutOfPeriodCompletedTodos :one
SELECT EXISTS (
    SELECT 1
    FROM todos AS todo
    JOIN goals AS goal
      ON goal.id = todo.goal_id
     AND goal.user_id = todo.user_id
    WHERE todo.user_id = sqlc.arg(owner_id)::uuid
      AND todo.status = 'completed'
      AND todo.completed_on IS NULL
      AND (
          sqlc.arg(completed_on)::date < goal.start_date
          OR sqlc.arg(completed_on)::date > goal.due_date
      )
      AND todo.goal_id IS NOT NULL
);

-- name: RecordCompletedTodosInPeriod :execrows
UPDATE todos AS todo
SET completed_on = sqlc.arg(completed_on)::date,
    updated_at = NOW()
FROM goals AS goal
WHERE todo.user_id = sqlc.arg(owner_id)::uuid
  AND todo.goal_id = goal.id
  AND goal.user_id = todo.user_id
  AND todo.status = 'completed'
  AND todo.completed_on IS NULL
  AND sqlc.arg(completed_on)::date BETWEEN goal.start_date AND goal.due_date;

-- name: UpdateTodoCompletion :one
UPDATE todos AS todo
SET title = sqlc.arg(title), completed_on = sqlc.arg(completed_on), updated_at = NOW()
FROM goals AS goal
WHERE todo.id = sqlc.arg(todo_id)
  AND todo.user_id = sqlc.arg(owner_id)::uuid
  AND todo.goal_id = goal.id
  AND todo.user_id = goal.user_id
  AND todo.completed_on IS NOT NULL
  AND sqlc.arg(completed_on)::date BETWEEN goal.start_date AND goal.due_date
RETURNING todo.id, todo.title, todo.created_at, todo.updated_at, todo.user_id, todo.status, todo.position, todo.goal_id, todo.completed_on, todo.planned_on;

-- name: ListCalendarGoals :many
SELECT id, name, color, start_date, due_date
FROM goals
WHERE user_id = sqlc.arg(owner_id)::uuid
  AND start_date <= sqlc.arg(month_end)::date
  AND due_date >= sqlc.arg(month_start)::date
ORDER BY start_date, due_date, id;

-- name: ListCalendarTodoEvents :many
SELECT todo.id AS todo_id, COALESCE(todo.completed_on, todo.planned_on)::date AS event_date, (todo.planned_on IS NOT NULL)::boolean AS planned, todo.goal_id, todo.title
FROM todos AS todo
WHERE todo.user_id = sqlc.arg(owner_id)::uuid
  AND COALESCE(todo.completed_on, todo.planned_on) BETWEEN sqlc.arg(month_start)::date AND sqlc.arg(month_end)::date
  AND todo.goal_id IS NOT NULL
ORDER BY event_date, todo.goal_id, todo.id;
