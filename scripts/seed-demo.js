import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Library } from '../src/library.js';

const DAY = 24 * 60 * 60 * 1000;

function daysAgo(days) {
  return new Date(Date.now() - days * DAY).toISOString();
}

export function demoBookmarks() {
  return [
    {
      url: 'https://developer.mozilla.org/en-US/',
      title: 'MDN Web Docs',
      description: 'The reference I keep coming back to for HTML, CSS and JavaScript. Clear explanations and practical examples.',
      collection: 'Engineering',
      tags: ['docs', 'javascript'],
      favorite: true,
      createdAt: daysAgo(21)
    },
    {
      url: 'https://www.figma.com/community',
      title: 'Figma Community',
      description: 'Free UI kits, wireframes and design systems to start a new project faster.',
      collection: 'Design',
      tags: ['design', 'inspiration'],
      favorite: false,
      createdAt: daysAgo(18)
    },
    {
      url: 'https://nodejs.org/docs/latest/api/',
      title: 'Node.js Documentation',
      description: 'API reference for the built-in modules. Useful when checking streams, filesystem flags and HTTP behaviour.',
      collection: 'Engineering',
      tags: ['docs', 'node'],
      favorite: false,
      createdAt: daysAgo(16)
    },
    {
      url: 'https://github.com/',
      title: 'GitHub',
      description: 'Where my code lives. Repositories, issues, pull requests and release notes.',
      collection: 'Engineering',
      tags: ['code', 'daily'],
      favorite: true,
      createdAt: daysAgo(14)
    },
    {
      url: 'https://newsletter.pragmaticengineer.com/',
      title: 'The Pragmatic Engineer',
      description: 'Deep reads on how real engineering teams build and ship software.',
      collection: 'Reading',
      tags: ['newsletter', 'career'],
      favorite: false,
      createdAt: daysAgo(12)
    },
    {
      url: 'https://excalidraw.com/',
      title: 'Excalidraw',
      description: 'Quick hand-drawn diagrams for architecture sketches and brainstorming sessions.',
      collection: 'Design',
      tags: ['tools', 'diagrams'],
      favorite: true,
      createdAt: daysAgo(11)
    },
    {
      url: 'https://www.smashingmagazine.com/',
      title: 'Smashing Magazine',
      description: 'Practical articles on front-end, UX and accessibility.',
      collection: 'Reading / Design',
      tags: ['ux', 'frontend'],
      favorite: false,
      createdAt: daysAgo(9)
    },
    {
      url: 'https://excalidraw.com/?utm_source=newsletter&utm_medium=email',
      title: 'Excalidraw — online whiteboard',
      description: 'Shared with the team after a planning meeting.',
      collection: 'Reading',
      tags: ['tools'],
      favorite: false,
      createdAt: daysAgo(8)
    },
    {
      url: 'https://www.freecodecamp.org/',
      title: 'freeCodeCamp',
      description: 'Hands-on courses and certifications for web development.',
      collection: 'Learning',
      tags: ['courses', 'javascript'],
      favorite: false,
      createdAt: daysAgo(7)
    },
    {
      url: 'https://alistapart.com/',
      title: 'A List Apart',
      description: 'Essays on web standards, content and design craft.',
      collection: 'Reading / Design',
      tags: ['ux', 'writing'],
      favorite: false,
      createdAt: daysAgo(6)
    },
    {
      url: 'https://www.notion.so/',
      title: 'Notion',
      description: 'Team workspace for notes, roadmaps and meeting docs. Good for project templates.',
      collection: 'Productivity',
      tags: ['workspace'],
      favorite: false,
      createdAt: daysAgo(5)
    },
    {
      url: 'https://exercism.org/',
      title: 'Exercism',
      description: 'Coding exercises with real human mentoring. A good way to learn a new language.',
      collection: 'Learning',
      tags: ['practice', 'courses'],
      favorite: false,
      createdAt: daysAgo(4)
    },
    {
      url: 'https://css-tricks.com/',
      title: 'CSS-Tricks',
      description: 'Guides and snippets for modern layout, animation and design systems.',
      collection: 'Engineering',
      tags: ['css', 'frontend'],
      favorite: false,
      createdAt: daysAgo(3)
    },
    {
      url: 'https://developer.mozilla.org/en-US/?utm_source=newsletter&utm_medium=email',
      title: 'MDN Web Docs — Home',
      description: 'Opened from a newsletter. Same page as my main MDN bookmark.',
      collection: 'Reading',
      tags: ['docs'],
      favorite: false,
      createdAt: daysAgo(2)
    },
    {
      url: 'https://www.wikipedia.org/',
      title: 'Wikipedia',
      description: 'Starting point for quick background reading.',
      collection: 'Reading',
      tags: ['reference'],
      favorite: false,
      createdAt: daysAgo(1)
    }
  ];
}

export function seedDemo(filePath) {
  const target = path.resolve(filePath);
  fs.rmSync(target, { force: true });
  const library = Library.open(target);

  for (const bookmark of demoBookmarks()) {
    library.create({ ...bookmark, source: 'demo' });
  }

  library.save();
  return { filePath: target, count: library.active().length };
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const target = path.resolve(rootDir, process.argv[2] || 'data/demo-library.json');
  const result = seedDemo(target);
  console.log(`Seeded ${result.count} demo bookmarks into ${result.filePath}`);
}
