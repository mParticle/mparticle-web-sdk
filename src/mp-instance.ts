//
//  Copyright 2017 mParticle, Inc.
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
//
//  Uses portions of code from jQuery
//  jQuery v1.10.2 | (c) 2005, 2013 jQuery Foundation, Inc. | jquery.org/license

import { EventType, IdentityType, CommerceEventType, PromotionActionType, ProductActionType, MessageType, RoktEvents } from './types';
import Constants from './constants';
import APIClient, { IAPIClient } from './apiClient';
import Helpers from './helpers';
import NativeSdkHelpers from './nativeSdkHelpers';
import CookieSyncManager, { ICookieSyncManager } from './cookieSyncManager';
import SessionManager, { ISessionManager } from './sessionManager';
import Ecommerce from './ecommerce';
import Store, { IStore } from './store';
import { Logger } from './logger';
import Persistence from './persistence';
import Events from './events';
import Forwarders, {
    applyForwarderOptOut,
    consumeManagedRuntime,
    invalidateManagedRuntime,
    isForwarderEnabled,
    recordManagedForwarder,
} from './forwarders';
import { ConfiguredKit, IForwarders } from './forwarders.interfaces';
import ServerModel, { IServerModel } from './serverModel';
import ForwardingStatsUploader, {
    IForwardingStatsUploader,
} from './forwardingStatsUploader';
import Identity from './identity';
import Consent, { IConsent } from './consent';
import KitBlocker from './kitBlocking';
import ConfigAPIClient, { IKitConfigs } from './configAPIClient';
import IdentityAPIClient, { IIdentityApiClient } from './identityApiClient';
import { isFunction, parseConfig, valueof, generateDeprecationMessage, extend, findKeyInObject, isObject, generateUniqueId, getErrorMessage } from './utils';
import { DisabledVault, LocalStorageVault } from './vault';
import { removeExpiredIdentityCacheDates, isNoFunctionalWithoutId } from './identity-utils';
import IntegrationCapture, { isIntegrationCaptureEnabled } from './integrationCapture';
import { IPreInit, processReadyQueue } from './pre-init-utils';
import { BaseEvent, MParticleWebSDK, SDKHelpersApi } from './sdkRuntimeModels';
import { Dictionary, MPID, SDKEventAttrs } from '@mparticle/web-sdk';
import { IIdentity } from './identity.interfaces';
import { IEvents } from './events.interfaces';
import { IECommerce } from './ecommerce.interfaces';
import { INativeSdkHelpers } from './nativeSdkHelpers.interfaces';
import { IPersistence } from './persistence.interfaces';
import ForegroundTimer from './foregroundTimeTracker';
import RoktManager, { IRoktOptions } from './roktManager';
import filteredMparticleUser from './filteredMparticleUser';
import CookieConsentManager, { ICookieConsentManager } from './cookieConsentManager';
import {
    applyPrivacyFlagChange,
    applyRestrictionAfterConfiguration,
} from './privacyTransitions';
import { ErrorReportingDispatcher } from './reporting/errorReportingDispatcher';
import { LoggingDispatcher } from './reporting/loggingDispatcher';
import { ErrorCodes, IErrorReportingService, ILoggingService, WSDKErrorSeverity } from './reporting/types';
import { logDeprecatedMethodUsage } from './reporting/deprecatedMethodLogger';
import { normalizeRoktLauncherOptions } from './roktLauncherOptions';
import { forgetRoktSessionIds, recordRoktSessionId } from './roktSessionIdStorage';
import {
    hasInitialPageViewFired,
    markInitialPageViewFired,
    PageViewTracker,
    resetPageViewTracking,
} from './pageViewTracker';
import { ButtonTracker } from './buttonTracking/buttonTracker';
import { getButtonClickBlocker } from './autoClickForwarding';
import {
    getSDKModule,
    getSDKModuleRejection,
    resetButtonTrackingModule,
    SDKModuleNames,
    takeSDKModuleWarnings,
} from './sdkModules';
import Validators from './validators';

export interface IErrorLogMessage {
    message?: string;
    name?: string;
    stack?: string;
}

export interface IErrorLogMessageMinified {
    m?: string;
    s?: string;
    t?: string;
}

export type IntegrationDelays = Dictionary<boolean>;

// https://go.mparticle.com/work/SQDSDKS-6949
export interface IMParticleWebSDKInstance extends MParticleWebSDK {
    // Private Properties
    _APIClient: IAPIClient;
    _Consent: IConsent;
    _CookieSyncManager: ICookieSyncManager;
    _Ecommerce: IECommerce;
    _Events: IEvents;
    // https://go.mparticle.com/work/SQDSDKS-5767
    _Forwarders: Pick<IForwarders, 'initForwarders'> &
        Record<Exclude<keyof IForwarders, 'initForwarders'>, any>;
    _ForwardingStatsUploader: IForwardingStatsUploader;
    _Helpers: SDKHelpersApi;
    _Identity: IIdentity;
    _IdentityAPIClient: IIdentityApiClient;
    _IntegrationCapture: IntegrationCapture;
    _NativeSdkHelpers: INativeSdkHelpers;
    _PageViewTracker?: PageViewTracker;
    _ButtonTracker?: ButtonTracker;
    _Persistence: IPersistence;
    _CookieConsentManager: ICookieConsentManager;
    _ErrorReportingDispatcher: ErrorReportingDispatcher;
    _LoggingDispatcher: LoggingDispatcher;
    _RoktManager: RoktManager;
    _SessionManager: ISessionManager;
    _ServerModel: IServerModel;
    _Store: IStore;
    _instanceName: string;
    _preInit: IPreInit;
    _timeOnSiteTimer: ForegroundTimer;
    /** @internal */
    _logEventWithForwardingRuleAttributes: (
        eventName: string,
        eventType: valueof<typeof EventType>,
        eventInfo: SDKEventAttrs,
        forwardingRuleAttributes?: Record<string, unknown>,
        customFlags?: Dictionary<any>,
        eventOptions?: Dictionary<any>
    ) => void;
    setLauncherInstanceGuid: () => void;
    getLauncherInstanceGuid: () => string;
    captureTiming(metricName: string);
    processQueueOnIdentityFailure?: () => void;
    processQueueOnNoFunctional?: () => void;
    uiwebviewBridgeName?: string;
}

const { Messages, HTTPCodes, FeatureFlags, CaptureIntegrationSpecificIdsV2Modes } = Constants;
const { ReportBatching, CaptureIntegrationSpecificIds, CaptureIntegrationSpecificIdsV2 } = FeatureFlags;
const { StartingInitialization } = Messages.InformationMessages;

/**
 * <p>All of the following methods can be called on the primary mParticle class. In version 2.10.0, we introduced <a href="https://docs.mparticle.com/developers/sdk/web/multiple-instances/">multiple instances</a>. If you are using multiple instances (self hosted environments only), you should call these methods on each instance.</p>
 * <p>In current versions of mParticle, if your site has one instance, that instance name is 'default_instance'. Any methods called on mParticle on a site with one instance will be mapped to the `default_instance`.</p>
 * <p>This is for simplicity and backwards compatibility. For example, calling mParticle.logPageView() automatically maps to mParticle.getInstance('default_instance').logPageView().</p>
 * <p>If you have multiple instances, instances must first be initialized and then a method can be called on that instance. For example:</p>
 * <code>
 *  mParticle.init('apiKey', config, 'another_instance');
 *  mParticle.getInstance('another_instance').logPageView();
 * </code>
 *
 * @class mParticle & mParticleInstance
 */

