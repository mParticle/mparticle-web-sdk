import { IKitConfigs } from "../../src/configAPIClient";
import { IMParticleUser } from "../../src/identity-user-interfaces";
import { IIdentityAPIRequestData, SDKIdentityApi } from "../../src/identity.interfaces";
import IdentityAPIClient, { IIdentityApiClient } from "../../src/identityApiClient";
import { IMParticleWebSDKInstance } from "../../src/mp-instance";
import RoktManager, { IRoktKit, IRoktSelection, IRoktSelectPlacementsOptions } from "../../src/roktManager";
import { IStore } from "../../src/store";
import { testMPID, apiKey, urls, workspaceToken } from '../src/config/constants';
import { IdentityType, PerformanceMarkType } from "../../src/types";
import Constants from "../../src/constants";
import { IMParticleInstanceManager, KitBlockerDataPlan, SDKInitConfig } from "../../src/sdkRuntimeModels";
import filteredMparticleUser from "../../src/filteredMparticleUser";
import Helpers from "../../src/helpers";
import KitBlocker from "../../src/kitBlocking";
import { Dictionary } from "../../src/utils";
import IntegrationCapture from "../../src/integrationCapture";
import { deleteAllCookies } from './utils';
import { resetRouteChangeMonitor } from "../../src/routeChangeMonitor";
import KitFilterHelper from "../../src/kitFilterHelper";
import {
    getPerCallMappedNames,
    mergePlacementAttributes,
    removeCarryDeniedAttributes,
} from '../../kits/rokt/src/selectPlacementsAttributePersistence';

const resolvePromise = () => new Promise(resolve => setTimeout(resolve, 0));

