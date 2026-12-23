// Study tools: units, calculator, flashcards, Pomodoro, LaTeX, citations, word count, notes. All client-side.

// ---------- unit converter ----------
// Each unit: [name, factor to the category's base unit]. Temperature is handled separately.
const UNITS = {
  Length: [['mm', .001], ['cm', .01], ['m', 1], ['km', 1000], ['in', .0254], ['ft', .3048], ['yd', .9144], ['mi', 1609.344], ['nautical mi', 1852]],
  Mass: [['mg', 1e-6], ['g', .001], ['kg', 1], ['tonne', 1000], ['oz', .028349523125], ['lb', .45359237], ['stone', 6.35029318]],
  Area: [['mm²', 1e-6], ['cm²', 1e-4], ['m²', 1], ['ha', 1e4], ['km²', 1e6], ['in²', 6.4516e-4], ['ft²', .09290304], ['acre', 4046.8564224], ['mi²', 2589988.110336]],
  Volume: [['mL', .001], ['L', 1], ['m³', 1000], ['tsp (US)', .00492892159375], ['tbsp (US)', .01478676478125], ['fl oz (US)', .0295735295625], ['cup (US)', .2365882365], ['pint (US)', .473176473], ['quart (US)', .946352946], ['gallon (US)', 3.785411784]],
  Speed: [['m/s', 1], ['km/h', 1 / 3.6], ['mph', .44704], ['knot', 1852 / 3600], ['ft/s', .3048]],
  Time: [['ms', .001], ['second', 1], ['minute', 60], ['hour', 3600], ['day', 86400], ['week', 604800], ['year (365.25 d)', 31557600]],
  'Data size': [['bit', .125], ['byte', 1], ['KB (1000)', 1e3], ['MB (1000²)', 1e6], ['GB (1000³)', 1e9], ['TB (1000⁴)', 1e12], ['KiB (1024)', 1024], ['MiB (1024²)', 1048576], ['GiB (1024³)', 1073741824], ['TiB (1024⁴)', 1099511627776]],
  Pressure: [['Pa', 1], ['kPa', 1e3], ['bar', 1e5], ['atm', 101325], ['psi', 6894.757293168], ['mmHg', 133.322387415]],
  Energy: [['J', 1], ['kJ', 1e3], ['cal', 4.184], ['kcal', 4184], ['Wh', 3600], ['kWh', 3.6e6], ['BTU', 1055.05585262]],
  Power: [['W', 1], ['kW', 1e3], ['hp (mechanical)', 745.69987158227], ['hp (metric)', 735.49875]],
  Angle: [['degree', 1], ['radian', 180 / Math.PI], ['gradian', .9], ['turn', 360]],
  Temperature: ['°C', '°F', 'K'],
};
const TEMP = { '°C': { to: c => c, from: c => c }, '°F': { to: f => (f - 32) * 5 / 9, from: c => c * 9 / 5 + 32 }, K: { to: k => k - 273.15, from: c => c + 273.15 } };
function convertUnit(cat, v, from, to) {
  if (cat === 'Temperature') return TEMP[to].from(TEMP[from].to(v));
  const t = Object.fromEntries(UNITS[cat]);
  return v * t[from] / t[to];
}
const sig = (x, n = 10) => !Number.isFinite(x) ? String(x) : x === 0 ? '0' : Math.abs(x) >= 1e15 || Math.abs(x) < 1e-6 ? x.toExponential(n - 4) : String(+x.toPrecision(n));
tool({
  id: 'units', group: 'Study', icon: 'ruler', name: 'Unit converter', desc: 'Length, mass, volume, temperature, data size and more.',
  render(el) {
    el.innerHTML = `<div class="card stack"><div class="field"><label class="lbl" for="cat">Category</label><select id="cat">${Object.keys(UNITS).map(optHtml).join('')}</select></div>
      <div class="toolbar" style="margin:0"><div class="field"><label class="lbl" for="v">Value</label><input id="v" type="number" value="1" step="any"></div>
        <div class="field"><label class="lbl" for="f">From</label><select id="f"></select></div><button class="icon-btn" id="sw" aria-label="Swap units" title="Swap">${icon('swap')}</button><div class="field"><label class="lbl" for="t">To</label><select id="t"></select></div></div>
      <p class="status ok" id="res" style="font-size:1.15rem"></p></div><section class="card" style="margin-top:1rem"><h3>Everything at once</h3><div class="rows" id="all" style="margin-top:.8rem"></div></section>`;
    const cat = $('#cat', el), v = $('#v', el), f = $('#f', el), t = $('#t', el);
    const names = () => cat.value === 'Temperature' ? UNITS.Temperature : UNITS[cat.value].map(u => u[0]);
    const fill = () => { const o = names().map(optHtml).join(''); f.innerHTML = t.innerHTML = o; f.value = names()[cat.value === 'Temperature' ? 0 : Math.min(2, names().length - 1)]; t.value = names()[cat.value === 'Temperature' ? 1 : Math.min(3, names().length - 1)]; run(); };
    const run = () => {
      const x = v.valueAsNumber; if (Number.isNaN(x)) { $('#res', el).textContent = 'Enter a number'; $('#all', el).innerHTML = ''; return; }
      $('#res', el).textContent = `${sig(x)} ${f.value} = ${sig(convertUnit(cat.value, x, f.value, t.value))} ${t.value}`;
      $('#all', el).innerHTML = names().map(n => { const s = sig(convertUnit(cat.value, x, f.value, n)); return `<div class="row"><span class="lbl" style="width:9rem;text-transform:none">${esc(n)}</span><code>${esc(s)}</code>${copyBtn(s)}</div>`; }).join('');
    };
    cat.onchange = fill; [v, f, t].forEach(x => x.oninput = run); f.onchange = t.onchange = run;
    $('#sw', el).onclick = () => { [f.value, t.value] = [t.value, f.value]; run(); };
    fill();
  }
});

