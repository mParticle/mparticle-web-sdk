import type { ICookieConsentManager } from './cookieConsentManager';

export function hasGlobalPrivacyControl(): boolean {
    const nav = typeof navigator === 'undefined' ? undefined : (navigator as Navigator & { globalPrivacyControl?: boolean });
    return !!nav && nav.globalPrivacyControl === true;
}

export function hasTargetingOptOut(consent?: ICookieConsentManager): boolean {
    return !!(consent && (consent.getNoTargeting() || consent.getDoNotShareOrSell())) || hasGlobalPrivacyControl();
}
