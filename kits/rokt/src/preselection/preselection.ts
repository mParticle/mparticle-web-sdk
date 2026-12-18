import { SDKEvent } from '@mparticle/web-sdk/internal';

import { type PreselectionConfigEntry, type PreselectTargetOption } from './preselectionConfig';
import { isBlankOnlyEntry } from './preselectionConfigSetting';
import {
  buildActivePreselectFieldKey,
  getActivePreselect,
  restoreActivePreselect,
  setActivePreselect,
  type ActivePreselectRecord,
} from './activePreselectStorage';
import { getPendingPreselect, setPendingPreselect, clearPendingPreselect } from './pendingPreselectStorage';
import {
  recordPreselectFired,
  restorePreselectFired,
  wasPreselectFiredRecently,
  recordPreselectNearMiss,
  readPreselectPaymentAtFire,
  recordPreselectTrigger,
  recordPreselectCartAdd,
  wasPreselectCartAdded,
  wasCartUnchangedSinceArrival,
  isPreselectTargetPath,
  type PreselectFireMark,
} from './preselectArrivalStorage';
import {
  removeLegacyPersistenceDeniedAttributes,
  removePerCallAttributes,
} from '../selectPlacementsAttributePersistence';
import {
  buildPreselectDiagnosticLogEntry,
  sinceTriggerDetail,
  type DiagnosticLogEntry,
  type PreselectDiagnosticDetails,
} from './diagnosticTiming';
import {
  paymentFamilyFromClick,
  paymentFamilyFromPick,
  type PaymentFamily,
} from '../paymentFamily';
import { djb2, isEmpty, isString, readOwnValue } from '../utils';
import {
  HASHED_EMAIL_KEY,
  clearFormEmailHash,
  dropFormEmailHashUnlessFor,
  hashFormEmail,
  isEmailInput,
  isMalformedEmail,
  readFormEmail,
  readFormEmailHash,
  scanFormEmails,
} from './formEmail';
import {
  canDispatchPreselection,
  formatIdentityTypes,
  getIdentityTypes,
  getUserId,
  hasValidIdentity,
  isLoggedIn,
  isReportingDiagnostics,
  logOutcome,
  pageViewsAwaitIntent,
  type PreselectHost,
} from './hostChecks';
import {
  entryMatchesPathname,
  findMatchingEntryPathname,
  findPreselectionConfig,
  findPreselectionEntryByKey,
  getCartIntentEntries,
  getEntryPathnames,
  getPreselectionEntries,
  isBlankOnlyEntryEligibleForHost,
  nearlyMatches,
  stripTrailingSlash,
} from './entries';
import {
  EMAIL_CLASS_KEYS,
  ENCRYPTED_KEY_SUFFIX,
  hasHashedPreselectEmail,
  hasPreselectEmail,
  isEncryptedEmailKey,
  isPreselectEmailKey,
} from './emailKeys';
import {
  alternateTargetPageIdentifierFor,
  applyPreselectAttributeDefaults,
  findSkippedDefaultKey,
  getCallIdentifier,
  getPreselectAttributeDefaults,
  getPreselectDefaultedMarker,
  isBlankIdentifier,
  isPickSensitiveDefault,
  isWidenedTab,
  preselectVariantDetail,
  readEntryPaymentPick,
  readLastArrivalFill,
  readValueInAnyCasing,
  recordEntryVisit,
  resolvePreselectAttributeDefault,
  skipsRememberedValues,
} from './attributeDefaults';
import {
  cartHoldsItems,
  digestCart,
  getCartPageViewEntry,
  readCartAttribute,
  targetPageKey,
} from './cartPageView';
import {
  intentPathHistory,
} from './arrival';
import {
  cartPageViewTriggerEvent,
  getPickTime,
  handledIntentSignals,
  IDENTITY_WAIT_MS,
  type IdentityWait,
  INTENT_KINDS,
  intentCheckoutStepTriggerEvent,
  intentKindOf,
  intentRouteOutsideEntry,
  intentSignalsApply,
  intentTriggerEvent,
  intentTriggerKind,
  type IntentTriggerKind,
  isIntentTriggerEvent,
  isLiveIntent,
  isPathnameTriggerEvent,
  LATE_PAYMENT_PICK_MS,
  observedIntentKinds,
  pathnameTriggerEvent,
  paymentPickAccount,
  type PreselectIntentSignal,
  type PreselectPaymentPickSignal,
  recordIntentForArrival,
  recordPaymentFamily,
  signalPathname,
  signalSource,
} from './intent';

export { buildPreselectTarget, isBlankOnlyEntry } from './preselectionConfigSetting';
export type { PreselectTargetOption };
export { recordShopperInput } from './formEmail';
export { canDispatchPreselection, type PreselectHost } from './hostChecks';
export {
  applyPreselectionConfigSetting,
  findPreselectionConfig,
  findPreselectionEntryByKey,
  getPreselectLookupAttributes,
  hasEmailInputEntry,
  hasPreselectionConfigForAccount,
  usesTargetPageIdentifierAttribute,
} from './entries';
export { hasHashedPreselectEmail, hasPreselectEmail, isPreselectEmailKey } from './emailKeys';
export {
  applyPreselectAttributeDefaults,
  findPreselectionConfigByIdentifier,
  getCallIdentifier,
  getPreselectAttributeDefaults,
  getPreselectCacheIdentityKeys,
  getPreselectCacheMatchKeys,
  getPreselectCacheMatchTokens,
  getPreselectCacheMatchValues,
  getPreselectClientType,
  getPreselectDefaultedMarker,
  isBlankIdentifier,
  PRESELECT_DEFAULTED_ATTRIBUTE,
} from './attributeDefaults';
export { hasPreselectCartPageView, isPreselectCartAttributeKey, withoutPreselectCartGateAttribute } from './cartPageView';
export { reportPreselectArrival } from './arrival';
export { type PreselectIntentSignal, type PreselectPaymentPickSignal, recordPreselectIntentPath } from './intent';

function logObservedIntent(
  host: PreselectHost,
  signal: PreselectIntentSignal,
  route: 'entry' | 'left' | 'before_entry',
  visitKey: string,
  extra: PreselectDiagnosticDetails = {},
  // The line that ends a tap's wait for identity, so the tap's own line does not hide it.
  endsWait = false,
): void {
  const observedKey = `${visitKey}:${route}:${signal.kind}${endsWait ? ':wait' : ''}`;
  if (observedIntentKinds.has(observedKey)) return;
  observedIntentKinds.add(observedKey);
  const source = signalSource(signal);
  logOutcome(host, 'skipped', 'intent_observed', {
    intent_kind: signal.kind,
    intent_route: route,
    ...(source ? { intent_source: source } : {}),
    has_email: carriesEmail(host, {}),
    has_identity: hasValidIdentity(host.filteredUser),
    ...extra,
  });
}

// Whether the current page's host is allowed for an off-entry fire or cart-add mark of this entry.
function isAllowedOffEntryHost(entry: PreselectionConfigEntry): boolean {
  return !entry.hosts || entry.hosts.includes(window.location.hostname);
}

// A tap off its entry's route fires that entry under the same identity, email and once-per-checkout gates, and only
// on a host the entry lists when it lists any: a cart click fires the account's one cartIntent entry, and a logged-in
// shopper's commit or wallet tap its one entry without cartIntent. A guest's wallet tap made with no identity waits
// for one (awaitIdentity). Any other guest tap, and a tap no entry or more than one entry could claim, is only
// observed; `cause` says why.
function fireOrObserveOffEntry(
  state: PreselectState,
  host: PreselectHost,
  signal: PreselectIntentSignal,
  clickPathname: string,
  visitKey: string,
  // Set when the guest who made a waiting wallet tap has since been identified.
  afterWait = false,
): void {
  const accountId = host.accountId!;
  const route = intentRouteOutsideEntry(accountId);
  const loggedIn = isLoggedIn(host);
  const observe = (cause?: string, endsWait = afterWait): void =>
    logObservedIntent(host, signal, route, visitKey, { logged_in: loggedIn, ...(cause ? { cause } : {}) }, endsWait);
  const isCart = signal.kind === 'cart';
  // A page can identify a guest while the wallet sheet is open, so a guest's wallet tap may fire once that happens.
  const waitsForIdentity = signal.kind === 'wallet' && !loggedIn && (afterWait || !hasValidIdentity(host.filteredUser));
  if (!isCart && !loggedIn) {
    // The tap's own line, as for any guest tap; one that goes on to wait logs again when the wait ends.
    if (!afterWait) observe();
    if (!waitsForIdentity) return;
  }
  // A cartIntent entry's target page is where a cart click leads, and a commit or wallet tap goes past it.
  // Exclude blank-only entries on launchers without supportsPreselectTarget and entries scoped to other hosts
  // before checking ambiguity so neither suppresses an eligible entry's off-route fire, while preserving the
  // moved live-cart route exemption.
  const allEntries = isCart
    ? getCartIntentEntries(accountId)
    : getPreselectionEntries(accountId).filter((entry) => entry.cartIntent !== true);
  const supportedEntries = allEntries.filter(
    (entry) => !isBlankOnlyEntry(entry) || host.supportsPreselectTarget?.() === true,
  );
  if (supportedEntries.length === 0)
    return observe(
      allEntries.length > 0 ? 'unsupported_launcher' : 'cart_entry_only',
      allEntries.length > 0 ? waitsForIdentity : afterWait,
    );
  const clickEntryTargetId = findPreselectionConfig(accountId, clickPathname)?.targetPageIdentifier;
  const isHostEligible = (candidate: PreselectionConfigEntry): boolean =>
    (isBlankOnlyEntry(candidate)
      ? isBlankOnlyEntryEligibleForHost(candidate)
      : !candidate.hosts || candidate.hosts.includes(window.location.hostname)) ||
    clickEntryTargetId === candidate.targetPageIdentifier;
  const entries = supportedEntries.length > 1 ? supportedEntries.filter(isHostEligible) : supportedEntries;
  if (entries.length === 0) return observe('unlisted_host', waitsForIdentity);
  if (entries.length !== 1) return observe('multiple_entries');
  // A tap replayed after the shopper moved on is not tied to the page they are on now. A live cart click is
  // exempt: an SPA router can move the page before the click is delivered, and this fire never reads the page.
  if (clickPathname !== stripTrailingSlash(window.location.pathname) && !(isCart && isLiveIntent(signal)))
    return observe('path_changed');
  const entry = entries[0];
  // Ahead of the identity check, so a guest's wallet tap on another storefront never waits for an identity. Its line
  // stands in for the wait's end, so the tap's own line logged above does not hide it. A live cart click on the entry's
  // own route that an SPA router has already moved still counts as on that route, which ignores hosts.
  if (!isHostEligible(entry)) return observe('unlisted_host', waitsForIdentity);
  if (!hasValidIdentity(host.filteredUser)) {
    if (waitsForIdentity && !afterWait) return awaitIdentity(state, host, signal, clickPathname, visitKey);
    return observe('no_valid_identity');
  }
  const kind = intentTriggerKind(signal.kind);
  const offEntryKind: OffEntryTriggerKind = `${kind}_off_entry`;
  // Off the entry's route the form is never read, so attributes come from the user alone, even when an SPA
  // router has already moved a live cart click onto an entry's route.
  const { collected, missingKeys } = collectAttributes(host, intentTriggerEvent(kind), entry, false);
  // The once-per-checkout check fireDispatch makes, on the same digest, so changed attributes fire again.
  const digests = getAttributesDigests(host, accountId, entry.targetPageIdentifier, collected);
  if (wasFiredRecentlyFor(accountId, entry.targetPageIdentifier, digests, !isCart))
    return observe('active_preselection');
  if (missingKeys.length > 0) return observe('missing_attribute');
  if (!carriesEmail(host, collected, entry.targetPageIdentifier)) return observe('no_strict_email');
  // Scoped to the target page, as a recovered fire is: the tapped page is never an entry, so a record
  // under it would never be read again.
  fireForTarget(
    host,
    accountId,
    entry.targetPageIdentifier,
    collected,
    'intent',
    describeTrigger(offEntryKind, entry),
    kind,
    signalSource(signal),
    { route, loggedIn, requireLogin: !isCart && !waitsForIdentity },
  );
}

// A live checkout-step click on an opted-in entry whose page an SPA router already moved. The entry's held page view
// went with the page, so this fires the entry from the user alone, under the confirm click's identity, attribute and
// email rules; fireDispatch makes the once-per-checkout check. Bound to the user, as a fire off the entry's route is.
function fireMovedCheckoutStep(
  host: PreselectHost,
  signal: PreselectIntentSignal,
  entry: PreselectionConfigEntry,
  clickPathname: string,
  visitKey: string,
): void {
  const observe = (cause: string): void => logObservedIntent(host, signal, 'entry', visitKey, { cause });
  const { collected, missingKeys } = collectAttributes(host, intentCheckoutStepTriggerEvent, entry, false);
  if (
    !hasValidIdentity(host.filteredUser) &&
    !hasHashedPreselectEmail(host.getOutgoingAttributes(collected, entry.targetPageIdentifier), host.mappedEmailSha256Key)
  ) {
    return observe('no_valid_identity');
  }
  if (missingKeys.length > 0) return observe('missing_attribute');
  if (!carriesEmail(host, collected, entry.targetPageIdentifier)) return observe('no_strict_email');
  fireForTarget(
    host,
    host.accountId!,
    entry.targetPageIdentifier,
    collected,
    'intent',
    describeTrigger('intent_checkout_step', entry, clickPathname),
    'intent_checkout_step',
    signalSource(signal),
    { route: 'entry', loggedIn: isLoggedIn(host), requireLogin: false },
  );
}

// Holds a guest's wallet tap until an identity arrives (resolveIdentityWait) or the window closes. A later tap
// replaces it and starts its own window.
function awaitIdentity(
  state: PreselectState,
  host: PreselectHost,
  signal: PreselectIntentSignal,
  clickPathname: string,
  visitKey: string,
): void {
  endIdentityWait(state);
  const expire = (): void => {
    state.identityWait = undefined;
    const current = host.getCurrentHost();
    if (intentSignalsApply(current)) logIdentityWaitExpired(current, wait);
  };
  const wait: IdentityWait = {
    signal,
    clickPathname,
    visitKey,
    route: intentPathHistory[intentPathHistory.length - 1],
    timer: setTimeout(expire, Math.max(0, signal.t + IDENTITY_WAIT_MS - Date.now())),
  };
  state.identityWait = wait;
}

