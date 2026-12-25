import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  Copy,
  FileDown,
  Loader2,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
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
  totals: { primary_total?: number; items_count?: number } | null;
}

const QUICK_PRESETS: Array<{ label: string; item: Partial<KpItemDraft> }> = [
  { label: 'Шкаф', item: { name: 'Встроенный шкаф', zone: 'Спальня', dimensions: '2400x2600x600', materials: 'Шпон дуба, матовая эмаль 2K', flags: ['miter45'] } },
  { label: 'Кухня', item: { name: 'Кухонный гарнитур с островом', zone: 'Кухня-гостиная', dimensions: '4200x2600x600', materials: 'МДФ эмаль soft-touch, шпон ореха, кварц', flags: ['miter45', 'led'] } },
  { label: 'Барная стойка', item: { name: 'Барная стойка', zone: 'Зал / Бар', dimensions: '3400x1100x700', materials: 'Шпон ореха, кварцевый агломерат, латунь', flags: ['steel_frame', 'led', 'ventilation'] } },
  { label: 'Стеновые панели', item: { name: 'Стеновые панели из шпона', zone: 'Гостиная', dimensions: '14 м2', unit: 'м²', qty: 14, materials: 'Натуральный шпон в 1 кноль', flags: ['miter45', 'led'] } },
  { label: 'Ресепшн', item: { name: 'Стойка ресепшн', zone: 'Входная группа', dimensions: '2800x1150x750', materials: 'МДФ в эмали, латунь, искусственный камень', flags: ['steel_frame', 'led', 'radius'] } },
];

