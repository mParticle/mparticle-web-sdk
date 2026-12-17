const { BUILD, ENVIRONMENT, BUILDALL } = process.env;

import resolve from '@rollup/plugin-node-resolve';
import babel from '@rollup/plugin-babel';
import terser from '@rollup/plugin-terser';
import typescript from '@rollup/plugin-typescript';
import commonjs from '@rollup/plugin-commonjs';
import json from '@rollup/plugin-json';
import { escapeNonAsciiPlugin } from './scripts/rollup/escapeNonAsciiPlugin';
import { saveUnminifiedPlugin } from './scripts/rollup/terserPlugin';
const extensions = ['.js', '.ts'];

const defaultOutputOptions = {
    name: 'mParticle',
    strict: false,
    sourcemap: ENVIRONMENT !== 'prod' ? 'inline' : false,
};

const defaultBabel = babel({
    extensions,
    include: ['src/**/*'],
    babelHelpers: 'runtime',
    // tsconfig's sourceMap comments point at .js.map files that never exist on disk
    inputSourceMap: false,
});

function iifeBuild(input, file, saveUnminified = false) {
    const outputPlugins = saveUnminified
        ? [saveUnminifiedPlugin, terser({ format: { ascii_only: true } })]
        : [terser({ format: { ascii_only: true } })];
    return {
        input,
        output: {
            ...defaultOutputOptions,
            file,
            format: 'iife',
            name: 'mParticle',
            plugins: outputPlugins,
        },
        plugins: [
            defaultBabel,
            resolve(),
            commonjs({
                include: 'node_modules/**',
            }),
            typescript({ tsconfig: './tsconfig.json' }),
            json(),
            escapeNonAsciiPlugin(),
        ],
    };
}

const modularBuilds = ['modularFull', 'modularLean', 'modularButtonTracking'];

const builds = {
    iife: {
        input: 'src/mparticle-instance-manager.ts',
        output: {
            ...defaultOutputOptions,
            file: 'dist/mparticle.js',
            format: 'iife',
            name: 'mParticle',
            plugins: [
                saveUnminifiedPlugin,
                terser({ format: { ascii_only: true } }),
            ],
        },
        plugins: [
            defaultBabel,
            resolve(),
            commonjs({
                include: 'node_modules/**',
            }),
            typescript({ tsconfig: './tsconfig.json' }),
            json(),
            escapeNonAsciiPlugin(),
        ],
    },
    cjs: {
        input: 'src/mparticle-instance-manager.ts',
        output: {
            ...defaultOutputOptions,
            file: 'dist/mparticle.common.js',
            format: 'cjs',
            name: 'mParticle',
            intro:
                "if (typeof globalThis !== 'undefined') {globalThis.regeneratorRuntime = undefined}",
            plugins: [terser({ format: { ascii_only: true } })],
        },
        plugins: [
            defaultBabel,
            resolve(),
            commonjs({
                include: 'node_modules/**',
            }),
            typescript({ tsconfig: './tsconfig.json' }),
            json(),
            escapeNonAsciiPlugin(),
        ],
    },
    esm: {
        input: 'src/mparticle-instance-manager.ts',
        output: {
            ...defaultOutputOptions,
            file: 'dist/mparticle.esm.js',
            format: 'esm',
            name: 'mParticle',
            intro:
                "if (typeof globalThis !== 'undefined') {globalThis.regeneratorRuntime = undefined}",
            plugins: [terser({ format: { ascii_only: true } })],
        },
        plugins: [
            defaultBabel,
            resolve(),
            commonjs({
                include: 'node_modules/**',
            }),
            typescript({ tsconfig: './tsconfig.json' }),
            json(),
            escapeNonAsciiPlugin(),
        ],
    },
    // The modular builds stay out of dist/, so npm packs only the full SDK;
    // scripts/package-v3-candidate.ts copies them into the V3 candidate. The
    // full SDK is built here too, so every size is measured on the same code.
    modularFull: iifeBuild(
        'src/mparticle-instance-manager.ts',
        'test/modular/mparticle.js'
    ),
    modularLean: iifeBuild(
        'src/mparticle-lean.ts',
        'test/modular/mparticle.lean.js',
        true
    ),
    modularButtonTracking: {
        ...iifeBuild(
            'src/buttonTracking/buttonTrackingModuleEntry.ts',
            'test/modular/mparticle.buttonTracking.js'
        ),
        output: {
            file: 'test/modular/mparticle.buttonTracking.js',
            format: 'iife',
            strict: false,
            sourcemap: false,
            plugins: [
                saveUnminifiedPlugin,
                terser({ format: { ascii_only: true } }),
            ],
        },
    },
    stub: {
        input: 'src/stub/mparticle.stub.js',
        output: {
            file: 'dist/mparticle.stub.js',
            ...defaultOutputOptions,
            format: 'iife',
            name: 'mParticle',
        },
    },
};

let selectedBuilds = [];
if (BUILDALL) {
    for (let build of Object.keys(builds)) {
        if (!modularBuilds.includes(build)) {
            selectedBuilds.push(builds[build]);
        }
    }
} else if (BUILD === 'modular') {
    selectedBuilds = modularBuilds.map(build => builds[build]);
} else {
    selectedBuilds.push(builds[BUILD]);
}

export default selectedBuilds;
