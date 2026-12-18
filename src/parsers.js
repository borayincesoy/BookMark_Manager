import { normalizeUrl, hostnameOf } from './url.js';

const ROOT_FOLDER_NAMES = new Set([
  'bookmarks',
  'bookmarks bar',
  'bookmarks toolbar',
  'bookmark toolbar',
  'bookmarks menu',
  'other bookmarks',
  'mobile bookmarks'
]);

const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' '
};

export function decodeEntities(value = '') {
  return String(value).replace(/&(#x[\da-f]+|#\d+|[a-z][a-z0-9]+);/gi, (match, code) => {
    if (code[0] === '#') {
      const isHex = code[1].toLowerCase() === 'x';
      const point = Number.parseInt(isHex ? code.slice(2) : code.slice(1), isHex ? 16 : 10);
      try {
        return String.fromCodePoint(point);
      } catch {
        return match;
      }
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? match;
  });
}

function cleanText(value = '') {
  return decodeEntities(String(value).replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function parseAttributes(source = '') {
  const attrs = {};
  const pattern = /([a-zA-Z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
  let match;
  while ((match = pattern.exec(source))) {
    attrs[match[1].toLowerCase()] = decodeEntities(match[2] ?? match[3] ?? match[4] ?? '');
  }
  return attrs;
}

function cleanFolderPath(segments) {
  const kept = (segments || [])
    .map((part) => String(part ?? '').replace(/\s+/g, ' ').trim())
    .filter((part) => part && !ROOT_FOLDER_NAMES.has(part.toLowerCase()));
  return kept.join(' / ');
}

function toIso(ms) {
  if (!Number.isFinite(ms)) return null;
  const min = Date.UTC(1995, 0, 1);
  const max = Date.now() + 24 * 60 * 60 * 1000;
  if (ms < min || ms > max) return null;
  return new Date(ms).toISOString();
}

/** Chrome stores timestamps in microseconds since 1601-01-01. */
function webkitToIso(value) {
  if (value === null || value === undefined || value === '') return null;
  try {
    const digits = String(value).replace(/[^\d]/g, '');
    if (!digits) return null;
    const ms = Number(BigInt(digits) / 1000n - 11644473600000n);
    return toIso(ms);
  } catch {
    return null;
  }
}

/** Firefox stores timestamps in microseconds since the Unix epoch. */
function unixMicroToIso(value) {
  if (value === null || value === undefined || value === '') return null;
  try {
    const digits = String(value).replace(/[^\d]/g, '');
    if (!digits) return null;
    return toIso(Number(BigInt(digits) / 1000n));
  } catch {
    return null;
  }
}

function unixSecondsToIso(value) {
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  return toIso(seconds * 1000);
}

function makeRecord({ url, title, description = '', collection, createdAt = null, tags = [], favorite = false, source }) {
  let normalized;
  try {
    normalized = normalizeUrl(url, { assumeHttps: false });
  } catch {
    return null;
  }

  const cleanTitle = cleanText(title) || hostnameOf(normalized);
  return {
    url: normalized,
    title: cleanTitle.slice(0, 300),
    description: cleanText(description).slice(0, 2000),
    collection: collection || 'Unsorted',
    tags: Array.isArray(tags) ? tags : [],
    favorite: Boolean(favorite),
    createdAt,
    source
  };
}

/** Parse the Netscape bookmark HTML format used by Chrome, Edge, Brave and Firefox. */
export function parseNetscapeHtml(content) {
  const text = String(content).replace(/^\uFEFF/, '');
  const tokenPattern =
    /<dl\b[^>]*>|<\/dl\s*>|<h3\b([^>]*)>([\s\S]*?)<\/h3\s*>|<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi;

  const bookmarks = [];
  const stack = [];
  let pendingFolder = null;
  let invalid = 0;
  let match;

  while ((match = tokenPattern.exec(text))) {
    const token = match[0];
    const lower = token.toLowerCase();

    if (lower.startsWith('<dl')) {
      if (pendingFolder !== null) {
        stack.push(pendingFolder);
        pendingFolder = null;
      } else {
        stack.push(null);
      }
      continue;
    }

    if (lower.startsWith('</dl')) {
      stack.pop();
      continue;
    }

    if (lower.startsWith('<h3')) {
      pendingFolder = cleanText(match[2]) || null;
      continue;
    }

    if (lower.startsWith('<a')) {
      const attrs = parseAttributes(match[3] || '');
      const collection = cleanFolderPath(stack.filter(Boolean)) || 'Unsorted';
      const record = makeRecord({
        url: attrs.href,
        title: match[4],
        description: attrs.desc || '',
        collection,
        createdAt: unixSecondsToIso(attrs.add_date),
        source: 'html'
      });
      if (record) {
        bookmarks.push(record);
      } else {
        invalid += 1;
      }
    }
  }

  return { format: 'html', bookmarks, invalid };
}

function walkChromeNodes(nodes, pathParts, out) {
  for (const node of nodes || []) {
    if (!node || typeof node !== 'object') continue;

    if (node.type === 'url' || (!Array.isArray(node.children) && typeof node.url === 'string')) {
      const record = makeRecord({
        url: node.url,
        title: node.name ?? node.title ?? '',
        description: node.description ?? '',
        collection: cleanFolderPath(pathParts) || 'Unsorted',
        createdAt: webkitToIso(node.date_added ?? node.dateAdded),
        source: 'chrome'
      });
      if (record) out.bookmarks.push(record);
      else out.invalid += 1;
      continue;
    }

    if (Array.isArray(node.children)) {
      const title = node.name ?? node.title ?? '';
      walkChromeNodes(node.children, [...pathParts, title], out);
    }
  }
}

function walkFirefoxNodes(nodes, pathParts, out) {
  for (const node of nodes || []) {
    if (!node || typeof node !== 'object') continue;
    if (node.root === 'tags') continue;

    const isLeaf =
      node.type === 'text/x-moz-place' ||
      (typeof node.uri === 'string' && !Array.isArray(node.children));

    if (isLeaf) {
      const record = makeRecord({
        url: node.uri ?? node.url,
        title: node.title ?? node.name ?? '',
        description: node.description ?? '',
        collection: cleanFolderPath(pathParts) || 'Unsorted',
        tags: Array.isArray(node.tags) ? node.tags : [],
        createdAt: unixMicroToIso(node.dateAdded),
        source: 'firefox'
      });
      if (record) out.bookmarks.push(record);
      else out.invalid += 1;
      continue;
    }

    if (Array.isArray(node.children)) {
      walkFirefoxNodes(node.children, [...pathParts, node.title ?? node.name ?? ''], out);
    }
  }
}

function parseJsonBackup(json) {
  const out = { format: '', bookmarks: [], invalid: 0 };

  // Shelfmark's own JSON backups can be imported again without losing metadata.
  if (json && json.app === 'Shelfmark' && Array.isArray(json.bookmarks)) {
    out.format = 'shelfmark-json';
    for (const item of json.bookmarks) {
      if (!item || typeof item !== 'object') {
        out.invalid += 1;
        continue;
      }
      const record = makeRecord({
        url: item.url,
        title: item.title,
        description: item.description,
        collection: cleanFolderPath(String(item.collection || '').split(' / ').map((s) => s.trim())) || 'Unsorted',
        tags: Array.isArray(item.tags) ? item.tags : [],
        favorite: Boolean(item.favorite),
        createdAt: toIso(Date.parse(item.createdAt)),
        source: item.source || 'backup'
      });
      if (record) {
        out.bookmarks.push(record);
      } else {
        out.invalid += 1;
      }
    }
    return out;
  }

  if (json && json.roots && typeof json.roots === 'object') {
    out.format = 'chrome-json';
    for (const rootNode of Object.values(json.roots)) {
      if (rootNode && Array.isArray(rootNode.children)) {
        walkChromeNodes(rootNode.children, [], out);
      }
    }
    return out;
  }

  if (json && typeof json === 'object' && Array.isArray(json.children)) {
    const type = String(json.type || '');
    const looksLikeFirefox =
      json.root === 'placesRoot' ||
      type.includes('moz-place') ||
      (json.children || []).some(
        (child) => child && typeof child.type === 'string' && child.type.includes('moz-place')
      );

    if (looksLikeFirefox) {
      out.format = 'firefox-json';
      walkFirefoxNodes(json.children, [], out);
    } else {
      out.format = 'chrome-json';
      walkChromeNodes(json.children, [], out);
    }
    return out;
  }

  throw new Error('Unsupported JSON backup. Use a backup from Chrome, Firefox, or Shelfmark.');
}

/**
 * Detect and parse a bookmark file.
 * Returns { format, bookmarks, invalid }.
 */
export function parseImport(content, filename = '') {
  const text = String(content ?? '').replace(/^\uFEFF/, '').trim();
  if (!text) {
    throw new Error('The selected file is empty.');
  }

  if (text.startsWith('{') || text.startsWith('[')) {
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      throw new Error('This JSON file is not valid.');
    }
    if (Array.isArray(json)) {
      throw new Error('Unsupported JSON backup. Use a backup from Chrome, Firefox, or Shelfmark.');
    }
    return parseJsonBackup(json);
  }

  if (/<a\b/i.test(text) || /netscape-bookmark-file/i.test(text) || /<dl\b/i.test(text)) {
    const parsed = parseNetscapeHtml(text);
    if (parsed.bookmarks.length === 0 && parsed.invalid === 0) {
      throw new Error('No bookmarks were found in this HTML file.');
    }
    return parsed;
  }

  const name = filename ? ` "${filename}"` : '';
  throw new Error(`Could not recognize the file${name}. Use an HTML export or a JSON backup from your browser.`);
}

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createFolderNode() {
  return { folders: new Map(), items: [] };
}

function addToTree(root, bookmark) {
  const segments =
    bookmark.collection && bookmark.collection !== 'Unsorted'
      ? bookmark.collection.split(' / ').map((s) => s.trim()).filter(Boolean)
      : [];

  let node = root;
  for (const segment of segments) {
    if (!node.folders.has(segment)) {
      node.folders.set(segment, createFolderNode());
    }
    node = node.folders.get(segment);
  }
  node.items.push(bookmark);
}

/** Render bookmarks as a Netscape bookmark file that browsers can import. */
export function buildNetscapeHtml(bookmarks, { title = 'Shelfmark bookmarks' } = {}) {
  const root = createFolderNode();
  for (const bookmark of bookmarks) {
    addToTree(root, bookmark);
  }

  const nowSeconds = Math.floor(Date.now() / 1000);

  function renderNode(node, depth) {
    const indent = '    '.repeat(depth);
    const lines = [];

    for (const bookmark of node.items) {
      const added = Math.floor(Date.parse(bookmark.createdAt) / 1000) || nowSeconds;
      lines.push(
        `${indent}<DT><A HREF="${escapeHtml(bookmark.url)}" ADD_DATE="${added}">${escapeHtml(bookmark.title)}</A>`
      );
    }

    for (const [name, child] of [...node.folders.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      lines.push(`${indent}<DT><H3>${escapeHtml(name)}</H3>`);
      lines.push(`${indent}<DL><p>`);
      lines.push(renderNode(child, depth + 1));
      lines.push(`${indent}</DL><p>`);
    }

    return lines.join('\n');
  }

  return [
    '<!DOCTYPE NETSCAPE-Bookmark-file-1>',
    '<!-- This is an automatically generated file. It will be read and overwritten. DO NOT EDIT. -->',
    '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
    `<TITLE>${escapeHtml(title)}</TITLE>`,
    `<H1>${escapeHtml(title)}</H1>`,
    '<DL><p>',
    renderNode(root, 1),
    '</DL><p>',
    ''
  ].join('\n');
}
