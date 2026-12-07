// Google requires event and user attribute strings to have specific limits
// in place when sending to data layer.
// https://support.google.com/analytics/answer/11202874?sjid=7958830619827381593-NA

var ConsentHandler = require('./consent');

var EVENT_NAME_MAX_LENGTH = 40;
var EVENT_ATTRIBUTE_KEY_MAX_LENGTH = 40;
var EVENT_ATTRIBUTE_VAL_MAX_LENGTH = 100;
var EVENT_ATTRIBUTE_MAX_NUMBER = 100;
var PAGE_TITLE_MAX_LENGTH = 300;
var PAGE_REFERRER_MAX_LENGTH = 420;
var PAGE_LOCATION_MAX_LENGTH = 1000;

var USER_ATTRIBUTE_KEY_MAX_LENGTH = 24;
var USER_ATTRIBUTE_VALUE_MAX_LENGTH = 36;

var PRODUCT_ATTRIBUTE_MAX_NUMBER = 10;

var PAGE_TITLE_KEY = 'page_title';
var PAGE_LOCATION_KEY = 'page_location';
var PAGE_REFERRER_KEY = 'page_referrer';

var RESERVED_PRODUCT_KEYS = [
    'item_category',
    'item_category2',
    'item_category3',
    'item_category4',
    'item_category5',
];

var FORBIDDEN_PREFIXES = ['google_', 'firebase_', 'ga_'];
var FORBIDDEN_CHARACTERS_REGEX = /[^a-zA-Z0-9_]/g;
var GA_DISABLE_COORDINATOR_KEY = '__mpGaDisableCoordinator';
var PAGE_CONSENT_DENIALS_KEY = '__mpGa4DeniedConsentOwners';

function getPageDeniedConsentOwners() {
    if (typeof window === 'undefined') {
        return null;
    }

    window.GoogleAnalytics4Kit = window.GoogleAnalytics4Kit || {};
    if (!Array.isArray(window.GoogleAnalytics4Kit[PAGE_CONSENT_DENIALS_KEY])) {
        window.GoogleAnalytics4Kit[PAGE_CONSENT_DENIALS_KEY] = [];
    }

    return window.GoogleAnalytics4Kit[PAGE_CONSENT_DENIALS_KEY];
}

function setOwnerDeniedConsentProperties(
    owner,
    deniedPayload,
    instanceName,
    measurementId,
    generation
) {
    var entries = getPageDeniedConsentOwners();
    if (!entries) {
        return false;
    }

    var index = -1;
    for (var i = 0; i < entries.length; i++) {
        if (entries[i].owner === owner) {
            index = i;
            break;
        }
    }

    var keys = deniedPayload ? Object.keys(deniedPayload) : [];
    if (keys.length === 0) {
        if (index !== -1) {
            entries.splice(index, 1);
            return true;
        }
        return false;
    }

    var properties = {};
    for (var j = 0; j < keys.length; j++) {
        properties[keys[j]] = true;
    }

    if (index !== -1) {
        entries[index].instanceName = instanceName;
        entries[index].measurementId = measurementId;
        entries[index].generation = generation;
        entries[index].properties = properties;
    } else {
        entries.push({
            owner: owner,
            instanceName: instanceName,
            measurementId: measurementId,
            generation: generation,
            properties: properties,
        });
    }
    return true;
}

function retireObsoleteDeniedConsentOwners(instanceName, currentGeneration) {
    if (typeof currentGeneration !== 'number') {
        return false;
    }

    var entries = getPageDeniedConsentOwners();
    if (!entries) {
        return false;
    }

    var removed = false;
    for (var i = entries.length - 1; i >= 0; i--) {
        var entry = entries[i];
        if (
            entry.instanceName === instanceName &&
            entry.generation !== currentGeneration
        ) {
            entries.splice(i, 1);
            removed = true;
        }
    }

    return removed;
}

function applyOtherOwnersDeniedConsent(owner, payload) {
    var entries = getPageDeniedConsentOwners();
    if (!entries || !payload) {
        return payload;
    }

    var keys = Object.keys(payload);
    for (var i = 0; i < entries.length; i++) {
        if (entries[i].owner === owner) {
            continue;
        }
        var deniedProps = entries[i].properties;
        for (var j = 0; j < keys.length; j++) {
            if (deniedProps[keys[j]]) {
                payload[keys[j]] = 'denied';
            }
        }
    }

    return payload;
}

