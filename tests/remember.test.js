// what the page keeps between visits, and what it must never keep
const {KEY, ok, serve, csv, open, run} = require('./helpers');

const A = [['tt0000001', 'First Movie', 'Movie'], ['tt9000001', 'Invented Show', 'TV Series', 'Season 1'],
  ['tt0000002', 'Second Movie', 'Movie']];
const GROWN = [...A, ['tt0000003', 'Third Movie', 'Movie']];
const OTHER = [['tt0000004', 'Another', 'Movie'], ['tt0000005', 'List', 'Movie']];

run(async () => {
  const server = await serve('mock_aiostreams.py');
  const t = await open();
  const {page} = t;
  const stored = () => page.evaluate(() => JSON.stringify({...localStorage}));
  const load = async list => {
    await page.setInputFiles('#file', csv(list));
    await page.waitForFunction(n => document.querySelectorAll('#rows tr').length === n, list.length);
  };
  const name = () => page.inputValue('#name');

  ok(await page.isHidden('#remembered') && await stored() === '{}', 'nothing is kept on a first visit');
  await load(A);
  await t.connect(server.url, 'wrong-key-value');
  ok(!(await stored()).includes('server'), 'an address that did not connect is not kept');
  await t.connect(server.url);
  await page.fill('#name', 'My Order');
  await t.click('#build');
  let kept = await stored();
  ok(!kept.includes(KEY) && !kept.includes('wrong-key-value'), 'no key is stored: ' + kept);

  await page.reload();
  ok(await page.inputValue('#server') === server.url, 'the address comes back as typed');
  ok(await page.isChecked('#byKey') && await page.inputValue('#key') === '', 'the sign-in choice comes back, the key does not');
  ok(await page.isVisible('#remembered'), 'the page says what it remembers');
  await load(GROWN);
  ok(await name() === 'My Order', 'the same list, grown, gets its name back');
  await t.connect(server.url);
  ok(await page.textContent('#build') === 'Update playlist', 'and is ready to update');
  await load(OTHER);
  ok(await name() === 'My watch order' && await page.textContent('#build') === 'Create playlist',
    'a different list does not take that name');

  await page.fill('#name', 'My Order');
  t.answer = false;
  await t.click('#build');
  t.answer = true;
  const last = await page.evaluate(() => saved.imdb);
  ok(last.name === 'My Order' && !last.ids.includes('tt0000004'), 'a cancelled update changes nothing that is remembered');

  await page.click('#forget');
  ok(await stored() === '{}' && await page.inputValue('#server') === '' && await page.isHidden('#remembered'),
    'Forget clears it');

  await page.evaluate(() => rememberServer('https://host/stremio/abc/SECRET/manifest.json/jellyfin', 'quick'));
  ok(await stored() === '{}', 'an addon link with a password in it is not stored');
  const clean = await page.evaluate(() => baseUrl('https://me:hunter2@host/?token=x'));
  ok(clean === 'https://host/jellyfin', 'a password or query typed into the address is dropped: ' + clean);

  const blocked = await open();
  await blocked.page.addInitScript(() => Object.defineProperty(window, 'localStorage', {get() { throw new Error('blocked'); }}));
  await blocked.page.reload();
  await blocked.page.setInputFiles('#file', csv(A));
  await blocked.page.waitForSelector('#rows tr');
  const said = await blocked.connect(server.url);
  ok(/Connected/.test(said) && !blocked.errors.length, 'works with storage blocked: ' + said);
});
