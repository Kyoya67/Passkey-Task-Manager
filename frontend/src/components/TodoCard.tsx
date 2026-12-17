import { goalStyle } from '../goalColors';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
export default function TodoCard({ todo, goalName, goalColor, onDrop, onEdit }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: todo.id,
  });
  return (
    <article
      className="todo"
      data-status={todo.status}
      ref={setNodeRef}
      {...listeners}
      style={{
        ...goalStyle(goalColor),
        transform: CSS.Translate.toString(transform),
        transition,
        opacity: isDragging ? 0 : undefined,
        touchAction: 'none',
      }}
      onDrop={onDrop}
    >
      <CardContent {...{ todo, goalName, onEdit, attributes }} />
    </article>
  );
}

export function DragPreview({ todo, goal }) {
  return (
    <article className="todo" style={goalStyle(goal?.color)} aria-hidden="true">
      <CardContent todo={todo} goalName={goal?.name} />
    </article>
  );
}

function CardContent({ todo, goalName, onEdit = undefined, attributes = {} }) {
  return (
    <>
      <button
        className="todo-open"
        type="button"
        tabIndex={onEdit ? undefined : -1}
        onClick={() => onEdit?.(todo)}
      >
        <small className="task-tag" title={goalName || '目標なし'}>
          {goalName || '目標なし'}
        </small>
        <strong>{todo.title}</strong>
      </button>
      <span {...attributes} className="drag-grip" aria-label={todo.title + 'を移動'} />
    </>
  );
}
