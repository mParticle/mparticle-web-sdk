describe('Intercom Forwarder', function () {
    var ReportingService = function () {
        var self   = this;
        this.id    = null;
        this.event = null;

        this.cb = function (forwarder, event) {
            self.id    = forwarder.id;
            self.event = event;
        };

        this.reset = function () {
            this.id    = null;
            this.event = null;
        };
    },
    MessageType = {
        SessionStart: 1,
        SessionEnd  : 2,
        PageView    : 3,
        PageEvent   : 4,
        CrashReport : 5,
        OptOut      : 6,
        Commerce    : 16
    },
    EventType = {
        Unknown       : 0,
        Navigation    : 1,
        Location      : 2,
        Search        : 3,
        Transaction   : 4,
        UserContent   : 5,
        UserPreference: 6,
        Social        : 7,
        Other         : 8,
        Media         : 9,
        getName: function () {
            return 'blahblah';
        }
    },
    IdentityType = {
        Other                   : 0,
        CustomerId              : 1,
        Facebook                : 2,
        Twitter                 : 3,
        Google                  : 4,
        Microsoft               : 5,
        Yahoo                   : 6,
        Email                   : 7,
        Alias                   : 8,
        FacebookCustomAudienceId: 9,
        getName: function () {
            return 'CustomerID';
        }
    },
    reportService = new ReportingService(),
    icMock;


    function ICMock() {
        var self = this,
            calledMethods = ['boot', 'update', 'trackEvent', 'shutdown'];

        for (var i = 0; i < calledMethods.length; i++) {
            self[calledMethods[i] + 'Called'] = false;
        }

        this.data = null;
        this.calls = [];

        this.boot       = function(data) {
            setCalledAttributes(data, 'bootCalled');
        };

        this.update     = function(data) {
            setCalledAttributes(data, 'updateCalled');
        };

        this.trackEvent = function(data) {
            setCalledAttributes(data, 'trackEventCalled');
        };

        this.shutdown   = function(data) {
            setCalledAttributes(data, 'shutdownCalled');
        };


        function setCalledAttributes(data, attr) {
            self.data  = data;
            self[attr] = true;
        }

        this.Intercom = function(name, eventAttributes) {
            self.calls.push({
                method: name,
                data: eventAttributes,
            });
            if(name === 'trackEvent') {
                self.trackEvent(eventAttributes);
            }
            else if(name === 'boot') {
                self.boot(eventAttributes);
            }
            else if (name === 'update') {
                self.update(eventAttributes);
            }
            else if (name === 'shutdown') {
                self.shutdown(eventAttributes);
            }
            else {
                return 'Incorrect name called';
            }
        };
    }

    before(function () {
        mParticle.EventType    = EventType;
        mParticle.IdentityType = IdentityType;

        mParticle.forwarder.init({
            appid: 'mn2fsx4v'
        }, reportService.cb, 1, true);
    });

    beforeEach(function () {
        icMock = new ICMock();
        window.Intercom = icMock.Intercom;
    });

    describe('Init the Intercom SDK', function() {
        var obj = {
            appid: 'mn2fsx4v'
        };

        it('should boot on init', function(done) {
            mParticle.forwarder.init(obj, reportService.cb, 1, true);

            icMock.should.have.property('bootCalled', true);
            icMock.data.should.be.instanceof(Object);

            done();
        });

        it('should boot if given a widgetId', function (done) {
            obj.widgetId = 'myWidgetId';

            mParticle.forwarder.init(obj, reportService.cb, 1, true);

            icMock.should.have.property('bootCalled', true);
            icMock.data.should.be.instanceof(Object);

            done();
        });

    });

    describe('trackEvent', function() {

        it('should log event to track event', function(done) {
            var obj = {
                EventDataType  : MessageType.PageEvent,
                EventName      : 'Test Page Event',
                EventAttributes: {
                    'Email': 'dpatel@mparticle.com'
                }
            };
            mParticle.forwarder.process(obj);

            icMock.should.have.property('trackEventCalled', true);
            icMock.should.have.property('data', 'Test Page Event');

            done();
        });

        it('should not log event without an event name', function(done) {
            mParticle.forwarder.process({
                EventDataType : MessageType.PageEvent
            });

            icMock.should.have.property('trackEventCalled', false);
            icMock.should.have.property('data', null);

            done();
        });

    });

    describe('setUserAttribute events', function() {

        it('should update with user details using setUserAttribute', function(done) {
            mParticle.forwarder.setUserAttribute({'name': 'updateName'});

            icMock.should.have.property('updateCalled', true);
            icMock.data.should.be.instanceof(Object);

            done();
        });

        it('should update without user details using setUserAttribute', function(done) {
            mParticle.forwarder.setUserAttribute();

            icMock.should.have.property('updateCalled', true);
            Should(icMock.data).eql({undefined: undefined});

            done();
        });
    });


    describe('setUserIdentity events', function() {

        it('should update with user email using setUserIdentity', function(done) {
            mParticle.forwarder.setUserIdentity('dpatel@mparticle.com', mParticle.IdentityType.Email);

            icMock.should.have.property('updateCalled', true);
            icMock.data.should.be.instanceof(Object);
            Should(icMock.data).eql({'email': 'dpatel@mparticle.com'});

            done();
        });

        it('should update with user id using setUserIdentity', function(done) {
            mParticle.forwarder.setUserIdentity('1234567', mParticle.IdentityType.CustomerId);

            icMock.should.have.property('updateCalled', true);
            icMock.data.should.be.instanceof(Object);
            Should(icMock.data).eql({'user_id': '1234567'});

            done();
        });

        it('should not update without correct IdentityType', function(done) {
            mParticle.forwarder.setUserIdentity('test', mParticle.IdentityType.Facebook);

            icMock.should.have.property('updateCalled', false);
            icMock.should.have.property('data', null);

            done();
        });

    });

    describe('onLogoutComplete events', function() {
        beforeEach(function() {
            mParticle.forwarder.init(
                { appid: 'mn2fsx4v' },
                reportService.cb,
                1,
                true
            );
            icMock.calls = [];
            icMock.bootCalled = false;
            icMock.shutdownCalled = false;
            icMock.updateCalled = false;
            icMock.trackEventCalled = false;
        });

        it('should shut down Intercom and reboot anonymously on logout', function(done) {
            mParticle.forwarder.setUserIdentity('1234567', mParticle.IdentityType.CustomerId);
            icMock.calls = [];
            icMock.bootCalled = false;
            icMock.shutdownCalled = false;

            var result = mParticle.forwarder.onLogoutComplete(
                {
                    getUserIdentities: function() {
                        return { userIdentities: {} };
                    },
                },
                { userIdentities: {} }
            );

            result.should.eql('Successfully called logout on forwarder: IntercomEventForwarder');
            icMock.should.have.property('shutdownCalled', true);
            icMock.should.have.property('bootCalled', true);
            Should(icMock.calls.length).eql(2);
            Should(icMock.calls[0]).eql({ method: 'shutdown', data: undefined });
            Should(icMock.calls[1].method).eql('boot');
            Should(icMock.calls[1].data).eql({
                app_id: 'mn2fsx4v',
                widget: { activator: '#IntercomDefaultWidget' },
            });

            done();
        });

        it('should re-apply incoming user identities when logout switches users', function(done) {
            var result = mParticle.forwarder.onLogoutComplete(
                null,
                {
                    userIdentities: {
                        customerid: '9876543',
                        email: 'next@example.com',
                    },
                }
            );

            result.should.eql('Successfully called logout on forwarder: IntercomEventForwarder');
            Should(icMock.calls.length).eql(4);
            Should(icMock.calls[0].method).eql('shutdown');
            Should(icMock.calls[1].method).eql('boot');
            Should(icMock.calls[2]).eql({ method: 'update', data: { user_id: '9876543' } });
            Should(icMock.calls[3]).eql({ method: 'update', data: { email: 'next@example.com' } });

            done();
        });

        it('should shut down without rebooting when departing kit loses eligibility and block forwarding until reboot', function(done) {
            var teardownResult = mParticle.forwarder._onLogoutTeardown(false);

            teardownResult.should.eql('Successfully called logout on forwarder: IntercomEventForwarder');
            Should(icMock.calls.length).eql(1);
            Should(icMock.calls[0]).eql({ method: 'shutdown', data: undefined });

            var identityResult = mParticle.forwarder.setUserIdentity('9876543', mParticle.IdentityType.CustomerId);
            identityResult.should.eql("Can't call setUserIdentity on forwarder: IntercomEventForwarder, not initialized");
            var attrResult = mParticle.forwarder.setUserAttribute('tier', 'gold');
            attrResult.should.eql("Can't set user identity on forwarder: IntercomEventForwarder, not initialized");
            Should(icMock.calls.length).eql(1);

            var rebootResult = mParticle.forwarder._onLogoutReboot();
            rebootResult.should.eql('Successfully called logout on forwarder: IntercomEventForwarder');
            Should(icMock.calls.length).eql(2);
            Should(icMock.calls[1].method).eql('boot');

            done();
        });

        it('should return an error string without rebooting when Intercom shutdown throws and suppress forwarding until retry succeeds', function(done) {
            var shouldThrow = true;
            window.Intercom = function(method) {
                if (method === 'shutdown' && shouldThrow) {
                    throw new Error('shutdown failed');
                }
                return icMock.Intercom.apply(icMock, arguments);
            };

            var teardownResult = mParticle.forwarder._onLogoutTeardown(true);
            teardownResult.should.eql("Can't call logout on forwarder: IntercomEventForwarder: Error: shutdown failed");
            icMock.should.have.property('bootCalled', false);

            var suppressedIdentity = mParticle.forwarder.setUserIdentity('next-user', mParticle.IdentityType.CustomerId);
            suppressedIdentity.should.eql("Can't call setUserIdentity on forwarder: IntercomEventForwarder, not initialized");
            var suppressedAttr = mParticle.forwarder.setUserAttribute('plan', 'pro');
            suppressedAttr.should.eql("Can't set user identity on forwarder: IntercomEventForwarder, not initialized");
            icMock.should.have.property('updateCalled', false);

            shouldThrow = false;
            var retryResult = mParticle.forwarder._onLogoutTeardown(false);
            retryResult.should.eql('Successfully called logout on forwarder: IntercomEventForwarder');
            icMock.should.have.property('shutdownCalled', true);

            done();
        });

        it('should shut down before updating on a logged-in MPID switch for legacy cores', function(done) {
            var currentUser = {
                getMPID: function() {
                    return 'mpid-user-1';
                },
                isLoggedIn: function() {
                    return true;
                },
            };
            var legacyInstance = window.mParticle.getInstance();
            var previousIdentity = legacyInstance.Identity;
            legacyInstance.Identity = {
                getCurrentUser: function() {
                    return currentUser;
                },
            };

            try {
                mParticle.forwarder.init({ appid: 'mn2fsx4v' }, reportService.cb, 1, true);
                mParticle.forwarder.setUserIdentity('user-1', mParticle.IdentityType.CustomerId);
                icMock.calls = [];

                currentUser = {
                    getMPID: function() {
                        return 'mpid-user-2';
                    },
                    isLoggedIn: function() {
                        return true;
                    },
                };

                var idResult = mParticle.forwarder.setUserIdentity('user-2', mParticle.IdentityType.CustomerId);
                idResult.should.eql('Successfully called update on forwarder: IntercomEventForwarder');
                var emailResult = mParticle.forwarder.setUserIdentity('user2@example.com', mParticle.IdentityType.Email);
                emailResult.should.eql('Successfully called update on forwarder: IntercomEventForwarder');

                Should(icMock.calls.length).eql(4);
                Should(icMock.calls[0]).eql({ method: 'shutdown', data: undefined });
                Should(icMock.calls[1].method).eql('boot');
                Should(icMock.calls[2]).eql({ method: 'update', data: { user_id: 'user-2' } });
                Should(icMock.calls[3]).eql({ method: 'update', data: { email: 'user2@example.com' } });
            } finally {
                legacyInstance.Identity = previousIdentity;
            }

            done();
        });

        it('should return the error string if re-applying an identity throws after logout', function(done) {
            window.Intercom = function(method) {
                if (method === 'update') {
                    throw new Error('update failed');
                }
                return icMock.Intercom.apply(icMock, arguments);
            };

            var result = mParticle.forwarder.onLogoutComplete(
                null,
                {
                    userIdentities: {
                        customerid: '9876543',
                    },
                }
            );

            result.should.eql("Can't call identify on forwarder: IntercomEventForwarder: Error: update failed");
            icMock.should.have.property('shutdownCalled', true);
            icMock.should.have.property('bootCalled', true);

            done();
        });

        it('should still apply email when customerid update throws and return the error', function(done) {
            window.Intercom = function(method, payload) {
                if (method === 'update' && payload && payload.user_id) {
                    throw new Error('customerid update failed');
                }
                return icMock.Intercom.apply(icMock, arguments);
            };

            var result = mParticle.forwarder.onLogoutComplete(
                null,
                {
                    userIdentities: {
                        customerid: '9876543',
                        email: 'next@example.com',
                    },
                }
            );

            result.should.eql("Can't call identify on forwarder: IntercomEventForwarder: Error: customerid update failed");
            Should(icMock.calls.length).eql(3);
            Should(icMock.calls[0].method).eql('shutdown');
            Should(icMock.calls[1].method).eql('boot');
            Should(icMock.calls[2]).eql({ method: 'update', data: { email: 'next@example.com' } });

            done();
        });

        it('should return not initialized when called before init', function(done) {
            var freshForwarder = new mParticle.forwarder.constructor();
            var result = freshForwarder.onLogoutComplete();
            result.should.eql("Can't call logout on forwarder: IntercomEventForwarder, not initialized");
            icMock.should.have.property('shutdownCalled', false);

            done();
        });

        it('should shut down before legacy eligibility filtering when an older core excludes anonymous users on logout', function(done) {
            var currentUser = {
                getMPID: function() {
                    return 'mpid-user-1';
                },
                isLoggedIn: function() {
                    return true;
                },
            };
            var legacyKit = new mParticle.forwarder.constructor();
            legacyKit.excludeAnonymousUser = true;
            legacyKit.initialized = false;

            var store = {
                isEnabled: true,
                configuredForwarders: [legacyKit],
                activeForwarders: [],
            };
            var legacyInstance = window.mParticle.getInstance();
            Should(window.mParticle._Forwarders).be.undefined();
            var previousIdentity = legacyInstance.Identity;
            var previousStore = legacyInstance._Store;
            var previousForwarders = legacyInstance._Forwarders;

            legacyInstance.Identity = {
                getCurrentUser: function() {
                    return currentUser;
                },
            };
            legacyInstance._Store = store;
            legacyInstance._Forwarders = {
                initForwarders: function() {
                    store.activeForwarders = store.configuredForwarders.filter(
                        function(forwarder) {
                            if (
                                forwarder.excludeAnonymousUser &&
                                (!currentUser || !currentUser.isLoggedIn())
                            ) {
                                return false;
                            }
                            if (!forwarder.initialized) {
                                forwarder.init(
                                    { appid: 'mn2fsx4v' },
                                    reportService.cb,
                                    1,
                                    true
                                );
                                forwarder.initialized = true;
                            }
                            return true;
                        }
                    );
                },
            };

            try {
                // Initial logged-in init on legacy core
                legacyInstance._Forwarders.initForwarders();
                legacyKit.setUserIdentity(
                    'user-1',
                    mParticle.IdentityType.CustomerId
                );
                icMock.calls = [];

                // Legacy core swaps to anonymous user and runs initForwarders,
                // which drops the anonymous-excluded kit before logout callbacks.
                currentUser = {
                    getMPID: function() {
                        return 'mpid-anon-2';
                    },
                    isLoggedIn: function() {
                        return false;
                    },
                };
                legacyInstance._Forwarders.initForwarders();

                Should(icMock.calls.length).eql(1);
                Should(icMock.calls[0]).eql({
                    method: 'shutdown',
                    data: undefined,
                });
                Should(store.activeForwarders.length).eql(0);
                Should(legacyKit.initialized).eql(false);

                // Next login re-initializes and boots Intercom cleanly.
                currentUser = {
                    getMPID: function() {
                        return 'mpid-user-3';
                    },
                    isLoggedIn: function() {
                        return true;
                    },
                };
                legacyInstance._Forwarders.initForwarders();

                Should(icMock.calls.length).eql(2);
                Should(icMock.calls[1].method).eql('boot');
                Should(store.activeForwarders).eql([legacyKit]);
                Should(legacyKit.initialized).eql(true);
            } finally {
                legacyInstance.Identity = previousIdentity;
                legacyInstance._Store = previousStore;
                legacyInstance._Forwarders = previousForwarders;
            }

            done();
        });

        it('should shut down and reboot once when an older core keeps the kit active across logout', function(done) {
            var currentUser = {
                getMPID: function() {
                    return 'mpid-user-1';
                },
                isLoggedIn: function() {
                    return true;
                },
            };
            var legacyKit = new mParticle.forwarder.constructor();
            legacyKit.excludeAnonymousUser = false;
            legacyKit.initialized = false;

            var store = {
                isEnabled: true,
                configuredForwarders: [legacyKit],
                activeForwarders: [],
            };
            var legacyInstance = window.mParticle.getInstance();
            Should(window.mParticle._Forwarders).be.undefined();
            var previousIdentity = legacyInstance.Identity;
            var previousStore = legacyInstance._Store;
            var previousForwarders = legacyInstance._Forwarders;

            legacyInstance.Identity = {
                getCurrentUser: function() {
                    return currentUser;
                },
            };
            legacyInstance._Store = store;
            legacyInstance._Forwarders = {
                initForwarders: function() {
                    store.activeForwarders = store.configuredForwarders.filter(
                        function(forwarder) {
                            if (!forwarder.initialized) {
                                forwarder.init(
                                    { appid: 'mn2fsx4v' },
                                    reportService.cb,
                                    1,
                                    true
                                );
                                forwarder.initialized = true;
                            }
                            return true;
                        }
                    );
                },
            };

            try {
                legacyInstance._Forwarders.initForwarders();
                legacyKit.setUserIdentity(
                    'user-1',
                    mParticle.IdentityType.CustomerId
                );
                icMock.calls = [];

                currentUser = {
                    getMPID: function() {
                        return 'mpid-anon-2';
                    },
                    isLoggedIn: function() {
                        return false;
                    },
                };
                legacyInstance._Forwarders.initForwarders();
                legacyKit.setUserIdentity(
                    'anon-id',
                    mParticle.IdentityType.CustomerId
                );
                var logoutResult = legacyKit.onLogoutComplete(null, {
                    userIdentities: { customerid: 'anon-id' },
                });

                logoutResult.should.eql(
                    'Successfully called logout on forwarder: IntercomEventForwarder'
                );
                Should(icMock.calls.length).eql(3);
                Should(icMock.calls[0]).eql({
                    method: 'shutdown',
                    data: undefined,
                });
                Should(icMock.calls[1].method).eql('boot');
                Should(icMock.calls[2]).eql({
                    method: 'update',
                    data: { user_id: 'anon-id' },
                });
            } finally {
                legacyInstance.Identity = previousIdentity;
                legacyInstance._Store = previousStore;
                legacyInstance._Forwarders = previousForwarders;
            }

            done();
        });

        it('should bind legacy logout teardown to a named instance without _instanceName on 3.0.0 cores', function(done) {
            var currentUser = {
                getMPID: function() {
                    return 'mpid-named-1';
                },
                isLoggedIn: function() {
                    return true;
                },
            };
            var namedKit = new mParticle.forwarder.constructor();
            namedKit.excludeAnonymousUser = true;
            namedKit.initialized = false;
            Should(namedKit._instanceName).be.undefined();

            var namedStore = {
                isEnabled: true,
                configuredForwarders: [namedKit],
                activeForwarders: [],
            };
            var namedInstance = {
                Identity: {
                    getCurrentUser: function() {
                        return currentUser;
                    },
                },
                _Store: namedStore,
                _Forwarders: {
                    initForwarders: function() {
                        namedStore.activeForwarders = namedStore.configuredForwarders.filter(
                            function(forwarder) {
                                if (
                                    forwarder.excludeAnonymousUser &&
                                    (!currentUser || !currentUser.isLoggedIn())
                                ) {
                                    return false;
                                }
                                if (!forwarder.initialized) {
                                    forwarder.init(
                                        { appid: 'mn2fsx4v' },
                                        reportService.cb,
                                        1,
                                        true
                                    );
                                    forwarder.initialized = true;
                                }
                                return true;
                            }
                        );
                    },
                },
            };

            var defaultInstance = window.mParticle.getInstance();
            var previousInstances = window.mParticle._instances;
            var defaultInitBefore =
                defaultInstance._Forwarders &&
                defaultInstance._Forwarders.initForwarders;
            window.mParticle._instances = {
                default_instance: defaultInstance,
                secondary: namedInstance,
            };

            try {
                namedInstance._Forwarders.initForwarders();
                namedKit.setUserIdentity(
                    'named-user-1',
                    mParticle.IdentityType.CustomerId
                );
                icMock.calls = [];

                // Default instance must not have been hooked by the named kit.
                if (defaultInstance._Forwarders) {
                    Should(defaultInstance._Forwarders.initForwarders).eql(
                        defaultInitBefore
                    );
                    Should(
                        defaultInstance._Forwarders._intercomLegacyHooks
                    ).be.undefined();
                }

                currentUser = {
                    getMPID: function() {
                        return 'mpid-named-anon-2';
                    },
                    isLoggedIn: function() {
                        return false;
                    },
                };
                namedInstance._Forwarders.initForwarders();

                Should(icMock.calls.length).eql(1);
                Should(icMock.calls[0]).eql({
                    method: 'shutdown',
                    data: undefined,
                });
                Should(namedStore.activeForwarders.length).eql(0);
                Should(namedKit.initialized).eql(false);
            } finally {
                window.mParticle._instances = previousInstances;
            }

            done();
        });

        it('should not shut down Intercom on a same-MPID login-state drop (e.g. HTTP 400) and should not attach legacy hook on current core', function(done) {
            var currentUser = {
                getMPID: function() {
                    return 'mpid-user-1';
                },
                isLoggedIn: function() {
                    return true;
                },
            };
            var legacyKit = new mParticle.forwarder.constructor();
            legacyKit.initialized = false;
            var store = {
                isEnabled: true,
                configuredForwarders: [legacyKit],
                activeForwarders: [],
            };
            var legacyInstance = window.mParticle.getInstance();
            var previousIdentity = legacyInstance.Identity;
            var previousStore = legacyInstance._Store;
            var previousForwarders = legacyInstance._Forwarders;

            legacyInstance.Identity = {
                getCurrentUser: function() {
                    return currentUser;
                },
            };
            legacyInstance._Store = store;
            legacyInstance._Forwarders = {
                initForwarders: function() {
                    store.activeForwarders = store.configuredForwarders.filter(
                        function(forwarder) {
                            if (!forwarder.initialized) {
                                forwarder.init(
                                    { appid: 'mn2fsx4v' },
                                    reportService.cb,
                                    1,
                                    true
                                );
                                forwarder.initialized = true;
                            }
                            return true;
                        }
                    );
                },
            };

            try {
                legacyInstance._Forwarders.initForwarders();
                legacyKit.setUserIdentity(
                    'user-1',
                    mParticle.IdentityType.CustomerId
                );
                icMock.calls = [];

                // Simulate HTTP 400: isLoggedIn drops to false while MPID stays the same.
                currentUser = {
                    getMPID: function() {
                        return 'mpid-user-1';
                    },
                    isLoggedIn: function() {
                        return false;
                    },
                };
                legacyInstance._Forwarders.initForwarders();
                legacyKit.setUserIdentity(
                    'user-1',
                    mParticle.IdentityType.CustomerId
                );

                icMock.should.have.property('shutdownCalled', false);
                Should(icMock.calls.length).eql(1);
                Should(icMock.calls[0]).eql({
                    method: 'update',
                    data: { user_id: 'user-1' },
                });

                // On a current core with forwarders._lt, attachLegacyInitHook must be a no-op.
                var currentCoreKit = new mParticle.forwarder.constructor();
                var rawInit = function() {};
                legacyInstance._Forwarders = {
                    _lt: function() {
                        return false;
                    },
                    initForwarders: rawInit,
                };
                currentCoreKit.init(
                    { appid: 'mn2fsx4v' },
                    reportService.cb,
                    1,
                    true
                );
                Should(legacyInstance._Forwarders.initForwarders).eql(rawInit);
                Should(
                    legacyInstance._Forwarders._intercomLegacyHooks
                ).be.undefined();
            } finally {
                legacyInstance.Identity = previousIdentity;
                legacyInstance._Store = previousStore;
                legacyInstance._Forwarders = previousForwarders;
            }

            done();
        });

        it('should orchestrate core _lt logout phases including reboot skip, failed-teardown retry, and opt-out suppression', function(done) {
            var kit = new mParticle.forwarder.constructor();
            kit.init({ appid: 'mn2fsx4v' }, reportService.cb, 1, true);
            kit.initialized = true;
            var store = {
                isEnabled: true,
                configuredForwarders: [kit],
                activeForwarders: [kit],
            };
            icMock.calls = [];

            // Normal phase 0 -> phase 3 -> phase 1 -> onLogoutComplete (skipped) -> phase 2
            Should(kit._lt(0, store)).eql(true);
            Should(store.activeForwarders.length).eql(0);
            Should(kit._lt(3, store)).eql(true);
            store.activeForwarders = [kit];
            Should(kit._lt(1, store)).eql(true);
            var dupResult = kit.onLogoutComplete();
            dupResult.should.eql(
                'Successfully called logout on forwarder: IntercomEventForwarder'
            );
            kit._lt(2, store);
            Should(icMock.calls.length).eql(2);
            Should(icMock.calls[0].method).eql('shutdown');
            Should(icMock.calls[1].method).eql('boot');

            // Failed shutdown -> excluded in phase 3 -> persists state 1 through phase 1 & 2 -> retries while opted out -> stays stopped
            icMock.calls = [];
            var failShutdown = true;
            window.Intercom = function(method) {
                if (method === 'shutdown' && failShutdown) {
                    throw new Error('boom');
                }
                return icMock.Intercom.apply(icMock, arguments);
            };
            Should(kit._lt(0, store)).eql(true);
            Should(kit._lt(3, store)).eql(false);
            Should(kit._lt(4, store)).eql(false);
            Should(kit._lt(1, store)).eql(true);
            kit._lt(2, store);
            Should(kit.initialized).eql(true);

            // Retry succeeds while opted out: marks uninitialized and stays excluded
            failShutdown = false;
            store.isEnabled = false;
            Should(kit._lt(3, store)).eql(false);
            Should(kit.initialized).eql(false);
            // Still excluded while opted out
            Should(kit._lt(3, store)).eql(false);
            // Allowed once opted back in
            store.isEnabled = true;
            Should(kit._lt(3, store)).eql(true);

            done();
        });
    });

    describe('Module exports', function() {
        it('should export register from the CommonJS bundle and the IIFE global', function() {
            var kit = require('../dist/IntercomEventForwarder.common.js');
            (typeof kit.register).should.be.equal('function');
            (typeof kit.default.register).should.be.equal('function');
            (typeof window.mpIntercomKit.register).should.be.equal('function');
        });

        it('should register the kit on a config object from the CommonJS bundle and the IIFE global', function() {
            var kit = require('../dist/IntercomEventForwarder.common.js');
            [kit.register, window.mpIntercomKit.register].forEach(function(register) {
                var config = {};
                register(config);
                Object.prototype.hasOwnProperty.call(config.kits.IntercomEventForwarder, 'constructor').should.be.equal(true);
                (typeof config.kits.IntercomEventForwarder.constructor).should.be.equal('function');
            });
        });
    });
});
