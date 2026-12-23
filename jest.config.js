module.exports = {
    testEnvironment: 'jsdom',
    // The built mParticle.js file needs to exist for integration tests
    setupFiles: ['./test/jest/setup.ts', './dist/mparticle.js'],
    setupFilesAfterEnv: ['jest-expect-message'],
    // Exclude kit test files that have their own test runners.
    // Adobe uses kit-level Jest; running from the root would be missing kit setup.
    // Rokt uses Vitest with .spec.ts naming, which matches Jest's default testMatch
    // and would be falsely picked up here. Other kits use Karma with tests.js
    // (no .spec suffix) so they don't need exclusion.
    testPathIgnorePatterns: ['<rootDir>/kits/adobe', '<rootDir>/kits/rokt'],
    transform: {
        'kits/rokt/src/(?!selectPlacementsAttributePersistence).+\\.ts$':
            '<rootDir>/test/jest/roktKitTransformer.js',
        '^.+\\.(ts|tsx|js)$': [
            'ts-jest',
            {
                tsconfig: {
                    allowJs: true,
                },
            },
        ],
    },
    // Some src modules import each other with an explicit .js extension, which resolves at
    // build time but not under ts-jest. Strip it so the .ts source is found.
    moduleNameMapper: {
        '^@mparticle/web-sdk/internal$': '<rootDir>/src/internal-types.ts',
        '^(\\.{1,2}/.*)\\.js$': '$1',
    },
    // Cover all of src/, not only the files a test imported.
    collectCoverageFrom: ['src/**/*.{ts,js}', '!src/**/*.d.ts'],
    coverageReporters: ['text-summary', 'lcov'],
};
