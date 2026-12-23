// Developer tools. All run in the browser. Loaded after tools.js, so textTool, seg, note, rowHtml... are available.

// ---------- pure helpers (also used by the self-test page) ----------
const b64decode = s => b64.dec(s.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.replace(/\s+/g, '').length / 4) * 4, '='));
const b64url = s => b64.enc(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

// Split into lowercase words: "fooBar_baz-qux 9" -> [foo, bar, baz, qux, 9]
const words = s => s.replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(w => w.toLowerCase());
const cap = w => w[0].toUpperCase() + w.slice(1);
const CASES = {
  camelCase: w => w.map((x, i) => i ? cap(x) : x).join(''), PascalCase: w => w.map(cap).join(''), snake_case: w => w.join('_'),
  'kebab-case': w => w.join('-'), CONSTANT_CASE: w => w.join('_').toUpperCase(), 'Title Case': w => w.map(cap).join(' '),
  'Sentence case': w => w.length ? cap(w.join(' ')) : '', 'dot.case': w => w.join('.'),
};

// Minimal cron: 5 fields (min hour day-of-month month day-of-week). Supports * , - / and JAN-DEC, SUN-SAT.
function parseCron(expr) {
  const f = expr.trim().split(/\s+/);
  if (f.length !== 5) throw new Error('A cron expression has 5 fields: minute hour day-of-month month day-of-week');
  const spec = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 7]], names = [null, null, null, 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC', 'SUN MON TUE WED THU FRI SAT'];
  return f.map((txt, i) => {
    const [lo, hi] = spec[i], set = new Set(), nm = names[i] && names[i].split(' ');
    const num = x => { const k = nm ? nm.indexOf(x.toUpperCase()) : -1; const v = k >= 0 ? k + (i === 3 ? 1 : 0) : +x; if (!/^[\w]+$/.test(x) || !Number.isInteger(v) || v < lo || v > hi) throw new Error(`"${x}" is not valid in field ${i + 1}`); return v; };
    for (const part of txt.split(',')) {
      const [range, step = '1'] = part.split('/'), st = +step;
      if (!Number.isInteger(st) || st < 1) throw new Error(`Bad step "${step}"`);
      let a, b;
      if (range === '*') [a, b] = [lo, i === 4 ? 6 : hi]; else if (range.includes('-')) [a, b] = range.split('-').map(num); else { a = num(range); b = part.includes('/') ? (i === 4 ? 6 : hi) : a; }
      if (a > b) throw new Error(`Bad range "${range}"`);
      for (let v = a; v <= b; v += st) set.add(i === 4 && v === 7 ? 0 : v);
    }
    return { set, star: txt.startsWith('*') };
  });
}
// Next `n` run times after `from` (local time, searched up to 8 years ahead so "Feb 29" works).
// Day-of-month and day-of-week are OR-ed when both are restricted, like real cron. Non-matching months/days/hours are skipped whole.
function cronNext(expr, n = 5, from = new Date()) {
  const [mi, ho, dom, mo, dow] = parseCron(expr), out = [], t = new Date(from), limit = new Date(from).setFullYear(from.getFullYear() + 8);
  t.setSeconds(0, 0); t.setMinutes(t.getMinutes() + 1);
  const dayOk = d => dom.star || dow.star ? dom.set.has(d.getDate()) && dow.set.has(d.getDay()) : dom.set.has(d.getDate()) || dow.set.has(d.getDay());
  while (out.length < n && t < limit) {
    if (!mo.set.has(t.getMonth() + 1)) { t.setMonth(t.getMonth() + 1, 1); t.setHours(0, 0, 0, 0); }
    else if (!dayOk(t)) { t.setDate(t.getDate() + 1); t.setHours(0, 0, 0, 0); }
    else if (!ho.set.has(t.getHours())) t.setHours(t.getHours() + 1, 0, 0, 0);
    else if (!mi.set.has(t.getMinutes())) t.setMinutes(t.getMinutes() + 1);
    else { out.push(new Date(t)); t.setMinutes(t.getMinutes() + 1); }
  }
  return out;
}

// curl -> request description. Unknown options throw: guessing would silently produce a different request.
const CURL_SHORT = { X: 'request', H: 'header', d: 'data', u: 'user', A: 'user-agent', b: 'cookie', e: 'referer', F: 'form', T: 'upload-file', G: 'get', I: 'head', o: 'output', w: 'write-out', m: 'max-time', c: 'cookie-jar', x: 'proxy', D: 'dump-header',
  s: 'silent', S: 'show-error', L: 'location', k: 'insecure', i: 'include', v: 'verbose', f: 'fail', g: 'globoff', N: 'no-buffer', O: 'remote-name', J: 'remote-header-name', '#': 'progress-bar', 4: 'ipv4', 6: 'ipv6' };
