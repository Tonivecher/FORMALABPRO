import { useEffect, useRef, useState } from 'react';
import { Calculator, ExternalLink, Images, Settings, SlidersHorizontal } from 'lucide-react';
import { GalleryTab } from './components/GalleryTab';
import { KpTab } from './components/KpTab';
import { PricesTab } from './components/PricesTab';
import { SettingsTab } from './components/SettingsTab';
import { callEndpoint, haptics, initTelegramWebApp, isInsideTelegram, openExternal } from './lib/telegram';
import type { BootstrapResponse } from './types';

type Tab = 'kp' | 'gallery' | 'prices' | 'settings';

function BrandHeader({ authorized }: { authorized: boolean }) {
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between border-b border-paper/10 bg-ink/85 px-4 py-3 backdrop-blur-xl">
      <div className="flex items-center gap-2.5">
        <svg viewBox="0 0 256 256" fill="none" className="h-8 w-8 rounded-xl border border-brass/30 bg-surface p-1.5 shadow-inner">
          <path fill="#F3EEE5" d="M60 48H208L180 76H88L60 48Z" />
          <path fill="#F3EEE5" d="M48 60L76 88V114H156L128 142H76V208H48V60Z" />
          <path fill="#C5A46D" d="M180 124L208 96V192L192 208H96L124 180H180V124Z" />
        </svg>
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold tracking-[0.14em] text-paper">
            FORMALAB PRO
            {authorized ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-medium tracking-normal text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                AI
              </span>
            ) : null}
          </div>
          <div className="text-[10px] text-brass-bright/90">Studio · Москва, Златоустовская 15А</div>
        </div>
      </div>
      <button
        type="button"
        onClick={() => openExternal('https://formalabpro.tech/')}
        className="inline-flex items-center gap-1 rounded-full border border-paper/15 bg-graphite/70 px-3 py-1.5 text-[11px] font-medium text-paper/85 transition active:scale-95"
      >
        Сайт
        <ExternalLink className="h-3 w-3 text-brass" />
      </button>
    </header>
  );
}

