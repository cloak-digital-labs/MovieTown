import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await api.get('/auth/me');
      setUser(data?.user || null);
      return data?.user || null;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Refresh auth state so admin-controlled flags (like ad bypass) apply
  // without requiring logout.
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onFocus = () => {
      if (document.visibilityState && document.visibilityState !== 'visible') return;
      refresh();
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    window.addEventListener('focus', onFocus);
    window.addEventListener('pageshow', onFocus);
    document.addEventListener('visibilitychange', onVisible);
    const timer = window.setInterval(() => {
      if (!document.visibilityState || document.visibilityState === 'visible') refresh();
    }, 30000);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('pageshow', onFocus);
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(timer);
    };
  }, [refresh]);

  const login = useCallback(async (email, password) => {
    const data = await api.post('/auth/login', { email, password });
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (name, email, password) => {
    const data = await api.post('/auth/register', { name, email, password });
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setUser(null);
    }
  }, []);

  const logoutAll = useCallback(async () => {
    try {
      await api.post('/auth/logout-all');
    } finally {
      setUser(null);
    }
  }, []);

  const updateProfile = useCallback(async (data) => {
    const result = await api.patch('/auth/profile', data);
    setUser(result.user);
    return result.user;
  }, []);

  const value = useMemo(() => ({
    user,
    loading,
    refresh,
    login,
    register,
    logout,
    logoutAll,
    updateProfile,
  }), [user, loading, refresh, login, register, logout, logoutAll, updateProfile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}

export function useAdsEnabled() {
  const { user, loading } = useAuth();
  // While auth state is resolving, avoid flashing ads to admin/bypass users.
  if (loading) return false;
  if (!user) return true;
  if (user.role === 'admin') return false;
  if (user.adBypass) return false;
  return true;
}
