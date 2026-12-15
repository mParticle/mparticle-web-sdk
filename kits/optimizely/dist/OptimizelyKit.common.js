'use strict';

Object.defineProperty(exports, '__esModule', { value: true });

function getDefaultExportFromCjs (x) {
	return x && x.__esModule && Object.prototype.hasOwnProperty.call(x, 'default') ? x['default'] : x;
}

function Common() {}

var common = Common;

var Common$1 = /*@__PURE__*/getDefaultExportFromCjs(common);

var optimizelyXDefinedEvents = {
    pages: {},
    events: {},
};

var helpers$3 = {
    arrayToObject: function(array, keyField) {
        var newObj = array.reduce(function(obj, item) {
            obj[item[keyField]] = item;
            return obj;
        }, {});
        return newObj;
    },
    hasOwn: function(obj, key) {
        return Boolean(obj && Object.prototype.hasOwnProperty.call(obj, key));
    },
    isOptedOut: function(common) {
        if (common && common.isOptedOut === true) {
            return true;
        }
        if (common && common.isOptedOut === false) {
            return false;
        }
        if (typeof window !== 'undefined' && window.mParticle) {
            if (
                window.mParticle._Store &&
                window.mParticle._Store.isEnabled === false
            ) {
                return true;
            }
            if (typeof window.mParticle.getInstance === 'function') {
                var instances = window.mParticle._instances;
                if (
                    !instances ||
                    typeof instances !== 'object' ||
                    Object.keys(instances).length <= 1
                ) {
                    try {
                        var instance = window.mParticle.getInstance();
                        if (
                            instance &&
                            instance._Store &&
                            instance._Store.isEnabled === false
                        ) {
                            return true;
                        }
                    } catch (e) {}
                }
            }
        }
        return false;
    },
    isForwardingDisabled: function(common) {
        return Boolean(
            (common && common.isConsentDisabled) || helpers$3.isOptedOut(common)
        );
    },
    cloneAttributes: function(attributes) {
        var copy = {};
        if (
            !attributes ||
            typeof attributes !== 'object' ||
            Array.isArray(attributes)
        ) {
            return copy;
        }
        for (var key in attributes) {
            if (Object.prototype.hasOwnProperty.call(attributes, key)) {
                copy[key] = attributes[key];
            }
        }
        return copy;
    },
    getUserAttributes: function(event) {
        return helpers$3.cloneAttributes(event && event.UserAttributes);
    },
    loadScript: function(src, callback, integrity, onError) {
        var script = document.createElement('script');
        script.type = 'text/javascript';
        script.onload = callback;
        if (onError) {
            script.onerror = onError;
        }
        if (integrity) {
            // The browser runs the script only if its bytes match this hash.
            script.integrity = integrity;
            script.crossOrigin = 'anonymous';
        }
        script.src = src;
        document.head.appendChild(script);
        return script;
    },
    getUserId: function(userIdField, event) {
        if (!event) {
            return null;
        }
        if (userIdField === 'mpid') {
            return event.MPID || event.DeviceId;
        }

        var types = window.mParticle && window.mParticle.IdentityType;
        var identityTypeMap = types
            ? {
                  customerId: types.CustomerId,
                  email: types.Email,
                  other: types.Other,
                  other2: types.Other2,
                  other3: types.Other3,
                  other4: types.Other4,
              }
            : null;
        var identityType =
            identityTypeMap && helpers$3.hasOwn(identityTypeMap, userIdField)
                ? identityTypeMap[userIdField]
                : null;
        var identities = event.UserIdentities || [];
        if (typeof identityType === 'number') {
            for (var i = 0; i < identities.length; i++) {
                if (
                    identities[i] &&
                    identities[i].Type === identityType &&
                    identities[i].Identity
                ) {
                    return identities[i].Identity;
                }
            }
        }

        return event.DeviceId;
    },
};

var helpers_1 = helpers$3;

var optimizelyWebXEvents$2 = optimizelyXDefinedEvents;
var helpers$2 = helpers_1;

function CommerceHandler(common) {
    this.common = common || {};
}

function trackExpandedFullStackCommerce(
    fullStackClient,
    fullStackEvents,
    event,
    expandedEcommerceEvents,
    fullStackUserId,
    fullStackUserAttributes
) {
    if (!fullStackClient || !fullStackUserId) {
        return;
    }

    var customEventName =
        event.CustomFlags && event.CustomFlags['OptimizelyFullStack.EventName'];

    expandedEcommerceEvents.forEach(function(expandedEvent) {
        if (
            helpers$2.hasOwn(fullStackEvents, expandedEvent.EventName) ||
            (customEventName &&
                helpers$2.hasOwn(fullStackEvents, customEventName))
        ) {
            var eventKey = expandedEvent.EventName,
                userAttributes = helpers$2.cloneAttributes(
                    fullStackUserAttributes
                ),
                eventTags = expandedEvent.EventAttributes || {};

            if (
                event.EventCategory ===
                    mParticle.CommerceEventType.ProductPurchase ||
                event.EventCategory ===
                    mParticle.CommerceEventType.ProductRefund
            ) {
                if (expandedEvent.EventName.indexOf('Total') > -1) {
                    if (customEventName) {
                        eventKey = customEventName;
                    } else {
                        eventKey = expandedEvent.EventName;
                    }

                    // Overall purchase event
                    if (
                        expandedEvent.EventAttributes &&
                        expandedEvent.EventAttributes['Total Amount']
                    ) {
                        eventTags.revenue =
                            expandedEvent.EventAttributes['Total Amount'] * 100;
                    }
                    // other individual product events should not have revenue tags
                    // which are added via the expandCommerceEvent method above
                } else {
                    if (customEventName) {
                        eventKey = customEventName;
                    }
                    if (eventTags.revenue) {
                        delete eventTags.revenue;
                    }
                }
            } else {
                eventKey = expandedEvent.EventName;
                if (customEventName) {
                    eventKey = customEventName;
                }
            }
            fullStackClient.track(
                eventKey,
                fullStackUserId,
                userAttributes,
                eventTags
            );
        }
    });
}

