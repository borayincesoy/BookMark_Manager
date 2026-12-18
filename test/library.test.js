import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Library, normalizeCollection, normalizeTags } from '../src/library.js';
import { seedDemo } from '../scripts/seed-demo.js';

function makeLibrary() {
  return new Library();
}

test('normalizeCollection cleans names and keeps nested paths', () => {
  assert.equal(normalizeCollection(''), 'Unsorted');
  assert.equal(normalizeCollection('   '), 'Unsorted');
  assert.equal(normalizeCollection(' / / '), 'Unsorted');
  assert.equal(normalizeCollection('  Work  /  APIs  '), 'Work / APIs');
  assert.equal(normalizeCollection('Reading//Design/'), 'Reading / Design');
});

test('normalizeTags lowercases, strips hashes and removes duplicates', () => {
  assert.deepEqual(normalizeTags('#Design, reading, DESIGN,  #css  tricks ,'), [
    'design',
    'reading',
    'css tricks'
  ]);
  assert.deepEqual(normalizeTags(''), []);
  assert.deepEqual(normalizeTags(['One', 'one', 'TWO']), ['one', 'two']);
});

test('create applies defaults and validates URLs', () => {
  const library = makeLibrary();
  const bookmark = library.create({
    url: 'example.com',
    title: '   ',
    collection: '',
    tags: '#Design, reading, DESIGN',
    description: '  A short note.  '
  });

  assert.match(bookmark.id, /^[0-9a-f-]{36}$/);
  assert.equal(bookmark.url, 'https://example.com/');
  assert.equal(bookmark.title, 'example.com');
  assert.equal(bookmark.collection, 'Unsorted');
  assert.deepEqual(bookmark.tags, ['design', 'reading']);
  assert.equal(bookmark.description, 'A short note.');
  assert.equal(bookmark.favorite, false);
  assert.equal(bookmark.source, 'manual');
  assert.equal(bookmark.deletedAt, null);
  assert.ok(Date.parse(bookmark.createdAt));
  assert.ok(Date.parse(bookmark.updatedAt));
});

test('create rejects non-http links', () => {
  const library = makeLibrary();
  assert.throws(() => library.create({ url: 'javascript:alert(1)' }), /Only http and https/);
  assert.throws(() => library.create({ url: 'mailto:hey@example.com' }), /Only http and https/);
  assert.throws(() => library.create({}), /URL is required/);
  assert.equal(library.active().length, 0);
});

test('update edits fields and returns 404 for unknown bookmarks', () => {
  const library = makeLibrary();
  const bookmark = library.create({ url: 'https://example.com', title: 'Example' });
  const updated = library.update(bookmark.id, {
    url: 'example.org/docs#intro',
    title: 'Example Docs',
    collection: 'Work / APIs',
    tags: 'docs, api',
    description: 'Reference',
    favorite: true
  });

  assert.equal(updated.id, bookmark.id);
  assert.equal(updated.url, 'https://example.org/docs#intro');
  assert.equal(updated.title, 'Example Docs');
  assert.equal(updated.collection, 'Work / APIs');
  assert.deepEqual(updated.tags, ['docs', 'api']);
  assert.equal(updated.description, 'Reference');
  assert.equal(updated.favorite, true);
  assert.equal(updated.createdAt, bookmark.createdAt);

  assert.throws(
    () => library.update('missing-id', { title: 'Nope' }),
    (error) => error.status === 404
  );
});

test('soft delete, restore, purge and empty trash keep the library consistent', () => {
  const library = makeLibrary();
  const a = library.create({ url: 'https://a.example/' });
  const b = library.create({ url: 'https://b.example/' });
  const c = library.create({ url: 'https://c.example/' });

  assert.deepEqual(library.softDelete([a.id, a.id, 'unknown']), { deleted: 1, ids: [a.id] });
  assert.equal(library.list().length, 2);
  assert.equal(library.listTrash().length, 1);
  assert.equal(library.listTrash()[0].id, a.id);
  assert.equal(library.stats().trash, 1);

  assert.deepEqual(library.restore([a.id, b.id]), { restored: 1 });
  assert.equal(library.list().length, 3);
  assert.equal(library.listTrash().length, 0);

  library.softDelete([a.id, b.id]);
  assert.deepEqual(library.purge([a.id, c.id]), { purged: 1 });
  assert.equal(library.listTrash().length, 1);
  assert.equal(library.list().length, 1);
  assert.equal(library.list()[0].id === c.id, true);

  assert.deepEqual(library.emptyTrash(), { purged: 1 });
  assert.equal(library.listTrash().length, 0);
  assert.equal(library.active().length, 1);
});

test('reset removes active bookmarks and trashed items', () => {
  const library = makeLibrary();
  const first = library.create({ url: 'https://one.example/', collection: 'Work' });
  library.create({ url: 'https://two.example/', tags: ['docs'] });
  const third = library.create({ url: 'https://three.example/' });
  library.softDelete([first.id, third.id]);

  assert.deepEqual(library.reset(), { cleared: 3 });
  assert.equal(library.active().length, 0);
  assert.equal(library.listTrash().length, 0);
  const snapshot = library.snapshot();
  assert.deepEqual(snapshot.bookmarks, []);
  assert.deepEqual(snapshot.collections, []);
  assert.deepEqual(snapshot.tags, []);
  assert.equal(snapshot.stats.total, 0);
  assert.equal(snapshot.stats.trash, 0);
  assert.deepEqual(library.reset(), { cleared: 0 });
});

