/* global document, window, navigator, fetch, FormData */

const ICONS = {
  bookmark: '<path d="M6 4.5h12a1.5 1.5 0 0 1 1.5 1.5v14l-7.5-4.6L4.5 20V6A1.5 1.5 0 0 1 6 4.5Z"/>',
  star: '<path d="m12 3.6 2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8L12 3.6Z"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
  trash: '<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10 11v5M14 11v5"/>',
  edit: '<path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3ZM14 7l3 3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  upload: '<path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 16v3a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3"/>',
  download: '<path d="M12 4v12m0 0 4.5-4.5M12 16l-4.5-4.5M5 20h14"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
  folder: '<path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4l2 2.2h8a1.5 1.5 0 0 1 1.5 1.5v7.8A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5V7.5Z"/>',
  tag: '<path d="M3.5 11.6V5a1.5 1.5 0 0 1 1.5-1.5h6.6a2 2 0 0 1 1.4.6l7.2 7.2a2 2 0 0 1 0 2.8l-6.6 6.6a2 2 0 0 1-2.8 0L3.9 13a2 2 0 0 1-.4-1.4Z"/><circle cx="8" cy="8" r="1.3" fill="currentColor" stroke="none"/>',
  restore: '<path d="M4 10a8 8 0 1 1 2.3 7M4 5v5h5"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="5" cy="6" r="1" fill="currentColor" stroke="none"/><circle cx="5" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="5" cy="18" r="1" fill="currentColor" stroke="none"/>',
  external: '<path d="M14 5h5v5M19 5l-8 8M18 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4"/>',
  link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4L11.6 6M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4l1.6-1.6"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  'check-circle': '<circle cx="12" cy="12" r="9"/><path d="m8 12.3 2.8 2.8L16 9.5"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  alert: '<path d="M12 4 3 19h18L12 4Z"/><path d="M12 10v4M12 16.8v.2"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  arrow: '<path d="M7 17 17 7M8 7h9v9"/>'
};

function icon(name, size = 18) {
  const body = ICONS[name] || ICONS.bookmark;
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

const PAGE_SIZE = 60;
const numberFormatter = new Intl.NumberFormat('en');
let searchTimer = null;

const els = {
  sidebar: document.getElementById('sidebar'),
  sidebarScrim: document.getElementById('sidebar-scrim'),
  collectionNav: document.getElementById('collection-nav'),
  tagNav: document.getElementById('tag-nav'),
  countAll: document.getElementById('count-all'),
  countFavorites: document.getElementById('count-favorites'),
  countCollections: document.getElementById('count-collections'),
  countDuplicates: document.getElementById('count-duplicates'),
  countTrash: document.getElementById('count-trash'),
  searchInput: document.getElementById('search-input'),
  exportToggle: document.getElementById('export-toggle'),
  exportMenu: document.getElementById('export-menu'),
  exportNote: document.getElementById('export-note'),
  pageHead: document.getElementById('page-head'),
  statsRow: document.getElementById('stats-row'),
  toolbar: document.getElementById('view-toolbar'),
  viewRoot: document.getElementById('view-root'),
  toastRegion: document.getElementById('toast-region'),

  bookmarkDialog: document.getElementById('bookmark-dialog'),
  bookmarkForm: document.getElementById('bookmark-form'),
  bookmarkDialogTitle: document.getElementById('bookmark-dialog-title'),
  bookmarkSubmit: document.getElementById('bookmark-submit'),
  bookmarkFormError: document.getElementById('bookmark-form-error'),
  urlError: document.getElementById('url-error'),
  collectionOptions: document.getElementById('collection-options'),

  importDialog: document.getElementById('import-dialog'),
  importSetup: document.getElementById('import-setup'),
  importProgress: document.getElementById('import-progress'),
  importReport: document.getElementById('import-report'),
  importFoot: document.getElementById('import-foot'),
  importFile: document.getElementById('import-file'),
  importSubmit: document.getElementById('import-submit'),
  importError: document.getElementById('import-error'),
  dropzone: document.getElementById('dropzone'),
  fileChip: document.getElementById('file-chip'),
  fileName: document.getElementById('file-name'),
  fileSize: document.getElementById('file-size'),

  collectionDialog: document.getElementById('collection-dialog'),
  collectionForm: document.getElementById('collection-form'),
  collectionDialogTitle: document.getElementById('collection-dialog-title'),
  collectionFormError: document.getElementById('collection-form-error'),

  confirmDialog: document.getElementById('confirm-dialog'),
  confirmEyebrow: document.getElementById('confirm-eyebrow'),
  confirmTitle: document.getElementById('confirm-title'),
  confirmMessage: document.getElementById('confirm-message'),
  confirmOk: document.getElementById('confirm-ok')
};

const state = {
  bookmarks: [],
  collections: [],
  tags: [],
  stats: {
    total: 0,
    favorites: 0,
    collections: 0,
    tags: 0,
    duplicateGroups: 0,
    duplicateExtras: 0,
    trash: 0
  },
  duplicates: { groups: [], groupCount: 0, extraCount: 0 },
  trash: [],
  view: { type: 'all', value: null },
  query: '',
  sort: 'newest',
  layout: 'grid',
  limit: PAGE_SIZE,
  collectionTree: [],
  expandedCollections: new Set(),
  treeReady: false,
  importFile: null,
  importReport: null
};

const relativeFormatter = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

/* --------------------------------------------------------------------------
   Helpers
   -------------------------------------------------------------------------- */

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function plural(count, singular, pluralForm = `${singular}s`) {
  return count === 1 ? singular : pluralForm;
}

function formatCount(value) {
  return numberFormatter.format(Number(value) || 0);
}

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return 'link';
  }
}

function hashString(value) {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function relativeTime(value) {
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) return '';
  const diff = ms - Date.now();
  const abs = Math.abs(diff);
  if (abs < 60 * 1000) return 'just now';
  const units = [
    ['year', 365 * 24 * 60 * 60 * 1000],
    ['month', 30 * 24 * 60 * 60 * 1000],
    ['week', 7 * 24 * 60 * 60 * 1000],
    ['day', 24 * 60 * 60 * 1000],
    ['hour', 60 * 60 * 1000],
    ['minute', 60 * 1000]
  ];
  for (const [unit, unitMs] of units) {
    if (abs >= unitMs || unit === 'minute') {
      return relativeFormatter.format(Math.round(diff / unitMs), unit);
    }
  }
  return '';
}

function absoluteDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en', { year: 'numeric', month: 'short', day: 'numeric' });
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function normalizeCollectionInput(value) {
  const parts = String(value ?? '')
    .split('/')
    .map((part) => part.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  if (parts.length === 0) return 'Unsorted';
  return parts.join(' / ').slice(0, 160).replace(/\s*\/\s*$/, '').trim() || 'Unsorted';
}

function buildCollectionTree(collections) {
  const root = new Map();

  for (const collection of collections) {
    if (!collection || !collection.name) continue;
    const parts = String(collection.name)
      .split(' / ')
      .map((part) => part.trim())
      .filter(Boolean);
    let level = root;
    let path = '';

    parts.forEach((part, index) => {
      path = index === 0 ? part : `${path} / ${part}`;
      if (!level.has(part)) {
        level.set(part, { name: part, path, directCount: 0, totalCount: 0, children: new Map() });
      }
      const node = level.get(part);
      if (index === parts.length - 1) node.directCount += Number(collection.count) || 0;
      level = node.children;
    });
  }

  const finalize = (map) => {
    const nodes = [...map.values()];
    for (const node of nodes) {
      node.children = finalize(node.children);
      node.totalCount = node.directCount + node.children.reduce((sum, child) => sum + child.totalCount, 0);
    }
    return nodes.sort(
      (a, b) => b.totalCount - a.totalCount || a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })
    );
  };

  return finalize(root);
}

function findCollectionNode(path) {
  const parts = String(path || '')
    .split(' / ')
    .filter(Boolean);
  let level = state.collectionTree;
  let node = null;

  for (const part of parts) {
    node = level.find((item) => item.name === part) || null;
    if (!node) return null;
    level = node.children;
  }
  return node;
}

