import { ICookieConsentFlags } from './cookieConsentManager';
import Constants, { NO_TARGETING_ATTRIBUTE } from './constants';
import { UserAttributes } from './identity-user-interfaces';
import { isNoFunctionalWithoutId } from './identity-utils';
import { IMParticleWebSDKInstance } from './mp-instance';
import { storedGlobalSettings } from './roktSessionIdStorage';
import { Dictionary, hasOwnProp, isObject } from './utils';
import { DisabledVault, LocalStorageVault, SessionStorageVault } from './vault';

interface INoTargetingSnapshot {
    m: string;
    h: boolean;
    v?: UserAttributes[string];
}

// Internal per-Store privacy state:
// p=pendingIdentify, d=forwardersInitDepth, s=pendingNoTargetingSync,
// v=revoked, m=purgedAtMpid, r=reducedStorageUsers, w=restoring.
interface IStorePrivacyState {
    p?: boolean;
    d?: number;
    s?: INoTargetingSnapshot;
    v?: boolean;
    m?: string;
    r?: Dictionary<boolean>;
    w?: boolean;
}

const storeStates = new WeakMap<object, IStorePrivacyState>();

function stateOf(
    store: object | null | undefined,
    create?: boolean
): IStorePrivacyState | undefined {
    if (!store) {
        return undefined;
    }
    let state = storeStates.get(store);
    if (!state && create) {
        state = {};
        storeStates.set(store, state);
    }
    return state;
}

export function trackForwardersInit(
    mpInstance: IMParticleWebSDKInstance,
    store: object | null | undefined,
    delta: number
): void {
    const state = stateOf(store, delta > 0);
    if (!state) {
        return;
    }
    state.d = (state.d || 0) + delta;
    if (state.d <= 0) {
        state.d = 0;
        const pending = state.s;
        if (pending) {
            delete state.s;
            if (mpInstance._Store === store) {
                attempt(() =>
                    syncNoTargetingAttribute(mpInstance, false, pending)
                );
            }
        }
    }
}

/**
 * Reduces a consent state object to its retained privacy decisions only,
 * leaving out optional document, location and hardware id fields.
 */
export function minimizeConsent(consentState: Dictionary): Dictionary {
    const minimized: Dictionary = {};
    for (const regulation in consentState) {
        if (!isObject(consentState[regulation])) {
            continue;
        }
        minimized[regulation] = {};
        for (const purpose in consentState[regulation]) {
            const consent = consentState[regulation][purpose] || {};
            minimized[regulation][purpose] = { c: consent.c, ts: consent.ts };
        }
    }
    return minimized;
}

/** True while the stored record holds only the retained privacy choices. */
export function isStoredRecordPurged(
    mpInstance: IMParticleWebSDKInstance
): boolean {
    const state = stateOf(mpInstance._Store);
    return !!(state && state.m !== undefined);
}

/**
 * True while a page or derived flag, not initialization alone, keeps
 * functional storage switched off for the current Store.
 */
export function isFunctionalStorageRevoked(
    mpInstance: IMParticleWebSDKInstance
): boolean {
    const state = stateOf(mpInstance._Store);
    return !!(state && state.v);
}

// Each step is best effort: browser storage can be denied, and one failure
// must not leave the remaining consumers writing.
function attempt(step: () => void): void {
    try {
        step();
    } catch (e) {
        // Storage access is best effort.
    }
}

/**
 * Applies a change of the combined privacy flags (initialization OR page OR
 * derived) made after initialization. Flags known before the workspace
 * configuration loads are read by each storage consumer when it is created,
 * exactly like initialization flags, so only later changes switch storage here.
 *
 * @param previous combined flag values before the change
 */
