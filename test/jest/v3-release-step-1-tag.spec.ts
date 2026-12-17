import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { createHash } from 'crypto';
import { spawnSync } from 'child_process';

const yaml = require('js-yaml');
const { loadReleaseInventory } = require('../../scripts/prepare-kit-release');
const {
    publishCore,
    verifyCurrentReleaseComplete,
} = require('../../scripts/publish-kits');

// V3 Step 1 publishes the tarballs the delivery pipeline built and attached
// to the GitHub Release, and nothing else. The first two groups read the
// workflow's structure; the third runs its step scripts in bash against a
// stand-in for gh, the npm registry and npm. The last two groups test the
// publish-kits.js functions.

const STEP1_PATH = path.join(
    __dirname,
    '../../.github/workflows/v3-release-step-1.yml'
);
const source = fs.readFileSync(STEP1_PATH, 'utf8');
const workflow = yaml.load(source);

const stepNamed = (jobName: string, stepName: string) => {
    const step = workflow.jobs[jobName].steps.find(
        (candidate: { name?: string }) => candidate.name === stepName
    );
    expect(step).toBeDefined();
    return step;
};

const allSteps = (): Array<{ job: string; step: any }> =>
    Object.entries<any>(workflow.jobs).flatMap(([job, definition]) =>
        (definition.steps || []).map((step: any) => ({ job, step }))
    );

const needsOf = (job: any): string[] => {
    if (job.needs === undefined) {
        return [];
    }
    return Array.isArray(job.needs) ? job.needs : [job.needs];
};