// ---------- calculator ----------
function evaluate(src, { deg = false, ans = 0 } = {}) {
  const toks = src.replace(/×/g, '*').replace(/÷/g, '/').replace(/π/g, 'pi').match(/\d+\.?\d*(?:e[+-]?\d+)?|\.\d+|[a-z_]\w*|[-+*/^%!(),]|\S/gi) || [];
  let p = 0;
  const peek = () => toks[p], eat = x => toks[p] === x ? (p++, true) : false;
  const need = x => { if (!eat(x)) throw new Error(`Expected "${x}"${peek() ? ` before "${peek()}"` : ' at the end'}`); };
  const toRad = x => deg ? x % 360 * Math.PI / 180 : x, fromRad = x => deg ? x * 180 / Math.PI : x;
  const fact = n => { if (!Number.isInteger(n) || n < 0 || n > 170) throw new Error('Factorial needs a whole number from 0 to 170'); let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; };
  const snap = (r, x) => Math.abs(r) < 1e-15 * Math.max(1, Math.abs(x)) && Math.abs(x) > 1e-9 ? 0 : r; // cos(90°) is 6e-17 in floating point
  const sin = x => snap(Math.sin(x), x), cos = x => snap(Math.cos(x), x);
  const tan = x => { const c = cos(x); if (!c) throw new Error('tan is undefined at this angle'); return sin(x) / c; };
  const FN = { sin: x => sin(toRad(x)), cos: x => cos(toRad(x)), tan: x => tan(toRad(x)), asin: x => fromRad(Math.asin(x)), acos: x => fromRad(Math.acos(x)), atan: x => fromRad(Math.atan(x)),
    sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, ln: Math.log, log: Math.log10, log2: Math.log2, sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, exp: Math.exp, floor: Math.floor, ceil: Math.ceil, round: Math.round, fact,
    min: Math.min, max: Math.max, pow: Math.pow, mod: (a, b) => a % b };
  const CONST = { pi: Math.PI, e: Math.E, ans, tau: 2 * Math.PI };
  function expr() { let v = term(); for (;;) { if (eat('+')) v += term(); else if (eat('-')) v -= term(); else return v; } }
  function term() { let v = unary(); for (;;) { if (eat('*')) v *= unary(); else if (eat('/')) v /= unary(); else if (eat('%')) v %= unary(); else return v; } }
  function unary() { if (eat('-')) return -unary(); if (eat('+')) return unary(); return power(); }
  function power() { const b = postfix(); return eat('^') ? Math.pow(b, unary()) : b; } // right-associative; -2^2 = -4
  function postfix() { let v = primary(); while (eat('!')) v = fact(v); return v; }
  function primary() {
    const t = toks[p++];
    if (t === undefined) throw new Error('The expression ended unexpectedly');
    if (/^[\d.]/.test(t)) return +t;
    if (t === '(') { const v = expr(); need(')'); return v; }
    const k = t.toLowerCase();
    if (k in FN && peek() === '(') { p++; const a = []; if (!eat(')')) { do a.push(expr()); while (eat(',')); need(')'); } return FN[k](...a); }
    if (k in CONST) return CONST[k];
    throw new Error(`Unknown "${t}"`);
  }
  if (!toks.length) throw new Error('Type an expression');
  const r = expr();
  if (p < toks.length) throw new Error(`Unexpected "${toks[p]}"`);
  return r;
}
const parseMatrix = s => {
  const m = s.trim().split('\n').filter(l => l.trim()).map(l => l.trim().split(/[\s,;]+/).map(Number));
  if (!m.length || m.some(r => r.length !== m[0].length || r.some(Number.isNaN))) throw new Error('Enter numbers in equal-length rows');
  return m;
};
const mAdd = (a, b, s = 1) => { if (a.length !== b.length || a[0].length !== b[0].length) throw new Error('Matrices must have the same size'); return a.map((r, i) => r.map((x, j) => x + s * b[i][j])); };
const mMul = (a, b) => { if (a[0].length !== b.length) throw new Error(`A has ${a[0].length} columns but B has ${b.length} rows`); return a.map(r => b[0].map((_, j) => r.reduce((s, x, k) => s + x * b[k][j], 0))); };
const mT = a => a[0].map((_, j) => a.map(r => r[j]));
function mDet(a) {
  if (a.length !== a[0].length) throw new Error('Needs a square matrix');
  const m = a.map(r => [...r]), n = m.length; let d = 1;
  for (let i = 0; i < n; i++) {
    let piv = i; for (let r = i + 1; r < n; r++) if (Math.abs(m[r][i]) > Math.abs(m[piv][i])) piv = r;
    if (Math.abs(m[piv][i]) < 1e-12) return 0;
    if (piv !== i) { [m[piv], m[i]] = [m[i], m[piv]]; d = -d; }
    d *= m[i][i];
    for (let r = i + 1; r < n; r++) { const f = m[r][i] / m[i][i]; for (let c = i; c < n; c++) m[r][c] -= f * m[i][c]; }
  }
  return d;
}
function mInv(a) {
  const n = a.length; if (n !== a[0].length) throw new Error('Needs a square matrix');
  const m = a.map((r, i) => [...r, ...Array.from({ length: n }, (_, j) => +(i === j))]);
  for (let i = 0; i < n; i++) {
    let piv = i; for (let r = i + 1; r < n; r++) if (Math.abs(m[r][i]) > Math.abs(m[piv][i])) piv = r;
    if (Math.abs(m[piv][i]) < 1e-12) throw new Error('This matrix has no inverse (determinant is 0)');
    [m[piv], m[i]] = [m[i], m[piv]];
    const d = m[i][i]; m[i] = m[i].map(x => x / d);
    for (let r = 0; r < n; r++) if (r !== i) { const f = m[r][i]; m[r] = m[r].map((x, c) => x - f * m[i][c]); }
  }
  return m.map(r => r.slice(n));
}
const mHtml = m => `<table class="mat">${m.map(r => `<tr>${r.map(x => `<td>${esc(sig(Math.abs(x) < 1e-12 ? 0 : x, 8))}</td>`).join('')}</tr>`).join('')}</table>`;
tool({
  id: 'calc', group: 'Study', icon: 'calc', name: 'Scientific & matrix calculator', desc: 'Expressions with functions, plus matrix math.',
  render(el) {
    el.innerHTML = `<div class="card stack"><div class="toolbar" style="margin:0"><div class="field" style="flex:1;min-width:14rem"><label class="lbl" for="x">Expression</label><input id="x" placeholder="sin(30) + 2^10 / 4! − sqrt(2)" autocomplete="off" spellcheck="false"></div>
        <div class="field"><span class="lbl">Angles</span>${seg('ang', 'Angle unit', [['deg', 'Degrees'], ['rad', 'Radians']])}</div><button class="btn primary" id="eq">=</button></div>
        <p class="muted" style="margin:0">Functions: sin cos tan asin acos atan sinh cosh tanh ln log log2 sqrt cbrt abs exp floor ceil round fact min max pow mod · constants pi e tau ans · operators + − * / % ^ !</p>
        <div class="status ok" id="res" hidden></div><div class="rows" id="hist"></div></div>
      <div class="card stack" style="margin-top:1rem"><h3>Matrices</h3><div class="split"><div class="field"><label class="lbl" for="a">Matrix A (one row per line)</label><textarea id="a" rows="4" style="min-height:7rem">1 2\n3 4</textarea></div>
        <div class="field"><label class="lbl" for="b">Matrix B</label><textarea id="b" rows="4" style="min-height:7rem">5 6\n7 8</textarea></div></div>
        <div class="toggles">${['A + B', 'A − B', 'A × B', 'Aᵀ', 'det A', 'A⁻¹'].map((l, i) => `<button class="btn" data-op="${i}">${l}</button>`).join('')}</div><div class="status" id="mst" hidden></div><div id="mout"></div></div>`;
    const x = $('#x', el), res = $('#res', el), hist = $('#hist', el); let ans = 0;
    const run = () => {
      try {
        const v = evaluate(x.value, { deg: $('[name=ang]:checked', el).value === 'deg', ans }), s = sig(+v.toPrecision(14), 12); ans = v;
        res.hidden = false; res.className = 'status ok'; res.innerHTML = `<span>${esc(s)}</span>`;
        hist.insertAdjacentHTML('afterbegin', `<div class="row"><code>${esc(x.value)} = ${esc(s)}</code>${copyBtn(s)}</div>`); if (hist.children.length > 8) hist.lastElementChild.remove();
      } catch (e) { res.hidden = false; res.className = 'status err'; res.innerHTML = `<span>${esc(e.message)}</span>`; }
    };
    x.onkeydown = e => { if (e.key === 'Enter') run(); }; $('#eq', el).onclick = run;
    const ops = [(a, b) => mAdd(a, b), (a, b) => mAdd(a, b, -1), mMul, a => mT(a), a => 'det = ' + sig(mDet(a), 10), a => mInv(a)];
    $$('[data-op]', el).forEach(b => b.onclick = () => {
      const st = $('#mst', el), out = $('#mout', el);
      try { const i = +b.dataset.op, r = ops[i](parseMatrix($('#a', el).value), i < 4 && i !== 3 ? parseMatrix($('#b', el).value) : undefined); st.hidden = true; out.innerHTML = typeof r === 'string' ? `<p class="status ok">${esc(r)}</p>` : mHtml(r); }
      catch (e) { out.innerHTML = ''; setStatus(st, e.message, 'err'); }
    });
  }
});

