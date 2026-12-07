/* eslint-env node, es2021 */

const fs: typeof import('node:fs') = require('node:fs');
const path: typeof import('node:path') = require('node:path');

interface VersionedKit {
    vendor: string;
    major: number;
}

interface DeclaredDependency {
    field: string;
    name: string;
    range: string;
}

interface KitVendorMajorResult {
    failures: string[];
    packagesChecked: number;
    vendorRangesChecked: number;
}

const MPARTICLE_WEB_SDK = '@mparticle/web-sdk';
const MPARTICLE_WEB_SDK_BASELINE_RANGE = '^3.0.0';
const DEPENDENCY_FIELDS = [
    'dependencies',
    'peerDependencies',
    'devDependencies',
    'optionalDependencies',
];
const VERSIONED_KIT_FOLDER = /^([a-z0-9-]+?)-(\d+)$/;
const SINGLE_MAJOR_RANGE = /^(?:[\^~=])?(\d+)(?:\.(?:\d+|x|\*)){0,2}(?:-[0-9A-Za-z.-]+)?$/;

function findKitPackageFiles(kitsDir: string): string[] {
    const found: string[] = [];
    const visit = (dir: string): void => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            if (entry.name === 'node_modules' || entry.name.startsWith('.')) {
                continue;
            }
            const entryPath = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                visit(entryPath);
            } else if (entry.name === 'package.json' && dir !== kitsDir) {
                found.push(entryPath);
            }
        }
    };
    visit(kitsDir);
    return found.sort();
}

function versionedKitOf(packageFile: string): VersionedKit | null {
    const kitDir = path.dirname(packageFile);
    const match = VERSIONED_KIT_FOLDER.exec(path.basename(kitDir));
    if (!match || path.basename(path.dirname(kitDir)) !== match[1]) {
        return null;
    }
    return { vendor: match[1], major: Number(match[2]) };
}

function singleMajorOf(range: unknown): number | null {
    const match = SINGLE_MAJOR_RANGE.exec(String(range).trim());
    return match ? Number(match[1]) : null;
}

function isVendorPackage(packageName: string, vendor: string): boolean {
    return (
        !packageName.startsWith('@mparticle/') &&
        packageName.toLowerCase().includes(vendor)
    );
}

function declaredDependencies(
    manifest: Record<string, Record<string, string> | undefined>
): DeclaredDependency[] {
    return DEPENDENCY_FIELDS.flatMap(field =>
        Object.entries(manifest[field] || {}).map(([name, range]) => ({
            field,
            name,
            range,
        }))
    );
}

function checkKitVendorMajors(kitsDir: string): KitVendorMajorResult {
    const failures: string[] = [];
    let vendorRangesChecked = 0;
    const packageFiles = findKitPackageFiles(kitsDir);

    for (const packageFile of packageFiles) {
        const label = path.relative(path.dirname(kitsDir), packageFile);
        const dependencies = declaredDependencies(
            JSON.parse(fs.readFileSync(packageFile, 'utf8'))
        );
        const versionedKit = versionedKitOf(packageFile);

        for (const { field, name, range } of dependencies) {
            if (name === MPARTICLE_WEB_SDK) {
                if (range !== MPARTICLE_WEB_SDK_BASELINE_RANGE) {
                    failures.push(
                        `${label} ${field} ${name} is ${range}, expected ${MPARTICLE_WEB_SDK_BASELINE_RANGE}`
                    );
                }
            } else if (
                versionedKit &&
                isVendorPackage(name, versionedKit.vendor)
            ) {
                vendorRangesChecked += 1;
                if (singleMajorOf(range) !== versionedKit.major) {
                    failures.push(
                        `${label} ${field} ${name} is ${range}, expected a range within major ${versionedKit.major}`
                    );
                }
            }
        }
    }

    return {
        failures,
        packagesChecked: packageFiles.length,
        vendorRangesChecked,
    };
}

function main(kitsDir: string): number {
    const {
        failures,
        packagesChecked,
        vendorRangesChecked,
    } = checkKitVendorMajors(kitsDir);
    if (failures.length) {
        failures.forEach(failure =>
            console.error(`Kit vendor major check failed: ${failure}`)
        );
        return 1;
    }
    console.log(
        `Kit vendor major check passed: ${packagesChecked} kit packages, ${vendorRangesChecked} vendor ranges.`
    );
    return 0;
}

if (require.main === module) {
    try {
        process.exitCode = main(
            path.resolve(process.argv[2] || path.join(__dirname, '..', 'kits'))
        );
    } catch (error) {
        console.error(
            `Kit vendor major check could not run: ${
                error instanceof Error ? error.message : String(error)
            }`
        );
        process.exitCode = 1;
    }
}

module.exports = { checkKitVendorMajors, singleMajorOf };
