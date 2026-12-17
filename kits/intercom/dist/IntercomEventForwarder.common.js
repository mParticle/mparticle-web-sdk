Object.defineProperty(exports, '__esModule', { value: true });

var IntercomEventForwarder = {};

/*!
 * isobject <https://github.com/jonschlinkert/isobject>
 *
 * Copyright (c) 2014-2017, Jon Schlinkert.
 * Released under the MIT License.
 */

function isObject(val) {
  return val != null && typeof val === 'object' && Array.isArray(val) === false;
}

//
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

var isobject = isObject;

var name = 'IntercomEventForwarder',
    moduleId = 18,
    MessageType = {
        SessionStart: 1,
        SessionEnd: 2,
        PageView: 3,
        PageEvent: 4,
        CrashReport: 5,
        OptOut: 6,
        Commerce: 16,
    };

function createObject(key, value) {
    var obj = {};
    obj[key] = value;

    return obj;
}

var constructor = function() {
    var self = this,
        isInitialized = false,
        isShutdownPending = false,
        sessionMpid = null,
        sessionWasLoggedIn = false,
        legacyLogoutHandled = false,
        logoutRebooted = false,
        logoutPhaseState = 0,
        inLegacyInit = false,
        legacyHookTarget = null,
        forwarderSettings = null,
        reportingService = null;

    self.name = name;

    function getOwnerInstance() {
        var mp = window.mParticle;
        if (!mp) {
            return null;
        }
        if (self._instanceName && typeof mp.getInstance === 'function') {
            return mp.getInstance(self._instanceName);
        }
        var instances = mp._instances;
        if (instances && typeof instances === 'object') {
            var keys = Object.keys(instances);
            for (var i = 0; i < keys.length; i++) {
                var inst = instances[keys[i]];
                var store = inst && inst._Store;
                if (
                    store &&
                    ((store.configuredForwarders &&
                        typeof store.configuredForwarders.indexOf ===
                            'function' &&
                        store.configuredForwarders.indexOf(self) !== -1) ||
                        (store.activeForwarders &&
                            typeof store.activeForwarders.indexOf ===
                                'function' &&
                            store.activeForwarders.indexOf(self) !== -1))
                ) {
                    return inst;
                }
            }
        }
        return typeof mp.getInstance === 'function' ? mp.getInstance() : mp;
    }

    function getCurrentUser() {
        var instance = getOwnerInstance();
        if (
            instance &&
            instance.Identity &&
            typeof instance.Identity.getCurrentUser === 'function'
        ) {
            return instance.Identity.getCurrentUser();
        }
        return null;
    }

    function getCurrentMpid() {
        var currentUser = getCurrentUser();
        if (currentUser && typeof currentUser.getMPID === 'function') {
            return currentUser.getMPID();
        }
        return null;
    }

    function isCurrentUserLoggedIn() {
        var currentUser = getCurrentUser();
        if (currentUser && typeof currentUser.isLoggedIn === 'function') {
            return Boolean(currentUser.isLoggedIn());
        }
        return false;
    }

    function syncSessionTracking() {
        var currentMpid = getCurrentMpid();
        if (currentMpid !== null && currentMpid !== undefined) {
            sessionMpid = currentMpid;
        }
        if (isCurrentUserLoggedIn()) {
            sessionWasLoggedIn = true;
            legacyLogoutHandled = false;
        }
    }

    function hasLoggedInUserDeparted() {
        var currentMpid = getCurrentMpid();
        var mpidSwitched =
            sessionMpid !== null &&
            currentMpid !== null &&
            currentMpid !== undefined &&
            currentMpid !== sessionMpid;
        return sessionWasLoggedIn && mpidSwitched;
    }

    function hasCoreLogoutHook() {
        var instance = getOwnerInstance();
        var forwarders = instance && instance._Forwarders;
        return Boolean(forwarders && typeof forwarders._lt === 'function');
    }

    function beforeLegacyInit() {
        legacyLogoutHandled = false;
        if (logoutPhaseState || inLegacyInit) {
            return null;
        }
        if (isShutdownPending) {
            inLegacyInit = true;
            shutdownIntercom(false);
            return { departed: true };
        }
        if (!isInitialized || !hasLoggedInUserDeparted()) {
            return null;
        }
        inLegacyInit = true;
        shutdownIntercom(false);
        return { departed: true };
    }

    function afterLegacyInit(state, initFailed) {
        try {
            if (!state || !state.departed) {
                return;
            }
            var instance = getOwnerInstance();
            var store = instance && instance._Store;
            var active = store && store.activeForwarders;
            var idx =
                active && typeof active.indexOf === 'function'
                    ? active.indexOf(self)
                    : -1;
            if (isShutdownPending || initFailed) {
                if (idx !== -1) {
                    active.splice(idx, 1);
                }
                if (!isShutdownPending) {
                    self.initialized = false;
                }
                return;
            }
            if (idx === -1) {
                self.initialized = false;
                return;
            }
            if (store && store.isEnabled === false) {
                active.splice(idx, 1);
                self.initialized = false;
                return;
            }
            var rebootResult = rebootIntercom();
            if (
                rebootResult ===
                'Successfully called logout on forwarder: ' + name
            ) {
                legacyLogoutHandled = true;
            } else {
                active.splice(idx, 1);
                self.initialized = false;
            }
        } finally {
            inLegacyInit = false;
        }
    }

    function attachLegacyInitHook() {
        var instance = getOwnerInstance();
        var forwarders = instance && instance._Forwarders;
        if (
            !forwarders ||
            typeof forwarders._lt === 'function' ||
            typeof forwarders.initForwarders !== 'function'
        ) {
            return;
        }
        if (!forwarders._intercomLegacyHooks) {
            var originalInitForwarders = forwarders.initForwarders;
            var hooks = [];
            forwarders._intercomLegacyHooks = hooks;
            forwarders.initForwarders = function() {
                var states = [];
                var i;
                var failed = false;
                for (i = 0; i < hooks.length; i++) {
                    states.push(hooks[i].before());
                }
                try {
                    return originalInitForwarders.apply(this, arguments);
                } catch (e) {
                    failed = true;
                    throw e;
                } finally {
                    for (i = 0; i < hooks.length; i++) {
                        if (states[i]) {
                            hooks[i].after(states[i], failed);
                        }
                    }
                }
            };
        }
        if (legacyHookTarget !== forwarders) {
            forwarders._intercomLegacyHooks.push({
                before: beforeLegacyInit,
                after: afterLegacyInit,
            });
            legacyHookTarget = forwarders;
        }
    }

    function initForwarder(settings, service, testMode) {
        forwarderSettings = settings;
        reportingService = service;

        try {
            if (!testMode) {
                (function() {
                    var w = window;
                    var ic = w.Intercom;
                    if (typeof ic === 'function') {
                        ic('reattach_activator');
                        ic('update');
                    } else {
                        var d = document;
                        var i = function() {
                            i.c(arguments);
                        };
                        i.q = [];
                        i.c = function(args) {
                            i.q.push(args);
                        };
                        w.Intercom = i;
                        function l() {
                            var s = d.createElement('script');
                            s.type = 'text/javascript';
                            s.async = true;
                            s.src =
                                'https://widget.intercom.io/widget/{app_id}';
                            var x = d.getElementsByTagName('script')[0];
                            x.parentNode.insertBefore(s, x);
                        }
                        if (w.attachEvent) {
                            w.attachEvent('onload', l);
                        } else {
                            w.addEventListener('load', l, false);
                        }
                    }
                })();
            }

            bootIntercom();
            isInitialized = true;
            isShutdownPending = false;
            legacyLogoutHandled = false;
            logoutRebooted = false;
            logoutPhaseState = 0;
            sessionMpid = getCurrentMpid();
            sessionWasLoggedIn = isCurrentUserLoggedIn();
            attachLegacyInitHook();
            return 'Successfully initialized: ' + name;
        } catch (e) {
            return "Can't initialize forwarder: " + name + ': ' + e;
        }
    }

    function bootIntercom() {
        var appid = forwarderSettings && forwarderSettings.appid;
        if (!appid) {
            return "Can't boot forwarder: " + name + ', appid is not defined';
        }

        var obj = createObject('app_id', appid),
            widgetId = forwarderSettings.widgetid || '#IntercomDefaultWidget';

        obj.widget = createObject('activator', widgetId);

        try {
            window.Intercom('boot', obj);
        } catch (e) {
            return "Can't initialize forwarder: " + name + ': ' + e;
        }
        return 'Successfully booted: ' + name;
    }

    function processEvent(event) {
        var reportEvent = false;

        if (!isInitialized || isShutdownPending) {
            return "Can't send to forwarder: " + name + ', not initialized';
        }

        try {
            if (
                event.EventDataType == MessageType.PageEvent ||
                event.EventDataType == MessageType.PageView
            ) {
                reportEvent = true;
                logEvent(event);

                if (reportingService) {
                    reportingService(self, event);
                }
            }
            return 'Successfully sent to forwarder: ' + name;
        } catch (e) {
            return "Can't send to forwarder: " + name + ' ' + e;
        }
    }

    function logEvent(event) {
        if (!isInitialized || isShutdownPending) {
            return (
                "Can't log event on forwarder: " + name + ', not initialized'
            );
        }

        if (!event.EventName) {
            return "Can't log event on forwarder: " + name + ', no event name';
        }

        event.EventAttributes = event.EventAttributes || {};

        try {
            window.Intercom(
                'trackEvent',
                event.EventName,
                event.EventAttributes
            );
        } catch (e) {
            return "Can't log event on forwarder: " + name + ': ' + e;
        }
        return 'Successfully logged event from forwarder: ' + name;
    }

    function setUserAttribute(key, value) {
        if (!isInitialized || isShutdownPending) {
            return (
                "Can't set user identity on forwarder: " +
                name +
                ', not initialized'
            );
        }

        var attr = createObject(key, value);

        try {
            window.Intercom('update', attr);
        } catch (e) {
            return "Can't set user attribute on forwarder: " + name + ': ' + e;
        }
        return 'Successfully called update on forwarder: ' + name;
    }

    function setUserIdentity(id, type) {
        if (!isInitialized || isShutdownPending) {
            return (
                "Can't call setUserIdentity on forwarder: " +
                name +
                ', not initialized'
            );
        }

        if (!id) {
            return (
                "Can't call setUserIdentity on forwarder: " +
                name +
                ', without id or email'
            );
        }

        var key = '';

        if (window.mParticle.IdentityType.CustomerId === type) {
            key = 'user_id';
        } else if (window.mParticle.IdentityType.Email === type) {
            key = 'email';
        } else {
            return;
        }

        // Legacy @mparticle/web-sdk 3.x cores invoke setUserIdentity before
        // onLogoutComplete. Detect a logged-in user departure (MPID change)
        // on legacy cores only so the previous Intercom session is shut down
        // before applying incoming identities.
        if (!hasCoreLogoutHook() && hasLoggedInUserDeparted()) {
            var legacyTeardownResult = shutdownIntercom(true);
            if (
                legacyTeardownResult !==
                'Successfully called logout on forwarder: ' + name
            ) {
                return legacyTeardownResult;
            }
        }

        var obj = createObject(key, id);

        try {
            window.Intercom('update', obj);
        } catch (e) {
            return "Can't call identify on forwarder: " + name + ': ' + e;
        }
        syncSessionTracking();
        return 'Successfully called update on forwarder: ' + name;
    }

    function rebootIntercom() {
        if (isShutdownPending) {
            return "Can't boot forwarder: " + name + ', shutdown pending';
        }

        var bootResult = bootIntercom();
        if (bootResult !== 'Successfully booted: ' + name) {
            isInitialized = false;
            return bootResult;
        }

        isInitialized = true;
        sessionMpid = getCurrentMpid();
        sessionWasLoggedIn = isCurrentUserLoggedIn();
        return 'Successfully called logout on forwarder: ' + name;
    }

    function shutdownIntercom(shouldReboot) {
        if (!isInitialized && !isShutdownPending) {
            return (
                "Can't call logout on forwarder: " + name + ', not initialized'
            );
        }

        try {
            window.Intercom('shutdown');
        } catch (e) {
            isShutdownPending = true;
            return "Can't call logout on forwarder: " + name + ': ' + e;
        }

        isShutdownPending = false;
        isInitialized = false;
        legacyLogoutHandled = false;
        sessionMpid = null;
        sessionWasLoggedIn = false;

        if (shouldReboot) {
            return rebootIntercom();
        }

        return 'Successfully called logout on forwarder: ' + name;
    }

    function onLogoutPhase(phase, store) {
        var active = (store && store.activeForwarders) || [];
        var idx =
            typeof active.indexOf === 'function' ? active.indexOf(self) : -1;
        var isOptedOut = Boolean(store && store.isEnabled === false);

        if (phase === 0) {
            if (!self.initialized && logoutPhaseState !== 1) {
                return false;
            }
            if (idx !== -1) {
                active.splice(idx, 1);
            }
            var teardownOk =
                shutdownIntercom(false) ===
                'Successfully called logout on forwarder: ' + name;
            logoutPhaseState = teardownOk ? 2 : 3;
            return true;
        }

        if (phase === 1) {
            if (logoutPhaseState !== 2 && logoutPhaseState !== 3) {
                return false;
            }
            if (
                logoutPhaseState === 2 &&
                idx !== -1 &&
                !isOptedOut &&
                rebootIntercom() ===
                    'Successfully called logout on forwarder: ' + name
            ) {
                logoutRebooted = true;
                logoutPhaseState = 0;
            } else {
                if (idx !== -1) {
                    active.splice(idx, 1);
                }
                if (logoutPhaseState === 2) {
                    self.initialized = false;
                }
                logoutPhaseState =
                    logoutPhaseState === 3 ? 1 : isOptedOut ? 5 : 0;
            }
            return true;
        }

        if (phase === 2) {
            logoutRebooted = false;
            if (logoutPhaseState === 2) {
                self.initialized = false;
            }
            if (logoutPhaseState === 3) {
                logoutPhaseState = 1;
            } else if (logoutPhaseState && !(logoutPhaseState & 1)) {
                logoutPhaseState = 0;
            }
            return false;
        }

        if (phase === 3) {
            if (!logoutPhaseState) {
                return true;
            }
            if (
                logoutPhaseState === 3 ||
                (logoutPhaseState === 5 && isOptedOut)
            ) {
                return false;
            }
            if (logoutPhaseState === 1) {
                var retryOk =
                    shutdownIntercom(false) ===
                    'Successfully called logout on forwarder: ' + name;
                if (!retryOk) {
                    return false;
                }
                self.initialized = false;
                if (isOptedOut) {
                    logoutPhaseState = 5;
                    return false;
                }
            }
            if (logoutPhaseState & 1) {
                logoutPhaseState = 0;
            }
            return true;
        }

        if (phase === 4) {
            return !(logoutPhaseState & 1);
        }

        return false;
    }

    function onLogoutComplete(user, filteredUserIdentities) {
        if (legacyLogoutHandled || logoutRebooted) {
            legacyLogoutHandled = false;
            logoutRebooted = false;
            return 'Successfully called logout on forwarder: ' + name;
        }
        var teardownResult = shutdownIntercom(true);
        if (
            teardownResult !==
            'Successfully called logout on forwarder: ' + name
        ) {
            return teardownResult;
        }

        var rawIdentities = null;
        if (filteredUserIdentities) {
            rawIdentities = filteredUserIdentities;
        } else if (user && typeof user.getUserIdentities === 'function') {
            rawIdentities = user.getUserIdentities();
        }

        var identities = rawIdentities;
        if (rawIdentities && rawIdentities.userIdentities) {
            identities = rawIdentities.userIdentities;
        }

        var firstIdentityError = null;
        if (identities && window.mParticle && window.mParticle.IdentityType) {
            var identityResult;
            var successMsg = 'Successfully called update on forwarder: ' + name;
            if (identities.customerid) {
                identityResult = setUserIdentity(
                    identities.customerid,
                    window.mParticle.IdentityType.CustomerId
                );
                if (identityResult && identityResult !== successMsg) {
                    firstIdentityError = identityResult;
                }
            }
            if (identities.email) {
                identityResult = setUserIdentity(
                    identities.email,
                    window.mParticle.IdentityType.Email
                );
                if (
                    identityResult &&
                    identityResult !== successMsg &&
                    !firstIdentityError
                ) {
                    firstIdentityError = identityResult;
                }
            }
        }

        if (firstIdentityError) {
            return firstIdentityError;
        }

        return 'Successfully called logout on forwarder: ' + name;
    }

    this.init = initForwarder;
    this.process = processEvent;
    this.setUserAttribute = setUserAttribute;
    this.setUserIdentity = setUserIdentity;
    this.onLogoutComplete = onLogoutComplete;
    this._lt = onLogoutPhase;
    this._onLogoutTeardown = shutdownIntercom;
    this._onLogoutReboot = rebootIntercom;
};

function getId() {
    return moduleId;
}

function register(config) {
    if (!config) {
        console.log(
            'You must pass a config object to register the kit ' + name
        );
        return;
    }

    if (!isobject(config)) {
        console.log(
            "'config' must be an object. You passed in a " + typeof config
        );
        return;
    }

    if (isobject(config.kits)) {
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

var register_1 = IntercomEventForwarder.register = register;

exports.default = IntercomEventForwarder;
exports.register = register_1;
