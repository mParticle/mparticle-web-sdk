#!/bin/sh
# Prepares a V3 release in this folder. Run from the repository root:
#
#   scripts/bump-version.sh <version> [patch|minor|major]
#
# The release tooling runs it, then updates CHANGELOG.md and opens the release pull request. The bump type is
# accepted for a common interface and not needed here. Before it writes anything it checks the version, the tools
# the build needs and every file it is about to write. Then it does three things, in this order:
#
# 1. writes the version into every file that carries it (scripts/set-release-version.js): package.json and
#    package-lock.json at the root and in every kit, and kits/package-lock.json;
# 2. builds core and every publishable kit at that version (scripts/build-v3-release.sh, the build every V3 release
#    uses), so the release pull request carries dist/ and kits/**/dist as a build of its own source;
# 3. writes VERSION, last: it is the file that starts a release, so it changes only once everything else has. In a
#    git checkout it then stages the bundles, because .gitignore hides a new bundle file from a plain `git add`.
#
# A run that fails or is interrupted after step 1 began puts back what it changed: the files of step 1, VERSION and
# the bundle folders return to their content from before the run, and the git index is not touched. So a failed run
# leaves no diff, and the same command can be run again once the cause is fixed. The copies it restores from are
# taken when the run starts, so edits that were already in those files are kept. If the build changes files outside
# dist/ and kits/**/dist, those stray working-tree changes are copied into a recovery directory under the repository's
# git metadata (`git rev-parse --git-path bump-version-stray`, printed to stderr) before being removed or restored to
# their pre-build content, and the run fails.
# Installed dependencies (node_modules, which git ignores) stay.
#
# It needs Node at the major version in .nvmrc, npm, and the npm registry package-lock.json names. Dependencies are
# installed with lifecycle scripts off. Works on Linux and macOS.
#
# BUMP_VERSION_SKIP_BUILD=1 skips step 2, for the tests of step 1 (test/jest/bump-version.spec.ts). The bundles then
# still carry the old version, which the release tooling refuses, so no release can be cut that way.
set -eu

usage() {
  echo "usage: $0 <version> [patch|minor|major], where <version> is like 3.1.2" >&2
  exit 2
}

fail() {
  echo "$0: $1" >&2
  exit 1
}

VERSION="${1:-}"
# Anything but digits and dots (a newline included) is refused before any file is touched.
case "$VERSION" in
  "" | *[!0-9.]*) usage ;;
esac
printf '%s' "$VERSION" | grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+$' || usage
case "${2:-}" in
  "" | patch | minor | major) ;;
  *) usage ;;
esac

[ -f package.json ] && [ -f scripts/set-release-version.js ] && [ -f scripts/build-v3-release.sh ] \
  || fail "run it from the repository root"
command -v node > /dev/null 2>&1 || fail "node is not installed"

build=true
if [ "${BUMP_VERSION_SKIP_BUILD:-}" = 1 ]; then
  build=false
fi
build_shell="sh"
in_git=false

# Everything the build needs that can be checked without running it.
check_build_tools() {
  command -v npm > /dev/null 2>&1 || fail "npm is not installed"
  wanted="$(sed -e 's/^v//' -e 's/\..*$//' .nvmrc)"
  found="$(node -p 'process.versions.node.split(".")[0]')"
  [ "$wanted" = "$found" ] || fail "the release build needs Node $wanted (.nvmrc), not Node $found"

  # build-v3-release.sh reads ${!:-} under set -u. bash 3.2, which is sh on macOS, calls that unbound and fails the
  # first kit. dash accepts it: it is sh on the Linux build agents, and macOS ships it.
  if ! sh -c 'set -u; : "${!:-}"' 2> /dev/null; then
    command -v dash > /dev/null 2>&1 || fail "sh here cannot run scripts/build-v3-release.sh, and dash is not installed"
    build_shell="dash"
  fi

  if git rev-parse --is-inside-work-tree > /dev/null 2>&1; then
    in_git=true
  fi
}

# The bundle folders: dist/ and every dist folder under kits/, installed dependencies left out.
bundle_folders() {
  if [ -d dist ]; then
    echo dist
  fi
  find kits -type d \( -name node_modules -prune -o -name dist -prune -print \)
}

