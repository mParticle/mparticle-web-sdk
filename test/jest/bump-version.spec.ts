import * as crypto from 'crypto';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { spawnSync } from 'child_process';

const { versionFiles } = require('../../scripts/set-release-version');

const repositoryRoot = path.join(__dirname, '../..');

// Versions no dependency in a lockfile is at, so "the old version is gone"
// can be checked as plain text.
const OLD = '3.900.0';
const NEW = '3.900.1';

interface IVersionFile {
    path: string;
    fields: string[][];
}

function readJson(filePath: string) {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

// Every file under root, git's own folder left out.
function listFiles(root: string, directory = ''): string[] {
    const files: string[] = [];
    for (const entry of fs.readdirSync(path.join(root, directory), {
        withFileTypes: true,
    })) {
        const relativePath = path.posix.join(directory, entry.name);
        if (relativePath === '.git') {
            continue;
        }
        if (entry.isDirectory()) {
            files.push(...listFiles(root, relativePath));
        } else {
            files.push(relativePath);
        }
    }
    return files.sort();
}

function snapshot(root: string): Record<string, string> {
    const digests: Record<string, string> = {};
    for (const file of listFiles(root)) {
        digests[file] = crypto
            .createHash('sha256')
            .update(fs.readFileSync(path.join(root, file)))
            .digest('hex');
    }
    return digests;
}

function changedFiles(
    before: Record<string, string>,
    after: Record<string, string>
): string[] {
    return Array.from(new Set([...Object.keys(before), ...Object.keys(after)]))
        .filter(file => before[file] !== after[file])
        .sort();
}

function fieldValue(json: unknown, field: string[]): unknown {
    return field.reduce(
        (holder: any, key) => (holder == null ? undefined : holder[key]),
        json
    );
}

// The repository as the version step reads it: the root version files, the
// scripts, and every kit manifest, lockfile and matrix. No source, no
// bundles and no installed dependencies, so the first tests leave the build
// out (BUMP_VERSION_SKIP_BUILD) and the last ones run the release build
// script with a stand-in for npm. The release bundles check covers the real
// build on the release pull request.
function copyFixture(destination: string) {
    fs.mkdirSync(destination, { recursive: true });
    for (const file of [
        '.gitignore',
        '.nvmrc',
        'CHANGELOG.md',
        'VERSION',
        'package-lock.json',
        'package.json',
    ]) {
        fs.copyFileSync(
            path.join(repositoryRoot, file),
            path.join(destination, file)
        );
    }
    fs.mkdirSync(path.join(destination, 'scripts'));
    for (const file of [
        'build-v3-release.sh',
        'bump-version.sh',
        'prepare-kit-release.js',
        'set-release-version.js',
    ]) {
        fs.copyFileSync(
            path.join(repositoryRoot, 'scripts', file),
            path.join(destination, 'scripts', file)
        );
    }
    const copyKitManifests = (directory: string) => {
        for (const entry of fs.readdirSync(
            path.join(repositoryRoot, directory),
            { withFileTypes: true }
        )) {
            const relativePath = path.posix.join(directory, entry.name);
            if (entry.isDirectory()) {
                if (entry.name !== 'node_modules' && entry.name !== 'dist') {
                    copyKitManifests(relativePath);
                }
            } else if (
                entry.name === 'package.json' ||
                entry.name === 'package-lock.json' ||
                relativePath === 'kits/matrix.json' ||
                relativePath === 'kits/publish-matrix.json'
            ) {
                fs.mkdirSync(path.join(destination, directory), {
                    recursive: true,
                });
                fs.copyFileSync(
                    path.join(repositoryRoot, relativePath),
                    path.join(destination, relativePath)
                );
            }
        }
    };
    copyKitManifests('kits');
    fs.chmodSync(path.join(destination, 'scripts', 'bump-version.sh'), 0o755);
}

describe('scripts/bump-version.sh', () => {
    let outer: string;
    let mirror: string;

    function bump(...args: string[]) {
        return spawnSync(path.join(mirror, 'scripts', 'bump-version.sh'), args, {
            cwd: mirror,
            encoding: 'utf8',
            env: { ...process.env, BUMP_VERSION_SKIP_BUILD: '1' },
        });
    }

    beforeEach(() => {
        outer = fs.mkdtempSync(path.join(os.tmpdir(), 'mparticle-bump-'));
        mirror = path.join(outer, 'mirror');
        copyFixture(mirror);
        fs.writeFileSync(path.join(outer, 'outside.txt'), 'untouched\n');
        // The fixture starts at the present version, with VERSION agreeing.
        fs.writeFileSync(
            path.join(mirror, 'VERSION'),
            `${readJson(path.join(mirror, 'package.json')).version}\n`
        );
    });

    afterEach(() => {
        fs.rmSync(outer, { force: true, recursive: true });
    });

    it('is executable', () => {
        const mode = fs.statSync(
            path.join(repositoryRoot, 'scripts', 'bump-version.sh')
        ).mode;

        expect(mode & 0o111).not.toBe(0);
    });

    it('writes the version to every file that carries it and to nothing else', () => {
        expect(bump(OLD, 'minor').status).toBe(0);
        const before = snapshot(mirror);
        const changelogBefore = fs.readFileSync(
            path.join(mirror, 'CHANGELOG.md'),
            'utf8'
        );

        const result = bump(NEW, 'patch');

        expect(result.status).toBe(0);
        const files: IVersionFile[] = versionFiles();
        expect(changedFiles(before, snapshot(mirror))).toEqual(
            [...files.map(file => file.path), 'VERSION'].sort()
        );
        expect(fs.readFileSync(path.join(mirror, 'VERSION'), 'utf8')).toBe(
            `${NEW}\n`
        );
        for (const file of files) {
            const json = readJson(path.join(mirror, file.path));
            for (const field of file.fields) {
                expect(fieldValue(json, field)).toBe(NEW);
            }
        }
        // The old version is left in no file, as the release command checks.
        for (const file of listFiles(mirror)) {
            expect(
                fs.readFileSync(path.join(mirror, file), 'utf8').includes(OLD)
            ).toBe(false);
        }
        expect(fs.readFileSync(path.join(mirror, 'CHANGELOG.md'), 'utf8')).toBe(
            changelogBefore
        );
    });

    it('changes only the version fields of each file', () => {
        const files: IVersionFile[] = versionFiles();
        const before = files.map(file =>
            fs.readFileSync(path.join(mirror, file.path), 'utf8')
        );

        expect(bump(NEW, 'patch').status).toBe(0);

        files.forEach((file, index) => {
            const after = fs.readFileSync(path.join(mirror, file.path), 'utf8');
            const expected = JSON.parse(before[index]);
            for (const field of file.fields) {
                fieldValue(expected, field.slice(0, -1))[
                    field[field.length - 1]
                ] = NEW;
            }
            expect(JSON.parse(after)).toEqual(expected);
            expect(after.split('\n').length).toBe(
                before[index].split('\n').length
            );
        });
    });

    it('gives no second diff when run again', () => {
        expect(bump(NEW, 'patch').status).toBe(0);
        const first = snapshot(mirror);

        expect(bump(NEW, 'patch').status).toBe(0);

        expect(snapshot(mirror)).toEqual(first);
    });

    it('touches nothing outside the folder', () => {
        expect(bump(NEW, 'patch').status).toBe(0);

        expect(fs.readdirSync(outer).sort()).toEqual(['mirror', 'outside.txt']);
        expect(fs.readFileSync(path.join(outer, 'outside.txt'), 'utf8')).toBe(
            'untouched\n'
        );
    });

    it('adds the Unreleased heading the release command needs, once, above the history', () => {
        const before = fs.readFileSync(
            path.join(mirror, 'CHANGELOG.md'),
            'utf8'
        );
        const hadHeading = /^## \[Unreleased\]/m.test(before);

        expect(bump(NEW, 'patch').status).toBe(0);

        const after = fs.readFileSync(
            path.join(mirror, 'CHANGELOG.md'),
            'utf8'
        );
        expect(after.match(/^## \[Unreleased\]/gm)).toHaveLength(1);
        if (!hadHeading) {
            const firstSection = before.search(/^## \[/m);
            expect(after).toBe(
                `${before.slice(
                    0,
                    firstSection
                )}## [Unreleased]\n\n${before.slice(firstSection)}`
            );
        }
        expect(after.indexOf('## [Unreleased]')).toBeLessThan(
            after.search(/^## \[\d/m)
        );
    });

    it('refuses a version that is not a stable V3 version, changing nothing', () => {
        const before = snapshot(mirror);

        expect(bump().status).toBe(2);
        expect(bump('1.2').status).toBe(2);
        expect(bump('v3.900.1').status).toBe(2);
        expect(bump(NEW, 'huge').status).toBe(2);
        expect(bump('4.0.0', 'major').status).toBe(1);
        expect(bump('2.63.0', 'minor').status).toBe(1);

        expect(snapshot(mirror)).toEqual(before);
    });

    it('refuses to cut from a VERSION that package.json has moved past', () => {
        fs.writeFileSync(path.join(mirror, 'VERSION'), '3.0.0\n');
        const before = snapshot(mirror);

        const result = bump(NEW, 'patch');

        expect(result.status).toBe(1);
        expect(result.stderr).toContain('VERSION reads 3.0.0');
        expect(snapshot(mirror)).toEqual(before);
    });
});

// A stand-in for npm, first on PATH. `npm ci` installs nothing. `npm run
// build` writes one bundle file that carries the package's version line, so
// a bundle differs from one version to the next. The environment turns on
// one fault at a time:
//   STUB_NPM_FAIL_INSTALL=1     the root install exits 42
//   STUB_NPM_FAIL_KIT=<kit>     that kit's build exits 43, after the core
//                               bundle and the kit manifests were written
//   STUB_NPM_REWRITE_KIT=<kit>  that kit's build also adds a line to its own
//                               package.json
//   STUB_NPM_STRAY_FILE=<path>  that kit's build creates a stray file outside dist/
//   STUB_NPM_MODIFY_FILE=<path> that kit's build modifies an existing non-version file
const NPM_STAND_IN = `#!/bin/sh
target=.
if [ "\${2:-}" = --prefix ]; then target="$3"; fi
if [ "\${3:-}" = --prefix ]; then target="$4"; fi
case "$1" in
    ci)
        if [ "$target" = . ] && [ "\${STUB_NPM_FAIL_INSTALL:-}" = 1 ]; then
            echo "stand-in npm: the registry is unreachable" >&2
            exit 42
        fi
        ;;
    run)
        if [ "$target" = "\${STUB_NPM_FAIL_KIT:-}" ]; then
            echo "stand-in npm: the build of $target failed" >&2
            exit 43
        fi
        mkdir -p "$target/dist"
        grep -m 1 '"version"' "$target/package.json" > "$target/dist/bundle.js"
        if [ "$target" = "\${STUB_NPM_REWRITE_KIT:-}" ]; then
            echo >> "$target/package.json"
        fi
        if [ "$target" = . ] && [ -n "\${STUB_NPM_STRAY_FILE:-}" ]; then
            mkdir -p "$(dirname "$STUB_NPM_STRAY_FILE")"
            echo "stray output" > "$STUB_NPM_STRAY_FILE"
        fi
        if [ "$target" = . ] && [ -n "\${STUB_NPM_MODIFY_FILE:-}" ]; then
            echo "stray modification" >> "$STUB_NPM_MODIFY_FILE"
        fi
        ;;
esac
`;

describe('scripts/bump-version.sh with the build', () => {
    const KIT = 'kits/rokt';
    const KIT_MANIFEST = `${KIT}/package.json`;
    let outer: string;
    let mirror: string;

    function bump(env: Record<string, string>, ...args: string[]) {
        return spawnSync(path.join(mirror, 'scripts', 'bump-version.sh'), args, {
            cwd: mirror,
            encoding: 'utf8',
            env: {
                ...process.env,
                BUMP_VERSION_SKIP_BUILD: '',
                PATH: `${path.join(outer, 'bin')}${path.delimiter}${
                    process.env.PATH
                }`,
                ...env,
            },
        });
    }

    function git(...args: string[]) {
        const result = spawnSync(
            'git',
            [
                '-c',
                'commit.gpgsign=false',
                '-c',
                'user.name=Fixture',
                '-c',
                'user.email=fixture@example.com',
                ...args,
            ],
            { cwd: mirror, encoding: 'utf8' }
        );
        if (result.status !== 0) {
            throw new Error(`git ${args.join(' ')}: ${result.stderr}`);
        }
        return result.stdout;
    }

    function read(file: string) {
        return fs.readFileSync(path.join(mirror, file), 'utf8');
    }

    // The checkout as a failed run must leave it: every file, what git
    // reports as changed, and what is staged.
    function checkout() {
        return {
            files: snapshot(mirror),
            status: git('status', '--porcelain', '--untracked-files=all'),
            staged: git('diff', '--cached', '--name-status'),
        };
    }

    beforeEach(() => {
        outer = fs.mkdtempSync(path.join(os.tmpdir(), 'mparticle-bump-'));
        mirror = path.join(outer, 'mirror');
        copyFixture(mirror);
        fs.mkdirSync(path.join(outer, 'bin'));
        fs.writeFileSync(path.join(outer, 'bin', 'npm'), NPM_STAND_IN, {
            mode: 0o755,
        });
        fs.writeFileSync(
            path.join(mirror, 'VERSION'),
            `${readJson(path.join(mirror, 'package.json')).version}\n`
        );
        // The script wants the Node major in .nvmrc; the tests run on others.
        fs.writeFileSync(
            path.join(mirror, '.nvmrc'),
            `v${process.versions.node}\n`
        );
        // Bundles of the present version, committed as a release leaves them.
        for (const folder of ['dist', `${KIT}/dist`]) {
            fs.mkdirSync(path.join(mirror, folder));
            fs.writeFileSync(
                path.join(mirror, folder, 'bundle.js'),
                'the bundle before the run\n'
            );
        }
        git('init', '-q');
        git('add', '.');
        git('add', '-f', 'dist', `${KIT}/dist`);
        git('commit', '-q', '-m', 'fixture');
    });

    afterEach(() => {
        fs.rmSync(outer, { force: true, recursive: true });
    });

    it('builds, stages the bundles and writes VERSION, the same on a second run', () => {
        const result = bump({}, NEW, 'patch');

        expect(result.status).toBe(0);
        expect(read('VERSION')).toBe(`${NEW}\n`);
        expect(readJson(path.join(mirror, 'package.json')).version).toBe(NEW);
        expect(read('dist/bundle.js')).toContain(NEW);
        expect(read(`${KIT}/dist/bundle.js`)).toContain(NEW);
        const staged = git('diff', '--cached', '--name-only').split('\n');
        expect(staged).toContain('dist/bundle.js');
        expect(staged).toContain(`${KIT}/dist/bundle.js`);
        // Only bundles are staged: the version files are left to the caller.
        expect(staged.filter(file => file && !/(^|\/)dist\//.test(file))).toEqual(
            []
        );
        const first = checkout();

        expect(bump({}, NEW, 'patch').status).toBe(0);

        expect(checkout()).toEqual(first);
    }, 120000);

    it('leaves no diff when the install fails, and the same command then succeeds', () => {
        const before = checkout();

        const failed = bump({ STUB_NPM_FAIL_INSTALL: '1' }, NEW, 'patch');

        expect(failed.status).toBe(42);
        expect(failed.stdout).toContain(`Set ${NEW} in`);
        expect(failed.stderr).toContain('the same command can be run again');
        expect(checkout()).toEqual(before);
        expect(before.status).toBe('');

        const retried = bump({}, NEW, 'patch');

        expect(retried.status).toBe(0);
        expect(retried.stderr).not.toContain('VERSION reads');
        expect(read('VERSION')).toBe(`${NEW}\n`);
        expect(readJson(path.join(mirror, 'package.json')).version).toBe(NEW);
    }, 120000);

    it('puts the bundles back too when a kit fails after the core bundle was rebuilt', () => {
        const before = checkout();

        const failed = bump({ STUB_NPM_FAIL_KIT: KIT }, NEW, 'patch');

        expect(failed.status).toBe(1);
        expect(failed.stdout).toContain(`Prepared `);
        expect(checkout()).toEqual(before);
        expect(read('dist/bundle.js')).toBe('the bundle before the run\n');
        expect(read(`${KIT}/dist/bundle.js`)).toBe(
            'the bundle before the run\n'
        );

        expect(bump({}, NEW, 'patch').status).toBe(0);
    }, 120000);

    it('keeps edits that were in the checkout before a failed run', () => {
        // An uncommitted edit to a file the script writes, one to a file it
        // never writes, an untracked file, and a staged file.
        const source = read(KIT_MANIFEST);
        const manifest = JSON.parse(source);
        manifest.description = 'edited before the run';
        fs.writeFileSync(
            path.join(mirror, KIT_MANIFEST),
            `${JSON.stringify(
                manifest,
                null,
                (source.match(/^[\t ]+(?=")/m) as string[])[0]
            )}\n`
        );
        fs.appendFileSync(path.join(mirror, '.nvmrc'), '\n');
        fs.writeFileSync(path.join(mirror, 'notes.txt'), 'untracked\n');
        fs.writeFileSync(path.join(mirror, 'staged.txt'), 'staged\n');
        git('add', 'staged.txt');
        const before = checkout();

        const failed = bump({ STUB_NPM_FAIL_KIT: KIT }, NEW, 'patch');

        expect(failed.status).toBe(1);
        expect(checkout()).toEqual(before);
        expect(readJson(path.join(mirror, KIT_MANIFEST)).description).toBe(
            'edited before the run'
        );
        expect(before.status).toContain(KIT_MANIFEST);
        expect(before.status).toContain('notes.txt');
    }, 120000);

    it('writes nothing when a tool the build needs is missing', () => {
        const major = Number(process.versions.node.split('.')[0]);
        fs.writeFileSync(path.join(mirror, '.nvmrc'), `v${major + 1}.0.0\n`);
        git('commit', '-q', '-a', '-m', 'another Node');
        const before = checkout();

        const result = bump({}, NEW, 'patch');

        expect(result.status).toBe(1);
        expect(result.stderr).toContain(`needs Node ${major + 1}`);
        expect(result.stdout).not.toContain('Set ');
        expect(checkout()).toEqual(before);
    });

    it('writes nothing when a version file would be refused', () => {
        fs.writeFileSync(
            path.join(mirror, KIT_MANIFEST),
            JSON.stringify(readJson(path.join(mirror, KIT_MANIFEST)))
        );
        const before = checkout();

        const result = bump({}, NEW, 'patch');

        expect(result.status).toBe(1);
        expect(result.stderr).toContain(`${KIT_MANIFEST} would be reformatted`);
        expect(checkout()).toEqual(before);
    });

    it('refuses a build that rewrites a manifest the version step already changed', () => {
        const before = checkout();

        const result = bump({ STUB_NPM_REWRITE_KIT: KIT }, NEW, 'patch');

        expect(result.status).toBe(1);
        expect(result.stderr).toContain(
            'The build changed files outside dist/ and kits/**/dist'
        );
        expect(result.stderr).toMatch(
            new RegExp(`^M\\s+${KIT_MANIFEST}$`, 'm')
        );
        expect(checkout()).toEqual(before);
    }, 120000);

    it('undoes stray added and modified files outside dist while preserving recovery copies when the build fails the diff check', () => {
        const sourceFixture = 'src/stray-rollback-fixture.ts';
        const originalBytes = Buffer.from('export const marker = "before";\n');
        fs.mkdirSync(path.join(mirror, 'src'), { recursive: true });
        fs.writeFileSync(path.join(mirror, sourceFixture), originalBytes);
        git('add', sourceFixture);
        git('commit', '-q', '-m', 'add source fixture outside version backup');

        const before = checkout();
        const beforeIndex = git('ls-files', '--stage');

        const result = bump(
            {
                STUB_NPM_STRAY_FILE: 'stray-dir/stray.txt',
                STUB_NPM_MODIFY_FILE: sourceFixture,
            },
            NEW,
            'patch'
        );

        const recoveryMatch = result.stderr.match(
            /^Preserved stray working files before rollback in: (.+)$/m
        );
        const recoveryDir = recoveryMatch ? recoveryMatch[1].trim() : null;
        try {
            expect(result.status).toBe(1);
            expect(result.stderr).toContain(
                'The build changed files outside dist/ and kits/**/dist'
            );
            expect(result.stderr).toMatch(/^A\s+stray-dir\/stray\.txt$/m);
            expect(result.stderr).toMatch(
                /^M\s+src\/stray-rollback-fixture\.ts$/m
            );
            expect(
                fs.existsSync(path.join(mirror, 'stray-dir/stray.txt'))
            ).toBe(false);
            expect(
                fs.readFileSync(path.join(mirror, sourceFixture)).equals(
                    originalBytes
                )
            ).toBe(true);
            expect(git('ls-files', '--stage')).toBe(beforeIndex);
            expect(checkout()).toEqual(before);

            expect(recoveryDir).not.toBeNull();
            const expectedRecoveryRoot = fs.realpathSync(
                path.resolve(
                    mirror,
                    git('rev-parse', '--git-path', 'bump-version-stray').trim()
                )
            );
            expect(
                fs
                    .realpathSync(recoveryDir as string)
                    .startsWith(`${expectedRecoveryRoot}${path.sep}`)
            ).toBe(true);
            expect(
                fs.readFileSync(
                    path.join(recoveryDir as string, 'stray-dir/stray.txt'),
                    'utf8'
                )
            ).toBe('stray output\n');
            expect(
                fs.readFileSync(
                    path.join(recoveryDir as string, sourceFixture),
                    'utf8'
                )
            ).toBe('export const marker = "before";\nstray modification\n');
        } finally {
            if (recoveryDir && fs.existsSync(recoveryDir)) {
                fs.rmSync(recoveryDir, { force: true, recursive: true });
            }
        }
    }, 120000);
});