function expandCollectionPath(path) {
  const parts = String(path || '')
    .split(' / ')
    .filter(Boolean);
  let current = '';
  for (let index = 0; index < parts.length; index += 1) {
    current = index === 0 ? parts[index] : `${current} / ${parts[index]}`;
    state.expandedCollections.add(current);
  }
}

function faviconMarkup(url) {
  const host = hostOf(url);
  const letter = (host.replace(/^www\./i, '')[0] || '?').toUpperCase();
  const hue = hashString(host) % 360;
  return `<span class="favicon-wrap" style="--hue:${hue}" aria-hidden="true"><span class="favicon-letter">${esc(letter)}</span><img class="favicon" src="https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&amp;sz=64" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"></span>`;
}

function hydrateFavicons(root) {
  root.querySelectorAll('img.favicon').forEach((image) => {
    const markBroken = () => image.classList.add('is-broken');
    image.addEventListener('error', markBroken, { once: true });
    if (image.complete && image.naturalWidth === 0) markBroken();
  });
}

async function api(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  const response = await fetch(path, { ...options, headers });
  const type = response.headers.get('content-type') || '';
  const data = type.includes('application/json')
    ? await response.json().catch(() => null)
    : await response.text();

  if (!response.ok) {
    throw new Error((data && data.error) || `Request failed (${response.status}).`);
  }
  return data;
}

async function refreshAll() {
  const [library, duplicates, trash] = await Promise.all([
    api('/api/library'),
    api('/api/duplicates'),
    api('/api/trash')
  ]);

  state.bookmarks = library.bookmarks || [];
  state.collections = library.collections || [];
  state.tags = library.tags || [];
  state.stats = library.stats || state.stats;
  state.duplicates = duplicates;
  state.trash = trash.bookmarks || [];
  state.collectionTree = buildCollectionTree(state.collections);

  if (!state.treeReady) {
    state.treeReady = true;
    state.collectionTree.forEach((node) => state.expandedCollections.add(node.path));
  }

  // If the open collection disappeared (delete, rename), fall back safely.
  if (state.view.type === 'collection' && !state.collections.some((c) => c.name === state.view.value)) {
    state.view = { type: 'all', value: null };
  }
}

async function refreshAndRender() {
  await refreshAll();
  render();
}

function showToast(message, { type = 'success', actionLabel = '', onAction = null, duration = 6500 } = {}) {
  const toast = document.createElement('div');
  toast.className = `toast ${type === 'error' ? 'error' : ''}`;
  toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
  toast.innerHTML = `${icon(type === 'error' ? 'alert' : 'check-circle', 17)}<span class="toast-text">${esc(message)}</span>`;

  let timer = null;
  const dismiss = () => {
    if (!toast.isConnected) return;
    window.clearTimeout(timer);
    toast.classList.add('is-leaving');
    window.setTimeout(() => toast.remove(), 210);
  };

  if (actionLabel && typeof onAction === 'function') {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'toast-action';
    button.textContent = actionLabel;
    button.addEventListener('click', async () => {
      dismiss();
      await onAction();
    });
    toast.append(button);
  }

  els.toastRegion.append(toast);
  while (els.toastRegion.children.length > 3) {
    els.toastRegion.firstElementChild.remove();
  }
  timer = window.setTimeout(dismiss, duration);
}

function hydrateStaticIcons() {
  document.querySelectorAll('[data-icon]').forEach((el) => {
    el.innerHTML = icon(el.dataset.icon, 16);
  });
}

/* --------------------------------------------------------------------------
   Filtering and sorting
   -------------------------------------------------------------------------- */

function scopeBookmarks() {
  const { type, value } = state.view;
  if (type === 'favorites') return state.bookmarks.filter((bookmark) => bookmark.favorite);
  if (type === 'collection') {
    return state.bookmarks.filter(
      (bookmark) => bookmark.collection === value || bookmark.collection.startsWith(`${value} / `)
    );
  }
  if (type === 'tag') {
    return state.bookmarks.filter((bookmark) => (bookmark.tags || []).includes(value));
  }
  if (type === 'all') return state.bookmarks;
  return [];
}

function getVisibleBookmarks() {
  const tokens = state.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  let items = scopeBookmarks();

  if (tokens.length > 0) {
    items = items.filter((bookmark) => {
      const haystack = [
        bookmark.title,
        bookmark.url,
        bookmark.description,
        bookmark.collection,
        ...(bookmark.tags || [])
      ]
        .join(' ')
        .toLowerCase();
      return tokens.every((token) => haystack.includes(token));
    });
  }

  const sorted = [...items];
  if (state.sort === 'oldest') {
    sorted.sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  } else if (state.sort === 'updated') {
    sorted.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  } else if (state.sort === 'title') {
    sorted.sort((a, b) => a.title.localeCompare(b.title, 'en', { sensitivity: 'base' }));
  } else {
    sorted.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }
  return sorted;
}

/* --------------------------------------------------------------------------
   Rendering: sidebar, heading, stats, toolbar
   -------------------------------------------------------------------------- */

function renderCollectionBranch(nodes) {
  return nodes
    .map((node) => {
      const hasChildren = node.children.length > 0;
      const expanded = state.expandedCollections.has(node.path);
      const active = state.view.type === 'collection' && state.view.value === node.path;
      const countLabel = `${formatCount(node.totalCount)} ${plural(node.totalCount, 'bookmark')} in this folder and its subfolders`;
      const toggle = hasChildren
        ? `<button type="button" class="collection-toggle" data-action="toggle-collection" data-collection="${esc(node.path)}" aria-label="${expanded ? 'Collapse' : 'Expand'} ${esc(node.name)}" aria-expanded="${expanded}">${icon('chevron', 13)}</button>`
        : '<span class="collection-toggle is-empty" aria-hidden="true"></span>';

      return `<div class="collection-branch">
        <div class="collection-row">
          ${toggle}
          <button type="button" class="nav-item sub ${active ? 'is-active' : ''}" data-action="open-collection" data-collection="${esc(node.path)}" title="${esc(node.path)} · ${countLabel}" ${active ? 'aria-current="page"' : ''}>
            <span class="nav-icon">${icon('folder', 16)}</span>
            <span class="nav-text">${esc(node.name)}</span>
            <span class="nav-count">${formatCount(node.totalCount)}</span>
          </button>
        </div>
        ${hasChildren && expanded ? `<div class="collection-children">${renderCollectionBranch(node.children)}</div>` : ''}
      </div>`;
    })
    .join('');
}

function renderSidebar() {
  const stats = state.stats;
  els.countAll.textContent = formatCount(stats.total);
  els.countFavorites.textContent = formatCount(stats.favorites);
  els.countCollections.textContent = formatCount(stats.collections);
  els.countDuplicates.textContent = formatCount(stats.duplicateExtras);
  els.countTrash.textContent = formatCount(stats.trash);

  document.querySelectorAll('[data-nav]').forEach((item) => {
    const active = item.dataset.nav === state.view.type;
    item.classList.toggle('is-active', active);
    item.classList.toggle('is-alert', item.dataset.nav === 'duplicates' && stats.duplicateExtras > 0);
    if (active) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  });

  if (state.collections.length === 0) {
    els.collectionNav.innerHTML = '<p class="nav-empty">No collections yet. Add one from the bookmark form or import a browser export.</p>';
  } else {
    els.collectionNav.innerHTML = renderCollectionBranch(state.collectionTree);
  }

  if (state.tags.length === 0) {
    els.tagNav.innerHTML = '<p class="nav-empty">Tags will appear here once you label a bookmark.</p>';
  } else {
    els.tagNav.innerHTML = state.tags
      .map((tag) => {
        const active = state.view.type === 'tag' && state.view.value === tag.name;
        return `<button type="button" class="side-tag ${active ? 'is-active' : ''}" data-action="open-tag" data-tag="${esc(tag.name)}" title="${tag.count} ${plural(tag.count, 'bookmark')}" ${active ? 'aria-current="page"' : ''}>#${esc(tag.name)}</button>`;
      })
      .join('');
  }
}

