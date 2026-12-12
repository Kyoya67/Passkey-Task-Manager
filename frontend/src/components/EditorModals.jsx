import Modal from './Modal';

function Header({ eyebrow, title, onClose }) {
  return (
    <div className="list-header">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
      </div>
      <button type="button" className="button secondary" onClick={onClose}>
        閉じる
      </button>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label>
      {label}
      {children}
    </label>
  );
}

function TextField({ label, value, onChange }) {
  return (
    <Field label={label}>
      <input autoFocus value={value} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

function DateField({ label, value, onChange }) {
  return (
    <Field label={label}>
      <input type="date" value={value} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

function StatusField({ value, onChange, disabled }) {
  return (
    <Field label="状態">
      <select disabled={disabled} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="not_started">未着手</option>
        <option value="in_progress">進行中</option>
        <option value="completed">完了</option>
      </select>
    </Field>
  );
}

export function TodoEditorModal({ editor, setEditor, onSubmit, onDelete }) {
  return (
    <Modal onClose={() => setEditor(null)}>
      <form onSubmit={onSubmit}>
        <Header eyebrow="EDIT TASK" title="タスクを編集" onClose={() => setEditor(null)} />
        <TextField
          label="タスク名"
          value={editor.values.title}
          onChange={(title) => setEditor({ ...editor, values: { ...editor.values, title } })}
        />
        {editor.values.status !== 'completed' && (
          <DateField
            label="達成予定日"
            value={editor.values.plannedOn || ''}
            onChange={(plannedOn) =>
              setEditor({ ...editor, values: { ...editor.values, plannedOn } })
            }
          />
        )}
        <StatusField
          disabled={Boolean(editor.target.completedOn)}
          value={editor.values.status}
          onChange={(status) => setEditor({ ...editor, values: { ...editor.values, status } })}
        />
        <Actions
          onCancel={() => setEditor(null)}
          onDelete={onDelete ? () => onDelete(editor.target) : undefined}
        />
      </form>
    </Modal>
  );
}

export function CompletionEditorModal({ editor, setEditor, onSubmit, onDelete, onReopen }) {
  return (
    <Modal onClose={() => setEditor(null)}>
      <form onSubmit={onSubmit}>
        <Header eyebrow="EDIT COMPLETION" title="完了記録を編集" onClose={() => setEditor(null)} />
        <TextField
          label="タスク名"
          value={editor.values.title}
          onChange={(title) => setEditor({ ...editor, values: { ...editor.values, title } })}
        />
        <DateField
          label="完了記録日"
          value={editor.values.completedOn}
          onChange={(completedOn) =>
            setEditor({ ...editor, values: { ...editor.values, completedOn } })
          }
        />
        <button type="button" className="button secondary" onClick={onReopen}>
          進行中に戻す
        </button>
        <Actions
          onCancel={() => setEditor(null)}
          onDelete={onDelete ? () => onDelete(editor.target) : undefined}
        />
      </form>
    </Modal>
  );
}

function Actions({ onDelete }) {
  return (
    <div className="modal-actions">
      <button type="submit" className="button primary">
        保存
      </button>
      {onDelete && (
        <button type="button" className="button danger" onClick={onDelete}>
          削除
        </button>
      )}
    </div>
  );
}

export function DeleteConfirmModal({ editor, setEditor, onDelete }) {
  return (
    <Modal alert onClose={() => setEditor(null)}>
      <section>
        <p className="eyebrow">CONFIRM DELETE</p>
        <h2>削除しますか？</h2>
        <p>
          「{editor.target.name || editor.target.title}」を削除します。この操作は取り消せません。
        </p>
        <div className="modal-actions">
          <button type="button" className="button secondary" onClick={() => setEditor(null)}>
            キャンセル
          </button>
          <button type="button" className="button danger" onClick={onDelete}>
            削除する
          </button>
        </div>
      </section>
    </Modal>
  );
}
