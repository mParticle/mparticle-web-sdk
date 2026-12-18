// If we are testing this in a node environemnt, we load the common.js Braze kit

var brazeInstance, packageVersion;
if (typeof require !== 'undefined') {
    packageVersion = require('../package.json').version;
    brazeInstance = require('../dist/BrazeKit.common').default;
} else {
    brazeInstance = mpBrazeKitV5.default;
    packageVersion = brazeInstance.getVersion();
}

describe('Braze Forwarder', function() {
    var MessageType = {
            SessionStart: 1,
            SessionEnd: 2,
            PageView: 3,
            PageEvent: 4,
            CrashReport: 5,
            OptOut: 6,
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
            getName: function() {
                return 'blahblah';
            },
        },
        CommerceEventType = mParticle.CommerceEventType,
        IdentityType = {
            Other: 0,
            CustomerId: 1,
            Facebook: 2,
            Twitter: 3,
            Google: 4,
            Microsoft: 5,
            Yahoo: 6,
            Email: 7,
            FacebookCustomAudienceId: 9,
            Other2: 10,
            Other3: 11,
            Other4: 12,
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
        MockDisplay = function() {
            var self = this;
        },
        MockBrazeUser = function() {
            var self = this;

            this.lastName = null;
            this.firstName = null;
            this.emailSet = null;
            this.genderSet = null;
            this.countrySet = null;
            this.homeCity = null;
            this.emailSubscribe = false;
            this.pushSubscribe = false;
            this.phoneSet = null;
            this.imageUrl = null;
            this.yearOfBirth = null;
            this.monthOfBirth = null;
            this.dayOfBirth = null;
            this.customAttributes = {};
            this.subscriptionGroup = {};

            this.customAttributeSet = false;

            this.setLastName = function(name) {
                self.lastName = name;
            };

            this.setFirstName = function(name) {
                self.firstName = name;
            };

            this.setEmail = function(email) {
                self.emailSet = email;
            };

            this.setGender = function(gender) {
                self.genderSet = gender;
            };

            this.setCountry = function(country) {
                self.countrySet = country;
            };

            this.setHomeCity = function(homeCity) {
                self.homeCity = homeCity;
            };

            this.setEmailNotificationSubscriptionType = function(
                subscriptionType
            ) {
                self.emailSubscribe = subscriptionType;
            };

            this.setPushNotificationSubscriptionType = function(
                subscriptionType
            ) {
                self.pushSubscribe = subscriptionType;
            };

            this.setPhoneNumber = function(number) {
                self.phoneSet = number;
            };

            this.setAvatarImageUrl = function(url) {
                self.imageUrl = url;
            };

            this.setDateOfBirth = function(year, month, day) {
                self.yearOfBirth = year;
                self.monthOfBirth = month;
                self.dayOfBirth = day;
            };

            this.setCustomUserAttribute = function(key, value) {
                self.customAttributeSet = true;
                self.customAttributes[key] = value;
            };

            this.addToSubscriptionGroup = function(key) {
                self.subscriptionGroup[key] = true;
            }

            this.removeFromSubscriptionGroup = function(key) {
                self.subscriptionGroup[key] = false;
            }
        },
        MockBraze = function() {
            var self = this;

            this.logCustomEventCalled = false;
            this.logPurchaseEventCalled = false;
            this.initializeCalled = false;
            this.openSessionCalled = false;
            this.inAppMessageRefreshCalled = false;
            this.subscribeToNewInAppMessagesCalled = false;
            this.loggedEvents = [];
            this.logCustomEventName = null;
            this.logPurchaseName = null;
            this.apiKey = null;
            this.baseUrl = null;
            this.userId = null;
            this.doNotLoadFontAwesome = null;
            this.metadata = null;
            this.subscribeToInAppMessageCalled = false;
            this.eventProperties = [];
            this.purchaseEventProperties = [];
            this.logEcommerceEventCalled = false;
            this.loggedEcommerceEvents = [];

            this.user = new MockBrazeUser();
            this.display = new MockDisplay();
            this.addSdkMetadata = function(metadata) {
                self.metadata = metadata;
            };

            this.subscribeToInAppMessage = function() {
                self.subscribeToInAppMessageCalled = true;
            };

            this.initialize = function(apiKey, options) {
                self.options = options;
                self.initializeCalled = true;
                self.apiKey = apiKey;
                self.baseUrl = options.baseUrl || null;
                self.doNotLoadFontAwesome = options.doNotLoadFontAwesome;
                self.parsedSubscriptionGroupMapping = {};
                return true;
            };

            this.openSession = function(func) {
                self.openSessionCalled = true;
            };

            this.changeUser = function(id) {
                self.userId = id;
            };

            this.subscribeToNewInAppMessages = function() {
                self.subscribeToNewInAppMessagesCalled = true;
            };

            this.getUser = function() {
                return self.user;
            };

            this.logCustomEvent = function(name, eventProperties) {
                self.logCustomEventCalled = true;
                self.loggedEvents.push({
                    name: name,
                    eventProperties: eventProperties,
                });

                // Return true to indicate event should be reported
                return true;
            };

            this.logPurchase = function(
                sku,
                price,
                currencyType,
                quantity,
                attributes
            ) {
                self.logPurchaseName = sku;
                self.logPurchaseEventCalled = true;
                self.purchaseEventProperties.push([
                    sku,
                    price,
                    quantity,
                    attributes,
                ]);

                // Return true to indicate event should be reported
                return true;
            };

            this.logEcommerceEvent = function(event) {
                self.logEcommerceEventCalled = true;
                self.loggedEcommerceEvents.push(event);

                // Return true to indicate event should be reported
                return true;
            };
        },
        ReportingService = function() {
            var self = this;

            this.id = null;
            this.event = null;

            this.cb = function(forwarder, event) {
                self.id = forwarder.id;
                self.event = event;
            };

            this.reset = function() {
                self.id = null;
                self.event = null;
            };
        },
        reportService = new ReportingService();
        mParticle.Identity = {
            getCurrentUser: function () {
                return {
                    getMPID: function () {
                        return 'MPID123';
                    },
                    getUserIdentities: function () {
                        return {
                            userIdentities: {
                                customerid: 'abc',
                                email: 'email@gmail.com',
                            },
                        };
                    },
                    getConsentState: function() {
                        return {
                            getGDPRConsentState: function() {
                                return {
                                    'test purpose': {
                                        Consented: false,
                                        Timestamp: 1,
                                        Document: 'some_consent',
                                    },
                                    'test 2': {
                                        Consented: false,
                                        Timestamp: 1,
                                        Document: 'test_consent',
                                    },
                                };
                            },
                        };
                    },
                };
            },
        };
    before(function() {
        // expandCommerceEvent is tightly coupled to mParticle being loaded
        // as well as having a few parameters on the Store.
        mParticle.init('test-key');
        mParticle.getInstance()._Store.sessionId = 'foo-session-id';
        mParticle.getInstance()._Store.dateLastEventSent = new Date();
    });

    beforeEach(function() {
        reportService.reset();
        window.braze = new MockBraze();

        mParticle.forwarder.init(
            {
                apiKey: '123456',
            },
            reportService.cb,
            true,
            null,
            {
                gender: 'm',
            },
            [
                {
                    Identity: 'testUser',
                    Type: IdentityType.CustomerId,
                },
            ],
            '1.1',
            'My App'
        );
    });

    it('should initialize with apiKey and mp metadata', function() {
        window.braze.should.have.property('apiKey', '123456');
        window.braze.should.have.property('metadata', ['mp']);
    });

    it('should have a property of suffix', function() {
        window.mParticle.forwarder.should.have.property('suffix', 'v6');
    });

    it('should expose its package version', function() {
        brazeInstance.getVersion().should.equal(packageVersion);
    });

    it('should register a forwarder with version number onto a config', function() {
        var config = {};
        brazeInstance.register(config);
        config.should.have.property('kits');
        config.kits.should.have.property('Appboy-v6');
    });

    it('should open a new session and refresh in app messages upon initialization', function() {
        window.braze.should.have.property('initializeCalled', true);
        window.braze.should.have.property('openSessionCalled', true);
        window.braze.should.have.property(
            'subscribeToInAppMessageCalled',
            true
        );
    });

    it('should log event', function() {
        mParticle.forwarder.process({
            EventName: 'Test Event',
            EventDataType: MessageType.PageEvent,
        });
        window.braze.should.have.property('logCustomEventCalled', true);
        const loggedEvent = window.braze.loggedEvents[0];
        loggedEvent.should.have.property('name', 'Test Event');

        reportService.event.should.have.property('EventName', 'Test Event');
    });

    it('should log an event with properties', function() {
        mParticle.forwarder.process({
            EventName: 'Test Event with attributes',
            EventDataType: MessageType.PageEvent,
            EventAttributes: {
                dog: 'rex',
            },
        });
        window.braze.should.have.property('logCustomEventCalled', true);

        const loggedEvent = window.braze.loggedEvents[0];

        const expectedEvent = {
            name: 'Test Event with attributes',
            eventProperties: {
                dog: 'rex',
            },
        };

        loggedEvent.should.eql(expectedEvent);
    });

    it('should sanitize event names and property keys/values', function() {
        mParticle.forwarder.process({
            EventName: '$$$$Test Event with attributes$',
            EventDataType: MessageType.PageEvent,
            EventAttributes: {
                $dog: '$$rex$',
            },
        });
        window.braze.should.have.property('logCustomEventCalled', true);
        const loggedEvent = window.braze.loggedEvents[0];

        const expectedEvent = {
            name: 'Test Event with attributes$',
            eventProperties: {
                dog: 'rex$',
            },
        };

        loggedEvent.should.eql(expectedEvent);
    });

    it('should not set if properties are invalid', function() {
        mParticle.forwarder.process({
            EventName: '$$$$Test Event with attributes$',
            EventDataType: MessageType.PageEvent,
            EventAttributes: 5,
        });
        window.braze.should.have.property('logCustomEventCalled', false);
    });

    it('should log a purchase event', function() {
        mParticle.forwarder.process({
            EventName: 'Test Purchase Event',
            EventDataType: MessageType.Commerce,
            EventCategory: CommerceEventType.ProductPurchase,
            CurrencyCode: 'USD',
            ProductAction: {
                TransactionId: 1234,
                TotalAmount: 50,
                ProductList: [
                    {
                        Price: '50',
                        Name: 'Product Name',
                        TotalAmount: 50,
                        Quantity: 1,
                        Attributes: {
                            attribute: 'whatever',
                        },
                        Sku: 12345,
                    },
                ],
            },
        });
        window.braze.should.have.property('logPurchaseEventCalled', true);
        window.braze.should.have.property('logPurchaseName', 'Product Name');
        window.braze.purchaseEventProperties.should.have.lengthOf(1);
        window.braze.purchaseEventProperties[0][0].should.equal('Product Name');
        window.braze.purchaseEventProperties[0][1].should.equal(50);
        window.braze.purchaseEventProperties[0][2].should.equal(1);
        window.braze.purchaseEventProperties[0][3]['attribute'].should.equal(
            'whatever'
        );

        window.braze.purchaseEventProperties[0][3]['Sku'].should.equal(12345);
        reportService.event.should.have.property(
            'EventName',
            'Test Purchase Event'
        );
    });

    it('should log a purchase event with a transaction id', function() {
        mParticle.forwarder.process({
            EventName: 'Test Purchase Event',
            EventDataType: MessageType.Commerce,
            EventCategory: CommerceEventType.ProductPurchase,
            CurrencyCode: 'USD',
            ProductAction: {
                TransactionId: 'foo-purchase-transaction-id',
                TotalAmount: 50,
                ProductList: [
                    {
                        Price: '50',
                        Name: 'Product Name',
                        TotalAmount: 50,
                        Quantity: 1,
                        Attributes: { attribute: 'whatever' },
                        Sku: 12345,
                    },
                ],
            },
        });
        window.braze.should.have.property('logPurchaseEventCalled', true);
        window.braze.should.have.property('logPurchaseName', 'Product Name');
        window.braze.purchaseEventProperties.should.have.lengthOf(1);
        window.braze.purchaseEventProperties[0][0].should.equal('Product Name');
        window.braze.purchaseEventProperties[0][1].should.equal(50);
        window.braze.purchaseEventProperties[0][2].should.equal(1);
        window.braze.purchaseEventProperties[0][3]['attribute'].should.equal(
            'whatever'
        );
        window.braze.purchaseEventProperties[0][3]['Sku'].should.equal(12345);
        window.braze.purchaseEventProperties[0][3][
            'Transaction Id'
        ].should.equal('foo-purchase-transaction-id');
        reportService.event.should.have.property(
            'EventName',
            'Test Purchase Event'
        );
    });

    it('should log a non-purchase commerce event with a transaction id', function() {
        mParticle.forwarder.process({
            EventName: 'eCommerce - add_to_cart - Item',
            EventDataType: MessageType.Commerce,
            EventCategory: CommerceEventType.ProductAddToCart, // 10
            CurrencyCode: 'USD',
            ProductAction: {
                ProductActionType: ProductActionType.AddToCart, // 1
                TransactionId: 'foo-add-to-cart-transaction-id',
                TotalAmount: 50,
                ProductList: [
                    {
                        Price: '50',
                        Name: 'Product Name',
                        TotalAmount: 50,
                        Quantity: 1,
                        Attributes: { attribute: 'whatever' },
                        Sku: 12345,
                    },
                ],
            },
        });
        window.braze.should.have.property('logCustomEventCalled', true);
        const loggedEvent = window.braze.loggedEvents[0];

        var expectedEvent = {
            name: 'eCommerce - add_to_cart - Item',
            eventProperties: {
                attribute: 'whatever',
                'Transaction Id': 'foo-add-to-cart-transaction-id',
                'Total Amount': 50,
                Name: 'Product Name',
                Id: 12345,
                'Item Price': '50',
                Quantity: 1,
                'Total Product Amount': 50,
            },
        };
        reportService.event.should.have.property(
            'EventName',
            'eCommerce - add_to_cart - Item'
        );

        loggedEvent.should.eql(expectedEvent);
    });

    it('should log a purchase event without attributes', function() {
        mParticle.forwarder.process({
            EventName: 'Test Purchase Event',
            EventDataType: MessageType.Commerce,
            EventCategory: CommerceEventType.ProductPurchase,
            CurrencyCode: 'USD',
            ProductAction: {
                TransactionId: 1234,
                TotalAmount: 50,
                ProductList: [
                    {
                        Price: '50',
                        Name: 'Product Name',
                        TotalAmount: 50,
                        Quantity: 1,
                        Sku: 12345,
                    },
                ],
            },
        });
        window.braze.should.have.property('logPurchaseEventCalled', true);
        window.braze.should.have.property('logPurchaseName', 'Product Name');
        window.braze.purchaseEventProperties.should.have.lengthOf(1);
        window.braze.purchaseEventProperties[0][0].should.equal('Product Name');
        window.braze.purchaseEventProperties[0][1].should.equal(50);
        window.braze.purchaseEventProperties[0][2].should.equal(1);
        window.braze.purchaseEventProperties[0][3].should.not.have.properties(
            'attribute'
        );
        window.braze.purchaseEventProperties[0][3][
            'Transaction Id'
        ].should.equal(1234);
    });

    it('should log a purchase event with empty attributes', function() {
        mParticle.forwarder.process({
            EventName: 'Test Purchase Event',
            EventDataType: MessageType.Commerce,
            EventCategory: CommerceEventType.ProductPurchase,
            CurrencyCode: 'USD',
            ProductAction: {
                TransactionId: 1234,
                TotalAmount: 50,
                ProductList: [
                    {
                        Price: '50',
                        Name: 'Product Name',
                        TotalAmount: 50,
                        Quantity: 1,
                        Attributes: {},
                        Sku: 12345,
                    },
                ],
            },
        });
        window.braze.should.have.property('logPurchaseEventCalled', true);
        window.braze.should.have.property('logPurchaseName', 'Product Name');
        window.braze.purchaseEventProperties.should.have.lengthOf(1);
        window.braze.purchaseEventProperties[0][0].should.equal('Product Name');
        window.braze.purchaseEventProperties[0][1].should.equal(50);
        window.braze.purchaseEventProperties[0][2].should.equal(1);
        window.braze.purchaseEventProperties[0][3].should.not.have.properties(
            'attribute'
        );
        window.braze.purchaseEventProperties[0][3][
            'Transaction Id'
        ].should.equal(1234);
    });

    it('should log a custom event for non-purchase commerce events', function() {
        mParticle.forwarder.process({
            EventName: 'eCommerce - add_to_cart - Item',
            EventDataType: MessageType.Commerce,
            EventCategory: CommerceEventType.ProductAddToCart, // 10
            CurrencyCode: 'USD',
            ProductAction: {
                ProductActionType: ProductActionType.AddToCart, // 1
                TransactionId: 'foo-add-to-cart-transaction-id',
                TotalAmount: 50,
                ProductList: [
                    {
                        Price: '50',
                        Name: 'Product Name',
                        TotalAmount: 50,
                        Quantity: 1,
                        Attributes: { attribute: 'whatever' },
                        Sku: 12345,
                    },
                ],
            },
        });

        window.braze.should.have.property('logCustomEventCalled', true);

        const loggedEvent = window.braze.loggedEvents[0];

        const expectedAddToCartEvent = {
            name: 'eCommerce - add_to_cart - Item',
            eventProperties: {
                attribute: 'whatever',
                'Transaction Id': 'foo-add-to-cart-transaction-id',
                'Total Amount': 50,
                Name: 'Product Name',
                Id: 12345,
                'Item Price': '50',
                Quantity: 1,
                'Total Product Amount': 50,
            },
        };
        loggedEvent.should.eql(expectedAddToCartEvent);
        reportService.event.should.have.property(
            'EventName',
            'eCommerce - add_to_cart - Item'
        );
    });

    it('should log a page view when forwardScreenViews is true, and not log when forwarder setting is false', function() {
        mParticle.forwarder.init(
            {
                apiKey: '123456',
                forwardScreenViews: 'False',
            },
            reportService.cb,
            true,
            null,
            {
                gender: 'm',
            },
            [
                {
                    Identity: 'testUser',
                    Type: IdentityType.CustomerId,
                },
            ],
            '1.1',
            'My App'
        );

        mParticle.forwarder.process({
            EventName: 'Test Log Page View',
            EventDataType: MessageType.PageView,
            EventCategory: EventType.Navigation,
            EventAttributes: { $$$attri$bute: '$$$$what$ever' },
        });

        window.braze.should.have.property('logCustomEventCalled', false);

        window.braze = new MockBraze();
        mParticle.forwarder.init(
            {
                apiKey: '123456',
                setEventNameForPageView: 'True',
                forwardScreenViews: 'True',
            },
            reportService.cb,
            true,
            null,
            {
                gender: 'm',
            },
            [
                {
                    Identity: 'testUser',
                    Type: IdentityType.CustomerId,
                },
            ],
            '1.1',
            'My App'
        );

        mParticle.forwarder.process({
            EventName: 'Test Log Page View',
            EventDataType: MessageType.PageView,
            EventCategory: EventType.Navigation,
            EventAttributes: { $$$attri$bute: '$$$$what$ever' },
        });

        const expectedEvent = {
            name: 'Test Log Page View',
            eventProperties: {
                attri$bute: 'what$ever',
                hostname: window.location.hostname,
                title: '',
            },
        };

        if (typeof require === 'undefined') {
            expectedEvent.eventProperties.title = 'Mocha Tests';
        }

        window.braze.should.have.property('logCustomEventCalled', true);

        var loggedEvent = window.braze.loggedEvents[0];
        loggedEvent.should.eql(expectedEvent);

        reportService.event.should.have.property(
            'EventName',
            'Test Log Page View'
        );
    });

    it('should log a purchase event with SKU in place of product name if forwardSkuAsProductName is true', function() {
        mParticle.forwarder.init(
            {
                apiKey: '123456',
                forwardSkuAsProductName: 'True',
            },
            reportService.cb,
            true,
            null
        );

        mParticle.forwarder.process({
            EventName: 'Test Purchase Event',
            EventDataType: MessageType.Commerce,
            EventCategory: CommerceEventType.ProductPurchase,
            CurrencyCode: 'USD',
            ProductAction: {
                TransactionId: 1234,
                TotalAmount: 50,
                ProductList: [
                    {
                        Price: '50',
                        Name: '$Product $Name',
                        TotalAmount: 50,
                        Quantity: 1,
                        Attributes: { $$$attri$bute: '$$$$what$ever' },
                        Sku: '12345',
                    },
                ],
            },
        });

        window.braze.should.have.property('logPurchaseEventCalled', true);
        window.braze.should.have.property('logPurchaseName', '12345');
    });

    it('should log a purchase event with SKU in place of product name if forwardSkuAsProductName and bundleCommerceEventData are true', function() {
        mParticle.forwarder.init(
            {
                apiKey: '123456',
                forwardSkuAsProductName: 'True',
                bundleCommerceEventData: 'True',
            },
            reportService.cb,
            true,
            null
        );

        mParticle.forwarder.process({
            EventName: 'Test Purchase Event',
            EventAttributes: {},
            EventDataType: MessageType.Commerce,
            EventCategory: CommerceEventType.ProductPurchase,
            CurrencyCode: 'USD',
            ProductAction: {
                TransactionId: 1234,
                TotalAmount: 50,
                ProductList: [
                    {
                        Price: '50',
                        Name: '$Product $Name',
                        TotalAmount: 50,
                        Quantity: 1,
                        Attributes: { $$$attri$bute: '$$$$what$ever' },
                        Sku: '12345',
                    },
                    {
                        Price: '50',
                        Name: 'Another $Product $Name',
                        TotalAmount: 50,
                        Quantity: 1,
                        Attributes: { $$$attri$bute: '$$$$what$ever2' },
                        Sku: '2345',
                    },
                ],
            },
        });

        window.braze.should.have.property('logPurchaseEventCalled', true);
        braze.purchaseEventProperties[0][3].products[0].Name.should.equal(
            '12345'
        );
        braze.purchaseEventProperties[0][3].products[1].Name.should.equal(
            '2345'
        );
    });

    it('should log a page view with the page name if sendEventNameForPageView is true', function() {
        mParticle.forwarder.init(
            {
                apiKey: '123456',
                forwardScreenViews: 'True',
                setEventNameForPageView: 'True',
            },
            reportService.cb,
            true,
            null
        );

        mParticle.forwarder.process({
            EventName: 'Test Log Page View',
            EventDataType: MessageType.PageView,
            EventCategory: EventType.Navigation,
            EventAttributes: { $$$attri$bute: '$$$$what$ever' },
        });

        const loggedEvent = window.braze.loggedEvents[0];

        const expectedEvent1 = {
            name: 'Test Log Page View',
            eventProperties: {
                attri$bute: 'what$ever',
                hostname: window.location.hostname,
                title: '',
            },
        };

        if (typeof require === 'undefined') {
            expectedEvent1.eventProperties.title = 'Mocha Tests';
        }

        window.braze.should.have.property('logCustomEventCalled', true);

        loggedEvent.should.eql(expectedEvent1);

        reportService.event.should.have.property(
            'EventName',
            'Test Log Page View'
        );

        mParticle.forwarder.init(
            {
                apiKey: '123456',
                forwardScreenViews: 'True',
                setEventNameForPageView: 'False',
            },
            reportService.cb,
            true,
            null
        );

        mParticle.forwarder.process({
            EventName: 'Test Log Page View',
            EventDataType: MessageType.PageView,
            EventCategory: EventType.Navigation,
            EventAttributes: { $$$attri$bute: '$$$$what$ever' },
        });

        window.braze.should.have.property('logCustomEventCalled', true);

        const expectedEvent2 = {
            name: window.location.pathname,
            eventProperties: {
                attri$bute: 'what$ever',
                hostname: window.location.hostname,
                title: '',
            },
        };

        if (typeof require === 'undefined') {
            expectedEvent2.eventProperties.title = 'Mocha Tests';
        }

        var loggedEvent2 = window.braze.loggedEvents[1];

        loggedEvent2.should.eql(expectedEvent2);

        reportService.event.should.have.property(
            'EventName',
            'Test Log Page View'
        );
    });

    it('should sanitize purchase event and properties', function() {
        mParticle.forwarder.process({
            EventName: 'Test Purchase Event',
            EventDataType: MessageType.Commerce,
            EventCategory: CommerceEventType.ProductPurchase,
            CurrencyCode: 'USD',
            ProductAction: {
                TransactionId: 1234,
                TotalAmount: 50,
                ProductList: [
                    {
                        Price: '50',
                        Name: '$Product $Name',
                        TotalAmount: 50,
                        Quantity: 1,
                        Attributes: { $$$attri$bute: '$$$$what$ever' },
                        Sku: 12345,
                    },
                ],
            },
        });
        window.braze.should.have.property('logPurchaseEventCalled', true);
        window.braze.purchaseEventProperties.should.have.lengthOf(1);
        window.braze.purchaseEventProperties[0][0].should.equal(
            'Product $Name'
        );
        window.braze.purchaseEventProperties[0][1].should.equal(50);
        window.braze.purchaseEventProperties[0][2].should.equal(1);
        window.braze.purchaseEventProperties[0][3]['attri$bute'].should.equal(
            'what$ever'
        );
        window.braze.purchaseEventProperties[0][3]['Sku'].should.equal(12345);
    });

    it('should not log non-purchase or non-pageEvent Events', function() {
        mParticle.forwarder.process({
            EventName: 'Non-Event',
            EventDataType: MessageType.PageView,
        });
        window.braze.should.have.property('logPurchaseEventCalled', false);
    });

    it('should only change user identity and set the user email', function() {
        // version 1 should use setUserIdentity
        mParticle.getVersion = function() {
            return '1.1.1';
        };
        mParticle.forwarder.setUserIdentity(
            '123',
            window.mParticle.IdentityType.CustomerId
        );
        mParticle.forwarder.setUserIdentity(
            'blah@gmail.com',
            window.mParticle.IdentityType.Email
        );
        mParticle.forwarder.setUserIdentity(
            'Mr. Blah facebook id',
            window.mParticle.IdentityType.Facebook
        );
        window.braze.userId.should.equal('123');
        window.braze.getUser().emailSet.should.equal('blah@gmail.com');

        delete mParticle.getVersion;
    });

    it('should not use forwarder.setUserIdentity on version 2', function() {
        mParticle.getVersion = function() {
            return '2.0.0';
        };
        mParticle.forwarder.setUserIdentity(
            '123',
            window.mParticle.IdentityType.CustomerId
        );
        mParticle.forwarder.setUserIdentity(
            'blah@gmail.com',
            window.mParticle.IdentityType.Email
        );
        mParticle.forwarder.setUserIdentity(
            'Mr. Blah facebook id',
            window.mParticle.IdentityType.Facebook
        );

        (window.braze.userId === null).should.equal(true);
        (window.braze.getUser().emailSet === null).should.equal(true);

        delete mParticle.getVersion;
    });

    it('should set an identity on the user upon kit initialization when userIdentificationType is email', function() {
        mParticle.forwarder.init({
            apiKey: '123456',
            userIdentificationType: 'Email',
        });

        window.braze.userId.should.equal('email@gmail.com');
        window.braze.getUser().emailSet.should.equal('email@gmail.com');
    });

    it('should not attempt to set an identity on braze if the userIdentificationType does not exist on the customer', function() {
        mParticle.forwarder.init({
            apiKey: '123456',
            userIdentificationType: 'other2',
        });

        Should(window.braze.userId).equal(null);
    });

    it('should set main braze user identity from userIdentificationType ', function() {
        mParticle.forwarder.init({
            apiKey: '123456',
            userIdentificationType: 'Email',
        });
        var user = {
            getUserIdentities: function() {
                return {
                    userIdentities: {
                        customerid: 'abc123',
                        email: 'test@test.com',
                        facebook: 'fbID1',
                    },
                };
            },
            getMPID: function() {
                return 'MPID123';
            },
        };

        mParticle.forwarder.onUserIdentified(user);
        window.braze.userId.should.equal('test@test.com');
        window.braze.getUser().emailSet.should.equal('test@test.com');

        mParticle.forwarder.init({
            apiKey: '123456',
            userIdentificationType: 'MPID',
        });

        mParticle.forwarder.onUserIdentified(user);
        window.braze.userId.should.equal('MPID123');

        mParticle.forwarder.init({
            apiKey: '123456',
            userIdentificationType: 'Facebook',
        });

        mParticle.forwarder.onUserIdentified(user);
        window.braze.userId.should.equal('fbID1');
    });

    it('it should set default user attributes', function() {
        mParticle.forwarder.setUserAttribute('first_name', 'John');
        mParticle.forwarder.setUserAttribute('last_name', 'Doe');
        mParticle.forwarder.setUserAttribute('email', 'test@gmail.com');
        mParticle.forwarder.setUserAttribute('push_subscribe', 'opted_in');
        mParticle.forwarder.setUserAttribute('gender', 'm');
        mParticle.forwarder.setUserAttribute('dob', new Date(1991, 11, 17));
        mParticle.forwarder.setUserAttribute('phone', '1234567890');
        mParticle.forwarder.setUserAttribute('country', 'USA');
        mParticle.forwarder.setUserAttribute('home_city', 'NYC');
        window.braze.getUser().genderSet.should.equal('m');
        window.braze.getUser().firstName.should.equal('John');
        window.braze.getUser().lastName.should.equal('Doe');
        window.braze.getUser().emailSet.should.equal('test@gmail.com');
        window.braze.getUser().pushSubscribe.should.equal('opted_in');
        window.braze.getUser().yearOfBirth.should.equal(1991);
        window.braze.getUser().dayOfBirth.should.equal(17);
        window.braze.getUser().monthOfBirth.should.equal(12);
        window.braze.getUser().phoneSet.should.equal('1234567890');
        window.braze.getUser().countrySet.should.equal('USA');
        window.braze.getUser().homeCity.should.equal('NYC');
    });

    it('it should set default user attributes using newer mParticle reserved attributes', function() {
        mParticle.forwarder.setUserAttribute('$FirstName', 'Jane');
        mParticle.forwarder.setUserAttribute('$LastName', 'Smith');
        mParticle.forwarder.setUserAttribute('Email', 'test2@gmail.com');
        mParticle.forwarder.setUserAttribute('$Gender', 'f');
        mParticle.forwarder.setUserAttribute('$Age', 10);
        mParticle.forwarder.setUserAttribute('$Mobile', '1234567890');
        mParticle.forwarder.setUserAttribute('$Country', 'USA');
        mParticle.forwarder.setUserAttribute('$City', 'NYC');

        window.braze.getUser().genderSet.should.equal('f');
        window.braze.getUser().firstName.should.equal('Jane');
        window.braze.getUser().lastName.should.equal('Smith');
        window.braze.getUser().emailSet.should.equal('test2@gmail.com');

        // We support $Age as a reserved attribute for Braze. However, since
        // Braze's API expects a year from us, the expected value changes with
        // the current year: new Date().getFullYear() - 10.
        window.braze.getUser().yearOfBirth.should.equal(new Date().getFullYear() - 10);
        window.braze.getUser().dayOfBirth.should.equal(1);
        window.braze.getUser().monthOfBirth.should.equal(1);
        window.braze.getUser().phoneSet.should.equal('1234567890');
        window.braze.getUser().countrySet.should.equal('USA');
        window.braze.getUser().homeCity.should.equal('NYC');
    });

    it('it should not set invalid attributes on reserved attributes', function() {
        // age must be a number so yearofBirth is not set
        mParticle.forwarder.setUserAttribute('$Age', '10');
        (window.braze.getUser().yearOfBirth === null).should.equal(true);

        // dob must be a date value so yearofBirth is not set
        mParticle.forwarder.setUserAttribute('dob', '1/1/2019');
        (window.braze.getUser().yearOfBirth === null).should.equal(true);
    });

    it('decodeSubscriptionGroupMappings should return parsed subscriptionGroupIds map when proper setting is given', function () {
        // sample subscriptionGroupMapping from config
        var subscriptionGroupMapping = '[{&quot;jsmap&quot;:null,&quot;map&quot;:&quot;subscriptionGroupTest1&quot;,&quot;maptype&quot;:&quot;UserAttributeClass.Name&quot;,&quot;value&quot;:&quot;00000000-0000-0000-0000-000000000000&quot;},{&quot;jsmap&quot;:null,&quot;map&quot;:&quot;subscriptionGroupTest2&quot;,&quot;maptype&quot;:&quot;UserAttributeClass.Name&quot;,&quot;value&quot;:&quot;00000000-0000-0000-0000-000000000001&quot;}]';

        // get the decoded mapped subscriptionGroup
        var parsedSubscriptionGroupMapping = mParticle.forwarder.decodeSubscriptionGroupMappings(subscriptionGroupMapping);
        var expectedResult = {
            'subscriptionGroupTest1': '00000000-0000-0000-0000-000000000000',
            'subscriptionGroupTest2': '00000000-0000-0000-0000-000000000001',
        };

        parsedSubscriptionGroupMapping.should.deepEqual(expectedResult);
    });

    it('should set subscription group for mapped attributes when value is true with type boolean', function() {
        // sample subscriptionGroupMapping from config
        var subscriptionGroupMapping = '[{&quot;jsmap&quot;:null,&quot;map&quot;:&quot;subscriptionGroupTest1&quot;,&quot;maptype&quot;:&quot;UserAttributeClass.Name&quot;,&quot;value&quot;:&quot;00000000-0000-0000-0000-000000000000&quot;},{&quot;jsmap&quot;:null,&quot;map&quot;:&quot;subscriptionGroupTest2&quot;,&quot;maptype&quot;:&quot;UserAttributeClass.Name&quot;,&quot;value&quot;:&quot;00000000-0000-0000-0000-000000000001&quot;}]';

        // initialize Braze kit with subscriptionGroupMappings
        mParticle.forwarder.init(
            {
                apiKey: '123456',
                subscriptionGroupMapping: subscriptionGroupMapping,
            },
            reportService.cb,
            true,
            null
        );

        // get the decoded mapped subscriptionGroup
        var parsedSubscriptionGroupMapping = mParticle.forwarder.decodeSubscriptionGroupMappings(subscriptionGroupMapping);

        // set attribute subscriptionGroupTest1 with boolean value true should call Braze's addToSubscriptionGroup since it's mapped
        mParticle.forwarder.setUserAttribute('subscriptionGroupTest1', true);
        var mappedSubscriptionGroupId = parsedSubscriptionGroupMapping['subscriptionGroupTest1'];
        window.braze.getUser().subscriptionGroup[mappedSubscriptionGroupId].should.equal(true);
    });

    it('should set subscription group for mapped attributes when value is false with type boolean', function() {
        // sample subscriptionGroupMapping from config
        var subscriptionGroupMapping = '[{&quot;jsmap&quot;:null,&quot;map&quot;:&quot;subscriptionGroupTest1&quot;,&quot;maptype&quot;:&quot;UserAttributeClass.Name&quot;,&quot;value&quot;:&quot;00000000-0000-0000-0000-000000000000&quot;},{&quot;jsmap&quot;:null,&quot;map&quot;:&quot;subscriptionGroupTest2&quot;,&quot;maptype&quot;:&quot;UserAttributeClass.Name&quot;,&quot;value&quot;:&quot;00000000-0000-0000-0000-000000000001&quot;}]';

        // initialize Braze kit with subscriptionGroupMappings
        mParticle.forwarder.init(
            {
                apiKey: '123456',
                subscriptionGroupMapping: subscriptionGroupMapping,
            },
            reportService.cb,
            true,
            null
        );

        // get the decoded mapped subscriptionGroup
        var parsedSubscriptionGroupMapping = mParticle.forwarder.decodeSubscriptionGroupMappings(subscriptionGroupMapping);

        // set attribute subscriptionGroupTest2 with boolean value false should call Braze's removeFromSubscriptionGroup since it's mapped
        mParticle.forwarder.setUserAttribute('subscriptionGroupTest2', false);
        var mappedSubscriptionGroupId = parsedSubscriptionGroupMapping['subscriptionGroupTest2'];
        window.braze.getUser().subscriptionGroup[mappedSubscriptionGroupId].should.equal(false);
    });

    it('should not set subscription group for mapped attributes when value type is not boolean', function() {
        // sample subscriptionGroupMapping from config
        var subscriptionGroupMapping = '[{&quot;jsmap&quot;:null,&quot;map&quot;:&quot;subscriptionGroupTest1&quot;,&quot;maptype&quot;:&quot;UserAttributeClass.Name&quot;,&quot;value&quot;:&quot;00000000-0000-0000-0000-000000000000&quot;},{&quot;jsmap&quot;:null,&quot;map&quot;:&quot;subscriptionGroupTest2&quot;,&quot;maptype&quot;:&quot;UserAttributeClass.Name&quot;,&quot;value&quot;:&quot;00000000-0000-0000-0000-000000000001&quot;}]';

        // initialize Braze kit with subscriptionGroupMappings
        mParticle.forwarder.init(
            {
                apiKey: '123456',
                subscriptionGroupMapping: subscriptionGroupMapping,
            },
            reportService.cb,
            true,
            null
        );

        // should log error if mapped attribute value is not type boolean
        mParticle.forwarder.logger = {
            verbose: function(msg) {
                mParticle.forwarder.msg = msg;
            },
        };

        mParticle.forwarder.setUserAttribute('subscriptionGroupTest1', 'testStringValue');
        var expectedMessage = `mParticle - Braze Web Kit log:\nCan\'t call setSubscriptionGroups on forwarder Appboy, setSubscriptionGroups must set this value to a boolean:\n`;
        mParticle.forwarder.msg.should.equal(expectedMessage)
    });

    it('should handle malformed JSON in decodeSubscriptionGroupMappings gracefully', function() {
        // Mock console.error to capture the error message
        var originalConsoleError = console.error;
        var errorMessages = [];
        console.error = function(message) {
            console.log('console.error', message);
            errorMessages.push(message);
        };

        // Test with malformed JSON (truly invalid JSON that will cause parse error)
        var malformedSubscriptionGroupMapping = 'invalid json string that will cause parse error';

        // This should not throw an error and should return an empty object
        var result = mParticle.forwarder.decodeSubscriptionGroupMappings(malformedSubscriptionGroupMapping);

        // Verify it returns an empty object
        result.should.deepEqual({});

        // Verify error was logged
        errorMessages.length.should.equal(1);

        errorMessages[0].should.equal(
            'Unable to configure custom Braze subscription group mappings.'
        );

        // Restore console.error
        console.error = originalConsoleError;
    });

    it('should not set default values if a string is not passed as the attribute', function() {
        mParticle.forwarder.setUserAttribute('first_name', 'John');
        mParticle.forwarder.setUserAttribute('last_name', 'Doe');
        mParticle.forwarder.setUserAttribute('first_name', 10.2);
        mParticle.forwarder.setUserAttribute('last_name', false);
        window.braze.getUser().firstName.should.equal('John');
        window.braze.getUser().lastName.should.equal('Doe');
    });

    it('should set a custom user attribute', function() {
        mParticle.forwarder.setUserAttribute('test', 'result');
        window.braze.getUser().should.have.property('customAttributeSet', true);
        window.braze.getUser().customAttributes['test'].should.equal('result');
    });

    it('should set a custom user attribute of diffferent types', function() {
        mParticle.forwarder.setUserAttribute('testint', 3);
        window.braze.getUser().customAttributes['testint'].should.equal(3);
        var d = new Date();
        mParticle.forwarder.setUserAttribute('testdate', d);
        window.braze.getUser().customAttributes['testdate'].should.equal(d);
        mParticle.forwarder.setUserAttribute('testarray', ['3']);
        window.braze.getUser().customAttributes['testarray'][0].should.equal('3');
    });

    it('should sanitize a custom user attribute', function() {
        mParticle.forwarder.setUserAttribute('$$tes$t', '$$res$ult');
        window.braze.getUser().should.have.property('customAttributeSet', true);
        window.braze
            .getUser()
            .customAttributes['tes$t'].should.equal('res$ult');
    });

    it('should sanitize a custom user attribute array', function() {
        mParticle.forwarder.setUserAttribute('att array', ['1', '$2$']);
        window.braze.getUser().customAttributes['att array'][0].should.equal('1');
        window.braze.getUser().customAttributes['att array'][1].should.equal('2$');
    });

    it('should not set a custom user attribute array on an invalid array', function() {
        mParticle.forwarder.setUserAttribute('att array', [2, 4, 5]);
        window.braze
            .getUser()
            .should.have.property('customAttributeSet', false);
    });

    it('should remove a default user attribute', function() {
        mParticle.forwarder.setUserAttribute('first_name', 'John');
        mParticle.forwarder.removeUserAttribute('first_name');
        window.braze.getUser().firstName.should.equal('');
    });

    it('should remove custom user attributes', function() {
        mParticle.forwarder.setUserAttribute('test', 'result');
        mParticle.forwarder.removeUserAttribute('test');
        (window.braze.getUser().customAttributes['test'] === null).should.equal(true);
    });

    it('should remove custom user attributes', function() {
        mParticle.forwarder.setUserAttribute('$$test', '$res$ul$t');
        mParticle.forwarder.removeUserAttribute('$test');
        (window.braze.getUser().customAttributes['test'] === null).should.equal(true);
    });

    it('should not set date of birth if passed an invalid value', function() {
        mParticle.forwarder.setUserAttribute('dob', new Date(1991, 11, 17));
        mParticle.forwarder.setUserAttribute('dob', 'something');
        window.braze.getUser().yearOfBirth.should.equal(1991);
        window.braze.getUser().dayOfBirth.should.equal(17);
        window.braze.getUser().monthOfBirth.should.equal(12);
    });

    it('should log messages to the proper logger', function() {
        mParticle.forwarder.logger = {
            verbose: function(msg) {
                mParticle.forwarder.msg = msg;
            },
        };
        var product1 = {
            Name: 'iphone',
            Sku: 'iphoneSKU',
            Price: 999,
            Quantity: 1,
            Brand: 'brand',
            Variant: 'variant',
            Category: 'category',
            Position: 1,
            CouponCode: 'coupon',
            TotalAmount: 999,
            Attributes: {
                color: 'blue',
            },
        };

        var commerceEvent = {
            EventName: 'eCommerce - Purchase',
            EventCategory: CommerceEventType.ProductPurchase,
            EventAttributes: {
                sale: true,
            },
            EventDataType: 16,
            CurrencyCode: 'USD',
            ProductAction: {
                ProductActionType: CommerceEventType.ProductPurchase,
                ProductList: [product1],
                TransactionId: 'foo-transaction-id',
                TotalAmount: 430,
                TaxAmount: 30,
            },
        };
        mParticle.forwarder.process(commerceEvent);

        var expectedMessage = `mParticle - Braze Web Kit log:
braze.logPurchase:
iphone,
999,
USD,
1,
{\"color\":\"blue\",\"Sku":"iphoneSKU",\"Transaction Id":"foo-transaction-id"},\n`;

        mParticle.forwarder.msg.should.equal(expectedMessage);
    });

    it('should log initial onUserIdentified message', function() {
        var logs = [];

        mParticle.forwarder.init({
            apiKey: '123456',
            userIdentificationType: 'email',
        });

        mParticle.forwarder.logger = {
            verbose: function(msg) {
                logs.push(msg);
            },
        };
        mParticle.forwarder.onUserIdentified({
            getUserIdentities: function() {
                return {
                    userIdentities: { email: 'test@test.test' },
                };
            },
        });

        var expectedMessage = `mParticle - Braze Web Kit log:
calling MpBrazeKit.onUserIdentified:\n`;

        logs[0].should.equal(expectedMessage);
    });

    it('should log errors in onUserIdentified', function() {
        var logs = [];

        mParticle.forwarder.init({
            apiKey: '123456',
            userIdentificationType: 'email',
        });

        mParticle.forwarder.logger = {
            verbose: function(msg) {
                logs.push(msg);
            },
        };

        mParticle.forwarder.onUserIdentified({});

        var expectedMessage = `mParticle - Braze Web Kit log:
Error in calling MpBrazeKit.onUserIdentified:
user.getUserIdentities is not a function,\n`;

        logs[1].should.equal(expectedMessage);
    });

    it('should not set baseUrl when passed an invalid cluster', function() {
        reportService.reset();
        window.braze = new MockBraze();

        mParticle.forwarder.init(
            {
                apiKey: '123456',
                cluster: '0',
            },
            reportService.cb,
            true,
            null,
            {
                gender: 'm',
            },
            [
                {
                    Identity: 'testUser',
                    Type: IdentityType.CustomerId,
                },
            ],
            '1.1',
            'My App'
        );

        (window.braze.baseUrl === null).should.equal(true);
    });

    it('should have no baseUrl when cluster is not passed and dataCenterLocation is not EU', function() {
        reportService.reset();
        window.braze = new MockBraze();

        mParticle.forwarder.init(
            {
                apiKey: '123456',
                dataCenterLocation: 'US',
            },
            reportService.cb,
            true,
            null,
            {
                gender: 'm',
            },
            [
                {
                    Identity: 'testUser',
                    Type: IdentityType.CustomerId,
                },
            ],
            '1.1',
            'My App'
        );

        window.braze.should.have.property('baseUrl', null);
    });

    it('should use the EU data center when dataCenterLocation is set to EU and no host is passed', function() {
        reportService.reset();
        window.braze = new MockBraze();

        mParticle.forwarder.init(
            {
                apiKey: '123456',
                dataCenterLocation: 'EU',
            },
            reportService.cb,
            true,
            null,
            {
                gender: 'm',
            },
            [
                {
                    Identity: 'testUser',
                    Type: IdentityType.CustomerId,
                },
            ],
            '1.1',
            'My App'
        );

        window.braze.should.have.property('baseUrl', 'sdk.fra-01.braze.eu');
    });

    it('should use the AU data center when dataCenterLocation is set to AU and no host is passed', function() {
        reportService.reset();
        window.braze = new MockBraze();
        mParticle.forwarder.init(
            {
                apiKey: '123456',
                dataCenterLocation: 'AU',
            },
            reportService.cb,
            true,
            null,
            {
                gender: 'm',
            },
            [
                {
                    Identity: 'testUser',
                    Type: IdentityType.CustomerId,
                },
            ],
            '1.1',
            'My App'
        );
        window.braze.baseUrl.should.equal('sdk.au-01.braze.com');
    });

    it('should use the 01 clusterMapping url when 01 number is passed to cluster', function() {
        reportService.reset();
        window.braze = new MockBraze();

        mParticle.forwarder.init(
            {
                apiKey: '123456',
                cluster: '01',
            },
            reportService.cb,
            true,
            null,
            {
                gender: 'm',
            },
            [
                {
                    Identity: 'testUser',
                    Type: IdentityType.CustomerId,
                },
            ],
            '1.1',
            'My App'
        );

        window.braze.baseUrl.should.equal('sdk.iad-01.braze.com');
    });

    it('should use the 02 clusterMapping url when 02 number is passed to cluster', function() {
        reportService.reset();
        window.braze = new MockBraze();

        mParticle.forwarder.init(
            {
                apiKey: '123456',
                cluster: '02',
            },
            reportService.cb,
            true,
            null,
            {
                gender: 'm',
            },
            [
                {
                    Identity: 'testUser',
                    Type: IdentityType.CustomerId,
                },
            ],
            '1.1',
            'My App'
        );

        window.braze.baseUrl.should.equal('sdk.iad-02.braze.com');
    });

    it('should use the 03 clusterMapping url when 03 number is passed to cluster', function() {
        reportService.reset();
        window.braze = new MockBraze();

        mParticle.forwarder.init(
            {
                apiKey: '123456',
                cluster: '03',
            },
            reportService.cb,
            true,
            null,
            {
                gender: 'm',
            },
            [
                {
                    Identity: 'testUser',
                    Type: IdentityType.CustomerId,
                },
            ],
            '1.1',
            'My App'
        );

        window.braze.baseUrl.should.equal('sdk.iad-03.braze.com');
    });

    it('should use the 04 clusterMapping url when 04 number is passed to cluster', function() {
        reportService.reset();
        window.braze = new MockBraze();
        mParticle.forwarder.init(
            {
                apiKey: '123456',
                cluster: '04',
            },
            reportService.cb,
            true,
            null,
            {
                gender: 'm',
            },
            [
                {
                    Identity: 'testUser',
                    Type: IdentityType.CustomerId,
                },
            ],
            '1.1',
            'My App'
        );

        window.braze.baseUrl.should.equal('sdk.iad-04.braze.com');
    });

    it('should use the 05 clusterMapping url when 05 number is passed to cluster', function() {
        reportService.reset();
        window.braze = new MockBraze();
        mParticle.forwarder.init(
            {
                apiKey: '123456',
                cluster: '05',
            },
            reportService.cb,
            true,
            null,
            {
                gender: 'm',
            },
            [
                {
                    Identity: 'testUser',
                    Type: IdentityType.CustomerId,
                },
            ],
            '1.1',
            'My App'
        );

        window.braze.baseUrl.should.equal('sdk.iad-05.braze.com');
    });

    it('should use the 06 clusterMapping url when 06 number is passed to cluster', function() {
        reportService.reset();
        window.braze = new MockBraze();
        mParticle.forwarder.init(
            {
                apiKey: '123456',
                cluster: '06',
            },
            reportService.cb,
            true,
            null,
            {
                gender: 'm',
            },
            [
                {
                    Identity: 'testUser',
                    Type: IdentityType.CustomerId,
                },
            ],
            '1.1',
            'My App'
        );

        window.braze.baseUrl.should.equal('sdk.iad-06.braze.com');
    });

    it('should use the 07 clusterMapping url when 07 number is passed to cluster', function() {
        reportService.reset();
        window.braze = new MockBraze();
        mParticle.forwarder.init(
            {
                apiKey: '123456',
                cluster: '07',
            },
            reportService.cb,
            true,
            null,
            {
                gender: 'm',
            },
            [
                {
                    Identity: 'testUser',
                    Type: IdentityType.CustomerId,
                },
            ],
            '1.1',
            'My App'
        );

        window.braze.baseUrl.should.equal('sdk.iad-07.braze.com');
    });

    it('should use the 08 clusterMapping url when 08 number is passed to cluster', function() {
        reportService.reset();
        window.braze = new MockBraze();
        mParticle.forwarder.init(
            {
                apiKey: '123456',
                cluster: '08',
            },
            reportService.cb,
            true,
            null,
            {
                gender: 'm',
            },
            [
                {
                    Identity: 'testUser',
                    Type: IdentityType.CustomerId,
                },
            ],
            '1.1',
            'My App'
        );

        window.braze.baseUrl.should.equal('sdk.iad-08.braze.com');
    });

    it('should use custom cluster url when passed cluster JSON', function() {
        reportService.reset();
        window.braze = new MockBraze();
        mParticle.forwarder.init(
            {
                apiKey: '123456',
                cluster:
                    '{&quot;SDK&quot;:&quot;sdk.foo.bar.com&quot;,&quot;REST&quot;:&quot;rest.foo.bar.com&quot;,&quot;JS&quot;:&quot;js.foo.bar.com&quot;}',
            },
            reportService.cb,
            true,
            null,
            {
                gender: 'm',
            },
            [
                {
                    Identity: 'testUser',
                    Type: IdentityType.CustomerId,
                },
            ],
            '1.1',
            'My App'
        );

        window.braze.baseUrl.should.equal('https://js.foo.bar.com/api/v3');
    });

    it('decodeClusterSetting should return null when no setting given', function() {
        Should(window.mParticle.forwarder.decodeClusterSetting()).not.be.ok();
    });

    it('decodeClusterSetting should return null on bad json', function() {
        Should(
            window.mParticle.forwarder.decodeClusterSetting('blah&quote;')
        ).not.be.ok();
    });

    it('decodeClusterSetting should return JS url when proper setting is given', function() {
        var clusterSetting =
            '{&quot;SDK&quot;:&quot;sdk.foo.bar.com&quot;,&quot;REST&quot;:&quot;rest.foo.bar.com&quot;,&quot;JS&quot;:&quot;js.foo.bar.com&quot;}';
        Should(
            window.mParticle.forwarder.decodeClusterSetting(clusterSetting)
        ).equal('https://js.foo.bar.com/api/v3');
    });

    it('does not log prime-for-push when initialized without softPushCustomEventName', function() {
        Should(window.braze.loggedEvents.length).equal(0);
    });

    it('logs soft push custom event when initialized with softPushCustomEventName', function() {
        mParticle.forwarder.init(
            {
                apiKey: '123456',
                softPushCustomEventName: 'prime-for-push',
            },
            reportService.cb,
            true,
            null,
            {
                gender: 'm',
            },
            [
                {
                    Identity: 'testUser',
                    Type: IdentityType.CustomerId,
                },
            ],
            '1.1',
            'My App'
        );
        window.braze.logCustomEventCalled.should.equal(true);
        Should(window.braze.loggedEvents[0].name).equal('prime-for-push');
    });

    it('should initialize with doNotLoadFontAwesome', function() {
        window.braze = new MockBraze();

        mParticle.forwarder.init({
            doNotLoadFontAwesome: null,
        });

        window.braze.should.have.property('doNotLoadFontAwesome', false);

        window.braze = new MockBraze();

        mParticle.forwarder.init({
            doNotLoadFontAwesome: 'True',
        });

        window.braze.should.have.property('doNotLoadFontAwesome', true);

        window.braze = new MockBraze();

        mParticle.forwarder.init({
            doNotLoadFontAwesome: 'False',
        });

        window.braze.should.have.property('doNotLoadFontAwesome', false);
    });

    it('should add additional braze settings passed from custom flags to the options object', function() {
        window.braze = new MockBraze();
        mParticle.forwarder.init(
            {
                doNotLoadFontAwesome: null,
                apiKey: 'test',
            },
            null,
            true,
            null,
            null,
            null,
            null,
            null,
            {
                28: {
                    initOptions: function(options) {
                        options.brazeSetting1 = true;
                        options.brazeSetting2 = true;
                    },
                },
            }
        );

        window.braze.options.should.have.property('brazeSetting1', true);
        window.braze.options.should.have.property('brazeSetting2', true);
    });

    it('should log a single non-purchase commerce event with multiple products if bundleCommerceEventData is `True`', function() {
        window.braze = new MockBraze();

        mParticle.forwarder.init(
            {
                apiKey: '9123456',
                bundleCommerceEventData: 'True',
            },
            reportService.cb,
            true,
            null
        );

        var customAttributes = {
            foo: 'bar',
            baz: 'bar',
        };

        mParticle.forwarder.process({
            EventName: 'eCommerce - AddToCart',
            EventDataType: MessageType.Commerce,
            EventCategory: CommerceEventType.ProductAddToCart,
            EventAttributes: customAttributes,
            CurrencyCode: 'USD',
            ProductAction: {
                TransactionId: 91234,
                TotalAmount: 50,
                TaxAmount: 1,
                ShippingAmount: 11,
                Affiliation: 'affiliation',
                ProductList: [
                    {
                        Price: 50,
                        Name: '$Product Name',
                        TotalAmount: 50,
                        Quantity: 1,
                        Attributes: {
                            prodFoo1: 'prodBar1',
                        },
                        Sku: 12345,
                    },
                    {
                        Price: 50,
                        Name: '$Product Name',
                        TotalAmount: 50,
                        Quantity: 1,
                        Attributes: {
                            prodFoo2: 'prodBar2',
                        },
                        Sku: 12345,
                    },
                ],
            },
        });

        window.braze.logCustomEventCalled.should.equal(true);

        var expectedNonPurchaseCommerceEvent = {
            name: 'eCommerce - add_to_cart',
            eventProperties: {
                'Transaction Id': 91234,
                'Total Amount': 50,
                'Tax Amount': 1,
                'Shipping Amount': 11,
                Affiliation: 'affiliation',
                foo: 'bar',
                baz: 'bar',
                products: [
                    {
                        Id: 12345,
                        Name: 'Product Name',
                        Price: 50,
                        Quantity: 1,
                        'Total Product Amount': 50,
                        Attributes: {
                            prodFoo1: 'prodBar1',
                        },
                    },
                    {
                        Id: 12345,
                        Name: 'Product Name',
                        Price: 50,
                        Quantity: 1,
                        'Total Product Amount': 50,
                        Attributes: {
                            prodFoo2: 'prodBar2',
                        },
                    },
                ],
            },
        };

        var loggedNonPurchaseCommerce = window.braze.loggedEvents[0];

        loggedNonPurchaseCommerce.should.eql(expectedNonPurchaseCommerceEvent);
    });

    it('should log a single purchase commerce event with multiple products if bundleCommerceEventData is `True`', function() {
        window.braze = new MockBraze();
        mParticle.forwarder.init(
            {
                apiKey: '9123456',
                bundleCommerceEventData: 'True',
            },
            reportService.cb,
            true,
            null
        );
        var customAttributes = {
            foo: 'bar',
            baz: 'bar',
        };

        mParticle.forwarder.process({
            EventName: 'eCommerce - Purchase',
            EventDataType: MessageType.Commerce,
            EventCategory: CommerceEventType.ProductPurchase,
            EventAttributes: customAttributes,
            CurrencyCode: 'USD',
            ProductAction: {
                ProductActionType: CommerceEventType.ProductPurchase,
                TransactionId: 'foo-transaction-id',
                TotalAmount: 50,
                ProductList: [
                    {
                        Price: 50,
                        Name: '$Product Name',
                        TotalAmount: 50,
                        Quantity: 1,
                        Attributes: {
                            prodFoo1: 'prodBar1',
                        },
                        Sku: 12345,
                    },
                    {
                        Price: 50,
                        Name: '$Product Name',
                        TotalAmount: 50,
                        Quantity: 1,
                        Attributes: {
                            prodFoo2: 'prodBar2',
                        },
                        Sku: 12345,
                    },
                ],
            },
        });

        var expectedPurchaseEvent = [
            'eCommerce - purchase',
            50,
            1,
            {
                'Transaction Id': 'foo-transaction-id',
                foo: 'bar',
                baz: 'bar',
                products: [
                    {
                        Id: 12345,
                        Name: 'Product Name',
                        Price: 50,
                        Quantity: 1,
                        'Total Product Amount': 50,
                        Attributes: {
                            prodFoo1: 'prodBar1',
                        },
                    },
                    {
                        Id: 12345,
                        Name: 'Product Name',
                        Price: 50,
                        Quantity: 1,
                        'Total Product Amount': 50,
                        Attributes: {
                            prodFoo2: 'prodBar2',
                        },
                    },
                ],
            },
        ];

        window.braze.should.have.property('logPurchaseEventCalled', true);
        window.braze.should.have.property(
            'logPurchaseName',
            'eCommerce - purchase'
        );
        var purchaseEventProperties = window.braze.purchaseEventProperties[0];

        purchaseEventProperties.should.eql(expectedPurchaseEvent);

        reportService.event.should.have.property(
            'EventName',
            'eCommerce - Purchase'
        );
    });

    it('should call changeUser and openSession on init with userIdentificationType MPID passed in forwarding settings', function() {   
        mParticle.forwarder.init({
            apiKey: '123456',
            userIdentificationType: 'MPID',
        });

        window.braze.userId.should.equal('MPID123');
        window.braze.should.have.property('openSessionCalled', true);
    });

    describe('consent', function() {
        beforeEach(function() {
            window.braze = new MockBraze();
        });
        // consentMappingSdk below parses to:
        // [{
        //  map: 'Test Purpose',
        //  value: 'google_ad_personalization'
        // },
        // {
        //  map: 'Test 2,
        //  value 'google_ad_user_data'
        // }]
        const consentMappingSDK =
            '[{&quot;jsmap&quot;:null,&quot;map&quot;:&quot;Test Purpose&quot;,&quot;maptype&quot;:&quot;ConsentPurposes&quot;,&quot;value&quot;:&quot;google_ad_personalization&quot;},{&quot;jsmap&quot;:null,&quot;map&quot;:&quot;Test 2&quot;,&quot;maptype&quot;:&quot;ConsentPurposes&quot;,&quot;value&quot;:&quot;google_ad_user_data&quot;}]';

        it('should not call setCustomUserAttribute on user if there is no consentMappingSdk setting', function() {
            mParticle.forwarder.init({
                apiKey: '123456',
                userIdentificationType: 'MPID',
            });

            window.braze.user.customAttributeSet = false;
        });

        it('should call setCustomUserAttribute on user if consent is set and consentMappingSdk is set, and there are mapped users', function() {
            mParticle.forwarder.init({
                apiKey: '123456',
                userIdentificationType: 'MPID',
                consentMappingSDK: consentMappingSDK,
            });

            window.braze.user.customAttributeSet = true;

            var expectedResult = {
                $google_ad_personalization: false,
                $google_ad_user_data: false,
            };

            window.braze.user.customAttributes.should.deepEqual(expectedResult);
        });

        it('should not call setCustomUserAttribute on user if consent is set and consentMappingSdk is set, but user consent does not map to consentMappingSdk', function() {
            // The below changes consent mapping purposes to Foo Purpose and Test 1 for this one test
            const consentMappingSDK =
                '[{&quot;jsmap&quot;:null,&quot;map&quot;:&quot;Foo Purpose&quot;,&quot;maptype&quot;:&quot;ConsentPurposes&quot;,&quot;value&quot;:&quot;google_ad_personalization&quot;},{&quot;jsmap&quot;:null,&quot;map&quot;:&quot;Test 1&quot;,&quot;maptype&quot;:&quot;ConsentPurposes&quot;,&quot;value&quot;:&quot;google_ad_user_data&quot;}]';
            mParticle.forwarder.init({
                apiKey: '123456',
                userIdentificationType: 'MPID',
                consentMappingSDK: consentMappingSDK,
            });

            window.braze.user.customAttributeSet.should.equal(false);
        });

        it('should not update user consent if a customer does not change consent before logging an event', function() {
            mParticle.forwarder.init({
                apiKey: '123456',
                userIdentificationType: 'MPID',
                consentMappingSDK: consentMappingSDK,
            });

            window.braze.user.customAttributeSet.should.equal(true);

            var expectedResult = {
                $google_ad_personalization: false,
                $google_ad_user_data: false,
            };

            window.braze.user.customAttributes.should.deepEqual(expectedResult);

            // reset braze.user.customAttributes and customAttributeSet for the below tests
            window.braze = new MockBraze();

            window.braze.user.customAttributes.should.deepEqual({});
            window.braze.user.customAttributeSet.should.equal(false);

            mParticle.forwarder.process({
                EventName: 'Test Event',
                EventDataType: MessageType.PageEvent,
                ConsentState: {
                    getGDPRConsentState: function () {
                        return {
                            'test purpose': {
                                Consented: false,
                                Timestamp: Date.now(),
                                Document: 'test purpose',
                            },
                            'test 2': {
                                Consented: false,
                                Timestamp: Date.now(),
                                Document: 'test 2',
                            },
                        };
                    },
                },
            });

            // these settings not being updated from the tests immediately before .process above means that setCustomUserAttribute was not set
            window.braze.user.customAttributes.should.deepEqual({});
            window.braze.user.customAttributeSet.should.equal(false);
        });

        it('should update user consent if an event has a different consent than the previously set consent', function() {
            mParticle.forwarder.init({
                apiKey: '123456',
                userIdentificationType: 'MPID',
                consentMappingSDK: consentMappingSDK,
            });

            window.braze.user.customAttributeSet.should.equal(true);

            var expectedResult = {
                $google_ad_personalization: false,
                $google_ad_user_data: false,
            };

            window.braze.user.customAttributes.should.deepEqual(expectedResult);

            // reset braze.user.customAttributes and customAttributeSet
            window.braze = new MockBraze();

            window.braze.user.customAttributes.should.deepEqual({});
            window.braze.user.customAttributeSet.should.equal(false);

            mParticle.forwarder.process({
                EventName: 'Test Event',
                EventDataType: MessageType.PageEvent,
                ConsentState: {
                    getGDPRConsentState: function () {
                        return {
                            'test purpose': {
                                Consented: true,
                                Timestamp: Date.now(),
                                Document: 'test purpose',
                            },
                            'test 2': {
                                Consented: true,
                                Timestamp: Date.now(),
                                Document: 'test 2',
                            },
                        };
                    },
                },
            });

            window.braze.user.customAttributes.should.deepEqual({
                $google_ad_personalization: true,
                $google_ad_user_data: true,
            });
            window.braze.user.customAttributeSet.should.equal(true);
        });
    });

    describe('promotion events', function() {
        const mpPromotionEvent = {
            EventName: 'eCommerce - PromotionClick',
            EventDataType: 16,
            CurrencyCode: null,
            EventCategory: 19,
            PromotionAction: {
                PromotionActionType: 2,
                PromotionList: [
                    {
                        Id: 'my_promo_1',
                        Creative: 'sale_banner_1',
                        Name: 'App-wide 50% off sale',
                    },
                    {
                        Id: 'my_promo_2',
                        Creative: 'sale_banner_2',
                        Name: 'App-wide 50% off sale',
                    },
                ],
            },
        };

        it('should log multiple promotion events via the logCustomEvent method when multiple promotions are passed', function() {
            mParticle.forwarder.process(mpPromotionEvent);
            window.braze.should.have.property('logCustomEventCalled', true);
            window.braze.loggedEvents.length.should.equal(2);
            const promotionEvent1 = window.braze.loggedEvents[0];
            const promotionEvent2 = window.braze.loggedEvents[1];

            const expectedPromotionEvent1 = {
                name: 'eCommerce - click - Item',
                eventProperties: {
                    Creative: 'sale_banner_1',
                    Id: 'my_promo_1',
                    Name: 'App-wide 50% off sale',
                },
            };

            const expectedPromotionEvent2 = {
                name: 'eCommerce - click - Item',
                eventProperties: {
                    Creative: 'sale_banner_2',
                    Id: 'my_promo_2',
                    Name: 'App-wide 50% off sale',
                },
            };

            promotionEvent1.should.eql(expectedPromotionEvent1);
            promotionEvent2.should.eql(expectedPromotionEvent2);
        });

        it('should log a single promotion events via the logCustomEvent method when bundleProductsWithCommerceEvent is true', function() {
            mParticle.forwarder.init(
                {
                    apiKey: '9123456',
                    bundleCommerceEventData: 'True',
                },
                reportService.cb,
                true,
                null
            );

            mParticle.forwarder.process(mpPromotionEvent);
            window.braze.should.have.property('logCustomEventCalled', true);
            window.braze.loggedEvents.length.should.equal(1);
            const promotionEvent = window.braze.loggedEvents[0];

            const expectedPromotionEvent = {
                name: 'eCommerce - click',
                eventProperties: {
                    promotions: [
                        {
                            Creative: 'sale_banner_1',
                            Id: 'my_promo_1',
                            Name: 'App-wide 50% off sale',
                        },
                        {
                            Creative: 'sale_banner_2',
                            Id: 'my_promo_2',
                            Name: 'App-wide 50% off sale',
                        },
                    ],
                },
            };

            promotionEvent.should.eql(expectedPromotionEvent);
        });
    });

    describe('impression events', function() {
        const mpImpressionEvent = {
            EventName: 'eCommerce - Impression',
            EventDataType: 16,
            EventCategory: 22,
            ProductImpressions: [
                {
                    ProductImpressionList: 'Suggested Products List1',
                    ProductList: [
                        {
                            Name: 'iphone',
                            Sku: 'iphoneSKU',
                            Price: 999,
                            Quantity: 1,
                            Brand: 'brand',
                            Variant: 'variant',
                            Category: 'category',
                            Position: 1,
                            CouponCode: 'coupon',
                            TotalAmount: 999,
                            Attributes: {
                                prod1AttrKey1: 'value1',
                                prod1AttrKey2: 'value2',
                            },
                        },
                        {
                            Name: 'galaxy',
                            Sku: 'galaxySKU',
                            Price: 799,
                            Quantity: 1,
                            Brand: 'brand',
                            Variant: 'variant',
                            Category: 'category',
                            Position: 1,
                            CouponCode: 'coupon',
                            TotalAmount: 799,
                            Attributes: {
                                prod2AttrKey1: 'value1',
                                prod2AttrKey2: 'value2',
                            },
                        },
                    ],
                },
                {
                    ProductImpressionList: 'Suggested Products List2',
                    ProductList: [
                        {
                            Name: 'iphone',
                            Sku: 'iphoneSKU',
                            Price: 999,
                            Quantity: 1,
                            Brand: 'brand',
                            Variant: 'variant',
                            Category: 'category',
                            Position: 1,
                            CouponCode: 'coupon',
                            TotalAmount: 999,
                            Attributes: {
                                prod1AttrKey1: 'value1',
                                prod1AttrKey2: 'value2',
                            },
                        },
                        {
                            Name: 'galaxy',
                            Sku: 'galaxySKU',
                            Price: 799,
                            Quantity: 1,
                            Brand: 'brand',
                            Variant: 'variant',
                            Category: 'category',
                            Position: 1,
                            CouponCode: 'coupon',
                            TotalAmount: 799,
                            Attributes: {
                                prod2AttrKey1: 'value1',
                                prod2AttrKey2: 'value2',
                            },
                        },
                    ],
                },
            ],
        };

        it('should log impression events via the logCustomEvent method', function() {
            mParticle.forwarder.process(mpImpressionEvent);

            window.braze.should.have.property('logCustomEventCalled', true);
            window.braze.loggedEvents.length.should.equal(4);
            const impressionEvent1 = window.braze.loggedEvents[0];
            const impressionEvent2 = window.braze.loggedEvents[1];
            const impressionEvent3 = window.braze.loggedEvents[2];
            const impressionEvent4 = window.braze.loggedEvents[3];

            const expectedImpressionEvent1 = {
                name: 'eCommerce - Impression - Item',
                eventProperties: {
                    prod1AttrKey1: 'value1',
                    prod1AttrKey2: 'value2',
                    'Coupon Code': 'coupon',
                    Brand: 'brand',
                    Category: 'category',
                    Name: 'iphone',
                    Id: 'iphoneSKU',
                    'Item Price': 999,
                    Quantity: 1,
                    Position: 1,
                    Variant: 'variant',
                    'Total Product Amount': 999,
                    'Product Impression List': 'Suggested Products List1',
                },
            };

            const expectedImpressionEvent2 = {
                name: 'eCommerce - Impression - Item',
                eventProperties: {
                    prod2AttrKey1: 'value1',
                    prod2AttrKey2: 'value2',
                    'Coupon Code': 'coupon',
                    Brand: 'brand',
                    Category: 'category',
                    Name: 'galaxy',
                    Id: 'galaxySKU',
                    'Item Price': 799,
                    Quantity: 1,
                    Position: 1,
                    Variant: 'variant',
                    'Total Product Amount': 799,
                    'Product Impression List': 'Suggested Products List1',
                },
            };
            const expectedImpressionEvent3 = {
                name: 'eCommerce - Impression - Item',
                eventProperties: {
                    prod1AttrKey1: 'value1',
                    prod1AttrKey2: 'value2',
                    'Coupon Code': 'coupon',
                    Brand: 'brand',
                    Category: 'category',
                    Name: 'iphone',
                    Id: 'iphoneSKU',
                    'Item Price': 999,
                    Quantity: 1,
                    Position: 1,
                    Variant: 'variant',
                    'Total Product Amount': 999,
                    'Product Impression List': 'Suggested Products List2',
                },
            };

            const expectedImpressionEvent4 = {
                name: 'eCommerce - Impression - Item',
                eventProperties: {
                    prod2AttrKey1: 'value1',
                    prod2AttrKey2: 'value2',
                    'Coupon Code': 'coupon',
                    Brand: 'brand',
                    Category: 'category',
                    Name: 'galaxy',
                    Id: 'galaxySKU',
                    'Item Price': 799,
                    Quantity: 1,
                    Position: 1,
                    Variant: 'variant',
                    'Total Product Amount': 799,
                    'Product Impression List': 'Suggested Products List2',
                },
            };

            impressionEvent1.should.eql(expectedImpressionEvent1);
            impressionEvent2.should.eql(expectedImpressionEvent2);
            impressionEvent3.should.eql(expectedImpressionEvent3);
            impressionEvent4.should.eql(expectedImpressionEvent4);
        });

        it('should log a single impression event via the logCustomEvent method', function() {
            mParticle.forwarder.init(
                {
                    apiKey: '9123456',
                    bundleCommerceEventData: 'True',
                },
                reportService.cb,
                true,
                null
            );

            mParticle.forwarder.process(mpImpressionEvent);

            window.braze.should.have.property('logCustomEventCalled', true);
            window.braze.loggedEvents.length.should.equal(1);
            const impressionEvent = window.braze.loggedEvents[0];

            const expectedImpressionEvent = {
                name: 'eCommerce - Impression',
                eventProperties: {
                    impressions: [
                        {
                            'Product Impression List':
                                'Suggested Products List1',
                            products: [
                                {
                                    Attributes: {
                                        prod1AttrKey1: 'value1',
                                        prod1AttrKey2: 'value2',
                                    },
                                    'Coupon Code': 'coupon',
                                    Brand: 'brand',
                                    Category: 'category',
                                    Name: 'iphone',
                                    Id: 'iphoneSKU',
                                    Price: 999,
                                    Quantity: 1,
                                    Position: 1,
                                    Variant: 'variant',
                                    'Total Product Amount': 999,
                                },
                                {
                                    Attributes: {
                                        prod2AttrKey1: 'value1',
                                        prod2AttrKey2: 'value2',
                                    },
                                    'Coupon Code': 'coupon',
                                    Brand: 'brand',
                                    Category: 'category',
                                    Name: 'galaxy',
                                    Id: 'galaxySKU',
                                    Price: 799,
                                    Quantity: 1,
                                    Position: 1,
                                    Variant: 'variant',
                                    'Total Product Amount': 799,
                                },
                            ],
                        },
                        {
                            'Product Impression List':
                                'Suggested Products List2',
                            products: [
                                {
                                    Attributes: {
                                        prod1AttrKey1: 'value1',
                                        prod1AttrKey2: 'value2',
                                    },
                                    'Coupon Code': 'coupon',
                                    Brand: 'brand',
                                    Category: 'category',
                                    Name: 'iphone',
                                    Id: 'iphoneSKU',
                                    Price: 999,
                                    Quantity: 1,
                                    Position: 1,
                                    Variant: 'variant',
                                    'Total Product Amount': 999,
                                },
                                {
                                    Attributes: {
                                        prod2AttrKey1: 'value1',
                                        prod2AttrKey2: 'value2',
                                    },
                                    'Coupon Code': 'coupon',
                                    Brand: 'brand',
                                    Category: 'category',
                                    Name: 'galaxy',
                                    Id: 'galaxySKU',
                                    Price: 799,
                                    Quantity: 1,
                                    Position: 1,
                                    Variant: 'variant',
                                    'Total Product Amount': 799,
                                },
                            ],
                        },
                    ],
                },
            };

            impressionEvent.should.eql(expectedImpressionEvent);
        });
    });
    describe('Recommended eCommerce Events (useEcommerceRecommendedEvents)', function() {
        function initRecommended(extraSettings) {
            var settings = {
                apiKey: '123456',
                useEcommerceRecommendedEvents: 'True',
            };
            if (extraSettings) {
                for (var key in extraSettings) {
                    settings[key] = extraSettings[key];
                }
            }
            mParticle.forwarder.init(
                settings,
                reportService.cb,
                true,
                null,
                { gender: 'm' },
                [{ Identity: 'testUser', Type: IdentityType.CustomerId }],
                '1.1',
                'My App'
            );
        }

        function recommendedProduct() {
            return {
                Sku: 'sku1',
                Name: 'Product Name',
                Price: '10',
                Quantity: 2,
                Brand: 'brandX',
                Category: 'catY',
                Variant: 'variantZ',
                Position: 3,
                Attributes: {
                    image_url: 'https://example.com/img.jpg',
                    product_url: 'https://example.com/product',
                    customKey: 'customVal',
                },
            };
        }

        beforeEach(function() {
            initRecommended();
        });

        it('should forward add_to_cart as ecommerce.cart_updated with action add', function() {
            mParticle.forwarder.process({
                EventName: 'eCommerce - add_to_cart',
                EventDataType: MessageType.Commerce,
                EventCategory: CommerceEventType.ProductAddToCart,
                CurrencyCode: 'USD',
                EventAttributes: {
                    cart_id: 'cart-123',
                    checkout_id: 'checkout-9',
                    total_discounts: '3.5',
                    subtotal_value: '18',
                },
                ProductAction: {
                    TotalAmount: 20,
                    ProductList: [recommendedProduct()],
                },
            });
            window.braze.should.have.property('logEcommerceEventCalled', true);
            window.braze.loggedEcommerceEvents.should.have.lengthOf(1);
            var event = window.braze.loggedEcommerceEvents[0];
            event.name.should.equal('ecommerce.cart_updated');
            event.properties.action.should.equal('add');
            event.properties.cart_id.should.equal('cart-123');
            event.properties.currency.should.equal('USD');
            event.properties.source.should.equal('web');
            event.properties.total_value.should.equal(20);
            event.properties.products.should.have.lengthOf(1);
            var lineItem = event.properties.products[0];
            lineItem.product_id.should.equal('sku1');
            lineItem.product_name.should.equal('Product Name');
            lineItem.variant_id.should.equal('variantZ');
            lineItem.quantity.should.equal(2);
            lineItem.price.should.equal(10);
            lineItem.image_url.should.equal('https://example.com/img.jpg');
            lineItem.product_url.should.equal('https://example.com/product');
            // custom/extra props live in metadata, never at the top level
            lineItem.metadata.brand.should.equal('brandX');
            lineItem.metadata.category.should.equal('catY');
            lineItem.metadata.customKey.should.equal('customVal');
            // cart_id is promoted to the typed cart_id field, so it must not be duplicated in metadata
            (event.properties.metadata || {}).should.not.have.property(
                'cart_id'
            );
            event.properties.subtotal_value.should.equal(18);
            event.properties.metadata.should.not.have.property(
                'subtotal_value'
            );
            event.properties.metadata.checkout_id.should.equal('checkout-9');
            event.properties.metadata.total_discounts.should.equal('3.5');
        });

        // Mirrors what the config API actually delivers: "custom JSON" with the
        // quotes HTML-escaped, e.g.
        //   [{&quot;jsmap&quot;:null,&quot;map&quot;:null,
        //     &quot;maptype&quot;:&quot;EventAttributeClass.Name&quot;,
        //     &quot;value&quot;:&quot;my_attr&quot;}]
        // maptype varies (EventAttributeClass.Name for event attributes,
        // ProductAttributeSelector.Name for product ones) and is not used.
        function attributeMapping(attributeName, mapType) {
            return JSON.stringify([
                {
                    jsmap: null,
                    map: null,
                    maptype: mapType || 'EventAttributeClass.Name',
                    value: attributeName,
                },
            ]).replace(/"/g, '&quot;');
        }

        // Verbatim setting values from the /config endpoint of the QA1 workspace
        // used to validate this feature. Every mapping test below is built on
        // attributeMapping, so if that helper drifts from what the server really
        // sends, those tests keep passing while the kit is broken in production -
        // which is how the HTML escaping was missed the first time. Pinning the
        // helper against real payloads is what makes the rest trustworthy.
        var LIVE_EVENT_ATTRIBUTE_SETTING =
            '[{&quot;jsmap&quot;:null,&quot;map&quot;:null,&quot;maptype&quot;:&quot;EventAttributeClass.Name&quot;,&quot;value&quot;:&quot;test_cart_id&quot;}]';
        var LIVE_PRODUCT_ATTRIBUTE_SETTING =
            '[{&quot;jsmap&quot;:null,&quot;map&quot;:null,&quot;maptype&quot;:&quot;ProductAttributeSelector.Name&quot;,&quot;value&quot;:&quot;Variant&quot;}]';

        it('should build fixtures byte for byte identical to the live config', function() {
            attributeMapping('test_cart_id').should.equal(
                LIVE_EVENT_ATTRIBUTE_SETTING
            );
            attributeMapping(
                'Variant',
                'ProductAttributeSelector.Name'
            ).should.equal(LIVE_PRODUCT_ATTRIBUTE_SETTING);
        });

        // Belt and braces: drive the kit with the live strings directly, so the
        // mapping is proven even if the helper is wrong.
        it('should honor the live config setting strings verbatim', function() {
            initRecommended({
                checkoutIdAttribute: LIVE_EVENT_ATTRIBUTE_SETTING,
                imageUrlAttribute: LIVE_PRODUCT_ATTRIBUTE_SETTING,
            });
            var product = recommendedProduct();
            product.Attributes = { Variant: 'https://example.com/hero.jpg' };

            mParticle.forwarder.process({
                EventName: 'eCommerce - checkout',
                EventDataType: MessageType.Commerce,
                EventCategory: CommerceEventType.ProductCheckout,
                CurrencyCode: 'USD',
                SessionId: 'session-abc',
                EventAttributes: { test_cart_id: 'live-checkout-1' },
                ProductAction: { TotalAmount: 20, ProductList: [product] },
            });

            var event = window.braze.loggedEcommerceEvents[0];
            event.properties.checkout_id.should.equal('live-checkout-1');
            event.properties.products[0].image_url.should.equal(
                'https://example.com/hero.jpg'
            );
            (event.properties.metadata || {}).should.not.have.property(
                'test_cart_id'
            );
        });

        function processAddToCart(eventAttributes, product) {
            mParticle.forwarder.process({
                EventName: 'eCommerce - add_to_cart',
                EventDataType: MessageType.Commerce,
                EventCategory: CommerceEventType.ProductAddToCart,
                CurrencyCode: 'USD',
                SessionId: 'session-abc',
                EventAttributes: eventAttributes || {},
                ProductAction: {
                    TotalAmount: 20,
                    ProductList: [product || recommendedProduct()],
                },
            });
            return window.braze.loggedEcommerceEvents[0];
        }

        it('should read cart_id from the configured cartIdAttribute', function() {
            initRecommended({
                cartIdAttribute: attributeMapping('my_basket_ref'),
            });
            var event = processAddToCart({ my_basket_ref: 'basket-999' });
            event.properties.cart_id.should.equal('basket-999');
            // the mapped attribute is promoted, so it must not also sit in metadata
            (event.properties.metadata || {}).should.not.have.property(
                'my_basket_ref'
            );
        });

        it('should preserve configured identifier aliases on event types that do not promote them', function() {
            initRecommended({
                cartIdAttribute: attributeMapping('my_basket_ref'),
                checkoutIdAttribute: attributeMapping('my_checkout_ref'),
            });
            mParticle.forwarder.process({
                EventName: 'eCommerce - purchase',
                EventDataType: MessageType.Commerce,
                EventCategory: CommerceEventType.ProductPurchase,
                CurrencyCode: 'USD',
                EventAttributes: {
                    my_basket_ref: 'basket-999',
                    my_checkout_ref: 'checkout-9',
                },
                ProductAction: {
                    TransactionId: 'order-42',
                    TotalAmount: 20,
                    ProductList: [recommendedProduct()],
                },
            });
            var purchase = window.braze.loggedEcommerceEvents[0];
            purchase.properties.cart_id.should.equal('basket-999');
            purchase.properties.metadata.my_checkout_ref.should.equal(
                'checkout-9'
            );
            purchase.properties.metadata.should.not.have.property(
                'my_basket_ref'
            );

            mParticle.forwarder.process({
                EventName: 'eCommerce - refund',
                EventDataType: MessageType.Commerce,
                EventCategory: CommerceEventType.ProductRefund,
                CurrencyCode: 'USD',
                EventAttributes: { my_basket_ref: 'basket-999' },
                ProductAction: {
                    TransactionId: 'order-42',
                    TotalAmount: 20,
                    ProductList: [recommendedProduct()],
                },
            });
            window.braze.loggedEvents[0].eventProperties.metadata.my_basket_ref.should.equal(
                'basket-999'
            );
        });

        it('should read image_url and product_url from configured attributes', function() {
            initRecommended({
                imageUrlAttribute: attributeMapping('hero_shot'),
                productUrlAttribute: attributeMapping('pdp_link'),
            });
            var product = recommendedProduct();
            product.Attributes = {
                hero_shot: 'https://example.com/hero.jpg',
                pdp_link: 'https://example.com/pdp',
            };
            var lineItem = processAddToCart({}, product).properties.products[0];
            lineItem.image_url.should.equal('https://example.com/hero.jpg');
            lineItem.product_url.should.equal('https://example.com/pdp');
            // promoted to typed fields, so not duplicated in product metadata
            lineItem.metadata.should.not.have.property('hero_shot');
            lineItem.metadata.should.not.have.property('pdp_link');
        });

        // The image/product URL settings select a product attribute, so the live
        // config carries ProductAttributeSelector.Name rather than the event
        // maptype. maptype is ignored, so both must behave identically.
        it('should honor product-scoped maptype for URL attributes', function() {
            initRecommended({
                imageUrlAttribute: attributeMapping(
                    'hero_shot',
                    'ProductAttributeSelector.Name'
                ),
                productUrlAttribute: attributeMapping(
                    'pdp_link',
                    'ProductAttributeSelector.Name'
                ),
            });
            var product = recommendedProduct();
            product.Attributes = {
                hero_shot: 'https://example.com/hero.jpg',
                pdp_link: 'https://example.com/pdp',
            };
            var lineItem = processAddToCart({}, product).properties.products[0];
            lineItem.image_url.should.equal('https://example.com/hero.jpg');
            lineItem.product_url.should.equal('https://example.com/pdp');
        });

        // The configured name is prepended to the defaults rather than replacing
        // them, so a product that uses the conventional key still resolves when the
        // mapped attribute is absent.
        it('should fall back to default URL keys when the mapped attribute is absent', function() {
            initRecommended({
                imageUrlAttribute: attributeMapping(
                    'hero_shot',
                    'ProductAttributeSelector.Name'
                ),
            });
            var product = recommendedProduct();
            product.Attributes = {
                image_url: 'https://example.com/default.jpg',
            };
            var lineItem = processAddToCart({}, product).properties.products[0];
            lineItem.image_url.should.equal(
                'https://example.com/default.jpg'
            );
        });

        // The same setting delivered without HTML escaping must still work.
        it('should parse an attribute mapping that is not HTML escaped', function() {
            initRecommended({
                cartIdAttribute: JSON.stringify([
                    {
                        jsmap: null,
                        map: null,
                        maptype: 'EventAttributeClass.Name',
                        value: 'my_basket_ref',
                    },
                ]),
            });
            processAddToCart({
                my_basket_ref: 'basket-777',
            }).properties.cart_id.should.equal('basket-777');
        });

        // maptype is not inspected, so a new selector type added by the platform
        // cannot silently disable an otherwise valid mapping.
        it('should honor a mapping regardless of maptype', function() {
            initRecommended({
                cartIdAttribute: attributeMapping(
                    'my_basket_ref',
                    'SomeFutureClass.Name'
                ),
            });
            processAddToCart({
                my_basket_ref: 'basket-999',
            }).properties.cart_id.should.equal('basket-999');
        });

        it('should read subtotal_value from the configured subtotalValueAttribute', function() {
            initRecommended({
                subtotalValueAttribute: attributeMapping('order_subtotal'),
            });
            var event = processAddToCart({ order_subtotal: 42.5 });
            event.properties.subtotal_value.should.equal(42.5);
            // promoted to a typed field, so not duplicated in metadata
            (event.properties.metadata || {}).should.not.have.property(
                'order_subtotal'
            );
        });

        it('should fall back to default attribute names when settings are unset', function() {
            initRecommended({ cartIdAttribute: '[]', imageUrlAttribute: '[]' });
            var event = processAddToCart({ cart_id: 'cart-123' });
            event.properties.cart_id.should.equal('cart-123');
            event.properties.products[0].image_url.should.equal(
                'https://example.com/img.jpg'
            );
        });

        it('should ignore a malformed attribute mapping setting', function() {
            initRecommended({ cartIdAttribute: 'not-json' });
            var event = processAddToCart({ cart_id: 'cart-123' });
            event.properties.cart_id.should.equal('cart-123');
        });

        // Without this the kit generates a fresh id per event and Braze cannot
        // correlate a cart across add/remove/checkout/order.
        it('should fall back to the session id when no cart_id attribute exists', function() {
            initRecommended();
            var event = processAddToCart({});
            event.properties.cart_id.should.equal('session-abc');
        });

        it('should forward remove_from_cart as ecommerce.cart_updated with action remove', function() {
            mParticle.forwarder.process({
                EventName: 'eCommerce - remove_from_cart',
                EventDataType: MessageType.Commerce,
                EventCategory: CommerceEventType.ProductRemoveFromCart,
                CurrencyCode: 'USD',
                EventAttributes: { cart_id: 'cart-123' },
                ProductAction: { ProductList: [recommendedProduct()] },
            });
            window.braze.loggedEcommerceEvents.should.have.lengthOf(1);
            var event = window.braze.loggedEcommerceEvents[0];
            event.name.should.equal('ecommerce.cart_updated');
            event.properties.action.should.equal('remove');
        });

        it('should forward checkout as ecommerce.checkout_started', function() {
            mParticle.forwarder.process({
                EventName: 'eCommerce - checkout',
                EventDataType: MessageType.Commerce,
                EventCategory: CommerceEventType.ProductCheckout,
                CurrencyCode: 'USD',
                EventAttributes: {
                    checkout_id: 'checkout-9',
                    cart_id: 'cart-123',
                    total_discounts: '3.5',
                    subtotal_value: '18',
                },
                ProductAction: {
                    TotalAmount: 20,
                    ProductList: [recommendedProduct()],
                },
            });
            window.braze.loggedEcommerceEvents.should.have.lengthOf(1);
            var event = window.braze.loggedEcommerceEvents[0];
            event.name.should.equal('ecommerce.checkout_started');
            event.properties.checkout_id.should.equal('checkout-9');
            event.properties.cart_id.should.equal('cart-123');
            event.properties.total_value.should.equal(20);
            event.properties.subtotal_value.should.equal(18);
            event.properties.metadata.total_discounts.should.equal('3.5');
            event.properties.metadata.should.not.have.property('checkout_id');
            event.properties.metadata.should.not.have.property('cart_id');
            event.properties.metadata.should.not.have.property(
                'subtotal_value'
            );
        });

        it('should forward view_detail as one ecommerce.product_viewed per product', function() {
            mParticle.forwarder.process({
                EventName: 'eCommerce - view_detail',
                EventDataType: MessageType.Commerce,
                EventCategory: CommerceEventType.ProductViewDetail,
                CurrencyCode: 'USD',
                EventAttributes: {
                    cart_id: 'cart-123',
                    checkout_id: 'checkout-9',
                    total_discounts: '3.5',
                    subtotal_value: '18',
                },
                ProductAction: {
                    ProductList: [
                        recommendedProduct(),
                        {
                            Sku: 'sku2',
                            Name: 'Second',
                            Price: '5',
                            Quantity: 1,
                        },
                    ],
                },
            });
            window.braze.loggedEcommerceEvents.should.have.lengthOf(2);
            var first = window.braze.loggedEcommerceEvents[0];
            first.name.should.equal('ecommerce.product_viewed');
            first.properties.product_id.should.equal('sku1');
            first.properties.image_url.should.equal(
                'https://example.com/img.jpg'
            );
            first.properties.metadata.cart_id.should.equal('cart-123');
            first.properties.metadata.checkout_id.should.equal('checkout-9');
            first.properties.metadata.total_discounts.should.equal('3.5');
            first.properties.metadata.subtotal_value.should.equal(18);
            var second = window.braze.loggedEcommerceEvents[1];
            second.properties.product_id.should.equal('sku2');
            // variant_id falls back to sku when the product has no variant
            second.properties.variant_id.should.equal('sku2');
        });

        it('should forward purchase as ecommerce.order_placed', function() {
            mParticle.forwarder.process({
                EventName: 'eCommerce - purchase',
                EventDataType: MessageType.Commerce,
                EventCategory: CommerceEventType.ProductPurchase,
                CurrencyCode: 'USD',
                EventAttributes: {
                    cart_id: 'cart-123',
                    checkout_id: 'checkout-9',
                    total_discounts: '3.5',
                    subtotal_value: '40',
                },
                ProductAction: {
                    TransactionId: 'order-42',
                    TotalAmount: 50,
                    TaxAmount: 5,
                    ShippingAmount: 7,
                    Affiliation: 'the affiliation',
                    ProductList: [recommendedProduct()],
                },
            });
            window.braze.loggedEcommerceEvents.should.have.lengthOf(1);
            var event = window.braze.loggedEcommerceEvents[0];
            event.name.should.equal('ecommerce.order_placed');
            event.properties.order_id.should.equal('order-42');
            event.properties.cart_id.should.equal('cart-123');
            event.properties.total_value.should.equal(50);
            event.properties.total_discounts.should.equal(3.5);
            // tax/shipping/subtotal_value are recognized top-level attributes (Braze 6.9+)
            event.properties.tax.should.equal(5);
            event.properties.shipping.should.equal(7);
            event.properties.subtotal_value.should.equal(40);
            // affiliation has no typed field; preserved in metadata
            event.properties.metadata.affiliation.should.equal(
                'the affiliation'
            );
            // promoted top-level attrs must not be duplicated in metadata
            event.properties.metadata.should.not.have.property(
                'total_discounts'
            );
            event.properties.metadata.should.not.have.property(
                'subtotal_value'
            );
            event.properties.metadata.should.not.have.property('cart_id');
            event.properties.metadata.checkout_id.should.equal('checkout-9');
        });

        it('should send tax/shipping/subtotal_value as top-level attributes on cart_updated', function() {
            mParticle.forwarder.process({
                EventName: 'eCommerce - add_to_cart',
                EventDataType: MessageType.Commerce,
                EventCategory: CommerceEventType.ProductAddToCart,
                CurrencyCode: 'USD',
                EventAttributes: { cart_id: 'cart-123', subtotal_value: '40' },
                ProductAction: {
                    TotalAmount: 50,
                    TaxAmount: 5,
                    ShippingAmount: 7,
                    ProductList: [recommendedProduct()],
                },
            });
            var event = window.braze.loggedEcommerceEvents[0];
            event.name.should.equal('ecommerce.cart_updated');
            event.properties.tax.should.equal(5);
            event.properties.shipping.should.equal(7);
            event.properties.subtotal_value.should.equal(40);
        });

        it('should forward refund as an ecommerce.order_refunded custom event', function() {
            mParticle.forwarder.process({
                EventName: 'eCommerce - refund',
                EventDataType: MessageType.Commerce,
                EventCategory: CommerceEventType.ProductRefund,
                CurrencyCode: 'USD',
                EventAttributes: {
                    cart_id: 'cart-123',
                    checkout_id: 'checkout-9',
                    total_discounts: '3.5',
                    subtotal_value: '40',
                },
                ProductAction: {
                    TransactionId: 'order-42',
                    TotalAmount: 50,
                    TaxAmount: 5,
                    ShippingAmount: 7,
                    ProductList: [recommendedProduct()],
                },
            });
            // Refund has no typed Braze event; it is forwarded as a custom event.
            window.braze.should.have.property('logEcommerceEventCalled', false);
            window.braze.should.have.property('logCustomEventCalled', true);
            var loggedEvent = window.braze.loggedEvents[0];
            loggedEvent.name.should.equal('ecommerce.order_refunded');
            loggedEvent.eventProperties.order_id.should.equal('order-42');
            loggedEvent.eventProperties.source.should.equal('web');
            loggedEvent.eventProperties.products.should.have.lengthOf(1);
            loggedEvent.eventProperties.total_discounts.should.equal(3.5);
            loggedEvent.eventProperties.metadata.cart_id.should.equal(
                'cart-123'
            );
            loggedEvent.eventProperties.metadata.checkout_id.should.equal(
                'checkout-9'
            );
            loggedEvent.eventProperties.metadata.should.not.have.property(
                'total_discounts'
            );
            // order_refunded has no recognized top-level tax/shipping/subtotal_value,
            // so they are preserved in metadata rather than dropped.
            loggedEvent.eventProperties.metadata.tax.should.equal(5);
            loggedEvent.eventProperties.metadata.shipping.should.equal(7);
            loggedEvent.eventProperties.metadata.subtotal_value.should.equal(40);
        });

        it('should fall back to legacy forwarding when the toggle is off', function() {
            initRecommended({ useEcommerceRecommendedEvents: 'False' });
            mParticle.forwarder.process({
                EventName: 'eCommerce - purchase',
                EventDataType: MessageType.Commerce,
                EventCategory: CommerceEventType.ProductPurchase,
                CurrencyCode: 'USD',
                ProductAction: {
                    TransactionId: 'order-42',
                    TotalAmount: 50,
                    ProductList: [recommendedProduct()],
                },
            });
            window.braze.should.have.property('logEcommerceEventCalled', false);
            window.braze.should.have.property('logPurchaseEventCalled', true);
        });

        it('should fall back to legacy forwarding for unsupported actions', function() {
            mParticle.forwarder.process({
                EventName: 'eCommerce - add_to_wishlist',
                EventDataType: MessageType.Commerce,
                EventCategory: CommerceEventType.ProductAddToWishlist,
                CurrencyCode: 'USD',
                ProductAction: { ProductList: [recommendedProduct()] },
            });
            // add_to_wishlist is not a recommended eCommerce event
            window.braze.should.have.property('logEcommerceEventCalled', false);
            window.braze.should.have.property('logCustomEventCalled', true);
        });

        it('should fall back to legacy forwarding when the host Braze SDK lacks logEcommerceEvent', function() {
            delete window.braze.logEcommerceEvent;
            mParticle.forwarder.process({
                EventName: 'eCommerce - purchase',
                EventDataType: MessageType.Commerce,
                EventCategory: CommerceEventType.ProductPurchase,
                CurrencyCode: 'USD',
                ProductAction: {
                    TransactionId: 'order-42',
                    TotalAmount: 50,
                    ProductList: [recommendedProduct()],
                },
            });
            window.braze.should.have.property('logPurchaseEventCalled', true);
        });

        it('should fall back to a session/generated cart_id when none is provided', function() {
            mParticle.forwarder.process({
                EventName: 'eCommerce - add_to_cart',
                EventDataType: MessageType.Commerce,
                EventCategory: CommerceEventType.ProductAddToCart,
                CurrencyCode: 'USD',
                ProductAction: { ProductList: [recommendedProduct()] },
            });
            var event = window.braze.loggedEcommerceEvents[0];
            // Matches Android/iOS: cart_id always resolves (custom attr ->
            // session id -> generated id), never empty/undefined.
            event.properties.cart_id.should.be.a.String();
            event.properties.cart_id.should.not.be.empty();
        });

        it('should send an integer quantity even when the product quantity is fractional', function() {
            var product = recommendedProduct();
            product.Quantity = 2.9;
            mParticle.forwarder.process({
                EventName: 'eCommerce - add_to_cart',
                EventDataType: MessageType.Commerce,
                EventCategory: CommerceEventType.ProductAddToCart,
                CurrencyCode: 'USD',
                ProductAction: { ProductList: [product] },
            });
            var lineItem =
                window.braze.loggedEcommerceEvents[0].properties.products[0];
            lineItem.quantity.should.equal(2);
            Number.isInteger(lineItem.quantity).should.equal(true);
        });
    });

    describe('Managed V3 runtime forwarding filters and consent', function() {
        var capabilityCurrent;
        var consentMappingSetting = JSON.stringify([
            { map: 'ad_user_data', value: 'google_ad_user_data' },
            { map: 'ad_personalization', value: 'google_ad_personalization' },
        ]);

        function makeCapability(overrides) {
            var base = {
                schemaVersion: 1,
                runtimeClass: 'managed-v3',
                installationId: 'synthetic-install-v3',
                instanceName: 'default_instance',
                initGeneration: 7,
                kitInstanceToken: 'tok-7-1',
                isCurrent: function() {
                    return capabilityCurrent;
                },
            };
            if (overrides) {
                Object.keys(overrides).forEach(function(k) {
                    base[k] = overrides[k];
                });
            }
            return Object.freeze(base);
        }

        function makeProfileContext(overrides) {
            var base = {
                mpid: 'synthetic-mpid-a',
                approvedIdentities: Object.freeze({
                    customerid: 'synthetic-cust-a',
                }),
                selectedBrazeId: 'synthetic-cust-a',
                mappedConsentState: Object.freeze({
                    $google_ad_user_data: true,
                    $google_ad_personalization: true,
                }),
                hasConsentMappings: true,
                consentGeneration: 1,
                identityGeneration: 1,
                initGeneration: 7,
            };
            if (overrides) {
                Object.keys(overrides).forEach(function(k) {
                    base[k] = overrides[k];
                });
            }
            return Object.freeze(base);
        }

        function makeManagedBrazeMock(storage) {
            var customAttrWrites = [];
            var customAttrReturnValue = true;
            var customAttrThrow = false;
            var liveUserId = null;
            var inAppCallback = null;
            var mock = {
                initializeCalls: 0,
                unregisterPushCalls: [],
                wipeDataCalls: 0,
                changeUserCalls: [],
                openSessionCalls: 0,
                startedSessionUserIds: [],
                subscribeToInAppMessageCalls: 0,
                showInAppMessageCalls: 0,
                requestPushPermissionCalls: 0,
                logCustomEventCalls: [],
                setEmailCalls: [],
                customAttrWrites: customAttrWrites,
                requestImmediateDataFlushCalls: 0,
                pendingFlushCallback: null,
                disableSDKCalls: 0,
                InAppMessage: function(extras, buttons) {
                    this.extras = extras || {};
                    this.buttons = buttons || [];
                },
                isPushSupported: function() {
                    return true;
                },
                isPushPermissionGranted: function() {
                    return false;
                },
                isPushBlocked: function() {
                    return false;
                },
                triggerInAppMessage: function(msg) {
                    if (inAppCallback) {
                        inAppCallback(msg);
                    }
                },
                showInAppMessage: function() {
                    mock.showInAppMessageCalls += 1;
                },
                requestPushPermission: function() {
                    mock.requestPushPermissionCalls += 1;
                },
                setLiveUserId: function(id) {
                    liveUserId = id;
                },
                setCustomAttrBehavior: function(returnVal, shouldThrow) {
                    customAttrReturnValue = returnVal;
                    customAttrThrow = shouldThrow;
                },
                initialize: function() {
                    mock.initializeCalls += 1;
                    if (storage) {
                        liveUserId = storage.userId || null;
                    }
                    return true;
                },
                unregisterPush: function() {
                    mock.unregisterPushCalls.push(
                        storage ? storage.pushEndpoint || null : null
                    );
                    if (storage) {
                        storage.pushEndpoint = null;
                    }
                },
                wipeData: function() {
                    mock.wipeDataCalls += 1;
                    liveUserId = null;
                    inAppCallback = null;
                    if (storage) {
                        storage.userId = null;
                        storage.pushEndpoint = null;
                        if (Array.isArray(storage.pendingQueue)) {
                            storage.pendingQueue.length = 0;
                        }
                    }
                },
                addSdkMetadata: function() {},
                subscribeToInAppMessage: function(cb) {
                    mock.subscribeToInAppMessageCalls += 1;
                    inAppCallback = cb;
                },
                changeUser: function(id) {
                    mock.changeUserCalls.push(id);
                    liveUserId = id;
                    if (storage) {
                        storage.userId = id;
                    }
                },
                openSession: function() {
                    mock.openSessionCalls += 1;
                    mock.startedSessionUserIds.push(liveUserId);
                },
                logCustomEvent: function(name) {
                    mock.logCustomEventCalls.push(name);
                    return true;
                },
                requestImmediateDataFlush: function(cb) {
                    mock.requestImmediateDataFlushCalls += 1;
                    if (storage && storage.sessionExpired) {
                        mock.startedSessionUserIds.push(liveUserId);
                    }
                    var completeFlush = function(ok) {
                        if (
                            ok &&
                            storage &&
                            Array.isArray(storage.pendingQueue)
                        ) {
                            if (Array.isArray(storage.flushedQueue)) {
                                for (
                                    var i = 0;
                                    i < storage.pendingQueue.length;
                                    i++
                                ) {
                                    storage.flushedQueue.push(
                                        storage.pendingQueue[i]
                                    );
                                }
                            }
                            storage.pendingQueue.length = 0;
                        }
                        if (typeof cb === 'function') {
                            cb(ok);
                        }
                    };
                    if (storage && storage.flushMode === 'async') {
                        mock.pendingFlushCallback = completeFlush;
                        return;
                    }
                    if (storage && storage.flushMode === 'fail') {
                        completeFlush(false);
                        return;
                    }
                    completeFlush(true);
                },
                disableSDK: function() {
                    mock.disableSDKCalls += 1;
                },
                getUser: function() {
                    return {
                        getUserId: function() {
                            return liveUserId;
                        },
                        setEmail: function(email) {
                            mock.setEmailCalls.push(email);
                        },
                        setCustomUserAttribute: function(k, v) {
                            customAttrWrites.push({ key: k, value: v });
                            if (customAttrThrow) {
                                throw new Error('synthetic write error');
                            }
                            if (
                                customAttrReturnValue === true &&
                                storage &&
                                Array.isArray(storage.pendingQueue)
                            ) {
                                storage.pendingQueue.push({
                                    userId: liveUserId,
                                    key: k,
                                    value: v,
                                });
                            }
                            return customAttrReturnValue;
                        },
                    };
                },
            };
            return mock;
        }

        var savedForwarder;
        var savedIdentity;

        beforeEach(function() {
            capabilityCurrent = true;
            savedForwarder = mParticle.forwarder;
            savedIdentity = mParticle.Identity;
            window.braze = makeManagedBrazeMock();
            var regConfig = {};
            brazeInstance.register(regConfig);
            var BrazeKitCtor = regConfig.kits['Appboy-v6'].constructor;
            mParticle.forwarder = new BrazeKitCtor();
            mParticle.Identity = {
                getCurrentUser: function() {
                    throw new Error(
                        'managed V3 kit must not read global getCurrentUser'
                    );
                },
            };
        });

        afterEach(function() {
            mParticle.forwarder = savedForwarder;
            mParticle.Identity = savedIdentity;
        });

        it('initializes with permitted synthetic identities while keeping excluded values unavailable', function() {
            mParticle.forwarder._bindManagedCapability(makeCapability());
            mParticle.forwarder._setManagedProfileContext(
                makeProfileContext({
                    approvedIdentities: Object.freeze({
                        customerid: 'synthetic-cust-a',
                    }),
                    selectedBrazeId: 'synthetic-cust-a',
                })
            );

            var result = mParticle.forwarder.init(
                {
                    apiKey: 'synthetic-key',
                    userIdentificationType: 'CustomerId',
                    consentMappingSDK: consentMappingSetting,
                },
                function() {},
                false,
                null,
                {},
                []
            );

            result.should.equal('Successfully initialized: Appboy');
            window.braze.initializeCalls.should.equal(1);
            window.braze.changeUserCalls.should.eql(['synthetic-cust-a']);
            window.braze.setEmailCalls.should.eql([]);
            window.braze.openSessionCalls.should.equal(1);
        });

        it('starts anonymously when configured identity is absent and suppresses when consent is denied', function() {
            mParticle.forwarder._bindManagedCapability(makeCapability());
            mParticle.forwarder._setManagedProfileContext(
                makeProfileContext({
                    mappedConsentState: Object.freeze({
                        $google_ad_user_data: false,
                        $google_ad_personalization: true,
                    }),
                })
            );
            var deniedResult = mParticle.forwarder.init(
                {
                    apiKey: 'synthetic-key',
                    userIdentificationType: 'CustomerId',
                    consentMappingSDK: consentMappingSetting,
                },
                function() {},
                false,
                null,
                {},
                []
            );
            deniedResult.should.equal(
                'Suppressed managed initialization: Appboy'
            );
            window.braze.initializeCalls.should.equal(0);
            window.braze.openSessionCalls.should.equal(0);

            mParticle.forwarder._setManagedProfileContext(
                makeProfileContext({
                    selectedBrazeId: null,
                    approvedIdentities: Object.freeze({}),
                })
            );
            var anonResult = mParticle.forwarder.init(
                {
                    apiKey: 'synthetic-key',
                    userIdentificationType: 'CustomerId',
                },
                function() {},
                false,
                null,
                {},
                []
            );
            anonResult.should.equal('Successfully initialized: Appboy');
            window.braze.initializeCalls.should.equal(1);
            window.braze.changeUserCalls.should.eql([]);
            window.braze.openSessionCalls.should.equal(1);

            mParticle.forwarder.process({
                EventName: 'Anonymous Event',
                EventDataType: MessageType.PageEvent,
            });
            window.braze.logCustomEventCalls.should.eql(['Anonymous Event']);

            mParticle.forwarder._onManagedUserIdentified(
                makeProfileContext({
                    approvedIdentities: Object.freeze({
                        customerid: 'synthetic-cust-a',
                    }),
                    selectedBrazeId: 'synthetic-cust-a',
                    identityGeneration: 2,
                })
            );
            window.braze.changeUserCalls.should.eql(['synthetic-cust-a']);
        });

        it('rebinds anonymous profile on guest-checkout MPID switch without Braze ID and blocks identified-to-anonymous switch', function() {
            mParticle.forwarder._bindManagedCapability(makeCapability());
            mParticle.forwarder._setManagedProfileContext(
                makeProfileContext({
                    mpid: 'synthetic-mpid-anon',
                    selectedBrazeId: null,
                    approvedIdentities: Object.freeze({}),
                })
            );
            var initRes = mParticle.forwarder.init(
                {
                    apiKey: 'synthetic-key',
                    userIdentificationType: 'CustomerId',
                },
                function() {},
                false,
                null,
                {},
                []
            );
            initRes.should.equal('Successfully initialized: Appboy');
            window.braze.changeUserCalls.should.eql([]);

            // Guest-checkout login assigns a new MPID with email only (no CustomerId).
            mParticle.forwarder._onManagedUserIdentified(
                makeProfileContext({
                    mpid: 'synthetic-mpid-guest',
                    selectedBrazeId: null,
                    approvedIdentities: Object.freeze({
                        email: 'synthetic-guest@example.com',
                    }),
                    identityGeneration: 2,
                })
            );
            window.braze.changeUserCalls.should.eql([]);
            window.braze.setEmailCalls.should.eql([
                'synthetic-guest@example.com',
            ]);

            mParticle.forwarder.process({
                EventName: 'Guest Checkout Purchase',
                EventDataType: MessageType.PageEvent,
            });
            window.braze.logCustomEventCalls.should.eql([
                'Guest Checkout Purchase',
            ]);

            // Switching to a second distinct email-only MPID must not overwrite
            // the first guest account's email on the same anonymous Braze profile.
            mParticle.forwarder._onManagedUserIdentified(
                makeProfileContext({
                    mpid: 'synthetic-mpid-guest-2',
                    selectedBrazeId: null,
                    approvedIdentities: Object.freeze({
                        email: 'synthetic-guest-2@example.com',
                    }),
                    identityGeneration: 3,
                })
            );
            window.braze.setEmailCalls.should.eql([
                'synthetic-guest@example.com',
            ]);
            mParticle.forwarder.process({
                EventName: 'Blocked Second Guest',
                EventDataType: MessageType.PageEvent,
            });
            window.braze.logCustomEventCalls.should.eql([
                'Guest Checkout Purchase',
            ]);

            // Upgrade to an identified Braze profile, then switch to another MPID
            // without a Braze ID: must fail closed while live Braze holds cust-a.
            mParticle.forwarder._onManagedUserIdentified(
                makeProfileContext({
                    mpid: 'synthetic-mpid-identified',
                    selectedBrazeId: 'synthetic-cust-a',
                    approvedIdentities: Object.freeze({
                        customerid: 'synthetic-cust-a',
                    }),
                    identityGeneration: 4,
                })
            );
            window.braze.changeUserCalls.should.eql(['synthetic-cust-a']);

            mParticle.forwarder._onManagedUserIdentified(
                makeProfileContext({
                    mpid: 'synthetic-mpid-after-identified',
                    selectedBrazeId: null,
                    approvedIdentities: Object.freeze({
                        email: 'synthetic-other@example.com',
                    }),
                    identityGeneration: 5,
                })
            );
            window.braze.setEmailCalls.should.eql([
                'synthetic-guest@example.com',
            ]);
            mParticle.forwarder.process({
                EventName: 'Blocked After Identified',
                EventDataType: MessageType.PageEvent,
            });
            window.braze.logCustomEventCalls.should.eql([
                'Guest Checkout Purchase',
            ]);
        });

        it('handles profile switches A to B with scoped consent dedup and suppresses stale or denied switches', function() {
            mParticle.forwarder._bindManagedCapability(makeCapability());
            mParticle.forwarder._setManagedProfileContext(makeProfileContext());
            mParticle.forwarder.init(
                {
                    apiKey: 'synthetic-key',
                    userIdentificationType: 'CustomerId',
                    consentMappingSDK: consentMappingSetting,
                },
                function() {},
                false,
                null,
                {},
                []
            );
            window.braze.customAttrWrites.length.should.equal(2);

            // Switch A -> B with identical mapped consent values: must still write for B
            mParticle.forwarder._onManagedUserIdentified(
                makeProfileContext({
                    mpid: 'synthetic-mpid-b',
                    approvedIdentities: Object.freeze({
                        customerid: 'synthetic-cust-b',
                    }),
                    selectedBrazeId: 'synthetic-cust-b',
                    identityGeneration: 2,
                })
            );
            window.braze.changeUserCalls.should.eql([
                'synthetic-cust-a',
                'synthetic-cust-b',
            ]);
            window.braze.customAttrWrites.length.should.equal(4);

            // Stale identityGeneration must be ignored without disabling forwarding for active B
            mParticle.forwarder._onManagedUserIdentified(
                makeProfileContext({
                    mpid: 'synthetic-mpid-a',
                    selectedBrazeId: 'synthetic-cust-a',
                    identityGeneration: 1,
                })
            );
            window.braze.changeUserCalls.should.eql([
                'synthetic-cust-a',
                'synthetic-cust-b',
            ]);
            mParticle.forwarder.process({
                EventName: 'Active B Event',
                EventDataType: MessageType.PageEvent,
            });
            window.braze.logCustomEventCalls.should.eql(['Active B Event']);

            // Sibling switch changing live Braze userId suppresses managed forwarding
            window.braze.setLiveUserId('synthetic-sibling-user');
            mParticle.forwarder.process({
                EventName: 'Wrong Profile Event',
                EventDataType: MessageType.PageEvent,
            });
            window.braze.logCustomEventCalls.should.eql(['Active B Event']);

            // Switch to denied profile C must suppress changeUser and forwarding
            mParticle.forwarder._onManagedUserIdentified(
                makeProfileContext({
                    mpid: 'synthetic-mpid-c',
                    approvedIdentities: Object.freeze({
                        customerid: 'synthetic-cust-c',
                    }),
                    selectedBrazeId: 'synthetic-cust-c',
                    mappedConsentState: Object.freeze({
                        $google_ad_user_data: false,
                        $google_ad_personalization: true,
                    }),
                    identityGeneration: 3,
                })
            );
            window.braze.changeUserCalls.should.eql([
                'synthetic-cust-a',
                'synthetic-cust-b',
            ]);
            mParticle.forwarder.process({
                EventName: 'Denied C Event',
                EventDataType: MessageType.PageEvent,
            });
            window.braze.logCustomEventCalls.should.eql(['Active B Event']);

            // Capability invalidation (reset/re-init) suppresses forwarding
            window.braze.setLiveUserId('synthetic-cust-b');
            capabilityCurrent = false;
            mParticle.forwarder.process({
                EventName: 'Synthetic Event',
                EventDataType: MessageType.PageEvent,
            });
            window.braze.logCustomEventCalls.should.eql(['Active B Event']);
        });

        it('enqueues same-profile consent withdrawal locally only when all preconditions hold', function() {
            mParticle.forwarder._bindManagedCapability(makeCapability());
            mParticle.forwarder._setManagedProfileContext(makeProfileContext());
            mParticle.forwarder.init(
                {
                    apiKey: 'synthetic-key',
                    userIdentificationType: 'CustomerId',
                    consentMappingSDK: consentMappingSetting,
                },
                function() {},
                false,
                null,
                {},
                []
            );
            window.braze.customAttrWrites.length = 0;

            // Non-current profile B must not write to active A
            var otherProfileResult = mParticle.forwarder.onManagedConsentWithdrawal(
                Object.freeze({
                    mpid: 'synthetic-mpid-b',
                    approvedBrazeId: 'synthetic-cust-b',
                    revokedMappedPurposes: Object.freeze([
                        '$google_ad_user_data',
                    ]),
                    consentGeneration: 2,
                    initGeneration: 7,
                })
            );
            otherProfileResult.status.should.equal('not_queued');
            window.braze.customAttrWrites.should.eql([]);

            // Mismatched live getUserId must not write
            window.braze.setLiveUserId('synthetic-other-live-id');
            var mismatchResult = mParticle.forwarder.onManagedConsentWithdrawal(
                Object.freeze({
                    mpid: 'synthetic-mpid-a',
                    approvedBrazeId: 'synthetic-cust-a',
                    revokedMappedPurposes: Object.freeze([
                        '$google_ad_user_data',
                    ]),
                    consentGeneration: 2,
                    initGeneration: 7,
                })
            );
            mismatchResult.status.should.equal('not_queued');
            window.braze.customAttrWrites.should.eql([]);

            // Restored live getUserId with false return must stay not_queued
            window.braze.setLiveUserId('synthetic-cust-a');
            window.braze.setCustomAttrBehavior(false, false);
            var failedWriteResult = mParticle.forwarder.onManagedConsentWithdrawal(
                Object.freeze({
                    mpid: 'synthetic-mpid-a',
                    approvedBrazeId: 'synthetic-cust-a',
                    revokedMappedPurposes: Object.freeze([
                        '$google_ad_user_data',
                    ]),
                    consentGeneration: 3,
                    initGeneration: 7,
                })
            );
            failedWriteResult.status.should.equal('not_queued');

            // Successful write queues locally and gates ordinary forwarding
            window.braze.customAttrWrites.length = 0;
            window.braze.setCustomAttrBehavior(true, false);
            var queuedResult = mParticle.forwarder.onManagedConsentWithdrawal(
                Object.freeze({
                    mpid: 'synthetic-mpid-a',
                    approvedBrazeId: 'synthetic-cust-a',
                    revokedMappedPurposes: Object.freeze([
                        '$google_ad_user_data',
                    ]),
                    consentGeneration: 3,
                    initGeneration: 7,
                })
            );
            queuedResult.status.should.equal('queued_locally');
            window.braze.customAttrWrites.should.eql([
                { key: '$google_ad_user_data', value: false },
            ]);
            window.braze.requestImmediateDataFlushCalls.should.equal(0);
            window.braze.disableSDKCalls.should.equal(0);
            window.braze.openSessionCalls.should.equal(1);

            // Ordinary forwarding stays gated after withdrawal
            mParticle.forwarder.process({
                EventName: 'Post Withdrawal Event',
                EventDataType: MessageType.PageEvent,
            });
            window.braze.logCustomEventCalls.should.eql([]);

            // Re-granting mapped consent refreshes the running kit and restores forwarding
            mParticle.forwarder._onManagedConsentUpdate(
                makeProfileContext({ consentGeneration: 4 })
            );
            mParticle.forwarder.process({
                EventName: 'Regranted Event',
                EventDataType: MessageType.PageEvent,
            });
            window.braze.logCustomEventCalls.should.eql(['Regranted Event']);
        });

        it('fails managed startup without opening a session when Braze rejects the initial consent write', function() {
            window.braze.setCustomAttrBehavior(false, false);
            mParticle.forwarder._bindManagedCapability(makeCapability());
            mParticle.forwarder._setManagedProfileContext(makeProfileContext());

            var result = mParticle.forwarder.init(
                {
                    apiKey: 'synthetic-key',
                    userIdentificationType: 'CustomerId',
                    consentMappingSDK: consentMappingSetting,
                },
                function() {},
                false,
                null,
                {},
                []
            );

            result.should.equal('Failed to initialize: Appboy');
            window.braze.openSessionCalls.should.equal(0);
        });

        it('preserves legacy behavior unchanged when no managed capability is bound', function() {
            mParticle.Identity = {
                getCurrentUser: function() {
                    return {
                        getMPID: function() {
                            return 'legacy-mpid';
                        },
                        getUserIdentities: function() {
                            return {
                                userIdentities: {
                                    customerid: 'legacy-cust',
                                    email: 'legacy@example.invalid',
                                },
                            };
                        },
                        getConsentState: function() {
                            return null;
                        },
                    };
                },
            };

            var result = mParticle.forwarder.init(
                {
                    apiKey: 'synthetic-key',
                    userIdentificationType: 'CustomerId',
                },
                function() {},
                false,
                null,
                {},
                []
            );

            result.should.equal('Successfully initialized: Appboy');
            window.braze.initializeCalls.should.equal(1);
            window.braze.changeUserCalls.should.eql(['legacy-cust']);
            window.braze.setEmailCalls.should.eql(['legacy@example.invalid']);
        });

        it('validates the frozen envelope and builds filtered contexts via _onManagedRuntime', function() {
            var badEnv = Object.freeze({
                schemaVersion: 1,
                runtimeClass: 'managed-v3',
                installationId: 'synthetic-bad',
                kitDigests: { '28-v6': 'unfrozen-digest' },
            });
            mParticle.forwarder._instanceName = 'default_instance';
            mParticle.forwarder._initGeneration = 9;
            mParticle.forwarder._onManagedRuntime('b', badEnv, function() {
                return true;
            });
            var filteredUser = {
                getMPID: function() {
                    return 'synthetic-mpid-rt';
                },
                getUserIdentities: function() {
                    return {
                        userIdentities: { customerid: 'synthetic-cust-rt' },
                    };
                },
            };
            var grantedConsent = {
                getConsentState: function() {
                    return {
                        getGDPRConsentState: function() {
                            return {
                                ad_user_data: { Consented: true },
                                ad_personalization: { Consented: true },
                            };
                        },
                    };
                },
            };
            mParticle.forwarder._onManagedRuntime(
                'i',
                filteredUser,
                grantedConsent,
                true
            );
            var suppressed = mParticle.forwarder.init(
                {
                    apiKey: 'synthetic-key',
                    userIdentificationType: 'CustomerId',
                    consentMappingSDK: consentMappingSetting,
                },
                function() {},
                false,
                null,
                {},
                []
            );
            suppressed.should.equal('Suppressed managed initialization: Appboy');
            window.braze.initializeCalls.should.equal(0);

            var validEnv = Object.freeze({
                schemaVersion: 1,
                runtimeClass: 'managed-v3',
                installationId: 'synthetic-install-rt',
                kitDigests: Object.freeze({ '28-v6': 'a'.repeat(64) }),
            });
            mParticle.forwarder._onManagedRuntime('b', validEnv, function() {
                return capabilityCurrent;
            });
            mParticle.forwarder._onManagedRuntime(
                'i',
                filteredUser,
                grantedConsent,
                true
            );
            var ok = mParticle.forwarder.init(
                {
                    apiKey: 'synthetic-key',
                    userIdentificationType: 'CustomerId',
                    consentMappingSDK: consentMappingSetting,
                },
                function() {},
                false,
                null,
                {},
                []
            );
            ok.should.equal('Successfully initialized: Appboy');
            window.braze.initializeCalls.should.equal(1);
            window.braze.changeUserCalls.should.eql(['synthetic-cust-rt']);

            var revokedConsent = {
                getGDPRConsentState: function() {
                    return {
                        ad_user_data: { Consented: false },
                        ad_personalization: { Consented: true },
                    };
                },
            };
            window.braze.customAttrWrites.length = 0;
            mParticle.forwarder._onManagedRuntime(
                'w',
                filteredUser,
                revokedConsent,
                false,
                true
            );
            window.braze.customAttrWrites.should.eql([
                { key: '$google_ad_user_data', value: false },
            ]);
        });

        it('suppresses managed startup when initOptions withdraws consent re-entrantly', function() {
            var validEnv = Object.freeze({
                schemaVersion: 1,
                runtimeClass: 'managed-v3',
                installationId: 'synthetic-install-reentrant',
                kitDigests: Object.freeze({ '28-v6': 'a'.repeat(64) }),
            });
            mParticle.forwarder._instanceName = 'default_instance';
            mParticle.forwarder._initGeneration = 11;
            mParticle.forwarder._onManagedRuntime('b', validEnv, function() {
                return capabilityCurrent;
            });
            var filteredUser = {
                getMPID: function() {
                    return 'synthetic-mpid-reentrant';
                },
                getUserIdentities: function() {
                    return {
                        userIdentities: { customerid: 'synthetic-cust-re' },
                    };
                },
            };
            var grantedConsent = {
                getConsentState: function() {
                    return {
                        getGDPRConsentState: function() {
                            return {
                                ad_user_data: { Consented: true },
                                ad_personalization: { Consented: true },
                            };
                        },
                    };
                },
            };
            var revokedConsent = {
                getGDPRConsentState: function() {
                    return {
                        ad_user_data: { Consented: false },
                        ad_personalization: { Consented: true },
                    };
                },
            };
            mParticle.forwarder._onManagedRuntime(
                'i',
                filteredUser,
                grantedConsent,
                true
            );
            var settings = {
                apiKey: 'synthetic-key',
                userIdentificationType: 'CustomerId',
                consentMappingSDK: consentMappingSetting,
            };
            var initOptionsCalled = false;
            var result = mParticle.forwarder.init(
                settings,
                function() {},
                false,
                null,
                {},
                [],
                null,
                null,
                {
                    '28': {
                        initOptions: function() {
                            initOptionsCalled = true;
                            mParticle.forwarder._onManagedRuntime(
                                'i',
                                filteredUser,
                                revokedConsent,
                                true
                            );
                            mParticle.forwarder.init(
                                settings,
                                function() {},
                                false,
                                null,
                                {},
                                []
                            );
                            mParticle.forwarder._onManagedRuntime(
                                'w',
                                filteredUser,
                                revokedConsent,
                                false,
                                true
                            );
                        },
                    },
                }
            );
            initOptionsCalled.should.equal(true);
            result.should.equal('Suppressed managed initialization: Appboy');
            window.braze.initializeCalls.should.equal(0);
            window.braze.openSessionCalls.should.equal(0);
            window.braze.customAttrWrites.should.eql([]);
        });

        it('closes in-app message and pending push-primer guards immediately on runtime opt-out', function() {
            var validEnv = Object.freeze({
                schemaVersion: 1,
                runtimeClass: 'managed-v3',
                installationId: 'synthetic-install-optout',
                kitDigests: Object.freeze({ '28-v6': 'a'.repeat(64) }),
            });
            mParticle.forwarder._instanceName = 'default_instance';
            mParticle.forwarder._initGeneration = 12;
            mParticle.forwarder._onManagedRuntime('b', validEnv, function() {
                return capabilityCurrent;
            });
            var filteredUser = {
                getMPID: function() {
                    return 'synthetic-mpid-optout';
                },
                getUserIdentities: function() {
                    return {
                        userIdentities: { customerid: 'synthetic-cust-optout' },
                    };
                },
            };
            mParticle.forwarder._onManagedRuntime(
                'i',
                filteredUser,
                null,
                true
            );
            var result = mParticle.forwarder.init(
                {
                    apiKey: 'synthetic-key',
                    userIdentificationType: 'CustomerId',
                    register_inapp: 'True',
                },
                function() {},
                false,
                null,
                {},
                []
            );
            result.should.equal('Successfully initialized: Appboy');

            var buttonClickCb = null;
            var primerMsg = new window.braze.InAppMessage(
                { 'msg-id': 'push-primer' },
                [
                    {
                        subscribeToClickedEvent: function(cb) {
                            buttonClickCb = cb;
                        },
                    },
                ]
            );
            window.braze.triggerInAppMessage(primerMsg);
            window.braze.showInAppMessageCalls.should.equal(1);

            // Runtime opt-out via managed lifecycle
            mParticle.forwarder._onManagedRuntime('c');

            // Pending push-primer click must be blocked after opt-out
            buttonClickCb();
            window.braze.requestPushPermissionCalls.should.equal(0);

            // Subsequent incoming in-app message must also be blocked
            var nextMsg = new window.braze.InAppMessage({}, []);
            window.braze.triggerInAppMessage(nextMsg);
            window.braze.showInAppMessageCalls.should.equal(1);
        });

        it('defers post-logout anonymous startup without flushing or wiping a retained prior Braze account and preserves queued withdrawals', function() {
            var persistedStorage = {
                userId: null,
                pushEndpoint: 'https://push.example.invalid/prior-sub',
                pendingQueue: [],
                flushedQueue: [],
                sessionExpired: false,
            };
            window.braze = makeManagedBrazeMock(persistedStorage);

            // Prior identified session persists user ID and queues a consent withdrawal
            mParticle.forwarder._bindManagedCapability(makeCapability());
            mParticle.forwarder._setManagedProfileContext(
                makeProfileContext({
                    mpid: 'synthetic-mpid-prior',
                    approvedIdentities: Object.freeze({
                        customerid: 'synthetic-cust-prior',
                    }),
                    selectedBrazeId: 'synthetic-cust-prior',
                    isLoggedIn: true,
                })
            );
            var priorResult = mParticle.forwarder.init(
                {
                    apiKey: 'synthetic-key',
                    userIdentificationType: 'CustomerId',
                    consentMappingSDK: consentMappingSetting,
                },
                function() {},
                false,
                null,
                {},
                []
            );
            priorResult.should.equal('Successfully initialized: Appboy');
            persistedStorage.userId.should.equal('synthetic-cust-prior');
            persistedStorage.pendingQueue.length = 0;

            var withdrawal = mParticle.forwarder.onManagedConsentWithdrawal(
                Object.freeze({
                    mpid: 'synthetic-mpid-prior',
                    approvedBrazeId: 'synthetic-cust-prior',
                    revokedMappedPurposes: Object.freeze([
                        '$google_ad_user_data',
                    ]),
                    consentGeneration: 2,
                    initGeneration: 7,
                })
            );
            withdrawal.status.should.equal('queued_locally');
            persistedStorage.pendingQueue.should.eql([
                {
                    userId: 'synthetic-cust-prior',
                    key: '$google_ad_user_data',
                    value: false,
                },
            ]);

            // Simulate logout, inactivity timeout (expired saved session), and fresh page load
            persistedStorage.sessionExpired = true;
            window.braze = makeManagedBrazeMock(persistedStorage);
            var regConfig = {};
            brazeInstance.register(regConfig);
            var BrazeKitCtor = regConfig.kits['Appboy-v6'].constructor;
            mParticle.forwarder = new BrazeKitCtor();
            mParticle.forwarder._bindManagedCapability(makeCapability());
            mParticle.forwarder._setManagedProfileContext(
                makeProfileContext({
                    mpid: 'synthetic-mpid-anon-after-logout',
                    approvedIdentities: Object.freeze({}),
                    selectedBrazeId: null,
                    isLoggedIn: false,
                })
            );

            var anonResult = mParticle.forwarder.init(
                {
                    apiKey: 'synthetic-key',
                    userIdentificationType: 'CustomerId',
                },
                function() {},
                false,
                null,
                {},
                []
            );

            anonResult.should.equal('Successfully initialized: Appboy');
            window.braze.initializeCalls.should.equal(1);
            window.braze.unregisterPushCalls.should.eql([
                'https://push.example.invalid/prior-sub',
            ]);
            window.braze.requestImmediateDataFlushCalls.should.equal(0);
            window.braze.wipeDataCalls.should.equal(0);
            window.braze.openSessionCalls.should.equal(0);
            window.braze.startedSessionUserIds.should.eql([]);
            persistedStorage.pendingQueue.should.eql([
                {
                    userId: 'synthetic-cust-prior',
                    key: '$google_ad_user_data',
                    value: false,
                },
            ]);

            // Anonymous events are not attributed to the retained prior account
            mParticle.forwarder.process({
                EventName: 'Deferred Post Logout Anon Event',
                EventDataType: MessageType.PageEvent,
            });
            window.braze.logCustomEventCalls.should.eql([]);

            // Routine anonymous consent and identify updates keep deferral intact
            mParticle.forwarder._onManagedConsentUpdate(
                makeProfileContext({
                    mpid: 'synthetic-mpid-anon-after-logout',
                    approvedIdentities: Object.freeze({}),
                    selectedBrazeId: null,
                    isLoggedIn: false,
                    consentGeneration: 2,
                })
            );
            mParticle.forwarder._onManagedUserIdentified(
                makeProfileContext({
                    mpid: 'synthetic-mpid-anon-after-logout',
                    approvedIdentities: Object.freeze({}),
                    selectedBrazeId: null,
                    isLoggedIn: false,
                    identityGeneration: 2,
                })
            );
            window.braze.requestImmediateDataFlushCalls.should.equal(0);
            window.braze.wipeDataCalls.should.equal(0);
            window.braze.openSessionCalls.should.equal(0);
            window.braze.startedSessionUserIds.should.eql([]);

            // Subsequent login recovers cleanly via changeUser without wiping prior queue
            mParticle.forwarder._onManagedUserIdentified(
                makeProfileContext({
                    mpid: 'synthetic-mpid-b',
                    approvedIdentities: Object.freeze({
                        customerid: 'synthetic-cust-b',
                    }),
                    selectedBrazeId: 'synthetic-cust-b',
                    isLoggedIn: true,
                    identityGeneration: 3,
                })
            );
            window.braze.changeUserCalls.should.eql(['synthetic-cust-b']);
            window.braze.openSessionCalls.should.equal(1);
            window.braze.startedSessionUserIds.should.eql(['synthetic-cust-b']);
            window.braze.wipeDataCalls.should.equal(0);
            persistedStorage.pendingQueue.length.should.equal(1);

            mParticle.forwarder.process({
                EventName: 'Recovered Login Event',
                EventDataType: MessageType.PageEvent,
            });
            window.braze.logCustomEventCalls.should.eql([
                'Recovered Login Event',
            ]);
        });

        it('opens an anonymous session once retained Braze user state is cleared', function() {
            var persistedStorage = {
                userId: 'synthetic-cust-prior',
                sessionExpired: true,
            };
            window.braze = makeManagedBrazeMock(persistedStorage);

            mParticle.forwarder._bindManagedCapability(makeCapability());
            mParticle.forwarder._setManagedProfileContext(
                makeProfileContext({
                    mpid: 'synthetic-mpid-anon-deferred',
                    approvedIdentities: Object.freeze({}),
                    selectedBrazeId: null,
                    isLoggedIn: false,
                })
            );

            var initRes = mParticle.forwarder.init(
                {
                    apiKey: 'synthetic-key',
                    userIdentificationType: 'CustomerId',
                },
                function() {},
                false,
                null,
                {},
                []
            );
            initRes.should.equal('Successfully initialized: Appboy');
            window.braze.openSessionCalls.should.equal(0);
            window.braze.startedSessionUserIds.should.eql([]);

            // Once Braze storage has no retained user ID, anonymous startup succeeds
            persistedStorage.userId = null;
            window.braze.setLiveUserId(null);
            var recovered = mParticle.forwarder._onManagedConsentUpdate(
                makeProfileContext({
                    mpid: 'synthetic-mpid-anon-deferred',
                    approvedIdentities: Object.freeze({}),
                    selectedBrazeId: null,
                    isLoggedIn: false,
                    consentGeneration: 2,
                })
            );
            recovered.should.equal(true);
            window.braze.openSessionCalls.should.equal(1);
            window.braze.startedSessionUserIds.should.eql([null]);

            mParticle.forwarder.process({
                EventName: 'Clean Anon Event',
                EventDataType: MessageType.PageEvent,
            });
            window.braze.logCustomEventCalls.should.eql(['Clean Anon Event']);
        });

        it('preserves unfinished login deferred init when a consent write fails and completes startup on retry', function() {
            var persistedStorage = {
                userId: 'synthetic-cust-prior',
                pushEndpoint: 'https://push.example.invalid/prior-sub',
                sessionExpired: true,
            };
            window.braze = makeManagedBrazeMock(persistedStorage);

            mParticle.forwarder._bindManagedCapability(makeCapability());
            mParticle.forwarder._setManagedProfileContext(
                makeProfileContext({
                    mpid: 'synthetic-mpid-anon-deferred',
                    approvedIdentities: Object.freeze({}),
                    selectedBrazeId: null,
                    isLoggedIn: false,
                })
            );

            var initRes = mParticle.forwarder.init(
                {
                    apiKey: 'synthetic-key',
                    userIdentificationType: 'CustomerId',
                    consentMappingSDK: consentMappingSetting,
                },
                function() {},
                false,
                null,
                {},
                []
            );
            initRes.should.equal('Successfully initialized: Appboy');
            window.braze.openSessionCalls.should.equal(0);

            window.braze.setCustomAttrBehavior(false, false);
            mParticle.forwarder._onManagedUserIdentified(
                makeProfileContext({
                    mpid: 'synthetic-mpid-b',
                    approvedIdentities: Object.freeze({
                        customerid: 'synthetic-cust-b',
                    }),
                    selectedBrazeId: 'synthetic-cust-b',
                    isLoggedIn: true,
                    identityGeneration: 2,
                })
            );
            window.braze.changeUserCalls.should.eql(['synthetic-cust-b']);
            window.braze.openSessionCalls.should.equal(0);
            window.braze.subscribeToInAppMessageCalls.should.equal(0);

            mParticle.forwarder.process({
                EventName: 'Blocked Before Session Event',
                EventDataType: MessageType.PageEvent,
            });
            window.braze.logCustomEventCalls.should.eql([]);

            window.braze.setCustomAttrBehavior(true, false);
            var recovered = mParticle.forwarder._onManagedConsentUpdate(
                makeProfileContext({
                    mpid: 'synthetic-mpid-b',
                    approvedIdentities: Object.freeze({
                        customerid: 'synthetic-cust-b',
                    }),
                    selectedBrazeId: 'synthetic-cust-b',
                    isLoggedIn: true,
                    consentGeneration: 2,
                    identityGeneration: 2,
                })
            );
            recovered.should.equal(true);
            window.braze.subscribeToInAppMessageCalls.should.equal(1);
            window.braze.openSessionCalls.should.equal(1);
            window.braze.startedSessionUserIds.should.eql(['synthetic-cust-b']);

            mParticle.forwarder.process({
                EventName: 'Recovered Login Retry Event',
                EventDataType: MessageType.PageEvent,
            });
            window.braze.logCustomEventCalls.should.eql([
                'Recovered Login Retry Event',
            ]);
        });

        it('preserves unfinished anonymous deferred init when a consent write fails and completes startup on retry', function() {
            var persistedStorage = {
                userId: 'synthetic-cust-prior',
                sessionExpired: true,
            };
            window.braze = makeManagedBrazeMock(persistedStorage);

            mParticle.forwarder._bindManagedCapability(makeCapability());
            mParticle.forwarder._setManagedProfileContext(
                makeProfileContext({
                    mpid: 'synthetic-mpid-anon-retry',
                    approvedIdentities: Object.freeze({}),
                    selectedBrazeId: null,
                    isLoggedIn: false,
                })
            );

            var initRes = mParticle.forwarder.init(
                {
                    apiKey: 'synthetic-key',
                    userIdentificationType: 'CustomerId',
                    consentMappingSDK: consentMappingSetting,
                },
                function() {},
                false,
                null,
                {},
                []
            );
            initRes.should.equal('Successfully initialized: Appboy');
            window.braze.openSessionCalls.should.equal(0);

            persistedStorage.userId = null;
            window.braze.setLiveUserId(null);
            window.braze.setCustomAttrBehavior(false, false);
            var firstTry = mParticle.forwarder._onManagedConsentUpdate(
                makeProfileContext({
                    mpid: 'synthetic-mpid-anon-retry',
                    approvedIdentities: Object.freeze({}),
                    selectedBrazeId: null,
                    isLoggedIn: false,
                    consentGeneration: 2,
                })
            );
            firstTry.should.equal(false);
            window.braze.openSessionCalls.should.equal(0);
            window.braze.subscribeToInAppMessageCalls.should.equal(0);

            window.braze.setCustomAttrBehavior(true, false);
            var secondTry = mParticle.forwarder._onManagedConsentUpdate(
                makeProfileContext({
                    mpid: 'synthetic-mpid-anon-retry',
                    approvedIdentities: Object.freeze({}),
                    selectedBrazeId: null,
                    isLoggedIn: false,
                    consentGeneration: 3,
                })
            );
            secondTry.should.equal(true);
            window.braze.subscribeToInAppMessageCalls.should.equal(1);
            window.braze.openSessionCalls.should.equal(1);
            window.braze.startedSessionUserIds.should.eql([null]);

            mParticle.forwarder.process({
                EventName: 'Clean Anon Retry Event',
                EventDataType: MessageType.PageEvent,
            });
            window.braze.logCustomEventCalls.should.eql([
                'Clean Anon Retry Event',
            ]);
        });

        it('does not wipe retained Braze state when a signed-in visitor has their configured identity filtered out', function() {
            var persistedStorage = {
                userId: 'synthetic-cust-signed-in',
                pushEndpoint: 'https://push.example.invalid/signed-in-sub',
            };
            window.braze = makeManagedBrazeMock(persistedStorage);

            mParticle.forwarder._bindManagedCapability(makeCapability());
            mParticle.forwarder._setManagedProfileContext(
                makeProfileContext({
                    mpid: 'synthetic-mpid-signed-in-filtered',
                    approvedIdentities: Object.freeze({}),
                    selectedBrazeId: null,
                    isLoggedIn: true,
                })
            );

            var result = mParticle.forwarder.init(
                {
                    apiKey: 'synthetic-key',
                    userIdentificationType: 'CustomerId',
                },
                function() {},
                false,
                null,
                {},
                []
            );

            result.should.equal('Failed to initialize: Appboy');
            window.braze.wipeDataCalls.should.equal(0);
            window.braze.unregisterPushCalls.should.eql([]);
            persistedStorage.userId.should.equal('synthetic-cust-signed-in');
            persistedStorage.pushEndpoint.should.equal(
                'https://push.example.invalid/signed-in-sub'
            );
            window.braze.openSessionCalls.should.equal(0);
            window.braze.startedSessionUserIds.should.eql([]);
        });
    });
});
