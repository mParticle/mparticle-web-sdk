import { TextDecoder, TextEncoder } from 'util';

// jsdom needs these, and the jsdom test environment does not provide them.
Object.assign(globalThis, { TextEncoder, TextDecoder });

const {
    checkMinifiedAscii,
    checkShiftJisCore,
    introducedUndeclaredNames,
} = require('../../scripts/check-cdn-minifier');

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