function getGaDisableCoordinator(measurementId, createIfMissing) {
    if (
        !measurementId ||
        typeof window === 'undefined' ||
        typeof Object.getOwnPropertyDescriptor !== 'function' ||
        typeof Object.defineProperty !== 'function'
    ) {
        return null;
    }

    var key = 'ga-disable-' + measurementId;
    var descriptor = Object.getOwnPropertyDescriptor(window, key);

    if (
        descriptor &&
        descriptor.get &&
        descriptor.get[GA_DISABLE_COORDINATOR_KEY]
    ) {
        return descriptor.get[GA_DISABLE_COORDINATOR_KEY];
    }

    if (!createIfMissing) {
        return null;
    }

    if (descriptor && !descriptor.configurable) {
        return null;
    }

    var hasExternalAccessor = Boolean(
        descriptor && (descriptor.get || descriptor.set)
    );
    var externalGet = hasExternalAccessor ? descriptor.get : null;
    var externalSet = hasExternalAccessor ? descriptor.set : null;
    var externalDisabled = hasExternalAccessor ? false : Boolean(window[key]);
    var disablingOwners = [];

    var coordinator = {
        setOwnerDisabled: function(
            owner,
            isDisabled,
            instanceName,
            generation
        ) {
            var index = -1;
            for (var i = 0; i < disablingOwners.length; i++) {
                if (disablingOwners[i].owner === owner) {
                    index = i;
                    break;
                }
            }
            if (isDisabled) {
                if (index === -1) {
                    disablingOwners.push({
                        owner: owner,
                        instanceName: instanceName,
                        generation: generation,
                    });
                } else {
                    disablingOwners[index].instanceName = instanceName;
                    disablingOwners[index].generation = generation;
                }
            } else if (index !== -1) {
                disablingOwners.splice(index, 1);
            }
        },
        retireObsoleteOwners: function(instanceName, currentGeneration) {
            if (typeof currentGeneration !== 'number') {
                return false;
            }
            var removed = false;
            for (var i = disablingOwners.length - 1; i >= 0; i--) {
                var entry = disablingOwners[i];
                if (
                    entry.instanceName === instanceName &&
                    entry.generation !== currentGeneration
                ) {
                    disablingOwners.splice(i, 1);
                    removed = true;
                }
            }
            return removed;
        },
    };

    var getter = function() {
        var isExternallyDisabled = externalGet
            ? Boolean(externalGet.call(window))
            : externalDisabled;
        return Boolean(isExternallyDisabled || disablingOwners.length > 0);
    };
    getter[GA_DISABLE_COORDINATOR_KEY] = coordinator;

    var setter = function(value) {
        if (externalSet) {
            externalSet.call(window, value);
        }
        if (!externalGet) {
            externalDisabled = Boolean(value);
        }
    };

    try {
        Object.defineProperty(window, key, {
            configurable: true,
            enumerable: true,
            get: getter,
            set: setter,
        });
        return coordinator;
    } catch (e) {
        return null;
    }
}

function truncateString(string, limit) {
    return !!string && string.length > limit
        ? string.substring(0, limit)
        : string;
}

function isEmpty(value) {
    return value == null || !(Object.keys(value) || value).length;
}

function Common() {
    this.consentMappings = [];
    this.consentPayloadDefaults = {};
    this.consentPayloadAsString = '';
    this.sentConsentProperties = {};
    this.isConsentRevoked = false;
    this.ownerId = {};
    this.ownerInstanceName = null;
    this.ownerInitGeneration = null;
    this.isInitialOptOut = false;
    this.initConsentUser = undefined;
    this.registeredGaDisableOwnerKey = null;
    this.registeredGaDisableMeasurementId = null;
    this.registeredDeniedConsentOwnerKey = null;

    this.consentHandler = new ConsentHandler(this);
}

Common.prototype.forwarderSettings = null;

Common.prototype.getOwnerInstanceName = function() {
    return typeof this.ownerInstanceName === 'string' && this.ownerInstanceName
        ? this.ownerInstanceName
        : 'default_instance';
};

Common.prototype.getOwnerKey = function() {
    return this.ownerId;
};

Common.prototype.mergeObjects = function() {
    var resObj = {};
    for (var i = 0; i < arguments.length; i += 1) {
        var obj = arguments[i],
            keys = Object.keys(obj);
        for (var j = 0; j < keys.length; j += 1) {
            resObj[keys[j]] = obj[keys[j]];
        }
    }
    return resObj;
};

