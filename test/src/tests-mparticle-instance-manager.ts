import sinon from 'sinon';
import fetchMock from 'fetch-mock/esm/client';
import { expect } from 'chai';
import { urls, MPConfig } from './config/constants';
import Utils from './config/utils';
import { IMParticleInstanceManager } from '../../src/sdkRuntimeModels';
const { 
    findEventFromRequest,
    waitForCondition,
    fetchMockSuccess,
    hasConfigurationReturned
} = Utils;

declare global {
    interface Window {
        mParticle: IMParticleInstanceManager;
    }
}

const mParticle = window.mParticle as IMParticleInstanceManager;;
let mockServer;

function returnEventForMPInstance(calls, apiKey, eventName) {
    const requestsPerApiKey = calls.filter(function(call) {
        return call[0].includes(apiKey);
    });
    return findEventFromRequest(requestsPerApiKey, eventName);
}

describe('mParticle instance manager', () => {
    it('has all public apis on it', () => {
        expect(mParticle.ProductActionType, 'Product Action Type').to.have.keys(
            [
                'Unknown',
                'AddToCart',
                'RemoveFromCart',
                'Checkout',
                'CheckoutOption',
                'Click',
                'ViewDetail',
                'Purchase',
                'Refund',
                'AddToWishlist',
                'RemoveFromWishlist',
                'ViewCart',
                'AddShippingInfo',
                'AddPaymentInfo',
                'PaymentMethodSelected',
                'PaymentAttempted',
                'PaymentSucceeded',
                'PaymentFailed',
                'RefundInitiated',
                'isRoktCommerceType',
                'getName',
                'getExpansionName',
            ]
        );
        expect(mParticle.CommerceEventType, 'Commerce Event Type').to.have.keys(
            [
                'ProductAddToCart',
                'ProductRemoveFromCart',
                'ProductCheckout',
                'ProductCheckoutOption',
                'ProductClick',
                'ProductViewDetail',
                'ProductPurchase',
                'ProductRefund',
                'PromotionView',
                'PromotionClick',
                'ProductAddToWishlist',
                'ProductRemoveFromWishlist',
                'ProductImpression',
            ]
        );
        expect(mParticle.EventType, 'Event Type').to.have.keys([
            'Unknown',
            'Navigation',
            'Location',
            'Search',
            'Transaction',
            'UserContent',
            'UserPreference',
            'Social',
            'Other',
            'Media',
            'getName',
        ]);
        expect(mParticle.PromotionType, 'Promotion Type').to.have.keys([
            'Unknown',
            'PromotionView',
            'PromotionClick',
            'getName',
            'getExpansionName',
        ]);

        expect(mParticle.IdentityType, 'Identity Type').to.have.keys([
            'Other',
            'CustomerId',
            'Facebook',
            'Twitter',
            'Google',
            'Microsoft',
            'Yahoo',
            'Email',
            'FacebookCustomAudienceId',
            'Other2',
            'Other3',
            'Other4',
            'Other5',
            'Other6',
            'Other7',
            'Other8',
            'Other9',
            'Other10',
            'MobileNumber',
            'PhoneNumber2',
            'PhoneNumber3',
            'isValid',
            'getName',
            'getIdentityType',
            'getIdentityName',
            'getValuesAsStrings',
            'getNewIdentitiesByName',
        ]);
        expect(mParticle.Identity, 'Identity').to.have.keys([
            'HTTPCodes',
            'identify',
            'logout',
            'login',
            'modify',
            'getCurrentUser',
            'getAudienceCandidates',
            'getUser',
            'getUsers',
            'aliasUsers',
            'createAliasRequest',
            'search',
        ]);
        expect(mParticle.Identity.HTTPCodes, 'HTTP Codes').to.have.keys([
            'noHttpCoverage',
            'activeIdentityRequest',
            'activeSession',
            'validationIssue',
            'nativeIdentityRequest',
            'loggingDisabledOrMissingAPIKey',
            'tooManyRequests',
        ]);
        expect(mParticle.eCommerce, 'eCommerce').to.have.keys([
            'setCurrencyCode',
            'createProduct',
            'createPromotion',
            'createImpression',
            'createTransactionAttributes',
            'logProductAction',
            'logPurchase',
            'logPromotion',
            'logImpression',
            'expandCommerceEvent',
        ]);
        expect(mParticle.Consent, 'Consent').to.have.keys([
            'createGDPRConsent',
            'createCCPAConsent',
            'createConsentState',
        ]);

        expect(mParticle.sessionManager, 'Session Manager').to.have.keys([
            'getSession',
        ]);

        expect(mParticle, 'mParticle global').to.have.all.keys([
            'Store',
            'getDeviceId',
            'generateHash',
            'sessionManager',
            'isIOS',
            'Identity',
            'IdentityType',
            'EventType',
            'CommerceEventType',
            'PromotionType',
            'ProductActionType',
            'init',
            'setLogLevel',
            'reset',
            '_resetForTests',
            'ready',
            'getVersion',
            'setAppVersion',
            'getAppName',
            'setAppName',
            'getAppVersion',
            'stopTrackingLocation',
            'startTrackingLocation',
            'setPosition',
            'startNewSession',
            'endSession',
            'logBaseEvent',
            'logEvent',
            'logError',
            'logLink',
            'logForm',
            'logPageView',
            'Consent',
            'eCommerce',
            'setSessionAttribute',
            'setOptOut',
            'setIntegrationAttribute',
            'getIntegrationAttributes',
            'addForwarder',
            'configurePixel',
            '_getActiveForwarders',
            '_getIntegrationDelays',
            '_setIntegrationDelay',
            '_BatchValidator',
            '_instances',
            '_isTestEnv',
            '_setWrapperSDKInfo',
            'MPSideloadedKit',
            'config',
            'getInstance',
            'setDeviceId',
            'isInitialized',
            'getEnvironment',
            'upload',
            'Rokt',
            'RoktEvents',
            'captureTiming',
            '_registerErrorReportingService',
            '_registerLoggingService',
            '_cleanUrl',
            '_registerModule',
        ]);
    });

    it('exposes the core URL cleaner to kits', () => {
        expect(
            mParticle._cleanUrl(
                'https://shop.example.com/a?email=a%40b.com&page=2#top',
                'full'
            )
        ).to.equal('https://shop.example.com/a?page=2#top');
        expect(
            mParticle._cleanUrl(
                'https://shop.example.com/a?page=2#top',
                'path'
            )
        ).to.equal('https://shop.example.com/a');
        expect(
            mParticle._cleanUrl(
                'https://shop.example.com/orders/12345678?page=2',
                'path'
            )
        ).to.equal('https://shop.example.com/orders/*');
    });

    describe('multiple instances testing', () => {
        beforeEach(() => {
            //remove each of the instance's localStorage
            localStorage.removeItem('mprtcl-v4_wtTest1');
            localStorage.removeItem('mprtcl-v4_wtTest2');
            localStorage.removeItem('mprtcl-v4_wtTest3');
            localStorage.removeItem('mprtcl-prodv4_wtTest1');
            localStorage.removeItem('mprtcl-prodv4_wtTest2');
            localStorage.removeItem('mprtcl-prodv4_wtTest3');

            mParticle._resetForTests(MPConfig);
            fetchMock.restore();
            fetchMock.config.overwriteRoutes = true;

            mockServer = sinon.createFakeServer();
            mockServer.respondImmediately = true;

            //config default instance
            fetchMock.get(
                'https://jssdkcdns.mparticle.com/JS/v2/apiKey1/config?env=0',
                {
                    status: 200,
                    body: JSON.stringify({ workspaceToken: 'wtTest1' }),
                }
            );

            //config instance 2
            fetchMock.get(
                'https://jssdkcdns.mparticle.com/JS/v2/apiKey2/config?env=0',
                {
                    status: 200,
                    body: JSON.stringify({ workspaceToken: 'wtTest2' }),
                }
            );

            //config instance 3
            fetchMock.get(
                'https://jssdkcdns.mparticle.com/JS/v2/apiKey3/config?env=0',
                {
                    status: 200,
                    body: JSON.stringify({ workspaceToken: 'wtTest3' }),
                }
            );

            // default instance event mock
            fetchMock.post(
                'https://jssdks.mparticle.com/v3/JS/apiKey1/events',
                200
            );
            fetchMock.post(
                'https://jssdks.mparticle.com/v3/JS/apiKey2/events',
                200
            );
            fetchMock.post(
                'https://jssdks.mparticle.com/v3/JS/apiKey3/events',
                200
            );

            // identity mock
            fetchMockSuccess(urls.identify, {
                mpid: 'testMPID',
                is_logged_in: false,
            });

            window.mParticle.config.requestConfig = true;
            delete window.mParticle.config.workspaceToken;

            mParticle.init('apiKey1', window.mParticle.config);
            mParticle.init('apiKey2', window.mParticle.config, 'instance2');
            mParticle.init('apiKey3', window.mParticle.config, 'instance3');
        });

        afterEach(function() {
            mockServer.restore();
            fetchMock.restore();
            sinon.restore();
        });

        it('uses the correct instance name to identify an instance', async () => {
            await waitForCondition(() => (
                mParticle.getInstance('default_instance')._Store.configurationLoaded === true &&
                mParticle.getInstance('instance2')._Store.configurationLoaded === true &&
                mParticle.getInstance('instance3')._Store.configurationLoaded === true
            ));

            expect(mParticle.getInstance('default_instance')._instanceName).to.equal('default_instance');
            expect(mParticle.getInstance('instance2')._instanceName).to.equal('instance2');
            expect(mParticle.getInstance('instance3')._instanceName).to.equal('instance3');
        });

        it('creates multiple instances with their own cookies', async () => {
            // hasConfigurationReturned only covers the default instance;
            // instance 2/3 cookies can still be unset on slow VMs.
            await waitForCondition(() => {
                const cookies1 = window.localStorage.getItem('mprtcl-v4_wtTest1');
                const cookies2 = window.localStorage.getItem('mprtcl-v4_wtTest2');
                const cookies3 = window.localStorage.getItem('mprtcl-v4_wtTest3');
                return (
                    cookies1?.includes('apiKey1') &&
                    cookies2?.includes('apiKey2') &&
                    cookies3?.includes('apiKey3')
                );
            });
        });

        it('logs events to their own instances', async () => {
            await waitForCondition(() => {
                return (
                    mParticle.getInstance('default_instance')._Store
                        .configurationLoaded === true &&
                    mParticle.getInstance('instance2')._Store
                        .configurationLoaded === true &&
                    mParticle.getInstance('instance3')._Store
                        .configurationLoaded === true
                );
            });

            mParticle.getInstance('default_instance').logEvent('hi1');
            mParticle.getInstance('instance2').logEvent('hi2');
            mParticle.getInstance('instance3').logEvent('hi3');
            
            let instance1Event, instance2Event, instance3Event;
            let instance1EventsFail1, instance1EventsFail2;
            let instance2EventsFail1, instance2EventsFail2;
            let instance3EventsFail1, instance3EventsFail2;

            await waitForCondition(() => {
                instance1Event = returnEventForMPInstance(fetchMock.calls(), 'apiKey1', 'hi1');
                instance2Event = returnEventForMPInstance(fetchMock.calls(), 'apiKey2', 'hi2');
                instance3Event = returnEventForMPInstance(fetchMock.calls(), 'apiKey3', 'hi3');
                
                instance1EventsFail1 = returnEventForMPInstance(fetchMock.calls(), 'apiKey1', 'hi2');
                instance1EventsFail2 = returnEventForMPInstance(fetchMock.calls(), 'apiKey1', 'hi3');
                instance2EventsFail1 = returnEventForMPInstance(fetchMock.calls(), 'apiKey2', 'hi1');
                instance2EventsFail2 = returnEventForMPInstance(fetchMock.calls(), 'apiKey2', 'hi3');
                instance3EventsFail1 = returnEventForMPInstance(fetchMock.calls(), 'apiKey3', 'hi1');
                instance3EventsFail2 = returnEventForMPInstance(fetchMock.calls(), 'apiKey3', 'hi2');
                
                return instance1Event && instance2Event && instance3Event &&
                       !instance1EventsFail1 && !instance1EventsFail2 &&
                       !instance2EventsFail1 && !instance2EventsFail2 &&
                       !instance3EventsFail1 && !instance3EventsFail2;
            });
            
            expect(instance1Event).to.be.ok;
            expect(instance2Event).to.be.ok;
            expect(instance3Event).to.be.ok;

            expect(instance1EventsFail1).to.not.be.ok;
            expect(instance1EventsFail2).to.not.be.ok;
            expect(instance2EventsFail1).to.not.be.ok;
            expect(instance2EventsFail2).to.not.be.ok;
            expect(instance3EventsFail1).to.not.be.ok;
            expect(instance3EventsFail2).to.not.be.ok;
        });

        it('logs purchase events to their own instances', async () => {
            const prodattr1 = {
                journeyType: 'testjourneytype1',
                eventMetric1: 'metric2',
            };
            const prodattr2 = {
                'hit-att2': 'hit-att2-type',
                prodMetric1: 'metric1',
            };

            const product1 = mParticle.eCommerce.createProduct(
                'iphone',
                'iphoneSKU',
                999,
                1,
                'variant',
                'category',
                'brand',
                1,
                'coupon',
                prodattr1
            );
            const product2 = mParticle.eCommerce.createProduct(
                'galaxy',
                'galaxySKU',
                799,
                1,
                'variant',
                'category',
                'brand',
                1,
                'coupon',
                prodattr2
            );

            const ta = mParticle.eCommerce.createTransactionAttributes(
                'TAid1',
                'aff1',
                'coupon',
                1798,
                10,
                5
            );

            await waitForCondition(hasConfigurationReturned);

            mParticle
                .getInstance()
                .eCommerce.logProductAction(mParticle.ProductActionType.Purchase, [product1, product2], {}, {}, ta);

            let instance1Event, instance2Event, instance3Event;

            await waitForCondition(() => {
                instance1Event = returnEventForMPInstance(fetchMock.calls(), 'apiKey1', 'purchase');
                instance2Event = returnEventForMPInstance(fetchMock.calls(), 'apiKey2', 'purchase');
                instance3Event = returnEventForMPInstance(fetchMock.calls(), 'apiKey3', 'purchase');

                return instance1Event && !instance2Event && !instance3Event;
            });

            expect(instance1Event).to.be.ok;
            expect(instance2Event).to.not.be.ok;
            expect(instance3Event).to.not.be.ok;

            mParticle
                .getInstance('instance2')
                .eCommerce.logProductAction(mParticle.ProductActionType.Purchase, [product1, product2], {}, {}, ta);

            await waitForCondition(() => {
                instance2Event = returnEventForMPInstance(fetchMock.calls(), 'apiKey2', 'purchase');
                instance3Event = returnEventForMPInstance(fetchMock.calls(), 'apiKey3', 'purchase');
                return instance2Event && !instance3Event;
            });

            expect(instance2Event).to.be.ok;
            expect(instance3Event).to.not.be.ok;

            mParticle
                .getInstance('instance3')
                .eCommerce.logProductAction(mParticle.ProductActionType.Purchase, [product1, product2], {}, {}, ta);

            await waitForCondition(() => {
                instance3Event = returnEventForMPInstance(fetchMock.calls(), 'apiKey3', 'purchase');
                return instance3Event;
            });

            expect(instance3Event).to.be.ok;
        });
    });
});
