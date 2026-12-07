// This file is all boilerplate. Do not edit unless you know what you're doing.

import {
    production,
    testEndToEnd,
} from './node_modules/@mparticle/web-kit-wrapper/rollup.base';
import terserPlugin from '../../../../scripts/rollup/terserPlugin';

const { ENVIRONMENT } = process.env;
const initialization = require('./src/initialization');

const productionBuilds = {
    iife: {
        input: 'src/index.js',
        output: {
            ...production.output,
            format: 'iife',
            file: `dist/${initialization.name}EventForwarderClientSide-Kit.iife.js`,
            name: `${initialization.name}Kit`,
        },
        plugins: [...production.plugins, terserPlugin],
    },
    cjs: {
        input: 'src/index.js',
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
    input: 'test/end-to-end-testapp/index.js',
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
