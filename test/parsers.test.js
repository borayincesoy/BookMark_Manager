import test from 'node:test';
import assert from 'node:assert/strict';
import { buildNetscapeHtml, decodeEntities, parseImport, parseNetscapeHtml } from '../src/parsers.js';

const CHROME_HTML = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<TITLE>Bookmarks</TITLE>
<H1>Bookmarks</H1>
<DL><p>
    <DT><H3 ADD_DATE="1700000000" PERSONAL_TOOLBAR_FOLDER="true">Bookmarks bar</H3>
    <DL><p>
        <DT><A HREF="https://example.com/a?x=1&amp;y=2" ADD_DATE="1700000000">Example &amp; Co</A>
        <DT><H3 ADD_DATE="1700000000">Reading</H3>
        <DL><p>
            <DT><A HREF="https://www.example.org/article/" ADD_DATE="1700000100">Article &lt;One&gt;</A>
            <DT><H3>Deep</H3>
            <DL><p>
                <DT><A HREF='https://deep.example.net/'>Deep link</A>
            </DL><p>
        </DL><p>
        <DT><A HREF="javascript:alert('hi')">Bookmarklet</A>
    </DL><p>
    <DT><H3>Other bookmarks</H3>
    <DL><p>
        <DT><A HREF="https://news.example.com/">News</A>
    </DL><p>
</DL><p>`;

const FIREFOX_HTML = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<TITLE>Bookmarks</TITLE>
<H1>Bookmarks Menu</H1>
<DL><p>
    <DT><H3 ADD_DATE="1700000000" LAST_MODIFIED="1700000000">Bookmarks Menu</H3>
    <DL><p>
        <DT><H3 ADD_DATE="1700000000">Recipes</H3>
        <DL><p>
            <DT><A HREF="https://recipes.example/soup" ADD_DATE="1700000000">Soup &amp; Bread</A>
        </DL><p>
    </DL><p>
    <DT><H3>Bookmarks Toolbar</H3>
    <DL><p>
        <DT><A HREF="https://toolbar.example/">Toolbar link</A>
    </DL><p>
</DL><p>`;

const CHROME_JSON = {
  checksum: 'abc123',
  roots: {
    bookmark_bar: {
      children: [
        {
          type: 'url',
          name: 'Chrome Link',
          url: 'https://example.com/chrome',
          date_added: '13350000000000000'
        },
        {
          type: 'folder',
          name: 'Work',
          children: [
            {
              type: 'url',
              name: 'Nested',
              url: 'https://nested.example.com/',
              date_added: '13350000000000000'
            }
          ]
        }
      ],
      type: 'folder',
      name: 'Bookmarks bar'
    },
    other: {
      children: [
        {
          type: 'folder',
          name: 'Reading',
          children: [
            { type: 'url', name: 'Read later', url: 'https://read.example.com/article' }
          ]
        }
      ],
      type: 'folder',
      name: 'Other bookmarks'
    },
    synced: { children: [], type: 'folder', name: 'Mobile bookmarks' }
  },
  version: 1
};

const FIREFOX_JSON = {
  guid: 'root________',
  title: '',
  index: 0,
  dateAdded: 1700000000000000,
  lastModified: 1700000000000000,
  id: 1,
  typeCode: 2,
  type: 'text/x-moz-place-container',
  root: 'placesRoot',
  children: [
    {
      guid: 'menu________',
      title: 'Bookmarks Menu',
      type: 'text/x-moz-place-container',
      children: [
        {
          title: 'Firefox Link',
          type: 'text/x-moz-place',
          uri: 'https://mozilla.org/',
          dateAdded: '1700000000000000'
        }
      ]
    },
    {
      guid: 'tags________',
      title: 'Tags',
      root: 'tags',
      type: 'text/x-moz-place-container',
      children: [
        {
          title: 'Tagged copy',
          type: 'text/x-moz-place',
          uri: 'https://tagged.example/'
        }
      ]
    },
    {
      guid: 'toolbar_____',
      title: 'Bookmarks Toolbar',
      type: 'text/x-moz-place-container',
      children: [
        {
          title: 'Toolbar Link',
          type: 'text/x-moz-place',
          uri: 'https://toolbar.example/',
          dateAdded: '1700000000000000'
        },
        {
          title: 'Docs',
          type: 'text/x-moz-place-container',
          children: [
            {
              title: 'Nested',
              type: 'text/x-moz-place',
              uri: 'https://nested.example/'
            }
          ]
        }
      ]
    }
  ]
};

