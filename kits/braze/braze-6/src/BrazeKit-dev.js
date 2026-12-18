window.braze = require('@braze/web-sdk');
//  Copyright 2015 mParticle, Inc.
//
//  Licensed under the Apache License, Version 2.0 (the "License");
//  you may not use this file except in compliance with the License.
//  You may obtain a copy of the License at
//
//      http://www.apache.org/licenses/LICENSE-2.0
//
//  Unless required by applicable law or agreed to in writing, software
//  distributed under the License is distributed on an "AS IS" BASIS,
//  WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
//  See the License for the specific language governing permissions and
//  limitations under the License.

// This should remain Appboy and not Braze until the core SDK is able to parse the moduleID and not the name (go.mparticle.com/work/SQDSDKS-4655)
var name = 'Appboy',
    suffix = 'v6',
    moduleId = 28,
    version = process.env.PACKAGE_VERSION,
    MessageType = {
        PageView: 3,
        PageEvent: 4,
        Commerce: 16,
    },
    CommerceEventType = mParticle.CommerceEventType;

var managedKitSeq = 0;

var clusterMapping = {
    '01': 'sdk.iad-01.braze.com',
    '02': 'sdk.iad-02.braze.com',
    '03': 'sdk.iad-03.braze.com',
    '04': 'sdk.iad-04.braze.com',
    '05': 'sdk.iad-05.braze.com',
    '06': 'sdk.iad-06.braze.com',
    '07': 'sdk.iad-07.braze.com',
    '08': 'sdk.iad-08.braze.com',
    EU: 'sdk.fra-01.braze.eu',
    EU02: 'sdk.fra-02.braze.eu',
    AU: 'sdk.au-01.braze.com',
};