export default function mParticleInstance(this: IMParticleWebSDKInstance, instanceName: string) {
    const self = this;
    // These classes are for internal use only. Not documented for public consumption
    this._instanceName = instanceName;
    this._NativeSdkHelpers = new NativeSdkHelpers(this);
    this._SessionManager = new SessionManager(this);
    this._Persistence = new Persistence(this);
    this._Helpers = new Helpers(this);
    this._Events = new Events(this);
    this._CookieSyncManager = new CookieSyncManager(this);
    this._ServerModel = new ServerModel(this);
    this._Ecommerce = new Ecommerce(this);
    this._ForwardingStatsUploader = new ForwardingStatsUploader(this);
    this._Consent = new Consent(this);
    this._IdentityAPIClient = new IdentityAPIClient(this);
    this._preInit = {
        readyQueue: [],
        integrationDelays: {},
        forwarderConstructors: [],
    };

    this._ErrorReportingDispatcher = new ErrorReportingDispatcher();
    this._LoggingDispatcher = new LoggingDispatcher();

    this._RoktManager = new RoktManager(instanceName);
    
    this._RoktManager.setOnReadyCallback(() => {
        self.processQueueOnIdentityFailure();
    });
    
    /**
     * Processes message and ready queue when identity requests fails but Rokt is ready.
     */
    this.processQueueOnIdentityFailure = function() {
        if (self._Store?.isInitialized) {
            return;
        }

        if (self._Store?.identityCallFailed && self._RoktManager?.isReady()) {
            self._RoktManager.processMessageQueue();
            self._preInit.readyQueue = processReadyQueue(
                self._preInit.readyQueue,
                self.Logger
            );
        }
    };

    /**
     * Drains the ready queue for noFunctional sessions with no explicit identity.
     */
    this.processQueueOnNoFunctional = function() {
        if (self._Store?.isInitialized) {
            return;
        }

        const noFunctionalWithoutId = isNoFunctionalWithoutId(self);

        if (noFunctionalWithoutId) {
            self._preInit.readyQueue = processReadyQueue(
                self._preInit.readyQueue,
                self.Logger
            );
        }
    };

    // required for forwarders once they reference the mparticle instance
    this.IdentityType = IdentityType;
    this.EventType = EventType;
    this.CommerceEventType = CommerceEventType;
    this.PromotionType = PromotionActionType;
    this.ProductActionType = ProductActionType;
    this.RoktEvents = RoktEvents;


    this._Identity = new Identity(this);
    this.Identity = this._Identity.IdentityAPI;
    this.generateHash = this._Helpers.generateHash;

    // https://go.mparticle.com/work/SQDSDKS-6289
    // TODO: Replace this with Store once Store is moved earlier in the init process
    this.getDeviceId = this._Persistence.getDeviceId;

    if (typeof window !== 'undefined') {
        if (window.mParticle && window.mParticle.config) {
            if (window.mParticle.config.hasOwnProperty('rq')) {
                this._preInit.readyQueue = window.mParticle.config.rq;
            }
        }
    }
    this.init = function(apiKey, config) {
        consumeManagedRuntime(this._instanceName);
        if (!config) {
            console.warn(
                'You did not pass a config object to init(). mParticle will not initialize properly'
            );
        }

        runPreConfigFetchInitialization(this, apiKey, config);

        // config code - Fetch config when requestConfig = true, otherwise, proceed with SDKInitialization
        // Since fetching the configuration is asynchronous, we must pass completeSDKInitialization
        // to it for it to be run after fetched
        if (config) {
            if (
                !config.hasOwnProperty('requestConfig') ||
                config.requestConfig
            ) {
                const initStore = this._Store;
                const configApiClient = new ConfigAPIClient(
                    apiKey,
                    config,
                    this
                );

                configApiClient.getSDKConfiguration().then(result => {
                    if (this._Store !== initStore) {
                        return;
                    }
                    const mergedConfig = extend(
                        {},
                        config,
                        result
                    );

                    completeSDKInitialization(apiKey, mergedConfig, this);
                });
            } else {
                completeSDKInitialization(apiKey, config, this);
            }
        } else {
            console.error(
                'No config available on the window, please pass a config object to mParticle.init()'
            );
            return;
        }
    };
    /**
     * Resets the SDK to an uninitialized state and removes cookies/localStorage. You MUST call mParticle.init(apiKey, window.mParticle.config)
     * before any other mParticle methods or the SDK will not function as intended.
     * @method setLogLevel
     * @param {String} logLevel verbose, warning, or none. By default, `warning` is chosen.
     */
    this.setLogLevel = function(newLogLevel) {
        self.Logger.setLogLevel(newLogLevel);
    };

    /**
     * Resets the SDK to an uninitialized state and removes cookies/localStorage. You MUST call mParticle.init(apiKey, window.mParticle.config)
     * before any other mParticle methods or the SDK will not function as intended.
     * @method reset
     */
    this.reset = function(instance) {
        try {
            invalidateManagedRuntime(instance._instanceName);
            instance._APIClient?.cancelIntegrationDelayTimer();
            instance._Persistence.resetPersistence();
            forgetRoktSessionIds(instance);
            // The Rokt manager keeps its own store reference, so stop button
            // tracking here rather than relying on the deleted store.
            clearButtonTrackingInitOwner(instance);
            resetButtonTrackingModule();
            instance._ButtonTracker = undefined;
            if (instance._Store) {
                delete instance._Store;
            }
        } catch (error) {
            console.error('Cannot reset mParticle', error);
        }
    };

    this._resetForTests = function(config, keepPersistence, instance) {
        invalidateManagedRuntime(instance._instanceName);
        instance._APIClient?.cancelIntegrationDelayTimer();
        if (instance._Store) {
            delete instance._Store;
        }
        instance._ErrorReportingDispatcher = new ErrorReportingDispatcher();
        instance._LoggingDispatcher = new LoggingDispatcher();
        instance.Logger = new Logger(config);
        instance._ErrorReportingDispatcher.logger = instance.Logger;
        instance._LoggingDispatcher.logger = instance.Logger;
        instance._Store = new Store(config, instance);
        instance._Store.isLocalStorageAvailable = instance._Persistence.determineLocalStorageAvailability(
            window.localStorage
        );
        instance._Events.stopTracking();

        resetPageViewTracking();
        instance._PageViewTracker = undefined;
        clearButtonTrackingInitOwner();
        resetButtonTrackingModule();
        instance._ButtonTracker = undefined;

        if (!keepPersistence) {
            instance._Persistence.resetPersistence();
        }
        instance._Persistence.forwardingStatsBatches.uploadsTable = {};
        instance._Persistence.forwardingStatsBatches.forwardingStatsEventQueue = [];
        instance._preInit = {
            readyQueue: [],
            pixelConfigurations: [],
            integrationDelays: {},
            forwarderConstructors: [],
            isDevelopmentMode: false,
        };
    };
    /**
     * Executes callback when the SDK is ready, or Rokt is ready but identify requests fail due to server errors.
     * This ensures Rokt methods like selectPlacements continue to work during backend outages.
     * @method ready
     * @param {Function} f Callback to execute
     */
    this.ready = function(f) {
        const noFunctionalWithoutId = isNoFunctionalWithoutId(self);

        const shouldExecute = isFunction(f) && (
            self._Store?.isInitialized ||
            (self._Store?.identityCallFailed && self._RoktManager.isReady()) ||
            noFunctionalWithoutId
        );

        if (shouldExecute) {
            f();
        } else {
            self._preInit.readyQueue.push(f);
        }
    };
    /**
     * Returns the current mParticle environment setting
     * @method getEnvironment
     * @returns {String} mParticle environment setting
     */
    this.getEnvironment = function() {
        return self._Store.SDKConfig.isDevelopmentMode
            ? Constants.Environment.Development
            : Constants.Environment.Production;
    };
    /**
     * Returns the mParticle SDK version number
     * @method getVersion
     * @return {String} mParticle SDK version number
     */
    this.getVersion = function() {
        return Constants.sdkVersion;
    };
    /**
     * Sets the app version
     * @method setAppVersion
     * @param {String} version version number
     */
    this.setAppVersion = function(version) {
        const queued = queueIfNotInitialized(function() {
            self.setAppVersion(version);
        }, self);

        if (queued) return;

        self._Store.SDKConfig.appVersion = version;
        self._Persistence.update();
    };
    /**
     * Sets the device id
     * @method setDeviceId
     * @param {String} name device ID (UUIDv4-formatted string)
     */
    this.setDeviceId = function(guid) {
        const queued = queueIfNotInitialized(function() {
            self.setDeviceId(guid);
        }, self);
        if (queued) return;
        this._Store.setDeviceId(guid);
    };
    /**
     * Returns a boolean for whether or not the SDKhas been fully initialized
     * @method isInitialized
     * @return {Boolean} a boolean for whether or not the SDK has been fully initialized
     */
    this.isInitialized = function() {
        return self._Store ? self._Store.isInitialized : false;
    };

    /**
     * Gets the app name
     * @method getAppName
     * @return {String} App name
     */
    this.getAppName = function() {
        return self._Store.SDKConfig.appName;
    };
    /**
     * Sets the app name
     * @method setAppName
     * @param {String} name App Name
     */
    this.setAppName = function(name) {
        const queued = queueIfNotInitialized(function() {
            self.setAppName(name);
        }, self);

        if (queued) return;

        self._Store.SDKConfig.appName = name;
    };
    /**
     * Gets the app version
     * @method getAppVersion
     * @return {String} App version
     */
    this.getAppVersion = function() {
        return self._Store.SDKConfig.appVersion;
    };
    /**
     * Stops tracking the location of the user
     * @method stopTrackingLocation
     */
    this.stopTrackingLocation = function() {
        self._SessionManager.resetSessionTimer();
        self._Events.stopTracking();
    };
    /**
     * Starts tracking the location of the user
     * @method startTrackingLocation
     * @param {Function} [callback] A callback function that is called when the location is either allowed or rejected by the user. A position object of schema {coords: {latitude: number, longitude: number}} is passed to the callback
     */
    this.startTrackingLocation = function(callback) {
        if (!isFunction(callback)) {
            self.Logger.warning(
                'Warning: Location tracking is triggered, but not including a callback into the `startTrackingLocation` may result in events logged too quickly and not being associated with a location.'
            );
        }

        self._SessionManager.resetSessionTimer();
        self._Events.startTracking(callback);
    };
    /**
     * Sets the position of the user
     * @method setPosition
     * @param {Number} lattitude lattitude digit
     * @param {Number} longitude longitude digit
     */
    this.setPosition = function(lat, lng) {
        const queued = queueIfNotInitialized(function() {
            self.setPosition(lat, lng);
        }, self);

        if (queued) return;

        self._SessionManager.resetSessionTimer();
        if (typeof lat === 'number' && typeof lng === 'number') {
            self._Store.currentPosition = {
                lat: lat,
                lng: lng,
            };
        } else {
            self.Logger.error(
                'Position latitude and/or longitude must both be of type number'
            );
        }
    };
    /**
     * Starts a new session
     * @method startNewSession
     */
    this.startNewSession = function() {
        self._SessionManager.startNewSession();
    };
    /**
     * Ends the current session
     * @method endSession
     */
    this.endSession = function() {
        // Sends true as an over ride vs when endSession is called from the setInterval
        self._SessionManager.endSession(true);
    };

    /**
     * Logs a Base Event to mParticle's servers
     * @param {Object} event Base Event Object
     * @param {Object} [eventOptions] For Event-level Configuration Options
     */
    this.logBaseEvent = function(event, eventOptions) {
        const queued = queueIfNotInitialized(function() {
            self.logBaseEvent(event, eventOptions);
        }, self);

        if (queued) return;

        self._SessionManager.resetSessionTimer();
        if (typeof event.name !== 'string') {
            self.Logger.error(Messages.ErrorMessages.EventNameInvalidType);
            return;
        }

        if (!event.eventType) {
            event.eventType = EventType.Unknown;
        }

        if (!self._Helpers.canLog()) {
            self.Logger.error(Messages.ErrorMessages.LoggingDisabled);
            return;
        }

        self._Events.logEvent(event, eventOptions);
    };
    const logEventInternal = function(
        eventName,
        eventType,
        eventInfo,
        customFlags,
        eventOptions,
        forwardingRuleAttributes?: Record<string, unknown>
    ) {
        const queued = queueIfNotInitialized(function() {
            logEventInternal(
                eventName,
                eventType,
                eventInfo,
                customFlags,
                eventOptions,
                forwardingRuleAttributes
            );
        }, self);

        if (queued) return;

        self._SessionManager.resetSessionTimer();
        if (typeof eventName !== 'string') {
            self.Logger.error(Messages.ErrorMessages.EventNameInvalidType);
            return;
        }

        if (!eventType) {
            eventType = EventType.Unknown;
        }

        if (!self._Helpers.isEventType(eventType)) {
            self.Logger.error(
                'Invalid event type: ' +
                    eventType +
                    ', must be one of: \n' +
                    JSON.stringify(EventType)
            );
            return;
        }

        if (!self._Helpers.canLog()) {
            self.Logger.error(Messages.ErrorMessages.LoggingDisabled);
            return;
        }

        (self._Events.logEvent as (
            event: BaseEvent,
            options?: Dictionary<any>,
            capturedAt?: number,
            ruleAttributes?: Record<string, unknown>
        ) => void)(
            {
                messageType: MessageType.PageEvent,
                name: eventName,
                data: eventInfo,
                eventType: eventType,
                customFlags: customFlags,
            } as BaseEvent,
            eventOptions,
            undefined,
            forwardingRuleAttributes
        );
    };

    /**
     * Logs an event to mParticle's servers
     * @method logEvent
     * @param {String} eventName The name of the event
     * @param {Number} [eventType] The eventType as seen [here](http://docs.mparticle.com/developers/sdk/web/event-tracking#event-type)
     * @param {Object} [eventInfo] Attributes for the event
     * @param {Object} [customFlags] Additional customFlags
     * @param {Object} [eventOptions] For Event-level Configuration Options
     */
    this.logEvent = function(
        eventName,
        eventType,
        eventInfo,
        customFlags,
        eventOptions
    ) {
        logEventInternal(
            eventName,
            eventType,
            eventInfo,
            customFlags,
            eventOptions
        );
    };

    /** @internal */
    this._logEventWithForwardingRuleAttributes = function(
        eventName,
        eventType,
        eventInfo,
        forwardingRuleAttributes,
        customFlags,
        eventOptions
    ) {
        logEventInternal(
            eventName,
            eventType,
            eventInfo,
            customFlags,
            eventOptions,
            forwardingRuleAttributes
        );
    };

    /**
     * Used to log custom errors
     *
     * @method logError
     * @param {String or Object} error The name of the error (string), or an object formed as follows {name: 'exampleName', message: 'exampleMessage', stack: 'exampleStack'}
     * @param {Object} [attrs] Custom attrs to be passed along with the error event; values must be string, number, or boolean
     */
    this.logError = function(error, attrs) {
        const queued = queueIfNotInitialized(function() {
            self.logError(error, attrs);
        }, self);

        if (queued) return;

        self._SessionManager.resetSessionTimer();
        if (!error) {
            return;
        }

        if (typeof error === 'string') {
            error = {
                message: error,
            };
        }

        const data: IErrorLogMessageMinified = {
            m: error.message ? error.message : error as string,
            s: 'Error',
            t: error.stack || null,
        };

        if (attrs) {
            const sanitized = self._Helpers.sanitizeAttributes(attrs, data.m);
            for (const prop in sanitized) {
                data[prop] = sanitized[prop];
            }
        }

        self._Events.logEvent({
            messageType: MessageType.CrashReport,
            name: error.name ? error.name : 'Error',
            eventType: EventType.Other,
            data: data as SDKEventAttrs,
        });
    };
    /**
     * Logs `click` events
     * @method logLink
     * @param {String} selector The selector to add a 'click' event to (ex. #purchase-event)
     * @param {String} [eventName] The name of the event
     * @param {Number} [eventType] The eventType as seen [here](http://docs.mparticle.com/developers/sdk/web/event-tracking#event-type)
     * @param {Object} [eventInfo] Attributes for the event
     */
    this.logLink = function(selector, eventName, eventType, eventInfo) {
        self._Events.addEventHandler(
            'click',
            selector,
            eventName,
            eventInfo,
            eventType
        );
    };
    /**
     * Logs `submit` events
     * @method logForm
     * @param {String} selector The selector to add the event handler to (ex. #search-event)
     * @param {String} [eventName] The name of the event
     * @param {Number} [eventType] The eventType as seen [here](http://docs.mparticle.com/developers/sdk/web/event-tracking#event-type)
     * @param {Object} [eventInfo] Attributes for the event
     */
    this.logForm = function(selector, eventName, eventType, eventInfo) {
        self._Events.addEventHandler(
            'submit',
            selector,
            eventName,
            eventInfo,
            eventType
        );
    };
    /**
     * Logs a page view
     * @method logPageView
     * @param {String} eventName The name of the event. Defaults to 'PageView'.
     * @param {Object} [attrs] Attributes for the event
     * @param {Object} [customFlags] Custom flags for the event
     * @param {Object} [eventOptions] For Event-level Configuration Options
     */
    this.logPageView = function(eventName, attrs, customFlags, eventOptions) {
        const queued = queueIfNotInitialized(function() {
            self.logPageView(eventName, attrs, customFlags, eventOptions);
        }, self);

        if (queued) return;

        self._SessionManager.resetSessionTimer();

        if (self._Helpers.canLog()) {
            if (!Validators.isStringOrNumber(eventName)) {
                eventName = 'PageView';
            }
            if (!attrs) {
                attrs = {
                    hostname: window.location.hostname,
                    title: window.document.title,
                };
            } else if (!isObject(attrs)) {
                self.Logger.error(
                    'The attributes argument must be an object. A ' +
                        typeof attrs +
                        ' was entered. Please correct and retry.'
                );
                return;
            }
            if (customFlags && !isObject(customFlags)) {
                self.Logger.error(
                    'The customFlags argument must be an object. A ' +
                        typeof customFlags +
                        ' was entered. Please correct and retry.'
                );
                return;
            }
        }

        self._Events.logEvent(
            {
                messageType: MessageType.PageView,
                name: eventName,
                data: attrs as SDKEventAttrs,
                eventType: EventType.Unknown,
                customFlags: customFlags,
            },
            eventOptions
        );
    };
    /**
     * Forces an upload of the batch
     * @method upload
     */
    this.upload = function() {
        if (self._Helpers.canLog()) {
            if (self._Store.webviewBridgeEnabled) {
                self._NativeSdkHelpers.sendToNative(
                    Constants.NativeSdkPaths.Upload
                );
            } else {
                self._APIClient?.uploader?.prepareAndUpload(false, false);
            }
        }
    };
    /**
     * Invoke these methods on the mParticle.Consent object.
     * Example: mParticle.Consent.createConsentState()
     *
     * @class mParticle.Consent
     */
    this.Consent = {
        /**
         * Creates a CCPA Opt Out Consent State.
         *
         * @method createCCPAConsent
         * @param {Boolean} optOut true represents a "data sale opt-out", false represents the user declining a "data sale opt-out"
         * @param {Number} timestamp Unix time (likely to be Date.now())
         * @param {String} consentDocument document version or experience that the user may have consented to
         * @param {String} location location where the user gave consent
         * @param {String} hardwareId hardware ID for the device or browser used to give consent. This property exists only to provide additional context and is not used to identify users
         * @return {Object} CCPA Consent State
         */
        createCCPAConsent: self._Consent.createPrivacyConsent,
        /**
         * Creates a GDPR Consent State.
         *
         * @method createGDPRConsent
         * @param {Boolean} consent true represents a "data sale opt-out", false represents the user declining a "data sale opt-out"
         * @param {Number} timestamp Unix time (likely to be Date.now())
         * @param {String} consentDocument document version or experience that the user may have consented to
         * @param {String} location location where the user gave consent
         * @param {String} hardwareId hardware ID for the device or browser used to give consent. This property exists only to provide additional context and is not used to identify users
         * @return {Object} GDPR Consent State
         */
        createGDPRConsent: self._Consent.createPrivacyConsent,
        /**
         * Creates a Consent State Object, which can then be used to set CCPA states, add multiple GDPR states, as well as get and remove these privacy states.
         *
         * @method createConsentState
         * @return {Object} ConsentState object
         */
        createConsentState: self._Consent.createConsentState,
    };
    /**
     * Invoke these methods on the mParticle.eCommerce object.
     * Example: mParticle.eCommerce.createImpresion(...)
     * @class mParticle.eCommerce
     */
    this.eCommerce = {
        /**
         * Sets the currency code
         * @for mParticle.eCommerce
         * @method setCurrencyCode
         * @param {String} code The currency code
         */
        setCurrencyCode: function(code) {
            const queued = queueIfNotInitialized(function() {
                self.eCommerce.setCurrencyCode(code);
            }, self);

            if (queued) return;

            if (typeof code !== 'string') {
                self.Logger.error('Code must be a string');
                return;
            }
            self._SessionManager.resetSessionTimer();
            self._Store.currencyCode = code;
        },
        /**
         * Creates a product
         * @for mParticle.eCommerce
         * @method createProduct
         * @param {String} name product name
         * @param {String} sku product sku
         * @param {Number} price product price
         * @param {Number} [quantity] product quantity. If blank, defaults to 1.
         * @param {String} [variant] product variant
         * @param {String} [category] product category
         * @param {String} [brand] product brand
         * @param {Number} [position] product position
         * @param {String} [coupon] product coupon
         * @param {Object} [attributes] product attributes
         */
        createProduct: function(
            name,
            sku,
            price,
            quantity,
            variant,
            category,
            brand,
            position,
            coupon,
            attributes
        ) {
            return self._Ecommerce.createProduct(
                name,
                sku,
                price,
                quantity,
                variant,
                category,
                brand,
                position,
                coupon,
                attributes
            );
        },
        /**
         * Creates a promotion
         * @for mParticle.eCommerce
         * @method createPromotion
         * @param {String} id a unique promotion id
         * @param {String} [creative] promotion creative
         * @param {String} [name] promotion name
         * @param {Number} [position] promotion position
         */
        createPromotion: function(id, creative, name, position) {
            return self._Ecommerce.createPromotion(
                id,
                creative,
                name,
                position
            );
        },
        /**
         * Creates a product impression
         * @for mParticle.eCommerce
         * @method createImpression
         * @param {String} name impression name
         * @param {Object} product the product for which an impression is being created
         */
        createImpression: function(name, product) {
            return self._Ecommerce.createImpression(name, product);
        },
        /**
         * Creates a transaction attributes object to be used with a checkout
         * @for mParticle.eCommerce
         * @method createTransactionAttributes
         * @param {String or Number} id a unique transaction id
         * @param {String} [affiliation] affilliation
         * @param {String} [couponCode] the coupon code for which you are creating transaction attributes
         * @param {Number} [revenue] total revenue for the product being purchased
         * @param {String} [shipping] the shipping method
         * @param {Number} [tax] the tax amount
         */
        createTransactionAttributes: function(
            id,
            affiliation,
            couponCode,
            revenue,
            shipping,
            tax
        ) {
            return self._Ecommerce.createTransactionAttributes(
                id,
                affiliation,
                couponCode,
                revenue,
                shipping,
                tax
            );
        },
        /**
         * Logs a product action
         * @for mParticle.eCommerce
         * @method logProductAction
         * @param {Number} productActionType product action type as found [here](https://github.com/mParticle/mparticle-sdk-javascript/blob/master-v2/src/types.js#L206-L218)
         * @param {Object} product the product for which you are creating the product action
         * @param {Object} [attrs] attributes related to the product action
         * @param {Object} [customFlags] Custom flags for the event
         * @param {Object} [transactionAttributes] Transaction Attributes for the event
         * @param {Object} [eventOptions] For Event-level Configuration Options
         */
        logProductAction: function(
            productActionType,
            product,
            attrs,
            customFlags,
            transactionAttributes,
            eventOptions
        ) {
            const queued = queueIfNotInitialized(function() {
                self.eCommerce.logProductAction(
                    productActionType,
                    product,
                    attrs,
                    customFlags,
                    transactionAttributes,
                    eventOptions
                );
            }, self);

            if (queued) return;

            self._SessionManager.resetSessionTimer();
            self._Events.logProductActionEvent(
                productActionType,
                product,
                attrs,
                customFlags,
                transactionAttributes,
                eventOptions
            );
        },
        /**
         * Logs a product purchase
         * @for mParticle.eCommerce
         * @method logPurchase
         * @param {Object} transactionAttributes transactionAttributes object
         * @param {Object} product the product being purchased
         * @param {Boolean} [clearCart] boolean to clear the cart after logging or not. Defaults to false
         * @param {Object} [attrs] other attributes related to the product purchase
         * @param {Object} [customFlags] Custom flags for the event
         * @deprecated Use `logProductAction` with `ProductActionType.Purchase` instead.
         */
        logPurchase: function(
            transactionAttributes,
            product,
            clearCart,
            attrs,
            customFlags
        ) {
            logDeprecatedMethodUsage(
                {
                    methodName: 'mParticle.logPurchase',
                    warningMessage: 'mParticle.logPurchase is deprecated, please use mParticle.logProductAction with ProductActionType.Purchase instead',
                },
                self.Logger,
                self._ErrorReportingDispatcher
            );
            if (!self._Store.isInitialized) {
                self.ready(function() {
                    self.eCommerce.logPurchase(
                        transactionAttributes,
                        product,
                        clearCart,
                        attrs,
                        customFlags
                    );
                });
                return;
            }
            if (!transactionAttributes || !product) {
                self.Logger.error(Messages.ErrorMessages.BadLogPurchase);
                return;
            }
            self._SessionManager.resetSessionTimer();
            self._Events.logPurchaseEvent(
                transactionAttributes,
                product,
                attrs,
                customFlags
            );
        },
        /**
         * Logs a product promotion
         * @for mParticle.eCommerce
         * @method logPromotion
         * @param {Number} type the promotion type as found [here](https://github.com/mParticle/mparticle-sdk-javascript/blob/master-v2/src/types.js#L275-L279)
         * @param {Object} promotion promotion object
         * @param {Object} [attrs] boolean to clear the cart after logging or not
         * @param {Object} [customFlags] Custom flags for the event
         * @param {Object} [eventOptions] For Event-level Configuration Options
         */
        logPromotion: function(
            type,
            promotion,
            attrs,
            customFlags,
            eventOptions
        ) {
            const queued = queueIfNotInitialized(function() {
                self.eCommerce.logPromotion(
                    type,
                    promotion,
                    attrs,
                    customFlags,
                    eventOptions
                );
            }, self);

            if (queued) return;

            self._SessionManager.resetSessionTimer();
            self._Events.logPromotionEvent(
                type,
                promotion,
                attrs,
                customFlags,
                eventOptions
            );
        },
        /**
         * Logs a product impression
         * @for mParticle.eCommerce
         * @method logImpression
         * @param {Object} impression product impression object
         * @param {Object} attrs attributes related to the impression log
         * @param {Object} [customFlags] Custom flags for the event
         * @param {Object} [eventOptions] For Event-level Configuration Options
         */
        logImpression: function(impression, attrs, customFlags, eventOptions) {
            const queued = queueIfNotInitialized(function() {
                self.eCommerce.logImpression(
                    impression,
                    attrs,
                    customFlags,
                    eventOptions
                );
            }, self);

            if (queued) return;

            self._SessionManager.resetSessionTimer();
            self._Events.logImpressionEvent(
                impression,
                attrs,
                customFlags,
                eventOptions
            );
        },
        expandCommerceEvent: function(event) {
            return self._Ecommerce.expandCommerceEvent(event);
        },
    };
    /**
     * Sets a session attribute
     * @method setSessionAttribute
     * @param {String} key key for session attribute
     * @param {String or Number} value value for session attribute
     */
    this.setSessionAttribute = function(key, value) {
        const skipQueue = isNoFunctionalWithoutId(self);

        if (!skipQueue) {
            const queued = queueIfNotInitialized(function() {
                self.setSessionAttribute(key, value);
            }, self);
            if (queued) return;
        }

        // Logs to cookie
        // And logs to in-memory object
        // Example: mParticle.setSessionAttribute('location', '33431');
        if (self._Helpers.canLog()) {
            if (!Validators.isValidAttributeValue(value)) {
                self.Logger.error(Messages.ErrorMessages.BadAttribute);
                return;
            }

            if (!Validators.isValidKeyValue(key)) {
                self.Logger.error(Messages.ErrorMessages.BadKey);
                return;
            }

            if (self._Store.webviewBridgeEnabled) {
                self._NativeSdkHelpers.sendToNative(
                    Constants.NativeSdkPaths.SetSessionAttribute,
                    JSON.stringify({ key: key, value: value })
                );
            } else {
                const existingProp = findKeyInObject(
                    self._Store.sessionAttributes,
                    key
                );

                if (existingProp) {
                    key = existingProp;
                }

                self._Store.sessionAttributes[key] = value;
                self._Persistence.update();

                self._Forwarders.applyToForwarders('setSessionAttribute', [
                    key,
                    value,
                ]);
            }
        }
    };
    /**
     * Set opt out of logging
     * @method setOptOut
     * @param {Boolean} isOptingOut boolean to opt out or not. When set to true, opt out of logging.
     */
    this.setOptOut = function(isOptingOut: boolean) {
        const queued = queueIfNotInitialized(function() {
            self.setOptOut(isOptingOut);
        }, self);

        if (queued) return;

        self._SessionManager.resetSessionTimer();
        self._Store.isEnabled = !isOptingOut;

        if (isOptingOut) {
            if (self._ButtonTracker) {
                self._ButtonTracker.clearPending();
            }
            self._RoktManager.discardCheckoutIntents();
        } else if (self._Helpers.canLog()) {
            const currentUser = self.Identity.getCurrentUser();
            (self._Store as any)._inSetOptOut = true;
            try {
                self._Forwarders.initForwarders(
                    currentUser
                        ? currentUser.getUserIdentities().userIdentities
                        : {},
                    self._APIClient.prepareForwardingStats
                );
            } finally {
                delete (self._Store as any)._inSetOptOut;
            }
        }

        self._Events.logOptOut();
        self._Persistence.update();

        const targetForwarders: ConfiguredKit[] = [];
        const activeForwarders = self._Store.activeForwarders || [];
        const seenForwarders =
            typeof Set === 'function'
                ? new Set<ConfiguredKit>(activeForwarders)
                : null;
        const activeSet =
            typeof Set === 'function'
                ? new Set<ConfiguredKit>(activeForwarders)
                : null;
        activeForwarders.forEach(function(forwarder) {
            targetForwarders.push(forwarder);
        });
        if (self._Store.configuredForwarders) {
            self._Store.configuredForwarders.forEach(function(forwarder) {
                if (
                    !forwarder.initialized ||
                    (seenForwarders
                        ? seenForwarders.has(forwarder)
                        : targetForwarders.indexOf(forwarder) !== -1)
                ) {
                    return;
                }
                if (isOptingOut) {
                    if (seenForwarders) {
                        seenForwarders.add(forwarder);
                    }
                    targetForwarders.push(forwarder);
                } else {
                    const f = forwarder as any;
                    if (
                        (f._optedOutBySdk || f._pendingOptOutRestore) &&
                        typeof forwarder.setOptOut === 'function'
                    ) {
                        if (seenForwarders) {
                            seenForwarders.add(forwarder);
                        }
                        targetForwarders.push(forwarder);
                    }
                }
            });
        }
        if (targetForwarders.length) {
            targetForwarders.forEach(function(forwarder) {
                if (self._Store.isEnabled !== !isOptingOut) {
                    return;
                }
                const user = self.Identity.getCurrentUser();
                const wasActive = activeSet
                    ? activeSet.has(forwarder)
                    : activeForwarders.indexOf(forwarder) !== -1;
                if (!isOptingOut && !wasActive) {
                    if (!isForwarderEnabled(self, forwarder, user)) {
                        return;
                    }
                }
                if (!isOptingOut) {
                    const f = forwarder as any;
                    delete f._pendingOptOutRestore;
                    delete f._optedOutBySdk;
                }
                applyForwarderOptOut(self, forwarder, user, isOptingOut);
            });
        }
        if (self._RoktManager) {
            self._RoktManager._onOptOut(
                isOptingOut,
                targetForwarders.indexOf(self._RoktManager.kit as any) === -1
            );
        }
    };
    /**
     * Set or remove the integration attributes for a given integration ID.
     * Integration attributes are keys and values specific to a given integration. For example,
     * many integrations have their own internal user/device ID. mParticle will store integration attributes
     * for a given device, and will be able to use these values for server-to-server communication to services.
     * This is often useful when used in combination with a server-to-server feed, allowing the feed to be enriched
     * with the necessary integration attributes to be properly forwarded to the given integration.
     * @method setIntegrationAttribute
     * @param {Number} integrationId mParticle integration ID
     * @param {Object} attrs a map of attributes that will replace any current attributes. The keys are predefined by mParticle.
     * Please consult with the mParticle docs or your solutions consultant for the correct value. You may
     * also pass a null or empty map here to remove all of the attributes.
     */
    this.setIntegrationAttribute = function(integrationId, attrs) {
        const queued = queueIfNotInitialized(function() {
            self.setIntegrationAttribute(integrationId, attrs);
        }, self);

        if (queued) return;

        if (typeof integrationId !== 'number') {
            self.Logger.error('integrationId must be a number');
            return;
        }
        if (attrs === null) {
            self._Store.integrationAttributes[integrationId] = {};
        } else if (isObject(attrs)) {
            if (Object.keys(attrs).length === 0) {
                self._Store.integrationAttributes[integrationId] = {};
            } else {
                for (const key in attrs) {
                    if (typeof key === 'string') {
                        if (typeof attrs[key] === 'string') {
                            if (
                                isObject(
                                    self._Store.integrationAttributes[
                                        integrationId
                                    ]
                                )
                            ) {
                                self._Store.integrationAttributes[
                                    integrationId
                                ][key] = attrs[key];
                            } else {
                                self._Store.integrationAttributes[
                                    integrationId
                                ] = {};
                                self._Store.integrationAttributes[
                                    integrationId
                                ][key] = attrs[key];
                            }
                        } else {
                            self.Logger.error(
                                'Values for integration attributes must be strings. You entered a ' +
                                    typeof attrs[key]
                            );
                            continue;
                        }
                    } else {
                        self.Logger.error(
                            'Keys must be strings, you entered a ' + typeof key
                        );
                        continue;
                    }
                }
            }
        } else {
            self.Logger.error(
                'Attrs must be an object with keys and values. You entered a ' +
                    typeof attrs
            );
            return;
        }
        recordRoktSessionId(self, integrationId, attrs);
        self._Persistence.update();
    };
    /**
     * Get integration attributes for a given integration ID.
     * @method getIntegrationAttributes
     * @param {Number} integrationId mParticle integration ID
     * @return {Object} an object map of the integrationId's attributes
     */
    this.getIntegrationAttributes = function(integrationId) {
        if (self._Store.integrationAttributes[integrationId]) {
            return self._Store.integrationAttributes[integrationId];
        } else {
            return {};
        }
    };
    // Used by our forwarders
    this.addForwarder = function(forwarder) {
        recordManagedForwarder(forwarder);
        self._preInit.forwarderConstructors.push(forwarder);
    };
    this.configurePixel = function(settings) {
        self._Forwarders.configurePixel(settings);
    };
    this._getActiveForwarders = function() {
        return self._Store.activeForwarders;
    };
    this._getIntegrationDelays = function() {
        return self._preInit.integrationDelays;
    };
    /*
        An integration delay is a workaround that prevents events from being sent when it is necessary to do so.
        Some server side integrations require a client side value to be included in the payload to successfully 
        forward.  This value can only be pulled from the client side partner SDK.

        During the kit initialization, the kit:
        * sets an integration delay to `true`
        * grabs the required value from the partner SDK,
        * sets it via `setIntegrationAttribute`
        * sets the integration delay to `false`

        The core SDK can then read via `isDelayedByIntegration` to no longer delay sending events.

        This integration attribute is now on the batch payload for the server side to read.

        If there is no delay, then the events sent before an integration attribute is included would not
        be forwarded successfully server side.
    */
    this._setIntegrationDelay = function(module, shouldDelayIntegration) {
        self._preInit.integrationDelays[module] = shouldDelayIntegration;

        // If the integration delay is set to true, no further action needed
        if (shouldDelayIntegration === true) {
            return;
        }
        // If the integration delay is set to false, check to see if there are any
        // other integration delays set to true.  It not, process the queued events/.

        const integrationDelaysKeys = Object.keys(
            self._preInit.integrationDelays
        );

        if (integrationDelaysKeys.length === 0) {
            return;
        }

        const hasIntegrationDelays = integrationDelaysKeys.some(function(
            integration
        ) {
            return self._preInit.integrationDelays[integration] === true;
        });

        if (!hasIntegrationDelays) {
            self._APIClient.processQueuedEvents();
        }
    };

    // Internal use only. Used by our wrapper SDKs to identify themselves during initialization.
    this._setWrapperSDKInfo = function(name, version) {
        const queued = queueIfNotInitialized(function() {
            self._setWrapperSDKInfo(name, version);
        }, self);

        if (queued) return;

        if (
            self._Store.wrapperSDKInfo === undefined ||
            !self._Store.wrapperSDKInfo.isInfoSet
        ) {
            self._Store.wrapperSDKInfo = {
                name: name,
                version: version,
                isInfoSet: true,
            };
        }
    };

    this._registerErrorReportingService = function(service: IErrorReportingService) {
        self._ErrorReportingDispatcher.register(service);
    };

    this._registerLoggingService = function(service: ILoggingService) {
        self._LoggingDispatcher.register(service);
    };

    const launcherInstanceGuidKey = Constants.Rokt.LauncherInstanceGuidKey;
    this.setLauncherInstanceGuid = function() {
        if (!window[launcherInstanceGuidKey] 
            || typeof window[launcherInstanceGuidKey] !== 'string') {
            window[launcherInstanceGuidKey] = generateUniqueId();
        }
    };

    this.getLauncherInstanceGuid = function() {
        return window[launcherInstanceGuidKey];
    };

    this.captureTiming = function(metricsName) {
        if (typeof window !== 'undefined' && window.performance?.mark) {
            window.performance.mark(metricsName);
        }
    }
}

