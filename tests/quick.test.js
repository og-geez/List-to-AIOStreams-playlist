// Quick Connect sign-in on both servers. AIOMetadata also writes dashed IDs and drops movies it knows nothing about.
const {ok, serve, csv, open, run} = require('./helpers');

const LIST = [['tt0000001', 'A film', 'Movie'], ['tt0000086', 'No details', 'Movie'],
  ['tt9000001', 'A show', 'TV Series', 'Season 2 Ep. 1-3']];

async function walk(name, flag, path, expected) {
  const server = await serve('mock_aiostreams.py', flag);
  const t = await open(), {page} = t;
  await page.setInputFiles('#file', csv(LIST));
  await page.fill('#server', server.url + path);
  await page.click('#quick');
  await page.waitForSelector('#quickBox', {state: 'visible'});
  ok(await page.textContent('#quickCode') === '123456' && (await page.textContent('#quickHow')).includes(name), name + ': code and where to enter it');
  const said = await t.done();
  ok(said.startsWith('Signed in as Owner') && await page.isHidden('#quickBox'), name + ' signed in: ' + said);

  const checked = await t.click('#check');
  ok(checked.startsWith(expected.ready), name + ' check: ' + checked);
  await page.fill('#name', 'Order');
  const built = await t.click('#build');
  ok(await t.sizes() === expected.sizes, name + ' created: ' + built);
  const again = await t.click('#build');
  ok(again.startsWith('Updated') && await t.sizes() === expected.sizes, name + ' updated the same playlist: ' + again);

  const report = await page.evaluate(() => report());
  ok(!['test-secret', 'test-jellyfin-key', 'test-user'].some(x => report.includes(x)), name + ' report leaves out sign-in details');
  ok(!t.errors.length, name + ' no script errors ' + t.errors);
  await t.browser.close();
  return server;
}

run(async () => {
  await walk('AIOStreams', '--quick', '', {ready: '5 items ready', sizes: '[["Order",5]]'});
  const meta = await walk('AIOMetadata', '--aiometadata', '/jellyfin/test-user', {ready: '4 items ready', sizes: '[["Order",4]]'});

  const t = await open();
  await t.page.fill('#server', meta.url);
  ok(/ends in \/jellyfin\/ and your ID/.test(await t.click('#quick')), 'an address without an ID is explained');
  await t.browser.close();
});
