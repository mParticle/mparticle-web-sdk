import {
    ISDKUserIdentityChangeData,
    IUserAttributeChangeEvent,
    IUserIdentityChangeEvent,
    IdentityModifyResultBody,
    IdentityResultBody,
} from '../../src/identity-user-interfaces';
import {
    IIdentityAPIRequestData,
    IdentityAPIMethod,
    IdentityPreProcessResult,
    IIdentityAPIModifyRequestData,
    IAliasRequest,
    SDKIdentityTypeEnum,
    IIdentityAPIIdentityChangeData,
} from '../../src/identity.interfaces';
import Constants from '../../src/constants';
import Identity from '../../src/identity';
import { IMParticleWebSDKInstance } from '../../src/mp-instance';
import { hasExplicitIdentifier, isNoFunctionalWithoutId } from '../../src/identity-utils';
import { IStore } from '../../src/store';
import CookieConsentManager from '../../src/cookieConsentManager';
import { MessageType } from '../../src/types';

describe('Identity', () => {
    describe('#types', () => {
        it('defines IdentityAPIMethods', () => {
            const identify: IdentityAPIMethod = 'identify';
            const login: IdentityAPIMethod = 'login';
            const logout: IdentityAPIMethod = 'logout';
            const modify: IdentityAPIMethod = 'modify';

            expect(identify).toEqual('identify');
            expect(login).toEqual('login');
            expect(logout).toEqual('logout');
            expect(modify).toEqual('modify');
        });

        it('defines IdentityPreProcessResult', () => {
            const IdentityPreProcessResult: IdentityPreProcessResult = {
                valid: true,
                error: 'I AM ERROR',
            };

            expect(IdentityPreProcessResult).toBeDefined();
        });

        it('defines SDKIdentityTypeEnum', () => {
            const google: SDKIdentityTypeEnum = SDKIdentityTypeEnum.google;
            const facebook: SDKIdentityTypeEnum = SDKIdentityTypeEnum.facebook;
            const microsoft: SDKIdentityTypeEnum =
                SDKIdentityTypeEnum.microsoft;
            const customerId: SDKIdentityTypeEnum =
                SDKIdentityTypeEnum.customerId;
            const twitter: SDKIdentityTypeEnum = SDKIdentityTypeEnum.twitter;
            const yahoo: SDKIdentityTypeEnum = SDKIdentityTypeEnum.yahoo;
            const email: SDKIdentityTypeEnum = SDKIdentityTypeEnum.email;
            const alias: SDKIdentityTypeEnum = SDKIdentityTypeEnum.alias;
            const facebookCustomAudienceId: SDKIdentityTypeEnum =
                SDKIdentityTypeEnum.facebookCustomAudienceId;

            const other: SDKIdentityTypeEnum = SDKIdentityTypeEnum.other;
            const otherId2: SDKIdentityTypeEnum = SDKIdentityTypeEnum.otherId2;
            const otherId3: SDKIdentityTypeEnum = SDKIdentityTypeEnum.otherId3;
            const otherId4: SDKIdentityTypeEnum = SDKIdentityTypeEnum.otherId4;
            const otherId5: SDKIdentityTypeEnum = SDKIdentityTypeEnum.otherId5;
            const otherId6: SDKIdentityTypeEnum = SDKIdentityTypeEnum.otherId6;
            const otherId7: SDKIdentityTypeEnum = SDKIdentityTypeEnum.otherId7;
            const otherId8: SDKIdentityTypeEnum = SDKIdentityTypeEnum.otherId8;
            const otherId9: SDKIdentityTypeEnum = SDKIdentityTypeEnum.otherId9;
            const otherId10: SDKIdentityTypeEnum =
                SDKIdentityTypeEnum.otherId10;

            const mobileNumber: SDKIdentityTypeEnum =
                SDKIdentityTypeEnum.mobileNumber;
            const phoneNumber2: SDKIdentityTypeEnum =
                SDKIdentityTypeEnum.phoneNumber2;
            const phoneNumber3: SDKIdentityTypeEnum =
                SDKIdentityTypeEnum.phoneNumber3;

            expect(google).toEqual('google');
            expect(facebook).toEqual('facebook');
            expect(microsoft).toEqual('microsoft');
            expect(customerId).toEqual('customerid');
            expect(twitter).toEqual('twitter');
            expect(yahoo).toEqual('yahoo');
            expect(email).toEqual('email');
            expect(alias).toEqual('alias');
            expect(facebookCustomAudienceId).toEqual(
                'facebookcustomaudienceid'
            );

            expect(other).toEqual('other');
            expect(otherId2).toEqual('other2');
            expect(otherId3).toEqual('other3');
            expect(otherId4).toEqual('other4');
            expect(otherId5).toEqual('other5');
            expect(otherId6).toEqual('other6');
            expect(otherId7).toEqual('other7');
            expect(otherId8).toEqual('other8');
            expect(otherId9).toEqual('other9');
            expect(otherId10).toEqual('other10');

            expect(mobileNumber).toEqual('mobile_number');
            expect(phoneNumber2).toEqual('phone_number_2');
            expect(phoneNumber3).toEqual('phone_number_3');
        });
    });

    describe('#interfaces', () => {
        it('defines identity change data', () => {
            const testIdentity: ISDKUserIdentityChangeData = {
                IdentityType: SDKIdentityTypeEnum.google,
                Identity: 'test identity',
                Timestamp: Date.now(),
                CreatedThisBatch: false,
            };

            expect(testIdentity).toBeDefined();
        });

        it('defines identity api request data', () => {
            const testIdentityApiRequest: IIdentityAPIRequestData = {
                client_sdk: {
                    platform: 'web',
                    sdk_vendor: 'mparticle',
                    sdk_version: '1.0.0',
                },
                context: 'test-context',
                environment: 'development',
                request_id: '123',
                request_timestamp_ms: Date.now(),
                previous_mpid: null,
                known_identities: {
                    email: 'user@mparticle.com',
                },
            };

            expect(testIdentityApiRequest).toBeDefined();
        });

        it('defines identity api modify request data', () => {
            const testIdentityApiModifyRequest: IIdentityAPIModifyRequestData = {
                client_sdk: {
                    platform: 'web',
                    sdk_vendor: 'mparticle',
                    sdk_version: '1.0.0',
                },
                context: 'test-context',
                environment: 'development',
                request_id: '123',
                request_timestamp_ms: Date.now(),
                identity_changes: [
                    {
                        identity_type: SDKIdentityTypeEnum.google,
                        old_value: 'old value',
                        new_value: 'new value',
                    },
                ],
            };

            expect(testIdentityApiModifyRequest).toBeDefined();
        });

        it('defines identity api change data', () => {
            const testIdentityApiChangeData: IIdentityAPIIdentityChangeData = {
                identity_type: SDKIdentityTypeEnum.google,
                old_value: 'old value',
                new_value: 'new value',
            };

            expect(testIdentityApiChangeData).toBeDefined();
        });

        it('defines user attribute change event', () => {
            const testUserAttributeChangeEvent: IUserAttributeChangeEvent = {
                messageType: MessageType.UserAttributeChange,
                userAttributeChanges: {
                    UserAttributeName: 'foo',
                    New: 'new',
                    Old: 'old',
                    IsNewAttribute: true,
                    Deleted: false,
                },
            };

            expect(testUserAttributeChangeEvent).toBeDefined();
        });

        it('defines user identity change event', () => {
            const testAttributeChangeEvent: IUserIdentityChangeEvent = {
                messageType: MessageType.UserIdentityChange,
                userIdentityChanges: {
                    New: {
                        Identity: 'Google ID',
                        IdentityType: SDKIdentityTypeEnum.google,
                        CreatedThisBatch: true,
                        Timestamp: Date.now(), // optional
                    },
                    Old: {
                        Identity: 'Facebook ID',
                        IdentityType: SDKIdentityTypeEnum.facebook,
                        CreatedThisBatch: false,
                        Timestamp: Date.now(), // optional
                    },
                },
            };

            expect(testAttributeChangeEvent).toBeDefined();
        });

        it('defines alias request', () => {
            const testAliasRequest: IAliasRequest = {
                destinationMpid: '123',
                sourceMpid: '456',
                startTime: Date.now(),
                endTime: Date.now() + 1000,
                scope: 'mpid',
            };

            expect(testAliasRequest).toBeDefined();
        });

        describe('IIdentityResultBody', () => {
            it('defines identity results for login requests', () => {
                const testLoginResults: IdentityResultBody = {
                    mpid: '123',
                    context: 'test-context',
                    is_logged_in: true,
                    is_ephemeral: false,
                    matched_identities: {
                        email: 'test@email.com',
                    },
                };

                expect(testLoginResults).toBeDefined();
            });

            it('defines identity results for logout requests', () => {
                const testLogoutResults: IdentityResultBody = {
                    mpid: '123',
                    context: 'test-context',
                    is_logged_in: false,
                    is_ephemeral: false,
                    matched_identities: {
                        email: 'test@email.com',
                    },
                };
                expect(testLogoutResults).toBeDefined();
            });

            it('defines identity results for identify requests', () => {
                const testIdentifyResults: IdentityResultBody = {
                    mpid: '123',
                    context: 'test-context',
                    is_logged_in: false,
                    is_ephemeral: true,
                    matched_identities: {
                        email: 'test@email.com',
                    },
                };

                expect(testIdentifyResults).toBeDefined();
            });

            it('defines identity results for modify requests', () => {
                const testModifyResults: IdentityModifyResultBody = {
                    change_results: {
                        identity_type: SDKIdentityTypeEnum.email,
                        modified_mpid: '123',
                    },
                };

                expect(testModifyResults).toBeDefined();
            });
        });
    });

    describe('hasExplicitIdentifier', () => {
        it('should return true when SDKConfig.deviceId is provided (e.g. noFunctional: false and partner passed deviceId)', () => {
            const store = {
                deviceId: 'test-device-id',
                SDKConfig: { deviceId: 'test-device-id' },
            };
            expect(hasExplicitIdentifier(store as IStore)).toBe(true);
        });

        it('should return true when userIdentities are provided', () => {
            const store = {
                deviceId: null,
                SDKConfig: {
                    identifyRequest: {
                        userIdentities: { email: 'test@example.com' },
                    },
                },
            };
            expect(hasExplicitIdentifier(store as IStore)).toBe(true);
        });

        it('should return false when no deviceId or userIdentities', () => {
            const store = { deviceId: null, SDKConfig: { identifyRequest: null } };
            expect(hasExplicitIdentifier(store as IStore)).toBe(false);
        });

        it('should return false when userIdentities object is empty', () => {
            const store = {
                deviceId: null,
                SDKConfig: { identifyRequest: { userIdentities: {} } },
            };
            expect(hasExplicitIdentifier(store as IStore)).toBe(false);
        });

        it('should return false when userIdentities has invalid identity with empty string value', () => {
            const store = {
                deviceId: null,
                SDKConfig: {
                    identifyRequest: { userIdentities: { email: '' } },
                },
            };
            expect(hasExplicitIdentifier(store as IStore)).toBe(false);
        });

        it('should return false when userIdentities has invalid identity with null value', () => {
            const store = {
                deviceId: null,
                SDKConfig: {
                    identifyRequest: { userIdentities: { email: null } },
                },
            };
            expect(hasExplicitIdentifier(store as IStore)).toBe(false);
        });

        it('should return false when store.deviceId is set but SDKConfig.deviceId is undefined (noFunctional: true on return visit)', () => {
            const store = {
                deviceId: 'stale-device-id-from-previous-session',
                SDKConfig: { deviceId: undefined, identifyRequest: null },
            };
            expect(hasExplicitIdentifier(store as IStore)).toBe(false);
        });
    });

    describe('isNoFunctionalWithoutId', () => {
        const withIdentifier = {
            SDKConfig: { deviceId: 'test-device-id' },
        } as unknown as IStore;
        const withoutIdentifier = {
            SDKConfig: { identifyRequest: null },
        } as unknown as IStore;
        const consent = (noFunctional: boolean) =>
            ({ getNoFunctional: () => noFunctional } as unknown as CookieConsentManager);

        it('should return false when there is no consent manager', () => {
            expect(
                isNoFunctionalWithoutId({
                    _CookieConsentManager: undefined,
                    _Store: withoutIdentifier,
                })
            ).toBe(false);
        });

        it('should return false when noFunctional is off', () => {
            expect(
                isNoFunctionalWithoutId({
                    _CookieConsentManager: consent(false),
                    _Store: withoutIdentifier,
                })
            ).toBe(false);
        });

        it('should return false when noFunctional is on and an identifier was passed', () => {
            expect(
                isNoFunctionalWithoutId({
                    _CookieConsentManager: consent(true),
                    _Store: withIdentifier,
                })
            ).toBe(false);
        });

        it('should return true when noFunctional is on and no identifier was passed', () => {
            expect(
                isNoFunctionalWithoutId({
                    _CookieConsentManager: consent(true),
                    _Store: withoutIdentifier,
                })
            ).toBe(true);
        });
    });

    describe('webview bridge attribute removal while opted out', () => {
        it('sends removeUserAttribute and removeAllUserAttributes to native when canLog is false', () => {
            const sendToNative = jest.fn();
            const mpInstance = {
                Logger: { error: jest.fn(), verbose: jest.fn(), warning: jest.fn() },
                _Store: { webviewBridgeEnabled: true },
                _SessionManager: { resetSessionTimer: jest.fn() },
                _Helpers: { canLog: jest.fn().mockReturnValue(false) },
                _NativeSdkHelpers: { sendToNative },
            } as unknown as IMParticleWebSDKInstance;

            const identity = new (Identity as any)(mpInstance);
            const user = identity.mParticleUser('test-mpid', true);

            user.removeUserAttribute('tier');
            user.removeAllUserAttributes();

            expect(sendToNative).toHaveBeenNthCalledWith(
                1,
                Constants.NativeSdkPaths.RemoveUserAttribute,
                JSON.stringify({ key: 'tier', value: null })
            );
            expect(sendToNative).toHaveBeenNthCalledWith(
                2,
                Constants.NativeSdkPaths.RemoveAllUserAttributes
            );
        });
    });
});