const BUTTON_TRACKING_OWNER_KEY = '__mpBtnInitOwner__';

type WindowWithButtonTrackingOwner = Window & {
    [BUTTON_TRACKING_OWNER_KEY]?: Dictionary<IMParticleWebSDKInstance>;
};

let bundleInitializedInstances: Dictionary<
    IMParticleWebSDKInstance
> = Object.create(null);

function hasOtherInitializedWindowManager(
    mpInstance: IMParticleWebSDKInstance
): boolean {
    if (typeof window === 'undefined' || !window.mParticle) {
        return false;
    }
    const instances = (window.mParticle as any)._instances;
    if (!instances || typeof instances !== 'object') {
        const store = window.mParticle.Store as any;
        return Boolean(
            store && store !== mpInstance._Store && store.SDKConfig
        );
    }
    if (instances[mpInstance._instanceName] === mpInstance) {
        return false;
    }
    return Object.keys(instances).some(name => {
        const candidate = instances[name];
        return Boolean(
            candidate && candidate !== mpInstance && candidate._Store
        );
    });
}

function recordButtonTrackingInitOwner(
    mpInstance: IMParticleWebSDKInstance
): void {
    if (hasOtherInitializedWindowManager(mpInstance)) {
        return;
    }
    bundleInitializedInstances[mpInstance._instanceName] = mpInstance;
    if (typeof window !== 'undefined') {
        (window as WindowWithButtonTrackingOwner)[
            BUTTON_TRACKING_OWNER_KEY
        ] = bundleInitializedInstances;
    }
}

