import resolve from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';
import terserPlugin from '../../scripts/rollup/terserPlugin';

const plugins = [
    resolve({ browser: true }),
    commonjs({ strictRequires: false, requireReturnsDefault: 'auto' }),
];

export default [
    {
        input: 'src/DeviceMatchEventForwarder.js',
        output: {
            file: 'dist/DeviceMatchEventForwarder.iife.js',
            format: 'iife',
            exports: 'named',
            name: 'mpDeviceMatchKit',
            strict: false,
        },
        plugins: [...plugins, terserPlugin],
    },
    {
        input: 'src/DeviceMatchEventForwarder.js',
        output: {
            file: 'dist/DeviceMatchEventForwarder.common.js',
            format: 'cjs',
            exports: 'named',
            name: 'mpDeviceMatchKit',
            strict: false,
        },
        plugins,
    },
];
