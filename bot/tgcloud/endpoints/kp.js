import { api, db, EndpointError, InputFile } from 'sdk';
import { desc, eq } from 'sdk/db';
import { kpSessions } from '../schema.js';
import { canManageKp, ensureUser, isOwner } from '../lib/auth.js';
import { dispatchWorkflow } from '../lib/github.js';
import { nowSec, utf8ToBytes } from '../lib/html.js';
import {
  createEmptyKpDraft,
  estimateItemFromPresets,
  listPricePresets,
  recalculateKp,
} from '../lib/kpCalc.js';
import { fitDraftToTargetTotal } from '../lib/quickKp.js';

async function loadOwnedSession(id, tgUser, role) {
  const numId = Number(id);
  if (!Number.isFinite(numId) || numId <= 0) {
    throw new EndpointError('Некорректный ID КП', { code: 'VALIDATION_ERROR' });
  }
  const row = await db.select().from(kpSessions).where(eq(kpSessions.id, numId)).get();
  if (!row) throw new EndpointError('КП не найдено', { code: 'NOT_FOUND' });
  if (Number(row.ownerTgId) !== Number(tgUser.id) && !isOwner(role)) {
    throw new EndpointError('Нет доступа к этому КП', { code: 'FORBIDDEN' });
  }
  return row;
}

