// Shell: sidebar, home, command palette, theme, router.
const menu = $('#menu'), view = $('#view'), crumb = $('#crumb');
const pal = $('#pal'), pq = $('#pq'), pl = $('#pl');
const MOD = /Mac/i.test(navigator.platform) ? '⌘' : 'Ctrl';
let cleanup, favs = store.get('fav', []), recent = store.get('recent', []);
const byId = id => TOOLS.find(t => t.id === id);
const currentId = () => location.hash.slice(1).split('?')[0];
const hashParam = k => new URLSearchParams(location.hash.split('?')[1] || '').get(k);
let LOCAL = false, localOnly = []; // LOCAL: the Python server is running, so tools that need LibreOffice/ffmpeg/etc. work

// ---------- sidebar ----------
const navItem = (t, cur) => `<a class="nav-item" href="#${t.id}" ${t.id === cur ? 'aria-current="page"' : ''}>${tile(t)}<span>${esc(t.name)}</span></a>`;
function renderMenu() {
  const cur = currentId() || 'home', favTools = favs.map(byId).filter(Boolean);
  menu.innerHTML = `<a class="nav-item" href="#home" ${cur === 'home' ? 'aria-current="page"' : ''}><span class="tile plain">${icon('home')}</span><span>Home</span></a>`
    + (favTools.length ? '<div class="nav-label">Favorites</div>' + favTools.map(t => navItem(t, cur)).join('') : '')
    + Object.keys(GROUPS).map(g => `<div class="nav-label">${esc(g)}</div>` + TOOLS.filter(t => t.group === g).map(t => navItem(t, cur)).join('')).join('');
}

// ---------- home ----------
const card = (t, i) => `<a class="card tool-card" href="#${t.id}" style="--h:${GROUPS[t.group]};--i:${i}">${tile(t)}<strong>${esc(t.name)}</strong><span class="desc">${esc(t.desc)}</span></a>`;
const section = (title, ts) => ts.length ? `<h2 class="sec-title">${esc(title)}</h2><div class="grid">${ts.map(card).join('')}</div>` : '';
const homeHtml = () => `<section class="hero"><h1>Everything you reach for,<br><span class="grad">in one place.</span></h1>
  <p>${TOOLS.length} tools for coders, testers and students. Your files stay on your device. Only tools that need another service (Translator, DOI lookup, HTTP requests) send what you type.</p>
  <button class="hero-search" data-open-pal>${icon('search')}<span>Search tools…</span><kbd>${MOD} K</kbd></button>
  <p class="muted" style="margin:.9rem 0 0;font-size:.9rem">Tip: paste a JWT, JSON, cron line, timestamp, curl command or SQL anywhere on this page, and the right tool opens.</p></section>`
  + section('Favorites', favs.map(byId).filter(Boolean)) + section('Recent', recent.map(byId).filter(Boolean))
  + Object.keys(GROUPS).map(g => section(g, TOOLS.filter(t => t.group === g))).join('')
  + (localOnly.length ? `<p class="note local-note">${icon('info')}<span>${localOnly.length} more tools (${localOnly.map(t => esc(t.name)).join(', ')}) need programs a website cannot run. Download the project and start it locally to get them.</span></p>` : '');

