import { useEffect, useState } from 'react';
import { startAuthentication, startRegistration } from '@simplewebauthn/browser';

const API_URL = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)
  ? 'http://localhost:8080'
  : 'https://api.passkey-task-manager.kyo8.dev';

async function request(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });
  if (!response.ok) {
    const error = new Error(`HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return response.status === 204 ? null : response.json();
}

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
  const [todos, setTodos] = useState([]);
  const [goals, setGoals] = useState([]);
  const [title, setTitle] = useState('');
  const [goalId, setGoalId] = useState('');
  const [goalForm, setGoalForm] = useState({
    name: '',
    color: '#f4d76a',
    startDate: '',
    dueDate: '',
  });
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [calendar, setCalendar] = useState({ goals: [], events: [] });
  const [message, setMessage] = useState('');
  const [authenticated, setAuthenticated] = useState(null);
  const [loginMessage, setLoginMessage] = useState('');
  const [passkeyName, setPasskeyName] = useState('');
  const [registerMessage, setRegisterMessage] = useState('');
  const [draggedTodo, setDraggedTodo] = useState(null);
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

  const load = async () => {
    try {
      const [todoResponse, goalResponse] = await Promise.all([
        request('/todos?limit=100'),
        request('/goals'),
      ]);
      setTodos(todoResponse.todos || []);
      setGoals(goalResponse.goals || []);
      setCalendar(await request(`/calendar?month=${month}`));
      setAuthenticated(true);
    } catch (error) {
      if (error.status === 401) setAuthenticated(false);
      setMessage(`読み込みに失敗しました（${error.message}）。`);
    }
  };

  const login = async () => {
    try {
      const { loginId, options } = await request('/auth/login/begin', { method: 'POST' });
      const credential = await startAuthentication({ optionsJSON: options.publicKey });
      await request('/auth/login/finish', {
        method: 'POST',
        body: JSON.stringify({ loginId, credential }),
      });
      setAuthenticated(true);
      setLoginMessage('');
      await load();
    } catch (error) {
      setLoginMessage(`ログインに失敗しました（${error.message}）。`);
    }
  };
  const logout = async () => {
    await request('/auth/logout', { method: 'POST' }).catch(() => {});
    setAuthenticated(false);
  };

  const register = async () => {
    const name = passkeyName.trim();
    if (!name || [...name].length > 64) {
      setRegisterMessage('パスキー名を1〜64文字で入力してください。');
      return;
    }
    try {
      const { registrationId, options } = await request('/auth/registration/begin', {
        method: 'POST',
        body: JSON.stringify({ name }),
      });
      const credential = await startRegistration({ optionsJSON: options.publicKey });
      await request('/auth/registration/finish', {
        method: 'POST',
        body: JSON.stringify({ registrationId, credential }),
      });
      setRegisterMessage('登録できました。パスキーでログインしてください。');
      setPasskeyName('');
    } catch (error) {
      setRegisterMessage(`登録に失敗しました（${error.message}）。`);
    }
  };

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
          <p role="status">{loginMessage}</p>
          <p role="status">{registerMessage}</p>
        </section>
      </main>
    );

  const createGoal = async (event) => {
    event.preventDefault();
    if (!goalForm.name.trim() || !goalForm.startDate || !goalForm.dueDate) {
      setMessage('目標名・開始日・期限を入力してください。');
      return;
    }
    if (goalForm.startDate > goalForm.dueDate) {
      setMessage('開始日は期限以前の日付にしてください。');
      return;
    }
    try {
      await request('/goals', { method: 'POST', body: JSON.stringify(goalForm) });
      setGoalForm({ name: '', color: '#f4d76a', startDate: '', dueDate: '' });
      await load();
      setMessage('目標を作成しました。');
    } catch (error) {
      setMessage(`目標の作成に失敗しました（${error.message}）。`);
    }
  };

  const recordCompleted = async () => {
    try {
      await request('/todos/complete', { method: 'POST' });
      await load();
      setMessage('完了タスクを記録しました。');
    } catch (error) {
      setMessage(`完了記録に失敗しました（${error.message}）。`);
    }
  };

  const createTodo = async (event) => {
    event.preventDefault();
    if (!title.trim() || !goalId) {
      setMessage('タスク名と目標を入力してください。');
      return;
    }
    try {
      await request('/todos', {
        method: 'POST',
        body: JSON.stringify({ title: title.trim(), goalId: Number(goalId) }),
      });
      setTitle('');
      await load();
      setMessage('タスクを追加しました。');
    } catch (error) {
      setMessage(`タスクの追加に失敗しました（${error.message}）。`);
    }
  };

  const editGoal = async (goal) => {
    setEditor({
      type: 'goal',
      target: goal,
      values: {
        name: goal.name,
        color: goal.color,
        startDate: goal.startDate,
        dueDate: goal.dueDate,
      },
    });
  };
  const saveEditor = async (event) => {
    event.preventDefault();
    if (!editor || editor.type !== 'goal') return;
    const { target, values } = editor;
    if (!values.name.trim() || !values.startDate || !values.dueDate) {
      setMessage('目標名・開始日・期限を入力してください。');
      return;
    }
    if (values.startDate > values.dueDate) {
      setMessage('開始日は期限以前の日付にしてください。');
      return;
    }
    try {
      await request(`/goals/${target.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: values.name.trim(),
          color: values.color,
          startDate: values.startDate,
          dueDate: values.dueDate,
        }),
      });
      setEditor(null);
      await load();
      setMessage('目標を更新しました。');
    } catch (error) {
      setMessage(`目標の更新に失敗しました（${error.message}）。`);
    }
  };
  const deleteGoal = async (goal) => {
    setEditor({ type: 'delete-goal', target: goal });
  };
  const editTodo = (todo) => {
    setEditor({
      type: 'todo',
      target: todo,
      values: { title: todo.title, status: todo.status, goalId: String(todo.goalId || '') },
    });
  };
  const updateTodo = async (todo, status = todo.status) => {
    try {
      await request(`/todos/${todo.id}`, {
        method: 'PUT',
        body: JSON.stringify({ title: todo.title, status }),
      });
      await load();
    } catch (error) {
      setMessage(`タスクの更新に失敗しました（${error.message}）。`);
    }
  };
  const deleteTodo = async (todo) => {
    setEditor({ type: 'delete-todo', target: todo });
  };
  const deleteTarget = async () => {
    if (!editor || !['delete-goal', 'delete-todo'].includes(editor.type)) return;
    const { target } = editor;
    const isGoal = editor.type === 'delete-goal';
    try {
      await request(`/${isGoal ? 'goals' : 'todos'}/${target.id}`, { method: 'DELETE' });
      setEditor(null);
      await load();
      setMessage(isGoal ? '目標を削除しました。' : 'タスクを削除しました。');
    } catch (error) {
      setMessage(`${isGoal ? '目標' : 'タスク'}の削除に失敗しました（${error.message}）。`);
    }
  };
  const editCompletion = async (todo) => {
    setEditor({
      type: 'completion',
      target: todo,
      values: { title: todo.title, completedOn: todo.completedOn },
    });
  };
  const saveCompletionEditor = async (event) => {
    event.preventDefault();
    if (!editor || editor.type !== 'completion') return;
    const { target, values } = editor;
    if (!values.title.trim() || !values.completedOn) {
      setMessage('タスク名と完了記録日を入力してください。');
      return;
    }
    try {
      await request(`/todos/${target.id}/completion`, {
        method: 'PUT',
        body: JSON.stringify({ title: values.title.trim(), completedOn: values.completedOn }),
      });
      setEditor(null);
      await load();
      setMessage('完了記録を更新しました。');
    } catch (error) {
      setMessage(`完了記録の変更に失敗しました（${error.message}）。`);
    }
  };
  const saveTodoEditor = async (event) => {
    event.preventDefault();
    if (!editor || editor.type !== 'todo') return;
    const { target, values } = editor;
    if (!values.title.trim()) {
      setMessage('タスク名を入力してください。');
      return;
    }
    try {
      await request(`/todos/${target.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: values.title.trim(),
          status: values.status,
        }),
      });
      setEditor(null);
      await load();
      setMessage('タスクを更新しました。');
    } catch (error) {
      setMessage(`タスクの更新に失敗しました（${error.message}）。`);
    }
  };
  const reorderTodo = async (todo, beforeId) => {
    try {
      await request(`/todos/${todo.id}/position`, {
        method: 'PUT',
        body: JSON.stringify({ beforeId }),
      });
      await load();
    } catch (error) {
      setMessage(`並べ替えに失敗しました（${error.message}）。`);
    }
  };

  return (
    <main className="shell">
      {editor?.type === 'goal' && (
        <div className="modal-backdrop" role="presentation">
          <form className="edit-modal panel" onSubmit={saveEditor}>
            <div className="list-header">
              <div>
                <p className="eyebrow">EDIT GOAL</p>
                <h2>目標を編集</h2>
              </div>
              <button type="button" className="button secondary" onClick={() => setEditor(null)}>
                閉じる
              </button>
            </div>
            <label>
              目標名
              <input
                value={editor.values.name}
                onChange={(event) =>
                  setEditor({
                    ...editor,
                    values: { ...editor.values, name: event.target.value },
                  })
                }
                autoFocus
              />
            </label>
            <label>
              色
              <input
                type="color"
                value={editor.values.color}
                onChange={(event) =>
                  setEditor({
                    ...editor,
                    values: { ...editor.values, color: event.target.value },
                  })
                }
              />
            </label>
            <label>
              開始日
              <input
                type="date"
                value={editor.values.startDate}
                onChange={(event) =>
                  setEditor({
                    ...editor,
                    values: { ...editor.values, startDate: event.target.value },
                  })
                }
              />
            </label>
            <label>
              期限
              <input
                type="date"
                value={editor.values.dueDate}
                onChange={(event) =>
                  setEditor({
                    ...editor,
                    values: { ...editor.values, dueDate: event.target.value },
                  })
                }
              />
            </label>
            <div className="modal-actions">
              <button type="button" className="button secondary" onClick={() => setEditor(null)}>
                キャンセル
              </button>
              <button type="submit" className="button primary">
                保存
              </button>
            </div>
          </form>
        </div>
      )}
      {editor?.type === 'todo' && (
        <div className="modal-backdrop" role="presentation">
          <form className="edit-modal panel" onSubmit={saveTodoEditor}>
            <div className="list-header">
              <div>
                <p className="eyebrow">EDIT TASK</p>
                <h2>タスクを編集</h2>
              </div>
              <button type="button" className="button secondary" onClick={() => setEditor(null)}>
                閉じる
              </button>
            </div>
            <label>
              タスク名
              <input
                value={editor.values.title}
                onChange={(event) =>
                  setEditor({
                    ...editor,
                    values: { ...editor.values, title: event.target.value },
                  })
                }
                autoFocus
              />
            </label>
            <label>
              状態
              <select
                value={editor.values.status}
                onChange={(event) =>
                  setEditor({
                    ...editor,
                    values: { ...editor.values, status: event.target.value },
                  })
                }
              >
                <option value="not_started">未着手</option>
                <option value="in_progress">進行中</option>
                <option value="completed">完了</option>
              </select>
            </label>
            <div className="modal-actions">
              <button type="button" className="button secondary" onClick={() => setEditor(null)}>
                キャンセル
              </button>
              <button type="submit" className="button primary">
                保存
              </button>
            </div>
          </form>
        </div>
      )}
      {editor?.type === 'completion' && (
        <div className="modal-backdrop" role="presentation">
          <form className="edit-modal panel" onSubmit={saveCompletionEditor}>
            <div className="list-header">
              <div>
                <p className="eyebrow">EDIT COMPLETION</p>
                <h2>完了記録を編集</h2>
              </div>
              <button type="button" className="button secondary" onClick={() => setEditor(null)}>
                閉じる
              </button>
            </div>
            <label>
              タスク名
              <input
                value={editor.values.title}
                onChange={(event) =>
                  setEditor({
                    ...editor,
                    values: { ...editor.values, title: event.target.value },
                  })
                }
                autoFocus
              />
            </label>
            <label>
              完了記録日
              <input
                type="date"
                value={editor.values.completedOn}
                onChange={(event) =>
                  setEditor({
                    ...editor,
                    values: { ...editor.values, completedOn: event.target.value },
                  })
                }
              />
            </label>
            <div className="modal-actions">
              <button type="button" className="button secondary" onClick={() => setEditor(null)}>
                キャンセル
              </button>
              <button type="submit" className="button primary">
                保存
              </button>
            </div>
          </form>
        </div>
      )}
      {editor && ['delete-goal', 'delete-todo'].includes(editor.type) && (
        <div className="modal-backdrop" role="presentation">
          <section className="edit-modal panel" role="alertdialog" aria-modal="true">
            <p className="eyebrow">CONFIRM DELETE</p>
            <h2>削除しますか？</h2>
            <p>
              「{editor.target.name || editor.target.title}
              」を削除します。この操作は取り消せません。
            </p>
            <div className="modal-actions">
              <button type="button" className="button secondary" onClick={() => setEditor(null)}>
                キャンセル
              </button>
              <button type="button" className="button danger" onClick={deleteTarget}>
                削除する
              </button>
            </div>
          </section>
        </div>
      )}
      <header className="hero">
        <div className="hero-top">
          <div>
            <p className="eyebrow">PASSKEY TASK MANAGER</p>
            <h1 className="hero-title">やることボード</h1>
          </div>
          <ThemeToggle
            theme={theme}
            onToggle={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          />
          <button className="button secondary" type="button" onClick={logout}>
            ログアウト
          </button>
        </div>
      </header>
      <section className="panel composer">
        <p className="eyebrow">NEW TASK</p>
        <h2>タスクを追加</h2>
        <form onSubmit={createTodo}>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="例：IAMのポリシーを復習"
          />
          <select value={goalId} onChange={(event) => setGoalId(event.target.value)} required>
            <option value="">目標を選択</option>
            {goals.map((goal) => (
              <option key={goal.id} value={goal.id}>
                {goal.name}
              </option>
            ))}
          </select>
          <button className="button primary" type="submit">
            タスクを作成
          </button>
        </form>
      </section>
      <section className="panel goal-panel">
        <p className="eyebrow">GOALS</p>
        <h2>目標を管理</h2>
        <form onSubmit={createGoal} className="goal-form">
          <input
            aria-label="目標名"
            value={goalForm.name}
            onChange={(event) => setGoalForm({ ...goalForm, name: event.target.value })}
            placeholder="目標名"
          />
          <input
            aria-label="色"
            type="color"
            value={goalForm.color}
            onChange={(event) => setGoalForm({ ...goalForm, color: event.target.value })}
          />
          <input
            aria-label="開始日"
            type="date"
            value={goalForm.startDate}
            onChange={(event) => setGoalForm({ ...goalForm, startDate: event.target.value })}
          />
          <input
            aria-label="期限"
            type="date"
            value={goalForm.dueDate}
            onChange={(event) => setGoalForm({ ...goalForm, dueDate: event.target.value })}
          />
          <button className="button primary" type="submit">
            目標を作成
          </button>
        </form>
        <div className="goal-list">
          {goals.map((goal) => (
            <span key={goal.id}>
              <button
                className="goal-chip"
                style={{ borderColor: goal.color }}
                type="button"
                onClick={() => setGoalId(String(goal.id))}
              >
                {goal.name}
              </button>
              <button type="button" className="button secondary" onClick={() => editGoal(goal)}>
                編集
              </button>
              <button type="button" className="button secondary" onClick={() => deleteGoal(goal)}>
                削除
              </button>
            </span>
          ))}
        </div>
      </section>
      <section className="panel list-panel">
        <div className="list-header">
          <div>
            <p className="eyebrow">YOUR LIST</p>
            <h2>タスクボード</h2>
          </div>
          <button className="button primary" type="button" onClick={recordCompleted}>
            完了を記録
          </button>
        </div>
        <div id="todo-list" className="todo-list">
          {todos.map((todo) => (
            <article
              className="todo"
              key={todo.id}
              draggable
              onDragStart={() => setDraggedTodo(todo)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={() => {
                if (draggedTodo && draggedTodo.id !== todo.id && draggedTodo.status === todo.status)
                  reorderTodo(draggedTodo, todo.id);
              }}
            >
              <strong>{todo.title}</strong>
              <small>{goals.find((goal) => goal.id === todo.goalId)?.name || '目標なし'}</small>
              <div className="todo-actions">
                <button type="button" className="button secondary" onClick={() => editTodo(todo)}>
                  編集
                </button>
                <button type="button" className="button secondary" onClick={() => deleteTodo(todo)}>
                  削除
                </button>
                {todo.status !== 'completed' && (
                  <button
                    type="button"
                    className="button secondary"
                    onClick={() =>
                      updateTodo(todo, todo.status === 'not_started' ? 'in_progress' : 'completed')
                    }
                  >
                    状態変更
                  </button>
                )}
                {todo.completedOn && (
                  <button
                    type="button"
                    className="button secondary"
                    onClick={() => editCompletion(todo)}
                  >
                    記録を編集
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
        <p id="message" role="status">
          {message}
        </p>
      </section>
      <section className="panel calendar-panel">
        <div className="list-header">
          <div>
            <p className="eyebrow">CALENDAR</p>
            <h2>活動カレンダー</h2>
          </div>
          <input type="month" value={month} onChange={(event) => setMonth(event.target.value)} />
        </div>
        <div className="calendar-events">
          {calendar.events?.length ? (
            calendar.events.map((event, index) => (
              <div className="calendar-event" key={`${event.date}-${index}`}>
                <time>{event.date}</time>
                <span>{event.title}</span>
              </div>
            ))
          ) : (
            <p>この月の完了記録はありません。</p>
          )}
        </div>
      </section>
    </main>
  );
}

export default App;
