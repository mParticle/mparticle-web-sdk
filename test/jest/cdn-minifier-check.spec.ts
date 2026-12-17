import * as fs from 'fs';
import * as path from 'path';
import { TextDecoder, TextEncoder } from 'util';

// jsdom needs these, and the jsdom test environment does not provide them.
Object.assign(globalThis, { TextEncoder, TextDecoder });

const {
    checkMinifiedAscii,
    checkShiftJisCore,
    introducedUndeclaredNames,
} = require('../../scripts/check-cdn-minifier');
const { smokeModuleTest } = require('../../scripts/smoke-cdn-minified');

describe('introducedUndeclaredNames', () => {
    const original =
        '(function(){const K="k";function f(o){const{[K]:t,...r}=o||{};return[t,r]}window.f=f})();';

    it('reports a name the minifier left undeclared', () => {
        const nuglified =
            '(function(){function n(n){const{[K]:t,...r}=n||{};return[t,r]}window.f=n})()';

        expect(introducedUndeclaredNames(original, nuglified)).toEqual(['K']);
    });

    it('passes when every reference was renamed with its declaration', () => {
        const renamed =
            '(function(){const n="k";function t(t){const{[n]:i,...r}=t||{};return[i,r]}window.f=t})()';

        expect(introducedUndeclaredNames(original, renamed)).toEqual([]);
    });

    it('ignores global comments, which the minifier strips', () => {
        const withGlobalComment =
            '/* global Suppressed */\n(function(){return typeof Suppressed=="function"?Suppressed:null})();';
        const stripped =
            '(function(){return typeof Suppressed=="function"?Suppressed:null})()';

        expect(introducedUndeclaredNames(withGlobalComment, stripped)).toEqual([]);
    });

    it('throws when the minified bundle does not parse', () => {
        expect(() => introducedUndeclaredNames(original, '(function(){')).toThrow(
            'does not parse'
        );
    });
});

describe('checkMinifiedAscii', () => {
    const nonAscii = Buffer.from(`var x="${String.fromCodePoint(0x1f642)}";`);

    it('accepts ASCII Unicode escapes in minified output', () => {
        expect(checkMinifiedAscii('dist/mparticle.js', Buffer.from('/\\u3092/'))).toBeNull();
    });

    it('reports the first character, its byte offset, and how to fix it', () => {
        expect(checkMinifiedAscii('dist/mparticle.js', nonAscii)).toEqual({
            known: false,
            message: expect.stringContaining(
                `U+1F642 ("${String.fromCodePoint(0x1f642)}") at byte offset 7`
            ),
        });
        const { message } = checkMinifiedAscii('dist/mparticle.js', nonAscii);
        expect(message).toContain('is not ASCII after minification');
        expect(message).toContain('String.fromCharCode');
    });

    it('only allows the named legacy kit paths, not matching names or folders', () => {
        expect(checkMinifiedAscii('kits/braze/braze-6/dist/BrazeKit.iife.js', nonAscii).known).toBe(true);
        expect(checkMinifiedAscii('kits/adobe/HeartbeatKit/dist/AdobeHBKit.iife.js', nonAscii).known).toBe(true);
        expect(checkMinifiedAscii('kits/braze/braze-7/dist/BrazeKit.iife.js', nonAscii).known).toBe(false);
        expect(checkMinifiedAscii('kits/adobe/HeartbeatKit/dist/OtherKit.iife.js', nonAscii).known).toBe(false);
    });
});

describe('checkShiftJisCore', () => {
    it('evaluates the bytes with the legacy page encoding, not UTF-8', () => {
        const bytes = Buffer.concat([
            Buffer.from('if (document.characterSet === "Shift_JIS" && "'),
            Buffer.from([0x82, 0xa0]),
            Buffer.from('" === "\\u3042") window.mParticle = {};'),
        ]);
        expect(() => checkShiftJisCore(bytes)).not.toThrow();
    });

    it('fails when the code runs without defining window.mParticle', () => {
        expect(() => checkShiftJisCore(Buffer.from('window.other = {};'))).toThrow(
            'window.mParticle is not defined'
        );
    });

    it('fails when legacy decoding breaks the script', () => {
        const bytes = Buffer.from(`window.mParticle = "${String.fromCharCode(0x3092)}\\"";`);
        expect(() => checkShiftJisCore(bytes)).toThrow();
    });
});

