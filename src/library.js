import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { AppError } from './errors.js';
import { canonicalizeUrl, hostnameOf, normalizeUrl } from './url.js';

function nowIso() {
  return new Date().toISOString();
}

function cleanLine(value, max = 300) {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function validIso(value, { allowFuture = false } = {}) {
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) return null;
  if (ms < Date.UTC(1995, 0, 1)) return null;
  if (ms > Date.now() + (allowFuture ? 24 * 60 * 60 * 1000 : 60 * 1000)) return null;
  return new Date(ms).toISOString();
}

export function normalizeCollection(value) {
  const parts = String(value ?? '')
    .split('/')
    .map((part) => part.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  if (parts.length === 0) return 'Unsorted';
  return parts.join(' / ').slice(0, 160).replace(/\s*\/\s*$/, '').trim() || 'Unsorted';
}

export function normalizeTags(value) {
  const list = Array.isArray(value) ? value : String(value ?? '').split(',');
  const seen = new Set();
  const tags = [];
  for (const raw of list) {
    const tag = String(raw ?? '')
      .toLowerCase()
      .replace(/[,\n\r]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^#+/, '')
      .trim()
      .slice(0, 30);
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    tags.push(tag);
    if (tags.length >= 20) break;
  }
  return tags;
}

function requireValidUrl(value, options) {
  try {
    return normalizeUrl(value, options);
  } catch (error) {
    throw new AppError(400, error.message);
  }
}

function scoreKeeper(bookmark) {
  let score = 0;
  if (bookmark.favorite) score += 4;
  if (bookmark.description && bookmark.description.trim()) score += 2;
  score += Math.min(bookmark.tags.length, 3);
  if (bookmark.source === 'manual') score += 1;
  if (bookmark.title && bookmark.title !== hostnameOf(bookmark.url)) score += 1;
  return score;
}

function clone(value) {
  return structuredClone(value);
}

function emptyData() {
  const now = nowIso();
  return {
    version: 1,
    bookmarks: [],
    meta: { createdAt: now, updatedAt: now }
  };
}

/**
 * The library owns all bookmark rules: validation, collections, tags,
 * soft deletion, duplicate detection, imports and persistence.
 */
export class Library {
  constructor(data = emptyData(), filePath = null) {
    this.data = data;
    this.filePath = filePath;
  }

  static open(filePath) {
    let data;
    if (filePath && fs.existsSync(filePath)) {
      let parsed;
      try {
        parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      } catch {
        throw new Error(`The data file at ${filePath} is not valid JSON. Move it aside or fix it before starting.`);
      }
      if (!parsed || !Array.isArray(parsed.bookmarks)) {
        throw new Error(`The data file at ${filePath} has an unexpected shape.`);
      }
      data = {
        version: parsed.version || 1,
        bookmarks: parsed.bookmarks,
        meta: parsed.meta || { createdAt: nowIso(), updatedAt: nowIso() }
      };
    } else {
      data = emptyData();
    }

    const library = new Library(data, filePath);
    if (filePath && !fs.existsSync(filePath)) {
      library.save();
    }
    return library;
  }

  save() {
    if (!this.filePath) return;
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    this.data.meta.updatedAt = nowIso();
    const tempPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tempPath, `${JSON.stringify(this.data, null, 2)}\n`, 'utf8');
    fs.renameSync(tempPath, this.filePath);
  }

  active() {
    return this.data.bookmarks.filter((bookmark) => !bookmark.deletedAt);
  }

  trashed() {
    return this.data.bookmarks
      .filter((bookmark) => bookmark.deletedAt)
      .sort((a, b) => String(b.deletedAt).localeCompare(String(a.deletedAt)));
  }

  list() {
    return clone(this.active()).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }

  listTrash() {
    return clone(this.trashed());
  }

  findActive(id) {
    return this.data.bookmarks.find((bookmark) => bookmark.id === id && !bookmark.deletedAt);
  }

  requireActive(id) {
    const bookmark = this.findActive(id);
    if (!bookmark) {
      throw new AppError(404, 'Bookmark not found.');
    }
    return bookmark;
  }

  validateInput(input = {}) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw new AppError(400, 'Bookmark details must be a JSON object.');
    }
    const url = requireValidUrl(input.url, { assumeHttps: true });
    const title = cleanLine(input.title, 300) || hostnameOf(url);
    const description = String(input.description ?? '').trim().slice(0, 2000);
    const collection = normalizeCollection(input.collection);
    const tags = normalizeTags(input.tags);
    const favorite = Boolean(input.favorite);
    const createdAt = validIso(input.createdAt) || nowIso();
    const source = cleanLine(input.source, 30) || 'manual';

    return { url, title, description, collection, tags, favorite, createdAt, source };
  }

  create(input = {}) {
    const fields = this.validateInput(input ?? {});
    const now = nowIso();
    const bookmark = {
      id: randomUUID(),
      ...fields,
      updatedAt: now,
      deletedAt: null
    };
    this.data.bookmarks.push(bookmark);
    this.save();
    return clone(bookmark);
  }

  update(id, patch = {}) {
    const bookmark = this.requireActive(id);
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
      throw new AppError(400, 'Bookmark changes must be a JSON object.');
    }
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
      throw new AppError(400, 'Bookmark changes must be a JSON object.');
    }

    if ('url' in patch) {
      bookmark.url = requireValidUrl(patch.url, { assumeHttps: true });
    }
    if ('title' in patch) {
      bookmark.title = cleanLine(patch.title, 300) || hostnameOf(bookmark.url);
    }
    if ('description' in patch) {
      bookmark.description = String(patch.description ?? '').trim().slice(0, 2000);
    }
    if ('collection' in patch) {
      bookmark.collection = normalizeCollection(patch.collection);
    }
    if ('tags' in patch) {
      bookmark.tags = normalizeTags(patch.tags);
    }
    if ('favorite' in patch) {
      bookmark.favorite = Boolean(patch.favorite);
    }

    bookmark.updatedAt = nowIso();
    this.save();
    return clone(bookmark);
  }

  softDelete(ids = []) {
    const wanted = new Set(Array.isArray(ids) ? ids : []);
    const now = nowIso();
    const affected = [];

    for (const bookmark of this.data.bookmarks) {
      if (!bookmark.deletedAt && wanted.has(bookmark.id)) {
        bookmark.deletedAt = now;
        bookmark.updatedAt = now;
        affected.push(bookmark.id);
      }
    }

    if (affected.length > 0) this.save();
    return { deleted: affected.length, ids: affected };
  }

  restore(ids = []) {
    const wanted = new Set(Array.isArray(ids) ? ids : []);
    const now = nowIso();
    let restored = 0;

    for (const bookmark of this.data.bookmarks) {
      if (bookmark.deletedAt && wanted.has(bookmark.id)) {
        bookmark.deletedAt = null;
        bookmark.updatedAt = now;
        restored += 1;
      }
    }

    if (restored > 0) this.save();
    return { restored };
  }

  purge(ids = []) {
    const wanted = new Set(Array.isArray(ids) ? ids : []);
    const before = this.data.bookmarks.length;
    this.data.bookmarks = this.data.bookmarks.filter(
      (bookmark) => !(bookmark.deletedAt && wanted.has(bookmark.id))
    );
    const purged = before - this.data.bookmarks.length;
    if (purged > 0) this.save();
    return { purged };
  }

  emptyTrash() {
    const before = this.data.bookmarks.length;
    this.data.bookmarks = this.data.bookmarks.filter((bookmark) => !bookmark.deletedAt);
    const purged = before - this.data.bookmarks.length;
    if (purged > 0) this.save();
    return { purged };
  }

  reset() {
    const cleared = this.data.bookmarks.length;
    this.data.bookmarks = [];
    this.save();
    return { cleared };
  }

  renameCollection(fromValue, toValue) {
    const from = normalizeCollection(fromValue);
    const to = normalizeCollection(toValue);
    if (from === to) return { updated: 0 };

    const prefix = `${from} / `;
    const now = nowIso();
    let updated = 0;

    for (const bookmark of this.data.bookmarks) {
      if (bookmark.collection === from) {
        bookmark.collection = to;
      } else if (bookmark.collection.startsWith(prefix)) {
        bookmark.collection = `${to}${bookmark.collection.slice(from.length)}`;
      } else {
        continue;
      }
      bookmark.updatedAt = now;
      updated += 1;
    }

    if (updated > 0) this.save();
    return { updated };
  }

  deleteCollection(nameValue) {
    const name = normalizeCollection(nameValue);
    if (name === 'Unsorted') {
      throw new AppError(400, 'The Unsorted collection cannot be deleted.');
    }

    const prefix = `${name} / `;
    const now = nowIso();
    let moved = 0;

    for (const bookmark of this.data.bookmarks) {
      if (bookmark.collection === name || bookmark.collection.startsWith(prefix)) {
        bookmark.collection = 'Unsorted';
        bookmark.updatedAt = now;
        moved += 1;
      }
    }

    if (moved > 0) this.save();
    return { moved };
  }

  getDuplicates() {
    const groups = new Map();

    for (const bookmark of this.active()) {
      const key = canonicalizeUrl(bookmark.url);
      if (!key) continue;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(bookmark);
    }

    const result = [];
    for (const [key, items] of groups) {
      if (items.length < 2) continue;
      const ranked = items
        .map((bookmark) => ({ bookmark, score: scoreKeeper(bookmark) }))
        .sort(
          (a, b) =>
            b.score - a.score ||
            String(a.bookmark.createdAt).localeCompare(String(b.bookmark.createdAt))
        );
      result.push({
        key,
        suggestedId: ranked[0].bookmark.id,
        bookmarks: ranked.map(({ bookmark }) => clone(bookmark))
      });
    }

    result.sort(
      (a, b) => b.bookmarks.length - a.bookmarks.length || a.key.localeCompare(b.key)
    );
    return result;
  }

  importRecords(records = [], { mode = 'merge' } = {}) {
    if (mode !== 'merge' && mode !== 'skip') {
      throw new AppError(400, 'Import mode must be "merge" or "skip".');
    }

    const report = { added: 0, updated: 0, unchanged: 0, skipped: 0, invalid: 0 };
    const active = this.active();
    const byKey = new Map();
    for (const bookmark of active) {
      const key = canonicalizeUrl(bookmark.url);
      if (key && !byKey.has(key)) byKey.set(key, bookmark);
    }

    const now = nowIso();
    let changed = false;

    for (const record of records) {
      if (!record || typeof record !== 'object') {
        report.invalid += 1;
        continue;
      }

      let url;
      let key;
      try {
        url = normalizeUrl(record.url, { assumeHttps: false });
        key = canonicalizeUrl(url);
      } catch {
        report.invalid += 1;
        continue;
      }
      if (!key) {
        report.invalid += 1;
        continue;
      }

      const existing = byKey.get(key);
      if (existing) {
        if (mode === 'skip') {
          report.skipped += 1;
          continue;
        }

        let touched = false;
        const incomingTitle = cleanLine(record.title, 300);
        if (
          incomingTitle &&
          incomingTitle !== url &&
          incomingTitle !== record.url &&
          incomingTitle !== existing.title
        ) {
          existing.title = incomingTitle;
          touched = true;
        }

        const incomingDescription = String(record.description ?? '').trim().slice(0, 2000);
        if (incomingDescription && incomingDescription !== existing.description) {
          existing.description = incomingDescription;
          touched = true;
        }

        const incomingCollection = normalizeCollection(record.collection);
        if (incomingCollection !== 'Unsorted' && incomingCollection !== existing.collection) {
          existing.collection = incomingCollection;
          touched = true;
        }

        const mergedTags = normalizeTags([...(existing.tags || []), ...(record.tags || [])]);
        if (mergedTags.length !== (existing.tags || []).length) {
          existing.tags = mergedTags;
          touched = true;
        }

        if (touched) {
          existing.updatedAt = now;
          report.updated += 1;
          changed = true;
        } else {
          report.unchanged += 1;
        }
        continue;
      }

      const createdAt = validIso(record.createdAt, { allowFuture: true }) || now;
      const bookmark = {
        id: randomUUID(),
        url,
        title: cleanLine(record.title, 300) || hostnameOf(url),
        description: String(record.description ?? '').trim().slice(0, 2000),
        collection: normalizeCollection(record.collection),
        tags: normalizeTags(record.tags || []),
        favorite: Boolean(record.favorite),
        source: cleanLine(record.source, 30) || 'import',
        createdAt,
        updatedAt: now,
        deletedAt: null
      };

      this.data.bookmarks.push(bookmark);
      byKey.set(key, bookmark);
      report.added += 1;
      changed = true;
    }

    if (changed) this.save();
    return report;
  }

  stats(duplicateGroups = this.getDuplicates()) {
    const active = this.active();
    const collections = new Set(active.map((bookmark) => bookmark.collection));
    const tags = new Set(active.flatMap((bookmark) => bookmark.tags || []));
    return {
      total: active.length,
      favorites: active.filter((bookmark) => bookmark.favorite).length,
      collections: collections.size,
      tags: tags.size,
      duplicateGroups: duplicateGroups.length,
      duplicateExtras: duplicateGroups.reduce((sum, group) => sum + group.bookmarks.length - 1, 0),
      trash: this.data.bookmarks.length - active.length
    };
  }

  snapshot() {
    const bookmarks = this.list();
    const duplicateGroups = this.getDuplicates();
    const stats = this.stats(duplicateGroups);

    const collectionCounts = new Map();
    const tagCounts = new Map();
    for (const bookmark of bookmarks) {
      collectionCounts.set(bookmark.collection, (collectionCounts.get(bookmark.collection) || 0) + 1);
      for (const tag of bookmark.tags || []) {
        tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
      }
    }

    const collections = [...collectionCounts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

    const tags = [...tagCounts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

    return { bookmarks, collections, tags, stats };
  }
}
