// Tool definitions. Order here = order in the sidebar (groups follow GROUPS order).

// ---------- generic builders ----------
const pair = o => Array.isArray(o) ? o : [o, o];
const debounce = (fn, ms = 300) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const optHtml = o => { const [v, l] = pair(o); return `<option value="${esc(v)}">${esc(l)}</option>`; };
// Segmented radio group: used for short option lists.
const seg = (name, label, options, checked = 0) => `<div class="seg" role="radiogroup" aria-label="${esc(label)}">${options.map((o, i) => {
  const [v, l] = pair(o);
  return `<label><input type="radio" name="${name}" value="${esc(v)}" ${i === checked ? 'checked' : ''}><span>${esc(l)}</span></label>`;
}).join('')}</div>`;
const fieldHtml = f => {
  const small = f.options && f.options.length <= 6;
  const ctl = small ? seg(f.name, f.label, f.options, Math.max(0, f.options.findIndex(o => pair(o)[0] === f.value)))
    : f.options ? `<select id="f-${f.name}" name="${f.name}">${f.options.map(optHtml).join('')}</select>`
      : `<input id="f-${f.name}" name="${f.name}" type="${f.type || 'text'}" value="${esc(f.value ?? '')}" placeholder="${esc(f.placeholder ?? '')}" autocomplete="off">`;
  return `<div class="field">${small ? `<span class="lbl">${esc(f.label)}</span>` : `<label class="lbl" for="f-${f.name}">${esc(f.label)}</label>`}${ctl}</div>`;
};
const note = html => html ? `<p class="note">${icon('info')}<span>${html}</span></p>` : '';
const niceAccept = a => a ? a.split(',').map(x => ({ 'image/*': 'images', 'video/*': 'video', 'audio/*': 'audio' }[x] || x.replace('.', '').toUpperCase())).join(', ') : 'any file';

function previewHtml(blob, url) {
  const t = blob.type;
  if (t.startsWith('image/')) return `<img src="${url}" alt="Preview of the result">`;
  if (t.startsWith('video/')) return `<video src="${url}" controls></video>`;
  if (t.startsWith('audio/')) return `<audio src="${url}" controls></audio>`;
  if (t === 'application/pdf') return `<iframe src="${url}" title="PDF preview"></iframe>`;
  return '';
}

// File(s) in -> file out, with a drop zone and a result card.
// Give `run(files, vals) -> {blob, name}` to work in the browser, or `endpoint` for a tool that needs the local server.
function fileTool({ id, group, name, desc, icon: ic, accept, multiple, endpoint, run, fields = [], hint = '', action = 'Convert' }) {
  run ||= async (files, vals) => {
    const fd = new FormData();
    files.forEach(f => fd.append(multiple ? 'files' : 'file', f));
    Object.entries(vals).forEach(([k, v]) => fd.append(k, v));
    const r = await api(endpoint, fd);
    return { blob: await r.blob(), name: filenameOf(r) };
  };
  tool({
    id, group, name, desc, icon: ic, server: !!endpoint, render(el) {
      el.innerHTML = `<div class="card stack">
        <div class="drop" role="button" tabindex="0" aria-label="Choose ${multiple ? 'files' : 'a file'}">
          <span class="drop-ic">${icon('upload')}</span>
          <strong>Drop ${multiple ? 'files' : 'a file'} here</strong>
          <span>or click to browse · ${esc(niceAccept(accept))}</span>
        </div>
        <input type="file" hidden ${accept ? `accept="${accept}"` : ''} ${multiple ? 'multiple' : ''}>
        <ul class="files"></ul>
        ${note(hint)}
        ${fields.length ? `<div class="opts">${fields.map(fieldHtml).join('')}</div>` : ''}
        <div><button class="btn primary" disabled>${icon('zap')} ${esc(action)}</button></div>
        <div class="status" role="status" hidden></div>
      </div><div class="result card" hidden></div>`;
      const input = $('input[type=file]', el), drop = $('.drop', el), list = $('.files', el);
      const go = $('.btn.primary', el), st = $('.status', el), res = $('.result', el);
      let files = [], url = null;

      const clearResult = () => { if (url) URL.revokeObjectURL(url); url = null; res.hidden = true; res.innerHTML = ''; };
      const draw = () => {
        list.innerHTML = files.map((f, i) => `<li><span class="fi">${icon('file')}</span><span class="fn" title="${esc(f.name)}">${esc(f.name)}</span><span class="fs">${fmtSize(f.size)}</span>
          ${multiple && files.length > 1 ? `<button class="icon-btn" data-up="${i}" aria-label="Move ${esc(f.name)} up" ${i === 0 ? 'disabled' : ''}>${icon('up')}</button><button class="icon-btn" data-down="${i}" aria-label="Move ${esc(f.name)} down" ${i === files.length - 1 ? 'disabled' : ''}>${icon('down')}</button>` : ''}
          <button class="icon-btn" data-rm="${i}" aria-label="Remove ${esc(f.name)}">${icon('x')}</button></li>`).join('');
        go.disabled = !files.length;
        drop.classList.toggle('compact', !!files.length);
      };
      const add = fl => { files = multiple ? [...files, ...fl] : [fl[0]]; clearResult(); setStatus(st, ''); draw(); };
      const move = (i, j) => { [files[i], files[j]] = [files[j], files[i]]; };
      list.onclick = e => {
        const b = e.target.closest('button'); if (!b) return;
        const d = b.dataset;
        if ('rm' in d) files.splice(+d.rm, 1); else if ('up' in d) move(+d.up, +d.up - 1); else if ('down' in d) move(+d.down, +d.down + 1);
        draw();
      };
      input.onchange = () => { if (input.files.length) add([...input.files]); input.value = ''; };
      drop.onclick = () => input.click();
      drop.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } };
      ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
      ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
      drop.addEventListener('drop', e => { if (e.dataTransfer.files.length) add([...e.dataTransfer.files]); });

      go.onclick = () => busy(go, st, 'Working… large files can take a while', async () => {
        clearResult();
        const vals = {};
        $$('[name]', el).forEach(c => { if (c.type !== 'radio' || c.checked) vals[c.name] = c.value; });
        const { blob, name: nm } = await run(files, vals);
        url = URL.createObjectURL(blob);
        res.hidden = false;
        res.innerHTML = `<div class="result-card"><span class="ok-ic">${icon('check')}</span>
          <div class="meta"><strong>${esc(nm)}</strong><span>${fmtSize(blob.size)} · ready</span></div>
          <a class="btn primary" href="${url}" download="${esc(nm)}">${icon('download')} Download</a>
          <button class="btn" data-reset>${icon('refresh')} Start over</button></div>
          ${previewHtml(blob, url) ? `<div class="preview">${previewHtml(blob, url)}</div>` : ''}`;
        $('[data-reset]', res).onclick = () => { files = []; clearResult(); draw(); };
        setStatus(st, '');
        saveBlob(blob, nm);
        toast('Saved ' + nm);
      });
      return clearResult;
    }
  });
}

