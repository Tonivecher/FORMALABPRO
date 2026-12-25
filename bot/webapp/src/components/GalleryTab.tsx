import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpToLine,
  Edit3,
  RefreshCw,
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
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<GalleryItem | null>(null);
  const [aiNotes, setAiNotes] = useState('');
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
      text: `Опубликовать правки (${pendingCount})`,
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

  const visibleItems = items.filter((it) => !it._hidden && (filter === 'all' || it.category === filter));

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
      onToast(`Запущена публикация (${res.dispatched} правок)`);
    } catch (e) {
      haptics.notify('error');
      onToast(e instanceof Error ? e.message : 'Не удалось запустить GitHub Actions');
    } finally {
      setBusy(false);
    }
  };

  const syncFromGit = async () => {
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
    setBusy(true);
    try {
      const copy = await callEndpoint<Partial<GalleryItem>>('ai', {
        action: 'gallery_copy',
        notes: aiNotes || editing.description,
        title: editing.title,
        category: editing.category,
        materials: editing.materials,
      });
      setEditing({ ...editing, ...copy });
      haptics.notify('success');
      onToast('Черновик обновлён AI-копирайтером');
    } catch (e) {
      haptics.notify('error');
      onToast(e instanceof Error ? e.message : 'Ошибка AI');
    } finally {
      setBusy(false);
    }
  };

  const firstTwoTags = (editing?.materials || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 2);

  return (
    <div className="space-y-4 pb-24">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-editorial text-2xl text-paper">Галерея сайта</h2>
          <p className="text-xs text-muted">{items.filter((i) => !i._hidden).length} активных кейсов</p>
        </div>
        <button
          type="button"
          onClick={syncFromGit}
          disabled={busy}
          className="inline-flex items-center gap-1.5 rounded-lg border border-paper/15 bg-graphite px-3 py-2 text-xs text-paper"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
          GitHub
        </button>
      </div>

      {pendingCount > 0 ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-brass/50 bg-brass/10 p-3">
          <div className="text-xs text-paper">
            В очереди правок: <strong className="text-brass-bright">{pendingCount}</strong>
          </div>
          <button
            type="button"
            onClick={publishAll}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brass px-3 py-2 text-xs font-semibold text-ink"
          >
            <Send className="h-3.5 w-3.5" />
            Опубликовать
          </button>
        </div>
      ) : null}

      <div className="flex gap-2 overflow-x-auto pb-1">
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
        <div className="studio-card p-6 text-center text-sm text-muted">Загружаю кейсы...</div>
      ) : (
        <div className="space-y-3">
          {visibleItems.map((item) => {
            const totalPhotos = 1 + (item.images?.length || 0);
            const imgUrl = item.image.startsWith('http') ? item.image : `${siteUrl.replace(/\/$/, '')}${item.image}`;
            return (
              <div key={item.id} className="studio-card overflow-hidden p-3">
                <div className="flex gap-3">
                  <img
                    src={imgUrl}
                    alt={item.title}
                    className="h-20 w-20 flex-shrink-0 rounded-lg border border-paper/10 object-cover"
                    loading="lazy"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="truncate text-sm font-semibold text-paper">{item.title}</h3>
                      <span className="rounded bg-paper/10 px-1.5 py-0.5 text-[10px] text-brass-bright">{totalPhotos} ф.</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted">{item.category} · {item.span}</p>
                    <p className="mt-1 line-clamp-2 text-xs text-paper/75">{item.description}</p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-paper/10 pt-2.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => queueOp({ op: 'reorder', move: { id: item.id, direction: 'top' } }, 'Поднято в топ (в очереди)')}
                      className="rounded-md border border-paper/15 p-1.5 text-muted hover:text-paper"
                      aria-label="В начало"
                    >
                      <ArrowUpToLine className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => queueOp({ op: 'reorder', move: { id: item.id, direction: 'up' } }, 'Сдвинуто выше')}
                      className="rounded-md border border-paper/15 p-1.5 text-muted hover:text-paper"
                      aria-label="Выше"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => queueOp({ op: 'reorder', move: { id: item.id, direction: 'down' } }, 'Сдвинуто ниже')}
                      className="rounded-md border border-paper/15 p-1.5 text-muted hover:text-paper"
                      aria-label="Ниже"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        haptics.impact('light');
                        setAiNotes('');
                        setEditing({ ...item });
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-brass/40 px-2.5 py-1.5 text-xs text-brass-bright"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Править
                    </button>
                    <button
                      type="button"
                      onClick={() => queueOp({ op: 'delete_case', id: item.id }, 'Удаление добавлено в очередь')}
                      className="rounded-md border border-alert/35 p-1.5 text-alert"
                      aria-label="Удалить"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editing ? (
        <div className="fixed inset-0 z-50 flex items-end bg-ink/85 p-3">
          <div className="max-h-[90vh] w-full overflow-y-auto rounded-2xl border border-brass/35 bg-graphite p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-editorial text-xl text-paper">Правка кейса</h3>
              <button type="button" onClick={() => setEditing(null)} className="rounded-lg border border-paper/15 p-1.5">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block text-muted">Название</label>
                <input
                  className="studio-input"
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-muted">Категория</label>
                  <select
                    className="studio-input"
                    value={editing.category}
                    onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-muted">Формат</label>
                  <select
                    className="studio-input"
                    value={editing.span}
                    onChange={(e) => setEditing({ ...editing, span: e.target.value })}
                  >
                    {spans.map((s) => (
                      <option key={s.id} value={s.id}>{s.id}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-muted">
                  Материалы (первые 2 тега до 32 символов:{' '}
                  {firstTwoTags.map((t, i) => (
                    <span key={i} className={t.length > 32 ? 'text-alert' : 'text-brass-bright'}>
                      {t.length}/32{' '}
                    </span>
                  ))}
                  )
                </label>
                <textarea
                  rows={2}
                  className="studio-input"
                  value={editing.materials || ''}
                  onChange={(e) => setEditing({ ...editing, materials: e.target.value })}
                />
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {materialSuggestions.slice(0, 6).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() =>
                        setEditing({
                          ...editing,
                          materials: editing.materials ? `${editing.materials.replace(/\.$/, '')}, ${m}` : m,
                        })
                      }
                      className="rounded border border-paper/10 bg-surface px-2 py-1 text-[10px] text-muted"
                    >
                      + {m}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-muted">Описание</label>
                <textarea
                  rows={3}
                  className="studio-input"
                  value={editing.description}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                />
              </div>
              <div className="rounded-xl border border-paper/10 bg-surface p-2.5">
                <label className="mb-1 block text-muted">Заметка для AI-переписывания</label>
                <div className="flex gap-2">
                  <input
                    className="studio-input"
                    placeholder="Например: шпон ореха, латунь, Хамовники"
                    value={aiNotes}
                    onChange={(e) => setAiNotes(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={runAiRewrite}
                    disabled={busy}
                    className="inline-flex items-center gap-1 rounded-lg border border-brass bg-brass/15 px-3 text-xs font-medium text-brass-bright"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    AI
                  </button>
                </div>
              </div>
              <div className="flex gap-2 pt-2">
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
                      },
                      'Правка кейса добавлена в очередь',
                    );
                    setEditing(null);
                  }}
                  className="flex-1 rounded-xl bg-brass py-3 text-sm font-semibold text-ink"
                >
                  Сохранить в очередь
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