# Copies of what a run changes, as it was before the run, are kept here until the run ends.
saved=""
wrote=false
built=false
stray_restore_failed=false

save_version_files() {
  # Every check step 1 makes is made here, so a refused version or file stops the run with nothing written.
  node scripts/set-release-version.js --save "$saved/before" "$VERSION" > "$saved/files"
  cp -p VERSION "$saved/before/VERSION"
  echo VERSION >> "$saved/files"
}

save_bundles() {
  bundle_folders > "$saved/bundles"
  while IFS= read -r folder; do
    mkdir -p "$saved/before/$(dirname "$folder")"
    cp -Rp "$folder" "$saved/before/$folder"
  done < "$saved/bundles"
}

# Puts back the saved copies, and nothing else. A bundle folder is build output, so one the build made is removed.
restore() {
  if [ "$built" = true ]; then
    bundle_folders > "$saved/bundles-now" || return 1
    while IFS= read -r folder; do
      rm -rf "$folder" || return 1
    done < "$saved/bundles-now"
    while IFS= read -r folder; do
      mkdir -p "$(dirname "$folder")" || return 1
      cp -Rp "$saved/before/$folder" "$folder" || return 1
    done < "$saved/bundles"
  fi
  while IFS= read -r file; do
    if ! cmp -s "$saved/before/$file" "$file"; then
      cp -p "$saved/before/$file" "$file" || return 1
    fi
  done < "$saved/files"
  [ "$stray_restore_failed" = false ] || return 1
}

finish() {
  status=$?
  trap - 0
  # A second signal must not stop the files being put back.
  trap '' 1 2 15
  if [ "$status" -ne 0 ] && [ "$wrote" = true ]; then
    if restore; then
      echo "$0: failed (exit $status). Every file it changed is back as it was, so the same command can be run again." >&2
    else
      echo "$0: failed (exit $status) and could not put every file back. Their content from before the run is in $saved/before" >&2
      exit "$status"
    fi
  fi
  rm -rf "$saved"
  exit "$status"
}

# The tree git would record for this folder as it is on disk now: tracked and untracked files by content, ignored
# files left out. It is built in a scratch index, so the index of the checkout is not touched.
tree_on_disk() {
  index="$(git rev-parse --git-path index)" || return 1
  if [ -f "$index" ]; then
    cp "$index" "$saved/index" || return 1
  fi
  GIT_INDEX_FILE="$saved/index" git add -A -- . > /dev/null || return 1
  GIT_INDEX_FILE="$saved/index" git write-tree
}

