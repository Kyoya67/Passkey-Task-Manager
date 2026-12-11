export default function TodoCard({
  todo,
  goalName,
  draggedTodo,
  onDragStart,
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
      onDragStart={() => onDragStart(todo)}
      onDragOver={(event) => event.preventDefault()}
      onDrop={() => onDrop(todo, draggedTodo)}
    >
      <strong>{todo.title}</strong>
      <small>{goalName || '目標なし'}</small>
      <div className="todo-actions">
        <button type="button" className="button secondary" onClick={() => onEdit(todo)}>
          編集
        </button>
        <button type="button" className="button secondary" onClick={() => onDelete(todo)}>
          削除
        </button>
        {todo.status !== 'completed' && (
          <button type="button" className="button secondary" onClick={() => onStatusChange(todo)}>
            状態変更
          </button>
        )}
        {todo.completedOn && (
          <button type="button" className="button secondary" onClick={() => onCompletionEdit(todo)}>
            記録を編集
          </button>
        )}
      </div>
    </article>
  );
}