// Options that do not change the request itself: with a value, and without.
const CURL_IGNORE_ARG = 'output write-out max-time cookie-jar proxy dump-header connect-timeout retry retry-delay retry-max-time max-redirs cacert resolve'.split(' ');
const CURL_IGNORE = 'silent show-error location insecure include verbose fail fail-with-body globoff no-buffer remote-name remote-header-name progress-bar no-progress-meter ipv4 ipv6 compressed http1.0 http1.1 http2 http3'.split(' ');
function parseCurl(cmd) {
  const toks = []; let cur = '', q = '', has = false;
  const s = cmd.replace(/\\\r?\n/g, ' ').trim();
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === q) q = ''; else if (q === '"' && c === '\\' && /["\\$`]/.test(s[i + 1])) cur += s[++i]; else cur += c; }
    else if (c === '$' && s[i + 1] === "'") { // $'...': Chrome's "Copy as cURL" uses it when the text has quotes or newlines
      const m = /^\$'((?:[^'\\]|\\[^])*)'/.exec(s.slice(i)); if (!m) throw new Error('A quote is not closed');
      cur += m[1].replace(/\\(?:u([\da-f]{1,4})|x([\da-f]{1,2})|([^]))/gi, (_, u, x, e) => e ? { n: '\n', r: '\r', t: '\t' }[e] ?? e : String.fromCharCode(parseInt(u || x, 16)));
      i += m[0].length - 1; has = true;
    }
    else if (c === '"' || c === "'") { q = c; has = true; }
    else if (c === '\\' && i + 1 < s.length) cur += s[++i];
    else if (/\s/.test(c)) { if (cur || has) toks.push(cur); cur = ''; has = false; }
    else cur += c;
  }
  if (q) throw new Error('A quote is not closed');
  if (cur || has) toks.push(cur);
  if (toks[0] !== 'curl') throw new Error('Paste a command that starts with "curl"');
  const r = { method: '', url: '', headers: [], body: null }; let get = false, head = false;
  const header = (k, v) => r.headers.push([k, v]), hasHeader = k => r.headers.some(h => h[0].toLowerCase() === k);
  const raw = v => r.body = (r.body == null ? '' : r.body + '&') + v;
  const data = v => { if (v[0] === '@') throw new Error(`Reading the body from a file (${v}) is not supported`); raw(v); };
  const args = {
    request: v => r.method = v, url: v => r.url = v, header: v => { const k = v.indexOf(':'); if (k > 0) header(v.slice(0, k).trim(), v.slice(k + 1).trim()); },
    data, 'data-ascii': data, 'data-binary': data, 'data-raw': raw, json: v => { data(v); header('Content-Type', 'application/json'); header('Accept', 'application/json'); },
    'data-urlencode': v => { const k = v.indexOf('='); raw((k > 0 ? v.slice(0, k + 1) : '') + encodeURIComponent(v.slice(k + 1))); },
    user: v => header('Authorization', 'Basic ' + b64.enc(v)), 'user-agent': v => header('User-Agent', v), cookie: v => header('Cookie', v), referer: v => header('Referer', v),
    ...Object.fromEntries(CURL_IGNORE_ARG.map(k => [k, () => { }])),
  };
  for (let i = 1; i < toks.length; i++) {
    const t = toks[i], long = t.startsWith('--');
    if (!/^-./.test(t)) { r.url ||= t; continue; }
    for (let j = 1; j < t.length; j++) { // short flags can be combined: -sX POST, -XPOST
      const name = long ? t.slice(2) : CURL_SHORT[t[j]];
      if (name === 'form' || name === 'upload-file') throw new Error('File uploads (-F, -T) are not supported');
      if (name === 'get') get = true; else if (name === 'head') head = true;
      else if (!CURL_IGNORE.includes(name)) {
        if (!Object.hasOwn(args, name)) throw new Error(`The option ${long ? t : '-' + t[j]} is not supported`);
        const v = (!long && t.slice(j + 1)) || toks[++i];
        if (v === undefined) throw new Error(`${t} needs a value`);
        args[name](v); break;
      }
      if (long) break;
    }
  }
  if (!r.url) throw new Error('No URL found');
  if (get && r.body != null) { r.url += (r.url.includes('?') ? '&' : '?') + r.body; r.body = null; }
  if (r.body != null && !hasHeader('content-type')) header('Content-Type', 'application/x-www-form-urlencoded'); // curl's default for -d
  r.method ||= head ? 'HEAD' : r.body != null ? 'POST' : 'GET';
  return r;
}
const curlToFetch = cmd => {
  const r = parseCurl(cmd), o = { method: r.method };
  if (r.headers.length) o.headers = Object.fromEntries(r.headers);
  if (r.body != null) o.body = r.body;
  const opts = JSON.stringify(o, null, 2).replace(/^/gm, '').replace(/"(\w+)":/g, '$1:');
  return `const res = await fetch(${JSON.stringify(r.url)}, ${opts});\nconst data = await res.json();`;
};
const curlToPython = cmd => {
  const r = parseCurl(cmd), py = v => JSON.stringify(v);
  return `import requests\n\nres = requests.request(${py(r.method)}, ${py(r.url)}` +
    (r.headers.length ? `,\n    headers={${r.headers.map(([k, v]) => `${py(k)}: ${py(v)}`).join(', ')}}` : '') +
    (r.body != null ? `,\n    data=${py(r.body)}` : '') + `)\nprint(res.status_code, res.text)`;
};