test('decodeEntities handles named, decimal and hex entities', () => {
  assert.equal(decodeEntities('Tom &amp; Jerry &lt;3 &#39;quoted&#39; &#x2713; &nbsp;'), "Tom & Jerry <3 'quoted' ✓  ");
  assert.equal(decodeEntities('&unknown;'), '&unknown;');
});

test('parseNetscapeHtml reads Chrome exports with nested folders and dates', () => {
  const parsed = parseImport(CHROME_HTML, 'bookmarks.html');
  assert.equal(parsed.format, 'html');
  assert.equal(parsed.invalid, 1);
  assert.equal(parsed.bookmarks.length, 4);

  const [first, article, deep, news] = parsed.bookmarks;
  assert.equal(first.title, 'Example & Co');
  assert.equal(first.url, 'https://example.com/a?x=1&y=2');
  assert.equal(first.collection, 'Unsorted');
  assert.equal(first.createdAt, '2023-11-14T22:13:20.000Z');
  assert.equal(first.source, 'html');

  assert.equal(article.title, 'Article <One>');
  assert.equal(article.collection, 'Reading');
  assert.equal(deep.collection, 'Reading / Deep');
  assert.equal(deep.createdAt, null);
  assert.equal(news.collection, 'Unsorted');
  assert.equal(news.title, 'News');
});

test('parseNetscapeHtml reads Firefox exports and removes browser root folders', () => {
  const parsed = parseImport(FIREFOX_HTML, 'bookmarks.html');
  assert.equal(parsed.format, 'html');
  assert.equal(parsed.bookmarks.length, 2);
  assert.equal(parsed.bookmarks[0].title, 'Soup & Bread');
  assert.equal(parsed.bookmarks[0].collection, 'Recipes');
  assert.equal(parsed.bookmarks[1].collection, 'Unsorted');
});

test('parseImport reads a Chrome JSON backup', () => {
  const parsed = parseImport(JSON.stringify(CHROME_JSON), 'Bookmarks.json');
  assert.equal(parsed.format, 'chrome-json');
  assert.equal(parsed.invalid, 0);
  assert.equal(parsed.bookmarks.length, 3);
  assert.deepEqual(
    parsed.bookmarks.map((bookmark) => bookmark.collection),
    ['Unsorted', 'Work', 'Reading']
  );
  assert.equal(parsed.bookmarks[0].title, 'Chrome Link');
  assert.match(parsed.bookmarks[0].createdAt, /^2024-/);
  assert.equal(parsed.bookmarks[0].source, 'chrome');
});

test('parseImport reads a Firefox JSON backup and skips the tags container', () => {
  const parsed = parseImport(JSON.stringify(FIREFOX_JSON), 'bookmarks-2024.json');
  assert.equal(parsed.format, 'firefox-json');
  assert.equal(parsed.invalid, 0);
  assert.equal(parsed.bookmarks.length, 3);
  assert.deepEqual(
    parsed.bookmarks.map((bookmark) => bookmark.collection),
    ['Unsorted', 'Unsorted', 'Docs']
  );
  assert.equal(parsed.bookmarks.some((bookmark) => bookmark.url.includes('tagged.example')), false);
  assert.equal(parsed.bookmarks[0].title, 'Firefox Link');
  assert.equal(parsed.bookmarks[0].createdAt, '2023-11-14T22:13:20.000Z');
  assert.equal(parsed.bookmarks[0].source, 'firefox');
});

