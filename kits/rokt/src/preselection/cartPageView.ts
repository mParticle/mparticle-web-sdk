import { type PreselectionConfigEntry } from './preselectionConfig';
import { djb2, isEmpty, isString } from '../utils';
import { type PreselectHost } from './hostChecks';
import { getCartIntentEntries, isBlankOnlyEntryEligibleForHost, stripTrailingSlash } from './entries';
import { isBlankOnlyEntry } from './preselectionConfigSetting';
import { getPreselectCacheMatchKeys } from './attributeDefaults';

const EMPTY_CART_VALUES = ['', '0', '[]', '{}', 'false', 'null'];

// Whether a cart attribute holds items: a non-empty list, or a value other than an empty marker. A JSON string that
// parses to an empty list counts as empty.
export function cartHoldsItems(value: unknown): boolean {
  if (isEmpty(value)) return false;
  if (Array.isArray(value)) return true;
  const text = String(value).trim();
  if (EMPTY_CART_VALUES.includes(text.toLowerCase())) return false;
  try {
    const parsed: unknown = JSON.parse(text);
    return !Array.isArray(parsed) || parsed.length > 0;
  } catch {
    return true;
  }
}

function isQueryPathnameTarget(entry: PreselectionConfigEntry): boolean {
  return entry.targetPageQueryInclude !== undefined || entry.targetPageQueryExclude !== undefined;
}

function isCartEntryHostEligible(entry: PreselectionConfigEntry, hostname: string): boolean {
  const normalizedHost = hostname.toLowerCase();
  if (isBlankOnlyEntry(entry)) {
    return isBlankOnlyEntryEligibleForHost(entry, normalizedHost);
  }
  return !entry.hosts || entry.hosts.some((host) => host.toLowerCase() === normalizedHost);
}

// The account's one cartIntent entry eligible for the current host, when it names a cart attribute.
// Existing (non-query) entries keep the account-wide ambiguity rule; host disambiguation applies only
// when a queryPathnameTargets cartIntent entry is configured.
export function getCartPageViewEntry(
  accountId: string | null | undefined,
  hostname: string = window.location.hostname,
): PreselectionConfigEntry | undefined {
  if (!accountId) return undefined;
  const allEntries = getCartIntentEntries(accountId);
  if (allEntries.length === 0) return undefined;
  if (allEntries.length === 1) {
    return allEntries[0].cartUserAttribute ? allEntries[0] : undefined;
  }
  if (!allEntries.some(isQueryPathnameTarget)) {
    return undefined;
  }
  const nonQueryCount = allEntries.filter((entry) => !isQueryPathnameTarget(entry)).length;
  const entries = allEntries.filter((entry) => isCartEntryHostEligible(entry, hostname));
  if (entries.length !== 1 || !entries[0].cartUserAttribute) {
    return undefined;
  }
  if (!isQueryPathnameTarget(entries[0]) && nonQueryCount > 1) {
    return undefined;
  }
  return entries[0];
}

// Whether the account has a cart page view, so an add-to-cart click can be remembered for it.
export function hasPreselectCartPageView(accountId: string | null | undefined): boolean {
  return getCartPageViewEntry(accountId) !== undefined;
}

// Whether a user attribute is the account's cart attribute, in any casing, so setting it retries a waiting page view.
export function isPreselectCartAttributeKey(accountId: string | null | undefined, key: string): boolean {
  const cartKey = getCartPageViewEntry(accountId)?.cartUserAttribute;
  return isString(cartKey) && cartKey.toLowerCase() === key.toLowerCase();
}

// Cart attributes only gate a cart page view, so a pre-selection call leaves out every cart key that can gate one
// unless the entry it fires for matches on it.
export function withoutPreselectCartGateAttribute(
  accountId: string | null | undefined,
  attributes: Record<string, unknown>,
  dispatchedEntry: PreselectionConfigEntry | undefined,
): Record<string, unknown> {
  if (!accountId) {
    return attributes;
  }
  const allEntries = getCartIntentEntries(accountId);
  if (allEntries.length === 0) {
    return attributes;
  }
  const nonQueryCount = allEntries.filter((entry) => !isQueryPathnameTarget(entry)).length;
  const matchKeys = new Set(
    dispatchedEntry ? getPreselectCacheMatchKeys(dispatchedEntry).map((key) => key.toLowerCase()) : [],
  );
  const stripKeys = new Set<string>();
  for (const entry of allEntries) {
    if (!isQueryPathnameTarget(entry) && nonQueryCount > 1) {
      continue;
    }
    const cartKey = entry.cartUserAttribute?.toLowerCase();
    if (cartKey && !matchKeys.has(cartKey)) {
      stripKeys.add(cartKey);
    }
  }
  if (stripKeys.size === 0) {
    return attributes;
  }
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(attributes)) {
    if (!stripKeys.has(key.toLowerCase())) {
      result[key] = value;
    }
  }
  return result;
}

// The cart attribute in any casing, read from the user mParticle keeps for this connection.
export function readCartAttribute(host: PreselectHost, cartKey: string): unknown {
  const attributes: Record<string, unknown> = host.filteredUser?.getAllUserAttributes?.() ?? {};
  const key = Object.keys(attributes).find((name) => name.toLowerCase() === cartKey.toLowerCase());
  return key === undefined ? undefined : attributes[key];
}

// What tells the target page apart from other pages on its path: the path, the query, and a hash route (`#/…`, `#!…`,
// or a fragment with a `/` before any `&` or `?`). A plain anchor such as `#payment` names a part of the page, not a page.
export function targetPageKey(pathname: string): string {
  const { search, hash } = window.location;
  const isRoute = /^#!|^#[^?&]*\//.test(hash);
  return stripTrailingSlash(pathname) + search + (isRoute ? hash : '');
}

// A hash of the cart attribute, so a page view can tell whether the cart changed since the shopper reached the target.
// Undefined for a value JSON can't hold, which then holds nothing off.
export function digestCart(cart: unknown): number | undefined {
  try {
    return djb2(isString(cart) ? cart : (JSON.stringify(cart) ?? ''));
  } catch {
    return undefined;
  }
}
