// Shared helpers: DOM, icons, storage, toasts, server calls, color math.
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TOOLS = [];
const tool = t => TOOLS.push(t); // {id, group, name, desc, icon, server?, render(el) -> optional cleanup fn}

// Sidebar order = key order. Value = hue used to tint the group's icons.
const GROUPS = { Developer: 200, Testing: 95, Study: 45, Documents: 215, PDF: 350, 'Images & Color': 320, Data: 155, Text: 265, Media: 28 };

// ---- icons (24px stroke icons, Lucide-style) ----
const ICONS = {
  home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/>',
  star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.3-6.2 3.3L7 14.2 2 9.3l6.9-1z"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  up: '<path d="m18 15-6-6-6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  swap: '<path d="M8 3 4 7l4 4M4 7h16M16 21l4-4-4-4M20 17H4"/>',
  'arrow-left': '<path d="m12 19-7-7 7-7M19 12H5"/>',
  zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
  'file-text': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  'file-down': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M12 12v6M9 15l3 3 3-3"/>',
  'file-up': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M12 18v-6M9 15l3-3 3 3"/>',
  markdown: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 15V9l3 3 3-3v6M17 9v6m-2-2 2 2 2-2"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 12 10 5 10-5M2 17l10 5 10-5"/>',
  split: '<path d="M16 3h5v5M8 3H3v5M12 22v-8.3a4 4 0 0 0-1.2-2.8L3 3M15 9l6-6"/>',
  shrink: '<path d="M8 3v3a2 2 0 0 1-2 2H3M21 8h-3a2 2 0 0 1-2-2V3M3 16h3a2 2 0 0 1 2 2v3M16 21v-3a2 2 0 0 1 2-2h3"/>',
  droplet: '<path d="M12 22a7 7 0 0 0 7-7c0-4-7-13-7-13S5 11 5 15a7 7 0 0 0 7 7z"/>',
  crosshair: '<circle cx="12" cy="12" r="10"/><path d="M22 12h-4M6 12H2M12 6V2M12 22v-4"/>',
  palette: '<circle cx="13.5" cy="6.5" r=".5"/><circle cx="17.5" cy="10.5" r=".5"/><circle cx="8.5" cy="7.5" r=".5"/><circle cx="6.5" cy="12.5" r=".5"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.7-.8 1.7-1.7 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.8-1.7 1.7-1.7H16c3.3 0 6-2.7 6-6 0-4.9-4.5-8.4-10-8.4z"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
  wand: '<path d="m15 4 5 5M3 21l12-12M17.5 2.5l2 2M19 14v4M17 16h4M5 3v4M3 5h4"/>',
  table: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/>',
  code: '<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
  diff: '<path d="M12 3v14M5 10h14M5 21h14"/>',
  regex: '<path d="M17 3v10M12.1 5.5l9.8 5M21.9 5.5l-9.8 5"/><circle cx="6" cy="18" r="2"/>',
  languages: '<path d="m5 8 6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6"/>',
  hash: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  dice: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1"/><circle cx="16" cy="16" r="1"/><circle cx="12" cy="12" r="1"/>',
  align: '<path d="M17 6H3M21 12H3M15 18H3"/>',
  film: '<rect x="2" y="2" width="20" height="20" rx="2.2"/><path d="M7 2v20M17 2v20M2 12h20M2 7h5M2 17h5M17 17h5M17 7h5"/>',
  key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.8-9.8M16 7l3 3"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  braces: '<path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5a2 2 0 0 0 2 2h1M16 21h1a2 2 0 0 0 2-2v-5a2 2 0 0 1 2-2 2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1"/>',
  database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5M3 12a9 3 0 0 0 18 0"/>',
  server: '<rect x="2" y="2" width="20" height="8" rx="2"/><rect x="2" y="14" width="20" height="8" rx="2"/><path d="M6 6h.01M6 18h.01"/>',
  bug: '<path d="m8 2 1.9 1.9M16 2l-1.9 1.9M9 7.1V6a3 3 0 0 1 6 0v1.1"/><path d="M12 20a6 6 0 0 1-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3a6 6 0 0 1-6 6zM12 20v-9M6.5 13H2M17.5 13H22M3 21c0-2.1 1.7-3.9 3.8-4M21 21c0-2.1-1.7-3.9-3.8-4M3 5c0 2.1 1.7 3.9 3.8 4M21 5c0 2.1-1.7 3.9-3.8 4"/>',
  monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  calc: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h4"/>',
  ruler: '<path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.4 2.4 0 0 1 0-3.4l2.6-2.6a2.4 2.4 0 0 1 3.4 0z"/><path d="m14.5 12.5 2-2M11.5 9.5l2-2M8.5 6.5l2-2M17.5 15.5l2-2"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3M21 14v.01M14 21h.01M17.5 21H21v-4"/>',
  terminal: '<path d="m4 17 6-6-6-6M12 19h8"/>',
  timer: '<path d="M10 2h4M12 14l3-3"/><circle cx="12" cy="14" r="8"/>',
  cards: '<rect x="2" y="6" width="14" height="14" rx="2"/><path d="M8 6V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-2"/>',
  sigma: '<path d="M18 7V4H6l6 8-6 8h12v-3"/>',
  notes: '<path d="M15 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M15 3v5h5M8 13h8M8 17h5"/>',
  quote: '<path d="M3 21c3 0 7-1 7-8V5c0-1.3-1-2-2-2H4c-1 0-2 .7-2 2v6c0 1 1 2 2 2h4M15 21c3 0 7-1 7-8V5c0-1.3-1-2-2-2h-4c-1 0-2 .7-2 2v6c0 1 1 2 2 2h4"/>',
  case: '<path d="M3 17 8 5l5 12M5 13h6M14 17l4-9 4 9M15.5 14h5"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20"/>',
  send: '<path d="m22 2-7 20-4-9-9-4zM22 2 11 13"/>',
  test: '<path d="M10 2v7.5L4 20a1.5 1.5 0 0 0 1.4 2h13.2A1.5 1.5 0 0 0 20 20l-6-10.5V2M8 2h8M7 16h10"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  scale: '<path d="M16 16l3-8 3 8c-.9.7-1.9 1-3 1s-2.1-.3-3-1zM2 16l3-8 3 8c-.9.7-1.9 1-3 1s-2.1-.3-3-1zM7 21h10M12 3v18M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/>',
  git: '<circle cx="12" cy="12" r="3"/><path d="M12 3v6M12 15v6"/>',
  edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  youtube: '<rect x="2" y="5" width="20" height="14" rx="4"/><path d="m10 9 5 3-5 3z"/>',
};
const icon = n => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;
const hydrateIcons = (root = document) => $$('[data-icon]', root).forEach(e => e.innerHTML = icon(e.dataset.icon));
const tile = (t, big) => `<span class="tile${big ? ' big' : ''}" style="--h:${GROUPS[t.group]}">${icon(t.icon)}</span>`;

