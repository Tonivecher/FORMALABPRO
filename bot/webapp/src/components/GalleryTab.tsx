import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpToLine,
  Loader2,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { callEndpoint, getTg, haptics } from '../lib/telegram';
import type { CatalogItem, GalleryItem } from '../types';

interface Props {
  siteUrl: string;
  categories: CatalogItem[];
  spans: CatalogItem[];
  materialSuggestions: string[];
  onPendingChange: (n: number) => void;
  onToast: (msg: string) => void;
}

export function GalleryTab({
  siteUrl,
  categories,
  spans,
  materialSuggestions,
  onPendingChange,
  onToast,
}: Props) {
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<GalleryItem | null>(null);
  const [aiNotes, setAiNotes] = useState('');
  const [aiWorking, setAiWorking] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await callEndpoint<{ items: GalleryItem[]; pendingCount: number }>('gallery', { action: 'list' });
      setItems(res.items || []);
      setPendingCount(res.pendingCount || 0);
      onPendingChange(res.pendingCount || 0);
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Ошибка загрузки');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    const bb = getTg()?.BackButton;
    if (!bb || !editing) return;
    const onBack = () => setEditing(null);
    bb.show();
    bb.onClick(onBack);
    return () => {
      bb.offClick(onBack);
      bb.hide();
    };
  }, [editing]);

  useEffect(() => {
    const mb = getTg()?.MainButton;
    if (!mb || pendingCount <= 0 || editing) return;
    const onClick = () => {
      void publishAll();
    };
    mb.setParams({
      text: `Опубликовать на сайт (${pendingCount})`,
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
  }, [pendingCount, editing, busy]);

  const visibleItems = items.filter((it) => {
    if (it._hidden) return false;
    if (filter !== 'all' && it.category !== filter) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        it.title.toLowerCase().includes(q) ||
        (it.materials || '').toLowerCase().includes(q) ||
        (it.description || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const queueOp = async (op: Record<string, unknown>, label: string) => {
    haptics.impact('light');
    try {
      const res = await callEndpoint<{ items: GalleryItem[]; pendingCount: number }>('gallery', {
        action: 'queue_op',
        op,
      });
      setItems(res.items || []);
      setPendingCount(res.pendingCount || 0);
      onPendingChange(res.pendingCount || 0);
      onToast(label);
    } catch (e) {
      haptics.notify('error');
      onToast(e instanceof Error ? e.message : 'Ошибка операции');
    }
  };

  const publishAll = async () => {
    setBusy(true);
    haptics.impact('medium');
    try {
      const res = await callEndpoint<{ dispatched: number }>('gallery', { action: 'publish' });
      setPendingCount(0);
      onPendingChange(0);
      haptics.notify('success');
      onToast(`Публикация запущена (${res.dispatched} правок)`);
    } catch (e) {
      haptics.notify('error');
      onToast(e instanceof Error ? e.message : 'Не удалось запустить публикацию');
    } finally {
      setBusy(false);
    }
  };

  const syncFromSite = async () => {
    setBusy(true);
    try {
      const res = await callEndpoint<{ count: number; items: GalleryItem[] }>('gallery', { action: 'sync' });
      setItems(res.items || []);
      haptics.notify('success');
      onToast(`Синхронизировано ${res.count} кейсов`);
    } catch (e) {
      haptics.notify('error');
      onToast(e instanceof Error ? e.message : 'Ошибка синхронизации');
    } finally {
      setBusy(false);
    }
  };

  const runAiRewrite = async () => {
    if (!editing) return;
    setAiWorking(true);
    try {
      const res = await callEndpoint<{ async?: boolean; jobId?: string } & Partial<GalleryItem>>('ai', {
        action: 'gallery_copy',
        notes: aiNotes || editing.description,
        title: editing.title,
        category: editing.category,
        materials: editing.materials,
      });
      let copy: Partial<GalleryItem> = res;
      if (res.async && res.jobId) {
        onToast('Qwen3.5-2B переписывает текст (20–40 сек)...');
        for (let i = 0; i < 25; i += 1) {
          await new Promise((r) => setTimeout(r, 3000));
          const poll = await callEndpoint<{ status: string; result?: Partial<GalleryItem>; error?: string }>('ai', {
            action: 'poll_job',
            jobId: res.jobId,
          });
          if (poll.status === 'done' && poll.result) {
            copy = poll.result;
            break;
          }
          if (poll.status === 'error') throw new Error(poll.error || 'Ошибка локального AI');
        }
      }
      setEditing({ ...editing, ...copy });
      haptics.notify('success');
      onToast('Текст обновлён локальным AI');
    } catch (e) {
      haptics.notify('error');
      onToast(e instanceof Error ? e.message : 'Ошибка AI');
    } finally {
      setAiWorking(false);
    }
  };

  const firstTwoTags = (editing?.materials || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 2);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-editorial text-3xl text-paper">Портфолио</h2>
          <p className="text-xs text-muted">{items.filter((i) => !i._hidden).length} кейсов на formalabpro.tech</p>
        </div>
        <button type="button" onClick={syncFromSite} disabled={busy} className="studio-btn-ghost">
          <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
          Синхр.
        </button>
      </div>

      {pendingCount > 0 ? (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-brass/50 bg-brass/15 p-3.5">
          <div className="text-xs text-paper">
            Готово к выкладке: <strong className="text-brass-bright">{pendingCount}</strong>
          </div>
          <button type="button" onClick={publishAll} disabled={busy} className="studio-btn-primary py-2 text-xs">
            <Send className="h-3.5 w-3.5" />
            Выложить
          </button>
        </div>
      ) : null}

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-muted" />
        <input
          className="studio-input pl-10"
          placeholder="Поиск по названию или материалам..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
        <button
          type="button"
          onClick={() => {
            haptics.selection();
            setFilter('all');
          }}
          className={`studio-chip whitespace-nowrap ${filter === 'all' ? 'border-brass bg-brass text-ink' : 'border-paper/15 bg-graphite text-muted'}`}
        >
          Все
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => {
              haptics.selection();
              setFilter(c.id);
            }}
            className={`studio-chip whitespace-nowrap ${filter === c.id ? 'border-brass bg-brass text-ink' : 'border-paper/15 bg-graphite text-muted'}`}
          >
            {c.short || c.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-3">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-44 animate-pulse rounded-2xl bg-graphite" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {visibleItems.map((item) => {
            const totalPhotos = 1 + (item.images?.length || 0);
            const imgUrl = item.image.startsWith('http') ? item.image : `${siteUrl.replace(/\/$/, '')}${item.image}`;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  haptics.impact('light');
                  setEditing(item);
                  setAiNotes('');
                }}
                className="group relative overflow-hidden rounded-2xl border border-paper/10 bg-graphite text-left shadow-lg transition active:scale-[0.98]"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface">
                  <img
                    src={imgUrl}
                    alt={item.title}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/20 to-transparent" />
                  <span className="absolute right-2 top-2 rounded-full bg-ink/75 px-2 py-0.5 text-[10px] font-medium text-paper backdrop-blur">
                    {totalPhotos} ф.
                  </span>
                </div>
                <div className="p-2.5">
                  <div className="truncate text-xs font-semibold text-paper">{item.title}</div>
                  <div className="mt-0.5 truncate text-[10px] text-brass-bright/90">{item.category}</div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Full-screen Case Editor Sheet */}
      {editing ? (
        <div className="fixed inset-0 z-40 overflow-y-auto bg-ink/95 p-4 pb-24 backdrop-blur-xl">
          <div className="mx-auto max-w-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-2xl text-paper">Редактирование кейса</h3>
              <button type="button" onClick={() => setEditing(null)} className="rounded-xl border border-paper/15 p-2 text-muted">
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Quick order & delete bar */}
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => queueOp({ op: 'reorder', move: { id: editing.id, direction: 'top' } }, 'Поднят на 1-е место')}
                className="studio-chip border-paper/15 bg-graphite text-paper"
              >
                <ArrowUpToLine className="h-3 w-3 text-brass" /> 1-е место
              </button>
              <button
                type="button"
                onClick={() => queueOp({ op: 'reorder', move: { id: editing.id, direction: 'up' } }, 'Сдвинут выше')}
                className="studio-chip border-paper/15 bg-graphite text-paper"
              >
                <ArrowUp className="h-3 w-3" /> Выше
              </button>
              <button
                type="button"
                onClick={() => queueOp({ op: 'reorder', move: { id: editing.id, direction: 'down' } }, 'Сдвинут ниже')}
                className="studio-chip border-paper/15 bg-graphite text-paper"
              >
                <ArrowDown className="h-3 w-3" /> Ниже
              </button>
              <button
                type="button"
                onClick={() => {
                  void queueOp({ op: 'delete_case', id: editing.id }, 'Кейс помечен к удалению');
                  setEditing(null);
                }}
                className="studio-chip ml-auto border-alert/35 bg-alert/10 text-alert"
              >
                <Trash2 className="h-3 w-3" /> Удалить
              </button>
            </div>

            <div className="studio-card space-y-2.5 border-brass/30 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-brass-bright">
                <Sparkles className="h-3.5 w-3.5" />
                Локальный AI-копирайтер (Qwen3.5-2B)
              </div>
              <input
                className="studio-input"
                placeholder="Пара слов о проекте: шпон ореха, латунь, запил 45, ЖК..."
                value={aiNotes}
                onChange={(e) => setAiNotes(e.target.value)}
              />
              <button type="button" onClick={runAiRewrite} disabled={aiWorking} className="studio-btn-ghost w-full border-brass/35 text-brass-bright">
                {aiWorking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                {aiWorking ? 'Генерирую описание...' : 'Переписать карточку через AI'}
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <input
                className="studio-input font-semibold"
                placeholder="Название кейса"
                value={editing.title}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
              />

              <div className="grid grid-cols-2 gap-2">
                <select
                  className="studio-input"
                  value={editing.category}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <select
                  className="studio-input"
                  value={editing.span}
                  onChange={(e) => setEditing({ ...editing, span: e.target.value as GalleryItem['span'] })}
                >
                  {spans.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-[11px] text-muted">
                  <span>Материалы (первые 2 тега ≤ 32 симв.)</span>
                  <span className={firstTwoTags.some((t) => t.length > 32) ? 'text-alert' : 'text-brass-bright'}>
                    {firstTwoTags.map((t) => t.length).join(' / ') || '0'}
                  </span>
                </div>
                <input
                  className="studio-input"
                  value={editing.materials}
                  onChange={(e) => setEditing({ ...editing, materials: e.target.value })}
                />
                <div className="no-scrollbar mt-1.5 flex gap-1.5 overflow-x-auto pb-1">
                  {materialSuggestions.slice(0, 8).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        const cur = (editing.materials || '').replace(/\.$/, '').trim();
                        setEditing({ ...editing, materials: cur ? `${cur}, ${m}.` : `${m}.` });
                      }}
                      className="rounded-full border border-paper/15 bg-surface px-2.5 py-1 text-[10px] whitespace-nowrap text-muted"
                    >
                      + {m}
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                className="studio-input"
                rows={3}
                placeholder="Описание проекта"
                value={editing.description}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
              />
              <textarea
                className="studio-input"
                rows={2}
                placeholder="Задача"
                value={editing.task}
                onChange={(e) => setEditing({ ...editing, task: e.target.value })}
              />
              <textarea
                className="studio-input"
                rows={2}
                placeholder="Объём работ"
                value={editing.scope}
                onChange={(e) => setEditing({ ...editing, scope: e.target.value })}
              />
              <textarea
                className="studio-input"
                rows={2}
                placeholder="Итог"
                value={editing.result}
                onChange={(e) => setEditing({ ...editing, result: e.target.value })}
              />
            </div>

            <button
              type="button"
              onClick={async () => {
                await queueOp(
                  {
                    op: 'update_case',
                    id: editing.id,
                    title: editing.title,
                    category: editing.category,
                    span: editing.span,
                    materials: editing.materials,
                    description: editing.description,
                    task: editing.task,
                    scope: editing.scope,
                    result: editing.result,
                    alt: editing.alt || editing.title,
                  },
                  'Правки добавлены в очередь публикации',
                );
                setEditing(null);
              }}
              className="studio-btn-primary w-full"
            >
              Сохранить правки
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
