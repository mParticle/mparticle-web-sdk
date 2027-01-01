import filteredMparticleUser, {
    isIdentityAllowed,
} from './filteredMparticleUser';
import { isEmpty, extend, hasOwnProp, Dictionary, isObject } from './utils';
import KitFilterHelper from './kitFilterHelper';
import Constants from './constants';
import APIClient, { IForwardingStatsData } from './apiClient';
import {
    isEventForwarded,
    filterEventAttributes,
    filterUserIdentities,
} from './forwarder-utils';
import { IMParticleWebSDKInstance } from './mp-instance';
import KitBlocker from './kitBlocking';
import {
    ConfiguredKit,
    IForwarders,
    RegisteredKit,
    forwardingStatsCallback,
} from './forwarders.interfaces';
import { SDKEvent, SDKInitConfig } from './sdkRuntimeModels';
import {
    IKitConfigs,
    IFilteringUserAttributeValue,
} from './configAPIClient';
import { UserIdentities } from '@mparticle/web-sdk';
import { IMParticleUser } from './identity-user-interfaces';
import { IPixelConfiguration } from './cookieSyncManager';
import { trackForwardersInit } from './privacyTransitions';

const { Modify, Identify, Login, Logout } = Constants.IdentityMethods;

// Maps an identity method to the kit callback that reports its completion.
const identityCompleteKitMethods: Dictionary<
    | 'onIdentifyComplete'
    | 'onLoginComplete'
    | 'onLogoutComplete'
    | 'onModifyComplete'
> = {
    [Identify]: 'onIdentifyComplete',
    [Login]: 'onLoginComplete',
    [Logout]: 'onLogoutComplete',
    [Modify]: 'onModifyComplete',
};

function removeBlockedUserIdentities(
    userIdentities: UserIdentities,
    kitBlocker: KitBlocker | undefined
): UserIdentities {
    const identitiesByName = userIdentities as Dictionary<string>;
    const allowedUserIdentities: Dictionary<string> = {};

    for (const identityName in identitiesByName) {
        if (
            !identitiesByName.hasOwnProperty(identityName) ||
            !isIdentityAllowed(kitBlocker, identityName)
        ) {
            continue;
        }

        allowedUserIdentities[identityName] = identitiesByName[identityName];
    }

    return allowedUserIdentities as UserIdentities;
}

function userAttributesMatchFilter(
    userAttributes: Dictionary,
    filterObject: Partial<IFilteringUserAttributeValue>
): boolean {
    for (const attrName in userAttributes) {
        if (!hasOwnProp(userAttributes, attrName)) {
            continue;
        }

        const attrHash = KitFilterHelper.hashAttributeConditionalForwarding(
            attrName
        );
        const valueHash = KitFilterHelper.hashAttributeConditionalForwarding(
            userAttributes[attrName]
        );

        if (
            attrHash === filterObject.userAttributeName &&
            valueHash === filterObject.userAttributeValue
        ) {
            return true;
        }
    }

    return false;
}

