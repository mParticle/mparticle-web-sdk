import * as crypto from 'crypto';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

const { checkModularBuilds } = require('../../scripts/check-modular-builds');

// Base64 of random bytes gzips to about three quarters of its length.
const incompressible = (bytes: number) =>
    `var noise="${crypto.randomBytes(bytes).toString('base64')}";`;

const core = 'var core={_BatchValidator:1,_registerErrorReportingService:2};';
const buttonTracking =
    'var tracking=["mParticle button tracking: ","ApplePaySession","aria-haspopup"];';

describe('modular build check', () => {
    let dir: string;

    function writeBuilds(lean: string, module: string, full: string) {
        fs.writeFileSync(path.join(dir, 'mparticle.lean.js'), lean);
        fs.writeFileSync(path.join(dir, 'mparticle.buttonTracking.js'), module);
        fs.writeFileSync(path.join(dir, 'mparticle.js'), full);
    }

    beforeEach(() => {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mparticle-modular-'));
    });

    afterEach(() => {
        fs.rmSync(dir, { force: true, recursive: true });
    });

    it('passes builds inside every gate and reports their gzip sizes', () => {
        const rest = incompressible(4000);
        writeBuilds(core, buttonTracking, core + buttonTracking + rest);

        const { failures, sizes } = checkModularBuilds(dir);

        expect(failures).toEqual([]);
        expect(sizes.lean).toBeGreaterThan(0);
        expect(sizes.modules.buttonTracking).toBeGreaterThan(0);
        expect(sizes.full).toBeGreaterThan(sizes.lean);
    });

    it('fails a button tracking module over its byte budget', () => {
        const module = buttonTracking + incompressible(24000);
        writeBuilds(core, module, core + module + incompressible(100000));

        expect(checkModularBuilds(dir).failures).toEqual([
            expect.stringMatching(
                /^mparticle\.buttonTracking\.js is \d+ B, over its 15300 B budget$/
            ),
        ]);
    });

    it('fails a lean SDK over its byte budget', () => {
        const lean = core + incompressible(100000);
        writeBuilds(lean, buttonTracking, lean + buttonTracking + incompressible(20000));

        expect(checkModularBuilds(dir).failures).toEqual([
            expect.stringMatching(
                /^mparticle\.lean\.js is \d+ B, over its 68900 B budget$/
            ),
        ]);
    });

    it('fails a lean SDK that saves too little of the full SDK', () => {
        const lean = core + incompressible(4000);
        writeBuilds(lean, buttonTracking, lean + buttonTracking);

        expect(checkModularBuilds(dir).failures).toEqual([
            expect.stringMatching(/^lean SDK is \d+ B, more than 90% of the full SDK's \d+ B$/),
        ]);
    });

    it('fails module code left in the lean SDK and code that does not parse as ES5', () => {
        writeBuilds(
            core + buttonTracking,
            'let tracking=["mParticle button tracking: ","ApplePaySession","aria-haspopup"];',
            core + buttonTracking + incompressible(4000)
        );

        const { failures } = checkModularBuilds(dir);

        expect(failures).toContain(
            'mparticle.lean.js carries buttonTracking code: "aria-haspopup"'
        );
        expect(failures).toContainEqual(
            expect.stringMatching(
                /^mparticle\.buttonTracking\.js does not parse as ES5/
            )
        );
    });
});