function renderHead() {
  const { type, value } = state.view;
  let html = '';

  if (type === 'all') {
    html = `<div>
      <p class="eyebrow">Overview</p>
      <h1>Your library</h1>
      <p class="page-sub">Everything you have saved, in one place. Import a browser export, sort links into folders, and clear out duplicates when you are ready.</p>
    </div>`;
  } else if (type === 'favorites') {
    html = `<div>
      <p class="eyebrow">Curated</p>
      <h1>Favorites</h1>
      <p class="page-sub">The links you reach for most. Tap a star on any bookmark to add or remove it here.</p>
    </div>`;
  } else if (type === 'collection') {
    const count = scopeBookmarks().length;
    const parts = String(value).split(' / ');
    const label = parts[parts.length - 1];
    const crumbs = parts
      .slice(0, -1)
      .map((part, index) => {
        const path = parts.slice(0, index + 1).join(' / ');
        const separator = index < parts.length - 2 ? '<span class="crumb-sep" aria-hidden="true">/</span>' : '';
        return `<button type="button" class="crumb-link" data-action="open-collection" data-collection="${esc(path)}">${esc(part)}</button>${separator}`;
      })
      .join('');
    const sub =
      value === 'Unsorted'
        ? `${formatCount(count)} active ${plural(count, 'bookmark')} waiting to be filed into a collection.`
        : `${formatCount(count)} active ${plural(count, 'bookmark')} in this folder${count === 0 ? '.' : ' and its subfolders.'}`;
    const actions = `<div class="page-actions">
      <button type="button" class="btn btn-ghost btn-sm" data-action="rename-collection">${icon('edit', 15)}Rename</button>
      ${value !== 'Unsorted' ? `<button type="button" class="btn btn-danger-soft btn-sm" data-action="delete-collection">${icon('trash', 15)}Delete</button>` : ''}
    </div>`;
    html = `<div>
      <p class="eyebrow">${parts.length > 1 ? 'Folder' : 'Collection'}</p>
      ${crumbs ? `<nav class="crumbs" aria-label="Parent folders">${crumbs}</nav>` : ''}
      <h1>${esc(label)}</h1>
      <p class="page-sub">${sub}</p>
    </div>${actions}`;
  } else if (type === 'tag') {
    const count = scopeBookmarks().length;
    html = `<div>
      <p class="eyebrow">Tag</p>
      <h1>#${esc(value)}</h1>
      <p class="page-sub">${count} active ${plural(count, 'bookmark')} with this tag, across every collection.</p>
    </div>`;
  } else if (type === 'collections') {
    const total = state.collections.length;
    const roots = state.collectionTree.length;
    const summary =
      total === 0
        ? 'Your folders will appear here after you import bookmarks or add a collection.'
        : `${formatCount(total)} ${plural(total, 'collection')} ${total === 1 ? 'lives' : 'live'} in your library, grouped into ${formatCount(roots)} top-level ${plural(roots, 'folder')}. Open a folder to browse its bookmarks and subfolders.`;
    html = `<div>
      <p class="eyebrow">Organize</p>
      <h1>Collections</h1>
      <p class="page-sub">${summary}</p>
    </div>`;
  } else if (type === 'duplicates') {
    html = `<div>
      <p class="eyebrow">Library health</p>
      <h1>Duplicate finder</h1>
      <p class="page-sub">Links that point to the same page, grouped together. Keep the copy you want and send the rest to the trash.</p>
    </div>`;
  } else if (type === 'trash') {
    const emptyButton =
      state.trash.length > 0
        ? `<div class="page-actions"><button type="button" class="btn btn-danger-soft btn-sm" data-action="empty-trash">${icon('trash', 15)}Empty trash</button></div>`
        : '';
    html = `<div>
      <p class="eyebrow">Recovery</p>
      <h1>Trash</h1>
      <p class="page-sub">Deleted bookmarks wait here until you remove them for good. Restore one at a time, or clear the whole bin.</p>
    </div>${emptyButton}`;
  }

  els.pageHead.innerHTML = html;
}

function renderStats() {
  if (state.view.type !== 'all') {
    els.statsRow.hidden = true;
    els.statsRow.innerHTML = '';
    return;
  }

  const stats = state.stats;
  els.statsRow.hidden = false;
  const duplicateMeta =
    stats.duplicateExtras > 0
      ? `${stats.duplicateGroups} ${plural(stats.duplicateGroups, 'group')} to review`
      : 'No duplicates found';
  const trashMeta = stats.trash > 0 ? `${stats.trash} ${plural(stats.trash, 'item')} in trash` : 'Local-first library';

  els.statsRow.innerHTML = `
    <div class="stat-card featured">
      <div class="stat-top"><span class="stat-icon">${icon('bookmark', 18)}</span></div>
      <div class="stat-value">${formatCount(stats.total)}</div>
      <div class="stat-copy"><span class="stat-label">Total bookmarks</span><span class="stat-meta">${trashMeta}</span></div>
    </div>
    <button type="button" class="stat-card clickable" data-action="navigate" data-view="collections" aria-label="Browse collections">
      <div class="stat-top"><span class="stat-icon">${icon('folder', 18)}</span><span class="stat-arrow">${icon('arrow', 17)}</span></div>
      <div class="stat-value">${formatCount(stats.collections)}</div>
      <div class="stat-copy"><span class="stat-label">Collections</span><span class="stat-meta">${formatCount(stats.tags)} ${plural(stats.tags, 'tag')} in use</span></div>
    </button>
    <button type="button" class="stat-card clickable" data-action="navigate" data-view="favorites" aria-label="Browse favorites">
      <div class="stat-top"><span class="stat-icon">${icon('star', 18)}</span><span class="stat-arrow">${icon('arrow', 17)}</span></div>
      <div class="stat-value">${formatCount(stats.favorites)}</div>
      <div class="stat-copy"><span class="stat-label">Favorites</span><span class="stat-meta">Quick access links</span></div>
    </button>
    <button type="button" class="stat-card clickable" data-action="navigate" data-view="duplicates" aria-label="Review duplicate links">
      <div class="stat-top"><span class="stat-icon">${icon('copy', 18)}</span><span class="stat-arrow">${icon('arrow', 17)}</span></div>
      <div class="stat-value">${formatCount(stats.duplicateExtras)}</div>
      <div class="stat-copy"><span class="stat-label">Duplicate links</span><span class="stat-meta">${duplicateMeta}</span></div>
    </button>`;
}

function renderToolbar() {
  const { type } = state.view;
  if (type === 'duplicates' || type === 'trash' || type === 'collections') {
    els.toolbar.innerHTML = '';
    return;
  }

  const items = getVisibleBookmarks();
  const scope = scopeBookmarks();
  const query = state.query.trim();
  const resultsText = query
    ? `<strong>${formatCount(items.length)}</strong> of ${formatCount(scope.length)} ${plural(scope.length, 'bookmark')} match “${esc(query)}”`
    : `<strong>${formatCount(scope.length)}</strong> ${plural(scope.length, 'bookmark')}`;

  els.toolbar.innerHTML = `
    <p class="results-line">${resultsText}</p>
    <div class="toolbar-controls">
      <label class="select-wrap">
        <span class="sr-only">Sort bookmarks</span>
        <select id="sort-select" aria-label="Sort bookmarks">
          <option value="newest" ${state.sort === 'newest' ? 'selected' : ''}>Newest first</option>
          <option value="oldest" ${state.sort === 'oldest' ? 'selected' : ''}>Oldest first</option>
          <option value="updated" ${state.sort === 'updated' ? 'selected' : ''}>Recently edited</option>
          <option value="title" ${state.sort === 'title' ? 'selected' : ''}>Title A–Z</option>
        </select>
        <span class="select-chevron">${icon('chevron', 15)}</span>
      </label>
      <div class="segmented" role="group" aria-label="Layout">
        <button type="button" class="${state.layout === 'grid' ? 'is-active' : ''}" data-action="set-layout" data-layout="grid" aria-label="Grid view" aria-pressed="${state.layout === 'grid'}">${icon('grid', 16)}</button>
        <button type="button" class="${state.layout === 'list' ? 'is-active' : ''}" data-action="set-layout" data-layout="list" aria-label="List view" aria-pressed="${state.layout === 'list'}">${icon('list', 16)}</button>
      </div>
    </div>`;
}