undo_stray_changes() {
  base_tree="$1"
  after_tree="$2"
  restore_index="$saved/restore-index"
  preexisting_ignored="$saved/preexisting-ignored"
  recovery_root="$(git rev-parse --git-path bump-version-stray)" || return 1
  node - "$base_tree" "$after_tree" "$restore_index" "$preexisting_ignored" "$recovery_root" <<'EOF'
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const [
  baseTree,
  afterTree,
  restoreIndex,
  preexistingIgnoredFile,
  recoveryRoot,
] = process.argv.slice(2);
const preexistingIgnored = new Set(
  fs.readFileSync(preexistingIgnoredFile, 'utf8').split('\0').filter(Boolean)
);
const raw = execFileSync(
  'git',
  [
    'diff',
    '--relative',
    '--name-status',
    '--no-renames',
    '-z',
    baseTree,
    afterTree,
    '--',
    '.',
    ':(exclude)dist',
    ':(exclude,glob)kits/**/dist/**',
  ],
  { encoding: 'buffer', maxBuffer: 64 * 1024 * 1024 }
);

const tokens = raw.toString('utf8').split('\0');
const env = { ...process.env, GIT_INDEX_FILE: restoreIndex };
const addedEntries = [];
const restoreEntries = [];
for (let i = 0; i + 1 < tokens.length; i += 2) {
  const status = tokens[i];
  const relPath = tokens[i + 1];
  if (!status || !relPath) {
    continue;
  }
  if (status === 'A') {
    addedEntries.push({ status, relPath });
  } else {
    restoreEntries.push({ status, relPath });
  }
}
addedEntries.sort(
  (a, b) => b.relPath.split('/').length - a.relPath.split('/').length
);
const hasSymlinkAncestor = relPath => {
  const parts = relPath.split('/');
  let current = '';
  for (let i = 0; i < parts.length - 1; i += 1) {
    current = current ? path.join(current, parts[i]) : parts[i];
    if (fs.lstatSync(current).isSymbolicLink()) {
      return true;
    }
  }
  return false;
};

let recoveryDir = null;
let preservedCount = 0;
const preservePath = relPath => {
  try {
    fs.lstatSync(relPath);
  } catch (error) {
    if (error && error.code === 'ENOENT') {
      return;
    }
    throw error;
  }
  if (!recoveryDir) {
    const resolvedRecoveryRoot = path.resolve(recoveryRoot);
    fs.mkdirSync(resolvedRecoveryRoot, { recursive: true });
    recoveryDir = fs.mkdtempSync(path.join(resolvedRecoveryRoot, 'run-'));
  }
  const dest = path.join(recoveryDir, relPath);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.cpSync(relPath, dest, {
    recursive: true,
    verbatimSymlinks: true,
    preserveTimestamps: true,
  });
  preservedCount += 1;
};

let hadError = false;
for (const { relPath } of addedEntries) {
  try {
    if (!preexistingIgnored.has(relPath)) {
      if (hasSymlinkAncestor(relPath)) {
        throw new Error(`refusing to remove path through symlink ancestor: ${relPath}`);
      }
      preservePath(relPath);
      fs.rmSync(relPath, { force: true, recursive: true });
    }
  } catch (error) {
    hadError = true;
    console.error(`Failed to restore ${relPath}: ${error.message}`);
  }
}
for (const { status, relPath } of restoreEntries) {
  try {
    preservePath(relPath);
    if (status === 'T') {
      fs.rmSync(relPath, { force: true, recursive: true });
    }
    execFileSync(
      'git',
      ['--literal-pathspecs', 'checkout', baseTree, '--', relPath],
      { env }
    );
  } catch (error) {
    hadError = true;
    console.error(`Failed to restore ${relPath}: ${error.message}`);
  }
}
if (recoveryDir && preservedCount > 0) {
  console.error(
    `Preserved stray working files before rollback in: ${recoveryDir}`
  );
} else if (recoveryDir) {
  fs.rmSync(recoveryDir, { force: true, recursive: true });
}
if (hadError) {
  process.exit(1);
}
EOF
}

build_bundles() {
  if [ "$in_git" = true ]; then
    before="$(tree_on_disk)"
    git ls-files --others --ignored --exclude-standard -z -- . > "$saved/preexisting-ignored"
  fi

  echo "---------- Begin install dependencies ----------"
  npm ci --ignore-scripts --no-audit --no-fund
  built=true
  "$build_shell" ./scripts/build-v3-release.sh "$VERSION"

  if [ "$in_git" = true ]; then
    # Step 1 already wrote every version, so the build may change only the bundles. The two trees are compared by
    # content, so a second change to a file step 1 had already changed is seen too.
    after="$(tree_on_disk)"
    changed="$(git diff --relative --name-status --no-renames "$before" "$after" -- . ':(exclude)dist' ':(exclude,glob)kits/**/dist/**')"
    if [ -n "$changed" ]; then
      echo "The build changed files outside dist/ and kits/**/dist:" >&2
      printf '%s\n' "$changed" >&2
      if ! undo_stray_changes "$before" "$after"; then
        stray_restore_failed=true
      fi
      fail "check scripts/set-release-version.js against the kit release inventory"
    fi
  fi
}

if [ "$build" = true ]; then
  check_build_tools
fi

saved="$(mktemp -d)"
mkdir "$saved/before"
trap finish 0
trap 'exit 129' 1
trap 'exit 130' 2
trap 'exit 143' 15

save_version_files
if [ "$build" = true ]; then
  save_bundles
fi

wrote=true
node scripts/set-release-version.js "$VERSION"

if [ "$build" = true ]; then
  build_bundles
else
  echo "$0: BUMP_VERSION_SKIP_BUILD=1, so the bundles were not built and still carry the old version" >&2
fi

printf '%s\n' "$VERSION" > VERSION

if [ "$in_git" = true ]; then
  # One git command, so the index takes every bundle folder or, if it fails, none.
  find dist kits -type d \( -name node_modules -prune -o -name dist -prune -exec git add -f -- {} + \)
fi
