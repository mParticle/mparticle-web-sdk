import { IKitConfigs } from '../../src/configAPIClient';
import Constants from '../../src/constants';
import { IdentityResult } from '../../src/identity-user-interfaces';
import { IRoktKit } from '../../src/roktManager';
import {
    IMParticleInstanceManager,
    SDKInitConfig,
} from '../../src/sdkRuntimeModels';
import { apiKey, testMPID, urls, workspaceToken } from '../src/config/constants';
import { deleteAllCookies } from './utils';

const resolvePromise = () => new Promise(resolve => setTimeout(resolve, 0));
const currentEmail = 'test@example.com';
const IDENTITY_CALLBACK_TIMEOUT_MS = 3000;

describe('RoktManager-to-RoktKit public facade integration', () => {
    let originalMParticle: unknown;
    let originalRokt: unknown;
    let originalFetch: unknown;
    let originalWindowFetch: unknown;
    let hadLauncherInstanceGuid: boolean;
    let originalLauncherInstanceGuid: unknown;
    let sdkFacade: IMParticleInstanceManager | undefined;
    let identityTimeoutId: ReturnType<typeof setTimeout> | undefined;

    beforeEach(() => {
        originalMParticle = (window as any).mParticle;
        originalRokt = (window as any).Rokt;
        originalFetch = (globalThis as any).fetch;
        originalWindowFetch = (window as any).fetch;
        hadLauncherInstanceGuid = Object.prototype.hasOwnProperty.call(
            globalThis,
            Constants.Rokt.LauncherInstanceGuidKey
        );
        originalLauncherInstanceGuid = (globalThis as any)[
            Constants.Rokt.LauncherInstanceGuidKey
        ];
        sdkFacade = undefined;
        identityTimeoutId = undefined;
        deleteAllCookies();
        window.localStorage.clear();
    });

    afterEach(() => {
        if (identityTimeoutId !== undefined) {
            clearTimeout(identityTimeoutId);
            identityTimeoutId = undefined;
        }
        if (sdkFacade) {
            const defaultInstance = sdkFacade.getInstance();
            if (defaultInstance?._Store) {
                defaultInstance._SessionManager.clearSessionTimeout();
                defaultInstance._APIClient?.uploader?.destroy();
                sdkFacade.reset();
            }
            sdkFacade = undefined;
        }
        (window as any).mParticle = originalMParticle;
        (window as any).Rokt = originalRokt;
        (globalThis as any).fetch = originalFetch;
        (window as any).fetch = originalWindowFetch;
        if (hadLauncherInstanceGuid) {
            (globalThis as any)[
                Constants.Rokt.LauncherInstanceGuidKey
            ] = originalLauncherInstanceGuid;
        } else {
            delete (globalThis as any)[Constants.Rokt.LauncherInstanceGuidKey];
        }
        deleteAllCookies();
        window.localStorage.clear();
    });

    it('clears an ordinary attribute while preserving a protected key across three selectPlacements calls through the public facade with the real RoktKit forwarder attached', async () => {
        const launcherSelectPlacements = jest.fn().mockResolvedValue({
            close: jest.fn(),
            getPlacements: jest.fn().mockResolvedValue([]),
        });
        const mockLauncher = {
            selectPlacements: launcherSelectPlacements,
            hashAttributes: jest.fn(),
            use: jest.fn(),
            terminate: jest.fn().mockResolvedValue(undefined),
        };
        const createLauncher = jest.fn().mockResolvedValue(mockLauncher);

        const identifyResponseBody = {
            mpid: testMPID,
            context: null,
            matched_identities: {
                device_application_stamp: 'my-das',
                email: currentEmail,
            },
            is_ephemeral: false,
            is_logged_in: true,
        };
        const mockFetch = jest.fn().mockImplementation((url: string) => {
            const body =
                typeof url === 'string' && url.indexOf(urls.identify) !== -1
                    ? identifyResponseBody
                    : {};
            return Promise.resolve({
                ok: true,
                status: 200,
                headers: {
                    get: () => null,
                },
                json: () => Promise.resolve(body),
                text: () => Promise.resolve(JSON.stringify(body)),
            });
        });

        let resolveIdentityReady:
            | ((result?: IdentityResult) => void)
            | undefined;
        const identityReady = new Promise<IdentityResult | undefined>(
            (resolve, reject) => {
                resolveIdentityReady = (result?: IdentityResult) => {
                    if (identityTimeoutId !== undefined) {
                        clearTimeout(identityTimeoutId);
                        identityTimeoutId = undefined;
                    }
                    resolve(result);
                };
                identityTimeoutId = setTimeout(() => {
                    identityTimeoutId = undefined;
                    reject(
                        new Error(
                            'Timed out waiting for SDK identityCallback'
                        )
                    );
                }, IDENTITY_CALLBACK_TIMEOUT_MS);
            }
        );

        const kitConfig = ({
            name: 'Rokt',
            moduleId: 181,
            isDebug: false,
            isSandbox: false,
            settings: {
                accountId: '123456',
                placementAttributesMapping: '[]',
            },
            url: '',
            throttleCallUrl: '',
            excludeAnonymousUser: false,
            attributeFilters: [],
            eventNameFilters: [],
            eventTypeFilters: [],
            screenNameFilters: [],
            screenAttributeFilters: [],
            userIdentityFilters: [],
            userAttributeFilters: [],
            filteringEventAttributeValue: null,
            filteringUserAttributeValue: null,
            eventSubscriptionId: 1,
            filteringConsentRuleValues: null,
            consentForwardingRules: null,
        } as unknown) as IKitConfigs;

        const config: SDKInitConfig = {
            workspaceToken,
            requestConfig: false,
            isDevelopmentMode: false,
            useCookieStorage: false,
            identifyRequest: {
                userIdentities: {
                    email: currentEmail,
                },
            },
            identityCallback: (result: IdentityResult) => {
                resolveIdentityReady?.(result);
            },
            kitConfigs: [kitConfig],
        };

        (globalThis as any).fetch = mockFetch;
        (window as any).fetch = mockFetch;
        (window as any).Rokt = {
            createLauncher,
        };
        (window as any).mParticle = undefined;

        jest.isolateModules(() => {
            const mod = require('../../src/mparticle-instance-manager') as {
                default: IMParticleInstanceManager;
            };
            sdkFacade = mod.default;
        });

        expect(sdkFacade).toBeDefined();
        const isolatedSdk = sdkFacade as IMParticleInstanceManager;
        expect((window as any).mParticle).toBe(isolatedSdk);

        const savedAddForwarder = isolatedSdk.addForwarder;
        (isolatedSdk as any).addForwarder = undefined;
        try {
            // Computed runtime require avoids pulling kits/rokt/src/Rokt-Kit.ts into this spec's ts-jest program; Jest routes it through roktKitTransformer.js.
            const roktKitModulePath = [
                '..',
                '..',
                'kits',
                'rokt',
                'src',
                'Rokt-Kit',
            ].join('/');
            jest.isolateModules(() => {
                const { register: registerRoktKit } = require(roktKitModulePath) as {
                    register: (config: {
                        kits?: Record<string, unknown>;
                    }) => void;
                };
                registerRoktKit(config as { kits?: Record<string, unknown> });
            });
        } finally {
            isolatedSdk.addForwarder = savedAddForwarder;
        }

        isolatedSdk.init(apiKey, config);
        const identityResult = await identityReady;
        expect(identityResult?.httpCode).toBe(200);
        await resolvePromise();

        const defaultInstance = isolatedSdk.getInstance();
        expect(isolatedSdk.Rokt).toBe(defaultInstance._RoktManager);

        const attachedKit = defaultInstance._RoktManager.kit as IRoktKit & {
            setUserAttribute: (key: string, value: unknown) => string;
        };
        expect(attachedKit).toBeDefined();
        expect(defaultInstance._Store.activeForwarders).toContain(attachedKit);

        const setUserAttributeSpy = jest.spyOn(attachedKit, 'setUserAttribute');

        await isolatedSdk.Rokt.selectPlacements({
            attributes: { tier: 'gold', noTargeting: true },
        });
        await isolatedSdk.Rokt.selectPlacements({
            attributes: { tier: '', noTargeting: '' },
        });
        await isolatedSdk.Rokt.selectPlacements({
            attributes: {},
        });

        expect(setUserAttributeSpy.mock.calls).toEqual([
            ['tier', 'gold'],
            ['noTargeting', true],
            ['tier', ''],
        ]);

        expect(launcherSelectPlacements).toHaveBeenCalledTimes(3);
        const assertCallAttributes = (
            attrs: Record<string, unknown>,
            expectedTier: string
        ) => {
            expect(attrs.tier).toBe(expectedTier);
            expect(attrs.noTargeting).toBe(true);
            expect(
                Object.keys(attrs).filter(key => key.toLowerCase() === 'tier')
            ).toEqual(['tier']);
            expect(
                Object.keys(attrs).filter(
                    key => key.toLowerCase() === 'notargeting'
                )
            ).toEqual(['noTargeting']);
        };

        assertCallAttributes(
            launcherSelectPlacements.mock.calls[0][0].attributes,
            'gold'
        );
        assertCallAttributes(
            launcherSelectPlacements.mock.calls[1][0].attributes,
            ''
        );
        assertCallAttributes(
            launcherSelectPlacements.mock.calls[2][0].attributes,
            ''
        );

        const savedAttributes = isolatedSdk.Identity.getCurrentUser().getAllUserAttributes();
        assertCallAttributes(savedAttributes, '');
    });
});