/* --------------------------------------------------------------------------
   Rendering: bookmarks, duplicates, trash
   -------------------------------------------------------------------------- */

function emptyState({ iconName = 'bookmark', title, text, actions = '' }) {
  return `<div class="empty-state">
    <div class="empty-art">${icon(iconName, 30)}</div>
    <h3>${esc(title)}</h3>
    <p>${esc(text)}</p>
    ${actions ? `<div class="empty-actions">${actions}</div>` : ''}
  </div>`;
}

function bookmarkCard(bookmark, index) {
  const host = hostOf(bookmark.url);
  const tags = (bookmark.tags || [])
    .map(
      (tag) =>
        `<button type="button" class="mini-tag" data-action="open-tag" data-tag="${esc(tag)}">#${esc(tag)}</button>`
    )
    .join('');
  const description = bookmark.description
    ? `<p class="card-desc">${esc(bookmark.description)}</p>`
    : '';

  return `<article class="bookmark-card ${bookmark.favorite ? 'is-favorite' : ''}" style="--delay:${Math.min(index, 11) * 26}ms">
    <div class="card-top">
      ${faviconMarkup(bookmark.url)}
      <button type="button" class="collection-pill" data-action="open-collection" data-collection="${esc(bookmark.collection)}" title="Open collection “${esc(bookmark.collection)}”">${icon('folder', 13)}<span>${esc(bookmark.collection)}</span></button>
      <button type="button" class="icon-btn star-btn ${bookmark.favorite ? 'is-active' : ''}" data-action="toggle-favorite" data-id="${esc(bookmark.id)}" aria-label="${bookmark.favorite ? 'Remove from favorites' : 'Add to favorites'}" aria-pressed="${bookmark.favorite}" title="${bookmark.favorite ? 'Remove from favorites' : 'Add to favorites'}">${icon('star', 18)}</button>
    </div>
    <div class="card-main">
      <div class="card-heading">
        <h3 class="card-title"><a href="${esc(bookmark.url)}" target="_blank" rel="noopener noreferrer">${esc(bookmark.title)}</a></h3>
        <a class="card-host" href="${esc(bookmark.url)}" target="_blank" rel="noopener noreferrer" title="${esc(bookmark.url)}"><span>${esc(host)}</span>${icon('external', 12)}</a>
      </div>
      ${description}
      ${tags ? `<div class="card-tags">${tags}</div>` : ''}
    </div>
    <div class="card-foot">
      <span class="card-date" title="Added ${esc(absoluteDate(bookmark.createdAt))}">${icon('clock', 13)}Added ${esc(relativeTime(bookmark.createdAt))}</span>
      <div class="card-actions">
        <button type="button" data-action="copy-link" data-id="${esc(bookmark.id)}" aria-label="Copy link" title="Copy link">${icon('link', 15)}</button>
        <button type="button" data-action="edit-bookmark" data-id="${esc(bookmark.id)}" aria-label="Edit bookmark" title="Edit bookmark">${icon('edit', 15)}</button>
        <button type="button" class="danger" data-action="delete-bookmark" data-id="${esc(bookmark.id)}" aria-label="Move to trash" title="Move to trash">${icon('trash', 15)}</button>
      </div>
    </div>
  </article>`;
}

function folderCard(node) {
  const childCount = node.children.length;
  const meta = `${formatCount(node.totalCount)} ${plural(node.totalCount, 'bookmark')}${childCount ? ` · ${childCount} ${plural(childCount, 'subfolder')}` : ''}`;
  return `<button type="button" class="folder-card" data-action="open-collection" data-collection="${esc(node.path)}" title="Open ${esc(node.path)}">
    <span class="folder-card-icon">${icon('folder', 20)}</span>
    <span class="folder-card-copy"><strong>${esc(node.name)}</strong><span>${meta}</span></span>
    <span class="folder-card-go" aria-hidden="true">${icon('chevron', 16)}</span>
  </button>`;
}

function renderListView() {
  const items = getVisibleBookmarks();
  const { type, value } = state.view;
  const query = state.query.trim();
  const collectionNode = type === 'collection' ? findCollectionNode(value) : null;
  const childFolders = !query && collectionNode ? collectionNode.children : [];

  if (items.length === 0 && childFolders.length === 0) {
    let empty;
    if (query) {
      empty = emptyState({
        iconName: 'search',
        title: `No matches for “${query}”`,
        text: 'Try a shorter word, check the spelling, or search by tag, collection or note.',
        actions: `<button type="button" class="btn btn-primary" data-action="clear-search">Clear search</button>`
      });
    } else if (type === 'all') {
      empty = emptyState({
        iconName: 'bookmark',
        title: 'No bookmarks yet',
        text: 'Add a bookmark by hand, or import an export from Chrome or Firefox. Folders become collections, and Shelfmark finds duplicate links for you.',
        actions: `<button type="button" class="btn btn-primary" data-action="open-import">${icon('upload', 17)}Import bookmarks</button>
          <button type="button" class="btn btn-ghost-dark" data-action="new-bookmark">${icon('plus', 17)}Add manually</button>`
      });
    } else if (type === 'favorites') {
      empty = emptyState({
        iconName: 'star',
        title: 'Your favorites live here',
        text: 'Tap the star on any bookmark to keep it within easy reach.',
        actions: `<button type="button" class="btn btn-primary" data-action="navigate" data-view="all">Browse all bookmarks</button>`
      });
    } else if (type === 'collection') {
      empty = emptyState({
        iconName: 'folder',
        title: value === 'Unsorted' ? 'Everything is filed' : 'This collection is empty',
        text: value === 'Unsorted'
          ? 'Every active bookmark belongs to a collection. Nice work.'
          : 'Add a bookmark to this collection, or edit an existing one and choose this collection.',
        actions: `<button type="button" class="btn btn-primary" data-action="new-bookmark">${icon('plus', 17)}Add to “${esc(value)}”</button>
          <button type="button" class="btn btn-ghost-dark" data-action="navigate" data-view="all">Browse all bookmarks</button>`
      });
    } else {
      empty = emptyState({
        iconName: 'tag',
        title: 'Nothing tagged yet',
        text: `No active bookmarks use the tag “${value}” right now. Add it from any bookmark form.`,
        actions: `<button type="button" class="btn btn-primary" data-action="navigate" data-view="all">Browse all bookmarks</button>`
      });
    }
    els.viewRoot.innerHTML = empty;
    return;
  }

  const shown = items.slice(0, state.limit);
  const remaining = items.length - shown.length;

  let html = '';
  if (childFolders.length > 0) {
    html += `<section class="subfolders" aria-label="Subfolders">
      <div class="section-head">
        <h2>Folders</h2>
        <span>${childFolders.length} ${plural(childFolders.length, 'folder')} inside “${esc(value)}”</span>
      </div>
      <div class="folder-grid">${childFolders.map(folderCard).join('')}</div>
    </section>`;
  }

  if (items.length > 0) {
    if (childFolders.length > 0) {
      html += `<div class="section-head">
        <h2>Bookmarks</h2>
        <span>${formatCount(items.length)} ${plural(items.length, 'bookmark')} in this folder and its subfolders</span>
      </div>`;
    }
    html += `<div class="bookmark-grid ${state.layout === 'list' ? 'is-list' : ''}">${shown
      .map((bookmark, index) => bookmarkCard(bookmark, index))
      .join('')}</div>`;
  }

  if (items.length > PAGE_SIZE) {
    html += `<div class="list-pager">
      <p class="pager-status">Showing <strong>${formatCount(shown.length)}</strong> of ${formatCount(items.length)} ${plural(items.length, 'bookmark')}</p>
      ${remaining > 0 ? `<button type="button" class="btn btn-ghost-dark" data-action="load-more">Show ${formatCount(Math.min(PAGE_SIZE, remaining))} more ${plural(remaining, 'bookmark')}</button>` : ''}
    </div>`;
  }

  els.viewRoot.innerHTML = html;
  if (shown.length > 0) hydrateFavicons(els.viewRoot);
}

