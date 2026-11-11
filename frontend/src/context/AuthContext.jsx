import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authService } from '../services/authService';
import { tokenStore } from '../services/api';
import { googleSignOutHint } from '../components/common/GoogleButton';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!tokenStore.get());

  useEffect(() => {
    if (!tokenStore.get()) return;
    authService.me().then(setUser).catch(() => tokenStore.set(null)).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const onExpired = () => { tokenStore.set(null); setUser(null); };
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, []);

  const finish = ({ token, user: u }) => { tokenStore.set(token); setUser(u); return u; };
  const login = useCallback((email, password) => authService.login(email, password).then(finish), []);
  const register = useCallback((name, email, password) => authService.register(name, email, password).then(finish), []);
  const loginWithGoogle = useCallback((credential) => authService.google(credential).then(finish), []);
  const replaceToken = useCallback((token) => tokenStore.set(token), []);
  const logout = useCallback(async () => {
    try { await authService.logout(); } catch { /* token may already be invalid */ }
    googleSignOutHint();
    tokenStore.set(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, setUser, loading, login, register, loginWithGoogle, logout, replaceToken }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
