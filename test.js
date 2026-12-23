// Self-check for the browser code, no dependencies: node test.js
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const dir = path.join(__dirname, 'static'), read = f => fs.readFileSync(path.join(dir, f), 'utf8');
const ctx = { console, TextEncoder, TextDecoder, URL, URLSearchParams, crypto, atob, btoa, Blob, setTimeout, Uint8Array, ArrayBuffer, DataView };
ctx.document = { createElement: () => ({ getContext: () => ({}) }), head: { append: s => s.onload() } }; // libraries are preloaded below
ctx.addEventListener = () => { };
ctx.textTools = {};
vm.createContext(ctx);
['lib.js', 'tools.js', // textTool() hides its actions inside render(), so record them as they are defined
  'dev.js', 'testing.js', 'study.js', 'vendor/js-yaml.umd.min.js', 'vendor/qrcode.js'].forEach(f => vm.runInContext(read(f).replace(/^function textTool\(\{ id, group/m, 'function textTool(o) { textTools[o.id] = o; textTool0(o); }\nfunction textTool0({ id, group'), ctx, { filename: f }));
const { textTools } = ctx;
const g = expr => vm.runInContext(expr, ctx), same = (a, b) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b);

(async () => {
  // citations: nothing typed in (or taken from a share link) may become markup
  const d = Object.fromEntries('authors title container publisher city year month day volume issue pages doi url accessed'.split(' ').map(k => [k, '<img src=x onerror=1>']));
  for (const s of ['apa', 'mla', 'chicago', 'harvard', 'ieee']) for (const t of ['web', 'book', 'article']) assert(!g('formatCite')(s, t, d).includes('<img'), `${s} ${t}`);
  const book = { ...Object.fromEntries(Object.keys(d).map(k => [k, ''])), authors: 'Doe, Jane\nO\'Neil, Bo', title: 'A & B', year: '2020', publisher: 'P' };
  assert.equal(g('formatCite')('apa', 'book', book), 'Doe, J., &amp; O&#39;Neil, B. (2020). <i>A &amp; B</i>. P.');

  const web = { ...book, authors: '', title: 'T', container: 'S', url: 'https://x.io' };
  assert.equal(g('formatCite')('apa', 'web', web), '<i>T</i>. (2020). S. https://x.io');
  assert.equal(g('formatCite')('harvard', 'web', web), '<i>T</i> (2020) Available at: https://x.io');

  // big numbers keep their digits
  const big = '{"id":1234567890123456789,"num":1.5}', yaml = textTools.yaml;
  assert.equal(await yaml.actions[1].run(big), 'id: 1234567890123456789\nnum: 1.5\n');
  assert.equal(await yaml.actions[0].run('id: 1234567890123456789\nn: 007\n'), '{\n  "id": 1234567890123456789,\n  "n": 7\n}');
  assert.equal(g('JSON.stringify')(g('parseJson')(big)), big);

  // QR: UTF-8 bytes, and the SVG has exactly one xmlns (two are invalid XML)
  same(g("qrcode.stringToBytesFuncs['UTF-8']")('č'), [0xc4, 0x8d]);
  assert.equal(g("(() => { const q = qrcode(0, 'M'); q.addData('x', 'Byte'); q.make(); return q.createSvgTag({ scalable: true }); })()").split('xmlns=').length, 2);
  assert(!read('dev.js').includes('<svg xmlns'));

  // curl
  const curl = g('parseCurl'), pick = c => { const r = curl(c); return [r.method, r.url, r.body]; };
  same(pick('curl -o out.json https://x.io'), ['GET', 'https://x.io', null]);
  same(pick('curl -sX POST https://x.io'), ['POST', 'https://x.io', null]);
  same(pick('curl -XPOST https://x.io'), ['POST', 'https://x.io', null]);
  same(pick('curl -G -d a=1 https://x.io?z=0'), ['GET', 'https://x.io?z=0&a=1', null]);
  same(pick("curl https://x.io --data-urlencode 'q=a b' -d c=1"), ['POST', 'https://x.io', 'q=a%20b&c=1']);
  same(pick("curl https://x.io -H 'A: b' --data-raw '@x'"), ['POST', 'https://x.io', '@x']);
  same(curl('curl https://x.io -d a').headers, [['Content-Type', 'application/x-www-form-urlencoded']]);
  same(pick(`curl https://x.io --data-raw $'{"t":"it\\'s\\n ok\\u0021"}'`), ['POST', 'https://x.io', '{"t":"it\'s\n ok!"}']); // Chrome's "Copy as cURL"
  for (const bad of ["curl 'https://x.io", 'curl -F a=b https://x.io', 'curl --nope 1 https://x.io', 'curl -d @f https://x.io', 'curl https://x.io -H']) assert.throws(() => curl(bad), bad);
  assert.equal(g('shq')("O'Connor $1"), `'O'\\''Connor $1'`);

  // JSON -> TypeScript
  assert.equal(g('jsonToTs')('[{"a":1,"t":[]},{"a":"x","t":["q"],"n":null}]'), 'export interface RootItem {\n  a: number | string;\n  t: string[];\n  n?: null;\n}\n\nexport type RootList = RootItem[];\n');

  assert(g('jsonToTs')('{"users":{"1":{"n":1}}}').includes('export interface Item1 {'));

  // CSV: quotes inside a field, blank lines, repeated and numeric column names
  const rows = s => g('tableRows')(g('parseCsv')(s));
  same(rows('size,n\n5" pipe,1\n\n"a ""b"", c",2\n\n'), [{ size: '5" pipe', n: '1' }, { size: 'a "b", c', n: '2' }]);
  assert.equal(g('toCsv')(rows('name,2021,2020,name\na,1,2,b')), 'name,2021,2020,name_2\r\na,1,2,b');
  assert.equal(g('toCsv')(g('parseJson')('[{"id":1234567890123456789}]')), 'id\r\n1234567890123456789');
  assert(g('FORMATS.XML')([{ 'first name': 'a', '1st': 1 }], { item: '9x' }).includes('<_9x><first_name>a</first_name><_1st>1</_1st></_9x>'));

  // calculator
  const calc = s => g('evaluate')(s, { deg: true });
  same(['cos(90)', 'sin(180)', 'sin(720)', 'tan(180)', 'cos(270)'].map(calc), [0, 0, 0, 0, 0]);
  assert(Math.abs(calc('sin(30)') - .5) < 1e-15 && calc('sin(1/10^13)') > 0);
  assert.throws(() => calc('tan(90)'), /undefined/);

  // timestamps in s, ms, µs and ns
  for (const n of [17e8, 17e11, 17e14, 17e17]) assert.equal(g('epochDate')(n).getTime(), 17e11);

  // boundary values
  same(g('boundaryCases')(5, 5).map(c => c.slice(0, 2)), [[4, 'invalid'], [5, 'valid'], [6, 'invalid']]);
  same(g('boundaryCases')(18, 65).map(c => c[0]), [17, 18, 19, 41, 64, 65, 66]);

  // the same seed gives the same data
  const { faker } = await import('./static/vendor/faker/locale/en.js');
  ctx.testFaker = faker; g('fakers.en = testFaker');
  const make = () => g('generate')(g('PRESETS.User').map(([name, type, param]) => ({ name, type, param })), 5, 'en', '5'), one = JSON.stringify(await make());
  await new Promise(ok => setTimeout(ok, 20));
  assert.equal(JSON.stringify(await make()), one);

  // every file cached for offline use exists, otherwise the service worker does not install
  const files = vm.runInNewContext(read('sw.js').match(/const FILES = (\[[\s\S]*?\]);/)[1]);
  files.filter(f => f !== './').forEach(f => assert(fs.existsSync(path.join(dir, f)), f));
  read('index.html').match(/src="[^"]+\.js"/g).forEach(s => assert(files.includes(s.slice(5, -1)), s));
  console.log('ok');
})().catch(e => { console.error(e); process.exitCode = 1; });