function endIdentityWait(state: PreselectState): void {
  if (state.identityWait) clearTimeout(state.identityWait.timer);
  state.identityWait = undefined;
}

function logIdentityWaitExpired(host: PreselectHost, wait: IdentityWait): void {
  const route = intentRouteOutsideEntry(host.accountId!);
  const extra = { logged_in: isLoggedIn(host), cause: 'identity_wait_expired' };
  logObservedIntent(host, wait.signal, route, wait.visitKey, extra, true);
}

// On the identity-arrival path: the first identity ends the wait. The tap fires through the off-entry gates if the
// shopper is still on the tapped page inside the window, and otherwise expires.
function resolveIdentityWait(state: PreselectState, host: PreselectHost): void {
  const wait = state.identityWait;
  if (!wait || !hasValidIdentity(host.filteredUser)) return;
  endIdentityWait(state);
  if (!intentSignalsApply(host)) return;
  logOutcome(host, 'identity_arrived', 'pending_identity', {
    intent_kind: wait.signal.kind,
    ...sinceTriggerDetail(wait.signal.t),
  });
  // Any route change since the tap ends its visit, even when the shopper comes back to the tapped page.
  const movedOn =
    intentPathHistory[intentPathHistory.length - 1] !== wait.route ||
    wait.clickPathname !== stripTrailingSlash(window.location.pathname);
  if (movedOn || Date.now() - wait.signal.t >= IDENTITY_WAIT_MS) return logIdentityWaitExpired(host, wait);
  fireOrObserveOffEntry(state, host, wait.signal, wait.clickPathname, wait.visitKey, true);
}

// The core SDK has already dropped untrusted, throttled and privacy-suppressed signals. With checkout
// intent active, a commit or wallet click on an entry's route fires it, as does a logged-in shopper's off
// every entry, and a cart click fires a cartIntent entry from any route; a checkout-step click fires only on the
// route of an entry that sets checkoutStepIntent. Every other signal is observed only.
// A commit or wallet click never fires a cartIntent entry.
export function handlePreselectIntentSignal(
  state: PreselectState,
  host: PreselectHost,
  signal: PreselectIntentSignal,
): void {
  if (!signal || !INTENT_KINDS.includes(signal.kind) || typeof signal.t !== 'number' || !Number.isFinite(signal.t))
    return;
  // An add-to-cart click is its own signal, apart from a cart open at the same time.
  const key = `${signal.kind}:${signal.t}${signal.adds === true ? ':adds' : ''}`;
  if (handledIntentSignals.has(key)) return;
  handledIntentSignals.add(key);
  if (handledIntentSignals.size > 4096) handledIntentSignals.delete(handledIntentSignals.values().next().value!);
  if (!intentSignalsApply(host)) return;
  // An account with no cartIntent entry never hears a cart click.
  if (signal.kind === 'cart' && getCartIntentEntries(host.accountId!).length === 0) return;
  recordIntentForArrival(host.accountId!, signal);
  // An add-to-cart click opens the cart page view on the shopper's later visits, as the cart attribute holding items
  // would, when the current host is allowed by the cart entry.
  const mpid = getUserId(host.filteredUser);
  const cartPageViewEntry = getCartPageViewEntry(host.accountId);
  if (
    signal.kind === 'cart' &&
    signal.adds === true &&
    mpid !== null &&
    cartPageViewEntry &&
    (isBlankOnlyEntry(cartPageViewEntry)
      ? isBlankOnlyEntryEligibleForHost(cartPageViewEntry)
      : isAllowedOffEntryHost(cartPageViewEntry))
  ) {
    recordPreselectCartAdd(host.accountId!, signal.t, mpid);
  }
  // The path the click happened on: carried by a newer core, otherwise read from the kit's own route
  // history, which starts when the kit attached.
  const visited = [...intentPathHistory].reverse().find((entry) => entry.since <= signal.t);
  const clickPathname = signalPathname(signal) ?? visited?.pathname;
  if (!clickPathname) return;
  const visitSince = visited && visited.pathname === clickPathname ? visited.since : 0;
  const visitKey = `${clickPathname}:${visitSince}`;
  const isCart = signal.kind === 'cart';
  const firesOnIntent = signal.kind === 'commit' || signal.kind === 'wallet' || isCart;
  const clickEntry = findPreselectionConfig(host.accountId, clickPathname);
  // A commit or wallet tap off every entry, such as an express wallet on the cart, fires only for a
  // logged-in shopper. A cart click anywhere but its cartIntent entry's own route fires that entry from there.
  // A cartIntent entry answers cart clicks only, so for any other tap its own route counts as off every entry: an
  // express wallet or buy-now tap there skips the cart and never fires it, but can fire the account's other entry.
  if (!clickEntry || (isCart ? clickEntry.cartIntent !== true : clickEntry.cartIntent === true)) {
    if (firesOnIntent) fireOrObserveOffEntry(state, host, signal, clickPathname, visitKey);
    return;
  }
  const currentPathname = window.location.pathname;
  const samePath = clickPathname === stripTrailingSlash(currentPathname);
  // A live cart click whose page an SPA router already moved fires the way one off the entry's route does,
  // from the user alone, since the entry's page is gone.
  if (isCart && !samePath && isLiveIntent(signal)) {
    if (isBlankOnlyEntry(clickEntry) && host.supportsPreselectTarget?.() !== true) {
      logOutcome(host, 'skipped', 'unsupported_launcher', { intent_kind: signal.kind });
      return;
    }
    fireOrObserveOffEntry(state, host, signal, clickPathname, visitKey);
    return;
  }
  // A checkout-step click counts as the confirm click on the route of an entry that opts in. A checkout button often
  // routes client-side, so a live one whose page an SPA router already moved still fires, as a live cart click does.
  const stepFires = signal.kind === 'checkout_step' && clickEntry.checkoutStepIntent === true;
  if (stepFires && !samePath && isLiveIntent(signal)) {
    fireMovedCheckoutStep(host, signal, clickEntry, clickPathname, visitKey);
    return;
  }
  if (!(firesOnIntent || stepFires) || !samePath) {
    logObservedIntent(host, signal, 'entry', visitKey);
    return;
  }
  state.intentSource = signalSource(signal);
  const kind = intentTriggerKind(signal.kind);
  // The tap keeps the dispatch it fires, so a payment pick that lands just after it can send that dispatch again.
  const keepTap = (refire: (current: PreselectHost) => void): ((current: PreselectHost) => void) => {
    state.latestIntentFire = isCart
      ? undefined
      : { pathname: stripTrailingSlash(currentPathname), t: signal.t, userId: getUserId(host.filteredUser), refire };
    return refire;
  };
  const held = state.scheduledDispatch;
  if (held && stripTrailingSlash(held.pathname) === stripTrailingSlash(currentPathname)) {
    cancelScheduledDispatch(state);
    keepTap((current) => releaseHeldDispatch(state, current, held, 'intent_released', kind))(host);
    return;
  }
  const pending = state.pending.find(
    (dispatch) => stripTrailingSlash(dispatch.pathname) === stripTrailingSlash(currentPathname),
  );
  if (pending) {
    pending.intentSeen = kind;
    // A new tap takes a re-send still waiting here as its own call.
    pending.lateRefire = undefined;
    const { event, triggeringUserId, triggeredAt } = pending;
    const fire = keepTap((current) =>
      maybeFirePreselect(state, current, event, currentPathname, triggeringUserId, triggeredAt, kind),
    );
    // A dispatch held only for the click goes now; one waiting on identity that now carries a hashed email
    // at the click goes too. One still missing identity, attributes or the launcher keeps the intent and goes
    // the moment it resolves.
    if (
      pending.waitingFor === 'intent' ||
      (pending.waitingFor === 'identity' && passesIdentityGate(host, clickEntry, event, kind))
    ) {
      state.pending = state.pending.filter((dispatch) => dispatch !== pending);
      fire(host);
    }
    return;
  }
  keepTap((current) =>
    maybeFirePreselect(state, current, intentTriggerEvent(kind), currentPathname, undefined, signal.t),
  )(host);
}

const MESSAGE_TYPE_PAGE_EVENT = 4; // mParticle MessageType.PageEvent, what logEvent sends
// Set by core auto button and link tracking on every automatic click. The names survive the
// attribute filters and data plans that can strip the markers.
const AUTO_CLICK_EVENT_NAMES = ['Auto Button Click', 'Auto Link Click'];
const AUTO_CLICK_ATTRIBUTES = ['is_auto_button_click', 'is_auto_link_click'];

// Auto clicks reach the kit as gated checkout intent signals instead, so they
// never count as configured trigger events or placement event mappings.
export function isAutoClickEvent(event: SDKEvent): boolean {
  return (
    (event.EventDataType === MESSAGE_TYPE_PAGE_EVENT && AUTO_CLICK_EVENT_NAMES.includes(event.EventName ?? '')) ||
    AUTO_CLICK_ATTRIBUTES.some((name) => String(event.EventAttributes?.[name]) === 'true')
  );
}

// Shadow only: remembers the payment method an auto click picked, so the target page's arrival
// line can say whether it matches what the partner reports there. Nothing is sent with the call.
export function recordPreselectPaymentClick(host: PreselectHost, event: SDKEvent): void {
  const accountId = isAutoClickEvent(event) ? paymentPickAccount(host) : undefined;
  if (accountId) {
    recordPaymentFamily(
      accountId,
      paymentFamilyFromClick(event.EventAttributes as Record<string, unknown> | undefined),
      event.Timestamp,
    );
  }
}

// The payment radios, payment frames and wallet sessions the core SDK sees but never logs. The names are read here and
// dropped; only the family is stored. A pick that lands just after a confirm tap fired, such as an Apple Pay session a
// payment form begins once its own checks are done, fires that tap again when it changes what the call sent.
export function handlePreselectPaymentPick(
  state: PreselectState,
  host: PreselectHost,
  signal: PreselectPaymentPickSignal,
): void {
  const accountId = paymentPickAccount(host);
  if (!accountId) return;
  const family = paymentFamilyFromPick(signal);
  const lateFor = lateIntentFireFor(state, host, accountId, family, signal?.t);
  recordPaymentFamily(accountId, family, signal?.t);
  if (lateFor) {
    // Once per tap, so a run of picks never sends a run of calls.
    state.latestIntentFire = undefined;
    asLateRefire(state, true, () => lateFor.refire(host));
  }
}

// Runs send with the state marked as a late pick's re-send, or not, and restores the mark after.
function asLateRefire(state: PreselectState, lateRefire: boolean, send: () => void): void {
  const previous = state.lateRefire;
  state.lateRefire = lateRefire;
  try {
    send();
  } finally {
    state.lateRefire = previous;
  }
}

// The confirm, wallet or checkout-step tap a pick arrived just after, when that tap's call already went out on the
// entry's own route, the same shopper is still there, and the pick changes a value or page the entry reads from it, set
// against the pick that call went out with. A call still held or waiting reads the pick when it goes, so it needs
// nothing here.
function lateIntentFireFor(
  state: PreselectState,
  host: PreselectHost,
  accountId: string,
  family: PaymentFamily | undefined,
  t: number | undefined,
): PreselectState['latestIntentFire'] {
  const tap = state.latestIntentFire;
  if (!tap || !family) return undefined;
  const sinceTap = getPickTime(t) - tap.t;
  const pathname = stripTrailingSlash(window.location.pathname);
  if (sinceTap < 0 || sinceTap > LATE_PAYMENT_PICK_MS || pathname !== tap.pathname) return undefined;
  // The replay carries what the tap's dispatch sent, so it goes only to the shopper that tap fired for.
  if (getUserId(host.filteredUser) !== tap.userId) return undefined;
  const waiting =
    state.pending.some((dispatch) => stripTrailingSlash(dispatch.pathname) === pathname) ||
    (state.scheduledDispatch !== undefined && stripTrailingSlash(state.scheduledDispatch.pathname) === pathname);
  const entry = waiting ? undefined : findPreselectionConfig(accountId, pathname);
  if (!entry || entry.cartIntent === true || !wasPreselectFiredRecently(accountId, entry.targetPageIdentifier)) {
    return undefined;
  }
  return pickChangesEntry(host, entry, readPreselectPaymentAtFire(accountId, entry.targetPageIdentifier), family)
    ? tap
    : undefined;
}

// Whether picking next rather than previous changes a payment default's value or the target page the entry's call goes
// out under, each fully resolved.
function pickChangesEntry(
  host: PreselectHost,
  entry: PreselectionConfigEntry,
  previous: PaymentFamily | undefined,
  next: PaymentFamily,
): boolean {
  if (previous === next) return false;
  const defaultChanges = Object.entries(entry.preselectAttributeDefaults ?? {}).some(([key, attributeDefault]) => {
    if (!isPickSensitiveDefault(attributeDefault)) return false;
    const lastArrival = readLastArrivalFill(host, entry, key);
    return (
      resolvePreselectAttributeDefault(attributeDefault, previous, lastArrival) !==
      resolvePreselectAttributeDefault(attributeDefault, next, lastArrival)
    );
  });
  // As getCallIdentifier picks it: an entry naming targetPageIdentifierAttribute never reads its alternates.
  const alternates =
    entry.targetPageIdentifierAttribute === undefined ? entry.alternateTargetPageIdentifiers : undefined;
  const pageFor = (pick: PaymentFamily | undefined): string =>
    (alternates ? alternateTargetPageIdentifierFor(alternates, pick) : undefined) ?? entry.targetPageIdentifier;
  return defaultChanges || pageFor(previous) !== pageFor(next);
}

function isConfiguredTriggerEvent(configEntry: PreselectionConfigEntry, event: SDKEvent): boolean {
  return (
    event.EventDataType === MESSAGE_TYPE_PAGE_EVENT &&
    isString(event.EventName) &&
    !isAutoClickEvent(event) &&
    (configEntry.triggerEventNames ?? []).includes(event.EventName)
  );
}

// Names what fired a speculative call and on which configured route, as '<kind>|<pathname>'.
// The persistence deny list keeps it off every later call.
export const PRESELECT_TRIGGER_ATTRIBUTE = 'rokt.preselecttrigger';

// Dispatch option naming the attribute key filled from the page form and the user it was read for, as
// { key, mpid }. The kit sends that value on the speculative call only, for that user, and never keeps it.
export const PRESELECT_FORM_EMAIL_OPTION = 'preselectFormEmail';

// Dispatch option naming the entry's required email key when only the session held it at the fire, which the session
// can lose before the call goes out.
export const PRESELECT_SESSION_EMAIL_OPTION = 'preselectSessionEmail';

