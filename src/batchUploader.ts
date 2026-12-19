import { Batch } from '@mparticle/event-models';
import Constants from './constants';
import { SDKEvent, SDKEventCustomFlags } from './sdkRuntimeModels';
import { convertEvents } from './sdkToEventsApiConverter';
import { MessageType, EventType } from './types';
import { getRampNumber, isEmpty, obfuscateDevData, generateUniqueId } from './utils';
import { cleanPageHref } from './pageUrl';
import { SessionStorageVault, LocalStorageVault, StorageResult } from './vault';
import {
    AsyncUploader,
    FetchUploader,
    XHRUploader,
    IFetchPayload,
} from './uploaders';
import { IMParticleUser } from './identity-user-interfaces';
import { IMParticleWebSDKInstance } from './mp-instance';
import { appendUserInfo } from './user-utils';
import { IntegrationAttributes } from './store';
import { isIntegrationCaptureEnabled } from './integrationCapture';
import {
    isFunctionalStorageRevoked,
    readStoredQueues,
} from './privacyTransitions';
import {
    STORED_BATCHES,
    STORED_EVENTS,
    batchSessionKey,
    isRoktSessionIdMemoryOnly,
    keepPageRoktSessionId,
    withoutStoredRoktSessionIds,
} from './roktSessionIdStorage';

// Retired uploaders whose failed batches wait, by SDK instance, for an
// uploader of the same endpoint. Only privacy changes add to it.
const retiredUploaders = new WeakMap<object, BatchUploader[]>();
/**
 * BatchUploader contains all the logic to store/retrieve events and batches
 * to/from persistence, and upload batches to mParticle.
 * It queues events as they come in, storing them in persistence, then at set
 * intervals turns them into batches and transfers between event and batch
 * persistence.
 * It then attempts to upload them to mParticle, purging batch persistence if
 * the upload is successful
 *
 * These uploads happen on an interval basis using window.fetch or XHR
 * requests, depending on what is available in the browser.
 *
 * Uploads can also be triggered on browser visibility/focus changes via an
 * event listener, which then uploads to mPartice via the browser's Beacon API.
 */

export class BatchUploader {
    // We upload JSON, but this content type is required to avoid a CORS preflight request
    static readonly CONTENT_TYPE: string = 'text/plain;charset=UTF-8';
    static readonly MINIMUM_INTERVAL_MILLIS: number = 500;
    uploadIntervalMillis: number;
    eventsQueuedForProcessing: SDKEvent[];
    batchesQueuedForProcessing: Batch[];
    mpInstance: IMParticleWebSDKInstance;
    uploadUrl: string;
    batchingEnabled: boolean;
    private eventVault: SessionStorageVault<SDKEvent[]>;
    private batchVault: LocalStorageVault<Batch[]>;
    private offlineStorageEnabled: boolean = false;
    private uploader: AsyncUploader;
    private lastASTEventTime: number = 0;
    private readonly AST_DEBOUNCE_MS: number = 1000; // 1 second debounce
    private uploadIntervalTimerId: ReturnType<typeof setTimeout> | null = null;
    private exitHandler: (() => void) | null = null;
    private visibilityChangeHandler: (() => void) | null = null;
    private destroyed = false;
    /** @internal The storage key prefix this uploader was created with. */
    private storageName: string;
    /** @internal True while a page or derived flag withholds offline storage. */
    private storageSwitchedOff = false;
    /** @internal The Store this uploader was created with. */
    private readonly creationStore: object;
    /** @internal Whether offline storage was available when this uploader was created. */
    private readonly offlineStorageAvailableAtCreation: boolean;
    /** @internal Batches and events a privacy restriction kept out of storage. */
    private withheld = new WeakSet<object>();
    // The order this page's uploads first picked each batch up in, by request
    // id. Batches enter uploads in creation order, so this keeps that order for
    // batches that share a millisecond.
    private batchOrder = new Map<string, number>();
    private nextBatchOrder = 0;

