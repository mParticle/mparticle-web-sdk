---
name: verify
description: Run lint, core and kit tests, and CDN checks. Use when user says /verify, check my changes, validate changes, run checks, verify everything passes, pre-commit check, ready to commit, does it pass, CI check, sanity check
---

# Verify Skill - mParticle Web SDK

Run these commands from the root of a standalone SDK checkout with the Node version
in `.nvmrc`. If the SDK is a subtree of another repository, apply the full proposed
SDK patch (including additions, deletions, and renames) to a standalone checkout at
its matching baseline. Use paths relative to the SDK root. Do not run the install inside the
enclosing checkout: `npm ci` can install hooks there, and its `.editorconfig` can
change lint results. Use mirror CI for committed changes.

Karma needs Chrome and Firefox; the CDN minifier check needs the .NET 8 SDK. The
tracked CI jobs and `package.json` are the source for these commands. Run each shell
block separately and record its result before continuing.

## Steps

1. Install locked dependencies. If the install fails, report the failure and do not
   run checks against incomplete dependencies.

   ```bash
   npm ci
   ```

   Then run lint, formatting and the core IIFE build independently. `build:iife`
   runs `check:ascii:dist` on `dist/mparticle.js`.

   ```bash
   npm run lint
   ```

   ```bash
   npm run prettier
   ```

   ```bash
   npm run build:iife
   ```

2. Run core Jest once the IIFE build passes. Jest does not build its own bundle. It
   includes `asciiSource.spec.ts` and `asciiCodeTokens.spec.ts` for core and Rokt kit
   source.

   ```bash
   npm run test:jest
   ```

   Run Karma independently of Jest's result. `npm test` rebuilds the bundles first;
   read Karma's `TOTAL:` line as well as its exit code.

   ```bash
   npm test
   ```

3. Run the full core build before the Rokt kit suite. The kit's identity integration
   test imports the CommonJS bundle, which `build:iife` does not refresh. If the full
   core build fails, do not test the kit against an older bundle. Root Jest does
   not run the kit suite.

   ```bash
   npm run build
   ```

   Then build the kit bundle and run Vitest with coverage:

   ```bash
   npm ci --prefix kits --ignore-scripts &&
     (cd kits/rokt && npm run build && npm run test:coverage)
   ```

4. Run the CDN minifier check only after both the core and Rokt kit IIFEs have been
   built successfully from the current source. If a build fails or is not run, do not
   check an older bundle. This is the local subset of the CI check, which supplies
   the bundles built by its kit matrix. The check runs
   the pinned NUglify pass, checks the resulting bytes for ASCII, and smoke-tests the
   bundles. Do not commit changes to built bundles for a non-release PR.

   ```bash
   node scripts/check-cdn-minifier.js dist/mparticle.js kits/rokt/dist/Rokt-Kit.iife.js
   ```

## Report

| Check | Status |
|---|---|
| ESLint and Prettier | PASS / FAIL / NOT RUN |
| Core IIFE build and dist ASCII | PASS / FAIL / NOT RUN |
| Core Jest (including source ASCII) | PASS / FAIL / NOT RUN |
| Core Karma | PASS / FAIL / NOT RUN |
| Rokt kit build and Vitest | PASS / FAIL / NOT RUN |
| CDN minifier (core and Rokt kit) | PASS / FAIL / NOT RUN |

For failures, show the relevant error. For checks not run, state why; do not count them
as passing.
