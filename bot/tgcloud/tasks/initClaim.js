import { db, kv } from 'sdk';
import { eq } from 'sdk/db';
import { users } from '../schema.js';
import { listOwners, setClaimCode } from '../lib/auth.js';

export default async function (input) {
  if (Number(input?.cleanupTestUserId) === 999999001) {
    await db.delete(users).where(eq(users.tgId, 999999001)).run();
  }

  const owners = await listOwners();
  if (owners.length > 0) {
    return { hasOwners: true, count: owners.length };
  }

  let code = await kv.get('auth:claim_code', { consistent: true });
  if (!code) {
    code = await setClaimCode();
  }
  console.log('BOOTSTRAP_CLAIM_CODE:', code);
  return { hasOwners: false, code };
}
