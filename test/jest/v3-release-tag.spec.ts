import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

const yaml = require('js-yaml');

const REPO_ROOT = path.join(__dirname, '../..');
const WORKFLOW = yaml.load(
    fs.readFileSync(
        path.join(REPO_ROOT, '.github/workflows/v3-release-tag.yml'),
        'utf8'
    )
);
const CHECK_JOB = WORKFLOW.jobs['check-version'];
const TAG_JOB = WORKFLOW.jobs.tag;
const DISPATCH_JOB = WORKFLOW.jobs['dispatch-step-1'];
const RELEASE_JOB = WORKFLOW.jobs['github-release'];

const RELEASE_SHA = 'a'.repeat(40);
const OTHER_SHA = 'b'.repeat(40);
const TAG_OBJECT_SHA = 'c'.repeat(40);

function step(job: any, name: string) {
    const found = job.steps.find((candidate: any) => candidate.name === name);
    expect(found).toBeDefined();
    return found;
}

// Runs a step's script in a scratch folder with a fake gh. The fake answers
// each read with the already-filtered reply the real --jq would print, and
// answers a tag lookup made after a create attempt with the REF_AFTER state.
function runStep(
    script: string,
    env: Record<string, string>,
    files: Record<string, string> = {}
) {
    const root = fs.realpathSync(
        fs.mkdtempSync(path.join(os.tmpdir(), 'mparticle-v3-tag-'))
    );
    const bin = path.join(root, 'bin');
    const calls = path.join(root, 'gh-calls.txt');
    const output = path.join(root, 'output.txt');
    const summary = path.join(root, 'summary.md');
    fs.mkdirSync(bin);
    for (const [name, content] of Object.entries(files)) {
        fs.writeFileSync(path.join(root, name), content);
    }
    fs.writeFileSync(
        path.join(bin, 'gh'),
        `#!/bin/sh
printf '%s|%s|%s\\n' "\${GH_TOKEN:-}" "\${GH_REPO:-}" "$*" >> '${calls}'
case "$*" in
    *'/environments/'*) printf '%s\\n' "\${FAKE_RULES:-}" ;;
    *'/git/matching-refs/'*)
        [ -z "\${FAKE_LOOKUP_STATUS:-}" ] || exit "\${FAKE_LOOKUP_STATUS}"
        if grep -q -- '--method POST' '${calls}'; then
            state="\${FAKE_REF_AFTER:-}"
        else
            state="\${FAKE_REF:-}"
        fi
        [ -z "$state" ] || printf '%s\\n' "$state"
        ;;
    *'/git/tags/'*) printf '%s\\n' "\${FAKE_TAG_TARGET:-}" ;;
    *'/releases/latest'*)
        [ -z "\${FAKE_LATEST_STATUS:-}" ] || exit "\${FAKE_LATEST_STATUS}"
        printf '%s\\n' "\${FAKE_LATEST:-v3.43.0}"
        ;;
    'release view '*) exit "\${FAKE_RELEASE_VIEW_STATUS:-1}" ;;
    'release create '*) exit "\${FAKE_RELEASE_CREATE_STATUS:-0}" ;;
    *'--method POST'*) exit "\${FAKE_POST_STATUS:-0}" ;;
esac
`,
        { mode: 0o755 }
    );
    try {
        const result = spawnSync(
            'bash',
            ['--noprofile', '--norc', '-eo', 'pipefail', '-c', script],
            {
                cwd: root,
                encoding: 'utf8',
                env: {
                    ...process.env,
                    PATH: `${bin}:${process.env.PATH}`,
                    GH_TOKEN: 'ghs_builtin_token',
                    GH_REPO: 'mParticle/mparticle-web-sdk',
                    GITHUB_OUTPUT: output,
                    GITHUB_STEP_SUMMARY: summary,
                    RUNNER_TEMP: root,
                    ...env,
                },
            }
        );
        const readLines = (file: string) =>
            fs.existsSync(file)
                ? fs.readFileSync(file, 'utf8').trim().split('\n')
                : [];
        return {
            status: result.status,
            log: `${result.stdout}${result.stderr}`,
            calls: readLines(calls).map(line =>
                line
                    .split('|')
                    .slice(2)
                    .join('|')
            ),
            tokens: readLines(calls).map(line =>
                line
                    .split('|')
                    .slice(0, 2)
                    .join('|')
            ),
            output: readLines(output),
            summary: fs.existsSync(summary)
                ? fs.readFileSync(summary, 'utf8')
                : '',
            notes: fs.existsSync(path.join(root, 'release-notes.md'))
                ? fs.readFileSync(path.join(root, 'release-notes.md'), 'utf8')
                : '',
        };
    } finally {
        fs.rmSync(root, { force: true, recursive: true });
    }
}

