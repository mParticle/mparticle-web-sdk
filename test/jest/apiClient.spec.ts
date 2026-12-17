import APIClient, { IAPIClient } from '../../src/apiClient';
import Constants from '../../src/constants';
import Events from '../../src/events';
import Forwarders from '../../src/forwarders';
import { getPrivateForwardingRuleAttributes } from '../../src/forwarder-utils';
import Helpers from '../../src/helpers';
import KitFilterHelper from '../../src/kitFilterHelper';
import mParticleInstance, { IMParticleWebSDKInstance } from '../../src/mp-instance';
import { SDKEvent } from '../../src/sdkRuntimeModels';
import { EventType } from '../../src/types';
import { normalizeIntegrationDelayTimeout } from '../../src/integrationDelayTimeout';

describe('APIClient integration delay timeout', () => {
    const delay = 1000;
    const user = {
        getMPID: () => 'test-mpid',
        getConsentState: () => null,
        getAllUserAttributes: () => ({}),
        getUserIdentities: () => ({ userIdentities: {} }),
    };
    let instance: IMParticleWebSDKInstance;
    let client: IAPIClient;
    let getCurrentUser: jest.Mock;
    let upload: jest.SpyInstance;
    let event: SDKEvent;

    beforeEach(() => {
        jest.useFakeTimers();
        getCurrentUser = jest.fn().mockReturnValue(user);
        instance = {
            Identity: { getCurrentUser },
            Logger: { verbose: jest.fn() },
            _Forwarders: { sendEventToForwarders: jest.fn() },
            _preInit: { integrationDelays: { 160: true } },
            _Store: {
                configurationLoaded: true,
                eventQueue: [],
                integrationDelayTimeoutStart: Date.now(),
                SDKConfig: { integrationDelayTimeout: delay },
            },
        } as unknown as IMParticleWebSDKInstance;
        instance._Helpers = new Helpers(instance);
        client = new APIClient(instance, null);
        upload = jest.spyOn(client, 'queueEventForBatchUpload')
            .mockImplementation(() => {});
        event = {
            EventName: 'Initial page view',
            Timestamp: Date.now(),
        } as SDKEvent;
    });

    afterEach(() => {
        jest.restoreAllMocks();
        jest.useRealTimers();
    });

    it('keeps queued events when the timeout fires before identity is available', () => {
        getCurrentUser.mockReturnValue(null);
        client.sendEventToServer(event);

        jest.advanceTimersByTime(delay);
        expect(instance._Store.eventQueue).toEqual([event]);
        expect(upload).not.toHaveBeenCalled();

        getCurrentUser.mockReturnValue(user);
        client.processQueuedEvents();

        expect(upload).toHaveBeenCalledTimes(1);
        expect(upload).toHaveBeenCalledWith(event);
        expect(event.MPID).toBe(user.getMPID());
        expect(instance._Store.eventQueue).toEqual([]);
    });

    it('leaves the queue for the identity response if configuration is still loading', () => {
        instance._Store.configurationLoaded = false;
        client.sendEventToServer(event, { shouldUploadEvent: false });

        jest.advanceTimersByTime(delay);
        expect(instance._Store.eventQueue).toEqual([event]);
        expect(instance._Forwarders.sendEventToForwarders).not.toHaveBeenCalled();

        instance._Store.configurationLoaded = true;
        client.processQueuedEvents();

        expect(upload).not.toHaveBeenCalled();
        expect(instance._Forwarders.sendEventToForwarders).toHaveBeenCalledWith(event);
        expect(instance._Store.eventQueue).toEqual([]);
    });

    it('forwards queued events on deadline when noFunctional has no MPID', () => {
        getCurrentUser.mockReturnValue(null);
        instance._Store.activeForwarders = [{} as any];
        instance._CookieConsentManager = {
            getNoFunctional: () => true,
        } as any;
        client.sendEventToServer(event);

        expect(instance._Store.eventQueue).toEqual([event]);
        expect(instance._Forwarders.sendEventToForwarders).not.toHaveBeenCalled();

        jest.advanceTimersByTime(delay);

        expect(instance._Forwarders.sendEventToForwarders).toHaveBeenCalledTimes(1);
        expect(instance._Forwarders.sendEventToForwarders).toHaveBeenCalledWith(event);
        expect(event.AlreadySentToForwarders).toBe(true);
        expect(instance._Store.eventQueue).toEqual([event]);
        expect(upload).not.toHaveBeenCalled();

        // When an MPID arrives later, the queued event uploads without re-forwarding.
        getCurrentUser.mockReturnValue(user);
        client.processQueuedEvents();

        expect(upload).toHaveBeenCalledTimes(1);
        expect(upload).toHaveBeenCalledWith(event);
        expect(instance._Forwarders.sendEventToForwarders).toHaveBeenCalledTimes(1);
        expect(instance._Store.eventQueue).toEqual([]);
    });

    it('isolates per-forwarder errors during idle dispatch and does not replay restricted events after login', () => {
        getCurrentUser.mockReturnValue(null);
        instance._Forwarders = new Forwarders(instance, null);
        instance.Logger.error = jest.fn();
        instance._CookieConsentManager = {
            getNoFunctional: () => true,
        } as any;
        const flakyProcess = jest.fn(() => {
            throw new Error('kit failure');
        });
        const okProcess = jest.fn();
        instance._Store.activeForwarders = [
            {
                name: 'FlakyKit',
                id: 99,
                eventTypeFilters: [],
                eventNameFilters: [],
                attributeFilters: [],
                userIdentityFilters: [],
                userAttributeFilters: [],
                process: flakyProcess,
            } as any,
            {
                name: 'OkKit',
                id: 98,
                eventTypeFilters: [],
                eventNameFilters: [],
                attributeFilters: [],
                userIdentityFilters: [],
                userAttributeFilters: [],
                process: okProcess,
            } as any,
        ];

        client.sendEventToServer(event);
        jest.advanceTimersByTime(delay);

        expect(flakyProcess).toHaveBeenCalledTimes(1);
        expect(okProcess).toHaveBeenCalledTimes(1);
        expect(event.AlreadySentToForwarders).toBe(true);

        const loginOnlyProcess = jest.fn();
        instance._Store.activeForwarders.push({
            name: 'LoginOnlyKit',
            id: 100,
            eventTypeFilters: [],
            eventNameFilters: [],
            attributeFilters: [],
            userIdentityFilters: [],
            userAttributeFilters: [],
            process: loginOnlyProcess,
        } as any);

        getCurrentUser.mockReturnValue(user);
        client.processQueuedEvents();

        expect(flakyProcess).toHaveBeenCalledTimes(1);
        expect(okProcess).toHaveBeenCalledTimes(1);
        expect(loginOnlyProcess).not.toHaveBeenCalled();
        expect(upload).toHaveBeenCalledTimes(1);
        expect(instance._Store.eventQueue).toEqual([]);
    });

    it.each([undefined, '', '   ', '5s', 'NaN', 'Infinity', NaN, Infinity, -Infinity])(
        'falls back to the default timeout when integrationDelayTimeout is %p',
        invalidTimeout => {
            expect(normalizeIntegrationDelayTimeout(invalidTimeout)).toBe(
                Constants.DefaultConfig.integrationDelayTimeout
            );
            instance._Store.SDKConfig.integrationDelayTimeout = invalidTimeout as unknown as number;
            client.sendEventToServer(event);

            jest.advanceTimersByTime(
                Constants.DefaultConfig.integrationDelayTimeout - 1
            );
            expect(upload).not.toHaveBeenCalled();
            expect(instance._Store.eventQueue).toEqual([event]);

            jest.advanceTimersByTime(1);
            expect(upload).toHaveBeenCalledTimes(1);
            expect(upload).toHaveBeenCalledWith(event);
            expect(instance._Store.eventQueue).toEqual([]);
        }
    );

    it('releases immediately when integrationDelayTimeout is the numeric string "0"', () => {
        expect(normalizeIntegrationDelayTimeout('0')).toBe(0);
        instance._Store.SDKConfig.integrationDelayTimeout = '0' as unknown as number;

        client.sendEventToServer(event);

        expect(upload).toHaveBeenCalledTimes(1);
        expect(upload).toHaveBeenCalledWith(event);
        expect(instance._Store.eventQueue).toEqual([]);
    });

    it('preserves finite numeric string delays when scheduling integration delay timers', () => {
        expect(normalizeIntegrationDelayTimeout('2000')).toBe(2000);
        expect(normalizeIntegrationDelayTimeout(' 2000 ')).toBe(2000);
        expect(normalizeIntegrationDelayTimeout('3000000000')).toBe(2147483647);

        instance._Store.SDKConfig.integrationDelayTimeout = '2000' as unknown as number;
        client.sendEventToServer(event);

        jest.advanceTimersByTime(1999);
        expect(upload).not.toHaveBeenCalled();
        expect(instance._Store.eventQueue).toEqual([event]);

        jest.advanceTimersByTime(1);
        expect(upload).toHaveBeenCalledTimes(1);
        expect(upload).toHaveBeenCalledWith(event);
        expect(instance._Store.eventQueue).toEqual([]);
    });

    it('clamps integrationDelayTimeout above the 32-bit timer ceiling', () => {
        const setTimeoutSpy = jest.spyOn(global, 'setTimeout');
        expect(normalizeIntegrationDelayTimeout(3000000000)).toBe(2147483647);

        instance._Store.SDKConfig.integrationDelayTimeout = 3000000000;
        client.sendEventToServer(event);

        expect(setTimeoutSpy).toHaveBeenCalledWith(
            expect.any(Function),
            2147483647
        );

        jest.advanceTimersByTime(2147483647);
        expect(upload).toHaveBeenCalledTimes(1);
        expect(upload).toHaveBeenCalledWith(event);
        expect(instance._Store.eventQueue).toEqual([]);
    });
});