CommerceHandler.prototype.logCommerceEvent = function(event) {
    var self = this;
    var fullStackDisabled = helpers$2.isForwardingDisabled(self.common);
    var fullStackClient =
        self.common.useFullStack && !fullStackDisabled
            ? self.common.fullStackClient
            : null;
    var isBufferingFullStack = Boolean(
        self.common.useFullStack &&
            !fullStackDisabled &&
            !fullStackClient &&
            self.common.fullStackInitializing &&
            self.common.pendingFullStackEvents
    );
    // Expansion can repopulate identities and attributes from mutable user state;
    // capture both from the original filtered event before expanding.
    var fullStackUserId =
        fullStackClient || isBufferingFullStack
            ? helpers$2.getUserId(self.common.userIdField, event)
            : null;
    var fullStackUserAttributes = fullStackUserId
        ? helpers$2.getUserAttributes(event)
        : null;

    var expandedEcommerceEvents = mParticle.eCommerce.expandCommerceEvent(
        event
    );
    if (!expandedEcommerceEvents) {
        return;
    }

    if (isBufferingFullStack) {
        if (
            fullStackUserId &&
            self.common.pendingFullStackEvents.length < 100
        ) {
            self.common.pendingFullStackEvents.push(function() {
                if (helpers$2.isForwardingDisabled(self.common)) {
                    return;
                }
                trackExpandedFullStackCommerce(
                    self.common.fullStackClient,
                    self.common.fullStackEvents || {},
                    event,
                    expandedEcommerceEvents,
                    fullStackUserId,
                    fullStackUserAttributes
                );
            });
        }
        return;
    }

    expandedEcommerceEvents.forEach(function(expandedEvent) {
        if (
            !self.common.useFullStack &&
            optimizelyWebXEvents$2.events[expandedEvent.EventName]
        ) {
            var optimizelyWebXEvent = {
                type: 'event',
                eventName: event.EventName,
                tags: {},
            };
            optimizelyWebXEvent.tags = expandedEvent.EventAttributes || {};
            if (
                event.EventCategory ===
                    mParticle.CommerceEventType.ProductPurchase ||
                event.EventCategory ===
                    mParticle.CommerceEventType.ProductRefund
            ) {
                if (expandedEvent.EventName.indexOf('Total') > -1) {
                    if (
                        event.CustomFlags &&
                        event.CustomFlags['Optimizely.EventName']
                    ) {
                        optimizelyWebXEvent.eventName =
                            event.CustomFlags['Optimizely.EventName'];
                    } else {
                        optimizelyWebXEvent.eventName = expandedEvent.EventName;
                    }
                    // Overall purchase event
                    if (
                        expandedEvent.EventAttributes &&
                        expandedEvent.EventAttributes['Total Amount']
                    ) {
                        optimizelyWebXEvent.tags.revenue =
                            expandedEvent.EventAttributes['Total Amount'] * 100;
                    }
                    // other individual product events should not have revenue tags
                    // which are added via the expandCommerceEvent method above
                } else {
                    optimizelyWebXEvent.eventName = expandedEvent.EventName;
                    if (optimizelyWebXEvent.tags.revenue) {
                        delete optimizelyWebXEvent.tags.revenue;
                    }
                    if (optimizelyWebXEvent.tags.Revenue) {
                        delete optimizelyWebXEvent.tags.Revenue;
                    }
                }
            } else {
                optimizelyWebXEvent.eventName = expandedEvent.EventName;
                if (
                    event.CustomFlags &&
                    event.CustomFlags['Optimizely.EventName']
                ) {
                    optimizelyWebXEvent.eventName =
                        event.CustomFlags['Optimizely.EventName'];
                }
            }

            // Events that are added to the OptimizelyUI will be available on optimizelyWebXEvents.events
            // Ignore events not included in the Optimizely UI
            if (optimizelyWebXEvents$2.events[optimizelyWebXEvent.eventName]) {
                var eventCopy = {};
                for (var key in optimizelyWebXEvent) {
                    eventCopy[key] = optimizelyWebXEvent[key];
                }
                window['optimizely'].push(eventCopy);
            }
        }
    });

    if (fullStackClient && fullStackUserId) {
        trackExpandedFullStackCommerce(
            fullStackClient,
            self.common.fullStackEvents || {},
            event,
            expandedEcommerceEvents,
            fullStackUserId,
            fullStackUserAttributes
        );
    }
};

var commerceHandler = CommerceHandler;

var CommerceHandler$1 = /*@__PURE__*/getDefaultExportFromCjs(commerceHandler);

var optimizelyWebXEvents$1 = optimizelyXDefinedEvents;
var helpers$1 = helpers_1;

function EventHandler(common) {
    this.common = common || {};
}

EventHandler.prototype.logEvent = function(event) {
    if (
        !this.common.useFullStack &&
        optimizelyWebXEvents$1.events[event.EventName]
    ) {
        var optimizelyWebXEvent = {
            type: 'event',
            eventName: event.EventName,
        };

        if (event.EventAttributes) {
            optimizelyWebXEvent.tags = event.EventAttributes;
        }

        if (event.CustomFlags && event.CustomFlags['Optimizely.Value']) {
            optimizelyWebXEvent.tags.value =
                event.CustomFlags['Optimizely.Value'];
        }
        window['optimizely'].push(optimizelyWebXEvent);
    }

    // if optimizely full stack is being used
    if (this.common.useFullStack) {
        var self = this;
        if (helpers$1.isForwardingDisabled(self.common)) {
            return;
        }
        if (!self.common.fullStackClient) {
            if (
                self.common.fullStackInitializing &&
                self.common.pendingFullStackEvents &&
                self.common.pendingFullStackEvents.length < 100 &&
                helpers$1.getUserId(self.common.userIdField, event)
            ) {
                self.common.pendingFullStackEvents.push(function() {
                    self.logEvent(event);
                });
            }
            return;
        }

        var fullStackEvents = this.common.fullStackEvents || {};
        if (helpers$1.hasOwn(fullStackEvents, event.EventName)) {
            var userId = helpers$1.getUserId(this.common.userIdField, event);
            if (!userId) {
                return;
            }

            var eventKey = event.EventName,
                userAttributes = helpers$1.getUserAttributes(event),
                eventTags = {};

            if (event.EventAttributes) {
                eventTags = event.EventAttributes;
            }

            if (
                event.CustomFlags &&
                event.CustomFlags['OptimizelyFullStack.Value']
            ) {
                eventTags.value =
                    event.CustomFlags['OptimizelyFullStack.Value'];
            }

            this.common.fullStackClient.track(
                eventKey,
                userId,
                userAttributes,
                eventTags
            );
        }
    }
};

