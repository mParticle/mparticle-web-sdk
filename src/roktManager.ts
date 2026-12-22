import { hasGlobalPrivacyControl } from './targetingOptOut';
import { IKitConfigs } from "./configAPIClient";
import { IConsentRules, isEnabledForUserConsent } from "./consent";
import { UserAttributeFilters  } from "./forwarders.interfaces";
import { IMParticleUser } from "./identity-user-interfaces";
import KitFilterHelper from "./kitFilterHelper";
import {
    Dictionary,
    parseSettingsString,
    generateUniqueId,
    isFunction,
    AttributeValue,
    isEmpty,
    obfuscateDevData,
    getErrorMessage,
    hasOwnProp,
    findKeyInObject,
    isObject,
    isValidAttributeValue,
} from "./utils";
import { SDKIdentityApi } from "./identity.interfaces";
import { SDKLoggerApi } from "./sdkRuntimeModels";
import { IStore, LocalSessionAttributes } from "./store";
import { MPID, UserIdentities } from "@mparticle/web-sdk";
import { IdentityType, PerformanceMarkType } from "./types";
import { ErrorCodes, IErrorReportingService, ILoggingService, WSDKErrorSeverity } from "./reporting/types";
import { IRoktLauncherOptions, normalizeRoktLauncherOptions } from "./roktLauncherOptions";
import { PARTNER_MODULE_IDS } from "./cookieSyncManager";
import IntegrationCapture from "./integrationCapture";
import Constants from "./constants";
import { ICookieConsentFlags, ICookieConsentManager } from "./cookieConsentManager";
import { subscribeToRouteChange } from "./routeChangeMonitor";
import { isRoktPerCallAttribute, normalizeRoktAttributeKey } from "./roktPerCallAttributes";
import type { CheckoutIntentKind, CheckoutIntentSource, ICheckoutIntentSelectors, PaymentFrameFamily } from "./buttonTracking/checkoutIntent";
export type { ICheckoutIntentSelectors } from "./buttonTracking/checkoutIntent";

// Kits from this release on name the attributes they read back from the profile themselves.
// Kept off IRoktKit, so the public types stay the same; an older kit has no such method.
interface IRoktKitProfileKeys {
    isProfileKeptAttribute?: (key: string) => boolean;
}

// The listed name a page passes its cart under, once normalized (cartItems, cart_items).
const CART_SOURCE_KEY = 'cartitems';

// An older kit cannot name the one key it reads back from the profile, its pre-selection cart attribute, so core
// reads that name, in lower case, from the kit setting the older kit takes it from. Kept per manager here, not in
// a field, so RoktManager's generated declarations stay the same.
const olderKitCartAttributes = new WeakMap<object, string>();

function isListOf(
    value: unknown,
    isItem?: ((item: string) => boolean) | unknown[],
    canBeEmpty?: boolean
): boolean {
    return (
        Array.isArray(value) &&
        (canBeEmpty || value.length > 0) &&
        value.every(
            item =>
                typeof item === 'string' &&
                (!isItem ||
                    (Array.isArray(isItem)
                        ? isItem.indexOf(item) !== -1
                        : isItem(item)))
        )
    );
}

// The cart attribute the older kit reads, in lower case, or undefined when core cannot tell that the kit took the
// setting. The older kit takes a setting only with an account ID, schema version 1, entries that all pass its
// rules and no target page identifier used twice; exactly one cartIntent entry then names the attribute.
function readOlderKitCartAttribute(accountId: unknown, preselectionConfig: unknown): string | undefined {
    if (typeof accountId !== 'string' || !accountId || typeof preselectionConfig !== 'string') {
        return undefined;
    }
    const isPath = (s: string) => s[0] === '/';
    try {
        const payload = JSON.parse(preselectionConfig.replace(/&quot;/g, '"'));
        if (!payload || payload.schemaVersion !== 1 || !Array.isArray(payload.entries)) {
            return undefined;
        }
        const entries: Dictionary<unknown>[] = payload.entries;
        const seen: Dictionary<boolean> = Object.create(null);
        let cartAttribute: unknown;
        let cartCount = 0;
        for (let i = 0; i < entries.length; i++) {
            const entry = entries[i];
            if (!isObject(entry)) {
                return undefined;
            }
            let req = 0;
            for (const field in entry) {
                if (!hasOwnProp(entry, field)) {
                    continue;
                }
                const v = entry[field];
                let bad: unknown;
                switch (field) {
                    case 'accountId':
                        bad = v !== accountId;
                        break;
                    case 'pathname':
                        req++;
                        bad = typeof v !== 'string' || !isPath(v);
                        break;
                    case 'pathnames':
                        bad = !isListOf(v, isPath);
                        break;
                    case 'targetPageIdentifier':
                        req++;
                        bad = typeof v !== 'string' || !v;
                        break;
                    case 'attributeKeys':
                        req++;
                        bad = !isListOf(v);
                        break;
                    case 'optionalAttributeKeys':
                    case 'identityKeys':
                        bad =
                            !Array.isArray(entry.attributeKeys) ||
                            !isListOf(v, entry.attributeKeys, field[0] === 'o');
                        break;
                    case 'dispatchDelayMs':
                        bad = typeof v !== 'number' || v % 1 !== 0 || v < 0 || v > 60000;
                        break;
                    case 'triggerEventNames':
                        bad = !isListOf(v, Boolean);
                        break;
                    case 'releaseHoldOnRouteChange':
                    case 'checkoutStepIntent':
                    case 'cartIntent':
                        bad = typeof v !== 'boolean';
                        break;
                    case 'hosts':
                        bad = !isListOf(v, s => !!s && s === s.toLowerCase());
                        break;
                    case 'cartUserAttribute':
                        break;
                    default:
                        bad = 1;
                }
                if (bad) {
                    return undefined;
                }
            }
            if (req < 3 || seen[entry.targetPageIdentifier as string]) {
                return undefined;
            }
            seen[entry.targetPageIdentifier as string] = true;
            if (entry.cartIntent) {
                cartCount++;
                cartAttribute = entry.cartUserAttribute;
            }
        }
        return cartCount === 1 && typeof cartAttribute === 'string' && cartAttribute
            ? cartAttribute.toLowerCase()
            : undefined;
    } catch (error) {
        return undefined;
    }
}

const PASSBACK_CONVERSION_TRACKING_ID = 'passbackconversiontrackingid';

// Own keys only, so a passed name like constructor or toString is never mapped to an inherited property. The
// call and the saved profile both use this lookup, so they agree on every name. Module level, not a private
// method, so it stays out of RoktManager's generated declarations.
function buildMappingLookup(placementAttributesMapping: Dictionary<string>[]): Dictionary<string> {
    const mappingLookup: Dictionary<string> = Object.create(null);
    for (let i = 0; i < placementAttributesMapping.length; i++) {
        const mapping = placementAttributesMapping[i];
        mappingLookup[mapping.map] = mapping.value;
    }
    return mappingLookup;
}

// One signal per kind (commit, wallet, checkout_step, frame and cart), with an
// add-to-cart click apart from a cart open, so a new one never evicts another.
const CHECKOUT_INTENT_BUFFER_LIMIT = 6;
const CHECKOUT_INTENT_MAX_AGE_MS = 30000;
// Bounds how long a first-visit selectPlacements waits for the start-up identify
// so a stalled identity request does not leave the promise unsettled forever.
const FIRST_MPID_WAIT_TIMEOUT_MS = 3000;

type PendingFirstMPIDEntry = [Dictionary<RoktAttributeValueType>, UserIdentities, number?];

interface IRoktFirstMPIDWait {
    t?: ReturnType<typeof setTimeout>;
    o?: boolean;
    p?: PendingFirstMPIDEntry[];
    u?: string;
    l?: boolean;
    k?: Dictionary<[RoktAttributeValueType, number, string]>;
}

interface IInFlightReplayEntry {
    a: Dictionary<RoktAttributeValueType>;
    i: UserIdentities;
    u: string;
    l: boolean;
    b: UserIdentities;
    s?: Dictionary<RoktAttributeValueType>;
    w?: Dictionary<unknown>;
}

function clearFirstMPIDWait(manager: RoktManager, keepPending?: boolean): void {
    const w = manager._w;
    if (w) {
        clearTimeout(w.t);
        w.t = w.o = undefined;
        if (!keepPending || !w.p) {
            manager._w = undefined;
        }
    }
}

function getMpid(u: AttributeTargetUser | IMParticleUser | null | undefined): string {
    return u && (u as IMParticleUser).getMPID ? (u as IMParticleUser).getMPID() : '';
}
function isLoggedIn(u: AttributeTargetUser | IMParticleUser | null | undefined): boolean {
    return !!(u && (u as IMParticleUser).isLoggedIn && (u as IMParticleUser).isLoggedIn());
}
function getAttrs(u: AttributeTargetUser | IMParticleUser | null | undefined): Dictionary<any> | null {
    return u && (u as IMParticleUser).getAllUserAttributes ? (u as IMParticleUser).getAllUserAttributes() : null;
}
function idInFlight(m: RoktManager): boolean {
    return !!(m['store'] && m['store'].identityCallInFlight);
}

const PROTECTED_EMPTY_ATTRIBUTE_KEYS: { [key: string]: true } = {
    nofunctional: true,
    notargeting: true,
    donotshareorsell: true,
    gpcenabled: true,
    sandbox: true,
};