export function App() {
  const [boot, setBoot] = useState<BootstrapResponse | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('kp');
  const [pendingOps, setPendingOps] = useState(0);
  const [toast, setToast] = useState('');
  const [briefName, setBriefName] = useState('');
  const [briefContact, setBriefContact] = useState('');
  const [briefText, setBriefText] = useState('');
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast('');
      toastTimerRef.current = null;
    }, 3200);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    initTelegramWebApp();
    if (!isInsideTelegram()) {
      setError('preview');
      return;
    }
    callEndpoint<BootstrapResponse>('bootstrap', {})
      .then((res) => {
        setBoot(res);
        setPendingOps(res.counts?.pendingOps || 0);
        if (!res.permissions?.kp && res.permissions?.gallery) setTab('gallery');
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Ошибка подключения к серверу FORMALAB'));
  }, []);

  if (error === 'preview') {
    return (
      <div className="min-h-screen text-paper">
        <BrandHeader authorized={false} />
        <main className="mx-auto max-w-md space-y-4 p-5">
          <div className="studio-card space-y-3 p-5">
            <h1 className="font-editorial text-3xl text-paper">FORMALAB Studio</h1>
            <p className="text-sm leading-6 text-muted">
              Фирменное приложение для управления портфолио formalabpro.tech и генерации коммерческих предложений. Откройте его через кнопку меню в @formalabbot.
            </p>
            <button
              type="button"
              onClick={() => openExternal('https://formalabpro.tech/')}
              className="studio-btn-primary w-full"
            >
              Перейти на formalabpro.tech
            </button>
          </div>
        </main>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen text-paper">
        <BrandHeader authorized={false} />
        <main className="p-5">
          <div className="studio-card border-alert/40 p-4 text-sm text-alert">{error}</div>
        </main>
      </div>
    );
  }

  if (!boot) {
    return (
      <div className="min-h-screen text-paper">
        <BrandHeader authorized={false} />
        <main className="mx-auto max-w-2xl space-y-3 p-4">
          <div className="h-10 w-44 animate-pulse rounded-xl bg-graphite" />
          <div className="grid grid-cols-2 gap-3">
            <div className="h-24 animate-pulse rounded-2xl bg-graphite" />
            <div className="h-24 animate-pulse rounded-2xl bg-graphite" />
          </div>
          <div className="h-32 animate-pulse rounded-2xl bg-graphite" />
        </main>
      </div>
    );
  }

  if (!boot.authorized) {
    const sendBrief = async () => {
      try {
        await callEndpoint('ai', {
          action: 'guest_brief',
          name: briefName || boot.user.firstName,
          contact: briefContact,
          summary: briefText,
        });
        setBriefText('');
        haptics.notify('success');
        showToast('Благодарю! Бриф передан мастерской.');
      } catch (e) {
        showToast(e instanceof Error ? e.message : 'Ошибка отправки');
      }
    };

    return (
      <div className="min-h-screen text-paper">
        <BrandHeader authorized={false} />
        <main className="mx-auto max-w-md space-y-4 p-4">
          <div className="studio-card space-y-2 p-5">
            <h1 className="font-editorial text-2xl text-paper">Архитектурная столярная мастерская</h1>
            <p className="text-xs leading-5 text-muted">
              {boot.studio.address} · {boot.studio.phone} · {boot.studio.email}
            </p>
            <p className="pt-1 text-xs text-paper/80">
              Запрос на доступ отправлен руководителю. Вы также можете оставить бриф на расчёт мебели.
            </p>
          </div>
          <div className="studio-card space-y-2.5 p-4 text-xs">
            <input className="studio-input" placeholder="Ваше имя" value={briefName} onChange={(e) => setBriefName(e.target.value)} />
            <input className="studio-input" placeholder="Телефон или @username" value={briefContact} onChange={(e) => setBriefContact(e.target.value)} />
            <textarea className="studio-input" rows={3} placeholder="Что нужно изготовить, город, ориентировочные сроки" value={briefText} onChange={(e) => setBriefText(e.target.value)} />
            <button type="button" onClick={sendBrief} className="studio-btn-primary w-full">
              Отправить бриф
            </button>
          </div>
        </main>
        {toast ? <div className="fixed bottom-4 left-4 right-4 z-50 rounded-xl border border-brass/40 bg-graphite px-4 py-3 text-center text-xs text-paper">{toast}</div> : null}
      </div>
    );
  }

  const navItems: Array<{ id: Tab; label: string; icon: typeof Calculator; show: boolean; badge?: number }> = [
    { id: 'kp', label: 'КП', icon: Calculator, show: Boolean(boot.permissions?.kp) },
    { id: 'gallery', label: 'Галерея', icon: Images, show: Boolean(boot.permissions?.gallery), badge: pendingOps },
    { id: 'prices', label: 'Прайсы', icon: SlidersHorizontal, show: Boolean(boot.permissions?.kp) },
    { id: 'settings', label: 'Сервер', icon: Settings, show: Boolean(boot.permissions?.owner) },
  ];

  return (
    <div className="min-h-screen text-paper">
      <BrandHeader authorized={Boolean(boot.authorized)} />
      <main className="mx-auto max-w-2xl px-4 pt-4 pb-28">
        {tab === 'kp' && boot.permissions?.kp && boot.catalogs ? (
          <KpTab
            segments={boot.catalogs.segments}
            constructiveFlags={boot.catalogs.constructiveFlags}
            ralCatalog={boot.catalogs.ralCatalog}
            onToast={showToast}
          />
        ) : null}
        {tab === 'gallery' && boot.permissions?.gallery && boot.catalogs ? (
          <GalleryTab
            siteUrl={boot.studio.siteUrl}
            categories={boot.catalogs.categories}
            spans={boot.catalogs.spans}
            materialSuggestions={boot.catalogs.materialSuggestions}
            onPendingChange={setPendingOps}
            onToast={showToast}
          />
        ) : null}
        {tab === 'prices' && boot.permissions?.kp ? <PricesTab onToast={showToast} /> : null}
        {tab === 'settings' && boot.permissions?.owner ? <SettingsTab onToast={showToast} /> : null}
      </main>

      <nav className="fixed bottom-3 left-3 right-3 z-30 mx-auto max-w-md rounded-2xl border border-paper/15 bg-graphite/90 p-1.5 shadow-[0_12px_40px_rgba(0,0,0,0.65)] backdrop-blur-xl">
        <div className="flex items-center justify-around gap-1">
          {navItems
            .filter((n) => n.show)
            .map((n) => {
              const Icon = n.icon;
              const active = tab === n.id;
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    haptics.selection();
                    setTab(n.id);
                  }}
                  className={`relative flex flex-1 flex-col items-center gap-0.5 rounded-xl py-2 text-[10px] font-medium transition-all ${
                    active ? 'bg-brass/20 text-brass-bright' : 'text-muted hover:text-paper/80'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{n.label}</span>
                  {n.badge && n.badge > 0 ? (
                    <span className="absolute right-3 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brass px-1 text-[9px] font-bold text-ink">
                      {n.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
        </div>
      </nav>

      {toast ? (
        <div className="fixed bottom-20 left-4 right-4 z-50 mx-auto max-w-md rounded-xl border border-brass/50 bg-surface/95 px-4 py-2.5 text-center text-xs font-medium text-paper shadow-2xl backdrop-blur">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