export function applyPrivacyFlagChange(
    mpInstance: IMParticleWebSDKInstance,
    previous: ICookieConsentFlags
): void {
    const manager = mpInstance._CookieConsentManager;
    const store = mpInstance._Store;
    if (!manager || !store) {
        return;
    }

    const state = stateOf(store, true);
    const noFunctional = manager.getNoFunctional();
    if (noFunctional !== previous.noFunctional) {
        if (noFunctional && store.configurationLoaded) {
            attempt(() => store.syncPersistenceData());
        }
        state.v = noFunctional;
        if (store.configurationLoaded) {
            if (noFunctional) {
                disableFunctionalStorage(mpInstance);
            } else {
                enableFunctionalStorage(mpInstance);
            }
        } else if (noFunctional) {
            suppressConsumers(mpInstance);
        } else {
            switchUploader(mpInstance, true);
        }
    }

    // noRoktFunctional alone changes only where the Rokt session ID is stored.
    if (
        !noFunctional &&
        !previous.noFunctional &&
        manager.getNoRoktFunctional() !== previous.noRoktFunctional &&
        store.configurationLoaded
    ) {
        attempt(() => mpInstance._Persistence.update());
        attempt(() =>
            mpInstance._APIClient.uploader?.rewriteStoredRoktSessionIds()
        );
    }

    if (manager.getNoTargeting() !== previous.noTargeting) {
        if (state.d > 0) {
            attempt(() => deferNoTargetingSync(mpInstance, state));
        } else {
            attempt(() => syncNoTargetingAttribute(mpInstance));
        }
    }

    if (previous.noFunctional && !noFunctional) {
        attempt(() => resumeSuppressedIdentify(mpInstance));
    }
}

function readStoredObjects<T>(vault: { retrieve(): T[] | null }): T[] {
    const items = vault.retrieve();
    return Array.isArray(items) ? items.filter(isObject) : [];
}

export function readStoredQueues<E, B>(storageName: string): [E[], B[]] {
    return [
        readStoredObjects(new SessionStorageVault<E[]>(`${storageName}-events`)),
        readStoredObjects(new LocalStorageVault<B[]>(`${storageName}-batches`)),
    ];
}

/**
 * Called once the configuration has loaded and storage has been read into
 * memory. A page or derived restriction set while it loaded only stopped the
 * consumers; remove what earlier pages stored, as a later restriction would.
 */
export function applyRestrictionAfterConfiguration(
    mpInstance: IMParticleWebSDKInstance
): void {
    const manager = mpInstance._CookieConsentManager;
    if (
        manager &&
        manager.getNoFunctional() &&
        isFunctionalStorageRevoked(mpInstance) &&
        !isStoredRecordPurged(mpInstance)
    ) {
        const api = mpInstance._APIClient;
        if (
            api &&
            !api.uploader &&
            mpInstance._Helpers &&
            mpInstance._Helpers.canLog()
        ) {
            attempt(() => {
                const q = readStoredQueues(mpInstance._Store.storageName);
                if (q[0].length || q[1].length) {
                    api.queueEventForBatchUpload(null as any);
                }
            });
        }
        disableFunctionalStorage(mpInstance);
    }
}

function disableFunctionalStorage(mpInstance: IMParticleWebSDKInstance): void {
    const { _Store: store, _Persistence: persistence } = mpInstance;
    const { storageName } = store;

    // Main persistence: writes already stop through the live flag. Remove what
    // was stored before the change, keeping only the privacy choices: a
    // logging opt-out and the current user's consent state, so a restriction
    // derived from consent is derived again on the next page load.
    stateOf(store, true).m = store.mpid ? String(store.mpid) : '';
    attempt(() => new LocalStorageVault(storageName).purge());
    attempt(() => persistence.expireCookies(storageName));
    attempt(() => persistence.storePrivacyChoices());

    suppressConsumers(mpInstance);
    // The uploader has taken what it needs into memory; remove any queue a
    // page stored, including one this uploader never reads.
    attempt(() => new SessionStorageVault(`${storageName}-events`).purge());
    attempt(() => new LocalStorageVault(`${storageName}-batches`).purge());
}

// Stops the identity cache, uploader and time-on-site timer from writing, and
// removes what each stored under its own key.
function suppressConsumers(mpInstance: IMParticleWebSDKInstance): void {
    const identity = mpInstance._Identity;
    const cache = identity.idCache;
    // Install the disabled cache before touching storage, so a storage
    // failure cannot leave the writable cache in place.
    identity.idCache = new DisabledVault(
        `${mpInstance._Store.storageName}-id-cache`,
        false
    );
    if (cache) {
        attempt(() => cache.purge());
    }
    switchUploader(mpInstance, false);
    if (mpInstance._timeOnSiteTimer) {
        attempt(() => mpInstance._timeOnSiteTimer.clearStoredTime());
    }
}

function switchUploader(
    mpInstance: IMParticleWebSDKInstance,
    allowed: boolean
): void {
    const uploader = mpInstance._APIClient && mpInstance._APIClient.uploader;
    if (uploader) {
        attempt(() => uploader.setFunctionalStorageAllowed(allowed));
    }
}