var constructor = function() {
    var self = this,
        forwarderSettings,
        options = {},
        reportingService,
        hasConsentMappings,
        parsedConsentMappings,
        parsedSubscriptionGroupMapping = {},
        mpCustomFlags;

    self.name = name;
    self.suffix = suffix;

    var DefaultAttributeMethods = {
        $LastName: 'setLastName',
        $FirstName: 'setFirstName',
        Email: 'setEmail',
        $Gender: 'setGender',
        $Country: 'setCountry',
        $City: 'setHomeCity',
        $Mobile: 'setPhoneNumber',
        $Age: 'setDateOfBirth',
        last_name: 'setLastName',
        first_name: 'setFirstName',
        email: 'setEmail',
        gender: 'setGender',
        country: 'setCountry',
        home_city: 'setHomeCity',
        email_subscribe: 'setEmailNotificationSubscriptionType',
        push_subscribe: 'setPushNotificationSubscriptionType',
        phone: 'setPhoneNumber',
        dob: 'setDateOfBirth',
    };

    var bundleCommerceEventData = false;
    var forwardSkuAsProductName = false;
    var useEcommerceRecommendedEvents = false;

    var RECOMMENDED_ECOMMERCE_SOURCE = 'web';
    var RECOMMENDED_CART_UPDATED_EVENT_NAME = 'ecommerce.cart_updated';
    var RECOMMENDED_CHECKOUT_STARTED_EVENT_NAME = 'ecommerce.checkout_started';
    var RECOMMENDED_PRODUCT_VIEWED_EVENT_NAME = 'ecommerce.product_viewed';
    var RECOMMENDED_ORDER_PLACED_EVENT_NAME = 'ecommerce.order_placed';
    var RECOMMENDED_ORDER_REFUNDED_EVENT_NAME = 'ecommerce.order_refunded';
    var RECOMMENDED_IMAGE_URL_ATTRIBUTES = ['image_url', 'Image URL'];
    var RECOMMENDED_PRODUCT_URL_ATTRIBUTES = ['product_url', 'Product URL'];
    var RECOMMENDED_CART_ID_ATTRIBUTE = 'cart_id';
    var RECOMMENDED_CHECKOUT_ID_ATTRIBUTE = 'checkout_id';
    var RECOMMENDED_SUBTOTAL_VALUE_ATTRIBUTE = 'subtotal_value';
    // Attribute-name overrides from the connection settings. Each is the
    // customer-configured attribute that holds the value, or null when
    // unconfigured, in which case the defaults above are used.
    var mappedCartIdAttribute = null;
    var mappedCheckoutIdAttribute = null;
    var mappedImageUrlAttribute = null;
    var mappedProductUrlAttribute = null;
    var mappedSubtotalValueAttribute = null;

    var brazeConsentKeys = [
        '$google_ad_user_data',
        '$google_ad_personalization',
    ];

    var latestUserBrazeConsentString;
    var managedMode = false;
    var managedCapability = null;
    var pendingManagedProfileContext = null;
    var managedDeferredInit = null;
    var managedBrazeRunning = false;
    var managedSessionOpened = false;
    var managedForwardingAllowed = false;
    var activeManagedBinding = null;
    var lastManagedConsentAppliedKey = null;
    var lastManagedIdentityGeneration = -1;
    var managedWebPushPrimed = false;
    var managedGrantedKeysByMpid = {};
    var pendingManagedWithdrawalsByMpid = {};
    var managedIdentityGen = 0;
    var managedConsentGen = 0;
    var managedLifecycleSeq = 0;

    var googleToBrazeConsentMap = {
        google_ad_user_data: '$google_ad_user_data',
        google_ad_personalization: '$google_ad_personalization',
    };

    function isNonEmptyString(val) {
        return typeof val === 'string' && val.trim().length > 0;
    }

    function isValidManagedEnvelope(env) {
        if (!isObject(env) || !Object.isFrozen(env)) {
            return false;
        }
        var kd = isObject(env.kitDigests) ? env.kitDigests : null;
        if (!kd || !Object.isFrozen(kd)) {
            return false;
        }
        var keys = Object.keys(kd);
        if (!keys.length) {
            return false;
        }
        for (var i = 0; i < keys.length; i++) {
            if (!isNonEmptyString(kd[keys[i]])) {
                return false;
            }
        }
        return (
            env.schemaVersion === 1 &&
            env.runtimeClass === 'managed-v3' &&
            isNonEmptyString(env.installationId) &&
            (env.coreVersion == null || typeof env.coreVersion === 'string') &&
            (env.coreSourceSha == null || typeof env.coreSourceSha === 'string')
        );
    }

    function buildManagedProfileContext(
        filteredUser,
        consentSource,
        isLoggedIn
    ) {
        if (!filteredUser || !managedCapability) {
            return null;
        }
        var raw =
            typeof filteredUser.getUserIdentities === 'function' &&
            filteredUser.getUserIdentities()
                ? filteredUser.getUserIdentities().userIdentities || {}
                : {};
        var ids = {};
        for (var k in raw) {
            if (
                Object.prototype.hasOwnProperty.call(raw, k) &&
                typeof raw[k] === 'string'
            ) {
                ids[k] = raw[k];
            }
        }
        var cObj =
            consentSource && typeof consentSource.getConsentState === 'function'
                ? consentSource.getConsentState()
                : consentSource;
        var gdpr =
            cObj && typeof cObj.getGDPRConsentState === 'function'
                ? cObj.getGDPRConsentState()
                : null;
        var gdprSnap = null;
        if (isObject(gdpr)) {
            gdprSnap = {};
            for (var p in gdpr) {
                if (
                    Object.prototype.hasOwnProperty.call(gdpr, p) &&
                    gdpr[p] &&
                    typeof gdpr[p].Consented === 'boolean'
                ) {
                    gdprSnap[p.toLowerCase()] = gdpr[p].Consented;
                }
            }
            Object.freeze(gdprSnap);
        }
        var mpid =
            typeof filteredUser.getMPID === 'function'
                ? filteredUser.getMPID() || null
                : null;
        return Object.freeze({
            mpid: mpid,
            approvedIdentities: Object.freeze(ids),
            gdprConsentState: gdprSnap,
            isLoggedIn: isLoggedIn === true,
            consentGeneration: managedConsentGen,
            identityGeneration: managedIdentityGen,
            initGeneration: managedCapability.initGeneration,
        });
    }

    function retryPendingManagedWithdrawal() {
        if (
            !managedMode ||
            !activeManagedBinding ||
            !pendingManagedWithdrawalsByMpid[activeManagedBinding.mpid]
        ) {
            return;
        }
        var pending =
            pendingManagedWithdrawalsByMpid[activeManagedBinding.mpid];
        var res = onManagedConsentWithdrawal(pending);
        if (res && res.status === 'queued_locally') {
            delete pendingManagedWithdrawalsByMpid[activeManagedBinding.mpid];
        }
    }

    function onManagedRuntime(type, arg1, arg2, arg3, arg4) {
        if (type === 'b') {
            if (isValidManagedEnvelope(arg1) && typeof arg2 === 'function') {
                var instName =
                    typeof self._instanceName === 'string'
                        ? self._instanceName
                        : 'default_instance';
                var initGen =
                    typeof self._initGeneration === 'number'
                        ? self._initGeneration
                        : 0;
                bindManagedCapability(
                    Object.freeze({
                        schemaVersion: 1,
                        runtimeClass: 'managed-v3',
                        installationId: arg1.installationId,
                        instanceName: instName,
                        initGeneration: initGen,
                        kitInstanceToken: [
                            arg1.installationId,
                            instName,
                            String(initGen),
                            String(++managedKitSeq),
                        ].join(':'),
                        isCurrent: arg2,
                    })
                );
            } else {
                bindManagedCapability(null);
            }
            return;
        }
        if (type === 'i') {
            retryPendingManagedWithdrawal();
            setManagedProfileContext(
                arg3 ? buildManagedProfileContext(arg1, arg2, arg4) : null
            );
            return;
        }
        if (type === 'c') {
            retryPendingManagedWithdrawal();
            onManagedConsentUpdate(
                arg3 ? buildManagedProfileContext(arg1, arg2, arg4) : null
            );
            return;
        }
        if (type === 'u') {
            managedIdentityGen += 1;
            retryPendingManagedWithdrawal();
            onManagedUserIdentified(
                arg3 ? buildManagedProfileContext(arg1, arg2, arg4) : null
            );
            return;
        }
        if (type === 'w') {
            managedConsentGen += 1;
            var ctx = buildManagedProfileContext(arg1, arg2);
            if (arg4) {
                onManagedConsentUpdate(arg3 ? ctx : null);
            }
            if (ctx) {
                onManagedConsentWithdrawal(ctx);
            }
        }
    }

    function isValidManagedCapability(cap) {
        return (
            isObject(cap) &&
            Object.isFrozen(cap) &&
            cap.schemaVersion === 1 &&
            cap.runtimeClass === 'managed-v3' &&
            typeof cap.installationId === 'string' &&
            cap.installationId.length > 0 &&
            typeof cap.initGeneration === 'number' &&
            typeof cap.isCurrent === 'function' &&
            cap.isCurrent() === true
        );
    }

    function resolveManagedBrazeId(ctx) {
        if (!isObject(ctx)) {
            return null;
        }
        if (
            typeof ctx.selectedBrazeId === 'string' &&
            ctx.selectedBrazeId.length > 0
        ) {
            return ctx.selectedBrazeId;
        }
        var idType =
            forwarderSettings &&
            typeof forwarderSettings.userIdentificationType === 'string'
                ? forwarderSettings.userIdentificationType
                : '';
        if (!idType) {
            return null;
        }
        if (idType === 'MPID') {
            return ctx.mpid ? String(ctx.mpid) : null;
        }
        if (!isObject(ctx.approvedIdentities)) {
            return null;
        }
        var val = ctx.approvedIdentities[idType.toLowerCase()];
        return typeof val === 'string' && val.length > 0 ? val : null;
    }

    function resolveManagedMappedConsent(ctx) {
        if (!isObject(ctx)) {
            return null;
        }
        if (
            isObject(ctx.mappedConsentState) &&
            Object.isFrozen(ctx.mappedConsentState)
        ) {
            return ctx.mappedConsentState;
        }
        if (
            !hasConsentMappings ||
            !isObject(ctx.gdprConsentState) ||
            !Object.isFrozen(ctx.gdprConsentState) ||
            !Array.isArray(parsedConsentMappings)
        ) {
            return null;
        }
        var mapped = {};
        var missing = {};
        for (var i = 0; i < parsedConsentMappings.length; i++) {
            var entry = parsedConsentMappings[i];
            var bk =
                entry && typeof entry.value === 'string'
                    ? googleToBrazeConsentMap[entry.value]
                    : null;
            if (!bk) {
                continue;
            }
            if (
                typeof entry.map !== 'string' ||
                entry.map.trim().length === 0
            ) {
                return Object.freeze({});
            }
            var purpose = entry.map.toLowerCase();
            if (typeof ctx.gdprConsentState[purpose] === 'boolean') {
                if (ctx.gdprConsentState[purpose] === false) {
                    mapped[bk] = false;
                } else if (!Object.prototype.hasOwnProperty.call(mapped, bk)) {
                    mapped[bk] = true;
                }
            } else {
                missing[bk] = true;
            }
        }
        for (var k in missing) {
            if (
                Object.prototype.hasOwnProperty.call(missing, k) &&
                mapped[k] !== false
            ) {
                delete mapped[k];
            }
        }
        return Object.freeze(mapped);
    }

    function recordManagedGrantedKeys(mpid, mappedConsent) {
        if (!mpid || !isObject(mappedConsent)) {
            return;
        }
        if (!managedGrantedKeysByMpid[mpid]) {
            managedGrantedKeysByMpid[mpid] = {};
        }
        for (var k in mappedConsent) {
            if (
                Object.prototype.hasOwnProperty.call(mappedConsent, k) &&
                mappedConsent[k] === true
            ) {
                managedGrantedKeysByMpid[mpid][k] = true;
            }
        }
    }

    function isValidApprovedProfileContext(ctx, cap) {
        return (
            isObject(ctx) &&
            Object.isFrozen(ctx) &&
            isObject(ctx.approvedIdentities) &&
            Object.isFrozen(ctx.approvedIdentities) &&
            ctx.initGeneration === cap.initGeneration &&
            typeof ctx.mpid === 'string' &&
            ctx.mpid.length > 0
        );
    }

    function getConfiguredBrazeConsentKeys() {
        var keys = [];
        if (!Array.isArray(parsedConsentMappings)) {
            return keys;
        }
        for (var i = 0; i < parsedConsentMappings.length; i++) {
            var entry = parsedConsentMappings[i];
            var mappedKey =
                entry && entry.value
                    ? googleToBrazeConsentMap[entry.value]
                    : null;
            if (
                mappedKey &&
                brazeConsentKeys.indexOf(mappedKey) !== -1 &&
                keys.indexOf(mappedKey) === -1
            ) {
                keys.push(mappedKey);
            }
        }
        return keys;
    }

    function isManagedConsentApprovedForStart(ctx) {
        if (!hasConsentMappings) {
            return true;
        }
        var mappedConsent = resolveManagedMappedConsent(ctx);
        if (!isObject(mappedConsent) || !Object.isFrozen(mappedConsent)) {
            return false;
        }
        var requiredKeys = getConfiguredBrazeConsentKeys();
        if (requiredKeys.length === 0) {
            return false;
        }
        for (var i = 0; i < requiredKeys.length; i++) {
            if (mappedConsent[requiredKeys[i]] !== true) {
                return false;
            }
        }
        return true;
    }

    function normalizeBrazeId(id) {
        return typeof id === 'string' && id.length > 0 ? id : null;
    }

    function getLiveBrazeUser() {
        return braze && typeof braze.getUser === 'function'
            ? braze.getUser()
            : null;
    }

    function getLiveBrazeUserId(liveUser) {
        if (!liveUser || typeof liveUser.getUserId !== 'function') {
            return undefined;
        }
        return normalizeBrazeId(liveUser.getUserId());
    }

    function canManagedForward() {
        if (
            !managedBrazeRunning ||
            !managedSessionOpened ||
            !managedForwardingAllowed ||
            activeManagedBinding === null ||
            !isValidManagedCapability(managedCapability)
        ) {
            return false;
        }
        var liveUser = getLiveBrazeUser();
        if (!liveUser) {
            return false;
        }
        var liveUserId = getLiveBrazeUserId(liveUser);
        return liveUserId === activeManagedBinding.approvedBrazeId;
    }

    function applyManagedConsentState(ctx, cap) {
        if (!hasConsentMappings) {
            return true;
        }
        var mappedConsent = resolveManagedMappedConsent(ctx);
        var brazeId = resolveManagedBrazeId(ctx);
        if (!isObject(mappedConsent)) {
            return false;
        }
        var requiredKeys = getConfiguredBrazeConsentKeys();
        if (requiredKeys.length === 0) {
            return false;
        }
        var payloadPairs = [];
        for (var k = 0; k < requiredKeys.length; k++) {
            payloadPairs.push(
                requiredKeys[k] + '=' + String(mappedConsent[requiredKeys[k]])
            );
        }
        var dedupKey = [
            cap.installationId,
            String(cap.initGeneration),
            ctx.mpid,
            brazeId || '',
            payloadPairs.join(','),
        ].join('|');
        if (lastManagedConsentAppliedKey === dedupKey) {
            return true;
        }
        var liveUser = getLiveBrazeUser();
        if (
            !liveUser ||
            getLiveBrazeUserId(liveUser) !== brazeId ||
            typeof liveUser.setCustomUserAttribute !== 'function'
        ) {
            return false;
        }
        var allWritten = true;
        for (var i = 0; i < requiredKeys.length; i++) {
            var key = requiredKeys[i];
            try {
                var written = liveUser.setCustomUserAttribute(
                    key,
                    mappedConsent[key]
                );
                if (written === true) {
                    if (mappedConsent[key] === true && ctx.mpid) {
                        if (!managedGrantedKeysByMpid[ctx.mpid]) {
                            managedGrantedKeysByMpid[ctx.mpid] = {};
                        }
                        managedGrantedKeysByMpid[ctx.mpid][key] = true;
                    }
                } else {
                    allWritten = false;
                }
            } catch (e) {
                allWritten = false;
            }
        }
        if (allWritten) {
            lastManagedConsentAppliedKey = dedupKey;
            if (ctx.mpid) {
                delete pendingManagedWithdrawalsByMpid[ctx.mpid];
            }
        }
        return allWritten;
    }

    function bindManagedCapability(capability) {
        managedMode = true;
        managedCapability = capability;
        pendingManagedProfileContext = null;
        managedDeferredInit = null;
        managedBrazeRunning = false;
        managedSessionOpened = false;
        managedForwardingAllowed = false;
        activeManagedBinding = null;
        lastManagedConsentAppliedKey = null;
        lastManagedIdentityGeneration = -1;
        managedWebPushPrimed = false;
        managedGrantedKeysByMpid = {};
        pendingManagedWithdrawalsByMpid = {};
        managedIdentityGen = 0;
        managedConsentGen = 0;
        managedLifecycleSeq += 1;
    }

    function setManagedProfileContext(context) {
        managedLifecycleSeq += 1;
        pendingManagedProfileContext = context;
    }

    function activateManagedProfileBinding(context) {
        var brazeId = resolveManagedBrazeId(context);
        var liveUser = getLiveBrazeUser();
        if (
            brazeId === null &&
            activeManagedBinding &&
            activeManagedBinding.mpid !== context.mpid &&
            (activeManagedBinding.approvedBrazeId !== null ||
                activeManagedBinding.boundEmail !== null)
        ) {
            managedForwardingAllowed = false;
            return false;
        }
        if (brazeId && getLiveBrazeUserId(liveUser) !== brazeId) {
            kitLogger('braze.changeUser');
            braze.changeUser(brazeId);
            liveUser = getLiveBrazeUser();
        }
        if (!liveUser || getLiveBrazeUserId(liveUser) !== brazeId) {
            if (
                !activeManagedBinding ||
                !liveUser ||
                getLiveBrazeUserId(liveUser) !==
                    activeManagedBinding.approvedBrazeId
            ) {
                activeManagedBinding = null;
            }
            managedForwardingAllowed = false;
            return false;
        }
        if (context.approvedIdentities.email) {
            kitLogger('braze.getUser().setEmail');
            liveUser.setEmail(context.approvedIdentities.email);
        }
        activeManagedBinding = {
            mpid: context.mpid,
            approvedBrazeId: brazeId,
            boundEmail: context.approvedIdentities.email || null,
            identityGeneration: context.identityGeneration,
            consentGeneration: context.consentGeneration,
            initGeneration: context.initGeneration,
        };
        if (
            hasConsentMappings &&
            !applyManagedConsentState(context, managedCapability)
        ) {
            managedForwardingAllowed = false;
            return false;
        }
        managedForwardingAllowed = true;
        return true;
    }

    function completeManagedDeferredInit(deferred, context) {
        var brazeId = resolveManagedBrazeId(context);
        try {
            if (brazeId !== null) {
                var identifiedFinished = finishManagedBrazeInitialization(
                    deferred.forwarderSettings,
                    context,
                    managedCapability
                );
                if (identifiedFinished && managedSessionOpened) {
                    managedDeferredInit = null;
                }
                return identifiedFinished;
            }
            if (context.isLoggedIn !== true) {
                var liveUser = getLiveBrazeUser();
                if (liveUser && getLiveBrazeUserId(liveUser) === null) {
                    var anonFinished = finishManagedBrazeInitialization(
                        deferred.forwarderSettings,
                        context,
                        managedCapability
                    );
                    if (anonFinished && managedSessionOpened) {
                        managedDeferredInit = null;
                    }
                    return anonFinished;
                }
            }
        } catch (e) {
            managedBrazeRunning = false;
            managedSessionOpened = false;
            managedForwardingAllowed = false;
            activeManagedBinding = null;
            return false;
        }
        return false;
    }

    function onManagedConsentUpdate(context) {
        if (!managedMode) {
            return false;
        }
        managedLifecycleSeq += 1;
        if (
            !isValidManagedCapability(managedCapability) ||
            !isValidApprovedProfileContext(context, managedCapability)
        ) {
            managedForwardingAllowed = false;
            return false;
        }
        if (
            !managedSessionOpened &&
            managedDeferredInit &&
            managedDeferredInit.capability === managedCapability
        ) {
            if (isManagedConsentApprovedForStart(context)) {
                if (completeManagedDeferredInit(managedDeferredInit, context)) {
                    return true;
                }
                managedForwardingAllowed = false;
                return false;
            }
            if (!managedBrazeRunning) {
                managedForwardingAllowed = false;
                return false;
            }
        }
        if (!managedBrazeRunning) {
            managedForwardingAllowed = false;
            return false;
        }
        var brazeId = resolveManagedBrazeId(context);
        var mappedConsent = resolveManagedMappedConsent(context);
        if (!isManagedConsentApprovedForStart(context)) {
            managedForwardingAllowed = false;
            // If the active profile re-granted a subset of mapped purposes
            // while another remains denied, sync the explicitly granted keys.
            if (
                hasConsentMappings &&
                activeManagedBinding &&
                context.mpid === activeManagedBinding.mpid &&
                brazeId === activeManagedBinding.approvedBrazeId &&
                isObject(mappedConsent)
            ) {
                var liveUserForPartial = getLiveBrazeUser();
                if (
                    liveUserForPartial &&
                    getLiveBrazeUserId(liveUserForPartial) ===
                        activeManagedBinding.approvedBrazeId &&
                    typeof liveUserForPartial.setCustomUserAttribute ===
                        'function'
                ) {
                    var configuredKeys = getConfiguredBrazeConsentKeys();
                    var allPartialOk = true;
                    for (var i = 0; i < configuredKeys.length; i++) {
                        var k = configuredKeys[i];
                        if (mappedConsent[k] === true) {
                            try {
                                var wrote = liveUserForPartial.setCustomUserAttribute(
                                    k,
                                    true
                                );
                                if (wrote !== true) {
                                    allPartialOk = false;
                                }
                            } catch (e) {
                                allPartialOk = false;
                            }
                        }
                    }
                    lastManagedConsentAppliedKey = null;
                    if (allPartialOk) {
                        recordManagedGrantedKeys(context.mpid, mappedConsent);
                    }
                    return allPartialOk;
                }
            }
            return false;
        }
        if (!managedSessionOpened) {
            managedForwardingAllowed = false;
            return false;
        }
        if (
            !activeManagedBinding ||
            context.mpid !== activeManagedBinding.mpid ||
            brazeId !== activeManagedBinding.approvedBrazeId
        ) {
            try {
                return activateManagedProfileBinding(context);
            } catch (e) {
                activeManagedBinding = null;
                managedForwardingAllowed = false;
                return false;
            }
        }
        var liveUser = getLiveBrazeUser();
        if (
            !liveUser ||
            getLiveBrazeUserId(liveUser) !==
                activeManagedBinding.approvedBrazeId
        ) {
            managedForwardingAllowed = false;
            return false;
        }
        if (hasConsentMappings) {
            if (!applyManagedConsentState(context, managedCapability)) {
                managedForwardingAllowed = false;
                return false;
            }
        }
        managedForwardingAllowed = true;
        return true;
    }

    function onManagedUserIdentified(context) {
        if (!managedMode) {
            return;
        }
        managedLifecycleSeq += 1;
        if (
            isObject(context) &&
            typeof context.identityGeneration === 'number' &&
            context.identityGeneration < lastManagedIdentityGeneration
        ) {
            return;
        }
        managedForwardingAllowed = false;
        if (
            !isValidManagedCapability(managedCapability) ||
            !isValidApprovedProfileContext(context, managedCapability)
        ) {
            var liveUserForInvalid = getLiveBrazeUser();
            if (
                !activeManagedBinding ||
                !liveUserForInvalid ||
                getLiveBrazeUserId(liveUserForInvalid) !==
                    activeManagedBinding.approvedBrazeId
            ) {
                activeManagedBinding = null;
            }
            return;
        }
        lastManagedIdentityGeneration = context.identityGeneration;
        if (!isManagedConsentApprovedForStart(context)) {
            var liveUserForDenied = getLiveBrazeUser();
            if (
                !activeManagedBinding ||
                !liveUserForDenied ||
                getLiveBrazeUserId(liveUserForDenied) !==
                    activeManagedBinding.approvedBrazeId
            ) {
                activeManagedBinding = null;
            }
            return;
        }
        if (!managedBrazeRunning || !managedSessionOpened) {
            if (
                managedDeferredInit &&
                managedDeferredInit.capability === managedCapability
            ) {
                completeManagedDeferredInit(managedDeferredInit, context);
            }
            return;
        }
        try {
            activateManagedProfileBinding(context);
        } catch (e) {
            activeManagedBinding = null;
            managedForwardingAllowed = false;
            kitLogger(
                'Error in calling MpBrazeKit.onManagedUserIdentified',
                e.message
            );
        }
    }

    function onManagedConsentWithdrawal(withdrawalContext) {
        if (!managedMode) {
            return { status: 'not_queued' };
        }
        managedLifecycleSeq += 1;
        if (!isValidManagedCapability(managedCapability)) {
            managedForwardingAllowed = false;
            return { status: 'not_queued' };
        }
        if (
            !isObject(withdrawalContext) ||
            !Object.isFrozen(withdrawalContext) ||
            withdrawalContext.initGeneration !==
                managedCapability.initGeneration
        ) {
            return { status: 'not_queued' };
        }
        if (
            !activeManagedBinding ||
            withdrawalContext.mpid !== activeManagedBinding.mpid
        ) {
            return { status: 'not_queued' };
        }
        var approvedBrazeId =
            withdrawalContext.approvedBrazeId === null
                ? null
                : typeof withdrawalContext.approvedBrazeId === 'string' &&
                  withdrawalContext.approvedBrazeId.length > 0
                ? withdrawalContext.approvedBrazeId
                : resolveManagedBrazeId(withdrawalContext);
        if (
            !managedBrazeRunning ||
            approvedBrazeId !== activeManagedBinding.approvedBrazeId
        ) {
            return { status: 'not_queued' };
        }
        var configuredKeys = getConfiguredBrazeConsentKeys();
        var revoked = [];
        if (Array.isArray(withdrawalContext.revokedMappedPurposes)) {
            revoked = withdrawalContext.revokedMappedPurposes;
        } else if (hasConsentMappings && Array.isArray(parsedConsentMappings)) {
            var gdprSnap = isObject(withdrawalContext.gdprConsentState)
                ? withdrawalContext.gdprConsentState
                : null;
            var prevGranted = managedGrantedKeysByMpid[withdrawalContext.mpid];
            for (var r = 0; r < parsedConsentMappings.length; r++) {
                var mEntry = parsedConsentMappings[r];
                var mKey =
                    mEntry && typeof mEntry.value === 'string'
                        ? googleToBrazeConsentMap[mEntry.value]
                        : null;
                if (!mKey || typeof mEntry.map !== 'string') {
                    continue;
                }
                var mPurpose = mEntry.map.toLowerCase();
                var hasBool =
                    gdprSnap && typeof gdprSnap[mPurpose] === 'boolean';
                var isRevoked =
                    (hasBool && gdprSnap[mPurpose] === false) ||
                    (!hasBool && prevGranted && prevGranted[mKey] === true);
                if (isRevoked && revoked.indexOf(mKey) === -1) {
                    revoked.push(mKey);
                }
            }
        }
        var revokedKeys = [];
        for (var i = 0; i < revoked.length; i++) {
            var key = revoked[i];
            if (
                brazeConsentKeys.indexOf(key) !== -1 &&
                configuredKeys.indexOf(key) !== -1 &&
                revokedKeys.indexOf(key) === -1
            ) {
                revokedKeys.push(key);
            }
        }
        if (revokedKeys.length === 0) {
            return { status: 'not_queued' };
        }
        // Gate ordinary forwarding for the active profile before writing.
        managedForwardingAllowed = false;
        var liveUser = getLiveBrazeUser();
        var liveUserId = getLiveBrazeUserId(liveUser);
        if (
            !liveUser ||
            liveUserId !== approvedBrazeId ||
            typeof liveUser.setCustomUserAttribute !== 'function'
        ) {
            pendingManagedWithdrawalsByMpid[
                withdrawalContext.mpid
            ] = withdrawalContext;
            return { status: 'not_queued' };
        }
        var dedupKey = [
            managedCapability.installationId,
            String(managedCapability.initGeneration),
            withdrawalContext.mpid,
            approvedBrazeId || '',
            'withdraw:' + revokedKeys.join(','),
        ].join('|');
        if (lastManagedConsentAppliedKey === dedupKey) {
            delete pendingManagedWithdrawalsByMpid[withdrawalContext.mpid];
            return {
                status: 'queued_locally',
                deduplicated: true,
                keys: revokedKeys,
            };
        }
        lastManagedConsentAppliedKey = null;
        var allQueued = true;
        for (var j = 0; j < revokedKeys.length; j++) {
            try {
                var queued = liveUser.setCustomUserAttribute(
                    revokedKeys[j],
                    false
                );
                if (queued !== true) {
                    allQueued = false;
                }
            } catch (e) {
                allQueued = false;
            }
        }
        if (!allQueued) {
            pendingManagedWithdrawalsByMpid[
                withdrawalContext.mpid
            ] = withdrawalContext;
            return { status: 'not_queued' };
        }
        delete pendingManagedWithdrawalsByMpid[withdrawalContext.mpid];
        lastManagedConsentAppliedKey = dedupKey;
        var grantedForMpid = managedGrantedKeysByMpid[withdrawalContext.mpid];
        if (grantedForMpid) {
            for (var d = 0; d < revokedKeys.length; d++) {
                delete grantedForMpid[revokedKeys[d]];
            }
            if (Object.keys(grantedForMpid).length === 0) {
                delete managedGrantedKeysByMpid[withdrawalContext.mpid];
            }
        }
        return {
            status: 'queued_locally',
            keys: revokedKeys,
        };
    }

    // A purchase event can either log a single event with all products
    // or multiple purchase events (one per product)
    function logPurchaseEvent(event) {
        var reportEvent = false;

        if (bundleCommerceEventData) {
            reportEvent = logSinglePurchaseEventWithProducts(event);
        } else {
            reportEvent = logPurchaseEventPerProduct(event);
        }
        return reportEvent === true;
    }

    function logSinglePurchaseEventWithProducts(event) {
        var quantity = 1;
        var eventAttributes = mergeObjects(event.EventAttributes, {
            products: [],
        });
        var eventName = getCommerceEventName(event.EventCategory);

        // All commerce events except for promotion/impression events will have a
        // ProductAction property, but if this ever changes in the future, this
        // check will prevent errors
        if (!event.ProductAction) {
            return false;
        }

        if (event.ProductAction.TransactionId) {
            eventAttributes['Transaction Id'] =
                event.ProductAction.TransactionId;
        }

        if (
            event.ProductAction.ProductList &&
            event.ProductAction.ProductList.length
        ) {
            eventAttributes.products = addProducts(
                event.ProductAction.ProductList
            );
        }

        kitLogger(
            'braze.logPurchase',
            eventName,
            event.ProductAction.TotalAmount,
            event.CurrencyCode,
            quantity,
            eventAttributes
        );

        var reportEvent = braze.logPurchase(
            eventName,
            event.ProductAction.TotalAmount,
            event.CurrencyCode,
            quantity,
            eventAttributes
        );

        return reportEvent === true;
    }

    function logPurchaseEventPerProduct(event) {
        var reportEvent = false;
        if (event.ProductAction.ProductList) {
            event.ProductAction.ProductList.forEach(function(product) {
                var productName;

                if (forwardSkuAsProductName) {
                    productName = product.Sku;
                } else {
                    productName = product.Name;
                }
                var sanitizedProductName = getSanitizedValueForBraze(
                    productName
                );

                if (product.Attributes == null) {
                    product.Attributes = {};
                }

                product.Attributes['Sku'] = product.Sku;

                var productAttributes = mergeObjects(product.Attributes, {
                    'Transaction Id': event.ProductAction.TransactionId,
                });

                var sanitizedProperties = getSanitizedCustomProperties(
                    productAttributes
                );

                if (sanitizedProperties == null) {
                    return (
                        'Properties did not pass validation for ' +
                        sanitizedProductName
                    );
                }
                var price = parseFloat(product.Price);

                kitLogger(
                    'braze.logPurchase',
                    sanitizedProductName,
                    price,
                    event.CurrencyCode,
                    product.Quantity,
                    sanitizedProperties
                );

                reportEvent = braze.logPurchase(
                    sanitizedProductName,
                    price,
                    event.CurrencyCode,
                    product.Quantity,
                    sanitizedProperties
                );
            });
        }
        return reportEvent === true;
    }

    function getCommerceEventName(eventType) {
        const eventNamePrefix = 'eCommerce';
        let eventName;

        switch (eventType) {
            case CommerceEventType.ProductAddToCart:
                eventName = 'add_to_cart';
                break;
            case CommerceEventType.ProductRemoveFromCart:
                eventName = 'remove_from_cart';
                break;
            case CommerceEventType.ProductCheckout:
                eventName = 'checkout';
                break;
            case CommerceEventType.ProductCheckoutOption:
                eventName = 'checkout_option';
                break;
            case CommerceEventType.ProductClick:
                eventName = 'click';
                break;
            case CommerceEventType.ProductViewDetail:
                eventName = 'view_detail';
                break;
            case CommerceEventType.ProductPurchase:
                eventName = 'purchase';
                break;
            case CommerceEventType.ProductRefund:
                eventName = 'refund';
                break;
            case CommerceEventType.ProductAddToWishlist:
                eventName = 'add_to_wishlist';
                break;
            case CommerceEventType.ProductRemoveFromWishlist:
                eventName = 'remove_from_wishlist';
                break;
            case CommerceEventType.PromotionView:
                eventName = 'view';
                break;
            case CommerceEventType.PromotionClick:
                eventName = 'click';
                break;
            case CommerceEventType.ProductImpression:
                eventName = 'Impression';
                break;
            default:
                eventName = 'unknown';
                break;
        }
        return [eventNamePrefix, eventName].join(' - ');
    }

    // The Braze Web SDK only exposes logEcommerceEvent in v6.8.0+. Guard against
    // older host SDKs so we can fall back to legacy forwarding when unsupported.
    function recommendedEcommerceEventsSupported() {
        return typeof braze.logEcommerceEvent === 'function';
    }

    // The forwarder event carries the session id, so prefer it over reaching for a
    // global: it needs no feature detection and works on every core SDK version.
    //
    // The previous implementation relied on mParticle.getSession(), which is not
    // exposed on the global object by any core version (verified on 2.23.0 and
    // 2.75.0), so the lookup silently returned null and every cart/checkout fell
    // back to a freshly generated id, leaving Braze unable to correlate a cart
    // across add/remove/checkout/order. mParticle.sessionManager.getSession() is
    // the supported public accessor, kept here only as a secondary fallback.
    function getSessionIdForBraze(event) {
        if (event && event.SessionId) {
            return String(event.SessionId);
        }
        try {
            if (
                mParticle &&
                mParticle.sessionManager &&
                typeof mParticle.sessionManager.getSession === 'function'
            ) {
                return mParticle.sessionManager.getSession();
            }
        } catch (e) {
            // no-op: session id is a best-effort fallback
        }
        return null;
    }

    function generateEcommerceId() {
        if (
            typeof window !== 'undefined' &&
            window.crypto &&
            typeof window.crypto.randomUUID === 'function'
        ) {
            return window.crypto.randomUUID();
        }
        return (
            'mp-' +
            new Date().getTime() +
            '-' +
            Math.floor(Math.random() * 1000000000)
        );
    }

    // Attribute-mapping settings are "custom JSON" (setting data type 7). The config
    // API delivers them with the quotes HTML-escaped, so they must be decoded before
    // parsing (same as decodeSubscriptionGroupMappings, decodeClusterSetting and the
    // consent mapping):
    //   [{&quot;jsmap&quot;:null,&quot;map&quot;:null,
    //     &quot;maptype&quot;:&quot;EventAttributeClass.Name&quot;,
    //     &quot;value&quot;:&quot;attr_name&quot;}]
    //
    // maptype varies by what the setting selects (EventAttributeClass.Name for the
    // cart/checkout/subtotal settings, ProductAttributeSelector.Name for the URL
    // ones) and is deliberately ignored: the settings are single-select, so the
    // first entry with a value is the mapping. This matches the iOS kit and avoids
    // maptype strings drifting out of sync with the platform.
    //
    // Never throws: a malformed setting must not break event forwarding.
    function getMappedAttributeName(settingValue) {
        if (!settingValue) {
            return null;
        }
        // No-op when the value is already unescaped, so both shapes work.
        var decodedSetting = settingValue.replace(/&quot;/g, '"');
        try {
            var mappings = JSON.parse(decodedSetting);
            if (!Array.isArray(mappings)) {
                return null;
            }
            for (var i = 0; i < mappings.length; i++) {
                var mapping = mappings[i];
                if (
                    mapping &&
                    typeof mapping.value === 'string' &&
                    mapping.value !== ''
                ) {
                    return mapping.value;
                }
            }
            return null;
        } catch (e) {
            // Deliberately stricter than the iOS kit, which treats an unparseable
            // setting as a plain attribute name. The config API always sends the
            // JSON array form, so a string that does not parse is malformed rather
            // than a bare name, and returning null keeps the documented default
            // attribute in play instead of looking up a garbage key.
            kitLogger(
                'Braze kit could not parse attribute mapping setting',
                settingValue
            );
            return null;
        }
    }

    function getEcommerceCustomAttribute(event, key) {
        var attributes = event.EventAttributes || {};
        if (attributes[key] != null && attributes[key] !== '') {
            return String(attributes[key]);
        }
        return null;
    }

    function getRecommendedCartId(event) {
        // Fall back to the mParticle session id, then a generated id, matching the
        // Android and iOS kits (a missing session id is unlikely but possible).
        return (
            getEcommerceCustomAttribute(
                event,
                mappedCartIdAttribute || RECOMMENDED_CART_ID_ATTRIBUTE
            ) ||
            getSessionIdForBraze(event) ||
            generateEcommerceId()
        );
    }

    function getRecommendedCheckoutId(event) {
        return (
            getEcommerceCustomAttribute(
                event,
                mappedCheckoutIdAttribute || RECOMMENDED_CHECKOUT_ID_ATTRIBUTE
            ) ||
            getSessionIdForBraze(event) ||
            generateEcommerceId()
        );
    }

    function getRecommendedOrderId(event) {
        if (event.ProductAction && event.ProductAction.TransactionId) {
            return String(event.ProductAction.TransactionId);
        }
        return getSessionIdForBraze(event) || generateEcommerceId();
    }

    function getRecommendedProductList(event) {
        if (event.ProductAction && event.ProductAction.ProductList) {
            return event.ProductAction.ProductList;
        }
        return [];
    }

    // Product quantity is a count, so coerce to an integer >= 1 (mirrors the
    // Android kit's toLong().coerceAtLeast(1)).
    function getRecommendedQuantity(product) {
        var quantity = parseInt(product.Quantity, 10);
        if (isNaN(quantity) || quantity < 1) {
            quantity = 1;
        }
        return quantity;
    }

    function getRecommendedTotalValue(event) {
        if (
            event.ProductAction &&
            event.ProductAction.TotalAmount != null &&
            event.ProductAction.TotalAmount !== ''
        ) {
            return parseFloat(event.ProductAction.TotalAmount) || 0;
        }
        var total = 0;
        getRecommendedProductList(event).forEach(function(product) {
            total +=
                (parseFloat(product.Price) || 0) *
                getRecommendedQuantity(product);
        });
        return total;
    }

    function getRecommendedTotalDiscounts(event) {
        var value = getEcommerceCustomAttribute(event, 'total_discounts');
        if (value == null) {
            return null;
        }
        var parsed = parseFloat(value);
        return isNaN(parsed) ? null : parsed;
    }

    function parseRecommendedFloat(value) {
        if (value == null || value === '') {
            return null;
        }
        var parsed = parseFloat(value);
        return isNaN(parsed) ? null : parsed;
    }

    function getRecommendedTax(event) {
        return parseRecommendedFloat(
            event.ProductAction && event.ProductAction.TaxAmount
        );
    }

    function getRecommendedShipping(event) {
        return parseRecommendedFloat(
            event.ProductAction && event.ProductAction.ShippingAmount
        );
    }

    // mParticle has no native subtotal field, so subtotal_value is sourced from a
    // `subtotal_value` commerce custom attribute (like cart_id/total_discounts).
    function getRecommendedSubtotalValue(event) {
        return parseRecommendedFloat(
            getEcommerceCustomAttribute(
                event,
                mappedSubtotalValueAttribute ||
                    RECOMMENDED_SUBTOTAL_VALUE_ATTRIBUTE
            )
        );
    }

    // tax, shipping, and subtotal_value are optional recognized top-level attributes
    // on cart_updated/checkout_started/order_placed. Set only when present.
    function applyRecommendedMonetaryAttributes(properties, event) {
        var tax = getRecommendedTax(event);
        if (tax != null) {
            properties.tax = tax;
        }
        var shipping = getRecommendedShipping(event);
        if (shipping != null) {
            properties.shipping = shipping;
        }
        var subtotalValue = getRecommendedSubtotalValue(event);
        if (subtotalValue != null) {
            properties.subtotal_value = subtotalValue;
        }
    }

    // product_viewed and order_refunded have no recognized top-level tax/shipping/
    // subtotal_value fields, so when present these are preserved in metadata rather
    // than dropped.
    function buildRecommendedMonetaryMetadata(event) {
        var metadata = {};
        var tax = getRecommendedTax(event);
        if (tax != null) {
            metadata.tax = tax;
        }
        var shipping = getRecommendedShipping(event);
        if (shipping != null) {
            metadata.shipping = shipping;
        }
        var subtotalValue = getRecommendedSubtotalValue(event);
        if (subtotalValue != null) {
            metadata.subtotal_value = subtotalValue;
        }
        return metadata;
    }

    function getRecommendedVariantId(product) {
        return String(product.Variant || product.Sku);
    }

    // A configured attribute name takes precedence over the built-in defaults, and
    // is also excluded from metadata so a promoted value is not emitted twice.
    function getRecommendedImageUrlAttributes() {
        return mappedImageUrlAttribute
            ? [mappedImageUrlAttribute].concat(RECOMMENDED_IMAGE_URL_ATTRIBUTES)
            : RECOMMENDED_IMAGE_URL_ATTRIBUTES;
    }

    function getRecommendedProductUrlAttributes() {
        return mappedProductUrlAttribute
            ? [mappedProductUrlAttribute].concat(
                  RECOMMENDED_PRODUCT_URL_ATTRIBUTES
              )
            : RECOMMENDED_PRODUCT_URL_ATTRIBUTES;
    }

    function getRecommendedPromotedEventAttributes(eventCategory) {
        var cartIdAttribute =
            mappedCartIdAttribute || RECOMMENDED_CART_ID_ATTRIBUTE;
        var checkoutIdAttribute =
            mappedCheckoutIdAttribute || RECOMMENDED_CHECKOUT_ID_ATTRIBUTE;
        var subtotalValueAttribute =
            mappedSubtotalValueAttribute ||
            RECOMMENDED_SUBTOTAL_VALUE_ATTRIBUTE;

        switch (eventCategory) {
            case CommerceEventType.ProductAddToCart:
            case CommerceEventType.ProductRemoveFromCart:
                return [cartIdAttribute, subtotalValueAttribute];
            case CommerceEventType.ProductCheckout:
                return [
                    checkoutIdAttribute,
                    cartIdAttribute,
                    subtotalValueAttribute,
                ];
            case CommerceEventType.ProductViewDetail:
                return [subtotalValueAttribute];
            case CommerceEventType.ProductPurchase:
                return [
                    cartIdAttribute,
                    'total_discounts',
                    subtotalValueAttribute,
                ];
            case CommerceEventType.ProductRefund:
                return ['total_discounts', subtotalValueAttribute];
            default:
                return [];
        }
    }

    function getRecommendedProductAttribute(product, keys) {
        var attributes = product.Attributes || {};
        for (var i = 0; i < keys.length; i++) {
            var value = attributes[keys[i]];
            if (value != null && value !== '') {
                return String(value);
            }
        }
        return null;
    }

    function emptyObjectToUndefined(obj) {
        return obj && Object.keys(obj).length ? obj : undefined;
    }

    function buildRecommendedProductMetadata(product) {
        var metadata = {};
        if (product.Brand) {
            metadata.brand = product.Brand;
        }
        if (product.Category) {
            metadata.category = product.Category;
        }
        if (product.CouponCode) {
            metadata.coupon_code = product.CouponCode;
        }
        if (product.Position != null) {
            metadata.position = product.Position;
        }
        metadata.sku = product.Sku;
        var attributes = product.Attributes || {};
        Object.keys(attributes).forEach(function(key) {
            if (
                getRecommendedImageUrlAttributes().indexOf(key) === -1 &&
                getRecommendedProductUrlAttributes().indexOf(key) === -1 &&
                attributes[key] != null &&
                attributes[key] !== ''
            ) {
                metadata[key] = attributes[key];
            }
        });
        return metadata;
    }

    function buildRecommendedEventMetadata(event) {
        var metadata = {};
        var attributes = event.EventAttributes || {};
        var promotedAttributes = getRecommendedPromotedEventAttributes(
            event.EventCategory
        );
        Object.keys(attributes).forEach(function(key) {
            // Skip only attributes promoted by this event type so unrelated values
            // remain available to Braze as metadata.
            if (
                promotedAttributes.indexOf(key) === -1 &&
                attributes[key] != null &&
                attributes[key] !== ''
            ) {
                metadata[key] = attributes[key];
            }
        });
        var productAction = event.ProductAction || {};
        if (productAction.Affiliation) {
            metadata.affiliation = productAction.Affiliation;
        }
        if (productAction.CouponCode) {
            metadata.coupon_code = productAction.CouponCode;
        }
        // tax/shipping are recognized top-level recommended-event attributes
        // (see applyRecommendedMonetaryAttributes), so they are not duplicated here.
        return metadata;
    }

    function buildRecommendedLineItem(product) {
        var lineItem = {
            product_id: String(product.Sku),
            product_name: String(product.Name),
            variant_id: getRecommendedVariantId(product),
            quantity: getRecommendedQuantity(product),
            price: parseFloat(product.Price) || 0,
        };
        var imageUrl = getRecommendedProductAttribute(
            product,
            getRecommendedImageUrlAttributes()
        );
        if (imageUrl) {
            lineItem.image_url = imageUrl;
        }
        var productUrl = getRecommendedProductAttribute(
            product,
            getRecommendedProductUrlAttributes()
        );
        if (productUrl) {
            lineItem.product_url = productUrl;
        }
        var metadata = emptyObjectToUndefined(
            buildRecommendedProductMetadata(product)
        );
        if (metadata) {
            lineItem.metadata = metadata;
        }
        return lineItem;
    }

    function buildRecommendedLineItems(productList) {
        return (productList || []).map(buildRecommendedLineItem);
    }

    // Forwards a commerce event using Braze's recommended eCommerce schema.
    // Returns true/false when the event was handled, or null to signal the caller
    // to fall back to legacy forwarding (no products, or an unsupported action).
    function logRecommendedCommerceEvent(event) {
        var productList = getRecommendedProductList(event);
        if (!productList.length) {
            return null;
        }
        var currency = event.CurrencyCode || 'USD';
        var source = RECOMMENDED_ECOMMERCE_SOURCE;
        var eventMetadata = emptyObjectToUndefined(
            buildRecommendedEventMetadata(event)
        );
        var reportEvent = false;
        var properties;

        switch (event.EventCategory) {
            case CommerceEventType.ProductAddToCart:
            case CommerceEventType.ProductRemoveFromCart:
                properties = {
                    cart_id: getRecommendedCartId(event),
                    currency: currency,
                    source: source,
                    total_value: getRecommendedTotalValue(event),
                    products: buildRecommendedLineItems(productList),
                    action:
                        event.EventCategory ===
                        CommerceEventType.ProductAddToCart
                            ? 'add'
                            : 'remove',
                };
                applyRecommendedMonetaryAttributes(properties, event);
                if (eventMetadata) {
                    properties.metadata = eventMetadata;
                }
                reportEvent = braze.logEcommerceEvent({
                    name: RECOMMENDED_CART_UPDATED_EVENT_NAME,
                    properties: properties,
                });
                break;
            case CommerceEventType.ProductCheckout:
                properties = {
                    checkout_id: getRecommendedCheckoutId(event),
                    currency: currency,
                    source: source,
                    total_value: getRecommendedTotalValue(event),
                    products: buildRecommendedLineItems(productList),
                    cart_id: getRecommendedCartId(event),
                };
                applyRecommendedMonetaryAttributes(properties, event);
                if (eventMetadata) {
                    properties.metadata = eventMetadata;
                }
                reportEvent = braze.logEcommerceEvent({
                    name: RECOMMENDED_CHECKOUT_STARTED_EVENT_NAME,
                    properties: properties,
                });
                break;
            case CommerceEventType.ProductViewDetail:
                reportEvent = false;
                productList.forEach(function(product) {
                    var viewedProperties = {
                        product_id: String(product.Sku),
                        product_name: String(product.Name),
                        variant_id: getRecommendedVariantId(product),
                        price: parseFloat(product.Price) || 0,
                        currency: currency,
                        source: source,
                    };
                    var imageUrl = getRecommendedProductAttribute(
                        product,
                        getRecommendedImageUrlAttributes()
                    );
                    if (imageUrl) {
                        viewedProperties.image_url = imageUrl;
                    }
                    var productUrl = getRecommendedProductAttribute(
                        product,
                        getRecommendedProductUrlAttributes()
                    );
                    if (productUrl) {
                        viewedProperties.product_url = productUrl;
                    }
                    var viewedMetadata = emptyObjectToUndefined(
                        mergeObjects(
                            mergeObjects(
                                buildRecommendedProductMetadata(product),
                                eventMetadata || {}
                            ),
                            buildRecommendedMonetaryMetadata(event)
                        )
                    );
                    if (viewedMetadata) {
                        viewedProperties.metadata = viewedMetadata;
                    }
                    reportEvent =
                        braze.logEcommerceEvent({
                            name: RECOMMENDED_PRODUCT_VIEWED_EVENT_NAME,
                            properties: viewedProperties,
                        }) === true || reportEvent;
                });
                break;
            case CommerceEventType.ProductPurchase:
                properties = {
                    order_id: getRecommendedOrderId(event),
                    currency: currency,
                    source: source,
                    total_value: getRecommendedTotalValue(event),
                    products: buildRecommendedLineItems(productList),
                    cart_id: getRecommendedCartId(event),
                };
                var totalDiscounts = getRecommendedTotalDiscounts(event);
                if (totalDiscounts != null) {
                    properties.total_discounts = totalDiscounts;
                }
                applyRecommendedMonetaryAttributes(properties, event);
                if (eventMetadata) {
                    properties.metadata = eventMetadata;
                }
                reportEvent = braze.logEcommerceEvent({
                    name: RECOMMENDED_ORDER_PLACED_EVENT_NAME,
                    properties: properties,
                });
                break;
            case CommerceEventType.ProductRefund:
                // Braze has no typed order_refunded event; forward it as a custom
                // event that mirrors the recommended ecommerce.order_refunded schema.
                var refundProperties = {
                    order_id: getRecommendedOrderId(event),
                    total_value: getRecommendedTotalValue(event),
                    currency: currency,
                    source: source,
                    products: buildRecommendedLineItems(productList),
                };
                var refundDiscounts = getRecommendedTotalDiscounts(event);
                if (refundDiscounts != null) {
                    refundProperties.total_discounts = refundDiscounts;
                }
                var refundMetadata = emptyObjectToUndefined(
                    mergeObjects(
                        eventMetadata || {},
                        buildRecommendedMonetaryMetadata(event)
                    )
                );
                if (refundMetadata) {
                    refundProperties.metadata = refundMetadata;
                }
                reportEvent = braze.logCustomEvent(
                    RECOMMENDED_ORDER_REFUNDED_EVENT_NAME,
                    refundProperties
                );
                break;
            default:
                return null;
        }
        return reportEvent === true;
    }

    function logBrazePageViewEvent(event) {
        var sanitizedEventName,
            sanitizedAttrs,
            eventName,
            attrs = event.EventAttributes || {};

        attrs.hostname = window.location.hostname;
        attrs.title = window.document.title;

        if (forwarderSettings.setEventNameForPageView === 'True') {
            eventName = event.EventName;
        } else {
            eventName = window.location.pathname;
        }
        sanitizedEventName = getSanitizedValueForBraze(eventName);
        sanitizedAttrs = getSanitizedCustomProperties(attrs);

        kitLogger('braze.logCustomEvent', sanitizedEventName, sanitizedAttrs);

        var reportEvent = braze.logCustomEvent(
            sanitizedEventName,
            sanitizedAttrs
        );
        return reportEvent === true;
    }

    function setDefaultAttribute(key, value) {
        if (key === 'dob') {
            if (!(value instanceof Date)) {
                return (
                    "Can't call removeUserAttribute or setUserAttribute on forwarder " +
                    name +
                    ", removeUserAttribute or setUserAttribute must set 'dob' to a date"
                );
            } else {
                kitLogger(
                    'braze.getUser().setDateOfBirth',
                    value.getFullYear(),
                    value.getMonth() + 1,
                    value.getDate()
                );

                braze
                    .getUser()
                    .setDateOfBirth(
                        value.getFullYear(),
                        value.getMonth() + 1,
                        value.getDate()
                    );
            }
        } else if (key === '$Age') {
            if (typeof value === 'number') {
                var year = new Date().getFullYear() - value;

                kitLogger('braze.getUser().setDateOfBirth', year, 1, 1);

                braze.getUser().setDateOfBirth(year, 1, 1);
            } else {
                return '$Age must be a number';
            }
        } else {
            if (value == null) {
                value = '';
            }
            if (!(typeof value === 'string')) {
                return (
                    "Can't call removeUserAttribute or setUserAttribute on forwarder " +
                    name +
                    ', removeUserAttribute or setUserAttribute must set this value to a string'
                );
            }
            var params = [];
            params.push(value);

            kitLogger(
                'braze.getUser().' + DefaultAttributeMethods[key],
                params
            );

            var u = braze.getUser();

            //This method uses the setLastName, setFirstName, setEmail, setCountry, setHomeCity, setPhoneNumber, setAvatarImageUrl, setDateOfBirth, setGender, setEmailNotificationSubscriptionType, and setPushNotificationSubscriptionType methods
            if (!u[DefaultAttributeMethods[key]].apply(u, params)) {
                return (
                    'removeUserAttribute or setUserAttribute on forwarder ' +
                    name +
                    ' failed to call, an invalid attribute value was passed in'
                );
            }
        }
    }

    function logBrazeEvent(event) {
        var sanitizedEventName = getSanitizedValueForBraze(event.EventName);
        var sanitizedProperties = getSanitizedCustomProperties(
            event.EventAttributes
        );

        if (sanitizedProperties == null) {
            return (
                'Properties did not pass validation for ' + sanitizedEventName
            );
        }

        kitLogger(
            'braze.logCustomEvent',
            sanitizedEventName,
            sanitizedProperties
        );

        var reportEvent = braze.logCustomEvent(
            sanitizedEventName,
            sanitizedProperties
        );

        return reportEvent === true;
    }

    /**************************/
    /** Begin mParticle API **/
    /**************************/
    function processEvent(event) {
        if (managedMode) {
            retryPendingManagedWithdrawal();
            if (!canManagedForward()) {
                return;
            }
        }
        var reportEvent = false;
        if (!managedMode) {
            maybeSetConsentBeforeEventLogged(event);
        }

        if (event.EventDataType == MessageType.Commerce) {
            reportEvent = logCommerceEvent(event);
        } else if (event.EventDataType == MessageType.PageEvent) {
            reportEvent = logBrazeEvent(event);
        } else if (event.EventDataType == MessageType.PageView) {
            if (forwarderSettings.forwardScreenViews == 'True') {
                reportEvent = logBrazePageViewEvent(event);
            }
        } else {
            return (
                "Can't send event type to forwarder " +
                name +
                ', event type is not supported'
            );
        }

        if (reportEvent === true && reportingService) {
            reportingService(self, event);
        }
    }

    // mParticle commerce events use different Braze methods depending on if they are
    // a purchase event or a non-purchase commerce event
    function logCommerceEvent(event) {
        var reportEvent = false;
        // When opted in (and the host Braze SDK supports it), forward supported
        // commerce actions using Braze's recommended eCommerce schema. Unsupported
        // actions (or a host SDK without the API) fall back to legacy forwarding.
        if (
            useEcommerceRecommendedEvents &&
            recommendedEcommerceEventsSupported()
        ) {
            var recommendedResult = logRecommendedCommerceEvent(event);
            if (recommendedResult !== null) {
                return recommendedResult === true;
            }
        }
        if (event.EventCategory === CommerceEventType.ProductPurchase) {
            reportEvent = logPurchaseEvent(event);
            return reportEvent === true;
        } else {
            reportEvent = logNonPurchaseCommerceEvent(event);
            return reportEvent === true;
        }
    }

    // A non-purchase commerce event can either log a single event with all products
    // or one event per product when the commerce event is expanded
    function logNonPurchaseCommerceEvent(event) {
        if (bundleCommerceEventData) {
            return logNonPurchaseCommerceEventWithProducts(event);
        } else {
            return logExpandedNonPurchaseCommerceEvents(event);
        }
    }

    function logNonPurchaseCommerceEventWithProducts(mpEvent) {
        const commerceEventAttrs = {};
        const eventName = getCommerceEventName(mpEvent.EventCategory);

        try {
            switch (mpEvent.EventCategory) {
                case CommerceEventType.PromotionClick:
                case CommerceEventType.PromotionView:
                    commerceEventAttrs.promotions = addPromotions(
                        mpEvent.PromotionAction
                    );
                    break;
                case CommerceEventType.ProductImpression:
                    commerceEventAttrs.impressions = addImpressions(
                        mpEvent.ProductImpressions
                    );
                    break;
                default:
                    if (mpEvent.ProductAction.ProductList) {
                        commerceEventAttrs.products = addProducts(
                            mpEvent.ProductAction.ProductList
                        );
                    }
                    var transactionId = mpEvent.ProductAction.TransactionId;
                    var totalAmount = mpEvent.ProductAction.TotalAmount;
                    var taxAmount = mpEvent.ProductAction.TaxAmount;
                    var shippingAmount = mpEvent.ProductAction.ShippingAmount;
                    var affiliation = mpEvent.ProductAction.Affiliation;

                    if (transactionId) {
                        commerceEventAttrs['Transaction Id'] = transactionId;
                    }
                    if (totalAmount) {
                        commerceEventAttrs['Total Amount'] = totalAmount;
                    }
                    if (taxAmount) {
                        commerceEventAttrs['Tax Amount'] = taxAmount;
                    }
                    if (shippingAmount) {
                        commerceEventAttrs['Shipping Amount'] = shippingAmount;
                    }
                    if (affiliation) {
                        commerceEventAttrs['Affiliation'] = affiliation;
                    }
            }

            var sanitizedProperties = getSanitizedCustomProperties(
                mpEvent.EventAttributes
            );

            const brazeEvent = {
                EventName: eventName,
                EventAttributes: mergeObjects(
                    commerceEventAttrs,
                    sanitizedProperties
                ),
            };

            var reportEvent = logBrazeEvent(brazeEvent);
            return reportEvent;
        } catch (err) {
            return 'Error logging commerce event' + err.message;
        }
    }

    function addPromotions(promotionAction) {
        if (promotionAction && promotionAction.PromotionList) {
            return promotionAction.PromotionList;
        }
        return [];
    }

    function addImpressions(productImpressions) {
        if (productImpressions.length) {
            return productImpressions.map(function(impression) {
                return {
                    'Product Impression List': impression.ProductImpressionList,
                    products: addProducts(impression.ProductList),
                };
            });
        } else {
            return [];
        }
    }

    function addProducts(productList) {
        const productArray = [];
        if (!productList || productList.length === 0) {
            return productArray;
        }

        productList.forEach(function(product) {
            {
                var sanitizedProduct = parseProduct(
                    getSanitizedCustomProperties(product)
                );
                productArray.push(sanitizedProduct);
            }
        });

        return productArray;
    }

    function parseProduct(_product) {
        var product = {};
        for (var key in _product) {
            switch (key) {
                case 'Sku':
                    product.Id = _product[key];
                    break;
                case 'Name':
                    product.Name = forwardSkuAsProductName
                        ? _product.Sku
                        : _product.Name;
                    break;
                case 'CouponCode':
                    product['Coupon Code'] = _product[key];
                    break;
                case 'TotalAmount':
                    product['Total Product Amount'] = _product[key];
                    break;
                default:
                    product[key] = _product[key];
            }
        }

        return product;
    }

    function logExpandedNonPurchaseCommerceEvents(event) {
        var reportEvent = false;
        var listOfPageEvents = mParticle.eCommerce.expandCommerceEvent(event);
        if (listOfPageEvents !== null) {
            for (var i = 0; i < listOfPageEvents.length; i++) {
                // finalLoopResult keeps track of if any logBrazeEvent in this loop returns true or not
                var finalLoopResult = false;
                try {
                    reportEvent = logBrazeEvent(listOfPageEvents[i]);
                    if (reportEvent === true) {
                        finalLoopResult = true;
                    }
                } catch (err) {
                    return 'Error logging page event' + err.message;
                }
            }
            reportEvent = finalLoopResult === true;
        }
        return reportEvent;
    }

    function setSubscriptionGroups(key, value) {
        var subscriptionGroupId = parsedSubscriptionGroupMapping[key];

        if (typeof value !== 'boolean') {
            kitLogger(
                "Can't call setSubscriptionGroups on forwarder " +
                    name +
                    ', setSubscriptionGroups must set this value to a boolean'
            );
            return;
        }

        var action = value
            ? 'addToSubscriptionGroup'
            : 'removeFromSubscriptionGroup';
        kitLogger('braze.getUser().' + action, subscriptionGroupId);
        braze.getUser()[action](subscriptionGroupId);
    }

    function removeUserAttribute(key) {
        if (managedMode && !canManagedForward()) {
            return;
        }
        if (!(key in DefaultAttributeMethods)) {
            var sanitizedKey = getSanitizedValueForBraze(key);

            kitLogger(
                'braze.getUser().setCustomUserAttribute',
                sanitizedKey,
                null
            );

            braze.getUser().setCustomUserAttribute(sanitizedKey, null);
        } else {
            return setDefaultAttribute(key, null);
        }
    }

    function setUserAttribute(key, value) {
        if (managedMode && !canManagedForward()) {
            return;
        }
        if (key in DefaultAttributeMethods) {
            return setDefaultAttribute(key, value);
        }

        if (parsedSubscriptionGroupMapping[key]) {
            setSubscriptionGroups(key, value);
            return;
        }

        var sanitizedKey = getSanitizedValueForBraze(key);
        var sanitizedValue = getSanitizedValueForBraze(value);

        if (value != null && sanitizedValue == null) {
            return 'Value did not pass validation for ' + key;
        }

        kitLogger(
            'braze.getUser().setCustomUserAttribute',
            sanitizedKey,
            sanitizedValue
        );

        braze.getUser().setCustomUserAttribute(sanitizedKey, sanitizedValue);
    }

    function setUserIdentity(id, type) {
        if (managedMode) {
            return;
        }
        // Only use this method when mParicle core SDK is version 1
        // Other versions use onUserIdentified, which is called after setUserIdentity from core SDK
        if (window.mParticle.getVersion().split('.')[0] === '1') {
            if (type == window.mParticle.IdentityType.CustomerId) {
                kitLogger('braze.changeUser', id);

                braze.changeUser(id);
            } else if (type == window.mParticle.IdentityType.Email) {
                kitLogger('braze.getUser().setEmail', id);

                braze.getUser().setEmail(id);
            } else {
                return (
                    "Can't call setUserIdentity on forwarder " +
                    name +
                    ', identity type not supported.'
                );
            }
        }
    }

    // onUserIdentified is not used in version 1 so there is no need to check for version number
    function onUserIdentified(user) {
        if (managedMode) {
            return;
        }
        kitLogger('calling MpBrazeKit.onUserIdentified');

        try {
            var brazeUserIDType,
                userIdentities = user.getUserIdentities().userIdentities;

            if (forwarderSettings.userIdentificationType === 'MPID') {
                brazeUserIDType = user.getMPID();
            } else {
                brazeUserIDType =
                    userIdentities[
                        forwarderSettings.userIdentificationType.toLowerCase()
                    ];
            }

            if (brazeUserIDType) {
                kitLogger('braze.changeUser', brazeUserIDType);

                braze.changeUser(brazeUserIDType);
            }

            if (userIdentities.email) {
                kitLogger('braze.getUser().setEmail', userIdentities.email);

                braze.getUser().setEmail(userIdentities.email);
            }
        } catch (e) {
            kitLogger(
                'Error in calling MpBrazeKit.onUserIdentified',
                e.message
            );
        }
    }

    function primeBrazeWebPush() {
        // The following code block is based on Braze's best practice for implementing
        // their push primer.  We only modify it to include pushPrimer and register_inapp settings.
        // https://www.braze.com/docs/developer_guide/platform_integration_guides/web/push_notifications/soft_push_prompt
        braze.subscribeToInAppMessage(function(inAppMessage) {
            if (managedMode && !canManagedForward()) {
                return;
            }
            var primerMpid =
                managedMode && activeManagedBinding
                    ? activeManagedBinding.mpid
                    : null;
            var primerBrazeId =
                managedMode && activeManagedBinding
                    ? activeManagedBinding.approvedBrazeId
                    : null;
            var shouldDisplay = true;
            var pushPrimer = false;
            if (inAppMessage instanceof braze.InAppMessage) {
                // access the key-value pairs, defined as `extras`
                const keyValuePairs = inAppMessage.extras || {};
                // check the value of our key `msg-id` defined in the Braze dashboard
                if (keyValuePairs['msg-id'] === 'push-primer') {
                    pushPrimer = true;
                    // We don't want to display the soft push prompt to users on browsers
                    // that don't support push, or if the user has already granted/blocked permission
                    if (
                        braze.isPushSupported() === false ||
                        braze.isPushPermissionGranted() ||
                        braze.isPushBlocked()
                    ) {
                        // do not call `showInAppMessage`
                        shouldDisplay = false;
                        return;
                    }

                    // user is eligible to receive the native prompt
                    // register a click handler on one of the two buttons
                    if (inAppMessage.buttons[0]) {
                        // Prompt the user when the first button is clicked
                        inAppMessage.buttons[0].subscribeToClickedEvent(
                            function() {
                                if (
                                    managedMode &&
                                    (!canManagedForward() ||
                                        !activeManagedBinding ||
                                        activeManagedBinding.mpid !==
                                            primerMpid ||
                                        activeManagedBinding.approvedBrazeId !==
                                            primerBrazeId)
                                ) {
                                    return;
                                }
                                braze.requestPushPermission();
                            }
                        );
                    }
                }
            }

            // Display the message if it's a push primer message and shouldDisplay is true
            // If it is not a push primer, we should show the message if the setting for register_inapp === 'True'
            if (
                (pushPrimer && shouldDisplay) ||
                (!pushPrimer && forwarderSettings.register_inapp === 'True')
            ) {
                braze.showInAppMessage(inAppMessage);
            }
        });
    }

    function openSession(forwarderSettings) {
        braze.openSession();
        if (forwarderSettings.softPushCustomEventName) {
            kitLogger(
                'braze.logCustomEvent',
                forwarderSettings.softPushCustomEventName
            );

            braze.logCustomEvent(forwarderSettings.softPushCustomEventName);
        }
    }

    function prepareInitialConsent(user) {
        var userConsentState = getUserConsentState(user);

        var currentConsentPayload = generateBrazeConsentStatePayload(
            userConsentState
        );

        if (!isEmpty(currentConsentPayload)) {
            latestUserBrazeConsentString = JSON.stringify(
                currentConsentPayload
            );

            setConsentOnBraze(currentConsentPayload);
        }
    }

    function setConsentOnBraze(currentConsentPayload) {
        for (var key in currentConsentPayload) {
            braze
                .getUser()
                .setCustomUserAttribute(key, currentConsentPayload[key]);
        }
    }

    function maybeSetConsentBeforeEventLogged(event) {
        if (latestUserBrazeConsentString && !isEmpty(parsedConsentMappings)) {
            var eventConsentState = getEventConsentState(event.ConsentState);

            if (!isEmpty(eventConsentState)) {
                var eventBrazeConsent = generateBrazeConsentStatePayload(
                    eventConsentState
                );
                var eventBrazeConsentAsString = JSON.stringify(
                    eventBrazeConsent
                );

                if (
                    eventBrazeConsentAsString !== latestUserBrazeConsentString
                ) {
                    setConsentOnBraze(eventBrazeConsent);
                    latestUserBrazeConsentString = eventBrazeConsentAsString;
                }
            }
        }
    }

    function getEventConsentState(eventConsentState) {
        return eventConsentState && eventConsentState.getGDPRConsentState
            ? eventConsentState.getGDPRConsentState()
            : {};
    }

    function generateBrazeConsentStatePayload(consentState) {
        if (!parsedConsentMappings) return {};

        var payload = {};

        // These are Braze's consent constants for Braze's Audience Sync to Google
        // https://www.braze.com/docs/partners/canvas_steps/google_audience_sync

        var googleToBrazeConsentMap = {
            google_ad_user_data: '$google_ad_user_data',
            google_ad_personalization: '$google_ad_personalization',
        };

        for (var i = 0; i <= parsedConsentMappings.length - 1; i++) {
            var mappingEntry = parsedConsentMappings[i];
            // Although consent purposes can be inputted into the UI in any casing
            // the SDK will automatically lowercase them to prevent pseudo-duplicate
            // consent purposes, so we call `toLowerCase` on the consentMapping purposes here
            var mpMappedConsentName = mappingEntry.map.toLowerCase();
            // that mappingEntry.value returned from the server does not have a $ appended, so we have to add it
            var brazeMappedConsentName =
                googleToBrazeConsentMap[mappingEntry.value];

            if (
                consentState[mpMappedConsentName] &&
                brazeMappedConsentName &&
                brazeConsentKeys.indexOf(brazeMappedConsentName) !== -1
            ) {
                payload[brazeMappedConsentName] =
                    consentState[mpMappedConsentName].Consented;
            }
        }

        return payload;
    }

    function getUserConsentState(user) {
        var userConsentState = {};

        var consentState = user.getConsentState();

        if (consentState && consentState.getGDPRConsentState) {
            userConsentState = consentState.getGDPRConsentState();
        }

        return userConsentState;
    }

    function parseConsentSettingsString(consentMappingString) {
        return JSON.parse(consentMappingString.replace(/&quot;/g, '"'));
    }

    function initForwarder(
        settings,
        service,
        testMode,
        trackerId,
        userAttributes,
        userIdentities,
        appVersion,
        appName,
        customFlags
    ) {
        // check to see if there is a logger for backwards compatibility, and if not, mock one to avoid errors
        if (!self.logger) {
            // create a logger
            self.logger = {
                verbose: function() {},
            };
        }
        // eslint-disable-line no-unused-vars
        mpCustomFlags = customFlags;
        try {
            forwarderSettings = settings;
            bundleCommerceEventData =
                forwarderSettings.bundleCommerceEventData === 'True';
            forwardSkuAsProductName =
                forwarderSettings.forwardSkuAsProductName === 'True';
            useEcommerceRecommendedEvents =
                forwarderSettings.useEcommerceRecommendedEvents === 'True';
            // Customer-configured attribute names for the recommended eCommerce
            // fields. Unset settings leave these null and the defaults apply.
            mappedCartIdAttribute = getMappedAttributeName(
                forwarderSettings.cartIdAttribute
            );
            mappedCheckoutIdAttribute = getMappedAttributeName(
                forwarderSettings.checkoutIdAttribute
            );
            mappedImageUrlAttribute = getMappedAttributeName(
                forwarderSettings.imageUrlAttribute
            );
            mappedProductUrlAttribute = getMappedAttributeName(
                forwarderSettings.productUrlAttribute
            );
            mappedSubtotalValueAttribute = getMappedAttributeName(
                forwarderSettings.subtotalValueAttribute
            );
            reportingService = service;
            // 30 min is Braze default
            options.sessionTimeoutInSeconds =
                forwarderSettings.ABKSessionTimeoutKey || 1800;
            options.sdkFlavor = 'mparticle';
            options.allowUserSuppliedJavascript =
                forwarderSettings.enableHtmlInAppMessages == 'True';
            options.doNotLoadFontAwesome =
                forwarderSettings.doNotLoadFontAwesome == 'True';

            if (forwarderSettings.safariWebsitePushId) {
                options.safariWebsitePushId =
                    forwarderSettings.safariWebsitePushId;
            }

            if (forwarderSettings.serviceWorkerLocation) {
                options.serviceWorkerLocation =
                    forwarderSettings.serviceWorkerLocation;
            }

            if (forwarderSettings.consentMappingSDK) {
                parsedConsentMappings = parseConsentSettingsString(
                    forwarderSettings.consentMappingSDK
                );
                if (managedMode) {
                    if (
                        !Array.isArray(parsedConsentMappings) ||
                        parsedConsentMappings.length
                    ) {
                        hasConsentMappings = true;
                    }
                } else if (parsedConsentMappings.length) {
                    hasConsentMappings = true;
                }
            }

            if (forwarderSettings.subscriptionGroupMapping) {
                parsedSubscriptionGroupMapping = decodeSubscriptionGroupMappings(
                    forwarderSettings.subscriptionGroupMapping
                );
            }

            var cluster =
                forwarderSettings.cluster ||
                forwarderSettings.dataCenterLocation;

            if (clusterMapping.hasOwnProperty(cluster)) {
                options.baseUrl = clusterMapping[cluster];
            } else {
                var customUrl = decodeClusterSetting(cluster);
                if (customUrl) {
                    options.baseUrl = customUrl;
                }
            }

            var initContext = null;
            var initConsentGen = managedConsentGen;
            var initIdentityGen = managedIdentityGen;
            var initLifecycleSeq = managedLifecycleSeq;
            if (managedMode) {
                initContext = pendingManagedProfileContext;
                pendingManagedProfileContext = null;
            }

            if (mpCustomFlags && mpCustomFlags[moduleId.toString()]) {
                var brazeFlags = mpCustomFlags[moduleId.toString()];
                if (typeof brazeFlags.initOptions === 'function') {
                    brazeFlags.initOptions(options);
                }
            }

            if (managedMode) {
                if (managedSessionOpened && activeManagedBinding) {
                    return 'Successfully initialized: ' + name;
                }
                if (
                    managedLifecycleSeq !== initLifecycleSeq ||
                    managedConsentGen !== initConsentGen ||
                    managedIdentityGen !== initIdentityGen
                ) {
                    if (
                        pendingManagedProfileContext &&
                        pendingManagedProfileContext.consentGeneration ===
                            managedConsentGen &&
                        pendingManagedProfileContext.identityGeneration ===
                            managedIdentityGen
                    ) {
                        initContext = pendingManagedProfileContext;
                        pendingManagedProfileContext = null;
                    } else {
                        initContext = null;
                    }
                }
                if (
                    !isValidManagedCapability(managedCapability) ||
                    !isValidApprovedProfileContext(
                        initContext,
                        managedCapability
                    ) ||
                    !isManagedConsentApprovedForStart(initContext)
                ) {
                    managedForwardingAllowed = false;
                    var liveSuppressedUser = getLiveBrazeUser();
                    if (
                        !activeManagedBinding ||
                        !liveSuppressedUser ||
                        getLiveBrazeUserId(liveSuppressedUser) !==
                            activeManagedBinding.approvedBrazeId
                    ) {
                        managedBrazeRunning = false;
                        activeManagedBinding = null;
                    }
                    return 'Suppressed managed initialization: ' + name;
                }
                if (!braze.initialize(forwarderSettings.apiKey, options)) {
                    return 'Failed to initialize: ' + name;
                }
                if (
                    resolveManagedBrazeId(initContext) === null &&
                    initContext.isLoggedIn !== true
                ) {
                    var initLiveUser = getLiveBrazeUser();
                    if (typeof getLiveBrazeUserId(initLiveUser) === 'string') {
                        // Braze 6.9 requestImmediateDataFlush starts a session
                        // under the retained user ID when the saved session has
                        // expired, and wipeData would drop queued withdrawals.
                        // Unregister prior push and defer startup until login
                        // or a clean anonymous state.
                        if (typeof braze.unregisterPush === 'function') {
                            kitLogger('braze.unregisterPush');
                            braze.unregisterPush();
                        }
                        managedBrazeRunning = false;
                        managedSessionOpened = false;
                        managedForwardingAllowed = false;
                        activeManagedBinding = null;
                        managedDeferredInit = {
                            capability: managedCapability,
                            forwarderSettings: forwarderSettings,
                            options: options,
                        };
                        return 'Successfully initialized: ' + name;
                    }
                }
                var managedFinished = finishManagedBrazeInitialization(
                    forwarderSettings,
                    initContext,
                    managedCapability
                );
                if (!managedFinished) {
                    return 'Failed to initialize: ' + name;
                }
                return 'Successfully initialized: ' + name;
            }

            if (testMode !== true) {
                braze.initialize(forwarderSettings.apiKey, options);
                finishBrazeInitialization(forwarderSettings);
            } else {
                if (!braze.initialize(forwarderSettings.apiKey, options)) {
                    return 'Failed to initialize: ' + name;
                }
                finishBrazeInitialization(forwarderSettings);
            }
            return 'Successfully initialized: ' + name;
        } catch (e) {
            return (
                'Failed to initialize: ' + name + ' with error: ' + e.message
            );
        }
    }

    function finishManagedBrazeInitialization(
        forwarderSettings,
        initContext,
        cap
    ) {
        braze.addSdkMetadata(['mp']);

        lastManagedIdentityGeneration = initContext.identityGeneration;
        if (!activateManagedProfileBinding(initContext)) {
            managedForwardingAllowed = false;
            // Retain binding only if Braze already switched to the target ID
            // so a later consent withdrawal can clear any partial write.
            var liveAfterFail = getLiveBrazeUser();
            if (
                liveAfterFail &&
                activeManagedBinding &&
                getLiveBrazeUserId(liveAfterFail) ===
                    activeManagedBinding.approvedBrazeId
            ) {
                managedBrazeRunning = true;
            } else {
                managedBrazeRunning = false;
                activeManagedBinding = null;
            }
            return false;
        }

        if (!managedWebPushPrimed) {
            primeBrazeWebPush();
            managedWebPushPrimed = true;
        }

        openSession(forwarderSettings);
        managedBrazeRunning = true;
        managedSessionOpened = true;
        managedForwardingAllowed = true;
        return true;
    }

    function finishBrazeInitialization(forwarderSettings) {
        braze.addSdkMetadata(['mp']);
        primeBrazeWebPush();

        const currentUser =
            mParticle.Identity !== null
                ? mParticle.Identity.getCurrentUser()
                : null;
        const mpid = currentUser ? currentUser.getMPID() : null;

        if (currentUser && mpid) {
            onUserIdentified(currentUser);
            if (hasConsentMappings) {
                prepareInitialConsent(currentUser);
            }
        }

        openSession(forwarderSettings);
    }

    /**************************/
    /** End mParticle API **/
    /**************************/

    function decodeClusterSetting(clusterSetting) {
        if (clusterSetting) {
            var decodedSetting = clusterSetting.replace(/&amp;/g, '&');
            decodedSetting = clusterSetting.replace(/&quot;/g, '"');
            try {
                var clusterSettingObject = JSON.parse(decodedSetting);
                if (clusterSettingObject && clusterSettingObject.JS) {
                    return 'https://' + clusterSettingObject.JS + '/api/v3';
                }
            } catch (e) {
                console.log(
                    'Unable to configure custom Braze cluster: ' + e.toString()
                );
            }
        }
    }

    function decodeSubscriptionGroupMappings(subscriptionGroupSetting) {
        var subscriptionGroupIds = {};
        try {
            var decodedSetting = subscriptionGroupSetting.replace(
                /&quot;/g,
                '"'
            );
            var parsedSetting = JSON.parse(decodedSetting);
            for (let subscriptionGroupMap of parsedSetting) {
                var key = subscriptionGroupMap.map;
                var value = subscriptionGroupMap.value;
                subscriptionGroupIds[key] = value;
            }
        } catch (e) {
            console.error(
                'Unable to configure custom Braze subscription group mappings.'
            );
        }
        return subscriptionGroupIds;
    }

    function getSanitizedStringForBraze(value) {
        if (typeof value === 'string') {
            if (value.substr(0, 1) === '$') {
                return value.replace(/^\$+/g, '');
            } else {
                return value;
            }
        }
        return null;
    }

    function getSanitizedValueForBraze(value) {
        if (typeof value === 'string') {
            return getSanitizedStringForBraze(value);
        }

        if (Array.isArray(value)) {
            var sanitizedArray = [];
            for (var i in value) {
                var element = value[i];
                var sanitizedElement = getSanitizedStringForBraze(element);
                if (sanitizedElement == null) {
                    return null;
                }
                sanitizedArray.push(sanitizedElement);
            }
            return sanitizedArray;
        }
        return value;
    }

    function getSanitizedCustomProperties(customProperties) {
        var sanitizedProperties = {},
            value,
            sanitizedPropertyName,
            sanitizedValue;

        if (customProperties == null) {
            customProperties = {};
        }

        if (typeof customProperties !== 'object') {
            return null;
        }

        for (var propertyName in customProperties) {
            value = customProperties[propertyName];
            sanitizedPropertyName = getSanitizedValueForBraze(propertyName);
            sanitizedValue =
                typeof value === 'string'
                    ? getSanitizedValueForBraze(value)
                    : value;
            sanitizedProperties[sanitizedPropertyName] = sanitizedValue;
        }
        return sanitizedProperties;
    }

    this.init = initForwarder;
    this.process = processEvent;
    this.setUserIdentity = setUserIdentity;
    this.setUserAttribute = setUserAttribute;
    this.onUserIdentified = onUserIdentified;
    this.removeUserAttribute = removeUserAttribute;
    this.decodeClusterSetting = decodeClusterSetting;
    this.decodeSubscriptionGroupMappings = decodeSubscriptionGroupMappings;
    this._onManagedRuntime = onManagedRuntime;
    this._bindManagedCapability = bindManagedCapability;
    this._setManagedProfileContext = setManagedProfileContext;
    this._onManagedUserIdentified = onManagedUserIdentified;
    this._onManagedConsentUpdate = onManagedConsentUpdate;
    this.onManagedConsentWithdrawal = onManagedConsentWithdrawal;

    /* An example output of this logger if we pass in a purchase event for 1 iPhone
     with a SKU of iphoneSku that cost $999 with a product attribute of 
     color: blue would be:
     mParticle - Braze Web Kit log:
     braze.logPurchase:
     iphone,
     999,
     USD,
     1,
     {\"color\":\"blue\",\"Sku":"iphoneSKU"},\n`;
     */
    function kitLogger(method) {
        var msg = 'mParticle - Braze Web Kit log:';

        var nonMethodArguments = Array.prototype.slice.call(arguments, 1);
        msg += '\n' + method + ':\n';

        nonMethodArguments.forEach(function(arg) {
            if (isObject(arg) || Array.isArray(arg)) {
                msg += JSON.stringify(arg);
            } else {
                msg += arg;
            }
            msg += ',\n';
        });

        self.logger.verbose(msg);
    }
};

