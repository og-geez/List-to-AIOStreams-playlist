const {KEY, ok, serve, csv, open, run} = require('./helpers');

const LONG = [
  ['tt0000001', 'First Movie', 'Movie'],
  ['tt9100001', 'Big One', 'TV Series'],
  ['tt9100002', 'Big Two', 'TV Series'],
  ['tt9100003', 'Big Three', 'TV Series'],
  ['tt0000002', 'Last Movie', 'Movie'],
];
const PARTS = '[["Long (part 1)",901],["Long (part 2)",451]]';

run(async () => {
  const server = await serve('mock_aiostreams.py', '--slow');
  const t = await open();
  const {page} = t;
  const rows = () => page.locator('#rows');
  const hits = () => page.evaluate(() => call('GET', '/_hits'));
  const load = list => page.setInputFiles('#file', csv(list));

  await page.fill('#server', server.url);
  await page.check('#byKey', {force: true});
  await page.fill('#key', KEY);
  await page.press('#key', 'Enter');
  let s = await t.done();
  ok(/Connected/.test(s), 'Enter connects');

  await load(LONG);
  await page.fill('#name', 'Long');
  s = await t.click('#check');
  ok(/^1352 items ready\..*into 2 playlists/.test(s), s);
  ok((await rows().innerText()).includes('450 items'), 'rows show their item count');
  await hits();
  t.answer = false;
  s = await t.click('#build');
  ok(/Cancelled/.test(s), s);
  ok(!(await hits()).some(h => h.includes('/Shows/')), 'Build reuses the episode lists read by Check');
  t.answer = true;
  s = await t.click('#build');
  ok(/^Saved "Long \(part 1\)", "Long \(part 2\)"/.test(s), s);
  ok(await t.sizes() === PARTS, 'two playlists: ' + await t.sizes());
  const wanted = await page.evaluate(() => S.rows.flatMap(r => r.ids).join());
  ok((await t.playlists()).flatMap(p => p.ids).join() === wanted, 'order kept across parts');

  await rows().locator('tr').nth(1).locator('input[type=checkbox]').uncheck();
  ok(!(await rows().innerText()).includes('450 items'), 'old counts hidden after an edit');
  s = await t.click('#build');
  ok(/^Saved "Long \(part 1\)".*may be out of date: "Long \(part 2\)"/.test(s), 'a shrunk list keeps its parts: ' + s);
  await rows().locator('tr').nth(1).locator('input[type=checkbox]').check();
  s = await t.click('#build');
  ok((await t.playlists()).length === 2, 'no extra playlists: ' + await t.sizes());
  s = await t.click('#restore');
  ok(/2 playlists/.test(s), s);
  ok(await t.sizes() === '[["Long (part 1)",902],["Long (part 2)",451]]', 'both restored: ' + await t.sizes());

  // press Stop while part 1 is being replaced
  await page.route('**/Playlists/*', async route => {
    if (route.request().method() === 'POST') await page.evaluate(() => document.querySelector('#stop').click());
    await route.continue();
  });
  s = await t.click('#build');
  ok(/^Stopped\. Already saved: "Long \(part 1\)"/.test(s), 'Stop between parts: ' + s);
  await page.unroute('**/Playlists/*');

  await load([['tt9200001', 'Huge', 'TV Series']]);
  await page.fill('#name', 'Huge');
  s = await t.click('#build');
  ok(/^Saved "Huge \(part 1\)", "Huge \(part 2\)".*1200 items/.test(s), 'one show longer than a playlist');

  // stop while adding, then try again: the partial playlist is filled, not duplicated
  await load([['tt9100001', 'Big One', 'TV Series']]);
  await page.fill('#name', 'Stopped');
  await page.click('#build');
  await page.waitForFunction(() => /Adding to/.test(document.querySelector('#status').textContent), null, {timeout: 30000});
  ok(await page.isVisible('#bar'), 'progress bar shown');
  await page.click('#stop');
  s = await t.done();
  ok(/Stopped\..*partly filled/.test(s), s);
  ok(!(await page.isVisible('#bar')), 'progress bar hidden afterwards');
  const mine = async () => (await t.playlists()).filter(p => p.name === 'Stopped').map(p => p.ids.length);
  const partial = await mine();
  ok(partial.length === 1 && partial[0] < 450, 'partly filled: ' + partial);
  s = await t.click('#build');
  ok(/^Updated "Stopped"/.test(s) && String(await mine()) === '450', 'filled on the next try, one copy');

  await load([['tt9300001', 'Missing Show', 'TV Series'], ['tt0000001', 'First Movie', 'Movie']]);
  s = await t.click('#check');
  ok(/^1 item ready/.test(s) && (await rows().innerText()).includes('no episode list'), 'a show answering 404 is only marked');
  // answers arrive out of order, and one show fails only the first time
  let asked = 0, live = 0, peak = 0;
  await page.route('**/jellyfin/Shows/**', async route => {
    if (route.request().method() !== 'GET') return route.continue();
    const n = asked++;
    peak = Math.max(peak, ++live);
    await new Promise(r => setTimeout(r, n % 2 ? 100 : 600));
    live--;
    if (n === 1) return route.fulfill({status: 503, headers: {'Access-Control-Allow-Origin': '*'}, body: ''});
    return route.continue();
  });
  const many = ['tt9000001', 'tt9000002', 'tt9000003', 'tt9000004', 'tt9100001', 'tt9100002'];
  await load(many.map(tt => [tt, tt, 'TV Series']));
  s = await t.click('#check');
  ok(peak > 1 && peak <= 4, `several shows are read at once (${peak})`);
  ok(asked === many.length + 1 && !s.includes('Skipped'), 'a show that failed once is asked again: ' + s);
  ok(await page.evaluate(want => S.rows.every((r, i) => r.ids.length &&
    r.ids.every(id => S.cache.get(want[i]).list.some(e => e.id === id))), many), 'each row keeps its own episodes, in list order');
  await page.unroute('**/jellyfin/Shows/**');
  await load([['tt9300002', 'Broken Show', 'TV Series']]);
  s = await t.click('#check');
  ok(/^Nothing on this list was found.*Skipped because of a server error: Broken Show/.test(s), s);
  await load([['tt0000001', 'First Movie', 'Movie'], ['tt9300002', 'Broken Show', 'TV Series'], ['tt0000002', 'Last Movie', 'Movie']]);
  s = await t.click('#check');
  ok(/^2 items ready.*Skipped because of a server error: Broken Show/.test(s), 'the other rows carry on: ' + s);
  ok((await rows().innerText()).includes('answered 500'), 'the skipped row says why');
  await page.fill('#name', 'Partial');
  s = await t.click('#build');
  ok(/^Created "Partial".*2 items.*Broken Show/.test(s), s);
  t.answer = false;
  s = await t.click('#build');
  ok(/^Cancelled/.test(s) && /Broken Show.*will be removed/.test(t.dialogs.at(-1)), 'replacing warns first and can be cancelled');
  t.answer = true;

  await load([['tt9000001', 'Alpha', 'TV Series', 'Season 1'], ['tt9000002', 'Beta', 'TV Series', 'Season 1'],
    ['tt0000003', 'Gamma', 'Movie']]);
  const boxes = rows().locator('input[type=text]');
  await boxes.nth(0).fill('2');
  await boxes.nth(1).click();
  await page.keyboard.press('End');
  await page.keyboard.type(' 2');
  ok(await boxes.nth(1).inputValue() === '1 2', 'typing moves to the next box without losing focus');
  await boxes.nth(1).press('Tab');
  ok(await page.evaluate(() => S.rows[0].selection + '|' + S.rows[1].selection) === '2|1 2', 'both edits kept');
  await page.fill('#find', 'beta');
  ok(await rows().locator('tr:visible').count() === 1, 'search');
  await page.click('#allOff');
  ok(await page.evaluate(() => S.rows.map(r => r.on).join()) === 'true,false,true', 'only shown rows unticked');
  await page.fill('#find', 'zzz');
  ok(await page.isVisible('#noneShown'), 'says when nothing matches');
  await page.fill('#find', '');
  await page.click('#allOn');
  ok(await page.evaluate(() => S.rows.every(r => r.on)), 'tick all');
  await t.shot('long-lists.png');
  ok(!t.errors.length, 'no script errors ' + t.errors);
  await t.browser.close();
});