// Text in -> action(s) -> text out. Each action: {label, run(text) -> string | Promise<string>}.
function textTool({ id, group, name, desc, icon: ic, actions, hint = '', inLabel = 'Input', outLabel = 'Output' }) {
  tool({
    id, group, name, desc, icon: ic, render(el) {
      el.innerHTML = `${note(hint)}
        <div class="toolbar">${actions.map((a, i) => `<button class="btn ${i === 0 ? 'primary' : ''}" data-i="${i}">${esc(a.label)}</button>`).join('')}</div>
        <div class="status" role="status" hidden></div>
        <div class="split">
          <section class="pane card"><header><span class="lbl">${inLabel}</span><span class="count" data-n="in"></span>
            <button class="icon-btn" data-clear aria-label="Clear input" title="Clear">${icon('x')}</button></header>
            <textarea class="in" spellcheck="false" aria-label="${inLabel}" placeholder="Paste or type here…"></textarea></section>
          <section class="pane card"><header><span class="lbl">${outLabel}</span><span class="count" data-n="out"></span>
            <button class="icon-btn" data-reuse aria-label="Use output as input" title="Use output as input">${icon('arrow-left')}</button>
            <button class="icon-btn" data-cp aria-label="Copy output" title="Copy output">${icon('copy')}</button></header>
            <textarea class="out" readonly aria-label="${outLabel}"></textarea></section>
        </div>`;
      const inp = $('.in', el), out = $('.out', el), st = $('.status', el);
      const count = () => { $('[data-n=in]', el).textContent = inp.value.length + ' chars'; $('[data-n=out]', el).textContent = out.value ? out.value.length + ' chars' : ''; };
      inp.oninput = count;
      $$('[data-i]', el).forEach(b => b.onclick = () => busy(b, st, 'Working…', async () => {
        out.value = await actions[b.dataset.i].run(inp.value); setStatus(st, ''); count();
      }));
      $('[data-clear]', el).onclick = () => { inp.value = ''; count(); inp.focus(); };
      $('[data-cp]', el).onclick = () => out.value && copy(out.value);
      $('[data-reuse]', el).onclick = () => { if (out.value) { inp.value = out.value; out.value = ''; count(); } };
      count();
    }
  });
}

// ---------- browser-side helpers ----------
const vendorP = {};
// Load a vendored library once, on first use (keeps the first page load small).
const vendor = src => vendorP[src] ||= new Promise((ok, no) => document.head.append(Object.assign(document.createElement('script'), { src, onload: ok, onerror: () => { delete vendorP[src]; no(new Error('Could not load ' + src + '. Are you offline?')); } })));
const stem = f => f.name.replace(/\.[^.]+$/, '');
const b64 = {
  enc: s => { let t = ''; new TextEncoder().encode(s).forEach(b => t += String.fromCharCode(b)); return btoa(t); },
  dec: s => new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(s), c => c.charCodeAt(0))),
};

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = u8 => { let c = -1; for (const b of u8) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return ~c >>> 0; };
// shortcut: files are stored uncompressed and the zip is limited to 4 GB, fine for page-sized PDFs.
function zip(files) { // [{name, data: Uint8Array}] -> Blob
  const enc = new TextEncoder(), parts = [], central = []; let off = 0, csize = 0;
  for (const { name, data } of files) {
    const n = enc.encode(name), crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); // bit 11 = UTF-8 names
    h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, n.length, true);
    parts.push(h, n, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
    c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, n.length, true); c.setUint32(42, off, true);
    central.push(c, n); off += 30 + n.length + data.length; csize += 46 + n.length;
  }
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...central, e], { type: 'application/zip' });
}

function md5(u8) {
  const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0);
  const S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  const n = u8.length, len = (((n + 8) >> 6) + 1) << 6, buf = new Uint8Array(len);
  buf.set(u8); buf[n] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(len - 8, (n * 8) >>> 0, true); dv.setUint32(len - 4, Math.floor(n / 2 ** 29), true);
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  for (let o = 0; o < len; o += 64) {
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F, g;
      if (i < 16) { F = (B & C) | (~B & D); g = i; } else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
      else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; } else { F = C ^ (B | ~D); g = (7 * i) % 16; }
      F = (F + A + K[i] + dv.getUint32(o + g * 4, true)) >>> 0; A = D; D = C; C = B;
      const s = S[(i >> 4) * 4 + (i & 3)]; B = (B + ((F << s) | (F >>> (32 - s)))) >>> 0;
    }
    a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
  }
  const out = new DataView(new ArrayBuffer(16));
  [a0, b0, c0, d0].forEach((v, i) => out.setUint32(i * 4, v, true));
  return [...new Uint8Array(out.buffer)].map(b => b.toString(16).padStart(2, '0')).join('');
}

// '1-3,5' -> [[0,1,2],[4]] (1-based input, one group per comma part)
function parsePages(spec, n) {
  if (!spec.trim()) throw new Error('Enter the pages, e.g. 1-3, 5');
  return spec.split(',').map(part => {
    const [a, b = a] = part.trim().split('-').map(x => x.trim()), lo = +a, hi = +b;
    if (a === '' || !Number.isInteger(lo) || !Number.isInteger(hi)) throw new Error(`Bad page spec: '${part.trim()}'`);
    if (lo < 1 || lo > hi || hi > n) throw new Error(`Pages must be within 1-${n}: '${part.trim()}'`);
    return Array.from({ length: hi - lo + 1 }, (_, i) => lo - 1 + i);
  });
}
async function loadPdf(f) {
  await vendor('vendor/pdf-lib.min.js');
  try { return await PDFLib.PDFDocument.load(await f.arrayBuffer()); }
  catch { throw new Error(`${f.name} is not a readable PDF (password-protected PDFs are not supported)`); }
}
async function pdfSlice(src, idx) {
  const out = await PDFLib.PDFDocument.create();
  (await out.copyPages(src, idx)).forEach(p => out.addPage(p));
  return out;
}
const PDFLib_create = async () => { await vendor('vendor/pdf-lib.min.js'); return PDFLib.PDFDocument.create(); };
const pdfBlob = async doc => new Blob([await doc.save()], { type: 'application/pdf' });

