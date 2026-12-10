var MODULE = process.env.MODULE;

var files = {
    client: '../packages/AdobeClient/src/AdobeClientSideKit.js',
    server: '../packages/AdobeServer/src/AdobeServerSideKit.js'
};

module.exports = {
    testEnvironment: 'jsdom',
    transform: { '\\.js$': ['babel-jest', { rootMode: 'upward' }] },
    setupFiles: ['./setup/mParticle.js', './mockhttprequest.js', files[MODULE]]
};
