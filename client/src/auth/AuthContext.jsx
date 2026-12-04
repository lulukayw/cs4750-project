import { createContext, useContext, useEffect, useState } from 'react';
import { api, setToken, setUnauthorizedHandler } from '../api.js';

const AuthContext = createContext(null);

// The logged-in user and token live only in memory, so refreshing the page logs you out
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);

  function logout() {
    setToken(null);
    setUser(null);
  }

  // An expired or invalid token sends the user back to the login page
  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(null);
  }, []);

  async function login(email, password) {
    const data = await api('/auth/login', { method: 'POST', body: { email, password } });
    setToken(data.token);
    setUser(data.user);
  }

  async function signup(fields) {
    const data = await api('/auth/signup', { method: 'POST', body: fields });
    setToken(data.token);
    setUser(data.user);
  }

  return (
    // updateUser: lets the profile page show edited name/email right away
    <AuthContext.Provider value={{ user, login, signup, logout, updateUser: setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}
