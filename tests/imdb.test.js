const {KEY, ok, serve, csv, open, run} = require('./helpers');

const LIST = [
  ['tt0000001', 'Made-up Movie', 'Movie'],
  ['tt9000001', 'Invented Show', 'TV Series', 'Season 1 Ep. 1-2'],
  ['tt9000003', 'Show With A Gap', 'TV Mini Series', 'Season 1 Ep. 1-4'],
  ['tt0000086', 'Film The Server Lacks', 'Movie'],
  ['tt9000004', 'Still Airing', 'TV Series', 'Season 2'],
  ['tt9000005', 'No Metadata Show', 'TV Series'],
  ['tt9000001', 'Invented Show', 'TV Series', 'Season 2'],
  ['tt0000002', 'Some Game', 'Video Game'],
  ['tt0000003', 'Closing Movie', 'Movie'],
];
const ITEMS = 14;

run(async () => {
  const server = await serve('mock_aiostreams.py', '--throttle');
  const noCors = await serve('mock_aiostreams.py', '--nocors');
  const t = await open();
  const {page} = t;

  await page.setInputFiles('#file', csv(LIST));
  await page.waitForSelector('#rows tr');
  let s = await t.connect(server.url, 'wrong');
  ok(/401.*API key/.test(s), 'wrong key: ' + s);
  s = await t.connect(server.url);
  ok(/Connected/.test(s), s);
  ok(await page.isVisible('#serverBox #status') && await page.isVisible('#connBadge'), 'connect message shows beside the server fields');
  s = await t.click('#check');
  ok(s.startsWith(`${ITEMS} items ready`), s);
  ok((await t.playlists()).length === 0, 'Check changed nothing');
  ok(await page.isVisible('#buildBox #status') && await page.textContent('#build') === 'Create playlist', 'check result shows beside the buttons');
  const problems = await page.evaluate(() => S.rows.map(r => r.problems.join()));
  ok(/episode 3 not found/.test(problems[2]), 'missing episode reported');
  ok(/No metadata/.test(problems[3]), 'unknown movie reported');
  ok(/not aired/.test(problems[4]), 'unaired episodes reported');
  ok(/no episode list/.test(problems[5]), 'show without metadata reported');

  await page.fill('#name', 'Test Order');
  s = await t.click('#build');
  ok(/^Created "Test Order"/.test(s), s);
  const wanted = await page.evaluate(() => S.rows.flatMap(r => r.ids).join());
  ok(await page.textContent('#build') === 'Update playlist' && /replace what is in "Test Order"/.test(await page.textContent('#outcome')), 'the button says it will now update');
  let lists = await t.playlists();
  ok(lists.length === 1 && lists[0].ids.length === ITEMS && lists[0].ids.join() === wanted, 'saved in list order');

  await page.locator('#rows tr').nth(0).locator('input[type=checkbox]').uncheck();
  t.answer = false;
  s = await t.click('#build');
  ok(/Cancelled/.test(s), s);
  ok((await t.playlists())[0].ids.length === ITEMS, 'cancelling changed nothing');
  t.answer = true;
  s = await t.click('#build');
  ok(/^Updated "Test Order"/.test(s), s);
  ok(await t.sizes() === `[["Test Order",${ITEMS - 1}]]`, 'same playlist updated: ' + await t.sizes());
  s = await t.click('#restore');
  ok(/previous/.test(s), s);
  ok((await t.playlists())[0].ids.join() === wanted, 'restore put the old order back');

  await page.evaluate(() => { document.querySelector('#debug').open = true; });
  await page.fill('#inspect', 'tt9000001');
  s = await t.click('#inspectBtn');
  ok(/Look-up/.test(s), s);
  const report = await page.evaluate(() => report());
  for (const secret of [KEY, '127.0.0.1', 'Kiddo', 'index.html'])
    ok(!report.includes(secret), 'report does not contain ' + secret);
  ok(/ -> 429 /.test(report), 'a 429 was retried');

  await page.setViewportSize({width: 390, height: 800});
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390), 'no sideways scroll on a phone');
  await t.shot('imdb-phone.png');

  s = await t.connect(noCors.url);
  ok(/CORS/.test(s), s);
  s = await t.connect('http://127.0.0.1:1');
  ok(/Could not reach/.test(s), s);
  s = await t.connect('http://[not-an-address');
  ok(/not valid/.test(s), s);
  ok(!t.errors.length, 'no script errors ' + t.errors);
  await t.browser.close();
});