// JSON sample -> TypeScript. Every sample of a field counts: different types become a union, keys missing from some items become optional.
function jsonToTs(text, root = 'Root') {
  const defs = [], used = new Set(), isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const pascal = k => (words(k).map(cap).join('') || 'Item').replace(/^(?=\d)/, 'Item'); // a type name cannot start with a digit
  const uniq = n => { let x = n, i = 2; while (used.has(x)) x = n + i++; used.add(x); return x; };
  const type = (vals, name) => {
    const objs = vals.filter(isObj), arrs = vals.filter(Array.isArray), out = new Set(vals.filter(x => typeof x !== 'object').map(x => typeof x));
    if (arrs.length) { const items = arrs.flat(), t = items.length ? type(items, name + 'Item') : 'unknown'; out.add((t.includes(' | ') ? `(${t})` : t) + '[]'); }
    if (objs.length) out.add(iface(objs, name));
    if (vals.includes(null)) out.add('null');
    return [...out].join(' | ');
  };
  const iface = (objs, name) => {
    const id = uniq(name), at = defs.push(null) - 1;
    const lines = [...new Set(objs.flatMap(Object.keys))].map(k => {
      const vals = objs.filter(o => Object.hasOwn(o, k)).map(o => o[k]);
      return `  ${/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)}${vals.length < objs.length ? '?' : ''}: ${type(vals, pascal(k))};`;
    });
    defs[at] = `export interface ${id} {\n${lines.join('\n')}\n}`;
    return id;
  };
  const v = JSON.parse(text), t = type([v], pascal(root));
  return (defs.length ? defs.reverse().join('\n\n') + '\n' : '') + (isObj(v) ? '' : `\nexport type ${pascal(root)}List = ${t};\n`);
}

