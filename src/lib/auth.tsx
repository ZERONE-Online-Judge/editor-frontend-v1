import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { post, ApiError } from './api';
import { authRequest, AuthRequestTimeoutError } from './authRequest';
import type { User } from './types';
import { AuthContext } from './authContext';
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, applyUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const generation = useRef(0);
  const checkingAccount = useRef(true);
  const setUser = useCallback((value: User | null) => {
    generation.current += 1;
    checkingAccount.current = false;
    applyUser(value);
    setLoading(false);
    setConnectionError(null);
  }, []);
  const retryAuthentication = useCallback(() => {
    generation.current += 1;
    checkingAccount.current = true;
    setLoading(true);
    setConnectionError(null);
    setAttempt((previous) => previous + 1);
  }, []);
  const accountId = user?.account_id;
  const hadAccount = useRef(false);
  useEffect(() => {
    if (
      hadAccount.current &&
      !accountId &&
      window.location.pathname !== '/logout'
    ) {
      const login =
        '/login?' +
        new URLSearchParams({
          next:
            window.location.pathname +
            window.location.search +
            window.location.hash,
        });
      window.dispatchEvent(
        new window.CustomEvent('zoj:session-lost', {
          detail: { onLogin: () => window.location.replace(login) },
        }),
      );
    }
    hadAccount.current = Boolean(accountId);
  }, [accountId]);
  useEffect(() => {
    let active = true;
    const abort = new AbortController();
    const version = generation.current;
    authRequest<User>('/auth/me', abort.signal)
      .then((u) => {
        if (active && version === generation.current) setUser(u);
      })
      .catch((error) => {
        if (!active || version !== generation.current) return;
        if (error instanceof ApiError && error.status === 401) setUser(null);
        else
          setConnectionError(
            error instanceof AuthRequestTimeoutError
              ? error.message
              : '로그인 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.',
          );
      })
      .finally(() => {
        if (active && version === generation.current) {
          checkingAccount.current = false;
          setLoading(false);
        }
      });
    return () => {
      active = false;
      abort.abort();
    };
  }, [attempt, setUser]);
  useEffect(() => {
    let active = true;
    let pending = false;
    let enrollmentRefreshPending = false;
    const abort = new AbortController();
    async function refreshWhenVisible() {
      if (checkingAccount.current || document.hidden || pending) return;
      enrollmentRefreshPending = false;
      const version = generation.current;
      pending = true;
      try {
        const current = await authRequest<User>('/auth/me', abort.signal);
        if (active && version === generation.current) setUser(current);
      } catch (e) {
        if (
          active &&
          version === generation.current &&
          e instanceof ApiError &&
          e.status === 401
        )
          setUser(null);
      } finally {
        pending = false;
        if (active && enrollmentRefreshPending) void refreshWhenVisible();
      }
    }
    function refreshAfterEnrollment() {
      if (checkingAccount.current) {
        retryAuthentication();
        return;
      }
      if (pending) {
        // A request started before enrollment may have the previous identity.
        generation.current += 1;
        enrollmentRefreshPending = true;
        return;
      }
      void refreshWhenVisible();
    }
    function endSession() {
      if (active) setUser(null);
    }
    window.addEventListener('focus', refreshWhenVisible);
    window.addEventListener('zoj:handle-enrolled', refreshAfterEnrollment);
    window.addEventListener('zoj:handle-session-ended', endSession);
    window.addEventListener('zoj:account-suspended', endSession);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    const stream =
      accountId && typeof EventSource !== 'undefined'
        ? new EventSource('/api/auth/session-events')
        : null;
    stream?.addEventListener('session_revoked', (event) => {
      if (active) {
        setUser(null);
        try {
          const data = JSON.parse((event as MessageEvent<string>).data);
          if (data.code === 'account_suspended')
            window.dispatchEvent(
              new CustomEvent('zoj:account-suspended', {
                detail: { reason: data.reason },
              }),
            );
        } catch {
          // Ordinary revoked-session events may have no data.
        }
        void refreshWhenVisible();
      }
    });
    stream?.addEventListener('error', () => {
      void refreshWhenVisible();
    });
    return () => {
      active = false;
      abort.abort();
      window.removeEventListener('focus', refreshWhenVisible);
      window.removeEventListener('zoj:handle-enrolled', refreshAfterEnrollment);
      window.removeEventListener('zoj:handle-session-ended', endSession);
      window.removeEventListener('zoj:account-suspended', endSession);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
      stream?.close();
    };
  }, [accountId, retryAuthentication, setUser]);
  const logout = useCallback(async () => {
    await post('/auth/logout');
    setUser(null);
  }, [setUser]);
  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        connectionError,
        retryAuthentication,
        setUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
