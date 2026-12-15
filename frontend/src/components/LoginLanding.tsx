import CalendarPanel from './CalendarPanel';
import DesignIcon from './DesignIcon';
import ThemeToggle from './ThemeToggle';
import { goalColors } from '../goalColors';
import type { CalendarEvent } from '../types';
import './login-landing.css';

const exampleGoals = [
  {
    goalId: 1,
    name: '資格の勉強',
    color: goalColors[0].value,
    startDate: '2026-12-01',
    dueDate: '2026-12-20',
  },
  {
    goalId: 2,
    name: 'サイト制作',
    color: goalColors[2].value,
    startDate: '2026-12-06',
    dueDate: '2026-12-30',
  },
  {
    goalId: 3,
    name: '読書',
    color: goalColors[1].value,
    startDate: '2026-12-10',
    dueDate: '2026-12-29',
  },
];
const exampleEvents: CalendarEvent[] = [
  { todoId: 1, goalId: 1, date: '2026-12-03', title: '学習計画を作成', type: 'todo_completed' },
  { todoId: 2, goalId: 1, date: '2026-12-09', title: '問題集を復習', type: 'todo_completed' },
  { todoId: 3, goalId: 2, date: '2026-12-10', title: '構成を決定', type: 'todo_completed' },
  {
    todoId: 4,
    goalId: 2,
    date: '2026-12-15',
    title: 'ページを制作',
    type: 'todo_planned',
    status: 'in_progress',
  },
  { todoId: 5, goalId: 3, date: '2026-12-18', title: '第1章を読む', type: 'todo_completed' },
  {
    todoId: 6,
    goalId: 2,
    date: '2026-12-23',
    title: '写真を選定',
    type: 'todo_planned',
    status: 'in_progress',
  },
  {
    todoId: 7,
    goalId: 3,
    date: '2026-12-28',
    title: '感想を記録',
    type: 'todo_planned',
    status: 'not_started',
  },
];

export default function LoginLanding({
  theme,
  onToggle,
  login,
  register,
  passkeyName,
  setPasskeyName,
  loginMessage,
  registerMessage,
}) {
  return (
    <main className="login-landing">
      <section className="landing-intro">
        <h1>
          毎日の
          <span className="catchphrase-mark">
            「できた」
            <DesignIcon name="underline" />
          </span>
          を、ひと目で。
        </h1>
        <p>
          目標ごとにタスクを整理して、終わったらカレンダーに記録。
          <br />
          いつ、何を進めたかを振り返れます。
        </p>
        <CalendarPanel preview month="2026-12" goals={exampleGoals} events={exampleEvents} />
      </section>
      <section className="landing-auth" aria-labelledby="login-heading">
        <ThemeToggle theme={theme} onToggle={onToggle} />
        <header>
          <h2 className="brand" id="login-heading">
            <DesignIcon name="mark" />
            やることボード
          </h2>
          <p>
            顔認証や指紋認証など、端末のロック解除と
            <br className="desktop-break" />
            同じ方法でログインできます。
          </p>
        </header>
        <button type="button" className="button primary landing-action" onClick={login}>
          <DesignIcon name={theme === 'dark' ? 'fingerprint-dark' : 'fingerprint-light'} />
          パスキーでログイン
        </button>
        {loginMessage && <p role="status">{loginMessage}</p>}
        <div className="auth-divider">または</div>
        <details className="landing-register">
          <summary className="button secondary">
            <DesignIcon name="key" />
            新しいパスキーを登録
          </summary>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              register();
            }}
          >
            <label htmlFor="passkey-name">パスキーの表示名</label>
            <input
              id="passkey-name"
              value={passkeyName}
              maxLength={64}
              required
              onChange={(event) => setPasskeyName(event.target.value)}
              placeholder="例：仕事用のMac"
            />
            <button type="submit" className="button primary landing-action">
              パスキーを登録
            </button>
            {registerMessage && <p role="status">{registerMessage}</p>}
          </form>
        </details>
      </section>
    </main>
  );
}