// ================= Developer tools =================
tool({
  id: 'jwt', group: 'Developer', icon: 'key', name: 'JWT decoder', desc: 'Decode a JSON Web Token and check its HMAC signature.',
  render(el) {
    el.innerHTML = `${note('Decoding happens in your browser. Never paste production secrets into tools you do not trust.')}
      <div class="card stack"><div class="field"><label class="lbl" for="t">Token</label><textarea id="t" rows="5" spellcheck="false" placeholder="eyJhbGciOi…"></textarea></div>
      <div class="field"><label class="lbl" for="sec">Secret (optional, to verify HS256 / HS384 / HS512)</label><input id="sec" type="text" data-private autocomplete="off" spellcheck="false"></div></div>
      <div class="stack" id="out"></div>`;
    const t = $('#t', el), sec = $('#sec', el), out = $('#out', el);
    const run = async () => {
      const raw = t.value.trim().replace(/^Bearer\s+/i, '');
      if (!raw) { out.innerHTML = ''; return; }
      try {
        const [h, p, s] = raw.split('.');
        if (!h || !p || raw.split('.').length > 3) throw new Error('A JWT has 3 dot-separated parts: header.payload.signature');
        const head = parseJson(b64decode(h)), pay = parseJson(b64decode(p)), now = Date.now() / 1000;
        const times = ['iat', 'nbf', 'exp'].filter(k => typeof pay[k] === 'number').map(k => `<div class="row"><span class="lbl">${k}</span><code>${new Date(pay[k] * 1000).toISOString()}</code></div>`).join('');
        const exp = typeof pay.exp === 'number' ? (pay.exp < now ? '<p class="status err">Expired ' + Math.round((now - pay.exp) / 60) + ' min ago</p>' : '<p class="status ok">Valid for another ' + Math.round((pay.exp - now) / 60) + ' min</p>') : '';
        let ver = '';
        if (sec.value) {
          const alg = { HS256: 'SHA-256', HS384: 'SHA-384', HS512: 'SHA-512' }[head.alg];
          if (!alg) ver = `<p class="status">Verification is only supported for HS256/384/512 (this token uses ${esc(head.alg)}).</p>`;
          else {
            const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(sec.value), { name: 'HMAC', hash: alg }, false, ['sign']);
            const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(h + '.' + p)));
            const expect = btoa(String.fromCharCode(...mac)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
            ver = expect === s ? '<p class="status ok">Signature verified</p>' : '<p class="status err">Signature does NOT match this secret</p>';
          }
        }
        out.innerHTML = `${exp}${ver}<section class="card"><div class="card-head"><h3>Header</h3>${copyBtn(JSON.stringify(head, null, 2))}</div><pre class="out-box">${esc(JSON.stringify(head, null, 2))}</pre></section>
          <section class="card"><div class="card-head"><h3>Payload</h3>${copyBtn(JSON.stringify(pay, null, 2))}</div><pre class="out-box">${esc(JSON.stringify(pay, null, 2))}</pre>${times ? `<div class="rows" style="margin-top:1rem">${times}</div>` : ''}</section>`;
      } catch (e) { out.innerHTML = `<p class="status err">${esc(e.message)}</p>`; }
    };
    t.oninput = sec.oninput = run;
  }
});

textTool({
  id: 'base64', group: 'Developer', icon: 'code', name: 'Base64', desc: 'Encode and decode text as Base64, standard or URL-safe.',
  actions: [
    { label: 'Encode', run: b64.enc }, { label: 'Decode', run: t => { try { return b64decode(t); } catch { throw new Error('Not valid Base64 text'); } } },
    { label: 'Encode URL-safe', run: b64url },
  ], hint: 'Works with any Unicode text. Decode accepts both the standard and URL-safe alphabets, with or without padding.'
});

textTool({
  id: 'json', group: 'Developer', icon: 'braces', name: 'JSON formatter', desc: 'Format, validate, minify, sort keys, escape.',
  actions: [
    { label: 'Format', run: t => JSON.stringify(parseJson(t), null, 2) },
    { label: 'Minify', run: t => JSON.stringify(parseJson(t)) },
    { label: 'Sort keys', run: t => JSON.stringify(parseJson(t), (k, v) => v && typeof v === 'object' && !Array.isArray(v) && !JSON.isRawJSON?.(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) : v, 2) },
    { label: 'Validate', run: t => { const v = JSON.parse(t); return `Valid JSON (${Array.isArray(v) ? `array of ${v.length}` : typeof v === 'object' && v ? `object with ${Object.keys(v).length} keys` : typeof v}).`; } },
    { label: 'Escape string', run: t => JSON.stringify(t) }, { label: 'Unescape string', run: t => { const v = JSON.parse(t.trim()); if (typeof v !== 'string') throw new Error('Input must be a quoted JSON string'); return v; } },
  ], hint: 'Errors show the position of the first problem.'
});

textTool({
  id: 'json-ts', group: 'Developer', icon: 'braces', name: 'JSON → TypeScript', desc: 'Generate TypeScript interfaces from a JSON sample.',
  actions: [{ label: 'Generate types', run: t => jsonToTs(t) }], hint: 'Arrays of objects are merged; keys missing from some items become optional, and mixed types become a union.'
});

