import {
  PRESELECT_SKIP_DEFAULT,
  type PreselectAlternateTargetPageIdentifiers,
  type PreselectAttributeDefault,
  type PreselectClientType,
  type PreselectionConfigEntry,
} from './preselectionConfig';
import { getEntryTargetPageIdentifiers, isIdentifier } from './preselectionConfigSetting';
import { readPreselectPaymentPick } from './preselectArrivalStorage';
import {
  clearPreselectLastArrivalsForPage,
  readPreselectLastArrival,
  recordPreselectLastArrival,
} from './lastArrivalStorage';
import { type PreselectDiagnosticDetails } from './diagnosticTiming';
import {
  classifyPaymentFamily,
  isArrivalPaymentKey,
  isArrivalPaymentValue,
  type PaymentFamily,
} from '../paymentFamily';
import { isEmpty, isObject, isString, readOwnValue } from '../utils';
import { getUserId, type PreselectHost } from './hostChecks';
import {
  findPreselectionConfig,
  getBlankOnlyPreselectionEntries,
  getPreselectionEntries,
  intentPathHistory,
  latestEntryVisits,
  pathnameMatches,
  usesTargetPageIdentifierAttribute,
} from './entries';
import { isPreselectEmailKey } from './emailKeys';
import { readPageAttributeFill, readPageValueFill } from './pageValue';

// Names, comma-joined, the keys a speculative call sent with the entry's default. A name goes out only when it matches
// PRESELECT_DEFAULTED_NAME_PATTERN, and at most PRESELECT_DEFAULTED_MAX_NAMES of them. The persistence deny list keeps
// it off every later call.
export const PRESELECT_DEFAULTED_ATTRIBUTE = 'rokt.preselectdefaulted';
const PRESELECT_DEFAULTED_NAME_PATTERN = /^[A-Za-z][A-Za-z0-9_.]{0,63}$/;
const PRESELECT_DEFAULTED_MAX_NAMES = 16;

export function isBlankIdentifier(identifier: unknown): boolean {
  return identifier === undefined || identifier === null || (isString(identifier) && identifier.trim() === '');
}

function matchesTargetPageQuery(entry: PreselectionConfigEntry, lowerQuery: string): boolean {
  if (
    entry.targetPageQueryInclude !== undefined &&
    !entry.targetPageQueryInclude.some((term) => lowerQuery.includes(term.toLowerCase()))
  ) {
    return false;
  }
  if (
    entry.targetPageQueryExclude !== undefined &&
    entry.targetPageQueryExclude.some((term) => lowerQuery.includes(term.toLowerCase()))
  ) {
    return false;
  }
  return true;
}

// The entry a target page's own call goes to. Non-blank identifiers (and any legacy ordinary entry matching an exact
// string identifier) match ordinary entries, excluding blank-only entries. A blank identifier that matches no ordinary
// entry matches only blank-only entries (those setting targetPagePathnames) on a listed host, matching pathname, and
// optional query include/exclude lists, failing closed when more than one matches. A call that matches more than one
// entry goes to none.
export function findPreselectionConfigByIdentifier(
  accountId: string | null | undefined,
  identifier: unknown,
  attributes?: Record<string, unknown>,
  pathname: string = typeof window !== 'undefined' ? window.location.pathname : '',
  hostname: string = typeof window !== 'undefined' ? window.location.hostname : '',
  search: string = typeof window !== 'undefined' ? window.location.search : '',
): PreselectionConfigEntry | undefined {
  if (!accountId) {
    return undefined;
  }

  if (isString(identifier)) {
    const ordinaryMatches = getPreselectionEntries(accountId).filter((entry) => {
      if (entry.targetPagePathnames !== undefined) {
        return false;
      }
      return entry.targetPageIdentifierAttribute === undefined
        ? getEntryTargetPageIdentifiers(entry).includes(identifier)
        : attributes !== undefined && getCallIdentifier(entry, attributes) === identifier;
    });
    if (ordinaryMatches.length > 0) {
      return ordinaryMatches.length === 1 ? ordinaryMatches[0] : undefined;
    }
  }

  if (!isBlankIdentifier(identifier)) {
    return undefined;
  }

  const normalizedHost = hostname.toLowerCase();
  const rawQuery = search.startsWith('?') ? search.slice(1) : search;
  const lowerQuery = rawQuery.toLowerCase();
  const blankMatches = getBlankOnlyPreselectionEntries(accountId).filter(
    (entry) =>
      entry.targetPagePathnames !== undefined &&
      entry.hosts !== undefined &&
      entry.hosts.includes(normalizedHost) &&
      entry.targetPagePathnames.some((pattern) => pathnameMatches(pattern, pathname)) &&
      matchesTargetPageQuery(entry, lowerQuery),
  );
  return blankMatches.length === 1 ? blankMatches[0] : undefined;
}

