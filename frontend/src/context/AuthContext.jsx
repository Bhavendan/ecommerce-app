import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthContext } from './authContextValue';
import { setUnauthorizedHandler } from '../services/apiClient';
import { loginUser, registerUser } from '../services/authService';
import {
  clearStoredToken,
  getStoredToken,
  setStoredToken,
} from '../utils/authStorage';
import {
  getTokenRemainingMs,
  isTokenExpired,
  isValidJwtFormat,
  parseTokenSession,
} from '../utils/jwt';

function readInitialAuthState() {
  const storedToken = getStoredToken();
  if (!storedToken) {
    return {
      token: null,
      user: null,
      role: null,
      roleVerified: false,
      sessionError: null,
    };
  }

  if (!isValidJwtFormat(storedToken)) {
    clearStoredToken();
    return {
      token: null,
      user: null,
      role: null,
      roleVerified: false,
      sessionError: 'Your previous session was invalid. Please sign in again.',
    };
  }

  const session = parseTokenSession(storedToken);
  if (!session) {
    clearStoredToken();
    return {
      token: null,
      user: null,
      role: null,
      roleVerified: false,
      sessionError: 'Your previous session was invalid. Please sign in again.',
    };
  }

  if (isTokenExpired(storedToken)) {
    clearStoredToken();
    return {
      token: null,
      user: null,
      role: null,
      roleVerified: false,
      sessionError: 'Your previous session expired. Please sign in again.',
    };
  }

  return {
    token: storedToken,
    user: { email: session.email },
    role: session.role,
    roleVerified: session.roleVerified,
    sessionError: null,
  };
}

export function AuthProvider({ children }) {
  const [authState, setAuthState] = useState(() => {
    const initial = readInitialAuthState();
    return {
      token: initial.token,
      user: initial.user,
      role: initial.role,
      roleVerified: initial.roleVerified,
      sessionMessage: initial.sessionError,
    };
  });

  const logout = useCallback((message = null) => {
    clearStoredToken();
    setAuthState({
      token: null,
      user: null,
      role: null,
      roleVerified: false,
      sessionMessage: typeof message === 'string' ? message : null,
    });
  }, []);

  const clearSessionMessage = useCallback(() => {
    setAuthState((prev) =>
      prev.sessionMessage ? { ...prev, sessionMessage: null } : prev
    );
  }, []);

  useEffect(() => {
    setUnauthorizedHandler((message) => {
      logout(message || 'Your session has expired. Please sign in again.');
    });
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  useEffect(() => {
    if (!authState.token) return undefined;

    const remainingMs = getTokenRemainingMs(authState.token);
    const timeoutId = window.setTimeout(() => {
      logout('Your session has expired. Please sign in again.');
    }, Math.max(0, remainingMs));

    return () => window.clearTimeout(timeoutId);
  }, [authState.token, logout]);

  useEffect(() => {
    const handleStorageSync = (event) => {
      if (event.storageArea !== window.localStorage) return;
      const nextToken = getStoredToken();
      if (!nextToken && authState.token) {
        logout('Your session ended in another window. Please sign in again.');
      }
    };
    window.addEventListener('storage', handleStorageSync);
    return () => window.removeEventListener('storage', handleStorageSync);
  }, [authState.token, logout]);

  const login = useCallback(async ({ email, password }) => {
    const { token, session } = await loginUser({ email, password });
    setStoredToken(token);
    setAuthState({
      token,
      user: { email: session.email },
      role: session.role,
      roleVerified: session.roleVerified,
      sessionMessage: null,
    });
    return {
      user: { email: session.email },
      role: session.role,
      roleVerified: session.roleVerified,
    };
  }, []);

  const register = useCallback(async ({ name, email, password }) => {
    return registerUser({ name, email, password });
  }, []);

  const value = useMemo(() => {
    const isAuthenticated = Boolean(
      authState.token && authState.user && !isTokenExpired(authState.token)
    );
    const isAdmin = Boolean(
      isAuthenticated && authState.roleVerified && authState.role === 'ADMIN'
    );
    const isCustomer = Boolean(
      isAuthenticated && authState.roleVerified && authState.role === 'USER'
    );

    return {
      token: authState.token,
      user: authState.user,
      role: authState.role,
      roleVerified: authState.roleVerified,
      isAuthenticated,
      isAdmin,
      isCustomer,
      isLoading: false,
      sessionMessage: authState.sessionMessage,
      login,
      register,
      logout,
      clearSessionMessage,
    };
  }, [authState, login, register, logout, clearSessionMessage]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
