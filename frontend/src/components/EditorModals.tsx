import Modal, { DialogHeader } from './Modal';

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
      <input required type="date" value={value} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

export function TodoEditorModal({ editor, setEditor, onSubmit, onDelete }) {
  return (
    <Modal onClose={() => setEditor(null)} label="タスクを編集">
      <form onSubmit={onSubmit}>
        <DialogHeader title="タスクを編集" onClose={() => setEditor(null)} />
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
        <Actions onDelete={onDelete ? () => onDelete(editor.target) : undefined} />
      </form>
    </Modal>
  );
}

export function CompletionEditorModal({ editor, setEditor, onSubmit, onDelete, onReopen }) {
  return (
    <Modal onClose={() => setEditor(null)} label="完了記録を編集">
      <form onSubmit={onSubmit}>
        <DialogHeader title="完了記録を編集" onClose={() => setEditor(null)} />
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
        <Actions onDelete={onDelete ? () => onDelete(editor.target) : undefined} />
      </form>
    </Modal>
  );
}

function Actions({ onDelete }) {
  return (
    <div className="modal-actions">
      {onDelete && (
        <button type="button" className="button danger dialog-delete" onClick={onDelete}>
          削除
        </button>
      )}
      <button type="submit" className="button primary">
        保存
      </button>
    </div>
  );
}

export function DeleteConfirmModal({ editor, setEditor, onDelete }) {
  return (
    <Modal alert onClose={() => setEditor(null)} label="削除しますか？">
      <section>
        <DialogHeader title="削除しますか？" onClose={() => setEditor(null)} />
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