function isProtectedEmptyAttributeKey(key: string): boolean {
    return Object.prototype.hasOwnProperty.call(
        PROTECTED_EMPTY_ATTRIBUTE_KEYS,
        key.toLowerCase()
    );
}

function idChanged(cur: string | undefined, next: string | undefined): boolean {
    return !!(next && cur !== next);
}

function freshAttrs(
    existing: Dictionary<any> | null | undefined,
    attrs: Dictionary<RoktAttributeValueType>,
    base?: Dictionary<any>,
    written?: Dictionary<unknown>,
    ei?: number
): Dictionary<RoktAttributeValueType> {
    if ((!existing || (!base && ei === undefined)) && !written) {
        return attrs;
    }
    const out: Dictionary<RoktAttributeValueType> = {};
    for (const k in attrs) {
        if (hasOwnProp(attrs, k)) {
            const lk = k.toLowerCase();
            if (written && hasOwnProp(written, lk)) {
                continue;
            }
            if (!existing || (!base && ei === undefined)) {
                out[k] = attrs[k];
                continue;
            }
            const ex = findKeyInObject(existing, k);
            const cur = ex && existing[ex];
            const bv = base && base[lk];
            if (
                ei !== undefined
                    ? !ex || (bv && ex === bv[2] && cur === bv[0] && ei > bv[1])
                    : hasOwnProp(base!, lk)
                    ? ex && (cur === bv || (Array.isArray(cur) && JSON.stringify(cur) === JSON.stringify(bv)))
                    : !ex
            ) {
                out[k] = attrs[k];
            }
        }
    }
    return out;
}

function clearQ(m: RoktManager): void {
    if (m._qt !== undefined) {
        clearTimeout(m._qt);
    }
    m._qt = m._q = undefined;
}

function pushQ<T>(a: T[], v: T): void {
    if (a.length >= 10) {
        a.shift();
    }
    a.push(v);
}

function snapAttrs(
    u: AttributeTargetUser | null | undefined,
    attrs: Dictionary<RoktAttributeValueType>,
    out?: Dictionary<RoktAttributeValueType>
): Dictionary<RoktAttributeValueType> | undefined {
    const ex = getAttrs(u);
    if (!ex && !out) {
        return undefined;
    }
    const t = out || {};
    for (const k in attrs) {
        if (hasOwnProp(attrs, k) && (!out || (k && isValidAttributeValue(attrs[k])))) {
            const ek = ex && findKeyInObject(ex, k);
            if (ek || !ex) {
                t[k.toLowerCase()] = ek ? ex[ek] : attrs[k];
            }
        }
    }
    return t;
}

function rebaseQ(
    rem: IInFlightReplayEntry[] | undefined,
    wrote?: Dictionary<RoktAttributeValueType>,
    resIds?: UserIdentities,
    sentIds?: UserIdentities,
    skip?: IInFlightReplayEntry[] | null
): void {
    if (!rem) {
        return;
    }
    for (let j = 0; j < rem.length; j++) {
        const e = rem[j];
        if (skip && skip.indexOf(e) !== -1) {
            if (wrote) {
                Object.assign((e.w = e.w || Object.create(null)), wrote);
            }
            continue;
        }
        if (sentIds && resIds) {
            for (const k in sentIds) {
                if (hasOwnProp(sentIds, k) && resIds[k] === sentIds[k]) {
                    e.b[k] = resIds[k];
                }
            }
        }
        if (e.s && wrote) {
            Object.assign(e.s, wrote);
        }
    }
}

function warnAttrSkip(log: SDKLoggerApi | undefined, reason?: string): void {
    if (log) {
        log.warning('selectPlacements attributes were not set because ' + (reason || 'the user changed.'));
    }
}

function getUserIds(user: AttributeTargetUser | null | undefined): UserIdentities {
    const ui = user && user.getUserIdentities && user.getUserIdentities();
    return (ui && ui.userIdentities) || {};
}

function idSet(
    manager: RoktManager,
    curIds: UserIdentities,
    newIds: UserIdentities,
    entries: Array<
        [
            Dictionary<RoktAttributeValueType>,
            UserIdentities,
            Dictionary<RoktAttributeValueType>?,
            Dictionary<RoktAttributeValueType>?,
            Dictionary<unknown>?,
        ]
    >,
    startupMpid?: string,
    rebase?: IInFlightReplayEntry[] | true
): void {
    const idSvc = manager['identityService'];
    const log = manager['logger'];
    const apply = (user: AttributeTargetUser | null | undefined) => {
        let qw: Dictionary<unknown> | undefined;
        if (rebase && manager._qi === newIds) {
            qw = manager._qw;
            manager._qi = manager._qw = undefined;
        }
        const rm = getMpid(user);
        const diff = !!(startupMpid && rm && rm !== startupMpid);
        const ex = diff ? null : getAttrs(user);
        let wrote: Dictionary<RoktAttributeValueType> | undefined;
        for (let i = 0; i < entries.length; i++) {
            const e = entries[i];
            const sup = diff
                ? undefined
                : e[4] && qw
                ? Object.assign(Object.create(null), e[4], qw)
                : e[4] || qw;
            const attrs = freshAttrs(ex, diff && e[2] ? e[2]! : e[0], e[3], sup);
            if (!isEmpty(attrs) && manager['setUserAttributes'](user, attrs, e[1]) && !diff) {
                wrote = snapAttrs(user, attrs, wrote || {});
            }
        }
        if (rebase) {
            if (!diff) {
                rebaseQ(manager._q, wrote, getUserIds(user), newIds, rebase === true ? null : rebase);
            }
            if (rebase === true && !idInFlight(manager)) {
                drainQ(manager, 2);
            }
        }
    };
    if (rebase) {
        manager._qi = newIds;
        manager._qw = undefined;
    }
    try {
        idSvc.identify(
            { userIdentities: Object.assign({}, curIds, newIds) },
            (res) => {
                const code = Number(res && res.httpCode);
                if (code && (code >= 400 || code < 0) && log) {
                    log.error('Background identify failed with HTTP ' + code);
                }
                apply(res && res.getUser ? res.getUser() : undefined);
            }
        );
    } catch (err) {
        if (log) {
            log.error('Background identify threw an error: ' + getErrorMessage(err));
        }
        apply(idSvc.getCurrentUser());
    }
}

function drainWait(manager: RoktManager, deferId?: boolean, isLogout?: boolean): void {
    const w = manager._w;
    if (!w || !w.p) {
        clearFirstMPIDWait(manager);
        return;
    }
    const idSvc = !isLogout ? manager['identityService'] : null;
    const ready = manager.isReady();
    if (!deferId && !ready) {
        return;
    }
    const user = idSvc ? idSvc.getCurrentUser() : null;
    if (manager._isOptedOut()) {
        clearFirstMPIDWait(manager);
        return;
    }
    const mpid = getMpid(user);
    const loggedIn = isLoggedIn(user);
    const first = deferId && (w.u === undefined || (!w.u && !loggedIn));
    if (!idSvc || (!first && (mpid !== w.u || loggedIn !== w.l))) {
        warnAttrSkip(manager['logger']);
        clearFirstMPIDWait(manager);
        return;
    }
    clearFirstMPIDWait(manager, true);
    w.u = mpid;
    w.l = loggedIn;
    if (deferId && (!first || !ready)) {
        return;
    }
    const pending = w.p;
    const wrote = w.k;
    if (!deferId) {
        manager._w = undefined;
        manager['currentUser'] = user;
    }
    const curIds = getUserIds(user);
    const existing = getAttrs(user);
    const merged: UserIdentities = {};
    const out: Array<[Dictionary<RoktAttributeValueType>, UserIdentities, (number | Dictionary<RoktAttributeValueType>)?]> = [];
    let nextWrote: Dictionary<[RoktAttributeValueType, number, string]> | undefined;
    for (let i = 0; i < pending.length; i++) {
        const entry = pending[i];
        const attrs = entry[0];
        const ids = entry[1];
        const entryIdx = entry[2];
        let needId = false;
        for (const k in ids) {
            if (hasOwnProp(ids, k) && idChanged(curIds[k], ids[k])) {
                merged[k] = ids[k];
                needId = true;
            }
        }
        if (needId && deferId) {
            out.push([attrs, ids, i]);
            continue;
        }
        const fresh = freshAttrs(existing, attrs, wrote, undefined, entryIdx === undefined ? 1 / 0 : entryIdx);
        if (needId) {
            if (!isEmpty(attrs)) {
                out.push([fresh, ids, attrs]);
            }
        } else if (user && !isEmpty(fresh)) {
            const written = manager['setUserAttributes'](user, fresh, ids);
            if (deferId && written) {
                nextWrote = nextWrote || Object.create(null);
                for (const k in fresh) {
                    if (hasOwnProp(fresh, k)) {
                        nextWrote[k.toLowerCase()] = [fresh[k], i, k];
                    }
                }
            }
        }
    }
    if (deferId) {
        if (out.length) {
            w.p = out as PendingFirstMPIDEntry[];
            w.k = nextWrote;
        } else {
            manager._w = undefined;
        }
    } else if (!isEmpty(merged)) {
        idSet(
            manager,
            curIds,
            merged,
            out as Array<[Dictionary<RoktAttributeValueType>, UserIdentities, Dictionary<RoktAttributeValueType>?]>,
            mpid
        );
    }
}

