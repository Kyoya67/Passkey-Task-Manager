import { useEffect, useState } from 'react';
import { useAuth } from './hooks/useAuth';
import { useGoals } from './hooks/useGoals';
import { useTodos } from './hooks/useTodos';
import { useCalendar } from './hooks/useCalendar';
import CalendarPanel from './components/CalendarPanel';
import TodoBoard from './components/TodoBoard';
import {
  CompletionEditorModal,
  DeleteConfirmModal,
  TodoEditorModal,
} from './components/EditorModals';
import GoalPanel from './components/GoalPanel';

function ThemeToggle({ theme, onToggle }) {
  return (
    <button
      className="theme-toggle"
      type="button"
      onClick={onToggle}
      aria-label="テーマを切り替える"
    >
      {theme === 'dark' ? '☀' : '☾'}
    </button>
  );
}

function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem('todo-theme') || 'light');
  const [message, setMessage] = useState('');
  const [editor, setEditor] = useState(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('todo-theme', theme);
  }, [theme]);

  useEffect(() => {
    if (!editor) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setEditor(null);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [editor]);

  const {
    authenticated,
    setAuthenticated,
    login,
    logout,
    register,
    passkeyName,
    setPasskeyName,
    loginMessage,
    registerMessage,
    loadingMessage,
    setLoadingMessage,
  } = useAuth(load);
  const shared = { editor, setEditor, load, setMessage };
  const {
    goals,
    goalForm,
    setGoalForm,
    loadGoals,
    createGoal,
    editGoal,
    saveEditor,
    deleteGoal,
    removeGoal,
  } = useGoals(shared);
  const {
    todos,
    title,
    setTitle,
    setGoalId,
    draggedTodo,
    setDraggedTodo,
    loadTodos,
    removeTodo,
    recordCompleted,
    createTodo,
    editTodo,
    updateTodo,
    deleteTodo,
    editCompletion,
    saveCompletionEditor,
    saveTodoEditor,
    reorderTodo,
  } = useTodos(shared);
  const { calendar, month, setMonth, loadCalendar } = useCalendar();
  async function load() {
    try {
      await Promise.all([loadTodos(), loadGoals()]);
      await loadCalendar();
      setAuthenticated(true);
    } catch (error) {
      setAuthenticated(false);
      setLoadingMessage(error.status === 401 ? '' : `読み込みに失敗しました（${error.message}）。`);
    }
  }
  useEffect(() => {
    load();
  }, [month]);

  if (authenticated === null)
    return (
      <main className="shell auth-screen">
        <section className="panel">
          <p className="eyebrow">PASSKEY TASK MANAGER</p>
          <h1>読み込み中</h1>
        </section>
      </main>
    );

  if (!authenticated)
    return (
      <main className="shell auth-screen">
        <section className="panel">
          <p className="eyebrow">PASSKEY TASK MANAGER</p>
          <h1>やることボード</h1>
          <p>ログインしてタスクを管理してください。</p>
          <button className="button primary" type="button" onClick={login}>
            パスキーでログイン
          </button>
          <label htmlFor="passkey-name">パスキーの表示名</label>
          <input
            id="passkey-name"
            value={passkeyName}
            maxLength={64}
            onChange={(event) => setPasskeyName(event.target.value)}
            placeholder="例：仕事用Mac"
          />
          <button className="button secondary" type="button" onClick={register}>
            パスキーを登録
          </button>
          <p role="status">{loginMessage || loadingMessage}</p>
          <p role="status">{registerMessage}</p>
        </section>
      </main>
    );

  const deleteTarget = async () => {
    if (!editor || !['delete-goal', 'delete-todo'].includes(editor.type)) return;
    const { target } = editor;
    const isGoal = editor.type === 'delete-goal';
    try {
      const remove = isGoal ? removeGoal : removeTodo;
      await remove(target.id);
      setEditor(null);
      await load();
      setMessage(isGoal ? '目標を削除しました。' : 'タスクを削除しました。');
    } catch (error) {
      setMessage(`${isGoal ? '目標' : 'タスク'}の削除に失敗しました（${error.message}）。`);
    }
  };
  return (
    <main className="shell">
      {editor?.type === 'todo' && (
        <TodoEditorModal editor={editor} setEditor={setEditor} onSubmit={saveTodoEditor} />
      )}
      {editor?.type === 'completion' && (
        <CompletionEditorModal
          editor={editor}
          setEditor={setEditor}
          onSubmit={saveCompletionEditor}
        />
      )}
      {editor && ['delete-goal', 'delete-todo'].includes(editor.type) && (
        <DeleteConfirmModal editor={editor} setEditor={setEditor} onDelete={deleteTarget} />
      )}
      <header className="hero">
        <div className="hero-top">
          <ThemeToggle
            theme={theme}
            onToggle={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          />
          <strong>Passkey Task Manager</strong>
          <button className="button primary" type="button" onClick={logout}>
            ログアウト
          </button>
        </div>
      </header>
      <CalendarPanel
        month={month}
        onMonthChange={setMonth}
        events={calendar.events}
        goals={calendar.goals}
      />
      <GoalPanel
        goals={goals}
        todos={todos}
        editor={editor}
        form={editor?.type === 'goal' ? editor.values : goalForm}
        onChange={(values) =>
          editor?.type === 'goal' ? setEditor({ ...editor, values }) : setGoalForm(values)
        }
        onCreate={() => {
          setMessage('');
          setEditor({ type: 'new-goal' });
        }}
        onSelect={(goal) => {
          setGoalId(String(goal.id));
          setTitle('');
          setMessage('');
          editGoal(goal);
        }}
        onClose={() => setEditor(null)}
        onSubmit={editor?.type === 'goal' ? saveEditor : createGoal}
        onDelete={deleteGoal}
        title={title}
        setTitle={setTitle}
        createTodo={createTodo}
        message={message}
      />
      <TodoBoard
        todos={todos}
        goals={goals}
        draggedTodo={draggedTodo}
        onRecordCompleted={recordCompleted}
        onDragChange={setDraggedTodo}
        onReorder={reorderTodo}
        onEdit={editTodo}
        onDelete={deleteTodo}
        onStatusChange={updateTodo}
        onCompletionEdit={editCompletion}
        message={message}
      />
    </main>
  );
}

export default App;