function enableFunctionalStorage(mpInstance: IMParticleWebSDKInstance): void {
    const { _Store: store, _Persistence: persistence } = mpInstance;
    const { storageName } = store;

    // The stored record was removed, and later writes only refresh the global
    // and current user fields. Write the in-memory users back once, then
    // refresh the global fields, including the logging choice.
    attempt(() => restoreStoredRecord(mpInstance));
    attempt(() => persistence.update());

    // Time-on-site writes resume through the live flag. The identity cache
    // and the uploader are switched back here.
    attempt(() => {
        mpInstance._Identity.idCache = new LocalStorageVault(
            `${storageName}-id-cache`
        );
    });
    switchUploader(mpInstance, true);
}

function reduceEarlierUsers(
    persistence: Dictionary,
    currentMpid: string,
    only?: Dictionary<boolean>,
    collected?: Dictionary<boolean>
): Dictionary {
    const out: Dictionary = {};
    for (const key in persistence) {
        if (!hasOwnProp(persistence, key)) {
            continue;
        }
        if (
            !hasOwnProp(Constants.SDKv2NonMPIDCookieKeys, key) &&
            (!currentMpid || key !== currentMpid) &&
            (!only || only[key])
        ) {
            if (collected) {
                collected[key] = true;
            }
            const con = persistence[key] && persistence[key].con;
            if (isObject(con) && Object.keys(con).length) {
                out[key] = { con: minimizeConsent(con) };
            }
        } else {
            out[key] = persistence[key];
        }
    }
    return out;
}

export function syncReducedUsers(
    mpInstance: IMParticleWebSDKInstance,
    persistence: Dictionary | null,
    forStorage?: boolean
): Dictionary | null {
    const store = mpInstance._Store;
    const state = stateOf(store);
    const reduced = state && state.r;
    if (!persistence || !reduced) {
        return persistence;
    }
    if (forStorage) {
        const mpid = store.mpid ? String(store.mpid) : '';
        if (mpid && reduced[mpid]) {
            delete reduced[mpid];
            if (!Object.keys(reduced).length) {
                delete state.r;
                return persistence;
            }
        }
        return reduceEarlierUsers(persistence, mpid, reduced);
    }
    const memory = store.persistenceData as Dictionary;
    if (memory) {
        for (const mpid in reduced) {
            if (hasOwnProp(memory, mpid)) {
                persistence[mpid] = memory[mpid];
            }
        }
    }
    return persistence;
}

/**
 * Writes the in-memory record back over the retained privacy choices. Memory
 * stays the full copy until storage holds that record, so a failed write
 * cannot load the privacy choices over it; a later write retries.
 */
export function restoreStoredRecord(
    mpInstance: IMParticleWebSDKInstance
): void {
    const store = mpInstance._Store;
    const state = stateOf(store, true);
    if (!state || state.w) {
        return;
    }
    state.w = true;
    try {
        const currentMpid = store.mpid ? String(store.mpid) : '';
        const switchedUser =
            state.m !== undefined && state.m !== currentMpid;
        const memory = (store.persistenceData || {}) as Dictionary;
        const reducedNow: Dictionary<boolean> = {};
        const recordToStore = switchedUser
            ? reduceEarlierUsers(memory, currentMpid, undefined, reducedNow)
            : memory;

        attempt(() =>
            mpInstance._Persistence.savePersistence(recordToStore as any)
        );
        if (isFullRecordStored(mpInstance)) {
            if (switchedUser) {
                for (const k in reducedNow) {
                    (state.r || (state.r = {}))[k] = true;
                }
                store.nonCurrentUserMPIDs = {};
            }
            delete state.m;
        }
    } finally {
        state.w = false;
    }
}

// True when storage holds every field memory has for the current user and
// the global fields, which the retained privacy choices never do.
function isFullRecordStored(mpInstance: IMParticleWebSDKInstance): boolean {
    const persistence = mpInstance._Persistence;
    const memory = mpInstance._Store.persistenceData || ({} as Dictionary);
    let stored = null;
    attempt(() => {
        stored = persistence.useLocalStorage()
            ? persistence.getLocalStorage()
            : persistence.getCookie();
    });
    if (!stored) {
        return false;
    }
    const mpid = mpInstance._Store.mpid;
    // savePersistence leaves what noRoktFunctional keeps in memory out of gs.
    const expectedGlobal = memory.gs && storedGlobalSettings(mpInstance, memory.gs);
    return (
        holdsFields(stored.gs, expectedGlobal) &&
        (!mpid || holdsFields(stored[mpid], memory[mpid]))
    );
}