// Dispatch option naming the user an off-entry tap fired for, as { mpid, requireLogin }. The call can wait on identity
// search or launcher setup, so the kit sends it only if that user is still its user, and still logged in when the
// fire needed a logged-in shopper.
export const PRESELECT_BOUND_USER_OPTION = 'preselectBoundUser';

// Dispatch option naming, by its targetPageIdentifier, the entry a speculative call was fired for. Set only when the
// call goes out under another identifier, the entry's own value of targetPageIdentifierAttribute, which another entry
// can share; without it the call's identifier names the entry. The kit reads the entry's defaults and cache keys from
// it and never sends it.
export const PRESELECT_ENTRY_OPTION = 'preselectEntry';

// An off-entry tap's call carries its own kind, so it can be measured apart from the confirm click.
// Each keeps the intent_ prefix the dispatch-time email check reads.
type OffEntryTriggerKind = `${IntentTriggerKind}_off_entry`;
type PreselectTriggerKind =
  | 'pageview'
  | 'pathname'
  | 'event'
  | 'recovered'
  | 'pageview_cart'
  | IntentTriggerKind
  | OffEntryTriggerKind;

function describeTrigger(
  kind: PreselectTriggerKind,
  configEntry: PreselectionConfigEntry,
  pathname?: string,
): string {
  const configuredPathname =
    (pathname !== undefined ? findMatchingEntryPathname(configEntry, pathname) : undefined) ?? configEntry.pathname;
  return `${kind}|${configuredPathname}`;
}

// Every entry's intent selectors for the account, in the core SDK's kind names, with the commit labels of the entry on
// this pathname, or undefined when there are none. A selector matches on any route, and what it fires is still decided
// by the route it happened on; a label counts only on its own entry's route, so it can never fire off-entry. Every
// route gets every step selector, so a button one matches stays a step there even when its label alone would read as a
// cart click. A button a step selector matches whose label is listed counts as the listed confirm, except on the route
// of a checkoutStepIntent entry: that entry fires the step even after a client-side router has moved the page, so its
// route asks the core SDK to keep the step.
export function getPreselectIntentSelectors(
  accountId: string | null | undefined,
  pathname: string,
):
  | { commit?: string[]; checkout_step?: string[]; commit_labels?: string[]; step_beats_commit_labels?: true }
  | undefined {
  if (!accountId) {
    return undefined;
  }
  const entries = getPreselectionEntries(accountId);
  const routeEntry = findPreselectionConfig(accountId, pathname);
  const commitLabels = routeEntry?.intentLabels?.commit;
  const commit = [...new Set(entries.flatMap((entry) => entry.intentSelectors?.commit ?? []))];
  const checkoutStep = [...new Set(entries.flatMap((entry) => entry.intentSelectors?.checkoutStep ?? []))];
  if (commit.length === 0 && checkoutStep.length === 0 && !commitLabels) {
    return undefined;
  }
  return {
    ...(commit.length > 0 ? { commit } : {}),
    ...(checkoutStep.length > 0 ? { checkout_step: checkoutStep } : {}),
    ...(commitLabels ? { commit_labels: commitLabels } : {}),
    ...(commitLabels && routeEntry?.checkoutStepIntent === true ? { step_beats_commit_labels: true as const } : {}),
  };
}

export function maybeFirePreselectForPathname(
  state: PreselectState,
  host: PreselectHost,
  pathname: string = window.location.pathname,
): void {
  // A page view queued or held for this path replays with its own event attributes, so the
  // pathname attempt yields to it rather than firing first.
  if (state.pending.some((entry) => entry.pathname === pathname && !isPathnameTriggerEvent(entry.event))) {
    return;
  }
  const scheduled = state.scheduledDispatch;
  if (scheduled && scheduled.pathname === pathname && !isPathnameTriggerEvent(scheduled.event)) {
    return;
  }

  maybeFirePreselect(state, host, pathnameTriggerEvent, pathname);
}

// Cheap account-level check so the kit skips building a host for every unrelated custom event.
export function isPreselectTriggerEventName(accountId: string | null | undefined, eventName: unknown): boolean {
  if (!accountId || !isString(eventName)) {
    return false;
  }

  return getPreselectionEntries(accountId).some((entry) => (entry.triggerEventNames ?? []).includes(eventName));
}

function isPageViewTrigger(event: SDKEvent): boolean {
  return (
    !isPathnameTriggerEvent(event) && !isIntentTriggerEvent(event) && event.EventDataType !== MESSAGE_TYPE_PAGE_EVENT
  );
}

function hasWaitingPageView(state: PreselectState, pathname: string): boolean {
  const scheduled = state.scheduledDispatch;
  if (scheduled && scheduled.pathname === pathname && isPageViewTrigger(scheduled.event)) {
    return true;
  }
  return state.pending.some((entry) => entry.pathname === pathname && isPageViewTrigger(entry.event));
}

// An entry with alternate target pages keeps one active record per target page, so a call for one page never holds off
// a call for another. Every other entry keeps one per scope.
function buildActiveRecordKey(
  accountId: string,
  scope: string,
  configEntry: PreselectionConfigEntry | undefined,
  attributes: Record<string, unknown>,
): string {
  const page = configEntry?.alternateTargetPageIdentifiers ? getCallIdentifier(configEntry, attributes) : undefined;
  return buildActivePreselectFieldKey(
    accountId,
    page !== undefined && page !== configEntry?.targetPageIdentifier ? `${scope}@${page}` : scope,
  );
}

// What the event would meet in resolveAndDispatch and fireDispatch, read without side effects:
// it sends now, waits in the queue for a gate or an attribute, or is skipped as active.
function getEventDispatchOutcome(
  host: PreselectHost,
  event: SDKEvent,
  configEntry: PreselectionConfigEntry,
  pathname: string,
): 'now' | 'waits' | 'skipped' {
  if (!host.isKitReady() || !host.isPreselectionEnabled() || !passesIdentityGate(host, configEntry, event)) {
    return 'waits';
  }
  if (isBlankOnlyEntry(configEntry) && host.supportsPreselectTarget?.() !== true) {
    return 'skipped';
  }
  const { collected, missingKeys } = collectAttributes(host, event, configEntry);
  if (missingKeys.length > 0) {
    return 'waits';
  }

  // fireDispatch skips an event while a record an event wrote is active, or when the active
  // record already carries these attributes.
  const accountId = host.accountId || '';
  const active = getActivePreselect(
    buildActiveRecordKey(accountId, stripTrailingSlash(pathname), configEntry, collected),
  );
  if (!active) {
    return 'now';
  }
  const digests = getAttributesDigests(host, accountId, configEntry.targetPageIdentifier, collected);
  const isSkipped = active.byEvent || matchesStoredDigest(active.attributesDigest, digests);
  return isSkipped ? 'skipped' : 'now';
}

// An event dispatching now supersedes whatever was queued for its route, so a later flush cannot
// replay that entry, or its stored copy, as a second dispatch.
function dropQueuedForRoute(state: PreselectState, host: PreselectHost, pathname: string): void {
  state.pending = state.pending.filter((entry) => entry.pathname !== pathname);
  const persisted = host.accountId ? getPendingPreselect(host.accountId) : null;
  if (host.accountId && persisted && persisted.pathname === pathname) {
    clearPendingPreselect(host.accountId);
  }
}

// Only a configured event on the entry's own route reaches maybeFirePreselect, so an unrelated
// custom event never cancels a held pageview dispatch. A page view held or queued for the route
// keeps its place unless the event can dispatch now, so an event missing a required attribute
// never leaves the route with nothing to send. An event skipped as active sends nothing at all,
// so it also leaves a held pathname trigger in place.
export function maybeFirePreselectForEvent(
  state: PreselectState,
  host: PreselectHost,
  event: SDKEvent,
  pathname: string = window.location.pathname,
): void {
  const configEntry = findPreselectionConfig(host.accountId, pathname);
  if (!configEntry || !isConfiguredTriggerEvent(configEntry, event)) {
    return;
  }

  const outcome = getEventDispatchOutcome(host, event, configEntry, pathname);
  if (outcome === 'now') {
    dropQueuedForRoute(state, host, pathname);
  } else if (
    hasWaitingPageView(state, pathname) ||
    (outcome === 'skipped' && state.scheduledDispatch?.pathname === pathname)
  ) {
    return;
  }

  maybeFirePreselect(state, host, event, pathname);
}

export function isPreselectAttributeKey(accountId: string | null | undefined, key: string): boolean {
  if (!accountId) {
    return false;
  }

  const lowerKey = key.toLowerCase();
  return getPreselectionEntries(accountId).some(
    (entry) =>
      entry.attributeKeys.includes(key) ||
      (entry.targetPageIdentifierAttribute !== undefined &&
        entry.targetPageIdentifierAttribute.toLowerCase() === lowerKey),
  );
}

export interface PendingPreselectDispatch {
  intentSeen?: IntentTriggerKind;
  event: SDKEvent;
  pathname: string;
  // isPreselectionEnabled() reads the launcher, so nothing raised before it attaches can know
  // whether this session is in the rollout. Reporting from that window would count the whole
  // eligible population rather than the enabled cohort.
  storedDiagnostics?: DiagnosticLogEntry[];
  // Set only when a held dispatch requeues, so its replay can never run under another user.
  triggeringUserId?: string | null;
  // When the trigger first fired, so a replay holds only for what is left of dispatchDelayMs.
  triggeredAt?: number;
  // 'intent': the account's checkout intent is active, so the dispatch waits for the shopper's
  // confirm click instead of dispatchDelayMs.
  waitingFor: 'identity' | 'attribute' | 'launcher' | 'intent';
  // Whether this wait for the confirm click has been reported; the first chance may come before
  // the launcher can report it.
  awaitingIntentLogged?: boolean;
  // Set when a late payment pick's re-send had to wait, so it still logs as one when it goes.
  lateRefire?: boolean;
}

export interface PreselectState {
  pending: PendingPreselectDispatch[];
  lastResolvedPageView?: {
    accountId: string | null;
    pathname: string;
    // Object identity separates route visits even when their timestamps match.
    route: (typeof intentPathHistory)[number] | undefined;
    userId: string | null;
    identifier: string;
    attributeKeys: string[];
  };
  dispatchTimer?: ReturnType<typeof setTimeout>;
  // The rule that recognised the last confirm click handled here, for the fired line.
  intentSource?: string;
  // The path whose intent fire last waited for an email, so the wait reports it once.
  noEmailLoggedPathname?: string;
  // The entry whose wait for the confirm click moved quietly to another of its pages, so the new page
  // does not report a second wait.
  intentWaitMovedWithin?: PreselectionConfigEntry;
  // The route whose page view waits to fire the account's cart entry, until the shopper's cart holds items.
  cartPageViewPathname?: string;
  scheduledDispatch?: {
    event: SDKEvent;
    pathname: string;
    heldAt: number;
    heldForUserId: string | null;
    triggeredAt: number;
    intentSeen?: IntentTriggerKind;
  };
  identityWait?: IdentityWait;
  // The latest confirm, wallet or checkout-step tap handled on its entry's own route, with the dispatch it fires, so a
  // payment pick that lands just after it can send that dispatch again.
  latestIntentFire?: { pathname: string; t: number; userId: string | null; refire: (host: PreselectHost) => void };
  // True while that dispatch is sent again, so its fired line can be told apart from the tap's own.
  lateRefire?: boolean;
}

export function createPreselectState(): PreselectState {
  return { pending: [] };
}

// Cancels the timer and returns its held dispatch so the caller can choose whether to release it.
export function cancelScheduledDispatch(state: PreselectState): PreselectState['scheduledDispatch'] {
  if (state.dispatchTimer === undefined) {
    return undefined;
  }
  const cancelled = state.scheduledDispatch;
  clearTimeout(state.dispatchTimer);
  state.dispatchTimer = undefined;
  state.scheduledDispatch = undefined;
  return cancelled;
}

function earliestTime(first: number | undefined, second: number | undefined): number | undefined {
  if (first === undefined) {
    return second;
  }
  return second === undefined ? first : Math.min(first, second);
}

// Only a configured trigger event reaches the queue as a page event, so the type alone ranks it.
// An event outranks a page view, which outranks the attribute-less pathname trigger.
function getPendingPriority(event: SDKEvent): number {
  if (isPathnameTriggerEvent(event)) {
    return 0;
  }
  return isIntentTriggerEvent(event) || event.EventDataType === MESSAGE_TYPE_PAGE_EVENT ? 2 : 1;
}

function hasUnresolvedAttributes(host: PreselectHost, entry: PendingPreselectDispatch): boolean {
  const configEntry = findPreselectionConfig(host.accountId, entry.pathname);
  return !!configEntry && collectAttributes(host, entry.event, configEntry).missingKeys.length > 0;
}

// A lower-priority trigger never displaces a higher one queued for the same route, except a
// page view over an event whose required attributes do not resolve, so the route keeps the
// page view's attributes as it would with no event configured.
function yieldsToQueued(state: PreselectState, host: PreselectHost, event: SDKEvent, pathname: string): boolean {
  const existing = state.pending.find((entry) => entry.pathname === pathname);
  return (
    !!existing &&
    getPendingPriority(event) < getPendingPriority(existing.event) &&
    !(isPageViewTrigger(event) && hasUnresolvedAttributes(host, existing))
  );
}

// A trigger whose call dropped goes back to wait. A newer trigger of no lower priority on its route, held for its delay
// or queued, carries the shopper's latest attributes, so it stays and takes the dropped one's earlier time and intent.
// A held page view also outlasts a higher one whose attributes no longer resolve, as yieldsToQueued allows. Only a
// view held for the trigger's own shopper takes it; another shopper's leaves it to the queue, which keeps it for them.
function requeueDroppedTrigger(state: PreselectState, host: PreselectHost, dispatch: PendingPreselectDispatch): void {
  const held = state.scheduledDispatch;
  if (
    held?.pathname === dispatch.pathname &&
    (dispatch.triggeringUserId === undefined || dispatch.triggeringUserId === held.heldForUserId) &&
    (getPendingPriority(dispatch.event) <= getPendingPriority(held.event) ||
      (isPageViewTrigger(held.event) && hasUnresolvedAttributes(host, dispatch)))
  ) {
    held.triggeredAt = Math.min(held.triggeredAt, dispatch.triggeredAt ?? held.triggeredAt);
    held.intentSeen ??= dispatch.intentSeen ?? intentKindOf(dispatch.event);
    return;
  }
  const index = state.pending.findIndex((entry) => entry.pathname === dispatch.pathname);
  const existing = state.pending[index];
  if (!existing || getPendingPriority(dispatch.event) > getPendingPriority(existing.event)) {
    enqueuePending(state, host, dispatch);
    return;
  }
  state.pending[index] = {
    ...existing,
    triggeredAt: earliestTime(existing.triggeredAt, dispatch.triggeredAt),
    intentSeen: existing.intentSeen ?? dispatch.intentSeen ?? intentKindOf(dispatch.event),
  };
}

