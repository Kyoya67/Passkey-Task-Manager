import GoalDialog from './GoalDialog';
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
    <section className="panel goal-panel">
      <div className="list-header">
        <div>
          <p className="eyebrow">GOAL MANAGEMENT</p>
          <h2>目標を管理</h2>
        </div>
        <button className="button primary" onClick={onCreate}>
          ＋ 目標を作成
        </button>
      </div>
      <div className="goal-grid">
        {goals.map((g) => {
          const tasks = todos.filter((t) => t.goalId === g.id),
            done = tasks.filter((t) => t.status === 'completed').length;
          return (
            <button className="goal-tile" key={g.id} onClick={() => onSelect(g)}>
              <strong>
                <i style={{ background: g.color }} />
                {g.name}
              </strong>
              <small>
                開始 {g.startDate.slice(5).replace('-', '/')} ・ 期限{' '}
                {g.dueDate.slice(5).replace('-', '/')}{' '}
                <b>
                  {done} / {tasks.length}
                </b>
              </small>
              <progress max={tasks.length || 1} value={done} />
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
