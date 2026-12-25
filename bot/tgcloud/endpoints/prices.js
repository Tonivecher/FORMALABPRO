import { EndpointError } from 'sdk';
import { canManageKp, ensureUser } from '../lib/auth.js';
import { listPricePresets, updatePricePreset } from '../lib/kpCalc.js';

export default async function (input, ctx) {
  const tgUser = ctx?.initData?.user;
  if (!tgUser?.id) throw new EndpointError('Unauthorized', { code: 'UNAUTHORIZED' });
  const user = await ensureUser(tgUser);
  if (!canManageKp(user.role)) throw new EndpointError('Forbidden', { code: 'FORBIDDEN' });

  const action = String(input?.action || 'list');
  if (action === 'list') {
    return { items: await listPricePresets() };
  }
  if (action === 'update') {
    const code = String(input?.code || '');
    if (!code) throw new EndpointError('Missing code', { code: 'VALIDATION_ERROR' });
    const updated = await updatePricePreset(code, input?.patch || {});
    if (!updated) throw new EndpointError('Preset not found', { code: 'NOT_FOUND' });
    return { ok: true, item: updated, items: await listPricePresets() };
  }
  throw new EndpointError('Unknown prices action', { code: 'INVALID_ACTION' });
}
