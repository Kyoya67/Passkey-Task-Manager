import { expect, it, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import TodoBoard from './TodoBoard';

it('moves a task between columns and keeps same-column reordering', () => {
  const task = { id: 1, title: '復習', status: 'not_started' };
  const second = { ...task, id: 2, title: '演習' };
  const recorded = { ...task, id: 3, status: 'completed', completedOn: '2026-12-11' };
  const container = document.createElement('div');
  const root = createRoot(container);
  const onStatusChange = vi.fn(),
    onReorder = vi.fn();
  flushSync(() =>
    root.render(
      <TodoBoard
        todos={[task, second, recorded]}
        onRecordCompleted={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onCompletionEdit={vi.fn()}
        message=""
        goals={[]}
        draggedTodo={task}
        onDragChange={() => {}}
        onStatusChange={onStatusChange}
        onReorder={onReorder}
      />
    )
  );
  const drop = (element) =>
    element.dispatchEvent(new Event('drop', { bubbles: true, cancelable: true }));
  drop(container.querySelectorAll('.kanban-column')[1]);
  expect(onStatusChange).toHaveBeenCalledWith(task, 'in_progress');
  drop(container.querySelectorAll('article')[1]);
  expect(onReorder).toHaveBeenCalledExactlyOnceWith(task, 2);
  expect(onStatusChange).toHaveBeenCalledTimes(1);
  root.unmount();
});
