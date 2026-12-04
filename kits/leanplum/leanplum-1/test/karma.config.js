const { DEBUG } = process.env || 'false';
const { getLocalKarmaSettings } = require('../../../karma.local.shared');

const files = [
    '../node_modules/@mparticle/web-sdk/dist/mparticle.js',
    'config.js',
    '../dist/LeanplumAnalyticsEventForwarder.iife.js',
    { pattern: '../dist/LeanplumAnalyticsEventForwarder.common.js', included: false },
    'lib/mockhttprequest.js',
    'test-bundle.js',
];

let browsers = ['ChromeHeadless', 'FirefoxHeadless'];
let singleRun = true;

if (DEBUG === 'true') {
    browsers = ['Chrome'];
    singleRun = false;
}

module.exports = function (config) {
    config.set({
        ...getLocalKarmaSettings(),
        frameworks: ['mocha', 'chai'],
        files,
        reporters: ['progress'],
        port: 9876,
        colors: true,
        logLevel: config.LOG_INFO,
        browsers,
        concurrency: Infinity,
        customLaunchers: {
            FirefoxHeadless: {
                base: 'Firefox',
                flags: ['-headless'],
            },
        },
        singleRun,
    });
};
