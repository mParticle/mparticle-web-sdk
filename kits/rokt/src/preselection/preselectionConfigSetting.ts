import {
  PRESELECT_SKIP_DEFAULT,
  type PreselectionConfigEntry,
  type PreselectPageAttribute,
  type PreselectPageValue,
  type PreselectTargetOption,
} from './preselectionConfig';
import { isObject, isString, parseKitSettingJson } from '../utils';
import { isPreselectEmailKey } from './emailKeys';
import { isPageAttributeName, isPageAttributeSelector, isPageValuePath } from './pageValue';
import { isPaymentFamily } from '../paymentFamily';
import { isLegacyPersistenceDenied, normalizeAttributeKey } from '../selectPlacementsAttributePersistence';

const SUPPORTED_SCHEMA_VERSION = 1;

// Matches the limit enforced when the setting is saved, and keeps the hold well under the 2^31-1 ms timer cap.
const MAX_DISPATCH_DELAY_MS = 60000;

// Shared bounded identifier class enforced on blank-only entries across the server validator, SQL check and kit.
const TARGET_PAGE_IDENTIFIER_PATTERN = /^[A-Za-z0-9._/-]{1,256}$/;

const MAX_TARGET_PAGE_QUERY_TERMS = 10;
const MAX_TARGET_PAGE_QUERY_TERM_LENGTH = 128;
// Printable ASCII 0x21-0x7E (no whitespace, control or non-ASCII) excluding HTML-escaped &, <, >, ", ' and URL ?, #.
const UNSAFE_QUERY_TERM_CHARACTER = /[&<>?#"']|[^!-~]/;

function isTargetPageQueryTerms(value: unknown): value is string[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > MAX_TARGET_PAGE_QUERY_TERMS) {
    return false;
  }
  const seen = new Set<string>();
  for (const term of value) {
    if (
      !isString(term) ||
      term === '' ||
      term.length > MAX_TARGET_PAGE_QUERY_TERM_LENGTH ||
      UNSAFE_QUERY_TERM_CHARACTER.test(term)
    ) {
      return false;
    }
    const lower = term.toLowerCase();
    if (seen.has(lower)) {
      return false;
    }
    seen.add(lower);
  }
  return true;
}

// A site's own router may or may not add a trailing slash, so one is stripped from both
// sides before any compare. '/' itself is left alone: it has no slash left to strip.
export function stripTrailingSlash(pathname: string): string {
  return pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
}

// A '*' in a configured pathname matches exactly one non-empty path segment. Segment counts
// must be equal, so the pattern is anchored at both ends and cannot widen to another page.
export function pathnameMatches(configuredPathname: string, pathname: string): boolean {
  const normalizedConfigured = stripTrailingSlash(configuredPathname);
  const normalizedPathname = stripTrailingSlash(pathname);

  if (!normalizedConfigured.includes('*')) {
    return normalizedConfigured === normalizedPathname;
  }

  const configuredSegments = normalizedConfigured.split('/');
  const pathnameSegments = normalizedPathname.split('/');
  if (configuredSegments.length !== pathnameSegments.length) {
    return false;
  }

  return configuredSegments.every((segment, index) =>
    segment === '*' ? pathnameSegments[index] !== '' : segment === pathnameSegments[index],
  );
}

// Two pathname patterns intersect when, after the trailing slash is stripped, they have the same
// number of segments and each position is equal or '*' on either side.
export function pathPatternsIntersect(a: string, b: string): boolean {
  const segmentsA = stripTrailingSlash(a).split('/');
  const segmentsB = stripTrailingSlash(b).split('/');
  if (segmentsA.length !== segmentsB.length) {
    return false;
  }
  return segmentsA.every((segment, index) => {
    const other = segmentsB[index];
    if (segment === other) {
      return true;
    }
    if (segment === '*') {
      return other !== '';
    }
    if (other === '*') {
      return segment !== '';
    }
    return false;
  });
}

function isTargetPagePathname(value: unknown): value is string {
  if (!isString(value) || !value.startsWith('/') || value.includes('?') || value.includes('#') || /\s/.test(value)) {
    return false;
  }
  const normalized = stripTrailingSlash(value);
  if (normalized === '/') {
    return false;
  }
  const segments = normalized.split('/').slice(1);
  return (
    segments.every((segment) => segment !== '' && (!segment.includes('*') || segment === '*')) &&
    segments.some((segment) => segment !== '*')
  );
}

