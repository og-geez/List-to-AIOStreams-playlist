# Tests

Browser tests for `index.html` against stand-in servers. Everything here is made
up: no real list, key or server is needed, and nothing leaves your computer.

Needs Node 18+ and Python 3.

```sh
cd tests
npm install
npx playwright install chromium   # first time only
npm test
```

| File | Covers |
| --- | --- |
| `notes.test.js` | IMDb note reading, item IDs, splitting long lists |
| `imdb.test.js` | CSV import, check, create, update, restore, report redaction, errors |
| `long-lists.test.js` | splitting into parts, Stop, partial failures, the preview table |
| `mdblist.test.js` | MDBList import, rank order, no CORS preflight |
| `preview.test.js` | the warning shown inside app previews |
| `remember.test.js` | what is kept between visits, and that keys never are |

`node run.js imdb` runs one file. Screenshots are written to `tests/.out/`.

Passing here does not prove it works with a real server. The stand-ins only
behave the way AIOStreams and MDBList are understood to behave.
