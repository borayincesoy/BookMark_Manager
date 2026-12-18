import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Library } from '../src/library.js';
import { createApp } from '../src/app.js';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const IMPORT_HTML = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<DL><p>
  <DT><H3>Bookmarks bar</H3>
  <DL><p>
    <DT><A HREF="https://github.com/?utm_campaign=export">GitHub (imported)</A>
    <DT><A HREF="https://developer.mozilla.org/en-US/">MDN Web Docs</A>
    <DT><A HREF="javascript:alert(1)">Bookmarklet</A>
  </DL><p>
  <DT><H3>Reading</H3>
  <DL><p>
    <DT><A HREF="https://news.ycombinator.com/">Hacker News</A>
  </DL><p>
</DL><p>`;

test('HTTP API covers the full bookmark workflow', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shelfmark-api-'));
  const filePath = path.join(dir, 'library.json');
  const store = Library.open(filePath);
  const app = createApp({ store, publicDir: path.join(rootDir, 'public') });

  await new Promise((resolve) => app.listen(0, '127.0.0.1', resolve));
  const { port } = app.address();
  const base = `http://127.0.0.1:${port}`;

  t.after(async () => {
    await new Promise((resolve) => app.close(resolve));
    fs.rmSync(dir, { recursive: true, force: true });
  });

  async function call(pathname, { method = 'GET', body } = {}) {
    const response = await fetch(`${base}${pathname}`, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
    const text = await response.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    return { response, text, json };
  }

  let github;
  let githubCopy;
  let mdn;
  let hackerNews;

  await t.test('serves the app shell and health check', async () => {
    const page = await fetch(`${base}/`);
    assert.equal(page.status, 200);
    assert.match(page.headers.get('content-type'), /text\/html/);
    assert.match(await page.text(), /<title>Shelfmark<\/title>/);
    assert.match(page.headers.get('content-security-policy'), /default-src 'self'/);

    const script = await fetch(`${base}/app.js`);
    assert.equal(script.status, 200);
    assert.match(script.headers.get('content-type'), /javascript/);

    const health = await call('/api/health');
    assert.equal(health.response.status, 200);
    assert.equal(health.json.ok, true);

    const library = await call('/api/library');
    assert.equal(library.response.status, 200);
    assert.deepEqual(library.json.bookmarks, []);
    assert.equal(library.json.stats.total, 0);

    const missing = await call('/api/not-a-route');
    assert.equal(missing.response.status, 404);
    assert.match(missing.json.error, /not found/i);
  });

  await t.test('creates, validates and edits bookmarks', async () => {
    const missingUrl = await call('/api/bookmarks', { method: 'POST', body: {} });
    assert.equal(missingUrl.response.status, 400);
    assert.match(missingUrl.json.error, /URL is required/);

    const unsafe = await call('/api/bookmarks', {
      method: 'POST',
      body: { url: 'javascript:alert(1)' }
    });
    assert.equal(unsafe.response.status, 400);
    assert.match(unsafe.json.error, /Only http and https/);

    const created = await call('/api/bookmarks', {
      method: 'POST',
      body: {
        url: 'github.com',
        title: 'GitHub',
        description: 'Code hosting and collaboration.',
        collection: 'Engineering',
        tags: 'code, daily',
        favorite: true
      }
    });
    assert.equal(created.response.status, 201);
    github = created.json.bookmark;
    assert.equal(github.url, 'https://github.com/');
    assert.deepEqual(github.tags, ['code', 'daily']);
    assert.equal(github.favorite, true);

    const copy = await call('/api/bookmarks', {
      method: 'POST',
      body: {
        url: 'https://www.github.com/?utm_source=newsletter',
        title: 'GitHub — copy',
        collection: 'Reading',
        tags: 'code'
      }
    });
    assert.equal(copy.response.status, 201);
    githubCopy = copy.json.bookmark;

    const edited = await call(`/api/bookmarks/${githubCopy.id}`, {
      method: 'PATCH',
      body: { title: 'GitHub — second copy', collection: 'Reading / Tech' }
    });
    assert.equal(edited.response.status, 200);
    assert.equal(edited.json.bookmark.title, 'GitHub — second copy');
    assert.equal(edited.json.bookmark.collection, 'Reading / Tech');
    assert.equal(edited.json.bookmark.favorite, false);

    const notFound = await call('/api/bookmarks/missing', {
      method: 'PATCH',
      body: { title: 'Nope' }
    });
    assert.equal(notFound.response.status, 404);

    const library = await call('/api/library');
    assert.equal(library.json.stats.total, 2);
    assert.equal(library.json.stats.favorites, 1);
    assert.ok(
      library.json.collections.some(
        (collection) => collection.name === 'Reading / Tech' && collection.count === 1
      )
    );
  });

  await t.test('detects duplicates with canonical URLs', async () => {
    const duplicates = await call('/api/duplicates');
    assert.equal(duplicates.response.status, 200);
    assert.equal(duplicates.json.groupCount, 1);
    assert.equal(duplicates.json.extraCount, 1);
    assert.equal(duplicates.json.groups[0].key, 'https://github.com/');
    assert.equal(duplicates.json.groups[0].suggestedId, github.id);
    assert.equal(duplicates.json.groups[0].bookmarks.length, 2);
  });

  await t.test('imports browser HTML in merge and skip modes', async () => {
    const merge = await call('/api/import', {
      method: 'POST',
      body: { content: IMPORT_HTML, filename: 'bookmarks.html', mode: 'merge' }
    });
    assert.equal(merge.response.status, 200);
    assert.equal(merge.json.format, 'html');
    assert.equal(merge.json.received, 4);
    assert.deepEqual(merge.json.report, {
      added: 2,
      updated: 1,
      unchanged: 0,
      skipped: 0,
      invalid: 1
    });

    const library = await call('/api/library');
    assert.equal(library.json.stats.total, 4);
    assert.equal(library.json.stats.duplicateGroups, 1);
    mdn = library.json.bookmarks.find((bookmark) => bookmark.title === 'MDN Web Docs');
    hackerNews = library.json.bookmarks.find((bookmark) => bookmark.title === 'Hacker News');
    assert.equal(mdn.collection, 'Unsorted');
    assert.equal(hackerNews.collection, 'Reading');

    const mergedGithub = library.json.bookmarks.find((bookmark) => bookmark.id === github.id);
    assert.equal(mergedGithub.title, 'GitHub (imported)');
    assert.equal(mergedGithub.description, 'Code hosting and collaboration.');
    assert.equal(mergedGithub.favorite, true);

    const skip = await call('/api/import', {
      method: 'POST',
      body: { content: IMPORT_HTML, filename: 'bookmarks.html', mode: 'skip' }
    });
    assert.equal(skip.response.status, 200);
    assert.deepEqual(skip.json.report, {
      added: 0,
      updated: 0,
      unchanged: 0,
      skipped: 3,
      invalid: 1
    });

    const again = await call('/api/import', {
      method: 'POST',
      body: { content: IMPORT_HTML, filename: 'bookmarks.html', mode: 'merge' }
    });
    assert.deepEqual(again.json.report, {
      added: 0,
      updated: 0,
      unchanged: 3,
      skipped: 0,
      invalid: 1
    });

    const missing = await call('/api/import', { method: 'POST', body: { filename: 'empty.html' } });
    assert.equal(missing.response.status, 400);

    const unknown = await call('/api/import', {
      method: 'POST',
      body: { content: '<p>Hello</p>', filename: 'page.html' }
    });
    assert.equal(unknown.response.status, 400);
    assert.match(unknown.json.error, /Could not recognize/);
  });

  await t.test('exports active bookmarks as HTML, JSON and CSV', async () => {
    const html = await call('/api/export?format=html');
    assert.equal(html.response.status, 200);
    assert.match(html.response.headers.get('content-type'), /text\/html/);
    assert.match(
      html.response.headers.get('content-disposition'),
      /attachment; filename="shelfmark-bookmarks-\d{4}-\d{2}-\d{2}\.html"/
    );
    assert.match(html.text, /NETSCAPE-Bookmark-file-1/);
    assert.match(html.text, /https:\/\/github\.com\//);
    assert.match(html.text, /https:\/\/developer\.mozilla\.org\/en-US\//);
    assert.match(html.text, /<H3>Reading<\/H3>/);

    const json = await call('/api/export?format=json');
    assert.equal(json.response.status, 200);
    assert.match(json.response.headers.get('content-disposition'), /\.json"$/);
    const backup = JSON.parse(json.text);
    assert.equal(backup.app, 'Shelfmark');
    assert.equal(backup.version, 1);
    assert.equal(backup.bookmarks.length, 4);
    assert.equal('deletedAt' in backup.bookmarks[0], false);
    const exportedGithub = backup.bookmarks.find((bookmark) => bookmark.id === github.id);
    assert.equal(exportedGithub.favorite, true);
    assert.equal(exportedGithub.description, 'Code hosting and collaboration.');

    const scopedHtml = await call('/api/export?format=html&collection=Reading');
    assert.ok(scopedHtml.text.includes('https://news.ycombinator.com/'));
    assert.ok(!scopedHtml.text.includes('developer.mozilla.org'));

    const csv = await call('/api/export.csv?collection=Reading');
    assert.equal(csv.response.status, 200);
    assert.match(csv.response.headers.get('content-type'), /text\/csv/);
    assert.match(csv.response.headers.get('content-disposition'), /shelfmark-bookmarks-reading\.csv"$/);
    assert.ok(csv.text.includes('Hacker News'));
    assert.ok(!csv.text.includes('MDN Web Docs'));
    assert.ok(csv.text.startsWith('"title","url"'));
  });

  await t.test('renames and deletes collections including nested folders', async () => {
    const renamed = await call('/api/collections/rename', {
      method: 'POST',
      body: { from: 'Reading', to: 'Reading / Tech' }
    });
    assert.equal(renamed.response.status, 200);
    assert.equal(renamed.json.updated, 2);

    const library = await call('/api/library');
    const names = library.json.collections.map((collection) => collection.name);
    assert.ok(names.includes('Reading / Tech'));
    assert.ok(names.includes('Reading / Tech / Tech'));
    assert.ok(!names.includes('Reading'));

    const bad = await call('/api/collections/rename', {
      method: 'POST',
      body: { from: 'Reading' }
    });
    assert.equal(bad.response.status, 400);

    const removed = await call('/api/collections?name=Reading%20%2F%20Tech', { method: 'DELETE' });
    assert.equal(removed.response.status, 200);
    assert.equal(removed.json.moved, 2);

    const protectedCollection = await call('/api/collections?name=Unsorted', { method: 'DELETE' });
    assert.equal(protectedCollection.response.status, 400);
    assert.match(protectedCollection.json.error, /cannot be deleted/);

    const after = await call('/api/library');
    assert.equal(after.json.stats.collections, 2);
    const unsorted = after.json.collections.find((collection) => collection.name === 'Unsorted');
    const engineering = after.json.collections.find((collection) => collection.name === 'Engineering');
    assert.equal(unsorted.count, 3);
    assert.equal(engineering.count, 1);
  });

  await t.test('moves bookmarks to trash, restores them and purges them safely', async () => {
    const trashed = await call(`/api/bookmarks/${mdn.id}`, { method: 'DELETE' });
    assert.equal(trashed.json.deleted, 1);

    let library = await call('/api/library');
    assert.equal(library.json.stats.total, 3);
    assert.equal(library.json.stats.trash, 1);

    let trash = await call('/api/trash');
    assert.equal(trash.json.bookmarks.length, 1);
    assert.equal(trash.json.bookmarks[0].id, mdn.id);
    assert.ok(trash.json.bookmarks[0].deletedAt);

    const restored = await call('/api/bookmarks/restore', {
      method: 'POST',
      body: { ids: [mdn.id] }
    });
    assert.equal(restored.json.restored, 1);
    assert.equal((await call('/api/library')).json.stats.total, 4);

    await call(`/api/bookmarks/${mdn.id}`, { method: 'DELETE' });
    const purged = await call(`/api/trash/${mdn.id}`, { method: 'DELETE' });
    assert.equal(purged.json.purged, 1);
    assert.equal((await call('/api/trash')).json.bookmarks.length, 0);

    const badBulk = await call('/api/bookmarks/bulk-delete', { method: 'POST', body: {} });
    assert.equal(badBulk.response.status, 400);

    const bulk = await call('/api/bookmarks/bulk-delete', {
      method: 'POST',
      body: { ids: [githubCopy.id, hackerNews.id] }
    });
    assert.equal(bulk.json.deleted, 2);

    const restoreOne = await call('/api/bookmarks/restore', {
      method: 'POST',
      body: { ids: [githubCopy.id] }
    });
    assert.equal(restoreOne.json.restored, 1);

    trash = await call('/api/trash');
    assert.equal(trash.json.bookmarks.length, 1);
    assert.equal(trash.json.bookmarks[0].id, hackerNews.id);

    const emptied = await call('/api/trash', { method: 'DELETE' });
    assert.equal(emptied.json.purged, 1);

    library = await call('/api/library');
    assert.equal(library.json.stats.total, 2);
    assert.equal(library.json.stats.trash, 0);
    assert.equal(library.json.bookmarks.every((bookmark) => bookmark.id !== mdn.id), true);
  });

  await t.test('persists changes to the data file', async () => {
    const reloaded = Library.open(filePath);
    assert.equal(reloaded.active().length, 2);
    assert.equal(reloaded.listTrash().length, 0);
    assert.ok(reloaded.active().some((bookmark) => bookmark.id === github.id));
    const backup = reloaded.snapshot().bookmarks.find((bookmark) => bookmark.id === github.id);
    assert.equal(backup.title, 'GitHub (imported)');
    assert.equal(backup.favorite, true);
  });

  await t.test('resets the library and persists the empty state', async () => {
    const reset = await call('/api/library', { method: 'DELETE' });
    assert.equal(reset.response.status, 200);
    assert.equal(reset.json.cleared, 2);

    const library = await call('/api/library');
    assert.deepEqual(library.json.bookmarks, []);
    assert.deepEqual(library.json.collections, []);
    assert.deepEqual(library.json.tags, []);
    assert.equal(library.json.stats.total, 0);
    assert.equal(library.json.stats.trash, 0);

    const reloaded = Library.open(filePath);
    assert.equal(reloaded.active().length, 0);
    assert.equal(reloaded.listTrash().length, 0);

    const again = await call('/api/library', { method: 'DELETE' });
    assert.equal(again.json.cleared, 0);
  });
});
