export default function TodoCard({ todo, goalName, goalColor, onDragChange, onDrop, onEdit }) {
  return (
    <article
      className="todo"
      data-status={todo.status}
      style={goalStyle(goalColor)}
      draggable
      onDragStart={(event) => {
        event.dataTransfer.setData('text/plain', String(todo.id));
        event.dataTransfer.effectAllowed = 'move';
        onDragChange(todo);
      }}
      onDragEnd={() => onDragChange(null)}
      onDrop={onDrop}
    >
      <button className="todo-open" type="button" onClick={() => onEdit(todo)}>
        <small className="task-tag" title={goalName || '目標なし'}>
          {goalName || '目標なし'}
        </small>
        <strong>{todo.title}</strong>
      </button>
      <span className="drag-grip" aria-hidden="true" />
    </article>
  );
}
import { goalStyle } from '../goalColors';