function packageJson(version: string) {
    return JSON.stringify({ name: '@mparticle/web-sdk', version });
}

describe('V3 Release - Tag and Dispatch Step 1', () => {
    it('runs on a push to main that changes VERSION, with no concurrency group that could cancel a pending release', () => {
        expect(WORKFLOW.on).toEqual({
            push: { branches: ['main'], paths: ['VERSION'] },
        });
        expect(WORKFLOW.concurrency).toBeUndefined();
        for (const job of [CHECK_JOB, TAG_JOB, RELEASE_JOB, DISPATCH_JOB]) {
            expect(job.concurrency).toBeUndefined();
        }
    });

    it('grants each job only what it needs and waits for approval before tagging', () => {
        expect(WORKFLOW.permissions).toEqual({});
        expect(CHECK_JOB.permissions).toEqual({ contents: 'read' });
        expect(TAG_JOB.permissions).toEqual({
            actions: 'read',
            contents: 'write',
        });
        expect(DISPATCH_JOB.permissions).toEqual({ actions: 'write' });
        expect(RELEASE_JOB.permissions).toEqual({ contents: 'write' });

        expect(CHECK_JOB.environment).toBeUndefined();
        expect(TAG_JOB.environment).toBe('v3-release-tag');
        expect(DISPATCH_JOB.environment).toBeUndefined();
        expect(RELEASE_JOB.environment).toBeUndefined();
        expect(RELEASE_JOB.needs).toEqual(['check-version', 'tag']);
        expect(TAG_JOB.needs).toBe('check-version');
        expect(DISPATCH_JOB.needs).toEqual(['check-version', 'tag']);
        expect(
            step(TAG_JOB, 'Confirm the environment requires a reviewer').env
                .ENVIRONMENT
        ).toBe(TAG_JOB.environment);

        for (const job of Object.values(WORKFLOW.jobs) as any[]) {
            expect(job.if).toBe("${{ github.repository_owner == 'mParticle' }}");
            for (const jobStep of job.steps) {
                expect(jobStep.run || '').not.toContain('${{');
                if (jobStep.uses) {
                    expect(jobStep.uses).toMatch(/@[0-9a-f]{40}$/);
                    expect(jobStep.with['persist-credentials']).toBe(false);
                }
            }
        }
        expect(CHECK_JOB.steps[0].with.ref).toBe('${{ github.sha }}');
        expect(RELEASE_JOB.steps[0].with.ref).toBe('${{ github.sha }}');
    });

    describe('Read VERSION and package.json', () => {
        const versionStep = step(CHECK_JOB, 'Read VERSION and package.json');

        it('reads the switch from the repository variable', () => {
            expect(versionStep.env).toEqual({
                RELEASE_PLEASE_ENABLED: '${{ vars.V3_RELEASE_PLEASE_ENABLED }}',
            });
        });

        it('outputs the tag for a stable 3.X.Y version that package.json matches', () => {
            for (const version of ['3.0.0', '3.43.1', '3.100.20']) {
                const run = runStep(
                    versionStep.run,
                    { RELEASE_PLEASE_ENABLED: 'true' },
                    {
                        VERSION: `${version}\n`,
                        'package.json': packageJson(version),
                    }
                );
                expect(run.status).toBe(0);
                expect(run.output).toEqual([`tag=v${version}`]);
            }
        });

        it('refuses a VERSION that is not one stable 3.X.Y version', () => {
            for (const version of [
                '',
                '3.43.1-rc.1',
                'v3.43.1',
                '3.043.1',
                '3.43',
                '4.0.0',
                '2.30.0',
                '3.43.1\r',
                '3.43.1\n3.43.2',
                ' 3.43.1',
            ]) {
                const run = runStep(
                    versionStep.run,
                    { RELEASE_PLEASE_ENABLED: 'true' },
                    {
                        VERSION: `${version}\n`,
                        'package.json': packageJson(version),
                    }
                );
                expect(run.status).toBe(1);
                expect(run.output).toEqual([]);
            }
        });

        it('refuses a VERSION file with blank lines after the version', () => {
            const run = runStep(
                versionStep.run,
                { RELEASE_PLEASE_ENABLED: 'true' },
                {
                    VERSION: '3.43.1\n\n',
                    'package.json': packageJson('3.43.1'),
                }
            );
            expect(run.status).toBe(1);
            expect(run.output).toEqual([]);
        });

        it('refuses when package.json holds another version', () => {
            const run = runStep(
                versionStep.run,
                { RELEASE_PLEASE_ENABLED: 'true' },
                { VERSION: '3.43.1\n', 'package.json': packageJson('3.43.0') }
            );
            expect(run.status).toBe(1);
            expect(run.log).toContain(
                'package.json version 3.43.0 does not match VERSION 3.43.1'
            );
            expect(run.output).toEqual([]);
        });

        it('refuses unless V3_RELEASE_PLEASE_ENABLED is true', () => {
            for (const enabled of ['', 'false', 'TRUE', '1']) {
                const run = runStep(
                    versionStep.run,
                    { RELEASE_PLEASE_ENABLED: enabled },
                    {
                        VERSION: '3.43.1\n',
                        'package.json': packageJson('3.43.1'),
                    }
                );
                expect(run.status).toBe(1);
                expect(run.output).toEqual([]);
            }
        });
    });

    describe('Confirm the environment requires a reviewer', () => {
        const reviewerStep = step(
            TAG_JOB,
            'Confirm the environment requires a reviewer'
        );
        const env = { ENVIRONMENT: 'v3-release-tag' };

        it('passes when the environment requires a reviewer', () => {
            for (const rules of [
                'required_reviewers',
                'branch_policy,required_reviewers',
                'wait_timer,required_reviewers,branch_policy',
            ]) {
                const run = runStep(reviewerStep.run, {
                    ...env,
                    FAKE_RULES: rules,
                });
                expect(run.status).toBe(0);
                expect(run.calls).toEqual([
                    'api repos/mParticle/mparticle-web-sdk/environments/v3-release-tag --jq [.protection_rules[]?.type] | join(",")',
                ]);
            }
        });

        it('fails when it does not', () => {
            for (const rules of ['', 'branch_policy', 'wait_timer']) {
                const run = runStep(reviewerStep.run, {
                    ...env,
                    FAKE_RULES: rules,
                });
                expect(run.status).toBe(1);
                expect(run.log).toContain(
                    'The v3-release-tag environment must require a reviewer'
                );
            }
        });
    });

    describe('Create the release tag', () => {
        const tagStep = step(TAG_JOB, 'Create the release tag');
        const env = {
            RELEASE_PLEASE_ENABLED: 'true',
            TAG_NAME: 'v3.43.1',
            RELEASE_SHA,
        };
        const lookup =
            'api repos/mParticle/mparticle-web-sdk/git/matching-refs/tags/v3.43.1 --jq .[] | select(.ref == "refs/tags/v3.43.1") | "\\(.object.type) \\(.object.sha)"';
        const create = `api --method POST repos/mParticle/mparticle-web-sdk/git/refs -f ref=refs/tags/v3.43.1 -f sha=${RELEASE_SHA}`;

        it('takes the tag from the check job and the commit from the push', () => {
            expect(tagStep.env).toEqual({
                GH_TOKEN: '${{ github.token }}',
                GH_REPO: '${{ github.repository }}',
                RELEASE_PLEASE_ENABLED: '${{ vars.V3_RELEASE_PLEASE_ENABLED }}',
                TAG_NAME: '${{ needs.check-version.outputs.tag }}',
                RELEASE_SHA: '${{ github.sha }}',
            });
        });

        it('refuses unless V3_RELEASE_PLEASE_ENABLED is still true when the run is approved', () => {
            for (const enabled of ['', 'false', 'TRUE']) {
                const run = runStep(tagStep.run, {
                    ...env,
                    RELEASE_PLEASE_ENABLED: enabled,
                });
                expect(run.status).toBe(1);
                expect(run.calls).toEqual([]);
            }
        });

        it('creates the tag on the pushed commit when there is none', () => {
            const run = runStep(tagStep.run, env);
            expect(run.status).toBe(0);
            expect(run.calls).toEqual([lookup, create]);
            expect(run.log).toContain(`Created v3.43.1 on ${RELEASE_SHA}`);
        });

        it('does nothing when the tag already points to the pushed commit', () => {
            const run = runStep(tagStep.run, {
                ...env,
                FAKE_REF: `commit ${RELEASE_SHA}`,
            });
            expect(run.status).toBe(0);
            expect(run.calls).toEqual([lookup]);

            const annotated = runStep(tagStep.run, {
                ...env,
                FAKE_REF: `tag ${TAG_OBJECT_SHA}`,
                FAKE_TAG_TARGET: RELEASE_SHA,
            });
            expect(annotated.status).toBe(0);
            expect(annotated.calls).toEqual([
                lookup,
                `api repos/mParticle/mparticle-web-sdk/git/tags/${TAG_OBJECT_SHA} --jq select(.object.type == "commit") | .object.sha`,
            ]);
        });

        it('refuses when the tag points to another commit', () => {
            const run = runStep(tagStep.run, {
                ...env,
                FAKE_REF: `commit ${OTHER_SHA}`,
            });
            expect(run.status).toBe(1);
            expect(run.calls).toEqual([lookup]);
            expect(run.log).toContain(
                `v3.43.1 already points to ${OTHER_SHA}, not to this commit ${RELEASE_SHA}`
            );

            const annotated = runStep(tagStep.run, {
                ...env,
                FAKE_REF: `tag ${TAG_OBJECT_SHA}`,
                FAKE_TAG_TARGET: OTHER_SHA,
            });
            expect(annotated.status).toBe(1);
            expect(annotated.calls).not.toContain(create);
        });

        it('accepts a failed create reply only when the tag landed on the pushed commit', () => {
            const landed = runStep(tagStep.run, {
                ...env,
                FAKE_POST_STATUS: '1',
                FAKE_REF_AFTER: `commit ${RELEASE_SHA}`,
            });
            expect(landed.status).toBe(0);
            expect(landed.calls).toEqual([lookup, create, lookup]);

            for (const after of ['', `commit ${OTHER_SHA}`]) {
                const run = runStep(tagStep.run, {
                    ...env,
                    FAKE_POST_STATUS: '1',
                    FAKE_REF_AFTER: after,
                });
                expect(run.status).toBe(1);
                expect(run.log).toContain(
                    `Could not create v3.43.1 on ${RELEASE_SHA}`
                );
            }
        });

        it('refuses without creating the tag when the tag lookup fails', () => {
            const run = runStep(tagStep.run, {
                ...env,
                FAKE_LOOKUP_STATUS: '1',
            });
            expect(run.status).toBe(1);
            expect(run.calls).toEqual([lookup]);
        });

        it('refuses a ref that is not a commit or a tag', () => {
            const run = runStep(tagStep.run, {
                ...env,
                FAKE_REF: `tree ${OTHER_SHA}`,
            });
            expect(run.status).toBe(1);
            expect(run.calls).not.toContain(create);
        });

        it('refuses a tag name that is not a stable v3.X.Y tag', () => {
            for (const badTag of [
                '',
                'v3.43.1-rc.1',
                'v4.0.0',
                '3.43.1',
                'v3.43.1\nv3.43.2',
            ]) {
                const run = runStep(tagStep.run, {
                    ...env,
                    TAG_NAME: badTag,
                });
                expect(run.status).toBe(1);
                expect(run.calls).toEqual([]);
            }
        });
    });

    describe('Create the GitHub release', () => {
        const releaseStep = step(RELEASE_JOB, 'Create the GitHub release');
        const env = { TAG_NAME: 'v3.43.1' };
        const view = 'release view v3.43.1 --json tagName';
        const latest =
            'api repos/mParticle/mparticle-web-sdk/releases/latest --jq .tag_name';
        const changelog = [
            '# Changelog',
            '',
            '## [Unreleased]',
            '',
            '## [3.43.10] - 2027-01-01',
            '',
            '- Not this one',
            '',
            '## [3.43.1] - 2026-12-11',
            '',
            '### Fixed',
            '',
            '- A fix',
            '',
            '## [3.43.0](https://example.test/compare) (2026-12-07)',
            '',
            '- An older fix',
            '',
        ].join('\n');

        it('reads the tag from the check job with the built-in token', () => {
            expect(releaseStep.env).toEqual({
                GH_TOKEN: '${{ github.token }}',
                GH_REPO: '${{ github.repository }}',
                TAG_NAME: '${{ needs.check-version.outputs.tag }}',
            });
        });

        it("creates the release on the tag with the version's changelog entry as its notes", () => {
            const run = runStep(releaseStep.run, env, {
                'CHANGELOG.md': changelog,
            });
            expect(run.status).toBe(0);
            expect(run.notes).toBe(
                '## [3.43.1] - 2026-12-11\n\n### Fixed\n\n- A fix\n\n'
            );
            expect(run.calls).toHaveLength(3);
            expect(run.calls[0]).toBe(view);
            expect(run.calls[1]).toBe(latest);
            expect(run.calls[2]).toMatch(
                /^release create v3\.43\.1 --verify-tag --title v3\.43\.1 --notes-file \S+\/release-notes\.md --latest$/
            );
            expect(run.tokens).toEqual(
                Array(3).fill('ghs_builtin_token|mParticle/mparticle-web-sdk')
            );
        });

        it('marks the release Latest unless a newer version already is', () => {
            for (const [current, flag] of [
                ['v3.43.0', '--latest'],
                ['v3.43.1', '--latest'],
                ['v3.9.9', '--latest'],
                ['v2.83.0', '--latest'],
                ['v3.43.2', '--latest=false'],
                ['v3.44.0', '--latest=false'],
                ['v3.100.0', '--latest=false'],
                ['v4.0.0', '--latest=false'],
            ]) {
                const run = runStep(
                    releaseStep.run,
                    { ...env, FAKE_LATEST: current },
                    { 'CHANGELOG.md': changelog }
                );
                expect(run.status).toBe(0);
                expect(run.calls[2].endsWith(` ${flag}`)).toBe(true);
            }
        });

        it('fails without creating a release when it cannot read the latest release', () => {
            const run = runStep(
                releaseStep.run,
                { ...env, FAKE_LATEST_STATUS: '1' },
                { 'CHANGELOG.md': changelog }
            );
            expect(run.status).toBe(1);
            expect(run.calls).toEqual([view, latest]);
        });

        it('leaves a release that already exists', () => {
            const run = runStep(
                releaseStep.run,
                { ...env, FAKE_RELEASE_VIEW_STATUS: '0' },
                { 'CHANGELOG.md': changelog }
            );
            expect(run.status).toBe(0);
            expect(run.calls).toEqual([view]);
            expect(run.log).toContain(
                'The v3.43.1 GitHub release already exists; leaving it'
            );
        });

        it('fails without creating a release when the changelog has no entry for the version', () => {
            const run = runStep(
                releaseStep.run,
                { TAG_NAME: 'v3.43.2' },
                { 'CHANGELOG.md': changelog }
            );
            expect(run.status).toBe(1);
            expect(run.calls).toEqual(['release view v3.43.2 --json tagName']);
            expect(run.log).toContain('CHANGELOG.md has no entry for 3.43.2');
        });

        it('fails when the create fails', () => {
            const run = runStep(
                releaseStep.run,
                { ...env, FAKE_RELEASE_CREATE_STATUS: '1' },
                { 'CHANGELOG.md': changelog }
            );
            expect(run.status).toBe(1);
            expect(run.log).not.toContain('Created the v3.43.1 GitHub release');
        });

        it('refuses a tag name that is not a stable v3.X.Y tag', () => {
            for (const badTag of ['', 'v3.43.1-rc.1', 'v4.0.0', 'v3.43.1\nv3.43.2']) {
                const run = runStep(
                    releaseStep.run,
                    { TAG_NAME: badTag },
                    { 'CHANGELOG.md': changelog }
                );
                expect(run.status).toBe(1);
                expect(run.calls).toEqual([]);
            }
        });
    });

    describe('Dispatch V3 Release - Step 1', () => {
        const dispatchStep = step(DISPATCH_JOB, 'Dispatch V3 Release - Step 1');

        it('dispatches Step 1 on the tag with the built-in token', () => {
            expect(dispatchStep.env).toEqual({
                GH_TOKEN: '${{ github.token }}',
                GH_REPO: '${{ github.repository }}',
                RELEASE_PLEASE_ENABLED: '${{ vars.V3_RELEASE_PLEASE_ENABLED }}',
                TAG_NAME: '${{ needs.check-version.outputs.tag }}',
            });

            const run = runStep(dispatchStep.run, {
                RELEASE_PLEASE_ENABLED: 'true',
                TAG_NAME: 'v3.43.1',
            });
            expect(run.status).toBe(0);
            expect(run.calls).toEqual([
                'workflow run v3-release-step-1.yml --ref v3.43.1 -f dryRun=false',
            ]);
            expect(run.tokens).toEqual([
                'ghs_builtin_token|mParticle/mparticle-web-sdk',
            ]);
            expect(run.summary).toContain('- Tag: `v3.43.1`');
            expect(run.summary).toContain('Re-run failed jobs');
            expect(run.summary).toContain(
                'gh workflow run v3-release-step-1.yml --ref v3.43.1 -f dryRun=false'
            );
        });

        it('refuses without the switch or a stable v3.X.Y tag', () => {
            for (const enabled of ['', 'false', 'TRUE']) {
                const run = runStep(dispatchStep.run, {
                    RELEASE_PLEASE_ENABLED: enabled,
                    TAG_NAME: 'v3.43.1',
                });
                expect(run.status).toBe(1);
                expect(run.calls).toEqual([]);
            }
            for (const badTag of ['', 'v3.43.1-rc.1', 'v4.0.0', '3.43.1']) {
                const run = runStep(dispatchStep.run, {
                    RELEASE_PLEASE_ENABLED: 'true',
                    TAG_NAME: badTag,
                });
                expect(run.status).toBe(1);
                expect(run.calls).toEqual([]);
            }
        });
    });

    it('has the README stop a release by finishing the tag run before cancelling Step 1', () => {
        const readme = fs.readFileSync(path.join(REPO_ROOT, 'README.md'), 'utf8');
        const start = readme.indexOf(
            '##### Stop an in-flight release and roll back every channel'
        );
        const end = readme.indexOf('After those runs have stopped', start);
        expect(start).toBeGreaterThan(-1);
        expect(end).toBeGreaterThan(start);
        const section = readme
            .slice(start, end)
            .replace(/\s+/g, ' ');
        const cancelTagRun = section.indexOf(
            'Cancel that **Tag and Dispatch Step 1** run and wait until it shows as completed.'
        );
        const listStepOne = section.indexOf(
            'gh run list --workflow v3-release-step-1.yml --branch v3.X.Y'
        );
        const listAgain = section.indexOf('list them again a minute later');
        const cancelCandidates = section.indexOf(
            'Cancel any running candidate-upload or pointer-promotion workflows.'
        );
        expect(cancelTagRun).toBeGreaterThan(-1);
        expect(listStepOne).toBeGreaterThan(cancelTagRun);
        expect(listAgain).toBeGreaterThan(listStepOne);
        expect(cancelCandidates).toBeGreaterThan(listAgain);
    });
});