function drainQ(m: RoktManager, mode?: 1 | 2, isLogout?: boolean): void {
    const q = m._q;
    if (!q || !q.length) {
        return clearQ(m);
    }
    if (mode !== 1 && !m.isReady()) {
        return;
    }
    if (mode === 2) {
        if (m._qt === undefined) {
            m._qt = setTimeout(() => {
                m._qt = undefined;
                drainQ(m);
            }, 0);
        }
        return;
    }
    const idSvc = isLogout ? null : m['identityService'];
    while (q.length) {
        if (mode !== 1 && idInFlight(m)) {
            return;
        }
        if (m._isOptedOut()) {
            return clearQ(m);
        }
        const u = idSvc ? idSvc.getCurrentUser() : null;
        const cm = getMpid(u);
        const e = mode === 1 ? q[0] : q.shift()!;
        if (!idSvc || cm !== e.u || isLoggedIn(u) !== e.l) {
            warnAttrSkip(m['logger']);
            return clearQ(m);
        }
        if (mode === 1) {
            return;
        }
        if (!q.length) {
            clearQ(m);
        }
        const curIds = getUserIds(u);
        let send: UserIdentities | null = {};
        for (const k in e.i) {
            if (hasOwnProp(e.i, k) && idChanged(curIds[k], e.i[k])) {
                if (curIds[k] !== e.b[k]) {
                    send = null;
                    break;
                }
                send[k] = e.i[k];
            }
        }
        if (!send) {
            warnAttrSkip(m['logger']);
            continue;
        }
        if (!isEmpty(send)) {
            idSet(m, curIds, send, [[e.a, e.i, undefined, e.s, e.w]], cm, true);
            return;
        }
        const attrs = freshAttrs(e.s && getAttrs(u), e.a, e.s, e.w);
        if (!isEmpty(attrs) && m['setUserAttributes'](u, attrs, e.i)) {
            rebaseQ(m._q, snapAttrs(u, attrs, {}));
        }
    }
}

type AttributeTargetUser = Pick<IMParticleUser, 'getUserIdentities' | 'setUserAttributes'>;

// https://docs.rokt.com/developers/integration-guides/web/library/attributes
export type RoktAttributeValueArray = Array<string | number | boolean>;
export type RoktAttributeValueType = string | number | boolean | undefined | null;
export type RoktAttributeValue = RoktAttributeValueType | RoktAttributeValueArray;
export type RoktAttributes = Record<string, RoktAttributeValue>;

/** Page-scoped privacy flags for Rokt Ads. Only boolean true opts out. */
export type IRoktPrivacyControl = Partial<ICookieConsentFlags>;

export interface IRoktPartnerExtensionData<T> {
    [extensionName: string]: T;
}

// https://docs.rokt.com/developers/integration-guides/web/library/select-placements-options
export interface IRoktSelectPlacementsOptions {
    attributes: RoktAttributes;
    identifier?: string;
}

interface IRoktPlacement {}

export interface IRoktSelection {
    close: () => void;
    getPlacements: () => Promise<IRoktPlacement[]>;
}

export interface IRoktLauncher {
    selectPlacements: (options: IRoktSelectPlacementsOptions) => Promise<IRoktSelection>;
    hashAttributes: (attributes: RoktAttributes) => Promise<Record<string, string>>;
    use: <T>(name: string) => Promise<T>;
}

export interface IRoktMessage {
    messageId: string;
    methodName: string;
    payload: any;
    resolve?: Function;
    reject?: Function;
}

export interface RoktKitFilterSettings {
    userAttributeFilters?: UserAttributeFilters;
    filterUserAttributes?: (userAttributes: Dictionary<string>, filterList: number[]) => Dictionary<string>;
    filteredUser?: IMParticleUser | null;
}

// What a kit receives on checkout intent: the kind, when the shopper acted,
// which rule recognised it and the path it happened on. Older kits read only
// kind and t.
export interface ICheckoutIntentSignal {
    kind: CheckoutIntentKind;
    t: number;
    source?: CheckoutIntentSource;
    pathname?: string;
    // On a cart click that puts something in the cart. Older kits ignore it.
    adds?: true;
}

// What a kit receives when the shopper picks a payment method: the names of a
// payment radio's option, masked like a label, or the payment family of a
// frame the shopper moved into. It is handed over in memory only: the kit
// keeps the family it reads and nothing of the names.
export interface IPaymentPickSignal {
    t: number;
    pathname: string;
    names?: readonly string[];
    family?: PaymentFrameFamily;
}

export interface IRoktKitSettings {
    accountId?: string;
    placementAttributesMapping?: string;
    hashedEmailUserIdentityType?: string;
}

export interface IRoktKit {
    filters: RoktKitFilterSettings;
    filteredUser: IMParticleUser | null;
    launcher: IRoktLauncher | null;
    userAttributes: Dictionary<string>;
    hashAttributes: (attributes: RoktAttributes) => Promise<RoktAttributes>;
    selectPlacements: (options: IRoktSelectPlacementsOptions) => Promise<IRoktSelection>;
    setExtensionData<T>(extensionData: IRoktPartnerExtensionData<T>): void;
    use: <T>(name: string) => Promise<T>;
    onShoppableAdsReady(callback: () => void): void;
    // Optional because the Rokt Kit ships on its own release cadence; a kit
    // published before terminate() existed will not implement it.
    terminate?: () => Promise<void>;
    // Set by the kit only when it wants route changes; nothing subscribes otherwise. The
    // manager also calls it once on attach.
    onRouteChange?: () => void;
    // Set by the kit only when it wants checkout intent signals.
    onCheckoutIntent?: (signal: ICheckoutIntentSignal) => void;
    // Set by the kit when its config names the page's confirm or checkout-step
    // buttons. Older kits leave it unset, and the label rules apply alone.
    checkoutIntentSelectors?: ICheckoutIntentSelectors;
    // Set by the kit only when it wants payment picks.
    onPaymentPick?: (signal: IPaymentPickSignal) => void;
    launcherOptions?: Dictionary<any>;
    settings?: IRoktKitSettings;
    integrationName?: string;
}

export interface IRoktOptions {
    sandbox?: boolean;
    launcherOptions?: IRoktLauncherOptions;
    domain?: string;
}

export type { IRoktLauncherOptions } from "./roktLauncherOptions";

const ON_SHOPPABLE_ADS_READY_METHOD = 'onShoppableAdsReady'

// The purpose of this class is to create a link between the Core mParticle SDK and the
// Rokt Web SDK via a Web Kit.
// The Rokt Manager should load before the Web Kit and stubs out many of the
// Rokt Web SDK functions with an internal message queue in case a Rokt function
// is requested before the Rokt Web Kit or SDK is finished loaded.
// Once the Rokt Kit is attached to the Rokt Manager, we can consider the
// Rokt Manager in a "ready" state and it can begin sending data to the kit.
//
// https://github.com/mparticle-integrations/mparticle-javascript-integration-rokt
// The page setter's flags, per SDK instance. They live on `window`, not on the
// manager, because Next.js re-executes the bundle per SPA navigation: the new
// manager must keep an opt-out made earlier on the page. A page load clears them.
/** @internal */
export const WIN_PAGE_PRIVACY_KEY = '__mpRoktPagePrivacy__';
const WIN_DEFAULT_PRIVACY_KEY = '__mpRoktDefaultPrivacy__';
const DEFAULT_INSTANCE = Constants.DefaultInstance;
const PRIVACY_KEYS: ReadonlyArray<keyof IRoktPrivacyControl> = [
    'noFunctional',
    'noRoktFunctional',
    'noTargeting',
    'doNotShareOrSell',
];

function effectivePageFlags(
    instanceName: string | undefined
): IRoktPrivacyControl | undefined {
    const own = pagePrivacyFlags(instanceName, false);
    const inh =
        instanceName && instanceName !== DEFAULT_INSTANCE
            ? pagePrivacyFlags(undefined, false, true) ||
              pagePrivacyFlags(DEFAULT_INSTANCE, false)
            : undefined;
    if (!own || !inh) {
        return own || inh;
    }
    const merged: IRoktPrivacyControl = {};
    for (let i = 0; i < PRIVACY_KEYS.length; i++) {
        const k = PRIVACY_KEYS[i];
        merged[k] = own[k] === true || inh[k] === true;
    }
    return merged;
}

function writePagePrivacyFlags(
    instanceName: string | undefined,
    control: IRoktPrivacyControl,
    isDefault?: boolean
): IRoktPrivacyControl | undefined {
    if (!isObject(control)) {
        return undefined;
    }
    let flags: IRoktPrivacyControl | undefined;
    for (let i = 0; i < PRIVACY_KEYS.length; i++) {
        const key = PRIVACY_KEYS[i];
        if (hasOwnProp(control, key)) {
            const value = control[key];
            if (typeof value === 'boolean') {
                flags = flags || pagePrivacyFlags(instanceName, true, isDefault);
                flags[key] = value;
            }
        }
    }
    return flags;
}

function syncPrivacyFlags(
    mgr: RoktManager,
    fallback?: IRoktPrivacyControl
): void {
    const eff = effectivePageFlags((mgr as any).instanceName) || fallback;
    const cm = (mgr as any).cookieConsentManager;
    if (eff && cm) {
        cm.setPageFlags(eff);
    }
    if (mgr.isCheckoutIntentSuppressed()) {
        mgr.discardCheckoutIntents();
    }
}