describe('private forwarding-rule attributes end-to-end', () => {
    const hashAttr = KitFilterHelper.hashAttributeConditionalForwarding;

    const createWiredInstance = (name: string) => {
        const inst = new (mParticleInstance as any)(
            name
        ) as IMParticleWebSDKInstance;
        inst._Store = {
            isInitialized: true,
            isEnabled: true,
            devToken: 'test-dev-token',
            configurationLoaded: true,
            sessionId: 'session-123',
            sessionStartDate: new Date(),
            eventQueue: [],
            activeForwarders: [],
            integrationAttributes: {},
            serverSettings: {},
            webviewBridgeEnabled: false,
            SDKConfig: {
                integrationDelayTimeout: 5000,
                flags: {},
            },
        } as any;
        inst.Logger = {
            verbose: jest.fn(),
            warning: jest.fn(),
            error: jest.fn(),
        } as any;
        inst.Identity.getCurrentUser = jest.fn().mockReturnValue({
            getMPID: () => 'mpid-123',
            getConsentState: () => null,
            getAllUserAttributes: () => ({}),
            getUserIdentities: () => ({ userIdentities: {} }),
        });
        inst._APIClient = new APIClient(inst, null);
        inst._Forwarders = new Forwarders(inst, null);
        inst._Events = new Events(inst);
        return inst;
    };

    it('routes include/exclude forwarders using private rule input while keeping destination, batch, and native payloads empty', () => {
        const inst = createWiredInstance('inst_a');
        const uploadSpy = jest
            .spyOn(inst._APIClient, 'queueEventForBatchUpload')
            .mockImplementation(() => {});

        const includeForwarder = {
            name: 'IncludeDest',
            id: 1,
            filteringEventAttributeValue: {
                eventAttributeName: hashAttr('tier'),
                eventAttributeValue: hashAttr('gold'),
                includeOnMatch: true,
            },
            process: jest.fn(),
        };
        const excludeForwarder = {
            name: 'ExcludeDest',
            id: 2,
            filteringEventAttributeValue: {
                eventAttributeName: hashAttr('tier'),
                eventAttributeValue: hashAttr('gold'),
                includeOnMatch: false,
            },
            process: jest.fn(),
        };
        inst._Store.activeForwarders = [
            includeForwarder as any,
            excludeForwarder as any,
        ];

        inst._logEventWithForwardingRuleAttributes(
            'selectPlacements',
            EventType.Other,
            {},
            {
                tier: 'gold',
                mpid: 'mpid-123',
                placement_id: 'raw-p-1',
                nestedObj: { shouldBeDropped: true },
            }
        );

        expect(includeForwarder.process).toHaveBeenCalledTimes(1);
        expect(excludeForwarder.process).not.toHaveBeenCalled();
        expect(inst.Logger.warning).toHaveBeenCalled();

        const forwardedEvent = includeForwarder.process.mock.calls[0][0];
        expect(forwardedEvent.EventAttributes).toEqual({});
        expect(JSON.stringify(forwardedEvent)).not.toContain('raw-p-1');
        expect(JSON.stringify(forwardedEvent)).not.toContain('gold');

        expect(uploadSpy).toHaveBeenCalledTimes(1);
        const uploadedEvent = uploadSpy.mock.calls[0][0];
        expect(uploadedEvent.EventAttributes).toEqual({});
        expect(JSON.stringify(uploadedEvent)).not.toContain('raw-p-1');
        expect(JSON.stringify(uploadedEvent)).not.toContain('gold');
        expect(getPrivateForwardingRuleAttributes(uploadedEvent)).toBeUndefined();
    });

    it('preserves private rule input across deferred eventQueue flushing and clears it after forwarding', () => {
        const inst = createWiredInstance('inst_queue');
        const uploadSpy = jest
            .spyOn(inst._APIClient, 'queueEventForBatchUpload')
            .mockImplementation(() => {});
        const includeForwarder = {
            name: 'DeferredIncludeDest',
            id: 3,
            filteringEventAttributeValue: {
                eventAttributeName: hashAttr('tier'),
                eventAttributeValue: hashAttr('gold'),
                includeOnMatch: true,
            },
            process: jest.fn(),
        };
        inst._Store.activeForwarders = [includeForwarder as any];
        inst.Identity.getCurrentUser = jest.fn().mockReturnValue(null);

        inst._logEventWithForwardingRuleAttributes(
            'selectPlacements',
            EventType.Other,
            {},
            { tier: 'gold' }
        );

        expect(inst._Store.eventQueue).toHaveLength(1);
        expect(includeForwarder.process).not.toHaveBeenCalled();

        inst.Identity.getCurrentUser = jest.fn().mockReturnValue({
            getMPID: () => 'mpid-456',
            getConsentState: () => null,
            getAllUserAttributes: () => ({}),
            getUserIdentities: () => ({ userIdentities: {} }),
        });
        inst._APIClient.processQueuedEvents();

        expect(includeForwarder.process).toHaveBeenCalledTimes(1);
        expect(includeForwarder.process.mock.calls[0][0].EventAttributes).toEqual({});
        expect(uploadSpy).toHaveBeenCalledTimes(1);
        expect(
            getPrivateForwardingRuleAttributes(uploadSpy.mock.calls[0][0])
        ).toBeUndefined();
    });

    it('never serializes private rule input onto the native WebView bridge', () => {
        const inst = createWiredInstance('inst_native');
        inst._Store.webviewBridgeEnabled = true;
        const sendToNative = jest
            .spyOn(inst._NativeSdkHelpers, 'sendToNative')
            .mockImplementation(() => {});

        inst._logEventWithForwardingRuleAttributes(
            'selectPlacements',
            EventType.Other,
            {},
            { tier: 'gold', placement_id: 'raw-native-p-1' }
        );

        expect(sendToNative).toHaveBeenCalledTimes(1);
        const serialized = sendToNative.mock.calls[0][1];
        expect(JSON.parse(serialized).EventAttributes).toEqual({});
        expect(serialized).not.toContain('raw-native-p-1');
        expect(serialized).not.toContain('gold');
    });

    it('isolates concurrent deferred private forwarding-rule inputs across SDK instances', () => {
        const instA = createWiredInstance('inst_iso_a');
        const instB = createWiredInstance('inst_iso_b');
        jest.spyOn(instA._APIClient, 'queueEventForBatchUpload').mockImplementation(() => {});
        jest.spyOn(instB._APIClient, 'queueEventForBatchUpload').mockImplementation(() => {});

        const forwarderA = {
            name: 'DestA',
            id: 10,
            filteringEventAttributeValue: {
                eventAttributeName: hashAttr('tier'),
                eventAttributeValue: hashAttr('gold'),
                includeOnMatch: true,
            },
            process: jest.fn(),
        };
        const forwarderB = {
            name: 'DestB',
            id: 11,
            filteringEventAttributeValue: {
                eventAttributeName: hashAttr('tier'),
                eventAttributeValue: hashAttr('gold'),
                includeOnMatch: true,
            },
            process: jest.fn(),
        };
        instA._Store.activeForwarders = [forwarderA as any];
        instB._Store.activeForwarders = [forwarderB as any];

        // Queue events concurrently on both instances before flushing either.
        instA.Identity.getCurrentUser = jest.fn().mockReturnValue(null);
        instB.Identity.getCurrentUser = jest.fn().mockReturnValue(null);

        instA._logEventWithForwardingRuleAttributes(
            'selectPlacements',
            EventType.Other,
            {},
            { tier: 'gold' }
        );
        instB._logEventWithForwardingRuleAttributes(
            'selectPlacements',
            EventType.Other,
            {},
            { tier: 'silver' }
        );

        expect(instA._Store.eventQueue).toHaveLength(1);
        expect(instB._Store.eventQueue).toHaveLength(1);

        instA.Identity.getCurrentUser = jest.fn().mockReturnValue({
            getMPID: () => 'mpid-a',
            getConsentState: () => null,
            getAllUserAttributes: () => ({}),
            getUserIdentities: () => ({ userIdentities: {} }),
        });
        instB.Identity.getCurrentUser = jest.fn().mockReturnValue({
            getMPID: () => 'mpid-b',
            getConsentState: () => null,
            getAllUserAttributes: () => ({}),
            getUserIdentities: () => ({ userIdentities: {} }),
        });

        instA._APIClient.processQueuedEvents();
        instB._APIClient.processQueuedEvents();

        expect(forwarderA.process).toHaveBeenCalledTimes(1);
        expect(forwarderA.process.mock.calls[0][0].EventAttributes).toEqual({});
        expect(forwarderB.process).not.toHaveBeenCalled();
    });
});
