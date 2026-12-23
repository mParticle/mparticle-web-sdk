import { IMParticleUser } from './identity-user-interfaces';
/**
 * Cookie consent flags control SDK behavior based on user consent preferences for Rokt integration.
 * @see https://docs.rokt.com/developers/integration-guides/web/cookie-consent-flags/
 */
export interface ICookieConsentFlags {
    /**
     * When true, indicates the user has opted out of functional cookies/tracking.
     * Default: false (functional tracking is allowed)
     */
    noFunctional: boolean;
    /**
     * When true, indicates the user has opted out of functional cookies/tracking
     * for Rokt only. The Rokt kit and launcher treat it as noFunctional. It never
     * feeds getNoFunctional, so mParticle's storage, identity, events and other
     * partners' cookie syncs are unaffected.
     * Default: false
     */
    noRoktFunctional?: boolean;
    /**
     * When true, indicates the user has opted out of targeting cookies/tracking.
     * This flag is used to block cookie syncs and other targeting-related features.
     * Default: false (targeting is allowed)
     */
    noTargeting: boolean;
    /**
     * When true, indicates the user has opted out of the sale or sharing of their data.
     * Default: false (sharing is allowed)
     */
    doNotShareOrSell?: boolean;
}
export interface ICookieConsentManager {
    /**
     * Targeting is allowed when noTargeting is false (default)
     */
    getNoTargeting: () => boolean;
    /**
     * Functional tracking is allowed when noFunctional is false (default)
     */
    getNoFunctional: () => boolean;
    /**
     * Sharing is allowed when doNotShareOrSell is false (default)
     */
    getDoNotShareOrSell: () => boolean;
    /**
     * Syncs the $NoTargeting user attribute based on the current noTargeting flag.
     * Sets the attribute when noTargeting is true, removes it when false.
     */
    syncNoTargetingAttribute: (user: IMParticleUser | null) => void;
}
/**
 * CookieConsentManager handles storage and access of consent flags (noFunctional, noTargeting,
 * doNotShareOrSell) that are passed via launcherOptions during SDK initialization.
 *
 * These flags allow Rokt integration to respect user privacy choices.
 *
 * Default behavior: All flags default to false, meaning all features are allowed
 * unless explicitly opted out by the user.
 */
export default class CookieConsentManager implements ICookieConsentManager {
    private flags;
    constructor(flags: Partial<ICookieConsentFlags>);
    /**
     * Returns true if third-party targeting is disabled.
     * Targeting is allowed when noTargeting is false (default).
     */
    getNoTargeting(): boolean;
    /**
     * Returns true if functional tracking is disabled.
     * Functional tracking is allowed when noFunctional is false (default).
     */
    getNoFunctional(): boolean;
    /**
     * Returns true if the user has opted out of the sale or sharing of their data.
     * Sharing is allowed when doNotShareOrSell is false (default).
     */
    getDoNotShareOrSell(): boolean;
    syncNoTargetingAttribute(user: IMParticleUser | null): void;
}