// Storage omits empty fields (no attributes left, consent cleared), so only
// fields that hold a value must be present in the stored record.
function holdsFields(stored: Dictionary, expected: Dictionary): boolean {
    return Object.keys(expected || {}).every(
        field =>
            isEmptyField(expected[field]) ||
            (!!stored && hasOwnProp(stored, field))
    );
}

function isEmptyField(value: unknown): boolean {
    return (
        value === undefined ||
        value === null ||
        (typeof value === 'object' && Object.keys(value).length === 0)
    );
}

function deferNoTargetingSync(
    mpInstance: IMParticleWebSDKInstance,
    state: IStorePrivacyState
): void {
    if (!state.s) {
        state.s = { m: '', h: false };
    }
    const user = mpInstance.Identity.getCurrentUser();
    const mpid = user ? user.getMPID() : '';
    if (mpid && state.s.m !== mpid) {
        const attributes = mpInstance._Store.getUserAttributes(mpid);
        state.s = {
            m: mpid,
            h: hasOwnProp(attributes, NO_TARGETING_ATTRIBUTE),
            v: attributes[NO_TARGETING_ATTRIBUTE],
        };
    }
    syncNoTargetingAttribute(mpInstance, true);
}

function writeNoTargetingInStore(
    mpInstance: IMParticleWebSDKInstance,
    mpid: string,
    present: boolean,
    value?: UserAttributes[string]
): void {
    const attributes = mpInstance._Store.getUserAttributes(mpid);
    const has = hasOwnProp(attributes, NO_TARGETING_ATTRIBUTE);
    if (present ? has && attributes[NO_TARGETING_ATTRIBUTE] === value : !has) {
        return;
    }
    const next = { ...attributes };
    if (present) {
        next[NO_TARGETING_ATTRIBUTE] = value;
    } else {
        delete next[NO_TARGETING_ATTRIBUTE];
    }
    mpInstance._Store.setUserAttributes(mpid, next);
}

function syncNoTargetingAttribute(
    mpInstance: IMParticleWebSDKInstance,
    inStoreOnly?: boolean,
    prior?: INoTargetingSnapshot
): void {
    const manager = mpInstance._CookieConsentManager;
    const user = mpInstance.Identity.getCurrentUser();
    if (!manager || !user) {
        return;
    }
    const mpid = user.getMPID();
    if (inStoreOnly) {
        writeNoTargetingInStore(
            mpInstance,
            mpid,
            manager.getNoTargeting(),
            true
        );
        return;
    }
    if (prior && prior.m && prior.m === mpid) {
        writeNoTargetingInStore(mpInstance, mpid, prior.h, prior.v);
    }
    try {
        manager.syncNoTargetingAttribute(user);
    } finally {
        const noTargeting = manager.getNoTargeting();
        if (!noTargeting || prior) {
            writeNoTargetingInStore(mpInstance, mpid, noTargeting, true);
        }
    }
}

/**
 * Runs the initial identify that was skipped because noFunctional applied
 * without an explicit identifier, once that restriction has been lifted.
 * If another identity request is in flight, waits for it to finish.
 */
export function resumeSuppressedIdentify(
    mpInstance: IMParticleWebSDKInstance
): void {
    const store = mpInstance._Store;
    if (!store) {
        return;
    }
    const state = stateOf(store);
    if (state) {
        state.p = false;
    }

    if (
        !store.configurationLoaded ||
        store.webviewBridgeEnabled ||
        store.identifyCalled ||
        store.mpid ||
        !mpInstance._Helpers.canLog() ||
        isNoFunctionalWithoutId(mpInstance)
    ) {
        return;
    }

    if (store.identityCallInFlight) {
        stateOf(store, true).p = true;
        return;
    }

    const { SDKConfig } = store;
    mpInstance.Identity.identify(
        SDKConfig.identifyRequest,
        SDKConfig.identityCallback
    );
    store.identifyCalled = true;
    SDKConfig.identityCallback = null;
}

/** Called after each identity request finishes, successfully or not. */
export function onIdentityRequestSettled(
    mpInstance: IMParticleWebSDKInstance
): void {
    const state = stateOf(mpInstance._Store);
    if (state && state.p) {
        resumeSuppressedIdentify(mpInstance);
    }
}