// ---------- flashcards (SM-2 spaced repetition) ----------
const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 864e5);
// SuperMemo-2. q: 1 again, 3 hard, 4 good, 5 easy. Returns the updated card.
function sm2(card, q, day) {
  let { ef = 2.5, iv = 0, rep = 0 } = card;
  if (q < 3) { rep = 0; iv = 0; }
  else { iv = rep === 0 ? 1 : rep === 1 ? 6 : Math.round(iv * ef); rep++; ef = Math.max(1.3, ef + .1 - (5 - q) * (.08 + (5 - q) * .02)); }
  return { ...card, ef, iv, rep, due: day + iv };
}
tool({
  id: 'flashcards', noShare: true, group: 'Study', icon: 'cards', name: 'Flashcards', desc: 'Spaced-repetition decks, saved in your browser.',
  render(el) {
    let decks = store.get('decks', { 'My first deck': [] }), cur = store.get('deck-cur', Object.keys(decks)[0]), queue = [], flipped = false;
    if (!decks[cur]) cur = Object.keys(decks)[0];
    const save = () => { store.set('deck-cur', cur); return store.keep('decks', decks); };
    const due = () => decks[cur].filter(c => (c.due ?? 0) <= today());
    el.innerHTML = `<div class="card stack"><div class="toolbar" style="margin:0"><div class="field"><label class="lbl" for="dk">Deck</label><select id="dk"></select></div>
        <button class="btn" id="nd">New deck</button><button class="btn" id="dd">Delete deck</button><button class="btn" id="ex">${icon('download')} Export all</button><button class="btn" id="im">${icon('upload')} Import</button><input type="file" accept=".json" hidden></div>
        <p class="muted" id="stats" style="margin:0"></p></div>
      <div class="card stack" id="study" style="margin-top:1rem;text-align:center;min-height:260px;place-content:center"></div>
      <details class="card" style="margin-top:1rem"><summary><strong>Add &amp; manage cards</strong></summary><div class="stack" style="margin-top:1rem">
        <div class="split"><div class="field"><label class="lbl" for="fr">Front</label><textarea id="fr" rows="3" style="min-height:5rem"></textarea></div><div class="field"><label class="lbl" for="bk">Back</label><textarea id="bk" rows="3" style="min-height:5rem"></textarea></div></div>
        <div><button class="btn primary" id="add">Add card</button></div>
        <div class="field"><label class="lbl" for="bulk">Or paste many: one card per line, front and back separated by a tab or semicolon</label><textarea id="bulk" rows="4" style="min-height:6rem" placeholder="capital of France; Paris"></textarea></div><div><button class="btn" id="bulkgo">Import lines</button></div>
        <div class="rows" id="list"></div></div></details>`;
    const dk = $('#dk', el), study = $('#study', el);
    const draw = () => {
      dk.innerHTML = Object.keys(decks).map(optHtml).join(''); dk.value = cur;
      const all = decks[cur], d = due();
      $('#stats', el).textContent = `${all.length} cards · ${d.length} due today · ${all.filter(c => c.rep === undefined).length} new`;
      $('#list', el).innerHTML = all.map((c, i) => `<div class="row"><code style="flex:1">${esc(c.f)} → ${esc(c.b)}</code><button class="icon-btn" data-del="${i}" aria-label="Delete card">${icon('x')}</button></div>`).join('');
      if (!queue.length) queue = d.map(c => c.id);
      next();
    };
    const next = () => {
      flipped = false;
      const c = decks[cur].find(x => x.id === queue[0]);
      if (!c) { queue = []; study.innerHTML = decks[cur].length ? `<h3>All done for today 🎉</h3><p class="muted">Come back tomorrow, or add more cards below.</p>` : '<h3>This deck is empty</h3><p class="muted">Add cards below to start.</p>'; return; }
      study.innerHTML = `<span class="lbl">${queue.length} left</span><div style="font-size:1.5rem;font-weight:600;white-space:pre-wrap;overflow-wrap:anywhere">${esc(c.f)}</div><div id="ans" hidden style="font-size:1.25rem;color:var(--accent-text);white-space:pre-wrap;overflow-wrap:anywhere;border-top:1px solid var(--border);padding-top:1rem">${esc(c.b)}</div>
        <div><button class="btn primary" id="show">Show answer</button></div><div class="toggles" id="grade" hidden style="justify-content:center">${[['Again', 1], ['Hard', 3], ['Good', 4], ['Easy', 5]].map(([l, q]) => `<button class="btn" data-q="${q}">${l}</button>`).join('')}</div>`;
      $('#show', study).focus();
    };
    el.addEventListener('click', e => {
      if (e.target.closest('#show')) { $('#ans', study).hidden = false; $('#grade', study).hidden = false; $('#show', study).hidden = true; flipped = true; return; }
      const g = e.target.closest('[data-q]');
      if (g) {
        const id = queue.shift(), i = decks[cur].findIndex(c => c.id === id), q = +g.dataset.q;
        decks[cur][i] = sm2(decks[cur][i], q, today()); if (q < 3) queue.push(id); // "Again" comes back this session
        save(); $('#stats', el).textContent = `${decks[cur].length} cards · ${due().length} due today`; next(); return;
      }
      const del = e.target.closest('[data-del]');
      if (del) { decks[cur].splice(+del.dataset.del, 1); queue = []; save(); draw(); }
    });
    const addCard = (f, b) => decks[cur].push({ id: crypto.randomUUID(), f, b });
    $('#add', el).onclick = () => { const f = $('#fr', el).value.trim(), b = $('#bk', el).value.trim(); if (!f || !b) { toast('Fill in both sides', 'err'); return; } addCard(f, b); $('#fr', el).value = $('#bk', el).value = ''; queue = []; save(); draw(); };
    $('#bulkgo', el).onclick = () => {
      let n = 0; for (const l of $('#bulk', el).value.split('\n')) { const [f, ...r] = l.split(/\t|;/); if (f.trim() && r.join(';').trim()) { addCard(f.trim(), r.join(';').trim()); n++; } }
      toast(`Added ${n} cards`); $('#bulk', el).value = ''; queue = []; save(); draw();
    };
    dk.onchange = () => { cur = dk.value; queue = []; save(); draw(); };
    $('#nd', el).onclick = () => { const n = prompt('Deck name?')?.trim(); if (n && !decks[n]) { decks[n] = []; cur = n; queue = []; save(); draw(); } };
    $('#dd', el).onclick = () => { if (confirm(`Delete deck "${cur}" and its ${decks[cur].length} cards?`)) { delete decks[cur]; if (!Object.keys(decks).length) decks['My first deck'] = []; cur = Object.keys(decks)[0]; queue = []; save(); draw(); } };
    $('#ex', el).onclick = () => saveBlob(new Blob([JSON.stringify(decks, null, 2)], { type: 'application/json' }), 'flashcards.json');
    const file = $('input[type=file]', el); $('#im', el).onclick = () => file.click();
    file.onchange = async () => {
      try { const j = JSON.parse(await file.files[0].text()); if (!j || typeof j !== 'object' || !Object.values(j).every(d => Array.isArray(d) && d.every(c => c && typeof c.f === 'string' && typeof c.b === 'string'))) throw 0;
        for (const [n, cards] of Object.entries(j)) { // merge: cards you already have keep their progress
          const deck = decks[n] ||= [], have = new Set(deck.map(c => c.id));
          deck.push(...cards.filter(c => !have.has(c.id)).map(c => ({ ...c, id: c.id || crypto.randomUUID() })));
        }
        queue = []; const saved = save(); draw(); if (saved) toast('Imported'); } catch { toast('Not a flashcards export', 'err'); }
      file.value = '';
    };
    // Another tab changed the decks: take its version, or the next save here would undo it.
    const sync = e => { if (e.key !== 'decks') return; decks = store.get('decks', decks); if (!decks[cur]) cur = Object.keys(decks)[0]; queue = queue.filter(id => decks[cur].some(c => c.id === id)); draw(); };
    addEventListener('storage', sync);
    draw();
    return () => removeEventListener('storage', sync);
  }
});

