/**
 * @jest-environment-options {"url": "http://www.example.com/"}
 */
import mParticle from '../../src/mparticle-instance-manager';
import { IMParticleWebSDKInstance } from '../../src/mp-instance';
import { deleteAllCookies } from './utils';

const DEPRECATION_WARNING =
    'The forceHttps option is deprecated and ignored. The SDK always uses HTTPS.';

let testCount = 0;
let originalFetch: typeof global.fetch;
let warning: jest.Mock;
let instances: IMParticleWebSDKInstance[] = [];

async function settle(): Promise<void> {
    for (let i = 0; i < 5; i++) {
        await new Promise(resolve => setTimeout(resolve, 0));
    }
}

function requestedUrls(): string[] {
    return (global.fetch as jest.Mock).mock.calls.map(([url]) => url);
}

function deprecationWarnings(): number {
    return warning.mock.calls.filter(([msg]) => msg === DEPRECATION_WARNING)
        .length;
}

async function initAndSend(config: Record<string, unknown>): Promise<void> {
    testCount++;
    const name = `force-https-${testCount}`;
    mParticle.init(
        'test_key',
        {
            requestConfig: false,
            workspaceToken: `forceHttpsWS${testCount}`,
            logger: { warning, error: jest.fn(), verbose: jest.fn() },
            ...config,
        } as any,
        name
    );
    const instance = (mParticle.getInstance(
        name
    ) as unknown) as IMParticleWebSDKInstance;
    instances.push(instance);
    await settle();
    instance.logEvent('first');
    instance.logEvent('second');
    instance.upload();
    await settle();
}

beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    deleteAllCookies();
    warning = jest.fn();
    originalFetch = global.fetch;
    global.fetch = jest.fn(async (url: string) => {
        if (/\/identify(\?|$)/.test(url)) {
            return {
                status: 200,
                headers: { get: (): null => null },
                json: async () => ({
                    mpid: 'mpid-1',
                    context: null,
                    is_logged_in: false,
                    matched_identities: {},
                }),
            };
        }
        return { ok: true, status: 202 };
    }) as unknown as typeof global.fetch;
});

afterEach(() => {
    instances.forEach(instance => {
        instance._APIClient.uploader?.destroy();
        instance._SessionManager.clearSessionTimeout();
    });
    instances = [];
    global.fetch = originalFetch;
});

describe('forceHttps: false on an http: page', () => {
    it('should still send identity and event uploads over https', async () => {
        expect(window.location.protocol).toBe('http:');

        await initAndSend({ forceHttps: false });

        const urls = requestedUrls();
        expect(urls).toEqual(
            expect.arrayContaining([
                'https://identity.mparticle.com/v1/identify',
                'https://jssdks.mparticle.com/v3/JS/test_key/events',
            ])
        );
        expect(urls.filter(url => !url.startsWith('https://'))).toEqual([]);
    });

    it('should log the deprecation warning once', async () => {
        await initAndSend({ forceHttps: false });

        expect(requestedUrls().length).toBeGreaterThan(1);
        expect(deprecationWarnings()).toBe(1);
    });

    it.each([
        ['omitted', {}],
        ['true', { forceHttps: true }],
    ])('should not log the deprecation warning when forceHttps is %s', async (
        _label,
        config
    ) => {
        await initAndSend(config);

        expect(requestedUrls().length).toBeGreaterThan(1);
        expect(deprecationWarnings()).toBe(0);
    });
});
