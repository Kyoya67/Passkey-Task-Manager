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

import ThemeToggle from './components/ThemeToggle';
import DesignIcon from './components/DesignIcon';
import LoginLanding from './components/LoginLanding';

function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem('todo-theme') || 'light');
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
  const shared = { editor, setEditor, load };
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
    moveCompletion,
    saveCompletionEditor,
    saveTodoEditor,
    reorderTodo,
  } = useTodos(shared);
  const { calendar, month, setMonth, loadCalendar, setPlannedEventDate } = useCalendar();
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
      <LoginLanding
        theme={theme}
        onToggle={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        login={login}
        register={register}
        passkeyName={passkeyName}
        setPasskeyName={setPasskeyName}
        loginMessage={loginMessage || loadingMessage}
        registerMessage={registerMessage}
      />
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
    } catch (error) {
      console.error(`${isGoal ? '目標' : 'タスク'}の削除に失敗しました`, error);
    }
  };
  return (
    <main className="shell">
      {editor?.type === 'todo' && (
        <TodoEditorModal
          editor={editor}
          setEditor={setEditor}
          onSubmit={saveTodoEditor}
          onDelete={deleteTodo}
        />
      )}
      {editor?.type === 'completion' && (
        <CompletionEditorModal
          editor={editor}
          setEditor={setEditor}
          onSubmit={saveCompletionEditor}
          onReopen={async () => {
            if (await updateTodo(editor.target, 'in_progress')) setEditor(null);
          }}
          onDelete={deleteTodo}
        />
      )}
      {editor && ['delete-goal', 'delete-todo'].includes(editor.type) && (
        <DeleteConfirmModal editor={editor} setEditor={setEditor} onDelete={deleteTarget} />
      )}
      <header className="hero">
        <div className="hero-top">
          <strong className="brand">
            <DesignIcon name="mark" />
            やることボード
          </strong>
          <div className="hero-actions">
            <ThemeToggle
              theme={theme}
              onToggle={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            />
            <button className="logout-button" type="button" onClick={logout}>
              <DesignIcon name="logout" /> ログアウト
            </button>
          </div>
        </div>
      </header>
      <CalendarPanel
        month={month}
        onMonthChange={setMonth}
        events={calendar.events}
        todos={todos}
        goals={calendar.goals}
        onEventClick={(event) =>
          event.type === 'todo_planned'
            ? editTodo(todos.find((todo) => todo.id === event.todoId))
            : setEditor({
                type: 'completion',
                target: { id: event.todoId, title: event.title, completedOn: event.date },
                values: { title: event.title, completedOn: event.date },
              })
        }
        onEventMove={async (event, date) => {
          if (!event || event.date === date) return;
          if (event.type === 'todo_planned') {
            const todo = todos.find((item) => item.id === event.todoId);
            if (todo) {
              setPlannedEventDate(event.todoId, date);
              if (!(await updateTodo({ ...todo, plannedOn: date })))
                setPlannedEventDate(event.todoId, event.date);
            }
          } else moveCompletion(event, date);
        }}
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
          setEditor({ type: 'new-goal' });
        }}
        onSelect={(goal) => {
          setGoalId(String(goal.id));
          setTitle('');
          editGoal(goal);
        }}
        onClose={() => setEditor(null)}
        onSubmit={editor?.type === 'goal' ? saveEditor : createGoal}
        onDelete={deleteGoal}
        title={title}
        setTitle={setTitle}
        createTodo={createTodo}
      />
      <TodoBoard
        todos={todos}
        goals={goals}
        draggedTodo={draggedTodo}
        onRecordCompleted={recordCompleted}
        onDragChange={setDraggedTodo}
        onReorder={reorderTodo}
        onEdit={editTodo}
        onStatusChange={updateTodo}
      />
    </main>
  );
}

export default App;
