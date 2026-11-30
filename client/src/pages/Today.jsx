// Placeholder until today's tasks are loaded from the API
export default function Today() {
  const date = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const weekday = new Date().toLocaleDateString('en-US', { weekday: 'long' });

  return (
    <>
      <header className="main-header"><h1>Today</h1></header>
      <h2 className="day-heading">{date} · Today · {weekday}</h2>
      <p className="empty-state">No tasks due today.</p>
    </>
  );
}