Common.prototype.truncateAttributes = function(
    attributes,
    keyLimit,
    valueLimit
) {
    var truncatedAttributes = {};

    if (!isEmpty(attributes)) {
        Object.keys(attributes).forEach(function(attribute) {
            var key = truncateString(attribute, keyLimit);
            var valueLimitOverride;
            switch (key) {
                case PAGE_TITLE_KEY:
                    valueLimitOverride = PAGE_TITLE_MAX_LENGTH;
                    break;
                case PAGE_REFERRER_KEY:
                    valueLimitOverride = PAGE_REFERRER_MAX_LENGTH;
                    break;
                case PAGE_LOCATION_KEY:
                    valueLimitOverride = PAGE_LOCATION_MAX_LENGTH;
                    break;
                default:
                    valueLimitOverride = valueLimit;
            }
            var val = truncateString(attributes[attribute], valueLimitOverride);
            truncatedAttributes[key] = val;
        });
    }

    return truncatedAttributes;
};

Common.prototype.limitAttributes = function(attributes, limitNumber) {
    if (isEmpty(attributes)) {
        return {};
    }

    var attributeKeys = Object.keys(attributes);

    attributeKeys.sort();

    var limitedAttributes = attributeKeys
        .slice(0, limitNumber)
        .reduce(function(obj, key) {
            obj[key] = attributes[key];
            return obj;
        }, {});

    return limitedAttributes;
};

Common.prototype.limitEventAttributes = function(attributes) {
    return this.limitAttributes(attributes, EVENT_ATTRIBUTE_MAX_NUMBER);
};

Common.prototype.limitProductAttributes = function(attributes) {
    var productAttributes = {};
    var reservedAttributes = {};

    for (var key in attributes) {
        if (RESERVED_PRODUCT_KEYS.indexOf(key) >= 0) {
            reservedAttributes[key] = attributes[key];
        } else {
            productAttributes[key] = attributes[key];
        }
    }

    var limitedProductAttributes = this.limitAttributes(
        productAttributes,
        PRODUCT_ATTRIBUTE_MAX_NUMBER
    );

    return this.mergeObjects(limitedProductAttributes, reservedAttributes);
};

Common.prototype.getEventConsentState = function(eventConsentState) {
    return eventConsentState && eventConsentState.getGDPRConsentState
        ? eventConsentState.getGDPRConsentState()
        : {};
};

Common.prototype.recordSentConsentProperties = function(consentPayload) {
    if (!consentPayload || typeof consentPayload !== 'object') {
        return;
    }

    var keys = Object.keys(consentPayload);
    for (var i = 0; i < keys.length; i++) {
        this.sentConsentProperties[keys[i]] = true;
    }
};

Common.prototype.maybeSendConsentUpdateToGoogle = function(consentState) {
    // If consent payload is empty,
    // we never sent an initial default consent state
    // so we shouldn't send an update.
    if (
        this.consentPayloadAsString &&
        this.consentMappings &&
        !this.isEmpty(consentState)
    ) {
        var updatedConsentPayload = this.consentHandler.generateConsentStatePayloadFromMappings(
            consentState,
            this.consentMappings
        );
        applyOtherOwnersDeniedConsent(
            this.getOwnerKey(),
            updatedConsentPayload
        );

        var eventConsentAsString = JSON.stringify(updatedConsentPayload);

        if (eventConsentAsString !== this.consentPayloadAsString) {
            gtag('consent', 'update', updatedConsentPayload);
            this.consentPayloadAsString = eventConsentAsString;
            this.recordSentConsentProperties(updatedConsentPayload);
            return true;
        }
    }
    return false;
};

Common.prototype.sendRestoredConsentUpdate = function(consentState) {
    if (typeof window === 'undefined' || typeof window.gtag !== 'function') {
        return;
    }

    var hasMappings = this.consentMappings && this.consentMappings.length > 0;
    var hasDefaults = !this.isEmpty(this.consentPayloadDefaults);

    if (hasMappings || hasDefaults) {
        var updatedConsentPayload = this.consentHandler.generateConsentStatePayloadFromMappings(
            consentState,
            this.consentMappings
        );
        applyOtherOwnersDeniedConsent(
            this.getOwnerKey(),
            updatedConsentPayload
        );

        if (!this.isEmpty(updatedConsentPayload)) {
            window.gtag('consent', 'update', updatedConsentPayload);
            this.consentPayloadAsString = JSON.stringify(updatedConsentPayload);
            this.recordSentConsentProperties(updatedConsentPayload);
        }
    }
};

