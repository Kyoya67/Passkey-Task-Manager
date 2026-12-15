import Modal, { DialogHeader } from './Modal';
import { goalColors, goalPalette, goalStyle } from '../goalColors';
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
  recordedDates = [],
}) {
  const editing = editor?.type === 'goal';
  const dates = [...new Set(recordedDates)].sort();
  const early = dates.filter((date) => form.startDate && date < form.startDate);
  const late = dates.filter((date) => form.dueDate && date > form.dueDate);
  const conflicts = [...early, ...late];
  const invalidPeriod = form.startDate && form.dueDate && form.startDate > form.dueDate;
  const heading = editing ? '目標を管理' : '目標を作成';
  const selectedColor = goalPalette(form.color)?.value || form.color;
  return (
    <Modal onClose={onClose} label={heading}>
      <DialogHeader title={heading} onClose={onClose} />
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
          <span className="color-field" style={goalStyle(form.color)}>
            <i className="goal-swatch" aria-hidden="true" />
            <select
              value={selectedColor}
              onChange={(e) => onChange({ ...form, color: e.target.value })}
            >
              {!goalPalette(form.color) && <option>{form.color}</option>}
              {goalColors.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </span>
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
                aria-invalid={
                  key === 'dueDate' ? late.length > 0 || !!invalidPeriod : early.length > 0
                }
                aria-describedby={
                  conflicts.length || invalidPeriod ? 'goal-period-error' : undefined
                }
                value={form[key]}
                onChange={(e) => onChange({ ...form, [key]: e.target.value })}
              />
            </label>
          ))}
        </div>
        {(conflicts.length > 0 || invalidPeriod) && (
          <div className="period-error" id="goal-period-error">
            <span aria-hidden="true">!</span>
            <p>
              {invalidPeriod ? (
                '開始日は期限以前に設定してください。'
              ) : (
                <>
                  {conflicts.join('、')} のタスクが期間外になります。
                  {early.length > 0 && (
                    <>
                      <br />
                      開始日を {early[0]} 以前に設定してください。
                    </>
                  )}
                  {late.length > 0 && (
                    <>
                      <br />
                      期限を {late.at(-1)} 以降に設定してください。
                    </>
                  )}
                </>
              )}
            </p>
          </div>
        )}
      </form>
      <div className="modal-actions">
        {editing && (
          <button
            type="button"
            className="button danger dialog-delete"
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
          disabled={!!conflicts.length || !!invalidPeriod}
        >
          {editing ? '変更を保存' : '目標を作成'}
        </button>
      </div>
      {editing && (
        <form className="add-in-goal" onSubmit={createTodo}>
          <h3>タスクを追加</h3>
          <label>
            <input
              required
              aria-label="タスク名"
              placeholder="例：第6章を読む"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <button className="button primary" type="submit">
            タスクを作成
          </button>
        </form>
      )}
    </Modal>
  );
}
