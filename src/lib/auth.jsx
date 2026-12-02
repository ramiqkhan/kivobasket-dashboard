import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, TOKEN_KEY } from '../api/client.js';

const AuthContext = createContext(null);

// Spec "Roles": owner sees everything; manager everything but Settings and admin users;
// packer sees Orders and Order detail and can only move orders through packing.
export const ROLE_ACCESS = {
  owner: ['overview', 'orders', 'products', 'stock', 'catalog', 'promos', 'areas', 'messages', 'settings'],
  manager: ['overview', 'orders', 'products', 'stock', 'catalog', 'promos', 'areas', 'messages'],
  packer: ['orders'],
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) {
      setReady(true);
      return;
    }
    api
      .get('/admin/me')
      .then(setUser)
      .catch(() => localStorage.removeItem(TOKEN_KEY))
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    const onUnauthorized = () => {
      localStorage.removeItem(TOKEN_KEY);
      setUser(null);
    };
    window.addEventListener('kivo:unauthorized', onUnauthorized);
    return () => window.removeEventListener('kivo:unauthorized', onUnauthorized);
  }, []);

  const login = useCallback(async (email, password) => {
    const { token, user: u } = await api.post('/admin/login', { email, password });
    localStorage.setItem(TOKEN_KEY, token);
    setUser(u);
    return u;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }, []);

  const can = useCallback((area) => !!user && ROLE_ACCESS[user.role]?.includes(area), [user]);

  return <AuthContext.Provider value={{ user, ready, login, logout, can }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