// The value under key in any casing: the exact spelling first, else the one value every other spelling agrees on.
export function readValueInAnyCasing(source: Record<string, unknown>, key: string): unknown {
  const exact = readOwnValue(source, key);
  if (!isEmpty(exact)) {
    return exact;
  }
  const lowerKey = key.toLowerCase();
  const values = Object.keys(source)
    .filter((name) => name.toLowerCase() === lowerKey && !isEmpty(source[name]))
    .map((name) => source[name]);
  return values.length > 0 && values.every((value) => value === values[0]) ? values[0] : undefined;
}

const kitLoadedAt = Date.now();

function matchesOnlyThisEntry(configEntry: PreselectionConfigEntry, pathname: string): boolean {
  return findPreselectionConfig(configEntry.accountId, pathname) === configEntry;
}

// Updates the cached entry visit cutoff from intentPathHistory when the shopper is on configEntry's route.
export function recordEntryVisit(configEntry: PreselectionConfigEntry): void {
  latestEntryVisitSince(configEntry);
}

// When the shopper entered their most recent visit to this entry's route on this page: walk back past any later
// routes to the latest step owned by configEntry, then to the start of that contiguous run.
function latestEntryVisitSince(configEntry: PreselectionConfigEntry): number | undefined {
  const key = `${configEntry.accountId}:${configEntry.targetPageIdentifier}`;
  const saved = latestEntryVisits.get(key);
  let i = intentPathHistory.length - 1;
  while (i >= 0 && !matchesOnlyThisEntry(configEntry, intentPathHistory[i].pathname)) {
    i -= 1;
  }
  if (i < 0) {
    return saved?.enteredAt;
  }
  const latestSeq = intentPathHistory[i].seq;
  let enteredAt = intentPathHistory[i].since;
  while (i > 0 && matchesOnlyThisEntry(configEntry, intentPathHistory[i - 1].pathname)) {
    i -= 1;
    enteredAt = intentPathHistory[i].since;
  }
  // If the contiguous run reaches the oldest kept step and connects without a gap to the saved visit,
  // the shopper never left this entry, so keep the earlier entry time.
  if (i === 0 && saved && saved.lastSeq >= intentPathHistory[0].seq - 1) {
    enteredAt = Math.min(saved.enteredAt, enteredAt);
  }
  latestEntryVisits.set(key, { enteredAt, lastSeq: latestSeq });
  return enteredAt;
}

// The payment pick an entry's call reads. An entry with alternate target pages counts a pick only when made since
// the shopper entered their latest visit to the entry's route on this page, so one left by an abandoned checkout
// never sends a later one to another page or fills that call's payment default, while later page views on the same
// entry route never drop a pick made during this checkout. Other entries read the pick as before.
export function readEntryPaymentPick(configEntry: PreselectionConfigEntry): PaymentFamily | undefined {
  const { accountId, targetPageIdentifier } = configEntry;
  if (!configEntry.alternateTargetPageIdentifiers) {
    return readPreselectPaymentPick(accountId, targetPageIdentifier);
  }
  const since = latestEntryVisitSince(configEntry) ?? kitLoadedAt;
  return readPreselectPaymentPick(accountId, targetPageIdentifier, since);
}

// The alternate target page this call names: the shopper's payment pick first, then the page's host, then the device.
function pickAlternateTargetPageIdentifier(
  configEntry: PreselectionConfigEntry,
  alternates: PreselectAlternateTargetPageIdentifiers,
): string | undefined {
  return alternateTargetPageIdentifierFor(
    alternates,
    alternates.byPaymentPick ? readEntryPaymentPick(configEntry) : undefined,
  );
}

