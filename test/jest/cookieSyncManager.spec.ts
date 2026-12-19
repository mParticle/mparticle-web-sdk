import CookieSyncManager, {
    DAYS_IN_MILLISECONDS,
    IPixelConfiguration,
    CookieSyncDates,
    isLastSyncDateExpired,
    PARTNER_MODULE_IDS
} from '../../src/cookieSyncManager';
import { IMParticleWebSDKInstance } from '../../src/mp-instance';
import CookieConsentManager from '../../src/cookieConsentManager';
import { testMPID } from '../src/config/constants';

const pixelSettings: IPixelConfiguration = {
    name: 'TestPixel',
    moduleId: 5,
    esId: 24053,
    isDebug: true,
    isProduction: true,
    settings: {},
    frequencyCap: 14,
    pixelUrl: 'https://test.com',
    redirectUrl: '?redirect=https://redirect.com&mpid=%%mpid%%',
};

const roktPixelSettings: IPixelConfiguration = {
    name: 'Rokt',
    moduleId: PARTNER_MODULE_IDS.Rokt,
    pixelUrl: 'https://rokt.com/pixel',
    redirectUrl: '?redirect=https://redirect.com&mpid=%%mpid%%',
    frequencyCap: 14,
    settings: {},
} as IPixelConfiguration;

const pixelUrlAndRedirectUrl = 'https://test.com%3Fredirect%3Dhttps%3A%2F%2Fredirect.com%26mpid%3DtestMPID';

