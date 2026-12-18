'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { NotificationItem, User } from '@/lib/types';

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
  classicMode: boolean;
  textScale: number;
  setTheme: (t: 'light' | 'dark') => void;
  setClassicMode: (c: boolean) => void;
  setTextScale: (s: number) => void;
  stepTextScale: (delta: number) => void;
  switchUser: (userId: string) => Promise<void>;
  refreshSession: () => Promise<void>;
  notifications: NotificationItem[];
  unreadCount: number;
  markNotificationsRead: (ids: string[]) => Promise<void>;
  notify: (message: string, tone?: Toast['tone']) => void;
  dataVersion: number;
  bumpData: () => void;
}

const PortalContext = createContext<PortalContextValue | null>(null);

const DEFAULT_TEXT_SCALE = 170;
const MIN_TEXT_SCALE = 130;
const MAX_TEXT_SCALE = 220;

export function PortalProvider({ children }: { children: ReactNode }) {
  const [actor, setActor] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [storageMode, setStorageMode] = useState<'memory' | 'postgres'>('memory');
  const [loadingSession, setLoadingSession] = useState(true);
  const [theme, setThemeState] = useState<'light' | 'dark'>('dark');
  const [classicMode, setClassicModeState] = useState(false);
  const [textScale, setTextScaleState] = useState<number>(DEFAULT_TEXT_SCALE);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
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
      const [sessRes, notifRes] = await Promise.all([
        fetch('/api/session', { cache: 'no-store' }),
        fetch('/api/notifications', { cache: 'no-store' }),
      ]);
      const json = (await sessRes.json()) as { actor: User | null; users: User[]; storageMode: 'memory' | 'postgres' };
      setActor(json.actor);
      setUsers(json.users ?? []);
      setStorageMode(json.storageMode ?? 'memory');
      if (notifRes.ok) {
        const nJson = (await notifRes.json()) as { items?: NotificationItem[]; unreadCount?: number };
        setNotifications(nJson.items ?? []);
        setUnreadCount(nJson.unreadCount ?? 0);
      }
    } finally {
      setLoadingSession(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession, dataVersion]);

  useEffect(() => {
    const savedTheme = localStorage.getItem('prewise-theme-v2');
    if (savedTheme === 'dark' || savedTheme === 'light') setThemeState(savedTheme);
    const savedScale = Number(localStorage.getItem('prewise-scale-v4'));
    if (Number.isFinite(savedScale) && savedScale >= MIN_TEXT_SCALE && savedScale <= MAX_TEXT_SCALE) {
      setTextScaleState(Math.round(savedScale / 10) * 10);
    }
    if (localStorage.getItem('prewise-classic') === 'true') setClassicModeState(true);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('prewise-theme-v2', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.classic = classicMode ? 'true' : 'false';
    localStorage.setItem('prewise-classic', String(classicMode));
  }, [classicMode]);

  useEffect(() => {
    document.documentElement.style.setProperty('--text-scale', `${textScale}%`);
    localStorage.setItem('prewise-scale-v4', String(textScale));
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

  const markNotificationsRead = useCallback(async (ids: string[]) => {
    if (!ids.length) return;
    const res = await fetch('/api/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids }),
    });
    if (res.ok) {
      const json = (await res.json()) as { items?: NotificationItem[]; unreadCount?: number };
      setNotifications(json.items ?? []);
      setUnreadCount(json.unreadCount ?? 0);
    }
  }, []);

  const setTextScale = useCallback((s: number) => {
    const clamped = Math.max(MIN_TEXT_SCALE, Math.min(MAX_TEXT_SCALE, Math.round(s / 10) * 10));
    setTextScaleState(clamped);
  }, []);

  const stepTextScale = useCallback((delta: number) => {
    setTextScaleState((prev) => Math.max(MIN_TEXT_SCALE, Math.min(MAX_TEXT_SCALE, prev + delta)));
  }, []);

  return (
    <PortalContext.Provider
      value={{
        actor,
        users,
        storageMode,
        loadingSession,
        theme,
        classicMode,
        textScale,
        setTheme: setThemeState,
        setClassicMode: setClassicModeState,
        setTextScale,
        stepTextScale,
        switchUser,
        refreshSession,
        notifications,
        unreadCount,
        markNotificationsRead,
        notify,
        dataVersion,
        bumpData,
      }}
    >
      {children}
      {toasts.length > 0 && (
        <div className="no-print fixed right-4 bottom-4 z-50 flex max-w-sm flex-col gap-2">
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
