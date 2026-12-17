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
var GA_DISABLE_MEASUREMENT_IDS_KEY = '__mpGa4DisableMeasurementIds';
var PAGE_CONSENT_DENIALS_KEY = '__mpGa4DeniedConsentOwners';
var PAGE_LAST_CONSENT_STATE_KEY = '__mpGa4LastConsentState';

function hasOwn(obj, key) {
    return Boolean(obj) && Object.prototype.hasOwnProperty.call(obj, key);
}

function getPageLastConsentState() {
    if (typeof window === 'undefined') {
        return null;
    }

    window.GoogleAnalytics4Kit = window.GoogleAnalytics4Kit || {};
    var kit = window.GoogleAnalytics4Kit;
    if (
        !kit[PAGE_LAST_CONSENT_STATE_KEY] ||
        typeof kit[PAGE_LAST_CONSENT_STATE_KEY] !== 'object'
    ) {
        kit[PAGE_LAST_CONSENT_STATE_KEY] = Object.create(null);
    }

    return kit[PAGE_LAST_CONSENT_STATE_KEY];
}

function recordPageConsentState(payload, onlyIfUnset) {
    var pageState = getPageLastConsentState();
    if (!pageState || !payload) {
        return;
    }

    var keys = Object.keys(payload);
    for (var i = 0; i < keys.length; i++) {
        if (!onlyIfUnset || !hasOwn(pageState, keys[i])) {
            pageState[keys[i]] = payload[keys[i]];
        }
    }
}

function doesPageConsentStateDiffer(payload) {
    var pageState = getPageLastConsentState();
    if (!pageState || !payload) {
        return false;
    }

    var keys = Object.keys(payload);
    for (var i = 0; i < keys.length; i++) {
        if (pageState[keys[i]] !== payload[keys[i]]) {
            return true;
        }
    }
    return false;
}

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

function getPageGaDisableMeasurementIds() {
    if (typeof window === 'undefined') {
        return null;
    }

    window.GoogleAnalytics4Kit = window.GoogleAnalytics4Kit || {};
    var kit = window.GoogleAnalytics4Kit;
    if (
        !kit[GA_DISABLE_MEASUREMENT_IDS_KEY] ||
        typeof kit[GA_DISABLE_MEASUREMENT_IDS_KEY] !== 'object'
    ) {
        kit[GA_DISABLE_MEASUREMENT_IDS_KEY] = Object.create(null);
    }

    return kit[GA_DISABLE_MEASUREMENT_IDS_KEY];
}

function setOwnerDeniedConsentProperties(
    owner,
    deniedPayload,
    instanceName,
    measurementId,
    generation,
    gaDisableActive,
    subscriptionId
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

    var disableActive = gaDisableActive !== false;
    var normalizedSubId =
        typeof subscriptionId !== 'undefined' ? subscriptionId : null;
    if (index !== -1) {
        entries[index].instanceName = instanceName;
        entries[index].measurementId = measurementId;
        entries[index].generation = generation;
        entries[index].properties = properties;
        entries[index].gaDisableActive = disableActive;
        entries[index].subscriptionId = normalizedSubId;
    } else {
        entries.push({
            owner: owner,
            instanceName: instanceName,
            measurementId: measurementId,
            generation: generation,
            properties: properties,
            gaDisableActive: disableActive,
            subscriptionId: normalizedSubId,
        });
    }
    return true;
}

function matchesObsoleteDeniedConsentOwner(
    entry,
    instanceName,
    currentGeneration,
    currentMeasurementId,
    subscriptionId
) {
    var normalizedSubId =
        typeof subscriptionId !== 'undefined' ? subscriptionId : null;
    var matchSubId = entry.measurementId !== currentMeasurementId;
    return (
        entry.instanceName === instanceName &&
        entry.generation !== currentGeneration &&
        (!matchSubId ||
            (typeof entry.subscriptionId !== 'undefined'
                ? entry.subscriptionId
                : null) === normalizedSubId)
    );
}

