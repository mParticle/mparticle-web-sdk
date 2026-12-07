/* eslint-disable no-undef*/
var server = new MockHttpServer(),
    MockForwarder = function() {
        var self = this;

        this.initForwarderCalled = false;

        this.apiKey = null;
        this.OnConsentChangedCalled = false;
        this.OnConsentChanged = function(fn) {
            if (!self.OnConsentChangedCalled) {
                self.OnConsentChangedCalled = true;
            } else {
                fn();
            }
        };
    };

function generateMockConsentGroupString(mapping) {
    if (!mapping) {
        return '';
    }
    return (
        '[' +
        [
            mapping
                .map(function(el) {
                    return [
                        '{' +
                            // This is usually just `null` so we don't wrap in `&quot`
                            '&quot;jsmap&quot;:' +
                            el.jsmap,

                        // the consent purpose
                        '&quot;map&quot;:' + '&quot;' + el.map + '&quot;',

                        // This is usally a string value of "ConsentPurposes"
                        '&quot;maptype&quot;:' +
                            '&quot;' +
                            el.maptype +
                            '&quot;',

                        // the corresponding OneTrust cookie value
                        '&quot;value&quot;:' +
                            '&quot;' +
                            el.value +
                            '&quot;' +
                            '}',
                    ].join(',');
                })
                .join(','),
        ].join() +
        ']'
    );
}

function configureOneTrustForwarderAndInit(
    consentGroups,
    vendorIABConsentGroups,
    vendorGoogleConsentGroups,
    vendorGeneralConsentGroups,
    identityCallback
) {
    mParticle.config = {
        requestConfig: false,
        logLevel: 'none',
        workspaceToken: 'workspaceToken1',
        identityCallback: identityCallback,
        kitConfigs: [
            {
                name: 'OneTrust',
                settings: {
                    consentGroups: generateMockConsentGroupString(
                        consentGroups
                    ),
                    vendorIABConsentGroups: generateMockConsentGroupString(vendorIABConsentGroups),
                    vendorGoogleConsentGroups: generateMockConsentGroupString(vendorGoogleConsentGroups),
                    vendorGeneralConsentGroups: generateMockConsentGroupString(vendorGeneralConsentGroups),
                },
                eventNameFilters: [],
                eventTypeFilters: [],
                attributeFilters: [],
                screenNameFilters: [],
                pageViewAttributeFilters: [],
                userIdentityFilters: [],
                userAttributeFilters: [],
                moduleId: 1,
                isDebug: false,
                HasDebugString: 'false',
                isVisible: true,
            },
        ],
    };
    mParticle.init('apikey', mParticle.config);
}

function initializeOneTrustForwarder(
    consentGroups,
    vendorIABConsentGroups,
    vendorGoogleConsentGroups,
    vendorGeneralConsentGroups
) {
    return new Promise(function(resolve) {
        configureOneTrustForwarderAndInit(
            consentGroups,
            vendorIABConsentGroups,
            vendorGoogleConsentGroups,
            vendorGeneralConsentGroups,
            resolve
        );
    });
}

before(function() {
    server.start();
    server.requests = [];
});

beforeEach(function() {
    localStorage.clear();
    window.Optanon = new MockForwarder();
    server.requests = [];
    window.mParticleAndroid = null;
    window.mParticle.isIOS = null;
    window.mParticle.useCookieStorage = false;
    window.fetch = null;
    mParticle.isDevelopmentMode = false;
    server.handle = function(request) {
        request.setResponseHeader('Content-Type', 'application/json');
        request.receive(
            200,
            JSON.stringify({
                Store: {},
                mpid: 'testMPID',
            })
        );
    };
});

