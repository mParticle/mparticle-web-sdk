import Constants from './constants';
import Types from './types';
import { BatchUploader } from './batchUploader';
import { SDKEvent, SDKDataPlan } from './sdkRuntimeModels';
import KitBlocker from './kitBlocking';
import { Dictionary, isEmpty, parseNumber, extend, generateUniqueId } from './utils';
import { normalizeIntegrationDelayTimeout } from './integrationDelayTimeout';
import { MPForwarder } from './forwarders.interfaces';
import { IMParticleUser, ISDKUserAttributes } from './identity-user-interfaces';
import { AsyncUploader, FetchUploader, XHRUploader } from './uploaders';
import { IMParticleWebSDKInstance } from './mp-instance';
import { appendUserInfo } from './user-utils';
import { isNoFunctionalWithoutId } from './identity-utils';
import { clearPrivateForwardingRuleAttributes } from './forwarder-utils';

const eventsWithoutServerUpload = new WeakSet<SDKEvent>();

export interface IAPIClient {
    uploader: BatchUploader | null;
    queueEventForBatchUpload: (event: SDKEvent) => void;
    processQueuedEvents: () => void;
    cancelIntegrationDelayTimer: () => void;
    appendUserInfoToEvents: (user: IMParticleUser, events: SDKEvent[]) => void;
    sendEventToServer: (event: SDKEvent, _options?: Dictionary<any>) => void;
    sendSingleEventToServer: (event: SDKEvent) => void;
    sendBatchForwardingStatsToServer: (
        forwardingStatsData: IForwardingStatsData,
        xhr: XMLHttpRequest
    ) => void;
    initializeForwarderStatsUploader: () => AsyncUploader;
    prepareForwardingStats: (
        forwarder: MPForwarder,
        event: SDKEvent
    ) => void;
}

export interface IForwardingStatsData {
    mid: number; // Module Id
    esid: number; // Event Subscription Id
    n: string; // Event Name
    attrs: ISDKUserAttributes; // User Attributes
    sdk: string; // SDK Version
    dt: number; // Data Type
    et: number; // Event Type
    dbg: boolean; // Development Mode (for debugging in Live Stream)
    ct: number; // Current Timestamp
    eec: number; // Expanded Event Count
    dp: SDKDataPlan; // Data Plan
}