// ---------- share links: input state <-> URL ----------
// Tools with `noShare` save what you type, so a link would overwrite the visitor's own data. Fields marked data-private hold secrets.
// Fields are matched by position, so a link works for the same version of the tool. Output panes and file inputs are skipped.
const stateFields = el => $$('input, textarea, select', el).filter(c => !c.readOnly && !('private' in c.dataset) && !c.closest('.fields') && !['file', 'password', 'button', 'color'].includes(c.type)); // a color picker only mirrors the text field next to it
function readState(el) {
  const vals = stateFields(el).map(c => c.type === 'checkbox' || c.type === 'radio' ? c.checked : c.value);
  return btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(vals)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function writeState(el, s) {
  try {
    const vals = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
    stateFields(el).forEach((c, i) => {
      if (i >= vals.length) return;
      if (c.type === 'checkbox' || c.type === 'radio') c.checked = !!vals[i]; else c.value = vals[i];
      c.dispatchEvent(new Event('input', { bubbles: true })); c.dispatchEvent(new Event('change', { bubbles: true }));
    });
  } catch { toast('That share link is damaged', 'err'); }
}

// ---------- paste anything: detect what it is and open the right tool ----------
// [test, tool id, index of the action button to press (textTool) or null]
const CRON_FIELD = /^(\*|\d+|[A-Za-z]{3})([/,-][\d*A-Za-z]+)*$/;
const DETECT = [
  [t => /^(Bearer\s+)?eyJ[\w-]+\.[\w-]+\.[\w-]*$/.test(t), 'jwt', null],
  [t => /^curl\s/i.test(t), 'curl', 0],
  [t => /^\s*(select|insert|update|delete|create|with)\b[\s\S]*\b(from|into|table|set|values)\b/i.test(t), 'sql', 0],
  [t => /^\d{10}(\d{3})?$/.test(t), 'timestamp', null],
  [t => { const f = t.split(/\s+/); return f.length === 5 && t.length < 40 && f.every(x => CRON_FIELD.test(x)) && f.some(x => /[\d*]/.test(x)); }, 'cron', null],
  [t => /^[{[]/.test(t) && (() => { try { JSON.parse(t); return true; } catch { return false; } })(), 'json', 0],
  [t => /^#[0-9a-f]{3,8}$/i.test(t) || /^(rgb|hsl)a?\(/i.test(t), 'color-convert', null],
  [t => /&(amp|lt|gt|quot|#\d+);/.test(t), 'entities', 2],
  [t => /%[0-9A-F]{2}/i.test(t) && !/\s/.test(t), 'url', 1],
  [t => /^[A-Za-z0-9+/_-]{20,}={0,2}$/.test(t) && (() => { try { return /^[\x09\x0a\x0d\x20-\x7e]+$/.test(b64decode(t)); } catch { return false; } })(), 'base64', 1],
];
let pendingPaste = null;
function fillPaste(el, { text, action }) {
  const f = $$('textarea, input', el).find(c => !c.readOnly && !['file', 'checkbox', 'radio', 'range', 'color', 'button'].includes(c.type));
  if (!f) return;
  f.value = text; f.dispatchEvent(new Event('input', { bubbles: true }));
  if (action != null) $(`[data-i="${action}"]`, el)?.click();
}
document.addEventListener('paste', e => {
  const tag = document.activeElement?.tagName;
  if (/INPUT|TEXTAREA|SELECT/.test(tag) || document.activeElement?.isContentEditable || pal.open) return;
  const text = (e.clipboardData?.getData('text') || '').trim();
  if (!text || text.length > 200000) return;
  const hit = DETECT.find(([test]) => test(text)), t = hit && byId(hit[1]);
  if (!t) return;
  e.preventDefault();
  pendingPaste = { text, action: hit[2] };
  toast(`Opened ${t.name}`);
  if (currentId() === t.id) route(); else location.hash = t.id;
});

// ---------- tool header (title, description, favorite star) ----------
function renderHead(t) {
  const on = favs.includes(t.id);
  $('#head').innerHTML = `<div class="head">${tile(t, true)}<div><h1>${esc(t.name)}</h1><p>${esc(t.desc)}</p></div>
    ${t.noShare ? '' : `<button class="icon-btn" id="share" aria-label="Copy a link to this tool with its current input" title="Copy share link">${icon('link')}</button>`}
    <button class="icon-btn star" aria-pressed="${on}" aria-label="${on ? 'Remove from favorites' : 'Add to favorites'}" title="${on ? 'Remove from favorites' : 'Add to favorites'}">${icon('star')}</button></div>`;
  if (!t.noShare) $('#share').onclick = () => {
    const s = readState($('#tool'));
    const url = location.origin + location.pathname + '#' + t.id + (s ? '?s=' + s : '');
    if (url.length > 8000) toast('Too much input to fit in a link', 'err'); else copy(url);
  };
  $('.star').onclick = () => {
    favs = on ? favs.filter(x => x !== t.id) : [...favs, t.id];
    store.set('fav', favs); renderHead(t); renderMenu();
    toast(on ? 'Removed from favorites' : 'Added to favorites');
  };
}

// ---------- router ----------
function route() {
  const t = byId(currentId());
  if (cleanup) cleanup();
  cleanup = null;
  const wrap = document.createElement('div'); wrap.className = 'view'; view.replaceChildren(wrap);
  window.scrollTo(0, 0);
  document.body.classList.remove('nav-open');
  if (!t) {
    wrap.innerHTML = homeHtml(); crumb.textContent = 'Home'; document.title = 'Handybara';
  } else {
    wrap.innerHTML = '<div id="head"></div><div id="tool"></div>';
    renderHead(t); crumb.textContent = t.group; document.title = `${t.name} · Handybara`;
    recent = [t.id, ...recent.filter(x => x !== t.id)].slice(0, 4); store.set('recent', recent);
    cleanup = t.render($('#tool'));
    const shared = hashParam('s');
    if (shared && !t.noShare) writeState($('#tool'), shared);
    if (pendingPaste) { fillPaste($('#tool'), pendingPaste); pendingPaste = null; }
  }
  renderMenu();
}

// ---------- command palette ----------
let sel = 0, items = [];
function palRender() {
  const qs = pq.value.toLowerCase().split(/\s+/).filter(Boolean);
  const hay = t => `${t.name} ${t.group} ${t.desc}`.toLowerCase();
  const nameHit = t => qs.every(w => t.name.toLowerCase().includes(w)) ? 1 : 0;
  items = TOOLS.filter(t => qs.every(w => hay(t).includes(w))).sort((a, b) => nameHit(b) - nameHit(a));
  sel = Math.min(sel, Math.max(0, items.length - 1));
  pl.innerHTML = items.length
    ? items.map((t, i) => `<li role="option" id="po${i}" data-id="${t.id}" aria-selected="${i === sel}">${tile(t)}<span class="pt"><strong>${esc(t.name)}</strong><small>${esc(t.desc)}</small></span><span class="g">${esc(t.group)}</span></li>`).join('')
    : `<li class="empty" role="presentation">No tools match “${esc(pq.value)}”</li>`;
  pq.setAttribute('aria-activedescendant', items.length ? 'po' + sel : '');
}
function openPal() { if (pal.open) return; document.body.classList.remove('nav-open'); pq.value = ''; sel = 0; palRender(); pal.showModal(); pq.focus(); }
function palGo(id) { pal.close(); location.hash = id; }
pq.oninput = () => { sel = 0; palRender(); };
pq.onkeydown = e => {
  if (!items.length) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length; palRender();
    $('[aria-selected=true]', pl).scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'Enter') { e.preventDefault(); palGo(items[sel].id); }
};
pl.onclick = e => { const li = e.target.closest('[data-id]'); if (li) palGo(li.dataset.id); };
pl.onmousemove = e => { const li = e.target.closest('[data-id]'); if (li) { const i = items.findIndex(t => t.id === li.dataset.id); if (i !== sel) { sel = i; $$('[role=option]', pl).forEach((o, j) => o.setAttribute('aria-selected', j === sel)); pq.setAttribute('aria-activedescendant', 'po' + sel); } } };
pal.addEventListener('click', e => { if (e.target === pal) pal.close(); }); // click on the backdrop

// ---------- theme ----------
function setTheme(t) {
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('theme', t); } catch { }
  const dark = t === 'dark';
  $('#theme').innerHTML = icon(dark ? 'sun' : 'moon');
  $('#theme').setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
}

// ---------- wire up ----------
hydrateIcons();
$('#kbd').textContent = MOD + ' K';
setTheme(document.documentElement.dataset.theme || 'dark');
$('#theme').onclick = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
$('#skip').onclick = () => $('#view').focus();
$('#burger').onclick = () => document.body.classList.toggle('nav-open');
$('#scrim').onclick = () => document.body.classList.remove('nav-open');
document.addEventListener('click', e => {
  const c = e.target.closest('[data-copy]'); if (c) { copy(c.dataset.copy); return; }
  if (e.target.closest('[data-open-pal]')) openPal();
});
addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPal(); }
  else if (e.key === '/' && !pal.open && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); openPal(); }
  else if (e.key === 'Escape') document.body.classList.remove('nav-open');
});
addEventListener('hashchange', route);

// Static hosting is the default: render at once without the tools that need the Python server.
// If /api/ping answers (the app is running locally), add those tools back.
const ALL_TOOLS = [...TOOLS];
localOnly = TOOLS.filter(t => t.server); localOnly.forEach(t => TOOLS.splice(TOOLS.indexOf(t), 1));
favs = favs.filter(id => byId(id));
route();
(async () => {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 1500);
  try { LOCAL = (await (await fetch('/api/ping', { signal: ctl.signal })).json()).ok === true; } catch { LOCAL = false; }
  clearTimeout(timer);
  if (LOCAL) { TOOLS.splice(0, TOOLS.length, ...ALL_TOOLS); localOnly = []; favs = store.get('fav', []); route(); }
  // Offline support for the hosted site. Skipped locally so edits show up on reload.
  else if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
})();
