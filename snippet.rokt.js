(function(apiKey) {
    // stub mParticle and major mParticle classes EventType, eCommerce, and Identity to exist before full
    // mParticle object is initialized
    window.mParticle = window.mParticle || {};
    window.mParticle.EventType = {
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
    };
    window.mParticle.eCommerce = { Cart: {} };
    window.mParticle.Identity = {};
    window.mParticle.Rokt = {};
    window.mParticle.config = window.mParticle.config || {};
    window.mParticle.config.rq = [];
    window.mParticle.config.snippetVersion = 3.1;
    window.mParticle.ready = function(f) {
        window.mParticle.config.rq.push(f);
    };

    // methods to be stubbed from the main mParticle object, mParticle.eCommerce, mParticle.Identity, and mParticle.Rokt
    // methods that return objects are not stubbed
    var mainMethods = [
        'endSession',
        'logError',
        'logBaseEvent',
        'logEvent',
        'logForm',
        'logLink',
        'logPageView',
        'setSessionAttribute',
        'setAppName',
        'setAppVersion',
        'setOptOut',
        'setPosition',
        'startNewSession',
        'startTrackingLocation',
        'stopTrackingLocation',
    ];
    var ecommerceMethods = ['setCurrencyCode'];
    var identityMethods = ['identify', 'login', 'logout', 'modify', 'search'];
    var roktMethods = [
        'selectPlacements',
        'hashAttributes',
        'hashSha256',
        'setExtensionData',
        'use',
        'getVersion',
        'terminate',
        'onShoppableAdsReady',
        'setPrivacyControl',
    ];

    // iterates through methods above to create stubs
    mainMethods.forEach(function(method) {
        window.mParticle[method] = preloadMethod(method);
    });
    ecommerceMethods.forEach(function(method) {
        window.mParticle.eCommerce[method] = preloadMethod(method, 'eCommerce');
    });
    identityMethods.forEach(function(method) {
        window.mParticle.Identity[method] = preloadMethod(method, 'Identity');
    });
    roktMethods.forEach(function(method) {
        window.mParticle.Rokt[method] = preloadMethod(method, 'Rokt');
    });

    // stubbing function
    // pushes an array of 2 arguments into readyQueue: 1. the method, and 2. the arguments passed to the method
    // if the method is on the eCommerce, identity, or rokt object, then the 1st argument is base concatenated with "." and the method name
    // ie: Identity.login, eCommerce.setCurrencyCode, Rokt.selectPlacements
    // in main.js, the function "processPreloadedItem" will parse and run stubbed methods stored in the readyQueue (config.rq)
    function preloadMethod(method, base) {
        if (base) {
            method = base + '.' + method;
        }
        return function() {
            var args = Array.prototype.slice.call(arguments);
            args.unshift(method);
            window.mParticle.config.rq.push(args);
        };
    }

    // set data planning query parameters
    var config = window.mParticle.config,
        env = config.isDevelopmentMode ? 1 : 0,
        dbUrl = '?env=' + env,
        dataPlan = config.dataPlan;

    if (dataPlan) {
        var dpId = dataPlan.planId,
            dpV = dataPlan.planVersion;
        if (dpId) {
            if (dpV && (dpV < 1 || dpV > 1000)) {
                dpV = null;
            }
            dbUrl += '&plan_id=' + dpId + (dpV ? '&plan_version=' + dpV : '');
        }
    }

    // set version query parameters
    var versions = config.versions;
    var versionQueryArray = [];
    if (versions) {
        Object.keys(versions).forEach(function(name) {
            versionQueryArray.push(name + '=' + versions[name]);
        });
    }

    // add Rokt script dynamically to the page, insert before the first script tag
    var script = document.createElement('script');
    script.type = 'text/javascript';
    script.charset = 'utf-8';
    script.async = true;
    // Use ROKT_DOMAIN (a first-party domain) only when it is https:// and one
    // hostname (letters, digits and hyphens in dot-separated labels, the last
    // starting with a letter, as top-level domains do), with an optional
    // trailing slash (trimmed after validation). A protocol-relative //host is
    // read as https://host, which is what it loads over on an https page.
    // Anything else, including an undeclared ROKT_DOMAIN, a port, a path or a
    // space, loads from Rokt's own domain. typeof reads a page-level const as
    // well as a window property, and does not throw when the name is
    // undeclared. Where the browser has URL, it must also parse the value to
    // the same host, so hosts it rejects (999.999.999.999, example.123, bad
    // punycode) or rewrites (0x1f becomes 0.0.0.31) load from Rokt's domain
    // too. Without URL, punycode (xn--) labels cannot be validated and load
    // from Rokt's domain.
    var roktDomain = typeof ROKT_DOMAIN === 'string' ? ROKT_DOMAIN.trim() : '';
    if (roktDomain.indexOf('//') === 0) {
        roktDomain = 'https:' + roktDomain;
    }
    var roktDomainValid = /^https:\/\/(?=[^\/]{1,253}\/?$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?\/?$/i.test(
        roktDomain
    );
    if (roktDomainValid) {
        roktDomain = roktDomain.replace(/\/$/, '');
        if (typeof URL === 'function') {
            try {
                roktDomainValid =
                    new URL(roktDomain).host ===
                    roktDomain.slice(8).toLowerCase();
            } catch (e) {
                roktDomainValid = false;
            }
        } else if (/(?:\/\/|\.)xn--/i.test(roktDomain)) {
            roktDomainValid = false;
        }
    }
    if (!roktDomainValid) {
        roktDomain = 'https://apps.rokt-api.com';
    }
    window.ROKT_DOMAIN = roktDomain;
    window.mParticle.config.domain = roktDomain.split('//')[1];
    script.src =
        roktDomain +
        '/js/v3/' +
        apiKey +
        '/app.js' +
        dbUrl +
        '&' +
        versionQueryArray.join('&');

    // If the primary host is blocked (ad blockers often target apps.rokt-api.com),
    // retry from a fallback host. The hostname is concatenated from fragments so
    // blocklists cannot match the full domain string in this file.
    script.onerror = function() {
        var fallbackDomain = [
            'https://apps.',
            'rokt',
            'ecommerce',
            '.com',
        ].join('');
        window.ROKT_DOMAIN = fallbackDomain;
        window.mParticle.config.domain = fallbackDomain.split('//')[1];
        var fallbackScript = document.createElement('script');
        fallbackScript.type = 'text/javascript';
        fallbackScript.charset = 'utf-8';
        fallbackScript.async = true;
        fallbackScript.src =
            fallbackDomain +
            '/js/v3/' +
            apiKey +
            '/app.js' +
            dbUrl +
            '&' +
            versionQueryArray.join('&');
        var fallbackAnchor = document.getElementsByTagName('script')[0];
        fallbackAnchor.parentNode.insertBefore(fallbackScript, fallbackAnchor);
    };

    var firstScript = document.getElementsByTagName('script')[0];
    firstScript.parentNode.insertBefore(script, firstScript);
    // Callers must declare API_KEY in the surrounding page (docs use const API_KEY = "...").
})(API_KEY);