function clearButtonTrackingInitOwner(
    mpInstance?: IMParticleWebSDKInstance
): void {
    if (mpInstance) {
        if (
            bundleInitializedInstances[mpInstance._instanceName] === mpInstance
        ) {
            delete bundleInitializedInstances[mpInstance._instanceName];
        }
        if (
            typeof window !== 'undefined' &&
            (window as WindowWithButtonTrackingOwner)[
                BUTTON_TRACKING_OWNER_KEY
            ] === bundleInitializedInstances &&
            Object.keys(bundleInitializedInstances).length === 0
        ) {
            delete (window as WindowWithButtonTrackingOwner)[
                BUTTON_TRACKING_OWNER_KEY
            ];
        }
        return;
    }
    bundleInitializedInstances = Object.create(null);
    if (typeof window !== 'undefined') {
        delete (window as WindowWithButtonTrackingOwner)[
            BUTTON_TRACKING_OWNER_KEY
        ];
    }
}

function isActiveWindowInstance(
    mpInstance: IMParticleWebSDKInstance
): boolean {
    if (typeof window === 'undefined') {
        return true;
    }
    if (hasOtherInitializedWindowManager(mpInstance)) {
        return false;
    }
    const owner = (window as WindowWithButtonTrackingOwner)[
        BUTTON_TRACKING_OWNER_KEY
    ];
    if (!owner || typeof owner !== 'object') {
        return false;
    }
    return (
        owner === bundleInitializedInstances &&
        owner[mpInstance._instanceName] === mpInstance
    );
}

