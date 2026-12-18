# Shelfmark

A small bookmark manager that runs on your computer. I built it to clean up my browser bookmarks: import them, put them into collections, find duplicates and export them again. Everything is saved to one JSON file, and the app has no runtime dependencies.

![Shelfmark](docs/screenshot.png)

[![Node.js](https://img.shields.io/badge/Node.js-20%2B-163b32?style=flat-square&logo=node.js&logoColor=white)](#running-it)
[![Tests](https://img.shields.io/badge/tests-42%20passing-2d7a5b?style=flat-square)](#tests)
[![License](https://img.shields.io/badge/license-MIT-6d766f?style=flat-square)](LICENSE)

## Features

### Importing

- Reads HTML exports and JSON backups from Chrome, Edge, Brave and Firefox.
- Also imports Shelfmark's own JSON backups, so collections, tags, notes and favorites survive a round trip.
- Browser root folders like "Bookmarks bar" or "Mobile bookmarks" are dropped from collection names. A folder inside "Bookmarks bar" called "Reading" becomes the collection `Reading`.
- Keeps the original bookmark dates when the file has valid ones.
- Skips unsafe links such as `javascript:` bookmarklets and reports how many were ignored. Only `http` and `https` links are stored.

### Import modes

Importing the same export again does not create duplicates. Shelfmark matches links by their canonical URL.

| Mode | New link | Link that already exists |
| --- | --- | --- |
| **Merge & refresh** | Added | Title and collection are updated. Empty notes do not overwrite your notes. Tags are merged. Favorites and notes are kept. |
| **Skip existing** | Added | Left exactly as it is. |

After an import you get a small report: added, updated, unchanged, skipped and ignored. Importing the same file twice usually gives zero new links and zero changes.

### Duplicate finder

The duplicate finder groups active bookmarks that point to the same page after normalizing the URL:

- `www.` is ignored.
- Trailing slashes and `#fragments` are ignored.
- Tracking parameters are ignored: `utm_*`, `fbclid`, `gclid`, `dclid`, `msclkid`, `mc_cid`, `mc_eid`, `igshid`, `yclid`, `_hsenc`, `_hsmi`, `mkt_tok`.
- Query parameter order is ignored.
- Default ports and scheme/host casing are normalized.

Different pages stay separate, so `/blog` and `/blog?page=2` are not treated as duplicates. Shelfmark suggests one copy to keep: favorites, notes, tags and manual edits raise the score, and the older copy wins a tie. You can remove the suggested extras in one click, or delete any single copy. Deletions go to the trash first and show an **Undo** action.

![Duplicate finder](docs/duplicates.png)

### Organizing

- Collections can be nested. Type `Reading / Design` or `Reading/Design` in the collection field.
- The sidebar shows collections as a folder tree. The Collections card and sidebar item open a folder overview. Inside a collection you get its subfolders, a breadcrumb path and the bookmarks in that folder and its children.
- Rename a collection and its nested folders stay intact. Delete a collection and its bookmarks move to `Unsorted`.
- Tags, notes and favorites on every bookmark.
- Search looks in titles, URLs, notes, collections and tags. Every search word has to match.
- Sort by newest, oldest, recently edited or title, and switch between grid and list layouts.
- Bookmarks load 60 at a time with a **Show more** button, so big libraries do not freeze the page.
- Add bookmarks by hand and edit every field later.
- **Trash:** deleting a bookmark moves it to the trash. You can restore it, delete one item permanently or empty the whole bin.
- **Reset library:** a button in the sidebar footer clears every bookmark, collection, tag and trashed item after a confirmation. Useful when you want to start fresh or clear personal data before sharing a copy of the project.
- Works on small screens too; the sidebar slides out on mobile.

### Export

| Format | What you get |
| --- | --- |
| **HTML** | A Netscape bookmark file that browsers can import. Folder paths become nested folders. |
| **JSON** | A Shelfmark backup with notes, tags, favorites and timestamps. |
| **CSV** | UTF-8 spreadsheet with a BOM, so Excel opens it without broken characters. |

While a collection is open, HTML, JSON and CSV exports only include that collection and its nested folders.

### Small things

- Press `/` or `Ctrl/Cmd + K` to focus the search box.
- Modals use the native `<dialog>` element, close on Escape and on a backdrop click.
- Favicons come from Google's favicon service. When it is offline or blocked, the app shows a letter tile instead.
- The layout respects the reduced motion setting, has visible focus rings and labels its icon buttons.
- Every view has an empty state, and there is a clear error message if the server cannot be reached.

![Import dialog](docs/import.png)

## Running it

You need **Node.js 20 or newer**. There are no runtime dependencies, so there is nothing to install or build.

```bash
node server.js
```

Or use `npm start`. Then open [http://localhost:3000](http://localhost:3000). Your library is saved to `data/library.json`.

### Demo mode

If you want to see the app with data first:

```bash
npm run demo
```

Demo mode starts with 15 sample bookmarks, six collections and two duplicate groups. It rebuilds `data/demo-library.json` on every start. To keep your changes between demo runs:

```bash
node server.js --demo --keep-demo-changes
```

### Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port |
| `HOST` | `127.0.0.1` | Bind address. Only use `0.0.0.0` on a network you trust. |
| `DATA_FILE` | `data/library.json` | Path to the JSON data file |

There is no login screen. Keep the default loopback host unless you put an authenticating proxy in front.

## Importing from a browser

### Chrome, Edge or Brave

1. Open the bookmark manager: `chrome://bookmarks`, `edge://bookmarks` or `brave://bookmarks`.
2. Open the browser menu and choose **Export bookmarks**.
3. In Shelfmark, click **Import**, drop the `.html` file (or the raw `Bookmarks` JSON backup), pick a mode and import.

### Firefox

1. Open **Bookmarks → Manage bookmarks** (or press `Ctrl + Shift + O`).
2. Choose **Import and Backup → Export Bookmarks to HTML**.
3. Import the `.html` file in Shelfmark. JSON backups from **Backup…** also work.

### What happens to folders?

Each folder path becomes a collection with `/` between levels. For example, a bookmark in `Bookmarks bar → Work → APIs` ends up in `Work / APIs`. Links directly at the browser root go to `Unsorted`. The import report shows skipped or ignored links, so nothing disappears quietly.

## API

All request and response bodies are JSON unless noted. Errors look like `{ "error": "message" }`.

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Service check |
| `GET` | `/api/library` | Active bookmarks, collections, tags and stats |
| `DELETE` | `/api/library` | Reset the library: remove every bookmark, including trashed ones |
| `GET` | `/api/duplicates` | Duplicate groups with a suggested keeper |
| `GET` | `/api/trash` | Bookmarks in the trash |
| `POST` | `/api/bookmarks` | Create a bookmark |
| `PATCH` / `PUT` | `/api/bookmarks/:id` | Update fields of an active bookmark |
| `DELETE` | `/api/bookmarks/:id` | Move one bookmark to the trash |
| `POST` | `/api/bookmarks/bulk-delete` | Move several bookmarks to the trash: `{ "ids": [...] }` |
| `POST` | `/api/bookmarks/restore` | Restore from trash: `{ "ids": [...] }` |
| `DELETE` | `/api/trash/:id` | Permanently delete one trashed bookmark |
| `DELETE` | `/api/trash` | Empty the trash |
| `POST` | `/api/import` | Import a file: `{ "content": "...", "filename": "bookmarks.html", "mode": "merge" \| "skip" }` |
| `GET` | `/api/export?format=html&collection=Reading` | Download HTML or JSON (omit `collection` for everything) |
| `GET` | `/api/export.csv?collection=Reading` | Download CSV |
| `POST` | `/api/collections/rename` | Rename a collection and its nested folders: `{ "from": "...", "to": "..." }` |
| `DELETE` | `/api/collections?name=Reading` | Move a collection and its nested folders to `Unsorted` |

Example:

```bash
curl -X POST http://localhost:3000/api/bookmarks \
  -H "Content-Type: application/json" \
  -d '{"url":"https://nodejs.org/docs/latest/api/","title":"Node.js Documentation","collection":"Engineering","tags":"docs, node","favorite":true}'
```

## Tests

```bash
npm test
```

The suite uses the `node:test` runner that comes with Node and has 42 tests:

- URL normalization, unsafe protocol rejection and duplicate keys.
- Chrome and Firefox HTML exports, including nested folders, HTML entities, timestamps and bookmarklets.
- Chrome JSON, Firefox JSON and Shelfmark JSON backups.
- HTML export escaping and importing the file back.
- Library CRUD, soft delete/restore/purge, full library reset, duplicate keeper scoring, merge and skip imports, collection rename/delete and atomic file persistence.
- One HTTP test runs the full workflow against a real server: static assets, validation errors, duplicates, import modes, scoped exports, collection operations, trash lifecycle and persistence after reload.

GitHub Actions runs the same tests on Node.js 20, 22 and 24 (`.github/workflows/ci.yml`).

## How it is built

Shelfmark is one Node.js process. It serves a JSON API and a static web app that runs in the browser.

```text
Browser
  └─ public/ (HTML + CSS + plain ES modules)
        │  fetch /api/*
        ▼
src/app.js  ── HTTP routing, static files, security headers, body limits
        │
        ▼
src/library.js  ── collections, tags, trash, duplicates, import/export rules
        │                         │
        │                         ├─ src/url.js      URL validation + canonical keys
        │                         └─ src/parsers.js  Netscape HTML, Chrome JSON,
        │                                            Firefox JSON, Shelfmark JSON,
        │                                            HTML export builder
        ▼
data/library.json  ── atomic write (temp file + rename)
```

A few notes on the code:

- **No runtime dependencies.** Only the Node.js standard library and browser APIs are used. Nothing to install, no bundler, no build step.
- **Domain logic is separate from HTTP.** `Library` can run fully in memory (no file path) or save through atomic writes, which makes the core easy to test.
- **Sync by URL identity.** Imports never rely on titles or array order. Canonical URL keys decide whether a link is new, refreshed or unchanged.
- **Soft deletes.** Every delete can be undone until the trash is emptied, including bulk removal of duplicates. The UI pairs this with an Undo toast.
- **Validation at the boundary.** Only `http` and `https` URLs are accepted; bad URLs return HTTP 400 with an error message. Unsafe links in an import are counted, not stored.
- **Safe output.** User text is escaped in the UI, JSON is sent with `no-store`, and exported HTML escapes titles and URLs. The CSP blocks scripts from other sites; only fonts and favicons come from outside.
- **Static server limits.** Paths are confined to `public/`, unknown API routes return JSON 404s and request bodies are capped at 25 MB.

### Project structure

```text
shelfmark/
├─ public/
│  ├─ index.html        App shell, dialogs and modal forms
│  ├─ styles.css        Full responsive design system and animations
│  ├─ app.js            State, rendering, API client and interactions
│  └─ favicon.svg
├─ src/
│  ├─ app.js            HTTP server, routes, export endpoints, static files
│  ├─ library.js        Bookmark domain model and persistence
│  ├─ parsers.js        Import parsers and Netscape HTML export builder
│  ├─ url.js            URL validation and canonicalization
│  └─ errors.js         Typed application errors
├─ scripts/
│  └─ seed-demo.js      Sample library generator
├─ test/
│  ├─ url.test.js       URL rules and duplicate keys
│  ├─ parsers.test.js   Chrome and Firefox HTML and JSON parsing
│  ├─ library.test.js   CRUD, merge logic, duplicates, trash, persistence
│  └─ api.test.js       Full HTTP workflow against a real server
├─ docs/                README screenshots
├─ server.js            Entry point and graceful shutdown
└─ package.json
```

## Notes and limits

- **For one person on one computer.** The JSON file store is fine for a personal library and easy to inspect or back up. For very large libraries or several writers, `Library` should move to SQLite behind the same API.
- **Sync with the browser through export and import.** Browsers do not expose live bookmark folders to a local web app without an extension. Export again and import the new file to sync. Duplicate URLs are merged instead of added again.
- **Duplicates are matched by URL, not page content.** Two different URLs with the same content are not flagged, and two URLs that differ by meaningful query parameters stay separate.
- **Favicons need network access.** When Google's favicon endpoint is not reachable, you get the letter tile instead. No bookmark data is sent there; only the domain name is used in the image URL.
- **No authentication.** Keep `HOST` on `127.0.0.1` unless an authenticating reverse proxy sits in front.

### Ideas for later

- [ ] Browser extension that sends new tabs straight to Shelfmark.
- [ ] Tag rename and merge.
- [ ] Fuzzy title matching for almost duplicate pages on different URLs.
- [ ] Optional SQLite storage backend for 50k+ bookmarks.
- [ ] Saved searches and a "recently added" dashboard block.
- [ ] JSON import and export by dropping files from cloud backup tools.

## License

MIT © Shelfmark contributors. See [LICENSE](LICENSE).
