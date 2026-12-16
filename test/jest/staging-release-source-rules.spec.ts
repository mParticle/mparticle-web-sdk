import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { spawnSync } from 'child_process';

const yaml = require('js-yaml');

const readWorkflow = (name: string) =>
    fs.readFileSync(
        path.join(__dirname, `../../.github/workflows/${name}`),
        'utf8'
    );

const stepBlock = (workflow: string, stepName: string) => {
    const start = workflow.indexOf(`- name: ${stepName}\n`);
    expect(start).toBeGreaterThan(-1);
    const lineStart = workflow.lastIndexOf('\n', start) + 1;
    const indent = start - lineStart;
    const [first, ...rest] = workflow.slice(lineStart).split('\n');
    const block = [first];
    for (const line of rest) {
        if (line !== '' && line.search(/\S/) <= indent) {
            break;
        }
        block.push(line);
    }
    return block.join('\n');
};

const stepScript = (workflow: string, stepName: string) => {
    const step = stepBlock(workflow, stepName);
    const lines = step
        .slice(step.indexOf('run: |\n') + 'run: |\n'.length)
        .split('\n');
    const indent = lines[0].match(/^ */)[0];
    const body = [];
    for (const line of lines) {
        if (line !== '' && !line.startsWith(indent)) {
            break;
        }
        body.push(line.slice(indent.length));
    }
    return body.join('\n');
};

const runBash = (script: string, cwd: string, env: Record<string, string>) => {
    const result = spawnSync(
        'bash',
        ['--noprofile', '--norc', '-eo', 'pipefail', '-c', script],
        { cwd, encoding: 'utf8', env: { ...process.env, ...env } }
    );
    return {
        status: result.status,
        output: `${result.stdout}${result.stderr}`,
    };
};

// The V2 Steps 2 and 3, and their tag major. V3 has no Step 2 or 3: the
// delivery pipeline moves its channels.
const RELEASE_STEP_FILES: Array<[string, 2 | 3]> = [
    ['staging-step-2.yml', 2],
    ['staging-step-3.yml', 2],
];

const dispatchCases = (major: 2 | 3) => {
    const name = `V${major}`;
    const otherMajor = major === 2 ? 3 : 2;
    const trunk = major === 2 ? 'refs/heads/master' : 'refs/heads/main';
    const otherTrunk = major === 2 ? 'refs/heads/main' : 'refs/heads/master';
    const refRule = (ref: string) =>
        `${name} release workflows require source ref ${trunk}; received ${ref}\n`;
    const tagRule = (tag: string) =>
        `Invalid stable ${name} release tag: ${tag}\n`;
    const cases: Array<[string, string, string, number, string]> = [
        [`v${major}.12.0`, trunk, `${name} from its trunk`, 0, ''],
        [
            `v${major}.12.0`,
            otherTrunk,
            `${name} from the other trunk`,
            1,
            refRule(otherTrunk),
        ],
        [
            `v${otherMajor}.12.0`,
            trunk,
            `a V${otherMajor} tag`,
            1,
            tagRule(`v${otherMajor}.12.0`),
        ],
        [
            `v${major}.12.0`,
            'refs/heads/v3-staging',
            'a non-trunk ref',
            1,
            refRule('refs/heads/v3-staging'),
        ],
        ...[
            'refs/heads/staging',
            'refs/heads/development',
            `refs/tags/v${major}.12.0`,
            '',
        ].map((ref): [string, string, string, number, string] => [
            `v${major}.12.0`, ref, `source ref ${ref || '(empty)'}`, 1, refRule(ref),
        ]),
        ['v4.0.0', trunk, 'an unsupported major', 1, tagRule('v4.0.0')],
        [
            `v${major}.1.0-rc.1`,
            trunk,
            'a prerelease tag',
            1,
            tagRule(`v${major}.1.0-rc.1`),
        ],
        [
            `v${major}.01.0`,
            trunk,
            'a minor version with a leading zero',
            1,
            tagRule(`v${major}.01.0`),
        ],
        [
            `v${major}.1.00`,
            trunk,
            'a patch version with a leading zero',
            1,
            tagRule(`v${major}.1.00`),
        ],
        [
            `v${major}.1.0\nv${otherMajor}.1.0`,
            trunk,
            'a multi-line tag',
            1,
            tagRule(`v${major}.1.0\nv${otherMajor}.1.0`),
        ],
        [
            `v${major}0.1.0`,
            trunk,
            `a major that only starts with ${major}`,
            1,
            tagRule(`v${major}0.1.0`),
        ],
    ];
    return cases;
};

