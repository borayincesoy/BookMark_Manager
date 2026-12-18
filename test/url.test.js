import test from 'node:test';
import assert from 'node:assert/strict';
import { canonicalizeUrl, hostnameOf, normalizeUrl } from '../src/url.js';

test('normalizeUrl adds https and keeps path, query and fragment', () => {
  assert.equal(normalizeUrl('example.com/path?x=1#top'), 'https://example.com/path?x=1#top');
  assert.equal(normalizeUrl('  https://Example.com  '), 'https://example.com/');
  assert.equal(normalizeUrl('http://localhost:8080/app'), 'http://localhost:8080/app');
  assert.equal(normalizeUrl('localhost:3000'), 'https://localhost:3000/');
});

test('normalizeUrl rejects unsafe or invalid URLs', () => {
  assert.throws(() => normalizeUrl(''), /URL is required/);
  assert.throws(() => normalizeUrl('   '), /URL is required/);
  assert.throws(() => normalizeUrl(null), /URL is required/);
  assert.throws(() => normalizeUrl('javascript:alert(1)'), /Only http and https/);
  assert.throws(() => normalizeUrl('mailto:hello@example.com'), /Only http and https/);
  assert.throws(() => normalizeUrl('data:text/html,<h1>Hi</h1>'), /Only http and https/);
  assert.throws(() => normalizeUrl('not a valid url'), /valid URL/);
  assert.throws(() => normalizeUrl('ftp://example.com/file.zip'), /Only http and https/);
});

test('normalizeUrl does not guess a scheme when assumeHttps is false', () => {
  assert.throws(() => normalizeUrl('example.com', { assumeHttps: false }), /valid URL/);
  assert.equal(normalizeUrl('https://example.com', { assumeHttps: false }), 'https://example.com/');
});

test('canonicalizeUrl ignores common duplicate variations', () => {
  const expected = 'https://example.com/Path?a=1&b=2';
  assert.equal(
    canonicalizeUrl('https://www.Example.com:443/Path/?b=2&utm_source=newsletter&a=1#section'),
    expected
  );
  assert.equal(
    canonicalizeUrl('https://example.com/Path?a=1&b=2&utm_medium=email&fbclid=abc'),
    expected
  );
  assert.equal(canonicalizeUrl('http://www.example.com/Path?b=2&a=1'), 'http://example.com/Path?a=1&b=2');
  assert.equal(canonicalizeUrl('https://example.com/'), 'https://example.com/');
});

test('canonicalizeUrl keeps meaningful path and query differences', () => {
  const base = canonicalizeUrl('https://example.com/blog');
  assert.notEqual(canonicalizeUrl('https://example.com/blog?page=2'), base);
  assert.notEqual(canonicalizeUrl('https://example.org/blog'), base);
  assert.notEqual(canonicalizeUrl('https://example.com/other'), base);
  assert.notEqual(canonicalizeUrl('http://example.com/blog'), base);
  assert.notEqual(canonicalizeUrl('https://example.com/Blog'), base);
  assert.equal(canonicalizeUrl('https://example.com/?ref=home'), 'https://example.com/?ref=home');
  assert.notEqual(canonicalizeUrl('https://example.com/?ref=home'), 'https://example.com/');
});

test('canonicalizeUrl returns null for invalid URLs', () => {
  assert.equal(canonicalizeUrl('javascript:alert(1)'), null);
  assert.equal(canonicalizeUrl('nonsense'), null);
  assert.equal(canonicalizeUrl(undefined), null);
});

test('hostnameOf removes www and falls back safely', () => {
  assert.equal(hostnameOf('https://www.Example.com/a/b'), 'example.com');
  assert.equal(hostnameOf('https://docs.example.org/'), 'docs.example.org');
  assert.equal(hostnameOf('not a url'), 'link');
});