test('parseImport reads Shelfmark JSON backups with notes, tags and favorites', () => {
  const backup = {
    app: 'Shelfmark',
    version: 1,
    exportedAt: '2024-06-01T00:00:00.000Z',
    bookmarks: [
      {
        url: 'https://example.com/a',
        title: 'A & B',
        description: 'A useful note',
        collection: 'Reading / Design',
        tags: ['One', 'two'],
        favorite: true,
        createdAt: '2024-05-01T00:00:00.000Z',
        source: 'manual'
      },
      { url: 'javascript:alert(1)', title: 'Bad' }
    ]
  };
  const parsed = parseImport(JSON.stringify(backup));
  assert.equal(parsed.format, 'shelfmark-json');
  assert.equal(parsed.invalid, 1);
  assert.equal(parsed.bookmarks.length, 1);
  assert.equal(parsed.bookmarks[0].favorite, true);
  assert.equal(parsed.bookmarks[0].description, 'A useful note');
  assert.deepEqual(parsed.bookmarks[0].tags, ['One', 'two']);
  assert.equal(parsed.bookmarks[0].collection, 'Reading / Design');
  assert.equal(parsed.bookmarks[0].createdAt, '2024-05-01T00:00:00.000Z');
});

test('buildNetscapeHtml produces a browser-importable file that round-trips', () => {
  const source = [
    {
      url: 'https://example.com/a?x=1&y=2',
      title: 'A & B <tag>',
      collection: 'Reading / Design',
      createdAt: '2024-05-01T00:00:00.000Z'
    },
    {
      url: 'https://example.com/plain',
      title: 'Plain link',
      collection: 'Unsorted',
      createdAt: '2024-05-02T00:00:00.000Z'
    },
    {
      url: 'https://example.com/b',
      title: 'Top level folder link',
      collection: 'Reading',
      createdAt: '2024-05-03T00:00:00.000Z'
    }
  ];

  const html = buildNetscapeHtml(source);
  assert.match(html, /^<!DOCTYPE NETSCAPE-Bookmark-file-1>/);
  assert.match(html, /A &amp; B &lt;tag&gt;/);
  assert.match(html, /HREF="https:\/\/example\.com\/a\?x=1&amp;y=2"/);

  const parsed = parseImport(html, 'export.html');
  assert.equal(parsed.bookmarks.length, 3);
  const byTitle = new Map(parsed.bookmarks.map((bookmark) => [bookmark.title, bookmark]));
  assert.equal(byTitle.get('A & B <tag>').url, 'https://example.com/a?x=1&y=2');
  assert.equal(byTitle.get('A & B <tag>').collection, 'Reading / Design');
  assert.equal(byTitle.get('Plain link').collection, 'Unsorted');
  assert.equal(byTitle.get('Top level folder link').collection, 'Reading');
});

test('buildNetscapeHtml handles an empty library', () => {
  const html = buildNetscapeHtml([]);
  const parsed = parseNetscapeHtml(html);
  assert.equal(parsed.bookmarks.length, 0);
  assert.equal(parsed.invalid, 0);
});

test('parseImport rejects empty and unrecognized files', () => {
  assert.throws(() => parseImport(''), /empty/);
  assert.throws(() => parseImport('   \n  '), /empty/);
  assert.throws(() => parseImport('{not json'), /not valid/);
  assert.throws(() => parseImport('{"hello":"world"}'), /Unsupported JSON backup/);
  assert.throws(() => parseImport('[]'), /Unsupported JSON backup/);
  assert.throws(() => parseImport('<html><body><p>No links here</p></body></html>'), /Could not recognize/);
  assert.throws(() => parseImport('<DL><p></DL><p>'), /No bookmarks were found/);
});
