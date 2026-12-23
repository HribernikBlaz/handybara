// Testing tools: fake data, mock API, HTTP client, bug report, viewport preview, boundary values, size compare, edge-case strings.

// ---------- fake-data engine (faker is loaded on demand, one locale at a time) ----------
const LOCALES = [['en', 'English'], ['en_GB', 'English (UK)'], ['en_AU', 'English (Australia)'], ['en_CA', 'English (Canada)'], ['en_IN', 'English (India)'], ['de', 'German'], ['de_AT', 'German (Austria)'], ['de_CH', 'German (Switzerland)'],
  ['fr', 'French'], ['fr_CA', 'French (Canada)'], ['es', 'Spanish'], ['es_MX', 'Spanish (Mexico)'], ['it', 'Italian'], ['pt_BR', 'Portuguese (Brazil)'], ['pt_PT', 'Portuguese (Portugal)'], ['nl', 'Dutch'], ['pl', 'Polish'],
  ['cs_CZ', 'Czech'], ['sk', 'Slovak'], ['sl_SI', 'Slovenian'], ['hr', 'Croatian'], ['hu', 'Hungarian'], ['ro', 'Romanian'], ['sv', 'Swedish'], ['nb_NO', 'Norwegian'], ['da', 'Danish'], ['fi', 'Finnish'],
  ['ru', 'Russian'], ['uk', 'Ukrainian'], ['tr', 'Turkish'], ['el', 'Greek'], ['he', 'Hebrew'], ['ar', 'Arabic'], ['fa', 'Persian'], ['ja', 'Japanese'], ['ko', 'Korean'], ['zh_CN', 'Chinese (Simplified)'], ['zh_TW', 'Chinese (Traditional)'], ['th', 'Thai'], ['vi', 'Vietnamese'], ['id_ID', 'Indonesian']];
const fakers = {};
async function getFaker(loc) { // dynamic import is relative to this script, so it works from any base path
  return fakers[loc] ||= (await import(`./vendor/faker/locale/${loc}.js`)).faker;
}
// [label, faker path] by group. Special types (no path) are handled in makeValue.
const FIELD_TYPES = {
  Person: [['Full name', 'person.fullName'], ['First name', 'person.firstName'], ['Last name', 'person.lastName'], ['Job title', 'person.jobTitle'], ['Sex', 'person.sex'], ['Bio', 'person.bio']],
  Contact: [['Email', 'internet.email'], ['Username', 'internet.username'], ['Phone', 'phone.number'], ['Website', 'internet.url'], ['Avatar URL', 'image.avatar']],
  Location: [['Street address', 'location.streetAddress'], ['City', 'location.city'], ['State', 'location.state'], ['ZIP / postcode', 'location.zipCode'], ['Country', 'location.country'], ['Country code', 'location.countryCode'], ['Latitude', 'location.latitude'], ['Longitude', 'location.longitude'], ['Time zone', 'location.timeZone']],
  Finance: [['IBAN', 'finance.iban'], ['BIC', 'finance.bic'], ['Credit card number', 'finance.creditCardNumber'], ['Account number', 'finance.accountNumber'], ['Currency code', 'finance.currencyCode'], ['Amount', 'finance.amount'], ['Bitcoin address', 'finance.bitcoinAddress']],
  Business: [['Company', 'company.name'], ['Catch phrase', 'company.catchPhrase'], ['Product name', 'commerce.productName'], ['Product description', 'commerce.productDescription'], ['Price', 'commerce.price'], ['Department', 'commerce.department'], ['ISBN', 'commerce.isbn']],
  Technical: [['UUID', 'string.uuid'], ['Nano ID', 'string.nanoid'], ['IPv4', 'internet.ipv4'], ['IPv6', 'internet.ipv6'], ['MAC address', 'internet.mac'], ['User agent', 'internet.userAgent'], ['Password', 'internet.password'], ['Domain', 'internet.domainName'], ['File name', 'system.fileName'], ['MIME type', 'system.mimeType'], ['Semver', 'system.semver'], ['Git commit SHA', 'git.commitSha'], ['Hex color', 'color.rgb'], ['Emoji', 'internet.emoji'], ['Alphanumeric (8)', 'string.alphanumeric']],
  Text: [['Word', 'lorem.word'], ['Words', 'lorem.words'], ['Sentence', 'lorem.sentence'], ['Paragraph', 'lorem.paragraph'], ['Slug', 'lorem.slug'], ['Book title', 'book.title'], ['Song name', 'music.songName'], ['Vehicle', 'vehicle.vehicle'], ['VIN', 'vehicle.vin'], ['Animal', 'animal.type']],
  Dates: [['Past date', 'date.past'], ['Future date', 'date.future'], ['Recent date', 'date.recent'], ['Birthdate', 'date.birthdate'], ['Weekday', 'date.weekday'], ['Month', 'date.month']],
  'Custom (use the options box)': [['Integer (min, max)', '#int'], ['Decimal (min, max, digits)', '#float'], ['Boolean (probability 0-1)', '#bool'], ['Pick from list (a, b, c)', '#list'], ['Auto-increment (start)', '#seq'], ['Constant', '#const'], ['Date between (from, to)', '#date'], ['Template ({{person.firstName}}-{{string.numeric(4)}})', '#tpl']],
};
const PARAM_HELP = { '#int': '1, 100', '#float': '0, 1000, 2', '#bool': '0.5', '#list': 'red, green, blue', '#seq': '1', '#const': 'value', '#date': '2020-01-01, 2024-12-31', '#tpl': '{{person.firstName}}-{{string.numeric(4)}}', 'string.alphanumeric': 'length, e.g. 12', 'lorem.words': 'count, e.g. 3', 'lorem.sentence': 'word count, e.g. 8', 'lorem.paragraph': 'sentence count, e.g. 3', 'internet.password': 'length, e.g. 16', 'finance.amount': 'min, max, decimals', 'commerce.price': 'min, max' };
const PRESETS = {
  User: [['id', 'string.uuid'], ['name', 'person.fullName'], ['email', 'internet.email'], ['phone', 'phone.number'], ['address.city', 'location.city'], ['address.country', 'location.country'], ['createdAt', 'date.past'], ['active', '#bool']],
  Product: [['id', '#seq'], ['name', 'commerce.productName'], ['description', 'commerce.productDescription'], ['price', 'commerce.price'], ['department', 'commerce.department'], ['stock', '#int', '0, 500']],
  Order: [['orderId', '#tpl', 'ORD-{{string.numeric(6)}}'], ['customer.name', 'person.fullName'], ['customer.email', 'internet.email'], ['total', 'finance.amount', '5, 900, 2'], ['currency', 'finance.currencyCode'], ['status', '#list', 'pending, paid, shipped, cancelled'], ['placedAt', 'date.recent']],
  Employee: [['id', '#seq'], ['firstName', 'person.firstName'], ['lastName', 'person.lastName'], ['email', 'internet.email'], ['jobTitle', 'person.jobTitle'], ['department', 'commerce.department'], ['salary', '#int', '28000, 140000'], ['hired', 'date.past']],
  Transaction: [['id', 'string.uuid'], ['iban', 'finance.iban'], ['amount', 'finance.amount', '-500, 2500, 2'], ['currency', 'finance.currencyCode'], ['bookedOn', 'date.recent'], ['reference', 'lorem.words', '3']],
  'Log entry': [['timestamp', 'date.recent'], ['level', '#list', 'DEBUG, INFO, INFO, INFO, WARN, ERROR'], ['ip', 'internet.ipv4'], ['userAgent', 'internet.userAgent'], ['message', 'lorem.sentence', '8'], ['requestId', 'string.nanoid']],
  'Test accounts': [['username', 'internet.username'], ['email', 'internet.email'], ['password', 'internet.password', '16'], ['role', '#list', 'admin, editor, viewer'], ['locale', '#const', 'en']],
};
const splitArgs = s => (s || '').split(',').map(x => x.trim()).filter(x => x !== '');

