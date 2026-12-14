import * as fs from 'fs';
import * as path from 'path';
import { spawnSync } from 'child_process';
import {
    buildCandidate,
    makeTempDirectory,
    writeCandidateDirectory,
} from './v3-release/helpers';

const yaml = require('js-yaml');

const REPO_ROOT = path.join(__dirname, '../..');
const WORKFLOW_DIRECTORY = '.github/workflows';
const CANDIDATE_PATH = `${WORKFLOW_DIRECTORY}/v3-shadow-candidate.yml`;
const PROMOTE_PATH = `${WORKFLOW_DIRECTORY}/v3-shadow-promote.yml`;
const UPLOAD_JOB_PATH = `${WORKFLOW_DIRECTORY}/v3-shadow-upload-job.yml`;
const POINTER_JOB_PATH = `${WORKFLOW_DIRECTORY}/v3-shadow-pointer-job.yml`;
const PODS = ['qa', 'us1', 'us2', 'st1', 'eu1', 'au1'];
const AWS_ACTION = /^aws-actions\/configure-aws-credentials@[0-9a-f]{40}$/;
// Every secret a credentialed job reads, in the order each workflow lists them.
const POD_SECRETS = PODS.flatMap(pod =>
    ['AWS_ROLE_ARN', 'AWS_REGION', 'AWS_ACCOUNT_ID', 'SDK_ARTIFACT_BUCKET'].map(
        name => `${name}_${pod.toUpperCase()}`
    )
);
const REUSABLE_USES = /^uses: \.\/\.github\/workflows\/v3-shadow-(upload|pointer)-job\.yml # zizmor: ignore\[self-repository\] -- .+$/;

function read(workflowPath: string): string {
    return fs.readFileSync(path.join(REPO_ROOT, workflowPath), 'utf8');
}

function load(workflowPath: string): any {
    return yaml.load(read(workflowPath));
}

function stagingName(step: number): string {
    return load(`${WORKFLOW_DIRECTORY}/staging-step-${step}.yml`).name;
}

function v3Name(step: number): string {
    return load(`${WORKFLOW_DIRECTORY}/v3-release-step-${step}.yml`).name;
}

const CANDIDATE = load(CANDIDATE_PATH);
const PROMOTE = load(PROMOTE_PATH);
const UPLOAD_JOB = load(UPLOAD_JOB_PATH);
const POINTER_JOB = load(POINTER_JOB_PATH);
const WORKFLOWS: Array<[string, any]> = [
    [CANDIDATE_PATH, CANDIDATE],
    [PROMOTE_PATH, PROMOTE],
    [UPLOAD_JOB_PATH, UPLOAD_JOB],
    [POINTER_JOB_PATH, POINTER_JOB],
];

// Every workflow in the repository that parses, keyed by path.
function repositoryWorkflows(): Array<[string, any]> {
    return fs
        .readdirSync(path.join(REPO_ROOT, WORKFLOW_DIRECTORY))
        .filter(name => /\.ya?ml$/.test(name))
        .map(name => `${WORKFLOW_DIRECTORY}/${name}`)
        .map(workflowPath => {
            try {
                return [workflowPath, load(workflowPath)] as [string, any];
            } catch {
                return [workflowPath, undefined] as [string, any];
            }
        })
        .filter(([, workflow]) => workflow && workflow.jobs);
}

function runnerJobs(workflow: any): Array<[string, any]> {
    return (Object.entries(workflow.jobs) as Array<[string, any]>).filter(
        ([, job]) => job.uses === undefined
    );
}

function allSteps(workflow: any): Array<[string, any]> {
    return runnerJobs(workflow).flatMap(([jobName, job]) =>
        job.steps.map((step: any) => [jobName, step] as [string, any])
    );
}

function stepNamed(job: any, name: string): any {
    const step = job.steps.find((candidate: any) => candidate.name === name);
    expect(step).toBeDefined();
    return step;
}

