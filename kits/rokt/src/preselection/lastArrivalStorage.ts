import {
  readNamespacedField,
  removeNamespacedField,
  removeNamespacedFieldsWithPrefix,
  writeNamespacedField,
  STORAGE_NAMESPACE_KEY,
} from '../storage';
import { djb2, isObject } from '../utils';

const LAST_ARRIVAL_FIELD_PREFIX = 'preselectLastArrival:';

export const LAST_ARRIVAL_TTL_MS = 30 * 24 * 60 * 60_000;

// A djb2 hash of the listed value the target page's own call last sent under one key, and the mpid it was sent for.
// The hash keeps the value out of plain text but cannot hide which of a short list it is. Kept in localStorage, which
// every tab shares, so a later checkout in any tab can read it.
function buildFieldKey(accountId: string, targetPageIdentifier: string, key: string): string {
  return `${buildPagePrefix(accountId, targetPageIdentifier)}${encodePart(key.toLowerCase())}`;
}

// Each part is encoded, so no ':' inside a page identifier ('confirmation:receipt') can make one page's prefix match
// another's fields.
function buildPagePrefix(accountId: string, targetPageIdentifier: string): string {
  return `${buildAccountPrefix(accountId)}${encodePart(targetPageIdentifier)}:`;
}

function buildAccountPrefix(accountId: string): string {
  return `${LAST_ARRIVAL_FIELD_PREFIX}${encodePart(accountId)}:`;
}

// encodeURIComponent throws on a lone surrogate, which a JSON setting can carry, and this runs on every target-page
// call. Its output always escapes '#', and the fallback spells each UTF-16 unit in four hex digits, so no two parts
// share a key.
function encodePart(part: string): string {
  try {
    return encodeURIComponent(part);
  } catch {
    let hex = '#';
    for (let i = 0; i < part.length; i++) {
      hex += part.charCodeAt(i).toString(16).padStart(4, '0');
    }
    return hex;
  }
}

// A value that is not listed removes the record, so an older listed value is never carried past a newer order.
export function recordPreselectLastArrival(
  accountId: string,
  targetPageIdentifier: string,
  key: string,
  listedValue: string | undefined,
  mpid: string,
): void {
  const field = buildFieldKey(accountId, targetPageIdentifier, key);
  if (listedValue === undefined) {
    removeNamespacedField(STORAGE_NAMESPACE_KEY, field);
    return;
  }
  writeNamespacedField(STORAGE_NAMESPACE_KEY, field, { digest: djb2(listedValue), mpid, sentAt: Date.now() });
}

// The listed value the record names, while it is this user's and younger than LAST_ARRIVAL_TTL_MS. An expired record
// is removed.
export function readPreselectLastArrival(
  accountId: string,
  targetPageIdentifier: string,
  key: string,
  listedValues: readonly string[],
  mpid: string | null,
): string | undefined {
  const field = buildFieldKey(accountId, targetPageIdentifier, key);
  const stored = readNamespacedField(STORAGE_NAMESPACE_KEY, field);
  if (!isObject(stored) || typeof stored.digest !== 'number' || typeof stored.sentAt !== 'number') {
    return undefined;
  }
  const age = Date.now() - stored.sentAt;
  if (age < 0 || age > LAST_ARRIVAL_TTL_MS) {
    removeNamespacedField(STORAGE_NAMESPACE_KEY, field);
    return undefined;
  }
  if (mpid === null || stored.mpid !== mpid) {
    return undefined;
  }
  return listedValues.find((value) => djb2(value) === stored.digest);
}

export function clearPreselectLastArrivalsForPage(accountId: string, targetPageIdentifier: string): void {
  removeNamespacedFieldsWithPrefix(STORAGE_NAMESPACE_KEY, buildPagePrefix(accountId, targetPageIdentifier));
}

export function clearPreselectLastArrivals(accountId: string): void {
  removeNamespacedFieldsWithPrefix(STORAGE_NAMESPACE_KEY, buildAccountPrefix(accountId));
}
