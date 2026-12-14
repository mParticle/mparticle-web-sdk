var optimizelyWebXEvents = require('./optimizely-x-defined-events');
var helpers = require('./helpers');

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

module.exports = initialization;