function runScript(
    script: string,
    env: Record<string, string>,
    cwd = REPO_ROOT
): { status: number | null; output: string } {
    const result = spawnSync('bash', ['--noprofile', '--norc', '-eo', 'pipefail', '-c', script], {
        cwd,
        encoding: 'utf8',
        env: { ...process.env, ...env },
    });
    return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

// Steps that run `node --experimental-strip-types` need Node 22.6 or later. The
// workflows pin such a Node, but the Jest matrix also covers older ones, where
// node exits 9 on the unknown flag before the step does anything.
const canStripTypes =
    spawnSync('node', ['--experimental-strip-types', '-e', ''], { encoding: 'utf8' }).status === 0;
const itStripsTypes = canStripTypes ? it : it.skip;

describe('V3 shadow release workflows', () => {
    describe('triggers', () => {
        it('takes release_gate on dispatch only, without a V2 subscription or a duplicate V3 Step 1 upload', () => {
            expect(CANDIDATE.on.workflow_run).toBeUndefined();
            expect(Object.keys(CANDIDATE.on)).toEqual(['workflow_dispatch']);
            expect(Object.keys(CANDIDATE.on.workflow_dispatch.inputs)).toEqual([
                'step1_run_id',
                'release_gate',
                'release_tag',
            ]);
            expect(CANDIDATE.on.workflow_dispatch.inputs.release_gate).toMatchObject({
                required: true,
                type: 'boolean',
                default: false,
            });
            expect(CANDIDATE.on.workflow_dispatch.inputs.release_tag).toMatchObject({
                required: false,
                type: 'string',
                default: '',
            });
        });

        it('runs the promote workflow after Steps 2 and 3 from the V3 trunk only', () => {
            expect(PROMOTE.on.workflow_run).toEqual({
                workflows: [v3Name(2), v3Name(3)],
                types: ['completed'],
                branches: ['main'],
            });
            expect(Object.keys(PROMOTE.on).sort()).toEqual([
                'workflow_dispatch',
                'workflow_run',
            ]);
            const inputs = PROMOTE.on.workflow_dispatch.inputs;
            expect(inputs.dry_run.default).toBe(true);
            expect(inputs.operation.default).toBe('show');
            expect(inputs.allow_downgrade).toMatchObject({ type: 'boolean', default: false });
            expect(inputs.allow_rebuild).toMatchObject({ type: 'boolean', default: false });
            expect(inputs.channel).toMatchObject({
                type: 'choice',
                default: 'choose-a-channel',
                options: [
                    'choose-a-channel',
                    'v3-release-order-a',
                    'v3-release-order-b',
                    'v3-release-order-c',
                    'v3-staging',
                    'ga',
                ],
            });
            expect(inputs.pods).toMatchObject({
                type: 'choice',
                default: 'qa',
                options: ['qa', 'all-production', 'us1', 'us2', 'st1', 'eu1', 'au1'],
            });
        });

        it('makes the credentialed workflows callable only, never dispatchable', () => {
            for (const workflow of [UPLOAD_JOB, POINTER_JOB]) {
                expect(Object.keys(workflow.on)).toEqual(['workflow_call']);
            }
        });

        // GitHub resolves an Environment secret in a called workflow only for a
        // name its caller passes, even though the called job declares the
        // Environment. Each name is passed explicitly, so no other secret
        // reaches the credentialed jobs.
        it('declares every pod secret it reads, each optional', () => {
            for (const [workflowPath, workflow] of [
                [UPLOAD_JOB_PATH, UPLOAD_JOB],
                [POINTER_JOB_PATH, POINTER_JOB],
            ] as Array<[string, any]>) {
                const declared = workflow.on.workflow_call.secrets;
                expect(Object.keys(declared)).toEqual(POD_SECRETS);
                for (const name of POD_SECRETS) {
                    expect(declared[name]).toEqual({ required: false });
                }
                const referenced = (read(workflowPath).match(/secrets\.[A-Z0-9_]+/g) || []).map(
                    (reference: string) => reference.slice('secrets.'.length)
                );
                expect(Array.from(new Set(referenced)).sort()).toEqual([...POD_SECRETS].sort());
            }
        });

        it('passes each pod secret by name from every caller, never inherit', () => {
            const expected = Object.fromEntries(
                POD_SECRETS.map(name => [name, `\${{ secrets.${name} }}`])
            );
            for (const job of [CANDIDATE.jobs.upload, CANDIDATE.jobs.stage, PROMOTE.jobs.promote]) {
                expect(job.secrets).toEqual(expected);
            }
            for (const workflowPath of [CANDIDATE_PATH, PROMOTE_PATH, UPLOAD_JOB_PATH, POINTER_JOB_PATH]) {
                expect(read(workflowPath)).not.toMatch(/^\s*secrets:\s*inherit\b/m);
            }
        });

        it('keeps the release workflows free of direct AWS Environments, while only V3 Step 1 dispatches the candidate workflow', () => {
            for (const step of [1, 2, 3]) {
                expect(read(`${WORKFLOW_DIRECTORY}/staging-step-${step}.yml`)).not.toMatch(
                    /v3-shadow|v3-candidate-upload|v3-release-promote/
                );
            }
            for (const step of [2, 3]) {
                expect(read(`${WORKFLOW_DIRECTORY}/v3-release-step-${step}.yml`)).not.toMatch(
                    /v3-shadow|v3-candidate-upload|v3-release-promote/
                );
            }
            expect(read(`${WORKFLOW_DIRECTORY}/v3-release-step-1.yml`)).not.toMatch(
                /v3-candidate-upload|v3-release-promote/
            );
            expect(read(`${WORKFLOW_DIRECTORY}/v3-release-step-1.yml`)).toContain(
                'actions/workflows/v3-shadow-candidate.yml/dispatches'
            );
        });

        it('names the V2 and V3 release workflows apart', () => {
            for (const step of [1, 2, 3]) {
                expect(stagingName(step)).toMatch(new RegExp(`^V2 Release - Step ${step}: `));
                expect(v3Name(step)).toMatch(new RegExp(`^V3 Release - Step ${step}: `));
                expect(PROMOTE.on.workflow_run.workflows).not.toContain(stagingName(step));
            }
            for (const workflowPath of [CANDIDATE_PATH, PROMOTE_PATH]) {
                expect(read(workflowPath)).not.toContain('Staging Release - Step');
                expect(read(workflowPath)).not.toMatch(/actions\/workflows\/staging-step-/);
            }
        });
    });

    describe('OIDC trust boundary', () => {
        const ENVIRONMENT_JOBS: Record<string, string> = {
            'v3-candidate-upload': `${UPLOAD_JOB_PATH}#upload`,
            'v3-release-promote': `${POINTER_JOB_PATH}#pointers`,
        };

        it('declares each Environment in exactly one job, inside its reusable workflow', () => {
            const found: Record<string, string[]> = {};
            for (const [workflowPath, workflow] of repositoryWorkflows()) {
                for (const [jobName, job] of Object.entries(workflow.jobs) as Array<[string, any]>) {
                    const environment =
                        job.environment && typeof job.environment === 'object'
                            ? job.environment.name
                            : job.environment;
                    if (environment in ENVIRONMENT_JOBS) {
                        found[environment] = [...(found[environment] || []), `${workflowPath}#${jobName}`];
                    }
                }
            }
            for (const [environment, job] of Object.entries(ENVIRONMENT_JOBS)) {
                expect(found[environment]).toEqual([job]);
            }
        });

        it('calls each reusable workflow only through a local uses from the shadow callers', () => {
            const callers: Record<string, string[]> = {};
            for (const [workflowPath, workflow] of repositoryWorkflows()) {
                for (const [jobName, job] of Object.entries(workflow.jobs) as Array<[string, any]>) {
                    if (typeof job.uses === 'string' && job.uses.includes('v3-shadow-')) {
                        callers[job.uses] = [...(callers[job.uses] || []), `${workflowPath}#${jobName}`];
                    }
                }
            }
            expect(callers).toEqual({
                './.github/workflows/v3-shadow-upload-job.yml': [`${CANDIDATE_PATH}#upload`],
                './.github/workflows/v3-shadow-pointer-job.yml': [
                    `${CANDIDATE_PATH}#stage`,
                    `${PROMOTE_PATH}#promote`,
                ],
            });
        });

        it('names the pinned trust values in the caller header', () => {
            const header = read(CANDIDATE_PATH);
            for (const value of [
                'repo:mParticle/mparticle-web-sdk:environment:v3-candidate-upload',
                'repo:mParticle/mparticle-web-sdk:environment:v3-release-promote',
                'mParticle/mparticle-web-sdk/.github/workflows/v3-shadow-upload-job.yml@refs/heads/main',
                'mParticle/mparticle-web-sdk/.github/workflows/v3-shadow-pointer-job.yml@refs/heads/main',
            ]) {
                expect(header).toContain(value);
            }
        });
    });

    describe.each(WORKFLOWS)('%s', (workflowPath, workflow) => {
        it('denies permissions by default and grants each job only what it uses', () => {
            expect(workflow.permissions).toEqual({});
            for (const [name, job] of Object.entries(workflow.jobs) as Array<[string, any]>) {
                expect(job.permissions).toBeDefined();
                for (const [scope, level] of Object.entries(job.permissions)) {
                    expect(['actions', 'contents', 'id-token']).toContain(scope);
                    expect(level).toBe(scope === 'id-token' ? 'write' : 'read');
                }
                const hasIdToken = job.permissions['id-token'] === 'write';
                if (job.uses !== undefined) {
                    // A caller job only sets the ceiling for its called job
                    // and names the pod secrets it may read; the values come
                    // from the called job's Environment.
                    expect(job.uses).toMatch(/^\.\/\.github\/workflows\/v3-shadow-(upload|pointer)-job\.yml$/);
                    expect(job.environment).toBeUndefined();
                    expect(Object.keys(job.secrets)).toEqual(POD_SECRETS);
                    expect(job.steps).toBeUndefined();
                    expect(hasIdToken).toBe(true);
                } else {
                    expect(job['timeout-minutes']).toBeGreaterThan(0);
                    expect(job['runs-on']).toBe('ubuntu-24.04');
                    expect(hasIdToken).toBe(job.environment !== undefined);
                    if (!job.environment) {
                        expect(JSON.stringify(job)).not.toContain('secrets.');
                    }
                }
                expect(name).toMatch(/^[a-z-]+$/);
            }
        });

        it('pins every action to a full commit SHA with its version', () => {
            const source = read(workflowPath);
            const uses = source.match(/uses: .+/g) || [];
            expect(uses.length).toBeGreaterThan(0);
            for (const line of uses) {
                if (!REUSABLE_USES.test(line)) {
                    expect(line).toMatch(/^uses: [\w.-]+\/[\w.-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/);
                }
            }
        });

        it('never checks out code from the triggering run or persists credentials', () => {
            for (const [, step] of allSteps(workflow)) {
                if (String(step.uses).startsWith('actions/checkout@')) {
                    expect(step.with).toEqual({
                        'persist-credentials': false,
                        'fetch-depth': 1,
                        ref: '${{ github.sha }}',
                    });
                }
            }
            expect(read(workflowPath)).not.toMatch(
                /github\.event\.workflow_run\.(head_sha|head_branch|head_commit|pull_requests)/
            );
        });

        it('keeps expressions out of run scripts', () => {
            for (const [, step] of allSteps(workflow)) {
                if (step.run !== undefined) {
                    expect(step.run).not.toContain('${{');
                }
            }
        });

        it('requires the default-branch definition before any other work', () => {
            for (const [, job] of runnerJobs(workflow)) {
                if (job.environment !== undefined || workflow.jobs.resolve === job) {
                    expect(job.steps[2].name).toBe('Require the default branch definition');
                }
            }
            if (workflow.jobs.resolve) {
                expect(workflow.jobs.resolve.if).toContain(
                    "github.repository == 'mParticle/mparticle-web-sdk'"
                );
                expect(workflow.jobs.resolve.environment).toBeUndefined();
            }
        });

        it('assumes each pod role with an account guard, scoped to that pod only', () => {
            const source = read(workflowPath);
            expect(source).not.toMatch(/secrets\[/);
            expect(source).not.toMatch(/KMS/i);
            for (const [jobName, job] of runnerJobs(workflow)) {
                const awsSteps = job.steps.filter((step: any) =>
                    String(step.uses).startsWith('aws-actions/')
                );
                if (awsSteps.length === 0) {
                    continue;
                }
                expect(workflow.on.workflow_call).toBeDefined();
                expect(jobName).toMatch(/^(upload|pointers)$/);
                expect(awsSteps).toHaveLength(PODS.length);
                PODS.forEach((pod, index) => {
                    const upper = pod.toUpperCase();
                    const awsStep = awsSteps[index];
                    expect(awsStep.name).toBe(`Configure AWS credentials (${pod})`);
                    expect(awsStep.uses).toMatch(AWS_ACTION);
                    expect(awsStep.uses).toBe(awsSteps[0].uses);
                    expect(awsStep.if).toContain(`steps.pods.outputs.${pod} == 'true'`);
                    // Each pod's matrix job runs only that pod's pair.
                    expect(awsStep.if).toMatch(new RegExp(`^\\$\\{\\{ matrix\\.pod == '${pod}' && `));
                    expect(awsStep.with).toEqual({
                        'role-to-assume': `\${{ secrets.AWS_ROLE_ARN_${upper} }}`,
                        'role-session-name': expect.stringMatching(
                            new RegExp(`^v3-shadow-[a-z]+-${pod}-\\$\\{\\{ github.run_id \\}\\}-\\$\\{\\{ github.run_attempt \\}\\}$`)
                        ),
                        'aws-region': `\${{ secrets.AWS_REGION_${upper} }}`,
                        // A release-driven promotion may wait up to thirty minutes
                        // for v3-staging, so it takes the roles' one-hour maximum;
                        // stage and every manual operation keep fifteen minutes.
                        'role-duration-seconds':
                            jobName === 'pointers'
                                ? "${{ inputs.release_tag != '' && (inputs.operation == 'promote-release-order' || inputs.operation == 'promote-ga') && 3600 || 900 }}"
                                : 900,
                        'allowed-account-ids': `\${{ secrets.AWS_ACCOUNT_ID_${upper} }}`,
                        'mask-aws-account-id': true,
                        'unset-current-credentials': true,
                        ...(jobName === 'pointers'
                            ? { 'inline-session-policy': '${{ env.READ_ONLY_SESSION_POLICY }}' }
                            : {}),
                    });
                    const next = job.steps[job.steps.indexOf(awsStep) + 1];
                    // Pods run in their own matrix jobs, so no step needs to
                    // carry on after a failure for the next pod to be tried.
                    expect(awsStep['continue-on-error']).toBeUndefined();
                    expect(next['continue-on-error']).toBeUndefined();
                    if (jobName === 'pointers') {
                        // Each move still needs its own pod's credentials.
                        expect(awsStep.id).toBe(`aws_${pod}`);
                        expect(next.if).toBe(
                            awsStep.if.replace(/ \}\}$/, ` && steps.aws_${pod}.outcome == 'success' }}`)
                        );
                    } else {
                        expect(next.if).toBe(awsStep.if);
                    }
                    expect(next.env).toEqual({
                        AWS_ACCOUNT_ID: `\${{ secrets.AWS_ACCOUNT_ID_${upper} }}`,
                        SDK_ARTIFACT_BUCKET: `\${{ secrets.SDK_ARTIFACT_BUCKET_${upper} }}`,
                    });
                    expect(next.run).toContain(pod);
                    const otherPods = PODS.filter(other => other !== pod);
                    const scoped = JSON.stringify([awsStep, next]);
                    for (const other of otherPods) {
                        expect(scoped).not.toContain(`_${other.toUpperCase()} `);
                    }
                });
                // One matrix job per pod, each attempted whatever the others do.
                expect(job.strategy).toEqual({ 'fail-fast': false, matrix: { pod: PODS } });
                expect(job.env.POD).toBe('${{ matrix.pod }}');
                // Pods are re-selected inside the credentialed job, before
                // any credential step.
                const pods = stepNamed(job, 'Select pods');
                expect(pods.env).toEqual({ POD_LIST: '${{ inputs.pods }}' });
                expect(job.steps.indexOf(pods)).toBeLessThan(job.steps.indexOf(awsSteps[0]));
            }
        });
    });

    describe('candidate workflow', () => {
        const jobs = CANDIDATE.jobs;

        it('orders resolve, verify, upload, stage and release-gate, with credentials only in called jobs', () => {
            expect(Object.keys(jobs)).toEqual([
                'resolve',
                'verify',
                'upload',
                'stage',
                'release-gate',
            ]);
            expect(jobs.resolve.if).toBe(
                "${{ github.repository == 'mParticle/mparticle-web-sdk' && (inputs.release_gate || vars.V3_SHADOW_PODS != '') }}"
            );
            expect(jobs.verify.needs).toBe('resolve');
            expect(jobs.verify.if).toBe("${{ needs.resolve.outputs.found == 'true' }}");
            expect(jobs.verify.environment).toBeUndefined();
            expect(jobs.upload.needs).toEqual(['resolve', 'verify']);
            expect(jobs.upload.if).toBe(
                "${{ needs.verify.outputs.git_parity == 'pass' && (needs.verify.outputs.npm_parity == 'pass' || (!(github.event_name == 'workflow_dispatch' && inputs.release_gate) && needs.verify.outputs.npm_parity != 'fail')) }}"
            );
            expect(jobs.upload.permissions).toEqual({
                actions: 'read',
                contents: 'read',
                'id-token': 'write',
            });
            expect(jobs.stage.needs).toEqual(['resolve', 'verify', 'upload']);
            expect(jobs.stage.permissions).toEqual({ contents: 'read', 'id-token': 'write' });
            expect(jobs['release-gate'].needs).toEqual([
                'resolve',
                'verify',
                'upload',
                'stage',
            ]);
            expect(jobs['release-gate'].permissions).toEqual({});
            expect(CANDIDATE.concurrency).toEqual({
                group: "${{ github.event_name == 'workflow_dispatch' && inputs.release_gate && format('v3-shadow-candidate-gate-{0}', inputs.step1_run_id) || 'v3-shadow-candidate' }}",
                'cancel-in-progress': false,
            });
        });

        it('fails the release-gate job when any candidate job is skipped or fails', () => {
            const script = stepNamed(
                jobs['release-gate'],
                'Require every release-gate job to succeed'
            ).run;
            const base = {
                RESOLVE_RESULT: 'success',
                VERIFY_RESULT: 'success',
                UPLOAD_RESULT: 'success',
                STAGE_RESULT: 'success',
            };
            expect(runScript(script, base).status).toBe(0);
            for (const [key, value] of [
                ['RESOLVE_RESULT', 'failure'],
                ['VERIFY_RESULT', 'skipped'],
                ['UPLOAD_RESULT', 'skipped'],
                ['UPLOAD_RESULT', 'failure'],
                ['STAGE_RESULT', 'skipped'],
                ['STAGE_RESULT', 'failure'],
            ] as const) {
                const result = runScript(script, { ...base, [key]: value });
                expect(result.status).toBe(1);
                expect(result.output).toContain(
                    'Release-gate candidate run requires resolve, verify, upload and stage to succeed'
                );
            }
        });

        it('passes the verified identity to the upload job', () => {
            expect(jobs.upload.with).toEqual({
                run_id: '${{ needs.resolve.outputs.run_id }}',
                artifact_name: '${{ needs.resolve.outputs.artifact_name }}',
                build_id: '${{ needs.resolve.outputs.build_id }}',
                version: '${{ needs.verify.outputs.version }}',
                metadata_sha256: '${{ needs.verify.outputs.metadata_sha256 }}',
                source_sha: '${{ needs.verify.outputs.source_sha }}',
                pods: '${{ needs.resolve.outputs.pods }}',
            });
            expect(Object.keys(UPLOAD_JOB.on.workflow_call.inputs).sort()).toEqual(
                Object.keys(jobs.upload.with).sort()
            );
        });

        it('stages through the pointer job, guarded by the v3-staging tip', () => {
            expect(jobs.stage.with).toEqual({
                operation: 'stage',
                version: '${{ needs.verify.outputs.version }}',
                build_id: '${{ needs.resolve.outputs.build_id }}',
                expected_metadata_sha256: '${{ needs.verify.outputs.metadata_sha256 }}',
                release_tag: '${{ needs.verify.outputs.release_tag }}',
                branches: 'v3-staging',
                pods: '${{ needs.resolve.outputs.pods }}',
                dry_run: false,
                release_gate: "${{ github.event_name == 'workflow_dispatch' && inputs.release_gate }}",
            });
        });

        it('only downloads the artifact of the validated Step 1 run', () => {
            const download = (job: any) =>
                job.steps.find((step: any) => String(step.uses).startsWith('actions/download-artifact@'));
            expect(download(jobs.verify).with).toEqual({
                name: '${{ needs.resolve.outputs.artifact_name }}',
                'run-id': '${{ needs.resolve.outputs.run_id }}',
                'github-token': '${{ github.token }}',
                path: '${{ runner.temp }}/v3-candidate',
            });
            expect(download(UPLOAD_JOB.jobs.upload).with).toEqual({
                name: '${{ inputs.artifact_name }}',
                'run-id': '${{ inputs.run_id }}',
                'github-token': '${{ github.token }}',
                path: '${{ runner.temp }}/v3-candidate',
            });
        });

        it('passes the trigger to the Step 1 check and skips an ineligible run', () => {
            const validate = stepNamed(jobs.resolve, 'Validate the Step 1 run');
            expect(validate.env.RELEASE_PLEASE_ENABLED).toBe(
                '${{ vars.V3_RELEASE_PLEASE_ENABLED }}'
            );
            expect(validate.run).toContain('--trigger "$GITHUB_EVENT_NAME"');
            expect(validate.run).toContain('--release-please-mode "$RELEASE_PLEASE_MODE"');
            expect(validate.run).not.toContain('actions/workflows/staging-step-1.yml');
            expect(validate.run).not.toContain('--workflow-id');
            expect(validate.run).toContain('actions/workflows/v3-release-step-1.yml');
            expect(validate.run).toContain('--v3-workflow-id "$V3_WORKFLOW_ID"');
            expect(stepNamed(jobs.resolve, 'Find the shadow candidate').if).toBe(
                "${{ steps.run.outputs.skip == 'false' }}"
            );
        });

        describe('Step 1 jobs and artifacts', () => {
            let directory: string;
            let ghLog: string;
            let nodeLog: string;
            const script = () => stepNamed(jobs.resolve, 'Validate the Step 1 run').run;
            const resolveWith = (run: Record<string, unknown>, event = 'workflow_dispatch', runId = '123') => {
                const eventPath = path.join(directory, 'event.json');
                fs.writeFileSync(eventPath, JSON.stringify({}));
                fs.writeFileSync(path.join(directory, 'fixture-run.json'), JSON.stringify(run));
                fs.writeFileSync(ghLog, '');
                fs.writeFileSync(nodeLog, '');
                return runScript(script(), {
                    PATH: `${path.join(directory, 'bin')}:${process.env.PATH}`,
                    GITHUB_EVENT_NAME: event,
                    GITHUB_EVENT_PATH: eventPath,
                    GITHUB_REPOSITORY: 'example-org/example-repo',
                    GITHUB_OUTPUT: path.join(directory, 'outputs'),
                    RUNNER_TEMP: directory,
                    STEP1_RUN_ID: runId,
                });
            };

            beforeEach(() => {
                directory = makeTempDirectory('v3-shadow-jobs-');
                ghLog = path.join(directory, 'gh.log');
                nodeLog = path.join(directory, 'node.log');
                const bin = path.join(directory, 'bin');
                fs.mkdirSync(bin);
                // Two pages, as gh --paginate prints them.
                fs.writeFileSync(
                    path.join(bin, 'gh'),
                    [
                        '#!/bin/sh',
                        `echo "$*" >> "${ghLog}"`,
                        'case "$*" in',
                        '  *"/jobs?"*) echo \'{"jobs":[{"name":"a"}]}\'; echo \'{"jobs":[{"name":"b"}]}\' ;;',
                        '  *"/artifacts?"*) echo \'{"artifacts":[{"name":"c"}]}\'; echo \'{"artifacts":[{"name":"d"}]}\' ;;',
                        '  *"/actions/runs/123") cat "$RUNNER_TEMP/fixture-run.json" ;;',
                        '  *"/actions/runs/456") echo \'{"id":456,"run_attempt":3,"conclusion":"failure"}\' ;;',
                        '  *) echo 101 ;;',
                        'esac',
                        '',
                    ].join('\n'),
                    { mode: 0o755 }
                );
                fs.writeFileSync(
                    path.join(bin, 'node'),
                    [
                        '#!/bin/sh',
                        `echo "$*" >> "${nodeLog}"`,
                        'while [ $# -gt 0 ]; do',
                        `  if [ "$1" = --jobs ] || [ "$1" = --artifacts ]; then tr -d '\\n' < "$2" >> "${nodeLog}"; echo >> "${nodeLog}"; fi`,
                        '  shift',
                        'done',
                        'echo skip=true',
                        'echo reason=test',
                        '',
                    ].join('\n'),
                    { mode: 0o755 }
                );
            });

            afterEach(() => {
                fs.rmSync(directory, { recursive: true, force: true });
            });

            it.each([
                ['a completed failed run', 'failure'],
                ['a completed successful run', 'success'],
            ])('passes the run\'s artifacts and the attempt\'s jobs, every page, for %s', (_label, conclusion) => {
                const result = resolveWith({ id: 123, run_attempt: 2, conclusion });
                expect(result.status).toBe(0);
                const calls = fs.readFileSync(ghLog, 'utf8');
                expect(calls).toContain(
                    'api --paginate repos/example-org/example-repo/actions/runs/123/artifacts?per_page=100'
                );
                expect(calls).toContain(
                    'api --paginate repos/example-org/example-repo/actions/runs/123/attempts/2/jobs?per_page=100'
                );
                const [command, artifacts, jobs] = fs.readFileSync(nodeLog, 'utf8').split('\n');
                expect(command).toMatch(
                    /--trigger workflow_dispatch --release-gate false --release-please-mode false --artifacts \S+\/step1-artifacts\.json --jobs \S+\/step1-jobs\.json$/
                );
                expect(JSON.parse(artifacts)).toEqual([{ name: 'c' }, { name: 'd' }]);
                expect(JSON.parse(jobs)).toEqual([{ name: 'a' }, { name: 'b' }]);
                expect(calls).not.toContain('/actions/workflows/staging-step-1.yml');
                expect(command).not.toMatch(/--workflow-id\b/);
            });

            it('fetches the run, then its artifacts and the attempt\'s jobs, for a manual dispatch', () => {
                const result = resolveWith({}, 'workflow_dispatch', '456');
                expect(result.status).toBe(0);
                const calls = fs.readFileSync(ghLog, 'utf8');
                expect(calls).toContain('api repos/example-org/example-repo/actions/runs/456\n');
                expect(calls).toContain(
                    'api --paginate repos/example-org/example-repo/actions/runs/456/artifacts?per_page=100'
                );
                expect(calls).toContain(
                    'api --paginate repos/example-org/example-repo/actions/runs/456/attempts/3/jobs?per_page=100'
                );
                const [command, artifacts, jobs] = fs.readFileSync(nodeLog, 'utf8').split('\n');
                expect(command).toMatch(
                    /--trigger workflow_dispatch --release-gate false --release-please-mode false --artifacts \S+\/step1-artifacts\.json --jobs \S+\/step1-jobs\.json$/
                );
                expect(JSON.parse(artifacts)).toEqual([{ name: 'c' }, { name: 'd' }]);
                expect(JSON.parse(jobs)).toEqual([{ name: 'a' }, { name: 'b' }]);
            });

            it('passes --release-please-mode true for a manual dispatch while V3_RELEASE_PLEASE_ENABLED is true', () => {
                const eventPath = path.join(directory, 'event.json');
                fs.writeFileSync(eventPath, JSON.stringify({}));
                const result = runScript(script(), {
                    PATH: `${path.join(directory, 'bin')}:${process.env.PATH}`,
                    GITHUB_EVENT_NAME: 'workflow_dispatch',
                    GITHUB_EVENT_PATH: eventPath,
                    GITHUB_REPOSITORY: 'example-org/example-repo',
                    GITHUB_OUTPUT: path.join(directory, 'outputs'),
                    RUNNER_TEMP: directory,
                    STEP1_RUN_ID: '456',
                    RELEASE_PLEASE_ENABLED: 'true',
                });
                expect(result.status).toBe(0);
                const [command] = fs.readFileSync(nodeLog, 'utf8').split('\n');
                expect(command).toMatch(
                    /--trigger workflow_dispatch --release-gate false --release-please-mode true --artifacts \S+\/step1-artifacts\.json --jobs \S+\/step1-jobs\.json$/
                );
            });

            it('passes --release-tag to the trigger script on a manual recovery dispatch when release_tag is set', () => {
                const validateRun = stepNamed(jobs.resolve, 'Validate the Step 1 run');
                expect(validateRun.env.RELEASE_TAG).toBe('${{ inputs.release_tag }}');
                const eventPath = path.join(directory, 'event.json');
                fs.writeFileSync(eventPath, JSON.stringify({}));
                const result = runScript(script(), {
                    PATH: `${path.join(directory, 'bin')}:${process.env.PATH}`,
                    GITHUB_EVENT_NAME: 'workflow_dispatch',
                    GITHUB_EVENT_PATH: eventPath,
                    GITHUB_REPOSITORY: 'example-org/example-repo',
                    GITHUB_OUTPUT: path.join(directory, 'outputs'),
                    RUNNER_TEMP: directory,
                    STEP1_RUN_ID: '456',
                    RELEASE_GATE: 'true',
                    RELEASE_PLEASE_ENABLED: 'true',
                    RELEASE_TAG: 'v3.32.0',
                });
                expect(result.status).toBe(1);
                const [command] = fs.readFileSync(nodeLog, 'utf8').split('\n');
                expect(command).toMatch(
                    /--trigger workflow_dispatch --release-gate true --release-please-mode true --artifacts \S+\/step1-artifacts\.json --jobs \S+\/step1-jobs\.json --release-tag v3\.32\.0$/
                );
            });

            itStripsTypes('supports cross-version release_tag pairings and fails closed when release_tag mismatches head_branch', () => {
                const bin = path.join(directory, 'bin');
                const declaredInputs = Object.keys(
                    CANDIDATE.on.workflow_dispatch.inputs
                );
                expect(declaredInputs).toContain('release_tag');
                const dispatchedInputsFile = path.join(
                    directory,
                    'dispatched-inputs.txt'
                );
                fs.writeFileSync(
                    path.join(bin, 'gh'),
                    [
                        '#!/bin/sh',
                        'case "$*" in',
                        '  *"/workflows/v3-shadow-candidate.yml/dispatches"*)',
                        `    : > "${dispatchedInputsFile}"`,
                        '    for arg in "$@"; do',
                        '      case "$arg" in',
                        '        inputs\\[*\\]=*)',
                        '          key="${arg#inputs[}"',
                        '          key="${key%%]=*}"',
                        '          val="${arg#*=}"',
                        `          case ",${declaredInputs.join(',')}," in`,
                        '            *,"$key",*)',
                        `              printf '%s=%s\\n' "$key" "$val" >> "${dispatchedInputsFile}" ;;`,
                        '            *)',
                        '              echo "HTTP 422: Unexpected inputs provided: [\\"$key\\"]" >&2',
                        '              exit 1 ;;',
                        '          esac ;;',
                        '      esac',
                        '    done',
                        '    echo \'{"workflow_run_id":987654}\' ;;',
                        '  *"/actions/runs/987654"*)',
                        '    echo \'{"status":"completed","conclusion":"success","html_url":"https://example.test/runs/987654"}\' ;;',
                        '  *"/workflows/v3-release-step-1.yml"*) echo 102 ;;',
                        '  *"/jobs?"*) echo \'{"jobs":[{"run_id":456,"run_attempt":1,"name":"Perform Release","status":"completed","conclusion":"success"},{"run_id":456,"run_attempt":1,"name":"Package V3 candidate (shadow)","status":"completed","conclusion":"success","started_at":"2026-11-09T20:00:00Z","completed_at":"2026-11-09T20:05:00Z"}]}\' ;;',
                        '  *"/artifacts?"*) echo \'{"artifacts":[{"name":"v3-candidate-456-1","expired":false,"created_at":"2026-11-09T20:02:00Z","workflow_run":{"id":456}}]}\' ;;',
                        '  *"/actions/runs/456") echo \'{"id":456,"run_attempt":1,"status":"completed","conclusion":"success","event":"workflow_dispatch","path":".github/workflows/v3-release-step-1.yml","workflow_id":102,"head_branch":"v3.32.0","display_title":"V3 Release - Step 1","head_repository":{"full_name":"mParticle/mparticle-web-sdk"},"repository":{"full_name":"mParticle/mparticle-web-sdk"}}\' ;;',
                        '  *) echo 101 ;;',
                        'esac',
                        '',
                    ].join('\n'),
                    { mode: 0o755 }
                );
                fs.rmSync(path.join(bin, 'node'), { force: true });
                const eventPath = path.join(directory, 'event.json');
                fs.writeFileSync(eventPath, JSON.stringify({}));
                const outputsPath = path.join(directory, 'outputs');
                const runGate = (
                    releaseTag: string,
                    receiverScript: string = script()
                ) => {
                    fs.writeFileSync(outputsPath, '');
                    return runScript(receiverScript, {
                        PATH: `${bin}:${path.dirname(process.execPath)}:${process.env.PATH}`,
                        GITHUB_EVENT_NAME: 'workflow_dispatch',
                        GITHUB_EVENT_PATH: eventPath,
                        GITHUB_REPOSITORY: 'mParticle/mparticle-web-sdk',
                        GITHUB_OUTPUT: outputsPath,
                        RUNNER_TEMP: directory,
                        STEP1_RUN_ID: '456',
                        RELEASE_GATE: 'true',
                        RELEASE_PLEASE_ENABLED: 'true',
                        RELEASE_TAG: releaseTag,
                    });
                };

                // Pairing 1: an old caller (no release_tag) with the new receiver
                // takes head_branch, logs a warning, and passes.
                const oldCallerNewReceiver = runGate('');
                expect(oldCallerNewReceiver.status).toBe(0);
                expect(oldCallerNewReceiver.output).toContain(
                    '::warning::release_tag was not passed; caller predates release_tag, using Step 1 head_branch (v3.32.0)'
                );
                expect(oldCallerNewReceiver.output).toContain(
                    'release_tag=v3.32.0'
                );
                expect(fs.readFileSync(outputsPath, 'utf8')).toContain(
                    'release_tag=v3.32.0\n'
                );
                expect(fs.readFileSync(outputsPath, 'utf8')).not.toContain(
                    '::warning::'
                );

                // Pairing 2: a new caller (with release_tag) with a receiver that
                // keeps the release_tag input declaration on v3-shadow-candidate.yml
                // (so GitHub accepts the dispatch) but does not pass --release-tag
                // to the check passes.
                const step1Workflow = load(
                    `${WORKFLOW_DIRECTORY}/v3-release-step-1.yml`
                );
                const callerDispatch = stepNamed(
                    step1Workflow.jobs['upload-v3-candidate'],
                    'Dispatch and wait for V3 candidate upload and stage'
                ).run;
                const callerResult = runScript(callerDispatch, {
                    PATH: `${bin}:${path.dirname(process.execPath)}:${process.env.PATH}`,
                    GITHUB_REPOSITORY: 'mParticle/mparticle-web-sdk',
                    GITHUB_OUTPUT: path.join(directory, 'caller-outputs'),
                    GITHUB_STEP_SUMMARY: path.join(directory, 'caller-summary'),
                    STEP1_RUN_ID: '456',
                    RELEASE_TAG: 'v3.32.0',
                    WAIT_TIMEOUT_SECONDS: '30',
                    POLL_INTERVAL_SECONDS: '1',
                    CANCEL_ATTEMPTS: '3',
                    CANCEL_RETRY_SECONDS: '1',
                });
                expect(callerResult.status).toBe(0);
                expect(fs.readFileSync(dispatchedInputsFile, 'utf8')).toContain(
                    'release_tag=v3.32.0\n'
                );
                const receiverWithoutCheck = script().replace(
                    /if \[ -n "\$\{RELEASE_TAG:-\}" \]; then\s+set -- "\$@" --release-tag "\$RELEASE_TAG"\s+fi/,
                    ''
                );
                expect(receiverWithoutCheck).not.toContain('--release-tag');
                const newCallerRolledBackReceiver = runGate(
                    'v3.32.0',
                    receiverWithoutCheck
                );
                expect(newCallerRolledBackReceiver.status).toBe(0);
                expect(newCallerRolledBackReceiver.output).toContain(
                    'release_tag=v3.32.0'
                );

                // Mismatch: when release_tag is given and differs from head_branch,
                // the receiver fails closed.
                const mismatchedTag = runGate('v3.31.0');
                expect(mismatchedTag.status).toBe(1);
                expect(mismatchedTag.output).toContain(
                    'The candidate release_tag must equal the Step 1 run head_branch'
                );

                // Matching new caller and new receiver passes with no warning.
                const matchingTag = runGate('v3.32.0');
                expect(matchingTag.status).toBe(0);
                expect(matchingTag.output).toContain('release_tag=v3.32.0');
                expect(matchingTag.output).not.toContain('::warning::');
            });

            it('fails closed in release-gate mode when the Step 1 plan returns skip=true', () => {
                const eventPath = path.join(directory, 'event.json');
                fs.writeFileSync(eventPath, JSON.stringify({}));
                const result = runScript(script(), {
                    PATH: `${path.join(directory, 'bin')}:${process.env.PATH}`,
                    GITHUB_EVENT_NAME: 'workflow_dispatch',
                    GITHUB_EVENT_PATH: eventPath,
                    GITHUB_REPOSITORY: 'example-org/example-repo',
                    GITHUB_OUTPUT: path.join(directory, 'outputs'),
                    RUNNER_TEMP: directory,
                    STEP1_RUN_ID: '456',
                    RELEASE_GATE: 'true',
                });
                expect(result.status).toBe(1);
                expect(result.output).toContain(
                    'Release-gate mode does not allow skipping the Step 1 run.'
                );
            });

            it.each([
                ['run ID', { id: '1/../2', run_attempt: 2 }],
                ['attempt', { id: 123, run_attempt: 'x' }],
            ])('refuses an invalid %s before calling run-scoped APIs', (_label, run) => {
                for (const conclusion of ['failure', 'success']) {
                    const result = resolveWith({ ...run, conclusion });
                    expect(result.status).toBe(1);
                    expect(result.output).toContain('The Step 1 run has an invalid ID or attempt.');
                    expect(fs.readFileSync(ghLog, 'utf8')).not.toMatch(/\/(jobs|artifacts)/);
                }
            });
        });

        it('checks parity with git and npm before any credential is issued', () => {
            const parity = stepNamed(jobs.verify, 'Check parity with git and npm');
            expect(parity.run).toContain('check-release-parity.ts');
            expect(parity.run).toContain('--npm');
            expect(parity.run).toContain('--summary "$GITHUB_STEP_SUMMARY"');
            expect(parity.run).not.toContain('${{');
            expect(stepNamed(jobs.verify, 'Fetch the release tag').run).toContain(
                'git fetch --no-tags --depth=1 origin "+refs/tags/${RELEASE_TAG}:refs/tags/${RELEASE_TAG}"'
            );
        });

        it('reads npm again for up to 10 minutes in release-gate mode only, inside the verify job timeout', () => {
            const parity = stepNamed(jobs.verify, 'Check parity with git and npm');
            // A dispatch with release_gate=false reads npm once (a window of 0),
            // as before the retry existed.
            expect(parity.env).toEqual({
                RELEASE_TAG: '${{ steps.candidate.outputs.release_tag }}',
                NPM_RETRY_SECONDS:
                    "${{ github.event_name == 'workflow_dispatch' && inputs.release_gate && '600' || '0' }}",
            });
            expect(parity.run).toContain('--npm-retry-seconds "$NPM_RETRY_SECONDS"');
            // The window comes on top of the 15 minutes the other checks had.
            expect(jobs.verify['timeout-minutes']).toBeGreaterThanOrEqual(15 + 600 / 60);
        });

        it('requires npm parity to pass in release-gate mode, so unpublished kits fail the gate', () => {
            const names = jobs.verify.steps.map((step: any) => step.name);
            expect(names.indexOf('Require npm parity in release-gate mode')).toBe(
                names.indexOf('Check parity with git and npm') + 1
            );
            const gate = stepNamed(jobs.verify, 'Require npm parity in release-gate mode');
            expect(gate.if).toBe(
                "${{ github.event_name == 'workflow_dispatch' && inputs.release_gate }}"
            );
            expect(gate.env).toEqual({
                NPM_PARITY: '${{ steps.parity.outputs.npm_parity }}',
            });
            expect(gate.run).not.toContain('${{');

            expect(runScript(gate.run, { NPM_PARITY: 'pass' }).status).toBe(0);
            // check-release-parity.ts reads an E404 for an unpublished kit as
            // pending, which a non-gate recovery dispatch still uploads.
            for (const parity of ['pending', 'unavailable', 'fail', '']) {
                const result = runScript(gate.run, { NPM_PARITY: parity });
                expect(result.status).toBe(1);
                expect(result.output).toContain(
                    `Release-gate mode requires npm parity to pass (got ${parity || 'none'}).`
                );
            }
        });

        it('runs the independent checker on the validated candidate before the parity check', () => {
            const names = jobs.verify.steps.map((step: any) => step.name);
            const check = stepNamed(jobs.verify, 'Check the candidate independently');
            expect(names.indexOf('Check the candidate independently')).toBe(
                names.indexOf('Validate the candidate') + 1
            );
            expect(names.indexOf('Check the candidate independently')).toBeLessThan(
                names.indexOf('Check parity with git and npm')
            );
            expect(check.env).toEqual({
                VERSION: '${{ steps.candidate.outputs.version }}',
                BUILD_ID: '${{ needs.resolve.outputs.build_id }}',
            });
            expect(check.run).toContain('scripts/check-v3-candidate.ts');
            expect(check.run).toContain('"$RUNNER_TEMP/v3-candidate"');
            expect(check.run).toContain('--version "$VERSION"');
            expect(check.run).toContain('--build-id "$BUILD_ID"');
        });

        itStripsTypes('fails the verify job on a candidate the uploader accepts but the checker rejects', () => {
            const directory = makeTempDirectory('v3-shadow-check-');
            try {
                const candidate = buildCandidate();
                writeCandidateDirectory(path.join(directory, 'v3-candidate'), candidate);
                const script = stepNamed(jobs.verify, 'Check the candidate independently').run;
                const result = runScript(script, {
                    RUNNER_TEMP: directory,
                    VERSION: candidate.version,
                    BUILD_ID: candidate.buildId,
                });
                expect(result.status).toBe(1);
                expect(result.output).toContain('V3 candidate check failed');
            } finally {
                fs.rmSync(directory, { recursive: true, force: true });
            }
        });

        itStripsTypes('requires the candidate release_tag to equal the Step 1 run head_branch when resolve outputs release_tag', () => {
            expect(jobs.resolve.outputs.release_tag).toBe(
                '${{ steps.run.outputs.release_tag }}'
            );
            const validateCandidate = stepNamed(jobs.verify, 'Validate the candidate');
            expect(validateCandidate.env).toEqual({
                BUILD_ID: '${{ needs.resolve.outputs.build_id }}',
                EXPECTED_RELEASE_TAG: '${{ needs.resolve.outputs.release_tag }}',
            });
            const directory = makeTempDirectory('v3-shadow-candidate-tag-');
            try {
                const candidate = buildCandidate();
                writeCandidateDirectory(path.join(directory, 'v3-candidate'), candidate);
                const outputs = path.join(directory, 'outputs');
                const runValidate = (expectedReleaseTag: string) => {
                    fs.writeFileSync(outputs, '');
                    return runScript(validateCandidate.run, {
                        RUNNER_TEMP: directory,
                        GITHUB_OUTPUT: outputs,
                        BUILD_ID: candidate.buildId,
                        EXPECTED_RELEASE_TAG: expectedReleaseTag,
                    });
                };

                const matching = runValidate(`v${candidate.version}`);
                expect(matching.status).toBe(0);
                expect(fs.readFileSync(outputs, 'utf8')).toContain(
                    `release_tag=v${candidate.version}\n`
                );

                const branchOrigin = runValidate('');
                expect(branchOrigin.status).toBe(0);

                const mismatched = runValidate('v3.99.0');
                expect(mismatched.status).toBe(1);
                expect(mismatched.output).toContain(
                    `The candidate release_tag (v${candidate.version}) must equal the Step 1 run head_branch (v3.99.0).`
                );
            } finally {
                fs.rmSync(directory, { recursive: true, force: true });
            }
        });

        it.each([['1\n2'], ['0'], ['12a'], ['']])(
            'rejects the dispatch run ID %j before calling GitHub',
            runId => {
                const script = stepNamed(jobs.resolve, 'Validate the Step 1 run').run;
                const result = runScript(script, {
                    GITHUB_EVENT_NAME: 'workflow_dispatch',
                    STEP1_RUN_ID: runId,
                    RUNNER_TEMP: '/nonexistent',
                    PATH: '/usr/bin:/bin',
                });
                expect(result.status).toBe(1);
                expect(result.output).toContain('step1_run_id must be a workflow run ID.');
            }
        );

        it('finds the artifact by exact name and skips cleanly when it is absent', () => {
            const directory = makeTempDirectory('v3-shadow-artifact-');
            try {
                const bin = path.join(directory, 'bin');
                fs.mkdirSync(bin);
                const artifacts = path.join(directory, 'artifacts.json');
                fs.writeFileSync(
                    path.join(bin, 'gh'),
                    `#!/bin/sh\ncat "${artifacts}"\n`,
                    { mode: 0o755 }
                );
                const script = stepNamed(jobs.resolve, 'Find the shadow candidate').run;
                const outputs = path.join(directory, 'outputs');
                const find = (list: unknown[]) => {
                    fs.writeFileSync(artifacts, JSON.stringify({ artifacts: list }));
                    fs.writeFileSync(outputs, '');
                    const result = runScript(script, {
                        PATH: `${bin}:${process.env.PATH}`,
                        GITHUB_OUTPUT: outputs,
                        GITHUB_REPOSITORY: 'example-org/example-repo',
                        RUN_ID: '1',
                        ARTIFACT_NAME: 'v3-candidate-1-1',
                    });
                    expect(result.status).toBe(0);
                    return fs.readFileSync(outputs, 'utf8');
                };
                expect(find([{ name: 'v3-candidate-1-1', expired: false }])).toBe('found=true\n');
                expect(find([{ name: 'v3-candidate-1-1', expired: true }])).toBe('found=false\n');
                expect(find([{ name: 'v3-candidate-1-2', expired: false }])).toBe('found=false\n');
                expect(find([])).toBe('found=false\n');

                fs.writeFileSync(artifacts, JSON.stringify({ artifacts: [] }));
                const gatedMissing = runScript(script, {
                    PATH: `${bin}:${process.env.PATH}`,
                    GITHUB_OUTPUT: outputs,
                    GITHUB_REPOSITORY: 'example-org/example-repo',
                    RUN_ID: '1',
                    ARTIFACT_NAME: 'v3-candidate-1-1',
                    RELEASE_GATE: 'true',
                });
                expect(gatedMissing.status).toBe(1);
                expect(gatedMissing.output).toContain(
                    'Release-gate mode requires exactly one unexpired shadow candidate artifact.'
                );
            } finally {
                fs.rmSync(directory, { recursive: true, force: true });
            }
        });

        itStripsTypes('requires all production pods in Select pods when release_gate is true', () => {
            const directory = makeTempDirectory('v3-shadow-candidate-pods-');
            try {
                const outputs = path.join(directory, 'outputs');
                const script = stepNamed(jobs.resolve, 'Select pods').run;
                fs.writeFileSync(outputs, '');
                expect(
                    runScript(script, {
                        POD_LIST: 'qa',
                        RELEASE_GATE: 'false',
                        GITHUB_OUTPUT: outputs,
                    }).status
                ).toBe(0);
                expect(fs.readFileSync(outputs, 'utf8')).toContain('pods=qa\n');

                fs.writeFileSync(outputs, '');
                const missingProd = runScript(script, {
                    POD_LIST: 'qa,us1',
                    RELEASE_GATE: 'true',
                    GITHUB_OUTPUT: outputs,
                });
                expect(missingProd.status).toBe(1);
                expect(missingProd.output).toContain(
                    'Release-gate mode requires all production pods (us1, us2, st1, eu1, au1)'
                );

                fs.writeFileSync(outputs, '');
                const allProd = runScript(script, {
                    POD_LIST: 'us1,us2,st1,eu1,au1',
                    RELEASE_GATE: 'true',
                    GITHUB_OUTPUT: outputs,
                });
                expect(allProd.status).toBe(0);
                expect(fs.readFileSync(outputs, 'utf8')).toContain(
                    'pods=us1,us2,st1,eu1,au1\n'
                );
            } finally {
                fs.rmSync(directory, { recursive: true, force: true });
            }
        });
    });

    describe('upload job', () => {
        const job = UPLOAD_JOB.jobs.upload;

        it('uploads create-only, bound to the verified identity, in its own Environment', () => {
            expect(Object.keys(UPLOAD_JOB.jobs)).toEqual(['upload']);
            expect(job.environment).toBe('v3-candidate-upload');
            expect(job.env).toMatchObject({
                BUILD_ID: '${{ inputs.build_id }}',
                CANDIDATE_VERSION: '${{ inputs.version }}',
                METADATA_SHA256: '${{ inputs.metadata_sha256 }}',
                SOURCE_SHA: '${{ inputs.source_sha }}',
            });
            const uploads = job.steps.filter((step: any) =>
                String(step.name).startsWith('Upload the candidate (')
            );
            expect(uploads).toHaveLength(PODS.length);
            for (const step of uploads) {
                for (const flag of [
                    '--expected-version "$CANDIDATE_VERSION"',
                    '--expected-build-id "$BUILD_ID"',
                    '--expected-metadata-sha256 "$METADATA_SHA256"',
                    '--expected-source-sha "$SOURCE_SHA"',
                ]) {
                    expect(step.run).toContain(flag);
                }
                expect(step.run).not.toContain('--dry-run');
            }
        });

        it('does no work after selection in an unselected pod\'s job', () => {
            const selection = job.steps.findIndex((step: any) => step.name === 'Select pods');
            expect(selection).toBeGreaterThan(0);
            for (const step of job.steps.slice(selection + 1)) {
                expect(step.if).toMatch(/steps\.pods\.outputs(\[matrix\.pod\]|\.[a-z0-9]+) == 'true'/);
            }
        });

        it('fetches and checks the candidate only in a selected pod\'s job, and summarizes that pod', () => {
            for (const name of [
                'Download the candidate from the Step 1 run',
                'Re-validate the candidate after the job boundary',
            ]) {
                expect(stepNamed(job, name).if).toBe("${{ steps.pods.outputs[matrix.pod] == 'true' }}");
            }
            const summary = stepNamed(job, 'Summarize the pod');
            expect(summary.if).toBe("${{ always() && steps.pods.outputs[matrix.pod] == 'true' }}");
            expect(summary.run).toContain('--pods "$POD"');
        });
    });

    describe('pointer job', () => {
        const job = POINTER_JOB.jobs.pointers;

        it('moves pointers in its own Environment after re-checking the release branches', () => {
            expect(Object.keys(POINTER_JOB.jobs)).toEqual(['pointers']);
            expect(job.environment).toBe('v3-release-promote');
            expect(job.concurrency).toBeUndefined();
            const recheck = stepNamed(job, 'Re-check the release branches');
            expect(recheck.run).toContain('shadow-release-trigger.ts branches');
            const moves = job.steps.filter((step: any) => String(step.name).startsWith('Move pointers ('));
            expect(moves).toHaveLength(PODS.length);
            for (const step of moves) {
                expect(step.if).toContain("steps.branch.outputs.matches == 'true'");
                expect(step.run).toMatch(/^bash scripts\/v3-release\/promote-from-workflow\.sh [a-z0-9]+$/);
            }
        });

        it('requires the branch tips only for a release-driven move', () => {
            expect(job.env).toMatchObject({
                OPERATION: '${{ inputs.operation }}',
                EXPECTED_METADATA_SHA256: '${{ inputs.expected_metadata_sha256 }}',
                REQUIRE_BRANCH_TIPS: "${{ inputs.release_tag != '' && inputs.branches || '' }}",
                WAIT_FOR_STAGING_SECONDS: "${{ inputs.release_tag != '' && '1800' || '' }}",
                DRY_RUN: '${{ inputs.dry_run }}',
                RELEASE_GATE: '${{ inputs.release_gate }}',
                ALLOW_DOWNGRADE: '${{ inputs.allow_downgrade }}',
                ALLOW_REBUILD: '${{ inputs.allow_rebuild }}',
                ALLOW_UPGRADE: '${{ inputs.allow_upgrade }}',
            });
            const inputs = POINTER_JOB.on.workflow_call.inputs;
            expect(inputs.dry_run).toEqual({ required: true, type: 'boolean' });
            expect(inputs.release_gate).toMatchObject({ type: 'boolean', default: false });
            expect(inputs.allow_downgrade).toMatchObject({ type: 'boolean', default: false });
            expect(inputs.allow_rebuild).toMatchObject({ type: 'boolean', default: false });
            expect(inputs.allow_upgrade).toMatchObject({ type: 'boolean', default: false });
        });

        it('fails closed in release-gate mode when the release branch does not point at the release tag', () => {
            const directory = makeTempDirectory('v3-shadow-pointer-recheck-');
            try {
                const bin = path.join(directory, 'bin');
                const outputs = path.join(directory, 'outputs');
                fs.mkdirSync(bin);
                fs.writeFileSync(
                    path.join(bin, 'node'),
                    [
                        '#!/bin/sh',
                        'printf "matches=%s\\n" "${FAKE_MATCHES:-false}"',
                        'echo "mismatched=v3-staging"',
                        '',
                    ].join('\n'),
                    { mode: 0o755 }
                );
                const script = stepNamed(job, 'Re-check the release branches').run;
                const runRecheck = (env: Record<string, string>) => {
                    fs.writeFileSync(outputs, '');
                    return runScript(script, {
                        PATH: `${bin}:${process.env.PATH}`,
                        RUNNER_TEMP: directory,
                        GITHUB_OUTPUT: outputs,
                        RELEASE_TAG: 'v3.32.0',
                        BRANCHES: 'v3-staging',
                        DRY_RUN: 'false',
                        RELEASE_GATE: 'false',
                        ...env,
                    });
                };

                const nonGateMismatch = runRecheck({ RELEASE_GATE: 'false' });
                expect(nonGateMismatch.status).toBe(0);
                expect(nonGateMismatch.output).toContain(
                    '::notice::The release branches no longer point at v3.32.0; no pointer changes.'
                );

                const gateMismatch = runRecheck({ RELEASE_GATE: 'true' });
                expect(gateMismatch.status).toBe(1);
                expect(gateMismatch.output).toContain(
                    'Release-gate mode requires v3-staging to point at v3.32.0; no pointer changes.'
                );

                const gateMatch = runRecheck({
                    RELEASE_GATE: 'true',
                    FAKE_MATCHES: 'true',
                });
                expect(gateMatch.status).toBe(0);
                expect(fs.readFileSync(outputs, 'utf8')).toContain('matches=true\n');

                const gateDryRun = runRecheck({
                    RELEASE_GATE: 'true',
                    DRY_RUN: 'true',
                    FAKE_MATCHES: 'true',
                });
                expect(gateDryRun.status).toBe(1);
                expect(gateDryRun.output).toContain(
                    'Release-gate mode does not allow dry_run=true.'
                );

                const gateMissingTag = runRecheck({
                    RELEASE_GATE: 'true',
                    RELEASE_TAG: '',
                });
                expect(gateMissingTag.status).toBe(1);
                expect(gateMissingTag.output).toContain(
                    'Release-gate mode requires release_tag and branches.'
                );
            } finally {
                fs.rmSync(directory, { recursive: true, force: true });
            }
        });

        it('assumes read-only sessions for show and status, and the role itself otherwise', () => {
            const expression: string = job.env.READ_ONLY_SESSION_POLICY;
            const match = /^\$\{\{ \(inputs\.operation == 'show' \|\| inputs\.operation == 'status'\) && '(\{.*\})' \|\| '' \}\}$/.exec(
                expression
            );
            expect(match).not.toBeNull();
            expect(JSON.parse(match[1])).toEqual({
                Version: '2012-10-17',
                Statement: [{ Effect: 'Allow', Action: ['s3:GetObject', 's3:ListBucket'], Resource: '*' }],
            });
            const awsSteps = job.steps.filter((step: any) => String(step.uses).startsWith('aws-actions/'));
            expect(awsSteps).toHaveLength(PODS.length);
            for (const step of awsSteps) {
                expect(step.with['inline-session-policy']).toBe('${{ env.READ_ONLY_SESSION_POLICY }}');
            }
        });

        it('leaves room for the staging wait and the pod inside the job timeout', () => {
            const podMinutes = 4;
            const waitMinutes = 1800 / 60;
            expect(job['timeout-minutes']).toBeGreaterThanOrEqual(waitMinutes + podMinutes + 10);
            // A release-driven move's credentials outlast the wait and the move.
            const durations = job.steps
                .filter((step: any) => String(step.uses).startsWith('aws-actions/'))
                .map((step: any) => step.with['role-duration-seconds']);
            expect(durations).toHaveLength(PODS.length);
            for (const duration of durations) {
                const release = Number(/&& (\d+) \|\|/.exec(String(duration))[1]);
                expect(waitMinutes + podMinutes).toBeLessThan(release / 60);
            }
        });

        it('does no work after selection in an unselected pod\'s job', () => {
            const selection = job.steps.findIndex((step: any) => step.name === 'Select pods');
            expect(selection).toBeGreaterThan(0);
            for (const step of job.steps.slice(selection + 1)) {
                expect(step.if).toMatch(/steps\.pods\.outputs(\[matrix\.pod\]|\.[a-z0-9]+) == 'true'/);
            }
        });

        it('summarizes each pod in its own job', () => {
            const summary = stepNamed(job, 'Summarize the pod');
            expect(summary.if).toBe(
                "${{ always() && (steps.branch.outputs.matches == 'true' || inputs.release_gate) && steps.pods.outputs[matrix.pod] == 'true' }}"
            );
            expect(summary.run).toContain('--pods "$POD"');
        });

        itStripsTypes('passes Summarize the pod when an already-staged pointer is re-staged, and fails when no record was written', () => {
            const directory = makeTempDirectory('v3-shadow-pointer-summary-');
            try {
                const progressFile = path.join(directory, 'v3-release-progress.jsonl');
                const summaryFile = path.join(directory, 'step-summary.md');
                const script = stepNamed(job, 'Summarize the pod').run;
                const runSummary = () => {
                    fs.writeFileSync(summaryFile, '');
                    return runScript(script, {
                        RUNNER_TEMP: directory,
                        GITHUB_STEP_SUMMARY: summaryFile,
                        POD: 'us1',
                    });
                };

                const missing = runSummary();
                expect(missing.status).toBe(1);
                expect(missing.output).toContain('Not attempted: us1');

                const pointer = {
                    version: '3.32.0',
                    buildId: '42638277207-1',
                    metadataSha256: 'a'.repeat(64),
                };
                fs.writeFileSync(
                    progressFile,
                    `${JSON.stringify({
                        pod: 'us1',
                        operation: 'stage',
                        status: 'succeeded',
                        transitions: [
                            {
                                channel: 'v3-staging',
                                before: pointer,
                                after: pointer,
                                status: 'unchanged',
                            },
                        ],
                        releaseIndex: {
                            version: '3.32.0',
                            buildId: '42638277207-1',
                            before: 'build 42638277207-1',
                            status: 'unchanged',
                        },
                    })}\n`
                );
                const restaged = runSummary();
                expect(restaged.status).toBe(0);
                expect(restaged.output).toContain('Changed pods: none');
                expect(restaged.output).toContain('Failed pods: none');
                expect(restaged.output).toContain('[unchanged]');
            } finally {
                fs.rmSync(directory, { recursive: true, force: true });
            }
        });
    });

    describe('promote workflow', () => {
        const jobs = PROMOTE.jobs;

        it('passes only the split V3 Step 2 and Step 3 IDs to the plan', () => {
            const plan = stepNamed(jobs.resolve, 'Plan from the release run or the dispatch inputs').run;
            for (const step of [2, 3]) {
                expect(plan).toContain(`actions/workflows/v3-release-step-${step}.yml`);
                expect(plan).not.toContain(`actions/workflows/staging-step-${step}.yml`);
                expect(plan).not.toContain(`--step${step}-workflow-id`);
            }
            expect(plan).toContain('--v3-step2-workflow-id "$V3_STEP2_ID"');
            expect(plan).toContain('--v3-step3-workflow-id "$V3_STEP3_ID"');
        });

        it('plans without credentials, then moves every pointer through the pointer job', () => {
            expect(Object.keys(jobs)).toEqual(['resolve', 'promote']);
            expect(jobs.promote.needs).toBe('resolve');
            expect(jobs.promote.if).toBe("${{ needs.resolve.outputs.skip == 'false' }}");
            expect(jobs.promote.permissions).toEqual({ contents: 'read', 'id-token': 'write' });
            expect(PROMOTE.concurrency).toBeUndefined();
            expect(jobs.promote.with).toEqual({
                operation: '${{ needs.resolve.outputs.operation }}',
                channel: '${{ needs.resolve.outputs.channel }}',
                version: '${{ needs.resolve.outputs.version }}',
                build_id: '${{ needs.resolve.outputs.build_id }}',
                release_tag: '${{ needs.resolve.outputs.release_tag }}',
                branches: '${{ needs.resolve.outputs.branches }}',
                pods: '${{ needs.resolve.outputs.pods }}',
                dry_run: "${{ needs.resolve.outputs.dry_run == 'true' }}",
                allow_downgrade: "${{ needs.resolve.outputs.allow_downgrade == 'true' }}",
                allow_rebuild: "${{ needs.resolve.outputs.allow_rebuild == 'true' }}",
                allow_upgrade: "${{ needs.resolve.outputs.allow_upgrade == 'true' }}",
            });
        });

        describe('release run plan', () => {
            let directory: string;
            let ghLog: string;
            let nodeLog: string;
            const script = () =>
                stepNamed(jobs.resolve, 'Plan from the release run or the dispatch inputs').run;
            const planFor = (run: Record<string, unknown>) => {
                const eventPath = path.join(directory, 'event.json');
                fs.writeFileSync(eventPath, JSON.stringify({ workflow_run: run }));
                fs.writeFileSync(ghLog, '');
                fs.writeFileSync(nodeLog, '');
                return runScript(script(), {
                    PATH: `${path.join(directory, 'bin')}:${process.env.PATH}`,
                    GITHUB_EVENT_NAME: 'workflow_run',
                    GITHUB_EVENT_PATH: eventPath,
                    GITHUB_REPOSITORY: 'example-org/example-repo',
                    GITHUB_OUTPUT: path.join(directory, 'outputs'),
                    RUNNER_TEMP: directory,
                    RELEASE_PLEASE_ENABLED: 'true',
                });
            };

            beforeEach(() => {
                directory = makeTempDirectory('v3-shadow-promote-plan-');
                ghLog = path.join(directory, 'gh.log');
                nodeLog = path.join(directory, 'node.log');
                const bin = path.join(directory, 'bin');
                fs.mkdirSync(bin);
                // Two pages of jobs, as gh --paginate prints them.
                fs.writeFileSync(
                    path.join(bin, 'gh'),
                    [
                        '#!/bin/sh',
                        `echo "$*" >> "${ghLog}"`,
                        'case "$*" in',
                        '  *"/jobs?"*) echo \'{"jobs":[{"name":"a"}]}\'; echo \'{"jobs":[{"name":"b"}]}\' ;;',
                        '  *) echo 101 ;;',
                        'esac',
                        '',
                    ].join('\n'),
                    { mode: 0o755 }
                );
                fs.writeFileSync(
                    path.join(bin, 'node'),
                    [
                        '#!/bin/sh',
                        `echo "$*" >> "${nodeLog}"`,
                        'while [ $# -gt 0 ]; do',
                        `  if [ "$1" = --jobs ]; then tr -d '\\n' < "$2" >> "${nodeLog}"; echo >> "${nodeLog}"; fi`,
                        '  shift',
                        'done',
                        'echo step=3',
                        'echo skip=true',
                        'echo reason=test',
                        '',
                    ].join('\n'),
                    { mode: 0o755 }
                );
            });

            afterEach(() => {
                fs.rmSync(directory, { recursive: true, force: true });
            });

            it('passes the release run attempt\'s jobs, every page, to the plan', () => {
                const result = planFor({ id: 123, run_attempt: 2, conclusion: 'success' });
                expect(result.status).toBe(0);
                expect(fs.readFileSync(ghLog, 'utf8')).toContain(
                    'api --paginate repos/example-org/example-repo/actions/runs/123/attempts/2/jobs?per_page=100'
                );
                const [command, jobsList] = fs.readFileSync(nodeLog, 'utf8').split('\n');
                expect(command).toMatch(
                    /release-step .* --release-please-mode true --release-order-branches-retired false --jobs \S+\/release-jobs\.json$/
                );
                expect(JSON.parse(jobsList)).toEqual([{ name: 'a' }, { name: 'b' }]);
                expect(fs.readFileSync(path.join(directory, 'outputs'), 'utf8')).toBe('skip=true\n');
            });

            it.each([
                ['run ID', { id: '1/../2', run_attempt: 2 }],
                ['attempt', { id: 123, run_attempt: 'x' }],
            ])('refuses an invalid %s before reading the attempt\'s jobs', (_label, run) => {
                const result = planFor({ ...run, conclusion: 'success' });
                expect(result.status).toBe(1);
                expect(result.output).toContain('The release run has an invalid ID or attempt.');
                expect(fs.readFileSync(ghLog, 'utf8')).not.toContain('/jobs?');
                expect(fs.readFileSync(nodeLog, 'utf8')).toBe('');
            });
        });

        describe('dispatch plan', () => {
            let directory: string;
            let outputs: string;
            const script = () =>
                stepNamed(jobs.resolve, 'Plan from the release run or the dispatch inputs').run;
            const inputs = {
                GITHUB_EVENT_NAME: 'workflow_dispatch',
                INPUT_OPERATION: 'rollback',
                INPUT_CHANNEL: 'ga',
                INPUT_VERSION: '3.4.1',
                INPUT_BUILD_ID: '100-1',
                INPUT_DRY_RUN: 'true',
                INPUT_ALLOW_DOWNGRADE: 'true',
                INPUT_ALLOW_REBUILD: 'false',
                INPUT_ALLOW_UPGRADE: 'false',
            };

            beforeEach(() => {
                directory = makeTempDirectory('v3-shadow-plan-');
                outputs = path.join(directory, 'outputs');
                fs.writeFileSync(outputs, '');
            });

            afterEach(() => {
                fs.rmSync(directory, { recursive: true, force: true });
            });

            it('passes validated inputs through', () => {
                const result = runScript(script(), { ...inputs, GITHUB_OUTPUT: outputs });
                expect(result.status).toBe(0);
                expect(fs.readFileSync(outputs, 'utf8')).toBe(
                    [
                        'skip=false',
                        'operation=rollback',
                        'channel=ga',
                        'version=3.4.1',
                        'build_id=100-1',
                        'dry_run=true',
                        'allow_downgrade=true',
                        'allow_rebuild=false',
                        'allow_upgrade=false',
                        'release_tag=',
                        'branches=',
                        '',
                    ].join('\n')
                );
            });

            it.each([
                ['an unknown operation', { INPUT_OPERATION: 'delete' }],
                ['an unknown channel', { INPUT_CHANNEL: 'production' }],
                ['a V2 version', { INPUT_VERSION: '2.30.0' }],
                ['an injected version', { INPUT_VERSION: '3.4.1\nskip=false' }],
                ['an unsafe build ID', { INPUT_BUILD_ID: '../1' }],
                ['a non-boolean dry run', { INPUT_DRY_RUN: 'yes' }],
                ['a non-boolean allow_downgrade', { INPUT_ALLOW_DOWNGRADE: '1' }],
                ['allow_downgrade outside rollback', { INPUT_OPERATION: 'promote-ga' }],
                ['a non-boolean allow_upgrade', { INPUT_ALLOW_UPGRADE: 'yes' }],
                [
                    'allow_upgrade outside rollback',
                    { INPUT_OPERATION: 'promote-ga', INPUT_ALLOW_DOWNGRADE: 'false', INPUT_ALLOW_UPGRADE: 'true' },
                ],
                ['allow_rebuild on show', { INPUT_OPERATION: 'show', INPUT_ALLOW_DOWNGRADE: 'false', INPUT_ALLOW_REBUILD: 'true' }],
            ])('rejects %s', (_label, overrides) => {
                const result = runScript(script(), {
                    ...inputs,
                    ...overrides,
                    GITHUB_OUTPUT: outputs,
                });
                expect(result.status).not.toBe(0);
                expect(fs.readFileSync(outputs, 'utf8')).toBe('');
            });

            it('plans rollback-all for every channel with allow_downgrade, ignoring the channel input', () => {
                const result = runScript(script(), {
                    ...inputs,
                    INPUT_OPERATION: 'rollback-all',
                    INPUT_CHANNEL: 'choose-a-channel',
                    INPUT_BUILD_ID: '',
                    GITHUB_OUTPUT: outputs,
                });
                expect(result.status).toBe(0);
                const planned = fs.readFileSync(outputs, 'utf8');
                expect(planned).toContain('operation=rollback-all\n');
                expect(planned).toContain('channel=\n');
                expect(planned).toContain('allow_downgrade=true\n');
            });

            it('passes allow_rebuild through for rollback-all', () => {
                const result = runScript(script(), {
                    ...inputs,
                    INPUT_OPERATION: 'rollback-all',
                    INPUT_ALLOW_DOWNGRADE: 'false',
                    INPUT_ALLOW_REBUILD: 'true',
                    GITHUB_OUTPUT: outputs,
                });
                expect(result.status).toBe(0);
                expect(fs.readFileSync(outputs, 'utf8')).toContain('allow_rebuild=true');
            });

            it('rejects allow_upgrade on rollback-all', () => {
                const result = runScript(script(), {
                    ...inputs,
                    INPUT_OPERATION: 'rollback-all',
                    INPUT_ALLOW_UPGRADE: 'true',
                    GITHUB_OUTPUT: outputs,
                });
                expect(result.status).not.toBe(0);
                expect(fs.readFileSync(outputs, 'utf8')).toBe('');
            });

            it('plans status for every channel, ignoring the channel input', () => {
                const result = runScript(script(), {
                    ...inputs,
                    INPUT_OPERATION: 'status',
                    INPUT_CHANNEL: 'choose-a-channel',
                    INPUT_VERSION: '',
                    INPUT_BUILD_ID: '',
                    INPUT_ALLOW_DOWNGRADE: 'false',
                    GITHUB_OUTPUT: outputs,
                });
                expect(result.status).toBe(0);
                const planned = fs.readFileSync(outputs, 'utf8');
                expect(planned).toContain('operation=status\n');
                expect(planned).toContain('channel=\n');
            });

            it('rejects allow_rebuild on status', () => {
                const result = runScript(script(), {
                    ...inputs,
                    INPUT_OPERATION: 'status',
                    INPUT_ALLOW_DOWNGRADE: 'false',
                    INPUT_ALLOW_REBUILD: 'true',
                    GITHUB_OUTPUT: outputs,
                });
                expect(result.status).not.toBe(0);
                expect(fs.readFileSync(outputs, 'utf8')).toBe('');
            });

            it('accepts allow_rebuild on rollback, to switch builds of the version a channel serves', () => {
                const result = runScript(script(), {
                    ...inputs,
                    INPUT_ALLOW_DOWNGRADE: 'false',
                    INPUT_ALLOW_REBUILD: 'true',
                    GITHUB_OUTPUT: outputs,
                });
                expect(result.status).toBe(0);
                expect(fs.readFileSync(outputs, 'utf8')).toContain('allow_rebuild=true');
            });

            it.each([['show'], ['promote-release-order'], ['rollback']])(
                'rejects %s while the channel placeholder is selected',
                operation => {
                    const result = runScript(script(), {
                        ...inputs,
                        INPUT_OPERATION: operation,
                        INPUT_CHANNEL: 'choose-a-channel',
                        INPUT_ALLOW_DOWNGRADE: operation === 'rollback' ? 'true' : 'false',
                        GITHUB_OUTPUT: outputs,
                    });
                    expect(result.status).toBe(1);
                    expect(result.output).toContain(
                        `${operation} needs a channel: choose one in the channel input.`
                    );
                    expect(fs.readFileSync(outputs, 'utf8')).toBe('');
                }
            );

            it.each([['stage'], ['promote-ga']])(
                'ignores the channel input for %s',
                operation => {
                    for (const channel of ['choose-a-channel', 'ga']) {
                        fs.writeFileSync(outputs, '');
                        const result = runScript(script(), {
                            ...inputs,
                            INPUT_OPERATION: operation,
                            INPUT_CHANNEL: channel,
                            INPUT_ALLOW_DOWNGRADE: 'false',
                            GITHUB_OUTPUT: outputs,
                        });
                        expect(result.status).toBe(0);
                        const lines = fs.readFileSync(outputs, 'utf8').split('\n');
                        expect(lines).toContain(`operation=${operation}`);
                        expect(lines).toContain('channel=');
                    }
                }
            );
        });

        describe('pod selection', () => {
            let directory: string;
            let outputs: string;
            const select = (event: string, podList: string) => {
                fs.writeFileSync(outputs, '');
                const result = runScript(stepNamed(jobs.resolve, 'Select pods').run, {
                    GITHUB_EVENT_NAME: event,
                    POD_LIST: podList,
                    GITHUB_OUTPUT: outputs,
                });
                return { status: result.status, outputs: fs.readFileSync(outputs, 'utf8') };
            };

            beforeEach(() => {
                directory = makeTempDirectory('v3-shadow-pods-');
                outputs = path.join(directory, 'outputs');
            });

            afterEach(() => {
                fs.rmSync(directory, { recursive: true, force: true });
            });

            it('reads the dispatch input, or the repository variable for a release run', () => {
                expect(stepNamed(jobs.resolve, 'Select pods').env).toEqual({
                    POD_LIST: "${{ github.event_name == 'workflow_dispatch' && inputs.pods || vars.V3_SHADOW_PODS }}",
                });
            });

            itStripsTypes('expands all-production to every production pod on dispatch', () => {
                expect(select('workflow_dispatch', 'all-production')).toEqual({
                    status: 0,
                    outputs: [
                        'pods=us1,us2,st1,eu1,au1',
                        'qa=false',
                        ...PODS.filter(pod => pod !== 'qa').map(pod => `${pod}=true`),
                        '',
                    ].join('\n'),
                });
            });

            itStripsTypes.each([['qa'], ['us1'], ['au1']])('selects the single dispatched pod %s', pod => {
                const result = select('workflow_dispatch', pod);
                expect(result.status).toBe(0);
                expect(result.outputs.split('\n')[0]).toBe(`pods=${pod}`);
            });

            itStripsTypes('keeps the release-run pod list as it was, with no all-production alias', () => {
                const result = select('workflow_run', 'qa,us1');
                expect(result.status).toBe(0);
                expect(result.outputs.split('\n')[0]).toBe('pods=qa,us1');
                expect(select('workflow_run', 'all-production')).toEqual({ status: 1, outputs: '' });
            });
        });

        it('maps each operation onto the promoter', () => {
            const directory = makeTempDirectory('v3-shadow-map-');
            try {
                const bin = path.join(directory, 'bin');
                const log = path.join(directory, 'node.log');
                fs.mkdirSync(bin);
                fs.writeFileSync(path.join(bin, 'node'), `#!/bin/sh\necho "$*" >> "${log}"\n`, {
                    mode: 0o755,
                });
                const base = {
                    PATH: `${bin}:${process.env.PATH}`,
                    RUNNER_TEMP: directory,
                    CHANNEL: '',
                    RELEASE_VERSION: '',
                    BUILD_ID: '',
                    EXPECTED_METADATA_SHA256: '',
                    REQUIRE_BRANCH_TIPS: '',
                    ALLOW_DOWNGRADE: 'false',
                    ALLOW_REBUILD: 'false',
                    DRY_RUN: 'false',
                };
                const map = (env: Record<string, string>) => {
                    fs.writeFileSync(log, '');
                    const result = runScript('bash scripts/v3-release/promote-from-workflow.sh qa', {
                        ...base,
                        ...env,
                    });
                    expect(result.status).toBe(0);
                    return fs
                        .readFileSync(log, 'utf8')
                        .trim()
                        .replace('--experimental-strip-types scripts/v3-release/promote-v3-release.ts ', '')
                        .replace(` --pod qa --progress-file ${directory}/v3-release-progress.jsonl`, '');
                };
                expect(
                    map({
                        OPERATION: 'promote-release-order',
                        CHANNEL: 'v3-release-order-b',
                        RELEASE_VERSION: '3.5.0',
                        REQUIRE_BRANCH_TIPS: 'v3-release-order-b',
                    })
                ).toBe(
                    'promote --from v3-staging --to v3-release-order-b --version 3.5.0 --require-branch-tip v3-release-order-b'
                );
                expect(
                    map({
                        OPERATION: 'promote-ga',
                        RELEASE_VERSION: '3.5.0',
                        REQUIRE_BRANCH_TIPS: 'main,v3-release-order-a',
                    })
                ).toBe('promote-ga --version 3.5.0 --require-branch-tip main --require-branch-tip v3-release-order-a');
                expect(
                    map({
                        OPERATION: 'stage',
                        RELEASE_VERSION: '3.5.0',
                        BUILD_ID: '9-1',
                        WAIT_FOR_STAGING_SECONDS: '480',
                    })
                ).toBe('stage --version 3.5.0 --build-id 9-1');
                // Every pod in the job draws on one deadline, set by the first.
                const deadlineFile = path.join(directory, 'v3-staging-wait-deadline');
                expect(fs.existsSync(deadlineFile)).toBe(false);
                expect(
                    map({
                        OPERATION: 'promote-ga',
                        RELEASE_VERSION: '3.5.0',
                        WAIT_FOR_STAGING_SECONDS: '480',
                    })
                ).toMatch(/^promote-ga --version 3\.5\.0 --wait-for-staging (479|480)$/);
                const deadline = Number(fs.readFileSync(deadlineFile, 'utf8'));
                expect(deadline - Math.floor(Date.now() / 1000)).toBeGreaterThan(470);
                fs.writeFileSync(deadlineFile, `${Math.floor(Date.now() / 1000) + 120}\n`);
                expect(
                    map({
                        OPERATION: 'promote-release-order',
                        CHANNEL: 'v3-release-order-a',
                        RELEASE_VERSION: '3.5.0',
                        WAIT_FOR_STAGING_SECONDS: '480',
                    })
                ).toMatch(/^promote --from v3-staging --to v3-release-order-a --version 3\.5\.0 --wait-for-staging (119|120)$/);
                fs.writeFileSync(deadlineFile, `${Math.floor(Date.now() / 1000) - 1}\n`);
                expect(
                    map({
                        OPERATION: 'promote-ga',
                        RELEASE_VERSION: '3.5.0',
                        WAIT_FOR_STAGING_SECONDS: '480',
                    })
                ).toBe('promote-ga --version 3.5.0');
                expect(
                    map({
                        OPERATION: 'rollback',
                        CHANNEL: 'ga',
                        RELEASE_VERSION: '3.4.1',
                        BUILD_ID: '100-1',
                        ALLOW_DOWNGRADE: 'true',
                        DRY_RUN: 'true',
                    })
                ).toBe('rollback --channel ga --version 3.4.1 --build-id 100-1 --allow-downgrade --dry-run');
                // With no build ID the promoter looks it up in the release index.
                expect(
                    map({
                        OPERATION: 'rollback',
                        CHANNEL: 'ga',
                        RELEASE_VERSION: '3.4.1',
                        ALLOW_DOWNGRADE: 'true',
                    })
                ).toBe('rollback --channel ga --version 3.4.1 --allow-downgrade');
                expect(
                    map({
                        OPERATION: 'rollback-all',
                        CHANNEL: '',
                        RELEASE_VERSION: '3.4.1',
                        ALLOW_DOWNGRADE: 'true',
                        DRY_RUN: 'true',
                    })
                ).toBe('rollback-all --version 3.4.1 --allow-downgrade --dry-run');
                expect(
                    map({ OPERATION: 'rollback-all', RELEASE_VERSION: '3.4.1', BUILD_ID: '100-1', ALLOW_DOWNGRADE: 'true' })
                ).toBe('rollback-all --version 3.4.1 --build-id 100-1 --allow-downgrade');
                expect(
                    map({
                        OPERATION: 'stage',
                        RELEASE_VERSION: '3.5.0',
                        BUILD_ID: '9-1',
                        EXPECTED_METADATA_SHA256: 'a'.repeat(64),
                        REQUIRE_BRANCH_TIPS: 'v3-staging',
                        ALLOW_REBUILD: 'true',
                    })
                ).toBe(
                    `stage --version 3.5.0 --build-id 9-1 --expected-metadata-sha256 ${'a'.repeat(64)} --require-branch-tip v3-staging --allow-rebuild`
                );
                expect(
                    map({
                        OPERATION: 'rollback',
                        CHANNEL: 'ga',
                        RELEASE_VERSION: '3.5.0',
                        BUILD_ID: '12345-1',
                        ALLOW_UPGRADE: 'true',
                    })
                ).toBe('rollback --channel ga --version 3.5.0 --build-id 12345-1 --allow-upgrade');
                expect(map({ OPERATION: 'show', CHANNEL: 'ga', DRY_RUN: 'true' })).toBe(
                    'show --channel ga'
                );
                expect(map({ OPERATION: 'status', DRY_RUN: 'true' })).toBe('status --verify required');
                expect(map({ OPERATION: 'status', RELEASE_VERSION: '3.5.0', BUILD_ID: '9-1' })).toBe(
                    'status --verify required --version 3.5.0 --build-id 9-1'
                );
                const unknown = runScript('bash scripts/v3-release/promote-from-workflow.sh qa', {
                    ...base,
                    OPERATION: 'delete',
                });
                expect(unknown.status).toBe(1);
            } finally {
                fs.rmSync(directory, { recursive: true, force: true });
            }
        });
    });
});

describe('V3 Step 1 release branch name', () => {
    const STEP1_PATH = `${WORKFLOW_DIRECTORY}/v3-release-step-1.yml`;
    const BRANCH = 'v3-release/step1-${GITHUB_RUN_ID}';

    // GITHUB_RUN_NUMBER counts per workflow file, so this file's run numbers
    // would repeat the v3-release/N branches the shared Step 1 already left.
    // The run ID is unique in the repository and stays the same on a re-run,
    // so a retry that finds its branch already advanced fails closed.
    it('names the release branch by run ID in the resolver and the mapping guard', () => {
        const job = load(STEP1_PATH).jobs['confirm-staging-branch'];
        const resolver = stepNamed(job, 'Resolve exact branch mapping').run;
        const guard = stepNamed(job, 'Validate track mapping and checkout').run;

        expect(resolver).toContain(`RELEASE_BRANCH="${BRANCH}"`);
        expect(guard).toContain(`"v3|v3-development|v3-staging|${BRANCH}|next")`);
        for (const script of [resolver, guard]) {
            expect(script.match(/v3-release\/[^"|\s]*/g)).toEqual([BRANCH]);
        }
        expect(read(STEP1_PATH)).not.toMatch(/v3-release\/[^"|\s]*GITHUB_RUN_(NUMBER|ATTEMPT)/);
        expect(read(STEP1_PATH)).not.toMatch(/v3-release\/[^"|\s]*\$\{\{\s*github\.run_(number|attempt)\s*\}\}/);
    });
});

describe('V3 Step 1 test jobs', () => {
    const STEP1_PATH = `${WORKFLOW_DIRECTORY}/v3-release-step-1.yml`;
    const KIT_RECOVERY_SKIP = "${{ inputs.resumeKitReleaseTag == '' }}";
    // The build and test jobs. Create release branch waits for each of them
    // and for confirm-staging-branch.
    const TEST_JOBS = [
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
        'load-kit-matrix',
        'run-kit-tests',
    ];

    function needsOf(job: any): string[] {
        if (job.needs === undefined) {
            return [];
        }
        return Array.isArray(job.needs) ? job.needs : [job.needs];
    }

    // Each test job checks out the frozen candidate and builds what it tests
    // itself, so none waits for another test job: they all start once the
    // candidate is resolved, and the kit tests also wait for their matrix.
    it('starts every test job at once and still creates the release branch only after all of them', () => {
        const jobs = load(STEP1_PATH).jobs;
        for (const name of TEST_JOBS) {
            const expected =
                name === 'run-kit-tests' ? ['confirm-staging-branch', 'load-kit-matrix'] : ['confirm-staging-branch'];
            expect({ job: name, needs: needsOf(jobs[name]) }).toEqual({ job: name, needs: expected });
        }

        const createBranch = jobs['create-release-branch'];
        expect([...needsOf(createBranch)].sort()).toEqual(
            [...TEST_JOBS, 'build-release-tag', 'confirm-staging-branch'].sort()
        );
        const condition = createBranch.if.replace(/\s+/g, ' ');
        expect(condition).toContain('always() && !cancelled() &&');
        for (const name of [...TEST_JOBS, 'confirm-staging-branch']) {
            expect(condition).toContain(`needs.${name}.result == 'success'`);
        }
    });

    // A kit recovery run publishes the kits of an existing tag and tests
    // nothing: each test job is skipped by its own if, or, with no if of its
    // own, because a job it needs is skipped.
    it('runs no test job in a kit recovery run', () => {
        const jobs = load(STEP1_PATH).jobs;
        for (const name of TEST_JOBS) {
            const job = jobs[name];
            const skipped =
                job.if === KIT_RECOVERY_SKIP ||
                (job.if === undefined && needsOf(job).some(need => jobs[need].if === KIT_RECOVERY_SKIP));
            expect({ job: name, skipped }).toEqual({ job: name, skipped: true });
        }
    });

    // GitHub rejects a workflow whose job reads needs.X for an X the job does
    // not need, so a need dropped from a job must leave no reference behind.
    it('reads the result or outputs only of a job each job needs', () => {
        const jobs = load(STEP1_PATH).jobs;
        for (const [name, job] of Object.entries(jobs) as Array<[string, any]>) {
            const referenced = (JSON.stringify(job).match(/needs\.[\w-]+\./g) || []).map((reference: string) =>
                reference.slice('needs.'.length, -1)
            );
            const unlisted = Array.from(new Set(referenced)).filter(need => needsOf(job).indexOf(need) === -1);
            expect({ job: name, unlisted }).toEqual({ job: name, unlisted: [] });
        }
    });

    // The slowest kit normally finishes in under 2 minutes (with ~4-6 minutes
    // worst-case startup), so every kit test and coverage job bounds execution
    // at 15 minutes rather than GitHub Actions' 6-hour default when Karma or
    // Vitest hangs.
    it('bounds run-kit-tests and coverage-rokt-kit to 15 minutes across pull-request and V3 Step 1', () => {
        for (const workflowFile of ['pull-request.yml', 'v3-release-step-1.yml']) {
            const workflow = load(`${WORKFLOW_DIRECTORY}/${workflowFile}`);
            expect({
                workflow: workflowFile,
                timeoutMinutes: workflow.jobs['run-kit-tests']['timeout-minutes'],
            }).toEqual({
                workflow: workflowFile,
                timeoutMinutes: 15,
            });
        }

        const pullRequestWorkflow = load(`${WORKFLOW_DIRECTORY}/pull-request.yml`);
        expect({
            workflow: 'pull-request.yml',
            job: 'coverage-rokt-kit',
            timeoutMinutes: pullRequestWorkflow.jobs['coverage-rokt-kit']['timeout-minutes'],
        }).toEqual({
            workflow: 'pull-request.yml',
            job: 'coverage-rokt-kit',
            timeoutMinutes: 15,
        });
    });
});
