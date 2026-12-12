export default function GoalChip({ goal, onSelect, onEdit, onDelete }) {
  return (
    <span>
      <button
        className="goal-chip"
        style={{ borderColor: goal.color }}
        type="button"
        onClick={() => onSelect(goal)}
      >
        {goal.name}
      </button>
      <button type="button" className="button secondary" onClick={() => onEdit(goal)}>
        編集
      </button>
      <button type="button" className="button secondary" onClick={() => onDelete(goal)}>
        削除
      </button>
    </span>
  );
}
