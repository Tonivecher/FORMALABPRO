import { useEffect, useState } from 'react';
import { Calculator, ExternalLink, Images, Settings, SlidersHorizontal } from 'lucide-react';
import { GalleryTab } from './components/GalleryTab';
import { KpTab } from './components/KpTab';
import { PricesTab } from './components/PricesTab';
import { SettingsTab } from './components/SettingsTab';
import { callEndpoint, haptics, initTelegramWebApp, isInsideTelegram, openExternal } from './lib/telegram';
import type { BootstrapResponse } from './types';

type Tab = 'gallery' | 'kp' | 'prices' | 'settings';

export function App() {
  const [boot, setBoot] = useState<BootstrapResponse | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('gallery');
  const [pendingOps, setPendingOps] = useState(0);
  const [toast, setToast] = useState('');
  const [briefName, setBriefName] = useState('');
  const [briefContact, setBriefContact] = useState('');
  const [briefText, setBriefText] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3200);
  };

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
        if (!res.permissions?.gallery && res.permissions?.kp) setTab('kp');
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Ошибка подключения к Telegram Serverless'));
  }, []);

  const BrandHeader = () => (
    <header className="sticky top-0 z-30 flex items-center justify-between border-b border-paper/10 bg-ink/95 px-4 py-3 backdrop-blur">
      <div className="flex items-center gap-2.5">
        <svg viewBox="0 0 256 256" fill="none" className="h-7 w-7 rounded-md border border-paper/15 bg-surface p-1">
          <path fill="#F3EEE5" d="M60 48H208L180 76H88L60 48Z" />
          <path fill="#F3EEE5" d="M48 60L76 88V114H156L128 142H76V208H48V60Z" />
          <path fill="#C5A46D" d="M180 124L208 96V192L192 208H96L124 180H180V124Z" />
        </svg>
        <div>
          <div className="text-xs font-semibold tracking-[0.14em] text-paper">FORMALAB PRO</div>
          <div className="text-[10px] text-brass-bright">Studio · Telegram Serverless</div>
        </div>
      </div>
      <button
        type="button"
        onClick={() => openExternal('https://formalabpro.tech/')}
        className="inline-flex items-center gap-1 rounded-full border border-paper/15 px-2.5 py-1 text-[11px] text-muted"
      >
        Сайт
        <ExternalLink className="h-3 w-3" />
      </button>
    </header>
  );

  if (error === 'preview') {
    return (
      <div className="min-h-screen bg-ink text-paper">
        <BrandHeader />
        <main className="mx-auto max-w-md space-y-4 p-5">
          <div className="studio-card space-y-3 p-5">
            <h1 className="font-editorial text-3xl text-paper">FORMALAB Studio</h1>
            <p className="text-sm leading-6 text-muted">
              Это фирменное Telegram Mini App для управления галереей сайта formalabpro.tech и генерации коммерческих предложений. Откройте приложение через меню бота @formalabbot в Telegram.
            </p>
            <button
              type="button"
              onClick={() => openExternal('https://formalabpro.tech/')}
              className="w-full rounded-xl bg-brass py-3 text-sm font-semibold text-ink"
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
      <div className="min-h-screen bg-ink text-paper">
        <BrandHeader />
        <main className="p-5">
          <div className="studio-card border-alert/40 p-4 text-sm text-alert">{error}</div>
        </main>
      </div>
    );
  }

  if (!boot) {
    return (
      <div className="min-h-screen bg-ink text-paper">
        <BrandHeader />
        <div className="p-8 text-center text-sm text-muted">Загрузка FORMALAB Studio...</div>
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
      <div className="min-h-screen bg-ink text-paper">
        <BrandHeader />
        <main className="mx-auto max-w-md space-y-4 p-4">
          <div className="studio-card space-y-2 p-4">
            <h1 className="font-editorial text-2xl text-paper">Архитектурная столярная мастерская</h1>
            <p className="text-xs leading-5 text-muted">
              {boot.studio.address} · {boot.studio.phone} · {boot.studio.email}
            </p>
            <p className="pt-1 text-xs text-paper/80">
              Запрос на доступ отправлен владельцу. Вы также можете оставить краткий бриф на расчёт мебели.
            </p>
          </div>
          <div className="studio-card space-y-2.5 p-4 text-xs">
            <input className="studio-input" placeholder="Ваше имя" value={briefName} onChange={(e) => setBriefName(e.target.value)} />
            <input className="studio-input" placeholder="Телефон или @username" value={briefContact} onChange={(e) => setBriefContact(e.target.value)} />
            <textarea className="studio-input" rows={3} placeholder="Что нужно изготовить, город, ориентировочные сроки" value={briefText} onChange={(e) => setBriefText(e.target.value)} />
            <button type="button" onClick={sendBrief} className="w-full rounded-xl bg-brass py-3 text-sm font-semibold text-ink">
              Отправить бриф
            </button>
          </div>
        </main>
        {toast ? <div className="fixed bottom-4 left-4 right-4 z-50 rounded-xl border border-brass/40 bg-graphite px-4 py-3 text-center text-xs text-paper">{toast}</div> : null}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-ink text-paper">
      <BrandHeader />
      <main className="mx-auto max-w-2xl p-4">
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
        {tab === 'kp' && boot.permissions?.kp && boot.catalogs ? (
          <KpTab
            segments={boot.catalogs.segments}
            constructiveFlags={boot.catalogs.constructiveFlags}
            ralCatalog={boot.catalogs.ralCatalog}
            onToast={showToast}
          />
        ) : null}
        {tab === 'prices' && boot.permissions?.kp ? <PricesTab onToast={showToast} /> : null}
        {tab === 'settings' && boot.permissions?.owner ? <SettingsTab onToast={showToast} /> : null}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-paper/10 bg-ink/95 px-2 py-2 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-around gap-1">
          {boot.permissions?.gallery ? (
            <button
              type="button"
              onClick={() => { haptics.selection(); setTab('gallery'); }}
              className={`relative flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10px] ${tab === 'gallery' ? 'text-brass-bright' : 'text-muted'}`}
            >
              <Images className="h-4 w-4" />
              Галерея
              {pendingOps > 0 ? <span className="absolute right-4 top-0.5 h-2 w-2 rounded-full bg-brass" /> : null}
            </button>
          ) : null}
          {boot.permissions?.kp ? (
            <button
              type="button"
              onClick={() => { haptics.selection(); setTab('kp'); }}
              className={`flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10px] ${tab === 'kp' ? 'text-brass-bright' : 'text-muted'}`}
            >
              <Calculator className="h-4 w-4" />
              КП
            </button>
          ) : null}
          {boot.permissions?.kp ? (
            <button
              type="button"
              onClick={() => { haptics.selection(); setTab('prices'); }}
              className={`flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10px] ${tab === 'prices' ? 'text-brass-bright' : 'text-muted'}`}
            >
              <SlidersHorizontal className="h-4 w-4" />
              Прайсы
            </button>
          ) : null}
          {boot.permissions?.owner ? (
            <button
              type="button"
              onClick={() => { haptics.selection(); setTab('settings'); }}
              className={`flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10px] ${tab === 'settings' ? 'text-brass-bright' : 'text-muted'}`}
            >
              <Settings className="h-4 w-4" />
              Ключи
            </button>
          ) : null}
        </div>
      </nav>

      {toast ? (
        <div className="fixed bottom-16 left-4 right-4 z-50 mx-auto max-w-md rounded-xl border border-brass/50 bg-graphite px-4 py-2.5 text-center text-xs text-paper shadow-2xl">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
