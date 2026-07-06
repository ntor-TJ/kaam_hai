import type { AuthResult, AuthTokens, User } from "@workspace/api-client-react";
import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import { identify, track } from "@/lib/analytics";
import {
  API_BASE_URL,
  configureApiClient,
  setAccessToken,
  setRefreshHandler,
} from "@/lib/apiClient";
import {
  clearSession,
  loadSession,
  saveSession,
  type Session,
} from "@/lib/tokenStore";

type AuthStatus = "loading" | "authenticated" | "unauthenticated";

interface AuthContextType {
  status: AuthStatus;
  user: User | null;
  /** Persist a fresh session (called after OTP verify). */
  login: (result: AuthResult) => Promise<void>;
  /** Revoke the refresh token and clear local session. */
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

const refreshUrl = () => `${API_BASE_URL ?? ""}/api/auth/refresh`;
const logoutUrl = () => `${API_BASE_URL ?? ""}/api/auth/logout`;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<User | null>(null);
  const refreshTokenRef = useRef<string | null>(null);
  // Single-flight guard so parallel 401s trigger only one refresh.
  const inFlightRefresh = useRef<Promise<string | null> | null>(null);

  const applySession = (session: Session) => {
    refreshTokenRef.current = session.refreshToken;
    setAccessToken(session.accessToken);
    setUser(session.user);
  };

  const doRefresh = async (): Promise<string | null> => {
    const token = refreshTokenRef.current;
    if (!token) return null;
    try {
      const res = await fetch(refreshUrl(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: token }),
      });
      if (!res.ok) throw new Error(`refresh ${res.status}`);
      const tokens = (await res.json()) as AuthTokens;
      const current = user;
      if (!current) throw new Error("no user in session");
      const next: Session = {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        user: current,
      };
      await saveSession(next);
      applySession(next);
      return tokens.accessToken;
    } catch {
      await clearSession();
      setAccessToken(null);
      refreshTokenRef.current = null;
      setUser(null);
      setStatus("unauthenticated");
      return null;
    }
  };

  // Configure the API client + register a single-flight refresh handler once.
  useEffect(() => {
    configureApiClient();
    setRefreshHandler(() => {
      if (!inFlightRefresh.current) {
        inFlightRefresh.current = doRefresh().finally(() => {
          inFlightRefresh.current = null;
        });
      }
      return inFlightRefresh.current;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Bootstrap from persisted session on mount.
  useEffect(() => {
    (async () => {
      const session = await loadSession();
      if (session) {
        applySession(session);
        setStatus("authenticated");
      } else {
        setStatus("unauthenticated");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const login = async (result: AuthResult) => {
    const session: Session = {
      accessToken: result.tokens.accessToken,
      refreshToken: result.tokens.refreshToken,
      user: result.user,
    };
    await saveSession(session);
    applySession(session);
    setStatus("authenticated");
    identify(result.user.id);
    track("signed_in", { role: result.user.role, isNewUser: result.isNewUser });
  };

  const logout = async () => {
    const token = refreshTokenRef.current;
    if (token) {
      // Best-effort server-side revocation; ignore failures.
      try {
        await fetch(logoutUrl(), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refreshToken: token }),
        });
      } catch {}
    }
    await clearSession();
    setAccessToken(null);
    refreshTokenRef.current = null;
    setUser(null);
    setStatus("unauthenticated");
    identify(null);
  };

  return (
    <AuthContext.Provider value={{ status, user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
