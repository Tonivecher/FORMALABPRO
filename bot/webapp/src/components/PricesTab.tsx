import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { callEndpoint, haptics } from '../lib/telegram';
import type { PricePreset } from '../types';

export function PricesTab({ onToast }: { onToast: (msg: string) => void }) {
  const [items, setItems] = useState<PricePreset[]>([]);
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    callEndpoint<{ items: PricePreset[] }>('prices', { action: 'list' })
      .then((res) => setItems(res.items || []))
      .catch((e) => onToast(e instanceof Error ? e.message : 'Ошибка загрузки прайса'));
  }, []);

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
      haptics.notify('success');
      onToast(`Ставка "${item.label}" сохранена`);
    } catch (e) {
      haptics.notify('error');
      onToast(e instanceof Error ? e.message : 'Ошибка сохранения');
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="space-y-3 pb-24">
      <div>
        <h2 className="font-editorial text-2xl text-paper">Прайс цеха</h2>
        <p className="text-xs text-muted">Используется для автооценки позиций в новых КП</p>
      </div>
      {items.map((item) => (
        <div key={item.code} className="studio-card space-y-2 p-3 text-xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="font-semibold text-paper">{item.label}</div>
              <div className="text-[11px] text-muted">{item.groupName} · ед.: {item.unit}</div>
            </div>
            <button
              type="button"
              onClick={() => saveRow(item)}
              disabled={saving === item.code}
              className="inline-flex items-center gap-1 rounded-lg bg-brass px-2.5 py-1.5 text-[11px] font-semibold text-ink"
            >
              <Save className="h-3 w-3" />
              {saving === item.code ? '...' : 'Ок'}
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <label className="text-[10px] text-muted">
              Материалы
              <input
                type="number"
                className="studio-input mt-0.5"
                value={item.materialRate}
                onChange={(e) => setItems(items.map((x) => (x.code === item.code ? { ...x, materialRate: Number(e.target.value) || 0 } : x)))}
              />
            </label>
            <label className="text-[10px] text-muted">
              Цех / КД
              <input
                type="number"
                className="studio-input mt-0.5"
                value={item.workshopRate}
                onChange={(e) => setItems(items.map((x) => (x.code === item.code ? { ...x, workshopRate: Number(e.target.value) || 0 } : x)))}
              />
            </label>
            <label className="text-[10px] text-muted">
              Монтаж
              <input
                type="number"
                className="studio-input mt-0.5"
                value={item.montageRate}
                onChange={(e) => setItems(items.map((x) => (x.code === item.code ? { ...x, montageRate: Number(e.target.value) || 0 } : x)))}
              />
            </label>
          </div>
        </div>
      ))}
    </div>
  );
}