describe('CookieSyncManager', () => {
    describe('#attemptCookieSync', () => {
        // https://go.mparticle.com/work/SQDSDKS-6915
        it('should perform a cookie sync with defaults', () => {
            const mockMPInstance = ({
                _Store: {
                    webviewBridgeEnabled: false,
                    pixelConfigurations: [pixelSettings],
                },
                _CookieConsentManager: { getNoFunctional: jest.fn().mockReturnValue(false) },
                _Persistence: {
                    getPersistence: () => ({testMPID: {
                        csd: {}
                    }}),
                },
                _Consent: {
                    isEnabledForUserConsent: jest.fn().mockReturnValue(true),
                },
                Identity: {
                    getCurrentUser: jest.fn().mockReturnValue({
                        getMPID: () => testMPID,
                    }),
                },
            } as unknown) as IMParticleWebSDKInstance;

            const cookieSyncManager = new CookieSyncManager(mockMPInstance);
            cookieSyncManager.performCookieSync = jest.fn();

            cookieSyncManager.attemptCookieSync(testMPID, true);

            expect(cookieSyncManager.performCookieSync).toHaveBeenCalledWith(
                pixelUrlAndRedirectUrl,
                '5',
                testMPID,
                {},
            );            
        });

        it('should not call performCookieSync if pixelURL is empty', () => {
            const pixelSettingsWithoutPixelUrl = {...pixelSettings, pixelUrl: ''}
            const mockMPInstance = ({
                _Store: {
                    webviewBridgeEnabled: false,
                    pixelConfigurations: [pixelSettingsWithoutPixelUrl],
                },
                _CookieConsentManager: { getNoFunctional: jest.fn().mockReturnValue(false) },
                _Persistence: {
                    getPersistence: () => ({testMPID: {
                        csd: {}
                    }}),
                },
                _Consent: {
                    isEnabledForUserConsent: jest.fn().mockReturnValue(true),
                },
                Identity: {
                    getCurrentUser: jest.fn().mockReturnValue({
                        getMPID: () => testMPID,
                    }),
                },
            } as unknown) as IMParticleWebSDKInstance;

            const cookieSyncManager = new CookieSyncManager(mockMPInstance);
            cookieSyncManager.performCookieSync = jest.fn();

            cookieSyncManager.attemptCookieSync(testMPID, true);

            expect(cookieSyncManager.performCookieSync).not.toHaveBeenCalled();
        });

        it('should not call performCookieSync if mpid is not defined', () => {
            const mockMPInstance = ({
                _Store: {
                    webviewBridgeEnabled: false,
                    pixelConfigurations: [pixelSettings],
                },
                _CookieConsentManager: { getNoFunctional: jest.fn().mockReturnValue(false) },
                _Persistence: {
                    getPersistence: () => ({testMPID: {
                        csd: {}
                    }}),
                },
            } as unknown) as IMParticleWebSDKInstance;

            const cookieSyncManager = new CookieSyncManager(mockMPInstance);
            cookieSyncManager.performCookieSync = jest.fn();

            cookieSyncManager.attemptCookieSync(null, true);

            expect(cookieSyncManager.performCookieSync).not.toHaveBeenCalled();
        });

        it('should not call performCookieSync if webviewBridgeEnabled is true', () => {
            const mockMPInstance = ({
                _Store: {
                    webviewBridgeEnabled: true,
                    pixelConfigurations: [pixelSettings],
                },
                _CookieConsentManager: { getNoFunctional: jest.fn().mockReturnValue(false) },
                _Persistence: {
                    getPersistence: () => ({testMPID: {
                        csd: {}
                    }}),
                },
            } as unknown) as IMParticleWebSDKInstance;

            const cookieSyncManager = new CookieSyncManager(mockMPInstance);
            cookieSyncManager.performCookieSync = jest.fn();

            cookieSyncManager.attemptCookieSync(testMPID, true);

            expect(cookieSyncManager.performCookieSync).not.toHaveBeenCalled();
        });

        it('should call performCookieSync when there are filteringConsentRuleValues and mpidIsNotInCookies = false', () => {
            const myPixelSettings: IPixelConfiguration = {
                pixelUrl: 'https://test.com',
                moduleId: 5,
                redirectUrl: '?redirect=https://redirect.com&mpid=%%mpid%%',
                filteringConsentRuleValues: {
                    values: ['test'],
                },
            } as unknown as IPixelConfiguration;

            const mockMPInstance = ({
                _Store: {
                    webviewBridgeEnabled: false,
                    pixelConfigurations: [myPixelSettings],
                },
                _CookieConsentManager: { getNoFunctional: jest.fn().mockReturnValue(false) },
                _Persistence: {
                    getPersistence: () => ({testMPID: {
                        csd: {}
                    }}),
                },
                Identity: {
                    getCurrentUser: jest.fn().mockReturnValue({
                        getMPID: () => testMPID,
                    }),
                },
                _Consent: {
                    isEnabledForUserConsent: jest.fn().mockReturnValue(true),
                },
            } as unknown) as IMParticleWebSDKInstance;

            const cookieSyncManager = new CookieSyncManager(mockMPInstance);
            cookieSyncManager.performCookieSync = jest.fn();

            cookieSyncManager.attemptCookieSync(testMPID, false);

            expect(cookieSyncManager.performCookieSync).toHaveBeenCalledWith(
                pixelUrlAndRedirectUrl,
                '5',
                testMPID,
                {},
            );
        });

        it('should update the cookie sync url if a redirectUrl is defined', () => {
            const myPixelSettings: IPixelConfiguration = {
                pixelUrl: 'https://test.com',
                redirectUrl: '?redirect=https://redirect.com&mpid=%%mpid%%',
            } as unknown as IPixelConfiguration;

            const mockMPInstance = ({
                _Store: {
                    webviewBridgeEnabled: false,
                    pixelConfigurations: [{...pixelSettings, ...myPixelSettings}],
                },
                _CookieConsentManager: { getNoFunctional: jest.fn().mockReturnValue(false) },
                _Persistence: {
                    getPersistence: () => ({testMPID: {
                        csd: {}
                    }}),
                },
                _Consent: {
                    isEnabledForUserConsent: jest.fn().mockReturnValue(true),
                },
                Identity: {
                    getCurrentUser: jest.fn().mockReturnValue({
                        getMPID: () => testMPID,
                    }),
                },
            } as unknown) as IMParticleWebSDKInstance;

            const cookieSyncManager = new CookieSyncManager(mockMPInstance);
            cookieSyncManager.performCookieSync = jest.fn();

            cookieSyncManager.attemptCookieSync(testMPID, true);

            expect(cookieSyncManager.performCookieSync).toHaveBeenCalledWith(
                pixelUrlAndRedirectUrl,
                '5',
                testMPID,
                {},
            );
        });

        it('should call performCookieSync if lastSyncDateForModule is null', () => {
            const mockMPInstance = ({
                _Store: {
                    webviewBridgeEnabled: false,
                    pixelConfigurations: [pixelSettings],
                },
                _CookieConsentManager: { getNoFunctional: jest.fn().mockReturnValue(false) },
                _Persistence: {
                    getPersistence: () => ({testMPID: {}}),
                },
                _Consent: {
                    isEnabledForUserConsent: jest.fn().mockReturnValue(true),
                },
                Identity: {
                    getCurrentUser: jest.fn().mockReturnValue({
                        getMPID: () => testMPID,
                    }),
                },
            } as unknown) as IMParticleWebSDKInstance;

            const cookieSyncManager = new CookieSyncManager(mockMPInstance);
            cookieSyncManager.performCookieSync = jest.fn();

            cookieSyncManager.attemptCookieSync(testMPID, true);

            expect(cookieSyncManager.performCookieSync).toHaveBeenCalledWith(
                pixelUrlAndRedirectUrl,
                '5',
                testMPID,
                {},
            );
        });

        it('should call performCookieSync if lastSyncDateForModule has passed the frequency cap', () => {
            const now = new Date().getTime();

            // Rev the date by one
            const cookieSyncDateInPast = now - ( pixelSettings.frequencyCap  + 1 ) * DAYS_IN_MILLISECONDS;

            const mockMPInstance = ({
                _Store: {
                    webviewBridgeEnabled: false,
                    pixelConfigurations: [pixelSettings],
                },
                _CookieConsentManager: { getNoFunctional: jest.fn().mockReturnValue(false) },
                _Persistence: {
                    getPersistence: () => ({testMPID: {
                        csd: { 5: cookieSyncDateInPast }
                    }}),
                },
                _Consent: {
                    isEnabledForUserConsent: jest.fn().mockReturnValue(true),
                },
                Identity: {
                    getCurrentUser: jest.fn().mockReturnValue({
                        getMPID: () => testMPID,
                    }),
                },
            } as unknown) as IMParticleWebSDKInstance;

            const cookieSyncManager = new CookieSyncManager(mockMPInstance);
            cookieSyncManager.performCookieSync = jest.fn();

            cookieSyncManager.attemptCookieSync(testMPID, true);

            expect(cookieSyncManager.performCookieSync).toHaveBeenCalledWith(
                pixelUrlAndRedirectUrl,
                '5',
                testMPID,
                {
                    5: cookieSyncDateInPast 
                },
            );
        });

        it('should call performCookieSync when there was not a previous cookie-sync', () => {
            const mockMPInstance = ({
                _Store: {
                    webviewBridgeEnabled: false,
                    pixelConfigurations: [pixelSettings],
                },
                _CookieConsentManager: { getNoFunctional: jest.fn().mockReturnValue(false) },
                _Persistence: {
                    getPersistence: () => ({testMPID: {}}),
                },
                _Consent: {
                    isEnabledForUserConsent: jest.fn().mockReturnValue(true),
                },
                Identity: {
                    getCurrentUser: jest.fn().mockReturnValue({
                        getMPID: () => testMPID,
                    }),
                },
                Logger: {
                    verbose: jest.fn(),
                },
            } as unknown) as IMParticleWebSDKInstance;

            const cookieSyncManager = new CookieSyncManager(mockMPInstance);
            cookieSyncManager.performCookieSync = jest.fn();

            cookieSyncManager.attemptCookieSync(testMPID, true);

            expect(cookieSyncManager.performCookieSync).toHaveBeenCalledWith(
                pixelUrlAndRedirectUrl,
                '5',
                testMPID, 
                {},
            );
        });

        it('should not call performCookieSync if persistence is empty', () => {
            const mockMPInstance = ({
                _Store: {
                    webviewBridgeEnabled: false,
                    pixelConfigurations: [pixelSettings],
                },
                _CookieConsentManager: { getNoFunctional: jest.fn().mockReturnValue(false) },
                _Persistence: {
                    getPersistence: () => ({}),
                },
            } as unknown) as IMParticleWebSDKInstance;

            const cookieSyncManager = new CookieSyncManager(mockMPInstance);
            cookieSyncManager.performCookieSync = jest.fn();

            cookieSyncManager.attemptCookieSync(testMPID, true);

            expect(cookieSyncManager.performCookieSync).not.toHaveBeenCalled();
        });

        it('should not call performCookieSync if the user has not consented to the cookie sync', () => {
            const loggerSpy = jest.fn();
            const myPixelSettings: IPixelConfiguration = {
                pixelUrl: 'https://test.com',
                redirectUrl: '?redirect=https://redirect.com&mpid=%%mpid%%',
                filteringConsentRuleValues: {
                    values: ['test'],
                },
            } as unknown as IPixelConfiguration;   

            const mockMPInstance = ({
                _Store: {
                    webviewBridgeEnabled: false,
                    pixelConfigurations: [myPixelSettings],
                },
                _CookieConsentManager: { getNoFunctional: jest.fn().mockReturnValue(false) },
                _Persistence: {
                    getPersistence: () => ({testMPID: {
                        csd: {}
                    }}),
                },
                _Consent: {
                    isEnabledForUserConsent: jest.fn().mockReturnValue(false),
                },
                Identity: {
                    getCurrentUser: jest.fn().mockReturnValue({
                        getMPID: () => '123',
                    }),
                },
                Logger: {
                    verbose: loggerSpy,
                },
            } as unknown) as IMParticleWebSDKInstance;

            const cookieSyncManager = new CookieSyncManager(mockMPInstance);
            cookieSyncManager.performCookieSync = jest.fn();

            cookieSyncManager.attemptCookieSync(
                '123',
                false,
            );

            expect(cookieSyncManager.performCookieSync).not.toHaveBeenCalled();
        });

        describe('Rokt noTargeting privacy flag', () => {
            it('should block cookie sync when noTargeting is true', () => {
                const mockMPInstance = ({
                    _Store: {
                        webviewBridgeEnabled: false,
                        pixelConfigurations: [roktPixelSettings],
                    },
                    _Persistence: {
                        getPersistence: () => ({ testMPID: { csd: {} } }),
                    },
                    _Consent: {
                        isEnabledForUserConsent: jest.fn().mockReturnValue(true),
                    },
                    _CookieConsentManager: {
                        getNoFunctional: jest.fn().mockReturnValue(false),
                        getNoTargeting: jest.fn().mockReturnValue(true),
                    },
                    Identity: {
                        getCurrentUser: jest.fn().mockReturnValue({ getMPID: () => testMPID }),
                    },
                } as unknown) as IMParticleWebSDKInstance;

                const cookieSyncManager = new CookieSyncManager(mockMPInstance);
                cookieSyncManager.performCookieSync = jest.fn();

                cookieSyncManager.attemptCookieSync(testMPID, true);

                expect(mockMPInstance._CookieConsentManager.getNoTargeting).toHaveBeenCalled();
                expect(cookieSyncManager.performCookieSync).not.toHaveBeenCalled();
            });

            it('should allow cookie sync when noTargeting is false', () => {
                const mockMPInstance = ({
                    _Store: {
                        webviewBridgeEnabled: false,
                        pixelConfigurations: [roktPixelSettings],
                    },
                    _Persistence: {
                        getPersistence: () => ({ testMPID: { csd: {} } }),
                    },
                    _Consent: {
                        isEnabledForUserConsent: jest.fn().mockReturnValue(true),
                    },
                    _CookieConsentManager: {
                        getNoFunctional: jest.fn().mockReturnValue(false),
                        getNoTargeting: jest.fn().mockReturnValue(false),
                        getDoNotShareOrSell: jest.fn().mockReturnValue(false),
                        getNoRoktFunctional: jest.fn().mockReturnValue(false),
                    },
                    Identity: {
                        getCurrentUser: jest.fn().mockReturnValue({ getMPID: () => testMPID }),
                    },
                } as unknown) as IMParticleWebSDKInstance;

                const cookieSyncManager = new CookieSyncManager(mockMPInstance);
                cookieSyncManager.performCookieSync = jest.fn();

                cookieSyncManager.attemptCookieSync(testMPID, true);

                expect(mockMPInstance._CookieConsentManager.getNoTargeting).toHaveBeenCalled();
                expect(cookieSyncManager.performCookieSync).toHaveBeenCalled();
            });

            it('should allow cookie sync when noTargeting is false by default', () => {
                const cookieConsentManager = new CookieConsentManager({ noTargeting: undefined, noFunctional: undefined }); // Defaults to noTargeting: false

                const mockMPInstance = ({
                    _Store: {
                        webviewBridgeEnabled: false,
                        pixelConfigurations: [roktPixelSettings],
                    },
                    _Persistence: {
                        getPersistence: () => ({ testMPID: { csd: {} } }),
                    },
                    _Consent: {
                        isEnabledForUserConsent: jest.fn().mockReturnValue(true),
                    },
                    _CookieConsentManager: cookieConsentManager,
                    Identity: {
                        getCurrentUser: jest.fn().mockReturnValue({ getMPID: () => testMPID }),
                    },
                } as unknown) as IMParticleWebSDKInstance;

                const cookieSyncManager = new CookieSyncManager(mockMPInstance);
                cookieSyncManager.performCookieSync = jest.fn();

                cookieSyncManager.attemptCookieSync(testMPID, true);

                // Default noTargeting is false, so cookie sync should be allowed
                expect(cookieConsentManager.getNoTargeting()).toBe(false);
                expect(cookieSyncManager.performCookieSync).toHaveBeenCalled();
            });

            it('should not check noTargeting for non-Rokt partners', () => {
                const mockMPInstance = ({
                    _Store: {
                        webviewBridgeEnabled: false,
                        pixelConfigurations: [pixelSettings], // Uses non-Rokt pixelSettings (moduleId: 5)
                    },
                    _Persistence: {
                        getPersistence: () => ({ testMPID: { csd: {} } }),
                    },
                    _Consent: {
                        isEnabledForUserConsent: jest.fn().mockReturnValue(true),
                    },
                    _CookieConsentManager: {
                        getNoFunctional: jest.fn().mockReturnValue(false),
                        getNoTargeting: jest.fn().mockReturnValue(true),
                    },
                    Identity: {
                        getCurrentUser: jest.fn().mockReturnValue({ getMPID: () => testMPID }),
                    },
                } as unknown) as IMParticleWebSDKInstance;

                const cookieSyncManager = new CookieSyncManager(mockMPInstance);
                cookieSyncManager.performCookieSync = jest.fn();

                cookieSyncManager.attemptCookieSync(testMPID, true);

                // Should not check noTargeting for non-Rokt partners
                expect(mockMPInstance._CookieConsentManager.getNoTargeting).not.toHaveBeenCalled();
                // Should still perform cookie sync
                expect(cookieSyncManager.performCookieSync).toHaveBeenCalled();
            });
        });

        describe('Rokt doNotShareOrSell and Global Privacy Control', () => {
            const createMockMPInstance = (
                pixelConfigurations: IPixelConfiguration[],
                cookieConsentManager: CookieConsentManager
            ) => ({
                _Store: {
                    webviewBridgeEnabled: false,
                    pixelConfigurations,
                },
                _Persistence: {
                    getPersistence: () => ({ testMPID: { csd: {} } }),
                },
                _Consent: {
                    isEnabledForUserConsent: jest.fn().mockReturnValue(true),
                },
                _CookieConsentManager: cookieConsentManager,
                Identity: {
                    getCurrentUser: jest.fn().mockReturnValue({ getMPID: () => testMPID }),
                },
            } as unknown) as IMParticleWebSDKInstance;

            const attemptCookieSync = (mockMPInstance: IMParticleWebSDKInstance) => {
                const cookieSyncManager = new CookieSyncManager(mockMPInstance);
                cookieSyncManager.performCookieSync = jest.fn();
                cookieSyncManager.attemptCookieSync(testMPID, true);
                return cookieSyncManager.performCookieSync as jest.Mock;
            };

            const noFlags = () => new CookieConsentManager({ noFunctional: false, noTargeting: false });

            afterEach(() => {
                jest.restoreAllMocks();
                delete (navigator as any).globalPrivacyControl;
            });

            it('should block the Rokt cookie sync when doNotShareOrSell is true', () => {
                const cookieConsentManager = new CookieConsentManager({
                    noFunctional: false,
                    noTargeting: false,
                    doNotShareOrSell: true,
                });

                const performCookieSync = attemptCookieSync(
                    createMockMPInstance([roktPixelSettings], cookieConsentManager)
                );

                expect(performCookieSync).not.toHaveBeenCalled();
            });

            it('should block the Rokt cookie sync when the browser sends Global Privacy Control', () => {
                (navigator as any).globalPrivacyControl = true;

                const performCookieSync = attemptCookieSync(
                    createMockMPInstance([roktPixelSettings], noFlags())
                );

                expect(performCookieSync).not.toHaveBeenCalled();
            });

            it('should read Global Privacy Control on each attempt, not once per instance', () => {
                const cookieSyncManager = new CookieSyncManager(
                    createMockMPInstance([roktPixelSettings], noFlags())
                );
                cookieSyncManager.performCookieSync = jest.fn();

                (navigator as any).globalPrivacyControl = false;
                cookieSyncManager.attemptCookieSync(testMPID, true);

                (navigator as any).globalPrivacyControl = true;
                cookieSyncManager.attemptCookieSync(testMPID, true);

                expect(cookieSyncManager.performCookieSync).toHaveBeenCalledTimes(1);
            });

            it.each([
                ['doNotShareOrSell', () => new CookieConsentManager({ noFunctional: false, noTargeting: false, doNotShareOrSell: true })],
                ['Global Privacy Control', () => {
                    (navigator as any).globalPrivacyControl = true;
                    return noFlags();
                }],
            ])('should still sync a non-Rokt pixel when %s blocks the Rokt one', (_, setUp) => {
                const performCookieSync = attemptCookieSync(
                    createMockMPInstance([roktPixelSettings, pixelSettings], setUp())
                );

                expect(performCookieSync).toHaveBeenCalledTimes(1);
                expect(performCookieSync).toHaveBeenCalledWith(
                    pixelUrlAndRedirectUrl,
                    '5',
                    testMPID,
                    {},
                );
            });

            it('should sync the Rokt pixel when no privacy flag is set and Global Privacy Control is false', () => {
                (navigator as any).globalPrivacyControl = false;

                const performCookieSync = attemptCookieSync(
                    createMockMPInstance([roktPixelSettings], noFlags())
                );

                expect(performCookieSync).toHaveBeenCalledTimes(1);
                expect(performCookieSync).toHaveBeenCalledWith(
                    expect.any(String),
                    PARTNER_MODULE_IDS.Rokt.toString(),
                    testMPID,
                    {},
                );
            });

            it('should sync the Rokt pixel when navigator is unavailable', () => {
                jest.spyOn(window, 'navigator', 'get').mockReturnValue(undefined);

                const performCookieSync = attemptCookieSync(
                    createMockMPInstance([roktPixelSettings], noFlags())
                );

                expect(performCookieSync).toHaveBeenCalledTimes(1);
            });

            it('should block the Rokt pixel but not the others when noTargeting is true', () => {
                const cookieConsentManager = new CookieConsentManager({ noFunctional: false, noTargeting: true });

                const performCookieSync = attemptCookieSync(
                    createMockMPInstance([roktPixelSettings, pixelSettings], cookieConsentManager)
                );

                expect(performCookieSync).toHaveBeenCalledTimes(1);
                expect(performCookieSync.mock.calls[0][1]).toBe('5');
            });

            it('should block every pixel when noFunctional is true', () => {
                const cookieConsentManager = new CookieConsentManager({ noFunctional: true, noTargeting: false });

                const performCookieSync = attemptCookieSync(
                    createMockMPInstance([roktPixelSettings, pixelSettings], cookieConsentManager)
                );

                expect(performCookieSync).not.toHaveBeenCalled();
            });

            describe('noRoktFunctional', () => {
                it('blocks the Rokt pixel but still syncs the others at initialization', () => {
                    const cookieConsentManager = new CookieConsentManager({
                        noFunctional: false,
                        noRoktFunctional: true,
                        noTargeting: false,
                    });

                    const performCookieSync = attemptCookieSync(
                        createMockMPInstance([roktPixelSettings, pixelSettings], cookieConsentManager)
                    );

                    expect(cookieConsentManager.getNoFunctional()).toBe(false);
                    expect(performCookieSync).toHaveBeenCalledTimes(1);
                    expect(performCookieSync).toHaveBeenCalledWith(
                        pixelUrlAndRedirectUrl,
                        '5',
                        testMPID,
                        {},
                    );
                });

                it('blocks the Rokt pixel while set from the page and syncs it once cleared', () => {
                    const cookieConsentManager = noFlags();
                    const cookieSyncManager = new CookieSyncManager(
                        createMockMPInstance([roktPixelSettings], cookieConsentManager)
                    );
                    cookieSyncManager.performCookieSync = jest.fn();

                    cookieConsentManager.setPageFlags({ noRoktFunctional: true });
                    cookieSyncManager.attemptCookieSync(testMPID, true);
                    expect(cookieSyncManager.performCookieSync).not.toHaveBeenCalled();

                    cookieConsentManager.setPageFlags({ noRoktFunctional: false });
                    cookieSyncManager.attemptCookieSync(testMPID, true);
                    expect(cookieSyncManager.performCookieSync).toHaveBeenCalledTimes(1);
                    expect((cookieSyncManager.performCookieSync as jest.Mock).mock.calls[0][1]).toBe(
                        PARTNER_MODULE_IDS.Rokt.toString()
                    );
                });

                it('blocks every pixel when noFunctional is also set', () => {
                    const cookieConsentManager = new CookieConsentManager({
                        noFunctional: true,
                        noRoktFunctional: true,
                        noTargeting: false,
                    });

                    const performCookieSync = attemptCookieSync(
                        createMockMPInstance([roktPixelSettings, pixelSettings], cookieConsentManager)
                    );

                    expect(performCookieSync).not.toHaveBeenCalled();
                });
            });
        });

        it('should return early if requiresConsent and mpidIsNotInCookies are both true', () => {
            const myPixelSettings: IPixelConfiguration = {
                pixelUrl: 'https://test.com',
                redirectUrl: '?redirect=https://redirect.com&mpid=%%mpid%%',
                filteringConsentRuleValues: {
                    values: ['test'],
                },
            } as unknown as IPixelConfiguration;            const loggerSpy = jest.fn();

            const mockMPInstance = ({
                _Store: {
                    webviewBridgeEnabled: false,
                    pixelConfigurations: [myPixelSettings], // empty values will make require consent to be true
                },
                _CookieConsentManager: { getNoFunctional: jest.fn().mockReturnValue(false) },
                _Persistence: {
                    getPersistence: () => ({testMPID: {
                        csd: {}
                    }}),
                },
                _Consent: {
                    isEnabledForUserConsent: jest.fn().mockReturnValue(true),
                },
                Identity: {
                    getCurrentUser: jest.fn().mockReturnValue({
                        getMPID: () => '123',
                    }),
                },
                Logger: {
                    verbose: loggerSpy,
                },
            } as unknown) as IMParticleWebSDKInstance;

            const cookieSyncManager = new CookieSyncManager(mockMPInstance);
            cookieSyncManager.performCookieSync = jest.fn();

            cookieSyncManager.attemptCookieSync(
                '123',
                true
            );

            expect(cookieSyncManager.performCookieSync).not.toHaveBeenCalled();
        });

        describe('Trade Desk domain parameter', () => {
            const originalLocation = window.location;

            beforeEach(() => {
                // Mock window.location.hostname
                delete (window as any).location;
                (window as any).location = { ...originalLocation, hostname: 'example.com' };
            });

            afterEach(() => {
                (window as any).location = originalLocation;
            });

            it('should add domain parameter for Trade Desk (module ID 103)', () => {
                const tradeDeskPixelSettings: IPixelConfiguration = {
                    ...pixelSettings,
                    moduleId: PARTNER_MODULE_IDS.TradeDesk, // 103
                    pixelUrl: 'https://insight.adsrvr.org/track/up?adv=abc123',
                    redirectUrl: '',
                };

                const mockMPInstance = ({
                    _Store: {
                        webviewBridgeEnabled: false,
                        pixelConfigurations: [tradeDeskPixelSettings],
                    },
                    _CookieConsentManager: { getNoFunctional: jest.fn().mockReturnValue(false) },
                    _Persistence: {
                        getPersistence: () => ({testMPID: {
                            csd: {}
                        }}),
                    },
                    _Consent: {
                        isEnabledForUserConsent: jest.fn().mockReturnValue(true),
                    },
                    Identity: {
                        getCurrentUser: jest.fn().mockReturnValue({
                            getMPID: () => testMPID,
                        }),
                    },
                } as unknown) as IMParticleWebSDKInstance;

                const cookieSyncManager = new CookieSyncManager(mockMPInstance);
                cookieSyncManager.performCookieSync = jest.fn();

                cookieSyncManager.attemptCookieSync(testMPID, true);

                expect(cookieSyncManager.performCookieSync).toHaveBeenCalledWith(
                    'https://insight.adsrvr.org/track/up?adv=abc123&domain=example.com',
                    '103',
                    testMPID,
                    {},
                );
            });

            it('should not add domain parameter for non-Trade Desk partners', () => {
                const nonTradeDeskPixelSettings: IPixelConfiguration = {
                    ...pixelSettings,
                    moduleId: PARTNER_MODULE_IDS.AppNexus, // 50
                    pixelUrl: 'https://ib.adnxs.com/cookie_sync?adv=abc123',
                    redirectUrl: '',
                };

                const mockMPInstance = ({
                    _Store: {
                        webviewBridgeEnabled: false,
                        pixelConfigurations: [nonTradeDeskPixelSettings],
                    },
                    _CookieConsentManager: { getNoFunctional: jest.fn().mockReturnValue(false) },
                    _Persistence: {
                        getPersistence: () => ({testMPID: {
                            csd: {}
                        }}),
                    },
                    _Consent: {
                        isEnabledForUserConsent: jest.fn().mockReturnValue(true),
                    },
                    Identity: {
                        getCurrentUser: jest.fn().mockReturnValue({
                            getMPID: () => testMPID,
                        }),
                    },
                } as unknown) as IMParticleWebSDKInstance;

                const cookieSyncManager = new CookieSyncManager(mockMPInstance);
                cookieSyncManager.performCookieSync = jest.fn();

                cookieSyncManager.attemptCookieSync(testMPID, true);

                expect(cookieSyncManager.performCookieSync).toHaveBeenCalledWith(
                    'https://ib.adnxs.com/cookie_sync?adv=abc123',
                    '50',
                    testMPID,
                    {},
                );
            });

            it('should handle multiple pixel configurations with mixed Trade Desk and non-Trade Desk', () => {
                const tradeDeskPixelSettings: IPixelConfiguration = {
                    ...pixelSettings,
                    moduleId: PARTNER_MODULE_IDS.TradeDesk,
                    pixelUrl: 'https://insight.adsrvr.org/track/up?adv=ttd123',
                    redirectUrl: '',
                };

                const appNexusPixelSettings: IPixelConfiguration = {
                    ...pixelSettings,
                    moduleId: PARTNER_MODULE_IDS.AppNexus,
                    pixelUrl: 'https://ib.adnxs.com/cookie_sync?adv=anx123',
                    redirectUrl: '',
                };

                const mockMPInstance = ({
                    _Store: {
                        webviewBridgeEnabled: false,
                        pixelConfigurations: [tradeDeskPixelSettings, appNexusPixelSettings],
                    },
                    _CookieConsentManager: { getNoFunctional: jest.fn().mockReturnValue(false) },
                    _Persistence: {
                        getPersistence: () => ({testMPID: {
                            csd: {}
                        }}),
                    },
                    _Consent: {
                        isEnabledForUserConsent: jest.fn().mockReturnValue(true),
                    },
                    Identity: {
                        getCurrentUser: jest.fn().mockReturnValue({
                            getMPID: () => testMPID,
                        }),
                    },
                } as unknown) as IMParticleWebSDKInstance;

                const cookieSyncManager = new CookieSyncManager(mockMPInstance);
                cookieSyncManager.performCookieSync = jest.fn();

                cookieSyncManager.attemptCookieSync(testMPID, true);

                expect(cookieSyncManager.performCookieSync).toHaveBeenCalledTimes(2);
                
                // Check Trade Desk call (with domain)
                expect(cookieSyncManager.performCookieSync).toHaveBeenCalledWith(
                    'https://insight.adsrvr.org/track/up?adv=ttd123&domain=example.com',
                    '103',
                    testMPID,
                    {},
                );

                // Check AppNexus call (without domain)
                expect(cookieSyncManager.performCookieSync).toHaveBeenCalledWith(
                    'https://ib.adnxs.com/cookie_sync?adv=anx123',
                    '50',
                    testMPID,
                    {},
                );
            });

            it('should handle domain parameter with hyphens and subdomains', () => {
                // Mock a hostname with hyphens and subdomains
                delete (window as any).location;
                (window as any).location = { ...originalLocation, hostname: 'sub-domain.example.com' };

                const tradeDeskPixelSettings: IPixelConfiguration = {
                    ...pixelSettings,
                    moduleId: PARTNER_MODULE_IDS.TradeDesk,
                    pixelUrl: 'https://insight.adsrvr.org/track/up',
                    redirectUrl: '',
                };

                const mockMPInstance = ({
                    _Store: {
                        webviewBridgeEnabled: false,
                        pixelConfigurations: [tradeDeskPixelSettings],
                    },
                    _CookieConsentManager: { getNoFunctional: jest.fn().mockReturnValue(false) },
                    _Persistence: {
                        getPersistence: () => ({testMPID: {
                            csd: {}
                        }}),
                    },
                    _Consent: {
                        isEnabledForUserConsent: jest.fn().mockReturnValue(true),
                    },
                    Identity: {
                        getCurrentUser: jest.fn().mockReturnValue({
                            getMPID: () => testMPID,
                        }),
                    },
                } as unknown) as IMParticleWebSDKInstance;

                const cookieSyncManager = new CookieSyncManager(mockMPInstance);
                cookieSyncManager.performCookieSync = jest.fn();

                cookieSyncManager.attemptCookieSync(testMPID, true);

                expect(cookieSyncManager.performCookieSync).toHaveBeenCalledWith(
                    'https://insight.adsrvr.org/track/up?domain=sub-domain.example.com',
                    '103',
                    testMPID,
                    {},
                );
            });
        });

        describe('Google Marketing Platform (DoubleclickDFP) base64 MPID', () => {
            it('should add a web-safe base64-encoded MPID parameter for DoubleclickDFP (module ID 41) when enableHmTag is enabled', () => {
                const gmpPixelSettings: IPixelConfiguration = {
                    ...pixelSettings,
                    moduleId: PARTNER_MODULE_IDS.DoubleclickDFP, // 41
                    settings: { enableHmTag: 'True' },
                    pixelUrl: 'https://cm.g.doubleclick.net/pixel?google_nid=abc123',
                    redirectUrl: '',
                };

                const mockMPInstance = ({
                    _Store: {
                        webviewBridgeEnabled: false,
                        pixelConfigurations: [gmpPixelSettings],
                    },
                    _CookieConsentManager: { getNoFunctional: jest.fn().mockReturnValue(false) },
                    _Persistence: {
                        getPersistence: () => ({testMPID: {
                            csd: {}
                        }}),
                    },
                    _Consent: {
                        isEnabledForUserConsent: jest.fn().mockReturnValue(true),
                    },
                    Identity: {
                        getCurrentUser: jest.fn().mockReturnValue({
                            getMPID: () => testMPID,
                        }),
                    },
                } as unknown) as IMParticleWebSDKInstance;

                const cookieSyncManager = new CookieSyncManager(mockMPInstance);
                cookieSyncManager.performCookieSync = jest.fn();

                cookieSyncManager.attemptCookieSync(testMPID, true);

                expect(cookieSyncManager.performCookieSync).toHaveBeenCalledWith(
                    // btoa('testMPID') is 'dGVzdE1QSUQ=' — google_hm must be the
                    // web-safe, unpadded form per Google's cookie matching spec
                    'https://cm.g.doubleclick.net/pixel?google_nid=abc123&google_hm=dGVzdE1QSUQ',
                    '41',
                    testMPID,
                    {},
                );
            });

            it('should not add base64 MPID parameter for non-DoubleclickDFP partners even when enableHmTag is enabled', () => {
                const appNexusPixelSettings: IPixelConfiguration = {
                    ...pixelSettings,
                    moduleId: PARTNER_MODULE_IDS.AppNexus, // 50
                    settings: { enableHmTag: 'True' },
                    pixelUrl: 'https://ib.adnxs.com/cookie_sync?adv=abc123',
                    redirectUrl: '',
                };

                const mockMPInstance = ({
                    _Store: {
                        webviewBridgeEnabled: false,
                        pixelConfigurations: [appNexusPixelSettings],
                    },
                    _CookieConsentManager: { getNoFunctional: jest.fn().mockReturnValue(false) },
                    _Persistence: {
                        getPersistence: () => ({testMPID: {
                            csd: {}
                        }}),
                    },
                    _Consent: {
                        isEnabledForUserConsent: jest.fn().mockReturnValue(true),
                    },
                    Identity: {
                        getCurrentUser: jest.fn().mockReturnValue({
                            getMPID: () => testMPID,
                        }),
                    },
                } as unknown) as IMParticleWebSDKInstance;

                const cookieSyncManager = new CookieSyncManager(mockMPInstance);
                cookieSyncManager.performCookieSync = jest.fn();

                cookieSyncManager.attemptCookieSync(testMPID, true);

                expect(cookieSyncManager.performCookieSync).toHaveBeenCalledWith(
                    'https://ib.adnxs.com/cookie_sync?adv=abc123',
                    '50',
                    testMPID,
                    {},
                );
            });

            it.each([
                [
                    'is absent',
                    {},
                    'https://cm.g.doubleclick.net/pixel?google_nid=abc123',
                ],
                [
                    "is 'False'",
                    { enableHmTag: 'False' },
                    'https://cm.g.doubleclick.net/pixel?google_nid=abc123',
                ],
                [
                    "is 'True' (server contract)",
                    { enableHmTag: 'True' },
                    'https://cm.g.doubleclick.net/pixel?google_nid=abc123&google_hm=dGVzdE1QSUQ',
                ],
                [
                    "is 'true' (case-insensitive)",
                    { enableHmTag: 'true' },
                    'https://cm.g.doubleclick.net/pixel?google_nid=abc123&google_hm=dGVzdE1QSUQ',
                ],
            ] as Array<[string, Record<string, string>, string]>)(
                'should gate google_hm on the enableHmTag setting when it %s',
                (_description, settings, expectedUrl) => {
                    const gmpPixelSettings: IPixelConfiguration = {
                        ...pixelSettings,
                        moduleId: PARTNER_MODULE_IDS.DoubleclickDFP, // 41
                        settings,
                        pixelUrl: 'https://cm.g.doubleclick.net/pixel?google_nid=abc123',
                        redirectUrl: '',
                    };

                    const mockMPInstance = ({
                        _Store: {
                            webviewBridgeEnabled: false,
                            pixelConfigurations: [gmpPixelSettings],
                        },
                        _CookieConsentManager: { getNoFunctional: jest.fn().mockReturnValue(false) },
                        _Persistence: {
                            getPersistence: () => ({testMPID: {
                                csd: {}
                            }}),
                        },
                        _Consent: {
                            isEnabledForUserConsent: jest.fn().mockReturnValue(true),
                        },
                        Identity: {
                            getCurrentUser: jest.fn().mockReturnValue({
                                getMPID: () => testMPID,
                            }),
                        },
                    } as unknown) as IMParticleWebSDKInstance;

                    const cookieSyncManager = new CookieSyncManager(mockMPInstance);
                    cookieSyncManager.performCookieSync = jest.fn();

                    cookieSyncManager.attemptCookieSync(testMPID, true);

                    expect(cookieSyncManager.performCookieSync).toHaveBeenCalledWith(
                        expectedUrl,
                        '41',
                        testMPID,
                        {},
                    );
                }
            );

            it('should strip base64 padding from the google_hm value', () => {
                // Realistic MPIDs are signed 64-bit integers whose base64 form
                // always carries `=` padding, which Google rejects
                const paddedMpid = '-1234567890123456789';

                const gmpPixelSettings: IPixelConfiguration = {
                    ...pixelSettings,
                    moduleId: PARTNER_MODULE_IDS.DoubleclickDFP, // 41
                    settings: { enableHmTag: 'True' },
                    pixelUrl: 'https://cm.g.doubleclick.net/pixel?google_nid=abc123',
                    redirectUrl: '',
                };

                const mockMPInstance = ({
                    _Store: {
                        webviewBridgeEnabled: false,
                        pixelConfigurations: [gmpPixelSettings],
                    },
                    _CookieConsentManager: { getNoFunctional: jest.fn().mockReturnValue(false) },
                    _Persistence: {
                        getPersistence: () => ({testMPID: {
                            csd: {}
                        }}),
                    },
                    _Consent: {
                        isEnabledForUserConsent: jest.fn().mockReturnValue(true),
                    },
                    Identity: {
                        getCurrentUser: jest.fn().mockReturnValue({
                            getMPID: () => paddedMpid,
                        }),
                    },
                } as unknown) as IMParticleWebSDKInstance;

                const cookieSyncManager = new CookieSyncManager(mockMPInstance);
                cookieSyncManager.performCookieSync = jest.fn();

                cookieSyncManager.attemptCookieSync(paddedMpid, true);

                expect(cookieSyncManager.performCookieSync).toHaveBeenCalledWith(
                    // btoa(paddedMpid) is 'LTEyMzQ1Njc4OTAxMjM0NTY3ODk=' — the
                    // trailing padding must be stripped
                    'https://cm.g.doubleclick.net/pixel?google_nid=abc123&google_hm=LTEyMzQ1Njc4OTAxMjM0NTY3ODk',
                    '41',
                    paddedMpid,
                    {},
                );
            });

            it('should omit google_hm and still sync the pixel when the MPID is above the Latin-1 range btoa accepts', () => {
                const aboveLatin1Mpid = String.fromCharCode(0x20ac);

                const gmpPixelSettings: IPixelConfiguration = {
                    ...pixelSettings,
                    moduleId: PARTNER_MODULE_IDS.DoubleclickDFP, // 41
                    settings: { enableHmTag: 'True' },
                    pixelUrl: 'https://cm.g.doubleclick.net/pixel?google_nid=abc123',
                    redirectUrl: '',
                };

                const warning = jest.fn();

                const mockMPInstance = ({
                    _Store: {
                        webviewBridgeEnabled: false,
                        pixelConfigurations: [gmpPixelSettings],
                    },
                    _CookieConsentManager: { getNoFunctional: jest.fn().mockReturnValue(false) },
                    _Persistence: {
                        getPersistence: () => ({[aboveLatin1Mpid]: {
                            csd: {}
                        }}),
                    },
                    _Consent: {
                        isEnabledForUserConsent: jest.fn().mockReturnValue(true),
                    },
                    Identity: {
                        getCurrentUser: jest.fn().mockReturnValue({
                            getMPID: () => aboveLatin1Mpid,
                        }),
                    },
                    Logger: { warning, error: jest.fn() },
                } as unknown) as IMParticleWebSDKInstance;

                const cookieSyncManager = new CookieSyncManager(mockMPInstance);
                cookieSyncManager.performCookieSync = jest.fn();

                expect(() =>
                    cookieSyncManager.attemptCookieSync(aboveLatin1Mpid, true)
                ).not.toThrow();

                expect(cookieSyncManager.performCookieSync).toHaveBeenCalledWith(
                    'https://cm.g.doubleclick.net/pixel?google_nid=abc123',
                    '41',
                    aboveLatin1Mpid,
                    {},
                );
                expect(warning).toHaveBeenCalled();
            });
        });

        it('should keep syncing the remaining pixel configurations when one of them cannot be built', () => {
            // The server delivers `settings` values as strings; a boolean has no toLowerCase
            const pixelSettingsWithNonStringHmTag = ({
                ...pixelSettings,
                moduleId: PARTNER_MODULE_IDS.DoubleclickDFP, // 41
                settings: { enableHmTag: true },
                pixelUrl: 'https://cm.g.doubleclick.net/pixel?google_nid=abc123',
                redirectUrl: '',
            } as unknown) as IPixelConfiguration;

            const appNexusPixelSettings: IPixelConfiguration = {
                ...pixelSettings,
                moduleId: PARTNER_MODULE_IDS.AppNexus, // 50
                settings: {},
                pixelUrl: 'https://ib.adnxs.com/cookie_sync?adv=abc123',
                redirectUrl: '',
            };

            const error = jest.fn();

            const mockMPInstance = ({
                _Store: {
                    webviewBridgeEnabled: false,
                    pixelConfigurations: [
                        pixelSettingsWithNonStringHmTag,
                        appNexusPixelSettings,
                    ],
                },
                _CookieConsentManager: { getNoFunctional: jest.fn().mockReturnValue(false) },
                _Persistence: {
                    getPersistence: () => ({testMPID: {
                        csd: {}
                    }}),
                },
                _Consent: {
                    isEnabledForUserConsent: jest.fn().mockReturnValue(true),
                },
                Identity: {
                    getCurrentUser: jest.fn().mockReturnValue({
                        getMPID: () => testMPID,
                    }),
                },
                Logger: { warning: jest.fn(), error },
            } as unknown) as IMParticleWebSDKInstance;

            const cookieSyncManager = new CookieSyncManager(mockMPInstance);
            cookieSyncManager.performCookieSync = jest.fn();

            expect(() =>
                cookieSyncManager.attemptCookieSync(testMPID, true)
            ).not.toThrow();

            expect(cookieSyncManager.performCookieSync).toHaveBeenCalledTimes(1);
            expect(cookieSyncManager.performCookieSync).toHaveBeenCalledWith(
                'https://ib.adnxs.com/cookie_sync?adv=abc123',
                '50',
                testMPID,
                {},
            );
            expect(error).toHaveBeenCalled();
        });
    });

    describe('PARTNER_MODULE_IDS', () => {
        it('should contain all expected partner module IDs', () => {
            expect(PARTNER_MODULE_IDS.AdobeEventForwarder).toBe(11);
            expect(PARTNER_MODULE_IDS.DoubleclickDFP).toBe(41);
            expect(PARTNER_MODULE_IDS.AppNexus).toBe(50);
            expect(PARTNER_MODULE_IDS.Lotame).toBe(58);
            expect(PARTNER_MODULE_IDS.TradeDesk).toBe(103);
            expect(PARTNER_MODULE_IDS.VerizonMedia).toBe(155);
        });
    });

    describe('#performCookieSync', () => {
        it('should add cookie sync data to a tracking pixel', () => {
            const mockImage = {
                onload: jest.fn(),
                src: '',
            };
            jest.spyOn(document, 'createElement').mockReturnValue(
                (mockImage as unknown) as HTMLImageElement
            );

            const mockMPInstance = ({
                _Store: {
                    webviewBridgeEnabled: false,
                    pixelConfigurations: [pixelSettings],
                },
                _Persistence: {
                    getPersistence: jest.fn(),
                    saveUserCookieSyncDatesToPersistence: jest.fn(),
                },
                _Consent: {
                    isEnabledForUserConsent: jest.fn().mockReturnValue(true),
                },
                Identity: {
                    getCurrentUser: jest.fn().mockReturnValue({
                        getMPID: () => '123',
                    }),
                },
                Logger: {
                    verbose: jest.fn(),
                },
            } as unknown) as IMParticleWebSDKInstance;

            const cookieSyncManager = new CookieSyncManager(mockMPInstance);

            jest.useFakeTimers();

            // Mock the Date constructor
            const OriginalDate = global.Date;
            class MockDate extends OriginalDate {
                constructor() {
                    super(100); // Always return 100 as the date
                }
            }

            // Override global Date
            global.Date = MockDate as unknown as DateConstructor;

            let cookieSyncDates: CookieSyncDates  = {};
            cookieSyncManager.performCookieSync(
                'https://test.com',
                42,
                '1234',
                cookieSyncDates,
            );

            // Simulate image load
            mockImage.onload();

            expect(mockImage.src).toBe('https://test.com');
            expect(cookieSyncDates[42]).toBeDefined();
            expect(cookieSyncDates[42]).toBe(100)

            expect(mockMPInstance._Persistence.saveUserCookieSyncDatesToPersistence).toBeCalledWith(
                '1234', {42: 100}
            );

            global.Date = OriginalDate;
            jest.useRealTimers();
        });

        it('should log a verbose message when a cookie sync is performed', () => {
            const loggerSpy = jest.fn();

            const mockMPInstance = ({
                _Store: {
                    webviewBridgeEnabled: false,
                    pixelConfigurations: [pixelSettings],
                },
                _Persistence: {
                    getPersistence: () => ({testMPID: {
                        csd: {}
                    }}),
                },
                _Consent: {
                    isEnabledForUserConsent: jest.fn().mockReturnValue(true),
                },
                Identity: {
                    getCurrentUser: jest.fn().mockReturnValue({
                        getMPID: () => '123',
                    }),
                },
                Logger: {
                    verbose: loggerSpy,
                },
            } as unknown) as IMParticleWebSDKInstance;

            const cookieSyncManager = new CookieSyncManager(mockMPInstance);

            let cookieSyncDates = {};
            cookieSyncManager.performCookieSync(
                'https://test.com',
                42,
                '1234',
                cookieSyncDates,
            );

            expect(loggerSpy).toHaveBeenCalledWith('Performing cookie sync');
        });
    });

    describe('#isLastSyncDateExpired', () => {
        const frequencyCap = 14; // days
        it('should return true if there is no last sync date', () => {
            expect(isLastSyncDateExpired(frequencyCap, null)).toBe(true);
        });

        it('should return true if lastSyncDate is beyond the frequencyCap', () => {
            const lastSyncDate = 0;  // beginning of time
            expect(isLastSyncDateExpired(frequencyCap, lastSyncDate)).toBe(true);
        });

        it('should return false if lastSyncDate is beyond the frequencyCap', () => {
            const lastSyncDate = new Date().getTime();  // now
            expect(isLastSyncDateExpired(frequencyCap, lastSyncDate)).toBe(false);
        });
    });
});