// Replace rather than accumulate per pathname, so a page that never gets the required
// attribute doesn't grow state.pending without bound across repeat pageviews.
function enqueuePending(state: PreselectState, host: PreselectHost, dispatch: PendingPreselectDispatch): void {
  const existingIndex = state.pending.findIndex((entry) => entry.pathname === dispatch.pathname);
  if (existingIndex >= 0) {
    if (yieldsToQueued(state, host, dispatch.event, dispatch.pathname)) {
      return;
    }
    const existing = state.pending[existingIndex];

    // Keep the earliest trigger time, so a requeue never restarts the hold.
    state.pending[existingIndex] = {
      ...dispatch,
      triggeredAt: earliestTime(existing.triggeredAt, dispatch.triggeredAt),
      intentSeen: dispatch.intentSeen ?? existing.intentSeen ?? intentKindOf(existing.event),
      ...(state.lateRefire || existing.lateRefire ? { lateRefire: true } : {}),
    };
    return;
  }
  state.pending.push(state.lateRefire ? { ...dispatch, lateRefire: true } : dispatch);
}

// The hashed key counts only on an entry that reads the form, so an entry that doesn't logs its missed lines as before.
function findEmailAttributeKey(configEntry: PreselectionConfigEntry): string | undefined {
  const keys = configEntry.attributeKeys;
  return (
    keys.find((key) => key.toLowerCase() === 'email') ??
    (configEntry.readEmailInput === true ? keys.find((key) => key.toLowerCase() === HASHED_EMAIL_KEY) : undefined)
  );
}

function isHashedEmailKey(emailKey: string): boolean {
  return emailKey.toLowerCase() === HASHED_EMAIL_KEY;
}

// Sign-in state is part of the shopper, as the SDK can sign a shopper out and keep the MPID.
function getFormEmailShopper(host: PreselectHost): string | null {
  const userId = getUserId(host.filteredUser);
  return userId === null ? null : `${userId}:${isLoggedIn(host)}`;
}

export function dropFormEmailHashOfOtherShopper(host: PreselectHost): void {
  dropFormEmailHashUnlessFor(getFormEmailShopper(host), host.formEmailOwner);
}

// Why a required email stayed empty, as the missed line reports it. A closed set: nothing from the page.
type EmailMissReason =
  | 'read_disabled'
  | 'off_route'
  | 'privacy_blocked'
  | 'email_filtered'
  | 'partner_email'
  | 'multiple_emails'
  | 'untrusted_fill'
  | 'uncommitted_fill'
  | 'unseen_fill'
  | 'unhashed'
  | 'no_field';

// Whether the partner supplies the shopper's email anywhere, including on the unfiltered user and in the session
// attributes every call merges in last: an email filtered from this connection is one the partner chose not to share,
// so the form must not stand in. A session value under the entry's own email key replaces the form's on the wire, so
// only the session's other email keys could go out beside the form's and disagree with it.
// A raw, hashed or encrypted email (email, emailsha256, email_sha256, the identity mapped to it, or any of them plus
// enc) counts, in any casing, whichever of them the entry takes. A value under the entry's own email key counts only
// where rawEmailCounts says so. A session value under that key replaces the form's on the wire, so it keeps the form
// unread but need not drop a call whose form email it replaces.
export function hasPartnerEmail(
  host: PreselectHost,
  emailKey: string,
  eventAttributes: Record<string, unknown> = {},
  rawEmailCounts: (value: unknown) => boolean = () => true,
  sessionOwnKeyCounts = true,
): boolean {
  const rawEmailKey = emailKey.toLowerCase();
  const emailKeys = new Set(
    [emailKey, ...EMAIL_CLASS_KEYS, host.mappedEmailSha256Key]
      .filter((key): key is string => isString(key) && key !== '')
      .flatMap((key) => [key.toLowerCase(), key.toLowerCase() + ENCRYPTED_KEY_SUFFIX]),
  );
  const currentUser = host.getCurrentUser();
  const sessionAttributes = { ...host.getLocalSessionAttributes() };
  if (!sessionOwnKeyCounts) delete sessionAttributes[emailKey];
  const sources: Array<Record<string, unknown>> = [
    eventAttributes,
    host.userAttributes,
    host.filteredUser?.getAllUserAttributes?.() ?? {},
    host.getUserIdentities(),
    currentUser?.getAllUserAttributes?.() ?? {},
    (currentUser?.getUserIdentities?.().userIdentities as Record<string, unknown> | undefined) ?? {},
    sessionAttributes,
  ];
  return sources.some((source) =>
    Object.keys(source).some((key) => {
      const lowerKey = key.toLowerCase();
      const value = readOwnValue(source, key);
      return emailKeys.has(lowerKey) && !isEmpty(value) && (lowerKey !== rawEmailKey || rawEmailCounts(value));
    }),
  );
}

// A raw partner email shaped like an email, which keeps the form out. Given the form email a call carries, the same
// address in any casing doesn't count either.
export function rawEmailOutranks(formEmail?: string): (value: unknown) => boolean {
  return (value) =>
    !isString(value) ||
    (!isMalformedEmail(value) && (formEmail === undefined || value.trim().toLowerCase() !== formEmail.toLowerCase()));
}

// Whether the call will carry the shopper's email, raw or hashed, judged on what selectPlacements would
// actually send: the attributes after the kit's cache is merged in and its filters run, or an identity.
function carriesEmail(host: PreselectHost, collected: Record<string, unknown>, identifier?: string): boolean {
  return hasPreselectEmail(host.getOutgoingAttributes(collected, identifier), host.mappedEmailSha256Key);
}

// Why the form may not be read for this entry now, or undefined when it may, decided before any input value is
// touched. It may only on an opted-in entry's own route, with no partner email and no opt-out or privacy signal. A
// caller that may replace the partner's raw email leaves it out here and checks it against the form email once read.
function whyFormEmailUnreadable(
  host: PreselectHost,
  configEntry: PreselectionConfigEntry,
  emailKey: string,
  eventAttributes: Record<string, unknown> = {},
  rawEmailCounts?: (value: unknown) => boolean,
): EmailMissReason | undefined {
  if (configEntry.readEmailInput !== true) return 'read_disabled';
  if (!entryMatchesPathname(configEntry, window.location.pathname)) return 'off_route';
  if (
    !host.isForwardingAllowed() ||
    !host.isPreselectionPrivacyAllowed() ||
    host.isTargetingDisabled()
  ) {
    clearFormEmailHash(host.formEmailOwner);
    return 'privacy_blocked';
  }
  if (host.isEmailIdentityFiltered()) return 'email_filtered';
  return hasPartnerEmail(host, emailKey, eventAttributes, rawEmailCounts) ? 'partner_email' : undefined;
}

// Why an unresolved email key got nothing from the form, for the missed line. Fields are read only when the gates allow.
function describeMissingEmail(
  host: PreselectHost,
  configEntry: PreselectionConfigEntry,
  emailKey: string,
  event: SDKEvent,
): EmailMissReason {
  const unreadable = whyFormEmailUnreadable(host, configEntry, emailKey, event.EventAttributes ?? {});
  if (unreadable) return unreadable;
  const { emails, ambiguous, unfilled } = scanFormEmails(true, getUserId(host.filteredUser));
  if (emails.size > 1 || ambiguous) return 'multiple_emails';
  return emails.size === 1 && isHashedEmailKey(emailKey) ? 'unhashed' : (unfilled ?? 'no_field');
}

// Whether the route and privacy gates allow reading an explicit email field on a trusted change to save its
// digest for no-op re-edit restoration. When triggers wait on this route, every one must allow reading the
// form; otherwise the route, launcher-enablement, and host checks must pass.
export function canReadFormEmailInput(state: PreselectState, host: PreselectHost): boolean {
  if (host.isKitReady() && !host.isPreselectionEnabled()) return false;
  const pathname = window.location.pathname;
  const configEntry = findPreselectionConfig(host.accountId, pathname);
  const emailKey = configEntry && findEmailAttributeKey(configEntry);
  if (!emailKey) return false;
  const triggersOnRoute = getTriggersOnRoute(state, pathname);
  if (triggersOnRoute.length > 0) {
    return triggersOnRoute.every(
      (entry) => !whyFormEmailUnreadable(host, configEntry, emailKey, entry.event.EventAttributes ?? {}),
    );
  }
  return !whyFormEmailUnreadable(host, configEntry, emailKey, {});
}

// The change listener's test. A dispatch queued on this route must be one the form may fill, judged with
// its own event as the read is, before the changed field's value is read; then the shopper must have
// changed an email input. A blur never retries: a script can set the value silently before it.
export function isReadableFormEmailChange(state: PreselectState, host: PreselectHost, event: Event): boolean {
  const pathname = window.location.pathname;
  const configEntry = findPreselectionConfig(host.accountId, pathname);
  const emailKey = configEntry && findEmailAttributeKey(configEntry);
  return (
    !!emailKey &&
    getTriggersOnRoute(state, pathname).length > 0 &&
    getTriggersOnRoute(state, pathname).every(
      (entry) => !whyFormEmailUnreadable(host, configEntry, emailKey, entry.event.EventAttributes ?? {}),
    ) &&
    event.isTrusted === true &&
    isEmailInput(event.target)
  );
}

// The triggers waiting on the route, the page view held for its delay outside the queue included. The form is hashed
// or read again on a change only when every one of them allows it, as the value may go to any of them; a fire still
// judges its own event.
function getTriggersOnRoute(state: PreselectState, pathname: string): Array<{ event: SDKEvent }> {
  const held = state.scheduledDispatch?.pathname === pathname ? [state.scheduledDispatch] : [];
  return [...held, ...state.pending.filter((entry) => entry.pathname === pathname)];
}

// The email key the form filled, and whether a partner value it superseded was there.
type FormEmailFill = { key: string; replaced: boolean };

// Fills an unresolved email key from the form, or replaces a malformed raw partner email there, when the form may be
// read. Any partner email shaped like an email, or a hashed or encrypted one, keeps the form unread, so the call never
// carries a raw email that disagrees with one.
function fillEmailFromForm(
  host: PreselectHost,
  configEntry: PreselectionConfigEntry,
  collected: Record<string, unknown>,
  event: SDKEvent,
): FormEmailFill | undefined {
  const emailKey = findEmailAttributeKey(configEntry);
  if (!emailKey) return undefined;
  const hashed = isHashedEmailKey(emailKey);
  const partnerValue = readOwnValue(collected, emailKey);
  const replacing = !isEmpty(partnerValue);
  const eventAttributes = event.EventAttributes ?? {};
  if (
    // A partner's hash never looks like an email, so it would read as malformed: it is never replaced.
    (replacing && (hashed || !(isString(partnerValue) && isMalformedEmail(partnerValue)))) ||
    whyFormEmailUnreadable(host, configEntry, emailKey, eventAttributes, replacing ? rawEmailOutranks() : undefined)
  ) {
    return undefined;
  }
  const email = readFormEmail(getUserId(host.filteredUser));
  const value = email && hashed ? readFormEmailHash(email, getFormEmailShopper(host), host.formEmailOwner) : email;
  if (!value) {
    return undefined;
  }
  collected[emailKey] = value;
  return { key: emailKey, replaced: replacing };
}

// Hashes the shopper's committed form email for an opted-in entry that takes it hashed, for the shopper it was
// committed for. The read's own gates run as the queue's retry judges them, with each trigger queued on this route, and
// again when the digest lands, so a digest is dropped if the shopper changed or the form may no longer be read.
// onHashed runs once a new hash is ready. True while a hash is on its way.
export function prepareFormEmailHash(
  state: PreselectState,
  host: PreselectHost,
  event: Event,
  onHashed: () => void,
): boolean {
  const pathname = window.location.pathname;
  const configEntry = findPreselectionConfig(host.accountId, pathname);
  const emailKey = configEntry && findEmailAttributeKey(configEntry);
  const hash = host.hashSha256;
  const shopper = getFormEmailShopper(host);
  const readable = (current: PreselectHost): boolean => {
    // A launcher that turned pre-selection off fires nothing here, so nothing is read for it.
    if (current.isKitReady() && !current.isPreselectionEnabled()) return false;
    const queued = getTriggersOnRoute(state, pathname);
    const unreadable = (eventAttributes?: Record<string, unknown>) =>
      whyFormEmailUnreadable(current, configEntry!, emailKey!, eventAttributes);
    return queued.length === 0
      ? !unreadable()
      : queued.every((entry) => !unreadable(entry.event.EventAttributes ?? {}));
  };
  if (
    !emailKey ||
    !isHashedEmailKey(emailKey) ||
    !hash ||
    event.isTrusted !== true ||
    !readable(host) ||
    !isEmailInput(event.target)
  ) {
    return false;
  }
  const email = readFormEmail(getUserId(host.filteredUser));
  const keep = (): boolean => {
    const current = host.getCurrentHost();
    return getFormEmailShopper(current) === shopper && readable(current);
  };
  return !!email && hashFormEmail(email, shopper, hash, { keep, onHashed }, host.formEmailOwner);
}

// Whether a waiting call's form email hash is still the one held for this shopper's email in the form, so an address
// the shopper withdrew or changed during the wait never goes out hashed. The form is read again only under the read's
// own gates on the route of the entry the call fired for; a call whose entry, route or gates no longer allow it drops.
// Raw form emails keep their own send-time checks.
export function isFormEmailHashCurrent(
  host: PreselectHost,
  emailKey: string,
  value: unknown,
  firedEntry: PreselectionConfigEntry | undefined,
): boolean {
  if (!isHashedEmailKey(emailKey)) return true;
  const configEntry = findPreselectionConfig(host.accountId, window.location.pathname);
  if (!configEntry || configEntry !== firedEntry) return false;
  if (whyFormEmailUnreadable(host, configEntry, emailKey)) return false;
  const email = readFormEmail(getUserId(host.filteredUser));
  return !!email && readFormEmailHash(email, getFormEmailShopper(host), host.formEmailOwner) === value;
}