// One value. `ctx` = {faker, i, seq}. Returns a JSON-compatible value.
function makeValue(f, ctx) {
  const { faker: fk, i } = ctx, a = splitArgs(f.param), n = a.map(Number);
  const num = (k, d) => Number.isFinite(n[k]) && a[k] !== undefined ? n[k] : d;
  switch (f.type) {
    case '#int': return fk.number.int({ min: num(0, 1), max: num(1, 100) });
    case '#float': return fk.number.float({ min: num(0, 0), max: num(1, 1000), fractionDigits: num(2, 2) });
    case '#bool': return fk.datatype.boolean({ probability: num(0, 0.5) });
    case '#list': return a.length ? fk.helpers.arrayElement(a) : '';
    case '#seq': return num(0, 1) + i;
    case '#const': return f.param ?? '';
    case '#date': { const d = fk.date.between({ from: a[0] || '2020-01-01', to: a[1] || fk.defaultRefDate() }); return d.toISOString(); }
    case '#tpl': return fk.helpers.fake(f.param || '');
    case 'date.birthdate': return fk.date.birthdate().toISOString().slice(0, 10);
    case 'string.alphanumeric': return fk.string.alphanumeric(num(0, 8));
    case 'lorem.words': return fk.lorem.words(num(0, 3));
    case 'lorem.sentence': return fk.lorem.sentence(num(0, 8));
    case 'lorem.paragraph': return fk.lorem.paragraph(num(0, 3));
    case 'internet.password': return fk.internet.password({ length: num(0, 15) });
    case 'finance.amount': return +fk.finance.amount({ min: num(0, 0), max: num(1, 1000), dec: num(2, 2) });
    case 'commerce.price': return +fk.commerce.price({ min: num(0, 1), max: num(1, 1000) });
    case 'location.latitude': case 'location.longitude': return +fk.location[f.type.split('.')[1]]();
  }
  const v = f.type.split('.').reduce((o, k) => o[k], fk)();
  if (Object.prototype.toString.call(v) === '[object Date]') return v.toISOString();
  return typeof v === 'string' && /^\d+(\.\d+)?$/.test(v) && f.type === 'commerce.price' ? +v : v;
}
// Rows -> array of flat objects. Field names with dots stay flat here and are nested only for JSON-like output.
async function generate(fields, count, loc, seed) {
  const faker = await getFaker(loc);
  const seeded = seed !== '' && seed != null;
  if (seeded) faker.seed(+seed || 0); else faker.seed();
  faker.setDefaultRefDate(seeded ? '2025-01-01T00:00:00.000Z' : undefined); // "past" and "recent" count from here, so a seed must fix it too
  return Array.from({ length: count }, (_, i) => {
    const row = {};
    for (const f of fields) row[f.name] = f.nulls > 0 && faker.number.float({ min: 0, max: 100 }) < f.nulls ? null : makeValue(f, { faker, i });
    return row;
  });
}
const nest = row => { const o = {}; for (const [k, v] of Object.entries(row)) { const p = k.split('.'); p.slice(0, -1).reduce((x, key) => x[key] ??= {}, o)[p.at(-1)] = v; } return o; };
const xmlEsc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
const xmlName = s => s.replace(/[^\p{L}\p{N}_.-]/gu, '_').replace(/^(?![\p{L}_])/u, '_'); // spaces and leading digits are not allowed in element names
const FORMATS = {
  JSON: rows => JSON.stringify(rows.map(nest), null, 2),
  NDJSON: rows => rows.map(r => JSON.stringify(nest(r))).join('\n'),
  CSV: rows => toCsv(rows),
  SQL: (rows, o) => { const t = o.table || 'my_table', q = v => v === null ? 'NULL' : typeof v === 'number' ? v : typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : `'${String(v).replace(/'/g, "''")}'`, cols = Object.keys(rows[0] || {}); return rows.map(r => `INSERT INTO ${t} (${cols.map(c => `"${c.replace(/"/g, '""')}"`).join(', ')}) VALUES (${cols.map(c => q(r[c])).join(', ')});`).join('\n'); },
  XML: (rows, o) => { const one = (key, v) => { const k = xmlName(key); return v && typeof v === 'object' ? `<${k}>${Object.entries(v).map(([a, b]) => one(a, b)).join('')}</${k}>` : `<${k}>${v === null ? '' : xmlEsc(v)}</${k}>`; }; return `<?xml version="1.0" encoding="UTF-8"?>\n<rows>\n${rows.map(r => '  ' + one(o.item || 'row', nest(r))).join('\n')}\n</rows>`; },
};

