import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

const yaml = require('js-yaml');

const REPO_ROOT = path.join(__dirname, '../..');
const WORKFLOW_DIRECTORY = '.github/workflows';

// The V3 release workflows that the delivery pipeline replaced. Only
// v3-release-step-1.yml, which publishes npm from the published Release,
// remains. The two Release Please workflows held the release app's key, which
// no workflow here may hold (see v3-release-machine-user.spec.ts).
const RETIRED_WORKFLOWS = [
    'v3-release-please.yml',
    'v3-release-please-dist.yml',
    'v3-release-tag.yml',
    'v3-release-step-2.yml',
    'v3-release-step-3.yml',
    'v3-shadow-candidate.yml',
    'v3-shadow-promote.yml',
    'v3-shadow-pointer-job.yml',
    'v3-shadow-upload-job.yml',
];
// The Environments that held the retired workflows' storage credentials.
const RETIRED_ENVIRONMENTS = ['v3-candidate-upload', 'v3-release-promote'];

function read(workflowPath: string): string {
    return fs.readFileSync(path.join(REPO_ROOT, workflowPath), 'utf8');
}

function load(workflowPath: string): any {
    return yaml.load(read(workflowPath));
}

// Every workflow file in the repository, by path.
function workflowPaths(): string[] {
    return fs
        .readdirSync(path.join(REPO_ROOT, WORKFLOW_DIRECTORY))
        .filter(name => /\.ya?ml$/.test(name))
        .map(name => `${WORKFLOW_DIRECTORY}/${name}`);
}

describe('retired V3 release workflows', () => {
    it.each(RETIRED_WORKFLOWS)('%s is gone', name => {
        expect(fs.existsSync(path.join(REPO_ROOT, WORKFLOW_DIRECTORY, name))).toBe(false);
    });

    it('keeps no reference to a retired workflow, helper or Environment', () => {
        const retired = [
            ...RETIRED_WORKFLOWS,
            ...RETIRED_ENVIRONMENTS,
            'shadow-release-trigger.ts',
            'gh-api-retry.sh',
            'promote-from-workflow.sh',
        ];
        for (const workflowPath of workflowPaths()) {
            const text = read(workflowPath);
            for (const name of retired) {
                expect({ workflowPath, name, found: text.includes(name) }).toEqual({
                    workflowPath,
                    name,
                    found: false,
                });
            }
        }
    });

    it('declares no retired Environment in any job', () => {
        for (const workflowPath of workflowPaths()) {
            const workflow = load(workflowPath);
            for (const [jobName, job] of Object.entries((workflow && workflow.jobs) || {}) as Array<
                [string, any]
            >) {
                const environment =
                    job.environment && typeof job.environment === 'object'
                        ? job.environment.name
                        : job.environment;
                expect({
                    job: `${workflowPath}#${jobName}`,
                    retired: RETIRED_ENVIRONMENTS.includes(environment),
                }).toEqual({ job: `${workflowPath}#${jobName}`, retired: false });
            }
        }
    });
});

describe('pull-request kit test timeouts', () => {
    // The slowest kit normally finishes in under 2 minutes (with ~4-6 minutes
    // worst-case startup), so the kit test and coverage jobs bound execution at
    // 15 minutes rather than GitHub Actions' 6-hour default when Karma or
    // Vitest hangs.
    it('bounds run-kit-tests and coverage-rokt-kit in pull-request.yml to 15 minutes', () => {
        const pullRequestWorkflow = load(`${WORKFLOW_DIRECTORY}/pull-request.yml`);
        for (const job of ['run-kit-tests', 'coverage-rokt-kit']) {
            expect({ job, timeoutMinutes: pullRequestWorkflow.jobs[job]['timeout-minutes'] }).toEqual({
                job,
                timeoutMinutes: 15,
            });
        }
    });
});

const REQUIRED_UPSTREAM_JOBS = [
    'build-bundle',
    'test-jest',
    'test-core',
    'test-modular',
    'test-lean',
    'test-stub',
    'test-integrations-require-js',
    'test-integrations-common-js-browserfy',
    'test-integrations-common-js-webpack',
    'test-integrations-common-js-rollup',
    'test-integrations-module-js-webpack',
    'test-integrations-module-js-rollup',
    'run-kit-tests',
    'cdn-minifier-check',
];

