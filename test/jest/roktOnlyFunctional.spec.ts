import mParticle from '../../src/mparticle-instance-manager';
import CookieConsentManager from '../../src/cookieConsentManager';
import { IMParticleWebSDKInstance } from '../../src/mp-instance';
import { WIN_PAGE_PRIVACY_KEY } from '../../src/roktManager';
import {
    forgetRoktSessionIds,
    roktSessionIdsOf,
} from '../../src/roktSessionIdStorage';
import { isStoredRecordPurged } from '../../src/privacyTransitions';
import { LocalStorageVault, StorageResult } from '../../src/vault';
import { deleteAllCookies } from './utils';

// noRoktFunctional is noFunctional for Rokt only: mParticle's own storage,
// identity and events stay on, and the Rokt session ID the Rokt kit writes to
// its integration attributes is kept in page memory.

const apiKey = 'test_key';
const ROKT_MODULE_ID = 181;
const ROKT_SESSION_ID = 'rokt-session-1';
const OTHER_MODULE_ID = 128;

let testCount = 0;
let workspaceToken: string;
let storageName: string;
let instanceName: string;
let identityMethods: string[];
let failEventUploads: boolean;
let discardEventUploads: boolean;
let originalFetch: typeof global.fetch;

const mpidFor = {
    identify: 'mpid-1',
    login: 'mpid-2',
    logout: 'mpid-3',
    modify: 'mpid-1',
};

function flush(): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, 0));
}

async function settle(): Promise<void> {
    for (let i = 0; i < 5; i++) {
        await flush();
    }
}

function init(
    launcherOptions?: Record<string, boolean>,
    key = apiKey
): IMParticleWebSDKInstance {
    mParticle.init(
        key,
        {
            requestConfig: false,
            workspaceToken,
            flags: {
                offlineStorage: '100',
                eventBatchingIntervalMillis: '60000',
            },
            ...(launcherOptions ? { launcherOptions } : {}),
        } as any,
        instanceName
    );
    return (mParticle.getInstance(
        instanceName
    ) as unknown) as IMParticleWebSDKInstance;
}

function sdk() {
    return mParticle.getInstance(instanceName);
}

function consent(instance: IMParticleWebSDKInstance): CookieConsentManager {
    return instance._CookieConsentManager as CookieConsentManager;
}

function storedRecord(instance: IMParticleWebSDKInstance) {
    return instance._Persistence.getLocalStorage();
}

function setRoktSessionId(roktSessionId = ROKT_SESSION_ID): void {
    sdk().setIntegrationAttribute(ROKT_MODULE_ID, { roktSessionId });
}

// A page load clears everything the SDK keeps on `window` or in its modules.
function loadNewPage(): void {
    delete (window as any)[WIN_PAGE_PRIVACY_KEY];
    const instance = mParticle.getInstance(instanceName);
    if (instance) {
        forgetRoktSessionIds((instance as unknown) as IMParticleWebSDKInstance);
    }
}

// Every value the SDK keeps on the device: localStorage, sessionStorage and
// cookies. mprtcl-v4 Base64-encodes some fields, integration attributes among
// them, so it is read decoded.
function deviceStorage(instance: IMParticleWebSDKInstance): string {
    const values: string[] = [
        document.cookie,
        JSON.stringify(storedRecord(instance)),
    ];
    [localStorage, sessionStorage].forEach(storage => {
        for (let i = 0; i < storage.length; i++) {
            const key = storage.key(i);
            if (key !== storageName) {
                values.push(storage.getItem(key) || '');
            }
        }
    });
    return values.join('\n');
}

function uploadedBatches(): any[] {
    return (global.fetch as jest.Mock).mock.calls
        .filter(([url]) => /\/events$/.test(url))
        .map(([, options]) => JSON.parse(options.body));
}

beforeEach(() => {
    testCount++;
    workspaceToken = `roktOnlyWS${testCount}`;
    storageName = `mprtcl-v4_${workspaceToken}`;
    instanceName = `rokt-only-${testCount}`;
    identityMethods = [];
    failEventUploads = false;
    discardEventUploads = false;
    localStorage.clear();
    sessionStorage.clear();
    deleteAllCookies();

    originalFetch = global.fetch;
    global.fetch = jest.fn(async (url: string) => {
        const match = /\/(identify|login|logout|modify)(\?|$)/.exec(url);
        if (match) {
            identityMethods.push(match[1]);
            return {
                status: 200,
                headers: { get: (): null => null },
                json: async () => ({
                    mpid: mpidFor[match[1]],
                    context: null,
                    is_logged_in: match[1] === 'login',
                    matched_identities: {},
                }),
            };
        }
        if (/\/config\?/.test(url)) {
            return { status: 200, json: async () => ({}) };
        }
        if (failEventUploads && /\/events$/.test(url)) {
            return { status: 500 };
        }
        if (discardEventUploads && /\/events$/.test(url)) {
            return { status: 401 };
        }
        return { ok: true, status: 202 };
    }) as unknown as typeof global.fetch;
});

afterEach(() => {
    global.fetch = originalFetch;
    loadNewPage();
});

