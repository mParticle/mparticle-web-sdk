/* eslint-env node, es2021 */

// Shadow-mode parity between a V3 candidate and what the current release
// process ships. It never changes anything and never fails a release; the
// shadow workflow reports its result and uploads only a candidate that
// matches.
//
// Git parity, against the release tag (the tag commit is the one
// semantic-release made, with the generated bundles committed):
//   core/<path>  must equal  <path>      (core/dist/mparticle.js -> dist/mparticle.js)
//   kits/<path>  must equal  kits/<path> (the kit's committed dist/)
// Every candidate bundle must be a regular file at the tag with identical
// bytes (compared by git blob ID), and every .js or .js.map file committed in
// dist/ and in each candidate kit's dist/ must be in the candidate.
// The optional modular files are built from the tag at packaging time and
// checked by their metadata digests. The legacy CDN archive need not contain
// them, but must contain every original core/ and kits/ bundle.
// The tag must resolve to metadata.sourceSha and carry metadata.version.
//
// npm parity: each package's tarball SRI (metadata npmIntegrity, which the
// uploader checks against the tarball bytes) must equal
// `npm view <name>@<version> dist.integrity`. A version npm does not have yet
// is "pending", not a failure. A read of the packages stops at the first one
// that differs, since one that differs fails npm parity whatever the rest
// read. Each `npm view` gets at most 30 seconds, and a read of every package
// at most 2 minutes: a package left when the 2 minutes run out reads
// "unavailable" without an `npm view`, so a hung registry cannot hold the job
// until its timeout.
//
// --npm-retry-seconds N (release-gate mode passes 600): npm can take minutes to
// show a version it has accepted, so while npm parity reads pending or
// unavailable, npm is read again with a doubling backoff (15 seconds at first,
// at most 2 minutes apart) until N seconds have passed since the first read,
// with a last read when the window runs out. A fail reading, or a git parity
// problem, stops the wait at once, and so does a `sleep` that fails, instead
// of reading npm again with no wait. Without it (or with 0), npm is read once.
//
// node --experimental-strip-types scripts/v3-release/check-release-parity.ts \
//     --candidate <dir> --tag vX.Y.Z [--npm [--npm-retry-seconds <n>]] \
//     [--report <file>] [--summary <file>] [--github-output <file>]

type CandidateMetadata = import('./release-contract').CandidateMetadata;
type CandidatePackage = import('./release-contract').CandidatePackage;
type ReleaseContract = import('./release-contract').ReleaseContract;

const childProcess: typeof import('node:child_process') = require('node:child_process');
const nodeCrypto: typeof import('node:crypto') = require('node:crypto');
const fs: typeof import('node:fs') = require('node:fs');
const path: typeof import('node:path') = require('node:path');
const contract: ReleaseContract = require('./release-contract.ts');

export type ParityStatus = 'pass' | 'fail' | 'pending' | 'unavailable';

export interface GitFileResult {
    candidatePath: string;
    repositoryPath: string;
    status: 'match' | 'differs' | 'missing' | 'unexpected';
}

export interface NpmPackageResult {
    name: string;
    version: string;
    expected: string;
    published: string | null;
    status: 'match' | 'differs' | 'pending' | 'unavailable';
}

export interface ParityReport {
    version: string;
    buildId: string;
    tag: string;
    git: ParityStatus;
    npm: ParityStatus;
    npmReads: number;
    problems: string[];
    files: GitFileResult[];
    metadataOnlyModules: string[];
    packages: NpmPackageResult[];
}

export type CommandRunner = (
    command: string,
    args: string[],
    encoding: 'utf8' | 'buffer',
    timeoutMilliseconds?: number
) => { status: number; stdout: string | Buffer; stderr: string };

// The part of spawnSync's result that the sleep between npm reads checks.
type SleepRunner = (
    command: string,
    args: string[]
) => { error?: Error; status: number | null; signal: string | null };

export interface ParityOptions {
    candidate: string;
    tag: string;
    npm: boolean;
    npmRetrySeconds?: number;
    run?: CommandRunner;
    sleep?: (milliseconds: number) => void;
    now?: () => number;
    log?: (line: string) => void;
}