function carriesHashedEmail(
  host: PreselectHost,
  event: SDKEvent,
  configEntry: PreselectionConfigEntry,
): boolean {
  const { collected } = collectAttributes(host, event, configEntry, false);
  return hasHashedPreselectEmail(
    host.getOutgoingAttributes(collected, configEntry.targetPageIdentifier),
    host.mappedEmailSha256Key,
  );
}

// An opted-in entry requires email, so its guests pass the identity gate and wait on the email itself
// (missing_attribute:email) until a partner source or the form supplies one.
// At a click, a guest whose outgoing call attributes carry a hashed email passes too.
function passesIdentityGate(
  host: PreselectHost,
  configEntry: PreselectionConfigEntry,
  event?: SDKEvent,
  intentSeen?: IntentTriggerKind,
): boolean {
  const emailKey = findEmailAttributeKey(configEntry);
  return (
    hasValidIdentity(host.filteredUser) ||
    (configEntry.readEmailInput === true &&
      !!emailKey &&
      getMissingRequiredAttributeKeys(host, configEntry, {}).includes(emailKey)) ||
    (!!event &&
      (intentSeen !== undefined || isIntentTriggerEvent(event)) &&
      carriesHashedEmail(host, event, configEntry))
  );
}

function describeMissingIdentity(host: PreselectHost, configEntry: PreselectionConfigEntry): PreselectDiagnosticDetails {
  const kitTypes = getIdentityTypes(host.filteredUser);
  const currentUser = host.getCurrentUser();
  const currentTypes = getIdentityTypes(currentUser);
  const kitUserId = getUserId(host.filteredUser);
  const currentUserId = getUserId(currentUser);

  const identityAttributeKeys = [...(configEntry.identityKeys ?? []), ...EMAIL_CLASS_KEYS];
  if (host.mappedEmailSha256Key) {
    identityAttributeKeys.push(host.mappedEmailSha256Key);
  }
  const normalizedIdentityKeys = new Set(identityAttributeKeys.map((key) => key.toLowerCase()));
  const liveUserAttributes = currentUser?.getAllUserAttributes?.() ?? {};
  const identityAttributePresent = [host.userAttributes, liveUserAttributes].some((attributes) =>
    Object.entries(attributes).some(
      ([key, value]) => normalizedIdentityKeys.has(key.toLowerCase()) && isString(value) && value.length > 0,
    ),
  );

  let identityReason = 'no_identities';
  if (!host.filteredUser) {
    identityReason = 'no_filtered_user';
  } else if (currentUserId !== null && kitUserId !== currentUserId) {
    identityReason = 'mpid_mismatch';
  } else if (currentTypes.length > 0) {
    identityReason = 'kit_user_lacks_identities';
  }

  return {
    identity_reason: identityReason,
    kit_identity_types: formatIdentityTypes(kitTypes),
    current_identity_types: formatIdentityTypes(currentTypes),
    mpid_match: currentUserId === null ? 'unknown' : kitUserId === currentUserId,
    identity_attribute_present: identityAttributePresent,
  };
}

// getCallIdentifier trims the target value, so a whitespace-only one names no page.
function isBlankTargetValue(value: unknown): boolean {
  return isEmpty(value) || isBlankIdentifier(value);
}

function getMissingRequiredAttributeKeys(
  host: PreselectHost,
  configEntry: PreselectionConfigEntry,
  attributes: Record<string, unknown>,
): string[] {
  const widenedKeys = isWidenedTab(host) ? (configEntry.widenedOptionalAttributeKeys ?? []) : [];
  const optionalKeys = new Set(
    [...(configEntry.optionalAttributeKeys ?? []), ...widenedKeys].map((key) => key.toLowerCase()),
  );
  // A defaulted key is resolved only where this tab fills it, so a device's skip or a plain default on a widened tab
  // still holds.
  const defaults = getPreselectAttributeDefaults(host, configEntry, attributes);
  const missing = configEntry.attributeKeys.filter(
    (key) =>
      !optionalKeys.has(key.toLowerCase()) &&
      isEmpty(readOwnValue(attributes, key)) &&
      readOwnValue(defaults, key) === undefined,
  );
  // A missing targetPageIdentifierAttribute value prevents the call from going out, so treat it as a missing
  // required key to requeue until the attribute arrives.
  const targetKey = configEntry.targetPageIdentifierAttribute;
  if (
    targetKey !== undefined &&
    isBlankTargetValue(readValueInAnyCasing(attributes, targetKey)) &&
    readValueInAnyCasing(defaults, targetKey) === undefined &&
    !missing.some((key) => key.toLowerCase() === targetKey.toLowerCase())
  ) {
    missing.push(targetKey);
  }
  return missing;
}

function collectAttributes(
  host: PreselectHost,
  event: SDKEvent,
  configEntry: PreselectionConfigEntry,
  // False for a fire off the entry's route, which never reads the page it happens to be on.
  readForm = true,
): { collected: Record<string, unknown>; missingKeys: string[]; formEmail?: FormEmailFill } {
  // Order and payment keys on the profile can be an earlier order's, so they are never read from it, under their own
  // names or the names attribute mapping gives them.
  const livePersistedAttributes = removePerCallAttributes(
    host.filteredUser?.getAllUserAttributes?.() || {},
    host.perCallMappedNames,
  );

  const identityKeys = new Set(configEntry.identityKeys ?? []);
  let userIdentities: Record<string, string> | undefined;

  const collected: Record<string, unknown> = {};
  for (const key of configEntry.attributeKeys) {
    const eventValue = host.getEventAttributeValue(event, key);
    const cachedValue = readOwnValue(host.userAttributes, key);
    let value =
      !isEmpty(eventValue) || skipsRememberedValues(host, configEntry, key)
        ? eventValue
        : !isEmpty(cachedValue)
          ? cachedValue
          : readOwnValue(livePersistedAttributes, key);
    if (isEmpty(value) && identityKeys.has(key)) {
      if (!userIdentities) {
        userIdentities = host.getUserIdentities();
      }
      const identityValue = readOwnValue(userIdentities, key);
      value = isString(identityValue) && identityValue !== '' ? identityValue : undefined;
    }
    if (isEmpty(value)) {
      continue;
    }
    collected[key] = value;
  }

  // The attribute naming the target page travels on the call, which goes out under its value. Read in any casing from
  // the sources attributeKeys read, in the same order, even when attributeKeys already collected it: an event's value
  // in another casing still wins over a saved one. It replaces what attributeKeys collected under any spelling of it.
  const targetKey = configEntry.targetPageIdentifierAttribute;
  if (targetKey !== undefined) {
    const targetValue = [event.EventAttributes ?? {}, host.userAttributes, livePersistedAttributes]
      .map((source) => readValueInAnyCasing(source, targetKey))
      .find((sourceValue) => !isBlankTargetValue(sourceValue));
    if (targetValue !== undefined) {
      const lowerTargetKey = targetKey.toLowerCase();
      const collectedNames = Object.keys(collected).filter((name) => name.toLowerCase() === lowerTargetKey);
      for (const name of collectedNames.length > 0 ? collectedNames : [targetKey]) {
        collected[name] = targetValue;
      }
    }
  }

  // The event is read in the entry's casing only, so its value under another spelling would give way to a default.
  // Collected under its own spelling on every event, whether or not a default would fill now, it holds the default off
  // on the outgoing call and replaces what an earlier event left saved, while the gate still reads the entry's casing.
  const eventAttributes = event.EventAttributes ?? {};
  for (const key of Object.keys(configEntry.preselectAttributeDefaults ?? {})) {
    if (!isEmpty(host.getEventAttributeValue(event, key))) {
      continue;
    }
    const eventName = Object.keys(eventAttributes).find(
      (name) => name.toLowerCase() === key.toLowerCase() && !isEmpty(eventAttributes[name]),
    );
    if (eventName !== undefined) {
      collected[eventName] = eventAttributes[eventName];
    }
  }

  const formEmail = readForm ? fillEmailFromForm(host, configEntry, collected, event) : undefined;

  return {
    collected,
    missingKeys: getMissingKeysWithSessionEmail(host, configEntry, collected),
    formEmail,
  };
}

function getMissingKeysWithSessionEmail(
  host: PreselectHost,
  configEntry: PreselectionConfigEntry,
  attributes: Record<string, unknown>,
): string[] {
  const required = { ...attributes };
  fillSessionEmail(configEntry, required, host.getLocalSessionAttributes());
  return getMissingRequiredAttributeKeys(host, configEntry, required);
}

// Whether the call still lacks a required key, judged on the tab as it is when the call goes out.
export function isRequiredKeyMissing(
  host: PreselectHost,
  configEntry: PreselectionConfigEntry | undefined,
  attributes: Record<string, unknown>,
  key: string,
): boolean {
  return configEntry
    ? getMissingRequiredAttributeKeys(host, configEntry, attributes).includes(key)
    : isEmpty(readOwnValue(attributes, key));
}

function findSessionOnlyEmailKey(
  host: PreselectHost,
  configEntry: PreselectionConfigEntry,
  attributes: Record<string, unknown>,
): string | undefined {
  const emailKey = configEntry.readEmailInput === true ? findEmailAttributeKey(configEntry) : undefined;
  return emailKey &&
    getMissingRequiredAttributeKeys(host, configEntry, attributes).includes(emailKey) &&
    !isEmpty(readValueInAnyCasing(host.getLocalSessionAttributes(), emailKey))
    ? emailKey
    : undefined;
}

// An entry that reads the form counts a session email as the partner's, which keeps the form out, so the session's
// value under the entry's email key, in any casing, stands in for that key. It is never collected, which the kit would
// cache past the session's end: the fire counts it, and the call reads it again from the session it goes out with.
export function fillSessionEmail(
  configEntry: PreselectionConfigEntry | undefined,
  attributes: Record<string, unknown>,
  sessionAttributes: Record<string, unknown>,
  replace = false,
): void {
  const emailKey = configEntry?.readEmailInput === true ? findEmailAttributeKey(configEntry) : undefined;
  if (!emailKey || (!replace && !isEmpty(readOwnValue(attributes, emailKey)))) return;
  const sessionEmail = readValueInAnyCasing(sessionAttributes, emailKey);
  if (!isEmpty(sessionEmail)) attributes[emailKey] = sessionEmail;
}

// Undoes what a fire recorded before its call went out, for a call that throws, rejects or is dropped.
const preselectRollbacks = new WeakMap<object, () => void>();

// The rollback for the options a fire passed to selectPlacements, for the kit to run if it drops the call.
export function getPreselectRollback(options: object): (() => void) | undefined {
  return preselectRollbacks.get(options);
}

const sessionEmailRequeues = new WeakMap<object, () => void>();

// Puts a live trigger back to wait for its email when the session email its call counted ended before it went out.
export function getPreselectSessionEmailRequeue(options: object): (() => void) | undefined {
  return sessionEmailRequeues.get(options);
}

export function dispatchPreselect(
  host: PreselectHost,
  options: Record<string, unknown>,
  rollback?: () => void,
): void {
  if (rollback) preselectRollbacks.set(options, rollback);
  const logFailure = (err: unknown): void => {
    // A failed call is not the checkout's pre-selection, so it must not hold off the next fire.
    rollback?.();
    // A call carrying a typed email logs no error text, which could echo what was submitted.
    const errMessage = options[PRESELECT_FORM_EMAIL_OPTION]
      ? 'redacted'
      : err instanceof Error
        ? err.message
        : String(err);
    host.log({
      message: `Rokt Kit: Preselect selectPlacements call failed: ${errMessage}`,
      code: 'PRESELECT_DISPATCH_FAILED',
    });
  };
  let selection: unknown;
  try {
    selection = host.selectPlacements(options);
  } catch (err) {
    logFailure(err);
    return;
  }
  void Promise.resolve(selection).catch(logFailure);
}

// Fires for one record can overlap. Each fire links to the one before it, and a fire that fails while a
// later fire owns the record hands its snapshot to that later fire rather than restoring, so the record
// never returns to a fire that failed, whichever order the calls settle in.
interface FireRollbackLink<T> {
  previous: T;
  earlier?: FireRollbackLink<T>;
  later?: FireRollbackLink<T>;
}

const latestFireMarkLinks = new Map<string, FireRollbackLink<PreselectFireMark | undefined>>();
const latestActiveLinks = new Map<string, FireRollbackLink<ActivePreselectRecord | null>>();

function linkFireRollback<T>(links: Map<string, FireRollbackLink<T>>, key: string, previous: T): FireRollbackLink<T> {
  const earlier = links.get(key);
  const link: FireRollbackLink<T> = { previous, earlier };
  if (earlier) earlier.later = link;
  links.set(key, link);
  return link;
}

function rollBackFireLink<T>(
  links: Map<string, FireRollbackLink<T>>,
  key: string,
  link: FireRollbackLink<T>,
  restore: (previous: T) => void,
): void {
  const { earlier, later } = link;
  if (later) {
    later.previous = link.previous;
    later.earlier = earlier;
    if (earlier) earlier.later = later;
    return;
  }
  restore(link.previous);
  if (earlier) earlier.later = undefined;
  if (links.get(key) === link) {
    if (earlier) links.set(key, earlier);
    else links.delete(key);
  }
}

// A call's dedupe digests. digest keys what the call sends, the default marker included. unmarkedDigest, set only on a
// call that carries the marker, keys the same values with nothing marked: a call whose guess repeats what an earlier
// call sent as the page's own adds nothing, while the page sending a value an earlier call guessed fires again.
interface AttributesDigests {
  digest?: number;
  unmarkedDigest?: number;
}