const FORWARDERS_INIT_GENERATION_KEY = '__mpForwardersInitGeneration__';
const MAX_SAFE_GENERATION = 9007199254740991;
const NOT_INITIALIZED_PATTERN = /^(?:(?:can't|cannot)\b.*,\s*not(?:\s+yet)?\s+initialized\.?|kit\s+not(?:\s+yet)?\s+initialized(?:\s*[:.].*)?|not(?:\s+yet)?\s+initialized\.?)$/i;
let fallbackForwardersInitGeneration = 0;

function isValidGeneration(value: unknown): value is number {
    return (
        typeof value === 'number' &&
        isFinite(value) &&
        Math.floor(value) === value &&
        value > 0 &&
        value < MAX_SAFE_GENERATION - 1
    );
}

function nextForwardersInitGeneration(): number {
    if (fallbackForwardersInitGeneration >= MAX_SAFE_GENERATION - 1) {
        fallbackForwardersInitGeneration = 0;
    }
    const seed = Math.max(Date.now(), fallbackForwardersInitGeneration + 1);
    if (typeof window !== 'undefined') {
        const win = window as any;
        try {
            const raw = win[FORWARDERS_INIT_GENERATION_KEY];
            const current = isValidGeneration(raw) ? raw : 0;
            const next = Math.max(current + 1, seed);
            fallbackForwardersInitGeneration = next;
            win[FORWARDERS_INIT_GENERATION_KEY] = next;
            return next;
        } catch {
            // Ignore unreadable or read-only window properties in constrained environments.
        }
    }
    fallbackForwardersInitGeneration = seed;
    return seed;
}

let mRt: {
    env: unknown;
    ctors: Function[];
    gen: number;
    st: number;
} | null = null;
const mKits = new WeakMap<ConfiguredKit, number>();

function managedHook(fwd: ConfiguredKit): Function | null {
    const h = mKits.get(fwd) === 1 && (fwd as any)._onManagedRuntime;
    return typeof h === 'function' ? h : null;
}

export function bindManagedRuntime(e: unknown): boolean {
    if (mRt) return false;
    const ok = isObject(e) && Object.isFrozen(e);
    mRt = { env: ok ? e : null, ctors: [], gen: 0, st: 0 };
    return ok;
}

export function recordManagedForwarder(f: unknown): void {
    if (!mRt || mRt.st || !isObject(f)) return;
    const c = (f as RegisteredKit).constructor;
    if (typeof c === 'function' && mRt.ctors.indexOf(c) < 0) {
        mRt.ctors.push(c);
    }
}

export function consumeManagedRuntime(n: string): void {
    if (n === Constants.DefaultInstance && mRt) {
        mRt.st = 1;
        mRt.gen = 0;
    }
}

export function invalidateManagedRuntime(n: string): void {
    const nextGeneration = nextForwardersInitGeneration();
    if (n === Constants.DefaultInstance && mRt) {
        mRt.st = 2;
        mRt.gen = nextGeneration;
    }
}

export function resetManagedRuntimeForTests(): void {
    nextForwardersInitGeneration();
    mRt = null;
}

function logKitError(
    mpInstance: IMParticleWebSDKInstance,
    err: unknown
): void {
    if (typeof mpInstance.Logger.error === 'function') {
        mpInstance.Logger.error(err as any);
    } else {
        mpInstance.Logger.verbose(err as any);
    }
}

function createConsentUser(
    user: IMParticleUser | null
): Pick<IMParticleUser, 'getConsentState'> | null {
    return user && typeof user.getConsentState === 'function'
        ? {
              getConsentState: function() {
                  return user.getConsentState();
              },
          }
        : null;
}

function invokeKitCallback(
    mpInstance: IMParticleWebSDKInstance,
    result: unknown,
    onError: () => void,
    onSuccess: () => void
): void {
    if (result && typeof result === 'object' && 'error' in result) {
        onError();
        logKitError(mpInstance, (result as { error: string }).error);
    } else if (
        typeof result === 'string' &&
        NOT_INITIALIZED_PATTERN.test(result)
    ) {
        onError();
        logKitError(mpInstance, result);
    } else {
        onSuccess();
        if (typeof result === 'string' && result) {
            mpInstance.Logger.verbose(result);
        }
    }
}

export function notifyConsentChanged(
    mpInstance: IMParticleWebSDKInstance,
    forwarder: ConfiguredKit,
    user: IMParticleUser | null,
    isActive: boolean
): void {
    const f = forwarder as any;
    if (typeof forwarder.onConsentChanged !== 'function') {
        f._lastConsentState = isActive;
        return;
    }
    if (f._consentNotificationInFlight === isActive) {
        return;
    }
    const previousInFlight = f._consentNotificationInFlight;
    f._consentNotificationInFlight = isActive;
    try {
        invokeKitCallback(
            mpInstance,
            forwarder.onConsentChanged(createConsentUser(user), isActive),
            function() {
                f._pendingConsent = isActive;
            },
            function() {
                delete f._pendingConsent;
                f._lastConsentState = isActive;
            }
        );
    } catch (e) {
        f._pendingConsent = isActive;
        logKitError(mpInstance, e);
    } finally {
        if (previousInFlight === undefined) {
            delete f._consentNotificationInFlight;
        } else {
            f._consentNotificationInFlight = previousInFlight;
        }
    }
}

export function applyForwarderOptOut(
    mpInstance: IMParticleWebSDKInstance,
    forwarder: ConfiguredKit,
    user: IMParticleUser | null,
    isOptingOut: boolean
): void {
    const f = forwarder as any;
    const h = isOptingOut && managedHook(forwarder);
    if (h) {
        try {
            h.call(forwarder, 'c');
        } catch (e) {
            logKitError(mpInstance, e);
        }
    }
    if (typeof forwarder.setOptOut !== 'function') {
        delete f._optedOutBySdk;
        delete f._pendingOptOut;
        delete f._pendingOptOutRestore;
        if (typeof forwarder.onConsentChanged === 'function') {
            notifyConsentChanged(mpInstance, forwarder, user, !isOptingOut);
        }
        return;
    }
    const optOutSeq = (f._optOutSeq || 0) + 1;
    f._optOutSeq = optOutSeq;
    const onFail = function() {
        if (f._optOutSeq !== optOutSeq) {
            return;
        }
        delete f._pendingOptOut;
        delete f._pendingOptOutRestore;
        if (isOptingOut) {
            f._optedOutBySdk = true;
            f._pendingOptOut = true;
        } else {
            delete f._optedOutBySdk;
            f._pendingOptOutRestore = true;
        }
    };
    try {
        invokeKitCallback(
            mpInstance,
            forwarder.setOptOut(isOptingOut, createConsentUser(user)),
            onFail,
            function() {
                if (f._optOutSeq !== optOutSeq) {
                    return;
                }
                delete f._pendingOptOut;
                delete f._pendingOptOutRestore;
                if (isOptingOut) {
                    f._optedOutBySdk = true;
                } else {
                    delete f._optedOutBySdk;
                }
            }
        );
    } catch (e) {
        onFail();
        logKitError(mpInstance, e);
    }
}

export function isForwarderEnabled(
    mpInstance: IMParticleWebSDKInstance,
    forwarder: ConfiguredKit,
    targetUser: IMParticleUser,
    forwardersInstance?: Pick<
        IForwarders,
        'isEnabledForUserAttributes' | 'isEnabledForUnknownUser'
    >
): boolean {
    const forwarders = forwardersInstance || mpInstance._Forwarders;
    if (
        !mpInstance._Consent ||
        typeof mpInstance._Consent.isEnabledForUserConsent !== 'function' ||
        !forwarders ||
        typeof forwarders.isEnabledForUserAttributes !== 'function' ||
        typeof forwarders.isEnabledForUnknownUser !== 'function'
    ) {
        return false;
    }
    return (
        mpInstance._Consent.isEnabledForUserConsent(
            forwarder.filteringConsentRuleValues,
            targetUser
        ) &&
        forwarders.isEnabledForUserAttributes(
            forwarder.filteringUserAttributeValue,
            targetUser
        ) &&
        forwarders.isEnabledForUnknownUser(
            forwarder.excludeAnonymousUser,
            targetUser
        )
    );
}

export default function Forwarders(
    this: IForwarders,
    mpInstance: IMParticleWebSDKInstance,
    kitBlocker: KitBlocker
): void {
    const self = this;
    const initGeneration = nextForwardersInitGeneration();
    let initPassGeneration = 0;
    const isDef = mpInstance._instanceName === Constants.DefaultInstance;
    if (isDef && mRt) {
        mRt.gen = mRt.st === 1 ? initGeneration : 0;
    }

    function callLogout(f: any, p: number, g?: () => any): any {
        try {
            return f._lt
                ? g
                    ? f._lt(p, mpInstance._Store, g)
                    : f._lt(p, mpInstance._Store)
                : p > 2;
        } catch (e) {
            mpInstance.Logger.error(e as any);
        }
    }

    (this as any)._lt = function(p: number): number {
        return (mpInstance._Store.configuredForwarders || []).filter(function(
            f: any
        ) {
            return callLogout(f, p);
        }).length;
    };

    this.forwarderStatsUploader = new APIClient(
        mpInstance,
        kitBlocker
    ).initializeForwarderStatsUploader();

    const UserAttributeActionTypes = {
        setUserAttribute: 'setUserAttribute',
        removeUserAttribute: 'removeUserAttribute',
    };

    function isManagedCurrent(): boolean {
        return !!(
            isDef &&
            mRt &&
            mRt.st === 1 &&
            mRt.env &&
            mRt.gen === initGeneration
        );
    }

    function notifyManaged(
        fwd: ConfiguredKit,
        type: string,
        u?: any,
        c?: unknown,
        ok?: boolean,
        cur?: boolean
    ): boolean {
        const h = managedHook(fwd);
        if (!h) return false;
        h.call(fwd, type, isManagedCurrent() ? u : null, c, !!ok, !!cur);
        return true;
    }
    this.initForwarders = function(
        userIdentities: UserIdentities,
        forwardingStatsCallback: forwardingStatsCallback
    ): void {
        const store = mpInstance._Store;
        trackForwardersInit(mpInstance, store, 1);
        try {
        const passGeneration = ++initPassGeneration;
        const user = mpInstance.Identity.getCurrentUser();
        if (
            !store.webviewBridgeEnabled &&
            store.configuredForwarders
        ) {
            const allowedUserIdentities = removeBlockedUserIdentities(
                userIdentities,
                kitBlocker
            );

            // Some js libraries require that they be loaded first, or last, etc
            store.configuredForwarders.sort(function(x, y) {
                x.settings.PriorityValue = x.settings.PriorityValue || 0;
                y.settings.PriorityValue = y.settings.PriorityValue || 0;
                return (
                    -1 * (x.settings.PriorityValue - y.settings.PriorityValue)
                );
            });

            const previouslyActiveForwarders =
                store.activeForwarders || [];

            const filteredForwarders = store.configuredForwarders.filter(
                function(forwarder) {
                    const f = forwarder as any;
                    if (
                        !callLogout(
                            f,
                            3,
                            f._lt &&
                                function() {
                                    return user &&
                                        store.isEnabled !== false &&
                                        isForwarderEnabled(
                                            mpInstance,
                                            forwarder,
                                            user,
                                            self
                                        )
                                        ? filteredMparticleUser(
                                              user.getMPID(),
                                              forwarder,
                                              mpInstance,
                                              kitBlocker
                                          )
                                        : null;
                                }
                        )
                    ) {
                        return false;
                    }
                    const wasActive =
                        previouslyActiveForwarders.indexOf(forwarder) !== -1;
                    const wasConsentActive =
                        f._lastConsentState !== undefined
                            ? f._lastConsentState
                            : wasActive;
                    let retriedPendingOptOut = false;
                    if (forwarder.initialized) {
                        if (store.isEnabled === false) {
                            notifyManaged(forwarder, 'c');
                            if (f._pendingOptOut) {
                                retriedPendingOptOut = true;
                                delete f._pendingOptOut;
                                applyForwarderOptOut(
                                    mpInstance,
                                    forwarder,
                                    user,
                                    true
                                );
                            }
                        } else {
                            delete f._pendingOptOut;
                        }
                    }
                    if (
                        !mpInstance._Consent.isEnabledForUserConsent(
                            forwarder.filteringConsentRuleValues,
                            user
                        )
                    ) {
                        notifyManaged(forwarder, 'c');
                        if (
                            forwarder.initialized &&
                            (wasConsentActive ||
                                f._pendingConsent !== undefined)
                        ) {
                            notifyConsentChanged(
                                mpInstance,
                                forwarder,
                                user,
                                false
                            );
                        }
                        return false;
                    }
                    if (
                        !retriedPendingOptOut &&
                        forwarder.initialized &&
                        store.isEnabled === false &&
                        f._pendingConsent === false
                    ) {
                        notifyConsentChanged(
                            mpInstance,
                            forwarder,
                            user,
                            false
                        );
                    }
                    if (
                        !self.isEnabledForUserAttributes(
                            forwarder.filteringUserAttributeValue,
                            user
                        ) ||
                        !self.isEnabledForUnknownUser(
                            forwarder.excludeAnonymousUser,
                            user
                        )
                    ) {
                        notifyManaged(forwarder, 'c');
                        return false;
                    }

                    const filteredUserIdentities = mpInstance._Helpers.filterUserIdentities(
                        allowedUserIdentities,
                        forwarder.userIdentityFilters
                    );
                    const filteredUser = user
                        ? filteredMparticleUser(
                              user.getMPID(),
                              forwarder,
                              mpInstance,
                              kitBlocker
                          )
                        : null;
                    const filteredUserAttributes = filteredUser
                        ? filteredUser.getAllUserAttributes()
                        : {};
                    if (!forwarder.initialized) {
                        const mHook = managedHook(forwarder);
                        const initConsentUser = createConsentUser(user);
                        if (
                            isDef &&
                            mRt &&
                            forwarder.id === 28 &&
                            mKits.get(forwarder) !== 2 &&
                            (!mHook || !isManagedCurrent())
                        ) {
                            return false;
                        }
                        notifyManaged(
                            forwarder,
                            'i',
                            filteredUser,
                            initConsentUser,
                            store.isEnabled !== false,
                            user && user.isLoggedIn && user.isLoggedIn()
                        );
                        forwarder.logger = mpInstance.Logger;
                        f._instanceName = mpInstance._instanceName;
                        f._initGeneration = initGeneration;
                        f._isInitialOptOut = store.isEnabled === false;
                        f._initConsentUser = initConsentUser;
                        const usesFilteredInitUser =
                            f._usesFilteredInitUser === true;
                        let initUser =
                            usesFilteredInitUser && !f._isInitialOptOut
                                ? filteredUser
                                : null;
                        let initResult: unknown;
                        try {
                            if (usesFilteredInitUser) {
                                f._initFilteredUser = initUser
                                    ? {
                                          getMPID: () =>
                                              initUser ? initUser.getMPID() : null,
                                          getUserIdentities: () =>
                                              initUser
                                                  ? initUser.getUserIdentities()
                                                  : { userIdentities: {} },
                                      }
                                    : null;
                            }
                            initResult = forwarder.init(
                                forwarder.settings,
                                forwardingStatsCallback,
                                false,
                                null,
                                filteredUserAttributes,
                                filteredUserIdentities,
                                store.SDKConfig.appVersion,
                                store.SDKConfig.appName,
                                store.SDKConfig.customFlags,
                                store.clientId
                            );
                        } finally {
                            initUser = null;
                            delete f._isInitialOptOut;
                            delete f._initConsentUser;
                            if (usesFilteredInitUser) {
                                delete f._initFilteredUser;
                            }
                        }
                        if (
                            mHook &&
                            typeof initResult === 'string' &&
                            /^(Suppressed|Failed) /.test(initResult)
                        ) {
                            return false;
                        }
                        forwarder.initialized = true;
                        f._lastConsentState = true;
                        if (store.isEnabled === false) {
                            applyForwarderOptOut(
                                mpInstance,
                                forwarder,
                                user,
                                true
                            );
                        }
                    } else if (store.isEnabled !== false) {
                        notifyManaged(
                            forwarder,
                            'c',
                            filteredUser,
                            createConsentUser(user),
                            true,
                            user && user.isLoggedIn && user.isLoggedIn()
                        );
                        if (!(store as any)._inSetOptOut) {
                            if (f._pendingOptOutRestore) {
                                delete f._pendingOptOutRestore;
                                delete f._optedOutBySdk;
                                applyForwarderOptOut(
                                    mpInstance,
                                    forwarder,
                                    user,
                                    false
                                );
                            } else if (f._optedOutBySdk) {
                                if (!wasActive) {
                                    delete f._optedOutBySdk;
                                    applyForwarderOptOut(
                                        mpInstance,
                                        forwarder,
                                        user,
                                        false
                                    );
                                } else {
                                    delete f._optedOutBySdk;
                                }
                            }
                        }
                        if (
                            (!wasConsentActive ||
                                f._pendingConsent !== undefined) &&
                            !(
                                (store as any)._inSetOptOut &&
                                typeof forwarder.setOptOut !== 'function'
                            )
                        ) {
                            notifyConsentChanged(
                                mpInstance,
                                forwarder,
                                user,
                                true
                            );
                        }
                    }

                    return true;
                }
            );

            if (initPassGeneration === passGeneration) {
                store.activeForwarders = filteredForwarders;
            } else if (
                !store.webviewBridgeEnabled &&
                store.configuredForwarders
            ) {
                const rebuildGeneration = initPassGeneration;
                const currentUser = mpInstance.Identity.getCurrentUser();
                const rebuiltForwarders = store.configuredForwarders.filter(
                    function(forwarder) {
                        if (
                            !forwarder.initialized ||
                            !callLogout(forwarder, 4)
                        ) {
                            return false;
                        }
                        if (
                            !mpInstance._Consent.isEnabledForUserConsent(
                                forwarder.filteringConsentRuleValues,
                                currentUser
                            )
                        ) {
                            notifyManaged(forwarder, 'c');
                            if (
                                (forwarder as any)._lastConsentState !== false
                            ) {
                                notifyConsentChanged(
                                    mpInstance,
                                    forwarder,
                                    currentUser,
                                    false
                                );
                            }
                            return false;
                        }
                        const ok = isForwarderEnabled(
                            mpInstance,
                            forwarder,
                            currentUser,
                            self
                        );
                        if (!ok) {
                            notifyManaged(forwarder, 'c');
                        }
                        return ok;
                    }
                );
                if (initPassGeneration === rebuildGeneration) {
                    store.activeForwarders = rebuiltForwarders;
                }
            } else {
                store.activeForwarders = [];
            }
        }
        } finally {
            trackForwardersInit(mpInstance, store, -1);
        }
    };

    this.isEnabledForUserAttributes = function(
        filterObject: Partial<IFilteringUserAttributeValue>,
        user: IMParticleUser
    ): boolean {
        if (
            !filterObject ||
            !isObject(filterObject) ||
            !Object.keys(filterObject).length
        ) {
            return true;
        }

        if (!user) {
            return false;
        }

        const userAttributes = user.getAllUserAttributes();

        try {
            const hasUserAttributes =
                userAttributes &&
                isObject(userAttributes) &&
                Object.keys(userAttributes).length > 0;

            const isMatch = hasUserAttributes
                ? userAttributesMatchFilter(userAttributes, filterObject)
                : false;

            return filterObject.includeOnMatch === isMatch;
        } catch (e) {
            // in any error scenario, err on side of returning true and forwarding event
            return true;
        }
    };

    this.isEnabledForUnknownUser = function(
        excludeAnonymousUserBoolean: boolean,
        user: IMParticleUser
    ): boolean {
        if (!user || !user.isLoggedIn()) {
            if (excludeAnonymousUserBoolean) {
                return false;
            }
        }
        return true;
    };

    const logVerbose = (result: any): void => {
        if (result) {
            mpInstance.Logger.verbose(result);
        }
    };

    const forEachForwarder = (fn: (forwarder: ConfiguredKit) => void): void => {
        mpInstance._Store.activeForwarders.forEach(fn);
    };

    this.applyToForwarders = function(functionName: string, functionArgs: unknown): void {
        forEachForwarder(function(forwarder) {
            const forwarderFunction = (forwarder as any)[functionName];
            if (forwarderFunction) {
                try {
                    logVerbose((forwarder as any)[functionName](functionArgs));
                } catch (e) {
                    mpInstance.Logger.verbose(e as any);
                }
            }
        });
    };

    this.sendEventToForwarders = function(event: SDKEvent): void {
        if (
            mpInstance._Store.webviewBridgeEnabled ||
            !mpInstance._Store.activeForwarders
        ) {
            return;
        }

        const forwardEvent = function(forwarder: ConfiguredKit): void {
            if (!isEventForwarded(event, forwarder)) {
                return;
            }

            // Clone the event object, as we could be sending different attributes to each forwarder
            const clonedEvent = extend(true, {}, event);

            clonedEvent.EventAttributes = filterEventAttributes(
                event.EventDataType,
                event.EventCategory,
                event.EventName,
                clonedEvent.EventAttributes,
                forwarder
            );

            // Check user identity filtering rules
            clonedEvent.UserIdentities = filterUserIdentities(
                clonedEvent.UserIdentities,
                forwarder.userIdentityFilters
            );

            // Check user attribute filtering rules
            clonedEvent.UserAttributes = KitFilterHelper.filterUserAttributes(
                clonedEvent.UserAttributes,
                forwarder.userAttributeFilters
            );

            if (!forwarder.process) {
                return;
            }

            mpInstance.Logger.verbose(
                'Sending message to forwarder: ' + forwarder.name
            );
            logVerbose(forwarder.process(clonedEvent));
        };

        // Not for...of: the downleveled loop is miscompiled in cjs/esm builds.
        forEachForwarder(function(forwarder) {
            try {
                forwardEvent(forwarder);
            } catch (e) {
                logKitError(mpInstance, e);
            }
        });
    };

    this.handleForwarderUserAttributes = function(
        functionNameKey: string,
        key: string,
        value: string
    ): void {
        if (
            (kitBlocker && kitBlocker.isAttributeKeyBlocked(key)) ||
            !mpInstance._Store.activeForwarders.length
        ) {
            return;
        }

        forEachForwarder(function(forwarder) {
            const forwarderFunction = (forwarder as any)[functionNameKey];
            if (
                !forwarderFunction ||
                KitFilterHelper.isFilteredUserAttribute(
                    key,
                    forwarder.userAttributeFilters
                )
            ) {
                return;
            }
            try {
                let result;

                if (
                    functionNameKey ===
                    UserAttributeActionTypes.setUserAttribute
                ) {
                    result = forwarder.setUserAttribute(key, value);
                } else if (
                    functionNameKey ===
                    UserAttributeActionTypes.removeUserAttribute
                ) {
                    result = forwarder.removeUserAttribute(key);
                }

                logVerbose(result);
            } catch (e) {
                mpInstance.Logger.error(e as any);
            }
        });
    };

    // TODO: https://go.mparticle.com/work/SQDSDKS-6036
    this.setForwarderUserIdentities = function(userIdentities: UserIdentities): void {
        const allowedUserIdentities = removeBlockedUserIdentities(
            userIdentities,
            kitBlocker
        );

        forEachForwarder(function(forwarder) {
            const filteredUserIdentities = mpInstance._Helpers.filterUserIdentities(
                allowedUserIdentities,
                forwarder.userIdentityFilters
            );
            if (forwarder.setUserIdentity) {
                filteredUserIdentities.forEach(function(identity) {
                    logVerbose(
                        forwarder.setUserIdentity(
                            identity.Identity,
                            identity.Type
                        )
                    );
                });
            }
        });
    };

    this.setForwarderOnUserIdentified = function(user: IMParticleUser): void {
        const cf = mpInstance._Store.configuredForwarders;
        if (
            isManagedCurrent() &&
            cf &&
            cf.some(function(fwd) {
                return !fwd.initialized && !!managedHook(fwd);
            })
        ) {
            self.initForwarders(
                user.getUserIdentities
                    ? user.getUserIdentities().userIdentities
                    : {},
                mpInstance._APIClient &&
                    mpInstance._APIClient.prepareForwardingStats
            );
        }
        forEachForwarder(function(forwarder) {
            let filteredUser = filteredMparticleUser(
                user.getMPID(),
                forwarder,
                mpInstance,
                kitBlocker
            );
            if (
                managedHook(forwarder) &&
                notifyManaged(
                    forwarder,
                    'u',
                    filteredUser,
                    createConsentUser(user),
                    mpInstance._Store.isEnabled !== false &&
                        isForwarderEnabled(mpInstance, forwarder, user, self),
                    user && user.isLoggedIn && user.isLoggedIn()
                )
            ) {
                return;
            }
            if (forwarder.onUserIdentified) {
                logVerbose(forwarder.onUserIdentified(filteredUser));
            }
        });
    };

    (this as any)._notifyManagedConsent = function(
        mpid: string,
        state: unknown
    ): void {
        const cf = mpInstance._Store.configuredForwarders;
        if (!isManagedCurrent() || !cf) {
            return;
        }
        const cur = mpInstance.Identity.getCurrentUser();
        cf.forEach(function(fwd) {
            if (!managedHook(fwd)) return;
            const isCur = !!(cur && cur.getMPID() === mpid);
            try {
                notifyManaged(
                    fwd,
                    'w',
                    filteredMparticleUser(mpid, fwd, mpInstance, kitBlocker),
                    state,
                    isCur &&
                        mpInstance._Store.isEnabled !== false &&
                        isForwarderEnabled(mpInstance, fwd, cur, self),
                    isCur
                );
            } catch (e) {
                logKitError(mpInstance, e);
            }
        });
    };

    this.setForwarderOnIdentityComplete = function(
        user: IMParticleUser,
        identityMethod: string
    ): void {
        const kitMethodName = identityCompleteKitMethods[identityMethod];

        if (!kitMethodName) {
            return;
        }

        forEachForwarder(function(forwarder) {
            const onIdentityComplete = forwarder[kitMethodName];

            if (!onIdentityComplete) {
                return;
            }

            const filteredUser = filteredMparticleUser(
                user.getMPID(),
                forwarder,
                mpInstance,
                kitBlocker
            );

            logVerbose(
                onIdentityComplete.call(
                    forwarder,
                    filteredUser,
                    filteredUser.getUserIdentities()
                )
            );
        });
    };

    this.getForwarderStatsQueue = function(): IForwardingStatsData[] {
        return mpInstance._Persistence.forwardingStatsBatches
            .forwardingStatsEventQueue;
    };

    this.setForwarderStatsQueue = function(queue: IForwardingStatsData[]): void {
        mpInstance._Persistence.forwardingStatsBatches.forwardingStatsEventQueue = queue;
    };

    // Processing forwarders is a 2 step process:
    //   1. Configure the kit
    //   2. Initialize the kit
    // There are 2 types of kits:
    //   1. UI-enabled kits
    //   2. Sideloaded kits.
    this.processForwarders = function(
        config: SDKInitConfig,
        forwardingStatsCallback: forwardingStatsCallback
    ): void {
        if (!config) {
            mpInstance.Logger.warning(
                'No config was passed. Cannot process forwarders'
            );
        } else {
            this.processUIEnabledKits(config);
            this.processSideloadedKits(config);

            self.initForwarders(
                mpInstance._Store.SDKConfig.identifyRequest.userIdentities,
                forwardingStatsCallback
            );
        }
    };

    // These are kits that are enabled via the mParticle UI.
    // A kit that is UI-enabled will have a kit configuration that returns from
    // the server, or in rare cases, is passed in by the developer.
    // The kit configuration will be compared with the kit constructors to determine
    // if there is a match before being initialized.
    // Only kits that are configured properly can be active and used for kit forwarding.
    this.processUIEnabledKits = function(config: SDKInitConfig): void {
        let kits = this.returnKitConstructors();

        try {
            if (Array.isArray(config.kitConfigs) && config.kitConfigs.length) {
                config.kitConfigs.forEach(function(kitConfig) {
                    self.configureUIEnabledKit(kitConfig, kits);
                });
            }
        } catch (e) {
            mpInstance.Logger.error(
                'MP Kits not configured propertly. Kits may not be initialized. ' +
                    e
            );
        }
    };

    this.returnKitConstructors = function(): Dictionary<RegisteredKit> {
        let kits = {};
        // If there are kits inside of mpInstance._Store.SDKConfig.kits, then mParticle is self hosted
        if (!isEmpty(mpInstance._Store.SDKConfig.kits)) {
            kits = mpInstance._Store.SDKConfig.kits;
            // otherwise mParticle is loaded via script tag
        } else if (!isEmpty(mpInstance._preInit.forwarderConstructors)) {
            mpInstance._preInit.forwarderConstructors.forEach(function(
                kitConstructor
            ) {
                // A suffix is added to a kitConstructor and kit config if there are multiple different
                // versions of a client kit.  This matches the suffix in the DB.  As an example
                // the GA4 kit has a client kit and a server side kit which has a client side
                // component.  They share the same name/module ID in the DB, so we include a
                // suffix to distinguish them in the kits object.
                // If a customer wanted simultaneous GA4 client and server connections,
                // a suffix allows the SDK to distinguish the two.
                if (kitConstructor.suffix) {
                    const kitNameWithConstructorSuffix = `${kitConstructor.name}-${kitConstructor.suffix}`;
                    kits[kitNameWithConstructorSuffix] = kitConstructor;
                } else {
                    kits[kitConstructor.name] = kitConstructor;
                }
            });
        }
        return kits;
    };

    this.configureUIEnabledKit = function(
        configuration: IKitConfigs,
        kits: Dictionary<RegisteredKit>
    ): void {
        let newKit = null;
        const config = configuration;

        for (let name in kits) {
            // Configs are returned with suffixes also. We need to consider the
            // config suffix here to match the constructor suffix
            let kitNameWithConfigSuffix;
            if (config.suffix) {
                kitNameWithConfigSuffix = `${config.name}-${config.suffix}`;
            }

            if (name === kitNameWithConfigSuffix || name === config.name) {
                if (
                    config.isDebug ===
                        mpInstance._Store.SDKConfig.isDevelopmentMode ||
                    config.isSandbox ===
                        mpInstance._Store.SDKConfig.isDevelopmentMode
                ) {
                    newKit = this.returnConfiguredKit(kits[name], config);

                    mpInstance._Store.configuredForwarders.push(newKit);
                    break;
                }
            }
        }
    };

    // Unlike UI enabled kits, sideloaded kits are always added to active forwarders.

    // TODO: Sideloading kits currently require the use of a register method
    // which requires an object on which to be registered.
    // In the future, when all kits are moved to the mpConfig rather than
    // there being a separate process for MP configured kits and
    // sideloaded kits, this will need to be refactored.
    this.processSideloadedKits = function(mpConfig: SDKInitConfig): void {
        try {
            if (Array.isArray(mpConfig.sideloadedKits)) {
                const registeredSideloadedKits = { kits: {} };
                const unregisteredSideloadedKits = mpConfig.sideloadedKits;

                unregisteredSideloadedKits.forEach(function(unregisteredKit) {
                    try {
                        // Register each sideloaded kit, which adds a key of the sideloaded kit name
                        // and a value of the sideloaded kit constructor.
                        unregisteredKit.kitInstance.register(
                            registeredSideloadedKits
                        );
                        const kitName = unregisteredKit.kitInstance.name;
                        // Then add the kit filters to each registered kit.
                        registeredSideloadedKits.kits[kitName].filters =
                            unregisteredKit.filterDictionary;
                    } catch (e) {
                        console.error(
                            'Error registering sideloaded kit ' +
                                unregisteredKit.kitInstance.name
                        );
                    }
                });

                // Then configure each registered kit
                for (const registeredKitKey in registeredSideloadedKits.kits) {
                    const registeredKit =
                        registeredSideloadedKits.kits[registeredKitKey];
                    self.configureSideloadedKit(registeredKit);
                }

                // If Sideloaded Kits are successfully registered,
                // record this in the Store.
                if (!isEmpty(registeredSideloadedKits.kits)) {
                    const kitKeys = Object.keys(registeredSideloadedKits.kits);
                    mpInstance._Store.sideloadedKitsCount = kitKeys.length;
                }
            }
        } catch (e) {
            mpInstance.Logger.error(
                'Sideloaded Kits not configured propertly. Kits may not be initialized. ' +
                    e
            );
        }
    };

    // kits can be included via mParticle UI, or via sideloaded kit config API
    this.configureSideloadedKit = function(kitConstructor: RegisteredKit): void {
        mpInstance._Store.configuredForwarders.push(
            (this.returnConfiguredKit as any)(
                kitConstructor,
                kitConstructor.filters,
                true
            )
        );
    };

    this.returnConfiguredKit = function(
        forwarder: RegisteredKit,
        config: Partial<IKitConfigs> = {},
        isSideloaded?: boolean
    ): ConfiguredKit {
        const newForwarder = new forwarder.constructor();
        (newForwarder as any)._instanceName = mpInstance._instanceName;
        (newForwarder as any)._initGeneration = initGeneration;
        newForwarder.id = config.moduleId;

        // TODO: isSandbox, hasSandbox is never used in any kit or in core SDK.
        // isVisible.  Investigate is only used in 1 place. It is always true if
        // it is sent to JS. Investigate further to determine if these can be removed.
        // https://go.mparticle.com/work/SQDSDKS-5156
        newForwarder.isSandbox = config.isDebug || config.isSandbox;
        newForwarder.hasSandbox = config.hasDebugString === 'true';
        newForwarder.isVisible = config.isVisible || true;
        newForwarder.settings = config.settings || {};

        newForwarder.eventNameFilters = config.eventNameFilters || [];
        newForwarder.eventTypeFilters = config.eventTypeFilters || [];
        newForwarder.attributeFilters = config.attributeFilters || [];

        newForwarder.screenNameFilters = config.screenNameFilters || [];
        newForwarder.screenAttributeFilters =
            config.screenAttributeFilters || [];

        newForwarder.userIdentityFilters = config.userIdentityFilters || [];
        newForwarder.userAttributeFilters = config.userAttributeFilters || [];

        newForwarder.filteringEventAttributeValue =
            config.filteringEventAttributeValue || {};
        newForwarder.filteringUserAttributeValue =
            config.filteringUserAttributeValue || {};
        newForwarder.eventSubscriptionId = config.eventSubscriptionId || null;
        newForwarder.filteringConsentRuleValues =
            config.filteringConsentRuleValues || {};
        newForwarder.excludeAnonymousUser =
            config.excludeAnonymousUser || false;

        if (isSideloaded || !isEmpty(mpInstance._Store.SDKConfig.kits)) {
            mKits.set(newForwarder, 2);
        } else if (
            isDef &&
            mRt &&
            mRt.gen === initGeneration &&
            mRt.ctors.indexOf(forwarder.constructor) > -1
        ) {
            mKits.set(newForwarder, 1);
            notifyManaged(newForwarder, 'b', mRt.env, isManagedCurrent);
        }
        return newForwarder;
    };

    this.configurePixel = function(settings: IPixelConfiguration): void {
        if (
            settings.isDebug ===
                mpInstance._Store.SDKConfig.isDevelopmentMode ||
            settings.isProduction !==
                mpInstance._Store.SDKConfig.isDevelopmentMode
        ) {
            mpInstance._Store.pixelConfigurations.push(settings);
        }
    };

    this.processPixelConfigs = function(config: SDKInitConfig): void {
        try {
            if (!isEmpty(config.pixelConfigs)) {
                config.pixelConfigs.forEach(function(pixelConfig) {
                    self.configurePixel(pixelConfig);
                });
            }
        } catch (e) {
            mpInstance.Logger.error(
                'Cookie Sync configs not configured propertly. Cookie Sync may not be initialized. ' +
                    e
            );
        }
    };

    this.sendSingleForwardingStatsToServer = (
        forwardingStatsData: IForwardingStatsData
    ): Promise<void> => {
        try {
            // https://go.mparticle.com/work/SQDSDKS-6568
            const fetchPayload = {
                method: 'post',
                body: JSON.stringify(forwardingStatsData),
                headers: {
                    Accept: 'text/plain;charset=UTF-8',
                    'Content-Type': 'text/plain;charset=UTF-8',
                },
            };

            return Promise.resolve(
                this.forwarderStatsUploader.upload(fetchPayload)
            ).then(response => {
                // This is a fire and forget, so we only need to log the response based on the code, and not return any response body
                const message =
                    response.status === 202
                        ? // https://go.mparticle.com/work/SQDSDKS-6670
                          'Successfully sent forwarding stats to mParticle Servers'
                        : 'Issue with forwarding stats to mParticle Servers, received HTTP Code of ' +
                          response.statusText;

                if (mpInstance && mpInstance.Logger) {
                    mpInstance.Logger.verbose(message);
                }
            });
        } catch (e) {
            return Promise.reject(e);
        }
    };
}