describe('RoktManager', () => {
    let roktManager: RoktManager;
    let currentUser: IMParticleUser;

    const mockMPInstance = ({
        Identity: {
            getCurrentUser: jest.fn().mockReturnValue({
                getMPID: () => testMPID,
                getUserIdentities: () => ({
                    userIdentities: {}
                }),
                setUserAttributes: jest.fn(),
            }),
            identify: jest.fn().mockReturnValue({
                context: null,
                matched_identities: {
                    device_application_stamp: 'my-das',
                },
                is_ephemeral: true,
                mpid: testMPID,
                is_logged_in: false,
            }),
        },
        _Store: {
            setLocalSessionAttributes: jest.fn(),
            getLocalSessionAttributes: jest.fn().mockReturnValue({}),
            getTimeOnSite: jest.fn().mockReturnValue(undefined),
            identityCallInFlight: false,
        },
        Logger: {
            verbose: jest.fn(),
            error: jest.fn(),
            warning: jest.fn(),
            isVerbose: jest.fn().mockReturnValue(false),
        },
    } as unknown) as IMParticleWebSDKInstance;

    beforeEach(() => {
        roktManager = new RoktManager();
        currentUser = {
            setUserAttributes: jest.fn(),
            getUserIdentities: jest.fn().mockReturnValue({
                userIdentities: {}
            })
        } as unknown as IMParticleUser;

        // Initialize with required dependencies
        roktManager.init(
            {} as IKitConfigs,
            {} as IMParticleUser,
            mockMPInstance.Identity,
            mockMPInstance._Store,
            mockMPInstance.Logger,
            undefined,
        );
        
        roktManager['store'].identityCallInFlight = false;
    });

    afterEach(() => {
        jest.clearAllMocks();
        // Reset identityCallInFlight to ensure clean state
        if (mockMPInstance._Store) {
            mockMPInstance._Store.identityCallInFlight = false;
        }
        roktManager = null;
    });

    describe('constructor', () => {
        it('should be initialized', () => {
            expect(roktManager).toBeDefined();
        });

        it('should have a null kit', () => {
            expect(roktManager['kit']).toBeNull();
        });
    });

    describe('#hashAttributes', () => {
        const nodeCrypto = require('crypto');
        let shaSpy: jest.SpyInstance;

        beforeEach(() => {
            roktManager['currentUser'] = currentUser;
            shaSpy = jest.spyOn(roktManager as any, 'sha256Hex');
            shaSpy.mockImplementation((s: string) =>
                Promise.resolve(nodeCrypto.createHash('sha256').update(s).digest('hex')),
            );
        });

        afterEach(() => {
            shaSpy.mockRestore();
        });

        it('should hash attributes with passed in attributes', async () => {
            const attributes = {
                email: 'test@example.com',
                phone: '1234567890'
            };

            const result = await roktManager.hashAttributes(attributes);

            expect(result).toEqual({
                email: 'test@example.com',
                emailsha256: nodeCrypto.createHash('sha256').update('test@example.com').digest('hex'),
                phone: '1234567890',
                phonesha256: nodeCrypto.createHash('sha256').update('1234567890').digest('hex'),
            });
        });

        it('should hash all non-null string, number, and boolean values', async () => {
            const attributes = {
                email: 'Test@Example.COM',
                age: 25,
                active: true,
                nullable: null,
                undefinedVal: undefined
            };

            const result = await roktManager.hashAttributes(attributes);

            expect(result).toEqual({
                email: 'Test@Example.COM',
                emailsha256: nodeCrypto.createHash('sha256').update('test@example.com').digest('hex'),
                age: 25,
                agesha256: nodeCrypto.createHash('sha256').update('25').digest('hex'),
                active: true,
                activesha256: nodeCrypto.createHash('sha256').update('true').digest('hex'),
                nullable: null,
                undefinedVal: undefined
            });
        });

        it('should keep the snapshotted raw value paired with its digest if the caller mutates input while hashing is pending', async () => {
            let resolveHash!: () => void;
            shaSpy.mockImplementationOnce(
                (s: string) =>
                    new Promise<string>((resolve) => {
                        resolveHash = () =>
                            resolve(nodeCrypto.createHash('sha256').update(s).digest('hex'));
                    }),
            );

            const attributes = { email: 'original@example.com' };
            const pending = roktManager.hashAttributes(attributes);

            attributes.email = 'mutated@example.com';
            resolveHash();

            const result = await pending;
            const originalDigest = nodeCrypto
                .createHash('sha256')
                .update('original@example.com')
                .digest('hex');
            expect(shaSpy).toHaveBeenCalledWith('original@example.com');
            expect(result).toEqual({
                email: 'original@example.com',
                emailsha256: originalDigest,
            });
        });

        it('should return empty object if attributes is null', async () => {
            const result = await roktManager.hashAttributes(null as any);
            expect(result).toEqual({});
        });

        it('should return empty object if attributes is undefined', async () => {
            const result = await roktManager.hashAttributes(undefined as any);
            expect(result).toEqual({});
        });

        it('should handle empty attributes object', async () => {
            const result = await roktManager.hashAttributes({});
            expect(result).toEqual({});
        });

        it('should log error if hashSha256 throws an error', async () => {
            shaSpy.mockRestore();
            
            // Mock hashSha256 to throw an error
            const hashError = new Error('Hashing failed');
            jest.spyOn(roktManager, 'hashSha256').mockRejectedValue(hashError);

            const attributes = { email: 'test@example.com' };
            const result = await roktManager.hashAttributes(attributes);

            expect(result).toEqual({});
            expect(mockMPInstance.Logger.error).toHaveBeenCalledWith(
                expect.stringContaining('Failed to hashAttributes, returning an empty object: Hashing failed')
            );
        });
    });

    describe('#hashSha256', () => {
        const nodeCrypto = require('crypto');
        let shaSpy: jest.SpyInstance;

        beforeEach(() => {
            shaSpy = jest.spyOn(roktManager as any, 'sha256Hex');
            shaSpy.mockImplementation((s: string) =>
                Promise.resolve(nodeCrypto.createHash('sha256').update(s).digest('hex')),
            );
        });

        afterEach(() => {
            shaSpy.mockRestore();
        });

        it('should hash a single string value using SHA-256', async () => {
            const result = await roktManager.hashSha256('test@example.com');
            const expected = nodeCrypto.createHash('sha256').update('test@example.com').digest('hex');

            expect(result).toBe(expected);
            expect(shaSpy).toHaveBeenCalledWith('test@example.com');
            expect(shaSpy).toHaveBeenCalledTimes(1);
        });

        it('should hash values without kit being attached', async () => {
            // Verify kit is not attached
            expect(roktManager['kit']).toBeNull();

            const result = await roktManager.hashSha256('user@example.com');
            const expected = nodeCrypto.createHash('sha256').update('user@example.com').digest('hex');

            expect(result).toBe(expected);
        });

        it('should handle empty string', async () => {
            const emptyStringHash = await roktManager.hashSha256('');
            
            // Empty string after trim becomes '', hash of empty string
            expect(emptyStringHash).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
        });

        it('should return null and log warning when value is null', async () => {
            const result = await roktManager.hashSha256(null);
            
            expect(result).toBeNull();
            expect(mockMPInstance.Logger.warning).toHaveBeenCalledWith('hashSha256 received null/undefined as input');
        });

        it('should return undefined and log warning when value is undefined', async () => {
            const result = await roktManager.hashSha256(undefined);
            
            expect(result).toBeUndefined();
            expect(mockMPInstance.Logger.warning).toHaveBeenCalledWith('hashSha256 received null/undefined as input');
        });

        it('should return undefined and log error when hashing fails', async () => {
            shaSpy.mockRejectedValue(new Error('Hash failed'));

            const result = await roktManager.hashSha256('test@example.com');
            
            expect(result).toBeUndefined();
            expect(mockMPInstance.Logger.error).toHaveBeenCalledWith(
                expect.stringContaining('Failed to hashSha256, returning undefined: Hash failed')
            );
        });

        it('should hash firstName to known SHA-256 value', async () => {
            const hashedFirstName = await roktManager.hashSha256('jane');
            
            // Expected SHA-256 hash of 'jane'
            expect(hashedFirstName).toBe('81f8f6dde88365f3928796ec7aa53f72820b06db8664f5fe76a7eb13e24546a2');
        });

        it('should produce same hash for different case and whitespace variations', async () => {
            const lowercaseEmail = await roktManager.hashSha256('jane.doe@gmail.com');
            const mixedCaseEmail = await roktManager.hashSha256('Jane.Doe@gmail.com');
            const emailWithWhitespace = await roktManager.hashSha256(' jane.doe@gmail.com   ');

            // All should normalize to same hash
            expect(lowercaseEmail).toBe(mixedCaseEmail);
            expect(mixedCaseEmail).toBe(emailWithWhitespace);
            expect(lowercaseEmail).toBe('831f6494ad6be4fcb3a724c3d5fef22d3ceffa3c62ef3a7984e45a0ea177f982');
        });

        it('should handle numeric values and match known SHA-256', async () => {
            const hashedNumber = await roktManager.hashSha256(42);
            const hashedString = await roktManager.hashSha256('42');

            // Numeric value should be converted to string and produce same hash
            expect(hashedNumber).toBe(hashedString);
            // Expected SHA-256 hash of '42'
            expect(hashedNumber).toBe('73475cb40a568e8da8a045ced110137e159f890ac4da883b6b17dc651b3a8049');
        });

        it('should handle boolean values and match known SHA-256', async () => {
            const hashedBoolean = await roktManager.hashSha256(true);
            const hashedString = await roktManager.hashSha256('true');

            // Boolean value should be converted to string and produce same hash
            expect(hashedBoolean).toBe(hashedString);
            // Expected SHA-256 hash of 'true'
            expect(hashedBoolean).toBe('b5bea41b6c623f7c09f1bf24dcae58ebab3c0cdd90ad966bc43a45b44867e12b');
        });

        it('should hash phone number to known SHA-256 value', async () => {
            const hashedPhone = await roktManager.hashSha256('1234567890');
            
            // Expected SHA-256 hash of '1234567890'
            expect(hashedPhone).toBe('c775e7b757ede630cd0aa1113bd102661ab38829ca52a6422ab782862f268646');
        });
    });

    describe('#init', () => {
        it('should initialize the manager with defaults when no config is provided', () => {
            roktManager.init(
                {} as IKitConfigs,
                {} as IMParticleUser,
                mockMPInstance.Identity,
                mockMPInstance._Store,
                mockMPInstance.Logger,
            );
            expect(roktManager['kit']).toBeNull();
            expect(roktManager['filters']).toEqual({
                userAttributeFilters: undefined,
                filterUserAttributes: expect.any(Function),
                filteredUser: {},
            });
            expect(roktManager['kit']).toBeNull();
        });

        it('should initialize the manager with user attribute filters from a config', () => {
            const kitConfig: Partial<IKitConfigs> = {
                name: 'Rokt',
                moduleId: 181,
                userAttributeFilters: [816506310, 1463937872, 36300687],
            };

            roktManager.init(
                kitConfig as IKitConfigs,
                {} as IMParticleUser,
                mockMPInstance.Identity,
                mockMPInstance._Store,
                mockMPInstance.Logger,
            );
            expect(roktManager['filters']).toEqual({
                userAttributeFilters: [816506310, 1463937872, 36300687],
                filterUserAttributes: expect.any(Function),
                filteredUser: {},
            });
        });

        it('should initialize the manager with sandbox from options as launcherOptions', () => {
            roktManager.init(
                {} as IKitConfigs,
                undefined,
                mockMPInstance.Identity,
                mockMPInstance._Store,
                undefined,
                {
                    sandbox: true,
                }
            );
            expect(roktManager['launcherOptions']).toEqual({ sandbox: true });
        });

        it('should initialize the manager with placement attributes mapping from a config', () => {
            const kitConfig: Partial<IKitConfigs> = {
                name: 'Rokt',
                moduleId: 181,
                settings: {
                    placementAttributesMapping: JSON.stringify([
                        {
                            jsmap: null,
                            map: 'f.name',
                            maptype: 'UserAttributeClass.Name',
                            value: 'firstname',
                        },
                        {
                            jsmap: null,
                            map: 'last_name',
                            maptype: 'UserAttributeClass.Name',
                            value: 'lastname',
                        }
                    ])
                },
            };
            roktManager.init(
                kitConfig as IKitConfigs,
                {} as IMParticleUser,
                mockMPInstance.Identity,
                mockMPInstance._Store,
                mockMPInstance.Logger,
            );
            expect(roktManager['placementAttributesMapping']).toEqual([
                { 
                    jsmap: null,
                    map: 'f.name',
                    maptype: 'UserAttributeClass.Name',
                    value: 'firstname',
                },
                {
                    jsmap: null,
                    map: 'last_name', 
                    maptype: 'UserAttributeClass.Name',
                    value: 'lastname',
                }
            ]);
        });

        it('should initialize the manager with launcher options from options', () => {
            const launcherOptions = {
                integrationName: 'customName',
            };

            roktManager.init(
                {} as IKitConfigs,
                undefined,
                mockMPInstance.Identity,
                mockMPInstance._Store,
                mockMPInstance.Logger,
                {
                    launcherOptions
                }
            );

            const expectedOptions = {
                sandbox: false,
                ...launcherOptions
            };

            expect(roktManager['launcherOptions']).toEqual(expectedOptions);
        });

        it('should preserve sessionId and sessionToken in launcher options', () => {
            const launcherOptions = {
                sessionId: '0198c1a2-3b4c-7d5e-8f90-1a2b3c4d5e6f',
                sessionToken: 'header.payload.signature',
            };

            roktManager.init(
                {} as IKitConfigs,
                undefined,
                mockMPInstance.Identity,
                mockMPInstance._Store,
                mockMPInstance.Logger,
                {
                    launcherOptions,
                }
            );

            expect(roktManager['launcherOptions']).toEqual({
                sandbox: false,
                ...launcherOptions,
            });
        });

        it('should initialize the manager with default launcher options not provided', () => {
            roktManager.init(
                {} as IKitConfigs,
                undefined,
                mockMPInstance.Identity,
                mockMPInstance._Store,
                mockMPInstance.Logger,
                undefined,
            );

            const expectedOptions = {
                sandbox: false,
            };

            expect(roktManager['launcherOptions']).toEqual(expectedOptions);
        });

        it('should set the domain property when passed in options', () => {
            const domain = 'custom.domain.com';
            roktManager.init(
                {} as IKitConfigs,
                undefined,
                mockMPInstance.Identity,
                mockMPInstance._Store,
                mockMPInstance.Logger,
                {
                    domain,
                }
            );
            expect(roktManager['domain']).toBe(domain);
        });
        
        it('should set mappedEmailShaIdentityType as a lowercase hashedEmailUserIdentityType when passed as a setting', () => {
            roktManager.init(
                {settings: {hashedEmailUserIdentityType: 'Other5'}} as unknown as IKitConfigs,
                undefined,
                mockMPInstance.Identity,
                mockMPInstance._Store,
                mockMPInstance.Logger,
            );
            expect(roktManager['mappedEmailShaIdentityType']).toBe('other5');
        });

        it('should pass through Rokt privacy flags (noTargeting and noFunctional) from launcher options', () => {
            roktManager.init(
                {} as IKitConfigs,
                {} as IMParticleUser,
                mockMPInstance.Identity,
                mockMPInstance._Store,
                mockMPInstance.Logger,
                { launcherOptions: { noTargeting: true, noFunctional: false } },
            );
            expect(roktManager['launcherOptions'].noTargeting).toBe(true);
            expect(roktManager['launcherOptions'].noFunctional).toBe(false);
        });

        it('should expand noDeviceID launcher option casing before attaching the Rokt kit', () => {
            roktManager.init(
                {} as IKitConfigs,
                {} as IMParticleUser,
                mockMPInstance.Identity,
                mockMPInstance._Store,
                mockMPInstance.Logger,
                {
                    launcherOptions: {
                        noDeviceID: true,
                        noFunctional: false,
                        noTargeting: false,
                    },
                },
            );

            expect(roktManager['launcherOptions'].noDeviceId).toBe(true);
            expect(roktManager['launcherOptions'].noDeviceID).toBe(true);
            expect(roktManager['launcherOptions'].noFunctional).toBe(true);
            expect(roktManager['launcherOptions'].noTargeting).toBe(true);
        });

        it('should capture jointSdkRoktKitInit timing when init is called with captureTiming', () => {
            const mockCaptureTiming = jest.fn();
            roktManager.init(
                {} as IKitConfigs,
                {} as IMParticleUser,
                mockMPInstance.Identity,
                mockMPInstance._Store,
                mockMPInstance.Logger,
                undefined,
                mockCaptureTiming
            );
            expect(mockCaptureTiming).toHaveBeenCalledWith(PerformanceMarkType.JointSdkRoktKitInit);
            expect(mockCaptureTiming).toHaveBeenCalledTimes(1);
        });

    });

    describe('#attachKit', () => {
        let kit: IRoktKit;

        beforeEach(() => {
            kit = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                filters: undefined,
                filteredUser: undefined,
                userAttributes: undefined,
                selectPlacements: jest.fn(),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
                use: jest.fn(),
                onShoppableAdsReady: jest.fn(),
            };
        });

        it('should attach a kit', () => {
            roktManager.attachKit(kit);
            expect(roktManager['kit']).not.toBeNull();
        });

        it('should call processMessageQueue when kit is attached', () => {
            const processMessageQueueSpy = jest.spyOn(roktManager as any, 'processMessageQueue');
            
            roktManager.attachKit(kit);
            
            expect(processMessageQueueSpy).toHaveBeenCalledTimes(1);
            processMessageQueueSpy.mockRestore();
        });

        it('should call onReadyCallback when kit is attached', () => {
            const onReadyCallback = jest.fn();
            roktManager.setOnReadyCallback(onReadyCallback);
            
            roktManager.attachKit(kit);
            
            expect(onReadyCallback).toHaveBeenCalledTimes(1);
        });

        it('should not throw if onReadyCallback is not set', () => {
            expect(() => roktManager.attachKit(kit)).not.toThrow();
        });

        it('should call processMessageQueue before onReadyCallback', () => {
            const callOrder: string[] = [];
            const processMessageQueueSpy = jest.spyOn(roktManager as any, 'processMessageQueue')
                .mockImplementation(() => callOrder.push('processMessageQueue'));
            const onReadyCallback = jest.fn(() => callOrder.push('onReadyCallback'));
            
            roktManager.setOnReadyCallback(onReadyCallback);
            roktManager.attachKit(kit);
            
            expect(callOrder).toEqual(['processMessageQueue', 'onReadyCallback']);
            
            processMessageQueueSpy.mockRestore();
        });

        it('should catch and log errors if onReadyCallback throws', () => {
            const errorCallback = jest.fn(() => {
                throw new Error('Callback error');
            });
            roktManager.setOnReadyCallback(errorCallback);
            
            // Should not throw
            expect(() => roktManager.attachKit(kit)).not.toThrow();
            
            // Callback was called
            expect(errorCallback).toHaveBeenCalledTimes(1);
            
            // Kit should still be attached
            expect(roktManager['kit']).toBe(kit);
        });

        it('should log error when onReadyCallback throws and logger is available', () => {
            const mockLogger = { error: jest.fn(), verbose: jest.fn(), warning: jest.fn(), isVerbose: jest.fn().mockReturnValue(false), setLogLevel: jest.fn() };
            roktManager.init(
                {} as IKitConfigs,
                {} as IMParticleUser,
                mockMPInstance.Identity,
                mockMPInstance._Store,
                mockLogger,
                undefined,
            );
            
            const errorCallback = jest.fn(() => {
                throw new Error('Test error');
            });
            roktManager.setOnReadyCallback(errorCallback);
            
            roktManager.attachKit(kit);
            
            expect(mockLogger.error).toHaveBeenCalledWith(
                expect.stringContaining('RoktManager: Error in onReadyCallback')
            );
        });
    });

    describe('#processMessageQueue', () => {
        let kit: IRoktKit;

        beforeEach(() => {
            kit = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                filters: undefined,
                selectPlacements: jest.fn(),
                hashAttributes: jest.fn(),
                filteredUser: undefined,
                userAttributes: undefined,
                setExtensionData: jest.fn(),
                use: jest.fn(),
                onShoppableAdsReady: jest.fn(),
            };
        });

        it('should process the message queue if a launcher and kit are attached', () => {


            roktManager.selectPlacements({} as IRoktSelectPlacementsOptions);
            roktManager.selectPlacements({} as IRoktSelectPlacementsOptions);
            roktManager.selectPlacements({} as IRoktSelectPlacementsOptions);
            
            expect(roktManager['messageQueue'].size).toBe(3);
            expect(kit.selectPlacements).toHaveBeenCalledTimes(0);

            // Indirectly attach the launcher and kit to test the message queue
            roktManager.kit = kit;

            roktManager['processMessageQueue']();
            expect(roktManager['messageQueue'].size).toBe(0);
            expect(kit.selectPlacements).toHaveBeenCalledTimes(3);
        });

        it('should call RoktManager methods (not kit methods directly) when processing queue', () => {
            // Queue some calls before kit is ready (these will be deferred)
            const selectOptions = { attributes: { test: 'value' } } as IRoktSelectPlacementsOptions;
            const extensionData = { 'test-ext': { config: true } };
            const useName = 'TestExtension';

            roktManager.selectPlacements(selectOptions);
            roktManager.setExtensionData(extensionData);
            roktManager.use(useName);

            // Verify calls were queued
            expect(roktManager['messageQueue'].size).toBe(3);
            expect(kit.selectPlacements).not.toHaveBeenCalled(); // Kit methods not called yet
            expect(kit.setExtensionData).not.toHaveBeenCalled(); // Kit methods not called yet
            expect(kit.use).not.toHaveBeenCalled(); // Kit methods not called yet

            // Spy on RoktManager methods AFTER initial calls to track queue processing
            const selectPlacementsSpy = jest.spyOn(roktManager, 'selectPlacements');
            const setExtensionDataSpy = jest.spyOn(roktManager, 'setExtensionData');
            const useSpy = jest.spyOn(roktManager, 'use');

            // Attach kit (triggers processMessageQueue)
            roktManager.attachKit(kit);

            // Verify RoktManager methods were called during queue processing
            expect(selectPlacementsSpy).toHaveBeenCalledTimes(1);
            expect(selectPlacementsSpy).toHaveBeenCalledWith(selectOptions);
            
            expect(setExtensionDataSpy).toHaveBeenCalledTimes(1);
            expect(setExtensionDataSpy).toHaveBeenCalledWith(extensionData);
            
            expect(useSpy).toHaveBeenCalledTimes(1);
            expect(useSpy).toHaveBeenCalledWith(useName);

            // Verify queue was cleared
            expect(roktManager['messageQueue'].size).toBe(0);

            // Clean up spies
            selectPlacementsSpy.mockRestore();
            setExtensionDataSpy.mockRestore();
            useSpy.mockRestore();
        });

        it('should resolve all queued promises correctly even after queue is cleared', async () => {
            const result1 = { placements: ['placement1'] };
            const result2 = { placements: ['placement2'] };
            const result3 = { placements: ['placement3'] };

            kit.selectPlacements = jest.fn()
                .mockResolvedValueOnce(result1)
                .mockResolvedValueOnce(result2)
                .mockResolvedValueOnce(result3);

            roktManager['store'].identityCallInFlight = false;
            roktManager['placementAttributesMapping'] = [];

            const mockIdentity = {
                getCurrentUser: jest.fn().mockReturnValue({
                    getUserIdentities: () => ({ userIdentities: {} }),
                    setUserAttributes: jest.fn()
                }),
                identify: jest.fn()
            } as unknown as SDKIdentityApi;

            roktManager['identityService'] = mockIdentity;

            // Queue multiple selectPlacements calls
            const promise1 = roktManager.selectPlacements({ attributes: {} } as IRoktSelectPlacementsOptions);
            const promise2 = roktManager.selectPlacements({ attributes: {} } as IRoktSelectPlacementsOptions);
            const promise3 = roktManager.selectPlacements({ attributes: {} } as IRoktSelectPlacementsOptions);

            // Verify all are queued
            expect(roktManager['messageQueue'].size).toBe(3);
            expect(kit.selectPlacements).not.toHaveBeenCalled();

            // Process the queue (this clears the queue immediately)
            roktManager.kit = kit;
            roktManager['processMessageQueue']();

            // Verify queue is cleared synchronously
            expect(roktManager['messageQueue'].size).toBe(0);

            // Wait for async processing to complete
            await resolvePromise();

            // Verify all promises resolve correctly (even though queue was cleared)
            const resolved1 = await promise1;
            const resolved2 = await promise2;
            const resolved3 = await promise3;

            expect(resolved1).toEqual(result1);
            expect(resolved2).toEqual(result2);
            expect(resolved3).toEqual(result3);

            // Verify all methods were called
            expect(kit.selectPlacements).toHaveBeenCalledTimes(3);
        });

        it('should handle promise rejections correctly even after queue is cleared', async () => {
            const testError = new Error('Test error');
            kit.selectPlacements = jest.fn().mockRejectedValue(testError);

            roktManager['store'].identityCallInFlight = false;
            roktManager['placementAttributesMapping'] = [];

            const mockIdentity = {
                getCurrentUser: jest.fn().mockReturnValue({
                    getUserIdentities: () => ({ userIdentities: {} }),
                    setUserAttributes: jest.fn()
                }),
                identify: jest.fn()
            } as unknown as SDKIdentityApi;

            roktManager['identityService'] = mockIdentity;

            // Queue a selectPlacements call
            const promise = roktManager.selectPlacements({ attributes: {} } as IRoktSelectPlacementsOptions);

            // Catch the rejection to prevent unhandled rejection warnings
            promise.catch(() => {});

            // Verify it's queued
            expect(roktManager['messageQueue'].size).toBe(1);

            // Process the queue (this clears the queue immediately)
            roktManager.kit = kit;
            roktManager['processMessageQueue']();

            // Verify queue is cleared synchronously
            expect(roktManager['messageQueue'].size).toBe(0);

            // Wait for async processing to complete
            await resolvePromise();

            // Verify promise rejects correctly (even though queue was cleared)
            await expect(promise).rejects.toThrow('Test error');
        });

        it('should resolve queued promises when kit method returns a plain value (not a Promise)', async () => {
            const returnValue = 'test-result';
            kit.use = jest.fn().mockReturnValue(returnValue);

            // Queue a method call that returns a value synchronously
            const promise = roktManager.use<string>('TestExtension');

            // Verify it's queued
            expect(roktManager['messageQueue'].size).toBe(1);

            // Process the queue (this clears the queue immediately)
            roktManager.kit = kit;
            roktManager['processMessageQueue']();

            // Verify queue is cleared synchronously
            expect(roktManager['messageQueue'].size).toBe(0);

            // Wait for async processing to complete
            await resolvePromise();

            // Verify promise resolves correctly (even though queue was cleared)
            const result = await promise;
            expect(result).toBe(returnValue);
            expect(kit.use).toHaveBeenCalledWith('TestExtension');
        });

        it('should handle synchronous method throws correctly after queue is cleared', async () => {
            const testError = new Error('Synchronous throw');
            kit.use = jest.fn().mockImplementation(() => {
                throw testError;
            });

            // Queue a method call that will throw synchronously
            const promise = roktManager.use<string>('TestExtension');

            // Catch the rejection to prevent unhandled rejection warnings
            promise.catch(() => {});

            // Verify it's queued
            expect(roktManager['messageQueue'].size).toBe(1);

            // Process the queue (this clears the queue immediately)
            roktManager.kit = kit;
            roktManager['processMessageQueue']();

            // Verify queue is cleared synchronously
            expect(roktManager['messageQueue'].size).toBe(0);

            // Wait for async processing to complete
            await resolvePromise();

            // Verify promise rejects correctly (even though queue was cleared)
            await expect(promise).rejects.toThrow('Synchronous throw');
        });

        it('should handle empty queue gracefully', () => {
            // Process an empty queue
            roktManager['processMessageQueue']();

            // Should not throw and queue should remain empty
            expect(roktManager['messageQueue'].size).toBe(0);
        });

        it('should preserve RoktManager preprocessing logic when processing deferred selectPlacements calls', () => {
            // Set up placement attributes mapping to test preprocessing
            roktManager['placementAttributesMapping'] = [
                {
                    jsmap: null,
                    map: 'original_key',
                    maptype: 'UserAttributeClass.Name',
                    value: 'mapped_key'
                }
            ];

            // Set up current user mock
            roktManager['currentUser'] = {
                setUserAttributes: jest.fn(),
                getUserIdentities: jest.fn().mockReturnValue({
                    userIdentities: {}
                })
            } as unknown as IMParticleUser;

            // Queue a selectPlacements call with attributes that need mapping
            const originalOptions: IRoktSelectPlacementsOptions = {
                attributes: {
                    original_key: 'test_value',
                    other_attr: 'other_value'
                }
            };

            roktManager.selectPlacements(originalOptions);
            expect(roktManager['messageQueue'].size).toBe(1);

            // Attach kit (triggers processMessageQueue)
            roktManager.attachKit(kit);

            // Verify the kit method was called with MAPPED attributes (proving preprocessing occurred)
            const expectedMappedOptions = {
                attributes: {
                    mapped_key: 'test_value',  // This key should be mapped
                    other_attr: 'other_value'  // This key should remain unchanged
                }
            };

            expect(kit.selectPlacements).toHaveBeenCalledWith(expectedMappedOptions);
            expect(roktManager['currentUser'].setUserAttributes).toHaveBeenCalledWith({
                mapped_key: 'test_value',
                other_attr: 'other_value'
            });
        });


        it('should skip processing if method does not exist on RoktManager', () => {
            // Manually add a message with a non-existent method name
            roktManager['queueMessage']({
                messageId: 'test_123',
                methodName: 'nonExistentMethod',
                payload: { test: 'data' },
                resolve: jest.fn(),
                reject: jest.fn()
            });

            expect(roktManager['messageQueue'].size).toBe(1);

            // Attach kit (triggers processMessageQueue)
            roktManager.attachKit(kit);

            // Verify error was logged for non-existent method
            expect(mockMPInstance.Logger.error).toHaveBeenCalledWith(
                'RoktManager: Method nonExistentMethod not found'
            );

            // Verify message was removed from queue even though method didn't exist
            expect(roktManager['messageQueue'].size).toBe(0);
        });
    });

    describe('#selectPlacements', () => {
        // Stands in for a Rokt connection that filters no identity.
        const allowEveryIdentity = (manager: RoktManager) => {
            manager['createFilteredUser'] = () => manager['currentUser'];
        };

        beforeEach(() => {
            roktManager['currentUser'] = currentUser;
            jest.clearAllMocks();
        });

        it('should capture jointSdkSelectPlacements timing when selectPlacements is called', () => {
            const mockCaptureTiming = jest.fn();
            roktManager.init(
                {} as IKitConfigs,
                {} as IMParticleUser,
                mockMPInstance.Identity,
                mockMPInstance._Store,
                mockMPInstance.Logger,
                undefined,
                mockCaptureTiming
            );
            mockCaptureTiming.mockClear();
 
            const kit: IRoktKit = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                filters: undefined,
                filteredUser: undefined,
                userAttributes: undefined,
                selectPlacements: jest.fn(),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
                use: jest.fn(),
                onShoppableAdsReady: jest.fn(),
            };

            roktManager.attachKit(kit);

            const options = {
                attributes: {}
            } as IRoktSelectPlacementsOptions;
 
            roktManager.selectPlacements(options);
            expect(mockCaptureTiming).toHaveBeenCalledWith(PerformanceMarkType.JointSdkSelectPlacements);
            expect(mockCaptureTiming).toHaveBeenCalledTimes(1);
        });
 
        it('should capture jointSdkSelectPlacements timing even when kit is not ready (deferred call)', () => {
            const mockCaptureTiming = jest.fn();
            roktManager.init(
                {} as IKitConfigs,
                {} as IMParticleUser,
                mockMPInstance.Identity,
                mockMPInstance._Store,
                mockMPInstance.Logger,
                undefined,
                mockCaptureTiming
            );
            mockCaptureTiming.mockClear();
 
            const options = {
                attributes: {}
            } as IRoktSelectPlacementsOptions;
 
            roktManager.selectPlacements(options);
            expect(mockCaptureTiming).toHaveBeenCalledWith(PerformanceMarkType.JointSdkSelectPlacements);
            expect(mockCaptureTiming).toHaveBeenCalledTimes(1);
        });

        it('should call kit.selectPlacements with empty attributes', () => {
            const kit: IRoktKit = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                filters: undefined,
                filteredUser: undefined,
                userAttributes: undefined,
                selectPlacements: jest.fn(),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
                use: jest.fn(),
                onShoppableAdsReady: jest.fn(),
            };

            roktManager.attachKit(kit);

            const options = {
                attributes: {}
            } as IRoktSelectPlacementsOptions;

            roktManager.selectPlacements(options);
            expect(kit.selectPlacements).toHaveBeenCalledWith(options);
        });

        it('should call kit.selectPlacements with passed in attributes', async () => {
            const kit: IRoktKit = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                filters: undefined,
                filteredUser: undefined,
                userAttributes: undefined,
                selectPlacements: jest.fn(),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
                use: jest.fn(),
                onShoppableAdsReady: jest.fn(),
            };

            roktManager.attachKit(kit);

            const options: IRoktSelectPlacementsOptions = {
                attributes: {
                    age: 25,
                    score: 100.5,
                    isSubscribed: true,
                    isActive: false,
                    interests: 'sports,music,books'
                }
            };

            await roktManager.selectPlacements(options);
            expect(kit.selectPlacements).toHaveBeenCalledWith(options);
        });

        it('should queue the selectPlacements method if no launcher or kit is attached', () => {
            const options = {
                attributes: {}
            } as IRoktSelectPlacementsOptions;

            roktManager.selectPlacements(options);

            expect(roktManager['kit']).toBeNull();
            expect(roktManager['messageQueue'].size).toBe(1);
            const queuedMessage = Array.from(roktManager['messageQueue'].values())[0];
            expect(queuedMessage.methodName).toBe('selectPlacements');
            expect(queuedMessage.payload).toBe(options);
        });

        it('should process queued selectPlacements calls once the launcher and kit are attached', async () => {
            const expectedResult = { placements: ['placement1', 'placement2'] };
            const kit: IRoktKit = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                filters: undefined,
                filteredUser: undefined,
                userAttributes: undefined,
                selectPlacements: jest.fn().mockResolvedValue(expectedResult),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
                use: jest.fn(),
                onShoppableAdsReady: jest.fn(),
            };

            // Ensure store has identityCallInFlight set to false (from beforeEach)
            // This prevents re-queuing when selectPlacements is called from the queue
            roktManager['store'].identityCallInFlight = false;

            const options = {
                attributes: {}
            } as IRoktSelectPlacementsOptions;

            // Start the async operation (doesn't await yet)
            const selectionPromiseTask = (async () => await roktManager.selectPlacements(options))();

            expect(selectionPromiseTask).toBeInstanceOf(Promise);

            // Give it a moment to queue the message
            await resolvePromise();
            
            // Verify the call was queued
            expect(roktManager['kit']).toBeNull();
            expect(roktManager['messageQueue'].size).toBe(1);
            const queuedMessage = Array.from(roktManager['messageQueue'].values())[0];
            expect(queuedMessage.methodName).toBe('selectPlacements');
            expect(queuedMessage.payload).toBe(options);
            expect(queuedMessage.messageId).toBeDefined();

            // Attach kit (should trigger processing of queued messages)
            roktManager.attachKit(kit);
            
            // Now await the promise task to verify the actual result
            const result = await selectionPromiseTask;
            
            expect(roktManager['kit']).not.toBeNull();
            expect(roktManager['messageQueue'].size).toBe(0);
            expect(kit.selectPlacements).toHaveBeenCalledWith(options);
            expect(result).toEqual(expectedResult);
        });

        it('should pass through the correct attributes to kit.selectPlacements', () => {
            const kit: IRoktKit = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                filters: undefined,
                filteredUser: undefined,
                userAttributes: undefined,

                // We are mocking the selectPlacements method to return the
                // launcher's selectPlacements method and verify that
                // both the kit's and the launcher's selectPlacements methods
                // are called with the correct options
                // This will happen through the Web Kit's selectPlacements method
                selectPlacements: jest.fn().mockImplementation((options) => {
                    return kit.launcher.selectPlacements(options);
                }),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
                use: jest.fn(),
                onShoppableAdsReady: jest.fn(),
            };

            roktManager.attachKit(kit);

            const options: IRoktSelectPlacementsOptions = {
                attributes: {
                    age: 25,
                    score: 100.5,
                    isSubscribed: true,
                    isActive: false,
                    interests: 'sports,music,books'
                }
            };

            roktManager.selectPlacements(options);
            expect(kit.selectPlacements).toHaveBeenCalledWith(options);
            expect(kit.launcher.selectPlacements).toHaveBeenCalledWith(options);
        });

        it('should pass sandbox flag as an attribute through to kit.selectPlacements', () => {
            const kit: IRoktKit = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                filters: undefined,
                filteredUser: undefined,
                selectPlacements: jest.fn(),
                setExtensionData: jest.fn(),
                hashAttributes: jest.fn(),
                userAttributes: undefined,
                use: jest.fn(),
                onShoppableAdsReady: jest.fn(),
            };

            roktManager.attachKit(kit);

            const options: IRoktSelectPlacementsOptions = {
                attributes: {
                    customAttr: 'value',
                    sandbox: true
                },
                identifier: 'test-identifier'
            };

            roktManager.selectPlacements(options);
            expect(kit.selectPlacements).toHaveBeenCalledWith(options);
        });

        it('should NOT override global sandbox in placement attributes when initialized as true', () => {
            const kit: IRoktKit = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                filters: undefined,
                filteredUser: undefined,
                userAttributes: undefined,
                selectPlacements: jest.fn(),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
                use: jest.fn(),
                onShoppableAdsReady: jest.fn(),
            };

            roktManager.attachKit(kit);
            roktManager['sandbox'] = true;

            const options: IRoktSelectPlacementsOptions = {
                attributes: {
                    customAttr: 'value',
                    sandbox: false
                }
            };

            roktManager.selectPlacements(options);

            expect(roktManager['sandbox']).toBeTruthy();
            expect(kit.selectPlacements).toHaveBeenCalledWith(options);
        });

        it('should pass mapped attributes to kit.launcher.selectPlacements', () => {
            const kit: Partial<IRoktKit> = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                hashAttributes: jest.fn(),
                selectPlacements: jest.fn(),
                setExtensionData: jest.fn(),
                use: jest.fn(),
                onShoppableAdsReady: jest.fn(),
            };

            roktManager.kit = kit as IRoktKit;
            roktManager['placementAttributesMapping'] = [
                {
                    jsmap: null,
                    map: 'f.name',
                    maptype: 'UserAttributeClass.Name',
                    value: 'firstname'
                },
                {
                    jsmap: null,
                    map: 'last_name',
                    maptype: 'UserAttributeClass.Name',
                    value: 'lastname'
                }
            ];

            const options: IRoktSelectPlacementsOptions = {
                attributes: {
                    'f.name': 'John',
                    'last_name': 'Doe',
                    'score': 42,
                }
            };

            const expectedOptions = {
                attributes: {
                    firstname: 'John',
                    lastname: 'Doe',
                    score: 42,
                }
            };

            roktManager.selectPlacements(options);
            expect(kit.selectPlacements).toHaveBeenCalledWith(expectedOptions);
        });

        it('should pass original attributes to kit.launcher.selectPlacements if no mapping is provided', () => {
            const kit: Partial<IRoktKit> = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                hashAttributes: jest.fn(),
                selectPlacements: jest.fn(),
                setExtensionData: jest.fn(),
                use: jest.fn(),
                onShoppableAdsReady: jest.fn(),
            };

            roktManager.kit = kit as IRoktKit;
            roktManager['placementAttributesMapping'] = [];

            const options: IRoktSelectPlacementsOptions = {
                attributes: {
                    'f.name': 'John',
                    'last_name': 'Doe',
                    'score': 42,
                    'age': 25,
                }
            };

            roktManager.selectPlacements(options);
            expect(kit.selectPlacements).toHaveBeenCalledWith(options);
        });

        it('should set the mapped attributes on the current user via setUserAttributes', async () => {
            const kit: Partial<IRoktKit> = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                selectPlacements: jest.fn(),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
                use: jest.fn(),
                onShoppableAdsReady: jest.fn(),
            };

            roktManager.kit = kit as IRoktKit;
            roktManager['currentUser'] = {
                setUserAttributes: jest.fn()
            } as unknown as IMParticleUser;

            roktManager['placementAttributesMapping'] = [
                {
                    jsmap: null,
                    map: 'f.name',
                    maptype: 'UserAttributeClass.Name',
                    value: 'firstname'
                },
                {
                    jsmap: null,
                    map: 'last_name',
                    maptype: 'UserAttributeClass.Name',
                    value: 'lastname'
                }
            ];

            const options: IRoktSelectPlacementsOptions = {
                attributes: {
                    'f.name': 'John',
                    'last_name': 'Doe',
                    'age': 25,
                    'score': 42,
                }
            };

            await roktManager.selectPlacements(options);
            expect(roktManager['currentUser'].setUserAttributes).toHaveBeenCalledWith({
                firstname: 'John',
                lastname: 'Doe',
                age: 25,
                score: 42,
            });
        });

        it('should not set reserved attributes on the current user', async () => {
            const setUserAttributesSpy = jest.fn();
            // Configure current user with matching email to bypass identify flow so
            // we can focus on testing that reserved attributes are filtered out
            mockMPInstance.Identity.getCurrentUser = jest.fn().mockReturnValue({
                getMPID: () => testMPID,
                getUserIdentities: () => ({
                    userIdentities: {
                        email: 'test@example.com'
                    }
                }),
                setUserAttributes: setUserAttributesSpy,
            });

            const kit: Partial<IRoktKit> = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                selectPlacements: jest.fn().mockResolvedValue({}),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
                use: jest.fn(),
                onShoppableAdsReady: jest.fn(),
            };

            roktManager.kit = kit as IRoktKit;

            const options: IRoktSelectPlacementsOptions = {
                attributes: {
                    'sandbox': true,
                    'email': 'test@example.com'
                }
            };

            await roktManager.selectPlacements(options);
            expect(kit.selectPlacements).toHaveBeenCalledWith(options);
            expect(setUserAttributesSpy).not.toHaveBeenCalledWith({
                sandbox: true
            });
        });

        describe('paypalpayerid', () => {
            let setUserAttributesSpy: jest.Mock;
            let kit: Partial<IRoktKit>;

            beforeEach(() => {
                setUserAttributesSpy = jest.fn();
                // The current user already has the passed email, so no identify starts and
                // the attributes are written to this user straight away.
                mockMPInstance.Identity.getCurrentUser = jest.fn().mockReturnValue({
                    getMPID: () => testMPID,
                    getUserIdentities: () => ({
                        userIdentities: {
                            email: 'test@example.com'
                        }
                    }),
                    setUserAttributes: setUserAttributesSpy,
                });

                kit = {
                    launcher: {
                        selectPlacements: jest.fn(),
                        hashAttributes: jest.fn(),
                        use: jest.fn(),
                    },
                    selectPlacements: jest.fn().mockResolvedValue({}),
                    hashAttributes: jest.fn(),
                    setExtensionData: jest.fn(),
                    use: jest.fn(),
                    onShoppableAdsReady: jest.fn(),
                };
                roktManager.kit = kit as IRoktKit;
            });

            it('is sent to the kit and not saved to the current user', async () => {
                await roktManager.selectPlacements({
                    attributes: {
                        email: 'test@example.com',
                        firstname: 'Jane',
                        paypalpayerid: 'PAYERID123',
                    }
                });

                expect(setUserAttributesSpy).toHaveBeenCalledTimes(1);
                expect(setUserAttributesSpy).toHaveBeenCalledWith({
                    email: 'test@example.com',
                    firstname: 'Jane',
                });
                expect(kit.selectPlacements).toHaveBeenCalledTimes(1);
                expect((kit.selectPlacements as jest.Mock).mock.calls[0][0].attributes).toMatchObject({
                    email: 'test@example.com',
                    firstname: 'Jane',
                    paypalpayerid: 'PAYERID123',
                });
            });

            it('is kept off the current user in any letter case and sent to the kit as passed', async () => {
                await roktManager.selectPlacements({
                    attributes: {
                        email: 'test@example.com',
                        PayPalPayerID: 'PAYERID123',
                    }
                });

                expect(setUserAttributesSpy).toHaveBeenCalledWith({
                    email: 'test@example.com',
                });
                expect((kit.selectPlacements as jest.Mock).mock.calls[0][0].attributes).toMatchObject({
                    PayPalPayerID: 'PAYERID123',
                });
            });

            it('is kept off the current user when a placement attribute mapping renames a key to it', async () => {
                roktManager['placementAttributesMapping'] = [
                    {
                        jsmap: null,
                        map: 'payer_id',
                        maptype: 'UserAttributeClass.Name',
                        value: 'paypalpayerid'
                    }
                ];

                await roktManager.selectPlacements({
                    attributes: {
                        email: 'test@example.com',
                        payer_id: 'PAYERID123',
                    }
                });

                expect(setUserAttributesSpy).toHaveBeenCalledWith({
                    email: 'test@example.com',
                });
                expect((kit.selectPlacements as jest.Mock).mock.calls[0][0].attributes).toMatchObject({
                    paypalpayerid: 'PAYERID123',
                });
            });

            it('keeps sandbox off the current user in any letter case and sends it to the kit as passed', async () => {
                await roktManager.selectPlacements({
                    attributes: {
                        email: 'test@example.com',
                        Sandbox: true,
                        SANDBOX: false,
                    }
                });

                expect(setUserAttributesSpy).toHaveBeenCalledWith({
                    email: 'test@example.com',
                });
                expect((kit.selectPlacements as jest.Mock).mock.calls[0][0].attributes).toMatchObject({
                    Sandbox: true,
                    SANDBOX: false,
                });
            });
        });

        describe('order and payment keys', () => {
            let setUserAttributesSpy: jest.Mock;
            let kit: Partial<IRoktKit>;

            beforeEach(() => {
                setUserAttributesSpy = jest.fn();
                // The current user already has the passed email, so no identify starts and
                // the attributes are written to this user straight away.
                mockMPInstance.Identity.getCurrentUser = jest.fn().mockReturnValue({
                    getMPID: () => testMPID,
                    getUserIdentities: () => ({
                        userIdentities: {
                            email: 'test@example.com'
                        }
                    }),
                    setUserAttributes: setUserAttributesSpy,
                });

                kit = {
                    launcher: {
                        selectPlacements: jest.fn(),
                        hashAttributes: jest.fn(),
                        use: jest.fn(),
                    },
                    selectPlacements: jest.fn().mockResolvedValue({}),
                    hashAttributes: jest.fn(),
                    setExtensionData: jest.fn(),
                    use: jest.fn(),
                    onShoppableAdsReady: jest.fn(),
                };
                // A kit from the release that keeps these keys to the call: it names the ones it reads back from the
                // profile, here none.
                (kit as Record<string, unknown>).isProfileKeptAttribute = () => false;
                roktManager.kit = kit as IRoktKit;
            });

            it('are sent to the kit on the call but not saved to the current user', async () => {
                const passed = {
                    email: 'test@example.com',
                    loyaltyTier: 'gold',
                    paymenttype: 'paypal',
                    confirmationref: 'A123',
                    amount: 84.1,
                    ccbin: '411111',
                    transactionid: 'T1',
                    paymentserviceproviderattribute: 'x',
                };
                await roktManager.selectPlacements({ attributes: passed });

                expect(setUserAttributesSpy).toHaveBeenCalledTimes(1);
                expect(setUserAttributesSpy).toHaveBeenCalledWith({
                    email: 'test@example.com',
                    loyaltyTier: 'gold',
                });
                expect((kit.selectPlacements as jest.Mock).mock.calls[0][0].attributes).toMatchObject(passed);
            });

            it.each([
                'payment_type',
                'PaymentType',
                'payment-type',
                'PAYMENT TYPE',
                'Confirmation_Ref',
                'cc_bin',
                'total_price',
                'cart-items',
                'Payment_Service_Provider_Name',
            ])('keeps %s off the current user and sends it to the kit as passed', async (key) => {
                await roktManager.selectPlacements({
                    attributes: { email: 'test@example.com', [key]: 'value' },
                });

                expect(setUserAttributesSpy).toHaveBeenCalledWith({
                    email: 'test@example.com',
                });
                expect((kit.selectPlacements as jest.Mock).mock.calls[0][0].attributes).toMatchObject({
                    [key]: 'value',
                });
            });

            it('keeps a key off the current user when its passed name or its mapped name is listed', async () => {
                roktManager['placementAttributesMapping'] = [
                    { jsmap: null, map: 'pmt', maptype: 'UserAttributeClass.Name', value: 'paymenttype' },
                    { jsmap: null, map: 'order_ref', maptype: 'UserAttributeClass.Name', value: 'ref' },
                    { jsmap: null, map: 'tier', maptype: 'UserAttributeClass.Name', value: 'loyaltyTier' },
                ];

                await roktManager.selectPlacements({
                    attributes: {
                        email: 'test@example.com',
                        pmt: 'paypal',
                        order_ref: 'A123',
                        tier: 'gold',
                    },
                });

                expect(setUserAttributesSpy).toHaveBeenCalledWith({
                    email: 'test@example.com',
                    ref: 'A123',
                    loyaltyTier: 'gold',
                });
                expect((kit.selectPlacements as jest.Mock).mock.calls[0][0].attributes).toMatchObject({
                    paymenttype: 'paypal',
                    ref: 'A123',
                    loyaltyTier: 'gold',
                });
            });

            it('keeps a listed passed name off the current user when a mapping renames it', async () => {
                roktManager['placementAttributesMapping'] = [
                    { jsmap: null, map: 'payment_type', maptype: 'UserAttributeClass.Name', value: 'pmt' },
                ];

                await roktManager.selectPlacements({
                    attributes: { email: 'test@example.com', payment_type: 'paypal' },
                });

                expect(setUserAttributesSpy).toHaveBeenCalledWith({
                    email: 'test@example.com',
                });
                expect((kit.selectPlacements as jest.Mock).mock.calls[0][0].attributes).toMatchObject({
                    pmt: 'paypal',
                });
            });

            it('saves an attribute named like a built-in object property', async () => {
                roktManager['placementAttributesMapping'] = [
                    { jsmap: null, map: 'pmt', maptype: 'UserAttributeClass.Name', value: 'paymenttype' },
                ];

                await roktManager.selectPlacements({
                    attributes: { email: 'test@example.com', constructor: 'c', toString: 't' },
                });

                expect(setUserAttributesSpy).toHaveBeenCalledWith({
                    email: 'test@example.com',
                    constructor: 'c',
                    toString: 't',
                });
                // The call sends them under the same names the profile gets.
                const sent = (kit.selectPlacements as jest.Mock).mock.calls[0][0].attributes;
                expect(Object.keys(sent).sort()).toEqual(['constructor', 'email', 'toString']);
                expect(sent.constructor).toBe('c');
                expect(sent.toString).toBe('t');
            });

            it('saves the value the call sends when two passed keys map to one name', async () => {
                roktManager['placementAttributesMapping'] = [
                    { jsmap: null, map: 'currencyCode', maptype: 'UserAttributeClass.Name', value: 'shopCurrency' },
                    { jsmap: null, map: 'currency', maptype: 'UserAttributeClass.Name', value: 'shopCurrency' },
                    { jsmap: null, map: 'tierA', maptype: 'UserAttributeClass.Name', value: 'tier' },
                    { jsmap: null, map: 'tierB', maptype: 'UserAttributeClass.Name', value: 'tier' },
                ];

                await roktManager.selectPlacements({
                    attributes: {
                        email: 'test@example.com',
                        currencyCode: 'EUR',
                        currency: 'USD',
                        tierA: 'silver',
                        tierB: 'gold',
                    },
                });

                // currency wins on the call and is a listed key, so nothing is saved under shopCurrency.
                expect(setUserAttributesSpy).toHaveBeenCalledWith({
                    email: 'test@example.com',
                    tier: 'gold',
                });
                expect((kit.selectPlacements as jest.Mock).mock.calls[0][0].attributes).toMatchObject({
                    shopCurrency: 'USD',
                    tier: 'gold',
                });
            });

            it('takes a mapping whose source is named hasOwnProperty like any other', async () => {
                roktManager['placementAttributesMapping'] = [
                    { jsmap: null, map: 'hasOwnProperty', maptype: 'UserAttributeClass.Name', value: 'odd' },
                ];

                await roktManager.selectPlacements({
                    attributes: { email: 'test@example.com', tier: 'gold' },
                });

                expect(setUserAttributesSpy).toHaveBeenCalledWith({
                    email: 'test@example.com',
                    tier: 'gold',
                });
            });

            it('saves a listed key the kit reads back from the profile itself, and only that one', async () => {
                (kit as Record<string, unknown>).isProfileKeptAttribute = (key: string) => key.toLowerCase() === 'cartitems';

                await roktManager.selectPlacements({
                    attributes: {
                        email: 'test@example.com',
                        cartItems: ['sku-1'],
                        paymenttype: 'paypal',
                    },
                });

                expect(setUserAttributesSpy).toHaveBeenCalledWith({
                    email: 'test@example.com',
                    cartItems: JSON.stringify(['sku-1']),
                });
            });

            it('saves no listed key with a kit that names none', async () => {
                await roktManager.selectPlacements({
                    attributes: { email: 'test@example.com', cartItems: ['sku-1'] },
                });

                expect(setUserAttributesSpy).toHaveBeenCalledWith({
                    email: 'test@example.com',
                });
            });

            describe('with a kit that cannot name the keys it reads back from the profile', () => {
                const cartSetting = (entries: unknown[], schemaVersion: unknown = 1) =>
                    JSON.stringify({ schemaVersion, entries });
                // The fields an earlier kit requires of every entry, then the two that make it the cart entry.
                const cartEntry = {
                    pathname: '/cart',
                    targetPageIdentifier: 'cart',
                    attributeKeys: ['email'],
                    cartIntent: true,
                    cartUserAttribute: 'cartItems',
                };
                const otherEntry = { pathname: '/pay', targetPageIdentifier: 'pay', attributeKeys: ['email'] };
                const accountId = '1234';

                const passed = {
                    email: 'test@example.com',
                    cartItems: ['sku-1'],
                    ccbin: '411111',
                    last4: '1111',
                    orderid: 'O1',
                    totalprice: 84.1,
                    paymenttype: 'paypal',
                    paypalpayerid: 'P1',
                    paypal_payer_id: 'P2',
                    'paypal-payer-id': 'P3',
                    PayPalPayerId: 'P4',
                    Sandbox: true,
                };
                const emailAndCart = {
                    email: 'test@example.com',
                    cartItems: JSON.stringify(['sku-1']),
                };
                const emailOnly = { email: 'test@example.com' };

                // An earlier Rokt kit has no isProfileKeptAttribute. It reads its cart attribute from the profile, under
                // the name the account's preselectionConfig kit setting gives.
                const useEarlierKit = (preselectionConfig?: string) => {
                    delete (kit as Record<string, unknown>).isProfileKeptAttribute;
                    usePreselectionConfig(preselectionConfig);
                };

                const usePreselectionConfig = (preselectionConfig?: string) => {
                    roktManager.init(
                        { settings: { accountId, preselectionConfig } } as unknown as IKitConfigs,
                        {} as IMParticleUser,
                        mockMPInstance.Identity,
                        mockMPInstance._Store,
                        mockMPInstance.Logger,
                        undefined,
                    );
                    roktManager['store'].identityCallInFlight = false;
                };

                it('saves the cart attribute an earlier kit reads from the profile, and no other listed key', async () => {
                    useEarlierKit(cartSetting([cartEntry]));

                    await roktManager.selectPlacements({ attributes: passed });

                    expect(setUserAttributesSpy).toHaveBeenCalledTimes(1);
                    expect(setUserAttributesSpy).toHaveBeenCalledWith(emailAndCart);
                    expect((kit.selectPlacements as jest.Mock).mock.calls[0][0].attributes).toMatchObject(passed);
                });

                it('matches the cart attribute of an earlier kit in any letter case', async () => {
                    useEarlierKit(cartSetting([{ ...cartEntry, cartUserAttribute: 'CARTITEMS' }]));

                    await roktManager.selectPlacements({
                        attributes: { email: 'test@example.com', cartitems: ['sku-1'], quantity: 2 },
                    });

                    expect(setUserAttributesSpy).toHaveBeenCalledWith({
                        email: 'test@example.com',
                        cartitems: JSON.stringify(['sku-1']),
                    });
                });

                it('reads a setting whose quotes arrive as &quot;', async () => {
                    useEarlierKit(cartSetting([cartEntry]).replace(/"/g, '&quot;'));

                    await roktManager.selectPlacements({ attributes: passed });

                    expect(setUserAttributesSpy).toHaveBeenCalledWith(emailAndCart);
                });

                it('saves under its mapped name a cart attribute a mapping renames, for an earlier kit', async () => {
                    useEarlierKit(cartSetting([cartEntry]));
                    roktManager['placementAttributesMapping'] = [
                        { jsmap: null, map: 'basket', maptype: 'UserAttributeClass.Name', value: 'cartItems' },
                        { jsmap: null, map: 'payer', maptype: 'UserAttributeClass.Name', value: 'paypal_payer_id' },
                        { jsmap: null, map: 'order_id', maptype: 'UserAttributeClass.Name', value: 'ref' },
                    ];

                    await roktManager.selectPlacements({
                        attributes: { email: 'test@example.com', basket: ['sku-1'], payer: 'P1', order_id: 'O1' },
                    });

                    expect(setUserAttributesSpy).toHaveBeenCalledWith(emailAndCart);
                });

                // A mapping can rename a payment or order field to the cart attribute. The kit reads the cart name from
                // the profile, not the passed name, so the passed name's own exclusion still holds.
                const paymentNames = ['ccbin', 'cc_bin', 'last4', 'paypalpayerid', 'paypal_payer_id', 'PayPalPayerId', 'orderid'];
                const mapToCart = (passedName: string) => ({
                    jsmap: null,
                    map: passedName,
                    maptype: 'UserAttributeClass.Name',
                    value: 'cartItems',
                });

                it.each(paymentNames)(
                    'keeps %s off the profile when a mapping renames it to the cart attribute of an earlier kit',
                    async passedName => {
                        useEarlierKit(cartSetting([cartEntry]));
                        roktManager['placementAttributesMapping'] = [mapToCart(passedName)];

                        await roktManager.selectPlacements({
                            attributes: { email: 'test@example.com', [passedName]: '411111' },
                        });

                        expect(setUserAttributesSpy).toHaveBeenCalledTimes(1);
                        expect(setUserAttributesSpy).toHaveBeenCalledWith(emailOnly);
                        expect((kit.selectPlacements as jest.Mock).mock.calls[0][0].attributes).toMatchObject({
                            cartItems: '411111',
                        });
                    },
                );

                it.each(paymentNames)(
                    'keeps %s off the profile when a mapping renames it to a key the kit names',
                    async passedName => {
                        usePreselectionConfig(cartSetting([cartEntry]));
                        (kit as Record<string, unknown>).isProfileKeptAttribute = (key: string) =>
                            key.toLowerCase() === 'cartitems';
                        roktManager['placementAttributesMapping'] = [mapToCart(passedName)];

                        await roktManager.selectPlacements({
                            attributes: { email: 'test@example.com', [passedName]: '411111' },
                        });

                        expect(setUserAttributesSpy).toHaveBeenCalledWith(emailOnly);
                    },
                );

                it('keeps a payment field off the profile when it wins the cart name over the cart itself', async () => {
                    useEarlierKit(cartSetting([cartEntry]));
                    roktManager['placementAttributesMapping'] = [mapToCart('ccbin')];

                    await roktManager.selectPlacements({
                        attributes: { email: 'test@example.com', cartItems: ['sku-1'], ccbin: '411111' },
                    });

                    expect(setUserAttributesSpy).toHaveBeenCalledWith(emailOnly);
                });

                it('still saves the cart under the cart name, passed as it is or renamed from a name that is not listed', async () => {
                    useEarlierKit(cartSetting([cartEntry]));
                    roktManager['placementAttributesMapping'] = [mapToCart('ccbin'), mapToCart('basket')];

                    await roktManager.selectPlacements({
                        attributes: { email: 'test@example.com', cartItems: ['sku-1'] },
                    });
                    await roktManager.selectPlacements({
                        attributes: { email: 'test@example.com', basket: ['sku-1'] },
                    });

                    expect(setUserAttributesSpy).toHaveBeenNthCalledWith(1, emailAndCart);
                    expect(setUserAttributesSpy).toHaveBeenNthCalledWith(2, emailAndCart);
                });

                it.each(['cartItems', 'cart_items'])(
                    'still saves the cart when a mapping renames %s to a cart attribute that is not listed',
                    async passedName => {
                        const basketEntry = { ...cartEntry, cartUserAttribute: 'basket' };
                        const toBasket = { ...mapToCart(passedName), value: 'basket' };
                        const toOther = { ...mapToCart(passedName), value: 'other' };
                        const saved = { email: 'test@example.com', basket: JSON.stringify(['sku-1']) };
                        const attributes = { email: 'test@example.com', [passedName]: ['sku-1'] };

                        useEarlierKit(cartSetting([basketEntry]));
                        roktManager['placementAttributesMapping'] = [toBasket];
                        await roktManager.selectPlacements({ attributes });

                        (kit as Record<string, unknown>).isProfileKeptAttribute = (key: string) => key === 'basket';
                        await roktManager.selectPlacements({ attributes });

                        // Renamed to a name the kit does not read, the cart stays off like any listed name.
                        roktManager['placementAttributesMapping'] = [toOther];
                        await roktManager.selectPlacements({ attributes });

                        expect(setUserAttributesSpy).toHaveBeenNthCalledWith(1, saved);
                        expect(setUserAttributesSpy).toHaveBeenNthCalledWith(2, saved);
                        expect(setUserAttributesSpy).toHaveBeenNthCalledWith(3, emailOnly);
                    },
                );

                it('keeps a payment field off the profile when a mapping renames it to a cart attribute that is not listed', async () => {
                    useEarlierKit(cartSetting([{ ...cartEntry, cartUserAttribute: 'basket' }]));
                    roktManager['placementAttributesMapping'] = [{ ...mapToCart('ccbin'), value: 'basket' }];

                    await roktManager.selectPlacements({
                        attributes: { email: 'test@example.com', ccbin: '411111' },
                    });

                    expect(setUserAttributesSpy).toHaveBeenCalledWith(emailOnly);
                });

                it('still saves a listed cart attribute when a mapping changes only its letter case', async () => {
                    const quantityEntry = { ...cartEntry, cartUserAttribute: 'quantity' };
                    const attributes = { email: 'test@example.com', Quantity: 2, ccbin: '411111' };
                    const saved = { email: 'test@example.com', quantity: 2 };
                    useEarlierKit(cartSetting([quantityEntry]));
                    roktManager['placementAttributesMapping'] = [
                        { jsmap: null, map: 'Quantity', maptype: 'UserAttributeClass.Name', value: 'quantity' },
                    ];
                    await roktManager.selectPlacements({ attributes });

                    (kit as Record<string, unknown>).isProfileKeptAttribute = (key: string) =>
                        key.toLowerCase() === 'quantity';
                    await roktManager.selectPlacements({ attributes });

                    // A payment field renamed to that cart attribute still stays off.
                    roktManager['placementAttributesMapping'] = [{ ...mapToCart('ccbin'), value: 'quantity' }];
                    await roktManager.selectPlacements({ attributes: { email: 'test@example.com', ccbin: '411111' } });

                    expect(setUserAttributesSpy).toHaveBeenNthCalledWith(1, saved);
                    expect(setUserAttributesSpy).toHaveBeenNthCalledWith(2, saved);
                    expect(setUserAttributesSpy).toHaveBeenNthCalledWith(3, emailOnly);
                });

                it('saves a cart attribute an earlier kit reads under a name that is not listed, as any other', async () => {
                    useEarlierKit(cartSetting([{ ...cartEntry, cartUserAttribute: 'basket' }]));

                    await roktManager.selectPlacements({
                        attributes: { email: 'test@example.com', basket: ['sku-1'], cartItems: ['sku-1'] },
                    });

                    expect(setUserAttributesSpy).toHaveBeenCalledWith({
                        email: 'test@example.com',
                        basket: JSON.stringify(['sku-1']),
                    });
                });

                it.each([
                    ['no preselectionConfig setting', undefined],
                    ['an empty setting', ''],
                    ['a setting that is not JSON', '{'],
                    ['a setting that is not an object', '"cartItems"'],
                    ['a setting with no entries', JSON.stringify({ schemaVersion: 1 })],
                    ['a schema version an earlier kit does not read', cartSetting([cartEntry], 2)],
                    ['no cartIntent entry', cartSetting([{ ...otherEntry, cartUserAttribute: 'cartItems' }])],
                    ['two cartIntent entries', cartSetting([cartEntry, { ...otherEntry, cartIntent: true }])],
                    [
                        'a cartIntent entry that names no cart attribute',
                        cartSetting([{ ...otherEntry, cartIntent: true }]),
                    ],
                    ['a cart attribute that is not a string', cartSetting([{ ...cartEntry, cartUserAttribute: ['cartItems'] }])],
                    ['an entry that is not an object', cartSetting([null, 'cartItems'])],
                ])('saves no listed key for an earlier kit with %s', async (_name, preselectionConfig) => {
                    useEarlierKit(preselectionConfig);

                    await roktManager.selectPlacements({ attributes: passed });

                    expect(setUserAttributesSpy).toHaveBeenCalledWith(emailOnly);
                    expect(kit.selectPlacements).toHaveBeenCalledTimes(1);
                });

                const everyCheckedFieldSetting = cartSetting([
                    {
                        ...cartEntry,
                        accountId,
                        pathnames: ['/bag'],
                        attributeKeys: ['email', 'firstname'],
                        optionalAttributeKeys: ['firstname'],
                        identityKeys: ['email'],
                        dispatchDelayMs: 500,
                        triggerEventNames: ['add_to_cart'],
                        releaseHoldOnRouteChange: true,
                        checkoutStepIntent: false,
                        hosts: ['shop.example.com'],
                    },
                    { ...otherEntry, optionalAttributeKeys: [], cartIntent: false, cartUserAttribute: 7 },
                ]);

                it('saves the cart attribute for a setting that uses every field core checks', async () => {
                    useEarlierKit(everyCheckedFieldSetting);

                    await roktManager.selectPlacements({ attributes: passed });

                    expect(setUserAttributesSpy).toHaveBeenCalledWith(emailAndCart);
                });

                // An earlier kit rejects the whole setting when any entry breaks one of its rules, and then reads no
                // cart attribute. Each setting here names cartItems on one cartIntent entry and breaks one rule.
                const rejectedSettings: [string, string][] = [
                    ['two entries with one targetPageIdentifier', cartSetting([cartEntry, { ...otherEntry, targetPageIdentifier: 'cart' }])],
                    ['entries that are not all objects', cartSetting([cartEntry, null])],
                    ['an entry for another account', cartSetting([cartEntry, { ...otherEntry, accountId: '5678' }])],
                    ['an entry with no pathname', cartSetting([cartEntry, { ...otherEntry, pathname: undefined }])],
                    ['a pathname that does not start with a slash', cartSetting([cartEntry, { ...otherEntry, pathname: 'pay' }])],
                    ['an empty pathnames list', cartSetting([cartEntry, { ...otherEntry, pathnames: [] }])],
                    ['a listed pathname that does not start with a slash', cartSetting([cartEntry, { ...otherEntry, pathnames: ['pay'] }])],
                    ['an entry with no targetPageIdentifier', cartSetting([{ ...cartEntry, targetPageIdentifier: undefined }])],
                    ['an empty targetPageIdentifier', cartSetting([cartEntry, { ...otherEntry, targetPageIdentifier: '' }])],
                    ['an entry with no attributeKeys', cartSetting([{ ...cartEntry, attributeKeys: undefined }])],
                    ['an empty attributeKeys list', cartSetting([cartEntry, { ...otherEntry, attributeKeys: [] }])],
                    ['an attribute key that is not a string', cartSetting([cartEntry, { ...otherEntry, attributeKeys: [1] }])],
                    ['an optional key outside attributeKeys', cartSetting([cartEntry, { ...otherEntry, optionalAttributeKeys: ['zip'] }])],
                    ['an empty identityKeys list', cartSetting([cartEntry, { ...otherEntry, identityKeys: [] }])],
                    ['an identity key outside attributeKeys', cartSetting([cartEntry, { ...otherEntry, identityKeys: ['zip'] }])],
                    ['a negative dispatchDelayMs', cartSetting([cartEntry, { ...otherEntry, dispatchDelayMs: -1 }])],
                    ['a fractional dispatchDelayMs', cartSetting([cartEntry, { ...otherEntry, dispatchDelayMs: 1.5 }])],
                    ['a dispatchDelayMs over a minute', cartSetting([cartEntry, { ...otherEntry, dispatchDelayMs: 60001 }])],
                    ['an empty triggerEventNames list', cartSetting([cartEntry, { ...otherEntry, triggerEventNames: [] }])],
                    ['an empty trigger event name', cartSetting([cartEntry, { ...otherEntry, triggerEventNames: [''] }])],
                    ['a releaseHoldOnRouteChange that is not a boolean', cartSetting([cartEntry, { ...otherEntry, releaseHoldOnRouteChange: 'yes' }])],
                    ['a checkoutStepIntent that is not a boolean', cartSetting([cartEntry, { ...otherEntry, checkoutStepIntent: 1 }])],
                    ['a cartIntent that is not a boolean', cartSetting([cartEntry, { ...otherEntry, cartIntent: 'yes' }])],
                    ['an empty hosts list', cartSetting([cartEntry, { ...otherEntry, hosts: [] }])],
                    ['a host that is not lower case', cartSetting([cartEntry, { ...otherEntry, hosts: ['Shop.example.com'] }])],
                    ['a field set to null', cartSetting([cartEntry, { ...otherEntry, pathnames: null }])],
                ];

                // Core does not repeat an earlier kit's rules for these fields, so it cannot tell whether the kit took
                // a setting that has one, and saves no listed key.
                const uncheckedSettings: [string, string][] = [
                    'targetPageIdentifierAttribute',
                    'alternateTargetPageIdentifiers',
                    'widenedOptionalAttributeKeys',
                    'intentSelectors',
                    'readEmailInput',
                    'preselectAttributeDefaults',
                    'preselectAttributeOverrides',
                    'constructor',
                    'aFieldFromALaterKit',
                ].map(field => [`an entry with ${field}`, cartSetting([cartEntry, { ...otherEntry, [field]: true }])]);

                describe.each([
                    ['attached before the call', false],
                    ['that attaches after the call', true],
                ])('with an earlier kit %s', (_when, attachesAfterTheCall) => {
                    it.each([...rejectedSettings, ...uncheckedSettings])(
                        'saves no listed key for a setting with %s',
                        async (_name, preselectionConfig) => {
                            useEarlierKit(preselectionConfig);
                            if (attachesAfterTheCall) {
                                roktManager.kit = null;
                            }

                            const selection = roktManager.selectPlacements({ attributes: passed });
                            if (attachesAfterTheCall) {
                                await Promise.resolve();
                                expect(setUserAttributesSpy).not.toHaveBeenCalled();
                                roktManager.attachKit(kit as IRoktKit);
                            }
                            await selection;

                            expect(setUserAttributesSpy).toHaveBeenCalledTimes(1);
                            expect(setUserAttributesSpy).toHaveBeenCalledWith(emailOnly);
                            expect(kit.selectPlacements).toHaveBeenCalledTimes(1);
                        }
                    );
                });

                it('saves no listed key for an earlier kit when the account has no account ID', async () => {
                    delete (kit as Record<string, unknown>).isProfileKeptAttribute;
                    roktManager.init(
                        { settings: { preselectionConfig: cartSetting([cartEntry]) } } as unknown as IKitConfigs,
                        {} as IMParticleUser,
                        mockMPInstance.Identity,
                        mockMPInstance._Store,
                        mockMPInstance.Logger,
                        undefined,
                    );
                    roktManager['store'].identityCallInFlight = false;

                    await roktManager.selectPlacements({ attributes: passed });

                    expect(setUserAttributesSpy).toHaveBeenCalledWith(emailOnly);
                });

                it('exempts no name from the profile filter while no kit is attached', () => {
                    useEarlierKit(cartSetting([cartEntry]));
                    roktManager.kit = null;

                    expect(roktManager['toUserAttributes'](passed, [])).toEqual(emailOnly);
                });

                it('forgets the cart attribute when a later init has no such setting', async () => {
                    useEarlierKit(cartSetting([cartEntry]));
                    usePreselectionConfig(undefined);

                    await roktManager.selectPlacements({ attributes: passed });

                    expect(setUserAttributesSpy).toHaveBeenCalledWith(emailOnly);
                });

                it('saves nothing while no kit is attached', async () => {
                    useEarlierKit(cartSetting([cartEntry]));
                    roktManager.kit = null;

                    roktManager.selectPlacements({ attributes: passed });
                    await Promise.resolve();

                    expect(setUserAttributesSpy).not.toHaveBeenCalled();
                    expect(kit.selectPlacements).not.toHaveBeenCalled();
                });

                it('saves only the cart attribute when an earlier kit attaches after the call', async () => {
                    useEarlierKit(cartSetting([cartEntry]));
                    roktManager.kit = null;

                    const selection = roktManager.selectPlacements({ attributes: passed });
                    roktManager.attachKit(kit as IRoktKit);
                    await selection;

                    expect(setUserAttributesSpy).toHaveBeenCalledTimes(1);
                    expect(setUserAttributesSpy).toHaveBeenCalledWith(emailAndCart);
                });

                it('takes the answer of a kit that names its keys when it attaches after the call', async () => {
                    usePreselectionConfig(cartSetting([cartEntry]));
                    (kit as Record<string, unknown>).isProfileKeptAttribute = (key: string) => key === 'orderid';
                    roktManager.kit = null;

                    const selection = roktManager.selectPlacements({ attributes: passed });
                    roktManager.attachKit(kit as IRoktKit);
                    await selection;

                    // The kit's own answer, not the setting core read for earlier kits.
                    expect(setUserAttributesSpy).toHaveBeenCalledTimes(1);
                    expect(setUserAttributesSpy).toHaveBeenCalledWith({
                        email: 'test@example.com',
                        orderid: 'O1',
                    });
                });

                it('saves no listed key, and still makes the call, when the kit throws instead of answering', async () => {
                    usePreselectionConfig(cartSetting([cartEntry]));
                    (kit as Record<string, unknown>).isProfileKeptAttribute = () => {
                        throw new Error('no answer');
                    };

                    await expect(roktManager.selectPlacements({ attributes: passed })).resolves.toEqual({});

                    expect(setUserAttributesSpy).toHaveBeenCalledWith(emailOnly);
                    expect(kit.selectPlacements).toHaveBeenCalledTimes(1);
                    expect(mockMPInstance.Logger.warning).toHaveBeenCalledWith(
                        'RoktManager: isProfileKeptAttribute failed: no answer'
                    );
                });

                it.each([
                    ['undefined', undefined],
                    ['null', null],
                    ['a string', 'cartitems'],
                    ['a number', 1],
                    ['an object', {}],
                ])('saves no listed key when the kit answers %s, not true or false', async (_name, answer) => {
                    usePreselectionConfig(cartSetting([cartEntry]));
                    (kit as Record<string, unknown>).isProfileKeptAttribute = () => answer;

                    await roktManager.selectPlacements({ attributes: passed });

                    expect(setUserAttributesSpy).toHaveBeenCalledWith(emailOnly);
                });
            });

            it('still saves keys that only look like listed ones', async () => {
                await roktManager.selectPlacements({
                    attributes: {
                        email: 'test@example.com',
                        total: 10,
                        price: 5,
                        taxid: 'T',
                        currencycode: 'USD',
                        paymenttypes_seen: 2,
                    },
                });

                expect(setUserAttributesSpy).toHaveBeenCalledWith({
                    email: 'test@example.com',
                    total: 10,
                    price: 5,
                    taxid: 'T',
                    currencycode: 'USD',
                    paymenttypes_seen: 2,
                });
            });
        });

        it('should stringify array attributes and preserve primitives when setting on current user', async () => {
            const setUserAttributesSpy = jest.fn();
            mockMPInstance.Identity.getCurrentUser = jest.fn().mockReturnValue({
                getMPID: () => testMPID,
                getUserIdentities: () => ({
                    userIdentities: {
                        email: 'test@example.com'
                    }
                }),
                setUserAttributes: setUserAttributesSpy,
            });
            mockMPInstance.Identity.identify = jest.fn().mockImplementation((data, callback) => {
                callback();
            });

            const kit: Partial<IRoktKit> = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                selectPlacements: jest.fn().mockResolvedValue({}),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
                use: jest.fn(),
                onShoppableAdsReady: jest.fn(),
            };

            roktManager.kit = kit as IRoktKit;

            const options: IRoktSelectPlacementsOptions = {
                attributes: {
                    'favorite_colors': ['blue', 'green'],
                    'wishlist': ['item 1', 'item 2', 'item 3'],
                    'email': 'test@example.com',
                    'age': 29,
                    'active': true,
                    'nullValue': null
                }
            };

            await roktManager.selectPlacements(options);
            expect(setUserAttributesSpy).toHaveBeenCalledWith({
                favorite_colors: JSON.stringify(['blue', 'green']),
                wishlist: JSON.stringify(['item 1', 'item 2', 'item 3']),
                email: 'test@example.com',
                age: 29,
                active: true,
                nullValue: null
            });
        });

        it('should not stringify reserved attributes and should filter them out', async () => {
            const setUserAttributesSpy = jest.fn();
            // Configure current user with matching email to bypass identify flow so
            // we can focus on the interaction between setting user attributes when making
            // a selectPlacements call.
            mockMPInstance.Identity.getCurrentUser = jest.fn().mockReturnValue({
                getMPID: () => testMPID,
                getUserIdentities: () => ({
                    userIdentities: {
                        email: 'test@example.com'
                    }
                }),
                setUserAttributes: setUserAttributesSpy,
            });

            const kit: Partial<IRoktKit> = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                selectPlacements: jest.fn().mockResolvedValue({}),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
                use: jest.fn(),
                onShoppableAdsReady: jest.fn(),
            };

            roktManager.kit = kit as IRoktKit;

            const options: IRoktSelectPlacementsOptions = {
                attributes: {
                    'sandbox': ['test', 'array'],
                    'email': 'test@example.com',
                    'favorite_colors': ['blue', 'green']
                }
            };

            await roktManager.selectPlacements(options);
            expect(setUserAttributesSpy).toHaveBeenCalledWith({
                email: 'test@example.com',
                favorite_colors: JSON.stringify(['blue', 'green'])
            });
            expect(setUserAttributesSpy).not.toHaveBeenCalledWith(
                expect.objectContaining({
                    sandbox: expect.anything()
                })
            );
        });

        it('should call identify with new email when it differs from current user email', async () => {
            const kit: Partial<IRoktKit> = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                selectPlacements: jest.fn().mockResolvedValue({}),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
                use: jest.fn(),
                onShoppableAdsReady: jest.fn(),
            };

            roktManager.kit = kit as IRoktKit;

            // Set up fresh mocks for this test
            const mockIdentity = {
                getCurrentUser: jest.fn().mockReturnValue({
                    getUserIdentities: () => ({
                        userIdentities: {
                            email: 'old@example.com'
                        }
                    }),
                    setUserAttributes: jest.fn()
                }),
                identify: jest.fn().mockImplementation((data, callback) => {
                    // Call callback with no error to simulate success
                    callback();
                })
            } as unknown as SDKIdentityApi;

            roktManager['identityService'] = mockIdentity;

            const options: IRoktSelectPlacementsOptions = {
                attributes: {
                    email: 'new@example.com'
                }
            };

            await roktManager.selectPlacements(options);

            expect(mockIdentity.identify).toHaveBeenCalledWith({
                userIdentities: {
                    email: 'new@example.com'
                }
            }, expect.any(Function));
            expect(mockMPInstance.Logger.warning).toHaveBeenCalledWith(
                'Email mismatch detected. Current email differs from email passed to selectPlacements call. Proceeding to call identify with email from selectPlacements call. Please verify your implementation.'
            );
        });

        it('should not call identify when email matches current user email', () => {
            // Reset mocks
            jest.clearAllMocks();
            
            const kit: Partial<IRoktKit> = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                selectPlacements: jest.fn(),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
                use: jest.fn(),
                onShoppableAdsReady: jest.fn(),
            };

            roktManager.kit = kit as IRoktKit;

            // Set up fresh mocks for this test
            const mockIdentity = {
                getCurrentUser: jest.fn().mockReturnValue({
                    getUserIdentities: () => ({
                        userIdentities: {
                            email: 'same@example.com'
                        }
                    }),
                    setUserAttributes: jest.fn()
                }),
                identify: jest.fn()
            };

            roktManager['identityService'] = mockIdentity as unknown as SDKIdentityApi;

            const options: IRoktSelectPlacementsOptions = {
                attributes: {
                    email: 'same@example.com'
                }
            };

            roktManager.selectPlacements(options);

            expect(mockIdentity.identify).not.toHaveBeenCalled();
            expect(mockMPInstance.Logger.warning).not.toHaveBeenCalled();
        });

        it('should call identify with new email when current user has no email', async () => {
            const kit: Partial<IRoktKit> = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                selectPlacements: jest.fn(),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
                use: jest.fn(),
                onShoppableAdsReady: jest.fn(),
            };

            roktManager.kit = kit as IRoktKit;

            const mockIdentity = {
                getCurrentUser: jest.fn().mockReturnValue({
                    getUserIdentities: () => ({
                        userIdentities: {}
                    }),
                    setUserAttributes: jest.fn()
                }),
                identify: jest.fn().mockImplementation((data, callback) => {
                    // Call callback with no error to simulate success
                    callback();
                })
            } as unknown as SDKIdentityApi;

            roktManager['identityService'] = mockIdentity;

            const options: IRoktSelectPlacementsOptions = {
                attributes: {
                    email: 'new@example.com'
                }
            };

            await roktManager.selectPlacements(options);

            expect(mockIdentity.identify).toHaveBeenCalledWith({
                userIdentities: {
                    email: 'new@example.com'
                }
            }, expect.any(Function));
            expect(mockMPInstance.Logger.warning).toHaveBeenCalled();
        });

        it('should not call identify when user has current email but no email is passed to selectPlacements', async () => {
            const kit: Partial<IRoktKit> = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                selectPlacements: jest.fn(),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
            };
            
            roktManager['placementAttributesMapping'] = [];
            roktManager.kit = kit as IRoktKit;

            const mockIdentity = {
                getCurrentUser: jest.fn().mockReturnValue({
                    getUserIdentities: () => ({
                        userIdentities: {
                            email: 'existing@example.com'
                        }
                    }),
                    setUserAttributes: jest.fn()
                }),
                identify: jest.fn().mockImplementation((data, callback) => {
                    // Call callback with no error to simulate success
                    callback();
                })
            } as unknown as SDKIdentityApi;

            roktManager['identityService'] = mockIdentity;

            const options: IRoktSelectPlacementsOptions = {
                attributes: {
                    // No email attribute passed
                    // customAttribute: 'some-value'
                }
            };

            await roktManager.selectPlacements(options);

            expect(mockIdentity.identify).not.toHaveBeenCalled();
            expect(mockMPInstance.Logger.warning).not.toHaveBeenCalled();
        });

        it('should call identify with emailsha256 mapped to other5 when it differs from current user other5 identity', async () => {
            const kit: Partial<IRoktKit> = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                selectPlacements: jest.fn().mockResolvedValue({}),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
            };

            roktManager.kit = kit as IRoktKit;
            roktManager['mappedEmailShaIdentityType'] ='other5';

            // Set up fresh mocks for this test
            const mockIdentity = {
                getCurrentUser: jest.fn().mockReturnValue({
                    getUserIdentities: () => ({
                        userIdentities: {
                            other5: 'old-other-value'
                        }
                    }),
                    setUserAttributes: jest.fn()
                }),
                identify: jest.fn().mockImplementation((data, callback) => {
                    // Call callback with no error to simulate success
                    callback();
                })
            } as unknown as SDKIdentityApi;

            roktManager['identityService'] = mockIdentity;

            const options: IRoktSelectPlacementsOptions = {
                attributes: {
                    emailsha256: 'new-emailsha256-value'
                }
            };

            await roktManager.selectPlacements(options);

            expect(mockIdentity.identify).toHaveBeenCalledWith({
                userIdentities: {
                    other5: 'new-emailsha256-value'
                }
            }, expect.any(Function));
            expect(mockMPInstance.Logger.warning).toHaveBeenCalledWith(
                "emailsha256 mismatch detected. Current mParticle hashedEmail differs from hashedEmail passed to selectPlacements call. Proceeding to call identify with hashedEmail from selectPlacements call. Please verify your implementation."
            );
        });

        it('should not call identify when emailsha256 matches current user other5 identity', () => {
            const kit: Partial<IRoktKit> = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                selectPlacements: jest.fn(),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
            };

            roktManager.kit = kit as IRoktKit;
            roktManager['mappedEmailShaIdentityType'] = 'other5';

            // Set up fresh mocks for this test
            const mockIdentity = {
                getCurrentUser: jest.fn().mockReturnValue({
                    getUserIdentities: () => ({
                        userIdentities: {
                            other5: 'same-emailsha256-value'
                        }
                    }),
                    setUserAttributes: jest.fn()
                }),
                identify: jest.fn()
            };

            roktManager['identityService'] = mockIdentity as unknown as SDKIdentityApi;

            const options: IRoktSelectPlacementsOptions = {
                attributes: {
                    emailsha256: 'same-emailsha256-value'
                }
            };

            roktManager.selectPlacements(options);

            expect(mockIdentity.identify).not.toHaveBeenCalled();
            expect(mockMPInstance.Logger.warning).not.toHaveBeenCalled();
        });

        it('should call identify with emailsha256 mapped to other when current user has no other identity', async () => {
            const kit: Partial<IRoktKit> = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                selectPlacements: jest.fn(),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
            };

            roktManager.kit = kit as IRoktKit;
            roktManager['mappedEmailShaIdentityType'] = 'other';

            const mockIdentity = {
                getCurrentUser: jest.fn().mockReturnValue({
                    getUserIdentities: () => ({
                        userIdentities: {}
                    }),
                    setUserAttributes: jest.fn()
                }),
                identify: jest.fn().mockImplementation((data, callback) => {
                    // Call callback with no error to simulate success
                    callback();
                })
            } as unknown as SDKIdentityApi;

            roktManager['identityService'] = mockIdentity;

            const options: IRoktSelectPlacementsOptions = {
                attributes: {
                    emailsha256: 'new-emailsha256-value'
                }
            };

            await roktManager.selectPlacements(options);

            expect(mockIdentity.identify).toHaveBeenCalledWith({
                userIdentities: {
                    other: 'new-emailsha256-value'
                }
            }, expect.any(Function));
            expect(mockMPInstance.Logger.warning).toHaveBeenCalledWith(
                "emailsha256 mismatch detected. Current mParticle hashedEmail differs from hashedEmail passed to selectPlacements call. Proceeding to call identify with hashedEmail from selectPlacements call. Please verify your implementation."
            );
        });

        it('should not call identify when current user has other identity but emailsha256 is null', () => {
            const kit: Partial<IRoktKit> = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                selectPlacements: jest.fn(),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
            };

            roktManager.kit = kit as IRoktKit;
            roktManager['hashedEmailUserIdentityType'] = 'Other';

            // Set up fresh mocks for this test
            const mockIdentity = {
                getCurrentUser: jest.fn().mockReturnValue({
                    getUserIdentities: () => ({
                        userIdentities: {
                            other: 'existing-other-value'
                        }
                    }),
                    setUserAttributes: jest.fn()
                }),
                identify: jest.fn()
            };

            roktManager['identityService'] = mockIdentity as unknown as SDKIdentityApi;

            const options: IRoktSelectPlacementsOptions = {
                attributes: {
                    // emailsha256 is not provided (null/undefined)
                }
            };

            roktManager.selectPlacements(options);

            expect(mockIdentity.identify).not.toHaveBeenCalled();
            expect(mockMPInstance.Logger.warning).not.toHaveBeenCalled();
        });

        it('should propagate email from current user identities to kit.selectPlacements when not in attributes', async () => {
            const kit: Partial<IRoktKit> = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                selectPlacements: jest.fn().mockResolvedValue({}),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
            };
            
            roktManager['placementAttributesMapping'] = [];
            roktManager.kit = kit as IRoktKit;

            const mockIdentity = {
                getCurrentUser: jest.fn().mockReturnValue({
                    getMPID: () => testMPID,
                    getUserIdentities: () => ({
                        userIdentities: {
                            email: 'user@example.com'
                        }
                    }),
                    setUserAttributes: jest.fn()
                }),
                identify: jest.fn()
            } as unknown as SDKIdentityApi;

            roktManager['identityService'] = mockIdentity;
            allowEveryIdentity(roktManager);

            const options: IRoktSelectPlacementsOptions = {
                attributes: {
                    firstname: 'John',
                    lastname: 'Doe'
                }
            };

            await roktManager.selectPlacements(options);

            expect(mockIdentity.identify).not.toHaveBeenCalled();
            expect(kit.selectPlacements).toHaveBeenCalledWith(
                expect.objectContaining({
                    attributes: expect.objectContaining({
                        email: 'user@example.com',
                        firstname: 'John',
                        lastname: 'Doe'
                    })
                })
            );
        });

        it('should propagate emailsha256 from current user identities to kit.selectPlacements when not in attributes', async () => {
            const testRoktManager = new RoktManager();
            const kit: Partial<IRoktKit> = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                selectPlacements: jest.fn().mockResolvedValue({}),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
            };
            
            testRoktManager.init(
                {
                    settings: {
                        hashedEmailUserIdentityType: 'other5'
                    }
                } as unknown as IKitConfigs,
                {} as IMParticleUser,
                mockMPInstance.Identity,
                mockMPInstance._Store,
                mockMPInstance.Logger,
            );
            testRoktManager['placementAttributesMapping'] = [];
            testRoktManager.kit = kit as IRoktKit;

            const mockIdentity = {
                getCurrentUser: jest.fn().mockReturnValue({
                    getMPID: () => testMPID,
                    getUserIdentities: () => ({
                        userIdentities: {
                            email: 'user@example.com',
                            other5: 'hashed-email-value-12345'
                        }
                    }),
                    setUserAttributes: jest.fn()
                }),
                identify: jest.fn()
            } as unknown as SDKIdentityApi;

            testRoktManager['identityService'] = mockIdentity;
            allowEveryIdentity(testRoktManager);

            const options: IRoktSelectPlacementsOptions = {
                attributes: {
                    firstname: 'John'
                }
            };

            await testRoktManager.selectPlacements(options);

            expect(mockIdentity.identify).not.toHaveBeenCalled();
            expect(kit.selectPlacements).toHaveBeenCalledWith(
                expect.objectContaining({
                    attributes: expect.objectContaining({
                        email: 'user@example.com',
                        emailsha256: 'hashed-email-value-12345',
                        firstname: 'John'
                    })
                })
            );
        });

        it('should not override email in attributes with current user email', async () => {
            const kit: Partial<IRoktKit> = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                selectPlacements: jest.fn().mockResolvedValue({}),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
            };
            
            roktManager['placementAttributesMapping'] = [];
            roktManager.kit = kit as IRoktKit;

            const mockIdentity = {
                getCurrentUser: jest.fn().mockReturnValue({
                    getUserIdentities: () => ({
                        userIdentities: {
                            email: 'current@example.com'
                        }
                    }),
                    setUserAttributes: jest.fn()
                }),
                identify: jest.fn().mockImplementation((data, callback) => {
                    // Call the callback immediately to resolve the Promise
                    if (callback) {
                        callback();
                    }
                })
            } as unknown as SDKIdentityApi;

            roktManager['identityService'] = mockIdentity;

            const options: IRoktSelectPlacementsOptions = {
                attributes: {
                    email: 'explicit@example.com',
                    firstname: 'John'
                }
            };

            await roktManager.selectPlacements(options);

            expect(kit.selectPlacements).toHaveBeenCalledWith(
                expect.objectContaining({
                    attributes: expect.objectContaining({
                        email: 'explicit@example.com',
                        firstname: 'John'
                    })
                })
            );
            expect(kit.selectPlacements).not.toHaveBeenCalledWith(
                expect.objectContaining({
                    attributes: expect.objectContaining({
                        email: 'current@example.com'
                    })
                })
            );
        });

        it('should log error when identify callback reports an error but continue execution', async () => {
            const kit: Partial<IRoktKit> = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                selectPlacements: jest.fn().mockResolvedValue({}),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
                use: jest.fn(),
                onShoppableAdsReady: jest.fn(),
            };

            roktManager.kit = kit as IRoktKit;

            const mockIdentity = {
                getCurrentUser: jest.fn().mockReturnValue({
                    getUserIdentities: () => ({
                        userIdentities: {
                            email: 'old@example.com'
                        }
                    }),
                    setUserAttributes: jest.fn()
                }),
                identify: jest.fn().mockImplementation((data, callback) => {
                    // Simulate identify completing with an HTTP 500 error via the callback
                    callback({ httpCode: 500 });
                })
            } as unknown as SDKIdentityApi;

            roktManager['identityService'] = mockIdentity;

            const options: IRoktSelectPlacementsOptions = {
                attributes: {
                    email: 'new@example.com'
                }
            };

            // Should not reject since identify is fire-and-forget
            await expect(roktManager.selectPlacements(options)).resolves.toBeDefined();
            
            // Verify error was logged from the background callback
            expect(mockMPInstance.Logger.error).toHaveBeenCalledWith(
                'Background identify failed with HTTP 500'
            );

            // Verify selectPlacements was still called
            expect(kit.selectPlacements).toHaveBeenCalled();
        });

        it('should log error and continue when identify throws synchronously', async () => {
            const kit: Partial<IRoktKit> = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                selectPlacements: jest.fn().mockResolvedValue({}),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
                use: jest.fn(),
                onShoppableAdsReady: jest.fn(),
            };

            roktManager.kit = kit as IRoktKit;

            const mockError = new Error('Identity service unavailable');
            const mockIdentity = {
                getCurrentUser: jest.fn().mockReturnValue({
                    getUserIdentities: () => ({
                        userIdentities: {
                            email: 'old@example.com'
                        }
                    }),
                    setUserAttributes: jest.fn()
                }),
                identify: jest.fn().mockImplementation(() => {
                    throw mockError;
                })
            } as unknown as SDKIdentityApi;

            roktManager['identityService'] = mockIdentity;

            const options: IRoktSelectPlacementsOptions = {
                attributes: {
                    email: 'new@example.com'
                }
            };

            // Should not reject — the try/catch absorbs the synchronous throw
            await expect(roktManager.selectPlacements(options)).resolves.toBeDefined();

            // Verify the synchronous throw was logged
            expect(mockMPInstance.Logger.error).toHaveBeenCalledWith(
                'Background identify threw an error: ' + mockError.message
            );

            // Verify selectPlacements was still called
            expect(kit.selectPlacements).toHaveBeenCalled();
        });

        it('should update filters.filteredUser with current user before calling kit.selectPlacements', async () => {
            const mockUser = {
                getMPID: () => testMPID,
                getUserIdentities: () => ({
                    userIdentities: {
                        email: 'test@example.com'
                    }
                }),
                setUserAttributes: jest.fn()
            } as unknown as IMParticleUser;

            const kit: Partial<IRoktKit> = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                selectPlacements: jest.fn().mockResolvedValue({}),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
            };

            roktManager.kit = kit as IRoktKit;
            roktManager['placementAttributesMapping'] = [];

            const mockIdentity = {
                getCurrentUser: jest.fn().mockReturnValue(mockUser),
                identify: jest.fn()
            } as unknown as SDKIdentityApi;

            roktManager['identityService'] = mockIdentity;
            allowEveryIdentity(roktManager);

            const options: IRoktSelectPlacementsOptions = {
                attributes: {}
            };

            await roktManager.selectPlacements(options);

            // Verify filters.filteredUser was updated with current user
            expect(roktManager.filters.filteredUser).toBe(mockUser);
            expect(kit.selectPlacements).toHaveBeenCalled();
        });

        it('should update filters.filteredUser when getCurrentUser returns a different user', async () => {
            const initialUser = {
                getMPID: () => 'initial-mpid',
                getUserIdentities: () => ({ userIdentities: {} }),
                setUserAttributes: jest.fn()
            } as unknown as IMParticleUser;

            const updatedUser = {
                getMPID: () => testMPID,
                getUserIdentities: () => ({
                    userIdentities: {
                        email: 'updated@example.com'
                    }
                }),
                setUserAttributes: jest.fn()
            } as unknown as IMParticleUser;

            const kit: Partial<IRoktKit> = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                selectPlacements: jest.fn().mockResolvedValue({}),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
            };

            roktManager.kit = kit as IRoktKit;
            roktManager['placementAttributesMapping'] = [];
            roktManager.filters.filteredUser = initialUser;

            const mockIdentity = {
                getCurrentUser: jest.fn().mockReturnValue(updatedUser),
                identify: jest.fn()
            } as unknown as SDKIdentityApi;

            roktManager['identityService'] = mockIdentity;
            allowEveryIdentity(roktManager);

            const options: IRoktSelectPlacementsOptions = {
                attributes: {}
            };

            await roktManager.selectPlacements(options);

            // Verify filters.filteredUser was updated to the new user
            expect(roktManager.filters.filteredUser).toBe(updatedUser);
            expect(roktManager.filters.filteredUser).not.toBe(initialUser);
        });

        it('should run selectPlacements at once, and log it, for a user with an MPID while an identity request is in flight', async () => {
            const kit: Partial<IRoktKit> = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                selectPlacements: jest.fn().mockResolvedValue({}),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
            };

            roktManager.kit = kit as IRoktKit;
            roktManager['placementAttributesMapping'] = [];

            const mockIdentity = {
                getCurrentUser: jest.fn().mockReturnValue({
                    getMPID: () => testMPID,
                    getUserIdentities: () => ({ userIdentities: {} }),
                    setUserAttributes: jest.fn()
                }),
                identify: jest.fn()
            } as unknown as SDKIdentityApi;

            roktManager['identityService'] = mockIdentity;
            const log = jest.fn();
            roktManager['loggingService'] = { log };
            roktManager['store'].identityCallInFlight = true;

            await roktManager.selectPlacements({ attributes: {} });

            expect(roktManager['messageQueue'].size).toBe(0);
            expect(kit.selectPlacements).toHaveBeenCalledTimes(1);
            expect(kit.selectPlacements).toHaveBeenCalledWith(
                expect.objectContaining({ attributes: {} })
            );
            expect(log).toHaveBeenCalledTimes(1);
            expect(log).toHaveBeenCalledWith({
                message: 'RoktManager: selectPlacements ran while an identity request was in flight',
                code: 'SELECT_PLACEMENTS_IDENTITY_IN_FLIGHT',
            });
        });

        describe('for a user with an MPID while an identity request is in flight', () => {
            let kit: Partial<IRoktKit>;
            let hadIsEnabled: boolean;
            let prevIsEnabled: boolean | undefined;

            beforeEach(() => {
                kit = {
                    launcher: {
                        selectPlacements: jest.fn(),
                        hashAttributes: jest.fn(),
                        use: jest.fn(),
                    },
                    selectPlacements: jest.fn().mockResolvedValue({}),
                    hashAttributes: jest.fn(),
                    setExtensionData: jest.fn(),
                };
                roktManager.kit = kit as IRoktKit;
                roktManager['placementAttributesMapping'] = [];
                roktManager['store'].identityCallInFlight = true;
                hadIsEnabled = Object.prototype.hasOwnProperty.call(
                    roktManager['store'],
                    'isEnabled'
                );
                prevIsEnabled = roktManager['store'].isEnabled;
            });

            afterEach(() => {
                if (roktManager._qt !== undefined) {
                    clearTimeout(roktManager._qt);
                    roktManager._qt = undefined;
                }
                roktManager._q = undefined;
                roktManager['store'].identityCallInFlight = false;
                if (hadIsEnabled) {
                    roktManager['store'].isEnabled = prevIsEnabled;
                } else {
                    delete (roktManager['store'] as { isEnabled?: boolean }).isEnabled;
                }
            });

            it('should defer identify and user attribute writes until onIdentityComplete and processMessageQueue when the user stays the same', async () => {
                const userAttrs: Record<string, unknown> = {
                    email: 'old@example.com',
                    tier: 'silver',
                };
                const setUserAttributes = jest.fn((attrs: Record<string, unknown>) => {
                    Object.assign(userAttrs, attrs);
                });
                const activeUser = {
                    getMPID: () => testMPID,
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({
                        userIdentities: { email: 'old@example.com' } as Record<string, string>,
                    }),
                    getAllUserAttributes: () => ({ ...userAttrs }),
                    setUserAttributes,
                };
                const identifiedUser = {
                    getMPID: () => testMPID,
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({
                        userIdentities: { email: 'new@example.com' } as Record<string, string>,
                    }),
                    getAllUserAttributes: () => ({ ...userAttrs }),
                    setUserAttributes,
                };
                const identify = jest.fn((_req, cb) => {
                    cb?.({ httpCode: 200, getUser: () => identifiedUser });
                });
                roktManager['identityService'] = {
                    getCurrentUser: jest.fn().mockReturnValue(activeUser),
                    identify,
                } as unknown as SDKIdentityApi;

                await roktManager.selectPlacements({
                    attributes: {
                        email: 'new@example.com',
                        tier: 'gold',
                        customAttr: 'val',
                    },
                });

                expect(kit.selectPlacements).toHaveBeenCalledTimes(1);
                expect(identify).not.toHaveBeenCalled();
                expect(setUserAttributes).not.toHaveBeenCalled();

                roktManager['store'].identityCallInFlight = false;
                roktManager._onIdentityComplete(true, false);
                expect(identify).not.toHaveBeenCalled();

                roktManager.processMessageQueue();
                expect(identify).not.toHaveBeenCalled();
                await resolvePromise();

                expect(identify).toHaveBeenCalledTimes(1);
                expect(identify).toHaveBeenCalledWith(
                    { userIdentities: { email: 'new@example.com' } },
                    expect.any(Function)
                );
                expect(setUserAttributes).toHaveBeenCalledTimes(1);
                expect(setUserAttributes).toHaveBeenCalledWith({
                    email: 'new@example.com',
                    tier: 'gold',
                    customAttr: 'val',
                });
                expect(userAttrs).toEqual({
                    email: 'new@example.com',
                    tier: 'gold',
                    customAttr: 'val',
                });
            });

            it('should discard deferred identify and attributes when the in-flight identity call changes the user MPID', async () => {
                const warnSpy = jest.spyOn(roktManager['logger'], 'warning');
                const oldSetUserAttributes = jest.fn();
                const newSetUserAttributes = jest.fn();
                let activeUser = {
                    getMPID: () => testMPID,
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({ userIdentities: {} as Record<string, string> }),
                    setUserAttributes: oldSetUserAttributes,
                };
                const identify = jest.fn();
                roktManager['identityService'] = {
                    getCurrentUser: jest.fn().mockImplementation(() => activeUser),
                    identify,
                } as unknown as SDKIdentityApi;

                await roktManager.selectPlacements({
                    attributes: { email: 'deferred@example.com', customAttr: 'old-user' },
                });

                activeUser = {
                    getMPID: () => 'different-mpid',
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({
                        userIdentities: { email: 'other@example.com' },
                    }),
                    setUserAttributes: newSetUserAttributes,
                };
                roktManager['store'].identityCallInFlight = false;
                roktManager._onIdentityComplete(true, false);
                roktManager.processMessageQueue();
                await resolvePromise();

                expect(identify).not.toHaveBeenCalled();
                expect(oldSetUserAttributes).not.toHaveBeenCalled();
                expect(newSetUserAttributes).not.toHaveBeenCalled();
                expect(warnSpy).toHaveBeenCalledWith(
                    expect.stringContaining('selectPlacements attributes were not set because the user changed.')
                );
                warnSpy.mockRestore();
            });

            it('should discard deferred identify and attributes when logout completes', async () => {
                const warnSpy = jest.spyOn(roktManager['logger'], 'warning');
                const setUserAttributes = jest.fn();
                const activeUser = {
                    getMPID: () => testMPID,
                    isLoggedIn: () => true,
                    getUserIdentities: () => ({ userIdentities: {} as Record<string, string> }),
                    setUserAttributes,
                };
                const identify = jest.fn();
                roktManager['identityService'] = {
                    getCurrentUser: jest.fn().mockReturnValue(activeUser),
                    identify,
                } as unknown as SDKIdentityApi;

                await roktManager.selectPlacements({
                    attributes: { email: 'deferred@example.com', customAttr: 'val' },
                });

                roktManager['store'].identityCallInFlight = false;
                roktManager._onIdentityComplete(true, true);
                roktManager.processMessageQueue();
                await resolvePromise();

                expect(identify).not.toHaveBeenCalled();
                expect(setUserAttributes).not.toHaveBeenCalled();
                expect(warnSpy).toHaveBeenCalledWith(
                    expect.stringContaining('selectPlacements attributes were not set because the user changed.')
                );
                warnSpy.mockRestore();
            });

            it('should discard deferred identify and attributes when the user opts out while identity is in flight', async () => {
                const setUserAttributes = jest.fn();
                const activeUser = {
                    getMPID: () => testMPID,
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({ userIdentities: {} as Record<string, string> }),
                    setUserAttributes,
                };
                const identify = jest.fn();
                roktManager['identityService'] = {
                    getCurrentUser: jest.fn().mockReturnValue(activeUser),
                    identify,
                } as unknown as SDKIdentityApi;

                await roktManager.selectPlacements({
                    attributes: { email: 'deferred@example.com', customAttr: 'val' },
                });

                roktManager['store'].isEnabled = false;
                roktManager['store'].identityCallInFlight = false;
                roktManager.onIdentityComplete();
                await resolvePromise();

                expect(identify).not.toHaveBeenCalled();
                expect(setUserAttributes).not.toHaveBeenCalled();
            });

            it('should replay multiple deferred selectPlacements calls on direct onIdentityComplete', async () => {
                const setUserAttributes = jest.fn();
                let activeUser = {
                    getMPID: () => testMPID,
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({ userIdentities: {} as Record<string, string> }),
                    setUserAttributes,
                };
                const identifiedUser = {
                    getMPID: () => testMPID,
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({
                        userIdentities: { email: 'same@example.com' } as Record<string, string>,
                    }),
                    setUserAttributes,
                };
                const identify = jest.fn((_req, cb) => {
                    activeUser = identifiedUser;
                    cb?.({ httpCode: 200, getUser: () => identifiedUser });
                });
                roktManager['identityService'] = {
                    getCurrentUser: jest.fn().mockImplementation(() => activeUser),
                    identify,
                } as unknown as SDKIdentityApi;

                await roktManager.selectPlacements({
                    attributes: { email: 'same@example.com', attr1: 'v1' },
                });
                await roktManager.selectPlacements({
                    attributes: { email: 'same@example.com', attr2: 'v2' },
                });

                expect(kit.selectPlacements).toHaveBeenCalledTimes(2);
                expect(identify).not.toHaveBeenCalled();

                roktManager['store'].identityCallInFlight = false;
                roktManager.onIdentityComplete();
                await resolvePromise();
                await resolvePromise();

                expect(identify).toHaveBeenCalledTimes(1);
                expect(identify).toHaveBeenCalledWith(
                    { userIdentities: { email: 'same@example.com' } },
                    expect.any(Function)
                );
                expect(setUserAttributes).toHaveBeenCalledWith({
                    email: 'same@example.com',
                    attr1: 'v1',
                });
                expect(setUserAttributes).toHaveBeenCalledWith({
                    email: 'same@example.com',
                    attr2: 'v2',
                });
            });

            it('should still write user attributes immediately when no new identity is passed while identity is in flight', async () => {
                const setUserAttributes = jest.fn();
                const activeUser = {
                    getMPID: () => testMPID,
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({
                        userIdentities: { email: 'cur@example.com' } as Record<string, string>,
                    }),
                    setUserAttributes,
                };
                const identify = jest.fn();
                roktManager['identityService'] = {
                    getCurrentUser: jest.fn().mockReturnValue(activeUser),
                    identify,
                } as unknown as SDKIdentityApi;

                await roktManager.selectPlacements({
                    attributes: { customAttr: 'immediate' },
                });

                expect(identify).not.toHaveBeenCalled();
                expect(setUserAttributes).toHaveBeenCalledTimes(1);
                expect(setUserAttributes).toHaveBeenCalledWith({ customAttr: 'immediate' });
            });

            it('should preserve a newer attribute-only write when an earlier email-bearing selection replays', async () => {
                const userAttrs: Record<string, unknown> = {
                    email: 'old@example.com',
                    tier: 'initial',
                };
                const setUserAttributes = jest.fn((attrs: Record<string, unknown>) => {
                    Object.assign(userAttrs, attrs);
                });
                const activeUser = {
                    getMPID: () => testMPID,
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({
                        userIdentities: { email: 'old@example.com' } as Record<string, string>,
                    }),
                    getAllUserAttributes: () => ({ ...userAttrs }),
                    setUserAttributes,
                };
                const identifiedUser = {
                    getMPID: () => testMPID,
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({
                        userIdentities: { email: 'new@example.com' } as Record<string, string>,
                    }),
                    getAllUserAttributes: () => ({ ...userAttrs }),
                    setUserAttributes,
                };
                const identify = jest.fn((_req, cb) => {
                    cb?.({ httpCode: 200, getUser: () => identifiedUser });
                });
                roktManager['identityService'] = {
                    getCurrentUser: jest.fn().mockReturnValue(activeUser),
                    identify,
                } as unknown as SDKIdentityApi;

                await roktManager.selectPlacements({
                    attributes: { email: 'new@example.com', tier: 'older', kept: 'from-email' },
                });
                await roktManager.selectPlacements({
                    attributes: { tier: 'newer' },
                });

                roktManager['store'].identityCallInFlight = false;
                roktManager._onIdentityComplete(true, false);
                roktManager.processMessageQueue();
                await resolvePromise();

                expect(identify).toHaveBeenCalledTimes(1);
                expect(userAttrs.tier).toBe('newer');
                expect(userAttrs.kept).toBe('from-email');
                expect(userAttrs.email).toBe('new@example.com');
            });

            it('should discard deferred email identify when a same-MPID in-flight modify already changed email', async () => {
                const warnSpy = jest.spyOn(roktManager['logger'], 'warning');
                const setUserAttributes = jest.fn();
                let currentEmail = 'initial@example.com';
                const activeUser = {
                    getMPID: () => testMPID,
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({
                        userIdentities: { email: currentEmail } as Record<string, string>,
                    }),
                    setUserAttributes,
                };
                const identify = jest.fn();
                roktManager['identityService'] = {
                    getCurrentUser: jest.fn().mockReturnValue(activeUser),
                    identify,
                } as unknown as SDKIdentityApi;

                await roktManager.selectPlacements({
                    attributes: { email: 'queued@example.com', customAttr: 'stale' },
                });

                currentEmail = 'modified@example.com';
                roktManager['store'].identityCallInFlight = false;
                roktManager._onIdentityComplete(true, false);
                roktManager.processMessageQueue();
                await resolvePromise();

                expect(identify).not.toHaveBeenCalled();
                expect(setUserAttributes).not.toHaveBeenCalled();
                expect(warnSpy).toHaveBeenCalledWith(
                    expect.stringContaining('selectPlacements attributes were not set because the user changed.')
                );
                warnSpy.mockRestore();
            });

            it('should drop a queued replacement email when a later selection explicitly reaffirms the current email', async () => {
                const userAttrs: Record<string, unknown> = {
                    email: 'current@example.com',
                    tier: 'initial',
                };
                const setUserAttributes = jest.fn((attrs: Record<string, unknown>) => {
                    Object.assign(userAttrs, attrs);
                });
                const activeUser = {
                    getMPID: () => testMPID,
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({
                        userIdentities: { email: 'current@example.com' } as Record<string, string>,
                    }),
                    getAllUserAttributes: () => ({ ...userAttrs }),
                    setUserAttributes,
                };
                const identify = jest.fn();
                roktManager['identityService'] = {
                    getCurrentUser: jest.fn().mockReturnValue(activeUser),
                    identify,
                } as unknown as SDKIdentityApi;

                await roktManager.selectPlacements({
                    attributes: { email: 'replacement@example.com', tier: 'older' },
                });
                await roktManager.selectPlacements({
                    attributes: { email: 'current@example.com', tier: 'newer' },
                });

                roktManager['store'].identityCallInFlight = false;
                roktManager._onIdentityComplete(true, false);
                roktManager.processMessageQueue();
                await resolvePromise();

                expect(identify).not.toHaveBeenCalled();
                expect(userAttrs.email).toBe('current@example.com');
                expect(userAttrs.tier).toBe('newer');
            });

            it('should replay unrelated deferred selections separately without merging their identities', async () => {
                let currentIds: Record<string, string> = {};
                const setUserAttributes = jest.fn();
                const activeUser = {
                    getMPID: () => testMPID,
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({
                        userIdentities: { ...currentIds },
                    }),
                    setUserAttributes,
                };
                const identify = jest.fn((req, cb) => {
                    currentIds = { ...req.userIdentities };
                    cb?.({ httpCode: 200, getUser: () => activeUser });
                });
                roktManager['identityService'] = {
                    getCurrentUser: jest.fn().mockReturnValue(activeUser),
                    identify,
                } as unknown as SDKIdentityApi;

                await roktManager.selectPlacements({
                    attributes: { email: 'first@example.com', attr1: 'v1' },
                });
                await roktManager.selectPlacements({
                    attributes: { email: 'second@example.com', attr2: 'v2' },
                });

                roktManager['store'].identityCallInFlight = false;
                roktManager._onIdentityComplete(true, false);
                roktManager.processMessageQueue();
                await resolvePromise();
                await resolvePromise();

                expect(identify).toHaveBeenCalledTimes(2);
                expect(identify).toHaveBeenNthCalledWith(
                    1,
                    { userIdentities: { email: 'first@example.com' } },
                    expect.any(Function)
                );
                expect(identify).toHaveBeenNthCalledWith(
                    2,
                    { userIdentities: { email: 'second@example.com' } },
                    expect.any(Function)
                );
                expect(currentIds.email).toBe('second@example.com');
            });

            it('should defer replay past synchronous readyQueue callbacks so partner identity calls keep the in-flight slot', async () => {
                const userAttrs: Record<string, unknown> = { email: 'old@example.com' };
                const setUserAttributes = jest.fn((attrs: Record<string, unknown>) => {
                    Object.assign(userAttrs, attrs);
                });
                const activeUser = {
                    getMPID: () => testMPID,
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({
                        userIdentities: { email: 'old@example.com' } as Record<string, string>,
                    }),
                    getAllUserAttributes: () => ({ ...userAttrs }),
                    setUserAttributes,
                };
                const identify = jest.fn((_req, cb) => {
                    roktManager['store'].identityCallInFlight = true;
                    cb?.({ httpCode: 200, getUser: () => activeUser });
                    roktManager['store'].identityCallInFlight = false;
                });
                roktManager['identityService'] = {
                    getCurrentUser: jest.fn().mockReturnValue(activeUser),
                    identify,
                } as unknown as SDKIdentityApi;

                await roktManager.selectPlacements({
                    attributes: { email: 'queued@example.com', tier: 'gold' },
                });

                roktManager['store'].identityCallInFlight = false;
                roktManager._onIdentityComplete(true, false);
                roktManager.processMessageQueue();

                // Synchronously after processMessageQueue (where processReadyQueue runs),
                // the identity slot must still be free for a partner's ready-queue login/identify.
                expect(roktManager['store'].identityCallInFlight).toBe(false);
                expect(identify).not.toHaveBeenCalled();

                // Partner's ready-queue callback claims the identity slot synchronously.
                roktManager['store'].identityCallInFlight = true;
                await resolvePromise();
                expect(identify).not.toHaveBeenCalled();

                // Once the partner's identity call finishes on the same user, replay proceeds.
                roktManager['store'].identityCallInFlight = false;
                roktManager._onIdentityComplete(true, false);
                roktManager.processMessageQueue();
                await resolvePromise();

                expect(identify).toHaveBeenCalledTimes(1);
                expect(identify).toHaveBeenCalledWith(
                    { userIdentities: { email: 'queued@example.com' } },
                    expect.any(Function)
                );
            });

            it('should advance attribute baselines across queued replays so a later queued value overwrites an earlier queued value', async () => {
                let currentIds: Record<string, string> = { email: 'a@example.com' };
                const userAttrs: Record<string, unknown> = {
                    email: 'a@example.com',
                    tier: 'blue',
                };
                const setUserAttributes = jest.fn((attrs: Record<string, unknown>) => {
                    Object.assign(userAttrs, attrs);
                });
                const activeUser = {
                    getMPID: () => testMPID,
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({ userIdentities: { ...currentIds } }),
                    getAllUserAttributes: () => ({ ...userAttrs }),
                    setUserAttributes,
                };
                const identify = jest.fn((req, cb) => {
                    currentIds = { ...req.userIdentities };
                    cb?.({ httpCode: 200, getUser: () => activeUser });
                });
                roktManager['identityService'] = {
                    getCurrentUser: jest.fn().mockReturnValue(activeUser),
                    identify,
                } as unknown as SDKIdentityApi;

                await roktManager.selectPlacements({
                    attributes: { email: 'b@example.com', tier: 'red' },
                });
                await roktManager.selectPlacements({
                    attributes: { email: 'b@example.com', tier: 'green' },
                });
                await roktManager.selectPlacements({
                    attributes: { email: 'c@example.com', tier: 'yellow' },
                });

                roktManager['store'].identityCallInFlight = false;
                roktManager._onIdentityComplete(true, false);
                roktManager.processMessageQueue();
                await resolvePromise();
                await resolvePromise();
                await resolvePromise();

                expect(setUserAttributes).toHaveBeenNthCalledWith(1, {
                    email: 'b@example.com',
                    tier: 'red',
                });
                expect(setUserAttributes).toHaveBeenNthCalledWith(2, {
                    email: 'b@example.com',
                    tier: 'green',
                });
                expect(setUserAttributes).toHaveBeenNthCalledWith(3, {
                    email: 'c@example.com',
                    tier: 'yellow',
                });
                expect(currentIds.email).toBe('c@example.com');
                expect(userAttrs.tier).toBe('yellow');
            });

            it('should overwrite an unchanged list attribute on replay and skip it if modified externally', async () => {
                let currentIds: Record<string, string> = { email: 'a@example.com' };
                const userAttrs: Record<string, unknown> = {
                    email: 'a@example.com',
                    tags: ['a', 'b'],
                    otherList: ['x', 'y'],
                };
                const setUserAttributes = jest.fn((attrs: Record<string, unknown>) => {
                    Object.assign(userAttrs, attrs);
                });
                const activeUser = {
                    getMPID: () => testMPID,
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({ userIdentities: { ...currentIds } }),
                    getAllUserAttributes: () => ({
                        ...userAttrs,
                        tags: Array.isArray(userAttrs.tags) ? userAttrs.tags.slice() : userAttrs.tags,
                        otherList: Array.isArray(userAttrs.otherList)
                            ? userAttrs.otherList.slice()
                            : userAttrs.otherList,
                    }),
                    setUserAttributes,
                };
                const identify = jest.fn((req, cb) => {
                    currentIds = { ...req.userIdentities };
                    cb?.({ httpCode: 200, getUser: () => activeUser });
                });
                roktManager['identityService'] = {
                    getCurrentUser: jest.fn().mockReturnValue(activeUser),
                    identify,
                } as unknown as SDKIdentityApi;

                await roktManager.selectPlacements({
                    attributes: { email: 'b@example.com', tags: 'c', otherList: 'z' },
                });

                // External caller modifies otherList while identity is in flight, leaving tags untouched.
                userAttrs.otherList = ['x', 'changed'];

                roktManager['store'].identityCallInFlight = false;
                roktManager._onIdentityComplete(true, false);
                roktManager.processMessageQueue();
                await resolvePromise();

                expect(userAttrs.tags).toBe('c');
                expect(userAttrs.otherList).toEqual(['x', 'changed']);
            });

            it('should advance queued baselines when an immediate selectPlacements identify completes before a back-to-back queued selection replays', async () => {
                let currentIds: Record<string, string> = { email: 'a@example.com' };
                const userAttrs: Record<string, unknown> = {
                    email: 'a@example.com',
                    tier: 'blue',
                };
                const setUserAttributes = jest.fn((attrs: Record<string, unknown>) => {
                    Object.assign(userAttrs, attrs);
                });
                const activeUser = {
                    getMPID: () => testMPID,
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({ userIdentities: { ...currentIds } }),
                    getAllUserAttributes: () => ({ ...userAttrs }),
                    setUserAttributes,
                };
                let pendingCb: ((res: unknown) => void) | undefined;
                const identify = jest.fn((req, cb) => {
                    roktManager['store'].identityCallInFlight = true;
                    pendingCb = () => {
                        currentIds = { ...req.userIdentities };
                        roktManager['store'].identityCallInFlight = false;
                        cb?.({ httpCode: 200, getUser: () => activeUser });
                    };
                });
                roktManager['identityService'] = {
                    getCurrentUser: jest.fn().mockReturnValue(activeUser),
                    identify,
                } as unknown as SDKIdentityApi;

                roktManager['store'].identityCallInFlight = false;
                await roktManager.selectPlacements({
                    attributes: { email: 'b@example.com', tier: 'red' },
                });
                expect(identify).toHaveBeenCalledTimes(1);
                expect(roktManager['store'].identityCallInFlight).toBe(true);

                // Second call arrives while first immediate identify is in flight.
                await roktManager.selectPlacements({
                    attributes: { email: 'c@example.com', tier: 'green' },
                });
                expect(identify).toHaveBeenCalledTimes(1);

                // Complete first identify, then drain the queue.
                pendingCb?.(undefined);
                roktManager._onIdentityComplete(true, false);
                roktManager.processMessageQueue();
                await resolvePromise();

                expect(identify).toHaveBeenCalledTimes(2);
                expect(identify).toHaveBeenNthCalledWith(
                    2,
                    { userIdentities: { email: 'c@example.com' } },
                    expect.any(Function)
                );

                // Complete second identify.
                pendingCb?.(undefined);
                expect(currentIds.email).toBe('c@example.com');
                expect(userAttrs.tier).toBe('green');
            });

            it('should not rebase entries queued before a newer immediate selectPlacements identify started', async () => {
                let currentIds: Record<string, string> = { email: 'a@example.com' };
                const userAttrs: Record<string, unknown> = {
                    email: 'a@example.com',
                    tier: 'blue',
                };
                const setUserAttributes = jest.fn((attrs: Record<string, unknown>) => {
                    Object.assign(userAttrs, attrs);
                });
                const activeUser = {
                    getMPID: () => testMPID,
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({ userIdentities: { ...currentIds } }),
                    getAllUserAttributes: () => ({ ...userAttrs }),
                    setUserAttributes,
                };
                const identify = jest.fn((req, cb) => {
                    currentIds = { ...req.userIdentities };
                    cb?.({ httpCode: 200, getUser: () => activeUser });
                });
                roktManager['identityService'] = {
                    getCurrentUser: jest.fn().mockReturnValue(activeUser),
                    identify,
                } as unknown as SDKIdentityApi;

                // Older selection queues while an earlier identity call is in flight.
                await roktManager.selectPlacements({
                    attributes: { email: 'older@example.com', tier: 'old' },
                });

                // In-flight identity finishes and schedules drainQ on setTimeout(0).
                roktManager['store'].identityCallInFlight = false;
                roktManager._onIdentityComplete(true, false);
                roktManager.processMessageQueue();

                // Before the timer fires, a newer selection runs immediately on the same MPID.
                await roktManager.selectPlacements({
                    attributes: { email: 'newer@example.com', tier: 'new' },
                });
                expect(currentIds.email).toBe('newer@example.com');
                expect(userAttrs.tier).toBe('new');

                // When the scheduled drain runs, the older queued entry must be skipped as stale.
                await resolvePromise();
                expect(identify).toHaveBeenCalledTimes(1);
                expect(currentIds.email).toBe('newer@example.com');
                expect(userAttrs.tier).toBe('new');
            });

            it('should not let an older queued entry overwrite a stored attribute reaffirmed by a newer immediate identify', async () => {
                let currentIds: Record<string, string> = { email: 'initial@example.com' };
                const userAttrs: Record<string, unknown> = {
                    email: 'initial@example.com',
                    tier: 'initial',
                };
                const setUserAttributes = jest.fn((attrs: Record<string, unknown>) => {
                    Object.assign(userAttrs, attrs);
                });
                const activeUser = {
                    getMPID: () => testMPID,
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({ userIdentities: { ...currentIds } }),
                    getAllUserAttributes: () => ({ ...userAttrs }),
                    setUserAttributes,
                };
                const identify = jest.fn((req: any, cb?: (res: any) => void) => {
                    currentIds = { ...currentIds, ...req.userIdentities };
                    cb?.({ httpCode: 200, getUser: () => activeUser });
                });
                roktManager['store'] = {
                    identityCallInFlight: true,
                    isEnabled: true,
                } as unknown as IStore;
                roktManager['identityService'] = {
                    getCurrentUser: jest.fn().mockReturnValue(activeUser),
                    identify,
                } as unknown as SDKIdentityApi;

                await roktManager.selectPlacements({
                    attributes: { email: 'shared@example.com', tier: 'old' },
                });

                roktManager['store'].identityCallInFlight = false;
                roktManager._onIdentityComplete(true, false);
                roktManager.processMessageQueue();

                await roktManager.selectPlacements({
                    attributes: { email: 'shared@example.com', tier: 'initial' },
                });
                expect(currentIds.email).toBe('shared@example.com');
                expect(userAttrs.tier).toBe('initial');

                await resolvePromise();
                expect(identify).toHaveBeenCalledTimes(1);
                expect(userAttrs.tier).toBe('initial');
            });

            it('should drop a queued email when a later queued selection reaffirms the current email with a new hash', async () => {
                roktManager['mappedEmailShaIdentityType'] = 'other5';
                let currentIds: Record<string, string> = { email: 'a@example.com' };
                const userAttrs: Record<string, unknown> = {
                    email: 'a@example.com',
                    tier: 'initial',
                };
                const setUserAttributes = jest.fn((attrs: Record<string, unknown>) => {
                    Object.assign(userAttrs, attrs);
                });
                const activeUser = {
                    getMPID: () => testMPID,
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({ userIdentities: { ...currentIds } }),
                    getAllUserAttributes: () => ({ ...userAttrs }),
                    setUserAttributes,
                };
                const identify = jest.fn((req, cb) => {
                    currentIds = { ...req.userIdentities };
                    cb?.({ httpCode: 200, getUser: () => activeUser });
                });
                roktManager['identityService'] = {
                    getCurrentUser: jest.fn().mockReturnValue(activeUser),
                    identify,
                } as unknown as SDKIdentityApi;

                await roktManager.selectPlacements({
                    attributes: { email: 'b@example.com', tier: 'old' },
                });
                await roktManager.selectPlacements({
                    attributes: {
                        email: 'a@example.com',
                        emailsha256: 'hash-a',
                        tier: 'new',
                    },
                });

                roktManager['store'].identityCallInFlight = false;
                roktManager._onIdentityComplete(true, false);
                roktManager.processMessageQueue();
                await resolvePromise();
                await resolvePromise();

                expect(identify).toHaveBeenCalledTimes(1);
                expect(identify).toHaveBeenCalledWith(
                    { userIdentities: { email: 'a@example.com', other5: 'hash-a' } },
                    expect.any(Function)
                );
                expect(currentIds.email).toBe('a@example.com');
                expect(currentIds.other5).toBe('hash-a');
                expect(userAttrs.tier).toBe('new');
            });

            it('should drop a queued email when an immediate selection reaffirms the current email with a new hash', async () => {
                roktManager['mappedEmailShaIdentityType'] = 'other5';
                let currentIds: Record<string, string> = { email: 'a@example.com' };
                const userAttrs: Record<string, unknown> = {
                    email: 'a@example.com',
                    tier: 'initial',
                };
                const setUserAttributes = jest.fn((attrs: Record<string, unknown>) => {
                    Object.assign(userAttrs, attrs);
                });
                const activeUser = {
                    getMPID: () => testMPID,
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({ userIdentities: { ...currentIds } }),
                    getAllUserAttributes: () => ({ ...userAttrs }),
                    setUserAttributes,
                };
                const identify = jest.fn((req, cb) => {
                    currentIds = { ...req.userIdentities };
                    cb?.({ httpCode: 200, getUser: () => activeUser });
                });
                roktManager['identityService'] = {
                    getCurrentUser: jest.fn().mockReturnValue(activeUser),
                    identify,
                } as unknown as SDKIdentityApi;

                await roktManager.selectPlacements({
                    attributes: { email: 'b@example.com', tier: 'old' },
                });

                roktManager['store'].identityCallInFlight = false;
                roktManager._onIdentityComplete(true, false);
                roktManager.processMessageQueue();

                await roktManager.selectPlacements({
                    attributes: {
                        email: 'a@example.com',
                        emailsha256: 'hash-a',
                        tier: 'new',
                    },
                });
                await resolvePromise();

                expect(identify).toHaveBeenCalledTimes(1);
                expect(identify).toHaveBeenCalledWith(
                    { userIdentities: { email: 'a@example.com', other5: 'hash-a' } },
                    expect.any(Function)
                );
                expect(currentIds.email).toBe('a@example.com');
                expect(currentIds.other5).toBe('hash-a');
                expect(userAttrs.tier).toBe('new');
            });

            it('should skip replaying a new hash when an in-flight modify changed the reaffirmed email', async () => {
                roktManager['mappedEmailShaIdentityType'] = 'other5';
                const warnSpy = jest.spyOn(roktManager['logger'], 'warning');
                let currentIds: Record<string, string> = { email: 'a@example.com' };
                const setUserAttributes = jest.fn();
                const activeUser = {
                    getMPID: () => testMPID,
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({ userIdentities: { ...currentIds } }),
                    setUserAttributes,
                };
                const identify = jest.fn();
                roktManager['identityService'] = {
                    getCurrentUser: jest.fn().mockReturnValue(activeUser),
                    identify,
                } as unknown as SDKIdentityApi;

                await roktManager.selectPlacements({
                    attributes: {
                        email: 'a@example.com',
                        emailsha256: 'hash-a',
                        tier: 'new',
                    },
                });

                currentIds = { email: 'modified@example.com' };
                roktManager['store'].identityCallInFlight = false;
                roktManager._onIdentityComplete(true, false);
                roktManager.processMessageQueue();
                await resolvePromise();

                expect(identify).not.toHaveBeenCalled();
                expect(setUserAttributes).not.toHaveBeenCalled();
                expect(warnSpy).toHaveBeenCalledWith(
                    expect.stringContaining('selectPlacements attributes were not set because the user changed.')
                );
                warnSpy.mockRestore();
            });

            it('should queue and replay an attribute-only email reaffirmation that arrives while a queued replacement email is mid-replay', async () => {
                let currentIds: Record<string, string> = { email: 'a@example.com' };
                const userAttrs: Record<string, unknown> = {
                    email: 'a@example.com',
                    tier: 'blue',
                };
                const setUserAttributes = jest.fn((attrs: Record<string, unknown>) => {
                    Object.assign(userAttrs, attrs);
                });
                const activeUser = {
                    getMPID: () => testMPID,
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({ userIdentities: { ...currentIds } }),
                    getAllUserAttributes: () => ({ ...userAttrs }),
                    setUserAttributes,
                };
                let pendingCb: (() => void) | undefined;
                const identify = jest.fn((req, cb) => {
                    roktManager['store'].identityCallInFlight = true;
                    pendingCb = () => {
                        currentIds = { ...req.userIdentities };
                        roktManager['store'].identityCallInFlight = false;
                        cb?.({ httpCode: 200, getUser: () => activeUser });
                    };
                });
                roktManager['identityService'] = {
                    getCurrentUser: jest.fn().mockReturnValue(activeUser),
                    identify,
                } as unknown as SDKIdentityApi;

                // Start-up identify is in flight; selection 1 queues replacement email B.
                await roktManager.selectPlacements({
                    attributes: { email: 'b@example.com', tier: 'red' },
                });

                // Start-up identify finishes and drainInFlight starts replaying email B.
                roktManager['store'].identityCallInFlight = false;
                roktManager._onIdentityComplete(true, false);
                roktManager.processMessageQueue();
                await resolvePromise();

                expect(identify).toHaveBeenCalledTimes(1);
                expect(roktManager['store'].identityCallInFlight).toBe(true);

                // While email B is mid-replay, selection 2 reaffirms current email A.
                await roktManager.selectPlacements({
                    attributes: { email: 'a@example.com', tier: 'green' },
                });

                // Email B's identify completes and schedules the queued reaffirmation of email A.
                pendingCb?.();
                await resolvePromise();

                expect(identify).toHaveBeenCalledTimes(2);
                expect(identify).toHaveBeenNthCalledWith(
                    2,
                    { userIdentities: { email: 'a@example.com' } },
                    expect.any(Function)
                );

                // Email A's reaffirmation completes and wins over email B.
                pendingCb?.();
                expect(currentIds.email).toBe('a@example.com');
                expect(userAttrs.tier).toBe('green');
            });

            it('should write attributes immediately on email reaffirmation even if the in-flight identify switches MPID', async () => {
                const userAttrsM: Record<string, unknown> = { email: 'a@example.com', tier: 'blue' };
                const setUserAttributesM = jest.fn((attrs: Record<string, unknown>) => {
                    Object.assign(userAttrsM, attrs);
                });
                const userM = {
                    getMPID: () => testMPID,
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({ userIdentities: { email: 'a@example.com' } }),
                    getAllUserAttributes: () => ({ ...userAttrsM }),
                    setUserAttributes: setUserAttributesM,
                };
                const userN = {
                    getMPID: () => 'other-mpid',
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({ userIdentities: { email: 'b@example.com' } }),
                    getAllUserAttributes: () => ({ email: 'b@example.com' }),
                    setUserAttributes: jest.fn(),
                };
                let activeUser = userM;
                let pendingCb: (() => void) | undefined;
                const identify = jest.fn((_req, cb) => {
                    roktManager['store'].identityCallInFlight = true;
                    pendingCb = () => {
                        activeUser = userN;
                        roktManager['store'].identityCallInFlight = false;
                        cb?.({ httpCode: 200, getUser: () => userN });
                    };
                });
                roktManager['identityService'] = {
                    getCurrentUser: jest.fn().mockImplementation(() => activeUser),
                    identify,
                } as unknown as SDKIdentityApi;

                roktManager['store'].identityCallInFlight = false;
                await roktManager.selectPlacements({
                    attributes: { email: 'b@example.com', tier: 'red' },
                });
                expect(identify).toHaveBeenCalledTimes(1);

                // Reaffirm email A with tier 'green' while B's identify is in flight.
                await roktManager.selectPlacements({
                    attributes: { email: 'a@example.com', tier: 'green' },
                });
                // Written immediately to user M before the MPID switch.
                expect(userAttrsM.tier).toBe('green');

                // B's identify completes on a different MPID; queued reaffirmation is discarded,
                // but user M kept tier 'green'.
                pendingCb?.();
                roktManager._onIdentityComplete(true, false);
                roktManager.processMessageQueue();
                await resolvePromise();

                expect(identify).toHaveBeenCalledTimes(1);
                expect(userAttrsM.tier).toBe('green');
            });

            it('should restore companion hashed email when reaffirming only email during an in-flight email-plus-hash identify', async () => {
                roktManager['mappedEmailShaIdentityType'] = 'other5';
                let currentIds: Record<string, string> = {
                    email: 'a@example.com',
                    other5: 'hash-a',
                };
                const userAttrs: Record<string, unknown> = { email: 'a@example.com' };
                const setUserAttributes = jest.fn((attrs: Record<string, unknown>) => {
                    Object.assign(userAttrs, attrs);
                });
                const activeUser = {
                    getMPID: () => testMPID,
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({ userIdentities: { ...currentIds } }),
                    getAllUserAttributes: () => ({ ...userAttrs }),
                    setUserAttributes,
                };
                let pendingCb: (() => void) | undefined;
                const identify = jest.fn((req, cb) => {
                    roktManager['store'].identityCallInFlight = true;
                    pendingCb = () => {
                        currentIds = { ...req.userIdentities };
                        roktManager['store'].identityCallInFlight = false;
                        cb?.({ httpCode: 200, getUser: () => activeUser });
                    };
                });
                roktManager['identityService'] = {
                    getCurrentUser: jest.fn().mockReturnValue(activeUser),
                    identify,
                } as unknown as SDKIdentityApi;

                roktManager['store'].identityCallInFlight = false;
                await roktManager.selectPlacements({
                    attributes: { email: 'b@example.com', emailsha256: 'hash-b' },
                });
                expect(identify).toHaveBeenCalledTimes(1);

                // Reaffirm only email A while B + hash-b identify is in flight.
                await roktManager.selectPlacements({
                    attributes: { email: 'a@example.com' },
                });

                // Complete B + hash-b identify on the same MPID, then drain.
                pendingCb?.();
                roktManager._onIdentityComplete(true, false);
                roktManager.processMessageQueue();
                await resolvePromise();

                expect(identify).toHaveBeenCalledTimes(2);
                expect(identify).toHaveBeenNthCalledWith(
                    2,
                    { userIdentities: { email: 'a@example.com', other5: 'hash-a' } },
                    expect.any(Function)
                );

                pendingCb?.();
                expect(currentIds.email).toBe('a@example.com');
                expect(currentIds.other5).toBe('hash-a');
            });

            it('should warn and keep landing replay attributes when reaffirming email with no stored companion hash', async () => {
                roktManager['mappedEmailShaIdentityType'] = 'other5';
                let currentIds: Record<string, string> = {
                    email: 'a@example.com',
                };
                const userAttrs: Record<string, unknown> = {
                    email: 'a@example.com',
                    keptSame: 'gold',
                };
                const setUserAttributes = jest.fn((attrs: Record<string, unknown>) => {
                    Object.assign(userAttrs, attrs);
                });
                const activeUser = {
                    getMPID: () => testMPID,
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({ userIdentities: { ...currentIds } }),
                    getAllUserAttributes: () => ({ ...userAttrs }),
                    setUserAttributes,
                };
                let pendingCb: (() => void) | undefined;
                const identify = jest.fn((req, cb) => {
                    roktManager['store'].identityCallInFlight = true;
                    pendingCb = () => {
                        currentIds = { ...currentIds, ...req.userIdentities };
                        roktManager['store'].identityCallInFlight = false;
                        cb?.({ httpCode: 200, getUser: () => activeUser });
                    };
                });
                const warnSpy = jest.spyOn(roktManager['logger'], 'warning');
                roktManager['identityService'] = {
                    getCurrentUser: jest.fn().mockReturnValue(activeUser),
                    identify,
                } as unknown as SDKIdentityApi;

                // Start-up identify is in flight; queue B + hash-b with attributes.
                roktManager['store'].identityCallInFlight = true;
                await roktManager.selectPlacements({
                    attributes: {
                        email: 'b@example.com',
                        emailsha256: 'hash-b',
                        tier: 'from-b',
                        shared: 'from-b',
                        keptSame: 'silver',
                    },
                });
                expect(identify).not.toHaveBeenCalled();

                // Start-up completes and drainQ starts replaying B + hash-b.
                roktManager['store'].identityCallInFlight = false;
                roktManager._onIdentityComplete(true, false);
                roktManager.processMessageQueue();
                await resolvePromise();
                expect(identify).toHaveBeenCalledTimes(1);

                // Reaffirm email A while B + hash-b replay is in flight (user has no stored hash),
                // including a key reaffirmed to its existing value ('gold').
                await roktManager.selectPlacements({
                    attributes: {
                        email: 'a@example.com',
                        freshAttr: 'from-a',
                        shared: 'from-a',
                        keptSame: 'gold',
                    },
                });

                expect(warnSpy).toHaveBeenCalledWith(
                    'selectPlacements could not reaffirm identity while an in-flight identify sets a companion identity.'
                );
                expect(userAttrs.freshAttr).toBe('from-a');
                expect(userAttrs.shared).toBe('from-a');
                expect(userAttrs.keptSame).toBe('gold');

                // Complete B + hash-b replay; B lands with its non-overwritten attributes and preserves newer writes.
                pendingCb?.();
                roktManager._onIdentityComplete(true, false);
                roktManager.processMessageQueue();
                await resolvePromise();

                expect(identify).toHaveBeenCalledTimes(1);
                expect(currentIds.email).toBe('b@example.com');
                expect(currentIds.other5).toBe('hash-b');
                expect(userAttrs.tier).toBe('from-b');
                expect(userAttrs.freshAttr).toBe('from-a');
                expect(userAttrs.shared).toBe('from-a');
                expect(userAttrs.keptSame).toBe('gold');
                warnSpy.mockRestore();
            });

            it('should warn and keep immediate identify attributes when reaffirming email with no stored companion hash', async () => {
                roktManager['mappedEmailShaIdentityType'] = 'other5';
                let currentIds: Record<string, string> = {
                    email: 'a@example.com',
                };
                const userAttrs: Record<string, unknown> = { email: 'a@example.com' };
                const setUserAttributes = jest.fn((attrs: Record<string, unknown>) => {
                    Object.assign(userAttrs, attrs);
                });
                const activeUser = {
                    getMPID: () => testMPID,
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({ userIdentities: { ...currentIds } }),
                    getAllUserAttributes: () => ({ ...userAttrs }),
                    setUserAttributes,
                };
                let pendingCb: (() => void) | undefined;
                const identify = jest.fn((req, cb) => {
                    roktManager['store'].identityCallInFlight = true;
                    pendingCb = () => {
                        currentIds = { ...currentIds, ...req.userIdentities };
                        roktManager['store'].identityCallInFlight = false;
                        cb?.({ httpCode: 200, getUser: () => activeUser });
                    };
                });
                const warnSpy = jest.spyOn(roktManager['logger'], 'warning');
                roktManager['identityService'] = {
                    getCurrentUser: jest.fn().mockReturnValue(activeUser),
                    identify,
                } as unknown as SDKIdentityApi;

                // Nothing is in flight; B + hash-b takes the immediate idSet path.
                roktManager['store'].identityCallInFlight = false;
                await roktManager.selectPlacements({
                    attributes: {
                        email: 'b@example.com',
                        emailsha256: 'hash-b',
                        tier: 'x',
                        shared: 'from-b',
                    },
                });
                expect(identify).toHaveBeenCalledTimes(1);

                // Reaffirm email A while immediate B + hash-b identify is in flight (user has no stored hash).
                await roktManager.selectPlacements({
                    attributes: {
                        email: 'a@example.com',
                        freshAttr: 'from-a',
                        shared: 'from-a',
                    },
                });

                expect(warnSpy).toHaveBeenCalledWith(
                    'selectPlacements could not reaffirm identity while an in-flight identify sets a companion identity.'
                );
                expect(userAttrs.freshAttr).toBe('from-a');
                expect(userAttrs.shared).toBe('from-a');

                // Complete B + hash-b identify; B's identity and non-overwritten attributes land while newer writes stay.
                pendingCb?.();
                roktManager._onIdentityComplete(true, false);
                roktManager.processMessageQueue();
                await resolvePromise();

                expect(identify).toHaveBeenCalledTimes(1);
                expect(currentIds.email).toBe('b@example.com');
                expect(currentIds.other5).toBe('hash-b');
                expect(userAttrs.tier).toBe('x');
                expect(userAttrs.freshAttr).toBe('from-a');
                expect(userAttrs.shared).toBe('from-a');
                warnSpy.mockRestore();
            });

            it('should not drop in-flight or queued attributes when a later attribute-only selection passes invalid values', async () => {
                let currentIds: Record<string, string> = {
                    email: 'a@example.com',
                };
                const userAttrs: Record<string, unknown> = { email: 'a@example.com' };
                const setUserAttributes = jest.fn((attrs: Record<string, unknown>) => {
                    for (const k in attrs) {
                        if (
                            Object.prototype.hasOwnProperty.call(attrs, k) &&
                            k &&
                            attrs[k] !== undefined &&
                            (typeof attrs[k] !== 'object' || attrs[k] === null)
                        ) {
                            userAttrs[k] = attrs[k];
                        }
                    }
                });
                const activeUser = {
                    getMPID: () => testMPID,
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({ userIdentities: { ...currentIds } }),
                    getAllUserAttributes: () => ({ ...userAttrs }),
                    setUserAttributes,
                };
                const pendingCbs: Array<() => void> = [];
                const identify = jest.fn((req, cb) => {
                    roktManager['store'].identityCallInFlight = true;
                    pendingCbs.push(() => {
                        currentIds = { ...currentIds, ...req.userIdentities };
                        roktManager['store'].identityCallInFlight = false;
                        cb?.({ httpCode: 200, getUser: () => activeUser });
                    });
                });
                roktManager['identityService'] = {
                    getCurrentUser: jest.fn().mockReturnValue(activeUser),
                    identify,
                } as unknown as SDKIdentityApi;

                // 1. Immediate new-email identify in flight (exercises _qw).
                roktManager['store'].identityCallInFlight = false;
                await roktManager.selectPlacements({
                    attributes: {
                        email: 'b@example.com',
                        firstname: 'Jane',
                        note: 'from-b',
                        shared: 'from-b',
                    },
                });
                expect(identify).toHaveBeenCalledTimes(1);

                // 2. Queued new-email selection behind the in-flight identify (exercises _q pruning).
                await roktManager.selectPlacements({
                    attributes: {
                        email: 'c@example.com',
                        queuedName: 'Alex',
                        queuedNote: 'from-c',
                        queuedShared: 'from-c',
                    },
                });

                // 3. Attribute-only selection with undefined and plain-object values core skips,
                //    alongside valid attribute updates.
                await roktManager.selectPlacements({
                    attributes: {
                        firstname: undefined,
                        note: { nested: true } as unknown as string,
                        shared: 'newer',
                        queuedName: undefined,
                        queuedNote: { nested: true } as unknown as string,
                        queuedShared: 'newer-q',
                    },
                });

                expect(userAttrs.firstname).toBeUndefined();
                expect(userAttrs.note).toBeUndefined();
                expect(userAttrs.shared).toBe('newer');
                expect(userAttrs.queuedShared).toBe('newer-q');

                // Complete identify for B; invalid writes must not have blocked firstname/note,
                // while the valid newer write to shared is preserved.
                pendingCbs.shift()?.();
                roktManager._onIdentityComplete(true, false);
                roktManager.processMessageQueue();
                await resolvePromise();

                expect(userAttrs.firstname).toBe('Jane');
                expect(userAttrs.note).toBe('from-b');
                expect(userAttrs.shared).toBe('newer');

                // Complete replayed identify for C; invalid writes must not have pruned queuedName/queuedNote,
                // while the valid newer write to queuedShared is preserved.
                expect(identify).toHaveBeenCalledTimes(2);
                pendingCbs.shift()?.();
                roktManager._onIdentityComplete(true, false);
                roktManager.processMessageQueue();
                await resolvePromise();

                expect(userAttrs.queuedName).toBe('Alex');
                expect(userAttrs.queuedNote).toBe('from-c');
                expect(userAttrs.queuedShared).toBe('newer-q');
            });

            it('should keep original queued attributes when replay resolves to a different profile after an attribute-only selection', async () => {
                let currentIdsA: Record<string, string> = { email: 'a@example.com' };
                const attrsA: Record<string, unknown> = { email: 'a@example.com' };
                const attrsB: Record<string, unknown> = {};
                const userA = {
                    getMPID: () => 'mpid-a',
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({ userIdentities: { ...currentIdsA } }),
                    getAllUserAttributes: () => ({ ...attrsA }),
                    setUserAttributes: jest.fn((attrs: Record<string, unknown>) => {
                        Object.assign(attrsA, attrs);
                    }),
                };
                const userB = {
                    getMPID: () => 'mpid-b',
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({ userIdentities: { email: 'b@example.com' } }),
                    getAllUserAttributes: () => ({ ...attrsB }),
                    setUserAttributes: jest.fn((attrs: Record<string, unknown>) => {
                        Object.assign(attrsB, attrs);
                    }),
                };
                let activeUser: typeof userA | typeof userB = userA;
                const identify = jest.fn((_req, cb) => {
                    activeUser = userB;
                    cb?.({ httpCode: 200, getUser: () => userB });
                });
                roktManager['store'].identityCallInFlight = true;
                roktManager['identityService'] = {
                    getCurrentUser: jest.fn(() => activeUser),
                    identify,
                } as unknown as SDKIdentityApi;

                // 1. Queue an email change with tier=gold on profile A.
                await roktManager.selectPlacements({
                    attributes: { email: 'b@example.com', tier: 'gold' },
                });

                // 2. Write tier=silver through an attribute-only selection on profile A before replay.
                await roktManager.selectPlacements({
                    attributes: { tier: 'silver' },
                });
                expect(attrsA.tier).toBe('silver');

                // 3. In-flight identify finishes; replay resolves to profile B.
                roktManager['store'].identityCallInFlight = false;
                roktManager._onIdentityComplete(true, false);
                roktManager.processMessageQueue();
                await resolvePromise();

                expect(identify).toHaveBeenCalledTimes(1);
                expect(attrsB.tier).toBe('gold');
                expect(attrsA.tier).toBe('silver');
            });

            it('should keep original queued attributes for a different profile after a newer immediate hash-only identify on the source profile', async () => {
                roktManager['mappedEmailShaIdentityType'] = 'other5';
                let currentIdsA: Record<string, string> = { email: 'a@example.com' };
                const attrsA: Record<string, unknown> = { email: 'a@example.com' };
                const attrsB: Record<string, unknown> = {};
                const userA = {
                    getMPID: () => 'mpid-a',
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({ userIdentities: { ...currentIdsA } }),
                    getAllUserAttributes: () => ({ ...attrsA }),
                    setUserAttributes: jest.fn((attrs: Record<string, unknown>) => {
                        Object.assign(attrsA, attrs);
                    }),
                };
                const userB = {
                    getMPID: () => 'mpid-b',
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({ userIdentities: { email: 'b@example.com' } }),
                    getAllUserAttributes: () => ({ ...attrsB }),
                    setUserAttributes: jest.fn((attrs: Record<string, unknown>) => {
                        Object.assign(attrsB, attrs);
                    }),
                };
                let activeUser: typeof userA | typeof userB = userA;
                const identify = jest.fn((req, cb) => {
                    if (req.userIdentities.email === 'b@example.com') {
                        activeUser = userB;
                        cb?.({ httpCode: 200, getUser: () => userB });
                    } else {
                        currentIdsA = { ...currentIdsA, ...req.userIdentities };
                        cb?.({ httpCode: 200, getUser: () => userA });
                    }
                });
                roktManager['store'].identityCallInFlight = true;
                roktManager['identityService'] = {
                    getCurrentUser: jest.fn(() => activeUser),
                    identify,
                } as unknown as SDKIdentityApi;

                // 1. Queue an email change with tier=gold while start-up identify is in flight.
                await roktManager.selectPlacements({
                    attributes: { email: 'b@example.com', tier: 'gold' },
                });

                // 2. Start-up identify completes and schedules drainQ on setTimeout(0).
                roktManager['store'].identityCallInFlight = false;
                roktManager._onIdentityComplete(true, false);
                roktManager.processMessageQueue();

                // 3. Before the drain timer runs, complete a newer immediate hash-only identify on profile A with tier=silver.
                await roktManager.selectPlacements({
                    attributes: { emailsha256: 'hash-a2', tier: 'silver' },
                });
                expect(attrsA.tier).toBe('silver');
                expect(currentIdsA.other5).toBe('hash-a2');

                // 4. Drain timer fires and replays the queued email change, resolving to profile B.
                await resolvePromise();

                expect(identify).toHaveBeenCalledTimes(2);
                expect(attrsB.tier).toBe('gold');
                expect(attrsA.tier).toBe('silver');
            });

            it('should still suppress superseded queued attributes when replay resolves to the same source profile after an immediate hash-only identify', async () => {
                roktManager['mappedEmailShaIdentityType'] = 'other5';
                let currentIdsA: Record<string, string> = { email: 'a@example.com' };
                const attrsA: Record<string, unknown> = { email: 'a@example.com' };
                const userA = {
                    getMPID: () => 'mpid-a',
                    isLoggedIn: () => false,
                    getUserIdentities: () => ({ userIdentities: { ...currentIdsA } }),
                    getAllUserAttributes: () => ({ ...attrsA }),
                    setUserAttributes: jest.fn((attrs: Record<string, unknown>) => {
                        Object.assign(attrsA, attrs);
                    }),
                };
                const identify = jest.fn((req, cb) => {
                    currentIdsA = { ...currentIdsA, ...req.userIdentities };
                    cb?.({ httpCode: 200, getUser: () => userA });
                });
                roktManager['store'].identityCallInFlight = true;
                roktManager['identityService'] = {
                    getCurrentUser: jest.fn(() => userA),
                    identify,
                } as unknown as SDKIdentityApi;

                await roktManager.selectPlacements({
                    attributes: { email: 'b@example.com', tier: 'gold', plan: 'pro' },
                });

                roktManager['store'].identityCallInFlight = false;
                roktManager._onIdentityComplete(true, false);
                roktManager.processMessageQueue();

                await roktManager.selectPlacements({
                    attributes: { emailsha256: 'hash-a2', tier: 'silver' },
                });
                expect(attrsA.tier).toBe('silver');

                await resolvePromise();

                expect(identify).toHaveBeenCalledTimes(2);
                expect(attrsA.tier).toBe('silver');
                expect(attrsA.plan).toBe('pro');
            });
        });

        it('should notify kit.onIdentityComplete when onIdentityComplete fires and keep draining if it throws', () => {
            const onIdentityComplete = jest.fn(() => {
                throw new Error('kit hook error');
            });
            const kit: Partial<IRoktKit> & { onIdentityComplete?: jest.Mock } = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                selectPlacements: jest.fn().mockResolvedValue({}),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
                onIdentityComplete,
            };

            roktManager.kit = kit as IRoktKit;
            const processQueueSpy = jest.spyOn(roktManager, 'processMessageQueue');

            roktManager.onIdentityComplete();

            expect(onIdentityComplete).toHaveBeenCalledTimes(1);
            expect(processQueueSpy).toHaveBeenCalledTimes(1);
            processQueueSpy.mockRestore();
        });

        it('should forward isLogout to kit.onIdentityComplete', () => {
            const onIdentityComplete = jest.fn();
            const kit: Partial<IRoktKit> & { onIdentityComplete?: jest.Mock } = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                selectPlacements: jest.fn().mockResolvedValue({}),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
                onIdentityComplete,
            };

            roktManager.kit = kit as IRoktKit;
            const processQueueSpy = jest.spyOn(roktManager, 'processMessageQueue');

            roktManager._onIdentityComplete(true, true);
            expect(onIdentityComplete).toHaveBeenCalledWith(true);
            expect(processQueueSpy).not.toHaveBeenCalled();

            roktManager._onIdentityComplete(false, false);
            expect(onIdentityComplete).toHaveBeenCalledWith(false);
            expect(processQueueSpy).toHaveBeenCalledTimes(1);
            processQueueSpy.mockRestore();
        });

        describe('for a user with no MPID while an identity request is in flight', () => {
            const newMPID = 'identify-mpid';
            let storedMPID: string | null;
            let sentMPIDs: Array<string | null>;
            let kit: Partial<IRoktKit>;
            let log: jest.Mock;

            beforeEach(() => {
                storedMPID = null;
                sentMPIDs = [];
                kit = {
                    launcher: {
                        selectPlacements: jest.fn(),
                        hashAttributes: jest.fn(),
                        use: jest.fn(),
                    },
                    selectPlacements: jest.fn().mockImplementation(() => {
                        sentMPIDs.push(roktManager.filters.filteredUser?.getMPID() ?? null);
                        return Promise.resolve({});
                    }),
                    hashAttributes: jest.fn(),
                    setExtensionData: jest.fn(),
                };

                roktManager.kit = kit as IRoktKit;
                roktManager.filters.filteredUser = null;
                roktManager['createFilteredUser'] = (mpid) =>
                    ({
                        getMPID: () => mpid,
                        getUserIdentities: () => ({ userIdentities: {} }),
                    } as unknown as IMParticleUser);
                roktManager['placementAttributesMapping'] = [];
                roktManager['identityService'] = {
                    getCurrentUser: jest.fn().mockImplementation(() =>
                        storedMPID
                            ? {
                                  getMPID: () => storedMPID,
                                  getUserIdentities: () => ({ userIdentities: {} }),
                                  setUserAttributes: jest.fn(),
                              }
                            : null
                    ),
                    identify: jest.fn(),
                } as unknown as SDKIdentityApi;
                log = jest.fn();
                roktManager['loggingService'] = { log };
                roktManager['store'].identityCallInFlight = true;
            });

            it('should wait for the identify and send the MPID it returns', async () => {
                const selection = roktManager.selectPlacements({ attributes: {} });
                await resolvePromise();

                expect(kit.selectPlacements).not.toHaveBeenCalled();
                expect(roktManager['messageQueue'].size).toBe(1);

                storedMPID = newMPID;
                roktManager['store'].identityCallInFlight = false;
                roktManager.onIdentityComplete();
                await selection;

                expect(sentMPIDs).toEqual([newMPID]);
                expect(roktManager['messageQueue'].size).toBe(0);
                expect(log).not.toHaveBeenCalled();
            });

            it('should keep waiting when the kit attaches during the identify, then run once with its MPID', async () => {
                roktManager.kit = null;
                const selection = roktManager.selectPlacements({ attributes: {} });

                roktManager.attachKit(kit as IRoktKit);
                await resolvePromise();

                expect(kit.selectPlacements).not.toHaveBeenCalled();
                expect(roktManager['messageQueue'].size).toBe(1);

                storedMPID = newMPID;
                roktManager['store'].identityCallInFlight = false;
                roktManager.onIdentityComplete();
                await selection;

                expect(sentMPIDs).toEqual([newMPID]);
                expect(roktManager['messageQueue'].size).toBe(0);
            });

            it('should still run once a failed identify ends the wait', async () => {
                const selection = roktManager.selectPlacements({ attributes: {} });
                await resolvePromise();

                expect(kit.selectPlacements).not.toHaveBeenCalled();

                roktManager['store'].identityCallInFlight = false;
                roktManager.processMessageQueue();
                await selection;

                expect(sentMPIDs).toEqual([null]);
            });

            it('should bound the wait for a stalled start-up identify and run without an MPID after the deadline', async () => {
                jest.useFakeTimers();
                try {
                    const setUserAttributes = jest.fn();
                    roktManager['identityService'] = {
                        getCurrentUser: jest.fn().mockImplementation(() =>
                            storedMPID
                                ? {
                                      getMPID: () => storedMPID,
                                      getUserIdentities: () => ({
                                          userIdentities: { email: 'user@example.com' },
                                      }),
                                      setUserAttributes,
                                  }
                                : null
                        ),
                        identify: jest.fn(),
                    } as unknown as SDKIdentityApi;

                    const selection = roktManager.selectPlacements({
                        attributes: { email: 'user@example.com', customAttr: 'late-write' },
                    });
                    await Promise.resolve();

                    expect(kit.selectPlacements).not.toHaveBeenCalled();
                    expect(roktManager['messageQueue'].size).toBe(1);

                    jest.advanceTimersByTime(3000);
                    await selection;

                    expect(kit.selectPlacements).toHaveBeenCalledTimes(1);
                    expect(sentMPIDs).toEqual([null]);
                    expect(roktManager['messageQueue'].size).toBe(0);

                    storedMPID = newMPID;
                    roktManager['store'].identityCallInFlight = false;
                    roktManager.onIdentityComplete();
                    expect(setUserAttributes).toHaveBeenCalledWith({
                        email: 'user@example.com',
                        customAttr: 'late-write',
                    });
                } finally {
                    jest.useRealTimers();
                }
            });

            it('should replay deferred custom attributes once start-up identify succeeds after the deadline', async () => {
                jest.useFakeTimers();
                try {
                    const setUserAttributes = jest.fn();
                    roktManager['identityService'] = {
                        getCurrentUser: jest.fn().mockImplementation(() =>
                            storedMPID
                                ? {
                                      getMPID: () => storedMPID,
                                      getUserIdentities: () => ({ userIdentities: {} }),
                                      setUserAttributes,
                                  }
                                : null
                        ),
                        identify: jest.fn(),
                    } as unknown as SDKIdentityApi;

                    const selection = roktManager.selectPlacements({
                        attributes: { customAttr: 'saved-after-identify' },
                    });
                    await Promise.resolve();

                    jest.advanceTimersByTime(3000);
                    await selection;

                    expect(setUserAttributes).not.toHaveBeenCalled();

                    storedMPID = newMPID;
                    roktManager['store'].identityCallInFlight = false;
                    roktManager.onIdentityComplete();

                    expect(setUserAttributes).toHaveBeenCalledTimes(1);
                    expect(setUserAttributes).toHaveBeenCalledWith({ customAttr: 'saved-after-identify' });
                } finally {
                    jest.useRealTimers();
                }
            });

            it('should replay buffered identities via identify and then set attributes once start-up identify resolves anonymously after the deadline', async () => {
                jest.useFakeTimers();
                try {
                    const setUserAttributes = jest.fn();
                    const identifiedUser = {
                        getMPID: () => newMPID,
                        getUserIdentities: () => ({
                            userIdentities: { email: 'shopper@example.com' },
                        }),
                        setUserAttributes,
                    };
                    const identify = jest.fn((_req, cb) => {
                        cb?.({ httpCode: 200, getUser: () => identifiedUser });
                    });
                    roktManager['identityService'] = {
                        getCurrentUser: jest.fn().mockImplementation(() =>
                            storedMPID
                                ? {
                                      getMPID: () => storedMPID,
                                      getUserIdentities: () => ({ userIdentities: {} }),
                                      setUserAttributes,
                                  }
                                : null
                        ),
                        identify,
                    } as unknown as SDKIdentityApi;

                    const selection = roktManager.selectPlacements({
                        attributes: { email: 'shopper@example.com', customAttr: 'after-id' },
                    });
                    await Promise.resolve();

                    jest.advanceTimersByTime(3000);
                    await selection;

                    expect(identify).not.toHaveBeenCalled();
                    expect(setUserAttributes).not.toHaveBeenCalled();

                    storedMPID = newMPID;
                    roktManager['store'].identityCallInFlight = false;
                    roktManager.onIdentityComplete();

                    expect(identify).toHaveBeenCalledTimes(1);
                    expect(identify).toHaveBeenCalledWith(
                        { userIdentities: { email: 'shopper@example.com' } },
                        expect.any(Function)
                    );
                    expect(setUserAttributes).toHaveBeenCalledWith({
                        email: 'shopper@example.com',
                        customAttr: 'after-id',
                    });
                } finally {
                    jest.useRealTimers();
                }
            });

            it('should replay buffered email identity even when toUserAttributes is empty', async () => {
                jest.useFakeTimers();
                try {
                    const identify = jest.fn();
                    roktManager['identityService'] = {
                        getCurrentUser: jest.fn().mockImplementation(() =>
                            storedMPID
                                ? {
                                      getMPID: () => storedMPID,
                                      getUserIdentities: () => ({ userIdentities: {} }),
                                      setUserAttributes: jest.fn(),
                                  }
                                : null
                        ),
                        identify,
                    } as unknown as SDKIdentityApi;
                    const toUserAttrsSpy = jest
                        .spyOn(roktManager as unknown as { toUserAttributes: () => Record<string, unknown> }, 'toUserAttributes')
                        .mockReturnValue({});

                    const selection = roktManager.selectPlacements({
                        attributes: { email: 'only-email@example.com' },
                    });
                    await Promise.resolve();

                    jest.advanceTimersByTime(3000);
                    await selection;

                    expect(identify).not.toHaveBeenCalled();

                    storedMPID = newMPID;
                    roktManager['store'].identityCallInFlight = false;
                    roktManager.onIdentityComplete();

                    expect(identify).toHaveBeenCalledTimes(1);
                    expect(identify).toHaveBeenCalledWith(
                        { userIdentities: { email: 'only-email@example.com' } },
                        expect.any(Function)
                    );
                    toUserAttrsSpy.mockRestore();
                } finally {
                    jest.useRealTimers();
                }
            });

            it('should keep buffered attributes and identities across terminate while a stalled first-visit identify is overdue', async () => {
                jest.useFakeTimers();
                try {
                    const setUserAttributes = jest.fn();
                    const identifiedUser = {
                        getMPID: () => newMPID,
                        getUserIdentities: () => ({
                            userIdentities: { email: 'spa@example.com' },
                        }),
                        setUserAttributes,
                    };
                    const identify = jest.fn((_req, cb) => {
                        cb?.({ httpCode: 200, getUser: () => identifiedUser });
                    });
                    kit.terminate = jest.fn().mockResolvedValue(undefined);
                    roktManager['identityService'] = {
                        getCurrentUser: jest.fn().mockImplementation(() =>
                            storedMPID
                                ? {
                                      getMPID: () => storedMPID,
                                      getUserIdentities: () => ({ userIdentities: {} }),
                                      setUserAttributes,
                                  }
                                : null
                        ),
                        identify,
                    } as unknown as SDKIdentityApi;

                    const selection = roktManager.selectPlacements({
                        attributes: { email: 'spa@example.com', customAttr: 'kept-across-terminate' },
                    });
                    await Promise.resolve();

                    jest.advanceTimersByTime(3000);
                    await selection;

                    await roktManager.terminate();

                    storedMPID = newMPID;
                    roktManager['store'].identityCallInFlight = false;
                    roktManager.onIdentityComplete();

                    expect(identify).toHaveBeenCalledTimes(1);
                    expect(identify).toHaveBeenCalledWith(
                        { userIdentities: { email: 'spa@example.com' } },
                        expect.any(Function)
                    );
                    expect(setUserAttributes).toHaveBeenCalledWith({
                        email: 'spa@example.com',
                        customAttr: 'kept-across-terminate',
                    });
                } finally {
                    jest.useRealTimers();
                }
            });

            it('should write buffered guest attributes to the guest profile and never to a signed-in profile started from the first identify callback', async () => {
                jest.useFakeTimers();
                try {
                    const guestSetUserAttributes = jest.fn();
                    const signedInSetUserAttributes = jest.fn();
                    let activeUser: {
                        getMPID: () => string;
                        isLoggedIn: () => boolean;
                        getUserIdentities: () => { userIdentities: Record<string, string> };
                        setUserAttributes: jest.Mock;
                    } | null = null;
                    const identify = jest.fn();
                    roktManager['identityService'] = {
                        getCurrentUser: jest.fn().mockImplementation(() => activeUser),
                        identify,
                    } as unknown as SDKIdentityApi;

                    const selection = roktManager.selectPlacements({
                        attributes: { customAttr: 'guest-only' },
                    });
                    await Promise.resolve();

                    jest.advanceTimersByTime(3000);
                    await selection;

                    // Start-up identify completes as guest; callback starts a login before processMessageQueue runs.
                    activeUser = {
                        getMPID: () => newMPID,
                        isLoggedIn: () => false,
                        getUserIdentities: () => ({ userIdentities: {} }),
                        setUserAttributes: guestSetUserAttributes,
                    };
                    roktManager['store'].identityCallInFlight = false;
                    roktManager._onIdentityComplete(true, false);

                    // Host callback begins login.
                    roktManager['store'].identityCallInFlight = true;
                    roktManager.processMessageQueue();

                    // Login finishes with a different signed-in profile.
                    activeUser = {
                        getMPID: () => 'signed-in-mpid',
                        isLoggedIn: () => true,
                        getUserIdentities: () => ({ userIdentities: { email: 'signedin@example.com' } }),
                        setUserAttributes: signedInSetUserAttributes,
                    };
                    roktManager['store'].identityCallInFlight = false;
                    roktManager._onIdentityComplete(true, false);
                    roktManager.processMessageQueue();

                    expect(guestSetUserAttributes).toHaveBeenCalledTimes(1);
                    expect(guestSetUserAttributes).toHaveBeenCalledWith({ customAttr: 'guest-only' });
                    expect(signedInSetUserAttributes).not.toHaveBeenCalled();
                    expect(identify).not.toHaveBeenCalled();
                } finally {
                    jest.useRealTimers();
                }
            });

            it('should discard buffered guest email replay and log a warning when the first identify callback starts a login', async () => {
                jest.useFakeTimers();
                try {
                    const guestSetUserAttributes = jest.fn();
                    const signedInSetUserAttributes = jest.fn();
                    const warnSpy = jest.spyOn(roktManager['logger'], 'warning');
                    let activeUser: {
                        getMPID: () => string;
                        isLoggedIn: () => boolean;
                        getUserIdentities: () => { userIdentities: Record<string, string> };
                        setUserAttributes: jest.Mock;
                    } | null = null;
                    const identify = jest.fn();
                    roktManager['identityService'] = {
                        getCurrentUser: jest.fn().mockImplementation(() => activeUser),
                        identify,
                    } as unknown as SDKIdentityApi;

                    const selection = roktManager.selectPlacements({
                        attributes: { email: 'guest@example.com', customAttr: 'guest-only' },
                    });
                    await Promise.resolve();

                    jest.advanceTimersByTime(3000);
                    await selection;

                    activeUser = {
                        getMPID: () => newMPID,
                        isLoggedIn: () => false,
                        getUserIdentities: () => ({ userIdentities: {} }),
                        setUserAttributes: guestSetUserAttributes,
                    };
                    roktManager['store'].identityCallInFlight = false;
                    roktManager._onIdentityComplete(true, false);

                    // Host callback starts login before processMessageQueue drains.
                    roktManager['store'].identityCallInFlight = true;
                    roktManager.processMessageQueue();

                    // Login finishes with a different signed-in profile.
                    activeUser = {
                        getMPID: () => 'signed-in-mpid',
                        isLoggedIn: () => true,
                        getUserIdentities: () => ({ userIdentities: { email: 'signedin@example.com' } }),
                        setUserAttributes: signedInSetUserAttributes,
                    };
                    roktManager['store'].identityCallInFlight = false;
                    roktManager._onIdentityComplete(true, false);
                    roktManager.processMessageQueue();

                    expect(guestSetUserAttributes).not.toHaveBeenCalled();
                    expect(signedInSetUserAttributes).not.toHaveBeenCalled();
                    expect(identify).not.toHaveBeenCalled();
                    expect(warnSpy).toHaveBeenCalledWith(
                        expect.stringContaining('selectPlacements attributes were not set because the user changed.')
                    );
                    warnSpy.mockRestore();
                } finally {
                    jest.useRealTimers();
                }
            });

            it('should discard buffered guest email replay when login promotes the same MPID to signed-in before replay', async () => {
                jest.useFakeTimers();
                try {
                    const setUserAttributes = jest.fn();
                    const identify = jest.fn();
                    let activeUser: {
                        getMPID: () => string;
                        isLoggedIn: () => boolean;
                        getUserIdentities: () => { userIdentities: Record<string, string> };
                        setUserAttributes: jest.Mock;
                    } | null = null;
                    roktManager['identityService'] = {
                        getCurrentUser: jest.fn().mockImplementation(() => activeUser),
                        identify,
                    } as unknown as SDKIdentityApi;

                    const selection = roktManager.selectPlacements({
                        attributes: { email: 'guest@example.com', customAttr: 'guest-only' },
                    });
                    await Promise.resolve();

                    jest.advanceTimersByTime(3000);
                    await selection;

                    activeUser = {
                        getMPID: () => newMPID,
                        isLoggedIn: () => false,
                        getUserIdentities: () => ({ userIdentities: {} }),
                        setUserAttributes,
                    };
                    roktManager['store'].identityCallInFlight = false;
                    roktManager._onIdentityComplete(true, false);

                    // Profile transitions to signed-in on the same MPID before replay runs.
                    activeUser = {
                        getMPID: () => newMPID,
                        isLoggedIn: () => true,
                        getUserIdentities: () => ({ userIdentities: { email: 'signedin@example.com' } }),
                        setUserAttributes,
                    };
                    roktManager.processMessageQueue();

                    expect(setUserAttributes).not.toHaveBeenCalled();
                    expect(identify).not.toHaveBeenCalled();
                } finally {
                    jest.useRealTimers();
                }
            });

            it('should replay buffered email via identify when a stalled start-up identify fails with no MPID and no login follows', async () => {
                jest.useFakeTimers();
                try {
                    const setUserAttributes = jest.fn();
                    const identifiedUser = {
                        getMPID: () => newMPID,
                        getUserIdentities: () => ({ userIdentities: { email: 'retry@example.com' } }),
                        setUserAttributes,
                    };
                    const identify = jest.fn((_req, cb) => {
                        cb?.({ httpCode: 200, getUser: () => identifiedUser });
                    });
                    roktManager['identityService'] = {
                        getCurrentUser: jest.fn().mockReturnValue(null),
                        identify,
                    } as unknown as SDKIdentityApi;

                    const selection = roktManager.selectPlacements({
                        attributes: { email: 'retry@example.com', customAttr: 'after-fail' },
                    });
                    await Promise.resolve();

                    jest.advanceTimersByTime(3000);
                    await selection;

                    // Start-up identify fails with no MPID and callback does not start a login.
                    roktManager['store'].identityCallInFlight = false;
                    roktManager._onIdentityComplete(true, false);
                    roktManager.processMessageQueue();

                    expect(identify).toHaveBeenCalledTimes(1);
                    expect(identify).toHaveBeenCalledWith(
                        { userIdentities: { email: 'retry@example.com' } },
                        expect.any(Function)
                    );
                    expect(setUserAttributes).toHaveBeenCalledWith({
                        email: 'retry@example.com',
                        customAttr: 'after-fail',
                    });
                } finally {
                    jest.useRealTimers();
                }
            });

            it('should discard buffered guest entries when the first identify fails without an MPID and callback starts a login', async () => {
                jest.useFakeTimers();
                try {
                    const signedInSetUserAttributes = jest.fn();
                    const identify = jest.fn();
                    let activeUser: {
                        getMPID: () => string;
                        isLoggedIn: () => boolean;
                        getUserIdentities: () => { userIdentities: Record<string, string> };
                        setUserAttributes: jest.Mock;
                    } | null = null;
                    roktManager['identityService'] = {
                        getCurrentUser: jest.fn().mockImplementation(() => activeUser),
                        identify,
                    } as unknown as SDKIdentityApi;

                    const selection = roktManager.selectPlacements({
                        attributes: { email: 'guest@example.com', customAttr: 'guest-only' },
                    });
                    await Promise.resolve();

                    jest.advanceTimersByTime(3000);
                    await selection;

                    // First identify fails with no MPID; callback starts a login.
                    roktManager['store'].identityCallInFlight = false;
                    roktManager._onIdentityComplete(true, false);
                    roktManager['store'].identityCallInFlight = true;
                    roktManager.processMessageQueue();

                    // Login finishes with a signed-in profile.
                    activeUser = {
                        getMPID: () => 'signed-in-mpid',
                        isLoggedIn: () => true,
                        getUserIdentities: () => ({ userIdentities: { email: 'signedin@example.com' } }),
                        setUserAttributes: signedInSetUserAttributes,
                    };
                    roktManager['store'].identityCallInFlight = false;
                    roktManager._onIdentityComplete(true, false);
                    roktManager.processMessageQueue();

                    expect(signedInSetUserAttributes).not.toHaveBeenCalled();
                    expect(identify).not.toHaveBeenCalled();
                } finally {
                    jest.useRealTimers();
                }
            });

            it('should replay buffered guest email when the first identify callback starts a same-user modify', async () => {
                jest.useFakeTimers();
                try {
                    const guestSetUserAttributes = jest.fn();
                    const identifiedUser = {
                        getMPID: () => newMPID,
                        isLoggedIn: () => false,
                        getUserIdentities: () => ({ userIdentities: { email: 'guest@example.com' } }),
                        setUserAttributes: guestSetUserAttributes,
                    };
                    const identify = jest.fn((_req, cb) => {
                        cb?.({ httpCode: 200, getUser: () => identifiedUser });
                    });
                    let activeUser: {
                        getMPID: () => string;
                        isLoggedIn: () => boolean;
                        getUserIdentities: () => { userIdentities: Record<string, string> };
                        setUserAttributes: jest.Mock;
                    } | null = null;
                    roktManager['identityService'] = {
                        getCurrentUser: jest.fn().mockImplementation(() => activeUser),
                        identify,
                    } as unknown as SDKIdentityApi;

                    const selection = roktManager.selectPlacements({
                        attributes: { email: 'guest@example.com', customAttr: 'guest-kept-across-modify' },
                    });
                    await Promise.resolve();

                    jest.advanceTimersByTime(3000);
                    await selection;

                    activeUser = {
                        getMPID: () => newMPID,
                        isLoggedIn: () => false,
                        getUserIdentities: () => ({ userIdentities: {} }),
                        setUserAttributes: guestSetUserAttributes,
                    };
                    roktManager['store'].identityCallInFlight = false;
                    roktManager._onIdentityComplete(true, false);

                    // Host callback starts a modify on the same guest profile before the queue drains.
                    roktManager['store'].identityCallInFlight = true;
                    roktManager.processMessageQueue();

                    // Modify completes with the same MPID and login state.
                    roktManager['store'].identityCallInFlight = false;
                    roktManager._onIdentityComplete(true, false);
                    roktManager.processMessageQueue();

                    expect(identify).toHaveBeenCalledTimes(1);
                    expect(guestSetUserAttributes).toHaveBeenCalledTimes(1);
                    expect(guestSetUserAttributes).toHaveBeenCalledWith({
                        email: 'guest@example.com',
                        customAttr: 'guest-kept-across-modify',
                    });
                } finally {
                    jest.useRealTimers();
                }
            });

            it('should keep a newer buffered attribute sent with an email over an earlier attribute-only entry', async () => {
                jest.useFakeTimers();
                try {
                    const userAttrs: Record<string, unknown> = {};
                    const setUserAttributes = jest.fn((attrs: Record<string, unknown>) => {
                        Object.assign(userAttrs, attrs);
                    });
                    const identifiedUser = {
                        getMPID: () => newMPID,
                        isLoggedIn: () => false,
                        getUserIdentities: () => ({ userIdentities: { email: 'newer@example.com' } as Record<string, string> }),
                        getAllUserAttributes: () => ({ ...userAttrs }),
                        setUserAttributes,
                    };
                    const identify = jest.fn((_req, cb) => {
                        cb?.({ httpCode: 200, getUser: () => identifiedUser });
                    });
                    let activeUser: typeof identifiedUser | null = null;
                    roktManager['identityService'] = {
                        getCurrentUser: jest.fn().mockImplementation(() => activeUser),
                        identify,
                    } as unknown as SDKIdentityApi;

                    const first = roktManager.selectPlacements({
                        attributes: { tier: 'older' },
                    });
                    await Promise.resolve();
                    jest.advanceTimersByTime(3000);
                    await first;

                    await roktManager.selectPlacements({
                        attributes: { email: 'newer@example.com', tier: 'newer' },
                    });

                    activeUser = {
                        getMPID: () => newMPID,
                        isLoggedIn: () => false,
                        getUserIdentities: () => ({ userIdentities: {} }),
                        getAllUserAttributes: () => ({ ...userAttrs }),
                        setUserAttributes,
                    };
                    roktManager['store'].identityCallInFlight = false;
                    roktManager._onIdentityComplete(true, false);
                    roktManager.processMessageQueue();

                    expect(identify).toHaveBeenCalledTimes(1);
                    expect(userAttrs.tier).toBe('newer');
                } finally {
                    jest.useRealTimers();
                }
            });

            it('should keep a newer buffered attribute-only entry over an earlier email-bearing entry including mixed casing', async () => {
                jest.useFakeTimers();
                try {
                    const userAttrs: Record<string, unknown> = {};
                    const setUserAttributes = jest.fn((attrs: Record<string, unknown>) => {
                        Object.keys(attrs).forEach((k) => {
                            const existingKey = Object.keys(userAttrs).find(
                                (ek) => ek.toLowerCase() === k.toLowerCase()
                            );
                            if (existingKey) {
                                delete userAttrs[existingKey];
                            }
                            userAttrs[k] = attrs[k];
                        });
                    });
                    const identifiedUser = {
                        getMPID: () => newMPID,
                        isLoggedIn: () => false,
                        getUserIdentities: () => ({ userIdentities: { email: 'older@example.com' } as Record<string, string> }),
                        getAllUserAttributes: () => ({ ...userAttrs }),
                        setUserAttributes,
                    };
                    const identify = jest.fn((_req, cb) => {
                        cb?.({ httpCode: 200, getUser: () => identifiedUser });
                    });
                    let activeUser: typeof identifiedUser | null = null;
                    roktManager['identityService'] = {
                        getCurrentUser: jest.fn().mockImplementation(() => activeUser),
                        identify,
                    } as unknown as SDKIdentityApi;

                    const first = roktManager.selectPlacements({
                        attributes: { email: 'older@example.com', tier: 'older', Tier: 'older-mixed', kept: 'from-email' },
                    });
                    await Promise.resolve();
                    jest.advanceTimersByTime(3000);
                    await first;

                    await roktManager.selectPlacements({
                        attributes: { tier: 'newer' },
                    });

                    activeUser = {
                        getMPID: () => newMPID,
                        isLoggedIn: () => false,
                        getUserIdentities: () => ({ userIdentities: {} }),
                        getAllUserAttributes: () => ({ ...userAttrs }),
                        setUserAttributes,
                    };
                    roktManager['store'].identityCallInFlight = false;
                    roktManager._onIdentityComplete(true, false);
                    roktManager.processMessageQueue();

                    expect(identify).toHaveBeenCalledTimes(1);
                    expect(userAttrs.tier).toBe('newer');
                    expect(userAttrs.Tier).toBeUndefined();
                    expect(userAttrs.kept).toBe('from-email');
                } finally {
                    jest.useRealTimers();
                }
            });

            it('should write newly passed buffered attributes to a different profile when background identify resolves to an existing shopper', async () => {
                jest.useFakeTimers();
                try {
                    const knownProfileAttrs: Record<string, unknown> = {
                        zipcode: '90210',
                        firstname: 'Old',
                        kept: 'stored',
                    };
                    const knownSetUserAttributes = jest.fn((attrs: Record<string, unknown>) => {
                        Object.assign(knownProfileAttrs, attrs);
                    });
                    const knownUser = {
                        getMPID: () => 'known-shopper-mpid',
                        isLoggedIn: () => false,
                        getUserIdentities: () => ({ userIdentities: { email: 'returning@example.com' } as Record<string, string> }),
                        getAllUserAttributes: () => ({ ...knownProfileAttrs }),
                        setUserAttributes: knownSetUserAttributes,
                    };
                    const identify = jest.fn((_req, cb) => {
                        cb?.({ httpCode: 200, getUser: () => knownUser });
                    });
                    let activeUser: {
                        getMPID: () => string;
                        isLoggedIn: () => boolean;
                        getUserIdentities: () => { userIdentities: Record<string, string> };
                        getAllUserAttributes: () => Record<string, unknown>;
                        setUserAttributes: jest.Mock;
                    } | null = null;
                    roktManager['identityService'] = {
                        getCurrentUser: jest.fn().mockImplementation(() => activeUser),
                        identify,
                    } as unknown as SDKIdentityApi;

                    const first = roktManager.selectPlacements({
                        attributes: { email: 'returning@example.com', zipcode: '10001', firstname: 'New' },
                    });
                    await Promise.resolve();
                    jest.advanceTimersByTime(3000);
                    await first;

                    activeUser = {
                        getMPID: () => newMPID,
                        isLoggedIn: () => false,
                        getUserIdentities: () => ({ userIdentities: {} }),
                        getAllUserAttributes: () => ({}),
                        setUserAttributes: jest.fn(),
                    };
                    roktManager['store'].identityCallInFlight = false;
                    roktManager._onIdentityComplete(true, false);
                    roktManager.processMessageQueue();

                    expect(identify).toHaveBeenCalledTimes(1);
                    expect(knownSetUserAttributes).toHaveBeenCalledWith({
                        email: 'returning@example.com',
                        zipcode: '10001',
                        firstname: 'New',
                    });
                    expect(knownProfileAttrs).toEqual({
                        email: 'returning@example.com',
                        zipcode: '10001',
                        firstname: 'New',
                        kept: 'stored',
                    });
                } finally {
                    jest.useRealTimers();
                }
            });

            it('should replay buffered email when a failed start-up identify is retried in the callback and resolves anonymously', async () => {
                jest.useFakeTimers();
                try {
                    const setUserAttributes = jest.fn();
                    const identifiedUser = {
                        getMPID: () => newMPID,
                        isLoggedIn: () => false,
                        getUserIdentities: () => ({ userIdentities: { email: 'retried@example.com' } }),
                        setUserAttributes,
                    };
                    const identify = jest.fn((_req, cb) => {
                        cb?.({ httpCode: 200, getUser: () => identifiedUser });
                    });
                    let activeUser: {
                        getMPID: () => string;
                        isLoggedIn: () => boolean;
                        getUserIdentities: () => { userIdentities: Record<string, string> };
                        setUserAttributes: jest.Mock;
                    } | null = null;
                    roktManager['identityService'] = {
                        getCurrentUser: jest.fn().mockImplementation(() => activeUser),
                        identify,
                    } as unknown as SDKIdentityApi;

                    const selection = roktManager.selectPlacements({
                        attributes: { email: 'retried@example.com', customAttr: 'after-retry' },
                    });
                    await Promise.resolve();

                    jest.advanceTimersByTime(3000);
                    await selection;

                    // First identify fails with no MPID; callback starts a retry identify.
                    roktManager['store'].identityCallInFlight = false;
                    roktManager._onIdentityComplete(true, false);
                    roktManager['store'].identityCallInFlight = true;
                    roktManager.processMessageQueue();

                    // Retry identify resolves anonymously with an MPID.
                    activeUser = {
                        getMPID: () => newMPID,
                        isLoggedIn: () => false,
                        getUserIdentities: () => ({ userIdentities: {} }),
                        setUserAttributes,
                    };
                    roktManager['store'].identityCallInFlight = false;
                    roktManager._onIdentityComplete(true, false);
                    roktManager.processMessageQueue();

                    expect(identify).toHaveBeenCalledTimes(1);
                    expect(identify).toHaveBeenCalledWith(
                        { userIdentities: { email: 'retried@example.com' } },
                        expect.any(Function)
                    );
                    expect(setUserAttributes).toHaveBeenCalledWith({
                        email: 'retried@example.com',
                        customAttr: 'after-retry',
                    });
                } finally {
                    jest.useRealTimers();
                }
            });

            it('should cancel the start-up identify deadline timer when onIdentityComplete fires first', async () => {
                jest.useFakeTimers();
                try {
                    const selection = roktManager.selectPlacements({ attributes: {} });
                    await Promise.resolve();

                    storedMPID = newMPID;
                    roktManager['store'].identityCallInFlight = false;
                    roktManager.onIdentityComplete();
                    await selection;

                    expect(jest.getTimerCount()).toBe(0);
                    const processQueueSpy = jest.spyOn(roktManager, 'processMessageQueue');
                    jest.advanceTimersByTime(3000);
                    expect(processQueueSpy).not.toHaveBeenCalled();
                    expect(kit.selectPlacements).toHaveBeenCalledTimes(1);
                    expect(sentMPIDs).toEqual([newMPID]);
                    processQueueSpy.mockRestore();
                } finally {
                    jest.useRealTimers();
                }
            });

            describe('when the identity API client ends the identify without a new user', () => {
                const originalFetch = global.fetch;
                let identityApiClient: IIdentityApiClient;

                beforeEach(() => {
                    const store = {
                        ...roktManager['store'],
                        devToken: 'test_key',
                        SDKConfig: { identityUrl: '' },
                        identityCallInFlight: false,
                        isInitialized: true,
                    } as unknown as IStore;
                    roktManager['store'] = store;
                    identityApiClient = new IdentityAPIClient(({
                        Logger: { verbose: jest.fn(), error: jest.fn(), isVerbose: () => false },
                        _Helpers: { createServiceUrl: () => urls.identify, invokeCallback: jest.fn() },
                        _Store: store,
                        _RoktManager: roktManager,
                        _ErrorReportingDispatcher: { report: jest.fn() },
                        captureTiming: jest.fn(),
                    } as unknown) as IMParticleWebSDKInstance);
                });

                afterEach(() => {
                    global.fetch = originalFetch;
                });

                const identifyWhileSelecting = async (identifyResponse: () => Promise<unknown>) => {
                    let respond: () => void;
                    global.fetch = jest.fn(
                        () => new Promise((resolve) => (respond = () => resolve(identifyResponse())))
                    ) as jest.Mock;
                    const request = identityApiClient.sendIdentityRequest(
                        { known_identities: {} } as unknown as IIdentityAPIRequestData,
                        'identify',
                        jest.fn(),
                        { userIdentities: {} },
                        jest.fn(),
                        null,
                        {}
                    );
                    const selection = roktManager.selectPlacements({ attributes: {} });
                    await resolvePromise();
                    expect(kit.selectPlacements).not.toHaveBeenCalled();

                    respond();
                    await request;
                    await selection;
                };

                it.each([401, 403, 429])('should run once the identify returns %d', async (status) => {
                    await identifyWhileSelecting(() => Promise.resolve({ status }));

                    expect(sentMPIDs).toEqual([null]);
                });

                it('should run once the identify fails on the network after the SDK is initialized', async () => {
                    await identifyWhileSelecting(() => Promise.reject(new Error('offline')));

                    expect(sentMPIDs).toEqual([null]);
                });

                it.each([
                    ['HTTP 401', () => Promise.resolve({ status: 401 }), ['invokeCallback', 'processMessageQueue']],
                    ['network error', () => Promise.reject(new Error('offline')), ['invokeCallback', 'processQueueOnIdentityFailure', 'processMessageQueue']],
                ])('should invoke the identity callback before draining queues on %s', async (_label, responseFactory, expectedOrder) => {
                    const callOrder: string[] = [];
                    const processQueueSpy = jest
                        .spyOn(roktManager, 'processMessageQueue')
                        .mockImplementation(() => {
                            callOrder.push('processMessageQueue');
                        });
                    const processFailureQueueMock = jest.fn(() => {
                        callOrder.push('processQueueOnIdentityFailure');
                    });
                    const invokeCallbackMock = jest.fn(() => {
                        callOrder.push('invokeCallback');
                    });
                    const store = {
                        ...roktManager['store'],
                        devToken: 'test_key',
                        SDKConfig: { identityUrl: '' },
                        identityCallInFlight: false,
                        isInitialized: false,
                    } as unknown as IStore;
                    const client = new IdentityAPIClient(({
                        Logger: { verbose: jest.fn(), error: jest.fn(), isVerbose: () => false },
                        _Helpers: { createServiceUrl: () => urls.identify, invokeCallback: invokeCallbackMock },
                        _Store: store,
                        _RoktManager: roktManager,
                        _ErrorReportingDispatcher: { report: jest.fn() },
                        processQueueOnIdentityFailure: processFailureQueueMock,
                        captureTiming: jest.fn(),
                    } as unknown) as IMParticleWebSDKInstance);

                    global.fetch = jest.fn(() => responseFactory()) as jest.Mock;
                    await client.sendIdentityRequest(
                        { known_identities: {} } as unknown as IIdentityAPIRequestData,
                        'identify',
                        jest.fn(),
                        { userIdentities: {} },
                        jest.fn(),
                        null,
                        {}
                    );

                    expect(callOrder).toEqual(expectedOrder);
                    processQueueSpy.mockRestore();
                });

                it('should clear an expired first-MPID timeout before invokeCallback so a retry identify gets a fresh wait', async () => {
                    jest.useFakeTimers();
                    try {
                        let respondFirst: () => void;
                        global.fetch = jest.fn(
                            () =>
                                new Promise((resolve) => {
                                    respondFirst = () => resolve({ status: 401 });
                                })
                        ) as jest.Mock;

                        const store = roktManager['store'];
                        let retrySelection: Promise<unknown> | undefined;
                        const client = new IdentityAPIClient(({
                            Logger: { verbose: jest.fn(), error: jest.fn(), isVerbose: () => false },
                            _Helpers: {
                                createServiceUrl: () => urls.identify,
                                invokeCallback: jest.fn(() => {
                                    // Simulate failure callback starting a retry identify and queuing a fresh placement.
                                    store.identityCallInFlight = true;
                                    retrySelection = roktManager.selectPlacements({ attributes: {} });
                                }),
                            },
                            _Store: store,
                            _RoktManager: roktManager,
                            _ErrorReportingDispatcher: { report: jest.fn() },
                            captureTiming: jest.fn(),
                        } as unknown) as IMParticleWebSDKInstance);

                        const firstRequest = client.sendIdentityRequest(
                            { known_identities: {} } as unknown as IIdentityAPIRequestData,
                            'identify',
                            jest.fn(),
                            { userIdentities: {} },
                            jest.fn(),
                            null,
                            {}
                        );
                        const firstSelection = roktManager.selectPlacements({ attributes: {} });
                        await Promise.resolve();

                        jest.advanceTimersByTime(3000);
                        await firstSelection;
                        expect(kit.selectPlacements).toHaveBeenCalledTimes(1);

                        respondFirst!();
                        await firstRequest;
                        await Promise.resolve();

                        // The fresh placement started during the retry must still be waiting, not bypassing.
                        expect(kit.selectPlacements).toHaveBeenCalledTimes(1);
                        expect(roktManager['messageQueue'].size).toBe(1);

                        storedMPID = newMPID;
                        store.identityCallInFlight = false;
                        roktManager.onIdentityComplete();
                        await retrySelection;

                        expect(kit.selectPlacements).toHaveBeenCalledTimes(2);
                        expect(sentMPIDs).toEqual([null, newMPID]);
                    } finally {
                        jest.useRealTimers();
                    }
                });
            });
        });

        it('should log nothing about identity when no identity request is in flight', async () => {
            const kit: Partial<IRoktKit> = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                selectPlacements: jest.fn().mockResolvedValue({}),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
            };

            roktManager.kit = kit as IRoktKit;
            roktManager['placementAttributesMapping'] = [];
            roktManager['identityService'] = {
                getCurrentUser: jest.fn().mockReturnValue({
                    getUserIdentities: () => ({ userIdentities: {} }),
                    setUserAttributes: jest.fn()
                }),
                identify: jest.fn()
            } as unknown as SDKIdentityApi;
            const log = jest.fn();
            roktManager['loggingService'] = { log };

            await roktManager.selectPlacements({ attributes: {} });

            expect(kit.selectPlacements).toHaveBeenCalledTimes(1);
            expect(log).not.toHaveBeenCalled();
        });

        it('should set filters.filteredUser with the current user at call time when identify is fired in background', async () => {
            const anonymousUser = {
                getMPID: () => 'anonymous-mpid',
                getUserIdentities: () => ({
                    userIdentities: {}
                }),
                setUserAttributes: jest.fn()
            } as unknown as IMParticleUser;

            const kit: Partial<IRoktKit> = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                selectPlacements: jest.fn().mockResolvedValue({}),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
            };

            roktManager.kit = kit as IRoktKit;
            roktManager['placementAttributesMapping'] = [];
            
            // Start with anonymous user (no email)
            roktManager.filters.filteredUser = anonymousUser;

            const mockIdentity = {
                getCurrentUser: jest.fn().mockReturnValue(anonymousUser),
                identify: jest.fn().mockImplementation((data, callback) => {
                    // Simulate identify completing in background
                    callback();
                })
            } as unknown as SDKIdentityApi;

            roktManager['identityService'] = mockIdentity;

            const options: IRoktSelectPlacementsOptions = {
                attributes: {
                    email: 'user@example.com'
                }
            };

            await roktManager.selectPlacements(options);

            // Verify identify was fired
            expect(mockIdentity.identify).toHaveBeenCalledWith({
                userIdentities: {
                    email: 'user@example.com'
                }
            }, expect.any(Function));

            // filters.filteredUser reflects the user at call time (before identify completes)
            expect(roktManager.filters.filteredUser).toBe(anonymousUser);
            expect(roktManager.filters.filteredUser?.getMPID()).toBe('anonymous-mpid');

            // Verify kit was still called
            expect(kit.selectPlacements).toHaveBeenCalled();
        });

        it('should use the switched user MPID and hashed email when cached identify completes synchronously', async () => {
            const previousUser = {
                getMPID: () => 'previous-mpid',
                getUserIdentities: () => ({
                    userIdentities: {
                        email: 'previous@example.com',
                        other: 'previous-email-sha256',
                    },
                }),
                setUserAttributes: jest.fn(),
            } as unknown as IMParticleUser;

            const switchedUser = {
                getMPID: () => 'switched-mpid',
                getUserIdentities: () => ({
                    userIdentities: {
                        email: 'switched@example.com',
                        other: 'switched-email-sha256',
                    },
                }),
                setUserAttributes: jest.fn(),
            } as unknown as IMParticleUser;

            let activeUser: IMParticleUser = previousUser;
            let selectedMpid: string | null = null;

            const kit: Partial<IRoktKit> = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                selectPlacements: jest.fn().mockImplementation(() => {
                    selectedMpid = roktManager.filters.filteredUser
                        ? roktManager.filters.filteredUser.getMPID()
                        : null;
                    return Promise.resolve({});
                }),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
            };

            roktManager.kit = kit as IRoktKit;
            roktManager['placementAttributesMapping'] = [];
            roktManager['mappedEmailShaIdentityType'] = 'other';
            roktManager.filters.filteredUser = previousUser;
            const createFilteredUser = jest.fn((mpid: string) =>
                mpid === 'switched-mpid' ? switchedUser : previousUser
            );
            roktManager['createFilteredUser'] = createFilteredUser;

            const mockIdentity = {
                getCurrentUser: jest.fn(() => activeUser),
                identify: jest.fn().mockImplementation((_data, callback) => {
                    activeUser = switchedUser;
                    roktManager._onIdentityComplete(true, false);
                    if (callback) {
                        callback({ httpCode: 200, getUser: () => switchedUser });
                    }
                }),
            } as unknown as SDKIdentityApi;

            roktManager['identityService'] = mockIdentity;

            await roktManager.selectPlacements({
                attributes: {
                    email: 'switched@example.com',
                },
            });

            expect(createFilteredUser).toHaveBeenCalledWith('switched-mpid');
            expect(selectedMpid).toBe('switched-mpid');
            expect(roktManager.filters.filteredUser).toBe(switchedUser);
            expect(kit.selectPlacements).toHaveBeenCalledWith(
                expect.objectContaining({
                    attributes: expect.objectContaining({
                        email: 'switched@example.com',
                        emailsha256: 'switched-email-sha256',
                    }),
                })
            );
        });

        it('should not propagate the previous profile hashed email when cached identify switches to a profile without one', async () => {
            const previousUser = {
                getMPID: () => 'previous-mpid',
                getUserIdentities: () => ({
                    userIdentities: {
                        email: 'previous@example.com',
                        other: 'previous-email-sha256',
                    },
                }),
                setUserAttributes: jest.fn(),
            } as unknown as IMParticleUser;

            const switchedUser = {
                getMPID: () => 'switched-mpid',
                getUserIdentities: () => ({
                    userIdentities: {
                        email: 'switched@example.com',
                    },
                }),
                setUserAttributes: jest.fn(),
            } as unknown as IMParticleUser;

            let activeUser: IMParticleUser = previousUser;
            let selectedMpid: string | null = null;

            const kit: Partial<IRoktKit> = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                selectPlacements: jest.fn().mockImplementation(() => {
                    selectedMpid = roktManager.filters.filteredUser
                        ? roktManager.filters.filteredUser.getMPID()
                        : null;
                    return Promise.resolve({});
                }),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
            };

            roktManager.kit = kit as IRoktKit;
            roktManager['placementAttributesMapping'] = [];
            roktManager['mappedEmailShaIdentityType'] = 'other';
            roktManager.filters.filteredUser = previousUser;
            const createFilteredUser = jest.fn((mpid: string) =>
                mpid === 'switched-mpid' ? switchedUser : previousUser
            );
            roktManager['createFilteredUser'] = createFilteredUser;

            const mockIdentity = {
                getCurrentUser: jest.fn(() => activeUser),
                identify: jest.fn().mockImplementation((_data, callback) => {
                    activeUser = switchedUser;
                    roktManager._onIdentityComplete(true, false);
                    if (callback) {
                        callback({ httpCode: 200, getUser: () => switchedUser });
                    }
                }),
            } as unknown as SDKIdentityApi;

            roktManager['identityService'] = mockIdentity;

            await roktManager.selectPlacements({
                attributes: {
                    email: 'switched@example.com',
                },
            });

            expect(createFilteredUser).toHaveBeenCalledWith('switched-mpid');
            expect(selectedMpid).toBe('switched-mpid');
            expect(roktManager.filters.filteredUser).toBe(switchedUser);
            const sentOptions = (kit.selectPlacements as jest.Mock).mock.calls[0][0];
            expect(sentOptions.attributes.email).toBe('switched@example.com');
            expect(sentOptions.attributes.emailsha256).toBeUndefined();
        });

        describe("when the Rokt connection's filters or the data plan exclude identities", () => {
            const storedCustomerId = 'customer-1';
            const storedEmail = 'stored@example.com';
            const storedHashedEmail = 'stored-email-sha256';
            const dataPlanAllowingOnlyCustomerId = ({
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
                                                properties: { customerid: {} },
                                            },
                                        },
                                    },
                                ],
                            },
                        },
                    },
                },
            } as unknown) as KitBlockerDataPlan;

            let storedIdentities: Dictionary<string>;
            let currentUserIdentities: Dictionary<string>;
            let identityService: SDKIdentityApi;
            let kit: Partial<IRoktKit>;

            const sentAttributes = () => (kit.selectPlacements as jest.Mock).mock.calls[0][0].attributes;
            const kitUserIdentities = () => roktManager.filters.filteredUser.getUserIdentities().userIdentities;
            const verboseLogs = () =>
                (mockMPInstance.Logger.verbose as jest.Mock).mock.calls.map(([message]) => message).join('\n');

            const initWithFilters = (userIdentityFilters: number[], dataPlan?: KitBlockerDataPlan) => {
                const mpInstance = ({
                    _Store: {
                        getUserIdentities: () => storedIdentities,
                        getUserAttributes: () => ({}),
                    },
                    Logger: mockMPInstance.Logger,
                } as unknown) as IMParticleWebSDKInstance;
                mpInstance._Helpers = new Helpers(mpInstance);
                const kitBlocker = dataPlan ? new KitBlocker(dataPlan, mpInstance) : undefined;

                roktManager.init(
                    ({
                        userIdentityFilters,
                        userAttributeFilters: [],
                        settings: { hashedEmailUserIdentityType: 'Other5' },
                    } as unknown) as IKitConfigs,
                    {} as IMParticleUser,
                    identityService,
                    mockMPInstance._Store,
                    mockMPInstance.Logger,
                    undefined,
                    undefined,
                    undefined,
                    undefined,
                    undefined,
                    (mpid) =>
                        (filteredMparticleUser(
                            mpid,
                            { userAttributeFilters: [], userIdentityFilters },
                            mpInstance,
                            kitBlocker
                        ) as unknown) as IMParticleUser
                );
                roktManager.kit = kit as IRoktKit;
            };

            beforeEach(() => {
                storedIdentities = {
                    [IdentityType.CustomerId]: storedCustomerId,
                    [IdentityType.Email]: storedEmail,
                    [IdentityType.Other5]: storedHashedEmail,
                };
                currentUserIdentities = {
                    customerid: storedCustomerId,
                    email: storedEmail,
                    other5: storedHashedEmail,
                };
                identityService = ({
                    getCurrentUser: jest.fn(() => ({
                        getMPID: () => testMPID,
                        getUserIdentities: () => ({ userIdentities: currentUserIdentities }),
                        setUserAttributes: jest.fn(),
                    })),
                    identify: jest.fn(),
                } as unknown) as SDKIdentityApi;
                kit = {
                    launcher: {
                        selectPlacements: jest.fn(),
                        hashAttributes: jest.fn(),
                        use: jest.fn(),
                    },
                    selectPlacements: jest.fn().mockResolvedValue({}),
                    hashAttributes: jest.fn(),
                    setExtensionData: jest.fn(),
                };
            });

            it("should leave identities filtered on the Rokt connection out of the kit's user and the enriched attributes", async () => {
                initWithFilters([IdentityType.Email, IdentityType.Other5]);

                await roktManager.selectPlacements({ attributes: {} });

                expect(sentAttributes()).not.toHaveProperty('email');
                expect(sentAttributes()).not.toHaveProperty('emailsha256');
                expect(kitUserIdentities()).toEqual({ customerid: storedCustomerId });
            });

            it("should leave identities the data plan blocks out of the kit's user and the enriched attributes", async () => {
                initWithFilters([], dataPlanAllowingOnlyCustomerId);

                await roktManager.selectPlacements({ attributes: {} });

                expect(sentAttributes()).not.toHaveProperty('email');
                expect(sentAttributes()).not.toHaveProperty('emailsha256');
                expect(kitUserIdentities()).toEqual({ customerid: storedCustomerId });
            });

            it('should log the type of each identity the connection filters, never its value', async () => {
                initWithFilters([IdentityType.Email, IdentityType.Other5]);

                await roktManager.selectPlacements({ attributes: {} });

                expect(verboseLogs()).toContain('did not add the email user identity');
                expect(verboseLogs()).toContain('did not add the other5 user identity');
                expect(verboseLogs()).not.toContain(storedEmail);
                expect(verboseLogs()).not.toContain(storedHashedEmail);
            });

            it("should add no identity and keep the startup user for the kit when init gets no filtered user builder", async () => {
                const startupUser = {} as IMParticleUser;
                roktManager.init(
                    ({ userAttributeFilters: [], settings: { hashedEmailUserIdentityType: 'Other5' } } as unknown) as IKitConfigs,
                    startupUser,
                    identityService,
                    mockMPInstance._Store,
                    mockMPInstance.Logger
                );
                roktManager.kit = kit as IRoktKit;

                await roktManager.selectPlacements({ attributes: {} });

                expect(sentAttributes()).not.toHaveProperty('email');
                expect(sentAttributes()).not.toHaveProperty('emailsha256');
                expect(roktManager.filters.filteredUser).toBe(startupUser);
            });

            it("should pass the partner's own attributes through and identify with every identity", async () => {
                const passedAttributes = {
                    email: 'partner@example.com',
                    emailsha256: 'partner-email-sha256',
                };
                initWithFilters([IdentityType.CustomerId, IdentityType.Email, IdentityType.Other5]);

                await roktManager.selectPlacements({ attributes: passedAttributes });

                expect(sentAttributes()).toEqual(passedAttributes);
                expect(identityService.identify).toHaveBeenCalledWith(
                    {
                        userIdentities: {
                            customerid: storedCustomerId,
                            email: passedAttributes.email,
                            other5: passedAttributes.emailsha256,
                        },
                    },
                    expect.any(Function)
                );
            });
        });

        describe('user attributes when the passed email starts an identify', () => {
            type IdentifyCallback = (result?: unknown) => void;

            const currentEmail = 'current@example.com';
            const passedEmail = 'passed@example.com';
            const passedAttributes = {
                email: passedEmail,
                firstname: 'Jane',
                interests: ['books', 'music'],
                sandbox: true,
            };
            const expectedUserAttributes = {
                email: passedEmail,
                firstname: 'Jane',
                interests: JSON.stringify(['books', 'music']),
            };
            const expectedLauncherOptions = JSON.stringify([{ attributes: passedAttributes }]);
            const unresolvedIdentityWarning =
                'selectPlacements attributes were not set because identify did not resolve to a user with the passed email or hashed email.';
            const noUserWarning = 'selectPlacements attributes were not set because there is no user to set them on.';

            let kit: Partial<IRoktKit>;
            let identify: jest.Mock;
            let completeIdentify: IdentifyCallback;

            const createUser = (mpid: string, userIdentities: Record<string, string>) =>
                ({
                    getMPID: () => mpid,
                    getUserIdentities: () => ({ userIdentities }),
                    setUserAttributes: jest.fn(),
                } as unknown as IMParticleUser);

            const identifyResult = (httpCode: number, user: IMParticleUser | null) => ({
                httpCode,
                getUser: () => user,
            });

            const useIdentityService = (currentUser: IMParticleUser) => {
                identify = jest.fn((_identityApiData, callback: IdentifyCallback) => {
                    completeIdentify = callback;
                });
                roktManager['identityService'] = {
                    getCurrentUser: jest.fn().mockReturnValue(currentUser),
                    identify,
                } as unknown as SDKIdentityApi;
            };

            const writesByMPID = (...users: IMParticleUser[]) => {
                const writes: Record<string, unknown[]> = {};
                users.forEach((user) => {
                    (user.setUserAttributes as jest.Mock).mock.calls.forEach(([attributes]) => {
                        writes[user.getMPID()] = [...(writes[user.getMPID()] || []), attributes];
                    });
                });
                return writes;
            };

            const launcherOptions = () =>
                JSON.stringify((kit.selectPlacements as jest.Mock).mock.calls.map(([options]) => options));

            beforeEach(() => {
                kit = {
                    launcher: {
                        selectPlacements: jest.fn(),
                        hashAttributes: jest.fn(),
                        use: jest.fn(),
                    },
                    selectPlacements: jest.fn().mockResolvedValue({}),
                    hashAttributes: jest.fn(),
                    setExtensionData: jest.fn(),
                    use: jest.fn(),
                    onShoppableAdsReady: jest.fn(),
                };
                roktManager.kit = kit as IRoktKit;
                roktManager['placementAttributesMapping'] = [];
                allowEveryIdentity(roktManager);
            });

            it('writes them to the user identify resolves to, not to the current user', async () => {
                const currentUser = createUser('current-mpid', { email: currentEmail });
                const resolvedUser = createUser('resolved-mpid', { email: passedEmail });
                useIdentityService(currentUser);

                const selection = roktManager.selectPlacements({ attributes: passedAttributes });

                expect(launcherOptions()).toBe(expectedLauncherOptions);
                expect(writesByMPID(currentUser, resolvedUser), 'nothing is written before identify completes').toEqual({});

                completeIdentify(identifyResult(200, resolvedUser));
                await selection;

                expect(writesByMPID(currentUser, resolvedUser)).toEqual({
                    'resolved-mpid': [expectedUserAttributes],
                });
                expect(launcherOptions()).toBe(expectedLauncherOptions);
            });

            it('writes the values they had when selectPlacements was called', async () => {
                const currentUser = createUser('current-mpid', { email: currentEmail });
                const resolvedUser = createUser('resolved-mpid', { email: passedEmail });
                const interests = ['books'];
                useIdentityService(currentUser);

                const selection = roktManager.selectPlacements({ attributes: { email: passedEmail, interests } });
                interests.push('music');
                completeIdentify(identifyResult(200, resolvedUser));
                await selection;

                expect(writesByMPID(resolvedUser)).toEqual({
                    'resolved-mpid': [{ email: passedEmail, interests: JSON.stringify(['books']) }],
                });
            });

            it('keeps paypalpayerid off the user identify resolves to and sends it to the kit', async () => {
                const currentUser = createUser('current-mpid', { email: currentEmail });
                const resolvedUser = createUser('resolved-mpid', { email: passedEmail });
                useIdentityService(currentUser);

                const selection = roktManager.selectPlacements({
                    attributes: { ...passedAttributes, paypalpayerid: 'PAYERID123' },
                });
                completeIdentify(identifyResult(200, resolvedUser));
                await selection;

                expect(writesByMPID(currentUser, resolvedUser)).toEqual({
                    'resolved-mpid': [expectedUserAttributes],
                });
                expect((kit.selectPlacements as jest.Mock).mock.calls[0][0].attributes).toMatchObject({
                    paypalpayerid: 'PAYERID123',
                });
            });

            it('writes them to the same MPID once identify completes when an anonymous user gains a first email', async () => {
                const anonymousUser = createUser('anonymous-mpid', {});
                const identifiedUser = createUser('anonymous-mpid', { email: passedEmail });
                useIdentityService(anonymousUser);

                const selection = roktManager.selectPlacements({ attributes: passedAttributes });

                expect(identify).toHaveBeenCalledTimes(1);
                expect(writesByMPID(anonymousUser, identifiedUser), 'nothing is written before identify completes').toEqual({});

                completeIdentify(identifyResult(200, identifiedUser));
                await selection;

                expect(writesByMPID(anonymousUser, identifiedUser)).toEqual({
                    'anonymous-mpid': [expectedUserAttributes],
                });
                expect(launcherOptions()).toBe(expectedLauncherOptions);
            });

            it.each([202, 400, -1])(
                'does not write them when identify completes with code %s and the current user keeps a different email',
                async (httpCode) => {
                    const currentUser = createUser('current-mpid', { email: currentEmail });
                    useIdentityService(currentUser);

                    const selection = roktManager.selectPlacements({ attributes: passedAttributes });
                    completeIdentify(identifyResult(httpCode, currentUser));
                    await selection;

                    expect(writesByMPID(currentUser)).toEqual({});
                    expect(mockMPInstance.Logger.warning).toHaveBeenCalledWith(unresolvedIdentityWarning);
                    expect(launcherOptions()).toBe(expectedLauncherOptions);
                }
            );

            it('writes them to an anonymous current user when identify fails', async () => {
                const anonymousUser = createUser('anonymous-mpid', {});
                useIdentityService(anonymousUser);

                const selection = roktManager.selectPlacements({ attributes: passedAttributes });
                completeIdentify(identifyResult(-1, anonymousUser));
                await selection;

                expect(writesByMPID(anonymousUser)).toEqual({
                    'anonymous-mpid': [expectedUserAttributes],
                });
                expect(mockMPInstance.Logger.warning).not.toHaveBeenCalledWith(unresolvedIdentityWarning);
                expect(launcherOptions()).toBe(expectedLauncherOptions);
            });

            it('does not write them when identify throws and the current user has a different email', async () => {
                const currentUser = createUser('current-mpid', { email: currentEmail });
                useIdentityService(currentUser);
                identify.mockImplementation(() => {
                    throw new Error('identify unavailable');
                });

                await roktManager.selectPlacements({ attributes: passedAttributes });

                expect(mockMPInstance.Logger.error).toHaveBeenCalledWith(
                    'Background identify threw an error: identify unavailable'
                );
                expect(writesByMPID(currentUser)).toEqual({});
                expect(mockMPInstance.Logger.warning).toHaveBeenCalledWith(unresolvedIdentityWarning);
                expect(launcherOptions()).toBe(expectedLauncherOptions);
            });

            it('writes them to an anonymous current user when identify throws', async () => {
                const anonymousUser = createUser('anonymous-mpid', {});
                useIdentityService(anonymousUser);
                identify.mockImplementation(() => {
                    throw new Error('identify unavailable');
                });

                await roktManager.selectPlacements({ attributes: passedAttributes });

                expect(writesByMPID(anonymousUser)).toEqual({
                    'anonymous-mpid': [expectedUserAttributes],
                });
                expect(launcherOptions()).toBe(expectedLauncherOptions);
            });

            it.each([
                ['no result', undefined],
                ['a result without getUser', { httpCode: 200 }],
                ['a result whose user is null', identifyResult(200, null)],
            ])('does not write them when identify completes with %s', async (_description, result) => {
                const currentUser = createUser('current-mpid', { email: currentEmail });
                useIdentityService(currentUser);

                const selection = roktManager.selectPlacements({ attributes: passedAttributes });
                completeIdentify(result);
                await selection;

                expect(writesByMPID(currentUser)).toEqual({});
                expect(mockMPInstance.Logger.warning).toHaveBeenCalledWith(noUserWarning);
                expect(mockMPInstance.Logger.error).not.toHaveBeenCalledWith(
                    expect.stringContaining('Error setting user attributes')
                );
                expect(launcherOptions()).toBe(expectedLauncherOptions);
            });

            it('does not write them, and logs no error, when there is no current user and no passed email', () => {
                useIdentityService(null);

                void roktManager.selectPlacements({ attributes: { firstname: 'Jane' } });

                expect(identify).not.toHaveBeenCalled();
                expect(mockMPInstance.Logger.warning).toHaveBeenCalledWith(noUserWarning);
                expect(mockMPInstance.Logger.error).not.toHaveBeenCalledWith(
                    expect.stringContaining('Error setting user attributes')
                );
                expect(launcherOptions()).toBe(JSON.stringify([{ attributes: { firstname: 'Jane' } }]));
            });

            it('does not write them when the resolved user cannot report its identities', async () => {
                const currentUser = createUser('current-mpid', { email: currentEmail });
                const unreadableUser = {
                    getMPID: () => 'resolved-mpid',
                    getUserIdentities: () => {
                        throw new Error('identities unavailable');
                    },
                    setUserAttributes: jest.fn(),
                } as unknown as IMParticleUser;
                useIdentityService(currentUser);

                const selection = roktManager.selectPlacements({ attributes: passedAttributes });

                expect(() => completeIdentify(identifyResult(200, unreadableUser))).not.toThrow();
                await selection;

                expect(writesByMPID(currentUser, unreadableUser)).toEqual({});
                expect(mockMPInstance.Logger.error).toHaveBeenCalledWith(
                    'Error setting user attributes: Error: identities unavailable'
                );
                expect(launcherOptions()).toBe(expectedLauncherOptions);
            });

            it('writes those of a call made during the identify to the user current at call time', async () => {
                const currentUser = createUser('current-mpid', { email: currentEmail });
                const resolvedUser = createUser('resolved-mpid', { email: passedEmail });
                useIdentityService(currentUser);

                const selection = roktManager.selectPlacements({ attributes: passedAttributes });
                roktManager['store'].identityCallInFlight = true;
                await roktManager.selectPlacements({ attributes: { firstname: 'Janet' } });

                expect(writesByMPID(currentUser, resolvedUser), 'the second call does not wait for the identify').toEqual({
                    'current-mpid': [{ firstname: 'Janet' }],
                });
                expect(launcherOptions()).toBe(
                    JSON.stringify([
                        { attributes: passedAttributes },
                        { attributes: { firstname: 'Janet', email: currentEmail } },
                    ])
                );

                roktManager['store'].identityCallInFlight = false;
                completeIdentify(identifyResult(200, resolvedUser));
                await selection;

                expect(writesByMPID(currentUser, resolvedUser)).toEqual({
                    'current-mpid': [{ firstname: 'Janet' }],
                    'resolved-mpid': [expectedUserAttributes],
                });
            });

            it('does not write them when another identify in flight refuses the one the passed email starts', async () => {
                const currentUser = createUser('current-mpid', { email: currentEmail });
                useIdentityService(currentUser);
                roktManager['store'].identityCallInFlight = true;

                const selection = roktManager.selectPlacements({ attributes: passedAttributes });
                await selection;
                expect(identify).not.toHaveBeenCalled();

                roktManager['store'].identityCallInFlight = false;
                roktManager._onIdentityComplete(true, false);
                roktManager.processMessageQueue();
                await new Promise(resolve => setTimeout(resolve, 0));

                expect(identify).toHaveBeenCalledTimes(1);
                completeIdentify(identifyResult(-2, currentUser));

                expect(writesByMPID(currentUser)).toEqual({});
                expect(mockMPInstance.Logger.warning).toHaveBeenCalledWith(unresolvedIdentityWarning);
                expect(launcherOptions()).toBe(expectedLauncherOptions);
            });

            it('applies the same rule to a hashed email', async () => {
                roktManager['mappedEmailShaIdentityType'] = 'other5';
                const hashedAttributes = { email: passedEmail, emailsha256: 'passed-hash', firstname: 'Jane' };
                const currentUser = createUser('current-mpid', { email: passedEmail, other5: 'current-hash' });
                const resolvedUser = createUser('resolved-mpid', { email: passedEmail, other5: 'passed-hash' });

                useIdentityService(currentUser);
                const failedSelection = roktManager.selectPlacements({ attributes: hashedAttributes });
                completeIdentify(identifyResult(-1, currentUser));
                await failedSelection;

                useIdentityService(currentUser);
                const resolvedSelection = roktManager.selectPlacements({ attributes: hashedAttributes });
                completeIdentify(identifyResult(200, resolvedUser));
                await resolvedSelection;

                expect(identify).toHaveBeenCalledWith(
                    { userIdentities: { email: passedEmail, other5: 'passed-hash' } },
                    expect.any(Function)
                );
                expect(writesByMPID(currentUser, resolvedUser)).toEqual({
                    'resolved-mpid': [hashedAttributes],
                });
                expect(mockMPInstance.Logger.warning).toHaveBeenCalledWith(unresolvedIdentityWarning);
                expect(launcherOptions()).toBe(
                    JSON.stringify([{ attributes: hashedAttributes }, { attributes: hashedAttributes }])
                );
            });

            it.each([
                [
                    'matches the current email',
                    { email: currentEmail, firstname: 'Jane' },
                    { email: currentEmail, firstname: 'Jane' },
                    { email: currentEmail, firstname: 'Jane' },
                ],
                [
                    'is empty',
                    { email: '', firstname: 'Jane' },
                    { email: '', firstname: 'Jane' },
                    { email: currentEmail, firstname: 'Jane' },
                ],
                [
                    'is null',
                    { email: null, firstname: 'Jane' },
                    { email: null, firstname: 'Jane' },
                    { email: currentEmail, firstname: 'Jane' },
                ],
                [
                    'is absent',
                    { firstname: 'Jane' },
                    { firstname: 'Jane' },
                    { firstname: 'Jane', email: currentEmail },
                ],
            ])(
                'writes them to the current user synchronously when the passed email %s',
                (_description, attributes, userAttributes, launcherAttributes) => {
                    const currentUser = createUser('current-mpid', { email: currentEmail });
                    useIdentityService(currentUser);

                    void roktManager.selectPlacements({ attributes });

                    expect(identify).not.toHaveBeenCalled();
                    expect(writesByMPID(currentUser)).toEqual({ 'current-mpid': [userAttributes] });
                    expect(launcherOptions()).toBe(JSON.stringify([{ attributes: launcherAttributes }]));
                }
            );

            it('drops empty values for protected privacy and sandbox keys without blocking regular empty attributes or boolean sandbox', () => {
                const currentUser = createUser('current-mpid', { email: currentEmail });
                useIdentityService(currentUser);

                void roktManager.selectPlacements({
                    attributes: {
                        firstname: '',
                        noFunctional: '',
                        NOTARGETING: '',
                        doNotShareOrSell: '',
                        gpcEnabled: '',
                        SANDBOX: '',
                    },
                });
                void roktManager.selectPlacements({
                    attributes: {
                        sandbox: false,
                        firstname: 'Jane',
                    },
                });

                expect(identify).not.toHaveBeenCalled();
                expect(writesByMPID(currentUser)).toEqual({
                    'current-mpid': [{ firstname: '' }, { firstname: 'Jane' }],
                });
                expect(launcherOptions()).toBe(
                    JSON.stringify([
                        { attributes: { firstname: '', email: currentEmail } },
                        { attributes: { sandbox: false, firstname: 'Jane', email: currentEmail } },
                    ])
                );
            });

            it('clears an ordinary saved attribute on blank selectPlacements while preserving a protected key across the core write and active forwarder', () => {
                const kitUserAttributes: Record<string, unknown> = {};
                const sentToLauncher: Array<Record<string, unknown>> = [];
                const forwarderSetUserAttribute = jest.fn((key: string, value: unknown) => {
                    kitUserAttributes[key] = value;
                });
                const currentUser = createUser('current-mpid', { email: currentEmail });
                (currentUser.setUserAttributes as jest.Mock).mockImplementation((attrs: Record<string, unknown>) => {
                    for (const key of Object.keys(attrs)) {
                        forwarderSetUserAttribute(key, attrs[key]);
                    }
                });
                useIdentityService(currentUser);
                const prevKit = roktManager.kit;
                roktManager.kit = {
                    ...prevKit,
                    selectPlacements: jest.fn((opts: IRoktSelectPlacementsOptions) => {
                        const incoming = opts.attributes || {};
                        const merged: Record<string, unknown> = { ...kitUserAttributes, ...incoming };
                        sentToLauncher.push(merged);
                        return Promise.resolve({} as IRoktSelection);
                    }),
                } as IRoktKit;

                try {
                    void roktManager.selectPlacements({ attributes: { tier: 'gold', noTargeting: true } });
                    void roktManager.selectPlacements({ attributes: { tier: '', noTargeting: '' } });
                    void roktManager.selectPlacements({ attributes: {} });

                    expect(forwarderSetUserAttribute).toHaveBeenCalledWith('tier', 'gold');
                    expect(forwarderSetUserAttribute).toHaveBeenCalledWith('tier', '');
                    expect(forwarderSetUserAttribute).toHaveBeenCalledWith('noTargeting', true);
                    expect(forwarderSetUserAttribute).not.toHaveBeenCalledWith('noTargeting', '');
                    expect(kitUserAttributes.tier).toBe('');
                    expect(kitUserAttributes.noTargeting).toBe(true);
                    expect(sentToLauncher[0].tier).toBe('gold');
                    expect(sentToLauncher[0].noTargeting).toBe(true);
                    expect(sentToLauncher[1].tier).toBe('');
                    expect(sentToLauncher[1].noTargeting).toBe(true);
                    expect(sentToLauncher[2].tier).toBe('');
                    expect(sentToLauncher[2].noTargeting).toBe(true);
                } finally {
                    roktManager.kit = prevKit;
                }
            });

            it('writes empty strings to the profile for kit-kept cart and ordinary attributes while skipping protected keys', () => {
                const currentUser = createUser('current-mpid', { email: currentEmail });
                useIdentityService(currentUser);
                const prevKit = roktManager.kit;
                roktManager.kit = {
                    ...prevKit,
                    isProfileKeptAttribute: (key: string) => key.toLowerCase() === 'cartitems',
                } as unknown as IRoktKit;

                try {
                    void roktManager.selectPlacements({
                        attributes: {
                            cartItems: '',
                            tier: '',
                            noFunctional: '',
                        },
                    });

                    expect(writesByMPID(currentUser)).toEqual({
                        'current-mpid': [{ cartItems: '', tier: '' }],
                    });
                } finally {
                    roktManager.kit = prevKit;
                }
            });

            it('keeps an earlier mapped protected value when a later alias maps a blank to sandbox, and drops blanks mapped from a protected source key', () => {
                const currentUser = createUser('current-mpid', { email: currentEmail });
                useIdentityService(currentUser);
                const prevMapping = roktManager['placementAttributesMapping'];
                roktManager['placementAttributesMapping'] = [
                    { jsmap: null, map: 'sb1', maptype: 'UserAttributeClass.Name', value: 'sandbox' },
                    { jsmap: null, map: 'sb2', maptype: 'UserAttributeClass.Name', value: 'sandbox' },
                    { jsmap: null, map: 'noTargeting', maptype: 'UserAttributeClass.Name', value: 'custom_opt_out' },
                ];

                try {
                    void roktManager.selectPlacements({
                        attributes: {
                            sb1: true,
                            sb2: '',
                            noTargeting: '',
                        },
                    });

                    expect(writesByMPID(currentUser)).toEqual({
                        'current-mpid': [{}],
                    });
                    expect(launcherOptions()).toBe(
                        JSON.stringify([{ attributes: { sandbox: true, email: currentEmail } }])
                    );
                } finally {
                    roktManager['placementAttributesMapping'] = prevMapping;
                }
            });

            it('ignores a protected blank alias before selecting the winning profile alias while keeping ordinary blank precedence and order/payment exclusions', () => {
                const storedProfile: Record<string, unknown> = { noTargeting: false };
                const currentUser = createUser('current-mpid', { email: currentEmail });
                (currentUser.setUserAttributes as jest.Mock).mockImplementation((attrs: Record<string, unknown>) => {
                    Object.assign(storedProfile, attrs);
                });
                useIdentityService(currentUser);
                const prevMapping = roktManager['placementAttributesMapping'];
                roktManager['placementAttributesMapping'] = [
                    { jsmap: null, map: 'opt1', maptype: 'UserAttributeClass.Name', value: 'noTargeting' },
                    { jsmap: null, map: 'opt2', maptype: 'UserAttributeClass.Name', value: 'noTargeting' },
                    { jsmap: null, map: 't1', maptype: 'UserAttributeClass.Name', value: 'tier' },
                    { jsmap: null, map: 't2', maptype: 'UserAttributeClass.Name', value: 'tier' },
                    { jsmap: null, map: 'p1', maptype: 'UserAttributeClass.Name', value: 'plan' },
                    { jsmap: null, map: 'orderId', maptype: 'UserAttributeClass.Name', value: 'plan' },
                ];

                try {
                    void roktManager.selectPlacements({
                        attributes: {
                            opt1: true,
                            opt2: '',
                            t1: 'gold',
                            t2: '',
                            p1: 'pro',
                            orderId: 'ord-1',
                        },
                    });

                    expect(storedProfile).toEqual({ noTargeting: true, tier: '' });
                    const reloadedCache = removeCarryDeniedAttributes(
                        storedProfile,
                        getPerCallMappedNames(roktManager['placementAttributesMapping'])
                    );
                    expect(mergePlacementAttributes(reloadedCache, {})).toEqual({
                        noTargeting: true,
                        tier: '',
                    });
                    expect(launcherOptions()).toBe(
                        JSON.stringify([
                            {
                                attributes: {
                                    noTargeting: true,
                                    tier: '',
                                    plan: 'ord-1',
                                    email: currentEmail,
                                },
                            },
                        ])
                    );
                } finally {
                    roktManager['placementAttributesMapping'] = prevMapping;
                }
            });

            it("characterisation: the background identify keeps the current user's other identities alongside the passed email", () => {
                const currentUser = createUser('current-mpid', {
                    email: currentEmail,
                    customerid: 'customer-1',
                });
                useIdentityService(currentUser);

                void roktManager.selectPlacements({ attributes: passedAttributes });

                expect(identify).toHaveBeenCalledWith(
                    { userIdentities: { email: passedEmail, customerid: 'customer-1' } },
                    expect.any(Function)
                );
            });
        });

        it('should log developer passed attributes via verbose logger', async () => {
            (mockMPInstance.Logger.isVerbose as jest.Mock).mockReturnValue(true);

            const kit: Partial<IRoktKit> = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                hashAttributes: jest.fn(),
                selectPlacements: jest.fn().mockResolvedValue({}),
                setExtensionData: jest.fn(),
                use: jest.fn(),
                onShoppableAdsReady: jest.fn(),
            };

            roktManager.kit = kit as IRoktKit;

            const mockIdentity = {
                getCurrentUser: jest.fn().mockReturnValue({
                    getUserIdentities: () => ({
                        userIdentities: {
                            email: 'test@example.com'
                        }
                    }),
                    setUserAttributes: jest.fn()
                }),
                identify: jest.fn()
            } as unknown as SDKIdentityApi;

            roktManager['identityService'] = mockIdentity;

            const options: IRoktSelectPlacementsOptions = {
                attributes: {
                    email: 'test@example.com',
                    customAttr: 'value',
                }
            };

            await roktManager.selectPlacements(options);

            expect(mockMPInstance.Logger.verbose).toHaveBeenCalledWith(
                `mParticle.Rokt selectPlacements called with attributes:\n${JSON.stringify({ email: 'string', customAttr: 'string' }, null, 2)}`
            );
        });

        describe('passbackconversiontrackingid injection', () => {
            let kit: IRoktKit;

            beforeEach(() => {
                kit = {
                    launcher: {
                        selectPlacements: jest.fn().mockResolvedValue({ close: jest.fn(), getPlacements: jest.fn() }),
                        hashAttributes: jest.fn(),
                        use: jest.fn(),
                    },
                    filters: undefined,
                    filteredUser: undefined,
                    userAttributes: undefined,
                    selectPlacements: jest.fn().mockResolvedValue({ close: jest.fn(), getPlacements: jest.fn() }),
                    hashAttributes: jest.fn(),
                    setExtensionData: jest.fn(),
                    use: jest.fn(),
                    onShoppableAdsReady: jest.fn(),
                };

                roktManager.attachKit(kit);
                roktManager['store'].identityCallInFlight = false;
            });

            it('should inject passbackconversiontrackingid from IntegrationCapture when not provided by partner', async () => {
                roktManager['integrationCapture'] = {
                    capture: jest.fn(),
                    getClickIdsAsIntegrationAttributes: jest.fn().mockReturnValue({
                        1277: { passbackconversiontrackingid: 'rclid-from-capture' },
                    }),
                } as any;

                await roktManager.selectPlacements({
                    attributes: { email: 'user@example.com' },
                });

                expect(kit.selectPlacements).toHaveBeenCalledWith(
                    expect.objectContaining({
                        attributes: expect.objectContaining({
                            passbackconversiontrackingid: 'rclid-from-capture',
                        }),
                    }),
                );
            });

            it('should call capture() before reading to pick up late-arriving IDs', async () => {
                const mockCapture = jest.fn();
                roktManager['integrationCapture'] = {
                    capture: mockCapture,
                    getClickIdsAsIntegrationAttributes: jest.fn().mockReturnValue({
                        1277: { passbackconversiontrackingid: 'fresh-rclid' },
                    }),
                } as any;

                await roktManager.selectPlacements({
                    attributes: { email: 'user@example.com' },
                });

                expect(mockCapture).toHaveBeenCalled();
            });

            it('should not overwrite passbackconversiontrackingid when partner explicitly provides it', async () => {
                roktManager['integrationCapture'] = {
                    capture: jest.fn(),
                    getClickIdsAsIntegrationAttributes: jest.fn().mockReturnValue({
                        1277: { passbackconversiontrackingid: 'rclid-from-capture' },
                    }),
                } as any;

                await roktManager.selectPlacements({
                    attributes: {
                        email: 'user@example.com',
                        passbackconversiontrackingid: 'partner-provided-rclid',
                    },
                });

                expect(kit.selectPlacements).toHaveBeenCalledWith(
                    expect.objectContaining({
                        attributes: expect.objectContaining({
                            passbackconversiontrackingid: 'partner-provided-rclid',
                        }),
                    }),
                );
            });

            it('should not inject passbackconversiontrackingid when IntegrationCapture has no Rokt attributes', async () => {
                roktManager['integrationCapture'] = {
                    capture: jest.fn(),
                    getClickIdsAsIntegrationAttributes: jest.fn().mockReturnValue({}),
                } as any;

                await roktManager.selectPlacements({
                    attributes: { email: 'user@example.com' },
                });

                expect(kit.selectPlacements).toHaveBeenCalledWith(
                    expect.objectContaining({
                        attributes: expect.not.objectContaining({
                            passbackconversiontrackingid: expect.anything(),
                        }),
                    }),
                );
            });

            it('should not inject passbackconversiontrackingid when IntegrationCapture is not provided', async () => {
                roktManager['integrationCapture'] = undefined;

                await roktManager.selectPlacements({
                    attributes: { email: 'user@example.com' },
                });

                expect(kit.selectPlacements).toHaveBeenCalledWith(
                    expect.objectContaining({
                        attributes: expect.not.objectContaining({
                            passbackconversiontrackingid: expect.anything(),
                        }),
                    }),
                );
            });

            describe('from a real IntegrationCapture', () => {
                const originalLocationDescriptor = Object.getOwnPropertyDescriptor(window, 'location');
                const originalLocation = window.location;

                const visit = (url: string) => {
                    delete (window as any).location;
                    (window as any).location = { href: url, search: new URL(url).search };
                };

                const passbackIdSentToKit = () =>
                    (kit.selectPlacements as jest.Mock).mock.calls[0][0].attributes.passbackconversiontrackingid;

                afterEach(() => {
                    if (originalLocationDescriptor) {
                        Object.defineProperty(window, 'location', originalLocationDescriptor);
                    } else {
                        (window as any).location = originalLocation;
                    }
                    deleteAllCookies();
                    window.localStorage.clear();
                });

                it.each([
                    ['rtid', 'all'],
                    ['rclid', 'all'],
                    ['rtid', 'roktonly'],
                    ['rclid', 'roktonly'],
                ] as const)('should inject %s from the URL when a cookie and localStorage hold it too (%s)', async (key, captureMode) => {
                    visit(`https://www.example.com/?${key}=from-url`);
                    window.document.cookie = `${key}=from-cookie`;
                    window.localStorage.setItem(key, 'from-localStorage');
                    roktManager['integrationCapture'] = new IntegrationCapture(captureMode);

                    await roktManager.selectPlacements({ attributes: { email: 'user@example.com' } });

                    expect(passbackIdSentToKit()).toBe('from-url');
                });

                it('should inject a stored Rokt ID when the URL does not carry one', async () => {
                    visit('https://www.example.com/');
                    window.document.cookie = 'rtid=from-cookie';
                    roktManager['integrationCapture'] = new IntegrationCapture('all');

                    await roktManager.selectPlacements({ attributes: { email: 'user@example.com' } });

                    expect(passbackIdSentToKit()).toBe('from-cookie');
                });
            });
        });

        describe('active_time_on_site_ms injection', () => {
            let kit: IRoktKit;

            beforeEach(() => {
                kit = {
                    launcher: {
                        selectPlacements: jest.fn().mockResolvedValue({ close: jest.fn(), getPlacements: jest.fn() }),
                        hashAttributes: jest.fn(),
                        use: jest.fn(),
                    },
                    filters: undefined,
                    filteredUser: undefined,
                    userAttributes: undefined,
                    selectPlacements: jest.fn().mockResolvedValue({ close: jest.fn(), getPlacements: jest.fn() }),
                    hashAttributes: jest.fn(),
                    setExtensionData: jest.fn(),
                    use: jest.fn(),
                    onShoppableAdsReady: jest.fn(),
                };

                roktManager.attachKit(kit);
                roktManager['store'].identityCallInFlight = false;
            });

            it('should inject active_time_on_site_ms from the store time-on-site value', async () => {
                (roktManager['store'].getTimeOnSite as jest.Mock).mockReturnValue(12345);

                await roktManager.selectPlacements({
                    attributes: { email: 'user@example.com' },
                });

                expect(kit.selectPlacements).toHaveBeenCalledWith(
                    expect.objectContaining({
                        attributes: expect.objectContaining({
                            active_time_on_site_ms: 12345,
                        }),
                    }),
                );
            });

            it('should omit active_time_on_site_ms when the timer is not initialized', async () => {
                (roktManager['store'].getTimeOnSite as jest.Mock).mockReturnValue(undefined);

                await roktManager.selectPlacements({
                    attributes: { email: 'user@example.com' },
                });

                expect(kit.selectPlacements).toHaveBeenCalledWith(
                    expect.objectContaining({
                        attributes: expect.not.objectContaining({
                            active_time_on_site_ms: expect.anything(),
                        }),
                    }),
                );
            });

            it('should omit active_time_on_site_ms when the timer reports zero active time', async () => {
                (roktManager['store'].getTimeOnSite as jest.Mock).mockReturnValue(0);

                await roktManager.selectPlacements({
                    attributes: { email: 'user@example.com' },
                });

                expect(kit.selectPlacements).toHaveBeenCalledWith(
                    expect.objectContaining({
                        attributes: expect.not.objectContaining({
                            active_time_on_site_ms: expect.anything(),
                        }),
                    }),
                );
            });

            it('should omit active_time_on_site_ms when getTimeOnSite is unavailable on the store', async () => {
                (roktManager['store'] as Partial<IStore>).getTimeOnSite = undefined;

                await roktManager.selectPlacements({
                    attributes: { email: 'user@example.com' },
                });

                expect(kit.selectPlacements).toHaveBeenCalledWith(
                    expect.objectContaining({
                        attributes: expect.not.objectContaining({
                            active_time_on_site_ms: expect.anything(),
                        }),
                    }),
                );
            });
        });
    });

    describe('#setExtensionData', () => {
        it('should call kit.setExtensionData with the correct extension data', () => {
            const kit: Partial<IRoktKit> = {
                launcher: {
                    hashAttributes: jest.fn(),
                    selectPlacements: jest.fn(),
                    use: jest.fn(),
                },
                setExtensionData: jest.fn()
            };

            roktManager.attachKit(kit as IRoktKit);

            const extensionData = {
                'my-extension': {
                    option1: '#value1',
                    option2: '#value2'
                }
            };

            roktManager.setExtensionData(extensionData);
            expect(kit.setExtensionData).toHaveBeenCalledWith(extensionData);
        });

        it('should queue the setExtensionData method if no kit is attached', () => {
            const extensionData = { 'test-ext': { config: 'value' } };

            roktManager.setExtensionData(extensionData);

            expect(roktManager['kit']).toBeNull();
            expect(roktManager['messageQueue'].size).toBe(1);
            const queuedMessage = Array.from(roktManager['messageQueue'].values())[0];
            expect(queuedMessage.methodName).toBe('setExtensionData');
            expect(queuedMessage.payload).toBe(extensionData);
        });

        it('should process queued setExtensionData calls once the kit is attached', () => {
            const extensionData = { 'queue-test': { setting: true } };

            roktManager.setExtensionData(extensionData);
            expect(roktManager['kit']).toBeNull();
            expect(roktManager['messageQueue'].size).toBe(1);

            const kit: Partial<IRoktKit> = {
                launcher: {
                    hashAttributes: jest.fn(),
                    selectPlacements: jest.fn(),
                    use: jest.fn(),
                },
                setExtensionData: jest.fn()
            };

            roktManager.attachKit(kit as IRoktKit);

            expect(roktManager['kit']).not.toBeNull();
            expect(roktManager['messageQueue'].size).toBe(0);
            expect(kit.setExtensionData).toHaveBeenCalledWith(extensionData);
        });

        it('should throw an error if kit.setExtensionData fails', () => {
            const kit: Partial<IRoktKit> = {
                launcher: {
                    hashAttributes: jest.fn(),
                    selectPlacements: jest.fn(),
                    use: jest.fn(),
                },
                setExtensionData: jest.fn()
            };

            roktManager.attachKit(kit as IRoktKit);

            const mockError = new Error('Mock error message');
            // Mock the setExtensionData implementation to throw an error,
            // so that we can test the error handling behavior
            (kit.setExtensionData as jest.Mock).mockImplementation(() => {
                throw mockError;
            });

            const extensionData = {
                'my-extension': {
                    option1: '#value1',
                    option2: '#value2'
                }
            };

            expect(() => {
                roktManager.setExtensionData(extensionData);
            }).toThrow('Error setting extension data: ' + mockError.message);
        });
    });

    describe('#deferredCall', () => {
        it('should create a deferred promise with unique messageId', () => {
            const testPayload = { test: 'data' };
            
            // Call deferredCall
            const promise = roktManager['deferredCall']<string>('testMethod', testPayload);
            
            // Verify promise was created
            expect(promise).toBeInstanceOf(Promise);
            
            // Verify message was queued with unique messageId
            expect(roktManager['messageQueue'].size).toBe(1);
            const queuedMessage = Array.from(roktManager['messageQueue'].values())[0];
            expect(queuedMessage.methodName).toBe('testMethod');
            expect(queuedMessage.payload).toBe(testPayload);
            expect(queuedMessage.messageId).toBeDefined();
            expect(typeof queuedMessage.messageId).toBe('string');
            expect(queuedMessage.messageId).toMatch(/^testMethod_[a-f0-9-]{36}$/i);
            
            // Verify message is tracked in messageQueue with that messageId
            expect(roktManager['messageQueue'].has(queuedMessage.messageId!)).toBe(true);
        });

        it('should generate unique messageIds for multiple calls', () => {
            // Make multiple deferred calls
            const promise1 = roktManager['deferredCall']<string>('method1', { data: 1 });
            const promise2 = roktManager['deferredCall']<string>('method2', { data: 2 });
            const promise3 = roktManager['deferredCall']<string>('method3', { data: 3 });
            
            // Verify all promises are created
            expect(promise1).toBeInstanceOf(Promise);
            expect(promise2).toBeInstanceOf(Promise);
            expect(promise3).toBeInstanceOf(Promise);
            
            // Verify all messages are queued
            expect(roktManager['messageQueue'].size).toBe(3);
            
            // Extract messageIds
            const queuedMessages = Array.from(roktManager['messageQueue'].values());
            const messageId1 = queuedMessages[0].messageId!;
            const messageId2 = queuedMessages[1].messageId!;
            const messageId3 = queuedMessages[2].messageId!;
            
            // Verify all messageIds are unique
            expect(messageId1).toBeDefined();
            expect(messageId2).toBeDefined();
            expect(messageId3).toBeDefined();
            expect(messageId1).not.toBe(messageId2);
            expect(messageId2).not.toBe(messageId3);
            expect(messageId1).not.toBe(messageId3);
            
            // Verify all are tracked in messageQueue
            expect(roktManager['messageQueue'].has(messageId1)).toBe(true);
            expect(roktManager['messageQueue'].has(messageId2)).toBe(true);
            expect(roktManager['messageQueue'].has(messageId3)).toBe(true);
        });
    });


    describe('#use', () => {
        it('should call kit.use with provided name', async () => {
            const kit: IRoktKit = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                filters: undefined,
                filteredUser: undefined,
                userAttributes: undefined,
                selectPlacements: jest.fn(),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
                use: jest.fn(),
                onShoppableAdsReady: jest.fn(),
            };

            roktManager.attachKit(kit);

            roktManager.use('ThankYouPageJourney');
            expect(kit.use).toHaveBeenCalledWith('ThankYouPageJourney');
        });

        it('should queue the use method if no launcher or kit is attached', () => {
            roktManager.use('ThankYouPageJourney');

            expect(roktManager['kit']).toBeNull();
            expect(roktManager['messageQueue'].size).toBe(1);
            const queuedMessage = Array.from(roktManager['messageQueue'].values())[0];
            expect(queuedMessage.methodName).toBe('use');
            expect(queuedMessage.payload).toBe('ThankYouPageJourney');
        });

        it('should process queued use calls once the launcher and kit are attached', async () => {
            const kit: IRoktKit = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                filters: undefined,
                filteredUser: undefined,
                userAttributes: undefined,
                selectPlacements: jest.fn(),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
                use: jest.fn(),
                onShoppableAdsReady: jest.fn(),
            };

            roktManager.use('ThankYouPageJourney');

            expect(roktManager['kit']).toBeNull();
            expect(roktManager['messageQueue'].size).toBe(1);
            const queuedMessage = Array.from(roktManager['messageQueue'].values())[0];
            expect(queuedMessage.methodName).toBe('use');
            expect(queuedMessage.payload).toBe('ThankYouPageJourney');
            expect(kit.use).not.toHaveBeenCalled();

            roktManager.attachKit(kit);

            expect(roktManager['messageQueue'].size).toBe(0);
            expect(roktManager['kit']).not.toBeNull();
            expect(kit.use).toHaveBeenCalledWith('ThankYouPageJourney');
        });

        it('should pass through to kit.launcher.use and return the value', async () => {
            const kit: Partial<IRoktKit> = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn().mockResolvedValue('test-use'),
                },
                selectPlacements: jest.fn(),
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
                use: jest.fn().mockImplementation((name: string) => (kit.launcher).use(name)),
            };

            roktManager.attachKit(kit as IRoktKit);

            const result = await roktManager.use<string>('ThankYouPageJourney');
            expect(kit.use).toHaveBeenCalledWith('ThankYouPageJourney');
            expect(kit.launcher.use).toHaveBeenCalledWith('ThankYouPageJourney');
            expect(result).toBe('test-use');
        });
    });

    describe('#terminate', () => {
        const makeKit = (): IRoktKit => ({
            launcher: {
                selectPlacements: jest.fn(),
                hashAttributes: jest.fn(),
                use: jest.fn(),
            },
            filters: undefined,
            filteredUser: undefined,
            userAttributes: undefined,
            selectPlacements: jest.fn(),
            hashAttributes: jest.fn(),
            setExtensionData: jest.fn(),
            use: jest.fn(),
            onShoppableAdsReady: jest.fn(),
            terminate: jest.fn().mockResolvedValue(undefined),
        });

        it('should call kit.terminate when a kit and launcher are attached', async () => {
            const kit = makeKit();
            roktManager.attachKit(kit);

            await roktManager.terminate();

            expect(kit.terminate).toHaveBeenCalledTimes(1);
        });

        it('should await the kit terminate promise before resolving', async () => {
            const kit = makeKit();
            let settled = false;
            (kit.terminate as jest.Mock).mockImplementation(
                () => new Promise<void>(resolve => setTimeout(() => {
                    settled = true;
                    resolve();
                }, 0))
            );
            roktManager.attachKit(kit);

            await roktManager.terminate();

            expect(settled).toBe(true);
        });

        it('should resolve as a no-op and not queue when no kit is attached', async () => {
            await expect(roktManager.terminate()).resolves.toBeUndefined();

            expect(roktManager['kit']).toBeNull();
            expect(roktManager['messageQueue'].size).toBe(0);
            expect(mockMPInstance.Logger.verbose).toHaveBeenCalledWith(
                'mParticle.Rokt.terminate called before the Rokt kit was ready. Nothing to terminate.'
            );
        });

        it('should resolve as a no-op when a kit is attached without a launcher', async () => {
            const kit = makeKit();
            kit.launcher = null;
            roktManager.attachKit(kit);

            await expect(roktManager.terminate()).resolves.toBeUndefined();

            expect(kit.terminate).not.toHaveBeenCalled();
            expect(roktManager['messageQueue'].size).toBe(0);
        });

        it('should log an error when the attached kit predates terminate support', async () => {
            const kit = makeKit();
            delete kit.terminate;
            roktManager.attachKit(kit);

            await expect(roktManager.terminate()).resolves.toBeUndefined();

            expect(mockMPInstance.Logger.error).toHaveBeenCalledWith(
                'mParticle.Rokt.terminate is not supported by the attached Rokt Kit version.'
            );
        });

        it('should log an error and resolve when kit.terminate rejects', async () => {
            const kit = makeKit();
            (kit.terminate as jest.Mock).mockRejectedValue(new Error('teardown failed'));
            roktManager.attachKit(kit);

            await expect(roktManager.terminate()).resolves.toBeUndefined();

            expect(mockMPInstance.Logger.error).toHaveBeenCalledWith(
                'Failed to terminate the Rokt launcher: teardown failed'
            );
        });

        it('should stay ready so repeat calls keep reaching the kit', async () => {
            const kit = makeKit();
            roktManager.attachKit(kit);

            await roktManager.terminate();
            await roktManager.terminate();

            expect(roktManager.isReady()).toBe(true);
            expect(kit.terminate).toHaveBeenCalledTimes(2);
        });

        it('should settle and remove queued selectPlacements awaiting first MPID so they do not render after terminate', async () => {
            const kit = makeKit();
            roktManager.attachKit(kit);
            roktManager['identityService'] = {
                getCurrentUser: jest.fn().mockReturnValue(null),
                identify: jest.fn(),
            } as unknown as SDKIdentityApi;
            roktManager['store'].identityCallInFlight = true;

            const selectionPromise = roktManager.selectPlacements({ attributes: {} });
            await resolvePromise();

            expect(kit.selectPlacements).not.toHaveBeenCalled();
            expect(roktManager['messageQueue'].size).toBe(1);

            await roktManager.terminate();
            const cancelled = (await selectionPromise) as IRoktSelection & {
                on: (name: string) => { subscribe: (cb: () => void) => void };
                context: { sessionId: Promise<string> };
            };
            expect(await cancelled.getPlacements()).toEqual([]);
            expect(() => cancelled.close()).not.toThrow();
            expect(() => cancelled.on('OFFER_ENGAGEMENT').subscribe(() => {})).not.toThrow();
            expect(await cancelled.context.sessionId).toBe('');
            expect(roktManager['messageQueue'].size).toBe(0);

            roktManager['store'].identityCallInFlight = false;
            roktManager.onIdentityComplete();
            await resolvePromise();

            expect(kit.selectPlacements).not.toHaveBeenCalled();
        });

        it('should settle and remove queued selectPlacements even when attached kit does not support terminate', async () => {
            const kit = makeKit();
            delete (kit as Partial<IRoktKit>).terminate;
            roktManager.attachKit(kit);
            roktManager['identityService'] = {
                getCurrentUser: jest.fn().mockReturnValue(null),
                identify: jest.fn(),
            } as unknown as SDKIdentityApi;
            roktManager['store'].identityCallInFlight = true;

            const selectionPromise = roktManager.selectPlacements({ attributes: {} });
            await resolvePromise();
            expect(roktManager['messageQueue'].size).toBe(1);

            await roktManager.terminate();
            const cancelled = await selectionPromise;
            expect(await cancelled.getPlacements()).toEqual([]);
            expect(roktManager['messageQueue'].size).toBe(0);

            roktManager['store'].identityCallInFlight = false;
            roktManager.onIdentityComplete();
            await resolvePromise();
            expect(kit.selectPlacements).not.toHaveBeenCalled();
        });

        it('should remove queued selectPlacements before kit attach without removing other queued messages', async () => {
            const selectionPromise = roktManager.selectPlacements({ attributes: {} });
            roktManager.setExtensionData({ ext: { key: 'val' } });
            expect(roktManager['messageQueue'].size).toBe(2);

            await roktManager.terminate();
            const cancelled = await selectionPromise;
            expect(await cancelled.getPlacements()).toEqual([]);
            expect(() => cancelled.close()).not.toThrow();
            expect(roktManager['messageQueue'].size).toBe(1);

            const kit = makeKit();
            roktManager.attachKit(kit);
            await resolvePromise();

            expect(kit.selectPlacements).not.toHaveBeenCalled();
            expect(kit.setExtensionData).toHaveBeenCalledTimes(1);
        });
    });

    describe('#onShoppableAdsReady', () => {
        const makeKit = (): IRoktKit => ({
            launcher: {
                selectPlacements: jest.fn(),
                hashAttributes: jest.fn(),
                use: jest.fn(),
            },
            filters: undefined,
            filteredUser: undefined,
            userAttributes: undefined,
            selectPlacements: jest.fn(),
            hashAttributes: jest.fn(),
            setExtensionData: jest.fn(),
            use: jest.fn(),
            onShoppableAdsReady: jest.fn(),
        });

        it('should queue the callback when kit is null', () => {
            const callback = jest.fn();

            roktManager.onShoppableAdsReady(callback);

            expect(roktManager['kit']).toBeNull();
            expect(roktManager['messageQueue'].size).toBe(1);
            const queued = Array.from(roktManager['messageQueue'].values())[0];
            expect(queued.methodName).toBe('onShoppableAdsReady');
            expect(queued.payload).toBe(callback);
        });

        it('should queue the callback when kit is attached but isShoppableAdsLoaded is false', () => {
            const kit = makeKit();
            // Attach via attachKit so kit is set, but isShoppableAdsLoaded stays false
            roktManager.attachKit(kit);
            const callback = jest.fn();

            roktManager.onShoppableAdsReady(callback);

            expect(roktManager['isShoppableAdsLoaded']).toBe(false);
            expect(roktManager['messageQueue'].size).toBe(1);
            const queued = Array.from(roktManager['messageQueue'].values())[0];
            expect(queued.methodName).toBe('onShoppableAdsReady');
            expect(queued.payload).toBe(callback);
            expect(kit.onShoppableAdsReady).not.toHaveBeenCalled();
        });

        it('should call kit.onShoppableAdsReady directly when kit is set and isShoppableAdsLoaded is true', () => {
            const kit = makeKit();
            roktManager.flushOnShoppableAdsReadyMessageQueue(kit); // sets kit + isShoppableAdsLoaded = true
            const callback = jest.fn();

            roktManager.onShoppableAdsReady(callback);

            expect(kit.onShoppableAdsReady).toHaveBeenCalledWith(callback);
            expect(roktManager['messageQueue'].size).toBe(0);
        });

        it('should log an error if kit.onShoppableAdsReady throws', () => {
            const kit = makeKit();
            (kit.onShoppableAdsReady as jest.Mock).mockImplementation(() => {
                throw new Error('registration failed');
            });
            roktManager.flushOnShoppableAdsReadyMessageQueue(kit);

            roktManager.onShoppableAdsReady(jest.fn());

            expect(mockMPInstance.Logger.error).toHaveBeenCalledWith(
                expect.stringContaining('Failed to register onShoppableAdsReady callback: registration failed')
            );
        });
    });

    describe('#flushOnShoppableAdsReadyMessageQueue', () => {
        const makeKit = (): IRoktKit => ({
            launcher: {
                selectPlacements: jest.fn(),
                hashAttributes: jest.fn(),
                use: jest.fn(),
            },
            filters: undefined,
            filteredUser: undefined,
            userAttributes: undefined,
            selectPlacements: jest.fn(),
            hashAttributes: jest.fn(),
            setExtensionData: jest.fn(),
            use: jest.fn(),
            onShoppableAdsReady: jest.fn(),
        });

        it('should set this.kit to the provided kit', () => {
            const kit = makeKit();

            roktManager.flushOnShoppableAdsReadyMessageQueue(kit);

            expect(roktManager['kit']).toBe(kit);
        });

        it('should set isShoppableAdsLoaded to true', () => {
            const kit = makeKit();

            expect(roktManager['isShoppableAdsLoaded']).toBe(false);
            roktManager.flushOnShoppableAdsReadyMessageQueue(kit);
            expect(roktManager['isShoppableAdsLoaded']).toBe(true);
        });

        it('should flush a queued onShoppableAdsReady message by calling kit.onShoppableAdsReady', () => {
            const callback = jest.fn();
            roktManager.onShoppableAdsReady(callback); // queued — no kit yet

            const kit = makeKit();
            roktManager.flushOnShoppableAdsReadyMessageQueue(kit);

            expect(kit.onShoppableAdsReady).toHaveBeenCalledWith(callback);
        });

        it('should flush all queued onShoppableAdsReady messages', () => {
            const cb1 = jest.fn();
            const cb2 = jest.fn();
            roktManager.onShoppableAdsReady(cb1);
            roktManager.onShoppableAdsReady(cb2);

            const kit = makeKit();
            roktManager.flushOnShoppableAdsReadyMessageQueue(kit);

            expect(kit.onShoppableAdsReady).toHaveBeenCalledTimes(2);
            expect(kit.onShoppableAdsReady).toHaveBeenCalledWith(cb1);
            expect(kit.onShoppableAdsReady).toHaveBeenCalledWith(cb2);
        });

        it('should remove flushed onShoppableAdsReady messages from the queue', () => {
            roktManager.onShoppableAdsReady(jest.fn());
            expect(roktManager['messageQueue'].size).toBe(1);

            const kit = makeKit();
            roktManager.flushOnShoppableAdsReadyMessageQueue(kit);

            expect(roktManager['messageQueue'].size).toBe(0);
        });

        it('should not remove non-onShoppableAdsReady messages from the queue', () => {
            // Queue an onShoppableAdsReady message and a selectPlacements message
            roktManager.onShoppableAdsReady(jest.fn());
            roktManager['deferredCall']('selectPlacements', { attributes: {} });
            expect(roktManager['messageQueue'].size).toBe(2);

            const kit = makeKit();
            roktManager.flushOnShoppableAdsReadyMessageQueue(kit);

            // Only the onShoppableAdsReady message should have been removed
            expect(roktManager['messageQueue'].size).toBe(1);
            const remaining = Array.from(roktManager['messageQueue'].values())[0];
            expect(remaining.methodName).toBe('selectPlacements');
        });

        it('should log an error and continue flushing when kit.onShoppableAdsReady throws', () => {
            const cb1 = jest.fn();
            const cb2 = jest.fn();
            roktManager.onShoppableAdsReady(cb1);
            roktManager.onShoppableAdsReady(cb2);

            const kit = makeKit();
            let callCount = 0;
            (kit.onShoppableAdsReady as jest.Mock).mockImplementation(() => {
                callCount++;
                if (callCount === 1) throw new Error('flush error');
            });

            roktManager.flushOnShoppableAdsReadyMessageQueue(kit);

            expect(mockMPInstance.Logger.error).toHaveBeenCalledWith(
                expect.stringContaining('RoktManager: Error flushing onShoppableAdsReady')
            );
            // Second callback still processed
            expect(kit.onShoppableAdsReady).toHaveBeenCalledTimes(2);
            // Queue is still cleared even after an error
            expect(roktManager['messageQueue'].size).toBe(0);
        });

        it('should not call kit.onShoppableAdsReady when queue is empty', () => {
            const kit = makeKit();

            roktManager.flushOnShoppableAdsReadyMessageQueue(kit);

            expect(kit.onShoppableAdsReady).not.toHaveBeenCalled();
            expect(roktManager['isShoppableAdsLoaded']).toBe(true);
        });
    });

    describe('#hasIdentityChanged', () => {
        it('should return false when newValue is null', () => {
            const result = roktManager['hasIdentityChanged']('current@example.com', null);
            expect(result).toBe(false);
        });

        it('should return false when newValue is undefined', () => {
            const result = roktManager['hasIdentityChanged']('current@example.com', undefined);
            expect(result).toBe(false);
        });

        it('should return false when newValue is empty string', () => {
            const result = roktManager['hasIdentityChanged']('current@example.com', '');
            expect(result).toBe(false);
        });

        it('should return true when currentValue is null and newValue exists', () => {
            const result = roktManager['hasIdentityChanged'](null, 'new@example.com');
            expect(result).toBe(true);
        });

        it('should return true when currentValue is undefined and newValue exists', () => {
            const result = roktManager['hasIdentityChanged'](undefined, 'new@example.com');
            expect(result).toBe(true);
        });

        it('should return true when currentValue is empty string and newValue exists', () => {
            const result = roktManager['hasIdentityChanged']('', 'new@example.com');
            expect(result).toBe(true);
        });

        it('should return true when currentValue and newValue are different', () => {
            const result = roktManager['hasIdentityChanged']('old@example.com', 'new@example.com');
            expect(result).toBe(true);
        });

        it('should return false when currentValue and newValue are the same', () => {
            const result = roktManager['hasIdentityChanged']('same@example.com', 'same@example.com');
            expect(result).toBe(false);
        });

        it('should return false when both currentValue and newValue are null', () => {
            const result = roktManager['hasIdentityChanged'](null, null);
            expect(result).toBe(false);
        });

        it('should return false when both currentValue and newValue are undefined', () => {
            const result = roktManager['hasIdentityChanged'](undefined, undefined);
            expect(result).toBe(false);
        });

        it('should return false when both currentValue and newValue are empty strings', () => {
            const result = roktManager['hasIdentityChanged']('', '');
            expect(result).toBe(false);
        });

        it('should handle whitespace-only strings as valid values', () => {
            const result = roktManager['hasIdentityChanged']('old@example.com', '   ');
            expect(result).toBe(true);
        });

        it('should be case sensitive', () => {
            const result = roktManager['hasIdentityChanged']('test@example.com', 'TEST@EXAMPLE.COM');
            expect(result).toBe(true);
        });
    });

    describe('when MP SDK is not fully initialized', () => {
        let savedLocalStorage: Storage | undefined;

        beforeEach(() => {
            const win = typeof globalThis !== 'undefined' && (globalThis as any).window;
            if (win && win.localStorage === undefined) {
                const mockStorage: Storage = {
                    getItem: jest.fn().mockReturnValue(null),
                    setItem: jest.fn(),
                    removeItem: jest.fn(),
                    clear: jest.fn(),
                    key: jest.fn().mockReturnValue(null),
                    length: 0,
                };
                (win as any).localStorage = mockStorage;
                savedLocalStorage = undefined;
            }
        });

        afterEach(() => {
            if (savedLocalStorage !== undefined && (globalThis as any).window) {
                (globalThis as any).window.localStorage = savedLocalStorage;
            }
        });

        it('should allow Rokt Kit to initialize and selectPlacements', async () => {
            jest.setTimeout(10000);
            const mParticle = (globalThis as any).mParticle as IMParticleInstanceManager;
            if (!mParticle) {
                throw new Error('Global mParticle not available (Jest setup loads dist/mparticle.js)');
            }

            const mockFetch = jest.fn();
            const originalFetch = (globalThis as any).fetch;
            (globalThis as any).fetch = mockFetch;

            // Do not delete the default instance so mParticle.Rokt refers to the same instance we init
            const roktKitConfig = { name: 'Rokt', moduleId: 181 } as IKitConfigs;
            const config: SDKInitConfig = {
                workspaceToken,
                requestConfig: false,
                launcherOptions: { noFunctional: true, noTargeting: false },
                identifyRequest: undefined,
                kitConfigs: [roktKitConfig],
            };

            // 1. Call mParticle.init with noFunctional = true (and no identity so SDK does not complete initialization)
            mParticle.init(apiKey, config);

            // 2. Assert that the MP SDK is not initialized
            expect(mParticle.isInitialized()).not.toBe(true);

            // 3. Assert that no identity calls were made
            const identifyCalls = mockFetch.mock.calls.filter(
                (call: any) => typeof call[0] === 'string' && call[0].indexOf(urls.identify) !== -1
            );
            expect(identifyCalls.length).toBe(0);

            (globalThis as any).fetch = originalFetch;

            const mockSelectPlacementsResult = {
                close: jest.fn(),
                getPlacements: jest.fn().mockResolvedValue([]),
            };
            const mockRoktKit = {
                launcher: {
                    selectPlacements: jest.fn(),
                    hashAttributes: jest.fn(),
                    use: jest.fn(),
                },
                selectPlacements: jest.fn().mockResolvedValue(mockSelectPlacementsResult),
                filters: {},
                filteredUser: null,
                userAttributes: {},
                hashAttributes: jest.fn(),
                setExtensionData: jest.fn(),
                use: jest.fn(),
                onShoppableAdsReady: jest.fn(),
            };

            mParticle.Rokt.attachKit(mockRoktKit as any);

            // 4. Call mParticle.rokt.selectPlacements and assert that the kit called selectPlacements internally
            // Suppress expected console.error when SDK has no current user (setUserAttributes on null)
            const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
            const result = await mParticle.Rokt.selectPlacements({ attributes: {} });
            consoleError.mockRestore();

            expect(mockRoktKit.selectPlacements).toHaveBeenCalled();
            expect(result).toBeDefined();
            expect(result.close).toBeDefined();
            expect(result.getPlacements).toBeDefined();

            // Flush any pending microtasks so async work from selectPlacements completes before test ends
            await new Promise(resolve => setTimeout(resolve, 0));
            delete mParticle._instances[Constants.DefaultInstance];
        });
    });
});