// ---------- Pomodoro ----------
// The timer lives outside render(), so it keeps running while another tool is open. `paint` is set only while the tool is on screen.
const POMO_MODES = { focus: 'Focus', short: 'Short break', long: 'Long break' };
const pomo = { mode: 'focus', endAt: 0, left: 0, iv: 0, paint: null };
const pomoCfg = () => store.get('pomo-cfg', { focus: 25, short: 5, long: 15 });
const pomoDone = () => { const d = store.get('pomo-done', {}); return d.day === today() ? d : { day: today(), n: 0 }; };
function pomoMode(mode) { clearInterval(pomo.iv); Object.assign(pomo, { mode, endAt: 0, left: pomoCfg()[mode] * 60000 }); pomo.paint?.(); }
function pomoTick() {
  if (Date.now() < pomo.endAt) { pomo.paint?.(); return; }
  try { const c = new AudioContext(), o = c.createOscillator(), g = c.createGain(); o.connect(g); g.connect(c.destination); o.frequency.value = 880; g.gain.setValueAtTime(.2, c.currentTime); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + 1.2); o.start(); o.stop(c.currentTime + 1.2); } catch { }
  toast(`${POMO_MODES[pomo.mode]} finished`);
  if (pomo.mode !== 'focus') { pomoMode('focus'); return; }
  const d = pomoDone(); d.n++; store.set('pomo-done', d); pomoMode(d.n % 4 === 0 ? 'long' : 'short');
}
tool({
  id: 'pomodoro', noShare: true, group: 'Study', icon: 'timer', name: 'Pomodoro timer', desc: 'Focus sessions with short and long breaks.',
  render(el) {
    const cfg = pomoCfg();
    el.innerHTML = `<div class="card stack" style="text-align:center"><div class="toggles" style="justify-content:center">${seg('mode', 'Mode', Object.entries(POMO_MODES))}</div>
        <div id="time" style="font:700 clamp(3.5rem,14vw,6.5rem) var(--mono);letter-spacing:-.04em" role="timer" aria-live="off"></div>
        <div class="toggles" style="justify-content:center"><button class="btn primary" id="go">Start</button><button class="btn" id="reset">Reset</button></div><p class="muted" id="count" style="margin:0"></p></div>
      <div class="card" style="margin-top:1rem"><h3>Lengths (minutes)</h3><div class="opts" style="margin-top:.8rem">${Object.entries(POMO_MODES).map(([k, l]) => `<div class="field"><label class="lbl" for="c-${k}">${l}</label><input id="c-${k}" type="number" min="1" max="180" value="${cfg[k]}"></div>`).join('')}</div>
        ${note('Keep this tab open. The timer keeps running while you use other tools here, and a sound plays when time is up.')}</div>`;
    const fmt = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
    pomo.paint = () => {
      const { mode, endAt, left } = pomo, time = fmt(endAt ? endAt - Date.now() : left), { n } = pomoDone();
      $('#time', el).textContent = time; $(`[name=mode][value=${mode}]`, el).checked = true;
      $('#go', el).textContent = endAt ? 'Pause' : left < pomoCfg()[mode] * 60000 ? 'Resume' : 'Start';
      document.title = endAt ? `${time} · ${POMO_MODES[mode]}` : 'Pomodoro timer · Handybara';
      $('#count', el).textContent = `${n} focus session${n === 1 ? '' : 's'} finished today`;
    };
    $('#go', el).onclick = () => {
      if (pomo.endAt) { clearInterval(pomo.iv); pomo.left = pomo.endAt - Date.now(); pomo.endAt = 0; }
      else { pomo.endAt = Date.now() + pomo.left; pomo.iv = setInterval(pomoTick, 250); }
      pomo.paint();
    };
    $('#reset', el).onclick = () => pomoMode(pomo.mode);
    el.addEventListener('change', e => {
      if (e.target.name === 'mode') pomoMode(e.target.value);
      else if (e.target.id?.startsWith('c-')) { cfg[e.target.id.slice(2)] = Math.max(1, Math.min(180, +e.target.value || 25)); store.set('pomo-cfg', cfg); if (!pomo.endAt) pomoMode(pomo.mode); }
    });
    if (!pomo.left) pomoMode('focus'); else pomo.paint();
    return () => { pomo.paint = null; };
  }
});