export function KpTab({ segments, constructiveFlags, ralCatalog, onToast }: Props) {
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [draft, setDraft] = useState<KpDraft | null>(null);
  const [computed, setComputed] = useState<KpComputed | null>(null);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [busy, setBusy] = useState(false);
  const [ralQuery, setRalQuery] = useState('');
  const [targetSumInput, setTargetSumInput] = useState('');
  const [tzOpen, setTzOpen] = useState(false);
  const [tzText, setTzText] = useState('');
  const [aiStatus, setAiStatus] = useState('');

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
      if (step > 1) {
        setStep((step - 1) as 1 | 2 | 3);
      } else {
        setDraft(null);
        setSessionId(null);
        void loadList();
      }
    };
    bb.show();
    bb.onClick(onBack);
    return () => {
      bb.offClick(onBack);
      bb.hide();
    };
  }, [draft, sessionId, step]);

  useEffect(() => {
    const mb = getTg()?.MainButton;
    if (!mb || !draft || !sessionId || step !== 3 || !computed) return;
    const onClick = () => {
      void triggerBuild('build');
    };
    mb.setParams({
      text: 'Собрать пакет КП (PDF + XLSX + DOCX)',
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

  const duplicateSession = async (id: number) => {
    setBusy(true);
    try {
      const res = await callEndpoint<{ id: number; draft: KpDraft; computed: KpComputed }>('kp', { action: 'duplicate', id });
      haptics.notify('success');
      onToast(`Создана копия ${res.draft.kp_number}`);
      setSessionId(res.id);
      setDraft(res.draft);
      setComputed(res.computed);
      setStep(1);
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Ошибка копирования');
    } finally {
      setBusy(false);
    }
  };

  const deleteSession = async (id: number) => {
    try {
      await callEndpoint('kp', { action: 'delete', id });
      setSessions((prev) => prev.filter((s) => s.id !== id));
      haptics.impact('light');
      onToast('Черновик удалён');
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Ошибка удаления');
    }
  };

  const runAiTzImport = async () => {
    if (!tzText.trim()) return;
    setBusy(true);
    setAiStatus('Запускаю локальную модель Qwen3.5-2B...');
    try {
      const res = await callEndpoint<{ async?: boolean; jobId?: string; items?: unknown[] }>('ai', {
        action: 'parse_tz',
        text: tzText.trim(),
      });
      let parsed: Record<string, unknown> = res as Record<string, unknown>;
      if (res.async && res.jobId) {
        setAiStatus('Разбираю позиции, габариты и RAL-коды (20–50 сек)...');
        let done = false;
        for (let i = 0; i < 30; i += 1) {
          await new Promise((r) => setTimeout(r, 3000));
          const poll = await callEndpoint<{ status: string; result?: Record<string, unknown>; error?: string }>('ai', {
            action: 'poll_job',
            jobId: res.jobId,
          });
          if (poll.status === 'done' && poll.result) {
            parsed = poll.result;
            done = true;
            break;
          }
          if (poll.status === 'error') {
            throw new Error(poll.error || 'Ошибка локального AI');
          }
        }
        if (!done) throw new Error('Таймаут ожидания локального AI');
      }
      const created = await callEndpoint<{ id: number; draft: KpDraft; computed: KpComputed }>('kp', {
        action: 'create_from_tz',
        parsed,
      });
      setTzOpen(false);
      setTzText('');
      setSessionId(created.id);
      setDraft(created.draft);
      setComputed(created.computed);
      setStep(1);
      haptics.notify('success');
      onToast(`Создано КП ${created.draft.kp_number} из ТЗ`);
    } catch (e) {
      haptics.notify('error');
      onToast(e instanceof Error ? e.message : 'Ошибка разбора ТЗ');
    } finally {
      setAiStatus('');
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

  const addItem = async (preset?: Partial<KpItemDraft>) => {
    if (!draft) return;
    const item: KpItemDraft = {
      name: preset?.name || 'Встроенное изделие',
      zone: preset?.zone || 'Основная зона',
      dimensions: preset?.dimensions || '2400x2600x600',
      unit: preset?.unit || 'шт.',
      qty: preset?.qty || 1,
      materials: preset?.materials || 'Шпон ореха, матовая эмаль 2K',
      flags: preset?.flags || ['miter45'],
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

  const fitToTarget = async () => {
    if (!sessionId || !draft) return;
    const digits = Number(targetSumInput.replace(/[^\d]/g, ''));
    if (!digits || digits < 10000) {
      onToast('Введите целевую сумму от 10 000 ₽');
      return;
    }
    setBusy(true);
    try {
      const res = await callEndpoint<{ draft: KpDraft; computed: KpComputed }>('kp', {
        action: 'fit_target',
        id: sessionId,
        draft,
        targetTotal: digits,
      });
      setDraft(res.draft);
      setComputed(res.computed);
      haptics.notify('success');
      onToast(`Смета подогнана под ${formatRub(res.computed.totals.primary_total)}`);
    } catch (e) {
      haptics.notify('error');
      onToast(e instanceof Error ? e.message : 'Ошибка подгонки');
    } finally {
      setBusy(false);
    }
  };

  const triggerBuild = async (mode: 'build' | 'send_json') => {
    if (!sessionId || !draft) return;
    setBusy(true);
    try {
      await saveDraft(draft, 3);
      await callEndpoint('kp', { action: mode, id: sessionId, draft });
      haptics.notify('success');
      onToast(mode === 'build' ? 'Сборка пакета КП запущена! Файлы придут в чат через ~15 сек.' : 'Файл kp_data.json отправлен в чат');
    } catch (e) {
      haptics.notify('error');
      onToast(e instanceof Error ? e.message : 'Ошибка сборки');
    } finally {
      setBusy(false);
    }
  };

  // === LIST VIEW ===
  if (!draft || !sessionId) {
    return (
      <div className="space-y-4">
        <div>
          <h2 className="font-editorial text-3xl text-paper">Коммерческие предложения</h2>
          <p className="text-xs text-muted">PDF · 4-листный Excel · DOCX · текст для мессенджера</p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button type="button" onClick={createSession} disabled={busy} className="studio-btn-primary">
            <Plus className="h-4 w-4" />
            Новое КП
          </button>
          <button
            type="button"
            onClick={() => {
              haptics.impact('light');
              setTzOpen(true);
            }}
            disabled={busy}
            className="studio-btn-ghost border-brass/35 text-brass-bright"
          >
            <Sparkles className="h-4 w-4" />
            Из ТЗ через AI
          </button>
        </div>

        {tzOpen ? (
          <div className="studio-card space-y-3 border-brass/40 p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-paper">
                <Sparkles className="h-4 w-4 text-brass" />
                Разбор ТЗ локальной Qwen3.5-2B
              </div>
              <button type="button" onClick={() => setTzOpen(false)} className="text-muted">
                <X className="h-4 w-4" />
              </button>
            </div>
            <textarea
              className="studio-input"
              rows={4}
              placeholder="Вставьте сообщение от клиента или дизайнера: объект, размеры, материалы, коды RAL..."
              value={tzText}
              onChange={(e) => setTzText(e.target.value)}
            />
            {aiStatus ? (
              <div className="flex items-center gap-2 rounded-xl bg-brass/10 px-3 py-2 text-xs text-brass-bright">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {aiStatus}
              </div>
            ) : null}
            <button type="button" onClick={runAiTzImport} disabled={busy || !tzText.trim()} className="studio-btn-primary w-full">
              {busy ? 'Анализирую ТЗ...' : 'Разобрать и создать КП'}
            </button>
          </div>
        ) : null}

        <div className="space-y-2.5">
          {sessions.length === 0 ? (
            <div className="studio-card p-6 text-center text-sm text-muted">
              Черновиков пока нет. Нажмите «Новое КП» или вставьте текст ТЗ — бот сам посчитает смету.
            </div>
          ) : (
            sessions.map((s) => (
              <div key={s.id} className="studio-card flex items-center gap-2 p-3.5">
                <button
                  type="button"
                  onClick={() => openSession(s.id)}
                  className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-paper">{s.title || s.kpNumber}</div>
                    <div className="mt-0.5 text-[11px] text-muted">
                      {s.kpNumber} · {s.totals?.items_count || 0} поз. ·{' '}
                      <span className={s.status === 'building' ? 'text-brass-bright' : ''}>{s.status}</span>
                    </div>
                  </div>
                  <div className="num-tabular flex-shrink-0 text-sm font-semibold text-brass-bright">
                    {s.totals?.primary_total ? formatRub(s.totals.primary_total) : 'черновик'}
                  </div>
                </button>
                <div className="flex items-center gap-1 border-l border-paper/10 pl-2">
                  <button
                    type="button"
                    title="Дублировать"
                    onClick={() => duplicateSession(s.id)}
                    className="rounded-lg p-2 text-muted hover:bg-surface hover:text-paper"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Удалить"
                    onClick={() => deleteSession(s.id)}
                    className="rounded-lg p-2 text-muted hover:bg-alert/15 hover:text-alert"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  const filteredRal = ralCatalog.filter(
    (r) =>
      !ralQuery.trim() ||
      r.code.toLowerCase().includes(ralQuery.toLowerCase()) ||
      r.name.toLowerCase().includes(ralQuery.toLowerCase()),
  );

  // === 3-STEP EDITOR VIEW ===
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <button
            type="button"
            onClick={() => {
              setDraft(null);
              setSessionId(null);
              void loadList();
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-brass-bright"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Все КП
          </button>
          <h2 className="font-editorial text-2xl text-paper">{draft.kp_number}</h2>
        </div>
        <div className="num-tabular rounded-xl border border-brass/30 bg-brass/10 px-3 py-1.5 text-right">
          <div className="text-[10px] text-muted">Итого ({draft.tax_mode === 'usn' ? 'УСН' : `НДС ${draft.vat_rate}%`})</div>
          <div className="text-sm font-bold text-brass-bright">{computed ? formatRub(computed.totals.primary_total) : '—'}</div>
        </div>
      </div>

      {/* 3 clear labeled steps */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-paper/10 bg-surface p-1">
        {[
          { n: 1 as const, label: '1. Объект' },
          { n: 2 as const, label: '2. RAL и цены' },
          { n: 3 as const, label: '3. Сборка' },
        ].map((s) => (
          <button
            key={s.n}
            type="button"
            onClick={() => {
              haptics.selection();
              setStep(s.n);
            }}
            className={`rounded-xl py-2 text-xs font-semibold transition-all ${
              step === s.n ? 'bg-brass text-ink shadow' : 'text-muted hover:text-paper'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* STEP 1: CLIENT + OBJECT + QUICK ITEMS */}
      {step === 1 ? (
        <div className="space-y-4 text-xs">
          <div className="studio-card space-y-2.5 p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-brass-bright">Клиент и объект</div>
            <input
              className="studio-input"
              placeholder="Заказчик (имя / студия / компания)"
              value={draft.client.name}
              onChange={(e) => setDraft({ ...draft, client: { ...draft.client, name: e.target.value } })}
              onBlur={() => void saveDraft(draft)}
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                className="studio-input"
                placeholder="Объект (ЖК / кафе)"
                value={draft.client.object_name}
                onChange={(e) => setDraft({ ...draft, client: { ...draft.client, object_name: e.target.value } })}
                onBlur={() => void saveDraft(draft)}
              />
              <input
                className="studio-input"
                placeholder="Адрес / район"
                value={draft.client.address}
                onChange={(e) => setDraft({ ...draft, client: { ...draft.client, address: e.target.value } })}
                onBlur={() => void saveDraft(draft)}
              />
            </div>

            <div className="pt-1">
              <div className="mb-1.5 text-[11px] text-muted">Сегмент (подбор фото обложки PDF)</div>
              <div className="flex flex-wrap gap-1.5">
                {segments.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      haptics.selection();
                      void saveDraft({ ...draft, segment: s.id });
                    }}
                    className={`studio-chip ${draft.segment === s.id ? 'border-brass bg-brass text-ink' : 'border-paper/15 bg-surface text-muted'}`}
                  >
                    {s.short || s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-1">
              <div className="mb-1.5 text-[11px] text-muted">Налоговый режим</div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'both', label: 'НДС 22% + УСН' },
                  { id: 'usn', label: 'Без НДС (УСН)' },
                  { id: 'vat22', label: 'С НДС 22%' },
                  { id: 'vat20', label: 'С НДС 20%' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      haptics.selection();
                      void saveDraft({
                        ...draft,
                        tax_mode: t.id as KpDraft['tax_mode'],
                        vat_rate: t.id === 'vat20' ? 20 : 22,
                      });
                    }}
                    className={`studio-chip ${draft.tax_mode === t.id ? 'border-brass bg-brass text-ink' : 'border-paper/15 bg-surface text-muted'}`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold uppercase tracking-wider text-brass-bright">
                Изделия ({draft.items.length})
              </div>
              <button type="button" onClick={() => addItem()} className="inline-flex items-center gap-1 rounded-lg bg-brass px-3 py-1.5 text-xs font-semibold text-ink">
                <Plus className="h-3.5 w-3.5" /> Своё
              </button>
            </div>

            {/* Quick-add millwork presets */}
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
              {QUICK_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => addItem(p.item)}
                  className="studio-chip whitespace-nowrap border-brass/30 bg-brass/10 text-brass-bright"
                >
                  + {p.label}
                </button>
              ))}
            </div>

            {draft.items.map((item, idx) => (
              <div key={idx} className="studio-card space-y-2.5 p-3.5">
                <div className="flex items-center gap-2">
                  <input
                    className="studio-input font-medium"
                    value={item.name}
                    onChange={(e) => {
                      const next = [...draft.items];
                      next[idx] = { ...item, name: e.target.value };
                      setDraft({ ...draft, items: next });
                    }}
                    onBlur={() => void saveDraft(draft)}
                  />
                  <button
                    type="button"
                    onClick={() => void saveDraft({ ...draft, items: draft.items.filter((_, i) => i !== idx) })}
                    className="rounded-xl border border-alert/35 p-2.5 text-alert"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    className="studio-input"
                    placeholder="Зона"
                    value={item.zone}
                    onChange={(e) => {
                      const next = [...draft.items];
                      next[idx] = { ...item, zone: e.target.value };
                      setDraft({ ...draft, items: next });
                    }}
                    onBlur={() => void saveDraft(draft)}
                  />
                  <input
                    className="studio-input"
                    placeholder="ШхВхГ"
                    value={item.dimensions}
                    onChange={(e) => {
                      const next = [...draft.items];
                      next[idx] = { ...item, dimensions: e.target.value };
                      setDraft({ ...draft, items: next });
                    }}
                    onBlur={() => void saveDraft(draft)}
                  />
                  <input
                    type="number"
                    className="studio-input"
                    placeholder="Кол-во"
                    value={item.qty}
                    onChange={(e) => {
                      const next = [...draft.items];
                      next[idx] = { ...item, qty: Number(e.target.value) || 1 };
                      setDraft({ ...draft, items: next });
                    }}
                    onBlur={() => void saveDraft(draft)}
                  />
                </div>
                <input
                  className="studio-input"
                  placeholder="Материалы (шпон, эмаль, камень, фурнитура)"
                  value={item.materials}
                  onChange={(e) => {
                    const next = [...draft.items];
                    next[idx] = { ...item, materials: e.target.value };
                    setDraft({ ...draft, items: next });
                  }}
                  onBlur={() => void saveDraft(draft)}
                />
                <div className="flex flex-wrap gap-1.5">
                  {constructiveFlags.map((f) => {
                    const active = (item.flags || []).includes(f.id);
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          haptics.selection();
                          const set = new Set(item.flags || []);
                          if (set.has(f.id)) set.delete(f.id);
                          else set.add(f.id);
                          const next = [...draft.items];
                          next[idx] = { ...item, flags: Array.from(set) };
                          void saveDraft({ ...draft, items: next });
                        }}
                        className={`rounded-full border px-2.5 py-1 text-[10px] font-medium transition ${
                          active ? 'border-brass bg-brass/20 text-brass-bright' : 'border-paper/15 text-muted'
                        }`}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <button type="button" onClick={() => setStep(2)} className="studio-btn-primary w-full">
            Далее: RAL, цены и сроки →
          </button>
        </div>
      ) : null}

      {/* STEP 2: RAL SWATCHES + ECONOMICS + TERMS */}
      {step === 2 ? (
        <div className="space-y-4 text-xs">
          <div className="studio-card space-y-3 p-4">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold uppercase tracking-wider text-brass-bright">
                Свотчи RAL / NCS ({draft.color_swatches.length})
              </div>
            </div>
            {draft.color_swatches.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {draft.color_swatches.map((sw) => (
                  <button
                    key={sw.code}
                    type="button"
                    onClick={() => toggleSwatch({ code: sw.code, name: sw.name || '', hex: sw.hex || '#8E8477' })}
                    className="inline-flex items-center gap-1.5 rounded-full border border-brass/50 bg-brass/15 px-2.5 py-1 text-[11px] text-brass-bright"
                  >
                    <span className="h-3 w-3 rounded-full border border-paper/30" style={{ backgroundColor: sw.hex }} />
                    {sw.code} ×
                  </button>
                ))}
              </div>
            ) : null}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-3.5 w-3.5 text-muted" />
              <input
                className="studio-input pl-8"
                placeholder="Поиск цвета (например 7021, 9003, графит...)"
                value={ralQuery}
                onChange={(e) => setRalQuery(e.target.value)}
              />
            </div>
            <div className="grid max-h-48 grid-cols-2 gap-2 overflow-y-auto pr-0.5">
              {filteredRal.slice(0, 24).map((ral) => {
                const selected = draft.color_swatches.some((s) => s.code === ral.code);
                return (
                  <button
                    key={ral.code}
                    type="button"
                    onClick={() => toggleSwatch(ral)}
                    className={`flex items-center gap-2 rounded-xl border p-2 text-left transition ${
                      selected ? 'border-brass bg-brass/15' : 'border-paper/10 bg-surface'
                    }`}
                  >
                    <span className="h-6 w-6 flex-shrink-0 rounded-lg border border-paper/20" style={{ backgroundColor: ral.hex }} />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-paper">{ral.code}</span>
                      <span className="block truncate text-[10px] text-muted">{ral.name}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="studio-card space-y-3 p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-brass-bright">Подогнать смету под целевую сумму</div>
            <div className="flex gap-2">
              <input
                type="text"
                inputMode="numeric"
                className="studio-input num-tabular"
                placeholder="Например: 3 000 000"
                value={targetSumInput}
                onChange={(e) => setTargetSumInput(e.target.value)}
              />
              <button
                type="button"
                disabled={busy || !targetSumInput.trim()}
                onClick={fitToTarget}
                className="studio-btn-primary whitespace-nowrap py-2.5 text-xs"
              >
                Подогнать
              </button>
            </div>
            <p className="text-[11px] text-muted">
              Пропорционально пересчитает позиции, монтаж и доставку так, чтобы итог КП и все формулы Excel сошлись ровно в указанную сумму.
            </p>
          </div>

          <div className="studio-card space-y-3 p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-brass-bright">Цены и логистика</div>
            {draft.items.map((item, idx) => (
              <div key={idx} className="space-y-1.5 rounded-xl border border-paper/10 bg-surface p-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-paper">{item.name}</span>
                  <span className="num-tabular text-[11px] text-brass-bright">×{item.qty}</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <label className="text-[10px] text-muted">
                    Мат./ед.
                    <input
                      type="number"
                      className="studio-input mt-0.5"
                      value={item.materialUnit}
                      onChange={(e) => {
                        const next = [...draft.items];
                        next[idx] = { ...item, materialUnit: Number(e.target.value) || 0 };
                        setDraft({ ...draft, items: next });
                      }}
                      onBlur={() => void saveDraft(draft)}
                    />
                  </label>
                  <label className="text-[10px] text-muted">
                    Цех/ед.
                    <input
                      type="number"
                      className="studio-input mt-0.5"
                      value={item.workshopUnit}
                      onChange={(e) => {
                        const next = [...draft.items];
                        next[idx] = { ...item, workshopUnit: Number(e.target.value) || 0 };
                        setDraft({ ...draft, items: next });
                      }}
                      onBlur={() => void saveDraft(draft)}
                    />
                  </label>
                  <label className="text-[10px] text-muted">
                    Монт./ед.
                    <input
                      type="number"
                      className="studio-input mt-0.5"
                      value={item.montageUnit}
                      onChange={(e) => {
                        const next = [...draft.items];
                        next[idx] = { ...item, montageUnit: Number(e.target.value) || 0 };
                        setDraft({ ...draft, items: next });
                      }}
                      onBlur={() => void saveDraft(draft)}
                    />
                  </label>
                </div>
              </div>
            ))}

            <div className="grid grid-cols-2 gap-2">
              <label className="text-[11px] text-muted">
                Скидка, %
                <input
                  type="number"
                  className="studio-input mt-1"
                  value={draft.discount_percent}
                  onChange={(e) => void saveDraft({ ...draft, discount_percent: Number(e.target.value) || 0 })}
                />
              </label>
              <label className="text-[11px] text-muted">
                Монтаж, %
                <input
                  type="number"
                  className="studio-input mt-1"
                  value={draft.logistics.montage_percent}
                  onChange={(e) => void saveDraft({ ...draft, logistics: { ...draft.logistics, montage_percent: Number(e.target.value) || 0 } })}
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  const night = !draft.logistics.night_window;
                  void saveDraft({ ...draft, logistics: { ...draft.logistics, night_window: night, montage_percent: night ? 18 : 12 } });
                }}
                className={`studio-chip ${draft.logistics.night_window ? 'border-brass bg-brass/20 text-brass-bright' : 'border-paper/15 bg-surface text-muted'}`}
              >
                Ночное окно ТЦ/БЦ
              </button>
              <button
                type="button"
                onClick={() => void saveDraft({ ...draft, logistics: { ...draft.logistics, region_crating: !draft.logistics.region_crating } })}
                className={`studio-chip ${draft.logistics.region_crating ? 'border-brass bg-brass/20 text-brass-bright' : 'border-paper/15 bg-surface text-muted'}`}
              >
                Обрешётка в регион
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <input
                className="studio-input"
                placeholder="Срок производства"
                value={draft.terms.production_term}
                onChange={(e) => setDraft({ ...draft, terms: { ...draft.terms, production_term: e.target.value } })}
                onBlur={() => void saveDraft(draft)}
              />
              <input
                className="studio-input"
                placeholder="Оплата (50% / 30% / 20%)"
                value={draft.terms.payment_schedule}
                onChange={(e) => setDraft({ ...draft, terms: { ...draft.terms, payment_schedule: e.target.value } })}
                onBlur={() => void saveDraft(draft)}
              />
            </div>
          </div>

          <button type="button" onClick={() => setStep(3)} className="studio-btn-primary w-full">
            Далее: проверить итог и собрать →
          </button>
        </div>
      ) : null}

      {/* STEP 3: SUMMARY & GENERATE */}
      {step === 3 && computed ? (
        <div className="space-y-3 text-xs">
          <div className="studio-card space-y-3 border-brass/35 p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-brass-bright">Итог по КП</div>
                <div className="font-editorial text-2xl text-paper">{draft.client.object_name || draft.kp_number}</div>
                <div className="text-[11px] text-muted">{draft.client.name || 'Заказчик не указан'} · {draft.items.length} поз.</div>
              </div>
              <div className="num-tabular text-right">
                <div className="text-lg font-bold text-brass-bright">{formatRub(computed.totals.primary_total)}</div>
                <div className="text-[10px] text-muted">{draft.tax_mode === 'usn' ? 'Без НДС (УСН)' : `С НДС ${computed.vat_rate}%`}</div>
              </div>
            </div>

            <div className="space-y-1.5 border-t border-paper/10 pt-3">
              <div className="flex justify-between">
                <span className="text-muted">С НДС {computed.vat_rate}%</span>
                <strong className="num-tabular text-paper">{formatRub(computed.totals.with_vat)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Без НДС (УСН ИП)</span>
                <strong className="num-tabular text-paper">{formatRub(computed.totals.without_vat)}</strong>
              </div>
              <div className="flex justify-between text-[11px] text-muted">
                <span>Срок · Оплата</span>
                <span>{draft.terms.production_term} · {draft.terms.payment_schedule}</span>
              </div>
            </div>

            <div className="space-y-1.5 border-t border-paper/10 pt-3">
              {computed.cost_structure.map((c) => (
                <div key={c.label}>
                  <div className="flex justify-between text-[11px] text-muted">
                    <span>{c.label}</span>
                    <span className="num-tabular">{c.share_pct}%</span>
                  </div>
                  <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-paper/10">
                    <div className="h-1.5 rounded-full bg-gradient-to-r from-brass to-brass-bright" style={{ width: `${Math.min(100, c.share_pct)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="studio-card space-y-2 p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">Примечания аудита ТЗ (в PDF)</div>
            <textarea
              className="studio-input"
              rows={2}
              placeholder="По одному замечанию на строку (необязательно)"
              value={draft.audit_notes.join('\n')}
              onChange={(e) => setDraft({ ...draft, audit_notes: e.target.value.split('\n').filter(Boolean) })}
              onBlur={() => void saveDraft(draft)}
            />
          </div>

          <button type="button" disabled={busy} onClick={() => triggerBuild('build')} className="studio-btn-primary w-full">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            {busy ? 'Отправляю на сборку...' : 'Собрать пакет КП (PDF + XLSX + DOCX + TXT)'}
          </button>
          <button type="button" disabled={busy} onClick={() => triggerBuild('send_json')} className="studio-btn-ghost w-full">
            <FileDown className="h-4 w-4" />
            Отправить kp_data.json в чат
          </button>
        </div>
      ) : null}
    </div>
  );
}
