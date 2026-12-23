# Changelog

## [Unreleased]

## [3.46.0] - 2026-12-23

### Added

- Add noRoktFunctional, a Rokt-only functional opt-out
- Support query-filtered arrivals with queryPathnameTargets

### Fixed

- Split already-built mixed batches on noRoktFunctional opt-out
- Defer in-flight selectPlacements identify
- Guard empty protected keys and case-insensitive selectPlacements overrides
- Match checkout without protection step labels

### Changed

- Bump semver from 7.7.4 to 7.8.6 in /kits/google-analytics-4/packages/GA4Client in the security group across 1 directory
- Bump gradle/actions/setup-gradle from 6.4.1 to 6.5.0 in /.github/workflows in the minor-and-patch group across 1 directory
- Bump GA4Server Terser to 5.51.4
- Bump Terser to 5.51.4 in 28 Web SDK kits
- Add RoktManager-to-RoktKit three-call integration test

## [3.45.0] - 2026-12-18

### Added

- Parse and match targetPagePathnames in Rokt kit

### Fixed

- Set release track and keep matched parity packages
- Warn on npm lag in Step 1 check
- Harden kit build scripts and export tests
- Normalize delay timeout and forward bridge removals
- Tighten checkout intent, radio visibility, and link logging
- Harden v3 release scripts and workflows
- Fix privacy transitions and queue handling
- Fix Rokt multi-instance privacy and idle queue
- Fix GA4 consent withdrawal and re-init isolation
- Harden button tracker and forwarder opt-out lifecycle
- Fix Rokt kit preselection edge cases
- Tighten scripts, rollup, lockfile, and Jest guards
- Accept email_sha256 and read hashed email at click
- Trim trailing slash and reject unvalidated punycode
- Harden button tracking and checkout intent
- Harden Rokt identity and selectPlacements lifecycle
- Honor forwarding filters in managed V3 Braze init
- Close two checkout-intent rendered-text gaps
- Carry the last target-page payment value into the early pre-selection call

### Changed

- Re-baseline modular size budgets for 3.44.1
- Harden bundle-size CI workflow and scripts
- Guard checkout tokenizer parity and compatibility
- Ignore coverage output in prettier

## [3.44.2] - 2026-12-17

### Fixed

- Shut down Messenger session on user logout
- Keep shared launcher alive across repeated init

### Changed

- Bump vite from 6.4.5 to 6.4.6 in /kits in the security group across 1 directory
- Bump the major group across 1 directory with 2 updates
- Remove per-package npm polling in V3 Step 1

## [3.44.1] - 2026-12-16

### Fixed

- Block placement dispatch after consent revocation or opt-out

### Changed

- Bump semver from 5.7.2 to 5.7.3 in the security group across 1 directory
- Bump the minor-and-patch group across 1 directory with 8 updates
- Publish V3 to npm from the GitHub Release only

## [3.44.0] - 2026-12-15

### Added

- Fill a pre-selection default from an element attribute on the page
- Count an entry's listed confirm labels as commits on its own route
- Fill a hashed email key from the typed email on opted-in pre-selection entries
- Add audience candidates method
- Let a pre-selection default keep the cached offers when the target page sends no value

### Fixed

- Scope Optimizely Full Stack clients and event snapshots
- Send time on site on the Rokt kit's pre-selection call
- Log skipped Optimizely host clients on project mismatch
- Limit filtered init view
- Read a confirm button's rendered text for checkout intent
- Preserve consent updates during re-entrant forwarder init
- Restrict Pay+ signal target origins and allow-list payload fields
- Preserve forwarding rules and omit placement IDs from click telemetry
- Keep a step-selector button a checkout step when its label is listed
- Never carry total time on site into a later Rokt kit call
- Stop a dropped pre-selection trigger replaying twice or for another shopper
- Keep step selectors on every route and let a listed confirm win unless the route keeps the step
- Treat another payment key name as another spelling for a matchUnsent default

### Changed

- Bump actions/checkout from 6.1.0 to 7.0.1 in /.github/workflows
- Bump actions/github-script from 8.0.0 to 9.0.0 in /.github/workflows
- Match any pinned AWS action SHA
- Remove agent instruction files

## [3.43.2] - 2026-12-11

### Added

- Count booking and verify-and-place order buttons as confirm clicks

### Changed

- Stabilize release-script SIGTERM coverage
- Create the GitHub release for each tagged V3 release

## [3.43.1] - 2026-12-11

### Fixed

