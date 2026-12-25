import { useEffect, useState } from 'react';
import { CheckCircle2, Cpu, KeyRound, ShieldCheck } from 'lucide-react';
import { callEndpoint, haptics } from '../lib/telegram';
import type { IntegrationStatus } from '../types';

interface UserItem {
  tgId: number;
  username: string | null;
  firstName: string | null;
  role: string;
}

interface WorkerHealth {
  ok?: boolean;
  site_cases?: number;
  chrome?: boolean;
  soffice?: boolean;
  cwebp?: boolean;
  local_llm?: boolean;
  local_vision?: boolean;
  local_whisper?: boolean;
  local_model?: string;
  whisper_model?: string;
}

export function SettingsTab({ onToast }: { onToast: (msg: string) => void }) {
  const [status, setStatus] = useState<IntegrationStatus | null>(null);
  const [health, setHealth] = useState<WorkerHealth | null>(null);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [aiKey, setAiKey] = useState('');
  const [searchKey, setSearchKey] = useState('');
  const [claimCode, setClaimCode] = useState('');

  const load = async () => {
    try {
      const [res, h] = await Promise.all([
        callEndpoint<{ integrations: IntegrationStatus; users: UserItem[] }>('settings', { action: 'status' }),
        callEndpoint<WorkerHealth>('ai', { action: 'worker_health' }).catch(() => ({ ok: false })),
      ]);
      setStatus(res.integrations);
      setUsers(res.users || []);
      setHealth(h);
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Нет доступа к настройкам');
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const saveSecret = async (key: string, value: string, clear: () => void) => {
    if (!value.trim()) return;
    try {
      const res = await callEndpoint<{ integrations: IntegrationStatus }>('settings', {
        action: 'save_secret',
        key,
        value: value.trim(),
      });
      setStatus(res.integrations);
      clear();
      haptics.notify('success');
      onToast('Ключ сохранён');
    } catch (e) {
      haptics.notify('error');
      onToast(e instanceof Error ? e.message : 'Ошибка сохранения');
    }
  };

  const setRole = async (tgId: number, role: string) => {
    try {
      await callEndpoint('settings', { action: 'set_role', tgId, role });
      haptics.notify('success');
      void load();
    } catch (e) {
      haptics.notify('error');
      onToast(e instanceof Error ? e.message : 'Ошибка смены роли');
    }
  };

  const genClaim = async () => {
    try {
      const res = await callEndpoint<{ code: string }>('settings', { action: 'new_claim' });
      setClaimCode(res.code);
      haptics.notify('success');
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Ошибка генерации');
    }
  };

  const badges = [
    { label: `Сайт (${health?.site_cases ?? 18} кейсов)`, ok: Boolean(health?.ok) },
    { label: 'PDF Chrome', ok: Boolean(health?.chrome) },
    { label: 'Excel LibreOffice', ok: Boolean(health?.soffice) },
    { label: 'WebP-сжатие', ok: Boolean(health?.cwebp) },
    { label: 'Qwen3.5 Vision', ok: Boolean(health?.local_vision) },
    { label: 'Whisper голос', ok: Boolean(health?.local_whisper) },
  ];

  return (
    <div className="space-y-4 text-xs">
      <div>
        <h2 className="font-editorial text-3xl text-paper">Сервер и доступ</h2>
        <p className="text-xs text-muted">Всё работает автономно на вашем Timeweb VPS без платных API</p>
      </div>

      {/* Live VPS stack status */}
      <div className="studio-card space-y-3 border-brass/30 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-paper">
            <Cpu className="h-4 w-4 text-brass" />
            Состояние сервера FORMALAB
          </div>
          <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${health?.ok ? 'bg-emerald-500/15 text-emerald-300' : 'bg-alert/15 text-alert'}`}>
            {health?.ok ? 'Онлайн' : 'Проверка...'}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {badges.map((b) => (
            <div key={b.label} className="flex items-center gap-1.5 rounded-xl border border-paper/10 bg-surface px-2.5 py-2 text-[11px]">
              <CheckCircle2 className={`h-3.5 w-3.5 flex-shrink-0 ${b.ok ? 'text-emerald-400' : 'text-muted'}`} />
              <span className="truncate text-paper/90">{b.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Team Access */}
      <div className="studio-card space-y-3 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-paper">
            <ShieldCheck className="h-4 w-4 text-brass" />
            Доступ команды
          </div>
          <button type="button" onClick={genClaim} className="rounded-xl border border-brass/40 px-2.5 py-1 text-[11px] font-medium text-brass-bright">
            + Код владельца
          </button>
        </div>
        {claimCode ? (
          <div className="rounded-xl border border-brass/40 bg-brass/10 p-2.5 font-mono text-brass-bright">
            /claim {claimCode}
          </div>
        ) : null}
        <div className="space-y-2">
          {users.map((u) => (
            <div key={u.tgId} className="flex items-center justify-between gap-2 rounded-xl border border-paper/10 bg-surface p-2.5">
              <div className="min-w-0">
                <div className="truncate font-medium text-paper">{u.firstName || u.username || u.tgId}</div>
                <div className="text-[10px] text-muted">{u.tgId} · {u.role}</div>
              </div>
              {u.role !== 'owner' ? (
                <select className="rounded-lg border border-paper/15 bg-graphite px-2 py-1 text-[11px]" value={u.role} onChange={(e) => setRole(u.tgId, e.target.value)}>
                  <option value="approved_full">Полный</option>
                  <option value="approved_gallery">Галерея</option>
                  <option value="blocked">Блок</option>
                </select>
              ) : (
                <span className="rounded-full bg-brass/15 px-2 py-0.5 text-[10px] text-brass-bright">Владелец</span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Optional external AI key collapsed by default */}
      <details className="studio-card p-4">
        <summary className="flex cursor-pointer items-center gap-2 font-semibold text-muted">
          <KeyRound className="h-4 w-4 text-brass" />
          Облачный AI (необязательно · сейчас работает локальный)
        </summary>
        <div className="mt-3 space-y-2">
          <div className="text-[11px] text-muted">
            Статус внешнего ключа:{' '}
            <strong className="text-paper">{status?.aiConfigured ? `${status.aiProvider} подключён` : 'не нужен (активен локальный VPS)'}</strong>
          </div>
          <div className="flex gap-2">
            <input
              type="password"
              className="studio-input"
              placeholder="Опциональный Gemini API key"
              value={aiKey}
              onChange={(e) => setAiKey(e.target.value)}
            />
            <button type="button" onClick={() => saveSecret('ai_api_key', aiKey, () => setAiKey(''))} className="rounded-xl bg-brass px-3 font-semibold text-ink">
              Ок
            </button>
          </div>
          <div className="pt-2 text-[11px] text-muted">
            Веб-поиск по всему интернету без капчи (Tavily `tvly-...` / Serper / Brave):
          </div>
          <div className="flex gap-2">
            <input
              type="password"
              className="studio-input"
              placeholder="Ключ Tavily / Serper / Brave (необязательно для ДСП/МДФ/фанеры/шпона)"
              value={searchKey}
              onChange={(e) => setSearchKey(e.target.value)}
            />
            <button type="button" onClick={() => saveSecret('search_api_key', searchKey, () => setSearchKey(''))} className="rounded-xl bg-brass px-3 font-semibold text-ink">
              Ок
            </button>
          </div>
        </div>
      </details>
    </div>
  );
}
