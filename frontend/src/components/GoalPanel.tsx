import GoalDialog from './GoalDialog';
import DesignIcon from './DesignIcon';
import { goalStyle } from '../goalColors';

export default function GoalPanel({
  goals,
  todos,
  onCreate,
  onSelect,
  ...dialog
}: React.ComponentProps<typeof GoalDialog> & {
  goals: { id: number; name: string; color: string; startDate: string; dueDate: string }[];
  todos: { goalId?: number; status: string; plannedOn?: string; completedOn?: string }[];
  onCreate: () => void;
  onSelect: (goal: {
    id: number;
    name: string;
    color: string;
    startDate: string;
    dueDate: string;
  }) => void;
}) {
  return (
    <section className="goal-panel">
      <div className="list-header">
        <h2 className="section-title">
          <DesignIcon name="flag" />
          目標を管理
        </h2>
        <button className="button primary" type="button" onClick={onCreate}>
          <DesignIcon name="add" />
          目標を作成
        </button>
      </div>
      <div className="goal-grid">
        {goals.map((g) => {
          const tasks = todos.filter((t) => t.goalId === g.id);
          const done = tasks.filter((t) => t.status === 'completed').length;
          const percent = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
          return (
            <button
              className="goal-tile"
              type="button"
              key={g.id}
              onClick={() => onSelect(g)}
              style={goalStyle(g.color)}
            >
              <span className="goal-name">
                <i className="goal-swatch" aria-hidden="true" />
                <strong>{g.name}</strong>
                <span className="goal-more" aria-hidden="true">
                  ⋯
                </span>
              </span>
              <small>
                {g.startDate.slice(5).replace('-', '/')} – {g.dueDate.slice(5).replace('-', '/')}
              </small>
              <span className="goal-progress">
                <span>
                  <b>{done}</b> / {tasks.length}
                </span>
                <strong>{percent}%</strong>
              </span>
              <progress aria-label={g.name + 'の進捗'} max={tasks.length || 1} value={done} />
            </button>
          );
        })}
      </div>
      {['goal', 'new-goal'].includes(dialog.editor?.type) && (
        <GoalDialog
          {...dialog}
          recordedDates={todos
            .filter(
              (todo) =>
                todo.goalId === dialog.editor.target?.id && (todo.completedOn || todo.plannedOn)
            )
            .map((todo) => todo.completedOn || todo.plannedOn)}
        />
      )}
    </section>
  );
}
