const { getLocalKarmaSettings } = require('../../../karma.local.shared');

module.exports = function(config) {
    config.set({
        ...getLocalKarmaSettings(),
        frameworks: ['mocha', 'chai'],
        files: [
            '../test-bundle.js',
            { pattern: '../../dist/OptimizelyKit.common.js', included: false },
            { pattern: '../../dist/OptimizelyKit.iife.js', included: false },
        ],
        reporters: ['progress', 'junit'],
        port: 9876,
        colors: true,
        logLevel: config.LOG_INFO,
        browsers: ['ChromeHeadless', 'Chrome', 'FirefoxHeadless', 'Safari', 'Edge', 'IE', 'Firefox'],
        autoWatch: false,
        concurrency: Infinity,
        customLaunchers: {
            FirefoxHeadless: {
                base: 'Firefox',
                flags: [ '-headless' ]
            }
        }
    });
};