describe('release Steps 2 and 3 per-version dispatch rule', () => {
    for (const [file, major] of RELEASE_STEP_FILES) {
        describe(file, () => {
            const workflow = readWorkflow(file);
            const validateStep = stepBlock(
                workflow,
                'Validate workflow source'
            );
            const validate = stepScript(workflow, 'Validate workflow source');

            it('no longer compares the master and main copies', () => {
                expect(workflow).not.toContain('refs/remotes/origin/master:');
                expect(workflow).not.toContain('refs/remotes/origin/main:');
                expect(workflow).not.toContain('differs between origin/master');
            });

            it('applies the rule to dry runs as well as real runs', () => {
                expect(validateStep).not.toContain('DRY_RUN');
                expect(validateStep).not.toContain('dryRun');
                expect(validateStep).toContain(
                    'RELEASE_TAG: ${{ inputs.releaseTag }}'
                );
                expect(validate).not.toContain('${{');
                expect(
                    workflow.indexOf('- name: Validate workflow source')
                ).toBeLessThan(workflow.indexOf('- name: Setup Node.js'));
            });

            for (const [tag, ref, label, status, output] of dispatchCases(
                major
            )) {
                for (const dryRun of ['true', 'false']) {
                    it(`${status === 0 ? 'accepts' : 'rejects'} ${label} (dryRun=${dryRun})`, () => {
                        expect(
                            runBash(validate, os.tmpdir(), {
                                RELEASE_TAG: tag,
                                SOURCE_REF: ref,
                                DRY_RUN: dryRun,
                            })
                        ).toEqual({ status, output });
                    });
                }
            }
        });
    }
});

describe('V2 Step 3 (staging-step-3.yml) push', () => {
    const PUSH_STEP = 'Atomically synchronize all destinations';
    const REAL_RUN_ONLY = "${{ github.event.inputs.dryRun == 'false' }}";
    const parsed = yaml.load(readWorkflow('staging-step-3.yml'));

    it('pushes the branches in one atomic step that runs only on a real run', () => {
        expect(Object.keys(parsed.jobs)).toEqual(['synchronize-branches']);
        const pushes = parsed.jobs['synchronize-branches'].steps.filter(
            (step: any) => step.name === PUSH_STEP
        );
        expect(pushes).toHaveLength(1);
        expect(pushes[0].if).toBe(REAL_RUN_ONLY);
        expect(pushes[0].run).toContain('git push --atomic origin');
    });
});

const STEP_TWO = '.github/workflows/staging-step-2.yml';

// Runs test in a clone of a repository whose branches each hold the given
// content at stepOne, checked out at dispatchBranch.
const withRepository = (
    stepOne: string,
    branches: Record<string, string>,
    dispatchBranch: string,
    test: (checkout: string, summary: string) => void
) => {
    const root = fs.realpathSync(
        fs.mkdtempSync(path.join(os.tmpdir(), 'mparticle-step-one-'))
    );
    const git = (cwd: string, ...args: string[]) => {
        const result = spawnSync(
            'git',
            [
                '-c',
                'user.name=test',
                '-c',
                'user.email=test@example.com',
                '-c',
                'commit.gpgsign=false',
                '-c',
                'init.defaultBranch=seed',
                ...args,
            ],
            { cwd, encoding: 'utf8' }
        );
        expect(result.status).toBe(0);
    };
    const origin = path.join(root, 'origin.git');
    const work = path.join(root, 'work');
    const checkout = path.join(root, 'checkout');
    try {
        git(root, 'init', '-q', '--bare', origin);
        git(root, 'init', '-q', work);
        fs.writeFileSync(path.join(work, 'seed'), 'seed');
        git(work, 'add', 'seed');
        git(work, 'commit', '-q', '-m', 'seed');
        for (const [branch, content] of Object.entries(branches)) {
            git(work, 'checkout', '-q', '-B', branch, 'seed');
            fs.mkdirSync(path.join(work, '.github/workflows'), {
                recursive: true,
            });
            fs.writeFileSync(path.join(work, stepOne), content);
            fs.writeFileSync(path.join(work, STEP_TWO), `${branch}\n`);
            git(work, 'add', '.github');
            git(work, 'commit', '-q', '-m', branch);
            git(work, 'push', '-q', origin, `${branch}:${branch}`);
        }
        git(root, 'clone', '-q', '-b', dispatchBranch, origin, checkout);
        test(checkout, path.join(root, 'summary.md'));
    } finally {
        fs.rmSync(root, { force: true, recursive: true });
    }
};