describe('route changes', () => {
    let roktManager: RoktManager;
    let originalPushState: History['pushState'];

    const attachKitWith = (
        onRouteChange?: () => void,
        manager: RoktManager = roktManager
    ): IRoktKit => {
        const kit = ({
            filters: {},
            launcher: {},
            onRouteChange,
        } as unknown) as IRoktKit;
        manager.attachKit(kit);
        return kit;
    };

    const initManager = (
        flags: Record<string, unknown> = {},
        manager: RoktManager = roktManager
    ): void => {
        manager.init(
            {} as IKitConfigs,
            {} as IMParticleUser,
            ({} as unknown) as SDKIdentityApi,
            ({ SDKConfig: { flags } } as unknown) as IStore,
            ({ verbose: jest.fn(), error: jest.fn() } as unknown) as any
        );
    };

    // window.history may already be patched by something else in this suite.
    const subscriberCount = (): number =>
        Object.keys((window as any).__mpRouteMonitor__?.listeners ?? {})
            .length;

    beforeEach(() => {
        originalPushState = window.history.pushState;
        window.history.replaceState({}, '', '/start');
        resetRouteChangeMonitor();
        roktManager = new RoktManager('default');
        initManager();
    });

    afterEach(() => {
        resetRouteChangeMonitor();
        window.history.pushState = originalPushState;
    });

    it('calls the kit hook once on attach for the page it lands on', () => {
        const onRouteChange = jest.fn();

        attachKitWith(onRouteChange);

        expect(onRouteChange).toHaveBeenCalledTimes(1);
    });

    it('forwards a route change to the attached kit', () => {
        const onRouteChange = jest.fn();
        attachKitWith(onRouteChange);
        onRouteChange.mockClear();

        window.history.pushState({}, '', '/checkout');

        expect(onRouteChange).toHaveBeenCalledTimes(1);
    });

    it('does not subscribe when the kit does not implement the hook', () => {
        attachKitWith(undefined);

        expect(subscriberCount()).toBe(0);
    });

    // Core builds a new kit on every init() and never retires the old one.
    it('routes to the newest kit and stops calling the previous one', () => {
        const first = jest.fn();
        const second = jest.fn();
        attachKitWith(first);
        attachKitWith(second);
        first.mockClear();
        second.mockClear();

        window.history.pushState({}, '', '/checkout');

        expect(first).not.toHaveBeenCalled();
        expect(second).toHaveBeenCalledTimes(1);
    });

    it('subscribes once no matter how many kits attach', () => {
        attachKitWith(jest.fn());
        attachKitWith(jest.fn());
        attachKitWith(jest.fn());

        expect(subscriberCount()).toBe(1);
    });

    it('keeps attach and navigation working when the kit hook throws', () => {
        const throwing = (): void => {
            throw new Error('kit blew up');
        };

        expect(() => attachKitWith(throwing)).not.toThrow();
        expect(() =>
            window.history.pushState({}, '', '/checkout')
        ).not.toThrow();
        expect(window.location.pathname).toBe('/checkout');
    });

    it('does not subscribe when AutoLogPageView is on', () => {
        initManager({ autoLogPageView: true });
        const onRouteChange = jest.fn();

        attachKitWith(onRouteChange);

        expect(subscriberCount()).toBe(0);
    });

    // The auto page view fires once per page load, so a re-init emits none and this call is
    // the only thing that re-arms the kit on the page it lands on.
    it('still calls the hook on attach when AutoLogPageView is on', () => {
        initManager({ autoLogPageView: true });
        const onRouteChange = jest.fn();

        attachKitWith(onRouteChange);

        expect(onRouteChange).toHaveBeenCalledTimes(1);
    });

    it('leaves the kit hook in place when AutoLogPageView is on', () => {
        initManager({ autoLogPageView: true });
        const onRouteChange = jest.fn();

        const kit = attachKitWith(onRouteChange);

        expect(kit.onRouteChange).toBe(onRouteChange);
    });

    it('unsubscribes when AutoLogPageView is on by a later attach', () => {
        attachKitWith(jest.fn());
        expect(subscriberCount()).toBe(1);

        initManager({ autoLogPageView: true });
        const onRouteChange = jest.fn();
        attachKitWith(onRouteChange);
        onRouteChange.mockClear();
        window.history.pushState({}, '', '/checkout');

        expect(subscriberCount()).toBe(0);
        expect(onRouteChange).not.toHaveBeenCalled();
    });

    it.each([
        [true, true],
        [false, false],
        [undefined, false],
    ])('tells the kit AutoLogPageView is on only when the flag is true (%s)', (flag, on) => {
        initManager({ autoLogPageView: flag });

        expect(roktManager.isAutoLogPageViewEnabled()).toBe(on);
    });

    // Next.js re-executes the bundle per navigation, building a new manager under the same
    // instance name while the earlier one is never torn down.
    it('lets a re-executed bundle manager take over from the earlier one', () => {
        const earlier = new RoktManager('default');
        initManager({}, earlier);
        const earlierHook = jest.fn();
        attachKitWith(earlierHook, earlier);

        const later = new RoktManager('default');
        initManager({}, later);
        const laterHook = jest.fn();
        attachKitWith(laterHook, later);

        earlierHook.mockClear();
        laterHook.mockClear();
        window.history.pushState({}, '', '/checkout');

        expect(earlierHook).not.toHaveBeenCalled();
        expect(laterHook).toHaveBeenCalledTimes(1);
        expect(subscriberCount()).toBe(1);
    });

    it('keeps a separate subscription for a second named instance', () => {
        const first = new RoktManager('default');
        initManager({}, first);
        const firstHook = jest.fn();
        attachKitWith(firstHook, first);

        const second = new RoktManager('other');
        initManager({}, second);
        const secondHook = jest.fn();
        attachKitWith(secondHook, second);

        firstHook.mockClear();
        secondHook.mockClear();
        window.history.pushState({}, '', '/checkout');

        expect(firstHook).toHaveBeenCalledTimes(1);
        expect(secondHook).toHaveBeenCalledTimes(1);
    });
});