// RFC 4180 CSV. The delimiter is guessed from the header line because Excel in many locales writes ';'.
function parseCsv(text) {
  text = text.replace(/^﻿/, '');
  const head = text.split(/\r?\n/, 1)[0], count = ch => head.split(ch).length;
  const delim = [',', ';', '\t'].reduce((a, b) => count(b) > count(a) ? b : a);
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"' && f === '') q = true; // a quote inside a field, like 5" pipe, is text
    else if (c === delim) { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows.filter((r, i) => !i || r.length > 1 || r[0] !== '' || rows[0].length < 2); // drop blank lines
}
// [header, ...rows] -> objects. `cols` keeps the column order (objects move keys like "2021" to the front); repeated names get _2, _3.
function tableRows([head = [], ...rest]) {
  const cols = [];
  head.forEach((h, i) => { const base = cellText(h) || `column_${i + 1}`; let n = base, k = 2; while (cols.includes(n)) n = `${base}_${k++}`; cols.push(n); });
  return Object.assign(rest.map(r => Object.fromEntries(cols.map((c, i) => [c, r[i] ?? '']))), { cols });
}
const cellText = v => v == null ? '' : v instanceof Date ? v.toISOString() : typeof v === 'object' ? JSON.stringify(v) : String(v);
const toCsv = (rows, cols = rows.cols || [...new Set(rows.flatMap(Object.keys))]) => [cols, ...rows.map(r => cols.map(c => cellText(r[c])))]
  .map(r => r.map(v => /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v).join(',')).join('\r\n');
async function loadRows(f) {
  const ext = f.name.split('.').pop().toLowerCase();
  if (ext === 'csv') return tableRows(parseCsv(await f.text()));
  if (ext === 'json') {
    const j = parseJson(await f.text());
    if (!Array.isArray(j) || !j.every(r => r && typeof r === 'object' && !Array.isArray(r))) throw new Error('JSON must be a list of objects');
    return j;
  }
  if (ext === 'xlsx' || ext === 'xlsm') {
    await vendor('vendor/xlsx.mini.min.js');
    const wb = XLSX.read(await f.arrayBuffer(), { cellDates: true });
    return tableRows(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, blankrows: false, defval: '', UTC: true })); // UTC: a cell date must not shift with the user's time zone
  }
  throw new Error('Input must be .csv, .json or .xlsx');
}

