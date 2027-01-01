Heap Integration
===========================

Heap SDK integration for mParticle.

## Logout Session Isolation

For full logout session isolation (clearing cached attributes and resetting Heap before `onUserAlias` callbacks run, handling filter-excluded or departing kits, and recovering filtered identity during same-MPID `Identity.modify` reactivation), use `@mparticle/web-sdk` with the three-argument `_lt(phase, store, getFilteredUser)` logout phase hook alongside this kit.

On `@mparticle/web-sdk` cores without `_lt`, `onLogoutComplete` clears cached attributes and resets Heap identity when invoked (unless the kit is inactive or suspended and another active SDK instance owns the shared Heap identity), but the kit cannot intercept `onUserAlias` callbacks or skipped logout completion callbacks before core dispatches them. On two-argument `_lt(phase, store)` cores that do not supply `getFilteredUser`, recovery waits for core-filtered `onUserIdentified` before releasing writes.

# License

Copyright 2019 mParticle, Inc.

Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
