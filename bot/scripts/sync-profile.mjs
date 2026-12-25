#!/usr/bin/env node
/**
 * Idempotent profile sync for @formalabbot (commands, description, menu button, optional avatar).
 * Reads Bot API token from TELEGRAM_BOT_TOKEN env OR /Users/hozain/Desktop/FORMALABPRO.rtf
 * via textutil strictly in memory. Never prints token values.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const botRoot = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const args = { withPhoto: false, webappUrl: '' };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--with-photo') args.withPhoto = true;
    else if (argv[i] === '--webapp-url') args.webappUrl = argv[++i] || '';
  }
  return args;
}

function readBotToken() {
  if (process.env.TELEGRAM_BOT_TOKEN) return process.env.TELEGRAM_BOT_TOKEN.trim();
  const rtfPath = '/Users/hozain/Desktop/FORMALABPRO.rtf';
  if (!fs.existsSync(rtfPath)) {
    throw new Error('TELEGRAM_BOT_TOKEN not set and /Users/hozain/Desktop/FORMALABPRO.rtf not found');
  }
  const raw = execFileSync('textutil', ['-convert', 'txt', '-stdout', rtfPath], { encoding: 'utf-8' });
  const m = raw.match(/\b\d{7,12}:[A-Za-z0-9_-]{30,}\b/);
  if (!m) throw new Error('Could not parse Bot API token from RTF file');
  return m[0].trim();
}

function readConfiguredWebappUrl() {
  const configPath = path.join(botRoot, 'tgcloud', 'lib', 'config.js');
  const src = fs.readFileSync(configPath, 'utf-8');
  const m = src.match(/export const WEBAPP_URL\s*=\s*["'](https:\/\/[^"']+)["']/);
  return m ? m[1] : '';
}

async function callBotApi(token, method, body) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!data?.ok) {
    throw new Error(`${method} failed: ${data?.description || res.status}`);
  }
  return data.result;
}

async function uploadProfilePhoto(token, pngPath) {
  const bytes = fs.readFileSync(pngPath);
  const form = new FormData();
  form.append('photo', JSON.stringify({ type: 'static', photo: 'attach://avatar' }));
  form.append('avatar', new Blob([bytes], { type: 'image/png' }), 'bot-avatar-512.png');
  const res = await fetch(`https://api.telegram.org/bot${token}/setMyProfilePhoto`, {
    method: 'POST',
    body: form,
  });
  const data = await res.json();
  if (!data?.ok) {
    throw new Error(`setMyProfilePhoto failed: ${data?.description || res.status}`);
  }
  return data.result;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const token = readBotToken();
  const webappUrl = args.webappUrl || readConfiguredWebappUrl();

  const me = await callBotApi(token, 'getMe', {});
  console.log(`Syncing profile for @${me.username} (ID ${me.id})...`);

  await callBotApi(token, 'setMyCommands', {
    commands: [
      { command: 'start', description: 'Главное меню и статус' },
      { command: 'gallery', description: 'Галерея сайта formalabpro.tech' },
      { command: 'kp', description: 'Генератор КП (PDF, XLSX, DOCX)' },
      { command: 'prices', description: 'База ставок цеха' },
      { command: 'drafts', description: 'Черновики кейсов и КП' },
      { command: 'id', description: 'Показать ваш Telegram ID' },
      { command: 'cancel', description: 'Сбросить текущий шаг' },
    ],
  });
  console.log('Commands synced.');

  await callBotApi(token, 'setMyShortDescription', {
    short_description: 'FORMALAB PRO: управление галереей formalabpro.tech и генератор КП для архитектурной мебели.',
  });
  await callBotApi(token, 'setMyDescription', {
    description:
      'Официальный бот столярной мастерской FORMALAB PRO (Москва, ул. Златоустовская, 15А).\n\n' +
      'Для гостей: визитка мастерской и быстрый бриф на расчёт.\n' +
      'Для команды: загрузка кейсов на formalabpro.tech, база расценок цеха и сборка КП в PDF, XLSX и DOCX.',
  });
  console.log('Descriptions synced.');

  if (webappUrl && /^https:\/\/app\d+\.tgcloud\.ai\/?/i.test(webappUrl)) {
    await callBotApi(token, 'setChatMenuButton', {
      menu_button: {
        type: 'web_app',
        text: 'FORMALAB Studio',
        web_app: { url: webappUrl.endsWith('/') ? webappUrl : `${webappUrl}/` },
      },
    });
    console.log(`Menu button synced -> web_app: ${webappUrl}`);
  } else {
    console.log(`Menu button skipped (WEBAPP_URL not yet pointing to tgcloud app: ${webappUrl || 'empty'}).`);
  }

  if (args.withPhoto) {
    const avatarPath = path.join(botRoot, 'assets', 'bot-avatar-512.png');
    await uploadProfilePhoto(token, avatarPath);
    console.log('Profile photo synced.');
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