function renderDuplicates() {
  const { groups, groupCount, extraCount } = state.duplicates;

  if (groups.length === 0) {
    els.viewRoot.innerHTML = emptyState({
      iconName: 'check-circle',
      title: 'No duplicates found',
      text: 'Every link in your library points to a unique page. Import more bookmarks later and Shelfmark will check them again.',
      actions: `<button type="button" class="btn btn-primary" data-action="navigate" data-view="all">Back to library</button>`
    });
    return;
  }

  const summary = `<div class="dupes-summary">
    <span class="dupes-summary-icon">${icon('copy', 18)}</span>
    <div>
      <strong>${extraCount} duplicate ${plural(extraCount, 'link')} across ${groupCount} ${plural(groupCount, 'group')}</strong>
      <p>Links are compared after ignoring <code>www.</code>, trailing slashes, fragments and tracking parameters such as <code>utm_source</code>. Your suggested keeper has the most complete details.</p>
    </div>
  </div>`;

  const groupsHtml = groups
    .map((group, index) => {
      const rows = group.bookmarks
        .map((bookmark) => {
          const isKeeper = bookmark.id === group.suggestedId;
          const tags = (bookmark.tags || [])
            .map(
              (tag) =>
                `<button type="button" class="mini-tag" data-action="open-tag" data-tag="${esc(tag)}">#${esc(tag)}</button>`
            )
            .join('');
          return `<div class="dupe-row ${isKeeper ? 'is-keeper' : ''}">
            ${faviconMarkup(bookmark.url)}
            <div class="dupe-info">
              <div class="dupe-title-line">
                <a href="${esc(bookmark.url)}" target="_blank" rel="noopener noreferrer">${esc(bookmark.title)}</a>
                ${isKeeper ? `<span class="badge badge-keeper">${icon('check', 11)}Suggested keeper</span>` : ''}
              </div>
              <div class="dupe-meta">
                <button type="button" class="meta-link" data-action="open-collection" data-collection="${esc(bookmark.collection)}">${esc(bookmark.collection)}</button>
                <span>·</span>
                <span>Added ${esc(relativeTime(bookmark.createdAt))}</span>
                ${bookmark.favorite ? '<span>· ★ Favorite</span>' : ''}
                ${tags}
              </div>
            </div>
            <button type="button" class="icon-btn danger" data-action="delete-bookmark" data-id="${esc(bookmark.id)}" aria-label="Move “${esc(bookmark.title)}” to trash" title="Move to trash">${icon('trash', 17)}</button>
          </div>`;
        })
        .join('');

      return `<article class="dupe-group" style="animation-delay:${Math.min(index, 8) * 35}ms">
        <header class="dupe-head">
          <div class="dupe-key">
            <span class="dupe-key-icon">${icon('link', 18)}</span>
            <div>
              <p class="eyebrow">Same destination</p>
              <h3>${esc(group.key.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</h3>
            </div>
          </div>
          <button type="button" class="btn btn-danger-soft btn-sm" data-action="resolve-dupe-group" data-group="${index}">${icon('trash', 15)}Keep suggested · remove ${group.bookmarks.length - 1}</button>
        </header>
        <div class="dupe-list">${rows}</div>
      </article>`;
    })
    .join('');

  els.viewRoot.innerHTML = `${summary}<div class="dupe-groups">${groupsHtml}</div>`;
  hydrateFavicons(els.viewRoot);
}

function renderTrash() {
  if (state.trash.length === 0) {
    els.viewRoot.innerHTML = emptyState({
      iconName: 'trash',
      title: 'Trash is empty',
      text: 'When you delete a bookmark, it lands here first. You can restore it or remove it for good at any time.',
      actions: `<button type="button" class="btn btn-primary" data-action="navigate" data-view="all">Back to library</button>`
    });
    return;
  }

  els.viewRoot.innerHTML = `<div class="trash-list">${state.trash
    .map(
      (bookmark) => `<div class="trash-row" data-id="${esc(bookmark.id)}">
        <div class="trash-info">
          <h3>${esc(bookmark.title)}</h3>
          <span class="trash-url">${esc(bookmark.url)}</span>
        </div>
        <span class="trash-meta" title="${esc(absoluteDate(bookmark.deletedAt))}">Deleted ${esc(relativeTime(bookmark.deletedAt))}</span>
        <div class="trash-actions">
          <button type="button" class="btn btn-ghost-dark btn-sm" data-action="restore-bookmark" data-id="${esc(bookmark.id)}">${icon('restore', 15)}Restore</button>
          <button type="button" class="icon-btn danger" data-action="purge-bookmark" data-id="${esc(bookmark.id)}" aria-label="Delete “${esc(bookmark.title)}” forever" title="Delete forever">${icon('trash', 17)}</button>
        </div>
      </div>`
    )
    .join('')}</div>`;
}

function renderCollections() {
  if (state.collectionTree.length === 0) {
    els.viewRoot.innerHTML = emptyState({
      iconName: 'folder',
      title: 'No collections yet',
      text: 'Import a browser export and its folders become collections, or type a collection name when you add a bookmark by hand.',
      actions: `<button type="button" class="btn btn-primary" data-action="open-import">${icon('upload', 17)}Import bookmarks</button>
        <button type="button" class="btn btn-ghost-dark" data-action="new-bookmark">${icon('plus', 17)}Add manually</button>`
    });
    return;
  }

  els.viewRoot.innerHTML = `<div class="folder-grid collections-grid">${state.collectionTree.map(folderCard).join('')}</div>`;
}

function renderView() {
  const { type } = state.view;
  if (type === 'collections') {
    renderCollections();
    return;
  }
  if (type === 'duplicates') {
    renderDuplicates();
    return;
  }
  if (type === 'trash') {
    renderTrash();
    return;
  }
  renderListView();
}

function updateCollectionOptions() {
  const names = state.collections.map((collection) => collection.name);
  els.collectionOptions.innerHTML = names
    .map((name) => `<option value="${esc(name)}"></option>`)
    .join('');
}

function updateExportNote() {
  els.exportNote.textContent =
    state.view.type === 'collection'
      ? `HTML, JSON and CSV exports include just the “${state.view.value}” collection and its nested folders.`
      : 'Exports include every active bookmark. Open a collection to export just that folder.';
}

function render() {
  renderSidebar();
  renderHead();
  renderStats();
  renderToolbar();
  renderView();
  updateCollectionOptions();
  updateExportNote();
}

/* --------------------------------------------------------------------------
   Navigation and sidebar
   -------------------------------------------------------------------------- */