export function isBlankOnlyEntry(entry: PreselectionConfigEntry): boolean {
  return entry.targetPagePathnames !== undefined;
}

export function buildPreselectTarget(entry: PreselectionConfigEntry | undefined): PreselectTargetOption | undefined {
  if (!entry || entry.targetPagePathnames === undefined || entry.targetPageId === undefined) {
    return undefined;
  }
  return {
    key: entry.targetPageIdentifier,
    kind: 'pathname',
    pageId: entry.targetPageId,
  };
}

export type PreselectionConfigSettingResult =
  | {
      entries: PreselectionConfigEntry[];
      pathnameTargets?: PreselectionConfigEntry[];
      queryPathnameTargets?: PreselectionConfigEntry[];
    }
  | { error: string };

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isString);
}

// A page's window.location.hostname is a bare lower-case hostname with no scheme, userinfo, port, path or whitespace.
function isBareLowercaseHostname(host: string): boolean {
  if (
    host === '' ||
    host !== host.toLowerCase() ||
    /\s/.test(host) ||
    host.startsWith('.') ||
    host.includes('..')
  ) {
    return false;
  }
  try {
    const parsed = new URL(`https://${host}`);
    return (
      parsed.hostname === host &&
      parsed.port === '' &&
      parsed.username === '' &&
      parsed.password === '' &&
      parsed.pathname === '/' &&
      parsed.search === '' &&
      parsed.hash === ''
    );
  } catch {
    return false;
  }
}

function isNonEmptyString(value: unknown): value is string {
  return isString(value) && value !== '';
}

const CLIENT_TYPES = ['DesktopWeb', 'MobileWeb'];

// Matches the launcher, which reads at most this many values for a key.
const MAX_MATCH_GROUP_VALUES = 50;

// Two or more values to a group, each value in one group only and never one the default skips, at most 50 in all.
function isMatchGroups(matchGroups: unknown, skipValues: unknown): boolean {
  if (!Array.isArray(matchGroups) || matchGroups.length === 0) {
    return false;
  }
  if (!matchGroups.every((group) => isStringArray(group) && group.length >= 2 && group.every(isNonEmptyString))) {
    return false;
  }
  const values = (matchGroups as string[][]).flat();
  if (values.length > MAX_MATCH_GROUP_VALUES || new Set(values).size !== values.length) {
    return false;
  }
  const skipped = isStringArray(skipValues) ? skipValues.map((skipValue) => skipValue.toLowerCase()) : [];
  return !values.some((value) => skipped.includes(value.toLowerCase()));
}

// Matches the limits enforced when the setting is saved. A selector the browser can't parse is skipped when a click
// is matched, so only the shape is checked here.
const MAX_INTENT_SELECTORS = 10;
const MAX_INTENT_SELECTOR_LENGTH = 256;
const INTENT_SELECTOR_KINDS = ['commit', 'checkoutStep'];

// An object holding commit or checkoutStep, each a list of 1-10 non-empty selectors of at most 256 characters. Other
// keys are ignored so a later kit can add a kind, but at least one known kind must be set.
function isIntentSelectors(value: unknown): boolean {
  if (!isObject(value)) {
    return false;
  }
  const kinds = INTENT_SELECTOR_KINDS.filter((kind) => value[kind] !== undefined);
  return (
    kinds.length > 0 &&
    kinds.every((kind) => {
      const selectors = value[kind];
      return (
        isStringArray(selectors) &&
        selectors.length > 0 &&
        selectors.length <= MAX_INTENT_SELECTORS &&
        selectors.every((selector) => selector.trim() !== '' && selector.length <= MAX_INTENT_SELECTOR_LENGTH)
      );
    })
  );
}

const MAX_INTENT_LABELS = 10;
// The core SDK reads a label of at most 128 characters.
const MAX_INTENT_LABEL_LENGTH = 128;
// Kit settings arrive HTML-escaped and only quotes are unescaped, so a label holding one of these would arrive as an
// entity and never match.
const UNSAFE_LABEL_CHARACTER = /[&<>]|[^ -~]/;

// Other keys are ignored so a later kit can add a kind.
function isIntentLabels(value: unknown): boolean {
  if (!isObject(value)) {
    return false;
  }
  const labels = value.commit;
  return (
    isStringArray(labels) &&
    labels.length > 0 &&
    labels.length <= MAX_INTENT_LABELS &&
    labels.every(
      (label) =>
        label.trim() !== '' && label.length <= MAX_INTENT_LABEL_LENGTH && !UNSAFE_LABEL_CHARACTER.test(label),
    )
  );
}