const TAG_PATTERN = /^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$/;
const BUNDLE_PATTERN = /\.js(?:\.map)?$/;
const MAX_OUTPUT_BYTES = 256 * 1024 * 1024;
// A registry reply is short; anything else is treated as unavailable.
const NPM_INTEGRITY_PATTERN = /^sha512-[A-Za-z0-9+/]{86}==$/;
// The wait between npm reads doubles from the first delay up to the cap.
const NPM_RETRY_FIRST_DELAY_MS = 15 * 1000;
const NPM_RETRY_MAX_DELAY_MS = 120 * 1000;
const NPM_RETRY_MAX_SECONDS = 3600;
// One npm view normally answers in a second or two. A hung registry gets 30
// seconds per package, and one read of every package ends within 2 minutes,
// so the release-gate window and its last read end within 12 minutes.
const NPM_VIEW_TIMEOUT_MS = 30 * 1000;
const NPM_READ_MAX_MS = 2 * 60 * 1000;
const COMMAND_TIMEOUT_MS = 5 * 60 * 1000;

// checkParity is synchronous, so the wait runs sleep(1) instead of
// scheduling a timer. If sleep cannot run, or exits with an error, the check
// fails: going on would read npm again at once, in a tight loop.
function defaultSleep(
    milliseconds: number,
    spawn: SleepRunner = childProcess.spawnSync
): void {
    const seconds = String(milliseconds / 1000);
    const result = spawn('sleep', [seconds]);
    let cause = '';
    if (result.error) {
        cause = result.error.message;
    } else if (result.signal) {
        cause = `signal ${result.signal}`;
    } else if (result.status !== 0) {
        cause = `exit status ${result.status}`;
    }
    if (cause) {
        throw new Error(
            `sleep ${seconds} failed (${cause}), so the npm parity wait stops`
        );
    }
}

function defaultLog(line: string): void {
    process.stderr.write(`${line}\n`);
}

function defaultRun(
    command: string,
    args: string[],
    encoding: 'utf8' | 'buffer',
    timeoutMilliseconds: number = COMMAND_TIMEOUT_MS
): { status: number; stdout: string | Buffer; stderr: string } {
    const result = childProcess.spawnSync(command, args, {
        encoding: encoding === 'utf8' ? 'utf8' : 'buffer',
        maxBuffer: MAX_OUTPUT_BYTES,
        timeout: timeoutMilliseconds,
        env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
    });
    return {
        status: result.error ? -1 : result.status === null ? -1 : result.status,
        stdout: result.stdout,
        stderr: String(result.stderr || ''),
    };
}

// The object ID git would assign these bytes as a blob (SHA-1 repositories).
function gitBlobId(bytes: Buffer): string {
    return nodeCrypto
        .createHash('sha1')
        .update(`blob ${bytes.length}\0`)
        .update(bytes)
        .digest('hex');
}

function repositoryPathFor(candidatePath: string): string | null {
    if (candidatePath.startsWith('core/')) {
        return candidatePath.slice('core/'.length);
    }
    if (candidatePath.startsWith('kits/')) {
        return candidatePath;
    }
    return null;
}

// kits/rokt/dist/Rokt-Kit.iife.js -> kits/rokt/dist/
function kitDistDirectory(candidatePath: string): string {
    return candidatePath.slice(
        0,
        candidatePath.lastIndexOf('/dist/') + '/dist/'.length
    );
}

interface TreeEntry {
    mode: string;
    type: string;
    id: string;
}

function readTree(
    run: CommandRunner,
    tag: string,
    directories: string[]
): Map<string, TreeEntry> {
    const result = run(
        'git',
        ['ls-tree', '-r', '-z', '--full-tree', tag, '--', ...directories],
        'utf8'
    );
    if (result.status !== 0) {
        throw new Error(`git ls-tree failed for ${tag}`);
    }
    const entries = new Map<string, TreeEntry>();
    for (const record of String(result.stdout).split('\0')) {
        const tab = record.indexOf('\t');
        if (tab === -1) {
            continue;
        }
        const [mode, type, id] = record.slice(0, tab).split(' ');
        entries.set(record.slice(tab + 1), { mode, type, id });
    }
    return entries;
}