function pagePrivacyFlags(
    instanceName: string | undefined,
    create: boolean,
    isDefault?: boolean
): IRoktPrivacyControl | undefined {
    if (typeof window === 'undefined') {
        return create ? {} : undefined;
    }
    const win = window as unknown as Record<string, any>;
    const slot = isDefault ? WIN_DEFAULT_PRIVACY_KEY : WIN_PAGE_PRIVACY_KEY;
    const root = win[slot] || (create ? (win[slot] = {}) : undefined);
    if (!root || isDefault) {
        return root;
    }
    const key = instanceName || '';
    return root[key] || (create ? (root[key] = {}) : undefined);
}

function stopRouteWatch(mgr: RoktManager): void {
    const stop = mgr['stopRouteChangeWatch'];
    if (stop) {
        stop();
        mgr['stopRouteChangeWatch'] = null;
    }
}

const noop = (): void => {};

function createEmptyRoktSelection(): IRoktSelection {
    return {
        close: noop,
        getPlacements: () => Promise.resolve([]),
        on: () => ({ subscribe: () => ({ unsubscribe: noop }) }),
        context: { sessionId: Promise.resolve('') },
    } as IRoktSelection;
}

function notifyKit(
    kit: IRoktKit | null,
    method: string,
    logger?: SDKLoggerApi,
    arg?: any
): void {
    if (!kit) {
        return;
    }
    try {
        const fn = (kit as any)[method];
        if (isFunction(fn)) {
            if (arguments.length > 3) {
                fn.call(kit, arg);
            } else {
                fn.call(kit);
            }
        }
    } catch (e) {
        if (logger) {
            logger.error('RoktManager: Error in ' + method + ': ' + getErrorMessage(e));
        }
    }
}

function dropQueuedPlacements(mgr: RoktManager, keepPending?: boolean): void {
    clearFirstMPIDWait(mgr, keepPending);
    if (!keepPending) {
        clearQ(mgr);
    }
    const queue = mgr['messageQueue'];
    queue.forEach((msg, id) => {
        if (msg.methodName === 'selectPlacements') {
            queue.delete(id);
            if (msg.resolve) {
                msg.resolve(createEmptyRoktSelection());
            }
        }
    });
}

function revokeIfDisallowed(
    mgr: RoktManager,
    dropQueue: boolean,
    mpid?: MPID,
    onTransitionOnly?: boolean,
    priorAllowed?: boolean
): void {
    const idSvc = mgr['identityService'];
    const user = idSvc && idSvc.getCurrentUser ? idSvc.getCurrentUser() : null;
    if (!user || (mpid && String(user.getMPID()) !== String(mpid))) {
        return;
    }
    const state = mgr['_s'];
    const wasAllowed = priorAllowed === true || state.a === true;
    const allowed = isEnabledForUserConsent(state.c, user);
    state.a = allowed;
    if (!allowed && (!onTransitionOnly || wasAllowed)) {
        if (dropQueue) {
            dropQueuedPlacements(mgr, true);
        }
        notifyKit(mgr.kit, 'onConsentRevoked', mgr['logger']);
    }
}

export default class RoktManager {
    public kit: IRoktKit;
    public filters: RoktKitFilterSettings;
    private currentUser: IMParticleUser | null;
    private createFilteredUser?: (mpid: MPID) => IMParticleUser;
    private messageQueue: Map<string, IRoktMessage>;
    private sandbox: boolean | null;
    private placementAttributesMapping: Dictionary<string>[];
    private identityService: SDKIdentityApi;
    private store: IStore;
    private launcherOptions?: IRoktLauncherOptions;
    /** @internal */
    private cookieConsentManager?: ICookieConsentManager;
    /** @internal */
    _w?: IRoktFirstMPIDWait;
    /** @internal */
    _q?: IInFlightReplayEntry[];
    /** @internal */
    _qt?: ReturnType<typeof setTimeout>;
    /** @internal */
    _qi?: UserIdentities;
    /** @internal */
    _qw?: Dictionary<unknown>;
    private logger: SDKLoggerApi;
    private errorReporter: IErrorReportingService;
    private loggingService: ILoggingService;
    private domain?: string;
    private mappedEmailShaIdentityType?: string | null;
    private captureTiming?: (metricsName: string) => void;
    private integrationCapture?: IntegrationCapture;
    private onReadyCallback: (() => void) | null;
    private initialized: boolean;
    private isShoppableAdsLoaded: boolean;
    private stopRouteChangeWatch: (() => void) | null;
    // Checkout intent raised before the kit attached: latest per kind.
    private pendingCheckoutIntents: Array<{ signal: ICheckoutIntentSignal; pathname: string }>;
    // Off until SDK init finds the Rokt connection receives auto button clicks.
    private autoButtonClicksForwarded: boolean;
    // Off until SDK init finds the Rokt connection receives auto link clicks, or
    // link tracking is off. Only link clicks lose their intent without it.
    private autoLinkClicksForwarded: boolean;
    /** @internal */
    private _s: {
        initGeneration: number;
        c?: IConsentRules | null;
        s?: IStore;
        d?: boolean;
        a?: boolean;
    };

    // Keys this manager's route subscription, so a re-executed bundle's manager replaces
    // it while a second named instance keeps its own.
    constructor(private readonly instanceName?: string) {
        this.kit = this.currentUser = this.sandbox = this.onReadyCallback = this.stopRouteChangeWatch = null;
        this.filters = {};
        this.messageQueue = new Map();
        this.placementAttributesMapping = [];
        this.pendingCheckoutIntents = [];
        this.initialized = this.isShoppableAdsLoaded = this.autoButtonClicksForwarded = this.autoLinkClicksForwarded = false;
        this._s = { initGeneration: 0 };
    }

    /** @internal */
    public _isOptedOut(): boolean {
        return !!(
            (this._s.s && this._s.s.isEnabled === false) ||
            (this.store && this.store.isEnabled === false)
        );
    }

    /** @internal */
    public _getConsentRules(): IConsentRules | null | undefined {
        return this._s.c;
    }

    /** @internal */
    public _onOptOut(isOptingOut: boolean, shouldNotifyKit?: boolean): void {
        if (isOptingOut) {
            dropQueuedPlacements(this);
        }
        if (shouldNotifyKit) {
            notifyKit(this.kit, 'setOptOut', this.logger, isOptingOut);
        }
    }

    /** @internal */
    public _onConsentChange(mpid?: MPID, wasAllowed?: boolean): void {
        revokeIfDisallowed(this, true, mpid, true, wasAllowed);
    }

    /** @internal */
    public _detach(): void {
        const s = this._s;
        s.initGeneration += 1;
        s.c = null;
        s.d = true;
        s.a = undefined;
        dropQueuedPlacements(this);
        const prevKit = this.kit;
        this.kit = null;
        this.initialized = this.isShoppableAdsLoaded = false;
        stopRouteWatch(this);
        notifyKit(prevKit, 'onDetach', this.logger);
    }

    /**
     * Updates the supplied page-scoped privacy flags for Rokt Ads in core.
     * Omitted and non-boolean flags are unchanged; initialization opt-outs still win.
     * Works without a Rokt kit; a loaded kit uses the combined flags on its
     * next call. Pass the same flags in launcherOptions on the next page load.
     * noRoktFunctional applies to Rokt only and leaves mParticle's storage on.
     */
    public setPrivacyControl(control: IRoktPrivacyControl): void {
        const pageFlags = writePagePrivacyFlags(this.instanceName, control);
        if (!pageFlags) {
            return;
        }
        syncPrivacyFlags(this, pageFlags);
        if (
            this.instanceName === DEFAULT_INSTANCE &&
            typeof window !== 'undefined'
        ) {
            writePagePrivacyFlags(undefined, pageFlags, true);
            const mp = (window as {
                mParticle?: {
                    _instances?: Dictionary<{ _RoktManager?: RoktManager }>;
                };
            }).mParticle;
            const instances = mp && mp._instances;
            for (const name in instances) {
                if (
                    hasOwnProp(instances, name) &&
                    name !== DEFAULT_INSTANCE
                ) {
                    const mgr =
                        instances[name] && instances[name]._RoktManager;
                    if (mgr && mgr !== this && mgr.cookieConsentManager) {
                        syncPrivacyFlags(mgr);
                    }
                }
            }
        }
    }

    /** @internal Bind core privacy before persistence, independently of kit init. */
    public _bindCookieConsentManager(
        manager: ICookieConsentManager,
        readyQueue?: any[],
        store?: IStore
    ): void {
        this.cookieConsentManager = manager;
        if (store) {
            this._s.s = store;
        }
        // Calls queued before load take effect before the initial identify and
        // cookie sync, not when the rest of the ready queue drains.
        if (
            readyQueue &&
            (!this.instanceName || this.instanceName === DEFAULT_INSTANCE)
        ) {
            for (let i = 0; i < readyQueue.length; i++) {
                const item = readyQueue[i];
                if (Array.isArray(item) && item[0] === 'Rokt.setPrivacyControl') {
                    this.setPrivacyControl(item[1]);
                    readyQueue.splice(i--, 1);
                }
            }
        }
        syncPrivacyFlags(this);
    }

