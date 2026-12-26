// AIOMetadata: Quick Connect sign-in, dashed IDs, and movies the server has no details for
const {ok, serve, csv, open, run} = require('./helpers');

run(async () => {
  const server = await serve('mock_aiostreams.py', '--aiometadata');
  const t = await open(), {page} = t;
  await page.setInputFiles('#file', csv([['tt0000001', 'A film', 'Movie'], ['tt0000086', 'No details', 'Movie'],
    ['tt9000001', 'A show', 'TV Series', 'Season 2 Ep. 1-3']]));

  await page.fill('#server', server.url);
  ok(/Jellyfin server address/.test(await t.click('#quick')), 'an address without an ID is explained');

  await page.fill('#server', server.url + '/jellyfin/test-user');
  await page.click('#quick');
  await page.waitForSelector('#quickBox', {state: 'visible'});
  ok(await page.textContent('#quickCode') === '123456', 'the code is shown');
  const said = await t.done();
  ok(said.startsWith('Signed in as Owner') && await page.isHidden('#quickBox'), 'signed in: ' + said);

  const checked = await t.click('#check');
  ok(checked.startsWith('4 items ready') && /Rows with problems: 1/.test(checked), 'check: ' + checked);
  await page.fill('#name', 'Order');
  const built = await t.click('#build');
  ok(await t.sizes() === '[["Order",4]]', 'created: ' + built);
  const again = await t.click('#build');
  ok(again.startsWith('Updated') && await t.sizes() === '[["Order",4]]', 'updated the same playlist: ' + again);

  const report = await page.evaluate(() => report());
  ok(!['test-secret', 'test-jellyfin-key', 'test-user'].some(x => report.includes(x)), 'report leaves out sign-in details');
  ok(!t.errors.length, 'no script errors ' + t.errors);
  await t.browser.close();
});
