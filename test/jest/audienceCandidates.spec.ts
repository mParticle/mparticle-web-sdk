import { getAudienceCandidates } from '../../src/audienceCandidates';
import Identity from '../../src/identity';
import Consent from '../../src/consent';
import { FetchUploader, XHRUploader } from '../../src/uploaders';
jest.mock('../../src/uploaders', () => ({ FetchUploader: jest.fn(), XHRUploader: jest.fn() }));

describe('audience candidates', () => {
    let instance;
    let user;
    let callback: jest.Mock;
    let upload: jest.Mock;
    let consent;
    const options = { roktClickId: 'fixture-click' };
    const envelope = { dt: 'ar', id: 'response-id', ct: 123, audience_memberships: [{ audience_id: 10, audience_name: 'fixture-audience' }] };

    beforeEach(() => {
        user = { getMPID: () => 'user-1', getConsentState: () => null };
        consent = { getNoTargeting: () => false, getDoNotShareOrSell: () => false };
        instance = {
            _Store: { mpid: 'user-1', isLoggedIn: false, isInitialized: true, configurationLoaded: true, devToken: 'public-key', SDKConfig: {
                userAudienceUrl: 'example.test/v1/', isDevelopmentMode: true } },
            _Helpers: { canLog: () => true },
            _CookieConsentManager: consent,
            Identity: { getCurrentUser: () => user },
            Logger: { error: jest.fn() },
        };
        instance._Consent = new (Consent as any)(instance);
        upload = jest.fn().mockResolvedValue({
            status: 200, json: async () => envelope,
        } as Response);
        (FetchUploader as jest.Mock).mockImplementation(url => ({ url, upload }));
        (XHRUploader as jest.Mock).mockImplementation(url => ({ url, upload }));
        callback = jest.fn();
    });
    afterEach(() => { jest.clearAllMocks(); jest.useRealTimers(); });

    it('handles invalid and throwing callbacks before a logger or store exists', async () => {
        delete instance._Store;
        delete instance.Logger;
        await expect(getAudienceCandidates(instance, options, undefined)).resolves.toBeUndefined();
        await expect(getAudienceCandidates(instance, options, () => { throw new Error('callback'); })).resolves.toBeUndefined();
        expect(upload).not.toHaveBeenCalled();
    });

    it('maps explicit signals and the initialized environment to a POST body', async () => {
        const extra = { userIdentities: [{ type: 'email', value: 'person@example.test', applicationId: 7 }],
            userAttributes: { '$zip': '12345' }, httpHeaderUserAgent: 'fixture-agent', ip: '192.0.2.1' };
        await getAudienceCandidates(instance, { ...options, ...extra }, callback);
        expect(upload).toHaveBeenCalledTimes(1);
        expect([...(FetchUploader as jest.Mock).mock.calls, ...(XHRUploader as jest.Mock).mock.calls]).toContainEqual(['https://example.test/v1/public-key/audiencecandidates']);
        const payload = upload.mock.calls[0][0];
        expect(payload.method).toBe('POST');
        expect(JSON.parse(payload.body)).toEqual({ environment_type: 'development',
            rokt_click_id: 'fixture-click', user_identities: [{ type: 'email', value: 'person@example.test', application_id: 7 }],
            user_attributes: { '$zip': '12345' }, http_header_user_agent: 'fixture-agent', ip: '192.0.2.1' });
        expect(callback).toHaveBeenCalledWith({ httpCode: 200, currentAudienceMemberships: [{ audience_id: 10 }] });
    });

    it('exposes the method on Identity without requiring a current user', async () => {
        instance._Store.mpid = undefined;
        instance.Identity.getCurrentUser = () => null;
        const identity = {} as any;
        Identity.call(identity, instance);
        expect(typeof identity.IdentityAPI.getAudienceCandidates).toBe('function');
        await new Promise<void>(resolve => identity.IdentityAPI.getAudienceCandidates(options, result => { callback(result); resolve(); }));
        expect(callback).toHaveBeenCalledWith({ httpCode: 200, currentAudienceMemberships: [{ audience_id: 10 }] });
    });

    it('uses each instance key, audience host, and initialized production mode', async () => {
        const second = { ...instance, _Store: { ...instance._Store, devToken: 'second-key',
            SDKConfig: { ...instance._Store.SDKConfig, userAudienceUrl: 'second.test/v1/', isDevelopmentMode: false } } };
        await getAudienceCandidates(instance, options, callback);
        await getAudienceCandidates(second, options, callback);
        expect([...(FetchUploader as jest.Mock).mock.calls, ...(XHRUploader as jest.Mock).mock.calls])
            .toContainEqual(['https://second.test/v1/second-key/audiencecandidates']);
        expect(JSON.parse(upload.mock.calls[0][0].body).environment_type).toBe('development');
        expect(JSON.parse(upload.mock.calls[1][0].body).environment_type).toBe('production');
    });

    it('uses the signals supplied at invocation when callers reuse an options object', async () => {
        const reused = { roktClickId: 'first-click', userAttributes: { visitor: 'first' } };
        const first = getAudienceCandidates(instance, reused, callback);
        reused.roktClickId = 'second-click';
        reused.userAttributes.visitor = 'second';
        const second = getAudienceCandidates(instance, reused, callback);
        await Promise.all([first, second]);
        expect(JSON.parse(upload.mock.calls[0][0].body)).toEqual({
            environment_type: 'development', rokt_click_id: 'first-click', user_attributes: { visitor: 'first' },
        });
        expect(JSON.parse(upload.mock.calls[1][0].body)).toEqual({
            environment_type: 'development', rokt_click_id: 'second-click', user_attributes: { visitor: 'second' },
        });
        expect(callback).toHaveBeenCalledTimes(2);
    });

    it('does not send through a native bridge', async () => {
        instance._Store.webviewBridgeEnabled = true;
        await getAudienceCandidates(instance, options, callback);
        expect(upload).not.toHaveBeenCalled();
        expect(callback).toHaveBeenCalledWith({ httpCode: 0, error: 'disabled' });
    });

    it('fails closed until configuration and native bridge detection have completed', async () => {
        instance._Store.configurationLoaded = false;
        await getAudienceCandidates(instance, options, callback);
        expect(upload).not.toHaveBeenCalled();
        expect(callback).toHaveBeenCalledWith({ httpCode: 0, error: 'disabled' });
        instance._Store.configurationLoaded = true;
        instance._Store.mpid = undefined;
        instance.Identity.getCurrentUser = () => null;
        await getAudienceCandidates(instance, options, callback);
        expect(upload).toHaveBeenCalledTimes(1);
        expect(callback.mock.calls[1][0].currentAudienceMemberships).toEqual([{ audience_id: 10 }]);
    });

    it('requires completed initialization even when configuration is loaded', async () => {
        instance._Store.isInitialized = false;
        consent.getNoFunctional = () => false;
        await getAudienceCandidates(instance, options, callback);
        expect(upload).not.toHaveBeenCalled();
        expect(callback).toHaveBeenCalledTimes(1);
        expect(callback).toHaveBeenCalledWith({ httpCode: 0, error: 'disabled' });
    });

    it('discards a pending result when the instance store is replaced, even without an MPID', async () => {
        instance._Store.mpid = undefined;
        instance.Identity.getCurrentUser = () => null;
        upload.mockImplementation(async () => {
            instance._Store = { ...instance._Store, devToken: 'new-workspace' };
            return { status: 200, json: async () => envelope };
        });
        await getAudienceCandidates(instance, options, callback);
        expect(callback).toHaveBeenCalledTimes(1);
        expect(callback).toHaveBeenCalledWith({ httpCode: 0, error: 'user_changed' });
    });

    it('discards a pending result if native bridge mode becomes active', async () => {
        upload.mockImplementation(async () => {
            instance._Store.webviewBridgeEnabled = true;
            return { status: 200, json: async () => envelope };
        });
        await getAudienceCandidates(instance, options, callback);
        expect(callback).toHaveBeenCalledWith({ httpCode: 0, error: 'disabled' });
    });

    it('still completes once if reading the current user fails', async () => {
        instance.Identity.getCurrentUser = () => { throw new Error('fixture'); };
        await getAudienceCandidates(instance, options, callback);
        expect(upload).not.toHaveBeenCalled();
        expect(callback).toHaveBeenCalledTimes(1);
        expect(callback).toHaveBeenCalledWith({ httpCode: 0, error: 'network_error' });
    });

    it('requests candidates independently of the legacy audience flag', async () => {
        instance._Store.SDKConfig.flags = { audienceAPI: false };
        await getAudienceCandidates(instance, options, callback);
        expect(upload).toHaveBeenCalledTimes(1);
        expect(callback).toHaveBeenCalledWith({ httpCode: 200, currentAudienceMemberships: [{ audience_id: 10 }] });
    });

    it.each(['getNoTargeting', 'getDoNotShareOrSell'])('honors %s', async method => {
        consent[method] = () => true;
        await getAudienceCandidates(instance, options, callback);
        expect(upload).not.toHaveBeenCalled();
        expect(callback).toHaveBeenCalledWith({ httpCode: 0, error: 'consent_denied' });
    });

    it('honors SDK opt-out', async () => {
        instance._Helpers.canLog = () => false;
        await getAudienceCandidates(instance, options, callback);
        expect(upload).not.toHaveBeenCalled();
    });

    it('returns empty matches as success without collecting stored data', async () => {
        upload.mockResolvedValue({ status: 200, json: async () => ({ ...envelope, audience_memberships: [] }) });
        await getAudienceCandidates(instance, options, callback);
        expect(JSON.parse(upload.mock.calls[0][0].body)).toEqual({ environment_type: 'development', rokt_click_id: 'fixture-click' });
        expect(callback).toHaveBeenCalledWith({ httpCode: 200, currentAudienceMemberships: [] });
    });

    it.each([null, [], { userIdentities: 'email' }, { userIdentities: [{ type: 'email' }] },
        { userAttributes: { invalid: 4 } }, { userAttributes: new Date(0) },
        { userIdentities: new Array(1) }, { userAttributes: { list: new Array(1) } }, { ip: 4 },
        { userIdentities: [{ type: 'email', value: 'person@example.test', encoding: '' }] }])('rejects invalid options %j', async invalid => {
        await getAudienceCandidates(instance, invalid as any, callback);
        expect(upload).not.toHaveBeenCalled();
        expect(callback).toHaveBeenCalledWith({ httpCode: 0, error: 'invalid_options' });
    });

    it.each([401, 403, 429, 500, 504])('returns HTTP %s without retries or a legacy fallback', async status => {
        upload.mockResolvedValue({ status });
        await getAudienceCandidates(instance, options, callback);
        expect(upload).toHaveBeenCalledTimes(1);
        expect(callback).toHaveBeenCalledWith({ httpCode: status, error: 'http_error' });
    });

    it.each([{}, { audiences: [10] }, { audience_memberships: [10] },
        { audience_memberships: [{ audience_id: '10' }] }, { audience_memberships: [{ audience_id: -1 }] },
        { audience_memberships: [{ audience_id: 10 }, { audience_id: -1 }] }])(
        'rejects malformed responses %j', async body => {
            upload.mockResolvedValue({ status: 200, json: async () => body });
            await getAudienceCandidates(instance, options, callback);
            expect(callback).toHaveBeenCalledWith({ httpCode: 200, error: 'invalid_response' });
        });

    it('reports invalid JSON', async () => {
        upload.mockResolvedValue({ status: 200, json: async () => { throw new Error('bad JSON'); } });
        await getAudienceCandidates(instance, options, callback);
        expect(callback).toHaveBeenCalledWith({ httpCode: 200, error: 'invalid_response' });
    });

    it('parses XHR-shaped responses', async () => {
        upload.mockResolvedValue({ status: 200, responseText: JSON.stringify(envelope) });
        await getAudienceCandidates(instance, options, callback);
        expect(upload).toHaveBeenCalledTimes(1);
        expect(callback).toHaveBeenCalledWith({ httpCode: 200, currentAudienceMemberships: [{ audience_id: 10 }] });
    });

    it('reports network failure once', async () => {
        upload.mockRejectedValue(new Error('offline'));
        await getAudienceCandidates(instance, options, callback);
        expect(callback).toHaveBeenCalledTimes(1);
        expect(callback).toHaveBeenCalledWith({ httpCode: 0, error: 'network_error' });
    });

    it('reports XHR status zero as a network failure', async () => {
        upload.mockResolvedValue({ status: 0, responseText: '' });
        await getAudienceCandidates(instance, options, callback);
        expect(callback).toHaveBeenCalledWith({ httpCode: 0, error: 'network_error' });
        expect(callback).toHaveBeenCalledTimes(1);
    });

    it.each([0, 1, 2, 3, 4, 5, 6, 7, 8])(
        'rechecks consent at callback delivery with %i intervening microtasks', async hops => {
            let resolveBody;
            let jsonStarted;
            let allowed = true;
            const started = new Promise<void>(resolve => { jsonStarted = resolve; });
            const body = new Promise(resolve => { resolveBody = resolve; });
            instance._Helpers.canLog = () => allowed;
            upload.mockResolvedValue({ status: 200, json: () => { jsonStarted(); return body; } });
            let allowedAtDelivery: boolean;
            callback.mockImplementation(() => { allowedAtDelivery = allowed; });
            const pending = getAudienceCandidates(instance, options, callback);
            await started;
            resolveBody(envelope);
            let withdrawal = Promise.resolve();
            for (let i = 0; i < hops; i++) {
                withdrawal = withdrawal.then(() => {});
            }
            withdrawal = withdrawal.then(() => { allowed = false; });
            await pending;
            await withdrawal;
            expect(callback).toHaveBeenCalledTimes(1);
            expect(callback).toHaveBeenCalledWith(allowedAtDelivery
                ? { httpCode: 200, currentAudienceMemberships: [{ audience_id: 10 }] }
                : { httpCode: 0, error: 'consent_denied' });
        }
    );

    it.each(['user', 'consent'])('discards results after a %s change', async change => {
        upload.mockImplementation(async () => {
            if (change === 'user') {
                instance._Store.mpid = 'user-2';
                user = { ...user, getMPID: () => 'user-2' };
            }
            if (change === 'consent') { consent.getNoTargeting = () => true; }
            return { status: 200, json: async () => envelope };
        });
        await getAudienceCandidates(instance, options, callback);
        expect(callback.mock.calls[0][0].currentAudienceMemberships).toBeUndefined();
        expect(callback.mock.calls[0][0].error).toBe(change === 'user' ? 'user_changed' : 'consent_denied');
    });

    it.each([true, false])('discards results after login state changes from %s with the same MPID', async isLoggedIn => {
        instance._Store.isLoggedIn = isLoggedIn;
        let finish;
        upload.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
        const pending = getAudienceCandidates(instance, options, callback);

        instance._Store.isLoggedIn = !isLoggedIn;
        finish({ status: 200, json: async () => envelope });
        await pending;

        expect(user.getMPID()).toBe('user-1');
        expect(callback).toHaveBeenCalledTimes(1);
        expect(callback).toHaveBeenCalledWith({ httpCode: 0, error: 'user_changed' });
    });

    it.each(['before', 'during'])('honors current CCPA sale opt-out %s the request', async timing => {
        const state = instance._Consent.createConsentState();
        user.getConsentState = () => state;
        if (timing === 'before') { state.setCCPAConsentState({ Consented: true, Timestamp: 1 }); }
        upload.mockImplementation(async () => {
            state.setCCPAConsentState({ Consented: true, Timestamp: 1 });
            return { status: 200, json: async () => envelope };
        });
        await getAudienceCandidates(instance, options, callback);
        expect(callback).toHaveBeenCalledWith({ httpCode: 0, error: 'consent_denied' });
        expect(upload).toHaveBeenCalledTimes(timing === 'before' ? 0 : 1);
    });

    it('delivers local rejections asynchronously', async () => {
        delete instance._Store;
        const pending = getAudienceCandidates(instance, options, callback);
        expect(callback).not.toHaveBeenCalled();
        await pending;
        expect(callback).toHaveBeenCalledWith({ httpCode: 0, error: 'disabled' });
    });

    it('delivers a serialization failure asynchronously without sending a request', async () => {
        let reads = 0;
        const userAttributes = { get visitor() {
            if (++reads > 1) { throw new Error('fixture'); }
            return 'first';
        } };
        const pending = getAudienceCandidates(instance, { userAttributes }, callback);
        expect(callback).not.toHaveBeenCalled();
        await pending;
        expect(upload).not.toHaveBeenCalled();
        expect(callback).toHaveBeenCalledTimes(1);
        expect(callback).toHaveBeenCalledWith({ httpCode: 0, error: 'network_error' });
    });

    it.each(['consent', 'workspace'])('rechecks %s after reading supplied attributes', async change => {
        let reads = 0;
        const userAttributes = { get visitor() {
            if (++reads === 2) {
                if (change === 'consent') { consent.getNoTargeting = () => true; }
                if (change === 'workspace') { instance._Store = { ...instance._Store, devToken: 'other-key' }; }
            }
            return 'first';
        } };
        await getAudienceCandidates(instance, { userAttributes }, callback);
        expect(upload).not.toHaveBeenCalled();
        expect(callback).toHaveBeenCalledTimes(1);
        expect(callback).toHaveBeenCalledWith({ httpCode: 0, error: change === 'consent' ? 'consent_denied' : 'user_changed' });
    });

    it('uses the current allowed state when privacy changed and was restored', async () => {
        upload.mockImplementation(async () => {
            consent.getNoTargeting = () => true;
            consent.getNoTargeting = () => false;
            return { status: 200, json: async () => envelope };
        });
        await getAudienceCandidates(instance, options, callback);
        expect(callback).toHaveBeenCalledWith({ httpCode: 200, currentAudienceMemberships: [{ audience_id: 10 }] });
    });

    it('does not repeat a throwing callback', async () => {
        callback.mockImplementation(() => { throw new Error('consumer'); });
        await getAudienceCandidates(instance, options, callback);
        expect(callback).toHaveBeenCalledTimes(1);
        expect(instance.Logger.error).toHaveBeenCalledWith('Error invoking audience candidates callback.');
    });
});
