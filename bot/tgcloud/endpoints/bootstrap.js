import { db, EndpointError } from 'sdk';
import { eq } from 'sdk/db';
import { galleryDrafts, galleryPendingOps, kpSessions } from '../schema.js';
import {
  canManageGallery,
  canManageKp,
  ensureUser,
  isOwner,
  ROLES,
} from '../lib/auth.js';
import {
  CATEGORIES,
  CONSTRUCTIVE_FLAGS,
  MATERIAL_SUGGESTIONS,
  RAL_CATALOG,
  SEGMENTS,
  SITE_URL,
  SPANS,
  STUDIO,
} from '../lib/config.js';
import { ensureGallerySeeded, getIntegrationStatus } from '../lib/github.js';
import { ensurePricePresets } from '../lib/kpCalc.js';

export default async function (_input, ctx) {
  const tgUser = ctx?.initData?.user;
  if (!tgUser?.id) {
    throw new EndpointError('Missing Telegram initData user', { code: 'UNAUTHORIZED' });
  }

  const userRow = await ensureUser(tgUser);
  const role = userRow?.role || ROLES.PENDING;
  const baseProfile = {
    id: tgUser.id,
    username: tgUser.username || null,
    firstName: tgUser.first_name || '',
    lastName: tgUser.last_name || '',
    role,
  };

  if (role === ROLES.PENDING || role === ROLES.BLOCKED) {
    return {
      authorized: false,
      user: baseProfile,
      studio: {
        name: STUDIO.name,
        address: STUDIO.address,
        phone: STUDIO.phone,
        email: STUDIO.email,
        siteUrl: SITE_URL,
      },
    };
  }

  const galleryCount = await ensureGallerySeeded();
  if (canManageKp(role)) await ensurePricePresets();
  const pendingOps = canManageGallery(role)
    ? await db.$count(galleryPendingOps, eq(galleryPendingOps.ownerTgId, Number(tgUser.id)))
    : 0;
  const draftsCount = canManageGallery(role)
    ? await db.$count(galleryDrafts, eq(galleryDrafts.ownerTgId, Number(tgUser.id)))
    : 0;
  const kpCount = canManageKp(role)
    ? await db.$count(kpSessions, eq(kpSessions.ownerTgId, Number(tgUser.id)))
    : 0;

  return {
    authorized: true,
    user: baseProfile,
    permissions: {
      gallery: canManageGallery(role),
      kp: canManageKp(role),
      owner: isOwner(role),
    },
    counts: {
      gallery: galleryCount,
      pendingOps,
      drafts: draftsCount,
      kp: kpCount,
    },
    studio: STUDIO,
    catalogs: {
      categories: CATEGORIES,
      segments: SEGMENTS,
      spans: SPANS,
      constructiveFlags: CONSTRUCTIVE_FLAGS,
      materialSuggestions: MATERIAL_SUGGESTIONS,
      ralCatalog: RAL_CATALOG,
    },
    integrations: isOwner(role) ? await getIntegrationStatus() : undefined,
  };
}
