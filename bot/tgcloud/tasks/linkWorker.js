import { fetch, kv } from 'sdk';
import { isValidHttpsUrl } from '../lib/html.js';

export default async function (input) {
  const url = String(input?.url || '').trim().replace(/\/+$/, '');
  const code = String(input?.code || '').trim();
  if (!isValidHttpsUrl(url) || !code) {
    return { ok: false, error: 'Missing valid https url or one-time bootstrap code' };
  }
  const res = await fetch(`${url}/api/bootstrap-claim`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  if (!res.ok) {
    return { ok: false, status: res.status };
  }
  const data = await res.json();
  if (!data?.ok || !data?.worker_token) {
    return { ok: false, error: 'Bootstrap claim did not return token' };
  }
  await kv.set('config:worker_url', url);
  await kv.set('secret:worker_token', String(data.worker_token));
  return { ok: true, linked: url };
}