EventHandler.prototype.logPageView = function(event) {
    var self = this;

    if (
        !self.common.useFullStack &&
        optimizelyWebXEvents$1.pages[event.EventName]
    ) {
        var optimizelyWebXEvent = {
            type: 'page',
            pageName: event.EventName,
        };

        if (event.EventAttributes) {
            optimizelyWebXEvent.tags = event.EventAttributes;
        }
        window['optimizely'].push(optimizelyWebXEvent);
    }
};

var eventHandler = EventHandler;

var EventHandler$1 = /*@__PURE__*/getDefaultExportFromCjs(eventHandler);

/*
The 'mParticleUser' is an object with methods get user Identities and set/get user attributes
Partners can determine what userIds are available to use in their SDK
Call mParticleUser.getUserIdentities() to return an object of userIdentities --> { userIdentities: {customerid: '1234', email: 'email@gmail.com'} }
For more identity types, see http://docs.mparticle.com/developers/sdk/javascript/identity#allowed-identity-types
Call mParticleUser.getMPID() to get mParticle ID
For any additional methods, see http://docs.mparticle.com/developers/sdk/javascript/apidocs/classes/mParticle.Identity.getCurrentUser().html
*/

/*
identityApiRequest has the schema:
{
  userIdentities: {
    customerid: '123',
    email: 'abc'
  }
}
For more userIdentity types, see http://docs.mparticle.com/developers/sdk/javascript/identity#allowed-identity-types
*/

function IdentityHandler(common) {
    this.common = common || {};
}
IdentityHandler.prototype.onIdentifyComplete = function(
    mParticleUser,
    identityApiRequest
) {};
IdentityHandler.prototype.onLoginComplete = function(
    mParticleUser,
    identityApiRequest
) {};
IdentityHandler.prototype.onLogoutComplete = function(
    mParticleUser,
    identityApiRequest
) {};
IdentityHandler.prototype.onModifyComplete = function(
    mParticleUser,
    identityApiRequest
) {};
IdentityHandler.prototype.onUserIdentified = function(
    mParticleUser,
    identityApiRequest
) {};

/*  In previous versions of the mParticle web SDK, setting user identities on
    kits is only reachable via the onSetUserIdentity method below. We recommend
    filling out `onSetUserIdentity` for maximum compatibility
*/
IdentityHandler.prototype.onSetUserIdentity = function(
    forwarderSettings,
    id,
    type
) {};

var identityHandler = IdentityHandler;

var IdentityHandler$1 = /*@__PURE__*/getDefaultExportFromCjs(identityHandler);

var optimizelyWebXEvents = optimizelyXDefinedEvents;
var helpers = helpers_1;

var optimizelyFsSdkUrl =
        'https://unpkg.com/@optimizely/optimizely-sdk@3.5.0/dist/optimizely.browser.umd.min.js',
    // The Subresource Integrity hash of the file above. Update both together.
    optimizelyFsSdkIntegrity =
        'sha256-7xlyPsgKmldoP2Wgc+c48o92PeZn4vvrbO4JVh/ikAQ=',
    dataFilePrefix = 'https://cdn.optimizely.com/datafiles/',
    dataFileJsonEnding = '.json',
    dataFileTagEnding = '.json/tag.js',
    datafileTimeoutMs = 5000;

var tagDatafileQueue = [];
var isLoadingTagDatafile = false;
var tagDatafileTracker = {
    generation: 0,
    pendingScripts: 0,
    installed: false,
    getter: null,
    originalDescriptor: null,
    hadValue: false,
    currentValue: undefined,
    hadPriorValue: false,
    priorValue: undefined,
    writeSeq: 0,
    consumedSeq: 0,
    lastWriteScript: null,
};
var kitClientMetaKey =
    typeof Symbol === 'function' && typeof Symbol.for === 'function'
        ? Symbol.for('mParticle.optimizelyKit.clientKeys')
        : '__mparticleOptimizelyKitKeys__';
var kitClientMetadata = typeof WeakMap === 'function' ? new WeakMap() : null;
var kitClientMetadataFallback = [];
var maxKitClientFallbackEntries = 16;

function recordKitClient(client, projectId, datafile) {
    if (
        !client ||
        (typeof client !== 'object' && typeof client !== 'function')
    ) {
        return;
    }
    var keys = [];
    function addKey(val) {
        if (val != null) {
            var str = String(val);
            if (keys.indexOf(str) === -1) {
                keys.push(str);
            }
        }
    }
    addKey(projectId);
    if (datafile) {
        addKey(datafile.projectId);
        addKey(datafile.sdkKey);
        addKey(datafile.sdk_key);
    }
    try {
        Object.defineProperty(client, kitClientMetaKey, {
            value: keys,
            enumerable: false,
            configurable: false,
            writable: false,
        });
        return;
    } catch (e) {}
    if (kitClientMetadata) {
        kitClientMetadata.set(client, keys);
        return;
    }
    for (var i = 0; i < kitClientMetadataFallback.length; i++) {
        if (kitClientMetadataFallback[i].client === client) {
            kitClientMetadataFallback[i].keys = keys;
            return;
        }
    }
    if (kitClientMetadataFallback.length >= maxKitClientFallbackEntries) {
        kitClientMetadataFallback.shift();
    }
    kitClientMetadataFallback.push({ client: client, keys: keys });
}