    /**
     * Creates an instance of a BatchUploader
     * @param {IMParticleWebSDKInstance} mpInstance - the mParticle SDK instance
     * @param {number} uploadInterval - the desired upload interval in milliseconds
     */
    constructor(mpInstance: IMParticleWebSDKInstance, uploadInterval: number) {
        this.mpInstance = mpInstance;
        this.uploadIntervalMillis = uploadInterval;
        this.batchingEnabled =
            uploadInterval >= BatchUploader.MINIMUM_INTERVAL_MILLIS;
        if (this.uploadIntervalMillis < BatchUploader.MINIMUM_INTERVAL_MILLIS) {
            this.uploadIntervalMillis = BatchUploader.MINIMUM_INTERVAL_MILLIS;
        }

        // Events will be queued during `queueEvents` method
        this.eventsQueuedForProcessing = [];

        // Batch queue should start empty and will be populated during
        // `prepareAndUpload` method, either via Local Storage or after
        // new batches are created.
        this.batchesQueuedForProcessing = [];

        // Cache Offline Storage Availability boolean
        // so that we don't have to check it every time
        this.offlineStorageEnabled = this.isOfflineStorageAvailable();
        this.offlineStorageAvailableAtCreation = this.offlineStorageEnabled;
        this.creationStore = mpInstance._Store;

        // When noFunctional is true, prevent events/batches storage
        const noFunctional =
            mpInstance._CookieConsentManager &&
            mpInstance._CookieConsentManager.getNoFunctional();
        this.storageName = mpInstance._Store.storageName;
        this.storageSwitchedOff =
            !!noFunctional && isFunctionalStorageRevoked(mpInstance);

        if (this.offlineStorageEnabled && !noFunctional) {
            this.eventVault = new SessionStorageVault<SDKEvent[]>(
                `${this.storageName}-events`
            );

            this.batchVault = new LocalStorageVault<Batch[]>(
                `${this.storageName}-batches`
            );

            this.eventsQueuedForProcessing.push(
                ...(this.eventVault.retrieve() || [])
            );
            this.rewriteStoredRoktSessionIds();
        } else if (
            this.offlineStorageEnabled &&
            this.storageSwitchedOff &&
            this.mpInstance._Helpers &&
            this.mpInstance._Helpers.canLog()
        ) {
            const queues = readStoredQueues<SDKEvent, Batch>(this.storageName);
            this.eventsQueuedForProcessing.push(...queues[0]);
            this.batchesQueuedForProcessing.unshift(...queues[1]);
            this.offlineStorageEnabled = false;
        }

        const { SDKConfig, devToken } = this.mpInstance._Store;
        const baseUrl = this.mpInstance._Helpers.createServiceUrl(
            SDKConfig.v3SecureServiceUrl,
            devToken
        );
        this.uploadUrl = `${baseUrl}/events`;

        this.uploader = window.fetch
            ? new FetchUploader(this.uploadUrl)
            : new XHRUploader(this.uploadUrl);

        this.adoptRetiredBatches();
        this.triggerUploadInterval(true, false);
        this.addEventListeners();
    }

    /**
     * Cleans up timers and event listeners to prevent leaks when the SDK
     * is re-initialized (e.g. between tests or on repeated init calls).
     */
    public destroy(): void {
        this.destroyed = true;

        // While a page or derived flag withholds storage, pending batches and
        // events exist only in memory. Keep them for the next uploader, even
        // when no upload is in flight.
        if (this.isStorageWithheld()) {
            this.retire();
        }

        if (this.uploadIntervalTimerId !== null) {
            clearTimeout(this.uploadIntervalTimerId);
            this.uploadIntervalTimerId = null;
        }

        if (this.visibilityChangeHandler) {
            document.removeEventListener('visibilitychange', this.visibilityChangeHandler);
        }

        if (this.exitHandler) {
            window.removeEventListener('beforeunload', this.exitHandler);
            window.removeEventListener('pagehide', this.exitHandler);
        }

        this.exitHandler = null;
        this.visibilityChangeHandler = null;
    }