export function alternateTargetPageIdentifierFor(
  alternates: PreselectAlternateTargetPageIdentifiers,
  paymentPick: PaymentFamily | undefined,
): string | undefined {
  const { byPaymentPick, byHostname, byClientType } = alternates;
  const clientType = byClientType ? getPreselectClientType(navigator.userAgent) : undefined;
  return [
    byPaymentPick && paymentPick ? readOwnValue(byPaymentPick, paymentPick) : undefined,
    byHostname ? readOwnValue(byHostname, window.location.hostname) : undefined,
    byClientType && clientType ? readOwnValue(byClientType, clientType) : undefined,
  ].find(isString);
}

// The identifier a call for this entry goes out under: its own value of targetPageIdentifierAttribute, trimmed, when
// the entry names one, else the alternate target page it picks, else targetPageIdentifier. Undefined when that value is
// not a non-empty string free of whitespace and control characters once trimmed, so no call goes out under it.
export function getCallIdentifier(
  configEntry: PreselectionConfigEntry,
  attributes: Record<string, unknown>,
): string | undefined {
  const key = configEntry.targetPageIdentifierAttribute;
  if (key === undefined) {
    const alternates = configEntry.alternateTargetPageIdentifiers;
    return (
      (alternates ? pickAlternateTargetPageIdentifier(configEntry, alternates) : undefined) ??
      configEntry.targetPageIdentifier
    );
  }
  const value = readValueInAnyCasing(attributes, key);
  if (!isString(value)) {
    return undefined;
  }
  const trimmed = value.trim();
  return isIdentifier(trimmed) ? trimmed : undefined;
}

// Applies the fills getPreselectAttributeDefaults chose, dropping each filled key's other spellings. Applied to the
// speculative call only, so a guess is never cached as the shopper's own value.
export function applyPreselectAttributeDefaults(
  attributes: Record<string, unknown>,
  fills: Record<string, string> | undefined,
): Record<string, unknown> {
  if (!fills) {
    return attributes;
  }

  const filledKeys = new Set(Object.keys(fills).map((key) => key.toLowerCase()));
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(attributes)) {
    if (!filledKeys.has(key.toLowerCase())) {
      result[key] = value;
    }
  }
  return { ...result, ...fills };
}

// Only the exact 'widened' variant counts; any other value, or none, is a standard tab.
export function isWidenedTab(host: PreselectHost): boolean {
  return host.getPreselectVariant() === 'widened';
}

// The Rokt launcher's device classes from the user agent: its mobile operating systems first, then the desktop ones
// it recognises. A user agent naming neither has no class, so only a default's plain value applies to it.
const MOBILE_OS_PATTERN = /iP(hone|od|ad)|Android|BlackBerry|BB10|IEMobile|Kindle/;
const DESKTOP_OS_PATTERN =
  /Win(dows|16|95|98|CE)|Pocket Internet Explorer|OpenBSD|SunOS|CrOS|Linux|X11|Mac_PowerPC|Macintosh|QNX|BeOS|OS\/2/;

export function getPreselectClientType(userAgent: string): PreselectClientType | undefined {
  if (MOBILE_OS_PATTERN.test(userAgent)) {
    return 'MobileWeb';
  }
  return DESKTOP_OS_PATTERN.test(userAgent) ? 'DesktopWeb' : undefined;
}

