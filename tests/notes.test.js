const {ok, open, run} = require('./helpers');

// note, expected selection, whether a warning is expected
const NOTES = [
  ['', 'all', false],
  ['Season 2', '2', false],
  ['Seasons 1-3', '1 2 3', false],
  ['Season 2 through 4', '2 3 4', false],
  ['Seasons 1, 2 and 4', '1 2 4', false],
  ['Seasons 1 and 2', '1 2', false],
  ['Season 2 & 3', '2 3', false],
  ['Season1 Ep.5', '1:5', false],
  ['Season 1 Ep. 2, 4, 6-8', '1:2 1:4 1:6-8', false],
  ['Season 1 Ep. 1, 2, and 3', '1:1 1:2 1:3', false],
  ['Season 1 Ep. 1 to 3', '1:1-3', false],
  ['Season 1 Episodes 1 and 2', '1:1 1:2', false],
  ['Season 1 Ep. 9 and Season 2 Ep. 1', '1:9 2:1', false],
  ['Season 1 Ep. 1-7, 2014', '1:1-7', false],
  ['Season 1 \u2013 March 1946', '1', false],
  ['Season 1, 2', '1', true],
  ['Season 1 Ep. 1-3, Ep. 7', '1:1-3', true],
  ['Episodes 1-7 of Season 2', '2', true],
  ['Season 1 - Season 3', '1 3', true],
  ['Season 1 Ep. 1 + 2', '1:1', true],
  ['S01E05', 'all', true],
  ['Episodes 1-4', 'all', true],
  ['Take place after Loki Season 1 started the Multiverse Season 1 Ep. 1-5', '1:1-5', false],
  ['Continuation of What If...? S01E05 Season 1', '1', false],
  ['Take place after Loki Season 1 started the Multiverse Season 1 Ep. 6-8 Season 2 Ep. 4 Season 1 Ep. 9', '1:6-8 2:4 1:9', false],
  ['Season 1 finale and Season 2', '2', true],
  ['Season 1 Ep. 1-3 and S02E01', '1:1-3', true],
  ['Continuation of What If...? S01E05', 'all', true],
];

run(async () => {
  const {page, browser, errors} = await open();
  const read = await page.evaluate(notes => notes.map(([note]) => readNote(note)), NOTES);
  NOTES.forEach(([note, selection, warns], i) => ok(read[i].selection === selection && !!read[i].flags.length === warns,
    `note ${JSON.stringify(note)} -> ${read[i].selection}${read[i].flags.length ? ' (warns)' : ''}`));

  const ids = await page.evaluate(() => [itemId('movie', 'tt0000001'), itemId('series', 'tmdb:1403')]);
  ok(ids[0] === 'a11101000000000001ffffffff000000', 'movie item ID ' + ids[0]);
  ok(ids[1] === 'a1220200000000057bffffffff000000', 'series item ID from TMDB ' + ids[1]);

  const split = await page.evaluate(() => [[2500, 10], [999, 2], [600, 400, 1], [1]]
    .map(sizes => splitParts(sizes.map(n => Array(n).fill(0))).map(p => p.length).join()));
  ok(split.join('|') === '1000,1000,510|999,2|1000,1|1', 'splitting long lists: ' + split.join(' | '));
  ok(!errors.length, 'no script errors ' + errors);
  await browser.close();
});