describe('OneTrust Forwarder', function() {
    it('should test consent group parsing', function() {
        var consentGroups = [
            {
                jsmap: null,
                map: 'Test 1',
                maptype: 'ConsentPurposes',
                value: 'test1',
            },
            {
                jsmap: null,
                map: 'Test 2',
                maptype: 'ConsentPurposes',
                value: 'test2',
            },
            {
                jsmap: null,
                map: 'Test 3',
                maptype: 'ConsentPurposes',
                value: 'test3',
            },
        ];

        // Using this method to make sure string doesn't have any unnecessary whitespace
        var expectedString = [
            '[{&quot;jsmap&quot;:null,&quot;map&quot;:&quot;Test 1&quot;,&quot;maptype&quot;:&quot;ConsentPurposes&quot;,&quot;value&quot;:&quot;test1&quot;},',
            '{&quot;jsmap&quot;:null,&quot;map&quot;:&quot;Test 2&quot;,&quot;maptype&quot;:&quot;ConsentPurposes&quot;,&quot;value&quot;:&quot;test2&quot;},',
            '{&quot;jsmap&quot;:null,&quot;map&quot;:&quot;Test 3&quot;,&quot;maptype&quot;:&quot;ConsentPurposes&quot;,&quot;value&quot;:&quot;test3&quot;}]',
        ].join('');

        var generatedString = generateMockConsentGroupString(consentGroups);

        generatedString.should.equal(expectedString);
    });

    it('should use CCPA regulation if consent purpose is "data_sale_opt_out", otherwise should use GDPR', function() {
        var consentGroups = [
            {
                jsmap: null,
                map: 'european_privacy',
                maptype: 'ConsentPurposes',
                value: 'euro_biscuit',
            },
            {
                jsmap: null,
                map: 'data_sale_opt_out',
                maptype: 'ConsentPurposes',
                value: 'cali_cookie',
            },
        ];

        window.OnetrustActiveGroups = ',euro_biscuit,cali_cookie';
        return initializeOneTrustForwarder(consentGroups).then(function() {
                var consent = mParticle
                    .getInstance()
                    ._Persistence.getLocalStorage();
                consent.testMPID.con.ccpa.should.have.property(
                    'data_sale_opt_out'
                );
                consent.testMPID.con.gdpr[
                    'european_privacy'
                ].should.have.property('d', 'european_privacy');
            });
    });

    it('should record the consent location without its query or fragment', function() {
        var consentGroups = [
            {
                jsmap: null,
                map: 'european_privacy',
                maptype: 'ConsentPurposes',
                value: 'euro_biscuit',
            },
            {
                jsmap: null,
                map: 'data_sale_opt_out',
                maptype: 'ConsentPurposes',
                value: 'cali_cookie',
            },
        ];
        var originalHref = window.location.href;
        window.history.replaceState(
            null,
            '',
            '/account?email=a%40b.com&page=2#/privacy'
        );
        var expected = window.location.origin + '/account';

        window.OnetrustActiveGroups = ',euro_biscuit,cali_cookie';
        return initializeOneTrustForwarder(consentGroups)
            .then(function() {
                var consent = mParticle
                    .getInstance()
                    ._Persistence.getLocalStorage();
                consent.testMPID.con.gdpr['european_privacy'].l.should.equal(
                    expected
                );
                consent.testMPID.con.ccpa['data_sale_opt_out'].l.should.equal(
                    expected
                );
            })
            .finally(function() {
                window.history.replaceState(null, '', originalHref);
            });
    });

    describe('vendor consent', function() {
        var consentGroups = [
            {
                jsmap: null,
                map: 'Test 1',
                maptype: 'ConsentPurposes',
                value: 'test1',
            },
            {
                jsmap: null,
                map: 'Test 2',
                maptype: 'ConsentPurposes',
                value: 'test2',
            },
            {
                jsmap: null,
                map: 'Test 3',
                maptype: 'ConsentPurposes',
                value: 'test3',
            },
        ];
        var vendorIABConsentGroups = [
            {
                jsmap: null,
                map: 'some_consent',
                maptype: 'ConsentPurposes',
                value: '5',
            },
        ];

        var vendorGoogleConsentGroups = [
            {
                jsmap: null,
                map: 'testconsent',
                maptype: 'ConsentPurposes',
                value: '1584',
            },
            {
                jsmap: null,
                map: 'Performance',
                maptype: 'ConsentPurposes',
                value: '2292',
            },
        ];

        var vendorGeneralConsentGroups = [
            {
                jsmap: null,
                map: 'Marketing',
                maptype: 'ConsentPurposes',
                value: 'V1',
            },
            {
                jsmap: null,
                map: 'vendor consent example',
                maptype: 'ConsentPurposes',
                value: 'V2',
            },
        ];

        it('should initialize using stored GDPR regulation API for Vendor Consents', function() {
            window.OnetrustActiveGroups = 'V1';
            window.OneTrust = {
                getVendorConsentsRequestV2: function(fn) {
                    var vendorConsent = {
                        addtlConsent: '1~39.43.1584.',
                        vendor: {
                            consents: '00001',
                        },
                    };
                    fn(vendorConsent);
                },
            };
            return initializeOneTrustForwarder(
                consentGroups,
                vendorIABConsentGroups,
                vendorGoogleConsentGroups,
                vendorGeneralConsentGroups
            ).then(function() {
                    var consent = mParticle.Identity.getCurrentUser()
                        .getConsentState()
                        .getGDPRConsentState();
                    consent.marketing.Consented.should.equal(true);
                    consent.testconsent.Consented.should.equal(true);
                    consent[
                        'vendor consent example'
                    ].Consented.should.equal(false);
                    consent.performance.Consented.should.equal(false);
                    consent['some_consent'].Consented.should.equal(true);
                });
        });
    });
});