    /**
     * @internal Switches offline storage off or back on when functional
     * storage is restricted or allowed again after this uploader was created.
     */
    public setFunctionalStorageAllowed(allowed: boolean): void {
        if (!allowed) {
            if (this.batchVault) {
                // Failed batches are kept only in storage between attempts.
                // Keep them in memory so this page can still retry them.
                this.batchesQueuedForProcessing.unshift(
                    ...(this.batchVault.retrieve() ?? [])
                );
                this.batchVault.purge();
                this.storageSwitchedOff = true;
            }
            // The event vault only mirrors eventsQueuedForProcessing.
            this.eventVault?.purge();
            this.eventVault = null;
            this.batchVault = null;
            this.offlineStorageEnabled = false;
            return;
        }

        // Only storage a privacy flag withheld is switched back on.
        if (!this.storageSwitchedOff) {
            return;
        }
        // A re-initialization replaces the Store before its configuration
        // and feature flags load, so a retiring uploader keeps the
        // availability it was created with. While storage stays unavailable,
        // the uploader keeps counting as withheld so destroy() hands its
        // in-memory batches on.
        const isAvailable =
            this.mpInstance._Store === this.creationStore
                ? this.isOfflineStorageAvailable()
                : this.offlineStorageAvailableAtCreation;
        if (!isAvailable) {
            return;
        }
        this.storageSwitchedOff = false;
        this.offlineStorageEnabled = true;
        this.withheld = new WeakSet<object>();
        const { storageName } = this;
        this.eventVault = new SessionStorageVault<SDKEvent[]>(
            `${storageName}-events`
        );
        this.batchVault = new LocalStorageVault<Batch[]>(
            `${storageName}-batches`
        );
        // Batches and events kept only in memory while storage was off go
        // back to storage, so a re-initialization before the next upload
        // still finds them, as it would had storage never been switched off.
        if (!isEmpty(this.eventsQueuedForProcessing)) {
            this.eventVault.store(
                withoutStoredRoktSessionIds(
                    this.mpInstance,
                    this.eventsQueuedForProcessing,
                    STORED_EVENTS
                )
            );
        }
        if (!isEmpty(this.batchesQueuedForProcessing)) {
            this.storeBatchesQueuedForProcessing();
        }
    }

    private isOfflineStorageAvailable(): boolean {
        const {
            _Helpers: { getFeatureFlag },
            _Store: { deviceId },
        } = this.mpInstance;

        // https://go.mparticle.com/work/SQDSDKS-6317
        const offlineStorageFeatureFlagValue: string = getFeatureFlag(
            Constants.FeatureFlags.OfflineStorage
        ) as string;

        const offlineStoragePercentage: number = parseInt(
            offlineStorageFeatureFlagValue,
            10
        );

        const rampNumber = getRampNumber(deviceId);

        // TODO: Handle cases where Local Storage is unavailable
        //       Potentially shared between Vault and Persistence as well
        //       https://go.mparticle.com/work/SQDSDKS-5022
        return offlineStoragePercentage >= rampNumber;
    }

    // debounce AST just in case multiple events are fired in a short period of time due to browser differences
    private shouldDebounceAndUpdateLastASTTime(): boolean {
        const now = Date.now();
        if (now - this.lastASTEventTime < this.AST_DEBOUNCE_MS) {
            return true;
        }

        this.lastASTEventTime = now;
        return false;
    }