function gitText(run: CommandRunner, args: string[]): string {
    const result = run('git', args, 'utf8');
    if (result.status !== 0) {
        throw new Error(`git ${args[0]} failed`);
    }
    return String(result.stdout).trim();
}

function checkGit(
    run: CommandRunner,
    candidate: string,
    metadata: CandidateMetadata,
    tag: string,
    modulePaths: Set<string>,
    problems: string[],
    metadataOnlyModules: string[]
): GitFileResult[] {
    if (gitText(run, ['rev-parse', '--show-object-format']) !== 'sha1') {
        throw new Error('Only SHA-1 repositories are supported');
    }
    const tagSha = gitText(run, ['rev-parse', '--verify', `${tag}^{commit}`]);
    if (tagSha !== metadata.sourceSha) {
        problems.push(
            `${tag} is ${tagSha}, but the candidate was packaged from ${metadata.sourceSha}`
        );
    }
    const packageJson = JSON.parse(
        gitText(run, ['show', `${tag}:package.json`])
    );
    if (packageJson.version !== metadata.version) {
        problems.push(
            `package.json at ${tag} is ${packageJson.version}, but the candidate is ${metadata.version}`
        );
    }

    const bundles = metadata.files
        .map(file => file.path)
        .filter(filePath => repositoryPathFor(filePath) !== null);
    const kitDirectories = Array.from(
        new Set(
            bundles
                .filter(filePath => filePath.startsWith('kits/'))
                .map(kitDistDirectory)
        )
    ).sort(contract.compareStrings);
    const tree = readTree(run, tag, ['dist', ...kitDirectories]);

    const results: GitFileResult[] = [];
    for (const candidatePath of bundles) {
        const repositoryPath = repositoryPathFor(candidatePath) as string;
        const entry = tree.get(repositoryPath);
        // New module objects are built from the tag rather than committed.
        // Still compare any module that is present at the tag byte-for-byte,
        // and record any absent module so the report states it was verified
        // against release metadata only and not a git-tag blob.
        if (!entry && modulePaths.has(candidatePath)) {
            metadataOnlyModules.push(candidatePath);
            continue;
        }
        let status: GitFileResult['status'];
        if (
            !entry ||
            entry.type !== 'blob' ||
            (entry.mode !== '100644' && entry.mode !== '100755')
        ) {
            status = 'missing';
        } else {
            const bytes = fs.readFileSync(path.join(candidate, candidatePath));
            status = gitBlobId(bytes) === entry.id ? 'match' : 'differs';
        }
        results.push({ candidatePath, repositoryPath, status });
    }

    const listed = new Set(
        bundles.map(filePath => repositoryPathFor(filePath))
    );
    tree.forEach((_entry, repositoryPath) => {
        const committedBundle =
            BUNDLE_PATTERN.test(repositoryPath) &&
            (/^dist\/[^/]+$/.test(repositoryPath) ||
                kitDirectories.some(
                    directory =>
                        repositoryPath.startsWith(directory) &&
                        !repositoryPath.slice(directory.length).includes('/')
                ));
        if (committedBundle && !listed.has(repositoryPath)) {
            results.push({
                candidatePath: repositoryPath.startsWith('kits/')
                    ? repositoryPath
                    : `core/${repositoryPath}`,
                repositoryPath,
                status: 'unexpected',
            });
        }
    });
    return results.sort((left, right) =>
        contract.compareStrings(left.candidatePath, right.candidatePath)
    );
}

