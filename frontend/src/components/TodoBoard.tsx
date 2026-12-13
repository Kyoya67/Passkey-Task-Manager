import { todoStatuses } from './todoStatuses';
import { useState } from 'react';
import TodoCard from './TodoCard';
import DesignIcon from './DesignIcon';

export default function TodoBoard({
  todos,
  goals,
  draggedTodo,
  onRecordCompleted,
  onDragChange,
  onReorder,
  onEdit,
  onStatusChange,
}) {
  const [query, setQuery] = useState(''),
    [filter, setFilter] = useState('');
  function dropTodo(event, status, target = null) {
    event.preventDefault();
    event.stopPropagation();
    if (!draggedTodo) return;
    onDragChange(null);
    if (draggedTodo.status !== status) {
      if (!draggedTodo.completedOn) onStatusChange(draggedTodo, status);
    } else if (target && target.id !== draggedTodo.id) {
      onReorder(draggedTodo, target.id);
    }
  }
  return (
    <section className="list-panel">
      <div className="list-header">
        <h2 className="section-title">
          <DesignIcon name="board" />
          タスクボード
        </h2>
        <form
          className="task-search"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            setFilter(query.trim());
          }}
        >
          <DesignIcon name="search" />
          <input
            type="search"
            aria-label="タイトルで検索"
            placeholder="タイトルで検索"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button className="button" type="submit">
            検索
          </button>
        </form>
      </div>
      <div className="kanban-board">
        {todoStatuses.map(([status, label]) => {
          const items = todos.filter(
            (t) => t.status === status && !t.completedOn && t.title.includes(filter)
          );
          return (
            <section
              className={
                'kanban-column' +
                (draggedTodo && !draggedTodo.completedOn && draggedTodo.status !== status
                  ? ' is-drop-target'
                  : '')
              }
              data-status={status}
              key={status}
              onDragOver={(event) => {
                if (draggedTodo && (!draggedTodo.completedOn || draggedTodo.status === status))
                  event.preventDefault();
              }}
              onDrop={(event) => dropTodo(event, status)}
            >
              <div className="column-heading">
                <strong>
                  <span className="column-status-icon" aria-hidden="true" />
                  {label} <small>{items.length}</small>
                </strong>
                {status === 'completed' && (
                  <button
                    className="button secondary record-button"
                    type="button"
                    onClick={onRecordCompleted}
                  >
                    <DesignIcon name="record" />
                    まとめて記録
                  </button>
                )}
              </div>
              <div className="column-cards">
                {items.map((todo) => (
                  <TodoCard
                    key={todo.id}
                    todo={todo}
                    goalColor={goals.find((g) => g.id === todo.goalId)?.color}
                    goalName={goals.find((goal) => goal.id === todo.goalId)?.name}
                    onDragChange={onDragChange}
                    onDrop={(event) => dropTodo(event, status, todo)}
                    onEdit={onEdit}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </section>
  );
}
