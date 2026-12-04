import * as fs from 'fs';
import * as path from 'path';

const {
    kitsWorkspaceMembers,
    loadReleaseInventory,
} = require('../../scripts/prepare-kit-release');
const releaseConfig = require('../../release.config.js');

const repositoryRoot = path.join(__dirname, '../..');

interface ExtraFile {
    type: string;
    path: string;
    jsonpath: string;
}

function readJson(relativePath: string) {
    return JSON.parse(
        fs.readFileSync(path.join(repositoryRoot, relativePath), 'utf8')
    );
}

const config = readJson('release-please-config.json');
const manifest = readJson('.release-please-manifest.json');
const extraFiles: ExtraFile[] = config.packages['.']['extra-files'];

function serialize(entry: ExtraFile) {
    return `${entry.type} ${entry.path} ${entry.jsonpath}`;
}

function expectedExtraFiles(): string[] {
    const expected: string[] = [];
    const workspaceMembers: Set<string> = kitsWorkspaceMembers();
    for (const manifestPath of loadReleaseInventory().manifestPaths) {
        expected.push(`json ${manifestPath}/package.json $.version`);
        if (workspaceMembers.has(manifestPath)) {
            expected.push(
                `json kits/package-lock.json $.packages['${manifestPath.slice(
                    'kits/'.length
                )}'].version`
            );
        }
        if (
            fs.existsSync(
                path.join(repositoryRoot, manifestPath, 'package-lock.json')
            )
        ) {
            expected.push(`json ${manifestPath}/package-lock.json $.version`);
            expected.push(
                `json ${manifestPath}/package-lock.json $.packages[''].version`
            );
        }
    }
    return expected.sort();
}

describe('Release Please config', () => {
    it('versions exactly the kit manifests and lockfiles in the release inventory', () => {
        const configured = extraFiles.map(serialize).sort();

        expect(new Set(configured).size).toBe(configured.length);
        expect(configured).toEqual(expectedExtraFiles());
    });

    it('leaves the root package.json and package-lock.json to the node strategy', () => {
        const paths = extraFiles.map(entry => entry.path);

        expect(config['release-type']).toBe('node');
        expect(paths).not.toContain('package.json');
        expect(paths).not.toContain('package-lock.json');
    });

    it('points every extra file at a version string that exists', () => {
        for (const entry of extraFiles) {
            const json = readJson(entry.path);
            const packageKey = /^\$\.packages\['([^']*)'\]\.version$/.exec(
                entry.jsonpath
            );
            const value =
                entry.jsonpath === '$.version'
                    ? json.version
                    : packageKey && json.packages
                    ? json.packages[packageKey[1]]?.version
                    : undefined;

            expect(typeof value).toBe('string');
        }
    });

    it('creates v-prefixed tags without a component, matching semantic-release', () => {
        expect(releaseConfig.tagFormat).toBe('v${version}');
        expect(config['include-v-in-tag']).toBe(true);
        expect(config['include-component-in-tag']).toBe(false);
    });

    it('publishes the GitHub Release, and with it the tag, when the release PR merges', () => {
        // A published release creates its tag, so no draft and no forced tag.
        for (const settings of [config, config.packages['.']]) {
            expect(settings).not.toHaveProperty('draft');
            expect(settings).not.toHaveProperty('force-tag-creation');
            expect(settings).not.toHaveProperty('skip-github-release');
            expect(settings).not.toHaveProperty('prerelease');
        }
    });

    it('rewrites the release PR from main on every push to main', () => {
        // Without always-update, Release Please leaves the release PR alone
        // when its notes do not change (a hidden build: commit, for one).
        // Its bundles were then built from older source than main holds.
        // Rewriting the PR from main's tip makes v3-release-please-dist.yml
        // rebuild them and V3 release bundles match version check them again.
        expect(config['always-update']).toBe(true);
        expect(config.packages['.']).not.toHaveProperty('always-update');
    });

    it('keeps every semantic-release releasable type visible except build', () => {
        const sections: Array<{
            type: string;
            section: string;
            hidden?: boolean;
        }> = config['changelog-sections'];
        const visibleTypes = sections
            .filter(section => !section.hidden)
            .map(section => section.type);
        const releaseRules: Array<{ type: string }> =
            releaseConfig.plugins.find(
                plugin =>
                    Array.isArray(plugin) &&
                    plugin[0] === '@semantic-release/commit-analyzer'
            )[1].releaseRules;

        for (const { type } of releaseRules) {
            if (type === 'build') {
                expect(visibleTypes).not.toContain(type);
            } else {
                expect(visibleTypes).toContain(type);
            }
        }
        expect(sections.find(section => section.type === 'build')).toEqual({
            type: 'build',
            section: 'Build System',
            hidden: true,
        });
    });

    it('groups commit types into the agreed changelog sections', () => {
        expect(config['changelog-sections']).toEqual([
            { type: 'feat', section: 'Features' },
            { type: 'fix', section: 'Bug Fixes' },
            { type: 'perf', section: 'Performance Improvements' },
            { type: 'revert', section: 'Reverts' },
            { type: 'chore', section: 'Miscellaneous' },
            { type: 'ci', section: 'Miscellaneous' },
            { type: 'docs', section: 'Miscellaneous' },
            { type: 'test', section: 'Miscellaneous' },
            { type: 'refactor', section: 'Miscellaneous' },
            { type: 'style', section: 'Miscellaneous' },
            { type: 'build', section: 'Build System', hidden: true },
        ]);
    });

    it('tracks a single root package at a stable version', () => {
        expect(Object.keys(manifest)).toEqual(['.']);
        expect(manifest['.']).toMatch(/^\d+\.\d+\.\d+$/);
    });
});
