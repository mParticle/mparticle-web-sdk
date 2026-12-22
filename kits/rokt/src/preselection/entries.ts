import { PRESELECTION_CONFIG, type PreselectionConfigEntry } from './preselectionConfig';
import {
  isBlankOnlyEntry,
  parsePreselectionConfigSetting,
  pathnameMatches,
  pathPatternsIntersect,
  stripTrailingSlash,
} from './preselectionConfigSetting';
import { isEmpty } from '../utils';

export { pathnameMatches, pathPatternsIntersect, stripTrailingSlash };

const settingEntriesByAccount = new Map<string, PreselectionConfigEntry[]>();
const settingPathnameTargetsByAccount = new Map<string, PreselectionConfigEntry[]>();

export const intentPathHistory: Array<{ pathname: string; since: number; seq: number }> = [];

// Remembers when the shopper entered their latest visit to each entry's route, even if more than 8 later
// routes evict that visit from intentPathHistory or an uninterrupted checkout spans more than 8 sub-routes.
export const latestEntryVisits = new Map<string, { enteredAt: number; lastSeq: number }>();

// An account with a valid preselectionConfig setting uses only its entries; otherwise it keeps
// PRESELECTION_CONFIG. Returns why a present setting was rejected, or undefined.
export function applyPreselectionConfigSetting(accountId: string, setting: string | undefined): string | undefined {
  settingEntriesByAccount.delete(accountId);
  settingPathnameTargetsByAccount.delete(accountId);
  const prefix = `${accountId}:`;
  for (const key of latestEntryVisits.keys()) {
    if (key.startsWith(prefix)) latestEntryVisits.delete(key);
  }
  if (!setting) {
    return undefined;
  }

  const result = parsePreselectionConfigSetting(accountId, setting);
  if ('error' in result) {
    return result.error;
  }
  settingEntriesByAccount.set(accountId, result.entries);
  settingPathnameTargetsByAccount.set(accountId, [
    ...(result.pathnameTargets ?? []),
    ...(result.queryPathnameTargets ?? []),
  ]);
  return undefined;
}

function getConfiguredEntries(accountId: string): PreselectionConfigEntry[] {
  return settingEntriesByAccount.get(accountId) ?? PRESELECTION_CONFIG.filter((entry) => entry.accountId === accountId);
}

// Single source of blank-only (targetPagePathnames) entries, read from the setting's pathnameTargets and
// queryPathnameTargets arrays (or PRESELECTION_CONFIG fallback when no setting is applied).
export function getBlankOnlyPreselectionEntries(accountId: string): PreselectionConfigEntry[] {
  const configured = settingPathnameTargetsByAccount.get(accountId);
  if (configured !== undefined) {
    return configured;
  }
  return PRESELECTION_CONFIG.filter((entry) => entry.accountId === accountId && isBlankOnlyEntry(entry));
}

export function getPreselectionEntries(accountId: string): PreselectionConfigEntry[] {
  const configured = getConfiguredEntries(accountId);
  const blankOnly = getBlankOnlyPreselectionEntries(accountId);
  if (blankOnly.length === 0) {
    return configured.filter((entry) => !isBlankOnlyEntry(entry));
  }
  const blankOnlySet = new Set(blankOnly);
  const preserved: PreselectionConfigEntry[] = [];
  for (const entry of configured) {
    if (!isBlankOnlyEntry(entry) || blankOnlySet.delete(entry)) {
      preserved.push(entry);
    }
  }
  return blankOnlySet.size === 0 ? preserved : [...preserved, ...blankOnlySet];
}

export function getEntryPathnames(entry: PreselectionConfigEntry): string[] {
  return entry.pathnames ? [entry.pathname, ...entry.pathnames] : [entry.pathname];
}

export function findMatchingEntryPathname(entry: PreselectionConfigEntry, pathname: string): string | undefined {
  return getEntryPathnames(entry).find((configuredPathname) => pathnameMatches(configuredPathname, pathname));
}

export function entryMatchesPathname(entry: PreselectionConfigEntry, pathname: string): boolean {
  return findMatchingEntryPathname(entry, pathname) !== undefined;
}