tool({
  id: 'cron', group: 'Developer', icon: 'clock', name: 'Cron explainer', desc: 'Plain-English meaning and the next run times.',
  render(el) {
    el.innerHTML = `<div class="card stack"><div class="field"><label class="lbl" for="c">Cron expression (5 fields)</label><input id="c" value="*/15 9-17 * * 1-5" autocomplete="off" spellcheck="false"></div>
      <div class="toggles">${['* * * * *', '0 * * * *', '0 9 * * 1-5', '*/15 * * * *', '0 0 1 * *', '30 2 * * SUN'].map(x => `<button class="chip-btn btn" data-x="${x}"><code>${x}</code></button>`).join('')}</div></div>
      <div class="stack" id="out"></div>`;
    const c = $('#c', el), out = $('#out', el);
    const run = async () => {
      try {
        await vendor('vendor/cronstrue.min.js');
        const text = cronstrue.toString(c.value.trim(), { use24HourTimeFormat: true }), next = cronNext(c.value);
        c.removeAttribute('aria-invalid');
        out.innerHTML = `<p class="status ok" style="font-size:1.05rem">${esc(text)}</p><section class="card"><h3>Next runs (your local time)</h3><div class="rows" style="margin-top:.8rem">${next.length ? next.map(d => `<div class="row"><code>${d.toLocaleString([], { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</code></div>`).join('') : '<p class="muted">Never within the next 8 years.</p>'}</div></section>`;
      } catch (e) { c.setAttribute('aria-invalid', 'true'); out.innerHTML = `<p class="status err">${esc(String(e.message || e))}</p>`; }
    };
    c.oninput = run; el.addEventListener('click', e => { const b = e.target.closest('[data-x]'); if (b) { c.value = b.dataset.x; run(); } });
    run();
  }
});

// Seconds, ms, µs or ns by magnitude: each range holds dates up to about the year 5000.
const epochDate = n => { const a = Math.abs(n); return new Date(a < 1e11 ? n * 1000 : a < 1e14 ? n : a < 1e17 ? n / 1e3 : n / 1e6); };
tool({
  id: 'timestamp', group: 'Developer', icon: 'clock', name: 'Unix timestamp', desc: 'Convert epoch seconds, milliseconds, microseconds or nanoseconds to dates and back.',
  render(el) {
    el.innerHTML = `<div class="card stack"><div class="toolbar" style="margin:0"><div class="field"><span class="lbl">Now (epoch)</span><code id="now" style="font-size:1.1rem"></code></div>
        <button class="btn" id="use">Use now</button></div></div>
      <div class="card stack"><h3>Timestamp → date</h3><div class="field"><label class="lbl" for="ts">Epoch (s, ms, µs or ns, detected by size)</label><input id="ts" inputmode="numeric" autocomplete="off" placeholder="1700000000"></div><div class="rows" id="o1"></div></div>
      <div class="card stack"><h3>Date → timestamp</h3><div class="field"><label class="lbl" for="dt">Date (ISO 8601, or anything your browser can parse)</label><input id="dt" autocomplete="off" placeholder="2024-05-17 14:30"></div><div class="rows" id="o2"></div></div>`;
    const ts = $('#ts', el), dt = $('#dt', el), now = $('#now', el);
    const fmt = d => [['Epoch (s)', Math.floor(d / 1000)], ['Epoch (ms)', +d], ['ISO 8601 (UTC)', d.toISOString()], ['Local', d.toString()], ['UTC', d.toUTCString()], ['Relative', new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(Math.round((d - Date.now()) / 60000), 'minute')]]
      .map(([l, v]) => `<div class="row"><span class="lbl" style="width:7rem">${l}</span><code>${esc(v)}</code>${copyBtn(String(v), 'Copy ' + l)}</div>`).join('');
    const a = () => { const t = ts.value.trim(), d = epochDate(+t); $('#o1', el).innerHTML = !t ? '' : isNaN(d) ? '<p class="status err">Not a valid timestamp</p>' : fmt(d); };
    const b = () => { const d = new Date(dt.value.trim()); $('#o2', el).innerHTML = dt.value.trim() ? isNaN(d) ? '<p class="status err">Could not read that date</p>' : fmt(d) : ''; };
    ts.oninput = a; dt.oninput = b;
    const tick = () => now.textContent = `${Math.floor(Date.now() / 1000)}`;
    tick(); const iv = setInterval(tick, 1000);
    $('#use', el).onclick = () => { ts.value = Math.floor(Date.now() / 1000); a(); };
    return () => clearInterval(iv);
  }
});

textTool({
  id: 'sql', group: 'Developer', icon: 'database', name: 'SQL formatter', desc: 'Pretty-print SQL for several dialects.',
  actions: [['Standard SQL', 'sql'], ['PostgreSQL', 'postgresql'], ['MySQL', 'mysql'], ['SQLite', 'sqlite'], ['T-SQL', 'transactsql']].map(([label, language]) => ({
    label, run: async t => { await vendor('vendor/sql-formatter.min.js'); return sqlFormatter.format(t, { language, keywordCase: 'upper' }); }
  }))
});

textTool({
  id: 'case', group: 'Developer', icon: 'case', name: 'Case converter', desc: 'camelCase, snake_case, kebab-case, Title Case and more.',
  actions: [...Object.entries(CASES).map(([label, fn]) => ({ label, run: t => t.split('\n').map(l => fn(words(l))).join('\n') })),
    { label: 'UPPER', run: t => t.toUpperCase() }, { label: 'lower', run: t => t.toLowerCase() }],
  hint: 'Each line is converted separately, so you can paste a list of identifiers.'
});

textTool({
  id: 'entities', group: 'Developer', icon: 'code', name: 'HTML entities', desc: 'Escape and unescape HTML special characters.',
  actions: [
    { label: 'Encode', run: t => t.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])) },
    { label: 'Encode all non-ASCII', run: t => [...t].map(c => /[&<>"']/.test(c) ? `&#${c.codePointAt(0)};` : c.codePointAt(0) > 127 ? `&#${c.codePointAt(0)};` : c).join('') },
    { label: 'Decode', run: decodeEntities },
  ]
});

textTool({
  id: 'curl', group: 'Developer', icon: 'terminal', name: 'curl converter', desc: 'Turn a curl command into fetch or Python requests.',
  actions: [{ label: 'curl → fetch', run: curlToFetch }, { label: 'curl → Python', run: curlToPython }], inLabel: 'curl command', outLabel: 'Code',
  hint: 'Copy a request from your browser\'s Network tab ("Copy as cURL") and paste it here.'
});

tool({
  id: 'qr', group: 'Developer', icon: 'qr', name: 'QR code', desc: 'Make a QR code from text or a URL, download PNG or SVG.',
  render(el) {
    el.innerHTML = `<div class="cc"><div class="stack"><div class="field"><label class="lbl" for="t">Text or URL</label><textarea id="t" rows="4" style="min-height:6rem" placeholder="https://example.com"></textarea></div>
        <div class="field"><span class="lbl">Error correction</span>${seg('ec', 'Error correction', [['L', 'Low'], ['M', 'Medium'], ['Q', 'Quartile'], ['H', 'High']], 1)}</div>
        <div class="toolbar" style="margin:0"><button class="btn primary" id="png">${icon('download')} PNG</button><button class="btn" id="svg">${icon('download')} SVG</button></div></div>
      <div class="card" id="out" style="display:grid;place-items:center;min-height:280px;background:#fff"></div></div>`;
    const t = $('#t', el), out = $('#out', el); let svg = '';
    const run = async () => {
      if (!t.value) { out.innerHTML = '<span class="muted">Type something</span>'; svg = ''; return; }
      try { await vendor('vendor/qrcode.js'); } catch (e) { out.innerHTML = `<p class="status err">${esc(e.message)}</p>`; svg = ''; return; }
      try {
        qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8']; // the default keeps only 8 bits per character
        const q = qrcode(0, $('[name=ec]:checked', el).value); q.addData(t.value, 'Byte'); q.make();
        svg = q.createSvgTag({ cellSize: 8, margin: 32, scalable: true }); out.innerHTML = svg; $('svg', out).style.cssText = 'width:100%;max-width:300px;height:auto';
      } catch { out.innerHTML = '<p class="status err">That is too much text for a QR code</p>'; svg = ''; }
    };
    t.oninput = run; el.addEventListener('change', run);
    $('#svg', el).onclick = () => svg && saveBlob(new Blob([svg], { type: 'image/svg+xml' }), 'qr.svg');
    $('#png', el).onclick = () => {
      if (!svg) return;
      const im = new Image(), u = URL.createObjectURL(new Blob([svg.replace('<svg', '<svg width="1024" height="1024"')], { type: 'image/svg+xml' })); // some browsers cannot draw an SVG without a size
      im.onload = () => { const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 1024 }), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 1024); g.drawImage(im, 0, 0, 1024, 1024); c.toBlob(b => saveBlob(b, 'qr.png')); URL.revokeObjectURL(u); };
      im.onerror = () => { URL.revokeObjectURL(u); toast('Could not create the PNG', 'err'); };
      im.src = u;
    };
    run();
  }
});