export default function APIClient(
    this: IAPIClient,
    mpInstance: IMParticleWebSDKInstance,
    kitBlocker: KitBlocker
) {
    this.uploader = null;
    const self = this;
    let integrationDelayTimer: ReturnType<typeof setTimeout> | undefined;

    this.cancelIntegrationDelayTimer = function() {
        if (integrationDelayTimer !== undefined) {
            clearTimeout(integrationDelayTimer);
            integrationDelayTimer = undefined;
        }
    };

    this.queueEventForBatchUpload = function(event: SDKEvent) {
        if (!this.uploader) {
            // https://go.mparticle.com/work/SQDSDKS-6317
            const millis: number = parseNumber(mpInstance._Helpers.getFeatureFlag(
                Constants.FeatureFlags.EventBatchingIntervalMillis
            ) as string);
            this.uploader = new BatchUploader(mpInstance, millis);
        }
        if (event) {
            this.uploader.queueEvent(event);

            // https://go.mparticle.com/work/SQDSDKS-6038
            mpInstance._Persistence.update();
        }
    };

    this.processQueuedEvents = function() {
        let mpid,
            currentUser = mpInstance.Identity.getCurrentUser();
        if (currentUser) {
            mpid = currentUser.getMPID();
        }
        if (mpInstance._Store.eventQueue.length && mpid) {
            const localQueueCopy = mpInstance._Store.eventQueue;
            mpInstance._Store.eventQueue = [];
            this.appendUserInfoToEvents(currentUser, localQueueCopy);
            localQueueCopy.forEach(function(event) {
                self.sendEventToServer(event);
            });
        }
    };

    this.appendUserInfoToEvents = function(user, events) {
        events.forEach(function(event) {
            if (!event.MPID) {
                appendUserInfo(user, event);
            }
        });
    };

    const isDelayed = (s: typeof mpInstance._Store, t: number): boolean =>
        mpInstance._Helpers.isDelayedByIntegration(
            mpInstance._preInit.integrationDelays,
            s.integrationDelayTimeoutStart,
            t
        );

    const forwardEventToKits = (event: SDKEvent, markSent?: boolean): void => {
        if (
            event.AlreadySentToForwarders ||
            (!markSent &&
                event.EventName ===
                    String(Types.MessageType.AppStateTransition))
        ) {
            return;
        }
        let forwarderEvent: SDKEvent | null = event;
        try {
            if (kitBlocker && kitBlocker.kitBlockingEnabled) {
                forwarderEvent = kitBlocker.createBlockedEvent(event);
            }
            if (forwarderEvent) {
                if (markSent) {
                    event.AlreadySentToForwarders = true;
                }
                mpInstance._Forwarders.sendEventToForwarders(forwarderEvent);
            }
        } finally {
            if (forwarderEvent && forwarderEvent !== event) {
                clearPrivateForwardingRuleAttributes(forwarderEvent);
            }
            clearPrivateForwardingRuleAttributes(event);
        }
    };

    // When noFunctional is set and there are no identities passed, the SDK will not fully initialize.
    // In this case, there will be no MPID, but we still want kits to initialize and forward the event to kits.
    // The original event is queued for the MP server upload path so it can be sent once an MPID is returned.
    // Returns true if the event was handled by this path (caller should return early).
    const handleNoFunctionalPreMpidEvent = (event: SDKEvent, mpid: string | undefined): boolean => {
        const store = mpInstance._Store;
        if (!isNoFunctionalWithoutId(mpInstance) || mpid || !store.configurationLoaded || store.requireDelay) {
            return false;
        }

        forwardEventToKits(event, true);
        mpInstance.Logger.verbose(
            'noFunctional event forwarded to kits and queued for MP server upload when MPID is available.'
        );
        store.eventQueue.push(event);

        return true;
    };

    this.sendEventToServer = function(event, _options) {
        const defaultOptions = {
            shouldUploadEvent: !eventsWithoutServerUpload.has(event),
        };
        const options = extend(defaultOptions, _options);

        if (mpInstance._Store.webviewBridgeEnabled) {
            clearPrivateForwardingRuleAttributes(event);
            mpInstance._NativeSdkHelpers.sendToNative(
                Constants.NativeSdkPaths.LogEvent,
                JSON.stringify(event)
            );
            return;
        }

        let mpid,
            currentUser = mpInstance.Identity.getCurrentUser();
        if (currentUser) {
            mpid = currentUser.getMPID();
        }
        const store = mpInstance._Store;
        const now = Date.now();
        store.requireDelay = isDelayed(store, now);

        if (!options.shouldUploadEvent) {
            eventsWithoutServerUpload.add(event);
        }

        if (handleNoFunctionalPreMpidEvent(event, mpid)) {
            return;
        }

        // We queue events if there is no MPID (MPID is null, or === 0), or there are integrations that
        // require this to stall because integration attributes need to be set, or if we are still
        // fetching the config (self hosted only), and so require delaying events
        if (
            !mpid ||
            store.requireDelay ||
            !store.configurationLoaded
        ) {
            mpInstance.Logger.verbose(
                'Event was added to eventQueue. eventQueue will be processed once a valid MPID is returned or there is no more integration imposed delay.'
            );
            store.eventQueue.push(event);
            if (store.requireDelay && integrationDelayTimer === undefined) {
                const timeout = normalizeIntegrationDelayTimeout(
                    store.SDKConfig.integrationDelayTimeout
                );
                const rawRemaining =
                    timeout - (now - store.integrationDelayTimeoutStart);
                const remaining = isFinite(rawRemaining)
                    ? normalizeIntegrationDelayTimeout(
                          Math.max(0, Math.ceil(rawRemaining))
                      )
                    : timeout;
                integrationDelayTimer = setTimeout(() => {
                    integrationDelayTimer = undefined;
                    // If config is still loading, initialization and the
                    // identity response will handle the queue.
                    if (mpInstance._Store === store && store.configurationLoaded) {
                        const delayedUser = mpInstance.Identity.getCurrentUser();
                        const canIdle = () =>
                            mpInstance._Store === store &&
                            store.isEnabled !== false &&
                            isNoFunctionalWithoutId(mpInstance);
                        if (delayedUser && delayedUser.getMPID()) {
                            self.processQueuedEvents();
                        } else if (
                            store.eventQueue.length &&
                            canIdle() &&
                            !(store.requireDelay = isDelayed(store, Date.now()))
                        ) {
                            const queued = store.eventQueue.slice();
                            for (let i = 0; i < queued.length && canIdle(); i++) {
                                forwardEventToKits(queued[i], true);
                            }
                        }
                    }
                }, remaining);
            }
            return;
        }

        this.cancelIntegrationDelayTimer();
        this.processQueuedEvents();
        eventsWithoutServerUpload.delete(event);

        if (isEmpty(event)) {
            clearPrivateForwardingRuleAttributes(event);
            return;
        }

        // https://go.mparticle.com/work/SQDSDKS-6038
        if (options.shouldUploadEvent) {
            this.queueEventForBatchUpload(event);
        }

        // https://go.mparticle.com/work/SQDSDKS-6935
        forwardEventToKits(event);
    };

    this.sendBatchForwardingStatsToServer = function(forwardingStatsData, xhr) {
        let url;
        let data;
        try {
            url = mpInstance._Helpers.createServiceUrl(
                mpInstance._Store.SDKConfig.v2SecureServiceUrl,
                mpInstance._Store.devToken
            );
            data = {
                uuid: generateUniqueId(),
                data: forwardingStatsData,
            };

            if (xhr) {
                xhr.open('post', url + '/Forwarding');
                xhr.send(JSON.stringify(data));
            }
        } catch (e) {
            mpInstance.Logger.error(
                'Error sending forwarding stats to mParticle servers.'
            );
        }
    };

    this.initializeForwarderStatsUploader = (): AsyncUploader => {
        const {
            v1SecureServiceUrl: forwardingDomain,
        } = mpInstance._Store.SDKConfig;
        const { devToken } = mpInstance._Store;

        const uploadUrl: string =
            'https://' + forwardingDomain + devToken + '/Forwarding';

        const uploader: AsyncUploader = window.fetch
            ? new FetchUploader(uploadUrl)
            : new XHRUploader(uploadUrl);

        return uploader;
    };

    this.prepareForwardingStats = function(
        forwarder: MPForwarder,
        event:SDKEvent,
    ) : void {
        let forwardingStatsData: IForwardingStatsData;
        const queue = mpInstance._Forwarders.getForwarderStatsQueue();

        if (forwarder && forwarder.isVisible) {
            forwardingStatsData = {
                mid: forwarder.id,
                esid: forwarder.eventSubscriptionId,
                n: event.EventName,
                attrs: event.EventAttributes,
                sdk: event.SDKVersion,
                dt: event.EventDataType,
                et: event.EventCategory,
                dbg: event.Debug,
                ct: event.Timestamp,
                eec: event.ExpandedEventCount,
                dp: event.DataPlan,
            };
            
            const {
                sendSingleForwardingStatsToServer,
                setForwarderStatsQueue,
            } = mpInstance._Forwarders;

            if (
                mpInstance._Helpers.getFeatureFlag(
                    Constants.FeatureFlags.ReportBatching
                )
            ) {
                queue.push(forwardingStatsData);
                setForwarderStatsQueue(queue);
            } else {
                sendSingleForwardingStatsToServer(forwardingStatsData);
            }
        }
    };
}