// ---------- LaTeX ----------
tool({
  id: 'latex', group: 'Study', icon: 'sigma', name: 'LaTeX equations', desc: 'Type math in LaTeX, see it rendered as you type.',
  render(el) {
    const EX = [['Quadratic', 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}'], ['Integral', '\\int_{0}^{\\infty} e^{-x^2}\\,dx = \\frac{\\sqrt{\\pi}}{2}'], ['Sum', '\\sum_{n=1}^{\\infty} \\frac{1}{n^2} = \\frac{\\pi^2}{6}'], ['Matrix', '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}^{-1} = \\frac{1}{ad-bc}\\begin{pmatrix} d & -b \\\\ -c & a \\end{pmatrix}'], ['Euler', 'e^{i\\pi} + 1 = 0']];
    el.innerHTML = `<div class="toolbar">${EX.map(([n, t], i) => `<button class="btn" data-ex="${i}">${n}</button>`).join('')}<label class="check"><input type="checkbox" id="disp" checked> Display style</label></div>
      <div class="split"><section class="pane card"><header><span class="lbl">LaTeX</span><button class="icon-btn" id="cp" aria-label="Copy LaTeX" title="Copy">${icon('copy')}</button></header><textarea id="src" spellcheck="false" aria-label="LaTeX source"></textarea></section>
      <section class="pane card"><header><span class="lbl">Result</span></header><div id="out" style="padding:1.5rem;overflow:auto;flex:1;font-size:1.3rem"></div></section></div><div class="status err" id="err" hidden></div>`;
    const src = $('#src', el), out = $('#out', el), err = $('#err', el);
    const run = async () => {
      try { await Promise.all([vendor('vendor/katex.min.js'), document.querySelector('link[href="vendor/katex.min.css"]') ? 0 : new Promise(ok => document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'vendor/katex.min.css', onload: ok, onerror: ok })))]);
        katex.render(src.value, out, { displayMode: $('#disp', el).checked, throwOnError: true }); err.hidden = true; } catch (e) { err.hidden = false; err.textContent = e.message.replace(/^KaTeX parse error: /, ''); }
    };
    src.oninput = run; $('#disp', el).onchange = run; $('#cp', el).onclick = () => copy(src.value);
    el.addEventListener('click', e => { const b = e.target.closest('[data-ex]'); if (b) { src.value = EX[b.dataset.ex][1]; run(); } });
    src.value = EX[0][1]; run();
  }
});

