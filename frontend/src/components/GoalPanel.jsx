import GoalChip from './GoalChip';

export default function GoalPanel({
  form,
  onFormChange,
  onSubmit,
  goals,
  onSelect,
  onEdit,
  onDelete,
}) {
  return (
    <section className="panel goal-panel">
      <p className="eyebrow">GOALS</p>
      <h2>目標を管理</h2>
      <form onSubmit={onSubmit} className="goal-form">
        <input
          aria-label="目標名"
          value={form.name}
          onChange={(e) => onFormChange({ ...form, name: e.target.value })}
          placeholder="目標名"
        />
        <input
          aria-label="色"
          type="color"
          value={form.color}
          onChange={(e) => onFormChange({ ...form, color: e.target.value })}
        />
        <input
          aria-label="開始日"
          type="date"
          value={form.startDate}
          onChange={(e) => onFormChange({ ...form, startDate: e.target.value })}
        />
        <input
          aria-label="期限"
          type="date"
          value={form.dueDate}
          onChange={(e) => onFormChange({ ...form, dueDate: e.target.value })}
        />
        <button className="button primary" type="submit">
          目標を作成
        </button>
      </form>
      <div className="goal-list">
        {goals.map((goal) => (
          <GoalChip
            key={goal.id}
            goal={goal}
            onSelect={onSelect}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ))}
      </div>
    </section>
  );
}
