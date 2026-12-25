import { useEffect, useState } from 'react';
import { FileDown, Plus, Send, Trash2 } from 'lucide-react';
import { callEndpoint, formatRub, getTg, haptics } from '../lib/telegram';
import type { CatalogItem, ConstructiveFlag, KpComputed, KpDraft, KpItemDraft, RalColor } from '../types';

interface Props {
  segments: CatalogItem[];
  constructiveFlags: ConstructiveFlag[];
  ralCatalog: RalColor[];
  onToast: (msg: string) => void;
}

interface SessionRow {
  id: number;
  kpNumber: string;
  title: string;
  segment: string;
  status: string;
  totals: { primary_total?: number } | null;
}

export function KpTab({ segments, constructiveFlags, ralCatalog, onToast }: Props) {
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [draft, setDraft] = useState<KpDraft | null>(null);
  const [computed, setComputed] = useState<KpComputed | null>(null);
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);

  const loadList = async () => {
    try {
      const res = await callEndpoint<{ sessions: SessionRow[] }>('kp', { action: 'list' });
      setSessions(res.sessions || []);
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Ошибка загрузки КП');
    }
  };

  useEffect(() => {
    void loadList();
  }, []);

  useEffect(() => {
    const bb = getTg()?.BackButton;
    if (!bb || !draft || !sessionId) return;
    const onBack = () => {
      setDraft(null);
      setSessionId(null);
      void loadList();
    };
    bb.show();
    bb.onClick(onBack);
    return () => {
      bb.offClick(onBack);
      bb.hide();
    };
  }, [draft, sessionId]);

  useEffect(() => {
    const mb = getTg()?.MainButton;
    if (!mb || !draft || !sessionId || step !== 6 || !computed) return;
    const onClick = () => {
      void triggerBuild('build');
    };
    mb.setParams({
      text: 'Собрать пакет КП',
      color: '#C5A46D',
      text_color: '#070706',
      is_active: !busy,
      is_visible: true,
    });
    mb.show();
    mb.onClick(onClick);
    return () => {
      mb.offClick(onClick);
      mb.hide();
    };
  }, [draft, sessionId, step, computed, busy]);

  const createSession = async () => {
    setBusy(true);
    try {
      const res = await callEndpoint<{ id: number; draft: KpDraft; computed: KpComputed }>('kp', { action: 'create' });
      setSessionId(res.id);
      setDraft(res.draft);
      setComputed(res.computed);
      setStep(1);
      haptics.notify('success');
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Ошибка создания');
    } finally {
      setBusy(false);
    }
  };

  const openSession = async (id: number) => {
    setBusy(true);
    try {
      const res = await callEndpoint<{ id: number; draft: KpDraft; computed: KpComputed }>('kp', { action: 'get', id });
      setSessionId(res.id);
      setDraft(res.draft);
      setComputed(res.computed);
      setStep(1);
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Ошибка открытия');
    } finally {
      setBusy(false);
    }
  };

  const saveDraft = async (nextDraft: KpDraft, nextStep = step) => {
    setDraft(nextDraft);
    if (!sessionId) return;
    try {
      const res = await callEndpoint<{ computed: KpComputed }>('kp', {
        action: 'save',
        id: sessionId,
        draft: nextDraft,
        currentStep: nextStep,
      });
      setComputed(res.computed);
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Ошибка расчёта');
    }
  };

  const addItem = async () => {
    if (!draft) return;
    const item: KpItemDraft = {
      name: 'Встроенное изделие',
      zone: 'Основная зона',
      dimensions: '2400x2600x600',
      unit: 'шт.',
      qty: 1,
      materials: 'Шпон ореха, матовая эмаль',
      flags: ['miter45'],
      materialUnit: 120000,
      workshopUnit: 110000,
      montageUnit: 0,
      complexity: 1,
    };
    try {
      const est = await callEndpoint<{ materialUnit: number; workshopUnit: number; montageUnit: number }>('kp', {
        action: 'estimate_item',
        item,
      });
      item.materialUnit = est.materialUnit;
      item.workshopUnit = est.workshopUnit;
      item.montageUnit = est.montageUnit;
    } catch {
      // Keep default estimate.
    }
    const next = { ...draft, items: [...draft.items, item] };
    await saveDraft(next);
    haptics.impact('light');
  };

  const toggleSwatch = (ral: RalColor) => {
    if (!draft) return;
    const exists = draft.color_swatches.some((s) => s.code === ral.code);
    const nextSwatches = exists
      ? draft.color_swatches.filter((s) => s.code !== ral.code)
      : [...draft.color_swatches, { code: ral.code, name: ral.name, hex: ral.hex, finish: 'Матовая эмаль 2K', zone: 'Фасады' }];
    void saveDraft({ ...draft, color_swatches: nextSwatches });
    haptics.selection();
  };

  const triggerBuild = async (mode: 'build' | 'send_json') => {
    if (!sessionId || !draft) return;
    setBusy(true);
    try {
      await saveDraft(draft, 6);
      await callEndpoint('kp', { action: mode, id: sessionId, draft });
      haptics.notify('success');
      onToast(mode === 'build' ? 'Сборка пакета КП запущена на сервере (5–10 сек)' : 'Файл kp_data.json отправлен в чат');
    } catch (e) {
      haptics.notify('error');
      onToast(e instanceof Error ? e.message : 'Ошибка сборки');
    } finally {
      setBusy(false);
    }
  };

  if (!draft || !sessionId) {
    return (
      <div className="space-y-4 pb-24">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-editorial text-2xl text-paper">Генератор КП</h2>
            <p className="text-xs text-muted">PDF · XLSX · DOCX · TXT из единого JSON</p>
          </div>
          <button
            type="button"
            onClick={createSession}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brass px-3 py-2 text-xs font-semibold text-ink"
          >
            <Plus className="h-3.5 w-3.5" />
            Новое КП
          </button>
        </div>
        <div className="space-y-2.5">
          {sessions.length === 0 ? (
            <div className="studio-card p-5 text-sm text-muted">Черновиков пока нет. Нажмите "Новое КП" для запуска предсметного опроса.</div>
          ) : (
            sessions.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => openSession(s.id)}
                className="studio-card flex w-full items-center justify-between p-3.5 text-left"
              >
                <div>
                  <div className="text-sm font-semibold text-paper">{s.title || s.kpNumber}</div>
                  <div className="text-[11px] text-muted">{s.kpNumber} · {s.status}</div>
                </div>
                <div className="num-tabular text-xs font-semibold text-brass-bright">
                  {s.totals?.primary_total ? formatRub(s.totals.primary_total) : 'черновик'}
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-24">
      <div className="flex items-center justify-between">
        <div>
          <button type="button" onClick={() => { setDraft(null); setSessionId(null); void loadList(); }} className="text-xs text-brass-bright">
            ← К списку КП
          </button>
          <h2 className="font-editorial text-xl text-paper">{draft.kp_number}</h2>
        </div>
        <div className="num-tabular text-right">
          <div className="text-xs text-muted">Итого</div>
          <div className="text-sm font-semibold text-brass-bright">{computed ? formatRub(computed.totals.primary_total) : '—'}</div>
        </div>
      </div>

      <div className="grid grid-cols-6 gap-1">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setStep(n)}
            className={`rounded-lg py-2 text-xs font-semibold ${step === n ? 'bg-brass text-ink' : 'bg-graphite text-muted'}`}
          >
            {n}
          </button>
        ))}
      </div>

      {step === 1 ? (
        <div className="studio-card space-y-3 p-4 text-xs">
          <h3 className="font-editorial text-lg text-paper">1. Клиент и объект</h3>
          <input className="studio-input" placeholder="Заказчик" value={draft.client.name} onChange={(e) => setDraft({ ...draft, client: { ...draft.client, name: e.target.value } })} onBlur={() => void saveDraft(draft)} />
          <input className="studio-input" placeholder="Название объекта" value={draft.client.object_name} onChange={(e) => setDraft({ ...draft, client: { ...draft.client, object_name: e.target.value } })} onBlur={() => void saveDraft(draft)} />
          <input className="studio-input" placeholder="Адрес" value={draft.client.address} onChange={(e) => setDraft({ ...draft, client: { ...draft.client, address: e.target.value } })} onBlur={() => void saveDraft(draft)} />
          <select className="studio-input" value={draft.segment} onChange={(e) => void saveDraft({ ...draft, segment: e.target.value })}>
            {segments.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
          <select className="studio-input" value={draft.tax_mode} onChange={(e) => void saveDraft({ ...draft, tax_mode: e.target.value as KpDraft['tax_mode'], vat_rate: e.target.value === 'vat20' ? 20 : 22 })}>
            <option value="both">Оба варианта (НДС 22% + УСН)</option>
            <option value="vat22">С НДС 22%</option>
            <option value="vat20">С НДС 20%</option>
            <option value="usn">Без НДС (УСН ИП)</option>
          </select>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-editorial text-lg text-paper">2. Позиции и конструктив</h3>
            <button type="button" onClick={addItem} className="inline-flex items-center gap-1 rounded-lg bg-brass px-3 py-1.5 font-semibold text-ink">
              <Plus className="h-3.5 w-3.5" /> Добавить
            </button>
          </div>
          {draft.items.map((item, idx) => (
            <div key={idx} className="studio-card space-y-2 p-3">
              <div className="flex items-center gap-2">
                <input className="studio-input" value={item.name} onChange={(e) => { const next = [...draft.items]; next[idx] = { ...item, name: e.target.value }; setDraft({ ...draft, items: next }); }} onBlur={() => void saveDraft(draft)} />
                <button type="button" onClick={() => void saveDraft({ ...draft, items: draft.items.filter((_, i) => i !== idx) })} className="rounded-lg border border-alert/35 p-2 text-alert">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input className="studio-input" placeholder="Зона" value={item.zone} onChange={(e) => { const next = [...draft.items]; next[idx] = { ...item, zone: e.target.value }; setDraft({ ...draft, items: next }); }} onBlur={() => void saveDraft(draft)} />
                <input className="studio-input" placeholder="ШхВхГ" value={item.dimensions} onChange={(e) => { const next = [...draft.items]; next[idx] = { ...item, dimensions: e.target.value }; setDraft({ ...draft, items: next }); }} onBlur={() => void saveDraft(draft)} />
                <input type="number" className="studio-input" placeholder="Кол-во" value={item.qty} onChange={(e) => { const next = [...draft.items]; next[idx] = { ...item, qty: Number(e.target.value) || 1 }; setDraft({ ...draft, items: next }); }} onBlur={() => void saveDraft(draft)} />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {constructiveFlags.map((f) => {
                  const active = (item.flags || []).includes(f.id);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        const set = new Set(item.flags || []);
                        if (set.has(f.id)) set.delete(f.id);
                        else set.add(f.id);
                        const next = [...draft.items];
                        next[idx] = { ...item, flags: Array.from(set) };
                        void saveDraft({ ...draft, items: next });
                      }}
                      className={`rounded-full border px-2 py-1 text-[10px] ${active ? 'border-brass bg-brass/20 text-brass-bright' : 'border-paper/15 text-muted'}`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {step === 3 ? (
        <div className="studio-card space-y-3 p-4 text-xs">
          <h3 className="font-editorial text-lg text-paper">3. Материалы и свотчи RAL / NCS</h3>
          <div className="grid grid-cols-2 gap-2">
            {ralCatalog.slice(0, 24).map((ral) => {
              const selected = draft.color_swatches.some((s) => s.code === ral.code);
              return (
                <button
                  key={ral.code}
                  type="button"
                  onClick={() => toggleSwatch(ral)}
                  className={`flex items-center gap-2 rounded-lg border p-2 text-left ${selected ? 'border-brass bg-brass/10' : 'border-paper/10 bg-surface'}`}
                >
                  <span className="h-6 w-6 flex-shrink-0 rounded border border-paper/20" style={{ backgroundColor: ral.hex }} />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-paper">{ral.code}</span>
                    <span className="block truncate text-[10px] text-muted">{ral.name}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {step === 4 ? (
        <div className="studio-card space-y-3 p-4 text-xs">
          <h3 className="font-editorial text-lg text-paper">4. Экономика и ставки</h3>
          {draft.items.map((item, idx) => (
            <div key={idx} className="space-y-1.5 rounded-lg border border-paper/10 bg-surface p-2.5">
              <div className="font-semibold text-paper">{item.name}</div>
              <div className="grid grid-cols-3 gap-2">
                <label className="text-[10px] text-muted">
                  Мат./ед.
                  <input type="number" className="studio-input mt-0.5" value={item.materialUnit} onChange={(e) => { const next = [...draft.items]; next[idx] = { ...item, materialUnit: Number(e.target.value) || 0 }; setDraft({ ...draft, items: next }); }} onBlur={() => void saveDraft(draft)} />
                </label>
                <label className="text-[10px] text-muted">
                  Цех/ед.
                  <input type="number" className="studio-input mt-0.5" value={item.workshopUnit} onChange={(e) => { const next = [...draft.items]; next[idx] = { ...item, workshopUnit: Number(e.target.value) || 0 }; setDraft({ ...draft, items: next }); }} onBlur={() => void saveDraft(draft)} />
                </label>
                <label className="text-[10px] text-muted">
                  Монт./ед.
                  <input type="number" className="studio-input mt-0.5" value={item.montageUnit} onChange={(e) => { const next = [...draft.items]; next[idx] = { ...item, montageUnit: Number(e.target.value) || 0 }; setDraft({ ...draft, items: next }); }} onBlur={() => void saveDraft(draft)} />
                </label>
              </div>
            </div>
          ))}
          <div className="grid grid-cols-2 gap-2">
            <label className="text-muted">
              Скидка, %
              <input type="number" className="studio-input mt-1" value={draft.discount_percent} onChange={(e) => void saveDraft({ ...draft, discount_percent: Number(e.target.value) || 0 })} />
            </label>
            <label className="text-muted">
              Монтаж, %
              <input type="number" className="studio-input mt-1" value={draft.logistics.montage_percent} onChange={(e) => void saveDraft({ ...draft, logistics: { ...draft.logistics, montage_percent: Number(e.target.value) || 0 } })} />
            </label>
          </div>
          <label className="flex items-center gap-2 text-paper">
            <input type="checkbox" checked={draft.logistics.night_window} onChange={(e) => void saveDraft({ ...draft, logistics: { ...draft.logistics, night_window: e.target.checked, montage_percent: e.target.checked ? 18 : 12 } })} />
            Ночное окно монтажа в ТЦ / БЦ
          </label>
          <label className="flex items-center gap-2 text-paper">
            <input type="checkbox" checked={draft.logistics.region_crating} onChange={(e) => void saveDraft({ ...draft, logistics: { ...draft.logistics, region_crating: e.target.checked } })} />
            Жёсткая обрешётка и шеф-монтаж в регионы
          </label>
        </div>
      ) : null}

      {step === 5 ? (
        <div className="studio-card space-y-3 p-4 text-xs">
          <h3 className="font-editorial text-lg text-paper">5. Сроки и условия</h3>
          <input className="studio-input" placeholder="Срок производства" value={draft.terms.production_term} onChange={(e) => setDraft({ ...draft, terms: { ...draft.terms, production_term: e.target.value } })} onBlur={() => void saveDraft(draft)} />
          <input className="studio-input" placeholder="График оплаты" value={draft.terms.payment_schedule} onChange={(e) => setDraft({ ...draft, terms: { ...draft.terms, payment_schedule: e.target.value } })} onBlur={() => void saveDraft(draft)} />
          <textarea className="studio-input" rows={3} placeholder="Замечания аудита ТЗ (по одному на строку)" value={draft.audit_notes.join('\n')} onChange={(e) => setDraft({ ...draft, audit_notes: e.target.value.split('\n').filter(Boolean) })} onBlur={() => void saveDraft(draft)} />
        </div>
      ) : null}

      {step === 6 && computed ? (
        <div className="space-y-3 text-xs">
          <div className="studio-card space-y-2 p-4">
            <h3 className="font-editorial text-lg text-paper">6. Сводка и сборка пакета</h3>
            <div className="flex justify-between"><span>С НДС {computed.vat_rate}%</span><strong className="num-tabular text-brass-bright">{formatRub(computed.totals.with_vat)}</strong></div>
            <div className="flex justify-between text-muted"><span>В т.ч. НДС</span><span className="num-tabular">{formatRub(computed.totals.vat_amount)}</span></div>
            <div className="flex justify-between"><span>Без НДС (УСН ИП)</span><strong className="num-tabular">{formatRub(computed.totals.without_vat)}</strong></div>
            <div className="mt-2 space-y-1.5 pt-2 border-t border-paper/10">
              {computed.cost_structure.map((c) => (
                <div key={c.label}>
                  <div className="flex justify-between text-[11px] text-muted"><span>{c.label}</span><span>{c.share_pct}%</span></div>
                  <div className="mt-0.5 h-1.5 rounded bg-paper/10">
                    <div className="h-1.5 rounded bg-brass" style={{ width: `${Math.min(100, c.share_pct)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => triggerBuild('build')}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-brass py-3 text-sm font-semibold text-ink"
          >
            <Send className="h-4 w-4" />
            Собрать пакет КП (PDF + XLSX + DOCX + TXT)
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => triggerBuild('send_json')}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-paper/15 bg-graphite py-3 text-xs text-paper"
          >
            <FileDown className="h-4 w-4" />
            Отправить kp_data.json в чат
          </button>
        </div>
      ) : null}
    </div>
  );
}
