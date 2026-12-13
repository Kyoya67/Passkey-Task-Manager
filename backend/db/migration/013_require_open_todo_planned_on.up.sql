UPDATE todos AS todo
SET planned_on = COALESCE(goal.due_date, (todo.created_at AT TIME ZONE 'UTC')::date)
FROM goals AS goal
WHERE todo.goal_id = goal.id
  AND todo.status <> 'completed'
  AND todo.planned_on IS NULL;

UPDATE todos
SET planned_on = (created_at AT TIME ZONE 'UTC')::date
WHERE status <> 'completed'
  AND planned_on IS NULL;

ALTER TABLE todos
    ADD CONSTRAINT todos_open_tasks_require_planned_on
        CHECK (status = 'completed' OR planned_on IS NOT NULL);