// Keyed in lower case and trimmed, as the page's value is read.
function isPageValueMap(values: unknown): boolean {
  return (
    isObject(values) &&
    Object.keys(values).length > 0 &&
    Object.entries(values).every(
      ([pageValue, fill]) => pageValue !== '' && pageValue === pageValue.trim().toLowerCase() && isNonEmptyString(fill),
    )
  );
}

function isPageValueDefault(value: unknown): boolean {
  return isObject(value) && isPageValuePath(value.path) && isPageValueMap(value.values);
}

function isPageAttributeDefault(value: unknown): boolean {
  return (
    isObject(value) &&
    isPageAttributeSelector(value.selector) &&
    isPageAttributeName(value.attribute) &&
    isPageValueMap(value.values)
  );
}

// A carried value outlives the order it came from, so only a key naming a payment method may carry one, never an
// order's or a card's number.
const LAST_ARRIVAL_KEYS = ['paymenttype', 'paymentmethod', 'rawpaymenttype', 'cardtype'];

// Fields this kit does not know are ignored, as they are on the entry, so a later kit can add one.
function isAttributeDefault(value: unknown): boolean {
  if (isNonEmptyString(value)) {
    return true;
  }
  if (!isObject(value)) {
    return false;
  }

  const { byClientType, byHostname, byPaymentPick, skipRemembered, skipValues, matchGroups, matchPaymentFamily } = value;
  const { byPageValue, byPageAttribute, matchUnsent, byLastArrival } = value;
  if (value.value !== undefined && !isNonEmptyString(value.value)) {
    return false;
  }
  if (
    byLastArrival !== undefined &&
    (!isStringArray(byLastArrival) || byLastArrival.length === 0 || !byLastArrival.every(isNonEmptyString))
  ) {
    return false;
  }
  if (byPageValue !== undefined && !isPageValueDefault(byPageValue)) {
    return false;
  }
  if (byPageAttribute !== undefined && !isPageAttributeDefault(byPageAttribute)) {
    return false;
  }
  if (
    byClientType !== undefined &&
    (!isObject(byClientType) ||
      !Object.entries(byClientType).every(
        ([type, typeValue]) => CLIENT_TYPES.includes(type) && isNonEmptyString(typeValue),
      ))
  ) {
    return false;
  }
  // A page's host always reads in lower case, so any other key could never match.
  if (
    byHostname !== undefined &&
    (!isObject(byHostname) ||
      !Object.entries(byHostname).every(
        ([host, hostValue]) => host !== '' && host === host.toLowerCase() && isNonEmptyString(hostValue),
      ))
  ) {
    return false;
  }
  // Keyed by the kit's payment family names only, since a pick is only ever stored as one of them.
  if (
    byPaymentPick !== undefined &&
    (!isObject(byPaymentPick) ||
      Object.keys(byPaymentPick).length === 0 ||
      !Object.entries(byPaymentPick).every(
        ([family, familyValue]) => isPaymentFamily(family) && isNonEmptyString(familyValue),
      ))
  ) {
    return false;
  }
  if (skipRemembered !== undefined && typeof skipRemembered !== 'boolean') {
    return false;
  }
  if (matchPaymentFamily !== undefined && typeof matchPaymentFamily !== 'boolean') {
    return false;
  }
  if (matchUnsent !== undefined && (typeof matchUnsent !== 'boolean' || (matchUnsent && matchPaymentFamily === true))) {
    return false;
  }
  if (
    skipValues !== undefined &&
    (!isStringArray(skipValues) || skipValues.length === 0 || !skipValues.every(isNonEmptyString))
  ) {
    return false;
  }
  // A value the default fills can't also be one it skips, or a shopper with none would be called on a value that
  // stops the call for a shopper who holds it.
  if (isStringArray(skipValues)) {
    const skipped = skipValues.map((skipValue) => skipValue.toLowerCase());
    // Only a device's "skip" is the no-fill sentinel; as a plain or host value it is filled like any other.
    const filled = [
      value.value,
      ...Object.values(byClientType ?? {}).filter((fill) => fill !== PRESELECT_SKIP_DEFAULT),
      ...Object.values(byHostname ?? {}),
      ...Object.values(byPaymentPick ?? {}),
      ...((byLastArrival as string[] | undefined) ?? []),
      ...Object.values((byPageValue as PreselectPageValue | undefined)?.values ?? {}),
      ...Object.values((byPageAttribute as PreselectPageAttribute | undefined)?.values ?? {}),
    ];
    if (filled.some((fill) => isString(fill) && skipped.includes(fill.toLowerCase()))) {
      return false;
    }
  }
  if (matchGroups !== undefined && !isMatchGroups(matchGroups, skipValues)) {
    return false;
  }
  // byPageValue, byPageAttribute and byLastArrival never count: kits that predate them ignore them, and a default with
  // nothing else would fail them.
  return (
    value.value !== undefined || byClientType !== undefined || byHostname !== undefined || byPaymentPick !== undefined
  );
}

