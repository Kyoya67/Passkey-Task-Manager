import ThemeToggle from './ThemeToggle';
import lightCalendar from '../assets/calendar-light.png';
import darkCalendar from '../assets/calendar-dark.png';
import './login-landing.css';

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
        <p>
          目標ごとにタスクを整理。終えたタスクを記録すると、
          <br className="desktop-break" />
          カレンダーで日々の進み具合を振り返れます。
        </p>
        <figure>
          <img
            src={theme === 'dark' ? darkCalendar : lightCalendar}
            width="1020"
            height="608"
            alt="活動カレンダーの利用例。資格試験や作品サイトの目標期間を色で分け、問題集の復習やページ制作を完了日に表示しています。"
          />
          <figcaption>活動カレンダーの表示例</figcaption>
        </figure>
      </section>
      <section className="landing-auth" aria-labelledby="login-heading">
        <header>
          <svg className="passkey-icon" aria-hidden="true" viewBox="0 0 32 32" fill="currentColor">
            <circle cx="11" cy="9" r="5" />
            <path d="M2 26v-2a9 9 0 0 1 15-6.7V26Z" />
            <path
              fillRule="evenodd"
              d="M24 5a6 6 0 0 0-2 11.66V25l2 3 3-3-2-2 2-2-2-2v-2.1A6 6 0 0 0 24 5Zm0 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z"
            />
          </svg>
          <h1 id="login-heading">やることボード</h1>
          <ThemeToggle theme={theme} onToggle={onToggle} />
        </header>
        <button type="button" className="landing-action" onClick={login}>
          <svg className="fingerprint-icon" aria-hidden="true" viewBox="0 0 32 32" fill="none">
            <path d="M16 4a9 9 0 0 0-9 9v3" />
            <path d="M16 8a5 5 0 0 0-5 5v5" />
            <path d="M16 12a1 1 0 0 0-1 1v7c0 2-1 4-2 5" />
            <path d="M16 4a9 9 0 0 1 9 9v5c0 3-1 6-3 8" />
            <path d="M16 8a5 5 0 0 1 5 5v5c0 3-1 6-3 8" />
            <path d="M16 12a1 1 0 0 1 1 1v7c0 3 1 5 2 7" />
            <path d="M8 21c0 3-1 5-2 6M24 21c0 2 0 4-1 6" />
          </svg>
          パスキーでログイン
        </button>
        {loginMessage && <p role="status">{loginMessage}</p>}
        <div className="auth-divider">または</div>
        <details className="landing-register">
          <summary>新しいパスキーを登録</summary>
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
            <button type="submit" className="landing-action">
              パスキーを登録
            </button>
            {registerMessage && <p role="status">{registerMessage}</p>}
          </form>
        </details>
      </section>
    </main>
  );
}
