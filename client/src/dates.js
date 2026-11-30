function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

// "Today", "Tomorrow", "Yesterday", or "Mon, Dec 1"
export function formatDay(iso) {
  if (!iso) return null;
  const days = Math.round((startOfDay(iso) - startOfDay(new Date())) / 86400000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days === -1) return 'Yesterday';
  return new Date(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

export function isOverdue(iso) {
  return !!iso && startOfDay(iso) < startOfDay(new Date());
}

// "Nov 28"
export function formatShortDate(iso) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// Whole days from today to the given date (negative = past)
export function daysFromToday(iso) {
  return Math.round((startOfDay(iso) - startOfDay(new Date())) / 86400000);
}

// Date -> "YYYY-MM-DD" in local time (the value format of <input type="date">)
export function toDateInput(d) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// "2026-12-01" + "09:30" (or "") -> ISO timestamp; no time means end of that day
export function combineDateTime(date, time) {
  if (!date) return null;
  return new Date(`${date}T${time || '23:59'}`).toISOString();
}
