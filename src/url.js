const TRACKING_PARAMS = [
  /^utm_/i,
  /^fbclid$/i,
  /^gclid$/i,
  /^dclid$/i,
  /^msclkid$/i,
  /^mc_cid$/i,
  /^mc_eid$/i,
  /^igshid$/i,
  /^yclid$/i,
  /^_hsenc$/i,
  /^_hsmi$/i,
  /^mkt_tok$/i
];

function isTrackingParam(name) {
  return TRACKING_PARAMS.some((pattern) => pattern.test(name));
}

/**
 * Validate a bookmark URL and return its normalized form.
 * Only http and https links are accepted.
 */
export function normalizeUrl(value, { assumeHttps = true } = {}) {
  if (typeof value !== 'string') {
    throw new Error('A URL is required.');
  }

  let raw = value.trim();
  if (!raw) {
    throw new Error('A URL is required.');
  }

  const hasScheme = /^[a-z][a-z0-9+.-]*:(?!\d)/i.test(raw);
  if (assumeHttps && !hasScheme) {
    raw = `https://${raw}`;
  }

  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error('Enter a valid URL.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http and https links are supported.');
  }

  if (!parsed.hostname) {
    throw new Error('Enter a valid URL.');
  }

  return parsed.href;
}

/** Return the hostname without a leading "www.". */
export function hostnameOf(value) {
  try {
    return new URL(normalizeUrl(value, { assumeHttps: false })).hostname.replace(/^www\./i, '');
  } catch {
    return 'link';
  }
}

/**
 * Build a comparison key for duplicate detection.
 * Ignores protocol case, "www.", default ports, trailing slashes,
 * fragments, tracking parameters and query parameter order.
 */
export function canonicalizeUrl(value) {
  let parsed;
  try {
    parsed = new URL(normalizeUrl(value, { assumeHttps: false }));
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./i, '');
  const port = parsed.port ? `:${parsed.port}` : '';
  const path = parsed.pathname.replace(/\/+$/, '') || '/';

  const params = [];
  for (const [key, val] of parsed.searchParams.entries()) {
    if (!isTrackingParam(key)) {
      params.push([key, val]);
    }
  }
  params.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));

  const query = new URLSearchParams(params).toString();
  return `${parsed.protocol}//${host}${port}${path}${query ? `?${query}` : ''}`;
}