test('duplicate finder groups canonical URLs and suggests the most complete copy', () => {
  const library = makeLibrary();
  const plain = library.create({
    url: 'https://www.example.com/blog/?utm_source=newsletter&utm_medium=email#top',
    title: 'Blog',
    collection: 'Reading'
  });
  const rich = library.create({
    url: 'https://example.com/blog',
    title: 'Example Blog',
    description: 'My favorite articles',
    tags: ['reading', 'design'],
    collection: 'Design',
    favorite: true
  });
  library.create({ url: 'https://example.com/blog?page=2', title: 'Page 2' });
  library.create({ url: 'https://example.org/blog', title: 'Other site' });

  const groups = library.getDuplicates();
  assert.equal(groups.length, 1);
  assert.equal(groups[0].key, 'https://example.com/blog');
  assert.equal(groups[0].suggestedId, rich.id);
  assert.deepEqual(
    groups[0].bookmarks.map((bookmark) => bookmark.id).sort(),
    [plain.id, rich.id].sort()
  );

  const stats = library.stats();
  assert.equal(stats.duplicateGroups, 1);
  assert.equal(stats.duplicateExtras, 1);
  assert.equal(stats.total, 4);

  // Trashed copies are not part of duplicate detection.
  library.softDelete([rich.id]);
  const afterTrash = library.getDuplicates();
  assert.equal(afterTrash.length, 0);
  assert.equal(library.stats().duplicateExtras, 0);
});

test('duplicate suggestions prefer favorites, notes, tags and older bookmarks', () => {
  const library = makeLibrary();
  const older = library.create({
    url: 'https://example.com/same',
    title: 'Same Page',
    createdAt: '2024-01-01T00:00:00.000Z'
  });
  const favorite = library.create({
    url: 'https://www.example.com/same/',
    title: 'Same Page',
    favorite: true,
    createdAt: '2024-06-01T00:00:00.000Z'
  });

  assert.equal(library.getDuplicates()[0].suggestedId, favorite.id);

  library.update(favorite.id, { favorite: false });
  // With equal scores, the older bookmark wins.
  assert.equal(library.getDuplicates()[0].suggestedId, older.id);
});

test('importRecords merges by canonical URL and preserves personal metadata', () => {
  const library = makeLibrary();
  const existing = library.create({
    url: 'https://example.com/post',
    title: 'Old title',
    description: 'My personal note',
    collection: 'Reading',
    tags: ['reading', 'favorite-topic'],
    favorite: true
  });

  const report = library.importRecords(
    [
      {
        url: 'https://www.example.com/post/?utm_source=export',
        title: 'New title',
        description: '',
        collection: 'Imported folder',
        tags: ['new-tag']
      },
      {
        url: 'https://fresh.example.com/article',
        title: 'Fresh article',
        collection: 'Reading / Design',
        tags: 'design, reading',
        createdAt: '2024-03-04T05:06:07.000Z',
        source: 'chrome'
      },
      {
        url: 'https://example.com/post?utm_campaign=second',
        title: 'New title',
        collection: 'Imported folder'
      },
      { url: 'ftp://files.example.com/archive.zip', title: 'Ignored' }
    ],
    { mode: 'merge' }
  );

  assert.deepEqual(report, { added: 1, updated: 1, unchanged: 1, skipped: 0, invalid: 1 });
  assert.equal(library.active().length, 2);

  const merged = library.findActive(existing.id);
  assert.equal(merged.title, 'New title');
  assert.equal(merged.collection, 'Imported folder');
  assert.deepEqual(merged.tags, ['reading', 'favorite-topic', 'new-tag']);
  assert.equal(merged.description, 'My personal note');
  assert.equal(merged.favorite, true);
  assert.equal(merged.url, 'https://example.com/post');
  assert.equal(merged.createdAt, existing.createdAt);

  const fresh = library.active().find((bookmark) => bookmark.id !== existing.id);
  assert.equal(fresh.title, 'Fresh article');
  assert.equal(fresh.collection, 'Reading / Design');
  assert.deepEqual(fresh.tags, ['design', 'reading']);
  assert.equal(fresh.favorite, false);
  assert.equal(fresh.source, 'chrome');
  assert.equal(fresh.createdAt, '2024-03-04T05:06:07.000Z');
});

test('importRecords skip mode leaves existing bookmarks untouched', () => {
  const library = makeLibrary();
  const existing = library.create({
    url: 'https://example.com/post',
    title: 'Keep me',
    collection: 'Reading'
  });

  const report = library.importRecords(
    [
      { url: 'https://www.example.com/post/?utm_source=export', title: 'Replace me', collection: 'Other' },
      { url: 'https://new.example.com/', title: 'New one', collection: 'Work' }
    ],
    { mode: 'skip' }
  );

  assert.deepEqual(report, { added: 1, updated: 0, unchanged: 0, skipped: 1, invalid: 0 });
  assert.equal(library.findActive(existing.id).title, 'Keep me');
  assert.equal(library.findActive(existing.id).collection, 'Reading');
  assert.equal(library.active().length, 2);
  assert.throws(() => library.importRecords([], { mode: 'replace' }), /Import mode/);
});

