<img src="https://static.mparticle.com/sdk/mp_logo_black.svg" width="280"><br>

<!-- <img src="https://img.shields.io/github/release/mparticle/mparticle-web-sdk.svg?color=green"> <img src ="https://img.shields.io/npm/v/@mparticle/web-sdk.svg?color=green"> -->

# mParticle Web SDK

Hello! This is the public repo of the mParticle Web SDK. We've built the mParticle platform to take a new approach to web and mobile app data and the platform has grown to support 300+ integrations including analytics, data warehouses, and marketing automation. mParticle is designed to serve as the connector between all of these services - check out [our site](http://mparticle.com), or hit us at developers@mparticle.com to learn more.

## Documentation

Fully detailed documentation and other information about mParticle web SDK can be found at our doc site [here](https://docs.mparticle.com/developers/sdk/web/initialization/)

## Web SDK v3

Version 3 of the mParticle Web SDK is generally available. See [MIGRATING.md](MIGRATING.md) for the in-repo upgrade steps, the [3.0.0 changelog](https://github.com/mParticle/mparticle-web-sdk/blob/main/CHANGELOG.md#300) for the full commit list, and the [Upgrade to Version 3](https://docs.mparticle.com/developers/client-sdks/web/upgrade-to-version-3/) guide on the docs site.

## Include and Initialize the SDK

There are two ways to initialize the SDK, either via a script tag, or you can bundle the SDK via NPM. A summary of steps for both is available below, but you should review the detailed documentation for the [script tag](https://docs.mparticle.com/developers/sdk/web/getting-started) and [self hosting](https://docs.mparticle.com/developers/sdk/web/self-hosting) on the mParticle docs site.

### Option 1. Load mParticle via Script Tag

To integrate the SDK add the following snippet to your site after customizing `mParticle.config`, ideally in the `<head>` element. Replace `REPLACE WITH API KEY` at the end of the snippet with the API key for your mParticle Web workspace.

This snippet pre-populates method stubs for much of the public SDK API, allowing immediate reference to these APIs as the SDK loads.

```javascript
<script type="text/javascript">

//configure the SDK
window.mParticle = {
    config: {
        isDevelopmentMode: true,
        identifyRequest: {
            userIdentities: {
                email: 'email@example.com',
                customerid: '123456',
            },
        },
        identityCallback: function(result) {
            // Do something once an identity call has been made.
            // For more information, see https://docs.mparticle.com/developers/sdk/web/idsync/#sdk-initialization-and-identify
            console.log(result);
        },
        dataPlan: {
           planId: 'my_plan_id',
           planVersion: 2
        }
    },
};

//load the SDK
(function(e){window.mParticle=window.mParticle||{};window.mParticle.EventType={Unknown:0,Navigation:1,Location:2,Search:3,Transaction:4,UserContent:5,UserPreference:6,Social:7,Other:8,Media:9};window.mParticle.eCommerce={Cart:{}};window.mParticle.Identity={};window.mParticle.Rokt={};window.mParticle.config=window.mParticle.config||{};window.mParticle.config.rq=[];window.mParticle.config.snippetVersion=3.1;window.mParticle.ready=function(e){window.mParticle.config.rq.push(e)};var i=["endSession","logError","logBaseEvent","logEvent","logForm","logLink","logPageView","setSessionAttribute","setAppName","setAppVersion","setOptOut","setPosition","startNewSession","startTrackingLocation","stopTrackingLocation"];var t=["setCurrencyCode"];var n=["identify","login","logout","modify","search"];var o=["selectPlacements","hashAttributes","hashSha256","setExtensionData","use","getVersion","terminate","onShoppableAdsReady","setPrivacyControl"];i.forEach(function(e){window.mParticle[e]=r(e)});t.forEach(function(e){window.mParticle.eCommerce[e]=r(e,"eCommerce")});n.forEach(function(e){window.mParticle.Identity[e]=r(e,"Identity")});o.forEach(function(e){window.mParticle.Rokt[e]=r(e,"Rokt")});function r(i,t){if(t){i=t+"."+i}return function(){var e=Array.prototype.slice.call(arguments);e.unshift(i);window.mParticle.config.rq.push(e)}}var a,c,s=window.mParticle.config,l=s.isDevelopmentMode?1:0,w="?env="+l,d=window.mParticle.config.dataPlan;if(d){a=d.planId;c=d.planVersion;if(a){if(c&&(c<1||c>1e3)){c=null}w+="&plan_id="+a+(c?"&plan_version="+c:"")}}var m=window.mParticle.config.versions;var f=[];if(m){Object.keys(m).forEach(function(e){f.push(e+"="+m[e])})}var p=document.createElement("script");p.type="text/javascript";p.charset="utf-8";p.async=true;p.src="https://jssdkcdns.mparticle.com/js/v3/"+e+"/mparticle.js"+w+"&"+f.join("&");var P=document.getElementsByTagName("script")[0];P.parentNode.insertBefore(p,P)})("REPLACE WITH API KEY");
```

You can then log events, for example, as follows:

```javascript
mParticle.logEvent('Play Movie', mParticle.EventType.Navigation, {
    movie_length: '127 minutes',
    rating: 'PG',
});
```

### Rokt Ads privacy control

`mParticle.Rokt.setPrivacyControl` sets page-scoped privacy flags for Rokt Ads,
even when no Rokt kit is loaded:

```javascript
mParticle.Rokt.setPrivacyControl({ noTargeting: true, noFunctional: true });
```

The object accepts `noTargeting`, `noFunctional`, `noRoktFunctional` and
`doNotShareOrSell` booleans (`IRoktPrivacyControl` for TypeScript).
`noRoktFunctional` applies `noFunctional` to Rokt only. The Rokt kit keeps its
own storage in page memory and passes `noFunctional` to the Rokt launcher, and
Rokt's cookie sync is skipped. The Rokt session ID and the kit's session
attributes are not stored, and for anonymous shoppers the kit leaves `mpid` and
`mparticle_device_id` out of what it sends to Rokt. Anonymous placements still
send `mparticle_session_id` when `noRoktFunctional` is active. The SDK's own
storage, identity, events and other cookie syncs carry on. `launcherOptions`
accepts it too. Each call updates only the flags passed as booleans. Omitted and
non-boolean values leave the flag unchanged. Each page flag defaults to `false`.
Pass `false` to clear that page flag without clearing initialization or derived
opt-outs. `$NoTargeting` is set to `true` or removed from the current user's
profile according to the combined targeting flag.

Snippet version 3.1 queues calls before load. It applies the queued privacy
updates in order before SDK initialization and the other queued calls. A later
queued call overrides an earlier one before anything else runs, so the last
queued value applies to every call queued before load. With an older
snippet, call after load or feature-detect the method. A change applies straight
away, as a consent change does: `noFunctional` stops the SDK's storage and removes
what it stored, apart from the user and device IDs and consent choices it keeps,
and a loaded Rokt kit uses the flags on its next call. Pass the same flags in
`launcherOptions` at initialization on the next page load; they are not saved as
preferences.

### Option 2. Self host mParticle via NPM

#### 1. Add the SDK via NPM

In your root project directory, add the SDK to your package.json:

```
npm install @mparticle/web-sdk
```

#### 2. Customize and Initialize the SDK

```javascript
// index.js
import mParticle from '@mparticle/web-sdk';

let mParticleConfig = {
    isDevelopmentMode: true,
    identifyRequest: {
        userIdentities: {
            email: 'email@example.com',
            customerid: '123456',
        },
    },
    identityCallback: myIdentityCallback,
    dataPlan: {
        planId: 'my_plan_id',
        planVersion: 2,
    },
};
mParticle.init('REPLACE WITH API KEY', mParticleConfig);
```

You can then log events, for example, as follows:

```javascript
mParticle.logEvent('Play Movie', mParticle.EventType.Navigation, {
    movie_length: '127 minutes',
    rating: 'PG',
});
```

## Creating an Integration

If you configure mParticle via a snippet tag, the Web SDK is able to automatically include, initialize, and delegate API calls to 3rd-party SDKs. Otherwise you will install them via npm. For more instructions on installing via npm, view the [documentation](https://docs.mparticle.com/developers/sdk/web/self-hosting).

If you would like to add your company as a new Javascript integration, reference the following integrations as examples:

-   [Amplitude](https://github.com/mparticle-integrations/mparticle-javascript-integration-amplitude)
-   [Appboy](https://github.com/mparticle-integrations/mparticle-javascript-integration-appboy)
-   [BingAds](https://github.com/mparticle-integrations/mparticle-javascript-integration-bingads)
-   [Device Match](https://github.com/mparticle-integrations/mparticle-javascript-integration-device-match)
-   [Facebook](https://github.com/mparticle-integrations/mparticle-javascript-integration-facebook)
-   [Google Analytics](https://github.com/mparticle-integrations/mparticle-javascript-integration-google-analytics)
-   [Inspectlet](https://github.com/mparticle-integrations/mparticle-javascript-integration-inspectlet)
-   [Intercom](https://github.com/mparticle-integrations/mparticle-javascript-integration-intercom)
-   [Kahuna](https://github.com/mparticle-integrations/mparticle-javascript-integration-kahuna)
-   [Kissmetrics](https://github.com/mparticle-integrations/mparticle-javascript-integration-kissmetrics)
-   [Localytics](https://github.com/mparticle-integrations/mparticle-javascript-integration-localytics)
-   [Mixpanel](https://github.com/mparticle-integrations/mparticle-javascript-integration-mixpanel)
-   [Optimizely](https://github.com/mparticle-integrations/mparticle-javascript-integration-optimizely)
-   [SimpleReach](https://github.com/mparticle-integrations/mparticle-javascript-integration-simplereach)
-   [Twitter](https://github.com/mparticle-integrations/mparticle-javascript-integration-twitter)

## Contributing

See [CONTRIBUTING.md](https://github.com/mParticle/mparticle-web-sdk/blob/master/CONTRIBUTING.md).

The test script will run all tests using Karma and ChromeHeadless, and Firefox by default. To run tests using a different browser, use the command:

```
$ BROWSER=[browserBrand] npm run testBrowser
```

where browserBrand can be another browser such as Edge or IE.

## Development Notes

This package comes with the NPM package [pre-commit](https://www.npmjs.com/package/pre-commit), which will run [ESLint](http://eslint.org/) when you try to commit.

## Release process (maintainers)

V2 and V3 release separately. V2 releases with three workflows from `staging`
and `master`: `staging-step-1.yml`, `staging-step-2.yml` and
`staging-step-3.yml` (see **V2 release steps** below). V3 releases are built,
delivered to the CDN and published as GitHub Releases by a separate delivery
pipeline; the only V3 release workflow in this repository is **V3 Release -
Step 1** (`v3-release-step-1.yml`), which publishes a published V3 Release to
npm.

**V2 Release - Step 1** runs only from `staging`; **V2 Release - Step 2**
and **V2 Release - Step 3** run only from `master`. These workflows have no
`track` or `resumeKitReleaseTag` input and do not publish V3 packages.

### V3 releases from `main`

V3 pull requests merge to `main`. A release is cut by a release commit on
`main`: it changes `VERSION` and carries the same version in `package.json`,
the changelog entry, the version of every kit, and the `dist/` and
`kits/**/dist` bundles built at that version. No other change to `main`
touches `dist/` or `kits/**/dist`. Release Please used to cut these commits;
its workflows have been removed from this repository.

1. The delivery pipeline checks the release commit (the version in `VERSION`,
   `package.json` and the changelog, and the source on `main`), builds core
   and every kit, and checks the build against the committed bundles.
2. It delivers the build to the CDN and stages it on the `v3-staging`
   channel. After a maintainer approves the release, it moves the three
   release-order channels and `ga` to it.
3. Only then does the release app create the `v3.X.Y` GitHub Release on the
   release commit, attach the npm tarballs it built and `npm-manifest.json`
   (each tarball's name, version, size and integrity, the tag, the build and
   the source commit), and publish it. Releases are immutable, and GitHub
   creates the `v3.X.Y` tag when the Release is published.
4. Publishing the Release starts **V3 Release - Step 1**
   (`v3-release-step-1.yml`) on the tag. It checks that the Release was
   created by the release app, is immutable and is on `main`, and that every
   tarball matches the manifest. It also reads npm `next` for core and every
   kit, and refuses unless all of them are on the previous release (or, when
   continuing this release, on this one): a package behind the others means an
   older release did not finish, so finish that one first. After a maintainer
   approves its `publish` job in the `npm-publish` Environment, it reads npm
   again, makes the same check, and publishes core and every kit in
   `kits/publish-matrix.json` to npm `next` with provenance, skipping each
   package npm already holds with the same integrity. It never builds,
   installs dependencies or checks out the repository. At the end it checks
   every package in the manifest against the registry, warns when a package
   published with exit 0 in the run is still lagging on npm by the deadline,
   and fails on any other mismatch or unreadable registry.

A green Step 1 run with warnings means `npm publish` reported success for
every warned package, but registry visibility and integrity were not confirmed
in the run (for example when npm registry propagation exceeds the final
check's 300-second deadline). Re-check each warned package later with
`npm view <pkg>@<version> dist.integrity`.

Step 1 trusts a Release because the release app created it and uploaded every
asset, so no workflow in this repository may hold the release app's key; a
test fails if one reads it. Before the first release, remove the app secrets
(`SDK_RELEASE_GITHUB_CLIENT_ID` and `SDK_RELEASE_GITHUB_APP_PRIVATE_KEY`) from
the `v3-release-machine-user` Environment, which only the removed Release
Please workflows used.

Step 1 runs only while the repository variable `V3_RELEASE_PLEASE_ENABLED` is
`true`; any other value stops it before it publishes. To check a Release
without publishing, dispatch Step 1 on its tag with `dryRun=true`:

```sh
gh workflow run v3-release-step-1.yml --ref v3.X.Y -f dryRun=true
```

`main` moves to the new version when the release commit lands, and `ga`
serves it only after the delivery pipeline has moved it. In that window `main`
is ahead of `ga` on every release. This is expected.

While the repository variable `V3_DIST_GUARD_ENABLED` is not `true`,
**V3 bundles change only in release PRs** passes with a note. When it is
`true`, the guard admits a bundle change only from a Release Please release
branch, which no workflow here creates any more, so it then refuses every pull
request to `main` that changes `dist/` or `kits/**/dist`. **V3 release bundles
match version** checks only such a branch and passes on every other one. When
`V3_DIST_GUARD_ENABLED` is first set, or set again, re-run **V3 bundles change
only in release PRs** on every open pull request to `main`. Each of them passed
with a note while the variable was unset, and that result stands until the
check runs again.

#### Roll back a V3 release

A rollback moves CDN channels, not npm packages or Git history, and is done in
the delivery pipeline, not in this repository. Each channel selects core and
every V3 Web SDK kit from one build; there is no per-kit rollback. For a
single-kit defect, roll back the whole release or publish a fix release.

Rollback does not move npm `next`, change a Git tag or GitHub Release, or
lower the next release version. Leave the tag and Release in place and never
reuse a published npm version. Retagging `next` is not part of a rollback:
core plus **every** published V3 kit must remain in lockstep. If the published
package itself is bad, prefer a fix-forward release with a new version; a
channel rollback cannot retract npm packages. If npm publication stopped
part-way, finish **Recover an incomplete V3 npm publication** below before
rolling forward to a new fix version.

The channel move does not immediately clear downstream caches. Allow for
cache refresh and CDN/browser caching, verify the delivered SDK as well as the
pipeline's result, and contact mParticle support for CDN invalidation.

#### When a release does not go as planned

- **The Release was published, but npm was not.** Open the **V3 Release -
  Step 1** run for the tag. If its `publish` job is waiting, approve it in the
  `npm-publish` Environment. If no run started, dispatch Step 1 on the tag
  with `dryRun=false`. If it stopped part-way, follow **Recover an incomplete
  V3 npm publication** below.
- **Abandon a release.** Before its Release is published, stop it in the
  delivery pipeline; nothing reaches npm. Once the Release is published,
  reject the waiting `publish` approval or cancel the Step 1 run, and do not
  dispatch Step 1 for that tag again. Leave the tag in place and never reuse
  the version. Merge the fix to `main`; the next release commit cuts the next
  version. This roll-forward is how to replace a bad release.
- **Pause V3 npm publishing.** Set `V3_RELEASE_PLEASE_ENABLED` to anything
  other than `true`. Step 1 then stops before it publishes to npm, also for a
  run that is waiting for approval. This does not stop the delivery pipeline
  from moving CDN channels; stop a CDN release in the delivery pipeline.

### Recover an incomplete V3 npm publication

A real Step 1 run can publish some packages before it stops, for example on
an npm or trusted-publisher error. Step 1 publishes from the immutable
Release, so recovery publishes the same tarballs again:

1. Do not start a newer release until recovery succeeds.
2. Use the Step 1 job summary to identify the missing or rejected packages,
   and correct their npm or trusted-publisher configuration.
3. Finish the release with Step 1, in either way:
   - use **Re-run failed jobs** on the original Step 1 run; or
   - dispatch Step 1 on the same tag with `resume=true`:

     ```sh
     gh workflow run v3-release-step-1.yml --ref v3.X.Y -f dryRun=false -f resume=true
     ```

   A first run attempt refuses a release that npm holds only in part, unless
   it was dispatched with `resume=true`; a re-run of the same run continues
   it. Every run of the `publish` job, re-runs included, waits for approval in
   the `npm-publish` Environment again.
4. The run skips every package npm already holds with the manifest's
   integrity and publishes only the missing ones. It stops without publishing
   if npm holds the version with other bytes, or if a package's `next`
   dist-tag does not fit this release (the job summary names each one);
   reconcile the reported npm state before retrying.
5. Confirm that the run's final check shows core and all 33 kits at the
   release version and integrity.

Only one publishing run runs at a time. A run waiting for approval holds that
slot and one newer run waits behind it; a still newer one replaces the waiting
one, so dispatch again with the inputs you want.

### V2 release steps

In GitHub Actions, choose `staging` or `master` from the **Use workflow from**
dropdown as each step requires, and run the workflows in order:

1. **Step 1: Prepare CDN Pre-Release, Publish NPM**: run
   **V2 Release - Step 1** (`staging-step-1.yml`) from `staging`. It builds and
   tests the version, creates and merges a generated release branch, runs
   semantic-release, and publishes core to npm `latest`. `dryRun=true`
   previews the merge and semantic-release result without creating a branch
   or publishing; `dryRun=false` creates/pushes the release branch and
   publishes.
2. **Step 2: Publish SDK Release to Release Order Branch** (optional): run
   **V2 Release - Step 2** (`staging-step-2.yml`) from `master`. Every run, dry
   runs included, rejects a tag of another major version and a dispatch from
   any other branch. For `releaseTag`, enter the exact Git tag created by the
   successful Step 1 run (for example, `v2.80.0`). Choose `release-order-a`,
   `-b`, or `-c` as `releaseOrderBranch`. `dryRun=true` validates the exact
   candidate and fast-forward without pushing; `dryRun=false` promotes it.
3. **Step 3: Release to CDN and Synchronize Branches**: run
   **V2 Release - Step 3** (`staging-step-3.yml`) from `master`, with the same
   rule as Step 2. For `releaseTag`, enter the same exact Git tag created by
   the successful Step 1 run. The workflow verifies that the tag matches
   `package.json`, resolves to the version's current staging head, and can
   fast-forward every destination. It then uses one atomic push, so either
   every ref updates or none does: the development branch, `master` and all
   three release-order branches. `dryRun=true` performs all validation without
   pushing. `dryRun=false` performs the atomic push and releases the candidate
   to those destinations.

Safe sequence: run Step 1 with `dryRun=true`, then Step 1 with `dryRun=false`;
copy its release tag; optionally preview and run Step 2 for each needed
release-order branch; finally run Step 3 with `dryRun=true`, then
`dryRun=false`.

`master` owns the V2 release workflows. Steps 2 and 3 run from `master`, and
GitHub executes Step 1 from the branch selected in the **Use workflow from**
dropdown, so every `dryRun=false` V2 Step 1 run rejects the release unless
`staging-step-1.yml` on `staging` is identical to `master`'s. V3 Step 1 always
runs on its release tag, whose commit must be on `main`, so a later edit to the
workflow on `main` does not block an earlier tag.

npm trusted publishing names the workflow file that publishes each package:
`staging-step-1.yml` publishes v2 of `@mparticle/web-sdk`, and
`v3-release-step-1.yml` publishes v3 of `@mparticle/web-sdk` and every kit in
`kits/publish-matrix.json` from the `npm-publish` Environment.
The V2 workflow keeps the `staging-step-1.yml`
filename so its trusted-publisher configuration does not need to change.

## Support

<support@mparticle.com>

## License

The mParticle Web SDK is available under the [Apache License, Version 2.0](http://www.apache.org/licenses/LICENSE-2.0). See the LICENSE file for more info.

---
This project is tested with BrowserStack
