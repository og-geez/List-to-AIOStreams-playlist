# List to AIOStreams playlist

Turn an MDBList or IMDb list, such as a watch order, into a playlist on your own
AIOStreams or AIOMetadata server.

**[Open the tool](https://og-geez.github.io/List-to-AIOStreams-playlist/)**

- Keeps the list's order, including single seasons and episodes.
- Shows what will be added, and lets you edit it, before anything changes.
- Updates the same playlist when your list grows.
- One HTML file with no backend. Nothing to install.

**Status: early.** MDBList and IMDb imports, AIOStreams and AIOMetadata servers,
and Quick Connect on both have all worked with real data. That is still only a
few setups, so please report problems.

## What you need

- An AIOStreams or AIOMetadata server with its Jellyfin API turned on. A regular
  Jellyfin server is not supported.
- A list: an MDBList link and your free MDBList API key, or a CSV exported from
  IMDb.

## Quick start

1. **Open the tool** in your browser. If your server is on plain `http://` (and
   not on this computer), download `index.html` and open that file instead,
   because browsers stop an `https://` page from reaching it.
2. **Load your list.**
   - **IMDb file:** open your list on IMDb, choose **Export**, and pick the CSV.
   - **MDBList link:** paste the list link and your API key, then **Load list**.
3. **Check your list.** Untick anything you don't want, and change which
   seasons or episodes a show adds in the **Episodes** column (`all`, `2`,
   `1:1-7 2:3`).
4. **Connect to your server** ([two ways](#connecting)).
5. Press **Check against server**. This only reads, and marks in red anything it
   could not find.
6. Name your playlist and press **Create playlist** (or **Update playlist**).

A preview of the file inside an app or on GitHub will not run it.

## Connecting

| | Quick Connect | API key |
| --- | --- | --- |
| Works with | AIOStreams and AIOMetadata | AIOStreams |
| You paste into the tool | the server address | the server address and a key |
| Access it gets | the profile you pick when you approve | administrator |

**Quick Connect.** Enter the server address, choose **Quick Connect**, press **Sign in with Quick
Connect**, and approve the code it shows:

- AIOStreams: in the configuration page, **Save & Install**, then **Jellyfin
  apps**.
- AIOMetadata: in the configuration page, under **Jellyfin**. For this server the
  address ends in `/jellyfin/` and your ID.

**API key (AIOStreams).** In the configuration page, go to **Save & Install**,
**Jellyfin apps**, **API keys**. Add a key, save your configuration, then copy
it. Enter the server address, choose **API key**, paste it and press **Connect**.

## Choosing seasons and episodes on IMDb

Write it in the list item's description on IMDb, then export the list again. (You
can also edit the **Episodes** column in the tool, which does not change your
IMDb list.)

| Note | Adds |
| --- | --- |
| `Season 2` | all of season 2 |
| `Seasons 1-3` or `Seasons 1 to 3` | seasons 1, 2 and 3 |
| `Seasons 1, 2 and 4` | those seasons |
| `Season 1 Ep. 1-7` | episodes 1 to 7 |
| `Season 1 Ep. 2, 4, 6-8` | those episodes |
| `Season 1 Ep. 17-22 Season 2 Ep. 1-2` | both, in that order |
| no season mentioned | every aired episode, no specials |

Other text is ignored, including references such as "after Season 1". Codes such
as `S01E05` are not read. Rows that were hard to read are flagged in the preview.

## MDBList lists

Movies, shows, seasons and episodes are read in list rank order. A show adds
every aired episode unless you change its selection.

- MDBList numbers episodes as TMDB does. Where your server's episode title
  differs from the list's, the row is flagged so you can correct the number.
- Seasons and episodes name their show only by TMDB number, so the tool asks
  MDBList once per show for the IMDb number. This counts against your daily API
  limit.
- External lists (other sites' lists added to MDBList) are not supported.

## Updating and undoing

- To update a playlist, load the list again, connect, and pick the playlist in
  the **Playlist** box. If one matches the name in **Name for a new playlist**,
  it is picked for you. Updating **replaces** what is in it, and asks you first.
- **Restore previous contents** puts back what an update replaced, until you
  reload the page. It does not delete playlists the tool created.
- **Stop** halts a run. If a new playlist is left partly filled, press **Update
  playlist** to finish it.

## Your keys and data

- Your browser talks only to your server and, for MDBList lists, to MDBList.
  Each key goes only to the service it belongs to.
- Keys and sign-ins are not saved. Closing or reloading the page forgets them.
- Your browser remembers the last server address, MDBList link and playlist
  name, so you don't have to type them again. **Forget them** at the top of the
  page clears them. For an IMDb list it also keeps a few of the list's title
  numbers, so the name is only filled in for the same list.
- An AIOStreams API key has administrator access. Remove it in AIOStreams when
  you no longer need it, or use Quick Connect.
- AIOStreams can't end a Quick Connect sign-in early. This page only forgets it.

## Something went wrong?

| Message | What to do |
| --- | --- |
| This page is on https and your server is on http | Download `index.html` and open it from your computer. |
| The server answers, but the browser was not allowed to read the reply (CORS) | A reverse proxy or login page in front of your server is the usual cause. |
| Could not reach the server | Check the address, that the server is running, and that this device can reach it. |
| Server answered 401 or 403 | Check the API key, or sign in with Quick Connect again. |
| This is a preview inside an app | Save the file and open it in a browser. |
| Skipped because of a server error | Try again later. Updating now would remove those shows from the playlist. |
| Your server has no episode list for this show | Look the title up in the **Debugger** to see what your server knows about it. |

For anything else, open **Debugger** at the bottom of the page and use **Copy
report**. It removes your API keys, server address and profile names, but
includes your list's titles and notes, so read it before posting it in an
[issue](https://github.com/og-geez/List-to-AIOStreams-playlist/issues).

## Limits

- A playlist holds 1,000 items, so a longer list is saved as several, named
  `Name (part 1)`, `Name (part 2)` and so on. Running it again updates them by
  name, even if the list has since shrunk. Parts no longer needed are reported,
  not deleted.
- Each item appears once.
- A show your server returns an error for is skipped and named. If you then
  replace a playlist, you are asked first, because that show's episodes would be
  removed from it.
- Single TV episodes in an **IMDb** list are not supported (MDBList ones are).
- On AIOMetadata, a movie your server has no details for is left out and
  reported. Season and episode numbers depend on its metadata settings, so check
  the preview.
- The tool relies on the item ID format of AIOStreams and AIOMetadata, which is
  internal and could change.

## Development

The whole app is `index.html`; there is no build step. Browser tests that run
against stand-in servers are described in [tests/README.md](tests/README.md).

## License

[MIT](LICENSE)
