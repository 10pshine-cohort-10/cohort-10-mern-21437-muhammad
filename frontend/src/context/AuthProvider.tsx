import { ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { AuthContext, AuthContextValue } from './authContext';
import { authApi } from '../api/auth';
import { AUTH_EXPIRED_EVENT, tokenStorage } from '../api/client';
import { User } from '../types';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(() => Boolean(tokenStorage.get()));

  // if there's a saved token, check it's still good before showing the app
  useEffect(() => {
    if (!tokenStorage.get()) return;

    authApi
      .me()
      .then((res) => setUser(res.user))
      .catch(() => tokenStorage.clear())
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const onExpired = () => setUser(null);
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await authApi.login(email, password);
    tokenStorage.set(res.token);
    setUser(res.user);
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    const res = await authApi.register(name, email, password);
    tokenStorage.set(res.token);
    setUser(res.user);
  }, []);

  const updateProfile = useCallback(async (name: string, email: string) => {
    const res = await authApi.updateProfile(name, email);
    setUser(res.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // not a big deal if this fails, we clear the session locally anyway
    }
    tokenStorage.clear();
    setUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, loading, login, register, updateProfile, logout }),
    [user, loading, login, register, updateProfile, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
