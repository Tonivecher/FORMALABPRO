// Pure JS utilities safe for tgcloud V8 isolate (no URL, no Buffer, no node:*).

export function escHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function stripInvisible(text) {
  return String(text ?? '').replace(
    /[\u00ad\u061c\u180e\u180f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g,
    '',
  );
}

const SLOP_PHRASES = [
  /откройте для себя[^.!?\n]*[.!?]?\s*/gi,
  /погрузитесь в мир[^.!?\n]*[.!?]?\s*/gi,
  /в современном мире[^,.\n]*,?\s*/gi,
  /настоящий профессионал своего дела/gi,
  /уникальн(?:ый|ое|ая|ые)\s+шедевр\w*/gi,
  /произведени(?:е|я)\s+искусства/gi,
  /не просто\s+[^,.]+,\s*а\s*/gi,
  /безупречн(?:ое|ый|ая)\s+сочетание/gi,
  /воплощени(?:е|я)\s+(?:роскоши|стиля|идеала)/gi,
  /стоит отметить,?\s*что\s*/gi,
  /маякуй(?:те)?|маякни(?:те)?/gi,
];

export function stripSlop(raw, opts = {}) {
  const { straightQuotes = true, maxSentences = 0 } = opts;
  let text = stripInvisible(raw);
  text = text.replace(/<think>[\s\S]*?<\/think>/gi, '');
  text = text.replace(/<tool_call>[\s\S]*?<\/tool_call>/gi, '');
  text = text.replace(/```[a-z]*\s*([\s\S]*?)```/gi, '$1');
  text = text.replace(/\*\*([^*\n]+)\*\*/g, '$1');
  text = text.replace(/^#{1,6}\s+/gm, '');
  text = text.replace(/`([^`\n]+)`/g, '$1');
  text = text.replace(/\u2014/g, ', ');
  text = text.replace(/\s+\u2013\s+/g, ', ');

  for (const rx of SLOP_PHRASES) {
    text = text.replace(rx, '');
  }

  if (straightQuotes) {
    text = text.replace(/[«»„“”]/g, '"');
  }

  text = text.replace(/[ \t]+/g, ' ');
  text = text.replace(/\s+,/g, ',');
  text = text.replace(/,\s*,/g, ',');
  text = text.replace(/\n{3,}/g, '\n\n');
  text = text.trim();

  if (maxSentences > 0) {
    const sentences = text.match(/[^.!?]+[.!?]+/g);
    if (sentences && sentences.length > maxSentences) {
      text = sentences.slice(0, maxSentences).join(' ').trim();
    }
  }

  return text;
}

export function cleanPlain(raw, maxLen = 0) {
  let out = stripSlop(raw, { straightQuotes: true }).replace(/\n/g, ' ').trim();
  if (maxLen > 0 && out.length > maxLen) {
    out = out.slice(0, Math.max(1, maxLen - 1)).trim() + '…';
  }
  return out;
}

export function safeCopyText(raw) {
  const cleaned = stripSlop(raw, { straightQuotes: true })
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  if (cleaned.length <= 256) return cleaned;
  const slice = cleaned.slice(0, 253);
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace > 180 ? slice.slice(0, lastSpace) : slice;
  return `${cut.trim()}...`;
}

export function btn(text, callbackData, style) {
  const item = { text, callback_data: callbackData };
  if (style === 'primary' || style === 'success' || style === 'danger') {
    item.style = style;
  }
  return item;
}

export function webAppBtn(text, url, style = 'primary') {
  const item = { text, web_app: { url } };
  if (style === 'primary' || style === 'success' || style === 'danger') {
    item.style = style;
  }
  return item;
}

export function urlBtn(text, url) {
  return { text, url };
}

export function copyBtn(text, copyText) {
  const safe = safeCopyText(copyText);
  if (!safe) return null;
  return { text, copy_text: { text: safe } };
}

export function formatRub(num) {
  const rounded = Math.round(Number(num) || 0);
  const sign = rounded < 0 ? '-' : '';
  const digits = String(Math.abs(rounded));
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  return `${sign}${grouped}\u00a0₽`;
}

export function formatNum(num, decimals = 0) {
  const n = Number(num) || 0;
  const fixed = n.toFixed(decimals);
  const parts = fixed.split('.');
  const intPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  if (parts.length === 1) return intPart;
  return `${intPart},${parts[1]}`;
}

export function isValidHttpsUrl(raw) {
  if (typeof raw !== 'string') return false;
  return /^https:\/\/[a-z0-9_.-]+(?::[0-9]+)?(?:\/.*)?$/i.test(raw.trim());
}

export function appendQueryParam(baseUrl, key, value) {
  const base = String(baseUrl || '').trim();
  const sep = base.includes('?') ? '&' : '?';
  return `${base}${sep}${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
}

export function parsePositiveNumber(raw, fallback = 0) {
  const normalized = String(raw ?? '')
    .replace(/\s+/g, '')
    .replace(',', '.')
    .replace(/[^\d.-]/g, '');
  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return num;
}

export function utf8ByteLength(str) {
  const s = String(str ?? '');
  let bytes = 0;
  for (let i = 0; i < s.length; i += 1) {
    const code = s.charCodeAt(i);
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff) {
      bytes += 4;
      i += 1;
    } else bytes += 3;
  }
  return bytes;
}

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function uint8ToBase64(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let out = '';
  const len = arr.length;
  for (let i = 0; i < len; i += 3) {
    const b1 = arr[i];
    const b2 = i + 1 < len ? arr[i + 1] : 0;
    const b3 = i + 2 < len ? arr[i + 2] : 0;

    const c1 = b1 >> 2;
    const c2 = ((b1 & 3) << 4) | (b2 >> 4);
    const c3 = ((b2 & 15) << 2) | (b3 >> 6);
    const c4 = b3 & 63;

    out += B64_CHARS[c1] + B64_CHARS[c2];
    out += i + 1 < len ? B64_CHARS[c3] : '=';
    out += i + 2 < len ? B64_CHARS[c4] : '=';
  }
  return out;
}

export function utf8ToBytes(str) {
  const s = String(str ?? '');
  const out = [];
  for (let i = 0; i < s.length; i += 1) {
    let code = s.charCodeAt(i);
    if (code < 0x80) {
      out.push(code);
    } else if (code < 0x800) {
      out.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < s.length) {
      const next = s.charCodeAt(i + 1);
      code = 0x10000 + (((code & 0x3ff) << 10) | (next & 0x3ff));
      out.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      );
      i += 1;
    } else {
      out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
  }
  return new Uint8Array(out);
}

export function truncateHtml(html, maxLen = 4050) {
  if (html.length <= maxLen) return html;
  return html.slice(0, maxLen - 20) + '\n…';
}

export function nowSec() {
  return Math.floor(Date.now() / 1000);
}