function getKitClientKeys(client) {
    if (
        !client ||
        (typeof client !== 'object' && typeof client !== 'function')
    ) {
        return null;
    }
    if (
        helpers.hasOwn(client, kitClientMetaKey) &&
        Array.isArray(client[kitClientMetaKey])
    ) {
        return client[kitClientMetaKey];
    }
    if (kitClientMetadata) {
        return kitClientMetadata.has(client)
            ? kitClientMetadata.get(client)
            : null;
    }
    for (var i = 0; i < kitClientMetadataFallback.length; i++) {
        if (kitClientMetadataFallback[i].client === client) {
            return kitClientMetadataFallback[i].keys;
        }
    }
    return null;
}

function kitClientMatchesDatafile(keys, datafile) {
    if (!keys || !datafile) {
        return false;
    }
    for (var i = 0; i < keys.length; i++) {
        if (datafileMatchesProject(datafile, keys[i])) {
            return true;
        }
    }
    return false;
}

function isTagTrackerInstalled() {
    if (!tagDatafileTracker.installed || !tagDatafileTracker.getter) {
        return false;
    }
    try {
        var desc = Object.getOwnPropertyDescriptor(
            window,
            'optimizelyDatafile'
        );
        return Boolean(desc && desc.get === tagDatafileTracker.getter);
    } catch (e) {
        return false;
    }
}

function writeOrDeleteGlobalDatafile(shouldKeep, valueToSet, descriptor) {
    if (shouldKeep) {
        if (descriptor && (descriptor.get || descriptor.set)) {
            try {
                window.optimizelyDatafile = valueToSet;
            } catch (e) {}
            return;
        }
        try {
            Object.defineProperty(window, 'optimizelyDatafile', {
                configurable: descriptor ? descriptor.configurable : true,
                enumerable: descriptor ? descriptor.enumerable : true,
                writable:
                    descriptor && typeof descriptor.writable === 'boolean'
                        ? descriptor.writable
                        : true,
                value: valueToSet,
            });
            return;
        } catch (e) {}
        try {
            window.optimizelyDatafile = valueToSet;
        } catch (e) {}
        return;
    }
    var deleted = false;
    try {
        deleted = delete window.optimizelyDatafile;
    } catch (e) {
        deleted = false;
    }
    if (!deleted) {
        try {
            window.optimizelyDatafile = undefined;
        } catch (e) {}
    }
}

function acquireTagDatafileTracker() {
    if (!isTagTrackerInstalled()) {
        tagDatafileTracker.generation += 1;
        tagDatafileTracker.pendingScripts = 0;
        tagDatafileTracker.installed = false;
        tagDatafileTracker.getter = null;
        var hadValue = helpers.hasOwn(window, 'optimizelyDatafile');
        var currentValue = window.optimizelyDatafile;
        var originalDescriptor = null;
        try {
            originalDescriptor = Object.getOwnPropertyDescriptor(
                window,
                'optimizelyDatafile'
            );
        } catch (e) {
            originalDescriptor = null;
        }
        tagDatafileTracker.originalDescriptor = originalDescriptor;
        tagDatafileTracker.hadValue = hadValue;
        tagDatafileTracker.currentValue = currentValue;
        tagDatafileTracker.hadPriorValue = hadValue;
        tagDatafileTracker.priorValue = currentValue;
        tagDatafileTracker.lastWriteScript = null;

        if (
            !originalDescriptor ||
            (originalDescriptor.configurable &&
                !originalDescriptor.get &&
                !originalDescriptor.set)
        ) {
            var getter = function() {
                return tagDatafileTracker.currentValue;
            };
            try {
                Object.defineProperty(window, 'optimizelyDatafile', {
                    configurable: true,
                    enumerable: originalDescriptor
                        ? originalDescriptor.enumerable
                        : true,
                    get: getter,
                    set: function(nextValue) {
                        tagDatafileTracker.hadPriorValue =
                            tagDatafileTracker.hadValue;
                        tagDatafileTracker.priorValue =
                            tagDatafileTracker.currentValue;
                        tagDatafileTracker.hadValue = true;
                        tagDatafileTracker.currentValue = nextValue;
                        tagDatafileTracker.writeSeq += 1;
                        tagDatafileTracker.lastWriteScript =
                            typeof document !== 'undefined'
                                ? document.currentScript
                                : null;
                    },
                });
                tagDatafileTracker.installed = true;
                tagDatafileTracker.getter = getter;
            } catch (e) {
                tagDatafileTracker.installed = false;
                tagDatafileTracker.getter = null;
            }
        }
    }
    tagDatafileTracker.pendingScripts += 1;
}

function isHostRefreshOnly(candidate, priorHad, priorVal, projectId) {
    return Boolean(
        priorHad &&
            priorVal &&
            typeof priorVal === 'object' &&
            !datafileMatchesProject(candidate, projectId) &&
            priorVal.projectId != null &&
            candidate.projectId != null &&
            String(candidate.projectId) === String(priorVal.projectId)
    );
}

function isIncompatibleDatafile(candidate, projectId) {
    if (!candidate || typeof candidate !== 'object') {
        return true;
    }
    if (datafileMatchesProject(candidate, projectId)) {
        return false;
    }
    var expected = String(projectId);
    if (candidate.sdkKey != null || candidate.sdk_key != null) {
        return true;
    }
    if (/^\d+$/.test(expected) && candidate.projectId != null) {
        return String(candidate.projectId) !== expected;
    }
    return false;
}

function enqueueTagDatafileLoad(projectId, onSuccess, onError) {
    tagDatafileQueue.push({
        projectId: projectId,
        onSuccess: onSuccess,
        onError: onError,
    });
    if (!isLoadingTagDatafile) {
        drainTagDatafileQueue();
    }
}

