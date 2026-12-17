// Parses each shipped source file with TypeScript and checks every code token and non-comment trivia
// gap for raw non-ASCII, so a "//" or "/*" inside a string, template or regex literal is still read
// as code, not a comment. test/jest/asciiSource.spec.ts covers the same source directories using the
// TypeScript AST value and raw-token scans in scripts/check-ascii-dist.js (which also catch \uXXXX
// string escapes NUglify would unescape); this spec performs an independent raw-token and trivia scan
// and needs no git, so it also runs where git is masked.
import * as fs from 'fs';
import * as path from 'path';
import * as ts from 'typescript';

const NON_ASCII = /[^\x00-\x7f]/;

function firstNonAsciiInCode(fileName: string, source: string): number {
    const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest);
    const trivia = ts.createScanner(ts.ScriptTarget.Latest, false);
    let previousEnd = 0;

    function checkTrivia(end: number): number {
        const gap = source.slice(previousEnd, end);
        if (!NON_ASCII.test(gap)) return -1;

        // Only scan between AST tokens. A bare scanner can mistake text inside
        // a regex or template literal for a comment without the parser's context.
        trivia.setText(gap);
        for (
            let kind = trivia.scan();
            kind !== ts.SyntaxKind.EndOfFileToken;
            kind = trivia.scan()
        ) {
            if (
                kind === ts.SyntaxKind.SingleLineCommentTrivia ||
                kind === ts.SyntaxKind.MultiLineCommentTrivia
            ) {
                continue;
            }
            const index = trivia.getTokenText().search(NON_ASCII);
            if (index !== -1) return previousEnd + trivia.getTokenPos() + index;
        }
        return -1;
    }

    function visit(node: ts.Node): number {
        if (ts.isJSDoc(node)) return -1;
        const children = node.getChildren(file);
        if (children.length) {
            for (const child of children) {
                const index = visit(child);
                if (index !== -1) return index;
            }
            return -1;
        }

        const start = ts.isJsxText(node)
            ? node.getFullStart()
            : node.getStart(file);
        const end = node.getEnd();
        if (start >= end) return -1;
        const gapIndex = checkTrivia(start);
        if (gapIndex !== -1) return gapIndex;
        previousEnd = end;
        const index = source.slice(start, end).search(NON_ASCII);
        return index === -1 ? -1 : start + index;
    }

    const index = visit(file);
    return index === -1 ? checkTrivia(source.length) : index;
}

function sourceFiles(dir: string): string[] {
    const files: string[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const entryPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            files.push(...sourceFiles(entryPath));
        } else if (entry.isFile() && /\.(?:[jt]sx?|[cm][jt]s)$/.test(entry.name)) {
            files.push(entryPath);
        }
    }
    return files;
}

// The folders asciiSource.spec.ts lists: everything that ships in the core or a Rokt kit bundle.
const SHIPPED_SOURCE_DIRS = ['src', 'kits/rokt/src', 'kits/roktpayplus/src'];

describe('ASCII source compatibility', () => {
    const character = String.fromCharCode(0x3092);

    it('allows non-ASCII comments and ASCII Unicode escapes in code', () => {
        const source = [
            `/** ${character} */`,
            `// ${character}`,
            `const pattern = /\\u3092/; /* ${character} */`,
            `const text = String.fromCharCode(0x3092); // ${character}`,
        ].join('\n');
        expect(firstNonAsciiInCode('fixture.ts', source)).toBe(-1);
    });

    it.each([
        `const ${character} = 1;`,
        `const text = "// ${character}";`,
        `const text = \`/* ${character} */\`;`,
        `const pattern = /[//${character}]/;`,
        `const${String.fromCharCode(0xa0)}x = 1;`,
    ])('rejects raw non-ASCII outside comments: %s', source => {
        expect(firstNonAsciiInCode('fixture.ts', source)).toBe(
            source.search(NON_ASCII)
        );
    });

    it('keeps shipped core and Rokt kit code ASCII outside comments', () => {
        const root = path.resolve(__dirname, '../..');
        const failures: string[] = [];
        const fileNames = SHIPPED_SOURCE_DIRS.flatMap(dir =>
            sourceFiles(path.join(root, dir))
        ).filter(fileName => !/\.(?:spec|test)\.[jt]sx?$/.test(fileName));
        for (const fileName of fileNames) {
            const source = fs.readFileSync(fileName, 'utf8');
            const index = firstNonAsciiInCode(fileName, source);
            if (index !== -1) {
                const file = ts.createSourceFile(
                    fileName,
                    source,
                    ts.ScriptTarget.Latest
                );
                const { line, character: column } =
                    file.getLineAndCharacterOfPosition(index);
                const codePoint = source
                    .codePointAt(index)
                    .toString(16)
                    .toUpperCase()
                    .padStart(4, '0');
                failures.push(
                    `${path.relative(root, fileName)}:${line + 1}:${column + 1} U+${codePoint}`
                );
            }
        }
        if (failures.length) {
            throw new Error(
                'Use Unicode escapes in regex literals or String.fromCharCode instead of raw non-ASCII code:\n' +
                    failures.join('\n')
            );
        }
    });
});