function checkCdnArchive(
    run: CommandRunner,
    candidate: string,
    metadata: CandidateMetadata,
    modulePaths: Set<string>,
    problems: string[]
): void {
    const archive = path.join(candidate, 'cdn-bundles.tgz');
    if (!metadata.files.some(file => file.path === 'cdn-bundles.tgz')) {
        problems.push('The candidate has no cdn-bundles.tgz');
        return;
    }
    const listing = run('tar', ['-tvzf', archive], 'utf8');
    const names = run('tar', ['-tzf', archive], 'utf8');
    if (listing.status !== 0 || names.status !== 0) {
        problems.push('cdn-bundles.tgz cannot be listed');
        return;
    }
    const members = String(names.stdout)
        .split('\n')
        .filter(Boolean);
    const types = String(listing.stdout)
        .split('\n')
        .filter(Boolean)
        .map(line => line[0]);
    if (types.some(type => type !== '-' && type !== 'd')) {
        problems.push('cdn-bundles.tgz holds an entry that is not a file');
        return;
    }
    const archived = members
        .filter(member => !member.endsWith('/'))
        .sort(contract.compareStrings);
    const expected = metadata.files
        .map(file => file.path)
        .filter(
            filePath =>
                /^(?:core|kits)\//.test(filePath) &&
                (!modulePaths.has(filePath) || archived.includes(filePath))
        )
        .sort(contract.compareStrings);
    if (JSON.stringify(archived) !== JSON.stringify(expected)) {
        problems.push(
            'cdn-bundles.tgz does not hold exactly the candidate core/ and kits/ files'
        );
        return;
    }
    for (const member of archived) {
        const extracted = run('tar', ['-xOzf', archive, member], 'buffer');
        const staged = fs.readFileSync(path.join(candidate, member));
        if (
            extracted.status !== 0 ||
            !Buffer.from(extracted.stdout as Buffer).equals(staged)
        ) {
            problems.push(`cdn-bundles.tgz member differs: ${member}`);
        }
    }
}

// Reads the packages in order and stops at the first one that differs. Each
// npm view gets at most NPM_VIEW_TIMEOUT_MS, and no more than is left of
// NPM_READ_MAX_MS from the start of the read. A package with no time left
// reads unavailable without an npm view. Packages that already matched in an
// earlier retry are reused without re-reading npm so a slow registry still
// makes progress across retries.
function checkNpm(
    run: CommandRunner,
    metadata: CandidateMetadata,
    now: () => number,
    matched: Map<string, NpmPackageResult>
): NpmPackageResult[] {
    const readEnd = now() + NPM_READ_MAX_MS;
    const packages: NpmPackageResult[] = [];
    for (const item of metadata.packages) {
        const previous = matched.get(item.name);
        if (previous) {
            packages.push(previous);
            continue;
        }
        const result = readNpmPackage(
            run,
            metadata.version,
            item,
            readEnd - now()
        );
        if (result.status === 'match') {
            matched.set(item.name, result);
        }
        packages.push(result);
        if (result.status === 'differs') {
            break;
        }
    }
    return packages;
}

function readNpmPackage(
    run: CommandRunner,
    version: string,
    item: CandidatePackage,
    timeLeft: number
): NpmPackageResult {
    const base = {
        name: item.name,
        version,
        expected: item.npmIntegrity,
    };
    if (timeLeft <= 0) {
        return { ...base, published: null, status: 'unavailable' };
    }
    const result = run(
        'npm',
        [
            'view',
            `${item.name}@${version}`,
            'dist.integrity',
            '--json',
            '--registry',
            'https://registry.npmjs.org/',
        ],
        'utf8',
        Math.min(NPM_VIEW_TIMEOUT_MS, timeLeft)
    );
    if (result.status !== 0) {
        const notPublished = /\bE404\b/.test(
            `${result.stderr}${String(result.stdout)}`
        );
        return {
            ...base,
            published: null,
            status: notPublished ? 'pending' : 'unavailable',
        };
    }
    let published: unknown = null;
    try {
        published = JSON.parse(String(result.stdout) || 'null');
    } catch {
        published = null;
    }
    if (
        typeof published !== 'string' ||
        !NPM_INTEGRITY_PATTERN.test(published)
    ) {
        // npm prints nothing for a version it has never seen.
        return {
            ...base,
            published: null,
            status: published === null ? 'pending' : 'unavailable',
        };
    }
    return {
        ...base,
        published,
        status: published === item.npmIntegrity ? 'match' : 'differs',
    };
}