// A device's skip wins over everything; otherwise the page's mapped value (window, then element), then the value the
// target page last sent unless the shopper's payment pick names another family (or, for a value of no known family,
// maps to a value), then that pick, then the page's host, then the device, then the plain value.
export function resolvePreselectAttributeDefault(
  attributeDefault: string | PreselectAttributeDefault,
  paymentPick: PaymentFamily | undefined,
  lastArrival?: string,
): string | undefined {
  if (isString(attributeDefault)) {
    return attributeDefault;
  }

  const clientType = getPreselectClientType(navigator.userAgent);
  const byClientType = clientType ? attributeDefault.byClientType?.[clientType] : undefined;
  if (byClientType === PRESELECT_SKIP_DEFAULT) {
    return undefined;
  }
  const byPaymentPick =
    paymentPick && attributeDefault.byPaymentPick
      ? (readOwnValue(attributeDefault.byPaymentPick, paymentPick) as string | undefined)
      : undefined;
  const byHostname = attributeDefault.byHostname
    ? (readOwnValue(attributeDefault.byHostname, window.location.hostname) as string | undefined)
    : undefined;
  const byPageValue = attributeDefault.byPageValue ? readPageValueFill(attributeDefault.byPageValue) : undefined;
  const byPageAttribute = attributeDefault.byPageAttribute
    ? readPageAttributeFill(attributeDefault.byPageAttribute)
    : undefined;
  const lastArrivalFamily = lastArrival === undefined ? undefined : classifyPaymentFamily(lastArrival);
  // A carried value of no known family ('jcb', 'ach') may belong to any pick, so only a mapped pick beats it.
  const byLastArrival =
    lastArrival !== undefined &&
    (paymentPick === undefined ||
      (lastArrivalFamily === undefined ? byPaymentPick === undefined : lastArrivalFamily === paymentPick))
      ? lastArrival
      : undefined;
  return (
    byPageValue ??
    byPageAttribute ??
    byLastArrival ??
    byPaymentPick ??
    byHostname ??
    byClientType ??
    attributeDefault.value
  );
}

export function readLastArrivalFill(
  host: PreselectHost,
  configEntry: PreselectionConfigEntry,
  key: string,
): string | undefined {
  const attributeDefault = readOwnValue(configEntry.preselectAttributeDefaults ?? {}, key);
  const listed = isObject(attributeDefault) ? (attributeDefault as PreselectAttributeDefault).byLastArrival : undefined;
  return listed
    ? readPreselectLastArrival(
        configEntry.accountId,
        configEntry.targetPageIdentifier,
        key,
        listed,
        getUserId(host.filteredUser),
      )
    : undefined;
}

export function recordPreselectLastArrivals(
  configEntry: PreselectionConfigEntry,
  attributes: Record<string, unknown>,
  mpid: string,
): void {
  // Each call replaces the page's records, so a key whose carry list was removed keeps nothing from before it.
  clearPreselectLastArrivalsForPage(configEntry.accountId, configEntry.targetPageIdentifier);
  for (const [key, attributeDefault] of Object.entries(configEntry.preselectAttributeDefaults ?? {})) {
    if (isString(attributeDefault) || !attributeDefault.byLastArrival) {
      continue;
    }
    const sent = readValueInAnyCasing(attributes, key);
    if (isString(sent) && attributeDefault.byLastArrival.includes(sent)) {
      recordPreselectLastArrival(configEntry.accountId, configEntry.targetPageIdentifier, key, sent, mpid);
    }
  }
}

// Read only for an entry with a default the pick can change, so no other entry touches the tab's record.
function readDefaultPaymentPick(configEntry: PreselectionConfigEntry): PaymentFamily | undefined {
  const defaults = Object.values(configEntry.preselectAttributeDefaults ?? {});
  return defaults.some(isPickSensitiveDefault) ? readEntryPaymentPick(configEntry) : undefined;
}

// A carried value gives way to a pick of another family, so a default that carries one reads the pick even without
// byPaymentPick.
export function isPickSensitiveDefault(attributeDefault: unknown): attributeDefault is PreselectAttributeDefault {
  return (
    isObject(attributeDefault) &&
    ((attributeDefault as PreselectAttributeDefault).byPaymentPick !== undefined ||
      (attributeDefault as PreselectAttributeDefault).byLastArrival !== undefined)
  );
}

function getHeldKeys(source: Record<string, unknown>): Set<string> {
  return new Set(
    Object.keys(source)
      .filter((key) => !isEmpty(source[key]))
      .map((key) => key.toLowerCase()),
  );
}

// Defaults with explicit matching or skipping rules apply to both arms; other defaults remain standard-only.
function defaultAppliesToTab(host: PreselectHost, attributeDefault: string | PreselectAttributeDefault): boolean {
  return (
    !isWidenedTab(host) ||
    (!isString(attributeDefault) && !!(attributeDefault.matchGroups || attributeDefault.skipValues))
  );
}

