import { todoStatuses } from './todoStatuses';
export default function TodoCard({
  todo,
  goalName,
  goalColor,
  onDragChange,
  onDrop,
  onEdit,
  onDelete,
  onStatusChange,
  onCompletionEdit,
}) {
  return (
    <article
      className="todo"
      key={todo.id}
      draggable
      onDragStart={(event) => {
        event.dataTransfer.setData('text/plain', String(todo.id));
        event.dataTransfer.effectAllowed = 'move';
        onDragChange(todo);
      }}
      onDragEnd={() => onDragChange(null)}
      onDrop={onDrop}
    >
      <details>
        <summary>
          <small className="task-tag" style={{ background: goalColor || '#c3b5f4' }}>
            {goalName || '目標なし'}
          </small>
          <strong>{todo.title}</strong>
        </summary>
        <div className="todo-actions">
          <button type="button" className="button secondary" onClick={() => onEdit(todo)}>
            編集
          </button>
          <button type="button" className="button secondary" onClick={() => onDelete(todo)}>
            削除
          </button>
          {todo.completedOn && (
            <button
              type="button"
              className="button secondary"
              onClick={() => onCompletionEdit(todo)}
            >
              記録を編集
            </button>
          )}
        </div>
      </details>
      <label className="card-status">
        状態
        <select
          aria-label={todo.title + 'の状態'}
          value={todo.status}
          disabled={Boolean(todo.completedOn)}
          onChange={(event) => onStatusChange(todo, event.target.value)}
        >
          {todoStatuses.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        {todo.completedOn && <small>記録済み</small>}
      </label>
    </article>
  );
}
