import { expect, it, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import TodoBoard from './TodoBoard';

it('selects a status directly, moves into an empty column and keeps same-column reordering', () => {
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
        goals={[]}
        draggedTodo={task}
        onDragChange={() => {}}
        onStatusChange={onStatusChange}
        onReorder={onReorder}
      />
    )
  );
  const selects = container.querySelectorAll('select');
  expect(selects[2].disabled).toBe(true);
  selects[0].value = 'completed';
  selects[0].dispatchEvent(new Event('change', { bubbles: true }));
  expect(onStatusChange).toHaveBeenCalledWith(task, 'completed');
  const drop = (element) =>
    element.dispatchEvent(new Event('drop', { bubbles: true, cancelable: true }));
  drop(container.querySelectorAll('.kanban-column')[1]);
  expect(onStatusChange).toHaveBeenCalledWith(task, 'in_progress');
  drop(container.querySelectorAll('article')[1]);
  expect(onReorder).toHaveBeenCalledExactlyOnceWith(task, 2);
  expect(onStatusChange).toHaveBeenCalledTimes(2);
  root.unmount();
});