// The field-list editor shared by "Fake data" and "Mock API".
function schemaEditor(el, key) {
  const typeOpts = Object.entries(FIELD_TYPES).map(([g, ts]) => `<optgroup label="${esc(g)}">${ts.map(([l, p]) => `<option value="${esc(p)}">${esc(l)}</option>`).join('')}</optgroup>`).join('');
  el.innerHTML = `<div class="toolbar" style="margin-bottom:.6rem"><div class="field"><label class="lbl" for="${key}-pre">Start from a preset</label><select id="${key}-pre"><option value="">Choose…</option>${Object.keys(PRESETS).map(optHtml).join('')}</select></div>
      <button class="btn" data-add>${icon('upload')} Add field</button></div>
    <div class="fields" role="list"></div>`;
  const list = $('.fields', el);
  const rowHtml = (f = {}) => `<div class="frow" role="listitem"><input data-k="name" aria-label="Field name" placeholder="field.name" value="${esc(f.name ?? '')}" autocomplete="off" spellcheck="false">
    <select data-k="type" aria-label="Type">${typeOpts}</select>
    <input data-k="param" aria-label="Options" placeholder="options" value="${esc(f.param ?? '')}" autocomplete="off" spellcheck="false">
    <input data-k="nulls" type="number" min="0" max="100" aria-label="Percent null" title="% of rows that are null" value="${f.nulls || 0}">
    <button class="icon-btn" data-rm aria-label="Remove field">${icon('x')}</button></div>`;
  const add = f => { list.insertAdjacentHTML('beforeend', rowHtml(f)); const r = list.lastElementChild; $('[data-k=type]', r).value = f.type || 'person.fullName'; hint(r); };
  const hint = r => { const t = $('[data-k=type]', r).value, p = $('[data-k=param]', r); p.placeholder = PARAM_HELP[t] || 'options'; p.disabled = !PARAM_HELP[t]; if (p.disabled) p.value = ''; };
  const read = () => $$('.frow', list).map(r => ({ name: $('[data-k=name]', r).value.trim(), type: $('[data-k=type]', r).value, param: $('[data-k=param]', r).value, nulls: +$('[data-k=nulls]', r).value || 0 })).filter(f => f.name);
  const save = () => store.set(key, read());
  list.addEventListener('change', e => { const r = e.target.closest('.frow'); if (e.target.dataset.k === 'type') hint(r); save(); el.dispatchEvent(new Event('schema')); });
  list.addEventListener('input', save);
  list.addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (b) { b.closest('.frow').remove(); save(); } });
  $('[data-add]', el).onclick = () => { add({ name: 'field' + (list.children.length + 1), type: 'person.fullName' }); save(); };
  $(`#${key}-pre`, el).onchange = e => { if (!e.target.value) return; list.innerHTML = ''; PRESETS[e.target.value].forEach(([name, type, param]) => add({ name, type, param })); save(); e.target.value = ''; };
  (store.get(key, null) || PRESETS.User.map(([name, type, param]) => ({ name, type, param }))).forEach(add);
  return { read };
}

tool({
  id: 'fake', group: 'Testing', icon: 'database', name: 'Fake data generator', desc: 'Realistic test data in 40 languages, as JSON, CSV, SQL or XML.',
  render(el) {
    el.innerHTML = `<div class="card stack" id="sch"></div>
      <div class="card stack"><div class="opts">
        <div class="field"><label class="lbl" for="loc">Language / country</label><select id="loc">${LOCALES.map(optHtml).join('')}</select></div>
        <div class="field"><label class="lbl" for="cnt">Rows (1 – 10,000)</label><input id="cnt" type="number" min="1" max="10000" value="10"></div>
        <div class="field"><label class="lbl" for="seed">Seed (same seed = same data)</label><input id="seed" type="number" placeholder="random" autocomplete="off"></div>
        <div class="field"><label class="lbl" for="tbl">SQL table / XML item name</label><input id="tbl" value="users" autocomplete="off"></div></div>
        <div class="field"><span class="lbl">Format</span>${seg('fmt', 'Format', Object.keys(FORMATS))}</div>
        <div class="toolbar" style="margin:0"><button class="btn primary" id="go">${icon('refresh')} Generate</button><button class="btn" id="dl">${icon('download')} Download</button></div>
        <div class="status" role="status" hidden></div></div>
      <section class="pane card" style="margin-top:1rem"><header><span class="lbl">Output</span><span class="count" id="n"></span><button class="icon-btn" id="cp" aria-label="Copy output" title="Copy">${icon('copy')}</button></header><textarea class="out" readonly aria-label="Output" style="min-height:320px"></textarea></section>`;
    const ed = schemaEditor($('#sch', el), 'fake-schema'), out = $('.out', el), st = $('.status', el), go = $('#go', el);
    $('#loc', el).value = store.get('fake-loc', 'en'); let made = 'JSON'; // format of the current output, not of the radio
    const run = () => busy(go, st, 'Generating…', async () => {
      const fields = ed.read(); if (!fields.length) throw new Error('Add at least one field');
      if (new Set(fields.map(f => f.name)).size < fields.length) throw new Error('Field names must be unique');
      const count = Math.max(1, Math.min(10000, +$('#cnt', el).value || 1)), loc = $('#loc', el).value; store.set('fake-loc', loc);
      const rows = await generate(fields, count, loc, $('#seed', el).value);
      const fmt = $('[name=fmt]:checked', el).value, name = $('#tbl', el).value.trim() || 'my_table';
      made = fmt; out.value = FORMATS[fmt](rows, { table: name, item: name.replace(/[^\w.-]/g, '') || 'row' });
      $('#n', el).textContent = `${count} rows · ${fmtSize(new Blob([out.value]).size)}`; setStatus(st, '');
    });
    go.onclick = run;
    $('#cp', el).onclick = () => out.value && copy(out.value);
    $('#dl', el).onclick = () => { if (!out.value) return; saveBlob(new Blob([out.value]), `fake-data.${{ JSON: 'json', NDJSON: 'ndjson', CSV: 'csv', SQL: 'sql', XML: 'xml' }[made]}`); };
    run();
  }
});

