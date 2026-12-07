import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

const {
    checkKitVendorMajors,
    singleMajorOf,
} = require('../../scripts/check-kit-vendor-majors');

const repoKitsDir = path.join(__dirname, '..', '..', 'kits');

function copyKitManifests(fromDir: string, toDir: string) {
    for (const entry of fs.readdirSync(fromDir, { withFileTypes: true })) {
        if (entry.name === 'node_modules' || entry.name.startsWith('.')) {
            continue;
        }
        const from = path.join(fromDir, entry.name);
        const to = path.join(toDir, entry.name);
        if (entry.isDirectory()) {
            copyKitManifests(from, to);
        } else if (entry.name === 'package.json') {
            fs.mkdirSync(toDir, { recursive: true });
            fs.copyFileSync(from, to);
        }
    }
}

function findManifests(dir: string): string[] {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
        const entryPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            return findManifests(entryPath);
        }
        return entry.name === 'package.json' ? [entryPath] : [];
    });
}

describe('kit vendor major check', () => {
    let kitsDir: string;

    function editManifest(kitPath: string, edit: (manifest: any) => void) {
        const file = path.join(kitsDir, kitPath, 'package.json');
        const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
        edit(manifest);
        fs.writeFileSync(file, JSON.stringify(manifest, null, 4));
    }

    beforeEach(() => {
        kitsDir = path.join(
            fs.mkdtempSync(path.join(os.tmpdir(), 'mparticle-kit-majors-')),
            'kits'
        );
        copyKitManifests(repoKitsDir, kitsDir);
    });

    afterEach(() => {
        fs.rmSync(path.dirname(kitsDir), { force: true, recursive: true });
    });

    it('passes the kits as committed and checks every Braze kit', () => {
        const result = checkKitVendorMajors(repoKitsDir);

        expect(result.failures).toEqual([]);
        expect(result.vendorRangesChecked).toBe(4);
        expect(result.packagesChecked).toBeGreaterThan(30);
    });

    it('fails every Braze kit moved onto Braze 7 (the mParticle/mparticle-web-sdk#2036 shape)', () => {
        for (const major of [3, 4, 5, 6]) {
            editManifest(`braze/braze-${major}`, manifest => {
                manifest.dependencies['@braze/web-sdk'] = '^7.1.0';
            });
        }

        expect(checkKitVendorMajors(kitsDir).failures).toEqual(
            [3, 4, 5, 6].map(
                major =>
                    `kits/braze/braze-${major}/package.json dependencies @braze/web-sdk is ^7.1.0, expected a range within major ${major}`
            )
        );
    });

    it('fails every kit whose mParticle web SDK floor moves (the mParticle/mparticle-web-sdk#2034 shape)', () => {
        const expected: string[] = [];
        for (const file of findManifests(kitsDir)) {
            const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
            for (const field of ['dependencies', 'peerDependencies', 'devDependencies', 'optionalDependencies']) {
                if (manifest[field]?.['@mparticle/web-sdk']) {
                    manifest[field]['@mparticle/web-sdk'] = '^3.41.2';
                    expected.push(
                        `${path.relative(path.dirname(kitsDir), file)} ${field} @mparticle/web-sdk is ^3.41.2, expected ^3.0.0`
                    );
                }
            }
            fs.writeFileSync(file, JSON.stringify(manifest, null, 4));
        }

        const { failures } = checkKitVendorMajors(kitsDir);
        expect(expected.length).toBeGreaterThan(30);
        expect(failures.sort()).toEqual(expected.sort());
    });

    it('fails a vendor package newly added to a versioned kit on the wrong major', () => {
        editManifest('amplitude/amplitude-8', manifest => {
            manifest.dependencies = { 'amplitude-js': '^9.0.0' };
        });

        expect(checkKitVendorMajors(kitsDir).failures).toEqual([
            'kits/amplitude/amplitude-8/package.json dependencies amplitude-js is ^9.0.0, expected a range within major 8',
        ]);
    });

    it('fails a vendor range declared under optionalDependencies on the wrong major', () => {
        editManifest('braze/braze-6', manifest => {
            manifest.optionalDependencies = { '@braze/web-sdk': '^7.0.0' };
        });

        expect(checkKitVendorMajors(kitsDir).failures).toEqual([
            'kits/braze/braze-6/package.json optionalDependencies @braze/web-sdk is ^7.0.0, expected a range within major 6',
        ]);
    });

    it('fails a versioned kit whose vendor folder name contains a hyphen', () => {
        const kitDir = path.join(kitsDir, 'dynamic-yield', 'dynamic-yield-2');
        fs.mkdirSync(kitDir, { recursive: true });
        fs.writeFileSync(
            path.join(kitDir, 'package.json'),
            JSON.stringify({ dependencies: { 'dynamic-yield-sdk': '^3.0.0' } })
        );

        expect(checkKitVendorMajors(kitsDir).failures).toEqual([
            'kits/dynamic-yield/dynamic-yield-2/package.json dependencies dynamic-yield-sdk is ^3.0.0, expected a range within major 2',
        ]);
    });

    it.each([
        ['^6.9.0', 6],
        ['~4.2.1', 4],
        ['5.5.0', 5],
        ['3.x', 3],
        ['7', 7],
        ['^6.0.0-beta.1', 6],
        ['>=6.0.0', null],
        ['^6.0.0 || ^7.0.0', null],
        ['*', null],
        ['latest', null],
    ])('reads %s as major %p', (range, major) => {
        expect(singleMajorOf(range)).toBe(major);
    });
});
