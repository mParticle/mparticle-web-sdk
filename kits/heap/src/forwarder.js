var Common = require('./common');
var CommerceHandler = require('./commerce-handler');
var EventHandler = require('./event-handler');
var IdentityHandler = require('./identity-handler');
var Initialization = require('./initialization');
var SessionHandler = require('./session-handler');
var UserAttributeHandler = require('./user-attribute-handler');

var name = Initialization.name;
var moduleId = Initialization.moduleId;
var HEAP_OWNER_NONE = {};
var SHARED_HEAP_DEFERRED = {};
var lastHeapOwner = null;
var lastHeapObject = null;
var heapIdentitySeq = 0;

function getCurrentHeap() {
    return typeof window !== 'undefined' && window.heap ? window.heap : null;
}

function isHeapIdentityNonEmpty(heap) {
    if (!heap || typeof heap.getIdentity !== 'function') {
        return false;
    }
    var currentId = heap.getIdentity();
    return currentId !== null && currentId !== undefined && currentId !== '';
}

function syncHeapObject() {
    var heap = getCurrentHeap();
    if (heap !== lastHeapObject) {
        lastHeapObject = heap;
        lastHeapOwner = null;
        heapIdentitySeq += 1;
    }
    return heap;
}
var MessageType = {
    SessionStart: 1,
    SessionEnd: 2,
    PageView: 3,
    PageEvent: 4,
    CrashReport: 5,
    OptOut: 6,
    Commerce: 16,
    Media: 20,
};