export default async function (input, ctx) {
  const tgUser = ctx?.initData?.user;
  if (!tgUser?.id) throw new EndpointError('Unauthorized', { code: 'UNAUTHORIZED' });
  const user = await ensureUser(tgUser);
  if (!canManageKp(user.role)) throw new EndpointError('Forbidden', { code: 'FORBIDDEN' });

  const action = String(input?.action || 'list');
  const presets = await listPricePresets();

  if (action === 'list') {
    const rows = await db
      .select()
      .from(kpSessions)
      .where(eq(kpSessions.ownerTgId, Number(tgUser.id)))
      .orderBy(desc(kpSessions.updatedAt))
      .limit(20)
      .all();
    return {
      sessions: rows.map((r) => ({
        id: r.id,
        kpNumber: r.kpNumber,
        title: r.title,
        segment: r.segment,
        status: r.status,
        currentStep: r.currentStep,
        updatedAt: r.updatedAt,
        totals: r.data?.computed?.totals || null,
      })),
    };
  }

  if (action === 'get') {
    const row = await loadOwnedSession(input?.id, tgUser, user.role);
    const draft = row.data?.draft || createEmptyKpDraft(row.kpNumber, row.segment);
    return { id: row.id, status: row.status, draft, computed: recalculateKp(draft, presets) };
  }

  if (action === 'create') {
    const y = new Date().getFullYear();
    const num = `FL-${y}/${String(Math.floor(100 + Math.random() * 899))}`;
    const draft = createEmptyKpDraft(num, input?.segment || 'private');
    const computed = recalculateKp(draft, presets);
    const ts = nowSec();
    const inserted = await db
      .insert(kpSessions)
      .values({
        kpNumber: num,
        ownerTgId: Number(tgUser.id),
        status: 'draft',
        currentStep: 1,
        title: num,
        segment: draft.segment,
        data: { draft, computed },
        createdAt: ts,
        updatedAt: ts,
      })
      .returning({ id: kpSessions.id });
    return { id: inserted?.[0]?.id || 0, status: 'draft', draft, computed };
  }

  if (action === 'create_from_tz') {
    const parsed = input?.parsed || {};
    const y = new Date().getFullYear();
    const num = `FL-${y}/${String(Math.floor(100 + Math.random() * 899))}`;
    const draft = createEmptyKpDraft(num, parsed.segment || 'private');
    draft.client.name = String(parsed.clientName || '');
    draft.client.object_name = String(parsed.objectName || 'Объект по ТЗ');
    draft.client.address = String(parsed.address || '');
    draft.audit_notes = Array.isArray(parsed.auditNotes) ? parsed.auditNotes : [];
    if (Array.isArray(parsed.ralCodes) && parsed.ralCodes.length) {
      draft.color_swatches = parsed.ralCodes.map((code) => ({
        code: String(code),
        name: 'По вееру',
        hex: '#8E8477',
        finish: 'Матовая эмаль 2K',
        zone: 'По ТЗ',
      }));
    }
    if (Array.isArray(parsed.items) && parsed.items.length) {
      draft.items = parsed.items.map((it) => {
        const est = estimateItemFromPresets(it, presets);
        return { ...it, ...est, complexity: 1 };
      });
    }
    const computed = recalculateKp(draft, presets);
    const ts = nowSec();
    const title = draft.client.object_name || draft.client.name || num;
    const inserted = await db
      .insert(kpSessions)
      .values({
        kpNumber: num,
        ownerTgId: Number(tgUser.id),
        status: 'draft',
        currentStep: 1,
        title,
        segment: draft.segment,
        data: { draft, computed },
        createdAt: ts,
        updatedAt: ts,
      })
      .returning({ id: kpSessions.id });
    return { id: inserted?.[0]?.id || 0, status: 'draft', draft, computed };
  }

  if (action === 'duplicate') {
    const row = await loadOwnedSession(input?.id, tgUser, user.role);
    const y = new Date().getFullYear();
    const num = `FL-${y}/${String(Math.floor(100 + Math.random() * 899))}`;
    const srcDraft = row.data?.draft || createEmptyKpDraft(num, row.segment);
    const draft = {
      ...srcDraft,
      kp_number: num,
      client: { ...(srcDraft.client || {}), object_name: `${srcDraft.client?.object_name || 'Копия'} (копия)` },
    };
    const computed = recalculateKp(draft, presets);
    const ts = nowSec();
    const inserted = await db
      .insert(kpSessions)
      .values({
        kpNumber: num,
        ownerTgId: Number(tgUser.id),
        status: 'draft',
        currentStep: 1,
        title: draft.client.object_name || num,
        segment: draft.segment || 'private',
        data: { draft, computed },
        createdAt: ts,
        updatedAt: ts,
      })
      .returning({ id: kpSessions.id });
    return { id: inserted?.[0]?.id || 0, status: 'draft', draft, computed };
  }

  if (action === 'delete') {
    const row = await loadOwnedSession(input?.id, tgUser, user.role);
    await db.delete(kpSessions).where(eq(kpSessions.id, row.id)).run();
    return { ok: true, deleted: row.id };
  }

  if (action === 'estimate_item') {
    return estimateItemFromPresets(input?.item || {}, presets);
  }

  if (action === 'fit_target') {
    const row = await loadOwnedSession(input?.id, tgUser, user.role);
    const id = row.id;
    const targetTotal = Number(input?.targetTotal || 0);
    const baseDraft = input?.draft || row.data?.draft;
    if (!baseDraft || targetTotal < 10000) {
      throw new EndpointError('Укажите целевую сумму от 10 000 ₽', { code: 'VALIDATION_ERROR' });
    }
    const res = fitDraftToTargetTotal(baseDraft, targetTotal, presets);
    const title = res.draft.client?.object_name || res.draft.client?.name || res.draft.kp_number;
    await db
      .update(kpSessions)
      .set({
        title,
        segment: res.draft.segment || 'private',
        data: { draft: res.draft, computed: res.computed },
        updatedAt: nowSec(),
      })
      .where(eq(kpSessions.id, id))
      .run();
    return { ok: true, id, draft: res.draft, computed: res.computed, fitted: res.fitted };
  }

  if (action === 'save') {
    const row = await loadOwnedSession(input?.id, tgUser, user.role);
    const id = row.id;
    const draft = input?.draft;
    if (!draft) throw new EndpointError('Invalid draft payload', { code: 'VALIDATION_ERROR' });
    const computed = recalculateKp(draft, presets);
    const title = draft.client?.object_name || draft.client?.name || draft.kp_number;
    await db
      .update(kpSessions)
      .set({
        title,
        segment: draft.segment || 'private',
        currentStep: Number(input?.currentStep) || 1,
        data: { draft, computed },
        updatedAt: nowSec(),
      })
      .where(eq(kpSessions.id, id))
      .run();
    return { ok: true, id, draft, computed };
  }

  if (action === 'build' || action === 'send_json') {
    const row = await loadOwnedSession(input?.id, tgUser, user.role);
    const id = row.id;
    const draft = input?.draft || row.data?.draft;
    const computed = recalculateKp(draft, presets);

    if (action === 'send_json') {
      const bytes = utf8ToBytes(JSON.stringify(computed, null, 2));
      await api.sendDocument({
        chat_id: tgUser.id,
        document: new InputFile(bytes, `kp_data_${computed.kp_number.replace(/[^\w-]+/g, '_')}.json`, {
          type: 'application/json',
        }),
        caption: `КП ${computed.kp_number} — JSON для локальной генерации PDF/XLSX/DOCX/TXT`,
      });
      return { ok: true, sent: true };
    }

    const res = await dispatchWorkflow('kp_generate', {
      kp_data: computed,
      notify_chat_id: tgUser.id,
      requested_by: tgUser.id,
    });
    if (!res.ok) {
      throw new EndpointError(res.error || 'Dispatch error', { code: res.code || 'DISPATCH_ERROR' });
    }
    await db
      .update(kpSessions)
      .set({ status: 'building', data: { draft, computed }, updatedAt: nowSec() })
      .where(eq(kpSessions.id, id))
      .run();
    return { ok: true, dispatched: true };
  }

  throw new EndpointError('Unknown kp action', { code: 'INVALID_ACTION' });
}