// Decodes only the entities. Parsing the whole text as HTML would delete everything that looks like a tag.
const decodeEntities = t => t.replace(/&(?:#\d+|#x[\da-f]+|[a-z][\da-z]*);/gi, m => { const d = document.createElement('div'); d.innerHTML = m; return d.textContent; });

// Split at sentence/line ends into pieces of at most `max` UTF-8 bytes (MyMemory limits bytes, not characters).
function chunkBytes(text, max) {
  const enc = new TextEncoder(), size = s => enc.encode(s).length, out = []; let cur = '';
  const push = piece => { if (cur && size(cur + piece) > max) { out.push(cur); cur = ''; } cur += piece; };
  for (const part of text.split(/(?<=[.!?\n])/)) {
    if (size(part) <= max) { push(part); continue; }
    let buf = '';
    for (const ch of part) { if (size(buf + ch) > max) { push(buf); buf = ''; } buf += ch; }
    if (buf) push(buf);
  }
  if (cur) out.push(cur);
  return out;
}

// ================= Documents =================
fileTool({ id: 'word-pdf', group: 'Documents', icon: 'file-text', name: 'Word → PDF', desc: 'Turn .docx, .odt or .rtf into a PDF.', accept: '.doc,.docx,.odt,.rtf', endpoint: '/api/word-to-pdf', hint: 'Uses LibreOffice, so layout matches what LibreOffice shows.', action: 'Convert to PDF' });
fileTool({ id: 'pdf-word', group: 'Documents', icon: 'file-down', name: 'PDF → Word', desc: 'Make an editable .docx from a text PDF.', accept: '.pdf', endpoint: '/api/pdf-to-word', hint: 'Works best on text PDFs. Scanned pages come out as images.', action: 'Convert to Word' });
fileTool({ id: 'word-md', group: 'Documents', icon: 'file-text', name: 'Word → Markdown', desc: 'Extract clean Markdown from a .docx or .odt.', accept: '.docx,.odt', endpoint: '/api/word-to-md', hint: 'Images are not extracted.', action: 'Convert to Markdown' });

const PREVIEW_CSS = '<style>body{font:16px/1.6 system-ui;max-width:800px;margin:1rem auto;padding:0 1rem;color:#222}pre,code{background:#f4f4f4}pre{padding:.7rem;overflow:auto}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:4px 8px}img{max-width:100%}blockquote{border-left:3px solid #ccc;margin-left:0;padding-left:1rem;color:#555}</style>';
const mdHtml = async text => { await vendor('vendor/marked.umd.js'); return marked.parse(text, { gfm: true }); };
tool({
  id: 'md', group: 'Documents', icon: 'markdown', name: 'Markdown → PDF', desc: 'Write Markdown with a live preview, save as PDF.',
  render(el) {
    el.innerHTML = `<div class="toolbar"><button class="btn" data-open>${icon('upload')} Open .md file</button>
        <button class="btn primary" id="pdf">${icon('download')} Save as PDF</button></div>
      <input type="file" hidden accept=".md,.markdown,.txt">
      ${note('"Save as PDF" opens your browser\'s print dialog. Choose <b>Save as PDF</b> as the destination.')}
      <div class="status" role="status" hidden></div>
      <div class="split">
        <section class="pane card"><header><span class="lbl">Markdown</span></header><textarea class="tall" spellcheck="false" aria-label="Markdown"></textarea></section>
        <section class="pane card"><header><span class="lbl">Preview</span></header><iframe sandbox title="Preview"></iframe></section>
      </div>`;
    const ta = $('textarea', el), fr = $('iframe', el), st = $('.status', el), file = $('input[type=file]', el);
    const preview = debounce(async () => {
      try { fr.srcdoc = PREVIEW_CSS + await mdHtml(ta.value); setStatus(st, ''); } catch (e) { setStatus(st, e.message, 'err'); }
    }, 150);
    ta.oninput = preview;
    $('[data-open]', el).onclick = () => file.click();
    file.onchange = async () => { if (file.files[0]) { ta.value = await file.files[0].text(); preview(); } file.value = ''; };
    $('#pdf', el).onclick = async () => {
      try {
        // No scripts can run in the sandboxed frame; allow-same-origin only lets us call print() on it.
        const pf = Object.assign(document.createElement('iframe'), { sandbox: 'allow-same-origin allow-modals', srcdoc: PREVIEW_CSS + await mdHtml(ta.value) });
        pf.style.cssText = 'position:fixed;width:0;height:0;border:0';
        pf.onload = () => { pf.contentWindow.focus(); pf.contentWindow.print(); setTimeout(() => pf.remove(), 60000); };
        document.body.append(pf);
      } catch (e) { setStatus(st, e.message, 'err'); }
    };
    ta.value = '# Hello\n\nType **markdown** here.\n\n- one\n- two\n\n| a | b |\n|---|---|\n| 1 | 2 |\n'; preview();
  }
});

// ================= PDF =================
fileTool({
  id: 'pdf-extract', group: 'PDF', icon: 'file-up', name: 'Extract pages', desc: 'Pull selected pages out into a new PDF.', accept: '.pdf',
  fields: [{ name: 'pages', label: 'Pages to keep', placeholder: '1-3, 5, 8-10' }], action: 'Extract pages',
  run: async ([f], v) => {
    const src = await loadPdf(f), idx = parsePages(v.pages, src.getPageCount()).flat();
    return { blob: await pdfBlob(await pdfSlice(src, idx)), name: `${stem(f)}_extract.pdf` };
  }
});
fileTool({
  id: 'pdf-merge', group: 'PDF', icon: 'layers', name: 'Merge PDFs', desc: 'Combine several PDFs into one, in the order you set.', accept: '.pdf', multiple: true,
  hint: 'Use the arrows to set the order. Files are merged top to bottom.', action: 'Merge PDFs',
  run: async files => {
    const out = await PDFLib_create();
    for (const f of files) { const src = await loadPdf(f); (await out.copyPages(src, src.getPageIndices())).forEach(p => out.addPage(p)); }
    return { blob: await pdfBlob(out), name: 'merged.pdf' };
  }
});
fileTool({
  id: 'pdf-split', group: 'PDF', icon: 'split', name: 'Split PDF', desc: 'Break a PDF into single pages or custom ranges (.zip).', accept: '.pdf',
  fields: [{ name: 'pages', label: 'Ranges (optional)', placeholder: 'empty = every page, or 1-3, 4-6' }],
  hint: 'Each comma-separated range becomes its own PDF. You get a .zip.', action: 'Split PDF',
  run: async ([f], v) => {
    const src = await loadPdf(f), n = src.getPageCount();
    const groups = v.pages.trim() ? parsePages(v.pages, n) : Array.from({ length: n }, (_, i) => [i]);
    const files = [];
    for (const [i, g] of groups.entries()) files.push({ name: `${stem(f)}_${i + 1}.pdf`, data: await (await pdfSlice(src, g)).save() });
    return { blob: zip(files), name: `${stem(f)}_split.zip` };
  }
});
fileTool({ id: 'pdf-compress', group: 'PDF', icon: 'shrink', name: 'Compress PDF', desc: 'Shrink a PDF by lowering the resolution of its images.', accept: '.pdf', endpoint: '/api/pdf-compress', fields: [{ name: 'level', label: 'Quality', options: [['screen', 'Smallest'], ['ebook', 'Balanced'], ['printer', 'High quality']], value: 'ebook' }], action: 'Compress PDF' });

// ================= Images & Color =================
tool({
  id: 'color-convert', group: 'Images & Color', icon: 'droplet', name: 'Color converter', desc: 'HEX, RGB, HSL, HSV and CMYK, with alpha.',
  render(el) {
    el.innerHTML = `<div class="cc"><div class="stack">
        <div class="swatch-big" id="sw"><span id="swl"></span></div>
        <div class="field"><label class="lbl" for="c">Color</label>
          <div class="inline"><input id="c" value="#3b82f6" placeholder="#hex, rgb(), hsl(), red…" autocomplete="off" spellcheck="false">
          <input type="color" id="p" aria-label="Open color picker"></div></div></div>
      <div class="rows" id="out"></div></div>`;
    const c = $('#c', el), p = $('#p', el), out = $('#out', el), sw = $('#sw', el), swl = $('#swl', el);
    const upd = () => {
      const v = parseColor(c.value);
      c.setAttribute('aria-invalid', !v);
      if (!v) { out.innerHTML = '<p class="status err">Not a valid color. Try #3b82f6, rgb(59 130 246) or hsl(217 91% 60%).</p>'; return; }
      sw.style.background = fill(v); swl.textContent = toHex(v); swl.style.color = ink(v);
      out.innerHTML = colorRows(v); p.value = toHex({ ...v, a: 1 });
    };
    c.oninput = upd; p.oninput = () => { c.value = p.value; upd(); }; upd();
  }
});

tool({
  id: 'color-pick', group: 'Images & Color', icon: 'crosshair', name: 'Color picker', desc: 'Click any pixel of an image to get its color.',
  render(el) {
    el.innerHTML = `<div class="toolbar"><button class="btn" data-open>${icon('image')} Choose image</button>${window.EyeDropper ? `<button class="btn" id="eye">${icon('droplet')} Pick from screen</button>` : ''}</div>
      <input type="file" hidden accept="image/*">
      <div class="pick"><div class="stack">
        <div class="drop" role="button" tabindex="0" aria-label="Choose an image"><span class="drop-ic">${icon('image')}</span><strong>Drop an image here</strong><span>click to browse, or paste with Ctrl+V</span></div>
        <div class="canvas-wrap card" hidden><canvas aria-label="Image: click a pixel to pick its color"></canvas></div>
      </div><div class="stack">
        <div class="card stack"><canvas class="loupe" width="121" height="121" aria-hidden="true"></canvas><div class="swatch-mini" id="sw"></div><div class="rows" id="out"><p class="muted">Hover the image, then click to pick.</p></div></div>
        <div class="card stack"><span class="lbl">Picked colors</span><div class="chips" id="hist"><span class="muted">Nothing yet</span></div></div>
      </div></div>`;
    const cv = $('canvas', el), g = cv.getContext('2d', { willReadFrequently: true }), loupe = $('.loupe', el), lg = loupe.getContext('2d');
    const sw = $('#sw', el), out = $('#out', el), hist = $('#hist', el), drop = $('.drop', el), wrap = $('.canvas-wrap', el), file = $('input[type=file]', el);
    lg.imageSmoothingEnabled = false;
    const show = c => { sw.style.background = fill(c); out.innerHTML = colorRows(c); };
    const commit = c => {
      show(c);
      if (!hist.querySelector('.chip')) hist.innerHTML = '';
      hist.insertAdjacentHTML('afterbegin', `<button class="chip" style="background:${toHex(c)};color:${ink(c)}" data-copy="${toHex(c)}" title="Copy ${toHex(c)}">${toHex(c)}</button>`);
    };
    const at = e => {
      const r = cv.getBoundingClientRect();
      const x = Math.max(0, Math.min(cv.width - 1, Math.floor((e.clientX - r.left) * cv.width / r.width)));
      const y = Math.max(0, Math.min(cv.height - 1, Math.floor((e.clientY - r.top) * cv.height / r.height)));
      const d = g.getImageData(x, y, 1, 1).data;
      lg.clearRect(0, 0, 121, 121); lg.drawImage(cv, x - 5, y - 5, 11, 11, 0, 0, 121, 121);
      lg.strokeStyle = '#fff'; lg.lineWidth = 2; lg.strokeRect(55, 55, 11, 11);
      lg.strokeStyle = '#000'; lg.lineWidth = 1; lg.strokeRect(54, 54, 13, 13);
      return { r: d[0], g: d[1], b: d[2], a: 1 };
    };
    cv.onpointermove = e => show(at(e));
    cv.onclick = e => commit(at(e));
    const load = async f => {
      try { const b = await createImageBitmap(f); cv.width = b.width; cv.height = b.height; g.drawImage(b, 0, 0); drop.hidden = true; wrap.hidden = false; }
      catch { toast('That file is not a readable image', 'err'); }
    };
    $('[data-open]', el).onclick = () => file.click();
    drop.onclick = () => file.click();
    drop.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); file.click(); } };
    file.onchange = () => { if (file.files[0]) load(file.files[0]); file.value = ''; };
    ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', e => { if (e.dataTransfer.files[0]) load(e.dataTransfer.files[0]); });
    const onPaste = e => { const f = [...e.clipboardData.files].find(f => f.type.startsWith('image/')); if (f) load(f); };
    document.addEventListener('paste', onPaste);
    if ($('#eye', el)) $('#eye', el).onclick = async () => { try { commit(parseColor((await new EyeDropper().open()).sRGBHex)); } catch { /* user cancelled */ } };
    return () => document.removeEventListener('paste', onPaste);
  }
});

