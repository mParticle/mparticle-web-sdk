# mParticle Web SDK - Agent Instructions

Guidance for AI coding agents working in this repository. It is loaded into every agent
session, so it holds only what an agent cannot get from the repo itself: traps, and
conventions that no config file encodes. Anything a config file already states is
deliberately absent - read the config, it cannot go stale. Architecture diagrams are in
`ARCHITECTURE.md` and the public API at https://docs.mparticle.com/developers/sdk/web/.

<!-- COMMON SECTION - keep synced across all SDKs. Last updated: 2026-08-29 -->

## Code Quality Standards

- **Security First**: Prevent injection vulnerabilities (XSS, command injection, etc.)
- **Avoid Over-Engineering**: Only make changes that are directly requested or clearly necessary
- **No Premature Abstractions**: Don't create helpers or utilities for one-time operations
- **Keep It Simple**: Three similar lines of code is better than a premature abstraction
- **No Unnecessary Features**: Don't add error handling for scenarios that can't happen
- **Trust Internal Code**: Only validate at system boundaries (user input, external APIs)

## Logging and PII

Logging a raw payload can leak PII (email, name, phone number, and similar attributes) into
production logs.

- Log payloads with `obfuscateDevData(data, isDevelopmentMode)` from `utils` - raw in
  development mode, obfuscated in production. `obfuscateData(data)` does a single field.
- Log through `mpInstance.Logger.error()` / `.warning()` / `.verbose()`, never `console.log`.
  **ESLint does not enforce this**, so it is on you. Standard messages live in
  `Constants.Messages.ErrorMessages`.

## Commits

Conventional Commits are required and gated by `Check PR for semantic title`.

Choose the type deliberately. Release Please cuts V3 releases from `main`
(`release-please-config.json`), and **most types cut a release**: a `BREAKING CHANGE:` footer
cuts a major, `feat` a minor, and every other type with a visible changelog section a patch.
Only `build` is hidden, so it cuts no release on its own. V2 still releases with
semantic-release (`release.config.js`).

Add tests with any feature or bug fix, covering the failure path as well as the happy one.

<!-- END COMMON SECTION - everything below is web-platform specific -->

## This is a PUBLIC repository

Everything pushed here is world-readable and permanent: code, comments, commit messages, branch
names, PR titles and descriptions, review comments, test names, fixtures and assets. Closing a
PR, renaming a branch or force-pushing does not take any of it back, because GitHub keeps a
closed PR's original branch name and commits. The first push is the one that counts.

Never include:

- Partner, client or advertiser names, or any detail that could identify one (deal terms,
  integration specifics). The Rokt kit's config and its specs already carry the account IDs they
  need, and tests may keep using them. Do not put an ID in a branch name, commit message or PR
  text. Say "a partner" or "one entry", in branch names too. Integration vendors with a kit in
  this repository are not partners in this sense; name them as usual.
- Partner brand assets: logos, screenshots or copy. Demo and sample content uses fictional
  brands.
- Names of Rokt services and systems outside this repository, internal hostnames, dashboards, or
  links to private repos and tickets. Code in this repository is public, including anything
  marked internal, so name its classes, files and modules freely.