const differsOutput = (stepOne: string, ref: string, trunk: string) =>
    `${stepOne} on ${ref} differs from refs/remotes/origin/${trunk}\nSynchronize the staging branch from its approved trunk before releasing\n`;

describe('V2 Step 1 (staging-step-1.yml) workflow source validation', () => {
    const workflow = readWorkflow('staging-step-1.yml');
    const parsed = yaml.load(workflow);
    const validate = stepScript(workflow, 'Validate workflow source');
    const stepOne = '.github/workflows/staging-step-1.yml';
    const run = (
        checkout: string,
        summary: string,
        env: Record<string, string>
    ) =>
        runBash(validate, checkout, {
            GITHUB_STEP_SUMMARY: summary,
            ...env,
        });

    it('keeps the trusted-publisher filename but takes only dryRun as input', () => {
        expect(parsed.name).toBe(
            'V2 Release - Step 1: Prepare CDN Pre-Release, Publish NPM'
        );
        expect(parsed['run-name']).toBe('V2 Release - Step 1 [v2]');
        expect(Object.keys(parsed.on.workflow_dispatch.inputs)).toEqual(['dryRun']);
        expect(workflow).not.toContain('inputs.track');
        expect(workflow).not.toContain('resumeKitReleaseTag');
        expect(workflow).not.toMatch(/v3|V3/);
        expect(validate).toContain(`STEP_ONE_WORKFLOW="${stepOne}"`);
        expect(validate).toContain('APPROVED_BRANCH="master"');
        expect(validate).toContain('"HEAD:${STEP_ONE_WORKFLOW}"');
        expect(validate).not.toContain(STEP_TWO);
        expect(validate).not.toContain('staging-step-3.yml');
    });

    for (const dryRun of ['true', 'false']) {
        it(`accepts staging when it matches master (dryRun=${dryRun}), independently of main`, () => {
            withRepository(
                stepOne,
                { master: 'v2\n', main: 'v3\n', staging: 'v2\n' },
                'staging',
                (checkout, summary) => {
                    expect(
                        run(checkout, summary, {
                            SOURCE_REF: 'refs/heads/staging',
                            DRY_RUN: dryRun,
                        }).status
                    ).toBe(0);
                    expect(fs.readFileSync(summary, 'utf8')).toContain(
                        '- Source ref: `refs/heads/staging`'
                    );
                }
            );
        });

        for (const ref of [
            'refs/heads/main',
            'refs/heads/master',
            'refs/heads/v3-staging',
            'refs/heads/development',
            'refs/tags/v2.12.0',
            'refs/tags/v3.12.0',
            '',
        ]) {
            it(`rejects ${ref || 'an empty ref'} before git or summary writes (dryRun=${dryRun})`, () => {
                // There is no repository or summary here: a wrong ref must fail
                // before fetching approved source, even for a real release.
                expect(
                    runBash(validate, os.tmpdir(), {
                        SOURCE_REF: ref,
                        DRY_RUN: dryRun,
                        GITHUB_STEP_SUMMARY: '',
                    })
                ).toEqual({
                    status: 1,
                    output: `V2 Step 1 requires source ref refs/heads/staging; received ${ref}\n`,
                });
            });
        }
    }

    it('rejects a real release when staging differs from master, even when main matches', () => {
        withRepository(
            stepOne,
            { master: 'approved\n', main: 'edited\n', staging: 'edited\n' },
            'staging',
            (checkout, summary) => {
                const env = { SOURCE_REF: 'refs/heads/staging' };
                expect(
                    run(checkout, summary, { ...env, DRY_RUN: 'false' })
                ).toEqual({
                    status: 1,
                    output: differsOutput(stepOne, 'refs/heads/staging', 'master'),
                });
                expect(fs.existsSync(summary)).toBe(false);
                expect(
                    run(checkout, summary, { ...env, DRY_RUN: 'true' }).status
                ).toBe(0);
            }
        );
    });

    it('fails closed for a real release without an approved master copy', () => {
        withRepository(
            stepOne,
            { main: 'same\n', staging: 'same\n' },
            'staging',
            (checkout, summary) => {
                expect(
                    run(checkout, summary, {
                        SOURCE_REF: 'refs/heads/staging',
                        DRY_RUN: 'false',
                    }).status
                ).not.toBe(0);
                expect(fs.existsSync(summary)).toBe(false);
            }
        );
    });

    it('fixes the V2 branch and npm mapping and freezes development before tests', () => {
        const resolve = stepScript(workflow, 'Resolve exact branch mapping');
        for (const setting of [
            'DEVELOPMENT_BRANCH="development"',
            'STAGING_BRANCH="staging"',
            'RELEASE_BRANCH="release/${GITHUB_RUN_NUMBER}"',
            'NPM_DIST_TAG="latest"',
            'git rev-parse "refs/remotes/origin/${DEVELOPMENT_BRANCH}^{commit}"',
            'echo "candidate_sha=${CANDIDATE_SHA}"',
        ]) {
            expect(resolve).toContain(setting);
        }
        const mapping = stepScript(workflow, 'Validate V2 mapping and checkout');
        expect(mapping).toContain('"development|staging|release/${GITHUB_RUN_NUMBER}|latest") ;;');
        expect(mapping).toContain('"$CHECKED_OUT_SHA" "$CANDIDATE_SHA"');
        expect(mapping).toContain('git merge-base --is-ancestor');
        expect(mapping).toContain('"$CHECKED_OUT_SHA" != "$EXPECTED_SHA"');
        const baseline = stepScript(workflow, 'Validate reachable release tag major');
        expect(baseline).toContain('EXPECTED_MAJOR=2');
        expect(baseline).toContain("git tag --merged HEAD --list 'v*' --sort=-v:refname");
        expect(baseline).toContain('"$FOUND_MAJOR" != "$EXPECTED_MAJOR"');
    });

    it('retains every core and integration gate and removes every kit or shadow job', () => {
        const gates = [
            'confirm-staging-branch',
            'build-bundle',
            'test-jest',
            'test-core',
            'test-stub',
            'test-integrations-require-js',
            'test-integrations-common-js-browserfy',
            'test-integrations-common-js-webpack',
            'test-integrations-common-js-rollup',
            'test-integrations-module-js-webpack',
            'test-integrations-module-js-rollup',
        ];
        expect(Object.keys(parsed.jobs)).toEqual([
            ...gates,
            'create-release-branch',
            'release',
        ]);
        const create = parsed.jobs['create-release-branch'];
        expect(create.needs.slice().sort()).toEqual(gates.slice().sort());
        expect(create.if).toContain('!cancelled()');
        for (const gate of gates) {
            expect(create.if).toContain(`needs.${gate}.result == 'success'`);
        }
        const frozenRef = '${{ needs.confirm-staging-branch.outputs.candidate_sha }}';
        for (const name of gates.slice(1)) {
            const job = parsed.jobs[name];
            expect(job.if).toBeUndefined();
            if (job.uses) {
                expect(job.with.branch_name).toBe(frozenRef);
            } else {
                const checkout = job.steps.find((step: { uses?: string }) =>
                    step.uses && step.uses.startsWith('actions/checkout@')
                );
                expect(checkout.with.ref).toBe(frozenRef);
            }
        }
        expect(parsed.jobs.release.env.GITHUB_TOKEN).toBe(
            '${{ secrets.MP_SEMANTIC_RELEASE_BOT }}'
        );
        expect(parsed.jobs.release.if).toContain(
            "needs.create-release-branch.result == 'success'"
        );
        expect(parsed.concurrency).toEqual({
            group: 'mparticle-web-sdk-release-publish',
            'cancel-in-progress': false,
        });
    });

    it('prints only the V2 Step 2 and 3 preview commands from master', () => {
        const report = stepBlock(workflow, 'Verify and report release candidate');
        expect(report).toContain('PROMOTION_REF="master"');
        expect(report).not.toContain('PROMOTION_REF="main"');
        expect(report).toContain(
            'printf \'gh workflow run staging-step-2.yml --ref %s -f releaseTag=%s -f releaseOrderBranch=release-order-a -f dryRun=true\\n\' "$PROMOTION_REF" "$RELEASE_TAG"'
        );
        expect(report).toContain(
            'printf \'gh workflow run staging-step-3.yml --ref %s -f releaseTag=%s\\n\' "$PROMOTION_REF" "$RELEASE_TAG"'
        );
    });
});