describe('V3 Step 1: npm publish from the GitHub Release', () => {
    it('starts on a published Release or by hand, and on nothing else', () => {
        expect(Object.keys(workflow.on).sort()).toEqual([
            'release',
            'workflow_dispatch',
        ]);
        expect(workflow.on.release).toEqual({ types: ['published'] });
        const inputs = workflow.on.workflow_dispatch.inputs;
        expect(Object.keys(inputs).sort()).toEqual(['dryRun', 'resume', 'tag']);
        expect(inputs.dryRun.default).toBe(true);
        expect(inputs.dryRun.type).toBe('boolean');
        expect(inputs.resume.default).toBe(false);
        expect(inputs.tag.required).toBe(false);
    });

    it('holds no permission at the top and runs verify and publish in that order', () => {
        expect(workflow.permissions).toEqual({});
        expect(Object.keys(workflow.jobs)).toEqual(['verify', 'publish']);
        expect(needsOf(workflow.jobs.verify)).toEqual([]);
        expect(needsOf(workflow.jobs.publish)).toEqual(['verify']);
    });

    it('binds the publish job directly to the npm-publish Environment, with no separate approval job', () => {
        expect(workflow.jobs.approve).toBeUndefined();
        expect(workflow.jobs.verify.environment).toBeUndefined();
        expect(workflow.jobs.publish.environment).toBe('npm-publish');
        // An unconditional publish job would queue even on a dry run or when
        // every package is already on the registry.
        expect(workflow.jobs.publish.if).toBe(
            "${{ needs.verify.outputs.publish_needed == 'true' }}"
        );
        expect(JSON.stringify(workflow.jobs.publish)).not.toContain(
            'always()'
        );
    });

    it('checks in verify, before publish queues, that the Environment requires reviewers', () => {
        const check = stepNamed('verify', 'Confirm the Environment requires a reviewer');
        expect(check.env.ENVIRONMENT).toBe('npm-publish');
        expect(check.run).toContain('required_reviewers');
    });

    it('stops a run while the existing V3 release switch is not true, before and after the approval', () => {
        const resolve = stepNamed('verify', 'Resolve the tag to publish');
        expect(resolve.env.RELEASE_SWITCH).toBe('${{ vars.V3_RELEASE_PLEASE_ENABLED }}');
        expect(workflow.jobs.verify.steps[0]).toBe(resolve);
        const gate = stepNamed('publish', 'Check the release switch');
        expect(gate.env.RELEASE_SWITCH).toBe('${{ vars.V3_RELEASE_PLEASE_ENABLED }}');
        expect(workflow.jobs.publish.steps[0]).toBe(gate);
    });

    it('gives the publish job contents: read and id-token: write and nothing else, and no other job an id-token', () => {
        expect(workflow.jobs.publish.permissions).toEqual({
            contents: 'read',
            'id-token': 'write',
        });
        expect(workflow.jobs.verify.permissions).toEqual({
            contents: 'read',
            actions: 'read',
        });
        for (const [name, job] of Object.entries<any>(workflow.jobs)) {
            if (name !== 'publish') {
                expect(job.permissions['id-token']).toBeUndefined();
            }
        }
    });

    it('runs only in the release repository, and for a stable V3 tag when a Release starts it', () => {
        expect(workflow.jobs.verify.if).toBe(
            "${{ github.repository == 'mParticle/mparticle-web-sdk' && (github.event_name != 'release' || (startsWith(github.event.release.tag_name, 'v3.') && !contains(github.event.release.tag_name, '-'))) }}"
        );
    });

    it('pins every action by commit SHA, uses only setup-node, and checks nothing out', () => {
        const used = allSteps()
            .map(({ step }) => step.uses)
            .filter(Boolean);
        expect(used).toHaveLength(1);
        expect(used[0]).toMatch(/^actions\/setup-node@[0-9a-f]{40}$/);
        expect(source).not.toMatch(/actions\/checkout/);
        expect(source).not.toMatch(/^\s+uses:\s+\.\//m);
        expect(
            workflow.jobs.publish.steps.find((step: any) =>
                step.uses?.startsWith('actions/setup-node@')
            ).with['package-manager-cache']
        ).toBe(false);
    });

    it('uses no npm token, no secret and no build or install in the publish path', () => {
        expect(source).not.toMatch(/secrets\./);
        expect(source).not.toMatch(/NODE_AUTH_TOKEN|NPM_TOKEN|_authToken/);
        const scripts = allSteps()
            .map(({ step }) => step.run || '')
            .join('\n');
        expect(scripts).not.toMatch(
            /\bnpm (ci|install|i|run|pack|version|exec)\b|\bnpx\b|\bpnpm\b|\byarn\b|\bgit (clone|checkout|fetch)\b|\bnode\b.*\bscripts\//
        );
        const publishes = (scripts.match(/^[ \t]*(?:if[ \t]+)?npm publish[^\n]*/gm) || []).map(line =>
            line.trim().replace(/^if[ \t]+/, '')
        );
        expect(publishes).toEqual([
            'npm publish "$DL/$FILE" --provenance --access public --tag "$DIST_TAG"; then',
        ]);
        expect(workflow.jobs.publish.env.npm_config_ignore_scripts).toBe(
            'true'
        );
        // No step turns package scripts back on in the job that holds the OIDC permission.
        for (const step of workflow.jobs.publish.steps) {
            expect(step.env?.npm_config_ignore_scripts).toBeUndefined();
            expect(step.run || '').not.toMatch(/ignore-scripts|npm_config_ignore_scripts/);
        }
    });

    it('publishes only inside the publish job', () => {
        for (const [name, job] of Object.entries<any>(workflow.jobs)) {
            expect({
                job: name,
                publishes: /npm publish/.test(JSON.stringify(job.steps)),
            }).toEqual({ job: name, publishes: name === 'publish' });
        }
    });

    it('keeps expressions out of every run script', () => {
        for (const { job, step } of allSteps()) {
            if (step.run) {
                expect({ job, step: step.name, hasExpression: /\$\{\{/.test(step.run) }).toEqual({
                    job,
                    step: step.name,
                    hasExpression: false,
                });
            }
        }
    });

    it('reads the result or outputs only of a job each job needs', () => {
        for (const [name, job] of Object.entries<any>(workflow.jobs)) {
            const referenced = (
                JSON.stringify(job).match(/needs\.[\w-]+\./g) || []
            ).map((reference: string) => reference.slice('needs.'.length, -1));
            const unlisted = Array.from(new Set(referenced)).filter(
                need => needsOf(job).indexOf(need) === -1
            );
            expect({ job: name, unlisted }).toEqual({ job: name, unlisted: [] });
        }
    });

    it('serializes every real run in the group the old Step 1 used, and never cancels a run in progress', () => {
        expect(workflow.concurrency['cancel-in-progress']).toBe(false);
        // A dry run has its own group, so it cannot replace a pending real run.
        expect(workflow.concurrency.group).toBe(
            "${{ (github.event_name == 'release' && (!startsWith(github.event.release.tag_name, 'v3.') || contains(github.event.release.tag_name, '-'))) && format('npm-publish-skipped-{0}', github.run_id) || (github.event_name == 'workflow_dispatch' && inputs.dryRun) && format('npm-publish-dry-{0}', github.ref_name) || 'mparticle-web-sdk-release-publish' }}"
        );
    });

    it('lists the registry and checks the tag at the end only when the tarballs were verified', () => {
        for (const name of [
            'Check every package against the registry',
            'Confirm the tag did not move while publishing',
        ]) {
            expect(stepNamed('publish', name).if).toBe(
                "${{ !cancelled() && steps.assets.outcome == 'success' }}"
            );
        }
        expect(stepNamed('publish', 'Confirm the tag did not move while publishing').run).toBe(
            stepNamed('publish', 'Confirm the tag still names the approved commit').run
        );
    });

    it('states the Node and npm versions trusted publishing needs, and checks them in the publish job', () => {
        const check = stepNamed('publish', 'Check the Node.js and npm versions');
        expect(check.run).toContain('11.5.1');
        expect(check.run).toContain('22.14.0');
        expect(
            workflow.jobs.publish.steps.find((step: any) =>
                step.uses?.startsWith('actions/setup-node@')
            ).with['node-version']
        ).toBe('24.19.0');
    });

    it('carries the same registry reader and the same tarball check in verify and publish', () => {
        for (const name of [
            'Write the registry reader',
            'Download and verify the release tarballs',
        ]) {
            expect(stepNamed('publish', name).run).toBe(
                stepNamed('verify', name).run
            );
        }
        // The publish job requires the approved digest; verify has none yet.
        const verifyStep = stepNamed('verify', 'Download and verify the release tarballs');
        const publishStep = stepNamed('publish', 'Download and verify the release tarballs');
        expect(verifyStep.env.EXPECTED_MANIFEST_SHA256).toBe('');
        expect(verifyStep.env.DIGEST_REQUIRED).toBe('false');
        expect(publishStep.env.EXPECTED_MANIFEST_SHA256).toBe('${{ needs.verify.outputs.manifest_sha256 }}');
        expect(publishStep.env.DIGEST_REQUIRED).toBe('true');
    });

    it('lists every package against the registry after publishing, also when a publish step failed', () => {
        const steps = workflow.jobs.publish.steps.map((step: any) => step.name);
        expect(steps.indexOf('Check every package against the registry')).toBeGreaterThan(
            steps.indexOf('Publish the tarballs the registry lacks')
        );
    });
});

const TOOLS_PRESENT =
    process.platform === 'linux' &&
    spawnSync(
        'sh',
        [
            '-c',
            'for tool in bash jq openssl tar sha256sum find; do command -v "$tool" > /dev/null || exit 1; done',
        ],
        { encoding: 'utf8' }
    ).status === 0;
const itBash = TOOLS_PRESENT ? it : it.skip;

// In CI on Linux the step scripts must run, not skip: a missing tool fails here.
describe('V3 Step 1 script tests in CI', () => {
    const inCi = process.platform === 'linux' && !!(process.env.CI || process.env.BUILDKITE);
    (inCi ? it : it.skip)('has every tool the step scripts need', () => {
        expect(TOOLS_PRESENT).toBe(true);
    });
});

const APP = 'release-app[bot]';
const VERSION = '3.5.0';
const TAG = `v${VERSION}`;
const SOURCE_SHA = 'a'.repeat(40);

// What the step scripts call: gh, curl for the npm registry, npm and sleep,
// each reading its answers from files in the test's own folders.
const STUBS = [
    'gh() {',
    '  if [ "$1" = release ] && [ "$2" = download ]; then',
    '    local dir=""',
    '    shift 3',
    '    while [ $# -gt 0 ]; do',
    '      case "$1" in --dir) dir="$2"; shift 2 ;; *) shift ;; esac',
    '    done',
    '    cp "$FIX"/*.tgz "$FIX"/npm-manifest.json "$dir"/',
    '    return 0',
    '  fi',
    '  if [ "$1" = api ]; then',
    '    shift',
    '    local expression="" endpoint="" file=""',
    '    while [ $# -gt 0 ]; do',
    '      case "$1" in --jq) expression="$2"; shift 2 ;; -H) shift 2 ;; --paginate) shift ;; *) endpoint="$1"; shift ;; esac',
    '    done',
    '    echo "$endpoint" >> "$FIX/.requests"',
    '    case "$endpoint" in',
    '      repos/*/releases/tags/*) file=release.json ;;',
    '      repos/*/releases/assets/*)',
    '        local name',
    '        name="$(jq -r --argjson id "${endpoint##*/}" ".[] | select(.id == \\$id) | .name" "$FIX/assets.json")"',
    '        cat "$FIX/$name"',
    '        return $?',
    '        ;;',
    '      repos/*/releases/*/assets*)',
    '        file=assets.json',
    '        echo x >> "$FIX/.listed"',
    '        if [ -f "$FIX/assets-after.json" ] && [ "$(wc -l < "$FIX/.listed")" -ge 2 ]; then file=assets-after.json; fi',
    '        ;;',
    '      repos/*/git/ref/tags/*) file=ref.json ;;',
    '      repos/*/git/tags/*) file="tag-${endpoint##*/}.json"; [ -f "$FIX/$file" ] || file=tag.json ;;',
    '      repos/*/compare/*) file=compare.json ;;',
    '      repos/*/contents/*) file=inventory.json ;;',
    '      repos/*/environments/*) file=environment.json ;;',
    '      repos/*/actions/runs/*) file=approvals.json ;;',
    '      *) echo "gh stub: $endpoint" >&2; return 9 ;;',
    '    esac',
    '    if [ -n "$expression" ]; then jq -r "$expression" "$FIX/$file"; else cat "$FIX/$file"; fi',
    '    return 0',
    '  fi',
    '  return 9',
    '}',
    'SIM_SECONDS=0',
    'if [ -n "${DETERMINISTIC_CLOCK:-}" ]; then SECONDS=0; fi',
    'advance_clock() {',
    '  local delta="$1"',
    '  SIM_SECONDS=$((SIM_SECONDS + delta))',
    '  if [ -n "${DETERMINISTIC_CLOCK:-}" ]; then SECONDS="$SIM_SECONDS"; else SECONDS=$((SECONDS + delta)); fi',
    '}',
    'curl() {',
    '  local out="" url="" max_time=30',
    '  while [ $# -gt 0 ]; do',
    '    case "$1" in -o) out="$2"; shift 2 ;; --max-time) max_time="$2"; shift 2 ;; -w|-H) shift 2 ;; -sS) shift ;; *) url="$1"; shift ;; esac',
    '  done',
    '  if [ -n "${DETERMINISTIC_CLOCK:-}" ]; then SECONDS="$SIM_SECONDS"; fi',
    '  echo "$url" >> "$CURLLOG"',
    '  local rest="${url#https://registry.npmjs.org/}"',
    '  local sim="${CURL_SIMULATE_SECONDS:-}"',
    '  if [[ "$rest" == */* ]] && [ -n "${VERSION_CURL_SIMULATE_SECONDS:-}" ]; then sim="$VERSION_CURL_SIMULATE_SECONDS"; fi',
    '  if [ -n "$sim" ]; then',
    '    if [ "$sim" -gt "$max_time" ]; then',
    '      advance_clock "$max_time"',
    '      echo -n "{}" > "$out"; echo 000; return 28',
    '    fi',
    '    advance_clock "$sim"',
    '  fi',
    '  if [ -n "${REGISTRY_DOWN:-}" ]; then echo -n "{}" > "$out"; echo 503; return 0; fi',
    '  if [ -n "${REGISTRY_CURL_FAILS:-}" ]; then echo -n "{}" > "$out"; echo 404; return 28; fi',
    '  if [[ "$rest" == */* ]]; then',
    '    local pkg="${rest%%/*}" ver="${rest#*/}"',
    '    local file="$REG/${pkg//%2F/__}.json"',
    '    if [ -f "$file" ]; then',
    '      if [ -n "${VERSION_LAG_READS:-}" ]; then',
    '        local cfile="$REG/.vlag_${pkg//%2F/__}_${ver}" count=0',
    '        [ -f "$cfile" ] && count="$(cat "$cfile")"',
    '        count=$((count + 1)); echo "$count" > "$cfile"',
    '        if [ "$count" -le "$VERSION_LAG_READS" ]; then echo -n "{}" > "$out"; echo 404; return 0; fi',
    '      fi',
    '      if jq -e --arg v "$ver" "(.versions // {}) | has(\\$v)" "$file" > /dev/null; then',
    '        jq --arg v "$ver" ".versions[\\$v]" "$file" > "$out"; echo 200; return 0',
    '      fi',
    '    fi',
    '    echo -n "{}" > "$out"; echo 404; return 0',
    '  fi',
    '  local file="$REG/${rest//%2F/__}.json"',
    '  if [ -f "$file" ]; then',
    '    if [ -n "${LAG_READS:-}" ] && { [ -z "${LAG_ONLY:-}" ] || [[ "$rest" == *"$LAG_ONLY"* ]]; }; then',
    '      local cfile="$REG/.lag_${rest//%2F/__}" count=0',
    '      [ -f "$cfile" ] && count="$(cat "$cfile")"',
    '      count=$((count + 1)); echo "$count" > "$cfile"',
    '      if [ "$count" -le "$LAG_READS" ]; then echo -n "{}" > "$out"; echo 404; return 0; fi',
    '    fi',
    '    cp "$file" "$out"; echo 200',
    '  else',
    '    echo -n "{}" > "$out"; echo 404',
    '  fi',
    '}',
    'npm() {',
    '  echo "$*" >> "$NPMLOG"',
    '  if [ "$1" = publish ]; then',
    '    local archive="$2" name version',
    '    if [ -n "${NPM_SIMULATE_SECONDS:-}" ]; then advance_clock "$NPM_SIMULATE_SECONDS"; fi',
    '    if [ -n "${FAILPKG:-}" ] && [[ "$(basename "$archive")" == *"$FAILPKG"* ]]; then return 1; fi',
    '    name="$(tar -xOzf "$archive" package/package.json | jq -r .name)"',
    '    version="$(tar -xOzf "$archive" package/package.json | jq -r .version)"',
    '    echo "{\\"dist-tags\\":{\\"next\\":\\"$version\\"},\\"versions\\":{\\"$version\\":{\\"dist\\":{\\"integrity\\":\\"sha512-$(openssl dgst -sha512 -binary "$archive" | openssl base64 -A)\\"}}}}" > "$REG/${name/\\//__}.json"',
    '    if [ -n "${LOSTANSWER:-}" ] && [[ "$(basename "$archive")" == *"$LOSTANSWER"* ]]; then return 1; fi',
    '    if [ -n "${MOVETAG_AFTER:-}" ] && [[ "$(basename "$archive")" == *"$MOVETAG_AFTER"* ]]; then echo "{\\"object\\":{\\"type\\":\\"commit\\",\\"sha\\":\\"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb\\"}}" > "$FIX/ref.json"; fi',
    '  fi',
    '}',
    'sleep() { echo "$1" >> "${SLEEPLOG:-/dev/null}"; advance_clock "$1"; }',
].join('\n');

interface Entry {
    name: string;
    version: string;
    file: string;
    size: number;
    sha256: string;
    integrity: string;
}

interface Fixture {
    root: string;
    fix: string;
    reg: string;
    runner: string;
    outputs: string;
    summary: string;
    npmLog: string;
    curlLog: string;
    sleepLog: string;
    manifest: any;
}

const packageName = (name: string) => `${name.replace('@', '').replace('/', '-')}-${VERSION}.tgz`;

const writeTarball = (fix: string, entry: { name: string; as?: string; repository?: string }) => {
    const stage = fs.mkdtempSync(path.join(fix, 'stage-'));
    fs.mkdirSync(path.join(stage, 'package'));
    fs.writeFileSync(
        path.join(stage, 'package', 'package.json'),
        JSON.stringify({
            name: entry.as || entry.name,
            version: VERSION,
            repository: {
                type: 'git',
                url: entry.repository || 'https://github.com/mParticle/mparticle-web-sdk',
            },
        })
    );
    const file = packageName(entry.name);
    const result = spawnSync('tar', ['-czf', path.join(fix, file), '-C', stage, 'package']);
    expect(result.status).toBe(0);
    fs.rmSync(stage, { recursive: true, force: true });
    const bytes = fs.readFileSync(path.join(fix, file));
    return {
        name: entry.name,
        version: VERSION,
        file,
        size: bytes.length,
        sha256: createHash('sha256').update(bytes).digest('hex'),
        integrity: `sha512-${createHash('sha512').update(bytes).digest('base64')}`,
    } as Entry;
};

const writeJson = (fix: string, name: string, value: unknown) =>
    fs.writeFileSync(path.join(fix, name), JSON.stringify(value));

const DEFAULT_KITS = ['@mparticle/web-kit-one-kit', '@mparticle/web-zeta-kit'];

const withFixture = (test: (fixture: Fixture) => void, kits: string[] = DEFAULT_KITS) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mparticle-step1-'));
    const fixture: Fixture = {
        root,
        fix: path.join(root, 'fix'),
        reg: path.join(root, 'reg'),
        runner: path.join(root, 'runner'),
        outputs: path.join(root, 'outputs'),
        summary: path.join(root, 'summary'),
        npmLog: path.join(root, 'npm.log'),
        curlLog: path.join(root, 'curl.log'),
        sleepLog: path.join(root, 'sleep.log'),
        manifest: undefined,
    };
    try {
        for (const folder of [fixture.fix, fixture.reg, fixture.runner]) {
            fs.mkdirSync(folder);
        }
        for (const file of [fixture.outputs, fixture.summary, fixture.npmLog, fixture.curlLog, fixture.sleepLog]) {
            fs.writeFileSync(file, '');
        }
        fs.writeFileSync(path.join(root, 'stubs.sh'), STUBS);
        const names = [...kits, '@mparticle/web-sdk'].sort();
        const packages = names.map(name => writeTarball(fixture.fix, { name }));
        writeJson(
            fixture.fix,
            'inventory.json',
            kits.map(name => ({ name, local_path: `kits/${name.slice(name.indexOf('/') + 1)}` }))
        );
        writeJson(fixture.fix, 'environment.json', { protection_rules: [{ type: 'required_reviewers' }] });
        writeJson(fixture.fix, 'approvals.json', [
            { state: 'approved', user: { login: 'a-reviewer' }, environments: [{ name: 'npm-publish' }] },
        ]);
        fixture.manifest = {
            schema: 1,
            version: VERSION,
            tag: TAG,
            build_id: '123-1',
            source_sha: SOURCE_SHA,
            dist_tag: 'next',
            added_later: { ignored: true },
            packages,
        };
        writeManifest(fixture);
        writeJson(fixture.fix, 'release.json', {
            id: 77,
            tag_name: TAG,
            draft: false,
            prerelease: false,
            immutable: true,
            author: { login: APP },
        });
        writeJson(
            fixture.fix,
            'assets.json',
            [...packages.map(entry => entry.file), 'npm-manifest.json'].map((name, index) => ({
                id: index + 1,
                name,
                state: 'uploaded',
                uploader: { login: APP },
            }))
        );
        writeJson(fixture.fix, 'ref.json', { object: { type: 'commit', sha: SOURCE_SHA } });
        writeJson(fixture.fix, 'tag.json', { object: { type: 'commit', sha: SOURCE_SHA } });
        writeJson(fixture.fix, 'compare.json', { status: 'behind' });
        test(fixture);
    } finally {
        fs.rmSync(root, { force: true, recursive: true });
    }
};

const writeManifest = (fixture: Fixture) =>
    writeJson(fixture.fix, 'npm-manifest.json', fixture.manifest);

// The Release's asset list as the files in the fixture folder make it.
const listAssets = (fixture: Fixture) =>
    writeJson(
        fixture.fix,
        'assets.json',
        fs
            .readdirSync(fixture.fix)
            .filter(name => name.endsWith('.tgz') || name === 'npm-manifest.json')
            .sort()
            .map((name, index) => ({ id: index + 1, name, state: 'uploaded', uploader: { login: APP } }))
    );

const runStep = (
    fixture: Fixture,
    jobName: string,
    stepName: string,
    env: Record<string, string> = {}
) => {
    const script = path.join(fixture.root, `${jobName}-${stepName.replace(/\W+/g, '-')}.sh`);
    fs.writeFileSync(script, stepNamed(jobName, stepName).run);
    const result = spawnSync(
        'bash',
        [
            '--noprofile',
            '--norc',
            '-c',
            `source "${fixture.root}/stubs.sh"; set -eo pipefail; source "${script}"`,
        ],
        {
            encoding: 'utf8',
            env: {
                PATH: process.env.PATH || '',
                TMPDIR: os.tmpdir(),
                FIX: fixture.fix,
                REG: fixture.reg,
                RUNNER_TEMP: fixture.runner,
                GITHUB_OUTPUT: fixture.outputs,
                GITHUB_STEP_SUMMARY: fixture.summary,
                GITHUB_REPOSITORY: 'mParticle/mparticle-web-sdk',
                NPMLOG: fixture.npmLog,
                CURLLOG: fixture.curlLog,
                SLEEPLOG: fixture.sleepLog,
                TAG,
                DIST_TAG: 'next',
                ...env,
            },
        }
    );
    return {
        status: result.status,
        output: `${result.stdout}${result.stderr}`,
    };
};

const outputsOf = (fixture: Fixture) => {
    const outputs: Record<string, string> = {};
    for (const line of fs.readFileSync(fixture.outputs, 'utf8').split('\n')) {
        if (line) {
            outputs[line.slice(0, line.indexOf('='))] = line.slice(line.indexOf('=') + 1);
        }
    }
    return outputs;
};

const writeReader = (fixture: Fixture, jobName = 'verify') =>
    expect(runStep(fixture, jobName, 'Write the registry reader').status).toBe(0);

// The registry holding a package at its manifest version and integrity.
const onRegistry = (fixture: Fixture, entry: Entry, integrity = entry.integrity) =>
    fs.writeFileSync(
        path.join(fixture.reg, `${entry.name.replace('/', '__')}.json`),
        JSON.stringify({
            'dist-tags': { next: entry.version },
            versions: { [entry.version]: { dist: { integrity } } },
        })
    );

const manifestDigest = (fixture: Fixture) =>
    createHash('sha256')
        .update(fs.readFileSync(path.join(fixture.fix, 'npm-manifest.json')))
        .digest('hex');

const download = (fixture: Fixture, jobName: string, env: Record<string, string> = {}) =>
    runStep(fixture, jobName, 'Download and verify the release tarballs', {
        TAG_SHA: SOURCE_SHA,
        EVENT_NAME: 'release',
        RELEASE_APP_LOGIN: APP,
        EXPECTED_MANIFEST_SHA256: '',
        DIGEST_REQUIRED: jobName === 'publish' ? 'true' : 'false',
        ...env,
    });

describe('V3 Step 1: resolving the tag', () => {
    const resolve = (fixture: Fixture, env: Record<string, string>) =>
        runStep(fixture, 'verify', 'Resolve the tag to publish', {
            EVENT_NAME: 'release',
            RELEASE_EVENT_TAG: '',
            INPUT_TAG: '',
            INPUT_DRY_RUN: '',
            REF: `refs/tags/${TAG}`,
            REF_TYPE: 'tag',
            REF_NAME: TAG,
            RELEASE_SWITCH: 'true',
            ...env,
        });

    itBash('publishes for real the tag of a published Release', () => {
        withFixture(fixture => {
            const result = resolve(fixture, { RELEASE_EVENT_TAG: TAG });
            expect(result.status).toBe(0);
            expect(outputsOf(fixture)).toEqual({ tag: TAG, dry_run: 'false' });
        });
    });

    itBash('takes the tag a dispatch is run on when no tag is given, and honours dryRun', () => {
        withFixture(fixture => {
            const result = resolve(fixture, {
                EVENT_NAME: 'workflow_dispatch',
                INPUT_DRY_RUN: 'true',
            });
            expect(result.status).toBe(0);
            expect(outputsOf(fixture)).toEqual({ tag: TAG, dry_run: 'true' });
        });
    });

    itBash.each([
        ['a release switch that is off', { RELEASE_EVENT_TAG: TAG, RELEASE_SWITCH: 'false' }],
        ['a release switch that is not set', { RELEASE_EVENT_TAG: TAG, RELEASE_SWITCH: '' }],
        ['a prerelease tag', { RELEASE_EVENT_TAG: 'v3.5.0-beta.1', REF: 'refs/tags/v3.5.0-beta.1' }],
        ['a dispatch from main', { EVENT_NAME: 'workflow_dispatch', INPUT_TAG: TAG, INPUT_DRY_RUN: 'true', REF: 'refs/heads/main' }],
        ['a dispatch from another tag', { EVENT_NAME: 'workflow_dispatch', INPUT_TAG: TAG, INPUT_DRY_RUN: 'true', REF: 'refs/tags/v3.4.0' }],
        ['a V2 tag', { RELEASE_EVENT_TAG: 'v2.1.0', REF: 'refs/tags/v2.1.0' }],
        ['a tag with a second line', { RELEASE_EVENT_TAG: `${TAG}\nv3.6.0` }],
        ['a Release run on a branch', { RELEASE_EVENT_TAG: TAG, REF: 'refs/heads/main' }],
        [
            'a dispatch on another branch',
            { EVENT_NAME: 'workflow_dispatch', INPUT_TAG: TAG, INPUT_DRY_RUN: 'false', REF: 'refs/heads/feature' },
        ],
        [
            'a dispatch with no boolean dryRun',
            { EVENT_NAME: 'workflow_dispatch', INPUT_TAG: TAG, INPUT_DRY_RUN: '' },
        ],
        ['another event', { EVENT_NAME: 'push', RELEASE_EVENT_TAG: TAG }],
    ])('refuses %s', (_label, env) => {
        withFixture(fixture => {
            expect(resolve(fixture, env as Record<string, string>).status).toBe(1);
            expect(outputsOf(fixture)).toEqual({});
        });
    });

    itBash('stops the publish job too when the switch is turned off after the approval', () => {
        withFixture(fixture => {
            expect(runStep(fixture, 'publish', 'Check the release switch', { RELEASE_SWITCH: 'true' }).status).toBe(0);
            expect(runStep(fixture, 'publish', 'Check the release switch', { RELEASE_SWITCH: 'false' }).status).toBe(1);
            expect(runStep(fixture, 'publish', 'Check the release switch', { RELEASE_SWITCH: '' }).status).toBe(1);
        });
    });
});

describe('V3 Step 1: the tag', () => {
    const check = (fixture: Fixture, env: Record<string, string> = {}) => {
        writeReader(fixture);
        return runStep(fixture, 'verify', 'Check the tag', {
            EVENT_SHA: SOURCE_SHA,
            ...env,
        });
    };

    itBash('accepts a tag on a commit that is on main', () => {
        withFixture(fixture => {
            expect(check(fixture).status).toBe(0);
            expect(outputsOf(fixture)).toEqual({ tag_sha: SOURCE_SHA });
        });
    });

    itBash('follows an annotated tag, and a tag of a tag, to its commit', () => {
        withFixture(fixture => {
            writeJson(fixture.fix, 'ref.json', { object: { type: 'tag', sha: 'c'.repeat(40) } });
            expect(check(fixture).status).toBe(0);
            expect(outputsOf(fixture)).toEqual({ tag_sha: SOURCE_SHA });

            writeJson(fixture.fix, `tag-${'c'.repeat(40)}.json`, { object: { type: 'tag', sha: 'd'.repeat(40) } });
            writeJson(fixture.fix, `tag-${'d'.repeat(40)}.json`, { object: { type: 'commit', sha: SOURCE_SHA } });
            fs.writeFileSync(fixture.outputs, '');
            expect(check(fixture).status).toBe(0);
            expect(outputsOf(fixture)).toEqual({ tag_sha: SOURCE_SHA });
        });
    });

    itBash('refuses a tag that names no commit', () => {
        withFixture(fixture => {
            writeJson(fixture.fix, 'ref.json', { object: { type: 'tree', sha: SOURCE_SHA } });
            expect(check(fixture).status).toBe(1);
        });
    });

    itBash('refuses a tag that is not on main', () => {
        withFixture(fixture => {
            writeJson(fixture.fix, 'compare.json', { status: 'diverged' });
            expect(check(fixture).status).toBe(1);
            writeJson(fixture.fix, 'compare.json', { status: 'ahead' });
            expect(check(fixture).status).toBe(1);
            writeJson(fixture.fix, 'compare.json', { status: 'identical' });
            expect(check(fixture).status).toBe(0);
        });
    });

    itBash('refuses a run whose commit is no longer the tag\'s', () => {
        withFixture(fixture => {
            const result = check(fixture, { EVENT_SHA: 'b'.repeat(40) });
            expect(result.status).toBe(1);
            expect(result.output).toContain('The run is on');
        });
    });
});

describe('V3 Step 1: the release tarballs', () => {
    const asset = (name: string, state = 'uploaded', login = APP, id = 1) => ({
        id,
        name,
        state,
        uploader: { login },
    });

    itBash.each(['verify', 'publish'])('passes tarballs that match the manifest in the %s job', jobName => {
        withFixture(fixture => {
            const digest = createHash('sha256')
                .update(fs.readFileSync(path.join(fixture.fix, 'npm-manifest.json')))
                .digest('hex');
            const result = download(fixture, jobName, jobName === 'publish' ? { EXPECTED_MANIFEST_SHA256: digest } : {});
            expect(result.output).toBe('');
            expect(result.status).toBe(0);
            expect(outputsOf(fixture)).toEqual({
                version: VERSION,
                dist_tag: 'next',
                manifest_sha256: digest,
            });
        });
    });

    itBash('refuses a Release marked as a prerelease even on a stable tag', () => {
        withFixture(fixture => {
            writeJson(fixture.fix, 'release.json', {
                id: 77,
                tag_name: TAG,
                draft: false,
                prerelease: true,
                author: { login: APP },
            });
            const result = download(fixture, 'verify');
            expect(result.status).toBe(1);
            expect(result.output).toContain('not a published stable Release');
        });
    });

    itBash.each(['verify', 'publish'])('refuses a Release that is not immutable in the %s job', jobName => {
        withFixture(fixture => {
            for (const immutable of [false, undefined]) {
                writeJson(fixture.fix, 'release.json', {
                    id: 77,
                    tag_name: TAG,
                    draft: false,
                    prerelease: false,
                    ...(immutable === undefined ? {} : { immutable }),
                    author: { login: APP },
                });
                const digest = createHash('sha256')
                    .update(fs.readFileSync(path.join(fixture.fix, 'npm-manifest.json')))
                    .digest('hex');
                const result = download(
                    fixture,
                    jobName,
                    jobName === 'publish' ? { EXPECTED_MANIFEST_SHA256: digest } : {}
                );
                expect(result.status).toBe(1);
                expect(result.output).toContain('is not immutable');
            }
        });
    });

    itBash('refuses a manifest that is not the one approved, and an approval with no digest', () => {
        withFixture(fixture => {
            const changed = download(fixture, 'publish', { EXPECTED_MANIFEST_SHA256: '0'.repeat(64) });
            expect(changed.status).toBe(1);
            expect(changed.output).toContain('changed since it was verified');
            const missing = download(fixture, 'publish', { EXPECTED_MANIFEST_SHA256: '' });
            expect(missing.status).toBe(1);
            expect(missing.output).toContain('digest the approval was given for is missing');
        });
    });

    itBash('fails closed when the app login is not configured', () => {
        withFixture(fixture => {
            expect(download(fixture, 'verify', { RELEASE_APP_LOGIN: '' }).status).toBe(1);
        });
    });

    itBash('refuses a Release that another account made, or a draft', () => {
        withFixture(fixture => {
            writeJson(fixture.fix, 'release.json', { id: 77, tag_name: TAG, draft: false, author: { login: 'someone-else' } });
            expect(download(fixture, 'verify').status).toBe(1);
            writeJson(fixture.fix, 'release.json', { id: 77, tag_name: TAG, draft: true, author: { login: APP } });
            expect(download(fixture, 'verify').status).toBe(1);
        });
    });

    itBash('refuses an asset another account uploaded, or one that is not uploaded', () => {
        withFixture(fixture => {
            writeJson(fixture.fix, 'assets.json', [asset('npm-manifest.json'), asset('a.tgz', 'uploaded', 'someone-else', 2)]);
            expect(download(fixture, 'verify').status).toBe(1);
            writeJson(fixture.fix, 'assets.json', [asset('npm-manifest.json'), asset('a.tgz', 'starter', APP, 2)]);
            expect(download(fixture, 'verify').status).toBe(1);
        });
    });

    itBash('downloads each asset by the id that passed the uploader check, and never by name', () => {
        withFixture(fixture => {
            const result = download(fixture, 'verify');
            expect(result.status).toBe(0);
            const requests = fs.readFileSync(path.join(fixture.fix, '.requests'), 'utf8').split('\n');
            const listed = JSON.parse(fs.readFileSync(path.join(fixture.fix, 'assets.json'), 'utf8'));
            for (const asset of listed) {
                expect(requests).toContain(`repos/mParticle/mparticle-web-sdk/releases/assets/${asset.id}`);
            }
            expect(source).not.toContain('gh release download');
        });
    });

    itBash('waits for the manifest in a Release run, and not in a dispatch', () => {
        withFixture(fixture => {
            writeJson(fixture.fix, 'assets.json', [asset('a.tgz')]);
            const released = download(fixture, 'verify');
            expect(released.status).toBe(1);
            expect(released.output).toContain('has no uploaded npm-manifest.json');
            expect(fs.readFileSync(path.join(fixture.fix, '.listed'), 'utf8').split('\n').length).toBeGreaterThan(10);
            fs.rmSync(path.join(fixture.fix, '.listed'));
            const dispatched = download(fixture, 'verify', { EVENT_NAME: 'workflow_dispatch' });
            expect(dispatched.status).toBe(1);
            expect(fs.readFileSync(path.join(fixture.fix, '.listed'), 'utf8').split('\n')).toHaveLength(2);
        });
    });

    itBash('refuses a manifest that leaves out a package the publish matrix names, or adds one', () => {
        withFixture(fixture => {
            fixture.manifest.packages.splice(0, 1);
            writeManifest(fixture);
            fs.rmSync(path.join(fixture.fix, packageName('@mparticle/web-kit-one-kit')));
            listAssets(fixture);
            const left = download(fixture, 'verify');
            expect(left.status).toBe(1);
            expect(left.output).toContain('does not list the packages kits/publish-matrix.json names');
        });
        withFixture(fixture => {
            writeJson(fixture.fix, 'inventory.json', [{ name: '@mparticle/web-zeta-kit' }]);
            expect(download(fixture, 'verify').status).toBe(1);
        });
    });

    itBash('refuses a tarball whose bytes are not the manifest\'s', () => {
        withFixture(fixture => {
            fs.appendFileSync(path.join(fixture.fix, fixture.manifest.packages[1].file), 'x');
            const result = download(fixture, 'verify');
            expect(result.status).toBe(1);
            expect(result.output).toContain('does not match npm-manifest.json');
        });
    });

    itBash('refuses a tarball the manifest does not list', () => {
        withFixture(fixture => {
            fs.copyFileSync(
                path.join(fixture.fix, fixture.manifest.packages[0].file),
                path.join(fixture.fix, 'extra-3.5.0.tgz')
            );
            writeJson(fixture.fix, 'assets.json', [
                asset('npm-manifest.json'),
                ...fixture.manifest.packages.map((entry: Entry, index: number) => asset(entry.file, 'uploaded', APP, index + 2)),
                asset('extra-3.5.0.tgz', 'uploaded', APP, 99),
            ]);
            const result = download(fixture, 'verify');
            expect(result.status).toBe(1);
            expect(result.output).toContain('are not the ones npm-manifest.json lists');
        });
    });

    itBash('refuses a listed tarball that is missing from the Release', () => {
        withFixture(fixture => {
            fs.rmSync(path.join(fixture.fix, fixture.manifest.packages[0].file));
            const result = download(fixture, 'verify');
            expect(result.status).toBe(1);
        });
    });

    itBash('refuses a tarball whose package.json is another package, even with matching digests', () => {
        withFixture(fixture => {
            fixture.manifest.packages[0] = writeTarball(fixture.fix, {
                name: '@mparticle/web-kit-one-kit',
                as: '@mparticle/web-sdk-other',
            });
            writeManifest(fixture);
            const result = download(fixture, 'verify');
            expect(result.status).toBe(1);
            expect(result.output).toContain('package.json name, version, private or repository');
        });
    });

    itBash.each([
        'https://github.com/example/other',
        'https://github.com/mParticle/mparticle-web-sdk-evil',
        'https://example.com/mParticle/mparticle-web-sdk',
    ])('refuses a tarball that names %s as its repository, which npm provenance would refuse', repository => {
        withFixture(fixture => {
            fixture.manifest.packages[0] = writeTarball(fixture.fix, {
                name: '@mparticle/web-kit-one-kit',
                repository,
            });
            writeManifest(fixture);
            expect(download(fixture, 'verify').status).toBe(1);
        });
    });

    itBash.each([
        'git+https://github.com/mParticle/mparticle-web-sdk.git',
        'git@github.com:mParticle/mparticle-web-sdk.git',
        'github:mParticle/mparticle-web-sdk',
    ])('accepts a tarball that names its repository as %s', repository => {
        withFixture(fixture => {
            fixture.manifest.packages[0] = writeTarball(fixture.fix, {
                name: '@mparticle/web-kit-one-kit',
                repository,
            });
            writeManifest(fixture);
            expect(download(fixture, 'verify').status).toBe(0);
        });
    });

    itBash.each([
        ['an unknown schema', (manifest: any) => (manifest.schema = 2)],
        ['another tag', (manifest: any) => (manifest.tag = 'v3.5.1')],
        ['a source commit that is not the tag\'s', (manifest: any) => (manifest.source_sha = 'b'.repeat(40))],
        ['a dist-tag that is not next', (manifest: any) => (manifest.dist_tag = 'latest')],
        ['a package of another version', (manifest: any) => (manifest.packages[0].version = '3.5.1')],
        ['a package outside the @mparticle scope', (manifest: any) => (manifest.packages[0].name = 'other-kit')],
        ['a tarball name with a path', (manifest: any) => (manifest.packages[0].file = '../kit.tgz')],
        ['a malformed integrity', (manifest: any) => (manifest.packages[0].integrity = 'sha512-abc')],
        ['a malformed sha256', (manifest: any) => (manifest.packages[0].sha256 = 'abc')],
        ['a repeated package', (manifest: any) => manifest.packages.push({ ...manifest.packages[0] })],
        ['no packages', (manifest: any) => (manifest.packages = [])],
        ['no package list', (manifest: any) => delete manifest.packages],
    ])('refuses a manifest with %s', (_label, change) => {
        withFixture(fixture => {
            (change as (manifest: any) => void)(fixture.manifest);
            writeManifest(fixture);
            const result = download(fixture, 'verify');
            expect(result.status).toBe(1);
        });
    });

    itBash('refuses a manifest file that holds a second JSON document', () => {
        withFixture(fixture => {
            const first = { ...fixture.manifest, schema: 2 };
            fs.writeFileSync(
                path.join(fixture.fix, 'npm-manifest.json'),
                `${JSON.stringify(first)}\n${JSON.stringify(fixture.manifest)}\n`
            );
            expect(download(fixture, 'verify').status).toBe(1);
        });
    });

    itBash('refuses a Release with no manifest', () => {
        withFixture(fixture => {
            fs.rmSync(path.join(fixture.fix, 'npm-manifest.json'));
            const result = download(fixture, 'verify');
            expect(result.status).not.toBe(0);
        });
    });
});

describe('V3 Step 1: the Environment reviewer check', () => {
    const confirm = (fixture: Fixture) =>
        runStep(fixture, 'verify', 'Confirm the Environment requires a reviewer', {
            GH_REPO: 'mParticle/mparticle-web-sdk',
            ENVIRONMENT: 'npm-publish',
        });

    itBash('passes when the Environment has a required_reviewers protection rule', () => {
        withFixture(fixture => {
            expect(confirm(fixture).status).toBe(0);
        });
    });

    itBash('fails when the Environment has no reviewer rule, so publish never queues unprotected', () => {
        withFixture(fixture => {
            writeJson(fixture.fix, 'environment.json', { protection_rules: [] });
            const result = confirm(fixture);
            expect(result.status).toBe(1);
            expect(result.output).toContain('must require reviewers');
            writeJson(fixture.fix, 'environment.json', { protection_rules: [{ type: 'wait_timer' }] });
            expect(confirm(fixture).status).toBe(1);
        });
    });
});

describe('V3 Step 1: what the registry already holds', () => {
    const registry = (fixture: Fixture, env: Record<string, string> = {}) => {
        fs.writeFileSync(fixture.outputs, '');
        return runStep(fixture, 'verify', 'Check which packages the registry already holds', {
            DRY_RUN: 'false',
            RESUME: 'false',
            RUN_ATTEMPT: '1',
            ...env,
        });
    };
    const prepare = (fixture: Fixture) => {
        writeReader(fixture);
        expect(download(fixture, 'verify').status).toBe(0);
    };

    itBash('asks for the approval when no package is on the registry', () => {
        withFixture(fixture => {
            prepare(fixture);
            expect(registry(fixture).status).toBe(0);
            expect(outputsOf(fixture)).toEqual({ publish_needed: 'true' });
            expect(fs.readFileSync(fixture.summary, 'utf8')).toContain('| `@mparticle/web-sdk` | 3.5.0 | missing |');
        });
    });

    itBash('publishes nothing in a dry run, a half-published release included', () => {
        withFixture(fixture => {
            prepare(fixture);
            expect(registry(fixture, { DRY_RUN: 'true' }).status).toBe(0);
            expect(outputsOf(fixture)).toEqual({ publish_needed: 'false' });
            onRegistry(fixture, fixture.manifest.packages[1]);
            expect(registry(fixture, { DRY_RUN: 'true' }).status).toBe(0);
            expect(outputsOf(fixture)).toEqual({ publish_needed: 'false' });
        });
    });

    itBash('needs no approval when every package is already on the registry with the manifest\'s integrity', () => {
        withFixture(fixture => {
            prepare(fixture);
            fixture.manifest.packages.forEach((entry: Entry) => onRegistry(fixture, entry));
            expect(registry(fixture).status).toBe(0);
            expect(outputsOf(fixture)).toEqual({ publish_needed: 'false' });
        });
    });

    itBash('continues a half-published release only on purpose', () => {
        withFixture(fixture => {
            prepare(fixture);
            onRegistry(fixture, fixture.manifest.packages[1]);
            const stopped = registry(fixture);
            expect(stopped.status).toBe(1);
            expect(stopped.output).toContain('resume=true');
            expect(registry(fixture, { RESUME: 'true' }).status).toBe(0);
            expect(outputsOf(fixture)).toEqual({ publish_needed: 'true' });
            expect(registry(fixture, { RUN_ATTEMPT: '2' }).status).toBe(0);
        });
    });

    itBash('stops when the registry holds the version with other bytes', () => {
        withFixture(fixture => {
            prepare(fixture);
            onRegistry(fixture, fixture.manifest.packages[1], 'sha512-other');
            const result = registry(fixture, { RESUME: 'true' });
            expect(result.status).toBe(1);
            expect(fs.readFileSync(fixture.summary, 'utf8')).toContain('BLOCKED: the registry holds 3.5.0 with other bytes');
        });
    });

    itBash('stops when a publish would move the dist-tag backward, and not for a prerelease of the same version', () => {
        withFixture(fixture => {
            prepare(fixture);
            // Every package on the same release, so only the dist-tag's order decides.
            const setNext = (next: string) =>
                fixture.manifest.packages.forEach((entry: Entry) =>
                    fs.writeFileSync(
                        path.join(fixture.reg, `${entry.name.replace('/', '__')}.json`),
                        JSON.stringify({ 'dist-tags': { next }, versions: { [next]: { dist: { integrity: 'x' } } } })
                    )
                );
            setNext('3.6.0');
            expect(registry(fixture).status).toBe(1);
            expect(fs.readFileSync(fixture.summary, 'utf8')).toContain('next is 3.6.0, which is newer than 3.5.0');
            setNext('3.5.0-rc.1');
            expect(registry(fixture).status).toBe(0);
            setNext('3.4.0');
            expect(registry(fixture).status).toBe(0);
        });
    });

    itBash('stops when every package is on the registry but next names an older version or a prerelease of this one', () => {
        withFixture(fixture => {
            prepare(fixture);
            for (const next of ['3.4.0', '3.5.0-rc.1', 'none']) {
                fixture.manifest.packages.forEach((entry: Entry) => {
                    fs.writeFileSync(
                        path.join(fixture.reg, `${entry.name.replace('/', '__')}.json`),
                        JSON.stringify({
                            'dist-tags': next === 'none' ? {} : { next },
                            versions: { [entry.version]: { dist: { integrity: entry.integrity } } },
                        })
                    );
                });
                const result = registry(fixture);
                expect(result.status).toBe(1);
                expect(fs.readFileSync(fixture.summary, 'utf8')).toContain(`published, but next is ${next}`);
            }
            fixture.manifest.packages.forEach((entry: Entry) => onRegistry(fixture, entry));
            expect(registry(fixture).status).toBe(0);
        });
    });

    itBash('reads an answer without dist-tags as incomplete, never as proof that next is absent', () => {
        withFixture(fixture => {
            prepare(fixture);
            fs.writeFileSync(path.join(fixture.reg, '@mparticle__web-sdk.json'), JSON.stringify({ versions: {} }));
            const result = registry(fixture);
            expect(result.status).toBe(1);
            expect(result.output).toContain('The registry cannot be read');
        });
    });

    itBash('never reads an unreadable registry as missing', () => {
        withFixture(fixture => {
            prepare(fixture);
            const result = registry(fixture, { REGISTRY_DOWN: '1' });
            expect(result.status).toBe(1);
            expect(result.output).toContain('The registry cannot be read');
            expect(outputsOf(fixture)).toEqual({});
        });
    });

    itBash('never reads a 404 whose transfer did not finish as missing', () => {
        withFixture(fixture => {
            prepare(fixture);
            const result = registry(fixture, { REGISTRY_CURL_FAILS: '1' });
            expect(result.status).toBe(1);
            expect(result.output).toContain('The registry cannot be read');
        });
    });
});

describe('V3 Step 1: publishing', () => {
    const prepare = (fixture: Fixture) => {
        writeReader(fixture, 'publish');
        expect(download(fixture, 'publish', { EXPECTED_MANIFEST_SHA256: manifestDigest(fixture) }).status).toBe(0);
    };
    const publish = (fixture: Fixture, env: Record<string, string> = {}) =>
        runStep(fixture, 'publish', 'Publish the tarballs the registry lacks', {
            PUBLISH_BUDGET_SECONDS: stepNamed('publish', 'Publish the tarballs the registry lacks').env
                .PUBLISH_BUDGET_SECONDS,
            APPROVED_TAG_SHA: SOURCE_SHA,
            ...env,
        });
    const published = (fixture: Fixture) =>
        fs
            .readFileSync(fixture.npmLog, 'utf8')
            .split('\n')
            .filter(Boolean)
            .map(line => path.basename(line.split(' ')[1]));
    const finalCheck = (fixture: Fixture, env: Record<string, string> = {}) =>
        runStep(fixture, 'publish', 'Check every package against the registry', env);

    itBash('publishes the core package first, then the kits, each by its tarball with provenance and the dist-tag', () => {
        withFixture(fixture => {
            prepare(fixture);
            const result = publish(fixture);
            expect(result.status).toBe(0);
            expect(published(fixture)).toEqual([
                'mparticle-web-sdk-3.5.0.tgz',
                'mparticle-web-kit-one-kit-3.5.0.tgz',
                'mparticle-web-zeta-kit-3.5.0.tgz',
            ]);
            for (const line of fs.readFileSync(fixture.npmLog, 'utf8').split('\n').filter(Boolean)) {
                expect(line).toMatch(/^publish \S+\.tgz --provenance --access public --tag next$/);
            }
            expect(finalCheck(fixture).status).toBe(0);
            expect(fs.readFileSync(fixture.summary, 'utf8')).toContain('| `@mparticle/web-sdk` | 3.5.0 | published, same integrity | 3.5.0 |');
        });
    });

    itBash('skips what the registry holds, so a re-run publishes only what is missing', () => {
        withFixture(fixture => {
            prepare(fixture);
            expect(publish(fixture, { FAILPKG: 'zeta' }).status).toBe(1);
            expect(published(fixture)).toEqual([
                'mparticle-web-sdk-3.5.0.tgz',
                'mparticle-web-kit-one-kit-3.5.0.tgz',
                'mparticle-web-zeta-kit-3.5.0.tgz',
            ]);
            const failed = finalCheck(fixture);
            expect(failed.status).toBe(1);
            expect(fs.readFileSync(fixture.summary, 'utf8')).toContain('NOT PUBLISHED (missing)');

            fs.writeFileSync(fixture.npmLog, '');
            expect(publish(fixture).status).toBe(0);
            expect(published(fixture)).toEqual(['mparticle-web-zeta-kit-3.5.0.tgz']);
            expect(finalCheck(fixture).status).toBe(0);

            fs.writeFileSync(fixture.npmLog, '');
            expect(publish(fixture).status).toBe(0);
            expect(published(fixture)).toEqual([]);
        });
    });

    itBash('goes on with the kits after a kit fails, and fails the step', () => {
        withFixture(fixture => {
            prepare(fixture);
            const result = publish(fixture, { FAILPKG: 'one-kit' });
            expect(result.status).toBe(1);
            expect(published(fixture)).toContain('mparticle-web-zeta-kit-3.5.0.tgz');
            expect(result.output).toContain('Re-run the failed jobs');
        });
    });

    itBash('stops starting packages when the time budget is spent', () => {
        withFixture(
            fixture => {
                prepare(fixture);
                const result = publish(fixture, {
                    FAILPKG: '-kit-',
                    PUBLISH_BUDGET_SECONDS: '450',
                    DETERMINISTIC_CLOCK: '1',
                });
                expect(result.status).toBe(1);
                expect(published(fixture)).toEqual([
                    'mparticle-web-sdk-3.5.0.tgz',
                    'mparticle-web-kit-a-kit-3.5.0.tgz',
                    'mparticle-web-kit-b-kit-3.5.0.tgz',
                ]);
                expect(result.output).toContain('The time budget for publishing is spent');
            },
            ['@mparticle/web-kit-a-kit', '@mparticle/web-kit-b-kit', '@mparticle/web-kit-c-kit', '@mparticle/web-kit-d-kit']
        );
    });

    itBash('writes nothing when a kit the run reaches last is already on the registry with other bytes', () => {
        withFixture(fixture => {
            prepare(fixture);
            onRegistry(fixture, fixture.manifest.packages[2], 'sha512-other');
            const result = publish(fixture);
            expect(result.status).toBe(1);
            expect(published(fixture)).toEqual([]);
            expect(result.output).toContain('nothing was');
        });
    });

    itBash('publishes no kit after the core package fails', () => {
        withFixture(fixture => {
            prepare(fixture);
            const result = publish(fixture, { FAILPKG: 'web-sdk' });
            expect(result.status).toBe(1);
            expect(published(fixture)).toEqual(['mparticle-web-sdk-3.5.0.tgz']);
        });
    });

    itBash('counts a publish npm reported as failed, when the registry then holds it, as published', () => {
        withFixture(fixture => {
            prepare(fixture);
            const result = publish(fixture, { LOSTANSWER: 'zeta' });
            expect(result.status).toBe(0);
            expect(result.output).toContain('reported an error for');
            expect(finalCheck(fixture).status).toBe(0);
        });
    });

    itBash('publishes all packages without per-package sleeps when the registry lags, and retries the final check until visible', () => {
        withFixture(fixture => {
            prepare(fixture);
            const result = publish(fixture, { LAG_READS: '3', LAG_ONLY: 'zeta' });
            expect(result.status).toBe(0);
            expect(published(fixture)).toEqual([
                'mparticle-web-sdk-3.5.0.tgz',
                'mparticle-web-kit-one-kit-3.5.0.tgz',
                'mparticle-web-zeta-kit-3.5.0.tgz',
            ]);
            expect(fs.readFileSync(fixture.sleepLog, 'utf8')).toBe('');

            fs.writeFileSync(fixture.curlLog, '');
            const checked = finalCheck(fixture, { LAG_READS: '3', LAG_ONLY: 'zeta' });
            expect(checked.status).toBe(0);
            expect(fs.readFileSync(fixture.sleepLog, 'utf8').trim().length).toBeGreaterThan(0);
            const finalReads = fs.readFileSync(fixture.curlLog, 'utf8').split('\n').filter(Boolean);
            expect(finalReads.filter(u => u.includes('web-sdk'))).toHaveLength(1);
            expect(finalReads.filter(u => u.includes('one-kit'))).toHaveLength(1);
            expect(finalReads.filter(u => u.includes('zeta-kit'))).toHaveLength(4);
            const summary = fs.readFileSync(fixture.summary, 'utf8');
            for (const entry of fixture.manifest.packages as Entry[]) {
                expect(summary).toContain(`| \`${entry.name}\` | ${entry.version} | published, same integrity | ${entry.version} |`);
            }
        });
    });

    itBash('warns without failing when lag-only packages published with exit 0 never appear before the deadline', () => {
        withFixture(fixture => {
            prepare(fixture);
            expect(publish(fixture, { LAG_READS: '999' }).status).toBe(0);
            fs.writeFileSync(fixture.sleepLog, '');
            const checked = finalCheck(fixture, {
                LAG_READS: '999',
                FINAL_CHECK_TIMEOUT_SECONDS: '30',
            });
            expect(checked.status).toBe(0);
            expect(checked.output).toContain('::warning::');
            const slept = fs
                .readFileSync(fixture.sleepLog, 'utf8')
                .split('\n')
                .filter(Boolean)
                .reduce((sum, n) => sum + Number(n), 0);
            expect(slept).toBeGreaterThanOrEqual(15);
            expect(slept).toBeLessThanOrEqual(30);
            const summary = fs.readFileSync(fixture.summary, 'utf8');
            expect(summary).toContain('npm publish reported success; registry visibility and integrity not yet confirmed');
        });
    });

    itBash('fails the final check when a non-zero publish recovered via version document still lags past the deadline', () => {
        withFixture(fixture => {
            prepare(fixture);
            expect(publish(fixture, { LOSTANSWER: 'zeta', LAG_READS: '999' }).status).toBe(0);
            fs.writeFileSync(fixture.sleepLog, '');
            const checked = finalCheck(fixture, {
                LAG_READS: '999',
                LAG_ONLY: 'zeta',
                FINAL_CHECK_TIMEOUT_SECONDS: '30',
            });
            expect(checked.status).toBe(1);
            expect(checked.output).not.toContain('::warning::@mparticle/web-zeta-kit');
            const slept = fs
                .readFileSync(fixture.sleepLog, 'utf8')
                .split('\n')
                .filter(Boolean)
                .reduce((sum, n) => sum + Number(n), 0);
            expect(slept).toBeGreaterThanOrEqual(15);
            expect(slept).toBeLessThanOrEqual(30);
            expect(fs.readFileSync(fixture.summary, 'utf8')).toContain('NOT PUBLISHED (missing)');
        });
    });

    itBash('fails the final check when a package published in this run has an integrity mismatch, is missing after a publish error, was not published by this run, or when the registry is unreadable', () => {
        withFixture(fixture => {
            prepare(fixture);
            expect(publish(fixture).status).toBe(0);
            onRegistry(fixture, fixture.manifest.packages[2], 'sha512-other');
            fs.writeFileSync(fixture.sleepLog, '');
            const mismatch = finalCheck(fixture, {
                FINAL_CHECK_TIMEOUT_SECONDS: '30',
                DETERMINISTIC_CLOCK: '1',
            });
            expect(mismatch.status).toBe(1);
            expect(mismatch.output).not.toContain('::warning::');
            expect(fs.readFileSync(fixture.sleepLog, 'utf8')).toBe('');
            expect(fs.readFileSync(fixture.summary, 'utf8')).toContain('NOT PUBLISHED (sha512-other)');
        });
        withFixture(fixture => {
            prepare(fixture);
            expect(publish(fixture, { FAILPKG: 'zeta', DETERMINISTIC_CLOCK: '1' }).status).toBe(1);
            fs.writeFileSync(fixture.sleepLog, '');
            const failedPublish = finalCheck(fixture, {
                FINAL_CHECK_TIMEOUT_SECONDS: '30',
                DETERMINISTIC_CLOCK: '1',
            });
            expect(failedPublish.status).toBe(1);
            expect(failedPublish.output).not.toContain('::warning::');
            expect(fs.readFileSync(fixture.sleepLog, 'utf8')).toBe('');
            expect(fs.readFileSync(fixture.summary, 'utf8')).toContain('NOT PUBLISHED (missing)');
        });
        withFixture(fixture => {
            prepare(fixture);
            onRegistry(fixture, fixture.manifest.packages[0]);
            onRegistry(fixture, fixture.manifest.packages[1]);
            const notPublished = finalCheck(fixture, {
                FINAL_CHECK_TIMEOUT_SECONDS: '30',
                DETERMINISTIC_CLOCK: '1',
            });
            expect(notPublished.status).toBe(1);
            expect(notPublished.output).not.toContain('::warning::');
            expect(fs.readFileSync(fixture.sleepLog, 'utf8')).toBe('');
            expect(fs.readFileSync(fixture.summary, 'utf8')).toContain('NOT PUBLISHED (missing)');
        });
        withFixture(fixture => {
            prepare(fixture);
            expect(publish(fixture).status).toBe(0);
            fs.writeFileSync(fixture.sleepLog, '');
            const unreadable = finalCheck(fixture, {
                REGISTRY_DOWN: '1',
                FINAL_CHECK_TIMEOUT_SECONDS: '30',
                DETERMINISTIC_CLOCK: '1',
            });
            expect(unreadable.status).toBe(1);
            expect(unreadable.output).not.toContain('::warning::');
            expect(fs.readFileSync(fixture.summary, 'utf8')).toContain('NOT PUBLISHED (unreadable)');
        });
    });

    itBash('reads the version document when npm reports an error, even while the abbreviated packument lags', () => {
        withFixture(fixture => {
            prepare(fixture);
            const result = publish(fixture, { LOSTANSWER: 'zeta', LAG_READS: '999', VERSION_LAG_READS: '1' });
            expect(result.status).toBe(0);
            expect(result.output).toContain('is on npm with the manifest\'s integrity');
            expect(fs.readFileSync(fixture.curlLog, 'utf8')).toContain(
                'https://registry.npmjs.org/@mparticle%2Fweb-zeta-kit/3.5.0'
            );
        });
    });

    itBash('recovers the core package when the version document lags past 30 seconds', () => {
        withFixture(fixture => {
            prepare(fixture);
            const result = publish(fixture, {
                LOSTANSWER: 'web-sdk',
                LAG_READS: '999',
                VERSION_LAG_READS: '6',
                DETERMINISTIC_CLOCK: '1',
            });
            expect(result.status).toBe(0);
            expect(published(fixture)).toEqual([
                'mparticle-web-sdk-3.5.0.tgz',
                'mparticle-web-kit-one-kit-3.5.0.tgz',
                'mparticle-web-zeta-kit-3.5.0.tgz',
            ]);
            const slept = fs
                .readFileSync(fixture.sleepLog, 'utf8')
                .split('\n')
                .filter(Boolean)
                .reduce((sum, n) => sum + Number(n), 0);
            expect(slept).toBeGreaterThan(30);
            expect(slept).toBeLessThanOrEqual(300);
        });
    });

    itBash('caps version-document recovery to the remaining budget on exhausted budgets and transport timeouts', () => {
        withFixture(fixture => {
            prepare(fixture);
            const exhausted = publish(fixture, {
                LOSTANSWER: 'zeta',
                NPM_SIMULATE_SECONDS: '20',
                PUBLISH_BUDGET_SECONDS: '50',
                DETERMINISTIC_CLOCK: '1',
            });
            expect(exhausted.status).toBe(1);
            expect(fs.readFileSync(fixture.curlLog, 'utf8')).not.toContain('/3.5.0');
        });
        withFixture(fixture => {
            prepare(fixture);
            const timedOut = publish(fixture, {
                FAILPKG: 'zeta',
                VERSION_CURL_SIMULATE_SECONDS: '60',
                PUBLISH_BUDGET_SECONDS: '45',
                DETERMINISTIC_CLOCK: '1',
            });
            expect(timedOut.status).toBe(1);
            const versionReads = fs
                .readFileSync(fixture.curlLog, 'utf8')
                .split('\n')
                .filter(u => u.endsWith('/3.5.0'));
            expect(versionReads).toHaveLength(2);
            const slept = fs
                .readFileSync(fixture.sleepLog, 'utf8')
                .split('\n')
                .filter(Boolean)
                .reduce((sum, n) => sum + Number(n), 0);
            expect(slept).toBe(3);
        });
    });

    itBash('reports other-bytes and core-failed runs in the final check without retry waits', () => {
        withFixture(fixture => {
            prepare(fixture);
            onRegistry(fixture, fixture.manifest.packages[0]);
            onRegistry(fixture, fixture.manifest.packages[1], 'sha512-other');
            onRegistry(fixture, fixture.manifest.packages[2]);
            const checked = finalCheck(fixture, {
                FINAL_CHECK_TIMEOUT_SECONDS: '300',
                DETERMINISTIC_CLOCK: '1',
            });
            expect(checked.status).toBe(1);
            expect(fs.readFileSync(fixture.sleepLog, 'utf8')).toBe('');
            expect(fs.readFileSync(fixture.summary, 'utf8')).toContain('NOT PUBLISHED (sha512-other)');
        });
        withFixture(fixture => {
            prepare(fixture);
            expect(publish(fixture, { FAILPKG: 'web-sdk', DETERMINISTIC_CLOCK: '1' }).status).toBe(1);
            fs.writeFileSync(fixture.sleepLog, '');
            const checked = finalCheck(fixture, {
                FINAL_CHECK_TIMEOUT_SECONDS: '300',
                DETERMINISTIC_CLOCK: '1',
            });
            expect(checked.status).toBe(1);
            expect(fs.readFileSync(fixture.sleepLog, 'utf8')).toBe('');
            expect(fs.readFileSync(fixture.summary, 'utf8')).toContain('NOT PUBLISHED (missing)');
        });
    });

    itBash('enforces the final-check deadline on the first sweep with slow HTTP responses', () => {
        withFixture(fixture => {
            prepare(fixture);
            expect(publish(fixture).status).toBe(0);
            fs.writeFileSync(fixture.sleepLog, '');
            fs.writeFileSync(fixture.curlLog, '');
            const checked = finalCheck(fixture, {
                CURL_SIMULATE_SECONDS: '60',
                FINAL_CHECK_TIMEOUT_SECONDS: '45',
                DETERMINISTIC_CLOCK: '1',
            });
            expect(checked.status).toBe(1);
            const reads = fs.readFileSync(fixture.curlLog, 'utf8').split('\n').filter(Boolean);
            expect(reads).toHaveLength(2);
            const slept = fs
                .readFileSync(fixture.sleepLog, 'utf8')
                .split('\n')
                .filter(Boolean)
                .reduce((sum, n) => sum + Number(n), 0);
            expect(slept).toBe(3);
            const summary = fs.readFileSync(fixture.summary, 'utf8');
            expect(summary).toContain('NOT PUBLISHED (unreadable)');
            expect(summary).toContain('NOT CHECKED (deadline reached)');
        });
    });

    itBash('does not publish a version the registry holds with other bytes', () => {
        withFixture(fixture => {
            prepare(fixture);
            onRegistry(fixture, fixture.manifest.packages[1], 'sha512-other');
            const result = publish(fixture);
            expect(result.status).toBe(1);
            expect(published(fixture)).toEqual([]);
            expect(result.output).toContain('other bytes');
        });
    });

    itBash('does not move the dist-tag backward when a newer release published while this run waited', () => {
        withFixture(fixture => {
            prepare(fixture);
            fs.writeFileSync(
                path.join(fixture.reg, '@mparticle__web-sdk.json'),
                JSON.stringify({ 'dist-tags': { next: '3.6.0' }, versions: { '3.6.0': { dist: { integrity: 'x' } } } })
            );
            const result = publish(fixture);
            expect(result.status).toBe(1);
            expect(result.output).toContain('publishing would move it backward');
            expect(published(fixture)).toEqual([]);
        });
    });

    itBash('writes nothing when the tag moved while the packages were read', () => {
        withFixture(fixture => {
            prepare(fixture);
            const result = publish(fixture, { APPROVED_TAG_SHA: 'b'.repeat(40) });
            expect(result.status).toBe(1);
            expect(result.output).toContain('was approved');
            expect(result.output).toContain('The tag changed');
            expect(published(fixture)).toEqual([]);
            // Every package was read before the tag was looked at.
            const reads = fs.readFileSync(fixture.curlLog, 'utf8');
            for (const entry of fixture.manifest.packages) {
                expect(reads).toContain(`https://registry.npmjs.org/${entry.name.replace('/', '%2F')}`);
            }
        });
    });

    itBash('publishes no more once the tag moves in the middle of the run', () => {
        withFixture(fixture => {
            prepare(fixture);
            const result = publish(fixture, { MOVETAG_AFTER: 'web-sdk' });
            expect(result.status).toBe(1);
            expect(published(fixture)).toEqual(['mparticle-web-sdk-3.5.0.tgz']);
            expect(result.output).toContain('The tag changed');
        });
    });

    itBash.each(['3.4.0', '3.5.0-rc.1', 'none'])(
        'writes nothing when a package is already on the registry and next is %s',
        next => {
            withFixture(fixture => {
                prepare(fixture);
                const core = fixture.manifest.packages[1];
                fs.writeFileSync(
                    path.join(fixture.reg, '@mparticle__web-sdk.json'),
                    JSON.stringify({
                        'dist-tags': next === 'none' ? {} : { next },
                        versions: { [core.version]: { dist: { integrity: core.integrity } } },
                    })
                );
                const result = publish(fixture);
                expect(result.status).toBe(1);
                expect(published(fixture)).toEqual([]);
                expect(result.output).toContain(`next is ${next}`);
            });
        }
    );

    itBash('stops a package that starts after the time budget is spent', () => {
        withFixture(fixture => {
            prepare(fixture);
            const result = publish(fixture, { PUBLISH_BUDGET_SECONDS: '0' });
            expect(result.status).toBe(1);
            expect(published(fixture)).toEqual([]);
            expect(result.output).toContain('The time budget for publishing is spent');
        });
    });

    itBash('publishes nothing when the registry cannot be read', () => {
        withFixture(fixture => {
            prepare(fixture);
            const result = publish(fixture, { REGISTRY_DOWN: '1' });
            expect(result.status).toBe(1);
            expect(published(fixture)).toEqual([]);
        });
    });

    itBash('warns on an older next dist-tag for a package published in this run, and fails on a newer or unexpected next', () => {
        withFixture(fixture => {
            prepare(fixture);
            expect(publish(fixture).status).toBe(0);
            const core = fixture.manifest.packages[1];
            for (const next of ['3.4.0', '3.5.0-rc.1']) {
                fs.writeFileSync(fixture.summary, '');
                fs.writeFileSync(fixture.sleepLog, '');
                fs.writeFileSync(
                    path.join(fixture.reg, '@mparticle__web-sdk.json'),
                    JSON.stringify({
                        'dist-tags': { next },
                        versions: { [core.version]: { dist: { integrity: core.integrity } } },
                    })
                );
                const result = finalCheck(fixture, {
                    FINAL_CHECK_TIMEOUT_SECONDS: '30',
                });
                expect(result.status).toBe(0);
                expect(result.output).toContain('::warning::');
                const slept = fs
                    .readFileSync(fixture.sleepLog, 'utf8')
                    .split('\n')
                    .filter(Boolean)
                    .reduce((sum, n) => sum + Number(n), 0);
                expect(slept).toBeGreaterThanOrEqual(15);
                expect(slept).toBeLessThanOrEqual(30);
                expect(fs.readFileSync(fixture.summary, 'utf8')).toContain(
                    'npm publish reported success; registry visibility and integrity not yet confirmed'
                );
            }
            for (const next of ['3.6.0', 'none', 'not-a-version']) {
                fs.writeFileSync(fixture.summary, '');
                fs.writeFileSync(fixture.sleepLog, '');
                fs.writeFileSync(
                    path.join(fixture.reg, '@mparticle__web-sdk.json'),
                    JSON.stringify({
                        'dist-tags': next === 'none' ? {} : { next },
                        versions: { [core.version]: { dist: { integrity: core.integrity } } },
                    })
                );
                const result = finalCheck(fixture, {
                    FINAL_CHECK_TIMEOUT_SECONDS: '30',
                });
                expect(result.status).toBe(1);
                expect(result.output).not.toContain('::warning::');
                if (next !== 'none') {
                    expect(fs.readFileSync(fixture.sleepLog, 'utf8')).toBe('');
                }
                expect(fs.readFileSync(fixture.summary, 'utf8')).toContain(
                    `published, but next is ${next}, not ${core.version}`
                );
            }
        });
    });

    it('keeps both registry reader steps identical across verify and publish jobs', () => {
        expect(stepNamed('verify', 'Write the registry reader').run).toBe(
            stepNamed('publish', 'Write the registry reader').run
        );
    });

    itBash('fails the final check when the manifest lists no package', () => {
        withFixture(fixture => {
            prepare(fixture);
            fixture.manifest.packages = [];
            fs.writeFileSync(path.join(fixture.runner, 'release-assets', 'npm-manifest.json'), JSON.stringify(fixture.manifest));
            const result = finalCheck(fixture);
            expect(result.status).toBe(1);
        });
    });

    itBash.each(['Confirm the tag still names the approved commit', 'Confirm the tag did not move while publishing'])(
        'refuses a tag that moved: %s',
        stepName => {
            withFixture(fixture => {
                writeReader(fixture, 'publish');
                const confirm = (sha: string) => {
                    writeJson(fixture.fix, 'ref.json', { object: { type: 'commit', sha } });
                    return runStep(fixture, 'publish', stepName, { APPROVED_TAG_SHA: SOURCE_SHA });
                };
                expect(confirm(SOURCE_SHA).status).toBe(0);
                expect(confirm('b'.repeat(40)).status).toBe(1);
            });
        }
    );

    itBash.each([
        ['22.13.0', '11.6.1', 1],
        ['24.19.0', '11.5.0', 1],
        ['24.19.0', '11.5.1', 0],
        ['22.14.0', '11.15.0', 0],
    ])('with node %s and npm %s, the version check exits %s', (node, npm, status) => {
        withFixture(fixture => {
            const script = path.join(fixture.root, 'versions.sh');
            fs.writeFileSync(script, stepNamed('publish', 'Check the Node.js and npm versions').run);
            const result = spawnSync(
                'bash',
                [
                    '--noprofile',
                    '--norc',
                    '-c',
                    `node() { echo "v${node}"; }; npm() { echo "${npm}"; }; set -eo pipefail; source "${script}"`,
                ],
                { encoding: 'utf8', env: { PATH: process.env.PATH || '' } }
            );
            expect(result.status).toBe(status);
        });
    });
});

// Core and every kit move together on next. A newer Release must not publish
// over an older one that stopped part-way; verify refuses it before the
// approval, and publish reads the registry again and refuses it after.
describe('V3 Step 1: core and the kits on one release', () => {
    const CORE = '@mparticle/web-sdk';
    const ONE = '@mparticle/web-kit-one-kit';
    const ZETA = '@mparticle/web-zeta-kit';

    // The registry with each package's next as given; a package on this
    // release holds it with the manifest's integrity.
    const setNexts = (fixture: Fixture, nexts: Record<string, string>) => {
        for (const entry of fixture.manifest.packages as Entry[]) {
            const next = nexts[entry.name];
            fs.writeFileSync(
                path.join(fixture.reg, `${entry.name.replace('/', '__')}.json`),
                JSON.stringify({
                    'dist-tags': { next },
                    versions: {
                        [next]: { dist: { integrity: next === VERSION ? entry.integrity : 'sha512-earlier' } },
                    },
                })
            );
        }
    };
    const verify = (fixture: Fixture, env: Record<string, string> = {}) => {
        writeReader(fixture, 'verify');
        expect(download(fixture, 'verify').status).toBe(0);
        fs.writeFileSync(fixture.outputs, '');
        return runStep(fixture, 'verify', 'Check which packages the registry already holds', {
            DRY_RUN: 'false',
            RESUME: 'false',
            RUN_ATTEMPT: '1',
            ...env,
        });
    };
    const publish = (fixture: Fixture) => {
        writeReader(fixture, 'publish');
        expect(download(fixture, 'publish', { EXPECTED_MANIFEST_SHA256: manifestDigest(fixture) }).status).toBe(0);
        return runStep(fixture, 'publish', 'Publish the tarballs the registry lacks', {
            PUBLISH_BUDGET_SECONDS: '5400',
            APPROVED_TAG_SHA: SOURCE_SHA,
        });
    };
    const published = (fixture: Fixture) =>
        fs
            .readFileSync(fixture.npmLog, 'utf8')
            .split('\n')
            .filter(Boolean)
            .map(line => path.basename(line.split(' ')[1]));

    itBash('refuses a kit left on an older release, in verify and in publish', () => {
        withFixture(fixture => {
            setNexts(fixture, { [CORE]: '3.4.0', [ONE]: '3.4.0', [ZETA]: '3.3.0' });
            for (const env of [{}, { RESUME: 'true' }, { RUN_ATTEMPT: '2' }]) {
                const verified = verify(fixture, env);
                expect(verified.status).toBe(1);
                expect(verified.output).toContain('not all on one earlier release');
                expect(verified.output).toContain(`${ZETA} 3.3.0`);
                expect(verified.output).toContain(`${CORE} 3.4.0`);
                expect(verified.output).toContain('resume=true');
                expect(outputsOf(fixture)).toEqual({});
            }
            expect(fs.readFileSync(fixture.summary, 'utf8')).toContain('BLOCKED: The packages not on 3.5.0');

            const result = publish(fixture);
            expect(result.status).toBe(1);
            expect(result.output).toContain(`::error::The packages not on 3.5.0 are not all on one earlier release`);
            expect(result.output).toContain(`${ZETA} 3.3.0`);
            expect(published(fixture)).toEqual([]);
        });
    });

    itBash('refuses a resume of this release while a kit is still on an older release than the rest', () => {
        withFixture(fixture => {
            setNexts(fixture, { [CORE]: VERSION, [ONE]: '3.4.0', [ZETA]: '3.3.0' });
            expect(verify(fixture, { RESUME: 'true' }).status).toBe(1);
            expect(publish(fixture).status).toBe(1);
            expect(published(fixture)).toEqual([]);
        });
    });

    itBash('continues this release when every package is on it or on the one release before it', () => {
        withFixture(fixture => {
            setNexts(fixture, { [CORE]: VERSION, [ONE]: VERSION, [ZETA]: '3.4.0' });
            expect(verify(fixture, { RESUME: 'true' }).status).toBe(0);
            expect(outputsOf(fixture)).toEqual({ publish_needed: 'true' });
            const result = publish(fixture);
            expect(result.status).toBe(0);
            expect(published(fixture)).toEqual(['mparticle-web-zeta-kit-3.5.0.tgz']);
        });
    });

    itBash('publishes when every package is on the release before this one', () => {
        withFixture(fixture => {
            setNexts(fixture, { [CORE]: '3.4.0', [ONE]: '3.4.0', [ZETA]: '3.4.0' });
            expect(verify(fixture).status).toBe(0);
            expect(outputsOf(fixture)).toEqual({ publish_needed: 'true' });
            const result = publish(fixture);
            expect(result.status).toBe(0);
            expect(published(fixture)).toEqual([
                'mparticle-web-sdk-3.5.0.tgz',
                'mparticle-web-kit-one-kit-3.5.0.tgz',
                'mparticle-web-zeta-kit-3.5.0.tgz',
            ]);
        });
    });

    itBash('refuses when a package is on a release newer than this one', () => {
        withFixture(fixture => {
            for (const nexts of [
                { [CORE]: '3.4.0', [ONE]: '3.4.0', [ZETA]: '3.6.0' },
                { [CORE]: VERSION, [ONE]: '3.6.0', [ZETA]: VERSION },
            ]) {
                setNexts(fixture, nexts);
                const verified = verify(fixture, { RESUME: 'true' });
                expect(verified.status).toBe(1);
                expect(verified.output).toContain('names a release newer than 3.5.0');
                expect(verified.output).toContain('3.6.0');
                fs.writeFileSync(fixture.npmLog, '');
                const result = publish(fixture);
                expect(result.status).toBe(1);
                expect(result.output).toContain('names a release newer than 3.5.0');
                expect(published(fixture)).toEqual([]);
            }
        });
    });
});

describe('publishCore', () => {
    const manifest = { name: '@mparticle/web-sdk', version: '3.29.2' };
    const artifact = { integrity: 'sha512-local', tarballPath: '/core.tgz' };
    const options = (overrides: Record<string, unknown> = {}) => ({
        coreManifest: manifest,
        validatePackageContents: () => undefined,
        packPackage: () => artifact,
        waitForPublishedCore: jest.fn(),
        ...overrides,
    });

    it('refuses a tag whose package.json holds another version', async () => {
        await expect(
            publishCore('3.29.3', 'next', options())
        ).rejects.toThrow('Core SDK is 3.29.2, expected 3.29.3');
    });

    it('publishes the packed tarball with the dist-tag', async () => {
        const publishTarball = jest.fn(() => Promise.resolve('published'));
        await expect(
            publishCore('3.29.2', 'next', options({ publishTarball }))
        ).resolves.toEqual({ name: manifest.name, result: 'published' });
        expect(publishTarball).toHaveBeenCalledWith(
            { name: manifest.name, ...artifact },
            '3.29.2',
            'next'
        );
    });

    it('counts a version npm holds with the same integrity as done', async () => {
        await expect(
            publishCore(
                '3.29.2',
                'next',
                options({ publishTarball: () => 'skipped' })
            )
        ).resolves.toEqual({
            name: manifest.name,
            result: 'already on npm with the same integrity',
        });
    });

    it('fails when npm holds the version with other bytes', async () => {
        const mismatch = new Error(
            '@mparticle/web-sdk@3.29.2 already exists with integrity sha512-other; local artifact is sha512-local'
        );
        const waitForPublishedCore = jest.fn();
        await expect(
            publishCore(
                '3.29.2',
                'next',
                options({
                    publishTarball: () => {
                        throw mismatch;
                    },
                    waitForPublishedCore,
                })
            )
        ).rejects.toBe(mismatch);
        expect(waitForPublishedCore).not.toHaveBeenCalled();
    });

    it('reads npm after a publish npm reported as failed', async () => {
        const ambiguous = Object.assign(new Error('npm publish failed'), {
            code: 'PUBLISH_AMBIGUOUS',
        });
        const waitForPublishedCore = jest.fn();
        await expect(
            publishCore(
                '3.29.2',
                'next',
                options({
                    publishTarball: () => Promise.reject(ambiguous),
                    waitForPublishedCore,
                })
            )
        ).resolves.toEqual({
            name: manifest.name,
            result: 'published after npm reported an error',
        });
        expect(waitForPublishedCore).toHaveBeenCalledWith(
            { name: manifest.name, ...artifact },
            '3.29.2',
            'next'
        );
    });
});

// A first dispatch from the release tag published core and some kits, then
// stopped: npm has core and those kits on next at the tag's version, and the
// other kits still on the version before it. A second dispatch from the same
// tag runs the release job's npm check and core publish, then Publish V3
// kits, with npm stood in for at the child process.
describe('publish-kits.js: a second run after a partial kit publish', () => {
    // Release Please versions core and every kit together.
    const { name: CORE, version } = require('../../package.json');
    const [major, minor, patch] = version.split('.').map(Number);
    const earlier =
        patch > 0 ? `${major}.${minor}.${patch - 1}` : `${major}.${minor - 1}.0`;
    const newer = `${major}.${minor + 1}.0`;
    const kits: string[] = loadReleaseInventory().publishEntries.map(
        (entry: { name: string }) => entry.name
    );
    const kitsOnNpm = kits.slice(0, 12);
    const missingKits = kits.slice(12);
    const integrityOf = (name: string) => `sha512-${name}@${version}`;

    // npm as the first run left it. The scripts' npm view, npm pack and
    // npm publish read it and add to it.
    const partialNpm = () => {
        const distTags: Record<string, string> = { [CORE]: version };
        const integrities: Record<string, string> = {
            [`${CORE}@${version}`]: integrityOf(CORE),
        };
        for (const kit of kitsOnNpm) {
            distTags[kit] = version;
            integrities[`${kit}@${version}`] = integrityOf(kit);
        }
        for (const kit of missingKits) {
            distTags[kit] = earlier;
        }
        const tarballs = new Map<string, string>();
        const published: string[] = [];
        const childProcess = {
            // npm view SPEC FIELD --json ...
            spawnSync: jest.fn((command: string, [, spec, field]: string[]) => {
                const value =
                    field === 'dist.integrity'
                        ? integrities[spec]
                        : distTags[spec];
                return value
                    ? { status: 0, stdout: `${JSON.stringify(value)}\n`, stderr: '' }
                    : { status: 1, stdout: '', stderr: 'npm error code E404' };
            }),
            // npm pack DIRECTORY --json --ignore-scripts --pack-destination DIR
            execFileSync: jest.fn((command: string, [, directory]: string[]) => {
                const { name } = JSON.parse(
                    fs.readFileSync(path.join(directory, 'package.json'), 'utf8')
                );
                const filename = `${name.replace(/[@/]/g, '-')}.tgz`;
                tarballs.set(filename, name);
                return JSON.stringify([
                    { filename, integrity: integrityOf(name) },
                ]);
            }),
            // npm publish TARBALL --provenance --access public --tag next ...
            spawn: jest.fn((command: string, args: string[]) => {
                const name = tarballs.get(path.basename(args[1]));
                published.push(name);
                integrities[`${name}@${version}`] = integrityOf(name);
                if (args[args.indexOf('--tag') + 1] === 'next') {
                    distTags[name] = version;
                }
                const { EventEmitter } = require('events');
                const child = new EventEmitter();
                child.stdout = new EventEmitter();
                child.stderr = new EventEmitter();
                child.stdout.setEncoding = () => undefined;
                child.stderr.setEncoding = () => undefined;
                setTimeout(() => child.emit('close', 0, null), 0);
                return child;
            }),
        };
        return { distTags, published, childProcess };
    };

    // Loads the scripts against that npm, with the publish-kits job's
    // environment for a tag dispatch.
    const withScripts = async (
        npm: ReturnType<typeof partialNpm>,
        test: (scripts: any, summary: string) => Promise<void> | void
    ) => {
        const root = fs.mkdtempSync(
            path.join(os.tmpdir(), 'mparticle-step1-recovery-')
        );
        const env: Record<string, string> = {
            RELEASE_VERSION: version,
            NPM_DIST_TAG: 'next',
            KIT_RELEASE_RECOVERY: 'false',
            GITHUB_STEP_SUMMARY: path.join(root, 'summary.md'),
        };
        const saved = Object.keys(env).map(key => [key, process.env[key]]);
        const log = jest
            .spyOn(console, 'log')
            .mockImplementation(() => undefined);
        const write = jest
            .spyOn(process.stdout, 'write')
            .mockImplementation(() => true);
        try {
            Object.assign(process.env, env);
            let scripts: any;
            jest.isolateModules(() => {
                jest.doMock('node:child_process', () => ({
                    ...jest.requireActual('node:child_process'),
                    ...npm.childProcess,
                }));
                scripts = require('../../scripts/publish-kits');
            });
            await test(scripts, env.GITHUB_STEP_SUMMARY);
        } finally {
            for (const [key, value] of saved) {
                if (value === undefined) {
                    delete process.env[key];
                } else {
                    process.env[key] = value;
                }
            }
            log.mockRestore();
            write.mockRestore();
            jest.dontMock('node:child_process');
            fs.rmSync(root, { force: true, recursive: true });
        }
    };

    it('passes the npm check, leaves core as it is and publishes only the kits npm lacks', async () => {
        const npm = partialNpm();
        await withScripts(npm, async (scripts, summary) => {
            // Check npm before publishing. Before the fix, the first call
            // threw "Current V3 release ... is incomplete on npm".
            scripts.preflightReleaseDistTags(version, 'next', 'v3');
            scripts.preflightKitArtifacts(version, 'next');

            // Publish core from the release tag
            await expect(scripts.publishCore(version, 'next')).resolves.toEqual(
                {
                    name: CORE,
                    result: 'already on npm with the same integrity',
                }
            );
            expect(npm.published).toEqual([]);

            // Publish V3 kits
            await scripts.main();
            expect([...npm.published].sort()).toEqual([...missingKits].sort());
            for (const name of [CORE, ...kits]) {
                expect(npm.distTags[name]).toBe(version);
            }
            const table = fs.readFileSync(summary, 'utf8');
            expect(table).toContain(`| \`${CORE}\` | verified |`);
            for (const kit of kitsOnNpm) {
                expect(table).toContain(`| \`${kit}\` | skipped (identical) |`);
            }
            for (const kit of missingKits) {
                expect(table).toContain(`| \`${kit}\` | published |`);
            }
        });
    });

    it('still refuses to start a newer release on the same npm', async () => {
        const npm = partialNpm();
        await withScripts(npm, scripts => {
            expect(() =>
                scripts.preflightReleaseDistTags(newer, 'next', 'v3')
            ).toThrow(
                `Current V3 release ${version} is incomplete on npm; recover it before starting a newer release`
            );
        });
        expect(npm.published).toEqual([]);
        expect(npm.childProcess.spawn).not.toHaveBeenCalled();
    });

    it('recovers only when the kits not on the version are all on one earlier version', () => {
        const coreOn3310 = (kitVersion: (index: number) => string | null) => (
            packageName: string
        ) =>
            packageName === CORE
                ? '3.31.0'
                : kitVersion(kits.indexOf(packageName));
        const log = jest
            .spyOn(console, 'log')
            .mockImplementation(() => undefined);
        try {
            // The review's reproduction: core on 3.31.0, every kit on 3.30.0.
            expect(
                verifyCurrentReleaseComplete(
                    CORE,
                    'next',
                    coreOn3310(() => '3.30.0'),
                    '3.31.0'
                )
            ).toBe('3.31.0');
            expect(
                verifyCurrentReleaseComplete(
                    CORE,
                    'next',
                    coreOn3310(index => (index < 12 ? '3.31.0' : '3.30.0')),
                    '3.31.0'
                )
            ).toBe('3.31.0');

            for (const kitVersion of [
                // Two earlier versions
                (index: number) => (index === 0 ? '3.29.0' : '3.30.0'),
                // A kit with no next
                (index: number) => (index === 0 ? null : '3.31.0'),
                // A kit ahead of core
                (index: number) => (index === 0 ? '3.32.0' : '3.31.0'),
            ]) {
                expect(() =>
                    verifyCurrentReleaseComplete(
                        CORE,
                        'next',
                        coreOn3310(kitVersion),
                        '3.31.0'
                    )
                ).toThrow('Cannot recover V3 release 3.31.0 on npm');
            }

            expect(() =>
                verifyCurrentReleaseComplete(
                    CORE,
                    'next',
                    coreOn3310(() => '3.30.0'),
                    '3.32.0'
                )
            ).toThrow(
                'Current V3 release 3.31.0 is incomplete on npm; recover it before starting a newer release'
            );
        } finally {
            log.mockRestore();
        }
    });
});
