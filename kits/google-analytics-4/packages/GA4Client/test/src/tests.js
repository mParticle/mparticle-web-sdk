// If we are testing this in a browser runner, sinon is loaded via script tag
if (typeof require !== 'undefined') {
    var sinon = require('sinon');
}

/* eslint-disable no-undef*/
describe('Google Analytics 4 Event', function () {
    // -------------------DO NOT EDIT ANYTHING BELOW THIS LINE-----------------------
    var MessageType = {
            SessionStart: 1,
            SessionEnd: 2,
            PageView: 3,
            PageEvent: 4,
            CrashReport: 5,
            OptOut: 6,
            AppStateTransition: 10,
            Profile: 14,
            Commerce: 16,
        },
        EventType = {
            Unknown: 0,
            Navigation: 1,
            Location: 2,
            Search: 3,
            Transaction: 4,
            UserContent: 5,
            UserPreference: 6,
            Social: 7,
            Other: 8,
            Media: 9,
            getName: function () {
                return 'blahblah';
            },
        },
        CommerceEventType = {
            Unknown: 0,
            ProductAddToCart: 10,
            ProductRemoveFromCart: 11,
            ProductCheckout: 12,
            ProductCheckoutOption: 13,
            ProductClick: 14,
            ProductViewDetail: 15,
            ProductPurchase: 16,
            ProductRefund: 17,
            PromotionView: 18,
            PromotionClick: 19,
            ProductAddToWishlist: 20,
            ProductRemoveFromWishlist: 21,
            ProductImpression: 22,
        },
        ProductActionType = {
            Unknown: 0,
            AddToCart: 1,
            RemoveFromCart: 2,
            Checkout: 3,
            CheckoutOption: 4,
            Click: 5,
            ViewDetail: 6,
            Purchase: 7,
            Refund: 8,
            AddToWishlist: 9,
            RemoveFromWishlist: 10,
        },
        PromotionActionType = {
            Unknown: 0,
            PromotionClick: 1,
            PromotionView: 2,
        },
        IdentityType = {
            Other: 0,
            CustomerId: 1,
            Facebook: 2,
            Twitter: 3,
            Google: 4,
            Microsoft: 5,
            Yahoo: 6,
            Email: 7,
            Alias: 8,
            FacebookCustomAudienceId: 9,
        },
        ReportingService = function () {
            var self = this;

            this.id = null;
            this.event = null;

            this.cb = function (forwarder, event) {
                self.id = forwarder.id;
                self.event = event;
            };

            this.reset = function () {
                this.id = null;
                this.event = null;
            };
        },
        reportService = new ReportingService();

    // -------------------DO NOT EDIT ANYTHING ABOVE THIS LINE-----------------------
    // -------------------START EDITING BELOW:-----------------------
    // -------------------mParticle stubs - Add any additional stubbing to our methods as needed-----------------------
    mParticle.Identity = {
        getCurrentUser: function () {
            return {
                getMPID: function () {
                    return '123';
                },
                getUserIdentities: function () {
                    return {
                        userIdentities: {
                            customerid: 'abc',
                        },
                    };
                },
                getConsentState: function () {
                    return {
                        getGDPRConsentState: function () {
                            return {
                                some_consent: {
                                    Consented: false,
                                    Timestamp: 1,
                                    Document: 'some_consent',
                                },
                                test_consent: {
                                    Consented: false,
                                    Timestamp: 1,
                                    Document: 'test_consent',
                                },
                                functionality_consent: {
                                    Consented: false,
                                    Timestamp: 1,
                                    Document: 'functionality_consent',
                                },
                                personalization_consent: {
                                    Consented: false,
                                    Timestamp: 1,
                                    Document: 'personalization_consent',
                                },
                                security_consent: {
                                    Consented: false,
                                    Timestamp: 1,
                                    Document: 'security_consent',
                                },
                            };
                        },
                    };
                },
            };
        },
    };
    // -------------------START EDITING BELOW:-----------------------
    var mockGA4EventForwarder = function () {
        var self = this;

        // create properties for each type of event you want tracked, see below for examples
        this.trackCustomEventCalled = false;
        this.logPurchaseEventCalled = false;
        this.initializeCalled = false;

        this.trackCustomName = null;
        this.logPurchaseName = null;
        this.apiKey = null;
        this.appId = null;
        this.userId = null;
        this.userAttributes = {};
        this.userIdField = null;

        this.eventProperties = [];
        this.purchaseEventProperties = [];

        // stub your different methods to ensure they are being called properly
        this.initialize = function (appId, apiKey) {
            self.initializeCalled = true;
            self.apiKey = apiKey;
            self.appId = appId;
        };

        this.stubbedTrackingMethod = function (name, eventProperties) {
            self.trackCustomEventCalled = true;
            self.trackCustomName = name;
            self.eventProperties.push(eventProperties);
            // Return true to indicate event should be reported
            return true;
        };

        this.stubbedUserAttributeSettingMethod = function (userAttributes) {
            self.userId = id;
            userAttributes = userAttributes || {};
            if (Object.keys(userAttributes).length) {
                for (var key in userAttributes) {
                    if (userAttributes[key] === null) {
                        delete self.userAttributes[key];
                    } else {
                        self.userAttributes[key] = userAttributes[key];
                    }
                }
            }
        };

        this.stubbedUserLoginMethod = function (id) {
            self.userId = id;
        };
    };

    var kitSettings = {
        clientKey: '123456',
        appId: 'abcde',
        externalUserIdentityType: 'customerId',
        measurementId: 'testMeasurementId',
    };

    describe('initialization', function () {
        it('should initialize gtag and the dataLayer', function (done) {
            (typeof window.gtag === 'undefined').should.be.true();
            (typeof window.dataLayer === 'undefined').should.be.true();
            window.mockGA4EventForwarder = new mockGA4EventForwarder();
            // Include any specific settings that is required for initializing your SDK here
            mParticle.forwarder.init(kitSettings, reportService.cb, true);

            window.gtag.should.be.ok();
            window.dataLayer.should.be.ok();

            done();
        });

        it('should initialize with a measurement id as `client_id`', function (done) {
            window.mockGA4EventForwarder = new mockGA4EventForwarder();
            mParticle.forwarder.init(kitSettings, reportService.cb, true);

            window.gtag.should.be.ok();
            window.dataLayer.should.be.ok();
            window.dataLayer[2][0].should.eql('get');
            window.dataLayer[2][1].should.eql('testMeasurementId');
            window.dataLayer[2][2].should.eql('client_id');

            done();
        });

        it('should set the measurement ID as an Integration Attribute', function (done) {
            var sandbox = sinon.createSandbox();
            var mPStub = sinon.stub(window.mParticle);

            // Kit init requires checking SDK version, which in turn requires
            // the SDK to be initialized. The actual version number is not
            // relevant to capturing measurment ID.
            mPStub.getVersion.returns('X.XX.X');

            window.mockGA4EventForwarder = new mockGA4EventForwarder();

            mParticle.forwarder.init(kitSettings, reportService.cb, true);

            // GTAG will normally trigger every callback in the DataLayer
            // asynchronously. However, since we are mocking GTAG within our tests,
            // we need to manually trigger the callback directly to verify that
            // mParticle.setIntegrationAttribute is eventually called with
            // clientID via GTAG.
            // The specific 'get' request is index 2, and the callback is
            // index 3. We are manually passing a string into the callback
            // as GTAG seems to hash the id internally.
            dataLayer[2][3]('test-client-id');

            // Verify that data later triggers setClientId
            mPStub.setIntegrationAttribute.calledWith(160, {
                client_id: 'test-client-id',
            });

            // Set Integration Delay should be called twice upon init
            // First, as true, then false after client ID is registered
            mPStub._setIntegrationDelay.getCall(0).calledWith(160, true);
            mPStub._setIntegrationDelay.getCall(1).calledWith(160, false);

            sandbox.restore();
            done();
        });
    });

    describe('forwarder mapping', function () {
        beforeEach(function () {
            window.dataLayer = [];
            window.mockGA4EventForwarder = new mockGA4EventForwarder();
            mParticle.forwarder.init(kitSettings, reportService.cb, true, null);
            window.gtag = function () {
                window.dataLayer.push(Array.prototype.slice.call(arguments));
            };
            window.dataLayer = [];
        });

        it('should set user attribute', function (done) {
            mParticle.forwarder.setUserAttribute('foo', 'bar');
            var result = ['set', 'user_properties', { foo: 'bar' }];
            window.dataLayer[0].should.eql(result);

            done();
        });

        it('should remove user attribute', function (done) {
            mParticle.forwarder.removeUserAttribute('bar');
            var result = ['set', 'user_properties', { bar: null }];
            window.dataLayer[0].should.eql(result);

            done();
        });

        describe('ecommerce mapping', function () {
            var result;
            beforeEach(function () {
                result = [
                    'event',
                    'event_type_to_be_updated',
                    {
                        currency: 'USD',
                        value: 100,
                        items: [
                            {
                                coupon: 'coupon',
                                item_brand: 'brand',
                                item_category: 'category',
                                item_id: 'iphoneSKU',
                                item_name: 'iphone',
                                item_variant: 'variant',
                                index: 1,
                                price: 999,
                                quantity: 1,
                                total_amount: 999,
                                eventMetric1: 'metric2',
                                journeyType: 'testjourneytype1',
                            },
                            {
                                eventMetric1: 'metric1',
                                journeyType: 'testjourneytype2',
                                coupon: 'coupon',
                                item_brand: 'brand',
                                item_category: 'category',
                                item_id: 'iphoneSKU',
                                item_name: 'iphone',
                                item_variant: 'variant',
                                index: 1,
                                price: 999,
                                quantity: 1,
                                total_amount: 999,
                            },
                        ],
                        send_to: 'testMeasurementId',
                    },
                ];

                window.dataLayer = [];
            });

            it('should map MP AddToCart commerce event to GA4 add_to_cart event', function (done) {
                mParticle.forwarder.process({
                    CurrencyCode: 'USD',
                    EventName: 'Test Purchase Event',
                    EventDataType: MessageType.Commerce,
                    EventCategory: CommerceEventType.ProductAddToCart,
                    CustomFlags: { 'GA4.Value': 100 },
                    ProductAction: {
                        ProductActionType: ProductActionType.AddToCart,
                        ProductList: [
                            {
                                Attributes: {
                                    eventMetric1: 'metric2',
                                    journeyType: 'testjourneytype1',
                                },
                                Brand: 'brand',
                                Category: 'category',
                                CouponCode: 'coupon',
                                Name: 'iphone',
                                Position: 1,
                                Price: 999,
                                Quantity: 1,
                                Sku: 'iphoneSKU',
                                TotalAmount: 999,
                                Variant: 'variant',
                            },
                            {
                                Attributes: {
                                    eventMetric1: 'metric1',
                                    journeyType: 'testjourneytype2',
                                },
                                Brand: 'brand',
                                Category: 'category',
                                CouponCode: 'coupon',
                                Name: 'iphone',
                                Position: 1,
                                Price: 999,
                                Quantity: 1,
                                Sku: 'iphoneSKU',
                                TotalAmount: 999,
                                Variant: 'variant',
                            },
                        ],
                        TaxAmount: 40,
                        ShippingAmount: 10,
                        CouponCode: 'coupon',
                    },
                });

                result[1] = 'add_to_cart';
                window.dataLayer[0].should.eql(result);

                done();
            });

            it('should map MP RemoveFromCart commerce event to GA4 remove_from_cart event', function (done) {
                mParticle.forwarder.process({
                    CurrencyCode: 'USD',
                    EventName: 'Test Purchase Event',
                    EventDataType: MessageType.Commerce,
                    EventCategory: CommerceEventType.ProductRemoveFromCart,
                    CustomFlags: { 'GA4.Value': 100 },
                    ProductAction: {
                        ProductActionType: ProductActionType.RemoveFromCart,
                        ProductList: [
                            {
                                Attributes: {
                                    eventMetric1: 'metric2',
                                    journeyType: 'testjourneytype1',
                                },
                                Brand: 'brand',
                                Category: 'category',
                                CouponCode: 'coupon',
                                Name: 'iphone',
                                Position: 1,
                                Price: 999,
                                Quantity: 1,
                                Sku: 'iphoneSKU',
                                TotalAmount: 999,
                                Variant: 'variant',
                            },
                            {
                                Attributes: {
                                    eventMetric1: 'metric1',
                                    journeyType: 'testjourneytype2',
                                },
                                Brand: 'brand',
                                Category: 'category',
                                CouponCode: 'coupon',
                                Name: 'iphone',
                                Position: 1,
                                Price: 999,
                                Quantity: 1,
                                Sku: 'iphoneSKU',
                                TotalAmount: 999,
                                Variant: 'variant',
                            },
                        ],
                        TotalAmount: 450,
                        TaxAmount: 40,
                        ShippingAmount: 10,
                        CouponCode: 'couponCode',
                    },
                });

                result[1] = 'remove_from_cart';
                window.dataLayer[0].should.eql(result);

                done();
            });

            it('should map MP Checkout commerce event to GA4 begin_checkout event', function (done) {
                mParticle.forwarder.process({
                    CurrencyCode: 'USD',
                    EventName: 'Test Purchase Event',
                    EventDataType: MessageType.Commerce,
                    EventCategory: CommerceEventType.ProductCheckout,
                    CustomFlags: { 'GA4.Value': 100 },
                    ProductAction: {
                        ProductActionType: ProductActionType.ProductCheckout,
                        ProductList: [
                            {
                                Attributes: {
                                    eventMetric1: 'metric2',
                                    journeyType: 'testjourneytype1',
                                },
                                Brand: 'brand',
                                Category: 'category',
                                CouponCode: 'coupon',
                                Name: 'iphone',
                                Position: 1,
                                Price: 999,
                                Quantity: 1,
                                Sku: 'iphoneSKU',
                                TotalAmount: 999,
                                Variant: 'variant',
                            },
                            {
                                Attributes: {
                                    eventMetric1: 'metric1',
                                    journeyType: 'testjourneytype2',
                                },
                                Brand: 'brand',
                                Category: 'category',
                                CouponCode: 'coupon',
                                Name: 'iphone',
                                Position: 1,
                                Price: 999,
                                Quantity: 1,
                                Sku: 'iphoneSKU',
                                TotalAmount: 999,
                                Variant: 'variant',
                            },
                        ],
                        TotalAmount: 450,
                        TaxAmount: 40,
                        ShippingAmount: 10,
                        CouponCode: 'couponCode',
                    },
                });

                result[1] = 'begin_checkout';
                result[2].coupon = 'couponCode';
                window.dataLayer[0].should.eql(result);

                done();
            });

            it('should map MP Purchase commerce event to GA4 purchase event', function (done) {
                mParticle.forwarder.process({
                    CurrencyCode: 'USD',
                    EventName: 'Test Purchase Event',
                    EventDataType: MessageType.Commerce,
                    EventCategory: CommerceEventType.ProductPurchase,
                    ProductAction: {
                        ProductActionType: ProductActionType.ProductPurchase,
                        ProductList: [
                            {
                                Attributes: {
                                    eventMetric1: 'metric2',
                                    journeyType: 'testjourneytype1',
                                },
                                Brand: 'brand',
                                Category: 'category',
                                CouponCode: 'coupon',
                                Name: 'iphone',
                                Position: 1,
                                Price: 999,
                                Quantity: 1,
                                Sku: 'iphoneSKU',
                                TotalAmount: 999,
                                Variant: 'variant',
                            },
                            {
                                Attributes: {
                                    eventMetric1: 'metric1',
                                    journeyType: 'testjourneytype2',
                                },
                                Brand: 'brand',
                                Category: 'category',
                                CouponCode: 'coupon',
                                Name: 'iphone',
                                Position: 1,
                                Price: 999,
                                Quantity: 1,
                                Sku: 'iphoneSKU',
                                TotalAmount: 999,
                                Variant: 'variant',
                            },
                        ],
                        Affiliation: 'foo-affiliation-id',
                        TransactionId: 'foo-transaction-id',
                        TotalAmount: 450,
                        TaxAmount: 40,
                        ShippingAmount: 10,
                        CouponCode: 'couponCode',
                    },
                });

                result[1] = 'purchase';
                result[2].coupon = 'couponCode';
                result[2].transaction_id = 'foo-transaction-id';
                result[2].items[0].affiliation = 'foo-affiliation-id';
                result[2].items[1].affiliation = 'foo-affiliation-id';
                result[2].shipping = 10;
                result[2].tax = 40;
                result[2].value = 450;
                window.dataLayer[0].should.eql(result);

                done();
            });

            it('should map MP Refund commerce event to GA4 refund event', function (done) {
                mParticle.forwarder.process({
                    CurrencyCode: 'USD',
                    EventName: 'Test Purchase Event',
                    EventDataType: MessageType.Commerce,
                    EventCategory: CommerceEventType.ProductRefund,
                    ProductAction: {
                        ProductActionType: ProductActionType.ProductRefund,
                        ProductList: [
                            {
                                Attributes: {
                                    eventMetric1: 'metric2',
                                    journeyType: 'testjourneytype1',
                                },
                                Brand: 'brand',
                                Category: 'category',
                                CouponCode: 'coupon',
                                Name: 'iphone',
                                Position: 1,
                                Price: 999,
                                Quantity: 1,
                                Sku: 'iphoneSKU',
                                TotalAmount: 999,
                                Variant: 'variant',
                            },
                            {
                                Attributes: {
                                    eventMetric1: 'metric1',
                                    journeyType: 'testjourneytype2',
                                },
                                Brand: 'brand',
                                Category: 'category',
                                CouponCode: 'coupon',
                                Name: 'iphone',
                                Position: 1,
                                Price: 999,
                                Quantity: 1,
                                Sku: 'iphoneSKU',
                                TotalAmount: 999,
                                Variant: 'variant',
                            },
                        ],
                        Affiliation: 'foo-affiliation-id',
                        TransactionId: 'foo-transaction-id',
                        TotalAmount: 450,
                        TaxAmount: 40,
                        ShippingAmount: 10,
                        CouponCode: 'couponCode',
                    },
                });

                result[1] = 'refund';
                result[2].coupon = 'couponCode';
                result[2].transaction_id = 'foo-transaction-id';
                result[2].items[0].affiliation = 'foo-affiliation-id';
                result[2].items[1].affiliation = 'foo-affiliation-id';
                result[2].shipping = 10;
                result[2].tax = 40;
                result[2].value = 450;
                window.dataLayer[0].should.eql(result);

                done();
            });

            it('should map MP AddToWishlist commerce event to GA4 add_to_wishlist event', function (done) {
                mParticle.forwarder.process({
                    CurrencyCode: 'USD',
                    EventName: 'Test Purchase Event',
                    EventDataType: MessageType.Commerce,
                    EventCategory: CommerceEventType.ProductAddToWishlist,
                    ProductAction: {
                        ProductActionType: ProductActionType.AddToWishlist,
                        ProductList: [
                            {
                                Attributes: {
                                    eventMetric1: 'metric2',
                                    journeyType: 'testjourneytype1',
                                },
                                Brand: 'brand',
                                Category: 'category',
                                CouponCode: 'coupon',
                                Name: 'iphone',
                                Position: 1,
                                Price: 999,
                                Quantity: 1,
                                Sku: 'iphoneSKU',
                                TotalAmount: 999,
                                Variant: 'variant',
                            },
                            {
                                Attributes: {
                                    eventMetric1: 'metric1',
                                    journeyType: 'testjourneytype2',
                                },
                                Brand: 'brand',
                                Category: 'category',
                                CouponCode: 'coupon',
                                Name: 'iphone',
                                Position: 1,
                                Price: 999,
                                Quantity: 1,
                                Sku: 'iphoneSKU',
                                TotalAmount: 999,
                                Variant: 'variant',
                            },
                        ],
                        TotalAmount: 450,
                        TaxAmount: 40,
                        ShippingAmount: 10,
                        CouponCode: 'couponCode',
                    },
                });

                result[1] = 'add_to_wishlist';
                result[2].value = 450;
                window.dataLayer[0].should.eql(result);

                done();
            });

            it('should map MP ViewDetail commerce event to GA4 view_item event', function (done) {
                mParticle.forwarder.process({
                    CurrencyCode: 'USD',
                    EventName: 'Test Purchase Event',
                    EventDataType: MessageType.Commerce,
                    EventCategory: CommerceEventType.ProductViewDetail,
                    CustomFlags: { 'GA4.Value': 100 },
                    ProductAction: {
                        ProductActionType: ProductActionType.ViewDetail,
                        ProductList: [
                            {
                                Attributes: {
                                    eventMetric1: 'metric2',
                                    journeyType: 'testjourneytype1',
                                },
                                Brand: 'brand',
                                Category: 'category',
                                CouponCode: 'coupon',
                                Name: 'iphone',
                                Position: 1,
                                Price: 999,
                                Quantity: 1,
                                Sku: 'iphoneSKU',
                                TotalAmount: 999,
                                Variant: 'variant',
                            },
                            {
                                Attributes: {
                                    eventMetric1: 'metric1',
                                    journeyType: 'testjourneytype2',
                                },
                                Brand: 'brand',
                                Category: 'category',
                                CouponCode: 'coupon',
                                Name: 'iphone',
                                Position: 1,
                                Price: 999,
                                Quantity: 1,
                                Sku: 'iphoneSKU',
                                TotalAmount: 999,
                                Variant: 'variant',
                            },
                        ],
                        TaxAmount: 40,
                        ShippingAmount: 10,
                        CouponCode: 'couponCode',
                    },
                });

                result[1] = 'view_item';
                window.dataLayer[0].should.eql(result);

                done();
            });

            it('should map MP ProductImpression commerce event to GA4 view_item_list event', function (done) {
                mParticle.forwarder.process({
                    CurrencyCode: 'USD',
                    EventName: 'Test Purchase Event',
                    EventDataType: MessageType.Commerce,
                    EventCategory: CommerceEventType.ProductImpression,
                    ProductImpressions: [
                        {
                            // TODO: Does this map to the name or id of the impression?
                            ProductImpressionList: 'Related Products',
                            ProductList: [
                                {
                                    Attributes: {
                                        eventMetric1: 'metric2',
                                        journeyType: 'testjourneytype1',
                                    },
                                    Brand: 'brand',
                                    Category: 'category',
                                    CouponCode: 'coupon',
                                    Name: 'iphone',
                                    Position: 1,
                                    Price: 999,
                                    Quantity: 1,
                                    Sku: 'iphoneSKU',
                                    TotalAmount: 999,
                                    Variant: 'variant',
                                },
                                {
                                    Attributes: {
                                        eventMetric1: 'metric1',
                                        journeyType: 'testjourneytype2',
                                    },
                                    Brand: 'brand',
                                    Category: 'category',
                                    CouponCode: 'coupon',
                                    Name: 'iphone',
                                    Position: 1,
                                    Price: 999,
                                    Quantity: 1,
                                    Sku: 'iphoneSKU',
                                    TotalAmount: 999,
                                    Variant: 'variant',
                                },
                            ],
                            TaxAmount: 40,
                            ShippingAmount: 10,
                            CouponCode: 'couponCode',
                        },
                    ],
                });

                result = [
                    'event',
                    'view_item_list',
                    {
                        item_list_id: 'Related Products',
                        item_list_name: 'Related Products',
                        items: [
                            {
                                eventMetric1: 'metric2',
                                journeyType: 'testjourneytype1',
                                coupon: 'coupon',
                                item_brand: 'brand',
                                item_category: 'category',
                                item_id: 'iphoneSKU',
                                item_name: 'iphone',
                                item_variant: 'variant',
                                index: 1,
                                price: 999,
                                quantity: 1,
                                total_amount: 999,
                            },
                            {
                                eventMetric1: 'metric1',
                                journeyType: 'testjourneytype2',
                                coupon: 'coupon',
                                item_brand: 'brand',
                                item_category: 'category',
                                item_id: 'iphoneSKU',
                                item_name: 'iphone',
                                item_variant: 'variant',
                                index: 1,
                                price: 999,
                                quantity: 1,
                                total_amount: 999,
                            },
                        ],
                        send_to: 'testMeasurementId',
                    },
                ];

                window.dataLayer[0].should.eql(result);

                done();
            });

            it('should map MP Click commerce event to GA4 select_item event', function (done) {
                mParticle.forwarder.process({
                    CurrencyCode: 'USD',
                    EventName: 'Test Purchase Event',
                    EventDataType: MessageType.Commerce,
                    EventCategory: CommerceEventType.ProductClick,
                    ProductAction: {
                        ProductActionType: ProductActionType.Click,
                        ProductList: [
                            {
                                Attributes: {
                                    eventMetric1: 'metric2',
                                    journeyType: 'testjourneytype1',
                                },
                                Brand: 'brand',
                                Category: 'category',
                                CouponCode: 'coupon',
                                Name: 'iphone',
                                Position: 1,
                                Price: 999,
                                Quantity: 1,
                                Sku: 'iphoneSKU',
                                TotalAmount: 999,
                                Variant: 'variant',
                            },
                            {
                                Attributes: {
                                    eventMetric1: 'metric1',
                                    journeyType: 'testjourneytype2',
                                },
                                Brand: 'brand',
                                Category: 'category',
                                CouponCode: 'coupon',
                                Name: 'iphone',
                                Position: 1,
                                Price: 999,
                                Quantity: 1,
                                Sku: 'iphoneSKU',
                                TotalAmount: 999,
                                Variant: 'variant',
                            },
                        ],
                        TotalAmount: 450,
                        TaxAmount: 40,
                        ShippingAmount: 10,
                        CouponCode: 'couponCode',
                    },
                });

                result[1] = 'select_item';
                // select items do not include currency of value, which is by default on the result
                delete result[2]['currency'];
                delete result[2]['value'];
                window.dataLayer[0].should.eql(result);

                done();
            });

            it('should map MP PromotionView commerce event to GA4 view_promotion event', function (done) {
                mParticle.forwarder.process({
                    CurrencyCode: 'USD',
                    EventName: 'Test Promotion Action Event',
                    EventDataType: MessageType.Commerce,
                    EventCategory: CommerceEventType.PromotionView,
                    PromotionAction: {
                        PromotionActionType: PromotionActionType.PromotionView,
                        PromotionList: [
                            {
                                Id: 'P_12345',
                                Name: 'Summer Sale Banner',
                                Creative: 'Summer Sale',
                                Position: 'featured_app_1',
                            },
                            {
                                Id: 'P_78901',
                                Name: 'Winter Sale Banner',
                                Creative: 'Winter Sale',
                                Position: 'featured_app_2',
                            },
                        ],
                    },
                });

                var promotionResult1 = [
                    'event',
                    'view_promotion',
                    {
                        promotion_id: 'P_12345',
                        promotion_name: 'Summer Sale Banner',
                        creative_name: 'Summer Sale',
                        creative_slot: 'featured_app_1',
                        send_to: 'testMeasurementId',
                    },
                ];

                var promotionResult2 = [
                    'event',
                    'view_promotion',
                    {
                        promotion_id: 'P_78901',
                        promotion_name: 'Winter Sale Banner',
                        creative_name: 'Winter Sale',
                        creative_slot: 'featured_app_2',
                        send_to: 'testMeasurementId',
                    },
                ];
                window.dataLayer[0].should.eql(promotionResult1);
                window.dataLayer[1].should.eql(promotionResult2);

                done();
            });

            it('should map MP PromotionClick commerce event to GA4 select_promotion event', function (done) {
                mParticle.forwarder.process({
                    CurrencyCode: 'USD',
                    EventName: 'Test Purchase Event',
                    EventDataType: MessageType.Commerce,
                    EventCategory: CommerceEventType.PromotionClick,
                    PromotionAction: {
                        PromotionActionType: PromotionActionType.PromotionClick,
                        PromotionList: [
                            {
                                Id: 'P_12345',
                                Name: 'Summer Sale Banner',
                                Creative: 'Summer Sale',
                                Position: 'featured_app_1',
                            },
                            {
                                Id: 'P_78901',
                                Name: 'Winter Sale Banner',
                                Creative: 'Winter Sale',
                                Position: 'featured_app_2',
                            },
                        ],
                    },
                });

                var promotionResult1 = [
                    'event',
                    'select_promotion',
                    {
                        promotion_id: 'P_12345',
                        promotion_name: 'Summer Sale Banner',
                        creative_name: 'Summer Sale',
                        creative_slot: 'featured_app_1',
                        send_to: 'testMeasurementId',
                    },
                ];

                var promotionResult2 = [
                    'event',
                    'select_promotion',
                    {
                        promotion_id: 'P_78901',
                        promotion_name: 'Winter Sale Banner',
                        creative_name: 'Winter Sale',
                        creative_slot: 'featured_app_2',
                        send_to: 'testMeasurementId',
                    },
                ];

                window.dataLayer[0].should.eql(promotionResult1);
                window.dataLayer[1].should.eql(promotionResult2);

                done();
            });

            it('should map MP CheckoutOption commerce event with add_payment_info custom flag to GA4 add_payment_info event', function (done) {
                mParticle.forwarder.process({
                    CurrencyCode: 'USD',
                    EventName: 'Test add_payment_info Event',
                    EventDataType: MessageType.Commerce,
                    EventCategory: CommerceEventType.ProductCheckoutOption,
                    CustomFlags: {
                        'GA4.CommerceEventType': 'add_payment_info',
                        'GA4.PaymentType': 'credit-card',
                    },
                    ProductAction: {
                        ProductActionType: ProductActionType.Click,
                        ProductList: [
                            {
                                Attributes: {
                                    eventMetric1: 'metric2',
                                    journeyType: 'testjourneytype1',
                                },
                                Brand: 'brand',
                                Category: 'category',
                                CouponCode: 'coupon',
                                Name: 'iphone',
                                Position: 1,
                                Price: 999,
                                Quantity: 1,
                                Sku: 'iphoneSKU',
                                TotalAmount: 999,
                                Variant: 'variant',
                            },
                            {
                                Attributes: {
                                    eventMetric1: 'metric1',
                                    journeyType: 'testjourneytype2',
                                },
                                Brand: 'brand',
                                Category: 'category',
                                CouponCode: 'coupon',
                                Name: 'iphone',
                                Position: 1,
                                Price: 999,
                                Quantity: 1,
                                Sku: 'iphoneSKU',
                                TotalAmount: 999,
                                Variant: 'variant',
                            },
                        ],
                        TotalAmount: 450,
                        TaxAmount: 40,
                        ShippingAmount: 10,
                        CouponCode: 'couponCode',
                    },
                });

                result = [
                    'event',
                    'add_payment_info',
                    {
                        payment_type: 'credit-card',
                        coupon: 'couponCode',
                        items: [
                            {
                                eventMetric1: 'metric2',
                                journeyType: 'testjourneytype1',
                                coupon: 'coupon',
                                item_brand: 'brand',
                                item_category: 'category',
                                item_id: 'iphoneSKU',
                                item_name: 'iphone',
                                item_variant: 'variant',
                                index: 1,
                                price: 999,
                                quantity: 1,
                                total_amount: 999,
                            },
                            {
                                eventMetric1: 'metric1',
                                journeyType: 'testjourneytype2',
                                coupon: 'coupon',
                                item_brand: 'brand',
                                item_category: 'category',
                                item_id: 'iphoneSKU',
                                item_name: 'iphone',
                                item_variant: 'variant',
                                index: 1,
                                price: 999,
                                quantity: 1,
                                total_amount: 999,
                            },
                        ],
                        send_to: 'testMeasurementId',
                    },
                ];

                window.dataLayer[0].should.match(result);

                done();
            });

            it('should map MP CheckoutOption commerce event with add_shipping_info custom flag to GA4 add_shipping_info event', function (done) {
                mParticle.forwarder.process({
                    CurrencyCode: 'USD',
                    EventName: 'Test add_shipping_info Event',
                    EventDataType: MessageType.Commerce,
                    EventCategory: CommerceEventType.ProductCheckoutOption,
                    CustomFlags: {
                        'GA4.CommerceEventType': 'add_shipping_info',
                        'GA4.ShippingTier': 'ground',
                    },
                    ProductAction: {
                        ProductActionType: ProductActionType.Click,
                        ProductList: [
                            {
                                Attributes: {
                                    eventMetric1: 'metric2',
                                    journeyType: 'testjourneytype1',
                                },
                                Brand: 'brand',
                                Category: 'category',
                                CouponCode: 'coupon',
                                Name: 'iphone',
                                Position: 1,
                                Price: 999,
                                Quantity: 1,
                                Sku: 'iphoneSKU',
                                TotalAmount: 999,
                                Variant: 'variant',
                            },
                            {
                                Attributes: {
                                    eventMetric1: 'metric1',
                                    journeyType: 'testjourneytype2',
                                },
                                Brand: 'brand',
                                Category: 'category',
                                CouponCode: 'coupon',
                                Name: 'iphone',
                                Position: 1,
                                Price: 999,
                                Quantity: 1,
                                Sku: 'iphoneSKU',
                                TotalAmount: 999,
                                Variant: 'variant',
                            },
                        ],
                        TotalAmount: 450,
                        TaxAmount: 40,
                        ShippingAmount: 10,
                        CouponCode: 'couponCode',
                    },
                });

                result = [
                    'event',
                    'add_shipping_info',
                    {
                        shipping_tier: 'ground',
                        coupon: 'couponCode',
                        items: [
                            {
                                eventMetric1: 'metric2',
                                journeyType: 'testjourneytype1',
                                coupon: 'coupon',
                                item_brand: 'brand',
                                item_category: 'category',
                                item_id: 'iphoneSKU',
                                item_name: 'iphone',
                                item_variant: 'variant',
                                index: 1,
                                price: 999,
                                quantity: 1,
                                total_amount: 999,
                            },
                            {
                                eventMetric1: 'metric1',
                                journeyType: 'testjourneytype2',
                                coupon: 'coupon',
                                item_brand: 'brand',
                                item_category: 'category',
                                item_id: 'iphoneSKU',
                                item_name: 'iphone',
                                item_variant: 'variant',
                                index: 1,
                                price: 999,
                                quantity: 1,
                                total_amount: 999,
                            },
                        ],
                        send_to: 'testMeasurementId',
                    },
                ];

                window.dataLayer[0].should.eql(result);

                done();
            });

            it('should log a `set_checkout_option` event if a CheckoutOption is sent without a custom flag for GA4.CommerceEventType', function (done) {
                mParticle.forwarder.process({
                    CurrencyCode: 'USD',
                    EventName: 'Test add_payment_info Event',
                    EventDataType: MessageType.Commerce,
                    EventCategory: CommerceEventType.ProductCheckoutOption,
                    EventAttributes: {
                        foo: 'bar',
                    },
                    CustomFlags: {},
                    ProductAction: {
                        ProductActionType: ProductActionType.Click,
                        ProductList: [],
                    },
                });

                result = [
                    'event',
                    'set_checkout_option',
                    {
                        items: [],
                        foo: 'bar',
                    },
                ];
                window.dataLayer.length.should.eql(1);

                done();
            });

            it('should log an event if a CheckoutOption is sent with GA4.CommerceEventType but without GA4.ShippingTier', function (done) {
                mParticle.forwarder.process({
                    CurrencyCode: 'USD',
                    EventName: 'Test add_payment_info Event',
                    EventDataType: MessageType.Commerce,
                    EventCategory: CommerceEventType.ProductCheckoutOption,
                    CustomFlags: {
                        'GA4.CommerceEventType': 'add_shipping_info',
                    },
                    ProductAction: {
                        ProductActionType: ProductActionType.Click,
                        ProductList: [],
                    },
                });

                result = [
                    'event',
                    'add_shipping_info',
                    {
                        shipping_tier: null,
                        coupon: null,
                        items: [],
                        send_to: 'testMeasurementId',
                    },
                ];
                window.dataLayer[0].should.eql(result);

                done();
            });

            it('should log an event if a CheckoutOption is sent on with GA4.CommerceEventType but without GA4.PaymentType', function (done) {
                mParticle.forwarder.process({
                    CurrencyCode: 'USD',
                    EventName: 'Test add_payment_info Event',
                    EventDataType: MessageType.Commerce,
                    EventCategory: CommerceEventType.ProductCheckoutOption,
                    CustomFlags: {
                        'GA4.CommerceEventType': 'add_payment_info',
                    },
                    ProductAction: {
                        ProductActionType: ProductActionType.Click,
                        ProductList: [],
                    },
                });

                result = [
                    'event',
                    'add_payment_info',
                    {
                        payment_type: null,
                        coupon: null,
                        items: [],
                        send_to: 'testMeasurementId',
                    },
                ];
                window.dataLayer[0].should.eql(result);

                done();
            });

            it('should include EventAttributes on GA4 add_shipping_info event when CheckoutOption has GA4.CommerceEventType add_shipping_info', function (done) {
                mParticle.forwarder.process({
                    CurrencyCode: 'USD',
                    EventName: 'Test add_shipping_info Event',
                    EventDataType: MessageType.Commerce,
                    EventCategory: CommerceEventType.ProductCheckoutOption,
                    EventAttributes: {
                        page_url: 'https://example.com/checkout',
                        page_path: '/checkout',
                        mpID: '123',
                        SessionID: 'session-abc',
                        foo: 'bar',
                    },
                    CustomFlags: {
                        'GA4.CommerceEventType': 'add_shipping_info',
                        'GA4.ShippingTier': 'ground',
                    },
                    ProductAction: {
                        ProductActionType: ProductActionType.Click,
                        ProductList: [],
                    },
                });

                result = [
                    'event',
                    'add_shipping_info',
                    {
                        shipping_tier: 'ground',
                        coupon: null,
                        items: [],
                        page_url: 'https://example.com/checkout',
                        page_path: '/checkout',
                        mpID: '123',
                        SessionID: 'session-abc',
                        foo: 'bar',
                        send_to: 'testMeasurementId',
                    },
                ];
                window.dataLayer[0].should.eql(result);

                done();
            });

            it('should include EventAttributes on GA4 add_payment_info event when CheckoutOption has GA4.CommerceEventType add_payment_info', function (done) {
                mParticle.forwarder.process({
                    CurrencyCode: 'USD',
                    EventName: 'Test add_payment_info Event',
                    EventDataType: MessageType.Commerce,
                    EventCategory: CommerceEventType.ProductCheckoutOption,
                    EventAttributes: {
                        page_url: 'https://example.com/checkout',
                        page_path: '/checkout',
                        mpID: '123',
                        SessionID: 'session-abc',
                        foo: 'bar',
                    },
                    CustomFlags: {
                        'GA4.CommerceEventType': 'add_payment_info',
                        'GA4.PaymentType': 'credit-card',
                    },
                    ProductAction: {
                        ProductActionType: ProductActionType.Click,
                        ProductList: [],
                    },
                });

                result = [
                    'event',
                    'add_payment_info',
                    {
                        payment_type: 'credit-card',
                        coupon: null,
                        items: [],
                        page_url: 'https://example.com/checkout',
                        page_path: '/checkout',
                        mpID: '123',
                        SessionID: 'session-abc',
                        foo: 'bar',
                        send_to: 'testMeasurementId',
                    },
                ];
                window.dataLayer[0].should.eql(result);

                done();
            });

            it('should log a view_cart event using ProductActionType.Unknown and a custom flag', function (done) {
                mParticle.forwarder.process({
                    CurrencyCode: 'USD',
                    EventName: 'Unknown Test',
                    EventDataType: MessageType.Commerce,
                    EventCategory: CommerceEventType.Unknown,
                    CustomFlags: {
                        'GA4.CommerceEventType': 'view_cart',
                        'GA4.Value': 100,
                    },
                    ProductAction: {
                        ProductActionType: ProductActionType.Unknown,
                        ProductList: [
                            {
                                Attributes: {
                                    eventMetric1: 'metric2',
                                    journeyType: 'testjourneytype1',
                                },
                                Brand: 'brand',
                                Category: 'category',
                                CouponCode: 'coupon',
                                Name: 'iphone',
                                Position: 1,
                                Price: 999,
                                Quantity: 1,
                                Sku: 'iphoneSKU',
                                TotalAmount: 999,
                                Variant: 'variant',
                            },
                            {
                                Attributes: {
                                    eventMetric1: 'metric1',
                                    journeyType: 'testjourneytype2',
                                },
                                Brand: 'brand',
                                Category: 'category',
                                CouponCode: 'coupon',
                                Name: 'iphone',
                                Position: 1,
                                Price: 999,
                                Quantity: 1,
                                Sku: 'iphoneSKU',
                                TotalAmount: 999,
                                Variant: 'variant',
                            },
                        ],
                    },
                });

                result = [
                    'event',
                    'view_cart',
                    {
                        value: 100,
                        currency: 'USD',
                        items: [
                            {
                                eventMetric1: 'metric2',
                                journeyType: 'testjourneytype1',
                                coupon: 'coupon',
                                item_brand: 'brand',
                                item_category: 'category',
                                item_id: 'iphoneSKU',
                                item_name: 'iphone',
                                item_variant: 'variant',
                                index: 1,
                                price: 999,
                                quantity: 1,
                                total_amount: 999,
                            },
                            {
                                eventMetric1: 'metric1',
                                journeyType: 'testjourneytype2',
                                coupon: 'coupon',
                                item_brand: 'brand',
                                item_category: 'category',
                                item_id: 'iphoneSKU',
                                item_name: 'iphone',
                                item_variant: 'variant',
                                index: 1,
                                price: 999,
                                quantity: 1,
                                total_amount: 999,
                            },
                        ],
                        send_to: 'testMeasurementId',
                    },
                ];

                window.dataLayer[0].should.eql(result);

                done();
            });

            it('should not log an Unknown Product Action Type with no custom flags', function (done) {
                reportService.reset();

                var processResult = mParticle.forwarder.process({
                    CurrencyCode: 'USD',
                    EventName: 'Unknown Test',
                    EventDataType: MessageType.Commerce,
                    EventCategory: CommerceEventType.Unknown,
                    CustomFlags: {},
                });

                window.dataLayer.length.should.eql(0);
                (reportService.event === null).should.equal(true);
                processResult.should.equal(
                    'Error logging event or event type not supported on forwarder GoogleAnalytics4'
                );

                done();
            });

            it('should not report unsupported commerce events to forwarding stats', function (done) {
                reportService.reset();

                var processResult = mParticle.forwarder.process({
                    CurrencyCode: 'USD',
                    EventName: 'RemoveFromWishlist Test',
                    EventDataType: MessageType.Commerce,
                    EventCategory: CommerceEventType.ProductRemoveFromWishlist,
                    ProductAction: {
                        ProductActionType:
                            ProductActionType.RemoveFromWishlist,
                        ProductList: [],
                    },
                });

                window.dataLayer.length.should.eql(0);
                (reportService.event === null).should.equal(true);
                processResult.should.equal(
                    'Error logging event or event type not supported on forwarder GoogleAnalytics4'
                );

                done();
            });

            it('should not report unmappable checkout option, promotion, or impression commerce events to forwarding stats', function (done) {
                var unmappableEvents = [
                    {
                        CurrencyCode: 'USD',
                        EventName: 'Unmappable CheckoutOption',
                        EventDataType: MessageType.Commerce,
                        EventCategory: CommerceEventType.ProductCheckoutOption,
                    },
                    {
                        CurrencyCode: 'USD',
                        EventName: 'Unmappable Promotion',
                        EventDataType: MessageType.Commerce,
                        EventCategory: CommerceEventType.PromotionView,
                    },
                    {
                        CurrencyCode: 'USD',
                        EventName: 'Unmappable Impression',
                        EventDataType: MessageType.Commerce,
                        EventCategory: CommerceEventType.ProductImpression,
                    },
                ];

                unmappableEvents.forEach(function (event) {
                    window.dataLayer = [];
                    reportService.reset();

                    var processResult = mParticle.forwarder.process(event);

                    window.dataLayer.length.should.eql(0);
                    (reportService.event === null).should.equal(true);
                    processResult.should.equal(
                        'Error logging event or event type not supported on forwarder GoogleAnalytics4'
                    );
                });

                done();
            });

            it('should report supported commerce events to forwarding stats', function (done) {
                reportService.reset();

                var event = {
                    CurrencyCode: 'USD',
                    EventName: 'Supported AddToCart',
                    EventDataType: MessageType.Commerce,
                    EventCategory: CommerceEventType.ProductAddToCart,
                    ProductAction: {
                        ProductActionType: ProductActionType.AddToCart,
                        ProductList: [
                            {
                                Sku: 'iphoneSKU',
                                Name: 'iphone',
                                Price: 999,
                                Quantity: 1,
                            },
                        ],
                    },
                };

                var processResult = mParticle.forwarder.process(event);

                window.dataLayer.length.should.eql(1);
                reportService.event.should.equal(event);
                processResult.should.equal(
                    'Successfully sent to GoogleAnalytics4'
                );

                done();
            });

            it('should prioritize affiliation for an item over event level affiliation', function (done) {
                mParticle.forwarder.process({
                    CurrencyCode: 'USD',
                    EventName: 'Test Purchase Event',
                    EventDataType: MessageType.Commerce,
                    EventCategory: CommerceEventType.ProductAddToCart,
                    CustomFlags: { 'GA4.Value': 100 },
                    ProductAction: {
                        ProductActionType: ProductActionType.AddToCart,
                        ProductList: [
                            {
                                Attributes: {
                                    eventMetric1: 'metric2',
                                    journeyType: 'testjourneytype1',
                                    affiliation: 'product-level-affiliation',
                                },
                                Brand: 'brand',
                                Category: 'category',
                                CouponCode: 'coupon',
                                Name: 'iphone',
                                Position: 1,
                                Price: 999,
                                Quantity: 1,
                                Sku: 'iphoneSKU',
                                TotalAmount: 999,
                                Variant: 'variant',
                            },
                            {
                                Attributes: {
                                    eventMetric1: 'metric1',
                                    journeyType: 'testjourneytype2',
                                },
                                Brand: 'brand',
                                Category: 'category',
                                CouponCode: 'coupon',
                                Name: 'iphone',
                                Position: 1,
                                Price: 999,
                                Quantity: 1,
                                Sku: 'iphoneSKU',
                                TotalAmount: 999,
                                Variant: 'variant',
                            },
                        ],
                        Affiliation: 'event-level-affiliation',
                        TaxAmount: 40,
                        ShippingAmount: 10,
                        CouponCode: 'coupon',
                    },
                });

                result[1] = 'add_to_cart';
                result[2].items[0].affiliation = 'product-level-affiliation';
                result[2].items[1].affiliation = 'event-level-affiliation';
                window.dataLayer[0].should.eql(result);

                done();
            });
        });

        describe('event mapping', function () {
            beforeEach(function () {
                window.dataLayer = [];
            });

            it('should log the event without attributes', function (done) {
                mParticle.forwarder.process({
                    EventDataType: MessageType.PageEvent,
                    EventCategory: EventType.Navigation,
                    EventName: 'Unmapped Event Name',
                    EventAttributes: {},
                });

                var result = ['event', 'Unmapped Event Name', { send_to: 'testMeasurementId', }];
                window.dataLayer[0].should.eql(result);

                done();
            });

            it('should log the event when attributes are null', function (done) {
                mParticle.forwarder.process({
                    EventDataType: MessageType.PageEvent,
                    EventCategory: EventType.Navigation,
                    EventName: 'Unmapped Event Name',
                    EventAttributes: null,
                });

                var result = ['event', 'Unmapped Event Name', { send_to: 'testMeasurementId', }];
                window.dataLayer[0].should.eql(result);

                done();
            });

            it('should log the event name and event attributes of the page event', function (done) {
                mParticle.forwarder.process({
                    EventDataType: MessageType.PageEvent,
                    EventCategory: EventType.Navigation,
                    EventName: 'Unmapped Event Name',
                    EventAttributes: {
                        foo: 'bar',
                    },
                });

                var result = ['event', 'Unmapped Event Name', { foo: 'bar', send_to: 'testMeasurementId', }];
                window.dataLayer[0].should.eql(result);

                done();
            });

            // this test will fail when opened in index.html but not when run in the command line due to the location.href
            it('should log page view ', function (done) {
                // Mocking page title for headless tests
                document.title = 'Mocha Tests';

                mParticle.forwarder.process({
                    EventDataType: MessageType.PageView,
                    EventName: 'test name',
                    EventAttributes: {},
                    CustomFlags: {},
                });

                var result = [
                    'event',
                    'page_view',
                    {
                        page_title: 'Mocha Tests',
                        page_location: location.href,
                        page_referrer: document.referrer.split(/[?#]/)[0],
                        send_to: 'testMeasurementId',
                    },
                ];
                window.dataLayer[0].should.eql(result);

                done();
            });

            it('should send page_location unchanged when the core SDK predates _cleanUrl', function (done) {
                document.title = 'Mocha Tests';
                var originalHref = location.href;
                var originalCleanUrl = mParticle._cleanUrl;
                delete mParticle._cleanUrl;
                window.history.replaceState(
                    null,
                    '',
                    '/checkout?email=a%40b.com&utm_source=google#/pay'
                );

                try {
                    mParticle.forwarder.process({
                        EventDataType: MessageType.PageView,
                        EventName: 'test name',
                        EventAttributes: {},
                        CustomFlags: {},
                    });

                    window.dataLayer[0][2].page_location.should.equal(
                        location.origin +
                            '/checkout?email=a%40b.com&utm_source=google#/pay'
                    );
                    window.dataLayer[0][2].page_referrer.should.equal(
                        document.referrer.split(/[?#]/)[0]
                    );
                } finally {
                    window.history.replaceState(null, '', originalHref);
                    if (originalCleanUrl) {
                        mParticle._cleanUrl = originalCleanUrl;
                    }
                }

                done();
            });

            it('should clean page_location and page_referrer with the core SDK rule on the page view only', function (done) {
                var calls = [];
                var originalCleanUrl = mParticle._cleanUrl;
                mParticle._cleanUrl = function (href, mode) {
                    calls.push(mode);
                    return 'cleaned-' + mode;
                };

                try {
                    mParticle.forwarder.process({
                        EventDataType: MessageType.PageView,
                        EventName: 'test name',
                        EventAttributes: {},
                        CustomFlags: {},
                    });

                    calls.should.eql(['full', 'path']);
                    window.dataLayer[0][2].page_location.should.equal(
                        'cleaned-full'
                    );
                    window.dataLayer[0][2].page_referrer.should.equal(
                        'cleaned-path'
                    );
                    window.dataLayer.length.should.equal(1);
                } finally {
                    if (originalCleanUrl) {
                        mParticle._cleanUrl = originalCleanUrl;
                    } else {
                        delete mParticle._cleanUrl;
                    }
                }

                done();
            });

            it('should log page view with event attributes', function (done) {
                mParticle.forwarder.process({
                    EventDataType: MessageType.PageView,
                    EventName: 'test name',
                    EventAttributes: {
                        eventKey1: 'test1',
                        eventKey2: 'test2',
                    },
                    CustomFlags: {
                        'GA4.Title': 'Foo Page Title',
                        'GA4.Location': '/foo',
                        'GA4.Referrer': 'Foo Page Referrer'
                    },
                });

                var result = [
                    'event',
                    'page_view',
                    {
                        page_title: 'Foo Page Title',
                        page_location: '/foo',
                        page_referrer: 'Foo Page Referrer',
                        eventKey1: 'test1',
                        eventKey2: 'test2',
                        send_to: 'testMeasurementId',
                    },
                ];
                window.dataLayer[0].should.eql(result);

                done();
            });

            it('should truncate long event attributes keys and values', function (done) {
                mParticle.forwarder.process({
                    EventDataType: MessageType.PageEvent,
                    EventCategory: EventType.Navigation,
                    EventName:
                        'This is a very long event name that should be truncated at some point',
                    EventAttributes: {
                        foo: 'bar',
                        superLongEventAttributeNameThatShouldBeTruncatedWhenItsTooLong:
                            'Super Long Event Attribute value that should be truncated because we do not want super long attribute names that would upset Google',
                    },
                });

                var expectedEventName =
                    'This is a very long event name that shou';

                var expectedEventAttributes = {
                    foo: 'bar',
                    superLongEventAttributeNameThatShouldBeT:
                        'Super Long Event Attribute value that should be truncated because we do not want super long attribut',
                    send_to: 'testMeasurementId',
                };

                window.dataLayer[0][1].should.eql(expectedEventName);
                window.dataLayer[0][2].should.eql(expectedEventAttributes);
                done();
            });

            it('should truncate long user attribute keys and values', function (done) {
                mParticle.forwarder.setUserAttribute(
                    'superLongUserAttributeNameThatShouldBeTruncated',
                    'Super Long User Attribute Value That Should Be Truncated'
                );

                window.dataLayer[0][2].should.eql({
                    superLongUserAttributeNa:
                        'Super Long User Attribute Value That',
                });

                done();
            });

            it('should not standardize event names and event attributes if data cleansing is not enabled', function (done) {
                mParticle.forwarder.process({
                    EventDataType: MessageType.PageEvent,
                    EventCategory: EventType.Navigation,
                    EventName: '2?Test Event ?Standardization',
                    EventAttributes: {
                        foo: 'bar',
                        '1?test4ever!!!': 'tester',
                    },
                });

                var expectedEventName = '2?Test Event ?Standardization';

                var expectedEventAttributes = {
                    foo: 'bar',
                    '1?test4ever!!!': 'tester',
                    send_to: 'testMeasurementId',
                };

                window.dataLayer[0][1].should.eql(expectedEventName);
                window.dataLayer[0][2].should.eql(expectedEventAttributes);
                done();
            });

            // This test exist for backwards compatibility of custom flags carried
            // over from legacy Google Analytics - Google.Title and Google.Location
            it('should log page view with legacy GA custom flags', function (done) {
                mParticle.forwarder.process({
                    EventDataType: MessageType.PageView,
                    EventName: 'test name',
                    EventAttributes: {},
                    CustomFlags: {
                        'Google.Title': 'Foo Page Title',
                        'Google.Location': '/foo',
                        'Google.DocumentReferrer': 'Foo Page Referrer'
                    },
                });
                var result = [
                    'event',
                    'page_view',
                    {
                        page_title: 'Foo Page Title',
                        page_location: '/foo',
                        page_referrer: 'Foo Page Referrer',
                        send_to: 'testMeasurementId',
                    },
                ];

                window.dataLayer[0].should.eql(result);
                done();
            });

            it('should log page view with new GA custom flags', function (done) {
                mParticle.forwarder.process({
                    EventDataType: MessageType.PageView,
                    EventName: 'test name',
                    EventAttributes: {},
                    CustomFlags: {
                        'GA4.Title': 'Foo Page Title',
                        'GA4.Location': '/foo',
                        'GA4.Referrer': 'Foo Page Referrer'
                    },
                });

                var result = [
                    'event',
                    'page_view',
                    {
                        page_title: 'Foo Page Title',
                        page_location: '/foo',
                        page_referrer: 'Foo Page Referrer',
                        send_to: 'testMeasurementId',
                    },
                ];
                window.dataLayer[0].should.eql(result);

                done();
            });

            it('should log page view with truncated GA custom flags', function (done) {
                function generateValue(length) {
                    var value = ''
                    for (let i = 0; i < length; i++) {
                        value += 'a'
                    }
                    return value
                }

                mParticle.forwarder.process({
                    EventDataType: MessageType.PageView,
                    EventName: 'test name',
                    EventAttributes: {},
                    CustomFlags: {
                        'GA4.Title': generateValue(305), // Max page_title length is 300 for GA4
                        'GA4.Location': generateValue(1005), // Max page_location length is 1000 for GA4
                        'GA4.Referrer': generateValue(425) // Max page_referrer length is 420 for GA4
                    },
                });

                var result = [
                    'event',
                    'page_view',
                    {
                        page_title: generateValue(300),
                        page_location: generateValue(1000),
                        page_referrer: generateValue(420),
                        send_to: 'testMeasurementId',
                    },
                ];

                window.dataLayer[0].should.eql(result);

                done();
            }) 

            describe('limit event attributes', function () {
                // 101 event attribute keys because the limit is 100
                var eventAttributeKeys101 = [
                    'aa',
                    'ab',
                    'ac',
                    'ad',
                    'ae',
                    'af',
                    'ag',
                    'ah',
                    'ai',
                    'aj',
                    'ak',
                    'al',
                    'am',
                    'an',
                    'ao',
                    'ap',
                    'aq',
                    'ar',
                    'as',
                    'at',
                    'au',
                    'av',
                    'aw',
                    'ax',
                    'ay',
                    'az',
                    'ba',
                    'bb',
                    'bc',
                    'bd',
                    'be',
                    'bf',
                    'bg',
                    'bh',
                    'bi',
                    'bj',
                    'bk',
                    'bl',
                    'bm',
                    'bn',
                    'bo',
                    'bp',
                    'bq',
                    'br',
                    'bs',
                    'bt',
                    'bu',
                    'bv',
                    'bw',
                    'bx',
                    'by',
                    'bz',
                    'ca',
                    'cb',
                    'cc',
                    'cd',
                    'ce',
                    'cf',
                    'cg',
                    'ch',
                    'ci',
                    'cj',
                    'ck',
                    'cl',
                    'cm',
                    'cn',
                    'co',
                    'cp',
                    'cq',
                    'cr',
                    'cs',
                    'ct',
                    'cu',
                    'cv',
                    'cw',
                    'cx',
                    'cy',
                    'cz',
                    'da',
                    'db',
                    'dc',
                    'dd',
                    'de',
                    'df',
                    'dg',
                    'dh',
                    'di',
                    'dj',
                    'dk',
                    'dl',
                    'dm',
                    'dn',
                    'do',
                    'dp',
                    'dq',
                    'dr',
                    'ds',
                    'dt',
                    'du',
                    'dv',
                    'dw'
                ];

                it('should limit the number of event attribute keys', function (done) {
                    var event = {
                        CurrencyCode: 'USD',
                        EventName: 'Test Purchase Event',
                        EventDataType: MessageType.PageEvent,
                        EventCategory: CommerceEventType.ProductImpression,
                        EventAttributes: {},
                    };
                    // add on 101 event attributes
                    eventAttributeKeys101.forEach(function (key) {
                        event.EventAttributes[key] = key;
                    });
                    mParticle.forwarder.process(event);

                    var resultEventAttributeKeys = Object.keys(dataLayer[0][2]);
                    // confirm measurmentId as part of GA4 parameters
                    resultEventAttributeKeys.includes('send_to').should.equal(true);
                    // remove send_to to test the 100 event attribute limit since send_to is a reserved GA4 param
                    delete (dataLayer[0][2]).send_to

                    // re-assign resultEventAttributeKeys after removing send_to from batch to only count for non-reserved params
                    resultEventAttributeKeys = Object.keys(dataLayer[0][2]);
                    resultEventAttributeKeys.length.should.eql(100);
                    // dw is the 101st item.  The limit is 100, so
                    resultEventAttributeKeys.should.not.have.property('dw');

                    done();
                });

                it('should limit the number of event attribute keys on GA4 view cart commerce events', function (done) {
                    var event = {
                        CurrencyCode: 'USD',
                        EventName: 'Unknown Test',
                        EventDataType: MessageType.Commerce,
                        EventAttributes: {},
                        EventCategory: CommerceEventType.Unknown,
                        CustomFlags: {
                            'GA4.CommerceEventType': 'view_cart',
                            'GA4.Value': 100,
                        },
                        ProductAction: {
                            ProductActionType: ProductActionType.Unknown,
                            ProductList: [],
                        },
                    };

                    // add on 101 event attributes
                    eventAttributeKeys101.forEach(function (key) {
                        event.EventAttributes[key] = key;
                    });
                    mParticle.forwarder.process(event);
                    var resultEventAttributeKeys = Object.keys(dataLayer[0][2]);
                    // confirm measurmentId as part of GA4 parameters
                    resultEventAttributeKeys.includes('send_to').should.equal(true);
                    // remove send_to to test the 100 event attribute limit since send_to is a reserved GA4 param
                    delete (dataLayer[0][2]).send_to

                    // re-assign resultEventAttributeKeys after removing send_to from batch to only count for non-reserved params
                    resultEventAttributeKeys = Object.keys(dataLayer[0][2]);
                    // confirm event attribuets have been successfully set
                    resultEventAttributeKeys.includes('aa').should.equal(true);
                    // dw is the 101st item.  The limit is 100, so
                    resultEventAttributeKeys.includes('dw').should.equal(false);

                    done();
                });

                it('should limit the number of event attribute keys on product action commerce events', function (done) {
                    var event = {
                        CurrencyCode: 'USD',
                        EventName: 'eCommerce - AddToCart',
                        EventDataType: MessageType.Commerce,
                        EventAttributes: {},
                        EventCategory: CommerceEventType.ProductAddToCart,
                        ProductAction: {
                            ProductActionType: ProductActionType.Unknown,
                            ProductList: [],
                        },
                    };

                    // add on 101 event attributes
                    eventAttributeKeys101.forEach(function (key) {
                        event.EventAttributes[key] = key;
                    });

                    mParticle.forwarder.process(event);

                    var resultEventAttributeKeys = Object.keys(dataLayer[0][2]);
                    // confirm measurmentId as part of GA4 parameters
                    resultEventAttributeKeys.includes('send_to').should.equal(true);
                    // remove send_to to test the 100 event attribute limit since send_to is a reserved GA4 param
                    delete (dataLayer[0][2]).send_to

                    // re-assign resultEventAttributeKeys after removing send_to from batch to only count for non-reserved params
                    resultEventAttributeKeys = Object.keys(dataLayer[0][2]);
                    // confirm event attribuets have been successfully set
                    resultEventAttributeKeys.includes('aa').should.equal(true);
                    // dw is the 101st item.  The limit is 100, so
                    resultEventAttributeKeys.includes('dw').should.equal(false);

                    done();
                });

                it('should limit the number of event attribute keys on items to 10', function (done) {
                    var event = {
                        CurrencyCode: 'USD',
                        EventName: 'eCommerce - AddToCart',
                        EventDataType: MessageType.Commerce,
                        EventAttributes: {},
                        EventCategory: CommerceEventType.ProductAddToCart,
                        ProductAction: {
                            ProductActionType: ProductActionType.Unknown,
                            ProductList: [
                                {
                                    Attributes: {
                                        item_category2: 'testjourneytype1',
                                        a: 'foo',
                                        b: 'foo',
                                        c: 'foo',
                                        d: 'foo',
                                        e: 'foo',
                                        f: 'foo',
                                        g: 'foo',
                                        h: 'foo',
                                        i: 'foo',
                                        j: 'foo',
                                        k: 'foo',
                                    },
                                    Brand: 'brand',
                                    Category: 'category',
                                    Name: 'iphone',
                                    Position: 1,
                                    Price: 999,
                                    Quantity: 1,
                                    Sku: 'iphoneSKU',
                                    TotalAmount: 999,
                                    Variant: 'variant',
                                },
                            ],
                        },
                    };

                    mParticle.forwarder.process(event);

                    // We filter out k from the attributes because it is the 11th item
                    // while retaining item_category2 since this is a reserved key
                    var item1 = {
                        item_category2: 'testjourneytype1',
                        a: 'foo',
                        b: 'foo',
                        c: 'foo',
                        d: 'foo',
                        e: 'foo',
                        f: 'foo',
                        g: 'foo',
                        h: 'foo',
                        i: 'foo',
                        j: 'foo',
                        item_brand: 'brand',
                        item_category: 'category',
                        item_id: 'iphoneSKU',
                        item_name: 'iphone',
                        item_variant: 'variant',
                        index: 1,
                        price: 999,
                        quantity: 1,
                        total_amount: 999,
                    };

                    // Ths 1st item shoudl match the result above, removing `k`
                    window.dataLayer[0][2].items[0].should.match(item1);

                    done();
                });
            });
        });
    });

    describe('identity', function () {
        var mParticleUser = {
            getMPID: function () {
                return 'testMPID';
            },
            getUserIdentities: function () {
                return {
                    userIdentities: {
                        customerid: 'testCustomerId',
                        other: 'other1',
                    },
                };
            },
        };

        it('should handle onUserIdentified with customerid', function (done) {
            kitSettings.externalUserIdentityType = 'CustomerId';
            mParticle.forwarder.init(kitSettings, reportService.cb, true, null);
            window.dataLayer = [];
            mParticle.forwarder.onUserIdentified(mParticleUser);

            var result = [
                'config',
                'testMeasurementId',
                { send_page_view: false, user_id: 'testCustomerId' },
            ];

            window.dataLayer[0].should.match(result);

            done();
        });

        it('should handle onUserIdentified with other1', function (done) {
            kitSettings.externalUserIdentityType = 'Other';
            mParticle.forwarder.init(kitSettings, reportService.cb, true, null);
            window.dataLayer = [];

            mParticle.forwarder.onUserIdentified(mParticleUser);

            var result = [
                'config',
                'testMeasurementId',
                { send_page_view: false, user_id: 'other1' },
            ];
            window.dataLayer[0].should.match(result);

            done();
        });

        it('should handle onUserIdentified with mpid', function (done) {
            kitSettings.externalUserIdentityType = 'mpid';
            mParticle.forwarder.init(kitSettings, reportService.cb, true, null);
            window.dataLayer = [];

            mParticle.forwarder.onUserIdentified(mParticleUser);

            var result = [
                'config',
                'testMeasurementId',
                { send_page_view: false, user_id: 'testMPID' },
            ];
            window.dataLayer[0].should.match(result);

            done();
        });
    });

    describe('set enable mobile cleansing = true', function () {
        beforeEach(function () {
            var kitSettings = {
                clientKey: '123456',
                appId: 'abcde',
                externalUserIdentityType: 'customerId',
                measurementId: 'testMeasurementId',
                enableDataCleansing: 'True',
            };
            mParticle.forwarder.init(kitSettings, reportService.cb, true);
            // This forces the dataLayer to have a type array to make testing easier
            // Without this, it is an array-like object of arguments
            window.gtag = function () {
                window.dataLayer.push(Array.prototype.slice.call(arguments));
            };

            window.dataLayer = [];
        });

        afterEach(function () {
            window.gtag = undefined;
            window.dataLayer = undefined;
        });

        describe('standardizing event names and attribute keys', function () {
            it('should standardize event names and attributes keys', function (done) {
                mParticle.forwarder.process({
                    EventDataType: MessageType.PageEvent,
                    EventCategory: EventType.Navigation,
                    EventName: '2?Test Event ?Standardization',
                    EventAttributes: {
                        foo: 'bar',
                        '1?test4ever!!!': 'tester',
                    },
                });

                var expectedEventName = 'Test_Event__Standardization';

                var expectedEventAttributes = {
                    foo: 'bar',
                    test4ever___: 'tester',
                    send_to: 'testMeasurementId',
                };

                window.dataLayer[0][1].should.eql(expectedEventName);
                window.dataLayer[0][2].should.eql(expectedEventAttributes);
                done();
            });

            it('should standardize event names and attributes keys using user provided cleansing callback first, and then our standardization', function (done) {
                window.GoogleAnalytics4Kit.setCustomNameStandardization =
                    function (str) {
                        return str.slice(0, str.length - 1);
                    };

                mParticle.forwarder.process({
                    EventDataType: MessageType.PageEvent,
                    EventCategory: EventType.Navigation,
                    EventName: '2?Test Event ?Standardization',
                    EventAttributes: {
                        foo: 'bar',
                        '1?test4ever!!!': 'tester',
                    },
                });

                var expectedEventName = 'Test_Event__Standardizatio';

                var expectedEventAttributes = {
                    fo: 'bar',
                    test4ever__: 'tester',
                    send_to: 'testMeasurementId',
                };

                window.dataLayer[0][1].should.eql(expectedEventName);
                window.dataLayer[0][2].should.eql(expectedEventAttributes);

                // remove this function so that it doesn't affect other tests
                delete window.GoogleAnalytics4Kit.setCustomNameStandardization;

                done();
            });

            it('should remove forbidden prefixes', function (done) {
                mParticle.forwarder.process({
                    EventDataType: MessageType.PageEvent,
                    EventCategory: EventType.Navigation,
                    EventName: '123___google_$$google_test_event',
                });

                var expectedEventName = 'test_event';

                window.dataLayer[0][1].should.eql(expectedEventName);
                window.dataLayer = [];

                mParticle.forwarder.process({
                    EventDataType: MessageType.PageEvent,
                    EventCategory: EventType.Navigation,
                    EventName: 'firebase_$$$test_event',
                });

                window.dataLayer[0][1].should.eql(expectedEventName);
                window.dataLayer = [];

                mParticle.forwarder.process({
                    EventDataType: MessageType.PageEvent,
                    EventCategory: EventType.Navigation,
                    EventName: 'ga_$$$test_event',
                });

                window.dataLayer[0][1].should.eql(expectedEventName);
                window.dataLayer = [];

                done();
            });

            it('should standardize attribute keys for ecommerce events', function (done) {
                mParticle.forwarder.process({
                    CurrencyCode: 'USD',
                    EventName: 'Test Purchase Event',
                    EventDataType: MessageType.Commerce,
                    EventCategory: CommerceEventType.ProductAddToWishlist,
                    ProductAction: {
                        ProductActionType: ProductActionType.AddToWishlist,
                        ProductList: [
                            {
                                Attributes: {
                                    eventMetric1: 'metric2',
                                    journeyType: 'testjourneytype1',
                                },
                                '1?test4ever!!!': 'tester',
                                Brand: 'brand',
                                Category: 'category',
                                $$CouponCode: 'coupon',
                                Name: 'iphone',
                                Position: 1,
                                Price: 999,
                                Quantity: 1,
                                Sku: 'iphoneSKU',
                                TotalAmount: 999,
                                Variant: 'variant',
                            },
                            {
                                Attributes: {
                                    eventMetric1: 'metric1',
                                    journeyType: 'testjourneytype2',
                                },
                                '1?test4ever!!!': 'tester',
                                Brand: 'brand',
                                Category: 'category',
                                CouponCode: 'coupon',
                                Name: 'iphone',
                                Position: 1,
                                Price: 999,
                                Quantity: 1,
                                Sku: 'iphoneSKU',
                                TotalAmount: 999,
                                Variant: 'variant',
                            },
                        ],
                        TotalAmount: 450,
                        TaxAmount: 40,
                        ShippingAmount: 10,
                        CouponCode: 'couponCode',
                    },
                });

                var result = [
                    'event',
                    'add_to_wishlist',
                    {
                        value: 450,
                        items: [
                            {
                                eventMetric1: 'metric2',
                                journeyType: 'testjourneytype1',
                                coupon_code: 'coupon',
                                item_brand: 'brand',
                                item_category: 'category',
                                item_id: 'iphoneSKU',
                                item_name: 'iphone',
                                item_variant: 'variant',
                                index: 1,
                                price: 999,
                                quantity: 1,
                                test4ever___: 'tester',
                                total_amount: 999,
                            },
                            {
                                eventMetric1: 'metric1',
                                journeyType: 'testjourneytype2',
                                test4ever___: 'tester',
                                coupon: 'coupon',
                                item_brand: 'brand',
                                item_category: 'category',
                                item_id: 'iphoneSKU',
                                item_name: 'iphone',
                                item_variant: 'variant',
                                index: 1,
                                price: 999,
                                quantity: 1,
                                total_amount: 999,
                            },
                        ],
                        currency: 'USD',
                        send_to: 'testMeasurementId',
                    },
                ];

                window.dataLayer[0].should.eql(result);

                done();
            });

            it('should map MP ProductImpression commerce event to GA4 view_item_list event', function (done) {
                mParticle.forwarder.process({
                    CurrencyCode: 'USD',
                    EventName: 'Test Purchase Event',
                    EventDataType: MessageType.Commerce,
                    EventCategory: CommerceEventType.ProductImpression,
                    ProductImpressions: [
                        {
                            // TODO: Does this map to the name or id of the impression?
                            ProductImpressionList: 'Related Products',
                            ProductList: [
                                {
                                    Attributes: {
                                        eventMetric1: 'metric2',
                                        journeyType: 'testjourneytype1',
                                    },
                                    Brand: 'brand',
                                    Category: 'category',
                                    CouponCode: 'coupon',
                                    Name: 'iphone',
                                    Position: 1,
                                    Price: 999,
                                    Quantity: 1,
                                    Sku: 'iphoneSKU',
                                    TotalAmount: 999,
                                    Variant: 'variant',
                                    'test 1': 'test1',
                                    'test??2': 'test2',
                                    '3!test 3': 'test3',
                                },
                                {
                                    Attributes: {
                                        eventMetric1: 'metric1',
                                        journeyType: 'testjourneytype2',
                                    },
                                    Brand: 'brand',
                                    Category: 'category',
                                    CouponCode: 'coupon',
                                    Name: 'iphone',
                                    Position: 1,
                                    Price: 999,
                                    Quantity: 1,
                                    Sku: 'iphoneSKU',
                                    TotalAmount: 999,
                                    Variant: 'variant',
                                },
                            ],
                            TaxAmount: 40,
                            ShippingAmount: 10,
                            CouponCode: 'couponCode',
                        },
                    ],
                });

                var result = [
                    'event',
                    'view_item_list',
                    {
                        item_list_id: 'Related Products',
                        item_list_name: 'Related Products',
                        items: [
                            {
                                eventMetric1: 'metric2',
                                journeyType: 'testjourneytype1',
                                coupon: 'coupon',
                                item_brand: 'brand',
                                item_category: 'category',
                                item_id: 'iphoneSKU',
                                item_name: 'iphone',
                                item_variant: 'variant',
                                index: 1,
                                price: 999,
                                quantity: 1,
                                total_amount: 999,
                                test_1: 'test1',
                                test__2: 'test2',
                                test_3: 'test3',
                            },
                            {
                                eventMetric1: 'metric1',
                                journeyType: 'testjourneytype2',
                                coupon: 'coupon',
                                item_brand: 'brand',
                                item_category: 'category',
                                item_id: 'iphoneSKU',
                                item_name: 'iphone',
                                item_variant: 'variant',
                                index: 1,
                                price: 999,
                                quantity: 1,
                                total_amount: 999,
                            },
                        ],
                        send_to: 'testMeasurementId'
                    },
                ];

                window.dataLayer[0].should.eql(result);

                done();
            });

            it('should include impression event custom attributes on GA4 view_item_list event', function(done) {
                mParticle.forwarder.process({
                    CurrencyCode: 'USD',
                    EventName: 'Test Purchase Event',
                    EventDataType: MessageType.Commerce,
                    EventCategory: CommerceEventType.ProductImpression,
                    EventAttributes: {"foo": "bar"},
                    ProductImpressions: [
                        {
                            ProductImpressionList: 'Related Products',
                            ProductList: [
                                {
                                    Attributes: {
                                        eventMetric1: 'metric2',
                                        journeyType: 'testjourneytype1',
                                    },
                                    Brand: 'brand',
                                    Category: 'category',
                                    CouponCode: 'coupon',
                                    Name: 'iphone',
                                    Position: 1,
                                    Price: 999,
                                    Quantity: 1,
                                    Sku: 'iphoneSKU',
                                    TotalAmount: 999,
                                    Variant: 'variant',
                                    'test 1': 'test1',
                                    'test??2': 'test2',
                                    '3!test 3': 'test3',
                                },
                                {
                                    Attributes: {
                                        eventMetric1: 'metric1',
                                        journeyType: 'testjourneytype2',
                                    },
                                    Brand: 'brand',
                                    Category: 'category',
                                    CouponCode: 'coupon',
                                    Name: 'iphone',
                                    Position: 1,
                                    Price: 999,
                                    Quantity: 1,
                                    Sku: 'iphoneSKU',
                                    TotalAmount: 999,
                                    Variant: 'variant',
                                },
                            ],
                            TaxAmount: 40,
                            ShippingAmount: 10,
                            CouponCode: 'couponCode',
                        },
                    ],
                });

                var result = [
                    'event',
                    'view_item_list',
                    {
                        item_list_id: 'Related Products',
                        item_list_name: 'Related Products',
                        items: [
                            {
                                eventMetric1: 'metric2',
                                journeyType: 'testjourneytype1',
                                coupon: 'coupon',
                                item_brand: 'brand',
                                item_category: 'category',
                                item_id: 'iphoneSKU',
                                item_name: 'iphone',
                                item_variant: 'variant',
                                index: 1,
                                price: 999,
                                quantity: 1,
                                total_amount: 999,
                                test_1: 'test1',
                                test__2: 'test2',
                                test_3: 'test3',
                            },
                            {
                                eventMetric1: 'metric1',
                                journeyType: 'testjourneytype2',
                                coupon: 'coupon',
                                item_brand: 'brand',
                                item_category: 'category',
                                item_id: 'iphoneSKU',
                                item_name: 'iphone',
                                item_variant: 'variant',
                                index: 1,
                                price: 999,
                                quantity: 1,
                                total_amount: 999,
                            },
                        ],
                        foo: "bar",
                        send_to: 'testMeasurementId'
                    },
                ];

                window.dataLayer[0].should.eql(result);

                done();
            })

            it('should include promotion click event custom attributes on GA4 select_promotion event', function (done) {
                mParticle.forwarder.process({
                    CurrencyCode: 'USD',
                    EventName: 'Test Purchase Event',
                    EventDataType: MessageType.Commerce,
                    EventCategory: CommerceEventType.PromotionClick,
                    EventAttributes: {"foo": "bar"},
                    PromotionAction: {
                        PromotionActionType: PromotionActionType.PromotionClick,
                        PromotionList: [
                            {
                                Id: 'P_12345',
                                Name: 'Summer Sale Banner',
                                Creative: 'Summer Sale',
                                Position: 'featured_app_1',
                            }
                        ],
                    },
                });

                var promotionResult = [
                    'event',
                    'select_promotion',
                    {
                        promotion_id: 'P_12345',
                        promotion_name: 'Summer Sale Banner',
                        creative_name: 'Summer Sale',
                        creative_slot: 'featured_app_1',
                        foo: 'bar',
                        send_to: 'testMeasurementId',
                    },
                ];

                window.dataLayer[0].should.eql(promotionResult);

                done();
            });

            it('should include promotion view event custom attributes on GA4 view_promotion event', function (done) {
                mParticle.forwarder.process({
                    CurrencyCode: 'USD',
                    EventName: 'Test Promotion Action Event',
                    EventDataType: MessageType.Commerce,
                    EventCategory: CommerceEventType.PromotionView,
                    EventAttributes: {"foo": "bar"},
                    PromotionAction: {
                        PromotionActionType: PromotionActionType.PromotionView,
                        PromotionList: [
                            {
                                Id: 'P_12345',
                                Name: 'Summer Sale Banner',
                                Creative: 'Summer Sale',
                                Position: 'featured_app_1',
                            }
                        ],
                    },
                });

                var promotionResult = [
                    'event',
                    'view_promotion',
                    {
                        promotion_id: 'P_12345',
                        promotion_name: 'Summer Sale Banner',
                        creative_name: 'Summer Sale',
                        creative_slot: 'featured_app_1',
                        foo: 'bar',
                        send_to: 'testMeasurementId',
                    },
                ];

                window.dataLayer[0].should.eql(promotionResult);

                done();
            });
        });
    });

    describe('Consent State', () => {
        var consentMap = [
            {
                jsmap: null,
                map: 'Some_consent',
                maptype: 'ConsentPurposes',
                value: 'ad_user_data',
            },
            {
                jsmap: null,
                map: 'Storage_consent',
                maptype: 'ConsentPurposes',
                value: 'analytics_storage',
            },
            {
                jsmap: null,
                map: 'Other_test_consent',
                maptype: 'ConsentPurposes',
                value: 'ad_storage',
            },
            {
                jsmap: null,
                map: 'Test_consent',
                maptype: 'ConsentPurposes',
                value: 'ad_personalization',
            },
            {
                jsmap: null,
                map: 'Functionality_consent',
                maptype: 'ConsentPurposes',
                value: 'functionality_storage',
            },
            {
                jsmap: null,
                map: 'Personalization_consent',
                maptype: 'ConsentPurposes',
                value: 'personalization_storage',
            },
            {
                jsmap: null,
                map: 'Security_consent',
                maptype: 'ConsentPurposes',
                value: 'security_storage',
            },
        ];

        beforeEach(function () {
            window.dataLayer = [];
            var ga4Kit = window.GoogleAnalytics4Kit;
            if (ga4Kit) {
                delete ga4Kit.__mpGa4LastConsentState;
            }
        });

        it('should construct a Default Consent State Payload from Mappings', (done) => {
            mParticle.forwarder.init(
                {
                    conversionId: 'AW-123123123',
                    consentMappingSDK:
                        '[{&quot;jsmap&quot;:null,&quot;map&quot;:&quot;Some_consent&quot;,&quot;maptype&quot;:&quot;ConsentPurposes&quot;,&quot;value&quot;:&quot;ad_user_data&quot;},{&quot;jsmap&quot;:null,&quot;map&quot;:&quot;Storage_consent&quot;,&quot;maptype&quot;:&quot;ConsentPurposes&quot;,&quot;value&quot;:&quot;analytics_storage&quot;},{&quot;jsmap&quot;:null,&quot;map&quot;:&quot;Other_test_consent&quot;,&quot;maptype&quot;:&quot;ConsentPurposes&quot;,&quot;value&quot;:&quot;ad_storage&quot;},{&quot;jsmap&quot;:null,&quot;map&quot;:&quot;Test_consent&quot;,&quot;maptype&quot;:&quot;ConsentPurposes&quot;,&quot;value&quot;:&quot;ad_personalization&quot;},{&quot;jsmap&quot;:null,&quot;map&quot;:&quot;Functionality_consent&quot;,&quot;maptype&quot;:&quot;ConsentPurposes&quot;,&quot;value&quot;:&quot;functionality_storage&quot;},{&quot;jsmap&quot;:null,&quot;map&quot;:&quot;Personalization_consent&quot;,&quot;maptype&quot;:&quot;ConsentPurposes&quot;,&quot;value&quot;:&quot;personalization_storage&quot;},{&quot;jsmap&quot;:null,&quot;map&quot;:&quot;Security_consent&quot;,&quot;maptype&quot;:&quot;ConsentPurposes&quot;,&quot;value&quot;:&quot;security_storage&quot;}]',
                },
                reportService.cb,
                true
            );

            var expectedDataLayer = [
                'consent',
                'default',
                {
                    ad_user_data: 'denied',
                    ad_personalization: 'denied',
                    functionality_storage: 'denied',
                    personalization_storage: 'denied',
                    security_storage: 'denied',
                },
            ];

            // Initial elements of Data Layer are setup for gtag.
            // Consent state should be on the bottom
            window.dataLayer.length.should.eql(4);
            window.dataLayer[3][0].should.equal('consent');
            window.dataLayer[3][1].should.equal('default');
            window.dataLayer[3][2].should.deepEqual(expectedDataLayer[2]);
            done();
        });

        it('should construct a Default Consent State Payload from Default Settings and construct an Update Consent State Payload from Mappings', (done) => {
            mParticle.forwarder.init(
                {
                    conversionId: 'AW-123123123',
                    enableGtag: 'True',
                    consentMappingSDK: JSON.stringify(consentMap),
                    defaultAdUserDataConsentSDK: 'Granted', // Will be overriden by User Consent State
                    defaultAdPersonalizationConsentSDK: 'Granted', // Will be overriden by User Consent State
                    defaultAdStorageConsentSDK: 'Granted',
                    defaultAnalyticsStorageConsentSDK: 'Granted',
                },
                reportService.cb,
                true
            );

            var expectedDataLayer1 = [
                'consent',
                'default',
                {
                    ad_personalization: 'granted', // From Consent Settings
                    ad_user_data: 'granted', // From Consent Settings
                    ad_storage: 'granted', // From Consent Settings
                    analytics_storage: 'granted', // From Consent Settings
                },
            ];

            var expectedDataLayer2 = [
                'consent',
                'update',
                {
                    ad_personalization: 'denied', // From User Consent State
                    ad_user_data: 'denied', // From User Consent State
                    ad_storage: 'granted', // From Consent Settings
                    analytics_storage: 'granted', // From Consent Settings
                    functionality_storage: 'denied', // From User Consent State
                    personalization_storage: 'denied', // From User Consent State
                    security_storage: 'denied', // From User Consent State
                },
            ];

            // Initial elements of Data Layer are setup for gtag.
            // Consent state should be on the bottom
            window.dataLayer.length.should.eql(5);
            window.dataLayer[3][0].should.equal('consent');
            window.dataLayer[3][1].should.equal('default');
            window.dataLayer[3][2].should.deepEqual(expectedDataLayer1[2]);
            window.dataLayer[4][0].should.equal('consent');
            window.dataLayer[4][1].should.equal('update');
            window.dataLayer[4][2].should.deepEqual(expectedDataLayer2[2]);

            done();
        });

        it('should ignore Unspecified Consent Settings if NOT explicitely defined in Consent State', (done) => {
            mParticle.forwarder.init(
                {
                    conversionId: 'AW-123123123',
                    enableGtag: 'True',
                    consentMappingSDK: JSON.stringify(consentMap),
                    defaultAdUserDataConsentSDK: 'Unspecified',
                    defaultAdPersonalizationConsentSDK: 'Unspecified', // Will be overriden by User Consent State
                    defaultAdStorageConsentSDK: 'Unspecified', // Will be overriden by User Consent State
                    defaultAnalyticsStorageConsentSDK: 'Unspecified',
                },
                reportService.cb,
                true
            );

            var expectedDataLayer = [
                'consent',
                'default',
                {
                    ad_personalization: 'denied', // From User Consent State
                    ad_user_data: 'denied', // From User Consent State
                    functionality_storage: 'denied', // From User Consent State
                    personalization_storage: 'denied', // From User Consent State
                    security_storage: 'denied', // From User Consent State
                },
            ];

            // Initial elements of Data Layer are setup for gtag.
            // Consent state should be on the bottom
            window.dataLayer.length.should.eql(4);
            window.dataLayer[3][0].should.equal('consent');
            window.dataLayer[3][1].should.equal('default');
            window.dataLayer[3][2].should.deepEqual(expectedDataLayer[2]);

            done();
        });

        it('should construct a Consent State Update Payload when consent changes', (done) => {
            mParticle.forwarder.init(
                {
                    conversionId: 'AW-123123123',
                    enableGtag: 'True',
                    consentMappingSDK: JSON.stringify(consentMap),
                },
                reportService.cb,
                true
            );

            var expectedDataLayerBefore = [
                'consent',
                'update',
                {
                    ad_user_data: 'denied',
                    ad_personalization: 'denied',
                    functionality_storage: 'denied',
                    personalization_storage: 'denied',
                    security_storage: 'denied',
                },
            ];

            // Initial elements of Data Layer are setup for gtag.
            // Consent state should be on the bottom
            window.dataLayer.length.should.eql(4);
            window.dataLayer[3][0].should.equal('consent');
            window.dataLayer[3][1].should.equal('default');
            window.dataLayer[3][2].should.deepEqual(expectedDataLayerBefore[2]);

            mParticle.forwarder.process({
                EventName: 'Homepage',
                EventDataType: MessageType.PageEvent,
                EventCategory: EventType.Navigation,
                EventAttributes: {
                    showcase: 'something',
                    test: 'thisoneshouldgetmapped',
                    mp: 'rock',
                },
                ConsentState: {
                    getGDPRConsentState: function () {
                        return {
                            some_consent: {
                                Consented: true,
                                Timestamp: Date.now(),
                                Document: 'some_consent',
                            },
                            ignored_consent: {
                                Consented: false,
                                Timestamp: Date.now(),
                                Document: 'ignored_consent',
                            },
                            test_consent: {
                                Consented: true,
                                Timestamp: Date.now(),
                                Document: 'test_consent',
                            },
                        };
                    },

                    getCCPAConsentState: function () {
                        return {
                            data_sale_opt_out: {
                                Consented: false,
                                Timestamp: Date.now(),
                                Document: 'some_consent',
                            },
                        };
                    },
                },
            });

            var expectedDataLayerAfter = [
                'consent',
                'update',
                {
                    ad_user_data: 'granted',
                    ad_personalization: 'granted',
                },
            ];

            // Initial elements of Data Layer are setup for gtag.
            // Consent Default is index 3
            // Consent Update is index 4
            // Event is index 5
            window.dataLayer.length.should.eql(6);
            window.dataLayer[4][0].should.equal('consent');
            window.dataLayer[4][1].should.equal('update');
            window.dataLayer[4][2].should.deepEqual(expectedDataLayerAfter[2]);

            mParticle.forwarder.process({
                EventName: 'Homepage',
                EventDataType: MessageType.PageEvent,
                EventCategory: EventType.Navigation,
                EventAttributes: {
                    showcase: 'something',
                    test: 'thisoneshouldgetmapped',
                    mp: 'rock',
                },
                ConsentState: {
                    getGDPRConsentState: function () {
                        return {
                            some_consent: {
                                Consented: true,
                                Timestamp: Date.now(),
                                Document: 'some_consent',
                            },
                            ignored_consent: {
                                Consented: false,
                                Timestamp: Date.now(),
                                Document: 'ignored_consent',
                            },
                            test_consent: {
                                Consented: true,
                                Timestamp: Date.now(),
                                Document: 'test_consent',
                            },
                            other_test_consent: {
                                Consented: true,
                                Timestamp: Date.now(),
                                Document: 'other_test_consent',
                            },
                            storage_consent: {
                                Consented: false,
                                Timestamp: Date.now(),
                                Document: 'storage_consent',
                            },
                        };
                    },

                    getCCPAConsentState: function () {
                        return {
                            data_sale_opt_out: {
                                Consented: false,
                                Timestamp: Date.now(),
                                Document: 'data_sale_opt_out',
                            },
                        };
                    },
                },
            });

            var expectedDataLayerFinal = [
                'consent',
                'update',
                {
                    ad_personalization: 'granted',
                    ad_storage: 'granted',
                    ad_user_data: 'granted',
                    analytics_storage: 'denied',
                },
            ];

            // Initial elements of Data Layer are setup for gtag.
            // Consent Default is index 3
            // Consent Update is index 4
            // Event is index 5
            // Consent Update #2 is index 6
            // Event #2 is index 7
            window.dataLayer.length.should.eql(8);
            window.dataLayer[6][0].should.equal('consent');
            window.dataLayer[6][1].should.equal('update');
            window.dataLayer[6][2].should.deepEqual(expectedDataLayerFinal[2]);

            done();
        });

        it('should construct a Consent State Update Payload with Consent Setting Defaults when consent changes', (done) => {
            mParticle.forwarder.init(
                {
                    conversionId: 'AW-123123123',
                    enableGtag: 'True',
                    consentMappingSDK: JSON.stringify(consentMap),
                    defaultAdUserDataConsentSDK: 'Granted', // Will be overriden by User Consent State
                    defaultAdPersonalizationConsentSDK: 'Granted', // Will be overriden by User Consent State
                    defaultAdStorageConsentSDK: 'Granted',
                    defaultAnalyticsStorageConsentSDK: 'Granted',
                },
                reportService.cb,
                true
            );

            var expectedDataLayerBefore1 = [
                'consent',
                'default',
                {
                    ad_personalization: 'granted', // From Consent Settings
                    ad_user_data: 'granted', // From Consent Settings
                    ad_storage: 'granted', // From Consent Settings
                    analytics_storage: 'granted', // From Consent Settings
                },
            ];

            var expectedDataLayerBefore2 = [
                'consent',
                'update',
                {
                    ad_personalization: 'denied', // From User Consent State
                    ad_user_data: 'denied', // From User Consent State
                    ad_storage: 'granted', // From Consent Settings
                    analytics_storage: 'granted', // From Consent Settings
                    functionality_storage: 'denied', // From User Consent State
                    personalization_storage: 'denied', // From User Consent State
                    security_storage: 'denied', // From User Consent State
                },
            ];

            // Initial elements of Data Layer are setup for gtag.
            // Default Consent payload from default settings should be index 3
            // Update Consent payload from mappings should be on the bottom (index 4)
            window.dataLayer.length.should.eql(5);
            window.dataLayer[3][0].should.equal('consent');
            window.dataLayer[3][1].should.equal('default');
            window.dataLayer[3][2].should.deepEqual(expectedDataLayerBefore1[2]);
            window.dataLayer[4][0].should.equal('consent');
            window.dataLayer[4][1].should.equal('update');
            window.dataLayer[4][2].should.deepEqual(expectedDataLayerBefore2[2]);

            mParticle.forwarder.process({
                EventName: 'Homepage',
                EventDataType: MessageType.PageEvent,
                EventCategory: EventType.Navigation,
                EventAttributes: {
                    showcase: 'something',
                    test: 'thisoneshouldgetmapped',
                    mp: 'rock',
                },
                ConsentState: {
                    getGDPRConsentState: function () {
                        return {
                            some_consent: {
                                Consented: true,
                                Timestamp: Date.now(),
                                Document: 'some_consent',
                            },
                            ignored_consent: {
                                Consented: false,
                                Timestamp: Date.now(),
                                Document: 'ignored_consent',
                            },
                            test_consent: {
                                Consented: true,
                                Timestamp: Date.now(),
                                Document: 'test_consent',
                            },
                        };
                    },

                    getCCPAConsentState: function () {
                        return {
                            data_sale_opt_out: {
                                Consented: false,
                                Timestamp: Date.now(),
                                Document: 'data_sale_opt_out',
                            },
                        };
                    },
                },
            });

            var expectedDataLayerAfter = [
                'consent',
                'update',
                {
                    ad_personalization: 'granted', // From Event Consent State Change
                    ad_user_data: 'granted', // From Event Consent State Change
                    ad_storage: 'granted', // From Consent Settings
                    analytics_storage: 'granted', // From Consent Settings
                },
            ];

            // Initial elements of Data Layer are setup for gtag.
            // Consent Default is index 3
            // Initial Consent Update from mappings is index 4
            // Consent Update #2 is index 5
            // Event is index 6
            window.dataLayer.length.should.eql(7);
            window.dataLayer[5][0].should.equal('consent');
            window.dataLayer[5][1].should.equal('update');
            window.dataLayer[5][2].should.deepEqual(expectedDataLayerAfter[2]);

            mParticle.forwarder.process({
                EventName: 'Homepage',
                EventDataType: MessageType.PageEvent,
                EventCategory: EventType.Navigation,
                EventAttributes: {
                    showcase: 'something',
                    test: 'thisoneshouldgetmapped',
                    mp: 'rock',
                },
                ConsentState: {
                    getGDPRConsentState: function () {
                        return {
                            some_consent: {
                                Consented: true,
                                Timestamp: Date.now(),
                                Document: 'some_consent',
                            },
                            ignored_consent: {
                                Consented: false,
                                Timestamp: Date.now(),
                                Document: 'ignored_consent',
                            },
                            test_consent: {
                                Consented: true,
                                Timestamp: Date.now(),
                                Document: 'test_consent',
                            },
                            other_test_consent: {
                                Consented: true,
                                Timestamp: Date.now(),
                                Document: 'other_test_consent',
                            },
                            storage_consent: {
                                Consented: false,
                                Timestamp: Date.now(),
                                Document: 'storage_consent',
                            },
                        };
                    },

                    getCCPAConsentState: function () {
                        return {
                            data_sale_opt_out: {
                                Consented: false,
                                Timestamp: Date.now(),
                                Document: 'data_sale_opt_out',
                            },
                        };
                    },
                },
            });

            var expectedDataLayerFinal = [
                'consent',
                'update',
                {
                    ad_personalization: 'granted', // From Previous Event State Change
                    ad_storage: 'granted', // From Previous Event State Change
                    ad_user_data: 'granted', // From Consent Settings
                    analytics_storage: 'denied', // From FinalEvent Consent State Change
                },
            ];

            // Initial elements of Data Layer are setup for gtag.
            // Consent Default is index 3
            // Initial Consent Update from mappings is index 4
            // Consent Update #2 is index 5
            // Event is index 6
            // Consent Update #3 is index 7
            // Event #2 is index 8
            window.dataLayer.length.should.eql(9);
            window.dataLayer[7][0].should.equal('consent');
            window.dataLayer[7][1].should.equal('update');
            window.dataLayer[7][2].should.deepEqual(expectedDataLayerFinal[2]);
            done();
        });

        it('should NOT construct a Consent State Update Payload if consent DOES NOT change', (done) => {
            mParticle.forwarder.init(
                {
                    conversionId: 'AW-123123123',
                    enableGtag: 'True',
                    consentMappingSDK: JSON.stringify(consentMap),
                },
                reportService.cb,
                true
            );

            var expectedDataLayerBefore = [
                'consent',
                'update',
                {
                    ad_user_data: 'denied',
                    ad_personalization: 'denied',
                    functionality_storage: 'denied',
                    personalization_storage: 'denied',
                    security_storage: 'denied',
                },
            ];

            // Initial elements of Data Layer are setup for gtag.
            // Consent state should be on the bottom
            window.dataLayer.length.should.eql(4);
            window.dataLayer[3][0].should.equal('consent');
            window.dataLayer[3][1].should.equal('default');
            window.dataLayer[3][2].should.deepEqual(expectedDataLayerBefore[2]);

            mParticle.forwarder.process({
                EventName: 'Homepage',
                EventDataType: MessageType.PageEvent,
                EventCategory: EventType.Navigation,
                EventAttributes: {
                    showcase: 'something',
                    test: 'thisoneshouldgetmapped',
                    mp: 'rock',
                },
                ConsentState: {
                    getGDPRConsentState: function () {
                        return {
                            some_consent: {
                                Consented: false,
                                Timestamp: Date.now(),
                                Document: 'some_consent',
                            },
                            test_consent: {
                                Consented: false,
                                Timestamp: Date.now(),
                                Document: 'test_consent',
                            },
                            functionality_consent: {
                                Consented: false,
                                Timestamp: Date.now(),
                                Document: 'functionality_consent',
                            },
                            personalization_consent: {
                                Consented: false,
                                Timestamp: Date.now(),
                                Document: 'personalization_consent',
                            },
                            security_consent: {
                                Consented: false,
                                Timestamp: Date.now(),
                                Document: 'security_consent',
                            },
                        };
                    },
                },
            });

            // Last Element of data layer should only contain actual event
            window.dataLayer.length.should.eql(5);
            window.dataLayer[4][0].should.equal('event');
            window.dataLayer[4][1].should.equal('Homepage');

            done();
        });

        it('should NOT construct any Consent State Payload if consent mappings and settings are undefined', (done) => {
            mParticle.forwarder.init(
                {
                    conversionId: 'AW-123123123',
                    enableGtag: 'True',
                },
                reportService.cb,
                true
            );

            // Initial elements of Data Layer are setup for gtag.
            // Consent state should be on the bottom
            window.dataLayer.length.should.eql(3);

            mParticle.forwarder.process({
                EventName: 'Homepage',
                EventDataType: MessageType.PageEvent,
                EventCategory: EventType.Navigation,
                EventAttributes: {
                    showcase: 'something',
                    test: 'thisoneshouldgetmapped',
                    mp: 'rock',
                },
                ConsentState: {
                    getGDPRConsentState: function () {
                        return {
                            some_consent: {
                                Consented: true,
                                Timestamp: Date.now(),
                                Document: 'some_consent',
                            },
                            ignored_consent: {
                                Consented: false,
                                Timestamp: Date.now(),
                                Document: 'ignored_consent',
                            },
                            test_consent: {
                                Consented: true,
                                Timestamp: Date.now(),
                                Document: 'test_consent',
                            },
                            other_test_consent: {
                                Consented: true,
                                Timestamp: Date.now(),
                                Document: 'other_test_consent',
                            },
                            storage_consent: {
                                Consented: false,
                                Timestamp: Date.now(),
                                Document: 'storage_consent',
                            },
                        };
                    },

                    getCCPAConsentState: function () {
                        return {
                            data_sale_opt_out: {
                                Consented: false,
                                Timestamp: Date.now(),
                                Document: 'data_sale_opt_out',
                            },
                        };
                    },
                },
            });

            // There should be no additional consent update events
            // as the consent state is not mapped to any gtag consent settings
            // The last element of data layer should only contain actual event
            window.dataLayer.length.should.eql(4);
            window.dataLayer[3][0].should.equal('event');

            done();
        });

        it('should construct Consent State Payloads if consent mappings is undefined but settings defaults are defined', (done) => {
            mParticle.forwarder.init(
                {
                    conversionId: 'AW-123123123',
                    enableGtag: 'True',
                    defaultAdUserDataConsentSDK: 'Granted',
                    defaultAdPersonalizationConsentSDK: 'Denied',
                    defaultAdStorageConsentSDK: 'Granted',
                    defaultAnalyticsStorageConsentSDK: 'Denied',
                },
                reportService.cb,
                true
            );

            var expectedDataLayerBefore = [
                'consent',
                'default',
                {
                    ad_user_data: 'granted',
                    ad_personalization: 'denied',
                    ad_storage: 'granted',
                    analytics_storage: 'denied',
                },
            ];

            // Initial elements of Data Layer are setup for gtag.
            // Consent state should be on the bottom
            window.dataLayer.length.should.eql(4);
            window.dataLayer[3][0].should.equal('consent');
            window.dataLayer[3][1].should.equal('default');
            window.dataLayer[3][2].should.deepEqual(expectedDataLayerBefore[2]);

            mParticle.forwarder.process({
                EventName: 'Homepage',
                EventDataType: MessageType.PageEvent,
                EventCategory: EventType.Navigation,
                EventAttributes: {
                    showcase: 'something',
                    test: 'thisoneshouldgetmapped',
                    mp: 'rock',
                },
                ConsentState: {
                    getGDPRConsentState: function () {
                        return {
                            some_consent: {
                                Consented: true,
                                Timestamp: Date.now(),
                                Document: 'some_consent',
                            },
                            ignored_consent: {
                                Consented: false,
                                Timestamp: Date.now(),
                                Document: 'ignored_consent',
                            },
                            test_consent: {
                                Consented: true,
                                Timestamp: Date.now(),
                                Document: 'test_consent',
                            },
                        };
                    },

                    getCCPAConsentState: function () {
                        return {
                            data_sale_opt_out: {
                                Consented: false,
                                Timestamp: Date.now(),
                                Document: 'data_sale_opt_out',
                            },
                        };
                    },
                },
            });

            // There should be no additional consent update events
            // as the consent state is not mapped to any gtag consent settings
            // The last element of data layer should only contain actual event
            window.dataLayer.length.should.eql(5);
            window.dataLayer[3][0].should.equal('consent');
            window.dataLayer[3][1].should.equal('default');
            window.dataLayer[3][2].should.deepEqual(expectedDataLayerBefore[2]);

            window.dataLayer[4][0].should.equal('event');

            done();
        });

        describe('Consent Withdrawal and Opt-Out', function () {
            var partialConsentMap = [
                {
                    jsmap: null,
                    map: 'Storage_consent',
                    maptype: 'ConsentPurposes',
                    value: 'analytics_storage',
                },
            ];

            function findConsentUpdateSince(startIndex) {
                for (var i = window.dataLayer.length - 1; i >= startIndex; i--) {
                    var entry = window.dataLayer[i];
                    if (entry && entry[0] === 'consent' && entry[1] === 'update') {
                        return { index: i, entry: entry };
                    }
                }
                return null;
            }

            function findConfigSince(startIndex) {
                for (var i = startIndex; i < window.dataLayer.length; i++) {
                    var entry = window.dataLayer[i];
                    if (entry && entry[0] === 'config') {
                        return { index: i, entry: entry };
                    }
                }
                return null;
            }

            beforeEach(function () {
                window.dataLayer = [];
                delete window['ga-disable-testMeasurementId'];
                var ga4Kit = window.GoogleAnalytics4Kit;
                if (ga4Kit) {
                    delete ga4Kit.__mpGa4DeniedConsentOwners;
                    delete ga4Kit.__mpGa4DisableMeasurementIds;
                    delete ga4Kit.__mpGa4LastConsentState;
                }
            });

            after(function () {
                delete window['ga-disable-testMeasurementId'];
                var ga4Kit = window.GoogleAnalytics4Kit;
                if (ga4Kit) {
                    delete ga4Kit.__mpGa4DeniedConsentOwners;
                    delete ga4Kit.__mpGa4DisableMeasurementIds;
                    delete ga4Kit.__mpGa4LastConsentState;
                }
            });

            it('should deny only managed Google consent properties and set ga-disable when consent is withdrawn with partial mappings', (done) => {
                var originalGetCurrentUser = mParticle.Identity.getCurrentUser;
                var consentedUser = {
                    getMPID: function () {
                        return '123';
                    },
                    getUserIdentities: function () {
                        return { userIdentities: { customerid: 'abc' } };
                    },
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    storage_consent: {
                                        Consented: true,
                                    },
                                };
                            },
                        };
                    },
                };
                var withdrawnUser = {
                    getMPID: function () {
                        return '123';
                    },
                    getUserIdentities: function () {
                        return { userIdentities: { customerid: 'abc' } };
                    },
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    storage_consent: {
                                        Consented: false,
                                    },
                                };
                            },
                        };
                    },
                };
                mParticle.Identity.getCurrentUser = function () {
                    return consentedUser;
                };

                try {
                    mParticle.forwarder.init(
                        {
                            measurementId: 'testMeasurementId',
                            consentMappingSDK: JSON.stringify(
                                partialConsentMap
                            ),
                        },
                        reportService.cb,
                        true
                    );

                    mParticle.forwarder.onConsentChanged(withdrawnUser, false);

                    window['ga-disable-testMeasurementId'].should.equal(true);
                    var revokeEntry =
                        window.dataLayer[window.dataLayer.length - 1];
                    revokeEntry[0].should.equal('consent');
                    revokeEntry[1].should.equal('update');
                    revokeEntry[2].should.deepEqual({
                        analytics_storage: 'denied',
                    });

                    mParticle.forwarder.onConsentChanged(consentedUser, true);

                    window['ga-disable-testMeasurementId'].should.equal(false);
                    var restoreEntry =
                        window.dataLayer[window.dataLayer.length - 1];
                    restoreEntry[0].should.equal('consent');
                    restoreEntry[1].should.equal('update');
                    restoreEntry[2].should.deepEqual({
                        analytics_storage: 'granted',
                    });
                } finally {
                    mParticle.Identity.getCurrentUser = originalGetCurrentUser;
                }

                done();
            });

            it('should deny only default consent properties and restore them when defaults are configured without mappings', (done) => {
                mParticle.forwarder.init(
                    {
                        measurementId: 'testMeasurementId',
                        defaultAnalyticsStorageConsentSDK: 'Granted',
                        defaultAdStorageConsentSDK: 'Denied',
                    },
                    reportService.cb,
                    true
                );

                mParticle.forwarder.onConsentChanged(null, false);

                window['ga-disable-testMeasurementId'].should.equal(true);
                var revokeEntry = window.dataLayer[window.dataLayer.length - 1];
                revokeEntry[0].should.equal('consent');
                revokeEntry[1].should.equal('update');
                revokeEntry[2].should.deepEqual({
                    analytics_storage: 'denied',
                    ad_storage: 'denied',
                });

                mParticle.forwarder.onConsentChanged(null, true);

                window['ga-disable-testMeasurementId'].should.equal(false);
                var restoreEntry =
                    window.dataLayer[window.dataLayer.length - 1];
                restoreEntry[0].should.equal('consent');
                restoreEntry[1].should.equal('update');
                restoreEntry[2].should.deepEqual({
                    analytics_storage: 'granted',
                    ad_storage: 'denied',
                });

                done();
            });

            it('should set and clear ga-disable without sending consent updates when consent is withdrawn and re-granted without mappings or defaults', (done) => {
                mParticle.forwarder.init(
                    {
                        measurementId: 'testMeasurementId',
                    },
                    reportService.cb,
                    true
                );

                var dataLayerLengthAfterInit = window.dataLayer.length;

                mParticle.forwarder.onConsentChanged(null, false);

                window['ga-disable-testMeasurementId'].should.equal(true);
                window.dataLayer.length.should.equal(dataLayerLengthAfterInit);

                mParticle.forwarder.onConsentChanged(null, true);

                window['ga-disable-testMeasurementId'].should.equal(false);
                window.dataLayer.length.should.equal(dataLayerLengthAfterInit);

                done();
            });

            it('should clear ga-disable and send matching mapped consent update when consent is granted again with mappings', (done) => {
                mParticle.forwarder.init(
                    {
                        measurementId: 'testMeasurementId',
                        consentMappingSDK: JSON.stringify(consentMap),
                    },
                    reportService.cb,
                    true
                );

                mParticle.forwarder.onConsentChanged(null, false);
                window['ga-disable-testMeasurementId'].should.equal(true);

                var regrantedUser = {
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    some_consent: {
                                        Consented: true,
                                    },
                                    storage_consent: {
                                        Consented: true,
                                    },
                                    test_consent: {
                                        Consented: false,
                                    },
                                };
                            },
                        };
                    },
                };

                mParticle.forwarder.onConsentChanged(regrantedUser, true);

                window['ga-disable-testMeasurementId'].should.equal(false);
                var lastEntry = window.dataLayer[window.dataLayer.length - 1];
                lastEntry[0].should.equal('consent');
                lastEntry[1].should.equal('update');
                lastEntry[2].should.deepEqual({
                    ad_user_data: 'granted',
                    analytics_storage: 'granted',
                    ad_personalization: 'denied',
                });

                done();
            });

            it('should set and clear ga-disable without sending consent updates on setOptOut(true) and setOptOut(false) without mappings or defaults', (done) => {
                mParticle.forwarder.init(
                    {
                        measurementId: 'testMeasurementId',
                    },
                    reportService.cb,
                    true
                );

                var dataLayerLengthAfterInit = window.dataLayer.length;

                mParticle.forwarder.setOptOut(true);

                window['ga-disable-testMeasurementId'].should.equal(true);
                window.dataLayer.length.should.equal(dataLayerLengthAfterInit);

                mParticle.forwarder.setOptOut(false);

                window['ga-disable-testMeasurementId'].should.equal(false);
                window.dataLayer.length.should.equal(dataLayerLengthAfterInit);

                done();
            });

            it('should use the calling instance user consent on setOptOut(false) when default and named instances have opposing consent states', (done) => {
                var originalGetCurrentUser = mParticle.Identity.getCurrentUser;
                var defaultInstanceUser = {
                    getMPID: function () {
                        return 'default-mpid';
                    },
                    getUserIdentities: function () {
                        return { userIdentities: {} };
                    },
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    storage_consent: {
                                        Consented: true,
                                    },
                                };
                            },
                        };
                    },
                };
                var namedInstanceUser = {
                    getMPID: function () {
                        return 'named-mpid';
                    },
                    getUserIdentities: function () {
                        return { userIdentities: {} };
                    },
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    storage_consent: {
                                        Consented: false,
                                    },
                                };
                            },
                        };
                    },
                };

                mParticle.Identity.getCurrentUser = function () {
                    return defaultInstanceUser;
                };

                try {
                    mParticle.forwarder.init(
                        {
                            measurementId: 'testMeasurementId',
                            consentMappingSDK: JSON.stringify(
                                partialConsentMap
                            ),
                        },
                        reportService.cb,
                        true
                    );

                    mParticle.forwarder.setOptOut(true, namedInstanceUser);
                    var lengthAfterOptOut = window.dataLayer.length;
                    mParticle.forwarder.setOptOut(false, namedInstanceUser);

                    window['ga-disable-testMeasurementId'].should.equal(false);
                    window.dataLayer.length.should.equal(
                        lengthAfterOptOut + 1
                    );
                    var lastEntry =
                        window.dataLayer[window.dataLayer.length - 1];
                    lastEntry[0].should.equal('consent');
                    lastEntry[1].should.equal('update');
                    lastEntry[2].should.deepEqual({
                        analytics_storage: 'denied',
                    });

                    mParticle.forwarder.setOptOut(true, null);
                    var lengthBeforeNullRestore = window.dataLayer.length;
                    mParticle.forwarder.setOptOut(false, null);
                    window.dataLayer.length.should.equal(
                        lengthBeforeNullRestore
                    );
                } finally {
                    mParticle.Identity.getCurrentUser = originalGetCurrentUser;
                }

                done();
            });

            it('should not clear a pre-existing external ga-disable flag across revoke and restore or setOptOut(false)', (done) => {
                mParticle.forwarder.init(
                    {
                        measurementId: 'testMeasurementId',
                    },
                    reportService.cb,
                    true
                );

                window['ga-disable-testMeasurementId'] = true;
                var dataLayerLengthBefore = window.dataLayer.length;

                mParticle.forwarder.setOptOut(false);
                window['ga-disable-testMeasurementId'].should.equal(true);
                window.dataLayer.length.should.equal(dataLayerLengthBefore);

                mParticle.forwarder.onConsentChanged(null, false);
                mParticle.forwarder.onConsentChanged(null, true);
                window['ga-disable-testMeasurementId'].should.equal(true);

                done();
            });

            it('should keep ga-disable true when the site disables measurement after the kit does until the site clears it', (done) => {
                mParticle.forwarder.init(
                    {
                        measurementId: 'testMeasurementId',
                    },
                    reportService.cb,
                    true
                );

                mParticle.forwarder.setOptOut(true);
                window['ga-disable-testMeasurementId'].should.equal(true);

                // External consent manager disables measurement while SDK opt-out is active.
                window['ga-disable-testMeasurementId'] = true;

                mParticle.forwarder.setOptOut(false);
                window['ga-disable-testMeasurementId'].should.equal(true);

                // Clearing the external flag re-enables measurement once SDK opt-out is off.
                window['ga-disable-testMeasurementId'] = false;
                window['ga-disable-testMeasurementId'].should.equal(false);

                done();
            });

            it('should clear stale ga-disable ownership after full kit re-initialization following unmapped consent withdrawal and re-grant', (done) => {
                var GA4Constructor = mParticle.forwarder.constructor;
                var firstKit = new GA4Constructor();
                firstKit._instanceName = 'default_instance';
                firstKit._initGeneration = 1;
                firstKit.init(
                    {
                        measurementId: 'testMeasurementId',
                    },
                    reportService.cb,
                    true
                );

                firstKit.onConsentChanged(null, false);
                window['ga-disable-testMeasurementId'].should.equal(true);

                // Simulate full mParticle.init() constructing a fresh kit and Common instance.
                var reinitKit = new GA4Constructor();
                reinitKit._instanceName = 'default_instance';
                reinitKit._initGeneration = 2;
                reinitKit.init(
                    {
                        measurementId: 'testMeasurementId',
                    },
                    reportService.cb,
                    true
                );

                window['ga-disable-testMeasurementId'].should.equal(false);

                // Subsequent withdrawal and re-grant continue to toggle cleanly.
                reinitKit.onConsentChanged(null, false);
                window['ga-disable-testMeasurementId'].should.equal(true);
                reinitKit.onConsentChanged(null, true);
                window['ga-disable-testMeasurementId'].should.equal(false);

                done();
            });

            it('should clear stale denied consent ownership and restore gtag consent after full kit re-initialization with mappings', (done) => {
                var originalGetCurrentUser = mParticle.Identity.getCurrentUser;
                var consentedUser = {
                    getMPID: function () {
                        return '123';
                    },
                    getUserIdentities: function () {
                        return { userIdentities: { customerid: 'abc' } };
                    },
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    storage_consent: {
                                        Consented: true,
                                    },
                                };
                            },
                        };
                    },
                };
                var revokedUser = {
                    getMPID: function () {
                        return '123';
                    },
                    getUserIdentities: function () {
                        return { userIdentities: { customerid: 'abc' } };
                    },
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    storage_consent: {
                                        Consented: false,
                                    },
                                };
                            },
                        };
                    },
                };
                mParticle.Identity.getCurrentUser = function () {
                    return consentedUser;
                };

                try {
                    var GA4Constructor = mParticle.forwarder.constructor;
                    var firstKit = new GA4Constructor();
                    firstKit._instanceName = 'default_instance';
                    firstKit._initGeneration = 1;
                    firstKit.init(
                        {
                            measurementId: 'testMeasurementId',
                            consentMappingSDK: JSON.stringify(
                                partialConsentMap
                            ),
                        },
                        reportService.cb,
                        true
                    );

                    firstKit.onConsentChanged(revokedUser, false);
                    window['ga-disable-testMeasurementId'].should.equal(true);

                    // Full re-init after consent is re-granted builds a fresh kit instance.
                    var startIndex = window.dataLayer.length;
                    var reinitKit = new GA4Constructor();
                    reinitKit._instanceName = 'default_instance';
                    reinitKit._initGeneration = 2;
                    reinitKit.init(
                        {
                            measurementId: 'testMeasurementId',
                            consentMappingSDK: JSON.stringify(
                                partialConsentMap
                            ),
                        },
                        reportService.cb,
                        true
                    );

                    window['ga-disable-testMeasurementId'].should.equal(false);
                    var restoreHit = findConsentUpdateSince(startIndex);
                    var configHit = findConfigSince(startIndex);
                    restoreHit.should.not.equal(null);
                    configHit.should.not.equal(null);
                    (restoreHit.index < configHit.index).should.equal(true);
                    restoreHit.entry[2].should.deepEqual({
                        analytics_storage: 'granted',
                    });

                    // A later revoke and restore on the new kit is not masked by the old owner.
                    reinitKit.onConsentChanged(revokedUser, false);
                    window['ga-disable-testMeasurementId'].should.equal(true);
                    reinitKit.onConsentChanged(consentedUser, true);
                    window['ga-disable-testMeasurementId'].should.equal(false);
                    var secondRestoreEntry =
                        window.dataLayer[window.dataLayer.length - 1];
                    secondRestoreEntry[0].should.equal('consent');
                    secondRestoreEntry[1].should.equal('update');
                    secondRestoreEntry[2].should.deepEqual({
                        analytics_storage: 'granted',
                    });
                } finally {
                    mParticle.Identity.getCurrentUser = originalGetCurrentUser;
                }

                done();
            });

            it('should keep ga-disable true across persisted opt-out re-init and clear it on setOptOut(false)', (done) => {
                var GA4Constructor = mParticle.forwarder.constructor;
                var firstKit = new GA4Constructor();
                firstKit._instanceName = 'default_instance';
                firstKit._initGeneration = 1;
                firstKit.init(
                    {
                        measurementId: 'testMeasurementId',
                    },
                    reportService.cb,
                    true
                );

                firstKit.setOptOut(true, null);
                window['ga-disable-testMeasurementId'].should.equal(true);

                var reinitKit = new GA4Constructor();
                reinitKit._instanceName = 'default_instance';
                reinitKit._initGeneration = 2;
                reinitKit._isInitialOptOut = true;
                reinitKit.init(
                    {
                        measurementId: 'testMeasurementId',
                    },
                    reportService.cb,
                    true
                );
                delete reinitKit._isInitialOptOut;
                window['ga-disable-testMeasurementId'].should.equal(true);

                reinitKit.setOptOut(true, null);
                window['ga-disable-testMeasurementId'].should.equal(true);

                reinitKit.setOptOut(false, null);
                window['ga-disable-testMeasurementId'].should.equal(false);

                done();
            });

            it('should isolate ga-disable and denied consent ownership across multiple SDK instances on re-init', (done) => {
                var originalGetCurrentUser = mParticle.Identity.getCurrentUser;
                var consentedUser = {
                    getMPID: function () {
                        return '123';
                    },
                    getUserIdentities: function () {
                        return { userIdentities: { customerid: 'abc' } };
                    },
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    storage_consent: {
                                        Consented: true,
                                    },
                                };
                            },
                        };
                    },
                };
                var revokedUser = {
                    getMPID: function () {
                        return '123';
                    },
                    getUserIdentities: function () {
                        return { userIdentities: { customerid: 'abc' } };
                    },
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    storage_consent: {
                                        Consented: false,
                                    },
                                };
                            },
                        };
                    },
                };
                mParticle.Identity.getCurrentUser = function () {
                    return consentedUser;
                };

                try {
                    var GA4Constructor = mParticle.forwarder.constructor;
                    var defaultKit1 = new GA4Constructor();
                    defaultKit1._instanceName = 'default_instance';
                    defaultKit1._initGeneration = 1;
                    defaultKit1.init(
                        {
                            measurementId: 'testMeasurementId',
                            consentMappingSDK: JSON.stringify(
                                partialConsentMap
                            ),
                        },
                        reportService.cb,
                        true
                    );

                    var secondaryKit1 = new GA4Constructor();
                    secondaryKit1._instanceName = 'secondary_instance';
                    secondaryKit1._initGeneration = 2;
                    secondaryKit1.init(
                        {
                            measurementId: 'testMeasurementId',
                            consentMappingSDK: JSON.stringify(
                                partialConsentMap
                            ),
                        },
                        reportService.cb,
                        true
                    );

                    // Default instance revokes consent.
                    defaultKit1.onConsentChanged(revokedUser, false);
                    window['ga-disable-testMeasurementId'].should.equal(true);

                    // Re-initializing secondary instance must not clear default instance's disablement or denial.
                    var secondaryKit2 = new GA4Constructor();
                    secondaryKit2._instanceName = 'secondary_instance';
                    secondaryKit2._initGeneration = 3;
                    secondaryKit2.init(
                        {
                            measurementId: 'testMeasurementId',
                            consentMappingSDK: JSON.stringify(
                                partialConsentMap
                            ),
                        },
                        reportService.cb,
                        true
                    );
                    window['ga-disable-testMeasurementId'].should.equal(true);

                    secondaryKit2.onConsentChanged(consentedUser, true);
                    var maskedEntry =
                        window.dataLayer[window.dataLayer.length - 1];
                    maskedEntry[0].should.equal('consent');
                    maskedEntry[1].should.equal('update');
                    maskedEntry[2].should.deepEqual({
                        analytics_storage: 'denied',
                    });

                    // Secondary instance also revokes, then default instance re-initializes with consent granted.
                    secondaryKit2.onConsentChanged(revokedUser, false);

                    var defaultKit2Start = window.dataLayer.length;
                    var defaultKit2 = new GA4Constructor();
                    defaultKit2._instanceName = 'default_instance';
                    defaultKit2._initGeneration = 4;
                    defaultKit2.init(
                        {
                            measurementId: 'testMeasurementId',
                            consentMappingSDK: JSON.stringify(
                                partialConsentMap
                            ),
                        },
                        reportService.cb,
                        true
                    );

                    // Secondary instance is still revoked, so ga-disable stays true and consent stays denied.
                    window['ga-disable-testMeasurementId'].should.equal(true);
                    var stillMaskedHit = findConsentUpdateSince(
                        defaultKit2Start
                    );
                    stillMaskedHit.should.not.equal(null);
                    stillMaskedHit.entry[2].should.deepEqual({
                        analytics_storage: 'denied',
                    });

                    // Re-initializing secondary instance with consent granted finally re-enables collection.
                    var secondaryKit3Start = window.dataLayer.length;
                    var secondaryKit3 = new GA4Constructor();
                    secondaryKit3._instanceName = 'secondary_instance';
                    secondaryKit3._initGeneration = 5;
                    secondaryKit3.init(
                        {
                            measurementId: 'testMeasurementId',
                            consentMappingSDK: JSON.stringify(
                                partialConsentMap
                            ),
                        },
                        reportService.cb,
                        true
                    );
                    window['ga-disable-testMeasurementId'].should.equal(false);
                    var finalHit = findConsentUpdateSince(secondaryKit3Start);
                    finalHit.should.not.equal(null);
                    finalHit.entry[2].should.deepEqual({
                        analytics_storage: 'granted',
                    });
                } finally {
                    mParticle.Identity.getCurrentUser = originalGetCurrentUser;
                }

                done();
            });

            it('should preserve an external ga-disable flag across full kit re-initialization until the site clears it', (done) => {
                var GA4Constructor = mParticle.forwarder.constructor;
                var firstKit = new GA4Constructor();
                firstKit._instanceName = 'default_instance';
                firstKit._initGeneration = 1;
                firstKit.init(
                    {
                        measurementId: 'testMeasurementId',
                    },
                    reportService.cb,
                    true
                );

                firstKit.onConsentChanged(null, false);
                window['ga-disable-testMeasurementId'] = true;

                var reinitKit = new GA4Constructor();
                reinitKit._instanceName = 'default_instance';
                reinitKit._initGeneration = 2;
                reinitKit.init(
                    {
                        measurementId: 'testMeasurementId',
                    },
                    reportService.cb,
                    true
                );

                window['ga-disable-testMeasurementId'].should.equal(true);

                window['ga-disable-testMeasurementId'] = false;
                window['ga-disable-testMeasurementId'].should.equal(false);

                done();
            });

            it('should keep disablement and consent denial active across simultaneous subscriptions in one SDK instance until all restore, and retire obsolete owners on re-init', (done) => {
                var originalGetCurrentUser = mParticle.Identity.getCurrentUser;
                var consentedUser = {
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    storage_consent: {
                                        Consented: true,
                                    },
                                };
                            },
                        };
                    },
                };
                var revokedUser = {
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    storage_consent: {
                                        Consented: false,
                                    },
                                };
                            },
                        };
                    },
                };
                mParticle.Identity.getCurrentUser = function () {
                    return consentedUser;
                };

                try {
                    var GA4Constructor = mParticle.forwarder.constructor;
                    var subKitA = new GA4Constructor();
                    subKitA._instanceName = 'default_instance';
                    subKitA._initGeneration = 1;
                    subKitA.eventSubscriptionId = 101;
                    subKitA.init(
                        {
                            measurementId: 'testMeasurementId',
                            consentMappingSDK: JSON.stringify(
                                partialConsentMap
                            ),
                        },
                        reportService.cb,
                        true
                    );

                    var subKitB = new GA4Constructor();
                    subKitB._instanceName = 'default_instance';
                    subKitB._initGeneration = 1;
                    subKitB.eventSubscriptionId = 202;
                    subKitB.init(
                        {
                            measurementId: 'testMeasurementId',
                            consentMappingSDK: JSON.stringify(
                                partialConsentMap
                            ),
                        },
                        reportService.cb,
                        true
                    );

                    // Both simultaneous subscriptions withdraw consent.
                    subKitA.onConsentChanged(revokedUser, false);
                    subKitB.onConsentChanged(revokedUser, false);
                    window['ga-disable-testMeasurementId'].should.equal(true);

                    // Restoring subscription A must NOT clear disablement or denial while subscription B remains withdrawn.
                    subKitA.onConsentChanged(consentedUser, true);
                    window['ga-disable-testMeasurementId'].should.equal(true);
                    var stillDeniedEntry =
                        window.dataLayer[window.dataLayer.length - 1];
                    stillDeniedEntry[0].should.equal('consent');
                    stillDeniedEntry[1].should.equal('update');
                    stillDeniedEntry[2].should.deepEqual({
                        analytics_storage: 'denied',
                    });

                    // Restoring subscription B clears both disablement and denial.
                    subKitB.onConsentChanged(consentedUser, true);
                    window['ga-disable-testMeasurementId'].should.equal(false);
                    var restoredEntry =
                        window.dataLayer[window.dataLayer.length - 1];
                    restoredEntry[0].should.equal('consent');
                    restoredEntry[1].should.equal('update');
                    restoredEntry[2].should.deepEqual({
                        analytics_storage: 'granted',
                    });

                    // Both withdraw again, then a full SDK re-init with a replacement subscription retires both obsolete owners.
                    subKitA.onConsentChanged(revokedUser, false);
                    subKitB.onConsentChanged(revokedUser, false);
                    window['ga-disable-testMeasurementId'].should.equal(true);

                    var reinitStart = window.dataLayer.length;
                    var subKitReplacement = new GA4Constructor();
                    subKitReplacement._instanceName = 'default_instance';
                    subKitReplacement._initGeneration = 2;
                    subKitReplacement.eventSubscriptionId = 303;
                    subKitReplacement.init(
                        {
                            measurementId: 'testMeasurementId',
                            consentMappingSDK: JSON.stringify(
                                partialConsentMap
                            ),
                        },
                        reportService.cb,
                        true
                    );
                    window['ga-disable-testMeasurementId'].should.equal(false);
                    var reinitRestoredHit = findConsentUpdateSince(reinitStart);
                    reinitRestoredHit.should.not.equal(null);
                    reinitRestoredHit.entry[2].should.deepEqual({
                        analytics_storage: 'granted',
                    });
                } finally {
                    mParticle.Identity.getCurrentUser = originalGetCurrentUser;
                }

                done();
            });

            it('should preserve disablement on re-grant when ga-disable is writable and non-configurable', (done) => {
                var falseMeasurementId = 'nonConfigurableFalseMeasurementId';
                var falseDisableKey = 'ga-disable-' + falseMeasurementId;
                Object.defineProperty(window, falseDisableKey, {
                    value: false,
                    writable: true,
                    enumerable: true,
                    configurable: false,
                });

                var GA4Constructor = mParticle.forwarder.constructor;
                var kit = new GA4Constructor();
                kit._instanceName = 'default_instance';
                kit._initGeneration = 1;
                kit.init(
                    {
                        measurementId: falseMeasurementId,
                    },
                    reportService.cb,
                    true
                );

                // Withdrawal flips the writable non-configurable property from false to true.
                kit.onConsentChanged(null, false);
                window[falseDisableKey].should.equal(true);

                // Simulate an intervening external consent manager write while disabled.
                window[falseDisableKey] = true;

                // Restoration preserves disablement because current ownership cannot be established.
                kit.onConsentChanged(null, true);
                window[falseDisableKey].should.equal(true);

                // When the non-configurable property was already true before withdrawal, preserve true on restore.
                var trueMeasurementId = 'nonConfigurableTrueMeasurementId';
                var trueDisableKey = 'ga-disable-' + trueMeasurementId;
                Object.defineProperty(window, trueDisableKey, {
                    value: true,
                    writable: true,
                    enumerable: true,
                    configurable: false,
                });

                var preDisabledKit = new GA4Constructor();
                preDisabledKit._instanceName = 'default_instance';
                preDisabledKit._initGeneration = 2;
                preDisabledKit.init(
                    {
                        measurementId: trueMeasurementId,
                    },
                    reportService.cb,
                    true
                );

                preDisabledKit.onConsentChanged(null, false);
                window[trueDisableKey].should.equal(true);
                preDisabledKit.onConsentChanged(null, true);
                window[trueDisableKey].should.equal(true);

                done();
            });

            it('should return an error object when a non-writable false ga-disable property cannot be enabled on withdrawal', (done) => {
                var measurementId = 'nonWritableTestMeasurementId';
                var disableKey = 'ga-disable-' + measurementId;
                Object.defineProperty(window, disableKey, {
                    value: false,
                    writable: false,
                    enumerable: true,
                    configurable: false,
                });

                var GA4Constructor = mParticle.forwarder.constructor;
                var kit = new GA4Constructor();
                kit._instanceName = 'default_instance';
                kit._initGeneration = 1;
                kit.init(
                    {
                        measurementId: measurementId,
                    },
                    reportService.cb,
                    true
                );

                var result = kit.onConsentChanged(null, false);
                result.should.be.an.Object();
                result.should.have.property('error');
                window[disableKey].should.equal(false);

                done();
            });

            it('should retire obsolete ga-disable and denied consent ownership when re-init replaces the measurement ID', (done) => {
                var originalGetCurrentUser = mParticle.Identity.getCurrentUser;
                var consentedUser = {
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    storage_consent: {
                                        Consented: true,
                                    },
                                };
                            },
                        };
                    },
                };
                var revokedUser = {
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    storage_consent: {
                                        Consented: false,
                                    },
                                };
                            },
                        };
                    },
                };
                mParticle.Identity.getCurrentUser = function () {
                    return consentedUser;
                };

                try {
                    var GA4Constructor = mParticle.forwarder.constructor;
                    var oldKit = new GA4Constructor();
                    oldKit._instanceName = 'default_instance';
                    oldKit._initGeneration = 1;
                    oldKit.init(
                        {
                            measurementId: 'testMeasurementId',
                            consentMappingSDK: JSON.stringify(
                                partialConsentMap
                            ),
                        },
                        reportService.cb,
                        true
                    );

                    oldKit.onConsentChanged(revokedUser, false);
                    window['ga-disable-testMeasurementId'].should.equal(true);

                    // Re-init on the same SDK instance replaces the measurement ID.
                    var reinitStart = window.dataLayer.length;
                    var newKit = new GA4Constructor();
                    newKit._instanceName = 'default_instance';
                    newKit._initGeneration = 2;
                    newKit.init(
                        {
                            measurementId: 'replacementMeasurementId',
                            consentMappingSDK: JSON.stringify(
                                partialConsentMap
                            ),
                        },
                        reportService.cb,
                        true
                    );

                    window['ga-disable-testMeasurementId'].should.equal(false);
                    var restoreHit = findConsentUpdateSince(reinitStart);
                    restoreHit.should.not.equal(null);
                    restoreHit.entry[2].should.deepEqual({
                        analytics_storage: 'granted',
                    });
                } finally {
                    delete window['ga-disable-replacementMeasurementId'];
                    mParticle.Identity.getCurrentUser = originalGetCurrentUser;
                }

                done();
            });

            it('should disable ga-disable before gtag config on first init under persisted opt-out and use _initConsentUser on named-instance re-init', (done) => {
                var originalGetCurrentUser = mParticle.Identity.getCurrentUser;
                var defaultGrantedUser = {
                    getMPID: function () {
                        return 'default-mpid';
                    },
                    getUserIdentities: function () {
                        return { userIdentities: {} };
                    },
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    storage_consent: {
                                        Consented: true,
                                    },
                                };
                            },
                        };
                    },
                };
                var namedDeniedUser = {
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    storage_consent: {
                                        Consented: false,
                                    },
                                };
                            },
                        };
                    },
                };
                mParticle.Identity.getCurrentUser = function () {
                    return defaultGrantedUser;
                };

                try {
                    var GA4Constructor = mParticle.forwarder.constructor;

                    // First init under persisted opt-out sets ga-disable before gtag('config') executes.
                    var gaDisableAtConfig = null;
                    window.dataLayer = [];
                    var origPush = Array.prototype.push;
                    window.dataLayer.push = function () {
                        var args = arguments[0];
                        if (args && args[0] === 'config') {
                            gaDisableAtConfig =
                                window['ga-disable-testMeasurementId'];
                        }
                        return origPush.apply(this, arguments);
                    };

                    var optedOutKit = new GA4Constructor();
                    optedOutKit._instanceName = 'default_instance';
                    optedOutKit._initGeneration = 1;
                    optedOutKit._isInitialOptOut = true;
                    optedOutKit.init(
                        {
                            measurementId: 'testMeasurementId',
                            enablePageView: 'True',
                        },
                        reportService.cb,
                        true
                    );
                    delete optedOutKit._isInitialOptOut;
                    gaDisableAtConfig.should.equal(true);
                    optedOutKit.setOptOut(false, null);
                    window['ga-disable-testMeasurementId'].should.equal(false);

                    // Named instance revokes consent, then re-inits while its user still denies storage_consent
                    // (even though default instance's user grants storage_consent).
                    var namedKit1 = new GA4Constructor();
                    namedKit1._instanceName = 'named_instance';
                    namedKit1._initGeneration = 2;
                    namedKit1._initConsentUser = namedDeniedUser;
                    namedKit1.init(
                        {
                            measurementId: 'testMeasurementId',
                            consentMappingSDK: JSON.stringify(
                                partialConsentMap
                            ),
                        },
                        reportService.cb,
                        true
                    );
                    delete namedKit1._initConsentUser;
                    namedKit1.onConsentChanged(namedDeniedUser, false);
                    window['ga-disable-testMeasurementId'].should.equal(true);

                    var namedKit2Start = window.dataLayer.length;
                    var namedKit2 = new GA4Constructor();
                    namedKit2._instanceName = 'named_instance';
                    namedKit2._initGeneration = 3;
                    namedKit2._initConsentUser = namedDeniedUser;
                    namedKit2.init(
                        {
                            measurementId: 'testMeasurementId',
                            consentMappingSDK: JSON.stringify(
                                partialConsentMap
                            ),
                        },
                        reportService.cb,
                        true
                    );
                    delete namedKit2._initConsentUser;
                    window['ga-disable-testMeasurementId'].should.equal(false);
                    var namedKit2Hit = findConsentUpdateSince(namedKit2Start);
                    namedKit2Hit.should.not.equal(null);
                    namedKit2Hit.entry[2].should.deepEqual({
                        analytics_storage: 'denied',
                    });
                } finally {
                    mParticle.Identity.getCurrentUser = originalGetCurrentUser;
                }

                done();
            });

            it('should not mask granted consent across SDK instances on different measurement IDs', (done) => {
                var GA4Constructor = mParticle.forwarder.constructor;
                var deniedUser = {
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    storage_consent: {
                                        Consented: false,
                                    },
                                };
                            },
                        };
                    },
                };
                var grantedUser = {
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    storage_consent: {
                                        Consented: true,
                                    },
                                };
                            },
                        };
                    },
                };

                try {
                    var kitA = new GA4Constructor();
                    kitA._instanceName = 'instance_a';
                    kitA._initGeneration = 1;
                    kitA.init(
                        {
                            measurementId: 'measurementIdA',
                            consentMappingSDK: JSON.stringify(
                                partialConsentMap
                            ),
                        },
                        reportService.cb,
                        true
                    );

                    var kitB = new GA4Constructor();
                    kitB._instanceName = 'instance_b';
                    kitB._initGeneration = 1;
                    kitB.init(
                        {
                            measurementId: 'measurementIdB',
                            consentMappingSDK: JSON.stringify(
                                partialConsentMap
                            ),
                        },
                        reportService.cb,
                        true
                    );

                    kitA.onConsentChanged(deniedUser, false);
                    window['ga-disable-measurementIdA'].should.equal(true);

                    kitB.onConsentChanged(grantedUser, true);
                    var lastEntry =
                        window.dataLayer[window.dataLayer.length - 1];
                    lastEntry[0].should.equal('consent');
                    lastEntry[1].should.equal('update');
                    lastEntry[2].should.deepEqual({
                        analytics_storage: 'granted',
                    });
                    window['ga-disable-measurementIdA'].should.equal(true);

                    // A subsequent revocation on kitA mutates page-wide gtag consent;
                    // kitB's next ordinary event re-emits its granted consent despite cached payload.
                    kitA.onConsentChanged(deniedUser, false);
                    var eventStart = window.dataLayer.length;
                    kitB.process({
                        EventName: 'Cross ID Event',
                        EventDataType: MessageType.PageEvent,
                        EventCategory: EventType.Navigation,
                        ConsentState: grantedUser.getConsentState(),
                    });
                    var reemitHit = findConsentUpdateSince(eventStart);
                    reemitHit.should.not.equal(null);
                    reemitHit.entry[2].should.deepEqual({
                        analytics_storage: 'granted',
                    });
                    window['ga-disable-measurementIdA'].should.equal(true);

                    // Once both instances share the same granted consent state,
                    // alternating events must not emit redundant consent updates.
                    kitA.onConsentChanged(grantedUser, true);
                    var steadyStart = window.dataLayer.length;
                    kitA.process({
                        EventName: 'Steady Event A',
                        EventDataType: MessageType.PageEvent,
                        EventCategory: EventType.Navigation,
                        ConsentState: grantedUser.getConsentState(),
                    });
                    kitB.process({
                        EventName: 'Steady Event B',
                        EventDataType: MessageType.PageEvent,
                        EventCategory: EventType.Navigation,
                        ConsentState: grantedUser.getConsentState(),
                    });
                    (findConsentUpdateSince(steadyStart) === null).should.equal(
                        true
                    );
                } finally {
                    delete window['ga-disable-measurementIdA'];
                    delete window['ga-disable-measurementIdB'];
                }

                done();
            });

            it('should return an error and prevent another property from overriding denial when ga-disable is non-writable and false', (done) => {
                var measurementIdA = 'nonWritableCrossPropMeasurementIdA';
                var disableKeyA = 'ga-disable-' + measurementIdA;
                var measurementIdB = 'crossPropFallbackMeasurementIdB';
                Object.defineProperty(window, disableKeyA, {
                    value: false,
                    writable: false,
                    enumerable: true,
                    configurable: false,
                });

                var GA4Constructor = mParticle.forwarder.constructor;
                var deniedUser = {
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    storage_consent: {
                                        Consented: false,
                                    },
                                };
                            },
                        };
                    },
                };
                var grantedUser = {
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    storage_consent: {
                                        Consented: true,
                                    },
                                };
                            },
                        };
                    },
                };

                try {
                    var kitA = new GA4Constructor();
                    kitA._instanceName = 'instance_a';
                    kitA._initGeneration = 1;
                    kitA.init(
                        {
                            measurementId: measurementIdA,
                            consentMappingSDK: JSON.stringify(
                                partialConsentMap
                            ),
                        },
                        reportService.cb,
                        true
                    );

                    var kitB = new GA4Constructor();
                    kitB._instanceName = 'instance_b';
                    kitB._initGeneration = 1;
                    kitB.init(
                        {
                            measurementId: measurementIdB,
                            consentMappingSDK: JSON.stringify(
                                partialConsentMap
                            ),
                        },
                        reportService.cb,
                        true
                    );

                    var revokeResult = kitA.onConsentChanged(deniedUser, false);
                    revokeResult.should.be.an.Object();
                    revokeResult.should.have.property('error');
                    window[disableKeyA].should.equal(false);

                    // Property B must not override Property A's denial page-wide when A's disable flag failed.
                    var grantStart = window.dataLayer.length;
                    var restoreResult = kitB.onConsentChanged(
                        grantedUser,
                        true
                    );
                    restoreResult.should.be.a.String();
                    var grantHit = findConsentUpdateSince(grantStart);
                    if (grantHit) {
                        grantHit.entry[2].should.deepEqual({
                            analytics_storage: 'denied',
                        });
                    }
                    window.GoogleAnalytics4Kit.__mpGa4LastConsentState.analytics_storage.should.equal(
                        'denied'
                    );

                    var eventStart = window.dataLayer.length;
                    var eventResult = kitB.process({
                        EventName: 'Cross ID Event Blocked',
                        EventDataType: MessageType.PageEvent,
                        EventCategory: EventType.Navigation,
                        ConsentState: grantedUser.getConsentState(),
                    });
                    eventResult.should.be.a.String();
                    var eventHit = findConsentUpdateSince(eventStart);
                    (eventHit === null).should.equal(true);
                    window.GoogleAnalytics4Kit.__mpGa4LastConsentState.analytics_storage.should.equal(
                        'denied'
                    );
                } finally {
                    delete window['ga-disable-' + measurementIdB];
                }

                done();
            });

            it('should preserve prior denied consent and release ga-disable on re-init when consent settings are removed after another property grants consent', (done) => {
                var originalGetCurrentUser = mParticle.Identity.getCurrentUser;
                var GA4Constructor = mParticle.forwarder.constructor;
                var revokedUser = {
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    storage_consent: {
                                        Consented: false,
                                    },
                                };
                            },
                        };
                    },
                };
                var grantedUser = {
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    storage_consent: {
                                        Consented: true,
                                    },
                                };
                            },
                        };
                    },
                };

                try {
                    var firstKit = new GA4Constructor();
                    firstKit._instanceName = 'default_instance';
                    firstKit._initGeneration = 1;
                    firstKit.init(
                        {
                            measurementId: 'testMeasurementId',
                            consentMappingSDK: JSON.stringify(
                                partialConsentMap
                            ),
                            enablePageView: 'True',
                        },
                        reportService.cb,
                        true
                    );

                    var otherKit = new GA4Constructor();
                    otherKit._instanceName = 'instance_b';
                    otherKit._initGeneration = 1;
                    otherKit.init(
                        {
                            measurementId: 'measurementIdB',
                            consentMappingSDK: JSON.stringify(
                                partialConsentMap
                            ),
                        },
                        reportService.cb,
                        true
                    );

                    firstKit.onConsentChanged(revokedUser, false);
                    window['ga-disable-testMeasurementId'].should.equal(true);

                    // Another property sends a page-wide grant while Property A relies on its disable flag.
                    otherKit.onConsentChanged(grantedUser, true);
                    window.GoogleAnalytics4Kit.__mpGa4LastConsentState.analytics_storage.should.equal(
                        'granted'
                    );

                    var reinitStart = window.dataLayer.length;
                    var secondKit = new GA4Constructor();
                    secondKit._instanceName = 'default_instance';
                    secondKit._initGeneration = 2;
                    secondKit.init(
                        {
                            measurementId: 'testMeasurementId',
                            enablePageView: 'True',
                        },
                        reportService.cb,
                        true
                    );

                    // Disablement is released so GA4 is not permanently stuck off, while prior denial is re-asserted before config.
                    window['ga-disable-testMeasurementId'].should.equal(false);
                    var updateHit = findConsentUpdateSince(reinitStart);
                    var configHit = findConfigSince(reinitStart);
                    configHit.should.not.equal(null);
                    updateHit.should.not.equal(null);
                    updateHit.index.should.be.below(configHit.index);
                    updateHit.entry[2].should.deepEqual({
                        analytics_storage: 'denied',
                    });
                    window.GoogleAnalytics4Kit.__mpGa4LastConsentState.analytics_storage.should.equal(
                        'denied'
                    );

                    // Another property cannot override the preserved denial while Property A is active without explicit re-grant.
                    var otherEventStart = window.dataLayer.length;
                    otherKit.process({
                        EventName: 'Other Property Event',
                        EventDataType: MessageType.PageEvent,
                        EventCategory: EventType.Navigation,
                        ConsentState: grantedUser.getConsentState(),
                    });
                    var otherEventHit = findConsentUpdateSince(otherEventStart);
                    if (otherEventHit) {
                        otherEventHit.entry[2].should.deepEqual({
                            analytics_storage: 'denied',
                        });
                    }
                    window.GoogleAnalytics4Kit.__mpGa4LastConsentState.analytics_storage.should.equal(
                        'denied'
                    );

                    // Re-initializing with explicit consent settings restores consent before config.
                    mParticle.Identity.getCurrentUser = function () {
                        return grantedUser;
                    };
                    var restoreStart = window.dataLayer.length;
                    var thirdKit = new GA4Constructor();
                    thirdKit._instanceName = 'default_instance';
                    thirdKit._initGeneration = 3;
                    thirdKit.init(
                        {
                            measurementId: 'testMeasurementId',
                            consentMappingSDK: JSON.stringify(
                                partialConsentMap
                            ),
                            enablePageView: 'True',
                        },
                        reportService.cb,
                        true
                    );

                    window['ga-disable-testMeasurementId'].should.equal(false);
                    var restoredUpdate = findConsentUpdateSince(restoreStart);
                    var restoredConfig = findConfigSince(restoreStart);
                    restoredUpdate.should.not.equal(null);
                    restoredConfig.should.not.equal(null);
                    restoredUpdate.index.should.be.below(restoredConfig.index);
                    restoredUpdate.entry[2].should.deepEqual({
                        analytics_storage: 'granted',
                    });
                } finally {
                    delete window['ga-disable-measurementIdB'];
                    mParticle.Identity.getCurrentUser = originalGetCurrentUser;
                }

                done();
            });

            it('should preserve prior analytics denial on re-init when analytics settings are removed while ad consent settings remain', (done) => {
                var originalGetCurrentUser = mParticle.Identity.getCurrentUser;
                var GA4Constructor = mParticle.forwarder.constructor;
                var dualConsentMap = [
                    {
                        jsmap: null,
                        map: 'Storage_consent',
                        maptype: 'ConsentPurposes',
                        value: 'analytics_storage',
                    },
                    {
                        jsmap: null,
                        map: 'Ad_consent',
                        maptype: 'ConsentPurposes',
                        value: 'ad_storage',
                    },
                ];
                var adOnlyConsentMap = [
                    {
                        jsmap: null,
                        map: 'Ad_consent',
                        maptype: 'ConsentPurposes',
                        value: 'ad_storage',
                    },
                ];
                var revokedUser = {
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    storage_consent: {
                                        Consented: false,
                                    },
                                    ad_consent: {
                                        Consented: false,
                                    },
                                };
                            },
                        };
                    },
                };
                var grantedBothUser = {
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    storage_consent: {
                                        Consented: true,
                                    },
                                    ad_consent: {
                                        Consented: true,
                                    },
                                };
                            },
                        };
                    },
                };

                try {
                    var firstKit = new GA4Constructor();
                    firstKit._instanceName = 'default_instance';
                    firstKit._initGeneration = 1;
                    firstKit.init(
                        {
                            measurementId: 'testMeasurementId',
                            consentMappingSDK: JSON.stringify(dualConsentMap),
                            enablePageView: 'True',
                        },
                        reportService.cb,
                        true
                    );

                    var otherKit = new GA4Constructor();
                    otherKit._instanceName = 'instance_b';
                    otherKit._initGeneration = 1;
                    otherKit.init(
                        {
                            measurementId: 'measurementIdB',
                            consentMappingSDK: JSON.stringify(
                                partialConsentMap
                            ),
                        },
                        reportService.cb,
                        true
                    );

                    firstKit.onConsentChanged(revokedUser, false);
                    window['ga-disable-testMeasurementId'].should.equal(true);

                    // Another property sends a page-wide analytics_storage grant while Property A is disabled.
                    otherKit.onConsentChanged(grantedBothUser, true);
                    window.GoogleAnalytics4Kit.__mpGa4LastConsentState.analytics_storage.should.equal(
                        'granted'
                    );

                    // Re-init Property A with only ad_storage configured, dropping analytics_storage settings.
                    mParticle.Identity.getCurrentUser = function () {
                        return grantedBothUser;
                    };
                    var reinitStart = window.dataLayer.length;
                    var secondKit = new GA4Constructor();
                    secondKit._instanceName = 'default_instance';
                    secondKit._initGeneration = 2;
                    secondKit.init(
                        {
                            measurementId: 'testMeasurementId',
                            consentMappingSDK: JSON.stringify(adOnlyConsentMap),
                            enablePageView: 'True',
                        },
                        reportService.cb,
                        true
                    );

                    window['ga-disable-testMeasurementId'].should.equal(false);
                    var partialUpdate = findConsentUpdateSince(reinitStart);
                    var partialConfig = findConfigSince(reinitStart);
                    partialUpdate.should.not.equal(null);
                    partialConfig.should.not.equal(null);
                    partialUpdate.index.should.be.below(partialConfig.index);
                    partialUpdate.entry[2].should.deepEqual({
                        ad_storage: 'granted',
                        analytics_storage: 'denied',
                    });
                    window.GoogleAnalytics4Kit.__mpGa4LastConsentState.analytics_storage.should.equal(
                        'denied'
                    );
                    window.GoogleAnalytics4Kit.__mpGa4LastConsentState.ad_storage.should.equal(
                        'granted'
                    );

                    // Other property still cannot override the preserved analytics_storage denial.
                    var blockedStart = window.dataLayer.length;
                    otherKit.process({
                        EventName: 'Other Property Analytics Event',
                        EventDataType: MessageType.PageEvent,
                        EventCategory: EventType.Navigation,
                        ConsentState: grantedBothUser.getConsentState(),
                    });
                    var blockedHit = findConsentUpdateSince(blockedStart);
                    if (blockedHit) {
                        blockedHit.entry[2].should.deepEqual({
                            analytics_storage: 'denied',
                        });
                    }
                    window.GoogleAnalytics4Kit.__mpGa4LastConsentState.analytics_storage.should.equal(
                        'denied'
                    );

                    // Restoring explicit analytics_storage settings authorizes analytics_storage before config.
                    var fullRestoreStart = window.dataLayer.length;
                    var thirdKit = new GA4Constructor();
                    thirdKit._instanceName = 'default_instance';
                    thirdKit._initGeneration = 3;
                    thirdKit.init(
                        {
                            measurementId: 'testMeasurementId',
                            consentMappingSDK: JSON.stringify(dualConsentMap),
                            enablePageView: 'True',
                        },
                        reportService.cb,
                        true
                    );

                    var fullUpdate = findConsentUpdateSince(fullRestoreStart);
                    var fullConfig = findConfigSince(fullRestoreStart);
                    fullUpdate.should.not.equal(null);
                    fullConfig.should.not.equal(null);
                    fullUpdate.index.should.be.below(fullConfig.index);
                    fullUpdate.entry[2].should.deepEqual({
                        analytics_storage: 'granted',
                        ad_storage: 'granted',
                    });
                } finally {
                    delete window['ga-disable-measurementIdB'];
                    mParticle.Identity.getCurrentUser = originalGetCurrentUser;
                }

                done();
            });

            it('should clear a preserved denied key when a subsequent event grants it so another property does not reapply denial', (done) => {
                var GA4Constructor = mParticle.forwarder.constructor;
                var dualConsentMap = [
                    {
                        jsmap: null,
                        map: 'Storage_consent',
                        maptype: 'ConsentPurposes',
                        value: 'analytics_storage',
                    },
                    {
                        jsmap: null,
                        map: 'Ad_consent',
                        maptype: 'ConsentPurposes',
                        value: 'ad_storage',
                    },
                ];
                var revokedUser = {
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    storage_consent: {
                                        Consented: false,
                                    },
                                    ad_consent: {
                                        Consented: false,
                                    },
                                };
                            },
                        };
                    },
                };
                var analyticsOnlyUser = {
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    storage_consent: {
                                        Consented: true,
                                    },
                                };
                            },
                        };
                    },
                };
                var explicitAdDeniedUser = {
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    storage_consent: {
                                        Consented: true,
                                    },
                                    ad_consent: {
                                        Consented: false,
                                    },
                                };
                            },
                        };
                    },
                };
                var grantedBothUser = {
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    storage_consent: {
                                        Consented: true,
                                    },
                                    ad_consent: {
                                        Consented: true,
                                    },
                                };
                            },
                        };
                    },
                };

                try {
                    var kitA = new GA4Constructor();
                    kitA._instanceName = 'instance_a';
                    kitA._initGeneration = 1;
                    kitA.init(
                        {
                            measurementId: 'measurementIdA',
                            consentMappingSDK: JSON.stringify(dualConsentMap),
                        },
                        reportService.cb,
                        true
                    );

                    var kitB = new GA4Constructor();
                    kitB._instanceName = 'instance_b';
                    kitB._initGeneration = 1;
                    kitB._initConsentUser = grantedBothUser;
                    kitB.init(
                        {
                            measurementId: 'measurementIdB',
                            consentMappingSDK: JSON.stringify(dualConsentMap),
                        },
                        reportService.cb,
                        true
                    );
                    delete kitB._initConsentUser;

                    // Property A revokes both keys, then restores with only analytics_storage expressed.
                    kitA.onConsentChanged(revokedUser, false);
                    kitA.onConsentChanged(analyticsOnlyUser, true);

                    // While ad_storage remains unresolved on A, B cannot grant ad_storage.
                    kitB.process({
                        EventName: 'Before Ad Grant',
                        EventDataType: MessageType.PageEvent,
                        EventCategory: EventType.Navigation,
                        ConsentState: grantedBothUser.getConsentState(),
                    });
                    window.GoogleAnalytics4Kit.__mpGa4LastConsentState.ad_storage.should.equal(
                        'denied'
                    );

                    // An explicit ad_storage denial on A must retain A's preserved denial owner.
                    kitA.process({
                        EventName: 'Explicit Ad Denial On A',
                        EventDataType: MessageType.PageEvent,
                        EventCategory: EventType.Navigation,
                        ConsentState: explicitAdDeniedUser.getConsentState(),
                    });
                    kitB.process({
                        EventName: 'After Explicit Ad Denial On B',
                        EventDataType: MessageType.PageEvent,
                        EventCategory: EventType.Navigation,
                        ConsentState: grantedBothUser.getConsentState(),
                    });
                    window.GoogleAnalytics4Kit.__mpGa4LastConsentState.ad_storage.should.equal(
                        'denied'
                    );

                    // Later, A receives an explicit ad_storage grant on an event, clearing its preserved denial.
                    kitA.process({
                        EventName: 'Ad Grant On A',
                        EventDataType: MessageType.PageEvent,
                        EventCategory: EventType.Navigation,
                        ConsentState: grantedBothUser.getConsentState(),
                    });
                    window.GoogleAnalytics4Kit.__mpGa4LastConsentState.ad_storage.should.equal(
                        'granted'
                    );

                    // Property B's next event must keep ad_storage granted instead of reapplying A's stale denial.
                    kitB.process({
                        EventName: 'After Ad Grant On B',
                        EventDataType: MessageType.PageEvent,
                        EventCategory: EventType.Navigation,
                        ConsentState: grantedBothUser.getConsentState(),
                    });
                    window.GoogleAnalytics4Kit.__mpGa4LastConsentState.ad_storage.should.equal(
                        'granted'
                    );
                } finally {
                    delete window['ga-disable-measurementIdA'];
                    delete window['ga-disable-measurementIdB'];
                }

                done();
            });

            it('should clear a preserved denial on a subsequent granted event after re-init with mappings, no defaults, and empty mapped consent', (done) => {
                var originalGetCurrentUser = mParticle.Identity.getCurrentUser;
                var GA4Constructor = mParticle.forwarder.constructor;
                var revokedUser = {
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    storage_consent: {
                                        Consented: false,
                                    },
                                };
                            },
                        };
                    },
                };
                var emptyConsentUser = {
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {};
                            },
                        };
                    },
                };
                var unmappedConsentUser = {
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    unrelated_purpose: {
                                        Consented: true,
                                    },
                                };
                            },
                        };
                    },
                };
                var grantedUser = {
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    storage_consent: {
                                        Consented: true,
                                    },
                                };
                            },
                        };
                    },
                };

                try {
                    var kitA1 = new GA4Constructor();
                    kitA1._instanceName = 'instance_a';
                    kitA1._initGeneration = 1;
                    kitA1.init(
                        {
                            measurementId: 'measurementIdA',
                            consentMappingSDK: JSON.stringify(
                                partialConsentMap
                            ),
                        },
                        reportService.cb,
                        true
                    );

                    var kitB = new GA4Constructor();
                    kitB._instanceName = 'instance_b';
                    kitB._initGeneration = 1;
                    kitB._initConsentUser = grantedUser;
                    kitB.init(
                        {
                            measurementId: 'measurementIdB',
                            consentMappingSDK: JSON.stringify(
                                partialConsentMap
                            ),
                        },
                        reportService.cb,
                        true
                    );
                    delete kitB._initConsentUser;

                    kitA1.onConsentChanged(revokedUser, false);
                    window['ga-disable-measurementIdA'].should.equal(true);

                    // Re-init A with mappings, no defaults, and no populated mapped purposes.
                    mParticle.Identity.getCurrentUser = function () {
                        return emptyConsentUser;
                    };
                    var kitA2 = new GA4Constructor();
                    kitA2._instanceName = 'instance_a';
                    kitA2._initGeneration = 2;
                    kitA2.init(
                        {
                            measurementId: 'measurementIdA',
                            consentMappingSDK: JSON.stringify(
                                partialConsentMap
                            ),
                        },
                        reportService.cb,
                        true
                    );

                    // Preserved denial still blocks B from granting analytics_storage.
                    kitB.process({
                        EventName: 'B Granted Before A Grant',
                        EventDataType: MessageType.PageEvent,
                        EventCategory: EventType.Navigation,
                        ConsentState: grantedUser.getConsentState(),
                    });
                    window.GoogleAnalytics4Kit.__mpGa4LastConsentState.analytics_storage.should.equal(
                        'denied'
                    );

                    // An event with only an unmapped purpose emits no empty update and retains the denial.
                    var unmappedStart = window.dataLayer.length;
                    kitA2.process({
                        EventName: 'A Unmapped Purpose',
                        EventDataType: MessageType.PageEvent,
                        EventCategory: EventType.Navigation,
                        ConsentState: unmappedConsentUser.getConsentState(),
                    });
                    (findConsentUpdateSince(unmappedStart) === null).should.equal(
                        true
                    );

                    // A subsequent event carrying an explicit grant enters the update path and clears A's preserved denial.
                    var grantStart = window.dataLayer.length;
                    kitA2.process({
                        EventName: 'A Granted Event',
                        EventDataType: MessageType.PageEvent,
                        EventCategory: EventType.Navigation,
                        ConsentState: grantedUser.getConsentState(),
                    });
                    var grantHit = findConsentUpdateSince(grantStart);
                    grantHit.should.not.equal(null);
                    grantHit.entry[2].should.deepEqual({
                        analytics_storage: 'granted',
                    });
                    window.GoogleAnalytics4Kit.__mpGa4LastConsentState.analytics_storage.should.equal(
                        'granted'
                    );

                    // Property B's next granted event keeps analytics_storage granted.
                    kitB.process({
                        EventName: 'B Granted After A Grant',
                        EventDataType: MessageType.PageEvent,
                        EventCategory: EventType.Navigation,
                        ConsentState: grantedUser.getConsentState(),
                    });
                    window.GoogleAnalytics4Kit.__mpGa4LastConsentState.analytics_storage.should.equal(
                        'granted'
                    );
                } finally {
                    delete window['ga-disable-measurementIdA'];
                    delete window['ga-disable-measurementIdB'];
                    mParticle.Identity.getCurrentUser = originalGetCurrentUser;
                }

                done();
            });

            it('should return an error on withdrawal when gtag is absent and a non-empty denial payload must be sent', (done) => {
                var GA4Constructor = mParticle.forwarder.constructor;
                var revokedUser = {
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    storage_consent: {
                                        Consented: false,
                                    },
                                };
                            },
                        };
                    },
                };

                var kit = new GA4Constructor();
                kit._instanceName = 'default_instance';
                kit._initGeneration = 1;
                kit.init(
                    {
                        measurementId: 'testMeasurementId',
                        consentMappingSDK: JSON.stringify(partialConsentMap),
                    },
                    reportService.cb,
                    true
                );

                var originalGtag = window.gtag;
                try {
                    delete window.gtag;
                    var failedResult = kit.onConsentChanged(revokedUser, false);
                    failedResult.should.be.an.Object();
                    failedResult.should.have.property('error');
                    window['ga-disable-testMeasurementId'].should.equal(true);

                    // Retrying once gtag is available sends the denial and succeeds.
                    window.gtag = originalGtag;
                    var retryResult = kit.onConsentChanged(revokedUser, false);
                    retryResult.should.be.a.String();
                    var revokeEntry =
                        window.dataLayer[window.dataLayer.length - 1];
                    revokeEntry[0].should.equal('consent');
                    revokeEntry[1].should.equal('update');
                    revokeEntry[2].should.deepEqual({
                        analytics_storage: 'denied',
                    });
                } finally {
                    window.gtag = originalGtag;
                }

                done();
            });

            it('should deny all managed keys when a consent rule stops matching', (done) => {
                var GA4Constructor = mParticle.forwarder.constructor;
                var dualConsentMap = [
                    {
                        jsmap: null,
                        map: 'Storage_consent',
                        maptype: 'ConsentPurposes',
                        value: 'analytics_storage',
                    },
                    {
                        jsmap: null,
                        map: 'Ad_consent',
                        maptype: 'ConsentPurposes',
                        value: 'ad_storage',
                    },
                ];
                var partiallyGrantedUser = {
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    storage_consent: {
                                        Consented: true,
                                    },
                                    ad_consent: {
                                        Consented: false,
                                    },
                                };
                            },
                        };
                    },
                };

                var kit = new GA4Constructor();
                kit._instanceName = 'default_instance';
                kit._initGeneration = 1;
                kit.init(
                    {
                        measurementId: 'testMeasurementId',
                        consentMappingSDK: JSON.stringify(dualConsentMap),
                        defaultAnalyticsStorageConsentSDK: 'Granted',
                        defaultAdStorageConsentSDK: 'Granted',
                    },
                    reportService.cb,
                    true
                );

                kit.onConsentChanged(partiallyGrantedUser, false);

                window['ga-disable-testMeasurementId'].should.equal(true);
                var revokeEntry =
                    window.dataLayer[window.dataLayer.length - 1];
                revokeEntry[0].should.equal('consent');
                revokeEntry[1].should.equal('update');
                revokeEntry[2].should.deepEqual({
                    analytics_storage: 'denied',
                    ad_storage: 'denied',
                });

                done();
            });

            it('should not clear a sibling connection ga-disable flag on re-init when only another connection initializes', (done) => {
                var GA4Constructor = mParticle.forwarder.constructor;
                var deniedUser = {
                    getConsentState: function () {
                        return {
                            getGDPRConsentState: function () {
                                return {
                                    storage_consent: {
                                        Consented: false,
                                    },
                                };
                            },
                        };
                    },
                };

                try {
                    var connA1 = new GA4Constructor();
                    connA1._instanceName = 'default_instance';
                    connA1._initGeneration = 1;
                    connA1.eventSubscriptionId = 101;
                    connA1.init(
                        {
                            measurementId: 'siblingIdA',
                            consentMappingSDK: JSON.stringify(
                                partialConsentMap
                            ),
                        },
                        reportService.cb,
                        true
                    );

                    var connB1 = new GA4Constructor();
                    connB1._instanceName = 'default_instance';
                    connB1._initGeneration = 1;
                    connB1.eventSubscriptionId = 202;
                    connB1.init(
                        {
                            measurementId: 'siblingIdB',
                            consentMappingSDK: JSON.stringify(
                                partialConsentMap
                            ),
                        },
                        reportService.cb,
                        true
                    );

                    // Connection B withdraws consent.
                    connB1.onConsentChanged(deniedUser, false);
                    window['ga-disable-siblingIdB'].should.equal(true);

                    // On re-init, only Connection A initializes while Connection B remains inactive.
                    var connA2 = new GA4Constructor();
                    connA2._instanceName = 'default_instance';
                    connA2._initGeneration = 2;
                    connA2.eventSubscriptionId = 101;
                    connA2.init(
                        {
                            measurementId: 'siblingIdA',
                            consentMappingSDK: JSON.stringify(
                                partialConsentMap
                            ),
                        },
                        reportService.cb,
                        true
                    );

                    // Connection B's disablement must remain active.
                    window['ga-disable-siblingIdB'].should.equal(true);

                    // When Connection B itself re-initializes with a replacement ID, its old ID is retired.
                    var connB2 = new GA4Constructor();
                    connB2._instanceName = 'default_instance';
                    connB2._initGeneration = 2;
                    connB2.eventSubscriptionId = 202;
                    connB2.init(
                        {
                            measurementId: 'siblingIdBReplacement',
                            consentMappingSDK: JSON.stringify(
                                partialConsentMap
                            ),
                        },
                        reportService.cb,
                        true
                    );

                    window['ga-disable-siblingIdB'].should.equal(false);
                } finally {
                    delete window['ga-disable-siblingIdA'];
                    delete window['ga-disable-siblingIdB'];
                    delete window['ga-disable-siblingIdBReplacement'];
                }

                done();
            });
        });
    });

    describe('Module exports', function() {
        it('should export register from the CommonJS bundle and the IIFE global', function() {
            (typeof window.GoogleAnalytics4Kit.register).should.be.equal('function');
            var commonJsUrl = Object.keys(window.__karma__.files).filter(
                function(file) {
                    return /\/dist\/GoogleAnalytics4EventForwarderClientSide-Kit\.common\.js$/.test(file);
                }
            )[0];
            return fetch(commonJsUrl)
                .then(function(response) {
                    return response.text();
                })
                .then(function(source) {
                    var kit = { exports: {} };
                    new Function('module', 'exports', 'window', source)(
                        kit,
                        kit.exports,
                        {}
                    );
                    (typeof kit.exports.register).should.be.equal('function');
                    (typeof kit.exports.default.register).should.be.equal(
                        'function'
                    );
                });
        });
    });

    describe('Module exports', function() {
        function loadDistFile(pattern) {
            var url = Object.keys(window.__karma__.files).filter(function(file) {
                return pattern.test(file);
            })[0];
            return fetch(url).then(function(response) {
                return response.text();
            });
        }

        it('should export register from the CommonJS bundle and the IIFE global', function() {
            (typeof window.GoogleAnalytics4Kit.register).should.be.equal('function');
            return loadDistFile(/\/dist\/GoogleAnalytics4EventForwarderClientSide-Kit\.common\.js$/).then(function(source) {
                var kit = { exports: {} };
                new Function('module', 'exports', 'window', source)(
                    kit,
                    kit.exports,
                    {}
                );
                (typeof kit.exports.register).should.be.equal('function');
                (typeof kit.exports.default.register).should.be.equal('function');
            });
        });
    });

    describe('Page globals', function () {
        function initAndLogPromotion() {
            window.mockGA4EventForwarder = new mockGA4EventForwarder();
            mParticle.forwarder.init(kitSettings, reportService.cb, true, null);
            window.dataLayer = [];
            window.gtag = function () {
                window.dataLayer.push(Array.prototype.slice.call(arguments));
            };
            mParticle.forwarder.process({
                CurrencyCode: 'USD',
                EventName: 'Test Promotion Action Event',
                EventDataType: MessageType.Commerce,
                EventCategory: CommerceEventType.PromotionView,
                PromotionAction: {
                    PromotionActionType: PromotionActionType.PromotionView,
                    PromotionList: [
                        {
                            Id: 'P_12345',
                            Name: 'Summer Sale Banner',
                            Creative: 'Summer Sale',
                            Position: 'featured_app_1',
                        },
                    ],
                },
            });
            window.dataLayer.length.should.equal(1);
        }

        afterEach(function () {
            delete window.common;
        });

        it('should not create a page-level common global', function () {
            delete window.common;
            initAndLogPromotion();
            ('common' in window).should.be.false();
        });

        it('should leave an existing page-level common global unchanged', function () {
            var pageCommon = {};
            window.common = pageCommon;
            initAndLogPromotion();
            window.common.should.equal(pageCommon);
        });
    });
});