Common.prototype.sendDefaultConsentPayloadToGoogle = function(consentPayload) {
    this.consentPayloadAsString = JSON.stringify(consentPayload);
    this.recordSentConsentProperties(consentPayload);

    gtag('consent', 'default', consentPayload);
};

Common.prototype.clearDeniedConsentOwnership = function() {
    var ownerKey = this.getOwnerKey();
    var removed = setOwnerDeniedConsentProperties(ownerKey, null);
    if (
        this.registeredDeniedConsentOwnerKey !== null &&
        this.registeredDeniedConsentOwnerKey !== ownerKey
    ) {
        if (
            setOwnerDeniedConsentProperties(
                this.registeredDeniedConsentOwnerKey,
                null
            )
        ) {
            removed = true;
        }
    }
    this.registeredDeniedConsentOwnerKey = null;
    return removed;
};

Common.prototype.retireObsoleteOwners = function() {
    var currentGeneration = this.ownerInitGeneration;
    var measurementId =
        this.forwarderSettings && this.forwarderSettings.measurementId;
    if (typeof currentGeneration !== 'number' || !measurementId) {
        return false;
    }

    var instanceName = this.getOwnerInstanceName();
    var coordinator = getGaDisableCoordinator(measurementId, false);
    if (coordinator && typeof coordinator.retireObsoleteOwners === 'function') {
        coordinator.retireObsoleteOwners(instanceName, currentGeneration);
    }

    return retireObsoleteDeniedConsentOwners(instanceName, currentGeneration);
};

Common.prototype.disableGaCollection = function(throwOnFailure) {
    var measurementId =
        this.forwarderSettings && this.forwarderSettings.measurementId;
    var ownerKey = this.getOwnerKey();
    this.registeredGaDisableOwnerKey = ownerKey;
    this.registeredGaDisableMeasurementId = measurementId || null;
    var coordinator = getGaDisableCoordinator(measurementId, true);
    if (coordinator) {
        coordinator.setOwnerDisabled(
            ownerKey,
            true,
            this.getOwnerInstanceName(),
            this.ownerInitGeneration
        );
    } else if (measurementId && typeof window !== 'undefined') {
        var windowKey = 'ga-disable-' + measurementId;
        if (!window[windowKey]) {
            try {
                window[windowKey] = true;
            } catch (e) {
                if (throwOnFailure) {
                    throw e;
                }
            }
            if (!window[windowKey] && throwOnFailure) {
                throw new Error('Unable to set ' + windowKey);
            }
        }
    }
};

Common.prototype.clearGaDisableOwnership = function() {
    var currentMeasurementId =
        this.forwarderSettings && this.forwarderSettings.measurementId;
    var ownerKey = this.getOwnerKey();
    var targets = [];
    if (currentMeasurementId) {
        targets.push({
            ownerKey: ownerKey,
            measurementId: currentMeasurementId,
        });
    }
    if (
        this.registeredGaDisableOwnerKey !== null &&
        this.registeredGaDisableMeasurementId &&
        (this.registeredGaDisableOwnerKey !== ownerKey ||
            this.registeredGaDisableMeasurementId !== currentMeasurementId)
    ) {
        targets.push({
            ownerKey: this.registeredGaDisableOwnerKey,
            measurementId: this.registeredGaDisableMeasurementId,
        });
    }

    for (var i = 0; i < targets.length; i++) {
        var keyToClear = targets[i].ownerKey;
        var measurementId = targets[i].measurementId;
        var coordinator = getGaDisableCoordinator(measurementId, false);
        if (coordinator) {
            coordinator.setOwnerDisabled(keyToClear, false);
        }
        // When no coordinator can be installed (for example, a non-configurable
        // disable property), preserve disablement conservatively because
        // external writes cannot be distinguished from the kit's own writes.
    }

    this.registeredGaDisableOwnerKey = null;
    this.registeredGaDisableMeasurementId = null;
};