test('importRecords restores favorites from a Shelfmark backup', () => {
  const library = makeLibrary();
  const report = library.importRecords([
    {
      url: 'https://example.com/favorite',
      title: 'Favorite',
      tags: ['keep'],
      favorite: true,
      source: 'manual'
    }
  ]);
  assert.equal(report.added, 1);
  const saved = library.active()[0];
  assert.equal(saved.favorite, true);
  assert.deepEqual(saved.tags, ['keep']);
});

test('renameCollection updates nested collections and deleteCollection moves links to Unsorted', () => {
  const library = makeLibrary();
  const work = library.create({ url: 'https://work.example/', collection: 'Work' });
  const api = library.create({ url: 'https://api.example/', collection: 'Work / APIs' });
  const workshop = library.create({ url: 'https://workshop.example/', collection: 'Workshop' });

  assert.deepEqual(library.renameCollection('Work', 'Job'), { updated: 2 });
  assert.equal(library.findActive(work.id).collection, 'Job');
  assert.equal(library.findActive(api.id).collection, 'Job / APIs');
  assert.equal(library.findActive(workshop.id).collection, 'Workshop');
  assert.deepEqual(library.renameCollection('Job', 'Job'), { updated: 0 });

  assert.deepEqual(library.deleteCollection('Job'), { moved: 2 });
  assert.equal(library.findActive(work.id).collection, 'Unsorted');
  assert.equal(library.findActive(api.id).collection, 'Unsorted');
  assert.equal(library.findActive(workshop.id).collection, 'Workshop');
  assert.throws(() => library.deleteCollection('Unsorted'), /cannot be deleted/);
});

test('snapshot returns sorted collections, tags and accurate stats', () => {
  const library = makeLibrary();
  library.create({
    url: 'https://one.example/',
    collection: 'Design',
    tags: ['css', 'ux'],
    favorite: true
  });
  library.create({ url: 'https://two.example/', collection: 'Design', tags: ['css'] });
  library.create({ url: 'https://three.example/', collection: 'Reading', tags: ['ux'] });
  const trashed = library.create({ url: 'https://four.example/', collection: 'Archive' });
  library.softDelete([trashed.id]);

  const snapshot = library.snapshot();
  assert.equal(snapshot.bookmarks.length, 3);
  assert.deepEqual(snapshot.collections, [
    { name: 'Design', count: 2 },
    { name: 'Reading', count: 1 }
  ]);
  assert.deepEqual(snapshot.tags, [
    { name: 'css', count: 2 },
    { name: 'ux', count: 2 }
  ]);
  assert.deepEqual(snapshot.stats, {
    total: 3,
    favorites: 1,
    collections: 2,
    tags: 2,
    duplicateGroups: 0,
    duplicateExtras: 0,
    trash: 1
  });
});

test('Library.open persists data atomically and reloads it', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shelfmark-test-'));
  const filePath = path.join(dir, 'nested', 'library.json');

  try {
    const first = Library.open(filePath);
    assert.equal(fs.existsSync(filePath), true);
    const saved = first.create({
      url: 'https://persisted.example/',
      title: 'Persisted',
      tags: 'one, two',
      favorite: true,
      collection: 'Work'
    });
    first.create({ url: 'https://trashed.example/', title: 'Trashed' });
    const trashed = first.active().find((bookmark) => bookmark.title === 'Trashed');
    first.softDelete([trashed.id]);

    const onDisk = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    assert.equal(onDisk.version, 1);
    assert.equal(onDisk.bookmarks.length, 2);
    assert.equal(fs.existsSync(`${filePath}.tmp`), false);

    const second = Library.open(filePath);
    assert.equal(second.active().length, 1);
    assert.equal(second.listTrash().length, 1);
    const reloaded = second.findActive(saved.id);
    assert.equal(reloaded.title, 'Persisted');
    assert.equal(reloaded.favorite, true);
    assert.deepEqual(reloaded.tags, ['one', 'two']);
    assert.equal(reloaded.collection, 'Work');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('seedDemo creates a populated library with duplicate examples', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shelfmark-demo-'));
  const filePath = path.join(dir, 'demo.json');

  try {
    const result = seedDemo(filePath);
    assert.equal(result.count, 15);
    const library = Library.open(filePath);
    const snapshot = library.snapshot();
    assert.equal(snapshot.stats.total, 15);
    assert.equal(snapshot.stats.duplicateGroups, 2);
    assert.equal(snapshot.stats.duplicateExtras, 2);
    assert.ok(snapshot.stats.collections >= 6);
    assert.ok(snapshot.stats.favorites >= 2);
    assert.equal(snapshot.collections.some((collection) => collection.name.startsWith('Bookmarks')), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
