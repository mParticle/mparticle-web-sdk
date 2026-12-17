/* eslint-env node, es2021 */

// Check that the CDN's NUglify output preserves compatibility with the built bundles and legacy pages.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { TextDecoder } = require('util');
const { spawnSync } = require('child_process');
const { Linter } = require('eslint');
const {
    smokeTest,
    smokeModuleTest,
    isLeanCore,
    moduleNameForBundle,
} = require('./smoke-cdn-minified');
const { firstNonAsciiByte } = require('./check-ascii-dist');

// NUglify writes string escapes back out as raw characters, and a page that is not UTF-8 then fails
// to parse the bundle (3.33.0). These vendor kits already ship non-ASCII text after NUglify; any
// other bundle that does fails the check.
const KNOWN_NON_ASCII = [/^kits\/adobe\//, /^kits\/braze\//];

function nonAsciiAfterMinification(bundle, minified) {
    const offset = firstNonAsciiByte(minified);
    if (offset === -1 || KNOWN_NON_ASCII.some(known => known.test(bundle))) {
        return undefined;
    }
    const character = minified.subarray(offset, offset + 4).toString('utf8');
    return `${bundle} is not ASCII after minification: byte ${offset} starts "${
        Array.from(character)[0]
    }". Write the character with String.fromCharCode, or escape the backslash in a RegExp pattern.`;
}

// Legacy kit output only. An exception does not skip the other minifier checks.
const KNOWN_NON_ASCII_BUNDLES = new Set([
    'kits/braze/braze-3/dist/BrazeKit.iife.js',
    'kits/braze/braze-4/dist/BrazeKit.iife.js',
    'kits/braze/braze-5/dist/BrazeKit.iife.js',
    'kits/braze/braze-6/dist/BrazeKit.iife.js',
    'kits/adobe/packages/AdobeClient/dist/AdobeClientSideKit.iife.js',
    'kits/adobe/packages/AdobeServer/dist/AdobeServerSideKit.iife.js',
    'kits/adobe/HeartbeatKit/dist/AdobeHBKit.iife.js',
]);

const linter = new Linter();
const config = {
    env: { browser: true, es2022: true },
    parserOptions: { ecmaVersion: 'latest', sourceType: 'script' },
    rules: { 'no-undef': 'error' },
};

function undeclaredNames(code) {
    // Ignore /* global */ and eslint comments: the minifier strips them, so only code may count.
    const messages = linter.verify(code, config, { allowInlineConfig: false });
    const fatal = messages.find(message => message.fatal);
    if (fatal) {
        throw new Error(`does not parse: ${fatal.message}`);
    }
    return new Set(
        messages
            .filter(message => message.ruleId === 'no-undef')
            .map(message => /'(.+)' is not defined/.exec(message.message)[1])
    );
}

function introducedUndeclaredNames(original, minified) {
    const before = undeclaredNames(original);
    return Array.from(undeclaredNames(minified)).filter(
        name => !before.has(name)
    );
}

function checkMinifiedAscii(bundle, bytes) {
    const offset = bytes.findIndex(byte => byte > 0x7f);
    if (offset === -1) {
        return null;
    }
    const utf8 = bytes.subarray(offset, offset + 4).toString('utf8');
    const value = utf8.codePointAt(0);
    const hex = value.toString(16).toUpperCase();
    const codePoint = hex.padStart(4, '0');
    const character = String.fromCodePoint(value);
    const normalized = path.normalize(bundle).split(path.sep);
    const known = KNOWN_NON_ASCII_BUNDLES.has(normalized.join('/'));
    const charJson = JSON.stringify(character);
    // The public PR workflow checks this phrase in its negative fixture.
    const message = [
        `${bundle} is not ASCII after minification: U+${codePoint} `,
        `(${charJson}) at byte offset ${offset} after NUglify. `,
        'Use a regex literal with Unicode escapes (e.g. /\\u3092/) ',
        'for patterns or String.fromCharCode(...) for strings; ',
        'NUglify can unescape string literals.',
    ].join('');
    return { known, message };
}

function checkShiftJisCore(bytes) {
    const { JSDOM } = require('jsdom');
    const page = Buffer.from('<!doctype html><meta charset="Shift_JIS">');
    const { window } = new JSDOM(page, {
        runScripts: 'outside-only',
        url: 'https://example.com/',
    });
    try {
        // A classic script with no charset of its own falls back to the page encoding.
        const decoder = new TextDecoder(window.document.characterSet);
        window.eval(decoder.decode(bytes));
        if (typeof window.mParticle === 'undefined') {
            throw new Error('window.mParticle is not defined');
        }
    } finally {
        window.close();
    }
}

async function main(bundles) {
    if (bundles.length === 0) {
        console.error('usage: check-cdn-minifier.js <bundle.js>...');
        return 2;
    }

    const outputDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cdn-minifier-'));
    const minify = spawnSync(
        'dotnet',
        [
            'run',
            '--project',
            path.join(__dirname, 'cdn-minifier'),
            '--configuration',
            'Release',
            '--',
            '--require-output',
            outputDir,
            ...bundles,
        ],
        { stdio: 'inherit' }
    );
    if (minify.status !== 0) {
        console.error('CDN minifier failed to run.');
        return 1;
    }

    let failed = false;
    for (const bundle of bundles) {
        const original = fs.readFileSync(bundle, 'utf8');
        const bytes = fs.readFileSync(path.join(outputDir, bundle));
        const nonAscii = checkMinifiedAscii(bundle, bytes);
        if (nonAscii) {
            const msg = nonAscii.message;
            if (nonAscii.known) {
                console.warn(`CDN minifier known exception: ${msg}`);
            } else {
                failed = true;
                console.error(`CDN minifier check failed: ${msg}`);
            }
        }
        let introduced;
        try {
            const minified = bytes.toString('utf8');
            introduced = introducedUndeclaredNames(original, minified);
        } catch (error) {
            failed = true;
            console.error(
                `CDN minifier check failed: ${bundle} ${error.message}`
            );
            continue;
        }
        if (introduced.length > 0) {
            failed = true;
            console.error(
                `CDN minifier check failed: ${bundle} references undeclared ${introduced.join(
                    ', '
                )} after minification.`
            );
        } else if (!nonAscii || nonAscii.known) {
            console.log(`CDN minifier check passed: ${bundle}`);
        }
    }
    const isCore = bundle => path.basename(bundle) === 'mparticle.js';
    const core = bundles.find(isCore);
    const leanCore = bundles.find(isLeanCore);
    const moduleBundles = bundles.filter(bundle =>
        Boolean(moduleNameForBundle(bundle))
    );
    const read = (dir, bundle) => {
        if (!bundle) {
            return undefined;
        }
        return fs.readFileSync(path.join(dir, bundle), 'utf8');
    };
    if (core) {
        try {
            checkShiftJisCore(fs.readFileSync(path.join(outputDir, core)));
            console.log(`CDN minifier Shift_JIS smoke test passed: ${core}`);
        } catch (error) {
            failed = true;
            const prefix = 'CDN minifier Shift_JIS smoke test failed:';
            console.error(`${prefix} ${core}: ${error.message}`);
        }
        const kits = bundles.filter(
            bundle =>
                bundle !== core &&
                bundle !== leanCore &&
                !moduleNameForBundle(bundle)
        );
        for (const kit of [undefined, ...kits]) {
            const label = kit || core;
            const beforeCore = read('.', core);
            const beforeKit = read('.', kit);
            const afterCore = read(outputDir, core);
            const afterKit = read(outputDir, kit);
            const before = { core: beforeCore, kit: beforeKit };
            const after = { core: afterCore, kit: afterKit };
            const smoke = await smokeTest(before, after);
            const { errors, loadOnly } = smoke;
            const { checkoutMissesBeforeMinification } = smoke;
            const checkoutMisses = checkoutMissesBeforeMinification || [];
            if (errors.length > 0) {
                failed = true;
                console.error(
                    `CDN minifier smoke test failed: ${label} only after minification: ${errors.join(
                        ', '
                    )}`
                );
            }
            if (checkoutMisses.length > 0) {
                failed = true;
                console.error(
                    `CDN minifier smoke test failed: ${label} checkout scenario before minification: ${checkoutMisses.join(
                        ', '
                    )}`
                );
            }
            if (errors.length === 0 && checkoutMisses.length === 0) {
                console.log(
                    `CDN minifier smoke test passed: ${label}${
                        loadOnly
                            ? ' (load only: it does not register as a kit)'
                            : ''
                    }${
                        checkoutMissesBeforeMinification
                            ? ' (with its checkout scenario)'
                            : ''
                    }`
                );
            }
        }
    }
    if (leanCore) {
        try {
            checkShiftJisCore(fs.readFileSync(path.join(outputDir, leanCore)));
            console.log(
                `CDN minifier Shift_JIS smoke test passed: ${leanCore}`
            );
        } catch (error) {
            failed = true;
            const prefix = 'CDN minifier Shift_JIS smoke test failed:';
            console.error(`${prefix} ${leanCore}: ${error.message}`);
        }
        const { errors, baselineErrors } = await smokeTest(
            { core: read('.', leanCore) },
            { core: read(outputDir, leanCore) }
        );
        if (baselineErrors.length > 0) {
            failed = true;
            console.error(
                `CDN minifier smoke test failed: ${leanCore} throws before minification: ${baselineErrors.join(
                    ', '
                )}`
            );
        }
        if (errors.length > 0) {
            failed = true;
            console.error(
                `CDN minifier smoke test failed: ${leanCore} only after minification: ${errors.join(
                    ', '
                )}`
            );
        }
        if (baselineErrors.length === 0 && errors.length === 0) {
            console.log(`CDN minifier smoke test passed: ${leanCore}`);
        }
    }
    for (const moduleBundle of moduleBundles) {
        if (!leanCore) {
            failed = true;
            console.error(
                `CDN minifier smoke test failed: ${moduleBundle} requires mparticle.lean.js in the same run`
            );
            continue;
        }
        const { beforeErrors, afterErrors } = await smokeModuleTest(
            { core: read('.', leanCore), module: read('.', moduleBundle) },
            {
                core: read(outputDir, leanCore),
                module: read(outputDir, moduleBundle),
            },
            moduleNameForBundle(moduleBundle)
        );
        if (beforeErrors.length > 0) {
            failed = true;
            console.error(
                `CDN minifier smoke test failed: ${moduleBundle} before minification: ${beforeErrors.join(
                    ', '
                )}`
            );
        }
        if (afterErrors.length > 0) {
            failed = true;
            console.error(
                `CDN minifier smoke test failed: ${moduleBundle} after minification: ${afterErrors.join(
                    ', '
                )}`
            );
        }
        if (beforeErrors.length === 0 && afterErrors.length === 0) {
            console.log(
                `CDN minifier smoke test passed: ${moduleBundle} (with ${leanCore} and tracking scenario)`
            );
        }
    }
    return failed ? 1 : 0;
}

if (require.main === module) {
    main(process.argv.slice(2)).then(
        code => process.exit(code),
        error => {
            console.error(`CDN minifier check could not run: ${error.message}`);
            process.exit(1);
        }
    );
}

module.exports = {
    checkMinifiedAscii,
    checkShiftJisCore,
    introducedUndeclaredNames,
    nonAsciiAfterMinification,
};
