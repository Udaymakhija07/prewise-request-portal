'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User } from '@/lib/types';

interface Toast {
  id: number;
  tone: 'ok' | 'danger' | 'warn';
  message: string;
}

interface PortalContextValue {
  actor: User | null;
  users: User[];
  storageMode: 'memory' | 'postgres';
  loadingSession: boolean;
  theme: 'light' | 'dark';
  textScale: 90 | 100 | 110;
  setTheme: (t: 'light' | 'dark') => void;
  setTextScale: (s: 90 | 100 | 110) => void;
  switchUser: (userId: string) => Promise<void>;
  refreshSession: () => Promise<void>;
  notify: (message: string, tone?: Toast['tone']) => void;
  dataVersion: number;
  bumpData: () => void;
}

const PortalContext = createContext<PortalContextValue | null>(null);

export function PortalProvider({ children }: { children: ReactNode }) {
  const [actor, setActor] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [storageMode, setStorageMode] = useState<'memory' | 'postgres'>('memory');
  const [loadingSession, setLoadingSession] = useState(true);
  const [theme, setThemeState] = useState<'light' | 'dark'>('light');
  const [textScale, setTextScaleState] = useState<90 | 100 | 110>(100);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [dataVersion, setDataVersion] = useState(0);

  const notify = useCallback((message: string, tone: Toast['tone'] = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, tone, message }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4000);
  }, []);

  const bumpData = useCallback(() => setDataVersion((v) => v + 1), []);

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch('/api/session', { cache: 'no-store' });
      const json = (await res.json()) as { actor: User | null; users: User[]; storageMode: 'memory' | 'postgres' };
      setActor(json.actor);
      setUsers(json.users ?? []);
      setStorageMode(json.storageMode ?? 'memory');
    } finally {
      setLoadingSession(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
    const savedTheme = localStorage.getItem('prewise-theme');
    if (savedTheme === 'dark' || savedTheme === 'light') setThemeState(savedTheme);
    const savedScale = Number(localStorage.getItem('prewise-scale'));
    if (savedScale === 90 || savedScale === 100 || savedScale === 110) setTextScaleState(savedScale);
  }, [refreshSession]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('prewise-theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.style.setProperty('--text-scale', `${textScale}%`);
    localStorage.setItem('prewise-scale', String(textScale));
  }, [textScale]);

  const switchUser = useCallback(
    async (userId: string) => {
      const res = await fetch('/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
      const json = (await res.json()) as { actor?: User; error?: { message: string } };
      if (!res.ok || !json.actor) {
        notify(json.error?.message ?? 'Failed to switch persona.', 'danger');
        return;
      }
      setActor(json.actor);
      bumpData();
      notify(`Switched active user to ${json.actor.name} (${json.actor.role}).`, 'ok');
    },
    [bumpData, notify],
  );

  return (
    <PortalContext.Provider
      value={{
        actor,
        users,
        storageMode,
        loadingSession,
        theme,
        textScale,
        setTheme: setThemeState,
        setTextScale: setTextScaleState,
        switchUser,
        refreshSession,
        notify,
        dataVersion,
        bumpData,
      }}
    >
      {children}
      {toasts.length > 0 && (
        <div className="fixed right-4 bottom-4 z-50 flex max-w-sm flex-col gap-2">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`rounded-lg border px-4 py-2.5 text-sm font-medium shadow-md ${
                t.tone === 'ok'
                  ? 'border-ok bg-ok-soft text-ok'
                  : t.tone === 'warn'
                    ? 'border-gold bg-gold-soft text-gold-ink'
                    : 'border-danger bg-danger-soft text-danger'
              }`}
            >
              {t.message}
            </div>
          ))}
        </div>
      )}
    </PortalContext.Provider>
  );
}

export function usePortal() {
  const ctx = useContext(PortalContext);
  if (!ctx) throw new Error('usePortal must be used inside PortalProvider');
  return ctx;
}
