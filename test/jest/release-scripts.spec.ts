import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import {spawn, spawnSync} from 'child_process';

const {
    cleanPublishOutputs,
    discoverPublicKitPackages,
    loadReleaseInventory,
    resolveKitPath,
    serializeBuildPaths,
    validateBuildPath,
    validatePublishMatrixCompleteness,
    validatePublicPackageName,
    validateVersion,
} = require('../../scripts/prepare-kit-release');
const {
    appendAuditSummary,
    appendCoreRecoverySummary,
    appendRecoverySummary,
    assertDistTagWillNotMoveBackward,
    auditMain,
    auditRemotePackages,
    compareStableVersions,
    main,
    packPackage,
    preflightKitArtifacts,
    publishKitArtifacts,
    reconcileAmbiguousPublishes,
    validatePackageManifest,
    verifyCurrentReleaseComplete,
    verifyPublishedCore,
    verifyRemotePackage,
    waitForPublishedCore,
} = require('../../scripts/publish-kits');
const {
    installAndBuildKits,
    previewKitRelease,
} = require('../../scripts/preview-kit-release');

describe('kit release scripts', () => {
    it.each([1, 2, 3])('keeps staging-step-%s V2-only', step => {
        const yaml = require('js-yaml');
        const workflow = fs.readFileSync(
            path.join(__dirname, `../../.github/workflows/staging-step-${step}.yml`),
            'utf8'
        );
        const definition = yaml.load(workflow);
        const inputs = definition.on.workflow_dispatch.inputs;

        expect(definition.name).toMatch(
            new RegExp(`^V2 Release - Step ${step}(?:$|:)`)
        );
        expect(definition['run-name']).toMatch(
            new RegExp(`^V2 Release - Step ${step}(?:$| )`)
        );
        expect(inputs.track).toBeUndefined();
        expect(inputs.resumeKitReleaseTag).toBeUndefined();
        expect(inputs.dryRun).toEqual({
            description: expect.any(String),
            required: true,
            type: 'boolean',
            default: true,
        });
        expect(workflow).not.toContain('inputs.track');
        expect(workflow).not.toContain('resumeKitReleaseTag');
        expect(workflow).not.toContain('refs/heads/v3-staging');
        expect(workflow).not.toContain('v3-shadow-candidate.yml');
        expect(workflow).not.toContain('scripts/publish-kits.js');
        expect(definition.jobs['publish-kits']).toBeUndefined();
        expect(definition.jobs['audit-kits']).toBeUndefined();
        expect(definition.jobs['package-v3-candidate']).toBeUndefined();
        expect(definition.jobs['upload-v3-candidate']).toBeUndefined();
        expect(definition.jobs['verify-release-artifacts']).toBeUndefined();
        if (step === 1) {
            expect(definition.jobs.release.env.GITHUB_TOKEN).toBe(
                '${{ secrets.MP_SEMANTIC_RELEASE_BOT }}'
            );
            expect(definition.jobs.release.env.TRACK).toBe('v2');
        } else if (step === 3) {
            const synchronize = definition.jobs['synchronize-branches'];
            expect(synchronize.env.GITHUB_TOKEN).toBe(
                '${{ secrets.MP_SEMANTIC_RELEASE_BOT }}'
            );
            const checkout = synchronize.steps.find(entry =>
                entry.uses?.startsWith('actions/checkout@')
            );
            expect(checkout).toBeDefined();
            expect(checkout.with.token).toBe(
                '${{ secrets.MP_SEMANTIC_RELEASE_BOT }}'
            );
        }
        expect(workflow).toContain(
            step === 1 ? 'refs/heads/staging' : 'refs/heads/master'
        );
    });

    it('loads a unique, complete publish inventory', () => {
        const inventory = loadReleaseInventory();
        const packageNames = inventory.publishEntries.map(
            (entry: {name: string}) => entry.name
        );

        expect(inventory.publishEntries).toHaveLength(33);
        expect(new Set(packageNames).size).toBe(packageNames.length);
        expect(inventory.manifestPaths).toHaveLength(35);
        expect(inventory.buildPaths).toHaveLength(31);
        expect(inventory.buildPaths).toContain('kits/google-analytics-4');
        expect(inventory.buildPaths).not.toContain(
            'kits/google-analytics-4/packages/GA4Client'
        );
        expect(inventory.buildPaths).not.toContain(
            'kits/google-analytics-4/packages/GA4Server'
        );
        expect(inventory.publishOutputPaths).toContain(
            'kits/adobe/packages/AdobeClient/dist'
        );
        expect(inventory.publishOutputPaths).toContain(
            'kits/adobe/packages/AdobeServer/dist'
        );
        expect(packageNames.slice(0, 2)).toEqual([
            '@mparticle/web-rokt-kit',
            '@mparticle/web-rokt-pay-plus-kit',
        ]);

        const discoveredPackages = discoverPublicKitPackages();
        expect(discoveredPackages).toHaveLength(33);
        expect(
            discoveredPackages.map((entry: {name: string}) => entry.name).sort()
        ).toEqual([...packageNames].sort());
        expect(() =>
            validatePublishMatrixCompleteness(
                inventory.publishEntries.slice(1)
            )
        ).toThrow('Public packages missing from publish matrix');
    });

    it('rejects an incomplete publish matrix while loading the release inventory', () => {
        const publishMatrixPath = path.join(
            __dirname,
            '../../kits/publish-matrix.json'
        );
        const readFileSync = fs.readFileSync;
        const [omittedEntry, ...incompleteEntries] = JSON.parse(
            readFileSync(publishMatrixPath, 'utf8')
        );
        const readFileSyncSpy = jest
            .spyOn(fs, 'readFileSync')
            .mockImplementation(((filePath: fs.PathOrFileDescriptor, options) =>
                path.resolve(String(filePath)) ===
                path.resolve(publishMatrixPath)
                    ? JSON.stringify(incompleteEntries)
                    : readFileSync(filePath, options)) as typeof fs.readFileSync);

        try {
            expect(() => loadReleaseInventory()).toThrow(
                `Public packages missing from publish matrix: ${omittedEntry.name} at ${omittedEntry.local_path}`
            );
        } finally {
            readFileSyncSpy.mockRestore();
        }
    });

    describe('with a fixture kits directory', () => {
        let fixtureRoot: string;
        let outsideDirectory: string;

        const writePackage = (relativePath: string, manifest: object) => {
            const directory = path.join(fixtureRoot, relativePath);
            fs.mkdirSync(directory, {recursive: true});
            fs.writeFileSync(
                path.join(directory, 'package.json'),
                JSON.stringify(manifest)
            );
        };

        beforeEach(() => {
            fixtureRoot = fs.mkdtempSync(
                path.join(os.tmpdir(), 'mparticle-kit-discovery-')
            );
            outsideDirectory = fs.mkdtempSync(
                path.join(os.tmpdir(), 'mparticle-kit-outside-')
            );
            writePackage('kits/alpha', {name: '@mparticle/alpha'});
            writePackage('kits/alpha/node_modules/dependency', {
                name: 'dependency',
            });
            writePackage('kits/alpha/dist', {name: 'dist-package'});
            writePackage('kits/group', {private: true});
            writePackage('kits/group/packages/nested', {
                name: '@mparticle/nested',
            });
            writePackage('kits/truthy-private', {
                name: '@mparticle/truthy-private',
                private: 'true',
            });
        });

        afterEach(() => {
            fs.rmSync(fixtureRoot, {force: true, recursive: true});
            fs.rmSync(outsideDirectory, {force: true, recursive: true});
        });

        it('discovers nested public packages and skips private and generated directories', () => {
            expect(discoverPublicKitPackages(fixtureRoot)).toEqual([
                {name: '@mparticle/alpha', local_path: 'kits/alpha'},
                {
                    name: '@mparticle/nested',
                    local_path: 'kits/group/packages/nested',
                },
            ]);
        });

        it('rejects a discovered public package without a name', () => {
            writePackage('kits/group/packages/nameless', {});

            expect(() => discoverPublicKitPackages(fixtureRoot)).toThrow(
                'Public package manifest kits/group/packages/nameless/package.json requires a non-empty name'
            );
        });

        it('rejects symlinked directories during discovery', () => {
            fs.symlinkSync(
                outsideDirectory,
                path.join(fixtureRoot, 'kits/group/linked'),
                'dir'
            );

            expect(() => discoverPublicKitPackages(fixtureRoot)).toThrow(
                'Symlinked directory kits/group/linked is not allowed in kits/'
            );
        });

        it('refuses to build or clean paths that resolve outside kits', () => {
            fs.writeFileSync(
                path.join(outsideDirectory, 'package.json'),
                JSON.stringify({
                    name: '@mparticle/linked',
                    scripts: {build: 'echo build'},
                })
            );
            fs.writeFileSync(
                path.join(outsideDirectory, 'package-lock.json'),
                '{}'
            );
            fs.mkdirSync(path.join(outsideDirectory, 'dist'));
            fs.symlinkSync(
                outsideDirectory,
                path.join(fixtureRoot, 'kits/linked'),
                'dir'
            );

            expect(() => resolveKitPath('kits/linked', fixtureRoot)).toThrow(
                'Kit path kits/linked resolves outside kits/ through a symlink'
            );
            expect(() =>
                validateBuildPath(
                    {name: '@mparticle/linked', local_path: 'kits/linked'},
                    fixtureRoot
                )
            ).toThrow(
                'Kit path kits/linked resolves outside kits/ through a symlink'
            );
            expect(() =>
                cleanPublishOutputs(
                    {publishOutputPaths: ['kits/linked/dist']},
                    fixtureRoot
                )
            ).toThrow(
                'Kit path kits/linked/dist resolves outside kits/ through a symlink'
            );
            expect(fs.existsSync(path.join(outsideDirectory, 'dist'))).toBe(
                true
            );
        });

        it('cleans publish outputs contained in kits', () => {
            fs.mkdirSync(path.join(fixtureRoot, 'kits/alpha/dist/nested'), {
                recursive: true,
            });

            cleanPublishOutputs(
                {publishOutputPaths: ['kits/alpha/dist', 'kits/missing/dist']},
                fixtureRoot
            );

            expect(fs.existsSync(path.join(fixtureRoot, 'kits/alpha/dist'))).toBe(
                false
            );
        });
    });

    it('refuses a kits root that is a symlink outside the repository', () => {
        const fixtureRoot = fs.mkdtempSync(
            path.join(os.tmpdir(), 'mparticle-kits-root-')
        );
        const outsideKits = fs.mkdtempSync(
            path.join(os.tmpdir(), 'mparticle-kits-outside-')
        );
        const outsideKit = path.join(outsideKits, 'alpha');
        fs.mkdirSync(path.join(outsideKit, 'dist'), {recursive: true});
        fs.writeFileSync(
            path.join(outsideKit, 'package.json'),
            JSON.stringify({
                name: '@mparticle/alpha',
                scripts: {build: 'echo build'},
            })
        );
        fs.writeFileSync(path.join(outsideKit, 'package-lock.json'), '{}');
        fs.symlinkSync(outsideKits, path.join(fixtureRoot, 'kits'), 'dir');
        const error = 'kits/ must be a directory, not a symlink';

        try {
            expect(() => discoverPublicKitPackages(fixtureRoot)).toThrow(
                error
            );
            expect(() => resolveKitPath('kits/alpha', fixtureRoot)).toThrow(
                error
            );
            expect(() =>
                validateBuildPath(
                    {name: '@mparticle/alpha', local_path: 'kits/alpha'},
                    fixtureRoot
                )
            ).toThrow(error);
            expect(() =>
                cleanPublishOutputs(
                    {publishOutputPaths: ['kits/alpha/dist']},
                    fixtureRoot
                )
            ).toThrow(error);
            expect(fs.existsSync(path.join(outsideKit, 'dist'))).toBe(true);
            expect(fs.readdirSync(outsideKit).sort()).toEqual([
                'dist',
                'package-lock.json',
                'package.json',
            ]);
        } finally {
            fs.rmSync(fixtureRoot, {force: true, recursive: true});
            fs.rmSync(outsideKits, {force: true, recursive: true});
        }
    });

    it('reports unexpected publish matrix entries', () => {
        const publishEntries = loadReleaseInventory().publishEntries;

        expect(() =>
            validatePublishMatrixCompleteness([
                ...publishEntries,
                {
                    name: '@mparticle/unexpected-kit',
                    local_path: 'kits/unexpected',
                },
            ])
        ).toThrow(
            'Publish matrix entries without public packages: @mparticle/unexpected-kit at kits/unexpected'
        );
    });

    it.each([undefined, '', '   '])(
        'rejects a public package manifest with name %p',
        (name) => {
            expect(() =>
                validatePublicPackageName({name}, 'kits/example')
            ).toThrow(
                'Public package manifest kits/example/package.json requires a non-empty name'
            );
        }
    );

    it('allows a private build root without a package name', () => {
        expect(() =>
            validatePublicPackageName({private: true}, 'kits/private-root')
        ).not.toThrow();
    });

    it('validates effective build roots before release execution', () => {
        expect(() =>
            validateBuildPath({
                name: '@mparticle/web-adobe-client-kit',
                local_path: 'kits/adobe/packages/AdobeClient',
                build_path: 'kits/adobe',
            })
        ).not.toThrow();
        expect(() =>
            validateBuildPath({
                name: '@mparticle/web-google-analytics-4-client-kit',
                local_path: 'kits/google-analytics-4/packages/GA4Client',
                build_path: 'kits/google-analytics-4',
            })
        ).not.toThrow();

        expect(() =>
            validateBuildPath({
                name: '@mparticle/example',
                local_path: 'kits/google-analytics-4/packages/GA4Client',
                build_path: 'kits/adobe',
            })
        ).toThrow(
            'Build path kits/adobe must equal or be an ancestor of publish path kits/google-analytics-4/packages/GA4Client'
        );
        expect(() =>
            validateBuildPath({
                name: '@mparticle/example',
                local_path: 'kits/not-a-kit',
            })
        ).toThrow(
            'Build path kits/not-a-kit must be an existing directory under kits'
        );
        expect(() =>
            validateBuildPath({
                name: '@mparticle/web-rokt-kit',
                local_path: 'kits/rokt',
                build_path: '',
            })
        ).toThrow(
            'build_path for @mparticle/web-rokt-kit must be a non-empty string when set'
        );
        expect(() =>
            validateBuildPath({
                name: '@mparticle/example',
                local_path: 'kits/adobe/AdobeSDKs',
            })
        ).toThrow('Build path kits/adobe/AdobeSDKs requires package.json');
        expect(() =>
            validateBuildPath({
                name: '@mparticle/web-adobe-client-kit',
                local_path: 'kits/adobe/packages/AdobeClient',
            })
        ).toThrow(
            'Build path kits/adobe/packages/AdobeClient/package.json requires a non-empty scripts.build command'
        );
    });

    it('requires a package lock or a kits workspace entry for every build root', () => {
        const fixtureRoot = fs.mkdtempSync(
            path.join(os.tmpdir(), 'mparticle-kit-build-root-')
        );
        const writeJson = (relativePath: string, value: unknown) => {
            const filePath = path.join(fixtureRoot, relativePath);
            fs.mkdirSync(path.dirname(filePath), {recursive: true});
            fs.writeFileSync(filePath, JSON.stringify(value));
        };
        const entry = {name: '@mparticle/alpha', local_path: 'kits/alpha'};

        try {
            writeJson('kits/alpha/package.json', {
                name: '@mparticle/alpha',
                scripts: {build: 'echo build'},
            });
            writeJson('kits/package.json', {private: true, workspaces: []});

            expect(() => validateBuildPath(entry, fixtureRoot)).toThrow(
                'Build path kits/alpha requires package-lock.json or a kits/package.json workspace entry'
            );

            writeJson('kits/package.json', {
                private: true,
                workspaces: ['alpha'],
            });
            expect(validateBuildPath(entry, fixtureRoot)).toBe('kits/alpha');

            writeJson('kits/package.json', {private: true, workspaces: []});
            writeJson('kits/alpha/package-lock.json', {});
            expect(validateBuildPath(entry, fixtureRoot)).toBe('kits/alpha');
        } finally {
            fs.rmSync(fixtureRoot, {force: true, recursive: true});
        }
    });

    it('derives every runtime kit version from its package manifest', () => {
        const sourceFiles: string[] = [];
        const excludedDirectories = new Set(['dist', 'node_modules', 'test']);
        const visitSourceDirectory = (directory: string): void => {
            for (const entry of fs.readdirSync(directory, {
                withFileTypes: true,
            })) {
                if (excludedDirectories.has(entry.name)) {
                    continue;
                }

                const entryPath = path.join(directory, entry.name);
                if (entry.isDirectory()) {
                    visitSourceDirectory(entryPath);
                } else if (/\.(?:js|ts)$/.test(entry.name)) {
                    sourceFiles.push(entryPath);
                }
            }
        };

        visitSourceDirectory(path.join(__dirname, '../../kits'));

        const versionSurfacePattern =
            /(?:getVersion\s*[:=]\s*function|const kitVersion\s*=)/;
        const runtimeVersionFiles = sourceFiles
            .filter((filePath) =>
                versionSurfacePattern.test(fs.readFileSync(filePath, 'utf8'))
            )
            .map((filePath) =>
                path.relative(path.join(__dirname, '../..'), filePath)
            )
            .sort();
        const expectedRuntimeVersionFiles = [
            'kits/braze/braze-3/src/BrazeKit-dev.js',
            'kits/braze/braze-4/src/BrazeKit-dev.js',
            'kits/braze/braze-5/src/BrazeKit-dev.js',
            'kits/braze/braze-6/src/BrazeKit-dev.js',
            'kits/rokt/src/Rokt-Kit.ts',
        ];

        expect(runtimeVersionFiles).toEqual(expectedRuntimeVersionFiles);

        for (const filePath of runtimeVersionFiles) {
            const source = fs.readFileSync(
                path.join(__dirname, '../..', filePath),
                'utf8'
            );
            expect(source).toContain('process.env.PACKAGE_VERSION');
        }

        const versionBuildConfigs = [
            'kits/braze/braze-3/rollup.config.js',
            'kits/braze/braze-4/rollup.config.js',
            'kits/braze/braze-5/rollup.config.js',
            'kits/braze/braze-6/rollup.config.js',
            'kits/rokt/vite.config.ts',
        ];
        for (const configPath of versionBuildConfigs) {
            const config = fs.readFileSync(
                path.join(__dirname, '../..', configPath),
                'utf8'
            );
            expect(config).toContain('process.env.npm_package_version');
            expect(config).toContain('process.env.PACKAGE_VERSION');
            if (configPath.includes('/braze/')) {
                expect(config).toContain('if (!packageVersion)');
            }
        }
    });

    it('terminates every serialized kit build path with a newline', () => {
        const buildPaths = loadReleaseInventory().buildPaths;
        const serializedBuildPaths = serializeBuildPaths(buildPaths);

        expect(serializedBuildPaths.endsWith('\n')).toBe(true);
        expect(serializedBuildPaths.trimEnd().split('\n')).toEqual(buildPaths);
        expect(buildPaths.slice(0, 2)).toEqual([
            'kits/rokt',
            'kits/roktpayplus',
        ]);
        expect(buildPaths[buildPaths.length - 1]).toBe('kits/adobe');
    });

    it('requires a stable semantic version', () => {
        expect(() => validateVersion('3.1.2')).not.toThrow();
        expect(() => validateVersion('v3.1.2')).toThrow();
        expect(() => validateVersion('3.1.2-beta.1')).toThrow();
    });

    it('prevents npm dist-tags from moving backward', () => {
        expect(compareStableVersions('3.0.10', '3.0.2')).toBe(1);
        expect(compareStableVersions('3.0.1', '3.0.1')).toBe(0);
        expect(compareStableVersions('2.99.0', '3.0.0')).toBe(-1);
        expect(() =>
            assertDistTagWillNotMoveBackward(
                '@mparticle/example',
                '3.0.2',
                '3.0.1',
                'next'
            )
        ).toThrow('refusing to move it backward');
        expect(() =>
            assertDistTagWillNotMoveBackward(
                '@mparticle/example',
                '3.0.0',
                '3.0.1',
                'next'
            )
        ).not.toThrow();
        expect(() =>
            assertDistTagWillNotMoveBackward(
                '@mparticle/example',
                '3.1.0-rc.1',
                '3.1.0',
                'next'
            )
        ).toThrow(
            '@mparticle/example dist-tag next must point to a stable semantic version'
        );
    });

    it('blocks a new V3 release until every kit matches core next', () => {
        const matchingView = () => '3.0.0';
        expect(
            verifyCurrentReleaseComplete(
                '@mparticle/web-sdk',
                'next',
                matchingView
            )
        ).toBe('3.0.0');

        const bootstrapView = (packageName: string) =>
            packageName === '@mparticle/web-sdk' ? '3.0.0' : null;
        expect(
            verifyCurrentReleaseComplete(
                '@mparticle/web-sdk',
                'next',
                bootstrapView
            )
        ).toBe('3.0.0');

        const incompleteView = (packageName: string) =>
            packageName === '@mparticle/web-adobe-target-kit'
                ? '2.9.0'
                : '3.0.0';
        expect(() =>
            verifyCurrentReleaseComplete(
                '@mparticle/web-sdk',
                'next',
                incompleteView
            )
        ).toThrow('recover it before starting a newer release');

        const missingFutureBaseline = (packageName: string) =>
            packageName === '@mparticle/web-sdk' ? '3.0.1' : null;
        expect(() =>
            verifyCurrentReleaseComplete(
                '@mparticle/web-sdk',
                'next',
                missingFutureBaseline
            )
        ).toThrow('recover it before starting a newer release');
    });

    it('restricts target artifact preflight to the V3 next channel', () => {
        expect(() => preflightKitArtifacts('3.0.1', 'latest')).toThrow(
            'requires a 3.x version and npm dist-tag next'
        );
    });

    it('distinguishes a missing core package during tag recovery', () => {
        try {
            verifyPublishedCore(
                {
                    name: '@mparticle/web-sdk',
                    integrity: 'sha512-local',
                },
                '3.0.1',
                'next',
                {
                    isRecovery: true,
                    npmView: () => null,
                    verifyRemotePackage: jest.fn(),
                }
            );
            throw new Error('Expected missing core recovery to fail');
        } catch (error) {
            const recoveryError = error as Error & {code?: string};
            expect(recoveryError.code).toBe('CORE_NOT_PUBLISHED');
            expect(recoveryError.message).toContain(
                'generated staging commit and orphan tag'
            );
        }
    });

    // A clock that moves only when the test waits, so the core wait's
    // deadline (attempts x delay) does not depend on how fast the machine is.
    function coreWaitClock() {
        let time = 0;
        return {
            now: () => time,
            wait: jest.fn((delayMs: number) => {
                time += delayMs;
            }),
        };
    }

    it('retries missing core during recovery before reporting CORE_NOT_PUBLISHED', () => {
        const {now, wait} = coreWaitClock();
        const npmView = jest.fn(() => null);

        try {
            waitForPublishedCore(
                {
                    name: '@mparticle/web-sdk',
                    integrity: 'sha512-local',
                },
                '3.0.1',
                'next',
                {
                    isRecovery: true,
                    npmView,
                    now,
                    wait,
                    maxAttempts: 3,
                    delayMs: 1,
                }
            );
            throw new Error('Expected missing core recovery to fail');
        } catch (error) {
            const recoveryError = error as Error & {code?: string};
            expect(recoveryError.code).toBe('CORE_NOT_PUBLISHED');
            expect(npmView).toHaveBeenCalledTimes(3);
            expect(wait).toHaveBeenCalledTimes(2);
        }
    });

    it('publishes nothing when any kit preflight conflicts', async () => {
        const artifacts = Array.from({length: 33}, (_, index) => ({
            name: `kit-${index + 1}`,
        }));
        const preflight = jest.fn((packageInfo: {name: string}) => {
            if (packageInfo.name === 'kit-17') {
                throw new Error('integrity mismatch');
            }
            return 'missing';
        });
        const publish = jest.fn(() => 'published');

        await expect(
            publishKitArtifacts(artifacts, '3.0.1', 'next', {
                preflightTarball: preflight,
                publishTarball: publish,
            })
        ).rejects.toThrow('integrity mismatch');
        expect(preflight).toHaveBeenCalledTimes(17);
        expect(publish).not.toHaveBeenCalled();
    });

    it('skips identical kits and publishes only missing kits during recovery', async () => {
        const artifacts = Array.from({length: 33}, (_, index) => ({
            name: `kit-${index + 1}`,
        }));
        const existingNames = new Set(
            artifacts.slice(0, 10).map(artifact => artifact.name)
        );
        const preflight = jest.fn((packageInfo: {name: string}) =>
            existingNames.has(packageInfo.name) ? 'existing' : 'missing'
        );
        const publish = jest.fn(() => 'published');

        const results = await publishKitArtifacts(artifacts, '3.0.1', 'next', {
            preflightTarball: preflight,
            publishTarball: publish,
        });

        expect(preflight).toHaveBeenCalledTimes(33);
        expect(publish).toHaveBeenCalledTimes(23);
        expect(results.slice(0, 10)).toEqual(
            artifacts.slice(0, 10).map(artifact => ({
                name: artifact.name,
                result: 'skipped (identical)',
            }))
        );
        expect(results.slice(10)).toEqual(
            artifacts.slice(10).map(artifact => ({
                name: artifact.name,
                result: 'published',
            }))
        );
    });

    it('publishes missing kits concurrently up to the configured limit', async () => {
        const artifacts = Array.from({length: 6}, (_, index) => ({
            name: `kit-${index + 1}`,
        }));
        let inFlight = 0;
        let maxInFlight = 0;
        const publish = jest.fn(async () => {
            inFlight += 1;
            maxInFlight = Math.max(maxInFlight, inFlight);
            await new Promise(resolve => setTimeout(resolve, 0));
            inFlight -= 1;
            return 'published';
        });

        const results = await publishKitArtifacts(artifacts, '3.0.1', 'next', {
            preflightTarball: () => 'missing',
            publishTarball: publish,
            concurrency: 3,
        });

        expect(publish).toHaveBeenCalledTimes(6);
        expect(maxInFlight).toBe(3);
        expect(results).toEqual(
            artifacts.map(artifact => ({
                name: artifact.name,
                result: 'published',
            }))
        );
    });

    it('attempts every kit and reports all publish failures', async () => {
        const artifacts = Array.from({length: 8}, (_, index) => ({
            name: `kit-${index + 1}`,
        }));
        const started: string[] = [];
        const publish = jest.fn(async (packageInfo: {name: string}) => {
            started.push(packageInfo.name);
            await new Promise(resolve => setTimeout(resolve, 0));
            if (
                packageInfo.name === 'kit-1' ||
                packageInfo.name === 'kit-5'
            ) {
                throw new Error(`npm publish failed for ${packageInfo.name}`);
            }
            return 'published';
        });
        const results: Array<{name: string; result: string}> = [];

        const pending = publishKitArtifacts(artifacts, '3.0.1', 'next', {
            preflightTarball: () => 'missing',
            publishTarball: publish,
            concurrency: 3,
            results,
        });

        await expect(pending).rejects.toThrow(
            '2 kit publishes failed: kit-1: npm publish failed for kit-1; kit-5: npm publish failed for kit-5'
        );

        expect(started).toEqual(artifacts.map(artifact => artifact.name));
        expect(results.map(result => result.name)).toEqual([
            'kit-2',
            'kit-3',
            'kit-4',
            'kit-6',
            'kit-7',
            'kit-8',
        ]);
    });

    it('names every failed kit on the first line when npm errors span lines', async () => {
        const artifacts = Array.from({length: 5}, (_, index) => ({
            name: `kit-${index + 1}`,
        }));
        const publish = jest.fn((packageInfo: {name: string}) => {
            if (packageInfo.name === 'kit-1') {
                return Promise.reject(
                    new Error(
                        'npm view failed for kit-1@3.0.1 dist.integrity:\nnpm error code E500'
                    )
                );
            }
            if (packageInfo.name === 'kit-3') {
                throw new Error(
                    'kit-3@3.0.1 already exists with integrity sha512-remote; local artifact is sha512-local'
                );
            }
            return Promise.resolve('published');
        });
        const results: Array<{name: string; result: string}> = [];
        let failure: Error | undefined;

        try {
            await publishKitArtifacts(artifacts, '3.0.1', 'next', {
                preflightTarball: (packageInfo: {name: string}) =>
                    packageInfo.name === 'kit-2' ? 'existing' : 'missing',
                publishTarball: publish,
                concurrency: 2,
                results,
            });
        } catch (error) {
            failure = error as Error;
        }

        expect(failure).toBeDefined();
        const [firstLine] = failure!.message.split('\n');
        expect(firstLine).toBe(
            '2 kit publishes failed: kit-1: npm view failed for kit-1@3.0.1 dist.integrity:; kit-3: kit-3@3.0.1 already exists with integrity sha512-remote; local artifact is sha512-local'
        );
        expect(failure!.message).toContain(
            '\n\nkit-1: npm view failed for kit-1@3.0.1 dist.integrity:\nnpm error code E500'
        );
        expect(publish.mock.calls.map(([packageInfo]) => packageInfo.name)).toEqual([
            'kit-1',
            'kit-3',
            'kit-4',
            'kit-5',
        ]);
        expect(results).toEqual([
            {name: 'kit-2', result: 'skipped (identical)'},
            {name: 'kit-4', result: 'published'},
            {name: 'kit-5', result: 'published'},
        ]);
    });

    it('exits non-zero when the async release entrypoint fails', () => {
        const result = spawnSync(
            process.execPath,
            [path.join(__dirname, '../../scripts/publish-kits.js')],
            {
                encoding: 'utf8',
                env: {...process.env, RELEASE_VERSION: 'not-a-version'},
            }
        );

        expect(result.status).toBe(1);
        // An unhandled rejection would also exit 1 but print a stack trace.
        expect(result.stderr).toBe(
            'Expected a stable semantic version, received: not-a-version\n'
        );
    });

    it.each([0, -1, 1.5, NaN, '3'])(
        'rejects invalid kit publish concurrency %p before preflight',
        async concurrency => {
            const preflight = jest.fn(() => 'missing');

            await expect(
                publishKitArtifacts([], '3.0.1', 'next', {
                    preflightTarball: preflight,
                    concurrency,
                })
            ).rejects.toThrow(
                `Kit publish concurrency must be a positive integer, received ${concurrency}`
            );
            expect(preflight).not.toHaveBeenCalled();
        }
    );

    it('waits for core npm visibility before treating the package as missing', () => {
        const coreArtifact = {
            name: '@mparticle/web-sdk',
            integrity: 'sha512-local',
        };
        let attempts = 0;
        const verifyPublishedCoreFn = jest.fn(() => {
            if (++attempts < 3) {
                throw new Error(
                    'Core @mparticle/web-sdk@3.0.1 is not yet visible on npm'
                );
            }
        });
        const {now, wait} = coreWaitClock();

        waitForPublishedCore(coreArtifact, '3.0.1', 'next', {
            verifyPublishedCore: verifyPublishedCoreFn,
            now,
            wait,
            maxAttempts: 3,
            delayMs: 1,
        });

        expect(verifyPublishedCoreFn).toHaveBeenCalledTimes(3);
        expect(wait).toHaveBeenCalledTimes(2);
    });

    it('fails immediately when published core integrity does not match', () => {
        const {now, wait} = coreWaitClock();

        expect(() =>
            waitForPublishedCore(
                {
                    name: '@mparticle/web-sdk',
                    integrity: 'sha512-local',
                },
                '3.0.1',
                'next',
                {
                    npmView: () => 'sha512-remote',
                    now,
                    wait,
                    maxAttempts: 3,
                    delayMs: 1,
                }
            )
        ).toThrow('integrity mismatch');
        expect(wait).not.toHaveBeenCalled();
    });

    it('retries while the core dist-tag is behind', () => {
        const {now, wait} = coreWaitClock();
        let tagAttempts = 0;
        const verifyDistTag = jest.fn(() => {
            if (++tagAttempts < 3) {
                throw Object.assign(
                    new Error('@mparticle/web-sdk dist-tag next points to 3.0.0, expected 3.0.1'),
                    {code: 'DIST_TAG_BEHIND'}
                );
            }
        });

        waitForPublishedCore(
            {
                name: '@mparticle/web-sdk',
                integrity: 'sha512-local',
            },
            '3.0.1',
            'next',
            {
                npmView: () => 'sha512-local',
                verifyDistTag,
                now,
                wait,
                maxAttempts: 3,
                delayMs: 1,
            }
        );

        expect(verifyDistTag).toHaveBeenCalledTimes(3);
        expect(wait).toHaveBeenCalledTimes(2);
    });

    it('reads the core integrity once per check, then only its dist-tag', () => {
        const npmView = jest
            .fn()
            .mockReturnValueOnce('sha512-local')
            .mockReturnValueOnce('3.0.1');
        verifyPublishedCore({name: '@mparticle/web-sdk', integrity: 'sha512-local'}, '3.0.1', 'next', {npmView});
        expect(npmView.mock.calls.map(([spec, field]) => `${spec} ${field}`)).toEqual([
            '@mparticle/web-sdk@3.0.1 dist.integrity',
            '@mparticle/web-sdk dist-tags.next',
        ]);
    });

    it('stops waiting for core at its deadline, however slow each lookup is', () => {
        let time = 0;
        const verifyCore = jest.fn((_packageInfo: unknown, _version: string, _tag: string, options: {npmView: unknown}) => {
            // Each check takes 100 s; the wait allows 60 x 5 s = 300 s in total.
            expect(typeof options.npmView).toBe('function');
            time += 100000;
            throw new Error('Core @mparticle/web-sdk@3.0.1 is not yet visible on npm');
        });
        const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
        expect(() =>
            waitForPublishedCore({name: '@mparticle/web-sdk', integrity: 'sha512-local'}, '3.0.1', 'next', {
                verifyPublishedCore: verifyCore,
                now: () => time,
                wait: (delayMs: number) => {
                    time += delayMs;
                },
            })
        ).toThrow('did not become visible on npm within five minutes');
        log.mockRestore();
        expect(verifyCore).toHaveBeenCalledTimes(3);
        expect(time).toBeLessThanOrEqual(310000);
    });

    function codedError(message: string, code: string) {
        return Object.assign(new Error(message), {code});
    }

    it('retries only packages npm does not show yet, then reports them as lagging', () => {
        const artifacts = [
            {name: 'available-kit'},
            {name: 'delayed-kit'},
            {name: 'stale-tag-kit'},
            {name: 'missing-kit'},
        ];
        let delayedAttempts = 0;
        const verifyRemotePackage = jest.fn(
            (packageInfo: {name: string}) => {
                if (
                    packageInfo.name === 'delayed-kit' &&
                    ++delayedAttempts < 3
                ) {
                    throw codedError('not yet visible', 'NOT_VISIBLE');
                }
                if (packageInfo.name === 'stale-tag-kit') {
                    throw codedError(
                        'dist-tag next points to 3.0.0',
                        'DIST_TAG_BEHIND'
                    );
                }
                if (packageInfo.name === 'missing-kit') {
                    throw codedError(
                        'missing-kit@3.0.1 is not yet visible on npm\ndetail',
                        'NOT_VISIBLE'
                    );
                }
            }
        );
        const wait = jest.fn();

        expect(
            auditRemotePackages(artifacts, '3.0.1', 'next', {
                verifyRemotePackage,
                wait,
                maxAttempts: 4,
                delayMs: 1,
            })
        ).toEqual({
            verified: ['available-kit', 'delayed-kit'],
            lagging: [
                {
                    name: 'stale-tag-kit',
                    message: 'dist-tag next points to 3.0.0',
                },
                {
                    name: 'missing-kit',
                    message: 'missing-kit@3.0.1 is not yet visible on npm',
                },
            ],
            mismatched: [],
        });
        expect(
            verifyRemotePackage.mock.calls.filter(
                ([packageInfo]: [{name: string}]) =>
                    packageInfo.name === 'available-kit'
            )
        ).toHaveLength(1);
        expect(wait).toHaveBeenCalledTimes(3);
    });

    it('reports a mismatched package at once and does not retry it', () => {
        const verifyRemotePackage = jest.fn(
            (packageInfo: {name: string}) => {
                if (packageInfo.name === 'bad-kit') {
                    throw new Error('bad-kit@3.0.1 integrity mismatch');
                }
            }
        );
        const wait = jest.fn();

        expect(
            auditRemotePackages(
                [{name: 'good-kit'}, {name: 'bad-kit'}],
                '3.0.1',
                'next',
                {verifyRemotePackage, wait, maxAttempts: 3, delayMs: 1}
            )
        ).toEqual({
            verified: ['good-kit'],
            lagging: [],
            mismatched: [
                {name: 'bad-kit', message: 'bad-kit@3.0.1 integrity mismatch'},
            ],
        });
        expect(verifyRemotePackage).toHaveBeenCalledTimes(2);
        expect(wait).not.toHaveBeenCalled();
    });

    it('stops checking at the audit deadline and reports the rest as lagging', () => {
        let clock = 0;
        const verifyRemotePackage = jest.fn(() => {
            clock += 60000;
            throw codedError('not yet visible', 'NOT_VISIBLE');
        });
        const wait = jest.fn((delayMs: number) => {
            clock += delayMs;
        });

        const audit = auditRemotePackages(
            [{name: 'kit-1'}, {name: 'kit-2'}, {name: 'kit-3'}],
            '3.0.1',
            'next',
            {
                verifyRemotePackage,
                wait,
                now: () => clock,
                durationMs: 150000,
                delayMs: 5000,
            }
        );

        expect(verifyRemotePackage).toHaveBeenCalledTimes(3);
        expect(wait).not.toHaveBeenCalled();
        expect(audit).toEqual({
            verified: [],
            lagging: [
                {name: 'kit-1', message: 'not yet visible'},
                {name: 'kit-2', message: 'not yet visible'},
                {name: 'kit-3', message: 'not yet visible'},
            ],
            mismatched: [],
        });

        clock = 0;
        verifyRemotePackage.mockClear();
        expect(
            auditRemotePackages(
                [{name: 'kit-1'}, {name: 'kit-2'}, {name: 'kit-3'}],
                '3.0.1',
                'next',
                {
                    verifyRemotePackage,
                    wait,
                    now: () => clock,
                    durationMs: 90000,
                }
            ).lagging
        ).toEqual([
            {name: 'kit-1', message: 'not yet visible'},
            {name: 'kit-2', message: 'not yet visible'},
            {name: 'kit-3', message: 'not checked before the audit deadline'},
        ]);
        expect(verifyRemotePackage).toHaveBeenCalledTimes(2);
    });

    it('gives each npm view only the time left before the audit deadline', () => {
        let clock = 0;
        const timeouts: number[] = [];
        const viewPackage = jest.fn(
            (_spec: string, field: string, timeoutMs: number) => {
                timeouts.push(timeoutMs);
                clock += timeoutMs;
                if (field === 'dist.integrity') {
                    return 'sha512-local';
                }
                throw codedError('npm view timed out', 'NPM_VIEW_FAILED');
            }
        );

        const audit = auditRemotePackages(
            [{name: 'kit-1', integrity: 'sha512-local'}],
            '3.0.1',
            'next',
            {
                viewPackage,
                wait: jest.fn(),
                now: () => clock,
                durationMs: 90000,
                delayMs: 5000,
            }
        );

        expect(timeouts).toEqual([60000, 30000]);
        expect(clock).toBe(90000);
        expect(audit.lagging).toEqual([
            {name: 'kit-1', message: 'npm view timed out'},
        ]);
    });

    describe('remote package classification', () => {
        const packageInfo = {name: 'example-kit', integrity: 'sha512-local'};
        const view = (integrity: string | null, tagged: string | null) => (
            _spec: string,
            field: string
        ) => (field === 'dist.integrity' ? integrity : tagged);
        const errorOf = (viewPackage: ReturnType<typeof view>) => {
            try {
                verifyRemotePackage(packageInfo, '3.0.1', 'next', viewPackage);
            } catch (error) {
                return error as Error & {code?: string};
            }
            throw new Error('Expected verification to fail');
        };

        it('accepts the published artifact on its dist-tag', () => {
            expect(() =>
                verifyRemotePackage(
                    packageInfo,
                    '3.0.1',
                    'next',
                    view('sha512-local', '3.0.1')
                )
            ).not.toThrow();
        });

        it.each([
            ['a version npm does not show', null, '3.0.0', 'NOT_VISIBLE'],
            ['a dist-tag still on the previous release', 'sha512-local', '3.0.0', 'DIST_TAG_BEHIND'],
            ['a missing dist-tag', 'sha512-local', null, 'DIST_TAG_BEHIND'],
        ])('treats %s as visibility lag', (_label, integrity, tagged, code) => {
            const error = errorOf(view(integrity, tagged));
            expect(error.code).toBe(code);
        });

        it.each([
            ['a different artifact', 'sha512-other', '3.0.1', /integrity mismatch/],
            ['a dist-tag on a newer release', 'sha512-local', '3.0.2', /points to 3.0.2/],
            ['a dist-tag on a non-release version', 'sha512-local', '3.0.1-beta.1', /points to 3.0.1-beta.1/],
        ])('treats %s as a mismatch', (_label, integrity, tagged, message) => {
            const error = errorOf(view(integrity, tagged));
            expect(error.message).toMatch(message);
            expect(error.code).toBeUndefined();
        });
    });

    it('asks npm to revalidate its cache and tags a failed lookup', () => {
        const timedOut = {
            status: null,
            stdout: '',
            stderr: '',
            error: Object.assign(new Error('spawnSync npm ETIMEDOUT'), {code: 'ETIMEDOUT'}),
        };
        const spawnError = {
            status: null,
            stdout: '',
            stderr: '',
            error: Object.assign(new Error('spawnSync npm ENOENT'), {code: 'ENOENT'}),
        };
        const spawnSync = jest
            .fn()
            .mockReturnValueOnce({status: 0, stdout: '"sha512-x"\n', stderr: ''})
            // The default budget allows one retry of a failed lookup.
            .mockReturnValueOnce({status: 1, stdout: '', stderr: 'npm error code ETIMEDOUT'})
            .mockReturnValueOnce({status: 1, stdout: '', stderr: 'npm error code ETIMEDOUT'})
            // A budget too small for a retry gets one attempt.
            .mockReturnValueOnce(timedOut)
            .mockReturnValueOnce(spawnError);
        jest.isolateModules(() => {
            jest.doMock('node:child_process', () => ({
                ...jest.requireActual('node:child_process'),
                spawnSync,
            }));
            const {npmView} = require('../../scripts/publish-kits');

            expect(npmView('example-kit@3.0.1', 'dist.integrity')).toBe(
                'sha512-x'
            );
            // A timed-out lookup is killed outright, so it cannot outlive its deadline.
            expect(spawnSync.mock.calls[0][2]).toMatchObject({timeout: 60000, killSignal: 'SIGKILL'});
            expect(spawnSync.mock.calls[0][1]).toEqual([
                'view',
                'example-kit@3.0.1',
                'dist.integrity',
                '--json',
                '--prefer-online',
                '--registry=https://registry.npmjs.org',
            ]);
            expect(() => npmView('example-kit', 'dist-tags.next')).toThrow(
                expect.objectContaining({code: 'NPM_VIEW_FAILED'})
            );
            expect(spawnSync).toHaveBeenCalledTimes(3);
            expect(spawnSync.mock.calls[1][2]).toMatchObject({timeout: 60000});
            // The first attempt failed at once, so the retry may still use a
            // full 60 s; it never gets more than what is left of the 90 s budget.
            expect(spawnSync.mock.calls[2][2]).toMatchObject({timeout: 60000});
            expect(() => npmView('example-kit', 'dist-tags.next', 1500)).toThrow(
                expect.objectContaining({
                    code: 'NPM_VIEW_FAILED',
                    message: 'npm view timed out after 1500ms for example-kit dist-tags.next',
                })
            );
            expect(spawnSync).toHaveBeenCalledTimes(4);
            expect(spawnSync.mock.calls[3][2]).toMatchObject({timeout: 1500});
            expect(() => npmView('example-kit', 'dist-tags.next', 1500)).toThrow(
                expect.objectContaining({
                    code: 'NPM_VIEW_FAILED',
                    message: `npm view failed for example-kit dist-tags.next (${path.join(
                        path.dirname(process.execPath),
                        'npm'
                    )}: ENOENT: spawnSync npm ENOENT)`,
                })
            );
            expect(spawnSync).toHaveBeenCalledTimes(5);
        });
        jest.dontMock('node:child_process');
    });

    it('stops the release dist-tag preflight, completeness check included, at its deadline', () => {
        let time = 1_000_000;
        const dateNow = jest.spyOn(Date, 'now').mockImplementation(() => time);
        // Every tag lookup takes 4 minutes; the preflight has 15 in total.
        const spawnSync = jest.fn(() => {
            time += 4 * 60 * 1000;
            return {status: 0, stdout: '"3.0.0"\n', stderr: ''};
        });
        try {
            jest.isolateModules(() => {
                jest.doMock('node:child_process', () => ({
                    ...jest.requireActual('node:child_process'),
                    spawnSync,
                }));
                const {preflightReleaseDistTags} = require('../../scripts/publish-kits');
                expect(() => preflightReleaseDistTags('3.0.1', 'next', 'v3')).toThrow(
                    expect.objectContaining({code: 'NPM_VIEW_FAILED'})
                );
            });
            // Lookups start at 0, 4, 8 and 12 minutes; the fifth would start with
            // under 5 s left and is refused. Without the shared deadline, the
            // completeness check alone would read core and every kit.
            expect(spawnSync).toHaveBeenCalledTimes(4);
        } finally {
            dateNow.mockRestore();
            jest.dontMock('node:child_process');
        }
    });

    it('gives the retry only what is left of the lookup budget', () => {
        const spawnSync = jest
            .fn()
            .mockReturnValue({status: 1, stdout: '', stderr: 'npm error code ETIMEDOUT'});
        jest.isolateModules(() => {
            jest.doMock('node:child_process', () => ({
                ...jest.requireActual('node:child_process'),
                spawnSync,
            }));
            const {npmView} = require('../../scripts/publish-kits');
            let time = 0;
            const clock = {
                now: () => time,
                wait: jest.fn((delayMs: number) => {
                    time += delayMs;
                }),
            };
            spawnSync.mockImplementationOnce(() => {
                time += 60000;
                return {status: 1, stdout: '', stderr: 'npm error code ETIMEDOUT'};
            });

            expect(() => npmView('example-kit', 'dist-tags.next', 90000, clock)).toThrow(
                expect.objectContaining({code: 'NPM_VIEW_FAILED'})
            );
            expect(clock.wait).toHaveBeenCalledWith(1000);
            expect(spawnSync.mock.calls[0][2]).toMatchObject({timeout: 60000});
            expect(spawnSync.mock.calls[1][2]).toMatchObject({timeout: 29000});

            // Too little left for a retry: one attempt only.
            spawnSync.mockClear();
            spawnSync.mockImplementationOnce(() => {
                time += 60000;
                return {status: 1, stdout: '', stderr: 'npm error code ETIMEDOUT'};
            });
            expect(() => npmView('example-kit', 'dist-tags.next', 64000, clock)).toThrow(
                expect.objectContaining({code: 'NPM_VIEW_FAILED'})
            );
            expect(spawnSync).toHaveBeenCalledTimes(1);
        });
        jest.dontMock('node:child_process');
    });

    it('returns a retried lookup that succeeds and never retries a missing version', () => {
        const spawnSync = jest
            .fn()
            .mockReturnValueOnce({status: 1, stdout: '', stderr: 'npm error code ECONNRESET'})
            .mockReturnValueOnce({status: 0, stdout: '"3.0.1"\n', stderr: ''})
            .mockReturnValueOnce({status: 1, stdout: '', stderr: 'npm error code E404'});
        jest.isolateModules(() => {
            jest.doMock('node:child_process', () => ({
                ...jest.requireActual('node:child_process'),
                spawnSync,
            }));
            const {npmView} = require('../../scripts/publish-kits');

            expect(npmView('example-kit', 'dist-tags.next')).toBe('3.0.1');
            expect(npmView('example-kit@3.0.2', 'dist.integrity')).toBeNull();
            expect(spawnSync).toHaveBeenCalledTimes(3);
        });
        jest.dontMock('node:child_process');
    });

    describe('npm publish that reports an error', () => {
        const fakeChild = (code: number | null, signal: string | null, stderr: string) => {
            const {EventEmitter} = require('events');
            const child = new EventEmitter();
            child.stdout = new EventEmitter();
            child.stderr = new EventEmitter();
            child.stdout.setEncoding = () => undefined;
            child.stderr.setEncoding = () => undefined;
            setTimeout(() => {
                child.stderr.emit('data', stderr);
                child.emit('close', code, signal);
            }, 0);
            return child;
        };

        const notOnNpm = () => ({status: 1, stdout: '', stderr: 'npm error code E404'});
        const publishWith = async (
            child: () => unknown,
            options = {},
            view: (...args: unknown[]) => unknown = jest.fn(notOnNpm)
        ) => {
            let failure: (Error & {code?: string}) | undefined;
            const write = jest.spyOn(process.stdout, 'write').mockImplementation(() => true);
            await new Promise<void>(resolve => {
                jest.isolateModules(() => {
                    jest.doMock('node:child_process', () => ({
                        ...jest.requireActual('node:child_process'),
                        spawn: jest.fn(child),
                        spawnSync: view,
                    }));
                    const {publishTarball} = require('../../scripts/publish-kits');
                    // Some refusals throw before a Promise exists.
                    Promise.resolve()
                        .then(() =>
                            publishTarball(
                                {name: 'kit-a', integrity: 'sha512-local', tarballPath: '/tmp/kit-a.tgz'},
                                '3.0.1',
                                'next',
                                options
                            )
                        )
                        .catch(error => {
                            failure = error;
                        })
                        .then(() => resolve());
                });
            });
            write.mockRestore();
            jest.dontMock('node:child_process');
            return failure;
        };

        it('marks a non-zero exit as ambiguous and keeps the first npm error', async () => {
            const failure = await publishWith(() =>
                fakeChild(
                    1,
                    null,
                    'npm error code E401\nnpm error 401 Unauthorized - PUT https://registry.npmjs.org/kit-a - token is invalid\nnpm error A complete log of this run can be found in: /tmp/x.log\n'
                )
            );
            expect(failure).toMatchObject({
                code: 'PUBLISH_AMBIGUOUS',
                message:
                    'npm publish failed for kit-a@3.0.1 with exit code 1: 401 Unauthorized - PUT https://registry.npmjs.org/kit-a - token is invalid',
            });
        });

        it('marks a killed publish as ambiguous', async () => {
            const failure = await publishWith(() => fakeChild(null, 'SIGTERM', ''));
            expect(failure).toMatchObject({
                code: 'PUBLISH_AMBIGUOUS',
                message: 'npm publish failed for kit-a@3.0.1 with signal SIGTERM',
            });
        });

        const stubbornChild = (exitOn: string | null, kill: jest.Mock) => {
            const {EventEmitter} = require('events');
            const child = new EventEmitter();
            child.stdout = new EventEmitter();
            child.stderr = new EventEmitter();
            child.stdout.setEncoding = () => undefined;
            child.stderr.setEncoding = () => undefined;
            child.stdout.destroy = jest.fn();
            child.stderr.destroy = jest.fn();
            child.unref = jest.fn();
            child.kill = jest.fn((signal: string) => {
                kill(signal);
                if (signal === 'SIGTERM') {
                    // A failed kill reports an error, which must not settle early.
                    setTimeout(() => child.emit('error', new Error('kill EPERM')), 0);
                }
                if (signal === exitOn) {
                    setTimeout(() => child.emit('close', null, signal), 0);
                }
                return true;
            });
            return child;
        };
        const fastTimeouts = {timeoutMs: 20, killGraceMs: 20, exitGraceMs: 20};

        it('settles a timed-out publish only after npm exits on SIGTERM', async () => {
            const kill = jest.fn();
            const failure = await publishWith(() => stubbornChild('SIGTERM', kill), fastTimeouts);
            expect(kill.mock.calls).toEqual([['SIGTERM']]);
            expect(failure).toMatchObject({
                code: 'PUBLISH_AMBIGUOUS',
                message: 'npm publish failed for kit-a@3.0.1: stopped after 0.02s',
            });
            expect((failure as {unterminated?: boolean}).unterminated).toBeUndefined();
        });

        it('escalates to SIGKILL when npm ignores SIGTERM', async () => {
            const kill = jest.fn();
            const failure = await publishWith(() => stubbornChild('SIGKILL', kill), fastTimeouts);
            expect(kill.mock.calls).toEqual([['SIGTERM'], ['SIGKILL']]);
            expect(failure).toMatchObject({code: 'PUBLISH_AMBIGUOUS', message: expect.stringContaining('stopped after')});
        });

        it('marks a publish that never exits so it is never published again, and detaches it', async () => {
            const kill = jest.fn();
            let child: ReturnType<typeof stubbornChild> | undefined;
            const failure = await publishWith(() => (child = stubbornChild(null, kill)), fastTimeouts);
            expect(kill.mock.calls).toEqual([['SIGTERM'], ['SIGKILL']]);
            expect(failure).toMatchObject({
                code: 'PUBLISH_AMBIGUOUS',
                unterminated: true,
                message: 'npm publish failed for kit-a@3.0.1: it did not exit after SIGKILL',
            });
            // Nothing left referenced can keep the job running.
            expect(child.stdout.destroy).toHaveBeenCalled();
            expect(child.stderr.destroy).toHaveBeenCalled();
            expect(child.unref).toHaveBeenCalled();
        });

        describe('against the publish deadline', () => {
            let time: number;
            beforeEach(() => {
                time = 1_000_000;
                jest.spyOn(Date, 'now').mockImplementation(() => time);
            });
            afterEach(() => {
                jest.restoreAllMocks();
            });
            const onNpm = (value: string) => ({status: 0, stdout: `${JSON.stringify(value)}\n`, stderr: ''});

            it('refuses to start with less than a minute left, before any lookup', async () => {
                const child = jest.fn();
                const view = jest.fn(notOnNpm);
                const failure = await publishWith(child, {deadline: time + 59000}, view);
                expect(failure).toMatchObject({code: 'PUBLISH_NOT_STARTED'});
                expect(view).not.toHaveBeenCalled();
                expect(child).not.toHaveBeenCalled();
            });

            it('refuses to start npm when a slow lookup leaves too little time', async () => {
                const child = jest.fn();
                const view = jest.fn(() => {
                    time += 50000;
                    return notOnNpm();
                });
                const failure = await publishWith(child, {deadline: time + 100000}, view);
                expect(failure).toMatchObject({code: 'PUBLISH_NOT_STARTED'});
                expect(view).toHaveBeenCalledTimes(1);
                expect(child).not.toHaveBeenCalled();
            });

            it('gives npm only what is left after both kill grace periods', async () => {
                const delays: number[] = [];
                const realSetTimeout = global.setTimeout;
                jest.spyOn(global, 'setTimeout').mockImplementation(((callback: () => void, delay?: number) => {
                    delays.push(delay || 0);
                    return realSetTimeout(callback, delay);
                }) as typeof setTimeout);
                const failure = await publishWith(() => fakeChild(0, null, ''), {deadline: time + 100000});
                expect(failure).toBeUndefined();
                // 100 s left, less 15 s each for SIGTERM and SIGKILL.
                expect(delays).toContain(70000);
            });

            it('checks only the dist-tag of a package already on npm, within the deadline', async () => {
                const child = jest.fn();
                const view = jest
                    .fn()
                    .mockImplementationOnce(() => {
                        time += 50000;
                        return onNpm('sha512-local');
                    })
                    .mockImplementationOnce(() => onNpm('3.0.1'));
                const failure = await publishWith(child, {deadline: time + 70000}, view);
                expect(failure).toBeUndefined();
                expect(child).not.toHaveBeenCalled();
                expect(view).toHaveBeenCalledTimes(2);
                expect(view.mock.calls[1][1]).toContain('dist-tags.next');
                expect(view.mock.calls[1][2]).toMatchObject({timeout: 20000});
            });

            it('does not read the dist-tag once the deadline has all but passed', async () => {
                const view = jest.fn(() => {
                    time += 66000;
                    return onNpm('sha512-local');
                });
                const failure = await publishWith(jest.fn(), {deadline: time + 70000}, view);
                expect(failure).toMatchObject({code: 'NPM_VIEW_FAILED'});
                expect(view).toHaveBeenCalledTimes(1);
            });
        });

        it('does not mark a publish npm could not start as ambiguous', async () => {
            const {EventEmitter} = require('events');
            const failure = await publishWith(() => {
                const child = new EventEmitter();
                child.stdout = new EventEmitter();
                child.stderr = new EventEmitter();
                child.stdout.setEncoding = () => undefined;
                child.stderr.setEncoding = () => undefined;
                setTimeout(() => child.emit('error', Object.assign(new Error('spawn npm ENOENT'), {code: 'ENOENT'})), 0);
                return child;
            });
            expect(failure).toMatchObject({code: 'ENOENT'});
        });
    });

    describe('reconciling a publish npm reported as failed', () => {
        const local = 'sha512-local';
        const ambiguous = (name: string) =>
            Object.assign(new Error(`npm publish failed for ${name}@3.0.1 with exit code 1: 401 Unauthorized`), {
                code: 'PUBLISH_AMBIGUOUS',
            });
        // A registry whose answers per package change as reads happen.
        const registry = (states: Record<string, Array<[string | null, string | null] | 'fail'>>) => {
            // One check reads the integrity, then the dist-tag, of the same state.
            const reads: Record<string, number> = {};
            const current: Record<string, [string | null, string | null] | 'fail'> = {};
            const viewPackage = jest.fn((spec: string, field: string) => {
                const name = spec.includes('@3.0.1') ? spec.replace('@3.0.1', '') : spec;
                if (field === 'dist.integrity') {
                    const sequence = states[name];
                    const read = reads[name] || 0;
                    current[name] = sequence[Math.min(read, sequence.length - 1)];
                    reads[name] = read + 1;
                }
                const state = current[name];
                if (state === 'fail') {
                    throw Object.assign(new Error(`npm view timed out for ${spec}`), {code: 'NPM_VIEW_FAILED'});
                }
                return field === 'dist.integrity' ? state[0] : state[1];
            });
            return viewPackage;
        };
        const clock = () => {
            let time = 0;
            return {
                now: () => time,
                wait: jest.fn((delayMs: number) => {
                    time += delayMs;
                }),
            };
        };
        const run = async (
            names: string[],
            states: Parameters<typeof registry>[0],
            retry: (packageInfo: {name: string}) => unknown = () => 'published',
            durationMs = 60000
        ) => {
            const artifacts = names.map(name => ({name, integrity: local}));
            const {now, wait} = clock();
            const viewPackage = registry(states);
            const attempts: Record<string, number> = {};
            const publish = jest.fn((packageInfo: {name: string}) => {
                attempts[packageInfo.name] = (attempts[packageInfo.name] || 0) + 1;
                if (attempts[packageInfo.name] === 1) {
                    return Promise.reject(ambiguous(packageInfo.name));
                }
                return retry(packageInfo);
            });
            const results: Array<{name: string; result: string}> = [];
            let failure: Error | undefined;
            const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
            try {
                await publishKitArtifacts(artifacts, '3.0.1', 'next', {
                    preflightTarball: () => 'missing',
                    publishTarball: publish,
                    results,
                    reconcileOptions: {viewPackage, now, wait, durationMs},
                });
            } catch (error) {
                failure = error as Error;
            } finally {
                log.mockRestore();
            }
            return {failure, results, publish, viewPackage, wait};
        };

        it('accepts a package npm shows with this integrity on the dist-tag', async () => {
            const {failure, results, publish} = await run(['kit-a'], {'kit-a': [[local, '3.0.1']]});
            expect(failure).toBeUndefined();
            expect(results).toEqual([
                {name: 'kit-a', result: 'published (npm reported an error; verified on npm)'},
            ]);
            expect(publish).toHaveBeenCalledTimes(1);
        });

        it('waits for npm to show the package and its dist-tag before accepting it', async () => {
            const {failure, results, wait} = await run(['kit-a'], {
                'kit-a': [
                    [null, '3.0.0'],
                    [local, '3.0.0'],
                    [local, '3.0.1'],
                ],
            });
            expect(failure).toBeUndefined();
            expect(results[0].result).toBe('published (npm reported an error; verified on npm)');
            expect(wait.mock.calls.map(([delay]) => delay)).toEqual([5000, 10000]);
        });

        it('fails without republishing when npm holds a different artifact', async () => {
            const {failure, results, publish} = await run(['kit-a'], {'kit-a': [['sha512-other', '3.0.1']]});
            expect(failure!.message).toContain('kit-a@3.0.1 integrity mismatch');
            expect(results).toEqual([]);
            expect(publish).toHaveBeenCalledTimes(1);
        });

        it('fails without republishing when the dist-tag is on a newer release', async () => {
            const {failure, publish} = await run(['kit-a'], {'kit-a': [[local, '3.0.2']]});
            expect(failure!.message).toContain('kit-a dist-tag next points to 3.0.2');
            expect(publish).toHaveBeenCalledTimes(1);
        });

        it('never republishes an artifact npm shows whose dist-tag stays behind', async () => {
            const {failure, publish} = await run(['kit-a'], {'kit-a': [[local, '3.0.0']]});
            expect(failure!.message).toContain(
                'kit-a: npm publish failed for kit-a@3.0.1 with exit code 1: 401 Unauthorized; not confirmed on npm: kit-a dist-tag next points to 3.0.0'
            );
            expect(publish).toHaveBeenCalledTimes(1);
        });

        it('never republishes when npm cannot be read', async () => {
            const {failure, publish} = await run(['kit-a'], {'kit-a': ['fail']});
            expect(failure!.message).toContain('not confirmed on npm: npm view timed out');
            expect(publish).toHaveBeenCalledTimes(1);
        });

        it('does not count absence mixed with failed reads as absent', async () => {
            const {failure, publish} = await run(['kit-a'], {'kit-a': [[null, null], 'fail', [null, null]]});
            expect(failure).toBeDefined();
            expect(publish).toHaveBeenCalledTimes(1);
        });

        it('publishes once more a package npm keeps reporting as absent', async () => {
            const states: Parameters<typeof registry>[0] = {'kit-a': [[null, null]]};
            const {failure, results, publish} = await run(['kit-a'], states, () => {
                states['kit-a'] = [[local, '3.0.1']];
                return 'published';
            });
            expect(failure).toBeUndefined();
            expect(publish).toHaveBeenCalledTimes(2);
            expect(results).toEqual([{name: 'kit-a', result: 'published on retry (verified on npm)'}]);
        });

        it('lets npm decide after a retry that reports an error', async () => {
            const states: Parameters<typeof registry>[0] = {'kit-a': [[null, null]]};
            const {failure, results, publish} = await run(['kit-a'], states, () => {
                states['kit-a'] = [[local, '3.0.1']];
                return Promise.reject(new Error('npm error code E403 cannot publish over the previously published versions'));
            });
            expect(failure).toBeUndefined();
            expect(publish).toHaveBeenCalledTimes(2);
            expect(results[0].result).toBe('published on retry (npm reported an error; verified on npm)');
        });

        it('never republishes after a single absent read', async () => {
            // An 8 s window fits one read; after the 5 s backoff only 3 s are left, too little for a second.
            const {failure, publish} = await run(['kit-a'], {'kit-a': [[null, null]]}, () => 'published', 8000);
            expect(publish).toHaveBeenCalledTimes(1);
            expect(failure!.message).toContain('not confirmed on npm');
        });

        it('skips a read the window cannot fit instead of counting it as a failed read', async () => {
            let time = 0;
            const budgets: number[] = [];
            // Every read takes 3 s and finds nothing.
            const viewPackage = jest.fn((_spec: string, _field: string, budgetMs: number) => {
                budgets.push(budgetMs);
                time += 3000;
                return null;
            });
            const names = Array.from({length: 12}, (_unused, index) => `kit-${index}`);
            const {observeRegistry} = require('../../scripts/publish-kits');
            const outcome = observeRegistry(
                names.map(name => ({name, integrity: local})),
                '3.0.1',
                'next',
                {
                    viewPackage,
                    now: () => time,
                    wait: (delayMs: number) => {
                        time += delayMs;
                    },
                    durationMs: 60000,
                }
            );
            // No read is started with less than the 5 s minimum left.
            expect(Math.min(...budgets)).toBeGreaterThanOrEqual(5000);
            // Kits read twice are absent; kits the window could not reach again are not marked as failed reads.
            const absent = outcome.unresolved.filter((item: {absent: boolean}) => item.absent).length;
            expect(absent).toBeGreaterThan(0);
            expect(absent).toBeLessThan(12);
            expect(outcome.unresolved).toHaveLength(12);
        });

        it('never treats a package as absent once npm has shown its integrity, even if the tag read is skipped', () => {
            let time = 0;
            let integrityReads = 0;
            const viewPackage = jest.fn((_spec: string, field: string) => {
                if (field !== 'dist.integrity') {
                    return '3.0.1';
                }
                integrityReads++;
                if (integrityReads < 3) {
                    return null;
                }
                // The third read finds the artifact but leaves only 3 s, too little for the tag read.
                time += 3000;
                return local;
            });
            const {observeRegistry} = require('../../scripts/publish-kits');
            const outcome = observeRegistry([{name: 'kit-a', integrity: local}], '3.0.1', 'next', {
                viewPackage,
                now: () => time,
                wait: (delayMs: number) => {
                    time += delayMs;
                },
                durationMs: 21000,
            });
            expect(integrityReads).toBe(3);
            expect(viewPackage.mock.calls.some(([, field]) => field !== 'dist.integrity')).toBe(false);
            expect(outcome.unresolved).toEqual([
                expect.objectContaining({
                    absent: false,
                    message: 'kit-a@3.0.1 is on npm, but its dist-tag was not read before the deadline',
                }),
            ]);
        });

        it('fails when the retry leaves the package absent, and retries only once', async () => {
            const {failure, publish} = await run(['kit-a'], {'kit-a': [[null, null]]}, () =>
                Promise.reject(new Error('npm error code E403 forbidden'))
            );
            expect(failure!.message).toContain('retry failed (npm error code E403 forbidden) and not confirmed on npm');
            expect(publish).toHaveBeenCalledTimes(2);
        });

        it('never republishes a package whose first publish may still be running', async () => {
            const {now, wait} = clock();
            const publish = jest.fn();
            const outcome = await reconcileAmbiguousPublishes(
                [
                    {
                        packageInfo: {name: 'kit-a', integrity: local},
                        error: Object.assign(ambiguous('kit-a'), {unterminated: true}),
                    },
                ],
                '3.0.1',
                'next',
                {publishTarball: publish, viewPackage: registry({'kit-a': [[null, null]]}), now, wait, durationMs: 60000}
            );
            expect(publish).not.toHaveBeenCalled();
            expect(outcome.failures).toEqual([
                expect.objectContaining({
                    name: 'kit-a',
                    message: expect.stringContaining('npm publish may still be running'),
                }),
            ]);
        });

        it('fails a publish that never exited even when npm shows the right package', async () => {
            const {now, wait} = clock();
            const outcome = await reconcileAmbiguousPublishes(
                [
                    {
                        packageInfo: {name: 'kit-a', integrity: local},
                        error: Object.assign(ambiguous('kit-a'), {unterminated: true}),
                    },
                ],
                '3.0.1',
                'next',
                {publishTarball: jest.fn(), viewPackage: registry({'kit-a': [[local, '3.0.1']]}), now, wait}
            );
            expect(outcome.published).toEqual([]);
            expect(outcome.failures).toEqual([
                {
                    name: 'kit-a',
                    message: 'verified on npm, but npm publish did not exit and may still be running',
                },
            ]);
        });

        it('bounds the retry phase and records kits it had no time to retry', async () => {
            const time = {value: 0};
            const now = () => time.value;
            const wait = (delayMs: number) => {
                time.value += delayMs;
            };
            const names = ['kit-a', 'kit-b', 'kit-c', 'kit-d', 'kit-e', 'kit-f', 'kit-g'];
            const states: Parameters<typeof registry>[0] = {};
            names.forEach(name => {
                states[name] = [[null, null]];
            });
            const publish = jest.fn((_packageInfo: unknown, _version: string, _tag: string, options: {timeoutMs: number; deadline: number}) => {
                // Each retry uses its whole timeout.
                time.value += options.timeoutMs;
                return Promise.reject(new Error('npm publish failed: stopped'));
            });
            const outcome = await reconcileAmbiguousPublishes(
                names.map(name => ({packageInfo: {name, integrity: local}, error: ambiguous(name)})),
                '3.0.1',
                'next',
                {publishTarball: publish, viewPackage: registry(states), now, wait, durationMs: 60000}
            );
            // 15 minutes of retry budget at 3 minutes each: five retries.
            expect(publish).toHaveBeenCalledTimes(5);
            expect(publish.mock.calls.every(([, , , options]) => options.timeoutMs <= 180000)).toBe(true);
            // Every retry shares one absolute deadline.
            expect(new Set(publish.mock.calls.map(([, , , options]) => options.deadline)).size).toBe(1);
            expect(
                outcome.failures.filter(failure => failure.message.includes('retry time ran out')).map(failure => failure.name)
            ).toEqual(['kit-f', 'kit-g']);
            expect(outcome.failures).toHaveLength(7);
        });

        it('checks several packages against one shared deadline', async () => {
            const {failure, wait} = await run(
                ['kit-a', 'kit-b', 'kit-c'],
                {'kit-a': [[local, '3.0.0']], 'kit-b': [[local, '3.0.0']], 'kit-c': [[local, '3.0.0']]},
                () => 'published',
                60000
            );
            expect(failure!.message).toMatch(/^3 kit publishes failed: kit-a: .*; kit-b: .*; kit-c: /);
            const waited = wait.mock.calls.reduce((total, [delay]) => total + delay, 0);
            expect(waited).toBeLessThan(60000);
        });

        it('starts the shared publish deadline only after every preflight has passed', async () => {
            const artifacts = ['kit-a', 'kit-b', 'kit-c'].map(name => ({name, integrity: local}));
            let time = 1000;
            // Each preflight takes 4 minutes.
            const preflight = jest.fn(() => {
                time += 4 * 60 * 1000;
                return 'missing';
            });
            const publish = jest.fn(() => Promise.resolve('published'));
            await publishKitArtifacts(artifacts, '3.0.1', 'next', {
                preflightTarball: preflight,
                publishTarball: publish,
                now: () => time,
            });
            const preflightDeadline = {deadline: 1000 + 15 * 60 * 1000};
            expect(preflight.mock.calls.map(call => (call as unknown[])[3])).toEqual([
                preflightDeadline,
                preflightDeadline,
                preflightDeadline,
            ]);
            // The full hour is still available to publish after 12 minutes of preflight.
            const publishDeadline = {deadline: 1000 + 12 * 60 * 1000 + 60 * 60 * 1000};
            expect(publish.mock.calls.map(call => (call as unknown[])[3])).toEqual([
                publishDeadline,
                publishDeadline,
                publishDeadline,
            ]);
        });

        it('fails a retry that never exited even when npm then shows the right package', async () => {
            const {now, wait} = clock();
            const states: Parameters<typeof registry>[0] = {'kit-a': [[null, null]]};
            const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
            const outcome = await reconcileAmbiguousPublishes(
                [{packageInfo: {name: 'kit-a', integrity: local}, error: ambiguous('kit-a')}],
                '3.0.1',
                'next',
                {
                    publishTarball: () => {
                        states['kit-a'] = [[local, '3.0.1']];
                        return Promise.reject(
                            Object.assign(new Error('npm publish failed for kit-a@3.0.1: it did not exit after SIGKILL'), {
                                code: 'PUBLISH_AMBIGUOUS',
                                unterminated: true,
                            })
                        );
                    },
                    viewPackage: registry(states),
                    now,
                    wait,
                    durationMs: 60000,
                }
            );
            log.mockRestore();
            expect(outcome.published).toEqual([]);
            expect(outcome.failures).toEqual([
                {
                    name: 'kit-a',
                    message: 'verified on npm after retry, but npm publish did not exit and may still be running',
                },
            ]);
        });

        it('succeeds without publishing or reconciling when every kit is already on npm', async () => {
            const artifacts = ['kit-a', 'kit-b'].map(name => ({name, integrity: local}));
            const publish = jest.fn();
            const reconcile = jest.fn();
            const results = await publishKitArtifacts(artifacts, '3.0.1', 'next', {
                preflightTarball: () => 'existing',
                publishTarball: publish,
                reconcile,
            });
            expect(publish).not.toHaveBeenCalled();
            expect(reconcile).not.toHaveBeenCalled();
            expect(results).toEqual([
                {name: 'kit-a', result: 'skipped (identical)'},
                {name: 'kit-b', result: 'skipped (identical)'},
            ]);
        });

        it('reports a definite failure alongside a reconciled package', async () => {
            const artifacts = ['kit-a', 'kit-b'].map(name => ({name, integrity: local}));
            const {now, wait} = clock();
            const results: Array<{name: string; result: string}> = [];
            const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
            await expect(
                publishKitArtifacts(artifacts, '3.0.1', 'next', {
                    preflightTarball: () => 'missing',
                    publishTarball: (packageInfo: {name: string}) =>
                        packageInfo.name === 'kit-a'
                            ? Promise.reject(ambiguous('kit-a'))
                            : Promise.reject(new Error('kit-b@3.0.1 already exists with integrity sha512-remote')),
                    results,
                    reconcileOptions: {viewPackage: registry({'kit-a': [[local, '3.0.1']]}), now, wait},
                })
            ).rejects.toThrow('1 kit publish failed: kit-b: kit-b@3.0.1 already exists with integrity sha512-remote');
            log.mockRestore();
            expect(results).toEqual([
                {name: 'kit-a', result: 'published (npm reported an error; verified on npm)'},
            ]);
        });
    });

    it('summarizes the audit and explains how to follow up on a lagging package', () => {
        const tempDirectory = fs.mkdtempSync(
            path.join(os.tmpdir(), 'mparticle-audit-summary-')
        );
        const summaryPath = path.join(tempDirectory, 'summary.md');
        const previousSummaryPath = process.env.GITHUB_STEP_SUMMARY;

        try {
            process.env.GITHUB_STEP_SUMMARY = summaryPath;
            appendAuditSummary('3.0.1', 'next', {
                verified: ['@mparticle/web-sdk'],
                lagging: [
                    {name: '@mparticle/web-late-kit', message: 'not | yet'},
                ],
                mismatched: [
                    {name: '@mparticle/web-bad-kit', message: 'integrity mismatch'},
                ],
            });
            const summary = fs.readFileSync(summaryPath, 'utf8');
            expect(summary).toContain('## npm package audit');
            expect(summary).toContain('| `@mparticle/web-sdk` | verified |');
            expect(summary).toContain(
                '| `@mparticle/web-late-kit` | not confirmed yet (warning): not   yet |'
            );
            expect(summary).toContain(
                '| `@mparticle/web-bad-kit` | failed: integrity mismatch |'
            );
            expect(summary).toContain('### Packages npm has not confirmed yet');
            expect(summary).toContain('npm itself is having problems');
            expect(summary).toContain('Neither fails the release');
            expect(summary).toContain('dispatch it on `v3.0.1` with `dryRun=false` and `resume=true`');
            expect(summary).not.toMatch(/resumeKitReleaseTag|v3-staging|shadow/);

            fs.writeFileSync(summaryPath, '');
            appendAuditSummary(
                '3.0.1',
                'next',
                {
                    verified: ['@mparticle/web-sdk'],
                    lagging: [
                        {name: '@mparticle/web-late-kit', message: 'not | yet'},
                    ],
                    mismatched: [],
                },
                {strict: true}
            );
            const strictSummary = fs.readFileSync(summaryPath, 'utf8');
            expect(strictSummary).toContain(
                '| `@mparticle/web-late-kit` | not confirmed yet (failed in strict mode): not   yet |'
            );
            expect(strictSummary).toContain(
                'Under `--audit --strict`, any unconfirmed package fails the audit and fails the release recovery run.'
            );
            expect(strictSummary).not.toContain('Neither fails the release');

            fs.writeFileSync(summaryPath, '');
            appendAuditSummary('3.0.1', 'next', {
                verified: ['@mparticle/web-sdk'],
                lagging: [],
                mismatched: [],
            });
            expect(fs.readFileSync(summaryPath, 'utf8')).not.toContain(
                'Packages npm has not confirmed yet'
            );
        } finally {
            if (previousSummaryPath === undefined) {
                delete process.env.GITHUB_STEP_SUMMARY;
            } else {
                process.env.GITHUB_STEP_SUMMARY = previousSummaryPath;
            }
            fs.rmSync(tempDirectory, {force: true, recursive: true});
        }
    });

    it('runs the audit, not a publish, from the command line', () => {
        const tempDirectory = fs.mkdtempSync(
            path.join(os.tmpdir(), 'mparticle-audit-cli-')
        );
        const summaryPath = path.join(tempDirectory, 'summary.md');
        const coreVersion = JSON.parse(
            fs.readFileSync(path.join(__dirname, '../../package.json'), 'utf8')
        ).version;

        try {
            const result = spawnSync(
                process.execPath,
                [
                    path.join(__dirname, '../../scripts/publish-kits.js'),
                    '--audit',
                ],
                {
                    encoding: 'utf8',
                    env: {
                        ...process.env,
                        RELEASE_VERSION: '3.999.0',
                        NPM_DIST_TAG: 'next',
                        GITHUB_STEP_SUMMARY: summaryPath,
                    },
                }
            );

            expect(result.status).toBe(1);
            expect(result.stderr).toBe(
                `Core SDK is ${coreVersion}, expected 3.999.0\n`
            );
            // A publish that stops writes recovery steps; the audit does not.
            expect(fs.existsSync(summaryPath)).toBe(false);
        } finally {
            fs.rmSync(tempDirectory, {force: true, recursive: true});
        }
    });

    it('fails on both missing and mismatched kits under --audit --strict', () => {
        const tempDirectory = fs.mkdtempSync(
            path.join(os.tmpdir(), 'mparticle-audit-strict-')
        );
        const coreVersion = JSON.parse(
            fs.readFileSync(path.join(__dirname, '../../package.json'), 'utf8')
        ).version;
        const summaryPath = path.join(tempDirectory, 'summary.md');
        const previousVersion = process.env.RELEASE_VERSION;
        const previousDistTag = process.env.NPM_DIST_TAG;
        const previousSummary = process.env.GITHUB_STEP_SUMMARY;

        try {
            process.env.RELEASE_VERSION = coreVersion;
            process.env.NPM_DIST_TAG = 'next';
            process.env.GITHUB_STEP_SUMMARY = summaryPath;
            const fakeArtifacts = [
                {name: '@mparticle/web-sdk', integrity: 'sha512-core'},
                {name: '@mparticle/web-kit-a', integrity: 'sha512-kit-a'},
            ];
            let clockMs = 1_000_000;
            const now = () => clockMs;
            const wait = jest.fn((ms: number) => {
                clockMs += ms;
            });

            // Plain --audit treats a missing kit (still lagging at the deadline) as a warning.
            fs.writeFileSync(summaryPath, '');
            expect(() =>
                auditMain({
                    strict: false,
                    inventory: {publishEntries: []},
                    packReleaseArtifacts: () => fakeArtifacts,
                    auditOptions: {
                        now,
                        wait,
                        verifyRemotePackage: (pkg: {name: string}) => {
                            if (pkg.name === '@mparticle/web-kit-a') {
                                const error = new Error(
                                    '@mparticle/web-kit-a@3.0.1 is not visible on npm yet'
                                ) as Error & {code?: string};
                                error.code = 'NOT_VISIBLE';
                                throw error;
                            }
                        },
                    },
                })
            ).not.toThrow();
            expect(wait).toHaveBeenCalledTimes(59);
            expect(clockMs).toBe(1_000_000 + 295_000);
            expect(fs.readFileSync(summaryPath, 'utf8')).toContain(
                'Neither fails the release'
            );

            // Strict mode (--audit --strict): missing at first, visible before the deadline: passes.
            clockMs = 1_000_000;
            wait.mockClear();
            fs.writeFileSync(summaryPath, '');
            expect(() =>
                auditMain({
                    strict: true,
                    inventory: {publishEntries: []},
                    packReleaseArtifacts: () => fakeArtifacts,
                    auditOptions: {
                        now,
                        wait,
                        verifyRemotePackage: (pkg: {name: string}) => {
                            if (
                                pkg.name === '@mparticle/web-kit-a' &&
                                clockMs < 1_000_000 + 30_000
                            ) {
                                const error = new Error(
                                    '@mparticle/web-kit-a@3.0.1 is not visible on npm yet'
                                ) as Error & {code?: string};
                                error.code = 'NOT_VISIBLE';
                                throw error;
                            }
                        },
                    },
                })
            ).not.toThrow();
            expect(wait).toHaveBeenCalledTimes(6);
            expect(clockMs).toBe(1_000_000 + 30_000);
            expect(fs.readFileSync(summaryPath, 'utf8')).toContain(
                '| `@mparticle/web-kit-a` | verified |'
            );

            // Strict mode (--audit --strict): still missing at the deadline: fails.
            clockMs = 1_000_000;
            wait.mockClear();
            fs.writeFileSync(summaryPath, '');
            expect(() =>
                auditMain({
                    strict: true,
                    inventory: {publishEntries: []},
                    packReleaseArtifacts: () => fakeArtifacts,
                    auditOptions: {
                        now,
                        wait,
                        verifyRemotePackage: (pkg: {name: string}) => {
                            if (pkg.name === '@mparticle/web-kit-a') {
                                const error = new Error(
                                    '@mparticle/web-kit-a@3.0.1 is not visible on npm yet'
                                ) as Error & {code?: string};
                                error.code = 'NOT_VISIBLE';
                                throw error;
                            }
                        },
                    },
                })
            ).toThrow(
                'npm audit found 1 unverified package(s): @mparticle/web-kit-a: @mparticle/web-kit-a@3.0.1 is not visible on npm yet'
            );
            expect(wait).toHaveBeenCalledTimes(59);
            expect(clockMs).toBe(1_000_000 + 295_000);
            const strictAuditSummary = fs.readFileSync(summaryPath, 'utf8');
            expect(strictAuditSummary).toContain(
                'Under `--audit --strict`, any unconfirmed package fails the audit and fails the release recovery run.'
            );
            expect(strictAuditSummary).not.toContain(
                'Neither fails the release'
            );

            // Strict mode also fails at once (without retrying) when a kit has a mismatched integrity on npm.
            clockMs = 1_000_000;
            wait.mockClear();
            expect(() =>
                auditMain({
                    strict: true,
                    inventory: {publishEntries: []},
                    packReleaseArtifacts: () => fakeArtifacts,
                    auditOptions: {
                        now,
                        wait,
                        verifyRemotePackage: (pkg: {name: string}) => {
                            if (pkg.name === '@mparticle/web-kit-a') {
                                throw new Error(
                                    '@mparticle/web-kit-a@3.0.1 integrity mismatch'
                                );
                            }
                        },
                    },
                })
            ).toThrow(
                'npm audit found 1 unverified package(s): @mparticle/web-kit-a: @mparticle/web-kit-a@3.0.1 integrity mismatch'
            );
            expect(wait).not.toHaveBeenCalled();

            // CLI spawns: stub child_process.spawnSync before requiring publish-kits.js so npmView never hits live npm.
            const runCli = (args: string[], mode: string) =>
                spawnSync(
                    process.execPath,
                    [
                        '-e',
                        `
                        const childProcess = require('node:child_process');
                        Atomics.wait = () => 'ok';
                        let kitViewCalls = 0;
                        childProcess.spawnSync = (_file, args) => {
                            const spec = String(args[1] || '');
                            const field = args[2];
                            if (spec.startsWith('@mparticle/web-sdk')) {
                                return {
                                    status: 0,
                                    stdout:
                                        field === 'dist.integrity'
                                            ? '"sha512-local"\\n'
                                            : JSON.stringify(process.env.RELEASE_VERSION) + '\\n',
                                    stderr: '',
                                };
                            }
                            if (process.env.FAKE_NPM_MODE === 'mismatch') {
                                return {
                                    status: 0,
                                    stdout:
                                        field === 'dist.integrity'
                                            ? '"sha512-other"\\n'
                                            : JSON.stringify(process.env.RELEASE_VERSION) + '\\n',
                                    stderr: '',
                                };
                            }
                            kitViewCalls += 1;
                            if (
                                process.env.FAKE_NPM_MODE === 'lag-recover' &&
                                kitViewCalls >= 3
                            ) {
                                return {
                                    status: 0,
                                    stdout:
                                        field === 'dist.integrity'
                                            ? '"sha512-local"\\n'
                                            : JSON.stringify(process.env.RELEASE_VERSION) + '\\n',
                                    stderr: '',
                                };
                            }
                            return {
                                status: 1,
                                stdout: '',
                                stderr: 'npm ERR! code E404',
                            };
                        };
                        const pk = require(${JSON.stringify(
                            path.join(__dirname, '../../scripts/publish-kits.js')
                        )});
                        process.argv = ['node', 'publish-kits.js', ...${JSON.stringify(
                            args
                        )}];
                        let clockMs = 1000000;
                        try {
                            pk.auditMain({
                                strict: process.argv.includes('--strict'),
                                inventory: {
                                    publishEntries: [
                                        {
                                            name: '@mparticle/web-kit-a',
                                            local_path: '.',
                                        },
                                    ],
                                },
                                packReleaseArtifacts: () => [
                                    {
                                        name: '@mparticle/web-sdk',
                                        integrity: 'sha512-local',
                                    },
                                    {
                                        name: '@mparticle/web-kit-a',
                                        integrity: 'sha512-local',
                                    },
                                ],
                                auditOptions: {
                                    now: () => clockMs,
                                    wait: ms => {
                                        clockMs += ms;
                                    },
                                },
                            });
                        } catch (err) {
                            console.error(err.message);
                            process.exit(1);
                        }
                        `,
                    ],
                    {
                        encoding: 'utf8',
                        env: {
                            ...process.env,
                            RELEASE_VERSION: coreVersion,
                            NPM_DIST_TAG: 'next',
                            FAKE_NPM_MODE: mode,
                        },
                    }
                );

            const lagRecoverResult = runCli(
                ['--audit', '--strict'],
                'lag-recover'
            );
            expect(lagRecoverResult.status).toBe(0);
            expect(lagRecoverResult.stdout).toContain(
                `Verified 2 of 2 packages at ${coreVersion} with dist-tag next`
            );

            const missingResult = runCli(['--audit', '--strict'], 'missing');
            expect(missingResult.status).toBe(1);
            expect(missingResult.stderr).toContain(
                'npm audit found 1 unverified package(s): @mparticle/web-kit-a'
            );

            const mismatchResult = runCli(['--audit', '--strict'], 'mismatch');
            expect(mismatchResult.status).toBe(1);
            expect(mismatchResult.stderr).toContain(
                'npm audit found 1 unverified package(s): @mparticle/web-kit-a'
            );
        } finally {
            if (previousVersion === undefined) {
                delete process.env.RELEASE_VERSION;
            } else {
                process.env.RELEASE_VERSION = previousVersion;
            }
            if (previousDistTag === undefined) {
                delete process.env.NPM_DIST_TAG;
            } else {
                process.env.NPM_DIST_TAG = previousDistTag;
            }
            if (previousSummary === undefined) {
                delete process.env.GITHUB_STEP_SUMMARY;
            } else {
                process.env.GITHUB_STEP_SUMMARY = previousSummary;
            }
            fs.rmSync(tempDirectory, {force: true, recursive: true});
        }
    });

    it.each([
        ['older dist-tag', 'sha512-kit', '3.0.0', null],
        ['npm view failure', 'sha512-kit', '3.0.1', null],
        ['artifact mismatch', 'sha512-other', '3.0.1', 'integrity mismatch'],
        ['conflicting dist-tag', 'sha512-kit', '3.0.2', 'dist-tag next points to 3.0.2'],
    ])('handles %s after publish without relaxing mismatch failures', async (scenario, integrity, tag, failure) => {
        const tempDirectory = fs.mkdtempSync(
            path.join(os.tmpdir(), 'mparticle-publish-audit-result-')
        );
        const summaryPath = path.join(tempDirectory, 'summary.md');
        const previousVersion = process.env.RELEASE_VERSION;
        const previousDistTag = process.env.NPM_DIST_TAG;
        const previousSummary = process.env.GITHUB_STEP_SUMMARY;
        const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
        const kitName = '@mparticle/web-example-kit';
        const artifacts = [
            {name: '@mparticle/web-sdk', integrity: 'sha512-core'},
            {name: kitName, integrity: 'sha512-kit'},
        ];
        try {
            process.env.RELEASE_VERSION = '3.0.1';
            process.env.NPM_DIST_TAG = 'next';
            process.env.GITHUB_STEP_SUMMARY = summaryPath;
            const published = jest.fn(async (_artifacts, _version, _tag, options) => {
                options.results.push({name: kitName, result: 'published'});
            });
            const result = main({
                inventory: {publishEntries: [{name: kitName, local_path: 'kits/example'}]},
                packReleaseArtifacts: () => artifacts,
                viewTag: () => '3.0.0',
                waitForPublishedCore: () => undefined,
                publishKitArtifacts: published,
                auditOptions: {
                    maxAttempts: 1,
                    viewPackage: (spec: string, field: string) => {
                        if (spec.startsWith(kitName)) {
                            if (scenario === 'npm view failure') {
                                const error = new Error('npm view timed out') as Error & {code?: string};
                                error.code = 'NPM_VIEW_FAILED';
                                throw error;
                            }
                            return field === 'dist.integrity' ? integrity : tag;
                        }
                        return field === 'dist.integrity' ? 'sha512-core' : '3.0.1';
                    },
                },
            });
            if (failure) {
                await expect(result).rejects.toThrow(failure);
            } else {
                await expect(result).resolves.toBeUndefined();
                expect(log).toHaveBeenCalledWith(expect.stringContaining(
                    `::warning::npm has not confirmed ${kitName} yet:`
                ));
            }
            expect(published).toHaveBeenCalledTimes(1);
            const summary = fs.readFileSync(summaryPath, 'utf8');
            expect(summary).toContain(failure ? '| failed:' : 'not confirmed yet (warning):');
            if (!failure) {
                expect(summary).not.toContain('Release stopped');
                expect(summary).not.toContain('Kits not yet recorded successful');
            }
        } finally {
            log.mockRestore();
            for (const [key, value] of [
                ['RELEASE_VERSION', previousVersion],
                ['NPM_DIST_TAG', previousDistTag],
                ['GITHUB_STEP_SUMMARY', previousSummary],
            ]) {
                if (value === undefined) {
                    delete process.env[key];
                } else {
                    process.env[key] = value;
                }
            }
            fs.rmSync(tempDirectory, {force: true, recursive: true});
        }
    });

    it('reuses packed tarballs after publish and warns without failing when npm visibility lags', async () => {
        const tempDirectory = fs.mkdtempSync(
            path.join(os.tmpdir(), 'mparticle-publish-audit-')
        );
        const coreVersion = JSON.parse(
            fs.readFileSync(path.join(__dirname, '../../package.json'), 'utf8')
        ).version;
        const summaryPath = path.join(tempDirectory, 'summary.md');
        const packCountFile = path.join(tempDirectory, 'pack-count.txt');
        const preloadPath = path.join(tempDirectory, 'preload.js');
        const previousVersion = process.env.RELEASE_VERSION;
        const previousDistTag = process.env.NPM_DIST_TAG;
        const previousSummary = process.env.GITHUB_STEP_SUMMARY;

        try {
            process.env.RELEASE_VERSION = coreVersion;
            process.env.NPM_DIST_TAG = 'next';
            process.env.GITHUB_STEP_SUMMARY = summaryPath;

            const fakeInventory = {
                publishEntries: [
                    {name: '@mparticle/web-rokt-kit', local_path: 'kits/rokt'},
                    {
                        name: '@mparticle/web-adobe-target-kit',
                        local_path: 'kits/adobe-target',
                    },
                ],
            };
            const fakeArtifacts = [
                {name: '@mparticle/web-sdk', integrity: 'sha512-core'},
                {name: '@mparticle/web-rokt-kit', integrity: 'sha512-rokt'},
                {
                    name: '@mparticle/web-adobe-target-kit',
                    integrity: 'sha512-adobe-target',
                },
            ];
            const packArtifacts = jest.fn(() => fakeArtifacts);
            const publishKits = jest.fn(
                async (
                    artifacts: Array<{name: string}>,
                    _version: string,
                    _distTag: string,
                    options: {results: Array<{name: string; result: string}>}
                ) => {
                    for (const artifact of artifacts) {
                        options.results.push({
                            name: artifact.name,
                            result: 'published',
                        });
                    }
                }
            );

            let clockMs = 1_000_000;
            const now = () => clockMs;
            const wait = jest.fn((ms: number) => {
                clockMs += ms;
            });

            // Missing at first, visible before the 5-minute deadline: passes.
            fs.writeFileSync(summaryPath, '');
            await expect(
                main({
                    inventory: fakeInventory,
                    packReleaseArtifacts: packArtifacts,
                    viewTag: () => '3.0.0',
                    waitForPublishedCore: () => undefined,
                    publishKitArtifacts: publishKits,
                    auditOptions: {
                        now,
                        wait,
                        verifyRemotePackage: (pkg: {name: string}) => {
                            if (
                                pkg.name === '@mparticle/web-rokt-kit' &&
                                clockMs < 1_000_000 + 30_000
                            ) {
                                const error = new Error(
                                    `@mparticle/web-rokt-kit@${coreVersion} is not yet visible on npm`
                                ) as Error & {code?: string};
                                error.code = 'NOT_VISIBLE';
                                throw error;
                            }
                        },
                    },
                })
            ).resolves.toBeUndefined();
            expect(packArtifacts).toHaveBeenCalledTimes(1);
            expect(wait).toHaveBeenCalledTimes(6);
            expect(clockMs).toBe(1_000_000 + 30_000);
            const recoveredSummary = fs.readFileSync(summaryPath, 'utf8');
            expect(recoveredSummary).toContain(
                '| `@mparticle/web-rokt-kit` | verified |'
            );
            expect(recoveredSummary).not.toContain(
                'Kits not yet recorded successful'
            );

            // Still missing at the 5-minute deadline: warns without failing.
            clockMs = 1_000_000;
            wait.mockClear();
            packArtifacts.mockClear();
            fs.writeFileSync(summaryPath, '');
            await expect(
                main({
                    inventory: fakeInventory,
                    packReleaseArtifacts: packArtifacts,
                    viewTag: () => '3.0.0',
                    waitForPublishedCore: () => undefined,
                    publishKitArtifacts: publishKits,
                    auditOptions: {
                        now,
                        wait,
                        verifyRemotePackage: (pkg: {name: string}) => {
                            if (pkg.name === '@mparticle/web-rokt-kit') {
                                const error = new Error(
                                    `@mparticle/web-rokt-kit@${coreVersion} is not yet visible on npm`
                                ) as Error & {code?: string};
                                error.code = 'NOT_VISIBLE';
                                throw error;
                            }
                        },
                    },
                })
            ).resolves.toBeUndefined();
            expect(packArtifacts).toHaveBeenCalledTimes(1);
            expect(wait).toHaveBeenCalledTimes(59);
            expect(clockMs).toBe(1_000_000 + 295_000);
            const missingSummary = fs.readFileSync(summaryPath, 'utf8');
            expect(missingSummary).toContain(
                '| `@mparticle/web-rokt-kit` | not confirmed yet (warning):'
            );
            expect(missingSummary).not.toContain('Kits not yet recorded successful');

            fs.writeFileSync(
                preloadPath,
                [
                    "const fs = require('node:fs');",
                    "const path = require('node:path');",
                    "const { EventEmitter } = require('node:events');",
                    "const childProcess = require('node:child_process');",
                    'let fakeNow = 1000000;',
                    'Date.now = () => fakeNow;',
                    'Atomics.wait = (_arr, _idx, _val, ms) => {',
                    '  fakeNow += Number(ms) || 0;',
                    "  return 'ok';",
                    '};',
                    'const version = process.env.RELEASE_VERSION;',
                    "const missingKit = process.env.FAKE_MISSING_KIT || '';",
                    'const visibleAfterMs = Number(process.env.FAKE_VISIBLE_AFTER_MS || 0);',
                    "const packCountFile = process.env.FAKE_PACK_COUNT_FILE || '';",
                    'const tarballs = new Map();',
                    'const published = new Set();',
                    'let packCount = 0;',
                    'let spawnCount = 0;',
                    'let auditStartTime = null;',
                    'childProcess.execFileSync = (file, args) => {',
                    "  if (Array.isArray(args) && args[0] === 'pack') {",
                    '    packCount += 1;',
                    '    if (packCountFile) {',
                    '      fs.writeFileSync(packCountFile, String(packCount));',
                    '    }',
                    '    const pkgDir = args[1];',
                    '    const destDir = args[args.length - 1];',
                    '    const { name } = JSON.parse(',
                    "      fs.readFileSync(path.join(pkgDir, 'package.json'), 'utf8')",
                    '    );',
                    "    const filename = `${name.replace(/[@/]/g, '-')}.tgz`;",
                    "    fs.writeFileSync(path.join(destDir, filename), 'tarball');",
                    '    tarballs.set(filename, name);',
                    '    return JSON.stringify([',
                    '      { filename, integrity: `sha512-${name}@${version}` },',
                    '    ]);',
                    '  }',
                    '  throw new Error(`Unexpected execFileSync: ${file} ${args}`);',
                    '};',
                    'childProcess.spawn = (_file, args) => {',
                    '  spawnCount += 1;',
                    '  const tarballName = path.basename(args[1]);',
                    '  const pkgName = tarballs.get(tarballName);',
                    '  if (pkgName && pkgName !== missingKit) {',
                    '    published.add(pkgName);',
                    '  }',
                    '  const child = new EventEmitter();',
                    '  child.stdout = new EventEmitter();',
                    '  child.stderr = new EventEmitter();',
                    '  child.stdout.setEncoding = () => undefined;',
                    '  child.stderr.setEncoding = () => undefined;',
                    "  setTimeout(() => child.emit('close', 0, null), 0);",
                    '  return child;',
                    '};',
                    'childProcess.spawnSync = (_file, args) => {',
                    '  const spec = args[1];',
                    '  const field = args[2];',
                    "  const atIndex = spec.lastIndexOf('@');",
                    '  const hasVersion = atIndex > 0;',
                    '  const pkgName = hasVersion ? spec.slice(0, atIndex) : spec;',
                    '  if (pkgName === missingKit && visibleAfterMs > 0 && spawnCount >= 33) {',
                    '    if (auditStartTime === null) {',
                    '      auditStartTime = fakeNow;',
                    '    }',
                    '    if (fakeNow - auditStartTime >= visibleAfterMs) {',
                    '      published.add(pkgName);',
                    '    }',
                    '  }',
                    '  const isPublished =',
                    "    pkgName === '@mparticle/web-sdk' || published.has(pkgName);",
                    "  if (field === 'dist.integrity') {",
                    '    if (!isPublished) {',
                    "      return { status: 1, stdout: '', stderr: 'npm error code E404' };",
                    '    }',
                    '    return {',
                    '      status: 0,',
                    '      stdout: `${JSON.stringify(`sha512-${pkgName}@${version}`)}\\n`,',
                    "      stderr: '',",
                    '    };',
                    '  }',
                    "  if (field === 'dist-tags.next') {",
                    '    if (!isPublished) {',
                    '      return { status: 0, stdout: \'"3.0.0"\\n\', stderr: \'\' };',
                    '    }',
                    '    return {',
                    '      status: 0,',
                    '      stdout: `${JSON.stringify(version)}\\n`,',
                    "      stderr: '',",
                    '    };',
                    '  }',
                    "  return { status: 1, stdout: '', stderr: 'npm error code E404' };",
                    '};',
                    '',
                ].join('\n')
            );

            // CLI: missing at first, visible before the deadline: passes.
            fs.writeFileSync(summaryPath, '');
            const cliLagRecover = spawnSync(
                process.execPath,
                [
                    '-r',
                    preloadPath,
                    path.join(__dirname, '../../scripts/publish-kits.js'),
                ],
                {
                    encoding: 'utf8',
                    env: {
                        ...process.env,
                        RELEASE_VERSION: coreVersion,
                        NPM_DIST_TAG: 'next',
                        GITHUB_STEP_SUMMARY: summaryPath,
                        FAKE_MISSING_KIT: '@mparticle/web-rokt-kit',
                        FAKE_VISIBLE_AFTER_MS: '30000',
                        FAKE_PACK_COUNT_FILE: packCountFile,
                    },
                }
            );
            expect(cliLagRecover.status).toBe(0);
            expect(cliLagRecover.stdout).toContain(
                `Verified 34 of 34 packages at ${coreVersion} with dist-tag next`
            );
            expect(fs.readFileSync(packCountFile, 'utf8')).toBe('34');
            expect(fs.readFileSync(summaryPath, 'utf8')).toContain(
                '| `@mparticle/web-rokt-kit` | verified |'
            );

            // CLI: still missing at the deadline: warns and exits zero.
            fs.writeFileSync(summaryPath, '');
            const cliMissing = spawnSync(
                process.execPath,
                [
                    '-r',
                    preloadPath,
                    path.join(__dirname, '../../scripts/publish-kits.js'),
                ],
                {
                    encoding: 'utf8',
                    env: {
                        ...process.env,
                        RELEASE_VERSION: coreVersion,
                        NPM_DIST_TAG: 'next',
                        GITHUB_STEP_SUMMARY: summaryPath,
                        FAKE_MISSING_KIT: '@mparticle/web-rokt-kit',
                        FAKE_PACK_COUNT_FILE: packCountFile,
                    },
                }
            );
            expect(cliMissing.status).toBe(0);
            expect(cliMissing.stdout).toContain(
                `::warning::npm has not confirmed @mparticle/web-rokt-kit yet: @mparticle/web-rokt-kit@${coreVersion} is not yet visible on npm`
            );
            // Core + 33 kits are packed once; the end-of-publish audit reuses them.
            expect(fs.readFileSync(packCountFile, 'utf8')).toBe('34');
            const cliMissingSummary = fs.readFileSync(summaryPath, 'utf8');
            expect(cliMissingSummary).toContain(
                '| `@mparticle/web-rokt-kit` | not confirmed yet (warning):'
            );
            expect(cliMissingSummary).not.toContain('Kits not yet recorded successful');

            fs.writeFileSync(summaryPath, '');
            const cliSuccess = spawnSync(
                process.execPath,
                [
                    '-r',
                    preloadPath,
                    path.join(__dirname, '../../scripts/publish-kits.js'),
                ],
                {
                    encoding: 'utf8',
                    env: {
                        ...process.env,
                        RELEASE_VERSION: coreVersion,
                        NPM_DIST_TAG: 'next',
                        GITHUB_STEP_SUMMARY: summaryPath,
                        FAKE_MISSING_KIT: '',
                        FAKE_PACK_COUNT_FILE: packCountFile,
                    },
                }
            );
            expect(cliSuccess.status).toBe(0);
            expect(cliSuccess.stdout).toContain(
                `Published every kit at ${coreVersion} with dist-tag next`
            );
            expect(cliSuccess.stdout).toContain(
                `Verified 34 of 34 packages at ${coreVersion} with dist-tag next`
            );
            expect(fs.readFileSync(packCountFile, 'utf8')).toBe('34');
        } finally {
            if (previousVersion === undefined) {
                delete process.env.RELEASE_VERSION;
            } else {
                process.env.RELEASE_VERSION = previousVersion;
            }
            if (previousDistTag === undefined) {
                delete process.env.NPM_DIST_TAG;
            } else {
                process.env.NPM_DIST_TAG = previousDistTag;
            }
            if (previousSummary === undefined) {
                delete process.env.GITHUB_STEP_SUMMARY;
            } else {
                process.env.GITHUB_STEP_SUMMARY = previousSummary;
            }
            fs.rmSync(tempDirectory, {force: true, recursive: true});
        }
    });

    it('refuses an unknown option instead of running the publish', () => {
        const tempDirectory = fs.mkdtempSync(
            path.join(os.tmpdir(), 'mparticle-unknown-option-cli-')
        );
        const summaryPath = path.join(tempDirectory, 'summary.md');

        try {
            const result = spawnSync(
                process.execPath,
                [
                    path.join(__dirname, '../../scripts/publish-kits.js'),
                    '--no-such-option',
                ],
                {
                    encoding: 'utf8',
                    env: {
                        ...process.env,
                        RELEASE_VERSION: '3.999.0',
                        NPM_DIST_TAG: 'next',
                        GITHUB_STEP_SUMMARY: summaryPath,
                    },
                }
            );

            expect(result.status).toBe(1);
            expect(result.stderr).toBe('Unknown option: --no-such-option\n');
            // A publish that stops writes recovery steps; a refused option
            // stops before the publish path reads anything.
            expect(fs.existsSync(summaryPath)).toBe(false);
        } finally {
            fs.rmSync(tempDirectory, {force: true, recursive: true});
        }
    });

    it('writes actionable recovery instructions for a partial release', () => {
        const tempDirectory = fs.mkdtempSync(
            path.join(os.tmpdir(), 'mparticle-recovery-summary-')
        );
        const summaryPath = path.join(tempDirectory, 'summary.md');
        const previousSummaryPath = process.env.GITHUB_STEP_SUMMARY;

        try {
            process.env.GITHUB_STEP_SUMMARY = summaryPath;
            appendRecoverySummary('3.0.1', [
                '@mparticle/web-example-kit',
            ]);

            const summary = fs.readFileSync(summaryPath, 'utf8');
            expect(summary).toContain(
                'Do not start a newer release until recovery succeeds'
            );
            expect(summary).not.toMatch(/Step 2|Step 3|v3-staging|shadow/);
            expect(summary).toContain(
                'use **Re-run failed jobs** on the original Step 1 run'
            );
            expect(summary).toContain(
                'gh workflow run v3-release-step-1.yml --ref v3.0.1 -f dryRun=false -f resume=true'
            );
            expect(summary).not.toContain('resumeKitReleaseTag');
            expect(summary).toContain('core and all 33 kits');
            expect(summary).toContain('**V3 Release - Step 1**');
            expect(summary).not.toContain('Staging Release - Step 1');
            expect(summary).not.toContain('track=v3');
            expect(summary).toContain('@mparticle/web-example-kit');

            const readme = fs.readFileSync(
                path.join(__dirname, '../../README.md'),
                'utf8'
            );
            const recovery = readme.slice(
                readme.indexOf('### Recover an incomplete V3 npm publication'),
                readme.indexOf('### V2 release steps')
            );
            expect(recovery).toContain('use **Re-run failed jobs** on the original Step 1 run');
            expect(recovery).toContain(
                'gh workflow run v3-release-step-1.yml --ref v3.X.Y -f dryRun=false -f resume=true'
            );
            expect(recovery).toContain('`npm-publish` Environment again');
            for (const retired of [
                'v3-release-tag.yml',
                'v3-release-step-2.yml',
                'v3-release-step-3.yml',
                'v3-shadow-',
                'shadow-release-trigger.ts',
                'resumeKitReleaseTag=',
                'v3-release-please.yml',
                'v3-release-please-dist.yml',
                'release-please-config.json',
            ]) {
                expect(readme).not.toContain(retired);
            }
            // No workflow here may hold the release app's key, and the old
            // Environment's copy goes before the first release.
            expect(readme).toContain(
                "no workflow in this repository may hold the release app's key"
            );
            expect(readme).toContain(
                '(`SDK_RELEASE_GITHUB_CLIENT_ID` and `SDK_RELEASE_GITHUB_APP_PRIVATE_KEY`) from\nthe `v3-release-machine-user` Environment'
            );
            // A newer release never publishes over an older one that did not finish.
            expect(readme).toContain('older release did not finish, so finish that one first');
            expect(readme).not.toContain('Staging Release - Step');
            expect(readme).not.toContain('track=v3');
            expect(readme).not.toContain('track=v2');
            expect(readme).not.toContain('V3_PACKAGE_CANDIDATE');
            expect(readme).toContain(
                '**V2 Release - Step 1** (`staging-step-1.yml`) from `staging`'
            );
            expect(readme).toContain(
                '**V2 Release - Step 2** (`staging-step-2.yml`) from `master`'
            );
            expect(readme).toContain(
                '**V2 Release - Step 3** (`staging-step-3.yml`) from `master`'
            );
            expect(readme).toContain(
                'The V2 workflow keeps the `staging-step-1.yml`\nfilename so its trusted-publisher configuration does not need to change.'
            );
        } finally {
            if (previousSummaryPath === undefined) {
                delete process.env.GITHUB_STEP_SUMMARY;
            } else {
                process.env.GITHUB_STEP_SUMMARY = previousSummaryPath;
            }
            fs.rmSync(tempDirectory, {force: true, recursive: true});
        }
    });

    it('writes controlled reconciliation steps when core is missing', () => {
        const tempDirectory = fs.mkdtempSync(
            path.join(os.tmpdir(), 'mparticle-core-recovery-summary-')
        );
        const summaryPath = path.join(tempDirectory, 'summary.md');
        const previousSummaryPath = process.env.GITHUB_STEP_SUMMARY;

        try {
            process.env.GITHUB_STEP_SUMMARY = summaryPath;
            appendCoreRecoverySummary('3.0.1');

            const summary = fs.readFileSync(summaryPath, 'utf8');
            expect(summary).toContain(
                'Do not continue kit recovery or start a newer release'
            );
            expect(summary).toContain(
                'finish the release with **V3 Release - Step 1** (`v3-release-step-1.yml`) on `v3.0.1`'
            );
            expect(summary).toContain('`dryRun=false` and `resume=true`');
            expect(summary).toContain('Never delete or move the tag');
            expect(summary).not.toMatch(/Step 2|Step 3|v3-staging|resumeKitReleaseTag/);
        } finally {
            if (previousSummaryPath === undefined) {
                delete process.env.GITHUB_STEP_SUMMARY;
            } else {
                process.env.GITHUB_STEP_SUMMARY = previousSummaryPath;
            }
            fs.rmSync(tempDirectory, {force: true, recursive: true});
        }
    });

    it('only previews kits on the V3 next channel', () => {
        expect(() => previewKitRelease('3.0.1', 'latest')).toThrow(
            'V3 kit previews require npm dist-tag next'
        );
    });

    it('installs the kit workspace once and runs per-kit npm ci only where a package-lock.json exists', () => {
        const tempDir = fs.mkdtempSync(
            path.join(os.tmpdir(), 'mparticle-preview-install-')
        );
        try {
            fs.mkdirSync(path.join(tempDir, 'kits', 'rokt', 'dist'), {
                recursive: true,
            });
            fs.mkdirSync(
                path.join(
                    tempDir,
                    'kits',
                    'google-analytics-4',
                    'packages',
                    'GA4Client',
                    'dist'
                ),
                { recursive: true }
            );
            fs.writeFileSync(
                path.join(tempDir, 'kits', 'package.json'),
                '{"workspaces":["rokt"]}\n'
            );
            fs.writeFileSync(
                path.join(
                    tempDir,
                    'kits',
                    'google-analytics-4',
                    'packages',
                    'GA4Client',
                    'package-lock.json'
                ),
                '{}\n'
            );

            const calls: Array<{ args: string[]; cwd: string }> = [];
            installAndBuildKits(
                tempDir,
                ['kits/rokt', 'kits/google-analytics-4/packages/GA4Client'],
                (args: string[], cwd: string) => {
                    calls.push({ args, cwd });
                    if (args[0] === 'run' && args[1] === 'build') {
                        const distDir = path.join(cwd, args[3], 'dist');
                        expect(fs.existsSync(distDir)).toBe(false);
                        fs.mkdirSync(distDir, { recursive: true });
                        fs.writeFileSync(
                            path.join(distDir, 'bundle.js'),
                            'built\n'
                        );
                    }
                }
            );

            expect(calls).toEqual([
                {
                    args: ['ci', '--prefix', 'kits', '--ignore-scripts'],
                    cwd: tempDir,
                },
                {
                    args: ['run', 'build', '--prefix', 'kits/rokt'],
                    cwd: tempDir,
                },
                {
                    args: [
                        'ci',
                        '--prefix',
                        'kits/google-analytics-4/packages/GA4Client',
                        '--ignore-scripts',
                    ],
                    cwd: tempDir,
                },
                {
                    args: [
                        'run',
                        'build',
                        '--prefix',
                        'kits/google-analytics-4/packages/GA4Client',
                    ],
                    cwd: tempDir,
                },
            ]);
            expect(
                fs.readFileSync(
                    path.join(tempDir, 'kits', 'rokt', 'dist', 'bundle.js'),
                    'utf8'
                )
            ).toBe('built\n');
            expect(
                fs.readFileSync(
                    path.join(
                        tempDir,
                        'kits',
                        'google-analytics-4',
                        'packages',
                        'GA4Client',
                        'dist',
                        'bundle.js'
                    ),
                    'utf8'
                )
            ).toBe('built\n');
        } finally {
            fs.rmSync(tempDir, { force: true, recursive: true });
        }
    });

    it('validates every publishable package at the core version', () => {
        const inventory = loadReleaseInventory();
        const version = require('../../package.json').version;

        for (const entry of inventory.publishEntries) {
            expect(() => validatePackageManifest(entry, version)).not.toThrow();
        }
    });

    it('points every publishable package at its monorepo directory', () => {
        const inventory = loadReleaseInventory();

        for (const entry of inventory.publishEntries) {
            const manifest = require(`../../${entry.local_path}/package.json`);
            expect(manifest.repository).toEqual({
                type: 'git',
                url: 'https://github.com/mParticle/mparticle-web-sdk',
                directory: entry.local_path,
            });
        }
    });

    it('allowlists the Adobe package build outputs', () => {
        const clientManifest = require('../../kits/adobe/packages/AdobeClient/package.json');
        const serverManifest = require('../../kits/adobe/packages/AdobeServer/package.json');

        expect(clientManifest.files).toEqual([
            'dist/AdobeClientSideKit.common.js',
            'dist/AdobeClientSideKit.iife.js',
        ]);
        expect(serverManifest.files).toEqual([
            'dist/AdobeServerSideKit.common.js',
            'dist/AdobeServerSideKit.iife.js',
        ]);
    });

    it('packs a deterministic artifact with integrity metadata', () => {
        const tempDirectory = fs.mkdtempSync(
            path.join(os.tmpdir(), 'mparticle-pack-test-')
        );

        try {
            const firstPack = packPackage(
                'kits/adobe-target',
                tempDirectory
            );
            fs.unlinkSync(firstPack.tarballPath);
            const secondPack = packPackage(
                'kits/adobe-target',
                tempDirectory
            );

            expect(firstPack.integrity).toBe(secondPack.integrity);
        } finally {
            fs.rmSync(tempDirectory, {force: true, recursive: true});
        }
    });

    it('forwards npm pack buffer and timeout options and reports failures', () => {
        const tempDirectory = fs.mkdtempSync(
            path.join(os.tmpdir(), 'mparticle-pack-options-')
        );
        const writeFakeNpm = (name: string, body: string) => {
            const scriptPath = path.join(tempDirectory, name);
            fs.writeFileSync(scriptPath, `#!/bin/sh\n${body}\n`, {
                mode: 0o755,
            });
            return scriptPath;
        };
        const padding = 'a'.repeat(4096);
        const largeOutputNpm = writeFakeNpm(
            'large-npm',
            `echo '[{"filename":"example.tgz","integrity":"sha512-example","padding":"${padding}"}]'`
        );
        const slowNpm = writeFakeNpm('slow-npm', 'sleep 5');
        const failingNpm = writeFakeNpm(
            'failing-npm',
            'echo "pack exploded" >&2\nexit 7'
        );

        try {
            expect(
                packPackage('kits/adobe-target', tempDirectory, {
                    npmExecutable: largeOutputNpm,
                })
            ).toEqual({
                integrity: 'sha512-example',
                tarballPath: path.join(tempDirectory, 'example.tgz'),
            });
            expect(() =>
                packPackage('kits/adobe-target', tempDirectory, {
                    npmExecutable: largeOutputNpm,
                    maxBuffer: 1024,
                })
            ).toThrow(/npm pack failed \(ENOBUFS/);
            expect(() =>
                packPackage('kits/adobe-target', tempDirectory, {
                    npmExecutable: slowNpm,
                    timeout: 100,
                })
            ).toThrow(/npm pack failed \(ETIMEDOUT, signal SIGTERM/);

            let failure: Error | undefined;
            try {
                packPackage('kits/adobe-target', tempDirectory, {
                    npmExecutable: failingNpm,
                });
            } catch (error) {
                failure = error as Error;
            }
            expect(failure && failure.message).toMatch(
                /^npm pack failed \(exit 7\): Command failed: .*failing-npm pack/
            );
            expect(failure && failure.message).toContain('\npack exploded');
        } finally {
            fs.rmSync(tempDirectory, {force: true, recursive: true});
        }
    });
});

describe('build-v3-release.sh', () => {
    const script = path.join(__dirname, '../../scripts/build-v3-release.sh');
    let fixtureRoot: string;

    // node -e prints the stub kit inventory. npm records each kit step and
    // how many kit steps were running when it began, runs a nested child that
    // writes a ready file and a TERM marker on SIGTERM, and exits with the
    // code a line of the failures file gives that kit and step.
    const stubNode = [
        '#!/bin/sh',
        'echo node >> "$STUB_DIR/calls"',
        'if [ "$1" = -e ]; then cat "$STUB_DIR/inventory"; fi',
        '',
    ].join('\n');
    // A forked shell can still have its parent's TERM trap until it execs
    // sleep. Fork before installing that trap so TERM works even if sleep
    // has not yet been scheduled when the test sees the ready file.
    const stubChild = [
        '#!/bin/sh',
        'if [ "${STUB_IGNORE_TERM:-}" = true ]; then',
        "    trap '' TERM",
        'fi',
        'sleep "$STUB_SLEEP" &',
        'SLEEP_PID=$!',
        'if [ "${STUB_IGNORE_TERM:-}" != true ]; then',
        '    trap \'trap "" 15; printf "%s\\n" "$$" > "$STUB_DIR/term/$1" || :; wait "$SLEEP_PID" 2>/dev/null || :; exit 143\' 15',
        'fi',
        'printf "%s\\n%s\\n" "$$" "$SLEEP_PID" > "$STUB_DIR/ready/$1.tmp"',
        'mv "$STUB_DIR/ready/$1.tmp" "$STUB_DIR/ready/$1"',
        'wait "$SLEEP_PID" || :',
        '',
    ].join('\n');
    const stubNpm = [
        '#!/bin/sh',
        'set -eu',
        'echo npm >> "$STUB_DIR/calls"',
        'printf "%s|%s\\n" "${npm_config_ignore_scripts:-}" "$*" >> "$STUB_DIR/npm-invocations"',
        'KIT=',
        'case "$1" in',
        '    ci) STEP=ci KIT=${3:-} ;;',
        '    run) STEP=build KIT=${4:-} ;;',
        'esac',
        '[ -n "$KIT" ] || exit 0',
        'STEP_KEY="${KIT#kits/}-$STEP"',
        'echo "start $KIT $STEP" >> "$STUB_DIR/events"',
        'touch "$STUB_DIR/running/$$"',
        'printf "%s\\n" "$$" > "$STUB_DIR/npm-pid/$STEP_KEY"',
        'if [ "${STUB_IGNORE_TERM:-}" = true ]; then',
        "    trap '' TERM",
        'else',
        // On group shutdown, reap the child before exiting. Don't relay TERM:
        // the group signal itself must reach the child. Direct-PID tests only
        // exercise the leader and clean up the descendants separately.
        '    trap \'trap "" 15; printf "%s\\n" "$$" > "$STUB_DIR/npm-term/$STEP_KEY" || :; if [ "${STUB_WAIT_FOR_GROUP_CHILD:-}" = true ]; then wait; fi; exit 143\' 15',
        'fi',
        'if [ -n "${STUB_BARRIER:-}" ] && [ ! -f "$STUB_DIR/barrier-met" ]; then',
        '    TRIES=0',
        '    while [ ! -f "$STUB_DIR/barrier-met" ] && [ "$TRIES" -lt 100 ]; do',
        '        if [ "$(ls "$STUB_DIR/running" | wc -l)" -ge "$STUB_BARRIER" ]; then',
        '            touch "$STUB_DIR/barrier-met"',
        '            break',
        '        fi',
        '        TRIES=$(($TRIES + 1))',
        '        sleep 0.02',
        '    done',
        'fi',
        'ls "$STUB_DIR/running" | wc -l >> "$STUB_DIR/overlap"',
        'stub-child "$STEP_KEY" &',
        'CHILD_PID=$!',
        'wait "$CHILD_PID"',
        'rm -f "$STUB_DIR/running/$$"',
        'echo "end $KIT $STEP" >> "$STUB_DIR/events"',
        'CODE=$(sed -n "s|^$KIT $STEP ||p" "$STUB_DIR/failures")',
        'if [ -n "$CODE" ]; then echo "$KIT $STEP failed"; exit "$CODE"; fi',
        '',
    ].join('\n');

    const lines = (name: string): string[] => {
        const file = path.join(fixtureRoot, name);
        if (!fs.existsSync(file)) {
            return [];
        }
        return fs
            .readFileSync(file, 'utf8')
            .split('\n')
            .filter(line => line !== '');
    };
    const peakOverlap = () => Math.max(0, ...lines('overlap').map(Number));

    const runBuild = (
        kits: string[],
        options: {
            barrier?: string;
            concurrency?: string;
            failures?: string[];
            stepSeconds?: string;
            stopTimeoutSeconds?: string;
        } = {}
    ) => {
        fs.writeFileSync(
            path.join(fixtureRoot, 'inventory'),
            kits.map(kit => `${kit}\n`).join('')
        );
        fs.writeFileSync(
            path.join(fixtureRoot, 'failures'),
            (options.failures || []).map(failure => `${failure}\n`).join('')
        );
        const env: NodeJS.ProcessEnv = {
            ...process.env,
            PATH: `${path.join(fixtureRoot, 'bin')}${path.delimiter}${
                process.env.PATH
            }`,
            STUB_DIR: fixtureRoot,
            STUB_SLEEP: options.stepSeconds || '0.3',
        };
        delete env.GITHUB_ACTIONS;
        delete env.KIT_BUILD_CONCURRENCY;
        delete env.STUB_BARRIER;
        delete env.STUB_IGNORE_TERM;
        delete env.V3_RELEASE_STOP_TIMEOUT_S;
        if (options.barrier !== undefined) {
            env.STUB_BARRIER = options.barrier;
        }
        if (options.concurrency !== undefined) {
            env.KIT_BUILD_CONCURRENCY = options.concurrency;
        }
        if (options.stopTimeoutSeconds !== undefined) {
            env.V3_RELEASE_STOP_TIMEOUT_S = options.stopTimeoutSeconds;
        }
        return spawnSync('sh', [script, '3.1.0'], {
            cwd: path.join(fixtureRoot, 'work'),
            encoding: 'utf8',
            env,
            timeout: 60000,
        });
    };

    const ensureStubSetsid = () => {
        if (spawnSync('sh', ['-c', 'command -v setsid']).status !== 0) {
            fs.writeFileSync(
                path.join(fixtureRoot, 'bin', 'setsid'),
                [
                    '#!/usr/bin/env perl',
                    'use POSIX qw(setsid);',
                    'setsid() or die "setsid: $!";',
                    'exec @ARGV or die "exec: $!";',
                    '',
                ].join('\n'),
                {mode: 0o755}
            );
        }
    };

    const buildPathWithoutSetsid = (): string => {
        const noSetsidBin = path.join(fixtureRoot, 'no-setsid-bin');
        fs.rmSync(noSetsidBin, {force: true, recursive: true});
        fs.mkdirSync(noSetsidBin, {recursive: true});
        fs.rmSync(path.join(fixtureRoot, 'bin', 'setsid'), {force: true});
        const pathDirs = (process.env.PATH || '')
            .split(path.delimiter)
            .filter(Boolean);
        for (const cmd of [
            'cat',
            'date',
            'echo',
            'env',
            'kill',
            'ls',
            'mktemp',
            'mv',
            'printf',
            'rm',
            'sed',
            'sh',
            'sleep',
            'touch',
            'wc',
        ]) {
            for (const dir of pathDirs) {
                const candidate = path.join(dir, cmd);
                if (fs.existsSync(candidate)) {
                    fs.symlinkSync(candidate, path.join(noSetsidBin, cmd));
                    break;
                }
            }
        }
        return `${path.join(fixtureRoot, 'bin')}${path.delimiter}${noSetsidBin}`;
    };

    const isPidAlive = (pid: number): boolean => {
        try {
            process.kill(pid, 0);
            return true;
        } catch {
            return false;
        }
    };

    const withCancelledBuild = async (
        options: {
            ignoreTerm?: boolean;
            noProcessGroupSetsid?: boolean;
            scriptPath?: string;
            signal?: NodeJS.Signals;
            slowPollSleepMs?: number;
            stopTimeoutSeconds?: string;
            withoutSetsid?: boolean;
        },
        assertAfterStop: (context: {
            allTrackedPids: number[];
            code: number | null;
            env: NodeJS.ProcessEnv;
            nestedChildPids: number[];
            npmPids: number[];
            signal: NodeJS.Signals | null;
            stopDurationMs: number;
        }) => Promise<void> | void
    ) => {
        for (const directory of [
            'npm-pid',
            'npm-term',
            'ready',
            'running',
            'term',
            'work',
        ]) {
            const dirPath = path.join(fixtureRoot, directory);
            fs.rmSync(dirPath, {force: true, recursive: true});
            fs.mkdirSync(dirPath, {recursive: true});
        }
        for (const file of [
            'barrier-met',
            'calls',
            'events',
            'npm-invocations',
            'overlap',
        ]) {
            fs.rmSync(path.join(fixtureRoot, file), {force: true});
        }
        fs.rmSync(path.join(fixtureRoot, 'bin', 'setsid'), {force: true});
        fs.rmSync(path.join(fixtureRoot, 'bin', 'sleep'), {force: true});
        if (options.noProcessGroupSetsid) {
            fs.writeFileSync(
                path.join(fixtureRoot, 'bin', 'setsid'),
                ['#!/bin/sh', 'exec "$@"', ''].join('\n'),
                {mode: 0o755}
            );
        } else if (!options.withoutSetsid) {
            ensureStubSetsid();
        }
        if (options.slowPollSleepMs !== undefined) {
            const systemSleep =
                (process.env.PATH || '')
                    .split(path.delimiter)
                    .filter(
                        dir =>
                            Boolean(dir) &&
                            path.resolve(dir) !==
                                path.resolve(path.join(fixtureRoot, 'bin'))
                    )
                    .map(dir => path.join(dir, 'sleep'))
                    .find(candidate => fs.existsSync(candidate)) ||
                '/bin/sleep';
            const slowSeconds = (options.slowPollSleepMs / 1000).toFixed(3);
            fs.writeFileSync(
                path.join(fixtureRoot, 'bin', 'sleep'),
                [
                    '#!/bin/sh',
                    'if [ "${1:-}" = "0.05" ]; then',
                    `    exec "${systemSleep}" "${slowSeconds}"`,
                    'fi',
                    `exec "${systemSleep}" "$@"`,
                    '',
                ].join('\n'),
                {mode: 0o755}
            );
        }

        const kits = ['kits/a', 'kits/b', 'kits/c'];
        fs.writeFileSync(
            path.join(fixtureRoot, 'inventory'),
            kits.map(kit => `${kit}\n`).join('')
        );
        fs.writeFileSync(path.join(fixtureRoot, 'failures'), '');
        const env: NodeJS.ProcessEnv = {
            ...process.env,
            PATH: options.withoutSetsid
                ? buildPathWithoutSetsid()
                : `${path.join(fixtureRoot, 'bin')}${path.delimiter}${
                      process.env.PATH
                  }`,
            STUB_DIR: fixtureRoot,
            STUB_SLEEP: '30',
            STUB_WAIT_FOR_GROUP_CHILD: String(
                !options.withoutSetsid && !options.noProcessGroupSetsid
            ),
            KIT_BUILD_CONCURRENCY: '2',
        };
        delete env.GITHUB_ACTIONS;
        delete env.STUB_BARRIER;
        delete env.STUB_IGNORE_TERM;
        delete env.V3_RELEASE_STOP_TIMEOUT_S;
        if (options.ignoreTerm) {
            env.STUB_IGNORE_TERM = 'true';
        }
        if (options.stopTimeoutSeconds !== undefined) {
            env.V3_RELEASE_STOP_TIMEOUT_S = options.stopTimeoutSeconds;
        }

        const cancelSignal: NodeJS.Signals = options.signal || 'SIGTERM';
        const child = spawn('sh', [options.scriptPath || script, '3.1.0'], {
            cwd: path.join(fixtureRoot, 'work'),
            detached: cancelSignal === 'SIGHUP',
            env,
            stdio: 'ignore',
        });
        let exited = false;
        const exitPromise = new Promise<{
            code: number | null;
            signal: NodeJS.Signals | null;
        }>((resolve, reject) => {
            child.on('error', reject);
            child.on('close', (code, signal) => {
                exited = true;
                resolve({code, signal});
            });
        });

        const collectStubPids = (): number[] => {
            const pids = new Set<number>();
            const readyDir = path.join(fixtureRoot, 'ready');
            if (fs.existsSync(readyDir)) {
                for (const entry of fs.readdirSync(readyDir)) {
                    if (entry.endsWith('.tmp')) {
                        continue;
                    }
                    for (const line of lines(path.join('ready', entry))) {
                        const pid = Number(line.trim());
                        if (pid > 0) {
                            pids.add(pid);
                        }
                    }
                }
            }
            const npmPidDir = path.join(fixtureRoot, 'npm-pid');
            if (fs.existsSync(npmPidDir)) {
                for (const entry of fs.readdirSync(npmPidDir)) {
                    for (const line of lines(path.join('npm-pid', entry))) {
                        const pid = Number(line.trim());
                        if (pid > 0) {
                            pids.add(pid);
                        }
                    }
                }
            }
            const runningDir = path.join(fixtureRoot, 'running');
            if (fs.existsSync(runningDir)) {
                for (const entry of fs.readdirSync(runningDir)) {
                    const pid = Number(entry.trim());
                    if (pid > 0) {
                        pids.add(pid);
                    }
                }
            }
            return Array.from(pids);
        };
        const signalStubPid = (pid: number, sig: NodeJS.Signals): void => {
            try {
                process.kill(-pid, sig);
            } catch {
                // Ignore if pid is not a process group leader or already exited.
            }
            try {
                process.kill(pid, sig);
            } catch {
                // Ignore if process already exited.
            }
        };

        try {
            const readyFiles = ['a-ci', 'b-ci'].map(name =>
                path.join(fixtureRoot, 'ready', name)
            );
            const waitDeadline = Date.now() + 10000;
            while (
                !readyFiles.every(file => fs.existsSync(file)) &&
                Date.now() < waitDeadline
            ) {
                await new Promise(resolve => setTimeout(resolve, 20));
            }
            expect(readyFiles.every(file => fs.existsSync(file))).toBe(true);

            const readyPidPairs = ['a-ci', 'b-ci'].map(name =>
                lines(path.join('ready', name)).map(line => Number(line.trim()))
            );
            for (const pair of readyPidPairs) {
                expect(pair).toHaveLength(2);
                for (const pid of pair) {
                    expect(pid).toBeGreaterThan(0);
                }
            }
            const npmPids = ['a-ci', 'b-ci'].map(name =>
                Number((lines(path.join('npm-pid', name))[0] || '').trim())
            );
            for (const pid of npmPids) {
                expect(pid).toBeGreaterThan(0);
            }
            const nestedChildPids = readyPidPairs.map(pair => pair[0]);
            const allTrackedPids = readyPidPairs.reduce(
                (acc, pair) => acc.concat(pair),
                [] as number[]
            );

            const signalSentAt = Date.now();
            if (cancelSignal === 'SIGHUP' && child.pid) {
                try {
                    process.kill(-child.pid, cancelSignal);
                } catch {
                    child.kill(cancelSignal);
                }
            } else {
                child.kill(cancelSignal);
            }
            const {code, signal} = await exitPromise;
            const stopDurationMs = Date.now() - signalSentAt;

            await assertAfterStop({
                allTrackedPids,
                code,
                env,
                nestedChildPids,
                npmPids,
                signal,
                stopDurationMs,
            });
        } finally {
            const stubPids = collectStubPids();
            if (!exited || stubPids.some(isPidAlive)) {
                if (!exited) {
                    if (cancelSignal === 'SIGHUP' && child.pid) {
                        signalStubPid(child.pid, 'SIGTERM');
                    } else {
                        child.kill('SIGTERM');
                    }
                }
                for (const pid of stubPids) {
                    signalStubPid(pid, 'SIGTERM');
                }
                const termDeadline = Date.now() + 1000;
                while (
                    (!exited || collectStubPids().some(isPidAlive)) &&
                    Date.now() < termDeadline
                ) {
                    await new Promise(resolve => setTimeout(resolve, 20));
                }
                const remainingPids = collectStubPids();
                if (!exited) {
                    if (cancelSignal === 'SIGHUP' && child.pid) {
                        signalStubPid(child.pid, 'SIGKILL');
                    } else {
                        child.kill('SIGKILL');
                    }
                }
                for (const pid of remainingPids) {
                    if (isPidAlive(pid)) {
                        signalStubPid(pid, 'SIGKILL');
                    }
                }
            }
            await exitPromise.catch(() => undefined);
        }
    };

    beforeEach(() => {
        fixtureRoot = fs.mkdtempSync(
            path.join(os.tmpdir(), 'mparticle-build-v3-release-')
        );
        for (const directory of [
            'bin',
            'npm-pid',
            'npm-term',
            'ready',
            'running',
            'term',
            'work',
        ]) {
            fs.mkdirSync(path.join(fixtureRoot, directory));
        }
        fs.writeFileSync(path.join(fixtureRoot, 'bin', 'node'), stubNode, {
            mode: 0o755,
        });
        fs.writeFileSync(
            path.join(fixtureRoot, 'bin', 'stub-child'),
            stubChild,
            {
                mode: 0o755,
            }
        );
        fs.writeFileSync(path.join(fixtureRoot, 'bin', 'npm'), stubNpm, {
            mode: 0o755,
        });
        ensureStubSetsid();
    });

    afterEach(() => {
        fs.rmSync(fixtureRoot, {force: true, recursive: true});
    });

    it('builds every kit, at most six at once, and prints the logs in inventory order', () => {
        const kits = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(
            name => `kits/${name}`
        );

        const result = runBuild(kits, {barrier: '2'});

        expect(result.stderr).toBe('');
        expect(result.status).toBe(0);
        expect(peakOverlap()).toBeGreaterThan(1);
        expect(peakOverlap()).toBeLessThanOrEqual(6);
        for (const kit of kits) {
            expect(result.stdout).toContain(`\n${kit}: npm ci\n`);
            expect(result.stdout).toContain(`\n${kit}: build\n`);
            expect(result.stdout).toContain(`\nBuilt ${kit} in `);
        }
        expect(
            result.stdout
                .split('\n')
                .filter(line => line.indexOf('---------- Kit ') === 0)
        ).toEqual(kits.map(kit => `---------- Kit ${kit} ----------`));
        expect(result.stdout).toContain('(8 kits, concurrency 6)');
    }, 30000);

    it('installs the kits workspace once and only kits with their own lockfile again', () => {
        const kits = ['kits/a', 'kits/b'];
        fs.mkdirSync(path.join(fixtureRoot, 'work/kits/b'), {recursive: true});
        fs.writeFileSync(
            path.join(fixtureRoot, 'work/kits/package.json'),
            '{"private": true, "workspaces": ["a"]}'
        );
        fs.writeFileSync(
            path.join(fixtureRoot, 'work/kits/b/package-lock.json'),
            '{}'
        );

        const result = runBuild(kits, {stepSeconds: '0.1'});

        expect(result.status).toBe(0);
        const kitSteps = lines('npm-invocations');
        expect(kitSteps.slice(0, 2)).toEqual([
            'true|run build',
            'true|ci --prefix kits --ignore-scripts',
        ]);
        expect(kitSteps.slice(2).sort()).toEqual([
            'true|ci --prefix kits/b --ignore-scripts',
            'true|run build --prefix kits/a',
            'true|run build --prefix kits/b',
        ]);
        expect(result.stdout).not.toContain('\nkits/a: npm ci\n');
        expect(result.stdout).toContain('\nkits/b: npm ci\n');
    }, 30000);

    it('builds one kit at a time when KIT_BUILD_CONCURRENCY is 1', () => {
        const kits = ['kits/a', 'kits/b', 'kits/c'];

        const result = runBuild(kits, {concurrency: '1', stepSeconds: '0.1'});

        expect(result.status).toBe(0);
        expect(peakOverlap()).toBe(1);
        const serial: string[] = [];
        for (const kit of kits) {
            for (const step of ['ci', 'build']) {
                serial.push(`start ${kit} ${step}`, `end ${kit} ${step}`);
            }
        }
        expect(lines('events')).toEqual(serial);
        expect(lines('npm-invocations')).toEqual([
            'true|run build',
            'true|ci --prefix kits/a --ignore-scripts',
            'true|run build --prefix kits/a',
            'true|ci --prefix kits/b --ignore-scripts',
            'true|run build --prefix kits/b',
            'true|ci --prefix kits/c --ignore-scripts',
            'true|run build --prefix kits/c',
        ]);
        expect(result.stdout).toContain('(3 kits, concurrency 1)');
    }, 30000);

    it('builds the other kits after a failed install and a failed build, then exits 1 naming both', () => {
        const kits = ['kits/a', 'kits/b', 'kits/c', 'kits/d'];

        const result = runBuild(kits, {
            concurrency: '2',
            failures: ['kits/b ci 3', 'kits/c build 4'],
            stepSeconds: '0.1',
        });

        expect(result.status).toBe(1);
        expect(result.stderr).toBe(
            'Error: these kits failed to build: kits/b kits/c\n'
        );
        const events = lines('events');
        expect(events).not.toContain('start kits/b build');
        // kits/d starts only once the failed kits/b has been waited for.
        expect(events.indexOf('start kits/d ci')).toBeGreaterThan(
            events.indexOf('end kits/b ci')
        );
        expect(events).toContain('end kits/c build');
        expect(events).toContain('end kits/d build');
        expect(result.stdout).toContain('\nBuilt kits/a in ');
        expect(result.stdout).toContain('\nBuilt kits/d in ');
        expect(result.stdout).toContain(
            '---------- Kit kits/b failed (exit 3) ----------'
        );
        expect(result.stdout).toContain(
            '---------- Kit kits/c failed (exit 4) ----------'
        );
        expect(result.stdout).toContain('(2 of 4 kits failed, concurrency 2)');
        expect(result.stdout).toContain('---------- Failed kit kits/b ----------');
        expect(result.stdout).toContain('---------- Failed kit kits/c ----------');
    }, 30000);

    it.each(['0', 'abc'])(
        'rejects KIT_BUILD_CONCURRENCY=%s before any work',
        concurrency => {
            const result = runBuild(['kits/a'], {concurrency});

            expect(result.status).toBe(1);
            expect(result.stderr).toBe(
                `Error: KIT_BUILD_CONCURRENCY must be a whole number from 1 to 999, not '${concurrency}'\n`
            );
            expect(result.stdout).toBe('');
            expect(lines('calls')).toEqual([]);
        },
        30000
    );

    it.each(['0', 'abc', '1000'])(
        'rejects V3_RELEASE_STOP_TIMEOUT_S=%s before any work',
        stopTimeoutSeconds => {
            const result = runBuild(['kits/a'], {stopTimeoutSeconds});

            expect(result.status).toBe(1);
            expect(result.stderr).toBe(
                `Error: V3_RELEASE_STOP_TIMEOUT_S must be a whole number from 1 to 999, not '${stopTimeoutSeconds}'\n`
            );
            expect(result.stdout).toBe('');
            expect(lines('calls')).toEqual([]);
        },
        30000
    );

    it('gracefully stops every running kit process group on SIGTERM without starting later steps', async () => {
        await withCancelledBuild(
            {},
            ({allTrackedPids, code, nestedChildPids, npmPids, stopDurationMs}) => {
                expect(typeof code).toBe('number');
                expect(code).not.toBe(0);
                if (stopDurationMs >= 5000) {
                    const groups = ['a-ci', 'b-ci'].map((name, index) => ({
                        name,
                        groupPid: npmPids[index],
                        npmTerm: lines(`npm-term/${name}`),
                        childTerm: lines(`term/${name}`),
                    }));
                    throw new Error(
                        `Expected shutdown in under 5000 ms; took ${stopDurationMs} ms. ` +
                        `Recorded SIGTERM markers: ${JSON.stringify(groups)}`
                    );
                }
                expect(lines('npm-term/a-ci')).toEqual([String(npmPids[0])]);
                expect(lines('npm-term/b-ci')).toEqual([String(npmPids[1])]);
                expect(lines('term/a-ci')).toEqual([
                    String(nestedChildPids[0]),
                ]);
                expect(lines('term/b-ci')).toEqual([
                    String(nestedChildPids[1]),
                ]);
                for (const pid of npmPids.concat(allTrackedPids)) {
                    expect(() => process.kill(pid, 0)).toThrow();
                }
                expect(lines('events').sort()).toEqual([
                    'start kits/a ci',
                    'start kits/b ci',
                ]);
                expect(
                    fs.existsSync(path.join(fixtureRoot, 'ready', 'a-build'))
                ).toBe(false);
                expect(
                    fs.existsSync(path.join(fixtureRoot, 'ready', 'b-build'))
                ).toBe(false);
                expect(
                    fs.existsSync(path.join(fixtureRoot, 'ready', 'c-ci'))
                ).toBe(false);
            }
        );
    }, 30000);

    it('escalates to SIGKILL when a kit step traps and ignores SIGTERM', async () => {
        expect(fs.readFileSync(script, 'utf8')).toContain(
            'V3_RELEASE_STOP_TIMEOUT_S=${V3_RELEASE_STOP_TIMEOUT_S:-10}'
        );

        await withCancelledBuild(
            {ignoreTerm: true, stopTimeoutSeconds: '1'},
            ({allTrackedPids, code, npmPids, stopDurationMs}) => {
                expect(typeof code).toBe('number');
                expect(code).not.toBe(0);
                expect(stopDurationMs).toBeGreaterThanOrEqual(800);
                expect(stopDurationMs).toBeLessThan(10000);
                expect(lines('npm-term/a-ci')).toEqual([]);
                expect(lines('npm-term/b-ci')).toEqual([]);
                expect(lines('term/a-ci')).toEqual([]);
                expect(lines('term/b-ci')).toEqual([]);
                for (const pid of npmPids.concat(allTrackedPids)) {
                    expect(() => process.kill(pid, 0)).toThrow();
                }
                expect(lines('events').sort()).toEqual([
                    'start kits/a ci',
                    'start kits/b ci',
                ]);
                expect(
                    fs.existsSync(path.join(fixtureRoot, 'ready', 'a-build'))
                ).toBe(false);
                expect(
                    fs.existsSync(path.join(fixtureRoot, 'ready', 'b-build'))
                ).toBe(false);
                expect(
                    fs.existsSync(path.join(fixtureRoot, 'ready', 'c-ci'))
                ).toBe(false);
            }
        );
    }, 30000);

    it('falls back to stopping each direct kit step PID when setsid is absent from PATH', async () => {
        await withCancelledBuild(
            {withoutSetsid: true},
            ({code, env, npmPids, stopDurationMs}) => {
                expect(
                    spawnSync('sh', ['-c', 'command -v setsid'], {env}).status
                ).not.toBe(0);
                expect(typeof code).toBe('number');
                expect(code).not.toBe(0);
                expect(stopDurationMs).toBeLessThan(5000);
                expect(lines('npm-term/a-ci')).toEqual([String(npmPids[0])]);
                expect(lines('npm-term/b-ci')).toEqual([String(npmPids[1])]);
                for (const pid of npmPids) {
                    expect(() => process.kill(pid, 0)).toThrow();
                }
                expect(lines('events').sort()).toEqual([
                    'start kits/a ci',
                    'start kits/b ci',
                ]);
                expect(
                    fs.existsSync(path.join(fixtureRoot, 'ready', 'a-build'))
                ).toBe(false);
                expect(
                    fs.existsSync(path.join(fixtureRoot, 'ready', 'b-build'))
                ).toBe(false);
                expect(
                    fs.existsSync(path.join(fixtureRoot, 'ready', 'c-ci'))
                ).toBe(false);
            }
        );

        await withCancelledBuild(
            {
                ignoreTerm: true,
                stopTimeoutSeconds: '1',
                withoutSetsid: true,
            },
            ({code, env, npmPids, stopDurationMs}) => {
                expect(
                    spawnSync('sh', ['-c', 'command -v setsid'], {env}).status
                ).not.toBe(0);
                expect(typeof code).toBe('number');
                expect(code).not.toBe(0);
                expect(stopDurationMs).toBeGreaterThanOrEqual(800);
                expect(stopDurationMs).toBeLessThan(10000);
                expect(lines('npm-term/a-ci')).toEqual([]);
                expect(lines('npm-term/b-ci')).toEqual([]);
                for (const pid of npmPids) {
                    expect(() => process.kill(pid, 0)).toThrow();
                }
                expect(lines('events').sort()).toEqual([
                    'start kits/a ci',
                    'start kits/b ci',
                ]);
                expect(
                    fs.existsSync(path.join(fixtureRoot, 'ready', 'a-build'))
                ).toBe(false);
                expect(
                    fs.existsSync(path.join(fixtureRoot, 'ready', 'b-build'))
                ).toBe(false);
                expect(
                    fs.existsSync(path.join(fixtureRoot, 'ready', 'c-ci'))
                ).toBe(false);
            }
        );
    }, 30000);

    it('falls back to signalling the direct kit step PID when setsid is present but group kill fails', async () => {
        await withCancelledBuild(
            {noProcessGroupSetsid: true},
            ({code, env, npmPids, stopDurationMs}) => {
                expect(
                    spawnSync('sh', ['-c', 'command -v setsid'], {env}).status
                ).toBe(0);
                expect(typeof code).toBe('number');
                expect(code).not.toBe(0);
                expect(stopDurationMs).toBeLessThan(5000);
                expect(lines('npm-term/a-ci')).toEqual([String(npmPids[0])]);
                expect(lines('npm-term/b-ci')).toEqual([String(npmPids[1])]);
                for (const pid of npmPids) {
                    expect(() => process.kill(pid, 0)).toThrow();
                }
                expect(lines('events').sort()).toEqual([
                    'start kits/a ci',
                    'start kits/b ci',
                ]);
                expect(
                    fs.existsSync(path.join(fixtureRoot, 'ready', 'a-build'))
                ).toBe(false);
                expect(
                    fs.existsSync(path.join(fixtureRoot, 'ready', 'b-build'))
                ).toBe(false);
                expect(
                    fs.existsSync(path.join(fixtureRoot, 'ready', 'c-ci'))
                ).toBe(false);
            }
        );

        await withCancelledBuild(
            {
                ignoreTerm: true,
                noProcessGroupSetsid: true,
                stopTimeoutSeconds: '1',
            },
            ({code, env, npmPids, stopDurationMs}) => {
                expect(
                    spawnSync('sh', ['-c', 'command -v setsid'], {env}).status
                ).toBe(0);
                expect(typeof code).toBe('number');
                expect(code).not.toBe(0);
                expect(stopDurationMs).toBeGreaterThanOrEqual(800);
                expect(stopDurationMs).toBeLessThan(10000);
                expect(lines('npm-term/a-ci')).toEqual([]);
                expect(lines('npm-term/b-ci')).toEqual([]);
                for (const pid of npmPids) {
                    expect(() => process.kill(pid, 0)).toThrow();
                }
                expect(lines('events').sort()).toEqual([
                    'start kits/a ci',
                    'start kits/b ci',
                ]);
                expect(
                    fs.existsSync(path.join(fixtureRoot, 'ready', 'a-build'))
                ).toBe(false);
                expect(
                    fs.existsSync(path.join(fixtureRoot, 'ready', 'b-build'))
                ).toBe(false);
                expect(
                    fs.existsSync(path.join(fixtureRoot, 'ready', 'c-ci'))
                ).toBe(false);
            }
        );
    }, 30000);

    it('escalates to SIGKILL by the wall-clock deadline even when 50ms poll ticks overrun under load', async () => {
        await withCancelledBuild(
            {
                ignoreTerm: true,
                slowPollSleepMs: 250,
                stopTimeoutSeconds: '1',
            },
            ({allTrackedPids, code, npmPids, stopDurationMs}) => {
                expect(typeof code).toBe('number');
                expect(code).not.toBe(0);
                expect(stopDurationMs).toBeGreaterThanOrEqual(800);
                expect(stopDurationMs).toBeLessThan(3500);
                expect(lines('npm-term/a-ci')).toEqual([]);
                expect(lines('npm-term/b-ci')).toEqual([]);
                expect(lines('term/a-ci')).toEqual([]);
                expect(lines('term/b-ci')).toEqual([]);
                for (const pid of npmPids.concat(allTrackedPids)) {
                    expect(() => process.kill(pid, 0)).toThrow();
                }
                expect(lines('events').sort()).toEqual([
                    'start kits/a ci',
                    'start kits/b ci',
                ]);
                expect(
                    fs.existsSync(path.join(fixtureRoot, 'ready', 'a-build'))
                ).toBe(false);
                expect(
                    fs.existsSync(path.join(fixtureRoot, 'ready', 'b-build'))
                ).toBe(false);
                expect(
                    fs.existsSync(path.join(fixtureRoot, 'ready', 'c-ci'))
                ).toBe(false);
            }
        );
    }, 30000);

    it('stops every running kit process group on SIGHUP without starting later steps', async () => {
        expect(fs.readFileSync(script, 'utf8')).toContain(
            'trap stop_kit_step 1 15'
        );

        await withCancelledBuild(
            {signal: 'SIGHUP'},
            ({allTrackedPids, code, nestedChildPids, npmPids, stopDurationMs}) => {
                expect(typeof code).toBe('number');
                expect(code).not.toBe(0);
                expect(stopDurationMs).toBeLessThan(5000);
                expect(lines('npm-term/a-ci')).toEqual([String(npmPids[0])]);
                expect(lines('npm-term/b-ci')).toEqual([String(npmPids[1])]);
                expect(lines('term/a-ci')).toEqual([
                    String(nestedChildPids[0]),
                ]);
                expect(lines('term/b-ci')).toEqual([
                    String(nestedChildPids[1]),
                ]);
                for (const pid of npmPids.concat(allTrackedPids)) {
                    expect(() => process.kill(pid, 0)).toThrow();
                }
                expect(lines('events').sort()).toEqual([
                    'start kits/a ci',
                    'start kits/b ci',
                ]);
                expect(
                    fs.existsSync(path.join(fixtureRoot, 'ready', 'a-build'))
                ).toBe(false);
                expect(
                    fs.existsSync(path.join(fixtureRoot, 'ready', 'b-build'))
                ).toBe(false);
                expect(
                    fs.existsSync(path.join(fixtureRoot, 'ready', 'c-ci'))
                ).toBe(false);
            }
        );
    }, 30000);

    it('tears down setsid kit process groups via the parent watchdog when the main script is SIGKILLed', async () => {
        await withCancelledBuild(
            {signal: 'SIGKILL'},
            async ({allTrackedPids, nestedChildPids, npmPids}) => {
                const deadline = Date.now() + 5000;
                const tracked = npmPids.concat(nestedChildPids, allTrackedPids);
                while (
                    tracked.some(pid => isPidAlive(pid)) &&
                    Date.now() < deadline
                ) {
                    await new Promise(resolve => setTimeout(resolve, 50));
                }
                for (const pid of tracked) {
                    expect(() => process.kill(pid, 0)).toThrow();
                }
            }
        );
    }, 30000);

    it('does not signal the sibling kit when cancelled between STEP_ACTIVE=true and the first step fork', async () => {
        const scriptSource = fs.readFileSync(script, 'utf8');
        expect(scriptSource).toContain('LAST_STEP_PID=${!:-}');
        const preForkScript = path.join(
            fixtureRoot,
            'build-v3-release-pre-fork.sh'
        );
        const stepActiveHook = [
            '    STEP_ACTIVE=true',
            '    if [ "${1:-}" = npm ] && [ "${2:-}" = ci ] && [ "${4:-}" = "kits/b" ]; then',
            '        trap \'rm -f "$STUB_DIR/ready/b-pre-fork"\' 0',
            '        : > "$STUB_DIR/ready/b-pre-fork"',
            '        while [ ! -f "$STUB_DIR/release-b-pre-fork" ]; do',
            '            sleep 0.05',
            '        done',
            '    fi',
            '',
        ].join('\n');
        const kitLoopHook = [
            '    RUNNING_PIDS="$RUNNING_PIDS $!"',
            '    if [ "$KIT_PATH" = "kits/b" ]; then',
            '        printf \'%s\\n\' "$!" > "$STUB_DIR/ready/b-subshell-pid.tmp"',
            '        mv "$STUB_DIR/ready/b-subshell-pid.tmp" "$STUB_DIR/ready/b-subshell-pid"',
            '    fi',
            '',
        ].join('\n');
        const instrumentedSource = scriptSource
            .replace('    STEP_ACTIVE=true\n', () => stepActiveHook)
            .replace(
                '    RUNNING_PIDS="$RUNNING_PIDS $!"\n',
                () => kitLoopHook
            );
        expect(instrumentedSource).toContain(stepActiveHook);
        expect(instrumentedSource).toContain(kitLoopHook);
        fs.writeFileSync(preForkScript, instrumentedSource, {mode: 0o755});

        const kits = ['kits/a', 'kits/b'];
        fs.writeFileSync(
            path.join(fixtureRoot, 'inventory'),
            kits.map(kit => `${kit}\n`).join('')
        );
        fs.writeFileSync(path.join(fixtureRoot, 'failures'), '');
        const env: NodeJS.ProcessEnv = {
            ...process.env,
            PATH: `${path.join(fixtureRoot, 'bin')}${path.delimiter}${
                process.env.PATH
            }`,
            STUB_DIR: fixtureRoot,
            STUB_SLEEP: '30',
            KIT_BUILD_CONCURRENCY: '2',
            V3_RELEASE_STOP_TIMEOUT_S: '1',
        };
        delete env.GITHUB_ACTIONS;
        delete env.STUB_BARRIER;
        delete env.STUB_IGNORE_TERM;

        const child = spawn('sh', [preForkScript, '3.1.0'], {
            cwd: path.join(fixtureRoot, 'work'),
            env,
            stdio: 'ignore',
        });
        let exited = false;
        const exitPromise = new Promise<{
            code: number | null;
            signal: NodeJS.Signals | null;
        }>((resolve, reject) => {
            child.on('error', reject);
            child.on('close', (code, signal) => {
                exited = true;
                resolve({code, signal});
            });
        });

        try {
            const readyFiles = [
                path.join(fixtureRoot, 'ready', 'a-ci'),
                path.join(fixtureRoot, 'ready', 'b-pre-fork'),
                path.join(fixtureRoot, 'ready', 'b-subshell-pid'),
            ];
            const waitDeadline = Date.now() + 10000;
            while (
                !readyFiles.every(file => fs.existsSync(file)) &&
                Date.now() < waitDeadline
            ) {
                await new Promise(resolve => setTimeout(resolve, 20));
            }
            expect(readyFiles.every(file => fs.existsSync(file))).toBe(true);

            const kitANpmPid = Number(
                (lines(path.join('npm-pid', 'a-ci'))[0] || '').trim()
            );
            const kitBPid = Number(
                (lines(path.join('ready', 'b-subshell-pid'))[0] || '').trim()
            );
            expect(kitANpmPid).toBeGreaterThan(0);
            expect(kitBPid).toBeGreaterThan(0);
            if (child.pid) {
                expect(kitBPid).not.toBe(child.pid);
            }

            process.kill(kitBPid, 'SIGTERM');
            const kitBExitDeadline = Date.now() + 2000;
            let kitBAlive = true;
            while (kitBAlive && Date.now() < kitBExitDeadline) {
                const preForkFile = readyFiles[1];
                if (fs.existsSync(preForkFile)) {
                    await new Promise(resolve => setTimeout(resolve, 20));
                } else {
                    kitBAlive = false;
                }
            }
            expect(kitBAlive).toBe(false);
            expect(() => process.kill(kitANpmPid, 0)).not.toThrow();
            expect(lines('npm-term/a-ci')).toEqual([]);
            expect(
                fs.existsSync(path.join(fixtureRoot, 'ready', 'b-ci'))
            ).toBe(false);
        } finally {
            fs.writeFileSync(
                path.join(fixtureRoot, 'release-b-pre-fork'),
                '1\n'
            );
            if (!exited) {
                child.kill('SIGTERM');
            }
            await exitPromise.catch(() => undefined);
        }
    }, 30000);

    it('stops a kit step without deadlocking when the parent watchdog ignores SIGTERM', async () => {
        const scriptSource = fs.readFileSync(script, 'utf8');
        const watchdogMarker = '            MAIN_PID=$1\n';
        expect(scriptSource).toContain(watchdogMarker);
        const instrumentedScript = path.join(
            fixtureRoot,
            'build-v3-release-ignore-watchdog-term.sh'
        );
        fs.writeFileSync(
            instrumentedScript,
            scriptSource.replace(
                watchdogMarker,
                '            trap "" TERM\n            MAIN_PID=$1\n'
            ),
            {mode: 0o755}
        );

        await withCancelledBuild(
            {
                ignoreTerm: true,
                scriptPath: instrumentedScript,
                stopTimeoutSeconds: '1',
            },
            ({allTrackedPids, code, npmPids, stopDurationMs}) => {
                expect(typeof code).toBe('number');
                expect(code).not.toBe(0);
                expect(stopDurationMs).toBeGreaterThanOrEqual(800);
                expect(stopDurationMs).toBeLessThan(10000);
                for (const pid of npmPids.concat(allTrackedPids)) {
                    expect(() => process.kill(pid, 0)).toThrow();
                }
            }
        );
    }, 30000);
});
