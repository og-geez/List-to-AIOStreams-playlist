# List to AIOStreams playlist

Turns an MDBList or IMDb list into a playlist on your own AIOStreams or
AIOMetadata server, in list order, including individual seasons and episodes.

It is one HTML file with no backend. Your browser talks directly to your server
and to MDBList.

**Status: early.** MDBList and IMDb imports have both worked on a real AIOStreams
server. That is one setup so far, so please report problems. AIOMetadata support
and Quick Connect are new: they have been tested against AIOMetadata 4.3.2's and
AIOStreams 2.39.3's server code with made-up metadata, not yet on a real server.

**Use it here:** https://og-geez.github.io/List-to-AIOStreams-playlist/

## Use

1. Open the link above in a browser such as Chrome or Safari, or download
   `index.html` and open that. A preview inside an app or of the file on GitHub
   will not run it.
2. Load a list, one of two ways:
   - **MDBList:** paste the list link and your free MDBList API key, then
     **Load list**.
   - **IMDb:** open your list, choose **Export**, and pick the CSV.
3. Check the preview. You can search it, show only flagged rows, tick or untick
   what is shown, and edit which seasons and episodes a show adds.
4. Connect to your server:
   - **With a key (AIOStreams):** enter the server address and Jellyfin API
     key, then **Connect**.
   - **With Quick Connect (AIOStreams or AIOMetadata):** enter the server
     address, then **Sign in with Quick Connect** and approve the code. No key or
     password goes into this page. In AIOStreams it is under **Save & Install**,
     **Jellyfin apps**. In AIOMetadata it is under **Jellyfin**, and the server
     address ends in `/jellyfin/` and your ID.
5. **Check against server** (reads only), then **Create or update playlist**.

If your server is on plain `http://` (not localhost), use the downloaded file,
not the link above; browsers block an `https://` page from reaching it.

## MDBList lists

Movies, shows, seasons and episodes are read in list rank order. A show adds
every aired episode unless you change its selection in the preview.

- MDBList numbers episodes as TMDB does. Where your server's episode title
  differs from the list's, the row is flagged so you can correct the number.
- Seasons and episodes name their show only by TMDB number, so the tool asks
  MDBList once per show for the IMDb number. This counts against your daily
  API limit.
- External lists (other sites' lists added to MDBList) are not supported.

## Picking seasons and episodes on IMDb

Write it in the list item's description on IMDb.

| Note | Adds |
| --- | --- |
| `Season 2` | all of season 2 |
| `Seasons 1-3` or `Seasons 1 to 3` | seasons 1, 2 and 3 |
| `Seasons 1, 2 and 4` | those seasons |
| `Season 1 Ep. 1-7` | episodes 1 to 7 |
| `Season 1 Ep. 2, 4, 6-8` | those episodes |
| `Season 1 Ep. 17-22 Season 2 Ep. 1-2` | both, in that order |
| no season mentioned | every aired episode, no specials |

Other text is ignored. Rows that were hard to read are flagged in the preview,
where you can correct the selection.

## Limits

- A playlist holds 1,000 items, so a longer list is saved as several, named
  `Name (part 1)`, `Name (part 2)` and so on. Running it again updates them by
  name, even if the list has since shrunk. Parts that are no longer needed are
  reported, not deleted.
- Each item appears once.
- A show your server returns an error for is skipped and named. If you then
  replace a playlist, you are asked first, because that show's episodes would be
  removed from it.
- **Restore previous contents** puts back what an update replaced, until you
  reload the page. It does not delete playlists the tool created.
- Single TV episodes in an **IMDb** list are not supported (MDBList ones are).
- It relies on the item ID format of AIOStreams and AIOMetadata, which is
  internal and could change.
- AIOStreams can't end a Quick Connect sign-in early. This page keeps it only
  until you close or reload it.
- On AIOMetadata, a movie your server has no details for is left out and
  reported. Its season and episode numbers depend on its metadata settings, so
  check the preview.

## Something went wrong?

Open **Debugger** at the bottom of the page and use **Copy report**. It removes
your API keys, server address and profile names, but includes your list's titles
and notes, so read it before posting.