function drainTagDatafileQueue() {
    if (isLoadingTagDatafile || tagDatafileQueue.length === 0) {
        return;
    }

    isLoadingTagDatafile = true;
    var request = tagDatafileQueue.shift();
    acquireTagDatafileTracker();
    var trackerGen = tagDatafileTracker.generation;
    var fallbackHadValue = tagDatafileTracker.hadValue;
    var fallbackValue = tagDatafileTracker.currentValue;
    var fallbackDescriptor = tagDatafileTracker.originalDescriptor;
    var timedOut = false;
    var finished = false;
    var scriptSettled = false;
    var scriptEl = null;

    var timerId = setTimeout(function() {
        handleTimeout();
    }, datafileTimeoutMs);

    function settleScript(consumeWrite) {
        if (scriptSettled) {
            return;
        }
        scriptSettled = true;
        var sameGeneration = tagDatafileTracker.generation === trackerGen;
        if (consumeWrite) {
            if (sameGeneration && isTagTrackerInstalled()) {
                var hadRestored = tagDatafileTracker.hadPriorValue;
                var restoredValue = tagDatafileTracker.priorValue;
                tagDatafileTracker.hadValue = hadRestored;
                tagDatafileTracker.currentValue = restoredValue;
                tagDatafileTracker.hadPriorValue = hadRestored;
                tagDatafileTracker.priorValue = restoredValue;
                tagDatafileTracker.consumedSeq = tagDatafileTracker.writeSeq;
                tagDatafileTracker.lastWriteScript = null;
                tagDatafileTracker.pendingScripts = Math.max(
                    0,
                    tagDatafileTracker.pendingScripts - 1
                );
                if (tagDatafileTracker.pendingScripts === 0) {
                    var desc = tagDatafileTracker.originalDescriptor;
                    tagDatafileTracker.installed = false;
                    tagDatafileTracker.getter = null;
                    writeOrDeleteGlobalDatafile(
                        hadRestored,
                        restoredValue,
                        desc
                    );
                }
            } else {
                var restoreHad = sameGeneration
                    ? tagDatafileTracker.hadValue
                    : fallbackHadValue;
                var restoreVal = sameGeneration
                    ? tagDatafileTracker.currentValue
                    : fallbackValue;
                if (sameGeneration) {
                    tagDatafileTracker.installed = false;
                    tagDatafileTracker.getter = null;
                    tagDatafileTracker.pendingScripts = Math.max(
                        0,
                        tagDatafileTracker.pendingScripts - 1
                    );
                }
                writeOrDeleteGlobalDatafile(
                    restoreHad,
                    restoreVal,
                    fallbackDescriptor
                );
            }
            return;
        }
        if (!sameGeneration) {
            return;
        }
        tagDatafileTracker.pendingScripts = Math.max(
            0,
            tagDatafileTracker.pendingScripts - 1
        );
        if (
            tagDatafileTracker.pendingScripts === 0 &&
            isTagTrackerInstalled()
        ) {
            var keepHad = tagDatafileTracker.hadValue;
            var keepVal = tagDatafileTracker.currentValue;
            var keepDesc = tagDatafileTracker.originalDescriptor;
            tagDatafileTracker.installed = false;
            tagDatafileTracker.getter = null;
            writeOrDeleteGlobalDatafile(keepHad, keepVal, keepDesc);
        }
    }

    function readLoadedResult() {
        var sameGeneration = tagDatafileTracker.generation === trackerGen;
        var trackerActive = sameGeneration && isTagTrackerInstalled();
        var liveValue = window.optimizelyDatafile;
        var sawWrite =
            trackerActive &&
            tagDatafileTracker.writeSeq > tagDatafileTracker.consumedSeq;
        var baselineValue = sameGeneration
            ? tagDatafileTracker.currentValue
            : fallbackValue;
        var bypassedSetter = !sawWrite && liveValue !== baselineValue;
        if (
            (!sawWrite && !bypassedSetter) ||
            !liveValue ||
            typeof liveValue !== 'object'
        ) {
            return { loaded: null, shouldRestore: false };
        }
        var writtenByThisScript = Boolean(
            sawWrite &&
                scriptEl &&
                tagDatafileTracker.lastWriteScript === scriptEl
        );
        var incompatible = isIncompatibleDatafile(liveValue, request.projectId);
        if (writtenByThisScript) {
            return {
                loaded: incompatible ? null : liveValue,
                shouldRestore: true,
            };
        }
        var priorHad = trackerActive
            ? tagDatafileTracker.hadPriorValue
            : sameGeneration
            ? tagDatafileTracker.hadValue
            : fallbackHadValue;
        var priorVal = trackerActive
            ? tagDatafileTracker.priorValue
            : sameGeneration
            ? tagDatafileTracker.currentValue
            : fallbackValue;
        if (
            incompatible ||
            isHostRefreshOnly(liveValue, priorHad, priorVal, request.projectId)
        ) {
            return { loaded: null, shouldRestore: false };
        }
        return { loaded: liveValue, shouldRestore: true };
    }

    function handleTimeout() {
        if (finished || timedOut) {
            return;
        }
        timedOut = true;
        clearTimeout(timerId);
        if (
            tagDatafileTracker.generation === trackerGen &&
            isTagTrackerInstalled()
        ) {
            fallbackHadValue = tagDatafileTracker.hadValue;
            fallbackValue = tagDatafileTracker.currentValue;
        } else {
            fallbackHadValue = helpers.hasOwn(window, 'optimizelyDatafile');
            fallbackValue = window.optimizelyDatafile;
        }
        isLoadingTagDatafile = false;
        try {
            request.onError();
        } catch (e) {
        } finally {
            drainTagDatafileQueue();
        }
    }

    function finish(datafile) {
        if (finished) {
            return;
        }
        finished = true;
        clearTimeout(timerId);
        isLoadingTagDatafile = false;
        try {
            if (datafile && typeof datafile === 'object') {
                request.onSuccess(datafile);
            } else {
                request.onError();
            }
        } catch (e) {
            request.onError();
        } finally {
            drainTagDatafileQueue();
        }
    }

    try {
        scriptEl = helpers.loadScript(
            dataFilePrefix +
                encodeURIComponent(request.projectId) +
                dataFileTagEnding,
            function() {
                var result = readLoadedResult();
                settleScript(result.shouldRestore);
                if (timedOut) {
                    if (result.loaded) {
                        try {
                            request.onSuccess(result.loaded);
                        } catch (e) {}
                    }
                    return;
                }
                finish(result.loaded);
            },
            null,
            function() {
                settleScript(false);
                if (timedOut) {
                    return;
                }
                finish(null);
            }
        );
    } catch (e) {
        settleScript(false);
        if (!timedOut) {
            finish(null);
        }
    }
}

