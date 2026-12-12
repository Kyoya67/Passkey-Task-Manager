import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import CalendarPanel from './CalendarPanel';
import GoalPanel from './GoalPanel';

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
    const events = ['復習', '模試'].map((title) => ({ title, date: '2026-12-09', goalId: 3 }));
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
        message=""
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
    expect(root.querySelector('.add-in-goal').nextElementSibling).toBe(save.parentElement);
  });
});
