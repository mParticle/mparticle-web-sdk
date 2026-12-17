import * as fs from 'fs';
import * as path from 'path';
import * as ts from 'typescript';
import * as vm from 'vm';
// Keep both source modules in Jest's dependency graph for watch mode.
import '../../../src/buttonTracking/checkoutIntent';
import '../../../kits/rokt/src/paymentFamily';

type Tokenizer = (text: string) => string;

function loadTokenizer(
    relativePath: string,
    name: 'kitWords' | 'toWords'
): Tokenizer {
    const filename = path.resolve(__dirname, '../../..', relativePath);
    const source = fs.readFileSync(filename, 'utf8');
    // Expose the named function only in this test's copy of the module. Calling
    // it directly compares raw words before either consumer cleans them up.
    const { outputText } = ts.transpileModule(
        `${source}\nexport { ${name} as tokenizerUnderTest };\n`,
        { fileName: filename, compilerOptions: { module: ts.ModuleKind.CommonJS } }
    );
    const exports: { tokenizerUnderTest?: Tokenizer } = {};
    vm.runInNewContext(outputText, {
        exports,
        require: (id: string) => {
            // Match Jest's relative .js-to-source mapping before resolving from
            // the copied module instead of from this spec.
            const mapped = id.replace(/^(\.{1,2}\/.*)\.js$/, '$1');
            const moduleId = mapped.startsWith('.')
                ? path.resolve(path.dirname(filename), mapped)
                : mapped;
            return jest.requireActual(moduleId);
        },
    }, { filename });
    if (typeof exports.tokenizerUnderTest !== 'function') {
        throw new Error(`Expected ${name} in ${relativePath}`);
    }
    return exports.tokenizerUnderTest;
}

it('splits checkout button text into the same words in core and the Rokt kit', () => {
    const kitWords = loadTokenizer('src/buttonTracking/checkoutIntent.ts', 'kitWords');
    const toWords = loadTokenizer('kits/rokt/src/paymentFamily.ts', 'toWords');

    const cases = [
        ['  applePay2CHECK-OUT__NOW\u2011PLEASE!  ', 'apple pay check out now please'],
        ['PAYPAL_EXPRESS', 'paypal express'],
        ['---', ''],
        ['', ''],
    ];
    for (const [text, words] of cases) {
        expect(toWords(text)).toBe(words);
        expect(kitWords(text)).toBe(toWords(text));
    }
});