function fetchDatafile(projectId, onSuccess, onError) {
    var url =
        dataFilePrefix + encodeURIComponent(projectId) + dataFileJsonEnding;
    var settled = false;
    var timerId = null;

    function completeSuccess(datafile) {
        if (settled) {
            return;
        }
        settled = true;
        clearTimeout(timerId);
        try {
            onSuccess(datafile);
        } catch (e) {
            onError();
        }
    }

    function fallbackToTag() {
        if (settled) {
            return;
        }
        settled = true;
        clearTimeout(timerId);
        enqueueTagDatafileLoad(projectId, onSuccess, onError);
    }

    timerId = setTimeout(fallbackToTag, datafileTimeoutMs);

    if (typeof window.fetch === 'function') {
        window
            .fetch(url)
            .then(function(response) {
                if (!response || !response.ok) {
                    return null;
                }
                return response.json();
            })
            .then(
                function(datafile) {
                    if (datafile && typeof datafile === 'object') {
                        completeSuccess(datafile);
                    } else {
                        fallbackToTag();
                    }
                },
                function() {
                    fallbackToTag();
                }
            )
            .catch(fallbackToTag);
        return;
    }

    if (typeof window.XMLHttpRequest === 'function') {
        var xhr = new window.XMLHttpRequest();
        xhr.open('GET', url, true);
        xhr.onreadystatechange = function() {
            if (xhr.readyState !== 4) {
                return;
            }
            if (xhr.status >= 200 && xhr.status < 300) {
                try {
                    var parsed = JSON.parse(xhr.responseText);
                    if (parsed && typeof parsed === 'object') {
                        completeSuccess(parsed);
                        return;
                    }
                } catch (e) {}
            }
            fallbackToTag();
        };
        xhr.onerror = fallbackToTag;
        xhr.send();
        return;
    }

    fallbackToTag();
}

function datafileMatchesProject(datafile, projectId) {
    if (!datafile || !projectId) {
        return false;
    }
    var expected = String(projectId);
    if (datafile.projectId != null && String(datafile.projectId) === expected) {
        return true;
    }
    if (datafile.sdkKey != null && String(datafile.sdkKey) === expected) {
        return true;
    }
    if (datafile.sdk_key != null && String(datafile.sdk_key) === expected) {
        return true;
    }
    return false;
}

function getClientSdkKey(client) {
    if (!client) {
        return null;
    }
    if (client.sdkKey != null) {
        return String(client.sdkKey);
    }
    if (client.datafileManager && client.datafileManager.sdkKey != null) {
        return String(client.datafileManager.sdkKey);
    }
    if (
        client.projectConfigManager &&
        client.projectConfigManager.sdkKey != null
    ) {
        return String(client.projectConfigManager.sdkKey);
    }
    return null;
}

function logVerbose(common, message) {
    try {
        if (
            common &&
            common.logger &&
            typeof common.logger.verbose === 'function'
        ) {
            common.logger.verbose(message);
        }
    } catch (e) {}
}

function matchesPreloadedClient(client, datafile, projectId) {
    if (!client || !projectId) {
        return false;
    }
    var expected = String(projectId);
    var kitClientKeys = getKitClientKeys(client);
    if (kitClientKeys !== null) {
        return (
            kitClientKeys.indexOf(expected) !== -1 &&
            datafileMatchesProject(datafile, projectId)
        );
    }
    var clientSdkKey = getClientSdkKey(client);
    if (clientSdkKey !== null) {
        if (clientSdkKey === expected) {
            return true;
        }
        if (
            datafile &&
            ((datafile.sdkKey != null &&
                String(datafile.sdkKey) === clientSdkKey) ||
                (datafile.sdk_key != null &&
                    String(datafile.sdk_key) === clientSdkKey))
        ) {
            return datafileMatchesProject(datafile, projectId);
        }
        return false;
    }
    return datafileMatchesProject(datafile, projectId);
}

function replayPendingEvents(common) {
    if (helpers.isForwardingDisabled(common)) {
        common.pendingFullStackEvents = [];
        return;
    }
    var pending = common.pendingFullStackEvents || [];
    common.pendingFullStackEvents = [];
    for (var i = 0; i < pending.length; i++) {
        if (helpers.isForwardingDisabled(common)) {
            return;
        }
        try {
            pending[i]();
        } catch (e) {}
    }
}

