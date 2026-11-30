import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext.jsx';

// Only for logged-in users; others are sent to /welcome and returned afterwards
export function RequireAuth() {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/welcome" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

// Only for logged-out users (login, signup); logged-in users go home
export function GuestOnly() {
  const { user } = useAuth();
  if (user) return <Navigate to="/today" replace />;
  return <Outlet />;
}