function setView(type, value = null) {
  state.view = { type, value };
  state.query = '';
  state.limit = PAGE_SIZE;
  window.clearTimeout(searchTimer);
  els.searchInput.value = '';
  if (type === 'collection' && value) expandCollectionPath(value);
  closeSidebar();
  closeExportMenu();
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openSidebar() {
  els.sidebar.classList.add('is-open');
  els.sidebarScrim.classList.add('is-visible');
}

function closeSidebar() {
  els.sidebar.classList.remove('is-open');
  els.sidebarScrim.classList.remove('is-visible');
}

function closeExportMenu() {
  els.exportMenu.hidden = true;
  els.exportToggle.setAttribute('aria-expanded', 'false');
}

/* --------------------------------------------------------------------------
   Bookmark form
   -------------------------------------------------------------------------- */

function setFormError(element, message) {
  if (!message) {
    element.hidden = true;
    element.textContent = '';
    return;
  }
  element.hidden = false;
  element.textContent = message;
}

function clearBookmarkErrors() {
  setFormError(els.bookmarkFormError, '');
  setFormError(els.urlError, '');
  els.bookmarkForm.elements.url.classList.remove('is-invalid');
}

function openBookmarkDialog(bookmark = null) {
  const form = els.bookmarkForm;
  form.reset();
  clearBookmarkErrors();
  updateCollectionOptions();

  const isEdit = Boolean(bookmark);
  form.elements.id.value = bookmark ? bookmark.id : '';
  form.elements.url.value = bookmark ? bookmark.url : '';
  form.elements.title.value = bookmark ? bookmark.title : '';
  form.elements.collection.value = bookmark
    ? bookmark.collection
    : state.view.type === 'collection'
      ? state.view.value
      : '';
  form.elements.tags.value = bookmark
    ? (bookmark.tags || []).join(', ')
    : state.view.type === 'tag'
      ? state.view.value
      : '';
  form.elements.description.value = bookmark ? bookmark.description || '' : '';
  form.elements.favorite.checked = bookmark ? Boolean(bookmark.favorite) : false;

  els.bookmarkDialogTitle.textContent = isEdit ? 'Edit bookmark' : 'Add a bookmark';
  els.bookmarkSubmit.textContent = isEdit ? 'Save changes' : 'Add bookmark';
  els.bookmarkDialog.showModal();
  window.setTimeout(() => form.elements.url.focus(), 40);
}

async function submitBookmarkForm(event) {
  event.preventDefault();
  clearBookmarkErrors();

  const form = els.bookmarkForm;
  const id = form.elements.id.value;
  const payload = {
    url: form.elements.url.value,
    title: form.elements.title.value,
    collection: form.elements.collection.value,
    tags: form.elements.tags.value,
    description: form.elements.description.value,
    favorite: form.elements.favorite.checked
  };

  if (!payload.url.trim()) {
    els.bookmarkForm.elements.url.classList.add('is-invalid');
    setFormError(els.urlError, 'Enter a link to save, for example https://example.com.');
    form.elements.url.focus();
    return;
  }

  const originalLabel = els.bookmarkSubmit.textContent;
  els.bookmarkSubmit.disabled = true;
  els.bookmarkSubmit.textContent = id ? 'Saving…' : 'Adding…';

  try {
    await api(id ? `/api/bookmarks/${encodeURIComponent(id)}` : '/api/bookmarks', {
      method: id ? 'PATCH' : 'POST',
      body: JSON.stringify(payload)
    });
    els.bookmarkDialog.close();
    await refreshAndRender();
    showToast(id ? 'Bookmark updated.' : 'Bookmark added to your library.');
  } catch (error) {
    const message = error.message || 'Could not save this bookmark.';
    if (/url|link|http/i.test(message)) {
      form.elements.url.classList.add('is-invalid');
      setFormError(els.urlError, message);
      form.elements.url.focus();
    } else {
      setFormError(els.bookmarkFormError, message);
    }
  } finally {
    els.bookmarkSubmit.disabled = false;
    els.bookmarkSubmit.textContent = originalLabel;
  }
}

/* --------------------------------------------------------------------------
   Import flow
   -------------------------------------------------------------------------- */

function showImportError(message) {
  setFormError(els.importError, message);
}

function resetImportUI() {
  state.importFile = null;
  state.importReport = null;
  els.importFile.value = '';
  els.importSetup.hidden = false;
  els.importProgress.hidden = true;
  els.importReport.hidden = true;
  els.importReport.innerHTML = '';
  els.importFoot.hidden = false;
  els.importSubmit.hidden = false;
  els.importSubmit.disabled = true;
  els.importSubmit.textContent = 'Import bookmarks';
  els.dropzone.hidden = false;
  els.dropzone.classList.remove('is-dragover');
  els.fileChip.hidden = true;
  els.fileName.textContent = '';
  els.fileSize.textContent = '';
  showImportError('');
  const mergeRadio = document.querySelector('input[name="import-mode"][value="merge"]');
  if (mergeRadio) mergeRadio.checked = true;
}

function openImportDialog() {
  resetImportUI();
  els.importDialog.showModal();
}

function setImportFile(file) {
  showImportError('');
  if (!file) return;

  const lower = file.name.toLowerCase();
  if (!/\.(html?|json)$/.test(lower)) {
    showImportError('Choose an .html or .json file exported from your browser.');
    els.importFile.value = '';
    return;
  }
  if (file.size > 25 * 1024 * 1024) {
    showImportError('This file is larger than 25 MB. Split the export or remove bookmarks and try again.');
    els.importFile.value = '';
    return;
  }

  state.importFile = file;
  els.fileName.textContent = file.name;
  els.fileSize.textContent = `${formatBytes(file.size)} · ready to import`;
  els.dropzone.hidden = true;
  els.fileChip.hidden = false;
  els.importSubmit.disabled = false;
}

function clearImportFile() {
  state.importFile = null;
  els.importFile.value = '';
  els.fileChip.hidden = true;
  els.dropzone.hidden = false;
  els.importSubmit.disabled = true;
  showImportError('');
}

function reportMetric(label, value, muted = false) {
  return `<div class="report-metric ${muted || value === 0 ? 'muted' : ''}"><strong>${value}</strong><span>${esc(label)}</span></div>`;
}

function formatLabel(format) {
  const labels = {
    html: 'Browser HTML export',
    'chrome-json': 'Chrome JSON backup',
    'firefox-json': 'Firefox JSON backup',
    'shelfmark-json': 'Shelfmark backup'
  };
  return labels[format] || 'Bookmark file';
}

function renderImportReport() {
  const snapshot = state.importReport;
  if (!snapshot) return;
  const { report, format, fileName, mode, received } = snapshot;

  let headline;
  if (report.added > 0 && report.updated > 0) {
    headline = `${report.added} new ${plural(report.added, 'bookmark')} added, ${report.updated} refreshed`;
  } else if (report.added > 0) {
    headline = `${report.added} new ${plural(report.added, 'bookmark')} added`;
  } else if (report.updated > 0) {
    headline = `${report.updated} ${plural(report.updated, 'bookmark')} refreshed`;
  } else if (report.skipped > 0) {
    headline = 'No new bookmarks to add';
  } else {
    headline = 'Everything is up to date';
  }

  const note =
    mode === 'merge'
      ? 'Existing links kept their tags, notes and favorites. Folder paths from the export became collections.'
      : 'Existing links were left unchanged. New links were filed into collections from their folder paths.';

  const metrics = [
    reportMetric('Added', report.added),
    reportMetric('Updated', report.updated),
    reportMetric('Unchanged', report.unchanged),
    reportMetric('Skipped', report.skipped),
    reportMetric('Ignored', report.invalid, true)
  ];

  els.importReport.innerHTML = `<div class="report-hero">
      <span class="report-icon">${icon('check-circle', 22)}</span>
      <div>
        <p class="eyebrow">Import complete</p>
        <h3>${esc(headline)}</h3>
        <p>${esc(formatLabel(format))} · ${esc(fileName)} · ${received} ${plural(received, 'link')} read</p>
      </div>
    </div>
    <div class="report-grid">${metrics.join('')}</div>
    <p class="hint">${note}${report.invalid > 0 ? ' Ignored links were not valid web addresses (only http and https links are accepted).' : ''}</p>
    <div class="report-actions">
      <button type="button" class="btn btn-ghost-dark" data-action="import-another">Import another file</button>
      <button type="button" class="btn btn-primary" data-action="finish-import">View library</button>
    </div>`;
  els.importReport.hidden = false;
}

async function submitImport() {
  if (!state.importFile) return;
  showImportError('');

  const file = state.importFile;
  const mode = document.querySelector('input[name="import-mode"]:checked')?.value || 'merge';
  els.importSetup.hidden = true;
  els.importProgress.hidden = false;
  els.importReport.hidden = true;
  els.importFoot.hidden = true;

  try {
    const content = await file.text();
    const response = await api('/api/import', {
      method: 'POST',
      body: JSON.stringify({ content, filename: file.name, mode })
    });
    state.importReport = { ...response, fileName: file.name, mode };
    els.importProgress.hidden = true;
    renderImportReport();
    await refreshAndRender();
  } catch (error) {
    els.importProgress.hidden = true;
    els.importSetup.hidden = false;
    els.importFoot.hidden = false;
    els.importSubmit.disabled = false;
    showImportError(error.message || 'Could not import this file. Check that it is a browser bookmark export.');
  }
}

/* --------------------------------------------------------------------------
   Confirm and collection dialogs
   -------------------------------------------------------------------------- */

function askConfirm({ eyebrow = 'Please confirm', title, message, confirmLabel = 'Delete', danger = true }) {
  return new Promise((resolve) => {
    let settled = false;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      els.confirmDialog.removeEventListener('close', onClose);
      els.confirmOk.onclick = null;
      if (els.confirmDialog.open) els.confirmDialog.close();
      resolve(result);
    };

    const onClose = () => finish(els.confirmDialog.returnValue === 'confirm');

    els.confirmEyebrow.textContent = eyebrow;
    els.confirmTitle.textContent = title;
    els.confirmMessage.textContent = message;
    els.confirmOk.textContent = confirmLabel;
    els.confirmOk.className = `btn ${danger ? 'btn-danger' : 'btn-primary'}`;
    els.confirmDialog.returnValue = 'cancel';
    els.confirmOk.onclick = () => finish(true);
    els.confirmDialog.addEventListener('close', onClose);
    els.confirmDialog.showModal();
  });
}

