import { pathToFileURL } from 'node:url';
import path from 'node:path';

/** file:// URL of the app, optionally with query parameters (e.g. { seed: 1 }). */
export function appUrl(params = {}) {
  const url = pathToFileURL(path.resolve('app/index.html'));
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  return url.href;
}