// Numbers a double cannot hold keep their original digits (as raw JSON), so IDs like 1234567890123456789 are not rounded.
// shortcut: browsers without JSON.rawJSON (before 2025) still round them.
const lossy = (v, src) => !Number.isFinite(v) || (src.replace(/\D/g, '').length > 15 && String(v) !== src);
const parseJson = t => JSON.parse(t, (k, v, c) => typeof v === 'number' && c && JSON.rawJSON && lossy(v, c.source) ? JSON.rawJSON(c.source) : v);
const shq = s => `'${String(s).replace(/'/g, `'\\''`)}'`; // quote one value for a POSIX shell

// ---- storage (every access guarded: it can throw or be empty in private windows) ----
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
  // For things the user wrote (notes, cards): say so when they could not be saved. One message at a time.
  keep(k, v) { const ok = store.set(k, v); if (!ok && !$('.toast.unsaved')) toast('Not saved: browser storage is full or blocked. Export your work.', 'err unsaved'); return ok; },
};

// ---- feedback ----
function toast(msg, kind = '') {
  const t = Object.assign(document.createElement('div'), { className: 'toast ' + kind, textContent: msg });
  $('#toasts').append(t);
  setTimeout(() => t.classList.add('out'), 2200);
  setTimeout(() => t.remove(), 2700);
}
// kind: '' | 'busy' | 'ok' | 'err'. Empty msg hides the element.
function setStatus(el, msg, kind = '') {
  el.className = 'status ' + kind;
  el.innerHTML = msg ? (kind === 'busy' ? '<span class="spin"></span>' : '') + `<span>${esc(msg)}</span>` : '';
  el.hidden = !msg;
}
// Disable btn, show msg in st, run fn; any thrown Error is shown in st. fn clears/sets st on success.
async function busy(btn, st, msg, fn) {
  btn.disabled = true; setStatus(st, msg, 'busy');
  try { await fn(); } catch (e) { setStatus(st, e.message, 'err'); } finally { btn.disabled = false; }
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast('Copied to clipboard'); }
  catch { toast('Copy failed. Select the text and press Ctrl+C', 'err'); }
}
const fmtSize = n => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(1) + ' MB';
const copyBtn = (t, label = 'Copy') => `<button class="icon-btn" data-copy="${esc(t)}" aria-label="${esc(label)}" title="${esc(label)}">${icon('copy')}</button>`;
const rowHtml = (label, t) => `<div class="row"><span class="lbl">${esc(label)}</span><code>${esc(t)}</code>${copyBtn(t, 'Copy ' + label)}</div>`;

// ---- server calls ----
// POST to the local server; throws Error with the server's message.
async function api(url, fd) {
  let r;
  try { r = await fetch(url, { method: 'POST', body: fd }); }
  catch { throw new Error('Cannot reach the server. Is app.py running?'); }
  if (!r.ok) {
    let m = r.statusText;
    try {
      const j = await r.json();
      m = typeof j.detail === 'string' ? j.detail : Array.isArray(j.detail) ? j.detail.map(d => `${d.loc.at(-1)}: ${d.msg}`).join('; ') : JSON.stringify(j.detail);
    } catch { }
    throw new Error(m);
  }
  return r;
}
const form = o => { const fd = new FormData(); for (const [k, v] of Object.entries(o)) fd.append(k, v); return fd; };
function filenameOf(r) {
  const cd = r.headers.get('content-disposition') || '';
  const star = /filename\*=utf-8''([^;]+)/i.exec(cd), plain = /filename="([^"]+)"/i.exec(cd);
  try { if (star) return decodeURIComponent(star[1]); } catch { }
  return plain ? plain[1] : 'download'; // the quoted form is not percent-encoded, so a literal % is fine
}
function saveBlob(blob, name) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
}

// ---- color ----
const cvs = document.createElement('canvas').getContext('2d');
// Accepts anything CSS accepts (hex, rgb(), hsl(), names...). Returns {r,g,b,a} or null.
function parseColor(s) {
  s = s.trim(); if (!s) return null;
  cvs.fillStyle = '#010203'; cvs.fillStyle = s; const a = cvs.fillStyle;
  cvs.fillStyle = '#040506'; cvs.fillStyle = s; if (a !== cvs.fillStyle) return null; // invalid input keeps the sentinel
  const v = cvs.fillStyle; // '#rrggbb' or 'rgba(r, g, b, a)'
  if (v[0] === '#') return { r: parseInt(v.slice(1, 3), 16), g: parseInt(v.slice(3, 5), 16), b: parseInt(v.slice(5, 7), 16), a: 1 };
  const n = v.startsWith('rgb') && v.match(/[\d.]+/g);
  return n ? { r: +n[0], g: +n[1], b: +n[2], a: n[3] === undefined ? 1 : +n[3] } : null;
}
const hex2 = n => Math.round(n).toString(16).padStart(2, '0');
const toHex = c => '#' + hex2(c.r) + hex2(c.g) + hex2(c.b) + (c.a < 1 ? hex2(c.a * 255) : '');
function hueOf(r, g, b, mx, d) {
  if (!d) return 0;
  return 60 * (mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4);
}
function toHsl({ r, g, b }) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2;
  return { h: hueOf(r, g, b, mx, d), s: d ? d / (1 - Math.abs(2 * l - 1)) * 100 : 0, l: l * 100 };
}
function toHsv({ r, g, b }) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), d = mx - Math.min(r, g, b);
  return { h: hueOf(r, g, b, mx, d), s: mx ? d / mx * 100 : 0, v: mx * 100 };
}
function toCmyk({ r, g, b }) {
  r /= 255; g /= 255; b /= 255;
  const k = 1 - Math.max(r, g, b);
  return k === 1 ? { c: 0, m: 0, y: 0, k: 100 } : { c: (1 - r - k) / (1 - k) * 100, m: (1 - g - k) / (1 - k) * 100, y: (1 - b - k) / (1 - k) * 100, k: k * 100 };
}
function fromHsl({ h, s, l }) {
  h = ((h % 360) + 360) % 360; s /= 100; l /= 100;
  const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = n => (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))) * 255;
  return { r: f(0), g: f(8), b: f(4), a: 1 };
}
// Readable text color (black/white) for a background.
const ink = c => (0.299 * c.r + 0.587 * c.g + 0.114 * c.b) > 150 ? '#000' : '#fff';
const R = Math.round;
const colorRows = c => {
  const hsl = toHsl(c), hsv = toHsv(c), k = toCmyk(c), rgb = `${R(c.r)}, ${R(c.g)}, ${R(c.b)}`;
  return [
    ['HEX', toHex(c)],
    ['RGB', `rgb(${rgb})`],
    ['RGBA', `rgba(${rgb}, ${+c.a.toFixed(3)})`],
    ['HSL', `hsl(${R(hsl.h)}, ${R(hsl.s)}%, ${R(hsl.l)}%)`],
    ['HSV', `hsv(${R(hsv.h)}, ${R(hsv.s)}%, ${R(hsv.v)}%)`],
    ['CMYK', `cmyk(${R(k.c)}%, ${R(k.m)}%, ${R(k.y)}%, ${R(k.k)}%)`],
  ].map(([l, t]) => rowHtml(l, t)).join('');
};
// Swatch fill that shows a checkerboard through transparent colors.
const fill = c => `linear-gradient(${toHex(c)},${toHex(c)}), var(--checker)`;