function overallNpm(packages: NpmPackageResult[]): ParityStatus {
    if (packages.some(item => item.status === 'differs')) {
        return 'fail';
    }
    if (packages.some(item => item.status === 'unavailable')) {
        return 'unavailable';
    }
    if (packages.some(item => item.status === 'pending')) {
        return 'pending';
    }
    return 'pass';
}

function checkParity(options: ParityOptions): ParityReport {
    if (!TAG_PATTERN.test(options.tag)) {
        throw new Error('--tag must be a stable vX.Y.Z tag');
    }
    const run = options.run || defaultRun;
    const metadata = contract.parseMetadata(
        fs.readFileSync(
            path.join(options.candidate, contract.METADATA_FILE_NAME)
        )
    );
    if (`v${metadata.version}` !== options.tag) {
        throw new Error(
            `The candidate is ${metadata.version}, not the release ${options.tag}`
        );
    }
    const problems: string[] = [];
    const modulePaths = new Set<string>(
        metadata.modules
            ? [
                  metadata.modules.core,
                  ...metadata.modules.files.map(module => module.path),
              ]
            : []
    );
    for (const file of metadata.files) {
        if (modulePaths.has(file.path)) {
            const bytes = fs.readFileSync(
                path.join(options.candidate, file.path)
            );
            if (
                bytes.length !== file.size ||
                contract.sha256Hex(bytes) !== file.sha256
            ) {
                problems.push(
                    `${file.path} does not match its metadata digest or size`
                );
            }
        }
    }
    const metadataOnlyModules: string[] = [];
    const files = checkGit(
        run,
        options.candidate,
        metadata,
        options.tag,
        modulePaths,
        problems,
        metadataOnlyModules
    );
    metadataOnlyModules.sort(contract.compareStrings);
    checkCdnArchive(run, options.candidate, metadata, modulePaths, problems);
    for (const file of files) {
        if (file.status !== 'match') {
            problems.push(
                `${file.candidatePath} (${file.repositoryPath} at ${options.tag}): ${file.status}`
            );
        }
    }
    let packages: NpmPackageResult[] = [];
    let npm: ParityStatus = 'pending';
    let npmReads = 0;
    if (options.npm) {
        const retrySeconds = options.npmRetrySeconds || 0;
        if (
            !Number.isInteger(retrySeconds) ||
            retrySeconds < 0 ||
            retrySeconds > NPM_RETRY_MAX_SECONDS
        ) {
            throw new Error(
                `--npm-retry-seconds must be a whole number from 0 to ${NPM_RETRY_MAX_SECONDS}`
            );
        }
        const sleep = options.sleep || defaultSleep;
        const now = options.now || Date.now;
        const log = options.log || defaultLog;
        const deadline = now() + retrySeconds * 1000;
        let delay = NPM_RETRY_FIRST_DELAY_MS;
        const matched = new Map<string, NpmPackageResult>();
        for (;;) {
            packages = checkNpm(run, metadata, now, matched);
            npm = overallNpm(packages);
            npmReads++;
            if (npm === 'pass' || npm === 'fail' || problems.length > 0) {
                break;
            }
            const remaining = deadline - now();
            if (remaining <= 0) {
                break;
            }
            const wait = Math.min(delay, remaining);
            const waitSeconds = Math.ceil(wait / 1000);
            const leftSeconds = Math.ceil(remaining / 1000);
            log(
                `npm parity reads ${npm} after read ${npmReads}; reading again in ${waitSeconds} s (${leftSeconds} s left).`
            );
            sleep(wait);
            delay = Math.min(delay * 2, NPM_RETRY_MAX_DELAY_MS);
        }
    }
    return {
        version: metadata.version,
        buildId: metadata.buildId,
        tag: options.tag,
        git: problems.length === 0 ? 'pass' : 'fail',
        npm,
        npmReads,
        problems,
        files,
        metadataOnlyModules,
        packages,
    };
}

// Upload is safe when the bundles are the committed release bundles and no
// published npm tarball contradicts the candidate.
function isUploadable(report: ParityReport): boolean {
    return report.git === 'pass' && report.npm !== 'fail';
}