describe('shared Step 1 (staging-step-1.yml): no dependency install or lifecycle script with a credential', () => {
    const parsed = yaml.load(readWorkflow('staging-step-1.yml'));
    const INSTALL =
        /\b(?:npm|pnpm)\s+(?:ci|install|i|add)\b|\byarn(?:\s+(?:install|add))?\b/;
    const INSTALLING_SCRIPT = /scripts\/(?:build-v3-release|release)\.sh/;
    const PUBLISH =
        /\bnpm\s+publish\b|scripts\/publish-kits\.js|\bnpx\s+semantic-release\b/;
    const holdsCredential = (job: any) =>
        JSON.stringify(job).includes('secrets.') ||
        Object.values(job.permissions || {}).includes('write');
    const credentialedJobs = Object.entries(parsed.jobs).filter(([, job]) =>
        holdsCredential(job)
    ) as [string, any][];

    it('finds the credentialed jobs in staging-step-1.yml', () => {
        expect(credentialedJobs.map(([name]) => name).sort()).toEqual([
            'release',
        ]);
    });

    it('installs in a credentialed job only with --ignore-scripts and npm_config_ignore_scripts=true', () => {
        const installs = credentialedJobs.flatMap(([name, job]) =>
            (job.steps || [])
                .filter(
                    (step: { run?: string }) =>
                        typeof step.run === 'string' &&
                        (INSTALL.test(step.run) ||
                            INSTALLING_SCRIPT.test(step.run))
                )
                .map((step: { name?: string; run?: string }) => [
                    name,
                    step.name,
                    step.run,
                ])
        );
        expect(installs).toEqual([
            ['release', 'Install dependencies', 'npm ci --ignore-scripts'],
        ]);
        expect(parsed.jobs.release.env.npm_config_ignore_scripts).toBe('true');
    });

    it('runs every publish step in a credentialed job with npm_config_ignore_scripts=true', () => {
        const publishes = credentialedJobs.flatMap(([name, job]) =>
            (job.steps || [])
                .filter(
                    (step: { run?: string }) =>
                        typeof step.run === 'string' &&
                        step.run
                            .split('\n')
                            .some(
                                line =>
                                    !/^\s*#/.test(line) && PUBLISH.test(line)
                            )
                )
                .map((step: { name?: string; env?: Record<string, string> }) => ({
                    job: name,
                    step: step.name,
                    ignoreScripts: [step.env, job.env, parsed.env]
                        .map(env => (env || {}).npm_config_ignore_scripts)
                        .find(value => value !== undefined),
                }))
        );
        expect(publishes).toEqual([
            {
                job: 'release',
                step: 'Release --dry-run',
                ignoreScripts: 'true',
            },
            {
                job: 'release',
                step: 'Release',
                ignoreScripts: 'true',
            },
        ]);
    });
});