// An identifier goes out as written, so it must be non-empty with no whitespace or control characters.
export function isIdentifier(value: unknown): value is string {
  return (
    isNonEmptyString(value) &&
    !/\s/.test(value) &&
    !Array.from(value).some(
      (char) => char.charCodeAt(0) < 0x20 || (char.charCodeAt(0) >= 0x7f && char.charCodeAt(0) <= 0x9f),
    )
  );
}

function isIdentifierMap(map: unknown, isKey: (key: string) => boolean): boolean {
  return (
    isObject(map) &&
    Object.keys(map).length > 0 &&
    Object.entries(map).every(([key, identifier]) => isKey(key) && isIdentifier(identifier))
  );
}

// At least one of the three maps, each keyed as a default's are. Other keys are ignored so a later kit can add one.
function isAlternateTargetPageIdentifiers(value: unknown): boolean {
  if (!isObject(value)) {
    return false;
  }
  const { byPaymentPick, byHostname, byClientType } = value;
  const maps: Array<[unknown, (key: string) => boolean]> = [
    [byPaymentPick, isPaymentFamily],
    [byHostname, (host) => host !== '' && host === host.toLowerCase()],
    [byClientType, (type) => CLIENT_TYPES.includes(type)],
  ];
  const present = maps.filter(([map]) => map !== undefined);
  return present.length > 0 && present.every(([map, isKey]) => isIdentifierMap(map, isKey));
}

// Every identifier a target page's call can match this entry under.
export function getEntryTargetPageIdentifiers(entry: PreselectionConfigEntry): string[] {
  const alternates = entry.alternateTargetPageIdentifiers;
  return [
    entry.targetPageIdentifier,
    ...Object.values(alternates?.byPaymentPick ?? {}),
    ...Object.values(alternates?.byHostname ?? {}),
    ...Object.values(alternates?.byClientType ?? {}),
  ];
}

