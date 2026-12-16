import * as fs from 'fs';
import * as path from 'path';

const yaml = require('js-yaml');

// V3 Step 1 trusts a Release because the release app authored it and
// uploaded every asset. A workflow that could mint the app's token could
// create such a Release itself, so no workflow in this repository may hold
// the app's key. The Release Please workflows, which did, are gone, and no
// job uses the v3-release-machine-user Environment that held their secrets.

const GITHUB_DIRECTORY = path.join(__dirname, '../../.github');
const WORKFLOW_DIRECTORY = path.join(GITHUB_DIRECTORY, 'workflows');
const RELEASE_APP_SECRETS = /SDK_RELEASE_GITHUB_CLIENT_ID|SDK_RELEASE_GITHUB_APP_PRIVATE_KEY/;
const RELEASE_ENVIRONMENT = 'v3-release-machine-user';
const RELEASE_SECRETS =
    /secrets\.(MP_SEMANTIC_RELEASE_BOT|SDK_RELEASE_GITHUB_CLIENT_ID|SDK_RELEASE_GITHUB_APP_PRIVATE_KEY|GPG_PRIVATE_KEY|GPG_PASSPHRASE)\b/;

// Every YAML file under .github (workflows and any local action), parsed, so
// comments, which may name the secrets, are not read as uses.
function githubYamlFiles(directory: string = GITHUB_DIRECTORY): Array<[string, any]> {
    const found: Array<[string, any]> = [];
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        const full = path.join(directory, entry.name);
        if (entry.isDirectory()) {
            found.push(...githubYamlFiles(full));
        } else if (/\.ya?ml$/.test(entry.name)) {
            found.push([
                path.relative(GITHUB_DIRECTORY, full),
                yaml.load(fs.readFileSync(full, 'utf8')),
            ]);
        }
    }
    return found;
}

function workflows(filter: RegExp = /\.ya?ml$/): Array<[string, any]> {
    return fs
        .readdirSync(WORKFLOW_DIRECTORY)
        .filter(name => filter.test(name))
        .map(name => [name, yaml.load(fs.readFileSync(path.join(WORKFLOW_DIRECTORY, name), 'utf8'))]);
}

function environmentOf(job: any): string | undefined {
    return typeof job.environment === 'object' ? job.environment?.name : job.environment;
}

describe('the release app key', () => {
    it('is read by no workflow or action in this repository', () => {
        const files = githubYamlFiles();
        expect(files.map(([file]) => file)).toContain(path.join('workflows', 'v3-release-step-1.yml'));
        const readers = files
            .filter(([, parsed]) => RELEASE_APP_SECRETS.test(JSON.stringify(parsed)))
            .map(([file]) => file);
        expect(readers).toEqual([]);
    });

    it('is minted by no workflow, and no workflow hands every secret on', () => {
        for (const [file, parsed] of githubYamlFiles()) {
            const text = JSON.stringify(parsed);
            expect({ file, mints: /actions\/create-github-app-token@/.test(text) }).toEqual({
                file,
                mints: false,
            });
            expect({ file, inherits: /"secrets":"inherit"|toJSON\(secrets\)/i.test(text) }).toEqual({
                file,
                inherits: false,
            });
        }
    });

    it('has no job in the v3-release-machine-user Environment', () => {
        for (const [name, workflow] of workflows()) {
            for (const [jobName, job] of Object.entries<any>((workflow && workflow.jobs) || {})) {
                expect({ job: `${name}#${jobName}`, environment: environmentOf(job) }).not.toEqual({
                    job: `${name}#${jobName}`,
                    environment: RELEASE_ENVIRONMENT,
                });
            }
        }
    });
});

describe('V3 workflows', () => {
    it('read no release secret at all', () => {
        const readers = workflows(/^v3-.*\.ya?ml$/)
            .filter(([, workflow]) => RELEASE_SECRETS.test(JSON.stringify(workflow)))
            .map(([name]) => name);
        expect(readers).toEqual([]);
    });
});