    // https://go.mparticle.com/work/SQDSDKS-7133
    private createBackgroundASTEvent(): SDKEvent {
        const now = Date.now();
        const { _Store, Identity, _timeOnSiteTimer, _Helpers  } = this.mpInstance;
        const { sessionId, deviceId, sessionStartDate, SDKConfig } = _Store;
        const { getFeatureFlag } = _Helpers;
        const { getCurrentUser } = Identity;

        const event = {
            AppName: SDKConfig.appName,
            AppVersion: SDKConfig.appVersion,
            Package: SDKConfig.package,
            EventDataType: MessageType.AppStateTransition,
            Timestamp: now,
            SessionId: sessionId,
            DeviceId: deviceId,
            IsFirstRun: false,
            SourceMessageId: generateUniqueId(),
            SDKVersion: Constants.sdkVersion,
            CustomFlags: {},
            EventAttributes: {},
            SessionStartDate: sessionStartDate?.getTime() || now,
            Debug: SDKConfig.isDevelopmentMode,
            ActiveTimeOnSite: _timeOnSiteTimer?.getTimeInForeground() || 0,
            TotalTimeOnSite: _Store.getTotalTimeOnSite?.() || 0,
            PageUrl: cleanPageHref() || null,
            IsBackgroundAST: true
        } as SDKEvent;


        let customFlags: SDKEventCustomFlags = {...event.CustomFlags};
        let integrationAttributes: IntegrationAttributes = _Store.integrationAttributes;

        // https://go.mparticle.com/work/SQDSDKS-5053
        if (isIntegrationCaptureEnabled(getFeatureFlag)) {

            // Attempt to recapture click IDs in case a third party integration
            // has added or updated  new click IDs since the last event was sent.
            this.mpInstance._IntegrationCapture.capture();
            const transformedClickIDs = this.mpInstance._IntegrationCapture.getClickIdsAsCustomFlags();
            customFlags = {...transformedClickIDs, ...customFlags};

            const transformedIntegrationAttributes = this.mpInstance._IntegrationCapture.getClickIdsAsIntegrationAttributes();
            integrationAttributes = {...transformedIntegrationAttributes, ...integrationAttributes};
        }

        event.CustomFlags = customFlags;
        event.IntegrationAttributes = integrationAttributes;

        appendUserInfo(getCurrentUser(), event);

        return event;
    }

    // Adds listeners to be used trigger Navigator.sendBeacon if the browser
    // loses focus for any reason, such as closing browser tab or minimizing window
    private addEventListeners() {
        const _this = this;

        const handleExit = () => {
            // Check for debounce before creating and queueing event
            const {
                _Helpers: { getFeatureFlag },
            } = this.mpInstance;
            const { AstBackgroundEvents } = Constants.FeatureFlags;

            if (getFeatureFlag(AstBackgroundEvents)) {
                if (_this.shouldDebounceAndUpdateLastASTTime()) {
                    return;
                }
                // Add application state transition event to queue
                const event = _this.createBackgroundASTEvent();
                _this.queueEvent(event);
            }
            // Then trigger the upload with beacon
            _this.prepareAndUpload(false, _this.isBeaconAvailable());
        };

        this.exitHandler = handleExit;

        this.visibilityChangeHandler = () => {
            if (document.visibilityState === 'hidden') {
                handleExit();
            }
        };

        // visibility change is a document property, not window
        document.addEventListener('visibilitychange', this.visibilityChangeHandler);
        window.addEventListener('beforeunload', handleExit);
        window.addEventListener('pagehide', handleExit);
    }

    private isBeaconAvailable(): boolean {
        if (navigator.sendBeacon) {
            return true;
        }
        return false;
    }

    // Triggers a setTimeout for prepareAndUpload
    private triggerUploadInterval(
        triggerFuture: boolean = false,
        useBeacon: boolean = false
    ): void {
        this.uploadIntervalTimerId = setTimeout(() => {
            this.prepareAndUpload(triggerFuture, useBeacon);
        }, this.uploadIntervalMillis);
    }

    /**
     * This method will queue a single Event which will eventually be processed into a Batch
     * @param event event that should be queued
     */
    public queueEvent(event: SDKEvent): void {
        if (isEmpty(event)) {
            return;
        }

        this.eventsQueuedForProcessing.push(event);
        if (this.offlineStorageEnabled && this.eventVault) {
            this.eventVault.store(
                withoutStoredRoktSessionIds(
                    this.mpInstance,
                    this.storable(this.eventsQueuedForProcessing),
                    STORED_EVENTS
                )
            );
        }

        if (this.mpInstance.Logger.isVerbose()) {
            const eventToLog = obfuscateDevData(event, this.mpInstance._Store.SDKConfig.isDevelopmentMode);
            this.mpInstance.Logger.verbose(`Queuing event: ${JSON.stringify(eventToLog)}`);
            this.mpInstance.Logger.verbose(`Queued event count: ${this.eventsQueuedForProcessing.length}`);
        }

        if (this.shouldTriggerImmediateUpload(event.EventDataType)) {
            this.prepareAndUpload(false, false);
        }
    }

    // https://go.mparticle.com/work/SQDSDKS-3720
    private shouldTriggerImmediateUpload (eventDataType: number): boolean {
        const priorityEvents = [
            MessageType.Commerce,
            MessageType.UserIdentityChange,
        ] as const;

        return !this.batchingEnabled || priorityEvents.includes(eventDataType as typeof priorityEvents[number]);
    };

