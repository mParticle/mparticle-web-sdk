/* eslint-env node, es2021 */

// Writes a release version into every file that carries the core version,
// for scripts/bump-version.sh. It builds nothing and leaves VERSION alone:
// the shell script builds the bundles and writes VERSION last.
//
//   node scripts/set-release-version.js <version>
//   node scripts/set-release-version.js --save <folder> <version>
//
// --save changes nothing here. It makes every check the write makes, copies
// each file the write may change into <folder> under the same path, and
// prints those paths, one to a line. The shell script runs it first and puts
// the copies back if a later step fails.
//
// The files are the root package and its lockfile, every kit manifest and
// lockfile in the kit release inventory (scripts/prepare-kit-release.js, the
// list a V3 release build writes), and the Release Please manifest while it
// exists. test/jest/bump-version.spec.ts holds this list to the files
// release-please-config.json names.

const fs = require('node:fs');
const path = require('node:path');

const repositoryRoot = path.resolve(__dirname, '..');
const releasePleaseManifest = '.release-please-manifest.json';
const changelogPath = 'CHANGELOG.md';
const unreleasedHeading = /^##\s+\[Unreleased\]/im;
const versionHeading = /^##\s+\[/m;

// This folder is the V3 line: its release checks accept a stable 3.x.y only.
function validateVersion(version) {
    if (
        typeof version !== 'string' ||
        !/^3\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)
    ) {
        throw new Error(
            `Expected a stable V3 version such as 3.1.2, received: ${version}`
        );
    }
}

// Each file with the JSON paths that hold the core version in it.
function versionFiles() {
    const {
        kitsWorkspaceMembers,
        loadReleaseInventory,
    } = require('./prepare-kit-release');
    const lockFields = [['version'], ['packages', '', 'version']];
    const files = [
        { path: 'package.json', fields: [['version']] },
        { path: 'package-lock.json', fields: lockFields },
    ];
    const manifestPaths = loadReleaseInventory()
        .manifestPaths.slice()
        .sort();
    for (const manifestPath of manifestPaths) {
        files.push({
            path: `${manifestPath}/package.json`,
            fields: [['version']],
        });
        const lockPath = `${manifestPath}/package-lock.json`;
        if (fs.existsSync(path.join(repositoryRoot, lockPath))) {
            files.push({ path: lockPath, fields: lockFields });
        }
    }
    const workspaceMembers = kitsWorkspaceMembers();
    const workspaceFields = manifestPaths
        .filter(manifestPath => workspaceMembers.has(manifestPath))
        .map(manifestPath => [
            'packages',
            manifestPath.slice('kits/'.length),
            'version',
        ]);
    if (workspaceFields.length > 0) {
        files.push({ path: 'kits/package-lock.json', fields: workspaceFields });
    }
    if (fs.existsSync(path.join(repositoryRoot, releasePleaseManifest))) {
        files.push({ path: releasePleaseManifest, fields: [['.']] });
    }
    return files;
}

function serialize(value, source) {
    const indent = source.match(/^[\t ]+(?=")/m);
    return `${JSON.stringify(value, null, indent ? indent[0] : '    ')}\n`;
}

// Sets the fields and returns the new text. A file that would change anywhere
// else when written back (its layout is not what JSON.stringify gives) is
// refused, so a release never reformats a file.
function withVersion(relativePath, source, fields, version) {
    const value = JSON.parse(source);
    if (serialize(value, source) !== source) {
        throw new Error(
            `${relativePath} would be reformatted by the version bump; format it first`
        );
    }
    for (const field of fields) {
        let holder = value;
        for (const key of field.slice(0, -1)) {
            holder = holder == null ? undefined : holder[key];
        }
        const last = field[field.length - 1];
        if (holder == null || typeof holder[last] !== 'string') {
            throw new Error(
                `${relativePath} has no version at ${field.join('.')}`
            );
        }
        holder[last] = version;
    }
    return serialize(value, source);
}

// The release command writes the new section under "## [Unreleased]" and
// refuses a changelog without that heading. Release Please never wrote one,
// and it files a new section above the heading, so the heading goes in here,
// at the first release this script cuts, not in the file ahead of time.
function withUnreleasedHeading(changelog) {
    if (unreleasedHeading.test(changelog)) {
        return changelog;
    }
    const firstSection = changelog.search(versionHeading);
    if (firstSection === -1) {
        return `${changelog.replace(/\n*$/, '')}\n\n## [Unreleased]\n`;
    }
    return `${changelog.slice(
        0,
        firstSection
    )}## [Unreleased]\n\n${changelog.slice(firstSection)}`;
}

// VERSION is where the release command reads the present version, and the
// public Release Please flow cannot write that file. A release cut from a
// stale VERSION would take the wrong next version, so it stops here.
function checkPresentVersion() {
    const versionPath = path.join(repositoryRoot, 'VERSION');
    if (!fs.existsSync(versionPath)) {
        throw new Error('VERSION is missing');
    }
    const recorded = fs.readFileSync(versionPath, 'utf8').trim();
    const packaged = JSON.parse(
        fs.readFileSync(path.join(repositoryRoot, 'package.json'), 'utf8')
    ).version;
    if (recorded !== packaged) {
        throw new Error(
            `VERSION reads ${recorded} but package.json is at ${packaged}; set VERSION to ${packaged} before cutting a release`
        );
    }
}

// Every file is read and checked here, before the first one is written.
function plannedWrites(version) {
    validateVersion(version);
    checkPresentVersion();

    const writes = versionFiles().map(file => {
        const source = fs.readFileSync(
            path.join(repositoryRoot, file.path),
            'utf8'
        );
        return {
            path: file.path,
            source,
            text: withVersion(file.path, source, file.fields, version),
        };
    });
    const changelog = fs.readFileSync(
        path.join(repositoryRoot, changelogPath),
        'utf8'
    );
    writes.push({
        path: changelogPath,
        source: changelog,
        text: withUnreleasedHeading(changelog),
    });
    return writes;
}

function saveFiles(folder, version) {
    return plannedWrites(version).map(write => {
        const copy = path.join(folder, write.path);
        fs.mkdirSync(path.dirname(copy), { recursive: true });
        fs.copyFileSync(path.join(repositoryRoot, write.path), copy);
        return write.path;
    });
}

function setReleaseVersion(version) {
    const writes = plannedWrites(version);
    for (const write of writes) {
        if (write.text !== write.source) {
            fs.writeFileSync(path.join(repositoryRoot, write.path), write.text);
        }
    }
    return writes.length - 1;
}

if (require.main === module) {
    try {
        const args = process.argv.slice(2);
        if (args[0] === '--save') {
            process.stdout.write(
                saveFiles(args[1], args[2])
                    .map(file => `${file}\n`)
                    .join('')
            );
        } else {
            const count = setReleaseVersion(args[0]);
            process.stdout.write(`Set ${args[0]} in ${count} version files\n`);
        }
    } catch (error) {
        console.error(error.message);
        process.exit(1);
    }
}

module.exports = {
    plannedWrites,
    saveFiles,
    setReleaseVersion,
    validateVersion,
    versionFiles,
    withUnreleasedHeading,
};
