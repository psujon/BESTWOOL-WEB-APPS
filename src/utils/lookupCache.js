// Lightweight TTL + in-flight deduplication cache for slow-changing master lookup endpoints.
// Automatically invalidated on any POST/PUT/PATCH/DELETE to the same resource or on /api/auth/* calls.

const LOOKUP_RESOURCES = [
  '/api/departments',
  '/api/sections',
  '/api/buyers',
  '/api/blocks',
  '/api/colors',
  '/api/units',
];

const DEFAULT_TTL_MS = 2 * 60 * 1000; // 2 minutes

// Map<cacheKey, { resource, bodyText, status, statusText, contentType, expiresAt }>
const responseCache = new Map();
// Map<cacheKey, Promise<{ bodyText, status, statusText, contentType }>>
const inflightRequests = new Map();

function extractUrlString(input) {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.toString();
  if (input && typeof input.url === 'string') return input.url;
  return '';
}

function parseApiPath(urlStr) {
  if (!urlStr) return null;
  try {
    const parsed = new URL(urlStr, window.location.origin);
    if (parsed.origin !== window.location.origin) return null;
    return { pathname: parsed.pathname, search: parsed.search };
  } catch {
    return null;
  }
}

function matchResourcePrefix(pathname) {
  for (const res of LOOKUP_RESOURCES) {
    if (pathname === res || pathname.startsWith(`${res}/`)) {
      return res;
    }
  }
  return null;
}

function getHeaderValue(headers, name) {
  if (!headers) return '';
  const lower = name.toLowerCase();
  if (headers instanceof Headers) {
    return headers.get(name) || '';
  }
  if (Array.isArray(headers)) {
    const found = headers.find(([k]) => String(k).toLowerCase() === lower);
    return found ? String(found[1]) : '';
  }
  for (const key of Object.keys(headers)) {
    if (key.toLowerCase() === lower) {
      return String(headers[key] ?? '');
    }
  }
  return '';
}

function buildResponse(entry) {
  return new Response(entry.bodyText, {
    status: entry.status,
    statusText: entry.statusText,
    headers: { 'Content-Type': entry.contentType || 'application/json; charset=utf-8' },
  });
}

export function invalidateLookupResource(resource) {
  for (const [key, entry] of responseCache.entries()) {
    if (entry.resource === resource) {
      responseCache.delete(key);
    }
  }
  for (const key of inflightRequests.keys()) {
    if (key.includes(`::${resource}`)) {
      inflightRequests.delete(key);
    }
  }
}

export function clearLookupCache() {
  responseCache.clear();
  inflightRequests.clear();
}

export function createCachedFetch(originalFetch) {
  return function cachedFetch(input, init = {}) {
    const urlStr = extractUrlString(input);
    const parsed = parseApiPath(urlStr);

    if (!parsed) {
      return originalFetch(input, init);
    }

    const { pathname, search } = parsed;
    const method = String(
      init?.method || (input && typeof input === 'object' && input.method) || 'GET'
    ).toUpperCase();

    // Clear lookup cache on login / logout / auth refresh
    if (pathname.startsWith('/api/auth/')) {
      if (method !== 'GET') {
        clearLookupCache();
      }
      return originalFetch(input, init);
    }

    const resource = matchResourcePrefix(pathname);
    if (!resource) {
      return originalFetch(input, init);
    }

    // Any mutation on a lookup resource immediately invalidates that resource's cache
    if (method !== 'GET') {
      invalidateLookupResource(resource);
      return originalFetch(input, init).then((res) => {
        invalidateLookupResource(resource);
        return res;
      });
    }

    // Only cache exact list endpoints (e.g. /api/sections or /api/sections?department_id=1)
    if (pathname !== resource) {
      return originalFetch(input, init);
    }

    const unitId = getHeaderValue(init?.headers, 'x-unit-id') || 'ALL';
    const authHeader = getHeaderValue(init?.headers, 'authorization');
    const authSuffix = authHeader ? authHeader.slice(-12) : 'anon';
    const cacheKey = `${authSuffix}::${unitId}::${pathname}${search}`;

    const now = Date.now();
    const cached = responseCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      return Promise.resolve(buildResponse(cached));
    }
    if (cached) {
      responseCache.delete(cacheKey);
    }

    // Skip shared in-flight deduplication if caller attached an AbortSignal
    if (init?.signal) {
      return originalFetch(input, init);
    }

    const existingPromise = inflightRequests.get(cacheKey);
    if (existingPromise) {
      return existingPromise.then((entry) => buildResponse(entry));
    }

    const networkPromise = originalFetch(input, init)
      .then(async (res) => {
        const bodyText = await res.text();
        const entry = {
          resource,
          bodyText,
          status: res.status,
          statusText: res.statusText,
          contentType: res.headers.get('content-type') || 'application/json; charset=utf-8',
          expiresAt: Date.now() + DEFAULT_TTL_MS,
        };
        if (res.ok) {
          responseCache.set(cacheKey, entry);
        }
        return entry;
      })
      .finally(() => {
        inflightRequests.delete(cacheKey);
      });

    inflightRequests.set(cacheKey, networkPromise);
    return networkPromise.then((entry) => buildResponse(entry));
  };
}
