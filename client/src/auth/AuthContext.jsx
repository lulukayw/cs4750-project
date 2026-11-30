import { createContext, useContext, useState } from 'react';
import { api } from '../api.js';

const AuthContext = createContext(null);

// The logged-in user lives only in React state, so refreshing the page logs you out
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);

  async function login(email, password) {
    const data = await api('/auth/login', { method: 'POST', body: { email, password } });
    setUser(data.user);
  }

  async function signup(fields) {
    const data = await api('/auth/signup', { method: 'POST', body: fields });
    setUser(data.user);
  }

  function logout() {
    setUser(null);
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
