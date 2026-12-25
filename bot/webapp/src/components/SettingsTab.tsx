import { useEffect, useState } from 'react';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { callEndpoint, haptics } from '../lib/telegram';
import type { IntegrationStatus } from '../types';

interface UserItem {
  tgId: number;
  username: string | null;
  firstName: string | null;
  role: string;
}

export function SettingsTab({ onToast }: { onToast: (msg: string) => void }) {
  const [status, setStatus] = useState<IntegrationStatus | null>(null);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [workerToken, setWorkerToken] = useState('');
  const [aiKey, setAiKey] = useState('');
  const [claimCode, setClaimCode] = useState('');

  const load = async () => {
    try {
      const res = await callEndpoint<{ integrations: IntegrationStatus; users: UserItem[] }>('settings', { action: 'status' });
      setStatus(res.integrations);
      setUsers(res.users || []);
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
      onToast('Ключ сохранён в облачном kv');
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

  return (
    <div className="space-y-4 pb-24 text-xs">
      <div>
        <h2 className="font-editorial text-2xl text-paper">Настройки</h2>
        <p className="text-xs text-muted">Ключи хранятся в облачном хранилище Telegram Serverless и не отображаются повторно</p>
      </div>

      <div className="studio-card space-y-3 p-4">
        <div className="flex items-center gap-2 font-semibold text-paper">
          <KeyRound className="h-4 w-4 text-brass" />
          Интеграции
        </div>
        <div className="text-muted">
          Сервер FORMALAB ({status?.workerUrl || 'https://api.formalabpro.tech'}):{' '}
          <strong className={status?.workerConfigured ? 'text-brass-bright' : 'text-alert'}>
            {status?.workerConfigured ? 'подключён' : 'не задан'}
          </strong>
        </div>
        <div className="flex gap-2">
          <input
            type="password"
            className="studio-input"
            placeholder="Токен сервера FORMALAB (задаётся автоматически)"
            value={workerToken}
            onChange={(e) => setWorkerToken(e.target.value)}
          />
          <button type="button" onClick={() => saveSecret('worker_token', workerToken, () => setWorkerToken(''))} className="rounded-lg bg-brass px-3 font-semibold text-ink">
            Сохранить
          </button>
        </div>

        <div className="pt-2 text-muted">
          AI / Голос:{' '}
          <strong className={status?.aiConfigured || status?.workerConfigured ? 'text-brass-bright' : 'text-alert'}>
            {status?.aiConfigured
              ? `${status.aiProvider} · ${status.aiModel}`
              : status?.workerConfigured
                ? 'Локальный VPS (Qwen3.5-2B Vision + Whisper)'
                : 'не задан'}
          </strong>
        </div>
        <div className="flex gap-2">
          <input
            type="password"
            className="studio-input"
            placeholder="Gemini API key"
            value={aiKey}
            onChange={(e) => setAiKey(e.target.value)}
          />
          <button type="button" onClick={() => saveSecret('ai_api_key', aiKey, () => setAiKey(''))} className="rounded-lg bg-brass px-3 font-semibold text-ink">
            Сохранить
          </button>
        </div>
      </div>

      <div className="studio-card space-y-3 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-paper">
            <ShieldCheck className="h-4 w-4 text-brass" />
            Доступ команды
          </div>
          <button type="button" onClick={genClaim} className="rounded-lg border border-brass/40 px-2.5 py-1 text-[11px] text-brass-bright">
            Новый /claim код
          </button>
        </div>
        {claimCode ? (
          <div className="rounded-lg border border-brass/40 bg-brass/10 p-2.5 font-mono text-brass-bright">
            /claim {claimCode}
          </div>
        ) : null}
        <div className="space-y-2">
          {users.map((u) => (
            <div key={u.tgId} className="flex items-center justify-between gap-2 rounded-lg border border-paper/10 bg-surface p-2.5">
              <div className="min-w-0">
                <div className="truncate font-medium text-paper">{u.firstName || u.username || u.tgId}</div>
                <div className="text-[10px] text-muted">{u.tgId} · {u.role}</div>
              </div>
              {u.role !== 'owner' ? (
                <select className="rounded border border-paper/15 bg-graphite px-2 py-1 text-[11px]" value={u.role} onChange={(e) => setRole(u.tgId, e.target.value)}>
                  <option value="approved_full">Полный</option>
                  <option value="approved_gallery">Галерея</option>
                  <option value="blocked">Блок</option>
                </select>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
