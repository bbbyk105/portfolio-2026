type Entry = { count: number; startedAt: number };

const store = new Map<string, Entry>();

/** windowMs の間に limit 回を超えたら true */
export function isRateLimited(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now()
): boolean {
  for (const [storedKey, entry] of store) {
    if (now - entry.startedAt > windowMs) store.delete(storedKey);
  }

  const entry = store.get(key);
  if (!entry) {
    store.set(key, { count: 1, startedAt: now });
    return false;
  }
  entry.count += 1;
  return entry.count > limit;
}
