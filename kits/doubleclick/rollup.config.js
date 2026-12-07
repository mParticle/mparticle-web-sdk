import resolve from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';
import terserPlugin from '../../scripts/rollup/terserPlugin';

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

export default [
    {
        input: production.input,
        output: {
            ...production.output,
            format: 'iife',
            file: 'dist/DoubleClick-Kit.iife.js',
            name: 'mpDoubleClickKit',
        },
        plugins: [...production.plugins, terserPlugin],
    },
    {
        input: production.input,
        output: {
            ...production.output,
            format: 'cjs',
            file: 'dist/DoubleClick-Kit.common.js',
            name: 'mpDoubleClickKit',
        },
        plugins: [...production.plugins],
    },
];
