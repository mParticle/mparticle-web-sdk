import '../../src/Rokt-Kit';
import * as storage from '../../src/storage';
import { isDevicePersistenceDisabled, setDevicePersistenceDisabled } from '../../src/storage';
import {
  applyPreselectionConfigSetting,
  canReadFormEmailInput,
  dispatchPreselect,
  isReadableFormEmailChange,
  recordShopperInput,
} from '../../src/preselection/preselection';
import {
  getPendingPreselect,
  setPendingPreselect,
} from '../../src/preselection/pendingPreselectStorage';

/* eslint-disable @typescript-eslint/no-explicit-any */

type Flags = Record<string, boolean>;

// Mirrors core's cookie consent manager: init OR page OR consent-derived flags, with $NoTargeting kept in step.
// Kept local so the kit spec never loads core source, which kit CI does not install dependencies for.
function createManager(initFlags: Flags) {
  const manager = {
    pageFlags: {} as Flags,
    derived: {} as Flags,
    replaceDerivedFlags: vi.fn((flags: Flags) => {
      manager.derived = { ...flags };
    }),
    get(key: string) {
      return initFlags[key] === true || manager.pageFlags[key] === true || manager.derived[key] === true;
    },
    getNoTargeting: () => manager.get('noTargeting'),
    getNoFunctional: () => manager.get('noFunctional'),
    // Init or page only, and never part of getNoFunctional, as in core.
    getNoRoktFunctional: () => initFlags.noRoktFunctional === true || manager.pageFlags.noRoktFunctional === true,
    getDoNotShareOrSell: () => manager.get('doNotShareOrSell'),
    syncNoTargetingAttribute: vi.fn((user: any) => {
      if (!user) return;
      if (manager.getNoTargeting()) {
        user.setUserAttribute('$NoTargeting', true);
      } else if (Object.prototype.hasOwnProperty.call(user.getAllUserAttributes(), '$NoTargeting')) {
        user.removeUserAttribute('$NoTargeting');
      }
    }),
  };
  return manager;
}