describe('noRoktFunctional', () => {
    it('is read from launcherOptions at initialization and leaves mParticle storage and identity on', async () => {
        const instance = init({ noRoktFunctional: true });
        await settle();

        expect(consent(instance).getNoRoktFunctional()).toBe(true);
        expect(consent(instance).getNoFunctional()).toBe(false);
        // Automatic identify runs without an identifier, as it does with no flag.
        expect(identityMethods).toEqual(['identify']);
        expect(sdk().Identity.getCurrentUser().getMPID()).toBe(mpidFor.identify);
        const record = storedRecord(instance);
        expect(record.cu).toBe(mpidFor.identify);
        expect(record.gs.das).toBe(instance._Store.deviceId);
        expect(instance._Identity.idCache).toBeInstanceOf(LocalStorageVault);

        sdk().logEvent('stored event');
        expect(sessionStorage.getItem(`${storageName}-events`)).toContain(
            'stored event'
        );
    });

    it('keeps the Rokt session ID out of mprtcl-v4 and keeps it, and other integration attributes, in memory', async () => {
        const instance = init({ noRoktFunctional: true });
        await settle();

        sdk().setIntegrationAttribute(OTHER_MODULE_ID, { client_id: 'abc' });
        setRoktSessionId();

        expect(sdk().getIntegrationAttributes(ROKT_MODULE_ID)).toEqual({
            roktSessionId: ROKT_SESSION_ID,
        });
        expect(storedRecord(instance).gs.ia).toEqual({
            [OTHER_MODULE_ID]: { client_id: 'abc' },
        });
        expect(deviceStorage(instance)).not.toContain(ROKT_SESSION_ID);
    });

    it('keeps another attribute stored under the Rokt module', async () => {
        const instance = init({ noRoktFunctional: true });
        await settle();

        sdk().setIntegrationAttribute(ROKT_MODULE_ID, {
            roktSessionId: ROKT_SESSION_ID,
            other: 'kept',
        });

        expect(storedRecord(instance).gs.ia).toEqual({
            [ROKT_MODULE_ID]: { other: 'kept' },
        });
    });

    it("sends the Rokt session ID in this page's batches but keeps it out of stored events and retry batches", async () => {
        const instance = init({ noRoktFunctional: true });
        await settle();
        // Events logged before the Rokt selection go out in a batch of their
        // own, without it; send them first.
        await instance._APIClient.uploader.prepareAndUpload(false, false);
        await settle();
        (global.fetch as jest.Mock).mockClear();
        sdk().setIntegrationAttribute(OTHER_MODULE_ID, { client_id: 'abc' });
        setRoktSessionId();

        sdk().logEvent('rokt event');
        const storedEvents = sessionStorage.getItem(`${storageName}-events`);
        expect(storedEvents).toContain('rokt event');
        expect(storedEvents).toContain('client_id');
        expect(storedEvents).not.toContain(ROKT_SESSION_ID);

        failEventUploads = true;
        await instance._APIClient.uploader.prepareAndUpload(false, false);
        await settle();

        const [firstAttempt] = uploadedBatches();
        expect(
            firstAttempt.integration_attributes[ROKT_MODULE_ID]
        ).toEqual({ roktSessionId: ROKT_SESSION_ID });

        const retryBatches = localStorage.getItem(`${storageName}-batches`);
        expect(retryBatches).toContain(firstAttempt.source_request_id);
        expect(retryBatches).toContain('client_id');
        expect(retryBatches).not.toContain(ROKT_SESSION_ID);
        expect(deviceStorage(instance)).not.toContain(ROKT_SESSION_ID);

        // Queued events still carry it in memory.
        expect(sdk().getIntegrationAttributes(ROKT_MODULE_ID)).toEqual({
            roktSessionId: ROKT_SESSION_ID,
        });
    });

    it('does not read back a Rokt session ID stored on an earlier page, and keeps the rest of mprtcl-v4', async () => {
        // Page 1: no flags.
        const first = init();
        await settle();
        sdk().setIntegrationAttribute(OTHER_MODULE_ID, { client_id: 'abc' });
        setRoktSessionId();
        const deviceId = first._Store.deviceId;
        expect(storedRecord(first).gs.ia[ROKT_MODULE_ID]).toEqual({
            roktSessionId: ROKT_SESSION_ID,
        });

        // Page 2: noRoktFunctional at initialization.
        loadNewPage();
        identityMethods = [];
        const second = init({ noRoktFunctional: true });
        await settle();

        expect(sdk().getIntegrationAttributes(ROKT_MODULE_ID)).toEqual({});
        expect(sdk().getIntegrationAttributes(OTHER_MODULE_ID)).toEqual({
            client_id: 'abc',
        });
        expect(sdk().Identity.getCurrentUser().getMPID()).toBe(mpidFor.identify);
        expect(second._Store.deviceId).toBe(deviceId);
        expect(storedRecord(second).gs.das).toBe(deviceId);
        expect(deviceStorage(second)).not.toContain(ROKT_SESSION_ID);
    });

    it('keeps the Rokt session ID in memory across a user switch without storing it', async () => {
        const instance = init({ noRoktFunctional: true });
        await settle();
        setRoktSessionId();

        sdk().Identity.login({ userIdentities: { customerid: 'customer' } });
        await settle();

        expect(sdk().Identity.getCurrentUser().getMPID()).toBe(mpidFor.login);
        expect(sdk().getIntegrationAttributes(ROKT_MODULE_ID)).toEqual({
            roktSessionId: ROKT_SESSION_ID,
        });
        expect(storedRecord(instance).cu).toBe(mpidFor.login);
        expect(deviceStorage(instance)).not.toContain(ROKT_SESSION_ID);

        sdk().Identity.logout({});
        await settle();
        expect(sdk().getIntegrationAttributes(ROKT_MODULE_ID)).toEqual({
            roktSessionId: ROKT_SESSION_ID,
        });
        expect(deviceStorage(instance)).not.toContain(ROKT_SESSION_ID);
    });

    it('from the page setter, keeps mprtcl-v4, drops the Rokt session ID from it at once, and stores it again once cleared', async () => {
        const instance = init();
        await settle();
        setRoktSessionId();
        // Without the flag it is stored, so the check below can see it.
        expect(deviceStorage(instance)).toContain(ROKT_SESSION_ID);

        instance._RoktManager.setPrivacyControl({ noRoktFunctional: true });
        expect(consent(instance).getNoFunctional()).toBe(false);
        // Nothing mParticle stored is removed.
        expect(storedRecord(instance).cu).toBe(mpidFor.identify);
        expect(deviceStorage(instance)).not.toContain(ROKT_SESSION_ID);

        sdk().setIntegrationAttribute(OTHER_MODULE_ID, { client_id: 'abc' });
        expect(storedRecord(instance).gs.ia).toEqual({
            [OTHER_MODULE_ID]: { client_id: 'abc' },
        });
        expect(sdk().getIntegrationAttributes(ROKT_MODULE_ID)).toEqual({
            roktSessionId: ROKT_SESSION_ID,
        });

        instance._RoktManager.setPrivacyControl({ noRoktFunctional: false });
        expect(storedRecord(instance).gs.ia[ROKT_MODULE_ID]).toEqual({
            roktSessionId: ROKT_SESSION_ID,
        });
    });

    it('never writes back a record read before the page setter turned it on', async () => {
        const instance = init();
        await settle();
        setRoktSessionId();
        // Store keeps a copy of the stored record, read before the change.
        instance._Store.syncPersistenceData();

        instance._RoktManager.setPrivacyControl({ noRoktFunctional: true });
        const save = jest.spyOn(instance._Persistence, 'savePersistence');
        instance._Store.setLocalSessionAttribute('key', 'value');

        expect(save).toHaveBeenCalled();
        expect(deviceStorage(instance)).not.toContain(ROKT_SESSION_ID);
    });

    describe("the Rokt kit's local session attributes (gs.lsa)", () => {
        it('keeps them out of mprtcl-v4 under the flag, and readable on the page', async () => {
            const instance = init({ noRoktFunctional: true });
            await settle();
            instance._Store.setLocalSessionAttribute('key', 'value');

            expect(storedRecord(instance).gs.lsa).toBeUndefined();
            expect(instance._Store.getLocalSessionAttributes()).toEqual({
                key: 'value',
            });
        });

        it("keeps this page's copy through an identity response under the flag", async () => {
            const instance = init({ noRoktFunctional: true });
            await settle();
            instance._Store.setLocalSessionAttribute('key', 'value');
            sdk().Identity.modify({ userIdentities: { customerid: 'customer' } });
            await settle();

            expect(identityMethods).toContain('modify');
            expect(instance._Store.getLocalSessionAttributes()).toEqual({
                key: 'value',
            });
        });

        it.each([
            ['a later page', true],
            ['a re-initialization on the same page', false],
        ])('does not read back ones stored before the flag on %s', async (_label, newPage) => {
            const first = init();
            await settle();
            first._Store.setLocalSessionAttribute('key', 'value');
            expect(storedRecord(first).gs.lsa).toEqual({ key: 'value' });
            if (newPage) {
                loadNewPage();
            }

            const second = init({ noRoktFunctional: true });
            await settle();

            expect(second._Store.getLocalSessionAttributes()).toEqual({});
            expect(storedRecord(second).gs.lsa).toBeUndefined();
        });

        it('stores them and reads them back on a later page as before without the flag', async () => {
            const first = init();
            await settle();
            first._Store.setLocalSessionAttribute('key', 'value');
            expect(storedRecord(first).gs.lsa).toEqual({ key: 'value' });
            loadNewPage();

            const second = init();
            await settle();

            expect(second._Store.getLocalSessionAttributes()).toEqual({
                key: 'value',
            });
            expect(storedRecord(second).gs.lsa).toEqual({ key: 'value' });
        });
    });

    it('leaves storage exactly as noFunctional alone does when both flags are set', async () => {
        init();
        await settle();
        sdk().setIntegrationAttribute(OTHER_MODULE_ID, { client_id: 'abc' });
        setRoktSessionId();
        const page1 = localStorage.getItem(storageName);

        // A returning visitor's page 2, under each set of flags.
        const page2 = async (launcherOptions: Record<string, boolean>) => {
            localStorage.clear();
            sessionStorage.clear();
            localStorage.setItem(storageName, page1);
            identityMethods = [];
            const instance = init(launcherOptions);
            await settle();
            sdk().logEvent('page 2');
            return {
                noFunctional: consent(instance).getNoFunctional(),
                rokt: sdk().getIntegrationAttributes(ROKT_MODULE_ID),
                other: sdk().getIntegrationAttributes(OTHER_MODULE_ID),
                mpid: sdk().Identity.getCurrentUser().getMPID(),
                deviceId: instance._Store.deviceId,
                identityMethods,
                record: localStorage.getItem(storageName),
                events: sessionStorage.getItem(`${storageName}-events`),
                idCache: localStorage.getItem(`${storageName}-id-cache`),
            };
        };

        const noFunctional = await page2({ noFunctional: true });
        const both = await page2({ noFunctional: true, noRoktFunctional: true });

        expect(both).toEqual(noFunctional);
        // Today's noFunctional reads the stored record into memory unchanged.
        expect(both.rokt).toEqual({ roktSessionId: ROKT_SESSION_ID });
        expect(both.record).toBe(page1);
    });

    describe('Rokt session ID in page memory', () => {
        const PAGE_2_ROKT_SESSION_ID = 'rokt-session-2';

        // Page 1, no flags: a failed batch, and optionally a queued event, wait in storage.
        async function leaveEarlierPageQueues(queuedEvent = true): Promise<void> {
            const first = init();
            await settle();
            setRoktSessionId();
            sdk().logEvent('page 1 retry');
            failEventUploads = true;
            await first._APIClient.uploader.prepareAndUpload(false, false);
            await settle();
            failEventUploads = false;
            if (queuedEvent) {
                sdk().logEvent('page 1 queued');
                const eventsKey = `${storageName}-events`;
                const storedEvents = JSON.parse(sessionStorage.getItem(eventsKey));
                storedEvents.forEach(event => {
                    event.SessionId = 'page-1-session';
                });
                sessionStorage.setItem(eventsKey, JSON.stringify(storedEvents));
            }
            expect(
                localStorage.getItem(`${storageName}-batches`)
            ).toContain(ROKT_SESSION_ID);
            (global.fetch as jest.Mock).mockClear();
            loadNewPage();
        }

        it('still sends a failed batch retried from storage, without it', async () => {
            const instance = init({ noRoktFunctional: true });
            await settle();
            // Events logged before the Rokt selection go out in a batch of their
            // own, without it; send them first.
            await instance._APIClient.uploader.prepareAndUpload(false, false);
            await settle();
            (global.fetch as jest.Mock).mockClear();
            setRoktSessionId();
            sdk().logEvent('retried event');

            failEventUploads = true;
            await instance._APIClient.uploader.prepareAndUpload(false, false);
            await settle();
            failEventUploads = false;
            await instance._APIClient.uploader.prepareAndUpload(false, false);
            await settle();

            const [first, retry] = uploadedBatches();
            expect(first.integration_attributes[ROKT_MODULE_ID]).toEqual({
                roktSessionId: ROKT_SESSION_ID,
            });
            expect(retry.source_request_id).toBe(first.source_request_id);
            expect(JSON.stringify(retry.events)).toContain('retried event');
            expect(retry.integration_attributes).toEqual({});
            expect(deviceStorage(instance)).not.toContain(ROKT_SESSION_ID);
        });

        it('keeps it on the Store across a re-initialization on the same page, and sends it with events logged after', async () => {
            init({ noRoktFunctional: true });
            await settle();
            setRoktSessionId();
            sdk().logEvent('queued before re-init');

            const again = init({ noRoktFunctional: true });
            await settle();

            expect(roktSessionIdsOf(again)).toEqual([ROKT_SESSION_ID]);
            expect(sdk().getIntegrationAttributes(ROKT_MODULE_ID)).toEqual({
                roktSessionId: ROKT_SESSION_ID,
            });
            sdk().logEvent('after re-init');
            await again._APIClient.uploader.prepareAndUpload(false, false);
            await settle();
            const find = (name: string) =>
                uploadedBatches().find(uploaded =>
                    JSON.stringify(uploaded.events).includes(name)
                );
            // The queued event comes back from storage without it, so it goes
            // out in a batch of its own.
            expect(find('queued before re-init').integration_attributes).toEqual({});
            expect(
                find('after re-init').integration_attributes[ROKT_MODULE_ID]
            ).toEqual({ roktSessionId: ROKT_SESSION_ID });
            expect(deviceStorage(again)).not.toContain(ROKT_SESSION_ID);
        });

        it('forgets it when re-initialized with a different API key', async () => {
            const first = init({ noRoktFunctional: true });
            await settle();
            setRoktSessionId();
            expect(roktSessionIdsOf(first)).toEqual([ROKT_SESSION_ID]);

            const again = init({ noRoktFunctional: true }, 'other_api_key');
            await settle();

            expect(roktSessionIdsOf(again)).toEqual([]);
            expect(sdk().getIntegrationAttributes(ROKT_MODULE_ID)).toEqual({});
            sdk().logEvent('after different api key re-init');
            await again._APIClient.uploader.prepareAndUpload(false, false);
            await settle();
            const batch = uploadedBatches().find(uploaded =>
                JSON.stringify(uploaded.events).includes(
                    'after different api key re-init'
                )
            );
            expect(batch).toBeDefined();
            expect(JSON.stringify(batch)).not.toContain(ROKT_SESSION_ID);
        });

        it('does not bring it back after mParticle.reset() and a re-initialization', async () => {
            const first = init({ noRoktFunctional: true });
            await settle();
            setRoktSessionId();
            first.reset(first);

            const again = init({ noRoktFunctional: true });
            await settle();

            expect(sdk().getIntegrationAttributes(ROKT_MODULE_ID)).toEqual({});
            sdk().logEvent('after reset');
            await again._APIClient.uploader.prepareAndUpload(false, false);
            await settle();
            const batch = uploadedBatches().find(uploaded =>
                JSON.stringify(uploaded.events).includes('after reset')
            );
            expect(batch).toBeDefined();
            expect(JSON.stringify(batch)).not.toContain(ROKT_SESSION_ID);
        });

        it("does not give one SDK instance another instance's Rokt session ID", async () => {
            const otherName = `${instanceName}-other`;
            const other = (() => {
                mParticle.init(
                    apiKey,
                    {
                        requestConfig: false,
                        workspaceToken: `${workspaceToken}other`,
                        flags: {
                            offlineStorage: '100',
                            eventBatchingIntervalMillis: '60000',
                        },
                        launcherOptions: { noRoktFunctional: true },
                    } as any,
                    otherName
                );
                return (mParticle.getInstance(
                    otherName
                ) as unknown) as IMParticleWebSDKInstance;
            })();
            await settle();
            init({ noRoktFunctional: true });
            await settle();
            setRoktSessionId();

            mParticle
                .getInstance(otherName)
                .Identity.modify({ userIdentities: { customerid: 'other' } });
            await settle();

            expect(
                mParticle.getInstance(otherName).getIntegrationAttributes(ROKT_MODULE_ID)
            ).toEqual({});
            mParticle.getInstance(otherName).logEvent('other instance event');
            await other._APIClient.uploader.prepareAndUpload(false, false);
            await settle();
            const batch = uploadedBatches().find(uploaded =>
                JSON.stringify(uploaded.events).includes('other instance event')
            );
            expect(batch).toBeDefined();
            expect(JSON.stringify(batch)).not.toContain(ROKT_SESSION_ID);
        });

        it("sends an earlier page's retry batches and queued events without one on a later page", async () => {
            await leaveEarlierPageQueues();

            // Page 2: noRoktFunctional, with a Rokt session ID of its own.
            const second = init({ noRoktFunctional: true });
            await settle();
            setRoktSessionId(PAGE_2_ROKT_SESSION_ID);
            await second._APIClient.uploader.prepareAndUpload(false, false);
            await settle();

            const uploaded = uploadedBatches();
            const retry = uploaded.find(batch =>
                JSON.stringify(batch.events).includes('page 1 retry')
            );
            const queued = uploaded.find(batch =>
                JSON.stringify(batch.events).includes('page 1 queued')
            );
            expect(retry.integration_attributes).toEqual({});
            expect(queued.integration_attributes).toEqual({});
            expect(JSON.stringify(uploaded)).not.toContain(ROKT_SESSION_ID);
        });

        // Page 1 queues an event it never sends; page 2 resumes the same SDK
        // session, sets its own Rokt session ID and logs a tagged event.
        async function resumeWithEarlierPageEvent(
            launcherOptions?: Record<string, boolean>
        ) {
            const first = init(launcherOptions);
            await settle();
            setRoktSessionId();
            sdk().logEvent('page 1 unsent');
            const sessionId = first._Store.sessionId;
            (global.fetch as jest.Mock).mockClear();
            loadNewPage();

            const second = init(launcherOptions);
            await settle();
            expect(second._Store.sessionId).toBe(sessionId);
            setRoktSessionId(PAGE_2_ROKT_SESSION_ID);
            sdk().logEvent('page 2 tagged');
            await second._APIClient.uploader.prepareAndUpload(false, false);
            await settle();
            return uploadedBatches();
        }

        it("keeps an earlier page's unsent events out of the batch carrying this page's Rokt session ID in a resumed SDK session", async () => {
            const uploaded = await resumeWithEarlierPageEvent({
                noRoktFunctional: true,
            });
            const find = (name: string) =>
                uploaded.find(batch => JSON.stringify(batch.events).includes(name));

            expect(uploaded).toHaveLength(2);
            expect(JSON.stringify(find('page 1 unsent').events)).not.toContain(
                'page 2 tagged'
            );
            expect(find('page 1 unsent').integration_attributes).toEqual({});
            expect(
                find('page 2 tagged').integration_attributes[ROKT_MODULE_ID]
            ).toEqual({ roktSessionId: PAGE_2_ROKT_SESSION_ID });
        });

        it("batches an earlier page's unsent events with this page's in a resumed SDK session as before without the flag", async () => {
            const uploaded = await resumeWithEarlierPageEvent();

            expect(uploaded).toHaveLength(1);
            expect(JSON.stringify(uploaded[0].events)).toContain('page 1 unsent');
            expect(JSON.stringify(uploaded[0].events)).toContain('page 2 tagged');
            expect(uploaded[0].integration_attributes[ROKT_MODULE_ID]).toEqual({
                roktSessionId: PAGE_2_ROKT_SESSION_ID,
            });
        });

        it("removes an earlier page's one from both stored queues when a page starts with the flag, before any upload", async () => {
            await leaveEarlierPageQueues();
            expect(
                sessionStorage.getItem(`${storageName}-events`)
            ).toContain(ROKT_SESSION_ID);

            const second = init({ noRoktFunctional: true });

            expect(second._APIClient.uploader).toBeTruthy();
            expect(uploadedBatches()).toHaveLength(0);
            const batches = localStorage.getItem(`${storageName}-batches`);
            const events = sessionStorage.getItem(`${storageName}-events`);
            expect(batches).toContain('page 1 retry');
            expect(events).toContain('page 1 queued');
            expect(batches).not.toContain(ROKT_SESSION_ID);
            expect(events).not.toContain(ROKT_SESSION_ID);
        });

        it("sends an earlier page's queued event and retry batch without one once a later page sets the flag", async () => {
            await leaveEarlierPageQueues();

            const second = init();
            await settle();
            setRoktSessionId(PAGE_2_ROKT_SESSION_ID);
            sdk().logEvent('page 2 queued');
            second._RoktManager.setPrivacyControl({ noRoktFunctional: true });
            expect(deviceStorage(second)).not.toContain(ROKT_SESSION_ID);
            await second._APIClient.uploader.prepareAndUpload(false, false);
            await settle();

            const uploaded = uploadedBatches();
            const find = (name: string) =>
                uploaded.find(batch => JSON.stringify(batch.events).includes(name));
            expect(find('page 1 retry').integration_attributes).toEqual({});
            expect(find('page 1 queued').integration_attributes).toEqual({});
            expect(
                find('page 2 queued').integration_attributes[ROKT_MODULE_ID]
            ).toEqual({ roktSessionId: PAGE_2_ROKT_SESSION_ID });
            expect(JSON.stringify(uploaded)).not.toContain(ROKT_SESSION_ID);
        });

        it("sends an earlier page's retry batch that failed again on a later page, and that page's own retry from storage, without one once it sets the flag", async () => {
            await leaveEarlierPageQueues(false);

            const second = init();
            await settle();
            setRoktSessionId(PAGE_2_ROKT_SESSION_ID);
            sdk().logEvent('page 2 retry');
            failEventUploads = true;
            await second._APIClient.uploader.prepareAndUpload(false, false);
            await settle();
            failEventUploads = false;
            second._RoktManager.setPrivacyControl({ noRoktFunctional: true });
            expect(deviceStorage(second)).not.toContain(ROKT_SESSION_ID);
            (global.fetch as jest.Mock).mockClear();
            await second._APIClient.uploader.prepareAndUpload(false, false);
            await settle();

            const uploaded = uploadedBatches();
            const find = (name: string) =>
                uploaded.find(batch => JSON.stringify(batch.events).includes(name));
            expect(find('page 1 retry').integration_attributes).toEqual({});
            expect(find('page 2 retry').integration_attributes).toEqual({});
            expect(JSON.stringify(uploaded)).not.toContain(ROKT_SESSION_ID);
        });

        it("sends an earlier page's later retry batches without one when the page sets the flag while the first is uploading", async () => {
            const first = init();
            await settle();
            setRoktSessionId();
            failEventUploads = true;
            for (const name of ['page 1 retry 1', 'page 1 retry 2', 'page 1 retry 3']) {
                sdk().logEvent(name);
                await first._APIClient.uploader.prepareAndUpload(false, false);
                await settle();
            }
            failEventUploads = false;
            (global.fetch as jest.Mock).mockClear();
            loadNewPage();

            const second = init();
            await settle();
            setRoktSessionId(PAGE_2_ROKT_SESSION_ID);
            sdk().logEvent('page 2 event');
            const fetchMock = global.fetch as jest.Mock;
            const reply = fetchMock.getMockImplementation();
            let release: () => void;
            const held = new Promise<void>(resolve => (release = resolve));
            fetchMock.mockImplementationOnce(async (url, options) => {
                await held;
                return reply(url, options);
            });
            const upload = second._APIClient.uploader.prepareAndUpload(false, false);
            await flush();
            expect(uploadedBatches()).toHaveLength(1);
            second._RoktManager.setPrivacyControl({ noRoktFunctional: true });
            release();
            await upload;
            await settle();

            const uploaded = uploadedBatches();
            const find = (name: string) =>
                uploaded.find(batch => JSON.stringify(batch.events).includes(name));
            expect(uploaded).toHaveLength(4);
            expect(uploaded[0]).toBe(find('page 1 retry 1'));
            expect(find('page 1 retry 2').integration_attributes).toEqual({});
            expect(find('page 1 retry 3').integration_attributes).toEqual({});
            expect(
                find('page 2 event').integration_attributes[ROKT_MODULE_ID]
            ).toEqual({ roktSessionId: PAGE_2_ROKT_SESSION_ID });
            expect(JSON.stringify(uploaded.slice(1))).not.toContain(ROKT_SESSION_ID);
        });

        it('splits an already-built mixed batch when noRoktFunctional turns on while an earlier batch is uploading', async () => {
            const first = init();
            await settle();
            setRoktSessionId();
            failEventUploads = true;
            sdk().logEvent('page 1 retry');
            await first._APIClient.uploader.prepareAndUpload(false, false);
            await settle();
            failEventUploads = false;
            sdk().logEvent('page 1 unsent');
            const sessionId = first._Store.sessionId;
            (global.fetch as jest.Mock).mockClear();
            loadNewPage();

            const second = init();
            await settle();
            expect(second._Store.sessionId).toBe(sessionId);
            setRoktSessionId(PAGE_2_ROKT_SESSION_ID);
            sdk().logEvent('page 2 tagged');

            const fetchMock = global.fetch as jest.Mock;
            const reply = fetchMock.getMockImplementation();
            let release: () => void;
            const held = new Promise<void>(resolve => (release = resolve));
            fetchMock.mockImplementationOnce(async (url, options) => {
                await held;
                return reply(url, options);
            });

            const upload = second._APIClient.uploader.prepareAndUpload(
                false,
                false
            );
            await flush();
            expect(uploadedBatches()).toHaveLength(1);
            second._RoktManager.setPrivacyControl({ noRoktFunctional: true });
            release();
            await upload;
            await settle();

            const uploaded = uploadedBatches();
            expect(uploaded).toHaveLength(3);
            expect(JSON.stringify(uploaded[0].events)).toContain(
                'page 1 retry'
            );
            expect(JSON.stringify(uploaded[1].events)).toContain(
                'page 1 unsent'
            );
            expect(JSON.stringify(uploaded[1].events)).not.toContain(
                'page 2 tagged'
            );
            expect(JSON.stringify(uploaded[2].events)).toContain(
                'page 2 tagged'
            );
            expect(JSON.stringify(uploaded[2].events)).not.toContain(
                'page 1 unsent'
            );
            expect(uploaded[1].integration_attributes).toEqual({});
            expect(
                uploaded[2].integration_attributes[ROKT_MODULE_ID]
            ).toEqual({ roktSessionId: PAGE_2_ROKT_SESSION_ID });
            expect(uploaded[1].source_request_id).not.toBe(
                uploaded[2].source_request_id
            );
            expect(JSON.stringify(uploaded.slice(1))).not.toContain(
                ROKT_SESSION_ID
            );
        });

        it('splits an already-built mixed batch held in memory after storage refuses it when noRoktFunctional turns on', async () => {
            const first = init();
            await settle();
            setRoktSessionId();
            sdk().logEvent('page 1 unsent');
            const sessionId = first._Store.sessionId;
            (global.fetch as jest.Mock).mockClear();
            loadNewPage();

            const second = init();
            await settle();
            expect(second._Store.sessionId).toBe(sessionId);
            setRoktSessionId(PAGE_2_ROKT_SESSION_ID);
            sdk().logEvent('page 2 tagged');

            const storeSpy = jest
                .spyOn(LocalStorageVault.prototype, 'store')
                .mockReturnValue(StorageResult.Unavailable);
            failEventUploads = true;
            try {
                await second._APIClient.uploader.prepareAndUpload(false, false);
                await settle();
            } finally {
                storeSpy.mockRestore();
            }

            const initialAttempts = uploadedBatches();
            expect(initialAttempts).toHaveLength(1);
            expect(JSON.stringify(initialAttempts[0].events)).toContain(
                'page 1 unsent'
            );
            expect(JSON.stringify(initialAttempts[0].events)).toContain(
                'page 2 tagged'
            );

            failEventUploads = false;
            second._RoktManager.setPrivacyControl({ noRoktFunctional: true });
            (global.fetch as jest.Mock).mockClear();
            await second._APIClient.uploader.prepareAndUpload(false, false);
            await settle();

            const uploaded = uploadedBatches();
            expect(uploaded).toHaveLength(2);
            expect(JSON.stringify(uploaded[0].events)).toContain(
                'page 1 unsent'
            );
            expect(JSON.stringify(uploaded[0].events)).not.toContain(
                'page 2 tagged'
            );
            expect(JSON.stringify(uploaded[1].events)).toContain(
                'page 2 tagged'
            );
            expect(JSON.stringify(uploaded[1].events)).not.toContain(
                'page 1 unsent'
            );
            expect(uploaded[0].integration_attributes).toEqual({});
            expect(
                uploaded[1].integration_attributes[ROKT_MODULE_ID]
            ).toEqual({ roktSessionId: PAGE_2_ROKT_SESSION_ID });
            expect(uploaded[0].source_request_id).not.toBe(
                initialAttempts[0].source_request_id
            );
            expect(uploaded[1].source_request_id).not.toBe(
                initialAttempts[0].source_request_id
            );
            expect(uploaded[0].source_request_id).not.toBe(
                uploaded[1].source_request_id
            );
            expect(JSON.stringify(uploaded)).not.toContain(ROKT_SESSION_ID);
            const batchOrder = (second._APIClient.uploader as any)
                .batchOrder as Map<string, number>;
            expect(batchOrder.size).toBe(0);
        });

        it('tracks fragment 0 in batchOrder and drops the pre-split ID when fragment 0 retries after a 5xx', async () => {
            const first = init();
            await settle();
            setRoktSessionId();
            sdk().logEvent('page 1 unsent');
            const sessionId = first._Store.sessionId;
            (global.fetch as jest.Mock).mockClear();
            loadNewPage();

            const second = init();
            await settle();
            expect(second._Store.sessionId).toBe(sessionId);
            setRoktSessionId(PAGE_2_ROKT_SESSION_ID);
            sdk().logEvent('page 2 tagged');

            const storeSpy = jest
                .spyOn(LocalStorageVault.prototype, 'store')
                .mockReturnValue(StorageResult.Unavailable);
            failEventUploads = true;
            try {
                await second._APIClient.uploader.prepareAndUpload(false, false);
                await settle();
            } finally {
                storeSpy.mockRestore();
            }

            const initialAttempts = uploadedBatches();
            expect(initialAttempts).toHaveLength(1);
            const originalBatchId = initialAttempts[0].source_request_id;

            failEventUploads = false;
            second._RoktManager.setPrivacyControl({ noRoktFunctional: true });
            const fetchMock = global.fetch as jest.Mock;
            fetchMock.mockClear();
            fetchMock.mockImplementationOnce(async () => ({ status: 503 }));

            await second._APIClient.uploader.prepareAndUpload(false, false);
            await settle();

            const failedSplitAttempt = uploadedBatches();
            expect(failedSplitAttempt).toHaveLength(1);
            const fragment0Id = failedSplitAttempt[0].source_request_id;
            expect(fragment0Id).not.toBe(originalBatchId);

            const batchOrder = (second._APIClient.uploader as any)
                .batchOrder as Map<string, number>;
            expect(batchOrder.has(originalBatchId)).toBe(false);
            expect(batchOrder.has(fragment0Id)).toBe(true);
            expect(batchOrder.size).toBe(2);

            fetchMock.mockClear();
            await second._APIClient.uploader.prepareAndUpload(false, false);
            await settle();

            const retried = uploadedBatches();
            expect(retried).toHaveLength(2);
            expect(retried[0].source_request_id).toBe(fragment0Id);
            expect(retried[1].source_request_id).not.toBe(originalBatchId);
            expect(retried[1].source_request_id).not.toBe(fragment0Id);
            expect(batchOrder.size).toBe(0);
        });

        it('keeps each event page Rokt session ID when splitting a mixed batch with multiple page IDs', async () => {
            const instance = init();
            await settle();
            setRoktSessionId(ROKT_SESSION_ID);
            failEventUploads = true;
            sdk().logEvent('earlier retry');
            await instance._APIClient.uploader.prepareAndUpload(false, false);
            await settle();
            failEventUploads = false;
            sdk().logEvent('page id A');
            instance._Store.integrationAttributes = {
                ...instance._Store.integrationAttributes,
                [ROKT_MODULE_ID]: {
                    ...instance._Store.integrationAttributes[ROKT_MODULE_ID],
                },
            };
            setRoktSessionId(PAGE_2_ROKT_SESSION_ID);
            sdk().logEvent('page id B');
            (global.fetch as jest.Mock).mockClear();

            const fetchMock = global.fetch as jest.Mock;
            const reply = fetchMock.getMockImplementation();
            let release: () => void;
            const held = new Promise<void>(resolve => (release = resolve));
            fetchMock.mockImplementationOnce(async (url, options) => {
                await held;
                return reply(url, options);
            });

            const upload = instance._APIClient.uploader.prepareAndUpload(
                false,
                false
            );
            await flush();
            expect(uploadedBatches()).toHaveLength(1);
            instance._RoktManager.setPrivacyControl({ noRoktFunctional: true });
            release();
            await upload;
            await settle();

            const uploaded = uploadedBatches();
            expect(uploaded).toHaveLength(3);
            expect(JSON.stringify(uploaded[0].events)).toContain(
                'earlier retry'
            );
            expect(JSON.stringify(uploaded[1].events)).toContain('page id A');
            expect(JSON.stringify(uploaded[1].events)).not.toContain(
                'page id B'
            );
            expect(
                uploaded[1].integration_attributes[ROKT_MODULE_ID]
            ).toEqual({ roktSessionId: ROKT_SESSION_ID });
            expect(JSON.stringify(uploaded[2].events)).toContain('page id B');
            expect(JSON.stringify(uploaded[2].events)).not.toContain(
                'page id A'
            );
            expect(
                uploaded[2].integration_attributes[ROKT_MODULE_ID]
            ).toEqual({ roktSessionId: PAGE_2_ROKT_SESSION_ID });
            expect(uploaded[1].source_request_id).not.toBe(
                uploaded[2].source_request_id
            );
        });

        it('preserves onCreateBatch redaction of roktSessionId on a mixed batch when noRoktFunctional turns on', async () => {
            const first = init();
            await settle();
            setRoktSessionId();
            failEventUploads = true;
            sdk().logEvent('page 1 retry');
            await first._APIClient.uploader.prepareAndUpload(false, false);
            await settle();
            failEventUploads = false;
            sdk().logEvent('page 1 unsent');
            const sessionId = first._Store.sessionId;
            (global.fetch as jest.Mock).mockClear();
            loadNewPage();

            mParticle.init(
                apiKey,
                {
                    requestConfig: false,
                    workspaceToken,
                    flags: {
                        offlineStorage: '100',
                        eventBatchingIntervalMillis: '60000',
                    },
                    onCreateBatch: (batch: any) => {
                        if (
                            batch.integration_attributes &&
                            batch.integration_attributes[ROKT_MODULE_ID]
                        ) {
                            delete batch.integration_attributes[ROKT_MODULE_ID]
                                .roktSessionId;
                        }
                        return batch;
                    },
                } as any,
                instanceName
            );
            const second = (sdk() as unknown) as IMParticleWebSDKInstance;
            await settle();
            expect(second._Store.sessionId).toBe(sessionId);
            setRoktSessionId(PAGE_2_ROKT_SESSION_ID);
            sdk().logEvent('page 2 tagged');

            const fetchMock = global.fetch as jest.Mock;
            const reply = fetchMock.getMockImplementation();
            let release: () => void;
            const held = new Promise<void>(resolve => (release = resolve));
            fetchMock.mockImplementationOnce(async (url, options) => {
                await held;
                return reply(url, options);
            });

            const upload = second._APIClient.uploader.prepareAndUpload(
                false,
                false
            );
            await flush();
            expect(uploadedBatches()).toHaveLength(1);
            second._RoktManager.setPrivacyControl({ noRoktFunctional: true });
            release();
            await upload;
            await settle();

            const uploaded = uploadedBatches();
            expect(uploaded).toHaveLength(2);
            expect(JSON.stringify(uploaded[1].events)).toContain(
                'page 1 unsent'
            );
            expect(JSON.stringify(uploaded[1].events)).toContain(
                'page 2 tagged'
            );
            expect(
                uploaded[1].integration_attributes[ROKT_MODULE_ID]
            ).toEqual({});
            expect(JSON.stringify(uploaded.slice(1))).not.toContain(
                PAGE_2_ROKT_SESSION_ID
            );
            expect(JSON.stringify(uploaded.slice(1))).not.toContain(
                ROKT_SESSION_ID
            );
        });

        it('carries batchOrder across a retried split fragment and cleans it up on retry and quota trimming', async () => {
            const first = init();
            await settle();
            setRoktSessionId();
            failEventUploads = true;
            sdk().logEvent('page 1 retry');
            await first._APIClient.uploader.prepareAndUpload(false, false);
            await settle();
            failEventUploads = false;
            sdk().logEvent('page 1 unsent');
            const sessionId = first._Store.sessionId;
            (global.fetch as jest.Mock).mockClear();
            loadNewPage();

            const second = init();
            await settle();
            expect(second._Store.sessionId).toBe(sessionId);
            setRoktSessionId(PAGE_2_ROKT_SESSION_ID);
            sdk().logEvent('page 2 tagged');

            const fetchMock = global.fetch as jest.Mock;
            const reply = fetchMock.getMockImplementation();
            let release: () => void;
            const held = new Promise<void>(resolve => (release = resolve));
            fetchMock
                .mockImplementationOnce(async (url, options) => {
                    await held;
                    return reply(url, options);
                })
                .mockImplementationOnce(reply)
                .mockImplementationOnce(async () => ({ status: 503 }));

            const upload = second._APIClient.uploader.prepareAndUpload(
                false,
                false
            );
            await flush();
            expect(uploadedBatches()).toHaveLength(1);
            second._RoktManager.setPrivacyControl({ noRoktFunctional: true });
            release();
            await upload;
            await settle();

            const uploader = second._APIClient.uploader as any;
            const batchOrder = uploader.batchOrder as Map<string, number>;
            const firstAttempt = uploadedBatches();
            expect(firstAttempt).toHaveLength(3);
            const splitFragmentId = firstAttempt[2].source_request_id;
            expect(batchOrder.size).toBe(1);
            expect(batchOrder.has(splitFragmentId)).toBe(true);
            expect(batchOrder.has(firstAttempt[1].source_request_id)).toBe(
                false
            );

            sdk().logEvent('page 2 newer');
            const batchVault: LocalStorageVault<any[]> = uploader.batchVault;
            const realStore = batchVault.store.bind(batchVault);
            const storeSpy = jest
                .spyOn(batchVault, 'store')
                .mockImplementation((items: any[]) =>
                    items.length > 1
                        ? StorageResult.QuotaExceeded
                        : realStore(items)
                );
            failEventUploads = true;
            (global.fetch as jest.Mock).mockClear();
            try {
                await second._APIClient.uploader.prepareAndUpload(false, false);
                await settle();
            } finally {
                storeSpy.mockRestore();
            }

            const failedRetry = uploadedBatches();
            expect(failedRetry).toHaveLength(1);
            expect(JSON.stringify(failedRetry[0].events)).toContain(
                'page 2 tagged'
            );
            expect(batchOrder.has(splitFragmentId)).toBe(false);

            failEventUploads = false;
            (global.fetch as jest.Mock).mockClear();
            await second._APIClient.uploader.prepareAndUpload(false, false);
            await settle();

            const finalUploaded = uploadedBatches();
            expect(finalUploaded).toHaveLength(1);
            expect(JSON.stringify(finalUploaded[0].events)).toContain(
                'page 2 newer'
            );
            expect(batchOrder.size).toBe(0);
        });

        it('removes a stored one from mprtcl-v4 and both queues as soon as the page sets the flag', async () => {
            const instance = init();
            await settle();
            setRoktSessionId();
            sdk().logEvent('retried event');
            failEventUploads = true;
            await instance._APIClient.uploader.prepareAndUpload(false, false);
            await settle();
            failEventUploads = false;
            sdk().logEvent('queued event');
            expect(storedRecord(instance).gs.ia[ROKT_MODULE_ID]).toEqual({
                roktSessionId: ROKT_SESSION_ID,
            });
            expect(
                localStorage.getItem(`${storageName}-batches`)
            ).toContain(ROKT_SESSION_ID);
            expect(
                sessionStorage.getItem(`${storageName}-events`)
            ).toContain(ROKT_SESSION_ID);

            instance._RoktManager.setPrivacyControl({ noRoktFunctional: true });

            expect(deviceStorage(instance)).not.toContain(ROKT_SESSION_ID);
            expect(
                localStorage.getItem(`${storageName}-batches`)
            ).toContain('retried event');
            expect(
                sessionStorage.getItem(`${storageName}-events`)
            ).toContain('queued event');

            // The queued event, in memory, keeps it; the retry read back from
            // storage goes out without it.
            (global.fetch as jest.Mock).mockClear();
            await instance._APIClient.uploader.prepareAndUpload(false, false);
            await settle();
            const uploaded = uploadedBatches();
            const find = (name: string) =>
                uploaded.find(batch => JSON.stringify(batch.events).includes(name));
            expect(uploaded).toHaveLength(2);
            expect(find('retried event').integration_attributes).toEqual({});
            expect(
                find('queued event').integration_attributes[ROKT_MODULE_ID]
            ).toEqual({ roktSessionId: ROKT_SESSION_ID });
        });

        it("never keeps an earlier page's one that a write-back of the stored record carries", async () => {
            init();
            await settle();
            setRoktSessionId();
            const earlierRecord = localStorage.getItem(storageName);
            loadNewPage();
            const second = init({ noRoktFunctional: true });
            await settle();

            localStorage.setItem(storageName, earlierRecord);
            second._Persistence.saveUserCookieSyncDatesToPersistence(
                mpidFor.identify,
                { 5: 1 }
            );
            const again = init({ noRoktFunctional: true });
            await settle();

            expect(sdk().getIntegrationAttributes(ROKT_MODULE_ID)).toEqual({});
            sdk().logEvent('after write-back');
            await again._APIClient.uploader.prepareAndUpload(false, false);
            await settle();
            const batch = uploadedBatches().find(uploaded =>
                JSON.stringify(uploaded.events).includes('after write-back')
            );
            expect(batch.integration_attributes).toEqual({});
        });

        it('leaves both stored queues alone when offline storage is off', async () => {
            sessionStorage.setItem(`${storageName}-events`, 'events');
            localStorage.setItem(`${storageName}-batches`, 'batches');
            mParticle.init(
                apiKey,
                {
                    requestConfig: false,
                    workspaceToken,
                    flags: { offlineStorage: '0' },
                    launcherOptions: { noRoktFunctional: true },
                } as any,
                instanceName
            );
            await settle();
            sdk().logEvent('queued');
            const instance = (sdk() as unknown) as IMParticleWebSDKInstance;

            instance._APIClient.uploader.rewriteStoredRoktSessionIds();

            expect(sessionStorage.getItem(`${storageName}-events`)).toBe('events');
            expect(localStorage.getItem(`${storageName}-batches`)).toBe('batches');
        });

        it('keeps it through Identity.modify after the page clears the flag', async () => {
            const instance = init();
            await settle();
            instance._RoktManager.setPrivacyControl({ noRoktFunctional: true });
            setRoktSessionId();
            expect(deviceStorage(instance)).not.toContain(ROKT_SESSION_ID);

            instance._RoktManager.setPrivacyControl({ noRoktFunctional: false });
            sdk().Identity.modify({ userIdentities: { customerid: 'customer' } });
            await settle();

            expect(identityMethods).toContain('modify');
            expect(sdk().getIntegrationAttributes(ROKT_MODULE_ID)).toEqual({
                roktSessionId: ROKT_SESSION_ID,
            });
            expect(storedRecord(instance).gs.ia[ROKT_MODULE_ID]).toEqual({
                roktSessionId: ROKT_SESSION_ID,
            });
        });

        it('restores mprtcl-v4 and every cookie sync when noFunctional is cleared and noRoktFunctional stays set', async () => {
            const instance = init();
            await settle();
            setRoktSessionId();

            instance._RoktManager.setPrivacyControl({
                noFunctional: true,
                noRoktFunctional: true,
            });
            instance._RoktManager.setPrivacyControl({ noFunctional: false });

            expect(isStoredRecordPurged(instance)).toBe(false);
            expect(instance._Persistence.getPersistence()).not.toBeNull();
            expect(storedRecord(instance).cu).toBe(mpidFor.identify);
            expect(deviceStorage(instance)).not.toContain(ROKT_SESSION_ID);

            instance._Store.pixelConfigurations = [
                {
                    name: 'TestPixel',
                    moduleId: 5,
                    esId: 24053,
                    isDebug: true,
                    isProduction: true,
                    settings: {},
                    frequencyCap: 14,
                    pixelUrl: 'https://test.com',
                    redirectUrl: '?redirect=https://redirect.com&mpid=%%mpid%%',
                },
            ];
            const performCookieSync = jest.fn();
            instance._CookieSyncManager.performCookieSync = performCookieSync;
            instance._CookieSyncManager.attemptCookieSync(mpidFor.identify);

            expect(performCookieSync).toHaveBeenCalledTimes(1);
            expect(performCookieSync.mock.calls[0][1]).toBe('5');
        });

        describe.each([
            ['null', null],
            ['an empty map', {}],
        ])('once the page removes it with %s', (_, removal) => {
            async function removeIt(): Promise<void> {
                init({ noRoktFunctional: true });
                await settle();
                setRoktSessionId();
                sdk().setIntegrationAttribute(ROKT_MODULE_ID, removal);
            }

            it('does not bring it back on Identity.modify', async () => {
                await removeIt();
                sdk().Identity.modify({ userIdentities: { customerid: 'customer' } });
                await settle();

                expect(identityMethods).toContain('modify');
                expect(sdk().getIntegrationAttributes(ROKT_MODULE_ID)).toEqual({});
            });

            it('does not bring it back on a re-initialization or send it with later events', async () => {
                await removeIt();
                const again = init({ noRoktFunctional: true });
                await settle();

                expect(sdk().getIntegrationAttributes(ROKT_MODULE_ID)).toEqual({});
                sdk().logEvent('after removal');
                await again._APIClient.uploader.prepareAndUpload(false, false);
                await settle();
                const batch = uploadedBatches().find(uploaded =>
                    JSON.stringify(uploaded.events).includes('after removal')
                );
                expect(JSON.stringify(batch)).not.toContain(ROKT_SESSION_ID);
            });
        });

        // Holds the next request until release() is called.
        function holdNextRequest(): () => void {
            const fetchMock = global.fetch as jest.Mock;
            const reply = fetchMock.getMockImplementation();
            let release: () => void;
            const held = new Promise<void>(resolve => (release = resolve));
            fetchMock.mockImplementationOnce(async (url, options) => {
                await held;
                return reply(url, options);
            });
            return () => release();
        }

        function findUploaded(name: string) {
            return uploadedBatches().find(batch =>
                JSON.stringify(batch.events).includes(name)
            );
        }

        it("sends a batch this page builds from an earlier page's restored event without the old ID when the flag turns on mid-upload", async () => {
            await leaveEarlierPageQueues();

            const second = init();
            await settle();
            setRoktSessionId(PAGE_2_ROKT_SESSION_ID);
            sdk().logEvent('page 2 event');
            const release = holdNextRequest();
            const upload = second._APIClient.uploader.prepareAndUpload(false, false);
            await flush();
            expect(uploadedBatches()).toHaveLength(1);
            second._RoktManager.setPrivacyControl({ noRoktFunctional: true });
            release();
            await upload;
            await settle();

            const uploaded = uploadedBatches();
            // The first request, an earlier page's retry, left before the opt-out.
            expect(uploaded[0]).toEqual(findUploaded('page 1 retry'));
            expect(findUploaded('page 1 queued').integration_attributes).toEqual({});
            expect(
                findUploaded('page 2 event').integration_attributes[ROKT_MODULE_ID]
            ).toEqual({ roktSessionId: PAGE_2_ROKT_SESSION_ID });
            expect(JSON.stringify(uploaded.slice(1))).not.toContain(ROKT_SESSION_ID);
        });

        it("does not treat an earlier page's hydrated one as current when the flag arrives after initialization", async () => {
            init();
            await settle();
            setRoktSessionId();
            loadNewPage();

            // Without the flag yet, page 2 reads mprtcl-v4 in as it always has.
            const second = init();
            await settle();
            expect(sdk().getIntegrationAttributes(ROKT_MODULE_ID)).toEqual({
                roktSessionId: ROKT_SESSION_ID,
            });
            (global.fetch as jest.Mock).mockClear();
            sdk().logEvent('before the flag');
            second._RoktManager.setPrivacyControl({ noRoktFunctional: true });
            sdk().logEvent('after the flag');
            sdk().Identity.modify({ userIdentities: { customerid: 'customer' } });
            await settle();

            expect(identityMethods).toContain('modify');
            expect(sdk().getIntegrationAttributes(ROKT_MODULE_ID)).toEqual({});
            await second._APIClient.uploader.prepareAndUpload(false, false);
            await settle();
            expect(findUploaded('before the flag')).toBeTruthy();
            expect(findUploaded('after the flag')).toBeTruthy();
            expect(JSON.stringify(uploadedBatches())).not.toContain(ROKT_SESSION_ID);
            expect(deviceStorage(second)).not.toContain(ROKT_SESSION_ID);
        });

        it('keeps the first ID on a batch tagged with it after the page sets a second one', async () => {
            mParticle.init(
                apiKey,
                {
                    requestConfig: false,
                    workspaceToken,
                    flags: {
                        offlineStorage: '0',
                        eventBatchingIntervalMillis: '60000',
                    },
                    launcherOptions: { noRoktFunctional: true },
                } as any,
                instanceName
            );
            await settle();
            const instance = (sdk() as unknown) as IMParticleWebSDKInstance;
            setRoktSessionId();
            sdk().logEvent('first id');
            // Without offline storage a failed batch waits in memory. The login
            // response reads mprtcl-v4 into a new Store object, so the waiting
            // batch keeps its own copy of the first ID.
            failEventUploads = true;
            await instance._APIClient.uploader.prepareAndUpload(false, false);
            sdk().Identity.login({ userIdentities: { customerid: 'customer' } });
            await settle();
            setRoktSessionId(PAGE_2_ROKT_SESSION_ID);
            sdk().logEvent('second id');
            failEventUploads = false;
            (global.fetch as jest.Mock).mockClear();
            await instance._APIClient.uploader.prepareAndUpload(false, false);
            await settle();

            expect(
                findUploaded('first id').integration_attributes[ROKT_MODULE_ID]
            ).toEqual({ roktSessionId: ROKT_SESSION_ID });
            expect(
                findUploaded('second id').integration_attributes[ROKT_MODULE_ID]
            ).toEqual({ roktSessionId: PAGE_2_ROKT_SESSION_ID });
            expect(deviceStorage(instance)).not.toContain('rokt-session-');
        });

        it("sends this page's own ID with an event it queued before turning the flag on and re-initializing", async () => {
            init();
            await settle();
            setRoktSessionId();
            sdk().logEvent('queued before the flag');

            const again = init({ noRoktFunctional: true });
            await settle();
            expect(deviceStorage(again)).not.toContain(ROKT_SESSION_ID);
            await again._APIClient.uploader.prepareAndUpload(false, false);
            await settle();

            expect(
                findUploaded('queued before the flag').integration_attributes[
                    ROKT_MODULE_ID
                ]
            ).toEqual({ roktSessionId: ROKT_SESSION_ID });
        });

        it('stores and sends Rokt session IDs as before without the flag', async () => {
            await leaveEarlierPageQueues();

            const second = init();
            await settle();
            setRoktSessionId(PAGE_2_ROKT_SESSION_ID);
            sdk().logEvent('page 2 event');
            expect(storedRecord(second).gs.ia[ROKT_MODULE_ID]).toEqual({
                roktSessionId: PAGE_2_ROKT_SESSION_ID,
            });
            expect(
                sessionStorage.getItem(`${storageName}-events`)
            ).toContain(PAGE_2_ROKT_SESSION_ID);
            await second._APIClient.uploader.prepareAndUpload(false, false);
            await settle();

            // An earlier page's retry and queued event keep their own ID.
            expect(
                findUploaded('page 1 retry').integration_attributes[ROKT_MODULE_ID]
            ).toEqual({ roktSessionId: ROKT_SESSION_ID });
            expect(
                findUploaded('page 1 queued').integration_attributes[ROKT_MODULE_ID]
            ).toEqual({ roktSessionId: ROKT_SESSION_ID });
            expect(
                findUploaded('page 2 event').integration_attributes[ROKT_MODULE_ID]
            ).toEqual({ roktSessionId: PAGE_2_ROKT_SESSION_ID });
        });

        it('keeps each Rokt session ID once, newest last, however often the page sets it or sends batches', async () => {
            const instance = init({ noRoktFunctional: true });
            await settle();
            for (let cycle = 0; cycle < 3; cycle++) {
                setRoktSessionId();
                sdk().logEvent(`cycle ${cycle}`);
                await instance._APIClient.uploader.prepareAndUpload(false, false);
                await settle();
            }
            expect(roktSessionIdsOf(instance)).toEqual([ROKT_SESSION_ID]);

            setRoktSessionId(PAGE_2_ROKT_SESSION_ID);
            setRoktSessionId();
            expect(roktSessionIdsOf(instance)).toEqual([
                PAGE_2_ROKT_SESSION_ID,
                ROKT_SESSION_ID,
            ]);
        });
    });
});