function getAttributesDigests(
  host: PreselectHost,
  accountId: string,
  identifier: string,
  attributes: Record<string, unknown>,
): AttributesDigests {
  try {
    const configEntry = findPreselectionEntryByKey(accountId, identifier);
    const fills = configEntry ? getPreselectAttributeDefaults(host, configEntry, attributes) : undefined;
    const filled = applyPreselectAttributeDefaults(attributes, fills);
    // What the call will send, read from the same sources as the confirm-click email check, so a corrected email
    // counts as changed attributes even for an entry whose keys leave email out.
    const outgoing = host.getOutgoingAttributes(attributes, identifier);
    const sentEmailKeys = Object.keys(outgoing)
      .sort()
      .filter((key) => isPreselectEmailKey(key, host.mappedEmailSha256Key) && !isEmpty(readOwnValue(outgoing, key)));
    const isEncrypted = (key: string): boolean => isEncryptedEmailKey(key, host.mappedEmailSha256Key);
    // A fresh ciphertext of the same email is not a changed email, so an encrypted one counts once, by presence, under
    // its lowercase name.
    const encryptedEmails = [...new Set(sentEmailKeys.filter(isEncrypted).map((key) => key.toLowerCase()))]
      .sort()
      .map((key) => [key, true]);
    const emails = [
      ...sentEmailKeys.filter((key) => !isEncrypted(key)).map((key) => [key, readOwnValue(outgoing, key)]),
      ...encryptedEmails,
    ];
    // A defaulted key is keyed only by what the call sends for it under every spelling, which can be the default, a
    // later source's value or the shopper's own value under another casing. The page's own spellings of it are left
    // out, so only a change to what goes out fires a fresh call.
    const defaultKeys = Object.keys(configEntry?.preselectAttributeDefaults ?? {});
    const isDefaultKey = (name: string): boolean => defaultKeys.some((key) => key.toLowerCase() === name.toLowerCase());
    const keyedAttributes: Record<string, unknown> = {};
    for (const [name, value] of Object.entries(filled)) {
      if (!isDefaultKey(name)) {
        keyedAttributes[name] = isEncrypted(name) ? !isEmpty(value) : value;
      }
    }
    for (const key of defaultKeys) {
      const sent = Object.keys(outgoing)
        .filter((name) => name.toLowerCase() === key.toLowerCase() && !isEmpty(outgoing[name]))
        .sort()
        .map((name) => [name, outgoing[name]]);
      if (sent.length > 0) {
        keyedAttributes[key] = isEncrypted(key) ? true : sent;
      }
    }
    const keyed = JSON.stringify(keyedAttributes);
    // A source the call merges in later, such as a session attribute, can replace another entry key's value too, so
    // the value the call carries counts wherever it differs. Where none does, the digest is what it was.
    const replaced = [...new Set([...(configEntry?.attributeKeys ?? []), ...Object.keys(filled)])]
      .filter((key) => !isDefaultKey(key) && !isEncrypted(key))
      .sort()
      .filter((key) => {
        const value = readOwnValue(outgoing, key);
        return value !== undefined && value !== readOwnValue(filled, key);
      })
      .map((key) => [key, readOwnValue(outgoing, key)]);
    const withEmails = emails.length > 0 ? `${keyed}|${JSON.stringify(emails)}` : keyed;
    const withAttributes = replaced.length > 0 ? `${withEmails}>${JSON.stringify(replaced)}` : withEmails;
    // A call for an alternate target page is a different call, so a fire for one page never holds off another's.
    const alternateTarget = configEntry?.alternateTargetPageIdentifiers
      ? getCallIdentifier(configEntry, attributes)
      : undefined;
    const withReplaced =
      alternateTarget !== undefined && alternateTarget !== identifier
        ? `${withAttributes}@${alternateTarget}`
        : withAttributes;
    // The default marker the call carries, from the same filtered fills the call uses.
    const marker = getPreselectDefaultedMarker(host.getPreselectFills(attributes, identifier) ?? fills, outgoing);
    return marker
      ? { digest: djb2(`${withReplaced}#${marker}`), unmarkedDigest: djb2(withReplaced) }
      : { digest: djb2(withReplaced) };
  } catch {
    // Attributes JSON.stringify rejects (a BigInt, a circular value) skip the dedupe instead:
    // nothing between here and the partner's logPageView call would catch the throw.
    return {};
  }
}

// Whether a stored digest already covers this call: the same digest, or the unmarked one of a call that only guesses.
function matchesStoredDigest(stored: number | undefined, digests: AttributesDigests): boolean {
  return (
    stored !== undefined &&
    digests.digest !== undefined &&
    (stored === digests.digest || stored === digests.unmarkedDigest)
  );
}

// wasPreselectFiredRecently under either digest of the call, as matchesStoredDigest reads them.
function wasFiredRecentlyFor(
  accountId: string,
  identifier: string,
  digests: AttributesDigests,
  ignoreCartFire?: boolean,
): boolean {
  return (
    wasPreselectFiredRecently(accountId, identifier, digests.digest, ignoreCartFire) ||
    (digests.unmarkedDigest !== undefined &&
      wasPreselectFiredRecently(accountId, identifier, digests.unmarkedDigest, ignoreCartFire))
  );
}

// activeRecordScope keys the active-preselect dedupe cache. For a live fire this is the
// current pathname (they're the same page by construction); for a recovered fire it must
// NOT be the source pathname, since a recovered fire can happen from any page — stamping
// the source checkout path there would block the next live fire on that same path.
// Returns true when these attributes are the active preselection afterwards: dispatched now, or
// already active under the same digest.
function fireDispatch(
  host: PreselectHost,
  accountId: string,
  activeRecordScope: string,
  identifier: string,
  attributes: Record<string, unknown>,
  reason: string,
  trigger: string,
  // An event trigger dispatches once per active period an event started, even when the attributes
  // changed. A record a page view wrote does not hold it off.
  skipWhileActive = false,
  intent?: IntentTriggerKind,
  byEvent = skipWhileActive,
  formEmail?: FormEmailFill,
  intentSource?: string,
  // Set for a fire off its entry's route, or from a page a router already moved, which binds the call to its user and
  // says whether it needed a logged-in shopper. A tap also reports its route and whether the shopper was logged in.
  offEntry?: { route?: 'left' | 'before_entry' | 'entry'; loggedIn?: boolean; requireLogin: boolean },
  // A tap's dispatch sent again for a payment pick that landed just after it. Its fired line takes its own reason, so
  // fire counts by reason stay one per tap.
  lateRefire = false,
  requeue?: () => void,
): boolean {
  // Checked here, where every live, replayed and recovered dispatch converges, so no entry point can
  // bypass a noTargeting, do-not-share-or-sell or Global Privacy Control opt-out, a user opt-out or a
  // consent change, and nothing is recorded.
  if (!canDispatchPreselection(host)) {
    return false;
  }

  const intentKindDetail: PreselectDiagnosticDetails = intent ? { intent_kind: intent.replace('intent_', '') } : {};
  const configEntry = findPreselectionEntryByKey(accountId, identifier);
  if (configEntry && !isBlankOnlyEntryEligibleForHost(configEntry)) {
    return false;
  }
  if (configEntry && isBlankOnlyEntry(configEntry) && host.supportsPreselectTarget?.() !== true) {
    logOutcome(host, 'skipped', 'unsupported_launcher', intentKindDetail);
    return false;
  }
  // An entry naming targetPageIdentifierAttribute goes out under the trigger page's own value of it, read only from the
  // attributes the workspace's attribute filter lets the call send, and without one nothing is sent or recorded, so a
  // filtered value never reaches Rokt as the call's identifier. The filter can change while the call waits for a
  // workspace search or a launcher recreation, so the kit reads the value again under the filter in force when the call
  // goes out, and drops the call and undoes its records when that filter removes it. Its records stay keyed by
  // targetPageIdentifier.
  const usesTargetAttribute = configEntry?.targetPageIdentifierAttribute !== undefined;
  const callIdentifier =
    configEntry && (usesTargetAttribute || configEntry.alternateTargetPageIdentifiers)
      ? getCallIdentifier(configEntry, host.filterAttributes(attributes))
      : identifier;
  if (callIdentifier === undefined) {
    // Diagnostics only: reading the value again on the unfiltered attributes tells a value the filter removed
    // (cause=filtered) from one the trigger never carried. The call is dropped either way.
    const filtered = configEntry !== undefined && getCallIdentifier(configEntry, attributes) !== undefined;
    logOutcome(host, 'missed', 'no_target_page_identifier', {
      ...intentKindDetail,
      ...(filtered ? { cause: 'filtered' } : {}),
    });
    return false;
  }
  const fills = configEntry ? getPreselectAttributeDefaults(host, configEntry, attributes) : {};
  // What the call sends, after the workspace's attribute filter and any later source.
  const outgoing = host.getOutgoingAttributes(attributes, identifier);
  // A shopper whose own value the entry skips has no offer to pre-select, so nothing is sent or recorded.
  const skippedKey = configEntry ? findSkippedDefaultKey(configEntry, outgoing) : undefined;
  if (skippedKey) {
    logOutcome(host, 'skipped', `skip_value:${skippedKey}`, intentKindDetail);
    return false;
  }

  const activePreselectKey = buildActiveRecordKey(accountId, activeRecordScope, configEntry, attributes);
  const digests = getAttributesDigests(host, accountId, identifier, attributes);
  const attributesDigest = digests.digest;
  // One pre-selection per checkout on the confirm click: once this tab fired these attributes for the
  // target page, a later step's click or a repeated click sends nothing until the shopper arrives. Changed
  // attributes, such as a corrected email, fire again. Delay and page-view fires keep the short dedupe below.
  if (intent && wasFiredRecentlyFor(accountId, identifier, digests, intent !== 'intent_cart')) {
    logOutcome(host, 'skipped', 'active_preselection', intentKindDetail);
    return true;
  }
  if (skipWhileActive && getActivePreselect(activePreselectKey)?.byEvent) {
    logOutcome(host, 'skipped', 'active_preselection');
    return false;
  }

  const previousActive = attributesDigest !== undefined ? getActivePreselect(activePreselectKey) : null;
  if (attributesDigest !== undefined) {
    if (matchesStoredDigest(previousActive?.attributesDigest, digests)) {
      logOutcome(host, 'skipped', 'active_preselection', intentKindDetail);
      return true;
    }
    setActivePreselect(
      activePreselectKey,
      attributesDigest,
      byEvent || (!!intent && getActivePreselect(activePreselectKey)?.byEvent === true),
    );
  }

  // Only the defaults the outgoing call still carries.
  const defaultedKeys = Object.keys(fills).filter((key) => readOwnValue(outgoing, key) === fills[key]);
  logOutcome(host, 'fired', lateRefire ? 'intent_refire' : reason, {
    identity_types: formatIdentityTypes(getIdentityTypes(host.filteredUser)),
    ...(formEmail ? { email_source: 'input' } : {}),
    ...(formEmail?.replaced ? { email_replaced: true } : {}),
    ...(intent
      ? {
          ...intentKindDetail,
          intent_route: offEntry ? offEntry.route : 'entry',
          ...(intentSource ? { intent_source: intentSource } : {}),
          ...(offEntry ? { logged_in: offEntry.loggedIn } : {}),
        }
      : {}),
    ...preselectVariantDetail(host),
    ...(defaultedKeys.length > 0 ? { defaulted_keys: defaultedKeys.join(',') } : {}),
  });
  const fireMarkKey = `${accountId}:${identifier}`;
  const fireLink = linkFireRollback(
    latestFireMarkLinks,
    fireMarkKey,
    recordPreselectFired(
      accountId,
      identifier,
      attributesDigest,
      intent === 'intent_cart',
      configEntry ? (readEntryPaymentPick(configEntry) ?? null) : undefined,
    ),
  );
  const activeLink =
    attributesDigest !== undefined ? linkFireRollback(latestActiveLinks, activePreselectKey, previousActive) : undefined;
  let rolledBack = false;
  const rollback = (): void => {
    if (rolledBack) return;
    rolledBack = true;
    if (activeLink) {
      rollBackFireLink(latestActiveLinks, activePreselectKey, activeLink, (previous) =>
        restoreActivePreselect(activePreselectKey, previous, attributesDigest),
      );
    }
    rollBackFireLink(latestFireMarkLinks, fireMarkKey, fireLink, (previous) =>
      restorePreselectFired(accountId, identifier, previous, attributesDigest),
    );
  };
  const sessionEmailKey = configEntry ? findSessionOnlyEmailKey(host, configEntry, attributes) : undefined;
  // Added after the digest, so the trigger kind never splits the dedupe above.
  const options = {
    attributes: { ...attributes, [PRESELECT_TRIGGER_ATTRIBUTE]: trigger },
    preselect: true,
    identifier: callIdentifier,
    // The entry that fired travels with the call, so its defaults and cache keys never come from another entry whose
    // target value the call's identifier also matches.
    ...(callIdentifier !== identifier ? { [PRESELECT_ENTRY_OPTION]: identifier } : {}),
    omitUrl: true,
    ...(formEmail
      ? {
          [PRESELECT_FORM_EMAIL_OPTION]: {
            key: formEmail.key,
            mpid: getUserId(host.filteredUser),
            ...(formEmail.replaced ? { replaced: true } : {}),
          },
        }
      : {}),
    ...(offEntry
      ? {
          [PRESELECT_BOUND_USER_OPTION]: {
            mpid: getUserId(host.filteredUser),
            requireLogin: offEntry.requireLogin,
            ...(typeof host.getIdentityCallCount === 'function'
              ? { identityCallCount: host.getIdentityCallCount() }
              : {}),
          },
        }
      : {}),
    ...(sessionEmailKey ? { [PRESELECT_SESSION_EMAIL_OPTION]: sessionEmailKey } : {}),
  };
  if (sessionEmailKey && requeue) sessionEmailRequeues.set(options, requeue);
  dispatchPreselect(host, options, rollback);
  return true;
}

// A fire keyed to its target page rather than the page it fires from: an off-route tap, a moved checkout step, a
// recovered call or the cart page view.
function fireForTarget(
  host: PreselectHost,
  accountId: string,
  identifier: string,
  attributes: Record<string, unknown>,
  reason: string,
  trigger: string,
  intent?: IntentTriggerKind,
  intentSource?: string,
  offEntry?: { route?: 'left' | 'before_entry' | 'entry'; loggedIn?: boolean; requireLogin: boolean },
): boolean {
  return fireDispatch(
    host,
    accountId,
    identifier,
    identifier,
    attributes,
    reason,
    trigger,
    false,
    intent,
    false,
    undefined,
    intentSource,
    offEntry,
  );
}