describe('Rokt consent privacy mapping', () => {
  const mp = (window as any).mParticle;
  let kit: any;
  let consent: Record<string, { Consented?: unknown }>;
  let manager: ReturnType<typeof createManager>;
  let launcher: any;
  let attributes: Record<string, unknown>;
  let mpid: string;
  let onSetUserAttribute: () => void;
  const originalGetInstance = mp.getInstance;
  const originalIdentity = mp.Identity;
  const originalRokt = mp.Rokt;
  const originalGetActiveForwarders = mp._getActiveForwarders;

  // Core builds a new user wrapper on every getCurrentUser call.
  const currentUser = () => ({
    getMPID: () => mpid,
    getConsentState: () => ({ getGDPRConsentState: () => consent }),
    getAllUserAttributes: () => attributes,
    setUserAttribute: (key: string, value: unknown) => {
      attributes[key] = value;
      onSetUserAttribute();
    },
    removeUserAttribute: (key: string) => {
      delete attributes[key];
    },
  });

  const useManager = (initFlags: Flags = {}) => {
    manager = createManager({ ...mp.Rokt.launcherOptions, ...initFlags });
    mp.getInstance = () => ({ _CookieConsentManager: manager, setIntegrationAttribute: () => {} });
  };

  const initKit = (settings: Record<string, unknown> = {}) => {
    kit.init({ accountId: '000000', ...settings }, null, true, null, {});
  };

  const mappingSetting = JSON.stringify([
    { map: 'targeted_advertising', value: 'noTargeting' },
    { map: 'functional', value: 'noFunctional' },
    { map: 'sale_of_data', value: 'doNotShareOrSell' },
  ]);

  beforeEach(() => {
    kit = new mp.forwarder.constructor();
    kit.attachLauncher = vi.fn(() => Promise.resolve());
    consent = {};
    attributes = {};
    mpid = '123';
    onSetUserAttribute = () => {};
    mp.Rokt = { launcherOptions: {} };
    mp.Identity = { getCurrentUser: currentUser };
    mp._getActiveForwarders = () => [kit];
    useManager();
    launcher = { setPrivacyControl: vi.fn(), selectPlacements: vi.fn(() => ({})) };
  });

  afterEach(() => {
    mp.getInstance = originalGetInstance;
    mp.Identity = originalIdentity;
    mp.Rokt = originalRokt;
    mp._getActiveForwarders = originalGetActiveForwarders;
    setDevicePersistenceDisabled(false);
    localStorage.clear();
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('parses purpose-keyed settings like GA4, trims and lowercases purposes and ignores unknown flags', () => {
    consent.targeted_advertising = { Consented: false };
    initKit({
      consentMappingSDK: JSON.stringify([
        { map: ' Targeted_Advertising ', value: 'noTargeting' },
        { map: 'targeted_advertising', value: 'unknownFlag' },
        { map: '   ', value: 'noFunctional' },
      ]),
    });
    expect(kit._consentMappings).toEqual([{ map: 'targeted_advertising', value: 'noTargeting' }]);
    expect(manager.derived.noTargeting).toBe(true);
    expect(kit.attachLauncher).toHaveBeenCalledWith('000000', expect.objectContaining({ noTargeting: true }));
  });

  it('never writes $NoTargeting from init, so core re-initializing forwarders cannot re-enter init', () => {
    consent.targeted_advertising = { Consented: false };
    attributes.$NoTargeting = true;
    const initSpy = vi.spyOn(kit, 'init');
    // Core's setUserAttribute re-runs initForwarders, which calls init on a kit not yet marked initialized.
    onSetUserAttribute = () => initKit({ consentMappingSDK: mappingSetting });
    expect(() => initKit({ consentMappingSDK: mappingSetting })).not.toThrow();
    expect(initSpy).toHaveBeenCalledTimes(1);
    expect(kit.attachLauncher).toHaveBeenCalledTimes(1);
    expect(manager.syncNoTargetingAttribute).not.toHaveBeenCalled();
  });

  it('syncs $NoTargeting once after init for the user core synced before the mapping applied', () => {
    consent.targeted_advertising = { Consented: false };
    initKit({ consentMappingSDK: mappingSetting });
    kit.process({ EventDataType: 4, EventName: 'event', EventAttributes: {} });
    kit.process({ EventDataType: 4, EventName: 'event', EventAttributes: {} });
    expect(manager.syncNoTargetingAttribute).toHaveBeenCalledTimes(1);
    expect(attributes.$NoTargeting).toBe(true);
  });

  it('does not loop when a $NoTargeting write fans back into the kit', () => {
    initKit({ consentMappingSDK: mappingSetting });
    onSetUserAttribute = () => kit.process({ EventDataType: 4, EventName: 'attribute change', EventAttributes: {} });
    consent.targeted_advertising = { Consented: false };
    kit.process({ EventDataType: 4, EventName: 'event', EventAttributes: {} });
    expect(manager.syncNoTargetingAttribute).toHaveBeenCalledTimes(1);
    expect(attributes.$NoTargeting).toBe(true);
  });

  it('only maps strict GDPR declines, ignoring grants and missing purposes', () => {
    initKit({ consentMappingSDK: mappingSetting });
    consent = { targeted_advertising: { Consented: false }, functional: { Consented: true } };
    kit.refreshConsentPrivacy();
    expect(manager.derived).toEqual({ noTargeting: true, noFunctional: false, doNotShareOrSell: false });
    consent = { targeted_advertising: { Consented: 'false' } };
    kit.refreshConsentPrivacy();
    expect(manager.derived.noTargeting).toBe(false);
  });

  it('keeps init and page opt-outs when consent is declined and then granted', () => {
    mp.Rokt.launcherOptions.noTargeting = true;
    useManager();
    initKit({ consentMappingSDK: mappingSetting });
    kit.launcher = launcher;
    manager.pageFlags.doNotShareOrSell = true;
    consent.functional = { Consented: false };
    kit.refreshConsentPrivacy();
    expect(launcher.setPrivacyControl).toHaveBeenLastCalledWith({
      noTargeting: true,
      noFunctional: true,
      doNotShareOrSell: true,
    });
    expect(isDevicePersistenceDisabled()).toBe(true);
    consent.functional = { Consented: true };
    kit.refreshConsentPrivacy();
    expect(launcher.setPrivacyControl).toHaveBeenLastCalledWith({
      noTargeting: true,
      noFunctional: false,
      doNotShareOrSell: true,
    });
    expect(isDevicePersistenceDisabled()).toBe(false);
  });

  it('keeps $NoTargeting in step on decline, grant and a page opt-out, and per user rather than per wrapper', () => {
    initKit({ consentMappingSDK: mappingSetting });
    consent.targeted_advertising = { Consented: false };
    kit.refreshConsentPrivacy();
    kit.refreshConsentPrivacy();
    expect(attributes.$NoTargeting).toBe(true);
    expect(manager.syncNoTargetingAttribute).toHaveBeenCalledTimes(1);
    mpid = '456';
    attributes = {};
    kit.refreshConsentPrivacy();
    expect(attributes.$NoTargeting).toBe(true);
    expect(manager.syncNoTargetingAttribute).toHaveBeenCalledTimes(2);
    consent.targeted_advertising = { Consented: true };
    kit.refreshConsentPrivacy();
    expect(attributes.$NoTargeting).toBeUndefined();
    manager.pageFlags.noTargeting = true;
    kit.refreshConsentPrivacy();
    expect(attributes.$NoTargeting).toBe(true);
  });

  it('keeps a decline when several purposes map to one flag', () => {
    initKit({
      consentMappingSDK: JSON.stringify([
        { map: 'targeted_advertising', value: 'noTargeting' },
        { map: 'other', value: 'noTargeting' },
      ]),
    });
    consent = { targeted_advertising: { Consented: false }, other: { Consented: true } };
    kit.refreshConsentPrivacy();
    expect(manager.derived.noTargeting).toBe(true);
  });

  it('refreshes before a page-view signal and clears derived flags for a new user', () => {
    initKit({ consentMappingSDK: mappingSetting });
    consent.targeted_advertising = { Consented: false };
    kit.process({ EventDataType: 3, EventName: 'page view', EventAttributes: {} });
    expect(kit.isPageHistoryAllowed()).toBe(false);
    mp.Identity.getCurrentUser = () => ({ ...currentUser(), getMPID: () => '789', getConsentState: () => null });
    kit.process({ EventDataType: 4, EventName: 'event', EventAttributes: {} });
    expect(manager.derived.noTargeting).toBe(false);
    expect(kit.isPageHistoryAllowed()).toBe(true);
  });

  it('refreshes on placement entry and again after an asynchronous wait', async () => {
    initKit({ consentMappingSDK: mappingSetting });
    kit.launcher = launcher;
    let finish: () => void;
    kit._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const placement = kit.selectPlacements({});
    consent.sale_of_data = { Consented: false };
    finish!();
    await placement;
    expect(manager.derived.doNotShareOrSell).toBe(true);
    expect(launcher.selectPlacements).toHaveBeenCalled();
    expect(launcher.setPrivacyControl.mock.invocationCallOrder.slice(-1)[0]).toBeLessThan(
      launcher.selectPlacements.mock.invocationCallOrder[0],
    );
    expect(launcher.setPrivacyControl).toHaveBeenLastCalledWith({
      noTargeting: false,
      noFunctional: false,
      doNotShareOrSell: true,
    });
  });

  it('updates saved launcher options without making consent an init opt-out', () => {
    initKit({ consentMappingSDK: mappingSetting });
    kit._launcherAttachState.context = {
      accountId: '000000',
      launcherOptions: { sandbox: true },
      legacyRoktExtensions: [],
    };
    consent.targeted_advertising = { Consented: false };
    kit.refreshConsentPrivacy();
    expect(kit._launcherAttachState.context.launcherOptions.noTargeting).toBe(true);
    expect(mp.Rokt.launcherOptions.noTargeting).toBeUndefined();
    consent.targeted_advertising = { Consented: true };
    kit.refreshConsentPrivacy();
    expect(kit._launcherAttachState.context.launcherOptions).toEqual({ sandbox: true });
  });

  it.each([
    ['no privacy options', {}],
    ['noDeviceId', { noDeviceId: true }],
    ['init opt-outs', { noTargeting: true, doNotShareOrSell: true }],
  ])('leaves partners without a mapping or page opt-out unchanged (%s)', (_name, options) => {
    mp.Rokt.launcherOptions = { ...options };
    useManager({
      noTargeting: (options as Flags).noDeviceId === true,
      noFunctional: (options as Flags).noDeviceId === true,
    });
    const persistence = vi.spyOn(storage, 'setDevicePersistenceDisabled');
    initKit();
    const initPersistenceCalls = persistence.mock.calls.length;
    expect(kit.attachLauncher.mock.calls[0][1]).toEqual({ ...options, integrationName: kit.integrationName });
    kit.launcher = launcher;
    kit._launcherAttachState.context = {
      accountId: '000000',
      launcherOptions: { ...options },
      legacyRoktExtensions: [],
    };
    consent.targeted_advertising = { Consented: false };
    kit.process({ EventDataType: 4, EventName: 'event', EventAttributes: {} });
    kit.onUserIdentified(currentUser());
    kit.refreshConsentPrivacy();
    expect(manager.replaceDerivedFlags).not.toHaveBeenCalled();
    expect(manager.syncNoTargetingAttribute).not.toHaveBeenCalled();
    expect(launcher.setPrivacyControl).not.toHaveBeenCalled();
    expect(persistence.mock.calls.length).toBe(initPersistenceCalls);
    expect(kit._launcherAttachState.context.launcherOptions).toEqual(options);
  });

  it('applies a page opt-out to the launcher without a mapping', () => {
    initKit();
    kit.launcher = launcher;
    kit._launcherAttachState.context = { accountId: '000000', launcherOptions: {}, legacyRoktExtensions: [] };
    manager.pageFlags.noTargeting = true;
    kit.process({ EventDataType: 4, EventName: 'event', EventAttributes: {} });
    kit.process({ EventDataType: 4, EventName: 'event', EventAttributes: {} });
    expect(manager.replaceDerivedFlags).not.toHaveBeenCalled();
    expect(launcher.setPrivacyControl).toHaveBeenCalledTimes(1);
    expect(launcher.setPrivacyControl).toHaveBeenLastCalledWith({
      noTargeting: true,
      noFunctional: false,
      doNotShareOrSell: false,
    });
    expect(kit._launcherAttachState.context.launcherOptions).toEqual({ noTargeting: true });
    expect(attributes.$NoTargeting).toBe(true);
  });

  it('creates a launcher with a decline made before the launcher script loaded', async () => {
    const originalWindowRokt = (window as any).Rokt;
    const createLauncher = vi.fn(() => Promise.resolve({ selectPlacements: vi.fn() }));
    (window as any).Rokt = { createLauncher, createLocalLauncher: vi.fn() };
    try {
      initKit({ consentMappingSDK: mappingSetting });
      const [accountId, initOptions] = kit.attachLauncher.mock.calls[0];
      expect(initOptions.noTargeting).toBeUndefined();
      consent.targeted_advertising = { Consented: false };
      kit.refreshConsentPrivacy();
      kit.isPartnerInLocalLauncherTestGroup = () => false;
      kit.initRoktLauncher = vi.fn();
      await mp.forwarder.constructor.prototype.attachLauncher.call(kit, accountId, initOptions);
      expect(createLauncher).toHaveBeenCalledWith(expect.objectContaining({ accountId, noTargeting: true }));
      expect(initOptions.noTargeting).toBeUndefined();

      consent.targeted_advertising = { Consented: true };
      kit.refreshConsentPrivacy();
      await mp.forwarder.constructor.prototype.attachLauncher.call(kit, accountId, initOptions);
      expect((createLauncher.mock.calls[1] as any[])[0].noTargeting).toBeUndefined();
    } finally {
      (window as any).Rokt = originalWindowRokt;
    }
  });

  it('creates a launcher with unchanged options when there is no mapping or page opt-out', async () => {
    const originalWindowRokt = (window as any).Rokt;
    const createLauncher = vi.fn(() => Promise.resolve({ selectPlacements: vi.fn() }));
    (window as any).Rokt = { createLauncher, createLocalLauncher: vi.fn() };
    mp.Rokt.launcherOptions = { noTargeting: true, sandbox: true };
    useManager();
    try {
      initKit();
      const [accountId, initOptions] = kit.attachLauncher.mock.calls[0];
      kit.isPartnerInLocalLauncherTestGroup = () => false;
      kit.initRoktLauncher = vi.fn();
      await mp.forwarder.constructor.prototype.attachLauncher.call(kit, accountId, initOptions);
      expect(createLauncher).toHaveBeenCalledWith({ accountId, ...initOptions });
    } finally {
      (window as any).Rokt = originalWindowRokt;
    }
  });

  it('sends a grant made while the launcher was being created once it attaches', async () => {
    const originalWindowRokt = (window as any).Rokt;
    let resolveLauncher: (value: unknown) => void = () => {};
    const createLauncher = vi.fn(() => new Promise((resolve) => (resolveLauncher = resolve)));
    (window as any).Rokt = { createLauncher, createLocalLauncher: vi.fn() };
    try {
      initKit({ consentMappingSDK: mappingSetting });
      const [accountId, initOptions] = kit.attachLauncher.mock.calls[0];
      consent.targeted_advertising = { Consented: false };
      kit.refreshConsentPrivacy();
      kit.isPartnerInLocalLauncherTestGroup = () => false;
      kit.initRoktLauncher = vi.fn((created: unknown) => {
        kit.launcher = created;
        kit.refreshConsentPrivacy();
      });
      const attached = mp.forwarder.constructor.prototype.attachLauncher.call(kit, accountId, initOptions);
      expect(createLauncher).toHaveBeenCalledWith(expect.objectContaining({ noTargeting: true }));

      consent.targeted_advertising = { Consented: true };
      kit.process({ EventDataType: 4, EventName: 'event', EventAttributes: {} });
      resolveLauncher(launcher);
      await attached;
      expect(launcher.setPrivacyControl).toHaveBeenCalledTimes(1);
      expect(launcher.setPrivacyControl).toHaveBeenLastCalledWith({
        noTargeting: false,
        noFunctional: false,
        doNotShareOrSell: false,
      });
      kit.process({ EventDataType: 4, EventName: 'event', EventAttributes: {} });
      expect(launcher.setPrivacyControl).toHaveBeenCalledTimes(1);
    } finally {
      (window as any).Rokt = originalWindowRokt;
    }
  });

  it('does not start an exit-intent selection after a decline the kit has not yet refreshed', () => {
    const config = { placementIdentifier: 'exit' };
    const selectPlacements = vi.fn(() => Promise.resolve({}));
    mp.Rokt.selectPlacements = selectPlacements;
    initKit({ consentMappingSDK: mappingSetting });
    kit._exitIntentEnabledForAccount = true;
    kit.getEffectiveExitIntentConfig = vi.fn(() => config);
    kit._exitIntentConfig = config;
    consent.targeted_advertising = { Consented: false };
    expect(kit.handleExitIntent('mouse-exit-top', {})).toBe(false);
    expect(selectPlacements).not.toHaveBeenCalled();
    expect(kit._exitIntentConfig).toBeNull();
  });

  it('drops an exit-intent selection that waited across a targeting decline', async () => {
    const config = { placementIdentifier: 'exit' };
    initKit({ consentMappingSDK: mappingSetting });
    kit.launcher = launcher;
    kit._exitIntentEnabledForAccount = true;
    kit.getEffectiveExitIntentConfig = vi.fn(() => config);
    kit._exitIntentConfig = config;
    kit.extractExitIntentIdentifier = () => 'exit';
    let placement: unknown;
    mp.Rokt.selectPlacements = (options: Record<string, unknown>) => (placement = kit.selectPlacements(options));
    let finish: () => void;
    kit._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
      finish = resolve;
    });
    expect(kit.handleExitIntent('mouse-exit-top', {})).toBe(true);
    consent.targeted_advertising = { Consented: false };
    finish!();
    await placement;
    expect(launcher.selectPlacements).not.toHaveBeenCalled();
  });

  it('sends a waiting exit-intent selection without its internal marker when targeting stays allowed', async () => {
    const config = { placementIdentifier: 'exit' };
    initKit({ consentMappingSDK: mappingSetting });
    kit.launcher = launcher;
    kit._exitIntentConfig = config;
    kit.extractExitIntentIdentifier = () => 'exit';
    let placement: unknown;
    mp.Rokt.selectPlacements = (options: Record<string, unknown>) => (placement = kit.selectPlacements(options));
    let finish: () => void;
    kit._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
      finish = resolve;
    });
    kit.handleExitIntent('mouse-exit-top', {});
    finish!();
    await placement;
    expect(launcher.selectPlacements).toHaveBeenCalledTimes(1);
    expect(launcher.selectPlacements.mock.calls[0][0]).not.toHaveProperty('exitIntentOrigin');
  });

  it('sends a grant made while a terminated launcher was being recreated to the new launcher', async () => {
    const originalWindowRokt = (window as any).Rokt;
    let resolveLauncher: (value: unknown) => void = () => {};
    const createLauncher = vi.fn(() => new Promise((resolve) => (resolveLauncher = resolve)));
    (window as any).Rokt = { createLauncher, createLocalLauncher: vi.fn() };
    try {
      initKit({ consentMappingSDK: mappingSetting });
      const [accountId, initOptions] = kit.attachLauncher.mock.calls[0];
      const oldLauncher = { setPrivacyControl: vi.fn(), selectPlacements: vi.fn() };
      kit.launcher = oldLauncher;
      consent.targeted_advertising = { Consented: false };
      kit.refreshConsentPrivacy();
      kit.isPartnerInLocalLauncherTestGroup = () => false;
      kit.initRoktLauncher = vi.fn((created: unknown) => {
        kit.launcher = created;
        kit.refreshConsentPrivacy();
      });
      const recreated = mp.forwarder.constructor.prototype.attachLauncher.call(kit, accountId, initOptions);
      expect(createLauncher).toHaveBeenCalledWith(expect.objectContaining({ noTargeting: true }));

      consent.targeted_advertising = { Consented: true };
      kit.process({ EventDataType: 4, EventName: 'event', EventAttributes: {} });
      resolveLauncher(launcher);
      await recreated;
      expect(launcher.setPrivacyControl).toHaveBeenLastCalledWith({
        noTargeting: false,
        noFunctional: false,
        doNotShareOrSell: false,
      });
    } finally {
      (window as any).Rokt = originalWindowRokt;
    }
  });

  it('disarms exit intent on a targeting decline and re-arms it on a grant', () => {
    const config = { placementIdentifier: 'exit' };
    initKit({ consentMappingSDK: mappingSetting });
    kit._exitIntentEnabledForAccount = true;
    kit.getEffectiveExitIntentConfig = vi.fn(() => config);
    kit._exitIntentConfig = config;
    consent.targeted_advertising = { Consented: false };
    kit.refreshConsentPrivacy();
    expect(kit._exitIntentConfig).toBeNull();
    consent.targeted_advertising = { Consented: true };
    kit.refreshConsentPrivacy();
    expect(kit._exitIntentConfig).toBe(config);
  });

  it('disables device persistence but keeps page memory on a functional decline, and preserves GPC', () => {
    initKit({ consentMappingSDK: mappingSetting });
    consent.functional = { Consented: false };
    kit.refreshConsentPrivacy();
    expect(isDevicePersistenceDisabled()).toBe(true);
    expect(kit.isPageHistoryAllowed()).toBe(true);
    Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, value: true });
    expect(kit.isPageHistoryAllowed()).toBe(false);
    delete (navigator as any).globalPrivacyControl;
  });

  describe('preselection callbacks', () => {
    const PATHNAME = '/checkout/review';
    const preselectionConfig = JSON.stringify({
      schemaVersion: 1,
      entries: [
        {
          pathname: PATHNAME,
          targetPageIdentifier: 'confirmation_page',
          attributeKeys: ['email'],
          readEmailInput: true,
        },
      ],
    });
    const originalPathname = window.location.pathname;
    const originalGetActiveForwarders = mp._getActiveForwarders;

    beforeEach(() => {
      window.history.replaceState({}, '', PATHNAME);
      mp._getActiveForwarders = () => [kit];
    });

    afterEach(() => {
      window.history.replaceState({}, '', originalPathname);
      mp._getActiveForwarders = originalGetActiveForwarders;
      applyPreselectionConfigSetting('000000', undefined);
    });

    it.each([
      { label: 'goes out while consent holds', purpose: undefined, sent: true },
      { label: 'is dropped after a targeted_advertising decline', purpose: 'targeted_advertising', sent: false },
      { label: 'is dropped after a sale_of_data decline', purpose: 'sale_of_data', sent: false },
    ])('a typed email replacing a partner one that waited for the search $label', async ({ purpose, sent }) => {
      initKit({ consentMappingSDK: mappingSetting, preselectionConfig });
      kit.launcher = launcher;
      kit.filters = { filteredUser: currentUser() };
      kit.userAttributes = { email: 'shopper@example.c' };
      let finish: () => void;
      kit._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
        finish = resolve;
      });
      let placement: unknown;
      const rollback = vi.fn();
      const host = { selectPlacements: (options: any) => (placement = kit.selectPlacements(options)), log: vi.fn() };
      dispatchPreselect(
        host as any,
        {
          identifier: 'confirmation_page',
          preselect: true,
          attributes: { email: 'shopper@example.com' },
          preselectFormEmail: { key: 'email', mpid, replaced: true },
        },
        rollback,
      );
      if (purpose) consent[purpose] = { Consented: false };
      finish!();
      await placement;

      expect(launcher.selectPlacements).toHaveBeenCalledTimes(sent ? 1 : 0);
      expect(rollback).toHaveBeenCalledTimes(sent ? 0 : 1);
    });

    it.each([
      ['targeted_advertising', 'targeting', 'text'],
      ['sale_of_data', 'sharing', 'text'],
      ['targeted_advertising', 'targeting', 'email'],
      ['sale_of_data', 'sharing', 'email'],
    ])('never reads a committed %s form field after a %s decline made since the last refresh', (purpose, _label, type) => {
      initKit({ consentMappingSDK: mappingSetting, preselectionConfig });
      kit._preselectState.pending.push({ pathname: PATHNAME, event: { EventAttributes: {} } });
      consent[purpose] = { Consented: false };
      const input = document.createElement('input');
      input.type = type;
      const readValue = vi.fn(() => 'shopper@example.com');
      Object.defineProperty(input, 'value', { configurable: true, get: readValue });
      const event = { type: 'change', isTrusted: true, target: input } as unknown as Event;

      const host = kit.buildPreselectHost();
      const canRead = canReadFormEmailInput(kit._preselectState, host);
      recordShopperInput(event, canRead);

      expect(canRead).toBe(false);
      expect(isReadableFormEmailChange(kit._preselectState, host, event)).toBe(false);
      expect(readValue).not.toHaveBeenCalled();
    });

    it('applies a functional decline made since the last refresh before recording a payment pick', () => {
      initKit({ consentMappingSDK: mappingSetting, preselectionConfig });
      expect(kit.onPaymentPick).toBeTypeOf('function');
      consent.functional = { Consented: false };

      kit.onPaymentPick({ t: Date.now(), family: 'card' });

      expect(isDevicePersistenceDisabled()).toBe(true);
      expect(sessionStorage.length).toBe(0);
    });

    it('applies a targeting decline made since the last refresh before handling a checkout intent', () => {
      initKit({ consentMappingSDK: mappingSetting, preselectionConfig });
      expect(kit.onCheckoutIntent).toBeTypeOf('function');
      const storedKeys = localStorage.length + sessionStorage.length;
      consent.targeted_advertising = { Consented: false };

      kit.onCheckoutIntent({ kind: 'commit', t: Date.now() });

      expect(kit._effectivePrivacyFlags?.noTargeting).toBe(true);
      expect(localStorage.length + sessionStorage.length).toBe(storedKeys);
    });

    it('applies a targeting decline made since the last refresh before handling a route change', () => {
      initKit({ consentMappingSDK: mappingSetting, preselectionConfig });
      expect(kit.onRouteChange).toBeTypeOf('function');
      consent.targeted_advertising = { Consented: false };
      window.history.replaceState({}, '', `${PATHNAME}/next`);

      kit.onRouteChange();

      expect(kit._effectivePrivacyFlags?.noTargeting).toBe(true);
      expect(kit._lastPreselectPathname).not.toBe(`${PATHNAME}/next`);
    });

    describe('cart attribute callbacks', () => {
      const cartConfig = JSON.stringify({
        schemaVersion: 1,
        entries: [
          {
            pathname: PATHNAME,
            targetPageIdentifier: 'confirmation_page',
            attributeKeys: ['email'],
            cartIntent: true,
            cartUserAttribute: 'cartItems',
          },
        ],
      });
      const storesForgetTime = () => JSON.stringify({ ...localStorage }).includes('forgottenAt');

      it('records the cart forget time while targeting is allowed', () => {
        initKit({ consentMappingSDK: mappingSetting, preselectionConfig: cartConfig });

        kit.setUserAttribute('cartItems', '[]');

        expect(storesForgetTime()).toBe(true);
      });

      it.each([
        ['setting', (k: typeof kit) => k.setUserAttribute('cartItems', '[]')],
        ['removing', (k: typeof kit) => k.removeUserAttribute('cartItems')],
      ])('applies a targeting decline made since the last refresh before %s the cart attribute', (_label, act) => {
        initKit({ consentMappingSDK: mappingSetting, preselectionConfig: cartConfig });
        consent.targeted_advertising = { Consented: false };

        act(kit);

        expect(kit._effectivePrivacyFlags?.noTargeting).toBe(true);
        expect(storesForgetTime()).toBe(false);
      });

      it.each([
        ['setting', (k: typeof kit) => k.setUserAttribute('cartItems', '[]')],
        ['removing', (k: typeof kit) => k.removeUserAttribute('cartItems')],
      ])('applies a functional decline made since the last refresh before %s the cart attribute', (_label, act) => {
        initKit({ consentMappingSDK: mappingSetting, preselectionConfig: cartConfig });
        consent.functional = { Consented: false };

        act(kit);

        expect(isDevicePersistenceDisabled()).toBe(true);
        expect(storesForgetTime()).toBe(false);
      });
    });

    it('applies a decline made since the last refresh in the form listener before anything else', () => {
      initKit({ consentMappingSDK: mappingSetting, preselectionConfig });
      expect(kit._preselectEmailInputListener).toBeTypeOf('function');
      consent.sale_of_data = { Consented: false };
      const input = document.createElement('input');
      const readValue = vi.fn(() => 'shopper@example.com');
      Object.defineProperty(input, 'value', { configurable: true, get: readValue });

      kit._preselectEmailInputListener({ type: 'input', isTrusted: true, target: input } as unknown as Event);

      expect(kit._effectivePrivacyFlags?.doNotShareOrSell).toBe(true);
      expect(readValue).not.toHaveBeenCalled();
    });
  });

  describe('failure handling', () => {
    it('does not let a failing launcher setter escape, and retries it on the next refresh', () => {
      initKit({ consentMappingSDK: mappingSetting });
      const setPrivacyControl = vi.fn(() => {
        throw new Error('launcher is being torn down');
      });
      kit.launcher = { ...launcher, setPrivacyControl };
      consent.targeted_advertising = { Consented: false };

      expect(() => kit.process({ EventDataType: 4, EventName: 'event', EventAttributes: {} })).not.toThrow();
      expect(setPrivacyControl).toHaveBeenCalledTimes(1);

      kit.refreshConsentPrivacy();
      expect(setPrivacyControl).toHaveBeenCalledTimes(2);
    });

    it('retries a launcher setter whose promise rejected', async () => {
      initKit({ consentMappingSDK: mappingSetting });
      const setPrivacyControl = vi.fn(() => Promise.reject(new Error('rejected')));
      kit.launcher = { ...launcher, setPrivacyControl };
      consent.targeted_advertising = { Consented: false };

      kit.refreshConsentPrivacy();
      await Promise.resolve();
      await Promise.resolve();
      kit.refreshConsentPrivacy();

      expect(setPrivacyControl).toHaveBeenCalledTimes(2);
    });

    it('retries a launcher setter that failed while lifting the last restriction', () => {
      initKit({ consentMappingSDK: mappingSetting });
      let failing = false;
      const setPrivacyControl = vi.fn(() => {
        if (failing) throw new Error('launcher is being torn down');
      });
      kit.launcher = { ...launcher, setPrivacyControl };
      consent.targeted_advertising = { Consented: false };
      kit.refreshConsentPrivacy();
      expect(setPrivacyControl).toHaveBeenCalledTimes(1);

      failing = true;
      consent.targeted_advertising = { Consented: true };
      kit.refreshConsentPrivacy();
      expect(setPrivacyControl).toHaveBeenCalledTimes(2);

      failing = false;
      kit.refreshConsentPrivacy();
      expect(setPrivacyControl).toHaveBeenCalledTimes(3);
      kit.refreshConsentPrivacy();
      expect(setPrivacyControl).toHaveBeenCalledTimes(3);
    });

    it('disables kit storage even when the $NoTargeting sync throws', () => {
      initKit({ consentMappingSDK: mappingSetting });
      manager.syncNoTargetingAttribute.mockImplementation(() => {
        throw new Error('forwarder failed');
      });
      consent.targeted_advertising = { Consented: false };
      consent.functional = { Consented: false };

      expect(() => kit.refreshConsentPrivacy()).not.toThrow();
      expect(isDevicePersistenceDisabled()).toBe(true);
    });
  });

  describe('mapping values and older versions', () => {
    const captureLogs = () => {
      const helperKit = new mp.forwarder.constructor();
      helperKit.attachLauncher = vi.fn(() => Promise.resolve());
      helperKit.init({ accountId: '000000' }, null, true, null, {});
      return vi.spyOn(helperKit.testHelpers.LoggingService.prototype, 'log');
    };
    const loggedCodes = (log: ReturnType<typeof captureLogs>) =>
      log.mock.calls.map((call: any[]) => call[0]?.code).filter((code: string) => code === 'CONSENT_PRIVACY_WARNING');

    it('matches mapping values in any letter case', () => {
      initKit({ consentMappingSDK: JSON.stringify([{ map: 'targeted_advertising', value: 'NoTargeting' }]) });
      consent.targeted_advertising = { Consented: false };
      kit.refreshConsentPrivacy();
      expect(kit._effectivePrivacyFlags?.noTargeting).toBe(true);
    });

    it('reports an unknown mapping value once', () => {
      const log = captureLogs();
      initKit({
        consentMappingSDK: JSON.stringify([
          { map: 'a', value: 'noTargetting' },
          { map: 'b', value: 'noTargetting' },
        ]),
      });
      expect(kit._consentMappings).toEqual([]);
      expect(loggedCodes(log)).toHaveLength(1);
    });

    it('reports a mapping that an older mParticle SDK cannot apply', () => {
      const log = captureLogs();
      delete (manager as any).replaceDerivedFlags;
      initKit({ consentMappingSDK: mappingSetting });
      expect(loggedCodes(log)).toHaveLength(1);
    });

    it('reports a mapping that an older launcher cannot apply after it loads', () => {
      const log = captureLogs();
      initKit({ consentMappingSDK: mappingSetting });
      kit.launcher = { selectPlacements: vi.fn(() => ({})) };
      consent.targeted_advertising = { Consented: false };
      kit.refreshConsentPrivacy();
      expect(loggedCodes(log)).toHaveLength(1);
    });
  });

  it('sends the exit-intent config to the extension when targeting is granted after the launcher attached', () => {
    const config = { placementIdentifier: 'exit' };
    const setExtensionData = vi.fn();
    const originalRoktGlobal = (window as any).Rokt;
    (window as any).Rokt = { ...(originalRoktGlobal || {}), setExtensionData };
    try {
      consent.targeted_advertising = { Consented: false };
      initKit({ consentMappingSDK: mappingSetting });
      kit._exitIntentEnabledForAccount = true;
      kit.getEffectiveExitIntentConfig = vi.fn(() => config);
      kit.launcher = launcher;
      setExtensionData.mockClear();

      consent.targeted_advertising = { Consented: true };
      kit.refreshConsentPrivacy();

      expect(setExtensionData).toHaveBeenCalledTimes(1);
    } finally {
      (window as any).Rokt = originalRoktGlobal;
    }
  });
  describe('noRoktFunctional', () => {
    const KIT_STORAGE_KEY = 'mp-rokt-kit';
    const event = { EventDataType: 4, EventName: 'event', EventAttributes: {} };
    let originalWindowRokt: unknown;
    let createLauncher: ReturnType<typeof vi.fn>;

    beforeEach(() => {
      originalWindowRokt = (window as any).Rokt;
      createLauncher = vi.fn(() => Promise.resolve({ selectPlacements: vi.fn() }));
      (window as any).Rokt = { createLauncher, createLocalLauncher: vi.fn() };
      localStorage.setItem(KIT_STORAGE_KEY, JSON.stringify({ pageViews: [] }));
      sessionStorage.setItem(KIT_STORAGE_KEY, JSON.stringify({}));
    });

    afterEach(() => {
      (window as any).Rokt = originalWindowRokt;
    });

    // Runs the real attachLauncher with the options init handed to the mocked one.
    const createRealLauncher = async (): Promise<Record<string, unknown>> => {
      const [accountId, initOptions] = kit.attachLauncher.mock.calls[0];
      kit.isPartnerInLocalLauncherTestGroup = () => false;
      kit.initRoktLauncher = vi.fn();
      createLauncher.mockClear();
      await mp.forwarder.constructor.prototype.attachLauncher.call(kit, accountId, initOptions);
      return (createLauncher.mock.calls[0] as any[])[0];
    };

    it('is noFunctional for the launcher at creation and for kit storage when set in launcherOptions', async () => {
      mp.Rokt.launcherOptions = { noRoktFunctional: true, sandbox: true };
      useManager();
      initKit();

      expect(isDevicePersistenceDisabled()).toBe(true);
      expect(localStorage.getItem(KIT_STORAGE_KEY)).toBeNull();
      expect(sessionStorage.getItem(KIT_STORAGE_KEY)).toBeNull();
      expect(await createRealLauncher()).toEqual({
        accountId: '000000',
        noFunctional: true,
        sandbox: true,
        integrationName: kit.integrationName,
      });

      // Nothing beyond init restricts, so the launcher is not sent the flags again.
      kit.launcher = launcher;
      kit.process(event);
      expect(launcher.setPrivacyControl).not.toHaveBeenCalled();
      // A launcher recreated later is created with it too.
      expect(await createRealLauncher()).toEqual(expect.objectContaining({ noFunctional: true }));
    });

    it('applies an init noRoktFunctional with a core that does not know the flag', async () => {
      mp.Rokt.launcherOptions = { noRoktFunctional: true };
      useManager();
      delete (manager as any).getNoRoktFunctional;
      initKit();

      expect(isDevicePersistenceDisabled()).toBe(true);
      expect(await createRealLauncher()).toEqual(expect.objectContaining({ noFunctional: true }));
    });

    it('sends the launcher noFunctional when the page sets it, and clears it when the page sets false', () => {
      initKit();
      expect(isDevicePersistenceDisabled()).toBe(false);
      expect(localStorage.getItem(KIT_STORAGE_KEY)).not.toBeNull();
      kit.launcher = launcher;
      kit._launcherAttachState.context = { accountId: '000000', launcherOptions: {}, legacyRoktExtensions: [] };

      manager.pageFlags.noRoktFunctional = true;
      kit.process(event);
      expect(launcher.setPrivacyControl).toHaveBeenCalledTimes(1);
      expect(launcher.setPrivacyControl).toHaveBeenLastCalledWith({
        noTargeting: false,
        noFunctional: true,
        doNotShareOrSell: false,
      });
      expect(isDevicePersistenceDisabled()).toBe(true);
      expect(localStorage.getItem(KIT_STORAGE_KEY)).toBeNull();
      expect(sessionStorage.getItem(KIT_STORAGE_KEY)).toBeNull();
      expect(kit._launcherAttachState.context.launcherOptions).toEqual({ noFunctional: true });
      // It never feeds core's noFunctional or consent-derived flags.
      expect(manager.getNoFunctional()).toBe(false);
      expect(manager.replaceDerivedFlags).not.toHaveBeenCalled();
      expect(manager.syncNoTargetingAttribute).not.toHaveBeenCalled();

      manager.pageFlags.noRoktFunctional = false;
      kit.process(event);
      expect(launcher.setPrivacyControl).toHaveBeenCalledTimes(2);
      expect(launcher.setPrivacyControl).toHaveBeenLastCalledWith({
        noTargeting: false,
        noFunctional: false,
        doNotShareOrSell: false,
      });
      expect(isDevicePersistenceDisabled()).toBe(false);
      expect(kit._launcherAttachState.context.launcherOptions).toEqual({});
    });

    it('creates the launcher with noFunctional when the page set noRoktFunctional before it loaded', async () => {
      manager.pageFlags.noRoktFunctional = true;
      initKit();
      expect(isDevicePersistenceDisabled()).toBe(true);
      expect(await createRealLauncher()).toEqual(expect.objectContaining({ noFunctional: true }));
    });

    it('keeps init, page and consent contributions separate', () => {
      mp.Rokt.launcherOptions = { noRoktFunctional: true };
      useManager();
      initKit({ consentMappingSDK: mappingSetting });
      kit.launcher = launcher;

      // Clearing a page noFunctional or noRoktFunctional cannot undo the init noRoktFunctional.
      manager.pageFlags.noFunctional = true;
      manager.pageFlags.noRoktFunctional = false;
      kit.refreshConsentPrivacy();
      manager.pageFlags.noFunctional = false;
      kit.refreshConsentPrivacy();
      expect(launcher.setPrivacyControl.mock.calls.every((call: any[]) => call[0].noFunctional === true)).toBe(true);
      expect(isDevicePersistenceDisabled()).toBe(true);

      // Without init: a consent decline and the page flag each hold noFunctional on their own.
      mp.Rokt.launcherOptions = {};
      useManager();
      initKit({ consentMappingSDK: mappingSetting });
      kit.launcher = launcher;
      launcher.setPrivacyControl.mockClear();
      consent.functional = { Consented: false };
      manager.pageFlags.noRoktFunctional = true;
      kit.refreshConsentPrivacy();
      manager.pageFlags.noRoktFunctional = false;
      kit.refreshConsentPrivacy();
      expect(launcher.setPrivacyControl).toHaveBeenLastCalledWith(expect.objectContaining({ noFunctional: true }));
      expect(manager.derived.noFunctional).toBe(true);

      manager.pageFlags.noRoktFunctional = true;
      consent.functional = { Consented: true };
      kit.refreshConsentPrivacy();
      expect(launcher.setPrivacyControl).toHaveBeenLastCalledWith(expect.objectContaining({ noFunctional: true }));
      expect(manager.derived.noFunctional).toBe(false);

      manager.pageFlags.noRoktFunctional = false;
      kit.refreshConsentPrivacy();
      expect(launcher.setPrivacyControl).toHaveBeenLastCalledWith(expect.objectContaining({ noFunctional: false }));
    });

    it('keeps noFunctional for the launcher across a user switch', () => {
      initKit();
      kit.launcher = launcher;
      manager.pageFlags.noRoktFunctional = true;
      kit.process(event);

      mpid = '456';
      kit.onUserIdentified(currentUser());
      kit.process(event);

      expect(launcher.setPrivacyControl).toHaveBeenCalledTimes(1);
      expect(launcher.setPrivacyControl).toHaveBeenLastCalledWith(expect.objectContaining({ noFunctional: true }));
      expect(isDevicePersistenceDisabled()).toBe(true);
    });

    it('leaves noFunctional behaviour unchanged when both are set', async () => {
      const run = async (options: Record<string, boolean>) => {
        localStorage.setItem(KIT_STORAGE_KEY, JSON.stringify({ pageViews: [] }));
        mp.Rokt.launcherOptions = { ...options };
        useManager();
        kit = new mp.forwarder.constructor();
        kit.attachLauncher = vi.fn(() => Promise.resolve());
        initKit();
        const created = await createRealLauncher();
        delete created.integrationName;
        kit.launcher = launcher;
        kit.process(event);
        return {
          created,
          devicePersistenceDisabled: isDevicePersistenceDisabled(),
          kitStorage: localStorage.getItem(KIT_STORAGE_KEY),
          setPrivacyControlCalls: launcher.setPrivacyControl.mock.calls.length,
        };
      };

      const noFunctional = await run({ noFunctional: true });
      const both = await run({ noFunctional: true, noRoktFunctional: true });

      expect(both).toEqual(noFunctional);
      expect(both.created.noFunctional).toBe(true);
    });

    describe("an anonymous shopper's mParticle IDs", () => {
      const originalGetDeviceId = mp.getDeviceId;
      const originalLogEvent = mp.logEvent;
      let identities: Record<string, string>;

      beforeEach(() => {
        identities = {};
        mp.getDeviceId = () => 'device-1';
        mp.logEvent = vi.fn();
      });

      afterEach(() => {
        mp.getDeviceId = originalGetDeviceId;
        mp.logEvent = originalLogEvent;
      });

      // The kit's filtered user, holding the identities the connection passes on.
      const shopper = () => ({ ...currentUser(), getUserIdentities: () => ({ userIdentities: { ...identities } }) });

      const setUp = (launcherOptions: Record<string, boolean> = {}, settings: Record<string, unknown> = {}) => {
        mp.Rokt.launcherOptions = { ...launcherOptions };
        useManager();
        initKit(settings);
        kit.launcher = launcher;
        kit.filters = { filteredUser: shopper(), filterUserAttributes: (a: any) => a, userAttributeFilters: [] };
      };

      const sentAttributes = async (attributes: Record<string, unknown> = {}) => {
        await kit.selectPlacements({ identifier: 'checkout', attributes });
        return launcher.selectPlacements.mock.calls[launcher.selectPlacements.mock.calls.length - 1][0].attributes;
      };

      it('leaves the MPID and device ID out of the offers call, while the mParticle event keeps them', async () => {
        setUp({ noRoktFunctional: true });
        const sent = await sentAttributes({ shoe_size: '9' });

        expect(sent).not.toHaveProperty('mpid');
        expect(sent).not.toHaveProperty('mparticle_device_id');
        expect(sent.shoe_size).toBe('9');

        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(mp.logEvent).toHaveBeenCalledWith(
          'selectPlacements',
          expect.anything(),
          expect.objectContaining({ mpid: '123', mparticle_device_id: 'device-1' }),
        );
      });

      it('leaves them out when the page sets noRoktFunctional', async () => {
        setUp();
        manager.pageFlags.noRoktFunctional = true;
        const sent = await sentAttributes();
        expect(sent).not.toHaveProperty('mpid');
        expect(sent).not.toHaveProperty('mparticle_device_id');
      });

      it.each([
        ['an email', { email: 'shopper@example.com' }, {}],
        ['a customer ID', { customerid: 'c-1' }, {}],
        ['a hashed email in the mapped identity type', { other: 'a1b2c3' }, { hashedEmailUserIdentityType: 'Other' }],
      ])('keeps both for a shopper with %s', async (_label, held, settings) => {
        identities = held as Record<string, string>;
        setUp({ noRoktFunctional: true }, settings);
        const sent = await sentAttributes();
        expect(sent.mpid).toBe('123');
        expect(sent.mparticle_device_id).toBe('device-1');
      });

      it.each([
        ['no flag', {}],
        ['noFunctional alone', { noFunctional: true }],
      ])('sends both as today under %s', async (_label, launcherOptions) => {
        setUp(launcherOptions as Record<string, boolean>);
        const sent = await sentAttributes();
        expect(sent.mpid).toBe('123');
        expect(sent.mparticle_device_id).toBe('device-1');
      });

      it('still leaves them out when noFunctional is set alongside noRoktFunctional', async () => {
        setUp({ noFunctional: true, noRoktFunctional: true });
        const sent = await sentAttributes();
        expect(sent).not.toHaveProperty('mpid');
        expect(sent).not.toHaveProperty('mparticle_device_id');
      });

      it('still leaves them out when consent derives noFunctional alongside noRoktFunctional', async () => {
        consent.functional = { Consented: false };
        setUp({ noRoktFunctional: true }, { consentMappingSDK: mappingSetting });
        const sent = await sentAttributes();
        expect(sent).not.toHaveProperty('mpid');
        expect(sent).not.toHaveProperty('mparticle_device_id');
      });

      it('keeps leaving them out after consent turns on noFunctional mid-page', async () => {
        setUp({ noRoktFunctional: true }, { consentMappingSDK: mappingSetting });
        expect(await sentAttributes()).not.toHaveProperty('mpid');

        consent.functional = { Consented: false };
        kit.refreshConsentPrivacy();
        expect(manager.getNoFunctional()).toBe(true);

        const sent = await sentAttributes();
        expect(sent).not.toHaveProperty('mpid');
        expect(sent).not.toHaveProperty('mparticle_device_id');
      });

      it.each([
        ['partner', 'partner'],
        ['user', 'user'],
        ['session', 'session'],
      ])('cannot be put back by %s attributes of the same name', async (_label, source) => {
        setUp({ noRoktFunctional: true });
        const leaked = { mpid: 'leaked', mparticle_device_id: 'leaked' };
        if (source === 'user') kit.userAttributes = { ...leaked };
        if (source === 'session') mp.Rokt.getLocalSessionAttributes = () => ({ ...leaked });
        const sent = await sentAttributes(source === 'partner' ? { ...leaked } : {});
        expect(sent).not.toHaveProperty('mpid');
        expect(sent).not.toHaveProperty('mparticle_device_id');
      });

      describe('with a named instance and the default instance set differently', () => {
        // Each instance has its own Rokt manager and consent manager, as in core.
        const instance = (isOptedOut: boolean) => ({
          _CookieConsentManager: createManager({ noRoktFunctional: isOptedOut }),
          _RoktManager: { launcherOptions: { noRoktFunctional: isOptedOut } },
          _Store: { isEnabled: true },
          Identity: { getCurrentUser: currentUser },
          getDeviceId: () => 'device-1',
          setIntegrationAttribute: () => {},
        });

        it.each([
          ['named', 'named', true],
          ['named', 'default', false],
          ['default', 'default', true],
          ['default', 'named', false],
        ])(
          'on a kit owned by the %s instance, with the %s instance opted out, strips them: %s',
          async (owner, optedOut, strips) => {
            const named = instance(optedOut === 'named');
            const defaultInstance = instance(optedOut === 'default');
            mp.getInstance = (name?: string) => (name === 'named_instance' ? named : defaultInstance);
            mp.Rokt = defaultInstance._RoktManager;
            if (owner === 'named') kit._mpInstanceName = 'named_instance';
            initKit();
            kit.launcher = launcher;
            kit.filters = { filteredUser: shopper(), filterUserAttributes: (a: any) => a, userAttributeFilters: [] };

            const sent = await sentAttributes();

            // The launcher's noFunctional comes from the same instance's flags.
            expect(kit.getInitPrivacyFlags().noFunctional).toBe(strips);
            if (strips) {
              expect(sent).not.toHaveProperty('mpid');
              expect(sent).not.toHaveProperty('mparticle_device_id');
            } else {
              expect(sent.mpid).toBe('123');
              expect(sent.mparticle_device_id).toBe('device-1');
            }
          },
        );
      });

      it('sends both on the next call once the shopper is identified mid-page', async () => {
        setUp({ noRoktFunctional: true });
        expect(await sentAttributes()).not.toHaveProperty('mpid');

        identities = { email: 'shopper@example.com' };
        mpid = '456';
        kit.filters.filteredUser = shopper();
        kit.onUserIdentified(shopper());
        const sent = await sentAttributes();
        expect(sent.mpid).toBe('456');
        expect(sent.mparticle_device_id).toBe('device-1');
      });
    });

    it('is not accepted as a consent mapping value', () => {
      initKit({ consentMappingSDK: JSON.stringify([{ map: 'functional', value: 'noRoktFunctional' }]) });
      expect(kit._consentMappings).toEqual([]);
    });
  });

  describe('consent and opt-out gates on selectPlacements', () => {
    const marketingConsentRules = () => ({
      includeOnMatch: true,
      values: [
        {
          consentPurpose: String(mp.generateHash('1marketing')),
          hasConsented: true,
        },
      ],
    });

    it('dispatches selectPlacements when removed from activeForwarders by a non-consent filter while consent allows', () => {
      consent.marketing = { Consented: true };
      initKit();
      kit.launcher = launcher;
      kit.filteringConsentRuleValues = marketingConsentRules();
      mp._getActiveForwarders = () => [];

      const result = kit.selectPlacements({ attributes: { email: 'user@example.com' } });

      expect(result).toBeDefined();
      expect(launcher.selectPlacements).toHaveBeenCalledTimes(1);
    });

    it('returns an empty selection immediately when consent rules disallow forwarding', async () => {
      consent.marketing = { Consented: false };
      initKit();
      kit.launcher = launcher;
      kit.filteringConsentRuleValues = marketingConsentRules();

      const result = kit.selectPlacements({ attributes: { email: 'user@example.com' } });

      expect(typeof result.close).toBe('function');
      await expect(result.getPlacements()).resolves.toEqual([]);
      expect(launcher.selectPlacements).not.toHaveBeenCalled();
    });

    it('delegates consent evaluation to core _Consent.isEnabledForUserConsent when available', async () => {
      const isEnabledForUserConsent = vi.fn(() => false);
      initKit();
      kit.launcher = launcher;
      kit.filteringConsentRuleValues = marketingConsentRules();
      mp.getInstance = () => ({
        _CookieConsentManager: manager,
        _Store: { isEnabled: true },
        _Consent: { isEnabledForUserConsent },
        setIntegrationAttribute: () => {},
      });

      const result = kit.selectPlacements({ attributes: { email: 'user@example.com' } });

      expect(isEnabledForUserConsent).toHaveBeenCalledTimes(1);
      await expect(result.getPlacements()).resolves.toEqual([]);
      expect(launcher.selectPlacements).not.toHaveBeenCalled();
    });

    it('returns an empty selection immediately when opt-out disables the store', async () => {
      initKit();
      kit.launcher = launcher;
      mp.getInstance = () => ({
        _CookieConsentManager: manager,
        _Store: { isEnabled: false },
        setIntegrationAttribute: () => {},
      });

      const result = kit.selectPlacements({ attributes: { email: 'user@example.com' } });

      await expect(result.getPlacements()).resolves.toEqual([]);
      expect(launcher.selectPlacements).not.toHaveBeenCalled();
    });

    it('reads opt-out from the owning named instance rather than the default instance', async () => {
      initKit();
      kit.launcher = launcher;
      kit._mpInstanceName = 'named_instance';
      mp.getInstance = (name?: string) => ({
        _CookieConsentManager: manager,
        _Store: { isEnabled: name !== 'named_instance' },
        setIntegrationAttribute: () => {},
      });

      const result = kit.selectPlacements({ attributes: { email: 'user@example.com' } });

      await expect(result.getPlacements()).resolves.toEqual([]);
      expect(launcher.selectPlacements).not.toHaveBeenCalled();
    });

    it('waits on workspace search and dispatches when consent and opt-out stay allowed', async () => {
      consent.marketing = { Consented: true };
      initKit();
      kit.launcher = launcher;
      kit.filteringConsentRuleValues = marketingConsentRules();
      let finish: () => void;
      kit._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
        finish = resolve;
      });

      const placement = kit.selectPlacements({ attributes: { email: 'user@example.com' } });
      expect(placement).toBeInstanceOf(Promise);

      let settled = false;
      (placement as Promise<unknown>).then(() => {
        settled = true;
      });
      await Promise.resolve();
      expect(settled).toBe(false);
      expect(launcher.selectPlacements).not.toHaveBeenCalled();

      finish!();
      const result = await placement;

      expect(settled).toBe(true);
      expect(result).toBeDefined();
      expect(launcher.selectPlacements).toHaveBeenCalledTimes(1);
    });

    it('returns an empty selection if consent is revoked while waiting on workspace search', async () => {
      consent.marketing = { Consented: true };
      initKit();
      kit.launcher = launcher;
      kit.filteringConsentRuleValues = marketingConsentRules();
      let finish: () => void;
      kit._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
        finish = resolve;
      });

      const placement = kit.selectPlacements({ attributes: { email: 'user@example.com' } });
      expect(placement).toBeInstanceOf(Promise);

      let settled = false;
      (placement as Promise<unknown>).then(() => {
        settled = true;
      });
      await Promise.resolve();
      expect(settled).toBe(false);
      expect(launcher.selectPlacements).not.toHaveBeenCalled();

      consent.marketing = { Consented: false };
      await Promise.resolve();
      expect(settled).toBe(false);

      finish!();
      const result = await placement;

      expect(settled).toBe(true);
      await expect(result.getPlacements()).resolves.toEqual([]);
      expect(launcher.selectPlacements).not.toHaveBeenCalled();
    });

    it('returns undefined when a waiting call switches to a different unconsented user', async () => {
      consent.marketing = { Consented: true };
      initKit();
      kit.launcher = launcher;
      kit.filteringConsentRuleValues = marketingConsentRules();
      let finish: () => void;
      kit._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
        finish = resolve;
      });

      const placement = kit.selectPlacements({ attributes: { email: 'user@example.com' } });
      expect(placement).toBeInstanceOf(Promise);

      mpid = '456';
      consent.marketing = { Consented: false };
      finish!();
      const result = await placement;

      expect(result).toBeUndefined();
      expect(launcher.selectPlacements).not.toHaveBeenCalled();
    });

    it('returns an empty selection if opt-out is set while waiting on workspace search', async () => {
      initKit();
      kit.launcher = launcher;
      let finish: () => void;
      kit._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
        finish = resolve;
      });

      const placement = kit.selectPlacements({ attributes: { email: 'user@example.com' } });
      expect(placement).toBeInstanceOf(Promise);

      let settled = false;
      (placement as Promise<unknown>).then(() => {
        settled = true;
      });
      await Promise.resolve();
      expect(settled).toBe(false);
      expect(launcher.selectPlacements).not.toHaveBeenCalled();

      mp.getInstance = () => ({
        _CookieConsentManager: manager,
        _Store: { isEnabled: false },
        setIntegrationAttribute: () => {},
      });
      await Promise.resolve();
      expect(settled).toBe(false);

      finish!();
      const result = await placement;

      expect(settled).toBe(true);
      await expect(result.getPlacements()).resolves.toEqual([]);
      expect(launcher.selectPlacements).not.toHaveBeenCalled();
    });

    it('cancels any scheduled preselect dispatch on setOptOut(true)', () => {
      vi.useFakeTimers();
      try {
        initKit();
        const dispatchCallback = vi.fn();
        kit._preselectState.dispatchTimer = setTimeout(dispatchCallback, 1000);
        kit._preselectState.scheduledDispatch = {
          event: { EventDataType: 3, EventName: 'page view', EventAttributes: {} },
          pathname: '/checkout',
          heldAt: Date.now(),
          heldForUserId: '123',
        };

        const result = kit.setOptOut(true);

        expect(result).toBe('Successfully set opt out for forwarder: Rokt');
        expect(kit._preselectState.dispatchTimer).toBeUndefined();
        expect(kit._preselectState.scheduledDispatch).toBeUndefined();

        vi.advanceTimersByTime(2000);
        expect(dispatchCallback).not.toHaveBeenCalled();
      } finally {
        vi.useRealTimers();
      }
    });

    it('clears pending preselect dispatches on setOptOut(true)', () => {
      initKit();
      kit._preselectState.pending = [
        {
          event: { EventDataType: 3, EventName: 'page view', EventAttributes: {} },
          pathname: '/checkout',
        },
      ];

      kit.setOptOut(true);

      expect(kit._preselectState.pending).toEqual([]);
    });

    it('does not fall back to the default instance user when a named instance has no current user', async () => {
      consent.marketing = { Consented: true };
      initKit();
      kit.launcher = launcher;
      kit._mpInstanceName = 'named_instance';
      kit.filteringConsentRuleValues = marketingConsentRules();
      mp.getInstance = (name?: string) => ({
        _CookieConsentManager: manager,
        _Store: { isEnabled: true },
        Identity: {
          getCurrentUser: () => (name === 'named_instance' ? null : currentUser()),
        },
        setIntegrationAttribute: () => {},
      });

      const result = kit.selectPlacements({ attributes: { email: 'user@example.com' } });

      await expect(result.getPlacements()).resolves.toEqual([]);
      expect(launcher.selectPlacements).not.toHaveBeenCalled();
    });

    it('fails closed when a non-default named instance cannot be resolved', async () => {
      initKit();
      kit.launcher = launcher;
      kit._mpInstanceName = 'missing_instance';
      mp.getInstance = (name?: string) => (name === 'missing_instance' ? null : { _Store: { isEnabled: true } });

      const result = kit.selectPlacements({ attributes: { email: 'user@example.com' } });

      await expect(result.getPlacements()).resolves.toEqual([]);
      expect(launcher.selectPlacements).not.toHaveBeenCalled();
    });

    it('scopes isForwardingAllowed to the owning named instance store and active forwarders', () => {
      initKit();
      kit._mpInstanceName = 'named_instance';
      mp._getActiveForwarders = () => [kit];
      mp.getInstance = (name?: string) =>
        name === 'named_instance'
          ? {
              _CookieConsentManager: manager,
              _Store: { isEnabled: true, activeForwarders: [] },
              setIntegrationAttribute: () => {},
            }
          : {
              _CookieConsentManager: manager,
              _Store: { isEnabled: true, activeForwarders: [kit] },
              setIntegrationAttribute: () => {},
            };

      expect((kit as any).isForwardingAllowed()).toBe(false);
    });

    it('drops selectPlacements under consent rules when filteredUser MPID disagrees with currentUser MPID', async () => {
      consent.marketing = { Consented: true };
      initKit();
      kit.launcher = launcher;
      kit.filteringConsentRuleValues = marketingConsentRules();
      kit.filters = {
        filteredUser: {
          getMPID: () => 'stale-mpid-A',
          getUserIdentities: () => ({ userIdentities: { email: 'a@example.com' } }),
        },
      };

      const result = kit.selectPlacements({ attributes: { email: 'b@example.com' } });

      await expect(result.getPlacements()).resolves.toEqual([]);
      expect(launcher.selectPlacements).not.toHaveBeenCalled();
    });

    it('drops a placement waiting on workspace search if setOptOut(true) then setOptOut(false) occurs during the wait', async () => {
      initKit();
      kit.launcher = launcher;
      let finish: () => void;
      kit._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
        finish = resolve;
      });

      const placement = kit.selectPlacements({ attributes: { email: 'user@example.com' } });
      expect(placement).toBeInstanceOf(Promise);

      kit.setOptOut(true);
      kit.setOptOut(false);

      finish!();
      const result = await placement;

      await expect(result.getPlacements()).resolves.toEqual([]);
      expect(launcher.selectPlacements).not.toHaveBeenCalled();
    });

    it('allows a waiting placement when a same-user identity modify completes during workspace search under consent rules even if login state clears', async () => {
      consent.marketing = { Consented: true };
      let loggedIn = true;
      const currentUser = {
        getMPID: () => 'mpid-1',
        isLoggedIn: () => loggedIn,
        getAllUserAttributes: () => ({}),
        getUserIdentities: () => ({ userIdentities: { email: 'user@example.com' } }),
        getConsentState: () => ({
          getGDPRConsentState: () => consent,
          getCCPAConsentState: () => null,
        }),
      };
      initKit();
      kit.launcher = launcher;
      kit.filteringConsentRuleValues = marketingConsentRules();
      const store = { isEnabled: true, identityCallInFlight: false };
      mp.Identity.getCurrentUser = () => currentUser;
      mp.getInstance = () => ({
        _CookieConsentManager: manager,
        _Store: store,
        Identity: { getCurrentUser: () => currentUser },
        setIntegrationAttribute: () => {},
      });
      let finish: () => void;
      kit._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
        finish = resolve;
      });

      const placement = kit.selectPlacements({ attributes: { email: 'user@example.com' } });
      store.identityCallInFlight = true;
      loggedIn = false;
      kit.onModifyComplete(currentUser, {});
      kit.onUserIdentified(currentUser);
      store.identityCallInFlight = false;

      finish!();
      await placement;

      expect(launcher.selectPlacements).toHaveBeenCalledTimes(1);
    });

    it('drops a waiting placement when logout clears login state during workspace search even with the same MPID', async () => {
      consent.marketing = { Consented: true };
      let loggedIn = true;
      const currentUser = {
        getMPID: () => 'mpid-1',
        isLoggedIn: () => loggedIn,
        getAllUserAttributes: () => ({}),
        getUserIdentities: () => ({ userIdentities: { email: 'user@example.com' } }),
        getConsentState: () => ({
          getGDPRConsentState: () => consent,
          getCCPAConsentState: () => null,
        }),
      };
      initKit();
      kit.launcher = launcher;
      kit.filteringConsentRuleValues = marketingConsentRules();
      const store = { isEnabled: true, identityCallInFlight: false };
      mp.Identity.getCurrentUser = () => currentUser;
      mp.getInstance = () => ({
        _CookieConsentManager: manager,
        _Store: store,
        Identity: { getCurrentUser: () => currentUser },
        setIntegrationAttribute: () => {},
      });
      let finish: () => void;
      kit._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
        finish = resolve;
      });

      const placement = kit.selectPlacements({ attributes: { email: 'user@example.com' } });
      loggedIn = false;
      kit.onLogoutComplete(currentUser, {});

      finish!();
      const result = await placement;

      expect(result).toBeUndefined();
      expect(launcher.selectPlacements).not.toHaveBeenCalled();
    });

    it('resyncs a latched opt-out on launcher attach when core has already opted back in', async () => {
      initKit();
      kit.setOptOut(true);
      expect((kit as any)._isOptedOut).toBe(true);
      const setOptOutSpy = vi.spyOn(kit, 'setOptOut');
      const attachKit = vi.fn();
      const roktManager = {
        _isOptedOut: () => false,
        filters: {
          userAttributeFilters: [],
          filteredUser: {
            getMPID: () => 'mpid-1',
            getAllUserAttributes: () => ({}),
            getUserIdentities: () => ({ userIdentities: {} }),
          },
        },
        attachKit,
      };
      mp.getInstance = () => ({
        _CookieConsentManager: manager,
        _Store: { isEnabled: true },
        _RoktManager: roktManager,
        setIntegrationAttribute: () => {},
      });

      (kit as any).initRoktLauncher(launcher);
      expect(setOptOutSpy).toHaveBeenCalledWith(false);
      expect((kit as any)._isOptedOut).toBe(false);
      expect(attachKit).toHaveBeenCalledWith(kit);

      // Remove core opt-out hooks so isInstanceOptedOut must read the kit's own _isOptedOut latch.
      mp.getInstance = () => ({
        _CookieConsentManager: manager,
        setIntegrationAttribute: () => {},
      });
      await kit.selectPlacements({ attributes: { email: 'user@example.com' } });
      expect(launcher.selectPlacements).toHaveBeenCalledTimes(1);
    });

    it('resyncs a latched opt-out on launcher attach using _Store.isEnabled when older core lacks _isOptedOut', async () => {
      initKit();
      kit.setOptOut(true);
      expect((kit as any)._isOptedOut).toBe(true);
      const setOptOutSpy = vi.spyOn(kit, 'setOptOut');
      const attachKit = vi.fn();
      const roktManager = {
        filters: {
          userAttributeFilters: [],
          filteredUser: {
            getMPID: () => 'mpid-1',
            getAllUserAttributes: () => ({}),
            getUserIdentities: () => ({ userIdentities: {} }),
          },
        },
        attachKit,
      };
      mp.getInstance = () => ({
        _CookieConsentManager: manager,
        _Store: { isEnabled: true },
        _RoktManager: roktManager,
        setIntegrationAttribute: () => {},
      });

      (kit as any).initRoktLauncher(launcher);
      expect(setOptOutSpy).toHaveBeenCalledWith(false);
      expect((kit as any)._isOptedOut).toBe(false);
      expect(attachKit).toHaveBeenCalledWith(kit);

      // Remove _Store so isInstanceOptedOut falls back to the kit's own _isOptedOut latch.
      mp.getInstance = () => ({
        _CookieConsentManager: manager,
        setIntegrationAttribute: () => {},
      });
      await kit.selectPlacements({ attributes: { email: 'user@example.com' } });
      expect(launcher.selectPlacements).toHaveBeenCalledTimes(1);
    });

    it('resyncs the kit latch to opted-out on launcher attach when core is opted out', async () => {
      initKit();
      expect((kit as any)._isOptedOut).toBe(false);
      const setOptOutSpy = vi.spyOn(kit, 'setOptOut');
      const attachKit = vi.fn();
      const roktManager = {
        _isOptedOut: () => true,
        filters: {
          userAttributeFilters: [],
          filteredUser: {
            getMPID: () => 'mpid-1',
            getAllUserAttributes: () => ({}),
            getUserIdentities: () => ({ userIdentities: {} }),
          },
        },
        attachKit,
      };
      mp.getInstance = () => ({
        _CookieConsentManager: manager,
        _Store: { isEnabled: false },
        _RoktManager: roktManager,
        setIntegrationAttribute: () => {},
      });

      (kit as any).initRoktLauncher(launcher);
      expect(setOptOutSpy).toHaveBeenCalledWith(true);
      expect((kit as any)._isOptedOut).toBe(true);
      expect(attachKit).toHaveBeenCalledWith(kit);

      // Remove core opt-out hooks so isInstanceOptedOut must rely on the resynced kit latch.
      mp.getInstance = () => ({
        _CookieConsentManager: manager,
        setIntegrationAttribute: () => {},
      });
      const result = await kit.selectPlacements({ attributes: { email: 'user@example.com' } });
      await expect((result as any)?.getPlacements()).resolves.toEqual([]);
      expect(launcher.selectPlacements).not.toHaveBeenCalled();
    });

    it('skips workspace search on launcher attach when consent is already disallowed', () => {
      consent.marketing = { Consented: false };
      initKit();
      kit.filteringConsentRuleValues = marketingConsentRules();
      const searchSpy = vi.spyOn(kit, 'search');
      const roktManager = {
        _isOptedOut: () => false,
        filters: {
          userAttributeFilters: [],
          filteredUser: {
            getMPID: () => 'mpid-1',
            getAllUserAttributes: () => ({}),
            getUserIdentities: () => ({ userIdentities: { email: 'user@example.com' } }),
          },
        },
        attachKit: vi.fn(),
      };
      mp.getInstance = () => ({
        _CookieConsentManager: manager,
        _Store: { isEnabled: true },
        _RoktManager: roktManager,
        Identity: {
          getCurrentUser: () => ({
            getMPID: () => 'mpid-1',
            getConsentState: () => ({
              getGDPRConsentState: () => consent,
              getCCPAConsentState: () => null,
            }),
          }),
        },
        setIntegrationAttribute: () => {},
      });

      (kit as any).initRoktLauncher(launcher);
      expect(searchSpy).not.toHaveBeenCalled();
    });

    it('restarts workspace search on setOptOut(false) when launcher attached during opt-out', () => {
      initKit();
      let optedOut = true;
      const searchSpy = vi.spyOn(kit, 'search');
      const filteredUser = {
        getMPID: () => 'mpid-1',
        getAllUserAttributes: () => ({}),
        getUserIdentities: () => ({ userIdentities: { email: 'user@example.com' } }),
      };
      const roktManager = {
        _isOptedOut: () => optedOut,
        filters: {
          userAttributeFilters: [],
          filteredUser,
        },
        attachKit: vi.fn(),
      };
      mp.getInstance = () => ({
        _CookieConsentManager: manager,
        _Store: { isEnabled: !optedOut },
        _RoktManager: roktManager,
        Identity: { getCurrentUser: () => filteredUser },
        setIntegrationAttribute: () => {},
      });

      (kit as any).initRoktLauncher(launcher);
      expect(searchSpy).not.toHaveBeenCalled();

      optedOut = false;
      kit.setOptOut(false);
      expect(searchSpy).toHaveBeenCalledTimes(1);
      expect(searchSpy).toHaveBeenCalledWith(filteredUser);
    });

    it('restarts workspace search on selectPlacements when consent is granted after attach without an identity or opt-in callback', async () => {
      consent.marketing = { Consented: false };
      initKit();
      kit.filteringConsentRuleValues = marketingConsentRules();
      const searchSpy = vi.spyOn(kit, 'search');
      const filteredUser = {
        getMPID: () => 'mpid-1',
        getAllUserAttributes: () => ({}),
        getUserIdentities: () => ({ userIdentities: { email: 'user@example.com' } }),
      };
      const roktManager = {
        _isOptedOut: () => false,
        filters: { userAttributeFilters: [], filteredUser },
        attachKit: vi.fn(),
      };
      mp.getInstance = () => ({
        _CookieConsentManager: manager,
        _Store: { isEnabled: true },
        _RoktManager: roktManager,
        Identity: {
          getCurrentUser: () => ({
            getMPID: () => 'mpid-1',
            getConsentState: () => ({
              getGDPRConsentState: () => consent,
              getCCPAConsentState: () => null,
            }),
          }),
        },
        setIntegrationAttribute: () => {},
      });

      (kit as any).initRoktLauncher(launcher);
      expect(searchSpy).not.toHaveBeenCalled();

      consent.marketing = { Consented: true };
      await kit.selectPlacements({ attributes: { email: 'user@example.com' } });
      expect(searchSpy).toHaveBeenCalledTimes(1);
      expect(searchSpy).toHaveBeenCalledWith(filteredUser);
    });

    it('does not restart workspace search with a stale prior filteredUser on opt-in after an identity switch', () => {
      initKit();
      let optedOut = true;
      let activeMpid = 'mpid-a';
      const searchSpy = vi.spyOn(kit, 'search');
      const userA = {
        getMPID: () => 'mpid-a',
        getAllUserAttributes: () => ({}),
        getUserIdentities: () => ({ userIdentities: { email: 'a@example.com' } }),
      };
      const roktManager = {
        _isOptedOut: () => optedOut,
        filters: { userAttributeFilters: [], filteredUser: userA },
        attachKit: vi.fn(),
      };
      mp.getInstance = () => ({
        _CookieConsentManager: manager,
        _Store: { isEnabled: !optedOut },
        _RoktManager: roktManager,
        Identity: {
          getCurrentUser: () => ({ getMPID: () => activeMpid }),
        },
        setIntegrationAttribute: () => {},
      });

      (kit as any).initRoktLauncher(launcher);
      activeMpid = 'mpid-b';
      optedOut = false;
      kit.setOptOut(false);
      expect(searchSpy).not.toHaveBeenCalled();
    });

    it('uses the owning named instance Identity.search instead of global mParticle.Identity.search', async () => {
      initKit();
      kit._mpInstanceName = 'named_instance';
      kit._workspaceIdSyncApiKey = 'ws-key';
      const globalSearch = vi.fn();
      const namedSearch = vi.fn((_apiKey, _identities, cb) => cb({ httpCode: 200 }));
      mp.Identity = { ...mp.Identity, search: globalSearch };
      mp.getInstance = (name?: string) =>
        name === 'named_instance'
          ? {
              _CookieConsentManager: manager,
              _Store: { isEnabled: true },
              Identity: { search: namedSearch },
              setIntegrationAttribute: () => {},
            }
          : { _CookieConsentManager: manager, _Store: { isEnabled: true }, setIntegrationAttribute: () => {} };

      await (kit as any).search({
        getMPID: () => 'mpid-1',
        getUserIdentities: () => ({ userIdentities: { email: 'user@example.com' } }),
      });

      expect(namedSearch).toHaveBeenCalledTimes(1);
      expect(globalSearch).not.toHaveBeenCalled();
      expect((kit as any).userIdentifiedInWorkspace).toBe(true);
    });

    it('permits explicit selectPlacements on an already-attached kit with older core once _Store.isEnabled is true', async () => {
      initKit();
      kit.launcher = launcher;
      kit.setOptOut(true);
      mp.getInstance = () => ({
        _CookieConsentManager: manager,
        _Store: { isEnabled: true },
        setIntegrationAttribute: () => {},
      });

      await kit.selectPlacements({ attributes: { email: 'user@example.com' } });
      expect(launcher.selectPlacements).toHaveBeenCalledTimes(1);
    });

    it('refreshes cached user attributes and clears workspace match when filteredUser changes MPID without onUserIdentified', async () => {
      const userA = {
        getMPID: () => 'mpid-a',
        getAllUserAttributes: () => ({ tier: 'secret-a', shared: 'from-a' }),
        getUserIdentities: () => ({ userIdentities: { email: 'a@example.com' } }),
      };
      const userB = {
        getMPID: () => 'mpid-b',
        getAllUserAttributes: () => ({ shared: 'from-b' }),
        getUserIdentities: () => ({ userIdentities: { email: 'b@example.com' } }),
      };
      mp.Identity.getCurrentUser = () => userA;
      initKit();
      kit.launcher = launcher;
      kit.userAttributes = { tier: 'secret-a', shared: 'from-a' };
      kit.onUserIdentified(userA);
      (kit as any).userIdentifiedInWorkspace = true;

      mp.Identity.getCurrentUser = () => userB;
      kit.filters = { filteredUser: userB, userAttributeFilters: [] };

      await kit.selectPlacements({ attributes: { email: 'b@example.com' } });

      expect(launcher.selectPlacements).toHaveBeenCalledTimes(1);
      const sentAttributes = launcher.selectPlacements.mock.calls[0][0].attributes;
      expect(sentAttributes.tier).toBeUndefined();
      expect(sentAttributes.shared).toBe('from-b');
      expect((kit as any).userIdentifiedInWorkspace).toBe(false);
    });

    it('clears an attach-time workspace match for user A when filteredUser switches to user B before any identity callback', async () => {
      const userA = {
        getMPID: () => 'mpid-a',
        getAllUserAttributes: () => ({}),
        getUserIdentities: () => ({ userIdentities: { email: 'a@example.com' } }),
      };
      const userB = {
        getMPID: () => 'mpid-b',
        getAllUserAttributes: () => ({}),
        getUserIdentities: () => ({ userIdentities: { email: 'b@example.com' } }),
      };
      initKit();
      kit._workspaceIdSyncApiKey = 'ws-key';
      const namedSearch = vi.fn((_apiKey, _identities, cb) => cb({ httpCode: 200 }));
      const roktManager = {
        _isOptedOut: () => false,
        filters: { userAttributeFilters: [], filteredUser: userA },
        attachKit: vi.fn(),
      };
      const store = { isEnabled: true };
      mp.getInstance = () => ({
        _CookieConsentManager: manager,
        _Store: store,
        _RoktManager: roktManager,
        Identity: { search: namedSearch, getCurrentUser: () => userA },
        setIntegrationAttribute: () => {},
      });

      (kit as any).initRoktLauncher(launcher);
      await (kit as any)._workspaceSearchInFlightPromise;
      expect((kit as any).userIdentifiedInWorkspace).toBe(true);

      roktManager.filters.filteredUser = userB;
      mp.Identity.getCurrentUser = () => userB;
      await kit.selectPlacements({ attributes: { email: 'b@example.com' } });
      expect((kit as any).userIdentifiedInWorkspace).toBe(false);
    });

    it('scopes Optimizely enrichment to the owning named instance active forwarders', () => {
      const originalOptimizely = (window as any).optimizely;
      try {
        (window as any).optimizely = {
          get: () => ({
            getActiveExperimentIds: () => ['exp1'],
            getVariationMap: () => ({ exp1: { id: 'var1' } }),
          }),
        };
        initKit({ onboardingExpProvider: 'Optimizely' });
        kit._mpInstanceName = 'named_instance';
        mp._getActiveForwarders = () => [{ name: 'Optimizely' }];
        mp.getInstance = (name?: string) =>
          name === 'named_instance'
            ? {
                _CookieConsentManager: manager,
                _Store: { isEnabled: true, activeForwarders: [kit] },
                setIntegrationAttribute: () => {},
              }
            : {
                _CookieConsentManager: manager,
                _Store: { isEnabled: true, activeForwarders: [{ name: 'Optimizely' }] },
                setIntegrationAttribute: () => {},
              };

        expect((kit as any).fetchOptimizely()).toEqual({});
      } finally {
        (window as any).optimizely = originalOptimizely;
      }
    });

    it('writes and reads local session attributes through the owning named instance RoktManager', () => {
      const defaultSetLsa = vi.fn();
      const namedSetLsa = vi.fn();
      const namedGetLsa = vi.fn(() => ({ checkout_flag: true }));
      mp.Rokt = {
        launcherOptions: {},
        setLocalSessionAttribute: defaultSetLsa,
        getLocalSessionAttributes: () => ({}),
      };
      mp.getInstance = (name?: string) =>
        name === 'named_instance'
          ? {
              _CookieConsentManager: manager,
              _Store: { isEnabled: true, activeForwarders: [kit] },
              _RoktManager: {
                launcherOptions: {},
                setLocalSessionAttribute: namedSetLsa,
                getLocalSessionAttributes: namedGetLsa,
              },
              setIntegrationAttribute: () => {},
            }
          : {
              _CookieConsentManager: manager,
              _Store: { isEnabled: true, activeForwarders: [] },
              setIntegrationAttribute: () => {},
            };
      kit._mpInstanceName = 'named_instance';
      initKit({
        placementEventMapping: JSON.stringify([
          { jsmap: String(mp.generateHash('40checkout')), value: 'checkout_flag' },
        ]),
      });
      kit.isInitialized = true;
      kit.launcher = launcher;

      kit.process({ EventDataType: 4, EventCategory: 0, EventName: 'checkout', EventAttributes: {} });

      expect(namedSetLsa).toHaveBeenCalledWith('checkout_flag', true);
      expect(defaultSetLsa).not.toHaveBeenCalled();
      expect((kit as any).returnLocalSessionAttributes()).toEqual({ checkout_flag: true });
    });

    it('reads session and device IDs from the owning named instance rather than the default instance', () => {
      const originalSessionManager = mp.sessionManager;
      const originalGetDeviceId = mp.getDeviceId;
      try {
        mp.sessionManager = { getSession: () => 'default-session' };
        mp.getDeviceId = () => 'default-device';
        mp.getInstance = (name?: string) =>
          name === 'named_instance'
            ? {
                _CookieConsentManager: manager,
                _Store: { isEnabled: true, activeForwarders: [kit] },
                _SessionManager: { getSessionId: () => 'named-session' },
                getDeviceId: () => 'named-device',
                setIntegrationAttribute: () => {},
              }
            : {
                _CookieConsentManager: manager,
                _Store: { isEnabled: true, activeForwarders: [] },
                _SessionManager: { getSessionId: () => 'default-session' },
                getDeviceId: () => 'default-device',
                setIntegrationAttribute: () => {},
              };
        initKit();
        kit._mpInstanceName = 'named_instance';

        expect((kit as any).readMpSessionId()).toBe('named-session');
        expect((kit as any).readMpDeviceId()).toBe('named-device');
      } finally {
        mp.sessionManager = originalSessionManager;
        mp.getDeviceId = originalGetDeviceId;
      }
    });

    it('routes selectPlacements completion events to the owning named instance', () => {
      const originalLogEvent = mp.logEvent;
      const defaultLogEvent = vi.fn();
      const namedLogEvent = vi.fn();
      try {
        mp.logEvent = defaultLogEvent;
        mp.getInstance = (name?: string) =>
          name === 'named_instance'
            ? {
                _CookieConsentManager: manager,
                _Store: { isEnabled: true, activeForwarders: [kit] },
                logEvent: namedLogEvent,
                setIntegrationAttribute: () => {},
              }
            : {
                _CookieConsentManager: manager,
                _Store: { isEnabled: true, activeForwarders: [] },
                logEvent: defaultLogEvent,
                setIntegrationAttribute: () => {},
              };
        initKit();
        kit._mpInstanceName = 'named_instance';

        (kit as any).logSelectPlacementsEvent({ tier: 'gold' });
        expect(namedLogEvent).toHaveBeenCalledTimes(1);
        expect(defaultLogEvent).not.toHaveBeenCalled();
      } finally {
        mp.logEvent = originalLogEvent;
      }
    });

    it('keeps fresh workspace search valid on onUserIdentified and invalidates stale search on logout or anonymous user', async () => {
      const callbacks: Array<(res: { httpCode: number }) => void> = [];
      const searchMock = vi.fn((_key: string, _ids: any, cb: (res: { httpCode: number }) => void) => {
        callbacks.push(cb);
      });
      let activeUser: any;
      mp.getInstance = () => ({
        _CookieConsentManager: manager,
        _Store: { isEnabled: true, activeForwarders: [kit] },
        Identity: {
          getCurrentUser: () => activeUser,
          search: searchMock,
        },
        setIntegrationAttribute: () => {},
      });
      initKit({ workspaceIdSyncApiKey: 'ws-key' });
      kit.launcher = launcher;

      const userA = {
        getMPID: () => 'mpid-a',
        getAllUserAttributes: () => ({}),
        getUserIdentities: () => ({ userIdentities: { email: 'a@example.com' } }),
        getConsentState: () => ({ getGDPRConsentState: () => consent }),
      };
      activeUser = userA;

      kit.onUserIdentified(userA as any);
      expect(searchMock).toHaveBeenCalledTimes(1);
      // Re-identifying with identical identities preserves the in-flight search.
      kit.onUserIdentified(userA as any);
      expect(searchMock).toHaveBeenCalledTimes(1);
      callbacks[0]({ httpCode: 200 });
      await Promise.resolve();
      expect(kit.userIdentifiedInWorkspace).toBe(true);

      // Start a new search for user B, then logout before it resolves.
      const userB = {
        getMPID: () => 'mpid-b',
        getAllUserAttributes: () => ({}),
        getUserIdentities: () => ({ userIdentities: { email: 'b@example.com' } }),
        getConsentState: () => ({ getGDPRConsentState: () => consent }),
      };
      activeUser = userB;
      kit.onUserIdentified(userB as any);
      expect(searchMock).toHaveBeenCalledTimes(2);
      kit.onLogoutComplete({
        getMPID: () => 'mpid-anon',
        getAllUserAttributes: () => ({}),
        getUserIdentities: () => ({ userIdentities: {} }),
        getConsentState: () => ({ getGDPRConsentState: () => consent }),
      } as any, {});
      callbacks[1]({ httpCode: 200 });
      await Promise.resolve();
      expect(kit.userIdentifiedInWorkspace).toBe(false);

      // Start a search for user C, then identify an anonymous user before it resolves.
      const userC = {
        getMPID: () => 'mpid-c',
        getAllUserAttributes: () => ({}),
        getUserIdentities: () => ({ userIdentities: { email: 'c@example.com' } }),
        getConsentState: () => ({ getGDPRConsentState: () => consent }),
      };
      activeUser = userC;
      kit.onUserIdentified(userC as any);
      expect(searchMock).toHaveBeenCalledTimes(3);
      const anonUser = {
        getMPID: () => 'mpid-anon-2',
        getAllUserAttributes: () => ({}),
        getUserIdentities: () => ({ userIdentities: {} }),
        getConsentState: () => ({ getGDPRConsentState: () => consent }),
      };
      activeUser = anonUser;
      kit.onUserIdentified(anonUser as any);
      callbacks[2]({ httpCode: 200 });
      await Promise.resolve();
      expect(kit.userIdentifiedInWorkspace).toBe(false);
    });

    it('prefers RoktManager._getConsentRules() over stale kit filteringConsentRuleValues after re-init', async () => {
      consent.marketing = { Consented: false };
      let managerRules: any = null;
      mp.getInstance = () => ({
        _CookieConsentManager: manager,
        _Store: { isEnabled: true, activeForwarders: [kit] },
        _RoktManager: { _getConsentRules: () => managerRules },
        setIntegrationAttribute: () => {},
      });
      initKit();
      kit.launcher = launcher;
      // Stale rules still sitting on an old attached kit instance
      kit.filteringConsentRuleValues = marketingConsentRules();

      // Manager cleared consent rules on re-init (returns null) -> allowed
      kit.selectPlacements({ attributes: { email: 'user@example.com' } });
      expect(launcher.selectPlacements).toHaveBeenCalledTimes(1);

      // Manager applies stricter consent rules while kit still has no rules -> blocked
      kit.filteringConsentRuleValues = undefined;
      managerRules = marketingConsentRules();
      const blocked = kit.selectPlacements({ attributes: { email: 'user@example.com' } });
      await expect(blocked.getPlacements()).resolves.toEqual([]);
      expect(launcher.selectPlacements).toHaveBeenCalledTimes(1);
    });

    it('drops a workspace-search waiting placement when consent is revoked and re-granted during the wait', async () => {
      consent.marketing = { Consented: true };
      initKit();
      kit.filteringConsentRuleValues = marketingConsentRules();
      kit.launcher = launcher;
      let finishSearch: () => void;
      kit._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
        finishSearch = resolve;
      });

      const pending = kit.selectPlacements({ attributes: { email: 'user@example.com' } });
      expect(pending).toBeInstanceOf(Promise);

      // Consent is revoked while waiting, then granted again before search finishes.
      consent.marketing = { Consented: false };
      kit.onConsentRevoked();
      consent.marketing = { Consented: true };

      finishSearch!();
      const result = await pending;
      await expect(result.getPlacements()).resolves.toEqual([]);
      expect(launcher.selectPlacements).not.toHaveBeenCalled();
    });

    it('preserves newer filtered profile values for stale keys, drops removed keys, caches fresh keys, and strips _staleAttrKeys', () => {
      consent.marketing = { Consented: true };
      initKit();
      kit.launcher = launcher;
      kit.filters = {
        ...kit.filters,
        filteredUser: {
          getMPID: () => 'mpid-1',
          getAllUserAttributes: () => ({ checkoutTag: 'order-newest-profile', tier: 'gold' }),
          getUserIdentities: () => ({ userIdentities: { email: 'user@example.com' } }),
          getConsentState: () => ({ getGDPRConsentState: () => consent }),
        },
      };
      kit.userAttributes = { checkoutTag: 'order-stale-cache', removedAttr: 'old-removed', tier: 'gold' };

      kit.selectPlacements({
        _staleAttrKeys: ['checkouttag', 'removedattr'],
        attributes: {
          email: 'user@example.com',
          checkoutTag: 'order-old',
          removedAttr: 'order-removed-old',
          promo: 'spring',
        },
      });

      expect(kit.userAttributes).toEqual({
        email: 'user@example.com',
        checkoutTag: 'order-newest-profile',
        tier: 'gold',
        promo: 'spring',
      });
      expect(launcher.selectPlacements).toHaveBeenCalledTimes(1);
      const forwarded = launcher.selectPlacements.mock.calls[0][0];
      expect(forwarded._staleAttrKeys).toBeUndefined();
      expect(forwarded.attributes.checkoutTag).toBe('order-old');
    });

    it('immediately ends workspace-search and launcher-recreation waits on consent withdrawal and permits fresh work after grant', async () => {
      consent.marketing = { Consented: true };
      initKit();
      kit.filteringConsentRuleValues = marketingConsentRules();
      kit.launcher = launcher;

      // 1. Workspace search wait ends immediately on consent withdrawal without waiting for search settlement.
      kit._workspaceSearchInFlightPromise = new Promise<void>(() => {});
      const pendingSearchWait = kit.selectPlacements({ attributes: { email: 'user@example.com' } });
      expect(pendingSearchWait).toBeInstanceOf(Promise);

      consent.marketing = { Consented: false };
      kit.onConsentRevoked();
      const searchWaitResult = await pendingSearchWait;
      await expect(searchWaitResult.getPlacements()).resolves.toEqual([]);
      expect(launcher.selectPlacements).not.toHaveBeenCalled();

      // 2. Launcher recreation wait also ends immediately on consent withdrawal; later grant permits fresh work only.
      let resolveRecreate: (() => void) | undefined;
      kit.recreateLauncherIfTerminated = vi.fn(
        () =>
          new Promise<void>((resolve) => {
            resolveRecreate = resolve;
          }),
      );
      consent.marketing = { Consented: true };
      const pendingRecreateWait = kit.selectPlacements({ attributes: { email: 'user@example.com' } });
      consent.marketing = { Consented: false };
      kit.onConsentRevoked();
      consent.marketing = { Consented: true };

      const recreateWaitResult = await pendingRecreateWait;
      await expect(recreateWaitResult.getPlacements()).resolves.toEqual([]);
      resolveRecreate!();
      await Promise.resolve();
      expect(launcher.selectPlacements).not.toHaveBeenCalled();

      // Fresh call after grant succeeds.
      kit.recreateLauncherIfTerminated = vi.fn(() => undefined);
      kit.selectPlacements({ attributes: { email: 'user@example.com', orderId: 'fresh-after-grant' } });
      expect(launcher.selectPlacements).toHaveBeenCalledTimes(1);
      expect(launcher.selectPlacements.mock.calls[0][0].attributes.orderId).toBe('fresh-after-grant');
    });

    it('ends both workspace-search and launcher-recreation waits on explicit logout even when identity snapshot is unchanged', async () => {
      consent.marketing = { Consented: true };
      const loggedOutUser = {
        getMPID: () => 'mpid-same',
        isLoggedIn: () => false,
        getAllUserAttributes: () => ({}),
        getUserIdentities: () => ({ userIdentities: { email: 'same@example.com' } }),
        getConsentState: () => ({
          getGDPRConsentState: () => consent,
          getCCPAConsentState: () => null,
        }),
      };
      initKit();
      kit.launcher = launcher;
      kit.filteringConsentRuleValues = marketingConsentRules();
      mp.Identity.getCurrentUser = () => loggedOutUser;
      mp.getInstance = () => ({
        _CookieConsentManager: manager,
        _Store: { isEnabled: true, identityCallInFlight: false },
        Identity: { getCurrentUser: () => loggedOutUser },
        setIntegrationAttribute: () => {},
      });

      // 1. Workspace search wait ends on explicit logout even though mpid, loggedIn=false, and email are unchanged.
      kit._workspaceSearchInFlightPromise = new Promise<void>(() => {});
      const pendingSearch = kit.selectPlacements({ attributes: { email: 'same@example.com' } });
      kit.onLogoutComplete(loggedOutUser, {});
      await expect((await pendingSearch)!.getPlacements()).resolves.toEqual([]);
      expect(launcher.selectPlacements).not.toHaveBeenCalled();

      // 2. Launcher recreation wait also ends on explicit logout with unchanged snapshot.
      kit.recreateLauncherIfTerminated = vi.fn(() => new Promise<void>(() => {}));
      const pendingRecreate = kit.selectPlacements({ attributes: { email: 'same@example.com' } });
      kit.onLogout();
      await expect((await pendingRecreate)!.getPlacements()).resolves.toEqual([]);
      expect(launcher.selectPlacements).not.toHaveBeenCalled();

      // Fresh post-logout placement dispatches normally.
      kit.recreateLauncherIfTerminated = vi.fn(() => undefined);
      kit.selectPlacements({ attributes: { email: 'same@example.com', orderId: 'post-logout-fresh' } });
      expect(launcher.selectPlacements).toHaveBeenCalledTimes(1);
      expect(launcher.selectPlacements.mock.calls[0][0].attributes.orderId).toBe('post-logout-fresh');
    });

    it('reconciles kit userAttributes when a profile attribute is removed during workspace search wait', async () => {
      consent.marketing = { Consented: true };
      const liveAttrs: Record<string, string> = { orderId: 'order-1', tier: 'gold' };
      const user = {
        getMPID: () => 'mpid-1',
        isLoggedIn: () => true,
        getAllUserAttributes: () => ({ ...liveAttrs }),
        getUserIdentities: () => ({ userIdentities: { email: 'user@example.com' } }),
        getConsentState: () => ({ getGDPRConsentState: () => consent }),
      };
      initKit();
      kit.launcher = launcher;
      kit.filters = { ...kit.filters, filteredUser: user };
      kit.userAttributes = { orderId: 'order-1', tier: 'gold' };
      let finishSearch: () => void;
      kit._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
        finishSearch = resolve;
      });

      const pending = kit.selectPlacements({
        attributes: { email: 'user@example.com', orderId: 'order-1', promo: 'fall' },
      });
      delete liveAttrs.orderId;
      finishSearch!();
      await pending;

      expect(kit.userAttributes.orderId).toBeUndefined();
      expect(kit.userAttributes.promo).toBe('fall');
    });

    it('keeps shared device persistence disabled when an unrestricted named kit initializes after a noFunctional default kit', () => {
      const defaultManager = createManager({ noFunctional: true });
      const namedManager = createManager({});
      const namedKit: any = new mp.forwarder.constructor();
      namedKit._mpInstanceName = 'named_instance';
      namedKit.attachLauncher = vi.fn(() => Promise.resolve());

      mp.getInstance = (name?: string) =>
        name === 'named_instance'
          ? { _CookieConsentManager: namedManager, setIntegrationAttribute: () => {} }
          : { _CookieConsentManager: defaultManager, setIntegrationAttribute: () => {} };

      initKit();
      expect(isDevicePersistenceDisabled()).toBe(true);

      namedKit.init({ accountId: '111111' }, null, true, null, {});
      expect(isDevicePersistenceDisabled()).toBe(true);
    });

    it('skips writing roktSessionId when a named instance switches shoppers before selection.context.sessionId resolves', async () => {
      const namedKit: any = new mp.forwarder.constructor();
      namedKit._mpInstanceName = 'named_instance';
      namedKit.attachLauncher = vi.fn(() => Promise.resolve());

      const setIntegrationAttribute = vi.fn();
      const shopperA = {
        getMPID: () => 'mpid-a',
        isLoggedIn: () => true,
        getAllUserAttributes: () => ({}),
        getUserIdentities: () => ({ userIdentities: { email: 'a@example.com' } }),
        getConsentState: () => ({ getGDPRConsentState: () => ({ marketing: { Consented: true } }) }),
      };
      const shopperB = {
        getMPID: () => 'mpid-b',
        isLoggedIn: () => true,
        getAllUserAttributes: () => ({}),
        getUserIdentities: () => ({ userIdentities: { email: 'b@example.com' } }),
        getConsentState: () => ({ getGDPRConsentState: () => ({ marketing: { Consented: true } }) }),
      };
      let activeNamedUser = shopperA;
      const logEvent = vi.fn();
      const namedInstance = {
        _CookieConsentManager: createManager({}),
        _Store: { isEnabled: true, activeForwarders: [namedKit] },
        _RoktManager: { isCheckoutIntentLive: () => true },
        Identity: { getCurrentUser: () => activeNamedUser },
        setIntegrationAttribute,
        logEvent,
      };
      mp.getInstance = (name?: string) => (name === 'named_instance' ? namedInstance : undefined);

      const sessionResolvers: Array<(id: string) => void> = [];
      const eventHandlers: Array<Record<string, Array<(event?: any) => void>>> = [];
      const namedLauncher = {
        setPrivacyControl: vi.fn(),
        selectPlacements: vi.fn(() => {
          const handlers: Record<string, Array<(event?: any) => void>> = {};
          eventHandlers.push(handlers);
          return Promise.resolve({
            close: () => {},
            getPlacements: () => Promise.resolve([]),
            on: (eventName: string) => ({
              subscribe: (cb: (event?: any) => void) => {
                (handlers[eventName] = handlers[eventName] || []).push(cb);
              },
            }),
            context: {
              sessionId: new Promise<string>((resolve) => {
                sessionResolvers.push(resolve);
              }),
            },
          });
        }),
      };

      namedKit.init({ accountId: '111111' }, null, true, null, {});
      namedKit.launcher = namedLauncher;
      namedKit.filters = { ...namedKit.filters, filteredUser: shopperA };

      // Same-shopper control proves the named-instance write path registers and writes roktSessionId.
      await namedKit.selectPlacements({ attributes: { email: 'a@example.com' } });
      expect(namedLauncher.selectPlacements).toHaveBeenCalledTimes(1);
      sessionResolvers[0]!('rokt-session-same-shopper');
      await Promise.resolve();
      await Promise.resolve();
      expect(setIntegrationAttribute).toHaveBeenCalledTimes(1);
      expect(setIntegrationAttribute).toHaveBeenCalledWith(181, { roktSessionId: 'rokt-session-same-shopper' });

      // Shopper switch before sessionId resolves must not write shopper A's ID onto shopper B.
      setIntegrationAttribute.mockClear();
      await namedKit.selectPlacements({ attributes: { email: 'a@example.com' } });
      expect(namedLauncher.selectPlacements).toHaveBeenCalledTimes(2);
      activeNamedUser = shopperB;
      sessionResolvers[1]!('rokt-session-shopper-a');
      await Promise.resolve();
      await Promise.resolve();

      expect(setIntegrationAttribute).not.toHaveBeenCalled();
      logEvent.mockClear();
      expect(eventHandlers[1]?.PLACEMENT_CLOSED?.length).toBeGreaterThan(0);
      eventHandlers[1]!.PLACEMENT_CLOSED!.forEach((cb) => cb({ placement: { id: 'p-switch' } }));
      expect(logEvent).not.toHaveBeenCalled();

      // Opt-out + opt-in before sessionId resolves must also ignore the invalidated selection's ID.
      activeNamedUser = shopperA;
      namedKit.filters = { ...namedKit.filters, filteredUser: shopperA };
      await namedKit.selectPlacements({ attributes: { email: 'a@example.com' } });
      namedKit.setOptOut(true);
      namedKit.setOptOut(false);
      sessionResolvers[2]!('rokt-session-after-opt-out');
      await Promise.resolve();
      await Promise.resolve();
      expect(setIntegrationAttribute).not.toHaveBeenCalled();

      // Guest shopper whose background identify resolves to a known profile keeps both
      // roktSessionId persistence and placement click logging.
      const anonShopper = {
        getMPID: () => 'mpid-anon',
        isLoggedIn: () => false,
        getAllUserAttributes: () => ({}),
        getUserIdentities: () => ({ userIdentities: {} }),
        getConsentState: () => ({ getGDPRConsentState: () => ({ marketing: { Consented: true } }) }),
      };
      activeNamedUser = anonShopper;
      namedKit.filters = { ...namedKit.filters, filteredUser: anonShopper };
      await namedKit.selectPlacements({ attributes: { email: 'b@example.com' } });
      activeNamedUser = shopperB;
      sessionResolvers[3]!('rokt-session-anon-to-known');
      await Promise.resolve();
      await Promise.resolve();
      expect(setIntegrationAttribute).toHaveBeenCalledWith(181, { roktSessionId: 'rokt-session-anon-to-known' });
      logEvent.mockClear();
      expect(eventHandlers[3]?.PLACEMENT_CLOSED?.length).toBeGreaterThan(0);
      eventHandlers[3]!.PLACEMENT_CLOSED!.forEach((cb) => cb({ placement: { id: 'p-guest' } }));
      expect(logEvent).toHaveBeenCalledTimes(1);

      // Guest placement sent for one email followed by login to a different account (without logout)
      // must block both roktSessionId persistence and click logging.
      setIntegrationAttribute.mockClear();
      activeNamedUser = anonShopper;
      namedKit.filters = { ...namedKit.filters, filteredUser: anonShopper };
      await namedKit.selectPlacements({ attributes: { email: 'a@example.com' } });
      activeNamedUser = shopperB;
      sessionResolvers[4]!('rokt-session-anon-wrong-email');
      await Promise.resolve();
      await Promise.resolve();
      expect(setIntegrationAttribute).not.toHaveBeenCalled();
      logEvent.mockClear();
      expect(eventHandlers[4]?.PLACEMENT_CLOSED?.length).toBeGreaterThan(0);
      eventHandlers[4]!.PLACEMENT_CLOSED!.forEach((cb) => cb({ placement: { id: 'p-wrong-email' } }));
      expect(logEvent).not.toHaveBeenCalled();

      // Explicit logout from a guest shopper still blocks both roktSessionId persistence and click logging.
      setIntegrationAttribute.mockClear();
      activeNamedUser = anonShopper;
      namedKit.filters = { ...namedKit.filters, filteredUser: anonShopper };
      await namedKit.selectPlacements({ attributes: {} });
      namedKit.onLogout();
      activeNamedUser = shopperB;
      sessionResolvers[5]!('rokt-session-anon-logout');
      await Promise.resolve();
      await Promise.resolve();
      expect(setIntegrationAttribute).not.toHaveBeenCalled();
      logEvent.mockClear();
      expect(eventHandlers[5]?.PLACEMENT_CLOSED?.length).toBeGreaterThan(0);
      eventHandlers[5]!.PLACEMENT_CLOSED!.forEach((cb) => cb({ placement: { id: 'p-logout' } }));
      expect(logEvent).not.toHaveBeenCalled();

      // Guest passing both email and emailsha256 without a configured hashed-email identity mapping
      // keeps roktSessionId persistence and click logging when background identify switches to that email.
      setIntegrationAttribute.mockClear();
      activeNamedUser = anonShopper;
      namedKit.filters = { ...namedKit.filters, filteredUser: anonShopper };
      await namedKit.selectPlacements({ attributes: { email: 'b@example.com', emailsha256: 'hash-b' } });
      activeNamedUser = shopperB;
      sessionResolvers[6]!('rokt-session-anon-unmapped-hash');
      await Promise.resolve();
      await Promise.resolve();
      expect(setIntegrationAttribute).toHaveBeenCalledWith(181, { roktSessionId: 'rokt-session-anon-unmapped-hash' });
      logEvent.mockClear();
      expect(eventHandlers[6]?.PLACEMENT_CLOSED?.length).toBeGreaterThan(0);
      eventHandlers[6]!.PLACEMENT_CLOSED!.forEach((cb) => cb({ placement: { id: 'p-unmapped-hash' } }));
      expect(logEvent).toHaveBeenCalledTimes(1);

      // Identified-but-not-logged-in shopper passing a different email keeps roktSessionId persistence
      // and click logging when background identify moves to that email's user.
      const identifiedShopperA = {
        getMPID: () => 'mpid-ident-a',
        isLoggedIn: () => false,
        getAllUserAttributes: () => ({}),
        getUserIdentities: () => ({ userIdentities: { email: 'a@example.com' } }),
        getConsentState: () => ({ getGDPRConsentState: () => ({ marketing: { Consented: true } }) }),
      };
      setIntegrationAttribute.mockClear();
      activeNamedUser = identifiedShopperA;
      namedKit.filters = { ...namedKit.filters, filteredUser: identifiedShopperA };
      await namedKit.selectPlacements({ attributes: { email: 'b@example.com' } });
      activeNamedUser = shopperB;
      sessionResolvers[7]!('rokt-session-ident-email-switch');
      await Promise.resolve();
      await Promise.resolve();
      expect(setIntegrationAttribute).toHaveBeenCalledWith(181, { roktSessionId: 'rokt-session-ident-email-switch' });
      logEvent.mockClear();
      expect(eventHandlers[7]?.PLACEMENT_CLOSED?.length).toBeGreaterThan(0);
      eventHandlers[7]!.PLACEMENT_CLOSED!.forEach((cb) => cb({ placement: { id: 'p-ident-switch' } }));
      expect(logEvent).toHaveBeenCalledTimes(1);

      setIntegrationAttribute.mockClear();
      activeNamedUser = anonShopper;
      namedKit.filters = { ...namedKit.filters, filteredUser: anonShopper };
      await namedKit.selectPlacements({
        attributes: { email_sha256: 'hash-b', Email: 'b@example.com', email_sha256enc: 'enc-b' },
      });
      activeNamedUser = shopperB;
      sessionResolvers[8]!('rokt-session-anon-alias-email');
      await Promise.resolve();
      await Promise.resolve();
      expect(setIntegrationAttribute).toHaveBeenCalledWith(181, { roktSessionId: 'rokt-session-anon-alias-email' });
      logEvent.mockClear();
      expect(eventHandlers[8]?.PLACEMENT_CLOSED?.length).toBeGreaterThan(0);
      eventHandlers[8]!.PLACEMENT_CLOSED!.forEach((cb) => cb({ placement: { id: 'p-alias-email' } }));
      expect(logEvent).toHaveBeenCalledTimes(1);

      const shopperBHashed = {
        getMPID: () => 'mpid-b-hashed',
        isLoggedIn: () => true,
        getAllUserAttributes: () => ({}),
        getUserIdentities: () => ({ userIdentities: { other: 'hash-b' } }),
        getConsentState: () => ({ getGDPRConsentState: () => ({ marketing: { Consented: true } }) }),
      };
      const previousMappedKey = namedKit._mappedEmailSha256Key;
      namedKit._mappedEmailSha256Key = 'other';
      try {
        setIntegrationAttribute.mockClear();
        activeNamedUser = anonShopper;
        namedKit.filters = { ...namedKit.filters, filteredUser: anonShopper };
        await namedKit.selectPlacements({
          attributes: { emailsha256: 'hash-b', other: 'hash-old' },
        });
        activeNamedUser = shopperBHashed;
        sessionResolvers[9]!('rokt-session-anon-conflicting-hash');
        await Promise.resolve();
        await Promise.resolve();
        expect(setIntegrationAttribute).toHaveBeenCalledWith(181, {
          roktSessionId: 'rokt-session-anon-conflicting-hash',
        });
        logEvent.mockClear();
        expect(eventHandlers[9]?.PLACEMENT_CLOSED?.length).toBeGreaterThan(0);
        eventHandlers[9]!.PLACEMENT_CLOSED!.forEach((cb) => cb({ placement: { id: 'p-conflicting-hash' } }));
        expect(logEvent).toHaveBeenCalledTimes(1);
      } finally {
        namedKit._mappedEmailSha256Key = previousMappedKey;
      }
    });

    it('persists roktSessionId immediately during in-flight same-shopper identify and after HTTP 400 logout, while skipping after explicit or implicit logout', async () => {
      const namedKit: any = new mp.forwarder.constructor();
      namedKit._mpInstanceName = 'named_instance';
      namedKit.attachLauncher = vi.fn(() => Promise.resolve());

      const callOrder: string[] = [];
      const setIntegrationAttribute = vi.fn((_id: number, attrs: Record<string, string>) => {
        callOrder.push(`set:${attrs.roktSessionId}`);
      });
      const logEvent = vi.fn((eventName: string) => {
        callOrder.push(`log:${eventName}`);
      });

      let loggedIn = true;
      const shopperA = {
        getMPID: () => 'mpid-a',
        isLoggedIn: () => loggedIn,
        getAllUserAttributes: () => ({}),
        getUserIdentities: () => ({ userIdentities: { email: 'a@example.com' } }),
        getConsentState: () => ({ getGDPRConsentState: () => ({ marketing: { Consented: true } }) }),
      };
      const store: any = { isEnabled: true, isInitialized: true, identityCallInFlight: false, activeForwarders: [namedKit] };
      const namedInstance = {
        _CookieConsentManager: createManager({}),
        _Store: store,
        Identity: { getCurrentUser: () => shopperA },
        setIntegrationAttribute,
        logEvent,
      };
      mp.getInstance = (name?: string) => (name === 'named_instance' ? namedInstance : undefined);

      const sessionResolvers: Array<(id: string) => void> = [];
      const namedLauncher = {
        setPrivacyControl: vi.fn(),
        selectPlacements: vi.fn(() =>
          Promise.resolve({
            close: () => {},
            getPlacements: () => Promise.resolve([]),
            context: {
              sessionId: new Promise<string>((resolve) => {
                sessionResolvers.push(resolve);
              }),
            },
          }),
        ),
      };

      namedKit.init({ accountId: '111111' }, null, true, null, {});
      namedKit.launcher = namedLauncher;
      namedKit.filters = { ...namedKit.filters, filteredUser: shopperA };

      // 1. In-flight same-shopper identify (no core waiter set): persists session ID immediately before logging.
      store.identityCallInFlight = true;
      await namedKit.selectPlacements({ attributes: { email: 'a@example.com' } });
      sessionResolvers[0]!('rokt-session-in-flight');
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(callOrder).toEqual(['set:rokt-session-in-flight', 'log:selectPlacements']);

      // 2. Same-shopper identify completes (loggedIn=true), then a later failed logout (HTTP 400)
      // clears isLoggedIn without changing MPID or firing any identity callback: still persists.
      store.identityCallInFlight = false;
      setIntegrationAttribute.mockClear();
      await namedKit.selectPlacements({ attributes: { email: 'a@example.com' } });
      namedKit.onUserIdentified(shopperA);
      loggedIn = false;
      sessionResolvers[1]!('rokt-session-failed-logout');
      await Promise.resolve();
      await Promise.resolve();
      expect(setIntegrationAttribute).toHaveBeenCalledWith(181, { roktSessionId: 'rokt-session-failed-logout' });

      // 3. Implicit logout (completed non-modify identity callback cleared isLoggedIn on same MPID): skips persisting.
      loggedIn = true;
      setIntegrationAttribute.mockClear();
      await namedKit.selectPlacements({ attributes: { email: 'a@example.com' } });
      loggedIn = false;
      namedKit.onUserIdentified(shopperA);
      sessionResolvers[2]!('rokt-session-implicit-logout');
      await Promise.resolve();
      await Promise.resolve();
      expect(setIntegrationAttribute).not.toHaveBeenCalled();

      // 4. Explicit logout (onLogout incremented logoutGeneration on same MPID): skips persisting.
      loggedIn = true;
      setIntegrationAttribute.mockClear();
      await namedKit.selectPlacements({ attributes: { email: 'a@example.com' } });
      namedKit.onLogout();
      sessionResolvers[3]!('rokt-session-explicit-logout');
      await Promise.resolve();
      await Promise.resolve();
      expect(setIntegrationAttribute).not.toHaveBeenCalled();
    });

    it('clears a restricted instance disabled owner once reinitialization without the Rokt kit completes', () => {
      const restrictedManager = createManager({ noFunctional: true });
      const unrestrictedManager = createManager({});
      const namedManager = createManager({});
      const namedKit: any = new mp.forwarder.constructor();
      namedKit._mpInstanceName = 'named_instance';
      namedKit.attachLauncher = vi.fn(() => Promise.resolve());

      let defaultManager = restrictedManager;
      let defaultStore: any = { id: 'store-1', configurationLoaded: true, isInitialized: true };
      const defaultRoktManager: any = { kit: null, store: defaultStore };
      mp.getInstance = (name?: string) =>
        name === 'named_instance'
          ? { _CookieConsentManager: namedManager, _Store: { id: 'named-store', configurationLoaded: true, isInitialized: true }, setIntegrationAttribute: () => {} }
          : { _CookieConsentManager: defaultManager, _Store: defaultStore, _RoktManager: defaultRoktManager, setIntegrationAttribute: () => {} };

      initKit();
      defaultRoktManager.kit = kit;
      namedKit.init({ accountId: '111111' }, null, true, null, {});
      expect(isDevicePersistenceDisabled()).toBe(true);

      // Mid-reinit (config fetch still pending before completeSDKInitialization runs _detach) keeps the storage block.
      defaultManager = createManager({ noFunctional: true });
      defaultStore = { id: 'store-2', configurationLoaded: false, isInitialized: false };
      expect(isDevicePersistenceDisabled()).toBe(true);

      // Once completeSDKInitialization detaches RoktManager without a Rokt kit, release the stale owner even if
      // noFunctional remains true or startup identify has not completed (isInitialized === false).
      defaultStore = { id: 'store-2', configurationLoaded: true, isInitialized: false };
      defaultRoktManager.kit = null;
      defaultRoktManager.store = defaultStore;
      expect(isDevicePersistenceDisabled()).toBe(false);

      // Verify onDetach also explicitly clears disabled ownership for an active kit.
      defaultManager = restrictedManager;
      defaultStore = { id: 'store-3', configurationLoaded: true, isInitialized: true };
      defaultRoktManager.store = defaultStore;
      initKit();
      defaultRoktManager.kit = kit;
      expect(isDevicePersistenceDisabled()).toBe(true);
      (kit as any).onDetach();
      expect(isDevicePersistenceDisabled()).toBe(false);

      // Sanity check: unrestricted re-init also stays unlocked.
      defaultManager = unrestrictedManager;
      expect(isDevicePersistenceDisabled()).toBe(false);
    });

    it('ignores a stale workspace launcher resolving after the owning named instance switches workspaces', async () => {
      const originalWindowRokt = (window as any).Rokt;
      let resolveOldLauncher: ((val: unknown) => void) | undefined;
      const createLauncher = vi.fn(
        () =>
          new Promise((resolve) => {
            resolveOldLauncher = resolve;
          }),
      );
      (window as any).Rokt = { createLauncher, createLocalLauncher: vi.fn() };
      try {
        const oldKit: any = new mp.forwarder.constructor();
        oldKit._mpInstanceName = 'named_instance';
        const attachKit = vi.fn();
        const oldStore = { id: 'ws-a', isEnabled: true };
        const newStore = { id: 'ws-b', isEnabled: true };
        const oldManager = createManager({});
        const newManager = createManager({});
        let activeStore = oldStore;
        let activeManager = oldManager;
        const roktManager = {
          filters: { userAttributeFilters: [], filteredUser: null },
          attachKit,
        };
        mp.getInstance = (name?: string) =>
          name === 'named_instance'
            ? {
                _CookieConsentManager: activeManager,
                _Store: activeStore,
                _RoktManager: roktManager,
                setIntegrationAttribute: () => {},
              }
            : undefined;

        oldKit.init({ accountId: '111111' }, null, true, null, {});
        expect(createLauncher).toHaveBeenCalledTimes(1);

        // Switch workspace before the old launcher resolves.
        activeStore = newStore;
        activeManager = newManager;
        const terminate = vi.fn().mockResolvedValue(undefined);
        resolveOldLauncher!({ selectPlacements: vi.fn(), setPrivacyControl: vi.fn(), terminate });
        for (let i = 0; i < 20; i += 1) {
          await Promise.resolve();
        }

        expect(attachKit).not.toHaveBeenCalled();
        expect(terminate).not.toHaveBeenCalled();
        expect(oldKit.isInitialized).toBe(false);
      } finally {
        (window as any).Rokt = originalWindowRokt;
      }
    });

    it('preserves persisted preselect records on onDetach while clearing them on onConsentRevoked', () => {
      consent.marketing = { Consented: true };
      initKit();
      expect(
        setPendingPreselect(kit.accountId, '/checkout', 'checkout', { email: 'user@example.com' }, 'mpid-1'),
      ).toBe(true);

      (kit as any).onDetach();
      expect(getPendingPreselect(kit.accountId)).not.toBeNull();

      kit.onConsentRevoked();
      expect(getPendingPreselect(kit.accountId)).toBeNull();
    });

    const createSharedController = () => {
      let closed = false;
      const terminate = vi.fn(() => {
        closed = true;
        return Promise.resolve();
      });
      const makeLauncher = (selection: Record<string, unknown>) => ({
        enablePreselection: true,
        selectPlacements: vi.fn((_options?: Record<string, unknown>) =>
          closed ? Promise.reject(new Error('Controller terminated')) : Promise.resolve(selection),
        ),
        setPrivacyControl: vi.fn(),
        terminate,
      });
      return {
        get closed() {
          return closed;
        },
        terminate,
        makeLauncher,
      };
    };

    it.each([
      { label: 'one shared launcher object', distinctLaunchers: false },
      { label: 'two launcher objects sharing one controller', distinctLaunchers: true },
    ])(
      'keeps the shared controller alive across repeated init and delivers confirmation selectPlacements and preselect ($label)',
      async ({ distinctLaunchers }) => {
        const originalWindowRokt = (window as any).Rokt;
        const controller = createSharedController();
        const expectedSelection = { context: { sessionId: Promise.resolve('sess-1') } };
        const resolvers: Array<(val: unknown) => void> = [];
        const createLauncher = vi.fn(
          () =>
            new Promise((resolve) => {
              resolvers.push(resolve);
            }),
        );
        (window as any).Rokt = { createLauncher, createLocalLauncher: vi.fn() };
        try {
          const firstKit: any = new mp.forwarder.constructor();
          const secondKit: any = new mp.forwarder.constructor();
          const roktManager: any = {
            filters: { userAttributeFilters: [], filteredUser: null },
            _s: { initGeneration: 1, d: false },
            kit: null,
            attachKit: vi.fn((attached: unknown) => {
              roktManager.kit = attached;
            }),
          };
          let activeStore: any = {
            id: 'init-1',
            isEnabled: true,
            devToken: 'workspace-key',
            roktAccountId: '111111',
            configurationLoaded: true,
            activeForwarders: [firstKit],
          };
          let activeManager = createManager({});
          mp.getInstance = () => ({
            _CookieConsentManager: activeManager,
            _Store: activeStore,
            _RoktManager: roktManager,
            setIntegrationAttribute: () => {},
          });

          firstKit.init({ accountId: '111111' }, null, true, null, {});
          expect(createLauncher).toHaveBeenCalledTimes(1);

          // Second mParticle.init() on the confirmation page before the first launcher resolves.
          activeStore = {
            id: 'init-2',
            isEnabled: true,
            devToken: 'workspace-key',
            roktAccountId: '111111',
            configurationLoaded: true,
            activeForwarders: [secondKit],
          };
          activeManager = createManager({});
          roktManager._s.initGeneration = 2;

          secondKit.init({ accountId: '111111' }, null, true, null, {});
          expect(createLauncher).toHaveBeenCalledTimes(2);

          const firstLauncher = controller.makeLauncher(expectedSelection);
          const secondLauncher = distinctLaunchers ? controller.makeLauncher(expectedSelection) : firstLauncher;
          resolvers[0]!(firstLauncher);
          resolvers[1]!(secondLauncher);
          await new Promise((resolve) => setTimeout(resolve, 0));

          expect(controller.terminate).not.toHaveBeenCalled();
          expect(controller.closed).toBe(false);
          expect(firstKit.isInitialized).toBe(false);
          expect(secondKit.isInitialized).toBe(true);
          expect(secondKit.launcher).toBe(secondLauncher);
          expect(roktManager.attachKit).toHaveBeenCalledTimes(1);
          expect(roktManager.attachKit).toHaveBeenCalledWith(secondKit);

          const selection = await secondKit.selectPlacements({
            identifier: 'confirmation',
            attributes: { email: 'shopper@example.com' },
          });
          expect(selection).toBe(expectedSelection);

          const hostLog = vi.fn();
          const rollback = vi.fn();
          let preselectPromise: unknown;
          dispatchPreselect(
            {
              selectPlacements: (options: Record<string, unknown>) =>
                (preselectPromise = secondKit.selectPlacements(options)),
              log: hostLog,
            } as any,
            {
              identifier: 'confirmation',
              preselect: true,
              attributes: { email: 'shopper@example.com' },
            },
            rollback,
          );
          const preselectResult = await preselectPromise;
          await new Promise((resolve) => setTimeout(resolve, 0));

          expect(preselectResult).toBe(expectedSelection);
          expect(rollback).not.toHaveBeenCalled();
          expect(hostLog).not.toHaveBeenCalledWith(expect.objectContaining({ code: 'PRESELECT_DISPATCH_FAILED' }));
          expect(secondLauncher.selectPlacements).toHaveBeenCalledTimes(2);
          expect(secondLauncher.selectPlacements.mock.calls[0][0]?.identifier).toBe('confirmation');
          expect(secondLauncher.selectPlacements.mock.calls[1][0]?.identifier).toBe('confirmation');
          expect(secondLauncher.selectPlacements.mock.calls[1][0]?.preselect).toBe(true);
        } finally {
          (window as any).Rokt = originalWindowRokt;
        }
      },
    );

    it('keeps the shared controller alive when re-init switches account and workspace key while launcher is pending', async () => {
      const originalWindowRokt = (window as any).Rokt;
      const controller = createSharedController();
      const expectedSelection = { context: { sessionId: Promise.resolve('sess-account-b') } };
      const resolvers: Array<(val: unknown) => void> = [];
      const createLauncher = vi.fn(
        () =>
          new Promise((resolve) => {
            resolvers.push(resolve);
          }),
      );
      (window as any).Rokt = { createLauncher, createLocalLauncher: vi.fn() };
      try {
        const firstKit: any = new mp.forwarder.constructor();
        const secondKit: any = new mp.forwarder.constructor();
        const roktManager: any = {
          filters: { userAttributeFilters: [], filteredUser: null },
          _s: { initGeneration: 1, d: false },
          kit: null,
          attachKit: vi.fn((attached: unknown) => {
            roktManager.kit = attached;
          }),
        };
        let activeStore: any = {
          id: 'ws-a',
          isEnabled: true,
          devToken: 'workspace-key-a',
          roktAccountId: '111111',
          configurationLoaded: true,
        };
        let activeManager = createManager({});
        mp.getInstance = () => ({
          _CookieConsentManager: activeManager,
          _Store: activeStore,
          _RoktManager: roktManager,
          setIntegrationAttribute: () => {},
        });

        firstKit.init({ accountId: '111111' }, null, true, null, {});

        activeStore = {
          id: 'ws-b',
          isEnabled: true,
          devToken: 'workspace-key-b',
          roktAccountId: '222222',
          configurationLoaded: true,
        };
        activeManager = createManager({});
        roktManager._s.initGeneration = 2;

        secondKit.init({ accountId: '222222' }, null, true, null, {});

        const launcherA = controller.makeLauncher(expectedSelection);
        const launcherB = controller.makeLauncher(expectedSelection);
        resolvers[0]!(launcherA);
        resolvers[1]!(launcherB);
        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(controller.terminate).not.toHaveBeenCalled();
        expect(controller.closed).toBe(false);
        expect(firstKit.isInitialized).toBe(false);
        expect(secondKit.isInitialized).toBe(true);

        const selection = await secondKit.selectPlacements({ identifier: 'confirmation' });
        expect(selection).toBe(expectedSelection);
        expect(launcherB.selectPlacements).toHaveBeenCalledTimes(1);
      } finally {
        (window as any).Rokt = originalWindowRokt;
      }
    });

    it('blocks dispatch on opt-out while launcher is pending and delivers placements after later opt-in', async () => {
      const originalWindowRokt = (window as any).Rokt;
      const controller = createSharedController();
      const expectedSelection = { context: { sessionId: Promise.resolve('sess-opt-in') } };
      const resolvers: Array<(val: unknown) => void> = [];
      const createLauncher = vi.fn(
        () =>
          new Promise((resolve) => {
            resolvers.push(resolve);
          }),
      );
      (window as any).Rokt = { createLauncher, createLocalLauncher: vi.fn() };
      try {
        const roktManager: any = {
          filters: { userAttributeFilters: [], filteredUser: null },
          _s: { initGeneration: 1, d: false },
          kit: null,
          attachKit: vi.fn((attached: unknown) => {
            roktManager.kit = attached;
          }),
        };
        let activeStore: any = {
          id: 'optout-1',
          isEnabled: true,
          devToken: 'workspace-a',
          roktAccountId: '111111',
          configurationLoaded: true,
        };
        const activeManager = createManager({});
        mp.getInstance = () => ({
          _CookieConsentManager: activeManager,
          _Store: activeStore,
          _RoktManager: roktManager,
          setIntegrationAttribute: () => {},
        });

        const firstKit: any = new mp.forwarder.constructor();
        firstKit.init({ accountId: '111111' }, null, true, null, {});

        // Opt out during repeated init before the pending launcher resolves.
        activeStore = {
          id: 'optout-2',
          isEnabled: false,
          devToken: 'workspace-a',
          roktAccountId: '111111',
          configurationLoaded: true,
        };
        roktManager._s.initGeneration = 2;

        const secondKit: any = new mp.forwarder.constructor();
        secondKit.init({ accountId: '111111' }, null, true, null, {});

        const launcher1 = controller.makeLauncher(expectedSelection);
        const launcher2 = controller.makeLauncher(expectedSelection);
        resolvers[0]!(launcher1);
        resolvers[1]!(launcher2);
        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(controller.terminate).not.toHaveBeenCalled();
        expect(controller.closed).toBe(false);
        expect(firstKit.isInitialized).toBe(false);
        expect(secondKit.isInitialized).toBe(true);

        // Opt-out dispatch guard still blocks selectPlacements while opted out.
        await secondKit.selectPlacements({ identifier: 'confirmation' });
        expect(launcher2.selectPlacements).not.toHaveBeenCalled();

        // Later opt-in on the same page reaches a live controller.
        activeStore.isEnabled = true;
        secondKit.setOptOut(false);
        const selection = await secondKit.selectPlacements({ identifier: 'confirmation' });
        expect(selection).toBe(expectedSelection);
        expect(launcher2.selectPlacements).toHaveBeenCalledTimes(1);
      } finally {
        (window as any).Rokt = originalWindowRokt;
      }
    });

    it('keeps the shared controller alive on onDetach when a replacement kit holds a different launcher object', async () => {
      const originalWindowRokt = (window as any).Rokt;
      const controller = createSharedController();
      const expectedSelection = { context: { sessionId: Promise.resolve('sess-detached') } };
      const launcher1 = controller.makeLauncher(expectedSelection);
      const launcher2 = controller.makeLauncher(expectedSelection);
      let call = 0;
      const createLauncher = vi.fn(() => Promise.resolve(call++ === 0 ? launcher1 : launcher2));
      (window as any).Rokt = { createLauncher, createLocalLauncher: vi.fn() };
      try {
        const roktManager: any = {
          filters: { userAttributeFilters: [], filteredUser: null },
          _s: { initGeneration: 1, d: false },
          kit: null,
          attachKit: vi.fn((attached: unknown) => {
            roktManager.kit = attached;
          }),
        };
        const activeStore: any = {
          id: 'detach-1',
          isEnabled: true,
          devToken: 'workspace-a',
          roktAccountId: '111111',
          configurationLoaded: true,
        };
        const activeManager = createManager({});
        mp.getInstance = () => ({
          _CookieConsentManager: activeManager,
          _Store: activeStore,
          _RoktManager: roktManager,
          setIntegrationAttribute: () => {},
        });

        const firstKit: any = new mp.forwarder.constructor();
        firstKit.init({ accountId: '111111' }, null, true, null, {});
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(firstKit.isInitialized).toBe(true);

        // Detach first kit and attach a replacement kit with a distinct launcher object on the same controller.
        firstKit.onDetach();
        roktManager._s.initGeneration = 2;
        const secondKit: any = new mp.forwarder.constructor();
        secondKit.init({ accountId: '222222' }, null, true, null, {});
        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(controller.terminate).not.toHaveBeenCalled();
        expect(controller.closed).toBe(false);
        expect(secondKit.launcher).toBe(launcher2);
        const selection = await secondKit.selectPlacements({ identifier: 'confirmation' });
        expect(selection).toBe(expectedSelection);
        expect(launcher2.selectPlacements).toHaveBeenCalledTimes(1);
      } finally {
        (window as any).Rokt = originalWindowRokt;
      }
    });

    it.each([
      { label: 'extension registration resolves', shouldReject: false },
      { label: 'extension registration rejects', shouldReject: true },
    ])(
      'keeps the shared controller alive without attaching when init becomes stale while registerLegacyExtensions is pending ($label)',
      async ({ shouldReject }) => {
        const originalWindowRokt = (window as any).Rokt;
        const controller = createSharedController();
        const expectedSelection = { context: { sessionId: Promise.resolve('sess-late-stale') } };
        let resolveExt: (() => void) | undefined;
        let rejectExt: ((err: Error) => void) | undefined;
        const firstUse = vi.fn(
          () =>
            new Promise<void>((resolve, reject) => {
              resolveExt = resolve;
              rejectExt = reject;
            }),
        );
        const firstLauncher = { ...controller.makeLauncher(expectedSelection), use: firstUse };
        const secondLauncher = {
          ...controller.makeLauncher(expectedSelection),
          use: vi.fn().mockResolvedValue(undefined),
        };
        let call = 0;
        const createLauncher = vi.fn(() => Promise.resolve(call++ === 0 ? firstLauncher : secondLauncher));
        (window as any).Rokt = { createLauncher, createLocalLauncher: vi.fn() };
        try {
          const roktManager: any = {
            filters: { userAttributeFilters: [], filteredUser: null },
            _s: { initGeneration: 1, d: false },
            kit: null,
            attachKit: vi.fn((attached: unknown) => {
              roktManager.kit = attached;
            }),
          };
          let activeStore: any = {
            id: 'late-stale-1',
            isEnabled: true,
            devToken: 'workspace-a',
            roktAccountId: '111111',
            configurationLoaded: true,
          };
          let activeManager = createManager({});
          mp.getInstance = () => ({
            _CookieConsentManager: activeManager,
            _Store: activeStore,
            _RoktManager: roktManager,
            setIntegrationAttribute: () => {},
          });

          const firstKit: any = new mp.forwarder.constructor();
          firstKit.init(
            {
              accountId: '111111',
              roktExtensions: '[{"jsmap":null,"map":null,"maptype":"StaticList","value":"thank-you-journey"}]',
            },
            null,
            false,
            null,
            {},
          );
          for (let i = 0; i < 10; i += 1) {
            await Promise.resolve();
          }
          expect(firstUse).toHaveBeenCalledTimes(1);
          expect(firstUse).toHaveBeenCalledWith('ThankYouPageJourney');
          expect(firstKit.isInitialized).toBe(false);

          // Replace the owning init while registerLegacyExtensions is still pending.
          activeStore = {
            id: 'late-stale-2',
            isEnabled: true,
            devToken: 'workspace-a',
            roktAccountId: '111111',
            configurationLoaded: true,
          };
          activeManager = createManager({});
          roktManager._s.initGeneration = 2;

          const secondKit: any = new mp.forwarder.constructor();
          secondKit.init({ accountId: '111111' }, null, false, null, {});
          for (let i = 0; i < 10; i += 1) {
            await Promise.resolve();
          }
          expect(secondKit.isInitialized).toBe(true);

          if (shouldReject) {
            rejectExt!(new Error('Extension registration failed'));
          } else {
            resolveExt!();
          }
          for (let i = 0; i < 20; i += 1) {
            await Promise.resolve();
          }

          expect(controller.terminate).not.toHaveBeenCalled();
          expect(controller.closed).toBe(false);
          expect(firstKit.isInitialized).toBe(false);
          expect(secondKit.isInitialized).toBe(true);
          expect(secondKit.launcher).toBe(secondLauncher);
          expect((window as any).Rokt.currentLauncher).toBe(secondLauncher);
          expect(roktManager.attachKit).toHaveBeenCalledTimes(1);
          expect(roktManager.attachKit).toHaveBeenCalledWith(secondKit);

          const selection = await secondKit.selectPlacements({ identifier: 'confirmation' });
          expect(selection).toBe(expectedSelection);
          expect(secondLauncher.selectPlacements).toHaveBeenCalledTimes(1);
        } finally {
          document.getElementById('rokt-thank-you-element')?.remove();
          (window as any).Rokt = originalWindowRokt;
        }
      },
    );
  });
});
