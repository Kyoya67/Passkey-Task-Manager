import {
  DndContext,
  DragOverlay,
  PointerSensor,
  KeyboardSensor,
  pointerWithin,
  closestCenter,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { todoStatuses } from './todoStatuses';
import { useState } from 'react';
import TodoCard, { DragPreview } from './TodoCard';
import DesignIcon from './DesignIcon';

function BoardColumn({ status, children, ...props }) {
  const { setNodeRef } = useDroppable({ id: status });
  return (
    <section ref={setNodeRef} data-status={status} {...props}>
      {children}
    </section>
  );
}

function boardCollision(args) {
  if (!args.pointerCoordinates) return closestCenter(args);
  const hits = pointerWithin(args);
  const cards = hits.filter((hit) => hit.data.droppableContainer.data.current?.sortable);
  return cards.length ? cards : hits;
}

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
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  function finishSort({ active, over }) {
    onDragChange(null);
    if (!over || over.id === active.id) return;
    const moving = todos.find((t) => t.id === active.id);
    if (!moving) return;
    const target = todos.find((t) => t.id === over.id);
    const status = target?.status ?? over.id;
    if (moving.status !== status) {
      onStatusChange(moving, status);
    } else if (target) {
      const items = todos.filter((t) => t.status === status && !t.completedOn);
      const from = items.findIndex((t) => t.id === active.id);
      const to = items.findIndex((t) => t.id === over.id);
      onReorder(moving, items[to + (from < to ? 1 : 0)]?.id);
    }
  }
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
      <DndContext
        sensors={sensors}
        collisionDetection={boardCollision}
        onDragStart={({ active }) => onDragChange(todos.find((t) => t.id === active.id))}
        onDragEnd={finishSort}
        onDragCancel={() => onDragChange(null)}
      >
        <div className="kanban-board">
          {todoStatuses.map(([status, label]) => {
            const items = todos.filter(
              (t) => t.status === status && !t.completedOn && t.title.includes(filter)
            );
            return (
              <BoardColumn
                status={status}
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
                <SortableContext
                  items={items.map((t) => t.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="column-cards">
                    {items.map((todo) => (
                      <TodoCard
                        key={todo.id}
                        todo={todo}
                        goalColor={goals.find((g) => g.id === todo.goalId)?.color}
                        goalName={goals.find((goal) => goal.id === todo.goalId)?.name}
                        onDrop={(event) => dropTodo(event, status, todo)}
                        onEdit={onEdit}
                      />
                    ))}
                  </div>
                </SortableContext>
              </BoardColumn>
            );
          })}
        </div>
        <DragOverlay
          dropAnimation={
            window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
              ? null
              : { duration: 160, easing: 'ease-out' }
          }
        >
          {draggedTodo && (
            <DragPreview todo={draggedTodo} goal={goals.find((g) => g.id === draggedTodo.goalId)} />
          )}
        </DragOverlay>
      </DndContext>
    </section>
  );
}