// Diagnostics only, never a trigger: the trigger path in any casing, behind one leading segment
// (a locale prefix), or followed by more segments.
export function nearlyMatches(configuredPathname: string, pathname: string): boolean {
  const configured = stripTrailingSlash(configuredPathname).toLowerCase();
  const segments = stripTrailingSlash(pathname).toLowerCase().split('/');
  const configuredLength = configured.split('/').length;
  return (
    pathnameMatches(configured, segments.join('/')) ||
    pathnameMatches(configured, ['', ...segments.slice(2)].join('/')) ||
    (segments.length > configuredLength &&
      pathnameMatches(configured, segments.slice(0, configuredLength).join('/')))
  );
}

export function getCartIntentEntries(accountId: string): PreselectionConfigEntry[] {
  return getPreselectionEntries(accountId).filter((entry) => entry.cartIntent === true);
}

export function isBlankOnlyEntryEligibleForHost(
  entry: PreselectionConfigEntry,
  hostname: string = window.location.hostname,
): boolean {
  return !isBlankOnlyEntry(entry) || (entry.hosts !== undefined && entry.hosts.includes(hostname.toLowerCase()));
}

function isOrdinaryEntryHostEligible(entry: PreselectionConfigEntry, hostname: string): boolean {
  const normalizedHost = hostname.toLowerCase();
  return !entry.hosts || entry.hosts.some((host) => host.toLowerCase() === normalizedHost);
}

export function findPreselectionConfig(
  accountId: string | null | undefined,
  pathname: string,
  hostname: string = window.location.hostname,
): PreselectionConfigEntry | undefined {
  if (!accountId) {
    return undefined;
  }

  let fallbackOrdinary: PreselectionConfigEntry | undefined;
  for (const entry of getPreselectionEntries(accountId)) {
    if (!entryMatchesPathname(entry, pathname) || !isBlankOnlyEntryEligibleForHost(entry, hostname)) {
      continue;
    }
    if (isBlankOnlyEntry(entry)) {
      return entry;
    }
    if (!fallbackOrdinary) {
      if (isOrdinaryEntryHostEligible(entry, hostname)) {
        return entry;
      }
      fallbackOrdinary = entry;
    }
  }
  return fallbackOrdinary;
}

// The attributes a target-page call is matched to its entry on: the saved user attributes with the call's own laid over
// them, as collectAttributes reads the early call's target value. A call's non-empty value under any spelling of a key
// replaces every saved spelling of it, so the call's value always wins and a saved value stands only where it has none.
export function getPreselectLookupAttributes(
  savedAttributes: Record<string, unknown>,
  callAttributes: Record<string, unknown>,
): Record<string, unknown> {
  const callNames = new Set(
    Object.keys(callAttributes)
      .filter((name) => !isEmpty(callAttributes[name]))
      .map((name) => name.toLowerCase()),
  );
  const merged: Record<string, unknown> = {};
  for (const name of Object.keys(savedAttributes)) {
    if (!callNames.has(name.toLowerCase())) {
      merged[name] = savedAttributes[name];
    }
  }
  for (const name of Object.keys(callAttributes)) {
    if (!isEmpty(callAttributes[name])) {
      merged[name] = callAttributes[name];
    }
  }
  return merged;
}

// True when an entry of the account names targetPageIdentifierAttribute, the only kind of entry a target page's call is
// matched to on its attributes.
export function usesTargetPageIdentifierAttribute(accountId: string | null | undefined): boolean {
  return (
    !!accountId && getPreselectionEntries(accountId).some((entry) => entry.targetPageIdentifierAttribute !== undefined)
  );
}

// The entry a fire's records name. A fire keys them by targetPageIdentifier, whatever identifier its call carries, so
// this is the entry the fire was for.
export function findPreselectionEntryByKey(
  accountId: string | null | undefined,
  key: string | undefined,
): PreselectionConfigEntry | undefined {
  if (!accountId || key === undefined) {
    return undefined;
  }
  return getPreselectionEntries(accountId).find((entry) => entry.targetPageIdentifier === key);
}

export function hasPreselectionConfigForAccount(accountId: string | null | undefined): boolean {
  if (!accountId) {
    return false;
  }

  return getPreselectionEntries(accountId).length > 0;
}

export function hasEmailInputEntry(accountId: string | null | undefined): boolean {
  return !!accountId && getPreselectionEntries(accountId).some((entry) => entry.readEmailInput === true);
}
