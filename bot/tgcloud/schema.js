import { table, integer, text, real, boolean, json, index } from 'sdk/db';

// Telegram Serverless SQLite schema for FORMALAB PRO (@formalabbot).
// No foreign keys (.references() / foreignKey() are forbidden in tgcloud runtime).

export const users = table('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  tgId: integer('tg_id').notNull().unique(),
  username: text('username'),
  firstName: text('first_name'),
  lastName: text('last_name'),
  role: text('role').notNull().default('pending'),
  approvalMsgId: integer('approval_msg_id'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
}, (t) => ({
  roleIdx: index('idx_users_role').on(t.role),
}));

export const userState = table('user_state', {
  tgId: integer('tg_id').primaryKey(),
  flow: text('flow').notNull().default('idle'),
  step: text('step').notNull().default('idle'),
  data: json('data'),
  navStack: json('nav_stack'),
  updatedAt: integer('updated_at').notNull(),
});

export const albumBuffer = table('album_buffer', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  mediaGroupId: text('media_group_id').notNull(),
  chatId: integer('chat_id').notNull(),
  tgId: integer('tg_id').notNull(),
  messageId: integer('message_id').notNull(),
  fileId: text('file_id').notNull(),
  width: integer('width'),
  height: integer('height'),
  caption: text('caption'),
  flushed: boolean('flushed').default(false),
  createdAt: integer('created_at').notNull(),
}, (t) => ({
  groupIdx: index('idx_album_group_flushed').on(t.mediaGroupId, t.flushed),
}));

export const galleryCache = table('gallery_cache', {
  id: text('id').primaryKey(),
  position: integer('position').notNull().default(0),
  payload: json('payload').notNull(),
  hidden: boolean('hidden').default(false),
  syncedAt: integer('synced_at').notNull(),
}, (t) => ({
  posIdx: index('idx_gallery_position').on(t.position),
}));

export const galleryDrafts = table('gallery_drafts', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  ownerTgId: integer('owner_tg_id').notNull(),
  mode: text('mode').notNull(),
  targetCaseId: text('target_case_id'),
  status: text('status').notNull().default('draft'),
  payload: json('payload').notNull(),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
}, (t) => ({
  ownerStatusIdx: index('idx_gallery_drafts_owner_status').on(t.ownerTgId, t.status),
}));

export const galleryPendingOps = table('gallery_pending_ops', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  ownerTgId: integer('owner_tg_id').notNull(),
  op: text('op').notNull(),
  payload: json('payload').notNull(),
  createdAt: integer('created_at').notNull(),
}, (t) => ({
  ownerIdx: index('idx_gallery_ops_owner').on(t.ownerTgId),
}));

export const kpSessions = table('kp_sessions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  kpNumber: text('kp_number').notNull(),
  ownerTgId: integer('owner_tg_id').notNull(),
  status: text('status').notNull().default('draft'),
  currentStep: integer('current_step').default(1),
  title: text('title'),
  segment: text('segment').default('private'),
  data: json('data').notNull(),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
}, (t) => ({
  ownerUpdatedIdx: index('idx_kp_owner_updated').on(t.ownerTgId, t.updatedAt),
}));

export const pricePresets = table('price_presets', {
  code: text('code').primaryKey(),
  groupName: text('group_name').notNull(),
  label: text('label').notNull(),
  unit: text('unit').notNull(),
  materialRate: real('material_rate').notNull().default(0),
  workshopRate: real('workshop_rate').notNull().default(0),
  montageRate: real('montage_rate').notNull().default(0),
  note: text('note'),
  updatedAt: integer('updated_at').notNull(),
});

export const guestBriefs = table('guest_briefs', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  tgId: integer('tg_id').notNull(),
  name: text('name'),
  contact: text('contact'),
  segment: text('segment'),
  summary: text('summary'),
  status: text('status').default('new'),
  createdAt: integer('created_at').notNull(),
});

export const jobs = table('jobs', {
  id: text('id').primaryKey(),
  kind: text('kind').notNull(),
  chatId: integer('chat_id').notNull(),
  ownerTgId: integer('owner_tg_id').notNull(),
  refId: text('ref_id'),
  status: text('status').notNull().default('dispatched'),
  summary: text('summary'),
  createdAt: integer('created_at').notNull(),
}, (t) => ({
  kindIdx: index('idx_jobs_kind_created').on(t.kind, t.createdAt),
}));