    /**
     * This implements crucial logic to:
     * - bucket pending events by MPID, and then by Session, and upload individual batches for each bucket.
     *
     * In the future this should enforce other requirements such as maximum batch size.
     *
     * @param sdkEvents current pending events
     * @param defaultUser the user to reference for events that are missing data
     */
    private static createNewBatches(
        sdkEvents: SDKEvent[],
        defaultUser: IMParticleUser,
        mpInstance: IMParticleWebSDKInstance
    ): Batch[] | null {
        if (!defaultUser || !sdkEvents || !sdkEvents.length) {
            return null;
        }

        //bucket by MPID, and then by session, ordered by timestamp
        const newUploads: Batch[] = [];

        const eventsByUser = new Map<string, SDKEvent[]>();
        for (const sdkEvent of sdkEvents) {
            //on initial startup, there may be events logged without an mpid.
            if (!sdkEvent.MPID) {
                const mpid = defaultUser.getMPID();
                sdkEvent.MPID = mpid;
            }
            let events = eventsByUser.get(sdkEvent.MPID);
            if (!events) {
                events = [];
            }
            events.push(sdkEvent);
            eventsByUser.set(sdkEvent.MPID, events);
        }
        for (const entry of Array.from(eventsByUser.entries())) {
            const mpid: string = entry[0];
            const userEvents: SDKEvent[] = entry[1];
            const eventsBySession = new Map<string, SDKEvent[]>();
            for (const sdkEvent of userEvents) {
                const key = batchSessionKey(mpInstance, sdkEvent);
                let events = eventsBySession.get(key);
                if (!events) {
                    events = [];
                }
                events.push(sdkEvent);
                eventsBySession.set(key, events);
            }
            for (const entry of Array.from(eventsBySession.entries())) {
                let uploadBatchObject = convertEvents(
                    mpid,
                    entry[1],
                    mpInstance
                );

                const onCreateBatchCallback =
                    mpInstance._Store.SDKConfig.onCreateBatch;

                if (onCreateBatchCallback) {
                    uploadBatchObject =
                        onCreateBatchCallback(uploadBatchObject);
                    if (uploadBatchObject) {
                        uploadBatchObject.modified = true;
                    } else {
                        mpInstance.Logger.warning(
                            'Skiping batch upload because no batch was returned from onCreateBatch callback'
                        );
                    }
                }

                if (uploadBatchObject) {
                    newUploads.push(uploadBatchObject);
                }
            }
        }
        return newUploads;
    }

