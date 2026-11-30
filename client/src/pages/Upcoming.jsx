// Placeholder until upcoming tasks are loaded from the API
export default function Upcoming() {
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return d;
  });

  return (
    <>
      <header className="main-header"><h1>Upcoming</h1></header>
      <div className="day-columns">
        {days.map((d) => (
          <section className="day-column" key={d.toDateString()}>
            <h2 className="day-heading">
              {d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} ·{' '}
              {d.toLocaleDateString('en-US', { weekday: 'long' })}
            </h2>
            <p className="empty-state">No tasks</p>
          </section>
        ))}
      </div>
    </>
  );
}
