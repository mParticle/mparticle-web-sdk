import resolve from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';
import terserPlugin from '../../scripts/rollup/terserPlugin';

const plugins = [
    resolve({ browser: true }),
    commonjs({ strictRequires: false, requireReturnsDefault: 'auto' }),
];

export default [
    {
        input: 'src/SimpleReach.js',
        output: {
            file: 'dist/SimpleReach.iife.js',
            format: 'iife',
            exports: 'named',
            name: 'mpSimpleReachKit',
            strict: false,
        },
        plugins: [...plugins, terserPlugin],
    },
    {
        input: 'src/SimpleReach.js',
        output: {
            file: 'dist/SimpleReach.common.js',
            format: 'cjs',
            exports: 'named',
            name: 'mpSimpleReachKit',
            strict: false,
        },
        plugins,
    },
];