function getId() {
    return moduleId;
}

function register(config) {
    var forwarderNameWithSuffix = [name, suffix].join('-');
    if (!config) {
        window.console.log(
            'You must pass a config object to register the kit ' +
                forwarderNameWithSuffix
        );
        return;
    }

    if (!isObject(config)) {
        window.console.log(
            "'config' must be an object. You passed in a " + typeof config
        );
        return;
    }

    if (isObject(config.kits)) {
        config.kits[forwarderNameWithSuffix] = {
            constructor: constructor,
        };
    } else {
        config.kits = {};
        config.kits[forwarderNameWithSuffix] = {
            constructor: constructor,
        };
    }
    window.console.log(
        'Successfully registered ' +
            forwarderNameWithSuffix +
            ' to your mParticle configuration'
    );
}

if (window && window.mParticle && window.mParticle.addForwarder) {
    window.mParticle.addForwarder({
        name: name,
        constructor: constructor,
        getId: getId,
        // A suffix is added if there are multiple different versions of
        // a client kit.  This matches the suffix in the DB.
        suffix: suffix,
    });
}

function mergeObjects() {
    var resObj = {};
    for (var i = 0; i < arguments.length; i += 1) {
        var obj = arguments[i],
            keys = Object.keys(obj);
        for (var j = 0; j < keys.length; j += 1) {
            resObj[keys[j]] = obj[keys[j]];
        }
    }
    return resObj;
}

function isObject(val) {
    return (
        val != null && typeof val === 'object' && Array.isArray(val) === false
    );
}

function isEmpty(value) {
    return value == null || !(Object.keys(value) || value).length;
}

module.exports = {
    register: register,
    getVersion: function() {
        return version;
    },
};
