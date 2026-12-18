/* Where to go after signing in.
 *
 * `next` arrives in a query string, so it is attacker-controlled. Only a
 * same-site absolute path is accepted: it must start with a single "/" and must
 * not start with "//" or "/\", both of which a browser reads as a scheme-relative
 * URL to another host. Anything else falls back to /app. */
const FALLBACK = '/app';

export function safeNext(value: unknown): string {
  if (typeof value !== 'string') return FALLBACK;
  const candidate = value.trim();
  if (candidate.length === 0) return FALLBACK;
  if (!candidate.startsWith('/')) return FALLBACK;
  if (candidate.startsWith('//')) return FALLBACK;
  if (candidate.startsWith('/\\')) return FALLBACK;
  if (candidate.includes('\n') || candidate.includes('\r')) return FALLBACK;
  return candidate;
}