tool({
  id: 'palette', group: 'Images & Color', icon: 'palette', name: 'Color palette', desc: 'Harmonies and shades from any base color.',
  render(el) {
    el.innerHTML = `<div class="toolbar"><div class="inline"><input id="c" value="#3b82f6" aria-label="Base color" autocomplete="off" spellcheck="false"><input type="color" id="p" aria-label="Open color picker"></div>
      <button class="btn" id="rnd">${icon('refresh')} Random</button></div><div class="stack" id="out"></div>`;
    const SCHEMES = { Complementary: [0, 180], 'Split complementary': [0, 150, 210], Analogous: [-30, 0, 30], Triadic: [0, 120, 240], Tetradic: [0, 90, 180, 270] };
    const chip = c => `<button class="chip" style="background:${toHex(c)};color:${ink(c)}" data-copy="${toHex(c)}" title="Copy ${toHex(c)}">${toHex(c)}</button>`;
    const c = $('#c', el), p = $('#p', el), out = $('#out', el);
    const upd = () => {
      const base = parseColor(c.value);
      c.setAttribute('aria-invalid', !base);
      if (!base) { out.innerHTML = '<p class="status err">Not a valid color</p>'; return; }
      p.value = toHex({ ...base, a: 1 });
      const hsl = toHsl(base);
      const rows = Object.entries(SCHEMES).map(([n, hs]) => [n, hs.map(d => fromHsl({ ...hsl, h: hsl.h + d }))]);
      rows.push(['Shades & tints', [95, 85, 70, 55, 40, 25, 12].map(l => fromHsl({ ...hsl, l }))]);
      out.innerHTML = rows.map(([n, cs]) => `<section class="card"><div class="card-head"><h3>${n}</h3>${copyBtn(cs.map(toHex).join(', '), 'Copy all ' + n)}</div><div class="chips">${cs.map(chip).join('')}</div></section>`).join('');
    };
    c.oninput = upd; p.oninput = () => { c.value = p.value; upd(); };
    $('#rnd', el).onclick = () => { c.value = toHex(fromHsl({ h: Math.random() * 360, s: 55 + Math.random() * 35, l: 45 + Math.random() * 15 })); upd(); };
    upd();
  }
});

fileTool({
  id: 'img-convert', group: 'Images & Color', icon: 'image', name: 'Image convert & resize', desc: 'PNG, JPG or WebP, with optional resize.', accept: 'image/*',
  fields: [{ name: 'format', label: 'Convert to', options: ['png', 'jpg', 'webp'] }, { name: 'quality', label: 'Quality (jpg, webp)', type: 'number', value: 90 }, { name: 'width', label: 'Max width in px (0 = keep)', type: 'number', value: 0 }],
  run: async ([f], v) => {
    let bmp;
    try { bmp = await createImageBitmap(f); } catch { throw new Error('Not a readable image'); }
    const w = +v.width > 0 && +v.width < bmp.width ? Math.round(+v.width) : bmp.width, h = Math.max(1, Math.round(bmp.height * w / bmp.width));
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d');
    if (v.format === 'jpg') { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); } // JPEG has no alpha: flatten onto white, not black
    g.drawImage(bmp, 0, 0, w, h);
    const type = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' }[v.format];
    const blob = await new Promise(ok => c.toBlob(ok, type, Math.max(1, Math.min(+v.quality || 90, 100)) / 100));
    if (blob?.type !== type) throw new Error(`This browser cannot write ${v.format}`);
    return { blob, name: `${stem(f)}.${v.format}` };
  }
});
fileTool({ id: 'img-bg', group: 'Images & Color', icon: 'wand', name: 'Background remover', desc: 'Cut out the subject and keep a transparent PNG.', accept: 'image/*', endpoint: '/api/image-bg-remove', hint: 'Needs rembg installed. The first run downloads a ~170 MB model, so it is slow.', action: 'Remove background' });

