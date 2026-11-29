import { useAuth } from '../auth/AuthContext.jsx';

// Placeholder until the My Tasks dashboard is built
export default function Home() {
  const { user, logout } = useAuth();

  return (
    <div className="home-placeholder">
      <header>
        <h1>Hi, {user.first_name}</h1>
        <button className="btn-secondary" onClick={logout}>Log out</button>
      </header>
      <p>You're logged in as {user.email}. The My Tasks dashboard goes here next.</p>
    </div>
  );
}