    /**
     * This is the main loop function:
     *  - take all pending events and turn them into batches
     *  - attempt to upload each batch
     *
     * @param triggerFuture whether to trigger the loop again - for manual/forced uploads this should be false
     * @param useBeacon whether to use the beacon API - used when the page is being unloaded
     */
    public prepareAndUpload(
        triggerFuture: boolean = false,
        useBeacon: boolean = false,
    ): Promise<void> {
        try {
            // Fetch current user so that events can be grouped by MPID
            const currentUser = this.mpInstance.Identity.getCurrentUser();

            const currentEvents: SDKEvent[] = currentUser
                ? this.eventsQueuedForProcessing
                : [];

            if (currentUser) {
                this.eventsQueuedForProcessing = [];
            }
            if (this.offlineStorageEnabled && this.eventVault) {
                this.eventVault.store(
                    withoutStoredRoktSessionIds(
                        this.mpInstance,
                        this.storable(this.eventsQueuedForProcessing),
                        STORED_EVENTS
                    )
                );
            }

            let newBatches: Batch[] = [];
            if (!isEmpty(currentEvents)) {
                newBatches =
                    BatchUploader.createNewBatches(
                        this.storable(currentEvents),
                        currentUser,
                        this.mpInstance
                    ) || [];
                // Events withheld under a restriction become batches that stay
                // withheld, so they are retried but never stored.
                const withheldBatches =
                    BatchUploader.createNewBatches(
                        currentEvents.filter(event => this.withheld.has(event)),
                        currentUser,
                        this.mpInstance
                    ) || [];
                withheldBatches.forEach(batch => this.withheld.add(batch));
                newBatches.unshift(...withheldBatches);
            }

            // Top Load any older Batches from Offline Storage so they go out first
            if (this.offlineStorageEnabled && this.batchVault) {
                this.batchesQueuedForProcessing.unshift(
                    ...(this.batchVault.retrieve() ?? [])
                );

                // Remove batches from local storage before transmit to
                // prevent duplication
                this.batchVault.purge();
            }

            if (!isEmpty(newBatches)) {
                this.batchesQueuedForProcessing.push(...newBatches);
            }

            // Clear out pending batches to avoid any potential duplication
            const batchesToUpload = this.batchesQueuedForProcessing;
            this.batchesQueuedForProcessing = [];
            batchesToUpload.forEach(batch => {
                if (!this.batchOrder.has(batch.source_request_id)) {
                    this.batchOrder.set(batch.source_request_id, this.nextBatchOrder++);
                }
            });

            return this.uploadBatches(batchesToUpload, useBeacon).then(
                batchesThatDidNotUpload => {
                    // Only a batch that will be retried needs its place kept.
                    const retriedIds = (batchesThatDidNotUpload || []).map(
                        batch => batch.source_request_id
                    );
                    batchesToUpload.forEach(batch => {
                        if (retriedIds.indexOf(batch.source_request_id) === -1) {
                            this.batchOrder.delete(batch.source_request_id);
                        }
                    });

                    // Batches that do not successfully upload are added back to the process queue
                    // in the order they were created so that we can attempt re-transmission in
                    // the same sequence. This is to prevent any potential data corruption.
                    if (!isEmpty(batchesThatDidNotUpload)) {
                        // TODO: https://go.mparticle.com/work/SQDSDKS-5165
                        this.batchesQueuedForProcessing.unshift(
                            ...batchesThatDidNotUpload
                        );
                    }

                    // Update Offline Storage with current state of batch queue. Storage was
                    // purged before sending. A beacon the browser accepted counts as sent, so
                    // the beacon path writes nothing unless the browser refused a batch: then
                    // `batchesThatDidNotUpload` holds it, and it is stored since the page may
                    // be going away.
                    if (this.destroyed && this.isStorageWithheld()) {
                        // A page or derived flag keeps this retired uploader from storing
                        // its batches. Hand them to the current uploader for the same
                        // endpoint, or keep them until one exists.
                        this.retire();
                        const current = this.mpInstance._APIClient?.uploader;
                        if (current && current !== this) {
                            current.adoptRetiredBatches();
                        }
                    } else if (
                        this.offlineStorageEnabled &&
                        this.batchVault &&
                        !isFunctionalStorageRevoked(this.mpInstance) &&
                        (!useBeacon || !isEmpty(batchesThatDidNotUpload))
                    ) {
                        this.storeBatchesQueuedForProcessing();
                    }

                    if (triggerFuture && !this.destroyed) {
                        this.triggerUploadInterval(triggerFuture, false);
                    }
                }
            );
        } catch (e) {
            return Promise.reject(e);
        }
    }

    /**
     * @internal True while a page or derived flag keeps this uploader from
     * storing, or while it holds batches or events withheld under one.
     */
    private isStorageWithheld(): boolean {
        return (
            this.storageSwitchedOff ||
            (this.offlineStorageEnabled &&
                !!this.batchVault &&
                isFunctionalStorageRevoked(this.mpInstance)) ||
            [
                ...this.batchesQueuedForProcessing,
                ...this.eventsQueuedForProcessing,
            ].some(item => this.withheld.has(item))
        );
    }

    /** @internal The items that may be written to storage. */
    private storable<T extends object>(items: T[]): T[] {
        return items.filter(item => !this.withheld.has(item));
    }

