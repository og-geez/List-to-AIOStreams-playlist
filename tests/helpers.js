const {spawn} = require('child_process');
const fs = require('fs');
const path = require('path');
const {pathToFileURL} = require('url');
const {chromium} = require('playwright');

const APP = path.join(__dirname, '..', 'index.html');
const OUT = path.join(__dirname, '.out');
const KEY = 'test-jellyfin-key';
const MDB_KEY = 'test-mdblist-key';
const children = [];

function ok(condition, message) {
  console.log((condition ? 'PASS ' : 'FAIL ') + message);
  if (!condition) process.exitCode = 1;
}

/* Starts a stand-in server on a free port and waits for it to say which. */
function serve(script, ...flags) {
  const python = process.platform === 'win32' ? 'python' : 'python3';
  const child = spawn(python, ['-u', path.join(__dirname, script), ...flags]);
  children.push(child);
  const server = {output: ''};
  return new Promise((resolve, reject) => {
    child.stdout.on('data', data => {
      server.output += data;
      const m = /PORT (\d+)/.exec(server.output);
      if (m) resolve(Object.assign(server, {url: `http://127.0.0.1:${m[1]}`}));
    });
    child.stderr.on('data', data => process.stderr.write(data));
    child.on('error', reject);
    child.on('exit', code => reject(new Error(`${script} stopped (${code})`)));
  });
}

/* An IMDb export. Each row is [const, title, title type, note]. */
function csv(rows) {
  const quote = v => `"${String(v).replace(/"/g, '""')}"`;
  const lines = [['Position', 'Const', 'Title', 'Title Type', 'Description'],
    ...rows.map(([tt, title, type, note = ''], i) => [i + 1, tt, title, type, note])];
  return {name: 'list.csv', mimeType: 'text/csv', buffer: Buffer.from(lines.map(l => l.map(quote).join(',')).join('\n'))};
}

/* Opens the page and returns the things every test needs. */
async function open({file = APP, viewport = {width: 1000, height: 900}} = {}) {
  const browser = await chromium.launch();
  const page = await browser.newPage({viewport});
  const t = {browser, page, errors: [], dialogs: [], answer: true};
  page.on('pageerror', e => t.errors.push(e.message));
  page.on('dialog', d => {
    t.dialogs.push(d.message());
    return t.answer || d.type() === 'beforeunload' ? d.accept() : d.dismiss();
  });
  t.done = async () => {
    await page.waitForFunction(() => !S.busy, null, {timeout: 120000});
    return page.textContent('#status');
  };
  t.click = async selector => { await page.click(selector); return t.done(); };
  t.connect = async (url, key = KEY) => {
    await page.fill('#server', url);
    await page.check('#byKey', {force: true});
    await page.fill('#key', key);
    return t.click('#connect');
  };
  t.playlists = () => page.evaluate(async () => {
    const found = await call('GET', '/Items', {query: {IncludeItemTypes: 'Playlist'}});
    const out = [];
    for (const p of found.Items) out.push({name: p.Name, ids: await itemsIn(p.Id)});
    return out;
  });
  t.sizes = async () => JSON.stringify((await t.playlists()).map(p => [p.name, p.ids.length]));
  t.shot = name => { fs.mkdirSync(OUT, {recursive: true}); return page.screenshot({path: path.join(OUT, name), fullPage: true}); };
  await page.goto(pathToFileURL(file).href);
  return t;
}

function run(test) {
  test().catch(e => { console.error(e); process.exitCode = 1; })
    .finally(() => { children.forEach(c => c.kill()); process.exit(process.exitCode || 0); });
}

module.exports = {APP, OUT, KEY, MDB_KEY, ok, serve, csv, open, run};
