import { useState } from 'react';

function CalendarTask({ event, onClick, onDragStart }) {
  return (
    <button
      type="button"
      className="calendar-event-link"
      draggable
      onDragStart={(dragEvent) => onDragStart(dragEvent, event)}
      onClick={onClick}
    >
      {event.title}
    </button>
  );
}

export default function CalendarPanel({
  month,
  onMonthChange,
  goals = [],
  events = [],
  onEventClick,
  onEventMove,
}) {
  const [open, setOpen] = useState(true);
  const [year, m] = month.split('-').map(Number);
  const offset = new Date(Date.UTC(year, m - 1, 1)).getUTCDay(),
    count = new Date(Date.UTC(year, m, 0)).getUTCDate();
  const date = (n) => new Date(Date.UTC(year, m - 1, n)).toISOString().slice(0, 10);
  const shift = (n) =>
    onMonthChange(new Date(Date.UTC(year, m - 1 + n, 1)).toISOString().slice(0, 7));
  return (
    <section className="panel calendar-panel">
      <header className="cal-head">
        <div>
          <p className="eyebrow">YOUR CALENDAR</p>
          <h2>活動カレンダー</h2>
        </div>
        <div className="month-nav">
          <button aria-label="前月" onClick={() => shift(-1)}>
            ‹
          </button>
          <strong>
            {year}年{m}月
          </strong>
          <button aria-label="翌月" onClick={() => shift(1)}>
            ›
          </button>
        </div>
        <button aria-label="カレンダーを開閉" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? '⌃' : '⌄'}
        </button>
      </header>
      {open && (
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
                  <div className="daynums">
                    {days.map((n) => (
                      <b key={n}>{n >= 1 && n <= count ? n : ''}</b>
                    ))}
                  </div>
                  {goals.map((g) => {
                    const active = days.filter(
                      (n) => n >= 1 && n <= count && date(n) >= g.startDate && date(n) <= g.dueDate
                    );
                    if (!active.length) return null;
                    return (
                      <div className="lane" key={g.goalId} style={{ '--goal': g.color }}>
                        <span
                          title={g.name}
                          className="period"
                          style={{ gridColumn: active[0] - first + 1 + ' / span ' + active.length }}
                        />
                        {active.map((n) => {
                          const matches = events.filter(
                            (e) => e.goalId === g.goalId && e.date === date(n)
                          );
                          return (
                            <span
                              className={`calendar-date-target${matches.length ? ' has-events' : ''}`}
                              key={n}
                              style={{ gridColumn: n - first + 1 }}
                              onDragOver={(event) => event.preventDefault()}
                              onDrop={() => onEventMove?.(date(n))}
                            >
                              {matches.map((e) => (
                                <CalendarTask
                                  key={`${e.todoId ?? e.title}-${e.date}`}
                                  event={e}
                                  onDragStart={(dragEvent, draggedEvent) => {
                                    window.__draggedCalendarEvent = draggedEvent;
                                    dragEvent.dataTransfer.setData(
                                      'text/calendar-event',
                                      String(draggedEvent.todoId)
                                    );
                                  }}
                                  onClick={() => onEventClick?.(e)}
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
      )}
    </section>
  );
}
