import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { api } from "./api";
import type { SessionUser } from "./api";

type Status = "loading" | "anon" | "in";

type SessionValue = {
  status: Status;
  user: SessionUser | null;
  login: (username: string, password: string, totp?: string) => Promise<SessionUser>;
  logout: () => Promise<void>;
  reload: () => Promise<void>;
  applyUser: (user: SessionUser) => void;
  idleWarning: boolean;
  keepWorking: () => void;
};

const SessionContext = createContext<SessionValue | null>(null);

const ACTIVITY = ["mousedown", "keydown", "wheel", "touchstart"] as const;

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [user, setUser] = useState<SessionUser | null>(null);
  const [idleWarning, setIdleWarning] = useState(false);
  const lastActivity = useRef(Date.now());

  const applyUser = useCallback((next: SessionUser) => {
    setUser(next);
    setStatus("in");
  }, []);

  const reload = useCallback(async () => {
    try {
      const current = await api.auth.me();
      applyUser(current);
    } catch {
      setUser(null);
      setStatus("anon");
    }
  }, [applyUser]);

  useEffect(() => {
    void reload();
  }, [reload]);

  // Session fermée côté serveur (inactivité ou déconnexion administrative).
  useEffect(() => {
    const expired = () => {
      setUser(null);
      setStatus("anon");
      setIdleWarning(false);
    };
    window.addEventListener("regideso:expired", expired);
    return () => window.removeEventListener("regideso:expired", expired);
  }, []);

  // Veille d'inactivité : avertissement une minute avant la fermeture.
  useEffect(() => {
    if (status !== "in" || !user) {
      setIdleWarning(false);
      return;
    }
    lastActivity.current = Date.now();
    const markActivity = () => {
      lastActivity.current = Date.now();
      setIdleWarning((current) => (current ? false : current));
    };
    ACTIVITY.forEach((event) => window.addEventListener(event, markActivity, { passive: true }));

    const idleMs = Math.max(user.idleMinutes, 5) * 60_000;
    const timer = window.setInterval(() => {
      const idle = Date.now() - lastActivity.current;
      if (idle >= idleMs) {
        void api.auth.logout().catch(() => undefined);
        setUser(null);
        setStatus("anon");
        setIdleWarning(false);
      } else if (idle >= idleMs - 60_000) {
        setIdleWarning(true);
      }
    }, 15_000);

    return () => {
      ACTIVITY.forEach((event) => window.removeEventListener(event, markActivity));
      window.clearInterval(timer);
    };
  }, [status, user]);

  const login = useCallback(
    async (username: string, password: string, totp?: string) => {
      const current = await api.auth.login(username, password, totp);
      applyUser(current);
      lastActivity.current = Date.now();
      return current;
    },
    [applyUser],
  );

  const logout = useCallback(async () => {
    try {
      await api.auth.logout();
    } finally {
      setUser(null);
      setStatus("anon");
    }
  }, []);

  const keepWorking = useCallback(() => {
    lastActivity.current = Date.now();
    setIdleWarning(false);
    void api.auth.me().catch(() => undefined);
  }, []);

  const value = useMemo<SessionValue>(
    () => ({ status, user, login, logout, reload, applyUser, idleWarning, keepWorking }),
    [status, user, login, logout, reload, applyUser, idleWarning, keepWorking],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error("useSession doit être utilisé dans un SessionProvider");
  }
  return context;
}