- Drain Web SDK v3 events after an integration delay expires ([#1953](https://github.com/mParticle/mparticle-web-sdk/pull/1953))
- Keep order and payment keys to the call that passes them ([#2067](https://github.com/mParticle/mparticle-web-sdk/pull/2067))
- Load the Rokt snippet only from an https ROKT_DOMAIN with a host ([#2064](https://github.com/mParticle/mparticle-web-sdk/pull/2064))
- Always use HTTPS, and deprecate and ignore forceHttps
- Keep saving the cart attribute for a Rokt kit that cannot name its profile keys

### Changed

- Restore the real API client before the core reset in a kit test ([#2070](https://github.com/mParticle/mparticle-web-sdk/pull/2070))
- Tag V3 releases on a VERSION change and dispatch Step 1
- Finish the tag run before cancelling Step 1 when stopping a release
- Bump @babel/preset-env
- Bump @babel/plugin-transform-runtime
- Skip the release-script SIGTERM stop test until its race is found

## [3.43.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.42.0...v3.43.0) (2026-12-07)


### Features

* **button tracking:** add product_id to automatic clicks ([#2061](https://github.com/mParticle/mparticle-web-sdk/issues/2061)) ([6caa78b](https://github.com/mParticle/mparticle-web-sdk/commit/6caa78b3c131d579fc837634bc7a2b29b56d40a3))
* **button tracking:** keep product ids in link_path after a product route ([#2060](https://github.com/mParticle/mparticle-web-sdk/issues/2060)) ([9de1201](https://github.com/mParticle/mparticle-web-sdk/commit/9de12018e414b43d02a4f21b26a06c3024a517c4))


### Bug Fixes

* **ga4:** revoke gtag consent and disable collection on consent withdrawal ([#2057](https://github.com/mParticle/mparticle-web-sdk/issues/2057)) ([423dd36](https://github.com/mParticle/mparticle-web-sdk/commit/423dd3615bc4f37d6a0d33e760eb64b4487600db))
* **kits:** stop one kit's client package creating a page global, and move it to Rollup 4 ([#2056](https://github.com/mParticle/mparticle-web-sdk/issues/2056)) ([252261b](https://github.com/mParticle/mparticle-web-sdk/commit/252261b923b4b2a86fe8d15cee9c69afb1ddd4a4))
* **kits:** update express so the DoubleClick kit locks a patched qs ([#1977](https://github.com/mParticle/mparticle-web-sdk/issues/1977)) ([8751d8b](https://github.com/mParticle/mparticle-web-sdk/commit/8751d8b6ec4763dcbd9eba71e94eddab5094e483))


### Miscellaneous

* **deps:** bump actions/setup-java from 6.1.0 to 6.2.0 ([#1843](https://github.com/mParticle/mparticle-web-sdk/issues/1843)) ([3f2a86f](https://github.com/mParticle/mparticle-web-sdk/commit/3f2a86f90b7b816e7db84d4d243dcdc0c9ebe414))
* **deps:** bump zizmorcore/zizmor-action from 0.6.3 to 0.8.1 ([#1842](https://github.com/mParticle/mparticle-web-sdk/issues/1842)) ([e1ef423](https://github.com/mParticle/mparticle-web-sdk/commit/e1ef423e6ef033501235d06e506973e5a88e2e24))
* keep the other Jest jobs running when one Node version fails ([#1984](https://github.com/mParticle/mparticle-web-sdk/issues/1984)) ([8d92ddf](https://github.com/mParticle/mparticle-web-sdk/commit/8d92ddf9bb4a398971fb413f41d01d7525395417))
* pin workflow actions and shared workflows to commit SHAs ([#2039](https://github.com/mParticle/mparticle-web-sdk/issues/2039)) ([2e34cce](https://github.com/mParticle/mparticle-web-sdk/commit/2e34cce7cf5667646a9ad8f0d9ed064f6ccbd929))
* **release:** set VERSION to 3.42.0, the version now released ([#1976](https://github.com/mParticle/mparticle-web-sdk/issues/1976)) ([e7732c1](https://github.com/mParticle/mparticle-web-sdk/commit/e7732c1213e37af6000d08d27eb19e27cd47576b))
* replace the broken PR bundle-size comparison ([#2062](https://github.com/mParticle/mparticle-web-sdk/issues/2062)) ([5a4f9e8](https://github.com/mParticle/mparticle-web-sdk/commit/5a4f9e8895e5aa1f67494ffbfee04559b40258d2))
* **repo:** remove the Dependabot configuration ([#2052](https://github.com/mParticle/mparticle-web-sdk/issues/2052)) ([feed82c](https://github.com/mParticle/mparticle-web-sdk/commit/feed82cd74d137e9e143c36bf2cf637aebaae8aa))
* require the lean and modular test jobs before merge ([#1966](https://github.com/mParticle/mparticle-web-sdk/issues/1966)) ([c526a6e](https://github.com/mParticle/mparticle-web-sdk/commit/c526a6e961fcd41eeb9aacd561b068534c37dc55))
* scope workflow permissions to the jobs that use them ([#2018](https://github.com/mParticle/mparticle-web-sdk/issues/2018)) ([d8dcf89](https://github.com/mParticle/mparticle-web-sdk/commit/d8dcf892af1c406bb336b149ae70811de3ab86e7))
* **web SDK:** check CDN bundles for legacy page encoding ([#2040](https://github.com/mParticle/mparticle-web-sdk/issues/2040)) ([f325d8e](https://github.com/mParticle/mparticle-web-sdk/commit/f325d8ed811fd575b3ad5bfce92b51315d6439a0))

## [3.42.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.41.3...v3.42.0) (2026-12-03)


### Features

* automatically capture Bing Ads click IDs ([#1938](https://github.com/mParticle/mparticle-web-sdk/issues/1938)) ([810c282](https://github.com/mParticle/mparticle-web-sdk/commit/810c282ffaecd412a800fc5ae264806c47718bc2))


### Miscellaneous

* **release:** add the version file and bump script for release cuts ([#1961](https://github.com/mParticle/mparticle-web-sdk/issues/1961)) ([5131bb0](https://github.com/mParticle/mparticle-web-sdk/commit/5131bb0b46f4063e781ece2abdd4582a8bae33fb))
* run the shared test jobs on the pull request's head commit ([#1963](https://github.com/mParticle/mparticle-web-sdk/issues/1963)) ([5ea795f](https://github.com/mParticle/mparticle-web-sdk/commit/5ea795f1acc55e9003eb0617578735df38a4ecbc))

## [3.41.3](https://github.com/mParticle/mparticle-web-sdk/compare/v3.41.2...v3.41.3) (2026-12-02)


### Bug Fixes

* **rokt-kit:** attach to a launcher script that is already loading ([#1954](https://github.com/mParticle/mparticle-web-sdk/issues/1954)) ([1d1c37a](https://github.com/mParticle/mparticle-web-sdk/commit/1d1c37a9c0151cf2ff55891fdfc0a2ea34db55cb))


### Miscellaneous

* **forwarders:** type filtered user and batch converter on fields they read ([#1958](https://github.com/mParticle/mparticle-web-sdk/issues/1958)) ([ce66c82](https://github.com/mParticle/mparticle-web-sdk/commit/ce66c821ac1a97c51d377d25d5f5c80a1fb20fd5))
* **web-sdk:** walk source directories with fs ([#1955](https://github.com/mParticle/mparticle-web-sdk/issues/1955)) ([38a6dac](https://github.com/mParticle/mparticle-web-sdk/commit/38a6daccc5762e01b7fd3c9520de8a7cbca3b132))

## [3.41.2](https://github.com/mParticle/mparticle-web-sdk/compare/v3.41.1...v3.41.2) (2026-11-30)


### Miscellaneous

* **release:** add the lean SDK and button tracking module to V3 candidates ([#1949](https://github.com/mParticle/mparticle-web-sdk/issues/1949)) ([32e9e7c](https://github.com/mParticle/mparticle-web-sdk/commit/32e9e7c4cb655b5919eb06bf5cccb396a26702b2))

## [3.41.1](https://github.com/mParticle/mparticle-web-sdk/compare/v3.41.0...v3.41.1) (2026-11-25)


### Miscellaneous

* **release:** push V3 releases with a rokt-releases app token instead of the machine user PAT ([#1944](https://github.com/mParticle/mparticle-web-sdk/issues/1944)) ([a39572b](https://github.com/mParticle/mparticle-web-sdk/commit/a39572be80825fba4833fc8dedde3df2f3b971db))

## [3.41.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.40.0...v3.41.0) (2026-11-25)


### Features

* **web SDK:** build the lean SDK and the button tracking module (M1b) ([#1941](https://github.com/mParticle/mparticle-web-sdk/issues/1941)) ([7173c67](https://github.com/mParticle/mparticle-web-sdk/commit/7173c671daef6592483ab2c0ca9ca7cde1cf7918))


### Miscellaneous

* **web SDK:** read the release machine user's token from its Environment ([#1942](https://github.com/mParticle/mparticle-web-sdk/issues/1942)) ([d0b156e](https://github.com/mParticle/mparticle-web-sdk/commit/d0b156e61a6b956c0b0af4bd70d7b4e3a1ff2f32))
* **web-sdk:** fail when a CDN bundle is not ASCII after NUglify ([#1939](https://github.com/mParticle/mparticle-web-sdk/issues/1939)) ([7ea4128](https://github.com/mParticle/mparticle-web-sdk/commit/7ea4128ada6e7bf669db9a16c4ccd7d35d6ba794))

## [3.40.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.39.0...v3.40.0) (2026-11-24)


### Features

* **web SDK:** load button tracking through a module registry ([#1935](https://github.com/mParticle/mparticle-web-sdk/issues/1935)) ([9ba2c6d](https://github.com/mParticle/mparticle-web-sdk/commit/9ba2c6dbdf86f2d9b018fda946c01901dc75cdbf))


### Bug Fixes

* **rokt-kit:** keep a guessed payment default strict when the target page may not find its entry ([#1925](https://github.com/mParticle/mparticle-web-sdk/issues/1925)) ([e0bf4ce](https://github.com/mParticle/mparticle-web-sdk/commit/e0bf4cec5d2be4134ac6ab2af7408e6fbbcea647))


### Performance Improvements

* **web-sdk:** minify core and kit IIFE bundles with Terser ([#1936](https://github.com/mParticle/mparticle-web-sdk/issues/1936)) ([8e59a6f](https://github.com/mParticle/mparticle-web-sdk/commit/8e59a6fbfc3fd59e1005a0f34dc576e33d50069e))

## [3.39.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.38.0...v3.39.0) (2026-11-23)


### Features

* **rokt-kit:** fill a pre-selection default from a value on the page ([#1929](https://github.com/mParticle/mparticle-web-sdk/issues/1929)) ([025700e](https://github.com/mParticle/mparticle-web-sdk/commit/025700e69f5800ade4eb5e0a7ccf5a2d9dbda140))


### Bug Fixes

* **rokt:** let the typed email replace a cut-short partner email on a pre-selection call ([#1930](https://github.com/mParticle/mparticle-web-sdk/issues/1930)) ([034d8e8](https://github.com/mParticle/mparticle-web-sdk/commit/034d8e8bd6603a47ad9e5124dfeddb4026f72561))
* **web:** keep queued Rokt setter calls for the default instance ([#1928](https://github.com/mParticle/mparticle-web-sdk/issues/1928)) ([4cf136e](https://github.com/mParticle/mparticle-web-sdk/commit/4cf136e15df454336654e5b2652bd85b5e229b9f))

## [3.38.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.37.0...v3.38.0) (2026-11-23)


### Features

* **web:** add Rokt page privacy setter ([#1926](https://github.com/mParticle/mparticle-web-sdk/issues/1926)) ([5d5ca3a](https://github.com/mParticle/mparticle-web-sdk/commit/5d5ca3a71814c03dffc1e2c1cfa9e4180901e100))

## [3.37.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.36.1...v3.37.0) (2026-11-23)


### Features

* **rokt:** map GDPR consent to privacy flags ([#1890](https://github.com/mParticle/mparticle-web-sdk/issues/1890)) ([2a09e10](https://github.com/mParticle/mparticle-web-sdk/commit/2a09e10c93b89a6340a6bf9f5bf1781b8cac4ab5))


### Bug Fixes

* **web:** apply combined privacy changes to storage and identity ([#1892](https://github.com/mParticle/mparticle-web-sdk/issues/1892)) ([71ffb48](https://github.com/mParticle/mparticle-web-sdk/commit/71ffb48bd99eabbf0bfefdb98c35beb18b935fde))


### Miscellaneous

* **web-sdk:** check imports across the core and module folder line ([#1920](https://github.com/mParticle/mparticle-web-sdk/issues/1920)) ([f5aca24](https://github.com/mParticle/mparticle-web-sdk/commit/f5aca249163617d0a59ee496bca64fcee7985efb))
* **web-sdk:** give auto click events their own event type ids ([#1919](https://github.com/mParticle/mparticle-web-sdk/issues/1919)) ([ea9bd47](https://github.com/mParticle/mparticle-web-sdk/commit/ea9bd474369a71da204f93cf64cfc88738645652))
* **web-sdk:** let V3 Step 3 stop pushing the release-order branches ([#1924](https://github.com/mParticle/mparticle-web-sdk/issues/1924)) ([35c7772](https://github.com/mParticle/mparticle-web-sdk/commit/35c777203a46302692edbfac5fc5f80d365a72ae))
* **web-sdk:** move the auto click forwarding check into core ([#1923](https://github.com/mParticle/mparticle-web-sdk/issues/1923)) ([ba87227](https://github.com/mParticle/mparticle-web-sdk/commit/ba8722795dcd6279fd0ae6fe7e8fa2591f1b6463))
* **web-sdk:** move the page view attribute helpers out of the tracker's file ([#1922](https://github.com/mParticle/mparticle-web-sdk/issues/1922)) ([9d452c5](https://github.com/mParticle/mparticle-web-sdk/commit/9d452c52a4ef40ab86a06d984e7db8b9c0d1afbd))

## [3.36.1](https://github.com/mParticle/mparticle-web-sdk/compare/v3.36.0...v3.36.1) (2026-11-22)


### Bug Fixes

* **button-tracking:** read "Cash App Afterpay" buttons as a wallet tap ([#1894](https://github.com/mParticle/mparticle-web-sdk/issues/1894)) ([3ab9d4e](https://github.com/mParticle/mparticle-web-sdk/commit/3ab9d4ef1ad4b8f3ecce68282503571225cb42c4))
* **rokt-kit:** log the late payment pick re-send under its own reason ([#1893](https://github.com/mParticle/mparticle-web-sdk/issues/1893)) ([0d9cdd9](https://github.com/mParticle/mparticle-web-sdk/commit/0d9cdd9b7380f67bdd53cae874330a5e5d140867))
* **rokt-kit:** match a payment-family default on an entry with identity keys ([#1895](https://github.com/mParticle/mparticle-web-sdk/issues/1895)) ([ec9a1da](https://github.com/mParticle/mparticle-web-sdk/commit/ec9a1da636c2398124f074d8b3c99fa237791abd))
* **rokt-kit:** re-send the pre-selection call when a payment pick lands just after the confirm tap ([#1891](https://github.com/mParticle/mparticle-web-sdk/issues/1891)) ([06666ca](https://github.com/mParticle/mparticle-web-sdk/commit/06666ca83effc577eb4ff441577c3977c252e7d3))


### Miscellaneous

* **batch-uploader:** make the returning-session identity callback test deterministic ([#1886](https://github.com/mParticle/mparticle-web-sdk/issues/1886)) ([3dc363b](https://github.com/mParticle/mparticle-web-sdk/commit/3dc363b2cd4fcb65190fed664382eb96f4c8d8de))
* **release:** retry transient GitHub API errors in V3 gate ([#1889](https://github.com/mParticle/mparticle-web-sdk/issues/1889)) ([ae2f6d0](https://github.com/mParticle/mparticle-web-sdk/commit/ae2f6d0d50fb5cec11b811a2180ca0dc67fd7735))
* **rokt-kit:** build a queued pre-selection trigger once per function ([#1904](https://github.com/mParticle/mparticle-web-sdk/issues/1904)) ([6f9389f](https://github.com/mParticle/mparticle-web-sdk/commit/6f9389fdb6b45cb9dc1748f243ad9dc3663a0f80))
* **rokt-kit:** build the pre-selection unit host the way the kit does ([#1898](https://github.com/mParticle/mparticle-web-sdk/issues/1898)) ([37f66af](https://github.com/mParticle/mparticle-web-sdk/commit/37f66af647e2fa9eae4a7378978e38f5ffd26683))
* **rokt-kit:** check core and the kit agree on wallet names ([#1910](https://github.com/mParticle/mparticle-web-sdk/issues/1910)) ([a112bdc](https://github.com/mParticle/mparticle-web-sdk/commit/a112bdc0da0b001886162ab2a1ae6175b0a9f6d4))
* **rokt-kit:** copy validated setting fields from one list ([#1906](https://github.com/mParticle/mparticle-web-sdk/issues/1906)) ([a59f240](https://github.com/mParticle/mparticle-web-sdk/commit/a59f2408a27ea5cbfa7ec8624bc58cdddc705eea))
* **rokt-kit:** cover the dropped-call paths in the kit's dispatch method ([#1899](https://github.com/mParticle/mparticle-web-sdk/issues/1899)) ([42b4b6d](https://github.com/mParticle/mparticle-web-sdk/commit/42b4b6dcb023a0a3d7c65702baf174d6a1580a7b))
* **rokt-kit:** drop a pre-selection call through one path ([#1905](https://github.com/mParticle/mparticle-web-sdk/issues/1905)) ([f88fe8e](https://github.com/mParticle/mparticle-web-sdk/commit/f88fe8e6e3af1a9d59b1f3272621a8f869dfb601))
* **rokt-kit:** give target-scoped pre-selection fires their own entry point ([#1907](https://github.com/mParticle/mparticle-web-sdk/issues/1907)) ([30e72b2](https://github.com/mParticle/mparticle-web-sdk/commit/30e72b262ffb747b876660e8c738c341d9f50ff6))
* **rokt-kit:** keep one definition of each duplicated pre-selection check ([#1902](https://github.com/mParticle/mparticle-web-sdk/issues/1902)) ([341693a](https://github.com/mParticle/mparticle-web-sdk/commit/341693a9fbc9b639bf9bec0a2251bc45effeb61d))
* **rokt-kit:** log pre-selection outcomes through one helper ([#1901](https://github.com/mParticle/mparticle-web-sdk/issues/1901)) ([cd1484b](https://github.com/mParticle/mparticle-web-sdk/commit/cd1484b2dc28ece936ec0c346694413950dadae3))
* **rokt-kit:** move the arrival report out of the pre-selection module ([#1917](https://github.com/mParticle/mparticle-web-sdk/issues/1917)) ([3b88ef7](https://github.com/mParticle/mparticle-web-sdk/commit/3b88ef76d02cd8e9497461189353d4f2c83bd2b9))
* **rokt-kit:** move the attribute defaults out of the pre-selection module ([#1915](https://github.com/mParticle/mparticle-web-sdk/issues/1915)) ([73e4919](https://github.com/mParticle/mparticle-web-sdk/commit/73e4919c282aeb4a0feb9cc177fa4c9143d93c96))
* **rokt-kit:** move the cart page view helpers out of the pre-selection module ([#1916](https://github.com/mParticle/mparticle-web-sdk/issues/1916)) ([b2584b2](https://github.com/mParticle/mparticle-web-sdk/commit/b2584b2e29256bc54d531892d806e7eac4668768))
* **rokt-kit:** move the email key checks out of the pre-selection module ([#1914](https://github.com/mParticle/mparticle-web-sdk/issues/1914)) ([0465cec](https://github.com/mParticle/mparticle-web-sdk/commit/0465ceceeaa4bc49686f4291ae61517a2150d950))
* **rokt-kit:** move the entry registry out of the pre-selection module ([#1913](https://github.com/mParticle/mparticle-web-sdk/issues/1913)) ([1cb23a7](https://github.com/mParticle/mparticle-web-sdk/commit/1cb23a7690e98747694c0bdd34567277deefd628))
* **rokt-kit:** move the host checks out of the pre-selection module ([#1912](https://github.com/mParticle/mparticle-web-sdk/issues/1912)) ([5a751bb](https://github.com/mParticle/mparticle-web-sdk/commit/5a751bb2cd879b4ca431ce628a4032b478fa11c0))
* **rokt-kit:** move the intent signal helpers out of the pre-selection module ([#1918](https://github.com/mParticle/mparticle-web-sdk/issues/1918)) ([d3eed39](https://github.com/mParticle/mparticle-web-sdk/commit/d3eed39ae5f422173b16b84ee7338cd900bb68cc))
* **rokt-kit:** move the typed-email reader out of the pre-selection module ([#1911](https://github.com/mParticle/mparticle-web-sdk/issues/1911)) ([8e56d5d](https://github.com/mParticle/mparticle-web-sdk/commit/8e56d5de51e00492ecd8c02542250b674de69b49))
* **rokt-kit:** remove the built-in pre-selection entries that served settings replaced ([#1908](https://github.com/mParticle/mparticle-web-sdk/issues/1908)) ([8a649bb](https://github.com/mParticle/mparticle-web-sdk/commit/8a649bbd6e19168a328b4cba6fa1f7708eeea8f2))
* **rokt-kit:** require the pre-selection host members the kit always supplies ([#1900](https://github.com/mParticle/mparticle-web-sdk/issues/1900)) ([a99e4cd](https://github.com/mParticle/mparticle-web-sdk/commit/a99e4cd6f327405aea79d753f6445afb7f13f3e8))
* **rokt-kit:** split the pre-selection hold-or-fire step into its three stages ([#1909](https://github.com/mParticle/mparticle-web-sdk/issues/1909)) ([c757cd9](https://github.com/mParticle/mparticle-web-sdk/commit/c757cd9728bd28a284de0c4f45c3fbc0cb5c0bb4))
* **rokt-kit:** use one time-window check in the arrival records ([#1903](https://github.com/mParticle/mparticle-web-sdk/issues/1903)) ([baa269b](https://github.com/mParticle/mparticle-web-sdk/commit/baa269b74160eedbf5a9d1ad02247b3ca285b429))
* **web SDK:** clarify incomplete V3 kit recovery ([#1896](https://github.com/mParticle/mparticle-web-sdk/issues/1896)) ([4a9493e](https://github.com/mParticle/mparticle-web-sdk/commit/4a9493e1abfc28e65cb526b2bb0d6cf8e923f9ba))

## [3.36.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.35.1...v3.36.0) (2026-11-20)


### Features

* **web:** combine internal privacy flags ([#1858](https://github.com/mParticle/mparticle-web-sdk/issues/1858)) ([db2ad0f](https://github.com/mParticle/mparticle-web-sdk/commit/db2ad0f591e5999d571d2e2e499ccdccbedb5feb))


### Bug Fixes

* **button-tracking:** hear clicks and submits on the window so a page script can't drop the tracker's listener ([#1884](https://github.com/mParticle/mparticle-web-sdk/issues/1884)) ([c17e343](https://github.com/mParticle/mparticle-web-sdk/commit/c17e34351a17b35587862ef1bb333b1b3ff9c3b7))


### Miscellaneous

* **button-tracking:** cover real dispatched clicks and submits end to end ([#1885](https://github.com/mParticle/mparticle-web-sdk/issues/1885)) ([8f7a1f6](https://github.com/mParticle/mparticle-web-sdk/commit/8f7a1f6da47b19d124f975e72c8221fbffe632bb))

## [3.35.1](https://github.com/mParticle/mparticle-web-sdk/compare/v3.35.0...v3.35.1) (2026-11-19)


### Bug Fixes

* **button-tracking:** hand the kit an Apple Pay pick when a confirm tap opens the sheet ([#1881](https://github.com/mParticle/mparticle-web-sdk/issues/1881)) ([d1c0c9a](https://github.com/mParticle/mparticle-web-sdk/commit/d1c0c9a73a66bfc766e42e5d87a609a2899b9296))

## [3.35.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.34.3...v3.35.0) (2026-11-19)


### Features

* **rokt:** pre-select one of several target pages per checkout ([#1878](https://github.com/mParticle/mparticle-web-sdk/issues/1878)) ([6a3474d](https://github.com/mParticle/mparticle-web-sdk/commit/6a3474d07fc76c3a02e2c02a4ec97ce4754ad2b6))


### Bug Fixes

* **rokt:** name a payment radio shoppers read no name for by its value ([#1880](https://github.com/mParticle/mparticle-web-sdk/issues/1880)) ([74eaf62](https://github.com/mParticle/mparticle-web-sdk/commit/74eaf62961c5d2e9f212471526c801b6ea1ff983))

## [3.34.3](https://github.com/mParticle/mparticle-web-sdk/compare/v3.34.2...v3.34.3) (2026-11-19)


### Bug Fixes

* **button-tracking:** read continue as guest, continue to checkout and googlepay labels ([#1869](https://github.com/mParticle/mparticle-web-sdk/issues/1869)) ([1d389b8](https://github.com/mParticle/mparticle-web-sdk/commit/1d389b89c1b5684dd0aa9e0c5657221417ba403a))
* **rokt:** read a named button's payment method from its name, not its id ([#1877](https://github.com/mParticle/mparticle-web-sdk/issues/1877)) ([9274259](https://github.com/mParticle/mparticle-web-sdk/commit/9274259c79348e83af26e5e57ff4a6131c333334))


### Miscellaneous

* **identity:** isolate the successful identify callback test ([#1875](https://github.com/mParticle/mparticle-web-sdk/issues/1875)) ([1c99283](https://github.com/mParticle/mparticle-web-sdk/commit/1c99283ee237b83e0f80e7a524320bf0fe2adbc2))

## [3.34.2](https://github.com/mParticle/mparticle-web-sdk/compare/v3.34.1...v3.34.2) (2026-11-18)


### Bug Fixes

* **rokt:** count an encrypted email as an email for pre-selection ([#1872](https://github.com/mParticle/mparticle-web-sdk/issues/1872)) ([b8fdcaa](https://github.com/mParticle/mparticle-web-sdk/commit/b8fdcaaae805df373bf117a637c1cb36a78c9d64))
* **rokt:** key an encrypted email by presence in the pre-selection dedupe ([#1874](https://github.com/mParticle/mparticle-web-sdk/issues/1874)) ([12a80b7](https://github.com/mParticle/mparticle-web-sdk/commit/12a80b70b455acd07331b2693886b598342244df))

## [3.34.1](https://github.com/mParticle/mparticle-web-sdk/compare/v3.34.0...v3.34.1) (2026-11-18)


### Bug Fixes

* **button-tracking:** keep checkout label patterns ASCII after CDN minification ([#1870](https://github.com/mParticle/mparticle-web-sdk/issues/1870)) ([6066b2b](https://github.com/mParticle/mparticle-web-sdk/commit/6066b2b6401018fbc83b1229c5a0535dc0f6848e))

## [3.34.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.33.0...v3.34.0) (2026-11-18)


### Features

* **rokt:** match a pre-selection default on the payment family it sends ([#1864](https://github.com/mParticle/mparticle-web-sdk/issues/1864)) ([46b766d](https://github.com/mParticle/mparticle-web-sdk/commit/46b766d0d6e8bd50367d41371f478999efd084b3))
* **rokt:** take a pre-selection entry's target from an attribute ([#1865](https://github.com/mParticle/mparticle-web-sdk/issues/1865)) ([f32e482](https://github.com/mParticle/mparticle-web-sdk/commit/f32e482b4fad95bee04d09cae93ed92db7ae8c1f))


### Bug Fixes

* **button-tracking:** read an orders or purchase flow as a checkout path ([#1862](https://github.com/mParticle/mparticle-web-sdk/issues/1862)) ([4a1873d](https://github.com/mParticle/mparticle-web-sdk/commit/4a1873d64ed7d5b3fbf65acb18813a7401d40715))
* **rokt:** apply explicit defaults on widened tabs ([#1867](https://github.com/mParticle/mparticle-web-sdk/issues/1867)) ([9bd4185](https://github.com/mParticle/mparticle-web-sdk/commit/9bd4185aaf6eb915c7b5525e519f2fb2d1bc8fc9))
* **rokt:** send no payment family token when the key arrives under another spelling ([#1866](https://github.com/mParticle/mparticle-web-sdk/issues/1866)) ([36679c9](https://github.com/mParticle/mparticle-web-sdk/commit/36679c9e257c4635477835e0891c5f19f251da5d))

## [3.33.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.32.3...v3.33.0) (2026-11-17)


### Features

* **button-tracking:** add Japanese payment-execution commit and add-to-cart labels ([#1834](https://github.com/mParticle/mparticle-web-sdk/issues/1834)) ([49d870c](https://github.com/mParticle/mparticle-web-sdk/commit/49d870c9595129aba2de2f75dbe3f17403d86e0e))
* **rokt:** support multiple pathnames on one pre-selection entry ([#1854](https://github.com/mParticle/mparticle-web-sdk/issues/1854)) ([150d6ee](https://github.com/mParticle/mparticle-web-sdk/commit/150d6ee2898ddade936f8c21455e5c4f0b1ff509))


### Bug Fixes

* **button-tracking:** hand the kit an Apple Pay pick before the wallet tap it starts ([#1859](https://github.com/mParticle/mparticle-web-sdk/issues/1859)) ([527bf9d](https://github.com/mParticle/mparticle-web-sdk/commit/527bf9d94bb75b0dda0614f3add41f0e8e5ee107))
* encode the MPID where it is placed in request URLs ([#1840](https://github.com/mParticle/mparticle-web-sdk/issues/1840)) ([a37f6d9](https://github.com/mParticle/mparticle-web-sdk/commit/a37f6d940026bde8694331934f8b08e5da194ba0))
* **identity:** keep the login flag through Identity.modify ([#1861](https://github.com/mParticle/mparticle-web-sdk/issues/1861)) ([8105f16](https://github.com/mParticle/mparticle-web-sdk/commit/8105f168f2102a7f4b547aab1bdc0a714ee9f364))
* **identity:** send no user attribute changes after opt out ([#1848](https://github.com/mParticle/mparticle-web-sdk/issues/1848)) ([60ccc2d](https://github.com/mParticle/mparticle-web-sdk/commit/60ccc2d0c4098a7979668e5e7e4a599c1d2ed7ee))
* **rokt:** drop the placement call when a logout fails after a modify ([#1860](https://github.com/mParticle/mparticle-web-sdk/issues/1860)) ([9b937bd](https://github.com/mParticle/mparticle-web-sdk/commit/9b937bde820b6a9136dbc5dfcf8f758b2dad79da))
* **rokt:** fire off-entry taps only on hosts the entry lists ([#1857](https://github.com/mParticle/mparticle-web-sdk/issues/1857)) ([fe61169](https://github.com/mParticle/mparticle-web-sdk/commit/fe61169eebaf046a18d3a47c7d283a7a9aabcc07))
* **rokt:** keep paypalpayerid off the user profile and the selectPlacements event ([#1838](https://github.com/mParticle/mparticle-web-sdk/issues/1838)) ([06bef0c](https://github.com/mParticle/mparticle-web-sdk/commit/06bef0c4f1709c581847d333614ca7d8474a0bca))
* **rokt:** keep waiting and event selectPlacements on same-MPID modify ([#1849](https://github.com/mParticle/mparticle-web-sdk/issues/1849)) ([33b5239](https://github.com/mParticle/mparticle-web-sdk/commit/33b52394e092db2dbd4788d8fc7a4b0aae27f122))


### Performance Improvements

* remove Array polyfills that every supported browser has ([#1827](https://github.com/mParticle/mparticle-web-sdk/issues/1827)) ([86e1740](https://github.com/mParticle/mparticle-web-sdk/commit/86e1740fa9ea321e5d47c1aeda1dbe8d6ebbe3e7))


### Miscellaneous

* **agents:** document direct-import exception for stateless utilities ([#1852](https://github.com/mParticle/mparticle-web-sdk/issues/1852)) ([9bf538e](https://github.com/mParticle/mparticle-web-sdk/commit/9bf538e0f1a3f4ec68f7d58d31117951bf9c37f4))
* call Validators directly instead of through _Helpers ([#1828](https://github.com/mParticle/mparticle-web-sdk/issues/1828)) ([df2cd3c](https://github.com/mParticle/mparticle-web-sdk/commit/df2cd3c7394a5f70deedf4fad3e26a09af3fd7ad))
* **consent:** type consent and config client on the fields they read ([#1833](https://github.com/mParticle/mparticle-web-sdk/issues/1833)) ([82b8f58](https://github.com/mParticle/mparticle-web-sdk/commit/82b8f5868721962098d0fe7f587b619945993e99))
* **instance-manager:** stub the identify send in the init tests ([#1841](https://github.com/mParticle/mparticle-web-sdk/issues/1841)) ([5806881](https://github.com/mParticle/mparticle-web-sdk/commit/58068817e7278aadc54724f989a4e19e14e712a4))
* pass workflow values through env and stop fetching unpinned packages ([#1851](https://github.com/mParticle/mparticle-web-sdk/issues/1851)) ([0712df7](https://github.com/mParticle/mparticle-web-sdk/commit/0712df7b0c25686a34f2a9cabb677f4100b52594))
* **persistence:** pin the stored cookie and local storage formats ([#1831](https://github.com/mParticle/mparticle-web-sdk/issues/1831)) ([19b81a0](https://github.com/mParticle/mparticle-web-sdk/commit/19b81a0227bd7bd8af8fe1dc8c6415a46e85f7d0))
* remove the unused batch filter functions ([#1830](https://github.com/mParticle/mparticle-web-sdk/issues/1830)) ([d894f4c](https://github.com/mParticle/mparticle-web-sdk/commit/d894f4c49c42bfcb2989088503508547900fd13f))
* **rokt:** correct the intentSelectors comment on label precedence ([#1829](https://github.com/mParticle/mparticle-web-sdk/issues/1829)) ([17cc738](https://github.com/mParticle/mparticle-web-sdk/commit/17cc738e75659b369c0bc369db96ee581ac30c83))
* **rokt:** cover a logged-out dispatch user who holds identities ([#1839](https://github.com/mParticle/mparticle-web-sdk/issues/1839)) ([9e0e68c](https://github.com/mParticle/mparticle-web-sdk/commit/9e0e68ce0b0789b430b8f2313a35392a2d0cfb28))
* **serverModel:** remove the unused V2 event and consent converters ([#1837](https://github.com/mParticle/mparticle-web-sdk/issues/1837)) ([66aaea7](https://github.com/mParticle/mparticle-web-sdk/commit/66aaea7f214f5248d4cea810781e26b10b889746))
* share one check for no functional cookies without an identifier ([#1832](https://github.com/mParticle/mparticle-web-sdk/issues/1832)) ([e4ab7ab](https://github.com/mParticle/mparticle-web-sdk/commit/e4ab7ab06058d2d4c26f0a7946642cf35273a448))
* **web SDK:** disable npm lifecycle scripts in shared release steps ([#1855](https://github.com/mParticle/mparticle-web-sdk/issues/1855)) ([79aa758](https://github.com/mParticle/mparticle-web-sdk/commit/79aa7589ade966243ef0daa91176d6542c31b8f3))
* **web SDK:** reject http(s) kit tarball dependencies and non-registry lockfile URLs ([#1836](https://github.com/mParticle/mparticle-web-sdk/issues/1836)) ([9886a6f](https://github.com/mParticle/mparticle-web-sdk/commit/9886a6fcbfd336dca99ce81e038e0fc1fe46caa3))
* **web SDK:** split V2-only release workflows ([#1856](https://github.com/mParticle/mparticle-web-sdk/issues/1856)) ([bb37a77](https://github.com/mParticle/mparticle-web-sdk/commit/bb37a77bc94a655a85af718e9421e15f3e0b34e2))
* **web-sdk:** explain V3 rollback and recovery ([#1853](https://github.com/mParticle/mparticle-web-sdk/issues/1853)) ([af89dc2](https://github.com/mParticle/mparticle-web-sdk/commit/af89dc23520ff16326b9128c91792e8a93fc9e59))

## [3.32.3](https://github.com/mParticle/mparticle-web-sdk/compare/v3.32.2...v3.32.3) (2026-11-11)


### Bug Fixes

* **build:** preserve sourcemaps and guard escaped non-ascii ([#1816](https://github.com/mParticle/mparticle-web-sdk/issues/1816)) ([51f2b6e](https://github.com/mParticle/mparticle-web-sdk/commit/51f2b6ea8ab6d5dc3bb90a6435429e34db009747))
* **deps-dev:** bump lodash-es ([#1753](https://github.com/mParticle/mparticle-web-sdk/issues/1753)) ([df53b4b](https://github.com/mParticle/mparticle-web-sdk/commit/df53b4baf27efb189dd13d0172916e397b13d946))
* **deps-dev:** bump lodash-es from 4.17.21 to 4.18.1 in /kits/facebook ([#1758](https://github.com/mParticle/mparticle-web-sdk/issues/1758)) ([2107a95](https://github.com/mParticle/mparticle-web-sdk/commit/2107a95fce196e84f88b04d5d0d1d0348bc0b754))
* **deps-dev:** bump lodash-es in /kits/mixpanel/mixpanel-2 ([#1763](https://github.com/mParticle/mparticle-web-sdk/issues/1763)) ([ea8a4bf](https://github.com/mParticle/mparticle-web-sdk/commit/ea8a4bf88fa6fed061e52caf6177f0b76dc0959b))
* **deps-dev:** bump vite from 6.4.1 to 6.4.5 in /kits/rokt ([#1675](https://github.com/mParticle/mparticle-web-sdk/issues/1675)) ([73bc8c8](https://github.com/mParticle/mparticle-web-sdk/commit/73bc8c85dcf5f8603aa6e3c2fa5ad418334329ed))
* **deps-dev:** bump vite from 6.4.4 to 6.4.5 in /kits/roktpayplus ([#1737](https://github.com/mParticle/mparticle-web-sdk/issues/1737)) ([80d159b](https://github.com/mParticle/mparticle-web-sdk/commit/80d159b040816a2765cb611921bc02762f8240d8))
* **deps:** bump @vitest/mocker, @vitest/coverage-v8 and vitest ([#1676](https://github.com/mParticle/mparticle-web-sdk/issues/1676)) ([024bb88](https://github.com/mParticle/mparticle-web-sdk/commit/024bb88819c831903c4091afcb82e7d7fe812272))
* **deps:** bump brace-expansion in /kits/doubleclick ([#1674](https://github.com/mParticle/mparticle-web-sdk/issues/1674)) ([a07ac65](https://github.com/mParticle/mparticle-web-sdk/commit/a07ac65cb5a07cc9ea4fde0586b3c6133abd5527))
* **deps:** bump fast-uri from 3.0.1 to 3.1.9 in /kits/id5/id5-1 ([#1690](https://github.com/mParticle/mparticle-web-sdk/issues/1690)) ([bac0091](https://github.com/mParticle/mparticle-web-sdk/commit/bac0091e860e7228adebba77ed84ac1804539e84))
* **deps:** bump qs and body-parser in /kits/taplytics ([#1698](https://github.com/mParticle/mparticle-web-sdk/issues/1698)) ([bdfdea8](https://github.com/mParticle/mparticle-web-sdk/commit/bdfdea8f012b5cc07e17c82314fb7e7d0bbd1a0e))
* **deps:** bump serialize-javascript and mocha in /kits/onetrust ([#1689](https://github.com/mParticle/mparticle-web-sdk/issues/1689)) ([b87b443](https://github.com/mParticle/mparticle-web-sdk/commit/b87b4439d235f58c3428829f72efa5d73a4d1c53))
* **deps:** bump the babel group across 1 directory with 20 updates ([#1779](https://github.com/mParticle/mparticle-web-sdk/issues/1779)) ([f43c529](https://github.com/mParticle/mparticle-web-sdk/commit/f43c529d357d77f213fb8848eb618a7c69ed39e4))
* **deps:** bump undici from 7.24.6 to 7.30.1 in /kits/rokt ([#1688](https://github.com/mParticle/mparticle-web-sdk/issues/1688)) ([8078426](https://github.com/mParticle/mparticle-web-sdk/commit/8078426dbe21e9e3466c8138e900aeb942723e4b))
* **leanplum:** load a pinned Leanplum SDK with Subresource Integrity ([#1792](https://github.com/mParticle/mparticle-web-sdk/issues/1792)) ([b9c7a66](https://github.com/mParticle/mparticle-web-sdk/commit/b9c7a66c4f8c380df2431ca8feadfdd8ee54b224))
* **mixpanel:** take MIXPANEL_CUSTOM_LIB_URL only when it is a string ([#1794](https://github.com/mParticle/mparticle-web-sdk/issues/1794)) ([f1a391a](https://github.com/mParticle/mparticle-web-sdk/commit/f1a391a6afaa0f245bac0a08e843bfd20c583c90))
* **optimizely:** check the Full Stack SDK with Subresource Integrity ([#1793](https://github.com/mParticle/mparticle-web-sdk/issues/1793)) ([3d6f09f](https://github.com/mParticle/mparticle-web-sdk/commit/3d6f09f984d4afc45e4d9aa102ee5c842b87aa78))
* **page-url:** find route segments in one pass ([#1796](https://github.com/mParticle/mparticle-web-sdk/issues/1796)) ([e921c07](https://github.com/mParticle/mparticle-web-sdk/commit/e921c0776711386578423b7c5c68091e0ddee13f))
* **persistence:** take the API key from init alone, never from storage ([#1795](https://github.com/mParticle/mparticle-web-sdk/issues/1795)) ([844fe3c](https://github.com/mParticle/mparticle-web-sdk/commit/844fe3c10bd3a92a9d3ad76019e0d0cde76b2b5e))
* **rokt:** wait for the start-up identify when selectPlacements has no MPID ([#1822](https://github.com/mParticle/mparticle-web-sdk/issues/1822)) ([5244fec](https://github.com/mParticle/mparticle-web-sdk/commit/5244fec70373c703ca8e56002bc307adebb1a024))
* **snippet:** force utf-8 for injected sdk scripts ([#1820](https://github.com/mParticle/mparticle-web-sdk/issues/1820)) ([f3d03ce](https://github.com/mParticle/mparticle-web-sdk/commit/f3d03ce36a9ee9290bd48b657e555d0a908f75f4))
* **web SDK:** ignore stale config responses after re-init ([#1817](https://github.com/mParticle/mparticle-web-sdk/issues/1817)) ([141f5e2](https://github.com/mParticle/mparticle-web-sdk/commit/141f5e22998d58f5f501d8d1b32619d5d7af3402))


### Miscellaneous

* call generateUniqueId directly ([#1818](https://github.com/mParticle/mparticle-web-sdk/issues/1818)) ([d335189](https://github.com/mParticle/mparticle-web-sdk/commit/d335189605cbefa057da885bd7620f749c00c06b))
* **check:** enforce ascii-only core bundles in v3 candidate ([#1813](https://github.com/mParticle/mparticle-web-sdk/issues/1813)) ([c34665f](https://github.com/mParticle/mparticle-web-sdk/commit/c34665f9520e11375f5e1ea54c599ce2150139f4))
* **deps:** bump actions/download-artifact from 7 to 8 ([#1798](https://github.com/mParticle/mparticle-web-sdk/issues/1798)) ([a5645cb](https://github.com/mParticle/mparticle-web-sdk/commit/a5645cbda7a742ec15b9e9542b14bfb5b33344ff))
* **deps:** bump actions/setup-java from 5 to 6 ([#1801](https://github.com/mParticle/mparticle-web-sdk/issues/1801)) ([700c8c7](https://github.com/mParticle/mparticle-web-sdk/commit/700c8c7032dbb5f709476c47cc55f416d7388e89))
* **deps:** bump actions/setup-node from 6 to 7 ([#1800](https://github.com/mParticle/mparticle-web-sdk/issues/1800)) ([5f32ea7](https://github.com/mParticle/mparticle-web-sdk/commit/5f32ea7e996ebc3fcc757d3a79503eb3aa015d0c))
* **deps:** bump actions/upload-artifact from 6.0.0 to 7.0.2 ([#1799](https://github.com/mParticle/mparticle-web-sdk/issues/1799)) ([27cfb1a](https://github.com/mParticle/mparticle-web-sdk/commit/27cfb1a69c35a1b0d6cf29c98c26aaa6aae4e2f6))
* **deps:** bump codecov/codecov-action from 7.0.0 to 7.1.1 ([#1802](https://github.com/mParticle/mparticle-web-sdk/issues/1802)) ([8e4b4c9](https://github.com/mParticle/mparticle-web-sdk/commit/8e4b4c95f3c45507749c235dd81723e50803d8db))
* **dist-guard:** skip dist folders inside kit node_modules ([#1825](https://github.com/mParticle/mparticle-web-sdk/issues/1825)) ([f890296](https://github.com/mParticle/mparticle-web-sdk/commit/f890296f40ccc7ee504b10591275af7f4c9e19a6))
* **forwarder-utils:** add unit tests for the forwarding filter functions ([#1814](https://github.com/mParticle/mparticle-web-sdk/issues/1814)) ([db98c08](https://github.com/mParticle/mparticle-web-sdk/commit/db98c081064e19ad68aad1959f9e8a1acc054322))
* remove nine duplicate test cases ([#1815](https://github.com/mParticle/mparticle-web-sdk/issues/1815)) ([9c3c73c](https://github.com/mParticle/mparticle-web-sdk/commit/9c3c73c80be3175907a4c4e4b341996cf5b71f00))
* **uploaders:** add unit tests for the uploaders and forwarding stats uploader ([#1819](https://github.com/mParticle/mparticle-web-sdk/issues/1819)) ([4638852](https://github.com/mParticle/mparticle-web-sdk/commit/46388520d0abda796c2fd8ac7c9f2ab8524ae757))
* **web SDK:** add shared CI-only local Karma browser timeouts across kits ([#1826](https://github.com/mParticle/mparticle-web-sdk/issues/1826)) ([3a8d902](https://github.com/mParticle/mparticle-web-sdk/commit/3a8d902d4f92822432f4035d60fd6a7c0f484b93))
* **web SDK:** bound Required checks to 5m and pin trigger and needs ([#1810](https://github.com/mParticle/mparticle-web-sdk/issues/1810)) ([b84312b](https://github.com/mParticle/mparticle-web-sdk/commit/b84312b8f56f4a0ac4fafb61bdda7bed705010f8))
* **web SDK:** exclude relative paths in git-dependency regex check ([#1811](https://github.com/mParticle/mparticle-web-sdk/issues/1811)) ([324a7cc](https://github.com/mParticle/mparticle-web-sdk/commit/324a7cc9518603b136bf06ae4cbe255e8baed37e))
* **web SDK:** gate advance-staging, guard upload, audit recovery, and wire release-tag ([#1807](https://github.com/mParticle/mparticle-web-sdk/issues/1807)) ([c25d587](https://github.com/mParticle/mparticle-web-sdk/commit/c25d58798b2784d2da018cc30486d1bc67af9c60))
* **web SDK:** harden Android bridge tests with KVM and pinned versions ([#1812](https://github.com/mParticle/mparticle-web-sdk/issues/1812)) ([4991720](https://github.com/mParticle/mparticle-web-sdk/commit/499172063c1cd331c0e190288d56c9f6e5faa391))
* **web-sdk:** auto-dispatch V3 Step 1 and gate publishing ([#1821](https://github.com/mParticle/mparticle-web-sdk/issues/1821)) ([2baa393](https://github.com/mParticle/mparticle-web-sdk/commit/2baa3936c38b96bc1c8a26ade6e10b45b26cca73))
* **web-sdk:** remove v3-release-publish Environment gate from V3 Step 1 ([#1823](https://github.com/mParticle/mparticle-web-sdk/issues/1823)) ([9b1cc92](https://github.com/mParticle/mparticle-web-sdk/commit/9b1cc92c35e4bc6035ddba3d42bf2a962f3f1282))

## [3.32.2](https://github.com/mParticle/mparticle-web-sdk/compare/v3.32.1...v3.32.2) (2026-11-10)


### Bug Fixes

* keep payment picks across checkouts and stamp auto clicks with their click time ([#1808](https://github.com/mParticle/mparticle-web-sdk/issues/1808)) ([cccd4b0](https://github.com/mParticle/mparticle-web-sdk/commit/cccd4b0075d975d1f9243b6e35081f04f330ef82))
* **web SDK:** trap SIGHUP, guard inherited PID, and bound stop poll ([#1804](https://github.com/mParticle/mparticle-web-sdk/issues/1804)) ([d649d51](https://github.com/mParticle/mparticle-web-sdk/commit/d649d513c752c47e793d6a5386ff8a0545d4ceb5))


### Miscellaneous

* **web SDK:** add always-run Required checks aggregator job ([#1803](https://github.com/mParticle/mparticle-web-sdk/issues/1803)) ([921a615](https://github.com/mParticle/mparticle-web-sdk/commit/921a615b554973de3787a142a3473f79bdff841b))
* **web SDK:** kill each kit step's process group on cancellation ([#1789](https://github.com/mParticle/mparticle-web-sdk/issues/1789)) ([bca96c5](https://github.com/mParticle/mparticle-web-sdk/commit/bca96c512e7062b8260d1f5e55267ee513fc4be7))
* **web SDK:** pin BrowserStack actions and add github-actions Dependabot entry ([#1797](https://github.com/mParticle/mparticle-web-sdk/issues/1797)) ([6afd452](https://github.com/mParticle/mparticle-web-sdk/commit/6afd45214dd5e20a7bd811751f084db3a6516b04))
* **web SDK:** remove the V3 Step 1 kit audit job ([#1791](https://github.com/mParticle/mparticle-web-sdk/issues/1791)) ([57698df](https://github.com/mParticle/mparticle-web-sdk/commit/57698dfd592cc6d1ef6baf318b176f72807162f4))
* **web SDK:** set 15-minute timeout on kit test jobs ([#1806](https://github.com/mParticle/mparticle-web-sdk/issues/1806)) ([f081ab3](https://github.com/mParticle/mparticle-web-sdk/commit/f081ab31517adb001c3a3ccb10c691173abfeb53))

## [3.32.1](https://github.com/mParticle/mparticle-web-sdk/compare/v3.32.0...v3.32.1) (2026-11-09)


### Bug Fixes

* **rokt:** keep reading the form email after a name field is re-edited without a change ([#1785](https://github.com/mParticle/mparticle-web-sdk/issues/1785)) ([8ac0095](https://github.com/mParticle/mparticle-web-sdk/commit/8ac0095608890524dcb58a56f68620bc9af713f6))
* **web-sdk:** stage v3-staging before upload and allow tag recovery ([#1788](https://github.com/mParticle/mparticle-web-sdk/issues/1788)) ([cc23936](https://github.com/mParticle/mparticle-web-sdk/commit/cc23936b230fd24b3944426deae4c6205a20ff97))


### Miscellaneous

* **web SDK:** build the V3 release kits six at a time ([#1787](https://github.com/mParticle/mparticle-web-sdk/issues/1787)) ([acd4a91](https://github.com/mParticle/mparticle-web-sdk/commit/acd4a91560e2fea11eaebd6b0d91fb79b1475207))

## [3.32.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.31.0...v3.32.0) (2026-11-09)


### Features

* **rokt:** let a pre-selection default fill from the payment method the shopper picked ([#1780](https://github.com/mParticle/mparticle-web-sdk/issues/1780)) ([#1782](https://github.com/mParticle/mparticle-web-sdk/issues/1782)) ([41f4796](https://github.com/mParticle/mparticle-web-sdk/commit/41f4796153256e6a97fc5627a583e463d21b2735))


### Miscellaneous

* set Release Please manifest to 3.31.0 ([#1781](https://github.com/mParticle/mparticle-web-sdk/issues/1781)) ([fab4837](https://github.com/mParticle/mparticle-web-sdk/commit/fab4837af073443a3a31398df132e1028890fbad))
* **web SDK:** start every V3 Step 1 test job at once ([#1784](https://github.com/mParticle/mparticle-web-sdk/issues/1784)) ([f43a2f2](https://github.com/mParticle/mparticle-web-sdk/commit/f43a2f23de0e53d987277b719cc96b83d48f1f9c))

## [3.31.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.30.0...v3.31.0) (2026-11-09)


### Bug Fixes

* **button-tracking:** count a bare Japanese purchase-procedure button as a checkout step ([#1765](https://github.com/mParticle/mparticle-web-sdk/issues/1765)) ([88c189d](https://github.com/mParticle/mparticle-web-sdk/commit/88c189dfde1fc9b89a15642ea460fc3035433770))
* **button-tracking:** keep a confirm label a commit when a checkout-step selector matches ([#1777](https://github.com/mParticle/mparticle-web-sdk/issues/1777)) ([f39b38b](https://github.com/mParticle/mparticle-web-sdk/commit/f39b38bd3a460895744808be54a393da93598d43))
* **kits:** load the AdWords, Inspectlet and SimpleReach scripts over https ([#1733](https://github.com/mParticle/mparticle-web-sdk/issues/1733)) ([22a636a](https://github.com/mParticle/mparticle-web-sdk/commit/22a636af7682637ce988b689f725f2f28a26eefd))
* **rokt:** drop a waiting selectPlacements call when its logged-in user changes ([#1766](https://github.com/mParticle/mparticle-web-sdk/issues/1766)) ([09f81d4](https://github.com/mParticle/mparticle-web-sdk/commit/09f81d4b3ca29a1f36c31e7038cdd694e66dfa56))
* **rokt:** read form email only once committed, and require two-letter TLD ([#1778](https://github.com/mParticle/mparticle-web-sdk/issues/1778)) ([ccdc985](https://github.com/mParticle/mparticle-web-sdk/commit/ccdc985f4afcf925846ea69459210bb4748c4b8e))
* **rokt:** skip the cart page view on another entry's route ([#1770](https://github.com/mParticle/mparticle-web-sdk/issues/1770)) ([9d21fe2](https://github.com/mParticle/mparticle-web-sdk/commit/9d21fe253bf81ff9c0402d9515406852533eb313))
* **rokt:** skip the selectPlacements event if its user changed before resolving ([#1776](https://github.com/mParticle/mparticle-web-sdk/issues/1776)) ([73a29a4](https://github.com/mParticle/mparticle-web-sdk/commit/73a29a44f3c97aea8a68c297926e6252cc2f8720))


### Features

* **button-tracking:** let the Rokt kit name confirm and checkout-step buttons by CSS selector ([#1769](https://github.com/mParticle/mparticle-web-sdk/issues/1769)) ([f8440c0](https://github.com/mParticle/mparticle-web-sdk/commit/f8440c03048c6a7477225ba3db43fa83dc693f9e))
* **rokt:** stop selectPlacements waiting for an identity request in flight ([#1709](https://github.com/mParticle/mparticle-web-sdk/issues/1709)) ([4685bf5](https://github.com/mParticle/mparticle-web-sdk/commit/4685bf5f53235c92913f8de3e2a57c63ab2cbffc))

## [3.30.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.29.1...v3.30.0) (2026-11-05)


### Features

* **mparticle-web-sdk:** V3 release-gate Option A workflow_run gate and tag verify (P1-a) ([#1747](https://github.com/mParticle/mparticle-web-sdk/issues/1747)) ([e577956](https://github.com/mParticle/mparticle-web-sdk/commit/e5779566d5a00518bf99039f5835fb3a816064aa))

## [3.29.1](https://github.com/mParticle/mparticle-web-sdk/compare/v3.29.0...v3.29.1) (2026-11-05)


### Bug Fixes

* **button-tracking:** count a hidden option shown by its label ([#1756](https://github.com/mParticle/mparticle-web-sdk/issues/1756)) ([2a369b7](https://github.com/mParticle/mparticle-web-sdk/commit/2a369b7048b56fb14dbef6505a8264fc0e38a51b))
* **button-tracking:** count unnamed option rows only in the group holding them ([#1755](https://github.com/mParticle/mparticle-web-sdk/issues/1755)) ([861f341](https://github.com/mParticle/mparticle-web-sdk/commit/861f34183c53ebe53c471b412fe7437e0fd4a8a9))
* **button-tracking:** name the group of unnamed checkboxes in option rows ([#1750](https://github.com/mParticle/mparticle-web-sdk/issues/1750)) ([5b0088a](https://github.com/mParticle/mparticle-web-sdk/commit/5b0088aafc458043e12970420ee3dda1e70ad32f))
* **button-tracking:** name unnamed option rows only in a question group ([#1752](https://github.com/mParticle/mparticle-web-sdk/issues/1752)) ([6c9f6e6](https://github.com/mParticle/mparticle-web-sdk/commit/6c9f6e62f346f28a231860852bd1d53cdb0c36ab))
* **button-tracking:** read a picker's name without a React id ([#1757](https://github.com/mParticle/mparticle-web-sdk/issues/1757)) ([74a3b18](https://github.com/mParticle/mparticle-web-sdk/commit/74a3b184da12a8c37d77cd621ffc3afdf6d2d49f))
* **button-tracking:** read the form around a role control ([#1751](https://github.com/mParticle/mparticle-web-sdk/issues/1751)) ([2d3e118](https://github.com/mParticle/mparticle-web-sdk/commit/2d3e118cd508c7d62a3ca0c085ff42a11db2796f))
* **button-tracking:** skip only link clicks when the Rokt kit does not receive them ([#1745](https://github.com/mParticle/mparticle-web-sdk/issues/1745)) ([3c94d41](https://github.com/mParticle/mparticle-web-sdk/commit/3c94d41d4665b195827c12b9b9197e0b2938e48c))

## [3.29.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.28.0...v3.29.0) (2026-11-02)


### Bug Fixes

* **button-tracking:** name icon buttons and accordion option rows ([#1742](https://github.com/mParticle/mparticle-web-sdk/issues/1742)) ([d27e546](https://github.com/mParticle/mparticle-web-sdk/commit/d27e5463464d6b44c26530c66ed15037cf52d87e))


### Features

* read the checked payment radio on a confirm or checkout-step click ([#1740](https://github.com/mParticle/mparticle-web-sdk/issues/1740)) ([a541f7a](https://github.com/mParticle/mparticle-web-sdk/commit/a541f7ae67616126639175e961079e5df736a4d5))
* **rokt:** log placement response clicks as auto button clicks ([#1743](https://github.com/mParticle/mparticle-web-sdk/issues/1743)) ([16eeeb1](https://github.com/mParticle/mparticle-web-sdk/commit/16eeeb163dca00df4a05556654e224cd58194301))

## [3.28.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.27.0...v3.28.0) (2026-10-30)


### Bug Fixes

* **button-tracking:** hide only the token in a named path segment, and keep account pages under u ([#1734](https://github.com/mParticle/mparticle-web-sdk/issues/1734)) ([222a548](https://github.com/mParticle/mparticle-web-sdk/commit/222a54821bf1aacfbab6b805264fa1d80b026fa5))
* keep exit upload batches the browser refuses to send ([#1736](https://github.com/mParticle/mparticle-web-sdk/issues/1736)) ([aa6eea5](https://github.com/mParticle/mparticle-web-sdk/commit/aa6eea580380793a9e9c63ae99dcd3a7e1ff684b))
* keep the page title out of the auto page view log line ([#1725](https://github.com/mParticle/mparticle-web-sdk/issues/1725)) ([0133361](https://github.com/mParticle/mparticle-web-sdk/commit/013336186c4159dcf597bc98ac77932d5af1a4ca))
* send auto click events with the batch instead of uploading each at once ([#1735](https://github.com/mParticle/mparticle-web-sdk/issues/1735)) ([12dcaf3](https://github.com/mParticle/mparticle-web-sdk/commit/12dcaf3472ef0e0189bd708fc210a36917aaac38)), closes [#1642](https://github.com/mParticle/mparticle-web-sdk/issues/1642)


### Features

* read save and continue as a checkout step on checkout routes ([#1729](https://github.com/mParticle/mparticle-web-sdk/issues/1729)) ([08683ce](https://github.com/mParticle/mparticle-web-sdk/commit/08683ce2b4e4342b2251ddd4598ddbc4678ad312))
* **rokt:** let a pre-selection default name groups of values that count as a match ([#1728](https://github.com/mParticle/mparticle-web-sdk/issues/1728)) ([59c920a](https://github.com/mParticle/mparticle-web-sdk/commit/59c920afb80d974a1b0cac5ce86c3bddbe18b3ed))

## [3.27.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.26.1...v3.27.0) (2026-10-29)


### Bug Fixes

* **button-tracking:** hide shopper tokens and order ids in the logged page path ([#1705](https://github.com/mParticle/mparticle-web-sdk/issues/1705)) ([90c04a3](https://github.com/mParticle/mparticle-web-sdk/commit/90c04a3d57fa4781e8e43d38f67d85091aeb8dce))
* **button-tracking:** name a picker's question when its input name ends in a product number ([#1701](https://github.com/mParticle/mparticle-web-sdk/issues/1701)) ([9a47e0f](https://github.com/mParticle/mparticle-web-sdk/commit/9a47e0f59cb8a9066416032f0f87832c23a86417))
* hide shopper tokens and order ids in page URLs and page view paths ([#1708](https://github.com/mParticle/mparticle-web-sdk/issues/1708)) ([d20223f](https://github.com/mParticle/mparticle-web-sdk/commit/d20223f24fb7f209a3baa422871b0aadd0174ae3))
* **rokt:** count the default marker in the pre-selection dedupe ([#1726](https://github.com/mParticle/mparticle-web-sdk/issues/1726)) ([413bf5e](https://github.com/mParticle/mparticle-web-sdk/commit/413bf5e24053b4a84f136f73e50cb1f91c74413c))


### Features

* **button-tracking:** log role controls, deeper clicks and long-named cards ([#1702](https://github.com/mParticle/mparticle-web-sdk/issues/1702)) ([27ba36e](https://github.com/mParticle/mparticle-web-sdk/commit/27ba36e7ae9b92ad53b2c746fb148a5b9becd6a5))
* **button-tracking:** send the destination path of internal link clicks ([#1700](https://github.com/mParticle/mparticle-web-sdk/issues/1700)) ([b5d964f](https://github.com/mParticle/mparticle-web-sdk/commit/b5d964f0fede3a215200de5fc2410066cd3737e8))
* count Register as the confirm click on checkout routes ([#1697](https://github.com/mParticle/mparticle-web-sdk/issues/1697)) ([2d8bfab](https://github.com/mParticle/mparticle-web-sdk/commit/2d8bfab35c577d1c36d3b12e058cd7b31da8bd51))
* **rokt:** name the keys a pre-selection call filled from its defaults ([#1707](https://github.com/mParticle/mparticle-web-sdk/issues/1707)) ([f1003cd](https://github.com/mParticle/mparticle-web-sdk/commit/f1003cd8669181087c70ce1cd9650ede231d70ec))
* **rokt:** skip a pre-selection call when the shopper's own value is one the entry never serves ([#1704](https://github.com/mParticle/mparticle-web-sdk/issues/1704)) ([00a48cf](https://github.com/mParticle/mparticle-web-sdk/commit/00a48cf18797f900d087af0211360c0e3b18cac0))
* **rokt:** stop cart page views firing on the target page or again for a cart that already reached it ([#1706](https://github.com/mParticle/mparticle-web-sdk/issues/1706)) ([356ab5a](https://github.com/mParticle/mparticle-web-sdk/commit/356ab5abe2f7fd81520cbc41aefb025e70fdfad1)), closes [#payment](https://github.com/mParticle/mparticle-web-sdk/issues/payment)

## [3.26.1](https://github.com/mParticle/mparticle-web-sdk/compare/v3.26.0...v3.26.1) (2026-10-28)


### Bug Fixes

* **rokt:** compare a defaulted pre-selection key strictly on arrival ([#1699](https://github.com/mParticle/mparticle-web-sdk/issues/1699)) ([92d7539](https://github.com/mParticle/mparticle-web-sdk/commit/92d7539d7a97a58996d902dff9d01af7b37fdebc))

## [3.26.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.25.0...v3.26.0) (2026-10-27)


### Features

* **rokt:** add pre-selection attribute defaults that fill only what the page left empty ([#1694](https://github.com/mParticle/mparticle-web-sdk/issues/1694)) ([202e03a](https://github.com/mParticle/mparticle-web-sdk/commit/202e03a25ece8e02c8b306e1328cec00053b3fa4))
* **rokt:** let a pre-selection entry take a checkout-step click as its confirm click ([#1695](https://github.com/mParticle/mparticle-web-sdk/issues/1695)) ([cbfa338](https://github.com/mParticle/mparticle-web-sdk/commit/cbfa338177686715705b42092f8ea1c0dbc6a260))
* **rokt:** let an add-to-cart click open the cart page view ([#1691](https://github.com/mParticle/mparticle-web-sdk/issues/1691)) ([a269376](https://github.com/mParticle/mparticle-web-sdk/commit/a269376652f5132c1e7746374d0d6184ef40b21d))
* **rokt:** replace pre-selection attribute overrides with defaults the shopper's own value wins over ([#1692](https://github.com/mParticle/mparticle-web-sdk/issues/1692)) ([68291e5](https://github.com/mParticle/mparticle-web-sdk/commit/68291e510b6be836164a7c2cb32f0082a13e374d)), closes [#1693](https://github.com/mParticle/mparticle-web-sdk/issues/1693)


### Performance Improvements

* **release:** upload V3 candidate files concurrently ([#1696](https://github.com/mParticle/mparticle-web-sdk/issues/1696)) ([320a6d3](https://github.com/mParticle/mparticle-web-sdk/commit/320a6d3491f1889c62512124890e98a51c6e6818))

## [3.25.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.24.0...v3.25.0) (2026-10-26)


### Bug Fixes

* count taps on PayPal JS SDK button frames as wallet taps ([#1681](https://github.com/mParticle/mparticle-web-sdk/issues/1681)) ([88ec826](https://github.com/mParticle/mparticle-web-sdk/commit/88ec826886fcd50dfecdad1f10f693ae4c99dd64))
* **rokt:** drop a supplied mparticle_device_id under noDeviceId ([#1686](https://github.com/mParticle/mparticle-web-sdk/issues/1686)) ([9fb4a98](https://github.com/mParticle/mparticle-web-sdk/commit/9fb4a98598de08cc32736b1237f48a173bb59edb))
* **rokt:** omit mparticle_device_id from placement calls under noDeviceId ([#1679](https://github.com/mParticle/mparticle-web-sdk/issues/1679)) ([5ab1482](https://github.com/mParticle/mparticle-web-sdk/commit/5ab1482d0034ecc0193b4f96ddbde881010a54cd))
* **rokt:** skip the Rokt cookie sync under doNotShareOrSell or Global Privacy Control ([#1677](https://github.com/mParticle/mparticle-web-sdk/issues/1677)) ([6a8e603](https://github.com/mParticle/mparticle-web-sdk/commit/6a8e6037b76eb16084ba193ac0a26f6b77c99d19))
* **rokt:** stop auto click events under targeting and sharing opt-outs ([#1687](https://github.com/mParticle/mparticle-web-sdk/issues/1687)) ([5fb8153](https://github.com/mParticle/mparticle-web-sdk/commit/5fb8153ee0cf500cfd044096f941b552409b112c))


### Features

* log clicks on links that leave the page as Auto Link Click ([#1678](https://github.com/mParticle/mparticle-web-sdk/issues/1678)) ([690ac4b](https://github.com/mParticle/mparticle-web-sdk/commit/690ac4b021e22ade792b029e7430f02635eb4a44))
* **rokt-kit:** add identity capture attribute guardrails ([#1499](https://github.com/mParticle/mparticle-web-sdk/issues/1499)) ([bd95cc9](https://github.com/mParticle/mparticle-web-sdk/commit/bd95cc94d54002a6e16990f10b814b95d8ddb60b))
* **rokt-kit:** tighten lead-capture payload to body contract ([#1502](https://github.com/mParticle/mparticle-web-sdk/issues/1502)) ([2e30c71](https://github.com/mParticle/mparticle-web-sdk/commit/2e30c7129edeb59f2fd1e88a135509f18dbd0558))
* **rokt:** fire a cart entry on page views while the shopper's cart holds items ([#1684](https://github.com/mParticle/mparticle-web-sdk/issues/1684)) ([c0e32e6](https://github.com/mParticle/mparticle-web-sdk/commit/c0e32e62ed92a485a558308f779de2f1b80bd907))
* **rokt:** fire a guest's wallet tap once the guest is identified ([#1682](https://github.com/mParticle/mparticle-web-sdk/issues/1682)) ([c430645](https://github.com/mParticle/mparticle-web-sdk/commit/c430645edbc15ee3cac37068484eb7999e13fd76))
* **rokt:** hand the kit the payment method picked with a radio or a payment frame ([#1685](https://github.com/mParticle/mparticle-web-sdk/issues/1685)) ([b27884b](https://github.com/mParticle/mparticle-web-sdk/commit/b27884bb43a2b26416cd34825c5df064a91ec9ba))
* **rokt:** say why a pre-selection missed the shopper's email ([#1683](https://github.com/mParticle/mparticle-web-sdk/issues/1683)) ([25db476](https://github.com/mParticle/mparticle-web-sdk/commit/25db4760e3835bf5af7968f96a19ae7626470e6c))

## [3.24.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.23.0...v3.24.0) (2026-10-22)


### Bug Fixes

* **deps:** bump @babel/runtime from 7.23.2 to 8.0.7 ([#1593](https://github.com/mParticle/mparticle-web-sdk/issues/1593)) ([909cb7b](https://github.com/mParticle/mparticle-web-sdk/commit/909cb7bf8b4b6d1fe472b31676b17760eb304ed6))
* **deps:** move @babel/runtime to 7.29.10 instead of 8 ([#1664](https://github.com/mParticle/mparticle-web-sdk/issues/1664)) ([68ee0be](https://github.com/mParticle/mparticle-web-sdk/commit/68ee0beb137f1023153c31a04e8db74d99170de8))
* keep hidden text out of auto button click labels ([#1659](https://github.com/mParticle/mparticle-web-sdk/issues/1659)) ([36d0d3e](https://github.com/mParticle/mparticle-web-sdk/commit/36d0d3e86403922f3c8f0cd1154d7835eb09e1eb))
* **rokt:** keep commit and wallet taps from firing a cart pre-selection entry ([#1671](https://github.com/mParticle/mparticle-web-sdk/issues/1671)) ([55c881e](https://github.com/mParticle/mparticle-web-sdk/commit/55c881e4e3b1fde12c48d8b71914f708da6bde21))
* **rokt:** keep the query off the kit's page history ([#1662](https://github.com/mParticle/mparticle-web-sdk/issues/1662)) ([17fef42](https://github.com/mParticle/mparticle-web-sdk/commit/17fef429e067edad2624fb0a1150d221f377038c))
* **rokt:** send checkout intent to the Rokt kit only when its connection receives auto button clicks ([#1658](https://github.com/mParticle/mparticle-web-sdk/issues/1658)) ([b19394a](https://github.com/mParticle/mparticle-web-sdk/commit/b19394a40485852960efc44122a3f5819033c65a))
* **rokt:** take the page title and utm params only from the forwarded page view ([#1661](https://github.com/mParticle/mparticle-web-sdk/issues/1661)) ([f30a832](https://github.com/mParticle/mparticle-web-sdk/commit/f30a832da70d05c453f1646dfb0bb6cb4ae13834))
* send no label text with checkbox and radio clicks ([#1660](https://github.com/mParticle/mparticle-web-sdk/issues/1660)) ([80e3f91](https://github.com/mParticle/mparticle-web-sdk/commit/80e3f91c5be43ccf8c4dc83831510b6005fa1ff5))


### Features

* **apv:** let the Web input configure additional page view query params ([#1475](https://github.com/mParticle/mparticle-web-sdk/issues/1475)) ([9380e3c](https://github.com/mParticle/mparticle-web-sdk/commit/9380e3c075831f5f9f4e6f345279347a9a7d6d4c)), closes [#1476](https://github.com/mParticle/mparticle-web-sdk/issues/1476)
* count an Apple Pay session the page begins as a wallet tap ([#1667](https://github.com/mParticle/mparticle-web-sdk/issues/1667)) ([d4dd038](https://github.com/mParticle/mparticle-web-sdk/commit/d4dd0381fb6406497ce698dd4033172061443cde))
* count wallet buttons that pages draw themselves as checkout intent ([#1663](https://github.com/mParticle/mparticle-web-sdk/issues/1663)) ([beb9096](https://github.com/mParticle/mparticle-web-sdk/commit/beb9096aed57109ee5561ed408ff1cf8d65f53d3))
* fire pre-selection on cart clicks for entries that opt in ([#1668](https://github.com/mParticle/mparticle-web-sdk/issues/1668)) ([12418ad](https://github.com/mParticle/mparticle-web-sdk/commit/12418ad489265a978d421f0dbc2fbc0f02918712))
* **rokt:** shadow-check the shopper's payment pick against the target page ([#1666](https://github.com/mParticle/mparticle-web-sdk/issues/1666)) ([6ffa0d9](https://github.com/mParticle/mparticle-web-sdk/commit/6ffa0d973138091a1e1f634b0088ff8393205446))


### BREAKING CHANGES

* **apv:** automatic page views no longer carry the parameters
listed above as attributes unless an input configures them.

Co-authored-by: Claude Opus 5.5 <noreply@anthropic.com>

* refactor(apv): read additional page view query params from a config setting

Move autoLogPageViewQueryParams out of the feature flags. It is now a
top-level setting string on the SDK config, parsed by the store when it
is created and again in processConfig, and kept on SDKConfig.

getFeatureFlag keeps its original return type, so its declaration no
longer changes.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>

## [3.23.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.22.0...v3.23.0) (2026-10-20)


### Bug Fixes

* **rokt:** keep page history off placement calls under do-not-share-or-sell or GPC ([#1648](https://github.com/mParticle/mparticle-web-sdk/issues/1648)) ([5d7de0a](https://github.com/mParticle/mparticle-web-sdk/commit/5d7de0a00e8bc7cf237102508cfdbf39353b3753))
* **rokt:** require identityKeys on a pre-selection entry with widened keys ([#1632](https://github.com/mParticle/mparticle-web-sdk/issues/1632)) ([3b8c021](https://github.com/mParticle/mparticle-web-sdk/commit/3b8c02124a9382a939cd7beecde07fb9c5724439))
* send Rokt placement calls only the identities the connection allows ([#1649](https://github.com/mParticle/mparticle-web-sdk/issues/1649)) ([0b5a46a](https://github.com/mParticle/mparticle-web-sdk/commit/0b5a46a1710e1f6f9f86c6d60fc5a7ae72be5a96))


### Features

* **apv:** keep Salesforce Commerce dwvar_ variant params on auto page views ([#1646](https://github.com/mParticle/mparticle-web-sdk/issues/1646)) ([b0313c2](https://github.com/mParticle/mparticle-web-sdk/commit/b0313c29971924df9c1c133fc46fdf0a5fd3c4c7))
* clean every page URL with one shared rule in core and kits ([#1647](https://github.com/mParticle/mparticle-web-sdk/issues/1647)) ([83c12ab](https://github.com/mParticle/mparticle-web-sdk/commit/83c12abdb95caf1c9d0184b83162d5b3bcea0ef7))
* **rokt:** fire a logged-in shopper's express tap before checkout ([#1639](https://github.com/mParticle/mparticle-web-sdk/issues/1639)) ([39e6e92](https://github.com/mParticle/mparticle-web-sdk/commit/39e6e92dae176e63e4806813c43bcb44a3d925f8))

## [3.22.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.21.0...v3.22.0) (2026-10-19)


### Bug Fixes

* keep offline batches a concurrent upload stored ([#1641](https://github.com/mParticle/mparticle-web-sdk/issues/1641)) ([1d4a767](https://github.com/mParticle/mparticle-web-sdk/commit/1d4a767c9c47862817899c97beceaf0863ef165e))
* **rokt:** skip every pre-selection call under do-not-share-or-sell or GPC ([#1644](https://github.com/mParticle/mparticle-web-sdk/issues/1644)) ([8259cc4](https://github.com/mParticle/mparticle-web-sdk/commit/8259cc41fac22771982e543707cb978067f8d320))
* send event batch uploads without keepalive ([#1642](https://github.com/mParticle/mparticle-web-sdk/issues/1642)) ([f8f87ea](https://github.com/mParticle/mparticle-web-sdk/commit/f8f87eaf3fb4655431ac4f262f90599dc82a4062))


### Features

* **apv:** allow s, oq and colour/size query params on auto page views ([#1643](https://github.com/mParticle/mparticle-web-sdk/issues/1643)) ([2049f4c](https://github.com/mParticle/mparticle-web-sdk/commit/2049f4c7044a5abfb8b3c91475f51979465e3766))
* log checkbox and radio clicks in auto button tracking ([#1645](https://github.com/mParticle/mparticle-web-sdk/issues/1645)) ([616f5d0](https://github.com/mParticle/mparticle-web-sdk/commit/616f5d081bd9d8c74ef27c64cbec53ed026848f7))
* **rokt:** say why a tab reached the target page without seeing the trigger ([#1630](https://github.com/mParticle/mparticle-web-sdk/issues/1630)) ([c531aad](https://github.com/mParticle/mparticle-web-sdk/commit/c531aadeaaabdd9a275cca2c5f3f89b707afce53))
* upload auto button clicks right away and fire Rokt pre-selection on the confirm click ([#1635](https://github.com/mParticle/mparticle-web-sdk/issues/1635)) ([fd47090](https://github.com/mParticle/mparticle-web-sdk/commit/fd47090244eb38ef071eb9f849d222ff83df153a)), closes [#1636](https://github.com/mParticle/mparticle-web-sdk/issues/1636) [#1637](https://github.com/mParticle/mparticle-web-sdk/issues/1637) [#1638](https://github.com/mParticle/mparticle-web-sdk/issues/1638)

## [3.21.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.20.0...v3.21.0) (2026-10-16)


### Bug Fixes

* **release:** decide kit publishes npm reports as failed by what npm holds ([#1620](https://github.com/mParticle/mparticle-web-sdk/issues/1620)) ([b181ef6](https://github.com/mParticle/mparticle-web-sdk/commit/b181ef6e10a37c8ce760c9c3924ed33c6e089e36))


### Features

* log link clicks in auto button tracking ([#1629](https://github.com/mParticle/mparticle-web-sdk/issues/1629)) ([a5b22f9](https://github.com/mParticle/mparticle-web-sdk/commit/a5b22f9a8dc4e53eda203773d38c3deccd119760))
* log only the link clicks page views can't see, with a link type ([#1631](https://github.com/mParticle/mparticle-web-sdk/issues/1631)) ([fcd841f](https://github.com/mParticle/mparticle-web-sdk/commit/fcd841fc882421d39bd54d457db20df7ca432ca5))

## [3.20.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.19.1...v3.20.0) (2026-10-16)


### Bug Fixes

* **rokt:** keep email required on widened tabs for an entry that reads the typed email ([#1628](https://github.com/mParticle/mparticle-web-sdk/issues/1628)) ([0565b4a](https://github.com/mParticle/mparticle-web-sdk/commit/0565b4a71e1ce3b5e49fe48b3b0e503924e746f7))
* **rokt:** read a typed email from text inputs for the pre-selection call ([#1623](https://github.com/mParticle/mparticle-web-sdk/issues/1623)) ([ab89718](https://github.com/mParticle/mparticle-web-sdk/commit/ab89718adbd686c27855cbe210fe7dc46fbca12b))
* **rokt:** stop an earlier input event from re-recording a field a later event revoked ([#1625](https://github.com/mParticle/mparticle-web-sdk/issues/1625)) ([20f24bf](https://github.com/mParticle/mparticle-web-sdk/commit/20f24bf922fdc4df83d3f3b4c86204deb157f4c9))


### Features

* **rokt:** fire pre-selection on the confirm click when checkout intent is active ([#1616](https://github.com/mParticle/mparticle-web-sdk/issues/1616)) ([ce9b44f](https://github.com/mParticle/mparticle-web-sdk/commit/ce9b44ffabbed7f659973c64d111a2f65d9f4587))
* **rokt:** let a widened tab treat more pre-selection keys as optional ([#1617](https://github.com/mParticle/mparticle-web-sdk/issues/1617)) ([8410de3](https://github.com/mParticle/mparticle-web-sdk/commit/8410de3a30dabcbee710a857a9699f2c04fa02d7))

## [3.19.1](https://github.com/mParticle/mparticle-web-sdk/compare/v3.19.0...v3.19.1) (2026-10-14)


### Bug Fixes

* **rokt:** stop destructuring with a computed key the CDN minifier breaks ([#1612](https://github.com/mParticle/mparticle-web-sdk/issues/1612)) ([#1613](https://github.com/mParticle/mparticle-web-sdk/issues/1613)) ([ea30e83](https://github.com/mParticle/mparticle-web-sdk/commit/ea30e8373d46f6e283f3d2a6ed15a2feba38c5dd))

## [3.19.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.18.0...v3.19.0) (2026-10-14)


### Bug Fixes

* auto button tracking follow-ups from review ([#1600](https://github.com/mParticle/mparticle-web-sdk/issues/1600)) ([b169088](https://github.com/mParticle/mparticle-web-sdk/commit/b169088f6940672b26551ae91f092e8ce87012bc))
* **ci:** mirror a V3 release whose failed jobs were re-run ([#1610](https://github.com/mParticle/mparticle-web-sdk/issues/1610)) ([b83b1f7](https://github.com/mParticle/mparticle-web-sdk/commit/b83b1f7335ad68451d4460a44cfdc3e4b06b75c4))
* **rokt:** skip the form when the connection filters the hashed email identity ([#1611](https://github.com/mParticle/mparticle-web-sdk/issues/1611)) ([95a46d8](https://github.com/mParticle/mparticle-web-sdk/commit/95a46d8cb9ea10720f0751dd3c99396017f474e6))


### Features

* **rokt:** read a typed email for preselect when no other source has one ([#1599](https://github.com/mParticle/mparticle-web-sdk/issues/1599)) ([0e2b777](https://github.com/mParticle/mparticle-web-sdk/commit/0e2b77721bc3f0267c7010e504501547d3d3706d))

## [3.18.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.17.0...v3.18.0) (2026-10-14)


### Bug Fixes

* **build:** escape non-ASCII in bundles so non-UTF-8 pages can parse them ([#1605](https://github.com/mParticle/mparticle-web-sdk/issues/1605)) ([34dca08](https://github.com/mParticle/mparticle-web-sdk/commit/34dca08e90977493e59767d341c0d741f1640f12))


### Features

* opt-in auto button tracking ([#1598](https://github.com/mParticle/mparticle-web-sdk/issues/1598)) ([2d0e0ee](https://github.com/mParticle/mparticle-web-sdk/commit/2d0e0eeef0fd7fd2e4c228d4f52b3223e895d3ef))

## [3.17.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.16.1...v3.17.0) (2026-10-12)


### Features

* add an opt-in checkout intent listener for the Rokt kit ([#1594](https://github.com/mParticle/mparticle-web-sdk/issues/1594)) ([9ab4656](https://github.com/mParticle/mparticle-web-sdk/commit/9ab46563b62ba76bd1069d201c57159a09055130))
* **rokt:** take checkout intent signals from the core SDK ([#1595](https://github.com/mParticle/mparticle-web-sdk/issues/1595)) ([68e677d](https://github.com/mParticle/mparticle-web-sdk/commit/68e677d450b4e24c18ebcd4560d9fa5123b21e11))


### Performance Improvements

* **release:** publish v3 kits concurrently after core is visible ([#1414](https://github.com/mParticle/mparticle-web-sdk/issues/1414)) ([796d4af](https://github.com/mParticle/mparticle-web-sdk/commit/796d4af7a7091397c78d72bf750962f1b9b2d02f)), closes [#1413](https://github.com/mParticle/mparticle-web-sdk/issues/1413) [#agentic](https://github.com/mParticle/mparticle-web-sdk/issues/agentic)

## [3.16.1](https://github.com/mParticle/mparticle-web-sdk/compare/v3.16.0...v3.16.1) (2026-10-09)


### Bug Fixes

* **rokt:** count this tab's trigger in the cross-tab arrival flag ([#1591](https://github.com/mParticle/mparticle-web-sdk/issues/1591)) ([abdabf8](https://github.com/mParticle/mparticle-web-sdk/commit/abdabf8d1371b95e2d1890896b7281f03cbfb50e))
* **rokt:** let one entry's preselection fire without email again ([#1590](https://github.com/mParticle/mparticle-web-sdk/issues/1590)) ([831eac6](https://github.com/mParticle/mparticle-web-sdk/commit/831eac6b99a86d4bfcfa70df89dde05bb7f5316c))

## [3.16.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.15.0...v3.16.0) (2026-10-08)


### Bug Fixes

* **rokt:** require email for partner preselection ([#1579](https://github.com/mParticle/mparticle-web-sdk/issues/1579)) ([9f9c63f](https://github.com/mParticle/mparticle-web-sdk/commit/9f9c63f55b47849fed600f8f77975133b133a986))


### Features

* **rokt:** shorten one entry's preselect dispatch hold to five seconds ([#1548](https://github.com/mParticle/mparticle-web-sdk/issues/1548)) ([49cf38c](https://github.com/mParticle/mparticle-web-sdk/commit/49cf38c4bcbb01fe1f5ef5fcb2b48d3c42c7e0f5))
* **rokt:** support gated checkout intent preselection triggers ([#1585](https://github.com/mParticle/mparticle-web-sdk/issues/1585)) ([e656a31](https://github.com/mParticle/mparticle-web-sdk/commit/e656a3114cc2fa5346d46c27459d262efab1d881))

## [3.15.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.14.0...v3.15.0) (2026-10-08)


### Bug Fixes

* **rokt:** drop last name from a second preselect match set ([#1578](https://github.com/mParticle/mparticle-web-sdk/issues/1578)) ([0222511](https://github.com/mParticle/mparticle-web-sdk/commit/0222511aa36466ccb1376fab46c1cf667af3e88d))


### Features

* **rokt:** release opted-in preselect holds on route changes ([#1582](https://github.com/mParticle/mparticle-web-sdk/issues/1582)) ([9b0d147](https://github.com/mParticle/mparticle-web-sdk/commit/9b0d1479d6018d73f914a42960ede42e86c8ae11))
* **rokt:** report identity attribute presence on preselect misses ([#1583](https://github.com/mParticle/mparticle-web-sdk/issues/1583)) ([fc473d5](https://github.com/mParticle/mparticle-web-sdk/commit/fc473d5273e3ded32ae9a4e1bb86a31237440f5f))
* **rokt:** say when another tab saw the preselect trigger ([#1581](https://github.com/mParticle/mparticle-web-sdk/issues/1581)) ([ecf9979](https://github.com/mParticle/mparticle-web-sdk/commit/ecf9979317c77fba5656817a050840b9a2d5b76b))
* **rokt:** tag each preselect call with what fired it ([#1580](https://github.com/mParticle/mparticle-web-sdk/issues/1580)) ([4947d5c](https://github.com/mParticle/mparticle-web-sdk/commit/4947d5cb528d3fd5ee24e2944a01c8f936dd92cb))

## [3.14.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.13.0...v3.14.0) (2026-10-06)


### Bug Fixes

* **kits:** copy planned event attributes instead of deleting them from the queued event ([#1563](https://github.com/mParticle/mparticle-web-sdk/issues/1563)) ([35ac032](https://github.com/mParticle/mparticle-web-sdk/commit/35ac0322ae6103ddb18b0f0d198fbb6645a1c537))
* **persistence:** read a stored value that is not a non-empty object as absent in both readers ([#1562](https://github.com/mParticle/mparticle-web-sdk/issues/1562)) ([f8cee73](https://github.com/mParticle/mparticle-web-sdk/commit/f8cee73cbdcdc4ed6941476ee1a9da3e0da0e61a))


### Features

* **rokt:** trigger a preselect on a configured custom event ([#1536](https://github.com/mParticle/mparticle-web-sdk/issues/1536)) ([cc1aebe](https://github.com/mParticle/mparticle-web-sdk/commit/cc1aebe12ce5e871d27206f2ff18b51b4d1fdb02))

## [3.13.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.12.1...v3.13.0) (2026-10-06)


### Bug Fixes

* **ci:** give the V3 shadow upload and pointer jobs their environment secrets ([#1547](https://github.com/mParticle/mparticle-web-sdk/issues/1547)) ([865e69a](https://github.com/mParticle/mparticle-web-sdk/commit/865e69a9d96b889d1f3d87df890c217a7bd8ba19))
* **consent:** validate the consent timestamp in one place ([#1565](https://github.com/mParticle/mparticle-web-sdk/issues/1565)) ([74313df](https://github.com/mParticle/mparticle-web-sdk/commit/74313df2e1b62c6cc10cc4b00d988276c2c956fb))
* **rokt:** clear page views, UTM params and the dispatch hold at session end whatever the targeting state ([#1568](https://github.com/mParticle/mparticle-web-sdk/issues/1568)) ([9680eea](https://github.com/mParticle/mparticle-web-sdk/commit/9680eea9e76e9df52cc1ce823230a0c2d70be9d8))
* **rokt:** drop last name from one preselect match set ([#1569](https://github.com/mParticle/mparticle-web-sdk/issues/1569)) ([03495c4](https://github.com/mParticle/mparticle-web-sdk/commit/03495c40d3cfbb0b1800c014ebabcc5922bbdfcc))
* **rokt:** drop the card BIN from one preselect match set ([#1550](https://github.com/mParticle/mparticle-web-sdk/issues/1550)) ([b6bec6a](https://github.com/mParticle/mparticle-web-sdk/commit/b6bec6a017a30687abde1128c0d083eefc8fd1e5))
* **rokt:** strip the query string when the page url does not parse ([#1551](https://github.com/mParticle/mparticle-web-sdk/issues/1551)) ([40b6415](https://github.com/mParticle/mparticle-web-sdk/commit/40b64155bb6240270c6b4d1c15540d2e7645c6e5))


### Features

* **rokt:** read one entry's email key from the user identity ([#1549](https://github.com/mParticle/mparticle-web-sdk/issues/1549)) ([83860c9](https://github.com/mParticle/mparticle-web-sdk/commit/83860c9524ed288d5b27d75ab6d59fbec0921f0d))

## [3.12.1](https://github.com/mParticle/mparticle-web-sdk/compare/v3.12.0...v3.12.1) (2026-10-02)


### Bug Fixes

* **rokt:** clear pending and active preselect records at session end whatever the targeting state ([#1544](https://github.com/mParticle/mparticle-web-sdk/issues/1544)) ([d793978](https://github.com/mParticle/mparticle-web-sdk/commit/d793978bb147f896c0b589319b29045423261160))

## [3.12.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.11.1...v3.12.0) (2026-10-02)


### Bug Fixes

* **consent:** read a stored consent entry that is not a consent object ([#1519](https://github.com/mParticle/mparticle-web-sdk/issues/1519)) ([e54672a](https://github.com/mParticle/mparticle-web-sdk/commit/e54672a85e1bab00c61fb8b81c667cce565459f6))
* **events:** use the element that received the event in logLink and logForm ([#1516](https://github.com/mParticle/mparticle-web-sdk/issues/1516)) ([b3bb35e](https://github.com/mParticle/mparticle-web-sdk/commit/b3bb35e4607f6c626fc382ace7c048cfc376839e))
* **identity:** keep the MPID the server returned as the current user ([#1479](https://github.com/mParticle/mparticle-web-sdk/issues/1479)) ([aed63f6](https://github.com/mParticle/mparticle-web-sdk/commit/aed63f629d2c05f9a981093cd245e951993038bb)), closes [#500](https://github.com/mParticle/mparticle-web-sdk/issues/500)
* **kits:** check every user identity against the plan in kit blocking ([#1520](https://github.com/mParticle/mparticle-web-sdk/issues/1520)) ([93318fa](https://github.com/mParticle/mparticle-web-sdk/commit/93318fa88af2235beccc7c3d4bcf8d232df22f72))
* **kits:** run every kit blocking step for every event ([#1522](https://github.com/mParticle/mparticle-web-sdk/issues/1522)) ([4e623d5](https://github.com/mParticle/mparticle-web-sdk/commit/4e623d50c75cfe934d0c4e608034f13fe42e9235)), closes [#1520](https://github.com/mParticle/mparticle-web-sdk/issues/1520)
* **native-sdk:** require the v1 Android bridge to be an own property of window ([#1518](https://github.com/mParticle/mparticle-web-sdk/issues/1518)) ([e858772](https://github.com/mParticle/mparticle-web-sdk/commit/e858772fec5f98074269d521092d6a0356f564ca))
* **persistence:** keep an existing localStorage record over the persistence cookie ([#1523](https://github.com/mParticle/mparticle-web-sdk/issues/1523)) ([0287f50](https://github.com/mParticle/mparticle-web-sdk/commit/0287f50d32da905ae0bebca60eea0c677896bc84)), closes [#1521](https://github.com/mParticle/mparticle-web-sdk/issues/1521)
* **persistence:** treat a persistence cookie that does not decode as absent ([#1521](https://github.com/mParticle/mparticle-web-sdk/issues/1521)) ([ac527d0](https://github.com/mParticle/mparticle-web-sdk/commit/ac527d0ff2c410481d75aefe2848a388305cf44e))
* **rokt:** count a requeued preselect's dispatch hold from its trigger, not from the retry ([#1541](https://github.com/mParticle/mparticle-web-sdk/issues/1541)) ([91e7917](https://github.com/mParticle/mparticle-web-sdk/commit/91e7917b31f6950d128d9bf68047586049883362))
* **rokt:** keep the user from onUserIdentified when the launcher attaches ([#1539](https://github.com/mParticle/mparticle-web-sdk/issues/1539)) ([6bf2083](https://github.com/mParticle/mparticle-web-sdk/commit/6bf208344206a9e411018847e6f8a22ca85aefc1))
* **rokt:** match a preselection pathname with or without a trailing slash ([#1538](https://github.com/mParticle/mparticle-web-sdk/issues/1538)) ([a05346a](https://github.com/mParticle/mparticle-web-sdk/commit/a05346a8216e0f536476e4bdc800bd7be2b204d2))
* **rokt:** set selectPlacements attributes on the user identify resolves to ([#1517](https://github.com/mParticle/mparticle-web-sdk/issues/1517)) ([d927af6](https://github.com/mParticle/mparticle-web-sdk/commit/d927af60952da069964f6e4842faaf51f262934a))
* **rokt:** stop persisting preselect attributes and honor noFunctional in kit storage ([#1504](https://github.com/mParticle/mparticle-web-sdk/issues/1504)) ([c33f6f4](https://github.com/mParticle/mparticle-web-sdk/commit/c33f6f40d5a1515a2999e871d897752e09a6398a))


### Features

* **rokt:** read pre-selection config from the preselectionConfig kit setting ([#1530](https://github.com/mParticle/mparticle-web-sdk/issues/1530)) ([a284a72](https://github.com/mParticle/mparticle-web-sdk/commit/a284a727ce576581cb815ee375acff6c9f39bfec)), closes [#1540](https://github.com/mParticle/mparticle-web-sdk/issues/1540)
* **rokt:** report preselect misses for the identity-arrival read ([#1542](https://github.com/mParticle/mparticle-web-sdk/issues/1542)) ([56e1db0](https://github.com/mParticle/mparticle-web-sdk/commit/56e1db00e1fe0e2a7a93afb320c87ee98d2e252c))
* **rokt:** say why the preselect identity gate failed, and log when a held dispatch starts or is cancelled ([#1537](https://github.com/mParticle/mparticle-web-sdk/issues/1537)) ([3703cb4](https://github.com/mParticle/mparticle-web-sdk/commit/3703cb43f2b4c82ef351ca637d515d5ee333cb3d))

## [3.11.1](https://github.com/mParticle/mparticle-web-sdk/compare/v3.11.0...v3.11.1) (2026-09-29)


### Bug Fixes

* **kits:** apply product attribute kit blocking to every product action ([#1480](https://github.com/mParticle/mparticle-web-sdk/issues/1480)) ([d7b4f01](https://github.com/mParticle/mparticle-web-sdk/commit/d7b4f0103baefbfeb9734a9646ef7c11fbd005c6))
* **release:** forward npm pack buffer and error context ([#1507](https://github.com/mParticle/mparticle-web-sdk/issues/1507)) ([68ed8e3](https://github.com/mParticle/mparticle-web-sdk/commit/68ed8e3224218ddc45a867c059410f2a27a9eac6))
* **rokt:** gate the newest pre-selection entry on the hashed email key ([#1513](https://github.com/mParticle/mparticle-web-sdk/issues/1513)) ([b1987a6](https://github.com/mParticle/mparticle-web-sdk/commit/b1987a69f13b061fe31df7f75a120d09b0e28624))
* **rokt:** strip the query string and fragment from the reported page url ([#1506](https://github.com/mParticle/mparticle-web-sdk/issues/1506)) ([791e1cd](https://github.com/mParticle/mparticle-web-sdk/commit/791e1cda2d33eca5561ca09dfcc6a1dcead47aa7))

## [3.11.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.10.0...v3.11.0) (2026-09-29)


### Bug Fixes

* **integration-capture:** apply URL > localStorage > cookie precedence to every click ID ([#1481](https://github.com/mParticle/mparticle-web-sdk/issues/1481)) ([531f00b](https://github.com/mParticle/mparticle-web-sdk/commit/531f00b3e908231cfc169f8e3c4c064220be8352))


### Features

* **rokt:** add a pre-selection entry and size each dispatch hold per entry ([#1503](https://github.com/mParticle/mparticle-web-sdk/issues/1503)) ([c7421da](https://github.com/mParticle/mparticle-web-sdk/commit/c7421daa416af657a637d80ff56a2786f1f4985c))

## [3.10.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.9.0...v3.10.0) (2026-09-28)


### Bug Fixes

* **kits:** share commonjs plugin instance across all rollup 1.x multi-output kits ([#1490](https://github.com/mParticle/mparticle-web-sdk/issues/1490)) ([3033091](https://github.com/mParticle/mparticle-web-sdk/commit/30330919d6c902a90016432f5467accfd4989480))
* **rokt:** call the route hook on attach when AutoLogPageView is on ([#1495](https://github.com/mParticle/mparticle-web-sdk/issues/1495)) ([bf07f31](https://github.com/mParticle/mparticle-web-sdk/commit/bf07f31d95ee3ec3b4b2b5ef58bd8aaca3614627))
* **rokt:** drop non-selection attributes from a preselect match set ([#1459](https://github.com/mParticle/mparticle-web-sdk/issues/1459)) ([adf9396](https://github.com/mParticle/mparticle-web-sdk/commit/adf93962765c0b99cd3c4d3db8de97e83fb23763))
* **rokt:** override one more target-page flag on a preselection entry ([#1492](https://github.com/mParticle/mparticle-web-sdk/issues/1492)) ([25bade0](https://github.com/mParticle/mparticle-web-sdk/commit/25bade049721036ed3e9f6d96c377f13f7addc52))


### Features

* Add exit signal bridge scaffolding in Rokt kit ([#1487](https://github.com/mParticle/mparticle-web-sdk/issues/1487)) ([4715e38](https://github.com/mParticle/mparticle-web-sdk/commit/4715e38d6f9f94c89e9e4d81d8ff21bfbd82c980))
* **rokt:** hold the preselect dispatch, and enable it on three entries ([#1440](https://github.com/mParticle/mparticle-web-sdk/issues/1440)) ([da96a40](https://github.com/mParticle/mparticle-web-sdk/commit/da96a40b21f18e5e6f8e8cee0cbbe468963299fc)), closes [#1438](https://github.com/mParticle/mparticle-web-sdk/issues/1438)

## [3.9.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.8.1...v3.9.0) (2026-09-25)


### Bug Fixes

* **persistence:** write the persistence cookie with Secure on https: pages ([#1478](https://github.com/mParticle/mparticle-web-sdk/issues/1478)) ([e3ad988](https://github.com/mParticle/mparticle-web-sdk/commit/e3ad9886b7ac9b729a7c6177b6e638d29d954483))
* **release:** validate v3 kit inventory prior to release ([#1457](https://github.com/mParticle/mparticle-web-sdk/issues/1457)) ([5e62876](https://github.com/mParticle/mparticle-web-sdk/commit/5e628766f0e8ae4a69e17de527f2a5bb7e086c8a))
* **rokt:** drop unverifiable name keys from a preselection match set ([#1472](https://github.com/mParticle/mparticle-web-sdk/issues/1472)) ([2a5bcf1](https://github.com/mParticle/mparticle-web-sdk/commit/2a5bcf10db34764412e68161dc007cfb97938795))


### Features

* **rokt:** let a preselection entry override partner flags on the speculative call ([#1488](https://github.com/mParticle/mparticle-web-sdk/issues/1488)) ([582a0e2](https://github.com/mParticle/mparticle-web-sdk/commit/582a0e2f9ff5baa60f30451fa8ab50804714ee4a))

## [3.8.1](https://github.com/mParticle/mparticle-web-sdk/compare/v3.8.0...v3.8.1) (2026-09-24)


### Bug Fixes

* **rokt:** narrow a preselect match set to identity only ([#1484](https://github.com/mParticle/mparticle-web-sdk/issues/1484)) ([dff2e55](https://github.com/mParticle/mparticle-web-sdk/commit/dff2e556bd34a40f04cdb727b280debb1f4fd78d))

## [3.8.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.7.0...v3.8.0) (2026-09-24)


### Bug Fixes

* **identity:** report the replaced MPID as the callback's previous user ([#1458](https://github.com/mParticle/mparticle-web-sdk/issues/1458)) ([c86b762](https://github.com/mParticle/mparticle-web-sdk/commit/c86b762ed15b8e3d64baacc632e5fb370661fb0e))


### Features

* **rokt:** add a preselection config entry for a new account ([#1470](https://github.com/mParticle/mparticle-web-sdk/issues/1470)) ([86e745f](https://github.com/mParticle/mparticle-web-sdk/commit/86e745fc5ae1ce83c5bcc725ac1bd3fbcf613a26))

## [3.7.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.6.2...v3.7.0) (2026-09-23)


### Bug Fixes

* **cookie-sync:** encode only Latin-1 MPIDs and isolate each pixel config ([#1454](https://github.com/mParticle/mparticle-web-sdk/issues/1454)) ([9dc4751](https://github.com/mParticle/mparticle-web-sdk/commit/9dc47514a83da3d95dc2d2999f0baf9abfbf9922))
* **integration-capture:** add deterministic Pinterest precedence for v3 ([#1473](https://github.com/mParticle/mparticle-web-sdk/issues/1473)) ([dd735e8](https://github.com/mParticle/mparticle-web-sdk/commit/dd735e80d6cf0cde6d6931eb03ac914a3fdb48c2))
* **persistence:** read stored dictionaries with an own-property check ([#1456](https://github.com/mParticle/mparticle-web-sdk/issues/1456)) ([55241e6](https://github.com/mParticle/mparticle-web-sdk/commit/55241e6cb9cbdfb8eb0c8868799356414dec60fa))
* **persistence:** replace a stored record that is not an object instead of writing into it ([#1455](https://github.com/mParticle/mparticle-web-sdk/issues/1455)) ([c10f878](https://github.com/mParticle/mparticle-web-sdk/commit/c10f878e3f52015d41ab40683fec6199dfb70375))


### Features

* **apv:** mark automatic page views on the outgoing event ([#1469](https://github.com/mParticle/mparticle-web-sdk/issues/1469)) ([668a1ac](https://github.com/mParticle/mparticle-web-sdk/commit/668a1ac6ce9768cd47a6afe9f1b7a257c43b7242))
* **rokt:** match a wildcard path segment in preselection pathnames ([#1471](https://github.com/mParticle/mparticle-web-sdk/issues/1471)) ([4f25bde](https://github.com/mParticle/mparticle-web-sdk/commit/4f25bde66d544781feb87435d1df0e8a636c3ea9))

## [3.6.2](https://github.com/mParticle/mparticle-web-sdk/compare/v3.6.1...v3.6.2) (2026-09-21)


### Bug Fixes

* **rokt:** narrow the preselect match set to selection-relevant attributes ([#1449](https://github.com/mParticle/mparticle-web-sdk/issues/1449)) ([aacd70c](https://github.com/mParticle/mparticle-web-sdk/commit/aacd70cec17f43f93fbc165eb6a71196f5892acd))
* **rokt:** validate recovered preselection attributes ([#1445](https://github.com/mParticle/mparticle-web-sdk/issues/1445)) ([c9235ea](https://github.com/mParticle/mparticle-web-sdk/commit/c9235ea4cdb1c00e97a5bfaf84c0064cc20581bf))

## [3.6.1](https://github.com/mParticle/mparticle-web-sdk/compare/v3.6.0...v3.6.1) (2026-09-19)


### Bug Fixes

* **rokt:** remove cart items from preselection ([#1448](https://github.com/mParticle/mparticle-web-sdk/issues/1448)) ([246790b](https://github.com/mParticle/mparticle-web-sdk/commit/246790be943b37cf89001fa9489b223cb4c66f94))

## [3.6.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.5.0...v3.6.0) (2026-09-18)


### Features

* **rokt:** add a third entry to the preselect partner config ([#1443](https://github.com/mParticle/mparticle-web-sdk/issues/1443)) ([aefa09c](https://github.com/mParticle/mparticle-web-sdk/commit/aefa09c414049683a51ce81938d7eca95bbf1127))

## [3.5.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.4.0...v3.5.0) (2026-09-18)


### Bug Fixes

* **forwarders:** pass the flat identities dictionary to kit init ([#1433](https://github.com/mParticle/mparticle-web-sdk/issues/1433)) ([00ca2c8](https://github.com/mParticle/mparticle-web-sdk/commit/00ca2c8586e91a7b3739654a42610dbab5b300a1))
* **kits:** apply kit blocking to user data passed at kit init and setUserIdentity ([#1432](https://github.com/mParticle/mparticle-web-sdk/issues/1432)) ([034ff46](https://github.com/mParticle/mparticle-web-sdk/commit/034ff46195f0603029dcd2358ccf58d07960b486))
* **persistence:** validate stored session and per-MPID record shapes ([#1435](https://github.com/mParticle/mparticle-web-sdk/issues/1435)) ([b72eb70](https://github.com/mParticle/mparticle-web-sdk/commit/b72eb70af89abc9e9440d512c80118f552ab4033))


### Features

* **rokt:** add new entry to the preselect partner config ([#1442](https://github.com/mParticle/mparticle-web-sdk/issues/1442)) ([e3c22e8](https://github.com/mParticle/mparticle-web-sdk/commit/e3c22e8f490382a86ae642e5f5931cf7d58e0fc9))

## [3.4.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.3.3...v3.4.0) (2026-09-17)


### Features

* **rokt:** let a preselect dispatch fire without its optional attributes ([#1439](https://github.com/mParticle/mparticle-web-sdk/issues/1439)) ([526b6aa](https://github.com/mParticle/mparticle-web-sdk/commit/526b6aacd2f29e84209817f221c6da0ba3a69b3c))

## [3.3.3](https://github.com/mParticle/mparticle-web-sdk/compare/v3.3.2...v3.3.3) (2026-09-17)


### Bug Fixes

* **rokt:** drop concessions_total from the preselect attribute set ([#1438](https://github.com/mParticle/mparticle-web-sdk/issues/1438)) ([dfe5f60](https://github.com/mParticle/mparticle-web-sdk/commit/dfe5f600b08db6a21e3b857d98cdf02d0b032cae))

## [3.3.2](https://github.com/mParticle/mparticle-web-sdk/compare/v3.3.1...v3.3.2) (2026-09-17)


### Bug Fixes

* **rokt:** Remove not_ready diagnostic and replace with launcher attach failed ([#1437](https://github.com/mParticle/mparticle-web-sdk/issues/1437)) ([646659c](https://github.com/mParticle/mparticle-web-sdk/commit/646659c4c5017f21510c0665000b20b124fa5b06))
* **snippet:** always request the SDK bundle over https ([#1434](https://github.com/mParticle/mparticle-web-sdk/issues/1434)) ([f3c606a](https://github.com/mParticle/mparticle-web-sdk/commit/f3c606a9d4a0ede79d54a5f4b1c39865986b237b))

## [3.3.1](https://github.com/mParticle/mparticle-web-sdk/compare/v3.3.0...v3.3.1) (2026-09-15)


### Bug Fixes

* **rokt:** update PENDING_PRESELECT_TTL_MS to 5 minutes ([#1428](https://github.com/mParticle/mparticle-web-sdk/issues/1428)) ([7f41726](https://github.com/mParticle/mparticle-web-sdk/commit/7f41726e41a351cf72c76479c9613e4dc0b3fc89))

## [3.3.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.2.3...v3.3.0) (2026-09-14)


### Bug Fixes

* **rokt:** gate preselect queued diagnostics on the rollout flag ([#1427](https://github.com/mParticle/mparticle-web-sdk/issues/1427)) ([cd6cf7a](https://github.com/mParticle/mparticle-web-sdk/commit/cd6cf7ad164f3d1124cebc9894b79b057e93a9b5))


### Features

* **apv:** allowlist common search, product and category query params ([#1422](https://github.com/mParticle/mparticle-web-sdk/issues/1422)) ([2d9b94e](https://github.com/mParticle/mparticle-web-sdk/commit/2d9b94e4f7625923439cfbab5977d5d10a09356f))
* **snippet:** load Web SDK v3 from the CDN snippets ([#1416](https://github.com/mParticle/mparticle-web-sdk/issues/1416)) ([1fe3195](https://github.com/mParticle/mparticle-web-sdk/commit/1fe31954a1637189c43105acf32b1a22f098af59))

## [3.2.3](https://github.com/mParticle/mparticle-web-sdk/compare/v3.2.2...v3.2.3) (2026-09-14)


### Bug Fixes

* **rokt:** address late review findings on preselect persistence recovery ([#1425](https://github.com/mParticle/mparticle-web-sdk/issues/1425)) ([398352e](https://github.com/mParticle/mparticle-web-sdk/commit/398352e1b439a7af7060f697fe605b969ff32374)), closes [#1421](https://github.com/mParticle/mparticle-web-sdk/issues/1421) [#1424](https://github.com/mParticle/mparticle-web-sdk/issues/1424)

## [3.2.2](https://github.com/mParticle/mparticle-web-sdk/compare/v3.2.1...v3.2.2) (2026-09-14)


### Bug Fixes

* **ci:** retry beta BrowserStack capture once ([#1400](https://github.com/mParticle/mparticle-web-sdk/issues/1400)) ([7906ba5](https://github.com/mParticle/mparticle-web-sdk/commit/7906ba5a8b62d8bcd5521c156e9ddd8accde8233))
* **rokt:** recover a not-ready preselect dispatch across page navigation ([#1421](https://github.com/mParticle/mparticle-web-sdk/issues/1421)) ([6eb9d58](https://github.com/mParticle/mparticle-web-sdk/commit/6eb9d58781df34bf672adbf6a3bc2473895fbde6))
* **rokt:** remove locale, country, and language from preselection att… ([#1415](https://github.com/mParticle/mparticle-web-sdk/issues/1415)) ([99198eb](https://github.com/mParticle/mparticle-web-sdk/commit/99198eb82896293cd4eb5f0648bb399cfae8d5f2))

## [3.2.1](https://github.com/mParticle/mparticle-web-sdk/compare/v3.2.0...v3.2.1) (2026-09-11)


### Bug Fixes

* **release:** wait for core npm visibility before publishing kits ([#1413](https://github.com/mParticle/mparticle-web-sdk/issues/1413)) ([1d5bf55](https://github.com/mParticle/mparticle-web-sdk/commit/1d5bf556423a44f969c7c2e3c3086ce41a6a156d))
* **rokt:** stop emitting ATTRIBUTE_SETTER_CALLED diagnostic logs ([#1412](https://github.com/mParticle/mparticle-web-sdk/issues/1412)) ([d1e90dd](https://github.com/mParticle/mparticle-web-sdk/commit/d1e90dd046ebcd999a431907335d7eaec82d403d)), closes [#1405](https://github.com/mParticle/mparticle-web-sdk/issues/1405) [#1405](https://github.com/mParticle/mparticle-web-sdk/issues/1405) [#1398](https://github.com/mParticle/mparticle-web-sdk/issues/1398)

## [3.2.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.1.0...v3.2.0) (2026-09-10)


### Bug Fixes

* **braze:** derive kit versions from package manifests ([#1399](https://github.com/mParticle/mparticle-web-sdk/issues/1399)) ([3fe0073](https://github.com/mParticle/mparticle-web-sdk/commit/3fe007391aa3b2a712df8f907a34f1b5ffa579ed))
* do not resolve query-param keys that name inherited prototype members ([#1375](https://github.com/mParticle/mparticle-web-sdk/issues/1375)) ([b948012](https://github.com/mParticle/mparticle-web-sdk/commit/b94801264071cd538aad623e00a7dab46768240b))
* **onetrust:** make async test failures observable ([#1396](https://github.com/mParticle/mparticle-web-sdk/issues/1396)) ([af153c0](https://github.com/mParticle/mparticle-web-sdk/commit/af153c0e540b5ff4b900c7f1d7491049761fa73d))
* **release:** prioritize Rokt kits release, accept v3 PR targets, increase registry audit timing ([#1397](https://github.com/mParticle/mparticle-web-sdk/issues/1397)) ([28d3a71](https://github.com/mParticle/mparticle-web-sdk/commit/28d3a7175b48d6d27ace796067f6799e2c4dd4df))
* **rokt:** stop emitting ATTRIBUTE_SETTER_CALLED diagnostic logs ([#1405](https://github.com/mParticle/mparticle-web-sdk/issues/1405)) ([1542678](https://github.com/mParticle/mparticle-web-sdk/commit/1542678bb443eb0c29d42b17b101b39e21f286dd))


### Features

* **braze:** sync V6 recommended eCommerce events ([#1403](https://github.com/mParticle/mparticle-web-sdk/issues/1403)) ([e59ced7](https://github.com/mParticle/mparticle-web-sdk/commit/e59ced762106665f6a1e75402931841d8b0497d7))
* **rokt:** fire early preselect selectPlacements calls on configured pageviews ([#1398](https://github.com/mParticle/mparticle-web-sdk/issues/1398)) ([5920607](https://github.com/mParticle/mparticle-web-sdk/commit/592060756b69ba4245147e3ec89d85d1486bad54))

## [3.1.0](https://github.com/mParticle/mparticle-web-sdk/compare/v3.0.0...v3.1.0) (2026-09-03)


### Bug Fixes

* **braze:** point kit homepage URLs at main ([#1383](https://github.com/mParticle/mparticle-web-sdk/issues/1383)) ([21b2fa8](https://github.com/mParticle/mparticle-web-sdk/commit/21b2fa87ff88f8db56ffcc236c3412b5b0dcd563))
* **ci:** reject wrong-major release tag baseline ([#1389](https://github.com/mParticle/mparticle-web-sdk/issues/1389)) ([9396ba7](https://github.com/mParticle/mparticle-web-sdk/commit/9396ba77efba35eb718e8196bddfea7a59f80247))
* **kits:** point remaining kit homepage URLs at main ([#1384](https://github.com/mParticle/mparticle-web-sdk/issues/1384)) ([8288cc9](https://github.com/mParticle/mparticle-web-sdk/commit/8288cc96b20fd153f0ba9b46bfe077d406a820bb))
* **kits:** remove QA path smoke logs ([#1388](https://github.com/mParticle/mparticle-web-sdk/issues/1388)) ([121b00c](https://github.com/mParticle/mparticle-web-sdk/commit/121b00c19fe111a96dbe0d2bc690c368af8fdda2))


### Features

* **rokt:** add diagnostic logging for setter/selectPlacements timing ([#1386](https://github.com/mParticle/mparticle-web-sdk/issues/1386)) ([65bc3d3](https://github.com/mParticle/mparticle-web-sdk/commit/65bc3d39f860688be36e1503f226bf20114e4567))

## [3.0.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.81.0...v3.0.0) (2026-08-27)

The first v3 major release. This version removes several long-deprecated commerce and consent APIs, loads the CDN snippet from `/js/v3/`, and folds every kit integration into this monorepo as first-class packages.

Snippet customers should replace their v2 loader with the [v3 snippet](https://github.com/mParticle/mparticle-web-sdk/blob/main/snippet.js) (`snippetVersion` 3.0, `/js/v3/<apiKey>/mparticle.js`). Self-hosted customers should upgrade `@mparticle/web-sdk` and all kit packages to the same 3.x version together. Step-by-step instructions: [MIGRATING.md](MIGRATING.md) and [Upgrade to Version 3](https://docs.mparticle.com/developers/client-sdks/web/upgrade-to-version-3/).


### ⚠ BREAKING CHANGES

* **eCommerce:** removed the deprecated `logCheckout` and `logRefund` methods. Use `logProductAction()` with `ProductActionType.Checkout` / `ProductActionType.Refund` instead. `logPurchase` is retained (production traffic still depends on it) but remains deprecated in favor of `logProductAction()` with `ProductActionType.Purchase` ([#1314](https://github.com/mParticle/mparticle-web-sdk/issues/1314)) ([d7f6055](https://github.com/mParticle/mparticle-web-sdk/commit/d7f60556))
* **eCommerce:** removed the deprecated Cart API, including `mParticle.eCommerce.Cart.add/remove/clear`, `mParticle.Identity.getCurrentUser().getCart()`, and the `maxProducts` config option. Use `logProductAction()` with `ProductActionType.AddToCart` / `RemoveFromCart` instead ([#1314](https://github.com/mParticle/mparticle-web-sdk/issues/1314)) ([d7f6055](https://github.com/mParticle/mparticle-web-sdk/commit/d7f60556))
* **consent:** removed the deprecated `removeCCPAState` method. Use `removeCCPAConsentState` instead ([#1315](https://github.com/mParticle/mparticle-web-sdk/issues/1315)) ([7f552bb](https://github.com/mParticle/mparticle-web-sdk/commit/7f552bba))
* **snippet:** CDN snippet customers must load `/js/v3/` (not `/js/v2/`). The published snippet no longer stubs `logCheckout`.


### Features

* migrated all kit integrations into this monorepo as first-class packages ([#1173](https://github.com/mParticle/mparticle-web-sdk/issues/1173)–[#1208](https://github.com/mParticle/mparticle-web-sdk/issues/1208))
* **rokt:** kit updated through v1.36.1 ([#1300](https://github.com/mParticle/mparticle-web-sdk/issues/1300), [#1313](https://github.com/mParticle/mparticle-web-sdk/issues/1313), [#1379](https://github.com/mParticle/mparticle-web-sdk/issues/1379))
* **gtm/ga4:** propagate Google consent-setting updates ([#1220](https://github.com/mParticle/mparticle-web-sdk/issues/1220)) ([fcc7de2](https://github.com/mParticle/mparticle-web-sdk/commit/fcc7de28))


### Bug Fixes

* **braze:** sync braze-6 with upstream ([#1301](https://github.com/mParticle/mparticle-web-sdk/issues/1301)) ([8bf13e2](https://github.com/mParticle/mparticle-web-sdk/commit/8bf13e21))
* align kit package names with published npm package names ([#1343](https://github.com/mParticle/mparticle-web-sdk/issues/1343)) ([ea5a477](https://github.com/mParticle/mparticle-web-sdk/commit/ea5a477a))
* **ci:** stabilize BrowserStack Test workflow ([#1321](https://github.com/mParticle/mparticle-web-sdk/issues/1321)) ([1871b10](https://github.com/mParticle/mparticle-web-sdk/commit/1871b10b))

## [2.81.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.80.1...v2.81.0) (2026-08-27)


### Features

* **rokt:** expose terminate on the window.mParticle.Rokt interface ([#1328](https://github.com/mParticle/mparticle-web-sdk/issues/1328)) ([f194a2d](https://github.com/mParticle/mparticle-web-sdk/commit/f194a2df1245ce4f6d124ec7457aa877be038fed))

## [2.80.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.80.0...v2.80.1) (2026-08-25)

## [2.80.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.79.3...v2.80.0) (2026-08-25)


### Features

* **apv:** attach allowlisted query params to auto page views ([#1366](https://github.com/mParticle/mparticle-web-sdk/issues/1366)) ([95c8024](https://github.com/mParticle/mparticle-web-sdk/commit/95c80249f6f91927eddceb8af5492abcd155bac8))

## [2.79.3](https://github.com/mParticle/mparticle-web-sdk/compare/v2.79.2...v2.79.3) (2026-08-24)

## [2.79.2](https://github.com/mParticle/mparticle-web-sdk/compare/v2.79.1...v2.79.2) (2026-08-21)


### Bug Fixes

* **apv:** prevent duplicate page views on SPA re-init (stacked wrapper + init guard) ([#1331](https://github.com/mParticle/mparticle-web-sdk/issues/1331)) ([415bb46](https://github.com/mParticle/mparticle-web-sdk/commit/415bb4622ce48fb76bf2c16b6716871f407a9008))

## [2.79.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.79.0...v2.79.1) (2026-08-21)


### Bug Fixes

* **ci:** keep v2 releases on latest ([#1355](https://github.com/mParticle/mparticle-web-sdk/issues/1355)) ([7ca40cf](https://github.com/mParticle/mparticle-web-sdk/commit/7ca40cf4a8f9367c215524b6eedd4c6d34f02122))
* **ci:** preserve trusted publishing identity ([#1357](https://github.com/mParticle/mparticle-web-sdk/issues/1357)) ([6bdd7e7](https://github.com/mParticle/mparticle-web-sdk/commit/6bdd7e7d5ae66fb0342e6da0db874e2d761094ba))
* **ci:** release checked-out staging candidate ([#1352](https://github.com/mParticle/mparticle-web-sdk/issues/1352)) ([a1b9245](https://github.com/mParticle/mparticle-web-sdk/commit/a1b9245ad120f80ddb92fe37f96b0c62fbe0666a))
* **ci:** run release after skipped v2 kit jobs ([#1351](https://github.com/mParticle/mparticle-web-sdk/issues/1351)) ([3f3830b](https://github.com/mParticle/mparticle-web-sdk/commit/3f3830bc3728132ee82e09141fc5bfdbd75be3a7))
* correct generateHash typings ([#1338](https://github.com/mParticle/mparticle-web-sdk/issues/1338)) ([f3eed5b](https://github.com/mParticle/mparticle-web-sdk/commit/f3eed5b268c732e82239cf73264c343e03320bba))

## [2.79.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.78.0...v2.79.0) (2026-08-18)


### Features

* **rokt:** type sessionId and sessionToken on launcherOptions ([#1325](https://github.com/mParticle/mparticle-web-sdk/issues/1325)) ([9797220](https://github.com/mParticle/mparticle-web-sdk/commit/97972204c6718fe1a6c88750faf2bff16a1257fd))

## [2.78.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.77.0...v2.78.0) (2026-08-12)


### Features

* Add base64-encoded MPID query parameter for Google Marketing Pl… ([#1246](https://github.com/mParticle/mparticle-web-sdk/issues/1246)) ([cde8f34](https://github.com/mParticle/mparticle-web-sdk/commit/cde8f34168dd41e7f0f811070393002e1cc53d18)), closes [#1318](https://github.com/mParticle/mparticle-web-sdk/issues/1318) [String#replaceAll](https://github.com/String/issues/replaceAll) [String#replace](https://github.com/String/issues/replace) [String#replaceAll](https://github.com/String/issues/replaceAll)

## [2.77.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.76.0...v2.77.0) (2026-08-07)


### Features

* detect SPA page changes for AutoLogPageView ([#1308](https://github.com/mParticle/mparticle-web-sdk/issues/1308)) ([9fdd97c](https://github.com/mParticle/mparticle-web-sdk/commit/9fdd97cecd61692bb7a31a85c4a64c8bbe050362))

## [2.76.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.75.1...v2.76.0) (2026-08-05)


### Features

* add TotalTimeOnSite measurement ([#1306](https://github.com/mParticle/mparticle-web-sdk/issues/1306)) ([5dbdcfb](https://github.com/mParticle/mparticle-web-sdk/commit/5dbdcfb123e7c5c717a43f36f0bf937d5e1977f8))

## [2.75.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.75.0...v2.75.1) (2026-08-04)


### Bug Fixes

* report deprecated method usage as WARNING ([#1305](https://github.com/mParticle/mparticle-web-sdk/issues/1305)) ([0ff02d9](https://github.com/mParticle/mparticle-web-sdk/commit/0ff02d98d644d4389862663d181b7c14e5d353cf))

## [2.75.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.74.0...v2.75.0) (2026-07-31)


### Features

* forward active time-on-site to Rokt selectPlacements ([#1303](https://github.com/mParticle/mparticle-web-sdk/issues/1303)) ([11c71a0](https://github.com/mParticle/mparticle-web-sdk/commit/11c71a0f926a23df51e80ed112001ed2b4670eef))

## [2.74.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.73.1...v2.74.0) (2026-07-29)


### Features

* auto-log page view on init behind AutoLogPageView feature flag ([#1299](https://github.com/mParticle/mparticle-web-sdk/issues/1299)) ([6844521](https://github.com/mParticle/mparticle-web-sdk/commit/68445212a83278430374d8962042513e35245ac9))

## [2.73.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.73.0...v2.73.1) (2026-07-29)


### Bug Fixes

* **pre-init:** drain ready queue before processing to stop re-entrant re-execution ([#1296](https://github.com/mParticle/mparticle-web-sdk/issues/1296)) ([a304cd9](https://github.com/mParticle/mparticle-web-sdk/commit/a304cd961689958c6956205738fa697c4ec323b1))

## [2.73.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.72.0...v2.73.0) (2026-07-27)


### Bug Fixes

* **pre-init:** stop processPreloadedItem mutating the shared ready-queue item ([#1292](https://github.com/mParticle/mparticle-web-sdk/issues/1292)) ([f79940f](https://github.com/mParticle/mparticle-web-sdk/commit/f79940fadd236fd12f07b911b87c1aac53ff9e86))


### Features

* inject passbackconversiontrackingid into selectPlacements attributes ([#1295](https://github.com/mParticle/mparticle-web-sdk/issues/1295)) ([9e7b209](https://github.com/mParticle/mparticle-web-sdk/commit/9e7b209d34fe8f43a44fc723d1e9207cd0e17bff))

## [2.72.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.71.2...v2.72.0) (2026-07-06)


### Features

* auto-calculate commerce event total amount from products ([#1280](https://github.com/mParticle/mparticle-web-sdk/issues/1280)) ([5ad865d](https://github.com/mParticle/mparticle-web-sdk/commit/5ad865db59dbfa6e426676fd901dd78c9f9fca70))

## [2.71.2](https://github.com/mParticle/mparticle-web-sdk/compare/v2.71.1...v2.71.2) (2026-07-01)


### Bug Fixes

* prevent storage quota errors during event logging ([#1287](https://github.com/mParticle/mparticle-web-sdk/issues/1287)) ([b481932](https://github.com/mParticle/mparticle-web-sdk/commit/b481932e466877bf58f148ff023232e8f8ce6f9c))

## [2.71.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.71.0...v2.71.1) (2026-06-24)


### Bug Fixes

* normalize Rokt noDeviceId launcher option ([#1285](https://github.com/mParticle/mparticle-web-sdk/issues/1285)) ([9d4d96e](https://github.com/mParticle/mparticle-web-sdk/commit/9d4d96e8f772722f5f041da376ef1b4d4479a4a1))

## [2.71.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.70.0...v2.71.0) (2026-06-23)


### Features

* capture page_url in events ([#1276](https://github.com/mParticle/mparticle-web-sdk/issues/1276)) ([efc549b](https://github.com/mParticle/mparticle-web-sdk/commit/efc549b6f919a578ff6be99b04a47bcb3970ad8e))

## [2.70.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.69.0...v2.70.0) (2026-06-22)


### Features

* remove batch forwarding to kits ([#1281](https://github.com/mParticle/mparticle-web-sdk/issues/1281)) ([db73223](https://github.com/mParticle/mparticle-web-sdk/commit/db7322307fd0a5541c969e9cd5bd27de21087727))

## [2.69.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.68.0...v2.69.0) (2026-05-26)


### Features

* add Rokt Brain event type constants ([#1269](https://github.com/mParticle/mparticle-web-sdk/issues/1269)) ([44cd55d](https://github.com/mParticle/mparticle-web-sdk/commit/44cd55d06b3e4355f45388f70fdbc676e87e9414))
* Report deprecated method usage through logging dispatcher ([#1270](https://github.com/mParticle/mparticle-web-sdk/issues/1270)) ([cbefb33](https://github.com/mParticle/mparticle-web-sdk/commit/cbefb3389d0877a5b4eed28b2a20662a4f8eec22))

## [2.68.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.67.0...v2.68.0) (2026-05-12)


### Features

* Add alias for sha256 identities ([#1252](https://github.com/mParticle/mparticle-web-sdk/issues/1252)) ([410a0c1](https://github.com/mParticle/mparticle-web-sdk/commit/410a0c12bcb790e07e5bb612572afb566ce2a51b))

## [2.67.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.66.0...v2.67.0) (2026-05-05)


### Bug Fixes

* Allow all user identity types in Identity.search ([#1256](https://github.com/mParticle/mparticle-web-sdk/issues/1256)) ([40e2972](https://github.com/mParticle/mparticle-web-sdk/commit/40e29727c36f6b82057620d8b02cf905860ea1d0))


### Features

* Add Identity.search for IDSync Search ([#1255](https://github.com/mParticle/mparticle-web-sdk/issues/1255)) ([2b249b9](https://github.com/mParticle/mparticle-web-sdk/commit/2b249b96f7dccbf58154eabe7222f961e498f10f))

## [2.66.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.65.0...v2.66.0) (2026-04-27)


### Features

* Expose onShoppableAdsReady on RoktManager ([#1254](https://github.com/mParticle/mparticle-web-sdk/issues/1254)) ([9ddea1a](https://github.com/mParticle/mparticle-web-sdk/commit/9ddea1ab6353931789e18868ddece9db38b5a123))

## [2.65.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.64.1...v2.65.0) (2026-04-23)


### Bug Fixes

* Clean up BatchUploader timers and event listeners on re-init ([#1251](https://github.com/mParticle/mparticle-web-sdk/issues/1251)) ([79ca4f8](https://github.com/mParticle/mparticle-web-sdk/commit/79ca4f8d8eac382849b0a7a66833f23e374d0b43))
* honor config.domain when directURLRouting is enabled ([#1253](https://github.com/mParticle/mparticle-web-sdk/issues/1253)) ([8b64e8e](https://github.com/mParticle/mparticle-web-sdk/commit/8b64e8ea7c62a8feeca0f839558471d5f603418b))


### Features

* set $NoTargeting as User Attribute value ([#1247](https://github.com/mParticle/mparticle-web-sdk/issues/1247)) ([6fa48bf](https://github.com/mParticle/mparticle-web-sdk/commit/6fa48bf838be19d5a8d11c24e223d07bc5d6e0c1))

## [2.64.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.64.0...v2.64.1) (2026-04-16)


### Bug Fixes

* correct CaptureIntegrationSpecificIds.V2 feature flag string ([#1250](https://github.com/mParticle/mparticle-web-sdk/issues/1250)) ([50c2e29](https://github.com/mParticle/mparticle-web-sdk/commit/50c2e29515a923c70cbfcb2b519dd6451573fc5e))

## [2.64.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.63.0...v2.64.0) (2026-04-13)


### Features

* enable data filtering for batches ([#1245](https://github.com/mParticle/mparticle-web-sdk/issues/1245)) ([ce56ddb](https://github.com/mParticle/mparticle-web-sdk/commit/ce56ddbbd182f08f2ed292677c21f15ec87851e9))

## [2.63.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.62.0...v2.63.0) (2026-04-09)


### Features

* Remove blocking identity call in selectPlacements ([#1241](https://github.com/mParticle/mparticle-web-sdk/issues/1241)) ([fd62adb](https://github.com/mParticle/mparticle-web-sdk/commit/fd62adb7c194ce5c3a31506db168983d7319de3a))
* support batch forwarding in kits ([#1244](https://github.com/mParticle/mparticle-web-sdk/issues/1244)) ([0126522](https://github.com/mParticle/mparticle-web-sdk/commit/012652228e9f438a38f2d7f60660fe58c7e71afc))

## [2.62.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.61.0...v2.62.0) (2026-04-08)


### Features

* Enable TypeScript declaration output with dual public/internal entry points ([#1243](https://github.com/mParticle/mparticle-web-sdk/issues/1243)) ([c21436a](https://github.com/mParticle/mparticle-web-sdk/commit/c21436a968e322ab2be3971391588ccd22c68cf3))

## [2.61.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.60.1...v2.61.0) (2026-04-07)


### Bug Fixes

* Coerce event name to string ([#1234](https://github.com/mParticle/mparticle-web-sdk/issues/1234)) ([fc40e4b](https://github.com/mParticle/mparticle-web-sdk/commit/fc40e4ba704aa4f0d65724315b62e668b469855e))


### Features

* add /verify skill for lint, build, and test validation ([#1222](https://github.com/mParticle/mparticle-web-sdk/issues/1222)) ([fc744e8](https://github.com/mParticle/mparticle-web-sdk/commit/fc744e88ad047f80b660c3a1f210d533072c3364))
* define reporting service contracts and dispatchers ([#1224](https://github.com/mParticle/mparticle-web-sdk/issues/1224)) ([79184e0](https://github.com/mParticle/mparticle-web-sdk/commit/79184e026f3af22d049a3148e5f07f818f6ba7db))

## [2.60.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.60.0...v2.60.1) (2026-03-25)


### Bug Fixes

* update getSession to use non deprecated method ([#1227](https://github.com/mParticle/mparticle-web-sdk/issues/1227)) ([af259c2](https://github.com/mParticle/mparticle-web-sdk/commit/af259c254e51bccac7d61b5f4f51824659cf3d50))

## [2.60.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.59.0...v2.60.0) (2026-03-24)


### Features

* Obfuscate potential PII in logs ([#1219](https://github.com/mParticle/mparticle-web-sdk/issues/1219)) ([ccc2cd7](https://github.com/mParticle/mparticle-web-sdk/commit/ccc2cd7ae5446ae052ae30e8913e8670324a4d0d))

## [2.59.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.58.0...v2.59.0) (2026-03-16)


### Features

* block mp cookies when noFunctional is true ([#1211](https://github.com/mParticle/mparticle-web-sdk/issues/1211)) ([eea64ca](https://github.com/mParticle/mparticle-web-sdk/commit/eea64ca623fa3b54748b6cc55b76be0e3e229844))

## [2.58.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.57.0...v2.58.0) (2026-02-24)


### Features

*  Create logging service ([#1137](https://github.com/mParticle/mparticle-web-sdk/issues/1137)) ([ae5b87f](https://github.com/mParticle/mparticle-web-sdk/commit/ae5b87f22bfdb8aa91f2b84be0030f0d6e371912))

## [2.57.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.56.0...v2.57.0) (2026-02-10)


### Features

* enable Rokt fallback on identity server errors ([#1157](https://github.com/mParticle/mparticle-web-sdk/issues/1157)) ([2e0e61a](https://github.com/mParticle/mparticle-web-sdk/commit/2e0e61a5da114c39f24fdf18837005a15b4eb351))
* SDKE-871 add Rokt kit initialization timestamp ([#1161](https://github.com/mParticle/mparticle-web-sdk/issues/1161)) ([90b655d](https://github.com/mParticle/mparticle-web-sdk/commit/90b655d511155cdf2f566ac19a89c1b578b299df))

## [2.56.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.55.0...v2.56.0) (2026-02-04)


### Features

* add attribute logging in selectPlacements ([#1143](https://github.com/mParticle/mparticle-web-sdk/issues/1143)) ([fdaef93](https://github.com/mParticle/mparticle-web-sdk/commit/fdaef93199c46a7677beee4bbf3c52a0957979d3))

## [2.55.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.54.1...v2.55.0) (2026-02-04)


### Bug Fixes

* Update Java version to 17 ([#1155](https://github.com/mParticle/mparticle-web-sdk/issues/1155)) ([8d74924](https://github.com/mParticle/mparticle-web-sdk/commit/8d749246956a1c9ab960522dc583ef30685f334c))


### Features

* SDKE-856 capture dynamic performance marks for identify requests ([#1158](https://github.com/mParticle/mparticle-web-sdk/issues/1158)) ([af04f83](https://github.com/mParticle/mparticle-web-sdk/commit/af04f83b8d4f9853109cf9e53cc4c7a5bc7dd57e))

## [2.54.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.54.0...v2.54.1) (2026-01-26)


### Bug Fixes

* SDKE-846 - User Identity through selectPlacements ([#1146](https://github.com/mParticle/mparticle-web-sdk/issues/1146)) ([60c1ca6](https://github.com/mParticle/mparticle-web-sdk/commit/60c1ca6742e3edb23e9fef4c87d9b4af378eb25f))

## [2.54.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.53.1...v2.54.0) (2026-01-26)


### Features

* SDKE-852 add joint sdk select placements timestamp ([#1151](https://github.com/mParticle/mparticle-web-sdk/issues/1151)) ([085ab44](https://github.com/mParticle/mparticle-web-sdk/commit/085ab442f5a0c7a2b8a45b0aa83610d1f0ba823c))

## [2.53.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.53.0...v2.53.1) (2026-01-20)


### Bug Fixes

* SDKE-842 - Stringify Placement Attributes when passed into UserAttributes ([#1145](https://github.com/mParticle/mparticle-web-sdk/issues/1145)) ([b01b5eb](https://github.com/mParticle/mparticle-web-sdk/commit/b01b5eb1a6b7f6699d24fcc368c2536a7042bcfa))

## [2.53.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.52.0...v2.53.0) (2026-01-20)


### Features

* map Rokt Privacy flags in cookieSyncManager ([#1140](https://github.com/mParticle/mparticle-web-sdk/issues/1140)) ([3840afa](https://github.com/mParticle/mparticle-web-sdk/commit/3840afa3866ccdd0efd33f7e5816ff7b553b78f8))
* Migrate Logger to Typescript ([#1120](https://github.com/mParticle/mparticle-web-sdk/issues/1120)) ([#1141](https://github.com/mParticle/mparticle-web-sdk/issues/1141)) ([e8d1ef1](https://github.com/mParticle/mparticle-web-sdk/commit/e8d1ef130859aec485248513eca924bb82ac2b71))

## [2.52.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.51.0...v2.52.0) (2026-01-13)


### Bug Fixes

* Append domain query parameter to Trade Desk cookie syncs ([#1115](https://github.com/mParticle/mparticle-web-sdk/issues/1115)) ([1379816](https://github.com/mParticle/mparticle-web-sdk/commit/1379816603ed7f45a74204856f2b96454d29d7c4))


### Features

* Add hashSha256 method for SHA-256 hashing ([#1116](https://github.com/mParticle/mparticle-web-sdk/issues/1116)) ([89c5baa](https://github.com/mParticle/mparticle-web-sdk/commit/89c5baa9711b6efd64edb902158d45640cdde75d))
* Support scope in alias requests ([#1138](https://github.com/mParticle/mparticle-web-sdk/issues/1138)) ([b3c937a](https://github.com/mParticle/mparticle-web-sdk/commit/b3c937a1fe5c5083f74eb7ea331892368fbda1e7))

## [2.51.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.50.1...v2.51.0) (2025-12-10)


### Bug Fixes

* Refactor extend() to handle prototype pollution cases in object merging ([#1125](https://github.com/mParticle/mparticle-web-sdk/issues/1125)) ([b16bdd2](https://github.com/mParticle/mparticle-web-sdk/commit/b16bdd2413f5d54fba4ce7d7b08e0348d39ddea8))


### Features

* Add collection of Snap cookie1 ([#1118](https://github.com/mParticle/mparticle-web-sdk/issues/1118)) ([22490c6](https://github.com/mParticle/mparticle-web-sdk/commit/22490c6554bf990fe0871ea8f8c6b9ab33ade5ed))

## [2.50.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.50.0...v2.50.1) (2025-11-20)

## [2.50.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.49.0...v2.50.0) (2025-11-13)


### Features

* SDKE-221 Support hashedEmailUserIdentityType for "other" identity type ([#1052](https://github.com/mParticle/mparticle-web-sdk/issues/1052)) ([3fb8cb1](https://github.com/mParticle/mparticle-web-sdk/commit/3fb8cb123e6213d6a832a9455f5285e1c9989271))

## [2.49.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.48.0...v2.49.0) (2025-11-10)


### Features

* add BrowserStack beta suite and workflow ([#1074](https://github.com/mParticle/mparticle-web-sdk/issues/1074)) ([8c5749d](https://github.com/mParticle/mparticle-web-sdk/commit/8c5749d42bdfe3c4a2ef0ca8e58d17705132218e))

## [2.48.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.47.1...v2.48.0) (2025-10-27)


### Features

* Add performance timing for SDK start measurement ([#1101](https://github.com/mParticle/mparticle-web-sdk/issues/1101)) ([3dbbffe](https://github.com/mParticle/mparticle-web-sdk/commit/3dbbffe3c5279aa4d17b639a28473c9e9fb4fcec))

## [2.47.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.47.0...v2.47.1) (2025-10-06)

## [2.47.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.46.0...v2.47.0) (2025-10-01)


### Bug Fixes

* SDKE-317 Call deferred methods on Rokt Manager instead of kit ([#1076](https://github.com/mParticle/mparticle-web-sdk/issues/1076)) ([3a0643b](https://github.com/mParticle/mparticle-web-sdk/commit/3a0643b13ce1d7ade12be85fa9d87ac5278fe158))


### Features

* added DisabledVault to disable id-cache when noFunctional is set ([#1072](https://github.com/mParticle/mparticle-web-sdk/issues/1072)) ([8187d72](https://github.com/mParticle/mparticle-web-sdk/commit/8187d726aac79493a1a6c5891eaa23823ca7bf52))
* added noFunctional in batchUploader to disable offline storage ([#1063](https://github.com/mParticle/mparticle-web-sdk/issues/1063)) ([97dd88a](https://github.com/mParticle/mparticle-web-sdk/commit/97dd88aa20938f2976552c86c6db774d4b6c1023))
* disable session cookie/localStorage when noFunctional is set ([#1070](https://github.com/mParticle/mparticle-web-sdk/issues/1070)) ([edb2e61](https://github.com/mParticle/mparticle-web-sdk/commit/edb2e61825ffacd2ca0b444c4a9d730cd9c95590))
* disable time tracking when noTargeting is set to true ([#1064](https://github.com/mParticle/mparticle-web-sdk/issues/1064)) ([71c891c](https://github.com/mParticle/mparticle-web-sdk/commit/71c891c703353451aaad712d2e7d25722cb9f641))

## [2.46.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.45.0...v2.46.0) (2025-09-17)


### Features

* added only rokt, all, none click ids when collectClickIdV2Enabl… ([#1062](https://github.com/mParticle/mparticle-web-sdk/issues/1062)) ([99982ac](https://github.com/mParticle/mparticle-web-sdk/commit/99982ac8d648a138d161caf507e0be256b55e488))

## [2.45.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.44.0...v2.45.0) (2025-09-15)


### Features

* add use method for rokt kit ([#1067](https://github.com/mParticle/mparticle-web-sdk/issues/1067)) ([bdcd4c5](https://github.com/mParticle/mparticle-web-sdk/commit/bdcd4c52cf74ce9688725a588c811aafe4aee19a))
* added noFunctional and noTargeting flags ([#1059](https://github.com/mParticle/mparticle-web-sdk/issues/1059)) ([9235483](https://github.com/mParticle/mparticle-web-sdk/commit/9235483a77b92000c820809cc77a6d16c4389ff5))

## [2.44.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.43.3...v2.44.0) (2025-09-02)


### Features

* Map events to an attribute flag for selectPlacements ([#1060](https://github.com/mParticle/mparticle-web-sdk/issues/1060)) ([35ede2e](https://github.com/mParticle/mparticle-web-sdk/commit/35ede2e45d38f71b82f5498c0a22240daee609ed))

## [2.43.3](https://github.com/mParticle/mparticle-web-sdk/compare/v2.43.2...v2.43.3) (2025-08-22)


### Bug Fixes

* Update BatchUploader to include integration attributes and custom flags in AST events ([#1058](https://github.com/mParticle/mparticle-web-sdk/issues/1058)) ([46c91e6](https://github.com/mParticle/mparticle-web-sdk/commit/46c91e6cb7e885c434b6344636c34f175fa36ece))

## [2.43.2](https://github.com/mParticle/mparticle-web-sdk/compare/v2.43.1...v2.43.2) (2025-08-12)


### Bug Fixes

* Refactor RoktManager with deferred call handling and message queue processing ([#1051](https://github.com/mParticle/mparticle-web-sdk/issues/1051)) ([a8b8cbc](https://github.com/mParticle/mparticle-web-sdk/commit/a8b8cbc7075ba89214775eda704e79296ffbe16e))

## [2.43.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.43.0...v2.43.1) (2025-07-21)


### Bug Fixes

* fire identify call if config identities differ from current user ([#1046](https://github.com/mParticle/mparticle-web-sdk/issues/1046)) ([d424ef6](https://github.com/mParticle/mparticle-web-sdk/commit/d424ef644180d922377f718d02e5e903d41cee41))

## [2.43.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.42.0...v2.43.0) (2025-06-10)


### Features

* Add domain to RoktManager to support CNAME for Rokt ([#1039](https://github.com/mParticle/mparticle-web-sdk/issues/1039)) ([5ad8831](https://github.com/mParticle/mparticle-web-sdk/commit/5ad88318ead7422c38413afc7c6c58569fb4c59e))

## [2.42.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.41.1...v2.42.0) (2025-06-04)


### Features

* Expose config.domain for easier CNAME configuration ([#1037](https://github.com/mParticle/mparticle-web-sdk/issues/1037)) ([cc859d7](https://github.com/mParticle/mparticle-web-sdk/commit/cc859d7770b7b742336642e4de473ec64362273f))

## [2.41.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.41.0...v2.41.1) (2025-06-03)


### Bug Fixes

* Revise sandbox setting ([#1036](https://github.com/mParticle/mparticle-web-sdk/issues/1036)) ([e768139](https://github.com/mParticle/mparticle-web-sdk/commit/e768139092f9c8d85482477519ae0ff5dcddb16b))

## [2.41.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.40.0...v2.41.0) (2025-06-02)


### Bug Fixes

* Initialize Rokt before processing forwarders ([#1034](https://github.com/mParticle/mparticle-web-sdk/issues/1034)) ([cf09cd0](https://github.com/mParticle/mparticle-web-sdk/commit/cf09cd06dba53491431205dd35cf860d592e40d2))


### Features

* Expose Rokt launcher config options ([#1033](https://github.com/mParticle/mparticle-web-sdk/issues/1033)) ([c2d25af](https://github.com/mParticle/mparticle-web-sdk/commit/c2d25af45115109ea1e6e9474ffdfa007c8b3e50))

## [2.40.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.39.1...v2.40.0) (2025-05-27)


### Features

* Fire identify in RoktManager if user email is different from selectPlacements email ([#1032](https://github.com/mParticle/mparticle-web-sdk/issues/1032)) ([1e3c824](https://github.com/mParticle/mparticle-web-sdk/commit/1e3c824fdb5b8230841f1a9a75c3cd1dd9f7d092))

## [2.39.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.39.0...v2.39.1) (2025-05-19)


### Bug Fixes

* Remove case sesitivity from query params for integration captures ([#1031](https://github.com/mParticle/mparticle-web-sdk/issues/1031)) ([d1e86d4](https://github.com/mParticle/mparticle-web-sdk/commit/d1e86d4e32c7c0d0a3a0203ef20d068f88b7659d))

## [2.39.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.38.1...v2.39.0) (2025-05-05)


### Bug Fixes

* Add Rokt hashAttributes and setExtensionData to snippet.js ([#1028](https://github.com/mParticle/mparticle-web-sdk/issues/1028)) ([7c30759](https://github.com/mParticle/mparticle-web-sdk/commit/7c30759e38b3196415d2143b3e3a4e39dfe8693d))


### Features

* Add setExtensionData method to RoktManager ([#1025](https://github.com/mParticle/mparticle-web-sdk/issues/1025)) ([d98e83f](https://github.com/mParticle/mparticle-web-sdk/commit/d98e83fe3b4e57b68e604ecb5016bdf9faada218))

## [2.38.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.38.0...v2.38.1) (2025-04-28)


### Bug Fixes

* Add try/catch logic for getCookie to prevent crashes on web extensions ([#1024](https://github.com/mParticle/mparticle-web-sdk/issues/1024)) ([4ac50cc](https://github.com/mParticle/mparticle-web-sdk/commit/4ac50cc3c65356faf8cc7c03902b79c61f946502))
* Add try/catch to getCookies util function ([#1027](https://github.com/mParticle/mparticle-web-sdk/issues/1027)) ([d143c39](https://github.com/mParticle/mparticle-web-sdk/commit/d143c395a841bc1565c8bb128bbc4dd9b2d4b5c2))
* Update Placement Attributes Mapping ([#1026](https://github.com/mParticle/mparticle-web-sdk/issues/1026)) ([9ecf540](https://github.com/mParticle/mparticle-web-sdk/commit/9ecf5401977e05804f5e1dbe6e1e8066cacc68bc))

## [2.38.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.37.0...v2.38.0) (2025-04-22)


### Features

* Add hashAttributes method to RoktManager ([#1021](https://github.com/mParticle/mparticle-web-sdk/issues/1021)) ([4f4b168](https://github.com/mParticle/mparticle-web-sdk/commit/4f4b168a6b383ca1234320e2f9bc115d62fa4837))

## [2.37.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.36.0...v2.37.0) (2025-04-16)


### Features

* Add select placement attributes to current user ([#1019](https://github.com/mParticle/mparticle-web-sdk/issues/1019)) ([1048fdf](https://github.com/mParticle/mparticle-web-sdk/commit/1048fdf908743406556f800f763290236c5d59e1))
* Add support for sandbox mode via selectPlacements ([#1015](https://github.com/mParticle/mparticle-web-sdk/issues/1015)) ([d1373c6](https://github.com/mParticle/mparticle-web-sdk/commit/d1373c69ad19ce2882de92a10d78079ad1e96b9a))
* Add user attribute mapping to Rokt Manager ([#1018](https://github.com/mParticle/mparticle-web-sdk/issues/1018)) ([99c9b54](https://github.com/mParticle/mparticle-web-sdk/commit/99c9b54f1f9160752ed7d6636755b980d4201321))

## [2.36.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.35.2...v2.36.0) (2025-04-03)


### Features

* Add User Filtering for Rokt Wrapper ([#1007](https://github.com/mParticle/mparticle-web-sdk/issues/1007)) ([8f0ecd3](https://github.com/mParticle/mparticle-web-sdk/commit/8f0ecd323c3e8915bcb21fa01d2a4be2cf2528ea))

## [2.35.2](https://github.com/mParticle/mparticle-web-sdk/compare/v2.35.1...v2.35.2) (2025-03-25)


### Bug Fixes

* Update Rokt Click ID ([#1008](https://github.com/mParticle/mparticle-web-sdk/issues/1008)) ([03d7aff](https://github.com/mParticle/mparticle-web-sdk/commit/03d7affeae70239199f31cbdd415ff1fb64c7f75))

## [2.35.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.35.0...v2.35.1) (2025-03-20)


### Bug Fixes

* Fix context reference in PreInit.processPreloadedItem ([#1005](https://github.com/mParticle/mparticle-web-sdk/issues/1005)) ([23a1ea5](https://github.com/mParticle/mparticle-web-sdk/commit/23a1ea57871ba1976926e2a9be50f2dd4e6fcf73))

## [2.35.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.34.0...v2.35.0) (2025-03-18)


### Bug Fixes

* Add Rokt Wrapper Methods to snippet.js ([#997](https://github.com/mParticle/mparticle-web-sdk/issues/997)) ([49202b3](https://github.com/mParticle/mparticle-web-sdk/commit/49202b3973a5de5403d64790ca400d85c84b93b1))
* adds native collection of snap click ID ([#989](https://github.com/mParticle/mparticle-web-sdk/issues/989)) ([92945a9](https://github.com/mParticle/mparticle-web-sdk/commit/92945a94af275b820db68985f5aa41ab019a0562))


### Features

* Fire background AST events on page transitions if feature flag enabled ([#991](https://github.com/mParticle/mparticle-web-sdk/issues/991)) ([147bad2](https://github.com/mParticle/mparticle-web-sdk/commit/147bad2da1c0f32a769b079d3d7b3eee4c9a8872))

## [2.34.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.33.1...v2.34.0) (2025-03-15)


### Features

* Add Rokt Wrapper ([#994](https://github.com/mParticle/mparticle-web-sdk/issues/994)) ([04d1efc](https://github.com/mParticle/mparticle-web-sdk/commit/04d1efcff1b64c6fb7fe1e543dbf8c7e00ccc607))

## [2.33.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.33.0...v2.33.1) (2025-02-25)


### Bug Fixes

* Add failsafes for queryStringParser ([#983](https://github.com/mParticle/mparticle-web-sdk/issues/983)) ([1c771fd](https://github.com/mParticle/mparticle-web-sdk/commit/1c771fd1e9edfaf1809f7bad10f7cbc2711a65fa))
* Add Rokt Click ID for Integration Capture ([#985](https://github.com/mParticle/mparticle-web-sdk/issues/985)) ([f5026f9](https://github.com/mParticle/mparticle-web-sdk/commit/f5026f940cbb791e4bb25118eae54240580fd520))
* Update TOS local storage key ([#987](https://github.com/mParticle/mparticle-web-sdk/issues/987)) ([32503f9](https://github.com/mParticle/mparticle-web-sdk/commit/32503f932c7dbb26dcbe494410ae881d00bb65da))

## [2.33.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.32.5...v2.33.0) (2025-02-13)


### Features

* Add time on site ([#975](https://github.com/mParticle/mparticle-web-sdk/issues/975)) ([3645120](https://github.com/mParticle/mparticle-web-sdk/commit/364512039eb34c511879a7c19746d0da6b28d7a7))

## [2.32.5](https://github.com/mParticle/mparticle-web-sdk/compare/v2.32.4...v2.32.5) (2025-02-13)


### Bug Fixes

* Support numbers in vault ([#981](https://github.com/mParticle/mparticle-web-sdk/issues/981)) ([04ca2ab](https://github.com/mParticle/mparticle-web-sdk/commit/04ca2abc2de7b404f8877bbeecc20fd4fbf3160d))

## [2.32.4](https://github.com/mParticle/mparticle-web-sdk/compare/v2.32.3...v2.32.4) (2025-02-10)


### Bug Fixes

* Update new mParticleInstance instantiation ([#974](https://github.com/mParticle/mparticle-web-sdk/issues/974)) ([fa9e65e](https://github.com/mParticle/mparticle-web-sdk/commit/fa9e65ea9450db5f583ddf6355b9b648a7db4f2b))

## [2.32.3](https://github.com/mParticle/mparticle-web-sdk/compare/v2.32.2...v2.32.3) (2025-02-03)

## [2.32.2](https://github.com/mParticle/mparticle-web-sdk/compare/v2.32.1...v2.32.2) (2025-01-27)

## [2.32.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.32.0...v2.32.1) (2025-01-21)

## [2.32.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.31.1...v2.32.0) (2025-01-14)


### Features

* Add support for TikTok Click and Cookie Ids ([#956](https://github.com/mParticle/mparticle-web-sdk/issues/956)) ([d84d759](https://github.com/mParticle/mparticle-web-sdk/commit/d84d759fcffe11e6494f9de16e2e334f593f74b6))

## [2.31.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.31.0...v2.31.1) (2025-01-06)


### Bug Fixes

* Check for uploader to prevent errors when calling upload() too early ([#938](https://github.com/mParticle/mparticle-web-sdk/issues/938)) ([4342b0a](https://github.com/mParticle/mparticle-web-sdk/commit/4342b0a6f9089d8694686afa48e1f46906398997))
* Forward user attributes to kits properly when kit blocking is enabled and unplanned UAs are allowed ([#947](https://github.com/mParticle/mparticle-web-sdk/issues/947)) ([fdbc6ba](https://github.com/mParticle/mparticle-web-sdk/commit/fdbc6baf509f4816bcc835e1b5b7105d40faa05e))

## [2.31.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.30.4...v2.31.0) (2024-12-11)


### Features

* Add support for Google Click Ids ([#955](https://github.com/mParticle/mparticle-web-sdk/issues/955)) ([#957](https://github.com/mParticle/mparticle-web-sdk/issues/957)) ([3df8d84](https://github.com/mParticle/mparticle-web-sdk/commit/3df8d8435129874bbf0f1a9daf1e7772843c5442))

## [2.30.4](https://github.com/mParticle/mparticle-web-sdk/compare/v2.30.3...v2.30.4) (2024-11-05)


### Bug Fixes

* Move ready queue processing after identity request ([#933](https://github.com/mParticle/mparticle-web-sdk/issues/933)) ([678ccb7](https://github.com/mParticle/mparticle-web-sdk/commit/678ccb7fd97e25e15bac572c3cb899a3af23b976))

## [2.30.3](https://github.com/mParticle/mparticle-web-sdk/compare/v2.30.2...v2.30.3) (2024-11-05)

## [2.30.2](https://github.com/mParticle/mparticle-web-sdk/compare/v2.30.1...v2.30.2) (2024-10-28)


### Bug Fixes

* Support capturing click ids as custom flags in commerce events ([#939](https://github.com/mParticle/mparticle-web-sdk/issues/939)) ([6fb2476](https://github.com/mParticle/mparticle-web-sdk/commit/6fb2476aa617e9a861280c02d09c0d21555d510c))

## [2.30.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.30.0...v2.30.1) (2024-10-15)


### Bug Fixes

* Check for window.screen when setting device_info ([#930](https://github.com/mParticle/mparticle-web-sdk/issues/930)) ([7ce742f](https://github.com/mParticle/mparticle-web-sdk/commit/7ce742fe7675ed6aab3db6cfd270d5e86cb02420))


## [2.30.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.29.0...v2.30.0) (2024-10-11)


### Bug Fixes

* Handle cases where window.screen is unavailable ([#929](https://github.com/mParticle/mparticle-web-sdk/issues/929)) ([6d042df](https://github.com/mParticle/mparticle-web-sdk/commit/6d042df636edfad2d84c1c2440734479d969c058))


### Features

* Replace XHR in IdentityApiClient with AsyncUploader ([#909](https://github.com/mParticle/mparticle-web-sdk/issues/909)) ([9526e3a](https://github.com/mParticle/mparticle-web-sdk/commit/9526e3a0a8e02975655a5bf49674904a882be0b2))

## [2.29.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.28.3...v2.29.0) (2024-10-08)


### Bug Fixes

* Fix typo in identity interface ([#923](https://github.com/mParticle/mparticle-web-sdk/issues/923)) ([f1e0ec9](https://github.com/mParticle/mparticle-web-sdk/commit/f1e0ec96f09995e7933400cbefbb06bc376b49da))


### Features

* Capture Integration Ids and assign to events ([#926](https://github.com/mParticle/mparticle-web-sdk/issues/926)) ([a916262](https://github.com/mParticle/mparticle-web-sdk/commit/a91626295abbc55f1dfd05069e7a5c676d9f86bc))

## [2.28.3](https://github.com/mParticle/mparticle-web-sdk/compare/v2.28.2...v2.28.3) (2024-09-16)


### Bug Fixes

* Reject xhr only on errors ([#917](https://github.com/mParticle/mparticle-web-sdk/issues/917)) ([1d6cbdd](https://github.com/mParticle/mparticle-web-sdk/commit/1d6cbdd74a9b2d11c087c3f917898450c4b0697e))

## [2.28.2](https://github.com/mParticle/mparticle-web-sdk/compare/v2.28.1...v2.28.2) (2024-09-11)


### Bug Fixes

* Remove XHR References from Identity Utils ([#905](https://github.com/mParticle/mparticle-web-sdk/issues/905)) ([8beebc7](https://github.com/mParticle/mparticle-web-sdk/commit/8beebc7be5379eacbbf91b3ece2b9f85fbfcdfcb))

## [2.28.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.28.0...v2.28.1) (2024-09-04)

## [2.28.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.27.0...v2.28.0) (2024-08-26)


### Features

* Refactor usage of XHR for Config API ([#898](https://github.com/mParticle/mparticle-web-sdk/issues/898)) ([0b6fae6](https://github.com/mParticle/mparticle-web-sdk/commit/0b6fae68a6d499444736308b9fc00bf8d08d6706))

## [2.27.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.26.10...v2.27.0) (2024-08-13)


### Bug Fixes

* Respect directUrlRouting flag in self hosted environments ([#900](https://github.com/mParticle/mparticle-web-sdk/issues/900)) ([ae07504](https://github.com/mParticle/mparticle-web-sdk/commit/ae075040955b99af0e8052217c9b565f1e545eca))


### Features

* Enable passing sourceMessageId to logProductAction ([#901](https://github.com/mParticle/mparticle-web-sdk/issues/901)) ([3b10cb1](https://github.com/mParticle/mparticle-web-sdk/commit/3b10cb1f9e08b644dd3ddb880d48d05e0ef7cc07))

## [2.26.10](https://github.com/mParticle/mparticle-web-sdk/compare/v2.26.9...v2.26.10) (2024-06-18)

## [2.26.9](https://github.com/mParticle/mparticle-web-sdk/compare/v2.26.8...v2.26.9) (2024-06-11)

## [2.26.8](https://github.com/mParticle/mparticle-web-sdk/compare/v2.26.7...v2.26.8) (2024-06-04)

## [2.26.7](https://github.com/mParticle/mparticle-web-sdk/compare/v2.26.6...v2.26.7) (2024-05-29)

## [2.26.6](https://github.com/mParticle/mparticle-web-sdk/compare/v2.26.5...v2.26.6) (2024-05-28)

## [2.26.5](https://github.com/mParticle/mparticle-web-sdk/compare/v2.26.4...v2.26.5) (2024-05-22)

## [2.26.4](https://github.com/mParticle/mparticle-web-sdk/compare/v2.26.3...v2.26.4) (2024-05-13)

## [2.26.3](https://github.com/mParticle/mparticle-web-sdk/compare/v2.26.2...v2.26.3) (2024-04-29)


### Reverts

* "refactor: Refactor ParseIdentityResponse Workflow ([#864](https://github.com/mParticle/mparticle-web-sdk/issues/864))" ([#879](https://github.com/mParticle/mparticle-web-sdk/issues/879)) ([39163d9](https://github.com/mParticle/mparticle-web-sdk/commit/39163d9a73e938354fb5b81b8498f9fc9723afad))

## [2.26.2](https://github.com/mParticle/mparticle-web-sdk/compare/v2.26.1...v2.26.2) (2024-04-23)

## [2.26.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.26.0...v2.26.1) (2024-04-22)

## [2.26.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.25.3...v2.26.0) (2024-04-15)


### Bug Fixes

* Implement audience API feature flag ([#865](https://github.com/mParticle/mparticle-web-sdk/issues/865)) ([faa4520](https://github.com/mParticle/mparticle-web-sdk/commit/faa45205f788b610bdd8418996a8a9aa58c38b58))
* Migrate First and Last Seen Time Setters and Getters to Store ([#856](https://github.com/mParticle/mparticle-web-sdk/issues/856)) ([86a9535](https://github.com/mParticle/mparticle-web-sdk/commit/86a953537660ef23a09811bfc7fa8cf1e8854f44))
* Update audience logic to new backend response ([#844](https://github.com/mParticle/mparticle-web-sdk/issues/844)) ([8a63045](https://github.com/mParticle/mparticle-web-sdk/commit/8a630459f0542e9995ddaf7402e47ba56c8ae423))
* Update url to nativesdks and update server response ([#863](https://github.com/mParticle/mparticle-web-sdk/issues/863)) ([9e46cef](https://github.com/mParticle/mparticle-web-sdk/commit/9e46cef67ade9e1c682d09d6438f330f2be9fbbd))


### Features

* Implement fetching user audiences ([#841](https://github.com/mParticle/mparticle-web-sdk/issues/841)) ([93a7fb7](https://github.com/mParticle/mparticle-web-sdk/commit/93a7fb7ce93d2f28bfc7699bae82cf755de84c3c))

## [2.25.3](https://github.com/mParticle/mparticle-web-sdk/compare/v2.25.2...v2.25.3) (2024-04-08)


### Bug Fixes

* Migrate deviceId methods to Store ([#855](https://github.com/mParticle/mparticle-web-sdk/issues/855)) ([ccb0dbe](https://github.com/mParticle/mparticle-web-sdk/commit/ccb0dbe44b742a41988c38afc25ee691dbc76bed))

## [2.25.2](https://github.com/mParticle/mparticle-web-sdk/compare/v2.25.1...v2.25.2) (2024-04-01)


### Bug Fixes

* Combine End Session Logging Messaging flow ([#848](https://github.com/mParticle/mparticle-web-sdk/issues/848)) ([a2c902d](https://github.com/mParticle/mparticle-web-sdk/commit/a2c902d4ed1f51cc214c31e5f262bd89e0513863))
* Create a simple merge object utility ([#849](https://github.com/mParticle/mparticle-web-sdk/issues/849)) ([61e82da](https://github.com/mParticle/mparticle-web-sdk/commit/61e82daa8b4c5797d77952e1bb2f8992fab20058))

## [2.25.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.25.0...v2.25.1) (2024-02-06)


### Bug Fixes

* Only cache mpid and is_loggeed_in from xhr.responseText ([#838](https://github.com/mParticle/mparticle-web-sdk/issues/838)) ([dd1920f](https://github.com/mParticle/mparticle-web-sdk/commit/dd1920ff5928b3825fb4367e21aa0d03035a6081))

## [2.25.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.24.0...v2.25.0) (2024-01-29)


### Features

* Implement identity caching ([#834](https://github.com/mParticle/mparticle-web-sdk/issues/834)) ([04514ec](https://github.com/mParticle/mparticle-web-sdk/commit/04514ec9ab06d20958426dcb66f2589a58044a17))

## [2.24.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.23.9...v2.24.0) (2024-01-09)


### Features

* Support direct url routing from config ([#797](https://github.com/mParticle/mparticle-web-sdk/issues/797)) ([#801](https://github.com/mParticle/mparticle-web-sdk/issues/801)) ([ffddbc4](https://github.com/mParticle/mparticle-web-sdk/commit/ffddbc4127e465dea4d35eef2a9948e79c199808))

## [2.23.9](https://github.com/mParticle/mparticle-web-sdk/compare/v2.23.8...v2.23.9) (2024-01-08)

## [2.23.8](https://github.com/mParticle/mparticle-web-sdk/compare/v2.23.7...v2.23.8) (2024-01-02)


### Bug Fixes

* Add filtered user identities to identity complete methods ([#816](https://github.com/mParticle/mparticle-web-sdk/issues/816)) ([715e217](https://github.com/mParticle/mparticle-web-sdk/commit/715e217cb8c630dfaefddc136eaa2150a53a5036))
* Replace identify method strings with constants ([#817](https://github.com/mParticle/mparticle-web-sdk/issues/817)) ([1bca974](https://github.com/mParticle/mparticle-web-sdk/commit/1bca9744567f12714aa8900c79a5232fe972c64b))

## [2.23.7](https://github.com/mParticle/mparticle-web-sdk/compare/v2.23.6...v2.23.7) (2023-10-23)


### Bug Fixes

* Prevent immediate upload for UserAttributeChange Events ([#793](https://github.com/mParticle/mparticle-web-sdk/issues/793)) ([2f0c5ac](https://github.com/mParticle/mparticle-web-sdk/commit/2f0c5ac8af559bf4a15c984f981123358b8488d0))
* Respect sideloaded kit filter dictionaries ([#792](https://github.com/mParticle/mparticle-web-sdk/issues/792)) ([91b6afa](https://github.com/mParticle/mparticle-web-sdk/commit/91b6afaa36644689dd19e0515701c87d1d8c2dbd))

## [2.23.6](https://github.com/mParticle/mparticle-web-sdk/compare/v2.23.5...v2.23.6) (2023-10-17)


### Bug Fixes

* Remove slugify dependency ([#786](https://github.com/mParticle/mparticle-web-sdk/issues/786)) ([8346bdc](https://github.com/mParticle/mparticle-web-sdk/commit/8346bdc4f3f8e102011952fce89c89e72d6f30d7))

## [2.23.5](https://github.com/mParticle/mparticle-web-sdk/compare/v2.23.4...v2.23.5) (2023-10-09)


### Bug Fixes

* Prevent Batches from sendBeacon from being stored offline ([#784](https://github.com/mParticle/mparticle-web-sdk/issues/784)) ([defed0a](https://github.com/mParticle/mparticle-web-sdk/commit/defed0abab667a08b2834809f5a57efb3e3fcd76))

## [2.23.4](https://github.com/mParticle/mparticle-web-sdk/compare/v2.23.3...v2.23.4) (2023-09-25)


### Bug Fixes

* Update snippet to support snippet version pinning ([#778](https://github.com/mParticle/mparticle-web-sdk/issues/778)) ([1152cf5](https://github.com/mParticle/mparticle-web-sdk/commit/1152cf5efbdaee3d141af786c32dbcaa0c886e70))

## [2.23.3](https://github.com/mParticle/mparticle-web-sdk/compare/v2.23.2...v2.23.3) (2023-09-19)

## [2.23.2](https://github.com/mParticle/mparticle-web-sdk/compare/v2.23.1...v2.23.2) (2023-07-17)

## [2.23.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.23.0...v2.23.1) (2023-07-10)


### Bug Fixes

* Rename is_using_sideloaded_kits to sideloaded_kits_count ([#646](https://github.com/mParticle/mparticle-web-sdk/issues/646)) ([98d868c](https://github.com/mParticle/mparticle-web-sdk/commit/98d868c8b91cc3ca39cf399098428542bb6e0768))

## [2.23.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.22.1...v2.23.0) (2023-06-26)


### Features

* Support config-provided suffix in kit initialization ([#617](https://github.com/mParticle/mparticle-web-sdk/issues/617)) ([1052f51](https://github.com/mParticle/mparticle-web-sdk/commit/1052f517f35ff7312c3195e52129c8ab05467783))

## [2.22.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.22.0...v2.22.1) (2023-06-12)


### Bug Fixes

* Add Sideloaded Kit flag to Batches ([#613](https://github.com/mParticle/mparticle-web-sdk/issues/613)) ([13a113b](https://github.com/mParticle/mparticle-web-sdk/commit/13a113b8e35ea0b43e4b352b3853f8a4156eb0c9))
* Revise priority of device id when initializing state ([#618](https://github.com/mParticle/mparticle-web-sdk/issues/618)) ([b71f746](https://github.com/mParticle/mparticle-web-sdk/commit/b71f746532ed542df6bb109e329ad63e5b96bf27))

## [2.22.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.21.2...v2.22.0) (2023-06-05)


### Bug Fixes

* Resolve flakey cookie sync tests ([#572](https://github.com/mParticle/mparticle-web-sdk/issues/572)) ([8f2b750](https://github.com/mParticle/mparticle-web-sdk/commit/8f2b750d77b833b64e1323db84bf764b2420d15f))


### Features

* Add MPSideloadedKit class ([#564](https://github.com/mParticle/mparticle-web-sdk/issues/564)) ([252a2ce](https://github.com/mParticle/mparticle-web-sdk/commit/252a2ceba00f72690abe4809e572c06be7fd330c))
* Expose MPSideloadedKit class to public API ([#568](https://github.com/mParticle/mparticle-web-sdk/issues/568)) ([47a9186](https://github.com/mParticle/mparticle-web-sdk/commit/47a9186d38a99e2821e00bdf8eeab5121b2211f1))

## [2.21.2](https://github.com/mParticle/mparticle-web-sdk/compare/v2.21.1...v2.21.2) (2023-05-15)

## [2.21.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.21.0...v2.21.1) (2023-05-02)


### Bug Fixes

* Remove legacy migrations module ([#500](https://github.com/mParticle/mparticle-web-sdk/issues/500)) ([3132563](https://github.com/mParticle/mparticle-web-sdk/commit/313256321d1c71bade1741830f28be943f8ae669))

## [2.21.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.20.3...v2.21.0) (2023-04-18)


### Features

* Add Offline Storage for Events and Batches via Feature Flag ([#402](https://github.com/mParticle/mparticle-web-sdk/issues/402)) ([218bbf5](https://github.com/mParticle/mparticle-web-sdk/commit/218bbf58f75165e4f0fc5459193c50a9db132f2a))

## [2.20.3](https://github.com/mParticle/mparticle-web-sdk/compare/v2.20.2...v2.20.3) (2023-04-10)


### Bug Fixes

* Revert 2.20.2 ([#491](https://github.com/mParticle/mparticle-web-sdk/issues/491)) ([38dddf9](https://github.com/mParticle/mparticle-web-sdk/commit/38dddf921fc6bd1954effa787989cff6fbd978f5)), closes [#489](https://github.com/mParticle/mparticle-web-sdk/issues/489)

## [2.20.2](https://github.com/mParticle/mparticle-web-sdk/compare/v2.20.1...v2.20.2) (2023-04-05)

### Bug Fixes

-   Revert 2.20.1 ([#489](https://github.com/mParticle/mparticle-web-sdk/issues/489)) ([0607dab](https://github.com/mParticle/mparticle-web-sdk/commit/0607dab4e9b754de5d7ebc4fd54205a00b2659af)), closes [#485](https://github.com/mParticle/mparticle-web-sdk/issues/485)

## [2.20.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.20.0...v2.20.1) (2023-04-05)

## [2.20.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.19.3...v2.20.0) (2023-03-15)


### Features

* Support sideloaded kits ([#395](https://github.com/mParticle/mparticle-web-sdk/issues/395)) ([aa86073](https://github.com/mParticle/mparticle-web-sdk/commit/aa86073adc768a448b7d443101fd7f086cb34518))

## [2.19.3](https://github.com/mParticle/mparticle-web-sdk/compare/v2.19.2...v2.19.3) (2023-03-08)


### Bug Fixes

* removeUserAttribute and forwarder filters fix ([#391](https://github.com/mParticle/mparticle-web-sdk/issues/391)) ([838f267](https://github.com/mParticle/mparticle-web-sdk/commit/838f267c858d56bf5a75b0f1f3a19f1bac4fbc79))
* Verify Batches and events are uploaded in order of creation ([#394](https://github.com/mParticle/mparticle-web-sdk/issues/394)) ([8553331](https://github.com/mParticle/mparticle-web-sdk/commit/8553331fa7e53e9c59901e98a5f45519b2f7d533))

## [2.19.2](https://github.com/mParticle/mparticle-web-sdk/compare/v2.19.1...v2.19.2) (2023-03-03)


### Bug Fixes

* Revert "refactor: Modify BatchUploader to use promises for individual uploads ([#385](https://github.com/mParticle/mparticle-web-sdk/issues/385))" ([#398](https://github.com/mParticle/mparticle-web-sdk/issues/398)) ([bc9de3a](https://github.com/mParticle/mparticle-web-sdk/commit/bc9de3a6dc9a43e62ac2c53c4897a4b02eb5875f))

## [2.19.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.19.0...v2.19.1) (2023-02-16)

## [2.19.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.18.3...v2.19.0) (2023-02-08)


### Features

* Add Persistence Wrapper ([#388](https://github.com/mParticle/mparticle-web-sdk/issues/388)) ([f4bc3d6](https://github.com/mParticle/mparticle-web-sdk/commit/f4bc3d6548451d0167d6dffb7da73e574a44a069))

## [2.18.3](https://github.com/mParticle/mparticle-web-sdk/compare/v2.18.2...v2.18.3) (2023-02-01)


### Bug Fixes

* use currentUser consent state as backup if missing in last event ([#384](https://github.com/mParticle/mparticle-web-sdk/issues/384)) ([9493faa](https://github.com/mParticle/mparticle-web-sdk/commit/9493faa67da415ff54eb18ec001bdef537b3cca5))

## [2.18.2](https://github.com/mParticle/mparticle-web-sdk/compare/v2.18.1...v2.18.2) (2023-01-25)


### Bug Fixes

* Add wrapper SDK name/version setter for diagnostics ([#376](https://github.com/mParticle/mparticle-web-sdk/issues/376)) ([727e8e2](https://github.com/mParticle/mparticle-web-sdk/commit/727e8e2abed705041930cd13ba43204e5d8c2b32))

## [2.18.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.18.0...v2.18.1) (2023-01-04)


### Bug Fixes

* Fix Firefox Runner and Remove references to node 12 ([#369](https://github.com/mParticle/mparticle-web-sdk/issues/369)) ([083672f](https://github.com/mParticle/mparticle-web-sdk/commit/083672f8d5056f88c2362e2eab42e92762c17b5d))
* Prevent Batches from queuing empty events ([#367](https://github.com/mParticle/mparticle-web-sdk/issues/367)) ([4bf8ef9](https://github.com/mParticle/mparticle-web-sdk/commit/4bf8ef96e2cd130e3a9ff83e14047c63987c694f))

## [2.18.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.17.4...v2.18.0) (2022-11-08)


### Bug Fixes

* Process queued events after there are no more integration delays ([#365](https://github.com/mParticle/mparticle-web-sdk/issues/365)) ([99910c7](https://github.com/mParticle/mparticle-web-sdk/commit/99910c79849063adcf922c588d6b96bcc984c9f3))


### Features

* Expose getEnvironment() for mParticle Instance ([#366](https://github.com/mParticle/mparticle-web-sdk/issues/366)) ([378b894](https://github.com/mParticle/mparticle-web-sdk/commit/378b8948cc77edc71625cd07b21a3613a6300ea2))

## [2.17.4](https://github.com/mParticle/mparticle-web-sdk/compare/v2.17.3...v2.17.4) (2022-10-11)

## [2.17.3](https://github.com/mParticle/mparticle-web-sdk/compare/v2.17.2...v2.17.3) (2022-10-03)


### Bug Fixes

* Check for undefined rather than falsey values for UAC events ([#361](https://github.com/mParticle/mparticle-web-sdk/issues/361)) ([2514055](https://github.com/mParticle/mparticle-web-sdk/commit/2514055e2ba7f0dc1b3030a187bafba49b72dbd7))

## [2.17.2](https://github.com/mParticle/mparticle-web-sdk/compare/v2.17.1...v2.17.2) (2022-09-14)


### Bug Fixes

* Update last event sent timestamp for batch uploads ([#360](https://github.com/mParticle/mparticle-web-sdk/issues/360)) ([4cbb3c5](https://github.com/mParticle/mparticle-web-sdk/commit/4cbb3c55b2702da35dc79db195607ff00aee4f2f))

## [2.17.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.17.0...v2.17.1) (2022-08-25)

## [2.17.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.16.3...v2.17.0) (2022-08-23)


### Features

* Add custom logger to kits ([#341](https://github.com/mParticle/mparticle-web-sdk/issues/341)) ([76ad737](https://github.com/mParticle/mparticle-web-sdk/commit/76ad73765942cef4ba7a355512283e097b292813))

## [2.16.3](https://github.com/mParticle/mparticle-web-sdk/compare/v2.16.2...v2.16.3) (2022-07-28)


### Bug Fixes

* prevent errors when onCreateBatch does not return a batch ([#299](https://github.com/mParticle/mparticle-web-sdk/issues/299)) ([c8f085d](https://github.com/mParticle/mparticle-web-sdk/commit/c8f085d8eaac5e8fa6cc1a01eaf70c92dc07b773))

## [2.16.2](https://github.com/mParticle/mparticle-web-sdk/compare/v2.16.1...v2.16.2) (2022-06-29)

## [2.16.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.16.0...v2.16.1) (2022-06-16)


### Bug Fixes

* Rebuild package-lock.json ([#276](https://github.com/mParticle/mparticle-web-sdk/issues/276)) ([a9c8990](https://github.com/mParticle/mparticle-web-sdk/commit/a9c899040a8b49856743a06f8b73cfa10611e232))
* Remove YUI from package.json ([#266](https://github.com/mParticle/mparticle-web-sdk/issues/266)) ([129e1d1](https://github.com/mParticle/mparticle-web-sdk/commit/129e1d1854c5d4f3ee842308340ab19634e8d71c))

## [2.16.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.15.5...v2.16.0) (2022-05-18)


### Features

* add package to batch application info ([#238](https://github.com/mParticle/mparticle-web-sdk/issues/238)) ([5e6e773](https://github.com/mParticle/mparticle-web-sdk/commit/5e6e773aaa6e4b476a7aa029db04e1b9facdb372))
* add support for client side rules ([#241](https://github.com/mParticle/mparticle-web-sdk/issues/241)) ([dc40f14](https://github.com/mParticle/mparticle-web-sdk/commit/dc40f14a0ed1cebba5ce4169fa823991be1d3202))

## [2.15.5](https://github.com/mParticle/mparticle-web-sdk/compare/v2.15.4...v2.15.5) (2022-05-11)


### Bug Fixes

* add warning of upcoming upgrade for V2 Users ([#237](https://github.com/mParticle/mparticle-web-sdk/issues/237)) ([93d1ad4](https://github.com/mParticle/mparticle-web-sdk/commit/93d1ad47f9d38c22312049913450409a1de1a7a8))

## [2.15.4](https://github.com/mParticle/mparticle-web-sdk/compare/v2.15.3...v2.15.4) (2022-05-02)


### Bug Fixes

* add UAC and UIC as upload triggers ([7576509](https://github.com/mParticle/mparticle-web-sdk/commit/75765092840fbf80752fbafd26dae7cceed03e6c))

## [2.15.3](https://github.com/mParticle/mparticle-web-sdk/compare/v2.15.2...v2.15.3) (2022-04-28)


### Bug Fixes

* revert slugify removal ([15c6af5](https://github.com/mParticle/mparticle-web-sdk/commit/15c6af591cd6d9f1ef9d665e9d0565ccc080b18d))

## [2.15.2](https://github.com/mParticle/mparticle-web-sdk/compare/v2.15.1...v2.15.2) (2022-04-27)

## [2.15.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.15.0...v2.15.1) (2022-04-20)


### Bug Fixes

* add validation to prevent null event category from sending ([#358](https://github.com/mParticle/mparticle-web-sdk/issues/358)) ([cc93497](https://github.com/mParticle/mparticle-web-sdk/commit/cc934975a196e0f5c20ab834e9f9026fbb7f53db))
* decode cookie error on special character attributes ([#365](https://github.com/mParticle/mparticle-web-sdk/issues/365)) ([9237a44](https://github.com/mParticle/mparticle-web-sdk/commit/9237a449d7eb5b7e8910ff3cd584e60929efaf9d))
* ensure sessions/AST initialize before identity callback ([#360](https://github.com/mParticle/mparticle-web-sdk/issues/360)) ([2663a57](https://github.com/mParticle/mparticle-web-sdk/commit/2663a57a23d0b478cc149d1b7361f72a3e1c68f0))

## [2.15.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.14.2...v2.15.0) (2022-03-01)


### Bug Fixes

* prevent erroneous event logging to kits when an event is not sent ([dfc0f4f](https://github.com/mParticle/mparticle-web-sdk/commit/dfc0f4f260e5e608d86d75e2f426889b8864c581))


### Features

* add API to set device id ([#341](https://github.com/mParticle/mparticle-web-sdk/issues/341)) ([b81e4d3](https://github.com/mParticle/mparticle-web-sdk/commit/b81e4d30fd502ad6d76cfc4d1f95c91602975738))
* add isInitialized to mParticle object ([5fbc9df](https://github.com/mParticle/mparticle-web-sdk/commit/5fbc9dffecaf187a08eab464428a5e75048f89d3))

## [2.14.2](https://github.com/mParticle/mparticle-web-sdk/compare/v2.14.1...v2.14.2) (2022-02-09)


### Bug Fixes

* Refactor Public methods to queue if Store is not initialized ([#311](https://github.com/mParticle/mparticle-web-sdk/issues/311)) ([27d506c](https://github.com/mParticle/mparticle-web-sdk/commit/27d506cb06d0cb4f5e50b9a7175c1113d5f42b0c))
* Update cookie sync date only upon successful cookie sync ([48d6fe1](https://github.com/mParticle/mparticle-web-sdk/commit/48d6fe179c3b9952a89661c785fb4af6ce4f8b23))
* update reusable workflow urls ([#265](https://github.com/mParticle/mparticle-web-sdk/issues/265)) ([1c334d3](https://github.com/mParticle/mparticle-web-sdk/commit/1c334d3eeccb481aa100f232146269018da2323e))

## [2.14.1](https://github.com/mParticle/mparticle-web-sdk/compare/v2.14.0...v2.14.1) (2021-09-02)


### Bug Fixes

* Add launch_referrer to event data ([cd7dc62](https://github.com/mParticle/mparticle-web-sdk/commit/cd7dc622016ebba0fd190a0d029de4c45afdbc38))
* Allow multiple promotions to be logged when calling logPromotion ([9e0dd5b](https://github.com/mParticle/mparticle-web-sdk/commit/9e0dd5b22da657d5a4274d80c38eaab64f57182d))

## [2.14.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.13.0...v2.14.0) (2021-08-04)


### Bug Fixes

* globalThis is not defined ([3a849c6](https://github.com/mParticle/mparticle-web-sdk/commit/3a849c68a284fa21eb370836accca7fb584e30dd))
* Update semantic release secret name ([0824ef5](https://github.com/mParticle/mparticle-web-sdk/commit/0824ef57e6ea795702d631051fc02d52d2b8fb6a))


### Features

* Allow scope param on user alias requests ([a864aef](https://github.com/mParticle/mparticle-web-sdk/commit/a864aefc2db11d63d57174e92b6c5965a93471a8))

## [2.13.0](https://github.com/mParticle/mparticle-web-sdk/compare/v2.12.9...v2.13.0) (2021-07-29)


### Features

* Bypass functionality when a specific config option is passed ([#159](https://github.com/mParticle/mparticle-web-sdk/issues/159)) ([2727a43](https://github.com/mParticle/mparticle-web-sdk/commit/2727a437a6d0a25481c9120b3c93fd23fb520f37))

## [2.12.9](https://github.com/mParticle/mparticle-web-sdk/compare/v2.12.8...v2.12.9) (2021-06-23)


### Bug Fixes

* Update esm/common rollup.config to prevent regenerator runtime issue ([2ff362f](https://github.com/mParticle/mparticle-web-sdk/commit/2ff362f5243659cdefd4863609c1c93d5e76fc66))

## Releases

--

#### 2020-05-06

-   Any new workspaces with JS API Keys will now batch all web events in order to save bandwidth and improve site performance. To read more about web batching see here - https://docs.mparticle.com/developers/sdk/web/getting-started#upload-interval--batching. This does not require any updates to the SDK itself. No implementation changes are required. If you have a workspace created prior to 2020-05-06 and are not yet on batching, please contact your Customer Success Manager.

#### 2.12.8 - 2021-04-06

-   Bugfix: Rename pageViewFilters to screenAttributeFilters
    Enables screen attributes to be filtered out on downstream forwarders

#### 2.12.7 - 2021-03-25

-   Bugfix - Add product impressions to kit blocking
-   Feat - Consent-based cookie-sync
-   Bugfix - Add source message id

#### 2.12.5 - 2021-02-17

-   Bugfix - Use addEventListeners for life cycle events
-   Bugfix - Set setCurrencyCode on eCommerce object

#### 2.12.4 - 2021-02-09

-   Refactor - Import version from package.json
-   Format code styling

#### 2.12.3 - 2021-01-20

-   Bugfix - update is first run to booleans
-   Bugfix - Sanitize ecommerce amounts to numbers
-   Bugfix - Set sessionStartDate to 0 instead of null
-   Bugfix - Error events - Set to null if stack trace is undefined; Add context to error events

#### 2.12.2 - 2020-11-12

-   Bugfix - Fix data plan options API
-   Bugfix - Add try/catch to cookie searching

#### 2.12.1 - 2020-11-11

-   Fix Typo in logging
-   Update identity mappings
-   Bugfix - Add check for window for node environments

#### 2.12.0 - 2020-10-29

-   Feat - Implement client side kit blocking
    You can now use Data Master to block unplanned events and attributes from being sent to client side forwarders.

#### 2.11.16 - 2020-10-26

-   Remove eventsApiModels.ts in favor of js-events npm module
-   Feat - Add event and product context to sanitized attributes
-   Add logic to handle Media Events as Custom Events
-   Add additional tests for app name change in config

#### 2.11.15 - 2020-06-30

-   Feat - Add transactionAttributes to logProductAction method signature

#### 2.11.14 - 2020-06-24

-   Bugfix - Make tagging batches with appropriate UI more robust

#### 2.11.13 - 2020-06-17

-   Bugfix - prevent null CCPA consent on events v3 endpoint

#### 2.11.12 - 2020-06-03

-   Bugfix - logProductActions of purchase/refund conform to logPurchase/logRefund

#### 2.11.11 - 2020-05-12

-   Feat - Add Other5-Other10, mobile/phone number identity types

#### 2.11.10 - 2020-04-23

-   Bugfix - Fix v3 events endpoint location payload

#### 2.11.9 - 2020-04-02

-   Bugfix - Send specific user along with UIC and UAC Events
-   Dependabot - Bump Acorn version

#### 2.11.8 - 2020-03-16

-   Don't set empty TransactionAttribute fields

#### 2.11.7 - 2020-03-04

-   Deprecate removeCCPAState in favor of removeCCPAConsentState
-   Feat - XHR Support for Batching

#### 2.11.6 - 2020-02-26

-   Migrate network tests from local Mockhttprequest to Sinon
-   Bugfix - Flush eventQueue after identity callback

#### 2.11.5 - 2020-02-12

-   Update node version for Travis
-   Api docs update
-   Bugfix - Enable configuration of v1 endpoints

#### 2.11.4 - 2020-02-06

-   Feat - Modify reset API for public consumption
-   Feat - Import @mparticle/event-models to replace eventApiModels
-   Bugfix - Typo & keep persistence checking consistent

#### 2.11.3 - 2020-02-04

-   Update package.json (Add mparticle.js to dist/ for partner kit testing)

#### 2.11.2 - 2020-02-01

-   Feat - Add support for custom v3 URL

#### 2.11.1 - 2020-01-29

-   Bugfix - resolve when browser has disabled localStorage
-   Bugfix - Do not log deprecated warnings when logging purchases
-   Feat - Add support for Data Planning to V2 Events upload

#### 2.11.0 - 2020-01-16

-   Feat - Add CCPA support
-   Add batch creator class for ESLint data planning plugin

#### 2.10.2 - 2019-12-19

-   Feat - Pass appName to config

#### 2.10.1 - 2019-12-11

-   Bugfix - Do not populate data plan context when plan id is null

#### 2.10.0 - 2019-11-13

-   Feat - Implement Multiple Instances

#### 2.9.16 - 2019-11-06

-   Bugfix - Parse string in shouldEnableBatching

#### 2.9.15 - 2019-11-06

-   Deprecate Cart - The mParticle functionality will be removed in a future release, please
-   Bugfix - Self hosting namespaces storage with workspaceToken again

#### 2.9.14 - 2019-10-31

-   Remove mparticle.js from root
-   Feat - Stub logBaseEvent in snippet, add snippet comments
-   Feat - Implement User Identity Change & User Attribute Change Events
-   Allow MediaEvents and Media PageEvents to be supported
-   Happy Halloween! :jack_o_lantern:

#### 2.9.13 - 2019-10-09

-   Refactor codebase with Prettier
-   Bugfix - Resolve Sonarqube code smells
-   Modify Rollup builds

#### 2.9.12 - 2019-10-02

-   Support event batching and beacon API; provide new Events API v3 endpoint which supports batching
-   Implement Typescript and Babel compilation
-   Feat - Enable configuration of config endpoint

#### 2.9.11 - 2019-09-26

-   Feat - Add Base Event functionality to core for future child SDK use
-   Update .eslintrc, fix urls in yuidoc comments

#### 2.9.10 - 2019-08-21

-   Add integration tests for bundlers (webpack, browserify, rollup)
-   Bugfix - Make getCartProducts more robust
-   Bugfix - Fix immediate logging for self hosting
-   Feat - add session start to server DTO
-   Bugfix - update modify old_value

#### 2.9.9 - 2019-08-07

-   Bugfix - Check all event attributes when forwarding rules are set

#### 2.9.8 - 2019-08-07

-   Migrate to ES6 Modules; Replace Browserify with Rollup

#### 2.9.7 - 2019-07-16

-   Bugfix - noHttpCoverage code properly sent to callback
-   Bugfix - Configure forwarders prior to identify callback

#### 2.9.6 - 2019-07-08

-   Bugfix - Alias requests respect isDevelopmentMode setting

#### 2.9.5 - 2019-07-01

-   Bugfix - set isInitialized in both web and webview contexts
-   Feature: log error custom attributes
-   Update build parameters

#### 2.9.4 - 2019-06-25

-   Modify files for self hosting
    -   Add a /config endpoint
    -   Accept 2nd argument to init for configuration
-   Bugfix - Initialize Logger before Store

#### 2.9.3 - 2019-06-20

-   Bugfix - retain mParticle.isIOS on script load

#### 2.9.2 - 2019-06-10

-   Bugfix - respect mParticle.isIOS setting

#### 2.9.1 - 2019-06-05

-   Make endpoints configurable

#### 2.9.0 - 2019-05-28

-   Implement User Aliasing
-   Bugfixes - Helpers.debug & set isFirstRun to false after app inits for the first time

#### 2.8.12 - 2019-05-08

-   Implement firstSeen and lastSeen fields for MParticleUser
-   Sort MParticleUser Array returned by getUsers() by lastSeenTime
-   Bugfix - Callback validation & correct warning message
-   Add getPreviousUser() to Identity callbacks

#### 2.8.11 - 2019-04-24

-   Refactor config into a class
-   Implement Logger
-   Fix consent object validation and remove unneeded null check

#### 2.8.10 - 2019-04-10

-   Prefer modules over public mParticle methods

#### 2.8.9 - 2019-03-13

-   Simplify / remove migrations

#### 2.8.8 - 2019-02-20

-   Bugfix - Native SDK - prioritize equality of requiredWebviewBridgeName

#### 2.8.7 - 2019-02-14

-   Update native bridge logic

#### 2.8.6 - 2019-02-14

-   Namespace localstorage with workspace token

#### 2.8.5 - 2019-02-13

-   Add callback to location tracking method

#### 2.8.4 - 2019-02-04

-   Set session attributes when using native bridge

#### 2.8.3 - 2019-01-30

-   Bugfix - Check for LocalStorage before migrating

#### 2.8.2 - 2019-01-25

-   Bugfix - Guard against undefined result from crypto API
-   Bugfix - Call identify if cookies exist, but there is no current user

#### 2.8.1 - 2019-01-23

-   Add identityMethod to onUserIdentified function definition
-   Bugfix - return 0 instead of null for hashing boolean false

#### 2.8.0 - 2018-12-19

-   Fix autogen yuidocs comments
-   Add get/setIntegrationAttribute APIs
-   Add snippet tests
-   Add boolean validation for isDevelopmentMode

#### 2.7.8 - 2018-10-24

-   Initialize forwarders based on logged in status

#### 2.7.7 - 2018-10-15

-   Bugfix - remove cart item uses proper product persistence
-   Bugfix - Guard against corrupt local storage/cookies

#### 2.7.6 - 2018-10-10

-   Bugfix - guard against null cookie

#### 2.7.5 - 2018-09-19

-   Add getUser method to identity callback results
-   Only call initial identify and callback once
-   Bugfix - logLevel

#### 2.7.4 - 2018-09-14

-   Bugfix - Remove corrupt localStorage
-   Bugfix - Fix encoding LS for special characters

#### 2.7.3 - 2018-08-30

-   Bugfix - Always init forwarder when no UA filters are present

#### 2.7.2 - 2018-08-22

-   Re-initialize forwarders after userAttr changes
-   Capitalize all letters in sessionId

#### 2.7.1 - 2018-08-10

-   Bugfix - Create copy of MP.eventQueue to iterate through

#### 2.7.0 - 2018-08-08

-   Add setUserAttributes to public API

#### 2.6.4 - 2018-08-01

-   Implement forwarderUploader module, feaure flags, batch forwarder stats
-   Bugfix - Change ProductActionTypes to be consistent with mobile/S2S

#### 2.6.3 - 2018-07-18

-   Implement customFlags per public API method

#### 2.6.2 - 2018-07-16

-   Update growl and hoek for testing dependencies
-   Bugfix - sendEventToForwarder fix

#### 2.6.1 - 2018-07-11

-   Default forceHttps to true
-   Add apiClient module

#### 2.6.0 - 2018-06-20

-   Implement Consent forwarding rules

#### 2.5.1 - 2018-06-11

-   Bugfix - Fix filterUserAttributeValues break/continue

#### 2.5.0 - 2018-06-06

-   Expose getUser and getUsers to public Identity API
-   Bugfix - send newUser to forwarder on user identified
-   Add filtered user object

#### 2.4.1 - 2018-05-09

-   Bugfix - encode event value before sending to iOS
-   Update package-lock.json to pass CI tests

#### 2.4.0 - 2018-04-26

-   Implement Consent State
-   Expose Identitiy HTTP constants to the public

#### 2.3.3 - 2018-04-19

-   Bugfix - filter user attributes to forwarders on init

#### 2.3.2 - 2018-04-04

-   Bugfix - filter user attributes to forwarders on init

#### 2.3.1 - 2018-04-02

-   Bugfix - Compare strings when filtering event/user attribute values

#### 2.3.0 - 2018-03-28

-   Bugfix - Prioritize client entered config over persistence
-   Bugfix - Correct capitalization of clearing eCommerce carts
-   Add Identify to public API

#### 2.2.6 - 2018-03-07

-   Add forceHttps as a config option
-   Fix linting
-   Migrate all mpids between cookies and LS when useCookieStorage changes

#### 2.2.5 - 2018-03-01

-   Bugfix - add shouldUseNativeSdk logic to fix null user and null path values

#### 2.2.4 - 2018-02-28

-   Add config option for maxCookieSize
-   Refactor useNativeSdk and prevent identify calls when in webview

#### 2.2.3 - 2018-02-23

-   Update logic for useNativeSdk and isIOS

#### 2.2.2 - 2018-02-20

-   Pass identityApiData to native SDKs

#### 2.2.1 - 2018-02-14

-   Queue events when mpid is null or 0
-   Stub primary methods for pre-loading SDK invocation
-   Add eventSubscriptionId to forwarder contract
-   Update readme to remove adchemix

#### 2.2.0 - 2018-01-31

-   Remove product bags

#### 2.1.5 - 2018-01-25

-   Update version endpoint for /Forwarding

#### 2.1.4 - 2018-01-10

-   Ensure customerid is always the first identity being set
-   Auto generate API docs
-   Add migration for base64 encoded products
-   Finalize Other IDs
-   Bugfix - Adjust logic for session end event

#### 2.1.3 - 2017-12-20

-   Remove logLTVIncrease
-   Return an empty array when there are no cart products
-   Bugfix - Adjust arguments for applyToForwarders

#### 2.1.2 - 2017-12-14

-   Add setForwarderOnUserIdentified, return null currentUser when MPID is null

#### 2.1.1 - 2017-12-13

-   Modularize tests for readability and robustness
-   Adjust Application State Transition, include initial location
-   Bugfix - Add CheckoutOption to ProductAction-related switch statements
-   Add parseStringOrNumber function
-   Sanitize additional attributes
-   Correct order of internal createProducts arguments
-   Refactor logPageView
-   Require explicit UIWebview binding

#### 2.1.0 - 2017-11-30

-   Migrate persistence to v4
-   Add onUserAlias callback

#### 2.0.13 - 2017-11-08

-   Add support for filtering user attribute values
-   Update persistence after a modify call

#### 2.0.12 - 2017-10-23

-   Complete modularization of SDK

#### 2.0.11 - 2017-10-19

-   Modularize Types, Constants, Helpers, DTO, Identity, Ecommerce
-   Reorganize tests

#### 2.0.10 - 2017-10-17

-   Bugfix - Execute useLocalStorage method

#### 1.14.1 - 2017-06-22

-   Fixes for cookie syncing. Properly cookie sync when MPID changes, and only perform a cookie sync when debug modes for defined pixel and mParticle match
-   Store productBags and cartProducts to cookies, with config option to change number of products allowed in each (config.maxProducts = 20 by default)
-   Prevent setUserIdentity from accepting booleans
-   Clean up code - Add additional validations, convert remaining == to ===

#### 1.14.0 - 2017-06-15

-   Support for cookie-syncing. Cookie-syncing enables the optional collection of 3rd-party IDs to enable enhanced audience sharing with advertising platforms such as DoubleClick, Adobe, and AppNexus
-   Add application state transition to mParticle initialization

#### 1.13.1 - 2017-05-25

-   Fix for removing duplicate user identities where ID is missing, allow ID to be `undefined`
-   Fix for creating CGID on initial load

#### 1.13.0 - 2017-05-18

-   Send sessionLength to server when sessionEnd is called.

#### 1.12.0 - 2017-05-11

-   Add deviceId, and deviceId retrieval via `mParticle.getDeviceId()`.

#### 1.11.0 - 2017-04-27

-   Add new session management.
-   Fixed a bug where the same sessionId may be associated with events over several days.

#### 1.10.0 - 2017-04-20

-   Added config option for useCookieStorage to allow use of either cookies or localStorage. By default, localStorage is used (useCookieStorage = false). If localStorage not available, reverts to cookie use.
-   Fixed a bug where `forwarders` contained a mix of both initialized and uninitialized forwarders. `forwarders` now only contains initialized forwarders.

#### 1.9.0 - 2017-04-17

-   Fixed bug where calling setUserIdentity with a similar type added another identity, rather than replacing the identity.
-   Calling setUserIdentity with `id = null` and valid type will remove the user identity of that type.
-   Include CommerceEvent custom attributions in expansion; makes a copy of the original commerce event rather than referencing it, which would mutate it.