tool({
  id: 'radix', group: 'Developer', icon: 'hash', name: 'Number base', desc: 'Binary, octal, decimal, hex (any size) and ASCII.',
  render(el) {
    el.innerHTML = `<div class="card stack"><div class="opts"><div class="field"><label class="lbl" for="v">Number</label><input id="v" value="255" autocomplete="off" spellcheck="false"></div>
      <div class="field"><label class="lbl" for="b">Input base</label><select id="b">${[2, 8, 10, 16, 36].map(x => `<option value="${x}" ${x === 10 ? 'selected' : ''}>${x}</option>`).join('')}</select></div></div></div><div class="rows" id="out"></div>`;
    const v = $('#v', el), b = $('#b', el), out = $('#out', el);
    const run = () => {
      const base = +b.value, prefix = { 2: '0b', 8: '0o', 16: '0x' }[base], t = v.value.trim().toLowerCase(), s = (t.startsWith(prefix) ? t.slice(2) : t).replace(/[\s_]/g, '');
      const digits = '0123456789abcdefghijklmnopqrstuvwxyz'.slice(0, base);
      if (!s || [...s].some(c => !digits.includes(c))) { out.innerHTML = s ? `<p class="status err">Not a base ${base} number</p>` : ''; return; }
      let n = 0n; for (const c of s) n = n * BigInt(base) + BigInt(digits.indexOf(c)); // BigInt: no precision loss on big values
      const rows = [['BIN', n.toString(2)], ['OCT', n.toString(8)], ['DEC', n.toString(10)], ['HEX', n.toString(16).toUpperCase()], ['B36', n.toString(36)]];
      if (n < 0x110000n && n >= 32n && !(n >= 127n && n < 160n)) rows.push(['CHAR', String.fromCodePoint(Number(n))]);
      out.innerHTML = rows.map(([l, t]) => rowHtml(l, t)).join('');
    };
    v.oninput = b.onchange = run; run();
  }
});

