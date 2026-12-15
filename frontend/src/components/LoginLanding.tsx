import { useState } from 'react';
import DesignIcon from './DesignIcon';
import ThemeToggle from './ThemeToggle';
import goalLight from '../assets/guide/goal-light.svg';
import goalDark from '../assets/guide/goal-dark.svg';
import tasksLight from '../assets/guide/tasks-light.svg';
import tasksDark from '../assets/guide/tasks-dark.svg';
import boardLight from '../assets/guide/board-light.svg';
import boardDark from '../assets/guide/board-dark.svg';
import calendarLight from '../assets/guide/calendar-light.svg';
import calendarDark from '../assets/guide/calendar-dark.svg';
import './login-landing.css';

const steps = [
  {
    id: 'goal',
    title: '目標を作る',
    images: { light: goalLight, dark: goalDark },
    alt: '目標「サイト制作」に色と開始日、期限を設定した作成画面',
    caption: '開始日や期限はあとから変更できます。',
  },
  {
    id: 'tasks',
    title: 'タスクに分ける',
    images: { light: tasksLight, dark: tasksDark },
    alt: '目標「サイト制作」に「写真を選定」というタスクを追加する画面',
    caption: '写真選びに時間がかかりそうなので、期限を12/26から12/28に変更。',
  },
  {
    id: 'board',
    title: '進み具合を管理する',
    images: { light: boardLight, dark: boardDark },
    alt: 'タスクを未着手、進行中、完了の3列に分けたタスクボード',
    caption: '終わったタスクを「完了」に移し、「まとめて記録」を押します。',
  },
  {
    id: 'calendar',
    title: 'カレンダーで確認する',
    images: { light: calendarLight, dark: calendarDark },
    alt: '活動カレンダーの例。サイト制作の「構成を決定」は完了、「ページを制作」は進行中、「写真を選定」は未着手',
    caption: '色の帯で目標の期間を、マークで各タスクの進み具合を確認できます。',
  },
];

function UsageGuide({ theme }: { theme: 'light' | 'dark' }) {
  const [{ index, previous, direction }, setSlide] = useState({
    index: 0,
    previous: -1,
    direction: 'next',
  });

  function move(delta: number) {
    if (!delta) return;
    setSlide({
      index: (index + delta + steps.length) % steps.length,
      previous: index,
      direction: delta > 0 ? 'next' : 'previous',
    });
  }

  return (
    <section className="landing-intro" aria-labelledby="guide-title">
      <h1 id="guide-title">やることボードの使い方</h1>
      <div className="guide-stage" data-direction={direction} aria-live="polite" aria-atomic="true">
        {steps.map((step, i) => (
          <figure
            key={step.id}
            className={`guide-slide guide-${step.id}`}
            aria-hidden={index !== i}
            data-motion={
              previous === -1
                ? undefined
                : index === i
                  ? 'enter'
                  : previous === i
                    ? 'leave'
                    : undefined
            }
          >
            <div className="guide-art">
              <img src={step.images[theme]} alt={step.alt} loading="lazy" />
              {step.id === 'calendar' && <span className="guide-markers" aria-hidden="true" />}
            </div>
            <figcaption>{step.caption}</figcaption>
          </figure>
        ))}
      </div>
      <div className="guide-controls" role="group" aria-label="使い方のステップ">
        <button type="button" className="icon-button" aria-label="前へ" onClick={() => move(-1)}>
          <DesignIcon name="previous" />
        </button>
        {steps.map(({ id, title }, i) => (
          <button
            key={id}
            type="button"
            className="button"
            aria-current={index === i ? 'step' : undefined}
            onClick={() => move(i - index)}
          >
            {i + 1} {title}
          </button>
        ))}
        <button type="button" className="icon-button" aria-label="次へ" onClick={() => move(1)}>
          <DesignIcon name="next" />
        </button>
      </div>
    </section>
  );
}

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
      <UsageGuide theme={theme} />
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
