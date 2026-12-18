import Constants from '../../src/constants';
import sinon from 'sinon';
import { expect } from 'chai';
import fetchMock from 'fetch-mock/esm/client';
import { urls, apiKey,
    testMPID,
    MPConfig,
} from './config/constants';
import Utils from './config/utils';
import { IMParticleInstanceManager, SDKInitConfig } from '../../src/sdkRuntimeModels';
import { IKitConfigs } from '../../src/configAPIClient';
import KitFilterHelper from '../../src/kitFilterHelper';
import { EventType, MessageType } from '../../src/types';
import { ButtonTracker, resetButtonTracking } from '../../src/buttonTracking/buttonTracker';
import type { ISDKModuleRegistry } from '../../src/sdkModuleTypes';

const { waitForCondition, fetchMockSuccess, deleteAllCookies } = Utils;

declare global {
    interface Window {
        mParticle: IMParticleInstanceManager;
    }
}

const registerModule: ISDKModuleRegistry['_registerModule'] = (name, module) =>
    ((window.mParticle as unknown) as ISDKModuleRegistry)._registerModule(name, module);

const hasIdentifyReturned = () => {
    return window.mParticle.Identity.getCurrentUser()?.getMPID() === testMPID;
};

describe('feature-flags', () => {
    describe('user audiences', () => {
        beforeEach(() => {
            window.mParticle._resetForTests(MPConfig);
            fetchMock.config.overwriteRoutes = true;
            fetchMock.post(urls.events, 200);
            fetchMockSuccess(urls.identify, {
                mpid: testMPID, is_logged_in: false
            });
            window.mParticle.init(apiKey, window.mParticle.config);
        });

        afterEach(() => {
            fetchMock.restore();
            sinon.restore();
        });

        it('should not be able to access user audience API if feature flag is false', async () => {
            window.mParticle.config.flags = {
                audienceAPI: 'False'
            };

            // initialize mParticle with feature flag 
            window.mParticle.init(apiKey, window.mParticle.config);
            await waitForCondition(hasIdentifyReturned);

            const bond = sinon.spy(window.mParticle.getInstance().Logger, 'error');
            window.mParticle.Identity.getCurrentUser().getUserAudiences();

            bond.called.should.eql(true);
            bond.getCalls()[0].args[0].should.eql(
                Constants.Messages.ErrorMessages.AudienceAPINotEnabled
            );
        });

        it('should be able to call user audience API if feature flag is false', async () => {
            const userAudienceUrl = `https://${Constants.DefaultBaseUrls.userAudienceUrl}${apiKey}/audience`;
            const audienceMembershipServerResponse = {
                ct: 1710441407915,
                dt: 'cam',
                id: 'foo-id-2',
                audience_memberships: [
                    {
                        audience_id: 9876,
                    },
                    {
                        audience_id: 5432,
                    },
                ]
            };

            fetchMock.get(`${userAudienceUrl}?mpid=${testMPID}`, {
                status: 200,
                body: JSON.stringify(audienceMembershipServerResponse)
            });

            window.mParticle.config.flags = {
                audienceAPI: 'True'
            };

            // initialize mParticle with feature flag 
            window.mParticle.init(apiKey, window.mParticle.config);
            await waitForCondition(hasIdentifyReturned);

            const bond = sinon.spy(window.mParticle.getInstance().Logger, 'error');

            window.mParticle.Identity.getCurrentUser().getUserAudiences((result) => {
                    console.log(result);   
            });
            bond.called.should.eql(false);
        });
    });

    describe('capture integration specific ids', () => {
        beforeEach(() => {
            fetchMock.post(urls.events, 200);

            fetchMockSuccess(urls.identify, {
                mpid: testMPID, is_logged_in: false
            });

            window.document.cookie = '_cookie1=1234';
            window.document.cookie = '_cookie2=39895811.9165333198';
            window.document.cookie = 'foo=bar';
            window.document.cookie = '_fbp=54321';
            window.document.cookie = 'baz=qux';
        });

        afterEach(() => {
            fetchMock.restore();
            deleteAllCookies();
            sinon.restore(); // Restore all stubs and spies
            deleteAllCookies();
        });

        it('should capture click ids when feature flag is true', async () => {
            window.mParticle.config.flags = {
                captureIntegrationSpecificIds: 'True',
                'captureIntegrationSpecificIds.V2': 'all'
            };

            // initialize mParticle with feature flag 
            window.mParticle.init(apiKey, window.mParticle.config);

            await waitForCondition(hasIdentifyReturned)

            const integrationCapture = window.mParticle.getInstance()._IntegrationCapture;
            sinon.stub(integrationCapture, 'getQueryParams').returns({ fbclid: '1234' });
            const captureSpy = sinon.spy(integrationCapture, 'capture');
            const clickIdSpy = sinon.spy(integrationCapture, 'getClickIdsAsCustomFlags');

            integrationCapture.capture();
            integrationCapture.getClickIdsAsCustomFlags();

            const initialTimestamp = integrationCapture.initialTimestamp;

            expect(initialTimestamp).to.be.a('number');
            expect(integrationCapture.clickIds).to.deep.equal({
                fbclid: `fb.1.${initialTimestamp}.1234`,
                '_fbp': '54321',
            });
            expect(captureSpy.called, 'capture()').to.equal(true);
            expect(clickIdSpy.called, 'getClickIdsAsCustomFlags').to.equal(true);
        });

        it('should NOT capture click ids when feature flag is false', async () => {
            window.mParticle.config.flags = {
                captureIntegrationSpecificIds: 'False',
                'captureIntegrationSpecificIds.V2': 'none'
            };

            // initialize mParticle with feature flag 
            window.mParticle.init(apiKey, window.mParticle.config);
            await waitForCondition(hasIdentifyReturned)

            const integrationCapture = window.mParticle.getInstance()._IntegrationCapture;
            let captureCalled = false;
            let clickIdCalled = false;
            if (integrationCapture) {
                const captureSpy = sinon.spy(integrationCapture, 'capture');
                const clickIdSpy = sinon.spy(integrationCapture, 'getClickIdsAsCustomFlags');
                captureCalled = captureSpy.called;
                clickIdCalled = clickIdSpy.called;
            }

            expect(integrationCapture && integrationCapture.clickIds).not.be.ok;
            expect(captureCalled, 'capture()').to.equal(false);
            expect(clickIdCalled, 'getClickIdsAsCustomFlags').to.equal(false);
        });
    });

    describe('auto button tracking', () => {
        const roktConfig = { name: 'Rokt', moduleId: 181 } as IKitConfigs;
        const trackerState = () => (window as any).__mpBtn__;
        const activeTracker = () => {
            const state = trackerState();
            return state ? state.tracker : undefined;
        };

        let trackerStateWrites: string[] = [];
        const lastInitStoreOwner = () => {
            const manager = window.mParticle as any;
            const owner = Object.keys(manager._instances).find(
                name => manager._instances[name]._Store === manager.Store
            );
            return owner || 'unregistered';
        };
        const writerFrames = () =>
            (new Error().stack || '')
                .split('\n')
                .filter(line => /:\d+:\d+/.test(line))
                .slice(2, 10)
                .map(line => line.trim().replace(/(@|\()?[^@(\s]*\/([^/?\s]+)(?:\?[^:\s]*)?:(\d+):\d+\)?$/, '@$2:$3'))
                .join(' < ');

        const initAndExpectTracker = (config: SDKInitConfig, instanceName?: string) => {
            window.mParticle.init(apiKey, config, instanceName);
            const store = window.mParticle.getInstance(instanceName)._Store;
            const tracker = activeTracker();
            expect(tracker, `tracker right after init (isEnabled=${store.isEnabled})`).to.not.equal(undefined);
            trackerStateWrites = [];
            return { tracker, state: trackerState(), store, instanceName };
        };

        const expectTrackerKeptThroughWait = (started: ReturnType<typeof initAndExpectTracker>) => {
            const storeNow = window.mParticle.getInstance(started.instanceName)._Store;
            const replaced = `stateReplaced=${trackerState() !== started.state}, storeReplaced=${storeNow !== started.store}`;
            const writes = trackerStateWrites.join(' | ') || 'none';
            expect(
                activeTracker(),
                `tracker after the wait (isActive=${started.tracker.isActive}, ${replaced}; state writes: ${writes})`
            ).to.equal(started.tracker);
        };

        before(() => {
            let state = trackerState();
            Object.defineProperty(window, '__mpBtn__', {
                configurable: true,
                get: () => state,
                set: value => {
                    trackerStateWrites.push(`[lastInitStore=${lastInitStoreOwner()}] ${writerFrames()}`);
                    state = value;
                },
            });
        });

        after(() => {
            const state = trackerState();
            delete (window as any).__mpBtn__;
            (window as any).__mpBtn__ = state;
        });

        beforeEach(() => {
            window.mParticle._resetForTests(MPConfig);
            fetchMock.config.overwriteRoutes = true;
            fetchMock.post(urls.events, 200);
            fetchMockSuccess(urls.identify, {
                mpid: testMPID, is_logged_in: false
            });
        });

        afterEach(() => {
            window.mParticle._resetForTests(MPConfig);
            fetchMock.restore();
            sinon.restore();
        });

        it('listens when the flag is True and a Rokt kit is configured', async () => {
            const started = initAndExpectTracker({
                ...window.mParticle.config,
                flags: { autoButtonTracking: 'True' },
                kitConfigs: [roktConfig],
            });
            await waitForCondition(hasIdentifyReturned);

            expectTrackerKeptThroughWait(started);
            expect(activeTracker() && activeTracker().isActive).to.equal(true);
        });

        it('does not listen when the flag is off', async () => {
            window.mParticle.init(apiKey, {
                ...window.mParticle.config,
                kitConfigs: [roktConfig],
            });
            await waitForCondition(hasIdentifyReturned);

            expect(activeTracker()).to.equal(undefined);
        });

        it('listens without a Rokt kit', async () => {
            const started = initAndExpectTracker(
                { ...window.mParticle.config, flags: { autoButtonTracking: 'True' } },
                'auto-button-no-rokt'
            );
            await waitForCondition(() =>
                window.mParticle.getInstance('auto-button-no-rokt')._Store.isInitialized
            );

            expectTrackerKeptThroughWait(started);
            expect(activeTracker() && activeTracker().isActive).to.equal(true);
            expect(activeTracker().hasRoktKit).to.equal(false);
        });

        it('listens for link clicks alone when only autoLinkTracking is True', async () => {
            const started = initAndExpectTracker({
                ...window.mParticle.config,
                flags: { autoLinkTracking: 'True' },
                kitConfigs: [roktConfig],
            });
            await waitForCondition(hasIdentifyReturned);

            expectTrackerKeptThroughWait(started);
            expect(activeTracker() && activeTracker().isActive).to.equal(true);
            expect(activeTracker().logButtons).to.equal(false);
            expect(activeTracker().logLinks).to.equal(true);
            expect(
                window.mParticle.getInstance()._RoktManager.isCheckoutIntentLive()
            ).to.equal(false);
        });

        it('logs both streams when both flags are True', async () => {
            const started = initAndExpectTracker({
                ...window.mParticle.config,
                flags: { autoButtonTracking: 'True', autoLinkTracking: 'True' },
                kitConfigs: [roktConfig],
            });
            await waitForCondition(hasIdentifyReturned);

            expectTrackerKeptThroughWait(started);
            expect(activeTracker().logButtons).to.equal(true);
            expect(activeTracker().logLinks).to.equal(true);
        });

        it('keeps listening without the kit signal when a re-init drops the Rokt kit', async () => {
            const started = initAndExpectTracker({
                ...window.mParticle.config,
                flags: { autoButtonTracking: 'True' },
                kitConfigs: [roktConfig],
            });
            await waitForCondition(hasIdentifyReturned);
            expectTrackerKeptThroughWait(started);
            const earlier = activeTracker();

            window.mParticle.init(apiKey, {
                ...window.mParticle.config,
                flags: { autoButtonTracking: 'True' },
                kitConfigs: [],
            });
            await waitForCondition(hasIdentifyReturned);

            expect(activeTracker()).to.equal(earlier);
            expect(earlier.isActive).to.equal(true);
            expect(earlier.hasRoktKit).to.equal(false);
        });

        it('drops signals buffered for the kit on opt-out', async () => {
            window.mParticle.init(apiKey, {
                ...window.mParticle.config,
                flags: { autoButtonTracking: 'True' },
                kitConfigs: [roktConfig],
            });
            await waitForCondition(hasIdentifyReturned);
            const roktManager = window.mParticle.getInstance()._RoktManager as any;
            roktManager.notifyCheckoutIntent({ kind: 'commit', t: Date.now() });
            expect(roktManager.pendingCheckoutIntents.length).to.equal(1);

            window.mParticle.setOptOut(true);

            expect(roktManager.pendingCheckoutIntents.length).to.equal(0);
        });

        describe('checkout intent and the Rokt connection', () => {
            // Browsers without composedPath never turn checkout intent on.
            const canDetect = typeof Event.prototype.composedPath === 'function';

            const initWith = async (overrides: Partial<SDKInitConfig>) => {
                window.mParticle.init(apiKey, {
                    ...window.mParticle.config,
                    flags: { autoButtonTracking: 'True' },
                    ...overrides,
                });
                await waitForCondition(hasIdentifyReturned);
                return window.mParticle.getInstance()._RoktManager;
            };

            it('is live when the Rokt connection receives auto button clicks', async () => {
                const roktManager = await initWith({ kitConfigs: [roktConfig] });

                expect(roktManager.isCheckoutIntentLive()).to.equal(canDetect);
            });

            it('is off when the Rokt connection filters auto button clicks by name', async () => {
                const eventNameFilters = [
                    KitFilterHelper.hashEventName('Auto Button Click', EventType.Other),
                ];
                const roktManager = await initWith({
                    kitConfigs: [{ ...roktConfig, eventNameFilters }],
                });

                expect(roktManager.isCheckoutIntentLive()).to.equal(false);
            });

            it('is off when the Rokt connection filters the Other event type', async () => {
                const eventTypeFilters = [KitFilterHelper.hashEventType(EventType.Other)];
                const roktManager = await initWith({
                    kitConfigs: [{ ...roktConfig, eventTypeFilters }],
                });

                expect(roktManager.isCheckoutIntentLive()).to.equal(false);
            });

            it('is off when the data plan blocks unplanned events and does not plan auto button clicks', async () => {
                const roktManager = await initWith({
                    kitConfigs: [roktConfig],
                    dataPlanOptions: {
                        dataPlanVersion: { version_document: { data_points: [] } },
                        blockEvents: true,
                    },
                } as Partial<SDKInitConfig>);

                expect(roktManager.isCheckoutIntentLive()).to.equal(false);
            });

            ([
                ['warns at the default log level which check turns it off', true],
                ['warns about nothing when the connection receives them', false],
            ] as Array<[string, boolean]>).forEach(([name, filtered]) => it(name, async () => {
                const warnings: string[] = [];
                const eventNameFilters = filtered
                    ? [KitFilterHelper.hashEventName('Auto Button Click', EventType.Other)]
                    : [];

                // The SDK's default level, which the shared test config turns off.
                await initWith({
                    kitConfigs: [{ ...roktConfig, eventNameFilters }],
                    logLevel: 'warning',
                    logger: { warning: (message: string) => warnings.push(message) },
                } as Partial<SDKInitConfig>);

                expect(warnings.filter(message => message.indexOf('Checkout intent is off') === 0)).to.deep.equal(
                    filtered
                        ? ['Checkout intent is off: the event name filter keeps some or all Auto Button Click events from the Rokt kit.']
                        : []
                );
            }));

            describe('with link tracking', () => {
                const linkNameFilters = [
                    KitFilterHelper.hashEventName('Auto Link Click', EventType.Other),
                ];

                it('stays off until a capable kit attaches, then reports live while marking link clicks unforwarded when the Rokt connection filters auto link clicks by name', async () => {
                    const roktManager = await initWith({
                        flags: { autoButtonTracking: 'True', autoLinkTracking: 'True' },
                        kitConfigs: [{ ...roktConfig, eventNameFilters: linkNameFilters }],
                    });

                    expect(roktManager.isCheckoutIntentLive()).to.equal(false);
                    expect(roktManager.areAutoLinkClicksForwarded()).to.equal(false);

                    roktManager.attachKit(({
                        filters: {},
                        launcher: {},
                        supportsLinkIntentWithholding: true,
                    } as unknown) as any);
                    expect(roktManager.isCheckoutIntentLive()).to.equal(canDetect);
                });

                it('marks link clicks as received when the Rokt connection takes them', async () => {
                    const roktManager = await initWith({
                        flags: { autoButtonTracking: 'True', autoLinkTracking: 'True' },
                        kitConfigs: [roktConfig],
                    });

                    expect(roktManager.isCheckoutIntentLive()).to.equal(canDetect);
                    expect(roktManager.areAutoLinkClicksForwarded()).to.equal(true);
                });

                it('ignores a filter on auto link clicks while link tracking is off', async () => {
                    const roktManager = await initWith({
                        kitConfigs: [{ ...roktConfig, eventNameFilters: linkNameFilters }],
                    });

                    expect(roktManager.isCheckoutIntentLive()).to.equal(canDetect);
                    expect(roktManager.areAutoLinkClicksForwarded()).to.equal(true);
                });

                it('skips only link clicks when the data plan plans auto button clicks but not auto link clicks', async () => {
                    const planned = {
                        match: {
                            type: 'custom_event',
                            criteria: { event_name: 'Auto Button Click', custom_event_type: 'other' },
                        },
                        validator: { type: 'json_schema', definition: {} },
                    };
                    const dataPlanOptions = {
                        dataPlanVersion: { version_document: { data_points: [planned] } },
                        blockEvents: true,
                    };
                    const buttonsOnly = await initWith(({ kitConfigs: [roktConfig], dataPlanOptions } as unknown) as Partial<SDKInitConfig>);
                    expect(buttonsOnly.isCheckoutIntentLive()).to.equal(canDetect);

                    const withLinks = await initWith(({
                        flags: { autoButtonTracking: 'True', autoLinkTracking: 'True' },
                        kitConfigs: [roktConfig],
                        dataPlanOptions,
                    } as unknown) as Partial<SDKInitConfig>);
                    expect(withLinks.isCheckoutIntentLive()).to.equal(false);
                    expect(withLinks.areAutoLinkClicksForwarded()).to.equal(false);

                    withLinks.attachKit(({
                        filters: {},
                        launcher: {},
                        supportsLinkIntentWithholding: true,
                    } as unknown) as any);
                    expect(withLinks.isCheckoutIntentLive()).to.equal(canDetect);
                });

                it('names Auto Link Click in the warning', async () => {
                    const warnings: string[] = [];

                    await initWith({
                        flags: { autoButtonTracking: 'True', autoLinkTracking: 'True' },
                        kitConfigs: [{ ...roktConfig, eventNameFilters: linkNameFilters }],
                        logLevel: 'warning',
                        logger: { warning: (message: string) => warnings.push(message) },
                    } as Partial<SDKInitConfig>);

                    expect(warnings.filter(message => message.indexOf('Checkout intent') === 0)).to.deep.equal([
                        'Checkout intent skips link clicks: the event name filter keeps some or all Auto Link Click events from the Rokt kit.',
                    ]);
                });
            });

            it('turns back on when a re-init drops the filter', async () => {
                const eventNameFilters = [
                    KitFilterHelper.hashEventName('Auto Button Click', EventType.Other),
                ];
                const filtered = await initWith({ kitConfigs: [{ ...roktConfig, eventNameFilters }] });
                expect(filtered.isCheckoutIntentLive()).to.equal(false);

                const roktManager = await initWith({ kitConfigs: [roktConfig] });

                expect(roktManager.isCheckoutIntentLive()).to.equal(canDetect);
            });

            describe('when the Rokt kit first reads it', () => {
                const eventNameFilters = [
                    KitFilterHelper.hashEventName('Auto Button Click', EventType.Other),
                ];
                let seen: string[];

                beforeEach(() => {
                    seen = [];
                    const live = () => window.mParticle.getInstance()._RoktManager.isCheckoutIntentLive();
                    const RoktKitProbe = function(this: any) {
                        this.name = 'Rokt';
                        this.id = 181;
                        this.init = () => {
                            seen.push(`init ${live()}`);
                            return 'ok';
                        };
                        this.process = (event: { EventDataType: number }) => {
                            if (event.EventDataType === MessageType.PageView) {
                                seen.push(`page view ${live()}`);
                            }
                        };
                    };
                    window.mParticle.config.kits = { Rokt: { constructor: RoktKitProbe } } as any;
                });

                afterEach(() => {
                    delete window.mParticle.config.kits;
                });

                const initWithRoktKit = (overrides: Partial<IKitConfigs> = {}) =>
                    initWith({
                        kitConfigs: [{ ...Utils.forwarderDefaultConfiguration('Rokt', 181), ...overrides }],
                        flags: { autoButtonTracking: 'True', autoLogPageView: 'True' },
                    } as Partial<SDKInitConfig>);

                it('is already live for a new shopper', async () => {
                    await initWithRoktKit();

                    expect(seen).to.deep.equal([`init ${canDetect}`, `page view ${canDetect}`]);
                });

                // A saved MPID lets the landing page view reach the kit during init
                // rather than after the identify call.
                it('is already live for a returning shopper', async () => {
                    Utils.setLocalStorage();

                    await initWithRoktKit();

                    expect(seen).to.deep.equal([`init ${canDetect}`, `page view ${canDetect}`]);
                });

                it('already reflects the new connection after a re-init', async () => {
                    await initWithRoktKit();
                    seen = [];

                    await initWithRoktKit({ eventNameFilters });

                    expect(seen).to.deep.equal(['init false']);
                });
            });
        });

        it('stops listening on reset', async () => {
            const started = initAndExpectTracker({
                ...window.mParticle.config,
                flags: { autoButtonTracking: 'True' },
                kitConfigs: [roktConfig],
            });
            await waitForCondition(hasIdentifyReturned);
            expectTrackerKeptThroughWait(started);
            const earlier = activeTracker();

            window.mParticle.reset();

            expect(earlier.isActive).to.equal(false);
            expect(activeTracker()).to.equal(undefined);
        });

        // An earlier bundle load leaves a tracker the new instance has no reference to.
        it('stops a tracker from an earlier bundle load when re-init turns the flag off', async () => {
            const started = initAndExpectTracker({
                ...window.mParticle.config,
                flags: { autoButtonTracking: 'True' },
                kitConfigs: [roktConfig],
            });
            await waitForCondition(hasIdentifyReturned);
            expectTrackerKeptThroughWait(started);
            const earlier = activeTracker();
            window.mParticle.getInstance()._ButtonTracker = undefined;

            window.mParticle.init(apiKey, {
                ...window.mParticle.config,
                flags: { autoButtonTracking: 'False' },
                kitConfigs: [roktConfig],
            });
            await waitForCondition(hasIdentifyReturned);

            expect(earlier.isActive).to.equal(false);
            expect(activeTracker()).to.equal(undefined);
        });

        it('ignores a stale config response from an earlier init after a re-init enables button tracking', async () => {
            let resolveFirstConfig: (value: { status: number; body: string }) => void;
            const firstConfigPromise = new Promise(resolve => {
                resolveFirstConfig = resolve;
            });
            fetchMock.get(urls.config, () => firstConfigPromise);

            window.mParticle.init(apiKey, {
                ...window.mParticle.config,
                requestConfig: true,
                flags: { autoButtonTracking: 'False' },
            });
            expect(typeof resolveFirstConfig).to.equal('function');

            const started = initAndExpectTracker({
                ...window.mParticle.config,
                requestConfig: false,
                flags: { autoButtonTracking: 'True' },
                kitConfigs: [roktConfig],
            });
            await waitForCondition(hasIdentifyReturned);
            expectTrackerKeptThroughWait(started);

            resolveFirstConfig({
                status: 200,
                body: JSON.stringify({
                    workspaceToken: 'stale-workspace',
                    flags: { autoButtonTracking: 'False' },
                }),
            });
            await firstConfigPromise;
            await fetchMock.flush(true);
            // Drain the full microtask chain (FetchUploader.upload -> getSDKConfiguration ->
            // response.json() -> mp-instance .then) via a macrotask turn before asserting.
            await new Promise(resolve => setTimeout(resolve, 0));

            expectTrackerKeptThroughWait(started);
            expect(activeTracker() && activeTracker().isActive).to.equal(true);
            expect(
                window.mParticle.getInstance()._Store.SDKConfig.flags.autoButtonTracking
            ).to.equal(true);
            expect(
                window.mParticle.getInstance()._Store.SDKConfig.workspaceToken
            ).to.not.equal('stale-workspace');
        });

        it('does not stop a newer bundle button tracker when a late config response arrives with tracking off', async () => {
            let resolveEarlierConfig: (value: { status: number; body: string }) => void;
            const earlierConfigPromise = new Promise(resolve => {
                resolveEarlierConfig = resolve;
            });
            fetchMock.get(urls.config, () => earlierConfigPromise);

            window.mParticle.init(apiKey, {
                ...window.mParticle.config,
                requestConfig: true,
                flags: { autoButtonTracking: 'False' },
            });
            expect(typeof resolveEarlierConfig).to.equal('function');
            const earlierInstance = window.mParticle.getInstance();
            // Simulate a newer bundle replacing the active instance on window.mParticle
            // while the earlier bundle's config request is still in flight.
            delete (window.mParticle as any)._instances[
                earlierInstance._instanceName
            ];

            const started = initAndExpectTracker({
                ...window.mParticle.config,
                requestConfig: false,
                flags: { autoButtonTracking: 'True' },
                kitConfigs: [roktConfig],
            });
            await waitForCondition(hasIdentifyReturned);
            expectTrackerKeptThroughWait(started);

            resolveEarlierConfig({
                status: 200,
                body: JSON.stringify({
                    workspaceToken: 'earlier-workspace',
                    flags: { autoButtonTracking: 'False' },
                }),
            });
            await earlierConfigPromise;
            await fetchMock.flush(true);
            await new Promise(resolve => setTimeout(resolve, 0));

            expectTrackerKeptThroughWait(started);
            expect(activeTracker()).to.equal(started.tracker);
            expect(activeTracker() && activeTracker().isActive).to.equal(true);
            expect(
                earlierInstance._Store.SDKConfig.workspaceToken
            ).to.equal('earlier-workspace');
        });

        it('does not replace a newer bundle button tracker when a late config response arrives with tracking on', async () => {
            let resolveEarlierConfig: (value: { status: number; body: string }) => void;
            const earlierConfigPromise = new Promise(resolve => {
                resolveEarlierConfig = resolve;
            });
            fetchMock.get(urls.config, () => earlierConfigPromise);

            window.mParticle.init(apiKey, {
                ...window.mParticle.config,
                requestConfig: true,
                flags: { autoButtonTracking: 'True' },
            });
            expect(typeof resolveEarlierConfig).to.equal('function');
            const earlierInstance = window.mParticle.getInstance();
            // Simulate a newer bundle replacing the active instance on window.mParticle
            // while the earlier bundle's config request is still in flight.
            delete (window.mParticle as any)._instances[
                earlierInstance._instanceName
            ];

            const started = initAndExpectTracker({
                ...window.mParticle.config,
                requestConfig: false,
                flags: { autoButtonTracking: 'True' },
                kitConfigs: [roktConfig],
            });
            await waitForCondition(hasIdentifyReturned);
            expectTrackerKeptThroughWait(started);

            resolveEarlierConfig({
                status: 200,
                body: JSON.stringify({
                    workspaceToken: 'earlier-workspace',
                    flags: { autoButtonTracking: 'True' },
                }),
            });
            await earlierConfigPromise;
            await fetchMock.flush(true);
            await new Promise(resolve => setTimeout(resolve, 0));

            expectTrackerKeptThroughWait(started);
            expect(activeTracker()).to.equal(started.tracker);
            expect(activeTracker() && activeTracker().isActive).to.equal(true);
            expect(
                earlierInstance._Store.SDKConfig.workspaceToken
            ).to.equal('earlier-workspace');
        });

        it('starts button tracking when a tracking-enabled named instance finishes config after another named instance starts with tracking off', async () => {
            let resolveConfig: (value: { status: number; body: string }) => void;
            const configPromise = new Promise(resolve => {
                resolveConfig = resolve;
            });
            fetchMock.get(urls.config, () => configPromise);

            window.mParticle.init(
                apiKey,
                {
                    ...window.mParticle.config,
                    requestConfig: true,
                    flags: { autoButtonTracking: 'True' },
                    kitConfigs: [roktConfig],
                },
                'tracking_on_instance'
            );
            expect(typeof resolveConfig).to.equal('function');

            window.mParticle.init(
                apiKey,
                {
                    ...window.mParticle.config,
                    requestConfig: false,
                    flags: { autoButtonTracking: 'False' },
                },
                'tracking_off_instance'
            );
            expect(activeTracker()).to.equal(undefined);

            resolveConfig({
                status: 200,
                body: JSON.stringify({
                    workspaceToken: 'tracking-on-workspace',
                    flags: { autoButtonTracking: 'True' },
                }),
            });
            await configPromise;
            await fetchMock.flush(true);
            await new Promise(resolve => setTimeout(resolve, 0));

            expect(activeTracker()).to.not.equal(undefined);
            expect(activeTracker() && activeTracker().isActive).to.equal(true);
        });

        it('starts button tracking when a second SDK copy replaces window.mParticle without calling init', async () => {
            let resolveConfig: (value: { status: number; body: string }) => void;
            const configPromise = new Promise(resolve => {
                resolveConfig = resolve;
            });
            fetchMock.get(urls.config, () => configPromise);

            window.mParticle.init(apiKey, {
                ...window.mParticle.config,
                requestConfig: true,
                flags: { autoButtonTracking: 'True' },
                kitConfigs: [roktConfig],
            });
            expect(typeof resolveConfig).to.equal('function');

            const originalMParticle = window.mParticle;
            try {
                // Simulate evaluating a second SDK bundle that overwrites
                // window.mParticle without calling init(). Bundle evaluation
                // populates default_instance with no _Store.
                (window as any).mParticle = {
                    _instances: { default_instance: {} },
                    Store: {},
                };

                resolveConfig({
                    status: 200,
                    body: JSON.stringify({
                        workspaceToken: 'active-workspace',
                        flags: { autoButtonTracking: 'True' },
                    }),
                });
                await configPromise;
                await fetchMock.flush(true);
                await new Promise(resolve => setTimeout(resolve, 0));

                expect(activeTracker()).to.not.equal(undefined);
                expect(activeTracker() && activeTracker().isActive).to.equal(true);
            } finally {
                window.mParticle = originalMParticle;
            }
        });

        it('skips button tracking when a second SDK copy starts its own init before an earlier config resolves', async () => {
            let resolveConfig: (value: { status: number; body: string }) => void;
            const configPromise = new Promise(resolve => {
                resolveConfig = resolve;
            });
            fetchMock.get(urls.config, () => configPromise);

            window.mParticle.init(apiKey, {
                ...window.mParticle.config,
                requestConfig: true,
                flags: { autoButtonTracking: 'True' },
                kitConfigs: [roktConfig],
            });
            expect(typeof resolveConfig).to.equal('function');

            const originalMParticle = window.mParticle;
            try {
                // Simulate a second SDK bundle whose default instance has
                // started init (including an unpatched copy that does not
                // write __mpBtnInitOwner__).
                const newerStore = { SDKConfig: {} };
                (window as any).mParticle = {
                    _instances: { default_instance: { _Store: newerStore } },
                    Store: newerStore,
                };

                resolveConfig({
                    status: 200,
                    body: JSON.stringify({
                        workspaceToken: 'stale-bundle-workspace',
                        flags: { autoButtonTracking: 'True' },
                    }),
                });
                await configPromise;
                await fetchMock.flush(true);
                await new Promise(resolve => setTimeout(resolve, 0));

                expect(activeTracker()).to.equal(undefined);
            } finally {
                window.mParticle = originalMParticle;
            }
        });

        describe('the button tracking module', () => {
            const canDetect = typeof Event.prototype.composedPath === 'function';
            const moduleName = 'buttonTracking';
            // A working module built from this test bundle's copy of the
            // tracker, which shares the page's tracker state with the SDK's.
            const workingModule = {
                version: Constants.sdkVersion,
                createTracker: (mpInstance: any) => new ButtonTracker(mpInstance),
                reset: resetButtonTracking,
            };

            const initWithTracking = async (config: Partial<SDKInitConfig> = {}) => {
                window.mParticle.init(apiKey, {
                    ...window.mParticle.config,
                    flags: { autoButtonTracking: 'True', autoLinkTracking: 'True' },
                    kitConfigs: [roktConfig],
                    ...config,
                });
                await waitForCondition(hasIdentifyReturned);
                return window.mParticle.getInstance();
            };

            const expectTrackingOff = (instance: any) => {
                const { flags } = instance._Store.SDKConfig;
                expect(flags.autoButtonTracking).to.equal(false);
                expect(flags.autoLinkTracking).to.equal(false);
                expect(instance._ButtonTracker).to.equal(undefined);
                expect(activeTracker()).to.equal(undefined);
                expect(instance._RoktManager.isCheckoutIntentLive()).to.equal(false);
            };

            afterEach(() => {
                // Restores the module the full SDK registers.
                window.mParticle._resetForTests(MPConfig);
            });

            it('is registered by the full SDK', async () => {
                const instance = await initWithTracking();

                expect(instance._ButtonTracker).to.not.equal(undefined);
                expect(activeTracker() && activeTracker().isActive).to.equal(true);
                expect(instance._RoktManager.isCheckoutIntentLive()).to.equal(canDetect);
            });

            it('turns both tracking flags off when it is missing', async () => {
                registerModule(moduleName, undefined);

                expectTrackingOff(await initWithTracking());
            });

            it('logs and reports a rejected module once per init, through the guard', async () => {
                const warnings: string[] = [];
                const reports: any[] = [];
                const logger = { warning: (message: string) => warnings.push(message) };
                registerModule(moduleName, undefined);
                registerModule(moduleName, { ...workingModule, version: '0.0.1' });

                // The SDK's default level, which the shared test config turns off.
                const config = { logLevel: 'warning', logger } as Partial<SDKInitConfig>;
                const instance = await initWithTracking(config);
                // Registered after init, as the Rokt kit's reporting is: it gets the held report.
                window.mParticle._registerErrorReportingService({ report: (error: any) => reports.push(error) });
                await initWithTracking(config);

                const expected = 'Button tracking off: Rejected SDK module buttonTracking 0.0.1, built for another SDK version';
                expect(warnings.filter(warning => /SDK module|Button tracking off/.test(warning))).to.deep.equal([expected, expected]);
                expect(reports.map(({ message, code, severity }) => ({ message, code, severity }))).to.deep.equal([
                    { message: expected, code: 'BUTTON_TRACKING_OFF', severity: 'WARNING' },
                    { message: expected, code: 'BUTTON_TRACKING_OFF', severity: 'WARNING' },
                ]);
                expectTrackingOff(instance);
            });

            it('keeps the built-in module, without a warning, when a mismatched one registers', async () => {
                const warnings: string[] = [];
                const logger = { warning: (message: string) => warnings.push(message) };
                registerModule(moduleName, { ...workingModule, version: '0.0.1' });

                const instance = await initWithTracking({ logLevel: 'warning', logger } as Partial<SDKInitConfig>);

                expect(warnings.filter(warning => /SDK module|Button tracking off/.test(warning))).to.deep.equal([]);
                expect(instance._ButtonTracker).to.not.equal(undefined);
                expect(activeTracker() && activeTracker().isActive).to.equal(true);
            });

            it('turns both tracking flags off when building the tracker throws', async () => {
                registerModule(moduleName, {
                    ...workingModule,
                    createTracker: () => {
                        throw new Error('module failed');
                    },
                });

                expectTrackingOff(await initWithTracking());
            });

            it('turns both tracking flags off when the tracker init throws', async () => {
                registerModule(moduleName, {
                    ...workingModule,
                    createTracker: () => ({
                        init: () => {
                            throw new Error('init failed');
                        },
                        teardown: () => undefined,
                        clearPending: () => undefined,
                    } as any),
                });

                expectTrackingOff(await initWithTracking());
            });

            it('turns both tracking flags off when its reset throws', async () => {
                registerModule(moduleName, {
                    ...workingModule,
                    reset: () => {
                        resetButtonTracking();
                        throw new Error('reset failed');
                    },
                });

                expectTrackingOff(await initWithTracking());
            });

            it('turns both tracking flags off when its reset throws on a re-init', async () => {
                let resetThrows = false;
                registerModule(moduleName, {
                    ...workingModule,
                    reset: () => {
                        resetButtonTracking();
                        if (resetThrows) {
                            throw new Error('reset failed');
                        }
                    },
                });
                const warnings: string[] = [];
                const reports: any[] = [];
                const logger = { warning: (message: string) => warnings.push(message) };
                const config = { logLevel: 'warning', logger } as Partial<SDKInitConfig>;
                expect((await initWithTracking(config))._ButtonTracker).to.not.equal(undefined);
                window.mParticle._registerErrorReportingService({ report: (error: any) => reports.push(error) });
                resetThrows = true;

                expectTrackingOff(await initWithTracking(config));
                expect(
                    warnings.filter(warning => warning.indexOf('Button tracking off') === 0)
                ).to.deep.equal(['Button tracking off: no module']);
                expect(reports.map(({ message, code, severity }) => ({ message, code, severity }))).to.deep.equal([
                    { message: 'Button tracking off: no module', code: 'BUTTON_TRACKING_OFF', severity: 'WARNING' },
                ]);
            });

            it('leaves tracking off without the module when the flags are off', async () => {
                registerModule(moduleName, undefined);

                window.mParticle.init(apiKey, {
                    ...window.mParticle.config,
                    kitConfigs: [roktConfig],
                });
                await waitForCondition(hasIdentifyReturned);
                const instance = window.mParticle.getInstance();

                expect(instance._ButtonTracker).to.equal(undefined);
                expect(activeTracker()).to.equal(undefined);
                expect(instance._RoktManager.isCheckoutIntentLive()).to.equal(false);
            });
        });
    });
});