tool({
  id: 'mock', group: 'Testing', icon: 'server', name: 'Mock API builder', desc: 'Describe a resource, get json-server data, MSW handlers or an Express stub.',
  render(el) {
    el.innerHTML = `<div class="card stack" id="sch"></div>
      <div class="card stack"><div class="opts"><div class="field"><label class="lbl" for="res">Resource name (plural)</label><input id="res" value="users" autocomplete="off"></div>
        <div class="field"><label class="lbl" for="cnt">Items</label><input id="cnt" type="number" min="1" max="500" value="20"></div>
        <div class="field"><label class="lbl" for="loc">Language / country</label><select id="loc">${LOCALES.map(optHtml).join('')}</select></div></div>
        <div class="field"><span class="lbl">Output</span>${seg('kind', 'Output', [['db', 'json-server db.json'], ['msw', 'MSW handlers'], ['express', 'Express server'], ['curl', 'curl examples']])}</div>
        <div class="toolbar" style="margin:0"><button class="btn primary" id="go">${icon('refresh')} Build</button><button class="btn" id="dl">${icon('download')} Download</button></div>
        <div class="status" role="status" hidden></div>
        ${note('A static website cannot host a live API. These outputs run on your machine in one command: <code>npx json-server db.json</code> or <code>node server.js</code>.')}</div>
      <section class="pane card" style="margin-top:1rem"><header><span class="lbl">Output</span><button class="icon-btn" id="cp" aria-label="Copy output" title="Copy">${icon('copy')}</button></header><textarea class="out" readonly aria-label="Output" style="min-height:340px"></textarea></section>`;
    const ed = schemaEditor($('#sch', el), 'mock-schema'), out = $('.out', el), st = $('.status', el), go = $('#go', el);
    let fname = 'db.json';
    const run = () => busy(go, st, 'Building…', async () => {
      const fields = ed.read(); if (!fields.length) throw new Error('Add at least one field');
      if (!fields.some(f => f.name === 'id')) fields.unshift({ name: 'id', type: '#seq', param: '1', nulls: 0 });
      const res = $('#res', el).value.replace(/[^\w-]/g, '') || 'items', kind = $('[name=kind]:checked', el).value;
      const rows = (await generate(fields, Math.max(1, Math.min(500, +$('#cnt', el).value || 1)), $('#loc', el).value, 1)).map(nest);
      const data = JSON.stringify(rows, null, 2), numeric = rows.every(r => typeof r.id === 'number');
      const newId = uuid => numeric ? 'Math.max(0, ...items.map(x => x.id)) + 1' : uuid, json = o => shq(JSON.stringify(o)), one = `http://localhost:3000/${res}/${encodeURIComponent(rows[0].id)}`;
      fname = kind === 'db' ? 'db.json' : kind === 'curl' ? 'mock.sh' : 'mock.js';
      out.value = {
        db: JSON.stringify({ [res]: rows }, null, 2),
        msw: `import { http, HttpResponse } from 'msw';\n\nlet items = ${data};\n\nexport const handlers = [\n  http.get('/api/${res}', () => HttpResponse.json(items)),\n  http.get('/api/${res}/:id', ({ params }) => {\n    const item = items.find(x => String(x.id) === params.id);\n    return item ? HttpResponse.json(item) : new HttpResponse(null, { status: 404 });\n  }),\n  http.post('/api/${res}', async ({ request }) => {\n    const item = { ...(await request.json()), id: ${newId('crypto.randomUUID()')} };\n    items.push(item);\n    return HttpResponse.json(item, { status: 201 });\n  }),\n  http.delete('/api/${res}/:id', ({ params }) => {\n    items = items.filter(x => String(x.id) !== params.id);\n    return new HttpResponse(null, { status: 204 });\n  }),\n];\n`,
        express: `// npm i express cors && node server.js\nconst express = require('express');\nconst app = express();\napp.use(require('cors')(), express.json());\n\nlet items = ${data};\n\napp.get('/api/${res}', (req, res) => res.json(items));\napp.get('/api/${res}/:id', (req, res) => {\n  const item = items.find(x => String(x.id) === req.params.id);\n  item ? res.json(item) : res.sendStatus(404);\n});\napp.post('/api/${res}', (req, res) => {\n  const item = { ...req.body, id: ${newId("require('crypto').randomUUID()")} };\n  items.push(item);\n  res.status(201).json(item);\n});\napp.delete('/api/${res}/:id', (req, res) => {\n  items = items.filter(x => String(x.id) !== req.params.id);\n  res.sendStatus(204);\n});\n\napp.listen(3000, () => console.log('http://localhost:3000/api/${res}'));\n`,
        curl: `# With json-server (npx json-server db.json) on port 3000\ncurl http://localhost:3000/${res}\ncurl ${one}\ncurl -X POST http://localhost:3000/${res} -H 'Content-Type: application/json' -d ${json(Object.fromEntries(Object.entries(rows[0]).filter(([k]) => k !== 'id')))}\ncurl -X PUT ${one} -H 'Content-Type: application/json' -d ${json(rows[0])}\ncurl -X DELETE ${one}\n`,
      }[kind];
      setStatus(st, '');
    });
    go.onclick = run; $('#cp', el).onclick = () => out.value && copy(out.value);
    $('#dl', el).onclick = () => out.value && saveBlob(new Blob([out.value]), fname);
    run();
  }
});

