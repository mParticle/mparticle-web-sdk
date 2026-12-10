import resolve from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';
import terserPlugin from '../../scripts/rollup/terserPlugin';

const plugins = [
    resolve({ browser: true }),
    commonjs({ strictRequires: false, requireReturnsDefault: 'auto' }),
];

export default [
    {
        input: 'src/Inspectlet.js',
        output: {
            file: 'dist/Inspectlet.iife.js',
            format: 'iife',
            exports: 'named',
            name: 'mpInspectletKit',
            strict: false,
        },
        plugins: [...plugins, terserPlugin],
    },
    {
        input: 'src/Inspectlet.js',
        output: {
            file: 'dist/Inspectlet.common.js',
            format: 'cjs',
            exports: 'named',
            name: 'mpInspectletKit',
            strict: false,
        },
        plugins,
    },
];
