import * as fs from 'fs';
import * as path from 'path';

const {
    nonAsciiValues,
    nonAsciiRawTokens,
} = require('../../scripts/check-ascii-dist');

// Every source file that ships in the core or a Rokt kit bundle. Checkout patterns are compiled when the
// bundle loads. The CDN's minifier turns a JavaScript string
// escape such as 'を' back into the raw character, and a page that is not UTF-8 can then make
// the browser decode the bundle with the page's encoding, where a multi-byte character swallows
// the next byte (a `]`, `)` or quote): the RegExp throws and the SDK never loads. So the code,
// comments aside, must be ASCII: a non-ASCII character is written as a regex escape, '\\u3092' in
// a string or /\u3092/ in a regex literal, which the minifier leaves alone.
//
// scripts/check-ascii-dist.js checks the built bundles and scripts/check-cdn-minifier.js what NUglify
// makes of them; this catches the same thing at the source line, before a build.
const ROOT = path.join(__dirname, '../..');
const SOURCE_DIRS = ['src', 'kits/rokt/src', 'kits/roktpayplus/src'];

function listSourceFiles(dir: string): string[] {
    const absDir = path.join(ROOT, dir);
    if (!fs.existsSync(absDir)) {
        return [];
    }
    const entries = fs.readdirSync(absDir, { withFileTypes: true });
    const files: string[] = [];
    for (const entry of entries) {
        const relPath = path.posix.join(dir, entry.name);
        if (entry.isDirectory()) {
            files.push(...listSourceFiles(relPath));
        } else if (
            entry.isFile() &&
            /\.(ts|js)$/.test(entry.name) &&
            !/\.(spec|test)\.ts$/.test(entry.name)
        ) {
            files.push(relPath);
        }
    }
    return files;
}

const FILES = SOURCE_DIRS.flatMap(listSourceFiles).sort();

describe('shipped source stays ASCII', () => {
    it('finds the source files', () => {
        expect(FILES).toContain('src/buttonTracking/checkoutIntent.ts');
        expect(FILES).toContain('kits/rokt/src/Rokt-Kit.ts');
    });

    it('flags raw non-ASCII bytes inside regex literals while allowing Unicode escapes', () => {
        const nonAscii = String.fromCharCode(0x3092);
        const rawRegex = `const pattern = /${nonAscii}/;`;
        const escapedRegex = 'const pattern = /\\u3092/;';
        const commented = `// ${nonAscii}\nconst pattern = /\\u3092/;`;

        expect(nonAsciiRawTokens(rawRegex, 'fixture.ts')).toEqual([
            `line 1: /${nonAscii}/`,
        ]);
        expect(nonAsciiRawTokens(escapedRegex, 'fixture.ts')).toEqual([]);
        expect(nonAsciiRawTokens(commented, 'fixture.ts')).toEqual([]);
    });

    it.each(FILES)('%s has no non-ASCII outside comments', file => {
        const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
        expect(nonAsciiValues(text, file)).toEqual([]);
        expect(nonAsciiRawTokens(text, file)).toEqual([]);
    });
});
