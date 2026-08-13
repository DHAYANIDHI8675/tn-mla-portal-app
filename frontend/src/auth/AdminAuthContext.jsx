import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';

const TOKEN_KEY = 'tnmla_admin_token';
const AdminAuthContext = createContext(null);

export function AdminAuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(Boolean(token));

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setAdmin(null);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return undefined;
    }

    let active = true;
    setLoading(true);
    api.getAdminMe(token)
      .then((profile) => {
        if (active) setAdmin(profile);
      })
      .catch(() => {
        if (active) logout();
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [token, logout]);

  const login = useCallback(async (email, password) => {
    const response = await api.adminLogin(email, password);
    localStorage.setItem(TOKEN_KEY, response.access_token);
    setToken(response.access_token);
    setAdmin(response.admin);
    setLoading(false);
    return response.admin;
  }, []);

  const updateSession = useCallback((response) => {
    if (response?.access_token) {
      localStorage.setItem(TOKEN_KEY, response.access_token);
      setToken(response.access_token);
    }
    if (response?.admin) setAdmin(response.admin);
  }, []);

  const value = useMemo(() => ({
    token,
    admin,
    loading,
    isAuthenticated: Boolean(token && admin),
    login,
    updateSession,
    logout,
  }), [token, admin, loading, login, updateSession, logout]);

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export function useAdminAuth() {
  const context = useContext(AdminAuthContext);
  if (!context) throw new Error('useAdminAuth must be used inside AdminAuthProvider');
  return context;
}
