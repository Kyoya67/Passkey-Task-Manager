import Modal from './Modal';
const colors = [
  ['#f4d76a', 'イエロー'],
  ['#8cdeb2', 'ミントグリーン'],
  ['#c3b5f4', 'ラベンダー'],
  ['#f4b8d1', 'ピンク'],
];
export default function GoalDialog({
  editor,
  form,
  onChange,
  onClose,
  onSubmit,
  onDelete,
  title,
  setTitle,
  createTodo,
  message,
  recordedDates = [],
}) {
  const editing = editor?.type === 'goal';
  const dates = [...new Set(recordedDates)].sort();
  const early = dates.filter((date) => form.startDate && date < form.startDate);
  const late = dates.filter((date) => form.dueDate && date > form.dueDate);
  const conflicts = [...early, ...late];
  return (
    <Modal onClose={onClose}>
      <h2>{editing ? '目標を管理' : '目標を作成'}</h2>
      <form id="goal-settings" className="goal-dialog" onSubmit={onSubmit}>
        <label>
          目標名
          <input
            required
            autoFocus
            value={form.name}
            onChange={(e) => onChange({ ...form, name: e.target.value })}
          />
        </label>
        <label>
          色
          <select value={form.color} onChange={(e) => onChange({ ...form, color: e.target.value })}>
            {!colors.some(([c]) => c === form.color) && <option>{form.color}</option>}
            {colors.map(([c, n]) => (
              <option key={c} value={c}>
                ● {n}
              </option>
            ))}
          </select>
        </label>
        <div className="dates">
          {[
            ['startDate', '開始日'],
            ['dueDate', '期限'],
          ].map(([key, label]) => (
            <label key={key}>
              {label}
              <input
                required
                type="date"
                aria-invalid={key === 'dueDate' ? late.length > 0 : early.length > 0}
                value={form[key]}
                onChange={(e) => onChange({ ...form, [key]: e.target.value })}
              />
            </label>
          ))}
        </div>
        {editing && (
          <small>
            {conflicts.length
              ? conflicts.join('、') +
                ' のタスクが期間外になります。' +
                (early.length ? '開始日を' + early[0] + '以前にしてください。' : '') +
                (late.length ? '期限を' + late[late.length - 1] + '以降にしてください。' : '')
              : '色と期間の変更は、過去のカレンダーにも反映されます。'}
          </small>
        )}
      </form>
      {editing && (
        <form className="add-in-goal" onSubmit={createTodo}>
          <h3>タスクを追加</h3>
          <label>
            <input
              required
              placeholder="例：IAMのポリシーを復習"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label>
            達成予定日
            <input
              type="date"
              name="plannedOn"
              min={editor.target.startDate}
              max={editor.target.dueDate}
            />
          </label>
          <button className="button primary">タスクを作成</button>
        </form>
      )}
      {message && <p role="status">{message}</p>}
      <div className="modal-actions">
        {editing && (
          <button
            type="button"
            className="button secondary"
            onClick={() => onDelete(editor.target)}
          >
            削除
          </button>
        )}
        <button type="button" className="button secondary" onClick={onClose}>
          閉じる
        </button>
        <button
          type="submit"
          form="goal-settings"
          className="button primary"
          disabled={!!conflicts.length}
        >
          {editing ? '変更を保存' : '目標を作成'}
        </button>
      </div>
    </Modal>
  );
}