// ---------- edge-case data ----------
const EDGE = {
  'Empty & whitespace': ['', ' ', '   ', '\t', '\n', ' leading', 'trailing ', ' both ', 'a  b', '\u00a0non-breaking', '\u200bzero-width'],
  Unicode: ['Ünïcödé', 'ñandú', 'İstanbul', 'ΑΒΓ αβγ', 'Привет', 'こんにちは', '你好', '안녕하세요', 'مرحبا', 'שלום', '😀', '👨‍👩‍👧‍👦', '🏳️‍🌈', 'e\u0301 (e + combining accent)', '\u202eRTL override', 'Z̸͈͎a̷l̷g̴o̴', '\ufeffBOM', '\u0000 NUL'],
  Numbers: ['0', '-0', '-1', '1.5', '1,5', '1e309', 'NaN', 'Infinity', '-Infinity', '2147483647', '2147483648', '-2147483649', '9007199254740993', '0.1+0.2', '٣ (Arabic-Indic 3)', '１２３ (full-width)', '0x1F', '1_000'],
  Dates: ['2024-02-29', '2023-02-29', '2038-01-19T03:14:08Z', '1970-01-01T00:00:00Z', '0000-00-00', '9999-12-31', '2024-13-01', '31/04/2024', '12/31/24', '2024-03-10T02:30:00 (DST gap)'],
  Injection: ["' OR '1'='1", "'; DROP TABLE users;--", '" OR ""="', '1; WAITFOR DELAY \'0:0:5\'--', '<script>alert(1)</script>', '"><img src=x onerror=alert(1)>', 'javascript:alert(1)', '{{7*7}}', '${7*7}', '<%= 7*7 %>', '../../../etc/passwd', '..\\..\\windows\\win.ini', '; ls -la', '$(whoami)', '`id`', '%00', '%0d%0aSet-Cookie: x=1', '*)(uid=*))(|(uid=*', '<!DOCTYPE x [<!ENTITY a SYSTEM "file:///etc/passwd">]>'],
  Emails: ['plain@example.com', 'a+tag@example.com', 'a.b@sub.example.co.uk', 'user@localhost', 'üser@example.com', 'a@b', '@example.com', 'a@', 'a b@example.com', 'a@@example.com', '"quoted space"@example.com', 'a'.repeat(65) + '@example.com'],
  URLs: ['https://example.com', 'http://localhost:3000/path?x=1#y', 'ftp://example.com', '//example.com', 'example.com', 'https://exa mple.com', 'https://例え.jp', 'https://[::1]:8080/', 'data:text/html,<b>x</b>', 'file:///etc/passwd'],
};
const EDGE_LONG = { 'Long: 255 chars': 255, 'Long: 256 chars': 256, 'Long: 1,000 chars': 1000, 'Long: 65,536 chars': 65536 };
tool({
  id: 'edge', group: 'Testing', icon: 'shield', name: 'Edge-case strings', desc: 'Awkward inputs to try on forms and APIs: unicode, injection, numbers, dates.',
  render(el) {
    const cell = (label, v) => `<div class="row"><code>${esc(label)}</code>${copyBtn(v, 'Copy')}</div>`;
    const vis = s => s === '' ? '(empty string)' : s.replace(/\u0000/g, '␀').replace(/[\u200b\ufeff\u202e]/g, c => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`).replace(/\t/g, '\\t').replace(/\n/g, '\\n').replace(/^ +| +$/g, m => '·'.repeat(m.length));
    el.innerHTML = `${note('Use these on your own applications and test environments. Spaces at the edges are shown as dots.')}
      <div class="card stack"><h3>Long strings</h3><div class="toggles">${Object.entries(EDGE_LONG).map(([l, n]) => `<button class="btn" data-long="${n}">${esc(l)}</button>`).join('')}</div></div>
      ${Object.entries(EDGE).map(([g, vs]) => `<section class="card"><div class="card-head"><h3>${esc(g)}</h3>${copyBtn(JSON.stringify(vs), 'Copy ' + g + ' as a JSON array')}</div><div class="rows">${vs.map(v => cell(vis(v), v)).join('')}</div></section>`).join('')}`;
    el.addEventListener('click', e => { const b = e.target.closest('[data-long]'); if (b) copy('x'.repeat(+b.dataset.long)); });
  }
});

// ---------- HTTP client ----------
tool({
  id: 'http', group: 'Testing', icon: 'send', name: 'HTTP request builder', desc: 'Send a request from your browser and inspect the response.',
  render(el) {
    el.innerHTML = `${note('Requests go straight from your browser, so the target API must allow cross-origin requests (CORS). Private networks and localhost work if the server sends the right headers.')}
      <div class="card stack"><div class="inline"><select id="m" style="max-width:8.5rem" aria-label="Method">${['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].map(optHtml).join('')}</select><input id="u" value="https://jsonplaceholder.typicode.com/todos/1" aria-label="URL" autocomplete="off" spellcheck="false"><button class="btn primary" id="go">${icon('send')} Send</button></div>
        <div class="opts"><div class="field"><label class="lbl" for="h">Headers (one per line, Name: value)</label><textarea id="h" data-private rows="4" style="min-height:6rem" placeholder="Authorization: Bearer …"></textarea></div>
        <div class="field"><label class="lbl" for="b">Body</label><textarea id="b" rows="4" style="min-height:6rem" placeholder='{"title": "hi"}'></textarea></div></div>
        <div class="status" role="status" hidden></div></div>
      <div class="stack" id="res" style="margin-top:1rem"></div>`;
    const st = $('.status', el), go = $('#go', el), res = $('#res', el);
    const build = () => {
      const m = $('#m', el).value, headers = Object.fromEntries($('#h', el).value.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const k = l.indexOf(':'); if (k < 1) throw new Error(`Bad header line: "${l}"`); return [l.slice(0, k).trim(), l.slice(k + 1).trim()]; }));
      const body = $('#b', el).value; return { m, headers, body: body && !['GET', 'HEAD'].includes(m) ? body : undefined, url: $('#u', el).value.trim() };
    };
    go.onclick = () => busy(go, st, 'Sending…', async () => {
      const r = build(), ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 30000), t0 = performance.now();
      let resp;
      try { resp = await fetch(r.url, { method: r.m, headers: r.headers, body: r.body, signal: ctl.signal }); }
      catch (e) { throw new Error(e.name === 'AbortError' ? 'Timed out after 30 s' : `Request failed: ${e.message}. This is usually CORS, a mixed http/https block, or the server being offline.`); }
      finally { clearTimeout(timer); }
      const text = await resp.text(), ms = Math.round(performance.now() - t0); let shown = text;
      try { shown = JSON.stringify(parseJson(text), null, 2); } catch { }
      // the browser labels a text body as text/plain, curl would label it as form data
      if (r.body && !Object.keys(r.headers).some(k => k.toLowerCase() === 'content-type')) r.headers['Content-Type'] = 'text/plain;charset=UTF-8';
      const curl = `curl ${r.m === 'HEAD' ? '-I' : '-X ' + r.m} ${shq(r.url)}${Object.entries(r.headers).map(([k, v]) => ` -H ${shq(k + ': ' + v)}`).join('')}${r.body ? ` --data-raw ${shq(r.body)}` : ''}`;
      res.innerHTML = `<p class="status ${resp.ok ? 'ok' : 'err'}"><b>${resp.status} ${esc(resp.statusText)}</b> · ${ms} ms · ${fmtSize(new Blob([text]).size)}</p>
        <section class="card"><div class="card-head"><h3>Body</h3>${copyBtn(shown, 'Copy body')}</div><pre class="out-box" style="margin:0;max-height:420px">${esc(shown) || '<span class="muted">(empty)</span>'}</pre></section>
        <section class="card"><div class="card-head"><h3>Headers</h3></div><div class="rows">${[...resp.headers].map(([k, v]) => `<div class="row"><span class="lbl" style="width:11rem">${esc(k)}</span><code>${esc(v)}</code></div>`).join('') || '<span class="muted">No headers are visible to the browser (CORS only exposes some).</span>'}</div></section>
        <section class="card"><div class="card-head"><h3>Same request as curl</h3>${copyBtn(curl, 'Copy curl')}</div><pre class="out-box" style="margin:0">${esc(curl)}</pre></section>`;
      setStatus(st, '');
    });
  }
});

// ---------- bug report ----------
tool({
  id: 'bug', noShare: true, group: 'Testing', icon: 'bug', name: 'Bug report template', desc: 'Write a clear bug report as Markdown, Jira markup or plain text.',
  render(el) {
    const F = [['title', 'Title', 'input', 'Short, specific: what breaks, where'], ['sev', 'Severity', 'select', ['Critical', 'Major', 'Minor', 'Trivial']], ['pri', 'Priority', 'select', ['High', 'Medium', 'Low']],
      ['env', 'Environment', 'area', 'OS, browser + version, app version, device'], ['pre', 'Preconditions', 'area', 'Account, data, settings needed before step 1'], ['steps', 'Steps to reproduce (one per line)', 'area', 'Open the login page\nEnter a valid email\nClick "Sign in"'],
      ['exp', 'Expected result', 'area', ''], ['act', 'Actual result', 'area', ''], ['extra', 'Notes, logs, links to screenshots', 'area', ''], ['rate', 'Reproducibility', 'select', ['Always', 'Often', 'Sometimes', 'Once']]];
    el.innerHTML = `<div class="split"><div class="card stack"><div class="toolbar" style="margin:0"><button class="btn" id="env">${icon('wand')} Detect my environment</button><button class="btn" id="clr">Clear</button></div>
      ${F.map(([k, l, t, p]) => `<div class="field"><label class="lbl" for="b-${k}">${l}</label>${t === 'select' ? `<select id="b-${k}">${p.map(optHtml).join('')}</select>` : t === 'input' ? `<input id="b-${k}" placeholder="${esc(p)}" autocomplete="off">` : `<textarea id="b-${k}" rows="3" style="min-height:5rem" placeholder="${esc(p)}"></textarea>`}</div>`).join('')}</div>
      <section class="pane card" style="align-self:start"><header><span class="lbl">Report</span>${seg('fmt', 'Format', [['md', 'Markdown'], ['jira', 'Jira'], ['txt', 'Plain']])}<button class="icon-btn" id="cp" aria-label="Copy report" title="Copy">${icon('copy')}</button></header><textarea class="out" readonly aria-label="Report" style="min-height:560px"></textarea></section></div>`;
    const v = k => $('#b-' + k, el).value.trim(), out = $('.out', el);
    const render = () => {
      const steps = v('steps').split('\n').map(s => s.trim()).filter(Boolean), fmt = $('[name=fmt]:checked', el).value;
      const sec = (h, body) => body ? (fmt === 'md' ? `## ${h}\n${body}\n\n` : fmt === 'jira' ? `h2. ${h}\n${body}\n\n` : `${h.toUpperCase()}\n${body}\n\n`) : '';
      const list = steps.map((s, i) => fmt === 'jira' ? `# ${s}` : `${i + 1}. ${s}`).join('\n');
      out.value = (fmt === 'md' ? `# ${v('title') || 'Bug title'}\n\n` : fmt === 'jira' ? `h1. ${v('title') || 'Bug title'}\n\n` : `${v('title') || 'Bug title'}\n\n`)
        + sec('Summary', `Severity: ${v('sev')} | Priority: ${v('pri')} | Reproducibility: ${v('rate')}`) + sec('Environment', v('env')) + sec('Preconditions', v('pre')) + sec('Steps to reproduce', list)
        + sec('Expected result', v('exp')) + sec('Actual result', v('act')) + sec('Notes', v('extra'));
      out.value = out.value.trimEnd() + '\n';
      store.keep('bug-draft', Object.fromEntries(F.map(([k]) => [k, v(k)])));
    };
    const d = store.get('bug-draft', {}); F.forEach(([k]) => { if (d[k]) $('#b-' + k, el).value = d[k]; });
    el.addEventListener('input', render); el.addEventListener('change', render);
    $('#env', el).onclick = () => {
      const u = navigator.userAgentData, ua = navigator.userAgent;
      $('#b-env', el).value = `${u?.platform || navigator.platform} · ${(u?.brands || []).filter(b => !/Not.?A/i.test(b.brand)).map(b => `${b.brand} ${b.version}`).join(', ') || ua}\nViewport ${innerWidth}×${innerHeight} @${devicePixelRatio}x · ${navigator.language} · ${Intl.DateTimeFormat().resolvedOptions().timeZone}`; render();
    };
    $('#clr', el).onclick = () => { $$('textarea,input', el).forEach(x => { if (!x.readOnly && x.type !== 'radio') x.value = ''; }); render(); };
    $('#cp', el).onclick = () => copy(out.value); render();
  }
});

// ---------- viewport preview ----------
const DEVICES = [['iPhone SE', 375, 667], ['iPhone 15', 393, 852], ['Pixel 8', 412, 915], ['Galaxy S23', 360, 780], ['iPad mini', 768, 1024], ['iPad Pro 11"', 834, 1194], ['Laptop', 1366, 768], ['Desktop HD', 1920, 1080]];
tool({
  id: 'viewport', group: 'Testing', icon: 'monitor', name: 'Viewport preview', desc: 'See a page at phone, tablet and desktop sizes.',
  render(el) {
    el.innerHTML = `${note('Many sites refuse to be shown inside other pages. If the frame stays blank, use <b>Open in sized window</b>, which always works.')}
      <div class="card stack"><div class="inline"><input id="u" placeholder="https://example.com or http://localhost:3000" aria-label="URL" autocomplete="off" spellcheck="false"><button class="btn primary" id="go">Load</button></div>
        <div class="toggles">${DEVICES.map(([n, w, h], i) => `<button class="btn" data-d="${i}">${esc(n)} <span class="muted">${w}×${h}</span></button>`).join('')}</div>
        <div class="toolbar" style="margin:0"><div class="field"><label class="lbl" for="w">Width</label><input id="w" type="number" min="200" max="4000" value="393" style="width:7rem"></div><div class="field"><label class="lbl" for="h">Height</label><input id="h" type="number" min="200" max="4000" value="852" style="width:7rem"></div>
        <button class="btn" id="rot">${icon('refresh')} Rotate</button><button class="btn" id="win">Open in sized window</button><span class="muted" id="info"></span></div></div>
      <div class="card" style="margin-top:1rem;overflow:hidden;background:var(--surface-2)" id="stage"><div id="box" style="transform-origin:top left"><iframe title="Page preview" sandbox="allow-scripts allow-same-origin allow-forms allow-popups" style="border:1px solid var(--border);background:#fff;display:block;width:100%;height:100%"></iframe></div></div>`;
    const u = $('#u', el), w = $('#w', el), h = $('#h', el), stage = $('#stage', el), box = $('#box', el), fr = $('iframe', el);
    const fit = () => {
      const W = Math.max(200, +w.value || 393), H = Math.max(200, +h.value || 852), avail = stage.clientWidth - 40, k = Math.min(1, avail / W);
      box.style.cssText = `transform-origin:top left;transform:scale(${k});width:${W}px;height:${H}px`; stage.style.height = H * k + 40 + 'px'; box.style.margin = '20px';
      $('#info', el).textContent = `${W}×${H}${k < 1 ? ` · shown at ${Math.round(k * 100)}%` : ''}`;
    };
    const load = () => { // true if the frame got a page. Only http(s): a javascript: URL would run with access to this site's data.
      let x = u.value.trim(); if (!x) return false;
      if (!/^[a-z]+:\/\//i.test(x)) x = (/^(localhost|127\.|\[)/.test(x) ? 'http://' : 'https://') + x;
      try { x = new URL(x); } catch { x = {}; }
      if (!/^https?:$/.test(x.protocol)) { toast('Enter an http or https address', 'err'); return false; }
      fr.src = x.href; return true;
    };
    el.addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (b) { [, w.value, h.value] = DEVICES[b.dataset.d]; fit(); } });
    $('#rot', el).onclick = () => { [w.value, h.value] = [h.value, w.value]; fit(); };
    $('#win', el).onclick = () => { if (load()) window.open(fr.src, '_blank', `popup,width=${w.value},height=${h.value}`); };
    $('#go', el).onclick = load; u.onkeydown = e => { if (e.key === 'Enter') load(); }; w.oninput = h.oninput = fit;
    addEventListener('resize', fit); fit();
    return () => removeEventListener('resize', fit);
  }
});

// ---------- boundary values ----------
function boundaryCases(min, max, step = 1) {
  const r = x => +x.toFixed(10), mid = r(min + Math.floor((max - min) / 2 / step) * step);
  const raw = [[r(min - step), 'invalid', 'just below min'], [min, 'valid', 'min'], [r(min + step), 'valid', 'just above min'], [mid, 'valid', 'nominal'], [r(max - step), 'valid', 'just below max'], [max, 'valid', 'max'], [r(max + step), 'invalid', 'just above max']];
  const seen = new Set(); // min == max or a tiny range: drop rows that land on the wrong side, then duplicates
  return raw.filter(([v, e]) => (v >= min && v <= max) === (e === 'valid') && !seen.has(v) && seen.add(v));
}
tool({
  id: 'bva', group: 'Testing', icon: 'scale', name: 'Boundary values', desc: 'Boundary-value analysis and equivalence classes for a range.',
  render(el) {
    el.innerHTML = `<div class="card stack"><div class="opts"><div class="field"><span class="lbl">Input is a</span>${seg('k', 'Kind', [['int', 'Whole number'], ['dec', 'Decimal'], ['len', 'Text length']])}</div>
      <div class="field"><label class="lbl" for="mn">Minimum allowed</label><input id="mn" type="number" value="18" step="any"></div><div class="field"><label class="lbl" for="mx">Maximum allowed</label><input id="mx" type="number" value="65" step="any"></div>
      <div class="field"><label class="lbl" for="st">Step (decimals)</label><input id="st" type="number" value="0.01" step="any" min="0.0000001"></div></div></div><div class="stack" id="out" style="margin-top:1rem"></div>`;
    const out = $('#out', el);
    const run = () => {
      const k = $('[name=k]:checked', el).value, min = +$('#mn', el).value, max = +$('#mx', el).value, step = k === 'dec' ? +$('#st', el).value || 0.01 : 1;
      $('#st', el).disabled = k !== 'dec';
      if (!(min <= max)) { out.innerHTML = '<p class="status err">Minimum must not be greater than maximum</p>'; return; }
      if (k === 'len' && min < 0) { out.innerHTML = '<p class="status err">A length cannot be negative</p>'; return; }
      const show = (v, len = false) => len ? (v === 0 ? '(empty)' : v > 40 ? `${'a'.repeat(12)}… (${v} chars)` : 'a'.repeat(v)) : String(v);
      const cases = boundaryCases(min, max, step).filter(([v]) => k !== 'len' || v >= 0);
      const cls = [['Invalid: below the minimum', `< ${min}`, k === 'len' ? 'no (too short)' : 'no'], ['Valid: inside the range', `${min} … ${max}`, 'yes'], ['Invalid: above the maximum', `> ${max}`, 'no']];
      if (k !== 'len') cls.push(['Invalid: not a number', 'abc, empty, symbols', 'no']);
      const md = '| Input | Expected | Why |\n|---|---|---|\n' + cases.map(([v, e, w]) => `| ${k === 'len' ? `length ${v}` : v} | ${e} | ${w} |`).join('\n');
      out.innerHTML = `<section class="card"><div class="card-head"><h3>Boundary values</h3>${copyBtn(md, 'Copy as Markdown table')}</div><div class="rows">${cases.map(([v, e, w]) => `<div class="row"><code style="flex:0 0 14rem">${esc(k === 'len' ? `length ${v}: ${show(v, true)}` : String(v))}</code><span class="status ${e === 'valid' ? 'ok' : 'err'}" style="padding:.15rem .6rem">${e}</span><span class="muted" style="flex:1">${w}</span>${k === 'len' ? copyBtn('a'.repeat(v), 'Copy this string') : ''}</div>`).join('')}</div></section>
        <section class="card"><div class="card-head"><h3>Equivalence classes</h3></div><div class="rows">${cls.map(([n, r, a]) => `<div class="row"><strong style="flex:0 0 15rem">${esc(n)}</strong><code>${esc(r)}</code><span class="muted">accepted: ${a}</span></div>`).join('')}</div></section>`;
    };
    el.addEventListener('input', run); el.addEventListener('change', run); run();
  }
});

// ---------- size compare ----------
async function gzipSize(u8) {
  const s = new Blob([u8]).stream().pipeThrough(new CompressionStream('gzip'));
  return (await new Response(s).arrayBuffer()).byteLength;
}
tool({
  id: 'size', group: 'Testing', icon: 'shrink', name: 'Size compare', desc: 'Raw and gzip size of original vs minified code or any file.',
  render(el) {
    el.innerHTML = `<div class="split"><section class="pane card"><header><span class="lbl">Original</span><button class="icon-btn" data-f="0" aria-label="Load a file" title="Load a file">${icon('file')}</button></header><textarea spellcheck="false" aria-label="Original" placeholder="Paste or load a file…"></textarea></section>
      <section class="pane card"><header><span class="lbl">Minified / changed</span><button class="icon-btn" data-f="1" aria-label="Load a file" title="Load a file">${icon('file')}</button></header><textarea spellcheck="false" aria-label="Minified" placeholder="Paste or load a file…"></textarea></section></div>
      <input type="file" hidden><div class="rows" id="out" style="margin-top:1rem"></div>`;
    const [a, b] = $$('textarea', el), out = $('#out', el), file = $('input[type=file]', el); let target; const loaded = []; // bytes of a loaded file: the textarea would change line endings and binary data
    const bytes = t => new TextEncoder().encode(t);
    const run = debounce(async () => {
      if (!window.CompressionStream) { out.innerHTML = '<p class="status err">This browser has no CompressionStream, so gzip size is unavailable</p>'; return; }
      const [x, y] = [loaded[0] ?? bytes(a.value), loaded[1] ?? bytes(b.value)], [gx, gy] = await Promise.all([gzipSize(x), gzipSize(y)]);
      const pct = (o, n) => o ? `${(100 * (n - o) / o).toFixed(1)}%` : '–';
      out.innerHTML = [['Raw', x.length, y.length], ['Gzip', gx, gy]].map(([l, p, q]) => `<div class="row"><span class="lbl" style="width:5rem">${l}</span><code>${fmtSize(p)} → ${fmtSize(q)}</code><strong class="${q <= p ? '' : 'muted'}">${p && q ? pct(p, q) : ''}</strong></div>`).join('')
        + (x.length ? `<div class="row"><span class="lbl" style="width:5rem">Bytes</span><code>${x.length.toLocaleString()} → ${y.length.toLocaleString()} (${(gx / x.length * 100).toFixed(0)}% / ${y.length ? (gy / y.length * 100).toFixed(0) : 0}% of raw when gzipped)</code></div>` : '');
    }, 150);
    [a, b].forEach((x, i) => x.oninput = () => { loaded[i] = null; run(); });
    el.addEventListener('click', e => { const f = e.target.closest('[data-f]'); if (f) { target = +f.dataset.f; file.click(); } });
    file.onchange = async () => { if (file.files[0]) { const i = target, u8 = new Uint8Array(await file.files[0].arrayBuffer()); [a, b][i].value = new TextDecoder().decode(u8); loaded[i] = u8; run(); } file.value = ''; };
    run();
  }
});
