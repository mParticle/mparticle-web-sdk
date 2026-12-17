import * as fs from 'fs';
import * as path from 'path';
import RoktManager, { WIN_PAGE_PRIVACY_KEY } from '../../src/roktManager';
import CookieConsentManager from '../../src/cookieConsentManager';
import CookieSyncManager, { PARTNER_MODULE_IDS } from '../../src/cookieSyncManager';
import { IMParticleWebSDKInstance } from '../../src/mp-instance';

afterEach(() => {
    delete (window as any)[WIN_PAGE_PRIVACY_KEY];
});

const repoRoot = path.resolve(__dirname, '..', '..');
const read = (file: string): string =>
    fs.readFileSync(path.join(repoRoot, file), 'utf8');

const SDK_HOST = 'https://jssdkcdns.mparticle.com/js/v3/';
const ENCODED_PLACEHOLDER_KEY = 'REPLACE%20WITH%20API%20KEY';

const DOCUMENT_PROTOCOLS = [
    'https:',
    'http:',
    'file:',
    'capacitor:',
    'ionic:',
    'app:',
];

// An indented Markdown block is still a real copy, so this must not anchor at column zero.
const LOADER_LINE_ANY_INDENT = /^\s*\(function\(\w+\)\{window\.mParticle=/;

interface SnippetRun {
    script: HTMLScriptElement;
    mParticle: any;
}

function runSnippetAtProtocol(
    source: string,
    protocol: string,
    config?: any
): SnippetRun {
    document.head.innerHTML = '<script id="snippet-host"></script>';
    document.body.innerHTML = '';
    delete (window as any).mParticle;
    if (config) {
        (window as any).mParticle = { config };
    }

    const documentAtProtocol = new Proxy(document, {
        get(target: Document, property: string | symbol): any {
            if (property === 'location') {
                return { protocol };
            }
            const value = (target as any)[property];
            return typeof value === 'function' ? value.bind(target) : value;
        },
    });

    new Function('window', 'document', source)(window, documentAtProtocol);

    return {
        script: document.querySelector('script[src]') as HTMLScriptElement,
        mParticle: (window as any).mParticle,
    };
}

interface RoktSnippetRun extends SnippetRun {
    scripts: HTMLScriptElement[];
}

interface RoktDomainSetup {
    // A page-level declaration (var/let/const): the loader sees it as a free
    // identifier, never as window.ROKT_DOMAIN.
    declared?: unknown;
    // window.ROKT_DOMAIN only, with no declaration.
    onWindow?: unknown;
}

function runRoktSnippetAtProtocol(
    source: string,
    protocol: string,
    config?: any,
    roktDomain: RoktDomainSetup = { declared: undefined }
): RoktSnippetRun {
    document.head.innerHTML = '<script id="snippet-host"></script>';
    document.body.innerHTML = '';
    delete (window as any).mParticle;
    delete (window as any).ROKT_DOMAIN;
    if ('onWindow' in roktDomain) {
        (window as any).ROKT_DOMAIN = roktDomain.onWindow;
    }
    if (config) {
        (window as any).mParticle = { config };
    }

    const documentAtProtocol = new Proxy(document, {
        get(target: Document, property: string | symbol): any {
            if (property === 'location') {
                return { protocol };
            }
            const value = (target as any)[property];
            return typeof value === 'function' ? value.bind(target) : value;
        },
    });

    if ('declared' in roktDomain) {
        new Function(
            'window',
            'document',
            'API_KEY',
            'ROKT_DOMAIN',
            source
        )(window, documentAtProtocol, 'REPLACE WITH API KEY', roktDomain.declared);
    } else {
        // ROKT_DOMAIN is not a parameter here, so the loader resolves it
        // through the global object, as on a page that never declares it.
        new Function('window', 'document', 'API_KEY', source)(
            window,
            documentAtProtocol,
            'REPLACE WITH API KEY'
        );
    }

    const scripts = Array.from(
        document.querySelectorAll('script[src]')
    ) as HTMLScriptElement[];
    return {
        script: scripts[0],
        scripts,
        mParticle: (window as any).mParticle,
    };
}

['snippet.js', 'snippet.min.js'].forEach(file => {
    describe(file, () => {
        const source = read(file);

        DOCUMENT_PROTOCOLS.forEach(protocol => {
            it(
                'requests the SDK over https from a ' + protocol + ' document',
                () => {
                    const { script } = runSnippetAtProtocol(source, protocol);

                    expect(script).not.toBeNull();
                    expect(script.src).toBe(
                        SDK_HOST +
                            ENCODED_PLACEHOLDER_KEY +
                            '/mparticle.js?env=0&'
                    );
                    expect(script.charset.toLowerCase()).toBe('utf-8');
                }
            );
        });

        it('appends the configured plan and version query parameters', () => {
            const { script } = runSnippetAtProtocol(source, 'file:', {
                isDevelopmentMode: true,
                dataPlan: { planId: 'my_plan', planVersion: 2 },
                versions: { core: '3.0.0', kit: '1.2.3' },
            });

            expect(script.src).toBe(
                SDK_HOST +
                    ENCODED_PLACEHOLDER_KEY +
                    '/mparticle.js?env=1&plan_id=my_plan&plan_version=2' +
                    '&core=3.0.0&kit=1.2.3'
            );
            expect(script.charset.toLowerCase()).toBe('utf-8');
        });

        it('queues calls made through its stubbed methods', () => {
            const { mParticle } = runSnippetAtProtocol(source, 'file:');
            const onReady = (): void => undefined;

            mParticle.logEvent('test event', mParticle.EventType.Other, {
                attrFoo: 'attrBar',
            });
            mParticle.Identity.login({ userIdentities: { customerid: 'c' } });
            mParticle.eCommerce.setCurrencyCode('usd');
            mParticle.Rokt.setPrivacyControl({ noTargeting: true });
            mParticle.Rokt.selectPlacements({ attributes: {} });
            mParticle.ready(onReady);

            expect(
                mParticle.config.rq,
                'the namespaced entries prove the stub factory keeps its own arguments through minification'
            ).toEqual([
                ['logEvent', 'test event', 8, { attrFoo: 'attrBar' }],
                ['Identity.login', { userIdentities: { customerid: 'c' } }],
                ['eCommerce.setCurrencyCode', 'usd'],
                ['Rokt.setPrivacyControl', { noTargeting: true }],
                ['Rokt.selectPlacements', { attributes: {} }],
                onReady,
            ]);
            expect(mParticle.config.snippetVersion).toBe(3.1);
        });
    });
});

['snippet.rokt.js', 'snippet.rokt.min.js'].forEach(file => {
    describe(file, () => {
        const source = read(file);

        it('queues the Ads privacy setter before placements', () => {
            const { mParticle } = runRoktSnippetAtProtocol(source, 'https:');
            mParticle.Rokt.setPrivacyControl({ noFunctional: true });
            mParticle.Rokt.selectPlacements({ attributes: {} });
            expect(mParticle.config.rq).toEqual([
                ['Rokt.setPrivacyControl', { noFunctional: true }],
                ['Rokt.selectPlacements', { attributes: {} }],
            ]);
            expect(mParticle.config.snippetVersion).toBe(3.1);
        });

        it('sets utf-8 charset on the primary injected script', () => {
            const { script } = runRoktSnippetAtProtocol(source, 'file:');
            expect(script).not.toBeNull();
            expect(script.charset.toLowerCase()).toBe('utf-8');
            expect(script.src).toContain('/js/v3/REPLACE%20WITH%20API%20KEY/app.js');
        });

        it('sets utf-8 charset on fallback script when primary load fails', () => {
            const initial = runRoktSnippetAtProtocol(source, 'file:');
            expect(initial.scripts).toHaveLength(1);

            if (!initial.script.onerror) {
                throw new Error('Expected primary script to expose onerror handler');
            }
            initial.script.onerror(new Event('error'));

            const scripts = Array.from(
                document.querySelectorAll('script[src]')
            ) as HTMLScriptElement[];
            expect(scripts).toHaveLength(2);
            const fallbackScript = scripts[0];
            expect(fallbackScript.charset.toLowerCase()).toBe('utf-8');
            expect(fallbackScript.src).toContain('https://apps.roktecommerce.com/js/v3/');
        });

        describe('ROKT_DOMAIN', () => {
            const DEFAULT_PREFIX = 'https://apps.rokt-api.com/js/v3/';
            const CUSTOM = 'https://rkt.yourcompany.com';

            function loadWith(roktDomain: RoktDomainSetup) {
                const { script, mParticle } = runRoktSnippetAtProtocol(
                    source,
                    'https:',
                    undefined,
                    roktDomain
                );
                return {
                    src: script.getAttribute('src') as string,
                    domain: mParticle.config.domain,
                    windowValue: (window as any).ROKT_DOMAIN,
                };
            }

            // Values that already work today keep their host and config.domain.
            const kept: Array<[string, RoktDomainSetup, string, string]> = [
                ['a page-level const', { declared: CUSTOM }, CUSTOM + '/js/v3/', 'rkt.yourcompany.com'],
                ['window.ROKT_DOMAIN', { onWindow: CUSTOM }, CUSTOM + '/js/v3/', 'rkt.yourcompany.com'],
                ['a trailing slash', { declared: CUSTOM + '/' }, CUSTOM + '/js/v3/', 'rkt.yourcompany.com'],
                ['surrounding whitespace', { declared: '  ' + CUSTOM + ' ' }, CUSTOM + '/js/v3/', 'rkt.yourcompany.com'],
                ['an upper-case scheme', { declared: 'HTTPS://rkt.yourcompany.com' }, 'HTTPS://rkt.yourcompany.com/js/v3/', 'rkt.yourcompany.com'],
                ["Rokt's own domain", { declared: 'https://apps.rokt-api.com' }, DEFAULT_PREFIX, 'apps.rokt-api.com'],
                ['a protocol-relative value, as https', { declared: '//rkt.yourcompany.com' }, CUSTOM + '/js/v3/', 'rkt.yourcompany.com'],
                ['valid punycode', { declared: 'https://xn--mnchen-3ya.de' }, 'https://xn--mnchen-3ya.de/js/v3/', 'xn--mnchen-3ya.de'],
            ];

            kept.forEach(([name, setup, prefix, domain]) => {
                it('keeps ' + name, () => {
                    const run = loadWith(setup);
                    expect(run.src.indexOf(prefix)).toBe(0);
                    expect(run.domain).toBe(domain);
                    expect(run.windowValue).toBe(prefix.split('/js/v3/')[0]);
                });
            });

            // Anything that is not an https:// URL with a host loads from Rokt's domain.
            const defaulted: Array<[string, RoktDomainSetup]> = [
                ['an undeclared name', {}],
                ['undefined', { declared: undefined }],
                ['an empty string', { declared: '' }],
                ['http://', { declared: 'http://rkt.yourcompany.com' }],
                ['a value with no scheme', { declared: 'rkt.yourcompany.com' }],
                ['a protocol-relative value with no host', { declared: '//' }],
                ['https:// with no host', { declared: 'https://' }],
                ['a javascript: URL', { declared: 'javascript:alert(1)//' }],
                ['a port with no host', { declared: 'https://:443' }],
                ['a host with a space', { declared: 'https://bad host' }],
                ['a host with a port', { declared: CUSTOM + ':443' }],
                ['a host with a path', { declared: CUSTOM + '/path' }],
                ['a host with a query', { declared: CUSTOM + '?a=b' }],
                ['a host with a fragment', { declared: CUSTOM + '#a' }],
                ['userinfo before the host', { declared: 'https://user@rkt.yourcompany.com' }],
                ['a percent-encoded host', { declared: 'https://rkt%2Eyourcompany.com' }],
                ['a label starting with a hyphen', { declared: 'https://-rkt.yourcompany.com' }],
                ['an empty label', { declared: 'https://rkt..yourcompany.com' }],
                ['a non-ASCII host', { declared: 'https://rkt.yourcompàny.com' }],
                ['a backslash after the host', { declared: CUSTOM + '\\evil.com' }],
                ['an out-of-range IPv4 address', { declared: 'https://999.999.999.999' }],
                ['a host ending in a number', { declared: 'https://example.123' }],
                ['a host ending in a hex number', { declared: 'https://example.0x1f' }],
                ['a hex host the browser rewrites to an IP', { declared: 'https://0x1f' }],
                ['a number the browser rewrites to an IP', { declared: 'https://123' }],
                ['invalid punycode', { declared: 'https://xn--zz.yourcompany.com' }],
                ['a number', { declared: 42 }],
                ['an element named ROKT_DOMAIN', { onWindow: Object.assign(document.createElement('a'), { href: 'https://example.com' }) }],
            ];

            defaulted.forEach(([name, setup]) => {
                it('uses the default domain for ' + name, () => {
                    const run = loadWith(setup);
                    expect(run.src.indexOf(DEFAULT_PREFIX)).toBe(0);
                    expect(run.domain).toBe('apps.rokt-api.com');
                    expect(run.windowValue).toBe('https://apps.rokt-api.com');
                });
            });

            describe('in a browser without URL', () => {
                const realURL = (globalThis as any).URL;
                beforeEach(() => { (globalThis as any).URL = undefined; });
                afterEach(() => { (globalThis as any).URL = realURL; });

                it('keeps a valid host and trims a trailing slash', () => {
                    const run = loadWith({ declared: CUSTOM + '/' });
                    expect(run.src.indexOf(CUSTOM + '/js/v3/')).toBe(0);
                    expect(run.domain).toBe('rkt.yourcompany.com');
                    expect(run.windowValue).toBe(CUSTOM);
                });

                [
                    CUSTOM + ':443',
                    'https://999.999.999.999',
                    'https://example.123',
                    'https://0x1f',
                    'https://xn--zz.yourcompany.com',
                    'https://sub.XN--ZZ.yourcompany.com',
                ].forEach(value => {
                    it('still uses the default domain for ' + value, () => {
                        const run = loadWith({ declared: value });
                        expect(run.src.indexOf(DEFAULT_PREFIX)).toBe(0);
                        expect(run.domain).toBe('apps.rokt-api.com');
                        expect(run.windowValue).toBe('https://apps.rokt-api.com');
                    });
                });
            });
        });
    });
});

['snippet.js', 'snippet.min.js', 'snippet.rokt.js', 'snippet.rokt.min.js'].forEach(file => {
    ['noTargeting', 'noFunctional', 'doNotShareOrSell'].forEach(flag => {
        it(file + ' applies the latest pre-load ' + flag + ' before initial cookie sync', () => {
            const source = read(file);
            const run = file.indexOf('.rokt.') === -1
                ? runSnippetAtProtocol(source, 'https:')
                : runRoktSnippetAtProtocol(source, 'https:');
            const { mParticle } = run;
            mParticle.Rokt.setPrivacyControl({ [flag]: false });
            mParticle.Rokt.selectPlacements({ attributes: {} });
            mParticle.Rokt.setPrivacyControl({ [flag]: true });
            expect(mParticle.config.rq.map(item => item[0])).toEqual([
                'Rokt.setPrivacyControl', 'Rokt.selectPlacements', 'Rokt.setPrivacyControl',
            ]);

            const consent = new CookieConsentManager({ noFunctional: false, noTargeting: false });
            const manager = new RoktManager();
            // This is the binding done before initialization can attempt cookie sync.
            manager._bindCookieConsentManager(consent, mParticle.config.rq);
            expect(mParticle.config.rq).toEqual([['Rokt.selectPlacements', { attributes: {} }]]);
            const instance = {
                _CookieConsentManager: consent,
                _Store: {
                    webviewBridgeEnabled: false,
                    pixelConfigurations: [{
                        moduleId: PARTNER_MODULE_IDS.Rokt,
                        pixelUrl: 'https://example.com/pixel',
                        settings: {},
                    }],
                },
                _Persistence: { getPersistence: () => ({ testMPID: { csd: {} } }) },
                _Consent: { isEnabledForUserConsent: () => true },
                Identity: { getCurrentUser: () => null },
                Logger: { error: jest.fn() },
            } as unknown as IMParticleWebSDKInstance;
            const sync = new CookieSyncManager(instance);
            sync.performCookieSync = jest.fn();
            sync.attemptCookieSync('testMPID', true);
            expect(sync.performCookieSync).not.toHaveBeenCalled();
            expect(instance.Logger.error).not.toHaveBeenCalled();
            manager.setPrivacyControl({ [flag]: false });
            sync.attemptCookieSync('testMPID', true);
            expect(sync.performCookieSync).toHaveBeenCalledTimes(1);
            expect(instance.Logger.error).not.toHaveBeenCalled();
        });
    });
});

it('README documents the committed minified snippet, and only once', () => {
    const readme = read('README.md');
    const loaderLines = readme
        .split('\n')
        .filter(line => LOADER_LINE_ANY_INDENT.test(line))
        .map(line => line.trim());

    expect(loaderLines).toHaveLength(1);
    expect(loaderLines[0]).toBe(read('snippet.min.js').trim());

    const examples = (
        readme.match(/```javascript\n[\s\S]*?\n```/g) || []
    ).filter(block => block.indexOf('//load the SDK') !== -1);

    expect(
        examples,
        'the script-tag example, not some other fenced block'
    ).toHaveLength(1);
    expect(examples[0]).toContain(loaderLines[0]);
});
