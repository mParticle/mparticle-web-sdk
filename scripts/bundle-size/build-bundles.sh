#!/usr/bin/env bash
#
# Builds every artefact listed in tracked-bundles.js, in whichever checkout this is
# run from. Both sides of a bundle-size comparison run this same script.
#
# It deliberately calls only npm scripts that exist on every live base branch
# (main, v3-development, master, development): the base side of a comparison is a
# commit that predates this check and cannot be assumed to have new scripts.

set -euo pipefail

# Clear the tracked outputs first so a failed build reports `not built` rather than the
# committed copies — see the README. The list comes from this script's own sibling
# module, never the checkout's, which on the base side predates it.
SCRIPT_DIRECTORY="$(cd "$(dirname "$0")" && pwd)"
node -e '
    const { trackedBundles } = require(process.argv[1]);
    process.stdout.write(trackedBundles.map(b => b.relativePath + "\n").join(""));
' "$SCRIPT_DIRECTORY/tracked-bundles.js" | while IFS= read -r bundle || [ -n "$bundle" ]; do
    [ -n "$bundle" ] && rm -f "$bundle"
done

failed=0

run_build() {
    local output="$1"
    shift
    if ! "$@"; then
        echo "build-bundles.sh: failed: $*" >&2
        rm -f "$output"
        failed=1
        return 1
    fi
}

if npm ci; then
    if run_build dist/mparticle.js npm run build:iife; then
        run_build dist/mparticle.min.js npm run uglify || failed=1
    fi
    run_build dist/mparticle.common.js npm run build:npm || failed=1
    run_build dist/mparticle.esm.js npm run build:esm || failed=1
    run_build dist/mparticle.stub.js npm run build:stub || failed=1
    run_build snippet.rokt.min.js npm run build:snippet:rokt || failed=1
else
    echo "build-bundles.sh: failed: npm ci" >&2
    failed=1
fi

# kits/rokt only exists on the v3 branches; on a v2 base it is absent and reported as new.
# Newer commits install every kit from the kits/ workspace lockfile; older bases still
# carry a standalone kits/rokt lockfile.
if [ -d kits/rokt ]; then
    if [ -f kits/package-lock.json ]; then
        kit_install=(npm ci --prefix kits --ignore-scripts)
    else
        kit_install=(npm ci --prefix kits/rokt --ignore-scripts)
    fi
    if "${kit_install[@]}"; then
        run_build kits/rokt/dist/Rokt-Kit.iife.js npm run build --prefix kits/rokt || failed=1
    else
        echo "build-bundles.sh: failed: ${kit_install[*]}" >&2
        rm -f kits/rokt/dist/Rokt-Kit.iife.js
        failed=1
    fi
fi

exit "$failed"
