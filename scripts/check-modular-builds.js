/* eslint-env node, es2021 */

// Checks the lean SDK and module builds in test/modular/: each module's code is
// in its module file and not in the lean SDK, every file and the lean SDK joined
// with each module parse as ES5, and the Terser output stays inside the size
// gates. The V3 candidate ships these exact files.
// The source-level boundary check is test/jest/moduleBoundaries.spec.ts; this
// one sees what Rollup actually bundled.

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const acorn = require('acorn');

const FULL = 'mparticle.js';
const LEAN = 'mparticle.lean.js';
const MODULES = { buttonTracking: 'mparticle.buttonTracking.js' };

// Strings that survive minification: literals and property names.
const MODULE_MARKERS = {
    buttonTracking: [
        'mParticle button tracking: ',
        'ApplePaySession',
        'aria-haspopup',
    ],
};
const CORE_MARKERS = ['_BatchValidator', '_registerErrorReportingService'];

// gzip -9 of the Terser output, about 5% above the 3.44.1 sizes (lean 68889,
// button tracking ~15870 after checkout intent and description hardening).
// An unminified build is well over either.
const MAX_LEAN_BYTES = 72400;
const MAX_MODULE_BYTES = { buttonTracking: 16500 };
// The lean SDK must leave out at least a tenth of the full SDK, and splitting
// may cost at most 4% over the full SDK when every module is served.
const MAX_LEAN_SHARE_OF_FULL = 0.9;
const MAX_LEAN_PLUS_MODULES_SHARE_OF_FULL = 1.04;

const gzip = text => zlib.gzipSync(text, { level: 9 }).length;

function parsesAsES5(label, code, failures) {
    try {
        acorn.parse(code, { ecmaVersion: 5, sourceType: 'script' });
    } catch (error) {
        failures.push(`${label} does not parse as ES5: ${error.message}`);
    }
}

function checkModularBuilds(dir) {
    const read = file => fs.readFileSync(path.join(dir, file), 'utf8');
    const failures = [];
    const full = read(FULL);
    const lean = read(LEAN);
    const modules = Object.fromEntries(
        Object.entries(MODULES).map(([name, file]) => [name, read(file)])
    );

    for (const [name, markers] of Object.entries(MODULE_MARKERS)) {
        for (const marker of markers) {
            if (lean.includes(marker))
                failures.push(
                    `${LEAN} carries ${name} code: ${JSON.stringify(marker)}`
                );
            if (!modules[name].includes(marker))
                failures.push(
                    `${MODULES[name]} lacks ${JSON.stringify(marker)}`
                );
            if (!full.includes(marker))
                failures.push(`${FULL} lacks ${JSON.stringify(marker)}`);
        }
    }
    for (const marker of CORE_MARKERS) {
        if (!lean.includes(marker))
            failures.push(`${LEAN} lacks ${JSON.stringify(marker)}`);
        for (const [name, code] of Object.entries(modules)) {
            if (code.includes(marker))
                failures.push(
                    `${MODULES[name]} carries core code: ${JSON.stringify(
                        marker
                    )}`
                );
        }
    }

    parsesAsES5(FULL, full, failures);
    parsesAsES5(LEAN, lean, failures);
    for (const [name, code] of Object.entries(modules)) {
        parsesAsES5(MODULES[name], code, failures);
        parsesAsES5(
            `${LEAN} joined with ${MODULES[name]}`,
            lean + '\n' + code,
            failures
        );
    }
    const leanPlusModules = [lean, ...Object.values(modules)].join('\n');
    parsesAsES5(`${LEAN} joined with every module`, leanPlusModules, failures);

    const sizes = {
        full: gzip(full),
        lean: gzip(lean),
        modules: Object.fromEntries(
            Object.entries(modules).map(([name, code]) => [name, gzip(code)])
        ),
        leanPlusModules: gzip(leanPlusModules),
    };
    if (sizes.lean > MAX_LEAN_BYTES) {
        failures.push(
            `${LEAN} is ${sizes.lean} B, over its ${MAX_LEAN_BYTES} B budget`
        );
    }
    for (const [name, size] of Object.entries(sizes.modules)) {
        if (size > MAX_MODULE_BYTES[name]) {
            failures.push(
                `${MODULES[name]} is ${size} B, over its ${MAX_MODULE_BYTES[name]} B budget`
            );
        }
    }
    if (sizes.lean > sizes.full * MAX_LEAN_SHARE_OF_FULL) {
        failures.push(
            `lean SDK is ${sizes.lean} B, more than ${MAX_LEAN_SHARE_OF_FULL *
                100}% of the full SDK's ${sizes.full} B`
        );
    }
    if (
        sizes.leanPlusModules >
        sizes.full * MAX_LEAN_PLUS_MODULES_SHARE_OF_FULL
    ) {
        failures.push(
            `lean SDK plus modules is ${
                sizes.leanPlusModules
            } B, more than ${MAX_LEAN_PLUS_MODULES_SHARE_OF_FULL *
                100}% of the full SDK's ${sizes.full} B`
        );
    }
    return { failures, sizes };
}

function main(dir) {
    const { failures, sizes } = checkModularBuilds(dir);
    console.log('Terser build sizes, gzip -9 in bytes:');
    for (const [label, size] of [
        ['full SDK', sizes.full],
        ['lean SDK', sizes.lean],
        ...Object.entries(sizes.modules).map(([name, size]) => [
            `module ${name}`,
            size,
        ]),
        ['lean SDK + modules', sizes.leanPlusModules],
    ]) {
        console.log(`  ${label.padEnd(26)} ${String(size).padStart(8)}`);
    }
    if (failures.length) {
        failures.forEach(failure =>
            console.error(`Modular build check failed: ${failure}`)
        );
        return 1;
    }
    console.log('Modular build check passed.');
    return 0;
}

if (require.main === module) {
    try {
        process.exitCode = main(path.join(__dirname, '..', 'test', 'modular'));
    } catch (error) {
        console.error(`Modular build check could not run: ${error.message}`);
        process.exitCode = 1;
    }
}

module.exports = { checkModularBuilds };