describe('checkout intent', () => {
    let roktManager: RoktManager;
    let logger: { verbose: jest.Mock; error: jest.Mock };
    let store: { isEnabled: boolean; SDKConfig: { flags: Record<string, unknown> } };

    const initManager = (launcherOptions: Record<string, unknown> = {}): void => {
        logger = { verbose: jest.fn(), error: jest.fn() };
        roktManager.init(
            {} as IKitConfigs,
            {} as IMParticleUser,
            ({} as unknown) as SDKIdentityApi,
            (store as unknown) as IStore,
            (logger as unknown) as any,
            { launcherOptions }
        );
        roktManager.setAutoButtonClicksForwarded(true);
        roktManager.setAutoLinkClicksForwarded(true);
    };

    const attachKitWith = (onCheckoutIntent?: (signal: unknown) => void): void => {
        roktManager.attachKit(({
            filters: {},
            launcher: {},
            onCheckoutIntent,
        } as unknown) as IRoktKit);
    };

    beforeEach(() => {
        jest.useFakeTimers();
        jest.setSystemTime(1000000);
        window.history.replaceState({}, '', '/checkout');
        resetRouteChangeMonitor();
        store = { isEnabled: true, SDKConfig: { flags: { autoButtonTracking: true } } };
        roktManager = new RoktManager('default');
        initManager();
    });

    afterEach(() => {
        jest.useRealTimers();
        resetRouteChangeMonitor();
        delete (navigator as any).globalPrivacyControl;
    });

    it('delivers to the attached kit', () => {
        const onCheckoutIntent = jest.fn();
        attachKitWith(onCheckoutIntent);

        roktManager.notifyCheckoutIntent({ kind: 'commit', t: 1000000 });

        expect(onCheckoutIntent).toHaveBeenCalledWith({ kind: 'commit', t: 1000000 });
    });

    it('buffers signals raised before the kit attaches and flushes them oldest first', () => {
        roktManager.notifyCheckoutIntent({ kind: 'wallet', t: 999000 });
        roktManager.notifyCheckoutIntent({ kind: 'checkout_step', t: 998000 });
        const onCheckoutIntent = jest.fn();

        attachKitWith(onCheckoutIntent);

        expect(onCheckoutIntent.mock.calls.map(call => call[0].kind)).toEqual([
            'checkout_step',
            'wallet',
        ]);
    });

    it('keeps only the latest buffered signal per kind', () => {
        roktManager.notifyCheckoutIntent({ kind: 'commit', t: 998000 });
        roktManager.notifyCheckoutIntent({ kind: 'commit', t: 999000 });
        const onCheckoutIntent = jest.fn();

        attachKitWith(onCheckoutIntent);

        expect(onCheckoutIntent).toHaveBeenCalledTimes(1);
        expect(onCheckoutIntent).toHaveBeenCalledWith({ kind: 'commit', t: 999000 });
    });

    it('keeps a buffered add-to-cart click when a later cart click only opens the cart', () => {
        roktManager.notifyCheckoutIntent({ kind: 'cart', t: 997000, adds: true });
        roktManager.notifyCheckoutIntent({ kind: 'cart', t: 998000, adds: true });
        roktManager.notifyCheckoutIntent({ kind: 'cart', t: 999000 });
        const onCheckoutIntent = jest.fn();

        attachKitWith(onCheckoutIntent);

        expect(onCheckoutIntent.mock.calls.map(call => call[0])).toEqual([
            { kind: 'cart', t: 998000, adds: true },
            { kind: 'cart', t: 999000 },
        ]);
    });

    it('keeps one buffered signal of every kind, so a later kind never evicts a commit', () => {
        roktManager.notifyCheckoutIntent({ kind: 'commit', t: 995000 });
        roktManager.notifyCheckoutIntent({ kind: 'wallet', t: 996000 });
        roktManager.notifyCheckoutIntent({ kind: 'checkout_step', t: 997000 });
        roktManager.notifyCheckoutIntent({ kind: 'frame', t: 998000 });
        roktManager.notifyCheckoutIntent({ kind: 'cart', t: 998500, adds: true });
        roktManager.notifyCheckoutIntent({ kind: 'cart', t: 999000 });
        const onCheckoutIntent = jest.fn();

        attachKitWith(onCheckoutIntent);

        expect(onCheckoutIntent.mock.calls.map(call => call[0].kind + (call[0].adds ? ':adds' : ''))).toEqual([
            'commit',
            'wallet',
            'checkout_step',
            'frame',
            'cart:adds',
            'cart',
        ]);
    });

    it('flushes the buffer only once', () => {
        roktManager.notifyCheckoutIntent({ kind: 'commit', t: 999000 });
        const onCheckoutIntent = jest.fn();

        attachKitWith(onCheckoutIntent);
        attachKitWith(onCheckoutIntent);

        expect(onCheckoutIntent).toHaveBeenCalledTimes(1);
    });

    it('drops buffered signals 30 seconds old or older', () => {
        roktManager.notifyCheckoutIntent({ kind: 'commit', t: 970000 });
        roktManager.notifyCheckoutIntent({ kind: 'wallet', t: 970001 });
        const onCheckoutIntent = jest.fn();

        attachKitWith(onCheckoutIntent);

        expect(onCheckoutIntent).toHaveBeenCalledTimes(1);
        expect(onCheckoutIntent).toHaveBeenCalledWith({ kind: 'wallet', t: 970001 });
    });

    it('drops buffered signals raised on another path', () => {
        roktManager.notifyCheckoutIntent({ kind: 'commit', t: 999000 });
        window.history.replaceState({}, '', '/order/confirmation');
        const onCheckoutIntent = jest.fn();

        attachKitWith(onCheckoutIntent);

        expect(onCheckoutIntent).not.toHaveBeenCalled();
    });

    it.each(['noFunctional', 'noTargeting', 'doNotShareOrSell', 'noDeviceId'])(
        'drops signals when %s is set',
        option => {
            initManager({ [option]: true });
            const onCheckoutIntent = jest.fn();
            roktManager.notifyCheckoutIntent({ kind: 'commit', t: 999000 });
            attachKitWith(onCheckoutIntent);

            roktManager.notifyCheckoutIntent({ kind: 'wallet', t: 1000000 });

            expect(roktManager.isCheckoutIntentSuppressed()).toBe(true);
            expect(onCheckoutIntent).not.toHaveBeenCalled();
        }
    );

    it('is not suppressed without privacy options', () => {
        expect(roktManager.isCheckoutIntentSuppressed()).toBe(false);
    });

    it.each(['noTargeting', 'doNotShareOrSell', 'noDeviceId', 'noDeviceID'])(
        'reports a targeting opt-out when %s is set',
        option => {
            initManager({ [option]: true });

            expect(roktManager.hasTargetingOptOut()).toBe(true);
        }
    );

    it('reports a targeting opt-out under Global Privacy Control', () => {
        (navigator as any).globalPrivacyControl = true;

        expect(roktManager.hasTargetingOptOut()).toBe(true);
    });

    it('reads only Global Privacy Control before init sets launcher options', () => {
        roktManager = new RoktManager('default');

        expect(roktManager.hasTargetingOptOut()).toBe(false);
        (navigator as any).globalPrivacyControl = true;
        expect(roktManager.hasTargetingOptOut()).toBe(true);
    });

    it('reports no targeting opt-out for noFunctional alone, the flag, opt-out or the connection', () => {
        initManager({ noFunctional: true });
        store.isEnabled = false;
        store.SDKConfig.flags.autoButtonTracking = false;
        roktManager.setAutoButtonClicksForwarded(false);

        expect(roktManager.hasTargetingOptOut()).toBe(false);
        expect(roktManager.isCheckoutIntentSuppressed()).toBe(true);
    });

    const laterGates: Array<[string, () => void]> = [
        ['the user opts out', () => (store.isEnabled = false)],
        ['Global Privacy Control turns on', () => ((navigator as any).globalPrivacyControl = true)],
        ['the flag turns off', () => (store.SDKConfig.flags.autoButtonTracking = false)],
        [
            'the Rokt connection does not receive auto button clicks',
            () => roktManager.setAutoButtonClicksForwarded(false),
        ],
    ];

    it.each(laterGates)('is suppressed when %s', (_, apply) => {
        apply();

        expect(roktManager.isCheckoutIntentSuppressed()).toBe(true);
    });

    it('is suppressed until init finds the Rokt connection receives auto button clicks', () => {
        roktManager = new RoktManager('default');
        roktManager.init(
            {} as IKitConfigs,
            {} as IMParticleUser,
            ({} as unknown) as SDKIdentityApi,
            (store as unknown) as IStore,
            (logger as unknown) as any,
            { launcherOptions: {} }
        );

        expect(roktManager.isCheckoutIntentSuppressed()).toBe(true);
        expect(roktManager.isCheckoutIntentLive()).toBe(false);
    });

    it('drops signals to an attached kit when the Rokt connection does not receive auto button clicks', () => {
        const onCheckoutIntent = jest.fn();
        attachKitWith(onCheckoutIntent);
        roktManager.setAutoButtonClicksForwarded(false);

        roktManager.notifyCheckoutIntent({ kind: 'commit', t: 1000000 });

        expect(onCheckoutIntent).not.toHaveBeenCalled();
    });

    it('is live when not suppressed and the browser has composedPath', () => {
        expect(roktManager.isCheckoutIntentLive()).toBe(true);
    });

    it('keeps checkout intent off when link clicks are blocked unless the attached kit supports per-link withholding', () => {
        roktManager.setAutoLinkClicksForwarded(false);
        expect(roktManager.isCheckoutIntentLive()).toBe(false);

        roktManager.attachKit(({
            filters: {},
            launcher: {},
        } as unknown) as IRoktKit);

        expect(roktManager.isCheckoutIntentLive()).toBe(false);

        roktManager.attachKit(({
            filters: {},
            launcher: {},
            isLinkIntentWithheld: () => true,
        } as unknown) as IRoktKit);

        expect(roktManager.isCheckoutIntentLive()).toBe(true);

        roktManager.attachKit(({
            filters: {},
            launcher: {},
            supportsLinkIntentWithholding: true,
        } as unknown) as IRoktKit);

        expect(roktManager.isCheckoutIntentLive()).toBe(true);
    });

    it.each(laterGates)('is not live when %s', (_, apply) => {
        apply();

        expect(roktManager.isCheckoutIntentLive()).toBe(false);
    });

    it.each(['noFunctional', 'noTargeting', 'doNotShareOrSell'])('is not live when %s is set', option => {
        initManager({ [option]: true });

        expect(roktManager.isCheckoutIntentLive()).toBe(false);
    });

    it('is not live in a browser without composedPath', () => {
        const original = Event.prototype.composedPath;
        try {
            delete (Event.prototype as any).composedPath;
            expect(roktManager.isCheckoutIntentLive()).toBe(false);
        } finally {
            Event.prototype.composedPath = original;
        }
    });

    it.each(laterGates)('does not replay a buffered signal when %s before the kit attaches', (_, apply) => {
        roktManager.notifyCheckoutIntent({ kind: 'commit', t: 999000 });
        apply();
        const onCheckoutIntent = jest.fn();

        attachKitWith(onCheckoutIntent);

        expect(onCheckoutIntent).not.toHaveBeenCalled();
    });

    it('drops buffered signals when discarded', () => {
        roktManager.notifyCheckoutIntent({ kind: 'commit', t: 999000 });
        roktManager.discardCheckoutIntents();
        const onCheckoutIntent = jest.fn();

        attachKitWith(onCheckoutIntent);

        expect(onCheckoutIntent).not.toHaveBeenCalled();
    });

    it('buffers under the path the signal was raised on', () => {
        roktManager.notifyCheckoutIntent({ kind: 'commit', t: 999000 }, '/cart');
        const onCheckoutIntent = jest.fn();

        attachKitWith(onCheckoutIntent);

        expect(onCheckoutIntent).not.toHaveBeenCalled();
    });

    it('does not throw when the kit has no checkout intent hook', () => {
        roktManager.notifyCheckoutIntent({ kind: 'commit', t: 999000 });

        expect(() => attachKitWith(undefined)).not.toThrow();
        expect(() =>
            roktManager.notifyCheckoutIntent({ kind: 'wallet', t: 1000000 })
        ).not.toThrow();
    });

    it('logs and continues when the kit hook throws', () => {
        attachKitWith(() => {
            throw new Error('kit blew up');
        });

        expect(() =>
            roktManager.notifyCheckoutIntent({ kind: 'commit', t: 1000000 })
        ).not.toThrow();
        expect(logger.error).toHaveBeenCalledWith(
            'RoktManager: Error in onCheckoutIntent: kit blew up'
        );
    });

    describe('payment picks', () => {
        const signal = Object.freeze({ t: 1000000, pathname: '/checkout', family: 'apple_pay' as const });
        const attachPickKit = (onPaymentPick?: (pick: unknown) => void): void => {
            roktManager.attachKit(({
                filters: {},
                launcher: {},
                onPaymentPick,
            } as unknown) as IRoktKit);
        };

        it('delivers a pick to the attached kit', () => {
            const onPaymentPick = jest.fn();
            attachPickKit(onPaymentPick);

            roktManager.notifyPaymentPick(signal);

            expect(onPaymentPick).toHaveBeenCalledWith(signal);
        });

        it.each(laterGates)('drops a pick when %s', (_, apply) => {
            const onPaymentPick = jest.fn();
            attachPickKit(onPaymentPick);
            apply();

            roktManager.notifyPaymentPick(signal);

            expect(onPaymentPick).not.toHaveBeenCalled();
        });

        it.each(['noFunctional', 'noTargeting', 'doNotShareOrSell'])('drops a pick when %s is set', option => {
            initManager({ [option]: true });
            const onPaymentPick = jest.fn();
            attachPickKit(onPaymentPick);

            roktManager.notifyPaymentPick(signal);

            expect(onPaymentPick).not.toHaveBeenCalled();
        });

        it('keeps no pick made before a kit attaches', () => {
            roktManager.notifyPaymentPick(signal);
            const onPaymentPick = jest.fn();

            attachPickKit(onPaymentPick);

            expect(onPaymentPick).not.toHaveBeenCalled();
        });

        it('does not throw when the kit has no payment pick hook', () => {
            attachPickKit(undefined);

            expect(() => roktManager.notifyPaymentPick(signal)).not.toThrow();
        });

        it('logs and continues when the kit hook throws', () => {
            attachPickKit(() => {
                throw new Error('kit blew up');
            });

            expect(() => roktManager.notifyPaymentPick(signal)).not.toThrow();
            expect(logger.error).toHaveBeenCalledWith(
                'RoktManager: Error in onPaymentPick: kit blew up'
            );
        });
    });

    describe('dispatch-time opt-out, consent, and detach gates', () => {
        const marketingHash = KitFilterHelper.hashConsentPurposeConditionalForwarding('1', 'marketing');
        const marketingConsentRules = {
            includeOnMatch: true,
            values: [{ consentPurpose: marketingHash, hasConsented: true }],
        };

        const makeUser = (mpid: string, consented: boolean) =>
            (({
                getMPID: () => mpid,
                getUserIdentities: () => ({ userIdentities: {} }),
                setUserAttributes: jest.fn(),
                getConsentState: () => ({
                    getGDPRConsentState: () => ({ marketing: { Consented: consented } }),
                    getCCPAConsentState: () => null,
                }),
            } as unknown) as IMParticleUser);

        const makeSetup = (opts?: { isEnabled?: boolean; consented?: boolean; rules?: any }) => {
            const manager = new RoktManager('dispatch-gate-test');
            let user = makeUser('mpid-1', opts?.consented !== false);
            const identityService = ({
                getCurrentUser: jest.fn(() => user),
                identify: jest.fn(),
            } as unknown) as SDKIdentityApi;
            const store = ({
                isEnabled: opts?.isEnabled !== false,
                identityCallInFlight: false,
                SDKConfig: { isDevelopmentMode: false },
                setRoktAccountId: jest.fn(),
                setIntegrationName: jest.fn(),
            } as unknown) as IStore;
            const logger = {
                error: jest.fn(),
                warning: jest.fn(),
                verbose: jest.fn(),
                isVerbose: jest.fn().mockReturnValue(false),
            };
            const kit = ({
                filters: {},
                launcher: {},
                selectPlacements: jest.fn().mockResolvedValue({ close: jest.fn() }),
                setOptOut: jest.fn(),
                onConsentRevoked: jest.fn(),
                onDetach: jest.fn(),
            } as unknown) as IRoktKit & {
                setOptOut: jest.Mock;
                onConsentRevoked: jest.Mock;
                onDetach: jest.Mock;
            };
            const config = ({
                settings: {},
                userAttributeFilters: [],
                filteringConsentRuleValues: opts?.rules,
            } as unknown) as IKitConfigs;
            manager.init(config, user, identityService, store, logger as any);
            return {
                manager,
                store,
                kit,
                logger,
                identityService,
                setUser: (next: IMParticleUser) => {
                    user = next;
                },
            };
        };

        it('drops selectPlacements at dispatch when opted out without calling kit or identify', async () => {
            const { manager, kit, identityService } = makeSetup({ isEnabled: false });
            manager.attachKit(kit);

            const selection = await manager.selectPlacements({ attributes: { email: 'a@example.com' } });

            expect(kit.selectPlacements).not.toHaveBeenCalled();
            expect(identityService.identify).not.toHaveBeenCalled();
            expect(kit.setOptOut).toHaveBeenCalledWith(true);
            await expect(selection.getPlacements()).resolves.toEqual([]);
        });

        it('drops selectPlacements at dispatch when consent rules disallow the user and dispatches when consented', async () => {
            const { manager, kit, setUser } = makeSetup({
                consented: false,
                rules: marketingConsentRules,
            });
            manager.attachKit(kit);

            expect(kit.onConsentRevoked).toHaveBeenCalledTimes(1);
            expect(manager._getConsentRules()).toEqual(marketingConsentRules);

            const blocked = await manager.selectPlacements({ attributes: { email: 'a@example.com' } });
            expect(kit.selectPlacements).not.toHaveBeenCalled();
            await expect(blocked.getPlacements()).resolves.toEqual([]);

            setUser(makeUser('mpid-1', true));
            await manager.selectPlacements({ attributes: { email: 'a@example.com' } });
            expect(kit.selectPlacements).toHaveBeenCalledTimes(1);
        });

        it('drops queued selectPlacements and notifies kit on _onOptOut, _onConsentChange, and _detach', async () => {
            const { manager, kit, store, setUser } = makeSetup({
                consented: true,
                rules: marketingConsentRules,
            });

            const queuedOptOut = manager.selectPlacements({ attributes: { email: 'a@example.com' } });
            store.isEnabled = false;
            manager._onOptOut(true, true);
            await expect((await queuedOptOut).getPlacements()).resolves.toEqual([]);
            expect(manager._isOptedOut()).toBe(true);

            store.isEnabled = true;
            const queuedRevoke = manager.selectPlacements({ attributes: { email: 'b@example.com' } });
            setUser(makeUser('mpid-1', false));
            manager._onConsentChange('other-mpid');
            expect(kit.onConsentRevoked).not.toHaveBeenCalled();
            manager._onConsentChange('mpid-1');
            await expect((await queuedRevoke).getPlacements()).resolves.toEqual([]);

            setUser(makeUser('mpid-1', true));
            manager.attachKit(kit);
            const genBefore = (manager as any)._s.initGeneration;
            setUser(makeUser('mpid-1', false));
            manager._onConsentChange('other-mpid');
            expect(kit.onConsentRevoked).not.toHaveBeenCalled();

            manager._onConsentChange('mpid-1');
            expect(kit.onConsentRevoked).toHaveBeenCalledTimes(1);

            manager._onOptOut(true, true);
            expect(kit.setOptOut).toHaveBeenCalledWith(true);

            store.isEnabled = true;
            store.identityCallInFlight = true;
            setUser(makeUser('', true));
            const queuedDetach = manager.selectPlacements({ attributes: { email: 'c@example.com' } });
            manager._detach();
            await expect((await queuedDetach).getPlacements()).resolves.toEqual([]);
            expect(kit.onDetach).toHaveBeenCalledTimes(1);
            expect(manager.kit).toBeNull();
            expect(manager._getConsentRules()).toBeNull();
            expect((manager as any)._s.initGeneration).toBe(genBefore + 1);
            await expect(
                (await manager.selectPlacements({ attributes: { email: 'd@example.com' } })).getPlacements()
            ).resolves.toEqual([]);
        });

        it('keeps queued selectPlacements across denied-to-denied consent updates until consent is granted', async () => {
            const { manager, kit, setUser } = makeSetup({
                consented: false,
                rules: marketingConsentRules,
            });

            const queued = manager.selectPlacements({ attributes: { email: 'pending@example.com' } });

            // Default denied consent write on page load is not a revocation.
            setUser(makeUser('mpid-1', false));
            manager._onConsentChange('mpid-1');
            expect(kit.onConsentRevoked).not.toHaveBeenCalled();

            // Shopper grants consent and the kit initializes and attaches.
            setUser(makeUser('mpid-1', true));
            manager._onConsentChange('mpid-1');
            manager.attachKit(kit);

            await queued;
            expect(kit.selectPlacements).toHaveBeenCalledTimes(1);
            expect(kit.onConsentRevoked).not.toHaveBeenCalled();

            // Revocation (allowed -> denied) notifies kit once; repeated denied updates do not.
            setUser(makeUser('mpid-1', false));
            manager._onConsentChange('mpid-1');
            expect(kit.onConsentRevoked).toHaveBeenCalledTimes(1);
            manager._onConsentChange('mpid-1');
            expect(kit.onConsentRevoked).toHaveBeenCalledTimes(1);
        });

        it('drops a prior consented user queued placement on account switch to a denied user and keeps the new user queue', async () => {
            const { manager, kit, setUser } = makeSetup({
                consented: true,
                rules: marketingConsentRules,
            });

            // Previous consented user queues a placement before kit attaches.
            const queuedUser1 = manager.selectPlacements({ attributes: { email: 'user1@example.com' } });

            // Switch to another user who starts denied; identity completion drops user 1's queued placement.
            setUser(makeUser('mpid-2', false));
            manager.onIdentityComplete();
            await expect((await queuedUser1).getPlacements()).resolves.toEqual([]);

            // User 2 queues a placement while denied and writes default denied consent; queue stays intact.
            const queuedUser2 = manager.selectPlacements({ attributes: { email: 'user2@example.com' } });
            manager._onConsentChange('mpid-2', false);

            // Later user 2 grants consent and kit attaches; only user 2's placement dispatches.
            setUser(makeUser('mpid-2', true));
            manager._onConsentChange('mpid-2', false);
            manager.attachKit(kit);

            await queuedUser2;
            expect(kit.selectPlacements).toHaveBeenCalledTimes(1);
            expect(kit.selectPlacements).toHaveBeenCalledWith(
                expect.objectContaining({
                    attributes: expect.objectContaining({ email: 'user2@example.com' }),
                })
            );
            expect(kit.onConsentRevoked).not.toHaveBeenCalled();
        });

        it('drops a queued placement when setConsentState reports priorAllowed true before onIdentityComplete', async () => {
            const { manager, setUser } = makeSetup({
                consented: false,
                rules: marketingConsentRules,
            });

            // Returning shopper with stored consent queues a placement and revokes consent in the login callback.
            setUser(makeUser('mpid-returning', false));
            const queued = manager.selectPlacements({ attributes: { email: 'returning@example.com' } });
            manager._onConsentChange('mpid-returning', true);

            await expect((await queued).getPlacements()).resolves.toEqual([]);
        });

        it('waits until after the identity callback before revoking consent on login so callback-granted consent is preserved', async () => {
            const { manager, kit, setUser } = makeSetup({
                consented: true,
                rules: marketingConsentRules,
            });

            // Queue a placement before kit attaches while user 1 is consented.
            const queued = manager.selectPlacements({ attributes: { email: 'user1@example.com' } });

            // Login switches to MPID B with no consent yet; _onIdentityComplete(true, false) runs before the callback.
            setUser(makeUser('mpid-2', false));
            manager._onIdentityComplete(true, false);

            // The identity callback grants consent on MPID B before processMessageQueue runs.
            setUser(makeUser('mpid-2', true));
            manager._onConsentChange('mpid-2', false);
            manager.attachKit(kit);

            await queued;
            expect(kit.selectPlacements).toHaveBeenCalledTimes(1);
            expect(kit.onConsentRevoked).not.toHaveBeenCalled();

            // With the kit already attached, login to MPID C whose callback grants consent also avoids onConsentRevoked.
            setUser(makeUser('mpid-3', false));
            manager._onIdentityComplete(true, false);
            expect(kit.onConsentRevoked).not.toHaveBeenCalled();

            setUser(makeUser('mpid-3', true));
            manager._onConsentChange('mpid-3', false);
            manager.processMessageQueue();
            expect(kit.onConsentRevoked).not.toHaveBeenCalled();
        });

        it('revokes consent in processMessageQueue when login switches to an unconsented user and the callback does not grant consent', async () => {
            const { manager, kit, setUser } = makeSetup({
                consented: true,
                rules: marketingConsentRules,
            });

            // Queue a placement before kit attaches while user 1 is consented.
            const queued = manager.selectPlacements({ attributes: { email: 'user1@example.com' } });

            // Login switches to MPID B with no consent; _onIdentityComplete(true, false) runs before the callback.
            setUser(makeUser('mpid-2', false));
            manager._onIdentityComplete(true, false);

            // Callback does not grant consent; processMessageQueue fires the consent transition and drops the queue.
            manager.processMessageQueue();
            await expect((await queued).getPlacements()).resolves.toEqual([]);

            // With the kit attached and user 1 consented again, switching to an unconsented user notifies the kit in processMessageQueue.
            setUser(makeUser('mpid-1', true));
            manager.attachKit(kit);
            expect(kit.onConsentRevoked).not.toHaveBeenCalled();

            setUser(makeUser('mpid-3', false));
            manager._onIdentityComplete(true, false);
            expect(kit.onConsentRevoked).not.toHaveBeenCalled();

            manager.processMessageQueue();
            expect(kit.onConsentRevoked).toHaveBeenCalledTimes(1);
        });

        it('replays buffered first-MPID attributes and identities when Rokt connection consent is denied or revoked', async () => {
            jest.useFakeTimers();
            try {
                const { manager, kit, store, identityService, setUser } = makeSetup({
                    consented: false,
                    rules: marketingConsentRules,
                });
                setUser(null as unknown as IMParticleUser);
                store.identityCallInFlight = true;
                manager.attachKit(kit);

                const firstSelection = manager.selectPlacements({
                    attributes: { tier: 'gold' },
                });
                jest.advanceTimersByTime(3000);
                await expect((await firstSelection).getPlacements()).resolves.toEqual([]);

                const secondSelection = manager.selectPlacements({
                    attributes: { email: 'denied@example.com', plan: 'pro' },
                });
                await expect((await secondSelection).getPlacements()).resolves.toEqual([]);
                expect(kit.selectPlacements).not.toHaveBeenCalled();

                const unconsentedUser = makeUser('mpid-anon', false);
                setUser(unconsentedUser);
                // Simulate an allowed -> denied consent transition before replay.
                (manager as any)._s.a = true;
                manager._onIdentityComplete(true, false);

                // Consent transition waits until after the identity callback (in processMessageQueue or _onConsentChange).
                expect(kit.onConsentRevoked).not.toHaveBeenCalled();
                expect(unconsentedUser.setUserAttributes).toHaveBeenCalledWith({ tier: 'gold' });

                // A consent revocation notification must still preserve pending identity replay.
                manager._onConsentChange('mpid-anon', true);
                expect(kit.onConsentRevoked).toHaveBeenCalledTimes(1);

                (identityService.identify as jest.Mock).mockImplementation((_req, cb) => {
                    cb({ httpCode: 200, getUser: () => unconsentedUser });
                });
                store.identityCallInFlight = false;
                manager.processMessageQueue();

                expect(identityService.identify).toHaveBeenCalledWith(
                    { userIdentities: { email: 'denied@example.com' } },
                    expect.any(Function)
                );
                expect(unconsentedUser.setUserAttributes).toHaveBeenCalledWith({
                    email: 'denied@example.com',
                    plan: 'pro',
                });
                expect(kit.selectPlacements).not.toHaveBeenCalled();
            } finally {
                jest.useRealTimers();
            }
        });

        it('drops buffered first-MPID attributes and identities when opted out', async () => {
            jest.useFakeTimers();
            try {
                const { manager, kit, store, identityService, setUser } = makeSetup({
                    consented: true,
                    rules: marketingConsentRules,
                });
                setUser(null as unknown as IMParticleUser);
                store.identityCallInFlight = true;
                manager.attachKit(kit);

                const selection = manager.selectPlacements({
                    attributes: { email: 'optedout@example.com', tier: 'gold' },
                });
                jest.advanceTimersByTime(3000);
                await selection;

                store.isEnabled = false;
                const nextUser = makeUser('mpid-opted-out', true);
                setUser(nextUser);
                store.identityCallInFlight = false;
                manager.onIdentityComplete();

                expect(nextUser.setUserAttributes).not.toHaveBeenCalled();
                expect(identityService.identify).not.toHaveBeenCalled();
            } finally {
                jest.useRealTimers();
            }
        });
    });
});
