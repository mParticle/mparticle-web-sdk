import Forwarders, {
    applyForwarderOptOut,
    bindManagedRuntime,
    consumeManagedRuntime,
    invalidateManagedRuntime,
    isForwarderEnabled,
    recordManagedForwarder,
    resetManagedRuntimeForTests,
} from '../../src/forwarders';
import Identity from '../../src/identity';
import Constants from '../../src/constants';
import Helpers from '../../src/helpers';
import KitBlocker from '../../src/kitBlocking';
import KitFilterHelper from '../../src/kitFilterHelper';
import { IMParticleUser } from '../../src/identity-user-interfaces';
import { IdentityType, MessageType } from '../../src/types';
import mParticleInstance, {
    IMParticleWebSDKInstance,
} from '../../src/mp-instance';
import { ConfiguredKit, IForwarders } from '../../src/forwarders.interfaces';
import { KitBlockerDataPlan } from '../../src/sdkRuntimeModels';
import { Dictionary } from '../../src/utils';

const testMPID = 'test-mpid';

const restrictiveDataPlan = ({
    document: {
        dtpn: {
            blok: { ev: false, ea: false, ua: true, id: true },
            vers: {
                version_document: {
                    data_points: [
                        {
                            match: { type: 'user_attributes' },
                            validator: {
                                type: 'json_schema',
                                definition: {
                                    additionalProperties: false,
                                    properties: { planned_attr: {} },
                                },
                            },
                        },
                        {
                            match: { type: 'user_identities' },
                            validator: {
                                type: 'json_schema',
                                definition: {
                                    additionalProperties: false,
                                    properties: {
                                        customerid: {},
                                        email: {},
                                    },
                                },
                            },
                        },
                    ],
                },
            },
        },
    },
} as unknown) as KitBlockerDataPlan;

const userIdentitiesByName = {
    customerid: 'cust-1',
    email: 'user@example.com',
    google: 'google-id',
    yahoo: 'yahoo-id',
};

const userAttributes: Dictionary = {
    planned_attr: 'planned value',
    unplanned_attr: 'unplanned value',
};

interface IRecordingKit extends ConfiguredKit {
    initUserAttributes: Dictionary | null;
    initUserIdentities: { Identity: string; Type: number }[] | null;
    setUserIdentityCalls: { Identity: string; Type: number }[];
}

function createRecordingKit(): IRecordingKit {
    const kit = {
        name: 'RecordingKit',
        id: 1,
        settings: { PriorityValue: 1 },
        initialized: false,
        userAttributeFilters: [],
        userIdentityFilters: [],
        filteringConsentRuleValues: {},
        filteringUserAttributeValue: {},
        excludeAnonymousUser: false,
        initUserAttributes: null,
        initUserIdentities: null,
        setUserIdentityCalls: [],
        init(
            settings,
            forwardingStatsCallback,
            testMode,
            trackerId,
            initUserAttributes,
            initUserIdentities
        ) {
            kit.initUserAttributes = { ...initUserAttributes };
            kit.initUserIdentities = (initUserIdentities || []).slice();
        },
        setUserIdentity(identity: string, type: number) {
            kit.setUserIdentityCalls.push({ Identity: identity, Type: type });
        },
    };

    return (kit as unknown) as IRecordingKit;
}

function createMpInstance(kit: IRecordingKit): IMParticleWebSDKInstance {
    const user = {
        getMPID: () => testMPID,
        isLoggedIn: () => true,
        getAllUserAttributes: () => ({ ...userAttributes }),
    };

    const mpInstance = ({
        _Store: {
            webviewBridgeEnabled: false,
            configuredForwarders: [kit],
            activeForwarders: [kit],
            clientId: 'client-id',
            devToken: 'test-token',
            SDKConfig: {
                appVersion: '1.0.0',
                appName: 'test-app',
                customFlags: {},
                v1SecureServiceUrl: 'jssdks.mparticle.com/v1/JS/',
            },
            getUserAttributes: () => ({ ...userAttributes }),
            getUserIdentities: () => ({
                [IdentityType.CustomerId]: 'cust-1',
                [IdentityType.Email]: 'user@example.com',
                [IdentityType.Google]: 'google-id',
                [IdentityType.Yahoo]: 'yahoo-id',
            }),
        },
        _Consent: {
            isEnabledForUserConsent: () => true,
        },
        Identity: {
            getCurrentUser: () => user,
        },
        Logger: {
            verbose: jest.fn(),
            warning: jest.fn(),
            error: jest.fn(),
        },
    } as unknown) as IMParticleWebSDKInstance;

    // Stubbing filterUserIdentities here would make these assertions vacuous.
    mpInstance._Helpers = new Helpers(mpInstance);

    return mpInstance;
}

function createForwarders(
    mpInstance: IMParticleWebSDKInstance,
    kitBlocker?: KitBlocker
): IForwarders {
    return new (Forwarders as any)(mpInstance, kitBlocker) as IForwarders;
}

function typesOf(calls: { Type: number }[]): number[] {
    return calls.map(call => call.Type);
}

describe('Forwarders kit blocking', () => {
    describe('initForwarders', () => {
        it('should pass user attributes and identities to a kit when there is no kit blocker', () => {
            const kit = createRecordingKit();
            const mpInstance = createMpInstance(kit);

            createForwarders(mpInstance).initForwarders(
                userIdentitiesByName,
                jest.fn()
            );

            expect(kit.initUserAttributes).toEqual(userAttributes);
            expect(typesOf(kit.initUserIdentities)).toEqual(
                expect.arrayContaining([
                    IdentityType.CustomerId,
                    IdentityType.Email,
                    IdentityType.Google,
                    IdentityType.Yahoo,
                ])
            );
        });

        it('should not pass blocked user attributes or identities to a kit', () => {
            const kit = createRecordingKit();
            const mpInstance = createMpInstance(kit);
            const kitBlocker = new KitBlocker(restrictiveDataPlan, mpInstance);

            createForwarders(mpInstance, kitBlocker).initForwarders(
                userIdentitiesByName,
                jest.fn()
            );

            expect(kit.initUserAttributes).toHaveProperty(
                'planned_attr',
                'planned value'
            );
            expect(kit.initUserAttributes).not.toHaveProperty(
                'unplanned_attr'
            );

            const initIdentityTypes = typesOf(kit.initUserIdentities);
            expect(initIdentityTypes).toContain(IdentityType.CustomerId);
            expect(initIdentityTypes).toContain(IdentityType.Email);
            expect(initIdentityTypes).not.toContain(IdentityType.Google);
            expect(initIdentityTypes).not.toContain(IdentityType.Yahoo);
        });

        it('does not supply the current-user view to kits that do not request it', () => {
            const kit = createRecordingKit();
            const mpInstance = createMpInstance(kit);
            const init = jest.spyOn(kit, 'init').mockImplementation(() => {
                expect(kit).not.toHaveProperty('_initFilteredUser');
                return '';
            });

            createForwarders(mpInstance).initForwarders({}, jest.fn());

            expect(init).toHaveBeenCalledTimes(1);
        });

        it.each([{}, { customerid: 'pending-user' }])(
            'passes an opted-in kit the filtered current user during init with request %j',
            startupIdentities => {
                const kit = Object.assign(createRecordingKit(), {
                    _usesFilteredInitUser: true,
                });
                kit.userIdentityFilters = [IdentityType.Email];
                const mpInstance = createMpInstance(kit);
                const kitBlocker = new KitBlocker(
                    restrictiveDataPlan,
                    mpInstance
                );
                const init = jest.spyOn(kit, 'init').mockImplementation(() => {
                    const user = Reflect.get(kit, '_initFilteredUser');
                    expect(user.getMPID()).toBe(testMPID);
                    expect(user.getUserIdentities()).toEqual({
                        userIdentities: { customerid: 'cust-1' },
                    });
                    return '';
                });

                createForwarders(mpInstance, kitBlocker).initForwarders(
                    startupIdentities,
                    jest.fn()
                );

                expect(init).toHaveBeenCalledTimes(1);
                expect(kit).not.toHaveProperty('_initFilteredUser');
            }
        );

        it('isolates the init view by kit without changing legacy init arguments', () => {
            const customerKit = Object.assign(createRecordingKit(), {
                _usesFilteredInitUser: true,
                userIdentityFilters: [IdentityType.Email],
            });
            const emailKit = Object.assign(createRecordingKit(), {
                id: 2,
                _usesFilteredInitUser: true,
                userIdentityFilters: [IdentityType.CustomerId],
            });
            const legacyKit = Object.assign(createRecordingKit(), { id: 3 });
            const mpInstance = createMpInstance(customerKit);
            mpInstance._Store.configuredForwarders = [
                customerKit,
                emailKit,
                legacyKit,
            ];
            const kitBlocker = new KitBlocker(restrictiveDataPlan, mpInstance);
            const customerInit = jest
                .spyOn(customerKit, 'init')
                .mockImplementation(() => {
                    const user = Reflect.get(customerKit, '_initFilteredUser');
                    expect(user.getUserIdentities().userIdentities).toEqual({
                        customerid: userIdentitiesByName.customerid,
                    });
                    expect(emailKit).not.toHaveProperty('_initFilteredUser');
                    return '';
                });
            const emailInit = jest
                .spyOn(emailKit, 'init')
                .mockImplementation(() => {
                    const user = Reflect.get(emailKit, '_initFilteredUser');
                    expect(user.getUserIdentities().userIdentities).toEqual({
                        email: userIdentitiesByName.email,
                    });
                    expect(customerKit).not.toHaveProperty('_initFilteredUser');
                    return '';
                });
            const recordLegacyInit = legacyKit.init;
            const legacyInit = jest
                .spyOn(legacyKit, 'init')
                .mockImplementation((...args) => {
                    expect(legacyKit).not.toHaveProperty('_initFilteredUser');
                    return recordLegacyInit.apply(legacyKit, args);
                });

            createForwarders(mpInstance, kitBlocker).initForwarders(
                userIdentitiesByName,
                jest.fn()
            );

            expect(customerInit).toHaveBeenCalledTimes(1);
            expect(emailInit).toHaveBeenCalledTimes(1);
            expect(legacyInit).toHaveBeenCalledTimes(1);
            expect(legacyKit.initUserAttributes).toEqual({
                planned_attr: userAttributes.planned_attr,
            });
            expect(legacyKit.initUserIdentities).toEqual([
                {
                    Identity: userIdentitiesByName.customerid,
                    Type: IdentityType.CustomerId,
                },
                {
                    Identity: userIdentitiesByName.email,
                    Type: IdentityType.Email,
                },
            ]);
            [customerKit, emailKit, legacyKit].forEach(kit => {
                expect(kit).not.toHaveProperty('_initFilteredUser');
            });
        });

        it('does not replace an empty filtered view with a startup identity', () => {
            const kit = Object.assign(createRecordingKit(), {
                _usesFilteredInitUser: true,
                userIdentityFilters: [IdentityType.Email],
            });
            const mpInstance = createMpInstance(kit);
            jest.spyOn(mpInstance._Store, 'getUserIdentities').mockReturnValue({
                [IdentityType.Email]: userIdentitiesByName.email,
                [IdentityType.Google]: userIdentitiesByName.google,
            });
            const kitBlocker = new KitBlocker(restrictiveDataPlan, mpInstance);
            const init = jest.spyOn(kit, 'init').mockImplementation(() => {
                const user = Reflect.get(kit, '_initFilteredUser');
                expect(user.getUserIdentities()).toEqual({ userIdentities: {} });
                return '';
            });

            createForwarders(mpInstance, kitBlocker).initForwarders(
                { customerid: 'pending-user' },
                jest.fn()
            );

            expect(init).toHaveBeenCalledTimes(1);
            expect(init.mock.calls[0][5]).toEqual([
                { Identity: 'pending-user', Type: IdentityType.CustomerId },
            ]);
            expect(kit).not.toHaveProperty('_initFilteredUser');
        });

        it('withholds the opt-in init view when the SDK is disabled', () => {
            const kit = Object.assign(createRecordingKit(), {
                _usesFilteredInitUser: true,
            });
            const mpInstance = createMpInstance(kit);
            mpInstance._Store.isEnabled = false;
            const init = jest.spyOn(kit, 'init').mockImplementation(() => {
                expect(kit).toHaveProperty('_initFilteredUser', null);
                return '';
            });

            createForwarders(mpInstance).initForwarders({}, jest.fn());

            expect(init).toHaveBeenCalledTimes(1);
            expect(kit).not.toHaveProperty('_initFilteredUser');
        });

        it('expires the view even if a kit retains it', () => {
            const kit = Object.assign(createRecordingKit(), {
                _usesFilteredInitUser: true,
            });
            const mpInstance = createMpInstance(kit);
            const getStoredIdentities = jest.spyOn(
                mpInstance._Store,
                'getUserIdentities'
            );
            let view: { getMPID(): unknown; getUserIdentities(): unknown };
            const init = jest.spyOn(kit, 'init').mockImplementation(() => {
                view = Reflect.get(kit, '_initFilteredUser');
                expect(view.getMPID()).toBe(testMPID);
                return '';
            });

            createForwarders(mpInstance).initForwarders({}, jest.fn());

            expect(init).toHaveBeenCalledTimes(1);
            getStoredIdentities.mockClear();
            expect(view.getMPID()).toBeNull();
            expect(view.getUserIdentities()).toEqual({ userIdentities: {} });
            expect(getStoredIdentities).not.toHaveBeenCalled();
        });

        it('does not use a pending request as the init user', () => {
            const kit = Object.assign(createRecordingKit(), {
                _usesFilteredInitUser: true,
            });
            const mpInstance = createMpInstance(kit);
            jest.spyOn(mpInstance.Identity, 'getCurrentUser')
                .mockReturnValue(null);
            const init = jest.spyOn(kit, 'init').mockImplementation(() => {
                expect(kit).toHaveProperty('_initFilteredUser', null);
                expect(kit).toHaveProperty('_initConsentUser', null);
                return '';
            });

            createForwarders(mpInstance).initForwarders(
                { customerid: 'pending-user' },
                jest.fn()
            );

            expect(init).toHaveBeenCalledTimes(1);
            expect(kit).not.toHaveProperty('_initFilteredUser');
        });

        it('retries a failed init with the new confirmed profile', () => {
            const kit = Object.assign(createRecordingKit(), {
                _usesFilteredInitUser: true,
            });
            const mpInstance = createMpInstance(kit);
            const consent = new mParticleInstance('init-test').Consent;
            const firstConsent = consent.createConsentState().addGDPRConsentState(
                'marketing',
                consent.createGDPRConsent(true, 1)
            );
            const secondConsent = consent.createConsentState().addGDPRConsentState(
                'marketing',
                consent.createGDPRConsent(false, 1)
            );
            const first = {
                ...mpInstance.Identity.getCurrentUser(),
                getConsentState: () => firstConsent,
            };
            const second = {
                ...first,
                getMPID: () => 'second-mpid',
                getConsentState: () => secondConsent,
            };
            jest.spyOn(mpInstance.Identity, 'getCurrentUser')
                .mockReturnValueOnce(first)
                .mockReturnValue(second);
            jest.spyOn(mpInstance._Store, 'getUserIdentities')
                .mockImplementation(mpid => ({
                    [IdentityType.CustomerId]: `customer-${mpid}`,
                }));
            const init = jest.spyOn(kit, 'init')
                .mockImplementationOnce(() => {
                    const user = Reflect.get(kit, '_initFilteredUser');
                    const consentUser = Reflect.get(kit, '_initConsentUser');
                    expect(user.getMPID()).toBe(testMPID);
                    expect(consentUser.getConsentState().getGDPRConsentState())
                        .toMatchObject({ marketing: { Consented: true } });
                    throw new Error('synthetic initialization failure');
                })
                .mockImplementationOnce(() => {
                    const user = Reflect.get(kit, '_initFilteredUser');
                    const consentUser = Reflect.get(kit, '_initConsentUser');
                    expect(user.getMPID()).toBe('second-mpid');
                    expect(user.getUserIdentities()).toEqual({
                        userIdentities: { customerid: 'customer-second-mpid' },
                    });
                    expect(consentUser.getConsentState().getGDPRConsentState())
                        .toMatchObject({ marketing: { Consented: false } });
                    return '';
                });
            const forwarders = createForwarders(mpInstance);

            expect(() => forwarders.initForwarders({}, jest.fn())).toThrow(
                'synthetic initialization failure'
            );
            expect(kit).not.toHaveProperty('_initFilteredUser');
            expect(kit).not.toHaveProperty('_initConsentUser');
            expect(kit.initialized).toBe(false);

            forwarders.initForwarders({}, jest.fn());

            expect(init).toHaveBeenCalledTimes(2);
            expect(kit.initialized).toBe(true);
            expect(kit).not.toHaveProperty('_initFilteredUser');
            expect(kit).not.toHaveProperty('_initConsentUser');
        });

        describe('Managed V3 runtime contract', () => {
            afterEach(() => {
                resetManagedRuntimeForTests();
            });

            function createValidEnvelope(overrides = {}) {
                return Object.freeze({
                    schemaVersion: 1,
                    runtimeClass: 'managed-v3',
                    installationId: 'synthetic-install-001',
                    coreVersion: null,
                    coreSourceSha: null,
                    kitDigests: Object.freeze({
                        '28-v6': 'a'.repeat(64),
                    }),
                    ...overrides,
                });
            }

            it('binds managed bundle kits via _onManagedRuntime, isolates sideloaded kits, and is first-caller-wins', () => {
                let boundEnv: any = null;
                let isCurrentFn: (() => boolean) | null = null;
                let initUserArg: any = null;
                let initEnabledArg: boolean | null = null;
                const managedInit = jest.fn(
                    () => 'Successfully initialized: Appboy'
                );
                function ManagedBrazeConstructor(this: any) {
                    this.init = managedInit;
                    this._onManagedRuntime = (
                        type: string,
                        a1: any,
                        a2: any,
                        a3: any
                    ) => {
                        if (type === 'b') {
                            boundEnv = a1;
                            isCurrentFn = a2;
                        } else if (type === 'i') {
                            initUserArg = a1;
                            initEnabledArg = a3;
                        }
                    };
                }

                const envelope = createValidEnvelope();
                expect(bindManagedRuntime(envelope)).toBe(true);
                expect(
                    bindManagedRuntime(
                        createValidEnvelope({ installationId: 'second-caller' })
                    )
                ).toBe(false);
                recordManagedForwarder({
                    constructor: ManagedBrazeConstructor,
                });
                consumeManagedRuntime('default_instance');

                const mpInstance = createMpInstance(createRecordingKit());
                mpInstance._instanceName = 'default_instance';
                const forwarders = createForwarders(mpInstance);

                let sideloadedBoundCount = 0;
                const managedKit = forwarders.returnConfiguredKit(
                    { constructor: ManagedBrazeConstructor as any },
                    {
                        moduleId: 28,
                        settings: {
                            userIdentificationType: 'CustomerId',
                        },
                        userIdentityFilters: [IdentityType.Email],
                    }
                );
                const prevBoundEnv = boundEnv;
                boundEnv = null;
                forwarders.configureSideloadedKit({
                    constructor: ManagedBrazeConstructor as any,
                    filters: {
                        moduleId: 28,
                        settings: { userIdentificationType: 'CustomerId' },
                    },
                } as any);
                if (boundEnv !== null) {
                    sideloadedBoundCount++;
                }
                boundEnv = prevBoundEnv;
                const sideloadedKit =
                    mpInstance._Store.configuredForwarders[
                        mpInstance._Store.configuredForwarders.length - 1
                    ];
                mpInstance._Store.configuredForwarders = [
                    managedKit,
                    sideloadedKit,
                ];

                forwarders.initForwarders({}, jest.fn());

                expect(boundEnv).toBe(envelope);
                expect(isCurrentFn && isCurrentFn()).toBe(true);
                expect(sideloadedBoundCount).toBe(0);
                expect(initEnabledArg).toBe(true);
                expect(initUserArg.getMPID()).toBe(testMPID);
                expect(
                    initUserArg.getUserIdentities().userIdentities
                ).toEqual({
                    customerid: 'cust-1',
                    google: 'google-id',
                    yahoo: 'yahoo-id',
                });
                expect(
                    initUserArg.getUserIdentities().userIdentities
                ).not.toHaveProperty('email');
                expect(managedInit).toHaveBeenCalledTimes(2);

                invalidateManagedRuntime('default_instance');
                expect(isCurrentFn && isCurrentFn()).toBe(false);
            });

            it('fails closed on managed Braze startup when the envelope is non-frozen', () => {
                const initSpy = jest.fn(() => 'should not run');
                function ManagedBrazeConstructor(this: any) {
                    this.init = initSpy;
                    this._onManagedRuntime = jest.fn();
                }

                const unfrozenEnvelope = {
                    schemaVersion: 1,
                    runtimeClass: 'managed-v3',
                    installationId: 'synthetic-install-unfrozen',
                    kitDigests: Object.freeze({ '28-v6': 'b'.repeat(64) }),
                };
                expect(bindManagedRuntime(unfrozenEnvelope)).toBe(false);
                recordManagedForwarder({
                    constructor: ManagedBrazeConstructor,
                });
                consumeManagedRuntime('default_instance');

                const mpInstance = createMpInstance(createRecordingKit());
                mpInstance._instanceName = 'default_instance';
                const forwarders = createForwarders(mpInstance);
                const managedKit = forwarders.returnConfiguredKit(
                    { constructor: ManagedBrazeConstructor as any },
                    { moduleId: 28, settings: {} }
                );
                mpInstance._Store.configuredForwarders = [managedKit];

                forwarders.initForwarders({}, jest.fn());

                expect(initSpy).not.toHaveBeenCalled();
                expect(mpInstance._Store.activeForwarders).toEqual([]);
            });

            it('fails closed on managed Braze startup when paired with an older kit lacking _onManagedRuntime', () => {
                const legacyBrazeInit = jest.fn(() => 'should not run');
                function OlderBrazeConstructor(this: any) {
                    this.init = legacyBrazeInit;
                }

                expect(bindManagedRuntime(createValidEnvelope())).toBe(true);
                recordManagedForwarder({
                    constructor: OlderBrazeConstructor,
                });
                consumeManagedRuntime('default_instance');

                const mpInstance = createMpInstance(createRecordingKit());
                mpInstance._instanceName = 'default_instance';
                const forwarders = createForwarders(mpInstance);
                const olderBrazeKit = forwarders.returnConfiguredKit(
                    { constructor: OlderBrazeConstructor as any },
                    { moduleId: 28, settings: {} }
                );
                mpInstance._Store.configuredForwarders = [olderBrazeKit];

                forwarders.initForwarders({}, jest.fn());

                expect(legacyBrazeInit).not.toHaveBeenCalled();
                expect(mpInstance._Store.activeForwarders).toEqual([]);
            });

            it('dispatches filtered user and consent state on same-profile consent withdrawal', () => {
                let withdrawCall: any = null;
                function ManagedBrazeConstructor(this: any) {
                    this.init = jest.fn(
                        () => 'Successfully initialized: Appboy'
                    );
                    this._onManagedRuntime = (
                        type: string,
                        u: any,
                        c: any,
                        ok: boolean,
                        cur: boolean
                    ) => {
                        if (type === 'w') {
                            withdrawCall = { u, c, ok, cur };
                        }
                    };
                }

                expect(bindManagedRuntime(createValidEnvelope())).toBe(true);
                recordManagedForwarder({
                    constructor: ManagedBrazeConstructor,
                });
                consumeManagedRuntime('default_instance');

                const mpInstance = createMpInstance(createRecordingKit());
                mpInstance._instanceName = 'default_instance';
                const forwarders = createForwarders(mpInstance);
                const managedKit = forwarders.returnConfiguredKit(
                    { constructor: ManagedBrazeConstructor as any },
                    {
                        moduleId: 28,
                        settings: {
                            userIdentificationType: 'CustomerId',
                            consentMappingSDK: JSON.stringify([
                                {
                                    map: 'Marketing',
                                    value: 'google_ad_user_data',
                                },
                            ]),
                        },
                        userIdentityFilters: [IdentityType.Email],
                    }
                );
                mpInstance._Store.configuredForwarders = [managedKit];

                const consent = new mParticleInstance('consent-test').Consent;
                const revokedState = consent
                    .createConsentState()
                    .addGDPRConsentState(
                        'marketing',
                        consent.createGDPRConsent(false, 2)
                    );

                (forwarders as any)._notifyManagedConsent(
                    testMPID,
                    revokedState
                );

                expect(withdrawCall).not.toBeNull();
                expect(withdrawCall.cur).toBe(true);
                expect(withdrawCall.u.getMPID()).toBe(testMPID);
                expect(
                    withdrawCall.u.getUserIdentities().userIdentities
                ).toEqual({
                    customerid: 'cust-1',
                    google: 'google-id',
                    yahoo: 'yahoo-id',
                });
                expect(
                    withdrawCall.u.getUserIdentities().userIdentities
                ).not.toHaveProperty('email');
                expect(
                    withdrawCall.c.getGDPRConsentState().marketing.Consented
                ).toBe(false);
            });

            it('rejects unbound CDN Braze kits registered before bootstrap or after init while keeping sideloaded and self-hosted exempt', () => {
                const preBindInit = jest.fn(() => 'should not run');
                const postConsumeInit = jest.fn(() => 'should not run');
                const sideloadedInit = jest.fn(
                    () => 'Successfully initialized: Appboy'
                );
                const selfHostedInit = jest.fn(
                    () => 'Successfully initialized: Appboy'
                );
                function PreBindBraze(this: any) {
                    this.init = preBindInit;
                    this._onManagedRuntime = jest.fn();
                }
                function PostConsumeBraze(this: any) {
                    this.init = postConsumeInit;
                    this._onManagedRuntime = jest.fn();
                }
                function SideloadedBraze(this: any) {
                    this.init = sideloadedInit;
                }
                function SelfHostedBraze(this: any) {
                    this.init = selfHostedInit;
                }

                // Registered before bindManagedRuntime: ignored by recordManagedForwarder
                recordManagedForwarder({ constructor: PreBindBraze });
                expect(bindManagedRuntime(createValidEnvelope())).toBe(true);
                consumeManagedRuntime('default_instance');
                // Registered after consumeManagedRuntime (e.g. while async config loads)
                recordManagedForwarder({ constructor: PostConsumeBraze });

                const mpInstance = createMpInstance(createRecordingKit());
                mpInstance._instanceName = 'default_instance';
                const forwarders = createForwarders(mpInstance);
                const preBindKit = forwarders.returnConfiguredKit(
                    { constructor: PreBindBraze as any },
                    { moduleId: 28, settings: {} }
                );
                const postConsumeKit = forwarders.returnConfiguredKit(
                    { constructor: PostConsumeBraze as any },
                    { moduleId: 28, settings: {} }
                );
                forwarders.configureSideloadedKit({
                    constructor: SideloadedBraze as any,
                    filters: { moduleId: 28, settings: {} },
                } as any);
                const sideloadedKit =
                    mpInstance._Store.configuredForwarders[
                        mpInstance._Store.configuredForwarders.length - 1
                    ];
                mpInstance._Store.SDKConfig.kits = {
                    'Appboy-v6': { constructor: SelfHostedBraze as any },
                } as any;
                const selfHostedKit = forwarders.returnConfiguredKit(
                    { constructor: SelfHostedBraze as any },
                    { moduleId: 28, settings: {} }
                );
                mpInstance._Store.configuredForwarders = [
                    preBindKit,
                    postConsumeKit,
                    sideloadedKit,
                    selfHostedKit,
                ];

                forwarders.initForwarders({}, jest.fn());

                expect(preBindInit).not.toHaveBeenCalled();
                expect(postConsumeInit).not.toHaveBeenCalled();
                expect(sideloadedInit).toHaveBeenCalledTimes(1);
                expect(selfHostedInit).toHaveBeenCalledTimes(1);
                expect(mpInstance._Store.activeForwarders).toEqual([
                    sideloadedKit,
                    selfHostedKit,
                ]);
            });

            it('delivers runtime opt-out via _onManagedRuntime when kit lacks legacy opt-out callbacks', () => {
                const hookCalls: string[] = [];
                function ManagedBrazeConstructor(this: any) {
                    this.init = jest.fn(
                        () => 'Successfully initialized: Appboy'
                    );
                    this._onManagedRuntime = (type: string, u: any) => {
                        hookCalls.push(type + ':' + (u ? 'user' : 'none'));
                    };
                }

                expect(bindManagedRuntime(createValidEnvelope())).toBe(true);
                recordManagedForwarder({
                    constructor: ManagedBrazeConstructor,
                });
                consumeManagedRuntime('default_instance');

                const mpInstance = createMpInstance(createRecordingKit());
                mpInstance._instanceName = 'default_instance';
                const forwarders = createForwarders(mpInstance);
                const managedKit = forwarders.returnConfiguredKit(
                    { constructor: ManagedBrazeConstructor as any },
                    { moduleId: 28, settings: {} }
                );
                mpInstance._Store.configuredForwarders = [managedKit];
                forwarders.initForwarders({}, jest.fn());

                hookCalls.length = 0;
                applyForwarderOptOut(
                    mpInstance,
                    managedKit,
                    mpInstance.Identity.getCurrentUser(),
                    true
                );

                expect(hookCalls).toEqual(['c:none']);
            });

            it('retries a suppressed managed kit when setForwarderOnUserIdentified runs on same-MPID modify', () => {
                let allowInit = false;
                const managedInit = jest.fn(() =>
                    allowInit
                        ? 'Successfully initialized: Appboy'
                        : 'Suppressed managed initialization: Appboy'
                );
                function ManagedBrazeConstructor(this: any) {
                    this.init = managedInit;
                    this._onManagedRuntime = jest.fn();
                }

                expect(bindManagedRuntime(createValidEnvelope())).toBe(true);
                recordManagedForwarder({
                    constructor: ManagedBrazeConstructor,
                });
                consumeManagedRuntime('default_instance');

                const mpInstance = createMpInstance(createRecordingKit());
                mpInstance._instanceName = 'default_instance';
                (mpInstance as any)._APIClient = {
                    prepareForwardingStats: jest.fn(),
                };
                const currentUser = mpInstance.Identity.getCurrentUser();
                (currentUser as any).getUserIdentities = () => ({
                    userIdentities: { customerid: 'cust-1' },
                });
                const forwarders = createForwarders(mpInstance);
                const managedKit = forwarders.returnConfiguredKit(
                    { constructor: ManagedBrazeConstructor as any },
                    { moduleId: 28, settings: {} }
                );
                mpInstance._Store.configuredForwarders = [managedKit];

                forwarders.initForwarders({}, jest.fn());
                expect(managedKit.initialized).toBeFalsy();
                expect(mpInstance._Store.activeForwarders).toEqual([]);

                allowInit = true;
                forwarders.setForwarderOnUserIdentified(
                    mpInstance.Identity.getCurrentUser()
                );

                expect(managedInit).toHaveBeenCalledTimes(2);
                expect(managedKit.initialized).toBe(true);
                expect(mpInstance._Store.activeForwarders).toEqual([
                    managedKit,
                ]);
            });

            it('keeps base init behavior for non-Braze managed bundle kits returning Failed to initialize', () => {
                const legacyInit = jest.fn(
                    () => 'Failed to initialize: OtherKit'
                );
                function OtherBundleKit(this: any) {
                    this.init = legacyInit;
                }

                expect(bindManagedRuntime(createValidEnvelope())).toBe(true);
                recordManagedForwarder({ constructor: OtherBundleKit });
                consumeManagedRuntime('default_instance');

                const mpInstance = createMpInstance(createRecordingKit());
                mpInstance._instanceName = 'default_instance';
                const forwarders = createForwarders(mpInstance);
                const otherKit = forwarders.returnConfiguredKit(
                    { constructor: OtherBundleKit as any },
                    { moduleId: 99, settings: {} }
                );
                mpInstance._Store.configuredForwarders = [otherKit];

                forwarders.initForwarders({}, jest.fn());
                forwarders.initForwarders({}, jest.fn());

                expect(otherKit.initialized).toBe(true);
                expect(legacyInit).toHaveBeenCalledTimes(1);
            });
        });

        it('should not initialize a kit at all when the webview bridge is enabled', () => {
            const kit = createRecordingKit();
            const mpInstance = createMpInstance(kit);
            mpInstance._Store.webviewBridgeEnabled = true;
            const kitBlocker = new KitBlocker(restrictiveDataPlan, mpInstance);
            const isIdentityBlocked = jest.spyOn(
                kitBlocker,
                'isIdentityBlocked'
            );

            createForwarders(mpInstance, kitBlocker).initForwarders(
                userIdentitiesByName,
                jest.fn()
            );

            expect(kit.initUserAttributes).toBeNull();
            expect(isIdentityBlocked).not.toHaveBeenCalled();
        });
    });

    describe('setForwarderUserIdentities', () => {
        it('should call setUserIdentity for every identity when there is no kit blocker', () => {
            const kit = createRecordingKit();
            const mpInstance = createMpInstance(kit);

            createForwarders(mpInstance).setForwarderUserIdentities(
                userIdentitiesByName
            );

            expect(typesOf(kit.setUserIdentityCalls)).toEqual(
                expect.arrayContaining([
                    IdentityType.CustomerId,
                    IdentityType.Email,
                    IdentityType.Google,
                    IdentityType.Yahoo,
                ])
            );
        });

        it('should not call setUserIdentity for a blocked identity', () => {
            const kit = createRecordingKit();
            const mpInstance = createMpInstance(kit);
            const kitBlocker = new KitBlocker(restrictiveDataPlan, mpInstance);

            createForwarders(mpInstance, kitBlocker).setForwarderUserIdentities(
                userIdentitiesByName
            );

            const calledTypes = typesOf(kit.setUserIdentityCalls);
            expect(calledTypes).toContain(IdentityType.CustomerId);
            expect(calledTypes).toContain(IdentityType.Email);
            expect(calledTypes).not.toContain(IdentityType.Google);
            expect(calledTypes).not.toContain(IdentityType.Yahoo);
        });
    });

    describe('isEnabledForUserAttributes', () => {
        const excludeOnAttributeValue = (name: string, value: string) => ({
            userAttributeName: KitFilterHelper.hashAttributeConditionalForwarding(
                name
            ),
            userAttributeValue: KitFilterHelper.hashAttributeConditionalForwarding(
                value
            ),
            includeOnMatch: false,
        });

        const userWithAttributes = (attributes: Dictionary): IMParticleUser =>
            (({
                getAllUserAttributes: () => attributes,
            } as unknown) as IMParticleUser);

        it('should evaluate an attribute-value rule when another attribute is named after an Object.prototype member', () => {
            const forwarders = createForwarders(
                createMpInstance(createRecordingKit())
            );
            const attributes = JSON.parse(
                '{"hasOwnProperty":"stored","tier":"gold"}'
            );

            expect(
                forwarders.isEnabledForUserAttributes(
                    excludeOnAttributeValue('tier', 'gold'),
                    userWithAttributes(attributes)
                )
            ).toBe(false);

            expect(
                forwarders.isEnabledForUserAttributes(
                    excludeOnAttributeValue('tier', 'silver'),
                    userWithAttributes(attributes)
                )
            ).toBe(true);
        });
    });

    describe('isForwarderEnabled', () => {
        it('should require consent, user-attribute, and anonymous-user rules to all pass', () => {
            let consentGranted = true;
            let currentAttributes: Dictionary = { plan: 'pro' };
            let isLoggedIn = true;
            const kit = createRecordingKit();
            kit.filteringUserAttributeValue = {
                userAttributeName: KitFilterHelper.hashAttributeConditionalForwarding(
                    'plan'
                ),
                userAttributeValue: KitFilterHelper.hashAttributeConditionalForwarding(
                    'pro'
                ),
                includeOnMatch: true,
            };
            kit.excludeAnonymousUser = true;

            const mpInstance = createMpInstance(kit);
            mpInstance._Consent.isEnabledForUserConsent = () => consentGranted;
            const currentUser = mpInstance.Identity.getCurrentUser();
            currentUser.getAllUserAttributes = () => ({ ...currentAttributes });
            currentUser.isLoggedIn = () => isLoggedIn;
            mpInstance._Forwarders = createForwarders(mpInstance) as any;

            expect(isForwarderEnabled(mpInstance, kit, currentUser)).toBe(true);

            consentGranted = false;
            expect(isForwarderEnabled(mpInstance, kit, currentUser)).toBe(false);
            consentGranted = true;

            currentAttributes = { plan: 'free' };
            expect(isForwarderEnabled(mpInstance, kit, currentUser)).toBe(false);
            currentAttributes = { plan: 'pro' };

            isLoggedIn = false;
            expect(isForwarderEnabled(mpInstance, kit, currentUser)).toBe(false);
        });

        it('should fail closed when consent or forwarder evaluators are missing', () => {
            const kit = createRecordingKit();
            const mpInstance = createMpInstance(kit);
            const currentUser = mpInstance.Identity.getCurrentUser();

            expect(isForwarderEnabled(mpInstance, kit, currentUser)).toBe(false);

            mpInstance._Forwarders = createForwarders(mpInstance) as any;
            mpInstance._Consent = null as any;
            expect(isForwarderEnabled(mpInstance, kit, currentUser)).toBe(false);
        });
    });

    describe('onConsentChanged', () => {
        it('should call onConsentChanged(user, false) when an initialized forwarder is filtered out by consent', () => {
            const kit = createRecordingKit();
            kit.onConsentChanged = jest.fn();
            const mpInstance = createMpInstance(kit);
            mpInstance._Store.activeForwarders = [];
            const forwarders = createForwarders(mpInstance);

            // First pass initializes the kit while consent is granted.
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(kit.initialized).toBe(true);
            expect(mpInstance._Store.activeForwarders).toEqual([kit]);
            expect(kit.onConsentChanged).not.toHaveBeenCalled();

            // Withdraw consent: kit is dropped from activeForwarders and notified.
            mpInstance._Consent.isEnabledForUserConsent = () => false;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());

            expect(mpInstance._Store.activeForwarders).toEqual([]);
            expect(kit.onConsentChanged).toHaveBeenCalledTimes(1);
            expect(kit.onConsentChanged).toHaveBeenCalledWith(null, false);
        });

        it('should not call onConsentChanged for a forwarder that was never initialized', () => {
            const kit = createRecordingKit();
            kit.onConsentChanged = jest.fn();
            const mpInstance = createMpInstance(kit);
            mpInstance._Store.activeForwarders = [];
            mpInstance._Consent.isEnabledForUserConsent = () => false;

            createForwarders(mpInstance).initForwarders(
                userIdentitiesByName,
                jest.fn()
            );

            expect(kit.initialized).toBe(false);
            expect(mpInstance._Store.activeForwarders).toEqual([]);
            expect(kit.onConsentChanged).not.toHaveBeenCalled();
        });

        it('should call onConsentChanged(user, true) when consent is granted again for an initialized forwarder', () => {
            const kit = createRecordingKit();
            kit.onConsentChanged = jest.fn();
            const mpInstance = createMpInstance(kit);
            mpInstance._Store.activeForwarders = [];
            const forwarders = createForwarders(mpInstance);

            forwarders.initForwarders(userIdentitiesByName, jest.fn());

            mpInstance._Consent.isEnabledForUserConsent = () => false;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());

            mpInstance._Consent.isEnabledForUserConsent = () => true;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());

            expect(mpInstance._Store.activeForwarders).toEqual([kit]);
            expect(kit.onConsentChanged).toHaveBeenCalledTimes(2);
            expect(kit.onConsentChanged).toHaveBeenNthCalledWith(1, null, false);
            expect(kit.onConsentChanged).toHaveBeenNthCalledWith(2, null, true);
        });

        it('should not call onConsentChanged on a second pass when consent is unchanged', () => {
            const kit = createRecordingKit();
            kit.onConsentChanged = jest.fn();
            const mpInstance = createMpInstance(kit);
            mpInstance._Store.activeForwarders = [];
            const forwarders = createForwarders(mpInstance);

            // First pass initializes the kit while consent is granted.
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(kit.onConsentChanged).not.toHaveBeenCalled();

            // Second pass with unchanged granted consent makes no call.
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([kit]);
            expect(kit.onConsentChanged).not.toHaveBeenCalled();

            // Withdraw consent: fires once on active -> inactive transition.
            mpInstance._Consent.isEnabledForUserConsent = () => false;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(kit.onConsentChanged).toHaveBeenCalledTimes(1);

            // Second pass while consent stays withdrawn makes no additional call.
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([]);
            expect(kit.onConsentChanged).toHaveBeenCalledTimes(1);

            // Re-grant consent: fires once on inactive -> active transition.
            mpInstance._Consent.isEnabledForUserConsent = () => true;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(kit.onConsentChanged).toHaveBeenCalledTimes(2);

            // Another pass with unchanged granted consent makes no additional call.
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([kit]);
            expect(kit.onConsentChanged).toHaveBeenCalledTimes(2);
        });

        it('should not call onConsentChanged(user, true) on consent re-grant while SDK opt-out is active', () => {
            const kit = createRecordingKit();
            kit.onConsentChanged = jest.fn();
            const mpInstance = createMpInstance(kit);
            mpInstance._Store.activeForwarders = [];
            const forwarders = createForwarders(mpInstance);

            forwarders.initForwarders(userIdentitiesByName, jest.fn());

            mpInstance._Consent.isEnabledForUserConsent = () => false;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(kit.onConsentChanged).toHaveBeenCalledTimes(1);

            // Opt-out active: re-granting consent should not re-enable kit collection.
            mpInstance._Store.isEnabled = false;
            mpInstance._Consent.isEnabledForUserConsent = () => true;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(kit.onConsentChanged).toHaveBeenCalledTimes(1);
        });

        it('should isolate exceptions thrown by onConsentChanged, log an error, and retry on the next pass', () => {
            let shouldThrow = true;
            const throwingKit = createRecordingKit();
            throwingKit.id = 1;
            throwingKit.initialized = true;
            throwingKit.onConsentChanged = jest.fn(() => {
                if (shouldThrow) {
                    throw new Error('consent hook failure');
                }
            });

            const healthyKit = createRecordingKit();
            healthyKit.id = 2;
            healthyKit.initialized = true;
            healthyKit.onConsentChanged = jest.fn();

            const mpInstance = createMpInstance(throwingKit);
            mpInstance._Store.configuredForwarders = [throwingKit, healthyKit];
            mpInstance._Store.activeForwarders = [throwingKit, healthyKit];
            mpInstance._Consent.isEnabledForUserConsent = () => false;

            const forwarders = createForwarders(mpInstance);
            forwarders.initForwarders(userIdentitiesByName, jest.fn());

            expect(mpInstance._Store.activeForwarders).toEqual([]);
            expect(throwingKit.onConsentChanged).toHaveBeenCalledTimes(1);
            expect(healthyKit.onConsentChanged).toHaveBeenCalledTimes(1);
            expect(mpInstance.Logger.error).toHaveBeenCalled();

            // Next pass with unchanged withdrawn consent retries only the failed kit.
            shouldThrow = false;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(throwingKit.onConsentChanged).toHaveBeenCalledTimes(2);
            expect(healthyKit.onConsentChanged).toHaveBeenCalledTimes(1);

            // Once the retry succeeds, subsequent unchanged passes make no call.
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(throwingKit.onConsentChanged).toHaveBeenCalledTimes(2);
        });

        it('should treat an error object returned by onConsentChanged as a retryable failure', () => {
            let shouldFail = true;
            const kit = createRecordingKit();
            kit.initialized = true;
            kit.onConsentChanged = jest.fn(() => {
                if (shouldFail) {
                    return { error: 'Error calling onConsentChanged on forwarder GA4' };
                }
                return 'Successfully called onConsentChanged on forwarder GA4';
            });

            const mpInstance = createMpInstance(kit);
            mpInstance._Store.configuredForwarders = [kit];
            mpInstance._Store.activeForwarders = [kit];
            mpInstance._Consent.isEnabledForUserConsent = () => false;

            const forwarders = createForwarders(mpInstance);
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(kit.onConsentChanged).toHaveBeenCalledTimes(1);
            expect(mpInstance.Logger.error).toHaveBeenCalled();

            // Next pass with unchanged withdrawn consent retries the error-object failure.
            shouldFail = false;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(kit.onConsentChanged).toHaveBeenCalledTimes(2);

            // Once succeeded, subsequent unchanged passes make no call.
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(kit.onConsentChanged).toHaveBeenCalledTimes(2);
        });

        it('should still notify onConsentChanged(user, false) when consent is withdrawn after excludeAnonymousUser dropped the kit', () => {
            let isLoggedIn = true;
            const kit = createRecordingKit();
            kit.excludeAnonymousUser = true;
            kit.onConsentChanged = jest.fn();

            const mpInstance = createMpInstance(kit);
            mpInstance._Store.activeForwarders = [];
            const currentUser = mpInstance.Identity.getCurrentUser();
            currentUser.isLoggedIn = () => isLoggedIn;

            const forwarders = createForwarders(mpInstance);

            // Pass 1: logged-in, consented -> kit initializes and is active.
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(kit.initialized).toBe(true);
            expect(mpInstance._Store.activeForwarders).toEqual([kit]);
            expect(kit.onConsentChanged).not.toHaveBeenCalled();

            // Pass 2: user logs out -> kit dropped by excludeAnonymousUser while consent stays granted.
            isLoggedIn = false;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([]);
            expect(kit.onConsentChanged).not.toHaveBeenCalled();

            // Pass 3: consent is withdrawn while kit is already absent from activeForwarders.
            mpInstance._Consent.isEnabledForUserConsent = () => false;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([]);
            expect(kit.onConsentChanged).toHaveBeenCalledTimes(1);
            expect(kit.onConsentChanged).toHaveBeenCalledWith(null, false);

            // Pass 4: consent re-granted while user is still anonymous does not re-enable kit yet.
            mpInstance._Consent.isEnabledForUserConsent = () => true;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([]);
            expect(kit.onConsentChanged).toHaveBeenCalledTimes(1);

            // Pass 5: user logs back in with consent granted -> kit re-enabled once.
            isLoggedIn = true;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([kit]);
            expect(kit.onConsentChanged).toHaveBeenCalledTimes(2);
            expect(kit.onConsentChanged).toHaveBeenNthCalledWith(2, null, true);
        });

        it('should still notify onConsentChanged(user, false) when consent is withdrawn after a user-attribute filter dropped the kit', () => {
            let currentAttributes: Dictionary = { plan: 'pro' };
            const kit = createRecordingKit();
            kit.filteringUserAttributeValue = {
                userAttributeName: KitFilterHelper.hashAttributeConditionalForwarding(
                    'plan'
                ),
                userAttributeValue: KitFilterHelper.hashAttributeConditionalForwarding(
                    'pro'
                ),
                includeOnMatch: true,
            };
            kit.onConsentChanged = jest.fn();

            const mpInstance = createMpInstance(kit);
            mpInstance._Store.activeForwarders = [];
            const currentUser = mpInstance.Identity.getCurrentUser();
            currentUser.getAllUserAttributes = () => ({ ...currentAttributes });

            const forwarders = createForwarders(mpInstance);

            // Pass 1: attribute matches and consent granted -> kit initializes.
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(kit.initialized).toBe(true);
            expect(mpInstance._Store.activeForwarders).toEqual([kit]);

            // Pass 2: attribute no longer matches -> dropped from activeForwarders without consent change.
            currentAttributes = { plan: 'free' };
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([]);
            expect(kit.onConsentChanged).not.toHaveBeenCalled();

            // Pass 3: consent withdrawn while filtered out by user attributes -> still notifies withdrawal.
            mpInstance._Consent.isEnabledForUserConsent = () => false;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(kit.onConsentChanged).toHaveBeenCalledTimes(1);
            expect(kit.onConsentChanged).toHaveBeenCalledWith(null, false);

            // Pass 4: repeated pass with consent still withdrawn makes no duplicate call.
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(kit.onConsentChanged).toHaveBeenCalledTimes(1);

            // Pass 5: attribute matches again and consent is restored -> kit re-enabled.
            currentAttributes = { plan: 'pro' };
            mpInstance._Consent.isEnabledForUserConsent = () => true;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([kit]);
            expect(kit.onConsentChanged).toHaveBeenCalledTimes(2);
            expect(kit.onConsentChanged).toHaveBeenNthCalledWith(2, null, true);
        });

        it('should not fire spurious onConsentChanged calls when another filter drops and restores a kit without consent changing', () => {
            let isLoggedIn = true;
            const kit = createRecordingKit();
            kit.excludeAnonymousUser = true;
            kit.onConsentChanged = jest.fn();

            const mpInstance = createMpInstance(kit);
            mpInstance._Store.activeForwarders = [];
            mpInstance.Identity.getCurrentUser().isLoggedIn = () => isLoggedIn;

            const forwarders = createForwarders(mpInstance);

            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            isLoggedIn = false;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            isLoggedIn = true;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());

            expect(mpInstance._Store.activeForwarders).toEqual([kit]);
            expect(kit.onConsentChanged).not.toHaveBeenCalled();
        });

        it('should start kits disabled via setOptOut(true, consentUser) on first init when persisted opt-out is active', () => {
            const kit = createRecordingKit();
            const setOptOutSpy = jest.fn();
            kit.setOptOut = setOptOutSpy;
            kit.onConsentChanged = jest.fn();

            const mpInstance = createMpInstance(kit);
            mpInstance._Store.activeForwarders = [];
            mpInstance._Store.isEnabled = false;
            const currentUser = mpInstance.Identity.getCurrentUser();
            (currentUser as any).getConsentState = () => ({
                getGDPRConsentState: () => ({
                    analytics: { Consented: true },
                }),
            });

            const forwarders = createForwarders(mpInstance);
            forwarders.initForwarders(userIdentitiesByName, jest.fn());

            expect(kit.initialized).toBe(true);
            expect(mpInstance._Store.activeForwarders).toEqual([kit]);
            expect(setOptOutSpy).toHaveBeenCalledTimes(1);
            const [isOptingOutArg, consentUserArg] = setOptOutSpy.mock.calls[0];
            expect(isOptingOutArg).toBe(true);
            expect(consentUserArg).not.toBeNull();
            expect(
                consentUserArg.getConsentState().getGDPRConsentState()
            ).toEqual({
                analytics: { Consented: true },
            });
            expect((consentUserArg as any).getAllUserAttributes).toBeUndefined();
            expect(kit.onConsentChanged).not.toHaveBeenCalled();

            // Subsequent pass while still opted out does not re-enable or re-call setOptOut.
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(setOptOutSpy).toHaveBeenCalledTimes(1);
            expect(kit.onConsentChanged).not.toHaveBeenCalled();
        });

        it('should isolate errors from setOptOut(true) during persisted opt-out first init so other kits still initialize', () => {
            const throwingKit = createRecordingKit();
            throwingKit.id = 1;
            throwingKit.setOptOut = jest.fn(() => {
                throw new Error('setOptOut failure');
            });

            const healthyKit = createRecordingKit();
            healthyKit.id = 2;
            healthyKit.setOptOut = jest.fn();

            const mpInstance = createMpInstance(throwingKit);
            mpInstance._Store.configuredForwarders = [throwingKit, healthyKit];
            mpInstance._Store.activeForwarders = [];
            mpInstance._Store.isEnabled = false;

            const forwarders = createForwarders(mpInstance);
            forwarders.initForwarders(userIdentitiesByName, jest.fn());

            expect(throwingKit.initialized).toBe(true);
            expect(healthyKit.initialized).toBe(true);
            expect(mpInstance.Logger.error).toHaveBeenCalled();
            expect(healthyKit.setOptOut).toHaveBeenCalledTimes(1);
            expect(healthyKit.setOptOut).toHaveBeenCalledWith(true, null);

            // Next pass while still opted out retries only the failed kit.
            throwingKit.setOptOut = jest.fn(() => 'ok');
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(throwingKit.setOptOut).toHaveBeenCalledTimes(1);
            expect(healthyKit.setOptOut).toHaveBeenCalledTimes(1);

            // Once retry succeeds, subsequent opted-out passes make no call.
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(throwingKit.setOptOut).toHaveBeenCalledTimes(1);
        });

        it('should still notify onConsentChanged(user, true) when consent is re-granted after a failed withdrawal before retry', () => {
            let shouldFail = true;
            const kit = createRecordingKit();
            kit.onConsentChanged = jest.fn((_user, isActive) => {
                if (!isActive && shouldFail) {
                    throw new Error('gtag threw after setting ga-disable');
                }
                return 'ok';
            });

            const mpInstance = createMpInstance(kit);
            mpInstance._Store.activeForwarders = [];
            const forwarders = createForwarders(mpInstance);

            // Pass 1: kit initializes with consent granted.
            forwarders.initForwarders(userIdentitiesByName, jest.fn());

            // Pass 2: withdrawal fails mid-flight (leaving pending false update).
            mpInstance._Consent.isEnabledForUserConsent = () => false;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(kit.onConsentChanged).toHaveBeenCalledTimes(1);
            expect(kit.onConsentChanged).toHaveBeenNthCalledWith(1, null, false);

            // Pass 3: consent is re-granted before retry -> must notify true to undo partial withdrawal side effects.
            shouldFail = false;
            mpInstance._Consent.isEnabledForUserConsent = () => true;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(kit.onConsentChanged).toHaveBeenCalledTimes(2);
            expect(kit.onConsentChanged).toHaveBeenNthCalledWith(2, null, true);

            // Pass 4: unchanged granted consent makes no further call.
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(kit.onConsentChanged).toHaveBeenCalledTimes(2);
        });

        it('should restore a persisted-opt-out kit via setOptOut(false) when its attribute filter matches again after opt-in', () => {
            let currentAttributes: Dictionary = { plan: 'pro' };
            const kit = createRecordingKit();
            kit.filteringUserAttributeValue = {
                userAttributeName: KitFilterHelper.hashAttributeConditionalForwarding(
                    'plan'
                ),
                userAttributeValue: KitFilterHelper.hashAttributeConditionalForwarding(
                    'pro'
                ),
                includeOnMatch: true,
            };
            const setOptOutSpy = jest.fn(() => 'ok');
            kit.setOptOut = setOptOutSpy;

            const mpInstance = createMpInstance(kit);
            mpInstance._Store.activeForwarders = [];
            mpInstance._Store.isEnabled = false;
            const currentUser = mpInstance.Identity.getCurrentUser();
            currentUser.getAllUserAttributes = () => ({ ...currentAttributes });

            const forwarders = createForwarders(mpInstance);

            // Pass 1: persisted opt-out initializes and disables kit.
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(setOptOutSpy).toHaveBeenCalledTimes(1);
            expect(setOptOutSpy).toHaveBeenNthCalledWith(1, true, null);

            // Pass 2: attribute filter drops kit while still opted out.
            currentAttributes = { plan: 'free' };
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([]);

            // Pass 3: user opts back in while attribute filter still drops kit.
            mpInstance._Store.isEnabled = true;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([]);
            expect(setOptOutSpy).toHaveBeenCalledTimes(1);

            // Pass 4: attribute matches again -> kit re-enters activeForwarders and is restored via setOptOut(false).
            currentAttributes = { plan: 'pro' };
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([kit]);
            expect(setOptOutSpy).toHaveBeenCalledTimes(2);
            expect(setOptOutSpy).toHaveBeenNthCalledWith(2, false, null);
        });

        it('should retry setOptOut(false) on subsequent passes if restoring a filtered persisted-opt-out kit fails', () => {
            let currentAttributes: Dictionary = { plan: 'pro' };
            let shouldFailRestore = true;
            const kit = createRecordingKit();
            kit.filteringUserAttributeValue = {
                userAttributeName: KitFilterHelper.hashAttributeConditionalForwarding(
                    'plan'
                ),
                userAttributeValue: KitFilterHelper.hashAttributeConditionalForwarding(
                    'pro'
                ),
                includeOnMatch: true,
            };
            const setOptOutSpy = jest.fn((isOptingOut: boolean) => {
                if (!isOptingOut && shouldFailRestore) {
                    return { error: 'restore failed' } as any;
                }
                return 'ok';
            });
            kit.setOptOut = setOptOutSpy;

            const mpInstance = createMpInstance(kit);
            mpInstance._Store.activeForwarders = [];
            mpInstance._Store.isEnabled = false;
            const currentUser = mpInstance.Identity.getCurrentUser();
            currentUser.getAllUserAttributes = () => ({ ...currentAttributes });

            const forwarders = createForwarders(mpInstance);

            // Pass 1: persisted opt-out disables kit.
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            // Pass 2: attribute drops kit while opted out.
            currentAttributes = { plan: 'free' };
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            // Pass 3: opt-in while dropped.
            mpInstance._Store.isEnabled = true;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([]);
            expect(setOptOutSpy).toHaveBeenCalledTimes(1);

            // Pass 4: attribute matches -> restore fails and records retry.
            currentAttributes = { plan: 'pro' };
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([kit]);
            expect(setOptOutSpy).toHaveBeenCalledTimes(2);
            expect(mpInstance.Logger.error).toHaveBeenCalled();

            // Pass 5: kit is now active, and pending restore retries and succeeds.
            shouldFailRestore = false;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(setOptOutSpy).toHaveBeenCalledTimes(3);
            expect(setOptOutSpy).toHaveBeenNthCalledWith(3, false, null);

            // Pass 6: once succeeded, no further restore calls.
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(setOptOutSpy).toHaveBeenCalledTimes(3);
        });

        it('should fall back to onConsentChanged(user, false) on first init under persisted opt-out when a kit lacks setOptOut, retry failures, and re-enable once opted back in', () => {
            let shouldFail = true;
            const kit = createRecordingKit();
            kit.onConsentChanged = jest.fn(() => {
                if (shouldFail) {
                    return { error: 'initial opt-out failed' };
                }
                return 'ok';
            });

            const mpInstance = createMpInstance(kit);
            mpInstance._Store.activeForwarders = [];
            mpInstance._Store.isEnabled = false;

            const forwarders = createForwarders(mpInstance);

            // First init attempts onConsentChanged(consentUser, false) and records failure for retry.
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(kit.initialized).toBe(true);
            expect(kit.onConsentChanged).toHaveBeenCalledTimes(1);
            expect(kit.onConsentChanged).toHaveBeenNthCalledWith(1, null, false);
            expect(mpInstance.Logger.error).toHaveBeenCalled();

            // Next pass while still opted out retries onConsentChanged(consentUser, false).
            shouldFail = false;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(kit.onConsentChanged).toHaveBeenCalledTimes(2);
            expect(kit.onConsentChanged).toHaveBeenNthCalledWith(2, null, false);

            // Once succeeded, another pass while still opted out makes no call.
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(kit.onConsentChanged).toHaveBeenCalledTimes(2);

            // Once opt-out is cleared, initForwarders notifies onConsentChanged(consentUser, true).
            mpInstance._Store.isEnabled = true;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(kit.onConsentChanged).toHaveBeenCalledTimes(3);
            expect(kit.onConsentChanged).toHaveBeenNthCalledWith(3, null, true);
        });

        it('should pass only a consent-only user facade to onConsentChanged even when data plan and kit filters block attributes and identities', () => {
            const kit = createRecordingKit();
            kit.userAttributeFilters = [
                KitFilterHelper.hashUserAttribute('planned_attr'),
            ];
            kit.userIdentityFilters = [IdentityType.Email];
            const onConsentChangedSpy = jest.fn();
            kit.onConsentChanged = onConsentChangedSpy;

            const mpInstance = createMpInstance(kit);
            mpInstance._Store.activeForwarders = [];
            const fullUser = mpInstance.Identity.getCurrentUser() as any;
            fullUser.getUserIdentities = () => ({
                userIdentities: { ...userIdentitiesByName },
            });
            fullUser.getConsentState = () => ({
                getGDPRConsentState: () => ({
                    analytics: { Consented: true },
                }),
            });

            const kitBlocker = new KitBlocker(restrictiveDataPlan, mpInstance);
            const forwarders = createForwarders(mpInstance, kitBlocker);

            forwarders.initForwarders(userIdentitiesByName, jest.fn());

            // Withdraw consent.
            mpInstance._Consent.isEnabledForUserConsent = () => false;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());

            // Re-grant consent.
            mpInstance._Consent.isEnabledForUserConsent = () => true;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());

            expect(onConsentChangedSpy).toHaveBeenCalledTimes(2);
            onConsentChangedSpy.mock.calls.forEach(
                ([receivedUser, isActive], idx) => {
                    expect(isActive).toBe(idx === 1);
                    expect(receivedUser).not.toBeNull();
                    expect(receivedUser).not.toBe(fullUser);
                    expect(Object.keys(receivedUser)).toEqual([
                        'getConsentState',
                    ]);
                    expect(
                        receivedUser.getConsentState().getGDPRConsentState()
                    ).toEqual({
                        analytics: { Consented: true },
                    });
                    expect((receivedUser as any).getMPID).toBeUndefined();
                    expect(
                        (receivedUser as any).getUserIdentities
                    ).toBeUndefined();
                    expect(
                        (receivedUser as any).getAllUserAttributes
                    ).toBeUndefined();
                }
            );
        });

        it('should stamp _instanceName, _initGeneration, transient _isInitialOptOut, and _initConsentUser across simultaneous subscriptions and re-initialization', () => {
            const observedInits: Array<{
                instanceName: unknown;
                initGeneration: unknown;
                isInitialOptOut: unknown;
                hasInitConsentUser: boolean;
            }> = [];

            const makeKitConstructor = () =>
                function(this: any) {
                    this.init = () => {
                        observedInits.push({
                            instanceName: this._instanceName,
                            initGeneration: this._initGeneration,
                            isInitialOptOut: this._isInitialOptOut,
                            hasInitConsentUser:
                                this._initConsentUser !== undefined,
                        });
                    };
                };

            const mpInstance = createMpInstance(createRecordingKit());
            mpInstance._instanceName = 'named_instance';
            mpInstance._Store.activeForwarders = [];
            mpInstance._Store.isEnabled = false;

            const forwarders1 = createForwarders(mpInstance);
            const kit1a = forwarders1.returnConfiguredKit(
                { constructor: makeKitConstructor() },
                { moduleId: 160, eventSubscriptionId: 42, settings: {} }
            );
            const kit1b = forwarders1.returnConfiguredKit(
                { constructor: makeKitConstructor() },
                { moduleId: 160, eventSubscriptionId: 43, settings: {} }
            );
            expect((kit1a as any)._instanceName).toBe('named_instance');
            expect((kit1a as any)._initGeneration).toBe(
                (kit1b as any)._initGeneration
            );
            mpInstance._Store.configuredForwarders = [kit1a, kit1b];
            forwarders1.initForwarders(userIdentitiesByName, jest.fn());
            expect((kit1a as any)._isInitialOptOut).toBeUndefined();
            expect((kit1a as any)._initConsentUser).toBeUndefined();

            // Simulate full re-initialization constructing a fresh Forwarders and kit instance.
            mpInstance._Store.isEnabled = true;
            mpInstance._Store.activeForwarders = [];
            const forwarders2 = createForwarders(mpInstance);
            const kit2 = forwarders2.returnConfiguredKit(
                { constructor: makeKitConstructor() },
                { moduleId: 160, eventSubscriptionId: 42, settings: {} }
            );
            expect((kit2 as any)._instanceName).toBe('named_instance');
            expect((kit2 as any)._initGeneration).toBeGreaterThan(
                (kit1a as any)._initGeneration
            );
            mpInstance._Store.configuredForwarders = [kit2];
            forwarders2.initForwarders(userIdentitiesByName, jest.fn());
            expect((kit2 as any)._isInitialOptOut).toBeUndefined();
            expect((kit2 as any)._initConsentUser).toBeUndefined();

            expect(observedInits).toEqual([
                {
                    instanceName: 'named_instance',
                    initGeneration: (kit1a as any)._initGeneration,
                    isInitialOptOut: true,
                    hasInitConsentUser: true,
                },
                {
                    instanceName: 'named_instance',
                    initGeneration: (kit1b as any)._initGeneration,
                    isInitialOptOut: true,
                    hasInitConsentUser: true,
                },
                {
                    instanceName: 'named_instance',
                    initGeneration: (kit2 as any)._initGeneration,
                    isInitialOptOut: false,
                    hasInitConsentUser: true,
                },
            ]);
        });

        it('should keep _initGeneration monotonically increasing across module re-evaluation', () => {
            const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(1700000000000);
            try {
                const mpInstance = createMpInstance(createRecordingKit());
                const forwarders1 = createForwarders(mpInstance);
                const kit1 = forwarders1.returnConfiguredKit(
                    { constructor: jest.fn(() => createRecordingKit()) },
                    { moduleId: 160, eventSubscriptionId: 1, settings: {} }
                );
                const gen1 = (kit1 as any)._initGeneration;

                let gen2: number | undefined;
                jest.isolateModules(() => {
                    const ReloadedForwarders = require('../../src/forwarders').default;
                    const forwarders2 = new (ReloadedForwarders as any)(
                        mpInstance,
                        undefined
                    );
                    const kit2 = forwarders2.returnConfiguredKit(
                        { constructor: jest.fn(() => createRecordingKit()) },
                        { moduleId: 160, eventSubscriptionId: 2, settings: {} }
                    );
                    gen2 = (kit2 as any)._initGeneration;
                });

                expect(typeof gen1).toBe('number');
                expect(typeof gen2).toBe('number');
                expect(gen2 as number).toBeGreaterThan(gen1);
            } finally {
                nowSpy.mockRestore();
            }
        });

        it('should treat legacy not-initialized string returns from setOptOut and onConsentChanged as failures and retry', () => {
            let optOutInitialized = false;
            const optOutKit = createRecordingKit();
            const setOptOutSpy = jest.fn((isOptingOut: boolean) => {
                if (!optOutInitialized) {
                    return 'Cannot call setOptOut on forwarder Amplitude, not initialized';
                }
                return isOptingOut ? 'opted out' : 'opted in';
            });
            optOutKit.setOptOut = setOptOutSpy;

            let consentInitialized = false;
            const consentKit = createRecordingKit();
            const onConsentChangedSpy = jest.fn(() => {
                if (!consentInitialized) {
                    return "Can't call onConsentChanged on forwarder LegacyKit, not initialized";
                }
                return 'ok';
            });
            consentKit.onConsentChanged = onConsentChangedSpy;

            const mpInstance = createMpInstance(optOutKit);
            mpInstance._Store.configuredForwarders = [optOutKit, consentKit];
            mpInstance._Store.isInitialized = true;
            mpInstance._Store.activeForwarders = [];
            mpInstance._Store.isEnabled = false;

            const forwarders = createForwarders(mpInstance);

            // First init under persisted opt-out: both kits return legacy 'not initialized' strings -> treated as failure.
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(setOptOutSpy).toHaveBeenCalledTimes(1);
            expect(onConsentChangedSpy).toHaveBeenCalledTimes(1);
            expect(mpInstance.Logger.error).toHaveBeenCalledTimes(2);
            expect((optOutKit as any)._pendingOptOut).toBe(true);
            expect((consentKit as any)._pendingConsent).toBe(false);

            // Next pass: kits are initialized and succeed -> pending flags clear.
            optOutInitialized = true;
            consentInitialized = true;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(setOptOutSpy).toHaveBeenCalledTimes(2);
            expect(onConsentChangedSpy).toHaveBeenCalledTimes(2);
            expect((optOutKit as any)._pendingOptOut).toBeUndefined();
            expect((consentKit as any)._pendingConsent).toBeUndefined();

            // Subsequent pass while still opted out makes no further retries.
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(setOptOutSpy).toHaveBeenCalledTimes(2);
            expect(onConsentChangedSpy).toHaveBeenCalledTimes(2);
        });

        it('should restore a runtime-opted-out kit when its attribute filter matches again after opt-in and retry failed setOptOut restores', () => {
            let currentAttributes: Dictionary = { plan: 'pro' };
            let failNextRestore = true;
            const kit = createRecordingKit();
            kit.filteringUserAttributeValue = {
                userAttributeName: KitFilterHelper.hashAttributeConditionalForwarding(
                    'plan'
                ),
                userAttributeValue: KitFilterHelper.hashAttributeConditionalForwarding(
                    'pro'
                ),
                includeOnMatch: true,
            };
            const setOptOutSpy = jest.fn((isOptingOut: boolean) => {
                if (!isOptingOut && failNextRestore) {
                    failNextRestore = false;
                    return { error: 'transient setOptOut restore error' } as any;
                }
                return 'ok';
            });
            kit.setOptOut = setOptOutSpy;

            const mpInstance = createMpInstance(kit);
            mpInstance._Store.isInitialized = true;
            mpInstance._Store.activeForwarders = [];
            mpInstance._Store.isEnabled = true;
            mpInstance.Identity.getCurrentUser().getAllUserAttributes = () => ({
                ...currentAttributes,
            });
            const forwarders = createForwarders(mpInstance);

            // Pass 1: kit initializes active.
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([kit]);

            // Runtime opt-out via MPInstance.setOptOut marks _optedOutBySdk.
            const runtimeInstance = new mParticleInstance('default_instance');
            runtimeInstance._Store = mpInstance._Store;
            runtimeInstance._Forwarders = forwarders as any;
            runtimeInstance.Identity = mpInstance.Identity;
            runtimeInstance.Logger = mpInstance.Logger;
            runtimeInstance._SessionManager.resetSessionTimer = jest.fn();
            runtimeInstance._Helpers.canLog = () => false;
            runtimeInstance._Events.logOptOut = jest.fn();
            runtimeInstance._Persistence.update = jest.fn();

            runtimeInstance.setOptOut(true);
            expect(setOptOutSpy).toHaveBeenCalledTimes(1);
            expect(setOptOutSpy).toHaveBeenNthCalledWith(1, true, null);

            // User loses matching attribute while opted out.
            currentAttributes = { plan: 'free' };
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([]);

            // User opts back in while kit is still filtered out (must not restore yet).
            runtimeInstance.setOptOut(false);
            expect(setOptOutSpy).toHaveBeenCalledTimes(1);

            // Attribute returns -> first restore attempt fails and schedules retry.
            currentAttributes = { plan: 'pro' };
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([kit]);
            expect(setOptOutSpy).toHaveBeenCalledTimes(2);
            expect(setOptOutSpy).toHaveBeenNthCalledWith(2, false, null);
            expect(mpInstance.Logger.error).toHaveBeenCalled();

            // Next pass retries and succeeds.
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(setOptOutSpy).toHaveBeenCalledTimes(3);
            expect(setOptOutSpy).toHaveBeenNthCalledWith(3, false, null);

            // Subsequent pass makes no further setOptOut calls.
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(setOptOutSpy).toHaveBeenCalledTimes(3);
        });
    });

    describe('setOptOut multi-instance user consent', () => {
        it('should pass only the calling SDK instance consent state to forwarder.setOptOut instead of the default instance user', () => {
            const defaultUser = ({
                getMPID: () => 'default-mpid',
                getUserIdentities: () => ({ userIdentities: {} }),
                getAllUserAttributes: () => ({ secret: 'default-attr' }),
                getConsentState: () => ({
                    getGDPRConsentState: () => ({
                        storage_consent: { Consented: true },
                    }),
                }),
            } as unknown) as IMParticleUser;

            const namedUser = ({
                getMPID: () => 'named-mpid',
                getUserIdentities: () => ({ userIdentities: { email: 'a@b.com' } }),
                getAllUserAttributes: () => ({ secret: 'named-attr' }),
                getConsentState: () => ({
                    getGDPRConsentState: () => ({
                        storage_consent: { Consented: false },
                    }),
                }),
            } as unknown) as IMParticleUser;

            const defaultInstance = new mParticleInstance('default_instance');
            const namedInstance = new mParticleInstance('named_instance');
            const setOptOutSpy = jest.fn();

            defaultInstance.Identity.getCurrentUser = () => defaultUser;
            namedInstance.Identity.getCurrentUser = () => namedUser;
            namedInstance._Store = ({
                isInitialized: true,
                isEnabled: false,
                activeForwarders: [{ setOptOut: setOptOutSpy }],
            } as unknown) as IMParticleWebSDKInstance['_Store'];
            namedInstance._SessionManager.resetSessionTimer = jest.fn();
            namedInstance._Helpers.canLog = () => false;
            namedInstance._Events.logOptOut = jest.fn();
            namedInstance._Persistence.update = jest.fn();

            namedInstance.setOptOut(false);

            expect(setOptOutSpy).toHaveBeenCalledTimes(1);
            const [isOptingOutArg, consentUserArg] = setOptOutSpy.mock.calls[0];
            expect(isOptingOutArg).toBe(false);
            expect(consentUserArg).not.toBeNull();
            expect(consentUserArg.getConsentState().getGDPRConsentState()).toEqual({
                storage_consent: { Consented: false },
            });
            expect((consentUserArg as any).getUserIdentities).toBeUndefined();
            expect((consentUserArg as any).getAllUserAttributes).toBeUndefined();
        });

        it('should pass only consentUser to runtime onConsentChanged opt-out fallback, retry failures, and restore after filtering', () => {
            let currentAttributes: Dictionary = { plan: 'pro' };
            let failMode: 'throw' | 'error-object' | 'none' = 'throw';
            const kit = createRecordingKit();
            kit.filteringUserAttributeValue = {
                userAttributeName: KitFilterHelper.hashAttributeConditionalForwarding(
                    'plan'
                ),
                userAttributeValue: KitFilterHelper.hashAttributeConditionalForwarding(
                    'pro'
                ),
                includeOnMatch: true,
            };
            const onConsentChangedSpy = jest.fn(
                (_user: Pick<IMParticleUser, 'getConsentState'> | null, _isActive: boolean) => {
                    if (failMode === 'throw') {
                        throw new Error('runtime fallback threw');
                    }
                    if (failMode === 'error-object') {
                        return { error: 'runtime fallback error object' };
                    }
                    return 'ok';
                }
            );
            kit.onConsentChanged = onConsentChangedSpy;

            const mpInstance = createMpInstance(kit);
            mpInstance._Store.isInitialized = true;
            mpInstance._Store.activeForwarders = [];
            mpInstance._Store.isEnabled = true;
            const fullUser = mpInstance.Identity.getCurrentUser() as any;
            fullUser.getUserIdentities = () => ({
                userIdentities: { ...userIdentitiesByName },
            });
            fullUser.getAllUserAttributes = () => ({ ...currentAttributes });
            fullUser.getConsentState = () => ({
                getGDPRConsentState: () => ({
                    storage_consent: { Consented: true },
                }),
            });

            const forwarders = createForwarders(mpInstance);
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([kit]);

            const runtimeInstance = new mParticleInstance('default_instance');
            runtimeInstance._Store = mpInstance._Store;
            runtimeInstance._Forwarders = forwarders as any;
            runtimeInstance._APIClient = ({
                prepareForwardingStats: jest.fn(),
            } as unknown) as IMParticleWebSDKInstance['_APIClient'];
            runtimeInstance.Identity = mpInstance.Identity;
            runtimeInstance.Logger = mpInstance.Logger;
            runtimeInstance._SessionManager.resetSessionTimer = jest.fn();
            runtimeInstance._Helpers.canLog = () => true;
            runtimeInstance._Events.logOptOut = jest.fn();
            runtimeInstance._Persistence.update = jest.fn();

            // Runtime opt-out throws -> logs error, passes consent-only user, and records pending retry.
            runtimeInstance.setOptOut(true);
            expect(onConsentChangedSpy).toHaveBeenCalledTimes(1);
            const [firstUserArg, firstActiveArg] =
                onConsentChangedSpy.mock.calls[0];
            expect(firstActiveArg).toBe(false);
            expect(firstUserArg).not.toBeNull();
            expect(firstUserArg).not.toBe(fullUser);
            expect(
                firstUserArg.getConsentState().getGDPRConsentState()
            ).toEqual({
                storage_consent: { Consented: true },
            });
            expect((firstUserArg as any).getMPID).toBeUndefined();
            expect((firstUserArg as any).getUserIdentities).toBeUndefined();
            expect((firstUserArg as any).getAllUserAttributes).toBeUndefined();
            expect(mpInstance.Logger.error).toHaveBeenCalledTimes(1);

            // Next initForwarders pass while still opted out retries and gets an error object -> stays pending.
            failMode = 'error-object';
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(onConsentChangedSpy).toHaveBeenCalledTimes(2);
            expect(onConsentChangedSpy.mock.calls[1][1]).toBe(false);
            expect(mpInstance.Logger.error).toHaveBeenCalledTimes(2);

            // Next pass succeeds -> clears pending and updates recorded consent state to false.
            failMode = 'none';
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(onConsentChangedSpy).toHaveBeenCalledTimes(3);
            expect(onConsentChangedSpy.mock.calls[2][1]).toBe(false);

            // Subsequent pass while opted out makes no duplicate call.
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(onConsentChangedSpy).toHaveBeenCalledTimes(3);

            // Kit is filtered out by user attributes while opted out, then user opts back in.
            currentAttributes = { plan: 'free' };
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([]);

            runtimeInstance.setOptOut(false);
            expect(onConsentChangedSpy).toHaveBeenCalledTimes(3);

            // Attribute matches again -> initForwarders restores kit via onConsentChanged(consentUser, true).
            currentAttributes = { plan: 'pro' };
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([kit]);
            expect(onConsentChangedSpy).toHaveBeenCalledTimes(4);
            const [restoreUserArg, restoreActiveArg] =
                onConsentChangedSpy.mock.calls[3];
            expect(restoreActiveArg).toBe(true);
            expect(
                restoreUserArg.getConsentState().getGDPRConsentState()
            ).toEqual({
                storage_consent: { Consented: true },
            });
            expect((restoreUserArg as any).getUserIdentities).toBeUndefined();
            expect(
                (restoreUserArg as any).getAllUserAttributes
            ).toBeUndefined();

            // Subsequent pass makes no duplicate restore call.
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(onConsentChangedSpy).toHaveBeenCalledTimes(4);

            // Runtime opt-out and opt-in while active with canLog() === true calls fallback once each (no duplicate).
            runtimeInstance.setOptOut(true);
            expect(onConsentChangedSpy).toHaveBeenCalledTimes(5);
            expect(onConsentChangedSpy.mock.calls[4][1]).toBe(false);

            runtimeInstance.setOptOut(false);
            expect(onConsentChangedSpy).toHaveBeenCalledTimes(6);
            expect(onConsentChangedSpy.mock.calls[5][1]).toBe(true);
            expect(
                (onConsentChangedSpy.mock.calls[5][0] as any).getUserIdentities
            ).toBeUndefined();
            expect(
                (onConsentChangedSpy.mock.calls[5][0] as any)
                    .getAllUserAttributes
            ).toBeUndefined();
        });

        it('should notify initialized forwarders dropped by attribute or anonymous-user filters during runtime setOptOut(true)', () => {
            let isLoggedIn = true;
            const kit = createRecordingKit();
            kit.excludeAnonymousUser = true;
            const setOptOutSpy = jest.fn(() => 'ok');
            kit.setOptOut = setOptOutSpy;

            const mpInstance = createMpInstance(kit);
            mpInstance._Store.isInitialized = true;
            mpInstance._Store.activeForwarders = [];
            mpInstance._Store.isEnabled = true;
            mpInstance.Identity.getCurrentUser().isLoggedIn = () => isLoggedIn;

            const forwarders = createForwarders(mpInstance);
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(kit.initialized).toBe(true);
            expect(mpInstance._Store.activeForwarders).toEqual([kit]);

            // User logs out -> kit is dropped from activeForwarders while still initialized.
            isLoggedIn = false;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([]);

            const runtimeInstance = new mParticleInstance('default_instance');
            runtimeInstance._Store = mpInstance._Store;
            runtimeInstance._Forwarders = forwarders as any;
            runtimeInstance.Identity = mpInstance.Identity;
            runtimeInstance.Logger = mpInstance.Logger;
            runtimeInstance._SessionManager.resetSessionTimer = jest.fn();
            runtimeInstance._Helpers.canLog = () => false;
            runtimeInstance._Events.logOptOut = jest.fn();
            runtimeInstance._Persistence.update = jest.fn();

            // Runtime opt-out must still disable the initialized kit even though it is inactive.
            runtimeInstance.setOptOut(true);
            expect(setOptOutSpy).toHaveBeenCalledTimes(1);
            expect(setOptOutSpy).toHaveBeenNthCalledWith(1, true, null);

            // Opt-in while still anonymous does not re-enable the filtered kit yet.
            runtimeInstance.setOptOut(false);
            expect(setOptOutSpy).toHaveBeenCalledTimes(1);

            // Logging back in restores the kit once via initForwarders.
            isLoggedIn = true;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(setOptOutSpy).toHaveBeenCalledTimes(2);
            expect(setOptOutSpy).toHaveBeenNthCalledWith(2, false, null);
        });

        it('should keep collection disabled on an inactive kit whose setOptOut callback controls collection until all forwarding rules pass', () => {
            let consentGranted = true;
            let currentAttributes: Dictionary = { plan: 'pro' };
            let isLoggedIn = true;
            let collectionDisabled = false;

            const kit = createRecordingKit();
            kit.filteringConsentRuleValues = {
                includeOnMatch: true,
                values: [{ consentPurpose: 'marketing', hasConsented: true }],
            } as any;
            kit.filteringUserAttributeValue = {
                userAttributeName: KitFilterHelper.hashAttributeConditionalForwarding(
                    'plan'
                ),
                userAttributeValue: KitFilterHelper.hashAttributeConditionalForwarding(
                    'pro'
                ),
                includeOnMatch: true,
            };
            kit.excludeAnonymousUser = true;

            const setOptOutSpy = jest.fn((isOptingOut: boolean) => {
                collectionDisabled = isOptingOut;
                return 'ok';
            });
            kit.setOptOut = setOptOutSpy;

            const mpInstance = createMpInstance(kit);
            mpInstance._Store.isInitialized = true;
            mpInstance._Store.activeForwarders = [];
            mpInstance._Store.isEnabled = true;
            mpInstance._Consent.isEnabledForUserConsent = () => consentGranted;
            const currentUser = mpInstance.Identity.getCurrentUser();
            currentUser.getAllUserAttributes = () => ({ ...currentAttributes });
            currentUser.isLoggedIn = () => isLoggedIn;

            const forwarders = createForwarders(mpInstance);
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([kit]);
            expect(collectionDisabled).toBe(false);

            // Shopper is excluded by attribute and anonymous-user rules while kit stays initialized.
            currentAttributes = { plan: 'free' };
            isLoggedIn = false;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([]);

            const runtimeInstance = new mParticleInstance('default_instance');
            runtimeInstance._Store = mpInstance._Store;
            runtimeInstance._Forwarders = forwarders as any;
            runtimeInstance._Consent = mpInstance._Consent;
            runtimeInstance.Identity = mpInstance.Identity;
            runtimeInstance.Logger = mpInstance.Logger;
            runtimeInstance._SessionManager.resetSessionTimer = jest.fn();
            runtimeInstance._Helpers.canLog = () => false;
            runtimeInstance._Events.logOptOut = jest.fn();
            runtimeInstance._Persistence.update = jest.fn();

            // Opt-out disables collection on the inactive kit.
            runtimeInstance.setOptOut(true);
            expect(collectionDisabled).toBe(true);
            expect(setOptOutSpy).toHaveBeenCalledTimes(1);

            // Opt-in while still excluded must keep collection disabled.
            runtimeInstance.setOptOut(false);
            expect(collectionDisabled).toBe(true);
            expect(setOptOutSpy).toHaveBeenCalledTimes(1);

            // Re-running initForwarders while still excluded keeps collection disabled.
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([]);
            expect(collectionDisabled).toBe(true);
            expect(setOptOutSpy).toHaveBeenCalledTimes(1);

            // Matching attribute alone while still anonymous keeps collection disabled.
            currentAttributes = { plan: 'pro' };
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([]);
            expect(collectionDisabled).toBe(true);
            expect(setOptOutSpy).toHaveBeenCalledTimes(1);

            // Logging in while consent is revoked keeps collection disabled.
            isLoggedIn = true;
            consentGranted = false;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([]);
            expect(collectionDisabled).toBe(true);
            expect(setOptOutSpy).toHaveBeenCalledTimes(1);

            // Once all forwarding rules pass, collection is restored.
            consentGranted = true;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([kit]);
            expect(collectionDisabled).toBe(false);
            expect(setOptOutSpy).toHaveBeenCalledTimes(2);
            expect(setOptOutSpy).toHaveBeenNthCalledWith(2, false, null);
        });

        it('should not call setOptOut(false) on a consent-filtered kit during runtime opt-in until consent is granted again', () => {
            let consentGranted = true;
            const kit = createRecordingKit();
            kit.filteringConsentRuleValues = {
                includeOnMatch: true,
                values: [{ consentPurpose: 'marketing', hasConsented: true }],
            } as any;
            const setOptOutSpy = jest.fn(() => 'ok');
            kit.setOptOut = setOptOutSpy;

            const mpInstance = createMpInstance(kit);
            mpInstance._Store.isInitialized = true;
            mpInstance._Store.activeForwarders = [];
            mpInstance._Store.isEnabled = true;
            mpInstance._Consent.isEnabledForUserConsent = () => consentGranted;

            const forwarders = createForwarders(mpInstance);
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([kit]);

            // Consent revoked -> kit is dropped from activeForwarders while initialized.
            consentGranted = false;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([]);

            const runtimeInstance = new mParticleInstance('default_instance');
            runtimeInstance._Store = mpInstance._Store;
            runtimeInstance._Forwarders = forwarders as any;
            runtimeInstance._Consent = mpInstance._Consent;
            runtimeInstance.Identity = mpInstance.Identity;
            runtimeInstance.Logger = mpInstance.Logger;
            runtimeInstance._SessionManager.resetSessionTimer = jest.fn();
            runtimeInstance._Helpers.canLog = () => false;
            runtimeInstance._Events.logOptOut = jest.fn();
            runtimeInstance._Persistence.update = jest.fn();

            runtimeInstance.setOptOut(true);
            expect(setOptOutSpy).toHaveBeenCalledTimes(1);
            expect(setOptOutSpy).toHaveBeenNthCalledWith(1, true, null);

            // Opt-in while consent is still revoked must not call setOptOut(false) yet.
            runtimeInstance.setOptOut(false);
            expect(setOptOutSpy).toHaveBeenCalledTimes(1);

            // Once consent is granted again, initForwarders restores the kit via setOptOut(false).
            consentGranted = true;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([kit]);
            expect(setOptOutSpy).toHaveBeenCalledTimes(2);
            expect(setOptOutSpy).toHaveBeenNthCalledWith(2, false, null);
        });

        it('should recheck consent at dispatch when an earlier opt-in callback revokes consent for a later inactive kit', () => {
            let consentGranted = true;
            let currentAttributes: Dictionary = { plan: 'pro' };
            const activeKit = createRecordingKit();
            const inactiveKit = createRecordingKit();
            inactiveKit.filteringUserAttributeValue = {
                userAttributeName: KitFilterHelper.hashAttributeConditionalForwarding(
                    'plan'
                ),
                userAttributeValue: KitFilterHelper.hashAttributeConditionalForwarding(
                    'pro'
                ),
                includeOnMatch: true,
            };
            inactiveKit.filteringConsentRuleValues = {
                includeOnMatch: true,
                values: [{ consentPurpose: 'marketing', hasConsented: true }],
            } as any;

            const activeSetOptOut = jest.fn((isOptingOut: boolean) => {
                if (!isOptingOut) {
                    consentGranted = false;
                }
                return 'ok';
            });
            const inactiveSetOptOut = jest.fn(() => 'ok');
            activeKit.setOptOut = activeSetOptOut;
            inactiveKit.setOptOut = inactiveSetOptOut;

            const mpInstance = createMpInstance(activeKit);
            mpInstance._Store.configuredForwarders = [activeKit, inactiveKit];
            mpInstance._Store.isInitialized = true;
            mpInstance._Store.activeForwarders = [];
            mpInstance._Store.isEnabled = true;
            mpInstance._Consent.isEnabledForUserConsent = (rules: any) =>
                rules && rules.values ? consentGranted : true;
            const currentUser = mpInstance.Identity.getCurrentUser();
            currentUser.getAllUserAttributes = () => ({ ...currentAttributes });

            const forwarders = createForwarders(mpInstance);
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([activeKit, inactiveKit]);

            // Attribute filter drops inactiveKit while keeping it initialized.
            currentAttributes = { plan: 'free' };
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([activeKit]);

            const runtimeInstance = new mParticleInstance('default_instance');
            runtimeInstance._Store = mpInstance._Store;
            runtimeInstance._Forwarders = forwarders as any;
            runtimeInstance._Consent = mpInstance._Consent;
            runtimeInstance.Identity = mpInstance.Identity;
            runtimeInstance.Logger = mpInstance.Logger;
            runtimeInstance._SessionManager.resetSessionTimer = jest.fn();
            runtimeInstance._Helpers.canLog = () => false;
            runtimeInstance._Events.logOptOut = jest.fn();
            runtimeInstance._Persistence.update = jest.fn();

            runtimeInstance.setOptOut(true);
            expect(inactiveSetOptOut).toHaveBeenCalledTimes(1);
            expect(inactiveSetOptOut).toHaveBeenNthCalledWith(1, true, null);

            // Attribute filter now matches, but activeKit's opt-in callback revokes consent before inactiveKit is dispatched.
            currentAttributes = { plan: 'pro' };
            runtimeInstance.setOptOut(false);
            expect(inactiveSetOptOut).toHaveBeenCalledTimes(1);

            // Once consent is granted again and all forwarding rules pass, initForwarders restores inactiveKit.
            consentGranted = true;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([activeKit, inactiveKit]);
            expect(inactiveSetOptOut).toHaveBeenCalledTimes(2);
            expect(inactiveSetOptOut).toHaveBeenNthCalledWith(2, false, null);
        });

        it('should preserve newer opt-out state when a restore callback synchronously re-enters setOptOut(true)', () => {
            let currentAttributes: Dictionary = { plan: 'pro' };
            const kit = createRecordingKit();
            kit.filteringUserAttributeValue = {
                userAttributeName: KitFilterHelper.hashAttributeConditionalForwarding(
                    'plan'
                ),
                userAttributeValue: KitFilterHelper.hashAttributeConditionalForwarding(
                    'pro'
                ),
                includeOnMatch: true,
            };

            const mpInstance = createMpInstance(kit);
            mpInstance._Store.isInitialized = true;
            mpInstance._Store.activeForwarders = [];
            mpInstance._Store.isEnabled = true;
            const currentUser = mpInstance.Identity.getCurrentUser();
            currentUser.getAllUserAttributes = () => ({ ...currentAttributes });

            const forwarders = createForwarders(mpInstance);
            const runtimeInstance = new mParticleInstance('default_instance');
            runtimeInstance._Store = mpInstance._Store;
            runtimeInstance._Forwarders = forwarders as any;
            runtimeInstance._Consent = mpInstance._Consent;
            runtimeInstance.Identity = mpInstance.Identity;
            runtimeInstance.Logger = mpInstance.Logger;
            runtimeInstance._SessionManager.resetSessionTimer = jest.fn();
            runtimeInstance._Helpers.canLog = () => false;
            runtimeInstance._Events.logOptOut = jest.fn();
            runtimeInstance._Persistence.update = jest.fn();

            let reentered = false;
            const setOptOutSpy = jest.fn((isOptingOut: boolean) => {
                if (!isOptingOut && !reentered) {
                    reentered = true;
                    runtimeInstance.setOptOut(true);
                }
                return 'ok';
            });
            kit.setOptOut = setOptOutSpy;

            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(kit.initialized).toBe(true);
            expect(mpInstance._Store.activeForwarders).toEqual([kit]);
            currentAttributes = { plan: 'free' };
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([]);

            runtimeInstance.setOptOut(true);
            currentAttributes = { plan: 'pro' };
            runtimeInstance.setOptOut(false);
            expect((kit as any)._optedOutBySdk).toBe(true);

            // Subsequent opt-in while forwarding rules pass still restores the kit.
            runtimeInstance.setOptOut(false);
            expect((kit as any)._optedOutBySdk).toBeUndefined();
            expect(setOptOutSpy).toHaveBeenLastCalledWith(false, null);
        });

        it('should retry failed setOptOut withdrawals (thrown and error-object) while the kit stays excluded by anonymous-user filter', () => {
            let isLoggedIn = true;
            let failMode: 'throw' | 'error-object' | 'none' = 'throw';
            const kit = createRecordingKit();
            kit.excludeAnonymousUser = true;
            const setOptOutSpy = jest.fn(
                (
                    isOptingOut: boolean,
                    _user?: Pick<IMParticleUser, 'getConsentState'> | null
                ) => {
                    if (isOptingOut) {
                        if (failMode === 'throw') {
                            throw new Error('filtered setOptOut threw');
                        }
                        if (failMode === 'error-object') {
                            return { error: 'filtered setOptOut error object' };
                        }
                    }
                    return 'ok';
                }
            );
            kit.setOptOut = setOptOutSpy;

            const mpInstance = createMpInstance(kit);
            mpInstance._Store.isInitialized = true;
            mpInstance._Store.activeForwarders = [];
            mpInstance._Store.isEnabled = true;
            mpInstance.Identity.getCurrentUser().isLoggedIn = () => isLoggedIn;

            const forwarders = createForwarders(mpInstance);
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(kit.initialized).toBe(true);
            expect(mpInstance._Store.activeForwarders).toEqual([kit]);

            // User logs out -> initialized kit is excluded from activeForwarders.
            isLoggedIn = false;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([]);

            const runtimeInstance = new mParticleInstance('default_instance');
            runtimeInstance._Store = mpInstance._Store;
            runtimeInstance._Forwarders = forwarders as any;
            runtimeInstance._APIClient = ({
                prepareForwardingStats: jest.fn(),
            } as unknown) as IMParticleWebSDKInstance['_APIClient'];
            runtimeInstance.Identity = mpInstance.Identity;
            runtimeInstance.Logger = mpInstance.Logger;
            runtimeInstance._SessionManager.resetSessionTimer = jest.fn();
            runtimeInstance._Helpers.canLog = () => false;
            runtimeInstance._Events.logOptOut = jest.fn();
            runtimeInstance._Persistence.update = jest.fn();

            // Runtime opt-out throws while kit is excluded -> logs error and records pending retry.
            runtimeInstance.setOptOut(true);
            expect(setOptOutSpy).toHaveBeenCalledTimes(1);
            expect(setOptOutSpy).toHaveBeenNthCalledWith(1, true, null);
            expect(mpInstance.Logger.error).toHaveBeenCalledTimes(1);

            // Next initForwarders while kit stays excluded retries and gets an error object -> stays pending.
            failMode = 'error-object';
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([]);
            expect(setOptOutSpy).toHaveBeenCalledTimes(2);
            expect(setOptOutSpy).toHaveBeenNthCalledWith(2, true, null);
            expect(mpInstance.Logger.error).toHaveBeenCalledTimes(2);

            // Next initForwarders while kit stays excluded retries and succeeds -> clears pending.
            failMode = 'none';
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([]);
            expect(setOptOutSpy).toHaveBeenCalledTimes(3);
            expect(setOptOutSpy).toHaveBeenNthCalledWith(3, true, null);

            // Subsequent pass while still excluded and opted out makes no duplicate call.
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([]);
            expect(setOptOutSpy).toHaveBeenCalledTimes(3);

            // Opting back in while still anonymous does not restore yet; logging back in restores once.
            runtimeInstance.setOptOut(false);
            expect(setOptOutSpy).toHaveBeenCalledTimes(3);

            isLoggedIn = true;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([kit]);
            expect(setOptOutSpy).toHaveBeenCalledTimes(4);
            expect(setOptOutSpy).toHaveBeenNthCalledWith(4, false, null);
        });

        it('should retry failed onConsentChanged opt-out fallback withdrawals (thrown and error-object) while the kit stays excluded by attribute filter', () => {
            let currentAttributes: Dictionary = { plan: 'pro' };
            let failMode: 'throw' | 'error-object' | 'none' = 'throw';
            const kit = createRecordingKit();
            kit.filteringUserAttributeValue = {
                userAttributeName: KitFilterHelper.hashAttributeConditionalForwarding(
                    'plan'
                ),
                userAttributeValue: KitFilterHelper.hashAttributeConditionalForwarding(
                    'pro'
                ),
                includeOnMatch: true,
            };
            const onConsentChangedSpy = jest.fn(
                (
                    _user: Pick<IMParticleUser, 'getConsentState'> | null,
                    isActive: boolean
                ) => {
                    if (!isActive) {
                        if (failMode === 'throw') {
                            throw new Error('filtered fallback threw');
                        }
                        if (failMode === 'error-object') {
                            return { error: 'filtered fallback error object' };
                        }
                    }
                    return 'ok';
                }
            );
            kit.onConsentChanged = onConsentChangedSpy;

            const mpInstance = createMpInstance(kit);
            mpInstance._Store.isInitialized = true;
            mpInstance._Store.activeForwarders = [];
            mpInstance._Store.isEnabled = true;
            const fullUser = mpInstance.Identity.getCurrentUser() as any;
            fullUser.getUserIdentities = () => ({
                userIdentities: { ...userIdentitiesByName },
            });
            fullUser.getAllUserAttributes = () => ({ ...currentAttributes });
            fullUser.getConsentState = () => ({
                getGDPRConsentState: () => ({
                    storage_consent: { Consented: true },
                }),
            });

            const forwarders = createForwarders(mpInstance);
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(kit.initialized).toBe(true);
            expect(mpInstance._Store.activeForwarders).toEqual([kit]);

            // User loses matching attribute -> initialized kit is excluded from activeForwarders.
            currentAttributes = { plan: 'free' };
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([]);

            const runtimeInstance = new mParticleInstance('default_instance');
            runtimeInstance._Store = mpInstance._Store;
            runtimeInstance._Forwarders = forwarders as any;
            runtimeInstance._APIClient = ({
                prepareForwardingStats: jest.fn(),
            } as unknown) as IMParticleWebSDKInstance['_APIClient'];
            runtimeInstance.Identity = mpInstance.Identity;
            runtimeInstance.Logger = mpInstance.Logger;
            runtimeInstance._SessionManager.resetSessionTimer = jest.fn();
            runtimeInstance._Helpers.canLog = () => false;
            runtimeInstance._Events.logOptOut = jest.fn();
            runtimeInstance._Persistence.update = jest.fn();

            // Runtime opt-out fallback throws while kit is excluded -> passes consent-only user and records pending retry.
            runtimeInstance.setOptOut(true);
            expect(onConsentChangedSpy).toHaveBeenCalledTimes(1);
            expect(onConsentChangedSpy.mock.calls[0][1]).toBe(false);
            expect(
                (onConsentChangedSpy.mock.calls[0][0] as any).getMPID
            ).toBeUndefined();
            expect(
                (onConsentChangedSpy.mock.calls[0][0] as any)
                    .getAllUserAttributes
            ).toBeUndefined();
            expect(mpInstance.Logger.error).toHaveBeenCalledTimes(1);

            // Next initForwarders while kit stays excluded retries and receives an error object -> stays pending.
            failMode = 'error-object';
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([]);
            expect(onConsentChangedSpy).toHaveBeenCalledTimes(2);
            expect(onConsentChangedSpy.mock.calls[1][1]).toBe(false);
            expect(mpInstance.Logger.error).toHaveBeenCalledTimes(2);

            // Next initForwarders while kit stays excluded retries and succeeds -> clears pending.
            failMode = 'none';
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([]);
            expect(onConsentChangedSpy).toHaveBeenCalledTimes(3);
            expect(onConsentChangedSpy.mock.calls[2][1]).toBe(false);

            // Subsequent pass while still excluded and opted out makes no duplicate call.
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([]);
            expect(onConsentChangedSpy).toHaveBeenCalledTimes(3);

            // Opting back in while still filtered out does not restore yet; matching attribute restores once.
            runtimeInstance.setOptOut(false);
            expect(onConsentChangedSpy).toHaveBeenCalledTimes(3);

            currentAttributes = { plan: 'pro' };
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([kit]);
            expect(onConsentChangedSpy).toHaveBeenCalledTimes(4);
            expect(onConsentChangedSpy.mock.calls[3][1]).toBe(true);
            expect(
                (onConsentChangedSpy.mock.calls[3][0] as any)
                    .getAllUserAttributes
            ).toBeUndefined();
        });

        it('should retry failed setOptOut withdrawals while the kit stays excluded by consent filter', () => {
            let consentEnabled = true;
            let failMode: 'throw' | 'error-object' | 'none' = 'throw';
            const kit = createRecordingKit();
            const setOptOutSpy = jest.fn(
                (
                    isOptingOut: boolean,
                    _user?: Pick<IMParticleUser, 'getConsentState'> | null
                ) => {
                    if (isOptingOut) {
                        if (failMode === 'throw') {
                            throw new Error('consent-filtered setOptOut threw');
                        }
                        if (failMode === 'error-object') {
                            return {
                                error:
                                    'consent-filtered setOptOut error object',
                            };
                        }
                    }
                    return 'ok';
                }
            );
            kit.setOptOut = setOptOutSpy;

            const mpInstance = createMpInstance(kit);
            mpInstance._Store.isInitialized = true;
            mpInstance._Store.activeForwarders = [];
            mpInstance._Store.isEnabled = true;
            mpInstance._Consent.isEnabledForUserConsent = () => consentEnabled;

            const forwarders = createForwarders(mpInstance);
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(kit.initialized).toBe(true);
            expect(mpInstance._Store.activeForwarders).toEqual([kit]);

            // Consent is withdrawn -> initialized kit is excluded from activeForwarders.
            consentEnabled = false;
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([]);

            const runtimeInstance = new mParticleInstance('default_instance');
            runtimeInstance._Store = mpInstance._Store;
            runtimeInstance._Forwarders = forwarders as any;
            runtimeInstance._APIClient = ({
                prepareForwardingStats: jest.fn(),
            } as unknown) as IMParticleWebSDKInstance['_APIClient'];
            runtimeInstance.Identity = mpInstance.Identity;
            runtimeInstance.Logger = mpInstance.Logger;
            runtimeInstance._SessionManager.resetSessionTimer = jest.fn();
            runtimeInstance._Helpers.canLog = () => false;
            runtimeInstance._Events.logOptOut = jest.fn();
            runtimeInstance._Persistence.update = jest.fn();

            // Runtime opt-out throws while consent-filtered -> retries through error-object until success.
            runtimeInstance.setOptOut(true);
            expect(setOptOutSpy).toHaveBeenCalledTimes(1);

            failMode = 'error-object';
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([]);
            expect(setOptOutSpy).toHaveBeenCalledTimes(2);

            failMode = 'none';
            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(mpInstance._Store.activeForwarders).toEqual([]);
            expect(setOptOutSpy).toHaveBeenCalledTimes(3);

            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(setOptOutSpy).toHaveBeenCalledTimes(3);
        });
    });

    describe('re-entrant initForwarders consent and filter preservation', () => {
        it('should not restore a denied higher-priority kit when a lower-priority kit revokes consent during init', () => {
            let consentEnabled = true;

            const gatedKit = createRecordingKit();
            gatedKit.name = 'GatedKit';
            gatedKit.id = 10;
            gatedKit.settings = { PriorityValue: 10 };
            gatedKit.filteringConsentRuleValues = {
                includeOnMatch: true,
                values: [{ consentPurpose: 'marketing', hasConsented: true }],
            } as any;
            const onConsentChangedSpy = jest.fn();
            const processSpy = jest.fn();
            const setUserAttributeSpy = jest.fn();
            const onIdentifyCompleteSpy = jest.fn();
            gatedKit.onConsentChanged = onConsentChangedSpy;
            gatedKit.process = processSpy;
            gatedKit.setUserAttribute = setUserAttributeSpy;
            (gatedKit as any).onIdentifyComplete = onIdentifyCompleteSpy;

            const consentManagerKit = createRecordingKit();
            consentManagerKit.name = 'ConsentManagerKit';
            consentManagerKit.id = 20;
            consentManagerKit.settings = { PriorityValue: 1 };

            const mpInstance = createMpInstance(gatedKit);
            mpInstance._Store.configuredForwarders = [
                gatedKit,
                consentManagerKit,
            ];
            mpInstance._Store.activeForwarders = [];
            mpInstance._Consent.isEnabledForUserConsent = rules => {
                if (rules && (rules as any).values) {
                    return consentEnabled;
                }
                return true;
            };

            const forwarders = createForwarders(mpInstance);
            let triggeredReentry = false;
            consentManagerKit.init = () => {
                if (!triggeredReentry) {
                    triggeredReentry = true;
                    consentEnabled = false;
                    forwarders.initForwarders(userIdentitiesByName, jest.fn());
                }
                return '';
            };

            forwarders.initForwarders(userIdentitiesByName, jest.fn());

            expect(gatedKit.initialized).toBe(true);
            expect(consentManagerKit.initialized).toBe(true);
            expect(mpInstance._Store.activeForwarders).toEqual([
                consentManagerKit,
            ]);
            expect(onConsentChangedSpy).toHaveBeenCalledTimes(1);
            expect(onConsentChangedSpy.mock.calls[0][1]).toBe(false);

            forwarders.sendEventToForwarders({
                EventName: 'Test Event',
                EventDataType: 4,
                EventCategory: 1,
                EventAttributes: {},
            } as any);
            forwarders.handleForwarderUserAttributes(
                'setUserAttribute',
                'plan',
                'pro'
            );
            forwarders.setForwarderOnIdentityComplete(
                mpInstance.Identity.getCurrentUser(),
                Constants.IdentityMethods.Identify
            );

            expect(processSpy).not.toHaveBeenCalled();
            expect(setUserAttributeSpy).not.toHaveBeenCalled();
            expect(onIdentifyCompleteSpy).not.toHaveBeenCalled();
        });

        it('should keep a higher-priority kit enabled when a lower-priority kit grants consent during init', () => {
            let consentEnabled = false;

            const gatedKit = createRecordingKit();
            gatedKit.name = 'GatedKit';
            gatedKit.id = 10;
            gatedKit.settings = { PriorityValue: 10 };
            gatedKit.filteringConsentRuleValues = {
                includeOnMatch: true,
                values: [{ consentPurpose: 'marketing', hasConsented: true }],
            } as any;

            const consentManagerKit = createRecordingKit();
            consentManagerKit.name = 'ConsentManagerKit';
            consentManagerKit.id = 20;
            consentManagerKit.settings = { PriorityValue: 1 };

            const mpInstance = createMpInstance(gatedKit);
            mpInstance._Store.configuredForwarders = [
                gatedKit,
                consentManagerKit,
            ];
            mpInstance._Store.activeForwarders = [];
            mpInstance._Consent.isEnabledForUserConsent = rules => {
                if (rules && (rules as any).values) {
                    return consentEnabled;
                }
                return true;
            };

            const forwarders = createForwarders(mpInstance);
            let triggeredReentry = false;
            consentManagerKit.init = () => {
                if (!triggeredReentry) {
                    triggeredReentry = true;
                    consentEnabled = true;
                    forwarders.initForwarders(userIdentitiesByName, jest.fn());
                }
                return '';
            };

            forwarders.initForwarders(userIdentitiesByName, jest.fn());

            expect(gatedKit.initialized).toBe(true);
            expect(consentManagerKit.initialized).toBe(true);
            expect(mpInstance._Store.activeForwarders).toEqual([
                gatedKit,
                consentManagerKit,
            ]);
        });

        it('should exclude a kit that revokes its own consent during init', () => {
            let consentEnabled = true;

            const selfRevokingKit = createRecordingKit();
            selfRevokingKit.name = 'SelfRevokingKit';
            selfRevokingKit.id = 30;
            selfRevokingKit.filteringConsentRuleValues = {
                includeOnMatch: true,
                values: [{ consentPurpose: 'analytics', hasConsented: true }],
            } as any;

            const mpInstance = createMpInstance(selfRevokingKit);
            mpInstance._Store.configuredForwarders = [selfRevokingKit];
            mpInstance._Store.activeForwarders = [];
            mpInstance._Consent.isEnabledForUserConsent = () => consentEnabled;
            const onConsentChanged = jest.fn();
            selfRevokingKit.onConsentChanged = onConsentChanged;

            const forwarders = createForwarders(mpInstance);
            let triggeredReentry = false;
            selfRevokingKit.init = () => {
                if (!triggeredReentry) {
                    triggeredReentry = true;
                    consentEnabled = false;
                    forwarders.initForwarders(userIdentitiesByName, jest.fn());
                }
                return '';
            };

            forwarders.initForwarders(userIdentitiesByName, jest.fn());

            expect(selfRevokingKit.initialized).toBe(true);
            expect(mpInstance._Store.activeForwarders).toEqual([]);
            expect(onConsentChanged).toHaveBeenCalledTimes(1);
            expect(onConsentChanged.mock.calls[0][1]).toBe(false);

            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(onConsentChanged).toHaveBeenCalledTimes(1);
        });

        it('should keep the list published by a pass that a consent callback starts during the rebuild', () => {
            let consentEnabled = true;
            const knownUser = ({
                getMPID: () => 'user-1',
                isLoggedIn: () => true,
                getAllUserAttributes: () => ({}),
            } as unknown) as IMParticleUser;
            const anonymousUser = ({
                getMPID: () => 'user-2',
                isLoggedIn: () => false,
                getAllUserAttributes: () => ({}),
            } as unknown) as IMParticleUser;
            let activeUser = knownUser;

            const knownOnlyKit = createRecordingKit();
            knownOnlyKit.name = 'KnownOnlyKit';
            knownOnlyKit.id = 60;
            knownOnlyKit.settings = { PriorityValue: 20 };
            knownOnlyKit.excludeAnonymousUser = true;

            const selfRevokingKit = createRecordingKit();
            selfRevokingKit.name = 'SelfRevokingKit';
            selfRevokingKit.id = 61;
            selfRevokingKit.settings = { PriorityValue: 10 };
            selfRevokingKit.filteringConsentRuleValues = {
                includeOnMatch: true,
                values: [{ consentPurpose: 'analytics', hasConsented: true }],
            } as any;

            const mpInstance = createMpInstance(knownOnlyKit);
            mpInstance.Identity.getCurrentUser = () => activeUser;
            mpInstance._Store.configuredForwarders = [
                knownOnlyKit,
                selfRevokingKit,
            ];
            mpInstance._Store.activeForwarders = [];
            mpInstance._Consent.isEnabledForUserConsent = rules => {
                if (rules && (rules as any).values) {
                    return consentEnabled;
                }
                return true;
            };

            const forwarders = createForwarders(mpInstance);
            let triggeredInitReentry = false;
            selfRevokingKit.init = () => {
                if (!triggeredInitReentry) {
                    triggeredInitReentry = true;
                    consentEnabled = false;
                    forwarders.initForwarders(userIdentitiesByName, jest.fn());
                }
                return '';
            };
            let triggeredConsentReentry = false;
            selfRevokingKit.onConsentChanged = () => {
                if (!triggeredConsentReentry) {
                    triggeredConsentReentry = true;
                    activeUser = anonymousUser;
                    forwarders.initForwarders(userIdentitiesByName, jest.fn());
                }
            };

            forwarders.initForwarders(userIdentitiesByName, jest.fn());

            expect(triggeredConsentReentry).toBe(true);
            expect(mpInstance._Store.activeForwarders).toEqual([]);
        });

        it('should notify a self-revoking kit once when its withdrawal callback re-enters with unchanged consent', () => {
            let consentEnabled = true;

            const selfRevokingKit = createRecordingKit();
            selfRevokingKit.name = 'SelfRevokingKit';
            selfRevokingKit.id = 70;
            selfRevokingKit.filteringConsentRuleValues = {
                includeOnMatch: true,
                values: [{ consentPurpose: 'analytics', hasConsented: true }],
            } as any;

            const mpInstance = createMpInstance(selfRevokingKit);
            mpInstance._Store.configuredForwarders = [selfRevokingKit];
            mpInstance._Store.activeForwarders = [];
            mpInstance._Consent.isEnabledForUserConsent = () => consentEnabled;

            const forwarders = createForwarders(mpInstance);
            let triggeredInitReentry = false;
            selfRevokingKit.init = () => {
                if (!triggeredInitReentry) {
                    triggeredInitReentry = true;
                    consentEnabled = false;
                    forwarders.initForwarders(userIdentitiesByName, jest.fn());
                }
                return '';
            };
            const onConsentChanged = jest.fn(
                (_user: unknown, _isActive: boolean) => {
                    forwarders.initForwarders(userIdentitiesByName, jest.fn());
                }
            );
            selfRevokingKit.onConsentChanged = onConsentChanged;

            expect(() =>
                forwarders.initForwarders(userIdentitiesByName, jest.fn())
            ).not.toThrow();
            expect(onConsentChanged).toHaveBeenCalledTimes(1);
            expect(onConsentChanged.mock.calls[0][1]).toBe(false);
            expect(mpInstance._Store.activeForwarders).toEqual([]);

            forwarders.initForwarders(userIdentitiesByName, jest.fn());
            expect(onConsentChanged).toHaveBeenCalledTimes(1);
        });

        it('should re-evaluate user attributes and logged-in state against the current user after re-entrant init', () => {
            const initialUser = ({
                getMPID: () => 'user-1',
                isLoggedIn: () => true,
                getAllUserAttributes: () => ({ plan: 'pro' }),
            } as unknown) as IMParticleUser;
            const switchedUser = ({
                getMPID: () => 'user-2',
                isLoggedIn: () => false,
                getAllUserAttributes: () => ({ plan: 'free' }),
            } as unknown) as IMParticleUser;
            let activeUser = initialUser;

            const knownOnlyKit = createRecordingKit();
            knownOnlyKit.name = 'KnownOnlyKit';
            knownOnlyKit.id = 40;
            knownOnlyKit.settings = { PriorityValue: 20 };
            knownOnlyKit.excludeAnonymousUser = true;

            const proPlanKit = createRecordingKit();
            proPlanKit.name = 'ProPlanKit';
            proPlanKit.id = 45;
            proPlanKit.settings = { PriorityValue: 10 };
            proPlanKit.filteringUserAttributeValue = {
                userAttributeName: KitFilterHelper.hashAttributeConditionalForwarding(
                    'plan'
                ),
                userAttributeValue: KitFilterHelper.hashAttributeConditionalForwarding(
                    'pro'
                ),
                includeOnMatch: true,
            };

            const switcherKit = createRecordingKit();
            switcherKit.name = 'SwitcherKit';
            switcherKit.id = 50;
            switcherKit.settings = { PriorityValue: 1 };

            const mpInstance = createMpInstance(knownOnlyKit);
            mpInstance.Identity.getCurrentUser = () => activeUser;
            mpInstance._Store.configuredForwarders = [
                knownOnlyKit,
                proPlanKit,
                switcherKit,
            ];
            mpInstance._Store.activeForwarders = [];

            const forwarders = createForwarders(mpInstance);
            let triggeredReentry = false;
            switcherKit.init = () => {
                if (!triggeredReentry) {
                    triggeredReentry = true;
                    activeUser = switchedUser;
                    forwarders.initForwarders(userIdentitiesByName, jest.fn());
                }
                return '';
            };

            forwarders.initForwarders(userIdentitiesByName, jest.fn());

            expect(knownOnlyKit.initialized).toBe(true);
            expect(proPlanKit.initialized).toBe(true);
            expect(switcherKit.initialized).toBe(true);
            expect(mpInstance._Store.activeForwarders).toEqual([switcherKit]);
        });

        it('should clear activeForwarders without throwing when a re-entrant call clears configuredForwarders', () => {
            const kit = createRecordingKit();
            const mpInstance = createMpInstance(kit);
            mpInstance._Store.configuredForwarders = [kit];
            mpInstance._Store.activeForwarders = [kit];

            const forwarders = createForwarders(mpInstance);
            let triggeredReentry = false;
            kit.init = () => {
                if (!triggeredReentry) {
                    triggeredReentry = true;
                    mpInstance._Store.configuredForwarders = null as any;
                    forwarders.initForwarders(userIdentitiesByName, jest.fn());
                }
                return '';
            };

            expect(() =>
                forwarders.initForwarders(userIdentitiesByName, jest.fn())
            ).not.toThrow();
            expect(mpInstance._Store.activeForwarders).toEqual([]);
        });
    });

    describe('Logout teardown orchestration', () => {
        function createLogoutHarness(options: {
            prevUser: IMParticleUser;
            newUser: IMParticleUser;
            kits: ConfiguredKit[];
            activeForwarders?: ConfiguredKit[];
            isEnabled?: boolean;
            isEnabledForUserConsent?: (rules: any, user: any) => boolean;
            dataPlan?: KitBlockerDataPlan;
        }) {
            let currentUser = options.prevUser;
            const usersByMpid: Dictionary<IMParticleUser> = {};
            usersByMpid[options.prevUser.getMPID()] = options.prevUser;
            usersByMpid[options.newUser.getMPID()] = options.newUser;

            const mpInstance = ({
                _Store: {
                    SDKConfig: {
                        appVersion: '1.0.0',
                        appName: 'test-app',
                        customFlags: {},
                        flags: {},
                    },
                    clientId: 'client-1',
                    webviewBridgeEnabled: false,
                    isEnabled:
                        options.isEnabled !== undefined
                            ? options.isEnabled
                            : true,
                    isLoggedIn: options.prevUser.isLoggedIn(),
                    mpid: options.prevUser.getMPID(),
                    currentSessionMPIDs: [options.prevUser.getMPID()],
                    context: null,
                    isInitialized: true,
                    identityCallInFlight: false,
                    configuredForwarders: options.kits,
                    activeForwarders: options.activeForwarders
                        ? options.activeForwarders.slice()
                        : options.kits.slice(),
                    getUserAttributes: (mpid: string) =>
                        usersByMpid[mpid]
                            ? usersByMpid[mpid].getAllUserAttributes()
                            : {},
                    getUserIdentities: (mpid: string) =>
                        usersByMpid[mpid]
                            ? usersByMpid[mpid].getUserIdentities()
                                  .userIdentities
                            : {},
                    setUserIdentities: jest.fn(),
                    addMpidToSessionHistory: jest.fn(),
                    syncPersistenceData: jest.fn(),
                },
                _Persistence: {
                    forwardingStatsBatches: {
                        forwardingStatsEventQueue: [],
                    },
                    getUserAttributes: (mpid: string) =>
                        usersByMpid[mpid]
                            ? usersByMpid[mpid].getAllUserAttributes()
                            : {},
                    getUserIdentities: (mpid: string) =>
                        usersByMpid[mpid]
                            ? usersByMpid[mpid].getUserIdentities()
                                  .userIdentities
                            : {},
                    setLastSeenTime: jest.fn(),
                    getFirstSeenTime: jest.fn().mockReturnValue(1),
                    setFirstSeenTime: jest.fn(),
                    swapCurrentUser: jest.fn((_prev: string, next: string) => {
                        if (usersByMpid[next]) {
                            currentUser = usersByMpid[next];
                        }
                    }),
                    update: jest.fn(),
                    getPersistence: jest.fn().mockReturnValue({}),
                    storeDataInMemory: jest.fn(),
                },
                _CookieSyncManager: {
                    attemptCookieSync: jest.fn(),
                },
                _CookieConsentManager: {
                    syncNoTargetingAttribute: jest.fn(),
                },
                _APIClient: {
                    prepareForwardingStats: jest.fn(),
                    processQueuedEvents: jest.fn(),
                    sendEventToServer: jest.fn(),
                },
                _ServerModel: {
                    createEventObject: jest.fn().mockReturnValue({}),
                },
                _RoktManager: {
                    onIdentityComplete: jest.fn(),
                    _onIdentityComplete: jest.fn(),
                    processMessageQueue: jest.fn(),
                },
                _preInit: {
                    readyQueue: [],
                },
                _Consent: {
                    isEnabledForUserConsent:
                        options.isEnabledForUserConsent || (() => true),
                },
                Identity: {
                    getCurrentUser: () => currentUser,
                    getUser: (mpid: string) => usersByMpid[mpid] || null,
                },
                Logger: {
                    verbose: jest.fn(),
                    warning: jest.fn(),
                    error: jest.fn(),
                },
            } as unknown) as IMParticleWebSDKInstance;

            mpInstance._Helpers = new Helpers(mpInstance);
            const kitBlocker = options.dataPlan
                ? new KitBlocker(options.dataPlan, mpInstance)
                : undefined;
            mpInstance._Forwarders = createForwarders(mpInstance, kitBlocker);
            const identity = new (Identity as any)(mpInstance);
            mpInstance._Identity = identity;
            mpInstance.Identity.getUser = (mpid: string) =>
                usersByMpid[mpid] || null;
            identity.IdentityAPI.getUser = (mpid: string) =>
                usersByMpid[mpid] || null;

            return {
                mpInstance,
                identity,
                setCurrentUser(user: IMParticleUser) {
                    currentUser = user;
                    usersByMpid[user.getMPID()] = user;
                },
            };
        }

        function createMockUser(
            mpid: string,
            loggedIn: boolean,
            identities: Dictionary<string> = {},
            attributes: Dictionary = {}
        ): IMParticleUser {
            return ({
                getMPID: () => mpid,
                isLoggedIn: () => loggedIn,
                getUserIdentities: () => ({ userIdentities: identities }),
                getAllUserAttributes: () => attributes,
                getConsentState: () => null,
            } as unknown) as IMParticleUser;
        }

        function attachLogoutLifecycle(
            kit: ConfiguredKit,
            teardownFn: (shouldReboot: boolean) => string,
            rebootFn: () => string,
            onLogoutCompleteFn?: () => string
        ): void {
            let state = 0;
            let rebooted = false;
            const success = 'Successfully called logout on forwarder: ' + kit.name;

            function runHook(fn: () => string): boolean {
                try {
                    return fn() === success;
                } catch (_e) {
                    return false;
                }
            }

            (kit as any)._lt = (phase: number, store: any) => {
                const active = (store && store.activeForwarders) || [];
                const idx = active.indexOf(kit);
                const isOptedOut = Boolean(store && store.isEnabled === false);

                if (phase === 0) {
                    if (!kit.initialized && state !== 1) {
                        return false;
                    }
                    if (idx !== -1) {
                        active.splice(idx, 1);
                    }
                    state = runHook(() => teardownFn(false)) ? 2 : 3;
                    return true;
                }
                if (phase === 1) {
                    if (state !== 2 && state !== 3) {
                        return false;
                    }
                    if (state === 2 && idx !== -1 && !isOptedOut && runHook(rebootFn)) {
                        rebooted = true;
                        state = 0;
                    } else {
                        if (idx !== -1) {
                            active.splice(idx, 1);
                        }
                        if (state === 2) {
                            kit.initialized = false;
                        }
                        state = state === 3 ? 1 : isOptedOut ? 5 : 0;
                    }
                    return true;
                }
                if (phase === 2) {
                    rebooted = false;
                    if (state === 2) {
                        kit.initialized = false;
                    }
                    if (state === 3) {
                        state = 1;
                    } else if (state && !(state & 1)) {
                        state = 0;
                    }
                    return false;
                }
                if (phase === 3) {
                    if (!state) {
                        return true;
                    }
                    if (state === 3 || (state === 5 && isOptedOut)) {
                        return false;
                    }
                    if (state === 1) {
                        if (!runHook(() => teardownFn(false))) {
                            return false;
                        }
                        kit.initialized = false;
                        if (isOptedOut) {
                            state = 5;
                            return false;
                        }
                    }
                    if (state & 1) {
                        state = 0;
                    }
                    return true;
                }
                if (phase === 4) {
                    return !(state & 1);
                }
                return false;
            };

            if (onLogoutCompleteFn) {
                kit.onLogoutComplete = () => {
                    if (rebooted) {
                        rebooted = false;
                        return success;
                    }
                    return onLogoutCompleteFn();
                };
            }
        }

        it('shuts down before onUserAlias, reboots once after reinit, forwards incoming identities, and preserves ordinary kit callback order', () => {
            const events: string[] = [];
            const intercomKit = createRecordingKit();
            intercomKit.name = 'IntercomEventForwarder';
            intercomKit.initialized = true;
            attachLogoutLifecycle(
                intercomKit,
                (shouldReboot: boolean) => {
                    events.push('intercom:teardown:' + shouldReboot);
                    return (
                        'Successfully called logout on forwarder: ' +
                        intercomKit.name
                    );
                },
                () => {
                    events.push('intercom:reboot');
                    return (
                        'Successfully called logout on forwarder: ' +
                        intercomKit.name
                    );
                },
                () => {
                    events.push('intercom:onLogoutComplete');
                    return 'ok';
                }
            );
            intercomKit.process = () => {
                events.push('intercom:process');
                return 'ok';
            };
            intercomKit.setUserAttribute = (key: string) => {
                events.push('intercom:setUserAttribute:' + key);
                return 'ok';
            };
            intercomKit.setUserIdentity = (id: string, type: number) => {
                events.push('intercom:setUserIdentity:' + type + ':' + id);
                return 'ok';
            };

            const ordinaryKit = createRecordingKit();
            ordinaryKit.name = 'OrdinaryKit';
            ordinaryKit.initialized = true;
            ordinaryKit.setUserIdentity = (id: string, type: number) => {
                events.push('ordinary:setUserIdentity:' + type + ':' + id);
                return 'ok';
            };
            ordinaryKit.onLogoutComplete = () => {
                events.push('ordinary:onLogoutComplete');
                return 'ok';
            };

            const prevUser = createMockUser('mpid-1', true, {
                customerid: 'user-1',
            });
            const newUser = createMockUser('mpid-2', false, {
                customerid: 'next-1',
            });
            const { mpInstance, identity } = createLogoutHarness({
                prevUser,
                newUser,
                kits: [intercomKit, ordinaryKit],
            });

            identity.parseIdentityResponse(
                {
                    status: 200,
                    responseText: {
                        mpid: 'mpid-2',
                        is_logged_in: false,
                        context: null,
                    },
                },
                'mpid-1',
                null,
                {
                    userIdentities: { customerid: 'next-1' },
                    onUserAlias: () => {
                        events.push('onUserAlias');
                        mpInstance._Forwarders.handleForwarderUserAttributes(
                            'setUserAttribute',
                            'alias_attr',
                            'val'
                        );
                        mpInstance._Forwarders.sendEventToForwarders({
                            EventDataType: 4,
                            EventName: 'AliasEvent',
                            EventCategory: 1,
                            EventAttributes: {},
                            UserIdentities: [],
                            UserAttributes: {},
                        } as any);
                    },
                },
                Constants.IdentityMethods.Logout,
                {},
                false
            );

            expect(events).toEqual([
                'intercom:teardown:false',
                'onUserAlias',
                'intercom:reboot',
                'intercom:setUserIdentity:1:next-1',
                'ordinary:setUserIdentity:1:next-1',
                'ordinary:onLogoutComplete',
            ]);
        });

        it('tears down a departing kit once without reboot and reinitializes it on a later login', () => {
            const events: string[] = [];
            const departingKit = createRecordingKit();
            departingKit.name = 'IntercomEventForwarder';
            departingKit.initialized = true;
            departingKit.excludeAnonymousUser = true;
            departingKit.init = () => {
                events.push('init');
                return 'Successfully initialized: ' + departingKit.name;
            };
            attachLogoutLifecycle(
                departingKit,
                (shouldReboot: boolean) => {
                    events.push('teardown:' + shouldReboot);
                    return (
                        'Successfully called logout on forwarder: ' +
                        departingKit.name
                    );
                },
                () => {
                    events.push('reboot');
                    return (
                        'Successfully called logout on forwarder: ' +
                        departingKit.name
                    );
                }
            );

            const prevUser = createMockUser('mpid-1', true, {
                customerid: 'user-1',
            });
            const anonUser = createMockUser('mpid-2', false, {});
            const nextLoggedInUser = createMockUser('mpid-3', true, {
                customerid: 'user-3',
            });

            const { mpInstance, identity, setCurrentUser } = createLogoutHarness({
                prevUser,
                newUser: anonUser,
                kits: [departingKit],
            });

            identity.parseIdentityResponse(
                {
                    status: 200,
                    responseText: {
                        mpid: 'mpid-2',
                        is_logged_in: false,
                        context: null,
                    },
                },
                'mpid-1',
                null,
                { userIdentities: {} },
                Constants.IdentityMethods.Logout,
                {},
                false
            );

            expect(events).toEqual(['teardown:false']);
            expect(departingKit.initialized).toBe(false);
            expect(mpInstance._Store.activeForwarders).toEqual([]);

            setCurrentUser(nextLoggedInUser);
            identity.reinitForwardersOnUserChange(anonUser, nextLoggedInUser);

            expect(events).toEqual(['teardown:false', 'init']);
            expect(departingKit.initialized).toBe(true);
            expect(mpInstance._Store.activeForwarders).toEqual([departingKit]);
        });

        it('tears down an initialized kit previously removed from activeForwarders by a filter and does not reboot it while ineligible', () => {
            const events: string[] = [];
            const filteredKit = createRecordingKit();
            filteredKit.name = 'IntercomEventForwarder';
            filteredKit.initialized = true;
            attachLogoutLifecycle(
                filteredKit,
                (shouldReboot: boolean) => {
                    events.push('teardown:' + shouldReboot);
                    return (
                        'Successfully called logout on forwarder: ' +
                        filteredKit.name
                    );
                },
                () => {
                    events.push('reboot');
                    return (
                        'Successfully called logout on forwarder: ' +
                        filteredKit.name
                    );
                }
            );

            const prevUser = createMockUser('mpid-1', true, {
                customerid: 'user-1',
            });
            const newUser = createMockUser('mpid-2', false, {});
            const { identity } = createLogoutHarness({
                prevUser,
                newUser,
                kits: [filteredKit],
                activeForwarders: [],
                isEnabledForUserConsent: () => false,
            });

            identity.parseIdentityResponse(
                {
                    status: 200,
                    responseText: {
                        mpid: 'mpid-2',
                        is_logged_in: false,
                        context: null,
                    },
                },
                'mpid-1',
                null,
                { userIdentities: {} },
                Constants.IdentityMethods.Logout,
                {},
                false
            );

            expect(events).toEqual(['teardown:false']);
            expect(filteredKit.initialized).toBe(false);
        });

        it('suppresses identity, attribute, and event forwarding when logout teardown fails until a later cleanup succeeds', () => {
            const events: string[] = [];
            let shouldFail = true;
            const kit = createRecordingKit();
            kit.name = 'IntercomEventForwarder';
            kit.initialized = true;
            attachLogoutLifecycle(
                kit,
                (shouldReboot: boolean) => {
                    events.push('teardown:' + shouldReboot);
                    if (shouldFail) {
                        throw new Error('shutdown boom');
                    }
                    return 'Successfully called logout on forwarder: ' + kit.name;
                },
                () => {
                    events.push('reboot');
                    return 'Successfully called logout on forwarder: ' + kit.name;
                },
                () => {
                    events.push('onLogoutComplete');
                    return 'ok';
                }
            );
            kit.setUserIdentity = (id: string) => {
                events.push('setUserIdentity:' + id);
                return 'ok';
            };
            kit.setUserAttribute = (key: string) => {
                events.push('setUserAttribute:' + key);
                return 'ok';
            };
            kit.process = () => {
                events.push('process');
                return 'ok';
            };

            const prevUser = createMockUser('mpid-1', true, {
                customerid: 'user-1',
            });
            const newUser = createMockUser('mpid-2', false, {
                customerid: 'next-1',
            });
            const nextLoginUser = createMockUser('mpid-3', true, {
                customerid: 'recovered-1',
            });
            kit.init = () => {
                events.push('init');
                return 'Successfully initialized: ' + kit.name;
            };
            const { mpInstance, identity, setCurrentUser } = createLogoutHarness({
                prevUser,
                newUser,
                kits: [kit],
            });

            identity.parseIdentityResponse(
                {
                    status: 200,
                    responseText: {
                        mpid: 'mpid-2',
                        is_logged_in: false,
                        context: null,
                    },
                },
                'mpid-1',
                null,
                { userIdentities: { customerid: 'next-1' } },
                Constants.IdentityMethods.Logout,
                {},
                false
            );

            mpInstance._Forwarders.handleForwarderUserAttributes(
                'setUserAttribute',
                'plan',
                'pro'
            );
            mpInstance._Forwarders.sendEventToForwarders({
                EventDataType: 4,
                EventName: 'AfterFailedTeardown',
                EventCategory: 1,
                EventAttributes: {},
                UserIdentities: [],
                UserAttributes: {},
            } as any);

            expect(events).toEqual(['teardown:false']);
            expect(mpInstance._Store.activeForwarders).toEqual([]);

            shouldFail = false;
            setCurrentUser(nextLoginUser);
            identity.parseIdentityResponse(
                {
                    status: 200,
                    responseText: {
                        mpid: 'mpid-3',
                        is_logged_in: true,
                        context: null,
                    },
                },
                'mpid-2',
                null,
                { userIdentities: { customerid: 'recovered-1' } },
                Constants.IdentityMethods.Login,
                {},
                false
            );

            expect(events).toEqual([
                'teardown:false',
                'teardown:false',
                'init',
                'setUserIdentity:recovered-1',
            ]);
            expect(mpInstance._Store.activeForwarders).toEqual([kit]);
        });

        it('suppresses reboot and incoming identity forwarding when setOptOut(true) runs before logout response arrives', () => {
            const events: string[] = [];
            const kit = createRecordingKit();
            kit.name = 'IntercomEventForwarder';
            kit.initialized = true;
            attachLogoutLifecycle(
                kit,
                (shouldReboot: boolean) => {
                    events.push('teardown:' + shouldReboot);
                    return 'Successfully called logout on forwarder: ' + kit.name;
                },
                () => {
                    events.push('reboot');
                    return 'Successfully called logout on forwarder: ' + kit.name;
                },
                () => {
                    events.push('onLogoutComplete');
                    return 'ok';
                }
            );
            kit.setUserIdentity = (id: string) => {
                events.push('setUserIdentity:' + id);
                return 'ok';
            };

            const prevUser = createMockUser('mpid-1', true, {
                customerid: 'user-1',
            });
            const newUser = createMockUser('mpid-2', false, {
                customerid: 'next-1',
            });
            const { identity } = createLogoutHarness({
                prevUser,
                newUser,
                kits: [kit],
                isEnabled: false,
            });

            identity.parseIdentityResponse(
                {
                    status: 200,
                    responseText: {
                        mpid: 'mpid-2',
                        is_logged_in: false,
                        context: null,
                    },
                },
                'mpid-1',
                null,
                { userIdentities: { customerid: 'next-1' } },
                Constants.IdentityMethods.Logout,
                {},
                false
            );

            expect(events).toEqual(['teardown:false']);
            expect(kit.initialized).toBe(false);
        });

        it('keeps a failed-teardown kit stopped after retry succeeds on a consent update while opted out', () => {
            const events: string[] = [];
            let shouldFail = true;
            const kit = createRecordingKit();
            kit.name = 'IntercomEventForwarder';
            kit.initialized = true;
            attachLogoutLifecycle(
                kit,
                (shouldReboot: boolean) => {
                    events.push('teardown:' + shouldReboot);
                    if (shouldFail) {
                        throw new Error('shutdown boom');
                    }
                    return 'Successfully called logout on forwarder: ' + kit.name;
                },
                () => {
                    events.push('reboot');
                    return 'Successfully called logout on forwarder: ' + kit.name;
                }
            );
            kit.init = () => {
                events.push('init');
                return 'Successfully initialized: ' + kit.name;
            };

            const prevUser = createMockUser('mpid-1', true, {
                customerid: 'user-1',
            });
            const newUser = createMockUser('mpid-2', false, {});
            const { mpInstance, identity } = createLogoutHarness({
                prevUser,
                newUser,
                kits: [kit],
                isEnabled: false,
            });

            identity.parseIdentityResponse(
                {
                    status: 200,
                    responseText: {
                        mpid: 'mpid-2',
                        is_logged_in: false,
                        context: null,
                    },
                },
                'mpid-1',
                null,
                { userIdentities: {} },
                Constants.IdentityMethods.Logout,
                {},
                false
            );

            expect(events).toEqual(['teardown:false']);
            expect(mpInstance._Store.activeForwarders).toEqual([]);
            expect(kit.initialized).toBe(true);

            // Consent update retries teardown while still opted out: cleanup
            // succeeds, kit is marked uninitialized, and must NOT reboot.
            shouldFail = false;
            mpInstance._Forwarders.initForwarders(
                {},
                mpInstance._APIClient.prepareForwardingStats
            );

            expect(events).toEqual(['teardown:false', 'teardown:false']);
            expect(kit.initialized).toBe(false);
            expect(mpInstance._Store.activeForwarders).toEqual([]);

            // A subsequent initForwarders while still opted out keeps it stopped.
            mpInstance._Forwarders.initForwarders(
                {},
                mpInstance._APIClient.prepareForwardingStats
            );

            expect(events).toEqual(['teardown:false', 'teardown:false']);
            expect(kit.initialized).toBe(false);
            expect(mpInstance._Store.activeForwarders).toEqual([]);

            // Re-enabling logging via opt-in allows normal initialization.
            mpInstance._Store.isEnabled = true;
            mpInstance._Forwarders.initForwarders(
                {},
                mpInstance._APIClient.prepareForwardingStats
            );

            expect(events).toEqual([
                'teardown:false',
                'teardown:false',
                'init',
            ]);
            expect(kit.initialized).toBe(true);
            expect(mpInstance._Store.activeForwarders).toEqual([kit]);
        });

        it('fails closed and logs an error if a kit _lt hook throws during initForwarders', () => {
            const kit = createRecordingKit();
            kit.name = 'IntercomEventForwarder';
            kit.initialized = true;
            (kit as any)._lt = () => {
                throw new Error('hook failure');
            };

            const user = createMockUser('mpid-1', true, {});
            const { mpInstance } = createLogoutHarness({
                prevUser: user,
                newUser: user,
                kits: [kit],
            });

            mpInstance._Forwarders.initForwarders(
                {},
                mpInstance._APIClient.prepareForwardingStats
            );

            expect(mpInstance._Store.activeForwarders).toEqual([]);
            expect(mpInstance.Logger.error).toHaveBeenCalled();
        });

        describe('Heap kit logout isolation through core', () => {
            const HeapKit = require('../../kits/heap/src/forwarder');
            let originalHeap: any;
            let originalMParticle: any;

            function createMockHeap() {
                const calls: Array<{
                    identity: string | null;
                    properties: Dictionary;
                }> = [];
                const trackCalls: Array<{
                    identity: string | null;
                    name: string;
                    properties: Dictionary;
                }> = [];
                const identifyCalls: string[] = [];
                const mock: any = {
                    identity: null as string | null,
                    resetCount: 0,
                    calls,
                    trackCalls,
                    identifyCalls,
                    identify: jest.fn((id: string) => {
                        identifyCalls.push(id);
                        mock.identity = id;
                    }),
                    resetIdentity() {
                        mock.resetCount += 1;
                        mock.identity = null;
                    },
                    addUserProperties(properties: Dictionary) {
                        calls.push({
                            identity: mock.identity,
                            properties: { ...properties },
                        });
                    },
                    track: jest.fn((name: string, properties: Dictionary) => {
                        trackCalls.push({
                            identity: mock.identity,
                            name,
                            properties: properties ? { ...properties } : {},
                        });
                    }),
                };
                return mock;
            }

            function createHeapHarness(options: {
                prevUser: IMParticleUser;
                newUser: IMParticleUser;
                kits: ConfiguredKit[];
                activeForwarders?: ConfiguredKit[];
                isEnabled?: boolean;
                isEnabledForUserConsent?: (rules: any, user: any) => boolean;
                dataPlan?: KitBlockerDataPlan;
            }) {
                const harness = createLogoutHarness(options);
                (window as any).mParticle = harness.mpInstance;
                return harness;
            }

            function attachPublicSetUserAttribute(
                user: IMParticleUser,
                mpInstance: IMParticleWebSDKInstance
            ) {
                (user as any).setUserAttribute = (
                    key: string,
                    value: string
                ) => {
                    const attrs = user.getAllUserAttributes();
                    attrs[key] = value;
                    mpInstance._Forwarders.initForwarders(
                        mpInstance.Identity.getCurrentUser().getUserIdentities()
                            .userIdentities,
                        mpInstance._APIClient.prepareForwardingStats
                    );
                    mpInstance._Forwarders.handleForwarderUserAttributes(
                        'setUserAttribute',
                        key,
                        value
                    );
                };
            }

            function createConfiguredHeapKit(
                excludeAnonymousUser: boolean,
                instanceName?: string
            ) {
                const config: any = { kits: {} };
                HeapKit.register(config);
                const kit = new config.kits.Heap.constructor() as ConfiguredKit;
                (kit as any)._instanceName = instanceName;
                kit.id = 31;
                kit.settings = {
                    applicationId: 'test-app-id',
                    userIdentificationType: 'customerid',
                    forwardWebRequestsServerSide: 'False',
                };
                kit.excludeAnonymousUser = excludeAnonymousUser;
                kit.eventNameFilters = [];
                kit.eventTypeFilters = [];
                kit.attributeFilters = [];
                kit.screenNameFilters = [];
                kit.screenAttributeFilters = [];
                kit.userIdentityFilters = [];
                kit.userAttributeFilters = [];
                kit.filteringEventAttributeValue = null;
                kit.filteringUserAttributeValue = null;
                kit.filteringConsentRuleValues = null;
                kit.init(
                    kit.settings,
                    jest.fn(),
                    false,
                    null,
                    {},
                    [],
                    '1.0.0',
                    'test-app',
                    {},
                    'client-1'
                );
                kit.initialized = true;
                return kit;
            }

            beforeEach(() => {
                originalHeap = (window as any).heap;
                originalMParticle = (window as any).mParticle;
            });

            afterEach(() => {
                (window as any).heap = originalHeap;
                (window as any).mParticle = originalMParticle;
            });

            it('clears cached Heap attributes on logout when excludeAnonymousUser deactivates the kit before callbacks and reuses it on next login', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(true);

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUser = createMockUser('mpid-anon', false, {});
                const userB = createMockUser('mpid-b', true, {
                    [IdentityType.CustomerId]: 'user-b',
                });
                const { mpInstance, identity, setCurrentUser } =
                    createHeapHarness({
                        prevUser: userA,
                        newUser: anonUser,
                        kits: [heapKit],
                    });

                (heapKit as any).onUserIdentified(userA);
                mpInstance._Forwarders.handleForwarderUserAttributes(
                    'setUserAttribute',
                    'keyA',
                    'valA'
                );

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: {} },
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );

                // Heap must stay inactive for the anonymous user.
                expect(mpInstance._Store.activeForwarders).toEqual([]);
                expect(mockHeap.identity).toBeNull();
                expect(mockHeap.resetCount).toBe(1);

                mpInstance._Forwarders.handleForwarderUserAttributes(
                    'setUserAttribute',
                    'anonKey',
                    'anonVal'
                );
                expect(mockHeap.calls).toEqual([
                    { identity: 'user-a', properties: { keyA: 'valA' } },
                ]);

                // User B logs in: core reuses the initialized Heap kit.
                setCurrentUser(userB);
                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-b',
                            is_logged_in: true,
                            context: null,
                        },
                    },
                    'mpid-anon',
                    null,
                    { userIdentities: { customerid: 'user-b' } },
                    Constants.IdentityMethods.Login,
                    {},
                    false
                );

                expect(mpInstance._Store.activeForwarders).toEqual([heapKit]);
                expect(mockHeap.identity).toBe('user-b');

                mpInstance._Forwarders.handleForwarderUserAttributes(
                    'setUserAttribute',
                    'keyB',
                    'valB'
                );
                expect(mockHeap.calls).toEqual([
                    { identity: 'user-a', properties: { keyA: 'valA' } },
                    { identity: 'user-b', properties: { keyB: 'valB' } },
                ]);
            });

            it('isolates Heap identity and cache before onUserAlias can forward incoming attributes during logout', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const incomingUser = createMockUser('mpid-anon', false, {});
                const { mpInstance, identity } = createHeapHarness({
                    prevUser: userA,
                    newUser: incomingUser,
                    kits: [heapKit],
                });

                attachPublicSetUserAttribute(userA, mpInstance);
                attachPublicSetUserAttribute(incomingUser, mpInstance);

                (heapKit as any).onUserIdentified(userA);
                mpInstance._Forwarders.handleForwarderUserAttributes(
                    'setUserAttribute',
                    'keyA',
                    'valA'
                );

                let aliasSawIdentity: string | null = 'unset';
                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    {
                        userIdentities: {},
                        onUserAlias: (
                            previousUser: IMParticleUser,
                            newUser: IMParticleUser
                        ) => {
                            aliasSawIdentity = mockHeap.identity;
                            previousUser.setUserAttribute(
                                'departingKey',
                                'departingVal'
                            );
                            previousUser.setUserAttribute(
                                'sharedKey',
                                'departingShared'
                            );
                            newUser.setUserAttribute('aliasKey', 'aliasVal');
                            newUser.setUserAttribute(
                                'sharedKey',
                                'incomingShared'
                            );
                        },
                    } as any,
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );

                expect(aliasSawIdentity).toBeNull();
                expect(mockHeap.resetCount).toBe(1);
                expect(mpInstance._Store.activeForwarders).toEqual([heapKit]);

                // Only incomingUser's eligible attributes are replayed onto the reset profile; previousUser writes never leak.
                expect(mockHeap.calls).toEqual([
                    { identity: 'user-a', properties: { keyA: 'valA' } },
                    { identity: null, properties: { aliasKey: 'aliasVal' } },
                    {
                        identity: null,
                        properties: {
                            aliasKey: 'aliasVal',
                            sharedKey: 'incomingShared',
                        },
                    },
                ]);

                mpInstance._Forwarders.handleForwarderUserAttributes(
                    'setUserAttribute',
                    'afterKey',
                    'afterVal'
                );
                expect(mockHeap.calls).toEqual([
                    { identity: 'user-a', properties: { keyA: 'valA' } },
                    { identity: null, properties: { aliasKey: 'aliasVal' } },
                    {
                        identity: null,
                        properties: {
                            aliasKey: 'aliasVal',
                            sharedKey: 'incomingShared',
                        },
                    },
                    {
                        identity: null,
                        properties: {
                            aliasKey: 'aliasVal',
                            sharedKey: 'incomingShared',
                            afterKey: 'afterVal',
                        },
                    },
                ]);
            });

            it('holds custom and commerce events logged in onUserAlias until eligibility is confirmed and drops them when anonymous users are excluded', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(true);

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUser = createMockUser('mpid-anon', false, {});
                const { mpInstance, identity } = createHeapHarness({
                    prevUser: userA,
                    newUser: anonUser,
                    kits: [heapKit],
                });

                (heapKit as any).onUserIdentified(userA);

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    {
                        userIdentities: {},
                        onUserAlias: () => {
                            mpInstance._Forwarders.sendEventToForwarders({
                                EventDataType: MessageType.PageEvent,
                                EventName: 'Alias Custom Event',
                                EventAttributes: { source: 'alias' },
                            } as any);
                            mpInstance._Forwarders.sendEventToForwarders({
                                EventDataType: MessageType.Commerce,
                                EventCategory: 16,
                                EventName: 'eCommerce - Purchase',
                                EventAttributes: { order_id: 'ord-1' },
                                ProductAction: {
                                    ProductActionType: 7,
                                    ProductList: [
                                        {
                                            Name: 'Widget',
                                            Sku: 'SKU-1',
                                            Price: 10,
                                            Quantity: 1,
                                            TotalProductAmount: 10,
                                            Attributes: {},
                                        },
                                    ],
                                },
                            } as any);
                        },
                    } as any,
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );

                expect(mpInstance._Store.activeForwarders).toEqual([]);
                expect(mockHeap.track).not.toHaveBeenCalled();
                expect(mockHeap.trackCalls).toEqual([]);
            });

            it('replays custom and commerce events logged in onUserAlias once an eligible incoming user is confirmed', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUser = createMockUser('mpid-anon', false, {});
                const { mpInstance, identity } = createHeapHarness({
                    prevUser: userA,
                    newUser: anonUser,
                    kits: [heapKit],
                });

                (heapKit as any).onUserIdentified(userA);
                let tracksDuringAlias = -1;

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    {
                        userIdentities: {},
                        onUserAlias: () => {
                            mpInstance._Forwarders.sendEventToForwarders({
                                EventDataType: MessageType.PageEvent,
                                EventName: 'Eligible Alias Event',
                                EventAttributes: { source: 'alias' },
                            } as any);
                            tracksDuringAlias = mockHeap.trackCalls.length;
                        },
                    } as any,
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );

                expect(tracksDuringAlias).toBe(0);
                expect(mockHeap.trackCalls).toEqual([
                    {
                        identity: null,
                        name: 'Eligible Alias Event',
                        properties: { source: 'alias' },
                    },
                ]);
            });

            it('drops delayed departing-user events and purchases sent in onUserAlias while replaying matching incoming MPID ops', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUser = createMockUser('mpid-anon', false, {});
                const { mpInstance, identity } = createHeapHarness({
                    prevUser: userA,
                    newUser: anonUser,
                    kits: [heapKit],
                });

                (heapKit as any).onUserIdentified(userA);
                let tracksDuringAlias = -1;

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    {
                        userIdentities: {},
                        onUserAlias: () => {
                            mpInstance._Forwarders.sendEventToForwarders({
                                EventDataType: MessageType.PageEvent,
                                EventName: 'Delayed Departing Event',
                                EventAttributes: { from: 'a' },
                                MPID: 'mpid-a',
                            } as any);
                            mpInstance._Forwarders.sendEventToForwarders({
                                EventDataType: MessageType.Commerce,
                                EventCategory: 16,
                                EventName: 'eCommerce - Purchase',
                                EventAttributes: { order_id: 'ord-a' },
                                MPID: 'mpid-a',
                                ProductAction: {
                                    ProductActionType: 7,
                                    ProductList: [
                                        {
                                            Name: 'Widget A',
                                            Sku: 'SKU-A',
                                            Price: 10,
                                            Quantity: 1,
                                            TotalProductAmount: 10,
                                            Attributes: {},
                                        },
                                    ],
                                },
                            } as any);
                            mpInstance._Forwarders.sendEventToForwarders({
                                EventDataType: MessageType.PageEvent,
                                EventName: 'Incoming Anon Event',
                                EventAttributes: { from: 'anon' },
                                MPID: 'mpid-anon',
                            } as any);
                            mpInstance._Forwarders.sendEventToForwarders({
                                EventDataType: MessageType.Commerce,
                                EventCategory: 16,
                                EventName: 'eCommerce - Purchase',
                                EventAttributes: { order_id: 'ord-anon' },
                                MPID: 'mpid-anon',
                                ProductAction: {
                                    ProductActionType: 7,
                                    ProductList: [
                                        {
                                            Name: 'Widget Anon',
                                            Sku: 'SKU-ANON',
                                            Price: 20,
                                            Quantity: 1,
                                            TotalProductAmount: 20,
                                            Attributes: {},
                                        },
                                    ],
                                },
                            } as any);
                            tracksDuringAlias = mockHeap.trackCalls.length;
                        },
                    } as any,
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );

                expect(tracksDuringAlias).toBe(0);
                expect(mockHeap.identity).toBeNull();
                expect(mockHeap.trackCalls).toEqual([
                    {
                        identity: null,
                        name: 'Incoming Anon Event',
                        properties: { from: 'anon' },
                    },
                    {
                        identity: null,
                        name: 'Item',
                        properties: {
                            product_name: 'Widget Anon',
                            product_price: 20,
                            product_quantity: 1,
                            total_product_amount: 20,
                            product_id: 'SKU-ANON',
                        },
                    },
                    {
                        identity: null,
                        name: 'Product Action: Purchase',
                        properties: {
                            order_id: 'ord-anon',
                            skus: ['SKU-ANON'],
                        },
                    },
                ]);
            });

            it('rejects unsafe numeric 64-bit MPIDs during onUserAlias replay while comparing full-width strings and treating numeric 0 as unset', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const incomingUser = createMockUser(
                    '9007199254740992',
                    false,
                    {}
                );
                const { mpInstance, identity } = createHeapHarness({
                    prevUser: userA,
                    newUser: incomingUser,
                    kits: [heapKit],
                });

                (heapKit as any).onUserIdentified(userA);
                const unsafeNumericMpid = Math.pow(2, 53);

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: '9007199254740992',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    {
                        userIdentities: {},
                        onUserAlias: () => {
                            mpInstance._Forwarders.sendEventToForwarders({
                                EventDataType: MessageType.PageEvent,
                                EventName: 'Rounded Numeric Event',
                                EventAttributes: { ok: false },
                                MPID: unsafeNumericMpid,
                            } as any);
                            mpInstance._Forwarders.sendEventToForwarders({
                                EventDataType: MessageType.PageEvent,
                                EventName: 'String Mismatch Event',
                                EventAttributes: { ok: false },
                                MPID: '9007199254740993',
                            } as any);
                            mpInstance._Forwarders.sendEventToForwarders({
                                EventDataType: MessageType.PageEvent,
                                EventName: 'String Match Event',
                                EventAttributes: { ok: true },
                                MPID: '9007199254740992',
                            } as any);
                            mpInstance._Forwarders.sendEventToForwarders({
                                EventDataType: MessageType.PageEvent,
                                EventName: 'Numeric Zero Event',
                                EventAttributes: { ok: true },
                                MPID: 0,
                            } as any);
                        },
                    } as any,
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );

                expect(mockHeap.trackCalls).toEqual([
                    {
                        identity: null,
                        name: 'String Match Event',
                        properties: { ok: true },
                    },
                    {
                        identity: null,
                        name: 'Numeric Zero Event',
                        properties: { ok: true },
                    },
                ]);
            });

            it('forwards events for a user who logs in while Heap is consent-filtered out after logout and still drops stale MPIDs', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);
                const consentByMpid: Dictionary<boolean> = {
                    'mpid-a': true,
                    'mpid-anon': true,
                    'mpid-l': false,
                };

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUser = createMockUser('mpid-anon', false, {});
                const userL = createMockUser('mpid-l', true, {
                    customerid: 'user-l',
                });
                const { mpInstance, identity, setCurrentUser } =
                    createHeapHarness({
                        prevUser: userA,
                        newUser: anonUser,
                        kits: [heapKit],
                        isEnabledForUserConsent: (_rules, user) =>
                            consentByMpid[user ? user.getMPID() : ''] !== false,
                    });

                (heapKit as any).onUserIdentified(userA);
                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: {} } as any,
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );

                mpInstance._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Departing Queued Event',
                    MPID: 'mpid-a',
                } as any);
                expect(mockHeap.trackCalls).toEqual([]);

                const onUserIdentifiedSpy = jest.spyOn(
                    heapKit as any,
                    'onUserIdentified'
                );
                let aliasEventsDuringDeniedLogin = -1;
                (mpInstance._Persistence.swapCurrentUser as jest.Mock).mockImplementationOnce(
                    () => {
                        setCurrentUser(userL);
                    }
                );
                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-l',
                            is_logged_in: true,
                            context: null,
                        },
                    },
                    'mpid-anon',
                    null,
                    {
                        userIdentities: { customerid: 'user-l' },
                        onUserAlias: () => {
                            mpInstance._Forwarders.sendEventToForwarders({
                                EventDataType: MessageType.PageEvent,
                                EventName: 'Denied Login Alias Event',
                                MPID: 'mpid-l',
                            } as any);
                            aliasEventsDuringDeniedLogin =
                                mockHeap.trackCalls.length;
                        },
                    } as any,
                    Constants.IdentityMethods.Login,
                    {},
                    false
                );
                expect(aliasEventsDuringDeniedLogin).toBe(0);
                expect(mpInstance._Store.activeForwarders).toEqual([]);
                expect(onUserIdentifiedSpy).not.toHaveBeenCalled();

                consentByMpid['mpid-l'] = true;
                mpInstance._Forwarders.initForwarders(
                    userL.getUserIdentities().userIdentities,
                    mpInstance._APIClient.prepareForwardingStats
                );
                expect(mpInstance._Store.activeForwarders).toEqual([heapKit]);
                expect(onUserIdentifiedSpy).not.toHaveBeenCalled();

                mpInstance._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Stale Departing Event',
                    MPID: 'mpid-a',
                } as any);
                mpInstance._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Stale Signed Out Event',
                    MPID: 'mpid-anon',
                } as any);
                mpInstance._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Signed In Event',
                    EventAttributes: { from: 'l' },
                    MPID: 'mpid-l',
                } as any);
                mpInstance._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.Commerce,
                    EventCategory: 16,
                    EventName: 'eCommerce - Purchase',
                    EventAttributes: { order_id: 'ord-l' },
                    MPID: 'mpid-l',
                    ProductAction: {
                        ProductActionType: 7,
                        ProductList: [
                            {
                                Name: 'Widget L',
                                Sku: 'SKU-L',
                                Price: 30,
                                Quantity: 1,
                                TotalProductAmount: 30,
                                Attributes: {},
                            },
                        ],
                    },
                } as any);
                mpInstance._Forwarders.sendEventToForwarders({
                    EventDataType: 20,
                    EventName: 'Signed In Media',
                    EventAttributes: { from: 'l' },
                    MPID: 'mpid-l',
                } as any);

                expect(mockHeap.trackCalls).toEqual([
                    {
                        identity: null,
                        name: 'Signed In Event',
                        properties: { from: 'l' },
                    },
                    {
                        identity: null,
                        name: 'Item',
                        properties: {
                            product_name: 'Widget L',
                            product_price: 30,
                            product_quantity: 1,
                            total_product_amount: 30,
                            product_id: 'SKU-L',
                        },
                    },
                    {
                        identity: null,
                        name: 'Product Action: Purchase',
                        properties: {
                            order_id: 'ord-l',
                            skus: ['SKU-L'],
                        },
                    },
                    {
                        identity: null,
                        name: 'Signed In Media',
                        properties: { from: 'l' },
                    },
                ]);
            });

            it('resets Heap bound to a prior post-logout user before forwarding after a consent-filtered account switch', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);
                const consentByMpid: Dictionary<boolean> = {
                    'mpid-a': true,
                    'mpid-anon': true,
                    'mpid-b': true,
                    'mpid-c': false,
                };

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUser = createMockUser('mpid-anon', false, {});
                const userB = createMockUser('mpid-b', true, {
                    [IdentityType.CustomerId]: 'user-b',
                });
                const userC = createMockUser('mpid-c', true, {
                    customerid: 'user-c',
                });
                const { mpInstance, identity, setCurrentUser } =
                    createHeapHarness({
                        prevUser: userA,
                        newUser: anonUser,
                        kits: [heapKit],
                        isEnabledForUserConsent: (_rules, user) =>
                            consentByMpid[user ? user.getMPID() : ''] !== false,
                    });

                (heapKit as any).onUserIdentified(userA);
                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: {} } as any,
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );

                (mpInstance._Persistence.swapCurrentUser as jest.Mock).mockImplementationOnce(
                    () => {
                        setCurrentUser(userB);
                    }
                );
                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-b',
                            is_logged_in: true,
                            context: null,
                        },
                    },
                    'mpid-anon',
                    null,
                    { userIdentities: { customerid: 'user-b' } } as any,
                    Constants.IdentityMethods.Login,
                    {},
                    false
                );
                expect(mockHeap.identity).toBe('user-b');
                const resetsBeforeSwitch = mockHeap.resetCount;

                (mpInstance._Persistence.swapCurrentUser as jest.Mock).mockImplementationOnce(
                    () => {
                        setCurrentUser(userC);
                    }
                );
                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-c',
                            is_logged_in: true,
                            context: null,
                        },
                    },
                    'mpid-b',
                    null,
                    { userIdentities: { customerid: 'user-c' } } as any,
                    Constants.IdentityMethods.Login,
                    {},
                    false
                );
                expect(mpInstance._Store.activeForwarders).toEqual([]);

                consentByMpid['mpid-c'] = true;
                mpInstance._Forwarders.initForwarders(
                    userC.getUserIdentities().userIdentities,
                    mpInstance._APIClient.prepareForwardingStats
                );
                expect(mpInstance._Store.activeForwarders).toEqual([heapKit]);

                mpInstance._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'User C Event',
                    MPID: 'mpid-c',
                } as any);
                expect(mockHeap.resetCount).toBe(resetsBeforeSwitch + 1);
                expect(mockHeap.identity).toBeNull();
                expect(mockHeap.trackCalls).toEqual([
                    {
                        identity: null,
                        name: 'User C Event',
                        properties: {},
                    },
                ]);
            });

            it('does not reset shared Heap or misattribute events when a reactivated instance sees a stale event while another instance owns Heap', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const heapKitA = createConfiguredHeapKit(false);
                const heapKitB = createConfiguredHeapKit(false);
                const consentByMpid: Dictionary<boolean> = {
                    'mpid-a': true,
                    'mpid-anon': true,
                    'mpid-l': false,
                };

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUser = createMockUser('mpid-anon', false, {});
                const userL = createMockUser('mpid-l', true, {
                    customerid: 'user-l',
                });
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'user-b',
                });
                const {
                    mpInstance: mpInstanceA,
                    identity: identityA,
                    setCurrentUser: setCurrentUserA,
                } = createHeapHarness({
                    prevUser: userA,
                    newUser: anonUser,
                    kits: [heapKitA],
                    isEnabledForUserConsent: (_rules, user) =>
                        consentByMpid[user ? user.getMPID() : ''] !== false,
                });
                const mpInstanceB: any = {
                    _instanceName: 'second',
                    _Store: {
                        isEnabled: true,
                        mpid: 'mpid-b',
                        isLoggedIn: true,
                        configuredForwarders: [heapKitB],
                        activeForwarders: [heapKitB],
                    },
                    Identity: {
                        getCurrentUser: () => userB,
                    },
                };
                (mpInstanceA as any)._instanceName = 'default_instance';
                (mpInstanceA as any)._instances = {
                    default_instance: mpInstanceA,
                    second: mpInstanceB,
                };
                (window as any).mParticle = mpInstanceA;

                (heapKitA as any).onUserIdentified(userA);
                identityA.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: {} } as any,
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );
                const resetsAfterLogout = mockHeap.resetCount;

                (mpInstanceA._Persistence.swapCurrentUser as jest.Mock).mockImplementationOnce(
                    () => {
                        setCurrentUserA(userL);
                    }
                );
                identityA.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-l',
                            is_logged_in: true,
                            context: null,
                        },
                    },
                    'mpid-anon',
                    null,
                    { userIdentities: { customerid: 'user-l' } } as any,
                    Constants.IdentityMethods.Login,
                    {},
                    false
                );
                expect(mpInstanceA._Store.activeForwarders).toEqual([]);

                (heapKitB as any).onUserIdentified(userB);
                expect(mockHeap.identity).toBe('user-b');
                mockHeap.trackCalls.length = 0;

                consentByMpid['mpid-l'] = true;
                mpInstanceA._Forwarders.initForwarders(
                    userL.getUserIdentities().userIdentities,
                    mpInstanceA._APIClient.prepareForwardingStats
                );
                expect(mpInstanceA._Store.activeForwarders).toEqual([heapKitA]);

                mpInstanceA._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Stale Departing Event',
                    MPID: 'mpid-a',
                } as any);
                mpInstanceA._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Prior Anon Event While B Owns Heap',
                    MPID: 'mpid-anon',
                } as any);
                mpInstanceA._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'No MPID Event While B Owns Heap',
                } as any);
                mpInstanceA._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Instance A Event While B Owns Heap',
                    MPID: 'mpid-l',
                } as any);

                expect(mockHeap.resetCount).toBe(resetsAfterLogout);
                expect(mockHeap.identity).toBe('user-b');
                expect(mockHeap.trackCalls).toEqual([]);
                expect((heapKitA as any).common.forwardingSuspended).toBe(
                    false
                );
                expect((heapKitA as any).common.sharedResetDeferred).toBe(true);

                mockHeap.calls.length = 0;
                attachPublicSetUserAttribute(userL, mpInstanceA);
                (userL as any).setUserAttribute('tier', 'gold');
                expect(mockHeap.calls).toEqual([]);
                expect(mockHeap.identifyCalls).toEqual(['user-a', 'user-b']);
                expect(mockHeap.identity).toBe('user-b');
                expect((heapKitA as any).common.forwardingSuspended).toBe(
                    false
                );

                (heapKitB as any).process({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Sibling Event',
                    EventAttributes: { from: 'instance-b' },
                });
                expect(mockHeap.trackCalls).toEqual([
                    {
                        identity: 'user-b',
                        name: 'Sibling Event',
                        properties: { from: 'instance-b' },
                    },
                ]);

                mpInstanceB._Store.activeForwarders = [];
                mpInstanceA._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Instance A Event After B Stops',
                    MPID: 'mpid-l',
                } as any);
                expect(mockHeap.resetCount).toBe(resetsAfterLogout + 1);
                expect(mockHeap.identity).toBeNull();
                expect((heapKitA as any).common.forwardingSuspended).toBe(
                    false
                );
                expect(mockHeap.trackCalls).toEqual([
                    {
                        identity: 'user-b',
                        name: 'Sibling Event',
                        properties: { from: 'instance-b' },
                    },
                    {
                        identity: null,
                        name: 'Instance A Event After B Stops',
                        properties: {},
                    },
                ]);
            });

            it('forwards reactivated instance events after the owning sibling instance logs out and resets shared Heap', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const heapKitA = createConfiguredHeapKit(false);
                const heapKitB = createConfiguredHeapKit(false);
                const consentByMpid: Dictionary<boolean> = {
                    'mpid-a': true,
                    'mpid-anon': true,
                    'mpid-l': false,
                };

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUser = createMockUser('mpid-anon', false, {});
                const userL = createMockUser('mpid-l', true, {
                    customerid: 'user-l',
                });
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'user-b',
                });
                const anonUserB = createMockUser('mpid-anon-b', false, {});
                const {
                    mpInstance: mpInstanceA,
                    identity: identityA,
                    setCurrentUser: setCurrentUserA,
                } = createHeapHarness({
                    prevUser: userA,
                    newUser: anonUser,
                    kits: [heapKitA],
                    isEnabledForUserConsent: (_rules, user) =>
                        consentByMpid[user ? user.getMPID() : ''] !== false,
                });
                const {
                    mpInstance: mpInstanceB,
                    identity: identityB,
                } = createLogoutHarness({
                    prevUser: userB,
                    newUser: anonUserB,
                    kits: [heapKitB],
                });
                (mpInstanceA as any)._instanceName = 'default_instance';
                (mpInstanceB as any)._instanceName = 'second';
                (mpInstanceA as any)._instances = {
                    default_instance: mpInstanceA,
                    second: mpInstanceB,
                };
                (window as any).mParticle = mpInstanceA;

                (heapKitA as any).onUserIdentified(userA);
                identityA.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: {} } as any,
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );
                const resetsAfterLogout = mockHeap.resetCount;

                (mpInstanceA._Persistence.swapCurrentUser as jest.Mock).mockImplementationOnce(
                    () => {
                        setCurrentUserA(userL);
                    }
                );
                identityA.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-l',
                            is_logged_in: true,
                            context: null,
                        },
                    },
                    'mpid-anon',
                    null,
                    { userIdentities: { customerid: 'user-l' } } as any,
                    Constants.IdentityMethods.Login,
                    {},
                    false
                );

                (heapKitB as any).onUserIdentified(userB);
                expect(mockHeap.identity).toBe('user-b');
                mockHeap.trackCalls.length = 0;

                consentByMpid['mpid-l'] = true;
                mpInstanceA._Forwarders.initForwarders(
                    userL.getUserIdentities().userIdentities,
                    mpInstanceA._APIClient.prepareForwardingStats
                );
                mpInstanceA._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Stale Departing Event',
                    MPID: 'mpid-a',
                } as any);
                expect(mockHeap.resetCount).toBe(resetsAfterLogout);
                expect(mockHeap.identity).toBe('user-b');
                expect((heapKitA as any).common.forwardingSuspended).toBe(
                    false
                );

                identityB.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon-b',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-b',
                    null,
                    { userIdentities: {} } as any,
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );
                expect(mockHeap.resetCount).toBe(resetsAfterLogout + 1);
                expect(mockHeap.identity).toBeNull();

                mpInstanceA._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Instance A Event 1 After B Logout',
                    MPID: 'mpid-l',
                } as any);
                mpInstanceA._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Instance A Event 2 After B Logout',
                    MPID: 'mpid-l',
                } as any);
                mpInstanceA._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Instance A Event 3 After B Logout',
                    MPID: 'mpid-l',
                } as any);

                expect((heapKitA as any).common.forwardingSuspended).toBe(
                    false
                );
                expect((heapKitA as any).common.sharedResetDeferred).toBe(
                    false
                );
                expect(mockHeap.resetCount).toBe(resetsAfterLogout + 1);
                expect(mockHeap.trackCalls).toEqual([
                    {
                        identity: null,
                        name: 'Instance A Event 1 After B Logout',
                        properties: {},
                    },
                    {
                        identity: null,
                        name: 'Instance A Event 2 After B Logout',
                        properties: {},
                    },
                    {
                        identity: null,
                        name: 'Instance A Event 3 After B Logout',
                        properties: {},
                    },
                ]);
            });

            it('keeps sibling identity on deferred logout and resets on no-ID identity callback once sibling stops', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const heapKitA = createConfiguredHeapKit(false);
                const heapKitB = createConfiguredHeapKit(false);
                const consentByMpid: Dictionary<boolean> = {
                    'mpid-a': true,
                    'mpid-anon': true,
                    'mpid-l': false,
                };

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUser = createMockUser('mpid-anon', false, {});
                const userL = createMockUser('mpid-l', true, {
                    customerid: 'user-l',
                });
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'user-b',
                });
                const noIdUser = createMockUser('mpid-noid', false, {});
                const {
                    mpInstance: mpInstanceA,
                    identity: identityA,
                    setCurrentUser: setCurrentUserA,
                } = createHeapHarness({
                    prevUser: userA,
                    newUser: anonUser,
                    kits: [heapKitA],
                    isEnabledForUserConsent: (_rules, user) =>
                        consentByMpid[user ? user.getMPID() : ''] !== false,
                });
                const mpInstanceB: any = {
                    _instanceName: 'second',
                    _Store: {
                        isEnabled: true,
                        mpid: 'mpid-b',
                        isLoggedIn: true,
                        configuredForwarders: [heapKitB],
                        activeForwarders: [heapKitB],
                    },
                    Identity: {
                        getCurrentUser: () => userB,
                    },
                };
                (mpInstanceA as any)._instanceName = 'default_instance';
                (mpInstanceA as any)._instances = {
                    default_instance: mpInstanceA,
                    second: mpInstanceB,
                };
                (window as any).mParticle = mpInstanceA;

                (heapKitA as any).onUserIdentified(userA);
                identityA.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: {} } as any,
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );
                const resetsAfterLogout = mockHeap.resetCount;

                (mpInstanceA._Persistence.swapCurrentUser as jest.Mock).mockImplementationOnce(
                    () => {
                        setCurrentUserA(userL);
                    }
                );
                identityA.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-l',
                            is_logged_in: true,
                            context: null,
                        },
                    },
                    'mpid-anon',
                    null,
                    { userIdentities: { customerid: 'user-l' } } as any,
                    Constants.IdentityMethods.Login,
                    {},
                    false
                );

                (heapKitB as any).onUserIdentified(userB);
                consentByMpid['mpid-l'] = true;
                mpInstanceA._Forwarders.initForwarders(
                    userL.getUserIdentities().userIdentities,
                    mpInstanceA._APIClient.prepareForwardingStats
                );
                mpInstanceA._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Stale Departing Event',
                    MPID: 'mpid-a',
                } as any);
                expect((heapKitA as any).common.sharedResetDeferred).toBe(true);
                expect(mockHeap.identity).toBe('user-b');
                expect(mockHeap.resetCount).toBe(resetsAfterLogout);

                expect(
                    (heapKitA as any)._lt(0, mpInstanceA._Store)
                ).toBe(true);
                expect(mockHeap.resetCount).toBe(resetsAfterLogout);
                expect(mockHeap.identity).toBe('user-b');

                (heapKitA as any)._lt(1, mpInstanceA._Store);
                (heapKitA as any)._lt(2, mpInstanceA._Store);
                expect((heapKitA as any).common.forwardingSuspended).toBe(
                    false
                );
                expect((heapKitA as any).common.sharedResetDeferred).toBe(true);
                mpInstanceB._Store.activeForwarders = [];
                (heapKitA as any).onUserIdentified(noIdUser);
                expect(mockHeap.resetCount).toBe(resetsAfterLogout + 1);
                expect(mockHeap.identity).toBeNull();
                expect((heapKitA as any).common.sharedResetDeferred).toBe(
                    false
                );
            });

            it('resumes forwarding after a full logout during shared Heap deferral once the sibling logs out', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const heapKitA = createConfiguredHeapKit(false);
                const heapKitB = createConfiguredHeapKit(false);
                const consentByMpid: Dictionary<boolean> = {
                    'mpid-a': true,
                    'mpid-anon': true,
                    'mpid-l': false,
                    'mpid-post-logout': true,
                };

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUser = createMockUser('mpid-anon', false, {});
                const userL = createMockUser('mpid-l', true, {
                    customerid: 'user-l',
                });
                const postLogoutAnon = createMockUser(
                    'mpid-post-logout',
                    false,
                    {}
                );
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'user-b',
                });
                const anonUserB = createMockUser('mpid-anon-b', false, {});
                const {
                    mpInstance: mpInstanceA,
                    identity: identityA,
                    setCurrentUser: setCurrentUserA,
                } = createHeapHarness({
                    prevUser: userA,
                    newUser: anonUser,
                    kits: [heapKitA],
                    isEnabledForUserConsent: (_rules, user) =>
                        consentByMpid[user ? user.getMPID() : ''] !== false,
                });
                const {
                    mpInstance: mpInstanceB,
                    identity: identityB,
                } = createLogoutHarness({
                    prevUser: userB,
                    newUser: anonUserB,
                    kits: [heapKitB],
                });
                (mpInstanceA as any)._instanceName = 'default_instance';
                (mpInstanceB as any)._instanceName = 'second';
                (mpInstanceA as any)._instances = {
                    default_instance: mpInstanceA,
                    second: mpInstanceB,
                };
                (window as any).mParticle = mpInstanceA;

                (heapKitA as any).onUserIdentified(userA);
                identityA.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: {} } as any,
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );
                const resetsAfterInitialLogout = mockHeap.resetCount;

                (mpInstanceA._Persistence.swapCurrentUser as jest.Mock).mockImplementationOnce(
                    () => {
                        setCurrentUserA(userL);
                    }
                );
                identityA.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-l',
                            is_logged_in: true,
                            context: null,
                        },
                    },
                    'mpid-anon',
                    null,
                    { userIdentities: { customerid: 'user-l' } } as any,
                    Constants.IdentityMethods.Login,
                    {},
                    false
                );

                (heapKitB as any).onUserIdentified(userB);
                consentByMpid['mpid-l'] = true;
                mpInstanceA._Forwarders.initForwarders(
                    userL.getUserIdentities().userIdentities,
                    mpInstanceA._APIClient.prepareForwardingStats
                );
                mpInstanceA._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Stale Departing Event',
                    MPID: 'mpid-a',
                } as any);
                expect((heapKitA as any).common.sharedResetDeferred).toBe(true);
                expect(mockHeap.identity).toBe('user-b');
                mockHeap.trackCalls.length = 0;

                (mpInstanceA._Persistence.swapCurrentUser as jest.Mock).mockImplementationOnce(
                    () => {
                        setCurrentUserA(postLogoutAnon);
                    }
                );
                identityA.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-post-logout',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-l',
                    null,
                    { userIdentities: {} } as any,
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );
                expect(mockHeap.resetCount).toBe(resetsAfterInitialLogout);
                expect(mockHeap.identity).toBe('user-b');
                expect((heapKitA as any).common.forwardingSuspended).toBe(
                    false
                );
                expect((heapKitA as any).common.sharedResetDeferred).toBe(true);

                mpInstanceA._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Dropped While B Owns Heap',
                    MPID: 'mpid-post-logout',
                } as any);
                expect(mockHeap.trackCalls).toEqual([]);
                expect(mockHeap.identity).toBe('user-b');

                mockHeap.calls.length = 0;
                (heapKitA as any).setUserAttribute('postLogoutKey', 'val');
                (heapKitA as any).removeUserAttribute('postLogoutKey');
                expect(mockHeap.calls).toEqual([]);
                expect(mockHeap.identity).toBe('user-b');

                identityB.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon-b',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-b',
                    null,
                    { userIdentities: {} } as any,
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );
                expect(mockHeap.resetCount).toBe(resetsAfterInitialLogout + 1);
                expect(mockHeap.identity).toBeNull();

                mockHeap.calls.length = 0;
                const setAfterResetResult = (heapKitA as any).setUserAttribute(
                    'afterResetKey',
                    'ok'
                );
                const removeAfterResetResult = (heapKitA as any).removeUserAttribute(
                    'afterResetKey'
                );
                expect(setAfterResetResult).toContain(
                    'Successfully set user attribute'
                );
                expect(removeAfterResetResult).toContain(
                    'Successfully removed user attribute'
                );
                expect(mockHeap.calls).toEqual([
                    { identity: null, properties: { afterResetKey: 'ok' } },
                    { identity: null, properties: {} },
                ]);

                mpInstanceA._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Resumed After B Logout',
                    MPID: 'mpid-post-logout',
                } as any);
                expect((heapKitA as any).common.forwardingSuspended).toBe(
                    false
                );
                expect((heapKitA as any).common.sharedResetDeferred).toBe(
                    false
                );
                expect(mockHeap.trackCalls).toEqual([
                    {
                        identity: null,
                        name: 'Resumed After B Logout',
                        properties: {},
                    },
                ]);
            });

            it('drops late signed-out events when a user without consent signs in during shared Heap deferral', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const heapKitA = createConfiguredHeapKit(false);
                const heapKitB = createConfiguredHeapKit(false);
                const consentByMpid: Dictionary<boolean> = {
                    'mpid-a': true,
                    'mpid-anon': true,
                    'mpid-l': false,
                    'mpid-post-logout': true,
                    'mpid-no-consent': false,
                };

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUser = createMockUser('mpid-anon', false, {});
                const userL = createMockUser('mpid-l', true, {
                    customerid: 'user-l',
                });
                const postLogoutAnon = createMockUser(
                    'mpid-post-logout',
                    false,
                    {}
                );
                const noConsentUser = createMockUser('mpid-no-consent', true, {
                    customerid: 'user-no-consent',
                });
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'user-b',
                });
                const anonUserB = createMockUser('mpid-anon-b', false, {});
                const {
                    mpInstance: mpInstanceA,
                    identity: identityA,
                    setCurrentUser: setCurrentUserA,
                } = createHeapHarness({
                    prevUser: userA,
                    newUser: anonUser,
                    kits: [heapKitA],
                    isEnabledForUserConsent: (_rules, user) =>
                        consentByMpid[user ? user.getMPID() : ''] !== false,
                });
                const { mpInstance: mpInstanceB } = createLogoutHarness({
                    prevUser: userB,
                    newUser: anonUserB,
                    kits: [heapKitB],
                });
                (mpInstanceA as any)._instanceName = 'default_instance';
                (mpInstanceB as any)._instanceName = 'second';
                (mpInstanceA as any)._instances = {
                    default_instance: mpInstanceA,
                    second: mpInstanceB,
                };
                (window as any).mParticle = mpInstanceA;

                (heapKitA as any).onUserIdentified(userA);
                identityA.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: {} } as any,
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );

                (mpInstanceA._Persistence.swapCurrentUser as jest.Mock).mockImplementationOnce(
                    () => {
                        setCurrentUserA(userL);
                    }
                );
                identityA.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-l',
                            is_logged_in: true,
                            context: null,
                        },
                    },
                    'mpid-anon',
                    null,
                    { userIdentities: { customerid: 'user-l' } } as any,
                    Constants.IdentityMethods.Login,
                    {},
                    false
                );

                (heapKitB as any).onUserIdentified(userB);
                consentByMpid['mpid-l'] = true;
                mpInstanceA._Forwarders.initForwarders(
                    userL.getUserIdentities().userIdentities,
                    mpInstanceA._APIClient.prepareForwardingStats
                );
                mpInstanceA._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Stale Departing Event',
                    MPID: 'mpid-a',
                } as any);

                (mpInstanceA._Persistence.swapCurrentUser as jest.Mock).mockImplementationOnce(
                    () => {
                        setCurrentUserA(postLogoutAnon);
                    }
                );
                identityA.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-post-logout',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-l',
                    null,
                    { userIdentities: {} } as any,
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );
                expect((heapKitA as any).common.sharedResetDeferred).toBe(true);
                expect(mockHeap.identity).toBe('user-b');
                mockHeap.trackCalls.length = 0;

                (mpInstanceA._Persistence.swapCurrentUser as jest.Mock).mockImplementationOnce(
                    () => {
                        setCurrentUserA(noConsentUser);
                    }
                );
                identityA.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-no-consent',
                            is_logged_in: true,
                            context: null,
                        },
                    },
                    'mpid-post-logout',
                    null,
                    {
                        userIdentities: { customerid: 'user-no-consent' },
                        onUserAlias: () => {
                            mpInstanceA._Forwarders.sendEventToForwarders({
                                EventDataType: MessageType.PageEvent,
                                EventName: 'Late Signed-Out Event During Alias',
                                MPID: 'mpid-post-logout',
                            } as any);
                        },
                    } as any,
                    Constants.IdentityMethods.Login,
                    {},
                    false
                );

                expect(mpInstanceA._Store.activeForwarders).toEqual([]);
                (heapKitA as any).process({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Late Signed-Out Event While Inactive',
                    MPID: 'mpid-post-logout',
                } as any);

                expect((heapKitA as any).common.sharedResetDeferred).toBe(true);
                expect(mockHeap.trackCalls).toEqual([]);
                expect(mockHeap.identity).toBe('user-b');
            });

            it('blocks user attribute updates while shared reset is deferred even after the sibling kit is deactivated', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const heapKitA = createConfiguredHeapKit(false);
                const heapKitB = createConfiguredHeapKit(false);
                const consentByMpid: Dictionary<boolean> = {
                    'mpid-a': true,
                    'mpid-anon': true,
                    'mpid-l': false,
                    'mpid-post-logout': true,
                };

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUser = createMockUser('mpid-anon', false, {});
                const userL = createMockUser('mpid-l', true, {
                    customerid: 'user-l',
                });
                const postLogoutAnon = createMockUser(
                    'mpid-post-logout',
                    false,
                    {}
                );
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'user-b',
                });
                const anonUserB = createMockUser('mpid-anon-b', false, {});
                const {
                    mpInstance: mpInstanceA,
                    identity: identityA,
                    setCurrentUser: setCurrentUserA,
                } = createHeapHarness({
                    prevUser: userA,
                    newUser: anonUser,
                    kits: [heapKitA],
                    isEnabledForUserConsent: (_rules, user) =>
                        consentByMpid[user ? user.getMPID() : ''] !== false,
                });
                const { mpInstance: mpInstanceB } = createLogoutHarness({
                    prevUser: userB,
                    newUser: anonUserB,
                    kits: [heapKitB],
                });
                (mpInstanceA as any)._instanceName = 'default_instance';
                (mpInstanceB as any)._instanceName = 'second';
                (mpInstanceA as any)._instances = {
                    default_instance: mpInstanceA,
                    second: mpInstanceB,
                };
                (window as any).mParticle = mpInstanceA;

                (heapKitA as any).onUserIdentified(userA);
                identityA.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: {} } as any,
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );
                const resetsAfterInitialLogout = mockHeap.resetCount;

                (mpInstanceA._Persistence.swapCurrentUser as jest.Mock).mockImplementationOnce(
                    () => {
                        setCurrentUserA(userL);
                    }
                );
                identityA.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-l',
                            is_logged_in: true,
                            context: null,
                        },
                    },
                    'mpid-anon',
                    null,
                    { userIdentities: { customerid: 'user-l' } } as any,
                    Constants.IdentityMethods.Login,
                    {},
                    false
                );

                (heapKitB as any).onUserIdentified(userB);
                consentByMpid['mpid-l'] = true;
                mpInstanceA._Forwarders.initForwarders(
                    userL.getUserIdentities().userIdentities,
                    mpInstanceA._APIClient.prepareForwardingStats
                );
                mpInstanceA._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Stale Departing Event',
                    MPID: 'mpid-a',
                } as any);

                (mpInstanceA._Persistence.swapCurrentUser as jest.Mock).mockImplementationOnce(
                    () => {
                        setCurrentUserA(postLogoutAnon);
                    }
                );
                identityA.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-post-logout',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-l',
                    null,
                    { userIdentities: {} } as any,
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );
                expect((heapKitA as any).common.sharedResetDeferred).toBe(true);
                expect(mockHeap.identity).toBe('user-b');

                mpInstanceB._Store.activeForwarders = [];
                (heapKitA as any).common.userAttributes = { existing: 'yes' };
                mockHeap.calls.length = 0;

                const setResult = (heapKitA as any).setUserAttribute(
                    'postLogoutKey',
                    'val'
                );
                const removeResult = (heapKitA as any).removeUserAttribute(
                    'existing'
                );
                expect(setResult).toContain(
                    'Heap forwarding suspended until identity is reset'
                );
                expect(removeResult).toContain(
                    'Heap forwarding suspended until identity is reset'
                );
                expect((heapKitA as any).common.userAttributes).toEqual({
                    existing: 'yes',
                });
                expect(mockHeap.calls).toEqual([]);
                expect(mockHeap.identity).toBe('user-b');

                mpInstanceA._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Resumed After Deferred Reset',
                    MPID: 'mpid-post-logout',
                } as any);
                expect(mockHeap.resetCount).toBe(resetsAfterInitialLogout + 1);
                expect(mockHeap.identity).toBeNull();
                expect((heapKitA as any).common.sharedResetDeferred).toBe(
                    false
                );
            });

            it('resets shared Heap before forwarding deferred events and purchases after sibling deactivation without a working getIdentity', () => {
                const modes: Array<'missing' | 'undefined' | 'throws'> = [
                    'missing',
                    'undefined',
                    'throws',
                ];
                modes.forEach((mode) => {
                    const mockHeap = createMockHeap();
                    (window as any).heap = mockHeap;
                    const heapKitA = createConfiguredHeapKit(false);
                    const heapKitB = createConfiguredHeapKit(false);
                    const consentByMpid: Dictionary<boolean> = {
                        'mpid-a': true,
                        'mpid-anon': true,
                        'mpid-l': false,
                        'mpid-post-logout': true,
                    };

                    const userA = createMockUser('mpid-a', true, {
                        customerid: 'user-a',
                    });
                    const anonUser = createMockUser('mpid-anon', false, {});
                    const userL = createMockUser('mpid-l', true, {
                        customerid: 'user-l',
                    });
                    const postLogoutAnon = createMockUser(
                        'mpid-post-logout',
                        false,
                        {}
                    );
                    const userB = createMockUser('mpid-b', true, {
                        customerid: 'user-b',
                    });
                    const anonUserB = createMockUser('mpid-anon-b', false, {});
                    const {
                        mpInstance: mpInstanceA,
                        identity: identityA,
                        setCurrentUser: setCurrentUserA,
                    } = createHeapHarness({
                        prevUser: userA,
                        newUser: anonUser,
                        kits: [heapKitA],
                        isEnabledForUserConsent: (_rules, user) =>
                            consentByMpid[user ? user.getMPID() : ''] !== false,
                    });
                    const { mpInstance: mpInstanceB } = createLogoutHarness({
                        prevUser: userB,
                        newUser: anonUserB,
                        kits: [heapKitB],
                    });
                    (mpInstanceA as any)._instanceName = 'default_instance';
                    (mpInstanceB as any)._instanceName = 'second';
                    (mpInstanceA as any)._instances = {
                        default_instance: mpInstanceA,
                        second: mpInstanceB,
                    };
                    (window as any).mParticle = mpInstanceA;

                    (heapKitA as any).onUserIdentified(userA);
                    identityA.parseIdentityResponse(
                        {
                            status: 200,
                            responseText: {
                                mpid: 'mpid-anon',
                                is_logged_in: false,
                                context: null,
                            },
                        },
                        'mpid-a',
                        null,
                        { userIdentities: {} } as any,
                        Constants.IdentityMethods.Logout,
                        {},
                        false
                    );
                    const resetsAfterInitialLogout = mockHeap.resetCount;

                    (mpInstanceA._Persistence
                        .swapCurrentUser as jest.Mock).mockImplementationOnce(
                        () => {
                            setCurrentUserA(userL);
                        }
                    );
                    identityA.parseIdentityResponse(
                        {
                            status: 200,
                            responseText: {
                                mpid: 'mpid-l',
                                is_logged_in: true,
                                context: null,
                            },
                        },
                        'mpid-anon',
                        null,
                        { userIdentities: { customerid: 'user-l' } } as any,
                        Constants.IdentityMethods.Login,
                        {},
                        false
                    );

                    (heapKitB as any).onUserIdentified(userB);
                    consentByMpid['mpid-l'] = true;
                    mpInstanceA._Forwarders.initForwarders(
                        userL.getUserIdentities().userIdentities,
                        mpInstanceA._APIClient.prepareForwardingStats
                    );
                    mpInstanceA._Forwarders.sendEventToForwarders({
                        EventDataType: MessageType.PageEvent,
                        EventName: 'Stale Departing Event',
                        MPID: 'mpid-a',
                    } as any);

                    (mpInstanceA._Persistence
                        .swapCurrentUser as jest.Mock).mockImplementationOnce(
                        () => {
                            setCurrentUserA(postLogoutAnon);
                        }
                    );
                    identityA.parseIdentityResponse(
                        {
                            status: 200,
                            responseText: {
                                mpid: 'mpid-post-logout',
                                is_logged_in: false,
                                context: null,
                            },
                        },
                        'mpid-l',
                        null,
                        { userIdentities: {} } as any,
                        Constants.IdentityMethods.Logout,
                        {},
                        false
                    );
                    expect((heapKitA as any).common.sharedResetDeferred).toBe(
                        true
                    );
                    expect(mockHeap.identity).toBe('user-b');

                    if (mode === 'undefined') {
                        mockHeap.getIdentity = () => undefined;
                    } else if (mode === 'throws') {
                        mockHeap.getIdentity = () => {
                            throw new Error('getIdentity unavailable');
                        };
                    } else {
                        delete mockHeap.getIdentity;
                    }

                    mpInstanceB._Store.activeForwarders = [];
                    mockHeap.trackCalls.length = 0;

                    const origReset = mockHeap.resetIdentity;
                    mockHeap.resetIdentity = () => {
                        throw new Error('reset failed');
                    };
                    mpInstanceA._Forwarders.sendEventToForwarders({
                        EventDataType: MessageType.PageEvent,
                        EventName: 'Deferred Event During Reset Failure',
                        MPID: 'mpid-post-logout',
                    } as any);
                    mpInstanceA._Forwarders.sendEventToForwarders({
                        EventDataType: MessageType.Commerce,
                        EventCategory: 16,
                        EventName: 'eCommerce - Purchase',
                        MPID: 'mpid-post-logout',
                        ProductAction: {
                            ProductActionType: 7,
                            ProductList: [
                                {
                                    Name: 'Widget',
                                    Sku: 'SKU-1',
                                    Price: 10,
                                    Quantity: 1,
                                    TotalProductAmount: 10,
                                    Attributes: {},
                                },
                            ],
                        },
                    } as any);
                    expect(mockHeap.trackCalls).toEqual([]);
                    expect(mockHeap.identity).toBe('user-b');
                    expect((heapKitA as any).common.sharedResetDeferred).toBe(
                        true
                    );

                    mockHeap.resetIdentity = origReset;
                    mpInstanceA._Forwarders.sendEventToForwarders({
                        EventDataType: MessageType.PageEvent,
                        EventName: 'Deferred Event After Reset',
                        MPID: 'mpid-post-logout',
                    } as any);
                    mpInstanceA._Forwarders.sendEventToForwarders({
                        EventDataType: MessageType.Commerce,
                        EventCategory: 16,
                        EventName: 'eCommerce - Purchase',
                        MPID: 'mpid-post-logout',
                        ProductAction: {
                            ProductActionType: 7,
                            ProductList: [
                                {
                                    Name: 'Widget',
                                    Sku: 'SKU-1',
                                    Price: 10,
                                    Quantity: 1,
                                    TotalProductAmount: 10,
                                    Attributes: {},
                                },
                            ],
                        },
                    } as any);
                    expect(mockHeap.resetCount).toBe(
                        resetsAfterInitialLogout + 1
                    );
                    expect(mockHeap.identity).toBeNull();
                    expect((heapKitA as any).common.sharedResetDeferred).toBe(
                        false
                    );
                    expect(
                        mockHeap.trackCalls.every(
                            (call: any) => call.identity === null
                        )
                    ).toBe(true);
                    expect(mockHeap.trackCalls.length).toBe(3);
                });
            });

            it('defers events when an active sibling owns Heap without getIdentity and resumes after sibling resets', () => {
                const mockHeap = createMockHeap();
                delete mockHeap.getIdentity;
                (window as any).heap = mockHeap;
                const heapKitA = createConfiguredHeapKit(false);
                const heapKitB = createConfiguredHeapKit(false);
                const consentByMpid: Dictionary<boolean> = {
                    'mpid-a': true,
                    'mpid-anon': true,
                    'mpid-l': false,
                };

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUser = createMockUser('mpid-anon', false, {});
                const userL = createMockUser('mpid-l', true, {
                    customerid: 'user-l',
                });
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'user-b',
                });
                const anonUserB = createMockUser('mpid-anon-b', false, {});
                const {
                    mpInstance: mpInstanceA,
                    identity: identityA,
                    setCurrentUser: setCurrentUserA,
                } = createHeapHarness({
                    prevUser: userA,
                    newUser: anonUser,
                    kits: [heapKitA],
                    isEnabledForUserConsent: (_rules, user) =>
                        consentByMpid[user ? user.getMPID() : ''] !== false,
                });
                const {
                    mpInstance: mpInstanceB,
                    identity: identityB,
                } = createLogoutHarness({
                    prevUser: userB,
                    newUser: anonUserB,
                    kits: [heapKitB],
                });
                (mpInstanceA as any)._instanceName = 'default_instance';
                (mpInstanceB as any)._instanceName = 'second';
                (mpInstanceA as any)._instances = {
                    default_instance: mpInstanceA,
                    second: mpInstanceB,
                };
                (window as any).mParticle = mpInstanceA;

                (heapKitA as any).onUserIdentified(userA);
                identityA.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: {} } as any,
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );
                const resetsAfterInitialLogout = mockHeap.resetCount;

                (mpInstanceA._Persistence
                    .swapCurrentUser as jest.Mock).mockImplementationOnce(
                    () => {
                        setCurrentUserA(userL);
                    }
                );
                identityA.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-l',
                            is_logged_in: true,
                            context: null,
                        },
                    },
                    'mpid-anon',
                    null,
                    { userIdentities: { customerid: 'user-l' } } as any,
                    Constants.IdentityMethods.Login,
                    {},
                    false
                );

                (heapKitB as any).onUserIdentified(userB);
                consentByMpid['mpid-l'] = true;
                mpInstanceA._Forwarders.initForwarders(
                    userL.getUserIdentities().userIdentities,
                    mpInstanceA._APIClient.prepareForwardingStats
                );
                mockHeap.trackCalls.length = 0;

                mpInstanceA._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Stale Departing Event',
                    MPID: 'mpid-a',
                } as any);
                mpInstanceA._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'User L Event While B Owns Heap',
                    MPID: 'mpid-l',
                } as any);
                expect((heapKitA as any).common.sharedResetDeferred).toBe(true);
                expect(mockHeap.resetCount).toBe(resetsAfterInitialLogout);
                expect(mockHeap.identity).toBe('user-b');
                expect(mockHeap.trackCalls).toEqual([]);

                identityB.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon-b',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-b',
                    null,
                    { userIdentities: {} } as any,
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );
                expect(mockHeap.resetCount).toBe(resetsAfterInitialLogout + 1);
                expect(mockHeap.identity).toBeNull();

                mpInstanceA._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'User L Event After B Reset',
                    MPID: 'mpid-l',
                } as any);
                expect(mockHeap.resetCount).toBe(resetsAfterInitialLogout + 1);
                expect((heapKitA as any).common.sharedResetDeferred).toBe(
                    false
                );
                expect(mockHeap.trackCalls).toEqual([
                    {
                        identity: null,
                        name: 'User L Event After B Reset',
                        properties: {},
                    },
                ]);
            });

            it('keeps forwarding suspended and defers on throwing getIdentity in both user-change and two-argument phase-3 checks', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => {
                    throw new Error('getIdentity unavailable');
                };
                (window as any).heap = mockHeap;
                const heapKitA = createConfiguredHeapKit(false);
                const heapKitB = createConfiguredHeapKit(false);
                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUser = createMockUser('mpid-anon', false, {});
                const userL = createMockUser('mpid-l', true, {
                    customerid: 'user-l',
                });
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'user-b',
                });
                const {
                    mpInstance: mpInstanceA,
                    setCurrentUser: setCurrentUserA,
                } = createHeapHarness({
                    prevUser: userA,
                    newUser: anonUser,
                    kits: [heapKitA],
                });
                const { mpInstance: mpInstanceB } = createLogoutHarness({
                    prevUser: userB,
                    newUser: anonUser,
                    kits: [heapKitB],
                });
                (mpInstanceA as any)._instanceName = 'default_instance';
                (mpInstanceB as any)._instanceName = 'second';
                (mpInstanceA as any)._instances = {
                    default_instance: mpInstanceA,
                    second: mpInstanceB,
                };
                (window as any).mParticle = mpInstanceA;

                (heapKitA as any).onUserIdentified(userA);
                (heapKitA as any).common.recordPostLogoutEventGuard(
                    'mpid-anon',
                    mpInstanceA._Store
                );
                setCurrentUserA(userL);
                (mpInstanceA._Store as any).mpid = 'mpid-l';

                const replacedHeap = createMockHeap();
                replacedHeap.identity = 'user-b';
                replacedHeap.getIdentity = () => {
                    throw new Error('getIdentity unavailable');
                };
                (window as any).heap = replacedHeap;

                mpInstanceA._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Event With Throwing Getter',
                    MPID: 'mpid-l',
                } as any);
                expect(replacedHeap.trackCalls).toEqual([]);
                expect(replacedHeap.resetCount).toBe(0);
                expect((heapKitA as any).common.sharedResetDeferred).toBe(true);

                const phase3Heap = createMockHeap();
                phase3Heap.getIdentity = () => phase3Heap.identity;
                (window as any).heap = phase3Heap;
                const kitSingle = createConfiguredHeapKit(false);
                const {
                    mpInstance: mpSingle,
                    setCurrentUser: setSingleUser,
                } = createHeapHarness({
                    prevUser: userA,
                    newUser: anonUser,
                    kits: [kitSingle],
                });
                (mpSingle as any)._instanceName = 'default_instance';
                (mpSingle as any)._instances = { default_instance: mpSingle };
                (window as any).mParticle = mpSingle;
                setSingleUser(userA);
                (kitSingle as any).common.forwardingSuspended = true;
                expect((kitSingle as any)._lt(3, mpSingle._Store)).toBe(true);
                expect(
                    (kitSingle as any).common.resetSucceededAwaitingIdentity
                ).toBe(true);

                setSingleUser(anonUser);
                phase3Heap.getIdentity = () => {
                    throw new Error('getIdentity unavailable');
                };
                (kitSingle as any)._lt(3, mpSingle._Store);
                expect((kitSingle as any).common.forwardingSuspended).toBe(
                    true
                );
            });

            it('resumes after a direct external resetIdentity and bounds Heap loading-stub callbacks while deferred', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const heapKitA = createConfiguredHeapKit(false);
                const heapKitB = createConfiguredHeapKit(false);
                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUser = createMockUser('mpid-anon', false, {});
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'user-b',
                });
                const {
                    mpInstance: mpInstanceA,
                    setCurrentUser: setCurrentUserA,
                } = createHeapHarness({
                    prevUser: userA,
                    newUser: anonUser,
                    kits: [heapKitA],
                });
                const { mpInstance: mpInstanceB } = createLogoutHarness({
                    prevUser: userB,
                    newUser: anonUser,
                    kits: [heapKitB],
                });
                (mpInstanceA as any)._instanceName = 'default_instance';
                (mpInstanceB as any)._instanceName = 'second';
                (mpInstanceA as any)._instances = {
                    default_instance: mpInstanceA,
                    second: mpInstanceB,
                };
                (window as any).mParticle = mpInstanceA;

                (heapKitA as any).onUserIdentified(userA);
                (heapKitB as any).onUserIdentified(userB);
                (heapKitA as any).common.sharedResetDeferred = true;
                (heapKitA as any).common.recordPostLogoutEventGuard(
                    'mpid-anon',
                    mpInstanceA._Store
                );
                setCurrentUserA(anonUser);
                (mpInstanceA._Store as any).mpid = 'mpid-anon';

                mockHeap.resetIdentity();
                const resetsBefore = mockHeap.resetCount;
                mpInstanceA._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'After External Reset',
                    MPID: 'mpid-anon',
                } as any);
                expect((heapKitA as any).common.sharedResetDeferred).toBe(
                    false
                );
                expect(mockHeap.resetCount).toBe(resetsBefore);
                expect(mockHeap.trackCalls.length).toBe(1);

                const hadReadyCb = Object.prototype.hasOwnProperty.call(
                    window,
                    'heapReadyCb'
                );
                const prevReadyCb = (window as any).heapReadyCb;
                try {
                    const readyCb: any[] = [];
                    (window as any).heapReadyCb = readyCb;
                    let liveId: string | null = null;
                    let drained = false;
                    const stubHeap = createMockHeap();
                    stubHeap.getIdentity = () => {
                        if (!drained) {
                            readyCb.push({ name: 'getIdentity' });
                            return undefined;
                        }
                        return liveId;
                    };
                    (window as any).heap = stubHeap;
                    (heapKitA as any).common.sharedResetDeferred = true;
                    for (let i = 0; i < 10; i++) {
                        if (i === 2) {
                            readyCb.push({ name: 'track' });
                        }
                        mpInstanceA._Forwarders.sendEventToForwarders({
                            EventDataType: MessageType.PageEvent,
                            EventName: `Stubbed Event ${i}`,
                            MPID: 'mpid-anon',
                        } as any);
                    }
                    expect(stubHeap.trackCalls).toEqual([]);
                    expect(stubHeap.resetCount).toBe(0);
                    expect(
                        readyCb.filter(
                            (entry) => entry.name === 'getIdentity'
                        ).length
                    ).toBe(1);

                    drained = true;
                    readyCb.length = 0;
                    readyCb.push({ name: 'other' });
                    readyCb.push({ name: 'other-2' });
                    liveId = 'user-b';
                    expect(
                        (heapKitA as any).common.hasVerifiedHeapReset()
                    ).toBe(false);
                    liveId = null;
                    expect(
                        (heapKitA as any).common.hasVerifiedHeapReset()
                    ).toBe(true);
                } finally {
                    if (hadReadyCb) {
                        (window as any).heapReadyCb = prevReadyCb;
                    } else {
                        delete (window as any).heapReadyCb;
                    }
                }
            });

            it('treats replaced window.heap with undefined getter as owned while a sibling is active and allows attrs and phase-2 replay after recorded reset', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const heapKitA = createConfiguredHeapKit(false);
                const heapKitB = createConfiguredHeapKit(false);
                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUser = createMockUser(
                    'mpid-anon',
                    false,
                    {},
                    { k1: 'v1', k2: 'v2' }
                );
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'user-b',
                });
                const {
                    mpInstance: mpInstanceA,
                    setCurrentUser: setCurrentUserA,
                } = createHeapHarness({
                    prevUser: userA,
                    newUser: anonUser,
                    kits: [heapKitA],
                });
                const { mpInstance: mpInstanceB } = createLogoutHarness({
                    prevUser: userB,
                    newUser: anonUser,
                    kits: [heapKitB],
                });
                (mpInstanceA as any)._instanceName = 'default_instance';
                (mpInstanceB as any)._instanceName = 'second';
                (mpInstanceA as any)._instances = {
                    default_instance: mpInstanceA,
                    second: mpInstanceB,
                };
                (window as any).mParticle = mpInstanceA;

                (heapKitA as any).onUserIdentified(userA);
                (heapKitB as any).onUserIdentified(userB);
                (heapKitA as any).common.sharedResetDeferred = true;
                (heapKitA as any).common.recordPostLogoutEventGuard(
                    'mpid-anon',
                    mpInstanceA._Store
                );
                setCurrentUserA(anonUser);
                (mpInstanceA._Store as any).mpid = 'mpid-anon';

                const replaced = createMockHeap();
                replaced.getIdentity = () => undefined;
                (window as any).heap = replaced;
                expect((heapKitA as any).common.hasVerifiedHeapReset()).toBe(
                    false
                );
                expect(
                    (heapKitA as any).common.isSharedHeapOwnedByOther(
                        mpInstanceA._Store
                    )
                ).toBe(true);
                mpInstanceA._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Blocked Replaced Heap',
                    MPID: 'mpid-anon',
                } as any);
                expect(replaced.resetCount).toBe(0);
                expect(replaced.trackCalls).toEqual([]);
                expect(
                    (heapKitA as any).setUserAttribute('k1', 'v1')
                ).toContain('suspended');

                (heapKitB as any).common.resetSession();
                expect(
                    (heapKitA as any).common.isSharedHeapOwnedByOther(
                        mpInstanceA._Store
                    )
                ).toBe(false);
                expect((heapKitA as any).common.hasVerifiedHeapReset()).toBe(
                    true
                );
                expect(
                    (heapKitA as any).setUserAttribute('k2', 'v2')
                ).toContain('Successfully set');
                expect(replaced.calls.length).toBe(2);
                expect(replaced.calls[0].properties).toEqual({ k1: 'v1' });
                expect(replaced.calls[1].properties).toEqual({
                    k1: 'v1',
                    k2: 'v2',
                });

                (heapKitA as any).common.pendingLogoutOps = [
                    {
                        type: 'event',
                        event: {
                            EventDataType: MessageType.PageEvent,
                            EventName: 'Buffered After Recorded Reset',
                            MPID: 'mpid-anon',
                        },
                    },
                ];
                (heapKitA as any)._lt(2, mpInstanceA._Store);
                expect(replaced.trackCalls.length).toBe(1);
                expect(replaced.trackCalls[0].name).toBe(
                    'Buffered After Recorded Reset'
                );
            });

            it('resets on invalid-MPID guardStore after sibling deactivation and gates suspension clearing on active, enabled, and consent checks', () => {
                const cases: Array<'inactive' | 'disabled' | 'no-consent'> = [
                    'inactive',
                    'disabled',
                    'no-consent',
                ];
                cases.forEach((gate) => {
                    const mockHeap = createMockHeap();
                    mockHeap.getIdentity = () => mockHeap.identity;
                    (window as any).heap = mockHeap;
                    const heapKitA = createConfiguredHeapKit(false);
                    const heapKitB = createConfiguredHeapKit(false);
                    const userA = createMockUser('mpid-a', true, {
                        customerid: 'user-a',
                    });
                    const anonUser = createMockUser('mpid-anon', false, {});
                    const userB = createMockUser('mpid-b', true, {
                        customerid: 'user-b',
                    });
                    const { mpInstance: mpInstanceA } = createHeapHarness({
                        prevUser: userA,
                        newUser: anonUser,
                        kits: [heapKitA],
                        isEnabledForUserConsent: () => gate !== 'no-consent',
                    });
                    const { mpInstance: mpInstanceB } = createLogoutHarness({
                        prevUser: userB,
                        newUser: anonUser,
                        kits: [heapKitB],
                    });
                    (mpInstanceA as any)._instanceName = 'default_instance';
                    (mpInstanceB as any)._instanceName = 'second';
                    (mpInstanceA as any)._instances = {
                        default_instance: mpInstanceA,
                        second: mpInstanceB,
                    };
                    (window as any).mParticle = mpInstanceA;

                    (heapKitA as any).onUserIdentified(userA);
                    (heapKitB as any).onUserIdentified(userB);
                    (heapKitA as any).common.sharedResetDeferred = true;
                    (heapKitA as any).common.forwardingSuspended = true;
                    (heapKitA as any).common.recordPostLogoutEventGuard(
                        'mpid-anon',
                        mpInstanceA._Store
                    );
                    (mpInstanceA._Store as any).mpid = 0;
                    (heapKitB as any).common.resetSession();
                    if (gate === 'inactive') {
                        mpInstanceA._Store.activeForwarders = [];
                    } else if (gate === 'disabled') {
                        mpInstanceA._Store.isEnabled = false;
                    }
                    (heapKitA as any).process({
                        EventDataType: MessageType.PageEvent,
                        EventName: 'Gated Invalid MPID',
                        MPID: 'mpid-anon',
                    });
                    expect((heapKitA as any).common.forwardingSuspended).toBe(
                        true
                    );
                    expect((heapKitA as any).common.sharedResetDeferred).toBe(
                        true
                    );
                });

                const resetHeap = createMockHeap();
                resetHeap.getIdentity = () => resetHeap.identity;
                (window as any).heap = resetHeap;
                const kitA = createConfiguredHeapKit(false);
                const kitB = createConfiguredHeapKit(false);
                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUser = createMockUser('mpid-anon', false, {});
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'user-b',
                });
                const { mpInstance: instA } = createHeapHarness({
                    prevUser: userA,
                    newUser: anonUser,
                    kits: [kitA],
                });
                const { mpInstance: instB } = createLogoutHarness({
                    prevUser: userB,
                    newUser: anonUser,
                    kits: [kitB],
                });
                (instA as any)._instanceName = 'default_instance';
                (instB as any)._instanceName = 'second';
                (instA as any)._instances = {
                    default_instance: instA,
                    second: instB,
                };
                (window as any).mParticle = instA;
                (kitA as any).onUserIdentified(userA);
                (kitB as any).onUserIdentified(userB);
                (kitA as any).common.sharedResetDeferred = true;
                (kitA as any).common.recordPostLogoutEventGuard(
                    'mpid-anon',
                    instA._Store
                );
                (instA._Store as any).mpid = 0;
                instB._Store.activeForwarders = [];
                const resetsBefore = resetHeap.resetCount;
                (kitA as any).process({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Invalid MPID After Deact',
                    MPID: 'mpid-anon',
                });
                expect(resetHeap.resetCount).toBe(resetsBefore + 1);
                expect(resetHeap.identity).toBeNull();
                expect((kitA as any).common.sharedResetDeferred).toBe(false);
            });

            it('does not reset shared Heap on a departing event when the sibling kit is off by consent, resumes after failed deferred reset, drops late events on bad MPID, and survives a throwing plain-text logger', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const kitA = createConfiguredHeapKit(false);
                const kitB = createConfiguredHeapKit(false);
                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUser = createMockUser('mpid-anon', false, {});
                const userL = createMockUser('mpid-l', true, {
                    customerid: 'user-l',
                });
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'user-b',
                });
                const {
                    mpInstance: instA,
                    setCurrentUser: setUserA,
                } = createHeapHarness({
                    prevUser: userA,
                    newUser: anonUser,
                    kits: [kitA],
                });
                const { mpInstance: instB } = createLogoutHarness({
                    prevUser: userB,
                    newUser: anonUser,
                    kits: [kitB],
                });
                (instA as any)._instanceName = 'default_instance';
                (instB as any)._instanceName = 'second';
                (instA as any)._instances = {
                    default_instance: instA,
                    second: instB,
                };
                (window as any).mParticle = instA;

                (kitA as any).onUserIdentified(userA);
                (kitA as any)._lt(0, instA._Store);
                (kitA as any)._lt(3, instA._Store);
                (kitA as any)._lt(1, instA._Store);
                (kitA as any)._lt(2, instA._Store);
                const resetsAfterLogout = mockHeap.resetCount;
                (kitB as any).onUserIdentified(userB);
                instB._Store.activeForwarders = [];
                setUserA(userL);
                (instA._Store as any).mpid = 'mpid-l';
                (kitA as any).process({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Departing Stale Event',
                    MPID: 'mpid-a',
                });
                expect(mockHeap.resetCount).toBe(resetsAfterLogout);
                expect(mockHeap.identity).toBe('user-b');
                expect(mockHeap.trackCalls).toEqual([]);

                (kitA as any).common.sharedResetDeferred = true;
                (kitA as any).common.recordPostLogoutEventGuard(
                    'mpid-anon',
                    instA._Store
                );
                setUserA(anonUser);
                (instA._Store as any).mpid = 'mpid-anon';
                const origReset = mockHeap.resetIdentity;
                mockHeap.resetIdentity = () => {
                    throw new Error('temp reset error');
                };
                (kitA as any).process({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Fail Deferred Reset',
                    MPID: 'mpid-anon',
                });
                expect((kitA as any).common.forwardingSuspended).toBe(true);
                mockHeap.resetIdentity = origReset;
                (kitB as any).common.resetSession();
                (kitA as any).process({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Resume After Sibling Reset',
                    MPID: 'mpid-anon',
                });
                expect((kitA as any).common.forwardingSuspended).toBe(false);
                expect((kitA as any).common.sharedResetDeferred).toBe(false);
                expect(mockHeap.trackCalls.length).toBe(1);

                [null, 0, Math.pow(2, 53)].forEach((badMpid) => {
                    [true, false].forEach((resetFails) => {
                        const noGetHeap = createMockHeap();
                        (window as any).heap = noGetHeap;
                        const dKitA = createConfiguredHeapKit(false);
                        const dKitB = createConfiguredHeapKit(false);
                        const { mpInstance: dInstA } = createHeapHarness({
                            prevUser: userA,
                            newUser: anonUser,
                            kits: [dKitA],
                        });
                        const { mpInstance: dInstB } = createLogoutHarness({
                            prevUser: userB,
                            newUser: anonUser,
                            kits: [dKitB],
                        });
                        (dInstA as any)._instanceName = 'default_instance';
                        (dInstB as any)._instanceName = 'second';
                        (dInstA as any)._instances = {
                            default_instance: dInstA,
                            second: dInstB,
                        };
                        (window as any).mParticle = dInstA;
                        (dKitA as any).onUserIdentified(userA);
                        (dKitB as any).onUserIdentified(userB);
                        (dKitA as any).common.sharedResetDeferred = true;
                        (dKitA as any).common.recordPostLogoutEventGuard(
                            'mpid-anon',
                            dInstA._Store
                        );
                        (dKitA as any).common.postLogoutEventMpid = null;
                        (dInstA._Store as any).mpid = badMpid;
                        dInstB._Store.activeForwarders = [];
                        if (resetFails) {
                            noGetHeap.resetIdentity = () => {
                                throw new Error('reset failed');
                            };
                        }
                        (dKitA as any).process({
                            EventDataType: MessageType.PageEvent,
                            EventName: 'Late Event Bad MPID',
                            MPID: 'mpid-a',
                        });
                        (dKitA as any).process({
                            EventDataType: MessageType.PageEvent,
                            EventName: 'Second Late Event Bad MPID',
                            MPID: 'mpid-a',
                        });
                        expect(noGetHeap.trackCalls).toEqual([]);
                        expect(noGetHeap.resetCount).toBe(0);
                        expect(noGetHeap.identity).toBe('user-b');
                        if (!resetFails) {
                            (dKitA as any).process({
                                EventDataType: MessageType.PageEvent,
                                EventName: 'Untagged After Reset',
                            });
                            expect(noGetHeap.resetCount).toBe(1);
                            expect(noGetHeap.identity).toBeNull();
                            expect(noGetHeap.trackCalls.length).toBe(1);
                            expect(noGetHeap.trackCalls[0].name).toBe(
                                'Untagged After Reset'
                            );
                        }
                    });
                });

                const logHeap = createMockHeap();
                logHeap.getIdentity = () => logHeap.identity;
                (window as any).heap = logHeap;
                const logKit = createConfiguredHeapKit(false);
                const { mpInstance: logInst } = createHeapHarness({
                    prevUser: userA,
                    newUser: anonUser,
                    kits: [logKit],
                });
                const errors: any[] = [];
                const verboses: any[] = [];
                (logKit as any).logger = {
                    error: (msg: any) => {
                        errors.push(msg);
                        throw new Error('logger error exploded');
                    },
                    verbose: (msg: any) => {
                        verboses.push(msg);
                        throw new Error('logger verbose exploded');
                    },
                };
                (logInst._Store as any).mpid = 'mpid-anon';
                (logKit as any).common.pendingLogoutOps = [
                    {
                        type: 'event',
                        event: {
                            EventDataType: MessageType.PageEvent,
                            EventName: 'Bad MPID',
                            MPID: Math.pow(2, 53),
                        },
                    },
                    {
                        type: 'event',
                        event: {
                            EventDataType: MessageType.PageEvent,
                            EventName: 'Mismatch MPID',
                            MPID: 'mpid-other',
                        },
                    },
                    {
                        type: 'event',
                        event: {
                            EventDataType: MessageType.PageEvent,
                            EventName: 'Survives Throwing Logger',
                            MPID: 'mpid-anon',
                        },
                    },
                ];
                (logKit as any)._lt(2, logInst._Store);
                expect(errors).toEqual([
                    'Dropped pending event with invalid MPID',
                ]);
                expect(verboses).toEqual([
                    'Dropped pending event on MPID mismatch',
                ]);
                expect(logHeap.trackCalls.length).toBe(1);
                expect(logHeap.trackCalls[0].name).toBe(
                    'Survives Throwing Logger'
                );
            });

            it('resets before attribute writes and first event after consent change with no prior logout, and defers when a sibling owns Heap', () => {
                const runSingle = (action: 'set' | 'remove' | 'event') => {
                    const mockHeap = createMockHeap();
                    mockHeap.getIdentity = () => mockHeap.identity;
                    (window as any).heap = mockHeap;
                    const kit = createConfiguredHeapKit(false);
                    const consentByMpid: Dictionary<boolean> = {
                        'mpid-a': true,
                        'mpid-l': false,
                    };
                    const userA = createMockUser('mpid-a', true, {
                        customerid: 'user-a',
                    });
                    const userL = createMockUser(
                        'mpid-l',
                        true,
                        {
                            customerid: 'user-l',
                        },
                        { plan: 'pro' }
                    );
                    const {
                        mpInstance,
                        identity,
                        setCurrentUser,
                    } = createHeapHarness({
                        prevUser: userA,
                        newUser: userL,
                        kits: [kit],
                        isEnabledForUserConsent: (_rules, user) =>
                            consentByMpid[user ? user.getMPID() : ''] !== false,
                    });
                    (mpInstance as any)._instanceName = 'default_instance';
                    (mpInstance as any)._instances = {
                        default_instance: mpInstance,
                    };
                    (window as any).mParticle = mpInstance;

                    (kit as any).onUserIdentified(userA);
                    expect(
                        (kit as any).setUserAttribute('stale', 'from-a')
                    ).toContain('Successfully set');
                    const resetsBefore = mockHeap.resetCount;
                    mockHeap.calls.length = 0;
                    mockHeap.trackCalls.length = 0;

                    (mpInstance._Persistence
                        .swapCurrentUser as jest.Mock).mockImplementationOnce(
                        () => {
                            setCurrentUser(userL);
                        }
                    );
                    identity.parseIdentityResponse(
                        {
                            status: 200,
                            responseText: {
                                mpid: 'mpid-l',
                                is_logged_in: true,
                                context: null,
                            },
                        },
                        'mpid-a',
                        null,
                        { userIdentities: { customerid: 'user-l' } } as any,
                        Constants.IdentityMethods.Login,
                        {},
                        false
                    );

                    consentByMpid['mpid-l'] = true;
                    mpInstance._Forwarders.initForwarders(
                        userL.getUserIdentities().userIdentities,
                        mpInstance._APIClient.prepareForwardingStats
                    );

                    if (action === 'set') {
                        expect(
                            (kit as any).setUserAttribute('plan', 'pro')
                        ).toContain('Successfully set');
                        expect(mockHeap.resetCount).toBe(resetsBefore + 1);
                        expect(mockHeap.identity).toBeNull();
                        expect(mockHeap.calls).toEqual([
                            { identity: null, properties: { plan: 'pro' } },
                        ]);
                    } else if (action === 'remove') {
                        expect(
                            (kit as any).removeUserAttribute('stale')
                        ).toContain('Successfully removed');
                        expect(mockHeap.resetCount).toBe(resetsBefore + 1);
                        expect(mockHeap.identity).toBeNull();
                        expect(mockHeap.calls).toEqual([
                            { identity: null, properties: {} },
                        ]);
                    } else {
                        mpInstance._Forwarders.sendEventToForwarders({
                            EventDataType: MessageType.PageEvent,
                            EventName: 'First L Event',
                            MPID: 'mpid-l',
                        } as any);
                        expect(mockHeap.resetCount).toBe(resetsBefore + 1);
                        expect(mockHeap.identity).toBeNull();
                        expect(mockHeap.trackCalls).toEqual([
                            {
                                identity: null,
                                name: 'First L Event',
                                properties: {},
                            },
                        ]);
                    }
                };

                runSingle('set');
                runSingle('remove');
                runSingle('event');

                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const kitA = createConfiguredHeapKit(false);
                const kitB = createConfiguredHeapKit(false);
                const consentByMpid: Dictionary<boolean> = {
                    'mpid-a': true,
                    'mpid-l': false,
                };
                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const userL = createMockUser(
                    'mpid-l',
                    true,
                    {
                        customerid: 'user-l',
                    },
                    { plan: 'pro' }
                );
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'user-b',
                });
                const {
                    mpInstance: instA,
                    setCurrentUser: setUserA,
                } = createHeapHarness({
                    prevUser: userA,
                    newUser: userL,
                    kits: [kitA],
                    isEnabledForUserConsent: (_rules, user) =>
                        consentByMpid[user ? user.getMPID() : ''] !== false,
                });
                const { mpInstance: instB } = createLogoutHarness({
                    prevUser: userB,
                    newUser: userL,
                    kits: [kitB],
                });
                (instA as any)._instanceName = 'default_instance';
                (instB as any)._instanceName = 'second';
                (instA as any)._instances = {
                    default_instance: instA,
                    second: instB,
                };
                (window as any).mParticle = instA;

                (kitA as any).onUserIdentified(userA);
                (kitA as any).setUserAttribute('stale', 'from-a');
                (kitB as any).onUserIdentified(userB);
                setUserA(userL);
                (instA._Store as any).mpid = 'mpid-l';
                consentByMpid['mpid-l'] = true;
                instA._Forwarders.initForwarders(
                    userL.getUserIdentities().userIdentities,
                    instA._APIClient.prepareForwardingStats
                );
                const callsBefore = mockHeap.calls.length;
                expect(
                    (kitA as any).setUserAttribute('plan', 'pro')
                ).toContain('suspended');
                expect((kitA as any).removeUserAttribute('stale')).toContain(
                    'suspended'
                );
                expect(mockHeap.calls.length).toBe(callsBefore);
                expect(mockHeap.identity).toBe('user-b');
            });

            it('clears cached user attributes on a late event after a sibling has already reset Heap', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const kitA = createConfiguredHeapKit(false);
                const kitB = createConfiguredHeapKit(false);
                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const userL = createMockUser(
                    'mpid-l',
                    true,
                    {
                        customerid: 'user-l',
                    },
                    { plan: 'pro' }
                );
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'user-b',
                });
                const {
                    mpInstance: instA,
                    setCurrentUser: setUserA,
                } = createHeapHarness({
                    prevUser: userA,
                    newUser: userL,
                    kits: [kitA],
                });
                const { mpInstance: instB } = createLogoutHarness({
                    prevUser: userB,
                    newUser: userL,
                    kits: [kitB],
                });
                (instA as any)._instanceName = 'default_instance';
                (instB as any)._instanceName = 'second';
                (instA as any)._instances = {
                    default_instance: instA,
                    second: instB,
                };
                (window as any).mParticle = instA;

                (kitA as any).onUserIdentified(userA);
                (kitA as any).setUserAttribute('stale', 'from-a');
                (kitA as any).common.recordPostLogoutEventGuard(
                    'mpid-a',
                    instA._Store
                );
                (kitB as any).onUserIdentified(userB);
                (kitB as any).common.resetSession();
                expect(mockHeap.identity).toBeNull();
                expect((kitA as any).common.hasVerifiedHeapReset()).toBe(true);

                setUserA(userL);
                (instA._Store as any).mpid = 'mpid-l';
                mockHeap.calls.length = 0;

                instA._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Late Event From A',
                    MPID: 'mpid-a',
                } as any);
                expect(mockHeap.trackCalls).toEqual([]);
                expect((kitA as any).common.userAttributes).toEqual({});

                expect(
                    (kitA as any).setUserAttribute('plan', 'pro')
                ).toContain('Successfully set');
                expect(mockHeap.calls).toEqual([
                    { identity: null, properties: { plan: 'pro' } },
                ]);
            });

            it('records lastMpid guard when signing in after an unscoped logout and untagged event', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const kitA = createConfiguredHeapKit(false);
                const kitB = createConfiguredHeapKit(false);
                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const noMpidUser = createMockUser('', false, {});
                const userL = createMockUser('mpid-l', true, {
                    customerid: 'user-l',
                });
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'user-b',
                });
                const {
                    mpInstance: instA,
                    setCurrentUser: setUserA,
                } = createHeapHarness({
                    prevUser: userA,
                    newUser: userL,
                    kits: [kitA],
                });
                const { mpInstance: instB } = createLogoutHarness({
                    prevUser: userB,
                    newUser: noMpidUser,
                    kits: [kitB],
                });
                (instA as any)._instanceName = 'default_instance';
                (instB as any)._instanceName = 'second';
                (instA as any)._instances = {
                    default_instance: instA,
                    second: instB,
                };
                (window as any).mParticle = instA;

                (kitA as any).onUserIdentified(userA);
                (kitB as any).onUserIdentified(userB);
                (kitA as any).common.sharedResetDeferred = true;
                setUserA(noMpidUser);
                (instA._Store as any).mpid = '';
                (kitA as any)._lt(0, instA._Store);
                (kitA as any)._lt(1, instA._Store);
                (kitA as any).onLogoutComplete(noMpidUser);
                (kitA as any)._lt(2, instA._Store);
                (kitB as any).common.resetSession();

                instA._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Untagged After Reset',
                } as any);
                expect((kitA as any).common.sharedResetDeferred).toBe(false);
                mockHeap.trackCalls.length = 0;

                setUserA(userL);
                (instA._Store as any).mpid = 'mpid-l';
                (kitA as any).onUserIdentified(userL);
                expect((kitA as any).common.postLogoutEventMpid).toBe('mpid-l');

                instA._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Late A After L Sign-In',
                    MPID: 'mpid-a',
                } as any);
                expect(mockHeap.trackCalls).toEqual([]);

                instA._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Valid L Event',
                    MPID: 'mpid-l',
                } as any);
                expect(mockHeap.trackCalls).toEqual([
                    {
                        identity: 'user-l',
                        name: 'Valid L Event',
                        properties: {},
                    },
                ]);
            });

            it('does not replay buffered logout ops in phase 2 after a sibling identifies and goes inactive', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const kitA = createConfiguredHeapKit(false);
                const kitB = createConfiguredHeapKit(false);
                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUser = createMockUser('mpid-anon', false, {});
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'user-b',
                });
                const { mpInstance: instA } = createHeapHarness({
                    prevUser: userA,
                    newUser: anonUser,
                    kits: [kitA],
                });
                const { mpInstance: instB } = createLogoutHarness({
                    prevUser: userB,
                    newUser: anonUser,
                    kits: [kitB],
                });
                (instA as any)._instanceName = 'default_instance';
                (instB as any)._instanceName = 'second';
                (instA as any)._instances = {
                    default_instance: instA,
                    second: instB,
                };
                (window as any).mParticle = instA;

                (kitA as any).onUserIdentified(userA);
                (kitA as any)._lt(0, instA._Store);
                (kitA as any).process({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Buffered During Alias',
                    MPID: 'mpid-anon',
                });
                (instA._Store as any).mpid = 'mpid-anon';
                (kitA as any)._lt(1, instA._Store);
                (kitB as any).onUserIdentified(userB);
                instB._Store.activeForwarders = [];
                mockHeap.trackCalls.length = 0;

                (kitA as any)._lt(2, instA._Store);
                expect(mockHeap.trackCalls).toEqual([]);
                expect(mockHeap.identity).toBe('user-b');
                expect((kitA as any).common.forwardingSuspended).toBe(true);
            });

            it('drops a departing tagged event without resetting when store MPID is invalid and a deactivated sibling owns Heap', () => {
                const noGetHeap = createMockHeap();
                (window as any).heap = noGetHeap;
                const kitA = createConfiguredHeapKit(false);
                const kitB = createConfiguredHeapKit(false);
                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUser = createMockUser('mpid-anon', false, {});
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'user-b',
                });
                const { mpInstance: instA } = createHeapHarness({
                    prevUser: userA,
                    newUser: anonUser,
                    kits: [kitA],
                });
                const { mpInstance: instB } = createLogoutHarness({
                    prevUser: userB,
                    newUser: anonUser,
                    kits: [kitB],
                });
                (instA as any)._instanceName = 'default_instance';
                (instB as any)._instanceName = 'second';
                (instA as any)._instances = {
                    default_instance: instA,
                    second: instB,
                };
                (window as any).mParticle = instA;

                (kitA as any).onUserIdentified(userA);
                (kitB as any).onUserIdentified(userB);
                (kitA as any).common.sharedResetDeferred = true;
                (kitA as any).common.recordPostLogoutEventGuard(
                    'mpid-anon',
                    instA._Store
                );
                (kitA as any).common.postLogoutEventMpid = null;
                (instA._Store as any).mpid = 0;
                instB._Store.activeForwarders = [];

                (kitA as any).process({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Departing Event With Bad MPID',
                    MPID: 'mpid-a',
                });
                expect(noGetHeap.trackCalls).toEqual([]);
                expect(noGetHeap.resetCount).toBe(0);
                expect(noGetHeap.identity).toBe('user-b');
            });

            it('blocks no-MPID events after deferred logout while sibling owns Heap and resumes after sibling resets', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const heapKitA = createConfiguredHeapKit(false);
                const heapKitB = createConfiguredHeapKit(false);
                const consentByMpid: Dictionary<boolean> = {
                    'mpid-a': true,
                    'mpid-anon': true,
                    'mpid-l': false,
                };

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUser = createMockUser('mpid-anon', false, {});
                const userL = createMockUser('mpid-l', true, {
                    customerid: 'user-l',
                });
                const noMpidUser = createMockUser('', false, {});
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'user-b',
                });
                const anonUserB = createMockUser('mpid-anon-b', false, {});
                const {
                    mpInstance: mpInstanceA,
                    identity: identityA,
                    setCurrentUser: setCurrentUserA,
                } = createHeapHarness({
                    prevUser: userA,
                    newUser: anonUser,
                    kits: [heapKitA],
                    isEnabledForUserConsent: (_rules, user) =>
                        consentByMpid[user ? user.getMPID() : ''] !== false,
                });
                const {
                    mpInstance: mpInstanceB,
                    identity: identityB,
                } = createLogoutHarness({
                    prevUser: userB,
                    newUser: anonUserB,
                    kits: [heapKitB],
                });
                (mpInstanceA as any)._instanceName = 'default_instance';
                (mpInstanceB as any)._instanceName = 'second';
                (mpInstanceA as any)._instances = {
                    default_instance: mpInstanceA,
                    second: mpInstanceB,
                };
                (window as any).mParticle = mpInstanceA;

                (heapKitA as any).onUserIdentified(userA);
                identityA.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: {} } as any,
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );
                const resetsAfterInitialLogout = mockHeap.resetCount;

                (mpInstanceA._Persistence.swapCurrentUser as jest.Mock).mockImplementationOnce(
                    () => {
                        setCurrentUserA(userL);
                    }
                );
                identityA.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-l',
                            is_logged_in: true,
                            context: null,
                        },
                    },
                    'mpid-anon',
                    null,
                    { userIdentities: { customerid: 'user-l' } } as any,
                    Constants.IdentityMethods.Login,
                    {},
                    false
                );

                (heapKitB as any).onUserIdentified(userB);
                consentByMpid['mpid-l'] = true;
                mpInstanceA._Forwarders.initForwarders(
                    userL.getUserIdentities().userIdentities,
                    mpInstanceA._APIClient.prepareForwardingStats
                );
                mpInstanceA._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Stale Departing Event',
                    MPID: 'mpid-a',
                } as any);
                mockHeap.trackCalls.length = 0;

                setCurrentUserA(noMpidUser);
                mpInstanceA._Store.mpid = '';
                expect((heapKitA as any)._lt(0, mpInstanceA._Store)).toBe(true);
                (heapKitA as any)._lt(1, mpInstanceA._Store);
                (heapKitA as any).onLogoutComplete(noMpidUser);
                (heapKitA as any)._lt(2, mpInstanceA._Store);
                expect((heapKitA as any).common.postLogoutStore).toBeNull();
                expect((heapKitA as any).common.forwardingSuspended).toBe(
                    false
                );
                expect((heapKitA as any).common.sharedResetDeferred).toBe(true);
                expect(mockHeap.identity).toBe('user-b');

                mpInstanceA._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Dropped No MPID While B Owns Heap',
                } as any);
                expect(mockHeap.trackCalls).toEqual([]);
                expect(mockHeap.identity).toBe('user-b');

                identityB.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon-b',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-b',
                    null,
                    { userIdentities: {} } as any,
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );
                expect(mockHeap.resetCount).toBe(resetsAfterInitialLogout + 1);
                expect(mockHeap.identity).toBeNull();

                mpInstanceA._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Resumed No MPID After B Logout',
                } as any);
                expect((heapKitA as any).common.sharedResetDeferred).toBe(
                    false
                );
                expect((heapKitA as any).common.forwardingSuspended).toBe(
                    false
                );
                expect(mockHeap.trackCalls).toEqual([
                    {
                        identity: null,
                        name: 'Resumed No MPID After B Logout',
                        properties: {},
                    },
                ]);

                mpInstanceA._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Stale Tagged After Untagged',
                    MPID: 'mpid-a',
                } as any);
                expect(mockHeap.trackCalls.length).toBe(1);

                mpInstanceA._Store.mpid = 'mpid-next';
                mpInstanceA._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Valid Next User Event',
                    MPID: 'mpid-next',
                } as any);
                expect(mockHeap.trackCalls.length).toBe(2);
                expect(mockHeap.trackCalls[1].name).toBe(
                    'Valid Next User Event'
                );
            });

            it('preserves attributes set after a verified sibling reset with no guard store', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const kitA = createConfiguredHeapKit(false);
                const kitB = createConfiguredHeapKit(false);
                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'user-b',
                });
                const anonUser = createMockUser('', false, {});
                const { mpInstance: instA } = createHeapHarness({
                    prevUser: userA,
                    newUser: anonUser,
                    kits: [kitA],
                });
                const { mpInstance: instB } = createLogoutHarness({
                    prevUser: userB,
                    newUser: anonUser,
                    kits: [kitB],
                });
                (instA as any)._instanceName = 'default_instance';
                (instB as any)._instanceName = 'second';
                (instA as any)._instances = {
                    default_instance: instA,
                    second: instB,
                };
                (window as any).mParticle = instA;

                (kitB as any).onUserIdentified(userB);
                (kitA as any).common.postLogoutStore = null;
                (kitA as any).common.postLogoutEventMpid = null;
                (kitA as any).common.sharedResetDeferred = true;
                (kitA as any).common.lastMpid = 'mpid-a';
                (instA._Store as any).mpid = '';

                (kitB as any).common.resetSession();
                expect(mockHeap.identity).toBeNull();

                (kitA as any).setUserAttribute('plan', 'pro');
                expect((kitA as any).common.userAttributes).toEqual({
                    plan: 'pro',
                });

                (kitA as any).process({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'After Verified Sibling Reset',
                });
                expect((kitA as any).common.userAttributes).toEqual({
                    plan: 'pro',
                });
                (kitA as any).setUserAttribute('tier', 'gold');
                expect(mockHeap.calls.slice(-1)[0].properties).toEqual({
                    plan: 'pro',
                    tier: 'gold',
                });
            });

            it('blocks writes and advances guard on a departing event and fails closed on throwing event MPID', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const kitA = createConfiguredHeapKit(false);
                const kitB = createConfiguredHeapKit(false);
                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUser = createMockUser('mpid-anon', false, {});
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'user-b',
                });
                const { mpInstance: instA } = createHeapHarness({
                    prevUser: userA,
                    newUser: anonUser,
                    kits: [kitA],
                });
                const { mpInstance: instB } = createLogoutHarness({
                    prevUser: userB,
                    newUser: anonUser,
                    kits: [kitB],
                });
                (instA as any)._instanceName = 'default_instance';
                (instB as any)._instanceName = 'second';
                (instA as any)._instances = {
                    default_instance: instA,
                    second: instB,
                };
                (window as any).mParticle = instA;

                (kitA as any).onUserIdentified(userA);
                (kitA as any).setUserAttribute('stale', 'from-a');
                (kitA as any).common.recordPostLogoutEventGuard(
                    'mpid-a',
                    instA._Store
                );
                instB._Store.activeForwarders = [];
                (instA._Store as any).mpid = 'mpid-l';
                mockHeap.identity = 'user-b';
                const propsBefore = mockHeap.calls.length;
                const resetsBefore = mockHeap.resetCount;

                (kitA as any).process({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Departing Stale Event',
                    MPID: 'mpid-a',
                });
                expect(mockHeap.resetCount).toBe(resetsBefore);
                expect(mockHeap.trackCalls).toEqual([]);
                expect((kitA as any).common.sharedResetDeferred).toBe(true);
                expect((kitA as any).common.userAttributes).toEqual({});
                (kitA as any).setUserAttribute('blocked', 'write');
                expect(mockHeap.calls.length).toBe(propsBefore);

                (instA._Store as any).mpid = '';
                (kitA as any).process({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Stale A After Store Unset',
                    MPID: 'mpid-a',
                });
                expect(mockHeap.trackCalls).toEqual([]);

                const errors: any[] = [];
                (kitA as any).logger = {
                    error: (msg: any) => errors.push(msg),
                    verbose: () => {},
                };
                (kitA as any).common.postLogoutStore = null;
                (kitA as any).common.postLogoutEventMpid = null;
                (kitA as any).common.sharedResetDeferred = true;
                (kitB as any).common.resetSession();
                const throwingEvent: any = {
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Throwing MPID',
                };
                Object.defineProperty(throwingEvent, 'MPID', {
                    get: () => {
                        throw new Error('mpid getter boom');
                    },
                });
                const res = (kitA as any).process(throwingEvent);
                expect(res).toBe('Dropped mismatched MPID event on Heap');
                expect(mockHeap.trackCalls).toEqual([]);
                expect(errors).toEqual(['mpid getter boom']);
            });

            it('suspends an attribute-filtered inactive kit on logout and resets before delivering an alias setter that reactivates it', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);
                heapKit.filteringUserAttributeValue = {
                    userAttributeName: KitFilterHelper.hashAttributeConditionalForwarding(
                        'eligible'
                    ),
                    userAttributeValue: KitFilterHelper.hashAttributeConditionalForwarding(
                        'yes'
                    ),
                    includeOnMatch: true,
                };

                const userA = createMockUser(
                    'mpid-a',
                    true,
                    { customerid: 'user-a' },
                    { eligible: 'yes' }
                );
                const incomingUser = createMockUser(
                    'mpid-anon',
                    false,
                    {},
                    {}
                );
                const { mpInstance, identity } = createHeapHarness({
                    prevUser: userA,
                    newUser: incomingUser,
                    kits: [heapKit],
                });

                attachPublicSetUserAttribute(userA, mpInstance);
                attachPublicSetUserAttribute(incomingUser, mpInstance);

                (heapKit as any).onUserIdentified(userA);
                // Deactivate Heap for user A via the user-attribute filter before logout.
                userA.setUserAttribute('eligible', 'no');
                expect(mpInstance._Store.activeForwarders).toEqual([]);
                expect(mockHeap.identity).toBe('user-a');

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    {
                        userIdentities: {},
                        onUserAlias: (
                            _previousUser: IMParticleUser,
                            newUser: IMParticleUser
                        ) => {
                            newUser.setUserAttribute('eligible', 'yes');
                        },
                    } as any,
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );

                expect(mockHeap.resetCount).toBe(1);
                expect(mockHeap.identity).toBeNull();
                expect(mpInstance._Store.activeForwarders).toEqual([heapKit]);
                // Incoming value must never be delivered to user-a.
                expect(mockHeap.calls).toEqual([
                    { identity: null, properties: { eligible: 'yes' } },
                ]);
            });

            it('resets an attribute-filtered inactive kit on logout when the incoming user stays excluded', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);
                heapKit.filteringUserAttributeValue = {
                    userAttributeName: KitFilterHelper.hashAttributeConditionalForwarding(
                        'eligible'
                    ),
                    userAttributeValue: KitFilterHelper.hashAttributeConditionalForwarding(
                        'yes'
                    ),
                    includeOnMatch: true,
                };

                const userA = createMockUser(
                    'mpid-a',
                    true,
                    { customerid: 'user-a' },
                    { eligible: 'yes' }
                );
                const incomingUser = createMockUser(
                    'mpid-anon',
                    false,
                    {},
                    {}
                );
                const { mpInstance, identity } = createHeapHarness({
                    prevUser: userA,
                    newUser: incomingUser,
                    kits: [heapKit],
                });

                attachPublicSetUserAttribute(userA, mpInstance);

                (heapKit as any).onUserIdentified(userA);
                userA.setUserAttribute('eligible', 'no');
                expect(mpInstance._Store.activeForwarders).toEqual([]);
                expect(mockHeap.identity).toBe('user-a');

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: {} },
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );

                expect(mockHeap.resetCount).toBe(1);
                expect(mockHeap.identity).toBeNull();
                expect(mpInstance._Store.activeForwarders).toEqual([]);
                expect(mockHeap.calls).toEqual([]);
            });

            it('skips resetting shared Heap when an inactive instance logs out while another SDK instance has Heap active, and clears local state', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKitA = createConfiguredHeapKit(false);
                heapKitA.filteringUserAttributeValue = {
                    userAttributeName: KitFilterHelper.hashAttributeConditionalForwarding(
                        'eligible'
                    ),
                    userAttributeValue: KitFilterHelper.hashAttributeConditionalForwarding(
                        'yes'
                    ),
                    includeOnMatch: true,
                };
                const heapKitB = createConfiguredHeapKit(false);

                const userA = createMockUser(
                    'mpid-a',
                    true,
                    { customerid: 'user-a' },
                    { eligible: 'yes' }
                );
                const incomingUserA = createMockUser(
                    'mpid-anon-a',
                    false,
                    {},
                    {}
                );
                const userB = createMockUser(
                    'mpid-b',
                    true,
                    { customerid: 'user-b' },
                    {}
                );
                const {
                    mpInstance: mpInstanceA,
                    identity: identityA,
                    setCurrentUser: setCurrentUserA,
                } = createHeapHarness({
                    prevUser: userA,
                    newUser: incomingUserA,
                    kits: [heapKitA],
                });
                const mpInstanceB: any = {
                    _instanceName: 'second',
                    _Store: {
                        isEnabled: true,
                        mpid: 'mpid-b',
                        isLoggedIn: true,
                        configuredForwarders: [heapKitB],
                        activeForwarders: [heapKitB],
                    },
                    Identity: {
                        getCurrentUser: () => userB,
                    },
                };
                (mpInstanceA as any)._instanceName = 'default_instance';
                (mpInstanceA as any)._instances = {
                    default_instance: mpInstanceA,
                    second: mpInstanceB,
                };
                (window as any).mParticle = mpInstanceA;

                attachPublicSetUserAttribute(userA, mpInstanceA);

                (heapKitA as any).onUserIdentified(userA);
                mpInstanceA._Forwarders.handleForwarderUserAttributes(
                    'setUserAttribute',
                    'staleKey',
                    'staleVal'
                );
                userA.setUserAttribute('eligible', 'no');
                expect(mpInstanceA._Store.activeForwarders).toEqual([]);

                (heapKitB as any).onUserIdentified(userB);
                expect(mockHeap.identity).toBe('user-b');
                mockHeap.calls.length = 0;

                identityA.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon-a',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: {} },
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );

                expect(mockHeap.resetCount).toBe(0);
                expect(mockHeap.identity).toBe('user-b');
                expect(mpInstanceA._Store.activeForwarders).toEqual([]);
                expect((heapKitA as any).common.userAttributes).toEqual({});
                expect((heapKitA as any).common.forwardingSuspended).toBe(true);

                (heapKitB as any).process({
                    EventDataType: 4,
                    EventName: 'sibling_event',
                    EventAttributes: { from: 'instance-b' },
                });
                expect(mockHeap.trackCalls).toEqual([
                    {
                        identity: 'user-b',
                        name: 'sibling_event',
                        properties: { from: 'instance-b' },
                    },
                ]);

                // When instance A re-enters phase 3 directly for an ineligible user while B is active, it still does not reset B.
                expect(
                    (heapKitA as any)._lt(3, mpInstanceA._Store, () => null)
                ).toBe(false);
                expect(mockHeap.resetCount).toBe(0);
                expect(mockHeap.identity).toBe('user-b');

                // Once instance B is no longer active, instance A retries resetSession and recovers for anonymous users.
                mpInstanceB._Store.activeForwarders = [];
                setCurrentUserA(incomingUserA);
                expect(
                    (heapKitA as any)._lt(
                        3,
                        mpInstanceA._Store,
                        () => incomingUserA
                    )
                ).toBe(true);
                expect(mockHeap.resetCount).toBe(1);
                expect(mockHeap.identity).toBeNull();
                expect(
                    (heapKitA as any).common.forwardingSuspended
                ).toBe(false);
            });

            it('keeps forwarding suspended on a two-argument _lt core when resetIdentity recovers before setUserAttribute after same-MPID modify', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);
                const originalLt = (heapKit as any)._lt;
                (heapKit as any)._lt = function(phase: number, store: any) {
                    return originalLt(phase, store);
                };

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                let anonIdentities: Dictionary<string> = {};
                const anonAttrs: Dictionary = {};
                const anonUser = ({
                    getMPID: () => 'mpid-anon',
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({
                        userIdentities: IdentityType.getNewIdentitiesByName(
                            anonIdentities as any
                        ),
                    }),
                    getAllUserAttributes: () => anonAttrs,
                    getConsentState: () => null,
                } as unknown) as IMParticleUser;
                const { mpInstance, identity } = createHeapHarness({
                    prevUser: userA,
                    newUser: anonUser,
                    kits: [heapKit],
                });
                const origGetUserIdentities =
                    mpInstance._Store.getUserIdentities;
                mpInstance._Store.getUserIdentities = (mpid: string) =>
                    mpid === 'mpid-anon'
                        ? anonIdentities
                        : origGetUserIdentities(mpid);
                mpInstance._Store.setUserIdentities = jest.fn(
                    (mpid: string, next: Dictionary<string>) => {
                        if (mpid === 'mpid-anon') {
                            anonIdentities = next;
                        }
                    }
                );
                attachPublicSetUserAttribute(anonUser, mpInstance);

                (heapKit as any).onUserIdentified(userA);
                mockHeap.resetIdentity = () => {
                    throw new Error('reset boom');
                };

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: {} },
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-anon',
                    null,
                    { userIdentities: { customerid: 'user-b' } },
                    Constants.IdentityMethods.Modify,
                    {},
                    false
                );

                mockHeap.resetIdentity = () => {
                    mockHeap.resetCount += 1;
                    mockHeap.identity = null;
                };

                (anonUser as any).setUserAttribute('keyB', 'valB');

                expect(mockHeap.resetCount).toBe(1);
                expect(mockHeap.identity).toBeNull();
                expect(mpInstance._Store.activeForwarders).toEqual([heapKit]);
                expect((heapKit as any).common.forwardingSuspended).toBe(true);
                expect((heapKit as any).common.awaitingFilteredRecovery).toBe(
                    true
                );
                expect(
                    (heapKit as any).common.resetSucceededAwaitingIdentity
                ).toBe(true);
                expect(mockHeap.calls).toEqual([]);

                // A later core-filtered onUserIdentified for an anonymous user clears suspension without a second reset.
                (heapKit as any).onUserIdentified(
                    createMockUser('mpid-anon', false, {})
                );
                expect(mockHeap.resetCount).toBe(1);
                expect((heapKit as any).common.forwardingSuspended).toBe(false);
                expect((heapKit as any).common.awaitingFilteredRecovery).toBe(
                    false
                );
                expect(
                    (heapKit as any).common.resetSucceededAwaitingIdentity
                ).toBe(false);
            });

            it('resumes anonymous forwarding on a two-argument _lt core when resetIdentity recovers before setUserAttribute', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);
                const originalLt = (heapKit as any)._lt;
                (heapKit as any)._lt = function(phase: number, store: any) {
                    return originalLt(phase, store);
                };

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonAttrs: Dictionary = {};
                const anonUser = ({
                    getMPID: () => 'mpid-anon',
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({ userIdentities: {} }),
                    getAllUserAttributes: () => anonAttrs,
                    getConsentState: () => null,
                } as unknown) as IMParticleUser;
                const { mpInstance, identity } = createHeapHarness({
                    prevUser: userA,
                    newUser: anonUser,
                    kits: [heapKit],
                });
                attachPublicSetUserAttribute(anonUser, mpInstance);

                (heapKit as any).onUserIdentified(userA);
                mockHeap.resetIdentity = () => {
                    throw new Error('reset boom');
                };

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: {} },
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );

                expect(mpInstance._Store.activeForwarders).toEqual([]);
                expect((heapKit as any).common.forwardingSuspended).toBe(true);

                mockHeap.resetIdentity = () => {
                    mockHeap.resetCount += 1;
                    mockHeap.identity = null;
                };

                (anonUser as any).setUserAttribute('anonKey', 'anonVal');

                expect(mockHeap.resetCount).toBe(1);
                expect(mockHeap.identity).toBeNull();
                expect(mpInstance._Store.activeForwarders).toEqual([heapKit]);
                expect((heapKit as any).common.forwardingSuspended).toBe(false);
                expect((heapKit as any).common.awaitingFilteredRecovery).toBe(
                    false
                );
                expect(
                    (heapKit as any).common.resetSucceededAwaitingIdentity
                ).toBe(false);
                expect(mockHeap.calls).toEqual([
                    {
                        identity: null,
                        properties: { anonKey: 'anonVal' },
                    },
                ]);

                (heapKit as any).process({
                    EventDataType: 4,
                    EventName: 'anon_event',
                    EventAttributes: { ok: true },
                });
                expect(mockHeap.trackCalls).toEqual([
                    {
                        identity: null,
                        name: 'anon_event',
                        properties: { ok: true },
                    },
                ]);
            });

            it('does not suspend after a successful logout reset with a second active Heap instance when window.heap lacks getIdentity', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKitA = createConfiguredHeapKit(false);
                const heapKitB = createConfiguredHeapKit(false);
                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUserA = createMockUser('mpid-anon-a', false, {});
                const {
                    mpInstance: mpInstanceA,
                    identity: identityA,
                } = createHeapHarness({
                    prevUser: userA,
                    newUser: anonUserA,
                    kits: [heapKitA],
                });
                const mpInstanceB: any = {
                    _instanceName: 'second',
                    _Store: {
                        isEnabled: true,
                        mpid: 'mpid-b',
                        isLoggedIn: false,
                        configuredForwarders: [heapKitB],
                        activeForwarders: [heapKitB],
                    },
                };
                (mpInstanceA as any)._instanceName = 'default_instance';
                (mpInstanceA as any)._instances = {
                    default_instance: mpInstanceA,
                    second: mpInstanceB,
                };
                (window as any).mParticle = mpInstanceA;

                attachPublicSetUserAttribute(anonUserA, mpInstanceA);
                (heapKitA as any).onUserIdentified(userA);
                expect(mockHeap.identity).toBe('user-a');
                mockHeap.calls.length = 0;

                identityA.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon-a',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: {} },
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );

                expect(mockHeap.resetCount).toBe(1);
                expect(mockHeap.identity).toBeNull();
                expect(mpInstanceA._Store.activeForwarders).toEqual([heapKitA]);
                expect((heapKitA as any).common.forwardingSuspended).toBe(
                    false
                );

                (anonUserA as any).setUserAttribute('anonKey', 'anonVal');
                expect(mockHeap.calls).toEqual([
                    {
                        identity: null,
                        properties: { anonKey: 'anonVal' },
                    },
                ]);

                // In steady state (no logout in progress), sibling identify does not block A's events or attributes.
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'user-b',
                });
                (heapKitB as any).onUserIdentified(userB);
                (heapKitA as any).process({
                    EventDataType: 4,
                    EventName: 'steady_event',
                    EventAttributes: { ok: true },
                });
                expect(mockHeap.trackCalls).toEqual([
                    {
                        identity: 'user-b',
                        name: 'steady_event',
                        properties: { ok: true },
                    },
                ]);
            });

            it('skips resetting shared Heap in direct onLogoutComplete when inactive and another instance is active', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKitA = createConfiguredHeapKit(false);
                const heapKitB = createConfiguredHeapKit(false);
                const mpInstanceA: any = {
                    _instanceName: 'default_instance',
                    _Store: {
                        isEnabled: true,
                        configuredForwarders: [heapKitA],
                        activeForwarders: [],
                    },
                };
                const mpInstanceB: any = {
                    _instanceName: 'second',
                    _Store: {
                        isEnabled: true,
                        configuredForwarders: [heapKitB],
                        activeForwarders: [heapKitB],
                    },
                };
                mpInstanceA._instances = {
                    default_instance: mpInstanceA,
                    second: mpInstanceB,
                };
                (window as any).mParticle = mpInstanceA;

                mockHeap.identity = 'user-b';
                (heapKitA as any).common.userAttributes = { stale: 'val' };

                (heapKitA as any).onLogoutComplete();

                expect(mockHeap.resetCount).toBe(0);
                expect(mockHeap.identity).toBe('user-b');
                expect((heapKitA as any).common.userAttributes).toEqual({});
                expect((heapKitA as any).common.forwardingSuspended).toBe(true);
            });

            it('keeps an attribute-filtered inactive kit suspended when logout reset fails until reset succeeds', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);
                heapKit.filteringUserAttributeValue = {
                    userAttributeName: KitFilterHelper.hashAttributeConditionalForwarding(
                        'eligible'
                    ),
                    userAttributeValue: KitFilterHelper.hashAttributeConditionalForwarding(
                        'yes'
                    ),
                    includeOnMatch: true,
                };

                const userA = createMockUser(
                    'mpid-a',
                    true,
                    { customerid: 'user-a' },
                    { eligible: 'yes' }
                );
                const incomingUser = createMockUser(
                    'mpid-anon',
                    false,
                    {},
                    {}
                );
                const { mpInstance, identity } = createHeapHarness({
                    prevUser: userA,
                    newUser: incomingUser,
                    kits: [heapKit],
                });

                attachPublicSetUserAttribute(userA, mpInstance);
                attachPublicSetUserAttribute(incomingUser, mpInstance);

                (heapKit as any).onUserIdentified(userA);
                userA.setUserAttribute('eligible', 'no');
                expect(mpInstance._Store.activeForwarders).toEqual([]);
                expect(mockHeap.identity).toBe('user-a');

                mockHeap.resetIdentity = undefined;

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: {} },
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );

                expect(mpInstance._Store.activeForwarders).toEqual([]);
                expect(mockHeap.identity).toBe('user-a');

                // Even if the incoming user becomes eligible while resetIdentity remains unavailable, dispatch stays suspended.
                incomingUser.setUserAttribute('eligible', 'yes');
                expect(mpInstance._Store.activeForwarders).toEqual([]);
                expect(mockHeap.calls).toEqual([]);

                // Restore resetIdentity while the user is excluded again: identity tears down while the kit remains excluded.
                incomingUser.setUserAttribute('eligible', 'no');
                mockHeap.resetIdentity = () => {
                    mockHeap.resetCount += 1;
                    mockHeap.identity = null;
                };
                mpInstance._Forwarders.initForwarders(
                    {},
                    mpInstance._APIClient.prepareForwardingStats
                );

                expect(mockHeap.resetCount).toBe(1);
                expect(mockHeap.identity).toBeNull();
                expect(mpInstance._Store.activeForwarders).toEqual([]);
            });

            it('keeps Heap suspended through core when resetIdentity is unavailable until reset succeeds', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUser = createMockUser(
                    'mpid-anon',
                    false,
                    {},
                    { freshKey: 'freshVal' }
                );
                const { mpInstance, identity } = createHeapHarness({
                    prevUser: userA,
                    newUser: anonUser,
                    kits: [heapKit],
                });

                (heapKit as any).onUserIdentified(userA);
                mpInstance._Forwarders.handleForwarderUserAttributes(
                    'setUserAttribute',
                    'keyA',
                    'valA'
                );
                mockHeap.resetIdentity = undefined;

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: {} },
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );

                expect(mpInstance._Store.activeForwarders).toEqual([]);
                expect(mockHeap.identity).toBe('user-a');

                mpInstance._Forwarders.handleForwarderUserAttributes(
                    'setUserAttribute',
                    'anonKey',
                    'anonVal'
                );
                expect(mockHeap.calls).toEqual([
                    { identity: 'user-a', properties: { keyA: 'valA' } },
                ]);

                // Once resetIdentity is restored, the next initForwarders recovers safely.
                mockHeap.resetIdentity = () => {
                    mockHeap.resetCount += 1;
                    mockHeap.identity = null;
                };
                mpInstance._Forwarders.initForwarders(
                    {},
                    mpInstance._APIClient.prepareForwardingStats
                );

                expect(mpInstance._Store.activeForwarders).toEqual([heapKit]);
                expect(mockHeap.identity).toBeNull();

                mpInstance._Forwarders.handleForwarderUserAttributes(
                    'setUserAttribute',
                    'freshKey',
                    'freshVal'
                );
                expect(mockHeap.calls).toEqual([
                    { identity: 'user-a', properties: { keyA: 'valA' } },
                    { identity: null, properties: { freshKey: 'freshVal' } },
                ]);
            });

            it('keeps Heap suspended through core when resetIdentity throws until reset succeeds', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUser = createMockUser(
                    'mpid-anon',
                    false,
                    {},
                    { freshKey: 'freshVal' }
                );
                const { mpInstance, identity } = createHeapHarness({
                    prevUser: userA,
                    newUser: anonUser,
                    kits: [heapKit],
                });

                (heapKit as any).onUserIdentified(userA);
                mpInstance._Forwarders.handleForwarderUserAttributes(
                    'setUserAttribute',
                    'keyA',
                    'valA'
                );
                mockHeap.resetIdentity = () => {
                    throw new Error('reset boom');
                };

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: {} },
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );

                expect(mpInstance._Store.activeForwarders).toEqual([]);
                expect(mockHeap.identity).toBe('user-a');

                mpInstance._Forwarders.handleForwarderUserAttributes(
                    'setUserAttribute',
                    'anonKey',
                    'anonVal'
                );
                expect(mockHeap.calls).toEqual([
                    { identity: 'user-a', properties: { keyA: 'valA' } },
                ]);

                mockHeap.resetIdentity = () => {
                    mockHeap.resetCount += 1;
                    mockHeap.identity = null;
                };
                mpInstance._Forwarders.initForwarders(
                    {},
                    mpInstance._APIClient.prepareForwardingStats
                );

                expect(mpInstance._Store.activeForwarders).toEqual([heapKit]);
                expect(mockHeap.identity).toBeNull();

                mpInstance._Forwarders.handleForwarderUserAttributes(
                    'setUserAttribute',
                    'freshKey',
                    'freshVal'
                );
                expect(mockHeap.calls).toEqual([
                    { identity: 'user-a', properties: { keyA: 'valA' } },
                    { identity: null, properties: { freshKey: 'freshVal' } },
                ]);
            });

            it('re-admits Heap on login with userIdentificationType while resetIdentity remains broken and clears stale attributes', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUser = createMockUser('mpid-anon', false, {});
                const userB = createMockUser('mpid-b', true, {
                    [IdentityType.CustomerId]: 'user-b',
                });
                const { mpInstance, identity, setCurrentUser } =
                    createHeapHarness({
                        prevUser: userA,
                        newUser: anonUser,
                        kits: [heapKit],
                    });

                (heapKit as any).onUserIdentified(userA);
                mpInstance._Forwarders.handleForwarderUserAttributes(
                    'setUserAttribute',
                    'keyA',
                    'valA'
                );
                mockHeap.resetIdentity = () => {
                    throw new Error('reset boom');
                };

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: {} },
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );

                expect(mpInstance._Store.activeForwarders).toEqual([]);
                expect(mockHeap.identity).toBe('user-a');

                setCurrentUser(userB);
                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-b',
                            is_logged_in: true,
                            context: null,
                        },
                    },
                    'mpid-anon',
                    null,
                    { userIdentities: { customerid: 'user-b' } },
                    Constants.IdentityMethods.Login,
                    {},
                    false
                );

                expect(mpInstance._Store.activeForwarders).toEqual([heapKit]);
                expect(mockHeap.identifyCalls).toEqual([
                    'user-a',
                    'user-b',
                    'user-b',
                ]);
                expect(mockHeap.identity).toBe('user-b');

                mpInstance._Forwarders.handleForwarderUserAttributes(
                    'setUserAttribute',
                    'keyB',
                    'valB'
                );
                (heapKit as any).process({
                    EventDataType: 4,
                    EventName: 'after_login',
                    EventAttributes: { ok: true },
                });

                expect(mockHeap.calls).toEqual([
                    { identity: 'user-a', properties: { keyA: 'valA' } },
                    { identity: 'user-b', properties: { keyB: 'valB' } },
                ]);
                expect(mockHeap.trackCalls).toEqual([
                    {
                        identity: 'user-b',
                        name: 'after_login',
                        properties: { ok: true },
                    },
                ]);
            });

            it('keeps Heap suspended on login when resetIdentity fails and userIdentificationType is blocked by kit filters', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);
                heapKit.userIdentityFilters = [IdentityType.CustomerId];

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUser = createMockUser('mpid-anon', false, {});
                const userB = createMockUser('mpid-b', true, {
                    [IdentityType.CustomerId]: 'user-b',
                });
                const { mpInstance, identity, setCurrentUser } =
                    createHeapHarness({
                        prevUser: userA,
                        newUser: anonUser,
                        kits: [heapKit],
                    });

                mockHeap.identity = 'user-a';
                mockHeap.resetIdentity = undefined;

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: {} },
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );

                expect(mpInstance._Store.activeForwarders).toEqual([]);

                setCurrentUser(userB);
                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-b',
                            is_logged_in: true,
                            context: null,
                        },
                    },
                    'mpid-anon',
                    null,
                    { userIdentities: { customerid: 'user-b' } },
                    Constants.IdentityMethods.Login,
                    {},
                    false
                );

                expect(mpInstance._Store.activeForwarders).toEqual([]);
                expect(mockHeap.identifyCalls).toEqual([]);
                expect(mockHeap.identity).toBe('user-a');
            });

            it('does not identify or forward on login when resetIdentity fails and the data plan blocks userIdentificationType', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);
                heapKit.userIdentityFilters = [];

                const blockCustomerIdPlan = ({
                    document: {
                        dtpn: {
                            blok: { ev: false, ea: false, ua: false, id: true },
                            vers: {
                                version_document: {
                                    data_points: [
                                        {
                                            match: { type: 'user_identities' },
                                            validator: {
                                                type: 'json_schema',
                                                definition: {
                                                    additionalProperties: false,
                                                    properties: {
                                                        email: {},
                                                    },
                                                },
                                            },
                                        },
                                    ],
                                },
                            },
                        },
                    },
                } as unknown) as KitBlockerDataPlan;

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUser = createMockUser('mpid-anon', false, {});
                const userB = createMockUser('mpid-b', true, {
                    [IdentityType.CustomerId]: 'user-b',
                });
                const { mpInstance, identity, setCurrentUser } =
                    createHeapHarness({
                        prevUser: userA,
                        newUser: anonUser,
                        kits: [heapKit],
                        dataPlan: blockCustomerIdPlan,
                    });

                mockHeap.identity = 'user-a';
                mockHeap.resetIdentity = undefined;

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: {} },
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );

                expect(mpInstance._Store.activeForwarders).toEqual([]);

                setCurrentUser(userB);
                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-b',
                            is_logged_in: true,
                            context: null,
                        },
                    },
                    'mpid-anon',
                    null,
                    { userIdentities: { customerid: 'user-b' } },
                    Constants.IdentityMethods.Login,
                    {},
                    false
                );

                expect(mpInstance._Store.activeForwarders).toEqual([]);
                expect(mockHeap.identifyCalls).toEqual([]);
                expect(mockHeap.identity).toBe('user-a');

                mpInstance._Forwarders.handleForwarderUserAttributes(
                    'setUserAttribute',
                    'keyB',
                    'valB'
                );
                (heapKit as any).process({
                    EventDataType: 4,
                    EventName: 'after_blocked_login',
                    EventAttributes: { blocked: true },
                });
                expect(mockHeap.calls).toEqual([]);
                expect(mockHeap.trackCalls).toEqual([]);
            });

            it('recovers Heap on setUserAttribute after Identity.modify adds userIdentificationType to the anonymous user following a failed logout reset', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                let anonIdentities: Dictionary<string> = {};
                const anonAttrs: Dictionary = {};
                const anonUser = ({
                    getMPID: () => 'mpid-anon',
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({
                        userIdentities: anonIdentities,
                    }),
                    getAllUserAttributes: () => anonAttrs,
                    getConsentState: () => null,
                } as unknown) as IMParticleUser;
                const { mpInstance, identity } = createHeapHarness({
                    prevUser: userA,
                    newUser: anonUser,
                    kits: [heapKit],
                });
                mpInstance._Store.setUserIdentities = jest.fn(
                    (mpid: string, next: Dictionary<string>) => {
                        if (mpid === 'mpid-anon') {
                            anonIdentities = next;
                        }
                    }
                );
                attachPublicSetUserAttribute(anonUser, mpInstance);

                (heapKit as any).onUserIdentified(userA);
                mpInstance._Forwarders.handleForwarderUserAttributes(
                    'setUserAttribute',
                    'keyA',
                    'valA'
                );
                mockHeap.resetIdentity = () => {
                    throw new Error('reset boom');
                };

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: {} },
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );

                expect(mpInstance._Store.activeForwarders).toEqual([]);
                expect(mockHeap.identity).toBe('user-a');

                // Modify adds customerid without changing MPID or isLoggedIn:
                // reinitForwardersOnUserChange skips initForwarders and setForwarderCallbacks skips Heap.
                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-anon',
                    null,
                    { userIdentities: { customerid: 'user-b' } },
                    Constants.IdentityMethods.Modify,
                    {},
                    false
                );

                expect(mpInstance._Store.activeForwarders).toEqual([]);
                expect(mockHeap.identifyCalls).toEqual(['user-a']);

                (anonUser as any).setUserAttribute('keyB', 'valB');

                expect(mpInstance._Store.activeForwarders).toEqual([heapKit]);
                expect(mockHeap.identifyCalls).toEqual(['user-a', 'user-b']);
                expect(mockHeap.identity).toBe('user-b');
                (heapKit as any).process({
                    EventDataType: 4,
                    EventName: 'after_modify',
                    EventAttributes: { ok: true },
                });
                expect(mockHeap.calls).toEqual([
                    { identity: 'user-a', properties: { keyA: 'valA' } },
                    { identity: 'user-b', properties: { keyB: 'valB' } },
                ]);
                expect(mockHeap.trackCalls).toEqual([
                    {
                        identity: 'user-b',
                        name: 'after_modify',
                        properties: { ok: true },
                    },
                ]);
            });

            it('keeps Heap suspended on setUserAttribute after Identity.modify when resetIdentity fails and the data plan blocks userIdentificationType', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);
                heapKit.userIdentityFilters = [];

                const blockCustomerIdPlan = ({
                    document: {
                        dtpn: {
                            blok: { ev: false, ea: false, ua: false, id: true },
                            vers: {
                                version_document: {
                                    data_points: [
                                        {
                                            match: { type: 'user_identities' },
                                            validator: {
                                                type: 'json_schema',
                                                definition: {
                                                    additionalProperties: false,
                                                    properties: {
                                                        email: {},
                                                    },
                                                },
                                            },
                                        },
                                    ],
                                },
                            },
                        },
                    },
                } as unknown) as KitBlockerDataPlan;

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                let anonIdentities: Dictionary<string> = {};
                const anonAttrs: Dictionary = {};
                const anonUser = ({
                    getMPID: () => 'mpid-anon',
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({
                        userIdentities: anonIdentities,
                    }),
                    getAllUserAttributes: () => anonAttrs,
                    getConsentState: () => null,
                } as unknown) as IMParticleUser;
                const { mpInstance, identity } = createHeapHarness({
                    prevUser: userA,
                    newUser: anonUser,
                    kits: [heapKit],
                    dataPlan: blockCustomerIdPlan,
                });
                mpInstance._Store.setUserIdentities = jest.fn(
                    (mpid: string, next: Dictionary<string>) => {
                        if (mpid === 'mpid-anon') {
                            anonIdentities = next;
                        }
                    }
                );
                attachPublicSetUserAttribute(anonUser, mpInstance);

                mockHeap.identity = 'user-a';
                mockHeap.resetIdentity = undefined;

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: {} },
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-anon',
                    null,
                    { userIdentities: { customerid: 'user-b' } },
                    Constants.IdentityMethods.Modify,
                    {},
                    false
                );

                (anonUser as any).setUserAttribute('keyB', 'valB');

                expect(mpInstance._Store.activeForwarders).toEqual([]);
                expect(mockHeap.identifyCalls).toEqual([]);
                expect(mockHeap.identity).toBe('user-a');
                expect(mockHeap.calls).toEqual([]);
                expect(mockHeap.trackCalls).toEqual([]);
            });

            it('keeps Heap suspended on setUserAttribute after Identity.modify when excludeAnonymousUser is true and user remains anonymous', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(true);

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                let anonIdentities: Dictionary<string> = {};
                const anonAttrs: Dictionary = {};
                const anonUser = ({
                    getMPID: () => 'mpid-anon',
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({
                        userIdentities: anonIdentities,
                    }),
                    getAllUserAttributes: () => anonAttrs,
                    getConsentState: () => null,
                } as unknown) as IMParticleUser;
                const { mpInstance, identity } = createHeapHarness({
                    prevUser: userA,
                    newUser: anonUser,
                    kits: [heapKit],
                });
                mpInstance._Store.setUserIdentities = jest.fn(
                    (mpid: string, next: Dictionary<string>) => {
                        if (mpid === 'mpid-anon') {
                            anonIdentities = next;
                        }
                    }
                );
                attachPublicSetUserAttribute(anonUser, mpInstance);

                (heapKit as any).onUserIdentified(userA);
                mockHeap.resetIdentity = () => {
                    throw new Error('reset boom');
                };

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: {} },
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-anon',
                    null,
                    { userIdentities: { customerid: 'user-b' } },
                    Constants.IdentityMethods.Modify,
                    {},
                    false
                );

                (anonUser as any).setUserAttribute('keyB', 'valB');

                expect(mpInstance._Store.activeForwarders).toEqual([]);
                expect(mockHeap.identifyCalls).toEqual(['user-a']);
                expect(mockHeap.identity).toBe('user-a');
                expect(mockHeap.calls).toEqual([]);
            });

            it('keeps Heap suspended on setUserAttribute after failed logout reset while opted out', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                let anonIdentities: Dictionary<string> = {};
                const anonAttrs: Dictionary = {};
                const anonUser = ({
                    getMPID: () => 'mpid-anon',
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({
                        userIdentities: anonIdentities,
                    }),
                    getAllUserAttributes: () => anonAttrs,
                    getConsentState: () => null,
                } as unknown) as IMParticleUser;
                const { mpInstance, identity } = createHeapHarness({
                    prevUser: userA,
                    newUser: anonUser,
                    kits: [heapKit],
                });
                mpInstance._Store.setUserIdentities = jest.fn(
                    (mpid: string, next: Dictionary<string>) => {
                        if (mpid === 'mpid-anon') {
                            anonIdentities = next;
                        }
                    }
                );
                attachPublicSetUserAttribute(anonUser, mpInstance);

                (heapKit as any).onUserIdentified(userA);
                mockHeap.resetIdentity = () => {
                    throw new Error('reset boom');
                };

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: {} },
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );

                mpInstance._Store.isEnabled = false;
                anonIdentities = { [IdentityType.CustomerId]: 'user-b' };

                (anonUser as any).setUserAttribute('keyB', 'valB');

                expect(mpInstance._Store.activeForwarders).toEqual([]);
                expect(mockHeap.identifyCalls).toEqual(['user-a']);
                expect(mockHeap.identity).toBe('user-a');
                expect(mockHeap.calls).toEqual([]);
            });

            it('keeps Heap active on login after failed logout reset when initForwarders is re-entered by another kit', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);
                heapKit.settings.PriorityValue = 10;

                const reentrantKit = createRecordingKit();
                reentrantKit.name = 'ReentrantKit';
                reentrantKit.id = 99;
                reentrantKit.settings.PriorityValue = 0;
                reentrantKit.initialized = false;
                let reentered = false;

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUser = createMockUser('mpid-anon', false, {});
                const userB = createMockUser('mpid-b', true, {
                    [IdentityType.CustomerId]: 'user-b',
                });
                const { mpInstance, identity, setCurrentUser } =
                    createHeapHarness({
                        prevUser: userA,
                        newUser: anonUser,
                        kits: [heapKit, reentrantKit],
                        activeForwarders: [heapKit],
                    });

                const originalReentrantInit = reentrantKit.init;
                reentrantKit.init = function(
                    ...args: Parameters<typeof originalReentrantInit>
                ) {
                    const res = originalReentrantInit.apply(this, args);
                    if (!reentered) {
                        reentered = true;
                        mpInstance._Forwarders.initForwarders(
                            mpInstance.Identity.getCurrentUser().getUserIdentities()
                                .userIdentities,
                            mpInstance._APIClient.prepareForwardingStats
                        );
                    }
                    return res;
                };

                (heapKit as any).onUserIdentified(userA);
                mpInstance._Forwarders.handleForwarderUserAttributes(
                    'setUserAttribute',
                    'keyA',
                    'valA'
                );
                mockHeap.resetIdentity = () => {
                    throw new Error('reset boom');
                };

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: {} },
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );

                expect(mpInstance._Store.activeForwarders).not.toContain(
                    heapKit
                );

                // Re-arm reentrantKit so its init re-enters initForwarders during userB's login pass,
                // triggering core's phase-4 rebuild before setForwarderCallbacks runs.
                reentrantKit.initialized = false;
                reentered = false;
                setCurrentUser(userB);
                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-b',
                            is_logged_in: true,
                            context: null,
                        },
                    },
                    'mpid-anon',
                    null,
                    { userIdentities: { customerid: 'user-b' } },
                    Constants.IdentityMethods.Login,
                    {},
                    false
                );

                expect(reentered).toBe(true);
                expect(mpInstance._Store.activeForwarders).toContain(heapKit);
                expect(mockHeap.identity).toBe('user-b');

                mpInstance._Forwarders.handleForwarderUserAttributes(
                    'setUserAttribute',
                    'keyB',
                    'valB'
                );
                (heapKit as any).process({
                    EventDataType: 4,
                    EventName: 'after_reentrant_login',
                    EventAttributes: { ok: true },
                });
                expect(mockHeap.calls).toEqual([
                    { identity: 'user-a', properties: { keyA: 'valA' } },
                    { identity: 'user-b', properties: { keyB: 'valB' } },
                ]);
                expect(mockHeap.trackCalls).toEqual([
                    {
                        identity: 'user-b',
                        name: 'after_reentrant_login',
                        properties: { ok: true },
                    },
                ]);
            });

            it('keeps Heap active on login after failed logout reset when a higher-priority kit re-enters initForwarders before Heap phase 3', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);
                heapKit.settings.PriorityValue = 0;

                const reentrantKit = createRecordingKit();
                reentrantKit.name = 'HighPriorityReentrantKit';
                reentrantKit.id = 98;
                reentrantKit.settings.PriorityValue = 10;
                reentrantKit.initialized = false;
                let reentered = false;

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUser = createMockUser('mpid-anon', false, {});
                const userB = createMockUser('mpid-b', true, {
                    [IdentityType.CustomerId]: 'user-b',
                });
                const { mpInstance, identity, setCurrentUser } =
                    createHeapHarness({
                        prevUser: userA,
                        newUser: anonUser,
                        kits: [reentrantKit, heapKit],
                        activeForwarders: [heapKit],
                    });

                const originalReentrantInit = reentrantKit.init;
                reentrantKit.init = function(
                    ...args: Parameters<typeof originalReentrantInit>
                ) {
                    const res = originalReentrantInit.apply(this, args);
                    if (!reentered) {
                        reentered = true;
                        mpInstance._Forwarders.initForwarders(
                            mpInstance.Identity.getCurrentUser().getUserIdentities()
                                .userIdentities,
                            mpInstance._APIClient.prepareForwardingStats
                        );
                    }
                    return res;
                };

                (heapKit as any).onUserIdentified(userA);
                mpInstance._Forwarders.handleForwarderUserAttributes(
                    'setUserAttribute',
                    'keyA',
                    'valA'
                );
                mockHeap.resetIdentity = () => {
                    throw new Error('reset boom');
                };

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: {} },
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );

                reentrantKit.initialized = false;
                reentered = false;
                setCurrentUser(userB);
                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-b',
                            is_logged_in: true,
                            context: null,
                        },
                    },
                    'mpid-anon',
                    null,
                    { userIdentities: { customerid: 'user-b' } },
                    Constants.IdentityMethods.Login,
                    {},
                    false
                );

                expect(reentered).toBe(true);
                expect(mpInstance._Store.activeForwarders).toContain(heapKit);
                expect(mockHeap.identity).toBe('user-b');

                mpInstance._Forwarders.handleForwarderUserAttributes(
                    'setUserAttribute',
                    'keyB',
                    'valB'
                );
                expect(mockHeap.calls).toEqual([
                    { identity: 'user-a', properties: { keyA: 'valA' } },
                    { identity: 'user-b', properties: { keyB: 'valB' } },
                ]);
            });

            it('keeps Heap active without recursing when window.heap.identify re-enters initForwarders during recovery', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUser = createMockUser('mpid-anon', false, {});
                const userB = createMockUser('mpid-b', true, {
                    [IdentityType.CustomerId]: 'user-b',
                });
                const { mpInstance, identity, setCurrentUser } =
                    createHeapHarness({
                        prevUser: userA,
                        newUser: anonUser,
                        kits: [heapKit],
                    });

                (heapKit as any).onUserIdentified(userA);
                mockHeap.resetIdentity = () => {
                    throw new Error('reset boom');
                };

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: {} },
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );

                let reentered = false;
                const originalIdentify = mockHeap.identify;
                mockHeap.identify = (id: string) => {
                    originalIdentify(id);
                    if (id === 'user-b' && !reentered) {
                        reentered = true;
                        mpInstance._Forwarders.initForwarders(
                            mpInstance.Identity.getCurrentUser().getUserIdentities()
                                .userIdentities,
                            mpInstance._APIClient.prepareForwardingStats
                        );
                    }
                };

                setCurrentUser(userB);
                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-b',
                            is_logged_in: true,
                            context: null,
                        },
                    },
                    'mpid-anon',
                    null,
                    { userIdentities: { customerid: 'user-b' } },
                    Constants.IdentityMethods.Login,
                    {},
                    false
                );

                expect(reentered).toBe(true);
                expect(mpInstance._Store.activeForwarders).toEqual([heapKit]);
                expect(mockHeap.identity).toBe('user-b');
            });

            it('identifies the incoming user on setUserAttribute after Identity.modify when resetIdentity recovers before the setter', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                let anonIdentities: Dictionary<string> = {};
                const anonAttrs: Dictionary = {};
                const anonUser = ({
                    getMPID: () => 'mpid-anon',
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({
                        userIdentities: anonIdentities,
                    }),
                    getAllUserAttributes: () => anonAttrs,
                    getConsentState: () => null,
                } as unknown) as IMParticleUser;
                const { mpInstance, identity } = createHeapHarness({
                    prevUser: userA,
                    newUser: anonUser,
                    kits: [heapKit],
                });
                mpInstance._Store.setUserIdentities = jest.fn(
                    (mpid: string, next: Dictionary<string>) => {
                        if (mpid === 'mpid-anon') {
                            anonIdentities = next;
                        }
                    }
                );
                attachPublicSetUserAttribute(anonUser, mpInstance);

                (heapKit as any).onUserIdentified(userA);
                mockHeap.resetIdentity = () => {
                    throw new Error('reset boom');
                };

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: {} },
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-anon',
                    null,
                    { userIdentities: { customerid: 'user-b' } },
                    Constants.IdentityMethods.Modify,
                    {},
                    false
                );

                mockHeap.resetIdentity = () => {
                    mockHeap.resetCount += 1;
                    mockHeap.identity = null;
                };

                (anonUser as any).setUserAttribute('keyB', 'valB');

                expect(mockHeap.resetCount).toBe(1);
                expect(mpInstance._Store.activeForwarders).toEqual([heapKit]);
                expect(mockHeap.identifyCalls).toEqual(['user-a', 'user-b']);
                expect(mockHeap.identity).toBe('user-b');
                expect(mockHeap.calls).toEqual([
                    { identity: 'user-b', properties: { keyB: 'valB' } },
                ]);
            });

            it('resets Heap identity and clears cached attributes on a no-hook core when an identify brings in an email user with is_logged_in=false who later logs out', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);
                heapKit.settings.userIdentificationType = 'email';
                heapKit.init(
                    heapKit.settings,
                    jest.fn(),
                    false,
                    null,
                    {},
                    [],
                    '1.0.0',
                    'test-app',
                    {},
                    'client-1'
                );
                heapKit.initialized = true;

                const userA = createMockUser('mpid-a', true, {
                    email: 'user-a@example.com',
                });
                const userC = createMockUser('mpid-c', false, {
                    [IdentityType.Email]: 'user-c@example.com',
                });
                const anonUser = createMockUser('mpid-anon', false, {});
                const { mpInstance, identity, setCurrentUser } =
                    createHeapHarness({
                        prevUser: userA,
                        newUser: userC,
                        kits: [heapKit],
                    });

                // Simulate an older core without _lt.
                delete (mpInstance._Forwarders as any)._lt;
                delete (heapKit as any)._lt;

                (heapKit as any).onUserIdentified(userA);
                mpInstance._Forwarders.handleForwarderUserAttributes(
                    'setUserAttribute',
                    'keyA',
                    'valA'
                );

                // Identify brings in C with an email but is_logged_in: false.
                setCurrentUser(userC);
                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-c',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: { email: 'user-c@example.com' } },
                    Constants.IdentityMethods.Identify,
                    {},
                    false
                );
                expect(mockHeap.identity).toBe('user-c@example.com');
                mpInstance._Forwarders.handleForwarderUserAttributes(
                    'setUserAttribute',
                    'keyC',
                    'valC'
                );

                // C logs out: onLogoutComplete must still reset Heap identity and clear cached attributes.
                setCurrentUser(anonUser);
                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-c',
                    null,
                    { userIdentities: {} },
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );

                expect(mockHeap.resetCount).toBe(1);
                expect(mockHeap.identity).toBeNull();
                mpInstance._Forwarders.handleForwarderUserAttributes(
                    'setUserAttribute',
                    'anonKey',
                    'anonVal'
                );
                expect(mockHeap.calls).toEqual([
                    {
                        identity: 'user-a@example.com',
                        properties: { keyA: 'valA' },
                    },
                    {
                        identity: 'user-c@example.com',
                        properties: { keyC: 'valC' },
                    },
                    {
                        identity: null,
                        properties: { anonKey: 'anonVal' },
                    },
                ]);
            });

            it('recovers via core-filtered onUserIdentified on a two-argument _lt core after a failed logout reset while keeping forwardingSuspended true until recovery', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);
                const originalLt = (heapKit as any)._lt;
                (heapKit as any)._lt = function(phase: number, store: any) {
                    return originalLt(phase, store);
                };

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUser = createMockUser('mpid-anon', false, {});
                const userB = createMockUser('mpid-b', true, {
                    [IdentityType.CustomerId]: 'user-b',
                });
                const { mpInstance, identity, setCurrentUser } =
                    createHeapHarness({
                        prevUser: userA,
                        newUser: anonUser,
                        kits: [heapKit],
                    });

                mockHeap.identity = 'user-a';
                mockHeap.resetIdentity = () => {
                    throw new Error('reset boom');
                };

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: {} },
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );

                expect(mpInstance._Store.activeForwarders).toEqual([]);
                expect(mockHeap.identity).toBe('user-a');
                expect((heapKit as any).common.forwardingSuspended).toBe(true);
                expect((heapKit as any).common.awaitingFilteredRecovery).toBe(
                    false
                );

                setCurrentUser(userB);
                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-b',
                            is_logged_in: true,
                            context: null,
                        },
                    },
                    'mpid-anon',
                    null,
                    { userIdentities: { customerid: 'user-b' } },
                    Constants.IdentityMethods.Login,
                    {},
                    false
                );

                expect(mpInstance._Store.activeForwarders).toEqual([heapKit]);
                expect(mockHeap.identifyCalls).toEqual(['user-b']);
                expect(mockHeap.identity).toBe('user-b');
                expect((heapKit as any).common.forwardingSuspended).toBe(false);
                expect((heapKit as any).common.awaitingFilteredRecovery).toBe(
                    false
                );
            });

            it('keeps forwarding suspended and sends zero heap.identify calls on a two-argument _lt core when a data plan blocks customerid', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);
                const originalLt = (heapKit as any)._lt;
                (heapKit as any)._lt = function(phase: number, store: any) {
                    return originalLt(phase, store);
                };

                const blockCustomerIdPlan = ({
                    document: {
                        dtpn: {
                            blok: { ev: false, ea: false, ua: false, id: true },
                            vers: {
                                version_document: {
                                    data_points: [
                                        {
                                            match: { type: 'user_identities' },
                                            validator: {
                                                type: 'json_schema',
                                                definition: {
                                                    additionalProperties: false,
                                                    properties: {
                                                        email: {},
                                                    },
                                                },
                                            },
                                        },
                                    ],
                                },
                            },
                        },
                    },
                } as unknown) as KitBlockerDataPlan;

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const anonUser = createMockUser('mpid-anon', false, {});
                const userB = createMockUser('mpid-b', true, {
                    [IdentityType.CustomerId]: 'user-b',
                });
                const { mpInstance, identity, setCurrentUser } =
                    createHeapHarness({
                        prevUser: userA,
                        newUser: anonUser,
                        kits: [heapKit],
                        dataPlan: blockCustomerIdPlan,
                    });

                mockHeap.identity = 'user-a';
                mockHeap.resetIdentity = () => {
                    throw new Error('reset boom');
                };

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-anon',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: {} },
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );

                expect(mpInstance._Store.activeForwarders).toEqual([]);
                expect(mockHeap.identity).toBe('user-a');

                setCurrentUser(userB);
                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-b',
                            is_logged_in: true,
                            context: null,
                        },
                    },
                    'mpid-anon',
                    null,
                    { userIdentities: { customerid: 'user-b' } },
                    Constants.IdentityMethods.Login,
                    {},
                    false
                );

                expect(mockHeap.identifyCalls).toEqual([]);
                expect(mockHeap.identity).toBe('user-a');
                expect((heapKit as any).common.forwardingSuspended).toBe(true);
                expect((heapKit as any).common.awaitingFilteredRecovery).toBe(
                    false
                );
            });

            it('excludes Heap via core filters on a two-argument _lt core when consent, excludeAnonymousUser, or filteringUserAttributeValue denies the user', () => {
                const cases: Array<{
                    name: string;
                    setup: (kit: ConfiguredKit) => void;
                    isEnabledForUserConsent?: (
                        rules: any,
                        user: any
                    ) => boolean;
                    incomingUser: IMParticleUser;
                }> = [
                    {
                        name: 'consent denied',
                        setup: () => {},
                        isEnabledForUserConsent: (_rules, user) =>
                            user.getMPID() !== 'mpid-b',
                        incomingUser: createMockUser('mpid-b', true, {
                            [IdentityType.CustomerId]: 'user-b',
                        }),
                    },
                    {
                        name: 'excludeAnonymousUser',
                        setup: kit => {
                            kit.excludeAnonymousUser = true;
                        },
                        incomingUser: createMockUser('mpid-b', false, {
                            [IdentityType.CustomerId]: 'user-b',
                        }),
                    },
                    {
                        name: 'filteringUserAttributeValue',
                        setup: kit => {
                            kit.filteringUserAttributeValue = {
                                userAttributeName: KitFilterHelper.hashAttributeConditionalForwarding(
                                    'eligible'
                                ),
                                userAttributeValue: KitFilterHelper.hashAttributeConditionalForwarding(
                                    'yes'
                                ),
                                includeOnMatch: true,
                            };
                        },
                        incomingUser: createMockUser(
                            'mpid-b',
                            true,
                            { [IdentityType.CustomerId]: 'user-b' },
                            { eligible: 'no' }
                        ),
                    },
                ];

                cases.forEach(tc => {
                    const mockHeap = createMockHeap();
                    (window as any).heap = mockHeap;
                    const heapKit = createConfiguredHeapKit(false);
                    tc.setup(heapKit);
                    const originalLt = (heapKit as any)._lt;
                    (heapKit as any)._lt = function(phase: number, store: any) {
                        return originalLt(phase, store);
                    };

                    const userA = createMockUser(
                        'mpid-a',
                        true,
                        { customerid: 'user-a' },
                        { eligible: 'yes' }
                    );
                    const anonUser = createMockUser('mpid-anon', false, {});
                    const { mpInstance, identity, setCurrentUser } =
                        createHeapHarness({
                            prevUser: userA,
                            newUser: anonUser,
                            kits: [heapKit],
                            isEnabledForUserConsent: tc.isEnabledForUserConsent,
                        });

                    mockHeap.identity = 'user-a';
                    mockHeap.resetIdentity = () => {
                        throw new Error('reset boom');
                    };

                    identity.parseIdentityResponse(
                        {
                            status: 200,
                            responseText: {
                                mpid: 'mpid-anon',
                                is_logged_in: false,
                                context: null,
                            },
                        },
                        'mpid-a',
                        null,
                        { userIdentities: {} },
                        Constants.IdentityMethods.Logout,
                        {},
                        false
                    );

                    expect(mpInstance._Store.activeForwarders).toEqual([]);
                    setCurrentUser(tc.incomingUser);
                    identity.parseIdentityResponse(
                        {
                            status: 200,
                            responseText: {
                                mpid: 'mpid-b',
                                is_logged_in: tc.incomingUser.isLoggedIn(),
                                context: null,
                            },
                        },
                        'mpid-anon',
                        null,
                        { userIdentities: { customerid: 'user-b' } },
                        Constants.IdentityMethods.Login,
                        {},
                        false
                    );

                    expect(mpInstance._Store.activeForwarders).toEqual([]);
                    expect(mockHeap.identifyCalls).toEqual([]);
                    expect(mockHeap.identity).toBe('user-a');
                    expect((heapKit as any).common.forwardingSuspended).toBe(
                        true
                    );
                });
            });

            it('fails closed on a three-argument _lt(phase, store, null) core and agrees between phase 4 and phase 3 while awaitingFilteredRecovery is true', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);
                const store: any = {
                    isEnabled: true,
                    activeForwarders: [heapKit],
                    mpid: 'mpid-a',
                };
                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                (heapKit as any).onUserIdentified(userA);
                mockHeap.resetIdentity = () => {
                    throw new Error('reset boom');
                };

                expect((heapKit as any)._lt(0, store)).toBe(true);
                expect((heapKit as any)._lt(1, store)).toBe(true);
                expect((heapKit as any)._lt(3, store, null)).toBe(false);
                expect((heapKit as any).common.awaitingFilteredRecovery).toBe(
                    false
                );
                expect((heapKit as any).common.forwardingSuspended).toBe(true);
                expect((heapKit as any)._lt(4, store)).toBe(false);

                expect((heapKit as any)._lt(3, store, () => null)).toBe(false);
                expect((heapKit as any).common.awaitingFilteredRecovery).toBe(
                    false
                );
                expect((heapKit as any)._lt(4, store)).toBe(false);

                expect((heapKit as any)._lt(3, store)).toBe(true);
                expect((heapKit as any).common.forwardingSuspended).toBe(true);
                expect((heapKit as any).common.awaitingFilteredRecovery).toBe(
                    true
                );
                expect((heapKit as any)._lt(4, store)).toBe(true);

                // A new logout (phase 0) clears awaitingFilteredRecovery immediately.
                expect((heapKit as any)._lt(0, store)).toBe(true);
                expect((heapKit as any).common.awaitingFilteredRecovery).toBe(
                    false
                );
                expect((heapKit as any)._lt(4, store)).toBe(false);
            });

            it('preserves incoming attributes set in onUserAlias during direct login from A to B while dropping departing-only and mismatched attributes', () => {
                const mockHeap = createMockHeap();
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);

                const userA = createMockUser(
                    'mpid-a',
                    true,
                    {
                        customerid: 'user-a',
                    },
                    {}
                );
                const userB = createMockUser(
                    'mpid-b',
                    true,
                    {
                        [IdentityType.CustomerId]: 'user-b',
                    },
                    {
                        sharedSame: 'sameVal',
                        sharedDiff: 'valB',
                    }
                );
                const { mpInstance, identity } = createHeapHarness({
                    prevUser: userA,
                    newUser: userB,
                    kits: [heapKit],
                });

                attachPublicSetUserAttribute(userA, mpInstance);
                attachPublicSetUserAttribute(userB, mpInstance);
                (userB as any).setUserAttributeList = (
                    key: string,
                    values: string[]
                ) => {
                    const copy = values.slice();
                    userB.getAllUserAttributes()[key] = copy;
                    mpInstance._Forwarders.initForwarders(
                        mpInstance.Identity.getCurrentUser().getUserIdentities()
                            .userIdentities,
                        mpInstance._APIClient.prepareForwardingStats
                    );
                    mpInstance._Forwarders.handleForwarderUserAttributes(
                        'setUserAttribute',
                        key,
                        copy as any
                    );
                };

                (heapKit as any).onUserIdentified(userA);
                mpInstance._Forwarders.handleForwarderUserAttributes(
                    'setUserAttribute',
                    'keyA',
                    'valA'
                );
                mpInstance._Forwarders.handleForwarderUserAttributes(
                    'setUserAttribute',
                    'sharedSame',
                    'sameVal'
                );
                mpInstance._Forwarders.handleForwarderUserAttributes(
                    'setUserAttribute',
                    'sharedDiff',
                    'valA'
                );

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-b',
                            is_logged_in: true,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    {
                        userIdentities: { customerid: 'user-b' },
                        onUserAlias: (
                            _previousUser: IMParticleUser,
                            newUser: IMParticleUser
                        ) => {
                            newUser.setUserAttribute('aliasKey', 'aliasVal');
                            newUser.setUserAttributeList('aliasList', [
                                'x',
                                'y',
                            ]);
                        },
                    } as any,
                    Constants.IdentityMethods.Login,
                    {},
                    false
                );

                expect(mockHeap.resetCount).toBe(1);
                expect(mockHeap.identity).toBe('user-b');

                mpInstance._Forwarders.handleForwarderUserAttributes(
                    'setUserAttribute',
                    'nextKey',
                    'nextVal'
                );

                expect(mockHeap.calls[mockHeap.calls.length - 1]).toEqual({
                    identity: 'user-b',
                    properties: {
                        aliasKey: 'aliasVal',
                        aliasList: ['x', 'y'],
                        nextKey: 'nextVal',
                    },
                });
            });

            it('sends an attribute set in onUserAlias without another attribute being set', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const userB = createMockUser('mpid-b', true, {
                    [IdentityType.CustomerId]: 'user-b',
                });
                const { mpInstance, identity } = createHeapHarness({
                    prevUser: userA,
                    newUser: userB,
                    kits: [heapKit],
                });
                attachPublicSetUserAttribute(userA, mpInstance);
                attachPublicSetUserAttribute(userB, mpInstance);

                (heapKit as any).onUserIdentified(userA);
                mockHeap.calls.length = 0;

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-b',
                            is_logged_in: true,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    {
                        userIdentities: { customerid: 'user-b' },
                        onUserAlias: (
                            _previousUser: IMParticleUser,
                            newUser: IMParticleUser
                        ) => {
                            newUser.setUserAttribute('aliasKey', 'aliasVal');
                        },
                    } as any,
                    Constants.IdentityMethods.Login,
                    {},
                    false
                );

                expect(mockHeap.resetCount).toBe(1);
                expect(mockHeap.identity).toBe('user-b');
                expect(mockHeap.calls).toEqual([
                    {
                        identity: null,
                        properties: {
                            aliasKey: 'aliasVal',
                        },
                    },
                ]);
            });

            it('never sends a departing user attribute set in onUserAlias to the incoming user', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const userB = createMockUser('mpid-b', true, {
                    [IdentityType.CustomerId]: 'user-b',
                });
                const { mpInstance, identity } = createHeapHarness({
                    prevUser: userA,
                    newUser: userB,
                    kits: [heapKit],
                });
                attachPublicSetUserAttribute(userA, mpInstance);
                attachPublicSetUserAttribute(userB, mpInstance);

                (heapKit as any).onUserIdentified(userA);
                mockHeap.calls.length = 0;

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-b',
                            is_logged_in: true,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    {
                        userIdentities: { customerid: 'user-b' },
                        onUserAlias: (
                            previousUser: IMParticleUser,
                            newUser: IMParticleUser
                        ) => {
                            previousUser.setUserAttribute(
                                'departingKey',
                                'secret'
                            );
                            newUser.setUserAttribute('aliasKey', 'aliasVal');
                            previousUser.setUserAttribute(
                                'departingKey',
                                'secret2'
                            );
                        },
                    } as any,
                    Constants.IdentityMethods.Login,
                    {},
                    false
                );

                expect(mockHeap.resetCount).toBe(1);
                expect(mockHeap.identity).toBe('user-b');
                expect(mockHeap.calls).toEqual([
                    {
                        identity: null,
                        properties: {
                            aliasKey: 'aliasVal',
                        },
                    },
                ]);
            });

            it('never sends an excluded user attribute set in onUserAlias when the earlier user signs back in', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(true);

                const userA = createMockUser('mpid-a', false, {});
                const userB = createMockUser('mpid-b', true, {
                    [IdentityType.CustomerId]: 'user-b',
                });
                const {
                    mpInstance,
                    identity,
                    setCurrentUser,
                } = createHeapHarness({
                    prevUser: userB,
                    newUser: userA,
                    kits: [heapKit],
                });
                attachPublicSetUserAttribute(userA, mpInstance);
                attachPublicSetUserAttribute(userB, mpInstance);

                (heapKit as any).onUserIdentified(userB);
                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-a',
                            is_logged_in: false,
                            context: null,
                        },
                    },
                    'mpid-b',
                    null,
                    { userIdentities: {} },
                    Constants.IdentityMethods.Logout,
                    {},
                    false
                );
                expect(mpInstance._Store.activeForwarders).toEqual([]);
                mockHeap.calls.length = 0;
                (mpInstance._Persistence
                    .swapCurrentUser as jest.Mock).mockImplementationOnce(
                    () => {
                        setCurrentUser(userB);
                    }
                );

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-b',
                            is_logged_in: true,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    {
                        userIdentities: { customerid: 'user-b' },
                        onUserAlias: (
                            previousUser: IMParticleUser,
                            newUser: IMParticleUser
                        ) => {
                            previousUser.setUserAttribute(
                                'departingKey',
                                'secret'
                            );
                            newUser.setUserAttribute('aliasKey', 'aliasVal');
                            previousUser.setUserAttribute(
                                'departingKey',
                                'secret2'
                            );
                        },
                    } as any,
                    Constants.IdentityMethods.Login,
                    {},
                    false
                );

                expect(mockHeap.identity).toBe('user-b');
                expect(JSON.stringify(mockHeap.calls)).not.toContain(
                    'departingKey'
                );
                expect(mockHeap.calls).toEqual([
                    {
                        identity: null,
                        properties: {
                            aliasKey: 'aliasVal',
                        },
                    },
                ]);
            });

            it('resets a Heap restored as user-a when user-b signs in directly without an earlier callback', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const userB = createMockUser('mpid-b', true, {
                    email: 'b@example.com',
                });
                createHeapHarness({
                    prevUser: userA,
                    newUser: userA,
                    kits: [],
                });
                const heapKit = createConfiguredHeapKit(false);
                const { mpInstance, identity } = createHeapHarness({
                    prevUser: userA,
                    newUser: userB,
                    kits: [heapKit],
                });
                attachPublicSetUserAttribute(userA, mpInstance);
                attachPublicSetUserAttribute(userB, mpInstance);

                mockHeap.identity = 'user-a';
                mockHeap.calls.length = 0;

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-b',
                            is_logged_in: true,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    {
                        userIdentities: { email: 'b@example.com' },
                        onUserAlias: (
                            _previousUser: IMParticleUser,
                            newUser: IMParticleUser
                        ) => {
                            newUser.setUserAttribute('aliasKey', 'aliasVal');
                        },
                    } as any,
                    Constants.IdentityMethods.Login,
                    {},
                    false
                );

                expect(mockHeap.resetCount).toBe(1);
                expect(mockHeap.identity).toBeNull();
                expect(mockHeap.calls).toEqual([
                    {
                        identity: null,
                        properties: {
                            aliasKey: 'aliasVal',
                        },
                    },
                ]);
            });

            it('still sends a restored user attribute when saving it fails', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;

                const userA = createMockUser('mpid-a', true, {
                    [IdentityType.CustomerId]: 'user-a',
                });
                const { mpInstance, identity } = createHeapHarness({
                    prevUser: userA,
                    newUser: userA,
                    kits: [],
                });
                const heapKit = createConfiguredHeapKit(false);
                mpInstance._Store.configuredForwarders.push(heapKit);
                mpInstance._Store.activeForwarders.push(heapKit);
                mockHeap.identity = 'user-a';

                // Exercise the real IdentityAPI.getCurrentUser().setUserAttribute setter
                // with _Store.setUserAttributes stubbed as a no-op (silent persistence failure).
                (mpInstance._Store as any).devToken = 'test-dev-token';
                (mpInstance as any)._SessionManager = {
                    resetSessionTimer: jest.fn(),
                };
                const setUserAttributesStub = jest.fn();
                (mpInstance._Store as any).setUserAttributes = setUserAttributesStub;
                (mpInstance._Store as any).getUserAttributes = () => ({});
                (mpInstance._Store as any).getUserIdentities = () => ({
                    [IdentityType.CustomerId]: 'user-a',
                });
                mpInstance.Identity.getCurrentUser = () =>
                    identity.IdentityAPI.getCurrentUser();

                mpInstance.Identity.getCurrentUser().setUserAttribute(
                    'plan',
                    'pro'
                );
                expect(setUserAttributesStub).toHaveBeenCalledWith('mpid-a', {
                    plan: 'pro',
                });
                expect(mockHeap.resetCount).toBe(0);
                expect(mockHeap.calls).toEqual([
                    { identity: 'user-a', properties: { plan: 'pro' } },
                ]);
            });

            it('resets Heap when a user with no customerid signs in directly after user-a', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const userNoCust = createMockUser('mpid-b', true, {
                    email: 'no-cust@example.com',
                });
                const {
                    mpInstance,
                    identity,
                    setCurrentUser,
                } = createHeapHarness({
                    prevUser: userA,
                    newUser: userNoCust,
                    kits: [heapKit],
                });
                (window as any).mParticle = mpInstance;

                (heapKit as any).onUserIdentified(userA);
                mpInstance._Forwarders.handleForwarderUserAttributes(
                    'setUserAttribute',
                    'keyA',
                    'valA'
                );
                mockHeap.calls.length = 0;
                mockHeap.trackCalls.length = 0;

                setCurrentUser(userNoCust);
                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-b',
                            is_logged_in: true,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: { email: 'no-cust@example.com' } } as any,
                    Constants.IdentityMethods.Login,
                    {},
                    false
                );

                expect(mockHeap.resetCount).toBe(1);
                expect(mockHeap.identity).toBeNull();

                mpInstance._Forwarders.handleForwarderUserAttributes(
                    'setUserAttribute',
                    'plan',
                    'free'
                );
                mpInstance._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'No CustomerId Event',
                    MPID: 'mpid-b',
                } as any);

                expect(mockHeap.calls).toEqual([
                    {
                        identity: null,
                        properties: {
                            plan: 'free',
                        },
                    },
                ]);
                expect(mockHeap.trackCalls).toEqual([
                    {
                        identity: null,
                        name: 'No CustomerId Event',
                        properties: {},
                    },
                ]);
            });

            it('drops a late mpid-a event after user-b signs in directly', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const userB = createMockUser('mpid-b', true, {
                    [IdentityType.CustomerId]: 'user-b',
                });
                const {
                    mpInstance,
                    identity,
                    setCurrentUser,
                } = createHeapHarness({
                    prevUser: userA,
                    newUser: userB,
                    kits: [heapKit],
                });
                (window as any).mParticle = mpInstance;

                (heapKit as any).onUserIdentified(userA);
                mockHeap.trackCalls.length = 0;

                setCurrentUser(userB);
                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-b',
                            is_logged_in: true,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: { customerid: 'user-b' } } as any,
                    Constants.IdentityMethods.Login,
                    {},
                    false
                );

                expect(mockHeap.identity).toBe('user-b');

                mpInstance._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Late A Event',
                    MPID: 'mpid-a',
                } as any);

                expect(mockHeap.trackCalls).toEqual([]);
            });

            it('resets a replaced Heap object lacking getIdentity after prior identification on direct login', () => {
                const firstHeap = createMockHeap();
                (window as any).heap = firstHeap;
                const heapKit = createConfiguredHeapKit(false);

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const userB = createMockUser('mpid-b', true, {
                    [IdentityType.CustomerId]: 'user-b',
                });
                const { mpInstance, identity } = createHeapHarness({
                    prevUser: userA,
                    newUser: userB,
                    kits: [heapKit],
                });
                attachPublicSetUserAttribute(userA, mpInstance);
                attachPublicSetUserAttribute(userB, mpInstance);
                (window as any).mParticle = mpInstance;

                (heapKit as any).onUserIdentified(userA);

                const replacedHeap = createMockHeap();
                replacedHeap.identity = 'user-a';
                (window as any).heap = replacedHeap;

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-b',
                            is_logged_in: true,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    {
                        userIdentities: { customerid: 'user-b' },
                        onUserAlias: (
                            _previousUser: IMParticleUser,
                            newUser: IMParticleUser
                        ) => {
                            newUser.setUserAttribute('aliasKey', 'aliasVal');
                        },
                    } as any,
                    Constants.IdentityMethods.Login,
                    {},
                    false
                );

                expect(replacedHeap.resetCount).toBe(1);
                expect(replacedHeap.calls).toEqual([
                    {
                        identity: null,
                        properties: { aliasKey: 'aliasVal' },
                    },
                ]);
            });

            it('preserves an incoming onUserAlias attribute when two instances share Heap (with and without customerid)', () => {
                const runSharedAlias = (hasCustomerId: boolean) => {
                    const mockHeap = createMockHeap();
                    mockHeap.getIdentity = () => mockHeap.identity;
                    (window as any).heap = mockHeap;
                    const kitA = createConfiguredHeapKit(false);
                    const kitB = createConfiguredHeapKit(false);

                    const userA = createMockUser('mpid-a', true, {
                        customerid: 'user-a',
                    });
                    const userB = createMockUser('mpid-b', true, {
                        customerid: 'user-b',
                    });
                    const userC = createMockUser(
                        'mpid-c',
                        true,
                        hasCustomerId
                            ? { [IdentityType.CustomerId]: 'user-c' }
                            : { email: 'c@example.com' }
                    );
                    const {
                        mpInstance: instA,
                        identity: identityA,
                    } = createHeapHarness({
                        prevUser: userA,
                        newUser: userC,
                        kits: [kitA],
                    });
                    const { mpInstance: instB } = createLogoutHarness({
                        prevUser: userB,
                        newUser: userC,
                        kits: [kitB],
                    });
                    (instA as any)._instanceName = 'default_instance';
                    (instB as any)._instanceName = 'second';
                    (instA as any)._instances = {
                        default_instance: instA,
                        second: instB,
                    };
                    (instB as any)._instances = (instA as any)._instances;
                    (instA as any).getInstance = (name?: string) =>
                        name ? (instA as any)._instances[name] : instA;
                    (window as any).mParticle = instA;
                    attachPublicSetUserAttribute(userA, instA);
                    attachPublicSetUserAttribute(userC, instA);

                    (kitA as any).onUserIdentified(userA);
                    (kitB as any).onUserIdentified(userB);
                    mockHeap.calls.length = 0;

                    identityA.parseIdentityResponse(
                        {
                            status: 200,
                            responseText: {
                                mpid: 'mpid-c',
                                is_logged_in: true,
                                context: null,
                            },
                        },
                        'mpid-a',
                        null,
                        {
                            userIdentities: hasCustomerId
                                ? { customerid: 'user-c' }
                                : { email: 'c@example.com' },
                            onUserAlias: (
                                previousUser: IMParticleUser,
                                newUser: IMParticleUser
                            ) => {
                                previousUser.setUserAttribute(
                                    'departingKey',
                                    'secret'
                                );
                                newUser.setUserAttribute(
                                    'aliasKey',
                                    'aliasVal'
                                );
                            },
                        } as any,
                        Constants.IdentityMethods.Login,
                        {},
                        false
                    );

                    expect(
                        mockHeap.calls.filter(
                            (call: any) => call.identity === 'user-b'
                        )
                    ).toEqual([]);
                    expect(JSON.stringify(mockHeap.calls)).not.toContain(
                        'departingKey'
                    );

                    if (hasCustomerId) {
                        expect(mockHeap.calls).toEqual([
                            {
                                identity: 'user-c',
                                properties: { aliasKey: 'aliasVal' },
                            },
                        ]);
                    } else {
                        expect(mockHeap.calls).toEqual([]);
                        instB._Store.activeForwarders = [];
                        instA._Forwarders.sendEventToForwarders({
                            EventDataType: MessageType.PageEvent,
                            EventName: 'User C Event',
                            MPID: 'mpid-c',
                        } as any);
                        expect(mockHeap.calls).toEqual([
                            {
                                identity: null,
                                properties: { aliasKey: 'aliasVal' },
                            },
                        ]);
                    }
                };

                runSharedAlias(true);
                runSharedAlias(false);
            });

            it('does not leak a buffered shared-Heap incoming attribute to a different user or after removal', () => {
                const setupSharedPair = () => {
                    const mockHeap = createMockHeap();
                    mockHeap.getIdentity = () => mockHeap.identity;
                    (window as any).heap = mockHeap;
                    const kitA = createConfiguredHeapKit(false);
                    const kitB = createConfiguredHeapKit(false);
                    const userA = createMockUser('mpid-a', true, {
                        customerid: 'user-a',
                    });
                    const userB = createMockUser('mpid-b', true, {
                        customerid: 'user-b',
                    });
                    const userC = createMockUser('mpid-c', true, {
                        email: 'c@example.com',
                    });
                    const {
                        mpInstance: instA,
                        setCurrentUser: setUserA,
                    } = createHeapHarness({
                        prevUser: userA,
                        newUser: userC,
                        kits: [kitA],
                    });
                    const { mpInstance: instB } = createLogoutHarness({
                        prevUser: userB,
                        newUser: userC,
                        kits: [kitB],
                    });
                    (instA as any)._instanceName = 'default_instance';
                    (instB as any)._instanceName = 'second';
                    (instA as any)._instances = {
                        default_instance: instA,
                        second: instB,
                    };
                    (instB as any)._instances = (instA as any)._instances;
                    (instA as any).getInstance = (name?: string) =>
                        name ? (instA as any)._instances[name] : instA;
                    (window as any).mParticle = instA;
                    attachPublicSetUserAttribute(userC, instA);

                    (kitA as any).onUserIdentified(userA);
                    (kitB as any).onUserIdentified(userB);
                    mockHeap.calls.length = 0;
                    return {
                        mockHeap,
                        kitA,
                        kitB,
                        userB,
                        userC,
                        instA,
                        setUserA,
                    };
                };

                // Positive control: prove fromC is actually queued while sibling owns Heap.
                const controlC = setupSharedPair();
                controlC.setUserA(controlC.userC);
                (controlC.instA._Store as any).mpid = 'mpid-c';
                (controlC.userC as any).setUserAttribute('fromC', 'secret-c');
                expect(controlC.mockHeap.calls).toEqual([]);
                controlC.mockHeap.resetIdentity();
                (controlC.kitB as any).common.onHeapReset();
                (controlC.kitA as any).onUserIdentified(controlC.userC);
                expect(controlC.mockHeap.calls).toEqual([
                    {
                        identity: null,
                        properties: { fromC: 'secret-c' },
                    },
                ]);

                // Cross-user isolation: switching from userC to userD must not leak fromC.
                const crossUser = setupSharedPair();
                const userD = createMockUser('mpid-d', true, {
                    customerid: 'user-d',
                });
                crossUser.setUserA(crossUser.userC);
                (crossUser.instA._Store as any).mpid = 'mpid-c';
                (crossUser.userC as any).setUserAttribute('fromC', 'secret-c');
                expect(crossUser.mockHeap.calls).toEqual([]);

                crossUser.setUserA(userD);
                (crossUser.instA._Store as any).mpid = 'mpid-d';
                (crossUser.kitA as any).onUserIdentified(userD);
                expect(crossUser.mockHeap.calls).toEqual([]);
                expect(crossUser.mockHeap.identity).toBe('user-d');

                // Positive control: prove tempKey is queued alongside keepKey when not removed.
                const controlE = setupSharedPair();
                const userEControl = createMockUser('mpid-e', true, {
                    customerid: 'user-e',
                });
                attachPublicSetUserAttribute(userEControl, controlE.instA);
                controlE.setUserA(userEControl);
                (controlE.instA._Store as any).mpid = 'mpid-e';
                (userEControl as any).setUserAttribute('keepKey', 'keepVal');
                (userEControl as any).setUserAttribute('tempKey', 'tempVal');
                expect(controlE.mockHeap.calls).toEqual([]);
                (controlE.kitA as any).onUserIdentified(userEControl);
                expect(controlE.mockHeap.calls).toEqual([
                    {
                        identity: 'user-e',
                        properties: { keepKey: 'keepVal' },
                    },
                    {
                        identity: 'user-e',
                        properties: {
                            keepKey: 'keepVal',
                            tempKey: 'tempVal',
                        },
                    },
                ]);

                // Removal: removing queued tempKey before replay keeps only keepKey.
                const removalE = setupSharedPair();
                const userE = createMockUser('mpid-e', true, {
                    customerid: 'user-e',
                });
                attachPublicSetUserAttribute(userE, removalE.instA);
                removalE.setUserA(userE);
                (removalE.instA._Store as any).mpid = 'mpid-e';
                (userE as any).setUserAttribute('keepKey', 'keepVal');
                (userE as any).setUserAttribute('tempKey', 'tempVal');
                delete userE.getAllUserAttributes().tempKey;
                (removalE.kitA as any).removeUserAttribute('tempKey');
                (removalE.kitA as any).onUserIdentified(userE);
                expect(removalE.mockHeap.calls).toEqual([
                    {
                        identity: 'user-e',
                        properties: { keepKey: 'keepVal' },
                    },
                ]);
            });

            it('preserves an incoming onUserAlias attribute after a late departing event on a single instance', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const userB = createMockUser('mpid-b', true, {
                    [IdentityType.CustomerId]: 'user-b',
                });
                const { mpInstance, identity } = createHeapHarness({
                    prevUser: userA,
                    newUser: userB,
                    kits: [heapKit],
                });
                attachPublicSetUserAttribute(userA, mpInstance);
                attachPublicSetUserAttribute(userB, mpInstance);
                (window as any).mParticle = mpInstance;

                (heapKit as any).onUserIdentified(userA);
                mockHeap.calls.length = 0;
                mockHeap.trackCalls.length = 0;

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-b',
                            is_logged_in: true,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    {
                        userIdentities: { customerid: 'user-b' },
                        onUserAlias: (
                            previousUser: IMParticleUser,
                            newUser: IMParticleUser
                        ) => {
                            mpInstance._Forwarders.sendEventToForwarders({
                                EventDataType: MessageType.PageEvent,
                                EventName: 'Late A Event',
                                MPID: 'mpid-a',
                            } as any);
                            previousUser.setUserAttribute(
                                'departingKey',
                                'secret'
                            );
                            newUser.setUserAttribute('aliasKey', 'aliasVal');
                            mpInstance._Forwarders.sendEventToForwarders({
                                EventDataType: MessageType.PageEvent,
                                EventName: 'Late A Event 2',
                                MPID: 'mpid-a',
                            } as any);
                        },
                    } as any,
                    Constants.IdentityMethods.Login,
                    {},
                    false
                );

                expect(mockHeap.trackCalls).toEqual([]);
                expect(mockHeap.resetCount).toBe(1);
                expect(mockHeap.identity).toBe('user-b');
                expect(mockHeap.calls).toEqual([
                    {
                        identity: null,
                        properties: { aliasKey: 'aliasVal' },
                    },
                ]);
            });

            it('resets an earlier Heap user when the kit initializes for the first time during a sign-in', () => {
                const mockHeap = createMockHeap();
                mockHeap.identity = 'earlier-user';
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;

                const config: any = { kits: {} };
                HeapKit.register(config);
                const heapKit = new config.kits.Heap.constructor() as ConfiguredKit;
                heapKit.id = 31;
                heapKit.settings = {
                    applicationId: 'test-app-id',
                    userIdentificationType: 'customerid',
                    forwardWebRequestsServerSide: 'False',
                };
                heapKit.excludeAnonymousUser = true;
                heapKit.eventNameFilters = [];
                heapKit.eventTypeFilters = [];
                heapKit.attributeFilters = [];
                heapKit.screenNameFilters = [];
                heapKit.screenAttributeFilters = [];
                heapKit.userIdentityFilters = [];
                heapKit.userAttributeFilters = [];
                heapKit.filteringEventAttributeValue = null;
                heapKit.filteringUserAttributeValue = null;
                heapKit.filteringConsentRuleValues = null;
                heapKit.initialized = false;

                const anonUser = createMockUser('mpid-anon', false, {});
                const userB = createMockUser('mpid-b', true, {
                    email: 'b@example.com',
                });
                const { mpInstance, identity } = createHeapHarness({
                    prevUser: anonUser,
                    newUser: userB,
                    kits: [heapKit],
                    activeForwarders: [],
                });
                attachPublicSetUserAttribute(userB, mpInstance);
                (window as any).mParticle = mpInstance;

                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-b',
                            is_logged_in: true,
                            context: null,
                        },
                    },
                    'mpid-anon',
                    null,
                    {
                        userIdentities: { email: 'b@example.com' },
                        onUserAlias: (
                            _previousUser: IMParticleUser,
                            newUser: IMParticleUser
                        ) => {
                            newUser.setUserAttribute('aliasKey', 'aliasVal');
                        },
                    } as any,
                    Constants.IdentityMethods.Login,
                    {},
                    false
                );

                expect(mockHeap.resetCount).toBe(1);
                expect(mockHeap.identity).toBeNull();
                expect(mockHeap.calls).toEqual([
                    {
                        identity: null,
                        properties: { aliasKey: 'aliasVal' },
                    },
                ]);
            });

            it.each([
                ['missing', undefined],
                ['undefined', () => undefined],
            ])(
                'does not reset the same user when init runs again and getIdentity is %s',
                (_state, getIdentity) => {
                    const mockHeap = createMockHeap();
                    mockHeap.getIdentity = getIdentity;
                    (window as any).heap = mockHeap;
                    const userA = createMockUser('mpid-a', true, {
                        customerid: 'user-a',
                    });
                    const startInstance = () => {
                        const { mpInstance } = createHeapHarness({
                            prevUser: userA,
                            newUser: userA,
                            kits: [],
                        });
                        const kit = createConfiguredHeapKit(
                            false,
                            'default_instance'
                        );
                        mpInstance._Store.configuredForwarders.push(kit);
                        mpInstance._Store.activeForwarders.push(kit);
                        return kit;
                    };

                    (startInstance() as any).onUserIdentified(userA);
                    (startInstance() as any).process({
                        EventDataType: MessageType.PageEvent,
                        EventName: 'After Second Init',
                        EventAttributes: {},
                        MPID: 'mpid-a',
                    });

                    expect(mockHeap.resetCount).toBe(0);
                    expect(
                        mockHeap.trackCalls.map((call: any) => call.identity)
                    ).toEqual(['user-a']);
                }
            );

            it('resets Heap on logout after init runs again while another instance is active', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const { mpInstance } = createHeapHarness({
                    prevUser: userA,
                    newUser: userA,
                    kits: [],
                });
                (mpInstance as any)._instanceName = 'default_instance';
                const sibling = createConfiguredHeapKit(false, 'other');
                (mpInstance as any)._instances = {
                    default_instance: mpInstance,
                    other: {
                        _Store: {
                            mpid: 'mpid-z',
                            isEnabled: true,
                            activeForwarders: [sibling],
                        },
                    },
                };
                const first = createConfiguredHeapKit(
                    false,
                    'default_instance'
                );
                mpInstance._Store.activeForwarders.push(first);
                (first as any).onUserIdentified(userA);

                const config: any = { kits: {} };
                HeapKit.register(config);
                const second = new config.kits.Heap.constructor() as ConfiguredKit;
                Object.keys(first).forEach(key => {
                    if (!(key in second)) {
                        (second as any)[key] = (first as any)[key];
                    }
                });
                second.initialized = false;
                mpInstance._Store.configuredForwarders = [second];
                mpInstance._Store.activeForwarders = [];
                mpInstance._Forwarders.initForwarders(
                    userA.getUserIdentities().userIdentities,
                    mpInstance._APIClient.prepareForwardingStats
                );
                (second as any)._lt(0, mpInstance._Store);

                expect(mockHeap.resetCount).toBe(1);
                expect(mockHeap.identity).toBeNull();
            });

            it('does not reset a returning user on page load when getIdentity throws', () => {
                const mockHeap = createMockHeap();
                mockHeap.identity = 'user-a';
                mockHeap.getIdentity = () => {
                    throw new Error('getIdentity failed');
                };
                (window as any).heap = mockHeap;
                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const { mpInstance } = createHeapHarness({
                    prevUser: userA,
                    newUser: userA,
                    kits: [],
                });
                const kit = createConfiguredHeapKit(false);
                mpInstance._Store.configuredForwarders.push(kit);
                mpInstance._Store.activeForwarders.push(kit);

                (kit as any).process({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Returning',
                    EventAttributes: {},
                    MPID: 'mpid-a',
                });

                expect(mockHeap.resetCount).toBe(0);
                expect(
                    mockHeap.trackCalls.map((call: any) => call.identity)
                ).toEqual(['user-a']);
            });

            it.each([
                ['missing', undefined],
                ['undefined', () => undefined],
                [
                    'throwing',
                    () => {
                        throw new Error('getIdentity failed');
                    },
                ],
            ])(
                'holds back a first sign-in while a sibling owns Heap and getIdentity is %s',
                (_state, getIdentity) => {
                    const mockHeap = createMockHeap();
                    mockHeap.getIdentity = getIdentity;
                    (window as any).heap = mockHeap;
                    const userB = createMockUser('mpid-b', true, {
                        email: 'b@example.com',
                    });
                    const { mpInstance } = createHeapHarness({
                        prevUser: userB,
                        newUser: userB,
                        kits: [],
                    });
                    const sibling = createConfiguredHeapKit(false, 'other');
                    (mpInstance as any)._instances = {
                        default_instance: mpInstance,
                        other: {
                            _Store: {
                                mpid: 'mpid-z',
                                isEnabled: true,
                                activeForwarders: [sibling],
                            },
                        },
                    };
                    (sibling as any).onUserIdentified(
                        createMockUser('mpid-z', true, {
                            customerid: 'user-z',
                        })
                    );
                    mpInstance._Store.isInitialized = true;
                    (mpInstance._Store as any).currentSessionMPIDs = [
                        'mpid-anon',
                        'mpid-b',
                    ];
                    const kit = createConfiguredHeapKit(
                        false,
                        'default_instance'
                    );
                    mpInstance._Store.configuredForwarders.push(kit);
                    mpInstance._Store.activeForwarders.push(kit);

                    (kit as any).onUserIdentified(userB);
                    (kit as any).process({
                        EventDataType: MessageType.PageEvent,
                        EventName: 'First Sign-in',
                        EventAttributes: {},
                        MPID: 'mpid-b',
                    });

                    expect(mockHeap.resetCount).toBe(0);
                    expect(mockHeap.trackCalls).toEqual([]);
                }
            );

            it('does not reset a returning user whose Heap identity already matches on first-time init', () => {
                const mockHeap = createMockHeap();
                mockHeap.identity = 'user-a';
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;

                const config: any = { kits: {} };
                HeapKit.register(config);
                const heapKit = new config.kits.Heap.constructor() as ConfiguredKit;
                heapKit.id = 31;
                heapKit.settings = {
                    applicationId: 'test-app-id',
                    userIdentificationType: 'customerid',
                    forwardWebRequestsServerSide: 'False',
                };
                heapKit.excludeAnonymousUser = true;
                heapKit.eventNameFilters = [];
                heapKit.eventTypeFilters = [];
                heapKit.attributeFilters = [];
                heapKit.screenNameFilters = [];
                heapKit.screenAttributeFilters = [];
                heapKit.userIdentityFilters = [];
                heapKit.userAttributeFilters = [];
                heapKit.filteringEventAttributeValue = null;
                heapKit.filteringUserAttributeValue = null;
                heapKit.filteringConsentRuleValues = null;
                heapKit.initialized = false;

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const { mpInstance } = createHeapHarness({
                    prevUser: userA,
                    newUser: userA,
                    kits: [heapKit],
                    activeForwarders: [],
                });
                attachPublicSetUserAttribute(userA, mpInstance);
                (window as any).mParticle = mpInstance;

                (userA as any).setUserAttribute('plan', 'pro');
                expect(mockHeap.resetCount).toBe(0);
                expect(mockHeap.identity).toBe('user-a');
                expect(mockHeap.calls).toEqual([
                    {
                        identity: 'user-a',
                        properties: { plan: 'pro' },
                    },
                ]);
            });

            it('fails closed when heap.identify throws during sign-in so next user data never goes to the previous user', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const heapKit = createConfiguredHeapKit(false);

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const userB = createMockUser('mpid-b', true, {
                    [IdentityType.CustomerId]: 'user-b',
                });
                const {
                    mpInstance,
                    identity,
                    setCurrentUser,
                } = createHeapHarness({
                    prevUser: userA,
                    newUser: userB,
                    kits: [heapKit],
                });
                (window as any).mParticle = mpInstance;

                (heapKit as any).onUserIdentified(userA);
                mockHeap.calls.length = 0;
                mockHeap.trackCalls.length = 0;

                const origIdentify = mockHeap.identify;
                mockHeap.identify = () => {
                    throw new Error('identify failed');
                };

                setCurrentUser(userB);
                identity.parseIdentityResponse(
                    {
                        status: 200,
                        responseText: {
                            mpid: 'mpid-b',
                            is_logged_in: true,
                            context: null,
                        },
                    },
                    'mpid-a',
                    null,
                    { userIdentities: { customerid: 'user-b' } } as any,
                    Constants.IdentityMethods.Login,
                    {},
                    false
                );

                expect((heapKit as any).common.forwardingSuspended).toBe(true);
                expect((heapKit as any).common.sharedResetDeferred).toBe(true);
                expect((heapKit as any).common.identifiedMpid).toBeNull();
                expect(mockHeap.identity).toBe('user-a');

                userB.getAllUserAttributes().plan = 'pro';
                expect(
                    (heapKit as any).setUserAttribute('plan', 'pro')
                ).toContain('suspended');
                expect(mockHeap.calls).toEqual([]);

                mpInstance._Forwarders.sendEventToForwarders({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'User B Event',
                    MPID: 'mpid-b',
                } as any);
                expect(
                    mockHeap.trackCalls.filter(
                        (call: any) => call.identity === 'user-a'
                    )
                ).toEqual([]);
                expect(mockHeap.identity).toBeNull();
                expect(mockHeap.trackCalls).toEqual([
                    {
                        identity: null,
                        name: 'User B Event',
                        properties: {},
                    },
                ]);

                mockHeap.identify = origIdentify;
            });

            it('preserves deferred attrs when snapshot read is absent and reads store.getUserAttributes once', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const kitA = createConfiguredHeapKit(false);
                const kitB = createConfiguredHeapKit(false);
                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'user-b',
                });
                const userC = createMockUser('mpid-c', true, {
                    customerid: 'user-c',
                });
                const {
                    mpInstance: instA,
                    setCurrentUser: setUserA,
                } = createHeapHarness({
                    prevUser: userA,
                    newUser: userC,
                    kits: [kitA],
                });
                const { mpInstance: instB } = createLogoutHarness({
                    prevUser: userB,
                    newUser: userC,
                    kits: [kitB],
                });
                (instA as any)._instanceName = 'default_instance';
                (instB as any)._instanceName = 'second';
                (instA as any)._instances = {
                    default_instance: instA,
                    second: instB,
                };
                (instB as any)._instances = (instA as any)._instances;
                (instA as any).getInstance = (name?: string) =>
                    name ? (instA as any)._instances[name] : instA;
                (window as any).mParticle = instA;
                attachPublicSetUserAttribute(userC, instA);

                (kitA as any).onUserIdentified(userA);
                (kitB as any).onUserIdentified(userB);
                mockHeap.calls.length = 0;

                setUserA(userC);
                (instA._Store as any).mpid = 'mpid-c';
                (userC as any).setUserAttribute('plan', 'pro');
                expect(mockHeap.calls).toEqual([]);

                // Absent getAllUserAttributes snapshot must not discard queued set
                // or cause an unowned removal to cancel it.
                const origGetAll = userC.getAllUserAttributes;
                (userC as any).getAllUserAttributes = () => null;
                (kitA as any).removeUserAttribute('plan');
                (kitA as any).onUserIdentified(userC);
                expect(mockHeap.calls).toEqual([]);

                // Without getAllUserAttributes, store.getUserAttributes is read once.
                const userCNoGetter: any = {
                    getMPID: () => 'mpid-c',
                    isLoggedIn: () => true,
                    getUserIdentities: () => ({
                        userIdentities: { customerid: 'user-c' },
                    }),
                    getConsentState: () => null,
                };
                let storeReads = 0;
                (instA._Store as any).getUserAttributes = () => {
                    storeReads += 1;
                    return { plan: 'pro' };
                };
                setUserA(userCNoGetter);
                (kitA as any).common.replayDeferredIncomingAttrs();
                expect(storeReads).toBe(1);
                expect(mockHeap.calls).toEqual([
                    { identity: 'user-c', properties: { plan: 'pro' } },
                ]);
                (userC as any).getAllUserAttributes = origGetAll;
            });

            it('drops non-retriable failing deferred attrs without retrying', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const kitA = createConfiguredHeapKit(false);
                const kitB = createConfiguredHeapKit(false);
                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'user-b',
                });
                const userC = createMockUser('mpid-c', true, {
                    customerid: 'user-c',
                });
                const {
                    mpInstance: instA,
                    setCurrentUser: setUserA,
                } = createHeapHarness({
                    prevUser: userA,
                    newUser: userC,
                    kits: [kitA],
                });
                const { mpInstance: instB } = createLogoutHarness({
                    prevUser: userB,
                    newUser: userC,
                    kits: [kitB],
                });
                (instA as any)._instanceName = 'default_instance';
                (instB as any)._instanceName = 'second';
                (instA as any)._instances = {
                    default_instance: instA,
                    second: instB,
                };
                (instB as any)._instances = (instA as any)._instances;
                (instA as any).getInstance = (name?: string) =>
                    name ? (instA as any)._instances[name] : instA;
                (window as any).mParticle = instA;
                attachPublicSetUserAttribute(userC, instA);

                (kitA as any).onUserIdentified(userA);
                (kitB as any).onUserIdentified(userB);
                mockHeap.calls.length = 0;

                setUserA(userC);
                (instA._Store as any).mpid = 'mpid-c';
                (userC as any).setUserAttribute('badKey', 'bad');
                (userC as any).setUserAttribute('goodKey', 'good');

                let badAttempts = 0;
                const origAdd = mockHeap.addUserProperties;
                mockHeap.addUserProperties = (props: Dictionary) => {
                    if (
                        badAttempts === 0 &&
                        Object.prototype.hasOwnProperty.call(props, 'badKey')
                    ) {
                        badAttempts += 1;
                        throw new Error('permanent bad key');
                    }
                    origAdd(props);
                };

                (kitA as any).onUserIdentified(userC);
                expect(badAttempts).toBe(1);
                expect(mockHeap.calls).toEqual([
                    {
                        identity: 'user-c',
                        properties: { badKey: 'bad', goodKey: 'good' },
                    },
                ]);

                // Subsequent replay must not retry the non-retriable failure.
                (kitA as any).common.replayDeferredIncomingAttrs();
                expect(badAttempts).toBe(1);
            });

            it('does not double-replay a deferred attr deleted and re-added before replay', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const kitA = createConfiguredHeapKit(false);
                const kitB = createConfiguredHeapKit(false);
                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'user-b',
                });
                const userC = createMockUser('mpid-c', true, {
                    customerid: 'user-c',
                });
                const {
                    mpInstance: instA,
                    setCurrentUser: setUserA,
                } = createHeapHarness({
                    prevUser: userA,
                    newUser: userC,
                    kits: [kitA],
                });
                const { mpInstance: instB } = createLogoutHarness({
                    prevUser: userB,
                    newUser: userC,
                    kits: [kitB],
                });
                (instA as any)._instanceName = 'default_instance';
                (instB as any)._instanceName = 'second';
                (instA as any)._instances = {
                    default_instance: instA,
                    second: instB,
                };
                (instB as any)._instances = (instA as any)._instances;
                (instA as any).getInstance = (name?: string) =>
                    name ? (instA as any)._instances[name] : instA;
                (window as any).mParticle = instA;
                attachPublicSetUserAttribute(userC, instA);

                (kitA as any).onUserIdentified(userA);
                (kitB as any).onUserIdentified(userB);
                mockHeap.calls.length = 0;

                setUserA(userC);
                (instA._Store as any).mpid = 'mpid-c';
                (userC as any).setUserAttribute('k1', 'v1');
                (userC as any).setUserAttribute('k2', 'v2');
                delete userC.getAllUserAttributes().k1;
                (kitA as any).removeUserAttribute('k1');
                (userC as any).setUserAttribute('k1', 'v1-new');

                (kitA as any).onUserIdentified(userC);
                expect(mockHeap.calls).toHaveLength(2);
                expect(mockHeap.calls[1].properties).toEqual({
                    k1: 'v1-new',
                    k2: 'v2',
                });
            });

            it('clears deferred attrs on core filter denial while inactive in activeForwarders', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const kitA = createConfiguredHeapKit(false);
                const kitB = createConfiguredHeapKit(false);
                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'user-b',
                });
                const userC = createMockUser('mpid-c', true, {
                    customerid: 'user-c',
                });
                let consentAllowed = true;
                const {
                    mpInstance: instA,
                    setCurrentUser: setUserA,
                } = createHeapHarness({
                    prevUser: userA,
                    newUser: userC,
                    kits: [kitA],
                    isEnabledForUserConsent: () => consentAllowed,
                });
                const { mpInstance: instB } = createLogoutHarness({
                    prevUser: userB,
                    newUser: userC,
                    kits: [kitB],
                });
                (instA as any)._instanceName = 'default_instance';
                (instB as any)._instanceName = 'second';
                (instA as any)._instances = {
                    default_instance: instA,
                    second: instB,
                };
                (instB as any)._instances = (instA as any)._instances;
                (instA as any).getInstance = (name?: string) =>
                    name ? (instA as any)._instances[name] : instA;
                (window as any).mParticle = instA;
                attachPublicSetUserAttribute(userC, instA);

                (kitA as any).onUserIdentified(userA);
                (kitB as any).onUserIdentified(userB);
                mockHeap.calls.length = 0;

                setUserA(userC);
                (instA._Store as any).mpid = 'mpid-c';
                (userC as any).setUserAttribute('secret', 's');

                consentAllowed = false;
                (instA._Store as any).activeForwarders = [];
                (kitA as any).onUserIdentified(userC);
                expect(mockHeap.calls).toEqual([]);

                consentAllowed = true;
                (instA._Store as any).activeForwarders = [kitA];
                (kitA as any).common.replayDeferredIncomingAttrs();
                expect(mockHeap.calls).toEqual([]);
            });

            it('fails closed and logs when isAllowedByCoreFilters throws during deferred replay', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const kitA = createConfiguredHeapKit(false);
                const kitB = createConfiguredHeapKit(false);
                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'user-b',
                });
                const userC = createMockUser('mpid-c', true, {
                    customerid: 'user-c',
                });
                let shouldThrow = false;
                const {
                    mpInstance: instA,
                    setCurrentUser: setUserA,
                } = createHeapHarness({
                    prevUser: userA,
                    newUser: userC,
                    kits: [kitA],
                    isEnabledForUserConsent: () => {
                        if (shouldThrow) {
                            throw new Error('filter boom');
                        }
                        return true;
                    },
                });
                const { mpInstance: instB } = createLogoutHarness({
                    prevUser: userB,
                    newUser: userC,
                    kits: [kitB],
                });
                (instA as any)._instanceName = 'default_instance';
                (instB as any)._instanceName = 'second';
                (instA as any)._instances = {
                    default_instance: instA,
                    second: instB,
                };
                (instB as any)._instances = (instA as any)._instances;
                (instA as any).getInstance = (name?: string) =>
                    name ? (instA as any)._instances[name] : instA;
                (window as any).mParticle = instA;
                (kitA as any).logger = instA.Logger;
                attachPublicSetUserAttribute(userC, instA);

                (kitA as any).onUserIdentified(userA);
                (kitB as any).onUserIdentified(userB);
                mockHeap.calls.length = 0;

                setUserA(userC);
                (instA._Store as any).mpid = 'mpid-c';
                (userC as any).setUserAttribute('plan', 'pro');

                shouldThrow = true;
                expect(() =>
                    (kitA as any).onUserIdentified(userC)
                ).not.toThrow();
                expect(mockHeap.calls).toEqual([]);
                expect(instA.Logger.error).toHaveBeenCalledWith('filter boom');

                shouldThrow = false;
                (kitA as any).common.replayDeferredIncomingAttrs();
                expect(mockHeap.calls).toEqual([
                    { identity: 'user-c', properties: { plan: 'pro' } },
                ]);
            });

            it('clears deferred attrs on C -> D (unidentified, sibling active) -> C', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const kitA = createConfiguredHeapKit(false);
                const kitB = createConfiguredHeapKit(false);
                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'user-b',
                });
                const userC = createMockUser('mpid-c', true, {
                    customerid: 'user-c',
                });
                const userD = createMockUser('mpid-d', true, {
                    email: 'd@example.com',
                });
                const {
                    mpInstance: instA,
                    setCurrentUser: setUserA,
                } = createHeapHarness({
                    prevUser: userA,
                    newUser: userC,
                    kits: [kitA],
                });
                const { mpInstance: instB } = createLogoutHarness({
                    prevUser: userB,
                    newUser: userC,
                    kits: [kitB],
                });
                (instA as any)._instanceName = 'default_instance';
                (instB as any)._instanceName = 'second';
                (instA as any)._instances = {
                    default_instance: instA,
                    second: instB,
                };
                (instB as any)._instances = (instA as any)._instances;
                (instA as any).getInstance = (name?: string) =>
                    name ? (instA as any)._instances[name] : instA;
                (window as any).mParticle = instA;
                attachPublicSetUserAttribute(userC, instA);

                (kitA as any).onUserIdentified(userA);
                (kitB as any).onUserIdentified(userB);
                mockHeap.calls.length = 0;

                setUserA(userC);
                (instA._Store as any).mpid = 'mpid-c';
                (userC as any).setUserAttribute('fromC', 'secret-c');
                expect(mockHeap.calls).toEqual([]);

                setUserA(userD);
                (instA._Store as any).mpid = 'mpid-d';
                (kitA as any).onUserIdentified(userD);
                expect(mockHeap.calls).toEqual([]);

                setUserA(userC);
                (instA._Store as any).mpid = 'mpid-c';
                (kitA as any).onUserIdentified(userC);
                expect(mockHeap.calls).toEqual([]);
            });

            it('does not skip an unsaved same-MPID setUserAttribute after first-init mismatch', () => {
                const mockHeap = createMockHeap();
                mockHeap.identity = 'other-user';
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const { mpInstance } = createHeapHarness({
                    prevUser: userA,
                    newUser: userA,
                    kits: [],
                });
                const kitA = createConfiguredHeapKit(false);
                mpInstance._Store.configuredForwarders.push(kitA);
                mpInstance._Store.activeForwarders.push(kitA);
                mpInstance._Forwarders.initForwarders(
                    userA.getUserIdentities().userIdentities,
                    mpInstance._APIClient.prepareForwardingStats
                );
                expect((kitA as any).common.sharedResetDeferred).toBe(true);
                expect((kitA as any).common.identifiedMpid).toBeNull();

                const res = (kitA as any).setUserAttribute('plan', 'pro');
                expect(res).not.toContain(
                    'Skipped user attribute of a departing user'
                );
                expect(mockHeap.resetCount).toBe(1);
                expect(mockHeap.calls).toEqual([
                    { identity: null, properties: { plan: 'pro' } },
                ]);
            });

            it('rejects empty setUserIdentity while only sharedResetDeferred is set without clearing deferral', () => {
                const mockHeap = createMockHeap();
                mockHeap.identity = 'other-user';
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'other-user',
                });
                const { mpInstance: instA } = createHeapHarness({
                    prevUser: userA,
                    newUser: userA,
                    kits: [],
                });
                const kitA = createConfiguredHeapKit(false);
                instA._Store.configuredForwarders.push(kitA);
                instA._Store.activeForwarders.push(kitA);
                const kitB = createConfiguredHeapKit(false);
                const { mpInstance: instB } = createLogoutHarness({
                    prevUser: userB,
                    newUser: userB,
                    kits: [kitB],
                });
                (instA as any)._instanceName = 'default_instance';
                (instB as any)._instanceName = 'second';
                (instA as any)._instances = {
                    default_instance: instA,
                    second: instB,
                };
                (instB as any)._instances = (instA as any)._instances;
                (instA as any).getInstance = (name?: string) =>
                    name ? (instA as any)._instances[name] : instA;
                (instB as any).getInstance = (name?: string) =>
                    name ? (instB as any)._instances[name] : instB;

                (kitB as any).onUserIdentified(userB);
                mockHeap.identifyCalls.length = 0;
                mockHeap.calls.length = 0;

                expect((kitA as any).common.sharedResetDeferred).toBe(true);
                expect((kitA as any).common.forwardingSuspended).toBe(false);

                const emptyRes = (kitA as any).setUserIdentity(
                    '',
                    'customerid'
                );
                expect(emptyRes).toContain(
                    'Heap forwarding suspended until identity is reset'
                );
                expect(mockHeap.identifyCalls).toEqual([]);
                expect((kitA as any).common.sharedResetDeferred).toBe(true);

                const attrRes = (kitA as any).setUserAttribute('plan', 'pro');
                expect(attrRes).toContain(
                    'Heap forwarding suspended until identity is reset'
                );
                expect(mockHeap.calls).toEqual([]);

                (kitA as any).common.userAttributes = { stale: 'old' };
                const validRes = (kitA as any).setUserIdentity(
                    'user-a',
                    'customerid'
                );
                expect(validRes).toBe(
                    'Successfully set user Identity on forwarder Heap'
                );
                expect(mockHeap.identifyCalls).toEqual(['user-a']);
                expect((kitA as any).common.sharedResetDeferred).toBe(false);
                expect((kitA as any).common.userAttributes).toEqual({});
            });

            it('forwards page events on first-time init when a sibling owns Heap with the same user identity', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'user-a',
                });
                const { mpInstance: instA } = createHeapHarness({
                    prevUser: userA,
                    newUser: userA,
                    kits: [],
                });
                const kitA = createConfiguredHeapKit(false);
                instA._Store.configuredForwarders.push(kitA);
                instA._Store.activeForwarders.push(kitA);

                const { mpInstance: instB } = createLogoutHarness({
                    prevUser: userB,
                    newUser: userB,
                    kits: [],
                });
                (instA as any)._instanceName = 'default_instance';
                (instB as any)._instanceName = 'second';
                (instA as any)._instances = {
                    default_instance: instA,
                    second: instB,
                };
                (instB as any)._instances = (instA as any)._instances;
                (instA as any).getInstance = (name?: string) =>
                    name ? (instA as any)._instances[name] : instA;
                (instB as any).getInstance = (name?: string) =>
                    name ? (instB as any)._instances[name] : instB;

                (kitA as any).onUserIdentified(userA);
                mockHeap.trackCalls.length = 0;

                (window as any).mParticle = instB;
                const configB: any = { kits: {} };
                HeapKit.register(configB);
                const kitB = new configB.kits.Heap.constructor() as ConfiguredKit;
                kitB.id = 31;
                kitB.settings = {
                    applicationId: 'test-app-id',
                    userIdentificationType: 'customerid',
                    forwardWebRequestsServerSide: 'False',
                };
                kitB.excludeAnonymousUser = false;
                kitB.eventNameFilters = [];
                kitB.eventTypeFilters = [];
                kitB.attributeFilters = [];
                kitB.screenNameFilters = [];
                kitB.screenAttributeFilters = [];
                kitB.userIdentityFilters = [];
                kitB.userAttributeFilters = [];
                kitB.filteringEventAttributeValue = null;
                kitB.filteringUserAttributeValue = null;
                kitB.filteringConsentRuleValues = null;
                kitB.initialized = false;
                instB._Store.configuredForwarders.push(kitB);
                instB._Forwarders.initForwarders(
                    userB.getUserIdentities().userIdentities,
                    instB._APIClient.prepareForwardingStats
                );

                expect((kitB as any).common.sharedResetDeferred).toBe(false);

                const res = (kitB as any).process({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Returning Shared Event',
                    EventAttributes: { from: 'instance-b' },
                });
                expect(res).not.toBe('Dropped mismatched MPID event on Heap');
                expect(mockHeap.resetCount).toBe(0);
                expect(mockHeap.trackCalls).toEqual([
                    {
                        identity: 'user-a',
                        name: 'Returning Shared Event',
                        properties: { from: 'instance-b' },
                    },
                ]);

                // If the sibling switches Heap users before kitB identifies,
                // kitB must defer instead of writing to the sibling's new user.
                const userA2 = createMockUser('mpid-a2', true, {
                    customerid: 'user-other',
                });
                (kitA as any).onUserIdentified(userA2);
                mockHeap.trackCalls.length = 0;

                const droppedRes = (kitB as any).process({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'After Sibling Switch',
                    EventAttributes: { from: 'instance-b' },
                });
                expect(droppedRes).toBe(
                    'Dropped mismatched MPID event on Heap'
                );
                expect((kitB as any).common.sharedResetDeferred).toBe(true);
                expect(mockHeap.trackCalls).toEqual([]);
            });

            it('defers first-time init when sibling Heap identity is filtered or targets another project', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'user-a',
                });
                const { mpInstance: instA } = createHeapHarness({
                    prevUser: userA,
                    newUser: userA,
                    kits: [],
                });
                const kitA = createConfiguredHeapKit(false);
                instA._Store.configuredForwarders.push(kitA);
                instA._Store.activeForwarders.push(kitA);

                const { mpInstance: instB } = createLogoutHarness({
                    prevUser: userB,
                    newUser: userB,
                    kits: [],
                });
                (instA as any)._instanceName = 'default_instance';
                (instB as any)._instanceName = 'second';
                (instA as any)._instances = {
                    default_instance: instA,
                    second: instB,
                };
                (instB as any)._instances = (instA as any)._instances;
                (instA as any).getInstance = (name?: string) =>
                    name ? (instA as any)._instances[name] : instA;
                (instB as any).getInstance = (name?: string) =>
                    name ? (instB as any)._instances[name] : instB;

                (kitA as any).onUserIdentified(userA);
                (window as any).mParticle = instB;

                const makeUninitKit = (
                    appId: string,
                    identityFilters: number[]
                ) => {
                    const cfg: any = { kits: {} };
                    HeapKit.register(cfg);
                    const k = new cfg.kits.Heap.constructor() as ConfiguredKit;
                    k.id = 31;
                    k.settings = {
                        applicationId: appId,
                        userIdentificationType: 'customerid',
                        forwardWebRequestsServerSide: 'False',
                    };
                    k.excludeAnonymousUser = false;
                    k.eventNameFilters = [];
                    k.eventTypeFilters = [];
                    k.attributeFilters = [];
                    k.screenNameFilters = [];
                    k.screenAttributeFilters = [];
                    k.userIdentityFilters = identityFilters;
                    k.userAttributeFilters = [];
                    k.filteringEventAttributeValue = null;
                    k.filteringUserAttributeValue = null;
                    k.filteringConsentRuleValues = null;
                    k.initialized = false;
                    return k;
                };

                const filteredKit = makeUninitKit('test-app-id', [
                    IdentityType.CustomerId,
                ]);
                instB._Store.configuredForwarders = [filteredKit];
                instB._Store.activeForwarders = [];
                instB._Forwarders.initForwarders(
                    userB.getUserIdentities().userIdentities,
                    instB._APIClient.prepareForwardingStats
                );
                expect((filteredKit as any).common.sharedResetDeferred).toBe(
                    true
                );

                const otherProjectKit = makeUninitKit('other-app-id', []);
                instB._Store.configuredForwarders = [otherProjectKit];
                instB._Store.activeForwarders = [];
                instB._Forwarders.initForwarders(
                    userB.getUserIdentities().userIdentities,
                    instB._APIClient.prepareForwardingStats
                );
                expect(
                    (otherProjectKit as any).common.sharedResetDeferred
                ).toBe(true);
            });

            it('defers logout instead of resetting sibling Heap when matched on first-time init', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'user-a',
                });
                const { mpInstance: instA } = createHeapHarness({
                    prevUser: userA,
                    newUser: userA,
                    kits: [],
                });
                const kitA = createConfiguredHeapKit(false);
                instA._Store.configuredForwarders.push(kitA);
                instA._Store.activeForwarders.push(kitA);

                const { mpInstance: instB } = createLogoutHarness({
                    prevUser: userB,
                    newUser: userB,
                    kits: [],
                });
                (instA as any)._instanceName = 'default_instance';
                (instB as any)._instanceName = 'second';
                (instA as any)._instances = {
                    default_instance: instA,
                    second: instB,
                };
                (instB as any)._instances = (instA as any)._instances;
                (instA as any).getInstance = (name?: string) =>
                    name ? (instA as any)._instances[name] : instA;
                (instB as any).getInstance = (name?: string) =>
                    name ? (instB as any)._instances[name] : instB;

                (kitA as any).onUserIdentified(userA);
                (window as any).mParticle = instB;

                const cfg: any = { kits: {} };
                HeapKit.register(cfg);
                const kitB = new cfg.kits.Heap.constructor() as ConfiguredKit;
                kitB.id = 31;
                kitB.settings = {
                    applicationId: 'test-app-id',
                    userIdentificationType: 'customerid',
                    forwardWebRequestsServerSide: 'False',
                };
                kitB.excludeAnonymousUser = false;
                kitB.eventNameFilters = [];
                kitB.eventTypeFilters = [];
                kitB.attributeFilters = [];
                kitB.screenNameFilters = [];
                kitB.screenAttributeFilters = [];
                kitB.userIdentityFilters = [];
                kitB.userAttributeFilters = [];
                kitB.filteringEventAttributeValue = null;
                kitB.filteringUserAttributeValue = null;
                kitB.filteringConsentRuleValues = null;
                kitB.initialized = false;
                instB._Store.configuredForwarders.push(kitB);
                instB._Forwarders.initForwarders(
                    userB.getUserIdentities().userIdentities,
                    instB._APIClient.prepareForwardingStats
                );
                expect((kitB as any).common.sharedResetDeferred).toBe(false);

                const deferred = (kitB as any)._lt(0, instB._Store);
                expect(deferred).toBe(true);
                expect(mockHeap.resetCount).toBe(0);
                expect(mockHeap.identity).toBe('user-a');
            });

            it('forwards page events for a returning shared-Heap user on reload and after sibling re-identifies the same user', () => {
                const runReloadCase = (
                    mode: 'readable' | 'undefined' | 'envMismatch'
                ) => {
                    const mockHeap = createMockHeap();
                    mockHeap.identity = 'user-a';
                    mockHeap.getIdentity =
                        mode === 'undefined'
                            ? () => undefined
                            : () => mockHeap.identity;
                    if (mode === 'envMismatch') {
                        (mockHeap as any).envId = 'other-app-id';
                    }
                    (window as any).heap = mockHeap;

                    const userA = createMockUser('mpid-a', true, {
                        customerid: 'user-a',
                    });
                    const userB = createMockUser('mpid-b', true, {
                        customerid: 'user-a',
                    });
                    const { mpInstance: instA } = createHeapHarness({
                        prevUser: userA,
                        newUser: userA,
                        kits: [],
                    });
                    const kitA = createConfiguredHeapKit(false);
                    instA._Store.configuredForwarders.push(kitA);
                    instA._Store.activeForwarders.push(kitA);

                    const { mpInstance: instB } = createLogoutHarness({
                        prevUser: userB,
                        newUser: userB,
                        kits: [],
                    });
                    (instA as any)._instanceName = 'default_instance';
                    (instB as any)._instanceName = 'second';
                    (instA as any)._instances = {
                        default_instance: instA,
                        second: instB,
                    };
                    (instB as any)._instances = (instA as any)._instances;
                    (instA as any).getInstance = (name?: string) =>
                        name ? (instA as any)._instances[name] : instA;
                    (instB as any).getInstance = (name?: string) =>
                        name ? (instB as any)._instances[name] : instB;

                    (window as any).mParticle = instB;
                    const cfgB: any = { kits: {} };
                    HeapKit.register(cfgB);
                    const kitB = new cfgB.kits.Heap.constructor() as ConfiguredKit;
                    kitB.id = 31;
                    kitB.settings = {
                        applicationId: 'test-app-id',
                        userIdentificationType: 'customerid',
                        forwardWebRequestsServerSide: 'False',
                    };
                    kitB.excludeAnonymousUser = false;
                    kitB.eventNameFilters = [];
                    kitB.eventTypeFilters = [];
                    kitB.attributeFilters = [];
                    kitB.screenNameFilters = [];
                    kitB.screenAttributeFilters = [];
                    kitB.userIdentityFilters = [];
                    kitB.userAttributeFilters = [];
                    kitB.filteringEventAttributeValue = null;
                    kitB.filteringUserAttributeValue = null;
                    kitB.filteringConsentRuleValues = null;
                    kitB.initialized = false;
                    instB._Store.configuredForwarders.push(kitB);
                    instB._Forwarders.initForwarders(
                        userB.getUserIdentities().userIdentities,
                        instB._APIClient.prepareForwardingStats
                    );

                    const res = (kitB as any).process({
                        EventDataType: MessageType.PageEvent,
                        EventName: 'Reload Shared Event',
                        EventAttributes: { from: 'instance-b' },
                    });
                    if (mode === 'envMismatch') {
                        expect((kitB as any).common.sharedResetDeferred).toBe(
                            true
                        );
                        expect(res).toBe(
                            'Dropped mismatched MPID event on Heap'
                        );
                        expect(mockHeap.trackCalls).toEqual([]);
                    } else {
                        expect((kitB as any).common.sharedResetDeferred).toBe(
                            false
                        );
                        expect(res).not.toBe(
                            'Dropped mismatched MPID event on Heap'
                        );
                        expect(mockHeap.resetCount).toBe(0);
                        expect(mockHeap.trackCalls).toEqual([
                            {
                                identity: 'user-a',
                                name: 'Reload Shared Event',
                                properties: { from: 'instance-b' },
                            },
                        ]);
                    }
                };

                runReloadCase('readable');
                runReloadCase('undefined');
                runReloadCase('envMismatch');

                // Sibling re-identifying the same user in the same project must
                // keep forwarding on the second instance.
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'user-a',
                });
                const { mpInstance: instA } = createHeapHarness({
                    prevUser: userA,
                    newUser: userA,
                    kits: [],
                });
                const kitA = createConfiguredHeapKit(false);
                instA._Store.configuredForwarders.push(kitA);
                instA._Store.activeForwarders.push(kitA);

                const { mpInstance: instB } = createLogoutHarness({
                    prevUser: userB,
                    newUser: userB,
                    kits: [],
                });
                (instA as any)._instanceName = 'default_instance';
                (instB as any)._instanceName = 'second';
                (instA as any)._instances = {
                    default_instance: instA,
                    second: instB,
                };
                (instB as any)._instances = (instA as any)._instances;
                (instA as any).getInstance = (name?: string) =>
                    name ? (instA as any)._instances[name] : instA;
                (instB as any).getInstance = (name?: string) =>
                    name ? (instB as any)._instances[name] : instB;

                (kitA as any).onUserIdentified(userA);
                (window as any).mParticle = instB;
                const cfgB: any = { kits: {} };
                HeapKit.register(cfgB);
                const kitB = new cfgB.kits.Heap.constructor() as ConfiguredKit;
                kitB.id = 31;
                kitB.settings = {
                    applicationId: 'test-app-id',
                    userIdentificationType: 'customerid',
                    forwardWebRequestsServerSide: 'False',
                };
                kitB.excludeAnonymousUser = false;
                kitB.eventNameFilters = [];
                kitB.eventTypeFilters = [];
                kitB.attributeFilters = [];
                kitB.screenNameFilters = [];
                kitB.screenAttributeFilters = [];
                kitB.userIdentityFilters = [];
                kitB.userAttributeFilters = [];
                kitB.filteringEventAttributeValue = null;
                kitB.filteringUserAttributeValue = null;
                kitB.filteringConsentRuleValues = null;
                kitB.initialized = false;
                instB._Store.configuredForwarders.push(kitB);
                instB._Forwarders.initForwarders(
                    userB.getUserIdentities().userIdentities,
                    instB._APIClient.prepareForwardingStats
                );

                (kitA as any).onUserIdentified(userA);
                mockHeap.trackCalls.length = 0;

                const afterSameRes = (kitB as any).process({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'After Same Reidentify',
                    EventAttributes: { from: 'instance-b' },
                });
                expect(afterSameRes).not.toBe(
                    'Dropped mismatched MPID event on Heap'
                );
                expect((kitB as any).common.sharedResetDeferred).toBe(false);
                expect(mockHeap.trackCalls).toEqual([
                    {
                        identity: 'user-a',
                        name: 'After Same Reidentify',
                        properties: { from: 'instance-b' },
                    },
                ]);
            });

            it('resets an earlier Heap user on first-time init during sign-in when getIdentity is missing or returns undefined', () => {
                const runUnreadableFirstInit = (
                    mode: 'undefined' | 'missing'
                ) => {
                    const mockHeap = createMockHeap();
                    mockHeap.identity = 'earlier-user';
                    if (mode === 'undefined') {
                        mockHeap.getIdentity = () => undefined;
                    } else {
                        delete mockHeap.getIdentity;
                    }
                    (window as any).heap = mockHeap;

                    const config: any = { kits: {} };
                    HeapKit.register(config);
                    const heapKit = new config.kits.Heap.constructor() as ConfiguredKit;
                    heapKit.id = 31;
                    heapKit.settings = {
                        applicationId: 'test-app-id',
                        userIdentificationType: 'customerid',
                        forwardWebRequestsServerSide: 'False',
                    };
                    heapKit.excludeAnonymousUser = true;
                    heapKit.eventNameFilters = [];
                    heapKit.eventTypeFilters = [];
                    heapKit.attributeFilters = [];
                    heapKit.screenNameFilters = [];
                    heapKit.screenAttributeFilters = [];
                    heapKit.userIdentityFilters = [];
                    heapKit.userAttributeFilters = [];
                    heapKit.filteringEventAttributeValue = null;
                    heapKit.filteringUserAttributeValue = null;
                    heapKit.filteringConsentRuleValues = null;
                    heapKit.initialized = false;

                    const anonUser = createMockUser('mpid-anon', false, {});
                    const userB = createMockUser('mpid-b', true, {
                        email: 'b@example.com',
                    });
                    const { mpInstance, identity } = createHeapHarness({
                        prevUser: anonUser,
                        newUser: userB,
                        kits: [heapKit],
                        activeForwarders: [],
                    });
                    attachPublicSetUserAttribute(userB, mpInstance);
                    (window as any).mParticle = mpInstance;

                    identity.parseIdentityResponse(
                        {
                            status: 200,
                            responseText: {
                                mpid: 'mpid-b',
                                is_logged_in: true,
                                context: null,
                            },
                        },
                        'mpid-anon',
                        null,
                        {
                            userIdentities: { email: 'b@example.com' },
                            onUserAlias: (
                                _previousUser: IMParticleUser,
                                newUser: IMParticleUser
                            ) => {
                                newUser.setUserAttribute(
                                    'aliasKey',
                                    'aliasVal'
                                );
                            },
                        } as any,
                        Constants.IdentityMethods.Login,
                        {},
                        false
                    );

                    expect(mockHeap.resetCount).toBe(1);
                    expect(mockHeap.identity).toBeNull();
                    expect(mockHeap.calls).toEqual([
                        {
                            identity: null,
                            properties: { aliasKey: 'aliasVal' },
                        },
                    ]);
                };

                runUnreadableFirstInit('undefined');
                runUnreadableFirstInit('missing');
            });

            it('does not roll back removed or updated attributes after a failed addUserProperties call', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const { mpInstance } = createHeapHarness({
                    prevUser: userA,
                    newUser: userA,
                    kits: [],
                });
                const kit = createConfiguredHeapKit(false);
                mpInstance._Store.configuredForwarders.push(kit);
                mpInstance._Store.activeForwarders.push(kit);

                (kit as any).onUserIdentified(userA);
                (kit as any).setUserAttribute('secret', 's');
                (kit as any).setUserAttribute('plan', 'basic');
                mockHeap.calls.length = 0;

                let failRemove = true;
                const origAdd = mockHeap.addUserProperties;
                mockHeap.addUserProperties = (props: Dictionary) => {
                    if (failRemove) {
                        failRemove = false;
                        throw new Error('transient remove error');
                    }
                    origAdd(props);
                };

                (kit as any).removeUserAttribute('secret');
                (kit as any).setUserAttribute('plan', 'pro');
                expect(mockHeap.calls).toEqual([
                    { identity: 'user-a', properties: { plan: 'pro' } },
                ]);

                mockHeap.calls.length = 0;
                let failSet = true;
                mockHeap.addUserProperties = (props: Dictionary) => {
                    if (failSet) {
                        failSet = false;
                        throw new Error('transient set error');
                    }
                    origAdd(props);
                };

                (kit as any).setUserAttribute('plan', 'enterprise');
                (kit as any).setUserAttribute('tier', 'gold');
                expect(mockHeap.calls).toEqual([
                    {
                        identity: 'user-a',
                        properties: { plan: 'enterprise', tier: 'gold' },
                    },
                ]);
            });

            it('preserves incoming Date attributes when browser storage returns ISO strings', () => {
                const mockHeap = createMockHeap();
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;
                const kitA = createConfiguredHeapKit(false);
                const kitB = createConfiguredHeapKit(false);
                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const userB = createMockUser('mpid-b', true, {
                    customerid: 'user-b',
                });
                const userC = createMockUser('mpid-c', true, {
                    customerid: 'user-c',
                });
                const {
                    mpInstance: instA,
                    setCurrentUser: setUserA,
                } = createHeapHarness({
                    prevUser: userA,
                    newUser: userC,
                    kits: [kitA],
                });
                const { mpInstance: instB } = createLogoutHarness({
                    prevUser: userB,
                    newUser: userC,
                    kits: [kitB],
                });
                (instA as any)._instanceName = 'default_instance';
                (instB as any)._instanceName = 'second';
                (instA as any)._instances = {
                    default_instance: instA,
                    second: instB,
                };
                (instB as any)._instances = (instA as any)._instances;
                (instA as any).getInstance = (name?: string) =>
                    name ? (instA as any)._instances[name] : instA;
                (window as any).mParticle = instA;

                (kitA as any).onUserIdentified(userA);
                (kitB as any).onUserIdentified(userB);
                mockHeap.calls.length = 0;

                const signupDate = new Date('2026-06-15T10:30:00.000Z');
                setUserA(userC);
                (instA._Store as any).mpid = 'mpid-c';
                (userC.getAllUserAttributes() as any).signupAt = JSON.parse(
                    JSON.stringify(signupDate)
                );
                (kitA as any).setUserAttribute('signupAt', signupDate);
                expect(mockHeap.calls).toEqual([]);

                (kitA as any).onUserIdentified(userC);
                expect(mockHeap.calls).toEqual([
                    { identity: 'user-c', properties: { signupAt: signupDate } },
                ]);
            });

            it('does not reset Heap on single-instance fresh page load when the kit renders the Heap snippet', () => {
                const prevReadyCb = (window as any).heapReadyCb;
                const addedScript =
                    document.getElementsByTagName('script').length === 0
                        ? document.createElement('script')
                        : null;
                if (addedScript && document.head) {
                    document.head.appendChild(addedScript);
                }

                const runFreshLoad = (
                    mpid: string,
                    isLoggedIn: boolean,
                    identities: Dictionary<string>,
                    currentSessionMPIDs: string[]
                ) => {
                    delete (window as any).heap;
                    delete (window as any).heapReadyCb;

                    const config: any = { kits: {} };
                    HeapKit.register(config);
                    const heapKit = new config.kits.Heap.constructor() as ConfiguredKit;
                    heapKit.id = 31;
                    heapKit.settings = {
                        applicationId: 'test-app-id',
                        userIdentificationType: 'customerid',
                        forwardWebRequestsServerSide: 'False',
                    };
                    heapKit.excludeAnonymousUser = false;
                    heapKit.eventNameFilters = [];
                    heapKit.eventTypeFilters = [];
                    heapKit.attributeFilters = [];
                    heapKit.screenNameFilters = [];
                    heapKit.screenAttributeFilters = [];
                    heapKit.userIdentityFilters = [];
                    heapKit.userAttributeFilters = [];
                    heapKit.filteringEventAttributeValue = null;
                    heapKit.filteringUserAttributeValue = null;
                    heapKit.filteringConsentRuleValues = null;
                    heapKit.initialized = false;

                    const user = createMockUser(mpid, isLoggedIn, identities);
                    const { mpInstance } = createHeapHarness({
                        prevUser: user,
                        newUser: user,
                        kits: [heapKit],
                        activeForwarders: [],
                    });
                    (mpInstance._Store as any).isInitialized = false;
                    (mpInstance._Store as any).currentSessionMPIDs =
                        currentSessionMPIDs;
                    (window as any).mParticle = mpInstance;

                    mpInstance._Forwarders.initForwarders(
                        user.getUserIdentities().userIdentities,
                        mpInstance._APIClient.prepareForwardingStats
                    );
                    const readyCb = (window as any).heapReadyCb as Array<any>;
                    expect(Array.isArray(readyCb)).toBe(true);

                    (heapKit as any).onUserIdentified(user);
                    const res = (heapKit as any).process({
                        EventDataType: MessageType.PageEvent,
                        EventName: 'Fresh Load Page',
                        EventAttributes: {},
                    });
                    const names = readyCb.map(entry => entry.name);
                    expect((heapKit as any).common.sharedResetDeferred).toBe(
                        false
                    );
                    expect(res).not.toBe(
                        'Dropped mismatched MPID event on Heap'
                    );
                    expect(names).not.toContain('resetIdentity');
                    expect(names).toContain('track');
                };

                try {
                    runFreshLoad('mpid-anon', false, {}, ['mpid-anon']);
                    runFreshLoad('mpid-a', true, { customerid: 'user-a' }, [
                        'mpid-anon',
                        'mpid-a',
                    ]);
                } finally {
                    if (addedScript && addedScript.parentNode) {
                        addedScript.parentNode.removeChild(addedScript);
                    }
                    if (prevReadyCb !== undefined) {
                        (window as any).heapReadyCb = prevReadyCb;
                    } else {
                        delete (window as any).heapReadyCb;
                    }
                }
            });

            it('queues resetIdentity before alias attributes when the kit renders the Heap snippet during sign-in', () => {
                const prevReadyCb = (window as any).heapReadyCb;
                const addedScript =
                    document.getElementsByTagName('script').length === 0
                        ? document.createElement('script')
                        : null;
                if (addedScript && document.head) {
                    document.head.appendChild(addedScript);
                }

                try {
                    delete (window as any).heap;
                    delete (window as any).heapReadyCb;

                    const config: any = { kits: {} };
                    HeapKit.register(config);
                    const heapKit = new config.kits.Heap.constructor() as ConfiguredKit;
                    heapKit.id = 31;
                    heapKit.settings = {
                        applicationId: 'test-app-id',
                        userIdentificationType: 'customerid',
                        forwardWebRequestsServerSide: 'False',
                    };
                    heapKit.excludeAnonymousUser = true;
                    heapKit.eventNameFilters = [];
                    heapKit.eventTypeFilters = [];
                    heapKit.attributeFilters = [];
                    heapKit.screenNameFilters = [];
                    heapKit.screenAttributeFilters = [];
                    heapKit.userIdentityFilters = [];
                    heapKit.userAttributeFilters = [];
                    heapKit.filteringEventAttributeValue = null;
                    heapKit.filteringUserAttributeValue = null;
                    heapKit.filteringConsentRuleValues = null;
                    heapKit.initialized = false;

                    const anonUser = createMockUser('mpid-anon', false, {});
                    const userB = createMockUser('mpid-b', true, {
                        email: 'b@example.com',
                    });
                    const { mpInstance, identity } = createHeapHarness({
                        prevUser: anonUser,
                        newUser: userB,
                        kits: [heapKit],
                        activeForwarders: [],
                    });
                    attachPublicSetUserAttribute(userB, mpInstance);
                    (window as any).mParticle = mpInstance;

                    identity.parseIdentityResponse(
                        {
                            status: 200,
                            responseText: {
                                mpid: 'mpid-b',
                                is_logged_in: true,
                                context: null,
                            },
                        },
                        'mpid-anon',
                        null,
                        {
                            userIdentities: { email: 'b@example.com' },
                            onUserAlias: (
                                _previousUser: IMParticleUser,
                                newUser: IMParticleUser
                            ) => {
                                newUser.setUserAttribute(
                                    'aliasKey',
                                    'aliasVal'
                                );
                            },
                        } as any,
                        Constants.IdentityMethods.Login,
                        {},
                        false
                    );

                    const readyCb = (window as any).heapReadyCb as Array<any>;
                    const names = readyCb.map(entry => entry.name);
                    const resetIdx = names.indexOf('resetIdentity');
                    const addPropsIdx = names.indexOf('addUserProperties');
                    expect(resetIdx).toBeGreaterThanOrEqual(0);
                    expect(addPropsIdx).toBeGreaterThan(resetIdx);
                } finally {
                    if (addedScript && addedScript.parentNode) {
                        addedScript.parentNode.removeChild(addedScript);
                    }
                    if (prevReadyCb !== undefined) {
                        (window as any).heapReadyCb = prevReadyCb;
                    } else {
                        delete (window as any).heapReadyCb;
                    }
                }
            });

            it('does not reset a matching signed-in user on single-instance site-loaded Heap with a different envId', () => {
                const createSingleInstanceKit = (appId: string) => {
                    const cfg: any = { kits: {} };
                    HeapKit.register(cfg);
                    const kit = new cfg.kits.Heap.constructor() as ConfiguredKit;
                    kit.id = 31;
                    kit.settings = {
                        applicationId: appId,
                        userIdentificationType: 'customerid',
                        forwardWebRequestsServerSide: 'False',
                    };
                    kit.excludeAnonymousUser = false;
                    kit.eventNameFilters = [];
                    kit.eventTypeFilters = [];
                    kit.attributeFilters = [];
                    kit.screenNameFilters = [];
                    kit.screenAttributeFilters = [];
                    kit.userIdentityFilters = [];
                    kit.userAttributeFilters = [];
                    kit.filteringEventAttributeValue = null;
                    kit.filteringUserAttributeValue = null;
                    kit.filteringConsentRuleValues = null;
                    kit.initialized = false;
                    return kit;
                };

                const mockHeap = createMockHeap();
                (mockHeap as any).envId = 'other-app-id';
                mockHeap.identity = 'user-a';
                mockHeap.getIdentity = () => mockHeap.identity;
                (window as any).heap = mockHeap;

                const userA = createMockUser('mpid-a', true, {
                    customerid: 'user-a',
                });
                const kitSingle = createSingleInstanceKit('test-app-id');
                const { mpInstance: instSingle } = createHeapHarness({
                    prevUser: userA,
                    newUser: userA,
                    kits: [kitSingle],
                    activeForwarders: [],
                });
                (window as any).mParticle = instSingle;
                instSingle._Forwarders.initForwarders(
                    userA.getUserIdentities().userIdentities,
                    instSingle._APIClient.prepareForwardingStats
                );

                expect((kitSingle as any).common.sharedResetDeferred).toBe(
                    false
                );
                const okRes = (kitSingle as any).process({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Matching EnvId Page',
                    EventAttributes: {},
                });
                expect(okRes).not.toBe('Dropped mismatched MPID event on Heap');
                expect(mockHeap.resetCount).toBe(0);
                expect(mockHeap.identity).toBe('user-a');
                expect(mockHeap.trackCalls).toEqual([
                    {
                        identity: 'user-a',
                        name: 'Matching EnvId Page',
                        properties: {},
                    },
                ]);

                const mismatchHeap = createMockHeap();
                (mismatchHeap as any).envId = 'other-app-id';
                mismatchHeap.identity = 'other-user';
                mismatchHeap.getIdentity = () => mismatchHeap.identity;
                (window as any).heap = mismatchHeap;

                const kitMismatch = createSingleInstanceKit('test-app-id');
                const { mpInstance: instMismatch } = createHeapHarness({
                    prevUser: userA,
                    newUser: userA,
                    kits: [kitMismatch],
                    activeForwarders: [],
                });
                (window as any).mParticle = instMismatch;
                instMismatch._Forwarders.initForwarders(
                    userA.getUserIdentities().userIdentities,
                    instMismatch._APIClient.prepareForwardingStats
                );
                expect((kitMismatch as any).common.sharedResetDeferred).toBe(
                    true
                );
                (kitMismatch as any).process({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'Mismatched User Page',
                    EventAttributes: {},
                });
                expect(mismatchHeap.resetCount).toBe(1);
                expect(mismatchHeap.identity).toBeNull();

                const priorAppHeap = createMockHeap();
                priorAppHeap.identity = 'user-a';
                priorAppHeap.getIdentity = () => priorAppHeap.identity;
                (window as any).heap = priorAppHeap;

                const kitA = createSingleInstanceKit('other-app-id');
                const { mpInstance: instA } = createHeapHarness({
                    prevUser: userA,
                    newUser: userA,
                    kits: [kitA],
                    activeForwarders: [],
                });
                const kitB = createSingleInstanceKit('test-app-id');
                const { mpInstance: instB } = createLogoutHarness({
                    prevUser: userA,
                    newUser: userA,
                    kits: [kitB],
                    activeForwarders: [],
                });
                (instA as any)._instanceName = 'default_instance';
                (instB as any)._instanceName = 'second';
                (instA as any)._instances = {
                    default_instance: instA,
                    second: instB,
                };
                (instB as any)._instances = (instA as any)._instances;
                (instA as any).getInstance = (name?: string) =>
                    name ? (instA as any)._instances[name] : instA;
                (instB as any).getInstance = (name?: string) =>
                    name ? (instB as any)._instances[name] : instB;

                (window as any).mParticle = instA;
                instA._Forwarders.initForwarders(
                    userA.getUserIdentities().userIdentities,
                    instA._APIClient.prepareForwardingStats
                );
                (kitA as any).onUserIdentified(userA);
                instA._Store.activeForwarders = [];

                (window as any).mParticle = instB;
                instB._Forwarders.initForwarders(
                    userA.getUserIdentities().userIdentities,
                    instB._APIClient.prepareForwardingStats
                );
                expect((kitB as any).common.sharedResetDeferred).toBe(true);
                (kitB as any).process({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'After Deactivated Project',
                    EventAttributes: {},
                });
                expect(priorAppHeap.resetCount).toBe(1);
                expect(priorAppHeap.identity).toBeNull();
            });
        });
    });
});
