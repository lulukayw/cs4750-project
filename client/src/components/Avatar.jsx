// Initials in a circle (no profile photos in the schema)
export default function Avatar({ user, small }) {
  const initials = `${user.first_name?.[0] ?? ''}${user.last_name?.[0] ?? ''}`.toUpperCase();
  return <span className={`avatar${small ? ' avatar-sm' : ''}`} aria-hidden="true">{initials}</span>;
}
