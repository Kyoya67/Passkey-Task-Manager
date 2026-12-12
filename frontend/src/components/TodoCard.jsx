export default function TodoCard({
  todo,
  goalName,
  goalColor,
  onDragChange,
  onDrop,
  onEdit,
  onDelete,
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
      <details open>
        <summary
          onClick={(event) => {
            event.preventDefault();
            onEdit(todo);
          }}
        >
          <small
            className="task-tag"
            title={goalName || '目標なし'}
            style={{ background: goalColor || '#c3b5f4' }}
          >
            {goalName || '目標なし'}
          </small>
          <strong>{todo.title}</strong>
        </summary>
      </details>
    </article>
  );
}
