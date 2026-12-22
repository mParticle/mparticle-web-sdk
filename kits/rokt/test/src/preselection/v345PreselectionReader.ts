// Pinned @mparticle/web-rokt-kit@3.45.0 preselectionConfig parser and target-page lookup, used to verify
// forward-compatibility of schemaVersion 1 payloads carrying queryPathnameTargets without mutating the payload.
import {
  PRESELECT_SKIP_DEFAULT,
  type PreselectionConfigEntry,
  type PreselectPageAttribute,
  type PreselectPageValue,
} from '../../../src/preselection/preselectionConfig';
import { isPreselectEmailKey } from '../../../src/preselection/emailKeys';
import { isPageAttributeName, isPageAttributeSelector, isPageValuePath } from '../../../src/preselection/pageValue';
import { isPaymentFamily } from '../../../src/paymentFamily';
import { isLegacyPersistenceDenied, normalizeAttributeKey } from '../../../src/selectPlacementsAttributePersistence';

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function parseKitSettingJsonV345(setting: string): unknown {
  try {
    return JSON.parse(setting.replace(/&quot;/g, '"'));
  } catch {
    return undefined;
  }
}

const SUPPORTED_SCHEMA_VERSION = 1;
const MAX_DISPATCH_DELAY_MS = 60000;
const TARGET_PAGE_IDENTIFIER_PATTERN = /^[A-Za-z0-9._/-]{1,256}$/;
const CLIENT_TYPES = ['DesktopWeb', 'MobileWeb'];
const MAX_MATCH_GROUP_VALUES = 50;
const MAX_INTENT_SELECTORS = 10;
const MAX_INTENT_SELECTOR_LENGTH = 256;
const INTENT_SELECTOR_KINDS = ['commit', 'checkoutStep'];
const MAX_INTENT_LABELS = 10;
const MAX_INTENT_LABEL_LENGTH = 128;
const UNSAFE_LABEL_CHARACTER = /[&<>]|[^ -~]/;
const LAST_ARRIVAL_KEYS = ['paymenttype', 'paymentmethod', 'rawpaymenttype', 'cardtype'];

type V345ParseResult =
  | { entries: PreselectionConfigEntry[]; pathnameTargets?: PreselectionConfigEntry[] }
  | { error: string };

function stripTrailingSlash(pathname: string): string {
  return pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
}

function pathnameMatches(configuredPathname: string, pathname: string): boolean {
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

function pathPatternsIntersect(a: string, b: string): boolean {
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

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isString);
}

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