describe('modular V3 candidate bundles in CDN minifier checks', () => {
    const root = path.join(__dirname, '../..');

    it('saves unminified baselines for modularLean and modularButtonTracking in rollup.config.js', () => {
        const rollupConfig = fs.readFileSync(
            path.join(root, 'rollup.config.js'),
            'utf8'
        );
        expect(rollupConfig).toMatch(
            /modularLean:\s*iifeBuild\(\s*'src\/mparticle-lean\.ts',\s*'test\/modular\/mparticle\.lean\.js',\s*true\s*\)/
        );
        const buttonTrackingBlock = rollupConfig.match(
            /modularButtonTracking:\s*\{[\s\S]*?\n\s{4}\},/
        );
        expect(buttonTrackingBlock).not.toBeNull();
        expect((buttonTrackingBlock as RegExpMatchArray)[0]).toMatch(
            /plugins:\s*\[\s*saveUnminifiedPlugin,\s*terser\(\{ format: \{ ascii_only: true \} \}\),\s*\]/
        );
    });

    it('exercises buttonTracking on lean core before and after minification and rejects missing registration or broken tracking', async () => {
        const leanCore = `
            (function () {
                var modules = {};
                var instance = {
                    _Events: { logEvent: function () {} }
                };
                window.mParticle = {
                    _registerModule: function (name, mod) {
                        modules[name] = mod;
                    },
                    getInstance: function () { return instance; },
                    init: function () {
                        var mod = modules.buttonTracking;
                        if (mod && typeof mod.createTracker === 'function') {
                            var tracker = mod.createTracker(instance);
                            window.__mpBtn__ = { tracker: tracker };
                            tracker.init();
                        }
                    }
                };
            })();
        `;
        const fullCoreWithoutRegisterModule = `
            (function () {
                window.mParticle = { init: function () {} };
            })();
        `;
        const workingModule = `
            (function () {
                window.mParticle._registerModule('buttonTracking', {
                    createTracker: function (inst) {
                        return {
                            init: function () {
                                document.addEventListener('click', function () {
                                    inst._Events.logEvent({
                                        name: 'Auto Button Click',
                                        data: { is_auto_button_click: true },
                                    });
                                });
                            }
                        };
                    }
                });
            })();
        `;
        const brokenModule = `
            (function () {
                window.mParticle._registerModule('buttonTracking', {
                    createTracker: function () {
                        return { init: function () {} };
                    }
                });
            })();
        `;

        await expect(
            smokeModuleTest(
                { core: leanCore, module: workingModule },
                { core: leanCore, module: workingModule },
                'buttonTracking'
            )
        ).resolves.toEqual({ beforeErrors: [], afterErrors: [] });

        const missingReg = await smokeModuleTest(
            { core: fullCoreWithoutRegisterModule, module: workingModule },
            { core: fullCoreWithoutRegisterModule, module: workingModule },
            'buttonTracking'
        );
        expect(missingReg.beforeErrors).toContain(
            'lean core missing _registerModule'
        );
        expect(missingReg.afterErrors).toContain(
            'lean core missing _registerModule'
        );

        const brokenAfter = await smokeModuleTest(
            { core: leanCore, module: workingModule },
            { core: leanCore, module: brokenModule },
            'buttonTracking'
        );
        expect(brokenAfter.beforeErrors).toEqual([]);
        expect(brokenAfter.afterErrors).toContain(
            'button click was not tracked'
        );
    });

    it('feeds modular lean and buttonTracking bundles to smoke-cdn-minified.js and check-cdn-minifier.js in pull-request.yml', () => {
        const workflow = fs.readFileSync(
            path.join(root, '.github/workflows/pull-request.yml'),
            'utf8'
        );
        expect(workflow).toContain('npm run build:modular');
        expect(workflow).toContain(
            'cp test/modular/mparticle.lean.js test/modular/mparticle.buttonTracking.js cdn-minifier-input/test/modular/'
        );
        expect(workflow).toMatch(
            /echo test\/modular\/mparticle\.lean\.js; echo test\/modular\/mparticle\.buttonTracking\.js;[^\n]*\n[^\n]*smoke-cdn-minified\.js/
        );
        expect(workflow).toMatch(
            /echo test\/modular\/mparticle\.lean\.js; echo test\/modular\/mparticle\.buttonTracking\.js;[^\n]*\n[^\n]*check-cdn-minifier\.js/
        );
    });
});