var constructor = function() {
    var self = this;
    var isInitialized = false;
    var forwarderSettings;
    var reportingService;
    var eventQueue = [];
    var logoutPhaseState = 0;
    var isRecoveringIdentity = false;
    var fallbackResetFailed = false;
    var ownResetSeq = -1;

    self.name = Initialization.name;
    self.moduleId = Initialization.moduleId;
    self.common = new Common();
    self.common.shouldDeferSharedReset = shouldDeferSharedReset;
    self.common.onHeapIdentify = function() {
        lastHeapObject = getCurrentHeap();
        lastHeapOwner = self;
        heapIdentitySeq += 1;
    };
    self.common.onHeapReset = function() {
        lastHeapObject = getCurrentHeap();
        lastHeapOwner = HEAP_OWNER_NONE;
        heapIdentitySeq += 1;
        ownResetSeq = heapIdentitySeq;
        fallbackResetFailed = false;
    };
    self.common.canTrustResetSuccess = function() {
        syncHeapObject();
        return (
            Boolean(self.common.resetSucceededAwaitingIdentity) &&
            self.common.resetSucceededSeq === heapIdentitySeq
        );
    };
    self.common.isSharedHeapOwnedByOther = isSharedHeapOwnedByOther;
    self.common.hasVerifiedHeapReset = hasVerifiedHeapReset;
    self.common.recordPostLogoutEventGuard = recordPostLogoutEventGuard;

    function initForwarder(
        settings,
        service,
        testMode,
        trackerId,
        userAttributes,
        userIdentities,
        appVersion,
        appName,
        customFlags,
        clientId
    ) {
        forwarderSettings = settings;
        if (!isInitialized) {
            logoutPhaseState = 0;
            fallbackResetFailed = false;
            ownResetSeq = -1;
            self.common.forwardingSuspended = false;
            self.common.sharedResetDeferred = false;
            self.common.awaitingFilteredRecovery = false;
            self.common.resetSucceededAwaitingIdentity = false;
            self.common.resetSucceededSeq = -1;
            self.common.logoutHandled = false;
            self.common.pendingLogoutOps = null;
            self.common.pendingLogoutUser = null;
            self.common.pendingLogoutBeforeAttrs = null;
            self.common.lastMpid = null;
            clearPostLogoutEventGuard();
        }

        if (
            typeof window !== 'undefined' &&
            window.mParticle &&
            window.mParticle.isTestEnvironment
        ) {
            reportingService = function() {};
        } else {
            reportingService = service;
        }

        try {
            Initialization.initForwarder(
                settings,
                testMode,
                userAttributes,
                userIdentities,
                processEvent,
                eventQueue,
                isInitialized,
                self.common,
                appVersion,
                appName,
                customFlags,
                clientId
            );
            self.eventHandler = new EventHandler(self.common);
            self.identityHandler = new IdentityHandler(self.common);
            self.userAttributeHandler = new UserAttributeHandler(self.common);
            self.commerceHandler = new CommerceHandler(self.common);

            isInitialized = true;
        } catch (e) {
            console.log('Failed to initialize ' + name + ' - ' + e);
        }
    }

    function logResetError(err) {
        if (err && self.logger && typeof self.logger.error === 'function') {
            self.logger.error(err);
        }
    }

    function logVerbose(msg) {
        if (msg && self.logger && typeof self.logger.verbose === 'function') {
            self.logger.verbose(msg);
        }
    }

    function clearPendingLogoutState() {
        self.common.pendingLogoutOps = null;
        self.common.pendingLogoutUser = null;
        self.common.pendingLogoutBeforeAttrs = null;
    }

    function clearPostLogoutEventGuard() {
        self.common.postLogoutEventMpid = null;
        self.common.postLogoutStore = null;
        self.common.postLogoutStoreMpid = null;
    }

    function recordPostLogoutEventGuard(mpid, store) {
        var targetStore = store;
        if (!targetStore) {
            var owner = getOwnerInstance();
            targetStore = owner && owner._Store ? owner._Store : null;
        }
        self.common.postLogoutEventMpid = Common.hasMpidValue(mpid)
            ? mpid
            : null;
        if (
            self.common.postLogoutEventMpid !== null &&
            targetStore &&
            Object.prototype.hasOwnProperty.call(targetStore, 'mpid')
        ) {
            self.common.postLogoutStore = targetStore;
            self.common.postLogoutStoreMpid = targetStore.mpid;
        } else {
            self.common.postLogoutStore = null;
            self.common.postLogoutStoreMpid = null;
        }
    }

    function isAllowedByCoreFilters(owner, user) {
        if (!owner || !user) {
            return true;
        }
        if (
            owner._Consent &&
            typeof owner._Consent.isEnabledForUserConsent === 'function' &&
            !owner._Consent.isEnabledForUserConsent(
                self.filteringConsentRuleValues,
                user
            )
        ) {
            return false;
        }
        if (
            owner._Forwarders &&
            typeof owner._Forwarders.isEnabledForUserAttributes ===
                'function' &&
            !owner._Forwarders.isEnabledForUserAttributes(
                self.filteringUserAttributeValue,
                user
            )
        ) {
            return false;
        }
        if (
            owner._Forwarders &&
            typeof owner._Forwarders.isEnabledForUnknownUser === 'function' &&
            !owner._Forwarders.isEnabledForUnknownUser(
                self.excludeAnonymousUser,
                user
            )
        ) {
            return false;
        }
        return true;
    }

    function resolveActivePostLogoutMpid() {
        var guardStore = self.common.postLogoutStore;
        if (guardStore) {
            var currentMpid = guardStore.mpid;
            var recordedMpid = self.common.postLogoutStoreMpid;
            var sameMpid =
                currentMpid === recordedMpid ||
                (currentMpid !== currentMpid && recordedMpid !== recordedMpid);
            var needsDeferredCheck = Boolean(self.common.sharedResetDeferred);
            if (
                (!sameMpid || needsDeferredCheck) &&
                Common.hasMpidValue(currentMpid) &&
                Common.isValidMpid(currentMpid)
            ) {
                var active = guardStore.activeForwarders;
                if (Array.isArray(active) && active.indexOf(self) === -1) {
                    return needsDeferredCheck
                        ? SHARED_HEAP_DEFERRED
                        : self.common.postLogoutEventMpid;
                }
                var owner = getOwnerInstance(guardStore);
                var currentUser =
                    owner &&
                    owner.Identity &&
                    typeof owner.Identity.getCurrentUser === 'function'
                        ? owner.Identity.getCurrentUser()
                        : null;
                if (!isAllowedByCoreFilters(owner, currentUser)) {
                    return needsDeferredCheck
                        ? SHARED_HEAP_DEFERRED
                        : self.common.postLogoutEventMpid;
                }
                var prevMpid = self.common.lastMpid;
                var userChanged =
                    prevMpid !== null &&
                    prevMpid !== undefined &&
                    (!Common.hasMpidValue(prevMpid) ||
                        !Common.isValidMpid(prevMpid) ||
                        String(prevMpid) !== String(currentMpid));
                if (
                    (userChanged || needsDeferredCheck) &&
                    (lastHeapOwner === self ||
                        isHeapIdentityNonEmpty(syncHeapObject()))
                ) {
                    if (isSharedHeapOwnedByOther(guardStore)) {
                        self.common.userAttributes = {};
                        self.common.sharedResetDeferred = true;
                        return SHARED_HEAP_DEFERRED;
                    }
                    var resetResult = self.common.resetSession();
                    if (!resetResult.ok) {
                        logResetError(resetResult.error);
                        return self.common.postLogoutEventMpid;
                    }
                    self.common.lastMpid = currentMpid;
                }
                self.common.sharedResetDeferred = false;
                self.common.postLogoutEventMpid = currentMpid;
                self.common.postLogoutStoreMpid = currentMpid;
            } else if (
                needsDeferredCheck &&
                isSharedHeapOwnedByOther(guardStore)
            ) {
                return SHARED_HEAP_DEFERRED;
            }
        } else if (self.common.sharedResetDeferred) {
            var fallbackOwner = getOwnerInstance();
            var fallbackStore =
                fallbackOwner && fallbackOwner._Store
                    ? fallbackOwner._Store
                    : null;
            if (isSharedHeapOwnedByOther(fallbackStore)) {
                return SHARED_HEAP_DEFERRED;
            }
            var fallbackActive =
                fallbackStore && fallbackStore.activeForwarders;
            if (
                Array.isArray(fallbackActive) &&
                fallbackActive.indexOf(self) === -1
            ) {
                return SHARED_HEAP_DEFERRED;
            }
            var fallbackUser =
                fallbackOwner &&
                fallbackOwner.Identity &&
                typeof fallbackOwner.Identity.getCurrentUser === 'function'
                    ? fallbackOwner.Identity.getCurrentUser()
                    : null;
            if (!isAllowedByCoreFilters(fallbackOwner, fallbackUser)) {
                return SHARED_HEAP_DEFERRED;
            }
            if (
                lastHeapOwner === self ||
                isHeapIdentityNonEmpty(syncHeapObject())
            ) {
                var fallbackReset = self.common.resetSession();
                if (!fallbackReset.ok) {
                    logResetError(fallbackReset.error);
                    fallbackResetFailed = true;
                    return self.common.postLogoutEventMpid;
                }
            }
            if (fallbackResetFailed) {
                clearResetSuspension();
            } else {
                self.common.sharedResetDeferred = false;
            }
            if (
                fallbackStore &&
                Object.prototype.hasOwnProperty.call(fallbackStore, 'mpid') &&
                Common.hasMpidValue(fallbackStore.mpid) &&
                Common.isValidMpid(fallbackStore.mpid)
            ) {
                recordPostLogoutEventGuard(fallbackStore.mpid, fallbackStore);
            }
        }
        return self.common.postLogoutEventMpid;
    }

    function getOwnerInstance(store) {
        if (typeof window === 'undefined' || !window.mParticle) {
            return null;
        }
        var mp = window.mParticle;
        if (self._instanceName && typeof mp.getInstance === 'function') {
            var named = mp.getInstance(self._instanceName);
            if (named && (!store || named._Store === store)) {
                return named;
            }
        }
        var instances = mp._instances;
        if (instances && typeof instances === 'object') {
            var keys = Object.keys(instances);
            for (var i = 0; i < keys.length; i++) {
                var inst = instances[keys[i]];
                var instStore = inst && inst._Store;
                if (store && instStore === store) {
                    return inst;
                }
                if (
                    !store &&
                    instStore &&
                    ((instStore.configuredForwarders &&
                        typeof instStore.configuredForwarders.indexOf ===
                            'function' &&
                        instStore.configuredForwarders.indexOf(self) !== -1) ||
                        (instStore.activeForwarders &&
                            typeof instStore.activeForwarders.indexOf ===
                                'function' &&
                            instStore.activeForwarders.indexOf(self) !== -1))
                ) {
                    return inst;
                }
            }
        }
        var fallback =
            typeof mp.getInstance === 'function' ? mp.getInstance() : mp;
        if (store && (!fallback || fallback._Store !== store)) {
            return null;
        }
        return fallback;
    }

    function hasOtherActiveHeapInstance(store) {
        if (typeof window === 'undefined' || !window.mParticle) {
            return false;
        }
        var instances = window.mParticle._instances;
        if (!instances || typeof instances !== 'object') {
            return false;
        }
        var owner = getOwnerInstance(store);
        var keys = Object.keys(instances);
        for (var i = 0; i < keys.length; i++) {
            var inst = instances[keys[i]];
            if (
                !inst ||
                inst === owner ||
                !inst._Store ||
                inst._Store === store ||
                inst._Store.isEnabled === false
            ) {
                continue;
            }
            var otherActive = inst._Store.activeForwarders;
            if (Array.isArray(otherActive)) {
                for (var j = 0; j < otherActive.length; j++) {
                    var fwd = otherActive[j];
                    if (
                        fwd &&
                        fwd !== self &&
                        (fwd.id === moduleId ||
                            fwd.moduleId === moduleId ||
                            fwd.name === name) &&
                        (!fwd.common || !fwd.common.forwardingSuspended)
                    ) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    function isSharedHeapOwnedByOther(store) {
        if (!hasOtherActiveHeapInstance(store)) {
            return false;
        }
        var heap = syncHeapObject();
        if (lastHeapOwner && lastHeapOwner !== HEAP_OWNER_NONE) {
            return lastHeapOwner !== self;
        }
        if (heap && typeof heap.getIdentity === 'function') {
            return isHeapIdentityNonEmpty(heap);
        }
        return lastHeapOwner !== HEAP_OWNER_NONE;
    }

    function hasVerifiedHeapReset() {
        var heap = syncHeapObject();
        if (!heap || lastHeapOwner !== HEAP_OWNER_NONE) {
            return false;
        }
        if (typeof heap.getIdentity === 'function') {
            return !isHeapIdentityNonEmpty(heap);
        }
        return true;
    }

    function currentUserMayHaveConfiguredIdentity(store) {
        var idType = self.common.userIdentificationType;
        if (idType === undefined || idType === null || idType === '') {
            return false;
        }
        var instance = getOwnerInstance(store);
        if (
            !instance ||
            !instance.Identity ||
            typeof instance.Identity.getCurrentUser !== 'function'
        ) {
            return true;
        }
        var currentUser = instance.Identity.getCurrentUser();
        if (
            !currentUser ||
            typeof currentUser.getUserIdentities !== 'function'
        ) {
            return true;
        }
        var uiObj = currentUser.getUserIdentities();
        var identities = uiObj && uiObj.userIdentities;
        if (!identities || typeof identities !== 'object') {
            return true;
        }
        return Boolean(
            Object.prototype.hasOwnProperty.call(identities, idType) &&
                identities[idType]
        );
    }

    function clearResetSuspension() {
        fallbackResetFailed = false;
        self.common.forwardingSuspended = false;
        self.common.sharedResetDeferred = false;
        self.common.awaitingFilteredRecovery = false;
        self.common.resetSucceededAwaitingIdentity = false;
        self.common.resetSucceededSeq = -1;
    }

    function shouldDeferSharedReset(store) {
        var targetStore = store;
        if (!targetStore) {
            var owner = getOwnerInstance();
            targetStore = owner && owner._Store;
        }
        var active = (targetStore && targetStore.activeForwarders) || [];
        var idx =
            typeof active.indexOf === 'function' ? active.indexOf(self) : -1;
        return (
            (idx === -1 || self.common.forwardingSuspended) &&
            isSharedHeapOwnedByOther(targetStore)
        );
    }

    function tryRecoverWithFilteredUser(store, filteredUserOrGetter) {
        if (isRecoveringIdentity) {
            return false;
        }
        if (store && store.isEnabled === false) {
            return false;
        }
        if (
            typeof window === 'undefined' ||
            !window.heap ||
            typeof window.heap.identify !== 'function'
        ) {
            return false;
        }
        var idType = self.common.userIdentificationType;
        if (idType === undefined || idType === null || idType === '') {
            return false;
        }
        if (
            filteredUserOrGetter === undefined ||
            filteredUserOrGetter === null
        ) {
            return false;
        }
        var targetUser =
            typeof filteredUserOrGetter === 'function'
                ? filteredUserOrGetter()
                : filteredUserOrGetter;
        if (!targetUser || typeof targetUser.getUserIdentities !== 'function') {
            return false;
        }
        var hasOwn = Object.prototype.hasOwnProperty;
        var uiObj = targetUser.getUserIdentities();
        var identities = uiObj && uiObj.userIdentities;
        if (
            !identities ||
            typeof identities !== 'object' ||
            !hasOwn.call(identities, idType) ||
            !identities[idType]
        ) {
            return false;
        }
        var id = identities[idType];
        self.common.userAttributes = {};
        try {
            isRecoveringIdentity = true;
            window.heap.identify(id);
            self.common.onHeapIdentify();
        } catch (e) {
            logResetError(e);
            return false;
        } finally {
            isRecoveringIdentity = false;
        }
        var mpid =
            typeof targetUser.getMPID === 'function'
                ? targetUser.getMPID()
                : null;
        if (mpid !== null && mpid !== undefined) {
            self.common.lastMpid = mpid;
            if (self.common.postLogoutEventMpid !== null) {
                recordPostLogoutEventGuard(mpid, store);
            }
        }
        self.common.forwardingSuspended = false;
        self.common.sharedResetDeferred = false;
        self.common.awaitingFilteredRecovery = false;
        self.common.resetSucceededAwaitingIdentity = false;
        self.common.resetSucceededSeq = -1;
        return true;
    }

    function snapshotIncomingAttrs(store) {
        if (
            !store ||
            typeof store.getUserAttributes !== 'function' ||
            store.mpid === undefined ||
            store.mpid === null
        ) {
            return null;
        }
        var raw = store.getUserAttributes(store.mpid);
        if (!raw || typeof raw !== 'object') {
            return {};
        }
        var copy = {};
        var keys = Object.keys(raw);
        for (var i = 0; i < keys.length; i++) {
            copy[keys[i]] = raw[keys[i]];
        }
        return copy;
    }

    function resolveIncomingUserAttrs(store, pendingUser) {
        if (
            pendingUser &&
            typeof pendingUser.getAllUserAttributes === 'function'
        ) {
            return pendingUser.getAllUserAttributes() || {};
        }
        if (
            store &&
            typeof store.getUserAttributes === 'function' &&
            store.mpid !== undefined &&
            store.mpid !== null
        ) {
            var raw = store.getUserAttributes(store.mpid) || {};
            var instance = getOwnerInstance(store);
            if (
                instance &&
                instance._Helpers &&
                typeof instance._Helpers.filterUserAttributes === 'function'
            ) {
                return instance._Helpers.filterUserAttributes(
                    raw,
                    self.userAttributeFilters
                );
            }
            return raw;
        }
        return null;
    }

    function resolveIncomingUserMpid(store, pendingUser) {
        var pendingMpid = null;
        if (pendingUser) {
            try {
                if (typeof pendingUser.getMPID === 'function') {
                    pendingMpid = pendingUser.getMPID();
                }
            } catch (e) {
                logResetError(e);
                pendingMpid = null;
            }
        }
        var hasPending = Common.hasMpidValue(pendingMpid);
        var hasStore = Boolean(store && Common.hasMpidValue(store.mpid));
        if (hasPending && Common.isValidMpid(pendingMpid)) {
            return pendingMpid;
        }
        if (hasStore && Common.isValidMpid(store.mpid)) {
            return store.mpid;
        }
        if (hasPending) {
            return pendingMpid;
        }
        if (hasStore) {
            return store.mpid;
        }
        return null;
    }

    function classifyPendingEvent(event, incomingMpid) {
        if (!event) {
            return 'invalid';
        }
        var eventMpid;
        try {
            eventMpid = event.MPID;
        } catch (e) {
            logResetError(e);
            return 'error';
        }
        var hasEventMpid = Common.hasMpidValue(eventMpid);
        var hasIncomingMpid = Common.hasMpidValue(incomingMpid);
        if (
            (hasEventMpid && !Common.isValidMpid(eventMpid)) ||
            (hasIncomingMpid && !Common.isValidMpid(incomingMpid))
        ) {
            return 'invalid';
        }
        if (!hasIncomingMpid || !hasEventMpid) {
            return 'allow';
        }
        return String(eventMpid) === String(incomingMpid)
            ? 'allow'
            : 'mismatch';
    }

    function shouldReplayPendingEvent(event, incomingMpid) {
        return classifyPendingEvent(event, incomingMpid) === 'allow';
    }

    function replayPendingLogoutOps(store, incomingMpid) {
        var ops = self.common.pendingLogoutOps;
        var pendingUser = self.common.pendingLogoutUser;
        var beforeAttrs = self.common.pendingLogoutBeforeAttrs;
        clearPendingLogoutState();
        if (!ops || !ops.length || self.common.forwardingSuspended) {
            return;
        }
        var incomingAttrs = resolveIncomingUserAttrs(store, pendingUser);
        var appliedSets = {};
        for (var i = 0; i < ops.length; i++) {
            var op = ops[i];
            if (op.type === 'set') {
                if (incomingAttrs !== null) {
                    if (
                        !Object.prototype.hasOwnProperty.call(
                            incomingAttrs,
                            op.key
                        ) ||
                        !Common.attrValuesEqual(
                            incomingAttrs[op.key],
                            op.value
                        ) ||
                        (Object.prototype.hasOwnProperty.call(
                            appliedSets,
                            op.key
                        ) &&
                            Common.attrValuesEqual(
                                appliedSets[op.key],
                                op.value
                            ))
                    ) {
                        continue;
                    }
                    appliedSets[op.key] = op.value;
                }
                setUserAttribute(op.key, op.value);
            } else if (op.type === 'remove') {
                if (incomingAttrs !== null) {
                    if (
                        Object.prototype.hasOwnProperty.call(
                            incomingAttrs,
                            op.key
                        )
                    ) {
                        continue;
                    }
                    var existed =
                        (self.common.userAttributes &&
                            Object.prototype.hasOwnProperty.call(
                                self.common.userAttributes,
                                op.key
                            )) ||
                        (beforeAttrs &&
                            Object.prototype.hasOwnProperty.call(
                                beforeAttrs,
                                op.key
                            ));
                    if (!existed) {
                        continue;
                    }
                }
                removeUserAttribute(op.key);
            } else if (op.type === 'event') {
                var eventCheck = classifyPendingEvent(op.event, incomingMpid);
                if (eventCheck !== 'allow') {
                    if (eventCheck === 'invalid') {
                        logResetError(
                            new Error('Dropped pending event with invalid MPID')
                        );
                    } else if (eventCheck === 'mismatch') {
                        logVerbose('Dropped pending event on MPID mismatch');
                    }
                    continue;
                }
                var eventRes = logEvent(op.event);
                if (eventRes && eventRes.error) {
                    logResetError(eventRes.error);
                }
            } else if (op.type === 'commerce') {
                var commerceCheck = classifyPendingEvent(
                    op.event,
                    incomingMpid
                );
                if (commerceCheck !== 'allow') {
                    if (commerceCheck === 'invalid') {
                        logResetError(
                            new Error(
                                'Dropped pending commerce event with invalid MPID'
                            )
                        );
                    } else if (commerceCheck === 'mismatch') {
                        logVerbose(
                            'Dropped pending commerce event on MPID mismatch'
                        );
                    }
                    continue;
                }
                var commerceRes = logEcommerceEvent(op.event);
                if (commerceRes && commerceRes.error) {
                    logResetError(commerceRes.error);
                }
            }
        }
    }

    function onLogoutPhase(phase, store, filteredUser) {
        var active = (store && store.activeForwarders) || [];
        var idx =
            typeof active.indexOf === 'function' ? active.indexOf(self) : -1;

        if (phase === 0) {
            self.common.awaitingFilteredRecovery = false;
            self.common.resetSucceededAwaitingIdentity = false;
            self.common.resetSucceededSeq = -1;
            if (!isInitialized && logoutPhaseState !== 1) {
                return false;
            }
            if (
                (idx === -1 ||
                    self.common.forwardingSuspended ||
                    self.common.sharedResetDeferred) &&
                isSharedHeapOwnedByOther(store)
            ) {
                self.common.userAttributes = {};
                self.common.logoutHandled = true;
                self.common.pendingLogoutOps = [];
                self.common.pendingLogoutUser = null;
                self.common.pendingLogoutBeforeAttrs = snapshotIncomingAttrs(
                    store
                );
                logoutPhaseState = 2;
                return true;
            }
            var result = self.common.resetSession();
            if (result.ok) {
                self.common.logoutHandled = true;
                self.common.pendingLogoutOps = [];
                self.common.pendingLogoutUser = null;
                self.common.pendingLogoutBeforeAttrs = snapshotIncomingAttrs(
                    store
                );
                logoutPhaseState = 2;
            } else {
                if (idx !== -1) {
                    active.splice(idx, 1);
                }
                self.common.logoutHandled = false;
                clearPendingLogoutState();
                logoutPhaseState = 3;
                logResetError(result.error);
            }
            return true;
        }

        if (phase === 1) {
            self.common.awaitingFilteredRecovery = false;
            self.common.resetSucceededAwaitingIdentity = false;
            self.common.resetSucceededSeq = -1;
            if (logoutPhaseState === 2) {
                if (idx === -1) {
                    clearPendingLogoutState();
                    if (
                        isSharedHeapOwnedByOther(store) &&
                        !self.common.sharedResetDeferred
                    ) {
                        self.common.forwardingSuspended = true;
                    }
                }
                logoutPhaseState = 0;
                return true;
            }
            if (logoutPhaseState === 3) {
                if (idx !== -1) {
                    active.splice(idx, 1);
                }
                clearPendingLogoutState();
                logoutPhaseState = 1;
                return true;
            }
            return false;
        }

        if (phase === 2) {
            self.common.logoutHandled = false;
            self.common.awaitingFilteredRecovery = false;
            self.common.resetSucceededAwaitingIdentity = false;
            self.common.resetSucceededSeq = -1;
            var incomingMpid = resolveIncomingUserMpid(
                store,
                self.common.pendingLogoutUser
            );
            if (logoutPhaseState === 3) {
                clearPendingLogoutState();
                logoutPhaseState = 1;
            } else if (logoutPhaseState === 2) {
                clearPendingLogoutState();
                if (
                    isSharedHeapOwnedByOther(store) &&
                    !self.common.sharedResetDeferred
                ) {
                    self.common.forwardingSuspended = true;
                }
                logoutPhaseState = 0;
            } else if (idx !== -1 && (!store || store.isEnabled !== false)) {
                var heapForReplay = syncHeapObject();
                var unverifiedNoGetId =
                    hasOtherActiveHeapInstance(store) &&
                    lastHeapOwner === HEAP_OWNER_NONE &&
                    ownResetSeq !== heapIdentitySeq &&
                    !(
                        heapForReplay &&
                        typeof heapForReplay.getIdentity === 'function'
                    );
                if (isSharedHeapOwnedByOther(store) || unverifiedNoGetId) {
                    clearPendingLogoutState();
                    if (unverifiedNoGetId || !self.common.sharedResetDeferred) {
                        self.common.forwardingSuspended = true;
                    }
                } else {
                    replayPendingLogoutOps(store, incomingMpid);
                }
            } else {
                clearPendingLogoutState();
                if (
                    isSharedHeapOwnedByOther(store) &&
                    !self.common.sharedResetDeferred
                ) {
                    self.common.forwardingSuspended = true;
                }
            }
            recordPostLogoutEventGuard(incomingMpid, store);
            return false;
        }

        function handleTwoArgPhaseThree() {
            if (store && store.isEnabled === false) {
                self.common.awaitingFilteredRecovery = false;
                return false;
            }
            self.common.awaitingFilteredRecovery = true;
            if (logoutPhaseState === 1) {
                logoutPhaseState = 0;
            }
            return true;
        }

        if (phase === 3) {
            if (logoutPhaseState === 2) {
                return true;
            }
            if (logoutPhaseState === 3) {
                return false;
            }
            if (self.common.forwardingSuspended) {
                if (isRecoveringIdentity) {
                    return false;
                }
                if (
                    arguments.length < 3 &&
                    self.common.canTrustResetSuccess()
                ) {
                    if (
                        !(store && store.isEnabled === false) &&
                        !isSharedHeapOwnedByOther(store) &&
                        !isHeapIdentityNonEmpty(syncHeapObject()) &&
                        !currentUserMayHaveConfiguredIdentity(store)
                    ) {
                        clearResetSuspension();
                        if (logoutPhaseState === 1) {
                            logoutPhaseState = 0;
                        }
                        return true;
                    }
                    return handleTwoArgPhaseThree();
                }
                if (isSharedHeapOwnedByOther(store)) {
                    if (!tryRecoverWithFilteredUser(store, filteredUser)) {
                        if (arguments.length < 3) {
                            return handleTwoArgPhaseThree();
                        }
                        self.common.awaitingFilteredRecovery = false;
                        return false;
                    }
                } else if (
                    hasOtherActiveHeapInstance(store) &&
                    (lastHeapOwner === null ||
                        lastHeapOwner === HEAP_OWNER_NONE)
                ) {
                    clearResetSuspension();
                } else {
                    var retry = self.common.resetSession();
                    if (!retry.ok) {
                        logResetError(retry.error);
                        if (!tryRecoverWithFilteredUser(store, filteredUser)) {
                            if (arguments.length < 3) {
                                return handleTwoArgPhaseThree();
                            }
                            self.common.awaitingFilteredRecovery = false;
                            return false;
                        }
                    } else {
                        self.common.awaitingFilteredRecovery = false;
                        if (
                            !tryRecoverWithFilteredUser(store, filteredUser) &&
                            arguments.length < 3 &&
                            ((store && store.isEnabled === false) ||
                                currentUserMayHaveConfiguredIdentity(store))
                        ) {
                            self.common.forwardingSuspended = true;
                            self.common.resetSucceededAwaitingIdentity = true;
                            self.common.resetSucceededSeq = heapIdentitySeq;
                            return handleTwoArgPhaseThree();
                        }
                    }
                }
            }
            if (logoutPhaseState === 1) {
                logoutPhaseState = 0;
            }
            return true;
        }

        if (phase === 4) {
            if (logoutPhaseState === 1 || logoutPhaseState === 3) {
                return false;
            }
            if (!self.common.forwardingSuspended) {
                return true;
            }
            return Boolean(self.common.awaitingFilteredRecovery);
        }

        return false;
    }

    function processEvent(event) {
        var reportEvent = false;
        if (isInitialized) {
            try {
                if (event.EventDataType === MessageType.SessionStart) {
                    reportEvent = logSessionStart(event);
                } else if (event.EventDataType === MessageType.SessionEnd) {
                    reportEvent = logSessionEnd(event);
                } else if (event.EventDataType === MessageType.CrashReport) {
                    reportEvent = logError(event);
                } else if (event.EventDataType === MessageType.PageView) {
                    reportEvent = logPageView(event);
                } else if (
                    event.EventDataType === MessageType.Commerce ||
                    event.EventDataType === MessageType.PageEvent ||
                    event.EventDataType === MessageType.Media
                ) {
                    if (!self.common.pendingLogoutOps) {
                        var activePostLogoutMpid = resolveActivePostLogoutMpid();
                        if (
                            activePostLogoutMpid === SHARED_HEAP_DEFERRED ||
                            !shouldReplayPendingEvent(
                                event,
                                activePostLogoutMpid
                            )
                        ) {
                            return 'Dropped mismatched MPID event on ' + name;
                        }
                    }
                    if (event.EventDataType === MessageType.Commerce) {
                        reportEvent = logEcommerceEvent(event);
                    } else {
                        reportEvent = logEvent(event);
                    }
                }
                if (reportEvent === true && reportingService) {
                    reportingService(self, event);
                    return 'Successfully sent to ' + name;
                } else {
                    return (
                        'Error logging event or event type not supported on forwarder ' +
                        name
                    );
                }
            } catch (e) {
                return 'Failed to send to ' + name + ' ' + e;
            }
        } else {
            eventQueue.push(event);
            return (
                "Can't send to forwarder " +
                name +
                ', not initialized. Event added to queue.'
            );
        }
    }

    function logSessionStart(event) {
        try {
            return SessionHandler.onSessionStart(event);
        } catch (e) {
            return {
                error: 'Error starting session on forwarder ' + name + '; ' + e,
            };
        }
    }

    function logSessionEnd(event) {
        try {
            return SessionHandler.onSessionEnd(event);
        } catch (e) {
            return {
                error: 'Error ending session on forwarder ' + name + '; ' + e,
            };
        }
    }

    function logError(event) {
        try {
            return self.eventHandler.logError(event);
        } catch (e) {
            return {
                error: 'Error logging error on forwarder ' + name + '; ' + e,
            };
        }
    }

    function logPageView(event) {
        try {
            return self.eventHandler.logPageView(event);
        } catch (e) {
            return {
                error:
                    'Error logging page view on forwarder ' + name + '; ' + e,
            };
        }
    }

    function logEvent(event) {
        try {
            return self.eventHandler.logEvent(event);
        } catch (e) {
            return {
                error: 'Error logging event on forwarder ' + name + '; ' + e,
            };
        }
    }

    function logEcommerceEvent(event) {
        try {
            return self.commerceHandler.logCommerceEvent(event);
        } catch (e) {
            return {
                error:
                    'Error logging purchase event on forwarder ' +
                    name +
                    '; ' +
                    e,
            };
        }
    }

    function setUserAttribute(key, value) {
        if (isInitialized) {
            try {
                self.userAttributeHandler.onSetUserAttribute(
                    key,
                    value,
                    forwarderSettings
                );
                return 'Successfully set user attribute on forwarder ' + name;
            } catch (e) {
                return (
                    'Error setting user attribute on forwarder ' +
                    name +
                    '; ' +
                    e
                );
            }
        } else {
            return (
                "Can't set user attribute on forwarder " +
                name +
                ', not initialized'
            );
        }
    }

    function removeUserAttribute(key) {
        if (isInitialized) {
            try {
                self.userAttributeHandler.onRemoveUserAttribute(
                    key,
                    forwarderSettings
                );
                return (
                    'Successfully removed user attribute on forwarder ' + name
                );
            } catch (e) {
                return (
                    'Error removing user attribute on forwarder ' +
                    name +
                    '; ' +
                    e
                );
            }
        } else {
            return (
                "Can't remove user attribute on forwarder " +
                name +
                ', not initialized'
            );
        }
    }

    function setUserIdentity(id, type) {
        if (isInitialized) {
            try {
                self.identityHandler.onSetUserIdentity(
                    forwarderSettings,
                    id,
                    type
                );
                return 'Successfully set user Identity on forwarder ' + name;
            } catch (e) {
                return (
                    'Error removing user attribute on forwarder ' +
                    name +
                    '; ' +
                    e
                );
            }
        } else {
            return (
                "Can't call setUserIdentity on forwarder " +
                name +
                ', not initialized'
            );
        }
    }

    function onUserIdentified(user) {
        if (isInitialized) {
            try {
                self.identityHandler.onUserIdentified(user);

                return (
                    'Successfully called onUserIdentified on forwarder ' + name
                );
            } catch (e) {
                return {
                    error:
                        'Error calling onUserIdentified on forwarder ' +
                        name +
                        '; ' +
                        e,
                };
            }
        } else {
            return (
                "Can't set new user identities on forwader  " +
                name +
                ', not initialized'
            );
        }
    }

    function onIdentifyComplete(user, filteredIdentityRequest) {
        if (isInitialized) {
            try {
                self.identityHandler.onIdentifyComplete(
                    user,
                    filteredIdentityRequest
                );

                return (
                    'Successfully called onIdentifyComplete on forwarder ' +
                    name
                );
            } catch (e) {
                return {
                    error:
                        'Error calling onIdentifyComplete on forwarder ' +
                        name +
                        '; ' +
                        e,
                };
            }
        } else {
            return (
                "Can't call onIdentifyCompleted on forwader  " +
                name +
                ', not initialized'
            );
        }
    }

    function onLoginComplete(user, filteredIdentityRequest) {
        if (isInitialized) {
            try {
                self.identityHandler.onLoginComplete(
                    user,
                    filteredIdentityRequest
                );

                return (
                    'Successfully called onLoginComplete on forwarder ' + name
                );
            } catch (e) {
                return {
                    error:
                        'Error calling onLoginComplete on forwarder ' +
                        name +
                        '; ' +
                        e,
                };
            }
        } else {
            return (
                "Can't call onLoginComplete on forwader  " +
                name +
                ', not initialized'
            );
        }
    }

    function onLogoutComplete(user, filteredIdentityRequest) {
        if (isInitialized) {
            try {
                self.identityHandler.onLogoutComplete(
                    user,
                    filteredIdentityRequest
                );

                return (
                    'Successfully called onLogoutComplete on forwarder ' + name
                );
            } catch (e) {
                return {
                    error:
                        'Error calling onLogoutComplete on forwarder ' +
                        name +
                        '; ' +
                        e,
                };
            }
        } else {
            return (
                "Can't call onLogoutComplete on forwader  " +
                name +
                ', not initialized'
            );
        }
    }

    function onModifyComplete(user, filteredIdentityRequest) {
        if (isInitialized) {
            try {
                self.identityHandler.onModifyComplete(
                    user,
                    filteredIdentityRequest
                );

                return (
                    'Successfully called onModifyComplete on forwarder ' + name
                );
            } catch (e) {
                return {
                    error:
                        'Error calling onModifyComplete on forwarder ' +
                        name +
                        '; ' +
                        e,
                };
            }
        } else {
            return (
                "Can't call onModifyComplete on forwader  " +
                name +
                ', not initialized'
            );
        }
    }

    function setOptOut(isOptingOutBoolean) {
        if (isInitialized) {
            try {
                self.initialization.setOptOut(isOptingOutBoolean);

                return 'Successfully called setOptOut on forwarder ' + name;
            } catch (e) {
                return {
                    error:
                        'Error calling setOptOut on forwarder ' +
                        name +
                        '; ' +
                        e,
                };
            }
        } else {
            return (
                "Can't call setOptOut on forwader  " +
                name +
                ', not initialized'
            );
        }
    }

    this.init = initForwarder;
    this.process = processEvent;
    this.setUserAttribute = setUserAttribute;
    this.removeUserAttribute = removeUserAttribute;
    this.onUserIdentified = onUserIdentified;
    this.setUserIdentity = setUserIdentity;
    this.onIdentifyComplete = onIdentifyComplete;
    this.onLoginComplete = onLoginComplete;
    this.onLogoutComplete = onLogoutComplete;
    this.onModifyComplete = onModifyComplete;
    this.setOptOut = setOptOut;
    this._lt = onLogoutPhase;
};

function getId() {
    return moduleId;
}

function isObject(val) {
    return (
        val != null && typeof val === 'object' && Array.isArray(val) === false
    );
}

function register(config) {
    if (!config) {
        console.log(
            'You must pass a config object to register the kit ' + name
        );
        return;
    }

    if (!isObject(config)) {
        console.log(
            "'config' must be an object. You passed in a " + typeof config
        );
        return;
    }

    if (isObject(config.kits)) {
        config.kits[name] = {
            constructor: constructor,
        };
    } else {
        config.kits = {};
        config.kits[name] = {
            constructor: constructor,
        };
    }
    console.log(
        'Successfully registered ' + name + ' to your mParticle configuration'
    );
}

if (typeof window !== 'undefined') {
    if (window && window.mParticle && window.mParticle.addForwarder) {
        window.mParticle.addForwarder({
            name: name,
            constructor: constructor,
            getId: getId,
        });
    }
}

module.exports = {
    name: name,
    register: register,
};