// Builds the button tracker from its registered module when a tracking flag
// is on. A missing module, or one that throws, turns both flags off.
function buildButtonTracker(mpInstance: IMParticleWebSDKInstance): void {
    const { getFeatureFlag } = mpInstance._Helpers;
    const { AutoButtonTracking, AutoLinkTracking } = Constants.FeatureFlags;
    if (!(getFeatureFlag(AutoButtonTracking) || getFeatureFlag(AutoLinkTracking))) {
        return;
    }
    try {
        // Checked before reusing a tracker: a reset that throws removes the
        // module but leaves the tracker an earlier init built.
        const buttonTracking = getSDKModule(SDKModuleNames.ButtonTracking);
        if (!buttonTracking) {
            throw new Error(
                getSDKModuleRejection(SDKModuleNames.ButtonTracking) || 'no module'
            );
        }
        if (!mpInstance._ButtonTracker) {
            mpInstance._ButtonTracker = buttonTracking.createTracker(mpInstance);
        }
    } catch (error) {
        turnButtonTrackingOff(mpInstance, error);
    }
}

// Leaves the page as the full SDK leaves it with both tracking flags off:
// no tracker, and no checkout intent for the Rokt kit to wait on.
function turnButtonTrackingOff(
    mpInstance: IMParticleWebSDKInstance,
    error: unknown
): void {
    const { flags } = mpInstance._Store.SDKConfig;
    flags[Constants.FeatureFlags.AutoButtonTracking] = false;
    flags[Constants.FeatureFlags.AutoLinkTracking] = false;
    mpInstance._ButtonTracker = undefined;
    const message = 'Button tracking off: ' + getErrorMessage(error);
    mpInstance.Logger.warning(message);
    mpInstance._ErrorReportingDispatcher.report({
        message,
        code: ErrorCodes.BUTTON_TRACKING_OFF,
        severity: WSDKErrorSeverity.WARNING,
    });
    if (isActiveWindowInstance(mpInstance)) {
        resetButtonTrackingModule();
    }
}