// Recovers a preselect attempt that resolved but couldn't dispatch before the page that
// queued it went away. Independent of the current pathname on purpose: that's the case
// being recovered (checkout to its confirmation page), not a reason to discard it. Only
// fires for the same user who was signed in when it was persisted.
export function maybeFirePersistedPreselect(state: PreselectState, host: PreselectHost): void {
  if (!host.accountId || !host.isKitReady()) {
    return;
  }

  const persisted = getPendingPreselect(host.accountId);
  if (!persisted) {
    return;
  }

  // A full navigation is what wipes state.pending; if this JS instance's own in-memory
  // queue still has an entry for the same pathname, this is a same-instance SPA route
  // change instead, and that entry's own pathname check already owns the outcome here.
  if (state.pending.some((entry) => entry.pathname === persisted.pathname)) {
    clearPendingPreselect(host.accountId);
    return;
  }

  if (!host.isPreselectionEnabled()) {
    clearPendingPreselect(host.accountId);
    return;
  }

  if (!hasValidIdentity(host.filteredUser)) {
    // Identity can still be resolving right after the launcher attaches; leave the record
    // in place so a later flush (e.g. onUserIdentified) gets another shot at it.
    return;
  }

  clearPendingPreselect(host.accountId);

  if (getUserId(host.filteredUser) !== persisted.mpid) {
    return;
  }

  const configEntry = findPreselectionConfig(host.accountId, persisted.pathname);
  if (!configEntry || configEntry.targetPageIdentifier !== persisted.identifier) {
    return;
  }

  // A page view saved before checkout intent applied must not fire now without the click.
  if (!persisted.byEvent && pageViewsAwaitIntent(host)) {
    logOutcome(host, 'missed', 'recovery_awaits_intent');
    return;
  }

  const attributes = removeLegacyPersistenceDeniedAttributes(persisted.attributes);
  const missingKeys = getMissingKeysWithSessionEmail(host, configEntry, attributes);
  if (missingKeys.length > 0) {
    for (const key of missingKeys) {
      logOutcome(host, 'missed', `missing_persisted_attribute:${key}`, preselectVariantDetail(host));
    }
    return;
  }

  fireForTarget(
    host,
    host.accountId,
    persisted.identifier,
    attributes,
    'recovered',
    describeTrigger('recovered', configEntry, persisted.pathname),
  );
}

// Moving between two pages of one entry, such as from payment to review under '/checkout/*', replaces
// the wait for the confirm click without counting as leaving the checkout.
function isMoveWithinEntry(host: PreselectHost, entry: PendingPreselectDispatch, pathname: string): boolean {
  if (entry.waitingFor !== 'intent' || entry.intentSeen) {
    return false;
  }
  const from = findPreselectionConfig(host.accountId, entry.pathname);
  return !!from && from === findPreselectionConfig(host.accountId, pathname);
}

function logLeftTriggerPath(
  host: PreselectHost,
  entry: Pick<PendingPreselectDispatch, 'waitingFor' | 'triggeredAt'>,
): void {
  if (!isReportingDiagnostics(host)) {
    return;
  }
  logOutcome(host, 'missed', 'left_trigger_path', {
    waiting_for: entry.waitingFor,
    has_identity: hasValidIdentity(host.filteredUser),
    ...sinceTriggerDetail(entry.triggeredAt),
  });
}

export function maybeFirePreselect(
  state: PreselectState,
  host: PreselectHost,
  event: SDKEvent,
  pathname: string = window.location.pathname,
  triggeringUserId?: string | null,
  triggeredAt: number = Date.now(),
  intentSeen?: IntentTriggerKind,
): void {
  // Entries for paths the shopper left are dropped as the flush drops them, so none can lend its
  // trigger time to a return visit or replay over that visit's hold. A dropped entry's stored copy
  // is cleared with it, as the flush clears it, so a route change cannot fire it as recovered.
  const leftEntries = state.pending.filter((entry) => entry.pathname !== pathname);
  if (leftEntries.length > 0) {
    const persisted = host.accountId ? getPendingPreselect(host.accountId) : null;
    if (host.accountId && persisted && leftEntries.some((entry) => entry.pathname === persisted.pathname)) {
      clearPendingPreselect(host.accountId);
    }
    leftEntries.forEach((entry) => {
      if (isMoveWithinEntry(host, entry, pathname)) {
        state.intentWaitMovedWithin = findPreselectionConfig(host.accountId, pathname);
      } else {
        logLeftTriggerPath(host, entry);
      }
    });
    state.pending = state.pending.filter((entry) => entry.pathname === pathname);
  }

  const cancelledHold = cancelScheduledDispatch(state);
  // On a route change the pathname trigger holds just before its page view holds the same path
  // again. That swap logs nothing, so the cancel line waits to see whether a new hold starts.
  const replacesPathnameHold =
    cancelledHold !== undefined && cancelledHold.pathname === pathname && isPathnameTriggerEvent(cancelledHold.event);
  if (cancelledHold && !replacesPathnameHold) {
    const heldEntry = findPreselectionConfig(host.accountId, cancelledHold.pathname);
    if (
      stripTrailingSlash(cancelledHold.pathname) !== stripTrailingSlash(pathname) &&
      heldEntry?.releaseHoldOnRouteChange
    ) {
      releaseHeldDispatch(state, host, cancelledHold, 'hold_released_on_route_change');
      // A failed release can requeue through the timer path. The shopper has already left,
      // so discard that work before it can replay an old event on a return visit.
      state.pending = state.pending.filter((entry) => {
        if (entry.pathname === cancelledHold.pathname) {
          logLeftTriggerPath(host, entry);
          return false;
        }
        return true;
      });
    } else {
      logCancelledHold(host, cancelledHold, pathname);
    }
  }

  holdOrFirePreselect(state, host, event, pathname, triggeringUserId, triggeredAt, replacesPathnameHold, intentSeen);

  if (replacesPathnameHold && state.scheduledDispatch === undefined) {
    logCancelledHold(host, cancelledHold, pathname);
  }
}

function logCancelledHold(
  host: PreselectHost,
  cancelledHold: NonNullable<PreselectState['scheduledDispatch']>,
  pathname: string,
): void {
  logOutcome(host, 'missed', 'hold_cancelled', {
    held_ms: Date.now() - cancelledHold.heldAt,
    same_path: cancelledHold.pathname === pathname,
  });
}

function holdOrFirePreselect(
  state: PreselectState,
  host: PreselectHost,
  event: SDKEvent,
  pathname: string,
  triggeringUserId: string | null | undefined,
  triggeredAt: number,
  replacesHold: boolean,
  intentSeen?: IntentTriggerKind,
): void {
  const queued = state.pending.find((entry) => stripTrailingSlash(entry.pathname) === stripTrailingSlash(pathname));
  intentSeen ??= intentKindOf(event) ?? queued?.intentSeen ?? intentKindOf(queued?.event);
  const trigger = { event, pathname, triggeringUserId, triggeredAt, intentSeen };
  // fireDispatch checks these too, but the not-ready branch below persists a snapshot before any
  // dispatch, and a replayed page view reaches it without passing the kit's own gates.
  if (host.isTargetingDisabled() || !host.isPreselectionPrivacyAllowed()) {
    return;
  }

  const configEntry = findPreselectionConfig(host.accountId, pathname);
  if (!configEntry) {
    recordNearMissForArrival(host, pathname);
    return;
  }
  if (
    configEntry.alternateTargetPageIdentifiers &&
    !intentKindOf(event) &&
    !isConfiguredTriggerEvent(configEntry, event)
  ) {
    recordEntryVisit(configEntry);
  }

  // Ahead of the not-ready branch on purpose: that branch persists a snapshot keyed to whoever
  // is signed in now, so a held dispatch replaying under a different user would write the first
  // user's attributes under the second. Only entries carrying an id are checked, so a
  // pageview-path entry still replays after sign-in, which is what the guest-checkout requeue is.
  if (triggeringUserId !== undefined && getUserId(host.filteredUser) !== triggeringUserId) {
    return;
  }

  // While page views await intent, a page view or pathname trigger waits for the shopper's confirm
  // click instead of dispatchDelayMs, so no call goes out for a shopper who never commits. Ahead of
  // the not-ready branch, so nothing is stored for a recovered dispatch without the click either.
  // A configured trigger event still dispatches as before.
  if (!intentSeen && !isConfiguredTriggerEvent(configEntry, event) && pageViewsAwaitIntent(host)) {
    return waitForIntent(state, host, trigger, configEntry, queued);
  }

  if (!host.isKitReady()) {
    return waitForLauncher(state, host, trigger, configEntry);
  }

  if (!host.isPreselectionEnabled()) {
    return;
  }

  recordTriggerForArrival(host, configEntry, event);

  if (!passesIdentityGate(host, configEntry, event, intentSeen)) {
    logOutcome(host, 'missed', 'no_valid_identity', describeMissingIdentity(host, configEntry));
    // Guest checkout can hit this pageview before login; requeue for a later identification.
    enqueuePending(state, host, { ...trigger, waitingFor: 'identity' });
    return;
  }

  if (
    configEntry.dispatchDelayMs !== undefined &&
    !isConfiguredTriggerEvent(configEntry, event) &&
    !isIntentTriggerEvent(event) &&
    !intentSeen
  ) {
    return holdForDelay(state, host, trigger, configEntry.dispatchDelayMs, replacesHold);
  }

  resolveAndDispatch(
    state, host, event, pathname, configEntry, triggeringUserId, triggeredAt, undefined, intentSeen,
    intentSeen ? queued : undefined,
  );
}

interface PreselectTrigger {
  event: SDKEvent;
  pathname: string;
  triggeringUserId: string | null | undefined;
  triggeredAt: number;
  intentSeen?: IntentTriggerKind;
}

// Queues a page view or pathname trigger until the shopper's confirm click.
function waitForIntent(
  state: PreselectState,
  host: PreselectHost,
  trigger: PreselectTrigger,
  configEntry: PreselectionConfigEntry,
  queued: PendingPreselectDispatch | undefined,
): void {
  const movedHere = state.intentWaitMovedWithin === configEntry;
  state.intentWaitMovedWithin = undefined;
  const alreadyLogged = movedHere || (queued?.waitingFor === 'intent' && queued.awaitingIntentLogged === true);
  const canLog = host.isKitReady() && host.isPreselectionEnabled();
  enqueuePending(state, host, {
    ...trigger,
    // Bound to an identified shopper, as a timer hold is, so another user's click never sends
    // this page view's attributes. A guest stays unbound so signing in at checkout still fires.
    triggeringUserId:
      trigger.triggeringUserId ?? (hasValidIdentity(host.filteredUser) ? getUserId(host.filteredUser) : undefined),
    waitingFor: 'intent',
    awaitingIntentLogged: alreadyLogged || canLog,
  });
  if (!alreadyLogged && canLog) {
    logOutcome(host, 'held', 'awaiting_intent');
  }
  // Recorded at the page view, so an arrival after a missed click still shows the trigger.
  if (canLog) recordTriggerForArrival(host, configEntry, trigger.event);
}

// Queues a trigger until the launcher attaches, with a snapshot a full navigation can recover.
function waitForLauncher(
  state: PreselectState,
  host: PreselectHost,
  trigger: PreselectTrigger,
  configEntry: PreselectionConfigEntry,
): void {
  const { event, pathname, intentSeen } = trigger;
  // Decided before the snapshot below, so a trigger the queue keeps out never overwrites the
  // stored copy of the one it keeps.
  if (yieldsToQueued(state, host, event, pathname)) {
    return;
  }

  // The gate below reads the launcher, which does not exist yet, so "disabled" and "not yet
  // known" are indistinguishable here.
  const storedDiagnostics: DiagnosticLogEntry[] = [];

  // Not-ready is an infra-readiness race, not an attribute problem, so this usually
  // resolves. Snapshot it now so a full navigation away doesn't lose it with this page.
  // Deliberately left ahead of the gate: this has to survive a navigation that can happen
  // before the launcher ever attaches, so deferring it past the gate would defeat it.
  // Gating it needs the decision knowable pre-launcher, which is a Web SDK change.
  const mpid = getUserId(host.filteredUser);
  if (host.accountId && mpid && hasValidIdentity(host.filteredUser)) {
    const { collected, missingKeys, formEmail } = collectAttributes(host, event, configEntry);
    if (missingKeys.length === 0 && !formEmail) {
      // Deny-listed attributes may still resolve here (they're read from the raw event or
      // mParticle's live store, not just host.userAttributes), so strip them before this
      // snapshot sits in storage rather than going straight over the wire. The snapshot is this
      // trigger's own, so it keeps the list it used before order and payment keys were
      // normalized; those keys never resolve from the live store here.
      const persistableAttributes = removeLegacyPersistenceDeniedAttributes(collected);
      const byEvent = isConfiguredTriggerEvent(configEntry, event) || !!intentSeen;
      const wasPersisted = byEvent
        ? setPendingPreselect(
            host.accountId,
            pathname,
            configEntry.targetPageIdentifier,
            persistableAttributes,
            mpid,
            true,
          )
        : setPendingPreselect(host.accountId, pathname, configEntry.targetPageIdentifier, persistableAttributes, mpid);
      if (!wasPersisted) {
        storedDiagnostics.push(buildPreselectDiagnosticLogEntry('queued', 'persist_failed'));
      }
    } else if (
      configEntry.targetPageIdentifierAttribute !== undefined &&
      missingKeys.some((key) => key.toLowerCase() === configEntry.targetPageIdentifierAttribute!.toLowerCase())
    ) {
      const persisted = getPendingPreselect(host.accountId);
      if (persisted && stripTrailingSlash(persisted.pathname) === stripTrailingSlash(pathname)) {
        clearPendingPreselect(host.accountId);
      }
    }
  }

  enqueuePending(state, host, { ...trigger, storedDiagnostics, waitingFor: 'launcher' });
}

// Holds a page view for the entry's dispatchDelayMs, less the time since it triggered.
function holdForDelay(
  state: PreselectState,
  host: PreselectHost,
  trigger: PreselectTrigger,
  delayMs: number,
  replacesHold: boolean,
): void {
  const { event, pathname, triggeredAt } = trigger;
  const heldForUserId = getUserId(host.filteredUser);
  const holdMs = Math.min(delayMs, Math.max(0, triggeredAt + delayMs - Date.now()));
  const held = { event, pathname, heldAt: Date.now(), heldForUserId, triggeredAt };
  state.scheduledDispatch = held;
  if (!replacesHold) {
    logOutcome(host, 'held', 'dispatch_delay', { delay_ms: holdMs });
  }
  state.dispatchTimer = setTimeout(() => {
    state.dispatchTimer = undefined;
    state.scheduledDispatch = undefined;
    releaseHeldDispatch(state, host, held);
  }, holdMs);
}

// Marks the trigger page as seen for the arrival line, with whether an identity was present.
function recordTriggerForArrival(host: PreselectHost, configEntry: PreselectionConfigEntry, event: SDKEvent): void {
  if (!host.accountId) return;
  const emailKey = findEmailAttributeKey(configEntry);
  // Short-circuits, so the form is read only when neither the event nor the partner has an email.
  const hasGuestEmail =
    configEntry.readEmailInput === true &&
    !!emailKey &&
    (hasPartnerEmail(host, emailKey, event.EventAttributes ?? {}) ||
      fillEmailFromForm(host, configEntry, {}, event) !== undefined);
  recordPreselectTrigger(
    host.accountId,
    configEntry.targetPageIdentifier,
    hasValidIdentity(host.filteredUser) || hasGuestEmail,
  );
}