function isAttributeDefault(value: unknown): boolean {
  if (isNonEmptyString(value)) {
    return true;
  }
  if (!isObject(value)) {
    return false;
  }

  const { byClientType, byHostname, byPaymentPick, skipRemembered, skipValues, matchGroups, matchPaymentFamily } =
    value;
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
  if (
    byHostname !== undefined &&
    (!isObject(byHostname) ||
      !Object.entries(byHostname).every(
        ([host, hostValue]) => host !== '' && host === host.toLowerCase() && isNonEmptyString(hostValue),
      ))
  ) {
    return false;
  }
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
  if (isStringArray(skipValues)) {
    const skipped = skipValues.map((skipValue) => skipValue.toLowerCase());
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
  return (
    value.value !== undefined || byClientType !== undefined || byHostname !== undefined || byPaymentPick !== undefined
  );
}

function isIdentifier(value: unknown): value is string {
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

function getEntryTargetPageIdentifiers(entry: PreselectionConfigEntry): string[] {
  const alternates = entry.alternateTargetPageIdentifiers;
  return [
    entry.targetPageIdentifier,
    ...Object.values(alternates?.byPaymentPick ?? {}),
    ...Object.values(alternates?.byHostname ?? {}),
    ...Object.values(alternates?.byClientType ?? {}),
  ];
}

function parseEntryV345(
  accountId: string,
  raw: unknown,
  kind: 'entry' | 'pathnameTarget' = 'entry',
): PreselectionConfigEntry | string {
  if (!isObject(raw)) {
    return 'not an object';
  }

  const {
    pathname,
    pathnames,
    targetPageIdentifier,
    attributeKeys,
    optionalAttributeKeys,
    identityKeys,
    dispatchDelayMs,
  } = raw;
  const { triggerEventNames, releaseHoldOnRouteChange, readEmailInput, cartIntent, cartUserAttribute } = raw;
  const { checkoutStepIntent, intentSelectors, intentLabels, hosts, targetPagePathnames, targetPageId } = raw;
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
  if (
    targetPageIdentifierAttribute !== undefined &&
    (!isString(targetPageIdentifierAttribute) ||
      targetPageIdentifierAttribute.trim() === '' ||
      isLegacyPersistenceDenied(targetPageIdentifierAttribute.trim()))
  ) {
    return 'targetPageIdentifierAttribute';
  }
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
    if (targetPageIdentifierAttribute !== undefined || alternateTargets !== undefined) {
      return 'targetPagePathnames';
    }
    if (hosts === undefined) {
      return 'hosts';
    }
    if (!isIdentifier(targetPageId)) {
      return 'targetPageId';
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
  const formEmailKey = attributeKeys.includes('email')
    ? 'email'
    : !attributeKeys.some((key) => key.toLowerCase() === 'email') && attributeKeys.includes('emailsha256')
      ? 'emailsha256'
      : undefined;
  if (
    readEmailInput !== undefined &&
    (typeof readEmailInput !== 'boolean' ||
      formEmailKey === undefined ||
      [optionalAttributeKeys, widenedOptionalKeys].some(
        (keys) => isStringArray(keys) && keys.some((key) => key.toLowerCase() === formEmailKey),
      ) ||
      (isObject(defaults) && Object.keys(defaults).some((key) => key.toLowerCase() === formEmailKey)))
  ) {
    return 'readEmailInput';
  }
  if (raw.preselectAttributeDefaults !== undefined && legacyDefaults !== undefined) {
    return 'preselectAttributeDefaults';
  }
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
  }
  if (parsedDefaults !== undefined) {
    entry.preselectAttributeDefaults = parsedDefaults as PreselectionConfigEntry['preselectAttributeDefaults'];
  }
  copyDefined(raw, entry, ['triggerEventNames', 'cartIntent']);
  if (cartIntent === true && isString(cartUserAttribute) && cartUserAttribute !== '') {
    entry.cartUserAttribute = cartUserAttribute;
  }
  return entry;
}

export function parsePreselectionConfigSettingV345(accountId: string, setting: string): V345ParseResult {
  const payload = parseKitSettingJsonV345(setting);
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

  const entries: PreselectionConfigEntry[] = [];
  for (let i = 0; i < payload.entries.length; i++) {
    const entry = parseEntryV345(accountId, payload.entries[i], 'entry');
    if (isString(entry)) {
      return { error: `entry ${i + 1} ${entry}` };
    }
    const targets = getEntryTargetPageIdentifiers(entry);
    if (entries.some((existing) => getEntryTargetPageIdentifiers(existing).some((id) => targets.includes(id)))) {
      return { error: `entry ${i + 1} targetPageIdentifier` };
    }
    entries.push(entry);
  }

  if (payload.pathnameTargets === undefined) {
    return { entries };
  }
  if (!Array.isArray(payload.pathnameTargets)) {
    return { error: 'pathnameTargets' };
  }

  const pathnameTargets: PreselectionConfigEntry[] = [];
  for (let i = 0; i < payload.pathnameTargets.length; i++) {
    const entry = parseEntryV345(accountId, payload.pathnameTargets[i], 'pathnameTarget');
    if (isString(entry)) {
      return { error: `pathnameTarget ${i + 1} ${entry}` };
    }
    const targets = getEntryTargetPageIdentifiers(entry);
    if (
      entries.some((existing) => getEntryTargetPageIdentifiers(existing).some((id) => targets.includes(id))) ||
      pathnameTargets.some((existing) => getEntryTargetPageIdentifiers(existing).some((id) => targets.includes(id)))
    ) {
      return { error: `pathnameTarget ${i + 1} targetPageIdentifier` };
    }
    if (entry.targetPagePathnames && entry.hosts) {
      const entryHosts = entry.hosts;
      const entryTargets = entry.targetPagePathnames;
      const overlaps = pathnameTargets.some(
        (existing) =>
          existing.targetPagePathnames !== undefined &&
          existing.hosts !== undefined &&
          existing.hosts.some((host) => entryHosts.includes(host)) &&
          existing.targetPagePathnames.some((existingTarget) =>
            entryTargets.some((target) => pathPatternsIntersect(existingTarget, target)),
          ),
      );
      if (overlaps) {
        return { error: `pathnameTarget ${i + 1} targetPagePathnames` };
      }
      const entryTriggers = entry.pathnames ? [entry.pathname, ...entry.pathnames] : [entry.pathname];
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
        return { error: `pathnameTarget ${i + 1} pathname` };
      }
    }
    pathnameTargets.push(entry);
  }
  return { entries, pathnameTargets };
}

export interface V345PreselectionReader {
  applyPreselectionConfigSetting(accountId: string, setting: string | undefined): string | undefined;
  findPreselectionConfigByIdentifier(
    accountId: string | null | undefined,
    identifier: unknown,
    pathname: string,
    hostname: string,
  ): PreselectionConfigEntry | undefined;
}

export function createV345PreselectionReader(): V345PreselectionReader {
  const settingEntriesByAccount = new Map<string, PreselectionConfigEntry[]>();
  const settingPathnameTargetsByAccount = new Map<string, PreselectionConfigEntry[]>();

  return {
    applyPreselectionConfigSetting(accountId: string, setting: string | undefined): string | undefined {
      settingEntriesByAccount.delete(accountId);
      settingPathnameTargetsByAccount.delete(accountId);
      if (!setting) {
        return undefined;
      }
      const result = parsePreselectionConfigSettingV345(accountId, setting);
      if ('error' in result) {
        return result.error;
      }
      settingEntriesByAccount.set(accountId, result.entries);
      settingPathnameTargetsByAccount.set(accountId, result.pathnameTargets ?? []);
      return undefined;
    },

    findPreselectionConfigByIdentifier(
      accountId: string | null | undefined,
      identifier: unknown,
      pathname: string,
      hostname: string,
    ): PreselectionConfigEntry | undefined {
      if (!accountId) {
        return undefined;
      }

      if (isString(identifier)) {
        const ordinaryMatches = (settingEntriesByAccount.get(accountId) ?? []).filter(
          (entry) =>
            entry.targetPagePathnames === undefined &&
            entry.targetPageIdentifierAttribute === undefined &&
            getEntryTargetPageIdentifiers(entry).includes(identifier),
        );
        if (ordinaryMatches.length > 0) {
          return ordinaryMatches.length === 1 ? ordinaryMatches[0] : undefined;
        }
      }

      if (!(identifier === undefined || identifier === null || (isString(identifier) && identifier.trim() === ''))) {
        return undefined;
      }

      const normalizedHost = hostname.toLowerCase();
      const blankMatches = (settingPathnameTargetsByAccount.get(accountId) ?? []).filter(
        (entry) =>
          entry.targetPagePathnames !== undefined &&
          entry.hosts !== undefined &&
          entry.hosts.includes(normalizedHost) &&
          entry.targetPagePathnames.some((pattern) => pathnameMatches(pattern, pathname)),
      );
      return blankMatches.length === 1 ? blankMatches[0] : undefined;
    },
  };
}