// Some (server) config settings need to be returned before they are set on SDKConfig in a self hosted environment
function completeSDKInitialization(apiKey, config, mpInstance) {
    const kitBlocker = createKitBlocker(config, mpInstance);
    const { getFeatureFlag } = mpInstance._Helpers;
    const {
        AutoLogPageView,
        AutoButtonTracking,
        AutoLinkTracking,
    } = Constants.FeatureFlags;

    mpInstance._APIClient?.cancelIntegrationDelayTimer();
    // Destroy previous batch uploader to prevent leaked timers and event listeners
    if (mpInstance._APIClient?.uploader) {
        mpInstance._APIClient.uploader.destroy();
    }

    mpInstance._APIClient = new APIClient(mpInstance, kitBlocker);
    mpInstance._Forwarders = new Forwarders(mpInstance, kitBlocker);
    mpInstance._Store.processConfig(config);

    // Button tracking is a module. Build its tracker before anything reads
    // the tracking flags, so a missing module turns them off first.
    if (!mpInstance._Store.webviewBridgeEnabled) {
        buildButtonTracker(mpInstance);
    }

    mpInstance._Identity.idCache = createIdentityCache(mpInstance);
    removeExpiredIdentityCacheDates(mpInstance._Identity.idCache);

    // Web View Bridge is used for cases where the Web SDK is loaded within an iOS or Android device's
    // Web View.  The Web SDK simply acts as a passthrough to the mParticle Native SDK.  It is not
    // responsible for sending events directly to mParticle's servers.  The Web SDK will not initialize
    // persistence or Identity directly.
    if (mpInstance._Store.webviewBridgeEnabled) {
        mpInstance._NativeSdkHelpers.initializeSessionAttributes(apiKey);
        // Button tracking never runs as a native passthrough.
        if (isActiveWindowInstance(mpInstance)) {
            resetButtonTrackingModule();
        }
        mpInstance._RoktManager.setAutoButtonClicksForwarded(false);
        mpInstance._RoktManager.setAutoLinkClicksForwarded(false);
        mpInstance._RoktManager._detach();
    } else {
        // Main SDK initialization flow

        // Load any settings/identities/attributes from cookie or localStorage
        mpInstance._Persistence.initializeStorage();
        mpInstance._Store.syncPersistenceData();
        applyRestrictionAfterConfiguration(mpInstance);

        // Set up user identitiy variables for later use
        const currentUser = mpInstance.Identity.getCurrentUser();
        const currentUserMPID = currentUser ? currentUser.getMPID() : null;
        const currentUserIdentities = currentUser
            ? currentUser.getUserIdentities().userIdentities
            : {};

        mpInstance._Store.SDKConfig.identifyRequest = mpInstance._Store.hasInvalidIdentifyRequest()
            ? { userIdentities: currentUserIdentities }
            : mpInstance._Store.SDKConfig.identifyRequest;

        if (getFeatureFlag(ReportBatching)) {
            mpInstance._ForwardingStatsUploader.startForwardingStatsTimer();
        }
        // https://go.mparticle.com/work/SQDSDKS-7639
        if (isIntegrationCaptureEnabled(getFeatureFlag)) {
            const integrationSpecificIds = getFeatureFlag(CaptureIntegrationSpecificIds) as boolean;
            const integrationSpecificIdsV2 = getFeatureFlag(CaptureIntegrationSpecificIdsV2) as string;
            let captureMode: valueof<typeof CaptureIntegrationSpecificIdsV2Modes> | undefined;
            if (integrationSpecificIds || integrationSpecificIdsV2 === CaptureIntegrationSpecificIdsV2Modes.All) {
                captureMode = 'all';
            } else if (integrationSpecificIdsV2 === CaptureIntegrationSpecificIdsV2Modes.RoktOnly) {
                captureMode = 'roktonly';
            }
            mpInstance._IntegrationCapture = new IntegrationCapture(captureMode);
            mpInstance._IntegrationCapture.capture();
        }

        // Configure Rokt Manager with user and filtered user
        const roktConfig: IKitConfigs = parseConfig(config, 'Rokt', 181);
        if (roktConfig) {
            const accountId = roktConfig.settings?.accountId;
            mpInstance._Store.setRoktAccountId(accountId);
            const createRoktFilteredUser = (mpid: MPID) =>
                filteredMparticleUser(mpid, roktConfig, mpInstance, kitBlocker);
            const roktOptions: IRoktOptions = {
                sandbox: config?.isDevelopmentMode,
                launcherOptions: config?.launcherOptions,
                domain: config?.domain,
            };
            // https://go.mparticle.com/work/SQDSDKS-7339
            mpInstance._RoktManager.init(
                roktConfig,
                createRoktFilteredUser(currentUserMPID),
                mpInstance.Identity,
                mpInstance._Store,
                mpInstance.Logger,
                roktOptions,
                mpInstance.captureTiming,
                mpInstance._ErrorReportingDispatcher,
                mpInstance._LoggingDispatcher,
                mpInstance._IntegrationCapture,
                createRoktFilteredUser,
            );
        } else {
            mpInstance._RoktManager._detach();
        }

        // Checkout intent comes from the shopper's clicks, so it goes to the
        // Rokt kit only when that kit receives them. Set before
        // processForwarders: the kit can read it during this init, from its own
        // init or from a returning shopper's landing page view.
        const logButtons = !!getFeatureFlag(AutoButtonTracking);
        const logLinks = !!getFeatureFlag(AutoLinkTracking);
        // With link tracking on, a click logged as Auto Link Click feeds intent
        // only when the kit also receives those events; button clicks still do.
        const buttonClickBlocker = roktConfig
            ? getButtonClickBlocker(roktConfig, kitBlocker)
            : undefined;
        const linkClickBlocker =
            roktConfig && logLinks
                ? getButtonClickBlocker(roktConfig, kitBlocker, true)
                : undefined;
        if (logButtons && (buttonClickBlocker || linkClickBlocker)) {
            mpInstance.Logger.warning(
                buttonClickBlocker
                    ? `Checkout intent is off: the ${buttonClickBlocker} keeps some or all Auto Button Click events from the Rokt kit.`
                    : `Checkout intent skips link clicks: the ${linkClickBlocker} keeps some or all Auto Link Click events from the Rokt kit.`
            );
        }
        mpInstance._RoktManager.setAutoButtonClicksForwarded(
            !!roktConfig && !buttonClickBlocker
        );
        mpInstance._RoktManager.setAutoLinkClicksForwarded(
            !!roktConfig && !linkClickBlocker
        );

        mpInstance._Forwarders.processForwarders(
            config,
            mpInstance._APIClient.prepareForwardingStats
        );
        mpInstance._Forwarders.processPixelConfigs(config);

        // Checks if session is created, resumed, or needs to be ended
        // Logs a session start or session end event accordingly
        mpInstance._SessionManager.initialize();
        mpInstance._Events.logAST();

        // Note: APV state (the active tracker and the initial-page-view flag) is
        // window-scoped and assumes a single active SDK instance. Multiple-instance
        // support is out of scope.
        if (getFeatureFlag(AutoLogPageView)) {
            if (!mpInstance._PageViewTracker) {
                mpInstance.Logger.verbose(
                    'mParticle APV: [sdk-init] creating new PageViewTracker for this instance'
                );
                mpInstance._PageViewTracker = new PageViewTracker(mpInstance, {
                    isAutoPageView: true,
                });
            }

            // The initial page view fires once per hard page load, not once per
            // init(): the window flag survives the module re-evaluation Next.js
            // performs on every SPA navigation, so repeated init() calls from SPA
            // re-renders don't fire duplicate logPageView() events.
            if (hasInitialPageViewFired()) {
                mpInstance.Logger.verbose(
                    'mParticle APV: [sdk-init] initial page view already logged this page load, skipping'
                );
            } else {
                markInitialPageViewFired();
                mpInstance._Events.logPageView({ isAutoPageView: true });
            }

            mpInstance._PageViewTracker.init();
        } else if (mpInstance._PageViewTracker) {
            // AutoLogPageView was disabled on re-init: tear down the active tracker
            // so it stops listening. Re-created if the flag is re-enabled later.
            mpInstance._PageViewTracker.teardown();
        }

        if (isActiveWindowInstance(mpInstance)) {
            if ((logButtons || logLinks) && mpInstance._ButtonTracker) {
                try {
                    mpInstance._ButtonTracker.init({
                        hasRoktKit: !!roktConfig,
                        logButtons,
                        logLinks,
                    });
                } catch (error) {
                    turnButtonTrackingOff(mpInstance, error);
                }
            } else {
                // Also retires a tracker left by an earlier bundle load. Like APV,
                // this assumes a single active SDK instance.
                resetButtonTrackingModule();
            }
        }

        processIdentityCallback(
            mpInstance,
            currentUser,
            currentUserMPID,
            currentUserIdentities
        );
    }

    // We will continue to clear out the ready queue as part of the initial init flow
    // if an identify request is unnecessary, such as if there is an existing session
    if (
        (mpInstance._Store.mpid && !mpInstance._Store.identifyCalled) ||
        mpInstance._Store.webviewBridgeEnabled
    ) {
        mpInstance._Store.isInitialized = true;

        // Sync $NoTargeting user attribute on re-init when no identity call is made
        // if for some reason there was a change in boolean between init calls
        mpInstance._CookieConsentManager?.syncNoTargetingAttribute(
            mpInstance.Identity.getCurrentUser()
        );

        mpInstance._preInit.readyQueue = processReadyQueue(
            mpInstance._preInit.readyQueue,
            mpInstance.Logger
        );
    }

    // For noFunctional sessions with no identity, drain any pre-init ready callbacks
    // that were queued before _CookieConsentManager was available to evaluate the condition.
    mpInstance.processQueueOnNoFunctional?.();

    // https://go.mparticle.com/work/SQDSDKS-6040
    if (mpInstance._Store.isFirstRun) {
        mpInstance._Store.isFirstRun = false;
    }
}