// The defaults this call fills, keyed as the entry spells them: each key these attributes, the call's identities
// and its saved attributes leave empty in every casing, since applying a fill drops the key's other spellings. A
// saved value counts only where the default does not skip remembered values.
export function getPreselectAttributeDefaults(
  host: PreselectHost,
  configEntry: PreselectionConfigEntry,
  attributes: Record<string, unknown>,
): Record<string, string> {
  const defaults = configEntry.preselectAttributeDefaults;
  if (!defaults) {
    return {};
  }

  const heldKeys = new Set([...getHeldKeys(host.getUserIdentities()), ...getHeldKeys(attributes)]);
  const savedKeys = getHeldKeys(host.userAttributes ?? {});
  const paymentPick = readDefaultPaymentPick(configEntry);
  const fills: Record<string, string> = {};
  for (const key of Object.keys(defaults)) {
    const lowerKey = key.toLowerCase();
    // The parser bars email and emailsha256, but only the kit knows the account's mapped hashed-email key, which a
    // guess would go out as just the same.
    if (
      !defaultAppliesToTab(host, defaults[key]) ||
      isPreselectEmailKey(key, host.mappedEmailSha256Key) ||
      heldKeys.has(lowerKey) ||
      (savedKeys.has(lowerKey) && !skipsRememberedValues(host, configEntry, key))
    ) {
      continue;
    }
    const lastArrival = readLastArrivalFill(host, configEntry, key);
    const value = resolvePreselectAttributeDefault(defaults[key], paymentPick, lastArrival);
    if (value !== undefined) {
      fills[key] = value;
    }
  }
  return fills;
}

// Only while the key takes a default on this tab: with none to send, a saved value still beats an empty key.
export function skipsRememberedValues(host: PreselectHost, configEntry: PreselectionConfigEntry, key: string): boolean {
  const attributeDefault = readOwnValue(configEntry.preselectAttributeDefaults ?? {}, key);
  return (
    isObject(attributeDefault) &&
    attributeDefault.skipRemembered === true &&
    defaultAppliesToTab(host, attributeDefault as PreselectAttributeDefault) &&
    !isPreselectEmailKey(key, host.mappedEmailSha256Key) &&
    resolvePreselectAttributeDefault(
      attributeDefault as PreselectAttributeDefault,
      readDefaultPaymentPick(configEntry),
      readLastArrivalFill(host, configEntry, key),
    ) !== undefined
  );
}

// The defaulted key whose value the call would send, under any spelling and in any casing, is one its default skips.
// Read from what the call sends, after every source, filter and fill, so a stale value the call drops never stops it.
// Any spelling is enough, and a wrong skip costs only the speed-up, as the target page makes its own call. The parser
// keeps a default's own fills out of its skipValues, so a guess never stops a call.
export function findSkippedDefaultKey(
  configEntry: PreselectionConfigEntry,
  outgoing: Record<string, unknown>,
): string | undefined {
  const defaults = configEntry.preselectAttributeDefaults ?? {};
  return Object.keys(defaults).find((key) => {
    const attributeDefault = defaults[key];
    if (isString(attributeDefault) || !attributeDefault.skipValues) {
      return false;
    }
    const skipValues = attributeDefault.skipValues.map((value) => value.toLowerCase());
    return Object.keys(outgoing).some((name) => {
      const value = outgoing[name];
      return (
        name.toLowerCase() === key.toLowerCase() &&
        (isString(value) || typeof value === 'number' || typeof value === 'boolean') &&
        skipValues.includes(String(value).toLowerCase())
      );
    });
  });
}

// Reported only when the launcher names one of the two arms, so the line never carries anything else it holds.
export function preselectVariantDetail(host: PreselectHost): PreselectDiagnosticDetails {
  const variant = host.getPreselectVariant();
  return variant === 'widened' || variant === 'standard' ? { variant } : {};
}