// Reasons name the field only, never its value, since they ship over the logging pipeline.
function parseEntry(
  accountId: string,
  raw: unknown,
  kind: 'entry' | 'pathnameTarget' | 'queryPathnameTarget' = 'entry',
): PreselectionConfigEntry | string {
  if (!isObject(raw)) {
    return 'not an object';
  }

  const { pathname, pathnames, targetPageIdentifier, attributeKeys, optionalAttributeKeys, identityKeys, dispatchDelayMs } = raw;
  const { triggerEventNames, releaseHoldOnRouteChange, readEmailInput, cartIntent, cartUserAttribute } = raw;
  const { checkoutStepIntent, intentSelectors, intentLabels, hosts, targetPagePathnames, targetPageId } = raw;
  const { targetPageQueryInclude, targetPageQueryExclude } = raw;
  // The older name for the same field, read until every setting has moved to the new one.
  const legacyDefaults = raw.preselectAttributeOverrides;
  const defaults = raw.preselectAttributeDefaults !== undefined ? raw.preselectAttributeDefaults : legacyDefaults;
  const widenedOptionalKeys = raw.widenedOptionalAttributeKeys;
  const { targetPageIdentifierAttribute } = raw;
  const alternateTargets = raw.alternateTargetPageIdentifiers;

  if (raw.accountId !== undefined && raw.accountId !== accountId) {
    return 'accountId';
  }
  if (!isString(pathname) || !pathname.startsWith('/')) {
    return 'pathname';
  }
  if (
    pathnames !== undefined &&
    (!isStringArray(pathnames) ||
      pathnames.length === 0 ||
      !pathnames.every((entryPathname) => entryPathname.startsWith('/')))
  ) {
    return 'pathnames';
  }
  if (!isString(targetPageIdentifier) || targetPageIdentifier === '') {
    return 'targetPageIdentifier';
  }
  // Rejected rather than dropped: without it the entry would fire under targetPageIdentifier, a target it never meets.
  // A key the kit never persists (country, language, currency and the rest of the persistence deny list) is rejected
  // too: a fire recovered after a navigation reads its saved snapshot, which holds no such key, and a target page's
  // call reads the saved attributes, which hold none either, so the entry's early call could never be matched. Checked
  // against the list as it was before keys were normalized, since one bad entry rejects the account's whole setting.
  if (
    targetPageIdentifierAttribute !== undefined &&
    (!isString(targetPageIdentifierAttribute) ||
      targetPageIdentifierAttribute.trim() === '' ||
      isLegacyPersistenceDenied(targetPageIdentifierAttribute.trim()))
  ) {
    return 'targetPageIdentifierAttribute';
  }
  // Both choose the call's identifier, so an entry names one at most.
  if (
    alternateTargets !== undefined &&
    (targetPageIdentifierAttribute !== undefined || !isAlternateTargetPageIdentifiers(alternateTargets))
  ) {
    return 'alternateTargetPageIdentifiers';
  }
  if (!isStringArray(attributeKeys) || attributeKeys.length === 0) {
    return 'attributeKeys';
  }
  if (
    optionalAttributeKeys !== undefined &&
    (!isStringArray(optionalAttributeKeys) || !optionalAttributeKeys.every((key) => attributeKeys.includes(key)))
  ) {
    return 'optionalAttributeKeys';
  }
  if (
    widenedOptionalKeys !== undefined &&
    (!isStringArray(widenedOptionalKeys) || !widenedOptionalKeys.every((key) => attributeKeys.includes(key)))
  ) {
    return 'widenedOptionalAttributeKeys';
  }
  if (
    identityKeys !== undefined &&
    (!isStringArray(identityKeys) ||
      identityKeys.length === 0 ||
      !identityKeys.every((key) => attributeKeys.includes(key)))
  ) {
    return 'identityKeys';
  }
  // A widened tab can fire without its optional and widened keys, in any casing. The launcher accepts a key that
  // call left out only when it carried every identity key, so the entry needs identityKeys outside both lists.
  if (isStringArray(widenedOptionalKeys) && widenedOptionalKeys.length > 0) {
    const relaxedKeys = (isStringArray(optionalAttributeKeys) ? optionalAttributeKeys : [])
      .concat(widenedOptionalKeys)
      .map((key) => key.toLowerCase());
    if (!isStringArray(identityKeys) || identityKeys.some((key) => relaxedKeys.includes(key.toLowerCase()))) {
      return 'identityKeys';
    }
  }
  if (
    dispatchDelayMs !== undefined &&
    (!Number.isInteger(dispatchDelayMs) ||
      (dispatchDelayMs as number) < 0 ||
      (dispatchDelayMs as number) > MAX_DISPATCH_DELAY_MS)
  ) {
    return 'dispatchDelayMs';
  }
  if (releaseHoldOnRouteChange !== undefined && typeof releaseHoldOnRouteChange !== 'boolean') {
    return 'releaseHoldOnRouteChange';
  }
  if (checkoutStepIntent !== undefined && typeof checkoutStepIntent !== 'boolean') {
    return 'checkoutStepIntent';
  }
  if (cartIntent !== undefined && typeof cartIntent !== 'boolean') {
    return 'cartIntent';
  }
  if (intentSelectors !== undefined && !isIntentSelectors(intentSelectors)) {
    return 'intentSelectors';
  }
  if (intentLabels !== undefined && (cartIntent === true || !isIntentLabels(intentLabels))) {
    return 'intentLabels';
  }
  // A page's host always reads as a bare lower-case hostname, so any other value could never match.
  if (
    hosts !== undefined &&
    (!isStringArray(hosts) || hosts.length === 0 || !hosts.every(isBareLowercaseHostname))
  ) {
    return 'hosts';
  }
  if (kind === 'entry') {
    if (targetPagePathnames !== undefined) {
      return 'targetPagePathnames';
    }
    if (targetPageId !== undefined) {
      return 'targetPageId';
    }
    if (targetPageQueryInclude !== undefined) {
      return 'targetPageQueryInclude';
    }
    if (targetPageQueryExclude !== undefined) {
      return 'targetPageQueryExclude';
    }
  } else {
    if (!TARGET_PAGE_IDENTIFIER_PATTERN.test(targetPageIdentifier)) {
      return 'targetPageIdentifier';
    }
    if (
      !isStringArray(targetPagePathnames) ||
      targetPagePathnames.length === 0 ||
      !targetPagePathnames.every(isTargetPagePathname)
    ) {
      return 'targetPagePathnames';
    }
    // Both match a call by a non-blank identifier, which a blank-only entry never does.
    if (targetPageIdentifierAttribute !== undefined || alternateTargets !== undefined) {
      return 'targetPagePathnames';
    }
    if (hosts === undefined) {
      return 'hosts';
    }
    if (!isIdentifier(targetPageId)) {
      return 'targetPageId';
    }
    if (kind === 'pathnameTarget') {
      if (targetPageQueryInclude !== undefined) {
        return 'targetPageQueryInclude';
      }
      if (targetPageQueryExclude !== undefined) {
        return 'targetPageQueryExclude';
      }
    } else {
      if (targetPageQueryInclude === undefined && targetPageQueryExclude === undefined) {
        return 'targetPageQueryInclude';
      }
      if (targetPageQueryInclude !== undefined && !isTargetPageQueryTerms(targetPageQueryInclude)) {
        return 'targetPageQueryInclude';
      }
      if (targetPageQueryExclude !== undefined && !isTargetPageQueryTerms(targetPageQueryExclude)) {
        return 'targetPageQueryExclude';
      }
      if (targetPageQueryInclude !== undefined && targetPageQueryExclude !== undefined) {
        const lowerExclude = targetPageQueryExclude.map((term) => term.toLowerCase());
        if (
          targetPageQueryInclude.some((includeTerm) => {
            const lowerInclude = includeTerm.toLowerCase();
            return lowerExclude.some((excludeTerm) => lowerInclude.includes(excludeTerm));
          })
        ) {
          return 'targetPageQueryExclude';
        }
      }
    }
    const triggerPathnames = isStringArray(pathnames) ? [pathname, ...pathnames] : [pathname];
    if (
      targetPagePathnames.some((target) =>
        triggerPathnames.some((trigger) => pathPatternsIntersect(target, trigger)),
      )
    ) {
      return 'targetPagePathnames';
    }
  }
  // The form fills the email key, or on an entry with no email key in any casing, the hashed one.
  const formEmailKey = attributeKeys.includes('email')
    ? 'email'
    : !attributeKeys.some((key) => key.toLowerCase() === 'email') && attributeKeys.includes('emailsha256')
      ? 'emailsha256'
      : undefined;
  if (
    readEmailInput !== undefined &&
    (typeof readEmailInput !== 'boolean' ||
      formEmailKey === undefined ||
      // The runtime matches optional keys in any casing, so an 'Email' key would make email optional too.
      [optionalAttributeKeys, widenedOptionalKeys].some(
        (keys) => isStringArray(keys) && keys.some((key) => key.toLowerCase() === formEmailKey),
      ) ||
      // A default makes its key optional too, and would send a guessed email as the shopper's.
      (isObject(defaults) && Object.keys(defaults).some((key) => key.toLowerCase() === formEmailKey)))
  ) {
    return 'readEmailInput';
  }
  if (raw.preselectAttributeDefaults !== undefined && legacyDefaults !== undefined) {
    return 'preselectAttributeDefaults';
  }
  // No default on an email or identity key, in any casing, which would send a guess as the shopper's own. Under the
  // older name, a value the released kit accepted as an override is dropped instead, so a setting that worked keeps
  // its entries.
  let parsedDefaults: Record<string, unknown> | undefined;
  if (defaults !== undefined) {
    const defaultsReason =
      raw.preselectAttributeDefaults !== undefined ? 'preselectAttributeDefaults' : 'preselectAttributeOverrides';
    if (!isObject(defaults)) {
      return defaultsReason;
    }
    const identityKeysLower = (isStringArray(identityKeys) ? identityKeys : []).map((key) => key.toLowerCase());
    const isValidDefault = ([key, value]: [string, unknown]): boolean =>
      isAttributeDefault(value) &&
      attributeKeys.includes(key) &&
      !isPreselectEmailKey(key) &&
      !identityKeysLower.includes(key.toLowerCase()) &&
      (!isObject(value) || value.byLastArrival === undefined || LAST_ARRIVAL_KEYS.includes(normalizeAttributeKey(key)));
    const wasAcceptedEmailDefault = ([key, value]: [string, unknown]): boolean =>
      isAttributeDefault(value) &&
      attributeKeys.includes(key) &&
      isPreselectEmailKey(key) &&
      !['email', 'emailsha256'].includes(key.toLowerCase()) &&
      !identityKeysLower.includes(key.toLowerCase());
    const wasAcceptedOverride = ([key, value]: [string, unknown]): boolean =>
      legacyDefaults !== undefined &&
      isString(value) &&
      attributeKeys.includes(key) &&
      !(isStringArray(identityKeys) && identityKeys.includes(key));
    const defaultEntries = Object.entries(defaults);
    if (
      !defaultEntries.every(
        (defaultEntry) =>
          isValidDefault(defaultEntry) || wasAcceptedEmailDefault(defaultEntry) || wasAcceptedOverride(defaultEntry),
      )
    ) {
      return defaultsReason;
    }
    parsedDefaults = Object.fromEntries(defaultEntries.filter(isValidDefault));
  }
  if (
    triggerEventNames !== undefined &&
    (!isStringArray(triggerEventNames) ||
      triggerEventNames.length === 0 ||
      triggerEventNames.some((name) => name === ''))
  ) {
    return 'triggerEventNames';
  }

  const entry: PreselectionConfigEntry = { accountId, pathname, targetPageIdentifier, attributeKeys };
  const copyDefined = (source: Record<string, unknown>, target: object, keys: string[]): void =>
    keys.forEach((key) => {
      if (source[key] !== undefined) {
        (target as Record<string, unknown>)[key] = source[key];
      }
    });
  copyDefined(raw, entry, ['pathnames']);
  if (targetPageIdentifierAttribute !== undefined) {
    entry.targetPageIdentifierAttribute = targetPageIdentifierAttribute.trim();
  }
  if (alternateTargets !== undefined) {
    entry.alternateTargetPageIdentifiers = {};
    copyDefined(alternateTargets as Record<string, unknown>, entry.alternateTargetPageIdentifiers, [
      'byPaymentPick',
      'byHostname',
      'byClientType',
    ]);
  }
  copyDefined(raw, entry, [
    'optionalAttributeKeys',
    'widenedOptionalAttributeKeys',
    'identityKeys',
    'dispatchDelayMs',
    'releaseHoldOnRouteChange',
    'checkoutStepIntent',
    'intentSelectors',
    'intentLabels',
    'hosts',
    'readEmailInput',
  ]);
  if (kind === 'pathnameTarget') {
    copyDefined(raw, entry, ['targetPagePathnames', 'targetPageId']);
  } else if (kind === 'queryPathnameTarget') {
    copyDefined(raw, entry, [
      'targetPagePathnames',
      'targetPageId',
      'targetPageQueryInclude',
      'targetPageQueryExclude',
    ]);
  }
  if (parsedDefaults !== undefined) {
    entry.preselectAttributeDefaults = parsedDefaults as PreselectionConfigEntry['preselectAttributeDefaults'];
  }
  copyDefined(raw, entry, ['triggerEventNames', 'cartIntent']);
  // Kept only as a non-empty string on a cartIntent entry; any other value is dropped rather than rejected.
  if (cartIntent === true && isString(cartUserAttribute) && cartUserAttribute !== '') {
    entry.cartUserAttribute = cartUserAttribute;
  }
  return entry;
}

