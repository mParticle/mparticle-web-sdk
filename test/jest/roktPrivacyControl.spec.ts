import CookieConsentManager from '../../src/cookieConsentManager';
import RoktManager, { WIN_PAGE_PRIVACY_KEY } from '../../src/roktManager';
import { IStore } from '../../src/store';
import Constants from '../../src/constants';

// Core-only Ads integrations must not need a kit or RoktManager.init().
describe('Rokt Ads page privacy control', () => {
    const noFlags = () => new CookieConsentManager({ noFunctional: false, noTargeting: false });

    afterEach(() => {
        delete (window as any)[WIN_PAGE_PRIVACY_KEY];
        delete (window as any).__mpRoktDefaultPrivacy__;
    });

    it('keeps existing defaults without a setter call', () => {
        const manager = new RoktManager();
        const consent = noFlags();
        manager._bindCookieConsentManager(consent);
        expect(consent.getNoFunctional()).toBe(false);
        expect(consent.getNoTargeting()).toBe(false);
        expect(consent.getDoNotShareOrSell()).toBe(false);
        expect(manager.isInitialized).toBe(false);
        expect(manager.kit).toBeNull();
    });

    it('preserves initialization opt-outs without a setter call', () => {
        const manager = new RoktManager();
        const consent = new CookieConsentManager({ noFunctional: true, noTargeting: true, doNotShareOrSell: true });
        manager._bindCookieConsentManager(consent);
        expect(consent.getNoFunctional()).toBe(true);
        expect(consent.getNoTargeting()).toBe(true);
        expect(consent.getDoNotShareOrSell()).toBe(true);
        // The click gates read the launcher options, as before, and only the
        // setter's flags from core.
        expect(manager.hasTargetingOptOut()).toBe(false);
        expect(manager.hasPageTargetingOptOut()).toBe(false);
    });

    it('updates only the supplied page flags before kit init', () => {
        const manager = new RoktManager();
        const consent = noFlags();
        manager._bindCookieConsentManager(consent);
        const flags = { noTargeting: true };
        manager.setPrivacyControl(flags);
        flags.noTargeting = false;
        expect(consent.getNoTargeting()).toBe(true);
        expect(consent.getNoFunctional()).toBe(false);
        manager.setPrivacyControl({ noFunctional: true });
        expect(consent.getNoTargeting()).toBe(true);
        expect(consent.getNoFunctional()).toBe(true);
        manager.setPrivacyControl({ noFunctional: false });
        expect(consent.getNoTargeting()).toBe(true);
        expect(consent.getNoFunctional()).toBe(false);
        manager.setPrivacyControl({ noTargeting: false });
        expect(consent.getNoTargeting()).toBe(false);
        expect(manager.kit).toBeNull();
    });

    it('retains a pre-init call across core initialization and reinitialization', () => {
        const manager = new RoktManager();
        manager.setPrivacyControl({ noTargeting: true });
        const first = noFlags();
        const second = noFlags();
        manager._bindCookieConsentManager(first);
        expect(first.getNoTargeting()).toBe(true);
        manager._bindCookieConsentManager(second);
        expect(second.getNoTargeting()).toBe(true);
        manager.setPrivacyControl({ noTargeting: false });
        expect(second.getNoTargeting()).toBe(false);
        expect(first.getNoTargeting()).toBe(true);
        expect(manager.isInitialized).toBe(false);
    });

    it('cannot clear init or derived opt-outs when the page grants consent', () => {
        const manager = new RoktManager();
        const consent = new CookieConsentManager({ noFunctional: true, noTargeting: true, doNotShareOrSell: true });
        manager._bindCookieConsentManager(consent);
        manager.setPrivacyControl({ noFunctional: false, noTargeting: false, doNotShareOrSell: false });
        expect(consent.getNoFunctional()).toBe(true);
        expect(consent.getNoTargeting()).toBe(true);
        expect(consent.getDoNotShareOrSell()).toBe(true);
        const derived = noFlags();
        derived.replaceDerivedFlags({ noFunctional: true, noTargeting: true, doNotShareOrSell: true });
        manager._bindCookieConsentManager(derived);
        manager.setPrivacyControl({});
        expect(derived.getNoFunctional()).toBe(true);
        expect(derived.getNoTargeting()).toBe(true);
        expect(derived.getDoNotShareOrSell()).toBe(true);
    });

    it('accepts only strict boolean opt-outs', () => {
        const manager = new RoktManager();
        const consent = noFlags();
        manager._bindCookieConsentManager(consent);
        manager.setPrivacyControl({ noTargeting: true });
        manager.setPrivacyControl({ noTargeting: 'true', noFunctional: 1 } as any);
        expect(consent.getNoTargeting()).toBe(true);
        expect(consent.getNoFunctional()).toBe(false);
        [null, undefined, {}, [], 'invalid'].forEach(value => manager.setPrivacyControl(value as any));
        expect(consent.getNoTargeting()).toBe(true);
    });

    it('notifies the change listener only when the combined flags change', () => {
        const manager = new RoktManager();
        const consent = noFlags();
        const listener = jest.fn();
        consent.setChangeListener(listener);
        manager._bindCookieConsentManager(consent);
        expect(listener).not.toHaveBeenCalled();
        manager.setPrivacyControl({ noTargeting: true });
        expect(listener).toHaveBeenCalledTimes(1);
        expect(listener).toHaveBeenCalledWith({
            noFunctional: false,
            noRoktFunctional: false,
            noTargeting: false,
            doNotShareOrSell: false,
        });
        manager.setPrivacyControl({ noTargeting: true });
        expect(listener).toHaveBeenCalledTimes(1);
    });

    describe('noRoktFunctional', () => {
        it('updates the Rokt-only flag live, clears it with false and never sets noFunctional', () => {
            const manager = new RoktManager();
            const consent = noFlags();
            const listener = jest.fn();
            consent.setChangeListener(listener);
            manager._bindCookieConsentManager(consent);

            manager.setPrivacyControl({ noRoktFunctional: true });
            expect(consent.getNoRoktFunctional()).toBe(true);
            expect(consent.getNoFunctional()).toBe(false);
            expect(listener).toHaveBeenCalledTimes(1);
            expect(listener).toHaveBeenLastCalledWith(
                expect.objectContaining({ noRoktFunctional: false })
            );

            // Other flags are left as they were.
            manager.setPrivacyControl({ noTargeting: true });
            expect(consent.getNoRoktFunctional()).toBe(true);

            manager.setPrivacyControl({ noRoktFunctional: false });
            expect(consent.getNoRoktFunctional()).toBe(false);
            expect(consent.getNoTargeting()).toBe(true);
            expect(consent.getNoFunctional()).toBe(false);
        });

        it('applies a call queued before load', () => {
            const manager = new RoktManager();
            const consent = noFlags();
            const queued = jest.fn();
            const readyQueue: any[] = [['Rokt.setPrivacyControl', { noRoktFunctional: true }], queued];
            manager._bindCookieConsentManager(consent, readyQueue);
            expect(consent.getNoRoktFunctional()).toBe(true);
            expect(consent.getNoFunctional()).toBe(false);
            expect(readyQueue).toEqual([queued]);
        });

        it('cannot clear an initialization noRoktFunctional', () => {
            const manager = new RoktManager();
            const consent = new CookieConsentManager({
                noFunctional: false,
                noRoktFunctional: true,
                noTargeting: false,
            });
            manager._bindCookieConsentManager(consent);
            manager.setPrivacyControl({ noRoktFunctional: false });
            expect(consent.getNoRoktFunctional()).toBe(true);
        });

        it('ignores a non-boolean value', () => {
            const manager = new RoktManager();
            const consent = noFlags();
            manager._bindCookieConsentManager(consent);
            manager.setPrivacyControl({ noRoktFunctional: 'true' } as any);
            expect(consent.getNoRoktFunctional()).toBe(false);
        });
    });

    it('applies calls queued before load when core privacy is bound', () => {
        const manager = new RoktManager();
        const consent = noFlags();
        const queued = jest.fn();
        const readyQueue: any[] = [
            ['Rokt.setPrivacyControl', { noFunctional: true }],
            queued,
            ['Rokt.setPrivacyControl', { noTargeting: true }],
        ];
        manager._bindCookieConsentManager(consent, readyQueue);
        expect(consent.getNoFunctional()).toBe(true);
        expect(consent.getNoTargeting()).toBe(true);
        expect(readyQueue).toEqual([queued]);
    });

    it('keeps page flags for a manager built by a re-executed bundle', () => {
        new RoktManager('spa').setPrivacyControl({ noTargeting: true });

        // A re-executed bundle builds a new manager for the same instance.
        const consent = noFlags();
        new RoktManager('spa')._bindCookieConsentManager(consent);
        expect(consent.getNoTargeting()).toBe(true);

        const other = noFlags();
        new RoktManager('other')._bindCookieConsentManager(other);
        expect(other.getNoTargeting()).toBe(false);
    });

    it('isolates page contributions between instances', () => {
        const first = new RoktManager('first');
        const second = new RoktManager('second');
        const firstConsent = noFlags();
        const secondConsent = noFlags();
        first._bindCookieConsentManager(firstConsent);
        second._bindCookieConsentManager(secondConsent);
        first.setPrivacyControl({ noTargeting: true });
        expect(firstConsent.getNoTargeting()).toBe(true);
        expect(secondConsent.getNoTargeting()).toBe(false);
    });

    it('updates targeting and checkout gates without loading a kit', () => {
        const manager = new RoktManager();
        const consent = noFlags();
        manager._bindCookieConsentManager(consent);
        manager['store'] = {
            isEnabled: true,
            SDKConfig: { flags: { [Constants.FeatureFlags.AutoButtonTracking]: true } },
        } as unknown as IStore;
        manager.setAutoButtonClicksForwarded(true);
        expect(manager.hasTargetingOptOut()).toBe(false);
        expect(manager.isCheckoutIntentSuppressed()).toBe(false);
        manager.notifyCheckoutIntent({ kind: 'commit', t: Date.now(), source: 'label' } as any);
        expect(manager['pendingCheckoutIntents']).toHaveLength(1);
        manager.setPrivacyControl({ noFunctional: true });
        expect(manager.hasTargetingOptOut()).toBe(false);
        expect(manager.isCheckoutIntentSuppressed()).toBe(true);
        expect(manager['pendingCheckoutIntents']).toHaveLength(0);
        manager.setPrivacyControl({ noTargeting: true });
        expect(manager.hasTargetingOptOut()).toBe(true);
        manager.setPrivacyControl({ doNotShareOrSell: true });
        expect(manager.hasTargetingOptOut()).toBe(true);
        manager.setPrivacyControl({ noFunctional: false, noTargeting: false, doNotShareOrSell: false });
        expect(manager.hasTargetingOptOut()).toBe(false);
        expect(manager.isCheckoutIntentSuppressed()).toBe(false);
    });

    it.each(['noTargeting', 'doNotShareOrSell', 'noFunctional'])(
        'keeps a truthy initialization flag for %s when core privacy is bound',
        flag => {
            const manager = new RoktManager();
            manager['store'] = {
                isEnabled: true,
                SDKConfig: { flags: { [Constants.FeatureFlags.AutoButtonTracking]: true } },
            } as unknown as IStore;
            manager.setAutoButtonClicksForwarded(true);
            const initialization = { noFunctional: false, noTargeting: false, [flag]: 'true' };
            manager['launcherOptions'] = initialization;
            expect(manager.isCheckoutIntentSuppressed()).toBe(true);
            manager._bindCookieConsentManager(new CookieConsentManager(initialization));
            expect(manager.hasTargetingOptOut()).toBe(flag !== 'noFunctional');
            expect(manager.isCheckoutIntentSuppressed()).toBe(true);
        }
    );

    it('leaves queued Rokt.setPrivacyControl entries untouched for named instances', () => {
        const named = new RoktManager('named');
        const defaultManager = new RoktManager(Constants.DefaultInstance);
        const namedConsent = noFlags();
        const defaultConsent = noFlags();
        const queued = jest.fn();
        const readyQueue: any[] = [
            ['Rokt.setPrivacyControl', { noFunctional: true }],
            queued,
            ['Rokt.setPrivacyControl', { noTargeting: true }],
        ];

        named._bindCookieConsentManager(namedConsent, readyQueue);
        expect(namedConsent.getNoFunctional()).toBe(false);
        expect(namedConsent.getNoTargeting()).toBe(false);
        expect(readyQueue).toHaveLength(3);

        defaultManager._bindCookieConsentManager(defaultConsent, readyQueue);
        expect(defaultConsent.getNoFunctional()).toBe(true);
        expect(defaultConsent.getNoTargeting()).toBe(true);
        expect(readyQueue).toEqual([queued]);

        const lateNamed = new RoktManager('late-named');
        const lateConsent = noFlags();
        lateNamed._bindCookieConsentManager(lateConsent, readyQueue);
        expect(lateConsent.getNoFunctional()).toBe(true);
        expect(lateConsent.getNoTargeting()).toBe(true);
    });

    it('propagates post-load default setPrivacyControl to initialized named instances', () => {
        const defaultManager = new RoktManager(Constants.DefaultInstance);
        const named = new RoktManager('only-named');
        const namedConsent = noFlags();
        named._bindCookieConsentManager(namedConsent);

        const prevMParticle = (window as any).mParticle;
        (window as any).mParticle = {
            _instances: {
                [Constants.DefaultInstance]: { _RoktManager: defaultManager },
                'only-named': { _RoktManager: named },
            },
        };
        try {
            defaultManager.setPrivacyControl({ noTargeting: true });
            expect(namedConsent.getNoTargeting()).toBe(true);

            defaultManager.setPrivacyControl({ noTargeting: false });
            expect(namedConsent.getNoTargeting()).toBe(false);

            // An explicit opt-out set on the named instance is not cleared by
            // a default-instance update that sets the flag to false.
            named.setPrivacyControl({ noTargeting: true });
            defaultManager.setPrivacyControl({ noTargeting: false });
            expect(namedConsent.getNoTargeting()).toBe(true);
        } finally {
            if (prevMParticle === undefined) {
                delete (window as any).mParticle;
            } else {
                (window as any).mParticle = prevMParticle;
            }
        }
    });

    it('inherits restrictions from the older default-instance privacy entry when default cache is absent', () => {
        (window as any)[WIN_PAGE_PRIVACY_KEY] = {
            [Constants.DefaultInstance]: {
                noFunctional: true,
                noTargeting: true,
            },
        };
        expect((window as any).__mpRoktDefaultPrivacy__).toBeUndefined();

        const named = new RoktManager('legacy-fallback-named');
        const namedConsent = noFlags();
        named._bindCookieConsentManager(namedConsent);

        expect(namedConsent.getNoFunctional()).toBe(true);
        expect(namedConsent.getNoTargeting()).toBe(true);
        expect(namedConsent.getDoNotShareOrSell()).toBe(false);
        expect(named.hasPageTargetingOptOut()).toBe(true);

        named.setPrivacyControl({ doNotShareOrSell: true });
        expect(namedConsent.getNoFunctional()).toBe(true);
        expect(namedConsent.getNoTargeting()).toBe(true);
        expect(namedConsent.getDoNotShareOrSell()).toBe(true);
    });
});