    /**
     * Sets a callback to be invoked when RoktManager becomes ready
     */
    public setOnReadyCallback(callback: () => void): void {
        this.onReadyCallback = callback;
    }
  
    /**
     * Initializes the RoktManager with configuration settings and user data.
     * 
     * @param {IKitConfigs} roktConfig - Configuration object containing user attribute filters and settings
     * @param {IMParticleUser} filteredUser - User object with filtered attributes
     * @param {SDKIdentityApi} identityService - The mParticle Identity instance
     * @param {SDKLoggerApi} logger - The mParticle Logger instance
     * @param {IRoktOptions} options - Options for the RoktManager
     * @param {Function} captureTiming - Function to capture performance timing marks
     * @param {IErrorReportingService} errorReporter - Dispatcher for error/warning reporting
     * @param {ILoggingService} loggingService - Dispatcher for informational logging
     * @param {Function} createFilteredUser - Builds a user as the Rokt connection's filters and the data plan allow
     *
     * @throws Logs error to console if placementAttributesMapping parsing fails
     */
    public init(
        roktConfig: IKitConfigs,
        filteredUser: IMParticleUser,
        identityService: SDKIdentityApi,
        store: IStore,
        logger?: SDKLoggerApi,
        options?: IRoktOptions,
        captureTiming?: (metricsName: string) => void,
        errorReporter?: IErrorReportingService,
        loggingService?: ILoggingService,
        integrationCapture?: IntegrationCapture,
        createFilteredUser?: (mpid: MPID) => IMParticleUser,
    ): void {
        const settings = roktConfig && roktConfig.settings;
        const hashedEmailUserIdentityType = settings && settings.hashedEmailUserIdentityType;
        this.mappedEmailShaIdentityType = hashedEmailUserIdentityType
            ? hashedEmailUserIdentityType.toLowerCase()
            : null;

        this.identityService = identityService;
        this.store = store;
        this.logger = logger;
        this.errorReporter = errorReporter;
        this.loggingService = loggingService;
        this.captureTiming = captureTiming;
        this.integrationCapture = integrationCapture;
        this.createFilteredUser = createFilteredUser;
        const s = this._s;
        s.initGeneration += 1;
        s.s = store;
        s.d = false;
        s.c = (roktConfig && (roktConfig.filteringConsentRuleValues as IConsentRules)) || null;
        s.a = undefined;
        let kit = this.kit;
        if (
            kit &&
            settings &&
            settings.accountId &&
            kit.settings &&
            kit.settings.accountId &&
            kit.settings.accountId !== settings.accountId
        ) {
            this.kit = null;
            this.isShoppableAdsLoaded = false;
            notifyKit(kit, 'onDetach', logger);
            kit = null;
        }
        if (this._isOptedOut()) {
            dropQueuedPlacements(this);
        } else if (kit) {
            revokeIfDisallowed(this, true);
        } else {
            revokeIfDisallowed(this, false, undefined, true);
        }

        if (captureTiming) {
            captureTiming(PerformanceMarkType.JointSdkRoktKitInit);
        }

        this.filters = {
            userAttributeFilters: roktConfig && roktConfig.userAttributeFilters,
            filterUserAttributes: KitFilterHelper.filterUserAttributes,
            filteredUser: filteredUser,
        };

        const olderKitCartAttribute = readOlderKitCartAttribute(
            settings && settings.accountId,
            settings && settings.preselectionConfig
        );
        if (olderKitCartAttribute === undefined) {
            olderKitCartAttributes.delete(this);
        } else {
            olderKitCartAttributes.set(this, olderKitCartAttribute);
        }

        try {
            this.placementAttributesMapping = parseSettingsString(
                settings && settings.placementAttributesMapping
            );
        } catch (error) {
            logger.error('Error parsing placement attributes mapping from config: ' + error);
        }

        // This is the global setting for sandbox mode
        // It is set here and passed in to the createLauncher method in the Rokt Kit
        // This is not to be confused for the `sandbox` flag in the selectPlacements attributes
        // as that is independent of this setting, though they share the same name.
        const sandbox = (options && options.sandbox) || false;

        // Launcher options are set here for the kit to pick up and pass through
        // to the Rokt Launcher.
        const launcherOptions = normalizeRoktLauncherOptions(
            options && options.launcherOptions
        );
        this.launcherOptions = Object.assign({ sandbox }, launcherOptions);

        if (options && options.domain) {
            this.domain = options.domain;
        }
        // initialized indicates that init() has been called and the RoktManager has been initialized.
        // This is different from isReady(), which only returns true once the kit has been attached 
        // (which is asynchronous), and has a launcher.
        this.initialized = true;
    }

    public get isInitialized(): boolean {
        return this.initialized;
    }

    public attachKit(kit: IRoktKit): void {
        this.kit = kit;

        if (this._isOptedOut()) {
            notifyKit(kit, 'setOptOut', this.logger, true);
        } else {
            revokeIfDisallowed(this, false);
        }

        this.watchRouteChanges();
        this.flushCheckoutIntents();

        if (kit.settings && kit.settings.accountId) {
            this.store.setRoktAccountId(kit.settings.accountId);
        }

        if (kit.integrationName && this.store) {
            this.store.setIntegrationName(kit.integrationName);
        }

        this.processMessageQueue();

        try {
            if (this.onReadyCallback) {
                this.onReadyCallback();
            }
        } catch (e) {
            if (this.logger) {
                this.logger.error('RoktManager: Error in onReadyCallback: ' + e);
            }
        }
    }

    // Core already emits a page view per navigation when AutoLogPageView is on, so the kit
    // subscribes to route changes only when it is off. The call on attach happens either
    // way: the auto page view fires once per page load, so a re-init emits none.
    private watchRouteChanges(): void {
        if (!this.kit || !isFunction(this.kit.onRouteChange)) {
            stopRouteWatch(this);
            return;
        }

        if (this.isAutoLogPageViewEnabled()) {
            stopRouteWatch(this);
        } else if (!this.stopRouteChangeWatch) {
            this.stopRouteChangeWatch = subscribeToRouteChange(
                'rokt:' + this.instanceName,
                () => this.notifyRouteChange()
            );
        }

        // A full navigation or a re-init lands on the trigger route without a route change
        // of its own.
        this.notifyRouteChange();
    }

    // Reads `this.kit` at call time, so a kit attached by a later init() takes over.
    private notifyRouteChange(): void {
        notifyKit(this.kit, 'onRouteChange', this.logger);
    }

    public setAutoButtonClicksForwarded(forwarded: boolean): void {
        this.autoButtonClicksForwarded = forwarded;
    }

    public setAutoLinkClicksForwarded(forwarded: boolean): void {
        this.autoLinkClicksForwarded = forwarded;
    }

    // The Rokt kit reads this too: while false, its page views keep
    // dispatchDelayMs, since a checkout link could never release the wait.
    public areAutoLinkClicksForwarded(): boolean {
        return this.autoLinkClicksForwarded;
    }

    // noTargeting (which noDeviceId implies), doNotShareOrSell or Global Privacy
    // Control. Unlike noFunctional, these also stop auto button and link clicks
    // from being logged.
    public hasTargetingOptOut(): boolean {
        const options = this.launcherOptions || {};
        return !!(
            options.noTargeting ||
            options.doNotShareOrSell ||
            this.hasPageTargetingOptOut() ||
            hasGlobalPrivacyControl()
        );
    }

    // Checkout intent is off unless the flag is on, and under opt-out, any Rokt
    // privacy launcher option, Global Privacy Control, or a Rokt connection that
    // does not receive auto button clicks.
    public isCheckoutIntentSuppressed(): boolean {
        const flags = this.store && this.store.SDKConfig && this.store.SDKConfig.flags;
        if (
            !flags ||
            flags[Constants.FeatureFlags.AutoButtonTracking] !== true ||
            !this.store.isEnabled ||
            !this.autoButtonClicksForwarded
        ) {
            return true;
        }
        const pageFlags = effectivePageFlags(this.instanceName);
        return !!(this.launcherOptions && this.launcherOptions.noFunctional) ||
            (!!pageFlags && pageFlags.noFunctional === true) ||
            this.hasTargetingOptOut();
    }

    /**
     * @internal True when the page setter opted out of targeting. Only the
     * setter's flags count, so pages that never call it keep their existing
     * click logging.
     */
    public hasPageTargetingOptOut(): boolean {
        const pageFlags = effectivePageFlags(this.instanceName);
        return !!pageFlags &&
            (pageFlags.noTargeting === true || pageFlags.doNotShareOrSell === true);
    }

    // True when the kit can wait for the shopper's confirm click: signals are not
    // suppressed, link clicks are forwarded or the attached kit handles per-link
    // withholding, and the browser exposes the composed path the detector reads.
    public isCheckoutIntentLive(): boolean {
        const kit = this.kit as
            | (IRoktKit & {
                  supportsLinkIntentWithholding?: boolean;
                  isLinkIntentWithheld?: unknown;
              })
            | null;
        return (
            !this.isCheckoutIntentSuppressed() &&
            (this.autoLinkClicksForwarded ||
                (!!kit &&
                    (kit.supportsLinkIntentWithholding === true ||
                        isFunction(kit.isLinkIntentWithheld)))) &&
            typeof Event !== 'undefined' &&
            isFunction(Event.prototype.composedPath)
        );
    }

