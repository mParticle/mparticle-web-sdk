/** @jest-environment node */
import { resolve } from 'path';
import { execFileSync } from 'child_process';
import { JSDOM } from 'jsdom';

// Each case owns its browser realm; browser privacy state never changes the test runner's globals.
describe('audience candidates browser privacy', () => {
    let browser;
    let instance;
    let fetch;
    let gpc;
    let state;
    let bundle;
    let getCurrentUser;

    beforeAll(() => {
        // Build current source in memory on every supported test Node version.
        // The production Babel/minifier pipeline is covered by its own build checks.
        bundle = execFileSync(process.execPath, ['-e', `
            (async () => {
                const build = await require('rollup').rollup({
                    input: 'src/mparticle-instance-manager.ts',
                    plugins: [
                        require('@rollup/plugin-node-resolve').nodeResolve(),
                        require('@rollup/plugin-commonjs')({ include: 'node_modules/**' }),
                        require('@rollup/plugin-typescript')({ tsconfig: './tsconfig.json' }),
                        require('@rollup/plugin-json')(),
                    ],
                });
                const generated = await build.generate({ format: 'iife', name: 'mParticle', strict: false });
                await build.close();
                process.stdout.write(generated.output[0].code, () => process.exit(0));
            })().catch(error => { console.error(error); process.exit(1); });
        `], { cwd: resolve(__dirname, '../..'), encoding: 'utf8', timeout: 25000, maxBuffer: 10 * 1024 * 1024 });
    }, 30000);
    const response = () => ({ status: 200, json: async () => ({ audience_memberships: [{ audience_id: 10 }] }) });
    const options = { userIdentities: [{ type: 'email', value: 'person@example.test' }] };

    beforeEach(() => {
        browser = new JSDOM('', { url: 'https://example.test/', runScripts: 'outside-only' });
        gpc = false;
        Object.defineProperty(browser.window.navigator, 'globalPrivacyControl', { get: () => gpc });
        browser.window.eval(bundle);
        instance = browser.window.mParticle.getInstance();
        getCurrentUser = instance.Identity.getCurrentUser;
        instance._Store = { mpid: 0, isInitialized: true, isLoggedIn: false, isEnabled: true, configurationLoaded: true, devToken: 'fixture-key',
            SDKConfig: { userAudienceUrl: 'example.test/v1/', isDevelopmentMode: false } };
        state = instance._Consent.createConsentState();
        instance.Identity.getCurrentUser = () => ({ getMPID: () => 'fixture-user', getConsentState: () => state });
        fetch = jest.fn().mockResolvedValue(response());
        browser.window.fetch = fetch;
    });

    afterEach(() => browser.window.close());

    const lookup = () => new Promise<any>(done =>
        browser.window.mParticle.Identity.getAudienceCandidates(options, done));

    it.each([false, true])('keeps NoFunctional sessions without an identity disabled (pre-init opt-out: %s)', async optOut => {
        instance.Identity.getCurrentUser = getCurrentUser;
        delete instance._Store;
        if (optOut) {
            browser.window.mParticle.setOptOut(true);
        }
        browser.window.mParticle.init('first-key', { requestConfig: false, logLevel: 'none', launcherOptions: { noFunctional: true } });
        expect(instance._Store.configurationLoaded).toBe(true);
        expect(instance._Store.isInitialized).toBeFalsy();
        expect(await lookup()).toEqual({ httpCode: 0, error: 'disabled' });
        expect(fetch).not.toHaveBeenCalled();
    });

    it('does not send signals under a replacement workspace after synchronous reinitialization', async () => {
        const store = instance._Store;
        const result = lookup();
        instance.Identity.getCurrentUser = getCurrentUser;
        delete instance._Store;
        const config = { requestConfig: false, logLevel: 'none', launcherOptions: { noFunctional: true } };
        browser.window.mParticle.init('second-key', config);
        expect(instance._Store).not.toBe(store);
        expect(instance._Store.mpid).toBe(store.mpid);
        expect(instance._Store.isLoggedIn).toBe(store.isLoggedIn);
        expect(await result).toEqual({ httpCode: 0, error: 'user_changed' });
        expect(fetch).toHaveBeenCalledTimes(1);
        expect(fetch.mock.calls[0][0]).toContain('/fixture-key/audiencecandidates');
        expect(JSON.parse(fetch.mock.calls[0][1].body).user_identities).toEqual(options.userIdentities);
    });

    it('reports disabled through the public facade before initialization', async () => {
        instance.Identity.getCurrentUser = getCurrentUser;
        delete instance._Store;
        expect(await lookup()).toEqual({ httpCode: 0, error: 'disabled' });
        expect(fetch).not.toHaveBeenCalled();
    });

    it('supports a module SDK instance without a window.mParticle global', async () => {
        const sdk = browser.window.mParticle;
        delete browser.window.mParticle;
        const result = await new Promise<any>(done => sdk.Identity.getAudienceCandidates(options, done));
        expect(result).toEqual({ httpCode: 200, currentAudienceMemberships: [{ audience_id: 10 }] });
        expect(fetch).toHaveBeenCalledTimes(1);
    });

    it('uses the XHR uploader when Fetch is unavailable', async () => {
        delete browser.window.fetch;
        const open = jest.fn();
        const send = jest.fn();
        const createXHR = jest.fn();
        browser.window.XMLHttpRequest = class {
            readyState = 0;
            status = 200;
            responseText = JSON.stringify({ audience_memberships: [{ audience_id: 10 }] });
            onreadystatechange;
            constructor() { createXHR(); }
            open(method, url) { open(method, url); }
            setRequestHeader() {}
            send(body) {
                send(body);
                this.readyState = 4;
                this.onreadystatechange();
            }
        };
        expect(await lookup()).toEqual({ httpCode: 200, currentAudienceMemberships: [{ audience_id: 10 }] });
        expect(createXHR).toHaveBeenCalledTimes(1);
        expect(open).toHaveBeenCalledWith('POST', 'https://example.test/v1/fixture-key/audiencecandidates');
        expect(send).toHaveBeenCalledTimes(1);
        expect(JSON.parse(send.mock.calls[0][0]).user_identities).toEqual(options.userIdentities);
        expect(fetch).not.toHaveBeenCalled();
    });

    it('blocks browser GPC before dispatch with launcher options unset', async () => {
        gpc = true;
        expect(await lookup()).toEqual({ httpCode: 0, error: 'consent_denied' });
        expect(fetch).not.toHaveBeenCalled();
    });

    it('discards a result when browser GPC is enabled while the request is pending', async () => {
        let finish;
        fetch.mockImplementation(() => new Promise(done => { finish = done; }));
        const result = lookup();
        await Promise.resolve();
        expect(fetch).toHaveBeenCalledTimes(1);
        gpc = true;
        finish(response());
        expect(await result).toEqual({ httpCode: 0, error: 'consent_denied' });
    });

    it('blocks a real CCPA sale opt-out established before invocation', async () => {
        state.setCCPAConsentState({ Consented: true, Timestamp: 1 });
        expect(await lookup()).toEqual({ httpCode: 0, error: 'consent_denied' });
        expect(fetch).not.toHaveBeenCalled();
    });

    it('discards a result when a CCPA sale opt-out is set during the request', async () => {
        let finish;
        fetch.mockImplementation(() => new Promise(done => { finish = done; }));
        const result = lookup();
        await Promise.resolve();
        expect(fetch).toHaveBeenCalledTimes(1);
        state.setCCPAConsentState({ Consented: true, Timestamp: 1 });
        finish(response());
        expect(await result).toEqual({ httpCode: 0, error: 'consent_denied' });
    });

    it('allows an explicit lookup when the real CCPA state has not opted out', async () => {
        state.setCCPAConsentState({ Consented: false, Timestamp: 1 });
        expect(await lookup()).toEqual({ httpCode: 200, currentAudienceMemberships: [{ audience_id: 10 }] });
        expect(fetch).toHaveBeenCalledTimes(1);
        expect(JSON.parse(fetch.mock.calls[0][1].body).user_identities)
            .toEqual([{ type: 'email', value: 'person@example.test' }]);
    });

});
