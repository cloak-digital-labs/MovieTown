import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    try {
      const data = await api('/api/auth/me');
      setUser(data.user);
      return data.user;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { refresh(); }, []);

  const value = useMemo(() => ({
    user, loading, refresh, setUser,
    login: async (credentials) => {
      const data = await api('/api/auth/login', { method: 'POST', body: credentials });
      setUser(data.user);
      return data.user;
    },
    register: async (credentials) => {
      const data = await api('/api/auth/register', { method: 'POST', body: credentials });
      setUser(data.user);
      return data.user;
    },
    logout: async () => {
      await api('/api/auth/logout', { method: 'POST' });
      setUser(null);
    },
  }), [user, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext) || { user: null, loading: false };
}
