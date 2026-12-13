import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import CalendarPanel from './CalendarPanel';
import GoalPanel from './GoalPanel';
import type { CalendarEvent } from '../types';

const goal = {
  id: 3,
  name: '試験対策',
  color: '#f4d76a',
  startDate: '2026-11-23',
  dueDate: '2026-12-09',
};
function render(element) {
  const root = document.createElement('div');
  root.innerHTML = renderToStaticMarkup(element);
  return root;
}
describe('dashboard', () => {
  it('clips a goal period at month and week boundaries and groups the records on their date', () => {
    const events = ['復習', '模試'].map<CalendarEvent>((title, index) => ({
      todoId: index + 1,
      title,
      date: '2026-12-09',
      goalId: 3,
      type: 'todo_planned',
    }));
    const root = render(
      <CalendarPanel
        onMonthChange={() => {}}
        onEventMove={() => {}}
        onEventClick={() => {}}
        month="2026-12"
        goals={[{ ...goal, goalId: 3 }]}
        events={events}
      />
    );
    expect(
      [...root.querySelectorAll<HTMLElement>('.period')].map((el) => el.style.gridColumn)
    ).toEqual(['3 / span 5', '1 / span 4']);
    const record = root.querySelector('.calendar-event-link').parentElement;
    expect(record.style.gridColumn).toBe('4');
    expect(record.textContent).toBe('復習模試');
  });
  it.each(['todo_planned', 'todo_completed'] as const)(
    'lets a %s event move only within its goal period',
    (type) => {
      const container = document.createElement('div');
      const root = createRoot(container);
      const task = { todoId: 1, goalId: 3, title: '復習', date: '2026-12-08', type };
      const onEventMove = vi.fn();
      flushSync(() =>
        root.render(
          <CalendarPanel
            month="2026-12"
            goals={[{ ...goal, goalId: 3 }]}
            events={[task]}
            onEventClick={vi.fn()}
            onEventMove={onEventMove}
          />
        )
      );
      const drag = new Event('dragstart', { bubbles: true });
      Object.defineProperty(drag, 'dataTransfer', { value: { setData: vi.fn() } });
      flushSync(() => container.querySelector('.calendar-event-link').dispatchEvent(drag));
      expect(container.querySelector('[data-date="2026-12-10"]')).toBeNull();
      flushSync(() =>
        container
          .querySelector('[data-date="2026-12-09"]')
          .dispatchEvent(new Event('drop', { bubbles: true, cancelable: true }))
      );
      expect(onEventMove).toHaveBeenCalledExactlyOnceWith(task, '2026-12-09');
      root.unmount();
    }
  );
  it('counts tasks for the selected goal and prevents shortening its period past a recorded task', () => {
    const todos = [
      { goalId: 3, status: 'completed', completedOn: '2026-11-25' },
      { goalId: 3, status: 'in_progress' },
      { goalId: 2, status: 'completed' },
    ];
    const root = render(
      <GoalPanel
        onCreate={() => {}}
        onSelect={() => {}}
        onClose={() => {}}
        onSubmit={() => {}}
        onDelete={() => {}}
        createTodo={() => {}}
        goals={[goal]}
        todos={todos}
        editor={{ type: 'goal', target: goal }}
        form={{ ...goal, startDate: '2026-12-01' }}
        title=""
        onChange={() => {}}
        setTitle={() => {}}
      />
    );
    expect(root.querySelector('progress').value).toBe(1);
    expect(root.querySelector('progress').max).toBe(2);
    expect(root.querySelector<HTMLInputElement>('input[aria-invalid=true]').value).toBe(
      '2026-12-01'
    );
    const save = root.querySelector<HTMLButtonElement>('.modal-actions button[type=submit]');
    expect(save.disabled).toBe(true);
    expect(save.form).toBe(root.querySelector('.goal-dialog'));
    expect(root.querySelector('.add-in-goal').previousElementSibling).toBe(save.parentElement);
  });
});