    // Reads `this.kit` at call time; before a kit attaches the signal is buffered
    // with the path it was raised on.
    public notifyCheckoutIntent(signal: ICheckoutIntentSignal, pathname?: string): void {
        if (this.isCheckoutIntentSuppressed()) {
            return;
        }

        const kit = this.kit;
        if (!kit) {
            const path = pathname === undefined ? window.location.pathname : pathname;
            // One per kind, with an add-to-cart click kept apart from a
            // click that opens the cart.
            this.pendingCheckoutIntents = this.pendingCheckoutIntents
                .filter(
                    pending =>
                        pending.signal.kind !== signal.kind ||
                        !!pending.signal.adds !== !!signal.adds
                )
                .concat({ signal, pathname: path })
                .slice(-CHECKOUT_INTENT_BUFFER_LIMIT);
            return;
        }

        notifyKit(kit, 'onCheckoutIntent', this.logger, signal);
    }

    // Read at click time, so selectors from a kit that attaches later apply to
    // the next click.
    public getCheckoutIntentSelectors(): ICheckoutIntentSelectors | undefined {
        const kit = this.kit;
        return kit ? kit.checkoutIntentSelectors : undefined;
    }

    public discardCheckoutIntents(): void {
        this.pendingCheckoutIntents = [];
    }

    // Under the same gates as checkout intent. A pick made before a kit
    // attaches is not kept: the shopper is still choosing, and the next pick
    // replaces it.
    public notifyPaymentPick(signal: IPaymentPickSignal): void {
        if (this.isCheckoutIntentSuppressed()) {
            return;
        }

        notifyKit(this.kit, 'onPaymentPick', this.logger, signal);
    }

    // Replays recent buffered signals raised on the current page, oldest first.
    private flushCheckoutIntents(): void {
        const pending = this.pendingCheckoutIntents;
        this.pendingCheckoutIntents = [];

        const now = Date.now();
        const pathname = window.location.pathname;
        const list = pending
            .filter(
                p =>
                    now - p.signal.t < CHECKOUT_INTENT_MAX_AGE_MS &&
                    p.pathname === pathname
            )
            .sort((a, b) => a.signal.t - b.signal.t);
        for (let i = 0; i < list.length; i++) {
            this.notifyCheckoutIntent(list[i].signal);
        }
    }

    // The Rokt kit reads this to tell core's page views, whose title and utm
    // attributes a filter may have removed, from ones logged by hand.
    public isAutoLogPageViewEnabled(): boolean {
        const flags = this.store && this.store.SDKConfig && this.store.SDKConfig.flags;
        return !!(flags && flags[Constants.FeatureFlags.AutoLogPageView] === true);
    }

    /**
     * Renders ads based on the options provided
     * 
     * @param {IRoktSelectPlacementsOptions} options - The options for selecting placements, including attributes and optional identifier
     * @returns {Promise<IRoktSelection>} A promise that resolves to the selection
     * 
     * @example
     * // Correct usage with await
     * await window.mParticle.Rokt.selectPlacements({
     *   attributes: {
     *     email: 'user@example.com',
     *     customAttr: 'value'
     *   }
     * });
     */
    public selectPlacements(options: IRoktSelectPlacementsOptions): Promise<IRoktSelection> {
        try {
            if (this.captureTiming) {
                this.captureTiming(PerformanceMarkType.JointSdkSelectPlacements);
            }

            const ready = this.isReady();
            const s = this._s;
            if (this._isOptedOut() || (!ready && s.d)) {
                return Promise.resolve(createEmptyRoktSelection());
            }

            // A first visit has no MPID until its start-up identify returns, and a selection sent
            // before then carries none, so only a user with no MPID waits for an identity request,
            // bounded by FIRST_MPID_WAIT_TIMEOUT_MS so a stalled identify cannot hang placements.
            const store = this.store;
            const idSvc = this.identityService;
            const identityInFlight = idInFlight(this);
            const w = this._w;
            const curUser = ready ? idSvc.getCurrentUser() : null;
            const curMpid = getMpid(curUser);
            const awaitingFirstMPID =
                ready && identityInFlight && !(w && w.o) && !curMpid;
            if (!ready || awaitingFirstMPID) {
                if (awaitingFirstMPID && !(w && w.t)) {
                    const next: IRoktFirstMPIDWait = (this._w = w || {});
                    next.t = setTimeout(() => {
                        next.t = undefined;
                        next.o = true;
                        this.processMessageQueue();
                    }, FIRST_MPID_WAIT_TIMEOUT_MS);
                }
                return this.deferredCall<IRoktSelection>('selectPlacements', options);
            }

            // Like the iOS and Android SDKs, a user with an MPID does not wait for an identity request,
            // so the selection can go out for the user from before it. The log counts how often that happens.
            if (identityInFlight && this.loggingService) {
                this.loggingService.log({
                    message: 'RoktManager: selectPlacements ran while an identity request was in flight',
                    code: ErrorCodes.SELECT_PLACEMENTS_IDENTITY_IN_FLIGHT,
                });
            }

            const attributes = options.attributes;
            const sandboxValue = (attributes && attributes.sandbox) || null;
            const mapping = this.placementAttributesMapping;
            const mappedAttributes = this.mapPlacementAttributes(attributes, mapping);
            const log = this.logger;
            if (log && log.isVerbose()) {
                const isDev = !!(store && store.SDKConfig && store.SDKConfig.isDevelopmentMode);
                const attributesToLog = obfuscateDevData(attributes, isDev);
                log.verbose('mParticle.Rokt selectPlacements called with attributes:\n' + JSON.stringify(attributesToLog, null, 2));
            }

            this.currentUser = curUser;
            const currentUserIdentities = getUserIds(curUser);

            const currentEmail = currentUserIdentities.email;
            const newEmail = mappedAttributes.email as string;

            let currentHashedEmail: string | undefined;
            let newHashedEmail: string | undefined;
            const shaType = this.mappedEmailShaIdentityType;

            // Hashed email identity is valid if it is set to Other-Other10
            const isValidHashedEmailIdentityType =
                shaType && IdentityType.getIdentityType(shaType) !== false;

            if (isValidHashedEmailIdentityType) {
                currentHashedEmail = currentUserIdentities[shaType];
                newHashedEmail =
                    (mappedAttributes['emailsha256'] as string) ||
                    (mappedAttributes[shaType] as string) ||
                    undefined;
            }

            const emailChanged = idChanged(currentEmail, newEmail);
            const hashedEmailChanged = idChanged(currentHashedEmail, newHashedEmail);

            const reportMismatch = (prefix: string, cur: string, passed: string) => {
                const msg =
                    prefix +
                    ' mismatch detected. Current ' +
                    cur +
                    ' differs from ' +
                    passed +
                    ' passed to selectPlacements call. Proceeding to call identify with ' +
                    passed +
                    ' from selectPlacements call. Please verify your implementation.';
                if (log) {
                    log.warning(msg);
                }
                if (this.errorReporter) {
                    this.errorReporter.report({
                        message: msg,
                        code: ErrorCodes.IDENTITY_MISMATCH,
                        severity: WSDKErrorSeverity.WARNING,
                    });
                }
            };

            let newIdentities: UserIdentities | null = {};
            if (emailChanged) {
                newIdentities.email = newEmail;
                if (newEmail) {
                    reportMismatch('Email', 'email', 'email');
                }
            }

            if (hashedEmailChanged) {
                newIdentities[shaType] = newHashedEmail;
                reportMismatch('emailsha256', 'mParticle hashedEmail', 'hashedEmail');
            }
            
            const userAttributes = this.toUserAttributes(attributes, mapping);

            const noIds = !emailChanged && !hashedEmailChanged;
            const q = this._q;
            if (!curUser && identityInFlight && w && w.o) {
                if (!isEmpty(userAttributes) || !noIds) {
                    pushQ((w.p = w.p || []), [userAttributes, newIdentities]);
                }
            } else {
                const written = noIds && this.setUserAttributes(curUser, userAttributes);
                const qi = this._qi;
                const wkMap =
                    written && (q || qi)
                        ? snapAttrs(null, userAttributes, Object.create(null))
                        : undefined;
                const rE = !emailChanged && newEmail;
                const rH = !hashedEmailChanged && newHashedEmail;
                const bad = (ids?: UserIdentities) =>
                    ids &&
                    ((rE && ids.email && ids.email !== rE) ||
                        (rH && ids[shaType] && ids[shaType] !== rH));
                if (q) {
                    for (let i = q.length - 1; i >= 0; i--) {
                        const qe = q[i];
                        if (bad(qe.i)) {
                            q.splice(i, 1);
                        } else if (wkMap) {
                            Object.assign((qe.w = qe.w || Object.create(null)), wkMap);
                        }
                    }
                    if (!q.length) {
                        clearQ(this);
                    }
                }
                if (wkMap && qi) {
                    Object.assign((this._qw = this._qw || Object.create(null)), wkMap);
                }
                if (!curUser || !identityInFlight) {
                    if (!noIds) {
                        idSet(
                            this,
                            currentUserIdentities,
                            newIdentities,
                            [[userAttributes, newIdentities]],
                            curMpid,
                            q ? q.slice() : []
                        );
                    }
                } else if (!noIds || bad(qi)) {
                    if (newEmail) {
                        newIdentities.email = newEmail;
                    }
                    if (newHashedEmail) {
                        newIdentities[shaType] = newHashedEmail;
                    }
                    if (noIds) {
                        for (const k in qi) {
                            if (hasOwnProp(qi, k) && !newIdentities[k]) {
                                if (!currentUserIdentities[k]) {
                                    newIdentities = null;
                                    break;
                                }
                                newIdentities[k] = currentUserIdentities[k];
                            }
                        }
                    }
                    if (newIdentities) {
                        pushQ((this._q = this._q || []), {
                            a: userAttributes,
                            i: newIdentities,
                            u: curMpid,
                            l: isLoggedIn(curUser),
                            b: Object.assign({}, currentUserIdentities),
                            s: snapAttrs(curUser, userAttributes),
                        });
                    } else if (log) {
                        log.warning(
                            'selectPlacements could not reaffirm identity while an in-flight identify sets a companion identity.'
                        );
                    }
                }
            }

            // The identify above needs every identity, so currentUserIdentities stays unfiltered.
            // Without createFilteredUser the connection's filters cannot be applied, so no identity is added.
            const u2 = this.currentUser;
            const roktUser =
                u2 && this.createFilteredUser
                    ? this.createFilteredUser(u2.getMPID())
                    : null;
            const roktUserIdentities = getUserIds(roktUser);

            const timeOnSite = store && store.getTimeOnSite && store.getTimeOnSite();
            const totalTimeOnSite = store && store.getTotalTimeOnSite && store.getTotalTimeOnSite();

            if (sandboxValue !== null) {
                mappedAttributes.sandbox = sandboxValue;
            }
            if (timeOnSite) {
                mappedAttributes.active_time_on_site_ms = timeOnSite;
            }
            if (totalTimeOnSite) {
                mappedAttributes.total_time_on_site_ms = totalTimeOnSite;
            }

            const addId = (attr: string, idKey: string) => {
                if (roktUserIdentities[idKey]) {
                    mappedAttributes[attr] = roktUserIdentities[idKey];
                } else if (currentUserIdentities[idKey]) {
                    this.logFilteredIdentity(idKey);
                }
            };
            if (!mappedAttributes.email) {
                addId('email', 'email');
            }
            if (
                isValidHashedEmailIdentityType &&
                !mappedAttributes.emailsha256 &&
                !mappedAttributes[shaType]
            ) {
                addId('emailsha256', shaType);
            }

            const ic = this.integrationCapture;
            if (!mappedAttributes[PASSBACK_CONVERSION_TRACKING_ID] && ic) {
                ic.capture();
                const capturedAttrs = ic.getClickIdsAsIntegrationAttributes();
                const roktAttrs = capturedAttrs && capturedAttrs[PARTNER_MODULE_IDS.Rokt];
                const passbackId = roktAttrs && roktAttrs[PASSBACK_CONVERSION_TRACKING_ID];
                if (passbackId) {
                    mappedAttributes[PASSBACK_CONVERSION_TRACKING_ID] = passbackId;
                }
            }

            this.filters.filteredUser = roktUser || this.filters.filteredUser || null;

            const enrichedOptions = Object.assign({}, options, {
                attributes: mappedAttributes,
            });

            if (this._isOptedOut()) {
                return Promise.resolve(createEmptyRoktSelection());
            }
            if (!isEnabledForUserConsent(s.c, idSvc.getCurrentUser())) {
                revokeIfDisallowed(this, true, undefined, true);
                return Promise.resolve(createEmptyRoktSelection());
            }
            s.a = true;

            return Promise.resolve(this.kit.selectPlacements(enrichedOptions));
        } catch (error) {
            return Promise.reject(error instanceof Error ? error : new Error('Unknown error occurred'));
        }
    }