function openCollectionDialog(name) {
  els.collectionForm.reset();
  setFormError(els.collectionFormError, '');
  els.collectionForm.elements.from.value = name;
  els.collectionForm.elements.to.value = name;
  els.collectionDialogTitle.textContent = name === 'Unsorted' ? 'Rename Unsorted' : 'Rename collection';
  els.collectionDialog.showModal();
  window.setTimeout(() => {
    els.collectionForm.elements.to.focus();
    els.collectionForm.elements.to.select();
  }, 40);
}

async function submitCollectionForm(event) {
  event.preventDefault();
  setFormError(els.collectionFormError, '');
  const from = els.collectionForm.elements.from.value;
  const rawTo = els.collectionForm.elements.to.value;
  const to = normalizeCollectionInput(rawTo);

  if (!rawTo.trim()) {
    setFormError(els.collectionFormError, 'Enter a collection name.');
    els.collectionForm.elements.to.focus();
    return;
  }
  if (to === from) {
    setFormError(els.collectionFormError, 'Use a different name to rename this collection.');
    els.collectionForm.elements.to.focus();
    return;
  }

  try {
    const result = await api('/api/collections/rename', {
      method: 'POST',
      body: JSON.stringify({ from, to })
    });

    if (state.view.type === 'collection') {
      const current = state.view.value;
      if (current === from) state.view = { type: 'collection', value: to };
      else if (current.startsWith(`${from} / `)) {
        state.view = { type: 'collection', value: `${to}${current.slice(from.length)}` };
      }
    }

    els.collectionDialog.close();
    await refreshAndRender();
    showToast(
      result.updated > 0
        ? `Collection renamed. ${result.updated} ${plural(result.updated, 'bookmark')} updated.`
        : 'Collection renamed.'
    );
  } catch (error) {
    setFormError(els.collectionFormError, error.message || 'Could not rename this collection.');
  }
}

/* --------------------------------------------------------------------------
   Bookmark actions
   -------------------------------------------------------------------------- */

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.append(area);
    area.select();
    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch {
      copied = false;
    }
    area.remove();
    return copied;
  }
}

async function moveToTrash(ids, messageFor) {
  const result = await api('/api/bookmarks/bulk-delete', {
    method: 'POST',
    body: JSON.stringify({ ids })
  });

  if (!result.deleted) {
    showToast('Nothing to delete.', { type: 'info' });
    return;
  }

  await refreshAndRender();
  showToast(messageFor(result.deleted), {
    actionLabel: 'Undo',
    duration: 9000,
    onAction: async () => {
      try {
        const undo = await api('/api/bookmarks/restore', {
          method: 'POST',
          body: JSON.stringify({ ids: result.ids })
        });
        await refreshAndRender();
        if (undo.restored > 0) {
          showToast(`${undo.restored} ${plural(undo.restored, 'bookmark')} restored.`);
        } else {
          showToast('Those bookmarks are no longer in the trash.', { type: 'info' });
        }
      } catch (error) {
        showToast(error.message || 'Could not restore bookmarks.', { type: 'error' });
      }
    }
  });
}