var initialization = {
    name: 'Optimizely',
    moduleId: 54,
    setOptOut: function(isOptingOut, common) {
        if (!common) {
            return;
        }
        common.isOptedOut = Boolean(isOptingOut);
        if (common.isOptedOut) {
            common.pendingFullStackEvents = [];
        }
    },
    onConsentChanged: function(user, isActive, common) {
        if (!common) {
            return;
        }
        common.isConsentDisabled = !isActive;
        if (common.isConsentDisabled) {
            common.pendingFullStackEvents = [];
        }
    },
    initForwarder: function(
        settings,
        testMode,
        userAttributes,
        userIdentities,
        processEvent,
        eventQueue,
        isInitialized,
        common,
        appVersion,
        appName,
        customFlags,
        clientId
    ) {
        common.useFullStack = settings.useFullStack === 'True';
        common.fullStackClient = null;
        common.fullStackEvents = {};
        common.fullStackInitializing = false;
        common.pendingFullStackEvents = [];
        common.isOptedOut = undefined;
        common.isConsentDisabled = false;
        common.fullStackInitId = (common.fullStackInitId || 0) + 1;
        var initId = common.fullStackInitId;

        if (!testMode) {
            if (!common.useFullStack) {
                if (!window.optimizely) {
                    var optimizelyScript = document.createElement('script');
                    optimizelyScript.type = 'text/javascript';
                    optimizelyScript.async = true;
                    optimizelyScript.src =
                        'https://cdn.optimizely.com/js/' +
                        settings.projectId +
                        '.js';
                    (
                        document.getElementsByTagName('head')[0] ||
                        document.getElementsByTagName('body')[0]
                    ).appendChild(optimizelyScript);
                    optimizelyScript.onload = function() {
                        isInitialized = true;

                        loadWebXEventsAndPages();

                        if (window['optimizely'] && eventQueue.length > 0) {
                            for (var i = 0; i < eventQueue.length; i++) {
                                processEvent(eventQueue[i]);
                            }
                            eventQueue = [];
                        }
                    };
                } else {
                    isInitialized = true;
                    loadWebXEventsAndPages();
                }
            }

            if (common.useFullStack) {
                common.userIdField = settings.userIdField;
                if (!settings.projectId) {
                    if (window.optimizelyClientInstance) {
                        if (window.optimizelyDatafile) {
                            var kitKeys = getKitClientKeys(
                                window.optimizelyClientInstance
                            );
                            if (
                                !kitKeys ||
                                kitClientMatchesDatafile(
                                    kitKeys,
                                    window.optimizelyDatafile
                                )
                            ) {
                                isInitialized = true;
                                common.fullStackClient =
                                    window.optimizelyClientInstance;
                                common.fullStackEvents = buildFullStackEvents(
                                    window.optimizelyDatafile
                                );
                            } else {
                                logVerbose(
                                    common,
                                    'Optimizely: skipping preloaded window.optimizelyClientInstance because its kit ownership metadata does not match window.optimizelyDatafile.'
                                );
                            }
                        } else {
                            logVerbose(
                                common,
                                'Optimizely: skipping preloaded window.optimizelyClientInstance because projectId is not configured and window.optimizelyDatafile is absent.'
                            );
                        }
                    }
                    return;
                }

                if (window.optimizelyClientInstance) {
                    if (
                        matchesPreloadedClient(
                            window.optimizelyClientInstance,
                            window.optimizelyDatafile,
                            settings.projectId
                        )
                    ) {
                        var preloadedClient = window.optimizelyClientInstance;
                        if (
                            datafileMatchesProject(
                                window.optimizelyDatafile,
                                settings.projectId
                            )
                        ) {
                            isInitialized = true;
                            common.fullStackClient = preloadedClient;
                            common.fullStackEvents = buildFullStackEvents(
                                window.optimizelyDatafile
                            );
                            return;
                        }

                        common.fullStackInitializing = true;
                        fetchDatafile(
                            settings.projectId,
                            function(datafile) {
                                if (common.fullStackInitId !== initId) {
                                    return;
                                }
                                isInitialized = true;
                                common.fullStackClient = preloadedClient;
                                common.fullStackEvents = buildFullStackEvents(
                                    datafile
                                );
                                common.fullStackInitializing = false;
                                replayPendingEvents(common);
                            },
                            function() {
                                if (common.fullStackInitId !== initId) {
                                    return;
                                }
                                common.fullStackInitializing = false;
                                common.pendingFullStackEvents = [];
                            }
                        );
                        return;
                    }
                    logVerbose(
                        common,
                        'Optimizely: skipping preloaded window.optimizelyClientInstance because it could not be verified to match the configured projectId/sdkKey; loading kit-managed SDK instead.'
                    );
                }

                common.fullStackInitializing = true;

                var clearPendingFullStack = function() {
                    if (common.fullStackInitId !== initId) {
                        return;
                    }
                    common.fullStackInitializing = false;
                    common.pendingFullStackEvents = [];
                };

                var handleFullStackLoadFailure = function() {
                    if (common.fullStackInitId !== initId) {
                        return;
                    }
                    if (
                        window.optimizelyClientInstance &&
                        matchesPreloadedClient(
                            window.optimizelyClientInstance,
                            window.optimizelyDatafile,
                            settings.projectId
                        ) &&
                        datafileMatchesProject(
                            window.optimizelyDatafile,
                            settings.projectId
                        )
                    ) {
                        isInitialized = true;
                        common.fullStackClient =
                            window.optimizelyClientInstance;
                        common.fullStackEvents = buildFullStackEvents(
                            window.optimizelyDatafile
                        );
                        common.fullStackInitializing = false;
                        replayPendingEvents(common);
                        return;
                    }
                    if (window.optimizelyClientInstance) {
                        logVerbose(
                            common,
                            'Optimizely: Full Stack initialization failed and preloaded window.optimizelyClientInstance could not be verified with a matching datafile for the configured projectId/sdkKey; clearing queued events.'
                        );
                    }
                    clearPendingFullStack();
                };

                var errorHandler = function() {};

                if (
                    customFlags &&
                    customFlags['OptimizelyFullStack.ErrorHandler']
                ) {
                    errorHandler =
                        customFlags['OptimizelyFullStack.ErrorHandler'];
                }

                var instantiateFSClient = function(datafile) {
                    if (common.fullStackInitId !== initId) {
                        return;
                    }
                    var sdk = window.optimizelySdk;
                    if (
                        !datafile ||
                        !sdk ||
                        typeof sdk.createInstance !== 'function'
                    ) {
                        handleFullStackLoadFailure();
                        return;
                    }

                    var fullStackEvents = buildFullStackEvents(datafile);
                    var client = sdk.createInstance({
                        datafile: datafile,
                        errorHandler: { handleError: errorHandler },
                    });

                    if (!client || typeof client.onReady !== 'function') {
                        handleFullStackLoadFailure();
                        return;
                    }

                    client.onReady().then(function(result) {
                        if (common.fullStackInitId !== initId) {
                            return;
                        }
                        if (result && result.success === false) {
                            handleFullStackLoadFailure();
                            return;
                        }
                        isInitialized = true;
                        common.fullStackClient = client;
                        if (!window.optimizelyClientInstance) {
                            recordKitClient(
                                client,
                                settings.projectId,
                                datafile
                            );
                            window.optimizelyClientInstance = client;
                        }
                        common.fullStackEvents = fullStackEvents;
                        common.fullStackInitializing = false;
                        replayPendingEvents(common);
                    }, handleFullStackLoadFailure);
                };

                var loadDatafile = function() {
                    if (common.fullStackInitId !== initId) {
                        return;
                    }
                    fetchDatafile(
                        settings.projectId,
                        instantiateFSClient,
                        handleFullStackLoadFailure
                    );
                };

                helpers.loadScript(
                    optimizelyFsSdkUrl,
                    loadDatafile,
                    optimizelyFsSdkIntegrity,
                    handleFullStackLoadFailure
                );
            }
        } else {
            isInitialized = true;
            if (!common.useFullStack) {
                loadWebXEventsAndPages();
            }
            if (common.useFullStack) {
                common.userIdField = settings.userIdField;
                common.fullStackClient =
                    window.optimizelyClientInstance || null;
                common.fullStackEvents = buildFullStackEvents(
                    window.optimizelyDatafile
                );
            }
        }
    },
};