// https://go.mparticle.com/work/SQDSDKS-7061
function createKitBlocker(config, mpInstance) {
    let kitBlocker;
    let dataPlanForKitBlocker;
    let kitBlockError;
    let kitBlockOptions;

    /*  There are three ways a data plan object for blocking can be passed to the SDK:
            1. Manually via config.dataPlanOptions (this takes priority)
            If not passed in manually, we user the server provided via either
            2. Snippet via /mparticle.js endpoint (config.dataPlan.document)
            3. Self hosting via /config endpoint (config.dataPlanResult)
    */

    if (config.dataPlanOptions) {
        mpInstance.Logger.verbose('Customer provided data plan found');
        kitBlockOptions = config.dataPlanOptions;

        dataPlanForKitBlocker = {
            document: {
                dtpn: {
                    vers: kitBlockOptions.dataPlanVersion,
                    blok: {
                        ev: kitBlockOptions.blockEvents,
                        ea: kitBlockOptions.blockEventAttributes,
                        ua: kitBlockOptions.blockUserAttributes,
                        id: kitBlockOptions.blockUserIdentities,
                    },
                },
            },
        };
    }

    if (!dataPlanForKitBlocker) {
        // config.dataPlan.document returns on /mparticle.js endpoint
        if (config.dataPlan && config.dataPlan.document) {
            if (config.dataPlan.document.error_message) {
                kitBlockError = config.dataPlan.document.error_message;
            } else {
                mpInstance.Logger.verbose('Data plan found from mParticle.js');
                dataPlanForKitBlocker = config.dataPlan;
            }
        }
        // config.dataPlanResult returns on /config endpoint
        else if (config.dataPlanResult) {
            if (config.dataPlanResult.error_message) {
                kitBlockError = config.dataPlanResult.error_message;
            } else {
                mpInstance.Logger.verbose('Data plan found from /config');
                dataPlanForKitBlocker = { document: config.dataPlanResult };
            }
        }
    }

    if (kitBlockError) {
        mpInstance.Logger.error(kitBlockError);
    }

    if (dataPlanForKitBlocker) {
        kitBlocker = new KitBlocker(dataPlanForKitBlocker, mpInstance);
    }

    return kitBlocker;
}