async function toggleFavorite(id) {
  const bookmark = state.bookmarks.find((item) => item.id === id);
  if (!bookmark) return;
  const next = !bookmark.favorite;
  await api(`/api/bookmarks/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ favorite: next })
  });
  await refreshAndRender();
  showToast(next ? 'Added to favorites.' : 'Removed from favorites.');
}

async function resolveDuplicateGroup(index) {
  const group = state.duplicates.groups[index];
  if (!group) return;
  const removeIds = group.bookmarks.filter((bookmark) => bookmark.id !== group.suggestedId).map((bookmark) => bookmark.id);
  if (removeIds.length === 0) return;
  const keeper = group.bookmarks.find((bookmark) => bookmark.id === group.suggestedId);
  const keeperTitle = keeper && keeper.title.length > 38 ? `${keeper.title.slice(0, 37)}…` : keeper?.title || 'the suggested keeper';
  await moveToTrash(
    removeIds,
    (count) => `Removed ${count} duplicate ${plural(count, 'bookmark')}. Kept “${keeperTitle}”.`
  );
}

async function deleteCollection() {
  if (state.view.type !== 'collection') return;
  const name = state.view.value;
  const count = scopeBookmarks().length;
  const confirmed = await askConfirm({
    eyebrow: 'Collection',
    title: `Delete “${name}”?`,
    message:
      count > 0
        ? `${count} ${plural(count, 'bookmark')} in this collection will move to Unsorted. Tags, notes and favorites stay with each bookmark.`
        : 'This collection has no active bookmarks. Deleting it only removes the empty folder name.',
    confirmLabel: 'Delete collection'
  });
  if (!confirmed) return;

  const result = await api(`/api/collections?name=${encodeURIComponent(name)}`, { method: 'DELETE' });
  state.view = { type: 'all', value: null };
  state.query = '';
  els.searchInput.value = '';
  await refreshAndRender();
  showToast(
    result.moved > 0
      ? `Collection deleted. ${result.moved} ${plural(result.moved, 'bookmark')} moved to Unsorted.`
      : 'Collection deleted.'
  );
}

async function emptyTrash() {
  if (state.trash.length === 0) return;
  const count = state.trash.length;
  const confirmed = await askConfirm({
    eyebrow: 'Trash',
    title: 'Delete everything in the trash?',
    message: `${count} ${plural(count, 'bookmark')} will be removed for good. This cannot be undone.`,
    confirmLabel: 'Empty trash'
  });
  if (!confirmed) return;
  const result = await api('/api/trash', { method: 'DELETE' });
  await refreshAndRender();
  showToast(`${result.purged} ${plural(result.purged, 'bookmark')} permanently deleted.`);
}

async function resetLibrary() {
  const total = state.bookmarks.length + state.trash.length;
  if (total === 0) {
    showToast('Your library is already empty.', { type: 'info' });
    return;
  }
  const confirmed = await askConfirm({
    eyebrow: 'Reset library',
    title: 'Clear the whole library?',
    message: `${formatCount(total)} ${plural(total, 'bookmark')}, every collection and tag, and the trash will be removed from this device. This cannot be undone. Export a backup first if you want to keep a copy.`,
    confirmLabel: 'Reset library'
  });
  if (!confirmed) return;
  const result = await api('/api/library', { method: 'DELETE' });
  state.query = '';
  state.view = { type: 'all', value: null };
  state.treeReady = false;
  state.expandedCollections.clear();
  els.searchInput.value = '';
  updateExportNote();
  await refreshAndRender();
  showToast(
    result.cleared > 0
      ? `Library reset. ${formatCount(result.cleared)} ${plural(result.cleared, 'bookmark')} removed.`
      : 'Library reset.'
  );
}

async function purgeBookmark(id) {
  const bookmark = state.trash.find((item) => item.id === id);
  if (!bookmark) return;
  const confirmed = await askConfirm({
    eyebrow: 'Trash',
    title: 'Delete this bookmark forever?',
    message: `“${bookmark.title}” will be removed for good. This cannot be undone.`,
    confirmLabel: 'Delete forever'
  });
  if (!confirmed) return;
  await api(`/api/trash/${encodeURIComponent(id)}`, { method: 'DELETE' });
  await refreshAndRender();
  showToast('Bookmark permanently deleted.');
}

/* --------------------------------------------------------------------------
   Click actions
   -------------------------------------------------------------------------- */

document.addEventListener('click', async (event) => {
  const actionEl = event.target.closest('[data-action]');

  if (!actionEl) {
    closeExportMenu();
    return;
  }

  const action = actionEl.dataset.action;
  if (action !== 'toggle-export') closeExportMenu();

  if (actionEl.tagName === 'A') event.preventDefault();

  try {
    switch (action) {
      case 'navigate':
        setView(actionEl.dataset.view || 'all');
        break;

      case 'open-collection':
        setView('collection', actionEl.dataset.collection);
        break;

      case 'toggle-collection': {
        const path = actionEl.dataset.collection;
        if (!path) break;
        if (state.expandedCollections.has(path)) state.expandedCollections.delete(path);
        else state.expandedCollections.add(path);
        renderSidebar();
        break;
      }

      case 'load-more':
        state.limit += PAGE_SIZE;
        renderView();
        break;

      case 'open-tag':
        setView('tag', actionEl.dataset.tag);
        break;

      case 'open-sidebar':
        openSidebar();
        break;

      case 'close-sidebar':
        closeSidebar();
        break;

      case 'new-bookmark':
        openBookmarkDialog();
        break;

      case 'edit-bookmark': {
        const bookmark = state.bookmarks.find((item) => item.id === actionEl.dataset.id);
        if (bookmark) openBookmarkDialog(bookmark);
        break;
      }

      case 'delete-bookmark':
        await moveToTrash([actionEl.dataset.id], () => 'Bookmark moved to trash.');
        break;

      case 'toggle-favorite':
        await toggleFavorite(actionEl.dataset.id);
        break;

      case 'copy-link': {
        const bookmark = state.bookmarks.find((item) => item.id === actionEl.dataset.id);
        if (!bookmark) break;
        const copied = await copyText(bookmark.url);
        showToast(copied ? 'Link copied to clipboard.' : 'Could not copy the link.', {
          type: copied ? 'success' : 'error'
        });
        break;
      }

      case 'resolve-dupe-group':
        await resolveDuplicateGroup(Number(actionEl.dataset.group));
        break;

      case 'restore-bookmark': {
        const result = await api('/api/bookmarks/restore', {
          method: 'POST',
          body: JSON.stringify({ ids: [actionEl.dataset.id] })
        });
        await refreshAndRender();
        if (result.restored > 0) {
          showToast('Bookmark restored to your library.');
        } else {
          showToast('This bookmark is no longer in the trash.', { type: 'info' });
        }
        break;
      }

      case 'purge-bookmark':
        await purgeBookmark(actionEl.dataset.id);
        break;

      case 'empty-trash':
        await emptyTrash();
        break;

      case 'reset-library':
        await resetLibrary();
        break;

      case 'rename-collection':
        if (state.view.type === 'collection') openCollectionDialog(state.view.value);
        break;

      case 'delete-collection':
        await deleteCollection();
        break;

      case 'set-layout':
        state.layout = actionEl.dataset.layout === 'list' ? 'list' : 'grid';
        state.limit = PAGE_SIZE;
        renderToolbar();
        renderView();
        break;

      case 'clear-search':
        state.query = '';
        state.limit = PAGE_SIZE;
        window.clearTimeout(searchTimer);
        els.searchInput.value = '';
        renderToolbar();
        renderView();
        els.searchInput.focus();
        break;

      case 'toggle-export': {
        const willOpen = els.exportMenu.hidden;
        els.exportMenu.hidden = !willOpen;
        els.exportToggle.setAttribute('aria-expanded', String(willOpen));
        break;
      }

      case 'export': {
        const format = actionEl.dataset.format || 'html';
        const collection = state.view.type === 'collection' ? state.view.value : null;
        if (format === 'csv') {
          const params = new URLSearchParams();
          if (collection) params.set('collection', collection);
          window.location.assign(`/api/export.csv${params.size ? `?${params}` : ''}`);
        } else {
          const params = new URLSearchParams({ format });
          if (collection) params.set('collection', collection);
          window.location.assign(`/api/export?${params.toString()}`);
        }
        break;
      }

      case 'open-import':
        openImportDialog();
        break;

      case 'clear-import-file':
        clearImportFile();
        break;

      case 'import-another':
        resetImportUI();
        break;

      case 'finish-import':
        els.importDialog.close();
        setView('all');
        break;

      case 'close-dialog': {
        const dialog = actionEl.closest('dialog');
        if (dialog && dialog.open) dialog.close();
        break;
      }

      case 'retry-load':
        await refreshAndRender();
        break;

      default:
        break;
    }
  } catch (error) {
    showToast(error.message || 'Something went wrong. Please try again.', { type: 'error' });
  }
});

/* --------------------------------------------------------------------------
   Form and input events
   -------------------------------------------------------------------------- */

els.bookmarkForm.addEventListener('submit', submitBookmarkForm);
els.collectionForm.addEventListener('submit', submitCollectionForm);
els.importSubmit.addEventListener('click', submitImport);

els.bookmarkForm.addEventListener('input', (event) => {
  if (event.target.name === 'url') {
    event.target.classList.remove('is-invalid');
    setFormError(els.urlError, '');
  }
});

els.searchInput.addEventListener('input', () => {
  state.query = els.searchInput.value;
  state.limit = PAGE_SIZE;
  if (['collections', 'duplicates', 'trash'].includes(state.view.type) && state.query.trim()) {
    state.view = { type: 'all', value: null };
    window.clearTimeout(searchTimer);
    render();
    return;
  }
  window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => {
    renderToolbar();
    renderView();
  }, 120);
});

els.toolbar.addEventListener('change', (event) => {
  if (event.target.id !== 'sort-select') return;
  state.sort = event.target.value;
  state.limit = PAGE_SIZE;
  renderView();
});

els.importFile.addEventListener('change', (event) => {
  setImportFile(event.target.files && event.target.files[0]);
});

['dragenter', 'dragover'].forEach((type) => {
  els.dropzone.addEventListener(type, (event) => {
    event.preventDefault();
    els.dropzone.classList.add('is-dragover');
  });
});

['dragleave', 'dragend'].forEach((type) => {
  els.dropzone.addEventListener(type, () => {
    els.dropzone.classList.remove('is-dragover');
  });
});

els.dropzone.addEventListener('drop', (event) => {
  event.preventDefault();
  els.dropzone.classList.remove('is-dragover');
  const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
  if (!file) return;
  els.importFile.value = '';
  setImportFile(file);
});

// Closing a dialog by clicking its backdrop or pressing Escape is handled by the browser.
// Clicking the backdrop itself closes the dialog cleanly.
[els.bookmarkDialog, els.importDialog, els.collectionDialog, els.confirmDialog].forEach((dialog) => {
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
});

document.addEventListener('keydown', (event) => {
  const target = event.target;
  const typing =
    target instanceof HTMLElement &&
    (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable);
  const dialogOpen = Boolean(document.querySelector('dialog[open]'));

  const isSearchShortcut = event.key === '/' && !typing && !dialogOpen;
  const isCommandPaletteShortcut = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k';

  if (isSearchShortcut || isCommandPaletteShortcut) {
    event.preventDefault();
    closeSidebar();
    els.searchInput.focus();
    els.searchInput.select();
  }

  if (event.key === 'Escape') closeExportMenu();
});

window.addEventListener('resize', () => {
  if (window.innerWidth > 1020) closeSidebar();
});

/* --------------------------------------------------------------------------
   Start
   -------------------------------------------------------------------------- */

async function init() {
  hydrateStaticIcons();
  els.collectionOptions.innerHTML = '';
  updateExportNote();

  try {
    await refreshAndRender();
  } catch (error) {
    els.viewRoot.innerHTML = emptyState({
      iconName: 'alert',
      title: 'The library could not load',
      text: error.message || 'Check that the Shelfmark server is running, then try again.',
      actions: `<button type="button" class="btn btn-primary" data-action="retry-load">Try again</button>`
    });
  }
}

init();