// Written before the kit is ready, unlike the trigger, since a page that matches no entry is never
// queued for replay; only a session the launcher has put outside the rollout skips it. Only the
// arrival line reports it, under that line's own gates.
function recordNearMissForArrival(host: PreselectHost, pathname: string): void {
  const accountId = host.accountId;
  if (!accountId || (host.isKitReady() && !host.isPreselectionEnabled())) return;
  getPreselectionEntries(accountId).forEach((entry) => {
    if (getEntryPathnames(entry).some((configuredPathname) => nearlyMatches(configuredPathname, pathname))) {
      recordPreselectNearMiss(accountId, entry.targetPageIdentifier);
    }
  });
}

function releaseHeldDispatch(
  state: PreselectState,
  host: PreselectHost,
  held: NonNullable<PreselectState['scheduledDispatch']>,
  reason?: string,
  kindOverride?: IntentTriggerKind,
): void {
  dispatchAfterDelay(
    state,
    host.getCurrentHost(),
    held.event,
    held.pathname,
    held.heldForUserId,
    held.triggeredAt,
    reason,
    kindOverride ?? held.intentSeen,
  );
}

// The gates above ran when the delay started; identity, the launcher and the config can all
// change while it runs, so they are checked again against the kit's current state.
function dispatchAfterDelay(
  state: PreselectState,
  host: PreselectHost,
  event: SDKEvent,
  pathname: string,
  triggeringUserId: string | null,
  triggeredAt: number,
  reason?: string,
  intentSeen?: IntentTriggerKind,
): void {
  const configEntry = findPreselectionConfig(host.accountId, pathname);
  if (!configEntry || host.isTargetingDisabled() || !host.isPreselectionPrivacyAllowed()) {
    return;
  }
  const trigger = { event, pathname, triggeringUserId, triggeredAt, intentSeen };

  // Checkout intent can start applying while a delay runs. The page view then waits for the click
  // too, still bound to the shopper it was held for.
  if (
    !intentSeen &&
    !isConfiguredTriggerEvent(configEntry, event) &&
    !isIntentTriggerEvent(event) &&
    pageViewsAwaitIntent(host)
  ) {
    const canLog = host.isKitReady() && host.isPreselectionEnabled();
    enqueuePending(state, host, { ...trigger, waitingFor: 'intent', awaitingIntentLogged: canLog });
    if (canLog) {
      logOutcome(host, 'held', 'awaiting_intent');
    }
    return;
  }

  if (!host.isKitReady()) {
    enqueuePending(state, host, { ...trigger, waitingFor: 'launcher' });
    return;
  }

  if (!host.isPreselectionEnabled()) {
    return;
  }

  if (!passesIdentityGate(host, configEntry, event, intentSeen)) {
    logOutcome(host, 'missed', 'no_valid_identity', describeMissingIdentity(host, configEntry));
    enqueuePending(state, host, { ...trigger, waitingFor: 'identity' });
    return;
  }

  // The event belongs to the user who triggered it; never pair it with someone else's attributes.
  if (getUserId(host.filteredUser) !== triggeringUserId) {
    return;
  }

  resolveAndDispatch(state, host, event, pathname, configEntry, triggeringUserId, triggeredAt, reason, intentSeen);
}

function resolveAndDispatch(
  state: PreselectState,
  host: PreselectHost,
  event: SDKEvent,
  pathname: string,
  configEntry: PreselectionConfigEntry,
  triggeringUserId: string | null | undefined,
  triggeredAt: number,
  reason?: string,
  intentSeen?: IntentTriggerKind,
  consumedPending?: PendingPreselectDispatch,
): void {
  if (!host.isPreselectionPrivacyAllowed()) return;
  const { collected: collectedAttributes, missingKeys, formEmail } = collectAttributes(host, event, configEntry);
  const trigger = { event, pathname, triggeringUserId, triggeredAt, intentSeen };
  const lastPageView = state.lastResolvedPageView;
  const route = intentPathHistory[intentPathHistory.length - 1];
  const normalizedPathname = stripTrailingSlash(pathname);
  // Keep the resolved page view or configured event when fresh intent loses any of its configured attributes.
  if (
    isIntentTriggerEvent(event) &&
    lastPageView &&
    lastPageView.accountId === host.accountId &&
    lastPageView.pathname === normalizedPathname &&
    lastPageView.route === route &&
    lastPageView.userId === getUserId(host.filteredUser) &&
    lastPageView.identifier === configEntry.targetPageIdentifier &&
    lastPageView.attributeKeys.some(
      (key) => configEntry.attributeKeys.includes(key) && isEmpty(readOwnValue(collectedAttributes, key)),
    )
  ) {
    return;
  }

  if (missingKeys.length > 0) {
    const identityTypes = getIdentityTypes(host.filteredUser);
    const emailKey = findEmailAttributeKey(configEntry);
    for (const key of missingKeys) {
      logOutcome(host, 'missed', `missing_attribute:${key}`, {
        identity_types: formatIdentityTypes(identityTypes),
        key_is_identity: identityTypes.some((type) => type.toLowerCase() === key.toLowerCase()),
        ...(key === emailKey
          ? { email_reason: describeMissingEmail(host, configEntry, key, event) }
          : {}),
        ...preselectVariantDetail(host),
      });
    }
    // Sites set these one at a time via setUserAttribute, often after this pageview fires;
    // requeue so the kit's setUserAttribute flush can pick it up once a key arrives.
    enqueuePending(state, host, { ...trigger, waitingFor: 'attribute' });
    return;
  }

  const intentKind = intentSeen ?? intentKindOf(event);
  // A fire on the confirm click must carry the shopper's email, raw or hashed, so the call can be
  // matched to them. Without one it waits, and goes once an email arrives while the shopper is here.
  if (intentKind && !carriesEmail(host, collectedAttributes, configEntry.targetPageIdentifier)) {
    if (state.noEmailLoggedPathname !== normalizedPathname) {
      state.noEmailLoggedPathname = normalizedPathname;
      logOutcome(host, 'missed', 'no_strict_email', {
        intent_kind: intentKind.replace('intent_', ''),
        has_identity: hasValidIdentity(host.filteredUser),
      });
    }
    enqueuePending(state, host, { ...trigger, intentSeen: intentKind, waitingFor: 'attribute' });
    return;
  }
  state.noEmailLoggedPathname = undefined;

  if (consumedPending) state.pending = state.pending.filter((entry) => entry !== consumedPending);
  const isEventTrigger = isConfiguredTriggerEvent(configEntry, event);
  const kind: PreselectTriggerKind =
    intentKind ?? (isEventTrigger ? 'event' : isPathnameTriggerEvent(event) ? 'pathname' : 'pageview');
  // A dropped call waits bound to the shopper it went out for: its trigger's own binding, a null one for a user with no
  // MPID included, else the identified shopper, so another user's sign-in never replays its event; a guest with an
  // unbound trigger stays unbound so signing in at checkout still fires.
  const firedForUserId =
    triggeringUserId !== undefined
      ? triggeringUserId
      : hasValidIdentity(host.filteredUser)
        ? getUserId(host.filteredUser)
        : undefined;
  const isActive = fireDispatch(
    host,
    host.accountId || '',
    stripTrailingSlash(pathname),
    configEntry.targetPageIdentifier,
    collectedAttributes,
    reason ?? (intentKind ? 'intent' : isEventTrigger ? 'event_trigger' : 'fired'),
    describeTrigger(kind, configEntry, pathname),
    isEventTrigger && !intentKind,
    intentKind,
    isEventTrigger,
    formEmail,
    intentKind ? state.intentSource : undefined,
    undefined,
    state.lateRefire === true,
    () => requeueDroppedTrigger(state, host, { ...trigger, triggeringUserId: firedForUserId, waitingFor: 'attribute' }),
  );
  // Only a dispatch whose attributes are now active guards later intent; a held-off repeat event must
  // not replace the record of the richer call it was held off by.
  if (isActive && (isPageViewTrigger(event) || isEventTrigger)) {
    state.lastResolvedPageView = {
      accountId: host.accountId,
      pathname: normalizedPathname,
      route,
      userId: getUserId(host.filteredUser),
      identifier: configEntry.targetPageIdentifier,
      attributeKeys: Object.keys(collectedAttributes),
    };
  }
}

// A page view or route change off every entry's route fires the cart entry once the shopper's cart holds items, even
// while checkout intent is active: the click into the cart leaves too late for the call to land. The cart holds items
// while its attribute says so, or after an add-to-cart click the page hasn't set that attribute since.
export function maybeFirePreselectForCartPageView(
  state: PreselectState,
  host: PreselectHost,
  pathname: string = window.location.pathname,
): void {
  state.cartPageViewPathname = stripTrailingSlash(pathname);
  fireCartPageView(state, host, pathname);
}

// Waits on its route for the launcher, identity, items in the cart or a required attribute, each of which flushes the
// queue. No dispatchDelayMs: that lets the entry's own page settle, and this fire reads the user alone.
function fireCartPageView(state: PreselectState, host: PreselectHost, pathname: string): void {
  const entry = getCartPageViewEntry(host.accountId);
  if (
    !entry ||
    !isBlankOnlyEntryEligibleForHost(entry) ||
    state.cartPageViewPathname !== stripTrailingSlash(pathname) ||
    !isAllowedOffEntryHost(entry) ||
    // The cart entry's own route waits for its add-to-cart click, and another entry's route is a checkout step the
    // shopper reaches after the cart, where a call made for the cart page is rarely used.
    findPreselectionConfig(host.accountId, pathname) !== undefined ||
    !canDispatchPreselection(host)
  ) {
    state.cartPageViewPathname = undefined;
    return;
  }
  if (!host.isKitReady()) return;
  if (!host.isPreselectionEnabled()) {
    state.cartPageViewPathname = undefined;
    return;
  }
  const accountId = host.accountId!;
  // The target page's own call would cut short one made on it.
  if (isPreselectTargetPath(accountId, entry.targetPageIdentifier, djb2(targetPageKey(pathname)))) {
    state.cartPageViewPathname = undefined;
    return;
  }
  const cart = readCartAttribute(host, entry.cartUserAttribute!);
  const holdsItems = cartHoldsItems(cart) || wasPreselectCartAdded(accountId, getUserId(host.filteredUser));
  if (!holdsItems || !hasValidIdentity(host.filteredUser)) return;
  // The shopper already reached the target page with this cart, so its call was used; a changed cart fires again.
  const cartDigest = digestCart(cart);
  if (
    cartDigest !== undefined &&
    wasCartUnchangedSinceArrival(accountId, entry.targetPageIdentifier, cartDigest, getUserId(host.filteredUser))
  )
    return;
  const { collected, missingKeys } = collectAttributes(host, cartPageViewTriggerEvent, entry, false);
  // Like a cart click off the entry's route, the call must carry the shopper's email; until it does, the page view waits.
  if (missingKeys.length > 0 || !carriesEmail(host, collected, entry.targetPageIdentifier)) return;
  state.cartPageViewPathname = undefined;
  // The once-per-checkout and active pre-selection checks fireDispatch makes, skipped here without a log line.
  const digests = getAttributesDigests(host, accountId, entry.targetPageIdentifier, collected);
  const active = getActivePreselect(buildActiveRecordKey(accountId, entry.targetPageIdentifier, entry, collected));
  if (
    wasFiredRecentlyFor(accountId, entry.targetPageIdentifier, digests) ||
    matchesStoredDigest(active?.attributesDigest, digests)
  )
    return;
  // Scoped to the target page and bound to its user, as an off-entry tap is.
  fireForTarget(
    host,
    accountId,
    entry.targetPageIdentifier,
    collected,
    'fired',
    describeTrigger('pageview_cart', entry),
    undefined,
    undefined,
    { requireLogin: false },
  );
}

export function flushPendingPreselectDispatches(
  state: PreselectState,
  host: PreselectHost,
  currentPathname: string = window.location.pathname,
): void {
  maybeFirePersistedPreselect(state, host);
  resolveIdentityWait(state, host);
  if (state.cartPageViewPathname !== undefined) fireCartPageView(state, host, currentPathname);

  if (state.pending.length === 0) {
    return;
  }

  const pending = state.pending;
  state.pending = [];
  pending.forEach((entry) => {
    const { event, pathname, storedDiagnostics, triggeringUserId, triggeredAt, waitingFor, intentSeen } = entry;
    const isReporting = isReportingDiagnostics(host);
    const hasIdentity = hasValidIdentity(host.filteredUser);
    const sinceTrigger = sinceTriggerDetail(triggeredAt);

    if (isReporting && waitingFor === 'identity' && hasIdentity) {
      logOutcome(host, 'identity_arrived', 'pending_identity', {
        ...sinceTrigger,
        on_trigger_path: pathname === currentPathname,
      });
    }

    // Drop a stale entry rather than firing it against a route the user has left.
    if (pathname !== currentPathname) {
      if (isMoveWithinEntry(host, entry, currentPathname)) {
        state.intentWaitMovedWithin = findPreselectionConfig(host.accountId, currentPathname);
      } else {
        logLeftTriggerPath(host, { waitingFor, triggeredAt });
      }
      return;
    }

    // Still waiting for the confirm click: nothing else can release it, so it stays queued while
    // page views await intent. Once they no longer do, it replays below through the delay instead.
    if (waitingFor === 'intent' && !intentSeen) {
      const waitingEntry = findPreselectionConfig(host.accountId, pathname);
      if (waitingEntry && pageViewsAwaitIntent(host)) {
        // A wait queued before the kit was ready has neither its log line nor its trigger yet.
        if (!entry.awaitingIntentLogged && host.isKitReady() && host.isPreselectionEnabled()) {
          logOutcome(host, 'held', 'awaiting_intent');
          recordTriggerForArrival(host, waitingEntry, event);
          entry.awaitingIntentLogged = true;
        }
        state.pending.push(entry);
        return;
      }
    }

    // A replay below rebuilds these from the same event, so dropping them unreported here is
    // safe as well as intended: a disabled session must not reach the funnel.
    if (isReporting) {
      storedDiagnostics?.forEach((entry) => host.logPlacementDiagnostic(entry));
    }

    // A hold running for this path started after this entry queued, so the entry yields to it
    // rather than cancelling it and replaying an older event and trigger time.
    if (state.scheduledDispatch?.pathname === pathname) {
      return;
    }

    asLateRefire(state, entry.lateRefire === true, () =>
      maybeFirePreselect(state, host, event, pathname, triggeringUserId, triggeredAt, intentSeen),
    );
  });
}
