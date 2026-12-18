import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { AppError } from './errors.js';
import { parseImport, buildNetscapeHtml } from './parsers.js';

const MAX_BODY_BYTES = 25 * 1024 * 1024;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8'
};

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy':
    "default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; script-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
};

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function sendError(res, status, message) {
  sendJson(res, status, { error: message });
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let settled = false;

    req.on('data', (chunk) => {
      if (settled) return;
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        settled = true;
        reject(new AppError(413, 'Request body is too large. The limit is 25 MB.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      const text = Buffer.concat(chunks).toString('utf8').trim();
      if (!text) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(text));
      } catch {
        reject(new AppError(400, 'Request body must be valid JSON.'));
      }
    });

    req.on('error', (error) => {
      if (settled) return;
      settled = true;
      reject(error);
    });
  });
}

function serveStatic(req, res, pathname, publicDir) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    sendError(res, 400, 'Bad request.');
    return;
  }

  const relativePath = decoded === '/' ? '/index.html' : decoded;
  const publicRoot = path.resolve(publicDir);
  const filePath = path.resolve(publicRoot, `.${relativePath}`);

  if (filePath !== publicRoot && !filePath.startsWith(`${publicRoot}${path.sep}`)) {
    sendError(res, 403, 'Forbidden.');
    return;
  }

  let stat;
  try {
    stat = fs.statSync(filePath);
  } catch {
    sendError(res, 404, 'Not found.');
    return;
  }

  if (!stat.isFile()) {
    sendError(res, 404, 'Not found.');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const type = MIME_TYPES[ext] || 'application/octet-stream';
  res.writeHead(200, {
    ...SECURITY_HEADERS,
    'Content-Type': type,
    'Content-Length': stat.size,
    'Cache-Control': 'no-cache'
  });

  if (req.method === 'HEAD') {
    res.end();
    return;
  }

  fs.createReadStream(filePath).on('error', () => res.destroy()).pipe(res);
}

function escapeCsv(value) {
  return `"${String(value ?? '').replace(/"/g, '""')}"`;
}