function retireObsoleteDeniedConsentOwners(
    instanceName,
    currentGeneration,
    currentMeasurementId,
    subscriptionId
) {
    if (typeof currentGeneration !== 'number') {
        return false;
    }

    var entries = getPageDeniedConsentOwners();
    if (!entries) {
        return false;
    }

    var removed = false;
    for (var i = entries.length - 1; i >= 0; i--) {
        if (
            matchesObsoleteDeniedConsentOwner(
                entries[i],
                instanceName,
                currentGeneration,
                currentMeasurementId,
                subscriptionId
            )
        ) {
            entries.splice(i, 1);
            removed = true;
        }
    }

    return removed;
}

function isEntryGaDisableActive(entry) {
    if (!entry || entry.gaDisableActive !== true || !entry.measurementId) {
        return false;
    }
    if (typeof window === 'undefined') {
        return true;
    }
    try {
        return Boolean(window['ga-disable-' + entry.measurementId]);
    } catch (e) {
        return false;
    }
}

function applyOtherOwnersDeniedConsent(owner, payload, measurementId) {
    var entries = getPageDeniedConsentOwners();
    if (!entries || !payload) {
        return payload;
    }

    var targetMeasurementId = measurementId || null;
    var keys = Object.keys(payload);
    for (var i = 0; i < entries.length; i++) {
        if (entries[i].owner === owner) {
            continue;
        }
        if (
            entries[i].measurementId !== targetMeasurementId &&
            isEntryGaDisableActive(entries[i])
        ) {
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
            generation,
            subscriptionId
        ) {
            var normalizedSubId =
                typeof subscriptionId !== 'undefined' ? subscriptionId : null;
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
                        subscriptionId: normalizedSubId,
                    });
                } else {
                    disablingOwners[index].instanceName = instanceName;
                    disablingOwners[index].generation = generation;
                    disablingOwners[index].subscriptionId = normalizedSubId;
                }
            } else if (index !== -1) {
                disablingOwners.splice(index, 1);
            }
        },
        hasDisablingOwners: function() {
            return disablingOwners.length > 0;
        },
        retireObsoleteOwners: function(
            instanceName,
            currentGeneration,
            matchSubscriptionId,
            subscriptionId
        ) {
            if (typeof currentGeneration !== 'number') {
                return false;
            }
            var normalizedSubId =
                typeof subscriptionId !== 'undefined' ? subscriptionId : null;
            var removed = false;
            for (var i = disablingOwners.length - 1; i >= 0; i--) {
                var entry = disablingOwners[i];
                if (
                    entry.instanceName === instanceName &&
                    entry.generation !== currentGeneration &&
                    (!matchSubscriptionId ||
                        (typeof entry.subscriptionId !== 'undefined'
                            ? entry.subscriptionId
                            : null) === normalizedSubId)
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
    this.ownerSubscriptionId = null;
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

Common.prototype.hasDeniedConsentOwnership = function() {
    var entries = getPageDeniedConsentOwners();
    if (!entries || entries.length === 0) {
        return false;
    }

    var ownerKey = this.getOwnerKey();
    var registeredKey = this.registeredDeniedConsentOwnerKey;
    for (var i = 0; i < entries.length; i++) {
        var entry = entries[i];
        if (
            (entry.owner === ownerKey ||
                (registeredKey !== null && entry.owner === registeredKey)) &&
            entry.properties &&
            Object.keys(entry.properties).length > 0
        ) {
            return true;
        }
    }
    return false;
};

Common.prototype.maybeSendConsentUpdateToGoogle = function(consentState) {
    // If consent payload is empty and no preserved denial is active,
    // we never sent an initial default consent state
    // so we shouldn't send an update.
    var hasPreservedDenial = this.hasDeniedConsentOwnership();
    if (
        (this.consentPayloadAsString || hasPreservedDenial) &&
        this.consentMappings &&
        !this.isEmpty(consentState)
    ) {
        var updatedConsentPayload = this.consentHandler.generateConsentStatePayloadFromMappings(
            consentState,
            this.consentMappings
        );
        if (
            !this.consentPayloadAsString &&
            this.isEmpty(updatedConsentPayload)
        ) {
            return false;
        }
        var effectivePayload = this.cloneObject(updatedConsentPayload);
        applyOtherOwnersDeniedConsent(
            this.getOwnerKey(),
            effectivePayload,
            this.forwarderSettings && this.forwarderSettings.measurementId
        );

        var eventConsentAsString = JSON.stringify(effectivePayload);

        if (
            eventConsentAsString !== this.consentPayloadAsString ||
            doesPageConsentStateDiffer(effectivePayload)
        ) {
            gtag('consent', 'update', effectivePayload);
            recordPageConsentState(effectivePayload);
            this.consentPayloadAsString = eventConsentAsString;
            this.recordSentConsentProperties(effectivePayload);
            if (!this.isEmpty(updatedConsentPayload)) {
                this.clearCoveredDeniedConsentProperties(updatedConsentPayload);
            }
            return true;
        }
        if (!this.isEmpty(updatedConsentPayload)) {
            this.clearCoveredDeniedConsentProperties(updatedConsentPayload);
        }
    }
    return false;
};

Common.prototype.buildUncoveredDeniedConsentPayload = function(
    pendingDeniedProps,
    coveredPayload
) {
    var uncoveredDeniedPayload = {};
    if (!pendingDeniedProps) {
        return uncoveredDeniedPayload;
    }

    var pendingKeys = Object.keys(pendingDeniedProps);
    for (var i = 0; i < pendingKeys.length; i++) {
        var key = pendingKeys[i];
        if (
            pendingDeniedProps[key] &&
            (!coveredPayload || coveredPayload[key] !== 'granted')
        ) {
            uncoveredDeniedPayload[key] = 'denied';
        }
    }

    return uncoveredDeniedPayload;
};

Common.prototype.clearCoveredDeniedConsentProperties = function(
    coveredPayload
) {
    if (!coveredPayload || this.isEmpty(coveredPayload)) {
        return false;
    }

    var entries = getPageDeniedConsentOwners();
    if (!entries || entries.length === 0) {
        return false;
    }

    var ownerKey = this.getOwnerKey();
    var registeredKey = this.registeredDeniedConsentOwnerKey;
    var coveredKeys = Object.keys(coveredPayload);
    var changed = false;

    for (var i = entries.length - 1; i >= 0; i--) {
        var entry = entries[i];
        if (
            entry.owner !== ownerKey &&
            (registeredKey === null || entry.owner !== registeredKey)
        ) {
            continue;
        }
        var props = entry.properties || {};
        for (var j = 0; j < coveredKeys.length; j++) {
            if (
                coveredPayload[coveredKeys[j]] === 'granted' &&
                hasOwn(props, coveredKeys[j])
            ) {
                delete props[coveredKeys[j]];
                changed = true;
            }
        }
        if (Object.keys(props).length === 0) {
            entries.splice(i, 1);
            if (
                this.registeredDeniedConsentOwnerKey !== null &&
                entry.owner === this.registeredDeniedConsentOwnerKey
            ) {
                this.registeredDeniedConsentOwnerKey = null;
            }
        }
    }

    return changed;
};

Common.prototype.preserveUncoveredDeniedConsent = function(
    pendingDeniedProps,
    updatedConsentPayload
) {
    var uncoveredDeniedPayload = this.buildUncoveredDeniedConsentPayload(
        pendingDeniedProps,
        updatedConsentPayload
    );
    if (this.isEmpty(uncoveredDeniedPayload)) {
        return {};
    }

    var ownerKey = this.getOwnerKey();
    this.registeredDeniedConsentOwnerKey = ownerKey;
    setOwnerDeniedConsentProperties(
        ownerKey,
        uncoveredDeniedPayload,
        this.getOwnerInstanceName(),
        (this.forwarderSettings && this.forwarderSettings.measurementId) ||
            null,
        this.ownerInitGeneration,
        false,
        this.ownerSubscriptionId
    );
    return uncoveredDeniedPayload;
};

Common.prototype.sendRestoredConsentUpdate = function(
    consentState,
    pendingDeniedProps
) {
    var hasMappings = this.consentMappings && this.consentMappings.length > 0;
    var hasDefaults = !this.isEmpty(this.consentPayloadDefaults);
    var updatedConsentPayload = {};

    if (hasMappings || hasDefaults) {
        updatedConsentPayload = this.consentHandler.generateConsentStatePayloadFromMappings(
            consentState,
            this.consentMappings
        );
    }

    var uncoveredDeniedPayload = this.preserveUncoveredDeniedConsent(
        pendingDeniedProps,
        updatedConsentPayload
    );

    if (hasMappings || hasDefaults) {
        applyOtherOwnersDeniedConsent(
            this.getOwnerKey(),
            updatedConsentPayload,
            this.forwarderSettings && this.forwarderSettings.measurementId
        );
    }

    if (typeof window === 'undefined' || typeof window.gtag !== 'function') {
        return;
    }

    var payloadToSend = this.cloneObject(updatedConsentPayload);
    var uncoveredKeys = Object.keys(uncoveredDeniedPayload);
    for (var i = 0; i < uncoveredKeys.length; i++) {
        var key = uncoveredKeys[i];
        var singleKeyPayload = {};
        singleKeyPayload[key] = 'denied';
        if (doesPageConsentStateDiffer(singleKeyPayload)) {
            payloadToSend[key] = 'denied';
        }
    }

    if (!this.isEmpty(payloadToSend)) {
        window.gtag('consent', 'update', payloadToSend);
        recordPageConsentState(payloadToSend);
        this.recordSentConsentProperties(payloadToSend);
    }

    if (!this.isEmpty(updatedConsentPayload)) {
        this.consentPayloadAsString = JSON.stringify(updatedConsentPayload);
    }
};

Common.prototype.sendDefaultConsentPayloadToGoogle = function(consentPayload) {
    this.consentPayloadAsString = JSON.stringify(consentPayload);
    this.recordSentConsentProperties(consentPayload);

    gtag('consent', 'default', consentPayload);
    recordPageConsentState(consentPayload, true);
};

Common.prototype.getPendingDeniedConsentProperties = function() {
    var entries = getPageDeniedConsentOwners();
    var pendingProps = {};
    if (!entries || entries.length === 0) {
        return pendingProps;
    }

    var ownerKey = this.getOwnerKey();
    var registeredKey = this.registeredDeniedConsentOwnerKey;
    var currentGeneration = this.ownerInitGeneration;
    var hasGeneration = typeof currentGeneration === 'number';
    var instanceName = this.getOwnerInstanceName();
    var currentMeasurementId =
        this.forwarderSettings && this.forwarderSettings.measurementId;

    for (var i = 0; i < entries.length; i++) {
        var entry = entries[i];
        if (
            entry.owner === ownerKey ||
            (registeredKey !== null && entry.owner === registeredKey) ||
            (hasGeneration &&
                matchesObsoleteDeniedConsentOwner(
                    entry,
                    instanceName,
                    currentGeneration,
                    currentMeasurementId,
                    this.ownerSubscriptionId
                ))
        ) {
            var props = entry.properties || {};
            var propKeys = Object.keys(props);
            for (var j = 0; j < propKeys.length; j++) {
                if (props[propKeys[j]]) {
                    pendingProps[propKeys[j]] = true;
                }
            }
        }
    }

    return pendingProps;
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

Common.prototype.retireObsoleteOwners = function(currentOnly) {
    var currentGeneration = this.ownerInitGeneration;
    if (typeof currentGeneration !== 'number') {
        return false;
    }

    var instanceName = this.getOwnerInstanceName();
    var measurementIdMap = {};
    var currentMeasurementId =
        this.forwarderSettings && this.forwarderSettings.measurementId;
    if (currentMeasurementId) {
        measurementIdMap[currentMeasurementId] = true;
    }

    var trackedIds = getPageGaDisableMeasurementIds();
    if (!currentOnly) {
        if (this.registeredGaDisableMeasurementId) {
            measurementIdMap[this.registeredGaDisableMeasurementId] = true;
        }
        if (trackedIds) {
            var trackedKeys = Object.keys(trackedIds);
            for (var t = 0; t < trackedKeys.length; t++) {
                measurementIdMap[trackedKeys[t]] = true;
            }
        }
    }

    var measurementIds = Object.keys(measurementIdMap);
    for (var i = 0; i < measurementIds.length; i++) {
        var mid = measurementIds[i];
        var coordinator = getGaDisableCoordinator(mid, false);
        if (
            coordinator &&
            typeof coordinator.retireObsoleteOwners === 'function'
        ) {
            coordinator.retireObsoleteOwners(
                instanceName,
                currentGeneration,
                mid !== currentMeasurementId,
                this.ownerSubscriptionId
            );
            if (
                hasOwn(trackedIds, mid) &&
                typeof coordinator.hasDisablingOwners === 'function' &&
                !coordinator.hasDisablingOwners()
            ) {
                delete trackedIds[mid];
            }
        } else if (hasOwn(trackedIds, mid)) {
            delete trackedIds[mid];
        }
    }

    return retireObsoleteDeniedConsentOwners(
        instanceName,
        currentGeneration,
        currentMeasurementId,
        this.ownerSubscriptionId
    );
};

Common.prototype.disableGaCollection = function(throwOnFailure) {
    var measurementId =
        this.forwarderSettings && this.forwarderSettings.measurementId;
    var ownerKey = this.getOwnerKey();
    this.registeredGaDisableOwnerKey = ownerKey;
    this.registeredGaDisableMeasurementId = measurementId || null;
    if (!measurementId) {
        return false;
    }

    var trackedIds = getPageGaDisableMeasurementIds();
    var coordinator = getGaDisableCoordinator(measurementId, true);
    if (coordinator) {
        coordinator.setOwnerDisabled(
            ownerKey,
            true,
            this.getOwnerInstanceName(),
            this.ownerInitGeneration,
            this.ownerSubscriptionId
        );
        if (trackedIds) {
            trackedIds[measurementId] = true;
        }
        return true;
    }

    if (typeof window !== 'undefined') {
        var windowKey = 'ga-disable-' + measurementId;
        if (!window[windowKey]) {
            try {
                window[windowKey] = true;
            } catch (e) {
                if (throwOnFailure) {
                    throw e;
                }
                return false;
            }
            if (!window[windowKey]) {
                if (throwOnFailure) {
                    throw new Error('Unable to set ' + windowKey);
                }
                return false;
            }
        }
        return true;
    }

    return false;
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

    var trackedIds = getPageGaDisableMeasurementIds();
    for (var i = 0; i < targets.length; i++) {
        var keyToClear = targets[i].ownerKey;
        var measurementId = targets[i].measurementId;
        var coordinator = getGaDisableCoordinator(measurementId, false);
        if (coordinator) {
            coordinator.setOwnerDisabled(keyToClear, false);
            if (
                hasOwn(trackedIds, measurementId) &&
                typeof coordinator.hasDisablingOwners === 'function' &&
                !coordinator.hasDisablingOwners()
            ) {
                delete trackedIds[measurementId];
            }
        }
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
    var gaDisableActive = false;
    try {
        gaDisableActive = this.disableGaCollection(true);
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
        this.ownerInitGeneration,
        gaDisableActive,
        this.ownerSubscriptionId
    );

    var gtagError = null;
    if (!this.isEmpty(deniedPayload)) {
        if (
            typeof window !== 'undefined' &&
            typeof window.gtag === 'function'
        ) {
            var deniedPayloadAsString = JSON.stringify(deniedPayload);

            if (
                !this.isConsentRevoked ||
                deniedPayloadAsString !== this.consentPayloadAsString ||
                doesPageConsentStateDiffer(deniedPayload)
            ) {
                window.gtag('consent', 'update', deniedPayload);
                recordPageConsentState(deniedPayload);
                this.consentPayloadAsString = deniedPayloadAsString;
                this.recordSentConsentProperties(deniedPayload);
            }
        } else if (typeof window !== 'undefined') {
            this.isConsentRevoked = false;
            this.consentPayloadAsString = '';
            gtagError = new Error(
                'window.gtag is not available to revoke consent'
            );
        }
    }

    if (disableError) {
        throw disableError;
    }

    if (gtagError) {
        throw gtagError;
    }

    this.isConsentRevoked = true;
};

Common.prototype.restoreConsent = function(user) {
    var wasRevoked = this.isConsentRevoked;
    var pendingDeniedProps = this.getPendingDeniedConsentProperties();
    this.clearGaDisableOwnership();

    var hasMappings = this.consentMappings && this.consentMappings.length > 0;
    var hasDefaults = !this.isEmpty(this.consentPayloadDefaults);

    if (typeof window === 'undefined') {
        this.isConsentRevoked = false;
        this.clearDeniedConsentOwnership();
        this.retireObsoleteOwners();
        this.preserveUncoveredDeniedConsent(pendingDeniedProps, {});
        return;
    }

    if (typeof window.gtag !== 'function') {
        if (hasMappings || hasDefaults) {
            throw new Error('window.gtag is not available to restore consent');
        }
        this.isConsentRevoked = false;
        this.clearDeniedConsentOwnership();
        this.retireObsoleteOwners();
        this.preserveUncoveredDeniedConsent(pendingDeniedProps, {});
        return;
    }

    this.isConsentRevoked = false;
    var hadDeniedConsent = this.clearDeniedConsentOwnership();
    if (this.retireObsoleteOwners()) {
        hadDeniedConsent = true;
    }

    var consentState =
        arguments.length > 0
            ? this.consentHandler.getUserConsentState(user)
            : this.consentHandler.getUserConsentState();

    var updatedConsentPayload = {};
    if (hasMappings || hasDefaults) {
        updatedConsentPayload = this.consentHandler.generateConsentStatePayloadFromMappings(
            consentState,
            this.consentMappings
        );
    }

    var uncoveredDeniedPayload = this.preserveUncoveredDeniedConsent(
        pendingDeniedProps,
        updatedConsentPayload
    );

    if (hasMappings || hasDefaults) {
        applyOtherOwnersDeniedConsent(
            this.getOwnerKey(),
            updatedConsentPayload,
            this.forwarderSettings && this.forwarderSettings.measurementId
        );
    }

    var payloadToSend = {};
    var shouldSendUpdated = false;
    if (!this.isEmpty(updatedConsentPayload)) {
        var updatedAsString = JSON.stringify(updatedConsentPayload);

        if (
            wasRevoked ||
            hadDeniedConsent ||
            updatedAsString !== this.consentPayloadAsString ||
            doesPageConsentStateDiffer(updatedConsentPayload)
        ) {
            shouldSendUpdated = true;
            payloadToSend = this.cloneObject(updatedConsentPayload);
        }
    }

    var uncoveredKeys = Object.keys(uncoveredDeniedPayload);
    for (var i = 0; i < uncoveredKeys.length; i++) {
        var key = uncoveredKeys[i];
        var singleKeyPayload = {};
        singleKeyPayload[key] = 'denied';
        if (doesPageConsentStateDiffer(singleKeyPayload)) {
            payloadToSend[key] = 'denied';
        }
    }

    if (!this.isEmpty(payloadToSend)) {
        window.gtag('consent', 'update', payloadToSend);
        recordPageConsentState(payloadToSend);
        this.recordSentConsentProperties(payloadToSend);
    }

    if (shouldSendUpdated) {
        this.consentPayloadAsString = JSON.stringify(updatedConsentPayload);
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