    /**
     * @internal While noRoktFunctional keeps the Rokt session ID in memory,
     * removes it from both stored queues. Queued items keep theirs in memory;
     * each batch is checked as it is sent.
     */
    public rewriteStoredRoktSessionIds(): void {
        const { mpInstance } = this;
        if (!isRoktSessionIdMemoryOnly(mpInstance)) {
            return;
        }
        if (this.eventVault) {
            this.eventVault.store(
                withoutStoredRoktSessionIds(
                    mpInstance,
                    this.storable(this.eventsQueuedForProcessing),
                    STORED_EVENTS
                )
            );
        }
        const stored = this.batchVault?.retrieve();
        if (!isEmpty(stored)) {
            this.batchVault.store(
                withoutStoredRoktSessionIds(mpInstance, stored, STORED_BATCHES)
            );
        }
    }

    /** @internal Lists this uploader for the next uploader of its endpoint to adopt. */
    private retire(): void {
        const pending = retiredUploaders.get(this.mpInstance) || [];
        if (pending.indexOf(this) === -1) {
            pending.push(this);
        }
        retiredUploaders.set(this.mpInstance, pending);
    }

    /** @internal */
    private adoptRetiredBatches(): void {
        const retiredList = retiredUploaders.get(this.mpInstance);
        if (!retiredList) {
            return;
        }
        const adopted: Batch[] = [];
        const adoptedEvents: SDKEvent[] = [];
        const pending = retiredList.filter(retired => {
            if (retired.uploadUrl !== this.uploadUrl) {
                return true;
            }
            adopted.push(...retired.batchesQueuedForProcessing);
            adoptedEvents.push(...retired.eventsQueuedForProcessing);
            retired.batchesQueuedForProcessing = [];
            retired.eventsQueuedForProcessing = [];
            return false;
        });
        retiredUploaders.set(this.mpInstance, pending);
        // A retired uploader is listed only while a restriction withholds its
        // storage, so what it hands over stays out of storage here as well.
        [...adopted, ...adoptedEvents].forEach(item => this.withheld.add(item));
        this.batchesQueuedForProcessing.unshift(...adopted);
        this.eventsQueuedForProcessing.unshift(...adoptedEvents);
    }

    private storeBatchesQueuedForProcessing(): void {
        // Another upload may have stored its failed batches while this one was
        // in flight. Merge them in creation order, whichever upload finished
        // first, so they are not overwritten and quota trimming drops the oldest.
        const orderOf = (batch: Batch): number =>
            this.batchOrder.get(batch.source_request_id) ?? -1;
        const withheldBatches = this.batchesQueuedForProcessing.filter(batch =>
            this.withheld.has(batch)
        );
        const batches = [
            ...this.storable(this.batchesQueuedForProcessing),
            ...(this.batchVault.retrieve() ?? []),
        ].sort(
            (a, b) =>
                orderOf(a) - orderOf(b) ||
                (a.timestamp_unixtime_ms ?? 0) - (b.timestamp_unixtime_ms ?? 0)
        );

        // Nothing to persist: reset offline storage to an empty state.
        if (isEmpty(batches)) {
            this.batchVault.store([]);
            this.batchesQueuedForProcessing = withheldBatches;
            return;
        }

        // noRoktFunctional keeps the Rokt session ID out of stored batches.
        const batchesToStore = withoutStoredRoktSessionIds(
            this.mpInstance,
            batches,
            STORED_BATCHES
        );

        // Drop oldest batches until storage accepts the payload. Only quota
        // failures are recoverable by trimming; if storage is unavailable,
        // dropping batches won't help, so retain them in memory.
        for (let dropped = 0; dropped < batches.length; dropped++) {
            const result = this.batchVault.store(batchesToStore.slice(dropped));

            if (result === StorageResult.Success) {
                this.logDroppedOfflineBatches(dropped);
                this.batchesQueuedForProcessing = withheldBatches;
                return;
            }

            if (result === StorageResult.Unavailable) {
                this.mpInstance.Logger.warning(
                    'Offline batch storage is unavailable. Retaining batches in memory.'
                );
                return;
            }
        }

        // Every attempt stayed over quota, even down to the newest batch.
        // Retain them in memory rather than dropping everything.
        this.mpInstance.Logger.warning(
            'Offline batch storage is over quota. Retaining batches in memory.'
        );
    }

    private logDroppedOfflineBatches(droppedBatchCount: number): void {
        if (droppedBatchCount > 0) {
            this.mpInstance.Logger.warning(
                'Offline batch storage is over quota. Dropped ' +
                    `${droppedBatchCount} oldest batch(es).`
            );
        }
    }