// ---------- citations ----------
const CITE_TYPES = [['web', 'Website'], ['book', 'Book'], ['article', 'Journal article']];
const MLA_MON = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
const MONTHS = 'January February March April May June July August September October November December'.split(' ');
const initials = first => first.split(/\s+/).filter(Boolean).map(n => n.split('-').map(x => x[0].toUpperCase() + '.').join('-')).join(' ');
function parseAuthors(text) {
  return text.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    if (l.includes(',')) { const [last, ...f] = l.split(','); return { last: last.trim(), first: f.join(',').trim() }; }
    const p = l.split(/\s+/); return p.length === 1 ? { last: p[0], first: '' } : { last: p.pop(), first: p.join(' ') };
  });
}
const E = s => esc(s);
const endDot = s => /[.?!]$/.test(s.replace(/<\/?i>/g, '')) ? s : s + '.';
const J = (...p) => p.filter(Boolean).join(' ');
function citeAuthors(style, au) {
  const full = a => J(a.first, a.last), inv = a => a.first ? `${a.last}, ${a.first}` : a.last, ini = a => a.first ? `${a.last}, ${initials(a.first)}` : a.last, fi = a => a.first ? `${initials(a.first)} ${a.last}` : a.last;
  const n = au.length; if (!n) return '';
  if (style === 'apa') return n === 1 ? ini(au[0]) : n <= 20 ? au.slice(0, -1).map(ini).join(', ') + ', & ' + ini(au.at(-1)) : au.slice(0, 19).map(ini).join(', ') + ', … ' + ini(au.at(-1));
  if (style === 'mla') return n === 1 ? inv(au[0]) : n === 2 ? `${inv(au[0])}, and ${full(au[1])}` : `${inv(au[0])}, et al.`;
  if (style === 'chicago') return n === 1 ? inv(au[0]) : n <= 10 ? [inv(au[0]), ...au.slice(1).map(full)].reduce((s, x, i, a) => i === 0 ? x : i === a.length - 1 ? `${s}${n > 2 ? ',' : ''} and ${x}` : `${s}, ${x}`) : `${inv(au[0])} et al.`;
  if (style === 'harvard') return n === 1 ? ini(au[0]) : n <= 3 ? au.slice(0, -1).map(ini).join(', ') + ' and ' + ini(au.at(-1)) : ini(au[0]) + ' et al.';
  return n === 1 ? fi(au[0]) : n === 2 ? `${fi(au[0])} and ${fi(au[1])}` : n <= 6 ? au.slice(0, -1).map(fi).join(', ') + ', and ' + fi(au.at(-1)) : fi(au[0]) + ' et al.'; // ieee
}
function formatCite(style, t, d) {
  const au = E(citeAuthors(style, parseAuthors(d.authors))), Y = E(d.year.trim()), T = E(d.title.trim()), C = E(d.container.trim()), P = E(d.publisher.trim()), city = E(d.city.trim());
  const doi = d.doi.trim().replace(/^(https?:\/\/)?(dx\.)?doi\.org\//i, ''), link = doi ? `https://doi.org/${E(doi)}` : E(d.url.trim());
  const v = E(d.volume.trim()), i = E(d.issue.trim()), pg = E(d.pages.trim().replace(/\s*-\s*/, '–')), mo = +d.month ? MONTHS[+d.month - 1] : '', day = E(d.day.trim());
  const acc = d.accessed ? new Date(d.accessed + 'T00:00:00') : null, accTxt = (f) => acc && !isNaN(acc) ? f(acc) : '';
  const it = x => x && `<i>${x}</i>`, q = t => /[.?!]$/.test(t) ? `“${t}”` : `“${t}.”`;
  // APA and Harvard put the title first when there is no author
  const apa = (date, title) => au ? J(endDot(au), `(${date || 'n.d.'}).`, title) : J(title, `(${date || 'n.d.'}).`);
  const harv = (title, bare) => au ? J(au, `(${Y || 'no date'})`, title) : J(bare, `(${Y || 'no date'})`);
  const mlaDate = [day, +d.month ? MLA_MON[+d.month - 1] : '', Y].filter(Boolean).join(' ');
  const out = {
    apa: { web: J(apa(Y && [Y, mo && J(mo, day)].filter(Boolean).join(', '), endDot(it(T))), C && endDot(C), link),
      book: J(apa(Y, endDot(it(T))), P && endDot(P), link),
      article: J(apa(Y, endDot(T)), `${it(C)}${C && (v || i) ? ',' : ''}`, `${v ? it(v) : ''}${i ? `(${i})` : ''}${pg ? ',' : ''}`, pg && endDot(pg), link) },
    mla: { web: J(au && endDot(au), q(T), `${it(C)}${mlaDate || link ? ',' : ''}`, mlaDate && `${mlaDate}${link ? ',' : '.'}`, link && endDot(link.replace(/^https?:\/\//, '')), accTxt(a => `Accessed ${a.getDate()} ${MLA_MON[a.getMonth()]} ${a.getFullYear()}.`)),
      book: J(au && endDot(au), endDot(it(T)), P && `${P},`, Y && endDot(Y)),
      article: J(au && endDot(au), q(T), `${it(C)},`, v && `vol. ${v},`, i && `no. ${i},`, Y && `${Y},`, pg && `pp. ${pg}.`, link && endDot(link)) },
    chicago: { web: J(au && endDot(au), Y && endDot(Y), q(T), C && endDot(C), mo && endDot(`${mo} ${day ? day + ', ' : ''}${Y}`), link && endDot(link)),
      book: J(au && endDot(au), Y && endDot(Y), endDot(it(T)), city && P ? `${city}: ${P}.` : P && endDot(P)),
      article: J(au && endDot(au), Y && endDot(Y), q(T), it(C), `${v}${i ? ` (${i})` : ''}${pg ? ':' : ''}`.trim() + (pg ? '' : '.'), pg && endDot(pg), link && endDot(link)).replace(/\s+\./g, '.') },
    harvard: { web: J(harv(endDot(it(T)), it(T)), link && `Available at: ${link}`, accTxt(a => `(Accessed: ${a.getDate()} ${MONTHS[a.getMonth()]} ${a.getFullYear()}).`)),
      book: J(harv(endDot(it(T)), it(T)), city && P ? `${city}: ${P}.` : P && endDot(P)),
      article: J(harv(`‘${T}’,`, `‘${T}’`), `${it(C)}${v || i || pg ? ',' : ''}`, `${v}${i ? `(${i})` : ''}${pg ? ',' : ''}`.trim(), pg && `pp. ${pg}.`, link && endDot(link)) },
    ieee: { web: J(au && `${au},`, `“${T},”`, C && endDot(C), link, accTxt(a => `(accessed ${MONTHS[a.getMonth()].slice(0, 3)}. ${a.getDate()}, ${a.getFullYear()}).`)),
      book: J(au && `${au},`, `${it(T)}.`, city && P ? `${city}: ${P},` : P && `${P},`, Y && endDot(Y)),
      article: J(au && `${au},`, `“${T},”`, `${it(C)},`, v && `vol. ${v},`, i && `no. ${i},`, pg && `pp. ${pg},`, Y && `${Y}${doi ? ',' : '.'}`, doi && `doi: ${E(doi)}.`) },
  }[style][t];
  return out.replace(/,\s*\./g, '.').replace(/\s{2,}/g, ' ').trim();
}
tool({
  id: 'cite', group: 'Study', icon: 'quote', name: 'Citation generator', desc: 'APA, MLA, Chicago, Harvard and IEEE from a few fields.',
  render(el) {
    const FIELDS = [['authors', 'Authors (one per line: Last, First)', 'area', 'web book article'], ['title', 'Title', 'input', 'web book article'], ['container', 'Website or journal name', 'input', 'web article'], ['publisher', 'Publisher', 'input', 'book'], ['city', 'Publisher city (Chicago, Harvard, IEEE)', 'input', 'book'],
      ['year', 'Year', 'input', 'web book article'], ['month', 'Month (1-12)', 'input', 'web'], ['day', 'Day', 'input', 'web'], ['volume', 'Volume', 'input', 'article'], ['issue', 'Issue', 'input', 'article'], ['pages', 'Pages (e.g. 12-34)', 'input', 'article'],
      ['doi', 'DOI', 'input', 'article book'], ['url', 'URL', 'input', 'web article book'], ['accessed', 'Accessed on', 'date', 'web']];
    el.innerHTML = `<div class="split"><div class="card stack"><div class="field"><span class="lbl">Source type</span>${seg('type', 'Source type', CITE_TYPES)}</div>
      <div class="inline"><input id="lookup" placeholder="Paste a DOI to fill the form, e.g. 10.1038/nature14539" aria-label="DOI to look up" autocomplete="off" spellcheck="false"><button class="btn" id="look">Look up</button></div><div class="status" role="status" hidden></div>
      ${FIELDS.map(([k, l, t, f]) => `<div class="field" data-for="${f}"><label class="lbl" for="c-${k}">${l}</label>${t === 'area' ? `<textarea id="c-${k}" rows="3" style="min-height:5rem" spellcheck="false"></textarea>` : `<input id="c-${k}" type="${t === 'date' ? 'date' : 'text'}" autocomplete="off">`}</div>`).join('')}</div>
      <div class="stack" id="out" style="align-self:start"></div></div>`;
    const val = k => $('#c-' + k, el).value, st = $('.status', el), out = $('#out', el);
    const NAMES = { apa: 'APA 7', mla: 'MLA 9', chicago: 'Chicago (author-date)', harvard: 'Harvard', ieee: 'IEEE' };
    const render = () => {
      const t = $('[name=type]:checked', el).value;
      $$('[data-for]', el).forEach(f => f.hidden = !f.dataset.for.split(' ').includes(t));
      const d = Object.fromEntries(FIELDS.map(([k]) => [k, val(k)]));
      out.innerHTML = d.title.trim() ? Object.entries(NAMES).map(([s, n]) => { const h = formatCite(s, t, d); return `<section class="card"><div class="card-head"><h3>${n}</h3><button class="icon-btn" data-cite="${s}" aria-label="Copy ${n} citation" title="Copy">${icon('copy')}</button></div><div data-h="${s}" style="overflow-wrap:anywhere">${h}</div></section>`; }).join('') + '<p class="muted">Always check the result against your institution\'s style guide.</p>' : '<p class="muted">Fill in at least a title.</p>';
    };
    el.addEventListener('input', render); el.addEventListener('change', render);
    el.addEventListener('click', async e => {
      const b = e.target.closest('[data-cite]'); if (!b) return;
      const node = $(`[data-h=${b.dataset.cite}]`, el);
      try { await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([node.innerHTML], { type: 'text/html' }), 'text/plain': new Blob([node.textContent], { type: 'text/plain' })})]); toast('Copied with italics'); }
      catch { copy(node.textContent); }
    });
    $('#look', el).onclick = () => busy($('#look', el), st, 'Looking up…', async () => {
      const doi = $('#lookup', el).value.trim().replace(/^(https?:\/\/)?(dx\.)?doi\.org\//i, ''); if (!doi) throw new Error('Enter a DOI');
      let r; try { r = await fetch('https://api.crossref.org/works/' + encodeURIComponent(doi)); } catch { throw new Error('Cannot reach Crossref. Are you online?'); }
      if (!r.ok) throw new Error(r.status === 404 ? 'DOI not found' : 'Crossref error ' + r.status);
      const m = (await r.json()).message, set = (k, v) => $('#c-' + k, el).value = v ?? '';
      $(`[name=type][value=${m.type === 'book' || m.type === 'monograph' ? 'book' : 'article'}]`, el).checked = true;
      set('authors', (m.author || []).map(a => `${a.family ?? a.name}, ${a.given || ''}`.trim()).join('\n')); set('title', (m.title || [''])[0]); set('container', (m['container-title'] || [''])[0]);
      set('publisher', m.publisher); set('year', m.issued?.['date-parts']?.[0]?.[0]); set('volume', m.volume); set('issue', m.issue); set('pages', m.page); set('doi', m.DOI);
      setStatus(st, ''); render();
    });
    render();
  }
});

// ---------- word count ----------
const STOP = new Set('a an the and or but if then of to in on at for with by from as is are was were be been it its this that these those i you he she we they not no so do does did have has had will would can could should than too very just about into over also'.split(' '));
function textStats(t) {
  const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? [...new Intl.Segmenter(undefined, { granularity: 'word' }).segment(t)].filter(s => s.isWordLike).map(s => s.segment) : t.match(/\S+/g) || [];
  const freq = {}; seg.map(w => w.toLowerCase()).filter(w => w.length > 2 && !STOP.has(w) && !/^\d+$/.test(w)).forEach(w => freq[w] = (freq[w] || 0) + 1);
  return {
    words: seg.length, chars: [...t].length, noSpace: [...t.replace(/\s/g, '')].length, lines: t ? t.split('\n').length : 0,
    sentences: (t.match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g) || []).filter(s => s.trim()).length, paragraphs: t.split(/\n\s*\n/).filter(p => p.trim()).length,
    read: seg.length / 238, speak: seg.length / 150, longest: seg.reduce((a, w) => w.length > a.length ? w : a, ''), top: Object.entries(freq).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 10),
  };
}
const mins = m => m < 1 ? `${Math.max(1, Math.round(m * 60))} sec` : `${Math.round(m)} min`;
tool({
  id: 'wordcount', group: 'Study', icon: 'align', name: 'Word & reading time', desc: 'Words, characters, sentences, reading time, top keywords.',
  render(el) {
    el.innerHTML = `<div class="split"><section class="pane card"><header><span class="lbl">Your text</span><button class="icon-btn" data-f aria-label="Load a text file" title="Load a file">${icon('file')}</button><button class="icon-btn" data-clear aria-label="Clear" title="Clear">${icon('x')}</button></header><textarea class="tall" spellcheck="false" aria-label="Text" placeholder="Paste or type your text…"></textarea></section>
      <div class="stack" id="out" style="align-self:start"></div></div><input type="file" accept=".txt,.md,text/*" hidden>`;
    const ta = $('textarea', el), out = $('#out', el), file = $('input[type=file]', el);
    const run = () => {
      const s = textStats(ta.value), tile = (l, v) => `<div class="card" style="margin:0;padding:.9rem 1rem"><div class="lbl">${l}</div><div style="font-size:1.6rem;font-weight:700">${v}</div></div>`;
      out.innerHTML = `<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(130px,1fr))">${tile('Words', s.words.toLocaleString())}${tile('Characters', s.chars.toLocaleString())}${tile('No spaces', s.noSpace.toLocaleString())}${tile('Sentences', s.sentences)}${tile('Paragraphs', s.paragraphs)}${tile('Lines', s.lines)}${tile('Reading time', mins(s.read))}${tile('Speaking time', mins(s.speak))}</div>`
        + (s.top.length ? `<section class="card"><h3>Top keywords</h3><div class="rows" style="margin-top:.7rem">${s.top.map(([w, n]) => `<div class="row"><code>${esc(w)}</code><strong>${n}</strong></div>`).join('')}</div></section>` : '')
        + (s.longest ? `<p class="muted">Longest word: <b>${esc(s.longest)}</b> (${s.longest.length} letters)</p>` : '');
    };
    ta.oninput = run; $('[data-clear]', el).onclick = () => { ta.value = ''; run(); ta.focus(); };
    $('[data-f]', el).onclick = () => file.click(); file.onchange = async () => { if (file.files[0]) { ta.value = await file.files[0].text(); run(); } file.value = ''; };
    run();
  }
});

