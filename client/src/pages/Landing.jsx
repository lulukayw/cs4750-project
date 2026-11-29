import { Link } from 'react-router-dom';

export default function Landing() {
  return (
    <main className="landing">
      <h1>Choreography</h1>
      <p>A new way to track todos.</p>
      <div className="landing-actions">
        <Link to="/login" className="btn">Login</Link>
        <Link to="/signup" className="btn btn-primary">Sign Up</Link>
      </div>
    </main>
  );
}