function renderSummary(report: ParityReport): string {
    const matched = report.files.filter(file => file.status === 'match').length;
    const npmReads =
        report.npmReads > 1 ? ` after ${report.npmReads} reads` : '';
    const lines = [
        `### V3 shadow parity: ${report.version} build ${report.buildId}`,
        '',
        `- Git parity against \`${report.tag}\`: **${report.git}** (${matched}/${report.files.length} bundles identical)`,
        ...(report.metadataOnlyModules.length > 0
            ? [
                  `- Modular files absent from \`${report.tag}\` (${report.metadataOnlyModules.length}): checked against release metadata digest only, not git-tag blobs (${report.metadataOnlyModules
                      .map(filePath => `\`${filePath}\``)
                      .join(', ')})`,
              ]
            : []),
        `- npm parity: **${report.npm}**${npmReads}`,
        `- Upload allowed: **${isUploadable(report) ? 'yes' : 'no'}**`,
        '',
        'Candidate `core/<path>` is compared with `<path>` at the tag, and `kits/<path>` with the same path.',
        '',
    ];
    if (report.problems.length) {
        lines.push('#### Problems', '');
        for (const problem of report.problems) {
            lines.push(`- ${problem}`);
        }
        lines.push('');
    }
    if (report.packages.length) {
        lines.push('| Package | Status |', '| --- | --- |');
        for (const item of report.packages) {
            lines.push(`| \`${item.name}@${item.version}\` | ${item.status} |`);
        }
        lines.push('');
    }
    return `${lines.join('\n')}\n`;
}

function parseArguments(
    args: string[]
): ParityOptions & {
    report?: string;
    summary?: string;
    githubOutput?: string;
} {
    const options: ParityOptions & {
        report?: string;
        summary?: string;
        githubOutput?: string;
    } = { candidate: '', tag: '', npm: false };
    for (let index = 0; index < args.length; index++) {
        const argument = args[index];
        if (argument === '--npm') {
            options.npm = true;
            continue;
        }
        const value = args[++index];
        if (!value) {
            throw new Error(`${argument} requires a value`);
        }
        if (argument === '--candidate') {
            options.candidate = value;
        } else if (argument === '--tag') {
            options.tag = value;
        } else if (argument === '--report') {
            options.report = value;
        } else if (argument === '--summary') {
            options.summary = value;
        } else if (argument === '--github-output') {
            options.githubOutput = value;
        } else if (argument === '--npm-retry-seconds') {
            if (!/^(?:0|[1-9][0-9]{0,3})$/.test(value)) {
                throw new Error(
                    '--npm-retry-seconds must be a whole number of seconds'
                );
            }
            options.npmRetrySeconds = Number(value);
        } else {
            throw new Error(`Unknown argument: ${argument}`);
        }
    }
    if (!options.candidate || !options.tag) {
        throw new Error('--candidate and --tag are required');
    }
    if (options.npmRetrySeconds && !options.npm) {
        throw new Error('--npm-retry-seconds requires --npm');
    }
    return options;
}

function main(args: string[], run?: CommandRunner): number {
    const options = parseArguments(args);
    const report = checkParity({ ...options, run });
    const summary = renderSummary(report);
    process.stdout.write(summary);
    if (options.report) {
        fs.writeFileSync(
            options.report,
            `${JSON.stringify(report, null, 4)}\n`
        );
    }
    if (options.summary) {
        fs.appendFileSync(options.summary, summary);
    }
    if (options.githubOutput) {
        fs.appendFileSync(
            options.githubOutput,
            `git_parity=${report.git}\nnpm_parity=${report.npm}\n`
        );
    }
    return isUploadable(report) ? 0 : 1;
}

if (require.main === module) {
    try {
        process.exitCode = main(process.argv.slice(2));
    } catch (error) {
        console.error(
            error instanceof Error ? error.message : 'Unknown parity error'
        );
        process.exitCode = 1;
    }
}

const releaseParity = {
    checkParity,
    defaultSleep,
    gitBlobId,
    isUploadable,
    main,
    renderSummary,
    repositoryPathFor,
};

module.exports = releaseParity;

export type ReleaseParity = typeof releaseParity;
