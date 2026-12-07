// This file is all boilerplate. Do not edit unless you know what you're doing.

import resolve from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';
import terserPlugin from '../../../../scripts/rollup/terserPlugin';

const plugins = [
    resolve({ browser: true }),
    commonjs({ strictRequires: false }),
];

const production = {
    input: 'src/index.js',
    output: {
        exports: 'named',
        strict: true,
    },
    plugins,
};

const testEndToEnd = {
    input:
        './node_modules/@mparticle/web-kit-wrapper/end-to-end-testapp/index.js',
    output: {
        exports: 'named',
        strict: true,
    },
    plugins,
};

const { ENVIRONMENT } = process.env;
const initialization = require('./src/initialization');

const productionBuilds = {
    iife: {
        input: production.input,
        output: {
            ...production.output,
            format: 'iife',
            file: `dist/${initialization.name}EventForwarderClientSide-Kit.iife.js`,
            name: `${initialization.name}Kit`,
        },
        plugins: [...production.plugins, terserPlugin],
    },
    cjs: {
        input: production.input,
        output: {
            ...production.output,
            format: 'cjs',
            file: `dist/${initialization.name}EventForwarderClientSide-Kit.common.js`,
            name: `${initialization.name}Kit`,
        },
        plugins: [...production.plugins],
    },
};

const testEndToEndBuild = {
    input: testEndToEnd.input,
    output: {
        ...testEndToEnd.output,
        format: 'iife',
        file: 'test/end-to-end-testapp/build/compilation.js',
        name: `${initialization.name}Kit`,
    },
    plugins: [...testEndToEnd.plugins],
};

let selectedBuilds = [];
if (ENVIRONMENT === 'production') {
    selectedBuilds.push(productionBuilds.iife, productionBuilds.cjs);
} else if (ENVIRONMENT === 'testEndToEnd') {
    selectedBuilds.push(testEndToEndBuild);
}

export default selectedBuilds;