const GITIGNORE = {
  Node: 'node_modules/\nnpm-debug.log*\nyarn-error.log\n.npm/\ndist/\nbuild/\ncoverage/\n.eslintcache\n*.tsbuildinfo',
  Python: '__pycache__/\n*.py[cod]\n.venv/\nvenv/\n*.egg-info/\n.pytest_cache/\n.mypy_cache/\ndist/\nbuild/\n.ipynb_checkpoints/',
  Java: '*.class\n*.jar\n*.war\ntarget/\nbuild/\n.gradle/\nout/',
  'C# / .NET': 'bin/\nobj/\n*.user\n*.suo\n.vs/\npackages/\nTestResults/',
  Go: '*.exe\n*.test\n*.out\nvendor/\nbin/',
  Rust: 'target/\nCargo.lock\n**/*.rs.bk',
  Angular: '.angular/\n/dist/\n/tmp/\n/out-tsc/\n/node_modules/\n.sass-cache/\n/.nx/',
  'React / Vite': 'node_modules/\ndist/\n.vite/\n*.local\n.env.local\n.env.*.local',
  Unity: '[Ll]ibrary/\n[Tt]emp/\n[Oo]bj/\n[Bb]uild/\n[Ll]ogs/\n[Uu]ser[Ss]ettings/\n*.csproj\n*.sln',
  'JetBrains IDEs': '.idea/\n*.iml\n*.iws',
  'VS Code': '.vscode/*\n!.vscode/settings.json\n!.vscode/tasks.json\n!.vscode/launch.json\n!.vscode/extensions.json',
  macOS: '.DS_Store\n.AppleDouble\n.LSOverride\n._*',
  Windows: 'Thumbs.db\nehthumbs.db\nDesktop.ini\n$RECYCLE.BIN/',
  Linux: '*~\n.directory\n.Trash-*',
  'Env & secrets': '.env\n.env.*\n!.env.example\n*.pem\n*.key\nsecrets.*',
};
const LICENSES = {
  MIT: (y, n) => `MIT License\n\nCopyright (c) ${y} ${n}\n\nPermission is hereby granted, free of charge, to any person obtaining a copy\nof this software and associated documentation files (the "Software"), to deal\nin the Software without restriction, including without limitation the rights\nto use, copy, modify, merge, publish, distribute, sublicense, and/or sell\ncopies of the Software, and to permit persons to whom the Software is\nfurnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all\ncopies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR\nIMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,\nFITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE\nAUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER\nLIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,\nOUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE\nSOFTWARE.\n`,
  ISC: (y, n) => `ISC License\n\nCopyright (c) ${y} ${n}\n\nPermission to use, copy, modify, and/or distribute this software for any\npurpose with or without fee is hereby granted, provided that the above\ncopyright notice and this permission notice appear in all copies.\n\nTHE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH\nREGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND\nFITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,\nINDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM\nLOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR\nOTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR\nPERFORMANCE OF THIS SOFTWARE.\n`,
  'BSD 2-Clause': (y, n) => `BSD 2-Clause License\n\nCopyright (c) ${y}, ${n}\nAll rights reserved.\n\nRedistribution and use in source and binary forms, with or without\nmodification, are permitted provided that the following conditions are met:\n\n1. Redistributions of source code must retain the above copyright notice, this\n   list of conditions and the following disclaimer.\n\n2. Redistributions in binary form must reproduce the above copyright notice,\n   this list of conditions and the following disclaimer in the documentation\n   and/or other materials provided with the distribution.\n\nTHIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"\nAND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE\nIMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE\nDISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE\nFOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL\nDAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR\nSERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER\nCAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,\nOR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE\nOF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.\n`,
  Unlicense: () => `This is free and unencumbered software released into the public domain.\n\nAnyone is free to copy, modify, publish, use, compile, sell, or distribute this\nsoftware, either in source code form or as a compiled binary, for any purpose,\ncommercial or non-commercial, and by any means.\n\nIn jurisdictions that recognize copyright laws, the author or authors of this\nsoftware dedicate any and all copyright interest in the software to the public\ndomain. We make this dedication for the benefit of the public at large and to\nthe detriment of our heirs and successors. We intend this dedication to be an\novert act of relinquishment in perpetuity of all present and future rights to\nthis software under copyright law.\n\nTHE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR\nIMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,\nFITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE\nAUTHORS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN\nACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION\nWITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.\n\nFor more information, please refer to <https://unlicense.org>\n`,
};
tool({
  id: 'gitignore', group: 'Developer', icon: 'git', name: '.gitignore & license', desc: 'Build a .gitignore from templates, or a LICENSE file.',
  render(el) {
    el.innerHTML = `<div class="card stack"><h3>.gitignore</h3><div class="toggles">${Object.keys(GITIGNORE).map(k => `<label class="check"><input type="checkbox" value="${esc(k)}"> ${esc(k)}</label>`).join('')}</div>
        <section class="pane card"><header><span class="lbl">.gitignore</span><button class="icon-btn" id="cg" aria-label="Copy .gitignore" title="Copy">${icon('copy')}</button><button class="icon-btn" id="dg" aria-label="Download .gitignore" title="Download">${icon('download')}</button></header><textarea id="g" readonly style="min-height:200px" aria-label=".gitignore"></textarea></section></div>
      <div class="card stack"><h3>LICENSE</h3><div class="opts"><div class="field"><label class="lbl" for="lic">License</label><select id="lic">${Object.keys(LICENSES).map(optHtml).join('')}</select></div>
        <div class="field"><label class="lbl" for="own">Copyright holder</label><input id="own" placeholder="Your Name" autocomplete="off"></div>
        <div class="field"><label class="lbl" for="yr">Year</label><input id="yr" type="number" value="${new Date().getFullYear()}"></div></div>
        <section class="pane card"><header><span class="lbl">LICENSE</span><button class="icon-btn" id="cl" aria-label="Copy license" title="Copy">${icon('copy')}</button><button class="icon-btn" id="dl" aria-label="Download license" title="Download">${icon('download')}</button></header><textarea id="l" readonly style="min-height:200px" aria-label="License text"></textarea></section>
        ${note('More licenses (Apache-2.0, GPL…): <a href="https://choosealicense.com" target="_blank" rel="noopener">choosealicense.com</a>')}</div>`;
    const g = $('#g', el), l = $('#l', el);
    const mk = () => { g.value = $$('input[type=checkbox]:checked', el).map(c => `# ${c.value}\n${GITIGNORE[c.value]}`).join('\n\n') + '\n'; if (g.value === '\n') g.value = ''; l.value = LICENSES[$('#lic', el).value]($('#yr', el).value, $('#own', el).value || 'Your Name'); };
    el.addEventListener('input', mk); el.addEventListener('change', mk); mk();
    $('#cg', el).onclick = () => g.value && copy(g.value); $('#cl', el).onclick = () => copy(l.value);
    $('#dg', el).onclick = () => g.value && saveBlob(new Blob([g.value]), '.gitignore'); $('#dl', el).onclick = () => saveBlob(new Blob([l.value]), 'LICENSE');
  }
});

textTool({
  id: 'jsoncsv', group: 'Data', icon: 'table', name: 'JSON ↔ CSV (paste)', desc: 'Paste JSON or CSV text and convert it instantly.',
  actions: [
    { label: 'JSON → CSV', run: t => { const j = parseJson(t), rows = Array.isArray(j) ? j : [j]; if (!rows.every(r => r && typeof r === 'object')) throw new Error('JSON must be an object or a list of objects'); return toCsv(rows); } },
    { label: 'CSV → JSON', run: t => JSON.stringify(tableRows(parseCsv(t)), null, 2) },
  ], hint: 'CSV separators (, ; tab) are detected automatically. For files, use "CSV ↔ JSON ↔ Excel".'
});
