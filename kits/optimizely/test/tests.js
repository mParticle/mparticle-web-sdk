/* eslint-disable no-undef*/
describe('Optimizely Forwarder', function () {
    // -------------------DO NOT EDIT ANYTHING BELOW THIS LINE-----------------------
    var MessageType = {
            SessionStart: 1,
            SessionEnd: 2,
            PageView: 3,
            PageEvent: 4,
            CrashReport: 5,
            OptOut: 6,
            Commerce: 16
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
            ProductPurchase: 16,
            getName: function () {
                return 'blahblah';
            }
        },
        CommerceEventType = {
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
            ProductImpression: 22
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
            RemoveFromWishlist: 10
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
            getName: function () {return 'CustomerID';}
        },
        PromotionActionType = {
            Unknown: 0,
            PromotionView: 1,
            PromotionClick: 2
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
        reportService = new ReportingService(),

// -------------------DO NOT EDIT ANYTHING ABOVE THIS LINE-----------------------
// -------------------START EDITING BELOW:-----------------------
        OptimizelyMockForwarder = function() {
            var self = this;
            this.eventQueue = [];
            this.push = function(event) {
                self.eventQueue.push(event);
            };
            this.get = function() {
                return {
                    pages: {
                        123: {apiName: 'test name', id: 123}},
                    events: {
                        234: {apiName: 'Test Event', id: 234},
                        345: {apiName: 'RevenueTestEventName', id: 345},
                        456: {apiName: 'eCommerce - purchase - Total', id: 456},
                        567: {apiName: 'eCommerce - purchase - Item', id: 567},
                        789: {apiName: 'eCommerce - add_to_cart - Item', id: 789},
                        890: {apiName: 'eCommerce - click - Item', id: 890}
                    }
                };
            };
        },
        // We mock Identity in Full Stack only because FS includes Identity Calls, whereas Web X doesn't
        OptimizelyFullStackMockForwarder = function() {
            window.fullStackEventQueue = [];
            window.mParticle.Identity = {
                getCurrentUser: function() {
                    return {
                        getUserIdentities: function() {
                           return {userIdentities: {other3: '123456'}};
                        },
                        getAllUserAttributes: function() {
                            return {};
                        },
                        getMPID: function() {
                            return '';
                        },
                        getConsentState: function() {
                            return {};
                        }
                    }
                 }
            },
            this.track = function(eventKey, userId, attributes, eventTags) {
                var optimizelyFSTrackedEvent = {
                    eventKey: eventKey,
                    userId: userId,
                    userAttributes: attributes,
                    eventTags: eventTags
                };
                window.fullStackEventQueue.push(optimizelyFSTrackedEvent);
            };
        };        

    before(function () {
        mParticle.init('fake-api-key', {workspaceToken: 'faketoken', requestConfig: false});
        mParticle.EventType = EventType;
        mParticle.ProductActionType = ProductActionType;
        mParticle.PromotionType = PromotionActionType;
        mParticle.IdentityType = IdentityType;
        mParticle.IdentityType.Other2 = 10;
        mParticle.IdentityType.Other3 = 11;
        mParticle.IdentityType.Other4 = 12;
        mParticle.CommerceEventType = CommerceEventType;
    });

    describe('X Web', function () {

        beforeEach(function() {
            window.optimizely = new OptimizelyMockForwarder();
            // Include any specific settings that is required for initializing your SDK here
            var sdkSettings = {
                projectId: '123456',
                useFullStack: false
            };
            // You may require userAttributes or userIdentities to be passed into initialization
            var userAttributes = {
                color: 'green'
            };
            var userIdentities = [{
                Identity: 'customerId',
                Type: IdentityType.CustomerId
            }, {
                Identity: 'email',
                Type: IdentityType.Email
            }, {
                Identity: 'facebook',
                Type: IdentityType.Facebook
            }];

            mParticle.forwarder.init(sdkSettings, reportService.cb, true, null, userAttributes, userIdentities);
        });

        it('should log a custom event', function(done) {
            mParticle.forwarder.process({
                EventDataType: MessageType.PageEvent,
                EventName: 'Test Event',
                EventAttributes: {
                    label: 'label',
                    value: 200,
                    category: 'category'
                }
            });

            window.optimizely.eventQueue.length.should.equal(1);
            window.optimizely.eventQueue[0].type.should.equal('event');
            window.optimizely.eventQueue[0].eventName.should.equal('Test Event');
            window.optimizely.eventQueue[0].tags.label.should.equal('label');
            window.optimizely.eventQueue[0].tags.value.should.equal(200);
            window.optimizely.eventQueue[0].tags.category.should.equal('category');

            done();
        });

        it('should log page view', function(done) {
            mParticle.forwarder.process({
                EventDataType: MessageType.PageView,
                EventName: 'test name',
                EventAttributes: {
                    attr1: 'test1',
                    attr2: 'test2'
                }
            });

            window.optimizely.eventQueue.length.should.equal(1);
            window.optimizely.eventQueue[0].type.should.equal('page');
            window.optimizely.eventQueue[0].pageName.should.equal('test name');
            window.optimizely.eventQueue[0].tags.attr1.should.equal('test1');
            window.optimizely.eventQueue[0].tags.attr2.should.equal('test2');

            done();
        });

        it('should log a standard commerce event as default mParticle event name if no customFlags are passed', function(done) {
            mParticle.forwarder.process({
                EventName: 'eCommerce - Purchase',
                EventDataType: MessageType.Commerce,
                EventCategory: CommerceEventType.ProductPurchase,
                ProductAction: {
                    ProductActionType: ProductActionType.Purchase,
                    ProductList: [
                        {
                            Sku: '12345',
                            Name: 'iPhone 6',
                            Category: 'Phones',
                            Brand: 'iPhone',
                            Variant: '6',
                            Price: 400,
                            TotalAmount: 400,
                            CouponCode: 'coupon-code',
                            Quantity: 1
                        }
                    ],
                    TransactionId: 123,
                    Affiliation: 'my-affiliation',
                    TotalAmount: 450,
                    TaxAmount: 40,
                    ShippingAmount: 10,
                    CouponCode: null
                }
            });

            window.optimizely.eventQueue.length.should.equal(2);
            window.optimizely.eventQueue[0].eventName.should.equal('eCommerce - purchase - Total');
            window.optimizely.eventQueue[0].type.should.equal('event');
            window.optimizely.eventQueue[0].tags.revenue.should.equal(45000);
            window.optimizely.eventQueue = [];

            mParticle.forwarder.process({
                EventName: 'eCommerce - AddToCart',
                EventDataType: MessageType.Commerce,
                EventCategory: CommerceEventType.ProductPurchase,
                ProductAction: {
                    ProductActionType: ProductActionType.AddToCart,
                    ProductList: [
                        {
                            Sku: '12345',
                            Name: 'iPhone 6',
                            Category: 'Phones',
                            Brand: 'iPhone',
                            Variant: '6',
                            Price: 400,
                            TotalAmount: 400,
                            CouponCode: 'coupon-code',
                            Quantity: 1
                        },
                        {
                            Sku: '12345',
                            Name: 'iPhone 6',
                            Category: 'Phones',
                            Brand: 'iPhone',
                            Variant: '6',
                            Price: 400,
                            TotalAmount: 400,
                            CouponCode: 'coupon-code',
                            Quantity: 1
                        }
                    ]
                }
            });

            window.optimizely.eventQueue.length.should.equal(2);
            window.optimizely.eventQueue[0].eventName.should.equal('eCommerce - add_to_cart - Item');
            window.optimizely.eventQueue[0].type.should.equal('event');
            Should(window.optimizely.eventQueue[0].tags.revenue).not.be.ok();

            done();
        });

        it('should log a product purchase commerce with custom name if customFlag of Optimizely.EventName is passed', function(done) {
            mParticle.forwarder.process({
                EventName: 'eCommerce - Purchase',
                CustomFlags: {
                    'Optimizely.EventName': 'RevenueTestEventName'
                },
                EventDataType: MessageType.Commerce,
                EventCategory: CommerceEventType.ProductPurchase,
                ProductAction: {
                    ProductActionType: ProductActionType.Purchase,
                    ProductList: [
                        {
                            Sku: '12345',
                            Name: 'iPhone 6',
                            Category: 'Phones',
                            Brand: 'iPhone',
                            Variant: '6',
                            Price: 400,
                            TotalAmount: 400,
                            CouponCode: 'coupon-code',
                            Quantity: 1
                        }
                    ],
                    TransactionId: 123,
                    Affiliation: 'my-affiliation',
                    TotalAmount: 450,
                    TaxAmount: 40,
                    ShippingAmount: 10,
                    CouponCode: null
                }
            });
            window.optimizely.eventQueue.length.should.equal(2);
            window.optimizely.eventQueue[0].eventName.should.equal('RevenueTestEventName');
            window.optimizely.eventQueue[0].type.should.equal('event');
            window.optimizely.eventQueue[0].tags.revenue.should.equal(45000);
            window.optimizely.eventQueue[1].eventName.should.equal('eCommerce - purchase - Item');
            window.optimizely.eventQueue[1].type.should.equal('event');
            window.optimizely.eventQueue[1].tags.Id.should.equal('12345');
            window.optimizely.eventQueue[1].tags.Name.should.equal('iPhone 6');
            window.optimizely.eventQueue[1].tags.Variant.should.equal('6');
            Should(window.optimizely.eventQueue[1].tags.revenue).not.be.ok();

            done();
        });

        it('should log non-product purchases using mParticle default expanded commerce event name', function(done) {
            mParticle.forwarder.process({
                EventName: 'eCommerce - PromotionClick',
                EventDataType: MessageType.Commerce,
                EventCategory: mParticle.CommerceEventType.PromotionClick,
                PromotionAction: {
                    PromotionActionType: mParticle.PromotionType.PromotionClick,
                    PromotionList: [{
                        Creative: 'creative',
                        Id: 'id',
                        Name: 'promotion1'}]
                }
            });
            window.optimizely.eventQueue.length.should.equal(1);
            window.optimizely.eventQueue[0].eventName.should.equal('eCommerce - click - Item');
            window.optimizely.eventQueue[0].type.should.equal('event');
            window.optimizely.eventQueue[0].tags.Creative.should.equal('creative');
            window.optimizely.eventQueue[0].tags.Id.should.equal('id');
            window.optimizely.eventQueue[0].tags.Name.should.equal('promotion1');

            window.optimizely.eventQueue = [];


            done();
        });

        it('should log a value event to Optimizely', function(done) {
            mParticle.forwarder.process({
                CustomFlags: {
                    'Optimizely.Value': 5
                },
                EventDataType: MessageType.PageEvent,
                EventName: 'Test Event',
                EventAttributes: {
                    label: 'label',
                    category: 'category'
                }
            });

            window.optimizely.eventQueue.length.should.equal(1);
            window.optimizely.eventQueue[0].type.should.equal('event');
            window.optimizely.eventQueue[0].eventName.should.equal('Test Event');
            window.optimizely.eventQueue[0].tags.label.should.equal('label');
            window.optimizely.eventQueue[0].tags.value.should.equal(5);
            window.optimizely.eventQueue[0].tags.category.should.equal('category');

            done();
        });

        it('should set and remove user attributes properly', function(done) {
            mParticle.forwarder.setUserAttribute('key', 'value');

            window.optimizely.eventQueue.length.should.equal(1);
            window.optimizely.eventQueue[0].type.should.equal('user');
            window.optimizely.eventQueue[0].attributes.key.should.equal('value');

            mParticle.forwarder.removeUserAttribute('key');

            window.optimizely.eventQueue.length.should.equal(2);
            window.optimizely.eventQueue[1].type.should.equal('user');
            (window.optimizely.eventQueue[1].attributes.key === null).should.equal(true);

            done();
        });

});

    // Optimizely Full Stack Tests
    describe('Full Stack', function () {
        beforeEach(function() {
            window.optimizelyFSTrackedEvent = {};
            window.optimizelyClientInstance = new OptimizelyFullStackMockForwarder();
            // Mock Optimizely Full Stack Datafile
            window.optimizelyDatafile =
            {
                'version': '4',
                'projectId': '18390990327',
                'variables': [],
                'featureFlags': [
                  {
                    'experimentIds': [],
                    'rolloutId': '18375930463',
                    'variables': [
                      {
                        'defaultValue': '',
                        'type': 'string',
                        'id': '18375860245',
                        'key': 'f2variable1'
                      }
                    ],
                    'id': '18360310384',
                    'key': 'featurename2'
                  },
                  {
                    'experimentIds': [],
                    'rolloutId': '18389000125',
                    'variables': [
                      {
                        'defaultValue': '',
                        'type': 'string',
                        'id': '18358530123',
                        'key': 'f1variable1'
                      }
                    ],
                    'id': '18381870404',
                    'key': 'featurename1'
                  }
                ],
                'experiments': [],
                'accountId': '7015510640',
                'events': [
                  {
                    'experimentIds': [],
                    'id': '18356890341',
                    'key': 'eventKey2'
                  },
                  {
                    'experimentIds': [],
                    'id': '18391220198',
                    'key': 'eventKey1'
                  },
                   {
                        'experimentIds': [],
                        'id': 'anotherid',
                        'key': 'eCommerce - purchase - Total',
                    },
                   {
                        'experimentIds': [],
                        'id': 'anotherid2',
                        'key': 'eCommerce - purchase - Item',
                    },
                ]
              }
            // Include any specific settings that are required for initializing your SDK here
            var sdkSettings = {
                projectId: 'LYLgZJqZzFKd5SaNLcQRc',
                useFullStack: 'True',
                userIdField: 'other3',
            };
            // You may require userAttributes or userIdentities to be passed into initialization
            var userAttributes = {
                color: 'green'
            };
            var userIdentities = [{
                Identity: 'customerId',
                Type: IdentityType.CustomerId
            }, {
                Identity: 'email',
                Type: IdentityType.Email
            }, {
                Identity: 'facebook',
                Type: IdentityType.Facebook
            }];

            mParticle.forwarder.init(sdkSettings, reportService.cb, true, null, userAttributes, userIdentities);
        });

        it('should track a custom event with the identity and attributes supplied on that event', function(done) {
            mParticle.forwarder.process({
                EventDataType: MessageType.PageEvent,
                EventName: 'eventKey1',
                UserIdentities: [{Type: mParticle.IdentityType.Other3, Identity: 'event-user'}],
                UserAttributes: {
                    color: 'blue'
                },
                EventAttributes: {
                    value: 200,
                    category: 'category'
                },
            });

            window.fullStackEventQueue.length.should.equal(1);
            window.fullStackEventQueue[0].eventKey.should.equal('eventKey1');
            window.fullStackEventQueue[0].eventTags.value.should.equal(200);
            window.fullStackEventQueue[0].eventTags.category.should.equal('category');
            window.fullStackEventQueue[0].userAttributes.color.should.equal('blue');
            window.fullStackEventQueue[0].userId.should.equal('event-user');
            done();
        });

        it('should not track a custom event if it does not exist in the dataFile', function(done) {
            mParticle.forwarder.process({
                EventDataType: MessageType.PageEvent,
                EventName: 'invalidEventKey',
                DeviceId: 'event-device',
                EventAttributes: {
                    value: 200,
                    category: 'category'
                },
            });

            window.fullStackEventQueue.length.should.equal(0);
            done();
        });

        it('should track a value event to Optimizely Full Stack', function(done) {
            mParticle.forwarder.process({
                CustomFlags: {
                    'OptimizelyFullStack.Value': 5
                },
                EventDataType: MessageType.PageEvent,
                EventName: 'eventKey1',
                DeviceId: 'event-device',
                EventAttributes: {
                    label: 'label',
                    category: 'category'
                }
            });

            window.fullStackEventQueue[0].eventKey.should.equal('eventKey1');
            window.fullStackEventQueue[0].eventTags.label.should.equal('label');
            window.fullStackEventQueue[0].eventTags.value.should.equal(5);
            window.fullStackEventQueue[0].eventTags.category.should.equal('category');
            done();
        });

        it('should use each event filtered UserAttributes snapshot instead of mutable common state', function(done) {
            mParticle.forwarder.setUserAttribute('blocked', 'should-not-leak');

            var firstAttributes = { plan: 'pro' };
            mParticle.forwarder.process({
                EventDataType: MessageType.PageEvent,
                EventName: 'eventKey1',
                UserIdentities: [{Type: mParticle.IdentityType.Other3, Identity: 'user-a'}],
                UserAttributes: firstAttributes,
                EventAttributes: {
                    label: 'label'
                }
            });

            firstAttributes.plan = 'mutated';
            mParticle.forwarder.removeUserAttribute('blocked');

            mParticle.forwarder.process({
                EventDataType: MessageType.PageEvent,
                EventName: 'eventKey1',
                UserIdentities: [{Type: mParticle.IdentityType.Other3, Identity: 'user-b'}],
                UserAttributes: {},
                EventAttributes: {
                    label: 'label2'
                }
            });

            window.fullStackEventQueue.length.should.equal(2);
            window.fullStackEventQueue[0].userId.should.equal('user-a');
            window.fullStackEventQueue[0].userAttributes.should.deepEqual({ plan: 'pro' });
            Should(window.fullStackEventQueue[0].userAttributes.color).not.be.ok();
            Should(window.fullStackEventQueue[0].userAttributes.blocked).not.be.ok();

            window.fullStackEventQueue[1].userId.should.equal('user-b');
            window.fullStackEventQueue[1].userAttributes.should.deepEqual({});
            done();
        });

        it('should fall back only to the device ID supplied on the event', function() {
            mParticle.forwarder.process({
                EventDataType: MessageType.PageEvent,
                EventName: 'eventKey1',
                UserIdentities: [],
                DeviceId: 'event-device',
            });

            window.fullStackEventQueue.length.should.equal(1);
            window.fullStackEventQueue[0].userId.should.equal('event-device');
            window.fullStackEventQueue[0].userAttributes.should.deepEqual({});
        });

        it('should select MPID from the event when userIdField is mpid', function() {
            var mpidForwarder = new mParticle.forwarder.constructor();
            mpidForwarder.init(
                {
                    projectId: 'LYLgZJqZzFKd5SaNLcQRc',
                    useFullStack: 'True',
                    userIdField: 'mpid',
                },
                reportService.cb,
                true,
                null,
                { color: 'green' },
                []
            );

            mpidForwarder.process({
                EventDataType: MessageType.PageEvent,
                EventName: 'eventKey1',
                MPID: 'event-mpid-42',
                DeviceId: 'event-device',
                UserAttributes: { tier: 'plus' },
            });

            window.fullStackEventQueue.length.should.equal(1);
            window.fullStackEventQueue[0].userId.should.equal('event-mpid-42');
            window.fullStackEventQueue[0].userAttributes.should.deepEqual({ tier: 'plus' });
        });

        it('should not track if the event has no usable ID', function() {
            mParticle.forwarder.process({
                EventDataType: MessageType.PageEvent,
                EventName: 'eventKey1',
                UserIdentities: [],
            });

            window.fullStackEventQueue.length.should.equal(0);
        });

        it('should track a product purchase commerce event with custom name if customFlag of OptimizelyFullStack.EventName is passed', function(done) {
            mParticle.forwarder.setUserAttribute('leaked', 'nope');
            mParticle.forwarder.process({
                EventName: 'eCommerce - Purchase',
                UserIdentities: [{Type: mParticle.IdentityType.Other3, Identity: 'purchase-user'}],
                UserAttributes: { tier: 'gold' },
                CustomFlags: {
                    'OptimizelyFullStack.EventName': 'eventKey2'
                },
                EventDataType: MessageType.Commerce,
                EventCategory: CommerceEventType.ProductPurchase,
                ProductAction: {
                    ProductActionType: ProductActionType.Purchase,
                    ProductList: [
                        {
                            Sku: '12345',
                            Category: 'Phones',
                            Brand: 'iPhone 6',
                            Variant: '6',
                            Price: 400,
                            TotalAmount: 400,
                            CouponCode: 'coupon-code',
                            Quantity: 1
                        }
                    ],
                    TransactionId: 123,
                    Affiliation: 'my-affiliation',
                    TotalAmount: 450,
                    TaxAmount: 40,
                    ShippingAmount: 10,
                    CouponCode: null
                }
            });

            window.fullStackEventQueue.length.should.equal(2);
            window.fullStackEventQueue[0].eventKey.should.equal('eventKey2');
            window.fullStackEventQueue[0].userId.should.equal('purchase-user');
            window.fullStackEventQueue[0].userAttributes.should.deepEqual({ tier: 'gold' });
            window.fullStackEventQueue[1].userId.should.equal('purchase-user');
            window.fullStackEventQueue[1].userAttributes.should.deepEqual({ tier: 'gold' });
            (window.fullStackEventQueue[0].userAttributes === window.fullStackEventQueue[1].userAttributes).should.equal(false);
            window.fullStackEventQueue[0].eventTags.revenue.should.equal(45000);
            window.fullStackEventQueue[1].eventTags.Id.should.equal('12345');
            window.fullStackEventQueue[1].eventTags.Brand.should.equal('iPhone 6');
            window.fullStackEventQueue[1].eventTags.Variant.should.equal('6');
            Should(window.fullStackEventQueue[1].eventTags.revenue).not.be.ok();
            done();
        });

        it('should track commerce events if the eventKeys are named after mParticle commerce event names in the dataFile and no custom flags are passed', function(done) {
            mParticle.forwarder.process({
                EventName: 'eCommerce - Purchase',
                DeviceId: 'purchase-device',
                UserAttributes: { segment: 'vip' },
                EventDataType: MessageType.Commerce,
                EventCategory: CommerceEventType.ProductPurchase,
                ProductAction: {
                    ProductActionType: ProductActionType.Purchase,
                    ProductList: [
                        {
                            Sku: '12345',
                            Category: 'Phones',
                            Brand: 'iPhone 6',
                            Variant: '6',
                            Price: 400,
                            TotalAmount: 400,
                            CouponCode: 'coupon-code',
                            Quantity: 1,
                        },
                    ],
                    TransactionId: 123,
                    Affiliation: 'my-affiliation',
                    TotalAmount: 450,
                    TaxAmount: 40,
                    ShippingAmount: 10,
                    CouponCode: null,
                },
            });

            window.fullStackEventQueue.length.should.equal(2);
            window.fullStackEventQueue[0].eventKey.should.equal('eCommerce - purchase - Total');
            window.fullStackEventQueue[0].userId.should.equal('purchase-device');
            window.fullStackEventQueue[0].userAttributes.should.deepEqual({ segment: 'vip' });
            window.fullStackEventQueue[0].eventTags.revenue.should.equal(45000);
            window.fullStackEventQueue[1].eventKey.should.equal('eCommerce - purchase - Item');
            window.fullStackEventQueue[1].userId.should.equal('purchase-device');
            window.fullStackEventQueue[1].userAttributes.should.deepEqual({ segment: 'vip' });
            window.fullStackEventQueue[1].eventTags.Id.should.equal('12345');
            window.fullStackEventQueue[1].eventTags.Brand.should.equal(
                'iPhone 6'
            );
            window.fullStackEventQueue[1].eventTags.Variant.should.equal('6');
            Should(window.fullStackEventQueue[1].eventTags.revenue).not.be.ok();
            done();
        });

        it('should not track a commerce event that is not part of the dataFile', function(done) {
            mParticle.forwarder.process({
                EventName: 'eCommerce - AddToCart',
                DeviceId: 'purchase-device',
                EventDataType: MessageType.Commerce,
                EventCategory: CommerceEventType.ProductAddToCart,
                ProductAction: {
                    ProductActionType: ProductActionType.AddToCart,
                    ProductList: [
                        {
                            Sku: '12345',
                            Category: 'Phones',
                            Brand: 'iPhone 6',
                            Variant: '6',
                            Price: 400,
                            TotalAmount: 400,
                            CouponCode: 'coupon-code',
                            Quantity: 1,
                        },
                    ],
                    TransactionId: 123,
                    Affiliation: 'my-affiliation',
                    TotalAmount: 450,
                    TaxAmount: 40,
                    ShippingAmount: 10,
                    CouponCode: null,
                },
            });

            window.fullStackEventQueue.length.should.equal(0);

            done();
        });

        it('should isolate Full Stack clients and event allowlists per project during parallel initialization and replay queued events once', function() {
            var appended = [];
            var foreignQueue = [];
            var projectQueues = {};
            var fetchResolvers = {};
            var reportCount = 0;
            var originalFetch = window.fetch;
            var foreignDatafile = {
                version: '4',
                projectId: '999999',
                events: [{ id: 'f1', key: 'foreignEvent' }],
            };
            var foreignClient = {
                track: function(eventKey, userId, attributes, eventTags) {
                    foreignQueue.push({
                        eventKey: eventKey,
                        userId: userId,
                        userAttributes: attributes,
                        eventTags: eventTags,
                    });
                },
            };
            var datafileA = {
                version: '4',
                projectId: '111111',
                events: [{ id: 'a1', key: 'projectAEvent' }],
            };
            var datafileB = {
                version: '4',
                projectId: '222222',
                events: [{ id: 'b1', key: 'projectBEvent' }],
            };

            window.optimizelyClientInstance = foreignClient;
            window.optimizelyDatafile = foreignDatafile;
            window.optimizelySdk = {
                createInstance: function(config) {
                    var pid = config.datafile.projectId;
                    projectQueues[pid] = [];
                    return {
                        onReady: function() {
                            return Promise.resolve({ success: true });
                        },
                        track: function(eventKey, userId, attributes, eventTags) {
                            projectQueues[pid].push({
                                eventKey: eventKey,
                                userId: userId,
                                userAttributes: attributes,
                                eventTags: eventTags,
                            });
                        },
                    };
                },
            };
            window.fetch = function(url) {
                return new Promise(function(resolve) {
                    fetchResolvers[url] = resolve;
                });
            };
            document.head.appendChild = function(node) {
                appended.push(node);
                return node;
            };

            var countingReport = function() {
                reportCount += 1;
            };
            var forwarderA = new mParticle.forwarder.constructor();
            var forwarderB = new mParticle.forwarder.constructor();

            try {
                forwarderA.init(
                    {
                        projectId: 'sdk-key-project-a',
                        useFullStack: 'True',
                        userIdField: 'other3',
                    },
                    countingReport,
                    false,
                    null,
                    {},
                    []
                );
                forwarderB.init(
                    {
                        projectId: 'sdk-key-project-b',
                        useFullStack: 'True',
                        userIdField: 'other3',
                    },
                    countingReport,
                    false,
                    null,
                    {},
                    []
                );

                // Both load the integrity-checked SDK first even when window.optimizelySdk exists.
                appended.length.should.equal(2);
                appended[0].integrity.should.equal(
                    'sha256-7xlyPsgKmldoP2Wgc+c48o92PeZn4vvrbO4JVh/ikAQ='
                );
                appended[1].integrity.should.equal(
                    'sha256-7xlyPsgKmldoP2Wgc+c48o92PeZn4vvrbO4JVh/ikAQ='
                );

                appended[0].onload();
                appended[1].onload();

                // Both JSON datafile fetches start in parallel without waiting on each other.
                var urlA =
                    'https://cdn.optimizely.com/datafiles/sdk-key-project-a.json';
                var urlB =
                    'https://cdn.optimizely.com/datafiles/sdk-key-project-b.json';
                (typeof fetchResolvers[urlA]).should.equal('function');
                (typeof fetchResolvers[urlB]).should.equal('function');

                // Queue an event for project B while both fetches are still in flight.
                forwarderB.process({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'projectBEvent',
                    UserIdentities: [
                        {
                            Type: mParticle.IdentityType.Other3,
                            Identity: 'queued-user-b',
                        },
                    ],
                    UserAttributes: { queued: true },
                });
                reportCount.should.equal(1);

                // Project B resolves BEFORE slow project A.
                fetchResolvers[urlB]({
                    ok: true,
                    json: function() {
                        return Promise.resolve(datafileB);
                    },
                });
            } finally {
                delete document.head.appendChild;
                window.fetch = originalFetch;
            }

            return new Promise(function(resolve) {
                setTimeout(resolve, 10);
            })
                .then(function() {
                    // Project B replayed its queued event while slow project A is still pending.
                    projectQueues['222222'].length.should.equal(1);
                    projectQueues['222222'][0].eventKey.should.equal(
                        'projectBEvent'
                    );
                    projectQueues['222222'][0].userId.should.equal(
                        'queued-user-b'
                    );
                    projectQueues['222222'][0].userAttributes.should.deepEqual({
                        queued: true,
                    });
                    reportCount.should.equal(1);

                    // Now resolve slow project A.
                    fetchResolvers[urlA]({
                        ok: true,
                        json: function() {
                            return Promise.resolve(datafileA);
                        },
                    });
                    return new Promise(function(resolve) {
                        setTimeout(resolve, 10);
                    });
                })
                .then(function() {
                    delete window.optimizelySdk;

                    // Queued event replayed without double-invoking the reporting callback.
                    reportCount.should.equal(1);

                    // Host page globals were never overwritten.
                    window.optimizelyDatafile.should.equal(foreignDatafile);
                    window.optimizelyClientInstance.should.equal(foreignClient);

                    var eventA = {
                        EventDataType: MessageType.PageEvent,
                        EventName: 'projectAEvent',
                        UserIdentities: [
                            {
                                Type: mParticle.IdentityType.Other3,
                                Identity: 'user-a',
                            },
                        ],
                        UserAttributes: { scope: 'a' },
                    };
                    var eventB = {
                        EventDataType: MessageType.PageEvent,
                        EventName: 'projectBEvent',
                        UserIdentities: [
                            {
                                Type: mParticle.IdentityType.Other3,
                                Identity: 'user-b',
                            },
                        ],
                        UserAttributes: { scope: 'b' },
                    };

                    forwarderA.process(eventA);
                    forwarderA.process(eventB);
                    forwarderB.process(eventA);
                    forwarderB.process(eventB);

                    foreignQueue.length.should.equal(0);
                    projectQueues['111111'].length.should.equal(1);
                    projectQueues['111111'][0].eventKey.should.equal(
                        'projectAEvent'
                    );
                    projectQueues['111111'][0].userId.should.equal('user-a');
                    projectQueues['111111'][0].userAttributes.should.deepEqual({
                        scope: 'a',
                    });

                    projectQueues['222222'].length.should.equal(2);
                    projectQueues['222222'][1].eventKey.should.equal(
                        'projectBEvent'
                    );
                    projectQueues['222222'][1].userId.should.equal('user-b');
                    projectQueues['222222'][1].userAttributes.should.deepEqual({
                        scope: 'b',
                    });
                });
        });

        it('should reuse a preloaded client and datafile without fetching when projectId matches, sdkKey matches, or projectId is omitted', function() {
            var appended = [];
            var preloadedQueue = [];
            window.optimizelyClientInstance = {
                track: function(eventKey, userId, attributes) {
                    preloadedQueue.push({
                        eventKey: eventKey,
                        userId: userId,
                        userAttributes: attributes,
                    });
                },
            };
            window.optimizelyDatafile = {
                version: '4',
                projectId: '18390990327',
                sdkKey: 'LYLgZJqZzFKd5SaNLcQRc',
                events: [{ id: '1', key: 'preloadedEvent' }],
            };
            document.head.appendChild = function(node) {
                appended.push(node);
                return node;
            };

            var numericForwarder = new mParticle.forwarder.constructor();
            var sdkKeyForwarder = new mParticle.forwarder.constructor();
            var omittedIdForwarder = new mParticle.forwarder.constructor();
            try {
                numericForwarder.init(
                    {
                        projectId: '18390990327',
                        useFullStack: 'True',
                        userIdField: 'other3',
                    },
                    reportService.cb,
                    false,
                    null,
                    {},
                    []
                );
                sdkKeyForwarder.init(
                    {
                        projectId: 'LYLgZJqZzFKd5SaNLcQRc',
                        useFullStack: 'True',
                        userIdField: 'other3',
                    },
                    reportService.cb,
                    false,
                    null,
                    {},
                    []
                );
                omittedIdForwarder.init(
                    {
                        useFullStack: 'True',
                        userIdField: 'other3',
                    },
                    reportService.cb,
                    false,
                    null,
                    {},
                    []
                );
            } finally {
                delete document.head.appendChild;
            }

            appended.length.should.equal(0);
            numericForwarder.process({
                EventDataType: MessageType.PageEvent,
                EventName: 'preloadedEvent',
                UserIdentities: [
                    { Type: mParticle.IdentityType.Other3, Identity: 'csp-1' },
                ],
                UserAttributes: { mode: 'numeric' },
            });
            sdkKeyForwarder.process({
                EventDataType: MessageType.PageEvent,
                EventName: 'preloadedEvent',
                UserIdentities: [
                    { Type: mParticle.IdentityType.Other3, Identity: 'csp-2' },
                ],
                UserAttributes: { mode: 'sdkKey' },
            });
            omittedIdForwarder.process({
                EventDataType: MessageType.PageEvent,
                EventName: 'preloadedEvent',
                UserIdentities: [
                    { Type: mParticle.IdentityType.Other3, Identity: 'csp-3' },
                ],
                UserAttributes: { mode: 'omitted' },
            });

            preloadedQueue.length.should.equal(3);
            preloadedQueue[0].userId.should.equal('csp-1');
            preloadedQueue[1].userId.should.equal('csp-2');
            preloadedQueue[2].userId.should.equal('csp-3');
        });

        it('should clear pending events and not reuse global client when a datafile fetch fails', function() {
            var appended = [];
            var projectBQueue = [];
            var originalFetch = window.fetch;
            var hostUpdatedDatafile = {
                version: '4',
                projectId: '888888',
                events: [{ id: 'h1', key: 'hostEvent' }],
            };
            var datafileB = {
                version: '4',
                projectId: '333333',
                events: [{ id: 'b2', key: 'okEvent' }],
            };

            window.optimizelySdk = {
                createInstance: function() {
                    return {
                        onReady: function() {
                            return Promise.resolve({ success: true });
                        },
                        track: function(eventKey, userId, attributes) {
                            projectBQueue.push({
                                eventKey: eventKey,
                                userId: userId,
                                userAttributes: attributes,
                            });
                        },
                    };
                },
            };
            window.fetch = function(url) {
                if (url.indexOf('broken-sdk-key') > -1) {
                    return Promise.resolve({ ok: false, status: 500 });
                }
                return Promise.resolve({
                    ok: true,
                    json: function() {
                        return Promise.resolve(datafileB);
                    },
                });
            };
            document.head.appendChild = function(node) {
                appended.push(node);
                return node;
            };

            var failingForwarder = new mParticle.forwarder.constructor();
            var healthyForwarder = new mParticle.forwarder.constructor();

            try {
                failingForwarder.init(
                    {
                        projectId: 'broken-sdk-key',
                        useFullStack: 'True',
                        userIdField: 'other3',
                    },
                    reportService.cb,
                    false,
                    null,
                    {},
                    []
                );
                healthyForwarder.init(
                    {
                        projectId: 'healthy-sdk-key',
                        useFullStack: 'True',
                        userIdField: 'other3',
                    },
                    reportService.cb,
                    false,
                    null,
                    {},
                    []
                );

                // Queue an event before the failing datafile request resolves.
                failingForwarder.process({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'eventKey1',
                    DeviceId: 'dev-queued-fail',
                });

                window.optimizelyDatafile = hostUpdatedDatafile;
                appended.length.should.equal(2);
                appended[0].onload();
                appended[1].onload();
            } finally {
                window.fetch = originalFetch;
            }

            return new Promise(function(resolve) {
                setTimeout(resolve, 10);
            })
                .then(function() {
                    // Failed fetch falls back to tag.js; fail that too to test full failure path.
                    appended.length.should.equal(3);
                    appended[2].onerror();
                    delete document.head.appendChild;
                    delete window.optimizelySdk;

                    window.optimizelyDatafile.should.equal(hostUpdatedDatafile);
                    failingForwarder.process({
                        EventDataType: MessageType.PageEvent,
                        EventName: 'hostEvent',
                        DeviceId: 'dev-1',
                    });
                    healthyForwarder.process({
                        EventDataType: MessageType.PageEvent,
                        EventName: 'okEvent',
                        DeviceId: 'dev-2',
                        UserAttributes: { ok: true },
                    });

                    window.fullStackEventQueue.length.should.equal(0);
                    projectBQueue.length.should.equal(1);
                    projectBQueue[0].eventKey.should.equal('okEvent');
                    projectBQueue[0].userId.should.equal('dev-2');
                    projectBQueue[0].userAttributes.should.deepEqual({
                        ok: true,
                    });
                });
        });

        it('should fail closed on SDK load failure when a single kit differs from the preloaded host project', function() {
            var appended = [];
            var foreignQueue = [];
            var hostDatafile = {
                version: '4',
                projectId: '111',
                events: [{ id: 'h1', key: 'purchase' }],
            };

            window.optimizelyClientInstance = {
                track: function(eventKey, userId, attributes) {
                    foreignQueue.push({
                        eventKey: eventKey,
                        userId: userId,
                        userAttributes: attributes,
                    });
                },
            };
            window.optimizelyDatafile = hostDatafile;
            document.head.appendChild = function(node) {
                appended.push(node);
                return node;
            };

            var singleForwarder = new mParticle.forwarder.constructor();
            try {
                singleForwarder.init(
                    {
                        projectId: '222',
                        useFullStack: 'True',
                        userIdField: 'email',
                    },
                    reportService.cb,
                    false,
                    null,
                    {},
                    []
                );

                singleForwarder.process({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'purchase',
                    UserIdentities: [
                        {
                            Type: mParticle.IdentityType.Email,
                            Identity: 'person@example.test',
                        },
                    ],
                    UserAttributes: { plan: 'gold' },
                });

                appended.length.should.equal(1);
                appended[0].onerror();

                singleForwarder.process({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'purchase',
                    UserIdentities: [
                        {
                            Type: mParticle.IdentityType.Email,
                            Identity: 'person2@example.test',
                        },
                    ],
                    UserAttributes: { plan: 'silver' },
                });
            } finally {
                delete document.head.appendChild;
            }

            foreignQueue.length.should.equal(0);
            window.optimizelyDatafile.should.equal(hostDatafile);
        });

        it('should restore the host datafile after tag fallback so a second kit init does not bind a foreign host client', function() {
            var appended = [];
            var foreignQueue = [];
            var createdQueues = [];
            var originalFetch = window.fetch;
            var hostDatafile = {
                version: '4',
                projectId: '111',
                events: [{ id: 'h1', key: 'purchase' }],
            };
            var tagDatafile = {
                version: '4',
                projectId: '222',
                events: [{ id: 't1', key: 'purchase' }],
            };
            var hostClient = {
                track: function(eventKey, userId, attributes) {
                    foreignQueue.push({
                        eventKey: eventKey,
                        userId: userId,
                        userAttributes: attributes,
                    });
                },
            };

            window.optimizelyClientInstance = hostClient;
            window.optimizelyDatafile = hostDatafile;
            window.optimizelySdk = {
                createInstance: function() {
                    var queue = [];
                    createdQueues.push(queue);
                    return {
                        onReady: function() {
                            return Promise.resolve({ success: true });
                        },
                        track: function(eventKey, userId, attributes) {
                            queue.push({
                                eventKey: eventKey,
                                userId: userId,
                                userAttributes: attributes,
                            });
                        },
                    };
                },
            };
            window.fetch = function() {
                return Promise.resolve({ ok: false, status: 403 });
            };
            document.head.appendChild = function(node) {
                appended.push(node);
                return node;
            };

            var firstForwarder = new mParticle.forwarder.constructor();
            var secondForwarder = new mParticle.forwarder.constructor();

            try {
                firstForwarder.init(
                    {
                        projectId: '222',
                        useFullStack: 'True',
                        userIdField: 'email',
                    },
                    reportService.cb,
                    false,
                    null,
                    {},
                    []
                );
                appended.length.should.equal(1);
                appended[0].onload();
            } catch (err) {
                delete document.head.appendChild;
                delete window.optimizelySdk;
                window.fetch = originalFetch;
                throw err;
            }

            return new Promise(function(resolve) {
                setTimeout(resolve, 10);
            })
                .then(function() {
                    appended.length.should.equal(2);
                    window.optimizelyDatafile = tagDatafile;
                    appended[1].onload();

                    window.optimizelyDatafile.should.equal(hostDatafile);
                    window.optimizelyClientInstance.should.equal(hostClient);

                    secondForwarder.init(
                        {
                            projectId: '222',
                            useFullStack: 'True',
                            userIdField: 'email',
                        },
                        reportService.cb,
                        false,
                        null,
                        {},
                        []
                    );

                    // Second kit must not bind the foreign host client 111; it starts its own load.
                    appended.length.should.equal(3);
                    secondForwarder.process({
                        EventDataType: MessageType.PageEvent,
                        EventName: 'purchase',
                        UserIdentities: [
                            {
                                Type: mParticle.IdentityType.Email,
                                Identity: 'second@example.test',
                            },
                        ],
                        UserAttributes: { tier: 'vip' },
                    });

                    return new Promise(function(resolve) {
                        setTimeout(resolve, 10);
                    });
                })
                .then(function() {
                    delete document.head.appendChild;
                    delete window.optimizelySdk;
                    window.fetch = originalFetch;

                    foreignQueue.length.should.equal(0);
                    createdQueues.length.should.equal(1);
                })
                .catch(function(err) {
                    delete document.head.appendChild;
                    delete window.optimizelySdk;
                    window.fetch = originalFetch;
                    throw err;
                });
        });

        it('should load the Full Stack SDK with Subresource Integrity', function(done) {
            var appended = [];
            // Keep the script element out of the page so the test fetches nothing.
            document.head.appendChild = function(node) {
                appended.push(node);
                return node;
            };
            delete window.optimizelyClientInstance;

            try {
                mParticle.forwarder.init(
                    {
                        projectId: 'LYLgZJqZzFKd5SaNLcQRc',
                        useFullStack: 'True',
                        userIdField: 'other3',
                    },
                    reportService.cb,
                    false,
                    null,
                    {},
                    []
                );
            } finally {
                delete document.head.appendChild;
            }

            appended.length.should.equal(1);
            appended[0].src.should.equal(
                'https://unpkg.com/@optimizely/optimizely-sdk@3.5.0/dist/optimizely.browser.umd.min.js'
            );
            appended[0].integrity.should.equal(
                'sha256-7xlyPsgKmldoP2Wgc+c48o92PeZn4vvrbO4JVh/ikAQ='
            );
            appended[0].crossOrigin.should.equal('anonymous');

            done();
        });

        it('should publish window.optimizelyClientInstance when absent and isolate a second project from binding it', function() {
            var appended = [];
            var projectQueues = {};
            var createdClients = {};
            var originalFetch = window.fetch;

            delete window.optimizelyClientInstance;
            delete window.optimizelyDatafile;
            window.optimizelySdk = {
                createInstance: function(config) {
                    var pid = config.datafile.projectId;
                    projectQueues[pid] = [];
                    var client = {
                        onReady: function() {
                            return Promise.resolve({ success: true });
                        },
                        track: function(eventKey, userId, attributes) {
                            projectQueues[pid].push({
                                eventKey: eventKey,
                                userId: userId,
                                userAttributes: attributes,
                            });
                        },
                    };
                    createdClients[pid] = client;
                    return client;
                },
            };
            window.fetch = function(url) {
                var pid = url.indexOf('222222') > -1 ? '222222' : '111111';
                return Promise.resolve({
                    ok: true,
                    json: function() {
                        return Promise.resolve({
                            version: '4',
                            projectId: pid,
                            events: [{ id: pid, key: 'event_' + pid }],
                        });
                    },
                });
            };
            document.head.appendChild = function(node) {
                appended.push(node);
                return node;
            };

            var forwarderA = new mParticle.forwarder.constructor();
            var forwarderB = new mParticle.forwarder.constructor();

            try {
                forwarderA.init(
                    {
                        projectId: '111111',
                        useFullStack: 'True',
                        userIdField: 'other3',
                    },
                    reportService.cb,
                    false,
                    null,
                    {},
                    []
                );
                appended.length.should.equal(1);
                appended[0].onload();
            } catch (err) {
                delete document.head.appendChild;
                delete window.optimizelySdk;
                window.fetch = originalFetch;
                throw err;
            }

            return new Promise(function(resolve) {
                setTimeout(resolve, 10);
            })
                .then(function() {
                    window.optimizelyClientInstance.should.equal(
                        createdClients['111111']
                    );

                    forwarderB.init(
                        {
                            projectId: '222222',
                            useFullStack: 'True',
                            userIdField: 'other3',
                        },
                        reportService.cb,
                        false,
                        null,
                        {},
                        []
                    );
                    appended.length.should.equal(2);
                    appended[1].onload();

                    return new Promise(function(resolve) {
                        setTimeout(resolve, 10);
                    });
                })
                .then(function() {
                    delete document.head.appendChild;
                    delete window.optimizelySdk;
                    window.fetch = originalFetch;

                    window.optimizelyClientInstance.should.equal(
                        createdClients['111111']
                    );
                    (
                        createdClients['111111'] === createdClients['222222']
                    ).should.equal(false);

                    forwarderB.process({
                        EventDataType: MessageType.PageEvent,
                        EventName: 'event_222222',
                        DeviceId: 'dev-b',
                    });

                    projectQueues['111111'].length.should.equal(0);
                    projectQueues['222222'].length.should.equal(1);
                    projectQueues['222222'][0].eventKey.should.equal(
                        'event_222222'
                    );
                })
                .catch(function(err) {
                    delete document.head.appendChild;
                    delete window.optimizelySdk;
                    window.fetch = originalFetch;
                    throw err;
                });
        });

        it('should not overwrite a host-owned window.optimizelyClientInstance when creating a kit client', function() {
            var appended = [];
            var hostClient = { track: function() {} };
            var createdClients = [];
            var originalFetch = window.fetch;

            window.optimizelyClientInstance = hostClient;
            window.optimizelyDatafile = {
                version: '4',
                projectId: '999999',
                events: [{ id: 'h1', key: 'hostEvent' }],
            };
            window.optimizelySdk = {
                createInstance: function() {
                    var client = {
                        onReady: function() {
                            return Promise.resolve({ success: true });
                        },
                        track: function() {},
                    };
                    createdClients.push(client);
                    return client;
                },
            };
            window.fetch = function() {
                return Promise.resolve({
                    ok: true,
                    json: function() {
                        return Promise.resolve({
                            version: '4',
                            projectId: '111111',
                            events: [{ id: 'a1', key: 'kitEvent' }],
                        });
                    },
                });
            };
            document.head.appendChild = function(node) {
                appended.push(node);
                return node;
            };

            var kitForwarder = new mParticle.forwarder.constructor();
            try {
                kitForwarder.init(
                    {
                        projectId: '111111',
                        useFullStack: 'True',
                        userIdField: 'other3',
                    },
                    reportService.cb,
                    false,
                    null,
                    {},
                    []
                );
                appended.length.should.equal(1);
                appended[0].onload();
            } catch (err) {
                delete document.head.appendChild;
                delete window.optimizelySdk;
                window.fetch = originalFetch;
                throw err;
            }

            return new Promise(function(resolve) {
                setTimeout(resolve, 10);
            })
                .then(function() {
                    delete document.head.appendChild;
                    delete window.optimizelySdk;
                    window.fetch = originalFetch;

                    createdClients.length.should.equal(1);
                    window.optimizelyClientInstance.should.equal(hostClient);
                })
                .catch(function(err) {
                    delete document.head.appendChild;
                    delete window.optimizelySdk;
                    window.fetch = originalFetch;
                    throw err;
                });
        });

        it('should reuse a preloaded sdkKey client when window.optimizelyDatafile is absent or belongs to another project', function() {
            var appended = [];
            var preloadedQueueA = [];
            var preloadedQueueB = [];
            var originalFetch = window.fetch;
            var foreignDatafile = {
                version: '4',
                projectId: '999999',
                events: [{ id: 'f1', key: 'foreignEvent' }],
            };
            var clientA = {
                sdkKey: 'sdk-key-no-datafile',
                track: function(eventKey, userId) {
                    preloadedQueueA.push({
                        eventKey: eventKey,
                        userId: userId,
                    });
                },
            };
            var clientB = {
                projectConfigManager: { sdkKey: 'sdk-key-foreign-datafile' },
                track: function(eventKey, userId) {
                    preloadedQueueB.push({
                        eventKey: eventKey,
                        userId: userId,
                    });
                },
            };

            window.fetch = function(url) {
                if (url.indexOf('sdk-key-no-datafile.json') > -1) {
                    return Promise.resolve({
                        ok: true,
                        json: function() {
                            return Promise.resolve({
                                version: '4',
                                sdkKey: 'sdk-key-no-datafile',
                                events: [{ id: '1', key: 'eventA' }],
                            });
                        },
                    });
                }
                return Promise.resolve({
                    ok: true,
                    json: function() {
                        return Promise.resolve({
                            version: '4',
                            sdkKey: 'sdk-key-foreign-datafile',
                            events: [{ id: '2', key: 'eventB' }],
                        });
                    },
                });
            };
            document.head.appendChild = function(node) {
                appended.push(node);
                return node;
            };

            var forwarderA = new mParticle.forwarder.constructor();
            var forwarderB = new mParticle.forwarder.constructor();

            try {
                window.optimizelyClientInstance = clientA;
                delete window.optimizelyDatafile;
                forwarderA.init(
                    {
                        projectId: 'sdk-key-no-datafile',
                        useFullStack: 'True',
                        userIdField: 'other3',
                    },
                    reportService.cb,
                    false,
                    null,
                    {},
                    []
                );
                forwarderA.process({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'eventA',
                    DeviceId: 'dev-a',
                });

                window.optimizelyClientInstance = clientB;
                window.optimizelyDatafile = foreignDatafile;
                forwarderB.init(
                    {
                        projectId: 'sdk-key-foreign-datafile',
                        useFullStack: 'True',
                        userIdField: 'other3',
                    },
                    reportService.cb,
                    false,
                    null,
                    {},
                    []
                );
            } catch (err) {
                delete document.head.appendChild;
                window.fetch = originalFetch;
                throw err;
            }

            return new Promise(function(resolve) {
                setTimeout(resolve, 10);
            })
                .then(function() {
                    delete document.head.appendChild;
                    window.fetch = originalFetch;

                    appended.length.should.equal(0);
                    window.optimizelyDatafile.should.equal(foreignDatafile);

                    forwarderB.process({
                        EventDataType: MessageType.PageEvent,
                        EventName: 'foreignEvent',
                        DeviceId: 'dev-foreign',
                    });
                    forwarderB.process({
                        EventDataType: MessageType.PageEvent,
                        EventName: 'eventB',
                        DeviceId: 'dev-b',
                    });

                    preloadedQueueA.length.should.equal(1);
                    preloadedQueueA[0].eventKey.should.equal('eventA');
                    preloadedQueueB.length.should.equal(1);
                    preloadedQueueB[0].eventKey.should.equal('eventB');
                })
                .catch(function(err) {
                    delete document.head.appendChild;
                    window.fetch = originalFetch;
                    throw err;
                });
        });

        it('should restore an existing host datafile or delete an absent property when tag onload fires after timeout', function() {
            var appended = [];
            var originalFetch = window.fetch;
            var originalSetTimeout = window.setTimeout;
            var originalClearTimeout = window.clearTimeout;
            var scheduledTimers = {};
            var nextTimerId = 1;
            var hostDatafile = {
                version: '4',
                projectId: '111',
                events: [{ id: 'h1', key: 'hostEvent' }],
            };

            function cleanup() {
                delete document.head.appendChild;
                window.fetch = originalFetch;
                window.setTimeout = originalSetTimeout;
                window.clearTimeout = originalClearTimeout;
            }

            function runTimedOutTagLoad(withHostDatafile) {
                appended = [];
                scheduledTimers = {};
                delete window.optimizelyClientInstance;
                if (withHostDatafile) {
                    window.optimizelyDatafile = hostDatafile;
                } else {
                    delete window.optimizelyDatafile;
                }

                var forwarder = new mParticle.forwarder.constructor();
                forwarder.init(
                    {
                        projectId: '222',
                        useFullStack: 'True',
                        userIdField: 'other3',
                    },
                    reportService.cb,
                    false,
                    null,
                    {},
                    []
                );
                appended.length.should.equal(1);
                appended[0].onload();

                return new Promise(function(resolve) {
                    originalSetTimeout(resolve, 10);
                }).then(function() {
                    appended.length.should.equal(2);
                    var timerIds = Object.keys(scheduledTimers);
                    timerIds.length.should.equal(1);
                    scheduledTimers[timerIds[0]]();

                    window.optimizelyDatafile = {
                        version: '4',
                        projectId: '222',
                        events: [{ id: 'l1', key: 'lateEvent' }],
                    };
                    appended[1].onload();

                    if (withHostDatafile) {
                        window.optimizelyDatafile.should.equal(hostDatafile);
                    } else {
                        Object.prototype.hasOwnProperty
                            .call(window, 'optimizelyDatafile')
                            .should.equal(false);
                    }
                });
            }

            window.fetch = function() {
                return Promise.resolve({ ok: false, status: 403 });
            };
            window.setTimeout = function(fn, delay) {
                if (delay === 5000) {
                    var id = nextTimerId++;
                    scheduledTimers[id] = fn;
                    return id;
                }
                return originalSetTimeout(fn, delay);
            };
            window.clearTimeout = function(id) {
                if (Object.prototype.hasOwnProperty.call(scheduledTimers, id)) {
                    delete scheduledTimers[id];
                    return;
                }
                return originalClearTimeout(id);
            };
            document.head.appendChild = function(node) {
                appended.push(node);
                return node;
            };

            return runTimedOutTagLoad(true)
                .then(function() {
                    return runTimedOutTagLoad(false);
                })
                .then(cleanup, function(err) {
                    cleanup();
                    throw err;
                });
        });

        it('should not stall the tag fallback queue when window.optimizelyDatafile is non-configurable', function() {
            var appended = [];
            var projectQueues = {};
            var originalRealDatafile = window.optimizelyDatafile;
            var originalRealDescriptor = Object.getOwnPropertyDescriptor(
                window,
                'optimizelyDatafile'
            );
            var commonUrl = Object.keys(window.__karma__.files).filter(
                function(file) {
                    return /\/dist\/OptimizelyKit\.common\.js$/.test(file);
                }
            )[0];
            var fakeWindow = {
                fetch: function() {
                    return Promise.resolve({ ok: false, status: 403 });
                },
                optimizelySdk: {
                    createInstance: function(config) {
                        var pid = config.datafile.projectId;
                        projectQueues[pid] = [];
                        return {
                            onReady: function() {
                                return Promise.resolve({ success: true });
                            },
                            track: function(eventKey, userId) {
                                projectQueues[pid].push({
                                    eventKey: eventKey,
                                    userId: userId,
                                });
                            },
                        };
                    },
                },
            };
            var fakeDocument = {
                currentScript: null,
                createElement: function() {
                    return {};
                },
                head: {
                    appendChild: function(node) {
                        appended.push(node);
                        return node;
                    },
                },
            };

            return fetch(commonUrl)
                .then(function(response) {
                    return response.text();
                })
                .then(function(source) {
                    var kit = { exports: {} };
                    new Function(
                        'module',
                        'exports',
                        'window',
                        'document',
                        source
                    )(kit, kit.exports, fakeWindow, fakeDocument);

                    var config = {};
                    kit.exports.register(config);
                    var KitCtor = config.kits.Optimizely.constructor;
                    var forwarderA = new KitCtor();
                    var forwarderB = new KitCtor();

                    forwarderA.init(
                        {
                            projectId: '111',
                            useFullStack: 'True',
                            userIdField: 'other3',
                        },
                        reportService.cb,
                        false,
                        null,
                        {},
                        []
                    );
                    forwarderB.init(
                        {
                            projectId: '222',
                            useFullStack: 'True',
                            userIdField: 'other3',
                        },
                        reportService.cb,
                        false,
                        null,
                        {},
                        []
                    );
                    appended.length.should.equal(2);
                    appended[0].onload();
                    appended[1].onload();

                    return new Promise(function(resolve) {
                        setTimeout(resolve, 10);
                    }).then(function() {
                        appended.length.should.equal(3);
                        Object.defineProperty(
                            fakeWindow,
                            'optimizelyDatafile',
                            {
                                configurable: false,
                                writable: true,
                                value: {
                                    version: '4',
                                    projectId: '111',
                                    events: [{ id: '1', key: 'evt111' }],
                                },
                            }
                        );
                        appended[2].onload();

                        (typeof fakeWindow.optimizelyDatafile).should.equal(
                            'undefined'
                        );
                        appended.length.should.equal(4);

                        fakeWindow.optimizelyDatafile = {
                            version: '4',
                            projectId: '222',
                            events: [{ id: '2', key: 'evt222' }],
                        };
                        appended[3].onload();

                        return new Promise(function(resolve) {
                            setTimeout(resolve, 10);
                        }).then(function() {
                            (typeof fakeWindow.optimizelyDatafile).should.equal(
                                'undefined'
                            );
                            forwarderA.process({
                                EventDataType: MessageType.PageEvent,
                                EventName: 'evt111',
                                DeviceId: 'dev-1',
                            });
                            forwarderB.process({
                                EventDataType: MessageType.PageEvent,
                                EventName: 'evt222',
                                DeviceId: 'dev-2',
                            });

                            projectQueues['111'].length.should.equal(1);
                            projectQueues['222'].length.should.equal(1);
                            window.optimizelyDatafile.should.equal(
                                originalRealDatafile
                            );
                            Object.getOwnPropertyDescriptor(
                                window,
                                'optimizelyDatafile'
                            ).should.deepEqual(originalRealDescriptor);
                        });
                    });
                });
        });

        it('should clear queued Full Stack events and not dispatch them when opted out before onReady resolves', function() {
            var appended = [];
            var tracked = [];
            var resolveReady;
            var originalFetch = window.fetch;
            var mpInstance =
                typeof mParticle.getInstance === 'function'
                    ? mParticle.getInstance()
                    : null;
            var originalIsInitialized =
                mpInstance && mpInstance._Store
                    ? mpInstance._Store.isInitialized
                    : undefined;
            var originalIsEnabled =
                mpInstance && mpInstance._Store
                    ? mpInstance._Store.isEnabled
                    : undefined;

            function cleanup() {
                delete document.head.appendChild;
                delete window.optimizelySdk;
                delete window.optimizelyClientInstance;
                delete window.optimizelyDatafile;
                window.fetch = originalFetch;
                if (mpInstance && mpInstance._Store) {
                    mpInstance._Store.isEnabled = originalIsEnabled;
                    mpInstance._Store.isInitialized = originalIsInitialized;
                }
            }

            function runCase(triggerOptOut, verifyOptBackIn) {
                appended = [];
                tracked = [];
                resolveReady = null;
                delete window.optimizelyClientInstance;
                delete window.optimizelyDatafile;
                if (mpInstance && mpInstance._Store) {
                    mpInstance._Store.isEnabled = true;
                }

                var forwarder = new mParticle.forwarder.constructor();
                forwarder.init(
                    {
                        projectId: '222',
                        useFullStack: 'True',
                        userIdField: 'other3',
                    },
                    reportService.cb,
                    false,
                    null,
                    {},
                    []
                );
                forwarder.process({
                    EventDataType: MessageType.PageEvent,
                    EventName: 'queuedEvent',
                    UserIdentities: [
                        {
                            Type: mParticle.IdentityType.Other3,
                            Identity: 'user-1',
                        },
                    ],
                    EventAttributes: { tier: 'gold' },
                });
                forwarder.common.pendingFullStackEvents.length.should.equal(1);

                appended.length.should.equal(1);
                appended[0].onload();

                return new Promise(function(resolve) {
                    setTimeout(resolve, 10);
                })
                    .then(function() {
                        (typeof resolveReady).should.equal('function');
                        triggerOptOut(forwarder);
                        resolveReady({ success: true });
                        return new Promise(function(resolve) {
                            setTimeout(resolve, 10);
                        });
                    })
                    .then(function() {
                        tracked.length.should.equal(0);
                        forwarder.common.pendingFullStackEvents.length.should.equal(
                            0
                        );
                        if (verifyOptBackIn) {
                            forwarder.setOptOut(false);
                            forwarder.process({
                                EventDataType: MessageType.PageEvent,
                                EventName: 'queuedEvent',
                                UserIdentities: [
                                    {
                                        Type: mParticle.IdentityType.Other3,
                                        Identity: 'user-1',
                                    },
                                ],
                                EventAttributes: { tier: 'gold' },
                            });
                            tracked.length.should.equal(1);
                        }
                    });
            }

            window.fetch = function() {
                return Promise.resolve({
                    ok: true,
                    json: function() {
                        return Promise.resolve({
                            version: '4',
                            projectId: '222',
                            events: [{ id: '1', key: 'queuedEvent' }],
                        });
                    },
                });
            };
            window.optimizelySdk = {
                createInstance: function() {
                    return {
                        onReady: function() {
                            return new Promise(function(resolve) {
                                resolveReady = resolve;
                            });
                        },
                        track: function(eventKey, userId) {
                            tracked.push({
                                eventKey: eventKey,
                                userId: userId,
                            });
                        },
                    };
                },
            };
            document.head.appendChild = function(node) {
                appended.push(node);
                return node;
            };

            return runCase(function(forwarder) {
                var result = forwarder.setOptOut(true);
                result.should.equal(
                    'Successfully called setOptOut on forwarder Optimizely'
                );
                forwarder.common.pendingFullStackEvents.length.should.equal(0);
            }, true)
                .then(function() {
                    return runCase(function() {
                        if (mpInstance && mpInstance._Store) {
                            mpInstance._Store.isInitialized = true;
                        }
                        mParticle.setOptOut(true);
                        if (mpInstance && mpInstance._Store) {
                            mpInstance._Store.isEnabled.should.equal(false);
                        }
                    }, false);
                })
                .then(cleanup, function(err) {
                    cleanup();
                    throw err;
                });
        });

        it('should preserve a newer host datafile when a tag fallback load fails or times out', function() {
            var appended = [];
            var originalFetch = window.fetch;
            var originalSetTimeout = window.setTimeout;
            var originalClearTimeout = window.clearTimeout;
            var scheduledTimers = {};
            var nextTimerId = 1;
            var originalHostDatafile = {
                version: '4',
                projectId: '111',
                events: [{ id: 'h1', key: 'hostEvent' }],
            };
            var newerHostDatafile = {
                version: '4',
                projectId: '333',
                events: [{ id: 'h2', key: 'newerHostEvent' }],
            };

            function cleanup() {
                delete document.head.appendChild;
                delete window.optimizelyDatafile;
                window.fetch = originalFetch;
                window.setTimeout = originalSetTimeout;
                window.clearTimeout = originalClearTimeout;
            }

            function runFailureCase(withInitialHostDatafile, failureMode) {
                appended = [];
                scheduledTimers = {};
                delete window.optimizelyClientInstance;
                if (withInitialHostDatafile) {
                    window.optimizelyDatafile = originalHostDatafile;
                } else {
                    delete window.optimizelyDatafile;
                }

                var forwarder = new mParticle.forwarder.constructor();
                forwarder.init(
                    {
                        projectId: '222',
                        useFullStack: 'True',
                        userIdField: 'other3',
                    },
                    reportService.cb,
                    false,
                    null,
                    {},
                    []
                );
                appended.length.should.equal(1);
                appended[0].onload();

                return new Promise(function(resolve) {
                    originalSetTimeout(resolve, 10);
                }).then(function() {
                    appended.length.should.equal(2);
                    window.optimizelyDatafile = newerHostDatafile;

                    if (failureMode === 'onerror') {
                        appended[1].onerror();
                    } else {
                        var timerIds = Object.keys(scheduledTimers);
                        timerIds.length.should.equal(1);
                        scheduledTimers[timerIds[0]]();
                    }

                    window.optimizelyDatafile.should.equal(newerHostDatafile);
                });
            }

            window.fetch = function() {
                return Promise.resolve({ ok: false, status: 403 });
            };
            window.setTimeout = function(fn, delay) {
                if (delay === 5000) {
                    var id = nextTimerId++;
                    scheduledTimers[id] = fn;
                    return id;
                }
                return originalSetTimeout(fn, delay);
            };
            window.clearTimeout = function(id) {
                if (Object.prototype.hasOwnProperty.call(scheduledTimers, id)) {
                    delete scheduledTimers[id];
                    return;
                }
                return originalClearTimeout(id);
            };
            document.head.appendChild = function(node) {
                appended.push(node);
                return node;
            };

            return runFailureCase(true, 'onerror')
                .then(function() {
                    return runFailureCase(true, 'timeout');
                })
                .then(function() {
                    return runFailureCase(false, 'timeout');
                })
                .then(cleanup, function(err) {
                    cleanup();
                    throw err;
                });
        });

        it('should not bind a kit-published global client to a different project when a foreign datafile is already present', function() {
            var appended = [];
            var projectQueues = {};
            var createdClients = {};
            var originalFetch = window.fetch;
            var hostDatafile111 = {
                version: '4',
                projectId: '111',
                events: [{ id: '1', key: 'purchase' }],
            };

            delete window.optimizelyClientInstance;
            window.optimizelyDatafile = hostDatafile111;
            window.optimizelySdk = {
                createInstance: function(config) {
                    var pid = String(config.datafile.projectId);
                    projectQueues[pid] = [];
                    var client = {
                        onReady: function() {
                            return Promise.resolve({ success: true });
                        },
                        track: function(eventKey, userId, attributes) {
                            projectQueues[pid].push({
                                eventKey: eventKey,
                                userId: userId,
                                attributes: attributes,
                            });
                        },
                    };
                    createdClients[pid] = client;
                    return client;
                },
            };
            window.fetch = function(url) {
                var pid = url.indexOf('222.json') > -1 ? '222' : '111';
                return Promise.resolve({
                    ok: true,
                    json: function() {
                        return Promise.resolve({
                            version: '4',
                            projectId: pid,
                            events: [{ id: pid, key: 'purchase' }],
                        });
                    },
                });
            };
            document.head.appendChild = function(node) {
                appended.push(node);
                return node;
            };

            var forwarder222 = new mParticle.forwarder.constructor();
            var forwarder111 = new mParticle.forwarder.constructor();
            var forwarderNoProject = new mParticle.forwarder.constructor();

            try {
                forwarder222.init(
                    {
                        projectId: '222',
                        useFullStack: 'True',
                        userIdField: 'other3',
                    },
                    reportService.cb,
                    false,
                    null,
                    {},
                    []
                );
                appended.length.should.equal(1);
                appended[0].onload();
            } catch (err) {
                delete document.head.appendChild;
                delete window.optimizelySdk;
                window.fetch = originalFetch;
                throw err;
            }

            return new Promise(function(resolve) {
                setTimeout(resolve, 10);
            })
                .then(function() {
                    window.optimizelyClientInstance.should.equal(
                        createdClients['222']
                    );
                    window.optimizelyDatafile.should.equal(hostDatafile111);

                    forwarder111.init(
                        {
                            projectId: '111',
                            useFullStack: 'True',
                            userIdField: 'other3',
                        },
                        reportService.cb,
                        false,
                        null,
                        {},
                        []
                    );
                    appended.length.should.equal(2);
                    appended[1].onload();

                    forwarderNoProject.init(
                        {
                            projectId: '',
                            useFullStack: 'True',
                            userIdField: 'other3',
                        },
                        reportService.cb,
                        false,
                        null,
                        {},
                        []
                    );

                    return new Promise(function(resolve) {
                        setTimeout(resolve, 10);
                    });
                })
                .then(function() {
                    delete document.head.appendChild;
                    delete window.optimizelySdk;
                    window.fetch = originalFetch;

                    window.optimizelyClientInstance.should.equal(
                        createdClients['222']
                    );
                    (
                        createdClients['222'] === createdClients['111']
                    ).should.equal(false);

                    forwarder111.process({
                        EventDataType: MessageType.PageEvent,
                        EventName: 'purchase',
                        DeviceId: 'device-111',
                        UserAttributes: { plan: 'gold' },
                    });
                    forwarderNoProject.process({
                        EventDataType: MessageType.PageEvent,
                        EventName: 'purchase',
                        DeviceId: 'device-none',
                        UserAttributes: { plan: 'silver' },
                    });

                    projectQueues['222'].length.should.equal(0);
                    projectQueues['111'].length.should.equal(1);
                    projectQueues['111'][0].eventKey.should.equal('purchase');
                    projectQueues['111'][0].userId.should.equal('device-111');
                    projectQueues['111'][0].attributes.plan.should.equal(
                        'gold'
                    );
                })
                .catch(function(err) {
                    delete document.head.appendChild;
                    delete window.optimizelySdk;
                    window.fetch = originalFetch;
                    throw err;
                });
        });

        it('should discard queued ordinary and commerce Full Stack events when consent disables the kit before onReady resolves', function() {
            var appended = [];
            var tracked = [];
            var resolveReady;
            var originalFetch = window.fetch;

            function cleanup() {
                delete document.head.appendChild;
                delete window.optimizelySdk;
                delete window.optimizelyClientInstance;
                delete window.optimizelyDatafile;
                window.fetch = originalFetch;
            }

            delete window.optimizelyClientInstance;
            delete window.optimizelyDatafile;

            window.optimizelySdk = {
                createInstance: function() {
                    return {
                        onReady: function() {
                            return new Promise(function(resolve) {
                                resolveReady = resolve;
                            });
                        },
                        track: function(
                            eventKey,
                            userId,
                            attributes,
                            eventTags
                        ) {
                            tracked.push({
                                eventKey: eventKey,
                                userId: userId,
                                attributes: attributes,
                                eventTags: eventTags,
                            });
                        },
                    };
                },
            };
            window.fetch = function() {
                return Promise.resolve({
                    ok: true,
                    json: function() {
                        return Promise.resolve({
                            version: '4',
                            projectId: '222',
                            events: [
                                { id: '1', key: 'queuedEvent' },
                                { id: '2', key: 'purchaseEvent' },
                            ],
                        });
                    },
                });
            };
            document.head.appendChild = function(node) {
                appended.push(node);
                return node;
            };

            var forwarder = new mParticle.forwarder.constructor();
            forwarder.init(
                {
                    projectId: '222',
                    useFullStack: 'True',
                    userIdField: 'other3',
                },
                reportService.cb,
                false,
                null,
                {},
                []
            );

            forwarder.process({
                EventDataType: MessageType.PageEvent,
                EventName: 'queuedEvent',
                UserIdentities: [
                    {
                        Type: mParticle.IdentityType.Other3,
                        Identity: 'user-ordinary',
                    },
                ],
                UserAttributes: { plan: 'gold' },
                EventAttributes: { tier: 'gold' },
            });
            forwarder.process({
                EventDataType: MessageType.Commerce,
                EventCategory: CommerceEventType.ProductPurchase,
                CustomFlags: {
                    'OptimizelyFullStack.EventName': 'purchaseEvent',
                },
                UserIdentities: [
                    {
                        Type: mParticle.IdentityType.Other3,
                        Identity: 'user-commerce',
                    },
                ],
                UserAttributes: { plan: 'platinum' },
                ProductAction: {
                    ProductActionType: ProductActionType.Purchase,
                    ProductList: [
                        {
                            Sku: '12345',
                            Category: 'Phones',
                            Brand: 'Brand',
                            Variant: '1',
                            Price: 100,
                            TotalAmount: 100,
                            Quantity: 1,
                        },
                    ],
                    TransactionId: 456,
                    TotalAmount: 100,
                },
            });
            forwarder.common.pendingFullStackEvents.length.should.equal(2);

            appended.length.should.equal(1);
            appended[0].onload();

            return new Promise(function(resolve) {
                setTimeout(resolve, 10);
            })
                .then(function() {
                    (typeof resolveReady).should.equal('function');
                    forwarder.onConsentChanged(null, false);
                    forwarder.common.pendingFullStackEvents.length.should.equal(
                        0
                    );
                    resolveReady({ success: true });
                    return new Promise(function(resolve) {
                        setTimeout(resolve, 10);
                    });
                })
                .then(function() {
                    tracked.length.should.equal(0);

                    forwarder.process({
                        EventDataType: MessageType.PageEvent,
                        EventName: 'queuedEvent',
                        UserIdentities: [
                            {
                                Type: mParticle.IdentityType.Other3,
                                Identity: 'user-while-disabled',
                            },
                        ],
                    });
                    tracked.length.should.equal(0);

                    forwarder.onConsentChanged(null, true);
                    forwarder.process({
                        EventDataType: MessageType.PageEvent,
                        EventName: 'queuedEvent',
                        UserIdentities: [
                            {
                                Type: mParticle.IdentityType.Other3,
                                Identity: 'user-reconsented',
                            },
                        ],
                    });
                    tracked.length.should.equal(1);
                    tracked[0].userId.should.equal('user-reconsented');
                })
                .then(cleanup, function(err) {
                    cleanup();
                    throw err;
                });
        });

        it('should clean up host global and initialize when a timed-out opaque SDK key tag returns a numeric-only datafile', function() {
            var appended = [];
            var originalFetch = window.fetch;
            var originalSetTimeout = window.setTimeout;
            var originalClearTimeout = window.clearTimeout;
            var scheduledTimers = {};
            var nextTimerId = 1;
            var hostTracks = [];
            var hostDatafile = {
                version: '4',
                projectId: '111',
                events: [{ id: 'h1', key: 'hostEvent' }],
            };

            function cleanup() {
                delete document.head.appendChild;
                delete window.optimizelySdk;
                delete window.optimizelyClientInstance;
                delete window.optimizelyDatafile;
                window.fetch = originalFetch;
                window.setTimeout = originalSetTimeout;
                window.clearTimeout = originalClearTimeout;
            }

            function runOpaqueLateCase(withHostDatafile) {
                appended = [];
                scheduledTimers = {};
                hostTracks = [];
                var opaqueTracks = [];
                delete window.optimizelyClientInstance;
                if (withHostDatafile) {
                    window.optimizelyDatafile = hostDatafile;
                } else {
                    delete window.optimizelyDatafile;
                }

                window.optimizelySdk = {
                    createInstance: function() {
                        return {
                            onReady: function() {
                                return Promise.resolve({ success: true });
                            },
                            track: function(eventKey, userId) {
                                opaqueTracks.push({
                                    eventKey: eventKey,
                                    userId: userId,
                                });
                            },
                        };
                    },
                };

                var forwarder = new mParticle.forwarder.constructor();
                forwarder.init(
                    {
                        projectId: 'opaque-sdk-key-222',
                        useFullStack: 'True',
                        userIdField: 'other3',
                    },
                    reportService.cb,
                    false,
                    null,
                    {},
                    []
                );
                appended.length.should.equal(1);
                appended[0].onload();

                return new Promise(function(resolve) {
                    originalSetTimeout(resolve, 10);
                })
                    .then(function() {
                        appended.length.should.equal(2);
                        var timerIds = Object.keys(scheduledTimers);
                        timerIds.length.should.equal(1);
                        scheduledTimers[timerIds[0]]();

                        window.optimizelyDatafile = {
                            version: '4',
                            projectId: '222',
                            events: [{ id: 'l1', key: 'lateOpaqueEvent' }],
                        };
                        appended[1].onload();

                        if (withHostDatafile) {
                            window.optimizelyDatafile.should.equal(
                                hostDatafile
                            );
                        } else {
                            Object.prototype.hasOwnProperty
                                .call(window, 'optimizelyDatafile')
                                .should.equal(false);
                        }

                        window.optimizelyClientInstance = {
                            track: function(eventKey, userId) {
                                hostTracks.push({
                                    eventKey: eventKey,
                                    userId: userId,
                                });
                            },
                        };

                        var numericForwarder = new mParticle.forwarder.constructor();
                        numericForwarder.init(
                            {
                                projectId: '222',
                                useFullStack: 'True',
                                userIdField: 'other3',
                            },
                            reportService.cb,
                            false,
                            null,
                            {},
                            []
                        );
                        numericForwarder.process({
                            EventDataType: MessageType.PageEvent,
                            EventName: 'lateOpaqueEvent',
                            DeviceId: 'dev-222',
                        });
                        hostTracks.length.should.equal(0);

                        return new Promise(function(resolve) {
                            originalSetTimeout(resolve, 10);
                        }).then(function() {
                            forwarder.process({
                                EventDataType: MessageType.PageEvent,
                                EventName: 'lateOpaqueEvent',
                                DeviceId: 'dev-opaque',
                            });
                            opaqueTracks.length.should.equal(1);
                            opaqueTracks[0].userId.should.equal('dev-opaque');
                        });
                    });
            }

            window.fetch = function() {
                return Promise.resolve({ ok: false, status: 403 });
            };
            window.setTimeout = function(fn, delay) {
                if (delay === 5000) {
                    var id = nextTimerId++;
                    scheduledTimers[id] = fn;
                    return id;
                }
                return originalSetTimeout(fn, delay);
            };
            window.clearTimeout = function(id) {
                if (Object.prototype.hasOwnProperty.call(scheduledTimers, id)) {
                    delete scheduledTimers[id];
                    return;
                }
                return originalClearTimeout(id);
            };
            document.head.appendChild = function(node) {
                appended.push(node);
                return node;
            };

            return runOpaqueLateCase(false)
                .then(function() {
                    return runOpaqueLateCase(true);
                })
                .then(cleanup, function(err) {
                    cleanup();
                    throw err;
                });
        });

        it('should preserve a host datafile written after timeout when a late tag finishes', function() {
            var appended = [];
            var originalFetch = window.fetch;
            var originalSetTimeout = window.setTimeout;
            var originalClearTimeout = window.clearTimeout;
            var scheduledTimers = {};
            var nextTimerId = 1;
            var initialHostDatafile = {
                version: '4',
                projectId: '111',
                revision: '1',
                events: [{ id: 'h1', key: 'hostEvent' }],
            };
            var updatedHostDatafile = {
                version: '4',
                projectId: '111',
                revision: '2',
                events: [{ id: 'h2', key: 'updatedHostEvent' }],
            };

            function cleanup() {
                delete document.head.appendChild;
                delete window.optimizelyDatafile;
                delete window.optimizelyClientInstance;
                window.fetch = originalFetch;
                window.setTimeout = originalSetTimeout;
                window.clearTimeout = originalClearTimeout;
            }

            function runPostTimeoutUpdateCase(withInitialHostDatafile) {
                appended = [];
                scheduledTimers = {};
                delete window.optimizelyClientInstance;
                if (withInitialHostDatafile) {
                    window.optimizelyDatafile = initialHostDatafile;
                } else {
                    delete window.optimizelyDatafile;
                }

                var forwarder = new mParticle.forwarder.constructor();
                forwarder.init(
                    {
                        projectId: '222',
                        useFullStack: 'True',
                        userIdField: 'other3',
                    },
                    reportService.cb,
                    false,
                    null,
                    {},
                    []
                );
                appended.length.should.equal(1);
                appended[0].onload();

                return new Promise(function(resolve) {
                    originalSetTimeout(resolve, 10);
                }).then(function() {
                    appended.length.should.equal(2);
                    var timerIds = Object.keys(scheduledTimers);
                    timerIds.length.should.equal(1);
                    scheduledTimers[timerIds[0]]();

                    window.optimizelyDatafile = updatedHostDatafile;

                    window.optimizelyDatafile = {
                        version: '4',
                        projectId: '222',
                        events: [{ id: 'l1', key: 'lateEvent' }],
                    };
                    appended[1].onload();

                    window.optimizelyDatafile.should.equal(updatedHostDatafile);
                });
            }

            window.fetch = function() {
                return Promise.resolve({ ok: false, status: 403 });
            };
            window.setTimeout = function(fn, delay) {
                if (delay === 5000) {
                    var id = nextTimerId++;
                    scheduledTimers[id] = fn;
                    return id;
                }
                return originalSetTimeout(fn, delay);
            };
            window.clearTimeout = function(id) {
                if (Object.prototype.hasOwnProperty.call(scheduledTimers, id)) {
                    delete scheduledTimers[id];
                    return;
                }
                return originalClearTimeout(id);
            };
            document.head.appendChild = function(node) {
                appended.push(node);
                return node;
            };

            return runPostTimeoutUpdateCase(true)
                .then(function() {
                    return runPostTimeoutUpdateCase(false);
                })
                .then(cleanup, function(err) {
                    cleanup();
                    throw err;
                });
        });

        it('should log a verbose message when a preloaded host client is skipped for an unverified project match', function() {
            var appended = [];
            var originalFetch = window.fetch;
            var hadClient = Object.prototype.hasOwnProperty.call(
                window,
                'optimizelyClientInstance'
            );
            var originalClient = window.optimizelyClientInstance;
            var hadDatafile = Object.prototype.hasOwnProperty.call(
                window,
                'optimizelyDatafile'
            );
            var originalDatafile = window.optimizelyDatafile;
            var verboseLogs = [];
            var matchedLogs = [];

            window.optimizelyClientInstance = {
                track: function() {},
            };
            window.optimizelyDatafile = {
                projectId: '111',
                events: [{ key: 'purchase' }],
            };
            window.fetch = function() {
                return Promise.resolve({ ok: false, status: 403 });
            };
            document.head.appendChild = function(node) {
                appended.push(node);
                return node;
            };

            try {
                var unmatchedForwarder = new mParticle.forwarder.constructor();
                unmatchedForwarder.logger = {
                    verbose: function(msg) {
                        verboseLogs.push(msg);
                    },
                };
                unmatchedForwarder.init(
                    {
                        projectId: 'opaque-sdk-key-222',
                        useFullStack: 'True',
                        userIdField: 'other3',
                    },
                    reportService.cb,
                    false,
                    null,
                    {},
                    []
                );

                verboseLogs.length.should.equal(1);
                verboseLogs[0].should.containEql(
                    'skipping preloaded window.optimizelyClientInstance'
                );
                appended.length.should.equal(1);
                appended[0].onerror();

                verboseLogs.length.should.equal(2);
                verboseLogs[1].should.containEql(
                    'Full Stack initialization failed'
                );

                var matchedForwarder = new mParticle.forwarder.constructor();
                matchedForwarder.logger = {
                    verbose: function(msg) {
                        matchedLogs.push(msg);
                    },
                };
                matchedForwarder.init(
                    {
                        projectId: '111',
                        useFullStack: 'True',
                        userIdField: 'other3',
                    },
                    reportService.cb,
                    false,
                    null,
                    {},
                    []
                );
                matchedLogs.length.should.equal(0);

                var throwingForwarder = new mParticle.forwarder.constructor();
                throwingForwarder.logger = {
                    verbose: function() {
                        throw new Error('logger failure');
                    },
                };
                throwingForwarder.init(
                    {
                        projectId: 'opaque-sdk-key-333',
                        useFullStack: 'True',
                        userIdField: 'other3',
                    },
                    reportService.cb,
                    false,
                    null,
                    {},
                    []
                );
                appended.length.should.equal(2);
            } finally {
                delete document.head.appendChild;
                window.fetch = originalFetch;
                if (hadClient) {
                    window.optimizelyClientInstance = originalClient;
                } else {
                    delete window.optimizelyClientInstance;
                }
                if (hadDatafile) {
                    window.optimizelyDatafile = originalDatafile;
                } else {
                    delete window.optimizelyDatafile;
                }
            }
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
            return Promise.all([
                loadDistFile(/\/dist\/OptimizelyKit\.common\.js$/),
                loadDistFile(/\/dist\/OptimizelyKit\.iife\.js$/),
            ]).then(function(sources) {
                var kit = { exports: {} };
                new Function('module', 'exports', 'window', sources[0])(
                    kit,
                    kit.exports,
                    {}
                );
                (typeof kit.exports.register).should.be.equal('function');
                (typeof kit.exports.default.register).should.be.equal('function');
                var globalWithoutMParticle = new Function(
                    'window',
                    sources[1] + '\nreturn OptimizelyKit;'
                )({});
                (typeof globalWithoutMParticle.register).should.be.equal(
                    'function'
                );
                var registered = [];
                var mockWindow = {
                    mParticle: {
                        addForwarder: function(forwarder) {
                            registered.push(forwarder);
                        },
                    },
                };
                var global = new Function(
                    'window',
                    sources[1] + '\nreturn OptimizelyKit;'
                )(mockWindow);
                (typeof global.register).should.be.equal('function');
                registered.length.should.be.equal(1);
                registered[0].name.should.be.equal('Optimizely');
                Object.prototype.hasOwnProperty
                    .call(registered[0], 'constructor')
                    .should.be.equal(true);
                (typeof registered[0].constructor).should.be.equal('function');
                (typeof registered[0].getId).should.be.equal('function');
                registered[0].getId().should.be.equal(54);
            });
        });
    });
});
