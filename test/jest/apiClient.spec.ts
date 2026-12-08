import APIClient, { IAPIClient } from '../../src/apiClient';
import Helpers from '../../src/helpers';
import { IMParticleWebSDKInstance } from '../../src/mp-instance';
import { SDKEvent } from '../../src/sdkRuntimeModels';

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
});