// The launcher compares identityKeys strictly on arrival, so a defaulted key the confirmation page leaves empty makes
// the live call instead of keeping an offer picked on a guess. Only on an entry that already declares identityKeys:
// the launcher treats a call that sent every strict key as identified and then forgives keys that call never sent,
// which a defaulted key alone would switch on. A key matched by payment family whose value names a family stays out,
// because the launcher never reads a match token on an identity key; its token keeps it strict instead (see
// getPreselectCacheMatchTokens). That holds only while the target page's call under this identifier is sure to find
// the entry, since a call that finds none sends no token. A key whose default sets matchUnsent stays out under the same
// condition, unless the launcher reads it as an identity (LAUNCHER_IDENTITY_KEYS), so a target page that sends it no
// value keeps the offers, while any value it does send is still compared; its token stops a value sent under another
// spelling from passing as none.
export function getPreselectCacheIdentityKeys(
  configEntry: PreselectionConfigEntry | undefined,
  fills: Record<string, string> | undefined,
  outgoing: Record<string, unknown>,
  identifier?: string,
): string[] | undefined {
  const identityKeys = configEntry?.identityKeys;
  if (!configEntry || !identityKeys?.length || !fills) {
    return identityKeys;
  }
  const defaults = configEntry.preselectAttributeDefaults;
  const targetPageCallFindsEntry =
    configEntry.targetPagePathnames !== undefined ||
    (!usesTargetPageIdentifierAttribute(configEntry.accountId) &&
      findPreselectionConfigByIdentifier(configEntry.accountId, identifier) === configEntry);
  const isLeftOut = (key: string): boolean =>
    targetPageCallFindsEntry &&
    ((matchesUnsent(defaults?.[key]) && !isLauncherIdentityKey(key)) ||
      (matchesByPaymentFamily(defaults?.[key]) && classifyPaymentFamily(fills[key]) !== undefined));
  const defaultedKeys = getSentPreselectDefaults(fills, outgoing).filter((key) => !isLeftOut(key));
  return defaultedKeys.length > 0 ? [...identityKeys, ...defaultedKeys] : identityKeys;
}

// For each key the call still sends with its default, the group holding the filled value, so the launcher keeps the
// cached offers when the target page sends any value in it. A fill in no group is left to the exact compare.
export function getPreselectCacheMatchValues(
  configEntry: PreselectionConfigEntry | undefined,
  fills: Record<string, string> | undefined,
  outgoing: Record<string, unknown>,
): Record<string, string[]> | undefined {
  const defaults = configEntry?.preselectAttributeDefaults;
  if (!defaults || !fills) {
    return undefined;
  }
  const matchValues: Record<string, string[]> = {};
  getSentPreselectDefaults(fills, outgoing).forEach((key) => {
    const attributeDefault = defaults[key];
    const group = isString(attributeDefault)
      ? undefined
      : attributeDefault?.matchGroups?.find((matchGroup) => matchGroup.includes(fills[key]));
    if (group) {
      matchValues[key] = group;
    }
  });
  return Object.keys(matchValues).length > 0 ? matchValues : undefined;
}

// Sent by a target page call that has no value the launcher can read under a family-matched key. Only target page calls
// send it, so it never equals a cached token.
const NO_PAYMENT_VALUE_TOKEN = 'none';

// Sent under a matchUnsent key: DEFAULTED_TOKEN by a speculative call that sends the key's default, and
// OTHER_SPELLING_TOKEN by a target page call that sends the key under another spelling, or that sends a payment key no
// value under its own name but a payment value under another name describeArrivalPayment reads, which the launcher
// would otherwise read as no value.
const DEFAULTED_TOKEN = 'default';
const OTHER_SPELLING_TOKEN = 'other';

function matchesByPaymentFamily(attributeDefault: string | PreselectAttributeDefault | undefined): boolean {
  return !isString(attributeDefault) && attributeDefault?.matchPaymentFamily === true;
}

function matchesUnsent(attributeDefault: string | PreselectAttributeDefault | undefined): boolean {
  return !isString(attributeDefault) && attributeDefault?.matchUnsent === true;
}

// Keys the launcher reads as identities whatever the entry declares, folded as it folds them. It ignores a match token
// on any of them, so a matchUnsent default on one stays strict rather than lose its other-spelling token. Mirrors the
// launcher's own list of undeclared identity keys; keep the two in sync.
const LAUNCHER_IDENTITY_KEYS = new Set([
  'email',
  'identityemail',
  'emailsha256',
  'hashedemail',
  'emailmd5',
  'phone',
  'identityphone',
  'mobile',
  'mobilenumber',
  'mobilephonenumber',
  'mobilesha256',
]);

function isLauncherIdentityKey(key: string): boolean {
  return LAUNCHER_IDENTITY_KEYS.has(key.toLowerCase().replace(/[^a-z0-9]/g, ''));
}