Common.prototype.revokeConsent = function(user) {
    var ownerKey = this.getOwnerKey();
    var measurementId =
        this.forwarderSettings && this.forwarderSettings.measurementId;
    this.registeredDeniedConsentOwnerKey = ownerKey;
    var disableError = null;
    try {
        this.disableGaCollection(true);
    } catch (e) {
        disableError = e;
    }

    var deniedPayload =
        arguments.length > 0
            ? this.consentHandler.getRevokedConsentPayload(user)
            : this.consentHandler.getRevokedConsentPayload();

    setOwnerDeniedConsentProperties(
        ownerKey,
        deniedPayload,
        this.getOwnerInstanceName(),
        measurementId || null,
        this.ownerInitGeneration
    );

    if (
        !this.isEmpty(deniedPayload) &&
        typeof window !== 'undefined' &&
        typeof window.gtag === 'function'
    ) {
        var deniedPayloadAsString = JSON.stringify(deniedPayload);

        if (
            !this.isConsentRevoked ||
            deniedPayloadAsString !== this.consentPayloadAsString
        ) {
            window.gtag('consent', 'update', deniedPayload);
            this.consentPayloadAsString = deniedPayloadAsString;
            this.recordSentConsentProperties(deniedPayload);
        }
    }

    if (disableError) {
        throw disableError;
    }

    this.isConsentRevoked = true;
};

Common.prototype.restoreConsent = function(user) {
    var wasRevoked = this.isConsentRevoked;
    this.clearGaDisableOwnership();

    var hasMappings = this.consentMappings && this.consentMappings.length > 0;
    var hasDefaults = !this.isEmpty(this.consentPayloadDefaults);

    if (typeof window === 'undefined') {
        this.isConsentRevoked = false;
        this.clearDeniedConsentOwnership();
        return;
    }

    if (typeof window.gtag !== 'function') {
        if (hasMappings || hasDefaults) {
            throw new Error('window.gtag is not available to restore consent');
        }
        this.isConsentRevoked = false;
        this.clearDeniedConsentOwnership();
        return;
    }

    this.isConsentRevoked = false;
    var hadDeniedConsent = this.clearDeniedConsentOwnership();

    var consentState =
        arguments.length > 0
            ? this.consentHandler.getUserConsentState(user)
            : this.consentHandler.getUserConsentState();

    if (hasMappings || hasDefaults) {
        var updatedConsentPayload = this.consentHandler.generateConsentStatePayloadFromMappings(
            consentState,
            this.consentMappings
        );
        applyOtherOwnersDeniedConsent(
            this.getOwnerKey(),
            updatedConsentPayload
        );

        if (!this.isEmpty(updatedConsentPayload)) {
            var updatedAsString = JSON.stringify(updatedConsentPayload);

            if (
                wasRevoked ||
                hadDeniedConsent ||
                updatedAsString !== this.consentPayloadAsString
            ) {
                window.gtag('consent', 'update', updatedConsentPayload);
                this.consentPayloadAsString = updatedAsString;
                this.recordSentConsentProperties(updatedConsentPayload);
            }
        }
    }
};

Common.prototype.truncateEventName = function(eventName) {
    return truncateString(eventName, EVENT_NAME_MAX_LENGTH);
};

Common.prototype.truncateEventAttributes = function(eventAttributes) {
    return this.truncateAttributes(
        eventAttributes,
        EVENT_ATTRIBUTE_KEY_MAX_LENGTH,
        EVENT_ATTRIBUTE_VAL_MAX_LENGTH
    );
};

Common.prototype.standardizeParameters = function(parameters) {
    var standardizedParameters = {};
    for (var key in parameters) {
        var standardizedKey = this.standardizeName(key);
        standardizedParameters[standardizedKey] = parameters[key];
    }
    return standardizedParameters;
};