// ---------- notes ----------
tool({
  id: 'notes', noShare: true, group: 'Study', icon: 'notes', name: 'Markdown notes', desc: 'Quick notes with Markdown preview, saved in your browser.',
  render(el) {
    let notes = store.get('notes', []), cur = store.get('note-cur', null), preview = false;
    if (!notes.length) { notes = [{ id: crypto.randomUUID(), text: '# My first note\n\nWrite **Markdown** here. Notes are saved in this browser only, so export what matters.\n', t: Date.now() }]; }
    if (!notes.some(n => n.id === cur)) cur = notes[0].id;
    el.innerHTML = `<div class="toolbar"><button class="btn primary" id="new">${icon('edit')} New note</button><button class="btn" id="pv">Preview</button><button class="btn" id="dl">${icon('download')} Download .md</button><button class="btn" id="dall">Download all (.zip)</button><button class="btn" id="del">Delete</button>
        <input id="q" placeholder="Search notes…" aria-label="Search notes" style="max-width:15rem" autocomplete="off"></div>
      <div class="split notes"><div class="rows" id="list" style="align-content:start;max-height:560px;overflow:auto"></div>
      <section class="pane card"><textarea class="tall" id="ed" spellcheck="false" aria-label="Note"></textarea><iframe sandbox id="pf" title="Preview" hidden></iframe></section></div>`;
    const ed = $('#ed', el), pf = $('#pf', el), list = $('#list', el), q = $('#q', el);
    const title = n => (n.text.split('\n').find(l => l.trim()) || 'Untitled').replace(/^#+\s*/, '').slice(0, 60);
    const save = () => store.keep('notes', notes);
    const drawList = () => {
      const f = q.value.toLowerCase(), items = notes.filter(n => !f || n.text.toLowerCase().includes(f)).sort((a, b) => b.t - a.t);
      list.innerHTML = items.map(n => `<button class="row" data-n="${n.id}" style="cursor:pointer;text-align:left;${n.id === cur ? 'border-color:var(--accent-text);background:var(--accent-soft)' : ''}"><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(title(n))}</span></button>`).join('') || '<p class="muted">No notes match.</p>';
    };
    const open = id => { cur = id; store.set('note-cur', id); ed.value = notes.find(n => n.id === id).text; drawList(); showPreview(); };
    const showPreview = async () => { ed.hidden = preview; pf.hidden = !preview; $('#pv', el).textContent = preview ? 'Edit' : 'Preview'; if (preview) pf.srcdoc = PREVIEW_CSS + await mdHtml(ed.value); };
    ed.oninput = () => { const n = notes.find(x => x.id === cur); n.text = ed.value; n.t = Date.now(); save(); drawList(); };
    list.onclick = e => { const b = e.target.closest('[data-n]'); if (b) open(b.dataset.n); };
    q.oninput = drawList;
    $('#new', el).onclick = () => { const n = { id: crypto.randomUUID(), text: '# New note\n\n', t: Date.now() }; notes.push(n); save(); preview = false; open(n.id); ed.focus(); };
    $('#pv', el).onclick = () => { preview = !preview; showPreview(); };
    $('#dl', el).onclick = () => saveBlob(new Blob([ed.value], { type: 'text/markdown' }), title(notes.find(n => n.id === cur)).replace(/[^\w -]/g, '_') + '.md');
    $('#dall', el).onclick = () => saveBlob(zip(notes.map((n, i) => ({ name: `${String(i + 1).padStart(2, '0')}-${title(n).replace(/[^\w -]/g, '_')}.md`, data: new TextEncoder().encode(n.text) }))), 'notes.zip');
    $('#del', el).onclick = () => { if (confirm('Delete this note?')) { notes = notes.filter(n => n.id !== cur); if (!notes.length) notes.push({ id: crypto.randomUUID(), text: '# New note\n\n', t: Date.now() }); save(); open(notes[0].id); } };
    // Another tab changed the notes: take its version, or the next save here would undo it.
    const sync = e => {
      if (e.key !== 'notes') return;
      notes = store.get('notes', notes); if (!notes.some(n => n.id === cur)) cur = notes[0].id;
      const { text } = notes.find(n => n.id === cur); if (ed.value !== text) ed.value = text;
      drawList(); if (preview) showPreview();
    };
    addEventListener('storage', sync);
    open(cur);
    return () => removeEventListener('storage', sync);
  }
});
