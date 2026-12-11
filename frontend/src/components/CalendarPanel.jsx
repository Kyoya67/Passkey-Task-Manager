export default function CalendarPanel({ month, onMonthChange, events }) {
  return (
    <section className="panel calendar-panel">
      <div className="list-header">
        <div>
          <p className="eyebrow">CALENDAR</p>
          <h2>活動カレンダー</h2>
        </div>
        <input type="month" value={month} onChange={(event) => onMonthChange(event.target.value)} />
      </div>
      <div className="calendar-events">
        {events?.length ? (
          events.map((event, index) => (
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
  );
}
