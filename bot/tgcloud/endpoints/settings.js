import { db, EndpointError, kv } from 'sdk';
import { desc } from 'sdk/db';
import { guestBriefs } from '../schema.js';
import {
  ensureUser,
  isOwner,
  listUsers,
  ROLES,
  setClaimCode,
  setUserRole,
} from '../lib/auth.js';
import { getIntegrationStatus } from '../lib/github.js';

export default async function (input, ctx) {
  const tgUser = ctx?.initData?.user;
  if (!tgUser?.id) throw new EndpointError('Unauthorized', { code: 'UNAUTHORIZED' });
  const user = await ensureUser(tgUser);
  if (!isOwner(user.role)) throw new EndpointError('Owner access required', { code: 'FORBIDDEN' });

  const action = String(input?.action || 'status');

  if (action === 'status') {
    const users = await listUsers();
    const briefs = await db.select().from(guestBriefs).orderBy(desc(guestBriefs.createdAt)).limit(20).all();
    return {
      integrations: await getIntegrationStatus(),
      users: users.map((u) => ({
        tgId: u.tgId,
        username: u.username,
        firstName: u.firstName,
        lastName: u.lastName,
        role: u.role,
      })),
      briefs,
    };
  }

  if (action === 'save_secret') {
    const key = String(input?.key || '');
    const value = String(input?.value || '').trim();
    const allowed = {
      worker_url: 'config:worker_url',
      worker_token: 'secret:worker_token',
      github_pat: 'secret:github_pat',
      ai_api_key: 'secret:ai_api_key',
      search_api_key: 'secret:search_api_key',
      github_repo: 'config:github_repo',
      ai_provider: 'config:ai_provider',
      ai_model: 'config:ai_model',
      ai_base: 'config:ai_base',
    };
    if (!allowed[key] || !value) {
      throw new EndpointError('Недопустимый ключ или пустое значение', { code: 'VALIDATION_ERROR' });
    }
    await kv.set(allowed[key], value);
    return { ok: true, integrations: await getIntegrationStatus() };
  }

  if (action === 'set_role') {
    const targetId = Number(input?.tgId);
    const nextRole = String(input?.role || '');
    if (!targetId || ![ROLES.FULL, ROLES.GALLERY, ROLES.BLOCKED, ROLES.PENDING].includes(nextRole)) {
      throw new EndpointError('Некорректный пользователь или роль', { code: 'VALIDATION_ERROR' });
    }
    if (targetId === tgUser.id) {
      throw new EndpointError('Нельзя снять права с самого себя', { code: 'SELF_LOCKOUT' });
    }
    await setUserRole(targetId, nextRole);
    return { ok: true, users: await listUsers() };
  }

  if (action === 'new_claim') {
    const code = await setClaimCode();
    return { ok: true, code };
  }

  throw new EndpointError('Unknown settings action', { code: 'INVALID_ACTION' });
}
