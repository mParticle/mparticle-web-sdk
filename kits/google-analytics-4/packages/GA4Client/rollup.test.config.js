const { ENVIRONMENT } = process.env;

import resolve from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';

export default {
    input: 'test/src/tests.js',
    output: {
        file: 'test/test-bundle.js',
        format: 'iife',
        name: 'mParticleTests',
        globals: { sinon: 'sinon' },
    },
    external: ['sinon'],
    plugins: [resolve(), commonjs()],
};
