const fs = require('fs');
const {APP, ok, open, run} = require('./helpers');

run(async () => {
  const t = await open();
  const {page} = t;
  ok(!(await page.isVisible('#previewWarning')), 'no warning in a normal page');

  // what an app preview looks like: an about: page whose fetch cannot copy the timeout signal
  const preview = await t.browser.newPage();
  const html = fs.readFileSync(APP, 'utf8').replace('<!doctype html>', '');
  await preview.setContent('<script>window.fetch = async (url, options) => { structuredClone(options); };</script>' + html);
  ok(await preview.isVisible('#previewWarning'), 'warning shown in a preview');
  await preview.check('#srcMdb', {force: true});
  await preview.fill('#mdbUrl', 'https://mdblist.com/lists/a/b');
  await preview.fill('#mdbKey', 'made-up');
  await preview.click('#mdbLoad');
  await preview.waitForFunction(() => !S.busy);
  ok(/preview inside an app/.test(await preview.textContent('#status')), 'loading explains why it cannot work');
  await t.browser.close();
});
