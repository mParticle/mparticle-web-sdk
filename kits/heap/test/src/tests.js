/* eslint-disable no-undef*/
describe('Heap Forwarder', function () {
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
            Impression: 22,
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
            };
        },
    };
    // -------------------START EDITING BELOW:-----------------------
    var MockHeapForwarder = function () {
        var self = this;

        // create properties for each type of event you want tracked, see below for examples
        this.trackCalled = false;
        this.logPurchaseEventCalled = false;
        this.addUserPropertiesCalled = false;
        this.loadCalled = false;
        this.identifyCalled = false;
        this.initializeCalled = false;

        this.trackCustomName = null;
        this.logPurchaseName = null;
        this.identity = null;
        this.userAttributes = {};
        this.userIdField = null;

        this.events = [];
        this.eventProperties = [];
        this.purchaseEventProperties = [];
        this.userPropertyCalls = [];

        // stub your different methods to ensure they are being called properly
        this.initialize = function (appId, apiKey) {
            self.initializeCalled = true;
            self.apiKey = apiKey;
        };

        this.identify = function (identity) {
            self.identity = identity;
            self.identifyCalled = true;
        };

        this.getIdentity = function () {
            return self.identity;
        };

        this.resetIdentity = function () {
            self.identity = null;
        };

        this.addUserProperties = function (properties) {
            var snapshot = {};
            for (var prop in properties) {
                if (properties.hasOwnProperty(prop)) {
                    snapshot[prop] = properties[prop];
                }
            }
            self.addUserPropertiesCalled = true;
            self.userAttributes = properties;
            self.userPropertyCalls.push({
                identity: self.identity,
                properties: snapshot,
            });
        };

        this.track = function (eventName, eventAttributes) {
            this.trackCalled = true;
            this.events.push(eventName);
            this.eventProperties.push(eventAttributes);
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

    before(function () {});

    beforeEach(function () {
        window.MockHeapForwarder = new MockHeapForwarder();
        // Include any specific settings that is required for initializing your SDK here
        var sdkSettings = {
            clientKey: '123456',
            applicationId: 'test-app-id',
            userIdentificationType: 'customerid',
            forwardWebRequestsServerSide: false,
        };

        // You may require userAttributes or userIdentities to be passed into initialization
        var userAttributes = {
            color: 'green',
        };
        var userIdentities = [
            {
                Identity: 'customerId',
                Type: IdentityType.CustomerId,
            },
            {
                Identity: 'email',
                Type: IdentityType.Email,
            },
            {
                Identity: 'facebook',
                Type: IdentityType.Facebook,
            },
        ];

        // The third argument here is a boolean to indicate that the integration is in test mode to avoid loading any third party scripts. Do not change this value.
        mParticle.forwarder.init(
            sdkSettings,
            reportService.cb,
            true,
            null,
            userAttributes,
            userIdentities
        );
    });

    it('should initialize Heap', function (done) {
        mParticle.forwarder.init({
            applicationId: 'test-app-id',
            forwardWebRequestsServerSide: false,
        });

        window.heap.should.be.ok;
        window.heap.track.should.be.ok;
        // The Heap SDK initializes with a stubbed object that contains
        //  `envId: <app-id>` but will be replaced by `applicationId: <app-id>` once
        //  Heap fully initializes. For the purposes of our test framework,
        // we test to make sure the stubbed methods are initialized.
        window.heap.envId.should.equal('test-app-id');
        done();
    });

    describe('UserIdentification', function () {
        it('should log the correct identity to heap based on the forwarder settings', function (done) {
            window.heap = new MockHeapForwarder();

            mParticle.forwarder.init({
                applicationId: 'test-app-id',
                userIdentificationType: 'customerid',
            });

            var user = {
                getUserIdentities: function () {
                    return {
                        userIdentities: {
                            customerid: 'cid123',
                        },
                    };
                },
            };
            mParticle.forwarder.onUserIdentified(user);

            window.heap.getIdentity.should.be.ok;
            window.heap.getIdentity().should.equal('cid123');
            done();
        });

        it('should return a null identity on logout', function (done) {
            mParticle.forwarder.init({
                applicationId: 'test-app-id',
                userIdentificationType: 'customerid',
            });

            var user = {
                getUserIdentities: function () {
                    return {
                        userIdentities: {
                            customerid: 'cid123',
                        },
                    };
                },
            };
            mParticle.forwarder.onUserIdentified(user);

            window.heap.should.be.ok;
            window.heap.getIdentity().should.equal('cid123');

            mParticle.forwarder.onLogoutComplete();

            expect(window.heap.getIdentity()).to.be.null
            done();
        });
    });

    describe('UserAttributeProcessing', function () {
        it('should log all user attributes when one is added', function (done) {
            mParticle.forwarder.setUserAttribute('newKey', 'newValue');

            window.heap.addUserPropertiesCalled.should.equal(true);
            done();
        });

        it('should log user attributes when one is removed', function (done) {
            mParticle.forwarder.setUserAttribute('newKey2', 'newValue2');

            window.heap.userAttributes.newKey2.should.exist;
            window.heap.userAttributes.newKey.should.exist;

            mParticle.forwarder.removeUserAttribute('newKey');

            Object.keys(window.heap.userAttributes).length.should.equal(1);
            window.heap.addUserPropertiesCalled.should.equal(true);
            done();
        });

        it('should not send a logged-out user\'s attributes to the next user', function (done) {
            window.heap = new MockHeapForwarder();
            var forwarder = new mParticle.forwarder.constructor();
            forwarder.init(
                {
                    applicationId: 'test-app-id',
                    userIdentificationType: 'customerid',
                    forwardWebRequestsServerSide: false,
                },
                reportService.cb,
                false
            );
            forwarder.onUserIdentified({
                getUserIdentities: function () {
                    return {
                        userIdentities: {
                            customerid: 'user-a',
                        },
                    };
                },
            });
            forwarder.setUserAttribute('previousUserKey', 'previousUserValue');

            var logoutResult = forwarder.onLogoutComplete();
            logoutResult.should.equal(
                'Successfully called onLogoutComplete on forwarder Heap'
            );
            forwarder.setUserAttribute('nextUserKey', 'nextUserValue');

            window.heap.userPropertyCalls.should.eql([
                {
                    identity: 'user-a',
                    properties: {
                        previousUserKey: 'previousUserValue',
                    },
                },
                {
                    identity: null,
                    properties: {
                        nextUserKey: 'nextUserValue',
                    },
                },
            ]);
            done();
        });

        it('should remove an attribute on a fresh kit before any set or logout', function (done) {
            window.heap = new MockHeapForwarder();
            var freshForwarder = new mParticle.forwarder.constructor();
            freshForwarder.init(
                {
                    applicationId: 'test-app-id',
                    userIdentificationType: 'customerid',
                    forwardWebRequestsServerSide: false,
                },
                reportService.cb,
                false
            );

            var removeResult =
                freshForwarder.removeUserAttribute('nonExistentKey');

            removeResult.should.equal(
                'Successfully removed user attribute on forwarder Heap'
            );
            window.heap.userPropertyCalls.should.eql([
                {
                    identity: null,
                    properties: {},
                },
            ]);
            done();
        });

        it('should not send a logged-out user\'s attributes when removing an attribute after logout', function (done) {
            window.heap = new MockHeapForwarder();
            var forwarder = new mParticle.forwarder.constructor();
            forwarder.init(
                {
                    applicationId: 'test-app-id',
                    userIdentificationType: 'customerid',
                    forwardWebRequestsServerSide: false,
                },
                reportService.cb,
                false
            );
            forwarder.setUserAttribute('previousUserKey', 'previousUserValue');

            forwarder.onLogoutComplete();
            var removeResult = forwarder.removeUserAttribute('nonExistentKey');

            removeResult.should.equal(
                'Successfully removed user attribute on forwarder Heap'
            );
            window.heap.userPropertyCalls.should.eql([
                {
                    identity: null,
                    properties: {
                        previousUserKey: 'previousUserValue',
                    },
                },
                {
                    identity: null,
                    properties: {},
                },
            ]);
            done();
        });

        it('should suspend forwarding when window.heap.resetIdentity throws until a safe identity is established', function (done) {
            window.heap = new MockHeapForwarder();
            var forwarder = new mParticle.forwarder.constructor();
            forwarder.init(
                {
                    applicationId: 'test-app-id',
                    userIdentificationType: 'customerid',
                    forwardWebRequestsServerSide: false,
                },
                reportService.cb,
                false
            );
            forwarder.onUserIdentified({
                getUserIdentities: function () {
                    return {
                        userIdentities: {
                            customerid: 'user-a',
                        },
                    };
                },
            });
            forwarder.setUserAttribute('previousUserKey', 'previousUserValue');
            window.heap.resetIdentity = function () {
                throw new Error('heap reset failed');
            };

            var logoutResult = forwarder.onLogoutComplete();
            logoutResult.should.have.property('error');
            window.heap.getIdentity().should.equal('user-a');

            var anonSetResult = forwarder.setUserAttribute(
                'anonKey',
                'anonValue'
            );
            anonSetResult.should.contain(
                'Error setting user attribute on forwarder Heap'
            );
            forwarder.process({
                EventDataType: MessageType.PageEvent,
                EventName: 'Blocked Event',
                EventAttributes: {},
            });

            window.heap.userPropertyCalls.length.should.equal(1);
            window.heap.events.length.should.equal(0);

            window.heap.resetIdentity = function () {
                window.heap.identity = null;
            };
            var retryLogoutResult = forwarder.onLogoutComplete();
            retryLogoutResult.should.equal(
                'Successfully called onLogoutComplete on forwarder Heap'
            );

            var nextSetResult = forwarder.setUserAttribute(
                'nextUserKey',
                'nextUserValue'
            );
            nextSetResult.should.equal(
                'Successfully set user attribute on forwarder Heap'
            );
            window.heap.userPropertyCalls.should.eql([
                {
                    identity: 'user-a',
                    properties: {
                        previousUserKey: 'previousUserValue',
                    },
                },
                {
                    identity: null,
                    properties: {
                        nextUserKey: 'nextUserValue',
                    },
                },
            ]);
            done();
        });

        it('should suspend forwarding when window.heap.resetIdentity is unavailable until a safe identity is established', function (done) {
            window.heap = new MockHeapForwarder();
            var forwarder = new mParticle.forwarder.constructor();
            forwarder.init(
                {
                    applicationId: 'test-app-id',
                    userIdentificationType: 'customerid',
                    forwardWebRequestsServerSide: false,
                },
                reportService.cb,
                false
            );
            forwarder.onUserIdentified({
                getUserIdentities: function () {
                    return {
                        userIdentities: {
                            customerid: 'user-a',
                        },
                    };
                },
            });
            forwarder.setUserAttribute('previousUserKey', 'previousUserValue');
            window.heap.resetIdentity = undefined;

            var logoutResult = forwarder.onLogoutComplete();
            logoutResult.should.have.property('error');
            window.heap.getIdentity().should.equal('user-a');

            var anonSetResult = forwarder.setUserAttribute(
                'anonKey',
                'anonValue'
            );
            anonSetResult.should.contain(
                'Error setting user attribute on forwarder Heap'
            );
            var anonRemoveResult =
                forwarder.removeUserAttribute('previousUserKey');
            anonRemoveResult.should.contain(
                'Error removing user attribute on forwarder Heap'
            );
            window.heap.userPropertyCalls.length.should.equal(1);

            forwarder.onUserIdentified({
                getUserIdentities: function () {
                    return {
                        userIdentities: {
                            customerid: 'user-b',
                        },
                    };
                },
            });

            var userBResult = forwarder.setUserAttribute(
                'userBKey',
                'userBValue'
            );
            userBResult.should.equal(
                'Successfully set user attribute on forwarder Heap'
            );
            window.heap.userPropertyCalls.should.eql([
                {
                    identity: 'user-a',
                    properties: {
                        previousUserKey: 'previousUserValue',
                    },
                },
                {
                    identity: 'user-b',
                    properties: {
                        userBKey: 'userBValue',
                    },
                },
            ]);
            done();
        });

        it('should isolate identity and cache in core _lt logout phases and replay eligible alias writes', function (done) {
            window.heap = new MockHeapForwarder();
            var resetCount = 0;
            window.heap.resetIdentity = function () {
                resetCount += 1;
                window.heap.identity = null;
            };
            var freshForwarder = new mParticle.forwarder.constructor();
            freshForwarder.init(
                {
                    applicationId: 'test-app-id',
                    userIdentificationType: 'customerid',
                    forwardWebRequestsServerSide: false,
                },
                reportService.cb,
                false
            );
            freshForwarder.onUserIdentified({
                getUserIdentities: function () {
                    return {
                        userIdentities: {
                            customerid: 'user-a',
                        },
                    };
                },
            });
            freshForwarder.setUserAttribute('userAKey', 'userAValue');

            var store = { activeForwarders: [freshForwarder] };
            freshForwarder._lt(0, store).should.equal(true);
            expect(window.heap.getIdentity()).to.be.null;
            resetCount.should.equal(1);

            // Simulate an onUserAlias attribute write before eligibility is decided.
            freshForwarder.setUserAttribute('aliasKey', 'aliasValue');
            window.heap.userPropertyCalls.length.should.equal(1);

            freshForwarder._lt(3, store).should.equal(true);
            freshForwarder._lt(1, store).should.equal(true);
            freshForwarder.onLogoutComplete().should.equal(
                'Successfully called onLogoutComplete on forwarder Heap'
            );
            resetCount.should.equal(1);
            freshForwarder._lt(2, store).should.equal(false);

            window.heap.userPropertyCalls.should.eql([
                {
                    identity: 'user-a',
                    properties: {
                        userAKey: 'userAValue',
                    },
                },
                {
                    identity: null,
                    properties: {
                        aliasKey: 'aliasValue',
                    },
                },
            ]);
            done();
        });

        it('should hold custom and commerce events during pending logout and drop them when excluded', function (done) {
            window.heap = new MockHeapForwarder();
            var freshForwarder = new mParticle.forwarder.constructor();
            freshForwarder.init(
                {
                    applicationId: 'test-app-id',
                    userIdentificationType: 'customerid',
                    forwardWebRequestsServerSide: false,
                },
                reportService.cb,
                false
            );
            var store = { activeForwarders: [freshForwarder] };
            freshForwarder._lt(0, store).should.equal(true);

            freshForwarder.process({
                EventDataType: MessageType.PageEvent,
                EventName: 'Alias Event',
                EventAttributes: { k: 'v' },
            });
            freshForwarder.process({
                EventDataType: MessageType.Commerce,
                EventCategory: 16,
                EventName: 'eCommerce - Purchase',
                EventAttributes: { order: '1' },
                ProductAction: {
                    ProductActionType: 7,
                    ProductList: [
                        {
                            Name: 'Item 1',
                            Sku: 'sku-1',
                            Price: 5,
                            Quantity: 1,
                            TotalProductAmount: 5,
                            Attributes: {},
                        },
                    ],
                },
            });
            window.heap.trackCalled.should.equal(false);
            window.heap.events.length.should.equal(0);

            // Exclude kit before phase 1 so buffered events are dropped.
            store.activeForwarders = [];
            freshForwarder._lt(1, store).should.equal(true);
            freshForwarder._lt(2, store).should.equal(false);
            window.heap.trackCalled.should.equal(false);
            window.heap.events.length.should.equal(0);

            // When kit stays eligible through phase 1 and 2, held events are delivered.
            store.activeForwarders = [freshForwarder];
            freshForwarder._lt(0, store).should.equal(true);
            freshForwarder.process({
                EventDataType: MessageType.PageEvent,
                EventName: 'Eligible Alias Event',
                EventAttributes: { ok: true },
            });
            window.heap.events.length.should.equal(0);
            freshForwarder._lt(3, store).should.equal(true);
            freshForwarder._lt(1, store).should.equal(true);
            freshForwarder._lt(2, store).should.equal(false);
            window.heap.events.should.eql(['Eligible Alias Event']);
            done();
        });

        it('should reset an initialized inactive kit on _lt logout even when it stays excluded and suspend if reset fails', function (done) {
            window.heap = new MockHeapForwarder();
            var resetCount = 0;
            window.heap.resetIdentity = function () {
                resetCount += 1;
                window.heap.identity = null;
            };
            var freshForwarder = new mParticle.forwarder.constructor();
            freshForwarder.init(
                {
                    applicationId: 'test-app-id',
                    userIdentificationType: 'customerid',
                    forwardWebRequestsServerSide: false,
                },
                reportService.cb,
                false
            );
            freshForwarder.onUserIdentified({
                getUserIdentities: function () {
                    return {
                        userIdentities: {
                            customerid: 'user-a',
                        },
                    };
                },
            });

            // Kit is inactive before logout and stays excluded after logout.
            var store = { activeForwarders: [] };
            freshForwarder._lt(0, store).should.equal(true);
            resetCount.should.equal(1);
            expect(window.heap.getIdentity()).to.be.null;
            freshForwarder._lt(3, store).should.equal(true);
            freshForwarder._lt(1, store).should.equal(true);
            freshForwarder._lt(2, store).should.equal(false);

            // Re-identify as user-b, then fail reset while inactive.
            freshForwarder.onUserIdentified({
                getUserIdentities: function () {
                    return {
                        userIdentities: {
                            customerid: 'user-b',
                        },
                    };
                },
            });
            window.heap.resetIdentity = undefined;
            freshForwarder._lt(0, store).should.equal(true);
            window.heap.getIdentity().should.equal('user-b');
            freshForwarder._lt(3, store).should.equal(false);
            freshForwarder._lt(1, store).should.equal(true);
            freshForwarder._lt(2, store).should.equal(false);

            // Restoring resetIdentity clears user-b on the next phase 3 even while inactive.
            window.heap.resetIdentity = function () {
                resetCount += 1;
                window.heap.identity = null;
            };
            freshForwarder._lt(3, store).should.equal(true);
            resetCount.should.equal(2);
            expect(window.heap.getIdentity()).to.be.null;
            done();
        });

        it('should admit Heap with forwardingSuspended kept true on a two-argument _lt(3, store) call and fail closed on three-argument null', function (done) {
            var ForwarderConstructor = mParticle.forwarder.constructor;
            var originalMParticle = window.mParticle;
            try {
                window.heap = new MockHeapForwarder();
                var identifyCalls = [];
                var origIdentify = window.heap.identify;
                window.heap.identify = function (id) {
                    identifyCalls.push(id);
                    origIdentify.call(this, id);
                };

                var currentUser = {
                    getMPID: function () {
                        return 'mpid-a';
                    },
                    getUserIdentities: function () {
                        return {
                            userIdentities: {
                                customerid: 'user-a',
                            },
                        };
                    },
                };
                var store = { isEnabled: true, activeForwarders: [], mpid: 'mpid-a' };
                var mp = {
                    _Store: store,
                    Identity: {
                        getCurrentUser: function () {
                            return currentUser;
                        },
                    },
                    getInstance: function () {
                        return mp;
                    },
                };
                window.mParticle = mp;

                var freshForwarder = new ForwarderConstructor();
                freshForwarder.userIdentityFilters = [];
                freshForwarder.init(
                    {
                        applicationId: 'test-app-id',
                        userIdentificationType: 'customerid',
                        forwardWebRequestsServerSide: false,
                    },
                    reportService.cb,
                    false
                );
                store.activeForwarders = [freshForwarder];

                freshForwarder.onUserIdentified(currentUser);
                freshForwarder.setUserAttribute('userAKey', 'userAValue');

                window.heap.resetIdentity = function () {
                    throw new Error('reset boom');
                };
                freshForwarder._lt(0, store).should.equal(true);
                freshForwarder._lt(1, store).should.equal(true);
                store.activeForwarders.length.should.equal(0);
                freshForwarder.common.awaitingFilteredRecovery.should.equal(false);

                // Two-argument phase 3 has no core-filtered user (cannot enforce kitBlocker/filters),
                // so it must admit the kit with forwardingSuspended kept true and await core-filtered
                // onUserIdentified recovery without reading raw Identity.getCurrentUser().
                var incomingReads = 0;
                currentUser = {
                    getMPID: function () {
                        return 'mpid-b';
                    },
                    getUserIdentities: function () {
                        incomingReads += 1;
                        return {
                            userIdentities: {
                                customerid: 'user-b',
                            },
                        };
                    },
                };
                store.mpid = 'mpid-b';
                freshForwarder._lt(3, store).should.equal(true);
                freshForwarder.common.forwardingSuspended.should.equal(true);
                freshForwarder.common.awaitingFilteredRecovery.should.equal(true);
                freshForwarder._lt(4, store).should.equal(true);
                incomingReads.should.equal(0);
                identifyCalls.should.eql(['user-a']);

                // A new logout (phase 0) clears awaitingFilteredRecovery immediately.
                freshForwarder._lt(0, store).should.equal(true);
                freshForwarder.common.awaitingFilteredRecovery.should.equal(false);
                freshForwarder._lt(4, store).should.equal(false);
                freshForwarder._lt(1, store).should.equal(true);

                // Re-entering two-argument phase 3 when opted out fails closed.
                store.isEnabled = false;
                freshForwarder._lt(3, store).should.equal(false);
                freshForwarder.common.awaitingFilteredRecovery.should.equal(false);
                freshForwarder.common.forwardingSuspended.should.equal(true);
                store.isEnabled = true;

                // Three-argument phase 3 with null or a getter returning null still fails closed.
                freshForwarder._lt(3, store, null).should.equal(false);
                freshForwarder.common.awaitingFilteredRecovery.should.equal(false);
                freshForwarder.common.forwardingSuspended.should.equal(true);
                freshForwarder._lt(4, store).should.equal(false);

                freshForwarder._lt(3, store, function () {
                    return null;
                }).should.equal(false);
                freshForwarder.common.awaitingFilteredRecovery.should.equal(false);
                freshForwarder.common.forwardingSuspended.should.equal(true);
                freshForwarder._lt(4, store).should.equal(false);

                // Two-argument phase 3 followed by onUserIdentified recovers with the filtered user.
                freshForwarder._lt(3, store).should.equal(true);
                freshForwarder.common.forwardingSuspended.should.equal(true);
                freshForwarder.common.awaitingFilteredRecovery.should.equal(true);
                freshForwarder.onUserIdentified(currentUser);
                freshForwarder.common.forwardingSuspended.should.equal(false);
                freshForwarder.common.awaitingFilteredRecovery.should.equal(false);
                freshForwarder.common.lastMpid.should.equal('mpid-b');
                incomingReads.should.equal(2);
                identifyCalls.should.eql(['user-a', 'user-b']);

                // Three-argument phase 3 with a core-filtered user still recovers immediately.
                window.heap.resetIdentity = function () {
                    throw new Error('reset boom');
                };
                freshForwarder._lt(0, store).should.equal(true);
                freshForwarder._lt(1, store).should.equal(true);
                var userC = {
                    getMPID: function () {
                        return 'mpid-c';
                    },
                    getUserIdentities: function () {
                        return {
                            userIdentities: {
                                customerid: 'user-c',
                            },
                        };
                    },
                };
                freshForwarder._lt(3, store, function () {
                    return userC;
                }).should.equal(true);
                freshForwarder.common.forwardingSuspended.should.equal(false);
                freshForwarder.common.awaitingFilteredRecovery.should.equal(false);
                freshForwarder.common.lastMpid.should.equal('mpid-c');
                identifyCalls.should.eql(['user-a', 'user-b', 'user-c']);
                done();
            } finally {
                window.mParticle = originalMParticle;
            }
        });

        it('should reset Heap identity on logout after an identify brings in an email user with is_logged_in=false without _lt', function (done) {
            window.heap = new MockHeapForwarder();
            var resetCount = 0;
            window.heap.resetIdentity = function () {
                resetCount += 1;
                window.heap.identity = null;
            };
            var freshForwarder = new mParticle.forwarder.constructor();
            freshForwarder.init(
                {
                    applicationId: 'test-app-id',
                    userIdentificationType: 'email',
                    forwardWebRequestsServerSide: false,
                },
                reportService.cb,
                false
            );
            var userA = {
                getMPID: function () {
                    return 'mpid-a';
                },
                isLoggedIn: function () {
                    return true;
                },
                getUserIdentities: function () {
                    return {
                        userIdentities: {
                            email: 'user-a@example.com',
                        },
                    };
                },
            };
            var userC = {
                getMPID: function () {
                    return 'mpid-c';
                },
                isLoggedIn: function () {
                    return false;
                },
                getUserIdentities: function () {
                    return {
                        userIdentities: {
                            email: 'user-c@example.com',
                        },
                    };
                },
            };

            freshForwarder.onUserIdentified(userA);
            freshForwarder.setUserAttribute('keyA', 'valA');
            freshForwarder.onUserIdentified(userC);
            window.heap.getIdentity().should.equal('user-c@example.com');
            freshForwarder.setUserAttribute('keyC', 'valC');

            var logoutResult = freshForwarder.onLogoutComplete();
            logoutResult.should.equal(
                'Successfully called onLogoutComplete on forwarder Heap'
            );
            resetCount.should.equal(1);
            expect(window.heap.getIdentity()).to.be.null;
            freshForwarder.setUserAttribute('anonKey', 'anonVal');
            window.heap.userPropertyCalls.should.eql([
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
            done();
        });

        it('should skip shared resetIdentity when inactive and another instance has Heap active', function (done) {
            var originalMParticle = window.mParticle;
            try {
                window.heap = new MockHeapForwarder();
                var resetCount = 0;
                window.heap.resetIdentity = function () {
                    resetCount += 1;
                    window.heap.identity = null;
                };
                var kitA = new mParticle.forwarder.constructor();
                var kitB = new mParticle.forwarder.constructor();
                kitA.init(
                    {
                        applicationId: 'test-app-id',
                        userIdentificationType: 'customerid',
                        forwardWebRequestsServerSide: false,
                    },
                    reportService.cb,
                    false
                );
                kitB.init(
                    {
                        applicationId: 'test-app-id',
                        userIdentificationType: 'customerid',
                        forwardWebRequestsServerSide: false,
                    },
                    reportService.cb,
                    false
                );
                var storeA = {
                    isEnabled: true,
                    mpid: 'mpid-a',
                    configuredForwarders: [kitA],
                    activeForwarders: [],
                };
                var storeB = {
                    isEnabled: true,
                    mpid: 'mpid-b',
                    configuredForwarders: [kitB],
                    activeForwarders: [kitB],
                };
                window.mParticle = {
                    _instances: {
                        a: { _Store: storeA },
                        b: { _Store: storeB },
                    },
                };
                kitA.common.userAttributes = { stale: 'val' };
                kitB.onUserIdentified({
                    getMPID: function () {
                        return 'mpid-b';
                    },
                    getUserIdentities: function () {
                        return {
                            userIdentities: { customerid: 'user-b' },
                        };
                    },
                });
                window.heap.getIdentity().should.equal('user-b');

                kitA._lt(0, storeA).should.equal(true);
                kitA._lt(3, storeA, function () {
                    return null;
                }).should.equal(true);
                kitA._lt(1, storeA).should.equal(true);
                kitA._lt(2, storeA).should.equal(false);
                resetCount.should.equal(0);
                window.heap.getIdentity().should.equal('user-b');
                kitA.common.userAttributes.should.eql({});
                kitA.common.forwardingSuspended.should.equal(true);

                // Phase 3 does not reset while B is active.
                kitA._lt(3, storeA, function () {
                    return null;
                }).should.equal(false);
                resetCount.should.equal(0);
                window.heap.getIdentity().should.equal('user-b');

                // Once B is inactive, phase 3 retries resetSession and clears suspension.
                storeB.activeForwarders = [];
                kitA._lt(3, storeA, function () {
                    return null;
                }).should.equal(true);
                resetCount.should.equal(1);
                expect(window.heap.getIdentity()).to.be.null;
                kitA.common.forwardingSuspended.should.equal(false);
                done();
            } finally {
                window.mParticle = originalMParticle;
            }
        });

        it('should keep forwardingSuspended true on two-argument _lt(3, store) when reset succeeds until onUserIdentified', function (done) {
            window.heap = new MockHeapForwarder();
            var resetCount = 0;
            window.heap.resetIdentity = function () {
                throw new Error('reset boom');
            };
            var freshForwarder = new mParticle.forwarder.constructor();
            freshForwarder.init(
                {
                    applicationId: 'test-app-id',
                    userIdentificationType: 'customerid',
                    forwardWebRequestsServerSide: false,
                },
                reportService.cb,
                false
            );
            var store = {
                isEnabled: true,
                mpid: 'mpid-a',
                configuredForwarders: [freshForwarder],
                activeForwarders: [freshForwarder],
            };
            freshForwarder.onUserIdentified({
                getMPID: function () {
                    return 'mpid-a';
                },
                getUserIdentities: function () {
                    return {
                        userIdentities: { customerid: 'user-a' },
                    };
                },
            });
            freshForwarder._lt(0, store).should.equal(true);
            freshForwarder._lt(1, store).should.equal(true);

            window.heap.resetIdentity = function () {
                resetCount += 1;
                window.heap.identity = null;
            };
            freshForwarder._lt(3, store).should.equal(true);
            resetCount.should.equal(1);
            expect(window.heap.getIdentity()).to.be.null;
            freshForwarder.common.forwardingSuspended.should.equal(true);
            freshForwarder.common.awaitingFilteredRecovery.should.equal(true);
            freshForwarder.common.resetSucceededAwaitingIdentity.should.equal(
                true
            );

            // Anonymous onUserIdentified clears suspension without calling resetIdentity twice.
            freshForwarder.onUserIdentified({
                getMPID: function () {
                    return 'mpid-anon';
                },
                getUserIdentities: function () {
                    return { userIdentities: {} };
                },
            });
            resetCount.should.equal(1);
            freshForwarder.common.forwardingSuspended.should.equal(false);
            freshForwarder.common.awaitingFilteredRecovery.should.equal(false);
            freshForwarder.common.resetSucceededAwaitingIdentity.should.equal(
                false
            );
            done();
        });

        it('should resume anonymous forwarding on two-argument _lt(3, store) when reset succeeds for an anonymous user', function (done) {
            var originalMParticle = window.mParticle;
            try {
                window.heap = new MockHeapForwarder();
                var resetCount = 0;
                window.heap.resetIdentity = function () {
                    throw new Error('reset boom');
                };
                var freshForwarder = new mParticle.forwarder.constructor();
                freshForwarder.init(
                    {
                        applicationId: 'test-app-id',
                        userIdentificationType: 'customerid',
                        forwardWebRequestsServerSide: false,
                    },
                    reportService.cb,
                    false
                );
                var anonUser = {
                    getMPID: function () {
                        return 'mpid-anon';
                    },
                    getUserIdentities: function () {
                        return { userIdentities: {} };
                    },
                };
                var store = {
                    isEnabled: true,
                    mpid: 'mpid-anon',
                    configuredForwarders: [freshForwarder],
                    activeForwarders: [freshForwarder],
                };
                window.mParticle = {
                    _instances: {
                        default_instance: {
                            _Store: store,
                            Identity: {
                                getCurrentUser: function () {
                                    return anonUser;
                                },
                            },
                        },
                    },
                };
                freshForwarder.onUserIdentified({
                    getMPID: function () {
                        return 'mpid-a';
                    },
                    getUserIdentities: function () {
                        return {
                            userIdentities: { customerid: 'user-a' },
                        };
                    },
                });
                freshForwarder._lt(0, store).should.equal(true);
                freshForwarder._lt(1, store).should.equal(true);

                window.heap.resetIdentity = function () {
                    resetCount += 1;
                    window.heap.identity = null;
                };
                freshForwarder._lt(3, store).should.equal(true);
                resetCount.should.equal(1);
                expect(window.heap.getIdentity()).to.be.null;
                freshForwarder.common.forwardingSuspended.should.equal(false);
                freshForwarder.common.awaitingFilteredRecovery.should.equal(
                    false
                );
                freshForwarder.common.resetSucceededAwaitingIdentity.should.equal(
                    false
                );
                done();
            } finally {
                window.mParticle = originalMParticle;
            }
        });

        it('should not suspend after logout reset with a sibling Heap instance when window.heap lacks getIdentity', function (done) {
            var originalMParticle = window.mParticle;
            try {
                window.heap = new MockHeapForwarder();
                delete window.heap.getIdentity;
                var resetCount = 0;
                window.heap.resetIdentity = function () {
                    resetCount += 1;
                    window.heap.identity = null;
                };
                var kitA = new mParticle.forwarder.constructor();
                var kitB = new mParticle.forwarder.constructor();
                kitA.init(
                    {
                        applicationId: 'test-app-id',
                        userIdentificationType: 'customerid',
                        forwardWebRequestsServerSide: false,
                    },
                    reportService.cb,
                    false
                );
                kitB.init(
                    {
                        applicationId: 'test-app-id',
                        userIdentificationType: 'customerid',
                        forwardWebRequestsServerSide: false,
                    },
                    reportService.cb,
                    false
                );
                var storeA = {
                    isEnabled: true,
                    mpid: 'mpid-a',
                    configuredForwarders: [kitA],
                    activeForwarders: [kitA],
                };
                var storeB = {
                    isEnabled: true,
                    mpid: 'mpid-b',
                    configuredForwarders: [kitB],
                    activeForwarders: [kitB],
                };
                window.mParticle = {
                    _instances: {
                        a: { _Store: storeA },
                        b: { _Store: storeB },
                    },
                };
                kitA.onUserIdentified({
                    getMPID: function () {
                        return 'mpid-a';
                    },
                    getUserIdentities: function () {
                        return {
                            userIdentities: { customerid: 'user-a' },
                        };
                    },
                });
                kitA._lt(0, storeA).should.equal(true);
                kitA._lt(3, storeA).should.equal(true);
                kitA._lt(1, storeA).should.equal(true);
                kitA._lt(2, storeA).should.equal(false);
                resetCount.should.equal(1);
                kitA.common.forwardingSuspended.should.equal(false);

                // In steady state (no logout in progress), sibling identify does not block A's writes.
                kitB.onUserIdentified({
                    getMPID: function () {
                        return 'mpid-b';
                    },
                    getUserIdentities: function () {
                        return {
                            userIdentities: { customerid: 'user-b' },
                        };
                    },
                });
                var steadyRes = kitA.setUserAttribute('steady', 'val');
                steadyRes.should.equal(
                    'Successfully set user attribute on forwarder Heap'
                );

                // During a logout transition, if B identifies afterward, A's writes are blocked.
                kitA._lt(0, storeA).should.equal(true);
                kitB.onUserIdentified({
                    getMPID: function () {
                        return 'mpid-b';
                    },
                    getUserIdentities: function () {
                        return {
                            userIdentities: { customerid: 'user-b' },
                        };
                    },
                });
                var setRes = kitA.setUserAttribute('leaked', 'val');
                setRes.should.contain('suspended');
                kitA._lt(2, storeA).should.equal(false);
                storeA.activeForwarders = [];
                kitA._lt(0, storeA).should.equal(true);
                kitA._lt(1, storeA).should.equal(true);
                resetCount.should.equal(2);
                kitA.common.forwardingSuspended.should.equal(true);
                done();
            } finally {
                window.mParticle = originalMParticle;
            }
        });

        it('should preserve matching incoming attributes on MPID change while dropping departing-only and mismatched attributes', function (done) {
            window.heap = new MockHeapForwarder();
            var freshForwarder = new mParticle.forwarder.constructor();
            freshForwarder.init(
                {
                    applicationId: 'test-app-id',
                    userIdentificationType: 'customerid',
                    forwardWebRequestsServerSide: false,
                },
                reportService.cb,
                false
            );
            var userA = {
                getMPID: function () {
                    return 'mpid-a';
                },
                getUserIdentities: function () {
                    return {
                        userIdentities: {
                            customerid: 'user-a',
                        },
                    };
                },
                getAllUserAttributes: function () {
                    return {};
                },
            };
            var userB = {
                getMPID: function () {
                    return 'mpid-b';
                },
                getUserIdentities: function () {
                    return {
                        userIdentities: {
                            customerid: 'user-b',
                        },
                    };
                },
                getAllUserAttributes: function () {
                    return {
                        aliasKey: 'aliasVal',
                        aliasList: ['x', 'y'],
                        sharedSame: 'sameVal',
                        sharedDiff: 'valB',
                    };
                },
            };
            var userC = {
                getMPID: function () {
                    return 'mpid-c';
                },
                getUserIdentities: function () {
                    return {
                        userIdentities: {
                            customerid: 'user-c',
                        },
                    };
                },
            };

            freshForwarder.onUserIdentified(userA);
            freshForwarder.setUserAttribute('keyA', 'valA');
            freshForwarder.setUserAttribute('sharedSame', 'sameVal');
            freshForwarder.setUserAttribute('sharedDiff', 'valA');

            // Simulate attribute writes for B inside onUserAlias before onUserIdentified(userB).
            freshForwarder.setUserAttribute('aliasKey', 'aliasVal');
            freshForwarder.setUserAttribute('aliasList', ['x', 'y']);

            freshForwarder.onUserIdentified(userB);
            window.heap.getIdentity().should.equal('user-b');
            freshForwarder.setUserAttribute('nextKey', 'nextVal');

            var callForB =
                window.heap.userPropertyCalls[
                    window.heap.userPropertyCalls.length - 1
                ];
            callForB.should.eql({
                identity: 'user-b',
                properties: {
                    sharedSame: 'sameVal',
                    aliasKey: 'aliasVal',
                    aliasList: ['x', 'y'],
                    nextKey: 'nextVal',
                },
            });

            // When incoming user lacks getAllUserAttributes, clear cached attributes safely.
            freshForwarder.onUserIdentified(userC);
            freshForwarder.setUserAttribute('keyC', 'valC');
            var callForC =
                window.heap.userPropertyCalls[
                    window.heap.userPropertyCalls.length - 1
                ];
            callForC.should.eql({
                identity: 'user-c',
                properties: {
                    keyC: 'valC',
                },
            });
            done();
        });
    });

    describe('CustomEventProcessing', function () {
        it('should log event', function (done) {
            window.heap = new MockHeapForwarder();
            mParticle.forwarder.init({
                applicationId: 'test-app-id',
            });

            mParticle.forwarder.process({
                EventDataType: MessageType.PageEvent,
                EventName: 'Test Event',
                EventAttributes: {
                    label: 'label',
                    value: 200,
                    category: 'category',
                },
            });

            window.heap.trackCalled.should.equal(true);
            window.heap.events.length.should.equal(1);
            window.heap.events[0].should.equal('Test Event');
            window.heap.eventProperties[0].label.should.equal('label');
            window.heap.eventProperties[0].value.should.equal(200);
            window.heap.eventProperties[0].category.should.equal('category');
            done();
        });
    });

    describe('CommerceEventProcessing', function () {
        var product = {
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
        };

        var purchaseEvent =  {
            EventName: 'Test Purchase Event',
            EventDataType: MessageType.Commerce,
            EventCategory: EventType.ProductPurchase,
            ProductAction: {
                ProductActionType: ProductActionType.Purchase,
                ProductList: [
                    product,
                    product,
                ],
                TransactionId: 123,
                Affiliation: 'my-affiliation',
                TotalAmount: 450,
                TaxAmount: 40,
                ShippingAmount: 10,
                CouponCode: null
            }
        };

        var impressionEvent =  {
            EventName: 'eCommerce - Impression',
            EventDataType: 16,
            EventCategory: 22,
            ProductImpressions: [
                {
                    ProductImpressionList: 'Suggested Products List1',
                    ProductList: [
                        product,
                        product,
                    ],
                },
                {
                    ProductImpressionList: 'Suggested Products List2',
                    ProductList: [
                        product,
                        product,
                    ],
                },
            ],
        };

        var promotionEvent = {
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
                        Position: 'top'
                    },
                    {
                        Id: 'my_promo_2',
                        Creative: 'sale_banner_2',
                        Position: 'bottom',
                    },
                ],
            },
        };

        var validatedProductProperties = {
            prod2AttrKey1: 'value1',
            prod2AttrKey2: 'value2',
            product_name: 'galaxy',
            product_brand: 'brand',
            product_category: 'category',
            product_id: 'galaxySKU',
            product_price: 799,
            product_quantity: 1,
        };

        it('should process a product purchase commerce event', function (done) {
            window.heap = new MockHeapForwarder();

            mParticle.forwarder.init({
                applicationId: 'test-app-id',
                userIdentificationType: 'customerid',
            });

            mParticle.forwarder.process(purchaseEvent);

            window.heap.trackCalled.should.equal(true);

            // An mParticle Product Action Events map to n+1
            // events in Heap based on the number of associated
            // products.
            window.heap.events.length.should.equal(3);

            for (var i = 0; i < window.heap.events.length; i++) {
                var eventName = window.heap.events[i];
                var properties = window.heap.eventProperties[i];

                if (eventName === 'Item') {
                    properties.should.deep.equal(validatedProductProperties);
                }

                if (eventName.includes('Action')) {
                    properties.skus.length.should.equal(2);
                    eventName.includes('Purchase').should.be.ok;
                }
            }

            done();
        });

        it('should process a product impression event', function (done) {
            window.heap = new MockHeapForwarder();

            mParticle.forwarder.init({
                applicationId: 'test-app-id',
                userIdentificationType: 'customerid',
            });

            mParticle.forwarder.process(impressionEvent);

            window.heap.trackCalled.should.equal(true);

            // Each mParticle Impression Event will map
            // to n+1 events in Heap for each impression
            // based on the number of associated products.
            window.heap.events.length.should.equal(6);

            for (var i = 0; i < window.heap.events.length; i++) {
                var eventName = window.heap.events[i];
                var properties = window.heap.eventProperties[i];

                if (eventName === 'Item') {
                    properties.should.deep.equal(validatedProductProperties);
                }

                if (eventName.includes('Action')) {
                    properties.skus.length.should.equal(2);
                }
            }
            done();
        });

        it('should process a promotion event', function (done) {
            window.heap = new MockHeapForwarder();

            mParticle.forwarder.init({
                applicationId: 'test-app-id',
                userIdentificationType: 'customerid',
            });

            mParticle.forwarder.process(promotionEvent);

            for (var i = 0; i < window.heap.events.length; i++) {
                var eventName = window.heap.events[i];
                var properties = window.heap.eventProperties[i];

                if (eventName === 'Item') {
                    properties.creative.should.be.ok;
                    properties.id.should.be.ok;
                    properties.position.should.be.ok;
                }

                if (eventName.includes('Promotion')) {
                    properties.skus.length.should.equal(2);
                    eventName.includes('Click').should.be.ok;
                }
            }
            done();
        });
    });

    it('should log page view', function (done) {
        // mParticle.forwarder.process({
        //     EventDataType: MessageType.PageView,
        //     EventName: 'test name',
        //     EventAttributes: {
        //         attr1: 'test1',
        //         attr2: 'test2'
        //     }
        // });
        //
        // window.MockXYZForwarder.trackCustomEventCalled.should.equal(true);
        // window.MockXYZForwarder.trackCustomName.should.equal('test name');
        // window.MockXYZForwarder.eventProperties[0].attr1.should.equal('test1');
        // window.MockXYZForwarder.eventProperties[0].attr2.should.equal('test2');

        done();
    });

    it('should log a product purchase commerce event', function (done) {
        // mParticle.forwarder.process({
        //     EventName: 'Test Purchase Event',
        //     EventDataType: MessageType.Commerce,
        //     EventCategory: EventType.ProductPurchase,
        //     ProductAction: {
        //         ProductActionType: ProductActionType.Purchase,
        //         ProductList: [
        //             {
        //                 Sku: '12345',
        //                 Name: 'iPhone 6',
        //                 Category: 'Phones',
        //                 Brand: 'iPhone',
        //                 Variant: '6',
        //                 Price: 400,
        //                 TotalAmount: 400,
        //                 CouponCode: 'coupon-code',
        //                 Quantity: 1
        //             }
        //         ],
        //         TransactionId: 123,
        //         Affiliation: 'my-affiliation',
        //         TotalAmount: 450,
        //         TaxAmount: 40,
        //         ShippingAmount: 10,
        //         CouponCode: null
        //     }
        // });
        //
        // window.MockXYZForwarder.trackCustomEventCalled.should.equal(true);
        // window.MockXYZForwarder.trackCustomName.should.equal('Purchase');
        //
        // window.MockXYZForwarder.eventProperties[0].Sku.should.equal('12345');
        // window.MockXYZForwarder.eventProperties[0].Name.should.equal('iPhone 6');
        // window.MockXYZForwarder.eventProperties[0].Category.should.equal('Phones');
        // window.MockXYZForwarder.eventProperties[0].Brand.should.equal('iPhone');
        // window.MockXYZForwarder.eventProperties[0].Variant.should.equal('6');
        // window.MockXYZForwarder.eventProperties[0].Price.should.equal(400);
        // window.MockXYZForwarder.eventProperties[0].TotalAmount.should.equal(400);
        // window.MockXYZForwarder.eventProperties[0].CouponCode.should.equal('coupon-code');
        // window.MockXYZForwarder.eventProperties[0].Quantity.should.equal(1);

        done();
    });

    it('should set customer id user identity on user identity change', function (done) {
        // var fakeUserStub = {
        //     getUserIdentities: function() {
        //         return {
        //             userIdentities: {
        //                 customerid: '123'
        //             }
        //         };
        //     },
        //     getMPID: function() {
        //         return 'testMPID';
        //     },
        //     setUserAttribute: function() {
        //
        //     },
        //     removeUserAttribute: function() {
        //
        //     }
        // };
        //
        // mParticle.forwarder.onUserIdentified(fakeUserStub);
        //
        // window.MockXYZForwarder.userId.should.equal('123');

        done();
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
            (typeof window.HeapKit.register).should.be.equal('function');
            return loadDistFile(/\/dist\/HeapKit\.common\.js$/).then(function(source) {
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
});
