const { DEBUG } = process.env || 'false';
const { getLocalKarmaSettings } = require('../../../../karma.local.shared');

const files = [
    '../node_modules/@mparticle/web-sdk/dist/mparticle.js',
    '../node_modules/mocha/mocha.js',
    '../node_modules/should/should.js',
    '../node_modules/sinon/pkg/sinon.js',
    'config.js',
    '../dist/GoogleAnalytics4EventForwarderClientSide-Kit.iife.js',
    {
        pattern: '../dist/GoogleAnalytics4EventForwarderClientSide-Kit.common.js',
        included: false,
    },
    'lib/mockhttprequest.js',
    './test-bundle.js',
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
