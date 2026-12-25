import { useEffect, useState } from 'react';
import { Check, Save, Search } from 'lucide-react';
import { callEndpoint, formatRub, haptics } from '../lib/telegram';
import type { PricePreset } from '../types';

export function PricesTab({ onToast }: { onToast: (msg: string) => void }) {
  const [items, setItems] = useState<PricePreset[]>([]);
  const [dirty, setDirty] = useState<Record<string, boolean>>({});
  const [query, setQuery] = useState('');
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    callEndpoint<{ items: PricePreset[] }>('prices', { action: 'list' })
      .then((res) => setItems(res.items || []))
      .catch((e) => onToast(e instanceof Error ? e.message : 'Ошибка загрузки прайса'));
  }, []);

  const updateField = (code: string, field: 'materialRate' | 'workshopRate' | 'montageRate', val: number) => {
    setItems((prev) => prev.map((x) => (x.code === code ? { ...x, [field]: val } : x)));
    setDirty((prev) => ({ ...prev, [code]: true }));
  };

  const saveRow = async (item: PricePreset) => {
    setSaving(item.code);
    try {
      const res = await callEndpoint<{ items: PricePreset[] }>('prices', {
        action: 'update',
        code: item.code,
        patch: {
          materialRate: item.materialRate,
          workshopRate: item.workshopRate,
          montageRate: item.montageRate,
        },
      });
      setItems(res.items || []);
      setDirty((prev) => ({ ...prev, [item.code]: false }));
      haptics.notify('success');
      onToast(`Ставка "${item.label}" обновлена`);
    } catch (e) {
      haptics.notify('error');
      onToast(e instanceof Error ? e.message : 'Ошибка сохранения');
    } finally {
      setSaving(null);
    }
  };

  const filtered = items.filter(
    (it) =>
      !query.trim() ||
      it.label.toLowerCase().includes(query.toLowerCase()) ||
      it.groupName.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-editorial text-3xl text-paper">Прайс цеха</h2>
        <p className="text-xs text-muted">Рабочие ставки для автоматической оценки позиций в новых КП</p>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-muted" />
        <input
          className="studio-input pl-10"
          placeholder="Найти материал или вид работ..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="space-y-2.5">
        {filtered.map((item) => {
          const sum = (item.materialRate || 0) + (item.workshopRate || 0) + (item.montageRate || 0);
          const isDirty = Boolean(dirty[item.code]);
          return (
            <div key={item.code} className={`studio-card space-y-2.5 p-3.5 text-xs ${isDirty ? 'border-brass/50' : ''}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-paper">{item.label}</div>
                  <div className="mt-0.5 text-[11px] text-muted">
                    {item.groupName} · ед.: {item.unit} ·{' '}
                    <span className="num-tabular font-medium text-brass-bright">{formatRub(sum)}/{item.unit}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => saveRow(item)}
                  disabled={saving === item.code}
                  className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-semibold transition ${
                    isDirty ? 'bg-brass text-ink shadow' : 'border border-paper/15 bg-surface text-muted'
                  }`}
                >
                  {isDirty ? <Save className="h-3 w-3" /> : <Check className="h-3 w-3" />}
                  {saving === item.code ? '...' : isDirty ? 'Сохранить' : 'Ок'}
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <label className="text-[10px] text-muted">
                  Материалы
                  <input
                    type="number"
                    className="studio-input mt-0.5"
                    value={item.materialRate}
                    onChange={(e) => updateField(item.code, 'materialRate', Number(e.target.value) || 0)}
                  />
                </label>
                <label className="text-[10px] text-muted">
                  Цех / КД
                  <input
                    type="number"
                    className="studio-input mt-0.5"
                    value={item.workshopRate}
                    onChange={(e) => updateField(item.code, 'workshopRate', Number(e.target.value) || 0)}
                  />
                </label>
                <label className="text-[10px] text-muted">
                  Монтаж
                  <input
                    type="number"
                    className="studio-input mt-0.5"
                    value={item.montageRate}
                    onChange={(e) => updateField(item.code, 'montageRate', Number(e.target.value) || 0)}
                  />
                </label>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