function createIdentityCache(mpInstance) {
    // Identity expects mpInstance._Identity.idCache to always exist. DisabledVault
    // ensures no identity response data is written to localStorage when noFunctional is true
    if (mpInstance._CookieConsentManager?.getNoFunctional()) {
        return new DisabledVault(`${mpInstance._Store.storageName}-id-cache`);
    }
    
    return new LocalStorageVault(`${mpInstance._Store.storageName}-id-cache`);
}

function runPreConfigFetchInitialization(mpInstance, apiKey, config) {
    mpInstance.Logger = new Logger(config);
    mpInstance._ErrorReportingDispatcher.logger = mpInstance.Logger;
    mpInstance._LoggingDispatcher.logger = mpInstance.Logger;
    takeSDKModuleWarnings().forEach(warning => mpInstance.Logger.warning(warning));
    const previousApiKey = mpInstance._Store?.devToken;
    mpInstance._Store = new Store(config, mpInstance, apiKey);
    if (
        previousApiKey !== undefined &&
        previousApiKey !== mpInstance._Store.devToken
    ) {
        forgetRoktSessionIds(mpInstance);
    }
    window.mParticle.Store = mpInstance._Store;
    recordButtonTrackingInitOwner(mpInstance);
    // Button tracking stops until this init's config decides whether it runs.
    if (isActiveWindowInstance(mpInstance)) {
        resetButtonTrackingModule();
    }
    mpInstance.Logger.verbose(StartingInitialization);

    // Initialize CookieConsentManager with privacy flags from launcherOptions
    mpInstance._CookieConsentManager = new CookieConsentManager(
        normalizeRoktLauncherOptions(config?.launcherOptions)
    );
    // Page and derived flag changes after initialization reach storage and identity.
    mpInstance._CookieConsentManager.setChangeListener(previous =>
        applyPrivacyFlagChange(mpInstance, previous)
    );
    // Bound after the listener, so page flags queued before load, and page
    // flags kept across a re-initialization, apply like any other page change.
    // The snippet queue is shared by every instance, but mParticle.Rokt calls
    // belong to the default instance, so only it takes the queued setter calls.
    mpInstance._RoktManager._bindCookieConsentManager(
        mpInstance._CookieConsentManager,
        mpInstance._instanceName === Constants.DefaultInstance
            ? mpInstance._preInit.readyQueue
            : [],
        mpInstance._Store
    );

    // Check to see if localStorage is available before main configuration runs
    // since we will need this for the current implementation of user persistence
    // TODO: Refactor this when we refactor User Identity Persistence
    try {
        mpInstance._Store.isLocalStorageAvailable = mpInstance._Persistence.determineLocalStorageAvailability(
            window.localStorage
        );
    } catch (e) {
        mpInstance.Logger.warning(
            'localStorage is not available, using cookies if available'
        );
        mpInstance._Store.isLocalStorageAvailable = false;
    }
}

function processIdentityCallback(
    mpInstance,
    currentUser,
    currentUserMPID,
    currentUserIdentities
) {
    // https://go.mparticle.com/work/SQDSDKS-6323
    // Call mParticle._Store.SDKConfig.identityCallback when identify was not called
    // due to a reload or a sessionId already existing
    // Any identity callback should always be ran regardless if an identity call
    // is made
    if (
        !mpInstance._Store.identifyCalled &&
        mpInstance._Store.SDKConfig.identityCallback &&
        currentUser &&
        currentUserMPID
    ) {
        mpInstance._Store.SDKConfig.identityCallback({
            httpCode: HTTPCodes.activeSession,
            getUser: function() {
                return mpInstance._Identity.mParticleUser(currentUserMPID);
            },
            getPreviousUser: function() {
                const users = mpInstance.Identity.getUsers();
                let mostRecentUser = users.shift();
                const mostRecentUserMPID = mostRecentUser.getMPID();
                if (mostRecentUser && mostRecentUserMPID === currentUserMPID) {
                    mostRecentUser = users.shift();
                }
                return mostRecentUser || null;
            },
            body: {
                mpid: currentUserMPID,
                is_logged_in: mpInstance._Store.isLoggedIn,
                matched_identities: currentUserIdentities,
                context: null,
                is_ephemeral: false,
            },
        });
    }
}

function queueIfNotInitialized(func, self) {
    // When noFunctional is true with no explicit identifier, the SDK will never
    // receive an MPID. Let these calls through so events can still reach forwarders immediately.
    // sendEventToServer handles queuing for the MP server upload path separately.
    const noFunctionalWithoutId = isNoFunctionalWithoutId(self);

    if (self._Store?.isInitialized || noFunctionalWithoutId) {
        return false;
    }
    self._preInit.readyQueue.push(function() {
        if (self._Store?.isInitialized) {
            func();
        }
    });
    return true;
}
