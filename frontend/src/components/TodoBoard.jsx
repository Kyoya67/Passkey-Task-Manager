import { todoStatuses } from './todoStatuses';
import { useState } from 'react';
import TodoCard from './TodoCard';

export default function TodoBoard({
  todos,
  goals,
  draggedTodo,
  onRecordCompleted,
  onDragChange,
  onReorder,
  onEdit,
  onDelete,
  onStatusChange,
  onCompletionEdit,
  message,
}) {
  const [query, setQuery] = useState(''),
    [filter, setFilter] = useState('');
  function dropTodo(event, status, target) {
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
    <section className="panel list-panel">
      <div className="list-header">
        <div>
          <p className="eyebrow">TASK BOARD</p>
          <h2>タスクボード</h2>
        </div>
      </div>
      <form
        className="task-search"
        onSubmit={(e) => {
          e.preventDefault();
          setFilter(query.trim());
        }}
      >
        <label htmlFor="task-query">タイトルで検索</label>
        <input
          id="task-query"
          placeholder="例：買い物"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button className="button secondary">検索</button>
      </form>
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
              key={status}
              onDragOver={(event) => {
                if (draggedTodo && (!draggedTodo.completedOn || draggedTodo.status === status))
                  event.preventDefault();
              }}
              onDrop={(event) => dropTodo(event, status)}
            >
              <div className="column-heading">
                <strong>
                  {label} <small>{items.length}</small>
                </strong>
                {status === 'completed' && (
                  <button className="button primary" onClick={onRecordCompleted}>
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
                    onDelete={onDelete}
                    onStatusChange={onStatusChange}
                    onCompletionEdit={onCompletionEdit}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>
      <p id="message" role="status">
        {message}
      </p>
    </section>
  );
}