export function createApp({ store, publicDir }) {
  return http.createServer(async (req, res) => {
    const requestUrl = new URL(req.url || '/', 'http://localhost');
    const pathname = requestUrl.pathname;
    const method = req.method || 'GET';

    try {
      if (!pathname.startsWith('/api/')) {
        if (method === 'GET' || method === 'HEAD') {
          serveStatic(req, res, pathname, publicDir);
          return;
        }
        sendError(res, 405, 'Method not allowed.');
        return;
      }

      if (method === 'GET' && pathname === '/api/health') {
        sendJson(res, 200, { ok: true, name: 'Shelfmark', time: new Date().toISOString() });
        return;
      }

      if (method === 'GET' && pathname === '/api/library') {
        sendJson(res, 200, store.snapshot());
        return;
      }

      if (method === 'DELETE' && pathname === '/api/library') {
        sendJson(res, 200, store.reset());
        return;
      }

      if (method === 'GET' && pathname === '/api/duplicates') {
        const groups = store.getDuplicates();
        sendJson(res, 200, {
          groups,
          groupCount: groups.length,
          extraCount: groups.reduce((sum, group) => sum + group.bookmarks.length - 1, 0)
        });
        return;
      }

      if (method === 'GET' && pathname === '/api/trash') {
        sendJson(res, 200, { bookmarks: store.listTrash() });
        return;
      }

      if (method === 'DELETE' && pathname === '/api/trash') {
        sendJson(res, 200, store.emptyTrash());
        return;
      }

      let match = pathname.match(/^\/api\/trash\/([^/]+)$/);
      if (method === 'DELETE' && match) {
        sendJson(res, 200, store.purge([decodeURIComponent(match[1])]));
        return;
      }

      if (method === 'POST' && pathname === '/api/bookmarks') {
        const body = await readJsonBody(req);
        sendJson(res, 201, { bookmark: store.create(body) });
        return;
      }

      if (method === 'POST' && pathname === '/api/bookmarks/bulk-delete') {
        const body = await readJsonBody(req);
        if (!Array.isArray(body.ids)) {
          throw new AppError(400, 'A list of bookmark ids is required.');
        }
        sendJson(res, 200, store.softDelete(body.ids));
        return;
      }

      if (method === 'POST' && pathname === '/api/bookmarks/restore') {
        const body = await readJsonBody(req);
        if (!Array.isArray(body.ids)) {
          throw new AppError(400, 'A list of bookmark ids is required.');
        }
        sendJson(res, 200, store.restore(body.ids));
        return;
      }

      match = pathname.match(/^\/api\/bookmarks\/([^/]+)$/);
      if (match) {
        const id = decodeURIComponent(match[1]);
        if (method === 'PATCH' || method === 'PUT') {
          const body = await readJsonBody(req);
          sendJson(res, 200, { bookmark: store.update(id, body) });
          return;
        }
        if (method === 'DELETE') {
          sendJson(res, 200, store.softDelete([id]));
          return;
        }
      }

      if (method === 'POST' && pathname === '/api/import') {
        const body = await readJsonBody(req);
        if (typeof body.content !== 'string' || !body.content.trim()) {
          throw new AppError(400, 'Choose a bookmark file to import.');
        }
        const mode = body.mode === 'skip' ? 'skip' : 'merge';
        let parsed;
        try {
          parsed = parseImport(body.content, typeof body.filename === 'string' ? body.filename : '');
        } catch (error) {
          throw new AppError(400, error.message);
        }
        const report = store.importRecords(parsed.bookmarks, { mode });
        report.invalid += parsed.invalid;
        sendJson(res, 200, {
          format: parsed.format,
          received: parsed.bookmarks.length + parsed.invalid,
          report
        });
        return;
      }

      if (method === 'GET' && pathname === '/api/export') {
        const format = requestUrl.searchParams.get('format') === 'json' ? 'json' : 'html';
        const collection = requestUrl.searchParams.get('collection');
        let bookmarks = store.list();

        if (collection) {
          const wanted = collection;
          bookmarks = bookmarks.filter(
            (bookmark) =>
              bookmark.collection === wanted || bookmark.collection.startsWith(`${wanted} / `)
          );
        }

        bookmarks.sort(
          (a, b) =>
            a.collection.localeCompare(b.collection) ||
            String(b.createdAt).localeCompare(String(a.createdAt))
        );

        const date = new Date().toISOString().slice(0, 10);
        const baseName = collection
          ? `shelfmark-${collection.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'collection'}`
          : 'shelfmark-bookmarks';

        if (format === 'json') {
          const payload = {
            app: 'Shelfmark',
            version: 1,
            exportedAt: new Date().toISOString(),
            bookmarks: bookmarks.map(({ deletedAt, ...bookmark }) => bookmark)
          };
          const body = `${JSON.stringify(payload, null, 2)}\n`;
          res.writeHead(200, {
            ...SECURITY_HEADERS,
            'Content-Type': 'application/json; charset=utf-8',
            'Content-Length': Buffer.byteLength(body),
            'Content-Disposition': `attachment; filename="${baseName}-${date}.json"`,
            'Cache-Control': 'no-store'
          });
          res.end(body);
          return;
        }

        const body = buildNetscapeHtml(bookmarks);
        res.writeHead(200, {
          ...SECURITY_HEADERS,
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Length': Buffer.byteLength(body),
          'Content-Disposition': `attachment; filename="${baseName}-${date}.html"`,
          'Cache-Control': 'no-store'
        });
        res.end(body);
        return;
      }

      if (method === 'GET' && pathname === '/api/export.csv') {
        const collection = requestUrl.searchParams.get('collection');
        let bookmarks = store.list();
        if (collection) {
          bookmarks = bookmarks.filter(
            (bookmark) =>
              bookmark.collection === collection || bookmark.collection.startsWith(`${collection} / `)
          );
        }
        const rows = [
          ['title', 'url', 'collection', 'tags', 'description', 'favorite', 'createdAt', 'updatedAt']
        ];
        for (const bookmark of bookmarks) {
          rows.push([
            bookmark.title,
            bookmark.url,
            bookmark.collection,
            bookmark.tags.join('; '),
            bookmark.description,
            bookmark.favorite ? 'yes' : 'no',
            bookmark.createdAt,
            bookmark.updatedAt
          ]);
        }
        const body = `\uFEFF${rows.map((row) => row.map(escapeCsv).join(',')).join('\r\n')}\r\n`;
        const suffix = collection
          ? `-${collection.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'collection'}`
          : '';
        res.writeHead(200, {
          ...SECURITY_HEADERS,
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Length': Buffer.byteLength(body),
          'Content-Disposition': `attachment; filename="shelfmark-bookmarks${suffix}.csv"`,
          'Cache-Control': 'no-store'
        });
        res.end(body);
        return;
      }

      if (method === 'POST' && pathname === '/api/collections/rename') {
        const body = await readJsonBody(req);
        if (typeof body.from !== 'string' || typeof body.to !== 'string') {
          throw new AppError(400, 'Both the old and new collection names are required.');
        }
        sendJson(res, 200, store.renameCollection(body.from, body.to));
        return;
      }

      if (method === 'DELETE' && pathname === '/api/collections') {
        const name = requestUrl.searchParams.get('name');
        if (!name) throw new AppError(400, 'A collection name is required.');
        sendJson(res, 200, store.deleteCollection(name));
        return;
      }

      sendError(res, 404, 'API route not found.');
    } catch (error) {
      if (res.headersSent) {
        res.end();
        return;
      }
      if (error instanceof AppError) {
        sendError(res, error.status, error.message);
        return;
      }
      console.error(error);
      sendError(res, 500, 'Something went wrong on the server.');
    }
  });
}