describe('pull-request required checks', () => {
    const PR_WORKFLOW = load(`${WORKFLOW_DIRECTORY}/pull-request.yml`);

    it('decouples stub and integration PR checks from kit tests and aggregates required checks', () => {
        expect(PR_WORKFLOW.on).toBe('pull_request');

        for (const jobName of REQUIRED_UPSTREAM_JOBS.filter(
            job => job === 'test-stub' || job.startsWith('test-integrations-')
        )) {
            expect(PR_WORKFLOW.jobs[jobName].needs).toEqual([
                'test-core',
                'test-jest',
                'build-bundle',
            ]);
        }
        expect(PR_WORKFLOW.jobs['cdn-minifier-check'].needs).toContain(
            'run-kit-tests'
        );

        const aggregator = PR_WORKFLOW.jobs['required-checks'];
        expect(aggregator).toBeDefined();
        expect(aggregator.name).toBe('Required checks');
        expect(aggregator.if).toBe('always()');
        expect(aggregator['runs-on']).toBe('ubuntu-latest');
        expect(aggregator['timeout-minutes']).toBe(5);
        expect(aggregator.permissions).toEqual({});
        expect(aggregator.needs).toEqual(REQUIRED_UPSTREAM_JOBS);

        const integrationJobs = Object.keys(PR_WORKFLOW.jobs).filter(jobName =>
            jobName.startsWith('test-integrations-')
        );
        expect(integrationJobs.length).toBeGreaterThan(0);

        const gatedJobs = [
            'test-core',
            'test-modular',
            'test-lean',
            'test-stub',
            ...integrationJobs,
        ];
        const assertRecursiveNeedsCovered = (
            jobs: Record<string, any>,
            aggregatorNeeds: string[]
        ) => {
            const queue = [...gatedJobs];
            const visited = new Set<string>();
            const upstreamNeeds: string[] = [];

            while (queue.length > 0) {
                const jobName = queue.shift() as string;
                if (visited.has(jobName)) {
                    continue;
                }
                visited.add(jobName);
                expect(aggregatorNeeds).toContain(jobName);

                const rawNeeds = jobs[jobName]?.needs;
                const jobNeeds = Array.isArray(rawNeeds)
                    ? rawNeeds
                    : rawNeeds
                    ? [rawNeeds]
                    : [];
                // A failed or hung kit test must not skip core, stub or integration checks.
                expect(jobNeeds).not.toContain('run-kit-tests');
                const requiredJobNeeds = jobNeeds;
                if (gatedJobs.includes(jobName)) {
                    expect(requiredJobNeeds.length).toBeGreaterThan(0);
                }
                for (const upstream of requiredJobNeeds) {
                    expect(aggregatorNeeds).toContain(upstream);
                    upstreamNeeds.push(upstream);
                    if (!visited.has(upstream)) {
                        queue.push(upstream);
                    }
                }
            }
            expect(upstreamNeeds.length).toBeGreaterThan(0);
        };

        assertRecursiveNeedsCovered(PR_WORKFLOW.jobs, aggregator.needs);
        expect(() =>
            assertRecursiveNeedsCovered(
                {
                    ...PR_WORKFLOW.jobs,
                    'test-jest': {
                        ...PR_WORKFLOW.jobs['test-jest'],
                        needs: ['unlisted-upstream'],
                    },
                },
                aggregator.needs
            )
        ).toThrow('unlisted-upstream');

        const step = aggregator.steps[0];
        expect(step.env).toEqual({ NEEDS_JSON: '${{ toJson(needs) }}' });
        expect(step.run).not.toContain('${{');

        const allSuccess = Object.fromEntries(
            REQUIRED_UPSTREAM_JOBS.map(jobName => [
                jobName,
                { result: 'success' },
            ])
        );
        const passRun = spawnSync('bash', ['-c', step.run], {
            env: {
                ...process.env,
                NEEDS_JSON: JSON.stringify(allSuccess),
            },
            encoding: 'utf8',
        });
        expect(passRun.status).toBe(0);

        for (const jobName of REQUIRED_UPSTREAM_JOBS) {
            for (const nonSuccess of ['skipped', 'failure', 'cancelled', '']) {
                const needsPayload = {
                    ...allSuccess,
                    [jobName]: { result: nonSuccess },
                };
                const failRun = spawnSync('bash', ['-c', step.run], {
                    env: {
                        ...process.env,
                        NEEDS_JSON: JSON.stringify(needsPayload),
                    },
                    encoding: 'utf8',
                });
                expect(failRun.status).toBe(1);
                expect(failRun.stderr).toContain(jobName);
            }
        }
    });
});