    private uploadBatches(
        batches: Batch[],
        useBeacon: boolean
    ): Promise<Batch[] | null> {
        try {
            // Filter out any batches that don't have events
            const uploads = batches.filter((batch) => !isEmpty(batch.events));

            if (isEmpty(uploads)) {
                return Promise.resolve(null);
            }

            if (this.mpInstance.Logger.isVerbose()) {
                const uploadsToLog = obfuscateDevData(
                    uploads,
                    this.mpInstance._Store.SDKConfig.isDevelopmentMode
                );
                this.mpInstance.Logger.verbose(
                    `Uploading batches: ${JSON.stringify(uploadsToLog)}`
                );
                this.mpInstance.Logger.verbose(`Batch count: ${uploads.length}`);
            }

            const refused: Batch[] = [];
            const step = (i: number): Promise<Batch[] | null> => {
                while (i < uploads.length) {
                    // Checked here, as noRoktFunctional can change while a batch waits.
                    keepPageRoktSessionId(this.mpInstance, uploads[i]);
                    const fetchPayload: IFetchPayload = {
                        method: 'POST',
                        headers: {
                            Accept: BatchUploader.CONTENT_TYPE,
                            'Content-Type': 'text/plain;charset=UTF-8',
                        },
                        body: JSON.stringify(uploads[i]),
                    };

                    // beacon is only used on onbeforeunload onpagehide events
                    if (useBeacon && this.isBeaconAvailable()) {
                        const blob = new Blob([fetchPayload.body], {
                            type: 'text/plain;charset=UTF-8',
                        });

                        // The browser refuses a beacon it won't send, such as one over its
                        // size limit, which says nothing about the next batch. Keep it and
                        // try the rest. Only false is a refusal: a wrapper that returns
                        // nothing has still sent it.
                        if (navigator.sendBeacon(this.uploadUrl, blob) === false) {
                            refused.push(uploads[i]);
                        }
                        i++;
                        continue;
                    }

                    const onUploadError = (e: unknown): Batch[] => {
                        this.mpInstance.Logger.error(
                            `Error sending event to mParticle servers. ${e}`
                        );
                        return uploads.slice(i, uploads.length);
                    };

                    let uploadPromise: Promise<Response>;
                    try {
                        uploadPromise = Promise.resolve(
                            this.uploader.upload(fetchPayload)
                        );
                    } catch (e) {
                        return Promise.resolve(onUploadError(e));
                    }

                    return uploadPromise
                        .then((response): Batch[] | null | undefined => {
                            if (
                                response.status >= 200 &&
                                response.status < 300
                            ) {
                                this.mpInstance.Logger.verbose(
                                    `Upload success for request ID: ${uploads[i].source_request_id}`
                                );
                                return undefined;
                            } else if (
                                response.status >= 500 ||
                                response.status === 429
                            ) {
                                this.mpInstance.Logger.error(
                                    `HTTP error status ${response.status} received`
                                );
                                // Server error, add back current batches and try again later
                                return uploads.slice(i, uploads.length);
                            } else if (response.status >= 401) {
                                this.mpInstance.Logger.error(
                                    `HTTP error status ${response.status} while uploading - please verify your API key.`
                                );
                                //if we're getting a 401, assume we'll keep getting a 401 and clear the uploads.
                                return null;
                            } else {
                                // In case there is an HTTP error we did not anticipate.
                                console.error(
                                    `HTTP error status ${response.status} while uploading events.`,
                                    response
                                );

                                throw new Error(
                                    `Uncaught HTTP Error ${response.status}.  Batch upload will be re-attempted.`
                                );
                            }
                        })
                        .catch(onUploadError)
                        .then((res) =>
                            res === undefined ? step(i + 1) : res
                        );
                }

                if (!isEmpty(refused)) {
                    this.mpInstance.Logger.warning(
                        `The browser refused the exit upload of ${refused.length} batch(es). Keeping them for the next upload.`
                    );
                    return Promise.resolve(refused);
                }
                return Promise.resolve(null);
            };

            return step(0);
        } catch (e) {
            return Promise.reject(e);
        }
    }
}