describe('OneTrust re-initialization tests', function() {
    it('should update consent during initialization if consent has changed', function() {
        var consentGroups = [
            {
                jsmap: null,
                map: 'strictly necessary',
                maptype: 'ConsentPurposes',
                value: 'userEditable1',
            },
        ];

        // Previous version of kit allowed OnetrustActiveGroups to only be numbers, now they are user editable
        // The following example includes both examples to allow for maximum flexibility in the test
        window.OnetrustActiveGroups = ',1,2,4,userEditable1,userEditable2';

        // After initializing the kit once, the user will have the strictly necessary consent associated with it
        // as true
        return initializeOneTrustForwarder(consentGroups).then(function() {
                var consentBefore = mParticle.Identity.getCurrentUser()
                    .getConsentState()
                    .getGDPRConsentState()['strictly necessary'];
                consentBefore.Timestamp.should.be.ok();
                consentBefore.Consented.should.equal(true);
                // Update to remove userEditable1, thus having OneTrust set this consent to false
                window.OnetrustActiveGroups = ',1,2,4,userEditable2';

                // With an existing user, kit initialization updates consent
                // synchronously and does not make another identity request.
                configureOneTrustForwarderAndInit(
                    consentGroups,
                    null,
                    null,
                    null
                );

                var consentAfter = mParticle.Identity.getCurrentUser()
                    .getConsentState()
                    .getGDPRConsentState()['strictly necessary'];

                var consentTimestampAfter = consentAfter.Timestamp;
                consentTimestampAfter.should.be.ok();

                consentAfter.Consented.should.equal(false);
            });
    });

    it('should not update consent during initialization if consent does not change', function() {
        var consentGroups = [
            {
                jsmap: null,
                map: 'strictly necessary',
                maptype: 'ConsentPurposes',
                value: 'userEditable1',
            },
        ];

        // Previous version of kit allowed OnetrustActiveGroups to only be numbers, now they are user editable
        // The following example includes both examples to allow for maximum flexibility in the test
        window.OnetrustActiveGroups = ',1,2,4,userEditable1,userEditable2';

        // After initializing the kit once, the user will have the strictly necessary consent associated with it
        // as true
        return initializeOneTrustForwarder(consentGroups).then(function() {
                var consentBefore = mParticle.Identity.getCurrentUser()
                    .getConsentState()
                    .getGDPRConsentState()['strictly necessary'];
                var consentTimestampBefore = consentBefore.Timestamp;
                consentTimestampBefore.should.be.ok();

                // With an existing user, kit initialization updates consent
                // synchronously and does not make another identity request.
                configureOneTrustForwarderAndInit(
                    consentGroups,
                    null,
                    null,
                    null
                );

                var consentAfter = mParticle.Identity.getCurrentUser()
                    .getConsentState()
                    .getGDPRConsentState()['strictly necessary'];

                var consentTimestampAfter = consentAfter.Timestamp;
                consentTimestampAfter.should.be.ok();

                // The timestamps should be the same because consent was not updated.
                consentTimestampBefore.should.equal(consentTimestampAfter);
            });
    });

    describe('Module exports', function() {
        it('should export register from the CommonJS bundle and the IIFE global', function() {
            var kit = require('../dist/OneTrustKit.common.js');
            (typeof kit.register).should.be.equal('function');
            (typeof kit.default.register).should.be.equal('function');
            (typeof window.mpOneTrustKit.register).should.be.equal('function');
        });
    });
});
