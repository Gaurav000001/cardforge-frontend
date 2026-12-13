import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { api, refreshOnce, setAccessToken } from "@/lib/api";
import type { Tenant, User } from "@/types/api";

interface Session {
  user: User;
  tenant: Tenant;
}

interface AuthContextValue {
  session: Session | null;
  status: "loading" | "authenticated" | "guest";
  signIn: (email: string, password: string) => Promise<void>;
  completeSignIn: (accessToken: string, session?: Session) => Promise<void>;
  signOut: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<"loading" | "authenticated" | "guest">(
    "loading",
  );

  const loadSession = useCallback(async () => {
    const response = await api.get<{ data: User & { tenant: Tenant } }>(
      "/auth/me",
    );

    const user = response.data.data;

    setSession({ user, tenant: user.tenant });
    setStatus("authenticated");
  }, []);

  const bootstrap = useCallback(async () => {
    try {
      const token = await refreshOnce();
      setAccessToken(token);
      await loadSession();
    } catch {
      setAccessToken(null);
      setSession(null);
      setStatus("guest");
    }
  }, [loadSession]);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    const handleExpired = () => {
      setSession(null);
      setStatus("guest");
    };

    window.addEventListener("auth:expired", handleExpired);

    return () => window.removeEventListener("auth:expired", handleExpired);
  }, []);

  const completeSignIn = useCallback(
    async (token: string, nextSession?: Session) => {
      setAccessToken(token);

      if (nextSession) {
        setSession(nextSession);
        setStatus("authenticated");
        return;
      }

      await loadSession();
    },
    [loadSession],
  );

  const signIn = useCallback(
    async (email: string, password: string) => {
      const response = await api.post<{ data: { accessToken: string } }>(
        "/auth/login",
        { email, password },
      );

      await completeSignIn(response.data.data.accessToken);
    },
    [completeSignIn],
  );

  const signOut = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } finally {
      setAccessToken(null);
      setSession(null);
      setStatus("guest");
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      status,
      signIn,
      completeSignIn,
      signOut,
      refreshSession: loadSession,
    }),
    [session, status, signIn, completeSignIn, signOut, loadSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}

export function canManageTeam(role?: string): boolean {
  return role === "owner" || role === "admin";
}
