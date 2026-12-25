export interface TelegramWebApp {
  initData: string;
  initDataUnsafe?: {
    user?: {
      id: number;
      first_name?: string;
      last_name?: string;
      username?: string;
      photo_url?: string;
    };
  };
  ready: () => void;
  expand: () => void;
  disableVerticalSwipes?: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  setBottomBarColor?: (color: string) => void;
  openLink?: (url: string) => void;
  MainButton?: {
    text: string;
    color?: string;
    textColor?: string;
    show: () => void;
    hide: () => void;
    enable: () => void;
    disable: () => void;
    showProgress: (leaveActive?: boolean) => void;
    hideProgress: () => void;
    onClick: (cb: () => void) => void;
    offClick: (cb: () => void) => void;
    setParams: (params: { text?: string; color?: string; text_color?: string; is_active?: boolean; is_visible?: boolean }) => void;
  };
  BackButton?: {
    show: () => void;
    hide: () => void;
    onClick: (cb: () => void) => void;
    offClick: (cb: () => void) => void;
  };
  HapticFeedback?: {
    impactOccurred: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void;
    notificationOccurred: (type: 'error' | 'success' | 'warning') => void;
    selectionChanged: () => void;
  };
  Serverless?: {
    call: (
      name: string,
      payload: Record<string, unknown>,
      cb: (err: { message?: string; type?: string; parameters?: Record<string, unknown> } | null, result?: unknown) => void,
    ) => void;
  };
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebApp;
    };
  }
}

export function getTg(): TelegramWebApp | null {
  return typeof window !== 'undefined' ? window.Telegram?.WebApp ?? null : null;
}

export function initTelegramWebApp() {
  const tg = getTg();
  if (!tg) return;
  try {
    tg.ready();
    tg.expand();
    tg.disableVerticalSwipes?.();
    tg.setHeaderColor?.('#070706');
    tg.setBackgroundColor?.('#070706');
    tg.setBottomBarColor?.('#070706');
  } catch {
    // Running outside Telegram client.
  }
}

export const haptics = {
  impact(style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft' = 'light') {
    try {
      getTg()?.HapticFeedback?.impactOccurred(style);
    } catch {
      // Safe fallback outside Telegram.
    }
  },
  notify(type: 'error' | 'success' | 'warning') {
    try {
      getTg()?.HapticFeedback?.notificationOccurred(type);
    } catch {
      // Safe fallback outside Telegram.
    }
  },
  selection() {
    try {
      getTg()?.HapticFeedback?.selectionChanged();
    } catch {
      // Safe fallback outside Telegram.
    }
  },
};

export async function callEndpoint<T>(name: string, payload: Record<string, unknown> = {}): Promise<T> {
  const tg = getTg();
  const initData = tg?.initData || '';
  if (!initData) {
    throw new Error('Откройте приложение внутри Telegram для доступа к серверным данным.');
  }
  const res = await fetch(`/studio-api/${encodeURIComponent(name)}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Telegram-Init-Data': initData,
    },
    body: JSON.stringify(payload || {}),
  });
  const data = (await res.json().catch(() => null)) as { ok?: boolean; result?: T; error?: string } | null;
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || `Ошибка сервера (HTTP ${res.status})`);
  }
  return data.result as T;
}

export function isInsideTelegram(): boolean {
  const tg = getTg();
  return Boolean(tg && tg.initData);
}

export function openExternal(url: string) {
  const tg = getTg();
  if (tg?.openLink) tg.openLink(url);
  else window.open(url, '_blank', 'noopener,noreferrer');
}

export function formatRub(val: number): string {
  return `${Math.round(val || 0).toLocaleString('ru-RU')} ₽`;
}
