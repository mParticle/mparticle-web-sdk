# Audience candidates

Call `mParticle.Identity.getAudienceCandidates(options, callback)` after SDK
initialization and configuration have completed to request candidate audiences from signals your application supplies.
This is separate from `getUserAudiences`; it does not identify a user, update
memberships, collect stored signals, or automatically personalize offers.

```javascript
// Run after SDK initialization and configuration have completed.
mParticle.Identity.getAudienceCandidates({ roktClickId: 'example-click-id' }, function (result) {
    if (result.error) {
        console.warn('Audience candidate lookup failed:', result.error);
        return;
    }
    const audienceIds = result.currentAudienceMemberships.map(audience => audience.audience_id);
    // Use the IDs in your application.
});
```

Options: `userIdentities` and `deviceIdentities` arrays of
`{ type, value, encoding?, applicationId? }`, `userAttributes`, `ip`,
`httpHeaderUserAgent`, and `roktClickId`. Signals are sent as supplied; use supported
hashed encodings when appropriate. The initialized SDK supplies its environment,
public app key and audience host. The SDK must have completed initialization before
this method can be used.
Without a general `domain` option, configure the audience host with `userAudienceUrl`.
When `domain` is set, existing SDK initialization ignores that audience-host override
and uses the default audience host. First-party-only audience routing is not supported
in that configuration.

The method checks the SDK's current opt-out, GPC, CCPA sale opt-out and page targeting
settings before dispatch and delivery. It does not change consent, storage, queues
or identity behavior, and does not track privacy changes that are restored before
delivery. It does not select a GDPR purpose: the application determines whether the
signals and matching purpose are permitted before calling it.

The callback is asynchronous and receives `httpCode`, with ID-only
`currentAudienceMemberships` on success (an empty array means no matches), or
`disabled`, `consent_denied`, `invalid_options`, `http_error`, `network_error`,
`invalid_response`, or `user_changed`. Zero means no usable HTTP response/result.
Calls before configuration/initial identity completes, or through native bridges,
return `disabled`. NoFunctional sessions without an explicitly supplied identifier
do not complete initialization and remain unsupported by this method, even when
`mParticle.ready()` has run. Handle `disabled` explicitly; retry only after SDK
initialization has completed. The SDK does not queue this call.
There are no automatic retries, result persistence, or fallback requests.
