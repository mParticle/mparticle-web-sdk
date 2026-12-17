import * as fs from 'fs';
import * as path from 'path';

const yaml = require('js-yaml');

// The required check on pull requests to main. It checks the bundles only on
// a same-repository release branch, which no workflow here creates any more.

const REPO_ROOT = path.join(__dirname, '../..');
const CHECK_PATH = '.github/workflows/v3-release-dist-check.yml';
const PINNED_USES = /^[\w.-]+\/[\w.-]+@[0-9a-f]{40}$/;

function read(workflowPath: string): string {
    return fs.readFileSync(path.join(REPO_ROOT, workflowPath), 'utf8');
}

function load(workflowPath: string): any {
    return yaml.load(read(workflowPath));
}

const CHECK = load(CHECK_PATH);
const CHECK_JOB = CHECK.jobs['dist-matches-version'];

function steps(job: any): any[] {
    return job.steps;
}

function step(job: any, name: string): any {
    const found = steps(job).find((candidate: any) => candidate.name === name);
    expect(found).toBeDefined();
    return found;
}

function runText(job: any): string {
    return steps(job)
        .map((candidate: any) => candidate.run || '')
        .join('\n');
}

describe('V3 release bundle check', () => {
    it('runs on every pull request to main', () => {
        expect(CHECK.on).toEqual({ pull_request: { branches: ['main'] } });
    });

    it('keeps a stable check name and never reports as skipped', () => {
        expect(Object.keys(CHECK.jobs)).toEqual(['dist-matches-version']);
        expect(CHECK_JOB.name).toBe('V3 release bundles match version');
        expect(CHECK_JOB.if).toBeUndefined();
        expect(step(CHECK_JOB, 'Find the release branch').if).toBeUndefined();
    });

    it('checks only the same-repository Release Please branch', () => {
        const scope = step(CHECK_JOB, 'Find the release branch');

        expect(scope.run).toContain(
            'release-please--branches--main|release-please--branches--main--components--*)'
        );
        expect(scope.run).toContain(
            'if [ "$HEAD_REPOSITORY" = "$BASE_REPOSITORY" ]; then'
        );
    });

    it('builds the pull request merge ref read-only and fails on any difference', () => {
        const checkout = step(CHECK_JOB, 'Checkout the pull request merge ref');
        const compare = step(
            CHECK_JOB,
            'Compare the build with the committed bundles'
        );

        expect(checkout.with).toEqual({
            'persist-credentials': false,
        });
        expect(CHECK.permissions).toEqual({});
        expect(CHECK_JOB.permissions).toEqual({ contents: 'read' });
        expect(runText(CHECK_JOB)).toContain(
            'sh ./scripts/build-v3-release.sh "$VERSION"'
        );
        expect(compare.run).toContain(
            'CHANGED="$(git status --porcelain --untracked-files=no)"'
        );
        expect(compare.run.indexOf('git add -A -- kits')).toBeGreaterThan(-1);
        expect(compare.run.indexOf('git add -A -- kits')).toBeLessThan(
            compare.run.indexOf('CHANGED=')
        );
        expect(compare.run).toContain(
            'update the release branch from main before rebuilding'
        );
        expect(compare.run).not.toContain('git commit');
        expect(compare.run).not.toContain('git push');
    });

    it('pins every action to a commit SHA', () => {
        for (const candidate of steps(CHECK_JOB)) {
            if (candidate.uses) {
                expect(candidate.uses).toMatch(PINNED_USES);
            }
        }
    });

    it('passes values to shell steps through env only', () => {
        expect(runText(CHECK_JOB)).not.toContain('${{');
    });
});
