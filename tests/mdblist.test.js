const fs = require('fs');
const path = require('path');
const {APP, OUT, KEY, MDB_KEY, ok, serve, open, run} = require('./helpers');

run(async () => {
  const server = await serve('mock_aiostreams.py');
  const mdblist = await serve('mock_mdblist.py');
  // a copy of the page that asks the stand-in instead of MDBList
  const real = "const MDB_API = 'https://api.mdblist.com';";
  const html = fs.readFileSync(APP, 'utf8');
  if (!html.includes(real)) throw new Error('MDB_API line not found in index.html');
  fs.mkdirSync(OUT, {recursive: true});
  const copy = path.join(OUT, 'page-mdblist.html');
  fs.writeFileSync(copy, html.replace(real, `const MDB_API = '${mdblist.url}';`));

  const t = await open({file: copy});
  const {page} = t;
  const load = async (link, key = MDB_KEY) => {
    await page.check('#srcMdb', {force: true});
    await page.fill('#mdbUrl', link);
    await page.fill('#mdbKey', key);
    return t.click('#mdbLoad');
  };
  let s = await load('https://mdblist.com/lists/me/mixed', 'wrong');
  ok(/rejected the API key/.test(s), s);
  s = await load('https://example.com/lists/a/b');
  ok(/list link like/.test(s), 'bad link refused');
  s = await load('mdblist.com/lists/me/gone');
  ok(/no list or title/.test(s), s);
  s = await load('https://mdblist.com/lists/me/mixed/json');
  ok(/^Loaded "Mixed test list": 9 entries\./.test(s), s);

  const rows = await page.evaluate(() => S.rows.map(r => `${r.pos} ${r.type} ${r.tt} ${r.selection} ${r.on}`));
  const expected = ['1 Movie tt0000011 movie true', '2 Episode tt9000002 2:2 true', '3 Season tt9000002 1 true',
    '4 Show tt9000001 all true', '5 Episode tt9000002 0:1 true', '6 Episode tt9000002 2:3 true',
    '7 Episode tmdb:777 2:4 true', '8 Movie tmdb:12 movie true', '9 Episode   false'];
  ok(rows.join('\n') === expected.join('\n'), 'every kind, in rank order, across pages');
  if (rows.join('\n') !== expected.join('\n')) console.log(rows);
  ok(await page.inputValue('#name') === 'Mixed test list', 'playlist named after the list');
  const kept = await page.evaluate(() => ({link: saved.mdbUrl, all: JSON.stringify({...localStorage})}));
  ok(kept.link === 'https://mdblist.com/lists/me/mixed' && !kept.all.includes(MDB_KEY),
    'the list link is remembered tidied up, without the key');

  await t.connect(server.url);
  s = await t.click('#check');
  ok(/^18 items ready/.test(s), s);
  ok(await page.evaluate(() => S.rows[5].problems.join().includes('at 1:4')), 'episode title mismatch flagged');
  s = await t.click('#build');
  ok(/^Created "Mixed test list"/.test(s), s);
  const wanted = await page.evaluate(() => S.rows.flatMap(r => r.ids).join());
  ok((await t.playlists())[0].ids.join() === wanted, 'saved in list order');
  await page.evaluate(() => rememberName('Renamed'));
  await load('mdblist.com/lists/me/mixed');
  ok(await page.inputValue('#name') === 'Renamed', 'the same link gets the name used last time');
  await page.evaluate(() => { document.querySelector('#name').value = 'Mixed test list'; document.querySelector('#name').oninput(); });

  const report = await page.evaluate(() => report());
  for (const secret of [MDB_KEY, KEY, server.url, 'page-mdblist'])
    ok(!report.includes(secret), 'report does not contain ' + secret);
  ok(/List source: MDBList/.test(report) && /First episode entry/.test(report), 'report has the source and a sample');
  ok(!mdblist.output.includes('PREFLIGHT'), 'no preflight sent to MDBList');
  ok(!t.errors.length, 'no script errors ' + t.errors);
  await t.shot('mdblist.png');
  await t.browser.close();
});