- Backend detail, especially how a payload is validated server-side. Describe what the SDK sends
  and receives, in partner-facing terms, and refer to a server change generically ("to match the
  server contract").

Before each push, PR, comment or reply, read the exact outgoing text, branch name included. If
you are unsure whether a detail is safe, leave it out and ask privately. Do not publish first
and edit it out later.

## Pull Requests

V3 pull requests target `main`, GitHub's default branch (`master` carries V2).
`v3-development` is retired. Release Please keeps a release pull request open on `main`;
merging it publishes the GitHub release and the `v3.X.Y` tag, and only that pull request
changes `dist/` and `kits/**/dist`.

The PR title must be a Conventional Commit (`Check PR for semantic title`); no branch-name
or target-branch check runs.

Every PR from a fork shows `BrowserStack Test` and `Notify GChat` red, because GitHub
withholds secrets from fork runs. Neither is a required check. Coverage uploads also skip
on forks. Read `mergeStateStatus` (`UNSTABLE` = only non-required checks red) rather than
the check list.

## Repository Layout

Read the tree for file names - it changes faster than this file can. The parts worth knowing
up front:

| Path | Why it is not obvious |
| --- | --- |
| `test/src/` | Karma browser tests, `tests-*.ts` (a few legacy `.js`) |
| `test/jest/` | Jest unit tests, `*.spec.ts` - a *different* runner, run separately |
| `kits/` | Vendored forwarder integrations, each with its own build and test setup. All but the two GA4 packages share one npm workspace and lockfile, `kits/package-lock.json` |
| `dist/` | **Committed** to the repo, and rebuilt by every build - see the traps below |

Entry point is `src/mparticle-instance-manager.ts`; the SDK instance and its public API live
in `src/mp-instance.ts`.

## Commands

Node version is in `.nvmrc`. Install with `npm ci`. `npm run` lists everything; these are the
ones whose names do not tell you what they cover:

| Task | Command |
| --- | --- |
| Build all bundles + types | `npm run build` |
| Karma browser tests | `npm test` |
| Jest unit tests (**not** in `npm test`) | `npm run test:jest` |
| Jest with coverage | `npm run test:jest:coverage` |
| Install every kit's dependencies | `npm ci --prefix kits --ignore-scripts` |
| Rokt kit coverage (after the kit install) | `cd kits/rokt && npm run test:coverage` |
| Bundler smoke tests | `npm run test:integrations` |
| ESLint + Prettier (**JavaScript only**) | `npm run lint`, `npm run prettier` |
| Typecheck TypeScript (not run by CI; see trap 6) | `npm run build:ts` |

`/verify` runs lint, then Jest and Karma. It calls `npm run test:jest` directly, so trap 3
applies - build first.

### Command traps

None of these are visible from a script name, and each one costs real debugging time.

1. **`npm test` needs a Firefox binary.** `test/karma.config.js` runs
   `['ChromeHeadless', 'FirefoxHeadless']`. With no Firefox installed the launcher crashes
   and takes karma-server down with it. Use
   `npx karma start test/karma.config.js --browsers ChromeHeadless --single-run` instead.
2. **Karma's exit code can lie.** When the launcher dies the command may still exit 0. Read
   the `TOTAL:` line, not `$?`.
3. **Both runners need a built `dist/`.** Karma serves `../dist/mparticle.js` and Jest loads
   it via `setupFiles`. `npm test` builds first; `npm run test:jest` and a bare `karma start`
   do **not**. Run `npm run build` on a fresh clone and after any `src/` change, or you will
   chase failures that have nothing to do with your diff.
4. **`dist/` is committed, and every build rewrites it.** CI regenerates it on merge, so a
   source-only PR should not carry dist churn. Run `git checkout -- dist/` before committing.
5. **Prettier is pinned at `1.18.2` (exact, no caret), which predates optional chaining.**
   `x?.[key]` makes it report `Parsing error: Expression expected` and **silently stop
   formatting the whole file**. Prefer an explicit local:
   `const win = getWindow(); win ? win.foo : undefined`. Check the pin in `package.json`
   before assuming this still bites.
6. **Nothing checks your TypeScript.** `npm run lint` passes no `--ext`, so ESLint reports
   `.js` files only and never a `.ts` one. `npm run prettier` globs `"**/*.js"`.
   `build:types` runs `tsc -p tsconfig.types.json || true`, which **swallows type errors**. So
   neither CI nor the `pre-commit` hook (which just runs `npm run lint`) will catch a type
   error or a formatting slip in a `.ts` file. Typecheck with `npm run build:ts` yourself, but
   expect it to exit 1 even on a clean tree: it reports errors inside `node_modules/@types/mocha`
   and `node_modules/fetch-mock`. Only an error outside `node_modules/` is yours. Do not use
   `npm run gts:check` as a gate: it lints the generated `dist/types` declarations and crashes
   there, exiting 1 whatever your change.
7. **Jest skips two kits by design.** `kits/adobe` has kit-level Jest setup, and `kits/rokt`
   uses Vitest, whose `.spec.ts` names would otherwise be falsely matched by Jest.

## Code coverage

Two jobs on every PR (`coverage-core` and `coverage-rokt-kit` in
`.github/workflows/pull-request.yml`) upload flags `core` (`src/`, Jest) and `rokt-kit`
(`kits/rokt/src/`, Vitest). Thresholds live in `codecov.yml` — if a change exceeds them, add
tests rather than moving the threshold.

- **`core` understates real coverage.** `collectCoverageFrom` is all of `src/`, but only Jest
  is instrumented. Karma runs against a built bundle and is not measured. Read the number as
  a trend.
- **Uploads fail open.** They need a `CODECOV_TOKEN` secret and an activated codecov.io repo.
  The action does not set `fail_ci_if_error`, so a missing token logs an error and the job
  still passes — coverage goes missing rather than breaking CI. Fork PRs never upload.
- **The kit job re-roots lcov paths** (`SF:` → `SF:kits/rokt/`) before upload. Codecov's
  `fixes:` key is repo-global, so using it would rewrite the `core` upload's paths too.

## Conventions

New code is TypeScript. `src/` is TypeScript throughout apart from the stub entry point.

**`strictNullChecks` and `noImplicitAny` are both off**, so do not rely on strict-mode
guarantees you would normally get in a TypeScript project. This is the one tsconfig fact
worth stating here; read `tsconfig.json` for the rest.

**Naming is convention only - no lint rule enforces it.** Interfaces are prefixed `I` or
`SDK` (`IFeatureName`, `SDKFeatureName`), constants are `UPPER_SNAKE_CASE`, and a leading
underscore means private/internal (`_privateMethod`).

Formatting values are in `.prettierrc` and enforced through ESLint for JavaScript - match the
surrounding file rather than looking them up. **For TypeScript nothing enforces them at all;
see trap 6.**

## Instance Model

`mParticle` is the global **manager**; `mpInstance` is an individual **SDK instance**.
`init(apiKey, config, instanceName?)` creates one and `getInstance(instanceName?)` retrieves
it, so a page can run several isolated instances, each with its own config, identity and
state.

Internal modules hang off the instance (`mpInstance._Store`, `._Identity`, `._Persistence`,
`._Forwarders`, ...) and receive `mpInstance` as a parameter. That dependency-injection seam
is what keeps stateful modules testable and the dependency graph acyclic - use it instead of
importing stateful modules directly. Pure, stateless utility modules (`src/utils.ts` and
`src/validators.ts`) hold no instance state and depend only on constants and types, so
modules may import them directly (while `mpInstance._Helpers.Validators` stays on the
instance for backwards compatibility).

## Gotchas

1. **Async identity**: identity calls are asynchronous - use the callbacks.
2. **Forwarder timing**: kits are configured from server config on init and may not be
   initialized immediately.
3. **Silent event drops**: events can be blocked by data plan rules (`kitBlocking.ts`) or by
   consent state, so "the event never arrived" is often correct behaviour.
4. **Test state leaks**: reset with `mParticle._resetForTests(MPConfig)` in `beforeEach` for
   Karma tests.
5. **Custom async helper**: await Karma async work with `waitForCondition()` from
   `test/src/config/utils.js` (imported as `Utils`) rather than raw timeouts.
6. **SDK builds minify every CDN bundle, and the CDN still re-minifies with NUglify for now.**
   The core IIFE (`dist/mparticle.js`) and every kit's CDN bundle (`kits/**/dist/*.iife.js`) are
   minified in the SDK build (Terser for Rollup builds, Vite/esbuild for Vite kits). Until the
   mParticle CDN stops re-minifying V3 bundles, the CDN still re-minifies the core bundle and every
   kit with NUglify before serving them (a follow-up pull request will drop this caveat and retire
   the NUglify check once that CDN change is live). In 3.19.0, NUglify 1.20.7 on the CDN renamed a
   constant everywhere except a computed key in a destructuring pattern (fixed in NUglify 1.21.18),
   so every Rokt kit `selectPlacements` threw `ReferenceError`. Core compiles to ES5; the Rokt kit
   builds at `es2020` (`kits/rokt/vite.config.ts`), so modern syntax ships as written and meets the
   minifier directly.
   - `scripts/smoke-cdn-minified.js` compares each Rollup output with its pre-Terser `.unminified`
     copy: it fails on any name Terser leaves newly undeclared (`introducedUndeclaredNames`) and on
     any error only the minified copy throws in jsdom. It also fails when the unminified core throws
     on its own, because an error both copies share would hide a break in every kit run, and when a
     saved `.unminified` copy has no bundle in the run. The Vite-built Rokt and Rokt Pay Plus
     bundles have no pre-minification copy, so they run as built; the Rokt kit spec below covers
     them.
   - `scripts/cdn-minifier` pins the NUglify version the CDN runs, and
     `scripts/check-cdn-minifier.js` runs it on the built bundles, checks the output bytes for
     ASCII, fails on any name minification leaves newly undeclared, smoke-tests each minified
     bundle, and checks that the minified core defines `window.mParticle` on a Shift_JIS page. When
     the CDN moves to a new version, move the pin with it, so the check tests what is actually
     served.
   - Treat a red `CDN Minifier Check` as a real break, not a flake.
   - NUglify writes a string escape such as `'\u3092'` back out as the raw character, and a page that
     is not UTF-8 then cannot parse the bundle (3.33.0; 3.17.0 shipped the raw character). Keep code
     ASCII-only outside comments and keep shipped strings ASCII: use Unicode escapes in regex literals
     (for example `/\u3092/`), or construct non-ASCII strings at runtime with `String.fromCharCode`
     (relying on the Rollup build's ASCII escape (#1605) is not enough). Four checks enforce it:
     `test/jest/asciiSource.spec.ts` and the token-exact `test/jest/asciiCodeTokens.spec.ts` on core and
     Rokt kit sources, `npm run check:ascii:dist` on the built core, and `check-cdn-minifier.js` on
     NUglify's output for every CDN bundle (the Adobe and Braze vendor kits are known exceptions).
   - Keep computed keys (`const { [KEY]: x, ...rest } = obj`), defaults and non-declaration `for-of`
     heads out of destructuring patterns in the Rokt kit. Read `obj[KEY]` and copy then `delete`
     instead. `kits/rokt/test/src/minifierSafeSyntax.spec.ts` checks both `src/` and the minified
     `dist/Rokt-Kit.iife.js` bundle.
   - A fix ships in the next Release Please release from `main`. Never edit `dist/` or
     `kits/**/dist` in a feature pull request: the release pull request builds them.

## Skills

`.claude/skills/` holds `/verify`, `/debug-build`, `/debug-jest`, `/debug-api`, `/handoff`,
`/kickstart` and `/session-recap`. Claude Code discovers them automatically; read the
directory for what each covers.
