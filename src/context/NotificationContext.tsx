import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import { sanitizeUserErrorMessage } from '../utils/apiError';

export type NotificationType = 'success' | 'error' | 'warning' | 'info';

export interface NotificationItem {
  id: string;
  type: NotificationType;
  title?: string;
  message: string;
}

export interface NotifyOptions {
  type: NotificationType;
  title?: string;
  message: string;
  durationMs?: number;
}

interface NotificationContextValue {
  notify: (options: NotifyOptions) => void;
  notifySuccess: (message: string, title?: string) => void;
  notifyError: (message: string, title?: string) => void;
  notifyWarning: (message: string, title?: string) => void;
  notifyInfo: (message: string, title?: string) => void;
  dismiss: (id: string) => void;
}

const NotificationContext = createContext<NotificationContextValue | undefined>(undefined);

/**
 * Pure helper to build a sanitized notification item.
 */
export function createNotificationItem(
  options: NotifyOptions,
  id: string
): NotificationItem {
  const fallbackByType: Record<NotificationType, string> = {
    success: 'Operation completed successfully.',
    error: 'Something went wrong. Please try again.',
    warning: 'Please check your input and try again.',
    info: 'Update received.',
  };

  const safeMessage =
    options.type === 'error'
      ? sanitizeUserErrorMessage(options.message, fallbackByType.error)
      : sanitizeUserErrorMessage(options.message, fallbackByType[options.type]);

  const safeTitle = options.title
    ? sanitizeUserErrorMessage(options.title, '')
    : undefined;

  return {
    id,
    type: options.type,
    title: safeTitle || undefined,
    message: safeMessage,
  };
}

/**
 * Pure helper that prevents duplicate active notifications with the same type and message.
 */
export function dedupeNotifications(
  existing: NotificationItem[],
  incoming: NotificationItem,
  maxItems: number = 4
): { items: NotificationItem[]; added: boolean } {
  const isDuplicate = existing.some(
    (item) => item.type === incoming.type && item.message === incoming.message
  );
  if (isDuplicate) {
    return { items: existing, added: false };
  }
  const next = [...existing, incoming];
  return {
    items: next.length > maxItems ? next.slice(next.length - maxItems) : next,
    added: true,
  };
}

const STYLE_BY_TYPE: Record<
  NotificationType,
  { container: string; icon: React.ReactNode; role: 'alert' | 'status' }
> = {
  success: {
    container: 'bg-slate-900/95 border-emerald-500/40 text-emerald-100',
    icon: <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />,
    role: 'status',
  },
  error: {
    container: 'bg-slate-900/95 border-red-500/40 text-red-100',
    icon: <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />,
    role: 'alert',
  },
  warning: {
    container: 'bg-slate-900/95 border-amber-500/40 text-amber-100',
    icon: <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />,
    role: 'status',
  },
  info: {
    container: 'bg-slate-900/95 border-purple-500/40 text-slate-100',
    icon: <Info className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />,
    role: 'status',
  },
};

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const dismiss = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((timer) => clearTimeout(timer));
      timersRef.current.clear();
    };
  }, []);

  const notify = useCallback(
    (options: NotifyOptions) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const item = createNotificationItem(options, id);
      const durationMs = options.durationMs ?? 5000;

      setItems((prev) => {
        const result = dedupeNotifications(prev, item);
        if (result.added && durationMs > 0) {
          const timer = setTimeout(() => {
            timersRef.current.delete(id);
            setItems((current) => current.filter((n) => n.id !== id));
          }, durationMs);
          timersRef.current.set(id, timer);
        }
        return result.items;
      });
    },
    []
  );

  const notifySuccess = useCallback(
    (message: string, title?: string) => notify({ type: 'success', message, title }),
    [notify]
  );
  const notifyError = useCallback(
    (message: string, title?: string) => notify({ type: 'error', message, title }),
    [notify]
  );
  const notifyWarning = useCallback(
    (message: string, title?: string) => notify({ type: 'warning', message, title }),
    [notify]
  );
  const notifyInfo = useCallback(
    (message: string, title?: string) => notify({ type: 'info', message, title }),
    [notify]
  );

  return (
    <NotificationContext.Provider
      value={{ notify, notifySuccess, notifyError, notifyWarning, notifyInfo, dismiss }}
    >
      {children}

      {/* Accessible Global Notification Stack */}
      <div
        aria-live="polite"
        aria-relevant="additions text"
        className="fixed top-4 right-4 sm:top-20 sm:right-6 z-50 flex flex-col gap-2.5 w-[calc(100%-2rem)] max-w-sm pointer-events-none"
      >
        {items.map((item) => {
          const style = STYLE_BY_TYPE[item.type];
          return (
            <div
              key={item.id}
              role={style.role}
              className={`pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-xl border shadow-2xl backdrop-blur-md transition-all ${style.container}`}
            >
              {style.icon}
              <div className="flex-1 min-w-0">
                {item.title && (
                  <p className="text-xs font-semibold text-white mb-0.5">{item.title}</p>
                )}
                <p className="text-xs leading-relaxed opacity-95 break-words">{item.message}</p>
              </div>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="Dismiss notification"
                className="text-slate-400 hover:text-white p-0.5 rounded transition-colors shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </NotificationContext.Provider>
  );
};

export function useNotification(): NotificationContextValue {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotification must be used within a NotificationProvider');
  }
  return ctx;
}