// For each key whose default matches by payment family, the family of the value this call sends, on the speculative
// call and the target page call alike, so the launcher keeps the cached offers for any value of that family. A value
// that names no family sends no token and is left to the exact compare. A target page call with no value under the key,
// or one that also sends it under another spelling, sends NO_PAYMENT_VALUE_TOKEN, so an offer picked for one payment
// type is never kept when the target page names none. A key whose default sets matchUnsent sends DEFAULTED_TOKEN from a
// speculative call that sends its default, the only use of fills, and OTHER_SPELLING_TOKEN from a target page call that
// sends the key under another spelling, or a payment key only under another payment name.
export function getPreselectCacheMatchTokens(
  configEntry: PreselectionConfigEntry | undefined,
  outgoing: Record<string, unknown>,
  isTargetPageCall: boolean,
  fills?: Record<string, string>,
): Record<string, string> | undefined {
  const defaults = configEntry?.preselectAttributeDefaults;
  if (!defaults) {
    return undefined;
  }
  const matchTokens: Record<string, string> = {};
  const sentDefaults = !isTargetPageCall && fills ? getSentPreselectDefaults(fills, outgoing) : [];
  Object.keys(defaults).forEach((key) => {
    if (matchesUnsent(defaults[key])) {
      if (isTargetPageCall ? hasOtherSpellingOrPaymentName(outgoing, key) : sentDefaults.includes(key)) {
        matchTokens[key] = isTargetPageCall ? OTHER_SPELLING_TOKEN : DEFAULTED_TOKEN;
      }
      return;
    }
    if (!matchesByPaymentFamily(defaults[key])) {
      return;
    }
    const value = readOwnValue(outgoing, key);
    const isUnreadable = hasOtherSpelling(outgoing, key) || isEmpty(value);
    const family = isUnreadable ? undefined : classifyPaymentFamily(value);
    if (family) {
      matchTokens[key] = family;
    } else if (isUnreadable && isTargetPageCall) {
      matchTokens[key] = NO_PAYMENT_VALUE_TOKEN;
    }
  });
  return Object.keys(matchTokens).length > 0 ? matchTokens : undefined;
}

// The keys the call still sends with their default once filters and later sources have had their say. A later source
// that sends a value for the key under another spelling replaces the default, so that key no longer counts.
function getSentPreselectDefaults(fills: Record<string, string>, outgoing: Record<string, unknown>): string[] {
  return Object.keys(fills).filter(
    (key) => readOwnValue(outgoing, key) === fills[key] && !hasOtherSpelling(outgoing, key),
  );
}

// Whether the call also sends a non-empty value for the key under another spelling.
function hasOtherSpelling(outgoing: Record<string, unknown>, key: string): boolean {
  return Object.keys(outgoing).some(
    (name) => name !== key && name.toLowerCase() === key.toLowerCase() && !isEmpty(outgoing[name]),
  );
}

function hasOtherSpellingOrPaymentName(outgoing: Record<string, unknown>, key: string): boolean {
  return (
    hasOtherSpelling(outgoing, key) ||
    (isArrivalPaymentKey(key) &&
      isEmpty(readOwnValue(outgoing, key)) &&
      Object.keys(outgoing).some(
        (name) =>
          name.toLowerCase() !== key.toLowerCase() &&
          isArrivalPaymentKey(name) &&
          isArrivalPaymentValue(outgoing[name]),
      ))
  );
}

// The PRESELECT_DEFAULTED_ATTRIBUTE value for a speculative call, or undefined when it sends no default.
export function getPreselectDefaultedMarker(
  fills: Record<string, string> | undefined,
  outgoing: Record<string, unknown>,
): string | undefined {
  if (!fills) {
    return undefined;
  }
  const names = getSentPreselectDefaults(fills, outgoing)
    .filter((key) => PRESELECT_DEFAULTED_NAME_PATTERN.test(key))
    .slice(0, PRESELECT_DEFAULTED_MAX_NAMES);
  return names.length > 0 ? names.join(',') : undefined;
}

export function getPreselectCacheMatchKeys(configEntry: PreselectionConfigEntry): string[] {
  const defaultKeys = Object.keys(configEntry.preselectAttributeDefaults ?? {});
  return [...configEntry.attributeKeys, ...defaultKeys.filter((key) => !configEntry.attributeKeys.includes(key))];
}