    private logFilteredIdentity(identityType: string): void {
        if (this.logger) {
            this.logger.verbose(
                'mParticle.Rokt selectPlacements did not add the ' +
                    identityType +
                    ' user identity to the attributes because the Rokt connection does not allow it'
            );
        }
    }

    /**
     * Hashes attributes and returns both original and hashed versions
     * with Rokt-compatible key names (like emailsha256, mobilesha256)
     * 
     * 
     * @param {RoktAttributes} attributes - Attributes to hash
     * @returns {Promise<RoktAttributes>} Object with both original and hashed attributes
     * 
     */
    public hashAttributes(attributes: RoktAttributes): Promise<RoktAttributes> {
        const onErr = (error: unknown): RoktAttributes => {
            this.logger.error(
                'Failed to hashAttributes, returning an empty object: ' + getErrorMessage(error)
            );
            return {};
        };
        try {
            let keys: string[];
            if (
                !attributes ||
                typeof attributes !== 'object' ||
                !(keys = Object.keys(attributes)).length
            ) {
                return Promise.resolve({});
            }
            const values = keys.map((key) => {
                const value = attributes[key];
                return Array.isArray(value) ? value.slice() : value;
            });
            return Promise.all(
                values.map((value) =>
                    this.hashSha256(value as RoktAttributeValueType)
                )
            ).then((hashes) => {
                const hashedAttributes: RoktAttributes = {};
                for (let i = 0; i < keys.length; i++) {
                    const key = keys[i];
                    hashedAttributes[key] = values[i];
                    if (hashes[i]) {
                        hashedAttributes[key + 'sha256'] = hashes[i];
                    }
                }
                return hashedAttributes;
            }, onErr);
        } catch (error) {
            return Promise.resolve(onErr(error));
        }
    }

    public setExtensionData<T>(extensionData: IRoktPartnerExtensionData<T>): void {
        if (!this.isReady()) {
            this.deferredCall<void>('setExtensionData', extensionData);
            return;
        }

        try {
            this.kit.setExtensionData<T>(extensionData);
        } catch (error) {
            throw new Error(
                'Error setting extension data: ' + getErrorMessage(error)
            );
        }
    }

    public use<T>(name: string): Promise<T> {
        if (!this.isReady()) {
            return this.deferredCall<T>('use', name);
        }

        try {
            return this.kit.use<T>(name);
        } catch (error) {
            return Promise.reject(error instanceof Error ? error : new Error('Error using extension: ' + name));
        }
    }

    /**
     * Tears down the current Rokt launcher and removes the placements it rendered.
     *
     * Intended for hosts that cannot simply destroy the container element —
     * SPA route changes and confirmation pages, for example.
     *
     * Unlike the other proxied methods, a call made before the kit is ready is
     * *not* queued. Replaying a teardown against a launcher created later would
     * silently tear down placements the caller never asked to remove; with no
     * launcher there is nothing to terminate, so this resolves as a no-op.
     *
     * @example
     * await window.mParticle.Rokt.terminate();
     *
     * @returns {Promise<void>} Resolves once the launcher has torn down. Never rejects.
     */
    public terminate(): Promise<void> {
        dropQueuedPlacements(this, true);

        const log = this.logger;
        if (this.kit && !isFunction(this.kit.terminate)) {
            if (log) {
                log.error('mParticle.Rokt.terminate is not supported by the attached Rokt Kit version.');
            }
        } else if (!this.isReady()) {
            if (log) {
                log.verbose('mParticle.Rokt.terminate called before the Rokt kit was ready. Nothing to terminate.');
            }
        } else {
            const onErr = (error: unknown) => {
                if (log) {
                    log.error('Failed to terminate the Rokt launcher: ' + getErrorMessage(error));
                }
            };
            try {
                return Promise.resolve(this.kit.terminate()).then(noop, onErr);
            } catch (error) {
                onErr(error);
            }
        }
        return Promise.resolve();
    }

    public onShoppableAdsReady(callback: () => void): void {
        if (!this.kit || !this.isShoppableAdsLoaded) {
            this.deferredCall<void>('onShoppableAdsReady', callback);
            return;
        }

        try {
            this.kit.onShoppableAdsReady(callback);
        } catch (error) {
            this.logger.error(
                'Failed to register onShoppableAdsReady callback: ' + getErrorMessage(error)
            );
        }
    }

    public flushOnShoppableAdsReadyMessageQueue(kit: IRoktKit): void {
        this.kit = kit;
        const q = this.messageQueue;

        q.forEach((message, key) => {
            if (message.methodName === ON_SHOPPABLE_ADS_READY_METHOD) {
                try {
                    kit.onShoppableAdsReady(message.payload as () => void);
                } catch (e) {
                    if (this.logger) {
                        this.logger.error('RoktManager: Error flushing onShoppableAdsReady: ' + e);
                    }
                }
                q.delete(key);
            }
        });

        this.isShoppableAdsLoaded = true;
    }
    
    /**
     * Hashes an attribute using SHA-256
     * 
     * @param {string | number | boolean | undefined | null} attribute - The value to hash
     * @returns {Promise<string | undefined | null>} SHA-256 hashed value or undefined/null
     * 
     */
    public hashSha256(attribute: RoktAttributeValueType): Promise<string | undefined | null> {
        if (attribute == null) {
            try {
                this.logger.warning('hashSha256 received null/undefined as input');
                return Promise.resolve(attribute as null | undefined);
            } catch (error) {
                return Promise.reject(error);
            }
        }
        const onErr = (error: unknown): undefined => {
            this.logger.error(
                'Failed to hashSha256, returning undefined: ' + getErrorMessage(error)
            );
            return undefined;
        };
        try {
            return Promise.resolve(
                this.sha256Hex(String(attribute).trim().toLocaleLowerCase())
            ).catch(onErr);
        } catch (error) {
            return Promise.resolve(onErr(error));
        }
    }

