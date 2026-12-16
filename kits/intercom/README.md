# integration-intercom
mParticle integration for Intercom

## Logout Session Teardown

For full logout session isolation (including teardown before `onUserAlias`, departing or filter-excluded kits, and opt-out suppression), use `@mparticle/web-sdk` with early logout teardown support alongside this kit. On older `@mparticle/web-sdk` 3.x cores, the kit also shuts down a departed logged-in Intercom session before legacy forwarder eligibility filtering and before applying incoming identities.

License
Copyright 2015 mParticle, Inc.

Licensed under the Apache License, Version 2.0 (the "License"); you may not use this file except in compliance with the License. You may obtain a copy of the License at

http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software distributed under the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied. See the License for the specific language governing permissions and limitations under the License.
