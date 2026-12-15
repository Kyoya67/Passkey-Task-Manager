import { useState } from 'react';
import DesignIcon from './DesignIcon';
import { goalStyle } from '../goalColors';
import type { CalendarEvent, Goal, Todo } from '../types';

function CalendarTask({
  event,
  status,
  onClick,
  onDragStart,
  onDragEnd,
}: {
  event: CalendarEvent;
  status: Todo['status'];
  onClick?: () => void;
  onDragStart: (event: React.DragEvent<HTMLButtonElement>) => void;
  onDragEnd: () => void;
}) {
  const content = (
    <>
      <span
        className={`calendar-event-status calendar-event-status--${status}`}
        role="img"
        aria-label={
          status === 'completed' ? '完了' : status === 'in_progress' ? '進行中' : '未着手'
        }
      >
        {status === 'completed' && <DesignIcon name="check" />}
      </span>
      <span className="calendar-event-title">{event.title}</span>
    </>
  );
  if (!onClick)
    return (
      <span className="calendar-event-link" data-event-type={event.type}>
        {content}
      </span>
    );

  return (
    <button
      type="button"
      className="calendar-event-link"
      data-event-type={event.type}
      title={event.title}
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={onClick}
    >
      {content}
    </button>
  );
}

export default function CalendarPanel({
  month,
  onMonthChange,
  goals = [],
  events = [],
  todos = [],
  onEventClick,
  onEventMove,
  preview = false,
}: {
  month: string;
  onMonthChange?: (month: string) => void;
  goals?: (Omit<Goal, 'id'> & { goalId: number })[];
  events?: CalendarEvent[];
  todos?: Pick<Todo, 'id' | 'status'>[];
  onEventClick?: (event: CalendarEvent) => void;
  onEventMove?: (event: CalendarEvent, date: string) => void;
  preview?: boolean;
}) {
  const [open, setOpen] = useState(true);
  const [draggedEvent, setDraggedEvent] = useState<CalendarEvent | null>(null);
  const [year, m] = month.split('-').map(Number);
  const offset = new Date(Date.UTC(year, m - 1, 1)).getUTCDay(),
    count = new Date(Date.UTC(year, m, 0)).getUTCDate();
  const date = (n) => dateFromParts(year, m - 1, n);
  const now = new Date();
  const currentMonth = dateFromParts(now.getFullYear(), now.getMonth(), 1).slice(0, 7);
  const today = !preview && month === currentMonth ? now.getDate() : 0;
  const shift = (n) => onMonthChange?.(dateFromParts(year, m - 1 + n, 1).slice(0, 7));
  return (
    <section className={preview ? 'calendar-panel calendar-preview' : 'calendar-panel'}>
      <header className="cal-head">
        <h2 className="section-title">
          <DesignIcon name={preview ? 'login-calendar' : 'calendar'} />
          活動カレンダー
          {preview && <small>表示例</small>}
        </h2>
        {preview ? (
          <strong className="preview-month">
            {year}年{m}月
          </strong>
        ) : (
          <>
            <div className="month-nav">
              <button
                className="icon-button"
                type="button"
                aria-label="前月"
                onClick={() => shift(-1)}
              >
                <DesignIcon name="previous" />
              </button>
              <strong>
                {year}年 {m}月
              </strong>
              <button
                className="icon-button"
                type="button"
                aria-label="翌月"
                onClick={() => shift(1)}
              >
                <DesignIcon name="next" />
              </button>
            </div>
            <div className="cal-actions">
              <button
                className="icon-button cal-collapse"
                type="button"
                aria-label="カレンダーを開閉"
                aria-expanded={open}
                onClick={() => setOpen(!open)}
              >
                <DesignIcon name="collapse" />
              </button>
            </div>
          </>
        )}
      </header>
      <div className="calendar-reveal" data-open={open}>
        <div className="calendar-reveal-inner">
          <div className="calendar-scroll">
            <div className="month-grid">
              <div className="weekdays">
                {Array.from('日月火水木金土').map((d) => (
                  <b key={d}>{d}</b>
                ))}
              </div>
              {Array.from({ length: Math.ceil((offset + count) / 7) }, (_, w) => {
                const first = 1 - offset + w * 7;
                const days = Array.from({ length: 7 }, (_, i) => first + i);
                return (
                  <div className="week" key={w}>
                    <div className="day-backgrounds" aria-hidden="true">
                      {days.map((n) => (
                        <span
                          key={n}
                          className={
                            n < 1 || n > count
                              ? 'outside-month'
                              : n > 0 && n === today
                                ? 'today-cell'
                                : undefined
                          }
                        />
                      ))}
                    </div>
                    {draggedEvent && (
                      <div className="calendar-drop-grid">
                        {days.map((n) => {
                          const targetDate = date(n);
                          const goal = goals.find((goal) => goal.goalId === draggedEvent.goalId);
                          if (
                            !goal ||
                            n < 1 ||
                            n > count ||
                            targetDate < goal.startDate ||
                            targetDate > goal.dueDate
                          )
                            return null;
                          return (
                            <div
                              key={n}
                              data-date={targetDate}
                              style={{ gridColumn: n - first + 1 }}
                              onDragOver={(event) => event.preventDefault()}
                              onDrop={(event) => {
                                event.preventDefault();
                                if (targetDate !== draggedEvent.date)
                                  onEventMove?.(draggedEvent, targetDate);
                                setDraggedEvent(null);
                              }}
                            />
                          );
                        })}
                      </div>
                    )}
                    <div className="daynums">
                      {days.map((n) => {
                        const isToday = n > 0 && n === today;
                        return (
                          <div key={n} className={n < 1 || n > count ? 'outside-date' : undefined}>
                            <time dateTime={date(n)} aria-current={isToday ? 'date' : undefined}>
                              {Number(date(n).slice(-2))}
                            </time>
                            {isToday && <small>今日</small>}
                          </div>
                        );
                      })}
                    </div>
                    {goals.map((g) => {
                      const active = days.filter(
                        (n) =>
                          n >= 1 && n <= count && date(n) >= g.startDate && date(n) <= g.dueDate
                      );
                      if (!active.length) return null;
                      return (
                        <div className="lane" key={g.goalId} style={goalStyle(g.color)}>
                          <span
                            title={g.name}
                            className="period"
                            style={{
                              gridColumn: active[0] - first + 1 + ' / span ' + active.length,
                            }}
                          />
                          {active.map((n) => {
                            const matches = events.filter(
                              (e) => e.goalId === g.goalId && e.date === date(n)
                            );
                            return (
                              <span
                                className="calendar-date-target"
                                key={n}
                                style={{ gridColumn: n - first + 1 }}
                              >
                                {matches.map((e) => (
                                  <CalendarTask
                                    key={e.todoId}
                                    event={e}
                                    status={
                                      e.type === 'todo_completed'
                                        ? 'completed'
                                        : (todos.find((todo) => todo.id === e.todoId)?.status ??
                                          e.status ??
                                          'not_started')
                                    }
                                    onDragStart={(dragEvent) => {
                                      setDraggedEvent(e);
                                      dragEvent.dataTransfer.setData(
                                        'text/calendar-event',
                                        String(e.todoId)
                                      );
                                      dragEvent.dataTransfer.effectAllowed = 'move';
                                    }}
                                    onDragEnd={() => setDraggedEvent(null)}
                                    onClick={onEventClick ? () => onEventClick(e) : undefined}
                                  />
                                ))}
                              </span>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      {preview && (
        <ul className="preview-legend">
          {goals.map((goal) => (
            <li key={goal.goalId} style={goalStyle(goal.color)}>
              {goal.name}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function dateFromParts(year: number, month: number, day: number) {
  return new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);
}