// ================= Data =================
fileTool({
  id: 'data', group: 'Data', icon: 'table', name: 'CSV ↔ JSON ↔ Excel', desc: 'Convert between spreadsheets and JSON.', accept: '.csv,.json,.xlsx',
  fields: [{ name: 'to', label: 'Convert to', options: ['json', 'csv', 'xlsx'] }], hint: 'The input type comes from the file extension. JSON must be a list of objects. Excel uses the first sheet, with headers in row 1. CSV with , ; or tab separators is detected automatically.',
  run: async ([f], v) => {
    const rows = await loadRows(f), name = `${stem(f)}.${v.to}`;
    if (v.to === 'json') return { blob: new Blob([JSON.stringify(rows, null, 2)], { type: 'application/json' }), name };
    if (v.to === 'csv') return { blob: new Blob(['﻿' + toCsv(rows)], { type: 'text/csv' }), name }; // BOM so Excel reads UTF-8
    await vendor('vendor/xlsx.mini.min.js');
    const cols = rows.cols || [...new Set(rows.flatMap(Object.keys))];
    const ws = XLSX.utils.json_to_sheet(rows.map(r => Object.fromEntries(cols.map(c => [c, r[c] !== null && typeof r[c] === 'object' && !(r[c] instanceof Date) ? JSON.stringify(r[c]) : r[c]]))), { header: cols, UTC: true });
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    return { blob: new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array', cellDates: true })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), name };
  }
});
// js-yaml with exact big integers in both directions (see parseJson in lib.js).
async function yaml() {
  await vendor('vendor/js-yaml.umd.min.js');
  if (!JSON.rawJSON) return {};
  const int = jsyaml.intCoreTag, big = { ...int,
    resolve: (s, ...a) => { const v = int.resolve(s, ...a); return typeof v === 'number' && /^-?[1-9]\d*$/.test(s) && lossy(v, s) ? JSON.rawJSON(s) : v; },
    identify: v => JSON.isRawJSON(v) || int.identify(v), represent: (v, ...a) => JSON.isRawJSON(v) ? v.rawJSON : int.represent(v, ...a) };
  return { load: { schema: jsyaml.CORE_SCHEMA.withTags(big) }, dump: { schema: jsyaml.DUMP_SCHEMA.withTags(big) } };
}
textTool({
  id: 'yaml', group: 'Data', icon: 'code', name: 'YAML ↔ JSON', desc: 'Convert and validate both ways.',
  actions: [
    { label: 'YAML → JSON', run: async t => { const o = await yaml(); return JSON.stringify(jsyaml.load(t, o.load), null, 2); } },
    { label: 'JSON → YAML', run: async t => { const o = await yaml(); return jsyaml.dump(parseJson(t), { lineWidth: -1, ...o.dump }); } },
  ]
});

tool({
  id: 'diff', group: 'Data', icon: 'diff', name: 'Diff checker', desc: 'Compare two texts line by line.',
  render(el) {
    el.innerHTML = `<div class="split">
        <section class="pane card"><header><span class="lbl">Original (A)</span></header><textarea spellcheck="false" aria-label="Original text" placeholder="Paste the original…"></textarea></section>
        <section class="pane card"><header><span class="lbl">Changed (B)</span></header><textarea spellcheck="false" aria-label="Changed text" placeholder="Paste the changed version…"></textarea></section>
      </div>
      <div class="toolbar"><button class="btn primary">${icon('diff')} Compare</button></div>
      <div class="status" role="status" hidden></div><pre class="out-box" id="out" hidden></pre>`;
    const [a, b] = $$('textarea', el), btn = $('.btn', el), st = $('.status', el), out = $('#out', el);
    btn.onclick = () => busy(btn, st, 'Comparing…', async () => {
      await vendor('vendor/diff.min.js');
      // Patch layout: "====", "--- A", "+++ B", then hunks. Only those two header lines are headers, so content lines starting with '--' or '++' stay content.
      const nl = t => t && !t.endsWith('\n') ? t + '\n' : t; // otherwise a missing final newline shows up as a change
      const all = Diff.createTwoFilesPatch('A', 'B', nl(a.value), nl(b.value), '', '', { context: 3 }).split('\n').slice(1), head = all.slice(0, 2), body = all.slice(2);
      if (body.at(-1) === '') body.pop();
      const adds = body.filter(l => l[0] === '+').length, dels = body.filter(l => l[0] === '-').length;
      out.hidden = !body.length;
      setStatus(st, body.length ? `${adds} added, ${dels} removed` : 'No differences. The texts are identical.', body.length ? '' : 'ok');
      out.innerHTML = head.map(l => `<span class="meta">${esc(l)}</span>`).join('') + body.map(l => `<span class="${{ '+': 'add', '-': 'del', '@': 'meta', '\\': 'meta' }[l[0]] || ''}">${esc(l)}</span>`).join('');
    });
  }
});

tool({
  id: 'regex', group: 'Data', icon: 'regex', name: 'Regex tester', desc: 'Test patterns live with highlighted matches and groups.',
  render(el) {
    el.innerHTML = `<div class="card stack"><div class="opts"><div class="field"><label class="lbl" for="p">Pattern</label><input id="p" placeholder="(\\d+)-(\\w+)" autocomplete="off" spellcheck="false"></div>
        <div class="field"><label class="lbl" for="f">Flags</label><input id="f" value="g" autocomplete="off" spellcheck="false"></div></div>
        <div class="field"><label class="lbl" for="t">Test text</label><textarea id="t" rows="8" spellcheck="false"></textarea></div>
        <div class="status" id="n" role="status" hidden></div></div>
      <pre class="out-box" id="hl" hidden></pre><pre class="out-box" id="list" hidden></pre>`;
    const p = $('#p', el), f = $('#f', el), t = $('#t', el), n = $('#n', el), hl = $('#hl', el), list = $('#list', el);
    const run = () => {
      hl.hidden = list.hidden = true;
      if (!p.value) { setStatus(n, ''); return; }
      let re;
      try { re = new RegExp(p.value, [...new Set(f.value + 'g')].join('')); } catch (e) { setStatus(n, e.message, 'err'); return; }
      const s = t.value; let html = '', last = 0; const ms = [];
      for (const m of s.matchAll(re)) {
        html += esc(s.slice(last, m.index)) + '<mark>' + esc(m[0]) + '</mark>'; last = m.index + m[0].length;
        ms.push(m); if (ms.length >= 1000) break; // cap: a pattern like a* on long text can match thousands of times
      }
      setStatus(n, `${ms.length} match${ms.length === 1 ? '' : 'es'}${ms.length >= 1000 ? ' (stopped at 1000)' : ''}`, ms.length ? 'ok' : '');
      if (!ms.length) return;
      hl.hidden = list.hidden = false;
      hl.innerHTML = html + esc(s.slice(last));
      list.textContent = ms.map((m, i) => `#${i + 1} @${m.index}: ${JSON.stringify(m[0])}` + m.slice(1).map((g, j) => `\n    $${j + 1} = ${JSON.stringify(g)}`).join('') + (m.groups ? `\n    named: ${JSON.stringify(m.groups)}` : '')).join('\n');
    };
    [p, f, t].forEach(x => x.oninput = run);
  }
});

// ================= Text =================
const LANGS = 'af Afrikaans|sq Albanian|ar Arabic|hy Armenian|az Azerbaijani|eu Basque|be Belarusian|bn Bengali|bs Bosnian|bg Bulgarian|ca Catalan|zh-CN Chinese (Simplified)|zh-TW Chinese (Traditional)|hr Croatian|cs Czech|da Danish|nl Dutch|en English|et Estonian|fi Finnish|fr French|gl Galician|ka Georgian|de German|el Greek|gu Gujarati|he Hebrew|hi Hindi|hu Hungarian|is Icelandic|id Indonesian|ga Irish|it Italian|ja Japanese|kn Kannada|kk Kazakh|ko Korean|lv Latvian|lt Lithuanian|mk Macedonian|ms Malay|mt Maltese|mr Marathi|ne Nepali|no Norwegian|fa Persian|pl Polish|pt Portuguese|pa Punjabi|ro Romanian|ru Russian|sr Serbian|sk Slovak|sl Slovenian|es Spanish|sw Swahili|sv Swedish|ta Tamil|te Telugu|th Thai|tr Turkish|uk Ukrainian|ur Urdu|uz Uzbek|vi Vietnamese|cy Welsh'.split('|').map(x => x.split(/ (.+)/).slice(0, 2));
async function translate(text, src, dest) {
  let out = '';
  for (const c of chunkBytes(text, 450)) {
    const core = c.trim(); // the service strips whitespace, so put it back
    if (!core) { out += c; continue; }
    const q = new URLSearchParams({ q: core, langpair: `${src === 'auto' ? 'Autodetect' : src}|${dest}` });
    let j;
    try { j = await (await fetch('https://api.mymemory.translated.net/get?' + q)).json(); } catch { throw new Error('Cannot reach the translation service. Are you online?'); }
    if (+j.responseStatus !== 200) throw new Error(j.responseDetails || 'Translation service error');
    out += c.slice(0, c.length - c.trimStart().length) + decodeEntities(j.responseData.translatedText) + c.slice(c.trimEnd().length);
  }
  return out;
}
tool({
  id: 'translate', group: 'Text', icon: 'languages', name: 'Translator', desc: 'Translate text between 60+ languages.',
  render(el) {
    const opts = LANGS.map(optHtml).join('');
    el.innerHTML = `${note('Uses the free MyMemory service. Your text is sent to it, and the free tier allows roughly 5,000 characters per day.')}
      <div class="toolbar"><div class="field"><label class="lbl" for="src">From</label><select id="src"><option value="auto">Detect language</option>${opts}</select></div>
        <button class="icon-btn" id="swap" aria-label="Swap languages" title="Swap languages">${icon('swap')}</button>
        <div class="field"><label class="lbl" for="dest">To</label><select id="dest">${opts}</select></div>
        <button class="btn primary" id="go">${icon('languages')} Translate</button></div>
      <div class="status" role="status" hidden></div>
      <div class="split">
        <section class="pane card"><header><span class="lbl">Text</span><span class="count" data-n></span><button class="icon-btn" data-clear aria-label="Clear" title="Clear">${icon('x')}</button></header>
          <textarea class="in" aria-label="Text to translate" placeholder="Type or paste text…"></textarea></section>
        <section class="pane card"><header><span class="lbl">Translation</span><button class="icon-btn" id="cp" aria-label="Copy translation" title="Copy">${icon('copy')}</button></header>
          <textarea class="out" readonly aria-label="Translation"></textarea></section>
      </div>`;
    const src = $('#src', el), dest = $('#dest', el), inp = $('.in', el), out = $('.out', el), st = $('.status', el), go = $('#go', el);
    dest.value = store.get('tr-dest', 'en'); src.value = store.get('tr-src', 'auto');
    inp.oninput = () => $('[data-n]', el).textContent = inp.value.length + ' chars';
    $('[data-clear]', el).onclick = () => { inp.value = ''; inp.oninput(); inp.focus(); };
    $('#swap', el).onclick = () => {
      if (src.value === 'auto') { toast('Pick a source language first to swap'); return; }
      [src.value, dest.value] = [dest.value, src.value];
      [inp.value, out.value] = [out.value, inp.value]; inp.oninput();
    };
    go.onclick = () => busy(go, st, 'Translating…', async () => {
      if (!inp.value.trim()) throw new Error('Type some text first');
      if (src.value === dest.value) throw new Error('Pick two different languages');
      store.set('tr-dest', dest.value); store.set('tr-src', src.value);
      out.value = await translate(inp.value, src.value, dest.value); setStatus(st, 'Translated with MyMemory', 'ok');
    });
    $('#cp', el).onclick = () => out.value && copy(out.value);
  }
});

tool({
  id: 'hash', group: 'Text', icon: 'hash', name: 'Hash generator', desc: 'MD5, SHA-1, SHA-256 and SHA-512 of text or a file.',
  render(el) {
    el.innerHTML = `<div class="card stack"><div class="field"><label class="lbl" for="t">Text</label><textarea id="t" rows="6" spellcheck="false" placeholder="Type to hash…"></textarea></div>
        <div class="toolbar"><button class="btn" data-open>${icon('file')} …or hash a file</button><span class="muted" id="fn"></span></div><input type="file" hidden>
        <div class="status" role="status" hidden></div></div><div class="rows" id="out"></div>`;
    const ta = $('#t', el), file = $('input[type=file]', el), out = $('#out', el), st = $('.status', el), fn = $('#fn', el);
    let seq = 0;
    const go = debounce(async () => {
      const n = ++seq;
      try {
        const data = new Uint8Array(file.files[0] ? await file.files[0].arrayBuffer() : new TextEncoder().encode(ta.value));
        const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
        const r = { md5: md5(data) };
        for (const [k, a] of [['sha1', 'SHA-1'], ['sha256', 'SHA-256'], ['sha512', 'SHA-512']]) r[k] = hex(await crypto.subtle.digest(a, data));
        if (n === seq) { setStatus(st, ''); out.innerHTML = Object.entries(r).map(([k, v]) => rowHtml(k.toUpperCase(), v)).join(''); }
      } catch (e) { setStatus(st, e.message, 'err'); }
    }, 200);
    $('[data-open]', el).onclick = () => file.click();
    ta.oninput = () => { file.value = ''; fn.textContent = ''; go(); };
    file.onchange = () => { fn.textContent = file.files[0] ? `${file.files[0].name} (${fmtSize(file.files[0].size)})` : ''; go(); };
    go();
    return () => seq++;
  }
});

textTool({
  id: 'url', group: 'Text', icon: 'link', name: 'URL encode / decode', desc: 'Percent-encode or decode text and URLs.',
  actions: [
    { label: 'Encode', run: encodeURIComponent }, { label: 'Decode', run: decodeURIComponent },
    { label: 'Encode full URL', run: encodeURI },
  ], hint: '"Encode full URL" keeps : / ? # & = intact.'
});

tool({
  id: 'random', group: 'Text', icon: 'dice', name: 'UUID & password', desc: 'Secure random passwords and UUID v4.',
  render(el) {
    el.innerHTML = `<div class="card stack"><h3>Password</h3>
        <div class="opts"><div class="field"><label class="lbl" for="len">Length: <b id="lv">20</b></label><input id="len" type="range" min="4" max="64" value="20"></div>
        <div class="field"><label class="lbl" for="cnt">How many</label><input id="cnt" type="number" min="1" max="50" value="5"></div></div>
        <div class="toggles"><label class="check"><input type="checkbox" value="abcdefghijklmnopqrstuvwxyz" checked> a-z</label><label class="check"><input type="checkbox" value="ABCDEFGHIJKLMNOPQRSTUVWXYZ" checked> A-Z</label>
        <label class="check"><input type="checkbox" value="0123456789" checked> 0-9</label><label class="check"><input type="checkbox" value="!@#$%^&*()-_=+[]{};:,.?" checked> Symbols</label></div>
        <div><button class="btn primary" id="pw">${icon('dice')} Generate passwords</button></div><div class="rows" id="pwo"></div></div>
      <div class="card stack"><h3>UUID v4</h3><div class="field" style="max-width:12rem"><label class="lbl" for="ucnt">How many</label><input id="ucnt" type="number" min="1" max="50" value="5"></div>
        <div><button class="btn primary" id="uu">${icon('dice')} Generate UUIDs</button></div><div class="rows" id="uuo"></div></div>`;
    const rnd = n => { const lim = 2 ** 32 - (2 ** 32 % n); let x; do { x = crypto.getRandomValues(new Uint32Array(1))[0]; } while (x >= lim); return x % n; }; // no modulo bias
    const list = (box, arr) => box.innerHTML = arr.map(v => `<div class="row"><code>${esc(v)}</code>${copyBtn(v)}</div>`).join('');
    $('#len', el).oninput = e => $('#lv', el).textContent = e.target.value;
    $('#pw', el).onclick = () => {
      const sets = $$('input[type=checkbox]:checked', el).map(c => c.value), box = $('#pwo', el);
      const len = Math.max(4, Math.min(64, +$('#len', el).value || 20));
      if (!sets.length) { box.innerHTML = '<p class="status err">Select at least one character set</p>'; return; }
      const pool = sets.join('');
      const one = () => { let s; do { s = Array.from({ length: len }, () => pool[rnd(pool.length)]).join(''); } while (!sets.every(set => [...set].some(ch => s.includes(ch)))); return s; };
      list(box, Array.from({ length: Math.min(50, +$('#cnt', el).value || 1) }, one));
    };
    $('#uu', el).onclick = () => list($('#uuo', el), Array.from({ length: Math.min(50, +$('#ucnt', el).value || 1) }, () => crypto.randomUUID()));
  }
});

tool({
  id: 'lorem', group: 'Text', icon: 'align', name: 'Lorem ipsum', desc: 'Placeholder paragraphs, sentences or words.',
  render(el) {
    const W = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum eu fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum'.split(' ');
    el.innerHTML = `<div class="toolbar"><div class="field"><label class="lbl" for="n">Count</label><input id="n" type="number" min="1" max="200" value="3"></div>
        <div class="field"><span class="lbl">Unit</span>${seg('u', 'Unit', [['p', 'Paragraphs'], ['s', 'Sentences'], ['w', 'Words']])}</div>
        <label class="check"><input id="cls" type="checkbox" checked> Start with "Lorem ipsum"</label>
        <button class="btn primary" id="go">${icon('refresh')} Generate</button></div>
      <section class="pane card"><header><span class="lbl">Result</span><button class="icon-btn" id="cp" aria-label="Copy" title="Copy">${icon('copy')}</button></header><textarea class="tall" readonly aria-label="Result"></textarea></section>`;
    const r = n => Math.floor(Math.random() * n);
    const words = n => Array.from({ length: n }, () => W[r(W.length)]);
    const sentence = () => { const s = words(8 + r(9)).join(' '); return s[0].toUpperCase() + s.slice(1) + '.'; };
    const para = () => Array.from({ length: 4 + r(4) }, sentence).join(' ');
    const out = $('textarea', el);
    const gen = () => {
      const n = Math.max(1, Math.min(200, +$('#n', el).value || 1)), u = $('[name=u]:checked', el).value;
      let t = u === 'p' ? Array.from({ length: n }, para).join('\n\n') : u === 's' ? Array.from({ length: n }, sentence).join(' ') : words(n).join(' ');
      if ($('#cls', el).checked) t = t.replace(/^(\S+\s+){4}\S+/, 'Lorem ipsum dolor sit amet'); // swap the first 5 words
      out.value = u === 'w' ? t.split(' ').slice(0, n).join(' ') : t;
    };
    $('#go', el).onclick = gen; $('#cp', el).onclick = () => copy(out.value); gen();
  }
});

// ================= Media =================
fileTool({
  id: 'media', group: 'Media', icon: 'film', name: 'Audio & video convert', desc: 'MP3, WAV, MP4, WebM, GIF and more with ffmpeg.', accept: 'video/*,audio/*', endpoint: '/api/media-convert',
  fields: [{ name: 'format', label: 'Convert to', options: ['mp3', 'wav', 'm4a', 'ogg', 'flac', 'mp4', 'webm', 'mkv', 'gif'] }], hint: 'Converting video to an audio format extracts the sound. GIFs are 12 fps and 480 px wide.'
});

tool({
  id: 'yt', group: 'Media', icon: 'youtube', server: true, name: 'YouTube downloader', desc: 'Download a video as MP4 or audio as MP3, in the quality you pick.',
  render(el) {
    el.innerHTML = `<div class="card stack">
        ${note('Only download what you have the right to. If it stops working, delete the <code>.venv</code> folder and start the app again to update it.')}
        <div class="field"><label class="lbl" for="url">Video URL</label><div class="inline"><input id="url" type="text" placeholder="https://www.youtube.com/watch?v=…" autocomplete="off" spellcheck="false"><button class="btn primary" id="info">Fetch info</button></div></div>
        <div class="status" role="status" hidden></div></div>
      <div class="card stack" id="opts" hidden><div class="ttl"><span class="tile big" style="--h:${GROUPS.Media}">${icon('youtube')}</span><strong id="ttl"></strong></div>
        <div class="opts"><div class="field"><span class="lbl">Format</span>${seg('kind', 'Format', ['mp4', 'mp3'])}</div>
        <div class="field" id="ql"><span class="lbl">Quality</span><div id="qs"></div></div></div>
        <div><button class="btn primary" id="dl">${icon('download')} Download</button></div></div>`;
    const st = $('.status', el), url = $('#url', el), info = $('#info', el), dl = $('#dl', el);
    $('#opts', el).addEventListener('change', e => { if (e.target.name === 'kind') $('#ql', el).hidden = e.target.value === 'mp3'; });
    const getInfo = () => busy(info, st, 'Reading video…', async () => {
      const j = await (await api('/api/yt-info', form({ url: url.value }))).json();
      $('#ttl', el).textContent = j.title;
      $('#qs', el).innerHTML = seg('height', 'Quality', (j.heights.length ? j.heights : [1080]).map(x => [x, x + 'p']));
      $('#opts', el).hidden = false; setStatus(st, '');
    });
    info.onclick = getInfo;
    url.onkeydown = e => { if (e.key === 'Enter') getInfo(); };
    dl.onclick = () => busy(dl, st, 'Downloading… this can take a few minutes', async () => {
      const r = await api('/api/yt-download', form({ url: url.value, kind: $('[name=kind]:checked', el).value, height: ($('[name=height]:checked', el) || { value: 1080 }).value }));
      const nm = filenameOf(r); saveBlob(await r.blob(), nm); setStatus(st, `Saved ${nm}`, 'ok'); toast('Saved ' + nm);
    });
  }
});
