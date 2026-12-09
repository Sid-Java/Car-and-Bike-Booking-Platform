import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, session } from '../lib/api';

const AuthContext = createContext(null);
const USER_KEY = 'carbook.user';

const readStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
  } catch {
    return null;
  }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => (session.token ? readStoredUser() : null));
  const [ready, setReady] = useState(!session.token);

  const store = useCallback((u, token) => {
    if (token !== undefined) session.set(token);
    try {
      if (u) localStorage.setItem(USER_KEY, JSON.stringify(u));
      else localStorage.removeItem(USER_KEY);
    } catch {
      /* ignore */
    }
    setUser(u);
  }, []);

  useEffect(() => {
    session.onLost(() => store(null, null));
    if (!session.token) return;
    api
      .get('/auth/me')
      .then(({ data }) => store(data))
      .catch(() => store(null, null))
      .finally(() => setReady(true));
  }, [store]);

  const login = useCallback(
    async (email, password) => {
      const { data } = await api.post('/auth/login', { email, password });
      store(data.user, data.token);
      return data.user;
    },
    [store]
  );

  const register = useCallback(
    async (payload) => {
      const { data } = await api.post('/auth/register', payload);
      store(data.user, data.token);
      return data.user;
    },
    [store]
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      /* clear locally regardless */
    }
    store(null, null);
  }, [store]);

  const value = useMemo(
    () => ({ user, ready, login, register, logout, isAdmin: user?.role === 'admin', updateUser: (u) => store(u) }),
    [user, ready, login, register, logout, store]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