// Any invalid entry rejects the whole setting, so a partial config can never replace a working one.
export function parsePreselectionConfigSetting(accountId: string, setting: string): PreselectionConfigSettingResult {
  const payload = parseKitSettingJson(setting);
  if (payload === undefined) {
    return { error: 'invalid JSON' };
  }

  if (!isObject(payload)) {
    return { error: 'not an object' };
  }
  if (payload.schemaVersion !== SUPPORTED_SCHEMA_VERSION) {
    return { error: 'schemaVersion' };
  }
  if (!Array.isArray(payload.entries)) {
    return { error: 'entries' };
  }
  if (payload.pathnameTargets !== undefined && !Array.isArray(payload.pathnameTargets)) {
    return { error: 'pathnameTargets' };
  }
  if (payload.queryPathnameTargets !== undefined && !Array.isArray(payload.queryPathnameTargets)) {
    return { error: 'queryPathnameTargets' };
  }

  const entries: PreselectionConfigEntry[] = [];
  const allIdentifiers = new Set<string>();

  for (let i = 0; i < payload.entries.length; i++) {
    const entry = parseEntry(accountId, payload.entries[i], 'entry');
    if (isString(entry)) {
      return { error: `entry ${i + 1} ${entry}` };
    }
    // A target page's call must name one entry, so no two entries share any identifier.
    const targets = getEntryTargetPageIdentifiers(entry);
    if (targets.some((id) => allIdentifiers.has(id))) {
      return { error: `entry ${i + 1} targetPageIdentifier` };
    }
    targets.forEach((id) => allIdentifiers.add(id));
    entries.push(entry);
  }

  const allBlankOnly: PreselectionConfigEntry[] = [];
  const parseBlankOnlyCollection = (
    rawList: unknown[],
    kind: 'pathnameTarget' | 'queryPathnameTarget',
  ): PreselectionConfigEntry[] | string => {
    const parsed: PreselectionConfigEntry[] = [];
    for (let i = 0; i < rawList.length; i++) {
      const entry = parseEntry(accountId, rawList[i], kind);
      if (isString(entry)) {
        return `${kind} ${i + 1} ${entry}`;
      }
      // Identifiers stay unique across entries, pathnameTargets and queryPathnameTargets.
      const targets = getEntryTargetPageIdentifiers(entry);
      if (targets.some((id) => allIdentifiers.has(id))) {
        return `${kind} ${i + 1} targetPageIdentifier`;
      }
      if (entry.targetPagePathnames && entry.hosts) {
        const entryHosts = entry.hosts;
        const entryTargets = entry.targetPagePathnames;
        const entryTriggers = entry.pathnames ? [entry.pathname, ...entry.pathnames] : [entry.pathname];
        const targetOverlaps = allBlankOnly.some(
          (existing) =>
            existing.targetPagePathnames !== undefined &&
            existing.hosts !== undefined &&
            existing.hosts.some((host) => entryHosts.includes(host)) &&
            existing.targetPagePathnames.some((existingTarget) =>
              entryTargets.some((target) => pathPatternsIntersect(existingTarget, target)),
            ),
        );
        if (targetOverlaps) {
          return `${kind} ${i + 1} targetPagePathnames`;
        }
        if (kind === 'queryPathnameTarget') {
          const triggerOverlaps = allBlankOnly.some((existing) => {
            if (existing.hosts === undefined || !existing.hosts.some((host) => entryHosts.includes(host))) {
              return false;
            }
            const existingTriggers = existing.pathnames ? [existing.pathname, ...existing.pathnames] : [existing.pathname];
            return existingTriggers.some((existingTrigger) =>
              entryTriggers.some((entryTrigger) => pathPatternsIntersect(existingTrigger, entryTrigger)),
            );
          });
          if (triggerOverlaps) {
            return `${kind} ${i + 1} pathname`;
          }
        }
        const shadowedByOrdinary = entries.some((ordinary) => {
          const hostOverlaps =
            ordinary.hosts === undefined || ordinary.hosts.some((host) => entryHosts.includes(host));
          if (!hostOverlaps) {
            return false;
          }
          const ordinaryTriggers = ordinary.pathnames ? [ordinary.pathname, ...ordinary.pathnames] : [ordinary.pathname];
          return ordinaryTriggers.some((ordinaryTrigger) =>
            entryTriggers.some((entryTrigger) => pathPatternsIntersect(ordinaryTrigger, entryTrigger)),
          );
        });
        if (shadowedByOrdinary) {
          return `${kind} ${i + 1} pathname`;
        }
      }
      targets.forEach((id) => allIdentifiers.add(id));
      allBlankOnly.push(entry);
      parsed.push(entry);
    }
    return parsed;
  };

  let pathnameTargets: PreselectionConfigEntry[] | undefined;
  if (payload.pathnameTargets !== undefined) {
    const parsed = parseBlankOnlyCollection(payload.pathnameTargets, 'pathnameTarget');
    if (isString(parsed)) {
      return { error: parsed };
    }
    pathnameTargets = parsed;
  }

  let queryPathnameTargets: PreselectionConfigEntry[] | undefined;
  if (payload.queryPathnameTargets !== undefined) {
    const parsed = parseBlankOnlyCollection(payload.queryPathnameTargets, 'queryPathnameTarget');
    if (isString(parsed)) {
      return { error: parsed };
    }
    queryPathnameTargets = parsed;
  }

  const result: {
    entries: PreselectionConfigEntry[];
    pathnameTargets?: PreselectionConfigEntry[];
    queryPathnameTargets?: PreselectionConfigEntry[];
  } = { entries };
  if (pathnameTargets !== undefined) {
    result.pathnameTargets = pathnameTargets;
  }
  if (queryPathnameTargets !== undefined) {
    result.queryPathnameTargets = queryPathnameTargets;
  }
  return result;
}
