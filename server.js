import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Library } from './src/library.js';
import { createApp } from './src/app.js';
import { seedDemo } from './scripts/seed-demo.js';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const args = new Set(process.argv.slice(2));
const isDemo = args.has('--demo');

const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || '127.0.0.1';

let dataFile;
if (process.env.DATA_FILE) {
  dataFile = path.resolve(process.cwd(), process.env.DATA_FILE);
} else if (isDemo) {
  dataFile = path.join(rootDir, 'data', 'demo-library.json');
} else {
  dataFile = path.join(rootDir, 'data', 'library.json');
}

// Demo mode starts from a known sample library on each run.
// Pass --keep-demo-changes to continue with edits from the previous demo session.
if (isDemo && !args.has('--keep-demo-changes')) {
  const demoFile = process.env.DATA_FILE
    ? dataFile
    : path.join(rootDir, 'data', 'demo-library.json');
  seedDemo(demoFile);
}

const store = Library.open(dataFile);
const app = createApp({ store, publicDir: path.join(rootDir, 'public') });

app.listen(port, host, () => {
  const label = isDemo ? 'Shelfmark demo' : 'Shelfmark';
  console.log(`${label} is running at http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`);
  console.log(`Data file: ${dataFile}`);
});

function shutdown() {
  app.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
