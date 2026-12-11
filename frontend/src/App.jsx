import { useEffect, useState } from 'react';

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
  const [message, setMessage] = useState('');

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('todo-theme', theme);
  }, [theme]);

  const load = async () => {
    try {
      const [todoResponse, goalResponse] = await Promise.all([
        request('/todos?limit=100'),
        request('/goals'),
      ]);
      setTodos(todoResponse.todos || []);
      setGoals(goalResponse.goals || []);
    } catch (error) {
      setMessage(`読み込みに失敗しました（${error.message}）。`);
    }
  };

  useEffect(() => {
    load();
  }, []);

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

  return (
    <main className="shell">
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
      <section className="panel list-panel">
        <div className="list-header">
          <div>
            <p className="eyebrow">YOUR LIST</p>
            <h2>タスクボード</h2>
          </div>
        </div>
        <div id="todo-list" className="todo-list">
          {todos.map((todo) => (
            <article className="todo" key={todo.id}>
              <strong>{todo.title}</strong>
              <small>{goals.find((goal) => goal.id === todo.goalId)?.name || '目標なし'}</small>
            </article>
          ))}
        </div>
        <p id="message" role="status">
          {message}
        </p>
      </section>
    </main>
  );
}

export default App;
