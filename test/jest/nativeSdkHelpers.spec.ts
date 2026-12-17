import Constants from '../../src/constants';
import NativeSdkHelpers from '../../src/nativeSdkHelpers';
import {
    IAndroidNativeBridge,
    INativeSdkHelpers,
} from '../../src/nativeSdkHelpers.interfaces';
import { IMParticleWebSDKInstance } from '../../src/mp-instance';

describe('NativeSdkHelpers v1 Android bridge', () => {
    let sdkConfig: { useNativeSdk: boolean; isIOS: boolean };
    let verbose: jest.Mock;
    let helpers: INativeSdkHelpers;

    function createBridge(): IAndroidNativeBridge & { logEvent: jest.Mock } {
        return { logEvent: jest.fn() };
    }

    beforeEach(() => {
        delete window.mParticleAndroid;
        sdkConfig = { useNativeSdk: false, isIOS: false };
        verbose = jest.fn();
        helpers = new NativeSdkHelpers(({
            _Store: { SDKConfig: sdkConfig },
            Logger: { verbose, warning: jest.fn(), error: jest.fn() },
        } as unknown) as IMParticleWebSDKInstance);
        helpers.sendViaIframeToIOS = jest.fn();
    });

    afterEach(() => {
        delete window.mParticleAndroid;
    });

    describe('isBridgeV1Available', () => {
        it('is true for a bridge that is an own property of window', () => {
            window.mParticleAndroid = createBridge();

            expect(helpers.isBridgeV1Available()).toBe(true);
        });

        it('is false when window.mParticleAndroid is absent', () => {
            expect('mParticleAndroid' in window).toBe(false);
            expect(helpers.isBridgeV1Available()).toBe(false);

            window.mParticleAndroid = createBridge();
            expect(
                helpers.isBridgeV1Available(),
                'with an own-property bridge'
            ).toBe(true);
        });

        it.each([
            ['null', null],
            ['undefined', undefined],
            ['an empty string', ''],
        ])('is false for an own property holding %s', (_label, value) => {
            window.mParticleAndroid = createBridge();
            expect(
                helpers.isBridgeV1Available(),
                'with an own-property bridge'
            ).toBe(true);

            window.mParticleAndroid = (value as unknown) as IAndroidNativeBridge;

            expect(
                Object.prototype.hasOwnProperty.call(window, 'mParticleAndroid'),
                'own property'
            ).toBe(true);
            expect(helpers.isBridgeV1Available()).toBe(false);
        });

        it.each([['useNativeSdk'], ['isIOS']])(
            'is true when %s is set, with no Android bridge on window',
            configKey => {
                expect(
                    helpers.isBridgeV1Available(),
                    'with neither setting'
                ).toBe(false);

                sdkConfig[configKey as keyof typeof sdkConfig] = true;

                expect('mParticleAndroid' in window).toBe(false);
                expect(helpers.isBridgeV1Available()).toBe(true);
            }
        );
    });

    describe('sendViaBridgeV1', () => {
        it('calls the path on a bridge that is an own property of window', () => {
            const bridge = createBridge();
            window.mParticleAndroid = bridge;

            helpers.sendViaBridgeV1('logEvent', '{"EventName":"a"}');

            expect(bridge.logEvent).toHaveBeenCalledTimes(1);
            expect(bridge.logEvent).toHaveBeenCalledWith('{"EventName":"a"}');
            expect(verbose).toHaveBeenCalledWith(
                expect.stringContaining('logEvent')
            );
        });

        it('falls back to the iOS iframe when the own-property bridge lacks the path and isIOS is set', () => {
            const bridge = createBridge();
            window.mParticleAndroid = bridge;

            helpers.sendViaBridgeV1('upload', '');
            expect(helpers.sendViaIframeToIOS).not.toHaveBeenCalled();

            sdkConfig.isIOS = true;
            helpers.sendViaBridgeV1('upload', '');

            expect(helpers.sendViaIframeToIOS).toHaveBeenCalledWith(
                'upload',
                ''
            );
            expect(bridge.logEvent).not.toHaveBeenCalled();
        });

        it('sends nothing when window.mParticleAndroid is absent and isIOS is not set', () => {
            expect('mParticleAndroid' in window).toBe(false);

            expect(() =>
                helpers.sendViaBridgeV1('logEvent', '{"EventName":"a"}')
            ).not.toThrow();
            expect(helpers.sendViaIframeToIOS).not.toHaveBeenCalled();
            expect(verbose).not.toHaveBeenCalled();

            sdkConfig.isIOS = true;
            helpers.sendViaBridgeV1('logEvent', '{"EventName":"a"}');
            expect(helpers.sendViaIframeToIOS).toHaveBeenCalledWith(
                'logEvent',
                '{"EventName":"a"}'
            );
        });
    });

    describe('sendToNative Android attribute removal dispatch', () => {
        const v2BridgeName = 'testBridge';
        const v2WindowKey = 'mParticleAndroid_' + v2BridgeName + '_v2';

        function createRemovalBridge(): IAndroidNativeBridge & {
            removeAllUserAttributes: jest.Mock;
            removeUserAttribute: jest.Mock;
        } {
            return {
                removeAllUserAttributes: jest.fn(),
                removeUserAttribute: jest.fn(),
            };
        }

        function createDispatcher(storeOverrides: {
            bridgeV1Available: boolean;
            bridgeV2Available: boolean;
            minWebviewBridgeVersion: number;
            requiredWebviewBridgeName?: string;
        }): INativeSdkHelpers {
            return new NativeSdkHelpers(({
                _Store: {
                    bridgeV1Available: storeOverrides.bridgeV1Available,
                    bridgeV2Available: storeOverrides.bridgeV2Available,
                    SDKConfig: {
                        useNativeSdk: false,
                        isIOS: false,
                        minWebviewBridgeVersion:
                            storeOverrides.minWebviewBridgeVersion,
                        requiredWebviewBridgeName:
                            storeOverrides.requiredWebviewBridgeName,
                    },
                },
                Logger: { verbose: jest.fn(), warning: jest.fn(), error: jest.fn() },
            } as unknown) as IMParticleWebSDKInstance);
        }

        beforeEach(() => {
            delete (window as unknown as Record<string, unknown>)[v2WindowKey];
        });

        afterEach(() => {
            delete (window as unknown as Record<string, unknown>)[v2WindowKey];
        });

        it('invokes Android V1 removeAllUserAttributes with zero arguments and preserves single-attribute payload', () => {
            const bridge = createRemovalBridge();
            window.mParticleAndroid = bridge;
            const dispatcher = createDispatcher({
                bridgeV1Available: true,
                bridgeV2Available: false,
                minWebviewBridgeVersion: 1,
            });
            const payload = JSON.stringify({ key: 'tier', value: null });

            dispatcher.sendToNative(
                Constants.NativeSdkPaths.RemoveAllUserAttributes
            );
            dispatcher.sendToNative(
                Constants.NativeSdkPaths.RemoveUserAttribute,
                payload
            );

            expect(bridge.removeAllUserAttributes).toHaveBeenCalledTimes(1);
            expect(bridge.removeAllUserAttributes.mock.calls[0]).toHaveLength(0);
            expect(bridge.removeAllUserAttributes).toHaveBeenCalledWith();
            expect(bridge.removeUserAttribute).toHaveBeenCalledTimes(1);
            expect(bridge.removeUserAttribute.mock.calls[0]).toEqual([payload]);
        });

        it('invokes Android V2 removeAllUserAttributes with zero arguments and preserves single-attribute payload', () => {
            const bridge = createRemovalBridge();
            (window as unknown as Record<string, unknown>)[v2WindowKey] = bridge;
            const dispatcher = createDispatcher({
                bridgeV1Available: false,
                bridgeV2Available: true,
                minWebviewBridgeVersion: 2,
                requiredWebviewBridgeName: v2BridgeName,
            });
            const payload = JSON.stringify({ key: 'tier', value: null });

            dispatcher.sendToNative(
                Constants.NativeSdkPaths.RemoveAllUserAttributes
            );
            dispatcher.sendToNative(
                Constants.NativeSdkPaths.RemoveUserAttribute,
                payload
            );

            expect(bridge.removeAllUserAttributes).toHaveBeenCalledTimes(1);
            expect(bridge.removeAllUserAttributes.mock.calls[0]).toHaveLength(0);
            expect(bridge.removeAllUserAttributes).toHaveBeenCalledWith();
            expect(bridge.removeUserAttribute).toHaveBeenCalledTimes(1);
            expect(bridge.removeUserAttribute.mock.calls[0]).toEqual([payload]);
        });
    });
});