Common.prototype.standardizeName = function(name) {
    if (
        window.GoogleAnalytics4Kit.hasOwnProperty(
            'setCustomNameStandardization'
        )
    ) {
        try {
            name = window.GoogleAnalytics4Kit.setCustomNameStandardization(
                name
            );
        } catch (e) {
            console.warn(
                'Error calling setCustomNameStandardization callback. Check your callback.  Data will still be sent without user-defined standardization. See our docs for proper use - https://docs.mparticle.com/integrations/google-analytics-4/event/',
                e
            );
        }
    }

    // names of events and parameters have the following requirements:
    // 1. They must only contain letters, numbers, and underscores
    function removeForbiddenCharacters(name) {
        return name.replace(FORBIDDEN_CHARACTERS_REGEX, '_');
    }

    // 2. They must start with a letter
    function doesNameStartsWithLetter(name) {
        return !isEmpty(name) && /^[a-zA-Z]/.test(name.charAt(0));
    }

    // 3. They must not start with certain prefixes
    function doesNameStartWithForbiddenPrefix(name) {
        var hasPrefix = false;
        if (!isEmpty(name)) {
            for (var i = 0; i < FORBIDDEN_PREFIXES.length; i++) {
                var prefix = FORBIDDEN_PREFIXES[i];
                if (name.indexOf(prefix) === 0) {
                    hasPrefix = true;
                    break;
                }
            }
        }

        return hasPrefix;
    }

    function removeNonAlphabetCharacterFromStart(name) {
        var str = name.slice();
        while (!isEmpty(str) && str.charAt(0).match(/[^a-zA-Z]/i)) {
            str = str.substring(1);
        }
        return str;
    }

    function removeForbiddenPrefix(name) {
        var str = name.slice();

        FORBIDDEN_PREFIXES.forEach(function(prefix) {
            if (str.indexOf(prefix) === 0) {
                str = str.replace(prefix, '');
            }
        });

        return str;
    }

    var standardizedName = removeForbiddenCharacters(name);

    // While loops is required because there is a chance that once certain sanitization
    // occurs, that the resulting string will end up violating a different criteria.
    // An example is 123___google_$$google_test_event.  If letters, are removed and
    // prefix is removed once, the remaining string will be __google_test_event which violates
    // a string starting with a letter.  We have to repeat the sanitizations repeatedly
    // until all criteria checks pass.
    while (
        !doesNameStartsWithLetter(standardizedName) ||
        doesNameStartWithForbiddenPrefix(standardizedName)
    ) {
        standardizedName = removeNonAlphabetCharacterFromStart(
            standardizedName
        );
        standardizedName = removeForbiddenPrefix(standardizedName);
    }

    return standardizedName;
};

Common.prototype.truncateUserAttributes = function(userAttributes) {
    return this.truncateAttributes(
        userAttributes,
        USER_ATTRIBUTE_KEY_MAX_LENGTH,
        USER_ATTRIBUTE_VALUE_MAX_LENGTH
    );
};

Common.prototype.getUserId = function(
    user,
    externalUserIdentityType,
    hashUserId
) {
    if (!user) {
        return;
    }

    var externalUserIdentityTypes = {
        none: 'None',
        customerId: 'CustomerId',
        other: 'Other',
        other2: 'Other2',
        other3: 'Other3',
        other4: 'Other4',
        other5: 'Other5',
        other6: 'Other6',
        other7: 'Other7',
        other8: 'Other8',
        other9: 'Other9',
        other10: 'Other10',
        mpid: 'mpid',
    };

    var userId,
        userIdentities = user.getUserIdentities().userIdentities;
    if (externalUserIdentityType !== externalUserIdentityTypes.none) {
        switch (externalUserIdentityType) {
            case 'CustomerId':
                userId = userIdentities.customerid;
                break;
            case externalUserIdentityTypes.other:
                userId = userIdentities.other;
                break;
            case externalUserIdentityTypes.other2:
                userId = userIdentities.other2;
                break;
            case externalUserIdentityTypes.other3:
                userId = userIdentities.other3;
                break;
            case externalUserIdentityTypes.other4:
                userId = userIdentities.other4;
                break;
            case externalUserIdentityTypes.other5:
                userId = userIdentities.other5;
                break;
            case externalUserIdentityTypes.other6:
                userId = userIdentities.other6;
                break;
            case externalUserIdentityTypes.other7:
                userId = userIdentities.other7;
                break;
            case externalUserIdentityTypes.other8:
                userId = userIdentities.other8;
                break;
            case externalUserIdentityTypes.other9:
                userId = userIdentities.other9;
                break;
            case externalUserIdentityTypes.other10:
                userId = userIdentities.other10;
                break;
            case externalUserIdentityTypes.mpid:
                userId = user.getMPID();
                break;
            default:
                console.warn(
                    'External identity type not found for setting identity on ' +
                        'GA4' +
                        '. User not set. Please double check your implementation.'
                );
        }
        if (userId) {
            if (hashUserId == 'True') {
                userId = window.mParticle.generateHash(userId);
            }
        } else {
            console.warn(
                'External identity type of ' +
                    externalUserIdentityType +
                    ' not set on the user'
            );
        }
        return userId;
    }
};

Common.prototype.cloneObject = function(obj) {
    return JSON.parse(JSON.stringify(obj));
};

Common.prototype.isEmpty = isEmpty;

module.exports = Common;
