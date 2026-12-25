import { db } from 'sdk';
import { eq } from 'sdk/db';
import { userState } from '../schema.js';
import { btn, nowSec } from './html.js';

export async function getState(tgId) {
  const row = await db.select().from(userState).where(eq(userState.tgId, Number(tgId))).get();
  if (!row) {
    return {
      tgId: Number(tgId),
      flow: 'idle',
      step: 'idle',
      data: {},
      navStack: [],
      updatedAt: nowSec(),
    };
  }
  return {
    tgId: row.tgId,
    flow: row.flow || 'idle',
    step: row.step || 'idle',
    data: row.data && typeof row.data === 'object' ? row.data : {},
    navStack: Array.isArray(row.navStack) ? row.navStack : [],
    updatedAt: row.updatedAt || nowSec(),
  };
}

export async function setState(tgId, patch) {
  const id = Number(tgId);
  const current = await getState(id);
  const next = {
    tgId: id,
    flow: patch.flow !== undefined ? patch.flow : current.flow,
    step: patch.step !== undefined ? patch.step : current.step,
    data: patch.data !== undefined ? patch.data : current.data,
    navStack: patch.navStack !== undefined ? patch.navStack : current.navStack,
    updatedAt: nowSec(),
  };

  await db
    .insert(userState)
    .values(next)
    .onConflictDoUpdate({
      target: userState.tgId,
      set: {
        flow: next.flow,
        step: next.step,
        data: next.data,
        navStack: next.navStack,
        updatedAt: next.updatedAt,
      },
    })
    .run();

  return next;
}

export async function resetState(tgId) {
  return await setState(tgId, {
    flow: 'idle',
    step: 'idle',
    data: {},
    navStack: [],
  });
}

export async function pushNav(tgId, screen, params = {}) {
  const state = await getState(tgId);
  const stack = [...state.navStack];
  const last = stack[stack.length - 1];
  if (!last || last.screen !== screen) {
    stack.push({ screen, params });
    while (stack.length > 12) stack.shift();
  } else {
    stack[stack.length - 1] = { screen, params };
  }
  await setState(tgId, { navStack: stack });
  return stack;
}

export async function popNav(tgId) {
  const state = await getState(tgId);
  const stack = [...state.navStack];
  if (stack.length > 0) stack.pop();
  const prev = stack.length > 0 ? stack[stack.length - 1] : { screen: 'home', params: {} };
  await setState(tgId, { navStack: stack });
  return prev;
}

export function navRow(hasBack = true, includeHide = true) {
  const row = [];
  if (hasBack) row.push(btn('← Назад', 'nav:back'));
  row.push(btn('Главное меню', 'menu:home'));
  if (includeHide) row.push(btn('Скрыть', 'msg:hide'));
  return row;
}