    public getLocalSessionAttributes(): LocalSessionAttributes {
        return this.store.getLocalSessionAttributes();
    }

    public setLocalSessionAttribute(key: string, value: AttributeValue): void {
        this.store.setLocalSessionAttribute(key, value);
    }

    public isReady(): boolean {
        // The Rokt Manager is ready when a kit is attached and has a launcher
        return !!(this.kit && this.kit.launcher);
    }

    // The attributes to save to the user's profile, under their mapped names. Where several passed
    // keys map to one name, the last non-ignored key wins, as on the call (protected blanks are
    // ignored first). A name is kept off when its winning passed name or the mapped name is one
    // never saved, unless the kit reads the mapped name from the profile itself (a pre-selection
    // cart gate), which it never sends on. That exception covers a never-saved passed name only
    // when it is the mapped name, in any letter case, or the cart's own name, so a payment or
    // order field stays off even when a mapping renames it to the cart gate.
    private toUserAttributes(
        attributes: RoktAttributes,
        placementAttributesMapping: Dictionary<string>[]
    ): Dictionary<RoktAttributeValueType> {
        const mappingLookup = buildMappingLookup(placementAttributesMapping);

        const passedEntryByMappedKey: Dictionary<{
            key: string;
            value: RoktAttributeValue;
        }> = Object.create(null);
        for (const key in attributes) {
            if (hasOwnProp(attributes, key)) {
                const value = attributes[key];
                const mappedKey = mappingLookup[key] || key;
                if (
                    value === '' &&
                    (isProtectedEmptyAttributeKey(mappedKey) ||
                        isProtectedEmptyAttributeKey(key))
                ) {
                    continue;
                }
                passedEntryByMappedKey[mappedKey] = { key, value };
            }
        }

        const kit = this.kit as IRoktKitProfileKeys | null;
        const olderKitCartAttribute = olderKitCartAttributes.get(this);
        const log = this.logger;
        const isReadByKit = (name: string): boolean => {
            try {
                return kit
                    ? isFunction(kit.isProfileKeptAttribute)
                        ? (kit.isProfileKeptAttribute(name) as unknown) === true
                        : name.toLowerCase() === olderKitCartAttribute
                    : false;
            } catch (error) {
                if (log) {
                    log.warning('RoktManager: isProfileKeptAttribute failed: ' + getErrorMessage(error));
                }
                return false;
            }
        };

        const filteredAttributes = {};
        for (const mappedKey in passedEntryByMappedKey) {
            const { key, value } = passedEntryByMappedKey[mappedKey];
            const ml = mappedKey.toLowerCase();
            const kl = key.toLowerCase();
            if (
                ((ml !== 'sandbox' && !isRoktPerCallAttribute(mappedKey)) || isReadByKit(mappedKey)) &&
                (kl === ml ||
                    (kl !== 'sandbox' && !isRoktPerCallAttribute(key)) ||
                    (normalizeRoktAttributeKey(key) === CART_SOURCE_KEY && isReadByKit(mappedKey)))
            ) {
                filteredAttributes[mappedKey] = Array.isArray(value) ? JSON.stringify(value) : value;
            }
        }

        return filteredAttributes;
    }

    private setUserAttributes(
        user: AttributeTargetUser | null | undefined,
        userAttributes: Dictionary<RoktAttributeValueType>,
        identitiesUserMustNotContradict?: UserIdentities
    ): boolean {
        const log = this.logger;
        let reason: string | undefined;
        if (!user) {
            reason = 'there is no user to set them on.';
        } else {
            try {
                if (
                    identitiesUserMustNotContradict &&
                    this.hasContradictingIdentity(user, identitiesUserMustNotContradict)
                ) {
                    reason = 'identify did not resolve to a user with the passed email or hashed email.';
                } else {
                    user.setUserAttributes(userAttributes);
                    return true;
                }
            } catch (error) {
                if (log) {
                    log.error('Error setting user attributes: ' + error);
                }
                return false;
            }
        }
        warnAttrSkip(log, reason);
        return false;
    }

    private hasContradictingIdentity(user: AttributeTargetUser, identities: UserIdentities): boolean {
        const cur = getUserIds(user);
        for (const k in identities) {
            if (hasOwnProp(identities, k) && cur[k] && cur[k] !== identities[k]) {
                return true;
            }
        }
        return false;
    }

    private mapPlacementAttributes(attributes: RoktAttributes, placementAttributesMapping: Dictionary<string>[]): RoktAttributes {
        const mappingLookup = buildMappingLookup(placementAttributesMapping);

        const mappedAttributes: RoktAttributes = {};
        for (const key in attributes) {
            if (hasOwnProp(attributes, key)) {
                const value = attributes[key];
                const newKey = mappingLookup[key] || key;
                if (
                    value === '' &&
                    (isProtectedEmptyAttributeKey(newKey) ||
                        isProtectedEmptyAttributeKey(key))
                ) {
                    continue;
                }
                mappedAttributes[newKey] = value;
            }
        }
        return mappedAttributes;
    }

    public onIdentityComplete(): void {
        this._onIdentityComplete();
    }

    /** @internal */
    public _onIdentityComplete(deferQueue?: boolean, isLogout?: boolean): void {
        if (!deferQueue) {
            revokeIfDisallowed(this, true, undefined, true);
        }
        drainWait(this, true, isLogout);
        drainQ(this, 1, isLogout);
        notifyKit(this.kit, 'onIdentityComplete', this.logger, isLogout);
        if (this.isReady()) {
            this.currentUser = this.identityService.getCurrentUser();
            if (!deferQueue) {
                this.processMessageQueue();
            }
        }
    }

    public processMessageQueue(): void {
        revokeIfDisallowed(this, true, undefined, true);
        if (!idInFlight(this)) {
            drainWait(this);
            drainQ(this, 2);
        }

        const mq = this.messageQueue;
        if (!this.isReady() || mq.size === 0) {
            return;
        }

        const log = this.logger;
        if (log) {
            log.verbose('RoktManager: Processing ' + mq.size + ' queued messages');
        }

        const messagesToProcess = Array.from(mq.values());

        // Clear the queue immediately to prevent re-processing
        mq.clear();

        const store = this.store;
        messagesToProcess.forEach((message) => {
            const method = message.methodName;
            if (!(method in this) || !isFunction(this[method])) {
                if (log) {
                    log.error('RoktManager: Method ' + method + ' not found');
                }
                return;
            }

            if (log && log.isVerbose()) {
                const isDev = !!(store && store.SDKConfig && store.SDKConfig.isDevelopmentMode);
                const payloadToLog = obfuscateDevData(message.payload, isDev);
                log.verbose(
                    'RoktManager: Processing queued message: ' +
                        method +
                        ' with payload: ' +
                        JSON.stringify(payloadToLog)
                );
            }

            // Capture resolve/reject functions before async processing
            const resolve = message.resolve as ((value: any) => void) | undefined;
            const reject = message.reject;

            const handleError = (error: unknown) => {
                if (log) {
                    log.error(
                        "RoktManager: Error processing message '" +
                            method +
                            "': " +
                            getErrorMessage(error)
                    );
                }
                if (reject) {
                    reject(error);
                }
            };

            try {
                const result = (this[method] as Function)(message.payload);
                // Handle both sync and async methods
                Promise.resolve(result).then(resolve).catch(handleError);
            } catch (error) {
                handleError(error);
            }
        });
    }

    private queueMessage(message: IRoktMessage): void {
        this.messageQueue.set(message.messageId, message);
    }

    private deferredCall<T>(methodName: string, payload: any): Promise<T> {
        return new Promise<T>((resolve, reject) => {
            const messageId = methodName + '_' + generateUniqueId();
            
            this.queueMessage({
                messageId,
                methodName,
                payload,
                resolve,
                reject,
            });
        });
    }

    /**
     * Hashes a string input using SHA-256 and returns the hex digest
     * Uses the Web Crypto API for secure hashing
     * 
     * @param {string} input - The string to hash
     * @returns {Promise<string>} The SHA-256 hash as a hexadecimal string
     */
    private sha256Hex(input: string): Promise<string> {
        return Promise.resolve()
            .then(() => crypto.subtle.digest('SHA-256', new TextEncoder().encode(input)))
            .then(digest => this.arrayBufferToHex(digest));
    }

    /**
     * Converts an ArrayBuffer to a hexadecimal string representation
     * Each byte is converted to a 2-character hex string with leading zeros
     * 
     * @param {ArrayBuffer} buffer - The buffer to convert
     * @returns {string} The hexadecimal string representation
     */
    private arrayBufferToHex(buffer: ArrayBuffer): string {
        const bytes = new Uint8Array(buffer);
        let hexString = '';
        for (let i = 0; i < bytes.length; i++) {
            hexString += bytes[i].toString(16).padStart(2, '0');
        }
        return hexString;
    }

    /**
     * Checks if an identity value has changed by comparing current and new values
     * 
     * @param {string | undefined} currentValue - The current identity value
     * @param {string | undefined} newValue - The new identity value to compare against
     * @returns {boolean} True if the identity has changed (new value exists and differs from current), false otherwise
     */
    private hasIdentityChanged(currentValue: string | undefined, newValue: string | undefined): boolean {
        return idChanged(currentValue, newValue);
    }
}