function loadWebXEventsAndPages() {
    var data,
        events = {},
        pages = {};

    if (window.optimizely) {
        data = window.optimizely.get('data');

        for (var event in data.events) {
            events[data.events[event].apiName] = 1;
        }

        for (var page in data.pages) {
            pages[data.pages[page].apiName] = 1;
        }

        optimizelyWebXEvents.events = events;
        optimizelyWebXEvents.pages = pages;
    }
}

function buildFullStackEvents(datafile) {
    var fullStackEvents = {};

    if (datafile && Array.isArray(datafile.events)) {
        for (var i = 0; i < datafile.events.length; i++) {
            if (datafile.events[i] && datafile.events[i].key) {
                fullStackEvents[datafile.events[i].key] = 1;
            }
        }
    }

    return fullStackEvents;
}

var initialization_1 = initialization;

var Initialization = /*@__PURE__*/getDefaultExportFromCjs(initialization_1);

var sessionHandler = {
    onSessionStart: function(event) {},
    onSessionEnd: function(event) {},
};

var sessionHandler_1 = sessionHandler;

var SessionHandler = /*@__PURE__*/getDefaultExportFromCjs(sessionHandler_1);

function UserAttributeHandler(common) {
    this.common = common || {};
}

UserAttributeHandler.prototype.onRemoveUserAttribute = function(key) {
    if (!this.common.useFullStack && window.optimizely) {
        var attribute = {};
        attribute[key] = null;
        window['optimizely'].push({
            type: 'user',
            attributes: attribute,
        });
    }
};
UserAttributeHandler.prototype.onSetUserAttribute = function(key, value) {
    if (!this.common.useFullStack && window.optimizely) {
        var attribute = {};
        attribute[key] = value;
        window['optimizely'].push({
            type: 'user',
            attributes: attribute,
        });
    }
};

var userAttributeHandler = UserAttributeHandler;

var UserAttributeHandler$1 = /*@__PURE__*/getDefaultExportFromCjs(userAttributeHandler);

var name = Initialization.name;
var moduleId = Initialization.moduleId;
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

    self.name = Initialization.name;
    self.moduleId = Initialization.moduleId;
    self.common = new Common$1();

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
            self.common.logger = self.logger;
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
            self.eventHandler = new EventHandler$1(self.common);
            self.identityHandler = new IdentityHandler$1(self.common);
            self.userAttributeHandler = new UserAttributeHandler$1(self.common);
            self.commerceHandler = new CommerceHandler$1(self.common);

            isInitialized = true;
        } catch (e) {
            console.log('Failed to initialize ' + name + ' - ' + e);
        }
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
                } else if (event.EventDataType === MessageType.Commerce) {
                    reportEvent = logEcommerceEvent(event);
                } else if (event.EventDataType === MessageType.PageEvent) {
                    reportEvent = logEvent(event);
                } else if (event.EventDataType === MessageType.Media) {
                    reportEvent = logEvent(event);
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
            SessionHandler.onSessionStart(event);
            return true;
        } catch (e) {
            return {
                error: 'Error starting session on forwarder ' + name + '; ' + e,
            };
        }
    }

    function logSessionEnd(event) {
        try {
            SessionHandler.onSessionEnd(event);
            return true;
        } catch (e) {
            return {
                error: 'Error ending session on forwarder ' + name + '; ' + e,
            };
        }
    }

    function logError(event) {
        try {
            self.eventHandler.logError(event);
            return true;
        } catch (e) {
            return {
                error: 'Error logging error on forwarder ' + name + '; ' + e,
            };
        }
    }

    function logPageView(event) {
        try {
            self.eventHandler.logPageView(event);
            return true;
        } catch (e) {
            return {
                error:
                    'Error logging page view on forwarder ' + name + '; ' + e,
            };
        }
    }

    function logEvent(event) {
        try {
            self.eventHandler.logEvent(event);
            return true;
        } catch (e) {
            return {
                error: 'Error logging event on forwarder ' + name + '; ' + e,
            };
        }
    }

    function logEcommerceEvent(event) {
        try {
            self.commerceHandler.logCommerceEvent(event);
            return true;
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
                Initialization.setOptOut(isOptingOutBoolean, self.common);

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

    function onConsentChanged(user, isActive) {
        if (isInitialized) {
            try {
                Initialization.onConsentChanged(user, isActive, self.common);

                return (
                    'Successfully called onConsentChanged on forwarder ' + name
                );
            } catch (e) {
                return {
                    error:
                        'Error calling onConsentChanged on forwarder ' +
                        name +
                        '; ' +
                        e,
                };
            }
        } else {
            return {
                error:
                    "Can't call onConsentChanged on forwarder " +
                    name +
                    ', not initialized',
            };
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
    this.onConsentChanged = onConsentChanged;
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

var index = {
    register: register,
};

exports.default = index;
exports.register = register;
