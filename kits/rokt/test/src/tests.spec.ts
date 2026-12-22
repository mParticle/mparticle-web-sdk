import { createHash } from 'node:crypto';
import packageJson from '../../package.json';
const packageVersion = packageJson.version;
import '../../src/Rokt-Kit';
import {
  isLegacyPersistenceDenied,
  isPerCallAttribute,
  isSelectPlacementsAttributePersistenceDenied,
  mergePlacementAttributes,
  removeSelectPlacementsAttributePersistenceDeniedAttributes,
} from '../../src/selectPlacementsAttributePersistence';
import {
  readNamespacedField,
  writeNamespacedField,
  removeNamespacedField,
  setDevicePersistenceDisabled,
  isDevicePersistenceDisabled,
  STORAGE_NAMESPACE_KEY,
} from '../../src/storage';
import {
  PRESELECTION_CONFIG,
  type PreselectAttributeDefault,
  type PreselectionConfigEntry,
} from '../../src/preselection/preselectionConfig';
import { applyPreselectionConfigSetting } from '../../src/preselection/preselection';
import {
  clearPreselectLastArrivals,
  readPreselectLastArrival,
  recordPreselectLastArrival,
} from '../../src/preselection/lastArrivalStorage';
import { dropFormEmailHashUnlessFor } from '../../src/preselection/formEmail';
import {
  ANY_TAB_TRIGGER_TTL_MS,
  recordPreselectPaymentPick,
  wasPreselectCartAdded,
  wasPreselectFiredRecently,
} from '../../src/preselection/preselectArrivalStorage';

/* eslint-disable @typescript-eslint/no-explicit-any */

declare const mParticle: any;

const sdkVersion = 'mParticle_wsdkv_1.2.3';
const kitVersion = 'kitv_' + packageVersion;

const waitForCondition = async (conditionFn: () => boolean, timeout = 200, interval = 10) => {
  return new Promise<void>((resolve, reject) => {
    const startTime = Date.now();

    (function poll() {
      if (conditionFn()) {
        return resolve(undefined);
      } else if (Date.now() - startTime > timeout) {
        return reject(new Error('Timeout waiting for condition'));
      } else {
        setTimeout(poll, interval);
      }
    })();
  });
};

describe('Rokt Forwarder', () => {
  // Reporting service classes from testHelpers (populated after kit init)
  let _ReportingTransportClass: any;
  let ErrorReportingServiceClass: any;
  let LoggingServiceClass: any;
  let RateLimiterClass: any;
  let ErrorCodesConst: any;
  let WSDKErrorSeverityConst: any;

  const EventType = {
    Unknown: 0,
    Navigation: 1,
    Location: 2,
    Search: 3,
    Transaction: 4,
    UserContent: 5,
    UserPreference: 6,
    Social: 7,
    Other: 8,
    Media: 9,
  };
  const MessageType = {
    SessionStart: 1,
    SessionEnd: 2,
    PageView: 3,
    PageEvent: 4,
    CrashReport: 5,
    OptOut: 6,
    Commerce: 16,
  };
  const ReportingService = function (this: any) {
    const self = this;

    this.id = null;
    this.event = null;

    this.cb = function (forwarder: any, event: any) {
      self.id = forwarder.id;
      self.event = event;
    };

    this.reset = function () {
      this.id = null;
      this.event = null;
    };
  };
  const reportService = new (ReportingService as any)();

  // -------------------DO NOT EDIT ANYTHING ABOVE THIS LINE-----------------------
  // -------------------START EDITING BELOW:-----------------------
  // -------------------mParticle stubs - Add any additional stubbing to our methods as needed-----------------------
  mParticle.getEnvironment = function () {
    return 'development';
  };
  mParticle.getVersion = function () {
    return '1.2.3';
  };
  mParticle.Identity = {
    getCurrentUser: function () {
      return {
        getMPID: function () {
          return '123';
        },
      };
    },
  };
  mParticle._Store = {
    localSessionAttributes: {},
  };
  mParticle.sessionManager = {
    getSession: function () {
      return 'test-mp-session-id';
    },
  };
  mParticle.getDeviceId = function () {
    return 'test-mp-device-id';
  };
  mParticle._getActiveForwarders = function () {
    return [mParticle.forwarder];
  };
  mParticle.generateHash = function (input: any) {
    return 'hashed-<' + input + '>-value';
  };
  // Mock for logEvent to capture custom event logging
  mParticle.loggedEvents = [];
  mParticle.loggedForwardingRuleEvents = [];
  mParticle.logEvent = function (eventName: any, eventType: any, eventAttributes: any) {
    mParticle.loggedEvents.push({
      eventName: eventName,
      eventType: eventType,
      eventAttributes: eventAttributes,
    });
  };
  mParticle.getInstance = function () {
    return mParticle;
  };
  mParticle._logEventWithForwardingRuleAttributes = function (
    eventName: any,
    eventType: any,
    eventAttributes: any,
    forwardingRuleAttributes: any,
  ) {
    mParticle.loggedEvents.push({
      eventName: eventName,
      eventType: eventType,
      eventAttributes: eventAttributes,
    });
    mParticle.loggedForwardingRuleEvents.push({
      eventName: eventName,
      eventType: eventType,
      eventAttributes: eventAttributes,
      forwardingRuleAttributes: forwardingRuleAttributes,
    });
  };
  // -------------------START EDITING BELOW:-----------------------
  const MockRoktForwarder = function (this: any) {
    const self = this;

    this.initializeCalled = false;
    this.isInitialized = false;
    this.accountId = null;
    this.sandbox = null;
    this.integrationName = null;
    this.createLauncherCalled = false;
    this.createLocalLauncherCalled = false;

    this.createLauncher = function (options: any) {
      self.accountId = options.accountId;
      self.integrationName = options.integrationName;
      self.noFunctional = options.noFunctional;
      self.noTargeting = options.noTargeting;
      self.mpSessionId = options.mpSessionId;
      self.sessionId = options.sessionId;
      self.sessionToken = options.sessionToken;
      self.createLauncherCalled = true;
      self.isInitialized = true;
      self.sandbox = options.sandbox;

      return Promise.resolve({
        selectPlacements: function (opts: any) {
          self.selectPlacementsOptions = opts;
          self.selectPlacementsCalled = true;
        },
        hashAttributes: function () {
          throw new Error('hashAttributes not implemented');
        },
        use: function () {
          return Promise.resolve();
        },
        onShoppableAdsReady: function () {},
      });
    };

    this.createLocalLauncher = function (options: any) {
      self.accountId = options.accountId;
      self.integrationName = options.integrationName;
      self.noFunctional = options.noFunctional;
      self.noTargeting = options.noTargeting;
      self.mpSessionId = options.mpSessionId;
      self.sessionId = options.sessionId;
      self.sessionToken = options.sessionToken;
      self.createLocalLauncherCalled = true;
      self.isInitialized = true;
      self.sandbox = options.sandbox;

      return {
        selectPlacements: function () {},
        hashAttributes: function () {
          throw new Error('hashAttributes not implemented');
        },
        use: function () {
          throw new Error('use not implemented');
        },
      };
    };

    this.currentLauncher = function () {};
  } as unknown as { new (): Record<string, unknown> };

  beforeAll(async () => {
    (window as any).Rokt = new (MockRoktForwarder as any)();
    (window as any).mParticle.Rokt = (window as any).Rokt;
    (window as any).mParticle.Rokt.attachKit = async (kit: any) => {
      (window as any).mParticle.Rokt.kit = kit;
    };
    (window as any).mParticle.Rokt.filters = {
      userAttributesFilters: [],
      filterUserAttributes: function (attributes: any) {
        return attributes;
      },
      filteredUser: {
        getMPID: function () {
          return '123';
        },
      },
    };
    await mParticle.forwarder.init({ accountId: '000000' }, reportService.cb, true, null, {});

    const testHelpers = (window as any).mParticle.forwarder.testHelpers;
    _ReportingTransportClass = testHelpers?.ReportingTransport;
    ErrorReportingServiceClass = testHelpers?.ErrorReportingService;
    LoggingServiceClass = testHelpers?.LoggingService;
    RateLimiterClass = testHelpers?.RateLimiter;
    ErrorCodesConst = testHelpers?.ErrorCodes;
    WSDKErrorSeverityConst = testHelpers?.WSDKErrorSeverity;
  });

  beforeEach(() => {
    (window as any).Rokt = new (MockRoktForwarder as any)();
    (window as any).mParticle.Rokt = (window as any).Rokt;
    (window as any).mParticle.Rokt.flushOnShoppableAdsReadyMessageQueue = () => {};
  });

  afterEach(() => {
    (window as any).mParticle.forwarder.userAttributes = {};
    (window as any).mParticle.forwarder.testHelpers?.resetLauncherAttachState();
    delete (window as any).mParticle.forwarder.launcherOptions;
    delete (window as any).mParticle.Rokt.launcherOptions;
  });

  describe('#initForwarder', () => {
    beforeEach(() => {
      (window as any).Rokt = new (MockRoktForwarder as any)();
      (window as any).mParticle.Rokt = (window as any).Rokt;
      (window as any).mParticle.Rokt.attachKitCalled = false;
      (window as any).mParticle.Rokt.attachKit = async (kit: any) => {
        (window as any).mParticle.Rokt.attachKitCalled = true;
        (window as any).mParticle.Rokt.kit = kit;
        Promise.resolve();
      };
      (window as any).mParticle.Rokt.filters = {
        userAttributesFilters: [],
        filterUserAttributes: function (attributes: any) {
          return attributes;
        },
        filteredUser: {
          getMPID: function () {
            return '123';
          },
        },
      };
    });

    it('should initialize the Rokt Web SDK', async () => {
      await mParticle.forwarder.init(
        {
          accountId: '123456',
        },
        reportService.cb,
        true,
        null,
        {},
      );

      expect((window as any).Rokt.accountId).toBe('123456');
      expect((window as any).Rokt.createLauncherCalled).toBe(true);
    });

    it('should set sandbox to true if sandbox is true in launcherOptions', async () => {
      (window as any).mParticle.Rokt.launcherOptions = {
        sandbox: true,
      };

      await mParticle.forwarder.init(
        {
          accountId: '123456',
        },
        reportService.cb,
        true,
      );

      expect((window as any).Rokt.createLauncherCalled).toBe(true);
      expect((window as any).Rokt.sandbox).toBe(true);
    });

    it('should set sandbox to false if sandbox is false in launcherOptions', async () => {
      (window as any).mParticle.Rokt.launcherOptions = {
        sandbox: false,
      };

      await mParticle.forwarder.init(
        {
          accountId: '123456',
        },
        reportService.cb,
        true,
      );

      expect((window as any).Rokt.createLauncherCalled).toBe(true);
      expect((window as any).Rokt.sandbox).toBe(false);
    });

    it('should set optional settings from launcherOptions', async () => {
      (window as any).mParticle.Rokt.launcherOptions = {
        integrationName: 'customName',
        noFunctional: true,
        noTargeting: true,
      };

      await mParticle.forwarder.init(
        {
          accountId: '123456',
        },
        reportService.cb,
        true,
        null,
        {},
        null,
        null,
        null,
      );

      const expectedIntegrationName = `${sdkVersion}_${kitVersion}_customName`;

      expect((window as any).Rokt.createLauncherCalled).toBe(true);
      expect((window as any).Rokt.accountId).toBe('123456');
      expect((window as any).Rokt.integrationName).toBe(expectedIntegrationName);
      expect((window as any).Rokt.noFunctional).toBe(true);
      expect((window as any).Rokt.noTargeting).toBe(true);
    });

    it('should forward sessionId and sessionToken from launcherOptions to createLauncher', async () => {
      const sessionId = '0198c1a2-3b4c-7d5e-8f90-1a2b3c4d5e6f';
      const sessionToken = 'header.payload.signature';
      (window as any).mParticle.Rokt.launcherOptions = {
        sessionId,
        sessionToken,
      };

      await mParticle.forwarder.init(
        {
          accountId: '123456',
        },
        reportService.cb,
        true,
        null,
        {},
        null,
        null,
        null,
      );

      expect((window as any).Rokt.createLauncherCalled).toBe(true);
      expect((window as any).Rokt.sessionId).toBe(sessionId);
      expect((window as any).Rokt.sessionToken).toBe(sessionToken);
    });

    it('should set the filters on the forwarder', async () => {
      await mParticle.forwarder.init(
        {
          accountId: '123456',
        },
        reportService.cb,
        true,
        null,
        {},
      );

      // Wait for initialization to complete (after launcher is created)
      await waitForCondition(() => {
        return (window as any).mParticle.forwarder.isInitialized;
      });

      // kit.filters is the same reference as window.mParticle.Rokt.filters
      expect((window as any).mParticle.Rokt.kit.filters).toBe((window as any).mParticle.Rokt.filters);

      expect((window as any).mParticle.Rokt.kit.filters.filteredUser.getMPID()).toBe('123');
    });

    it('should set integrationName in the correct format', async () => {
      (window as any).Rokt = new (MockRoktForwarder as any)();
      (window as any).mParticle.Rokt = (window as any).Rokt;
      (window as any).mParticle.Rokt.attachKitCalled = false;
      (window as any).mParticle.Rokt.attachKit = async () => {
        (window as any).mParticle.Rokt.attachKitCalled = true;
        return Promise.resolve();
      };

      await mParticle.forwarder.init(
        {
          accountId: '123456',
        },
        reportService.cb,
        true,
      );

      expect((window as any).Rokt.integrationName).toBe(`${sdkVersion}_${kitVersion}`);
    });

    it('should set integrationName on kit instance after attaching', async () => {
      (window as any).Rokt = new (MockRoktForwarder as any)();
      (window as any).mParticle.Rokt = (window as any).Rokt;
      (window as any).mParticle.Rokt.attachKitCalled = false;

      (window as any).mParticle.Rokt.attachKit = async (kit: any) => {
        (window as any).mParticle.Rokt.attachKitCalled = true;
        (window as any).mParticle.Rokt.kit = kit;
        return Promise.resolve();
      };

      await mParticle.forwarder.init(
        {
          accountId: '123456',
        },
        reportService.cb,
        true,
      );

      // Wait for initialization to complete
      await waitForCondition(() => (window as any).mParticle.Rokt.isInitialized);

      expect((window as any).mParticle.Rokt.kit.integrationName).toBe(`${sdkVersion}_${kitVersion}`);
    });

    it('should set integrationName on kit instance with custom name when provided', async () => {
      const customName = 'myCustomName';

      (window as any).Rokt = new (MockRoktForwarder as any)();
      (window as any).mParticle.Rokt = (window as any).Rokt;
      (window as any).mParticle.Rokt.attachKitCalled = false;

      (window as any).mParticle.Rokt.attachKit = async (kit: any) => {
        (window as any).mParticle.Rokt.attachKitCalled = true;
        (window as any).mParticle.Rokt.kit = kit;
        return Promise.resolve();
      };

      (window as any).mParticle.Rokt.launcherOptions = {
        integrationName: customName,
      };

      await mParticle.forwarder.init(
        {
          accountId: '123456',
        },
        reportService.cb,
        true,
      );

      // Wait for initialization to complete
      await waitForCondition(() => (window as any).mParticle.Rokt.isInitialized);

      expect((window as any).mParticle.Rokt.kit.integrationName).toBe(`${sdkVersion}_${kitVersion}_${customName}`);
    });

    it('should have integrationName available on kit after initialization', async () => {
      (window as any).Rokt = new (MockRoktForwarder as any)();
      (window as any).mParticle.Rokt = (window as any).Rokt;
      (window as any).mParticle.Rokt.attachKitCalled = false;

      (window as any).mParticle.Rokt.attachKit = async (kit: any) => {
        (window as any).mParticle.Rokt.attachKitCalled = true;
        (window as any).mParticle.Rokt.kit = kit;
        return Promise.resolve();
      };

      await mParticle.forwarder.init(
        {
          accountId: '123456',
        },
        reportService.cb,
        true,
      );

      // Wait for initialization to complete
      await waitForCondition(() => (window as any).mParticle.Rokt.isInitialized);

      expect((window as any).mParticle.Rokt.attachKitCalled).toBe(true);
      expect(typeof (window as any).mParticle.Rokt.kit.integrationName).toBe('string');
      expect((window as any).mParticle.Rokt.kit.integrationName).toBeTruthy();
    });

    it('should not mutate the global launcherOptions object during initialization', async () => {
      const originalIntegrationName = 'globalIntegrationName';

      (window as any).Rokt = new (MockRoktForwarder as any)();
      (window as any).mParticle.Rokt = (window as any).Rokt;
      (window as any).mParticle.Rokt.attachKitCalled = false;
      (window as any).mParticle.Rokt.attachKit = async () => {
        (window as any).mParticle.Rokt.attachKitCalled = true;
        return Promise.resolve();
      };

      // Set up the global launcherOptions with a custom integration name
      (window as any).mParticle.Rokt.launcherOptions = {
        integrationName: originalIntegrationName,
        sandbox: true,
      };

      // Store reference to verify it doesn't get mutated
      const originalLauncherOptions = (window as any).mParticle.Rokt.launcherOptions;

      await mParticle.forwarder.init(
        {
          accountId: '123456',
        },
        reportService.cb,
        true,
        null,
        {},
        null,
        null,
        null,
      );

      expect(originalLauncherOptions.integrationName).toBe('globalIntegrationName');
      expect(originalLauncherOptions.sandbox).toBe(true);

      // Verify the kit still gets the processed integration name
      const expectedProcessedName = `${sdkVersion}_${kitVersion}_${originalIntegrationName}`;
      expect((window as any).Rokt.integrationName).toBe(expectedProcessedName);
    });

    it('should initialize the kit with placement event mapping lookup from a config', async () => {
      await mParticle.forwarder.init(
        {
          accountId: '123456',
          placementEventMapping: JSON.stringify([
            {
              jsmap: '-1484452948',
              map: '-5208850776883573773',
              maptype: 'EventClass.Id',
              value: 'foo-mapped-flag',
            },
            {
              jsmap: '1838502119',
              map: '1324617889422969328',
              maptype: 'EventClass.Id',
              value: 'ad_viewed_test',
            },
          ]),
        },
        reportService.cb,
        true,
        null,
        {},
      );

      // Wait for initialization to complete (after launcher is created)
      await waitForCondition(() => (window as any).mParticle.Rokt.isInitialized);

      expect((window as any).mParticle.forwarder.placementEventMappingLookup).toEqual({
        '-1484452948': 'foo-mapped-flag',
        1838502119: 'ad_viewed_test',
      });
    });
  });

  describe('#hashAttributes', () => {
    beforeEach(() => {
      (window as any).Rokt = new (MockRoktForwarder as any)();
      (window as any).mParticle.Rokt = (window as any).Rokt;
      (window as any).mParticle.Rokt.attachKitCalled = false;
      (window as any).mParticle.Rokt.attachKit = async (kit: any) => {
        (window as any).mParticle.Rokt.attachKitCalled = true;
        (window as any).mParticle.Rokt.kit = kit;
        Promise.resolve();
      };
      (window as any).mParticle.forwarder.launcher = {
        hashAttributes: function (attributes: any) {
          // Mocking the hashAttributes method to show that
          // the attributes will be transformed by the launcher's
          // hashAttributes method.
          const hashedAttributes: any = {};
          for (const key in attributes) {
            if (attributes.hasOwnProperty(key)) {
              hashedAttributes[key + '-hash'] = 'hashed-' + attributes[key];
            }
          }
          (window as any).mParticle.Rokt.hashedAttributes = hashedAttributes;
          (window as any).mParticle.Rokt.hashAttributesCalled = true;

          return Promise.resolve(hashedAttributes);
        },
      };
    });

    it('should call launcher.hashAttributes with passed through attributes when fully initialized', function () {
      // Ensure both initialization conditions are met
      (window as any).mParticle.forwarder.isInitialized = true;
      (window as any).mParticle.forwarder.launcher = {
        hashAttributes: function (attributes: any) {
          (window as any).mParticle.Rokt.hashAttributesOptions = attributes;
          (window as any).mParticle.Rokt.hashAttributesCalled = true;
          return {
            'test-attribute': 'hashed-value',
          };
        },
      };

      const attributes = {
        'test-attribute': 'test-value',
      };

      (window as any).mParticle.forwarder.hashAttributes(attributes);

      expect((window as any).Rokt.hashAttributesCalled).toBe(true);
      expect((window as any).Rokt.hashAttributesOptions).toEqual(attributes);
    });

    it('should return null when launcher exists but kit is not initialized', function () {
      // Set launcher but ensure isInitialized is false
      (window as any).mParticle.forwarder.isInitialized = false;
      (window as any).mParticle.forwarder.launcher = {
        hashAttributes: function () {},
      };

      const result = (window as any).mParticle.forwarder.hashAttributes({
        'test-attribute': 'test-value',
      });

      expect(result).toBeNull();
    });

    it('should log an error when called before initialization', function () {
      let errorLogged = false;
      let errorMessage = null;
      window.console.error = function (message: any) {
        errorLogged = true;
        errorMessage = message;
      };

      // Ensure kit is not initialized
      (window as any).mParticle.forwarder.isInitialized = false;
      (window as any).mParticle.forwarder.launcher = null;

      (window as any).mParticle.forwarder.hashAttributes({
        'test-attribute': 'test-value',
      });

      expect(errorLogged).toBe(true);
      expect(errorMessage).toBe('Rokt Kit: Not initialized');
    });

    it('should return null when kit is initialized but launcher is missing', function () {
      // Mock isInitialized but remove launcher
      (window as any).mParticle.forwarder.isInitialized = true;
      (window as any).mParticle.forwarder.launcher = null;

      const result = (window as any).mParticle.forwarder.hashAttributes({
        'test-attribute': 'test-value',
      });

      expect(result).toBeNull();
    });

    it('should log an error when kit is initialized but launcher is missing', function () {
      let errorLogged = false;
      let errorMessage = null;
      window.console.error = function (message: any) {
        errorLogged = true;
        errorMessage = message;
      };

      (window as any).mParticle.forwarder.isInitialized = true;
      (window as any).mParticle.forwarder.launcher = null;

      (window as any).mParticle.forwarder.hashAttributes({
        'test-attribute': 'test-value',
      });

      expect(errorLogged).toBe(true);
      expect(errorMessage).toBe('Rokt Kit: Not initialized');
    });

    it('should return hashed attributes from launcher', async () => {
      await (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
        },
        reportService.cb,
        true,
        null,
        {},
      );

      const result = await (window as any).mParticle.forwarder.hashAttributes({
        'test-attribute': 'test-value',
      });

      expect(result).toEqual({
        'test-attribute-hash': 'hashed-test-value',
      });
    });
  });

  describe('#attachLauncher', () => {
    let mockMessageQueue: any[];

    beforeEach(() => {
      mockMessageQueue = [];

      // Reset forwarder state between tests
      (window as any).mParticle.forwarder.isInitialized = false;

      (window as any).Rokt = new (MockRoktForwarder as any)();
      (window as any).mParticle.Rokt = (window as any).Rokt;
      (window as any).mParticle.Rokt.attachKitCalled = false;

      // Ensure currentLauncher is undefined to trigger script appending
      (window as any).Rokt.currentLauncher = undefined;

      // Set attachKit as async to allow for await calls in the test
      // This is necessary to simiulate a race condition between the
      // core sdk and the Rokt forwarder
      (window as any).mParticle.Rokt.attachKit = async (kit: any) => {
        (window as any).mParticle.Rokt.attachKitCalled = true;
        (window as any).mParticle.Rokt.kit = kit;

        // Call queued messages
        mockMessageQueue.forEach((message) => message());
        mockMessageQueue = [];

        return Promise.resolve();
      };
      (window as any).mParticle.Rokt.filters = {
        userAttributesFilters: [],
        filterUserAttributes: function (attributes: any) {
          return attributes;
        },
        filteredUser: {
          getMPID: function () {
            return '123';
          },
        },
      };
      (window as any).mParticle.config = undefined;
      Math.random = () => 1;

      (window as any).mParticle.captureTiming = function (metricName: any) {
        (window as any).mParticle.Rokt.capturedPerformanceMetric = metricName;
      };
    });

    it('should add a performance marker when the script is appended', async () => {
      const savedRokt = (window as any).mParticle.Rokt;
      (window as any).Rokt = undefined;
      (window as any).mParticle.Rokt = {
        domain: 'apps.rokt.com',
        attachKit: async () => Promise.resolve(),
        filters: savedRokt.filters,
      };

      await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, false, null, {});

      expect((window as any).mParticle.Rokt.capturedPerformanceMetric).toBe('mp:RoktScriptAppended');
    });

    it('should create a remote launcher if the partner is not in the local launcher test group', async () => {
      await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

      expect((window as any).mParticle.Rokt.createLauncherCalled).toBe(true);
      expect((window as any).mParticle.Rokt.createLocalLauncherCalled).toBe(false);
    });

    it('should create a local launcher if the partner is in the local launcher test group', async () => {
      (window as any).mParticle.config = {
        isLocalLauncherEnabled: true,
      };

      await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

      expect((window as any).mParticle.Rokt.createLauncherCalled).toBe(false);
      expect((window as any).mParticle.Rokt.createLocalLauncherCalled).toBe(true);
    });

    it('should create a remote launcher if the partner is in the local launcher test group but the random number is below the thresholds', async () => {
      (window as any).mParticle.config = {
        isLocalLauncherEnabled: true,
      };

      Math.random = () => 0;

      await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

      expect((window as any).mParticle.Rokt.createLauncherCalled).toBe(true);
      expect((window as any).mParticle.Rokt.createLocalLauncherCalled).toBe(false);
    });

    it('should create a local launcher if the partner is in the local launcher test group but the random number is above the thresholds', async () => {
      (window as any).mParticle.config = {
        isLocalLauncherEnabled: true,
      };

      Math.random = () => 1;

      await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

      expect((window as any).mParticle.Rokt.createLauncherCalled).toBe(false);
      expect((window as any).mParticle.Rokt.createLocalLauncherCalled).toBe(true);
    });

    it('should call attachKit', async () => {
      await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

      await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

      expect((window as any).mParticle.Rokt.attachKitCalled).toBe(true);
    });

    it('logs a launcher attach failure when createLauncher rejects', async () => {
      let rejectLauncher: (err: Error) => void = () => undefined;
      (window as any).Rokt.createLauncher = function () {
        return new Promise((_resolve, reject) => {
          rejectLauncher = reject;
        });
      };
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

      try {
        await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

        const logSpy = vi
          .spyOn((window as any).mParticle.forwarder.loggingService, 'log')
          .mockImplementation(() => undefined);
        try {
          rejectLauncher(new Error('launcher unavailable'));
          await waitForCondition(() =>
            logSpy.mock.calls.some((call: any[]) => call[0]?.code === 'LAUNCHER_ATTACH_FAILED'),
          );

          expect(logSpy).toHaveBeenCalledWith(
            expect.objectContaining({
              code: 'LAUNCHER_ATTACH_FAILED',
              message: expect.stringContaining('launcher unavailable'),
            }),
          );
        } finally {
          logSpy.mockRestore();
        }
      } finally {
        consoleErrorSpy.mockRestore();
      }
    });

    it('does not log an attach failure when the launcher attached and a later step throws', async () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      let logSpy: any;

      (window as any).Rokt.createLauncher = function () {
        logSpy = vi
          .spyOn((window as any).mParticle.forwarder.loggingService, 'log')
          .mockImplementation(() => undefined);
        return Promise.resolve({
          selectPlacements: function () {},
          hashAttributes: function () {},
          use: function () {
            return Promise.resolve();
          },
          onShoppableAdsReady: function () {},
        });
      };
      (window as any).mParticle.Rokt.attachKit = () => {
        throw new Error('queued partner call blew up');
      };

      try {
        await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});
        await waitForCondition(() => consoleErrorSpy.mock.calls.length > 0);

        expect((window as any).mParticle.forwarder.isInitialized).toBe(true);
        expect((window as any).mParticle.forwarder.launcher).toBeTruthy();
        expect(logSpy).not.toHaveBeenCalledWith(
          expect.objectContaining({ code: 'LAUNCHER_ATTACH_FAILED' }),
        );
      } finally {
        logSpy?.mockRestore();
        consoleErrorSpy.mockRestore();
      }
    });

    it('should set isInitialized to true', async () => {
      await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

      await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

      expect((window as any).mParticle.forwarder.isInitialized).toBe(true);
    });

    // This test is to ensure the kit is initialized before attaching to the Rokt manager
    // so we can ensure that the Rokt Manager's message queue is processed and that
    // all the isReady() checks are properly handled in by the Rokt Manager.
    // This is to validate in case a bug that was found in the Rokt Manager's
    // queueing logic regresses.
    it('should initialize the kit before calling queued messages', async () => {
      let queuedMessageCalled = false;
      let wasKitInitializedFirst = false;

      const queuedMessage = () => {
        wasKitInitializedFirst = (window as any).mParticle.Rokt.kit && (window as any).mParticle.Rokt.kit.isInitialized;
        queuedMessageCalled = true;
      };

      mockMessageQueue.push(queuedMessage);

      await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

      expect((window as any).mParticle.forwarder.isInitialized).toBe(false);
      expect(queuedMessageCalled).toBe(false);

      await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

      expect((window as any).mParticle.forwarder.isInitialized).toBe(true);
      expect(queuedMessageCalled).toBe(true);

      expect(wasKitInitializedFirst).toBe(true);

      expect(mockMessageQueue.length).toBe(0);
    });

    it('should call createLauncher when launcher is embedded and not yet initialized', async () => {
      await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, false, null, {});

      await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

      expect((window as any).mParticle.Rokt.createLauncherCalled).toBe(true);
    });

    it('should not pass mpSessionId to createLauncher', async () => {
      (window as any).mParticle.sessionManager = {
        getSession: function () {
          return 'my-mp-session-123';
        },
      };

      await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

      expect((window as any).mParticle.Rokt.mpSessionId).toBeUndefined();
    });
  });

  describe('#selectPlacements', () => {
    beforeEach(() => {
      (window as any).Rokt = new (MockRoktForwarder as any)();
      (window as any).mParticle.Rokt = (window as any).Rokt;
      (window as any).mParticle.Rokt.attachKit = async () => {
        (window as any).mParticle.Rokt.attachKitCalled = true;
        return Promise.resolve();
      };
      mParticle.loggedEvents = [];
      mParticle.loggedForwardingRuleEvents = [];
      (window as any).mParticle.sessionManager = {
        getSession: function () {
          return 'test-mp-session-id';
        },
      };
      (window as any).mParticle.getDeviceId = function () {
        return 'test-mp-device-id';
      };
      (window as any).mParticle.Rokt.setLocalSessionAttribute = function (key: any, value: any) {
        mParticle._Store.localSessionAttributes[key] = value;
      };
      (window as any).mParticle.Rokt.getLocalSessionAttributes = function () {
        return mParticle._Store.localSessionAttributes;
      };
      (window as any).mParticle.Rokt.store = (window as any).mParticle._Store;
      (window as any).mParticle.Rokt.store.localSessionAttributes = {};
      (window as any).mParticle.forwarder.launcher = {
        selectPlacements: function (options: any) {
          (window as any).mParticle.Rokt.selectPlacementsOptions = options;
          (window as any).mParticle.Rokt.selectPlacementsCalled = true;
        },
      };
      (window as any).mParticle.forwarder.filters = {
        userAttributesFilters: [],
        filterUserAttributes: function (attributes: any) {
          return attributes;
        },
        filteredUser: {
          getMPID: function () {
            return '123';
          },
        },
      };
    });

    describe('Default initialization', () => {
      it('should call launcher.selectPlacements with all passed through options', async () => {
        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {
            test: 'test',
          },
        });

        expect((window as any).Rokt.selectPlacementsCalled).toBe(true);
        expect((window as any).Rokt.selectPlacementsOptions).toEqual({
          identifier: 'test-placement',
          attributes: {
            test: 'test',
            mparticle_session_id: 'test-mp-session-id',
            mparticle_device_id: 'test-mp-device-id',
            mpid: '123',
          },
        });
      });

      it('should send the mParticle session id current at the time of each call', async () => {
        let currentSessionId = 'first-mp-session';
        (window as any).mParticle.sessionManager = {
          getSession: function () {
            return currentSessionId;
          },
        };

        await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

        await (window as any).mParticle.forwarder.selectPlacements({ attributes: {} });

        expect((window as any).Rokt.selectPlacementsOptions.attributes.mparticle_session_id).toBe('first-mp-session');

        currentSessionId = 'second-mp-session';

        await (window as any).mParticle.forwarder.selectPlacements({ attributes: {} });

        expect((window as any).Rokt.selectPlacementsOptions.attributes.mparticle_session_id).toBe('second-mp-session');
      });

      it('should omit the mParticle session id when sessionManager is unavailable', async () => {
        delete (window as any).mParticle.sessionManager;

        await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

        await (window as any).mParticle.forwarder.selectPlacements({ attributes: {} });

        expect((window as any).Rokt.selectPlacementsOptions.attributes).not.toHaveProperty('mparticle_session_id');
      });

      // Every published core exposes getSession() and nothing else on the public facade, so this
      // is the shape that has to keep working.
      it('should read the mParticle session id from a facade exposing only getSession', async () => {
        (window as any).mParticle.sessionManager = {
          getSession: function () {
            return 'public-facade-session';
          },
        };

        await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

        await (window as any).mParticle.forwarder.selectPlacements({ attributes: {} });

        expect((window as any).Rokt.selectPlacementsOptions.attributes.mparticle_session_id).toBe(
          'public-facade-session',
        );
      });

      it('should prefer getSessionId when a future core exposes it on the facade', async () => {
        (window as any).mParticle.sessionManager = {
          getSession: function () {
            return 'legacy-accessor-session';
          },
          getSessionId: function () {
            return 'preferred-accessor-session';
          },
        };

        await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

        await (window as any).mParticle.forwarder.selectPlacements({ attributes: {} });

        expect((window as any).Rokt.selectPlacementsOptions.attributes.mparticle_session_id).toBe(
          'preferred-accessor-session',
        );
      });

      it('should omit the mParticle session id when the facade exposes neither accessor', async () => {
        (window as any).mParticle.sessionManager = {};

        await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

        await (window as any).mParticle.forwarder.selectPlacements({ attributes: {} });

        expect((window as any).Rokt.selectPlacementsOptions.attributes).not.toHaveProperty('mparticle_session_id');
      });

      it('should keep sending the same device id after the session id rotates', async () => {
        let currentSessionId = 'first-mp-session';
        (window as any).mParticle.sessionManager = {
          getSession: function () {
            return currentSessionId;
          },
        };

        await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

        await (window as any).mParticle.forwarder.selectPlacements({ attributes: {} });

        expect((window as any).Rokt.selectPlacementsOptions.attributes.mparticle_session_id).toBe('first-mp-session');
        expect((window as any).Rokt.selectPlacementsOptions.attributes.mparticle_device_id).toBe('test-mp-device-id');

        currentSessionId = 'second-mp-session';

        await (window as any).mParticle.forwarder.selectPlacements({ attributes: {} });

        expect((window as any).Rokt.selectPlacementsOptions.attributes.mparticle_session_id).toBe('second-mp-session');
        expect((window as any).Rokt.selectPlacementsOptions.attributes.mparticle_device_id).toBe('test-mp-device-id');
      });

      it('should send the device id current at the time of each call', async () => {
        let currentDeviceId = 'first-mp-device';
        (window as any).mParticle.getDeviceId = function () {
          return currentDeviceId;
        };

        await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

        await (window as any).mParticle.forwarder.selectPlacements({ attributes: {} });

        expect((window as any).Rokt.selectPlacementsOptions.attributes.mparticle_device_id).toBe('first-mp-device');

        currentDeviceId = 'second-mp-device';

        await (window as any).mParticle.forwarder.selectPlacements({ attributes: {} });

        expect((window as any).Rokt.selectPlacementsOptions.attributes.mparticle_device_id).toBe('second-mp-device');
      });

      it('should omit the device id when getDeviceId is unavailable', async () => {
        delete (window as any).mParticle.getDeviceId;

        await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

        await (window as any).mParticle.forwarder.selectPlacements({ attributes: {} });

        expect((window as any).Rokt.selectPlacementsOptions.attributes).not.toHaveProperty('mparticle_device_id');
      });

      it('should omit the device id when getDeviceId returns nothing', async () => {
        (window as any).mParticle.getDeviceId = function () {
          return undefined;
        };

        await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

        await (window as any).mParticle.forwarder.selectPlacements({ attributes: {} });

        expect((window as any).Rokt.selectPlacementsOptions.attributes).not.toHaveProperty('mparticle_device_id');
      });

      it.each([
        {
          label: 'normalised noDeviceId',
          launcherOptions: { noDeviceId: true, noFunctional: true, noTargeting: true },
        },
        { label: 'raw noDeviceId', launcherOptions: { noDeviceId: true } },
        { label: 'raw noDeviceID', launcherOptions: { noDeviceID: true } },
      ])('should omit the device id under $label', async ({ launcherOptions }) => {
        (window as any).mParticle.Rokt.launcherOptions = launcherOptions;

        await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

        await (window as any).mParticle.forwarder.selectPlacements({ attributes: {} });

        expect((window as any).Rokt.selectPlacementsCalled).toBe(true);
        expect((window as any).Rokt.selectPlacementsOptions.attributes).not.toHaveProperty('mparticle_device_id');
        expect((window as any).Rokt.selectPlacementsOptions.attributes.mparticle_session_id).toBe('test-mp-session-id');

        await waitForCondition(() => mParticle.loggedEvents.length > 0);

        expect(mParticle.loggedEvents[0].eventAttributes).not.toHaveProperty('mparticle_device_id');
        expect(mParticle.loggedEvents[0].eventAttributes.mparticle_session_id).toBe('test-mp-session-id');
      });

      const suppliedDeviceIdSources = [
        { label: 'partner attributes', partnerAttributes: { mparticle_device_id: 'supplied-device-id' } },
        { label: 'user attributes', userAttributes: { mparticle_device_id: 'supplied-device-id' } },
        { label: 'session attributes', sessionAttributes: { mparticle_device_id: 'supplied-device-id' } },
      ];

      it.each(suppliedDeviceIdSources)(
        'should drop a device id supplied through $label under noDeviceId',
        async ({ partnerAttributes = {}, userAttributes = {}, sessionAttributes = {} }) => {
          (window as any).mParticle.Rokt.launcherOptions = { noDeviceId: true };
          (window as any).mParticle._Store.localSessionAttributes = { ...sessionAttributes };

          await (window as any).mParticle.forwarder.init(
            { accountId: '123456' },
            reportService.cb,
            true,
            null,
            userAttributes,
          );

          await (window as any).mParticle.forwarder.selectPlacements({ attributes: partnerAttributes });

          expect((window as any).Rokt.selectPlacementsCalled).toBe(true);
          expect((window as any).Rokt.selectPlacementsOptions.attributes).not.toHaveProperty('mparticle_device_id');

          await waitForCondition(() => mParticle.loggedEvents.length > 0);

          expect(mParticle.loggedEvents[0].eventAttributes).not.toHaveProperty('mparticle_device_id');
        },
      );

      it.each(suppliedDeviceIdSources)(
        'should overwrite a device id supplied through $label with its own without noDeviceId',
        async ({ partnerAttributes = {}, userAttributes = {}, sessionAttributes = {} }) => {
          (window as any).mParticle._Store.localSessionAttributes = { ...sessionAttributes };

          await (window as any).mParticle.forwarder.init(
            { accountId: '123456' },
            reportService.cb,
            true,
            null,
            userAttributes,
          );

          await (window as any).mParticle.forwarder.selectPlacements({ attributes: partnerAttributes });

          expect((window as any).Rokt.selectPlacementsOptions.attributes.mparticle_device_id).toBe('test-mp-device-id');

          await waitForCondition(() => mParticle.loggedEvents.length > 0);

          expect(mParticle.loggedEvents[0].eventAttributes.mparticle_device_id).toBe('test-mp-device-id');
        },
      );

      it('should read noDeviceId on each call', async () => {
        (window as any).mParticle.Rokt.launcherOptions = {};

        await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

        await (window as any).mParticle.forwarder.selectPlacements({ attributes: {} });

        expect((window as any).Rokt.selectPlacementsOptions.attributes.mparticle_device_id).toBe('test-mp-device-id');

        (window as any).mParticle.Rokt.launcherOptions = { noDeviceId: true };

        await (window as any).mParticle.forwarder.selectPlacements({ attributes: {} });

        expect((window as any).Rokt.selectPlacementsOptions.attributes).not.toHaveProperty('mparticle_device_id');
      });

      it('should send the device id on a pre-selection call', async () => {
        await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {},
          preselect: true,
        });

        expect((window as any).Rokt.selectPlacementsOptions.preselect).toBe(true);
        expect((window as any).Rokt.selectPlacementsOptions.attributes.mparticle_device_id).toBe('test-mp-device-id');
      });

      // noDeviceId implies noTargeting, which stops pre-selection outright, even from a core that does not
      // normalise the flag.
      it.each(['noDeviceId', 'noDeviceID'])('should not send a pre-selection call under raw %s', async (flag) => {
        (window as any).mParticle.Rokt.launcherOptions = { [flag]: true };

        await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {},
          preselect: true,
        });

        expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
      });

      it.each([
        { label: 'no flag', launcherOptions: {} },
        { label: 'noTargeting alone', launcherOptions: { noTargeting: true } },
        { label: 'noFunctional alone', launcherOptions: { noFunctional: true } },
      ])('should still send the device id under $label', async ({ launcherOptions }) => {
        (window as any).mParticle.Rokt.launcherOptions = launcherOptions;

        await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

        await (window as any).mParticle.forwarder.selectPlacements({ attributes: {} });

        expect((window as any).Rokt.selectPlacementsOptions.attributes.mparticle_device_id).toBe('test-mp-device-id');
      });

      it('should collect mpid and send to launcher.selectPlacements', async () => {
        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {
            'user-attribute': 'user-attribute-value',
          },
        );

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {
            'user-attribute': 'user-attribute-value',
          },
        });

        expect((window as any).Rokt.selectPlacementsCalled).toBe(true);
        expect((window as any).Rokt.selectPlacementsOptions).toEqual({
          identifier: 'test-placement',
          attributes: {
            'user-attribute': 'user-attribute-value',
            mparticle_session_id: 'test-mp-session-id',
            mparticle_device_id: 'test-mp-device-id',
            mpid: '123',
          },
        });
      });

      it('should collect local session attributes and send to launcher.selectPlacements', async () => {
        (window as any).mParticle.Rokt.store.localSessionAttributes = {
          'custom-local-attribute': true,
          'secondary-local-attribute': true,
        };

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
            placementEventMapping: JSON.stringify([
              {
                jsmap: 'test-event-hash',
                map: 'test-event-map',
                maptype: 'EventClass.Id',
                value: 'test-mapped-flag',
              },
            ]),
          },
          reportService.cb,
          true,
        );

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {
            'test-attribute': 'test-value',
          },
        });

        expect((window as any).Rokt.selectPlacementsCalled).toBe(true);
        expect((window as any).Rokt.selectPlacementsOptions).toEqual({
          identifier: 'test-placement',
          attributes: {
            mparticle_session_id: 'test-mp-session-id',
            mparticle_device_id: 'test-mp-device-id',
            mpid: '123',
            'test-attribute': 'test-value',
            'custom-local-attribute': true,
            'secondary-local-attribute': true,
          },
        });
      });

      it('should not throw an error if getLocalSessionAttributes is not available', async () => {
        let errorLogged = false;
        const originalConsoleError = console.error;
        console.error = function (message: any) {
          if (message && message.indexOf && message.indexOf('Error getting local session attributes') !== -1) {
            errorLogged = true;
          }
          originalConsoleError.apply(console, arguments as any);
        };

        delete (window as any).mParticle.Rokt.getLocalSessionAttributes;

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
        );

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {
            'test-attribute': 'test-value',
          },
        });

        expect(errorLogged).toBe(false);

        console.error = originalConsoleError;
      });
    });

    describe('User Attributes', () => {
      it('should call launcher.selectPlacements with filtered user attributes', async () => {
        (window as any).mParticle.forwarder.filters.filterUserAttributes = function () {
          return {
            'user-attribute': 'user-attribute-value',
            'unfiltered-attribute': 'unfiltered-value',
          };
        };

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {
            'unfiltered-attribute': 'unfiltered-value',
            'filtered-attribute': 'filtered-value',
          },
        });

        expect((window as any).Rokt.selectPlacementsCalled).toBe(true);
        expect((window as any).Rokt.selectPlacementsOptions).toEqual({
          identifier: 'test-placement',
          attributes: {
            'user-attribute': 'user-attribute-value',
            'unfiltered-attribute': 'unfiltered-value',
            mparticle_session_id: 'test-mp-session-id',
            mparticle_device_id: 'test-mp-device-id',
            mpid: '123',
          },
        });
      });

      it('should filter user attributes through filterUserAttributes function before sending to selectPlacements', async () => {
        // Mocked filterUserAttributes function will return filtered attributes
        // based on the config passed in the init method and will ultimately
        // remove any attributes from the init method that are filtered.
        // Also, any initial attributes from the init call that have updated
        // durring runtime should be returned by the filterUserAttribute method.
        (window as any).mParticle.forwarder.filters.filterUserAttributes = function () {
          return {
            'user-attribute': 'user-attribute-value',
            'unfiltered-attribute': 'unfiltered-value',
            'changed-attribute': 'new-value',
          };
        };

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {
            // These should be filtered out
            'blocked-attribute': 'blocked-value',
            'initial-user-attribute': 'initial-user-attribute-value',

            // This should be updated
            'changed-attribute': 'old-value',
          },
        );

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {
            // This should pass through
            'unfiltered-attribute': 'unfiltered-value',

            // This should be filtered out
            'filtered-attribute': 'filtered-value',
          },
        });

        expect((window as any).Rokt.selectPlacementsCalled).toBe(true);
        expect((window as any).Rokt.selectPlacementsOptions).toEqual({
          identifier: 'test-placement',
          attributes: {
            'user-attribute': 'user-attribute-value',
            'unfiltered-attribute': 'unfiltered-value',
            'changed-attribute': 'new-value',
            mparticle_session_id: 'test-mp-session-id',
            mparticle_device_id: 'test-mp-device-id',
            mpid: '123',
          },
        });
      });

      it('should not send denylisted commerce attributes from the cached user attributes', async () => {
        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {
            confirmationRef: 'previous-order',
            conversionType: 'purchase',
            PaymentServiceProviderAttribute: 'cached-provider',
            totalPrice: '10.00',
            couponCode: 'SAVE10',
            shippingMethod: 'ground',
            loyaltyTier: 'gold',
          },
        );

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {
            page: 'checkout',
          },
        });

        expect((window as any).Rokt.selectPlacementsCalled).toBe(true);
        expect((window as any).Rokt.selectPlacementsOptions).toEqual({
          identifier: 'test-placement',
          attributes: {
            loyaltyTier: 'gold',
            page: 'checkout',
            mparticle_session_id: 'test-mp-session-id',
            mparticle_device_id: 'test-mp-device-id',
            mpid: '123',
          },
        });
        expect((window as any).mParticle.forwarder.userAttributes).toEqual({
          loyaltyTier: 'gold',
          page: 'checkout',
        });
      });

      it('does not fill an omitted payment type from an earlier call, in any spelling', async () => {
        await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {
          loyaltyTier: 'gold',
        });

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'payment',
          attributes: {
            payment_type: 'paypal',
            Confirmation_Ref: 'A123',
            amount: '84.10',
            cc_bin: '411111',
            transactionid: 'T1',
            email: 'shopper@example.com',
          },
        });
        expect((window as any).Rokt.selectPlacementsOptions.attributes).toMatchObject({
          payment_type: 'paypal',
          Confirmation_Ref: 'A123',
        });

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'confirmation',
          attributes: { confirmationref: 'B456', amount: '31.00' },
        });

        expect((window as any).Rokt.selectPlacementsOptions).toEqual({
          identifier: 'confirmation',
          attributes: {
            loyaltyTier: 'gold',
            email: 'shopper@example.com',
            confirmationref: 'B456',
            amount: '31.00',
            mparticle_session_id: 'test-mp-session-id',
            mparticle_device_id: 'test-mp-device-id',
            mpid: '123',
          },
        });
        expect((window as any).mParticle.forwarder.userAttributes).toEqual({
          loyaltyTier: 'gold',
          email: 'shopper@example.com',
        });
      });

      it('does not fill an omitted payment type that the attribute mapping renamed, from the cache or the profile', async () => {
        const placementAttributesMapping = JSON.stringify([
          { jsmap: null, map: 'payment_type', maptype: 'UserAttributeClass.Name', value: 'tender' },
          { jsmap: null, map: 'tier', maptype: 'UserAttributeClass.Name', value: 'loyaltyTier' },
        ]);
        await (window as any).mParticle.forwarder.init(
          { accountId: '123456', placementAttributesMapping },
          reportService.cb,
          true,
          null,
          { Tender: 'card', loyaltyTier: 'gold' },
        );

        // Core sends the mapped names: payment_type arrives as tender.
        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'payment',
          attributes: { tender: 'paypal' },
        });
        expect((window as any).Rokt.selectPlacementsOptions.attributes.tender).toBe('paypal');

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'confirmation',
          attributes: { confirmationref: 'B456' },
        });

        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual({
          loyaltyTier: 'gold',
          confirmationref: 'B456',
          mparticle_session_id: 'test-mp-session-id',
          mparticle_device_id: 'test-mp-device-id',
          mpid: '123',
        });
        expect((window as any).mParticle.forwarder.userAttributes).toEqual({ loyaltyTier: 'gold' });
      });

      it('keeps an alias a later mapping row replaced as an ordinary attribute, as core sends it', async () => {
        const placementAttributesMapping = JSON.stringify([
          { jsmap: null, map: 'payment_type', maptype: 'UserAttributeClass.Name', value: 'tender' },
          { jsmap: null, map: 'payment_type', maptype: 'UserAttributeClass.Name', value: 'pmt' },
        ]);
        await (window as any).mParticle.forwarder.init(
          { accountId: '123456', placementAttributesMapping },
          reportService.cb,
          true,
          null,
          { tender: 'gift-card-holder', loyaltyTier: 'gold' },
        );
        expect((window as any).mParticle.forwarder.userAttributes).toEqual({
          tender: 'gift-card-holder',
          loyaltyTier: 'gold',
        });

        // Core maps payment_type by the last row only, so it arrives as pmt.
        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'payment',
          attributes: { pmt: 'paypal' },
        });
        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'confirmation',
          attributes: { confirmationref: 'B456' },
        });

        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual({
          tender: 'gift-card-holder',
          loyaltyTier: 'gold',
          confirmationref: 'B456',
          mparticle_session_id: 'test-mp-session-id',
          mparticle_device_id: 'test-mp-device-id',
          mpid: '123',
        });
      });

      it('does not fill an omitted payment type from the user profile', async () => {
        await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {
          'Payment-Type': 'paypal',
          rawpaymenttype: 'PayPal',
          order_id: 'A123',
          total_price: '84.10',
          loyaltyTier: 'gold',
        });

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'confirmation',
          attributes: { confirmationref: 'B456' },
        });

        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual({
          loyaltyTier: 'gold',
          confirmationref: 'B456',
          mparticle_session_id: 'test-mp-session-id',
          mparticle_device_id: 'test-mp-device-id',
          mpid: '123',
        });
      });

      it('should allow explicit commerce attributes for the current call without caching them', async () => {
        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {
            loyaltyTier: 'gold',
          },
        );

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {
            confirmationRef: 'current-order',
            conversionType: 'purchase',
            paymentServiceProviderAttribute: 'current-provider',
            totalPrice: '10.00',
            couponCode: 'SAVE10',
            shippingMethod: 'ground',
            page: 'checkout',
          },
        });

        expect((window as any).Rokt.selectPlacementsCalled).toBe(true);
        expect((window as any).Rokt.selectPlacementsOptions).toEqual({
          identifier: 'test-placement',
          attributes: {
            loyaltyTier: 'gold',
            confirmationRef: 'current-order',
            conversionType: 'purchase',
            paymentServiceProviderAttribute: 'current-provider',
            totalPrice: '10.00',
            couponCode: 'SAVE10',
            shippingMethod: 'ground',
            page: 'checkout',
            mparticle_session_id: 'test-mp-session-id',
            mparticle_device_id: 'test-mp-device-id',
            mpid: '123',
          },
        });
        expect((window as any).mParticle.forwarder.userAttributes).toEqual({
          loyaltyTier: 'gold',
          page: 'checkout',
        });
      });

      it('should forward active_time_on_site_ms on the current call without caching it', async () => {
        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {
            loyaltyTier: 'gold',
          },
        );

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {
            active_time_on_site_ms: 12345,
            page: 'checkout',
          },
        });

        expect((window as any).Rokt.selectPlacementsCalled).toBe(true);
        expect((window as any).Rokt.selectPlacementsOptions).toEqual({
          identifier: 'test-placement',
          attributes: {
            loyaltyTier: 'gold',
            active_time_on_site_ms: 12345,
            page: 'checkout',
            mparticle_session_id: 'test-mp-session-id',
            mparticle_device_id: 'test-mp-device-id',
            mpid: '123',
          },
        });
        expect((window as any).mParticle.forwarder.userAttributes).toEqual({
          loyaltyTier: 'gold',
          page: 'checkout',
        });
      });

      it('should not re-send a stale cached active_time_on_site_ms on a later call', async () => {
        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {
            active_time_on_site_ms: 12345,
          },
        });

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {
            active_time_on_site_ms: 67890,
          },
        });

        expect((window as any).Rokt.selectPlacementsOptions).toEqual({
          identifier: 'test-placement',
          attributes: {
            active_time_on_site_ms: 67890,
            mparticle_session_id: 'test-mp-session-id',
            mparticle_device_id: 'test-mp-device-id',
            mpid: '123',
          },
        });
        expect((window as any).mParticle.forwarder.userAttributes).toEqual({});
      });

      it("should not send an earlier session's total_time_on_site_ms on a call core sends none with", async () => {
        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {
            total_time_on_site_ms: 1800000,
            page: 'checkout',
          },
        });

        // Core sends no total while no session is running, as after a session times out.
        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {
            page: 'confirmation',
          },
        });

        expect((window as any).Rokt.selectPlacementsOptions).toEqual({
          identifier: 'test-placement',
          attributes: {
            page: 'confirmation',
            mparticle_session_id: 'test-mp-session-id',
            mparticle_device_id: 'test-mp-device-id',
            mpid: '123',
          },
        });
        expect((window as any).mParticle.forwarder.userAttributes).toEqual({ page: 'confirmation' });
      });

      it.each([
        {
          source: 'the attributes the kit starts with',
          carry: async (attributes: Record<string, unknown>) => {
            await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, attributes);
          },
        },
        {
          source: 'setUserAttribute',
          carry: async (attributes: Record<string, unknown>) => {
            Object.keys(attributes).forEach((key) => {
              (window as any).mParticle.forwarder.setUserAttribute(key, attributes[key]);
            });
          },
        },
        ...['onUserIdentified', 'onIdentifyComplete', 'onLoginComplete', 'onLogoutComplete', 'onModifyComplete'].map((callback) => ({
          source: callback,
          carry: async (attributes: Record<string, unknown>) => {
            (window as any).mParticle.forwarder[callback](
              {
                getMPID: () => '123',
                getUserIdentities: () => ({ userIdentities: {} }),
                getAllUserAttributes: () => attributes,
              },
              { userIdentities: {} },
            );
          },
        })),
      ])('should not carry total_time_on_site_ms from $source into a later call', async ({ carry }) => {
        await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

        await carry({ total_time_on_site_ms: 1800000, favoriteStore: 'test-store' });
        await (window as any).mParticle.forwarder.selectPlacements({ identifier: 'test-placement', attributes: {} });

        const sent = (window as any).Rokt.selectPlacementsOptions.attributes;
        expect(sent.favoriteStore).toBe('test-store');
        expect(sent).not.toHaveProperty('total_time_on_site_ms');
        expect((window as any).mParticle.forwarder.userAttributes).not.toHaveProperty('total_time_on_site_ms');
      });

      it('should not cache denylisted commerce attributes set through setUserAttribute', async () => {
        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        (window as any).mParticle.forwarder.setUserAttribute('paymentServiceProviderAttribute', 'cached-provider');
        (window as any).mParticle.forwarder.setUserAttribute('favoriteStore', 'test-store');

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {},
        });

        expect((window as any).Rokt.selectPlacementsCalled).toBe(true);
        expect((window as any).Rokt.selectPlacementsOptions).toEqual({
          identifier: 'test-placement',
          attributes: {
            favoriteStore: 'test-store',
            mparticle_session_id: 'test-mp-session-id',
            mparticle_device_id: 'test-mp-device-id',
            mpid: '123',
          },
        });
        expect((window as any).mParticle.forwarder.userAttributes).toEqual({
          favoriteStore: 'test-store',
        });
      });
    });

    describe('a call missing an option', () => {
      const diagnostic = (reason: string) =>
        expect.objectContaining({ message: `Rokt Kit: preselect missed [reason=${reason}]` });

      beforeEach(async () => {
        await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {
          favoriteStore: 'test-store',
        });
      });

      it('goes out with the kit\'s own attributes when the call has no options', async () => {
        await (window as any).mParticle.forwarder.selectPlacements(undefined);

        expect((window as any).Rokt.selectPlacementsOptions).toEqual({
          attributes: {
            favoriteStore: 'test-store',
            mparticle_session_id: 'test-mp-session-id',
            mparticle_device_id: 'test-mp-device-id',
            mpid: '123',
          },
        });
      });

      it('goes out with the saved attributes when the call has no attributes', async () => {
        await (window as any).mParticle.forwarder.selectPlacements({ identifier: 'test-placement' });

        expect((window as any).Rokt.selectPlacementsOptions).toEqual({
          identifier: 'test-placement',
          attributes: {
            favoriteStore: 'test-store',
            mparticle_session_id: 'test-mp-session-id',
            mparticle_device_id: 'test-mp-device-id',
            mpid: '123',
          },
        });
      });

      it('drops a call whose bound-user option is not an object, as a logged-in drop', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');

        const selection = await kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { test: 'test' },
          preselectBoundUser: 'shopper',
        });

        expect(selection).toBeUndefined();
        expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
        expect(logSpy).toHaveBeenCalledWith(diagnostic('logged_in_dropped'));
        logSpy.mockRestore();
      });

      it('drops a call whose bound user has no id', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');

        const selection = await kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { test: 'test' },
          preselectBoundUser: { requireLogin: false },
        });

        expect(selection).toBeUndefined();
        expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
        expect(logSpy).toHaveBeenCalledWith(diagnostic('user_changed_dropped'));
        logSpy.mockRestore();
      });
    });

    describe('a user identified while the call waits', () => {
      const makeUser = (
        mpid: string,
        userIdentities: Record<string, string> = {},
        attributes: Record<string, unknown> = {},
      ) => ({
        getMPID: () => mpid,
        getUserIdentities: () => ({ userIdentities }),
        getAllUserAttributes: () => attributes,
      });

      let coreUser: { mpid: string; loggedIn: boolean; identities?: Record<string, string> };
      let originalGetCurrentUser: unknown;
      let finishSearch: () => void;

      const identify = (
        mpid: string,
        loggedIn: boolean,
        userIdentities: Record<string, string> = {},
        attributes: Record<string, unknown> = {},
      ) => {
        coreUser = { mpid, loggedIn, identities: userIdentities };
        (window as any).mParticle.forwarder.onUserIdentified(makeUser(mpid, userIdentities, attributes));
      };

      const modify = (
        mpid: string,
        userIdentities: Record<string, string> = {},
        attributes: Record<string, unknown> = {},
        keepsLogin = false,
      ) => {
        coreUser = { mpid, loggedIn: keepsLogin && coreUser.loggedIn, identities: userIdentities };
        const user = makeUser(mpid, userIdentities, attributes);
        (window as any).mParticle.forwarder.onModifyComplete(user, { userIdentities });
        (window as any).mParticle.forwarder.onUserIdentified(user);
        (window as any).mParticle.forwarder.onIdentityComplete(false);
      };

      const logout = (
        mpid: string,
        userIdentities: Record<string, string> = {},
        attributes: Record<string, unknown> = {},
      ) => {
        coreUser = { mpid, loggedIn: false, identities: userIdentities };
        const user = makeUser(mpid, userIdentities, attributes);
        (window as any).mParticle.forwarder.onLogoutComplete(user, { userIdentities });
        (window as any).mParticle.forwarder.onUserIdentified(user);
      };

      const callForA = () =>
        (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: { email: 'a@example.com', firstname: 'call-for-A' },
        });

      beforeEach(async () => {
        await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {
          tier: 'gold-A',
        });
        coreUser = { mpid: 'A', loggedIn: true, identities: { email: 'a@example.com', customerid: 'cust-A' } };
        originalGetCurrentUser = (window as any).mParticle.Identity.getCurrentUser;
        (window as any).mParticle.Identity.getCurrentUser = () =>
          coreUser.mpid
            ? {
                getMPID: () => coreUser.mpid,
                isLoggedIn: () => coreUser.loggedIn,
                getUserIdentities: () => ({ userIdentities: coreUser.identities || {} }),
              }
            : null;
        (window as any).mParticle.forwarder.filters.filteredUser = makeUser(
          'A',
          { email: 'a@example.com', customerid: 'cust-A' },
          { tier: 'gold-A' },
        );
        (window as any).mParticle.forwarder._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
          finishSearch = resolve;
        });
      });

      afterEach(() => {
        (window as any).mParticle.Identity.getCurrentUser = originalGetCurrentUser;
        (window as any).mParticle.forwarder._workspaceSearchInFlightPromise = null;
        (window as any).mParticle.forwarder.userIdentifiedInWorkspace = false;
        (window as any).mParticle.forwarder.userAttributes = {};
      });

      it("drops the call when another logged-in user is identified during the search, and keeps that user's cache", async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        const selection = callForA();
        identify('B', true, { email: 'b@example.com', customerid: 'cust-B' }, { tier: 'gold-B' });
        kit.userIdentifiedInWorkspace = true;
        finishSearch();

        expect(await selection).toBeUndefined();
        expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
        expect((window as any).mParticle.loggedEvents).toEqual([]);
        expect(kit.userAttributes).toEqual({ tier: 'gold-B' });
        expect(logSpy).toHaveBeenCalledWith(expect.objectContaining({ code: 'SELECT_PLACEMENTS_USER_CHANGED' }));
        logSpy.mockRestore();
      });

      it("drops a logged-in shopper's pre-selection call when another user is identified mid-search", async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
        const selection = kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { email: 'a@example.com' },
          preselect: true,
        });
        identify('B', true, { email: 'b@example.com', customerid: 'cust-B' }, { tier: 'gold-B' });
        finishSearch();

        expect(await selection).toBeUndefined();
        expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
        expect(logSpy).toHaveBeenCalledWith(
          expect.objectContaining({ message: 'Rokt Kit: preselect missed [reason=logged_in_dropped]' }),
        );
        logSpy.mockRestore();
      });

      it('drops a pre-selection call for a guest when another user is identified during the search', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
        coreUser = { ...coreUser, loggedIn: false };
        const selection = kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { email: 'a@example.com' },
          preselect: true,
        });
        identify('B', false, { email: 'b@example.com' });
        finishSearch();

        expect(await selection).toBeUndefined();
        expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
        expect(logSpy).toHaveBeenCalledWith(
          expect.objectContaining({ message: 'Rokt Kit: preselect missed [reason=user_changed_dropped]' }),
        );
        logSpy.mockRestore();
      });

      it('drops a call with no attributes when another user is identified during the search', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        const selection = kit.selectPlacements({ identifier: 'test-placement' });
        identify('B', true, { email: 'b@example.com', customerid: 'cust-B' });
        finishSearch();

        expect(await selection).toBeUndefined();
        expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
        expect(logSpy).toHaveBeenCalledWith(expect.objectContaining({ code: 'SELECT_PLACEMENTS_USER_CHANGED' }));
        logSpy.mockRestore();
      });

      // Core identifies with a passed email that differs from the current user's; here that identify lands during the wait.
      it('sends the call for the new user when that user holds the email the call carries', async () => {
        const kit = (window as any).mParticle.forwarder;
        const selection = kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { email: 'b@example.com', firstname: 'checkout' },
        });
        identify('B', true, { email: 'b@example.com', customerid: 'cust-B' }, { tier: 'gold-B' });
        // The previous user's search answers last and sets the kit's one flag.
        kit.userIdentifiedInWorkspace = true;
        finishSearch();
        await selection;

        const attributes = (window as any).Rokt.selectPlacementsOptions.attributes;
        expect(attributes).toEqual(
          expect.objectContaining({
            mpid: 'B',
            email: 'b@example.com',
            customerid: 'cust-B',
            tier: 'gold-B',
            firstname: 'checkout',
          }),
        );
        expect(attributes).not.toHaveProperty('userIdentifiedInWorkspace');
        expect(JSON.stringify(attributes)).not.toMatch(/a@example\.com|cust-A|gold-A/);
        await waitForCondition(() => (window as any).mParticle.loggedEvents.length > 0);
        expect((window as any).mParticle.loggedEvents[0].eventAttributes).toEqual(
          expect.objectContaining({ mpid: 'B', email: 'b@example.com' }),
        );
      });

      it('sends the call for the new user when that user holds the hashed email the call carries', async () => {
        const kit = (window as any).mParticle.forwarder;
        kit._mappedEmailSha256Key = 'other';
        const selection = kit.selectPlacements({ identifier: 'test-placement', attributes: { emailsha256: 'sha256-B' } });
        identify('B', true, { other: 'sha256-B', customerid: 'cust-B' });
        finishSearch();
        await selection;

        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual(
          expect.objectContaining({ mpid: 'B', emailsha256: 'sha256-B', customerid: 'cust-B' }),
        );
      });

      it('allows matching raw email when hashedEmailUserIdentityType is unset and strips the unverified emailsha256', async () => {
        const kit = (window as any).mParticle.forwarder;
        kit._mappedEmailSha256Key = undefined;
        const selection = kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { email: 'b@example.com', emailsha256: 'sha256-A' },
        });
        identify('B', true, { email: 'b@example.com', customerid: 'cust-B' });
        finishSearch();
        await selection;

        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual(
          expect.objectContaining({ mpid: 'B', email: 'b@example.com', customerid: 'cust-B' }),
        );
        expect((window as any).Rokt.selectPlacementsOptions.attributes).not.toHaveProperty('emailsha256');
        expect(kit.userAttributes).not.toHaveProperty('emailsha256');
      });

      it('allows matching raw email when hashedEmailUserIdentityType is unset and strips the unverified emailsha256 even when cached by a prior call', async () => {
        const kit = (window as any).mParticle.forwarder;
        kit._mappedEmailSha256Key = undefined;
        kit.userAttributes = { emailsha256: 'sha256-stale-cache', tier: 'gold' };
        const selection = kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { email: 'b@example.com', emailsha256: 'sha256-A' },
        });
        identify('B', true, { email: 'b@example.com', customerid: 'cust-B' }, { emailsha256: 'sha256-stale-cache' });
        finishSearch();
        await selection;

        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual(
          expect.objectContaining({ mpid: 'B', email: 'b@example.com', customerid: 'cust-B' }),
        );
        expect((window as any).Rokt.selectPlacementsOptions.attributes).not.toHaveProperty('emailsha256');
        expect(kit.userAttributes).not.toHaveProperty('emailsha256');
      });

      it('allows hash-only waiting call on first start-up identify with customerid when hashedEmailUserIdentityType is unset and strips emailsha256 even if cached', async () => {
        const kit = (window as any).mParticle.forwarder;
        const originalGetInstance = (window as any).mParticle.getInstance;
        kit._mappedEmailSha256Key = undefined;
        coreUser = { mpid: '', loggedIn: false, identities: {} };
        kit._identityCallCount = 0;
        kit._lastNonModifyCallCount = 0;
        kit._lastIdentifyCallCount = 0;
        kit._lastObservedIdentityCallCount = 0;
        kit._lastSeenLoggedIn = false;
        const startupStore = { identityCallInFlight: true, identityCallFailed: false, isInitialized: false };
        (window as any).mParticle.getInstance = () => ({ _Store: startupStore });
        try {
          kit.userAttributes = { emailsha256: 'sha256-prior-cache' };
          const selection = kit.selectPlacements({
            identifier: 'test-placement',
            attributes: { emailsha256: 'sha256-first', firstname: 'first-visit' },
          });
          coreUser = { mpid: 'startup-mpid', loggedIn: true, identities: { customerid: 'cust-1' } };
          const user = makeUser('startup-mpid', { customerid: 'cust-1' }, { emailsha256: 'sha256-prior-cache' });
          kit.onIdentifyComplete(user, { userIdentities: { customerid: 'cust-1' } });
          kit.onUserIdentified(user);
          finishSearch();
          await selection;

          expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual(
            expect.objectContaining({ mpid: 'startup-mpid', customerid: 'cust-1', firstname: 'first-visit' }),
          );
          expect((window as any).Rokt.selectPlacementsOptions.attributes).not.toHaveProperty('emailsha256');
          expect(kit.userAttributes).not.toHaveProperty('emailsha256');
        } finally {
          (window as any).mParticle.getInstance = originalGetInstance;
        }
      });

      it('drops a waiting guest call after startup failed without an MPID when a later customer-ID-only identify selects a signed-in profile', async () => {
        const kit = (window as any).mParticle.forwarder;
        const originalGetInstance = (window as any).mParticle.getInstance;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        coreUser = { mpid: '', loggedIn: false, identities: {} };
        kit._identityCallCount = 0;
        kit._lastNonModifyCallCount = 0;
        kit._lastIdentifyCallCount = 0;
        kit._lastObservedIdentityCallCount = 0;
        kit._lastSeenLoggedIn = false;
        const failedStartupStore = { identityCallInFlight: false, identityCallFailed: true, isInitialized: false };
        (window as any).mParticle.getInstance = () => ({ _Store: failedStartupStore });
        try {
          kit.onIdentityComplete(false);
          const selection = kit.selectPlacements({
            identifier: 'test-placement',
            attributes: { email: 'guest@example.com', firstname: 'guest' },
          });
          coreUser = { mpid: 'signed-in-mpid', loggedIn: true, identities: { customerid: 'cust-B' } };
          const user = makeUser('signed-in-mpid', { customerid: 'cust-B' });
          kit.onIdentifyComplete(user, { userIdentities: { customerid: 'cust-B' } });
          kit.onUserIdentified(user);
          finishSearch();

          expect(await selection).toBeUndefined();
          expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
          expect(logSpy).toHaveBeenCalledWith(expect.objectContaining({ code: 'SELECT_PLACEMENTS_USER_CHANGED' }));
        } finally {
          (window as any).mParticle.getInstance = originalGetInstance;
          logSpy.mockRestore();
        }
      });

      it('preserves the replacement shopper cached emailsha256 when a waiting call passes with matching raw email and no hash', async () => {
        const kit = (window as any).mParticle.forwarder;
        kit._mappedEmailSha256Key = undefined;
        const selection = kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { email: 'b@example.com' },
        });
        identify('B', true, { email: 'b@example.com', customerid: 'cust-B' }, { emailsha256: 'sha256-B-cached' });
        finishSearch();
        await selection;

        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual(
          expect.objectContaining({
            mpid: 'B',
            email: 'b@example.com',
            customerid: 'cust-B',
            emailsha256: 'sha256-B-cached',
          }),
        );
        expect(kit.userAttributes).toEqual(expect.objectContaining({ emailsha256: 'sha256-B-cached' }));
      });

      it('drops a raw-email waiting call started without an MPID when an anonymous replacement holds an unmatched mapped hash', async () => {
        const kit = (window as any).mParticle.forwarder;
        kit._mappedEmailSha256Key = 'other';
        coreUser = { mpid: '', loggedIn: false, identities: {} };
        const selection = kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { email: 'guest-a@example.com', firstname: 'guest-a' },
        });
        identify('B', false, { other: 'sha256-shopper-B' });
        finishSearch();

        expect(await selection).toBeUndefined();
        expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
      });

      it('allows matching raw email when hashedEmailUserIdentityType is Unassigned and strips the unverified emailsha256', async () => {
        const kit = (window as any).mParticle.forwarder;
        await kit.init(
          { accountId: '123456', hashedEmailUserIdentityType: 'Unassigned' },
          reportService.cb,
          true,
          null,
          {},
        );
        expect(kit._mappedEmailSha256Key).toBeUndefined();
        kit.filters.filteredUser = makeUser(
          'A',
          { email: 'a@example.com', customerid: 'cust-A' },
          { tier: 'gold-A' },
        );
        kit._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
          finishSearch = resolve;
        });
        const selection = kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { email: 'b@example.com', emailsha256: 'sha256-A' },
        });
        identify('B', true, { email: 'b@example.com', customerid: 'cust-B' });
        finishSearch();
        await selection;

        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual(
          expect.objectContaining({ mpid: 'B', email: 'b@example.com', customerid: 'cust-B' }),
        );
        expect((window as any).Rokt.selectPlacementsOptions.attributes).not.toHaveProperty('emailsha256');
        expect(kit.userAttributes).not.toHaveProperty('emailsha256');
      });

      it('drops a raw-email waiting call started without an MPID when a customer-ID-only login completes', async () => {
        const kit = (window as any).mParticle.forwarder;
        coreUser = { mpid: '', loggedIn: false, identities: {} };
        const selection = kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { email: 'guest@example.com', firstname: 'guest' },
        });
        identify('B', true, { customerid: 'cust-B' });
        finishSearch();

        expect(await selection).toBeUndefined();
        expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
      });

      it('drops a mapped hashed-email waiting call started without an MPID when a customer-ID-only login completes', async () => {
        const kit = (window as any).mParticle.forwarder;
        kit._mappedEmailSha256Key = 'other';
        coreUser = { mpid: '', loggedIn: false, identities: {} };
        const selection = kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { emailsha256: 'sha256-guest', firstname: 'guest' },
        });
        identify('B', true, { customerid: 'cust-B' });
        finishSearch();

        expect(await selection).toBeUndefined();
        expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
      });

      it('allows a waiting call started without an MPID when a signed-in replacement matches its carried raw and hashed email', async () => {
        const kit = (window as any).mParticle.forwarder;
        kit._mappedEmailSha256Key = 'other';
        coreUser = { mpid: '', loggedIn: false, identities: {} };
        const selection = kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { email: 'b@example.com', emailsha256: 'sha256-B', firstname: 'signed-in' },
        });
        identify('B', true, { email: 'b@example.com', other: 'sha256-B', customerid: 'cust-B' });
        finishSearch();
        await selection;

        expect((window as any).Rokt.selectPlacementsCalled).toBe(true);
        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual(
          expect.objectContaining({
            mpid: 'B',
            email: 'b@example.com',
            emailsha256: 'sha256-B',
            customerid: 'cust-B',
          }),
        );
      });

      it('drops a hash-only waiting call on user change when hashedEmailUserIdentityType is unset', async () => {
        const kit = (window as any).mParticle.forwarder;
        kit._mappedEmailSha256Key = undefined;
        coreUser = { mpid: 'anon', loggedIn: false, identities: {} };
        const selection = kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { emailsha256: 'sha256-A' },
        });
        identify('B', true, { email: 'b@example.com', customerid: 'cust-B' });
        finishSearch();

        expect(await selection).toBeUndefined();
        expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
      });

      it('drops a waiting call when canonical emailsha256 and the mapped alias conflict', async () => {
        const kit = (window as any).mParticle.forwarder;
        kit._mappedEmailSha256Key = 'other';
        const selection = kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { emailsha256: 'sha256-B', other: 'sha256-A' },
        });
        identify('B', true, { other: 'sha256-B', customerid: 'cust-B' });
        finishSearch();

        expect(await selection).toBeUndefined();
        expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
      });

      it('drops a logged-in waiting call after an in-flight logout even when the email survives logout', async () => {
        const kit = (window as any).mParticle.forwarder;
        const originalGetInstance = (window as any).mParticle.getInstance;
        const inFlightStore = { identityCallInFlight: true };
        (window as any).mParticle.getInstance = () => ({ _Store: inFlightStore });
        try {
          const selection = kit.selectPlacements({
            identifier: 'test-placement',
            attributes: { email: 'a@example.com', firstname: 'call-for-A' },
          });
          logout('A', { email: 'a@example.com' });
          finishSearch();

          expect(await selection).toBeUndefined();
          expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
        } finally {
          (window as any).mParticle.getInstance = originalGetInstance;
        }
      });

      it('drops an identified shopper call without email when an in-flight identity request switches users', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        const originalGetInstance = (window as any).mParticle.getInstance;
        const inFlightStore = { identityCallInFlight: true };
        (window as any).mParticle.getInstance = () => ({ _Store: inFlightStore });
        try {
          const selection = kit.selectPlacements({
            identifier: 'test-placement',
            attributes: { firstname: 'call-for-A' },
          });
          identify('B', true, { email: 'b@example.com', customerid: 'cust-B' }, { tier: 'gold-B' });
          finishSearch();

          expect(await selection).toBeUndefined();
          expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
          expect(logSpy).toHaveBeenCalledWith(expect.objectContaining({ code: 'SELECT_PLACEMENTS_USER_CHANGED' }));
        } finally {
          (window as any).mParticle.getInstance = originalGetInstance;
          logSpy.mockRestore();
        }
      });

      it('allows an identified shopper call carrying the replacement email during an in-flight identity switch', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        const originalGetInstance = (window as any).mParticle.getInstance;
        const inFlightStore = { identityCallInFlight: true };
        (window as any).mParticle.getInstance = () => ({ _Store: inFlightStore });
        try {
          const selection = kit.selectPlacements({
            identifier: 'test-placement',
            attributes: { email: 'b@example.com', firstname: 'call-for-B' },
          });
          identify('B', true, { email: 'b@example.com', customerid: 'cust-B' }, { tier: 'gold-B' });
          kit.userIdentifiedInWorkspace = true;
          finishSearch();
          await selection;

          expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual(
            expect.objectContaining({
              mpid: 'B',
              email: 'b@example.com',
              customerid: 'cust-B',
              tier: 'gold-B',
              firstname: 'call-for-B',
            }),
          );
          expect((window as any).Rokt.selectPlacementsOptions.attributes).not.toHaveProperty('userIdentifiedInWorkspace');
          expect(logSpy).not.toHaveBeenCalledWith(expect.objectContaining({ code: 'SELECT_PLACEMENTS_USER_CHANGED' }));
        } finally {
          (window as any).mParticle.getInstance = originalGetInstance;
          logSpy.mockRestore();
        }
      });

      it('drops the call of a profile that holds an email but is not logged in when another user replaces it', async () => {
        coreUser = { mpid: 'A', loggedIn: false, identities: { email: 'a@example.com' } };
        const selection = callForA();
        identify('C', false, { email: 'c@example.com' });
        finishSearch();

        expect(await selection).toBeUndefined();
        expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
        expect((window as any).mParticle.loggedEvents).toEqual([]);
        expect((window as any).mParticle.forwarder.userAttributes).toEqual({});
      });

      it('drops the call of a user with identities that carries no email when another user replaces it', async () => {
        coreUser = { mpid: 'A', loggedIn: false, identities: { customerid: 'cust-A' } };
        const selection = (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: { firstname: 'call-for-A' },
        });
        identify('C', true, { customerid: 'cust-C' });
        finishSearch();

        expect(await selection).toBeUndefined();
        expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
      });

      it('drops the call on a logout that keeps the email, under the same MPID or a new one', async () => {
        const sameMpid = callForA();
        coreUser = { mpid: 'A', loggedIn: false, identities: { email: 'a@example.com' } };
        finishSearch();
        expect(await sameMpid).toBeUndefined();

        coreUser = { mpid: 'A', loggedIn: true, identities: { email: 'a@example.com' } };
        (window as any).mParticle.forwarder._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
          finishSearch = resolve;
        });
        const newMpid = callForA();
        identify('logged-out', false, { email: 'a@example.com' });
        finishSearch();
        expect(await newMpid).toBeUndefined();
        expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
      });

      it('drops the call when the new user holds one email form it carries but not the other', async () => {
        const kit = (window as any).mParticle.forwarder;
        kit._mappedEmailSha256Key = 'other';
        const plainMatches = kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { email: 'b@example.com', emailsha256: 'sha256-A' },
        });
        identify('B', true, { email: 'b@example.com', other: 'sha256-B' });
        finishSearch();
        expect(await plainMatches).toBeUndefined();

        coreUser = { mpid: 'A', loggedIn: true, identities: { email: 'a@example.com', other: 'sha256-A' } };
        kit._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
          finishSearch = resolve;
        });
        const hashMatches = kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { email: 'a@example.com', emailsha256: 'sha256-B' },
        });
        identify('B', true, { email: 'b@example.com', other: 'sha256-B' });
        finishSearch();
        expect(await hashMatches).toBeUndefined();

        coreUser = { mpid: 'A', loggedIn: true, identities: { email: 'a@example.com', other: 'sha256-A' } };
        kit._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
          finishSearch = resolve;
        });
        const hashNotHeld = kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { email: 'b@example.com', emailsha256: 'sha256-A' },
        });
        identify('B', true, { email: 'b@example.com' });
        finishSearch();
        expect(await hashNotHeld).toBeUndefined();
        expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
      });

      it('drops the call when its logged-in user logs out during the search', async () => {
        const selection = callForA();
        identify('anonymous', false);
        finishSearch();

        expect(await selection).toBeUndefined();
        expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
        expect((window as any).mParticle.loggedEvents).toEqual([]);
      });

      it('drops the call when its user is logged out under the same MPID during the search', async () => {
        const selection = callForA();
        coreUser = { mpid: 'A', loggedIn: false };
        finishSearch();

        expect(await selection).toBeUndefined();
        expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
      });

      // A modify keeps the MPID, but its response carries no login flag, so core sets isLoggedIn to false and calls
      // onModifyComplete followed by onUserIdentified with the same user.
      it('sends the call when a modify keeps the MPID but clears the login flag during the search', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        const selection = callForA();
        modify('A', { email: 'a@example.com', customerid: 'cust-A' }, { tier: 'gold-A' });
        kit.userIdentifiedInWorkspace = true;
        finishSearch();
        await selection;

        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual(
          expect.objectContaining({
            mpid: 'A',
            email: 'a@example.com',
            customerid: 'cust-A',
            tier: 'gold-A',
            firstname: 'call-for-A',
            userIdentifiedInWorkspace: true,
          }),
        );
        expect(logSpy).not.toHaveBeenCalledWith(expect.objectContaining({ code: 'SELECT_PLACEMENTS_USER_CHANGED' }));
        logSpy.mockRestore();
      });

      it('drops the call when a modify is followed by a same-MPID logout during the search', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        const selection = callForA();
        modify('A', { email: 'a@example.com', customerid: 'cust-A' }, { tier: 'gold-A' });
        logout('A', { email: 'a@example.com' }, { tier: 'gold-A' });
        finishSearch();

        expect(await selection).toBeUndefined();
        expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
        expect(logSpy).toHaveBeenCalledWith(expect.objectContaining({ code: 'SELECT_PLACEMENTS_USER_CHANGED' }));
        logSpy.mockRestore();
      });

      it('drops the call when a same-MPID logout is followed by a modify during the search', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        const selection = callForA();
        logout('A', { email: 'a@example.com' }, { tier: 'gold-A' });
        modify('A', { email: 'a@example.com', customerid: 'cust-A' }, { tier: 'gold-A' });
        finishSearch();

        expect(await selection).toBeUndefined();
        expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
        expect(logSpy).toHaveBeenCalledWith(expect.objectContaining({ code: 'SELECT_PLACEMENTS_USER_CHANGED' }));
        logSpy.mockRestore();
      });

      // A modify after which core still reports the user logged in. A failed identity call clears the flag with no kit
      // callback, so after such a modify the cleared flag means a call that failed, not the modify.
      it('sends the call when a modify keeps the login flag during the search', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        const selection = callForA();
        modify('A', { email: 'a@example.com', customerid: 'cust-A' }, { tier: 'gold-A' }, true);
        finishSearch();
        await selection;

        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual(
          expect.objectContaining({ mpid: 'A', customerid: 'cust-A', firstname: 'call-for-A' }),
        );
        expect(logSpy).not.toHaveBeenCalledWith(expect.objectContaining({ code: 'SELECT_PLACEMENTS_USER_CHANGED' }));
        logSpy.mockRestore();
      });

      it('drops the call when a failed call clears the login flag after a modify that kept it', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        const selection = callForA();
        modify('A', { email: 'a@example.com', customerid: 'cust-A' }, { tier: 'gold-A' }, true);
        coreUser = { ...coreUser, loggedIn: false };
        finishSearch();

        expect(await selection).toBeUndefined();
        expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
        expect(logSpy).toHaveBeenCalledWith(expect.objectContaining({ code: 'SELECT_PLACEMENTS_USER_CHANGED' }));
        logSpy.mockRestore();
      });

      it('keeps the same-MPID modify exemption when a subsequent transport failure leaves login unchanged', async () => {
        const kit = (window as any).mParticle.forwarder;
        const selection = callForA();
        modify('A', { email: 'a@example.com', customerid: 'cust-A' }, { tier: 'gold-A' });
        // Non-logout transport failure leaves coreUser.loggedIn false without firing a forwarder callback.
        kit.onIdentityComplete(false);
        finishSearch();
        await selection;

        expect((window as any).Rokt.selectPlacementsCalled).toBe(true);
        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual(
          expect.objectContaining({ mpid: 'A', email: 'a@example.com' }),
        );
      });

      it('drops the call when a failed logout follows a same-MPID modify that already cleared login', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        const selection = callForA();
        modify('A', { email: 'a@example.com', customerid: 'cust-A' }, { tier: 'gold-A' });
        // Failed logout after modify already cleared login notifies onIdentityComplete(true) without onLogoutComplete.
        kit.onIdentityComplete(true);
        finishSearch();

        expect(await selection).toBeUndefined();
        expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
        expect(logSpy).toHaveBeenCalledWith(expect.objectContaining({ code: 'SELECT_PLACEMENTS_USER_CHANGED' }));
        logSpy.mockRestore();
      });

      it('drops the call when a failed logout clears the login flag and a modify succeeds afterwards during the wait', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        const selection = callForA();
        // Failed logout clears core's login flag and calls onIdentityComplete without onLogoutComplete.
        coreUser = { ...coreUser, loggedIn: false };
        kit.onIdentityComplete();
        modify('A', { email: 'a@example.com', customerid: 'cust-A' }, { tier: 'gold-A' });
        finishSearch();

        expect(await selection).toBeUndefined();
        expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
        expect(logSpy).toHaveBeenCalledWith(expect.objectContaining({ code: 'SELECT_PLACEMENTS_USER_CHANGED' }));
        logSpy.mockRestore();
      });

      it('keeps a logged-in bound-user preselect tap when a same-MPID modify clears the login flag during the wait', async () => {
        const kit = (window as any).mParticle.forwarder;
        const selection = kit.selectPlacements({
          identifier: 'test-placement',
          preselect: true,
          preselectBoundUser: { mpid: 'A', requireLogin: true, identityCallCount: kit._identityCallCount },
          attributes: { email: 'a@example.com' },
        });
        modify('A', { email: 'a@example.com', customerid: 'cust-A' }, { tier: 'gold-A' });
        finishSearch();
        await selection;

        expect((window as any).Rokt.selectPlacementsCalled).toBe(true);
        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual(
          expect.objectContaining({ mpid: 'A', email: 'a@example.com' }),
        );
      });

      it('drops a logged-in bound-user preselect tap on same-MPID logout or MPID change during the wait', async () => {
        const kit = (window as any).mParticle.forwarder;
        const sameMpidLogout = kit.selectPlacements({
          identifier: 'test-placement',
          preselect: true,
          preselectBoundUser: { mpid: 'A', requireLogin: true, identityCallCount: kit._identityCallCount },
          attributes: { email: 'a@example.com' },
        });
        logout('A', { email: 'a@example.com' }, { tier: 'gold-A' });
        finishSearch();

        expect(await sameMpidLogout).toBeUndefined();
        expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();

        coreUser = { mpid: 'A', loggedIn: true, identities: { email: 'a@example.com' } };
        kit._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
          finishSearch = resolve;
        });
        const mpidSwitch = kit.selectPlacements({
          identifier: 'test-placement',
          preselect: true,
          preselectBoundUser: { mpid: 'A', requireLogin: true, identityCallCount: kit._identityCallCount },
          attributes: { email: 'a@example.com' },
        });
        identify('B', true, { email: 'b@example.com', customerid: 'cust-B' });
        finishSearch();

        expect(await mpidSwitch).toBeUndefined();
        expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
      });

      it('drops a logged-in bound-user preselect tap after failed same-MPID logout and modify when core does not call onIdentityComplete', async () => {
        const kit = (window as any).mParticle.forwarder;
        const selection = kit.selectPlacements({
          identifier: 'test-placement',
          preselect: true,
          preselectBoundUser: { mpid: 'A', requireLogin: true, identityCallCount: kit._identityCallCount },
          attributes: { email: 'a@example.com' },
        });
        // Older core clears login on failed same-MPID logout without calling onLogoutComplete or onIdentityComplete.
        coreUser = { ...coreUser, loggedIn: false };
        const modifiedUser = makeUser('A', { email: 'a@example.com', customerid: 'cust-A' }, { tier: 'gold-A' });
        kit.onModifyComplete(modifiedUser, { userIdentities: { email: 'a@example.com', customerid: 'cust-A' } });
        kit.onUserIdentified(modifiedUser);
        finishSearch();

        expect(await selection).toBeUndefined();
        expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
      });

      it('drops the call when another logged-in user is identified while the launcher is recreated', async () => {
        const kit = (window as any).mParticle.forwarder;
        kit._workspaceSearchInFlightPromise = null;
        kit.launcher.terminate = () => Promise.resolve();
        await kit.terminate();
        const selection = callForA();
        identify('B', true, { email: 'b@example.com', customerid: 'cust-B' });

        expect(await selection).toBeUndefined();
        expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();

        kit._workspaceSearchInFlightPromise = null;
        await kit.selectPlacements({ identifier: 'test-placement', attributes: { firstname: 'call-for-B' } });
        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual(
          expect.objectContaining({ mpid: 'B', customerid: 'cust-B', firstname: 'call-for-B' }),
        );
      });

      it('sends a call made by an anonymous user for the user who logs in during the search', async () => {
        const kit = (window as any).mParticle.forwarder;
        coreUser = { mpid: 'anonymous', loggedIn: false };
        kit.filters.filteredUser = makeUser('anonymous');
        kit.userAttributes = {};
        const selection = kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { email: 'b@example.com', firstname: 'call-for-B' },
        });
        identify('B', true, { email: 'b@example.com', customerid: 'cust-B' }, { tier: 'gold-B' });
        kit.userIdentifiedInWorkspace = true;
        finishSearch();
        await selection;

        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual(
          expect.objectContaining({
            mpid: 'B',
            customerid: 'cust-B',
            email: 'b@example.com',
            firstname: 'call-for-B',
            tier: 'gold-B',
            userIdentifiedInWorkspace: true,
          }),
        );
        expect(kit.userAttributes).toEqual(expect.objectContaining({ tier: 'gold-B', firstname: 'call-for-B' }));
        await waitForCondition(() => (window as any).mParticle.loggedEvents.length > 0);
        expect((window as any).mParticle.loggedEvents[0].eventAttributes).toEqual(
          expect.objectContaining({ mpid: 'B', customerid: 'cust-B' }),
        );
      });

      it("sends the call with the kit's current state when its logged-in user has not changed", async () => {
        const kit = (window as any).mParticle.forwarder;
        const selection = kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { firstname: 'call-for-A' },
        });
        kit.userAttributes = { ...kit.userAttributes, plan: 'set-during-wait' };
        kit.userIdentifiedInWorkspace = true;
        finishSearch();
        await selection;

        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual(
          expect.objectContaining({
            mpid: 'A',
            customerid: 'cust-A',
            tier: 'gold-A',
            plan: 'set-during-wait',
            userIdentifiedInWorkspace: true,
          }),
        );
        expect(kit.userAttributes).toEqual(
          expect.objectContaining({ tier: 'gold-A', plan: 'set-during-wait', firstname: 'call-for-A' }),
        );
      });

      it('sends a call made before any user for the user identified during the wait', async () => {
        const kit = (window as any).mParticle.forwarder;
        coreUser = { mpid: '', loggedIn: false };
        kit.filters.filteredUser = null;
        kit.userAttributes = {};
        const selection = kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { email: 'b@example.com' },
        });
        identify('B', true, { email: 'b@example.com', customerid: 'cust-B' });
        finishSearch();
        await selection;

        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual(
          expect.objectContaining({ mpid: 'B', customerid: 'cust-B', email: 'b@example.com' }),
        );
      });

      it('drops a guest call carrying email_sha256, mixed-case, or encrypted email aliases when another user is identified during the search', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
        for (const attributes of [
          { email_sha256: 'guest-sha256' },
          { Email_Sha256: 'guest-sha256' },
          { email_sha256enc: 'guest-encrypted-sha256' },
          { emailsha256enc: 'guest-encrypted-sha256' },
          { Email: 'guest@example.com' },
        ]) {
          (window as any).Rokt.selectPlacementsCalled = false;
          coreUser = { mpid: 'guest', loggedIn: false, identities: {} };
          kit.filters.filteredUser = makeUser('guest');
          kit.userAttributes = {};
          kit._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
            finishSearch = resolve;
          });
          const selection = kit.selectPlacements({
            identifier: 'test-placement',
            attributes,
            preselect: true,
          });
          identify('B', true, { email: 'b@example.com', customerid: 'cust-B' });
          finishSearch();

          expect(await selection).toBeUndefined();
          expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
          expect(logSpy).toHaveBeenCalledWith(
            expect.objectContaining({ message: 'Rokt Kit: preselect missed [reason=user_changed_dropped]' }),
          );
          logSpy.mockClear();
        }
        logSpy.mockRestore();
      });

      it('drops a guest call carrying email_sha256 when another user is identified while the launcher is recreated', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
        kit._workspaceSearchInFlightPromise = null;
        kit.launcher.terminate = () => Promise.resolve();
        await kit.terminate();
        coreUser = { mpid: 'guest', loggedIn: false, identities: {} };
        kit.filters.filteredUser = makeUser('guest');
        kit.userAttributes = {};
        const selection = kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { email_sha256: 'guest-sha256' },
          preselect: true,
        });
        identify('B', true, { email: 'b@example.com', customerid: 'cust-B' });

        expect(await selection).toBeUndefined();
        expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
        expect(logSpy).toHaveBeenCalledWith(
          expect.objectContaining({ message: 'Rokt Kit: preselect missed [reason=user_changed_dropped]' }),
        );
        logSpy.mockRestore();
      });

      it('drops aliased email_sha256 and encrypted forms when the user changes during the search even if the new user holds that hash', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        kit._mappedEmailSha256Key = 'other';

        try {
          const identifiedAlias = kit.selectPlacements({
            identifier: 'test-placement',
            attributes: { email_sha256: 'sha256-B', firstname: 'call-for-A' },
          });
          identify('B', true, { other: 'sha256-B', customerid: 'cust-B' });
          finishSearch();
          expect(await identifiedAlias).toBeUndefined();
          expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
          expect(logSpy).toHaveBeenCalledWith(expect.objectContaining({ code: 'SELECT_PLACEMENTS_USER_CHANGED' }));

          (window as any).Rokt.selectPlacementsCalled = false;
          coreUser = { mpid: 'guest', loggedIn: false, identities: {} };
          kit.filters.filteredUser = makeUser('guest');
          kit.userAttributes = {};
          kit._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
            finishSearch = resolve;
          });
          const encrypted = kit.selectPlacements({
            identifier: 'test-placement',
            attributes: { email_sha256enc: 'cipher-B' },
          });
          identify('B', true, { other: 'sha256-B', customerid: 'cust-B' });
          finishSearch();
          expect(await encrypted).toBeUndefined();
          expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
        } finally {
          logSpy.mockRestore();
        }
      });

      it('drops a guest call when a session-only email_sha256 is present and another user is identified during the search', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
        const originalSession = (window as any).mParticle._Store?.localSessionAttributes;
        (window as any).mParticle._Store = {
          ...(window as any).mParticle._Store,
          localSessionAttributes: { email_sha256: 'session-guest-sha256' },
        };
        try {
          coreUser = { mpid: 'guest', loggedIn: false, identities: {} };
          kit.filters.filteredUser = makeUser('guest');
          kit.userAttributes = {};
          const selection = kit.selectPlacements({
            identifier: 'test-placement',
            attributes: {},
            preselect: true,
          });
          identify('B', true, { email: 'b@example.com', customerid: 'cust-B' });
          finishSearch();

          expect(await selection).toBeUndefined();
          expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
          expect(logSpy).toHaveBeenCalledWith(
            expect.objectContaining({ message: 'Rokt Kit: preselect missed [reason=user_changed_dropped]' }),
          );
        } finally {
          (window as any).mParticle._Store.localSessionAttributes = originalSession;
          logSpy.mockRestore();
        }
      });

      it('keeps a waiting call carrying both email and emailsha256 when hashedEmailUserIdentityType is unset and core identifies with that email', async () => {
        const kit = (window as any).mParticle.forwarder;
        kit._mappedEmailSha256Key = undefined;
        coreUser = { mpid: 'guest', loggedIn: false, identities: {} };
        kit.filters.filteredUser = makeUser('guest');
        kit.userAttributes = {};
        const selection = kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { email: 'b@example.com', emailsha256: 'hash-b' },
        });
        identify('B', true, { email: 'b@example.com', customerid: 'cust-B' });
        finishSearch();

        await selection;

        expect((window as any).Rokt.selectPlacementsCalled).toBe(true);
        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual(
          expect.objectContaining({ mpid: 'B', customerid: 'cust-B', email: 'b@example.com' }),
        );
      });

      it('drops a waiting guest preselection carrying conflicting emailsha256 and mapped hashed-email attributes across search and launcher recreation', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
        const previousMappedKey = kit._mappedEmailSha256Key;
        kit._mappedEmailSha256Key = 'other';
        try {
          coreUser = { mpid: 'guest', loggedIn: false, identities: {} };
          kit.filters.filteredUser = makeUser('guest');
          kit.userAttributes = {};
          const duringSearch = kit.selectPlacements({
            identifier: 'test-placement',
            attributes: { emailsha256: 'hash-b', other: 'hash-old' },
            preselect: true,
          });
          identify('B', true, { other: 'hash-b', customerid: 'cust-B' });
          finishSearch();

          expect(await duringSearch).toBeUndefined();
          expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
          expect(logSpy).toHaveBeenCalledWith(
            expect.objectContaining({ message: 'Rokt Kit: preselect missed [reason=user_changed_dropped]' }),
          );

          logSpy.mockClear();
          (window as any).Rokt.selectPlacementsCalled = false;
          kit._workspaceSearchInFlightPromise = null;
          kit.launcher.terminate = () => Promise.resolve();
          await kit.terminate();
          coreUser = { mpid: 'guest', loggedIn: false, identities: {} };
          kit.filters.filteredUser = makeUser('guest');
          kit.userAttributes = {};
          const duringRecreation = kit.selectPlacements({
            identifier: 'test-placement',
            attributes: { emailsha256: 'hash-b', other: 'hash-old' },
            preselect: true,
          });
          identify('B', true, { other: 'hash-b', customerid: 'cust-B' });

          expect(await duringRecreation).toBeUndefined();
          expect((window as any).Rokt.selectPlacementsCalled).toBeFalsy();
          expect(logSpy).toHaveBeenCalledWith(
            expect.objectContaining({ message: 'Rokt Kit: preselect missed [reason=user_changed_dropped]' }),
          );
        } finally {
          kit._mappedEmailSha256Key = previousMappedKey;
          logSpy.mockRestore();
        }
      });

      it('keeps a waiting guest preselection carrying matching emailsha256 and mapped hashed-email attributes when core identifies with that hash', async () => {
        const kit = (window as any).mParticle.forwarder;
        const previousMappedKey = kit._mappedEmailSha256Key;
        kit._mappedEmailSha256Key = 'other';
        try {
          coreUser = { mpid: 'guest', loggedIn: false, identities: {} };
          kit.filters.filteredUser = makeUser('guest');
          kit.userAttributes = {};
          const selection = kit.selectPlacements({
            identifier: 'test-placement',
            attributes: { emailsha256: 'hash-b', other: 'hash-b' },
            preselect: true,
          });
          identify('B', true, { other: 'hash-b', customerid: 'cust-B' });
          finishSearch();
          await selection;

          expect((window as any).Rokt.selectPlacementsCalled).toBe(true);
          expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual(
            expect.objectContaining({ mpid: 'B', customerid: 'cust-B', emailsha256: 'hash-b', other: 'hash-b' }),
          );
        } finally {
          kit._mappedEmailSha256Key = previousMappedKey;
        }
      });
    });

    describe('the selectPlacements event when the user changes before the selection resolves', () => {
      let coreUser: { mpid: string; loggedIn: boolean; identities: Record<string, string> };
      let originalGetCurrentUser: unknown;
      let originalGetInstance: unknown;
      let resolveSelection: () => void;

      const startupStore: {
        identityCallInFlight?: boolean;
        identityCallFailed?: boolean;
        isInitialized?: boolean;
      } = {};

      const setStartupStore = (store: {
        identityCallInFlight?: boolean;
        identityCallFailed?: boolean;
        isInitialized?: boolean;
      }) => {
        Object.assign(startupStore, store);
        (window as any).mParticle.getInstance = () => ({ _Store: startupStore });
      };

      const startStartupIdentify = () => {
        const kit = (window as any).mParticle.forwarder;
        coreUser = { mpid: '', loggedIn: false, identities: {} };
        kit.filters.filteredUser = null;
        kit.userAttributes = {};
        kit._identityCallCount = 0;
        kit._lastNonModifyCallCount = 0;
        kit._lastIdentifyCallCount = 0;
        kit._lastObservedIdentityCallCount = 0;
        kit._lastSeenLoggedIn = false;
        kit._workspaceSearchInFlightPromise = null;
        setStartupStore({ identityCallInFlight: true, identityCallFailed: false, isInitialized: false });
      };

      const setCoreUser = (mpid: string, loggedIn: boolean, identities: Record<string, string> = {}) => {
        coreUser = { mpid, loggedIn, identities };
        (window as any).mParticle.forwarder.onUserIdentified({
          getMPID: () => mpid,
          getUserIdentities: () => ({ userIdentities: identities }),
          getAllUserAttributes: () => ({}),
        });
      };

      const identifyCoreUser = (mpid: string, loggedIn: boolean, identities: Record<string, string> = {}) => {
        coreUser = { mpid, loggedIn, identities };
        const user = {
          getMPID: () => mpid,
          getUserIdentities: () => ({ userIdentities: identities }),
          getAllUserAttributes: () => ({}),
        };
        (window as any).mParticle.forwarder.onIdentifyComplete(user, { userIdentities: identities });
        (window as any).mParticle.forwarder.onUserIdentified(user);
      };

      const loginCoreUser = (mpid: string, loggedIn: boolean, identities: Record<string, string> = {}) => {
        coreUser = { mpid, loggedIn, identities };
        const user = {
          getMPID: () => mpid,
          getUserIdentities: () => ({ userIdentities: identities }),
          getAllUserAttributes: () => ({}),
        };
        (window as any).mParticle.forwarder.onLoginComplete(user, { userIdentities: identities });
        (window as any).mParticle.forwarder.onUserIdentified(user);
      };

      const modifyCoreUser = (mpid: string, identities: Record<string, string> = {}, keepsLogin = false) => {
        coreUser = { mpid, loggedIn: keepsLogin && coreUser.loggedIn, identities };
        const user = {
          getMPID: () => mpid,
          getUserIdentities: () => ({ userIdentities: identities }),
          getAllUserAttributes: () => ({}),
        };
        (window as any).mParticle.forwarder.onModifyComplete(user, { userIdentities: identities });
        (window as any).mParticle.forwarder.onUserIdentified(user);
      };

      const logoutCoreUser = (mpid: string, identities: Record<string, string> = {}) => {
        coreUser = { mpid, loggedIn: false, identities };
        const user = {
          getMPID: () => mpid,
          getUserIdentities: () => ({ userIdentities: identities }),
          getAllUserAttributes: () => ({}),
        };
        (window as any).mParticle.forwarder.onLogoutComplete(user, { userIdentities: identities });
        (window as any).mParticle.forwarder.onUserIdentified(user);
      };

      beforeEach(async () => {
        await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});
        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);
        originalGetCurrentUser = (window as any).mParticle.Identity.getCurrentUser;
        originalGetInstance = (window as any).mParticle.getInstance;
        (window as any).mParticle.Identity.getCurrentUser = () =>
          coreUser.mpid
            ? {
                getMPID: () => coreUser.mpid,
                isLoggedIn: () => coreUser.loggedIn,
                getUserIdentities: () => ({ userIdentities: coreUser.identities }),
              }
            : null;
        setCoreUser('A', true, { email: 'a@example.com', customerid: 'cust-A' });
        const kit = (window as any).mParticle.forwarder;
        kit._workspaceSearchInFlightPromise = null;
        kit.launcher.selectPlacements = () =>
          new Promise((resolve) => {
            resolveSelection = () => resolve({});
          });
      });

      afterEach(() => {
        (window as any).mParticle.Identity.getCurrentUser = originalGetCurrentUser;
        (window as any).mParticle.getInstance = originalGetInstance;
        (window as any).mParticle.forwarder._workspaceSearchInFlightPromise = null;
        (window as any).mParticle.forwarder.userAttributes = {};
      });

      const settle = async (selection: unknown) => {
        resolveSelection();
        await selection;
        await new Promise((resolve) => setTimeout(resolve, 0));
      };

      it('does not log the event under a logged-in user who replaced the dispatch user', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        const selection = kit.selectPlacements({ identifier: 'test-placement', attributes: { email: 'a@example.com' } });
        setCoreUser('B', true, { email: 'b@example.com', customerid: 'cust-B' });
        await settle(selection);

        expect((window as any).mParticle.loggedEvents).toEqual([]);
        expect(logSpy).toHaveBeenCalledWith(expect.objectContaining({ code: 'SELECT_PLACEMENTS_EVENT_USER_CHANGED' }));
        logSpy.mockRestore();
      });

      // When the new user holds every email the call carried (for example after core's background identify
      // swaps the MPID), log the event with the new user's mpid and identities instead of dropping it.
      it('logs the event with the new user mpid and identities when the dispatch user called with the replacing user email', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        kit.userAttributes = { tier: 'gold-A' };
        let dispatched: Record<string, unknown> = {};
        kit.launcher.selectPlacements = (options: Record<string, unknown>) => {
          dispatched = options.attributes as Record<string, unknown>;
          return new Promise((resolve) => {
            resolveSelection = () => resolve({});
          });
        };
        const selection = kit.selectPlacements({ identifier: 'test-placement', attributes: { email: 'b@example.com' } });
        setCoreUser('B', true, { email: 'b@example.com', customerid: 'cust-B' });
        await settle(selection);

        expect(dispatched).toEqual(
          expect.objectContaining({ mpid: 'A', customerid: 'cust-A', tier: 'gold-A', email: 'b@example.com' }),
        );
        expect((window as any).mParticle.loggedEvents).toHaveLength(1);
        expect((window as any).mParticle.loggedEvents[0].eventAttributes).toEqual(
          expect.objectContaining({ mpid: 'B', customerid: 'cust-B', email: 'b@example.com' }),
        );
        expect((window as any).mParticle.loggedEvents[0].eventAttributes).not.toHaveProperty('tier');
        expect((window as any).mParticle.loggedEvents[0].eventAttributes.customerid).not.toBe('cust-A');
        expect(logSpy).not.toHaveBeenCalledWith(
          expect.objectContaining({ code: 'SELECT_PLACEMENTS_EVENT_USER_CHANGED' }),
        );
        logSpy.mockRestore();
      });

      it('does not log the event after the dispatch user logs out', async () => {
        const kit = (window as any).mParticle.forwarder;
        const selection = kit.selectPlacements({ identifier: 'test-placement', attributes: { email: 'a@example.com' } });
        setCoreUser('anonymous', false);
        await settle(selection);

        expect((window as any).mParticle.loggedEvents).toEqual([]);
      });

      it('logs the event when the user has not changed', async () => {
        const kit = (window as any).mParticle.forwarder;
        const selection = kit.selectPlacements({ identifier: 'test-placement', attributes: { email: 'a@example.com' } });
        await settle(selection);

        expect((window as any).mParticle.loggedEvents).toHaveLength(1);
        expect((window as any).mParticle.loggedEvents[0].eventAttributes).toEqual(
          expect.objectContaining({ mpid: 'A', email: 'a@example.com' }),
        );
      });

      it('logs the event when an anonymous dispatch user logs in as a user who holds the call email', async () => {
        const kit = (window as any).mParticle.forwarder;
        setCoreUser('anonymous', false);
        kit._workspaceSearchInFlightPromise = null;
        const selection = kit.selectPlacements({ identifier: 'test-placement', attributes: { email: 'b@example.com' } });
        setCoreUser('B', true, { email: 'b@example.com', customerid: 'cust-B' });
        await settle(selection);

        expect((window as any).mParticle.loggedEvents).toHaveLength(1);
        expect((window as any).mParticle.loggedEvents[0].eventAttributes).toEqual(
          expect.objectContaining({ mpid: 'B', customerid: 'cust-B', email: 'b@example.com' }),
        );
      });

      it('does not log the event when an anonymous dispatch user carried an email that the logged-in user does not hold', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        setCoreUser('anonymous', false);
        kit._workspaceSearchInFlightPromise = null;
        const selection = kit.selectPlacements({ identifier: 'test-placement', attributes: { email: 'a@example.com' } });
        setCoreUser('B', true, { email: 'b@example.com', customerid: 'cust-B' });
        await settle(selection);

        expect((window as any).mParticle.loggedEvents).toEqual([]);
        expect(logSpy).toHaveBeenCalledWith(
          expect.objectContaining({ code: 'SELECT_PLACEMENTS_EVENT_USER_CHANGED' }),
        );
        logSpy.mockRestore();
      });

      it('logs the event when an identified dispatch user carries the replacement user email only in session attributes', async () => {
        const kit = (window as any).mParticle.forwarder;
        const original = (window as any).mParticle.Rokt.getLocalSessionAttributes;
        (window as any).mParticle.Rokt.getLocalSessionAttributes = () => ({ email: 'b@example.com' });
        try {
          const selection = kit.selectPlacements({
            identifier: 'test-placement',
            attributes: { firstname: 'session-match' },
          });
          setCoreUser('B', true, { email: 'b@example.com', customerid: 'cust-B' });
          await settle(selection);

          expect((window as any).mParticle.loggedEvents).toHaveLength(1);
          expect((window as any).mParticle.loggedEvents[0].eventAttributes).toEqual(
            expect.objectContaining({ mpid: 'B', customerid: 'cust-B', email: 'b@example.com', firstname: 'session-match' }),
          );
        } finally {
          (window as any).mParticle.Rokt.getLocalSessionAttributes = original;
        }
      });

      it('does not log the event when attributes carry a conflicting email even if session attributes match the replacement user', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        const original = (window as any).mParticle.Rokt.getLocalSessionAttributes;
        (window as any).mParticle.Rokt.getLocalSessionAttributes = () => ({ email: 'b@example.com' });
        try {
          const selection = kit.selectPlacements({
            identifier: 'test-placement',
            attributes: { email: 'a@example.com', firstname: 'shopper-a' },
          });
          setCoreUser('B', true, { email: 'b@example.com', customerid: 'cust-B' });
          await settle(selection);

          expect((window as any).mParticle.loggedEvents).toEqual([]);
          expect(logSpy).toHaveBeenCalledWith(
            expect.objectContaining({ code: 'SELECT_PLACEMENTS_EVENT_USER_CHANGED' }),
          );
        } finally {
          (window as any).mParticle.Rokt.getLocalSessionAttributes = original;
          logSpy.mockRestore();
        }
      });

      it('logs the event when an anonymous dispatch user carried no email and a user logs in before resolution', async () => {
        const kit = (window as any).mParticle.forwarder;
        setCoreUser('anonymous', false);
        kit._workspaceSearchInFlightPromise = null;
        const selection = kit.selectPlacements({ identifier: 'test-placement', attributes: { firstname: 'anon' } });
        setCoreUser('B', true, { email: 'b@example.com', customerid: 'cust-B' });
        await settle(selection);

        expect((window as any).mParticle.loggedEvents).toHaveLength(1);
        expect((window as any).mParticle.loggedEvents[0].eventAttributes).toEqual(
          expect.objectContaining({ mpid: 'B', email: 'b@example.com', customerid: 'cust-B', firstname: 'anon' }),
        );
      });

      it('logs the event when dispatched with no MPID carrying an email and the first anonymous MPID lands before resolution', async () => {
        const kit = (window as any).mParticle.forwarder;
        setCoreUser('', false);
        kit._workspaceSearchInFlightPromise = null;
        const selection = kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { email: 'first@example.com', firstname: 'first-visit' },
        });
        setCoreUser('first-mpid', false);
        await settle(selection);

        expect((window as any).mParticle.loggedEvents).toHaveLength(1);
        expect((window as any).mParticle.loggedEvents[0].eventAttributes).toEqual(
          expect.objectContaining({ mpid: 'first-mpid', email: 'first@example.com', firstname: 'first-visit' }),
        );
      });

      it('does not log the event when dispatched with no MPID carrying an email and the first MPID holds a different email', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        setCoreUser('', false);
        kit._workspaceSearchInFlightPromise = null;
        const selection = kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { email: 'first@example.com', firstname: 'first-visit' },
        });
        setCoreUser('first-mpid', true, { email: 'other@example.com' });
        await settle(selection);

        expect((window as any).mParticle.loggedEvents).toEqual([]);
        expect(logSpy).toHaveBeenCalledWith(
          expect.objectContaining({ code: 'SELECT_PLACEMENTS_EVENT_USER_CHANGED' }),
        );
        logSpy.mockRestore();
      });

      it('logs the event when dispatched with no MPID carrying an email and start-up identify resolves with customerid only', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        startStartupIdentify();
        const selection = kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { email: 'first@example.com', firstname: 'first-visit' },
        });
        identifyCoreUser('startup-mpid', true, { customerid: 'cust-1' });
        await settle(selection);

        expect((window as any).mParticle.loggedEvents).toHaveLength(1);
        expect((window as any).mParticle.loggedEvents[0].eventAttributes).toEqual(
          expect.objectContaining({
            mpid: 'startup-mpid',
            customerid: 'cust-1',
            email: 'first@example.com',
            firstname: 'first-visit',
          }),
        );
        expect(logSpy).not.toHaveBeenCalledWith(
          expect.objectContaining({ code: 'SELECT_PLACEMENTS_EVENT_USER_CHANGED' }),
        );
        logSpy.mockRestore();
      });

      it.each([
        ['Email', { Email: 'first@example.com', firstname: 'first-visit' }],
        ['email_sha256', { email_sha256: 'sha256-first', firstname: 'first-visit' }],
        ['emailenc', { emailenc: 'enc-first', firstname: 'first-visit' }],
      ])(
        'logs the event when dispatched with no MPID carrying %s and start-up identify resolves with an uncontradicted first user',
        async (_label, attrs) => {
          const kit = (window as any).mParticle.forwarder;
          const logSpy = vi.spyOn(kit.loggingService, 'log');
          startStartupIdentify();
          const selection = kit.selectPlacements({
            identifier: 'test-placement',
            attributes: attrs,
          });
          identifyCoreUser('startup-mpid', true, { customerid: 'cust-1' });
          await settle(selection);

          expect((window as any).mParticle.loggedEvents).toHaveLength(1);
          expect((window as any).mParticle.loggedEvents[0].eventAttributes).toEqual(
            expect.objectContaining({
              mpid: 'startup-mpid',
              customerid: 'cust-1',
              firstname: 'first-visit',
            }),
          );
          expect(logSpy).not.toHaveBeenCalledWith(
            expect.objectContaining({ code: 'SELECT_PLACEMENTS_EVENT_USER_CHANGED' }),
          );
          logSpy.mockRestore();
        },
      );

      it('does not log the event when dispatched with no MPID carrying a non-canonical email key and start-up identify holds an email identity', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        startStartupIdentify();
        const selection = kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { Email: 'first@example.com', firstname: 'first-visit' },
        });
        identifyCoreUser('startup-mpid', true, { customerid: 'cust-1', email: 'other@example.com' });
        await settle(selection);

        expect((window as any).mParticle.loggedEvents).toEqual([]);
        expect(logSpy).toHaveBeenCalledWith(
          expect.objectContaining({ code: 'SELECT_PLACEMENTS_EVENT_USER_CHANGED' }),
        );
        logSpy.mockRestore();
      });

      it('does not log the event when dispatched with no MPID carrying a non-canonical email key and a separate login completes', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        setCoreUser('', false);
        kit._workspaceSearchInFlightPromise = null;
        const selection = kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { emailenc: 'enc-guest', firstname: 'guest' },
        });
        loginCoreUser('signed-in-mpid', true, { customerid: 'cust-B' });
        await settle(selection);

        expect((window as any).mParticle.loggedEvents).toEqual([]);
        expect(logSpy).toHaveBeenCalledWith(
          expect.objectContaining({ code: 'SELECT_PLACEMENTS_EVENT_USER_CHANGED' }),
        );
        logSpy.mockRestore();
      });

      it('does not log the event when dispatched with no MPID carrying an email and start-up identify holds a contradicting email', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        startStartupIdentify();
        const selection = kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { email: 'first@example.com', firstname: 'first-visit' },
        });
        identifyCoreUser('startup-mpid', true, { customerid: 'cust-1', email: 'other@example.com' });
        await settle(selection);

        expect((window as any).mParticle.loggedEvents).toEqual([]);
        expect(logSpy).toHaveBeenCalledWith(
          expect.objectContaining({ code: 'SELECT_PLACEMENTS_EVENT_USER_CHANGED' }),
        );
        logSpy.mockRestore();
      });

      it('does not log the event when dispatched with no MPID carrying an email and a customer-ID-only login completes', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        setCoreUser('', false);
        kit._workspaceSearchInFlightPromise = null;
        const selection = kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { email: 'guest@example.com', firstname: 'guest' },
        });
        loginCoreUser('signed-in-mpid', true, { customerid: 'cust-B' });
        await settle(selection);

        expect((window as any).mParticle.loggedEvents).toEqual([]);
        expect(logSpy).toHaveBeenCalledWith(
          expect.objectContaining({ code: 'SELECT_PLACEMENTS_EVENT_USER_CHANGED' }),
        );
        logSpy.mockRestore();
      });

      it('does not log the event when dispatched with no MPID carrying an email and a separate login follows start-up identify', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        setCoreUser('', false);
        kit._workspaceSearchInFlightPromise = null;
        const selection = kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { email: 'guest@example.com', firstname: 'guest' },
        });
        identifyCoreUser('startup-mpid', false, {});
        loginCoreUser('signed-in-mpid', true, { customerid: 'cust-B' });
        await settle(selection);

        expect((window as any).mParticle.loggedEvents).toEqual([]);
        expect(logSpy).toHaveBeenCalledWith(
          expect.objectContaining({ code: 'SELECT_PLACEMENTS_EVENT_USER_CHANGED' }),
        );
        logSpy.mockRestore();
      });

      it('does not log the event when dispatched with no MPID carrying a mapped hashed email and a customer-ID-only login completes', async () => {
        const kit = (window as any).mParticle.forwarder;
        const savedMappedKey = kit._mappedEmailSha256Key;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        kit._mappedEmailSha256Key = 'other';
        try {
          setCoreUser('', false);
          kit._workspaceSearchInFlightPromise = null;
          const selection = kit.selectPlacements({
            identifier: 'test-placement',
            attributes: { emailsha256: 'sha256-guest', firstname: 'guest' },
          });
          setCoreUser('signed-in-mpid', true, { customerid: 'cust-B' });
          await settle(selection);

          expect((window as any).mParticle.loggedEvents).toEqual([]);
          expect(logSpy).toHaveBeenCalledWith(
            expect.objectContaining({ code: 'SELECT_PLACEMENTS_EVENT_USER_CHANGED' }),
          );
        } finally {
          kit._mappedEmailSha256Key = savedMappedKey;
          logSpy.mockRestore();
        }
      });

      it('logs the event when dispatched with no MPID carrying only emailsha256 without a mapped hashed email type and start-up identify resolves with customerid only', async () => {
        const kit = (window as any).mParticle.forwarder;
        const savedMappedKey = kit._mappedEmailSha256Key;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        kit._mappedEmailSha256Key = undefined;
        try {
          startStartupIdentify();
          const selection = kit.selectPlacements({
            identifier: 'test-placement',
            attributes: { emailsha256: 'sha256-first', firstname: 'first-visit' },
          });
          identifyCoreUser('startup-mpid', true, { customerid: 'cust-1' });
          await settle(selection);

          expect((window as any).mParticle.loggedEvents).toHaveLength(1);
          expect((window as any).mParticle.loggedEvents[0].eventAttributes).toEqual(
            expect.objectContaining({
              mpid: 'startup-mpid',
              customerid: 'cust-1',
              firstname: 'first-visit',
            }),
          );
          expect((window as any).mParticle.loggedEvents[0].eventAttributes).not.toHaveProperty('emailsha256');
          expect(logSpy).not.toHaveBeenCalledWith(
            expect.objectContaining({ code: 'SELECT_PLACEMENTS_EVENT_USER_CHANGED' }),
          );
        } finally {
          kit._mappedEmailSha256Key = savedMappedKey;
          logSpy.mockRestore();
        }
      });

      it('does not log the event when dispatched with no MPID carrying only emailsha256 without a mapped hashed email type and start-up identify holds an email', async () => {
        const kit = (window as any).mParticle.forwarder;
        const savedMappedKey = kit._mappedEmailSha256Key;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        kit._mappedEmailSha256Key = undefined;
        try {
          startStartupIdentify();
          const selection = kit.selectPlacements({
            identifier: 'test-placement',
            attributes: { emailsha256: 'sha256-first', firstname: 'first-visit' },
          });
          identifyCoreUser('startup-mpid', true, { customerid: 'cust-1', email: 'other@example.com' });
          await settle(selection);

          expect((window as any).mParticle.loggedEvents).toEqual([]);
          expect(logSpy).toHaveBeenCalledWith(
            expect.objectContaining({ code: 'SELECT_PLACEMENTS_EVENT_USER_CHANGED' }),
          );
        } finally {
          kit._mappedEmailSha256Key = savedMappedKey;
          logSpy.mockRestore();
        }
      });

      it('logs the event when dispatched with no MPID carrying raw email without a mapped hashed email type and start-up identify holds a generic other identity', async () => {
        const kit = (window as any).mParticle.forwarder;
        const savedMappedKey = kit._mappedEmailSha256Key;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        kit._mappedEmailSha256Key = undefined;
        try {
          startStartupIdentify();
          const selection = kit.selectPlacements({
            identifier: 'test-placement',
            attributes: { email: 'first@example.com', firstname: 'first-visit' },
          });
          identifyCoreUser('startup-mpid', true, { customerid: 'cust-1', other: 'generic-other-id' });
          await settle(selection);

          expect((window as any).mParticle.loggedEvents).toHaveLength(1);
          expect((window as any).mParticle.loggedEvents[0].eventAttributes).toEqual(
            expect.objectContaining({
              mpid: 'startup-mpid',
              customerid: 'cust-1',
              email: 'first@example.com',
              firstname: 'first-visit',
            }),
          );
          expect(logSpy).not.toHaveBeenCalledWith(
            expect.objectContaining({ code: 'SELECT_PLACEMENTS_EVENT_USER_CHANGED' }),
          );
        } finally {
          kit._mappedEmailSha256Key = savedMappedKey;
          logSpy.mockRestore();
        }
      });

      it('logs the event with emailsha256 stripped when dispatched with no MPID carrying only emailsha256 without a mapped hashed email type and start-up identify holds a generic other identity', async () => {
        const kit = (window as any).mParticle.forwarder;
        const savedMappedKey = kit._mappedEmailSha256Key;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        kit._mappedEmailSha256Key = undefined;
        try {
          startStartupIdentify();
          const selection = kit.selectPlacements({
            identifier: 'test-placement',
            attributes: { emailsha256: 'sha256-first', firstname: 'first-visit' },
          });
          identifyCoreUser('startup-mpid', true, { customerid: 'cust-1', other: 'generic-other-id' });
          await settle(selection);

          expect((window as any).mParticle.loggedEvents).toHaveLength(1);
          expect((window as any).mParticle.loggedEvents[0].eventAttributes).toEqual(
            expect.objectContaining({
              mpid: 'startup-mpid',
              customerid: 'cust-1',
              firstname: 'first-visit',
            }),
          );
          expect((window as any).mParticle.loggedEvents[0].eventAttributes).not.toHaveProperty('emailsha256');
          expect(logSpy).not.toHaveBeenCalledWith(
            expect.objectContaining({ code: 'SELECT_PLACEMENTS_EVENT_USER_CHANGED' }),
          );
        } finally {
          kit._mappedEmailSha256Key = savedMappedKey;
          logSpy.mockRestore();
        }
      });

      it('does not log the event when dispatched with no MPID carrying only emailsha256 with a mapped hashed email type and start-up identify holds a contradicting mapped hash', async () => {
        const kit = (window as any).mParticle.forwarder;
        const savedMappedKey = kit._mappedEmailSha256Key;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        kit._mappedEmailSha256Key = 'other';
        try {
          startStartupIdentify();
          const selection = kit.selectPlacements({
            identifier: 'test-placement',
            attributes: { emailsha256: 'sha256-first', firstname: 'first-visit' },
          });
          identifyCoreUser('startup-mpid', true, { customerid: 'cust-1', other: 'sha256-other' });
          await settle(selection);

          expect((window as any).mParticle.loggedEvents).toEqual([]);
          expect(logSpy).toHaveBeenCalledWith(
            expect.objectContaining({ code: 'SELECT_PLACEMENTS_EVENT_USER_CHANGED' }),
          );
        } finally {
          kit._mappedEmailSha256Key = savedMappedKey;
          logSpy.mockRestore();
        }
      });

      it('does not log the event when startup failed without an MPID and a later customer-ID-only identify selects a signed-in profile', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        startStartupIdentify();
        setStartupStore({ identityCallInFlight: false, identityCallFailed: true, isInitialized: false });
        kit.onIdentityComplete(false);
        const selection = kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { email: 'guest@example.com', firstname: 'guest' },
        });
        identifyCoreUser('signed-in-mpid', true, { customerid: 'cust-B' });
        await settle(selection);

        expect((window as any).mParticle.loggedEvents).toEqual([]);
        expect(logSpy).toHaveBeenCalledWith(
          expect.objectContaining({ code: 'SELECT_PLACEMENTS_EVENT_USER_CHANGED' }),
        );
        logSpy.mockRestore();
      });

      it('does not log the event when an identify started after selectPlacements selects a signed-in customer-ID-only profile', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        startStartupIdentify();
        setStartupStore({ identityCallInFlight: false, identityCallFailed: false, isInitialized: false });
        const selection = kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { email: 'guest@example.com', firstname: 'guest' },
        });
        identifyCoreUser('signed-in-mpid', true, { customerid: 'cust-B' });
        await settle(selection);

        expect((window as any).mParticle.loggedEvents).toEqual([]);
        expect(logSpy).toHaveBeenCalledWith(
          expect.objectContaining({ code: 'SELECT_PLACEMENTS_EVENT_USER_CHANGED' }),
        );
        logSpy.mockRestore();
      });

      it('does not log the event when an in-flight startup identify fails without an MPID and a later customer-ID-only identify selects a signed-in profile', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        startStartupIdentify();
        const selection = kit.selectPlacements({
          identifier: 'test-placement',
          attributes: { email: 'guest@example.com', firstname: 'guest' },
        });
        setStartupStore({ identityCallInFlight: false, identityCallFailed: true, isInitialized: false });
        kit.onIdentityComplete(false);
        identifyCoreUser('signed-in-mpid', true, { customerid: 'cust-B' });
        await settle(selection);

        expect((window as any).mParticle.loggedEvents).toEqual([]);
        expect(logSpy).toHaveBeenCalledWith(
          expect.objectContaining({ code: 'SELECT_PLACEMENTS_EVENT_USER_CHANGED' }),
        );
        logSpy.mockRestore();
      });

      it('does not log the event when dispatched with no MPID carrying only emailsha256 without a mapped hashed email type and a customer-ID-only login completes', async () => {
        const kit = (window as any).mParticle.forwarder;
        const savedMappedKey = kit._mappedEmailSha256Key;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        kit._mappedEmailSha256Key = undefined;
        try {
          setCoreUser('', false);
          kit._workspaceSearchInFlightPromise = null;
          const selection = kit.selectPlacements({
            identifier: 'test-placement',
            attributes: { emailsha256: 'sha256-guest', firstname: 'guest' },
          });
          loginCoreUser('signed-in-mpid', true, { customerid: 'cust-B' });
          await settle(selection);

          expect((window as any).mParticle.loggedEvents).toEqual([]);
          expect(logSpy).toHaveBeenCalledWith(
            expect.objectContaining({ code: 'SELECT_PLACEMENTS_EVENT_USER_CHANGED' }),
          );
        } finally {
          kit._mappedEmailSha256Key = savedMappedKey;
          logSpy.mockRestore();
        }
      });

      // Every rejecting case above dispatches as a logged-in user. A user who holds identities but is not logged
      // in still owns the payload, so this case keeps the hasIdentities half of the check under test.
      it('does not log the event when a dispatch user with identities but no login is replaced', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        setCoreUser('A', false, { email: 'a@example.com' });
        kit._workspaceSearchInFlightPromise = null;
        const selection = kit.selectPlacements({ identifier: 'test-placement', attributes: { email: 'a@example.com' } });
        setCoreUser('B', true, { email: 'b@example.com', customerid: 'cust-B' });
        await settle(selection);

        expect((window as any).mParticle.loggedEvents).toEqual([]);
        expect(logSpy).toHaveBeenCalledWith(expect.objectContaining({ code: 'SELECT_PLACEMENTS_EVENT_USER_CHANGED' }));
        logSpy.mockRestore();
      });

      // A modify keeps the MPID, but its response carries no login flag, so core sets isLoggedIn to false and calls
      // onModifyComplete followed by onUserIdentified with the same user. Core still files the event under that MPID,
      // so it is the user's own event.
      it('logs the event when a modify keeps the MPID but clears the login flag', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        const selection = kit.selectPlacements({ identifier: 'test-placement', attributes: { email: 'a@example.com' } });
        modifyCoreUser('A', { email: 'a@example.com', customerid: 'cust-A' });
        await settle(selection);

        expect((window as any).mParticle.loggedEvents).toHaveLength(1);
        expect((window as any).mParticle.loggedEvents[0].eventAttributes).toEqual(
          expect.objectContaining({ mpid: 'A', email: 'a@example.com' }),
        );
        expect(logSpy).not.toHaveBeenCalledWith(
          expect.objectContaining({ code: 'SELECT_PLACEMENTS_EVENT_USER_CHANGED' }),
        );
        logSpy.mockRestore();
      });

      it('does not log the event when a modify is followed by a same-MPID logout before the selection resolves', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        const selection = kit.selectPlacements({ identifier: 'test-placement', attributes: { email: 'a@example.com' } });
        modifyCoreUser('A', { email: 'a@example.com', customerid: 'cust-A' });
        logoutCoreUser('A', { email: 'a@example.com' });
        await settle(selection);

        expect((window as any).mParticle.loggedEvents).toEqual([]);
        expect(logSpy).toHaveBeenCalledWith(expect.objectContaining({ code: 'SELECT_PLACEMENTS_EVENT_USER_CHANGED' }));
        logSpy.mockRestore();
      });

      it('logs the event when a modify keeps the login flag', async () => {
        const kit = (window as any).mParticle.forwarder;
        const selection = kit.selectPlacements({ identifier: 'test-placement', attributes: { email: 'a@example.com' } });
        modifyCoreUser('A', { email: 'a@example.com', customerid: 'cust-A' }, true);
        await settle(selection);

        expect((window as any).mParticle.loggedEvents).toHaveLength(1);
        expect((window as any).mParticle.loggedEvents[0].eventAttributes).toEqual(
          expect.objectContaining({ mpid: 'A', email: 'a@example.com' }),
        );
      });

      it('does not log the event when a failed call clears the login flag after a modify that kept it', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        const selection = kit.selectPlacements({ identifier: 'test-placement', attributes: { email: 'a@example.com' } });
        modifyCoreUser('A', { email: 'a@example.com', customerid: 'cust-A' }, true);
        coreUser = { ...coreUser, loggedIn: false };
        await settle(selection);

        expect((window as any).mParticle.loggedEvents).toEqual([]);
        expect(logSpy).toHaveBeenCalledWith(expect.objectContaining({ code: 'SELECT_PLACEMENTS_EVENT_USER_CHANGED' }));
        logSpy.mockRestore();
      });

      it('does not log the event when a same-MPID logout is followed by a modify before the selection resolves', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        const selection = kit.selectPlacements({ identifier: 'test-placement', attributes: { email: 'a@example.com' } });
        logoutCoreUser('A', { email: 'a@example.com' });
        modifyCoreUser('A', { email: 'a@example.com', customerid: 'cust-A' });
        await settle(selection);

        expect((window as any).mParticle.loggedEvents).toEqual([]);
        expect(logSpy).toHaveBeenCalledWith(expect.objectContaining({ code: 'SELECT_PLACEMENTS_EVENT_USER_CHANGED' }));
        logSpy.mockRestore();
      });

      it('sends a waiting call and logs the event after a real Identity.modify response clears the login flag', async () => {
        const kit = (window as any).mParticle.forwarder;
        const logSpy = vi.spyOn(kit.loggingService, 'log');
        const onModifyCompleteSpy = vi.spyOn(kit, 'onModifyComplete');
        const savedMParticle = (window as any).mParticle;
        const savedIdentity = savedMParticle.Identity;
        const savedIdentityType = savedMParticle.IdentityType;
        let mpInstance: any;
        let savedApiClient: unknown;
        let apiClientReplaced = false;
        let fetchSpy: ReturnType<typeof vi.spyOn> | undefined;

        try {
          const { default: mpSdk } = await import('@mparticle/web-sdk');
          (window as any).mParticle = savedMParticle;
          (window as any).mParticle.IdentityType = (mpSdk as any).IdentityType;
          mpInstance = (mpSdk as any).getInstance();
          mpInstance._resetForTests({ isDevelopmentMode: true }, true, mpInstance);
          savedApiClient = mpInstance._APIClient;
          apiClientReplaced = true;
          mpInstance._APIClient = { prepareForwardingStats: () => {} };
          mpInstance._Store.devToken = 'test-api-key';
          mpInstance._Store.storageName = 'mprtcl-v4_test';
          mpInstance._Store.mpid = 'A';
          mpInstance._Store.isLoggedIn = true;
          mpInstance._Store.setFirstSeenTime('A', 1000);
          mpInstance._Store.setUserIdentities('A', { 7: 'a@example.com', 1: 'cust-A' });
          mpInstance._Store.setUserAttributes('A', { tier: 'gold-A' });
          mpInstance._Forwarders = {
            initForwarders: () => {},
            setForwarderUserIdentities: () => {},
            setForwarderOnIdentityComplete: (user: any, method: string) => {
              if (method === 'modify') {
                kit.onModifyComplete(user, user.getUserIdentities());
              } else if (method === 'logout') {
                kit.onLogoutComplete(user, user.getUserIdentities());
              } else if (method === 'login') {
                kit.onLoginComplete(user, user.getUserIdentities());
              }
            },
            setForwarderOnUserIdentified: (user: any) => {
              kit.onUserIdentified(user);
            },
          };
          (window as any).mParticle.Identity = mpInstance.Identity;
          const initialUser = mpInstance.Identity.getCurrentUser();
          expect(initialUser.getMPID()).toBe('A');
          expect(initialUser.isLoggedIn()).toBe(true);
          kit.onUserIdentified(initialUser);
          let finishSearch!: () => void;
          kit._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
            finishSearch = resolve;
          });
          let dispatched: Record<string, unknown> = {};
          kit.launcher.selectPlacements = (options: Record<string, unknown>) => {
            dispatched = options.attributes as Record<string, unknown>;
            return new Promise((resolve) => {
              resolveSelection = () => resolve({});
            });
          };
          fetchSpy = vi.spyOn(window, 'fetch').mockResolvedValue({
            status: 200,
            headers: { get: () => null },
            json: async () => ({
              change_results: [{ identity_type: 'customerid', modified_mpid: 'A' }],
            }),
          } as unknown as Response);

          const waitingSelection = kit.selectPlacements({
            identifier: 'test-placement',
            attributes: { email: 'a@example.com', firstname: 'call-for-A' },
          });
          await new Promise<void>((resolve) => {
            (window as any).mParticle.Identity.modify(
              { userIdentities: { email: 'a@example.com', customerid: 'cust-A-updated' } },
              () => resolve(),
            );
          });
          expect(onModifyCompleteSpy).toHaveBeenCalledTimes(1);
          expect(mpInstance.Identity.getCurrentUser().getMPID()).toBe('A');
          expect(mpInstance.Identity.getCurrentUser().isLoggedIn()).toBe(false);

          finishSearch();
          await new Promise((resolve) => setTimeout(resolve, 0));
          await settle(waitingSelection);

          expect(dispatched).toEqual(
            expect.objectContaining({
              mpid: 'A',
              email: 'a@example.com',
              customerid: 'cust-A-updated',
              tier: 'gold-A',
              firstname: 'call-for-A',
            }),
          );
          expect((window as any).mParticle.loggedEvents).toHaveLength(1);
          expect((window as any).mParticle.loggedEvents[0].eventAttributes).toEqual(
            expect.objectContaining({ mpid: 'A', email: 'a@example.com', customerid: 'cust-A-updated' }),
          );

          mpInstance._Store.isLoggedIn = true;
          kit._workspaceSearchInFlightPromise = null;
          const eventSelection = kit.selectPlacements({
            identifier: 'test-placement',
            attributes: { email: 'a@example.com' },
          });
          await new Promise<void>((resolve) => {
            (window as any).mParticle.Identity.modify(
              { userIdentities: { email: 'a@example.com', customerid: 'cust-A-final' } },
              () => resolve(),
            );
          });
          expect(onModifyCompleteSpy).toHaveBeenCalledTimes(2);
          expect(mpInstance.Identity.getCurrentUser().isLoggedIn()).toBe(false);
          await settle(eventSelection);

          expect((window as any).mParticle.loggedEvents).toHaveLength(2);
          expect((window as any).mParticle.loggedEvents[1].eventAttributes).toEqual(
            expect.objectContaining({ mpid: 'A', email: 'a@example.com', customerid: 'cust-A-updated' }),
          );
          expect(logSpy).not.toHaveBeenCalledWith(expect.objectContaining({ code: 'SELECT_PLACEMENTS_USER_CHANGED' }));
          expect(logSpy).not.toHaveBeenCalledWith(
            expect.objectContaining({ code: 'SELECT_PLACEMENTS_EVENT_USER_CHANGED' }),
          );
        } finally {
          (window as any).mParticle = savedMParticle;
          (window as any).mParticle.Identity = savedIdentity;
          (window as any).mParticle.IdentityType = savedIdentityType;
          // The core's reset calls methods on the API client, so hand back the
          // real one first; the stand-in above only covers what this test uses.
          if (apiClientReplaced) {
            mpInstance._APIClient = savedApiClient;
          }
          mpInstance?._resetForTests({ isDevelopmentMode: true }, true, mpInstance);
          window.localStorage.removeItem('mprtcl-v4_test');
          fetchSpy?.mockRestore();
          onModifyCompleteSpy.mockRestore();
          logSpy.mockRestore();
        }
      });
    });

    describe('Identity handling', () => {
      beforeEach(() => {
        (window as any).Rokt = new (MockRoktForwarder as any)();
        (window as any).mParticle.Rokt = (window as any).Rokt;
        (window as any).mParticle.Rokt.attachKitCalled = false;
        (window as any).mParticle.Rokt.attachKit = async (kit: any) => {
          (window as any).mParticle.Rokt.attachKitCalled = true;
          (window as any).mParticle.Rokt.kit = kit;
          Promise.resolve();
        };
        (window as any).mParticle.Rokt.setLocalSessionAttribute = function (key: any, value: any) {
          mParticle._Store.localSessionAttributes[key] = value;
        };
        (window as any).mParticle.Rokt.getLocalSessionAttributes = function () {
          return mParticle._Store.localSessionAttributes;
        };
        (window as any).mParticle.forwarder.launcher = {
          selectPlacements: function (options: any) {
            (window as any).mParticle.Rokt.selectPlacementsOptions = options;
            (window as any).mParticle.Rokt.selectPlacementsCalled = true;
          },
        };
      });

      it('should send userAttributes if userIdentities is null but userAttributes exists', async () => {
        (window as any).mParticle.Rokt.filters = {
          userAttributeFilters: [],
          filterUserAttributes: function (attributes: any) {
            return attributes;
          },
          filteredUser: {
            getMPID: function () {
              return 'abc';
            },
            getUserIdentities: function () {
              return { userIdentities: {} };
            },
          },
        };

        // Set up the createLauncher to properly resolve asynchronously
        (window as any).Rokt.createLauncher = async function () {
          return Promise.resolve({
            selectPlacements: function (options: any) {
              (window as any).mParticle.Rokt.selectPlacementsOptions = options;
              (window as any).mParticle.Rokt.selectPlacementsCalled = true;
            },
          });
        };

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {
            'test-attribute': 'test-value',
          },
        );

        // Wait for attachKit to complete (fires after the full async launcher chain)
        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {},
        });

        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual({
          'test-attribute': 'test-value',
          mparticle_session_id: 'test-mp-session-id',
          mparticle_device_id: 'test-mp-device-id',
          mpid: 'abc',
        });
      });

      it('should send userIdentities when userAttributes is null but userIdentities exists', async () => {
        (window as any).mParticle.Rokt.filters = {
          userAttributeFilters: [],
          filterUserAttributes: function () {
            return {};
          },
          filteredUser: {
            getMPID: function () {
              return '234';
            },
            getUserIdentities: function () {
              return {
                userIdentities: {
                  customerid: 'customer123',
                  email: 'test@example.com',
                },
              };
            },
          },
        };

        // Set up the createLauncher to properly resolve asynchronously
        (window as any).Rokt.createLauncher = async function () {
          return Promise.resolve({
            selectPlacements: function (options: any) {
              (window as any).mParticle.Rokt.selectPlacementsOptions = options;
              (window as any).mParticle.Rokt.selectPlacementsCalled = true;
            },
          });
        };
        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );
        // Wait for attachKit to complete (fires after the full async launcher chain)
        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {},
        });

        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual({
          customerid: 'customer123',
          email: 'test@example.com',
          mparticle_session_id: 'test-mp-session-id',
          mparticle_device_id: 'test-mp-device-id',
          mpid: '234',
        });
      });

      it('should send userAttributes and userIdentities if both exist', async () => {
        (window as any).mParticle.Rokt.filters = {
          userAttributeFilters: [],
          filterUserAttributes: function (attributes: any) {
            return attributes;
          },
          filteredUser: {
            getMPID: function () {
              return '123';
            },
            getUserIdentities: function () {
              return {
                userIdentities: {
                  customerid: 'customer123',
                  email: 'test@example.com',
                },
              };
            },
          },
        };

        // Set up the createLauncher to properly resolve asynchronously
        (window as any).Rokt.createLauncher = async function () {
          return Promise.resolve({
            selectPlacements: function (options: any) {
              (window as any).mParticle.Rokt.selectPlacementsOptions = options;
              (window as any).mParticle.Rokt.selectPlacementsCalled = true;
            },
          });
        };

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {
            'test-attribute': 'test-value',
          },
        );

        // Wait for attachKit to complete (fires after the full async launcher chain)
        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {},
        });

        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual({
          'test-attribute': 'test-value',
          customerid: 'customer123',
          email: 'test@example.com',
          mparticle_session_id: 'test-mp-session-id',
          mparticle_device_id: 'test-mp-device-id',
          mpid: '123',
        });
      });

      it('should not send userIdentities if filteredUser is null', async () => {
        (window as any).mParticle.Rokt.filters = {
          userAttributeFilters: [],
          filterUserAttributes: function (attributes: any) {
            return attributes;
          },
          filteredUser: null,
        };

        // Set up the createLauncher to properly resolve asynchronously
        (window as any).Rokt.createLauncher = async function () {
          return Promise.resolve({
            selectPlacements: function (options: any) {
              (window as any).mParticle.Rokt.selectPlacementsOptions = options;
              (window as any).mParticle.Rokt.selectPlacementsCalled = true;
            },
          });
        };

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {
            'test-attribute': 'test-value',
          },
        );

        // Wait for attachKit to complete (fires after the full async launcher chain)
        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {},
        });

        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual({
          'test-attribute': 'test-value',
          mparticle_session_id: 'test-mp-session-id',
          mparticle_device_id: 'test-mp-device-id',
          mpid: null,
        });
      });

      it('should not send userIdentities if getUserIdentities function does not exist', async () => {
        (window as any).mParticle.Rokt.filters = {
          userAttributeFilters: [],
          filterUserAttributes: function (attributes: any) {
            return attributes;
          },
          filteredUser: {
            getMPID: function () {
              return '123';
            },
            // getUserIdentities is intentionally missing
          },
        };

        (window as any).Rokt.createLauncher = async function () {
          return Promise.resolve({
            selectPlacements: function (options: any) {
              (window as any).mParticle.Rokt.selectPlacementsOptions = options;
              (window as any).mParticle.Rokt.selectPlacementsCalled = true;
            },
          });
        };

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {
            'test-attribute': 'test-value',
          },
        );

        // Wait for attachKit to complete (fires after the full async launcher chain)
        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {},
        });

        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual({
          'test-attribute': 'test-value',
          mparticle_session_id: 'test-mp-session-id',
          mparticle_device_id: 'test-mp-device-id',
          mpid: '123',
        });
      });

      it('should map other userIdentities to emailsha256', async () => {
        (window as any).mParticle.Rokt.filters = {
          userAttributeFilters: [],
          filterUserAttributes: function () {
            return {};
          },
          filteredUser: {
            getMPID: function () {
              return '234';
            },
            getUserIdentities: function () {
              return {
                userIdentities: {
                  customerid: 'customer123',
                  other: 'sha256-test@gmail.com',
                },
              };
            },
          },
        };

        // Set up the createLauncher to properly resolve asynchronously
        (window as any).Rokt.createLauncher = async function () {
          return Promise.resolve({
            selectPlacements: function (options: any) {
              (window as any).mParticle.Rokt.selectPlacementsOptions = options;
              (window as any).mParticle.Rokt.selectPlacementsCalled = true;
            },
          });
        };
        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
            hashedEmailUserIdentityType: 'Other',
          },
          reportService.cb,
          true,
          null,
          {},
        );
        // Wait for attachKit to complete (fires after the full async launcher chain)
        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {},
        });

        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual({
          customerid: 'customer123',
          emailsha256: 'sha256-test@gmail.com',
          mparticle_session_id: 'test-mp-session-id',
          mparticle_device_id: 'test-mp-device-id',
          mpid: '234',
        });
      });

      it('should not set emailsha256 when the mapped source identity is null', async () => {
        // hashedEmailUserIdentityType points at `other`, but `other` is null —
        // the kit must not forward `emailsha256: null` (or any synthesized
        // null value) to the placements payload.
        (window as any).mParticle.Rokt.filters = {
          userAttributeFilters: [],
          filterUserAttributes: function () {
            return {};
          },
          filteredUser: {
            getMPID: function () {
              return '234';
            },
            getUserIdentities: function () {
              return {
                userIdentities: {
                  customerid: 'customer123',
                  other: null,
                },
              };
            },
          },
        };

        (window as any).Rokt.createLauncher = async function () {
          return Promise.resolve({
            selectPlacements: function (options: any) {
              (window as any).mParticle.Rokt.selectPlacementsOptions = options;
              (window as any).mParticle.Rokt.selectPlacementsCalled = true;
            },
          });
        };
        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
            hashedEmailUserIdentityType: 'Other',
          },
          reportService.cb,
          true,
          null,
          {},
        );
        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {},
        });

        const attrs = (window as any).Rokt.selectPlacementsOptions.attributes;
        expect(attrs).toEqual({
          customerid: 'customer123',
          mparticle_session_id: 'test-mp-session-id',
          mparticle_device_id: 'test-mp-device-id',
          mpid: '234',
        });
        expect(attrs).not.toHaveProperty('emailsha256');
        expect(attrs).not.toHaveProperty('other');
      });

      it('should map other to emailsha256 when other is passed through selectPlacements', async () => {
        (window as any).mParticle.Rokt.filters = {
          userAttributeFilters: [],
          filterUserAttributes: function (attributes: any) {
            return attributes;
          },
          filteredUser: {
            getMPID: function () {
              return '123';
            },
            getUserIdentities: function () {
              return {
                userIdentities: {
                  customerid: 'customer123',
                },
              };
            },
          },
        };

        // Set up the createLauncher to properly resolve asynchronously
        (window as any).Rokt.createLauncher = async function () {
          return Promise.resolve({
            selectPlacements: function (options: any) {
              (window as any).mParticle.Rokt.selectPlacementsOptions = options;
              (window as any).mParticle.Rokt.selectPlacementsCalled = true;
            },
          });
        };

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {
            'test-attribute': 'test-value',
          },
        );

        // Wait for attachKit to complete (fires after the full async launcher chain)
        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {
            other: 'other-attribute',
          },
        });

        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual({
          'test-attribute': 'test-value',
          customerid: 'customer123',
          other: 'other-attribute',
          mparticle_session_id: 'test-mp-session-id',
          mparticle_device_id: 'test-mp-device-id',
          mpid: '123',
        });
      });

      it('should pass the attribute `other` in selectPlacements directly to Rokt', async () => {
        (window as any).mParticle.Rokt.filters = {
          userAttributeFilters: [],
          filterUserAttributes: function (attributes: any) {
            return attributes;
          },
          filteredUser: {
            getMPID: function () {
              return '123';
            },
            getUserIdentities: function () {
              return {
                userIdentities: {
                  customerid: 'customer123',
                  other: 'other-id',
                },
              };
            },
          },
        };

        // Set up the createLauncher to properly resolve asynchronously
        (window as any).Rokt.createLauncher = async function () {
          return Promise.resolve({
            selectPlacements: function (options: any) {
              (window as any).mParticle.Rokt.selectPlacementsOptions = options;
              (window as any).mParticle.Rokt.selectPlacementsCalled = true;
            },
          });
        };

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
            hashedEmailUserIdentityType: 'Other',
          },
          reportService.cb,
          true,
          null,
          {
            'test-attribute': 'test-value',
          },
        );

        // Wait for attachKit to complete (fires after the full async launcher chain)
        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {
            other: 'continues-to-exist',
          },
        });

        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual({
          'test-attribute': 'test-value',
          customerid: 'customer123',
          other: 'continues-to-exist',
          emailsha256: 'other-id',
          mparticle_session_id: 'test-mp-session-id',
          mparticle_device_id: 'test-mp-device-id',
          mpid: '123',
        });
      });

      it('should use custom hashedEmailUserIdentityType when provided in settings', async () => {
        (window as any).mParticle.Rokt.filters = {
          userAttributeFilters: [],
          filterUserAttributes: function (attributes: any) {
            return attributes;
          },
          filteredUser: {
            getMPID: function () {
              return '789';
            },
            getUserIdentities: function () {
              return {
                userIdentities: {
                  // Using 'customerid' as the identity type instead of 'other'
                  other5: 'hashed-customer-id-value',
                },
              };
            },
          },
        };

        // Set up the createLauncher to properly resolve asynchronously
        (window as any).Rokt.createLauncher = async function () {
          return Promise.resolve({
            selectPlacements: function (options: any) {
              (window as any).mParticle.Rokt.selectPlacementsOptions = options;
              (window as any).mParticle.Rokt.selectPlacementsCalled = true;
            },
          });
        };

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
            hashedEmailUserIdentityType: 'Other5', // TitleCase from server
          },
          reportService.cb,
          true,
          null,
          {},
        );

        // Wait for attachKit to complete (fires after the full async launcher chain)
        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {
            'test-attribute': 'test-value',
          },
        });

        // Should map customerid from userIdentities to emailsha256 since hashedEmailUserIdentityType was set to 'CustomerID'
        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual({
          'test-attribute': 'test-value',
          emailsha256: 'hashed-customer-id-value', // mapped from customerid in userIdentities
          mparticle_session_id: 'test-mp-session-id',
          mparticle_device_id: 'test-mp-device-id',
          mpid: '789',
        });
      });

      it('should NOT set emailsha256 on final select placements attributes when hashedEmailUserIdentityType is Unassigned', async () => {
        (window as any).mParticle.Rokt.filters = {
          userAttributeFilters: [],
          filterUserAttributes: function (attributes: any) {
            return attributes;
          },
          filteredUser: {
            getMPID: function () {
              return '999';
            },
            getUserIdentities: function () {
              return {
                userIdentities: {
                  // Using lowercase identity name that matches the converted OTHER_IDENTITY
                  other: 'hashed-custom-identity-value',
                },
              };
            },
          },
        };

        // Set up the createLauncher to properly resolve asynchronously
        (window as any).Rokt.createLauncher = async function () {
          return Promise.resolve({
            selectPlacements: function (options: any) {
              (window as any).mParticle.Rokt.selectPlacementsOptions = options;
              (window as any).mParticle.Rokt.selectPlacementsCalled = true;
            },
          });
        };

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
            hashedEmailUserIdentityType: 'Unassigned', // Mixed case from server
          },
          reportService.cb,
          true,
          null,
          {},
        );

        // Wait for attachKit to complete (fires after the full async launcher chain)
        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {
            'test-attr': 'test-value',
          },
        });

        // Should map customidentity from userIdentities to emailsha256 (TitleCase converted to lowercase)
        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual({
          'test-attr': 'test-value',
          other: 'hashed-custom-identity-value',
          mparticle_session_id: 'test-mp-session-id',
          mparticle_device_id: 'test-mp-device-id',
          mpid: '999',
        });
      });

      it('should keep both email and emailsha256 when emailsha256 is passed through selectPlacements and email exists in userIdentities', async () => {
        (window as any).mParticle.Rokt.filters = {
          userAttributeFilters: [],
          filterUserAttributes: function (attributes: any) {
            return attributes;
          },
          filteredUser: {
            getMPID: function () {
              return '456';
            },
            getUserIdentities: function () {
              return {
                userIdentities: {
                  email: 'test@example.com',
                },
              };
            },
          },
        };

        // Set up the createLauncher to properly resolve asynchronously
        (window as any).Rokt.createLauncher = async function () {
          return Promise.resolve({
            selectPlacements: function (options: any) {
              (window as any).mParticle.Rokt.selectPlacementsOptions = options;
              (window as any).mParticle.Rokt.selectPlacementsCalled = true;
            },
          });
        };

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        // Wait for attachKit to complete (fires after the full async launcher chain)
        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {
            emailsha256: 'hashed-email-value',
          },
        });

        // Should keep both email from userIdentities and emailsha256 from selectPlacements
        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual({
          email: 'test@example.com',
          emailsha256: 'hashed-email-value',
          mparticle_session_id: 'test-mp-session-id',
          mparticle_device_id: 'test-mp-device-id',
          mpid: '456',
        });
      });

      it('should keep both email and emailsha256 when both are passed through selectPlacements', async () => {
        (window as any).mParticle.Rokt.filters = {
          userAttributeFilters: [],
          filterUserAttributes: function (attributes: any) {
            return attributes;
          },
          filteredUser: {
            getMPID: function () {
              return '789';
            },
            getUserIdentities: function () {
              return {
                userIdentities: {
                  email: 'identity-email@example.com',
                },
              };
            },
          },
        };

        // Set up the createLauncher to properly resolve asynchronously
        (window as any).Rokt.createLauncher = async function () {
          return Promise.resolve({
            selectPlacements: function (options: any) {
              (window as any).mParticle.Rokt.selectPlacementsOptions = options;
              (window as any).mParticle.Rokt.selectPlacementsCalled = true;
            },
          });
        };

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        // Wait for attachKit to complete (fires after the full async launcher chain)
        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {
            email: 'developer-email@example.com',
            emailsha256: 'hashed-email-value',
          },
        });

        // Should keep both email and emailsha256 since developer explicitly passed both
        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual({
          email: 'developer-email@example.com',
          emailsha256: 'hashed-email-value',
          mparticle_session_id: 'test-mp-session-id',
          mparticle_device_id: 'test-mp-device-id',
          mpid: '789',
        });
      });

      it('should include email in kit.selectPlacements call if not passed, and email exists in userIdentities', async () => {
        (window as any).mParticle.Rokt.filters = {
          userAttributeFilters: [],
          filterUserAttributes: function (attributes: any) {
            return attributes;
          },
          filteredUser: {
            getMPID: function () {
              return '901';
            },
            getUserIdentities: function () {
              return {
                userIdentities: {
                  email: 'identity-email@example.com',
                  customerid: 'customer456',
                },
              };
            },
          },
        };

        // Set up the createLauncher to properly resolve asynchronously
        (window as any).Rokt.createLauncher = async function () {
          return Promise.resolve({
            selectPlacements: function (options: any) {
              (window as any).mParticle.Rokt.selectPlacementsOptions = options;
              (window as any).mParticle.Rokt.selectPlacementsCalled = true;
            },
          });
        };

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        // Wait for attachKit to complete (fires after the full async launcher chain)
        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {
            someAttribute: 'someValue',
          },
        });

        // Should keep email from userIdentities since emailsha256 does not exist
        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual({
          email: 'identity-email@example.com',
          customerid: 'customer456',
          someAttribute: 'someValue',
          mparticle_session_id: 'test-mp-session-id',
          mparticle_device_id: 'test-mp-device-id',
          mpid: '901',
        });
      });

      it('should have both email and emailsha256 in kit.selectPlacements call if both exist on userIdentities, and neither is passed through selectPlacements', async () => {
        (window as any).mParticle.Rokt.filters = {
          userAttributeFilters: [],
          filterUserAttributes: function (attributes: any) {
            return attributes;
          },
          filteredUser: {
            getMPID: function () {
              return '912';
            },
            getUserIdentities: function () {
              return {
                userIdentities: {
                  email: 'identity-email@example.com',
                  other: 'hashed-from-other',
                  customerid: 'customer789',
                },
              };
            },
          },
        };

        // Set up the createLauncher to properly resolve asynchronously
        (window as any).Rokt.createLauncher = async function () {
          return Promise.resolve({
            selectPlacements: function (options: any) {
              (window as any).mParticle.Rokt.selectPlacementsOptions = options;
              (window as any).mParticle.Rokt.selectPlacementsCalled = true;
            },
          });
        };

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
            hashedEmailUserIdentityType: 'Other',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        // Wait for attachKit to complete (fires after the full async launcher chain)
        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {},
        });

        // Should keep both email and emailsha256 since emailsha256 was mapped from other identity (not explicitly passed)
        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual({
          email: 'identity-email@example.com',
          emailsha256: 'hashed-from-other',
          customerid: 'customer789',
          mparticle_session_id: 'test-mp-session-id',
          mparticle_device_id: 'test-mp-device-id',
          mpid: '912',
        });
      });

      it('should keep only email from selectPlacements when no emailsha256 exists', async () => {
        (window as any).mParticle.Rokt.filters = {
          userAttributeFilters: [],
          filterUserAttributes: function (attributes: any) {
            return attributes;
          },
          filteredUser: {
            getMPID: function () {
              return '934';
            },
            getUserIdentities: function () {
              return {
                userIdentities: {
                  customerid: 'customer202',
                },
              };
            },
          },
        };

        // Set up the createLauncher to properly resolve asynchronously
        (window as any).Rokt.createLauncher = async function () {
          return Promise.resolve({
            selectPlacements: function (options: any) {
              (window as any).mParticle.Rokt.selectPlacementsOptions = options;
              (window as any).mParticle.Rokt.selectPlacementsCalled = true;
            },
          });
        };

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        // Wait for attachKit to complete (fires after the full async launcher chain)
        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {
            email: 'developer-email@example.com',
          },
        });

        // Should keep email from selectPlacements since no emailsha256 exists
        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual({
          email: 'developer-email@example.com',
          customerid: 'customer202',
          mparticle_session_id: 'test-mp-session-id',
          mparticle_device_id: 'test-mp-device-id',
          mpid: '934',
        });
      });

      it('should keep only emailsha256 from selectPlacements when no email exists in userIdentities', async () => {
        (window as any).mParticle.Rokt.filters = {
          userAttributeFilters: [],
          filterUserAttributes: function (attributes: any) {
            return attributes;
          },
          filteredUser: {
            getMPID: function () {
              return '945';
            },
            getUserIdentities: function () {
              return {
                userIdentities: {
                  customerid: 'customer303',
                },
              };
            },
          },
        };

        (window as any).Rokt.createLauncher = async function () {
          return Promise.resolve({
            selectPlacements: function (options: any) {
              (window as any).mParticle.Rokt.selectPlacementsOptions = options;
              (window as any).mParticle.Rokt.selectPlacementsCalled = true;
            },
          });
        };

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {
            emailsha256: 'developer-hashed-email',
          },
        });

        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual({
          emailsha256: 'developer-hashed-email',
          customerid: 'customer303',
          mparticle_session_id: 'test-mp-session-id',
          mparticle_device_id: 'test-mp-device-id',
          mpid: '945',
        });
      });

      it('should have nothing when neither email nor emailsha256 exist anywhere', async () => {
        (window as any).mParticle.Rokt.filters = {
          userAttributeFilters: [],
          filterUserAttributes: function (attributes: any) {
            return attributes;
          },
          filteredUser: {
            getMPID: function () {
              return '967';
            },
            getUserIdentities: function () {
              return {
                userIdentities: {
                  customerid: 'customer505',
                },
              };
            },
          },
        };

        (window as any).Rokt.createLauncher = async function () {
          return Promise.resolve({
            selectPlacements: function (options: any) {
              (window as any).mParticle.Rokt.selectPlacementsOptions = options;
              (window as any).mParticle.Rokt.selectPlacementsCalled = true;
            },
          });
        };

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {},
        });

        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual({
          customerid: 'customer505',
          mparticle_session_id: 'test-mp-session-id',
          mparticle_device_id: 'test-mp-device-id',
          mpid: '967',
        });
      });

      it('should keep only emailsha256 from userIdentities when email is not in userIdentities and developer passes nothing', async () => {
        (window as any).mParticle.Rokt.filters = {
          userAttributeFilters: [],
          filterUserAttributes: function (attributes: any) {
            return attributes;
          },
          filteredUser: {
            getMPID: function () {
              return '978';
            },
            getUserIdentities: function () {
              return {
                userIdentities: {
                  other: 'hashed-from-useridentities',
                  customerid: 'customer606',
                },
              };
            },
          },
        };

        (window as any).Rokt.createLauncher = async function () {
          return Promise.resolve({
            selectPlacements: function (options: any) {
              (window as any).mParticle.Rokt.selectPlacementsOptions = options;
              (window as any).mParticle.Rokt.selectPlacementsCalled = true;
            },
          });
        };

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
            hashedEmailUserIdentityType: 'Other',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {},
        });

        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual({
          emailsha256: 'hashed-from-useridentities',
          customerid: 'customer606',
          mparticle_session_id: 'test-mp-session-id',
          mparticle_device_id: 'test-mp-device-id',
          mpid: '978',
        });
      });

      it('should keep both when developer passes both and both exist in userIdentities', async () => {
        (window as any).mParticle.Rokt.filters = {
          userAttributeFilters: [],
          filterUserAttributes: function (attributes: any) {
            return attributes;
          },
          filteredUser: {
            getMPID: function () {
              return '992';
            },
            getUserIdentities: function () {
              return {
                userIdentities: {
                  email: 'useridentity-email@example.com',
                  other: 'hashed-from-useridentities',
                  customerid: 'customer909',
                },
              };
            },
          },
        };

        (window as any).Rokt.createLauncher = async function () {
          return Promise.resolve({
            selectPlacements: function (options: any) {
              (window as any).mParticle.Rokt.selectPlacementsOptions = options;
              (window as any).mParticle.Rokt.selectPlacementsCalled = true;
            },
          });
        };

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
            hashedEmailUserIdentityType: 'Other',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {
            email: 'developer-email@example.com',
            emailsha256: 'developer-hashed-email',
          },
        });

        // Should use developer-passed values for both
        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual({
          email: 'developer-email@example.com',
          emailsha256: 'developer-hashed-email',
          customerid: 'customer909',
          mparticle_session_id: 'test-mp-session-id',
          mparticle_device_id: 'test-mp-device-id',
          mpid: '992',
        });
      });

      it('should NOT map other userIdentities to emailsha256 when the value is an empty string', async () => {
        (window as any).mParticle.Rokt.filters = {
          userAttributeFilters: [],
          filterUserAttributes: function () {
            return {};
          },
          filteredUser: {
            getMPID: function () {
              return '234';
            },
            getUserIdentities: function () {
              return {
                userIdentities: {
                  email: 'test@gmail.com',
                  other: '', // Empty string
                },
              };
            },
          },
        };

        // Set up the createLauncher to properly resolve asynchronously
        (window as any).Rokt.createLauncher = async function () {
          return Promise.resolve({
            selectPlacements: function (options: any) {
              (window as any).mParticle.Rokt.selectPlacementsOptions = options;
              (window as any).mParticle.Rokt.selectPlacementsCalled = true;
            },
          });
        };
        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
            hashedEmailUserIdentityType: 'Other',
          },
          reportService.cb,
          true,
          null,
          {},
        );
        // Wait for attachKit to complete (fires after the full async launcher chain)
        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {},
        });

        // Should NOT include emailsha256 since the other identity value was empty
        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual({
          email: 'test@gmail.com',
          mparticle_session_id: 'test-mp-session-id',
          mparticle_device_id: 'test-mp-device-id',
          mpid: '234',
        });
      });

      it('should NOT map other userIdentities to emailsha256 when the value is null', async () => {
        (window as any).mParticle.Rokt.filters = {
          userAttributeFilters: [],
          filterUserAttributes: function () {
            return {};
          },
          filteredUser: {
            getMPID: function () {
              return '345';
            },
            getUserIdentities: function () {
              return {
                userIdentities: {
                  email: 'test@gmail.com',
                  other: null, // Null value
                },
              };
            },
          },
        };

        // Set up the createLauncher to properly resolve asynchronously
        (window as any).Rokt.createLauncher = async function () {
          return Promise.resolve({
            selectPlacements: function (options: any) {
              (window as any).mParticle.Rokt.selectPlacementsOptions = options;
              (window as any).mParticle.Rokt.selectPlacementsCalled = true;
            },
          });
        };
        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
            hashedEmailUserIdentityType: 'Other',
          },
          reportService.cb,
          true,
          null,
          {},
        );
        // Wait for attachKit to complete (fires after the full async launcher chain)
        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {},
        });

        // Should NOT include emailsha256 since the other identity value was null
        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual({
          email: 'test@gmail.com',
          mparticle_session_id: 'test-mp-session-id',
          mparticle_device_id: 'test-mp-device-id',
          mpid: '345',
        });
      });

      it('should NOT map other userIdentities to emailsha256 when the value is undefined', async () => {
        (window as any).mParticle.Rokt.filters = {
          userAttributeFilters: [],
          filterUserAttributes: function () {
            return {};
          },
          filteredUser: {
            getMPID: function () {
              return '456';
            },
            getUserIdentities: function () {
              return {
                userIdentities: {
                  email: 'test@gmail.com',
                  other: undefined, // Undefined value
                },
              };
            },
          },
        };

        // Set up the createLauncher to properly resolve asynchronously
        (window as any).Rokt.createLauncher = async function () {
          return Promise.resolve({
            selectPlacements: function (options: any) {
              (window as any).mParticle.Rokt.selectPlacementsOptions = options;
              (window as any).mParticle.Rokt.selectPlacementsCalled = true;
            },
          });
        };
        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
            hashedEmailUserIdentityType: 'Other',
          },
          reportService.cb,
          true,
          null,
          {},
        );
        // Wait for attachKit to complete (fires after the full async launcher chain)
        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {},
        });

        // Should NOT include emailsha256 since the other identity value was undefined
        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual({
          email: 'test@gmail.com',
          mparticle_session_id: 'test-mp-session-id',
          mparticle_device_id: 'test-mp-device-id',
          mpid: '456',
        });
      });

      it('should NOT map other userIdentities to emailsha256 when the value is 0', async () => {
        (window as any).mParticle.Rokt.filters = {
          userAttributeFilters: [],
          filterUserAttributes: function () {
            return {};
          },
          filteredUser: {
            getMPID: function () {
              return '567';
            },
            getUserIdentities: function () {
              return {
                userIdentities: {
                  email: 'test@gmail.com',
                  other: 0, // Zero value
                },
              };
            },
          },
        };

        // Set up the createLauncher to properly resolve asynchronously
        (window as any).Rokt.createLauncher = async function () {
          return Promise.resolve({
            selectPlacements: function (options: any) {
              (window as any).mParticle.Rokt.selectPlacementsOptions = options;
              (window as any).mParticle.Rokt.selectPlacementsCalled = true;
            },
          });
        };
        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
            hashedEmailUserIdentityType: 'Other',
          },
          reportService.cb,
          true,
          null,
          {},
        );
        // Wait for attachKit to complete (fires after the full async launcher chain)
        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {},
        });

        // Should NOT include emailsha256 since the other identity value was 0
        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual({
          email: 'test@gmail.com',
          mparticle_session_id: 'test-mp-session-id',
          mparticle_device_id: 'test-mp-device-id',
          mpid: '567',
        });
      });

      it('should NOT map other userIdentities to emailsha256 when the value is false', async () => {
        (window as any).mParticle.Rokt.filters = {
          userAttributeFilters: [],
          filterUserAttributes: function () {
            return {};
          },
          filteredUser: {
            getMPID: function () {
              return '678';
            },
            getUserIdentities: function () {
              return {
                userIdentities: {
                  email: 'test@gmail.com',
                  other: false, // False value
                },
              };
            },
          },
        };

        // Set up the createLauncher to properly resolve asynchronously
        (window as any).Rokt.createLauncher = async function () {
          return Promise.resolve({
            selectPlacements: function (options: any) {
              (window as any).mParticle.Rokt.selectPlacementsOptions = options;
              (window as any).mParticle.Rokt.selectPlacementsCalled = true;
            },
          });
        };
        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
            hashedEmailUserIdentityType: 'Other',
          },
          reportService.cb,
          true,
          null,
          {},
        );
        // Wait for attachKit to complete (fires after the full async launcher chain)
        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {},
        });

        // Should NOT include emailsha256 since the other identity value was false
        expect((window as any).Rokt.selectPlacementsOptions.attributes).toEqual({
          email: 'test@gmail.com',
          mparticle_session_id: 'test-mp-session-id',
          mparticle_device_id: 'test-mp-device-id',
          mpid: '678',
        });
      });
    });

    describe('#logSelectPlacementsEvent', () => {
      it('should log a custom event', async () => {
        (window as any).Rokt.createLauncher = async function () {
          return Promise.resolve({
            selectPlacements: function () {
              return Promise.resolve({
                context: {
                  sessionId: Promise.resolve('rokt-session-abc'),
                },
              });
            },
          });
        };

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {
            'cached-user-attr': 'cached-value',
          },
        );

        await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {
            'new-attr': 'new-value',
          },
        });

        await waitForCondition(() => mParticle.loggedEvents.length > 0);

        expect(mParticle.loggedEvents.length).toBe(1);
        expect(mParticle.loggedEvents[0].eventName).toBe('selectPlacements');
        expect(mParticle.loggedEvents[0].eventType).toBe(8); // EventType.Other

        const eventAttributes = mParticle.loggedEvents[0].eventAttributes;
        expect(eventAttributes).toHaveProperty('mpid');
      });

      it('should include merged user attributes, identities, and mpid', async () => {
        (window as any).Rokt.createLauncher = async function () {
          return Promise.resolve({
            selectPlacements: function () {
              return Promise.resolve({
                context: {
                  sessionId: Promise.resolve('rokt-session-abc'),
                },
              });
            },
          });
        };

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {
            'cached-user-attr': 'cached-value',
          },
        );

        await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {
            'new-attr': 'new-value',
          },
        });

        await waitForCondition(() => mParticle.loggedEvents.length > 0);

        const eventAttributes = mParticle.loggedEvents[0].eventAttributes;

        // eventAttributes should include merged attributes and mpid directly
        expect(eventAttributes).toHaveProperty('mpid', '123');
        expect(eventAttributes).toHaveProperty('new-attr', 'new-value');
        expect(eventAttributes).toHaveProperty('cached-user-attr', 'cached-value');
      });

      it('should send paypalpayerid to the launcher and leave it out of the logged event', async () => {
        let launcherAttributes: Record<string, unknown> | undefined;
        (window as any).Rokt.createLauncher = async function () {
          return Promise.resolve({
            selectPlacements: function (options: Record<string, unknown>) {
              launcherAttributes = options.attributes as Record<string, unknown>;
              return Promise.resolve({
                context: {
                  sessionId: Promise.resolve('rokt-session-abc'),
                },
              });
            },
          });
        };

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {
            'new-attr': 'new-value',
            paypalpayerid: 'PAYERID123',
            PayPalPayerID: 'PAYERID456',
          },
        });

        await waitForCondition(() => mParticle.loggedEvents.length > 0);

        expect(launcherAttributes).toHaveProperty('paypalpayerid', 'PAYERID123');
        expect(launcherAttributes).toHaveProperty('PayPalPayerID', 'PAYERID456');

        const eventAttributes = mParticle.loggedEvents[0].eventAttributes;
        expect(eventAttributes).toHaveProperty('new-attr', 'new-value');
        expect(eventAttributes).not.toHaveProperty('paypalpayerid');
        expect(eventAttributes).not.toHaveProperty('PayPalPayerID');
      });

      it('should log event when sessionId promise rejects', async () => {
        (window as any).Rokt.createLauncher = async function () {
          return Promise.resolve({
            selectPlacements: function () {
              return Promise.resolve({
                context: {
                  sessionId: Promise.reject(new Error('session id failed')),
                },
              });
            },
          });
        };

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {
            'cached-user-attr': 'cached-value',
          },
        );

        await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {
            'new-attr': 'new-value',
          },
        });

        await waitForCondition(() => mParticle.loggedEvents.length > 0);

        expect(mParticle.loggedEvents.length).toBe(1);
        expect(mParticle.loggedEvents[0].eventName).toBe('selectPlacements');
      });

      it('should log event when selection has no sessionId', async () => {
        (window as any).Rokt.createLauncher = async function () {
          return Promise.resolve({
            selectPlacements: function () {
              return Promise.resolve({
                context: {},
              });
            },
          });
        };

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {
            'cached-user-attr': 'cached-value',
          },
        );

        await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {
            'new-attr': 'new-value',
          },
        });

        await waitForCondition(() => mParticle.loggedEvents.length > 0);

        expect(mParticle.loggedEvents.length).toBe(1);
        expect(mParticle.loggedEvents[0].eventName).toBe('selectPlacements');
      });

      it('should log event when selectPlacements promise rejects', async () => {
        (window as any).Rokt.createLauncher = async function () {
          return Promise.resolve({
            selectPlacements: function () {
              return Promise.reject(new Error('selection failed'));
            },
          });
        };

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {
            'cached-user-attr': 'cached-value',
          },
        );

        await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);

        try {
          await (window as any).mParticle.forwarder.selectPlacements({
            identifier: 'test-placement',
            attributes: {
              'new-attr': 'new-value',
            },
          });
        } catch (_e) {
          // Expected rejection from selectPlacements
        }

        await waitForCondition(() => mParticle.loggedEvents.length > 0);

        expect(mParticle.loggedEvents.length).toBe(1);
        expect(mParticle.loggedEvents[0].eventName).toBe('selectPlacements');
      });

      it('should log event when selectPlacements returns a non-thenable value', async () => {
        (window as any).Rokt.createLauncher = async function () {
          return Promise.resolve({
            selectPlacements: function () {
              // Returns a non-thenable (no .then method)
              return undefined;
            },
          });
        };

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {
            'cached-user-attr': 'cached-value',
          },
        );

        await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {
            'new-attr': 'new-value',
          },
        });

        await waitForCondition(() => mParticle.loggedEvents.length > 0);

        expect(mParticle.loggedEvents.length).toBe(1);
        expect(mParticle.loggedEvents[0].eventName).toBe('selectPlacements');
      });

      it('should skip logging when mParticle.logEvent is not available', async () => {
        const originalLogEvent = (window as any).mParticle.logEvent;
        (window as any).mParticle.logEvent = undefined;

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: 'test-placement',
          attributes: {
            attr: 'value',
          },
        });

        expect((window as any).Rokt.selectPlacementsCalled).toBe(true);
        expect(mParticle.loggedEvents.length).toBe(0);
        (window as any).mParticle.logEvent = originalLogEvent;
      });
    });

    describe('placement engagement clicks', () => {
      let listeners: Record<string, Array<(event?: any) => void>>;
      // The envelope a launcher selection's `on` delivers to its subscribers.
      const emit = (eventName: string, placementId = 'p1', body?: unknown) =>
        (listeners[eventName] || []).forEach((callback) =>
          callback({ event: eventName, body, placement: { id: placementId } }),
        );
      const clicks = () => mParticle.loggedEvents.filter((e: any) => e.eventName === 'Auto Button Click');

      beforeEach(() => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
      });
      afterEach(() => {
        delete (window as any).mParticle._Store.SDKConfig;
        delete (window as any).mParticle.Rokt.areAutoLinkClicksForwarded;
        vi.useRealTimers();
      });

      const setUp = async (selection?: Record<string, unknown>) => {
        listeners = {};
        (window as any).mParticle.Rokt.isCheckoutIntentLive = () => true;
        (window as any).mParticle._Store.SDKConfig = { flags: { autoLinkTracking: true } };
        (window as any).mParticle.Rokt.areAutoLinkClicksForwarded = () => true;
        (window as any).Rokt.createLauncher = async () => ({
          selectPlacements: () =>
            Promise.resolve(
              selection || {
                on: (eventName: string) => ({
                  subscribe: (callback: (event?: any) => void) => {
                    (listeners[eventName] = listeners[eventName] || []).push(callback);
                  },
                }),
              },
            ),
        });
        await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});
        await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);
        await (window as any).mParticle.forwarder.selectPlacements({ identifier: 'test-placement', attributes: {} });
        await waitForCondition(() => Object.keys(listeners).length === 4);
      };

      it('logs a positive press once, as an auto button click marked as a placement click', async () => {
        await setUp();

        emit('OFFER_ENGAGEMENT');
        emit('POSITIVE_ENGAGEMENT');
        vi.advanceTimersByTime(600);

        expect(clicks()).toEqual([
          {
            eventName: 'Auto Button Click',
            eventType: 8,
            eventAttributes: {
              is_auto_button_click: true,
              is_rokt_placement_click: true,
              element: 'button',
              type: 'button',
              label_source: 'rokt_placement',
              hostname: window.location.hostname,
              rokt_response: 'positive',
            },
          },
        ]);
        expect(clicks()[0].eventAttributes).not.toHaveProperty('rokt_placement_id');
      });

      it('logs a press with no positive response as negative', async () => {
        await setUp();

        emit('OFFER_ENGAGEMENT');
        vi.advanceTimersByTime(499);
        expect(clicks()).toHaveLength(0);
        vi.advanceTimersByTime(1);

        expect(clicks().map((e: any) => e.eventAttributes.rokt_response)).toEqual(['negative']);
      });

      it('logs a pending negative press before the close that follows it', async () => {
        await setUp();

        emit('OFFER_ENGAGEMENT');
        emit('PLACEMENT_CLOSED');
        vi.advanceTimersByTime(600);

        expect(clicks().map((e: any) => e.eventAttributes.rokt_response)).toEqual(['negative', 'close']);
      });

      it('pairs presses by placement', async () => {
        await setUp();

        emit('OFFER_ENGAGEMENT', 'p1');
        emit('OFFER_ENGAGEMENT', 'p2');
        emit('POSITIVE_ENGAGEMENT', 'p2');
        vi.advanceTimersByTime(600);

        const ruleClicks = mParticle.loggedForwardingRuleEvents.filter(
          (e: any) => e.eventName === 'Auto Button Click',
        );
        expect(
          ruleClicks.map((e: any) => [
            e.forwardingRuleAttributes.rokt_placement_id,
            e.eventAttributes.rokt_response,
          ]),
        ).toEqual([
          ['p2', 'positive'],
          ['p1', 'negative'],
        ]);
        clicks().forEach((e: any) => {
          expect(e.eventAttributes).not.toHaveProperty('rokt_placement_id');
        });
      });

      it('pairs presses and closes the selection replays from before it subscribed', async () => {
        // Like the launcher: each on() takes its own events from the pool a microtask later, and
        // leaves the rest for the next one.
        let pool = [
          { event: 'OFFER_ENGAGEMENT', placement: { id: 'p1' } },
          { event: 'POSITIVE_ENGAGEMENT', placement: { id: 'p1' } },
          { event: 'OFFER_ENGAGEMENT', placement: { id: 'p2' } },
          { event: 'PLACEMENT_CLOSED', placement: { id: 'p2' } },
        ];
        const replaying = {
          on: (eventName: string) => ({
            subscribe: (callback: (event?: any) => void) => {
              (listeners[eventName] = listeners[eventName] || []).push(callback);
              Promise.resolve().then(() => {
                pool.filter((e) => e.event === eventName).forEach(callback);
                pool = pool.filter((e) => e.event !== eventName);
              });
            },
          }),
        };
        await setUp(replaying);
        await waitForCondition(() => pool.length === 0);
        vi.advanceTimersByTime(600);

        const ruleClicks = mParticle.loggedForwardingRuleEvents.filter(
          (e: any) => e.eventName === 'Auto Button Click',
        );
        expect(
          ruleClicks.map((e: any) => [
            e.forwardingRuleAttributes.rokt_placement_id,
            e.eventAttributes.rokt_response,
          ]),
        ).toEqual([
          ['p1', 'positive'],
          ['p2', 'negative'],
          ['p2', 'close'],
        ]);
        clicks().forEach((e: any) => {
          expect(e.eventAttributes).not.toHaveProperty('rokt_placement_id');
        });
      });

      it('logs two replayed positive presses on one placement as two positive clicks', async () => {
        let pool = [
          { event: 'OFFER_ENGAGEMENT', placement: { id: 'p1' } },
          { event: 'OFFER_ENGAGEMENT', placement: { id: 'p1' } },
          { event: 'POSITIVE_ENGAGEMENT', placement: { id: 'p1' } },
          { event: 'POSITIVE_ENGAGEMENT', placement: { id: 'p1' } },
        ];
        const replaying = {
          on: (eventName: string) => ({
            subscribe: (callback: (event?: any) => void) => {
              (listeners[eventName] = listeners[eventName] || []).push(callback);
              Promise.resolve().then(() => {
                pool.filter((e) => e.event === eventName).forEach(callback);
                pool = pool.filter((e) => e.event !== eventName);
              });
            },
          }),
        };
        await setUp(replaying);
        await waitForCondition(() => pool.length === 0);
        vi.advanceTimersByTime(600);

        expect(clicks().map((e: any) => e.eventAttributes.rokt_response)).toEqual(['positive', 'positive']);
      });

      it('logs each of two quick negative presses on one placement', async () => {
        await setUp();

        emit('OFFER_ENGAGEMENT');
        emit('OFFER_ENGAGEMENT');
        vi.advanceTimersByTime(600);

        expect(clicks().map((e: any) => e.eventAttributes.rokt_response)).toEqual(['negative', 'negative']);
      });

      it('subscribes to nothing for a pre-selection call', async () => {
        const on = vi.fn();
        let resolved = false;
        (window as any).Rokt.createLauncher = async () => ({
          selectPlacements: () => {
            resolved = true;
            return Promise.resolve({ on });
          },
        });
        await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});
        await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);
        await (window as any).mParticle.forwarder.selectPlacements({ identifier: 'test-placement', attributes: {}, preselect: true });
        await waitForCondition(() => resolved);
        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(on).not.toHaveBeenCalled();
      });

      it('logs a link pressed inside a placement as an auto link click with its domain', async () => {
        await setUp();

        emit('LINK_ENGAGEMENT', 'p1', { domain: 'Example.COM' });

        const links = mParticle.loggedEvents.filter((e: any) => e.eventName === 'Auto Link Click');
        expect(links).toHaveLength(1);
        expect(links[0].eventType).toBe(8); // EventType.Other
        expect(links[0].eventAttributes).toEqual({
          is_auto_link_click: true,
          is_rokt_placement_click: true,
          element: 'link',
          type: 'link',
          label_source: 'rokt_placement',
          hostname: window.location.hostname,
          link_type: 'external',
          link_domain: 'example.com',
        });
        expect(links[0].eventAttributes).not.toHaveProperty('rokt_placement_id');
        expect(clicks()).toHaveLength(0);
      });

      it('passes rokt_placement_id privately to forwarding rules on placement clicks while keeping shared telemetry clean', async () => {
        const privateLogSpy = vi.fn();
        const originalGetInstance = (window as any).mParticle.getInstance;
        const baseInstance = originalGetInstance();
        (window as any).mParticle.getInstance = () => ({
          ...baseInstance,
          _logEventWithForwardingRuleAttributes: privateLogSpy,
        });

        try {
          await setUp();

          emit('OFFER_ENGAGEMENT', 'p1');
          emit('POSITIVE_ENGAGEMENT', 'p1');
          emit('LINK_ENGAGEMENT', 'p1', { domain: 'example.com' });

          const buttonCall = privateLogSpy.mock.calls.find((c: any[]) => c[0] === 'Auto Button Click');
          const linkCall = privateLogSpy.mock.calls.find((c: any[]) => c[0] === 'Auto Link Click');

          expect(buttonCall).toBeDefined();
          expect(buttonCall![2]).not.toHaveProperty('rokt_placement_id');
          expect(buttonCall![2]).toMatchObject({
            is_rokt_placement_click: true,
            label_source: 'rokt_placement',
            rokt_response: 'positive',
          });
          expect(buttonCall![3]).toMatchObject({
            is_rokt_placement_click: true,
            label_source: 'rokt_placement',
            rokt_response: 'positive',
            rokt_placement_id: 'p1',
          });

          expect(linkCall).toBeDefined();
          expect(linkCall![2]).not.toHaveProperty('rokt_placement_id');
          expect(linkCall![2]).toMatchObject({
            is_rokt_placement_click: true,
            label_source: 'rokt_placement',
            link_domain: 'example.com',
          });
          expect(linkCall![3]).toMatchObject({
            is_rokt_placement_click: true,
            label_source: 'rokt_placement',
            link_domain: 'example.com',
            rokt_placement_id: 'p1',
          });
        } finally {
          (window as any).mParticle.getInstance = originalGetInstance;
        }
      });

      it('falls back to logEvent with rokt_placement_id on older core lacking _logEventWithForwardingRuleAttributes', async () => {
        const originalGetInstance = (window as any).mParticle.getInstance;
        const baseInstance = originalGetInstance();
        const olderCoreInstance = { ...baseInstance };
        delete olderCoreInstance._logEventWithForwardingRuleAttributes;
        (window as any).mParticle.getInstance = () => olderCoreInstance;

        try {
          await setUp();

          emit('OFFER_ENGAGEMENT', 'p1');
          emit('POSITIVE_ENGAGEMENT', 'p1');
          emit('LINK_ENGAGEMENT', 'p1', { domain: 'example.com' });

          const buttonEvents = clicks();
          const linkEvents = mParticle.loggedEvents.filter((e: any) => e.eventName === 'Auto Link Click');

          expect(buttonEvents).toHaveLength(1);
          expect(buttonEvents[0].eventAttributes).toMatchObject({
            is_rokt_placement_click: true,
            label_source: 'rokt_placement',
            rokt_response: 'positive',
            rokt_placement_id: 'p1',
          });

          expect(linkEvents).toHaveLength(1);
          expect(linkEvents[0].eventAttributes).toMatchObject({
            is_rokt_placement_click: true,
            label_source: 'rokt_placement',
            link_domain: 'example.com',
            rokt_placement_id: 'p1',
          });

          expect(mParticle.loggedForwardingRuleEvents).toHaveLength(0);
        } finally {
          (window as any).mParticle.getInstance = originalGetInstance;
        }
      });

      it.each([
        ['a path', 'example.com/offer?rclid=abc'],
        ['a port', 'example.com:8080'],
        ['not a string', { host: 'example.com' }],
        ['too long', `${'a'.repeat(250)}.com`],
      ])('logs a placement link without a domain that has %s', async (_, domain) => {
        await setUp();

        emit('LINK_ENGAGEMENT', 'p1', { domain });

        const links = mParticle.loggedEvents.filter((e: any) => e.eventName === 'Auto Link Click');
        expect(links).toHaveLength(1);
        expect(links[0].eventAttributes).not.toHaveProperty('link_domain');
      });

      it('logs no placement link while auto button tracking is off or suppressed', async () => {
        await setUp();
        (window as any).mParticle.Rokt.isCheckoutIntentLive = () => false;

        emit('LINK_ENGAGEMENT', 'p1', { domain: 'example.com' });

        expect(mParticle.loggedEvents.filter((e: any) => e.eventName === 'Auto Link Click')).toHaveLength(0);
      });

      it('logs no placement link when auto link tracking is off even if link forwarding reads true', async () => {
        await setUp();
        (window as any).mParticle._Store.SDKConfig = { flags: { autoLinkTracking: false } };
        (window as any).mParticle.Rokt.areAutoLinkClicksForwarded = () => true;

        emit('LINK_ENGAGEMENT', 'p1', { domain: 'example.com' });

        expect(mParticle.loggedEvents.filter((e: any) => e.eventName === 'Auto Link Click')).toHaveLength(0);
      });

      it('logs placement links on an older core without areAutoLinkClicksForwarded only when autoLinkTracking is on', async () => {
        await setUp();
        const rokt = (window as any).mParticle.Rokt;
        const instance = (window as any).mParticle.getInstance();
        const originalStore = instance._Store;
        delete rokt.areAutoLinkClicksForwarded;

        try {
          instance._Store = { SDKConfig: { flags: { autoLinkTracking: false } } };
          emit('LINK_ENGAGEMENT', 'p1', { domain: 'example.com' });
          expect(mParticle.loggedEvents.filter((e: any) => e.eventName === 'Auto Link Click')).toHaveLength(0);

          instance._Store = { SDKConfig: { flags: { autoLinkTracking: true } } };
          emit('LINK_ENGAGEMENT', 'p1', { domain: 'example.com' });
          expect(mParticle.loggedEvents.filter((e: any) => e.eventName === 'Auto Link Click')).toHaveLength(1);
        } finally {
          instance._Store = originalStore;
        }
      });

      it('logs no placement link when auto link clicks are not forwarded', async () => {
        await setUp();
        const rokt = (window as any).mParticle.Rokt;
        const original = rokt.areAutoLinkClicksForwarded;
        rokt.areAutoLinkClicksForwarded = () => false;

        emit('LINK_ENGAGEMENT', 'p1', { domain: 'example.com' });

        expect(mParticle.loggedEvents.filter((e: any) => e.eventName === 'Auto Link Click')).toHaveLength(0);
        rokt.areAutoLinkClicksForwarded = original;
      });

      it('logs no placement link once the kit may no longer forward', async () => {
        await setUp();
        const original = (window as any).mParticle._getActiveForwarders;
        (window as any).mParticle._getActiveForwarders = () => [];

        emit('LINK_ENGAGEMENT', 'p1', { domain: 'example.com' });

        expect(mParticle.loggedEvents.filter((e: any) => e.eventName === 'Auto Link Click')).toHaveLength(0);
        (window as any).mParticle._getActiveForwarders = original;
      });

      it('never logs a press made while suppressed, even after tracking resumes before its timer', async () => {
        await setUp();
        (window as any).mParticle.Rokt.isCheckoutIntentLive = () => false;

        emit('OFFER_ENGAGEMENT');
        (window as any).mParticle.Rokt.isCheckoutIntentLive = () => true;
        emit('POSITIVE_ENGAGEMENT');
        vi.advanceTimersByTime(600);

        expect(clicks()).toHaveLength(0);
      });

      it('never logs a press made while the kit may not forward, even after forwarding resumes', async () => {
        await setUp();
        const original = (window as any).mParticle._getActiveForwarders;
        (window as any).mParticle._getActiveForwarders = () => [];

        emit('OFFER_ENGAGEMENT');
        (window as any).mParticle._getActiveForwarders = original;
        emit('POSITIVE_ENGAGEMENT');
        vi.advanceTimersByTime(600);

        expect(clicks()).toHaveLength(0);
      });

      it('logs no negative press when tracking is suppressed while it waits', async () => {
        await setUp();

        emit('OFFER_ENGAGEMENT');
        (window as any).mParticle.Rokt.isCheckoutIntentLive = () => false;
        vi.advanceTimersByTime(600);

        expect(clicks()).toHaveLength(0);
      });

      it('logs nothing while auto button tracking is off or suppressed', async () => {
        await setUp();
        (window as any).mParticle.Rokt.isCheckoutIntentLive = () => false;

        emit('POSITIVE_ENGAGEMENT');
        emit('PLACEMENT_CLOSED');

        expect(clicks()).toHaveLength(0);
      });

      it('logs nothing once the kit may no longer forward', async () => {
        await setUp();
        const original = (window as any).mParticle._getActiveForwarders;
        (window as any).mParticle._getActiveForwarders = () => [];

        emit('POSITIVE_ENGAGEMENT');

        expect(clicks()).toHaveLength(0);
        (window as any).mParticle._getActiveForwarders = original;
      });

      it('still logs the selection when subscribing throws', async () => {
        const on = vi.fn(() => {
          throw new Error('boom');
        });
        (window as any).Rokt.createLauncher = async () => ({ selectPlacements: () => Promise.resolve({ on }) });
        await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});
        await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);
        await (window as any).mParticle.forwarder.selectPlacements({ identifier: 'test-placement', attributes: {} });
        await waitForCondition(() => mParticle.loggedEvents.length > 0);

        expect(on).toHaveBeenCalled();
        expect(mParticle.loggedEvents.map((e: any) => e.eventName)).toEqual(['selectPlacements']);
      });

      it('still logs the selection with a launcher whose selection has no events', async () => {
        listeners = { a: [], b: [], c: [] };
        (window as any).Rokt.createLauncher = async () => ({ selectPlacements: () => Promise.resolve({}) });
        await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});
        await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);
        await (window as any).mParticle.forwarder.selectPlacements({ identifier: 'test-placement', attributes: {} });
        await waitForCondition(() => mParticle.loggedEvents.length > 0);

        expect(mParticle.loggedEvents.map((e: any) => e.eventName)).toEqual(['selectPlacements']);
      });
    });
  });

  describe('#use', () => {
    beforeEach(() => {
      (window as any).Rokt = new (MockRoktForwarder as any)();
      (window as any).mParticle.Rokt = (window as any).Rokt;
      (window as any).mParticle.Rokt.attachKitCalled = false;
      (window as any).mParticle.Rokt.attachKit = async (kit: any) => {
        (window as any).mParticle.Rokt.attachKitCalled = true;
        (window as any).mParticle.Rokt.kit = kit;
        Promise.resolve();
      };
    });

    it('should call launcher.use with the provided extension name when fully initialized', async () => {
      (window as any).mParticle.forwarder.isInitialized = true;
      (window as any).mParticle.forwarder.launcher = {
        use: function (name: any) {
          (window as any).Rokt.useCalled = true;
          (window as any).Rokt.useName = name;
          return Promise.resolve({});
        },
      };

      await (window as any).mParticle.forwarder.use('ThankYouPageJourney');

      expect((window as any).Rokt.useCalled).toBe(true);
      expect((window as any).Rokt.useName).toBe('ThankYouPageJourney');
    });

    it('should reject when called before initialization', async () => {
      (window as any).mParticle.forwarder.isInitialized = false;

      try {
        await (window as any).mParticle.forwarder.use('ThankYouPageJourney');
      } catch (error: any) {
        expect(error.message).toBe('Rokt Kit: Not initialized');
      }
    });

    it('should log an error when called before initialization', async () => {
      const originalConsoleError = window.console.error;
      let errorLogged = false;
      let errorMessage = null;
      window.console.error = function (message: any) {
        errorLogged = true;
        errorMessage = message;
      };

      (window as any).mParticle.forwarder.isInitialized = false;
      (window as any).mParticle.forwarder.launcher = null;

      try {
        await (window as any).mParticle.forwarder.use('ThankYouPageJourney');
        throw new Error('Expected promise to reject');
      } catch (error: any) {
        expect(error.message).toBe('Rokt Kit: Not initialized');
      } finally {
        window.console.error = originalConsoleError;
      }

      expect(errorLogged).toBe(true);
      expect(errorMessage).toBe('Rokt Kit: Not initialized');
    });

    it('should reject when extension name is invalid', async () => {
      (window as any).mParticle.forwarder.isInitialized = true;
      (window as any).mParticle.forwarder.launcher = {
        use: function () {
          return Promise.resolve({});
        },
      };

      try {
        await (window as any).mParticle.forwarder.use(123);
      } catch (error: any) {
        expect(error.message).toBe('Rokt Kit: Invalid extension name');
      }
    });

    it('should log an error when kit is initialized but launcher is missing', async () => {
      const originalConsoleError = window.console.error;
      let errorLogged = false;
      let errorMessage = null;
      window.console.error = function (message: any) {
        errorLogged = true;
        errorMessage = message;
      };

      (window as any).mParticle.forwarder.isInitialized = true;
      (window as any).mParticle.forwarder.launcher = null;

      try {
        await (window as any).mParticle.forwarder.use('ThankYouPageJourney');
        throw new Error('Expected promise to reject');
      } catch (error: any) {
        expect(error.message).toBe('Rokt Kit: Not initialized');
      } finally {
        window.console.error = originalConsoleError;
      }
      expect(errorLogged).toBe(true);
      expect(errorMessage).toBe('Rokt Kit: Not initialized');
    });

    it('should call launcher.use after init (test mode) and attach', async () => {
      (window as any).mParticle.Rokt.attachKitCalled = false;
      (window as any).mParticle.Rokt.attachKit = async (kit: any) => {
        (window as any).mParticle.Rokt.attachKitCalled = true;
        (window as any).mParticle.Rokt.kit = kit;
        Promise.resolve();
      };

      (window as any).Rokt.createLauncher = async function () {
        return Promise.resolve({
          use: function (name: any) {
            (window as any).Rokt.useCalled = true;
            (window as any).Rokt.useName = name;
            return Promise.resolve({});
          },
        });
      };

      await (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
        },
        reportService.cb,
        true,
        null,
        {},
      );

      await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

      await (window as any).mParticle.forwarder.use('ThankYouPageJourney');

      expect((window as any).Rokt.useCalled).toBe(true);
      expect((window as any).Rokt.useName).toBe('ThankYouPageJourney');
    });
  });

  describe('#terminate', () => {
    interface TerminateTestLauncher {
      id?: number;
      terminate: () => Promise<void>;
      selectPlacements?: (options: Record<string, unknown>) => unknown;
    }

    interface TerminateTestKit {
      isInitialized: boolean;
      launcher: TerminateTestLauncher | null;
      terminate: () => Promise<void>;
      init: (
        settings: Record<string, unknown>,
        service: unknown,
        testMode: boolean,
        trackerId: null,
        filteredUserAttributes: Record<string, unknown>,
      ) => string;
      selectPlacements: (options: Record<string, unknown>) => unknown;
    }

    interface TerminateTestRokt {
      currentLauncher?: TerminateTestLauncher;
      createLauncher: (options?: Record<string, unknown>) => Promise<TerminateTestLauncher>;
      attachKitCalled: boolean;
      attachKit: (kit: TerminateTestKit) => Promise<void>;
      kit?: TerminateTestKit;
      filters?: {
        userAttributesFilters: unknown[];
        filterUserAttributes: (attributes: Record<string, unknown>) => Record<string, unknown>;
        filteredUser: { getMPID: () => string };
      };
      selectPlacementsCalled?: boolean;
      selectPlacementsLauncherId?: number;
      selectPlacementsOptions?: Record<string, unknown>;
    }

    interface TerminateTestWindow {
      Rokt: TerminateTestRokt;
      mParticle: {
        Rokt: TerminateTestRokt;
        forwarder: TerminateTestKit;
      };
    }

    function tw(): TerminateTestWindow {
      return window as unknown as TerminateTestWindow;
    }

    beforeEach(() => {
      const rokt = new MockRoktForwarder() as unknown as TerminateTestRokt;
      tw().Rokt = rokt;
      tw().mParticle.Rokt = rokt;
      tw().mParticle.Rokt.attachKitCalled = false;
      tw().mParticle.Rokt.attachKit = async (kit: TerminateTestKit) => {
        tw().mParticle.Rokt.attachKitCalled = true;
        tw().mParticle.Rokt.kit = kit;
      };
    });

    it('should call launcher.terminate when fully initialized', async () => {
      let terminateCalled = false;
      tw().mParticle.forwarder.isInitialized = true;
      tw().mParticle.forwarder.launcher = {
        terminate: function () {
          terminateCalled = true;
          return Promise.resolve();
        },
      };

      await tw().mParticle.forwarder.terminate();

      expect(terminateCalled).toBe(true);
    });

    it('should return the promise from launcher.terminate', async () => {
      let resolved = false;
      tw().mParticle.forwarder.isInitialized = true;
      tw().mParticle.forwarder.launcher = {
        terminate: () => new Promise<void>((resolve) => setTimeout(resolve, 0)),
      };

      await tw()
        .mParticle.forwarder.terminate()
        .then(() => {
          resolved = true;
        });

      expect(resolved).toBe(true);
    });

    it('should resolve without calling the launcher when called before initialization', async () => {
      const originalConsoleError = window.console.error;
      let errorMessage: string | null = null;
      window.console.error = function (message: string) {
        errorMessage = message;
      };

      tw().mParticle.forwarder.isInitialized = false;
      tw().mParticle.forwarder.launcher = null;

      try {
        await expect(tw().mParticle.forwarder.terminate()).resolves.toBeUndefined();
      } finally {
        window.console.error = originalConsoleError;
      }

      expect(errorMessage).toBe('Rokt Kit: Not initialized');
    });

    it('should resolve without calling the launcher when initialized but the launcher is missing', async () => {
      const originalConsoleError = window.console.error;
      let errorMessage: string | null = null;
      window.console.error = function (message: string) {
        errorMessage = message;
      };

      tw().mParticle.forwarder.isInitialized = true;
      tw().mParticle.forwarder.launcher = null;

      try {
        await expect(tw().mParticle.forwarder.terminate()).resolves.toBeUndefined();
      } finally {
        window.console.error = originalConsoleError;
      }

      expect(errorMessage).toBe('Rokt Kit: Not initialized');
    });

    // Leave the kit ready after terminate. A later createLauncher (SPA) can
    // still mint a new instance because the Web SDK drops its memoized launcher.
    it('should leave the launcher references intact so the kit stays ready', async () => {
      const launcher: TerminateTestLauncher = {
        terminate: () => Promise.resolve(),
      };
      tw().mParticle.forwarder.isInitialized = true;
      tw().mParticle.forwarder.launcher = launcher;
      tw().Rokt.currentLauncher = launcher;

      await tw().mParticle.forwarder.terminate();

      expect(tw().mParticle.forwarder.launcher).toBe(launcher);
      expect(tw().Rokt.currentLauncher).toBe(launcher);
    });

    it('should create a new launcher instance and continue after terminate', async () => {
      let createCount = 0;
      const launchers: TerminateTestLauncher[] = [];

      tw().mParticle.Rokt.filters = {
        userAttributesFilters: [],
        filterUserAttributes: function (attributes: Record<string, unknown>) {
          return attributes;
        },
        filteredUser: {
          getMPID: function () {
            return '123';
          },
        },
      };

      tw().Rokt.createLauncher = async function (): Promise<TerminateTestLauncher> {
        createCount += 1;
        const id = createCount;
        const launcher: TerminateTestLauncher = {
          id,
          terminate: () => Promise.resolve(),
          selectPlacements: function (options: Record<string, unknown>) {
            tw().Rokt.selectPlacementsCalled = true;
            tw().Rokt.selectPlacementsLauncherId = id;
            tw().Rokt.selectPlacementsOptions = options;
          },
        };
        launchers.push(launcher);
        return launcher;
      };

      await tw().mParticle.forwarder.init(
        {
          accountId: '123456',
        },
        reportService.cb,
        true,
        null,
        {},
      );

      await waitForCondition(() => tw().mParticle.Rokt.attachKitCalled);

      const firstLauncher = tw().mParticle.forwarder.launcher;
      expect(firstLauncher).toBe(launchers[0]);

      await tw().mParticle.forwarder.terminate();

      expect(tw().mParticle.forwarder.launcher).toBe(firstLauncher);

      tw().mParticle.Rokt.attachKitCalled = false;

      await tw().mParticle.forwarder.selectPlacements({ attributes: {} });

      await waitForCondition(() => tw().mParticle.Rokt.attachKitCalled);

      const secondLauncher = tw().mParticle.forwarder.launcher;
      expect(createCount).toBe(2);
      expect(secondLauncher).toBe(launchers[1]);
      expect(secondLauncher).not.toBe(firstLauncher);
      expect(tw().Rokt.currentLauncher).toBe(secondLauncher);
      expect(tw().Rokt.selectPlacementsCalled).toBe(true);
      expect(tw().Rokt.selectPlacementsLauncherId).toBe(2);
    });

    it('logs a launcher attach failure when the post-terminate recreate rejects', async () => {
      let createCount = 0;

      tw().mParticle.Rokt.filters = {
        userAttributesFilters: [],
        filterUserAttributes: function (attributes: Record<string, unknown>) {
          return attributes;
        },
        filteredUser: {
          getMPID: function () {
            return '123';
          },
        },
      };

      tw().Rokt.createLauncher = async function (): Promise<TerminateTestLauncher> {
        createCount += 1;
        if (createCount > 1) {
          throw new Error('launcher unavailable on recreate');
        }
        return {
          id: createCount,
          terminate: () => Promise.resolve(),
          selectPlacements: function () {},
        };
      };

      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

      try {
        await tw().mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});
        await waitForCondition(() => tw().mParticle.Rokt.attachKitCalled);

        const firstLauncher = tw().mParticle.forwarder.launcher;
        await tw().mParticle.forwarder.terminate();

        const logSpy = vi
          .spyOn((window as any).mParticle.forwarder.loggingService, 'log')
          .mockImplementation(() => undefined);
        try {
          await tw().mParticle.forwarder.selectPlacements({ attributes: {} });
          await waitForCondition(() =>
            logSpy.mock.calls.some((call: any[]) => call[0]?.code === 'LAUNCHER_ATTACH_FAILED'),
          );

          expect(createCount).toBe(2);
          expect(tw().mParticle.forwarder.launcher).toBe(firstLauncher);
          expect(logSpy).toHaveBeenCalledWith(
            expect.objectContaining({
              code: 'LAUNCHER_ATTACH_FAILED',
              message: expect.stringContaining('launcher unavailable on recreate'),
            }),
          );
        } finally {
          logSpy.mockRestore();
        }
      } finally {
        consoleErrorSpy.mockRestore();
      }
    });

    it('should call launcher.terminate after init (test mode) and attach', async () => {
      let terminateCalled = false;

      tw().mParticle.Rokt.attachKitCalled = false;
      tw().mParticle.Rokt.attachKit = async (kit: TerminateTestKit) => {
        tw().mParticle.Rokt.attachKitCalled = true;
        tw().mParticle.Rokt.kit = kit;
      };

      tw().Rokt.createLauncher = async function () {
        return Promise.resolve({
          terminate: function () {
            terminateCalled = true;
            return Promise.resolve();
          },
        });
      };

      await tw().mParticle.forwarder.init(
        {
          accountId: '123456',
        },
        reportService.cb,
        true,
        null,
        {},
      );

      await waitForCondition(() => tw().mParticle.Rokt.attachKitCalled);

      await tw().mParticle.forwarder.terminate();

      expect(terminateCalled).toBe(true);
    });
  });

  describe('#setUserAttribute', () => {
    beforeEach(() => {
      (window as any).mParticle.sessionManager = {
        getSession: function () {
          return 'test-mp-session-id';
        },
      };
    });
    it('should set the user attribute', async () => {
      (window as any).mParticle.forwarder.setUserAttribute('test-attribute', 'test-value');

      expect((window as any).mParticle.forwarder.userAttributes).toEqual({
        'test-attribute': 'test-value',
      });
    });

    it('should not emit ATTRIBUTE_SETTER_CALLED', async () => {
      const logSpy = vi.spyOn((window as any).mParticle.forwarder.loggingService, 'log');
      const logPlacementDiagnosticSpy = vi.spyOn(
        (window as any).mParticle.forwarder.loggingService,
        'logPlacementDiagnostic',
      );

      (window as any).mParticle.forwarder.setUserAttribute('test-attribute', 'sensitive-value');

      expect(logSpy).not.toHaveBeenCalled();
      expect(logPlacementDiagnosticSpy).not.toHaveBeenCalled();
      logSpy.mockRestore();
      logPlacementDiagnosticSpy.mockRestore();
    });
  });

  describe('#removeUserAttribute', () => {
    it('should remove the user attribute', async () => {
      (window as any).mParticle.forwarder.setUserAttribute('test-attribute', 'test-value');

      (window as any).mParticle.forwarder.removeUserAttribute('test-attribute');

      expect((window as any).mParticle.forwarder.userAttributes).toEqual({});
    });

  });

  describe('#onUserIdentified', () => {
    it('should set the filtered user and userAttributes', () => {
      (window as any).mParticle.forwarder.onUserIdentified({
        getAllUserAttributes: function () {
          return { 'test-attribute': 'test-value' };
        },
        getMPID: function () {
          return '123';
        },
        getUserIdentities: function () {
          return { userIdentities: {} };
        },
      });

      expect((window as any).mParticle.forwarder.userAttributes).toEqual({
        'test-attribute': 'test-value',
      });
      expect((window as any).mParticle.forwarder.filters.filteredUser.getMPID()).toBe('123');
    });

    it('should not cache denylisted commerce attributes from the filtered user', () => {
      (window as any).mParticle.forwarder.onUserIdentified({
        getAllUserAttributes: function () {
          return {
            confirmationRef: 'previous-order',
            conversionType: 'purchase',
            currency: 'USD',
            paymentServiceProvider: 'test-provider',
            'test-attribute': 'test-value',
          };
        },
        getMPID: function () {
          return '123';
        },
        getUserIdentities: function () {
          return { userIdentities: {} };
        },
      });

      expect((window as any).mParticle.forwarder.userAttributes).toEqual({
        'test-attribute': 'test-value',
      });
    });
  });

  describe('identity that arrives before the launcher attaches', () => {
    const makeUser = (mpid: string, userIdentities: Record<string, string>) => ({
      getMPID: () => mpid,
      getUserIdentities: () => ({ userIdentities }),
      getAllUserAttributes: () => ({}),
    });
    let initUser: ReturnType<typeof makeUser>;

    beforeEach(() => {
      initUser = makeUser('init-mpid', { email: 'init@example.com' });
      (window as any).Rokt = new (MockRoktForwarder as any)();
      (window as any).mParticle.Rokt = (window as any).Rokt;
      (window as any).mParticle.Rokt.attachKitCalled = false;
      (window as any).mParticle.Rokt.attachKit = async (kit: any) => {
        (window as any).mParticle.Rokt.attachKitCalled = true;
        (window as any).mParticle.Rokt.kit = kit;
      };
      (window as any).mParticle.Rokt.filters = {
        userAttributeFilters: [],
        filterUserAttributes: (attributes: any) => attributes,
        filteredUser: initUser,
      };
      (window as any).mParticle.forwarder.isInitialized = false;
      (window as any).mParticle.forwarder.launcher = null;
      (window as any).mParticle.forwarder.filters = {};
    });

    const initAndAttach = async (beforeAttach: () => void = () => {}) => {
      (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});
      beforeAttach();
      await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);
    };

    const sentAttributes = async () => {
      await (window as any).mParticle.forwarder.selectPlacements({
        identifier: 'test-placement',
        attributes: {},
      });
      return (window as any).Rokt.selectPlacementsOptions.attributes;
    };

    it('keeps the user from an identify before attach instead of the init user', async () => {
      const identifiedUser = makeUser('identified-mpid', { email: 'identified@example.com' });

      await initAndAttach(() => {
        (window as any).mParticle.forwarder.onUserIdentified(identifiedUser);
      });

      expect((window as any).mParticle.forwarder.filters).toBe((window as any).mParticle.Rokt.filters);
      expect((window as any).mParticle.forwarder.filters.filteredUser).toBe(identifiedUser);
    });

    it('sends the identities and mpid of the user identified before attach', async () => {
      await initAndAttach(() => {
        (window as any).mParticle.forwarder.onUserIdentified(
          makeUser('identified-mpid', { email: 'identified@example.com' }),
        );
      });

      const attributes = await sentAttributes();

      expect(attributes.email).toBe('identified@example.com');
      expect(attributes.mpid).toBe('identified-mpid');
    });

    it('ends on the anonymous user after a logout before attach', async () => {
      const anonymousUser = makeUser('anonymous-mpid', {});

      await initAndAttach(() => {
        (window as any).mParticle.forwarder.onLogoutComplete(anonymousUser, {});
        (window as any).mParticle.forwarder.onUserIdentified(anonymousUser);
      });

      const attributes = await sentAttributes();

      expect((window as any).mParticle.forwarder.filters.filteredUser).toBe(anonymousUser);
      expect(attributes).not.toHaveProperty('email');
      expect(attributes.mpid).toBe('anonymous-mpid');
    });

    it('ends on the latest user when the MPID changes twice before attach', async () => {
      await initAndAttach(() => {
        (window as any).mParticle.forwarder.onUserIdentified(makeUser('first-mpid', { email: 'first@example.com' }));
        (window as any).mParticle.forwarder.onUserIdentified(makeUser('second-mpid', { email: 'second@example.com' }));
      });

      const attributes = await sentAttributes();

      expect(attributes.email).toBe('second@example.com');
      expect(attributes.mpid).toBe('second-mpid');
    });

    it('keeps the init user when nothing was identified before attach', async () => {
      await initAndAttach();

      const attributes = await sentAttributes();

      expect((window as any).mParticle.forwarder.filters.filteredUser).toBe(initUser);
      expect(attributes.email).toBe('init@example.com');
      expect(attributes.mpid).toBe('init-mpid');
    });

    it('keeps the core user on a later attach once the kit is initialized', async () => {
      await initAndAttach(() => {
        (window as any).mParticle.forwarder.onUserIdentified(
          makeUser('identified-mpid', { email: 'identified@example.com' }),
        );
      });
      const coreUser = makeUser('core-mpid', { email: 'core@example.com' });
      (window as any).mParticle.Rokt.attachKitCalled = false;
      (window as any).mParticle.Rokt.filters = {
        userAttributeFilters: [],
        filterUserAttributes: (attributes: any) => attributes,
        filteredUser: coreUser,
      };

      await initAndAttach();

      expect((window as any).mParticle.forwarder.filters.filteredUser).toBe(coreUser);
    });
  });

  describe('#workspaceIdSync', () => {
    const WORKSPACE_API_KEY = 'workspace-key-abc123';

    function makeUser(overrides: any = {}) {
      return {
        getAllUserAttributes: () => ({}),
        getMPID: () => '123',
        getUserIdentities: () => ({ userIdentities: { email: 'test@example.com' } }),
        ...overrides,
      };
    }

    let originalIdentity: any;

    beforeEach(() => {
      originalIdentity = (window as any).mParticle.Identity;
    });

    afterEach(() => {
      (window as any).mParticle.Identity = originalIdentity;
      (window as any).mParticle.forwarder.userAttributes = {};
      // The kit's `init()` only runs once per instance in production, so it
      // does NOT reset workspace-search state. In tests, multiple cases
      // share a single forwarder instance and call init repeatedly, so we
      // have to clear search state here to keep tests independent —
      // otherwise the identities-cache hit would suppress a search the
      // next test expects.
      (window as any).mParticle.forwarder.userIdentifiedInWorkspace = false;
      (window as any).mParticle.forwarder._workspaceSearchInFlightPromise = null;
      (window as any).mParticle.forwarder._workspaceLastSearchedIdentitiesKey = undefined;
    });

    it('should call Identity.search with the configured api key and set userIdentifiedInWorkspace when 200 returned', async () => {
      let receivedApiKey: any = null;
      let receivedKnownIdentities: any = null;
      (window as any).mParticle.Identity = {
        search: (apiKey: any, knownIdentities: any, cb: any) => {
          receivedApiKey = apiKey;
          receivedKnownIdentities = knownIdentities;
          cb({ httpCode: 200, body: { mpid: '999' } });
        },
      };

      await (window as any).mParticle.forwarder.init(
        { accountId: '123456', workspaceIdSyncApiKey: WORKSPACE_API_KEY },
        reportService.cb,
        true,
        null,
        {},
      );

      (window as any).mParticle.forwarder.onUserIdentified(makeUser());

      expect(receivedApiKey).toBe(WORKSPACE_API_KEY);
      expect(receivedKnownIdentities).toEqual({ email: 'test@example.com' });
      expect((window as any).mParticle.forwarder.userIdentifiedInWorkspace).toBe(true);
    });

    it('should search cached filtered user identities when the launcher initializes', async () => {
      let receivedApiKey: any = null;
      let receivedKnownIdentities: any = null;
      let searchCallCount = 0;
      (window as any).mParticle.Identity = {
        search: (apiKey: any, knownIdentities: any, cb: any) => {
          searchCallCount += 1;
          receivedApiKey = apiKey;
          receivedKnownIdentities = knownIdentities;
          cb({ httpCode: 200, body: { mpid: '999' } });
        },
      };
      (window as any).mParticle.Rokt.attachKit = async () => {};
      (window as any).mParticle.Rokt.filters = {
        userAttributeFilters: [],
        filterUserAttributes: (attributes: any) => attributes,
        filteredUser: makeUser(),
      };

      await (window as any).mParticle.forwarder.init(
        { accountId: '123456', workspaceIdSyncApiKey: WORKSPACE_API_KEY },
        reportService.cb,
        true,
        null,
        {},
      );

      await waitForCondition(() => searchCallCount === 1);

      expect(receivedApiKey).toBe(WORKSPACE_API_KEY);
      expect(receivedKnownIdentities).toEqual({ email: 'test@example.com' });
      expect((window as any).mParticle.forwarder.userIdentifiedInWorkspace).toBe(true);
    });

    it('should not search cached filtered user identities when workspaceIdSyncApiKey is missing', async () => {
      let searchCalled = false;
      (window as any).mParticle.Identity = {
        search: () => {
          searchCalled = true;
        },
      };
      (window as any).mParticle.Rokt.attachKit = async () => {};
      (window as any).mParticle.Rokt.filters = {
        userAttributeFilters: [],
        filterUserAttributes: (attributes: any) => attributes,
        filteredUser: makeUser(),
      };

      await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});
      await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);

      expect(searchCalled).toBe(false);
      expect((window as any).mParticle.forwarder.userIdentifiedInWorkspace).toBe(false);
    });

    it('should not search cached filtered user when it has no usable identifiers', async () => {
      let searchCalled = false;
      (window as any).mParticle.Identity = {
        search: () => {
          searchCalled = true;
        },
      };
      (window as any).mParticle.Rokt.attachKit = async () => {};
      (window as any).mParticle.Rokt.filters = {
        userAttributeFilters: [],
        filterUserAttributes: (attributes: any) => attributes,
        filteredUser: makeUser({ getUserIdentities: () => ({ userIdentities: {} }) }),
      };

      await (window as any).mParticle.forwarder.init(
        { accountId: '123456', workspaceIdSyncApiKey: WORKSPACE_API_KEY },
        reportService.cb,
        true,
        null,
        {},
      );
      await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);

      expect(searchCalled).toBe(false);
      expect((window as any).mParticle.forwarder.userIdentifiedInWorkspace).toBe(false);
    });

    it('should not set userIdentifiedInWorkspace when search returns 404', async () => {
      (window as any).mParticle.Identity = {
        search: (_apiKey: any, _knownIdentities: any, cb: any) => {
          cb({ httpCode: 404 });
        },
      };

      await (window as any).mParticle.forwarder.init(
        { accountId: '123456', workspaceIdSyncApiKey: WORKSPACE_API_KEY },
        reportService.cb,
        true,
        null,
        {},
      );

      (window as any).mParticle.forwarder.onUserIdentified(makeUser());

      expect((window as any).mParticle.forwarder.userIdentifiedInWorkspace).toBe(false);
    });

    it('should not call search when workspaceIdSyncApiKey is missing', async () => {
      let searchCalled = false;
      (window as any).mParticle.Identity = {
        search: () => {
          searchCalled = true;
        },
      };

      await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

      (window as any).mParticle.forwarder.onUserIdentified(makeUser());

      expect(searchCalled).toBe(false);
      expect((window as any).mParticle.forwarder.userIdentifiedInWorkspace).toBe(false);
    });

    it('should not call search when workspaceIdSyncApiKey is an empty string', async () => {
      let searchCalled = false;
      (window as any).mParticle.Identity = {
        search: () => {
          searchCalled = true;
        },
      };

      await (window as any).mParticle.forwarder.init(
        { accountId: '123456', workspaceIdSyncApiKey: '' },
        reportService.cb,
        true,
        null,
        {},
      );

      (window as any).mParticle.forwarder.onUserIdentified(makeUser());

      expect(searchCalled).toBe(false);
      expect((window as any).mParticle.forwarder.userIdentifiedInWorkspace).toBe(false);
    });

    it('should not call search when the user has no usable identifiers', async () => {
      let searchCalled = false;
      (window as any).mParticle.Identity = {
        search: () => {
          searchCalled = true;
        },
      };

      await (window as any).mParticle.forwarder.init(
        { accountId: '123456', workspaceIdSyncApiKey: WORKSPACE_API_KEY },
        reportService.cb,
        true,
        null,
        {},
      );

      (window as any).mParticle.forwarder.onUserIdentified(
        makeUser({ getUserIdentities: () => ({ userIdentities: {} }) }),
      );

      expect(searchCalled).toBe(false);
      expect((window as any).mParticle.forwarder.userIdentifiedInWorkspace).toBe(false);
    });

    it('should call search and forward non-email identifiers (e.g. hashed email in `other`)', async () => {
      let receivedKnownIdentities: any = null;
      (window as any).mParticle.Identity = {
        search: (_apiKey: any, knownIdentities: any, cb: any) => {
          receivedKnownIdentities = knownIdentities;
          cb({ httpCode: 200, body: { mpid: '999' } });
        },
      };

      await (window as any).mParticle.forwarder.init(
        { accountId: '123456', workspaceIdSyncApiKey: WORKSPACE_API_KEY },
        reportService.cb,
        true,
        null,
        {},
      );

      (window as any).mParticle.forwarder.onUserIdentified(
        makeUser({
          getUserIdentities: () => ({
            userIdentities: { other: 'sha256:abc123', customerid: 'cust-1' },
          }),
        }),
      );

      expect(receivedKnownIdentities).toEqual({ other: 'sha256:abc123', customerid: 'cust-1' });
      expect((window as any).mParticle.forwarder.userIdentifiedInWorkspace).toBe(true);
    });

    it('should forward all non-empty string identifiers and drop empty/null entries', async () => {
      let receivedKnownIdentities: any = null;
      (window as any).mParticle.Identity = {
        search: (_apiKey: any, knownIdentities: any, cb: any) => {
          receivedKnownIdentities = knownIdentities;
          cb({ httpCode: 200 });
        },
      };

      await (window as any).mParticle.forwarder.init(
        { accountId: '123456', workspaceIdSyncApiKey: WORKSPACE_API_KEY },
        reportService.cb,
        true,
        null,
        {},
      );

      (window as any).mParticle.forwarder.onUserIdentified(
        makeUser({
          getUserIdentities: () => ({
            userIdentities: {
              email: 'user@example.com',
              other: 'sha256:abc',
              customerid: '',
              mobile_number: null,
              facebook: 'fb-id',
            },
          }),
        }),
      );

      expect(receivedKnownIdentities).toEqual({
        email: 'user@example.com',
        other: 'sha256:abc',
        facebook: 'fb-id',
      });
    });

    it('should not throw when Identity.search is unavailable', async () => {
      (window as any).mParticle.Identity = {};

      await (window as any).mParticle.forwarder.init(
        { accountId: '123456', workspaceIdSyncApiKey: WORKSPACE_API_KEY },
        reportService.cb,
        true,
        null,
        {},
      );

      expect(() => {
        (window as any).mParticle.forwarder.onUserIdentified(makeUser());
      }).not.toThrow();
      expect((window as any).mParticle.forwarder.userIdentifiedInWorkspace).toBe(false);
    });

    it('should swallow errors thrown by search', async () => {
      (window as any).mParticle.Identity = {
        search: () => {
          throw new Error('boom');
        },
      };

      await (window as any).mParticle.forwarder.init(
        { accountId: '123456', workspaceIdSyncApiKey: WORKSPACE_API_KEY },
        reportService.cb,
        true,
        null,
        {},
      );

      expect(() => {
        (window as any).mParticle.forwarder.onUserIdentified(makeUser());
      }).not.toThrow();
      expect((window as any).mParticle.forwarder.userIdentifiedInWorkspace).toBe(false);
    });

    it('should wait for an in-flight search before selectPlacements builds attributes', async () => {
      // Race regression: previously, onUserIdentified fired search
      // synchronously and returned. Partners doing
      // `Identity.login(...).then(() => Rokt.selectPlacements(...))` would
      // read the flag before the HTTP response landed, missing the flag for
      // the most important placement call. Now selectPlacements awaits the
      // in-flight search (with a timeout) before building attributes.
      let triggerSearchResponse: () => void = () => undefined;
      (window as any).mParticle.Identity = {
        search: (_apiKey: any, _knownIdentities: any, cb: any) => {
          // Defer the callback to simulate a real network round-trip.
          triggerSearchResponse = () => cb({ httpCode: 200, body: { mpid: '999' } });
        },
      };

      await (window as any).mParticle.forwarder.init(
        { accountId: '123456', workspaceIdSyncApiKey: WORKSPACE_API_KEY },
        reportService.cb,
        true,
        null,
        {},
      );

      // Stub launcher + filters so selectPlacements can dispatch.
      let launcherCalledWithAttributes: any = null;
      (window as any).mParticle.forwarder.launcher = {
        selectPlacements: (opts: any) => {
          launcherCalledWithAttributes = opts.attributes;
          return { context: { sessionId: Promise.resolve('test-session') } };
        },
      };
      (window as any).mParticle.forwarder.filters = {
        userAttributesFilters: [],
        filterUserAttributes: (attributes: any) => attributes,
        filteredUser: { getMPID: () => '123' },
      };

      // Identification kicks off the search; callback NOT yet fired.
      (window as any).mParticle.forwarder.onUserIdentified(makeUser());

      // selectPlacements is invoked while the search is still in flight.
      const placementPromise = (window as any).mParticle.forwarder.selectPlacements({
        identifier: 'test-placement',
        attributes: {},
      });

      // Resolve the search; selectPlacements should now proceed and merge the flag.
      triggerSearchResponse();
      await placementPromise;

      expect(launcherCalledWithAttributes.userIdentifiedInWorkspace).toBe(true);
    });

    it('should preserve an in-flight cached-user search when the same identity re-identifies', async () => {
      let triggerSearchResponse: () => void = () => undefined;
      let searchCallCount = 0;
      (window as any).mParticle.Identity = {
        search: (_apiKey: any, _knownIdentities: any, cb: any) => {
          searchCallCount += 1;
          triggerSearchResponse = () => cb({ httpCode: 200, body: { mpid: '999' } });
        },
      };
      (window as any).mParticle.Rokt.attachKit = async () => {};
      (window as any).mParticle.Rokt.filters = {
        userAttributeFilters: [],
        filterUserAttributes: (attributes: any) => attributes,
        filteredUser: makeUser(),
      };

      await (window as any).mParticle.forwarder.init(
        { accountId: '123456', workspaceIdSyncApiKey: WORKSPACE_API_KEY },
        reportService.cb,
        true,
        null,
        {},
      );
      await waitForCondition(() => searchCallCount === 1);

      // A same-identity onUserIdentified while the cached-user search is
      // still in flight should dedupe the network call without replacing the
      // promise selectPlacements needs to wait on.
      (window as any).mParticle.forwarder.onUserIdentified(makeUser());
      expect(searchCallCount).toBe(1);

      let launcherCalledWithAttributes: any = null;
      (window as any).mParticle.forwarder.launcher = {
        selectPlacements: (opts: any) => {
          launcherCalledWithAttributes = opts.attributes;
          return { context: { sessionId: Promise.resolve('test-session') } };
        },
      };

      const placementPromise = (window as any).mParticle.forwarder.selectPlacements({
        identifier: 'test-placement',
        attributes: {},
      });

      triggerSearchResponse();
      await placementPromise;

      expect(launcherCalledWithAttributes.userIdentifiedInWorkspace).toBe(true);
    });

    it('should reset userIdentifiedInWorkspace on onLogoutComplete', async () => {
      (window as any).mParticle.Identity = {
        search: (_apiKey: any, _knownIdentities: any, cb: any) => {
          cb({ httpCode: 200 });
        },
      };

      await (window as any).mParticle.forwarder.init(
        { accountId: '123456', workspaceIdSyncApiKey: WORKSPACE_API_KEY },
        reportService.cb,
        true,
        null,
        {},
      );

      (window as any).mParticle.forwarder.onUserIdentified(makeUser());
      expect((window as any).mParticle.forwarder.userIdentifiedInWorkspace).toBe(true);

      // onLogoutComplete must clear the flag so anonymous sessions don't
      // carry the previous user's match forward — search is only
      // fired from onUserIdentified, so logout has no re-evaluation path.
      (window as any).mParticle.forwarder.onLogoutComplete({
        getAllUserAttributes: () => ({}),
        getMPID: () => '999',
      });

      expect((window as any).mParticle.forwarder.userIdentifiedInWorkspace).toBe(false);
    });

    it('should reset userIdentifiedInWorkspace when re-identifying via a short-circuit path', async () => {
      // A previous identification matched (flag=true). The new user has no
      // email, so search short-circuits without dispatching. The
      // flag must reset to false rather than leak from the previous user.
      (window as any).mParticle.Identity = {
        search: (_apiKey: any, _knownIdentities: any, cb: any) => {
          cb({ httpCode: 200 });
        },
      };

      await (window as any).mParticle.forwarder.init(
        { accountId: '123456', workspaceIdSyncApiKey: WORKSPACE_API_KEY },
        reportService.cb,
        true,
        null,
        {},
      );

      (window as any).mParticle.forwarder.onUserIdentified(makeUser());
      expect((window as any).mParticle.forwarder.userIdentifiedInWorkspace).toBe(true);

      (window as any).mParticle.forwarder.onUserIdentified(
        makeUser({ getUserIdentities: () => ({ userIdentities: {} }) }),
      );

      expect((window as any).mParticle.forwarder.userIdentifiedInWorkspace).toBe(false);
    });

    it('should not re-call Identity.search when the same identifier set re-identifies', async () => {
      let searchCallCount = 0;
      (window as any).mParticle.Identity = {
        search: (_apiKey: any, _knownIdentities: any, cb: any) => {
          searchCallCount += 1;
          cb({ httpCode: 200 });
        },
      };

      await (window as any).mParticle.forwarder.init(
        { accountId: '123456', workspaceIdSyncApiKey: WORKSPACE_API_KEY },
        reportService.cb,
        true,
        null,
        {},
      );

      // Two identifications with the same identifier set. Should dispatch
      // only once; the cached identities key skips the second network call.
      (window as any).mParticle.forwarder.onUserIdentified(makeUser());
      (window as any).mParticle.forwarder.onUserIdentified(makeUser());

      expect(searchCallCount).toBe(1);
      // Flag from the first match still correct after the second identify.
      expect((window as any).mParticle.forwarder.userIdentifiedInWorkspace).toBe(true);
    });

    it('should not re-call Identity.search when the same identifier set arrives with different key insertion order', async () => {
      let searchCallCount = 0;
      (window as any).mParticle.Identity = {
        search: (_apiKey: any, _knownIdentities: any, cb: any) => {
          searchCallCount += 1;
          cb({ httpCode: 200 });
        },
      };

      await (window as any).mParticle.forwarder.init(
        { accountId: '123456', workspaceIdSyncApiKey: WORKSPACE_API_KEY },
        reportService.cb,
        true,
        null,
        {},
      );

      (window as any).mParticle.forwarder.onUserIdentified(
        makeUser({
          getUserIdentities: () => ({
            userIdentities: { email: 'a@example.com', other: 'sha256:abc' },
          }),
        }),
      );
      (window as any).mParticle.forwarder.onUserIdentified(
        makeUser({
          getUserIdentities: () => ({
            userIdentities: { other: 'sha256:abc', email: 'a@example.com' },
          }),
        }),
      );

      expect(searchCallCount).toBe(1);
    });

    it('should re-call Identity.search when a non-email identifier changes', async () => {
      let searchCallCount = 0;
      const observedHashes: string[] = [];
      (window as any).mParticle.Identity = {
        search: (_apiKey: any, knownIdentities: any, cb: any) => {
          searchCallCount += 1;
          observedHashes.push(knownIdentities.other);
          cb({ httpCode: 200 });
        },
      };

      await (window as any).mParticle.forwarder.init(
        { accountId: '123456', workspaceIdSyncApiKey: WORKSPACE_API_KEY },
        reportService.cb,
        true,
        null,
        {},
      );

      (window as any).mParticle.forwarder.onUserIdentified(
        makeUser({ getUserIdentities: () => ({ userIdentities: { other: 'sha256:aaa' } }) }),
      );
      (window as any).mParticle.forwarder.onUserIdentified(
        makeUser({ getUserIdentities: () => ({ userIdentities: { other: 'sha256:bbb' } }) }),
      );

      expect(searchCallCount).toBe(2);
      expect(observedHashes).toEqual(['sha256:aaa', 'sha256:bbb']);
    });

    it('should re-call Identity.search when the email changes', async () => {
      let searchCallCount = 0;
      const observedEmails: string[] = [];
      (window as any).mParticle.Identity = {
        search: (_apiKey: any, knownIdentities: any, cb: any) => {
          searchCallCount += 1;
          observedEmails.push(knownIdentities.email);
          cb({ httpCode: 200 });
        },
      };

      await (window as any).mParticle.forwarder.init(
        { accountId: '123456', workspaceIdSyncApiKey: WORKSPACE_API_KEY },
        reportService.cb,
        true,
        null,
        {},
      );

      (window as any).mParticle.forwarder.onUserIdentified(
        makeUser({ getUserIdentities: () => ({ userIdentities: { email: 'a@example.com' } }) }),
      );
      (window as any).mParticle.forwarder.onUserIdentified(
        makeUser({ getUserIdentities: () => ({ userIdentities: { email: 'b@example.com' } }) }),
      );

      expect(searchCallCount).toBe(2);
      expect(observedEmails).toEqual(['a@example.com', 'b@example.com']);
    });

    it('should re-call Identity.search after logout even with the same identifiers', async () => {
      let searchCallCount = 0;
      (window as any).mParticle.Identity = {
        search: (_apiKey: any, _knownIdentities: any, cb: any) => {
          searchCallCount += 1;
          cb({ httpCode: 200 });
        },
      };

      await (window as any).mParticle.forwarder.init(
        { accountId: '123456', workspaceIdSyncApiKey: WORKSPACE_API_KEY },
        reportService.cb,
        true,
        null,
        {},
      );

      (window as any).mParticle.forwarder.onUserIdentified(makeUser());
      // Logout clears the identities cache so a re-login re-evaluates.
      (window as any).mParticle.forwarder.onLogoutComplete({
        getAllUserAttributes: () => ({}),
        getMPID: () => '999',
      });
      (window as any).mParticle.forwarder.onUserIdentified(makeUser());

      expect(searchCallCount).toBe(2);
    });
  });

  describe('#onLoginComplete', () => {
    it('should update userAttributes from the filtered user', () => {
      (window as any).mParticle.forwarder.onLoginComplete({
        getAllUserAttributes: function () {
          return { 'user-attr': 'user-value' };
        },
        getMPID: function () {
          return '123';
        },
      });

      expect((window as any).mParticle.forwarder.userAttributes).toEqual({
        'user-attr': 'user-value',
      });
    });
  });

  describe('#onLogoutComplete', () => {
    it('should update userAttributes from the filtered user', () => {
      (window as any).mParticle.forwarder.onLogoutComplete({
        getAllUserAttributes: function () {
          return { 'remaining-attr': 'some-value' };
        },
        getMPID: function () {
          return '123';
        },
      });

      expect((window as any).mParticle.forwarder.userAttributes).toEqual({
        'remaining-attr': 'some-value',
      });
    });
  });

  describe('#onModifyComplete', () => {
    it('should update userAttributes from the filtered user', () => {
      (window as any).mParticle.forwarder.onModifyComplete({
        getAllUserAttributes: function () {
          return { 'modified-attr': 'modified-value' };
        },
        getMPID: function () {
          return '123';
        },
        getUserIdentities: function () {
          return { userIdentities: {} };
        },
      });

      expect((window as any).mParticle.forwarder.userAttributes).toEqual({
        'modified-attr': 'modified-value',
      });
    });
  });

  describe('#fetchOptimizely', () => {
    // Helper functions for setting up Optimizely mocks
    function setupValidOptimizelyMock(experiments: any) {
      (window as any).optimizely = {
        get: function (key: any) {
          if (key === 'state') {
            return {
              getActiveExperimentIds: function () {
                return Object.keys(experiments);
              },
              getVariationMap: function () {
                return experiments;
              },
            };
          }
        },
      };
    }

    function setupInvalidOptimizelyMock(stateObject: any) {
      (window as any).optimizely = {
        get: function (key: any) {
          if (key === 'state') {
            return stateObject;
          }
        },
      };
    }

    // Common test setup
    async function initAndSelectPlacements(settings: any = {}) {
      await (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
          ...settings,
        },
        reportService.cb,
        true,
        null,
        {},
      );

      await (window as any).mParticle.forwarder.selectPlacements({
        identifier: 'test-placement',
        attributes: {
          test: 'test',
        },
      });
    }

    beforeEach(() => {
      (window as any).Rokt = new (MockRoktForwarder as any)();
      (window as any).mParticle.Rokt = (window as any).Rokt;
      (window as any).mParticle.Rokt.attachKitCalled = false;
      (window as any).mParticle.Rokt.attachKit = async (kit: any) => {
        (window as any).mParticle.Rokt.attachKitCalled = true;
        (window as any).mParticle.Rokt.kit = kit;
        Promise.resolve();
      };
      (window as any).mParticle.Rokt.setLocalSessionAttribute = function (key: any, value: any) {
        mParticle._Store.localSessionAttributes[key] = value;
      };
      (window as any).mParticle.Rokt.getLocalSessionAttributes = function () {
        return mParticle._Store.localSessionAttributes;
      };
      (window as any).mParticle.forwarder.launcher = {
        selectPlacements: function (options: any) {
          (window as any).mParticle.Rokt.selectPlacementsOptions = options;
          (window as any).mParticle.Rokt.selectPlacementsCalled = true;
        },
      };
      (window as any).mParticle.Rokt.filters = {
        userAttributesFilters: [],
        filterUserAttributes: function (attributes: any) {
          return attributes;
        },
        filteredUser: {
          getMPID: function () {
            return '123';
          },
        },
      };
      (window as any).mParticle._getActiveForwarders = function () {
        return [{ name: 'Optimizely' }];
      };
    });

    afterEach(() => {
      delete (window as any).optimizely;
      (window as any).mParticle._getActiveForwarders = () => [(window as any).mParticle.forwarder];
    });

    describe('when Optimizely is properly configured', () => {
      it('should fetch experiment data for single experiment', async () => {
        setupValidOptimizelyMock({
          exp1: { id: 'var1' },
        });

        await initAndSelectPlacements({
          onboardingExpProvider: 'Optimizely',
        });

        expect((window as any).Rokt.selectPlacementsOptions.attributes).toHaveProperty(
          'rokt.custom.optimizely.experiment.exp1.variationId',
          'var1',
        );
      });

      it('should fetch experiment data for multiple experiments', async () => {
        setupValidOptimizelyMock({
          exp1: { id: 'var1' },
          exp2: { id: 'var2' },
        });

        await initAndSelectPlacements({
          onboardingExpProvider: 'Optimizely',
        });

        const attributes = (window as any).Rokt.selectPlacementsOptions.attributes;
        expect(attributes).toHaveProperty('rokt.custom.optimizely.experiment.exp1.variationId', 'var1');
        expect(attributes).toHaveProperty('rokt.custom.optimizely.experiment.exp2.variationId', 'var2');
      });
    });

    describe('when Optimizely is not properly configured', () => {
      it('should return empty object when Optimizely is not available', async () => {
        delete (window as any).optimizely;

        await initAndSelectPlacements({
          onboardingExpProvider: 'Optimizely',
        });

        expect((window as any).Rokt.selectPlacementsOptions.attributes).not.toHaveProperty('rokt.custom.optimizely');
      });

      it('should return empty object when Optimizely state is undefined', async () => {
        setupInvalidOptimizelyMock(undefined);

        await initAndSelectPlacements({
          onboardingExpProvider: 'Optimizely',
        });

        expect((window as any).Rokt.selectPlacementsOptions.attributes).not.toHaveProperty('rokt.custom.optimizely');
      });

      it('should return empty object when Optimizely state has invalid format', async () => {
        setupInvalidOptimizelyMock({
          someOtherProperty: 'value',
          invalidFunction: function () {
            return null;
          },
        });

        await initAndSelectPlacements({
          onboardingExpProvider: 'Optimizely',
        });

        expect((window as any).Rokt.selectPlacementsOptions.attributes).not.toHaveProperty('rokt.custom.optimizely');
      });

      it('should return empty object when Optimizely state is missing required methods', async () => {
        setupInvalidOptimizelyMock({
          getVariationMap: function () {
            return {};
          },
          // Mocking a scenario for when getActiveExperimentIds() method is missing
        });

        await initAndSelectPlacements({
          onboardingExpProvider: 'Optimizely',
        });

        expect((window as any).Rokt.selectPlacementsOptions.attributes).not.toHaveProperty('rokt.custom.optimizely');
      });
    });

    describe('when Optimizely is not the provider', () => {
      it('should not fetch Optimizely data', async () => {
        setupValidOptimizelyMock({
          exp1: { id: 'var1' },
        });

        await initAndSelectPlacements({
          onboardingExpProvider: 'NotOptimizely',
        });

        expect((window as any).Rokt.selectPlacementsOptions.attributes).not.toHaveProperty('rokt.custom.optimizely');
      });
    });
  });

  describe('a launcher script already on the page', () => {
    const roktManagerWithoutLauncher = () => ({
      attachKit: async (kit: any) => {
        (window as any).mParticle.Rokt.kit = kit;
      },
      filters: {
        userAttributesFilters: [],
        filterUserAttributes: (attrs: any) => attrs,
        filteredUser: { getMPID: () => '123' },
      },
      use: () => Promise.resolve(),
      flushOnShoppableAdsReadyMessageQueue: () => {},
    });

    const addPageScript = (id: string): HTMLScriptElement => {
      const script = document.createElement('script');
      script.id = id;
      script.src = 'https://apps.rokt-api.com/wsdk/integrations/launcher.js';
      document.head.appendChild(script);
      return script;
    };

    beforeEach(() => {
      document.getElementById('rokt-launcher')?.remove();
      document.getElementById('rokt-thank-you-element')?.remove();
      (window as any).Rokt = undefined;
      (window as any).mParticle.Rokt = roktManagerWithoutLauncher();
    });

    afterEach(() => {
      document.getElementById('rokt-launcher')?.remove();
      document.getElementById('rokt-thank-you-element')?.remove();
      vi.restoreAllMocks();
    });

    it('attaches the launcher when the in-flight script loads', async () => {
      const pageScript = addPageScript('rokt-launcher');

      await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, false);

      const rokt = new (MockRoktForwarder as any)();
      (window as any).Rokt = rokt;
      pageScript.dispatchEvent(new Event('load'));

      await waitForCondition(() => rokt.createLauncherCalled === true);
      expect(rokt.accountId).toBe('123456');
    });

    it('adds no second launcher script', async () => {
      addPageScript('rokt-launcher');

      await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, false);

      expect(document.querySelectorAll('#rokt-launcher').length).toBe(1);
    });

    it("keeps the page's own load handler", async () => {
      const pageScript = addPageScript('rokt-launcher');
      const pageOnLoad = vi.fn();
      pageScript.onload = pageOnLoad;

      await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, false);

      expect(pageScript.onload).toBe(pageOnLoad);
      (window as any).Rokt = new (MockRoktForwarder as any)();
      pageScript.dispatchEvent(new Event('load'));
      expect(pageOnLoad).toHaveBeenCalledTimes(1);
    });

    it('reports an error when the in-flight script fails to load', async () => {
      const pageScript = addPageScript('rokt-launcher');
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

      await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, false);

      pageScript.dispatchEvent(new Event('error'));
      expect(consoleError).toHaveBeenCalledWith('Error loading Rokt launcher script:', expect.any(Event));
    });

    const spyOnKitLogs = async () => {
      (window as any).Rokt = new (MockRoktForwarder as any)();
      await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true);
      const logSpy = vi.spyOn((window as any).mParticle.forwarder.testHelpers.LoggingService.prototype, 'log');
      (window as any).Rokt = undefined;
      (window as any).mParticle.Rokt = roktManagerWithoutLauncher();
      return logSpy;
    };

    it('logs LAUNCHER_SCRIPT_ADOPTED with the script origin and extensions', async () => {
      const logSpy = await spyOnKitLogs();
      addPageScript('rokt-launcher');

      await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, false);

      expect(logSpy).toHaveBeenCalledWith({
        message:
          'Rokt Kit: attached to a launcher script already on the page [origin=https://apps.rokt-api.com extensions=]',
        code: 'LAUNCHER_SCRIPT_ADOPTED',
      });
      expect(logSpy).not.toHaveBeenCalledWith(expect.objectContaining({ code: 'LAUNCHER_SCRIPT_SRC_MISMATCH' }));
    });

    it('logs LAUNCHER_SCRIPT_SRC_MISMATCH without the query string when the page script differs', async () => {
      const logSpy = await spyOnKitLogs();
      const pageScript = addPageScript('rokt-launcher');
      pageScript.src = 'https://cname.example.com/wsdk/integrations/launcher.js?extensions=a,b&token=secret';

      await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, false);

      expect(logSpy).toHaveBeenCalledWith({
        message:
          'Rokt Kit: the launcher script on the page differs from the one the kit builds ' +
          '[expected origin=https://apps.rokt-api.com extensions=] ' +
          '[actual origin=https://cname.example.com extensions=a,b]',
        code: 'LAUNCHER_SCRIPT_SRC_MISMATCH',
      });
      expect(JSON.stringify(logSpy.mock.calls)).not.toContain('secret');
      expect(logSpy).toHaveBeenCalledWith(expect.objectContaining({ code: 'LAUNCHER_SCRIPT_ADOPTED' }));
    });

    it('treats a configured domain that differs only in letter case as a match', async () => {
      const logSpy = await spyOnKitLogs();
      addPageScript('rokt-launcher');
      (window as any).mParticle.Rokt.domain = 'APPS.Rokt-Api.com';

      await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, false);

      expect(logSpy).toHaveBeenCalledWith(expect.objectContaining({ code: 'LAUNCHER_SCRIPT_ADOPTED' }));
      expect(logSpy).not.toHaveBeenCalledWith(expect.objectContaining({ code: 'LAUNCHER_SCRIPT_SRC_MISMATCH' }));
    });

    it('caps the extension list it logs from the page script', async () => {
      const logSpy = await spyOnKitLogs();
      const pageScript = addPageScript('rokt-launcher');
      pageScript.src = 'https://apps.rokt-api.com/wsdk/integrations/launcher.js?extensions=' + 'x'.repeat(500);

      await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, false);

      expect(logSpy).toHaveBeenCalledWith({
        message:
          'Rokt Kit: attached to a launcher script already on the page ' +
          `[origin=https://apps.rokt-api.com extensions=${'x'.repeat(200)}]`,
        code: 'LAUNCHER_SCRIPT_ADOPTED',
      });
    });

    it('logs neither code when the kit adds the launcher script itself', async () => {
      const logSpy = await spyOnKitLogs();

      await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, false);

      expect(document.querySelectorAll('#rokt-launcher').length).toBe(1);
      expect(logSpy).not.toHaveBeenCalledWith(expect.objectContaining({ code: 'LAUNCHER_SCRIPT_ADOPTED' }));
      expect(logSpy).not.toHaveBeenCalledWith(expect.objectContaining({ code: 'LAUNCHER_SCRIPT_SRC_MISMATCH' }));
    });

    it('creates one launcher when init runs twice while its own script loads', async () => {
      await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, false);
      await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, false);

      const rokt = new (MockRoktForwarder as any)();
      const createLauncher = vi.spyOn(rokt, 'createLauncher');
      (window as any).Rokt = rokt;
      document.getElementById('rokt-launcher')!.dispatchEvent(new Event('load'));

      await waitForCondition(() => rokt.createLauncherCalled === true);
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(document.querySelectorAll('#rokt-launcher').length).toBe(1);
      expect(createLauncher).toHaveBeenCalledTimes(1);
    });

    it('logs no adoption when init runs twice while its own script loads', async () => {
      const logSpy = await spyOnKitLogs();

      await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, false);
      await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, false);

      expect(logSpy).not.toHaveBeenCalledWith(expect.objectContaining({ code: 'LAUNCHER_SCRIPT_ADOPTED' }));
    });

    it('marks the thank you element loaded when its in-flight script loads', async () => {
      const pageScript = addPageScript('rokt-thank-you-element');

      await (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
          roktExtensions: '[{"jsmap":null,"map":null,"maptype":"StaticList","value":"thank-you-journey"}]',
        },
        reportService.cb,
        false,
      );

      expect((window as any).mParticle.forwarder._isThankYouElementLoaded).toBe(false);
      pageScript.dispatchEvent(new Event('load'));
      expect((window as any).mParticle.forwarder._isThankYouElementLoaded).toBe(true);
    });
  });

  describe('#generateLauncherScript', () => {
    const baseUrl = 'https://apps.rokt-api.com/wsdk/integrations/launcher.js';

    beforeEach(() => {
      (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
        },
        reportService.cb,
        true,
      );
    });

    it('should return base URL when no domain is passed', () => {
      const url = (window as any).mParticle.forwarder.testHelpers.generateLauncherScript();
      expect(url).toBe(baseUrl);
    });

    it('should return an updated base URL with CNAME when domain is passed', () => {
      expect((window as any).mParticle.forwarder.testHelpers.generateLauncherScript('cname.rokt.com')).toBe(
        'https://cname.rokt.com/wsdk/integrations/launcher.js',
      );
    });

    it('should use a chrome-extension origin verbatim so the launcher loads from the bundled extension', () => {
      expect(
        (window as any).mParticle.forwarder.testHelpers.generateLauncherScript('chrome-extension://abcdef123/rokt'),
      ).toBe('chrome-extension://abcdef123/rokt/wsdk/integrations/launcher.js');
    });

    it('should trim a trailing slash from a full origin so the path join stays clean', () => {
      expect(
        (window as any).mParticle.forwarder.testHelpers.generateLauncherScript('chrome-extension://abcdef123/rokt/'),
      ).toBe('chrome-extension://abcdef123/rokt/wsdk/integrations/launcher.js');
    });

    it('should preserve an http origin for local development', () => {
      expect((window as any).mParticle.forwarder.testHelpers.generateLauncherScript('http://localhost:8001')).toBe(
        'http://localhost:8001/wsdk/integrations/launcher.js',
      );
    });

    it('should return base URL when no extensions are provided', () => {
      const url = (window as any).mParticle.forwarder.testHelpers.generateLauncherScript();
      expect(url).toBe(baseUrl);
    });

    it('should return base URL when extensions is null or undefined', () => {
      expect((window as any).mParticle.forwarder.testHelpers.generateLauncherScript(undefined, null)).toBe(baseUrl);

      expect((window as any).mParticle.forwarder.testHelpers.generateLauncherScript(undefined, undefined)).toBe(
        baseUrl,
      );
    });

    it('should correctly append a single extension', () => {
      const url = (window as any).mParticle.forwarder.testHelpers.generateLauncherScript(undefined, [
        'cos-extension-detection',
      ]);
      expect(url).toBe(baseUrl + '?extensions=cos-extension-detection');
    });

    it('should correctly append multiple extensions', () => {
      const url = (window as any).mParticle.forwarder.testHelpers.generateLauncherScript(undefined, [
        'cos-extension-detection',
        'experiment-monitoring',
        'sponsored-payments-apple-pay',
      ]);
      expect(url).toBe(
        baseUrl + '?extensions=cos-extension-detection,' + 'experiment-monitoring,' + 'sponsored-payments-apple-pay',
      );
    });
  });

  describe('#generateThankYouElementScript', () => {
    const baseUrl = 'https://apps.rokt-api.com/rokt-elements/rokt-element-thank-you.js';

    beforeEach(() => {
      (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true);
    });

    it('should return base URL when no domain is passed', () => {
      const url = (window as any).mParticle.forwarder.testHelpers.generateThankYouElementScript(undefined);
      expect(url).toBe(baseUrl);
    });

    it('should return an updated base URL with CNAME when domain is passed', () => {
      const url = (window as any).mParticle.forwarder.testHelpers.generateThankYouElementScript('cname.rokt.com');
      expect(url).toBe('https://cname.rokt.com/rokt-elements/rokt-element-thank-you.js');
    });

    it('should use a full custom origin verbatim', () => {
      const url = (window as any).mParticle.forwarder.testHelpers.generateThankYouElementScript(
        'chrome-extension://abcdef123/rokt',
      );
      expect(url).toBe('chrome-extension://abcdef123/rokt/rokt-elements/rokt-element-thank-you.js');
    });
  });

  describe('#roktExtensions', () => {
    beforeEach(() => {
      (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true);
    });

    describe('extractRoktExtensionConfig', () => {
      it('should correctly map known extension names to their query parameters', () => {
        const settingsString =
          '[{&quot;jsmap&quot;:null,&quot;map&quot;:null,&quot;maptype&quot;:&quot;StaticList&quot;,&quot;value&quot;:&quot;cos-extension-detection&quot;},{&quot;jsmap&quot;:null,&quot;map&quot;:null,&quot;maptype&quot;:&quot;StaticList&quot;,&quot;value&quot;:&quot;experiment-monitoring&quot;}]';

        const result = (window as any).mParticle.forwarder.testHelpers.extractRoktExtensionConfig(settingsString);
        expect(result.roktExtensionsQueryParams).toEqual(['cos-extension-detection', 'experiment-monitoring']);
        expect(result.legacyRoktExtensions).toEqual([]);
        expect(result.loadThankYouElement).toBe(false);
      });

      it('should separate thank-you-journey into legacyRoktExtensions and set loadThankYouElement', () => {
        const settingsString =
          '[{"jsmap":null,"map":null,"maptype":"StaticList","value":"thank-you-journey"},{"jsmap":null,"map":null,"maptype":"StaticList","value":"instant-purchase"}]';

        const result = (window as any).mParticle.forwarder.testHelpers.extractRoktExtensionConfig(settingsString);
        expect(result.roktExtensionsQueryParams).toEqual(['instant-purchase']);
        expect(result.legacyRoktExtensions).toEqual(['ThankYouPageJourney']);
        expect(result.loadThankYouElement).toBe(true);
      });
    });

    it('should fetch thank you element resource when thank you element extension is provided', async () => {
      document.getElementById('rokt-thank-you-element')?.remove();
      document.getElementById('rokt-launcher')?.remove();

      (window as any).Rokt = undefined;
      (window as any).mParticle.Rokt = {
        attachKit: async (kit: any) => {
          (window as any).mParticle.Rokt.kit = kit;
        },
        filters: {
          userAttributesFilters: [],
          filterUserAttributes: (attrs: any) => attrs,
          filteredUser: { getMPID: () => '123' },
        },
        use: () => Promise.resolve(),
        flushOnShoppableAdsReadyMessageQueue: () => {},
      };

      await (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
          roktExtensions: '[{"jsmap":null,"map":null,"maptype":"StaticList","value":"thank-you-journey"}]',
        },
        reportService.cb,
        false,
      );

      const tyeScript = document.getElementById('rokt-thank-you-element') as HTMLScriptElement;
      expect(tyeScript).not.toBeNull();
      expect(tyeScript.src).toContain('/rokt-elements/rokt-element-thank-you.js');
    });

    it('should call launcher.use with ThankYouPageJourney when thank-you-journey extension is provided', async () => {
      document.getElementById('rokt-thank-you-element')?.remove();
      document.getElementById('rokt-launcher')?.remove();

      const useCalls: string[] = [];
      const mockLauncher = {
        selectPlacements: () => {},
        hashAttributes: () => {},
        use: (name: string) => {
          useCalls.push(name);
        },
      };

      (window as any).Rokt = undefined;
      (window as any).mParticle.Rokt = {
        attachKit: async (kit: any) => {
          (window as any).mParticle.Rokt.kit = kit;
        },
        filters: {
          userAttributesFilters: [],
          filterUserAttributes: (attrs: any) => attrs,
          filteredUser: { getMPID: () => '123' },
        },
        flushOnShoppableAdsReadyMessageQueue: () => {},
      };

      await (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
          roktExtensions: '[{"jsmap":null,"map":null,"maptype":"StaticList","value":"thank-you-journey"}]',
        },
        reportService.cb,
        false,
      );

      // Use a synchronous thenable so this.launcher is set before registerLegacyExtensions runs
      (window as any).Rokt = new (MockRoktForwarder as any)();
      (window as any).Rokt.createLauncher = () => ({
        then: (onFulfilled: (launcher: typeof mockLauncher) => void) => {
          onFulfilled(mockLauncher);
          return { catch: () => {} };
        },
      });

      const launcherScript = document.getElementById('rokt-launcher') as HTMLScriptElement;
      launcherScript.onload!(new Event('load'));

      expect(useCalls).toContain('ThankYouPageJourney');
    });

    it('should fetch thank you element resource when thank you element extension is provided', async () => {
      document.getElementById('rokt-thank-you-element')?.remove();
      document.getElementById('rokt-launcher')?.remove();

      (window as any).Rokt = undefined;
      (window as any).mParticle.Rokt = {
        attachKit: async (kit: any) => {
          (window as any).mParticle.Rokt.kit = kit;
        },
        filters: {
          userAttributesFilters: [],
          filterUserAttributes: (attrs: any) => attrs,
          filteredUser: { getMPID: () => '123' },
        },
        use: () => Promise.resolve(),
        flushOnShoppableAdsReadyMessageQueue: () => {},
      };

      await (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
          roktExtensions: '[{"jsmap":null,"map":null,"maptype":"StaticList","value":"thank-you-journey"}]',
        },
        reportService.cb,
        false,
      );

      const tyeScript = document.getElementById('rokt-thank-you-element') as HTMLScriptElement;
      expect(tyeScript).not.toBeNull();
      expect(tyeScript.src).toContain('/rokt-elements/rokt-element-thank-you.js');
    });

    it('should call launcher.use with ThankYouPageJourney when thank-you-journey extension is provided', async () => {
      document.getElementById('rokt-thank-you-element')?.remove();
      document.getElementById('rokt-launcher')?.remove();

      const useCalls: string[] = [];

      (window as any).Rokt = undefined;
      (window as any).mParticle.Rokt = {
        attachKit: async (kit: any) => {
          (window as any).mParticle.Rokt.kit = kit;
        },
        filters: {
          userAttributesFilters: [],
          filterUserAttributes: (attrs: any) => attrs,
          filteredUser: { getMPID: () => '123' },
        },
        flushOnShoppableAdsReadyMessageQueue: () => {},
      };

      await (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
          roktExtensions: '[{"jsmap":null,"map":null,"maptype":"StaticList","value":"thank-you-journey"}]',
        },
        reportService.cb,
        false,
      );

      const mockLauncher = {
        selectPlacements: () => {},
        hashAttributes: () => {},
        use: (name: string) => {
          useCalls.push(name);
        },
      };

      // Use a synchronous thenable so this.launcher is set before registerLegacyExtensions runs
      (window as any).Rokt = new (MockRoktForwarder as any)();
      (window as any).Rokt.createLauncher = () => ({
        then: (onFulfilled: (launcher: typeof mockLauncher) => void) => {
          onFulfilled(mockLauncher);
          return { catch: () => {} };
        },
      });

      const launcherScript = document.getElementById('rokt-launcher') as HTMLScriptElement;
      launcherScript.onload!(new Event('load'));

      expect(useCalls).toContain('ThankYouPageJourney');
    });

    it('should handle invalid setting strings', () => {
      expect((window as any).mParticle.forwarder.testHelpers.extractRoktExtensionConfig('NONE')).toEqual({
        roktExtensionsQueryParams: [],
        legacyRoktExtensions: [],
        loadThankYouElement: false,
      });
      expect((window as any).mParticle.forwarder.testHelpers.extractRoktExtensionConfig(undefined)).toEqual({
        roktExtensionsQueryParams: [],
        legacyRoktExtensions: [],
        loadThankYouElement: false,
      });
      expect((window as any).mParticle.forwarder.testHelpers.extractRoktExtensionConfig(null)).toEqual({
        roktExtensionsQueryParams: [],
        legacyRoktExtensions: [],
        loadThankYouElement: false,
      });
    });
  });

  describe('checkout intent from the core SDK', () => {
    let kit: any;
    let placements: ReturnType<typeof vi.fn>;
    let create: ReturnType<typeof vi.fn>;
    let clock = 4000000000000;
    const buildSettings = (extra: Record<string, unknown> = {}) => ({
      accountId: 'intent-entry',
      preselectionConfig: JSON.stringify({
        schemaVersion: 1,
        entries: [
          {
            pathname: '/intent-checkout',
            targetPageIdentifier: 'confirmation',
            attributeKeys: ['tier'],
            ...extra,
          },
        ],
      }),
    });
    const settings = buildSettings();
    const emit = (kind = 'commit') => {
      vi.setSystemTime(Date.now() + 1);
      const signal = Object.freeze({ kind, t: Date.now() });
      kit.onCheckoutIntent(signal);
      return signal;
    };
    const reinit = async (nextSettings: Record<string, unknown>) => {
      kit.init(nextSettings, reportService.cb, true, null, {});
      await vi.advanceTimersByTimeAsync(1);
    };
    const arriveOnTargetPage = async () => {
      window.history.replaceState({}, '', '/intent-confirmation');
      await kit.selectPlacements({ attributes: {}, identifier: 'confirmation' });
      await vi.advanceTimersByTimeAsync(1);
    };
    const diagnosticLines = (spy: { mock: { calls: unknown[][] } }, reason: string): string[] =>
      spy.mock.calls
        .map(([entry]) => (entry as { message: string }).message)
        .filter((message) => message.includes(`[reason=${reason}]`));
    beforeEach(async () => {
      vi.useFakeTimers();
      clock += 10000;
      vi.setSystemTime(clock);
      window.history.replaceState({}, '', '/intent-checkout');
      window.sessionStorage.clear();
      setDevicePersistenceDisabled(false);
      kit = (window as any).mParticle.forwarder;
      kit.launcher = null;
      kit.isInitialized = false;
      kit._preselectState = { pending: [] };
      kit._lastPreselectPathname = undefined;
      kit._launcherAttachState = { lifecycle: 'unattached' };
      kit._workspaceSearchInFlightPromise = null;
      kit._workspaceLastSearchedIdentitiesKey = undefined;
      const user = {
        getMPID: () => 'intent-user',
        getUserIdentities: () => ({
          userIdentities: { customerid: 'intent-user', email: 'intent-user@example.test' },
        }),
        getAllUserAttributes: () => ({ tier: 'gold' }),
      };
      const rokt = new (MockRoktForwarder as any)();
      (window as any).Rokt = rokt;
      (window as any).mParticle.Rokt = rokt;
      rokt.launcherOptions = {};
      rokt.attachKit = vi.fn();
      rokt.filters = {
        filteredUser: user,
        userAttributeFilters: [],
        filterUserAttributes: (attributes: any) => attributes,
      };
      kit.filters = rokt.filters;
      kit.userAttributes = { tier: 'gold' };
      placements = vi.fn();
      create = vi.fn(async () => ({
        selectPlacements: placements,
        terminate: async () => undefined,
        enablePreselection: true,
      }));
      rokt.createLauncher = create;
      rokt.isCheckoutIntentLive = () => true;
      await reinit(settings);
    });
    afterEach(() => {
      vi.useRealTimers();
      window.history.replaceState({}, '', '/');
      window.sessionStorage.clear();
      kit.userIdentifiedInWorkspace = false;
      kit._workspaceSearchInFlightPromise = null;
      kit._workspaceLastSearchedIdentitiesKey = undefined;
      kit._preselectState = { pending: [] };
      kit._lastPreselectPathname = undefined;
      kit.onCheckoutIntent = undefined;
      kit.onPaymentPick = undefined;
      applyPreselectionConfigSetting('intent-entry', undefined);
      Object.defineProperty(navigator, 'globalPrivacyControl', {
        configurable: true,
        value: undefined,
      });
    });
    it('reports checkout intent active only when the core SDK says it is live', () => {
      const rokt = (window as any).mParticle.Rokt;
      const original = rokt.isCheckoutIntentLive;
      const isActive = () => (kit as any).buildPreselectHost().isCheckoutIntentActive();
      try {
        rokt.isCheckoutIntentLive = () => true;
        expect(isActive()).toBe(true);
        rokt.isCheckoutIntentLive = () => false;
        expect(isActive()).toBe(false);
        rokt.isCheckoutIntentLive = () => {
          throw new Error('boom');
        };
        expect(isActive()).toBe(false);
        delete rokt.isCheckoutIntentLive;
        expect(isActive()).toBe(false);
      } finally {
        rokt.isCheckoutIntentLive = original;
      }
    });
    it('reports link intent withheld only when the core SDK says link clicks are not forwarded', () => {
      expect(kit.supportsLinkIntentWithholding).toBe(true);
      const rokt = (window as any).mParticle.Rokt;
      const original = rokt.areAutoLinkClicksForwarded;
      const isWithheld = () => (kit as any).buildPreselectHost().isLinkIntentWithheld();
      try {
        rokt.areAutoLinkClicksForwarded = () => false;
        expect(isWithheld()).toBe(true);
        rokt.areAutoLinkClicksForwarded = () => true;
        expect(isWithheld()).toBe(false);
        rokt.areAutoLinkClicksForwarded = () => {
          throw new Error('boom');
        };
        expect(isWithheld()).toBe(false);
        delete rokt.areAutoLinkClicksForwarded;
        expect(isWithheld()).toBe(false);
      } finally {
        rokt.areAutoLinkClicksForwarded = original;
      }
    });
    it('keeps the delay on a core that only reports intent suppression', async () => {
      const rokt = (window as any).mParticle.Rokt;
      delete rokt.isCheckoutIntentLive;
      rokt.isCheckoutIntentSuppressed = () => false;
      expect((kit as any).buildPreselectHost().isCheckoutIntentActive()).toBe(false);
    });
    it('sets onCheckoutIntent for any account with pre-selection entries', async () => {
      expect(kit.onCheckoutIntent).toBeTypeOf('function');
      await reinit({ accountId: 'no-preselection-entries' });
      expect(kit.onCheckoutIntent).toBeUndefined();
    });
    it('hands the core its entry intent selectors, and none when the setting has none', async () => {
      expect(kit.checkoutIntentSelectors).toBeUndefined();
      await reinit(
        buildSettings({ intentSelectors: { commit: ['button.place-order'], checkoutStep: ['#to-checkout'] } }),
      );
      expect(kit.checkoutIntentSelectors).toEqual({
        commit: ['button.place-order'],
        checkout_step: ['#to-checkout'],
      });
      await reinit({ accountId: 'no-preselection-entries' });
      expect(kit.checkoutIntentSelectors).toBeUndefined();
    });
    it('merges intent selectors across entries without repeats', async () => {
      await reinit({
        accountId: 'intent-entry',
        preselectionConfig: JSON.stringify({
          schemaVersion: 1,
          entries: [
            {
              pathname: '/intent-cart',
              targetPageIdentifier: 'cart_page',
              attributeKeys: ['tier'],
              intentSelectors: { commit: ['#buy'], checkoutStep: ['#to-checkout'] },
            },
            {
              pathname: '/intent-checkout',
              targetPageIdentifier: 'confirmation',
              attributeKeys: ['tier'],
              intentSelectors: { commit: ['#buy', '.place-order'], checkoutStep: ['#to-checkout', '#next'] },
            },
          ],
        }),
      });
      expect(kit.checkoutIntentSelectors).toEqual({
        commit: ['#buy', '.place-order'],
        checkout_step: ['#to-checkout', '#next'],
      });
    });
    it("hands the core an entry's commit labels only on that entry's own pathnames", async () => {
      await reinit({
        accountId: 'intent-entry',
        preselectionConfig: JSON.stringify({
          schemaVersion: 1,
          entries: [
            {
              pathname: '/intent-checkout',
              pathnames: ['/intent-checkout/*/pay'],
              targetPageIdentifier: 'confirmation',
              attributeKeys: ['tier'],
              intentLabels: { commit: ['book now', 'buy'] },
            },
            {
              pathname: '/intent-cart',
              targetPageIdentifier: 'cart_page',
              attributeKeys: ['tier'],
              intentSelectors: { commit: ['#buy'] },
            },
          ],
        }),
      });
      expect(kit.checkoutIntentSelectors).toEqual({ commit: ['#buy'], commit_labels: ['book now', 'buy'] });
      window.history.replaceState({}, '', '/intent-checkout/123/pay/');
      expect(kit.checkoutIntentSelectors).toEqual({ commit: ['#buy'], commit_labels: ['book now', 'buy'] });
      window.history.replaceState({}, '', '/intent-cart');
      expect(kit.checkoutIntentSelectors).toEqual({ commit: ['#buy'] });
      window.history.replaceState({}, '', '/intent-checkout/123');
      expect(kit.checkoutIntentSelectors).toEqual({ commit: ['#buy'] });
    });
    it('hands the core no commit labels off the route of the only entry that lists them', async () => {
      await reinit(buildSettings({ intentLabels: { commit: ['buy'] } }));
      expect(kit.checkoutIntentSelectors).toEqual({ commit_labels: ['buy'] });
      window.history.replaceState({}, '', '/intent-list');
      expect(kit.checkoutIntentSelectors).toBeUndefined();
    });
    it('fires on a selector-matched commit the same as a label-matched one', async () => {
      await reinit(buildSettings({ intentSelectors: { commit: ['button.place-order'] } }));
      kit.onCheckoutIntent!({ kind: 'commit', t: Date.now(), source: 'selector', pathname: '/intent-checkout' });
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(1);
      expect(placements.mock.calls[0][0].attributes['rokt.preselecttrigger']).toBe('intent_commit|/intent-checkout');
    });
    it('sets onPaymentPick for any account with pre-selection entries', async () => {
      expect(kit.onPaymentPick).toBeTypeOf('function');
      await reinit({ accountId: 'no-preselection-entries' });
      expect(kit.onPaymentPick).toBeUndefined();
    });
    it('fires a signal between terminate and the next placement, awaiting recreate', async () => {
      await kit.terminate();
      emit();
      await vi.advanceTimersByTimeAsync(1);
      expect(create).toHaveBeenCalledTimes(2);
      expect(placements).toHaveBeenCalledTimes(1);
      expect(placements.mock.calls[0][0].attributes['rokt.preselecttrigger']).toBe('intent_commit|/intent-checkout');
    });
    it('fires on the click for an entry whose setting still carries intentTrigger observe', async () => {
      await reinit(buildSettings({ intentTrigger: 'observe', dispatchDelayMs: 5000 }));
      emit('commit');
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(1);
      expect(placements.mock.calls[0][0].attributes['rokt.preselecttrigger']).toBe('intent_commit|/intent-checkout');
    });
    it('only observes a checkout step signal', async () => {
      const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
      emit('checkout_step');
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).not.toHaveBeenCalled();
      expect(diagnosticLines(logSpy, 'intent_observed')).toEqual([
        expect.stringContaining('[intent_kind=checkout_step]'),
      ]);
    });
    it('drops a signal while the core SDK suppresses checkout intent', async () => {
      (window as any).mParticle.Rokt.isCheckoutIntentLive = () => false;
      const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
      emit('commit');
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).not.toHaveBeenCalled();
      expect(diagnosticLines(logSpy, 'intent_observed')).toEqual([]);
    });
    describe('a payment pick just after the confirm tap', () => {
      const preselectCalls = () =>
        placements.mock.calls.map(([options]) => options).filter((options) => options.preselect === true);
      const pick = (family: string) =>
        kit.onPaymentPick(Object.freeze({ t: Date.now(), pathname: '/intent-checkout', family }));
      beforeEach(async () => {
        await reinit(
          buildSettings({
            attributeKeys: ['tier', 'paymenttype'],
            preselectAttributeDefaults: {
              paymenttype: { value: 'credit_card', byPaymentPick: { card: 'credit_card', apple_pay: 'apple_pay' } },
            },
          }),
        );
      });
      it('fires the tap again with an Apple Pay session the page began after the call went out', async () => {
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
        emit('commit');
        await vi.advanceTimersByTimeAsync(1);
        expect(preselectCalls()).toHaveLength(1);
        expect(preselectCalls()[0].attributes.paymenttype).toBe('credit_card');

        await vi.advanceTimersByTimeAsync(300);
        pick('apple_pay');
        await vi.advanceTimersByTimeAsync(1);
        expect(preselectCalls()).toHaveLength(2);
        expect(preselectCalls()[1]).toEqual({
          ...preselectCalls()[0],
          attributes: { ...preselectCalls()[0].attributes, paymenttype: 'apple_pay' },
        });
        // The re-send logs under its own reason, so fires counted by reason stay one per tap.
        expect(diagnosticLines(logSpy, 'intent')).toEqual([expect.stringContaining('[intent_kind=commit]')]);
        expect(diagnosticLines(logSpy, 'intent_refire')).toEqual([
          expect.stringMatching(/^Rokt Kit: preselect fired \[reason=intent_refire\].*\[intent_kind=commit\]/),
        ]);
      });
      it('fires the tap again when a pick of another family drops a carried payment value', async () => {
        await reinit(
          buildSettings({
            attributeKeys: ['tier', 'paymenttype'],
            preselectAttributeDefaults: { paymenttype: { value: 'visa', byLastArrival: ['visa', 'paypal'] } },
          }),
        );
        recordPreselectLastArrival('intent-entry', 'confirmation', 'paymenttype', 'paypal', 'intent-user');
        try {
          emit('commit');
          await vi.advanceTimersByTimeAsync(1);
          expect(preselectCalls().map((options) => options.attributes.paymenttype)).toEqual(['paypal']);

          await vi.advanceTimersByTimeAsync(300);
          pick('card');
          await vi.advanceTimersByTimeAsync(1);
          expect(preselectCalls().map((options) => options.attributes.paymenttype)).toEqual(['paypal', 'visa']);
        } finally {
          clearPreselectLastArrivals('intent-entry');
        }
      });
      it('keeps a carried value of no known family through an unmapped pick, and resends for a mapped one', async () => {
        await reinit(
          buildSettings({
            attributeKeys: ['tier', 'paymenttype'],
            preselectAttributeDefaults: {
              paymenttype: { value: 'visa', byPaymentPick: { apple_pay: 'apple_pay' }, byLastArrival: ['visa', 'jcb'] },
            },
          }),
        );
        recordPreselectLastArrival('intent-entry', 'confirmation', 'paymenttype', 'jcb', 'intent-user');
        try {
          emit('commit');
          await vi.advanceTimersByTimeAsync(1);
          await vi.advanceTimersByTimeAsync(300);
          pick('card');
          await vi.advanceTimersByTimeAsync(1);
          expect(preselectCalls().map((options) => options.attributes.paymenttype)).toEqual(['jcb']);

          pick('apple_pay');
          await vi.advanceTimersByTimeAsync(1);
          expect(preselectCalls().map((options) => options.attributes.paymenttype)).toEqual(['jcb', 'apple_pay']);
        } finally {
          clearPreselectLastArrivals('intent-entry');
        }
      });

      it('sends one more call per tap, however many picks follow', async () => {
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
        emit('commit');
        await vi.advanceTimersByTimeAsync(1);
        pick('apple_pay');
        await vi.advanceTimersByTimeAsync(100);
        pick('card');
        await vi.advanceTimersByTimeAsync(1);
        expect(preselectCalls().map((options) => options.attributes.paymenttype)).toEqual(['credit_card', 'apple_pay']);
        expect(diagnosticLines(logSpy, 'intent')).toHaveLength(1);
        expect(diagnosticLines(logSpy, 'intent_refire')).toHaveLength(1);
      });
      it('tags a re-send that had to wait for an attribute when it goes, and only that one', async () => {
        await reinit(
          buildSettings({
            attributeKeys: ['tier', 'paymenttype', 'boxoffice'],
            preselectAttributeDefaults: {
              paymenttype: { value: 'credit_card', byPaymentPick: { card: 'credit_card', apple_pay: 'apple_pay' } },
            },
          }),
        );
        kit.setUserAttribute('boxoffice', 'north');
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
        emit('commit');
        await vi.advanceTimersByTimeAsync(1);
        kit.removeUserAttribute('boxoffice');
        pick('apple_pay');
        await vi.advanceTimersByTimeAsync(1);
        expect(preselectCalls()).toHaveLength(1);
        kit.setUserAttribute('boxoffice', 'north');
        await vi.advanceTimersByTimeAsync(1);
        expect(preselectCalls().map((options) => options.attributes.paymenttype)).toEqual(['credit_card', 'apple_pay']);
        expect(diagnosticLines(logSpy, 'intent')).toHaveLength(1);
        expect(diagnosticLines(logSpy, 'intent_refire')).toHaveLength(1);
        expect(kit._preselectState.lateRefire).toBeFalsy();
      });
      it('clears the re-send mark when the re-send throws', async () => {
        emit('commit');
        await vi.advanceTimersByTimeAsync(1);
        kit._preselectState.latestIntentFire.refire = () => {
          throw new Error('replay failed');
        };
        try {
          pick('apple_pay');
        } catch {
          // Either way, the mark must not outlive the re-send.
        }
        expect(kit._preselectState.lateRefire).toBeFalsy();
      });
      it('logs a waiting re-send as the next tap\'s own call once the shopper taps again', async () => {
        await reinit(
          buildSettings({
            attributeKeys: ['tier', 'paymenttype', 'boxoffice'],
            preselectAttributeDefaults: {
              paymenttype: { value: 'credit_card', byPaymentPick: { card: 'credit_card', apple_pay: 'apple_pay' } },
            },
          }),
        );
        kit.setUserAttribute('boxoffice', 'north');
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
        emit('commit');
        await vi.advanceTimersByTimeAsync(1);
        kit.removeUserAttribute('boxoffice');
        pick('apple_pay');
        await vi.advanceTimersByTimeAsync(1);
        emit('commit');
        await vi.advanceTimersByTimeAsync(1);
        kit.setUserAttribute('boxoffice', 'north');
        await vi.advanceTimersByTimeAsync(1);
        expect(preselectCalls().map((options) => options.attributes.paymenttype)).toEqual(['credit_card', 'apple_pay']);
        expect(diagnosticLines(logSpy, 'intent')).toHaveLength(2);
        expect(diagnosticLines(logSpy, 'intent_refire')).toEqual([]);
      });
      it('leaves the call alone when the pick comes more than a second after the tap', async () => {
        emit('commit');
        await vi.advanceTimersByTimeAsync(1_001);
        pick('apple_pay');
        await vi.advanceTimersByTimeAsync(1);
        expect(preselectCalls()).toHaveLength(1);
      });
      it('leaves the call alone, logging nothing, when the pick sends the value it already sent', async () => {
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
        emit('commit');
        await vi.advanceTimersByTimeAsync(1);
        pick('card');
        await vi.advanceTimersByTimeAsync(1);
        expect(preselectCalls()).toHaveLength(1);
        expect(diagnosticLines(logSpy, 'active_preselection')).toEqual([]);
      });
      it('leaves the call alone once the shopper left the route', async () => {
        emit('commit');
        await vi.advanceTimersByTimeAsync(1);
        window.history.replaceState({}, '', '/intent-elsewhere');
        pick('apple_pay');
        await vi.advanceTimersByTimeAsync(1);
        expect(preselectCalls()).toHaveLength(1);
      });
      it('leaves an entry whose call reads no pick alone', async () => {
        await reinit(
          buildSettings({ attributeKeys: ['tier', 'paymenttype'], preselectAttributeDefaults: { paymenttype: 'credit_card' } }),
        );
        emit('commit');
        await vi.advanceTimersByTimeAsync(1);
        pick('apple_pay');
        await vi.advanceTimersByTimeAsync(1);
        expect(preselectCalls()).toHaveLength(1);
      });
      it('still fires the tap again for a pick exactly a second after it', async () => {
        emit('commit');
        await vi.advanceTimersByTimeAsync(1_000);
        pick('apple_pay');
        await vi.advanceTimersByTimeAsync(1);
        expect(preselectCalls().map((options) => options.attributes.paymenttype)).toEqual(['credit_card', 'apple_pay']);
      });
      it('fires a wallet tap on the entry route again too', async () => {
        emit('wallet');
        await vi.advanceTimersByTimeAsync(1);
        pick('apple_pay');
        await vi.advanceTimersByTimeAsync(1);
        expect(preselectCalls().map((options) => options.attributes.paymenttype)).toEqual(['credit_card', 'apple_pay']);
      });
      it('sends the page view the tap released again, keeping the attributes only its event carried', async () => {
        await reinit(
          buildSettings({
            attributeKeys: ['tier', 'paymenttype', 'currency'],
            preselectAttributeDefaults: {
              paymenttype: { value: 'credit_card', byPaymentPick: { card: 'credit_card', apple_pay: 'apple_pay' } },
            },
          }),
        );
        kit.process({ EventDataType: 3, EventName: 'page view', EventAttributes: { currency: 'usd' } });
        await vi.advanceTimersByTimeAsync(1);
        expect(preselectCalls()).toHaveLength(0);
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
        emit('commit');
        await vi.advanceTimersByTimeAsync(1);
        pick('apple_pay');
        await vi.advanceTimersByTimeAsync(1);
        expect(preselectCalls().map(({ attributes }) => [attributes.currency, attributes.paymenttype])).toEqual([
          ['usd', 'credit_card'],
          ['usd', 'apple_pay'],
        ]);
        expect(diagnosticLines(logSpy, 'intent')).toHaveLength(1);
        expect(diagnosticLines(logSpy, 'intent_refire')).toHaveLength(1);
      });
      it('sets the pick against the one the call went out with, when an auto click records it first', async () => {
        emit('commit');
        await vi.advanceTimersByTimeAsync(1);
        kit.process({
          EventDataType: 4,
          EventName: 'Auto Button Click',
          EventAttributes: { type: 'radio', checked: true, label: 'apple pay', is_auto_button_click: true },
        } as any);
        pick('apple_pay');
        await vi.advanceTimersByTimeAsync(1);
        expect(preselectCalls().map((options) => options.attributes.paymenttype)).toEqual(['credit_card', 'apple_pay']);
      });
      it('lets a call still waiting for an attribute read the pick when it goes, with no extra call', async () => {
        await reinit(
          buildSettings({
            attributeKeys: ['tier', 'paymenttype', 'boxoffice'],
            preselectAttributeDefaults: {
              paymenttype: { value: 'credit_card', byPaymentPick: { card: 'credit_card', apple_pay: 'apple_pay' } },
            },
          }),
        );
        emit('commit');
        await vi.advanceTimersByTimeAsync(1);
        pick('apple_pay');
        await vi.advanceTimersByTimeAsync(1);
        expect(preselectCalls()).toHaveLength(0);
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
        kit.setUserAttribute('boxoffice', 'north');
        await vi.advanceTimersByTimeAsync(1);
        expect(preselectCalls().map((options) => options.attributes.paymenttype)).toEqual(['apple_pay']);
        expect(diagnosticLines(logSpy, 'intent')).toHaveLength(1);
        expect(diagnosticLines(logSpy, 'intent_refire')).toEqual([]);
      });
      it('sends nothing more once another shopper is signed in', async () => {
        emit('commit');
        await vi.advanceTimersByTimeAsync(1);
        const user = kit.filters.filteredUser;
        kit.filters.filteredUser = { ...user, getMPID: () => 'other-user' };
        try {
          pick('apple_pay');
          await vi.advanceTimersByTimeAsync(1);
        } finally {
          kit.filters.filteredUser = user;
        }
        expect(preselectCalls()).toHaveLength(1);
      });
      describe('for an entry with alternate target pages', () => {
        const preselectIdentifiers = () => preselectCalls().map((options) => options.identifier);
        it('sets the pick against the one the call used, not one left from an earlier visit', async () => {
          await reinit(buildSettings({ alternateTargetPageIdentifiers: { byPaymentPick: { apple_pay: 'ap-page' } } }));
          pick('apple_pay');
          await vi.advanceTimersByTimeAsync(10);
          window.history.replaceState({}, '', '/elsewhere');
          kit.process({ EventDataType: 3, EventName: 'page view', EventAttributes: {} });
          await vi.advanceTimersByTimeAsync(1);
          window.history.replaceState({}, '', '/intent-checkout');
          kit.process({ EventDataType: 3, EventName: 'page view', EventAttributes: {} });
          await vi.advanceTimersByTimeAsync(1);
          emit('commit');
          await vi.advanceTimersByTimeAsync(1);
          pick('apple_pay');
          await vi.advanceTimersByTimeAsync(1);
          expect(preselectIdentifiers()).toEqual(['confirmation', 'ap-page']);
        });
        it('keeps the tap for a later pick when one maps to the page the call already went to', async () => {
          await reinit(
            buildSettings({
              alternateTargetPageIdentifiers: { byPaymentPick: { card: 'confirmation', apple_pay: 'ap-page' } },
            }),
          );
          emit('commit');
          await vi.advanceTimersByTimeAsync(1);
          pick('card');
          await vi.advanceTimersByTimeAsync(100);
          pick('apple_pay');
          await vi.advanceTimersByTimeAsync(1);
          expect(preselectIdentifiers()).toEqual(['confirmation', 'ap-page']);
        });
      });
      it('leaves the pick alone after a tap checkout intent dropped', async () => {
        (window as any).mParticle.Rokt.isCheckoutIntentLive = () => false;
        emit('commit');
        await vi.advanceTimersByTimeAsync(1);
        (window as any).mParticle.Rokt.isCheckoutIntentLive = () => true;
        pick('apple_pay');
        await vi.advanceTimersByTimeAsync(1);
        expect(preselectCalls()).toHaveLength(0);
      });
    });
    describe('a cart click', () => {
      let originalGetCurrentUser: unknown;
      let currentMpid: string;
      const clickCart = () => {
        vi.setSystemTime(Date.now() + 1);
        kit.onCheckoutIntent(Object.freeze({ kind: 'cart', t: Date.now(), source: 'label', pathname: '/intent-home' }));
      };
      beforeEach(() => {
        currentMpid = 'intent-user';
        originalGetCurrentUser = (window as any).mParticle.Identity.getCurrentUser;
        (window as any).mParticle.Identity.getCurrentUser = () => ({
          getMPID: () => currentMpid,
          getAllUserAttributes: () => ({ tier: 'gold' }),
          getUserIdentities: () => ({ userIdentities: {} }),
        });
        window.history.replaceState({}, '', '/intent-home');
      });
      afterEach(() => {
        (window as any).mParticle.Identity.getCurrentUser = originalGetCurrentUser;
      });
      it('fires the entry that opts in through the setting from another route, with its email on the call', async () => {
        await reinit(buildSettings({ cartIntent: true }));
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
        clickCart();
        await vi.advanceTimersByTimeAsync(1);
        expect(placements).toHaveBeenCalledTimes(1);
        const options = placements.mock.calls[0][0];
        expect(options).toEqual(expect.objectContaining({ identifier: 'confirmation', preselect: true }));
        expect(options).not.toHaveProperty('preselectBoundUser');
        expect(options.attributes).toEqual(
          expect.objectContaining({
            email: 'intent-user@example.test',
            tier: 'gold',
            'rokt.preselecttrigger': 'intent_cart_off_entry|/intent-checkout',
          }),
        );
        expect(diagnosticLines(logSpy, 'intent')).toEqual([
          expect.stringContaining('[intent_kind=cart] [intent_route=before_entry] [intent_source=label] [logged_in=false]'),
        ]);
      });
      it("drops a guest's call when another user takes over during the identity search, and forgets the fire", async () => {
        await reinit(buildSettings({ cartIntent: true }));
        let finishSearch: () => void = () => undefined;
        kit._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
          finishSearch = resolve;
        });
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
        clickCart();
        currentMpid = 'someone-else';
        finishSearch();
        await vi.advanceTimersByTimeAsync(1);
        expect(placements).not.toHaveBeenCalled();
        expect(diagnosticLines(logSpy, 'user_changed_dropped')).toEqual([
          'Rokt Kit: preselect missed [reason=user_changed_dropped]',
        ]);
        expect(diagnosticLines(logSpy, 'logged_in_dropped')).toEqual([]);

        kit._workspaceSearchInFlightPromise = null;
        currentMpid = 'intent-user';
        clickCart();
        await vi.advanceTimersByTimeAsync(1);
        expect(placements).toHaveBeenCalledTimes(1);
      });
      it('ignores a cart click for an entry whose setting leaves cartIntent out', async () => {
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
        clickCart();
        await vi.advanceTimersByTimeAsync(1);
        expect(placements).not.toHaveBeenCalled();
        expect(logSpy.mock.calls.map(([entry]) => (entry as { message: string }).message)).toEqual([]);
      });
    });
    describe('a page view with items in the cart', () => {
      let originalGetCurrentUser: unknown;
      let userAttributes: Record<string, unknown>;
      const pageView = async (pathname: string) => {
        window.history.replaceState({}, '', pathname);
        kit.process({ EventDataType: MessageType.PageView, EventName: 'page view', EventAttributes: {} });
        await vi.advanceTimersByTimeAsync(1);
      };
      const preselectCalls = () =>
        placements.mock.calls.map(([options]) => options).filter((options) => options.preselect === true);
      beforeEach(async () => {
        userAttributes = { tier: 'gold', cartItems: ['sku-1'] };
        const rokt = (window as any).mParticle.Rokt;
        rokt.filters.filteredUser = { ...rokt.filters.filteredUser, getAllUserAttributes: () => userAttributes };
        originalGetCurrentUser = (window as any).mParticle.Identity.getCurrentUser;
        (window as any).mParticle.Identity.getCurrentUser = () => ({
          getMPID: () => 'intent-user',
          getAllUserAttributes: () => userAttributes,
          getUserIdentities: () => ({ userIdentities: {} }),
        });
        await reinit(buildSettings({ cartIntent: true, cartUserAttribute: 'cartItems' }));
      });
      afterEach(() => {
        (window as any).mParticle.Identity.getCurrentUser = originalGetCurrentUser;
        window.localStorage.clear();
      });
      it('fires the cart entry off its route while checkout intent is live, with its usual cache match keys', async () => {
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
        await pageView('/intent-home');
        expect(preselectCalls()).toEqual([
          {
            attributes: expect.objectContaining({
              tier: 'gold',
              'rokt.preselecttrigger': 'pageview_cart|/intent-checkout',
            }),
            preselect: true,
            identifier: 'confirmation',
            omitUrl: true,
            cacheMatchKeys: ['tier'],
          },
        ]);
        expect(diagnosticLines(logSpy, 'fired')).toEqual([
          'Rokt Kit: preselect fired [reason=fired] [identity_types=customerid,email]',
        ]);
      });
      it('fires on a route change the kit watches', async () => {
        window.history.pushState({}, '', '/intent-list');
        kit.onRouteChange();
        await vi.advanceTimersByTimeAsync(1);
        expect(preselectCalls().map((options) => options.attributes['rokt.preselecttrigger'])).toEqual([
          'pageview_cart|/intent-checkout',
        ]);
      });
      it('fires once across page views, then holds off silently while the cart is the one the shopper reached the target page with', async () => {
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
        await pageView('/intent-home');
        await pageView('/intent-home');
        await pageView('/intent-list');
        expect(preselectCalls()).toHaveLength(1);

        await arriveOnTargetPage();
        await pageView('/intent-list');
        // Past the active record from the first fire, and after checkout intent reopens the arrival record, the
        // unchanged cart still holds the page view off.
        emit('frame');
        await vi.advanceTimersByTimeAsync(60_000);
        await pageView('/intent-home');
        expect(preselectCalls()).toHaveLength(1);
        expect(diagnosticLines(logSpy, 'active_preselection')).toEqual([]);

        userAttributes.cartItems = ['sku-1', 'sku-2'];
        await pageView('/intent-list');
        expect(preselectCalls()).toHaveLength(2);
      });
      it('never fires on the path the shopper reached the target page on', async () => {
        await arriveOnTargetPage();
        userAttributes.cartItems = ['sku-2'];
        await pageView('/intent-confirmation');
        expect(preselectCalls()).toHaveLength(0);

        await pageView('/intent-home');
        expect(preselectCalls()).toHaveLength(1);
      });
      it("fires when the shopper's cart fills while they stay on the page", async () => {
        userAttributes.cartItems = [];
        await pageView('/intent-home');
        expect(preselectCalls()).toHaveLength(0);

        userAttributes.cartItems = ['sku-1'];
        kit.setUserAttribute('cartItems', ['sku-1']);
        await vi.advanceTimersByTimeAsync(1);
        expect(preselectCalls()).toHaveLength(1);
      });
      it('drops the call when the email goes missing while it waits to go out, and fires again once it returns', async () => {
        let finishSearch: () => void = () => undefined;
        kit._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
          finishSearch = resolve;
        });
        const shopper = kit.filters.filteredUser;
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
        await pageView('/intent-home');
        kit.filters.filteredUser = {
          ...shopper,
          getUserIdentities: () => ({ userIdentities: { customerid: 'intent-user' } }),
        };
        finishSearch();
        await vi.advanceTimersByTimeAsync(1);
        expect(preselectCalls()).toHaveLength(0);
        expect(diagnosticLines(logSpy, 'no_strict_email')).toEqual([
          expect.stringContaining('[cause=lost_before_dispatch]'),
        ]);

        kit._workspaceSearchInFlightPromise = null;
        kit.filters.filteredUser = shopper;
        await pageView('/intent-home');
        expect(preselectCalls()).toHaveLength(1);
      });
      describe('after an add-to-cart click the page has not reported in the cart attribute', () => {
        const addToCart = async () => {
          vi.setSystemTime(Date.now() + 1);
          kit.onCheckoutIntent(
            Object.freeze({ kind: 'cart', t: Date.now(), source: 'label', pathname: '/intent-home', adds: true }),
          );
          await vi.advanceTimersByTimeAsync(1);
        };
        // A later visit: this tab's fire and active records are gone, the device's remembered add is not.
        const laterVisit = async () => {
          window.sessionStorage.clear();
          const before = preselectCalls().length;
          await pageView('/intent-home');
          return preselectCalls()
            .slice(before)
            .map((options) => options.attributes['rokt.preselecttrigger']);
        };
        const shopperMpid = () => String(kit.filters.filteredUser.getMPID());
        const cartAddRecord = () => readNamespacedField(STORAGE_NAMESPACE_KEY, 'preselectCartAdd:intent-entry');
        beforeEach(() => {
          delete userAttributes.cartItems;
          removeNamespacedField(STORAGE_NAMESPACE_KEY, 'preselectCartAdd:intent-entry');
        });
        it('counts the click only for the shopper who made it', async () => {
          await addToCart();
          const shopper = kit.filters.filteredUser;
          const currentUser = (window as any).mParticle.Identity.getCurrentUser;
          // Another shopper signs in on the same browser, with no logout in between.
          kit.filters.filteredUser = { ...shopper, getMPID: () => 'another-shopper' };
          (window as any).mParticle.Identity.getCurrentUser = () => ({
            ...currentUser(),
            getMPID: () => 'another-shopper',
          });
          expect(await laterVisit()).toEqual([]);

          kit.filters.filteredUser = shopper;
          (window as any).mParticle.Identity.getCurrentUser = currentUser;
          expect(await laterVisit()).toEqual(['pageview_cart|/intent-checkout']);
        });
        it('writes nothing to the device on logout under noTargeting', async () => {
          (window as any).mParticle.Rokt.launcherOptions.noTargeting = true;
          try {
            kit.onLogoutComplete({ getAllUserAttributes: () => ({}), getMPID: () => 'anonymous' });
            expect(cartAddRecord()).toBeUndefined();
          } finally {
            delete (window as any).mParticle.Rokt.launcherOptions.noTargeting;
          }
        });
        it('writes nothing to the device on logout for an account with no cart page view', async () => {
          await reinit(buildSettings({ cartIntent: true }));
          kit.onLogoutComplete({ getAllUserAttributes: () => ({}), getMPID: () => 'anonymous' });
          expect(cartAddRecord()).toBeUndefined();
        });
        afterEach(() => {
          removeNamespacedField(STORAGE_NAMESPACE_KEY, 'preselectCartAdd:intent-entry');
        });
        it('fires the cart entry on a later visit', async () => {
          await addToCart();
          expect(await laterVisit()).toEqual(['pageview_cart|/intent-checkout']);
        });
        it('fires nothing on a later visit without the click', async () => {
          expect(await laterVisit()).toEqual([]);
        });
        it('fires nothing for a cart click that only opened the cart', async () => {
          vi.setSystemTime(Date.now() + 1);
          kit.onCheckoutIntent(
            Object.freeze({ kind: 'cart', t: Date.now(), source: 'label', pathname: '/intent-home' }),
          );
          await vi.advanceTimersByTimeAsync(1);
          expect(await laterVisit()).toEqual([]);
        });
        it('lets the page\'s own cart attribute take over once the page sets it', async () => {
          await addToCart();
          userAttributes.cartItems = [];
          kit.setUserAttribute('cartItems', []);
          expect(wasPreselectCartAdded('intent-entry', shopperMpid())).toBe(false);
          expect(await laterVisit()).toEqual([]);
        });
        it.each([
          ['sets the cart attribute', () => kit.setUserAttribute('cartItems', [])],
          ['removes the cart attribute', () => kit.removeUserAttribute('cartItems')],
          [
            'logs the shopper out',
            () => kit.onLogoutComplete({ getAllUserAttributes: () => ({}), getMPID: () => 'anonymous' }),
          ],
        ])('ignores a click the page %s after, though it reaches the kit later', async (_, forget) => {
          vi.setSystemTime(Date.now() + 1);
          const clickedAt = Date.now();
          vi.setSystemTime(clickedAt + 5);
          forget();
          kit.onCheckoutIntent(
            Object.freeze({ kind: 'cart', t: clickedAt, source: 'label', pathname: '/intent-home', adds: true }),
          );
          await vi.advanceTimersByTimeAsync(1);
          expect(wasPreselectCartAdded('intent-entry', shopperMpid())).toBe(false);
        });
        it.each([
          ['the page removes the cart attribute', () => kit.removeUserAttribute('cartItems')],
          [
            'the shopper logs out',
            () => kit.onLogoutComplete({ getAllUserAttributes: () => ({}), getMPID: () => 'anonymous' }),
          ],
        ])('forgets the click when %s', async (_, forget) => {
          await addToCart();
          expect(wasPreselectCartAdded('intent-entry', shopperMpid())).toBe(true);
          forget();
          expect(wasPreselectCartAdded('intent-entry', shopperMpid())).toBe(false);
        });
      });
      it('waits on the entry route for the cart click, as before', async () => {
        await pageView('/intent-checkout');
        vi.advanceTimersByTime(60000);
        expect(preselectCalls()).toHaveLength(0);
      });
      it('asks core to keep only the configured cart attribute on the profile, in any casing', () => {
        expect(kit.isProfileKeptAttribute('cartItems')).toBe(true);
        expect(kit.isProfileKeptAttribute('CARTITEMS')).toBe(true);
        expect(kit.isProfileKeptAttribute('paymenttype')).toBe(false);
        expect(kit.isProfileKeptAttribute('cart_items')).toBe(false);
      });
      it('does not restore a cached non-empty cart attribute after selectPlacements clears it with an empty string', async () => {
        userAttributes = { tier: 'gold', basketContents: '[{"id":"1"}]' };
        await reinit(buildSettings({ cartIntent: true, cartUserAttribute: 'basketContents' }));
        (kit as any).userAttributes = { tier: 'gold', basketContents: '[{"id":"1"}]' };

        await kit.selectPlacements({
          identifier: 'checkout',
          attributes: { basketContents: '' },
        });

        expect((kit as any).userAttributes.basketContents).toBe('');
      });
      it('ignores the cart attribute on an entry whose setting leaves cartIntent out', async () => {
        await reinit(buildSettings({ cartUserAttribute: 'cartItems' }));
        await pageView('/intent-home');
        expect(preselectCalls()).toHaveLength(0);
      });
      it('leaves a cart attribute the kit caches off the pre-selection call, in any casing, and keeps it on the page\'s own call', async () => {
        userAttributes = { tier: 'gold', basketContents: ['sku-1'] };
        await reinit(buildSettings({ cartIntent: true, cartUserAttribute: 'basketContents' }));
        kit.setUserAttribute('BasketContents', ['sku-1']);
        await vi.advanceTimersByTimeAsync(1);
        await pageView('/intent-home');
        expect(preselectCalls()).toHaveLength(1);
        expect(preselectCalls()[0].attributes).toEqual(expect.objectContaining({ tier: 'gold' }));
        expect(Object.keys(preselectCalls()[0].attributes).map((key) => key.toLowerCase())).not.toContain(
          'basketcontents',
        );

        await arriveOnTargetPage();
        const arrival = placements.mock.calls.map(([options]) => options).find((options) => options.preselect !== true);
        expect(arrival.attributes).toEqual(expect.objectContaining({ BasketContents: ['sku-1'] }));
      });
      it('keeps the cart attribute on a second entry that matches on it, in its payload and its cache keys', async () => {
        userAttributes = { tier: 'gold', basketContents: ['sku-1'] };
        await reinit({
          accountId: 'intent-entry',
          preselectionConfig: JSON.stringify({
            schemaVersion: 1,
            entries: [
              {
                pathname: '/intent-product/*',
                targetPageIdentifier: 'bag',
                attributeKeys: ['tier'],
                cartIntent: true,
                cartUserAttribute: 'basketContents',
              },
              { pathname: '/intent-checkout', targetPageIdentifier: 'confirmation', attributeKeys: ['basketContents'] },
            ],
          }),
        });
        kit.setUserAttribute('basketContents', ['sku-1']);
        await vi.advanceTimersByTimeAsync(1);
        window.history.replaceState({}, '', '/intent-checkout');
        emit('commit');
        await vi.advanceTimersByTimeAsync(1);
        const checkoutCall = preselectCalls().find((options) => options.identifier === 'confirmation');
        expect(checkoutCall.attributes).toEqual(expect.objectContaining({ basketContents: ['sku-1'] }));
        expect(checkoutCall.cacheMatchKeys).toEqual(['basketContents']);

        await pageView('/intent-home');
        const bagCall = preselectCalls().find((options) => options.identifier === 'bag');
        expect(bagCall.attributes['rokt.preselecttrigger']).toBe('pageview_cart|/intent-product/*');
        expect(bagCall.attributes).not.toHaveProperty('basketContents');
      });
      it('keeps the cart attribute on the pre-selection call when the entry also matches on it', async () => {
        userAttributes = { tier: 'gold', basketContents: ['sku-1'] };
        await reinit(
          buildSettings({ cartIntent: true, cartUserAttribute: 'basketContents', attributeKeys: ['tier', 'basketContents'] }),
        );
        kit.setUserAttribute('basketContents', ['sku-1']);
        await vi.advanceTimersByTimeAsync(1);
        await pageView('/intent-home');
        expect(preselectCalls()).toHaveLength(1);
        expect(preselectCalls()[0].attributes).toEqual(expect.objectContaining({ basketContents: ['sku-1'] }));
      });
    });
    describe('an express tap before checkout', () => {
      let originalGetCurrentUser: unknown;
      let loggedIn: boolean;
      const tap = (kind = 'wallet') => {
        vi.setSystemTime(Date.now() + 1);
        kit.onCheckoutIntent(Object.freeze({ kind, t: Date.now(), source: 'vendor', pathname: '/intent-product' }));
      };
      beforeEach(() => {
        loggedIn = true;
        originalGetCurrentUser = (window as any).mParticle.Identity.getCurrentUser;
        (window as any).mParticle.Identity.getCurrentUser = () => ({
          getMPID: () => 'intent-user',
          isLoggedIn: () => loggedIn,
          getAllUserAttributes: () => ({ tier: 'gold' }),
          getUserIdentities: () => ({ userIdentities: {} }),
        });
        window.history.replaceState({}, '', '/intent-product');
      });
      afterEach(() => {
        (window as any).mParticle.Identity.getCurrentUser = originalGetCurrentUser;
      });
      it("fires a logged-in shopper's tap for the one entry with their email on the call", async () => {
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
        tap('wallet');
        await vi.advanceTimersByTimeAsync(1);
        expect(placements).toHaveBeenCalledTimes(1);
        const options = placements.mock.calls[0][0];
        expect(options).toEqual(expect.objectContaining({ identifier: 'confirmation', preselect: true }));
        expect(options.attributes).toEqual(
          expect.objectContaining({
            email: 'intent-user@example.test',
            tier: 'gold',
            'rokt.preselecttrigger': 'intent_wallet_off_entry|/intent-checkout',
          }),
        );
        expect(diagnosticLines(logSpy, 'intent')).toEqual([
          'Rokt Kit: preselect fired [reason=intent] [identity_types=customerid,email] [intent_kind=wallet] [intent_route=before_entry] [intent_source=vendor] [logged_in=true]',
        ]);
      });
      it("fires a logged-in shopper's tap only on a host the entry lists", async () => {
        await reinit(buildSettings({ hosts: ['shop.example.test'] }));
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
        tap('wallet');
        await vi.advanceTimersByTimeAsync(1);
        expect(placements).not.toHaveBeenCalled();
        expect(diagnosticLines(logSpy, 'intent_observed')).toEqual([
          'Rokt Kit: preselect skipped [reason=intent_observed] [intent_kind=wallet] [intent_route=before_entry] [intent_source=vendor] [has_email=true] [has_identity=true] [logged_in=true] [cause=unlisted_host]',
        ]);

        await reinit(buildSettings({ hosts: [window.location.hostname] }));
        tap('wallet');
        await vi.advanceTimersByTimeAsync(1);
        expect(placements).toHaveBeenCalledTimes(1);
      });
      it("only observes a guest's tap", async () => {
        loggedIn = false;
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
        tap('wallet');
        await vi.advanceTimersByTimeAsync(1);
        expect(placements).not.toHaveBeenCalled();
        expect(diagnosticLines(logSpy, 'intent_observed')).toEqual([
          expect.stringContaining('[intent_route=before_entry] [intent_source=vendor] [has_email=true] [has_identity=true] [logged_in=false]'),
        ]);
      });
      it("fires a guest's wallet tap once the page identifies the guest, with the hashed email on the call", async () => {
        loggedIn = false;
        await reinit({ ...settings, hashedEmailUserIdentityType: 'Other' });
        kit.filters.filteredUser = {
          getMPID: () => 'intent-user',
          getUserIdentities: () => ({ userIdentities: {} }),
          getAllUserAttributes: () => ({ tier: 'gold' }),
        };
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
        tap('wallet');
        await vi.advanceTimersByTimeAsync(3000);
        expect(placements).not.toHaveBeenCalled();

        kit.onUserIdentified({
          getMPID: () => 'intent-user',
          getUserIdentities: () => ({ userIdentities: { other: 'b'.repeat(64) } }),
          getAllUserAttributes: () => ({ tier: 'gold' }),
        });
        await vi.advanceTimersByTimeAsync(1);
        expect(placements).toHaveBeenCalledTimes(1);
        const options = placements.mock.calls[0][0];
        expect(options).toEqual(expect.objectContaining({ identifier: 'confirmation', preselect: true }));
        expect(options.attributes).toEqual(
          expect.objectContaining({
            emailsha256: 'b'.repeat(64),
            tier: 'gold',
            'rokt.preselecttrigger': 'intent_wallet_off_entry|/intent-checkout',
          }),
        );
        expect(diagnosticLines(logSpy, 'pending_identity')).toEqual([
          'Rokt Kit: preselect identity_arrived [reason=pending_identity] [intent_kind=wallet] [since_trigger_ms=3000]',
        ]);
        expect(diagnosticLines(logSpy, 'intent')).toEqual([
          'Rokt Kit: preselect fired [reason=intent] [identity_types=other] [intent_kind=wallet] [intent_route=before_entry] [intent_source=vendor] [logged_in=false]',
        ]);
      });
      describe('while the call waits to go out', () => {
        let finishSearch: () => void;
        beforeEach(() => {
          kit._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
            finishSearch = resolve;
          });
        });
        afterEach(() => {
          kit._workspaceSearchInFlightPromise = null;
        });
        it('sends it once the search ends with the same shopper still logged in, without the binding', async () => {
          tap('wallet');
          finishSearch();
          await vi.advanceTimersByTimeAsync(1);
          expect(placements).toHaveBeenCalledTimes(1);
          expect(placements.mock.calls[0][0]).not.toHaveProperty('preselectBoundUser');
        });
        it('drops it when another user takes over during the identity search, and forgets the fire', async () => {
          const shopper = kit.filters.filteredUser;
          const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
          tap('wallet');
          kit.filters.filteredUser = {
            getMPID: () => 'someone-else',
            getUserIdentities: () => ({ userIdentities: { email: 'someone-else@example.test' } }),
            getAllUserAttributes: () => ({}),
          };
          finishSearch();
          await vi.advanceTimersByTimeAsync(1);
          expect(placements).not.toHaveBeenCalled();
          expect(diagnosticLines(logSpy, 'logged_in_dropped')).toEqual([
            'Rokt Kit: preselect missed [reason=logged_in_dropped]',
          ]);

          kit._workspaceSearchInFlightPromise = null;
          kit.filters.filteredUser = shopper;
          tap('wallet');
          await vi.advanceTimersByTimeAsync(1);
          expect(placements).toHaveBeenCalledTimes(1);
        });
        it('drops it when the shopper logs out during the identity search', async () => {
          const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
          tap('commit');
          loggedIn = false;
          finishSearch();
          await vi.advanceTimersByTimeAsync(1);
          expect(placements).not.toHaveBeenCalled();
          expect(diagnosticLines(logSpy, 'logged_in_dropped')).toHaveLength(1);
        });
        it('drops it when the current user changes while the kit still holds the shopper', async () => {
          const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
          tap('wallet');
          (window as any).mParticle.Identity.getCurrentUser = () => ({
            getMPID: () => 'someone-else',
            isLoggedIn: () => true,
            getAllUserAttributes: () => ({}),
            getUserIdentities: () => ({ userIdentities: {} }),
          });
          finishSearch();
          await vi.advanceTimersByTimeAsync(1);
          expect(placements).not.toHaveBeenCalled();
          expect(diagnosticLines(logSpy, 'logged_in_dropped')).toHaveLength(1);
        });
        it('drops it when another user takes over while the launcher is recreated', async () => {
          kit._workspaceSearchInFlightPromise = null;
          await kit.terminate();
          const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
          tap('wallet');
          kit.filters.filteredUser = {
            getMPID: () => 'someone-else',
            getUserIdentities: () => ({ userIdentities: { email: 'someone-else@example.test' } }),
            getAllUserAttributes: () => ({}),
          };
          await vi.advanceTimersByTimeAsync(1);
          expect(create).toHaveBeenCalledTimes(2);
          expect(placements).not.toHaveBeenCalled();
          expect(diagnosticLines(logSpy, 'logged_in_dropped')).toHaveLength(1);
        });
        it('drops it when the shopper logs out while the launcher is recreated', async () => {
          kit._workspaceSearchInFlightPromise = null;
          await kit.terminate();
          const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
          tap('wallet');
          loggedIn = false;
          await vi.advanceTimersByTimeAsync(1);
          expect(create).toHaveBeenCalledTimes(2);
          expect(placements).not.toHaveBeenCalled();
          expect(diagnosticLines(logSpy, 'logged_in_dropped')).toHaveLength(1);
        });
      });
      it('fires once per checkout, then skips the confirm click on the entry route', async () => {
        tap('wallet');
        await vi.advanceTimersByTimeAsync(1);
        tap('commit');
        await vi.advanceTimersByTimeAsync(1);
        window.history.replaceState({}, '', '/intent-checkout');
        emit('commit');
        await vi.advanceTimersByTimeAsync(1);
        expect(placements).toHaveBeenCalledTimes(1);
      });
      it('skips a repeated tap with the same attributes, and fires again once they change', async () => {
        // A route change starts a fresh visit, so an earlier test's observed line does not hide this one's.
        kit.onRouteChange();
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
        tap('wallet');
        await vi.advanceTimersByTimeAsync(1);
        tap('commit');
        await vi.advanceTimersByTimeAsync(1);
        expect(placements).toHaveBeenCalledTimes(1);
        expect(diagnosticLines(logSpy, 'intent_observed')).toEqual([
          expect.stringContaining('[logged_in=true] [cause=active_preselection]'),
        ]);

        kit.userAttributes.tier = 'silver';
        tap('wallet');
        await vi.advanceTimersByTimeAsync(1);
        expect(placements).toHaveBeenCalledTimes(2);
        expect(placements.mock.calls[1][0].attributes.tier).toBe('silver');
      });
      it('fills byPaymentPick on a wallet tap after a reported arrival and counts each arrival once', async () => {
        await reinit(
          buildSettings({
            attributeKeys: ['tier', 'paymenttype'],
            preselectAttributeDefaults: {
              paymenttype: {
                value: 'card',
                byPaymentPick: { paypal: 'PayPal', apple_pay: 'Apple Pay' },
              },
            },
          }),
        );
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
        const preselectCalls = () =>
          placements.mock.calls.map(([options]) => options).filter((options) => options.preselect === true);

        kit.onPaymentPick(Object.freeze({ t: Date.now(), pathname: '/intent-product', family: 'paypal' }));
        tap('wallet');
        await vi.advanceTimersByTimeAsync(1);
        expect(preselectCalls()).toHaveLength(1);
        expect(preselectCalls()[0].attributes.paymenttype).toBe('PayPal');

        await arriveOnTargetPage();
        await arriveOnTargetPage();
        expect(diagnosticLines(logSpy, 'intent_arrival')).toEqual([
          'Rokt Kit: preselect arrived [reason=intent_arrival] [intent_seen=wallet] [lead=lt1s] [fired=true]' +
            ' [payment_guess=paypal] [payment_pick=paypal] [payment_arrival=absent] [payment_match=n/a]',
        ]);

        await vi.advanceTimersByTimeAsync(60_001);
        window.history.replaceState({}, '', '/intent-product');
        kit.onPaymentPick(Object.freeze({ t: Date.now(), pathname: '/intent-product', family: 'apple_pay' }));
        tap('wallet');
        await vi.advanceTimersByTimeAsync(1);
        expect(preselectCalls()).toHaveLength(2);
        expect(preselectCalls()[1].attributes.paymenttype).toBe('Apple Pay');

        await arriveOnTargetPage();
        await arriveOnTargetPage();
        expect(diagnosticLines(logSpy, 'intent_arrival')).toEqual([
          'Rokt Kit: preselect arrived [reason=intent_arrival] [intent_seen=wallet] [lead=lt1s] [fired=true]' +
            ' [payment_guess=paypal] [payment_pick=paypal] [payment_arrival=absent] [payment_match=n/a]',
          'Rokt Kit: preselect arrived [reason=intent_arrival] [intent_seen=wallet] [lead=lt1s] [fired=true]' +
            ' [payment_guess=apple_pay] [payment_pick=apple_pay] [payment_arrival=absent] [payment_match=n/a]',
        ]);

        await vi.advanceTimersByTimeAsync(60_001);
        window.history.replaceState({}, '', '/intent-product');
        tap('wallet');
        await vi.advanceTimersByTimeAsync(1);
        expect(preselectCalls()).toHaveLength(3);
        expect(preselectCalls()[2].attributes.paymenttype).toBe('card');

        await arriveOnTargetPage();
        await arriveOnTargetPage();
        expect(diagnosticLines(logSpy, 'intent_arrival')).toEqual([
          'Rokt Kit: preselect arrived [reason=intent_arrival] [intent_seen=wallet] [lead=lt1s] [fired=true]' +
            ' [payment_guess=paypal] [payment_pick=paypal] [payment_arrival=absent] [payment_match=n/a]',
          'Rokt Kit: preselect arrived [reason=intent_arrival] [intent_seen=wallet] [lead=lt1s] [fired=true]' +
            ' [payment_guess=apple_pay] [payment_pick=apple_pay] [payment_arrival=absent] [payment_match=n/a]',
          'Rokt Kit: preselect arrived [reason=intent_arrival] [intent_seen=wallet] [lead=lt1s] [fired=true]',
        ]);
      });
      it('falls back to the default on the next checkout when the router moves the page before the pick reaches the kit', async () => {
        await reinit(
          buildSettings({
            attributeKeys: ['tier', 'paymenttype'],
            preselectAttributeDefaults: {
              paymenttype: {
                value: 'card',
                byPaymentPick: { paypal: 'PayPal', apple_pay: 'Apple Pay' },
              },
            },
          }),
        );
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
        const processSpy = vi.spyOn(kit, 'process');
        const paymentPickSpy = vi.spyOn(kit, 'onPaymentPick');
        processSpy.mockClear();
        paymentPickSpy.mockClear();
        const preselectCalls = () =>
          placements.mock.calls.map(([options]) => options).filter((options) => options.preselect === true);

        try {
          tap('wallet');
          await vi.advanceTimersByTimeAsync(1);
          expect(preselectCalls()).toHaveLength(1);
          expect(preselectCalls()[0].attributes.paymenttype).toBe('card');

          const pickedAt = Date.now();
          const pickedPathname = window.location.pathname;
          requestAnimationFrame(() => {
            setTimeout(() => {
              kit.process({
                EventDataType: MessageType.PageEvent,
                EventName: 'Auto Button Click',
                Timestamp: pickedAt,
                EventAttributes: {
                  type: 'radio',
                  checked: true,
                  element_name: 'apple_pay',
                  label: 'apple pay',
                  is_auto_button_click: true,
                },
              } as any);
              kit.onPaymentPick?.(
                Object.freeze({
                  t: pickedAt,
                  pathname: pickedPathname,
                  names: ['apple pay', 'pay-apple'],
                }),
              );
            }, 0);
          });

          vi.setSystemTime(pickedAt + 10);
          window.history.replaceState({}, '', '/intent-confirmation');
          await kit.selectPlacements({ attributes: {}, identifier: 'confirmation' });
          expect(processSpy).not.toHaveBeenCalled();
          expect(paymentPickSpy).not.toHaveBeenCalled();

          vi.setSystemTime(pickedAt + 20);
          await vi.advanceTimersByTimeAsync(40);
          expect(processSpy).toHaveBeenCalledWith(
            expect.objectContaining({
              EventName: 'Auto Button Click',
              Timestamp: pickedAt,
              EventAttributes: expect.objectContaining({
                type: 'radio',
                checked: true,
                element_name: 'apple_pay',
                is_auto_button_click: true,
              }),
            }),
          );
          expect(paymentPickSpy).toHaveBeenCalledWith(
            expect.objectContaining({
              t: pickedAt,
              names: ['apple pay', 'pay-apple'],
            }),
          );

          await vi.advanceTimersByTimeAsync(60_001);
          window.history.replaceState({}, '', '/intent-product');
          tap('wallet');
          await vi.advanceTimersByTimeAsync(1);
          expect(preselectCalls()).toHaveLength(2);
          expect(preselectCalls()[1].attributes.paymenttype).toBe('card');

          await arriveOnTargetPage();
          expect(diagnosticLines(logSpy, 'intent_arrival')).toEqual([
            'Rokt Kit: preselect arrived [reason=intent_arrival] [intent_seen=wallet] [lead=lt1s] [fired=true]',
            'Rokt Kit: preselect arrived [reason=intent_arrival] [intent_seen=wallet] [lead=lt1s] [fired=true]',
          ]);
        } finally {
          processSpy.mockRestore();
          paymentPickSpy.mockRestore();
        }
      });
      it('ignores a first-checkout Auto Link Click delivered after the arrival on the next checkout', async () => {
        await reinit(
          buildSettings({
            attributeKeys: ['tier', 'paymenttype'],
            preselectAttributeDefaults: {
              paymenttype: {
                value: 'card',
                byPaymentPick: {
                  paypal: 'PayPal',
                  apple_pay: 'Apple Pay',
                },
              },
            },
          }),
        );
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
        const processSpy = vi.spyOn(kit, 'process');
        const paymentPickSpy = vi.spyOn(kit, 'onPaymentPick');
        processSpy.mockClear();
        paymentPickSpy.mockClear();
        const preselectCalls = () =>
          placements.mock.calls.map(([options]) => options).filter((options) => options.preselect === true);

        try {
          tap('wallet');
          await vi.advanceTimersByTimeAsync(1);
          expect(preselectCalls()).toHaveLength(1);
          expect(preselectCalls()[0].attributes.paymenttype).toBe('card');

          const pickedAt = Date.now();
          requestAnimationFrame(() => {
            setTimeout(() => {
              kit.process({
                EventDataType: MessageType.PageEvent,
                EventName: 'Auto Link Click',
                Timestamp: pickedAt,
                EventAttributes: {
                  element: 'role',
                  type: 'button',
                  element_id: 'pay-paypal',
                  link_type: 'internal',
                  link_path: '/checkout/paypal',
                  is_auto_link_click: true,
                },
              } as any);
            }, 0);
          });

          vi.setSystemTime(pickedAt + 10);
          window.history.replaceState({}, '', '/intent-confirmation');
          await kit.selectPlacements({ attributes: {}, identifier: 'confirmation' });
          expect(processSpy).not.toHaveBeenCalled();
          expect(paymentPickSpy).not.toHaveBeenCalled();

          vi.setSystemTime(pickedAt + 20);
          await vi.advanceTimersByTimeAsync(40);
          expect(processSpy).toHaveBeenCalledWith(
            expect.objectContaining({
              EventName: 'Auto Link Click',
              Timestamp: pickedAt,
              EventAttributes: expect.objectContaining({
                element: 'role',
                type: 'button',
                element_id: 'pay-paypal',
                link_type: 'internal',
                link_path: '/checkout/paypal',
                is_auto_link_click: true,
              }),
            }),
          );
          expect(paymentPickSpy).not.toHaveBeenCalled();

          await vi.advanceTimersByTimeAsync(60_001);
          window.history.replaceState({}, '', '/intent-product');
          tap('wallet');
          await vi.advanceTimersByTimeAsync(1);
          expect(preselectCalls()).toHaveLength(2);
          expect(preselectCalls()[1].attributes.paymenttype).toBe('card');

          await arriveOnTargetPage();
          expect(diagnosticLines(logSpy, 'intent_arrival')).toEqual([
            'Rokt Kit: preselect arrived [reason=intent_arrival] [intent_seen=wallet] [lead=lt1s] [fired=true]',
            'Rokt Kit: preselect arrived [reason=intent_arrival] [intent_seen=wallet] [lead=lt1s] [fired=true]',
          ]);
        } finally {
          processSpy.mockRestore();
          paymentPickSpy.mockRestore();
        }
      });
      it('leaves an entry without byPaymentPick unchanged after a reported arrival', async () => {
        await reinit(
          buildSettings({
            attributeKeys: ['tier', 'paymenttype'],
            preselectAttributeDefaults: { paymenttype: 'card' },
          }),
        );
        const preselectCalls = () =>
          placements.mock.calls.map(([options]) => options).filter((options) => options.preselect === true);

        kit.onPaymentPick(Object.freeze({ t: Date.now(), pathname: '/intent-product', family: 'paypal' }));
        tap('wallet');
        await vi.advanceTimersByTimeAsync(1);
        await arriveOnTargetPage();

        await vi.advanceTimersByTimeAsync(60_001);
        window.history.replaceState({}, '', '/intent-product');
        kit.onPaymentPick(Object.freeze({ t: Date.now(), pathname: '/intent-product', family: 'apple_pay' }));
        tap('wallet');
        await vi.advanceTimersByTimeAsync(1);

        expect(preselectCalls().map((options) => options.attributes.paymenttype)).toEqual(['card', 'card']);
      });
    });
    it('ignores a replayed signal after re-init', async () => {
      const signal = emit();
      await vi.advanceTimersByTimeAsync(1);
      await reinit(settings);
      kit.onCheckoutIntent(signal);
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(1);
    });
    it('sends one pre-selection per checkout for repeated confirm clicks, and fires again when the attributes change', async () => {
      emit();
      await vi.advanceTimersByTimeAsync(1);
      emit();
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(1);
      kit.userAttributes.tier = 'silver';
      emit();
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(2);
      await vi.advanceTimersByTimeAsync(60001);
      emit();
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(2);
    });
    it('keeps a later changed-attribute fire when an earlier call still pending then rejects', async () => {
      let rejectFirst: (error: Error) => void = () => undefined;
      placements.mockImplementationOnce(
        () =>
          new Promise((_, reject) => {
            rejectFirst = reject;
          }),
      );
      emit();
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(1);
      kit.userAttributes.tier = 'silver';
      emit();
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(2);
      rejectFirst(new Error('first call failed'));
      await vi.advanceTimersByTimeAsync(60001);
      emit();
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(2);
    });
    it.each([
      ['the earlier call fails first', true],
      ['the later call fails first', false],
    ])('lets the first attributes fire again when two overlapping calls both fail and %s', async (_, earlierFirst) => {
      const rejections: Array<(error: Error) => void> = [];
      const pending = () =>
        new Promise((_resolve, reject) => {
          rejections.push(reject);
        });
      placements.mockImplementationOnce(pending).mockImplementationOnce(pending);
      emit();
      await vi.advanceTimersByTimeAsync(1);
      kit.userAttributes.tier = 'silver';
      emit();
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(2);
      const [first, second] = rejections;
      (earlierFirst ? first : second)(new Error('call failed'));
      await vi.advanceTimersByTimeAsync(1);
      (earlierFirst ? second : first)(new Error('call failed'));
      await vi.advanceTimersByTimeAsync(1);
      kit.userAttributes.tier = 'gold';
      emit();
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(3);
    });
    it('fires a second confirm click when the shopper email changes, though the entry does not list email', async () => {
      emit();
      await vi.advanceTimersByTimeAsync(1);
      emit();
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(1);
      kit.filters.filteredUser = {
        ...kit.filters.filteredUser,
        getUserIdentities: () => ({
          userIdentities: { customerid: 'intent-user', email: 'corrected@example.test' },
        }),
      };
      emit();
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(2);
      expect(placements.mock.calls[1][0].attributes.email).toBe('corrected@example.test');
    });
    it('lets an identical retry fire right after a confirm-click call throws', async () => {
      placements.mockImplementationOnce(() => {
        throw new Error('launcher failed');
      });
      emit();
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(1);
      emit();
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(2);
    });
    it('does not count an identity email that an empty cached email attribute overwrites', async () => {
      kit.userAttributes = { tier: 'gold', email: '' };
      const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
      emit();
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).not.toHaveBeenCalled();
      expect(diagnosticLines(logSpy, 'no_strict_email')).toHaveLength(1);
    });
    it.each([
      ['a confirm-click call', 'intent_commit|/intent-checkout'],
      ['a cart page-view call', 'pageview_cart|/intent-product/*'],
    ])('stops %s that reaches dispatch without an email', async (_, trigger) => {
      kit.filters.filteredUser = {
        getMPID: () => 'intent-user',
        getUserIdentities: () => ({ userIdentities: { customerid: 'intent-user' } }),
        getAllUserAttributes: () => ({ tier: 'gold' }),
      };
      const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
      await kit.selectPlacements({
        preselect: true,
        identifier: 'intent-target',
        attributes: { 'rokt.preselecttrigger': trigger },
      });
      expect(placements).not.toHaveBeenCalled();
      expect(diagnosticLines(logSpy, 'no_strict_email')).toEqual([
        expect.stringContaining('[cause=lost_before_dispatch]'),
      ]);
    });
    it('fires a confirm click waiting for an email once an email user attribute is set', async () => {
      kit.filters.filteredUser = {
        getMPID: () => 'intent-user',
        getUserIdentities: () => ({ userIdentities: { customerid: 'intent-user' } }),
        getAllUserAttributes: () => ({ tier: 'gold' }),
      };
      emit();
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).not.toHaveBeenCalled();
      kit.setUserAttribute('email', 'intent-user@example.test');
      await vi.advanceTimersByTimeAsync(600);
      expect(placements).toHaveBeenCalledTimes(1);
    });
    it.each(['emailEnc', 'emailenc'])(
      'fires a confirm click whose only email is an encrypted %s user attribute',
      async (key) => {
        kit.filters.filteredUser = {
          getMPID: () => 'intent-user',
          getUserIdentities: () => ({ userIdentities: { customerid: 'intent-user' } }),
          getAllUserAttributes: () => ({ tier: 'gold' }),
        };
        kit.userAttributes = { tier: 'gold', [key]: 'encrypted-email' };
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
        emit();
        await vi.advanceTimersByTimeAsync(1);
        expect(placements).toHaveBeenCalledTimes(1);
        expect(placements.mock.calls[0][0].attributes).toEqual(
          expect.objectContaining({
            [key]: 'encrypted-email',
            'rokt.preselecttrigger': 'intent_commit|/intent-checkout',
          }),
        );
        expect(diagnosticLines(logSpy, 'no_strict_email')).toEqual([]);
      },
    );
    it('fires a confirm click waiting for an email once an encrypted email user attribute is set', async () => {
      kit.filters.filteredUser = {
        getMPID: () => 'intent-user',
        getUserIdentities: () => ({ userIdentities: { customerid: 'intent-user' } }),
        getAllUserAttributes: () => ({ tier: 'gold' }),
      };
      emit();
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).not.toHaveBeenCalled();
      kit.setUserAttribute('emailEnc', 'encrypted-email');
      await vi.advanceTimersByTimeAsync(600);
      expect(placements).toHaveBeenCalledTimes(1);
    });
    it('lets a confirm-click call whose only email is encrypted through dispatch', async () => {
      kit.filters.filteredUser = {
        getMPID: () => 'intent-user',
        getUserIdentities: () => ({ userIdentities: { customerid: 'intent-user' } }),
        getAllUserAttributes: () => ({ tier: 'gold' }),
      };
      const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
      await kit.selectPlacements({
        preselect: true,
        identifier: 'intent-target',
        attributes: { 'rokt.preselecttrigger': 'intent_commit|/intent-checkout', EmailEnc: 'encrypted-email' },
      });
      expect(placements).toHaveBeenCalledTimes(1);
      expect(diagnosticLines(logSpy, 'no_strict_email')).toEqual([]);
    });
    it('needs the shopper email on the call before firing on the confirm click', async () => {
      kit.filters.filteredUser = {
        getMPID: () => 'intent-user',
        getUserIdentities: () => ({ userIdentities: { customerid: 'intent-user' } }),
        getAllUserAttributes: () => ({ tier: 'gold' }),
      };
      const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
      emit();
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).not.toHaveBeenCalled();
      expect(diagnosticLines(logSpy, 'no_strict_email')).toHaveLength(1);
      kit.onUserIdentified({
        getMPID: () => 'intent-user',
        getUserIdentities: () => ({ userIdentities: { customerid: 'intent-user', email: 'intent-user@example.test' } }),
        getAllUserAttributes: () => ({ tier: 'gold' }),
      });
      await vi.advanceTimersByTimeAsync(600);
      expect(placements).toHaveBeenCalledTimes(1);
    });
    it.each(['noTargeting', 'doNotShareOrSell', 'gpc'])('blocks %s through the real kit host', async (gate) => {
      if (gate === 'gpc')
        Object.defineProperty(navigator, 'globalPrivacyControl', {
          configurable: true,
          value: true,
        });
      else (window as any).mParticle.Rokt.launcherOptions[gate] = true;
      const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
      emit();
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).not.toHaveBeenCalled();
      expect(diagnosticLines(logSpy, 'intent_observed')).toEqual([]);
      expect(window.sessionStorage.getItem('mp-rokt-kit')).toBeNull();
    });
    it.each([
      { gate: 'doNotShareOrSell', finishSearch: true },
      { gate: 'doNotShareOrSell', finishSearch: false },
      { gate: 'gpc', finishSearch: true },
      { gate: 'gpc', finishSearch: false },
    ])('rechecks $gate after waiting for a search (resolved: $finishSearch)', async ({ gate, finishSearch }) => {
      const rokt = (window as any).mParticle.Rokt;
      rokt.isCheckoutIntentLive = () => false;
      let resolveSearch!: () => void;
      kit._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
        resolveSearch = resolve;
      });
      const event = { EventDataType: 3, EventName: 'page view', EventAttributes: { tier: 'gold' } };
      kit.process(event);
      expect(placements).not.toHaveBeenCalled();

      if (gate === 'gpc') {
        Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, value: true });
      } else {
        rokt.launcherOptions.doNotShareOrSell = true;
      }
      if (finishSearch) resolveSearch();
      await vi.advanceTimersByTimeAsync(finishSearch ? 1 : 500);
      expect(placements).not.toHaveBeenCalled();

      // Dropping the call rolls back dedupe records so an identical attempt can fire immediately.
      Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, value: undefined });
      delete rokt.launcherOptions.doNotShareOrSell;
      kit._workspaceSearchInFlightPromise = null;
      kit.process(event);
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(1);
      expect(placements.mock.calls[0][0].preselect).toBe(true);
    });
    it.each(['doNotShareOrSell', 'gpc'])('still dispatches regular placements under %s', async (gate) => {
      if (gate === 'gpc') {
        Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, value: true });
      } else {
        (window as any).mParticle.Rokt.launcherOptions.doNotShareOrSell = true;
      }

      await kit.selectPlacements({ attributes: {}, identifier: 'confirmation' });

      expect(placements).toHaveBeenCalledTimes(1);
      expect(placements.mock.calls[0][0].preselect).toBeUndefined();
    });
    it('bounds the intent search wait to 500 ms when the search stalls', async () => {
      kit._workspaceSearchInFlightPromise = new Promise(() => undefined);
      emit();
      await vi.advanceTimersByTimeAsync(499);
      expect(placements).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(1);
      expect(placements.mock.calls[0][0].attributes.userIdentifiedInWorkspace).toBeUndefined();
    });
    it.each([200, 404, 'timeout'] as const)(
      'waits for a %s workspace search when queued intent flushes on identification',
      async (httpCode) => {
        const originalIdentity = (window as any).mParticle.Identity;
        let respond: (result: { httpCode: number }) => void = () => undefined;
        const search = vi.fn((_apiKey, _identities, callback) => {
          respond = callback;
        });
        (window as any).mParticle.Identity = { ...originalIdentity, search };
        try {
          kit._workspaceIdSyncApiKey = 'intent-workspace';
          kit.filters.filteredUser = null;
          emit();
          expect(kit._preselectState.pending[0].waitingFor).toBe('identity');
          kit.onUserIdentified({
            getMPID: () => 'intent-user',
            getUserIdentities: () => ({ userIdentities: { customerid: 'intent-user', email: 'intent-user@example.test' } }),
            getAllUserAttributes: () => ({ tier: 'gold' }),
          });
          expect(search).toHaveBeenCalledTimes(1);
          await vi.advanceTimersByTimeAsync(20);
          expect(placements).not.toHaveBeenCalled();

          if (httpCode === 'timeout') {
            await vi.advanceTimersByTimeAsync(479);
            expect(placements).not.toHaveBeenCalled();
            await vi.advanceTimersByTimeAsync(1);
          } else {
            respond({ httpCode });
            await vi.advanceTimersByTimeAsync(1);
          }

          expect(placements).toHaveBeenCalledTimes(1);
          expect(placements.mock.calls[0][0].attributes.userIdentifiedInWorkspace).toBe(
            httpCode === 200 ? true : undefined,
          );
          expect(placements.mock.calls[0][0].attributes['rokt.preselecttrigger']).toBe(
            'intent_commit|/intent-checkout',
          );
        } finally {
          (window as any).mParticle.Identity = originalIdentity;
        }
      },
    );
    it('isolates a callback failure and still handles the next intent', async () => {
      const buildHost = vi.spyOn(kit, 'buildPreselectHost').mockImplementationOnce(() => {
        throw new Error('host unavailable');
      });
      try {
        expect(() => emit()).not.toThrow();
        await vi.advanceTimersByTimeAsync(1);
        expect(placements).not.toHaveBeenCalled();

        emit();
        await vi.advanceTimersByTimeAsync(1);
        expect(placements).toHaveBeenCalledTimes(1);
        expect(placements.mock.calls[0][0].attributes['rokt.preselecttrigger']).toBe('intent_commit|/intent-checkout');
      } finally {
        buildHost.mockRestore();
      }
    });

    describe('arrival on the target page', () => {
      it.each(['doNotShareOrSell', 'gpc'])('reports no arrival diagnostics under %s', async (gate) => {
        if (gate === 'gpc') {
          Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, value: true });
        } else {
          (window as any).mParticle.Rokt.launcherOptions.doNotShareOrSell = true;
        }
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');

        await arriveOnTargetPage();

        expect(logSpy).not.toHaveBeenCalled();
        expect(window.sessionStorage.getItem('mp-rokt-kit')).toBeNull();
        expect(placements).toHaveBeenCalledTimes(1);
        expect(placements.mock.calls[0][0].preselect).toBeUndefined();
      });
      it('reports the intent, its lead and the fire once per tab after a fire', async () => {
        emit('commit');
        await vi.advanceTimersByTimeAsync(3000);
        expect(placements).toHaveBeenCalledTimes(1);
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');

        await arriveOnTargetPage();
        await arriveOnTargetPage();

        expect(diagnosticLines(logSpy, 'intent_arrival')).toEqual([
          'Rokt Kit: preselect arrived [reason=intent_arrival] [intent_seen=commit] [lead=2s_5s] [fired=true]',
        ]);
        expect(logSpy.mock.calls.find(([entry]: any) => entry.message.includes('arrived'))![0].code).toBe(
          'PRESELECT_ARRIVED',
        );
        expect(diagnosticLines(logSpy, 'arrival_without_fire')).toEqual([]);
      });
      it('compares the payment pick a fire went out with to the payment type the target page reports', async () => {
        kit.process({
          EventDataType: 4,
          EventName: 'Auto Button Click',
          EventAttributes: { type: 'radio', checked: true, label: 'paypal', is_auto_button_click: true },
        } as any);
        emit('commit');
        await vi.advanceTimersByTimeAsync(3000);
        expect(placements).toHaveBeenCalledTimes(1);
        const firedKeys = Object.keys(placements.mock.calls[0][0].attributes).map((key) => key.toLowerCase());
        expect(firedKeys.filter((key) => key.includes('payment'))).toEqual([]);
        expect(JSON.stringify(placements.mock.calls[0][0].attributes).toLowerCase()).not.toContain('paypal');
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');

        window.history.replaceState({}, '', '/intent-confirmation');
        await kit.selectPlacements({ attributes: { paymenttype: 'PayPal' }, identifier: 'confirmation' });
        await vi.advanceTimersByTimeAsync(1);

        expect(diagnosticLines(logSpy, 'intent_arrival')).toEqual([
          'Rokt Kit: preselect arrived [reason=intent_arrival] [intent_seen=commit] [lead=2s_5s] [fired=true]' +
            ' [payment_guess=paypal] [payment_pick=paypal] [payment_arrival=paypal] [payment_match=true]',
        ]);
      });
      it('compares a payment radio the core SDK hands over, keeping none of its names', async () => {
        kit.onPaymentPick(
          Object.freeze({
            t: Date.now(),
            pathname: '/intent-checkout',
            names: Object.freeze(['pay with paypal', 'paypalOption']),
          }),
        );
        emit('commit');
        await vi.advanceTimersByTimeAsync(3000);
        expect(placements).toHaveBeenCalledTimes(1);
        expect(JSON.stringify(placements.mock.calls[0][0].attributes).toLowerCase()).not.toContain('paypal');
        const stored = [window.sessionStorage, window.localStorage]
          .flatMap((storage) => Array.from({ length: storage.length }, (_, i) => storage.getItem(storage.key(i)!)))
          .join('|');
        expect(stored).toContain('paypal');
        expect(stored).not.toContain('pay with paypal');
        expect(stored).not.toContain('paypalOption');
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');

        window.history.replaceState({}, '', '/intent-confirmation');
        await kit.selectPlacements({ attributes: { paymenttype: 'PayPal' }, identifier: 'confirmation' });
        await vi.advanceTimersByTimeAsync(1);

        expect(diagnosticLines(logSpy, 'intent_arrival')[0]).toContain(
          '[payment_guess=paypal] [payment_pick=paypal] [payment_arrival=paypal] [payment_match=true]',
        );
      });
      it('compares the payment family of a frame the core SDK hands over', async () => {
        kit.onPaymentPick(Object.freeze({ t: Date.now(), pathname: '/intent-checkout', family: 'apple_pay' }));
        emit('wallet');
        await vi.advanceTimersByTimeAsync(3000);
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');

        window.history.replaceState({}, '', '/intent-confirmation');
        await kit.selectPlacements({ attributes: { paymenttype: 'Apple Pay' }, identifier: 'confirmation' });
        await vi.advanceTimersByTimeAsync(1);

        expect(diagnosticLines(logSpy, 'intent_arrival')[0]).toContain(
          '[payment_guess=apple_pay] [payment_pick=apple_pay] [payment_arrival=apple_pay] [payment_match=true]',
        );
      });
      it('reads the payment type a session attribute supplies on the target page', async () => {
        const original = (window as any).mParticle.Rokt.getLocalSessionAttributes;
        (window as any).mParticle.Rokt.getLocalSessionAttributes = () => ({ paymenttype: 'Venmo' });
        try {
          emit('checkout_step');
          await vi.advanceTimersByTimeAsync(500);
          const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');

          await arriveOnTargetPage();

          expect(diagnosticLines(logSpy, 'intent_arrival')[0]).toContain('[payment_arrival=venmo]');
        } finally {
          (window as any).mParticle.Rokt.getLocalSessionAttributes = original;
        }
      });

      it('reports an observed intent alongside the arrival without a fire', async () => {
        emit('checkout_step');
        emit('frame');
        await vi.advanceTimersByTimeAsync(500);
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');

        await arriveOnTargetPage();

        expect(diagnosticLines(logSpy, 'intent_arrival')).toEqual([
          'Rokt Kit: preselect arrived [reason=intent_arrival] [intent_seen=frame] [lead=lt1s] [fired=false]',
        ]);
        expect(diagnosticLines(logSpy, 'arrival_without_fire')).toHaveLength(1);
      });
      it('reports none for an intent older than thirty minutes', async () => {
        emit('checkout_step');
        await vi.advanceTimersByTimeAsync(30 * 60_000);
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');

        await arriveOnTargetPage();

        expect(diagnosticLines(logSpy, 'intent_arrival')).toEqual([
          'Rokt Kit: preselect arrived [reason=intent_arrival] [intent_seen=none] [lead=none] [fired=false]',
        ]);
      });
      it.each(['doNotShareOrSell', 'gpc'])(
        'reports no arrival diagnostics once %s turns on after the intent',
        async (gate) => {
          emit('checkout_step');
          if (gate === 'gpc')
            Object.defineProperty(navigator, 'globalPrivacyControl', {
              configurable: true,
              value: true,
            });
          else (window as any).mParticle.Rokt.launcherOptions[gate] = true;
          const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');

          await arriveOnTargetPage();

          expect(logSpy).not.toHaveBeenCalled();
        },
      );
      it('reports no intent arrival once noTargeting turns on after the intent', async () => {
        emit('checkout_step');
        (window as any).mParticle.Rokt.launcherOptions.noTargeting = true;
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');

        await arriveOnTargetPage();

        expect(diagnosticLines(logSpy, 'intent_arrival')).toEqual([]);
      });
      it('reports no intent arrival while the core SDK suppresses checkout intent', async () => {
        (window as any).mParticle.Rokt.isCheckoutIntentLive = () => false;
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');

        await arriveOnTargetPage();

        expect(diagnosticLines(logSpy, 'intent_arrival')).toEqual([]);
        expect(diagnosticLines(logSpy, 'arrival_without_fire')).toHaveLength(1);
      });
    });
  });

  describe('#exitIntentBridge', () => {
    const allowlistedAccountId = '3479519924056514560';
    const nonAllowlistedAccountId = '123456';
    let identityModifySpy: ReturnType<typeof vi.fn>;
    let currentUserSetUserAttributeSpy: ReturnType<typeof vi.fn>;

    beforeEach(() => {
      (window as any).Rokt = new (MockRoktForwarder as any)();
      (window as any).mParticle.Rokt = (window as any).Rokt;
      (window as any).mParticle.Rokt.launcherOptions = {};
      (window as any).mParticle.Rokt.selectPlacementsCalled = false;
      (window as any).mParticle.Rokt.selectPlacementsOptions = null;
      (window as any).mParticle.Rokt.selectPlacements = vi.fn((options: Record<string, unknown>) => {
        (window as any).mParticle.Rokt.selectPlacementsCalled = true;
        (window as any).mParticle.Rokt.selectPlacementsOptions = options;
        return Promise.resolve({});
      });
      (window as any).mParticle.Rokt.attachKit = async (kit: any) => {
        (window as any).mParticle.Rokt.kit = kit;
      };
      (window as any).mParticle.Rokt.filters = {
        userAttributesFilters: [],
        filterUserAttributes: (attrs: any) => attrs,
        filteredUser: { getMPID: () => '123' },
      };
      (window as any).Rokt.setExtensionData = vi.fn();
      identityModifySpy = vi.fn();
      currentUserSetUserAttributeSpy = vi.fn();
      (window as any).mParticle.Identity = {
        modify: identityModifySpy,
        getCurrentUser: () => ({
          setUserAttribute: currentUserSetUserAttributeSpy,
        }),
      };
    });

    it('should push default exit-intent config down to the launcher via setExtensionData', async () => {
      await (window as any).mParticle.forwarder.init(
        {
          accountId: allowlistedAccountId,
        },
        reportService.cb,
        true,
      );

      await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);

      expect((window as any).Rokt.setExtensionData).toHaveBeenCalledWith({
        'exit-intent': {
          identifier: 'exit-intent-placement',
          signals: {
            mouseExitTop: true,
            scrollUpFast: true,
            idle: true,
          },
        },
      });
    });

    it('should call selectPlacements when rokt:intent is dispatched', async () => {
      await (window as any).mParticle.forwarder.init(
        {
          accountId: allowlistedAccountId,
        },
        reportService.cb,
        true,
      );

      await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);

      window.dispatchEvent(
        new CustomEvent('rokt:intent', {
          detail: { reason: 'mouse-exit-top' },
        }),
      );

      await waitForCondition(() => (window as any).mParticle.Rokt.selectPlacementsCalled === true);

      expect((window as any).mParticle.Rokt.selectPlacementsOptions.identifier).toBe('exit-intent-placement');
      expect((window as any).mParticle.Rokt.selectPlacementsOptions.attributes.exitIntentReason).toBe('mouse-exit-top');
    });

    it('should load exit-intent extension when account override is enabled', async () => {
      document.getElementById('rokt-launcher')?.remove();
      (window as any).Rokt = undefined;
      (window as any).mParticle.Rokt = {
        attachKit: async (kit: any) => {
          (window as any).mParticle.Rokt.kit = kit;
        },
        filters: {
          userAttributesFilters: [],
          filterUserAttributes: (attrs: any) => attrs,
          filteredUser: { getMPID: () => '123' },
        },
      };

      await (window as any).mParticle.forwarder.init(
        {
          accountId: allowlistedAccountId,
        },
        reportService.cb,
        false,
      );

      const launcherScript = document.getElementById('rokt-launcher') as HTMLScriptElement;
      expect(launcherScript).not.toBeNull();
      expect(launcherScript.src).toContain('extensions=exit-intent');
    });

    it('should ignore rokt:intent when reason is missing', async () => {
      await (window as any).mParticle.forwarder.init(
        {
          accountId: allowlistedAccountId,
        },
        reportService.cb,
        true,
      );

      await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);

      const selectSpy = vi.spyOn((window as any).mParticle.Rokt, 'selectPlacements');
      window.dispatchEvent(new CustomEvent('rokt:intent'));
      await Promise.resolve();
      expect(selectSpy).not.toHaveBeenCalled();
    });

    it('should enable exit-intent by account override when mPServer config is absent', async () => {
      await (window as any).mParticle.forwarder.init(
        {
          accountId: allowlistedAccountId,
        },
        reportService.cb,
        true,
      );

      await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);

      expect((window as any).Rokt.setExtensionData).toHaveBeenCalledWith({
        'exit-intent': {
          identifier: 'exit-intent-placement',
          signals: {
            mouseExitTop: true,
            scrollUpFast: true,
            idle: true,
          },
        },
      });
    });

    it('should only react once per page view to rokt:intent', async () => {
      await (window as any).mParticle.forwarder.init(
        {
          accountId: allowlistedAccountId,
        },
        reportService.cb,
        true,
      );

      await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);

      const selectSpy = vi.spyOn((window as any).mParticle.Rokt, 'selectPlacements');

      try {
        window.dispatchEvent(
          new CustomEvent('rokt:intent', {
            detail: { reason: 'scroll-up-fast' },
          }),
        );
        window.dispatchEvent(
          new CustomEvent('rokt:intent', {
            detail: { reason: 'idle' },
          }),
        );

        await Promise.resolve();

        expect(selectSpy).toHaveBeenCalledTimes(1);
        expect(selectSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            identifier: 'exit-intent-placement',
            attributes: expect.objectContaining({
              exitIntentReason: 'scroll-up-fast',
            }),
          }),
        );
      } finally {
        selectSpy.mockRestore();
      }
    });

    it('should react to rokt:intent even if focus is in a form field', async () => {
      await (window as any).mParticle.forwarder.init(
        {
          accountId: allowlistedAccountId,
        },
        reportService.cb,
        true,
      );

      await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);

      const selectSpy = vi.spyOn((window as any).mParticle.Rokt, 'selectPlacements');
      const input = document.createElement('input');
      document.body.appendChild(input);
      input.focus();

      try {
        window.dispatchEvent(
          new CustomEvent('rokt:intent', {
            detail: { reason: 'idle' },
          }),
        );
        await Promise.resolve();
        expect(selectSpy).toHaveBeenCalledTimes(1);
      } finally {
        input.blur();
        input.remove();
        selectSpy.mockRestore();
      }
    });

    it('should ignore lead capture event when identity capture is not explicitly enabled', async () => {
      await (window as any).mParticle.forwarder.init(
        {
          accountId: allowlistedAccountId,
        },
        reportService.cb,
        true,
      );

      await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);

      window.dispatchEvent(
        new CustomEvent('LEAD_CAPTURE_SUBMITTED', {
          detail: {
            fields: [{ formKey: 'LeadForm', fieldKey: 'email', value: 'lead@example.com' }],
            rclid: 'rclid-123',
          },
        }),
      );

      expect(identityModifySpy).not.toHaveBeenCalled();
      expect(currentUserSetUserAttributeSpy).not.toHaveBeenCalled();
    });

    it('should not register intent bridge for non-allowlisted accounts', async () => {
      await (window as any).mParticle.forwarder.init(
        {
          accountId: nonAllowlistedAccountId,
        },
        reportService.cb,
        true,
      );

      await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);

      const selectSpy = vi.spyOn((window as any).mParticle.Rokt, 'selectPlacements');
      window.dispatchEvent(
        new CustomEvent('rokt:intent', {
          detail: { reason: 'idle' },
        }),
      );
      await Promise.resolve();

      expect(selectSpy).not.toHaveBeenCalled();
    });

    it('should ignore lead capture events for non-allowlisted accounts', async () => {
      await (window as any).mParticle.forwarder.init(
        {
          accountId: nonAllowlistedAccountId,
        },
        reportService.cb,
        true,
      );

      await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);

      window.dispatchEvent(
        new CustomEvent('LEAD_CAPTURE_SUBMITTED', {
          detail: {
            fields: [{ formKey: 'LeadForm', fieldKey: 'email', value: 'ignore@example.com' }],
            rclid: 'rclid-ignored',
          },
        }),
      );

      expect(identityModifySpy).not.toHaveBeenCalled();
      expect(currentUserSetUserAttributeSpy).not.toHaveBeenCalled();
    });

    it('should route LEAD_CAPTURE_SUBMITTED payloads into mParticle identity when identity capture bridge is enabled', async () => {
      await (window as any).mParticle.forwarder.init(
        {
          accountId: '3479519924056514560',
        },
        reportService.cb,
        true,
      );

      await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);
      (window as any).mParticle.forwarder.configureExitIntentBridge({
        enabled: true,
        identityCapture: {
          enabled: true,
        },
      });

      window.dispatchEvent(
        new CustomEvent('LEAD_CAPTURE_SUBMITTED', {
          detail: {
            body: {
              email: 'person@example.com',
              mobile_number: '+15551234567',
              rclid: 'rclid-123',
              accountID: '3479519924056514560',
              referralCreativeID: 'creative-789',
            },
          },
        }),
      );

      expect(identityModifySpy).toHaveBeenCalledWith({
        userIdentities: {
          email: 'person@example.com',
          mobile_number: '+15551234567',
        },
      });
      expect(currentUserSetUserAttributeSpy).toHaveBeenCalledWith('rokt_rclid', 'rclid-123');
      expect(currentUserSetUserAttributeSpy).toHaveBeenCalledWith('rokt_account_id', '3479519924056514560');
      expect(currentUserSetUserAttributeSpy).toHaveBeenCalledWith('rokt_referral_creative_id', 'creative-789');
    });

    it('should forward safe custom userAttributes from LEAD_CAPTURE_SUBMITTED payload', async () => {
      await (window as any).mParticle.forwarder.init(
        {
          accountId: allowlistedAccountId,
        },
        reportService.cb,
        true,
      );

      await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);
      (window as any).mParticle.forwarder.configureExitIntentBridge({
        enabled: true,
        identityCapture: {
          enabled: true,
          allowCustomUserAttributes: true,
          allowedUserAttributeKeys: ['loyalty_tier', 'marketing_opt_in', 'campaign_code', 'rokt_rclid'],
        },
      });

      window.dispatchEvent(
        new CustomEvent('LEAD_CAPTURE_SUBMITTED', {
          detail: {
            body: {
              email: 'person@example.com',
              rclid: 'rclid-123',
              userAttributes: {
                loyalty_tier: 'gold',
                marketing_opt_in: true,
                campaign_code: 'fall-2026',
                rokt_rclid: 'override-rclid',
                invalid_nested: { bad: true },
                ['__proto__']: 'skip',
              },
            },
          },
        }),
      );

      expect(identityModifySpy).toHaveBeenCalledWith({
        userIdentities: {
          email: 'person@example.com',
        },
      });
      expect(currentUserSetUserAttributeSpy).toHaveBeenCalledWith('loyalty_tier', 'gold');
      expect(currentUserSetUserAttributeSpy).toHaveBeenCalledWith('marketing_opt_in', true);
      expect(currentUserSetUserAttributeSpy).toHaveBeenCalledWith('campaign_code', 'fall-2026');
      // Canonical metadata mapping should win over custom overrides.
      expect(currentUserSetUserAttributeSpy).toHaveBeenCalledWith('rokt_rclid', 'rclid-123');
      expect(currentUserSetUserAttributeSpy).not.toHaveBeenCalledWith('invalid_nested', expect.anything());
      expect(currentUserSetUserAttributeSpy).not.toHaveBeenCalledWith('__proto__', expect.anything());
    });

    it('should block custom userAttributes by default and only keep canonical metadata attributes', async () => {
      await (window as any).mParticle.forwarder.init(
        {
          accountId: allowlistedAccountId,
        },
        reportService.cb,
        true,
      );

      await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);
      (window as any).mParticle.forwarder.configureExitIntentBridge({
        enabled: true,
        identityCapture: {
          enabled: true,
        },
      });

      window.dispatchEvent(
        new CustomEvent('LEAD_CAPTURE_SUBMITTED', {
          detail: {
            body: {
              email: 'person@example.com',
              rclid: 'rclid-123',
              accountID: '3479519924056514560',
              referralCreativeID: 'creative-789',
              userAttributes: {
                loyalty_tier: 'gold',
                campaign_code: 'fall-2026',
              },
            },
          },
        }),
      );

      expect(identityModifySpy).toHaveBeenCalledWith({
        userIdentities: {
          email: 'person@example.com',
        },
      });
      expect(currentUserSetUserAttributeSpy).not.toHaveBeenCalledWith('loyalty_tier', 'gold');
      expect(currentUserSetUserAttributeSpy).not.toHaveBeenCalledWith('campaign_code', 'fall-2026');
      expect(currentUserSetUserAttributeSpy).toHaveBeenCalledWith('rokt_rclid', 'rclid-123');
      expect(currentUserSetUserAttributeSpy).toHaveBeenCalledWith('rokt_account_id', '3479519924056514560');
      expect(currentUserSetUserAttributeSpy).toHaveBeenCalledWith('rokt_referral_creative_id', 'creative-789');
    });

    it('should ignore lead capture payloads without detail.body', async () => {
      await (window as any).mParticle.forwarder.init(
        {
          accountId: allowlistedAccountId,
        },
        reportService.cb,
        true,
      );

      await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);
      (window as any).mParticle.forwarder.configureExitIntentBridge({
        enabled: true,
        identityCapture: {
          enabled: true,
        },
      });

      window.dispatchEvent(
        new CustomEvent('LEAD_CAPTURE_SUBMITTED', {
          detail: {
            email: 'person@example.com',
            rclid: 'rclid-123',
          },
        }),
      );

      expect(identityModifySpy).not.toHaveBeenCalled();
      expect(currentUserSetUserAttributeSpy).not.toHaveBeenCalled();
    });

  });

  describe('#onShoppableAdsReady', () => {
    let flushOnShoppableAdsReadyMessageQueueCalled: boolean;
    let flushedKit: any;

    beforeEach(() => {
      document.getElementById('rokt-thank-you-element')?.remove();
      document.getElementById('rokt-launcher')?.remove();

      // Reset TYE load state so tests are independent of execution order.
      (window as any).mParticle.forwarder._isThankYouElementLoaded = false;
      (window as any).mParticle.forwarder._thankYouElementOnLoadCallback = null;

      flushOnShoppableAdsReadyMessageQueueCalled = false;
      flushedKit = null;

      (window as any).Rokt = new (MockRoktForwarder as any)();
      (window as any).mParticle.Rokt = (window as any).Rokt;
      (window as any).mParticle.Rokt.attachKit = async (kit: any) => {
        (window as any).mParticle.Rokt.kit = kit;
      };
      (window as any).mParticle.Rokt.flushOnShoppableAdsReadyMessageQueue = (kit: any) => {
        flushOnShoppableAdsReadyMessageQueueCalled = true;
        flushedKit = kit;
      };
      (window as any).mParticle.Rokt.filters = {
        userAttributesFilters: [],
        filterUserAttributes: (attrs: any) => attrs,
        filteredUser: { getMPID: () => '123' },
      };
    });

    it('should call flushOnShoppableAdsReadyMessageQueue with the kit when thank-you-journey extension is configured', async () => {
      (window as any).Rokt = undefined;
      (window as any).mParticle.Rokt.flushOnShoppableAdsReadyMessageQueue = (kit: any) => {
        flushOnShoppableAdsReadyMessageQueueCalled = true;
        flushedKit = kit;
      };

      await (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
          roktExtensions: '[{"jsmap":null,"map":null,"maptype":"StaticList","value":"thank-you-journey"}]',
        },
        reportService.cb,
        false,
      );

      expect(flushOnShoppableAdsReadyMessageQueueCalled).toBe(true);
      expect(flushedKit).toBe((window as any).mParticle.forwarder);
    });

    it('should NOT call flushOnShoppableAdsReadyMessageQueue when thank-you-journey is not configured', async () => {
      await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true);

      expect(flushOnShoppableAdsReadyMessageQueueCalled).toBe(false);
    });

    it('should store the onShoppableAdsReady callback and invoke it when the TYE script loads', async () => {
      (window as any).Rokt = undefined;

      await (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
          roktExtensions: '[{"jsmap":null,"map":null,"maptype":"StaticList","value":"thank-you-journey"}]',
        },
        reportService.cb,
        false,
      );

      let callbackInvoked = false;
      (window as any).mParticle.forwarder.onShoppableAdsReady(() => {
        callbackInvoked = true;
      });

      // Simulate TYE script onload firing
      const tyeScript = document.getElementById('rokt-thank-you-element') as HTMLScriptElement;
      expect(tyeScript).not.toBeNull();
      tyeScript.onload!(new Event('load'));

      expect(callbackInvoked).toBe(true);
    });

    it('should overwrite a previously registered onShoppableAdsReady callback', async () => {
      (window as any).Rokt = undefined;

      await (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
          roktExtensions: '[{"jsmap":null,"map":null,"maptype":"StaticList","value":"thank-you-journey"}]',
        },
        reportService.cb,
        false,
      );

      let firstCallbackInvoked = false;
      let secondCallbackInvoked = false;

      (window as any).mParticle.forwarder.onShoppableAdsReady(() => {
        firstCallbackInvoked = true;
      });
      (window as any).mParticle.forwarder.onShoppableAdsReady(() => {
        secondCallbackInvoked = true;
      });

      const tyeScript = document.getElementById('rokt-thank-you-element') as HTMLScriptElement;
      tyeScript.onload!(new Event('load'));

      expect(firstCallbackInvoked).toBe(false);
      expect(secondCallbackInvoked).toBe(true);
    });

    it('should invoke the callback immediately when registered after the TYE script has already loaded', async () => {
      (window as any).Rokt = undefined;

      await (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
          roktExtensions: '[{"jsmap":null,"map":null,"maptype":"StaticList","value":"thank-you-journey"}]',
        },
        reportService.cb,
        false,
      );

      // Simulate TYE script loading before the callback is registered
      const tyeScript = document.getElementById('rokt-thank-you-element') as HTMLScriptElement;
      expect(tyeScript).not.toBeNull();
      tyeScript.onload!(new Event('load'));

      // Register the callback late — after the TYE script has already loaded
      let callbackInvoked = false;
      (window as any).mParticle.forwarder.onShoppableAdsReady(() => {
        callbackInvoked = true;
      });

      expect(callbackInvoked).toBe(true);
    });

    it('should not invoke the callback if the TYE script fails to load', async () => {
      (window as any).Rokt = undefined;

      await (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
          roktExtensions: '[{"jsmap":null,"map":null,"maptype":"StaticList","value":"thank-you-journey"}]',
        },
        reportService.cb,
        false,
      );

      let callbackInvoked = false;
      (window as any).mParticle.forwarder.onShoppableAdsReady(() => {
        callbackInvoked = true;
      });

      const tyeScript = document.getElementById('rokt-thank-you-element') as HTMLScriptElement;
      tyeScript.onerror!(new Event('error'));

      expect(callbackInvoked).toBe(false);
    });
  });

  describe('#registerLegacyExtensions', () => {
    beforeEach(() => {
      document.getElementById('rokt-thank-you-element')?.remove();
      document.getElementById('rokt-launcher')?.remove();

      (window as any).Rokt = new (MockRoktForwarder as any)();
      (window as any).mParticle.Rokt = (window as any).Rokt;
      (window as any).mParticle.Rokt.attachKit = async (kit: any) => {
        (window as any).mParticle.Rokt.kit = kit;
      };
      (window as any).mParticle.Rokt.flushOnShoppableAdsReadyMessageQueue = () => {};
      (window as any).mParticle.Rokt.filters = {
        userAttributesFilters: [],
        filterUserAttributes: (attrs: any) => attrs,
        filteredUser: { getMPID: () => '123' },
      };
    });

    it('should await all launcher.use() promises before calling initRoktLauncher', async () => {
      const useCallOrder: string[] = [];
      let initCalledAfterUse = false;

      const mockLauncher = {
        selectPlacements: () => {},
        hashAttributes: () => {},
        onShoppableAdsReady: () => {},
        use: (name: string) => {
          return new Promise<void>((resolve) => {
            setTimeout(() => {
              useCallOrder.push(name);
              resolve();
            }, 0);
          });
        },
      };

      (window as any).Rokt = undefined;
      (window as any).mParticle.Rokt.attachKit = async (kit: any) => {
        initCalledAfterUse = useCallOrder.includes('ThankYouPageJourney');
        (window as any).mParticle.Rokt.kit = kit;
      };

      await (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
          roktExtensions: '[{"jsmap":null,"map":null,"maptype":"StaticList","value":"thank-you-journey"}]',
        },
        reportService.cb,
        false,
      );

      (window as any).Rokt = new (MockRoktForwarder as any)();
      (window as any).Rokt.createLauncher = () => Promise.resolve(mockLauncher);

      const launcherScript = document.getElementById('rokt-launcher') as HTMLScriptElement;
      launcherScript.onload!(new Event('load'));

      await waitForCondition(() => initCalledAfterUse);

      expect(useCallOrder).toContain('ThankYouPageJourney');
      expect(initCalledAfterUse).toBe(true);
    });

    it('should not throw if launcher.use() rejects', async () => {
      const mockLauncher = {
        selectPlacements: () => {},
        hashAttributes: () => {},
        onShoppableAdsReady: () => {},
        use: () => Promise.reject(new Error('extension load failed')),
      };

      (window as any).Rokt = undefined;

      await (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
          roktExtensions: '[{"jsmap":null,"map":null,"maptype":"StaticList","value":"thank-you-journey"}]',
        },
        reportService.cb,
        false,
      );

      (window as any).Rokt = new (MockRoktForwarder as any)();
      (window as any).Rokt.createLauncher = () => Promise.resolve(mockLauncher);

      const launcherScript = document.getElementById('rokt-launcher') as HTMLScriptElement;

      // Should not throw
      await expect(
        new Promise<void>((resolve) => {
          launcherScript.onload!(new Event('load'));
          setTimeout(resolve, 50);
        }),
      ).resolves.not.toThrow();
    });
  });

  describe('#generateMappedEventLookup', () => {
    beforeEach(async () => {
      (window as any).Rokt = new (MockRoktForwarder as any)();
      (window as any).mParticle.Rokt = (window as any).Rokt;

      await (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
        },
        reportService.cb,
        true,
      );
    });

    it('should generate a lookup table from a placement event mapping', () => {
      const placementEventMapping = [
        {
          jsmap: '-1484452948',
          map: '-5208850776883573773',
          maptype: 'EventClass.Id',
          value: 'foo-mapped-flag',
        },
        {
          jsmap: '1838502119',
          map: '1324617889422969328',
          maptype: 'EventClass.Id',
          value: 'ad_viewed_test',
        },
      ];

      expect((window as any).mParticle.forwarder.testHelpers.generateMappedEventLookup(placementEventMapping)).toEqual({
        '-1484452948': 'foo-mapped-flag',
        1838502119: 'ad_viewed_test',
      });
    });

    it('should return an empty object if the placement event mapping is null', () => {
      expect((window as any).mParticle.forwarder.testHelpers.generateMappedEventLookup(null)).toEqual({});
    });
  });

  describe('#generateMappedEventAttributeLookup', () => {
    beforeEach(async () => {
      (window as any).Rokt = new (MockRoktForwarder as any)();
      (window as any).mParticle.Rokt = (window as any).Rokt;

      await (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
        },
        reportService.cb,
        true,
      );
    });

    it('should generate a lookup table from placementEventAttributeMapping', () => {
      const placementEventAttributeMapping = [
        {
          jsmap: null,
          map: 'number_of_products',
          maptype: 'EventAttributeClass.Name',
          value: 'tof_products_2',
          conditions: [
            {
              operator: 'equals',
              attributeValue: 2,
            },
          ],
        },
        {
          jsmap: null,
          map: 'URL',
          maptype: 'EventAttributeClass.Name',
          value: 'saleSeeker',
          conditions: [
            {
              operator: 'contains',
              attributeValue: 'sale',
            },
          ],
        },
      ];

      expect(
        (window as any).mParticle.forwarder.testHelpers.generateMappedEventAttributeLookup(
          placementEventAttributeMapping,
        ),
      ).toEqual({
        tof_products_2: [
          {
            eventAttributeKey: 'number_of_products',
            conditions: [
              {
                operator: 'equals',
                attributeValue: 2,
              },
            ],
          },
        ],
        saleSeeker: [
          {
            eventAttributeKey: 'URL',
            conditions: [
              {
                operator: 'contains',
                attributeValue: 'sale',
              },
            ],
          },
        ],
      });
    });

    it('should default conditions to an empty array when missing', () => {
      const placementEventAttributeMapping = [
        {
          jsmap: null,
          map: 'URL',
          maptype: 'EventAttributeClass.Name',
          value: 'hasUrl',
        },
      ];

      expect(
        (window as any).mParticle.forwarder.testHelpers.generateMappedEventAttributeLookup(
          placementEventAttributeMapping,
        ),
      ).toEqual({
        hasUrl: [
          {
            eventAttributeKey: 'URL',
            conditions: [],
          },
        ],
      });
    });

    it('should return an empty object when placementEventAttributeMapping is null', () => {
      expect((window as any).mParticle.forwarder.testHelpers.generateMappedEventAttributeLookup(null)).toEqual({});
    });

    it('should ignore invalid mappings (non-string map/value)', () => {
      const placementEventAttributeMapping = [
        {
          jsmap: null,
          map: null,
          maptype: 'EventAttributeClass.Name',
          value: 'bad',
          conditions: [],
        },
        {
          jsmap: null,
          map: 'URL',
          maptype: 'EventAttributeClass.Name',
          value: null,
          conditions: [],
        },
        {
          jsmap: null,
          map: 'URL',
          maptype: 'EventAttributeClass.Name',
          value: 'good',
          conditions: [],
        },
      ];

      expect(
        (window as any).mParticle.forwarder.testHelpers.generateMappedEventAttributeLookup(
          placementEventAttributeMapping,
        ),
      ).toEqual({
        good: [
          {
            eventAttributeKey: 'URL',
            conditions: [],
          },
        ],
      });
    });
  });

  describe('#processEvent', () => {
    beforeEach(() => {
      (window as any).Rokt = new (MockRoktForwarder as any)();
      (window as any).Rokt.createLauncher = async function () {
        return Promise.resolve({
          selectPlacements: function (options: any) {
            (window as any).mParticle.Rokt.selectPlacementsOptions = options;
            (window as any).mParticle.Rokt.selectPlacementsCalled = true;
          },
        });
      };
      (window as any).mParticle.Rokt = (window as any).Rokt;
      (window as any).mParticle.Rokt.attachKitCalled = false;
      (window as any).mParticle.Rokt.attachKit = async (kit: any) => {
        (window as any).mParticle.Rokt.attachKitCalled = true;
        (window as any).mParticle.Rokt.kit = kit;
        Promise.resolve();
      };
      (window as any).mParticle.Rokt.setLocalSessionAttribute = function (key: any, value: any) {
        (window as any).mParticle._Store.localSessionAttributes[key] = value;
      };
      (window as any).mParticle.Rokt.getLocalSessionAttributes = function () {
        return (window as any).mParticle._Store.localSessionAttributes;
      };
      (window as any).mParticle.forwarder.launcher = {
        selectPlacements: function (options: any) {
          (window as any).mParticle.Rokt.selectPlacementsOptions = options;
          (window as any).mParticle.Rokt.selectPlacementsCalled = true;
        },
      };
      (window as any).mParticle.Rokt.filters = {
        userAttributesFilters: [],
        filterUserAttributes: function (attributes: any) {
          return attributes;
        },
        filteredUser: {
          getMPID: function () {
            return '123';
          },
        },
      };
    });

    afterEach(() => {
      (window as any).mParticle.forwarder.eventQueue = [];
      (window as any).mParticle.forwarder.isInitialized = false;
      (window as any).mParticle.Rokt.attachKitCalled = false;
    });

    it('set a local session selection attribute if the event is a mapped placement event', async () => {
      // Mocks hashed values for testing
      const placementEventMapping = JSON.stringify([
        {
          jsmap: 'hashed-<48Video Watched>-value',
          map: '123466',
          maptype: 'EventClass.Id',
          value: 'foo-mapped-flag',
        },
        {
          jsmap: 'hashed-<29Other Value>-value',
          map: '1279898989',
          maptype: 'EventClass.Id',
          value: 'ad_viewed_test',
        },
      ]);

      await (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
          placementEventMapping,
        },
        reportService.cb,
        true,
        null,
        {},
      );

      await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

      (window as any).mParticle.forwarder.process({
        EventName: 'Video Watched',
        EventCategory: EventType.Other,
        EventDataType: MessageType.PageEvent,
      });

      expect((window as any).mParticle._Store.localSessionAttributes['foo-mapped-flag']).toBe(true);
    });

    it('should set local session attribute only when placementEventAttributeMapping conditions match (URL contains)', async () => {
      const placementEventAttributeMapping = JSON.stringify([
        {
          jsmap: null,
          map: 'URL',
          maptype: 'EventAttributeClass.Name',
          value: 'saleSeeker',
          conditions: [
            {
              operator: 'contains',
              attributeValue: 'sale',
            },
          ],
        },
      ]);

      await (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
          placementEventAttributeMapping,
        },
        reportService.cb,
        true,
        null,
        {},
      );

      await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

      (window as any).mParticle._Store.localSessionAttributes = {};
      (window as any).mParticle.forwarder.process({
        EventName: 'Browse',
        EventCategory: EventType.Unknown,
        EventDataType: MessageType.PageView,
        EventAttributes: {
          URL: 'https://example.com/home',
        },
      });
      expect((window as any).mParticle._Store.localSessionAttributes.saleSeeker).toBeUndefined();

      (window as any).mParticle._Store.localSessionAttributes = {};
      (window as any).mParticle.forwarder.process({
        EventName: 'Browse',
        EventCategory: EventType.Unknown,
        EventDataType: MessageType.PageView,
        EventAttributes: {
          URL: 'https://example.com/sale/items',
        },
      });
      expect((window as any).mParticle._Store.localSessionAttributes.saleSeeker).toBe(true);
    });

    it('should support event attribute mapping when conditions are not defined', async () => {
      const placementEventAttributeMapping = JSON.stringify([
        {
          jsmap: null,
          map: 'URL',
          maptype: 'EventAttributeClass.Name',
          value: 'hasUrl',
        },
      ]);

      await (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
          placementEventAttributeMapping,
        },
        reportService.cb,
        true,
        null,
        {},
      );

      await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

      (window as any).mParticle._Store.localSessionAttributes = {};
      (window as any).mParticle.forwarder.process({
        EventName: 'Browse',
        EventCategory: EventType.Unknown,
        EventDataType: MessageType.PageView,
        EventAttributes: {
          URL: 'https://example.com/anything',
        },
      });

      expect((window as any).mParticle._Store.localSessionAttributes.hasUrl).toBe(true);
    });

    it('should not set local session attribute when mapped attribute key is missing from event and no conditions have been defined', async () => {
      const placementEventAttributeMapping = JSON.stringify([
        {
          jsmap: null,
          map: 'URL',
          maptype: 'EventAttributeClass.Name',
          value: 'hasUrl',
        },
      ]);

      await (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
          placementEventAttributeMapping,
        },
        reportService.cb,
        true,
        null,
        {},
      );

      await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

      (window as any).mParticle._Store.localSessionAttributes = {};
      (window as any).mParticle.forwarder.process({
        EventName: 'Browse',
        EventCategory: EventType.Unknown,
        EventDataType: MessageType.PageView,
        EventAttributes: {
          someOtherAttribute: 'value',
        },
      });

      expect((window as any).mParticle._Store.localSessionAttributes.hasUrl).toBeUndefined();
    });

    it('should support exists operator for placementEventAttributeMapping conditions', async () => {
      const placementEventAttributeMapping = JSON.stringify([
        {
          jsmap: null,
          map: 'URL',
          maptype: 'EventAttributeClass.Name',
          value: 'hasUrl',
          conditions: [{ operator: 'exists' }],
        },
      ]);

      await (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
          placementEventAttributeMapping,
        },
        reportService.cb,
        true,
        null,
        {},
      );

      await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

      (window as any).mParticle._Store.localSessionAttributes = {};
      (window as any).mParticle.forwarder.process({
        EventName: 'Browse',
        EventCategory: EventType.Unknown,
        EventDataType: MessageType.PageView,
        EventAttributes: {
          URL: 'https://example.com/anything',
        },
      });

      expect((window as any).mParticle._Store.localSessionAttributes.hasUrl).toBe(true);

      (window as any).mParticle._Store.localSessionAttributes = {};
      (window as any).mParticle.forwarder.process({
        EventName: 'Browse',
        EventCategory: EventType.Unknown,
        EventDataType: MessageType.PageView,
        EventAttributes: {
          someOtherAttribute: 'value',
        },
      });

      expect((window as any).mParticle._Store.localSessionAttributes.hasUrl).toBeUndefined();
    });

    it('should evaluate equals for placementEventAttributeMapping conditions', async () => {
      const placementEventAttributeMapping = JSON.stringify([
        {
          jsmap: null,
          map: 'number_of_products',
          maptype: 'EventAttributeClass.Name',
          value: 'multipleproducts',
          conditions: [
            {
              operator: 'equals',
              attributeValue: 2,
            },
          ],
        },
      ]);

      await (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
          placementEventAttributeMapping,
        },
        reportService.cb,
        true,
        null,
        {},
      );

      await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

      (window as any).mParticle._Store.localSessionAttributes = {};
      (window as any).mParticle.forwarder.process({
        EventName: 'Browse',
        EventCategory: EventType.Unknown,
        EventDataType: MessageType.PageView,
        EventAttributes: {
          number_of_products: 2,
        },
      });
      expect((window as any).mParticle._Store.localSessionAttributes.multipleproducts).toBe(true);

      (window as any).mParticle._Store.localSessionAttributes = {};
      (window as any).mParticle.forwarder.process({
        EventName: 'Browse',
        EventCategory: EventType.Unknown,
        EventDataType: MessageType.PageView,
        EventAttributes: {
          number_of_products: '2',
        },
      });
      expect((window as any).mParticle._Store.localSessionAttributes.multipleproducts).toBe(true);
    });

    it('should evaluate contains for placementEventAttributeMapping conditions', async () => {
      const placementEventAttributeMapping = JSON.stringify([
        {
          jsmap: null,
          map: 'number_of_products',
          maptype: 'EventAttributeClass.Name',
          value: 'containsNumber',
          conditions: [
            {
              operator: 'contains',
              attributeValue: '2',
            },
          ],
        },
      ]);

      await (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
          placementEventAttributeMapping,
        },
        reportService.cb,
        true,
        null,
        {},
      );

      await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

      (window as any).mParticle._Store.localSessionAttributes = {};
      (window as any).mParticle.forwarder.process({
        EventName: 'Browse',
        EventCategory: EventType.Unknown,
        EventDataType: MessageType.PageView,
        EventAttributes: {
          number_of_products: 2,
        },
      });
      expect((window as any).mParticle._Store.localSessionAttributes.containsNumber).toBe(true);
    });

    it('should correctly match attribute values for different type cases', async () => {
      const placementEventAttributeMapping = JSON.stringify([
        {
          jsmap: null,
          map: 'boolAttr',
          maptype: 'EventAttributeClass.Name',
          value: 'lowerCaseMatches',
          conditions: [
            {
              operator: 'equals',
              attributeValue: 'true',
            },
          ],
        },
        {
          jsmap: null,
          map: 'boolAttr',
          maptype: 'EventAttributeClass.Name',
          value: 'titleCaseMatches',
          conditions: [
            {
              operator: 'equals',
              attributeValue: 'True',
            },
          ],
        },
        {
          jsmap: null,
          map: 'boolAttr',
          maptype: 'EventAttributeClass.Name',
          value: 'upperCaseMatches',
          conditions: [
            {
              operator: 'equals',
              attributeValue: 'TRUE',
            },
          ],
        },
        {
          jsmap: null,
          map: 'zeroAttr',
          maptype: 'EventAttributeClass.Name',
          value: 'falseMatches',
          conditions: [
            {
              operator: 'equals',
              attributeValue: false,
            },
          ],
        },
        {
          jsmap: null,
          map: 'zeroAttr',
          maptype: 'EventAttributeClass.Name',
          value: 'emptyMatches',
          conditions: [
            {
              operator: 'equals',
              attributeValue: '',
            },
          ],
        },
        {
          jsmap: null,
          map: 'zeroAttr',
          maptype: 'EventAttributeClass.Name',
          value: 'zeroMatches',
          conditions: [
            {
              operator: 'equals',
              attributeValue: '0',
            },
          ],
        },
        {
          jsmap: null,
          map: 'numAttr',
          maptype: 'EventAttributeClass.Name',
          value: 'digitMatches',
          conditions: [
            {
              operator: 'contains',
              attributeValue: '2',
            },
          ],
        },
      ]);

      await (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
          placementEventAttributeMapping,
        },
        reportService.cb,
        true,
        null,
        {},
      );

      await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

      (window as any).mParticle._Store.localSessionAttributes = {};
      (window as any).mParticle.forwarder.process({
        EventName: 'Test',
        EventCategory: EventType.Unknown,
        EventDataType: MessageType.PageView,
        EventAttributes: {
          boolAttr: true,
          zeroAttr: 0,
          numAttr: 123,
        },
      });

      expect((window as any).mParticle._Store.localSessionAttributes.lowerCaseMatches).toBe(true);
      expect((window as any).mParticle._Store.localSessionAttributes.zeroMatches).toBe(true);
      expect((window as any).mParticle._Store.localSessionAttributes.digitMatches).toBe(true);
    });

    it('should not match when attribute key is missing or EventAttributes is absent', async () => {
      const placementEventAttributeMapping = JSON.stringify([
        {
          jsmap: null,
          map: 'missingAttr',
          maptype: 'EventAttributeClass.Name',
          value: 'shouldNotMatch',
          conditions: [
            {
              operator: 'equals',
              attributeValue: 'testValue',
            },
          ],
        },
      ]);

      await (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
          placementEventAttributeMapping,
        },
        reportService.cb,
        true,
        null,
        {},
      );

      await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

      (window as any).mParticle._Store.localSessionAttributes = {};
      (window as any).mParticle.forwarder.process({
        EventName: 'Test',
        EventCategory: EventType.Unknown,
        EventDataType: MessageType.PageView,
        EventAttributes: {
          otherAttr: 'value',
        },
      });

      expect((window as any).mParticle._Store.localSessionAttributes.shouldNotMatch).toBeUndefined();

      (window as any).mParticle._Store.localSessionAttributes = {};
      (window as any).mParticle.forwarder.process({
        EventName: 'Test',
        EventCategory: EventType.Unknown,
        EventDataType: MessageType.PageView,
      });

      expect((window as any).mParticle._Store.localSessionAttributes.shouldNotMatch).toBeUndefined();
    });

    it('should require ALL rules for the same mapped key to match (AND across rules)', async () => {
      const placementEventAttributeMapping = JSON.stringify([
        {
          jsmap: null,
          map: 'URL',
          maptype: 'EventAttributeClass.Name',
          value: 'saleSeeker',
          conditions: [
            {
              operator: 'contains',
              attributeValue: 'sale',
            },
            {
              operator: 'exists',
            },
          ],
        },
        {
          jsmap: null,
          map: 'URL',
          maptype: 'EventAttributeClass.Name',
          value: 'saleSeeker',
          conditions: [
            {
              operator: 'contains',
              attributeValue: 'items',
            },
          ],
        },
      ]);

      await (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
          placementEventAttributeMapping,
        },
        reportService.cb,
        true,
        null,
        {},
      );

      await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

      (window as any).mParticle._Store.localSessionAttributes = {};
      (window as any).mParticle.forwarder.process({
        EventName: 'Browse',
        EventCategory: EventType.Unknown,
        EventDataType: MessageType.PageView,
        EventAttributes: {
          URL: 'https://example.com/sale',
        },
      });
      expect((window as any).mParticle._Store.localSessionAttributes.saleSeeker).toBeUndefined();

      (window as any).mParticle._Store.localSessionAttributes = {};
      (window as any).mParticle.forwarder.process({
        EventName: 'Browse',
        EventCategory: EventType.Unknown,
        EventDataType: MessageType.PageView,
        EventAttributes: {
          URL: 'https://example.com/sale/items',
        },
      });
      expect((window as any).mParticle._Store.localSessionAttributes.saleSeeker).toBe(true);
    });

    it('should set multiple local session attributes for the same event attribute key', async () => {
      const placementEventAttributeMapping = JSON.stringify([
        {
          jsmap: null,
          map: 'URL',
          maptype: 'EventAttributeClass.Name',
          value: 'saleSeeker',
          conditions: [
            {
              operator: 'contains',
              attributeValue: 'sale',
            },
          ],
        },
        {
          jsmap: null,
          map: 'URL',
          maptype: 'EventAttributeClass.Name',
          value: 'saleSeeker1',
          conditions: [
            {
              operator: 'contains',
              attributeValue: 'items',
            },
          ],
        },
      ]);

      await (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
          placementEventAttributeMapping,
        },
        reportService.cb,
        true,
        null,
        {},
      );

      await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

      (window as any).mParticle._Store.localSessionAttributes = {};
      (window as any).mParticle.forwarder.process({
        EventName: 'Browse',
        EventCategory: EventType.Unknown,
        EventDataType: MessageType.PageView,
        EventAttributes: {
          URL: 'https://example.com/sale',
        },
      });
      expect((window as any).mParticle._Store.localSessionAttributes.saleSeeker).toBe(true);

      (window as any).mParticle._Store.localSessionAttributes = {};
      (window as any).mParticle.forwarder.process({
        EventName: 'Browse',
        EventCategory: EventType.Unknown,
        EventDataType: MessageType.PageView,
        EventAttributes: {
          URL: 'https://example.com/sale/items',
        },
      });
      expect((window as any).mParticle._Store.localSessionAttributes.saleSeeker).toBe(true);
      expect((window as any).mParticle._Store.localSessionAttributes.saleSeeker1).toBe(true);
    });

    it('should treat falsy attribute values as existing', async () => {
      const placementEventAttributeMapping = JSON.stringify([
        {
          jsmap: null,
          map: 'zeroProp',
          maptype: 'EventAttributeClass.Name',
          value: 'zeroExists',
          conditions: [{ operator: 'exists' }],
        },
        {
          jsmap: null,
          map: 'falseProp',
          maptype: 'EventAttributeClass.Name',
          value: 'falseExists',
          conditions: [{ operator: 'exists' }],
        },
        {
          jsmap: null,
          map: 'emptyStringProp',
          maptype: 'EventAttributeClass.Name',
          value: 'emptyStringExists',
          conditions: [{ operator: 'exists' }],
        },
      ]);

      await (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
          placementEventAttributeMapping,
        },
        reportService.cb,
        true,
        null,
        {},
      );

      await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

      (window as any).mParticle._Store.localSessionAttributes = {};
      (window as any).mParticle.forwarder.process({
        EventName: 'Test',
        EventCategory: EventType.Unknown,
        EventDataType: MessageType.PageView,
        EventAttributes: {
          zeroProp: 0,
          falseProp: false,
          emptyStringProp: '',
        },
      });

      expect((window as any).mParticle._Store.localSessionAttributes.zeroExists).toBe(true);
      expect((window as any).mParticle._Store.localSessionAttributes.falseExists).toBe(true);
      expect((window as any).mParticle._Store.localSessionAttributes.emptyStringExists).toBe(true);
    });

    it('should not match when condition has an unrecognized operator', async () => {
      const placementEventAttributeMapping = JSON.stringify([
        {
          jsmap: null,
          map: 'URL',
          maptype: 'EventAttributeClass.Name',
          value: 'shouldNotMatch',
          conditions: [
            {
              operator: 'testOperator',
              attributeValue: 'https',
            },
          ],
        },
      ]);

      await (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
          placementEventAttributeMapping,
        },
        reportService.cb,
        true,
        null,
        {},
      );

      await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

      (window as any).mParticle._Store.localSessionAttributes = {};
      (window as any).mParticle.forwarder.process({
        EventName: 'Browse',
        EventCategory: EventType.Unknown,
        EventDataType: MessageType.PageView,
        EventAttributes: {
          URL: 'https://example.com',
        },
      });

      expect((window as any).mParticle._Store.localSessionAttributes.shouldNotMatch).toBeUndefined();
    });

    it('should support both placementEventMapping and placementEventAttributeMapping together', async () => {
      const placementEventMapping = JSON.stringify([
        {
          jsmap: 'hashed-<48Video Watched>-value',
          map: '123466',
          maptype: 'EventClass.Id',
          value: 'foo-mapped-flag',
        },
      ]);

      const placementEventAttributeMapping = JSON.stringify([
        {
          jsmap: null,
          map: 'URL',
          maptype: 'EventAttributeClass.Name',
          value: 'hasUrl',
          conditions: [{ operator: 'exists' }],
        },
      ]);

      await (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
          placementEventMapping,
          placementEventAttributeMapping,
        },
        reportService.cb,
        true,
        null,
        {},
      );

      await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

      (window as any).mParticle._Store.localSessionAttributes = {};
      (window as any).mParticle.forwarder.process({
        EventName: 'Browse',
        EventCategory: EventType.Unknown,
        EventDataType: MessageType.PageView,
        EventAttributes: {
          URL: 'https://example.com/anything',
        },
      });

      expect((window as any).mParticle._Store.localSessionAttributes.hasUrl).toBe(true);

      (window as any).mParticle._Store.localSessionAttributes = {};
      (window as any).mParticle.forwarder.process({
        EventName: 'Video Watched',
        EventCategory: EventType.Other,
        EventDataType: MessageType.PageEvent,
        EventAttributes: {
          URL: 'https://example.com/video',
        },
      });

      expect((window as any).mParticle._Store.localSessionAttributes.hasUrl).toBe(true);
      expect((window as any).mParticle._Store.localSessionAttributes['foo-mapped-flag']).toBe(true);

      (window as any).mParticle._Store.localSessionAttributes = {};
      (window as any).mParticle.forwarder.process({
        EventName: 'Video Watched',
        EventCategory: EventType.Other,
        EventDataType: MessageType.PageEvent,
      });

      expect((window as any).mParticle._Store.localSessionAttributes['foo-mapped-flag']).toBe(true);
    });

    it('does not apply placement event mappings to automatic button clicks', async () => {
      const placementEventMapping = JSON.stringify([
        {
          jsmap: 'hashed-<48Auto Button Click>-value',
          map: '123466',
          maptype: 'EventClass.Id',
          value: 'clicked-flag',
        },
      ]);
      const placementEventAttributeMapping = JSON.stringify([
        {
          jsmap: null,
          map: 'label',
          maptype: 'EventAttributeClass.Name',
          value: 'hasLabel',
          conditions: [],
        },
      ]);

      await (window as any).mParticle.forwarder.init(
        {
          accountId: '123456',
          placementEventMapping,
          placementEventAttributeMapping,
        },
        reportService.cb,
        true,
        null,
        {},
      );

      await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

      const autoClick = {
        EventName: 'Auto Button Click',
        EventCategory: EventType.Other,
        EventDataType: MessageType.PageEvent,
        EventAttributes: { label: 'add to cart', is_auto_button_click: true },
      };
      (window as any).mParticle._Store.localSessionAttributes = {};
      (window as any).mParticle.forwarder.process(autoClick);

      expect((window as any).mParticle._Store.localSessionAttributes).toEqual({});

      // Recognised by name when a data plan or attribute filter strips the marker.
      (window as any).mParticle.forwarder.process({
        ...autoClick,
        EventAttributes: { label: 'add to cart' },
      });

      expect((window as any).mParticle._Store.localSessionAttributes).toEqual({});

      // A click the partner logs themselves still maps.
      (window as any).mParticle.forwarder.process({
        ...autoClick,
        EventName: 'Button Click',
        EventAttributes: { label: 'add to cart' },
      });

      expect((window as any).mParticle._Store.localSessionAttributes.hasLabel).toBe(true);

      // So does a partner's non-page event that happens to share the name.
      (window as any).mParticle._Store.localSessionAttributes = {};
      (window as any).mParticle.forwarder.process({
        EventName: 'Auto Button Click',
        EventCategory: EventType.Unknown,
        EventDataType: MessageType.PageView,
        EventAttributes: { label: 'add to cart' },
      });

      expect((window as any).mParticle._Store.localSessionAttributes.hasLabel).toBe(true);

      // Automatic link clicks are kept out the same way, by marker or by name.
      (window as any).mParticle._Store.localSessionAttributes = {};
      (window as any).mParticle.forwarder.process({
        ...autoClick,
        EventName: 'Auto Link Click',
        EventAttributes: { label: 'add to cart', is_auto_link_click: true },
      });
      (window as any).mParticle.forwarder.process({
        ...autoClick,
        EventName: 'Auto Link Click',
        EventAttributes: { label: 'add to cart' },
      });

      expect((window as any).mParticle._Store.localSessionAttributes).toEqual({});
    });

    describe('page view capture', () => {
      const NS_KEY = 'mp-rokt-kit';
      const PAGE_VIEWS_FIELD = 'pageViews';

      const readStoredPageViews = () => readNamespacedField(NS_KEY, PAGE_VIEWS_FIELD) ?? null;
      const seedStoredPageViews = (views: unknown) => writeNamespacedField(NS_KEY, PAGE_VIEWS_FIELD, views);

      beforeEach(() => {
        window.localStorage.clear();
      });

      afterEach(() => {
        window.localStorage.clear();
      });

      it('appends a page view record with the expected fields when the event is a PageView', async () => {
        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        (window as any).mParticle.forwarder.process({
          EventName: 'Home Page',
          EventCategory: EventType.Unknown,
          EventDataType: MessageType.PageView,
          SourceMessageId: 'source-message-id-1',
          Timestamp: 1712345678000,
          ActiveTimeOnSite: 4200,
          EventAttributes: {
            hostname: 'example.com',
            title: 'Home',
          },
        });

        expect(readStoredPageViews()).toEqual([
          {
            pageUrl: window.location.href,
            sourceMessageId: 'source-message-id-1',
            timestamp: 1712345678000,
            pageTitle: 'Home',
            activeTimeOnSite: 4200,
          },
        ]);
      });

      it('captures the page title and canonical URL when present', async () => {
        document.title = 'Home Page Title';
        const canonical = document.createElement('link');
        canonical.setAttribute('rel', 'canonical');
        canonical.setAttribute('href', 'https://example.com/canonical?tracking=abc#section');
        document.head.appendChild(canonical);

        try {
          await (window as any).mParticle.forwarder.init(
            {
              accountId: '123456',
            },
            reportService.cb,
            true,
            null,
            {},
          );

          await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

          (window as any).mParticle.forwarder.process({
            EventName: 'Home Page',
            EventCategory: EventType.Unknown,
            EventDataType: MessageType.PageView,
            SourceMessageId: 'source-message-id-title',
            Timestamp: 1712345678000,
          });

          expect(readStoredPageViews()).toEqual([
            {
              pageUrl: window.location.href,
              sourceMessageId: 'source-message-id-title',
              timestamp: 1712345678000,
              pageTitle: 'Home Page Title',
              canonicalUrl: 'https://example.com/canonical#section',
            },
          ]);
        } finally {
          document.title = '';
          document.head.removeChild(canonical);
        }
      });

      it('stores no query param the core SDK keeps on the page or canonical URL', async () => {
        const mParticle = (window as any).mParticle;
        const originalCleanUrl = mParticle._cleanUrl;
        mParticle._cleanUrl = (href: string) => href;
        const originalHref = window.location.href;
        window.history.replaceState({}, '', '/search?q=red%20shoes&utm_source=news#/results?sort=price');
        const canonical = document.createElement('link');
        canonical.setAttribute('rel', 'canonical');
        canonical.setAttribute('href', 'https://example.com/search?q=red%20shoes#results');
        document.head.appendChild(canonical);

        try {
          await mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});
          await waitForCondition(() => mParticle.Rokt.attachKitCalled);

          mParticle.forwarder.process({
            EventName: 'Search',
            EventCategory: EventType.Unknown,
            EventDataType: MessageType.PageView,
            SourceMessageId: 'source-message-id-search',
            Timestamp: 1712345678000,
          });

          expect(readStoredPageViews()).toEqual([
            expect.objectContaining({
              pageUrl: `${window.location.origin}/search#/results`,
              canonicalUrl: 'https://example.com/search#results',
            }),
          ]);
        } finally {
          document.head.removeChild(canonical);
          window.history.replaceState({}, '', originalHref);
          mParticle._cleanUrl = originalCleanUrl;
        }
      });

      it('writes history stored with a query back without it at the next page view', async () => {
        seedStoredPageViews([
          {
            pageUrl: 'https://example.com/search?q=private#/results?sort=price',
            canonicalUrl: 'https://example.com/search?ref=campaign',
            sourceMessageId: 'source-message-id-old',
            timestamp: 1712345670000,
          },
        ]);

        await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});
        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        (window as any).mParticle.forwarder.process({
          EventName: 'Home Page',
          EventCategory: EventType.Unknown,
          EventDataType: MessageType.PageView,
          SourceMessageId: 'source-message-id-new',
          Timestamp: 1712345678000,
        });

        expect(readStoredPageViews()).toEqual([
          {
            pageUrl: 'https://example.com/search#/results',
            canonicalUrl: 'https://example.com/search',
            sourceMessageId: 'source-message-id-old',
            timestamp: 1712345670000,
          },
          expect.objectContaining({ sourceMessageId: 'source-message-id-new' }),
        ]);
      });

      it('drops stored entries that are not records at the next page view, inside or outside the last 25', async () => {
        const views = Array.from({ length: 23 }, (_, i) => ({
          pageUrl: `https://example.com/${i}`,
          sourceMessageId: `source-message-id-${i}`,
          timestamp: 1712345670000 + i,
        }));
        seedStoredPageViews([null, ...views, null]);

        await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});
        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        (window as any).mParticle.forwarder.process({
          EventName: 'Home Page',
          EventCategory: EventType.Unknown,
          EventDataType: MessageType.PageView,
          SourceMessageId: 'source-message-id-new',
          Timestamp: 1712345678000,
        });

        expect(readStoredPageViews()).toEqual([...views, expect.objectContaining({ sourceMessageId: 'source-message-id-new' })]);
      });

      it('captures no page title an automatic page view does not carry, such as one a filter removed', async () => {
        document.title = 'Home Page Title';

        try {
          await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});
          await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

          (window as any).mParticle.forwarder.process({
            EventName: 'Home Page',
            EventCategory: EventType.Unknown,
            EventDataType: MessageType.PageView,
            SourceMessageId: 'source-message-id-auto',
            Timestamp: 1712345678000,
            EventAttributes: { is_auto_page_view: true, hostname: 'example.com' },
          });

          expect(readStoredPageViews()).toEqual([
            {
              pageUrl: window.location.href,
              sourceMessageId: 'source-message-id-auto',
              timestamp: 1712345678000,
            },
          ]);
        } finally {
          document.title = '';
        }
      });

      it.each([
        ['while core logs page views automatically, even when a filter removed the marker', { hostname: 'example.com' }, true],
        ['that is not a string', { is_auto_page_view: true, title: 42 }, false],
      ])('captures no page title %s', async (_, eventAttributes, autoLogPageViewOn) => {
        document.title = 'Home Page Title';
        if (autoLogPageViewOn) {
          (window as any).mParticle.Rokt.isAutoLogPageViewEnabled = () => true;
        }

        try {
          await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});
          await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

          (window as any).mParticle.forwarder.process({
            EventName: 'Home Page',
            EventCategory: EventType.Unknown,
            EventDataType: MessageType.PageView,
            SourceMessageId: 'source-message-id-auto',
            Timestamp: 1712345678000,
            EventAttributes: eventAttributes,
          });

          expect(readStoredPageViews()).toEqual([
            {
              pageUrl: window.location.href,
              sourceMessageId: 'source-message-id-auto',
              timestamp: 1712345678000,
            },
          ]);
        } finally {
          document.title = '';
          delete (window as any).mParticle.Rokt.isAutoLogPageViewEnabled;
        }
      });

      it('prefers the event title over document.title when both are present', async () => {
        document.title = 'Document Title';

        try {
          await (window as any).mParticle.forwarder.init(
            {
              accountId: '123456',
            },
            reportService.cb,
            true,
            null,
            {},
          );

          await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

          (window as any).mParticle.forwarder.process({
            EventName: 'Home Page',
            EventCategory: EventType.Unknown,
            EventDataType: MessageType.PageView,
            SourceMessageId: 'source-message-id-event-title',
            Timestamp: 1712345678000,
            EventAttributes: {
              title: 'Event Title',
            },
          });

          expect(readStoredPageViews()).toEqual([
            {
              pageUrl: window.location.href,
              sourceMessageId: 'source-message-id-event-title',
              timestamp: 1712345678000,
              pageTitle: 'Event Title',
            },
          ]);
        } finally {
          document.title = '';
        }
      });

      it('omits pageTitle and canonicalUrl when neither is available', async () => {
        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        (window as any).mParticle.forwarder.process({
          EventName: 'Home Page',
          EventCategory: EventType.Unknown,
          EventDataType: MessageType.PageView,
          SourceMessageId: 'source-message-id-bare',
          Timestamp: 1712345678000,
        });

        expect(readStoredPageViews()).toEqual([
          {
            pageUrl: window.location.href,
            sourceMessageId: 'source-message-id-bare',
            timestamp: 1712345678000,
          },
        ]);
      });

      it('omits activeTimeOnSite when the source value is non-finite', async () => {
        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        // A NaN source would serialize to "null" (JSON.stringify(NaN) === 'null')
        // and read back as a non-number. Rather than coerce to 0 — which would be
        // indistinguishable from a genuine zero and get diffed against the next
        // record, fabricating a dwell time — we omit the field so it stays
        // "unknown". Only finite numbers ever enter storage.
        (window as any).mParticle.forwarder.process({
          EventName: 'Home Page',
          EventCategory: EventType.Unknown,
          EventDataType: MessageType.PageView,
          SourceMessageId: 'source-message-id-nan',
          Timestamp: 1712345678000,
          ActiveTimeOnSite: NaN,
        });

        expect(readStoredPageViews()).toEqual([
          {
            pageUrl: window.location.href,
            sourceMessageId: 'source-message-id-nan',
            timestamp: 1712345678000,
          },
        ]);
      });

      it('does not append a page view record for a non-PageView event', async () => {
        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        (window as any).mParticle.forwarder.process({
          EventName: 'Video Watched',
          EventCategory: EventType.Other,
          EventDataType: MessageType.PageEvent,
          SourceMessageId: 'source-message-id-2',
          Timestamp: 1712345679000,
          ActiveTimeOnSite: 100,
        });

        expect(readStoredPageViews()).toBeNull();
      });

      it('keeps only the 25 most-recent views when more than 25 are written', async () => {
        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        const seed = [];
        for (let i = 0; i < 30; i++) {
          seed.push({
            pageUrl: 'https://example.com/page-' + i,
            sourceMessageId: 'seed-' + i,
            timestamp: 1712345678000 + i,
          });
        }
        seedStoredPageViews(seed);

        (window as any).mParticle.forwarder.process({
          EventName: 'Newest',
          EventCategory: EventType.Unknown,
          EventDataType: MessageType.PageView,
          SourceMessageId: 'newest',
          Timestamp: 1712345678999,
          ActiveTimeOnSite: 1,
        });

        const stored = readStoredPageViews();
        expect(stored.length).toBe(25);
        expect(stored[stored.length - 1].sourceMessageId).toBe('newest');
        expect(stored[0].sourceMessageId).toBe('seed-6');
      });

      it('stores both old and new record regardless of individual record size', async () => {
        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        seedStoredPageViews([
          {
            pageUrl: 'https://example.com/' + 'a'.repeat(50000),
            sourceMessageId: 'seed-huge',
            timestamp: 1712345678000,
          },
        ]);

        (window as any).mParticle.forwarder.process({
          EventName: 'Newest',
          EventCategory: EventType.Unknown,
          EventDataType: MessageType.PageView,
          SourceMessageId: 'newest',
          Timestamp: 1712345678999,
          ActiveTimeOnSite: 1,
        });

        const stored = readStoredPageViews();
        expect(stored.length).toBe(2);
        expect(stored[stored.length - 1].sourceMessageId).toBe('newest');
      });

      it('clears the stored page-view history on a SessionEnd event', async () => {
        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        (window as any).mParticle.forwarder.process({
          EventName: 'Home Page',
          EventCategory: EventType.Unknown,
          EventDataType: MessageType.PageView,
          SourceMessageId: 'source-message-id-1',
          Timestamp: 1712345678000,
          ActiveTimeOnSite: 4200,
        });

        expect(readStoredPageViews()).not.toBeNull();

        (window as any).mParticle.forwarder.process({
          EventName: 'Session End',
          EventCategory: EventType.Unknown,
          EventDataType: MessageType.SessionEnd,
          SourceMessageId: 'source-message-id-session-end',
          Timestamp: 1712345679000,
          ActiveTimeOnSite: 4300,
        });

        expect(readStoredPageViews()).toBeNull();
      });

      it('captures the page view but returns the not-ready signal when the kit is not ready', () => {
        // Force a not-ready state: capture must still run (kit-owned storage),
        // but process() must tell the core SDK the forwarder is not ready.
        (window as any).mParticle.forwarder.isInitialized = false;
        (window as any).mParticle.forwarder.launcher = null;

        const result = (window as any).mParticle.forwarder.process({
          EventName: 'Home Page',
          EventCategory: EventType.Unknown,
          EventDataType: MessageType.PageView,
          SourceMessageId: 'source-message-id-not-ready',
          Timestamp: 1712345678000,
          ActiveTimeOnSite: 4200,
        });

        expect(result).toContain('Kit not ready');
        expect(readStoredPageViews()).toEqual([
          {
            pageUrl: window.location.href,
            sourceMessageId: 'source-message-id-not-ready',
            timestamp: 1712345678000,
            activeTimeOnSite: 4200,
          },
        ]);
      });

      it.each([
        { label: 'noTargeting', launcherOptions: { noTargeting: true } },
        { label: 'raw noDeviceId', launcherOptions: { noDeviceId: true } },
        { label: 'raw noDeviceID', launcherOptions: { noDeviceID: true } },
      ])('does not capture page views under $label', async ({ launcherOptions }) => {
        (window as any).mParticle.Rokt.launcherOptions = launcherOptions;

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        (window as any).mParticle.forwarder.process({
          EventName: 'Home Page',
          EventCategory: EventType.Unknown,
          EventDataType: MessageType.PageView,
          SourceMessageId: 'source-message-id-1',
          Timestamp: 1712345678000,
          ActiveTimeOnSite: 4200,
        });

        expect(readStoredPageViews()).toBeNull();
      });

      describe('page history under privacy signals', () => {
        const UTM_PARAMS_FIELD = 'utmParams';
        const SEEDED_PAGE_VIEWS = [
          { pageUrl: 'https://example.com/', sourceMessageId: 'seeded', timestamp: 1712345678000 },
        ];
        const SEEDED_UTM_PARAMS = { utm_source: 'test-source' };

        const readStoredUtmParams = () => readNamespacedField(NS_KEY, UTM_PARAMS_FIELD);
        const seedStoredPageHistory = () => {
          seedStoredPageViews(SEEDED_PAGE_VIEWS);
          writeNamespacedField(NS_KEY, UTM_PARAMS_FIELD, SEEDED_UTM_PARAMS);
        };

        const applySignal = (signal: string) => {
          if (signal === 'gpc') {
            Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, value: true });
          } else {
            (window as any).mParticle.Rokt.launcherOptions = { [signal]: true };
          }
        };

        const initKit = async () => {
          await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});
          await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);
        };

        const firePageView = (eventAttributes?: Record<string, unknown>) =>
          (window as any).mParticle.forwarder.process({
            EventName: 'Home Page',
            EventCategory: EventType.Unknown,
            EventDataType: MessageType.PageView,
            SourceMessageId: 'source-message-id-1',
            Timestamp: 1712345678000,
            ActiveTimeOnSite: 4200,
            EventAttributes: eventAttributes,
          });

        const forwardedAttributes = () => (window as any).mParticle.Rokt.selectPlacementsOptions.attributes;

        beforeEach(() => {
          window.history.pushState({}, '', '/?utm_source=test-source');
        });

        afterEach(() => {
          Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, value: undefined });
          window.history.replaceState({}, '', '/');
        });

        it('captures page history and sends it on a placement call when neither signal is set', async () => {
          await initKit();
          firePageView();

          expect(readStoredPageViews()).toHaveLength(1);
          expect(readStoredUtmParams()).toEqual(SEEDED_UTM_PARAMS);

          await (window as any).mParticle.forwarder.selectPlacements({ attributes: {} });

          expect(JSON.parse(forwardedAttributes().page_events)).toHaveLength(1);
          expect(forwardedAttributes().page_view_attributes).toEqual(SEEDED_UTM_PARAMS);
        });

        it('captures no utm params an automatic page view does not carry, such as ones a filter removed', async () => {
          await initKit();
          firePageView({ is_auto_page_view: true, title: 'Home' });

          expect(readStoredPageViews()).toHaveLength(1);
          expect(readStoredUtmParams()).toBeUndefined();
        });

        it('captures no utm params a page view does not carry while core logs page views automatically, even when a filter removed the marker', async () => {
          (window as any).mParticle.Rokt.isAutoLogPageViewEnabled = () => true;
          try {
            await initKit();
            firePageView({ title: 'Home' });

            expect(readStoredPageViews()).toHaveLength(1);
            expect(readStoredUtmParams()).toBeUndefined();
          } finally {
            delete (window as any).mParticle.Rokt.isAutoLogPageViewEnabled;
          }
        });

        it.each(['doNotShareOrSell', 'gpc'])('captures no page view or utm params under %s', async (signal) => {
          applySignal(signal);
          await initKit();
          firePageView();

          expect(readStoredPageViews()).toBeNull();
          expect(readStoredUtmParams()).toBeUndefined();
        });

        it.each(['doNotShareOrSell', 'gpc'])(
          'captures no page view and removes stored page history once %s turns on after init',
          async (signal) => {
            await initKit();
            firePageView();
            expect(readStoredPageViews()).toHaveLength(1);

            applySignal(signal);
            firePageView();

            expect(readStoredPageViews()).toBeNull();
            expect(readStoredUtmParams()).toBeUndefined();
          },
        );

        it.each(['doNotShareOrSell', 'gpc'])('removes stored page history at startup under %s', async (signal) => {
          seedStoredPageHistory();
          applySignal(signal);
          await initKit();

          expect(readStoredPageViews()).toBeNull();
          expect(readStoredUtmParams()).toBeUndefined();
        });

        // Seeded after init, as another tab without the signal could write it, so the startup clear
        // cannot be what keeps it off the call.
        it.each(['noTargeting', 'doNotShareOrSell', 'gpc'])(
          'sends no page history stored before %s applied on a placement call',
          async (signal) => {
            await initKit();
            seedStoredPageHistory();
            applySignal(signal);

            await (window as any).mParticle.forwarder.selectPlacements({ attributes: {} });

            expect(forwardedAttributes().page_events).toBeUndefined();
            expect(forwardedAttributes().page_view_attributes).toBeUndefined();
          },
        );
      });

      it('does not throw and logs a diagnostic when localStorage writes throw', async () => {
        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        const reportSpy = vi.spyOn((window as any).mParticle.forwarder.errorReportingService, 'report');
        const logSpy = vi.spyOn((window as any).mParticle.forwarder.loggingService, 'log');
        const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
          throw new Error('QuotaExceededError');
        });

        try {
          expect(() => {
            (window as any).mParticle.forwarder.process({
              EventName: 'Home Page',
              EventCategory: EventType.Unknown,
              EventDataType: MessageType.PageView,
              SourceMessageId: 'source-message-id-throws',
              Timestamp: 1712345678000,
              ActiveTimeOnSite: 10,
            });
          }).not.toThrow();
        } finally {
          setItemSpy.mockRestore();
        }

        // Nothing is persisted, but the forwarder keeps running.
        expect(readStoredPageViews()).toBeNull();
        // The failed write is best-effort: surfaced as a diagnostic INFO log
        // (loggingService.log), never an error report.
        expect(logSpy).toHaveBeenCalledWith(expect.objectContaining({ code: 'PAGE_VIEW_CAPTURE_FAILED' }));
        expect(reportSpy).not.toHaveBeenCalledWith(expect.objectContaining({ code: 'PAGE_VIEW_CAPTURE_FAILED' }));
        logSpy.mockRestore();
        reportSpy.mockRestore();
      });

      it('keeps the query string and the fragment out of the diagnostic log message', async () => {
        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        const logSpy = vi.spyOn((window as any).mParticle.forwarder.loggingService, 'log');
        const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
          throw new Error('QuotaExceededError');
        });
        const originalHref = window.location.href;
        window.history.replaceState({}, '', '/checkout?email=shopper%40example.com#token=abc123');

        try {
          (window as any).mParticle.forwarder.process({
            EventName: 'Checkout',
            EventCategory: EventType.Unknown,
            EventDataType: MessageType.PageView,
            SourceMessageId: 'source-message-id-sanitised-log',
            Timestamp: 1712345678000,
            ActiveTimeOnSite: 10,
          });

          const logged = logSpy.mock.calls.map((call) => call[0]?.message ?? '').join('\n');
          expect(logSpy).toHaveBeenCalledWith(expect.objectContaining({ code: 'PAGE_VIEW_CAPTURE_FAILED' }));
          expect(logged).not.toContain('shopper');
          expect(logged).not.toContain('abc123');
          expect(logged).toContain(`${window.location.origin}/checkout`);
        } finally {
          window.history.replaceState({}, '', originalHref);
          setItemSpy.mockRestore();
          logSpy.mockRestore();
        }
      });

      it('fails gracefully and preserves existing data when localStorage quota is exceeded', async () => {
        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        const seed = [];
        for (let i = 0; i < 5; i++) {
          seed.push({ pageUrl: 'https://example.com/', sourceMessageId: 'seed-' + i, timestamp: 1712345678000 + i });
        }
        seedStoredPageViews(seed);

        const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function () {
          throw new DOMException('quota', 'QuotaExceededError');
        });

        try {
          (window as any).mParticle.forwarder.process({
            EventName: 'Newest',
            EventCategory: EventType.Unknown,
            EventDataType: MessageType.PageView,
            SourceMessageId: 'newest',
            Timestamp: 1712345678999,
            ActiveTimeOnSite: 1,
          });
        } finally {
          setItemSpy.mockRestore();
        }

        // Write failed silently — existing seed data is unchanged.
        const stored = readStoredPageViews();
        expect(stored.length).toBe(5);
        expect(stored[stored.length - 1].sourceMessageId).toBe('seed-4');
      });

      it('captures page views independently of setLocalSessionAttribute availability', async () => {
        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        delete (window as any).mParticle.Rokt.setLocalSessionAttribute;

        expect(() => {
          (window as any).mParticle.forwarder.process({
            EventName: 'Home Page',
            EventCategory: EventType.Unknown,
            EventDataType: MessageType.PageView,
            SourceMessageId: 'source-message-id-3',
            Timestamp: 1712345678000,
            ActiveTimeOnSite: 10,
          });
        }).not.toThrow();

        // Page-view capture no longer depends on mParticle's session-attribute
        // store, so it persists even when setLocalSessionAttribute is absent.
        expect(readStoredPageViews()).toEqual([
          {
            pageUrl: window.location.href,
            sourceMessageId: 'source-message-id-3',
            timestamp: 1712345678000,
            activeTimeOnSite: 10,
          },
        ]);
      });

      it('surfaces stored page views through selectPlacements as page_events without any placement mapping configured', async () => {
        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        (window as any).mParticle._Store.localSessionAttributes = {};
        (window as any).mParticle.forwarder.process({
          EventName: 'Home Page',
          EventCategory: EventType.Unknown,
          EventDataType: MessageType.PageView,
          SourceMessageId: 'source-message-id-4',
          Timestamp: 1712345678000,
          ActiveTimeOnSite: 4200,
        });

        await (window as any).mParticle.forwarder.selectPlacements({ attributes: {} });

        const forwardedAttributes = (window as any).mParticle.Rokt.selectPlacementsOptions.attributes;
        // The raw nested store must not ride along; only the flat page_events array is sent,
        // JSON-stringified to satisfy the primitives-only Rokt attribute contract.
        expect(forwardedAttributes.mpPageViews).toBeUndefined();
        expect(JSON.parse(forwardedAttributes.page_events)).toEqual([
          {
            pageUrl: window.location.href,
            sourceMessageId: 'source-message-id-4',
            timestamp: 1712345678000,
            activeTimeOnSite: 4200,
          },
        ]);
      });

      it('carries pageTitle and canonicalUrl through selectPlacements when stored', async () => {
        seedStoredPageViews([
          {
            pageUrl: 'https://example.com/a',
            sourceMessageId: 'source-message-id-a',
            timestamp: 1712345678000,
            pageTitle: 'Page A',
            canonicalUrl: 'https://example.com/canonical-a',
          },
        ]);

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        await (window as any).mParticle.forwarder.selectPlacements({ attributes: {} });

        const forwardedAttributes = (window as any).mParticle.Rokt.selectPlacementsOptions.attributes;
        expect(JSON.parse(forwardedAttributes.page_events)).toEqual([
          {
            pageUrl: 'https://example.com/a',
            sourceMessageId: 'source-message-id-a',
            timestamp: 1712345678000,
            pageTitle: 'Page A',
            canonicalUrl: 'https://example.com/canonical-a',
          },
        ]);
      });

      it('sends no query from page history another tab stored after init', async () => {
        await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});
        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        seedStoredPageViews([
          {
            pageUrl: 'https://example.com/search?q=private#/results?sort=price',
            canonicalUrl: 'https://example.com/search?ref=campaign',
            sourceMessageId: 'source-message-id-other-tab',
            timestamp: 1712345678000,
          },
        ]);

        await (window as any).mParticle.forwarder.selectPlacements({ attributes: {} });

        const forwardedAttributes = (window as any).mParticle.Rokt.selectPlacementsOptions.attributes;
        expect(JSON.parse(forwardedAttributes.page_events)).toEqual([
          {
            pageUrl: 'https://example.com/search#/results',
            sourceMessageId: 'source-message-id-other-tab',
            timestamp: 1712345678000,
            canonicalUrl: 'https://example.com/search',
          },
        ]);
      });

      it('sends the last 25 page views when stored entries that are not records sit inside and outside them', async () => {
        await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});
        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        const views = Array.from({ length: 25 }, (_, i) => ({
          pageUrl: `https://example.com/${i}`,
          sourceMessageId: `source-message-id-${i}`,
          timestamp: 1712345670000 + i,
        }));
        seedStoredPageViews([null, ...views, null]);

        await (window as any).mParticle.forwarder.selectPlacements({ attributes: {} });

        const forwardedAttributes = (window as any).mParticle.Rokt.selectPlacementsOptions.attributes;
        expect(JSON.parse(forwardedAttributes.page_events)).toEqual(views);
      });

      it('does not add a page_events attribute when no page views are stored', async () => {
        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        (window as any).mParticle._Store.localSessionAttributes = {};

        await (window as any).mParticle.forwarder.selectPlacements({ attributes: {} });

        const forwardedAttributes = (window as any).mParticle.Rokt.selectPlacementsOptions.attributes;
        expect(forwardedAttributes.page_events).toBeUndefined();
        expect(forwardedAttributes.mpPageViews).toBeUndefined();
      });

      it('surfaces activeTimeOnPage as the active-time diff to the next page view', async () => {
        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        (window as any).mParticle._Store.localSessionAttributes = {};
        (window as any).mParticle.forwarder.process({
          EventName: 'Home Page',
          EventCategory: EventType.Unknown,
          EventDataType: MessageType.PageView,
          SourceMessageId: 'source-message-id-7',
          Timestamp: 1712345678000,
          ActiveTimeOnSite: 1000,
        });
        (window as any).mParticle.forwarder.process({
          EventName: 'Product Page',
          EventCategory: EventType.Unknown,
          EventDataType: MessageType.PageView,
          SourceMessageId: 'source-message-id-8',
          Timestamp: 1712345679000,
          ActiveTimeOnSite: 4200,
        });

        await (window as any).mParticle.forwarder.selectPlacements({ attributes: {} });

        const forwardedAttributes = (window as any).mParticle.Rokt.selectPlacementsOptions.attributes;
        // First page's time-on-page is how long it was viewed before the next page:
        // 4200 - 1000 = 3200. The last (still-open) page has no activeTimeOnPage.
        expect(JSON.parse(forwardedAttributes.page_events)).toEqual([
          {
            pageUrl: window.location.href,
            sourceMessageId: 'source-message-id-7',
            timestamp: 1712345678000,
            activeTimeOnSite: 1000,
            activeTimeOnPage: 3200,
          },
          {
            pageUrl: window.location.href,
            sourceMessageId: 'source-message-id-8',
            timestamp: 1712345679000,
            activeTimeOnSite: 4200,
          },
        ]);
      });

      it('computes a consecutive activeTimeOnPage diff for each non-last page view', async () => {
        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        (window as any).mParticle._Store.localSessionAttributes = {};
        (window as any).mParticle.forwarder.process({
          EventName: 'Page A',
          EventCategory: EventType.Unknown,
          EventDataType: MessageType.PageView,
          SourceMessageId: 'source-message-id-9',
          Timestamp: 1712345678000,
          ActiveTimeOnSite: 1000,
        });
        (window as any).mParticle.forwarder.process({
          EventName: 'Page B',
          EventCategory: EventType.Unknown,
          EventDataType: MessageType.PageView,
          SourceMessageId: 'source-message-id-10',
          Timestamp: 1712345679000,
          ActiveTimeOnSite: 2500,
        });
        (window as any).mParticle.forwarder.process({
          EventName: 'Page C',
          EventCategory: EventType.Unknown,
          EventDataType: MessageType.PageView,
          SourceMessageId: 'source-message-id-11',
          Timestamp: 1712345680000,
          ActiveTimeOnSite: 9000,
        });

        await (window as any).mParticle.forwarder.selectPlacements({ attributes: {} });

        const forwardedAttributes = (window as any).mParticle.Rokt.selectPlacementsOptions.attributes;
        const pageEvents = JSON.parse(forwardedAttributes.page_events);
        expect(pageEvents[0].activeTimeOnPage).toBe(1500); // 2500 - 1000
        expect(pageEvents[1].activeTimeOnPage).toBe(6500); // 9000 - 2500
        expect(pageEvents[2].activeTimeOnPage).toBeUndefined(); // still open
      });

      it('omits activeTimeOnPage when the active-time diff would be negative', async () => {
        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        (window as any).mParticle._Store.localSessionAttributes = {};
        (window as any).mParticle.forwarder.process({
          EventName: 'Page A',
          EventCategory: EventType.Unknown,
          EventDataType: MessageType.PageView,
          SourceMessageId: 'source-message-id-12',
          Timestamp: 1712345678000,
          ActiveTimeOnSite: 5000,
        });
        (window as any).mParticle.forwarder.process({
          EventName: 'Page B',
          EventCategory: EventType.Unknown,
          EventDataType: MessageType.PageView,
          SourceMessageId: 'source-message-id-13',
          Timestamp: 1712345679000,
          ActiveTimeOnSite: 1000,
        });

        await (window as any).mParticle.forwarder.selectPlacements({ attributes: {} });

        const forwardedAttributes = (window as any).mParticle.Rokt.selectPlacementsOptions.attributes;
        const pageEvents = JSON.parse(forwardedAttributes.page_events);
        // 1000 - 5000 = -4000 → omitted rather than emitting a misleading value.
        expect(pageEvents[0].activeTimeOnPage).toBeUndefined();
        expect(pageEvents[1].activeTimeOnPage).toBeUndefined();
      });

      it('does not fabricate an activeTimeOnPage when a record is missing activeTimeOnSite', async () => {
        // Seed a record with no activeTimeOnSite (the non-finite-source case)
        // followed by one that has it. A coerced-to-0 first record would diff
        // against the next (300000 - 0) and invent a 5-minute dwell that never
        // happened; "unknown" must stay distinguishable from a genuine zero.
        seedStoredPageViews([
          {
            pageUrl: 'https://example.com/a',
            sourceMessageId: 'missing-ats',
            timestamp: 1712345678000,
          },
          {
            pageUrl: 'https://example.com/b',
            sourceMessageId: 'has-ats',
            timestamp: 1712345679000,
            activeTimeOnSite: 300000,
          },
        ]);

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        (window as any).mParticle._Store.localSessionAttributes = {};
        await (window as any).mParticle.forwarder.selectPlacements({ attributes: {} });

        const forwardedAttributes = (window as any).mParticle.Rokt.selectPlacementsOptions.attributes;
        const pageEvents = JSON.parse(forwardedAttributes.page_events);
        // First record has no activeTimeOnSite and therefore no derived dwell time.
        expect(pageEvents[0].activeTimeOnSite).toBeUndefined();
        expect(pageEvents[0].activeTimeOnPage).toBeUndefined();
        // Second record keeps its finite value; still-open so no activeTimeOnPage.
        expect(pageEvents[1].activeTimeOnSite).toBe(300000);
        expect(pageEvents[1].activeTimeOnPage).toBeUndefined();
      });

      it('clears stored page views on init when targeting is disabled', async () => {
        // Seed a stored page view from a period when targeting was permitted.
        seedStoredPageViews([
          {
            pageUrl: 'https://example.com/',
            sourceMessageId: 'seeded',
            timestamp: 1712345678000,
            activeTimeOnSite: 4200,
          },
        ]);

        (window as any).mParticle.Rokt.launcherOptions = {
          noTargeting: true,
        };

        await (window as any).mParticle.forwarder.init(
          {
            accountId: '123456',
          },
          reportService.cb,
          true,
          null,
          {},
        );

        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        // Init clears leftover behavioral signals once, so a later re-enable
        // starts fresh — nothing remains to surface.
        expect(readStoredPageViews()).toBeNull();

        (window as any).mParticle._Store.localSessionAttributes = {};
        await (window as any).mParticle.forwarder.selectPlacements({ attributes: {} });

        const forwardedAttributes = (window as any).mParticle.Rokt.selectPlacementsOptions.attributes;
        expect(forwardedAttributes.page_events).toBeUndefined();
      });

      it('strips query params from the captured pageUrl', async () => {
        const originalLocation = window.location;
        // Query params commonly carry PII (emails, tokens); they must not be captured.
        Object.defineProperty(window, 'location', {
          value: new URL('https://www.example.com/checkout?email=user@test.com&token=secret#section'),
          writable: true,
          configurable: true,
        });

        try {
          await (window as any).mParticle.forwarder.init(
            {
              accountId: '123456',
            },
            reportService.cb,
            true,
            null,
            {},
          );

          await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

          (window as any).mParticle._Store.localSessionAttributes = {};
          (window as any).mParticle.forwarder.process({
            EventName: 'Checkout',
            EventCategory: EventType.Unknown,
            EventDataType: MessageType.PageView,
            SourceMessageId: 'source-message-id-14',
            Timestamp: 1712345678000,
            ActiveTimeOnSite: 4200,
          });

          await (window as any).mParticle.forwarder.selectPlacements({ attributes: {} });

          const forwardedAttributes = (window as any).mParticle.Rokt.selectPlacementsOptions.attributes;
          expect(JSON.parse(forwardedAttributes.page_events)[0].pageUrl).toBe(
            'https://www.example.com/checkout#section',
          );
        } finally {
          Object.defineProperty(window, 'location', {
            value: originalLocation,
            writable: true,
            configurable: true,
          });
        }
      });

      it('captures a page view fired before the launcher finishes loading (kit not yet ready)', () => {
        // Reproduces the race where the core SDK routes the initial page-load
        // pageview to process() after it marks the forwarder active but before
        // the async launcher round-trip flips isInitialized/launcher. In that
        // window isKitReady() is false — the pageview must still be persisted
        // to kit-owned localStorage, not dropped.
        (window as any).mParticle.forwarder.isInitialized = false;
        (window as any).mParticle.forwarder.launcher = null;

        (window as any).mParticle.forwarder.process({
          EventName: 'Home Page',
          EventCategory: EventType.Unknown,
          EventDataType: MessageType.PageView,
          SourceMessageId: 'source-message-id-race',
          Timestamp: 1712345678000,
          ActiveTimeOnSite: 4200,
        });

        expect(readStoredPageViews()).toEqual([
          {
            pageUrl: window.location.href,
            sourceMessageId: 'source-message-id-race',
            timestamp: 1712345678000,
            activeTimeOnSite: 4200,
          },
        ]);
      });
    });
  });

  describe('#preselect', () => {
    const PRESELECT_ACCOUNT_ID = '900001';
    const PRESELECT_PATHNAME = '/preselect-test-path';
    const PRESELECT_TARGET_PAGE_IDENTIFIER = 'preselect-target-page';

    let selectPlacementsCalls: any[];

    const pushPreselectConfig = (
      attributeKeys: string[],
      optionalAttributeKeys?: string[],
      preselectAttributeDefaults?: Record<string, string>,
    ) => {
      PRESELECTION_CONFIG.push({
        accountId: PRESELECT_ACCOUNT_ID,
        pathname: PRESELECT_PATHNAME,
        targetPageIdentifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
        attributeKeys,
        ...(optionalAttributeKeys ? { optionalAttributeKeys } : {}),
        ...(preselectAttributeDefaults ? { preselectAttributeDefaults } : {}),
      });
    };

    // RoktKit is not exported, so this names the public surface these tests drive rather than
    // reaching through `window as any` for each access.
    type PreselectForwarder = {
      isInitialized: boolean;
      launcher: { enablePreselection: boolean; selectPlacements: (options: unknown) => void } | null;
      userAttributes: Record<string, unknown>;
      _instanceName?: string;
      loggingService: { logPlacementDiagnostic: (entry: unknown) => void };
      setUserAttribute: (key: string, value: unknown) => string;
    };

    const forwarder = (): PreselectForwarder =>
      (window as unknown as { mParticle: { forwarder: PreselectForwarder } }).mParticle.forwarder;

    const firePreselectPageview = (eventAttributes: Record<string, unknown> = {}) => {
      (window as any).mParticle.forwarder.process({
        EventName: 'Preselect Page',
        EventCategory: EventType.Unknown,
        EventDataType: MessageType.PageView,
        EventAttributes: eventAttributes,
      });
    };

    beforeEach(async () => {
      selectPlacementsCalls = [];
      PRESELECTION_CONFIG.length = 0;
      mParticle.loggedEvents = [];
      mParticle.loggedForwardingRuleEvents = [];
      window.localStorage.clear();
      window.sessionStorage.clear();

      (window as any).Rokt = new (MockRoktForwarder as any)();
      (window as any).mParticle.Rokt = (window as any).Rokt;
      (window as any).mParticle.Rokt.attachKitCalled = false;
      (window as any).mParticle.Rokt.attachKit = async (kit: any) => {
        (window as any).mParticle.Rokt.attachKitCalled = true;
        (window as any).mParticle.Rokt.kit = kit;
      };
      (window as any).mParticle.Rokt.filters = {
        userAttributesFilters: [],
        filterUserAttributes: function (attributes: any) {
          return attributes;
        },
        filteredUser: {
          getMPID: function () {
            return '123';
          },
          getUserIdentities: function () {
            return { userIdentities: { email: 'test@example.com' } };
          },
        },
      };

      window.history.pushState({}, '', PRESELECT_PATHNAME);

      await (window as any).mParticle.forwarder.init(
        { accountId: PRESELECT_ACCOUNT_ID },
        reportService.cb,
        true,
        null,
        {},
      );
      await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

      (window as any).mParticle.forwarder.launcher = {
        enablePreselection: true,
        selectPlacements: function (options: any) {
          selectPlacementsCalls.push(options);
        },
      };
    });

    afterEach(() => {
      PRESELECTION_CONFIG.length = 0;
      window.history.pushState({}, '', '/');
      window.localStorage.clear();
      window.sessionStorage.clear();
    });

    it('does not fire preselect when the launcher omits enablePreselection', async () => {
      pushPreselectConfig(['loyaltyTier']);
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };
      delete (window as any).mParticle.forwarder.launcher.enablePreselection;

      firePreselectPageview();

      expect(selectPlacementsCalls).toHaveLength(0);
    });

    it('does not fire preselect when the launcher sets enablePreselection to false', async () => {
      pushPreselectConfig(['loyaltyTier']);
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };
      (window as any).mParticle.forwarder.launcher.enablePreselection = false;

      firePreselectPageview();

      expect(selectPlacementsCalls).toHaveLength(0);
    });

    it("fires an early selectPlacements call with preselect:true, preferring the pageview's own event attribute over user attributes", async () => {
      pushPreselectConfig(['loyaltyTier']);
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };

      firePreselectPageview({ loyaltyTier: 'from-event' });

      await waitForCondition(() => selectPlacementsCalls.length > 0);

      expect(selectPlacementsCalls[0].preselect).toBe(true);
      expect(selectPlacementsCalls[0].attributes.loyaltyTier).toBe('from-event');
      expect(selectPlacementsCalls[0].identifier).toBe(PRESELECT_TARGET_PAGE_IDENTIFIER);
      expect(selectPlacementsCalls[0].omitUrl).toBe(true);
      expect(selectPlacementsCalls[0].cacheMatchKeys).toEqual(['loyaltyTier']);
      expect(selectPlacementsCalls[0].attributes.preselectCacheMatchHash).toBeUndefined();
    });

    it.each(['doNotShareOrSell', 'gpc'])('fires no early selectPlacements call under %s', async (signal) => {
      pushPreselectConfig(['loyaltyTier']);
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };
      if (signal === 'gpc') {
        Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, value: true });
      } else {
        (window as any).mParticle.Rokt.launcherOptions = { doNotShareOrSell: true };
      }

      try {
        firePreselectPageview({ loyaltyTier: 'from-event' });
        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(selectPlacementsCalls).toHaveLength(0);
      } finally {
        Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, value: undefined });
        delete (window as any).mParticle.Rokt.launcherOptions;
      }
    });

    describe('time on site', () => {
      let activeTimeOnSite: number | undefined;
      let totalTimeOnSite: number | undefined;
      let originalGetInstance: any;

      const reinitPreselect = async () => {
        (window as any).mParticle.Rokt.attachKitCalled = false;
        await (window as any).mParticle.forwarder.init(
          { accountId: PRESELECT_ACCOUNT_ID },
          reportService.cb,
          true,
          null,
          {},
        );
        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);
        (window as any).mParticle.forwarder.launcher = {
          enablePreselection: true,
          selectPlacements: function (options: any) {
            selectPlacementsCalls.push(options);
          },
        };
      };

      beforeEach(() => {
        activeTimeOnSite = 4200;
        totalTimeOnSite = 9000;
        originalGetInstance = (window as any).mParticle.getInstance;
        (window as any).mParticle._Store.getTimeOnSite = () => activeTimeOnSite;
        (window as any).mParticle._Store.getTotalTimeOnSite = () => totalTimeOnSite;
        pushPreselectConfig(['loyaltyTier']);
      });

      afterEach(() => {
        delete (window as any).mParticle._Store.getTimeOnSite;
        delete (window as any).mParticle._Store.getTotalTimeOnSite;
        (window as any).mParticle.getInstance = originalGetInstance;
        delete forwarder()._instanceName;
      });

      it('sends both timers on the early call', async () => {
        firePreselectPageview({ loyaltyTier: 'gold' });
        await waitForCondition(() => selectPlacementsCalls.length > 0);

        expect(selectPlacementsCalls[0].attributes.active_time_on_site_ms).toBe(4200);
        expect(selectPlacementsCalls[0].attributes.total_time_on_site_ms).toBe(9000);
      });

      it('replaces a total time on site saved from an earlier call', async () => {
        forwarder().userAttributes = { total_time_on_site_ms: 15 };

        firePreselectPageview({ loyaltyTier: 'gold' });
        await waitForCondition(() => selectPlacementsCalls.length > 0);

        expect(selectPlacementsCalls[0].attributes.total_time_on_site_ms).toBe(9000);
      });

      it('sends no saved total once the session has ended', async () => {
        forwarder().userAttributes = { total_time_on_site_ms: 15 };
        totalTimeOnSite = undefined;

        firePreselectPageview({ loyaltyTier: 'gold' });
        await waitForCondition(() => selectPlacementsCalls.length > 0);

        expect(selectPlacementsCalls[0].attributes.active_time_on_site_ms).toBe(4200);
        expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('total_time_on_site_ms');
      });

      it('saves neither timer for a later call', async () => {
        firePreselectPageview({ loyaltyTier: 'gold' });
        await waitForCondition(() => selectPlacementsCalls.length > 0);
        activeTimeOnSite = undefined;
        totalTimeOnSite = undefined;

        await (window as any).mParticle.forwarder.selectPlacements({ identifier: 'confirmation', attributes: {} });

        expect(selectPlacementsCalls).toHaveLength(2);
        expect(selectPlacementsCalls[1].attributes).not.toHaveProperty('active_time_on_site_ms');
        expect(selectPlacementsCalls[1].attributes).not.toHaveProperty('total_time_on_site_ms');
      });

      it("reads the default instance's timers, as a page's own call does, when a named instance built the kit", async () => {
        const secondInstance = {
          _Store: {
            activeForwarders: [forwarder()],
            getTimeOnSite: () => 700,
            getTotalTimeOnSite: () => 1500,
          },
          _RoktManager: (window as any).mParticle.Rokt,
          Identity: (window as any).mParticle.Identity,
        };
        const defaultInstance = {
          _Store: {
            getTimeOnSite: () => activeTimeOnSite,
            getTotalTimeOnSite: () => totalTimeOnSite,
          },
        };
        (window as any).mParticle.getInstance = (instanceName?: string) =>
          instanceName === 'second_instance' ? secondInstance : defaultInstance;
        forwarder()._instanceName = 'second_instance';
        await reinitPreselect();

        firePreselectPageview({ loyaltyTier: 'gold' });
        await waitForCondition(() => selectPlacementsCalls.length > 0);

        expect(selectPlacementsCalls[0].attributes.active_time_on_site_ms).toBe(4200);
        expect(selectPlacementsCalls[0].attributes.total_time_on_site_ms).toBe(9000);
      });

      it('fires once for the same attributes while the timers move on', async () => {
        firePreselectPageview({ loyaltyTier: 'gold' });
        await waitForCondition(() => selectPlacementsCalls.length > 0);
        activeTimeOnSite = 6100;
        totalTimeOnSite = 12000;

        firePreselectPageview({ loyaltyTier: 'gold' });
        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(selectPlacementsCalls).toHaveLength(1);
        expect(selectPlacementsCalls[0].attributes.active_time_on_site_ms).toBe(4200);
      });

      it("leaves out a timer the workspace's attribute filter removes", async () => {
        (window as any).mParticle.forwarder.filters.filterUserAttributes = (attributes: Record<string, unknown>) => {
          const filtered = { ...attributes };
          delete filtered.active_time_on_site_ms;
          return filtered;
        };

        firePreselectPageview({ loyaltyTier: 'gold' });
        await waitForCondition(() => selectPlacementsCalls.length > 0);

        expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('active_time_on_site_ms');
        expect(selectPlacementsCalls[0].attributes.total_time_on_site_ms).toBe(9000);
      });

      it.each([
        { label: 'core has no instance', instance: undefined },
        { label: 'core has no timers', instance: () => ({ _Store: {} }) },
        { label: 'both timers read zero', instance: () => ({ _Store: { getTimeOnSite: () => 0, getTotalTimeOnSite: () => 0 } }) },
      ])('still fires, without the timers, when $label', async ({ instance }) => {
        if (instance) {
          const mockInstance = instance();
          (window as any).mParticle.getInstance = () => mockInstance;
        } else {
          delete (window as any).mParticle.getInstance;
        }
        await reinitPreselect();

        firePreselectPageview({ loyaltyTier: 'gold' });
        await waitForCondition(() => selectPlacementsCalls.length > 0);

        expect(selectPlacementsCalls[0].attributes.loyaltyTier).toBe('gold');
        expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('active_time_on_site_ms');
        expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('total_time_on_site_ms');
      });

      it("adds nothing to the page's own call, which gets the timers from core", async () => {
        await (window as any).mParticle.forwarder.selectPlacements({ identifier: 'confirmation', attributes: {} });

        expect(selectPlacementsCalls).toHaveLength(1);
        expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('active_time_on_site_ms');
        expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('total_time_on_site_ms');
      });
    });

    describe('with a preselectionConfig kit setting', () => {
      const SETTING_TARGET_PAGE_IDENTIFIER = 'setting-target-page';

      let logSpy: ReturnType<typeof vi.spyOn> | undefined;

      afterEach(() => {
        logSpy?.mockRestore();
        logSpy = undefined;
        applyPreselectionConfigSetting(PRESELECT_ACCOUNT_ID, undefined);
      });

      const reinitWithSetting = async (preselectionConfig: string, extraSettings: Record<string, unknown> = {}) => {
        (window as any).mParticle.Rokt.attachKitCalled = false;
        await (window as any).mParticle.forwarder.init(
          { accountId: PRESELECT_ACCOUNT_ID, preselectionConfig, ...extraSettings },
          reportService.cb,
          true,
          null,
          {},
        );
        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);
        (window as any).mParticle.forwarder.launcher = {
          enablePreselection: true,
          selectPlacements: function (options: any) {
            selectPlacementsCalls.push(options);
          },
        };
      };

      it('fires from the setting entry instead of the built-in config', async () => {
        pushPreselectConfig(['loyaltyTier']);
        await reinitWithSetting(
          JSON.stringify({
            schemaVersion: 1,
            entries: [
              {
                pathname: PRESELECT_PATHNAME,
                targetPageIdentifier: SETTING_TARGET_PAGE_IDENTIFIER,
                attributeKeys: ['loyaltyTier'],
              },
            ],
          }).replace(/"/g, '&quot;'),
        );
        (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };

        firePreselectPageview();

        await waitForCondition(() => selectPlacementsCalls.length > 0);

        expect(selectPlacementsCalls[0].preselect).toBe(true);
        expect(selectPlacementsCalls[0].identifier).toBe(SETTING_TARGET_PAGE_IDENTIFIER);
      });

      it('uses the configured hashed-email mapping for presence diagnostics', async () => {
        const kit = (window as any).mParticle.forwarder;
        const originalMappedKey = kit._mappedEmailSha256Key;
        const originalCurrentUser = mParticle.Identity.getCurrentUser;
        try {
          await reinitWithSetting(JSON.stringify({ schemaVersion: 1, entries: [{
            pathname: PRESELECT_PATHNAME,
            targetPageIdentifier: SETTING_TARGET_PAGE_IDENTIFIER,
            attributeKeys: ['loyaltyTier'],
          }] }), { hashedEmailUserIdentityType: 'OTHER4' });
          kit.filters.filteredUser = {
            getMPID: () => 'test-user',
            getUserIdentities: () => ({ userIdentities: {} }),
          };
          kit.userAttributes = { other4: 'private-identity-value' };
          mParticle.Identity.getCurrentUser = () => kit.filters.filteredUser;
          logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');

          firePreselectPageview();

          const lines = logSpy.mock.calls.map(([entry]: any) => entry?.message).filter((message: string) => message?.includes('[reason=no_valid_identity]'));
          expect(lines).toEqual([
            'Rokt Kit: preselect missed [reason=no_valid_identity] [identity_reason=no_identities]' +
              ' [kit_identity_types=none] [current_identity_types=none] [mpid_match=true] [identity_attribute_present=true]',
          ]);
          expect(lines[0]).not.toContain('other4');
          expect(lines[0]).not.toContain('private-identity-value');
          expect(selectPlacementsCalls).toEqual([]);
        } finally {
          kit._mappedEmailSha256Key = originalMappedKey;
          mParticle.Identity.getCurrentUser = originalCurrentUser;
        }
      });

      it('does not fire for an entry whose only key is an inherited property', async () => {
        await reinitWithSetting(
          JSON.stringify({
            schemaVersion: 1,
            entries: [
              {
                pathname: PRESELECT_PATHNAME,
                targetPageIdentifier: SETTING_TARGET_PAGE_IDENTIFIER,
                attributeKeys: ['toString'],
                identityKeys: ['toString'],
              },
            ],
          }).replace(/"/g, '&quot;'),
        );
        (window as any).mParticle.forwarder.userAttributes = {};

        firePreselectPageview();
        await new Promise((resolve) => setTimeout(resolve, 50));

        expect(selectPlacementsCalls).toHaveLength(0);
      });

      it('fires on a trigger event named only in the setting', async () => {
        await reinitWithSetting(
          JSON.stringify({
            schemaVersion: 1,
            entries: [
              {
                pathname: PRESELECT_PATHNAME,
                targetPageIdentifier: SETTING_TARGET_PAGE_IDENTIFIER,
                attributeKeys: ['loyaltyTier'],
                triggerEventNames: ['Order Review'],
              },
            ],
          }).replace(/"/g, '&quot;'),
        );
        (window as any).mParticle.forwarder.userAttributes = {};

        (window as any).mParticle.forwarder.process({
          EventName: 'Order Review',
          EventCategory: EventType.Transaction,
          EventDataType: MessageType.PageEvent,
          EventAttributes: { loyaltyTier: 'from-event' },
        });
        await waitForCondition(() => selectPlacementsCalls.length > 0);

        expect(selectPlacementsCalls[0].preselect).toBe(true);
        expect(selectPlacementsCalls[0].identifier).toBe(SETTING_TARGET_PAGE_IDENTIFIER);
        expect(selectPlacementsCalls[0].attributes.loyaltyTier).toBe('from-event');
      });

      it('fires on an additional path listed in pathnames for one target page', async () => {
        await reinitWithSetting(
          JSON.stringify({
            schemaVersion: 1,
            entries: [
              {
                pathname: '/checkout',
                pathnames: [PRESELECT_PATHNAME],
                targetPageIdentifier: SETTING_TARGET_PAGE_IDENTIFIER,
                attributeKeys: ['loyaltyTier'],
              },
            ],
          }).replace(/"/g, '&quot;'),
        );
        (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };

        firePreselectPageview();

        await waitForCondition(() => selectPlacementsCalls.length > 0);

        expect(selectPlacementsCalls[0].preselect).toBe(true);
        expect(selectPlacementsCalls[0].identifier).toBe(SETTING_TARGET_PAGE_IDENTIFIER);
        expect(selectPlacementsCalls[0].attributes['rokt.preselecttrigger']).toBe(`pageview|${PRESELECT_PATHNAME}`);
      });

      describe('an entry declaring identityKeys', () => {
        const buildIdentitySetting = (identityKeys?: string[]) =>
          JSON.stringify({
            schemaVersion: 1,
            entries: [
              {
                pathname: PRESELECT_PATHNAME,
                targetPageIdentifier: SETTING_TARGET_PAGE_IDENTIFIER,
                attributeKeys: ['emailsha256'],
                ...(identityKeys ? { identityKeys } : {}),
              },
            ],
          });

        const signInWithHashedEmailIdentity = () => {
          (window as any).mParticle.forwarder.filters.filteredUser = {
            getMPID: () => '123',
            getUserIdentities: () => ({ userIdentities: { other: 'hashed-identity' } }),
            getAllUserAttributes: () => ({}),
          };
          (window as any).mParticle.forwarder.userAttributes = {};
        };

        it('resolves the key from the hashed email identity and passes cacheIdentityKeys to the launcher', async () => {
          await reinitWithSetting(buildIdentitySetting(['emailsha256']), { hashedEmailUserIdentityType: 'Other' });
          signInWithHashedEmailIdentity();

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          await (window as any).mParticle.forwarder.selectPlacements({
            attributes: {},
            identifier: SETTING_TARGET_PAGE_IDENTIFIER,
          });

          expect(selectPlacementsCalls).toHaveLength(2);
          expect(selectPlacementsCalls[0].preselect).toBe(true);
          expect(selectPlacementsCalls[0].attributes.emailsha256).toBe('hashed-identity');
          expect(selectPlacementsCalls[0].cacheMatchKeys).toEqual(['emailsha256']);
          expect(selectPlacementsCalls[0].cacheIdentityKeys).toEqual(['emailsha256']);
          expect(selectPlacementsCalls[1].cacheIdentityKeys).toEqual(['emailsha256']);
        });

        it('does not fire or send cacheIdentityKeys when the entry declares none', async () => {
          await reinitWithSetting(buildIdentitySetting(), { hashedEmailUserIdentityType: 'Other' });
          signInWithHashedEmailIdentity();

          firePreselectPageview();
          await (window as any).mParticle.forwarder.selectPlacements({
            attributes: {},
            identifier: SETTING_TARGET_PAGE_IDENTIFIER,
          });

          expect(selectPlacementsCalls).toHaveLength(1);
          expect(selectPlacementsCalls[0].preselect).toBeUndefined();
          expect(selectPlacementsCalls[0].cacheMatchKeys).toEqual(['emailsha256']);
          expect(selectPlacementsCalls[0]).not.toHaveProperty('cacheIdentityKeys');
        });

        it('omits cacheIdentityKeys when preselection is not enabled on the launcher', async () => {
          await reinitWithSetting(buildIdentitySetting(['emailsha256']), { hashedEmailUserIdentityType: 'Other' });
          signInWithHashedEmailIdentity();
          (window as any).mParticle.forwarder.launcher.enablePreselection = false;

          await (window as any).mParticle.forwarder.selectPlacements({
            attributes: {},
            identifier: SETTING_TARGET_PAGE_IDENTIFIER,
          });

          expect(selectPlacementsCalls[0]).not.toHaveProperty('cacheIdentityKeys');
        });
      });

      it('reports PRESELECT_CONFIG_INVALID and keeps the built-in config when the setting is invalid', async () => {
        pushPreselectConfig(['loyaltyTier']);
        logSpy = vi.spyOn((window as any).mParticle.forwarder.testHelpers.LoggingService.prototype, 'log');

        await reinitWithSetting(JSON.stringify({ schemaVersion: 2, entries: [] }));
        (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };

        firePreselectPageview();

        await waitForCondition(() => selectPlacementsCalls.length > 0);

        expect(logSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            code: 'PRESELECT_CONFIG_INVALID',
            message: expect.stringContaining('[reason=schemaVersion]'),
          }),
        );
        expect(selectPlacementsCalls[0].identifier).toBe(PRESELECT_TARGET_PAGE_IDENTIFIER);
      });
    });

    describe('triggerEventNames', () => {
      const fireCustomEvent = (eventName: string, eventAttributes: Record<string, unknown> = {}) => {
        (window as any).mParticle.forwarder.process({
          EventName: eventName,
          EventCategory: EventType.Transaction,
          EventDataType: MessageType.PageEvent,
          EventAttributes: eventAttributes,
        });
      };

      beforeEach(() => {
        PRESELECTION_CONFIG.push({
          accountId: PRESELECT_ACCOUNT_ID,
          pathname: PRESELECT_PATHNAME,
          targetPageIdentifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          attributeKeys: ['loyaltyTier'],
          triggerEventNames: ['Ready to Checkout'],
        });
      });

      it('fires on a configured custom event, reading its event attributes', async () => {
        fireCustomEvent('Ready to Checkout', { loyaltyTier: 'from-event' });

        await waitForCondition(() => selectPlacementsCalls.length > 0);

        expect(selectPlacementsCalls[0].preselect).toBe(true);
        expect(selectPlacementsCalls[0].attributes.loyaltyTier).toBe('from-event');
        expect(selectPlacementsCalls[0].identifier).toBe(PRESELECT_TARGET_PAGE_IDENTIFIER);
      });

      it('ignores a custom event that is not configured', () => {
        fireCustomEvent('Add to Cart', { loyaltyTier: 'from-event' });

        expect(selectPlacementsCalls).toHaveLength(0);
      });

      it('still fires on the pageview for the same entry', async () => {
        firePreselectPageview({ loyaltyTier: 'from-event' });

        await waitForCondition(() => selectPlacementsCalls.length > 0);

        expect(selectPlacementsCalls[0].preselect).toBe(true);
      });
    });

    it('keeps an unresolved optional attribute as a cacheMatchKey while omitting it from the attributes', async () => {
      pushPreselectConfig(['loyaltyTier', 'firstname'], ['firstname']);
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };

      firePreselectPageview();

      await waitForCondition(() => selectPlacementsCalls.length > 0);

      expect(selectPlacementsCalls[0].attributes.firstname).toBeUndefined();
      expect(selectPlacementsCalls[0].cacheMatchKeys).toEqual(['loyaltyTier', 'firstname']);
    });

    describe('on a tab the launcher marks with a pre-selection variant', () => {
      beforeEach(() => {
        PRESELECTION_CONFIG.push({
          accountId: PRESELECT_ACCOUNT_ID,
          pathname: PRESELECT_PATHNAME,
          targetPageIdentifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          attributeKeys: ['loyaltyTier', 'firstname'],
          widenedOptionalAttributeKeys: ['firstname'],
        });
        (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };
      });

      it('fires without an unresolved widened key on a widened tab and still matches the cache on it', async () => {
        (window as any).mParticle.forwarder.launcher.preselectVariant = 'widened';

        firePreselectPageview();

        await waitForCondition(() => selectPlacementsCalls.length > 0);

        expect(selectPlacementsCalls[0].preselect).toBe(true);
        expect(selectPlacementsCalls[0].attributes.firstname).toBeUndefined();
        expect(selectPlacementsCalls[0].cacheMatchKeys).toEqual(['loyaltyTier', 'firstname']);
      });

      it.each([
        ['standard', 'standard'],
        ['absent', undefined],
      ])('holds on an unresolved widened key when the variant is %s', async (_label, preselectVariant) => {
        (window as any).mParticle.forwarder.launcher.preselectVariant = preselectVariant;

        firePreselectPageview();

        expect(selectPlacementsCalls).toHaveLength(0);
      });

      it('reads the variant from the current launcher at each trigger', async () => {
        (window as any).mParticle.forwarder.launcher.preselectVariant = 'standard';
        firePreselectPageview();
        expect(selectPlacementsCalls).toHaveLength(0);

        (window as any).mParticle.forwarder.launcher.preselectVariant = 'widened';
        firePreselectPageview();

        await waitForCondition(() => selectPlacementsCalls.length > 0);
        expect(selectPlacementsCalls[0].preselect).toBe(true);
      });
    });

    it('sends the same configured cacheMatchKeys on the later live selectPlacements call for the same identifier', async () => {
      pushPreselectConfig(['loyaltyTier']);
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };

      firePreselectPageview({ loyaltyTier: 'from-user-attrs' });
      await waitForCondition(() => selectPlacementsCalls.length > 0);

      await (window as any).mParticle.forwarder.selectPlacements({
        attributes: {},
        identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
      });

      expect(selectPlacementsCalls).toHaveLength(2);
      expect(selectPlacementsCalls[1].cacheMatchKeys).toEqual(selectPlacementsCalls[0].cacheMatchKeys);
    });

    it("files the early call under the trigger's own value of targetPageIdentifierAttribute, and matches a target call on its own value", async () => {
      pushPreselectConfig(['loyaltyTier']);
      PRESELECTION_CONFIG[0].targetPageIdentifierAttribute = 'pageGroup';
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'gold' };

      firePreselectPageview({ pageGroup: 'group-a' });
      await waitForCondition(() => selectPlacementsCalls.length > 0);

      expect(selectPlacementsCalls[0].preselect).toBe(true);
      expect(selectPlacementsCalls[0].identifier).toBe('group-a');
      expect(selectPlacementsCalls[0].attributes.pageGroup).toBe('group-a');
      expect(selectPlacementsCalls[0].cacheMatchKeys).toEqual(['loyaltyTier']);

      await (window as any).mParticle.forwarder.selectPlacements({
        attributes: { pageGroup: 'group-a' },
        identifier: 'group-a',
      });

      expect(selectPlacementsCalls).toHaveLength(2);
      expect(selectPlacementsCalls[1].cacheMatchKeys).toEqual(['loyaltyTier']);

      await (window as any).mParticle.forwarder.selectPlacements({
        attributes: { pageGroup: 'group-b' },
        identifier: 'group-a',
      });

      expect(selectPlacementsCalls).toHaveLength(3);
      expect(selectPlacementsCalls[2]).not.toHaveProperty('cacheMatchKeys');
    });

    it("matches a target call on the saved value of targetPageIdentifierAttribute when the call carries none, the call's own value winning", async () => {
      pushPreselectConfig(['loyaltyTier']);
      PRESELECTION_CONFIG[0].targetPageIdentifierAttribute = 'pageGroup';
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'gold', pageGroup: 'group-a' };

      firePreselectPageview();
      await waitForCondition(() => selectPlacementsCalls.length > 0);

      expect(selectPlacementsCalls[0].preselect).toBe(true);
      expect(selectPlacementsCalls[0].identifier).toBe('group-a');
      expect(selectPlacementsCalls[0].cacheMatchKeys).toEqual(['loyaltyTier']);

      await (window as any).mParticle.forwarder.selectPlacements({
        attributes: {},
        identifier: 'group-a',
      });

      expect(selectPlacementsCalls).toHaveLength(2);
      expect(selectPlacementsCalls[1].attributes.pageGroup).toBe('group-a');
      expect(selectPlacementsCalls[1].cacheMatchKeys).toEqual(['loyaltyTier']);

      await (window as any).mParticle.forwarder.selectPlacements({
        attributes: { PageGroup: 'group-b' },
        identifier: 'group-a',
      });

      expect(selectPlacementsCalls).toHaveLength(3);
      expect(selectPlacementsCalls[2]).not.toHaveProperty('cacheMatchKeys');
    });

    it('matches a target call on the saved value of a shipping_country target attribute, as before', async () => {
      pushPreselectConfig(['loyaltyTier']);
      PRESELECTION_CONFIG[0].targetPageIdentifierAttribute = 'shipping_country';

      await (window as any).mParticle.forwarder.selectPlacements({
        attributes: { loyaltyTier: 'gold', shipping_country: 'group-a' },
        identifier: 'checkout',
      });
      expect((window as any).mParticle.forwarder.userAttributes).toMatchObject({ shipping_country: 'group-a' });

      firePreselectPageview();
      await waitForCondition(() => selectPlacementsCalls.some((call) => call.preselect === true));
      const preselect = selectPlacementsCalls.find((call) => call.preselect === true);
      expect(preselect.identifier).toBe('group-a');

      await (window as any).mParticle.forwarder.selectPlacements({ attributes: {}, identifier: 'group-a' });

      expect(selectPlacementsCalls[selectPlacementsCalls.length - 1].cacheMatchKeys).toEqual(['loyaltyTier']);
    });

    it("matches a call's alternate-case value over a saved one for both its cache keys and its arrival", async () => {
      pushPreselectConfig(['loyaltyTier']);
      PRESELECTION_CONFIG[0].targetPageIdentifierAttribute = 'pageGroup';
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'gold', pageGroup: 'group-a' };
      const arrivedAt = () =>
        JSON.parse(window.sessionStorage.getItem('mp-rokt-kit') ?? '{}')[
          `preselectArrival:${PRESELECT_ACCOUNT_ID}:${PRESELECT_TARGET_PAGE_IDENTIFIER}`
        ]?.arrivedAt;

      firePreselectPageview();
      await waitForCondition(() => selectPlacementsCalls.length > 0);

      expect(selectPlacementsCalls[0].identifier).toBe('group-a');
      expect(arrivedAt()).toBeUndefined();

      // The call's PageGroup replaces the saved pageGroup in the one view both decisions read, so the entry it matches
      // for its cache keys is the entry whose arrival it reports.
      await (window as any).mParticle.forwarder.selectPlacements({
        attributes: { PageGroup: 'group-b' },
        identifier: 'group-b',
      });

      expect(selectPlacementsCalls).toHaveLength(2);
      expect(selectPlacementsCalls[1].cacheMatchKeys).toEqual(['loyaltyTier']);
      expect(arrivedAt()).toEqual(expect.any(Number));
    });

    it("matches a target call whose own value is empty on the saved value, for both its cache keys and its arrival", async () => {
      pushPreselectConfig(['loyaltyTier']);
      PRESELECTION_CONFIG[0].targetPageIdentifierAttribute = 'pageGroup';
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'gold', pageGroup: 'group-a' };
      const arrivedAt = () =>
        JSON.parse(window.sessionStorage.getItem('mp-rokt-kit') ?? '{}')[
          `preselectArrival:${PRESELECT_ACCOUNT_ID}:${PRESELECT_TARGET_PAGE_IDENTIFIER}`
        ]?.arrivedAt;

      firePreselectPageview();
      await waitForCondition(() => selectPlacementsCalls.length > 0);

      expect(selectPlacementsCalls[0].identifier).toBe('group-a');
      expect(arrivedAt()).toBeUndefined();

      // An empty value is no value: the saved pageGroup stands in the view both decisions read.
      await (window as any).mParticle.forwarder.selectPlacements({
        attributes: { pageGroup: '' },
        identifier: 'group-a',
      });

      expect(selectPlacementsCalls).toHaveLength(2);
      expect(selectPlacementsCalls[1].cacheMatchKeys).toEqual(['loyaltyTier']);
      expect(arrivedAt()).toEqual(expect.any(Number));
    });

    it("reports no arrival and sends no cache keys when the call's own value differs, whatever is saved", async () => {
      pushPreselectConfig(['loyaltyTier']);
      PRESELECTION_CONFIG[0].targetPageIdentifierAttribute = 'pageGroup';
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'gold', pageGroup: 'group-a' };

      await (window as any).mParticle.forwarder.selectPlacements({
        attributes: { PageGroup: 'group-b' },
        identifier: 'group-a',
      });

      expect(selectPlacementsCalls).toHaveLength(1);
      expect(selectPlacementsCalls[0]).not.toHaveProperty('cacheMatchKeys');
      const stored = JSON.parse(window.sessionStorage.getItem('mp-rokt-kit') ?? '{}');
      expect(stored[`preselectArrival:${PRESELECT_ACCOUNT_ID}:${PRESELECT_TARGET_PAGE_IDENTIFIER}`]).toBeUndefined();
    });

    describe("a target call's attribute filter passes", () => {
      // The call's own filter pass is one; the target lookup view adds a second only for an account with an entry
      // naming targetPageIdentifierAttribute while pre-selection is on.
      const spyOnFilter = () => {
        const kit = (window as any).mParticle.forwarder;
        const filterSpy = vi.fn((attributes: Record<string, unknown>) => attributes);
        kit.filters.filterUserAttributes = filterSpy;
        return filterSpy;
      };

      it('filters once on an account with no entry naming targetPageIdentifierAttribute', async () => {
        pushPreselectConfig(['loyaltyTier']);
        (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'gold' };
        const filterSpy = spyOnFilter();

        await (window as any).mParticle.forwarder.selectPlacements({
          attributes: { pageGroup: 'group-a' },
          identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
        });

        expect(selectPlacementsCalls).toHaveLength(1);
        expect(filterSpy).toHaveBeenCalledTimes(1);
      });

      it('filters once with pre-selection off, even with an entry naming targetPageIdentifierAttribute', async () => {
        pushPreselectConfig(['loyaltyTier']);
        PRESELECTION_CONFIG[0].targetPageIdentifierAttribute = 'pageGroup';
        (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'gold' };
        (window as any).mParticle.forwarder.launcher.enablePreselection = false;
        const filterSpy = spyOnFilter();

        await (window as any).mParticle.forwarder.selectPlacements({
          attributes: { pageGroup: 'group-a' },
          identifier: 'group-a',
        });

        expect(selectPlacementsCalls).toHaveLength(1);
        expect(filterSpy).toHaveBeenCalledTimes(1);
      });

      it('filters a second time for the lookup view when an entry names targetPageIdentifierAttribute', async () => {
        pushPreselectConfig(['loyaltyTier']);
        PRESELECTION_CONFIG[0].targetPageIdentifierAttribute = 'pageGroup';
        (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'gold' };
        const filterSpy = spyOnFilter();

        await (window as any).mParticle.forwarder.selectPlacements({
          attributes: { pageGroup: 'group-a' },
          identifier: 'group-a',
        });

        expect(selectPlacementsCalls).toHaveLength(1);
        expect(filterSpy).toHaveBeenCalledTimes(2);
      });
    });

    describe('when the workspace filters out the attribute that names the target page', () => {
      beforeEach(() => {
        (window as any).mParticle.forwarder.filters.filterUserAttributes = (attributes: Record<string, unknown>) =>
          Object.fromEntries(Object.entries(attributes).filter(([key]) => key.toLowerCase() !== 'pagegroup'));
      });

      it('sends no early call and records nothing, and logs the miss', async () => {
        pushPreselectConfig(['loyaltyTier']);
        PRESELECTION_CONFIG[0].targetPageIdentifierAttribute = 'pageGroup';
        (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'gold' };
        const logPlacementDiagnosticSpy = vi.spyOn(forwarder().loggingService, 'logPlacementDiagnostic');

        firePreselectPageview({ pageGroup: 'group-a' });
        await new Promise((resolve) => setTimeout(resolve, 50));

        expect(selectPlacementsCalls).toHaveLength(0);
        const stored = JSON.parse(window.sessionStorage.getItem('mp-rokt-kit') ?? '{}');
        const marker = stored[`preselectArrival:${PRESELECT_ACCOUNT_ID}:${PRESELECT_TARGET_PAGE_IDENTIFIER}`];
        expect(marker?.firedAt).toBeUndefined();
        const messages = logPlacementDiagnosticSpy.mock.calls.map(([entry]) => (entry as { message: string }).message);
        expect(messages).toContainEqual(
          expect.stringMatching(/\[reason=no_target_page_identifier\].*\[cause=filtered\]/),
        );
        expect(messages.some((message) => message.includes('preselect fired'))).toBe(false);
        logPlacementDiagnosticSpy.mockRestore();
      });

      it('matches no target call on the filtered value, for its cache keys or its arrival', async () => {
        pushPreselectConfig(['loyaltyTier']);
        PRESELECTION_CONFIG[0].targetPageIdentifierAttribute = 'pageGroup';
        (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'gold' };

        await (window as any).mParticle.forwarder.selectPlacements({
          attributes: { pageGroup: 'group-a' },
          identifier: 'group-a',
        });

        expect(selectPlacementsCalls).toHaveLength(1);
        expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('pageGroup');
        expect(selectPlacementsCalls[0]).not.toHaveProperty('cacheMatchKeys');
        const stored = JSON.parse(window.sessionStorage.getItem('mp-rokt-kit') ?? '{}');
        expect(stored[`preselectArrival:${PRESELECT_ACCOUNT_ID}:${PRESELECT_TARGET_PAGE_IDENTIFIER}`]).toBeUndefined();
      });
    });

    describe('when the workspace filter drops the target attribute while the early call waits', () => {
      const dropPageGroup = (attributes: Record<string, unknown>) =>
        Object.fromEntries(Object.entries(attributes).filter(([key]) => key.toLowerCase() !== 'pagegroup'));

      beforeEach(() => {
        pushPreselectConfig(['loyaltyTier']);
        PRESELECTION_CONFIG[0].targetPageIdentifierAttribute = 'pageGroup';
        (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'gold' };
      });

      afterEach(() => {
        (window as any).mParticle.forwarder._workspaceSearchInFlightPromise = null;
      });

      it('drops the call and undoes its records when a workspace search lands with the new filter', async () => {
        const kit = (window as any).mParticle.forwarder;
        const allowAll = kit.filters.filterUserAttributes;
        let finishSearch!: () => void;
        kit._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
          finishSearch = resolve;
        });
        const logPlacementDiagnosticSpy = vi.spyOn(forwarder().loggingService, 'logPlacementDiagnostic');
        const messages = () =>
          logPlacementDiagnosticSpy.mock.calls.map(([entry]) => (entry as { message: string }).message);

        firePreselectPageview({ pageGroup: 'group-a' });
        // The trigger's filter lets the value through, so the fire goes out and waits on the search.
        await waitForCondition(() => messages().some((message) => message.includes('preselect fired')));
        expect(selectPlacementsCalls).toHaveLength(0);

        kit.filters.filterUserAttributes = dropPageGroup;
        finishSearch();
        await new Promise((resolve) => setTimeout(resolve, 50));

        expect(selectPlacementsCalls).toHaveLength(0);
        expect(messages()).toContainEqual(
          expect.stringMatching(/missed \[reason=no_target_page_identifier\].*\[cause=filtered\]/),
        );

        // The dropped call holds nothing off: once the filter lets the value through again, the same fire goes out.
        kit.filters.filterUserAttributes = allowAll;
        kit._workspaceSearchInFlightPromise = null;
        firePreselectPageview({ pageGroup: 'group-a' });
        await waitForCondition(() => selectPlacementsCalls.length > 0);
        expect(selectPlacementsCalls[0].preselect).toBe(true);
        expect(selectPlacementsCalls[0].identifier).toBe('group-a');
        logPlacementDiagnosticSpy.mockRestore();
      });

      it('drops the call and undoes its records when the recreated launcher brings the new filter', async () => {
        const kit = (window as any).mParticle.forwarder;
        const rokt = (window as any).mParticle.Rokt;
        const allowingFilters = rokt.filters;
        const createLauncher = vi.fn(() =>
          Promise.resolve({
            enablePreselection: true,
            selectPlacements: (options: any) => {
              selectPlacementsCalls.push(options);
            },
            hashAttributes: () => Promise.resolve({}),
            use: () => Promise.resolve(),
            terminate: () => Promise.resolve(),
          }),
        );
        (window as any).Rokt.createLauncher = createLauncher;
        kit._workspaceSearchInFlightPromise = null;
        kit.launcher.terminate = () => Promise.resolve();
        await kit.terminate();
        // The recreated launcher takes the manager's filters, which now drop the attribute; the kit still holds the
        // ones the trigger reads.
        rokt.filters = { ...allowingFilters, filterUserAttributes: dropPageGroup };
        const logPlacementDiagnosticSpy = vi.spyOn(forwarder().loggingService, 'logPlacementDiagnostic');
        const messages = () =>
          logPlacementDiagnosticSpy.mock.calls.map(([entry]) => (entry as { message: string }).message);

        firePreselectPageview({ pageGroup: 'group-a' });
        await waitForCondition(() => createLauncher.mock.calls.length > 0);
        await new Promise((resolve) => setTimeout(resolve, 50));

        expect(messages().some((message) => message.includes('preselect fired'))).toBe(true);
        expect(selectPlacementsCalls).toHaveLength(0);
        expect(messages()).toContainEqual(
          expect.stringMatching(/missed \[reason=no_target_page_identifier\].*\[cause=filtered\]/),
        );

        // The dropped call holds nothing off: once the filter lets the value through again, the same fire goes out.
        kit.filters = allowingFilters;
        kit._workspaceSearchInFlightPromise = null;
        firePreselectPageview({ pageGroup: 'group-a' });
        await waitForCondition(() => selectPlacementsCalls.length > 0);
        expect(selectPlacementsCalls[0].preselect).toBe(true);
        expect(selectPlacementsCalls[0].identifier).toBe('group-a');
        logPlacementDiagnosticSpy.mockRestore();
      });
    });

    describe('when the workspace filter still allows the target attribute after the early call waits', () => {
      // A filter that lands in the wait but keeps pageGroup: it drops another key alone.
      const dropOtherKey = (attributes: Record<string, unknown>) =>
        Object.fromEntries(Object.entries(attributes).filter(([key]) => key !== 'otherKey'));

      beforeEach(() => {
        pushPreselectConfig(['loyaltyTier']);
        PRESELECTION_CONFIG[0].targetPageIdentifierAttribute = 'pageGroup';
        (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'gold' };
      });

      afterEach(() => {
        (window as any).mParticle.forwarder._workspaceSearchInFlightPromise = null;
      });

      it('sends the call with the same identifier once a workspace search lands with a filter that keeps the key', async () => {
        const kit = (window as any).mParticle.forwarder;
        let finishSearch!: () => void;
        kit._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
          finishSearch = resolve;
        });
        const logPlacementDiagnosticSpy = vi.spyOn(forwarder().loggingService, 'logPlacementDiagnostic');
        const messages = () =>
          logPlacementDiagnosticSpy.mock.calls.map(([entry]) => (entry as { message: string }).message);

        firePreselectPageview({ pageGroup: 'group-a' });
        await waitForCondition(() => messages().some((message) => message.includes('preselect fired')));
        expect(selectPlacementsCalls).toHaveLength(0);

        const keepPageGroup = vi.fn(dropOtherKey);
        kit.filters.filterUserAttributes = keepPageGroup;
        finishSearch();
        await waitForCondition(() => selectPlacementsCalls.length > 0);

        // The value is read again under the filter in force when the call goes out, and that filter keeps it.
        expect(keepPageGroup).toHaveBeenCalled();
        expect(selectPlacementsCalls).toHaveLength(1);
        expect(selectPlacementsCalls[0].preselect).toBe(true);
        expect(selectPlacementsCalls[0].identifier).toBe('group-a');
        expect(messages()).not.toContainEqual(expect.stringMatching(/\[cause=filtered\]/));
        logPlacementDiagnosticSpy.mockRestore();
      });

      it('sends the call with the same identifier when the recreated launcher brings a filter that keeps the key', async () => {
        const kit = (window as any).mParticle.forwarder;
        const rokt = (window as any).mParticle.Rokt;
        const allowingFilters = rokt.filters;
        const createLauncher = vi.fn(() =>
          Promise.resolve({
            enablePreselection: true,
            selectPlacements: (options: any) => {
              selectPlacementsCalls.push(options);
            },
            hashAttributes: () => Promise.resolve({}),
            use: () => Promise.resolve(),
            terminate: () => Promise.resolve(),
          }),
        );
        (window as any).Rokt.createLauncher = createLauncher;
        kit._workspaceSearchInFlightPromise = null;
        kit.launcher.terminate = () => Promise.resolve();
        await kit.terminate();
        const keepPageGroup = vi.fn(dropOtherKey);
        rokt.filters = { ...allowingFilters, filterUserAttributes: keepPageGroup };
        const logPlacementDiagnosticSpy = vi.spyOn(forwarder().loggingService, 'logPlacementDiagnostic');
        const messages = () =>
          logPlacementDiagnosticSpy.mock.calls.map(([entry]) => (entry as { message: string }).message);

        try {
          firePreselectPageview({ pageGroup: 'group-a' });
          await waitForCondition(() => createLauncher.mock.calls.length > 0);
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(keepPageGroup).toHaveBeenCalled();
          expect(selectPlacementsCalls).toHaveLength(1);
          expect(selectPlacementsCalls[0].preselect).toBe(true);
          expect(selectPlacementsCalls[0].identifier).toBe('group-a');
          expect(messages()).not.toContainEqual(expect.stringMatching(/\[cause=filtered\]/));
        } finally {
          rokt.filters = allowingFilters;
          logPlacementDiagnosticSpy.mockRestore();
        }
      });
    });

    describe('when another entry matches the same target value', () => {
      const FIRING_TARGET_PAGE_IDENTIFIER = 'preselect-target-page-firing';
      const pushFiringEntry = () => {
        PRESELECTION_CONFIG.push({
          accountId: PRESELECT_ACCOUNT_ID,
          pathname: PRESELECT_PATHNAME,
          targetPageIdentifier: FIRING_TARGET_PAGE_IDENTIFIER,
          targetPageIdentifierAttribute: 'locationId',
          attributeKeys: ['memberTier', 'storeId'],
          preselectAttributeDefaults: { placementType: 'banner' },
        });
      };

      it("sends the firing entry's defaults and cache keys when another entry's attribute holds the same value", async () => {
        PRESELECTION_CONFIG.push({
          accountId: PRESELECT_ACCOUNT_ID,
          pathname: '/another-preselect-path',
          targetPageIdentifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          targetPageIdentifierAttribute: 'storeId',
          attributeKeys: ['loyaltyTier'],
          preselectAttributeDefaults: { placementType: 'overlay' },
        });
        pushFiringEntry();
        (window as any).mParticle.forwarder.userAttributes = {
          loyaltyTier: 'gold',
          memberTier: 'silver',
          storeId: 'store-1',
          locationId: 'store-1',
        };

        firePreselectPageview();
        await waitForCondition(() => selectPlacementsCalls.length > 0);

        expect(selectPlacementsCalls[0].preselect).toBe(true);
        expect(selectPlacementsCalls[0].identifier).toBe('store-1');
        expect(selectPlacementsCalls[0].attributes.placementType).toBe('banner');
        expect(selectPlacementsCalls[0].cacheMatchKeys).toEqual(['memberTier', 'storeId', 'placementType']);
        expect(selectPlacementsCalls[0]).not.toHaveProperty('preselectEntry');

        // The target page's own call matches both entries, so it goes to neither.
        await (window as any).mParticle.forwarder.selectPlacements({
          attributes: { storeId: 'store-1', locationId: 'store-1' },
          identifier: 'store-1',
        });

        expect(selectPlacementsCalls).toHaveLength(2);
        expect(selectPlacementsCalls[1]).not.toHaveProperty('cacheMatchKeys');
      });

      it("sends the firing entry's defaults and cache keys when its value equals another entry's fixed identifier", async () => {
        PRESELECTION_CONFIG.push({
          accountId: PRESELECT_ACCOUNT_ID,
          pathname: '/another-preselect-path',
          targetPageIdentifier: 'store-1',
          attributeKeys: ['loyaltyTier'],
          preselectAttributeDefaults: { placementType: 'overlay' },
        });
        pushFiringEntry();
        (window as any).mParticle.forwarder.userAttributes = {
          loyaltyTier: 'gold',
          memberTier: 'silver',
          storeId: 'store-9',
        };

        firePreselectPageview({ locationId: 'store-1' });
        await waitForCondition(() => selectPlacementsCalls.length > 0);

        expect(selectPlacementsCalls[0].identifier).toBe('store-1');
        expect(selectPlacementsCalls[0].attributes.placementType).toBe('banner');
        expect(selectPlacementsCalls[0].cacheMatchKeys).toEqual(['memberTier', 'storeId', 'placementType']);

        // A target page call carrying the same value matches both entries, so it goes to neither.
        await (window as any).mParticle.forwarder.selectPlacements({
          attributes: { locationId: 'store-1' },
          identifier: 'store-1',
        });

        expect(selectPlacementsCalls).toHaveLength(2);
        expect(selectPlacementsCalls[1]).not.toHaveProperty('cacheMatchKeys');

        // One carrying another value matches the fixed entry alone.
        await (window as any).mParticle.forwarder.selectPlacements({
          attributes: { locationId: 'store-2' },
          identifier: 'store-1',
        });

        expect(selectPlacementsCalls).toHaveLength(3);
        expect(selectPlacementsCalls[2].cacheMatchKeys).toEqual(['loyaltyTier', 'placementType']);
      });
    });

    it('tags only the speculative call with its trigger, never a later call', async () => {
      pushPreselectConfig(['loyaltyTier']);
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };

      firePreselectPageview();
      await waitForCondition(() => selectPlacementsCalls.length > 0);

      await (window as any).mParticle.forwarder.selectPlacements({
        attributes: {},
        identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
      });

      expect(selectPlacementsCalls[0].attributes['rokt.preselecttrigger']).toBe(`pageview|${PRESELECT_PATHNAME}`);
      expect(selectPlacementsCalls[1].attributes).not.toHaveProperty('rokt.preselecttrigger');
      expect(forwarder().userAttributes).not.toHaveProperty('rokt.preselecttrigger');
    });

    describe('arrival on the target page', () => {
      const arrivalLines = (spy: { mock: { calls: unknown[][] } }): string[] =>
        spy.mock.calls
          .map(([entry]) => entry as { message: string })
          .filter((entry) => entry.message.includes('reason=arrival_without_fire'))
          .map((entry) => entry.message);

      it('reports a target-page call in a tab that triggered but never fired', async () => {
        pushPreselectConfig(['loyaltyTier']);
        const logPlacementDiagnosticSpy = vi.spyOn(forwarder().loggingService, 'logPlacementDiagnostic');

        firePreselectPageview();
        expect(selectPlacementsCalls).toHaveLength(0);

        await (window as any).mParticle.forwarder.selectPlacements({
          attributes: {},
          identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
        });

        expect(selectPlacementsCalls).toHaveLength(1);
        expect(arrivalLines(logPlacementDiagnosticSpy)).toEqual([
          expect.stringContaining('[trigger_seen=true] [identity_seen_on_trigger_path=true] [has_identity=true]'),
        ]);
        logPlacementDiagnosticSpy.mockRestore();
      });

      it('reports nothing for a target-page call after the tab fired', async () => {
        pushPreselectConfig(['loyaltyTier']);
        forwarder().userAttributes = { loyaltyTier: 'from-user-attrs' };
        const logPlacementDiagnosticSpy = vi.spyOn(forwarder().loggingService, 'logPlacementDiagnostic');

        firePreselectPageview();
        await waitForCondition(() => selectPlacementsCalls.length > 0);
        await (window as any).mParticle.forwarder.selectPlacements({
          attributes: {},
          identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
        });

        expect(arrivalLines(logPlacementDiagnosticSpy)).toEqual([]);
        logPlacementDiagnosticSpy.mockRestore();
      });

      it('does not mark an arrival when the speculative call itself goes out', async () => {
        pushPreselectConfig(['loyaltyTier']);
        forwarder().userAttributes = { loyaltyTier: 'from-user-attrs' };

        firePreselectPageview();
        await waitForCondition(() => selectPlacementsCalls.length > 0);

        const stored = JSON.parse(window.sessionStorage.getItem('mp-rokt-kit') ?? '{}');
        const marker = stored[`preselectArrival:${PRESELECT_ACCOUNT_ID}:${PRESELECT_TARGET_PAGE_IDENTIFIER}`];
        expect(marker.firedAt).toEqual(expect.any(Number));
        expect(marker.arrivedAt).toBeUndefined();
      });

      it('keeps only timestamps in the tab marker', async () => {
        pushPreselectConfig(['loyaltyTier']);

        firePreselectPageview();
        await (window as any).mParticle.forwarder.selectPlacements({
          attributes: {},
          identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
        });

        const stored = JSON.parse(window.sessionStorage.getItem('mp-rokt-kit') ?? '{}');
        const marker = stored[`preselectArrival:${PRESELECT_ACCOUNT_ID}:${PRESELECT_TARGET_PAGE_IDENTIFIER}`];
        expect(Object.keys(marker).sort()).toEqual(['arrivedAt', 'identitySeenAt', 'triggeredAt']);
        expect(Object.values(marker).every((value) => typeof value === 'number')).toBe(true);
      });

      it.each([
        {
          label: 'at session end',
          end: () =>
            (window as any).mParticle.forwarder.process({
              EventName: 'Session End',
              EventCategory: EventType.Unknown,
              EventDataType: MessageType.SessionEnd,
              EventAttributes: {},
            }),
        },
        {
          label: 'on logout',
          end: () =>
            (window as any).mParticle.forwarder.onLogoutComplete({
              getAllUserAttributes: () => ({}),
              getMPID: () => '456',
            }),
        },
        {
          label: 'at a session end after targeting turns off',
          end: () => {
            (window as any).mParticle.Rokt.launcherOptions = { noTargeting: true };
            (window as any).mParticle.forwarder.process({
              EventName: 'Session End',
              EventCategory: EventType.Unknown,
              EventDataType: MessageType.SessionEnd,
              EventAttributes: {},
            });
          },
        },
      ])('clears the tab and device markers $label', ({ end }) => {
        pushPreselectConfig(['loyaltyTier']);
        firePreselectPageview();
        expect(window.sessionStorage.getItem('mp-rokt-kit') ?? '').toContain('preselectArrival');
        expect(window.localStorage.getItem('mp-rokt-kit') ?? '').toContain('preselectTriggerAnyTab');

        end();

        expect(window.sessionStorage.getItem('mp-rokt-kit') ?? '').not.toContain('preselectArrival');
        expect(window.localStorage.getItem('mp-rokt-kit') ?? '').not.toContain('preselectTriggerAnyTab');
      });

      it('says when another tab saw the trigger', async () => {
        pushPreselectConfig(['loyaltyTier']);
        const logPlacementDiagnosticSpy = vi.spyOn(forwarder().loggingService, 'logPlacementDiagnostic');

        firePreselectPageview();
        // A new tab starts with empty sessionStorage but shares localStorage.
        window.sessionStorage.clear();
        await (window as any).mParticle.forwarder.selectPlacements({
          attributes: {},
          identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
        });

        expect(arrivalLines(logPlacementDiagnosticSpy)).toEqual([
          expect.stringContaining('[trigger_seen=false]'),
        ]);
        expect(arrivalLines(logPlacementDiagnosticSpy)[0]).toContain('[trigger_seen_any_tab=true]');
        logPlacementDiagnosticSpy.mockRestore();
      });

      const blockLocalStorage = () =>
        vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
          throw new Error('blocked');
        });

      // Each case fires the trigger and keeps this tab's marker but leaves no usable device marker,
      // then returns what undoes any storage block it set up.
      it.each([
        {
          label: 'expired',
          trigger: () => {
            firePreselectPageview();
            writeNamespacedField(
              STORAGE_NAMESPACE_KEY,
              `preselectTriggerAnyTab:${PRESELECT_ACCOUNT_ID}:${PRESELECT_TARGET_PAGE_IDENTIFIER}`,
              { triggeredAt: Date.now() - ANY_TAB_TRIGGER_TTL_MS },
            );
            return () => undefined;
          },
        },
        {
          label: 'cleared by another tab',
          trigger: () => {
            firePreselectPageview();
            window.localStorage.removeItem(STORAGE_NAMESPACE_KEY);
            return () => undefined;
          },
        },
        {
          label: 'never saved',
          trigger: () => {
            const setItem = Storage.prototype.setItem;
            const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
              this: Storage,
              key: string,
              value: string,
            ) {
              if (this === window.localStorage) {
                throw new DOMException('quota', 'QuotaExceededError');
              }
              setItem.call(this, key, value);
            });
            try {
              firePreselectPageview();
            } finally {
              setItemSpy.mockRestore();
            }
            return () => undefined;
          },
        },
        {
          label: 'unreadable',
          trigger: () => {
            firePreselectPageview();
            const localStorageSpy = blockLocalStorage();
            return () => localStorageSpy.mockRestore();
          },
        },
      ])("counts this tab's trigger as any tab's when the device marker is $label", async ({ trigger }) => {
        pushPreselectConfig(['loyaltyTier']);
        const logPlacementDiagnosticSpy = vi.spyOn(forwarder().loggingService, 'logPlacementDiagnostic');

        const restoreStorage = trigger();
        try {
          await (window as any).mParticle.forwarder.selectPlacements({
            attributes: {},
            identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          });
        } finally {
          restoreStorage();
        }

        expect(arrivalLines(logPlacementDiagnosticSpy)).toEqual([expect.stringContaining('[trigger_seen=true]')]);
        expect(arrivalLines(logPlacementDiagnosticSpy)[0]).toContain('[trigger_seen_any_tab=true]');
        logPlacementDiagnosticSpy.mockRestore();
      });

      it('still reports the any-tab flag, as false, when the device marker cannot be read', async () => {
        pushPreselectConfig(['loyaltyTier']);
        const logPlacementDiagnosticSpy = vi.spyOn(forwarder().loggingService, 'logPlacementDiagnostic');

        firePreselectPageview();
        window.sessionStorage.clear();
        const blocked = blockLocalStorage();
        try {
          await (window as any).mParticle.forwarder.selectPlacements({
            attributes: {},
            identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          });
        } finally {
          blocked.mockRestore();
        }

        expect(arrivalLines(logPlacementDiagnosticSpy)).toEqual([expect.stringContaining('[trigger_seen=false]')]);
        expect(arrivalLines(logPlacementDiagnosticSpy)[0]).toContain('[trigger_seen_any_tab=false]');
        logPlacementDiagnosticSpy.mockRestore();
      });

      it('reports nothing and stores nothing for a session outside the rollout', async () => {
        pushPreselectConfig(['loyaltyTier']);
        forwarder().launcher!.enablePreselection = false;
        const logPlacementDiagnosticSpy = vi.spyOn(forwarder().loggingService, 'logPlacementDiagnostic');

        firePreselectPageview();
        await (window as any).mParticle.forwarder.selectPlacements({
          attributes: {},
          identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
        });

        expect(arrivalLines(logPlacementDiagnosticSpy)).toEqual([]);
        expect(window.sessionStorage.getItem('mp-rokt-kit') ?? '').not.toContain('preselectArrival');
        logPlacementDiagnosticSpy.mockRestore();
      });
    });

    describe('a configured attribute default', () => {
      const defaults = { showPlacement: 'rokt', experimentArm: 'treatment' };

      beforeEach(() => {
        pushPreselectConfig(
          ['loyaltyTier', 'showPlacement', 'experimentArm'],
          ['showPlacement', 'experimentArm'],
          defaults,
        );
        (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'gold', showPlacement: 'true' };
      });

      it('keeps the shopper value, fills the unset key, and keeps both keys in cacheMatchKeys', async () => {
        firePreselectPageview();
        await waitForCondition(() => selectPlacementsCalls.length > 0);

        expect(selectPlacementsCalls[0].attributes.showPlacement).toBe('true');
        expect(selectPlacementsCalls[0].attributes.experimentArm).toBe('treatment');
        expect(selectPlacementsCalls[0].cacheMatchKeys).toEqual(['loyaltyTier', 'showPlacement', 'experimentArm']);
      });

      it('is not written back to the stored user attributes', async () => {
        firePreselectPageview();
        await waitForCondition(() => selectPlacementsCalls.length > 0);

        expect(forwarder().userAttributes.showPlacement).toBe('true');
        expect(forwarder().userAttributes).not.toHaveProperty('experimentArm');
      });

      it('leaves the partner value on an ordinary selectPlacements call for the same identifier', async () => {
        await (window as any).mParticle.forwarder.selectPlacements({
          attributes: { showPlacement: 'banner' },
          identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
        });

        expect(selectPlacementsCalls[0].attributes.showPlacement).toBe('banner');
        expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('experimentArm');
      });

      it('still fires when the defaulted keys have not been set on the trigger page', async () => {
        (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'gold' };

        firePreselectPageview();
        await waitForCondition(() => selectPlacementsCalls.length > 0);

        expect(selectPlacementsCalls[0].attributes.showPlacement).toBe('rokt');
      });

      it('counts a stored key in another casing as the shopper value, without sending both', async () => {
        (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'gold', showplacement: 'true' };

        firePreselectPageview();
        await waitForCondition(() => selectPlacementsCalls.length > 0);

        expect(selectPlacementsCalls[0].attributes.showplacement).toBe('true');
        expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('showPlacement');
      });

      it('is not applied when preselection is not enabled on the launcher', async () => {
        (window as any).mParticle.forwarder.launcher.enablePreselection = false;

        await (window as any).mParticle.forwarder.selectPlacements({
          attributes: {},
          identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          preselect: true,
        });

        expect(selectPlacementsCalls[0].attributes.showPlacement).toBe('true');
        expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('experimentArm');
      });

      it('drops a defaulted key the workspace filters out of the forwarder', async () => {
        (window as any).mParticle.forwarder.filters.filterUserAttributes = (attributes: Record<string, unknown>) => {
          const kept = { ...attributes };
          delete kept.experimentArm;
          return kept;
        };

        await (window as any).mParticle.forwarder.selectPlacements({
          attributes: {},
          identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          preselect: true,
        });

        expect(selectPlacementsCalls[0].attributes.showPlacement).toBe('true');
        expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('experimentArm');
      });
    });

    describe('a default that carries the last arrival', () => {
      const LISTED = ['visa', 'amex', 'store card', 'jcb'];
      const STORED = () => window.localStorage.getItem('mp-rokt-kit') ?? '';
      const preselectCall = () => selectPlacementsCalls.find((options) => options.preselect === true);
      const arrive = (paymenttype?: string) =>
        (window as any).mParticle.forwarder.selectPlacements({
          attributes: paymenttype === undefined ? {} : { paymenttype },
          identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
        });
      const firedPaymentType = async (eventAttributes: Record<string, unknown> = {}) => {
        firePreselectPageview(eventAttributes);
        await waitForCondition(() => preselectCall() !== undefined);
        return preselectCall().attributes.paymenttype;
      };
      // A pick counts only after the arrival and never ahead of the clock, so both read a set clock that moves a
      // second between them.
      const withPickAfterArrival = async (
        arrival: string,
        family: Parameters<typeof recordPreselectPaymentPick>[2],
        check: () => Promise<void>,
      ) => {
        let now = Date.now();
        const clock = vi.spyOn(Date, 'now').mockImplementation(() => now);
        try {
          await arrive(arrival);
          now += 1000;
          recordPreselectPaymentPick(PRESELECT_ACCOUNT_ID, PRESELECT_TARGET_PAGE_IDENTIFIER, family, now);
          await check();
        } finally {
          clock.mockRestore();
        }
      };

      beforeEach(() => {
        PRESELECTION_CONFIG.push({
          accountId: PRESELECT_ACCOUNT_ID,
          pathname: PRESELECT_PATHNAME,
          targetPageIdentifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          attributeKeys: ['loyaltyTier', 'paymenttype'],
          preselectAttributeDefaults: { paymenttype: { value: 'visa', byLastArrival: LISTED } },
        });
        forwarder().userAttributes = { loyaltyTier: 'gold' };
      });

      it('sends what the target page last sent for this user in place of the plain value, as a default', async () => {
        await arrive('store card');

        expect(await firedPaymentType()).toBe('store card');
        expect(preselectCall().attributes['rokt.preselectdefaulted']).toBe('paymenttype');
      });

      it('sends the plain value when the target page last sent a value the default does not list', async () => {
        await arrive('amex');
        await arrive('gift card');

        expect(await firedPaymentType()).toBe('visa');
      });

      it('fills nothing on a later target-page call without the value, and forgets the carried one', async () => {
        await arrive('amex');
        await arrive();

        const targetPageCalls = selectPlacementsCalls.filter((options) => options.preselect !== true);
        expect(targetPageCalls).toHaveLength(2);
        expect(targetPageCalls[1].attributes).not.toHaveProperty('paymenttype');
        expect(STORED()).not.toContain('preselectLastArrival');
        expect(await firedPaymentType()).toBe('visa');
      });

      it('gives way to a payment pick of another family without byPaymentPick', async () => {
        await withPickAfterArrival('amex', 'paypal', async () => {
          expect(await firedPaymentType()).toBe('visa');
        });
      });

      it('keeps the carried value over a payment pick of its own family without byPaymentPick', async () => {
        await withPickAfterArrival('amex', 'card', async () => {
          expect(await firedPaymentType()).toBe('amex');
        });
      });

      it('keeps a carried value of no known family over a payment pick without byPaymentPick', async () => {
        await withPickAfterArrival('jcb', 'card', async () => {
          expect(await firedPaymentType()).toBe('jcb');
        });
      });

      it("keeps the trigger's own value over the carried one", async () => {
        await arrive('amex');

        expect(await firedPaymentType({ paymenttype: 'paypal' })).toBe('paypal');
      });

      it('carries nothing to another user', async () => {
        await arrive('amex');
        (window as any).mParticle.forwarder.filters.filteredUser.getMPID = () => '456';

        expect(await firedPaymentType()).toBe('visa');
      });

      it('keeps the value off the saved attributes, and only a hash of it on the device', async () => {
        await arrive('store card');

        expect(forwarder().userAttributes).not.toHaveProperty('paymenttype');
        expect(STORED()).toContain('preselectLastArrival');
        expect(STORED()).not.toContain('store card');
      });

      it('records nothing from a speculative call', async () => {
        await firedPaymentType({ paymenttype: 'amex' });

        expect(STORED()).not.toContain('preselectLastArrival');
      });

      it('records nothing for a session outside the rollout', async () => {
        forwarder().launcher!.enablePreselection = false;
        await arrive('amex');

        expect(STORED()).not.toContain('preselectLastArrival');
      });

      it('forgets the value after an order outside the rollout', async () => {
        await arrive('amex');
        expect(STORED()).toContain('preselectLastArrival');
        forwarder().launcher!.enablePreselection = false;
        await arrive('visa');
        forwarder().launcher!.enablePreselection = true;

        expect(STORED()).not.toContain('preselectLastArrival');
        expect(await firedPaymentType()).toBe('visa');
      });

      it('forgets the value after an order the kit may not record', async () => {
        await arrive('amex');
        expect(STORED()).toContain('preselectLastArrival');
        const privacy = vi.spyOn(forwarder() as any, 'isPreselectionPrivacyAllowed').mockReturnValue(false);
        await arrive('visa');
        privacy.mockRestore();

        expect(STORED()).not.toContain('preselectLastArrival');
      });

      it('forgets the value at logout', async () => {
        await arrive('amex');
        expect(STORED()).toContain('preselectLastArrival');
        forwarder().onLogout();

        expect(STORED()).not.toContain('preselectLastArrival');
      });

      it('forgets the value at opt-out', async () => {
        await arrive('amex');
        expect(STORED()).toContain('preselectLastArrival');
        forwarder().setOptOut(true);
        try {
          expect(STORED()).not.toContain('preselectLastArrival');
        } finally {
          forwarder().setOptOut(false);
        }
      });

      it('forgets the value when a later target-page call comes after its carry list is removed', async () => {
        await arrive('amex');
        expect(STORED()).toContain('preselectLastArrival');
        const entry = PRESELECTION_CONFIG[PRESELECTION_CONFIG.length - 1];
        entry.preselectAttributeDefaults = { paymenttype: { value: 'visa' } };
        await arrive('visa');

        expect(STORED()).not.toContain('preselectLastArrival');
      });

      it('forgets the value when consent is revoked', async () => {
        await arrive('amex');
        expect(STORED()).toContain('preselectLastArrival');
        (window as any).mParticle.forwarder.onConsentRevoked();

        expect(STORED()).not.toContain('preselectLastArrival');
      });
    });

    it('keeps a defaulted key in cacheMatchKeys even when attributeKeys does not list it', async () => {
      pushPreselectConfig(['loyaltyTier'], undefined, { showPlacement: 'rokt' });
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'gold' };

      firePreselectPageview();
      await waitForCondition(() => selectPlacementsCalls.length > 0);

      expect(selectPlacementsCalls[0].cacheMatchKeys).toEqual(['loyaltyTier', 'showPlacement']);
    });

    describe('a default', () => {
      const firedAttributes = async (eventAttributes: Record<string, unknown> = {}) => {
        firePreselectPageview(eventAttributes);
        await waitForCondition(() => selectPlacementsCalls.length > 0);
        return selectPlacementsCalls[0].attributes;
      };

      it('fills a key the shopper has no value for, and keeps it in cacheMatchKeys', async () => {
        pushPreselectConfig(['loyaltyTier', 'isCardholder'], ['isCardholder'], { isCardholder: 'false' });
        forwarder().userAttributes = { loyaltyTier: 'gold' };

        expect((await firedAttributes()).isCardholder).toBe('false');
        expect(selectPlacementsCalls[0].cacheMatchKeys).toEqual(['loyaltyTier', 'isCardholder']);
      });

      it("gives way to the shopper's saved value", async () => {
        pushPreselectConfig(['loyaltyTier', 'isCardholder'], ['isCardholder'], { isCardholder: 'false' });
        forwarder().userAttributes = { loyaltyTier: 'gold', isCardholder: 'true' };

        expect((await firedAttributes()).isCardholder).toBe('true');
      });

      it("gives way to the trigger page's own value", async () => {
        pushPreselectConfig(['loyaltyTier', 'isCardholder'], ['isCardholder'], { isCardholder: 'false' });
        forwarder().userAttributes = { loyaltyTier: 'gold' };

        expect((await firedAttributes({ isCardholder: 'true' })).isCardholder).toBe('true');
      });

      it('lets a required key fire without a value of its own', async () => {
        pushPreselectConfig(['loyaltyTier', 'isCardholder'], undefined, { isCardholder: 'false' });
        forwarder().userAttributes = { loyaltyTier: 'gold' };

        expect((await firedAttributes()).isCardholder).toBe('false');
      });

      it('is never kept as the shopper\'s own value for a later call', async () => {
        pushPreselectConfig(['loyaltyTier', 'isCardholder'], ['isCardholder'], { isCardholder: 'false' });
        forwarder().userAttributes = { loyaltyTier: 'gold' };

        expect((await firedAttributes()).isCardholder).toBe('false');
        expect(forwarder().userAttributes).not.toHaveProperty('isCardholder');

        await (window as any).mParticle.forwarder.selectPlacements({
          attributes: {},
          identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
        });
        expect(selectPlacementsCalls[1].attributes).not.toHaveProperty('isCardholder');
      });

      it('fills a key whose saved value is empty, in another casing, without sending both', async () => {
        pushPreselectConfig(['loyaltyTier', 'isCardholder'], ['isCardholder'], { isCardholder: 'false' });
        forwarder().userAttributes = { loyaltyTier: 'gold', iscardholder: '' };

        const attributes = await firedAttributes();
        expect(attributes.isCardholder).toBe('false');
        expect(attributes).not.toHaveProperty('iscardholder');
      });

      it('never replaces an identity the call carries, even on an undeclared key', async () => {
        pushPreselectConfig(['email'], ['email'], { email: 'default@example.test' });

        expect((await firedAttributes()).email).toBe('test@example.com');
      });

      it('fires again when a saved value in another casing changes, and not when nothing it sends does', async () => {
        pushPreselectConfig(['loyaltyTier', 'isCardholder'], ['isCardholder'], { isCardholder: 'false' });
        forwarder().userAttributes = { loyaltyTier: 'gold', iscardholder: 'true' };

        expect((await firedAttributes()).iscardholder).toBe('true');

        forwarder().userAttributes = { loyaltyTier: 'gold', iscardholder: 'true' };
        firePreselectPageview();
        await new Promise((resolve) => setTimeout(resolve, 50));
        expect(selectPlacementsCalls).toHaveLength(1);

        forwarder().userAttributes = { loyaltyTier: 'gold', iscardholder: 'false' };
        firePreselectPageview();
        await waitForCondition(() => selectPlacementsCalls.length > 1);
        expect(selectPlacementsCalls[1].attributes.iscardholder).toBe('false');
        expect(selectPlacementsCalls[1].attributes).not.toHaveProperty('isCardholder');
      });

      it('fires again when an identity standing in for a defaulted key changes', async () => {
        pushPreselectConfig(['loyaltyTier', 'customerid'], ['customerid'], { customerid: 'guest' });
        forwarder().userAttributes = { loyaltyTier: 'gold' };
        const filters = (window as any).mParticle.forwarder.filters;
        const withCustomer = (customerid: string) => ({
          ...filters.filteredUser,
          getUserIdentities: () => ({ userIdentities: { email: 'test@example.com', customerid } }),
        });
        filters.filteredUser = withCustomer('customer-1');

        expect((await firedAttributes()).customerid).toBe('customer-1');

        filters.filteredUser = withCustomer('customer-2');
        firePreselectPageview();
        await waitForCondition(() => selectPlacementsCalls.length > 1);
        expect(selectPlacementsCalls[1].attributes.customerid).toBe('customer-2');
      });

      it('fills each key on its own', async () => {
        pushPreselectConfig(['loyaltyTier', 'isCardholder', 'bmsm'], ['isCardholder', 'bmsm'], {
          isCardholder: 'false',
          bmsm: 'false',
        });
        forwarder().userAttributes = { loyaltyTier: 'gold', isCardholder: 'true' };

        const attributes = await firedAttributes();
        expect(attributes.isCardholder).toBe('true');
        expect(attributes.bmsm).toBe('false');
      });
    });

    it('never lets a default replace a key the kit sets itself', async () => {
      pushPreselectConfig(['loyaltyTier'], undefined, { mpid: 'overridden' });
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'gold' };

      firePreselectPageview();
      await waitForCondition(() => selectPlacementsCalls.length > 0);

      expect(selectPlacementsCalls[0].attributes.mpid).toBe('123');
    });

    describe('a configured attribute default', () => {
      const pushDefaultsConfig = (entry: Partial<PreselectionConfigEntry> = {}) => {
        PRESELECTION_CONFIG.push({
          accountId: PRESELECT_ACCOUNT_ID,
          pathname: PRESELECT_PATHNAME,
          targetPageIdentifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          attributeKeys: ['loyaltyTier', 'placementType'],
          preselectAttributeDefaults: { placementType: 'overlay' },
          ...entry,
        });
      };

      beforeEach(() => {
        (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'gold' };
      });

      afterEach(() => {
        vi.restoreAllMocks();
      });

      it('fills a key the trigger page left empty and keeps it in cacheMatchKeys', async () => {
        pushDefaultsConfig();

        firePreselectPageview();
        await waitForCondition(() => selectPlacementsCalls.length > 0);

        expect(selectPlacementsCalls[0].attributes.placementType).toBe('overlay');
        expect(selectPlacementsCalls[0].cacheMatchKeys).toEqual(['loyaltyTier', 'placementType']);
      });

      it('never writes the defaulted value to the stored user attributes or a later ordinary call', async () => {
        pushDefaultsConfig();

        firePreselectPageview();
        await waitForCondition(() => selectPlacementsCalls.length > 0);
        await (window as any).mParticle.forwarder.selectPlacements({
          attributes: {},
          identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
        });

        expect(forwarder().userAttributes).not.toHaveProperty('placementType');
        expect(selectPlacementsCalls[1].attributes).not.toHaveProperty('placementType');
      });

      it("never replaces the trigger page's own value", async () => {
        pushDefaultsConfig();

        firePreselectPageview({ placementType: 'embed' });
        await waitForCondition(() => selectPlacementsCalls.length > 0);

        expect(selectPlacementsCalls[0].attributes.placementType).toBe('embed');
      });

      describe('mapped from a value on the page', () => {
        const win = window as unknown as Record<string, unknown>;
        const pushPageDefault = () =>
          pushDefaultsConfig({
            preselectAttributeDefaults: {
              placementType: {
                value: 'overlay',
                byPageValue: { path: 'siteData.visitor.status', values: { guest: 'guest' } },
              },
            },
          });

        afterEach(() => {
          delete win.siteData;
        });

        it('sends the mapped value, read from the page after the kit loaded, as a default', async () => {
          pushPageDefault();
          win.siteData = { visitor: { status: 'Guest' } };

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes.placementType).toBe('guest');
          expect(selectPlacementsCalls[0].attributes['rokt.preselectdefaulted']).toBe('placementType');
          expect(JSON.stringify(selectPlacementsCalls[0])).not.toContain('Guest');
        });

        it.each([
          ['an unmapped page value', { visitor: { status: 'shopper@example.com' } }, 'shopper@example.com'],
          ['no page value', undefined, 'siteData'],
        ])('sends the plain value for %s, and nothing from the page', async (_label, siteData, pageText) => {
          pushPageDefault();
          if (siteData) win.siteData = siteData;

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes.placementType).toBe('overlay');
          expect(JSON.stringify(selectPlacementsCalls[0])).not.toContain(pageText);
        });

        it("never replaces the trigger page's own value with the page's mapped one", async () => {
          pushPageDefault();
          win.siteData = { visitor: { status: 'guest' } };

          firePreselectPageview({ placementType: 'embed' });
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes.placementType).toBe('embed');
          expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('rokt.preselectdefaulted');
        });

        it('reads the page when a held call goes out, not when it was held', async () => {
          vi.useFakeTimers();
          try {
            pushDefaultsConfig({
              dispatchDelayMs: 1000,
              preselectAttributeDefaults: {
                placementType: {
                  value: 'overlay',
                  byPageValue: { path: 'siteData.visitor.status', values: { guest: 'guest' } },
                },
              },
            });
            win.siteData = { visitor: { status: 'Registered' } };

            firePreselectPageview();
            win.siteData = { visitor: { status: 'Guest' } };
            expect(selectPlacementsCalls).toHaveLength(0);
            await vi.advanceTimersByTimeAsync(1000);

            expect(selectPlacementsCalls).toHaveLength(1);
            expect(selectPlacementsCalls[0].attributes.placementType).toBe('guest');
            expect(selectPlacementsCalls[0].attributes['rokt.preselectdefaulted']).toBe('placementType');
          } finally {
            vi.useRealTimers();
          }
        });

        it("never replaces a saved value with the page's mapped one", async () => {
          pushPageDefault();
          win.siteData = { visitor: { status: 'guest' } };
          (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'gold', placementType: 'embed' };

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes.placementType).toBe('embed');
          expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('rokt.preselectdefaulted');
        });

        it("never replaces an identity the call carries with the page's mapped one", async () => {
          pushDefaultsConfig({
            attributeKeys: ['loyaltyTier', 'customerid'],
            optionalAttributeKeys: ['customerid'],
            preselectAttributeDefaults: {
              customerid: {
                value: 'guess',
                byPageValue: { path: 'siteData.visitor.id', values: { guest: 'page-guess' } },
              },
            },
          });
          win.siteData = { visitor: { id: 'guest' } };
          (window as any).mParticle.forwarder.filters.filteredUser.getUserIdentities = () => ({
            userIdentities: { email: 'test@example.com', customerid: 'c-1' },
          });

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes.customerid).toBe('c-1');
          expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('rokt.preselectdefaulted');
        });
      });

      describe('mapped from an element attribute on the page', () => {
        const pushAttributeDefault = () =>
          pushDefaultsConfig({
            preselectAttributeDefaults: {
              placementType: {
                value: 'overlay',
                byPageAttribute: { selector: '#site-theme', attribute: 'data-theme', values: { gray: 'gray' } },
              },
            },
          });
        const addThemeElement = (theme: string) => {
          const element = document.createElement('div');
          element.id = 'site-theme';
          element.setAttribute('data-theme', theme);
          document.body.appendChild(element);
        };

        afterEach(() => {
          const element = document.getElementById('site-theme');
          if (element) element.remove();
        });

        it("sends the mapped value of the element's attribute as a default", async () => {
          pushAttributeDefault();
          addThemeElement('Gray');

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes.placementType).toBe('gray');
          expect(selectPlacementsCalls[0].attributes['rokt.preselectdefaulted']).toBe('placementType');
          expect(JSON.stringify(selectPlacementsCalls[0])).not.toContain('Gray');
        });

        it('sends the plain value for an unmapped attribute value, and nothing from the page', async () => {
          pushAttributeDefault();
          addThemeElement('shopper@example.com');

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes.placementType).toBe('overlay');
          expect(JSON.stringify(selectPlacementsCalls[0])).not.toContain('shopper@example.com');
        });
      });

      it('holds on a required key the trigger event sets in another casing, even with skipRemembered', async () => {
        pushDefaultsConfig({
          preselectAttributeDefaults: { placementType: { value: 'overlay', skipRemembered: true } },
        });

        firePreselectPageview({ placementtype: 'embed' });
        await new Promise((resolve) => setTimeout(resolve, 50));

        expect(selectPlacementsCalls).toHaveLength(0);
      });

      it('sends an optional key the trigger event sets in another casing, never the default over it', async () => {
        pushDefaultsConfig({
          optionalAttributeKeys: ['placementType'],
          preselectAttributeDefaults: { placementType: { value: 'overlay', skipRemembered: true } },
        });

        firePreselectPageview({ placementtype: 'embed' });
        await waitForCondition(() => selectPlacementsCalls.length > 0);

        expect(selectPlacementsCalls[0].attributes.placementtype).toBe('embed');
        expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('placementType');
      });

      it('sends the latest trigger event value in another casing, not one an earlier event left saved', async () => {
        pushDefaultsConfig({ optionalAttributeKeys: ['placementType'] });

        firePreselectPageview({ placementtype: 'embed' });
        await waitForCondition(() => selectPlacementsCalls.length > 0);
        firePreselectPageview({ placementtype: 'inline' });
        await waitForCondition(() => selectPlacementsCalls.length > 1);

        expect(selectPlacementsCalls[1].attributes.placementtype).toBe('inline');
        expect(selectPlacementsCalls[1].attributes).not.toHaveProperty('placementType');
      });

      it('keeps a saved value unless the default skips remembered values', async () => {
        pushDefaultsConfig();
        (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'gold', placementType: 'embed' };

        firePreselectPageview();
        await waitForCondition(() => selectPlacementsCalls.length > 0);

        expect(selectPlacementsCalls[0].attributes.placementType).toBe('embed');
      });

      it('replaces a saved value on the speculative call only, with skipRemembered', async () => {
        pushDefaultsConfig({
          preselectAttributeDefaults: { placementType: { value: 'overlay', skipRemembered: true } },
        });
        (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'gold', placementType: 'embed' };

        firePreselectPageview();
        await waitForCondition(() => selectPlacementsCalls.length > 0);

        expect(selectPlacementsCalls[0].attributes.placementType).toBe('overlay');
        expect(forwarder().userAttributes.placementType).toBe('embed');
      });

      it('holds on a required key saved in another casing, as it would with no default', async () => {
        pushDefaultsConfig();
        (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'gold', placementtype: 'embed' };

        firePreselectPageview();
        await new Promise((resolve) => setTimeout(resolve, 50));

        expect(selectPlacementsCalls).toHaveLength(0);
      });

      it('keeps an optional key saved in another casing, on the speculative call and the next ordinary one', async () => {
        pushDefaultsConfig({ optionalAttributeKeys: ['placementType'] });
        (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'gold', placementtype: 'embed' };

        firePreselectPageview();
        await waitForCondition(() => selectPlacementsCalls.length > 0);
        await (window as any).mParticle.forwarder.selectPlacements({
          attributes: {},
          identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
        });

        expect(selectPlacementsCalls).toHaveLength(2);
        for (const call of selectPlacementsCalls) {
          expect(call.attributes.placementtype).toBe('embed');
          expect(call.attributes).not.toHaveProperty('placementType');
        }
      });

      it('replaces a value saved in another casing on the speculative call only, with skipRemembered', async () => {
        pushDefaultsConfig({
          preselectAttributeDefaults: { placementType: { value: 'overlay', skipRemembered: true } },
        });
        (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'gold', placementtype: 'embed' };

        firePreselectPageview();
        await waitForCondition(() => selectPlacementsCalls.length > 0);
        await (window as any).mParticle.forwarder.selectPlacements({
          attributes: {},
          identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
        });

        expect(selectPlacementsCalls[0].attributes.placementType).toBe('overlay');
        expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('placementtype');
        expect(selectPlacementsCalls[1].attributes.placementtype).toBe('embed');
        expect(selectPlacementsCalls[1].attributes).not.toHaveProperty('placementType');
      });

      it('fires again when a session attribute changes the value the call sends over a default', async () => {
        pushDefaultsConfig();
        const original = (window as any).mParticle.Rokt.getLocalSessionAttributes;
        let sessionValue = 'embed';
        (window as any).mParticle.Rokt.getLocalSessionAttributes = () => ({ placementType: sessionValue });
        try {
          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);
          sessionValue = 'inline';
          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 1);
        } finally {
          (window as any).mParticle.Rokt.getLocalSessionAttributes = original;
        }

        expect(selectPlacementsCalls.map((call) => call.attributes.placementType)).toEqual(['embed', 'inline']);
      });

      it('fires again when a session attribute changes the value the call sends for another entry key', async () => {
        pushDefaultsConfig();
        const original = (window as any).mParticle.Rokt.getLocalSessionAttributes;
        let sessionValue = 'silver';
        (window as any).mParticle.Rokt.getLocalSessionAttributes = () => ({ loyaltyTier: sessionValue });
        try {
          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);
          sessionValue = 'platinum';
          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 1);
        } finally {
          (window as any).mParticle.Rokt.getLocalSessionAttributes = original;
        }

        expect(selectPlacementsCalls.map((call) => call.attributes.loyaltyTier)).toEqual(['silver', 'platinum']);
      });

      it('sends nothing more when the page changes a defaulted key a session attribute holds', async () => {
        pushDefaultsConfig();
        const original = (window as any).mParticle.Rokt.getLocalSessionAttributes;
        (window as any).mParticle.Rokt.getLocalSessionAttributes = () => ({ placementType: 'embed' });
        try {
          firePreselectPageview({ placementType: 'overlay' });
          await waitForCondition(() => selectPlacementsCalls.length > 0);
          firePreselectPageview({ placementType: 'inline' });
          await new Promise((resolve) => setTimeout(resolve, 50));
        } finally {
          (window as any).mParticle.Rokt.getLocalSessionAttributes = original;
        }

        expect(selectPlacementsCalls).toHaveLength(1);
        expect(selectPlacementsCalls[0].attributes.placementType).toBe('embed');
      });

      it('sends nothing more when the page changes an other-cased defaulted key a session attribute holds', async () => {
        pushDefaultsConfig({
          optionalAttributeKeys: ['placementType'],
          preselectAttributeDefaults: { placementType: { value: 'overlay', skipRemembered: true } },
        });
        const original = (window as any).mParticle.Rokt.getLocalSessionAttributes;
        (window as any).mParticle.Rokt.getLocalSessionAttributes = () => ({ placementtype: 'embed' });
        try {
          firePreselectPageview({ placementtype: 'overlay' });
          await waitForCondition(() => selectPlacementsCalls.length > 0);
          firePreselectPageview({ placementtype: 'inline' });
          await new Promise((resolve) => setTimeout(resolve, 50));
        } finally {
          (window as any).mParticle.Rokt.getLocalSessionAttributes = original;
        }

        expect(selectPlacementsCalls).toHaveLength(1);
        expect(selectPlacementsCalls[0].attributes.placementtype).toBe('embed');
      });

      it('fires again when the page later sets the defaulted key to another value', async () => {
        pushDefaultsConfig();

        firePreselectPageview();
        await waitForCondition(() => selectPlacementsCalls.length > 0);
        firePreselectPageview({ placementType: 'embed' });
        await waitForCondition(() => selectPlacementsCalls.length > 1);

        expect(selectPlacementsCalls[1].attributes.placementType).toBe('embed');
      });

      it('picks the value for this device and host', async () => {
        vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0 Safari/537.36',
        );
        pushDefaultsConfig({
          attributeKeys: ['loyaltyTier', 'placementType', 'experience'],
          preselectAttributeDefaults: {
            placementType: { value: 'overlay', byClientType: { DesktopWeb: 'embed' } },
            experience: { value: 'standard', byHostname: { [window.location.hostname]: 'alternate' } },
          },
        });

        firePreselectPageview();
        await waitForCondition(() => selectPlacementsCalls.length > 0);

        expect(selectPlacementsCalls[0].attributes.placementType).toBe('embed');
        expect(selectPlacementsCalls[0].attributes.experience).toBe('alternate');
      });

      it('never replaces an identity the call carries', async () => {
        pushDefaultsConfig({
          attributeKeys: ['loyaltyTier', 'customerid'],
          optionalAttributeKeys: ['customerid'],
          preselectAttributeDefaults: { customerid: 'guess' },
        });
        (window as any).mParticle.forwarder.filters.filteredUser.getUserIdentities = () => ({
          userIdentities: { email: 'test@example.com', customerid: 'c-1' },
        });

        firePreselectPageview();
        await waitForCondition(() => selectPlacementsCalls.length > 0);

        expect(selectPlacementsCalls[0].attributes.customerid).toBe('c-1');
      });

      it('drops a defaulted key the workspace filters out of the forwarder, and does not report it', async () => {
        pushDefaultsConfig({ optionalAttributeKeys: ['placementType'] });
        (window as any).mParticle.forwarder.filters.filterUserAttributes = (attributes: Record<string, unknown>) => {
          const kept = { ...attributes };
          delete kept.placementType;
          return kept;
        };
        const logPlacementDiagnosticSpy = vi.spyOn(forwarder().loggingService, 'logPlacementDiagnostic');

        firePreselectPageview();
        await waitForCondition(() => selectPlacementsCalls.length > 0);

        expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('placementType');
        expect(logPlacementDiagnosticSpy).toHaveBeenCalledWith(expect.objectContaining({ code: 'PRESELECT_FIRED' }));
        expect(logPlacementDiagnosticSpy).not.toHaveBeenCalledWith(
          expect.objectContaining({ message: expect.stringContaining('defaulted_keys') }),
        );
      });

      it('reports a default the outgoing call carries', async () => {
        pushDefaultsConfig();
        const logPlacementDiagnosticSpy = vi.spyOn(forwarder().loggingService, 'logPlacementDiagnostic');

        firePreselectPageview();
        await waitForCondition(() => selectPlacementsCalls.length > 0);

        expect(logPlacementDiagnosticSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            code: 'PRESELECT_FIRED',
            message: expect.stringContaining('[defaulted_keys=placementType]'),
          }),
        );
      });

      it('is not applied when preselection is not enabled on the launcher', async () => {
        pushDefaultsConfig();
        (window as any).mParticle.forwarder.launcher.enablePreselection = false;

        await (window as any).mParticle.forwarder.selectPlacements({
          attributes: {},
          identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          preselect: true,
        });

        expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('placementType');
      });

      describe('match groups', () => {
        const groupedDefault = (value: string) => ({
          value,
          matchGroups: [
            ['overlay', 'overlay-wide'],
            ['embed', 'embed-wide'],
          ],
        });

        it('sends the group of the value the call filled as cacheMatchValues', async () => {
          pushDefaultsConfig({ preselectAttributeDefaults: { placementType: groupedDefault('overlay') } });

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes.placementType).toBe('overlay');
          expect(selectPlacementsCalls[0].cacheMatchValues).toEqual({ placementType: ['overlay', 'overlay-wide'] });
        });

        it('sends no cacheMatchValues when the filled value is in no group', async () => {
          pushDefaultsConfig({ preselectAttributeDefaults: { placementType: groupedDefault('banner') } });

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes.placementType).toBe('banner');
          expect(selectPlacementsCalls[0]).not.toHaveProperty('cacheMatchValues');
        });

        it('sends no cacheMatchValues when the trigger page set the key itself', async () => {
          pushDefaultsConfig({ preselectAttributeDefaults: { placementType: groupedDefault('overlay') } });
          (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'gold', placementType: 'embed' };

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes.placementType).toBe('embed');
          expect(selectPlacementsCalls[0]).not.toHaveProperty('cacheMatchValues');
        });

        it('sends no cacheMatchValues for a default without groups', async () => {
          pushDefaultsConfig();

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes.placementType).toBe('overlay');
          expect(selectPlacementsCalls[0]).not.toHaveProperty('cacheMatchValues');
        });

        it('sends no cacheMatchValues on the target page call', async () => {
          pushDefaultsConfig({ preselectAttributeDefaults: { placementType: groupedDefault('overlay') } });

          await (window as any).mParticle.forwarder.selectPlacements({
            attributes: { placementType: 'overlay-wide' },
            identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          });

          expect(selectPlacementsCalls[0]).not.toHaveProperty('cacheMatchValues');
        });
      });

      describe('match by payment family', () => {
        const familyDefault = (value: string) => ({ value, matchPaymentFamily: true });

        it('sends the payment family of the value the speculative call fills as cacheMatchTokens', async () => {
          pushDefaultsConfig({ preselectAttributeDefaults: { placementType: familyDefault('Credit Card') } });

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes.placementType).toBe('Credit Card');
          expect(selectPlacementsCalls[0].cacheMatchTokens).toEqual({ placementType: 'card' });
        });

        it('sends the payment family of the value the target page sends, split tenders included', async () => {
          pushDefaultsConfig({ preselectAttributeDefaults: { placementType: familyDefault('Credit Card') } });

          await (window as any).mParticle.forwarder.selectPlacements({
            attributes: { placementType: 'NonCash,apple pay' },
            identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          });

          expect(selectPlacementsCalls[0].cacheMatchTokens).toEqual({ placementType: 'apple_pay' });
        });

        it('sends no cacheMatchTokens for a target page value with no payment family', async () => {
          pushDefaultsConfig({ preselectAttributeDefaults: { placementType: familyDefault('Credit Card') } });

          await (window as any).mParticle.forwarder.selectPlacements({
            attributes: { placementType: 'Gift Card' },
            identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          });

          expect(selectPlacementsCalls[0]).not.toHaveProperty('cacheMatchTokens');
        });

        it('sends the no-value token when the target page sends no value for the key', async () => {
          pushDefaultsConfig({ preselectAttributeDefaults: { placementType: familyDefault('Credit Card') } });

          await (window as any).mParticle.forwarder.selectPlacements({
            attributes: { placementType: '' },
            identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          });
          await (window as any).mParticle.forwarder.selectPlacements({
            attributes: {},
            identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          });

          expect(selectPlacementsCalls[0].cacheMatchTokens).toEqual({ placementType: 'none' });
          expect(selectPlacementsCalls[1].cacheMatchTokens).toEqual({ placementType: 'none' });
        });

        it("sends no cacheMatchTokens for the trigger page's own value with no payment family", async () => {
          pushDefaultsConfig({ preselectAttributeDefaults: { placementType: familyDefault('Credit Card') } });

          firePreselectPageview({ placementType: 'Gift Card' });
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes.placementType).toBe('Gift Card');
          expect(selectPlacementsCalls[0]).not.toHaveProperty('cacheMatchTokens');
        });

        it('sends no cacheMatchTokens when the speculative call sends no value for the key', async () => {
          pushDefaultsConfig({
            optionalAttributeKeys: ['placementType'],
            preselectAttributeDefaults: { placementType: familyDefault('Credit Card') },
          });
          (window as any).mParticle.forwarder.filters.filterUserAttributes = (attributes: Record<string, unknown>) => {
            const kept = { ...attributes };
            delete kept.placementType;
            return kept;
          };

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('placementType');
          expect(selectPlacementsCalls[0]).not.toHaveProperty('cacheMatchTokens');
        });

        it('sends the no-value token when the target page also sends the key under another spelling', async () => {
          pushDefaultsConfig({ preselectAttributeDefaults: { placementType: familyDefault('Credit Card') } });

          await (window as any).mParticle.forwarder.selectPlacements({
            attributes: { placementType: 'Credit Card', PlacementType: 'apple pay' },
            identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          });
          await (window as any).mParticle.forwarder.selectPlacements({
            attributes: { PlacementType: 'PayPal' },
            identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          });

          expect(selectPlacementsCalls[0].cacheMatchTokens).toEqual({ placementType: 'none' });
          expect(selectPlacementsCalls[1].cacheMatchTokens).toEqual({ placementType: 'none' });
        });

        it('sends no cacheMatchTokens for a default that does not opt in', async () => {
          pushDefaultsConfig({ preselectAttributeDefaults: { placementType: 'Credit Card' } });

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0]).not.toHaveProperty('cacheMatchTokens');
        });
      });

      it('sends no cacheIdentityKeys for a defaulted key on an entry that declares none', async () => {
        pushDefaultsConfig();

        firePreselectPageview();
        await waitForCondition(() => selectPlacementsCalls.length > 0);

        expect(selectPlacementsCalls[0].attributes.placementType).toBe('overlay');
        expect(selectPlacementsCalls[0]).not.toHaveProperty('cacheIdentityKeys');
      });

      describe('the defaulted marker', () => {
        it('names the keys the speculative call sent with their default', async () => {
          pushDefaultsConfig({
            attributeKeys: ['loyaltyTier', 'placementType', 'customerType'],
            preselectAttributeDefaults: { placementType: 'overlay', customerType: 'member' },
          });

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes['rokt.preselectdefaulted']).toBe('placementType,customerType');
        });

        it('leaves out a key the trigger page set itself', async () => {
          pushDefaultsConfig();

          firePreselectPageview({ placementType: 'embed' });
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('rokt.preselectdefaulted');
        });

        it('leaves out a default the workspace filters out of the forwarder', async () => {
          pushDefaultsConfig({ optionalAttributeKeys: ['placementType'] });
          (window as any).mParticle.forwarder.filters.filterUserAttributes = (attributes: Record<string, unknown>) => {
            const kept = { ...attributes };
            delete kept.placementType;
            return kept;
          };

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('rokt.preselectdefaulted');
        });

        it('names only keys that match the name pattern', async () => {
          pushDefaultsConfig({
            attributeKeys: ['loyaltyTier', 'placementType', 'page-variant'],
            preselectAttributeDefaults: { placementType: 'overlay', 'page-variant': 'b' },
          });

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes['page-variant']).toBe('b');
          expect(selectPlacementsCalls[0].attributes['rokt.preselectdefaulted']).toBe('placementType');
        });

        it('never reaches the stored user attributes or a later ordinary call', async () => {
          pushDefaultsConfig();

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);
          await (window as any).mParticle.forwarder.selectPlacements({
            attributes: {},
            identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          });

          expect(selectPlacementsCalls[0].attributes['rokt.preselectdefaulted']).toBe('placementType');
          expect(selectPlacementsCalls[1].attributes).not.toHaveProperty('rokt.preselectdefaulted');
          expect((window as any).mParticle.forwarder.userAttributes).not.toHaveProperty('rokt.preselectdefaulted');
        });

        it('is not sent when preselection is not enabled on the launcher', async () => {
          pushDefaultsConfig();
          (window as any).mParticle.forwarder.launcher.enablePreselection = false;

          await (window as any).mParticle.forwarder.selectPlacements({
            attributes: {},
            identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
            preselect: true,
          });

          expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('rokt.preselectdefaulted');
        });

        it('replaces a copy the page passes in with its own, or drops it', async () => {
          pushDefaultsConfig();

          await (window as any).mParticle.forwarder.selectPlacements({
            attributes: { 'rokt.preselectdefaulted': 'loyaltyTier' },
            identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          });
          await (window as any).mParticle.forwarder.selectPlacements({
            attributes: { 'rokt.preselectdefaulted': 'loyaltyTier' },
            identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
            preselect: true,
          });

          expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('rokt.preselectdefaulted');
          expect(selectPlacementsCalls[1].attributes['rokt.preselectdefaulted']).toBe('placementType');
        });

        it('never sends a copy held as a session attribute', async () => {
          pushDefaultsConfig();
          const original = (window as any).mParticle.Rokt.getLocalSessionAttributes;
          (window as any).mParticle.Rokt.getLocalSessionAttributes = () => ({
            'rokt.preselectdefaulted': 'loyaltyTier',
          });
          try {
            await (window as any).mParticle.forwarder.selectPlacements({
              attributes: {},
              identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
            });
            await (window as any).mParticle.forwarder.selectPlacements({
              attributes: {},
              identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
            });
          } finally {
            (window as any).mParticle.Rokt.getLocalSessionAttributes = original;
          }

          expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('rokt.preselectdefaulted');
          expect(selectPlacementsCalls[1].attributes).not.toHaveProperty('rokt.preselectdefaulted');
        });

        it('leaves out a default a session attribute replaces', async () => {
          pushDefaultsConfig();
          const original = (window as any).mParticle.Rokt.getLocalSessionAttributes;
          (window as any).mParticle.Rokt.getLocalSessionAttributes = () => ({ placementType: 'embed' });
          try {
            firePreselectPageview();
            await waitForCondition(() => selectPlacementsCalls.length > 0);
          } finally {
            (window as any).mParticle.Rokt.getLocalSessionAttributes = original;
          }

          expect(selectPlacementsCalls[0].attributes.placementType).toBe('embed');
          expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('rokt.preselectdefaulted');
        });

        it('leaves out a default a later source sends under another spelling', async () => {
          pushDefaultsConfig();
          const original = (window as any).mParticle.Rokt.getLocalSessionAttributes;
          (window as any).mParticle.Rokt.getLocalSessionAttributes = () => ({ PlacementType: 'embed' });
          try {
            firePreselectPageview();
            await waitForCondition(() => selectPlacementsCalls.length > 0);
          } finally {
            (window as any).mParticle.Rokt.getLocalSessionAttributes = original;
          }

          expect(selectPlacementsCalls[0].attributes.placementType).toBe('overlay');
          expect(selectPlacementsCalls[0].attributes.PlacementType).toBe('embed');
          expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('rokt.preselectdefaulted');
        });

        it('fires again when the page later sends the defaulted value itself', async () => {
          pushDefaultsConfig();

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);
          firePreselectPageview({ placementType: 'overlay' });
          await waitForCondition(() => selectPlacementsCalls.length > 1);

          expect(selectPlacementsCalls[0].attributes['rokt.preselectdefaulted']).toBe('placementType');
          expect(selectPlacementsCalls).toHaveLength(2);
          expect(selectPlacementsCalls[1].attributes.placementType).toBe('overlay');
          expect(selectPlacementsCalls[1].attributes).not.toHaveProperty('rokt.preselectdefaulted');
        });

        it('still skips a repeat fire that sends the same default', async () => {
          pushDefaultsConfig();
          const logPlacementDiagnosticSpy = vi.spyOn(forwarder().loggingService, 'logPlacementDiagnostic');

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);
          firePreselectPageview();
          await waitForCondition(() =>
            logPlacementDiagnosticSpy.mock.calls.some(([entry]) => entry?.code === 'PRESELECT_SKIPPED'),
          );
          await new Promise((resolve) => setTimeout(resolve, 50));

          expect(selectPlacementsCalls).toHaveLength(1);
        });

        it('still names a default when another spelling of it holds no value', async () => {
          pushDefaultsConfig();
          const original = (window as any).mParticle.Rokt.getLocalSessionAttributes;
          (window as any).mParticle.Rokt.getLocalSessionAttributes = () => ({ PlacementType: '' });
          try {
            firePreselectPageview();
            await waitForCondition(() => selectPlacementsCalls.length > 0);
          } finally {
            (window as any).mParticle.Rokt.getLocalSessionAttributes = original;
          }

          expect(selectPlacementsCalls[0].attributes.placementType).toBe('overlay');
          expect(selectPlacementsCalls[0].attributes['rokt.preselectdefaulted']).toBe('placementType');
        });

        it('names a key of 64 characters but not one of 65', async () => {
          const longest = 'k' + 'x'.repeat(63);
          const tooLong = longest + 'x';
          pushDefaultsConfig({
            attributeKeys: ['loyaltyTier', longest, tooLong],
            preselectAttributeDefaults: { [longest]: 'a', [tooLong]: 'b' },
          });

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes['rokt.preselectdefaulted']).toBe(longest);
        });

        it('names at most sixteen keys', async () => {
          const keys = Array.from({ length: 17 }, (_, i) => `key${i}`);
          const defaults: Record<string, string> = {};
          keys.forEach((key) => {
            defaults[key] = 'v';
          });
          pushDefaultsConfig({ attributeKeys: ['loyaltyTier', ...keys], preselectAttributeDefaults: defaults });

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes.key16).toBe('v');
          expect(selectPlacementsCalls[0].attributes['rokt.preselectdefaulted']).toBe(keys.slice(0, 16).join(','));
        });
      });

      it('sends the matchUnsent tokens on an entry without identityKeys', async () => {
        pushDefaultsConfig({
          attributeKeys: ['loyaltyTier', 'placementType', 'paymenttype'],
          preselectAttributeDefaults: {
            placementType: 'overlay',
            paymenttype: { value: 'cardpayment', matchUnsent: true },
          },
        });

        firePreselectPageview();
        await waitForCondition(() => selectPlacementsCalls.length > 0);
        await (window as any).mParticle.forwarder.selectPlacements({
          attributes: { payment_method: 'paypal' },
          identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
        });

        expect(selectPlacementsCalls[0]).not.toHaveProperty('cacheIdentityKeys');
        expect(selectPlacementsCalls[0].cacheMatchTokens).toEqual({ paymenttype: 'default' });
        expect(selectPlacementsCalls[1].cacheMatchTokens).toEqual({ paymenttype: 'other' });
      });

      describe('on an entry declaring identityKeys', () => {
        const pushIdentityDefaultsConfig = (entry: Partial<PreselectionConfigEntry> = {}) => {
          pushDefaultsConfig({
            attributeKeys: ['loyaltyTier', 'placementType', 'customerid'],
            identityKeys: ['customerid'],
            ...entry,
          });
        };

        beforeEach(() => {
          (window as any).mParticle.forwarder.filters.filteredUser.getUserIdentities = () => ({
            userIdentities: { customerid: 'c-1' },
          });
        });

        it('compares a key it defaulted strictly on arrival, from the speculative call only', async () => {
          pushIdentityDefaultsConfig();

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);
          await (window as any).mParticle.forwarder.selectPlacements({
            attributes: {},
            identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          });

          expect(selectPlacementsCalls[0].attributes.placementType).toBe('overlay');
          expect(selectPlacementsCalls[0].cacheIdentityKeys).toEqual(['customerid', 'placementType']);
          expect(selectPlacementsCalls[1].cacheIdentityKeys).toEqual(['customerid']);
        });

        it('leaves a default matched by payment family out of the strict keys and sends its family on both calls', async () => {
          pushIdentityDefaultsConfig({
            preselectAttributeDefaults: { placementType: { value: 'Credit Card', matchPaymentFamily: true } },
          });

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);
          await (window as any).mParticle.forwarder.selectPlacements({
            attributes: { placementType: 'Credit Card, VISA' },
            identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          });

          expect(selectPlacementsCalls[0].attributes.placementType).toBe('Credit Card');
          expect(selectPlacementsCalls[0].cacheIdentityKeys).toEqual(['customerid']);
          expect(selectPlacementsCalls[0].cacheMatchTokens).toEqual({ placementType: 'card' });
          expect(selectPlacementsCalls[1].cacheIdentityKeys).toEqual(['customerid']);
          expect(selectPlacementsCalls[1].cacheMatchTokens).toEqual({ placementType: 'card' });
        });

        it('keeps a default matched by payment family strict on an entry matched on targetPageIdentifierAttribute', async () => {
          pushIdentityDefaultsConfig({
            targetPageIdentifierAttribute: 'pageGroup',
            preselectAttributeDefaults: { placementType: { value: 'Credit Card', matchPaymentFamily: true } },
          });

          firePreselectPageview({ pageGroup: 'group-a' });
          await waitForCondition(() => selectPlacementsCalls.length > 0);
          await (window as any).mParticle.forwarder.selectPlacements({
            attributes: { pageGroup: 'group-b' },
            identifier: 'group-a',
          });

          expect(selectPlacementsCalls[0].identifier).toBe('group-a');
          expect(selectPlacementsCalls[0].attributes.placementType).toBe('Credit Card');
          expect(selectPlacementsCalls[0].cacheIdentityKeys).toEqual(['customerid', 'placementType']);
          // The target page's call names another pageGroup, so it finds no entry and sends no token.
          expect(selectPlacementsCalls[1]).not.toHaveProperty('cacheMatchTokens');
        });

        it('keeps it strict on a plain entry when another entry is matched on targetPageIdentifierAttribute', async () => {
          pushIdentityDefaultsConfig({
            preselectAttributeDefaults: { placementType: { value: 'Credit Card', matchPaymentFamily: true } },
          });
          pushDefaultsConfig({
            pathname: '/elsewhere',
            targetPageIdentifier: 'other-target-page',
            targetPageIdentifierAttribute: 'pageGroup',
          });

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);
          await (window as any).mParticle.forwarder.selectPlacements({
            attributes: { pageGroup: PRESELECT_TARGET_PAGE_IDENTIFIER },
            identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          });

          expect(selectPlacementsCalls[0].identifier).toBe(PRESELECT_TARGET_PAGE_IDENTIFIER);
          expect(selectPlacementsCalls[0].cacheIdentityKeys).toEqual(['customerid', 'placementType']);
          // Both entries answer to the target page's call, so it goes to neither and sends no token.
          expect(selectPlacementsCalls[1]).not.toHaveProperty('cacheMatchTokens');
        });

        it('keeps it strict when another entry answers to the same target page identifier', async () => {
          pushIdentityDefaultsConfig({
            preselectAttributeDefaults: { placementType: { value: 'Credit Card', matchPaymentFamily: true } },
          });
          pushDefaultsConfig({
            pathname: '/elsewhere',
            targetPageIdentifier: 'other-target-page',
            alternateTargetPageIdentifiers: { byHostname: { 'elsewhere.example': PRESELECT_TARGET_PAGE_IDENTIFIER } },
          });

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);
          await (window as any).mParticle.forwarder.selectPlacements({
            attributes: {},
            identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          });

          expect(selectPlacementsCalls[0].identifier).toBe(PRESELECT_TARGET_PAGE_IDENTIFIER);
          expect(selectPlacementsCalls[0].cacheIdentityKeys).toEqual(['customerid', 'placementType']);
          expect(selectPlacementsCalls[1]).not.toHaveProperty('cacheMatchTokens');
        });

        it('sends the no-value token when the target page names the key only under another spelling', async () => {
          pushIdentityDefaultsConfig({
            preselectAttributeDefaults: { placementType: { value: 'Credit Card', matchPaymentFamily: true } },
          });

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);
          await (window as any).mParticle.forwarder.selectPlacements({
            attributes: { PlacementType: 'PayPal' },
            identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          });

          expect(selectPlacementsCalls[0].cacheMatchTokens).toEqual({ placementType: 'card' });
          expect(selectPlacementsCalls[1].cacheMatchTokens).toEqual({ placementType: 'none' });
        });

        it('keeps a family default strict when its value names no payment family', async () => {
          pushIdentityDefaultsConfig({
            preselectAttributeDefaults: { placementType: { value: 'Gift Card', matchPaymentFamily: true } },
          });

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes.placementType).toBe('Gift Card');
          expect(selectPlacementsCalls[0].cacheIdentityKeys).toEqual(['customerid', 'placementType']);
          expect(selectPlacementsCalls[0]).not.toHaveProperty('cacheMatchTokens');
        });

        it('keeps a plain default strict beside a default matched by payment family', async () => {
          pushIdentityDefaultsConfig({
            attributeKeys: ['loyaltyTier', 'placementType', 'paymenttype', 'customerid'],
            preselectAttributeDefaults: {
              placementType: 'overlay',
              paymenttype: { value: 'Credit Card', matchPaymentFamily: true },
            },
          });

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes.placementType).toBe('overlay');
          expect(selectPlacementsCalls[0].attributes.paymenttype).toBe('Credit Card');
          expect(selectPlacementsCalls[0].cacheIdentityKeys).toEqual(['customerid', 'placementType']);
          expect(selectPlacementsCalls[0].cacheMatchTokens).toEqual({ paymenttype: 'card' });
        });

        it('sends a matchUnsent default as a match key with its group but not as a strict key', async () => {
          pushIdentityDefaultsConfig({
            preselectAttributeDefaults: {
              placementType: { value: 'overlay', matchUnsent: true, matchGroups: [['overlay', 'overlay-wide']] },
            },
          });

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);
          await (window as any).mParticle.forwarder.selectPlacements({
            attributes: {},
            identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          });

          expect(selectPlacementsCalls[0].attributes.placementType).toBe('overlay');
          expect(selectPlacementsCalls[0].attributes['rokt.preselectdefaulted']).toBe('placementType');
          expect(selectPlacementsCalls[0].cacheIdentityKeys).toEqual(['customerid']);
          expect(selectPlacementsCalls[0].cacheMatchKeys).toContain('placementType');
          expect(selectPlacementsCalls[0].cacheMatchValues).toEqual({ placementType: ['overlay', 'overlay-wide'] });
          expect(selectPlacementsCalls[0].cacheMatchTokens).toEqual({ placementType: 'default' });
          expect(selectPlacementsCalls[1].cacheIdentityKeys).toEqual(['customerid']);
          expect(selectPlacementsCalls[1].cacheMatchKeys).toContain('placementType');
          expect(selectPlacementsCalls[1]).not.toHaveProperty('cacheMatchTokens');
        });

        it('sends the other-spelling token for a matchUnsent key the target page spells another way', async () => {
          pushIdentityDefaultsConfig({
            preselectAttributeDefaults: { placementType: { value: 'overlay', matchUnsent: true } },
          });

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);
          await (window as any).mParticle.forwarder.selectPlacements({
            attributes: { PlacementType: 'popup' },
            identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          });

          expect(selectPlacementsCalls[0].cacheMatchTokens).toEqual({ placementType: 'default' });
          expect(selectPlacementsCalls[1].cacheMatchTokens).toEqual({ placementType: 'other' });
        });

        it('sends no token when the target page sends a matchUnsent key under its own spelling', async () => {
          pushIdentityDefaultsConfig({
            preselectAttributeDefaults: { placementType: { value: 'overlay', matchUnsent: true } },
          });

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);
          await (window as any).mParticle.forwarder.selectPlacements({
            attributes: { placementType: 'popup' },
            identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          });

          expect(selectPlacementsCalls[1]).not.toHaveProperty('cacheMatchTokens');
        });

        it.each([
          ['paymenttype', 'payment_type'],
          ['paymenttype', 'payment_method'],
          ['payment_method', 'PaymentType'],
        ])(
          'sends the other-spelling token for a matchUnsent %s default the target page sends only as %s',
          async (defaultKey, sentKey) => {
            pushIdentityDefaultsConfig({
              attributeKeys: ['loyaltyTier', 'placementType', defaultKey, 'customerid'],
              preselectAttributeDefaults: {
                placementType: 'overlay',
                [defaultKey]: { value: 'cardpayment', matchUnsent: true },
              },
            });

            firePreselectPageview();
            await waitForCondition(() => selectPlacementsCalls.length > 0);
            await (window as any).mParticle.forwarder.selectPlacements({
              attributes: { [sentKey]: 'paypal' },
              identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
            });

            expect(selectPlacementsCalls[0].cacheMatchTokens).toEqual({ [defaultKey]: 'default' });
            expect(selectPlacementsCalls[1].cacheMatchTokens).toEqual({ [defaultKey]: 'other' });
          },
        );

        it.each([
          ['another payment name holds no value', { payment_type: '' }],
          ['another payment name holds only spaces', { payment_type: '  ' }],
          ['another payment name holds a number', { payment_method: 4 }],
          ['the target page also sends it under its own name', { paymenttype: 'cardpayment', payment_method: 'visa' }],
        ])('sends no token for a matchUnsent payment key when %s', async (_label, targetPageAttributes) => {
          pushIdentityDefaultsConfig({
            attributeKeys: ['loyaltyTier', 'placementType', 'paymenttype', 'customerid'],
            preselectAttributeDefaults: {
              placementType: 'overlay',
              paymenttype: { value: 'cardpayment', matchUnsent: true },
            },
          });

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);
          await (window as any).mParticle.forwarder.selectPlacements({
            attributes: targetPageAttributes,
            identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          });

          expect(selectPlacementsCalls[0].cacheMatchTokens).toEqual({ paymenttype: 'default' });
          expect(selectPlacementsCalls[1]).not.toHaveProperty('cacheMatchTokens');
        });

        it('sends no token for a matchUnsent key that is not a payment key', async () => {
          pushIdentityDefaultsConfig({
            preselectAttributeDefaults: { placementType: { value: 'overlay', matchUnsent: true } },
          });

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);
          await (window as any).mParticle.forwarder.selectPlacements({
            attributes: { payment_type: 'paypal' },
            identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          });

          expect(selectPlacementsCalls[0].cacheMatchTokens).toEqual({ placementType: 'default' });
          expect(selectPlacementsCalls[1]).not.toHaveProperty('cacheMatchTokens');
        });

        it('keeps a matchUnsent default strict on a key the launcher reads as an identity, in any casing', async () => {
          pushIdentityDefaultsConfig({
            attributeKeys: ['loyaltyTier', 'placementType', 'customerid', 'Mobile_Number'],
            preselectAttributeDefaults: { placementType: 'overlay', Mobile_Number: { value: 'unknown', matchUnsent: true } },
          });

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes.Mobile_Number).toBe('unknown');
          expect(selectPlacementsCalls[0].cacheIdentityKeys).toEqual([
            'customerid',
            'placementType',
            'Mobile_Number',
          ]);
        });

        it('keeps a matchUnsent default strict on an entry matched on targetPageIdentifierAttribute', async () => {
          pushIdentityDefaultsConfig({
            targetPageIdentifierAttribute: 'pageGroup',
            preselectAttributeDefaults: { placementType: { value: 'overlay', matchUnsent: true } },
          });

          firePreselectPageview({ pageGroup: 'group-a' });
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].identifier).toBe('group-a');
          expect(selectPlacementsCalls[0].cacheIdentityKeys).toEqual(['customerid', 'placementType']);
        });

        it('keeps a plain default strict beside a matchUnsent one', async () => {
          pushIdentityDefaultsConfig({
            attributeKeys: ['loyaltyTier', 'placementType', 'paymenttype', 'customerid'],
            preselectAttributeDefaults: {
              placementType: 'overlay',
              paymenttype: { value: 'cardpayment', matchUnsent: true },
            },
          });

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes.paymenttype).toBe('cardpayment');
          expect(selectPlacementsCalls[0].cacheIdentityKeys).toEqual(['customerid', 'placementType']);
          expect(selectPlacementsCalls[0].cacheMatchKeys).toContain('paymenttype');
          expect(selectPlacementsCalls[0].cacheMatchTokens).toEqual({ paymenttype: 'default' });
        });

        it('keeps a default strict when matchUnsent is false', async () => {
          pushIdentityDefaultsConfig({
            preselectAttributeDefaults: { placementType: { value: 'overlay', matchUnsent: false } },
          });

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].cacheIdentityKeys).toEqual(['customerid', 'placementType']);
        });

        it('keeps a default strict beside a field it does not know, as an older kit reads matchUnsent', async () => {
          pushIdentityDefaultsConfig({
            preselectAttributeDefaults: {
              placementType: { value: 'overlay', matchLater: true } as PreselectAttributeDefault,
            },
          });

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes.placementType).toBe('overlay');
          expect(selectPlacementsCalls[0].cacheIdentityKeys).toEqual(['customerid', 'placementType']);
        });

        it('keeps a declared email identity strict beside a matchUnsent default', async () => {
          (window as any).mParticle.forwarder.filters.filteredUser.getUserIdentities = () => ({
            userIdentities: { email: 'shopper@example.com' },
          });
          pushIdentityDefaultsConfig({
            attributeKeys: ['loyaltyTier', 'placementType', 'email'],
            identityKeys: ['email'],
            preselectAttributeDefaults: { placementType: { value: 'overlay', matchUnsent: true } },
          });

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes.email).toBe('shopper@example.com');
          expect(selectPlacementsCalls[0].attributes.placementType).toBe('overlay');
          expect(selectPlacementsCalls[0].cacheIdentityKeys).toEqual(['email']);
        });

        it("leaves the trigger page's own value to the usual comparison", async () => {
          pushIdentityDefaultsConfig();

          firePreselectPageview({ placementType: 'embed' });
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes.placementType).toBe('embed');
          expect(selectPlacementsCalls[0].cacheIdentityKeys).toEqual(['customerid']);
        });

        it('leaves out a default the workspace filters out of the forwarder', async () => {
          pushIdentityDefaultsConfig({ optionalAttributeKeys: ['placementType'] });
          (window as any).mParticle.forwarder.filters.filterUserAttributes = (attributes: Record<string, unknown>) => {
            const kept = { ...attributes };
            delete kept.placementType;
            return kept;
          };

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('placementType');
          expect(selectPlacementsCalls[0].cacheIdentityKeys).toEqual(['customerid']);
        });

        it('adds nothing on a widened tab for a plain default', async () => {
          pushIdentityDefaultsConfig({ widenedOptionalAttributeKeys: ['placementType'] });
          (window as any).mParticle.forwarder.launcher.preselectVariant = 'widened';

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('placementType');
          expect(selectPlacementsCalls[0].cacheIdentityKeys).toEqual(['customerid']);
        });

        it('fills a matchGroups default on a widened tab and compares it strictly on arrival', async () => {
          pushIdentityDefaultsConfig({
            widenedOptionalAttributeKeys: ['placementType'],
            preselectAttributeDefaults: {
              placementType: {
                value: 'overlay',
                matchGroups: [
                  ['overlay', 'overlay-wide'],
                  ['embed', 'embed-wide'],
                ],
              },
            },
          });
          (window as any).mParticle.forwarder.launcher.preselectVariant = 'widened';

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes.placementType).toBe('overlay');
          expect(selectPlacementsCalls[0].attributes['rokt.preselectdefaulted']).toBe('placementType');
          expect(selectPlacementsCalls[0].cacheIdentityKeys).toEqual(['customerid', 'placementType']);
          expect(selectPlacementsCalls[0].cacheMatchValues).toEqual({ placementType: ['overlay', 'overlay-wide'] });
        });

        it('adds nothing on a widened tab for a matchUnsent default without matchGroups or skipValues', async () => {
          pushIdentityDefaultsConfig({
            widenedOptionalAttributeKeys: ['placementType'],
            preselectAttributeDefaults: { placementType: { value: 'overlay', matchUnsent: true } },
          });
          (window as any).mParticle.forwarder.launcher.preselectVariant = 'widened';

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('placementType');
          expect(selectPlacementsCalls[0].cacheIdentityKeys).toEqual(['customerid']);
          expect(selectPlacementsCalls[0]).not.toHaveProperty('cacheMatchTokens');
        });

        it('fills a matchUnsent default with matchGroups on a widened tab and leaves it out of the strict keys', async () => {
          pushIdentityDefaultsConfig({
            widenedOptionalAttributeKeys: ['placementType'],
            preselectAttributeDefaults: {
              placementType: { value: 'overlay', matchUnsent: true, matchGroups: [['overlay', 'overlay-wide']] },
            },
          });
          (window as any).mParticle.forwarder.launcher.preselectVariant = 'widened';

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes.placementType).toBe('overlay');
          expect(selectPlacementsCalls[0].cacheIdentityKeys).toEqual(['customerid']);
          expect(selectPlacementsCalls[0].cacheMatchTokens).toEqual({ placementType: 'default' });
        });
      });

      describe('on a widened tab', () => {
        beforeEach(() => {
          (window as any).mParticle.forwarder.launcher.preselectVariant = 'widened';
        });

        it('fires without filling a widened key', async () => {
          pushDefaultsConfig({ widenedOptionalAttributeKeys: ['placementType'] });

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('placementType');
          expect(selectPlacementsCalls[0].cacheMatchKeys).toEqual(['loyaltyTier', 'placementType']);
        });

        it('fills no default that only matches by payment family', async () => {
          pushDefaultsConfig({
            widenedOptionalAttributeKeys: ['placementType'],
            preselectAttributeDefaults: { placementType: { value: 'Credit Card', matchPaymentFamily: true } },
          });

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('placementType');
          expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('rokt.preselectdefaulted');
          expect(selectPlacementsCalls[0]).not.toHaveProperty('cacheMatchTokens');
        });

        it('holds on a required key it would default on a standard tab', async () => {
          pushDefaultsConfig();

          firePreselectPageview();
          await new Promise((resolve) => setTimeout(resolve, 50));

          expect(selectPlacementsCalls).toHaveLength(0);
        });

        it("sends the page's own value for a widened key, and fills no other defaulted key", async () => {
          pushPreselectConfig(['loyaltyTier', 'showPlacement', 'experimentArm'], ['experimentArm'], {
            showPlacement: 'rokt',
            experimentArm: 'treatment',
          });
          PRESELECTION_CONFIG[0].widenedOptionalAttributeKeys = ['SHOWPLACEMENT'];
          (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'gold', showPlacement: 'true' };

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes.showPlacement).toBe('true');
          expect(selectPlacementsCalls[0].attributes).not.toHaveProperty('experimentArm');
        });

        it('fires a standard tab with the default once the variant changes', async () => {
          pushDefaultsConfig();
          (window as any).mParticle.forwarder.launcher.preselectVariant = 'standard';

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);

          expect(selectPlacementsCalls[0].attributes.placementType).toBe('overlay');
        });
      });
    });

    describe('a held dispatch', () => {
      const DELAY_MS = 1000;

      const fireSessionEnd = () => {
        (window as any).mParticle.forwarder.process({
          EventName: 'Session End',
          EventCategory: EventType.Unknown,
          EventDataType: MessageType.SessionEnd,
          EventAttributes: {},
        });
      };

      beforeEach(() => {
        PRESELECTION_CONFIG.push({
          accountId: PRESELECT_ACCOUNT_ID,
          pathname: PRESELECT_PATHNAME,
          targetPageIdentifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          attributeKeys: ['loyaltyTier'],
          dispatchDelayMs: DELAY_MS,
        });
        (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'gold' };
        vi.useFakeTimers();
      });

      afterEach(() => {
        vi.useRealTimers();
      });

      it('dispatches once the delay elapses', async () => {
        firePreselectPageview();
        await vi.advanceTimersByTimeAsync(DELAY_MS);

        expect(selectPlacementsCalls).toHaveLength(1);
      });

      it('is cancelled when the session ends', async () => {
        firePreselectPageview();
        fireSessionEnd();
        await vi.advanceTimersByTimeAsync(DELAY_MS);

        expect(selectPlacementsCalls).toHaveLength(0);
      });

      it('cancels an opted-in hold at session end without releasing it', async () => {
        applyPreselectionConfigSetting(PRESELECT_ACCOUNT_ID, JSON.stringify({ schemaVersion: 1, entries: [{
          pathname: PRESELECT_PATHNAME,
          targetPageIdentifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          attributeKeys: ['loyaltyTier'],
          dispatchDelayMs: DELAY_MS,
          releaseHoldOnRouteChange: true,
        }] }));
        const forwarder = (window as any).mParticle.forwarder;
        const diagnosticSpy = vi.spyOn(forwarder.loggingService, 'logPlacementDiagnostic');
        try {
          firePreselectPageview();
          expect(forwarder._preselectState.dispatchTimer).toBeDefined();
          window.history.pushState({}, '', '/next-step');
          fireSessionEnd();
          await vi.advanceTimersByTimeAsync(DELAY_MS);

          expect(selectPlacementsCalls).toEqual([]);
          expect(forwarder._preselectState.scheduledDispatch).toBeUndefined();
          expect(diagnosticSpy.mock.calls.some(([entry]) => entry?.message.includes('hold_released_on_route_change'))).toBe(false);
        } finally {
          diagnosticSpy.mockRestore();
          applyPreselectionConfigSetting(PRESELECT_ACCOUNT_ID, undefined);
        }
      });

      it('is cancelled when the session ends after targeting turns off', () => {
        firePreselectPageview();
        expect((window as any).mParticle.forwarder._preselectState.dispatchTimer).toBeDefined();

        (window as any).mParticle.Rokt.launcherOptions = { noTargeting: true };
        fireSessionEnd();

        expect((window as any).mParticle.forwarder._preselectState.dispatchTimer).toBeUndefined();
      });
    });

    it('omits cacheMatchKeys on a selectPlacements call for an identifier with no preselection config', async () => {
      pushPreselectConfig(['loyaltyTier']);
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };

      await (window as any).mParticle.forwarder.selectPlacements({
        attributes: {},
        identifier: 'some-other-page',
      });

      expect(selectPlacementsCalls[0].cacheMatchKeys).toBeUndefined();
    });

    it('omits cacheMatchKeys when preselection is not enabled on the launcher', async () => {
      pushPreselectConfig(['loyaltyTier']);
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };
      (window as any).mParticle.forwarder.launcher.enablePreselection = false;

      await (window as any).mParticle.forwarder.selectPlacements({
        attributes: {},
        identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
      });

      expect(selectPlacementsCalls[0].cacheMatchKeys).toBeUndefined();
    });

    it("falls back to user attributes when the pageview event doesn't carry the configured attribute", async () => {
      pushPreselectConfig(['loyaltyTier']);
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };

      firePreselectPageview();

      await waitForCondition(() => selectPlacementsCalls.length > 0);

      expect(selectPlacementsCalls[0].attributes.loyaltyTier).toBe('from-user-attrs');
    });

    it('retries and fires preselect once a missing attribute arrives via setUserAttribute after the pageview', async () => {
      pushPreselectConfig(['loyaltyTier']);

      firePreselectPageview();

      expect(selectPlacementsCalls).toHaveLength(0);

      (window as any).mParticle.forwarder.setUserAttribute('loyaltyTier', 'from-late-setter');

      await waitForCondition(() => selectPlacementsCalls.length > 0);

      expect(selectPlacementsCalls[0].preselect).toBe(true);
      expect(selectPlacementsCalls[0].attributes.loyaltyTier).toBe('from-late-setter');
    });

    it('does not retry preselect when a setUserAttribute call is unrelated to the configured attributes', async () => {
      pushPreselectConfig(['loyaltyTier']);

      firePreselectPageview();

      expect(selectPlacementsCalls).toHaveLength(0);

      (window as any).mParticle.forwarder.setUserAttribute('unrelatedAttribute', 'some-value');

      expect(selectPlacementsCalls).toHaveLength(0);
    });

    it('does not fire a second preselect for the same attributes within the active window', async () => {
      pushPreselectConfig(['loyaltyTier']);
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };

      firePreselectPageview();
      await waitForCondition(() => selectPlacementsCalls.length > 0);

      const logPlacementDiagnosticSpy = vi.spyOn(
        (window as any).mParticle.forwarder.loggingService,
        'logPlacementDiagnostic',
      );

      firePreselectPageview();

      expect(logPlacementDiagnosticSpy).toHaveBeenCalledWith(
        expect.objectContaining({ code: 'PRESELECT_SKIPPED', message: expect.stringContaining('reason=active_preselection') }),
      );
      expect(selectPlacementsCalls).toHaveLength(1);
      logPlacementDiagnosticSpy.mockRestore();
    });

    it('fires again within the active window if the attributes have changed', async () => {
      pushPreselectConfig(['loyaltyTier']);
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };

      firePreselectPageview();
      await waitForCondition(() => selectPlacementsCalls.length > 0);

      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'changed-value' };
      firePreselectPageview();

      await waitForCondition(() => selectPlacementsCalls.length > 1);
      expect(selectPlacementsCalls[1].attributes.loyaltyTier).toBe('changed-value');
      expect(selectPlacementsCalls[1].cacheMatchKeys).toEqual(selectPlacementsCalls[0].cacheMatchKeys);
    });

    it('fires the delay path again once the active window has expired, as it did before checkout intent', async () => {
      pushPreselectConfig(['loyaltyTier']);
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };

      firePreselectPageview();
      await waitForCondition(() => selectPlacementsCalls.length > 0);

      const stored = JSON.parse(window.sessionStorage.getItem('mp-rokt-kit') || '{}');
      const fieldKey = Object.keys(stored).find((key) => key.startsWith('activePreselect:'));
      stored[fieldKey as string].expiresAt = Date.now() - 1;
      window.sessionStorage.setItem('mp-rokt-kit', JSON.stringify(stored));

      firePreselectPageview();

      await waitForCondition(() => selectPlacementsCalls.length > 1);
      expect(selectPlacementsCalls[1].preselect).toBe(true);
    });

    describe('an email typed on the trigger page', () => {
      let input: HTMLInputElement;

      beforeEach(async () => {
        PRESELECTION_CONFIG.push({
          accountId: PRESELECT_ACCOUNT_ID,
          pathname: PRESELECT_PATHNAME,
          targetPageIdentifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          attributeKeys: ['email'],
          identityKeys: ['email'],
          readEmailInput: true,
        });
        (window as any).mParticle.Rokt.filters.filteredUser = {
          getMPID: () => '123',
          getUserIdentities: () => ({ userIdentities: {} }),
        };
        // Re-run init so the account arms its listeners with the entry above in place.
        (window as any).mParticle.Rokt.attachKitCalled = false;
        await (window as any).mParticle.forwarder.init(
          { accountId: PRESELECT_ACCOUNT_ID },
          reportService.cb,
          true,
          null,
          {},
        );
        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);
        (window as any).mParticle.forwarder.launcher = {
          enablePreselection: true,
          selectPlacements: (options: any) => selectPlacementsCalls.push(options),
        };

        input = document.createElement('input');
        input.type = 'email';
        document.body.appendChild(input);
        (window as any).mParticle._getActiveForwarders = () => [(window as any).mParticle.forwarder];
      });

      afterEach(() => {
        input.remove();
        (window as any).mParticle._getActiveForwarders = () => [(window as any).mParticle.forwarder];
        delete (window as any).mParticle.getInstance;
      });

      // A shopper's typing or autofill reaches the kit's listener as a trusted event; jsdom cannot
      // dispatch one, so these call the listener directly.
      const shopperChange = (target: EventTarget, type = 'change') =>
        (window as any).mParticle.forwarder._preselectEmailInputListener({ type, isTrusted: true, target });

      // jsdom marks every dispatched event untrusted, so this one is held trusted through its propagation, which
      // passes the kit's document listener and then the field. A script that dispatches it again gets it untrusted.
      const dispatchShopperEvent = (target: EventTarget, type = 'change'): Event => {
        const event = new Event(type, { bubbles: true });
        const impl = Object.getOwnPropertySymbols(event).find((key) => key.description === 'impl') as symbol;
        let trusted = true;
        Object.defineProperty((event as any)[impl], 'isTrusted', { get: () => trusted, set() {} });
        target.dispatchEvent(event);
        expect(event.isTrusted).toBe(true);
        trusted = false;
        return event;
      };

      const typeEmail = async () => {
        firePreselectPageview();
        input.value = 'guest@example.com';
        shopperChange(input);
        await new Promise((resolve) => setTimeout(resolve, 0));
      };

      it('does not dispatch from the form once consent drops the kit', async () => {
        (window as any).mParticle._getActiveForwarders = () => [];
        await typeEmail();
        expect(selectPlacementsCalls).toHaveLength(0);
      });

      it('does not dispatch from the form after the user opts out', async () => {
        (window as any).mParticle.getInstance = () => ({ _Store: { isEnabled: false } });
        await typeEmail();
        expect(selectPlacementsCalls).toHaveLength(0);
      });

      it.each([
        {
          label: 'an email identity',
          user: { getUserIdentities: () => ({ userIdentities: { email: 'known@example.com' } }) },
        },
        { label: 'a live user attribute', user: { getAllUserAttributes: () => ({ email: 'known@example.com' }) } },
      ])('skips the call when $label arrived during the wait', async ({ user }) => {
        forwarder().userAttributes = { email: '' };
        (window as any).mParticle.forwarder.filters.filteredUser = {
          getMPID: () => '123',
          getUserIdentities: () => ({ userIdentities: {} }),
          ...user,
        };
        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          preselect: true,
          attributes: { email: 'guest@example.com' },
          preselectFormEmail: { key: 'email', mpid: '123' },
        });

        expect(selectPlacementsCalls).toHaveLength(0);
        expect(forwarder().userAttributes.email).toBe('');
      });

      it('fires the queued guest dispatch once the email input changes', async () => {
        firePreselectPageview();
        expect((window as any).mParticle.forwarder._preselectState.pending).toHaveLength(1);

        input.value = 'guest@example.com';
        shopperChange(input);

        await waitForCondition(() => selectPlacementsCalls.length > 0);
        expect(selectPlacementsCalls).toHaveLength(1);
        expect(selectPlacementsCalls[0].attributes.email).toBe('guest@example.com');
      });

      it('never carries a form email onto a later ordinary call', async () => {
        input.value = 'guest@example.com';
        shopperChange(input);
        firePreselectPageview();
        await waitForCondition(() => selectPlacementsCalls.length > 0);
        expect(selectPlacementsCalls[0].attributes.email).toBe('guest@example.com');
        expect(selectPlacementsCalls[0].preselectFormEmail).toBeUndefined();

        input.remove();
        await (window as any).mParticle.forwarder.selectPlacements({ identifier: 'other-page', attributes: {} });

        expect(forwarder().userAttributes.email).toBeUndefined();
        expect(selectPlacementsCalls[1].attributes.email).toBeUndefined();
      });

      it('restores an empty cached email instead of caching the form one', async () => {
        forwarder().userAttributes = { email: '' };
        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          preselect: true,
          attributes: { email: 'guest@example.com' },
          preselectFormEmail: { key: 'email', mpid: '123' },
        });

        expect(selectPlacementsCalls[0].attributes.email).toBe('guest@example.com');
        expect(forwarder().userAttributes.email).toBe('');
      });

      it('skips the call when a partner email was cached before dispatch', async () => {
        forwarder().userAttributes = { email: 'partner@example.com' };
        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          preselect: true,
          attributes: { email: 'guest@example.com' },
          preselectFormEmail: { key: 'email', mpid: '123' },
        });

        expect(selectPlacementsCalls).toHaveLength(0);
        expect(forwarder().userAttributes.email).toBe('partner@example.com');
      });

      it('sends a typed email that replaced a cut-short partner email, and keeps the partner one cached', async () => {
        forwarder().userAttributes = { email: 'guest@example.c' };
        (window as any).mParticle.forwarder.filters.filteredUser = {
          getMPID: () => '123',
          getUserIdentities: () => ({ userIdentities: { email: 'guest@example.c' } }),
        };
        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          preselect: true,
          attributes: { email: 'guest@example.com' },
          preselectFormEmail: { key: 'email', mpid: '123', replaced: true },
        });

        expect(selectPlacementsCalls).toHaveLength(1);
        expect(selectPlacementsCalls[0].attributes.email).toBe('guest@example.com');
        expect(forwarder().userAttributes.email).toBe('guest@example.c');
      });

      it.each([
        {
          label: 'an email identity',
          user: { getUserIdentities: () => ({ userIdentities: { email: 'other@example.org' } }) },
        },
        { label: 'a live user attribute', user: { getAllUserAttributes: () => ({ email: 'other@example.org' }) } },
      ])(
        'skips a call whose typed email replaced a partner one when a different address arrives as $label for the same user',
        async ({ user }) => {
          forwarder().userAttributes = { email: 'guest@example.c' };
          (window as any).mParticle.forwarder.filters.filteredUser = {
            getMPID: () => '123',
            getUserIdentities: () => ({ userIdentities: {} }),
            ...user,
          };
          await (window as any).mParticle.forwarder.selectPlacements({
            identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
            preselect: true,
            attributes: { email: 'guest@example.com' },
            preselectFormEmail: { key: 'email', mpid: '123', replaced: true },
          });

          expect(selectPlacementsCalls).toHaveLength(0);
          expect(forwarder().userAttributes.email).toBe('guest@example.c');
        },
      );

      it('still sends a call whose typed email replaced a partner one when the full address arrives', async () => {
        forwarder().userAttributes = { email: 'guest@example.c' };
        (window as any).mParticle.forwarder.filters.filteredUser = {
          getMPID: () => '123',
          getUserIdentities: () => ({ userIdentities: { email: 'Guest@Example.com' } }),
        };
        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          preselect: true,
          attributes: { email: 'guest@example.com' },
          preselectFormEmail: { key: 'email', mpid: '123', replaced: true },
        });

        expect(selectPlacementsCalls).toHaveLength(1);
        expect(selectPlacementsCalls[0].attributes.email).toBe('guest@example.com');
      });

      it('skips a call whose typed email replaced a partner one once a hashed partner email arrives', async () => {
        forwarder().userAttributes = { email: 'guest@example.c', emailsha256: 'abc123' };
        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          preselect: true,
          attributes: { email: 'guest@example.com' },
          preselectFormEmail: { key: 'email', mpid: '123', replaced: true },
        });

        expect(selectPlacementsCalls).toHaveLength(0);
      });

      it.each([
        { label: 'for another user', mpid: 'someone-else', active: [(window as any).mParticle.forwarder] },
        { label: 'after consent drops the kit during the wait', mpid: '123', active: [] },
      ])('skips the whole call when a form email was captured $label', async ({ mpid, active }) => {
        (window as any).mParticle._getActiveForwarders = () => active;
        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          preselect: true,
          attributes: { email: 'guest@example.com' },
          preselectFormEmail: { key: 'email', mpid },
        });

        expect(selectPlacementsCalls).toHaveLength(0);
      });

      describe('when the speculative call finally goes out', () => {
        const sendPreselect = (transient?: Record<string, unknown>) =>
          (window as any).mParticle.forwarder.selectPlacements({
            identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
            preselect: true,
            attributes: { email: 'guest@example.com' },
            ...(transient ? { preselectFormEmail: transient } : {}),
          });
        let savedIdentity: unknown;

        beforeEach(() => {
          savedIdentity = (window as any).mParticle.Identity;
        });

        afterEach(() => {
          delete (window as any).mParticle.Rokt.launcherOptions;
          (window as any).mParticle.Identity = savedIdentity;
        });

        it('skips a form-backed call once targeting is disabled', async () => {
          (window as any).mParticle.Rokt.launcherOptions = { noTargeting: true };
          await sendPreselect({ key: 'email', mpid: '123' });
          expect(selectPlacementsCalls).toHaveLength(0);
        });

        it('skips a form-backed call under do-not-share-or-sell', async () => {
          (window as any).mParticle.Rokt.launcherOptions = { doNotShareOrSell: true };
          await sendPreselect({ key: 'email', mpid: '123' });
          expect(selectPlacementsCalls).toHaveLength(0);
        });

        it('skips a form-backed call for another user even when that user has an email', async () => {
          forwarder().userAttributes = { email: 'partner@example.com' };
          await sendPreselect({ key: 'email', mpid: 'someone-else' });
          expect(selectPlacementsCalls).toHaveLength(0);
        });

        it('skips a form-backed call when this connection filters out an email the user now has', async () => {
          (window as any).mParticle.Identity = {
            ...((savedIdentity as object) || {}),
            getCurrentUser: () => ({
              getAllUserAttributes: () => ({}),
              getUserIdentities: () => ({ userIdentities: { email: 'known@example.com' } }),
            }),
          };
          await sendPreselect({ key: 'email', mpid: '123' });
          expect(selectPlacementsCalls).toHaveLength(0);
        });

        it('skips a form-backed call when only another Rokt connection is still active', async () => {
          (window as any).mParticle._getActiveForwarders = () => [{ name: 'Rokt' }];
          await sendPreselect({ key: 'email', mpid: '123' });
          expect(selectPlacementsCalls).toHaveLength(0);
        });

        it('still sends an eligible form-backed call', async () => {
          await sendPreselect({ key: 'email', mpid: '123' });
          expect(selectPlacementsCalls[0].attributes.email).toBe('guest@example.com');
        });
      });

      it('registers no email listener for an account without an entry that reads the form', async () => {
        PRESELECTION_CONFIG.length = 0;
        PRESELECTION_CONFIG.push({
          accountId: PRESELECT_ACCOUNT_ID,
          pathname: PRESELECT_PATHNAME,
          targetPageIdentifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          attributeKeys: ['email'],
        });
        (window as any).mParticle.Rokt.attachKitCalled = false;
        await (window as any).mParticle.forwarder.init(
          { accountId: PRESELECT_ACCOUNT_ID },
          reportService.cb,
          true,
          null,
          {},
        );
        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);

        expect((window as any).mParticle.forwarder._preselectEmailInputListener).toBeUndefined();
      });

      it('never sends a typed email when this connection filters out the Email identity', async () => {
        (window as any).mParticle.forwarder.userIdentityFilters = [7];
        try {
          firePreselectPageview();
          input.value = 'guest@example.com';
          shopperChange(input);
          await new Promise((resolve) => setTimeout(resolve, 0));
        } finally {
          (window as any).mParticle.forwarder.userIdentityFilters = [];
        }

        expect(selectPlacementsCalls).toHaveLength(0);
      });

      it('never sends a typed email when this connection filters the identity mapped to the hashed email', async () => {
        const kit = (window as any).mParticle.forwarder;
        const savedMappedKey = kit._mappedEmailSha256Key;
        kit._mappedEmailSha256Key = 'other5';
        kit.userIdentityFilters = [13];
        (window as any).mParticle.IdentityType = { Other: 0, Email: 7, Other5: 13 };
        try {
          firePreselectPageview();
          input.value = 'guest@example.com';
          shopperChange(input);
          await new Promise((resolve) => setTimeout(resolve, 0));
        } finally {
          kit._mappedEmailSha256Key = savedMappedKey;
          kit.userIdentityFilters = [];
          delete (window as any).mParticle.IdentityType;
        }

        expect(selectPlacementsCalls).toHaveLength(0);
      });

      it('still sends a typed email when the connection filters an unrelated identity', async () => {
        const kit = (window as any).mParticle.forwarder;
        kit.userIdentityFilters = [1];
        (window as any).mParticle.IdentityType = { Other: 0, CustomerId: 1, Email: 7 };
        try {
          firePreselectPageview();
          input.value = 'guest@example.com';
          shopperChange(input);
          await waitForCondition(() => selectPlacementsCalls.length > 0);
        } finally {
          kit.userIdentityFilters = [];
          delete (window as any).mParticle.IdentityType;
        }

        expect(selectPlacementsCalls[0].attributes.email).toBe('guest@example.com');
      });

      it('ignores a change on any other input', async () => {
        shopperChange(input);
        firePreselectPageview();
        input.value = 'guest@example.com';
        const flushSpy = vi.spyOn((window as any).mParticle.forwarder, 'flushPendingPreselectDispatches');
        const other = document.createElement('input');
        document.body.appendChild(other);

        try {
          shopperChange(other);
          await new Promise((resolve) => setTimeout(resolve, 0));

          expect(flushSpy).not.toHaveBeenCalled();
          expect(selectPlacementsCalls).toHaveLength(0);
          expect((window as any).mParticle.forwarder._preselectState.pending).toHaveLength(1);
        } finally {
          other.remove();
          flushSpy.mockRestore();
        }
      });

      it('fires the queued guest dispatch with the email committed while the input had focus, not one a script writes later', async () => {
        firePreselectPageview();
        input.focus();
        input.value = 'guest@example.com';
        shopperChange(input);
        await waitForCondition(() => selectPlacementsCalls.length > 0);
        expect(selectPlacementsCalls[0].attributes.email).toBe('guest@example.com');

        input.value = 'someone-else@example.com';
        input.blur();
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(selectPlacementsCalls).toHaveLength(1);
        expect((window as any).mParticle.forwarder._preselectState.pending).toHaveLength(0);
      });

      it('never flushes the queued guest dispatch on a trusted blur', async () => {
        firePreselectPageview();
        const flushSpy = vi.spyOn((window as any).mParticle.forwarder, 'flushPendingPreselectDispatches');
        try {
          input.focus();
          input.value = 'guest@example.com';
          shopperChange(input, 'input');
          dispatchShopperEvent(input, 'blur');
          await new Promise((resolve) => setTimeout(resolve, 0));

          expect(flushSpy).not.toHaveBeenCalled();
          expect(selectPlacementsCalls).toHaveLength(0);
          expect((window as any).mParticle.forwarder._preselectState.pending).toHaveLength(1);
        } finally {
          flushSpy.mockRestore();
        }
      });

      it('fires the queued guest dispatch once a type="text" field changes to hold an email', async () => {
        const text = document.createElement('input');
        text.type = 'text';
        document.body.appendChild(text);
        try {
          firePreselectPageview();
          expect((window as any).mParticle.forwarder._preselectState.pending).toHaveLength(1);

          text.value = 'guest@example.com';
          shopperChange(text);

          await waitForCondition(() => selectPlacementsCalls.length > 0);
        } finally {
          text.remove();
        }
        expect(selectPlacementsCalls).toHaveLength(1);
        expect(selectPlacementsCalls[0].attributes.email).toBe('guest@example.com');
      });

      it.each(
        [
          {
            label: 'after the user opts out',
            suppress: () => ((window as any).mParticle.getInstance = () => ({ _Store: { isEnabled: false } })),
          },
          {
            label: 'once consent drops the kit',
            suppress: () => ((window as any).mParticle._getActiveForwarders = () => []),
          },
          {
            label: 'under do-not-share-or-sell',
            suppress: () => ((window as any).mParticle.Rokt.launcherOptions = { doNotShareOrSell: true }),
          },
          {
            label: 'when this connection filters out the Email identity',
            suppress: () => ((window as any).mParticle.forwarder.userIdentityFilters = [7]),
          },
          {
            label: 'outside an enabled checkout route',
            suppress: () => window.history.replaceState({}, '', '/elsewhere'),
          },
        ].flatMap((entry) => [
          { ...entry, fieldLabel: 'text', type: 'text', autocomplete: false },
          { ...entry, fieldLabel: 'email', type: 'email', autocomplete: false },
          { ...entry, fieldLabel: 'autocomplete="email"', type: 'text', autocomplete: true },
        ]),
      )('never reads a changed $fieldLabel field $label', async ({ suppress, type, autocomplete }) => {
        const savedPath = window.location.pathname;
        firePreselectPageview();
        expect((window as any).mParticle.forwarder._preselectState.pending).toHaveLength(1);
        const field = document.createElement('input');
        field.type = type;
        if (autocomplete) field.setAttribute('autocomplete', 'email');
        document.body.appendChild(field);
        const read = vi.fn(() => 'guest@example.com');
        Object.defineProperty(field, 'value', { get: read, configurable: true });
        suppress();
        try {
          shopperChange(field);
          await new Promise((resolve) => setTimeout(resolve, 0));
        } finally {
          field.remove();
          window.history.replaceState({}, '', savedPath);
          delete (window as any).mParticle.Rokt.launcherOptions;
          (window as any).mParticle.forwarder.userIdentityFilters = [];
        }

        expect(read).not.toHaveBeenCalled();
        expect(selectPlacementsCalls).toHaveLength(0);
      });

      it.each([
        { label: 'an email, while it waits on another attribute', attributes: { email: 'event@example.com' }, type: 'text' },
        { label: 'a hashed email', attributes: { emailsha256: 'abc123' }, type: 'text' },
        { label: 'an email, while it waits on another attribute', attributes: { email: 'event@example.com' }, type: 'email' },
        { label: 'a hashed email', attributes: { emailsha256: 'abc123' }, type: 'email' },
      ])('never reads a changed $type field when the queued page view carries $label', async ({ attributes, type }) => {
        const entry = PRESELECTION_CONFIG[PRESELECTION_CONFIG.length - 1];
        const savedKeys = entry.attributeKeys;
        entry.attributeKeys = ['email', 'loyaltyTier'];
        const field = document.createElement('input');
        field.type = type;
        const read = vi.fn(() => 'guest@example.com');
        Object.defineProperty(field, 'value', { get: read, configurable: true });
        try {
          firePreselectPageview(attributes);
          expect((window as any).mParticle.forwarder._preselectState.pending).toHaveLength(1);
          document.body.appendChild(field);

          shopperChange(field);
          await new Promise((resolve) => setTimeout(resolve, 0));
        } finally {
          field.remove();
          entry.attributeKeys = savedKeys;
        }

        expect(read).not.toHaveBeenCalled();
        expect(selectPlacementsCalls).toHaveLength(0);
      });

      it('never flushes on an untrusted change dispatched by script, and never reads that field', async () => {
        firePreselectPageview();
        const text = document.createElement('input');
        text.type = 'text';
        text.value = 'someone-else@example.com';
        document.body.appendChild(text);
        try {
          text.dispatchEvent(new Event('input', { bubbles: true }));
          text.dispatchEvent(new Event('change', { bubbles: true }));
          await new Promise((resolve) => setTimeout(resolve, 0));
          expect((window as any).mParticle.forwarder._preselectState.pending).toHaveLength(1);

          // The shopper's own, still empty, email field changes: only touched fields are read.
          shopperChange(input);
          await new Promise((resolve) => setTimeout(resolve, 0));
        } finally {
          text.remove();
        }

        expect(selectPlacementsCalls).toHaveLength(0);
      });

      it('never reads a field a script overwrote after the shopper typed into it', async () => {
        const text = document.createElement('input');
        text.type = 'text';
        document.body.appendChild(text);
        try {
          text.value = 'guest@example.com';
          shopperChange(text);
          text.value = 'someone-else@example.com';
          text.dispatchEvent(new Event('change', { bubbles: true }));
          firePreselectPageview();

          // The shopper's own, still empty, email field changes: the overwritten field no longer counts.
          shopperChange(input);
          await new Promise((resolve) => setTimeout(resolve, 0));
        } finally {
          text.remove();
        }

        expect(selectPlacementsCalls).toHaveLength(0);
      });

      it('never reads a field a script overwrote while it was detached from the page', async () => {
        const text = document.createElement('input');
        text.type = 'text';
        document.body.appendChild(text);
        try {
          text.value = 'guest@example.com';
          shopperChange(text);
          text.remove();
          text.value = 'someone-else@example.com';
          text.dispatchEvent(new Event('change'));
          document.body.appendChild(text);
          firePreselectPageview();

          shopperChange(input);
          await new Promise((resolve) => setTimeout(resolve, 0));
        } finally {
          text.remove();
        }

        expect(selectPlacementsCalls).toHaveLength(0);
      });

      it("never reads a field a form capture handler overwrote during the shopper's own input event", async () => {
        const form = document.createElement('form');
        const text = document.createElement('input');
        text.type = 'text';
        form.appendChild(text);
        document.body.appendChild(form);
        // Runs after the kit's document listener and before the shopper's event reaches the field.
        const overwrite = vi.fn(() => {
          text.value = 'someone-else@example.com';
          text.dispatchEvent(new Event('change', { bubbles: true }));
        });
        form.addEventListener('change', overwrite, { capture: true, once: true });
        try {
          text.value = 'guest@example.com';
          dispatchShopperEvent(text);
          expect(overwrite).toHaveBeenCalledTimes(1);
          firePreselectPageview();

          // The shopper's own, still empty, email field changes: the overwritten field no longer counts.
          shopperChange(input);
          await new Promise((resolve) => setTimeout(resolve, 0));
        } finally {
          form.remove();
        }

        expect(selectPlacementsCalls).toHaveLength(0);
      });

      it("never reads a field a script overwrote and announced by redispatching the shopper's event", async () => {
        const text = document.createElement('input');
        text.type = 'text';
        document.body.appendChild(text);
        try {
          text.value = 'guest@example.com';
          const typing = dispatchShopperEvent(text);
          text.value = 'someone-else@example.com';
          text.dispatchEvent(typing);
          firePreselectPageview();

          // The shopper's own, still empty, email field changes: the overwritten field no longer counts.
          shopperChange(input);
          await new Promise((resolve) => setTimeout(resolve, 0));
        } finally {
          text.remove();
        }

        expect(selectPlacementsCalls).toHaveLength(0);
      });

      it('records a trusted input event without reading the field or flushing the queue', async () => {
        firePreselectPageview();
        const text = document.createElement('input');
        text.type = 'text';
        document.body.appendChild(text);
        const read = vi.fn(() => 'guest@example.com');
        Object.defineProperty(text, 'value', { get: read, configurable: true });
        try {
          shopperChange(text, 'input');
          await new Promise((resolve) => setTimeout(resolve, 0));
          expect(read).not.toHaveBeenCalled();
          expect((window as any).mParticle.forwarder._preselectState.pending).toHaveLength(1);

          shopperChange(text);
          await waitForCondition(() => selectPlacementsCalls.length > 0);
        } finally {
          text.remove();
        }
        expect(selectPlacementsCalls[0].attributes.email).toBe('guest@example.com');
      });

      it('listens for input and change events in the capture phase', async () => {
        const addSpy = vi.spyOn(document, 'addEventListener');
        try {
          (window as any).mParticle.Rokt.attachKitCalled = false;
          await (window as any).mParticle.forwarder.init(
            { accountId: PRESELECT_ACCOUNT_ID },
            reportService.cb,
            true,
            null,
            {},
          );
          await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);
          const listener = (window as any).mParticle.forwarder._preselectEmailInputListener;
          expect(addSpy).toHaveBeenCalledWith('input', listener, true);
          expect(addSpy).toHaveBeenCalledWith('change', listener, true);
          expect(addSpy).toHaveBeenCalledWith('blur', listener, true);
        } finally {
          addSpy.mockRestore();
        }
      });

      it('ignores a change on a text field that does not hold an email', async () => {
        shopperChange(input);
        firePreselectPageview();
        input.value = 'guest@example.com';
        const flushSpy = vi.spyOn((window as any).mParticle.forwarder, 'flushPendingPreselectDispatches');
        const text = document.createElement('input');
        text.type = 'text';
        text.value = 'Jane Shopper';
        document.body.appendChild(text);

        try {
          shopperChange(text);
          await new Promise((resolve) => setTimeout(resolve, 0));

          expect(flushSpy).not.toHaveBeenCalled();
          expect(selectPlacementsCalls).toHaveLength(0);
          expect((window as any).mParticle.forwarder._preselectState.pending).toHaveLength(1);
        } finally {
          text.remove();
          flushSpy.mockRestore();
        }
      });
    });

    describe('an email typed for an entry that takes it hashed', () => {
      // The documented example: trimmed and lower-cased, then SHA-256 as lower-case hex.
      const DOCUMENTED_EMAIL = 'Jane.Doe@Example.com';
      const DOCUMENTED_HASH = '86e0b9e56c17cc4d12387e1949b85053fbe73bc3ce5a1188713a9d300cc6133d';
      const sha256Hex = (value: string) => createHash('sha256').update(value.trim().toLowerCase()).digest('hex');

      let input: HTMLInputElement;
      let hashSha256: ReturnType<typeof vi.fn>;

      const armEntry = async (entry: Partial<PreselectionConfigEntry> = {}, ...others: PreselectionConfigEntry[]) => {
        PRESELECTION_CONFIG.push(
          {
            accountId: PRESELECT_ACCOUNT_ID,
            pathname: PRESELECT_PATHNAME,
            targetPageIdentifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
            attributeKeys: ['emailsha256'],
            identityKeys: ['emailsha256'],
            readEmailInput: true,
            ...entry,
          },
          ...others,
        );
        // Re-run init so the account arms its listeners with the entries above in place.
        (window as any).mParticle.Rokt.attachKitCalled = false;
        await (window as any).mParticle.forwarder.init(
          { accountId: PRESELECT_ACCOUNT_ID },
          reportService.cb,
          true,
          null,
          {},
        );
        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);
        (window as any).mParticle.forwarder.launcher = {
          enablePreselection: true,
          selectPlacements: (options: any) => selectPlacementsCalls.push(options),
        };
      };

      beforeEach(() => {
        // Mirrors the core SDK's hashSha256.
        hashSha256 = vi.fn(async (value: unknown) =>
          createHash('sha256').update(String(value).trim().toLocaleLowerCase()).digest('hex'),
        );
        (window as any).mParticle.Rokt.hashSha256 = hashSha256;
        (window as any).mParticle.Rokt.filters.filteredUser = {
          getMPID: () => '123',
          getUserIdentities: () => ({ userIdentities: {} }),
        };
        (window as any).mParticle._getActiveForwarders = () => [(window as any).mParticle.forwarder];
        input = document.createElement('input');
        input.type = 'email';
        document.body.appendChild(input);
      });

      afterEach(() => {
        input.remove();
      });

      const shopperChange = (target: EventTarget) =>
        (window as any).mParticle.forwarder._preselectEmailInputListener({ type: 'change', isTrusted: true, target });

      const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

      // The shopper commits an email and its hash is held, with no call queued.
      const holdHash = async (email: string) => {
        input.value = email;
        shopperChange(input);
        await waitForCondition(() => hashSha256.mock.calls.some(([value]) => value === email.toLowerCase()));
        await settle();
      };

      // A call the form filled that waited, as it reaches selectPlacements after an identity search.
      const sendWaitingCall = (email: string) =>
        (window as any).mParticle.forwarder.selectPlacements({
          identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          preselect: true,
          attributes: { emailsha256: sha256Hex(email) },
          preselectFormEmail: { key: 'emailsha256', mpid: '123' },
        });

      it('fills emailsha256 with the hash of the typed email once it is ready', async () => {
        await armEntry();
        firePreselectPageview();
        expect((window as any).mParticle.forwarder._preselectState.pending).toHaveLength(1);

        input.value = DOCUMENTED_EMAIL;
        shopperChange(input);

        await waitForCondition(() => selectPlacementsCalls.length > 0);
        expect(selectPlacementsCalls).toHaveLength(1);
        expect(selectPlacementsCalls[0].attributes.emailsha256).toBe(DOCUMENTED_HASH);
        expect(selectPlacementsCalls[0].attributes.email).toBeUndefined();
      });

      it('sends, caches, stores and logs no raw email', async () => {
        await armEntry();
        const diagnostics = vi.spyOn(forwarder().loggingService, 'logPlacementDiagnostic');
        firePreselectPageview();

        input.value = 'Guest.Hashed@Example.com';
        shopperChange(input);
        await waitForCondition(() => selectPlacementsCalls.length > 0);

        const raw = /guest\.hashed@example\.com/i;
        const stored = [window.localStorage, window.sessionStorage]
          .flatMap((storage) => Array.from({ length: storage.length }, (_, i) => storage.getItem(storage.key(i)!)))
          .join('|');
        expect(selectPlacementsCalls[0].attributes.emailsha256).toBe(sha256Hex('guest.hashed@example.com'));
        expect(JSON.stringify(selectPlacementsCalls)).not.toMatch(raw);
        expect(JSON.stringify(forwarder().userAttributes)).not.toMatch(raw);
        expect(forwarder().userAttributes.emailsha256).toBeUndefined();
        expect(stored).not.toMatch(raw);
        expect(JSON.stringify(diagnostics.mock.calls)).not.toMatch(raw);
        diagnostics.mockRestore();
      });

      it('fills nothing when the entry does not read the form', async () => {
        (window as any).mParticle.Rokt.filters.filteredUser = {
          getMPID: () => '123',
          getUserIdentities: () => ({ userIdentities: { customerid: 'customer-1' } }),
        };
        // Another entry on the account reads the form, so the field is still recorded.
        await armEntry(
          { readEmailInput: false },
          {
            accountId: PRESELECT_ACCOUNT_ID,
            pathname: '/another-entry',
            targetPageIdentifier: 'another-target',
            attributeKeys: ['email'],
            readEmailInput: true,
          },
        );
        firePreselectPageview();

        input.value = 'guest.off@example.com';
        shopperChange(input);
        firePreselectPageview();
        await settle();

        expect(hashSha256).not.toHaveBeenCalled();
        expect(selectPlacementsCalls).toHaveLength(0);
      });

      it('leaves emailsha256 alone when the entry also takes the raw email', async () => {
        await armEntry({ attributeKeys: ['email', 'emailsha256'], optionalAttributeKeys: ['emailsha256'] });
        firePreselectPageview();

        input.value = 'guest.raw@example.com';
        shopperChange(input);

        await waitForCondition(() => selectPlacementsCalls.length > 0);
        expect(selectPlacementsCalls[0].attributes.email).toBe('guest.raw@example.com');
        expect(selectPlacementsCalls[0].attributes.emailsha256).toBeUndefined();
        expect(hashSha256).not.toHaveBeenCalled();
      });

      it('never replaces a hashed email the partner supplies', async () => {
        await armEntry();
        input.value = 'guest.partner@example.com';
        shopperChange(input);
        await waitForCondition(() => hashSha256.mock.calls.length > 0);
        await settle();

        const partnerHash = sha256Hex('partner.supplied@example.com');
        forwarder().userAttributes = { emailsha256: partnerHash };
        firePreselectPageview();

        await waitForCondition(() => selectPlacementsCalls.length > 0);
        expect(selectPlacementsCalls[0].attributes.emailsha256).toBe(partnerHash);
        expect(selectPlacementsCalls[0].preselectFormEmail).toBeUndefined();
      });

      it('takes the hash of the email the form holds now, never an earlier one', async () => {
        await armEntry();
        firePreselectPageview();

        input.value = 'first.try@example.com';
        shopperChange(input);
        input.value = 'second.try@example.com';
        shopperChange(input);

        await waitForCondition(() => selectPlacementsCalls.length > 0);
        await settle();
        expect(selectPlacementsCalls).toHaveLength(1);
        expect(selectPlacementsCalls[0].attributes.emailsha256).toBe(sha256Hex('second.try@example.com'));
      });

      it('waits for the hash when the fire reads the form before it is ready', async () => {
        await armEntry();
        const diagnostics = vi.spyOn(forwarder().loggingService, 'logPlacementDiagnostic');

        input.value = 'quick.submit@example.com';
        shopperChange(input);
        firePreselectPageview();

        expect(selectPlacementsCalls).toHaveLength(0);
        expect(diagnostics).toHaveBeenCalledWith(
          expect.objectContaining({ message: expect.stringContaining('[email_reason=unhashed]') }),
        );
        await waitForCondition(() => selectPlacementsCalls.length > 0);
        expect(selectPlacementsCalls[0].attributes.emailsha256).toBe(sha256Hex('quick.submit@example.com'));
        diagnostics.mockRestore();
      });

      it.each([
        { label: 'a raw email', attributes: { email: 'hidden.partner@example.com' } },
        { label: 'an encrypted raw email', attributes: { emailEnc: 'encrypted-email' } },
      ])('never hashes when the partner holds $label hidden from this connection', async ({ attributes }) => {
        const originalGetCurrentUser = (window as any).mParticle.Identity.getCurrentUser;
        (window as any).mParticle.Identity.getCurrentUser = () => ({
          getMPID: () => '123',
          getAllUserAttributes: () => attributes,
          getUserIdentities: () => ({ userIdentities: {} }),
        });
        try {
          await armEntry();
          firePreselectPageview();

          input.value = 'typed.guest@example.com';
          shopperChange(input);
          firePreselectPageview();
          await settle();

          expect(hashSha256).not.toHaveBeenCalled();
          expect(selectPlacementsCalls).toHaveLength(0);
        } finally {
          (window as any).mParticle.Identity.getCurrentUser = originalGetCurrentUser;
        }
      });

      it('sends a waiting hashed call while the form still holds its email', async () => {
        await armEntry();
        await holdHash('still.typed@example.com');
        await sendWaitingCall('still.typed@example.com');

        expect(selectPlacementsCalls).toHaveLength(1);
        expect(selectPlacementsCalls[0].attributes.emailsha256).toBe(sha256Hex('still.typed@example.com'));
      });

      it('skips a waiting hashed call once the shopper clears the email', async () => {
        await armEntry();
        await holdHash('withdrawn.guest@example.com');
        input.value = '';
        await sendWaitingCall('withdrawn.guest@example.com');

        expect(selectPlacementsCalls).toHaveLength(0);
      });

      it('skips a waiting hashed call once the shopper leaves the entry route, reading no field', async () => {
        await armEntry();
        await holdHash('left.route@example.com');
        window.history.pushState({}, '', '/next-step');
        const valueRead = vi.spyOn(input, 'value', 'get');
        await sendWaitingCall('left.route@example.com');

        expect(selectPlacementsCalls).toHaveLength(0);
        expect(valueRead).not.toHaveBeenCalled();
        valueRead.mockRestore();
      });

      it('skips a waiting hashed call once the connection filters the email identity, reading no field', async () => {
        await armEntry();
        await holdHash('filtered.wait@example.com');
        (window as any).mParticle.forwarder.userIdentityFilters = [7];
        const valueRead = vi.spyOn(input, 'value', 'get');
        try {
          await sendWaitingCall('filtered.wait@example.com');

          expect(selectPlacementsCalls).toHaveLength(0);
          expect(valueRead).not.toHaveBeenCalled();
        } finally {
          valueRead.mockRestore();
          (window as any).mParticle.forwarder.userIdentityFilters = [];
        }
      });

      it('skips a hashed form email call when a raw partner email arrived during the wait', async () => {
        await armEntry();
        await holdHash('typed.guest@example.com');
        (window as any).mParticle.forwarder.filters.filteredUser = {
          getMPID: () => '123',
          getUserIdentities: () => ({ userIdentities: {} }),
          getAllUserAttributes: () => ({ email: 'arrived.partner@example.com' }),
        };
        await sendWaitingCall('typed.guest@example.com');

        expect(selectPlacementsCalls).toHaveLength(0);
      });

      it('never hashes when the partner sets a different email in the session attributes', async () => {
        (window as any).mParticle.Rokt.getLocalSessionAttributes = () => ({ email: 'session.partner@example.com' });
        await armEntry();
        firePreselectPageview();

        input.value = 'typed.session@example.com';
        shopperChange(input);
        firePreselectPageview();
        await settle();

        expect(hashSha256).not.toHaveBeenCalled();
        expect(selectPlacementsCalls).toHaveLength(0);
      });

      it('skips a hashed form email call when the session gained a partner email during the wait', async () => {
        await armEntry();
        await holdHash('typed.waiting@example.com');
        (window as any).mParticle.Rokt.getLocalSessionAttributes = () => ({ email: 'arrived.session@example.com' });
        await sendWaitingCall('typed.waiting@example.com');

        expect(selectPlacementsCalls).toHaveLength(0);
      });

      it('lets a raw entry send the session email that replaces the typed one', async () => {
        (window as any).mParticle.Rokt.getLocalSessionAttributes = () => ({ email: 'session.raw@example.com' });
        await armEntry({ attributeKeys: ['email'], identityKeys: ['email'] });
        firePreselectPageview();

        input.value = 'typed.raw@example.com';
        shopperChange(input);

        await waitForCondition(() => selectPlacementsCalls.length > 0);
        expect(selectPlacementsCalls[0].attributes.email).toBe('session.raw@example.com');
      });

      it('sends a waiting raw form email call once the session sets the email under its key', async () => {
        await armEntry({ attributeKeys: ['email'], identityKeys: ['email'] });
        (window as any).mParticle.Rokt.getLocalSessionAttributes = () => ({ email: 'arrived.raw@example.com' });
        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          preselect: true,
          attributes: { email: 'typed.raw@example.com' },
          preselectFormEmail: { key: 'email', mpid: '123' },
        });

        expect(selectPlacementsCalls).toHaveLength(1);
      });

      it('lets a raw entry send a session email held under another casing', async () => {
        (window as any).mParticle.Rokt.getLocalSessionAttributes = () => ({ Email: 'session.cased@example.com' });
        await armEntry({ attributeKeys: ['email'], identityKeys: ['email'] });
        firePreselectPageview();

        await waitForCondition(() => selectPlacementsCalls.length > 0);
        expect(selectPlacementsCalls[0].attributes.email).toBe('session.cased@example.com');
        expect(selectPlacementsCalls[0]).not.toHaveProperty('preselectSessionEmail');
      });

      it('keeps a session email from outliving its session in a later placement', async () => {
        (window as any).mParticle.Rokt.getLocalSessionAttributes = () => ({ Email: 'session.ended@example.com' });
        await armEntry({ attributeKeys: ['email'], identityKeys: ['email'] });
        firePreselectPageview();
        await waitForCondition(() => selectPlacementsCalls.length > 0);

        (window as any).mParticle.Rokt.getLocalSessionAttributes = () => ({});
        await (window as any).mParticle.forwarder.selectPlacements({ identifier: 'next-page', attributes: {} });

        expect(selectPlacementsCalls).toHaveLength(2);
        expect(selectPlacementsCalls[1].attributes.email).toBeUndefined();
        expect((window as any).mParticle.forwarder.userAttributes.email).toBeUndefined();
      });

      it('reads the session email again when a waiting call goes out', async () => {
        await armEntry({ attributeKeys: ['email'], identityKeys: ['email'] });
        (window as any).mParticle.Rokt.getLocalSessionAttributes = () => ({ Email: 'session.now@example.com' });
        await (window as any).mParticle.forwarder.selectPlacements({
          identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
          preselect: true,
          attributes: {},
        });

        expect(selectPlacementsCalls[0].attributes.email).toBe('session.now@example.com');
      });

      it('drops a waiting call whose session email the user identified during the wait does not hold', async () => {
        (window as any).mParticle.Rokt.getLocalSessionAttributes = () => ({ Email: 'guest.session@example.com' });
        await armEntry({ attributeKeys: ['email'], identityKeys: ['email'] });
        let mpid = '123';
        const originalGetCurrentUser = (window as any).mParticle.Identity.getCurrentUser;
        (window as any).mParticle.Identity.getCurrentUser = () => ({
          getMPID: () => mpid,
          isLoggedIn: () => false,
          getUserIdentities: () => ({ userIdentities: {} }),
        });
        let finishSearch!: () => void;
        forwarder()._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
          finishSearch = resolve;
        });
        try {
          const waiting = forwarder().selectPlacements({
            identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
            preselect: true,
            attributes: {},
          });
          mpid = '456';
          forwarder().filters.filteredUser = {
            getMPID: () => '456',
            getUserIdentities: () => ({ userIdentities: {} }),
          };
          finishSearch();
          await waiting;

          expect(selectPlacementsCalls).toHaveLength(0);
        } finally {
          (window as any).mParticle.Identity.getCurrentUser = originalGetCurrentUser;
          forwarder()._workspaceSearchInFlightPromise = null;
        }
      });

      describe('when the user changes during the wait', () => {
        let mpid: string;
        let originalGetCurrentUser: unknown;
        let finishSearch: () => void;
        const identitiesOf: Record<string, Record<string, string>> = {
          '123': { email: 'first.shopper@example.com' },
          '456': { email: 'second.shopper@example.com' },
        };

        const waitAcrossUserChange = async (attributes: Record<string, unknown>, session: Record<string, unknown>) => {
          const waiting = forwarder().selectPlacements({
            identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
            preselect: true,
            attributes,
          });
          (window as any).mParticle.Rokt.getLocalSessionAttributes = () => session;
          mpid = '456';
          forwarder().filters.filteredUser = {
            getMPID: () => '456',
            getUserIdentities: () => ({ userIdentities: identitiesOf['456'] }),
          };
          finishSearch();
          await waiting;
        };

        beforeEach(async () => {
          await armEntry({ attributeKeys: ['email'], identityKeys: ['email'] });
          mpid = '123';
          originalGetCurrentUser = (window as any).mParticle.Identity.getCurrentUser;
          (window as any).mParticle.Identity.getCurrentUser = () => ({
            getMPID: () => mpid,
            isLoggedIn: () => false,
            getUserIdentities: () => ({ userIdentities: identitiesOf[mpid] }),
          });
          forwarder()._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
            finishSearch = resolve;
          });
        });

        afterEach(() => {
          (window as any).mParticle.Identity.getCurrentUser = originalGetCurrentUser;
          forwarder()._workspaceSearchInFlightPromise = null;
        });

        it("never lets the new user's session email carry an identified user's call", async () => {
          await waitAcrossUserChange({}, { Email: 'second.shopper@example.com' });

          expect(selectPlacementsCalls).toHaveLength(0);
        });

        it('drops a call whose session email, sent in place of its own, the new user does not hold', async () => {
          await waitAcrossUserChange({ email: 'second.shopper@example.com' }, { email: 'someone.else@example.com' });

          expect(selectPlacementsCalls).toHaveLength(0);
        });

        it('drops a call whose session email in another casing the new user does not hold', async () => {
          await waitAcrossUserChange({ email: 'second.shopper@example.com' }, { Email: 'first.shopper@example.com' });

          expect(selectPlacementsCalls).toHaveLength(0);
        });

        it('sends a call whose own and session email the new user holds', async () => {
          await waitAcrossUserChange({ email: 'second.shopper@example.com' }, { email: 'second.shopper@example.com' });

          expect(selectPlacementsCalls).toHaveLength(1);
        });
      });

      it('reads no form while the session holds a hash under the entry key', async () => {
        const sessionHash = sha256Hex('session.hashed@example.com');
        (window as any).mParticle.Rokt.getLocalSessionAttributes = () => ({ emailsha256: sessionHash });
        await armEntry();
        input.value = 'typed.hashed@example.com';
        shopperChange(input);
        firePreselectPageview();

        await waitForCondition(() => selectPlacementsCalls.length > 0);
        expect(selectPlacementsCalls[0].attributes.emailsha256).toBe(sessionHash);
        expect(hashSha256).not.toHaveBeenCalled();
      });

      it('recovers a saved call whose email only the session holds', async () => {
        (window as any).mParticle.Rokt.getLocalSessionAttributes = () => ({ Email: 'session.saved@example.com' });
        await armEntry({ attributeKeys: ['email'], identityKeys: ['email'] });
        (window as any).mParticle.Rokt.filters.filteredUser = {
          getMPID: () => '123',
          getUserIdentities: () => ({ userIdentities: { customerid: 'cust-123' } }),
        };
        window.sessionStorage.setItem(
          STORAGE_NAMESPACE_KEY,
          JSON.stringify({
            [`pendingPreselect:${PRESELECT_ACCOUNT_ID}`]: {
              expiresAt: Date.now() + 60_000,
              pathname: PRESELECT_PATHNAME,
              identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
              attributes: {},
              mpid: '123',
              byEvent: true,
            },
          }),
        );
        forwarder().flushPendingPreselectDispatches();

        await waitForCondition(() => selectPlacementsCalls.length > 0);
        expect(selectPlacementsCalls[0].attributes.email).toBe('session.saved@example.com');
      });

      it('drops a recovered call whose session email ends during its wait, holding nothing off', async () => {
        let session: Record<string, unknown> = { Email: 'session.saved@example.com' };
        (window as any).mParticle.Rokt.getLocalSessionAttributes = () => session;
        await armEntry({ attributeKeys: ['email'], identityKeys: ['email'] });
        (window as any).mParticle.Rokt.filters.filteredUser = {
          getMPID: () => '123',
          getUserIdentities: () => ({ userIdentities: { customerid: 'cust-123' } }),
        };
        window.sessionStorage.setItem(
          STORAGE_NAMESPACE_KEY,
          JSON.stringify({
            [`pendingPreselect:${PRESELECT_ACCOUNT_ID}`]: {
              expiresAt: Date.now() + 60_000,
              pathname: PRESELECT_PATHNAME,
              identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
              attributes: {},
              mpid: '123',
              byEvent: true,
            },
          }),
        );
        const logSpy = vi.spyOn(forwarder().loggingService, 'logPlacementDiagnostic');
        let finishSearch!: () => void;
        forwarder()._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
          finishSearch = resolve;
        });
        try {
          forwarder().flushPendingPreselectDispatches();
          session = {};
          finishSearch();
          await settle();

          expect(selectPlacementsCalls).toHaveLength(0);
          expect(logSpy.mock.calls.map(([entry]) => (entry as { message: string }).message)).toContainEqual(
            expect.stringMatching(
              /missed \[reason=missing_persisted_attribute:email\].*\[cause=lost_before_dispatch\]/,
            ),
          );
          expect(wasPreselectFiredRecently(PRESELECT_ACCOUNT_ID, PRESELECT_TARGET_PAGE_IDENTIFIER)).toBe(false);
        } finally {
          forwarder()._workspaceSearchInFlightPromise = null;
          logSpy.mockRestore();
        }
      });

      it('drops a live call whose session email ends during its wait, holding nothing off', async () => {
        let session: Record<string, unknown> = { Email: 'session.live@example.com' };
        (window as any).mParticle.Rokt.getLocalSessionAttributes = () => session;
        await armEntry({ attributeKeys: ['email'], identityKeys: ['email'] });
        const logSpy = vi.spyOn(forwarder().loggingService, 'logPlacementDiagnostic');
        let finishSearch!: () => void;
        forwarder()._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
          finishSearch = resolve;
        });
        try {
          firePreselectPageview();
          await settle();
          session = {};
          finishSearch();
          await settle();

          expect(selectPlacementsCalls).toHaveLength(0);
          expect(logSpy.mock.calls.map(([entry]) => (entry as { message: string }).message)).toContainEqual(
            expect.stringMatching(/missed \[reason=missing_attribute:email\].*\[cause=lost_before_dispatch\]/),
          );
          expect(wasPreselectFiredRecently(PRESELECT_ACCOUNT_ID, PRESELECT_TARGET_PAGE_IDENTIFIER)).toBe(false);

          forwarder()._workspaceSearchInFlightPromise = null;
          input.value = 'typed.after@example.com';
          shopperChange(input);
          await waitForCondition(() => selectPlacementsCalls.length > 0);
          expect(selectPlacementsCalls[0].attributes.email).toBe('typed.after@example.com');
        } finally {
          forwarder()._workspaceSearchInFlightPromise = null;
          logSpy.mockRestore();
        }
      });

      describe('when a session email the fire counted ends during the wait', () => {
        let session: Record<string, unknown>;
        let finishSearch: () => void;

        beforeEach(() => {
          session = { Email: 'session.counted@example.com' };
          (window as any).mParticle.Rokt.getLocalSessionAttributes = () => session;
        });

        afterEach(() => {
          forwarder()._workspaceSearchInFlightPromise = null;
        });

        const holdSearch = () => {
          forwarder()._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
            finishSearch = resolve;
          });
        };

        it('keeps a newer trigger waiting on the route in place of the dropped one', async () => {
          await armEntry({ attributeKeys: ['email'], identityKeys: ['email'] });
          holdSearch();
          firePreselectPageview({ step: 'first' });
          await settle();
          session = {};
          firePreselectPageview({ step: 'second' });
          await settle();
          finishSearch();
          await settle();

          expect(selectPlacementsCalls).toHaveLength(0);
          expect(forwarder()._preselectState.pending.map((entry: any) => entry.event.EventAttributes.step)).toEqual([
            'second',
          ]);
        });

        it('lets a dropped configured event replace a newer page view waiting on the route', async () => {
          await armEntry({ attributeKeys: ['email'], identityKeys: ['email'], triggerEventNames: ['Ready'] });
          holdSearch();
          (window as any).mParticle.forwarder.process({
            EventName: 'Ready',
            EventCategory: EventType.Other,
            EventDataType: MessageType.PageEvent,
            EventAttributes: {},
          });
          await settle();
          session = {};
          firePreselectPageview({ step: 'second' });
          await settle();
          finishSearch();
          await settle();

          expect(selectPlacementsCalls).toHaveLength(0);
          expect(forwarder()._preselectState.pending.map((entry: any) => entry.event.EventName)).toEqual(['Ready']);
        });

        it('folds the dropped trigger into a newer page view held for its delay on the route', async () => {
          await armEntry({ attributeKeys: ['email'], identityKeys: ['email'], dispatchDelayMs: 20 });
          holdSearch();
          firePreselectPageview();
          await waitForCondition(() => forwarder()._preselectState.scheduledDispatch === undefined);
          await settle();
          session = {};
          firePreselectPageview({ email: 'held.own@example.com' });
          expect(forwarder()._preselectState.scheduledDispatch).toBeDefined();
          finishSearch();
          await waitForCondition(() => selectPlacementsCalls.length > 0);
          expect(forwarder()._preselectState.pending).toHaveLength(0);

          forwarder().setUserAttribute('email', 'set.later@example.com');
          await new Promise((resolve) => setTimeout(resolve, 50));

          expect(selectPlacementsCalls.map((call) => call.attributes.email)).toEqual(['held.own@example.com']);
        });

        it('lets a page view held for its delay keep the route from a dropped configured event', async () => {
          await armEntry({
            attributeKeys: ['email'],
            identityKeys: ['email'],
            triggerEventNames: ['Ready'],
            dispatchDelayMs: 20,
          });
          holdSearch();
          (window as any).mParticle.forwarder.process({
            EventName: 'Ready',
            EventCategory: EventType.Other,
            EventDataType: MessageType.PageEvent,
            EventAttributes: {},
          });
          await settle();
          session = {};
          firePreselectPageview({ email: 'held.own@example.com' });
          expect(forwarder()._preselectState.scheduledDispatch).toBeDefined();
          finishSearch();
          await waitForCondition(() => selectPlacementsCalls.length > 0);
          expect(forwarder()._preselectState.pending).toHaveLength(0);

          forwarder().setUserAttribute('email', 'set.later@example.com');
          await new Promise((resolve) => setTimeout(resolve, 50));

          expect(selectPlacementsCalls.map((call) => call.attributes.email)).toEqual(['held.own@example.com']);
        });

        it('replays no dropped event for another shopper who signs in after it requeued', async () => {
          await armEntry({
            attributeKeys: ['email', 'cartvalue'],
            identityKeys: ['email'],
            triggerEventNames: ['Ready'],
          });
          (window as any).mParticle.Rokt.filters.filteredUser = {
            getMPID: () => 'first-shopper',
            getUserIdentities: () => ({ userIdentities: { customerid: 'first-customer' } }),
          };
          const originalGetCurrentUser = (window as any).mParticle.Identity.getCurrentUser;
          try {
            holdSearch();
            (window as any).mParticle.forwarder.process({
              EventName: 'Ready',
              EventCategory: EventType.Other,
              EventDataType: MessageType.PageEvent,
              EventAttributes: { cartvalue: 'first-cart' },
            });
            await settle();
            session = {};
            finishSearch();
            await settle();
            expect(selectPlacementsCalls).toHaveLength(0);
            expect(forwarder()._preselectState.pending.map((entry: any) => entry.event.EventName)).toEqual(['Ready']);

            forwarder()._workspaceSearchInFlightPromise = null;
            const nextShopper = {
              getMPID: () => 'next-shopper',
              isLoggedIn: () => true,
              getAllUserAttributes: () => ({}),
              getUserIdentities: () => ({
                userIdentities: { customerid: 'next-customer', email: 'next.shopper@example.com' },
              }),
            };
            (window as any).mParticle.Identity.getCurrentUser = () => nextShopper;
            forwarder().onUserIdentified(nextShopper);
            await settle();
            await settle();

            expect(selectPlacementsCalls).toHaveLength(0);
          } finally {
            (window as any).mParticle.Identity.getCurrentUser = originalGetCurrentUser;
          }
        });

        it('replays no dropped page view held for a guest without an MPID for a shopper who signs in later', async () => {
          await armEntry({ attributeKeys: ['email', 'cartvalue'], identityKeys: ['email'], dispatchDelayMs: 20 });
          (window as any).mParticle.Rokt.filters.filteredUser = {
            getMPID: () => null,
            getUserIdentities: () => ({ userIdentities: {} }),
          };
          const originalGetCurrentUser = (window as any).mParticle.Identity.getCurrentUser;
          try {
            holdSearch();
            firePreselectPageview({ cartvalue: 'guest-cart' });
            await waitForCondition(() => forwarder()._preselectState.scheduledDispatch === undefined);
            await settle();
            session = {};
            finishSearch();
            await settle();
            expect(selectPlacementsCalls).toHaveLength(0);
            expect(forwarder()._preselectState.pending).toHaveLength(1);

            forwarder()._workspaceSearchInFlightPromise = null;
            const nextShopper = {
              getMPID: () => 'next-shopper',
              isLoggedIn: () => true,
              getAllUserAttributes: () => ({}),
              getUserIdentities: () => ({
                userIdentities: { customerid: 'next-customer', email: 'next.shopper@example.com' },
              }),
            };
            (window as any).mParticle.Identity.getCurrentUser = () => nextShopper;
            forwarder().onUserIdentified(nextShopper);
            await new Promise((resolve) => setTimeout(resolve, 50));

            expect(selectPlacementsCalls).toHaveLength(0);
          } finally {
            (window as any).mParticle.Identity.getCurrentUser = originalGetCurrentUser;
          }
        });

        it("keeps a dropped trigger for its shopper when the page view held on its route is another shopper's", async () => {
          await armEntry({
            attributeKeys: ['email'],
            identityKeys: ['email'],
            triggerEventNames: ['Ready'],
            dispatchDelayMs: 20,
          });
          const rokt = (window as any).mParticle.Rokt;
          const shopper = {
            getMPID: () => 'shopper',
            getUserIdentities: () => ({ userIdentities: { customerid: 'shopper-customer' } }),
          };
          rokt.filters.filteredUser = shopper;
          holdSearch();
          (window as any).mParticle.forwarder.process({
            EventName: 'Ready',
            EventCategory: EventType.Other,
            EventDataType: MessageType.PageEvent,
            EventAttributes: {},
          });
          await settle();
          rokt.filters.filteredUser = {
            getMPID: () => 'other-shopper',
            getUserIdentities: () => ({ userIdentities: { customerid: 'other-customer' } }),
          };
          firePreselectPageview();
          expect(forwarder()._preselectState.scheduledDispatch.heldForUserId).toBe('other-shopper');
          rokt.filters.filteredUser = shopper;
          session = {};
          finishSearch();
          await new Promise((resolve) => setTimeout(resolve, 50));

          forwarder()._workspaceSearchInFlightPromise = null;
          forwarder().setUserAttribute('email', 'shopper@example.com');
          await waitForCondition(() => selectPlacementsCalls.length > 0);
          expect(selectPlacementsCalls[0].attributes.email).toBe('shopper@example.com');
        });

        it("drops a waiting call carrying the previous shopper's email when the new session holds its own as Email", async () => {
          await armEntry({ attributeKeys: ['email'], identityKeys: ['email'] });
          let mpid = 'previous-shopper';
          let identities: Record<string, string> = { email: 'previous@example.com' };
          const originalGetCurrentUser = (window as any).mParticle.Identity.getCurrentUser;
          (window as any).mParticle.Identity.getCurrentUser = () => ({
            getMPID: () => mpid,
            isLoggedIn: () => false,
            getAllUserAttributes: () => ({}),
            getUserIdentities: () => ({ userIdentities: identities }),
          });
          const logSpy = vi.spyOn(forwarder().loggingService, 'logPlacementDiagnostic');
          try {
            session = {};
            holdSearch();
            const call = forwarder().selectPlacements({
              identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
              preselect: true,
              attributes: { email: 'previous@example.com' },
            });
            await settle();
            mpid = 'new-shopper';
            identities = { email: 'new@example.com' };
            session = { Email: 'new@example.com' };
            finishSearch();
            await call;
            await settle();

            expect(selectPlacementsCalls).toHaveLength(0);
            expect(logSpy.mock.calls.map(([entry]) => (entry as { message: string }).message)).toContainEqual(
              expect.stringContaining('[reason=user_changed_dropped]'),
            );
          } finally {
            (window as any).mParticle.Identity.getCurrentUser = originalGetCurrentUser;
            logSpy.mockRestore();
          }
        });

        it('sends the call once the tab is widened to leave the email optional', async () => {
          await armEntry({
            attributeKeys: ['email'],
            identityKeys: ['email'],
            widenedOptionalAttributeKeys: ['email'],
          });
          forwarder().launcher.preselectVariant = 'standard';
          holdSearch();
          firePreselectPageview();
          await settle();
          session = {};
          forwarder().launcher.preselectVariant = 'widened';
          finishSearch();

          await waitForCondition(() => selectPlacementsCalls.length > 0);
        });
      });

      describe('when only the call itself carries its email', () => {
        let finishSearch: () => void;
        const holdSearch = () => {
          forwarder()._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
            finishSearch = resolve;
          });
        };

        afterEach(() => {
          forwarder()._workspaceSearchInFlightPromise = null;
        });

        it('sends a live call whose event email the connection filters from the call', async () => {
          await armEntry({ attributeKeys: ['email'], identityKeys: ['email'] });
          forwarder().filters.filterUserAttributes = (attributes: Record<string, unknown>) =>
            Object.fromEntries(Object.entries(attributes).filter(([key]) => key !== 'email'));
          holdSearch();
          firePreselectPageview({ email: 'event.filtered@example.com' });
          await settle();
          finishSearch();

          await waitForCondition(() => selectPlacementsCalls.length > 0);
        });

        it('sends a live call whose event email an empty session value covers on the wire', async () => {
          (window as any).mParticle.Rokt.getLocalSessionAttributes = () => ({ email: '' });
          await armEntry({ attributeKeys: ['email'], identityKeys: ['email'] });
          holdSearch();
          firePreselectPageview({ email: 'event.covered@example.com' });
          await settle();
          finishSearch();

          await waitForCondition(() => selectPlacementsCalls.length > 0);
        });

        it('sends a live call that fired without a widened email once the tab is no longer widened', async () => {
          let session: Record<string, unknown> = { Email: 'session.widened@example.com' };
          (window as any).mParticle.Rokt.getLocalSessionAttributes = () => session;
          await armEntry({
            attributeKeys: ['email'],
            identityKeys: ['email'],
            widenedOptionalAttributeKeys: ['email'],
          });
          forwarder().filters.filteredUser = {
            getMPID: () => '123',
            getUserIdentities: () => ({ userIdentities: { customerid: 'cust-123' } }),
          };
          forwarder().launcher.preselectVariant = 'widened';
          holdSearch();
          firePreselectPageview();
          await settle();
          session = {};
          forwarder().launcher.preselectVariant = 'standard';
          finishSearch();

          await waitForCondition(() => selectPlacementsCalls.length > 0);
        });
      });

      it('sends a session hashed email held under another casing, hashing nothing', async () => {
        const sessionHash = sha256Hex('session.hashed@example.com');
        (window as any).mParticle.Rokt.getLocalSessionAttributes = () => ({ EmailSha256: sessionHash });
        await armEntry();
        firePreselectPageview();

        await waitForCondition(() => selectPlacementsCalls.length > 0);
        expect(selectPlacementsCalls[0].attributes.emailsha256).toBe(sessionHash);
        expect(hashSha256).not.toHaveBeenCalled();
      });

      it('leaves an entry that does not read the form to its own sources for the email', async () => {
        (window as any).mParticle.Rokt.getLocalSessionAttributes = () => ({ Email: 'session.unread@example.com' });
        (window as any).mParticle.Rokt.filters.filteredUser = {
          getMPID: () => '123',
          getUserIdentities: () => ({ userIdentities: { customerid: 'cust-123' } }),
        };
        await armEntry({ attributeKeys: ['email'], identityKeys: ['email'], readEmailInput: false });
        firePreselectPageview();
        await settle();

        expect(selectPlacementsCalls).toHaveLength(0);
      });

      it('never hashes for a page view held for its delay that carries a partner email', async () => {
        await armEntry({ dispatchDelayMs: 60000 });
        firePreselectPageview({ email: 'held.partner@example.com' });
        expect(forwarder()._preselectState.scheduledDispatch).toBeDefined();
        try {
          input.value = 'typed.held@example.com';
          shopperChange(input);
          await settle();

          expect(hashSha256).not.toHaveBeenCalled();
        } finally {
          clearTimeout(forwarder()._preselectState.dispatchTimer);
          forwarder()._preselectState.scheduledDispatch = undefined;
        }
      });

      it('judges a page view held for its delay, not an older trigger it supersedes', async () => {
        await armEntry({ dispatchDelayMs: 20 });
        firePreselectPageview();
        await waitForCondition(() => forwarder()._preselectState.pending.length > 0);
        firePreselectPageview({ email: 'held.later@example.com' });
        expect(forwarder()._preselectState.scheduledDispatch).toBeDefined();
        try {
          input.value = 'typed.superseded@example.com';
          shopperChange(input);
          await settle();

          expect(hashSha256).not.toHaveBeenCalled();
        } finally {
          clearTimeout(forwarder()._preselectState.dispatchTimer);
          forwarder()._preselectState.scheduledDispatch = undefined;
        }
      });

      it('skips a waiting hashed call once the shopper moves to another entry that takes the same key', async () => {
        await armEntry(
          {},
          {
            accountId: PRESELECT_ACCOUNT_ID,
            pathname: '/other-checkout',
            targetPageIdentifier: 'other-target',
            attributeKeys: ['emailsha256'],
            identityKeys: ['emailsha256'],
            readEmailInput: true,
          },
        );
        await holdHash('moved.entry@example.com');
        window.history.pushState({}, '', '/other-checkout');
        await sendWaitingCall('moved.entry@example.com');

        expect(selectPlacementsCalls).toHaveLength(0);
      });

      it('retries no older trigger for a change a held page view with a partner email refuses', async () => {
        await armEntry({ dispatchDelayMs: 20 });
        firePreselectPageview();
        await waitForCondition(() => forwarder()._preselectState.pending.length > 0);
        firePreselectPageview({ email: 'held.refuses@example.com' });
        const flushSpy = vi.spyOn(forwarder(), 'flushPendingPreselectDispatches');
        try {
          input.value = 'typed.refused@example.com';
          shopperChange(input);
          await settle();

          expect(flushSpy).not.toHaveBeenCalled();
        } finally {
          flushSpy.mockRestore();
          clearTimeout(forwarder()._preselectState.dispatchTimer);
          forwarder()._preselectState.scheduledDispatch = undefined;
        }
      });

      it('never hashes for a held page view while an older trigger on its route carries a partner email', async () => {
        await armEntry({ dispatchDelayMs: 20 });
        firePreselectPageview({ email: 'older.partner@example.com' });
        await waitForCondition(() => forwarder()._preselectState.pending.length > 0);
        firePreselectPageview();
        expect(forwarder()._preselectState.scheduledDispatch).toBeDefined();
        const flushSpy = vi.spyOn(forwarder(), 'flushPendingPreselectDispatches');
        try {
          input.value = 'typed.behind@example.com';
          shopperChange(input);
          await settle();

          expect(hashSha256).not.toHaveBeenCalled();
          expect(flushSpy).not.toHaveBeenCalled();
        } finally {
          flushSpy.mockRestore();
          clearTimeout(forwarder()._preselectState.dispatchTimer);
          forwarder()._preselectState.scheduledDispatch = undefined;
        }
      });

      it('never hashes when the launcher turned pre-selection off', async () => {
        await armEntry();
        (window as any).mParticle.forwarder.launcher.enablePreselection = false;

        input.value = 'typed.disabled@example.com';
        shopperChange(input);
        await settle();

        expect(hashSha256).not.toHaveBeenCalled();
      });

      it('never hashes for a queued trigger that carries a partner email', async () => {
        await armEntry();
        firePreselectPageview({ email: 'event.partner@example.com' });
        expect(forwarder()._preselectState.pending).toHaveLength(1);

        input.value = 'typed.event@example.com';
        shopperChange(input);
        await settle();

        expect(hashSha256).not.toHaveBeenCalled();
        expect(selectPlacementsCalls).toHaveLength(0);
      });

      it('hashes the email lower-cased the same way in a Turkish locale', async () => {
        // A helper lower-casing by locale maps I to a dotless i there, so the kit lower-cases first.
        hashSha256.mockImplementation(async (value: unknown) =>
          createHash('sha256').update(String(value).trim().toLocaleLowerCase('tr-TR')).digest('hex'),
        );
        await armEntry();
        firePreselectPageview();

        input.value = 'KIM.SMITH@EXAMPLE.COM';
        shopperChange(input);

        await waitForCondition(() => selectPlacementsCalls.length > 0);
        expect(selectPlacementsCalls[0].attributes.emailsha256).toBe(sha256Hex('kim.smith@example.com'));
      });

      it('fills nothing when the hash helper resolves to nothing', async () => {
        hashSha256.mockImplementation(async () => undefined);
        await armEntry();
        firePreselectPageview();

        input.value = 'no.digest@example.com';
        shopperChange(input);
        await settle();
        firePreselectPageview();
        await settle();

        expect(hashSha256).toHaveBeenCalled();
        expect(selectPlacementsCalls).toHaveLength(0);
      });

      it('fills nothing while the form holds two different emails', async () => {
        const second = document.createElement('input');
        second.type = 'email';
        document.body.appendChild(second);
        try {
          await armEntry();
          firePreselectPageview();

          input.value = 'shopper.one@example.com';
          shopperChange(input);
          second.value = 'gift.two@example.com';
          shopperChange(second);
          await settle();
          firePreselectPageview();
          await settle();

          expect(selectPlacementsCalls).toHaveLength(0);
        } finally {
          second.remove();
        }
      });

      it('forgets a held hash once consent drops the kit', async () => {
        await armEntry();
        input.value = 'held.consent@example.com';
        shopperChange(input);
        await waitForCondition(() => hashSha256.mock.calls.length > 0);
        await settle();

        (window as any).mParticle._getActiveForwarders = () => [];
        shopperChange(input);
        (window as any).mParticle._getActiveForwarders = () => [(window as any).mParticle.forwarder];
        firePreselectPageview();
        await settle();

        expect(selectPlacementsCalls).toHaveLength(0);
      });

      it('keeps its held hash when another kit instance sees another shopper', async () => {
        await armEntry();
        input.value = 'own.instance@example.com';
        shopperChange(input);
        await waitForCondition(() => hashSha256.mock.calls.length > 0);
        await settle();

        dropFormEmailHashUnlessFor('another:false');
        firePreselectPageview();

        await waitForCondition(() => selectPlacementsCalls.length > 0);
        expect(selectPlacementsCalls[0].attributes.emailsha256).toBe(sha256Hex('own.instance@example.com'));
      });

      it('forgets a held hash once consent drops a call waiting to go out', async () => {
        await armEntry();
        input.value = 'held.waiting@example.com';
        shopperChange(input);
        await waitForCondition(() => hashSha256.mock.calls.length > 0);
        await settle();
        let finishSearch!: () => void;
        forwarder()._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
          finishSearch = resolve;
        });
        try {
          firePreselectPageview();
          await settle();
          (window as any).mParticle._getActiveForwarders = () => [];
          finishSearch();
          await settle();
          (window as any).mParticle._getActiveForwarders = () => [(window as any).mParticle.forwarder];
          forwarder()._workspaceSearchInFlightPromise = null;
          firePreselectPageview();
          await settle();

          expect(selectPlacementsCalls).toHaveLength(0);
        } finally {
          (window as any).mParticle._getActiveForwarders = () => [(window as any).mParticle.forwarder];
          forwarder()._workspaceSearchInFlightPromise = null;
        }
      });

      describe('when the shopper signs out and keeps the MPID', () => {
        let originalGetCurrentUser: () => unknown;
        let loggedIn: boolean;

        beforeEach(() => {
          loggedIn = true;
          originalGetCurrentUser = (window as any).mParticle.Identity.getCurrentUser;
          (window as any).mParticle.Identity.getCurrentUser = () => ({
            getMPID: () => '123',
            isLoggedIn: () => loggedIn,
            getUserIdentities: () => ({ userIdentities: {} }),
          });
        });

        afterEach(() => {
          (window as any).mParticle.Identity.getCurrentUser = originalGetCurrentUser;
        });

        it('never fills the hash held from before the sign-out, and hashes again once signed out', async () => {
          await armEntry();
          await holdHash('signed.in@example.com');
          loggedIn = false;
          firePreselectPageview();
          await settle();
          expect(selectPlacementsCalls).toHaveLength(0);

          shopperChange(input);
          await waitForCondition(() => selectPlacementsCalls.length > 0);
          expect(hashSha256).toHaveBeenCalledTimes(2);
          expect(selectPlacementsCalls[0].attributes.emailsha256).toBe(sha256Hex('signed.in@example.com'));
        });

        it('drops the held hash when the sign-out reaches the kit', async () => {
          await armEntry();
          await holdHash('signed.in@example.com');
          loggedIn = false;
          (window as any).mParticle.forwarder.onUserIdentified({
            getMPID: () => '123',
            getUserIdentities: () => ({ userIdentities: {} }),
            getAllUserAttributes: () => ({}),
          });
          loggedIn = true;
          firePreselectPageview();
          await settle();

          expect(selectPlacementsCalls).toHaveLength(0);
        });

        it('drops a digest in flight when the sign-out reaches the kit, though the shopper signs back in', async () => {
          let land!: () => void;
          hashSha256.mockImplementation(
            (value: unknown) =>
              new Promise((resolve) => {
                land = () => resolve(sha256Hex(String(value)));
              }),
          );
          await armEntry();
          firePreselectPageview();
          input.value = 'in.flight@example.com';
          shopperChange(input);
          await settle();
          loggedIn = false;
          (window as any).mParticle.forwarder.onUserIdentified({
            getMPID: () => '123',
            getUserIdentities: () => ({ userIdentities: {} }),
            getAllUserAttributes: () => ({}),
          });
          loggedIn = true;
          land();
          await settle();
          firePreselectPageview();
          await settle();

          expect(selectPlacementsCalls).toHaveLength(0);
        });

        it('drops a call that waited across the sign-out, though the same email is committed again', async () => {
          await armEntry();
          await holdHash('same.again@example.com');
          let finishSearch!: () => void;
          forwarder()._workspaceSearchInFlightPromise = new Promise<void>((resolve) => {
            finishSearch = resolve;
          });
          try {
            firePreselectPageview();
            await settle();
            loggedIn = false;
            shopperChange(input);
            await waitForCondition(() => hashSha256.mock.calls.length === 2);
            await settle();
            finishSearch();
            await settle();

            expect(selectPlacementsCalls).toHaveLength(0);
          } finally {
            forwarder()._workspaceSearchInFlightPromise = null;
          }
        });

        it('skips a waiting hashed call once the shopper signs out', async () => {
          await armEntry();
          await holdHash('signed.in@example.com');
          loggedIn = false;
          await sendWaitingCall('signed.in@example.com');

          expect(selectPlacementsCalls).toHaveLength(0);
        });
      });

      describe('when digests settle out of step', () => {
        // Each digest settles only when the test says so.
        const deferHashes = () => {
          const digests: Array<{ value: string; resolve: () => void; reject: () => void }> = [];
          hashSha256.mockImplementation(
            (value: unknown) =>
              new Promise((resolve, reject) =>
                digests.push({
                  value: String(value),
                  resolve: () => resolve(sha256Hex(String(value))),
                  reject: () => reject(new Error('digest failed')),
                }),
              ),
          );
          return digests;
        };

        it('keeps the later email when an earlier digest lands after it', async () => {
          const digests = deferHashes();
          await armEntry();

          input.value = 'first.try@example.com';
          shopperChange(input);
          await settle();
          input.value = 'second.try@example.com';
          shopperChange(input);
          await settle();
          expect(digests.map(({ value }) => value)).toEqual(['first.try@example.com', 'second.try@example.com']);
          digests[1].resolve();
          await settle();
          digests[0].resolve();
          await settle();

          firePreselectPageview();
          await waitForCondition(() => selectPlacementsCalls.length > 0);
          expect(selectPlacementsCalls[0].attributes.emailsha256).toBe(sha256Hex('second.try@example.com'));
        });

        it('hashes again on the next change after a digest fails', async () => {
          const digests = deferHashes();
          await armEntry();
          firePreselectPageview();

          input.value = 'retry.guest@example.com';
          shopperChange(input);
          await settle();
          digests[0].reject();
          await settle();
          expect(selectPlacementsCalls).toHaveLength(0);

          shopperChange(input);
          await settle();
          digests[1].resolve();

          await waitForCondition(() => selectPlacementsCalls.length > 0);
          expect(selectPlacementsCalls[0].attributes.emailsha256).toBe(sha256Hex('retry.guest@example.com'));
        });

        it('sends nothing when consent drops the kit before the digest lands', async () => {
          const digests = deferHashes();
          await armEntry();
          firePreselectPageview();

          input.value = 'consent.guest@example.com';
          shopperChange(input);
          await settle();
          (window as any).mParticle._getActiveForwarders = () => [];
          digests[0].resolve();
          await settle();

          expect(selectPlacementsCalls).toHaveLength(0);
        });

        it('keeps no digest that lands after consent drops the kit', async () => {
          const digests = deferHashes();
          await armEntry();

          input.value = 'late.consent@example.com';
          shopperChange(input);
          await settle();
          (window as any).mParticle._getActiveForwarders = () => [];
          digests[0].resolve();
          await settle();

          // Nothing was kept, so a fire once consent returns waits for a fresh digest.
          (window as any).mParticle._getActiveForwarders = () => [(window as any).mParticle.forwarder];
          firePreselectPageview();
          await settle();
          expect(selectPlacementsCalls).toHaveLength(0);
        });

        it('drops a digest when the user changes before it lands, and hashes again for the new user', async () => {
          const digests = deferHashes();
          await armEntry();
          firePreselectPageview();

          input.value = 'shared.device@example.com';
          shopperChange(input);
          await settle();
          (window as any).mParticle.forwarder.filters.filteredUser = {
            getMPID: () => '456',
            getUserIdentities: () => ({ userIdentities: {} }),
          };
          digests[0].resolve();
          await settle();
          expect(selectPlacementsCalls).toHaveLength(0);

          shopperChange(input);
          await settle();
          expect(digests).toHaveLength(2);
          digests[1].resolve();
          await settle();
          firePreselectPageview();

          await waitForCondition(() => selectPlacementsCalls.length > 0);
          expect(selectPlacementsCalls[0].attributes.emailsha256).toBe(sha256Hex('shared.device@example.com'));
        });
      });

      it('fills nothing on a core without hashSha256', async () => {
        delete (window as any).mParticle.Rokt.hashSha256;
        await armEntry();
        firePreselectPageview();

        input.value = 'guest.oldcore@example.com';
        shopperChange(input);
        await settle();

        expect(selectPlacementsCalls).toHaveLength(0);
        expect((window as any).mParticle.forwarder._preselectState.pending).toHaveLength(1);
      });
    });

    describe('device storage', () => {
      const ACTIVE_FIELD_KEY = `activePreselect:${PRESELECT_ACCOUNT_ID}:${PRESELECT_PATHNAME}`;
      const SENTINEL_VALUE = 'sentinel-value-that-must-not-persist';
      const NO_DEVICE_ID_AS_NORMALIZED_BY_CORE = { noDeviceId: true, noFunctional: true, noTargeting: true };

      const reinitKit = async (launcherOptions?: Record<string, unknown>) => {
        (window as any).mParticle.Rokt.launcherOptions = launcherOptions;
        (window as any).mParticle.Rokt.attachKitCalled = false;
        await (window as any).mParticle.forwarder.init(
          { accountId: PRESELECT_ACCOUNT_ID },
          reportService.cb,
          true,
          null,
          {},
        );
        await waitForCondition(() => (window as any).mParticle.Rokt.attachKitCalled);
        (window as any).mParticle.forwarder.launcher = {
          enablePreselection: true,
          selectPlacements: function (options: any) {
            selectPlacementsCalls.push(options);
          },
        };
      };

      const readDeviceNamespace = (storage: Storage): Record<string, any> | null => {
        const raw = storage.getItem('mp-rokt-kit');
        return raw === null ? null : JSON.parse(raw);
      };

      const dumpDeviceStorage = (): string =>
        [window.localStorage, window.sessionStorage]
          .flatMap((storage) => Object.keys(storage).map((key) => `${key}=${storage.getItem(key)}`))
          .join('\n');

      afterEach(() => {
        setDevicePersistenceDisabled(false);
      });

      it('never writes an attribute value to device storage, only an expiry and a digest', async () => {
        pushPreselectConfig(['loyaltyTier']);
        (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: SENTINEL_VALUE };

        firePreselectPageview();
        await waitForCondition(() => selectPlacementsCalls.length > 0);

        expect(selectPlacementsCalls[0].attributes.loyaltyTier).toBe(SENTINEL_VALUE);
        expect(dumpDeviceStorage()).not.toContain(SENTINEL_VALUE);
        expect(readDeviceNamespace(window.sessionStorage)![ACTIVE_FIELD_KEY]).toEqual({
          expiresAt: expect.any(Number),
          attributesDigest: expect.any(Number),
        });
        expect(readDeviceNamespace(window.localStorage)?.[ACTIVE_FIELD_KEY]).toBeUndefined();
      });

      it('removes preselect records earlier kit versions left in localStorage, keeping page views', async () => {
        const pageViews = [{ pageUrl: 'https://example.com/', sourceMessageId: 'm1', timestamp: 1 }];
        window.localStorage.setItem(
          'mp-rokt-kit',
          JSON.stringify({
            [ACTIVE_FIELD_KEY]: { expiresAt: Date.now() + 60_000, attributes: { loyaltyTier: SENTINEL_VALUE } },
            'activePreselect:another-account:/checkout/abc/review': {
              expiresAt: 1,
              attributes: { email: SENTINEL_VALUE },
            },
            [`pendingPreselect:${PRESELECT_ACCOUNT_ID}`]: {
              expiresAt: 1,
              pathname: PRESELECT_PATHNAME,
              identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
              attributes: { loyaltyTier: SENTINEL_VALUE },
              mpid: '123',
            },
            pageViews,
          }),
        );

        await reinitKit();

        expect(readDeviceNamespace(window.localStorage)).toEqual({ pageViews });
      });

      it.each([
        { label: 'noFunctional', launcherOptions: { noFunctional: true } },
        { label: 'noDeviceId', launcherOptions: NO_DEVICE_ID_AS_NORMALIZED_BY_CORE },
        { label: 'noTargeting', launcherOptions: { noTargeting: true } },
      ])('removes all kit storage left on the device when $label is set', async ({ launcherOptions }) => {
        window.localStorage.setItem(
          'mp-rokt-kit',
          JSON.stringify({ [ACTIVE_FIELD_KEY]: { expiresAt: 1, attributes: { loyaltyTier: SENTINEL_VALUE } } }),
        );
        window.sessionStorage.setItem(
          'mp-rokt-kit',
          JSON.stringify({
            [`pendingPreselect:${PRESELECT_ACCOUNT_ID}`]: {
              expiresAt: Date.now() + 60_000,
              pathname: PRESELECT_PATHNAME,
              identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
              attributes: { loyaltyTier: SENTINEL_VALUE },
              mpid: '123',
            },
          }),
        );

        await reinitKit(launcherOptions);

        expect(window.localStorage.getItem('mp-rokt-kit')).toBeNull();
        expect(window.sessionStorage.getItem('mp-rokt-kit')).toBeNull();
      });

      it.each(['noDeviceId', 'noDeviceID'])('keeps storage off the device under raw %s', async (flag) => {
        await reinitKit({ [flag]: true });

        expect(isDevicePersistenceDisabled()).toBe(true);
      });

      // noFunctional alone, since noDeviceId also sets noTargeting, which stops the pageview
      // before anything is stored and so could not exercise the in-memory backends.
      it('writes nothing to the device when noFunctional is set', async () => {
        await reinitKit({ noFunctional: true });
        pushPreselectConfig(['loyaltyTier']);
        (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: SENTINEL_VALUE };
        window.history.pushState({}, '', `${PRESELECT_PATHNAME}?utm_source=test-source`);

        firePreselectPageview();
        firePreselectPageview();
        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(dumpDeviceStorage()).toBe('');
      });

      it('keeps page views and the dedupe working in page memory under noFunctional', async () => {
        await reinitKit({ noFunctional: true });
        pushPreselectConfig(['loyaltyTier']);
        (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'gold' };

        firePreselectPageview();
        await waitForCondition(() => selectPlacementsCalls.length > 0);
        firePreselectPageview();
        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(selectPlacementsCalls).toHaveLength(1);
        expect(JSON.parse(selectPlacementsCalls[0].attributes.page_events)).toHaveLength(1);
      });

      it('clears page views held in page memory when a re-init turns noTargeting on', async () => {
        await reinitKit({ noFunctional: true });
        firePreselectPageview();
        expect(readNamespacedField(STORAGE_NAMESPACE_KEY, 'pageViews')).toHaveLength(1);

        await reinitKit({ noFunctional: true, noTargeting: true });

        expect(readNamespacedField(STORAGE_NAMESPACE_KEY, 'pageViews')).toBeUndefined();
      });

      it('keeps storage off the device under noFunctional even when init fails part way', async () => {
        (window as any).mParticle.Rokt.launcherOptions = { noFunctional: true };
        Object.defineProperty((window as any).mParticle.Rokt, 'domain', {
          configurable: true,
          get: () => {
            throw new Error('domain unavailable');
          },
        });

        expect(() =>
          (window as any).mParticle.forwarder.init(
            { accountId: PRESELECT_ACCOUNT_ID },
            reportService.cb,
            true,
            null,
            {},
          ),
        ).toThrow('domain unavailable');
        window.history.pushState({}, '', `${PRESELECT_PATHNAME}?utm_source=test-source`);
        firePreselectPageview();

        expect(dumpDeviceStorage()).toBe('');
      });

      it('does not recover a pending snapshot once targeting is disabled', async () => {
        pushPreselectConfig(['loyaltyTier']);
        await reinitKit({ noTargeting: true });
        // Seeded after init so the init-time wipe cannot be what stops the recovery.
        window.sessionStorage.setItem(
          'mp-rokt-kit',
          JSON.stringify({
            [`pendingPreselect:${PRESELECT_ACCOUNT_ID}`]: {
              expiresAt: Date.now() + 60_000,
              pathname: PRESELECT_PATHNAME,
              identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
              attributes: { loyaltyTier: 'gold' },
              mpid: '123',
            },
          }),
        );

        forwarder().setUserAttribute('loyaltyTier', 'gold');

        expect(selectPlacementsCalls).toHaveLength(0);
        expect(window.sessionStorage.getItem('mp-rokt-kit')).toBeNull();
      });

      it('clears the active-preselect record on logout', async () => {
        pushPreselectConfig(['loyaltyTier']);
        (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'gold' };
        firePreselectPageview();
        await waitForCondition(() => selectPlacementsCalls.length > 0);

        (window as any).mParticle.forwarder.onLogoutComplete({
          getAllUserAttributes: () => ({}),
          getMPID: () => '456',
        });

        expect(readDeviceNamespace(window.sessionStorage)?.[ACTIVE_FIELD_KEY]).toBeUndefined();
      });

      it('clears the active-preselect record at session end', async () => {
        pushPreselectConfig(['loyaltyTier']);
        (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'gold' };
        firePreselectPageview();
        await waitForCondition(() => selectPlacementsCalls.length > 0);

        (window as any).mParticle.forwarder.process({
          EventName: 'Session End',
          EventCategory: EventType.Unknown,
          EventDataType: MessageType.SessionEnd,
          EventAttributes: {},
        });

        expect(readDeviceNamespace(window.sessionStorage)?.[ACTIVE_FIELD_KEY]).toBeUndefined();
      });
    });

    it('does not fire when there is no config entry for the current account/pathname', () => {
      (window as any).mParticle.forwarder.process({
        EventName: 'Some Other Page',
        EventCategory: EventType.Unknown,
        EventDataType: MessageType.PageView,
        EventAttributes: {},
      });

      expect(selectPlacementsCalls).toHaveLength(0);
    });

    it('does not fire when the current user has no valid identity', () => {
      pushPreselectConfig(['loyaltyTier']);
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };
      (window as any).mParticle.forwarder.filters.filteredUser = {
        getMPID: function () {
          return '123';
        },
        getUserIdentities: function () {
          return { userIdentities: {} };
        },
      };

      firePreselectPageview();

      expect(selectPlacementsCalls).toHaveLength(0);
    });

    it('does not fire when a configured attribute is missing from both event and user attributes', () => {
      pushPreselectConfig(['loyaltyTier', 'missingAttr']);
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };

      firePreselectPageview();

      expect(selectPlacementsCalls).toHaveLength(0);
    });

    it('does not log the customer-facing selectPlacements event for a preselect dispatch, but does for a normal one', async () => {
      pushPreselectConfig(['loyaltyTier']);
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };

      firePreselectPageview();

      await waitForCondition(() => selectPlacementsCalls.length > 0);
      await Promise.resolve();
      await Promise.resolve();
      expect(mParticle.loggedEvents).toHaveLength(0);

      await (window as any).mParticle.forwarder.selectPlacements({ attributes: { test: 'test' } });
      await waitForCondition(() => mParticle.loggedEvents.length > 0);
      expect(mParticle.loggedEvents[0].eventName).toBe('selectPlacements');
    });

    it('queues the preselect dispatch when the kit is not ready, and fires it once the launcher attaches', async () => {
      pushPreselectConfig(['loyaltyTier']);
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };

      (window as any).mParticle.forwarder.isInitialized = false;
      (window as any).mParticle.forwarder.launcher = null;

      firePreselectPageview();

      expect(selectPlacementsCalls).toHaveLength(0);
      expect((window as any).mParticle.forwarder._preselectState.pending).toHaveLength(1);

      (window as any).mParticle.forwarder.isInitialized = true;
      (window as any).mParticle.forwarder.launcher = {
        enablePreselection: true,
        selectPlacements: function (options: any) {
          selectPlacementsCalls.push(options);
        },
      };
      (window as any).mParticle.forwarder.flushPendingPreselectDispatches();

      await waitForCondition(() => selectPlacementsCalls.length > 0);
      expect(selectPlacementsCalls[0].preselect).toBe(true);
      expect((window as any).mParticle.forwarder._preselectState.pending).toHaveLength(0);
    });

    it('drops a queued preselect at flush, rather than firing it, if the user has navigated to a different page since', async () => {
      pushPreselectConfig(['loyaltyTier']);
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };

      (window as any).mParticle.forwarder.isInitialized = false;
      (window as any).mParticle.forwarder.launcher = null;

      firePreselectPageview();

      expect(selectPlacementsCalls).toHaveLength(0);
      expect((window as any).mParticle.forwarder._preselectState.pending).toHaveLength(1);

      window.history.pushState({}, '', '/some-other-page');

      (window as any).mParticle.forwarder.isInitialized = true;
      (window as any).mParticle.forwarder.launcher = {
        enablePreselection: true,
        selectPlacements: function (options: any) {
          selectPlacementsCalls.push(options);
        },
      };
      (window as any).mParticle.forwarder.flushPendingPreselectDispatches();

      expect(selectPlacementsCalls).toHaveLength(0);
      expect((window as any).mParticle.forwarder._preselectState.pending).toHaveLength(0);

      window.history.pushState({}, '', PRESELECT_PATHNAME);
    });

    it('does not recover from storage either, on the same SPA route change, even once any pending microtasks settle', async () => {
      pushPreselectConfig(['loyaltyTier']);
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };

      (window as any).mParticle.forwarder.isInitialized = false;
      (window as any).mParticle.forwarder.launcher = null;

      firePreselectPageview();
      expect((window as any).mParticle.forwarder._preselectState.pending).toHaveLength(1);

      // Same JS instance and in-memory queue as the pageview above, just a client-side
      // route change before the launcher attaches — not a full navigation.
      window.history.pushState({}, '', '/some-other-page');

      (window as any).mParticle.forwarder.isInitialized = true;
      (window as any).mParticle.forwarder.launcher = {
        enablePreselection: true,
        selectPlacements: function (options: any) {
          selectPlacementsCalls.push(options);
        },
      };
      (window as any).mParticle.forwarder.flushPendingPreselectDispatches();

      await new Promise((resolve) => setTimeout(resolve, 10));
      expect(selectPlacementsCalls).toHaveLength(0);

      window.history.pushState({}, '', PRESELECT_PATHNAME);
    });

    it('recovers a not-ready preselect from storage even with an empty in-memory queue, as on a fresh page load', async () => {
      pushPreselectConfig(['loyaltyTier']);
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };

      (window as any).mParticle.forwarder.isInitialized = false;
      (window as any).mParticle.forwarder.launcher = null;

      firePreselectPageview();

      expect(selectPlacementsCalls).toHaveLength(0);
      expect((window as any).mParticle.forwarder._preselectState.pending).toHaveLength(1);

      // Simulates a full navigation: a new page, an empty in-memory queue, a different URL.
      (window as any).mParticle.forwarder._preselectState.pending = [];
      window.history.pushState({}, '', '/some-other-page');

      (window as any).mParticle.forwarder.isInitialized = true;
      (window as any).mParticle.forwarder.launcher = {
        enablePreselection: true,
        selectPlacements: function (options: any) {
          selectPlacementsCalls.push(options);
        },
      };
      (window as any).mParticle.forwarder.flushPendingPreselectDispatches();

      await waitForCondition(() => selectPlacementsCalls.length > 0);
      expect(selectPlacementsCalls[0].preselect).toBe(true);
      expect(selectPlacementsCalls[0].attributes.loyaltyTier).toBe('from-user-attrs');
      expect(selectPlacementsCalls[0].identifier).toBe(PRESELECT_TARGET_PAGE_IDENTIFIER);

      window.history.pushState({}, '', PRESELECT_PATHNAME);
    });

    it('keeps normal selection available after rejecting an incomplete recovered preselect', async () => {
      const keys = ['loyaltyTier', 'totalprice', 'cartItems'];
      const attributes = {
        loyaltyTier: 'gold',
        totalprice: 25,
        cartItems: '[{"sku":"test-item","quantity":1}]',
      };
      pushPreselectConfig(keys);
      const service = (window as any).mParticle.forwarder;
      service.isInitialized = false;
      service.launcher = null;

      firePreselectPageview(attributes);
      expect(selectPlacementsCalls).toHaveLength(0);
      const snapshot = window.sessionStorage.getItem(STORAGE_NAMESPACE_KEY);
      expect(snapshot).toContain('"loyaltyTier":"gold"');
      expect(snapshot).not.toContain('totalprice');
      expect(snapshot).not.toContain('test-item');

      service._preselectState.pending = [];
      (window as any).mParticle._Store.localSessionAttributes = {};
      window.history.pushState({}, '', '/some-other-page');
      service.isInitialized = true;
      service.launcher = {
        enablePreselection: true,
        selectPlacements: (options: unknown) => selectPlacementsCalls.push(options),
      };

      service.flushPendingPreselectDispatches();
      await Promise.resolve();
      expect(selectPlacementsCalls).toHaveLength(0);

      await service.selectPlacements({
        attributes,
        identifier: PRESELECT_TARGET_PAGE_IDENTIFIER,
      });

      expect(selectPlacementsCalls).toHaveLength(1);
      expect(selectPlacementsCalls[0].preselect).not.toBe(true);
      expect(selectPlacementsCalls[0].attributes).toMatchObject(attributes);
      expect(selectPlacementsCalls[0].cacheMatchKeys).toEqual(keys);
    });

    it('does not recover the same persisted preselect twice', async () => {
      pushPreselectConfig(['loyaltyTier']);
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };

      (window as any).mParticle.forwarder.isInitialized = false;
      (window as any).mParticle.forwarder.launcher = null;

      firePreselectPageview();
      (window as any).mParticle.forwarder._preselectState.pending = [];

      (window as any).mParticle.forwarder.isInitialized = true;
      (window as any).mParticle.forwarder.launcher = {
        enablePreselection: true,
        selectPlacements: function (options: any) {
          selectPlacementsCalls.push(options);
        },
      };
      (window as any).mParticle.forwarder.flushPendingPreselectDispatches();
      await waitForCondition(() => selectPlacementsCalls.length > 0);

      (window as any).mParticle.forwarder.flushPendingPreselectDispatches();

      expect(selectPlacementsCalls).toHaveLength(1);
    });

    it('does not persist a not-ready attempt when a required attribute is missing', async () => {
      pushPreselectConfig(['loyaltyTier']);

      (window as any).mParticle.forwarder.isInitialized = false;
      (window as any).mParticle.forwarder.launcher = null;

      firePreselectPageview();
      (window as any).mParticle.forwarder._preselectState.pending = [];

      (window as any).mParticle.forwarder.isInitialized = true;
      (window as any).mParticle.forwarder.launcher = {
        enablePreselection: true,
        selectPlacements: function (options: any) {
          selectPlacementsCalls.push(options);
        },
      };
      (window as any).mParticle.forwarder.flushPendingPreselectDispatches();

      expect(selectPlacementsCalls).toHaveLength(0);
    });

    it('does not recover a persisted preselect after a SESSION_END in between', async () => {
      pushPreselectConfig(['loyaltyTier']);
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };

      (window as any).mParticle.forwarder.isInitialized = false;
      (window as any).mParticle.forwarder.launcher = null;

      firePreselectPageview();
      (window as any).mParticle.forwarder._preselectState.pending = [];

      (window as any).mParticle.forwarder.process({
        EventName: 'Session End',
        EventCategory: EventType.Unknown,
        EventDataType: MessageType.SessionEnd,
        EventAttributes: {},
      });

      (window as any).mParticle.forwarder.isInitialized = true;
      (window as any).mParticle.forwarder.launcher = {
        enablePreselection: true,
        selectPlacements: function (options: any) {
          selectPlacementsCalls.push(options);
        },
      };
      (window as any).mParticle.forwarder.flushPendingPreselectDispatches();

      expect(selectPlacementsCalls).toHaveLength(0);
    });

    it('clears a persisted preselect at a SESSION_END after targeting turns off', async () => {
      pushPreselectConfig(['loyaltyTier']);
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };

      (window as any).mParticle.forwarder.isInitialized = false;
      (window as any).mParticle.forwarder.launcher = null;

      firePreselectPageview();
      (window as any).mParticle.forwarder._preselectState.pending = [];
      expect(window.sessionStorage.getItem(STORAGE_NAMESPACE_KEY) ?? '').toContain('pendingPreselect:');

      (window as any).mParticle.Rokt.launcherOptions = { noTargeting: true };
      (window as any).mParticle.forwarder.process({
        EventName: 'Session End',
        EventCategory: EventType.Unknown,
        EventDataType: MessageType.SessionEnd,
        EventAttributes: {},
      });

      expect(window.sessionStorage.getItem(STORAGE_NAMESPACE_KEY) ?? '').not.toContain('pendingPreselect:');

      // Back on for the flush, since a flush with targeting off never dispatches either way.
      (window as any).mParticle.Rokt.launcherOptions = {};
      (window as any).mParticle.forwarder.isInitialized = true;
      (window as any).mParticle.forwarder.launcher = {
        enablePreselection: true,
        selectPlacements: function (options: any) {
          selectPlacementsCalls.push(options);
        },
      };
      (window as any).mParticle.forwarder.flushPendingPreselectDispatches();
      await new Promise((resolve) => setTimeout(resolve, 10));

      expect(selectPlacementsCalls).toHaveLength(0);
    });

    it('clears the active-preselect record at a SESSION_END after targeting turns off', async () => {
      pushPreselectConfig(['loyaltyTier']);
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'gold' };
      firePreselectPageview();
      await waitForCondition(() => selectPlacementsCalls.length > 0);
      expect(window.sessionStorage.getItem(STORAGE_NAMESPACE_KEY) ?? '').toContain('activePreselect:');

      (window as any).mParticle.Rokt.launcherOptions = { noTargeting: true };
      (window as any).mParticle.forwarder.process({
        EventName: 'Session End',
        EventCategory: EventType.Unknown,
        EventDataType: MessageType.SessionEnd,
        EventAttributes: {},
      });

      expect(window.sessionStorage.getItem(STORAGE_NAMESPACE_KEY) ?? '').not.toContain('activePreselect:');

      // A surviving record would dedupe this same-attribute fire in the next session.
      (window as any).mParticle.Rokt.launcherOptions = {};
      firePreselectPageview();

      await waitForCondition(() => selectPlacementsCalls.length > 1);
      expect(selectPlacementsCalls[1].preselect).toBe(true);
    });

    it('clears page views and UTM params at a SESSION_END after targeting turns off', () => {
      window.history.pushState({}, '', `${PRESELECT_PATHNAME}?utm_source=test-source`);
      firePreselectPageview();
      // Both use the default (localStorage) backend, not sessionStorage.
      expect(readNamespacedField(STORAGE_NAMESPACE_KEY, 'pageViews')).toHaveLength(1);
      expect(readNamespacedField(STORAGE_NAMESPACE_KEY, 'utmParams')).toEqual({ utm_source: 'test-source' });

      (window as any).mParticle.Rokt.launcherOptions = { noTargeting: true };
      (window as any).mParticle.forwarder.process({
        EventName: 'Session End',
        EventCategory: EventType.Unknown,
        EventDataType: MessageType.SessionEnd,
        EventAttributes: {},
      });

      expect(readNamespacedField(STORAGE_NAMESPACE_KEY, 'pageViews')).toBeUndefined();
      expect(readNamespacedField(STORAGE_NAMESPACE_KEY, 'utmParams')).toBeUndefined();
    });

    it('does not recover a persisted preselect after onLogoutComplete, even if the same mpid signs back in', async () => {
      pushPreselectConfig(['loyaltyTier']);
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };

      (window as any).mParticle.forwarder.isInitialized = false;
      (window as any).mParticle.forwarder.launcher = null;

      firePreselectPageview();
      (window as any).mParticle.forwarder._preselectState.pending = [];

      // Cleared here specifically, not just via the mpid check at recovery: the same mpid
      // ('123', from beforeEach's filters) signs back in below, so if clearing on logout
      // didn't happen, the mpid check alone would let this recover.
      (window as any).mParticle.forwarder.onLogoutComplete({
        getAllUserAttributes: function () {
          return {};
        },
        getMPID: function () {
          return '123';
        },
      });

      (window as any).mParticle.forwarder.isInitialized = true;
      (window as any).mParticle.forwarder.launcher = {
        enablePreselection: true,
        selectPlacements: function (options: any) {
          selectPlacementsCalls.push(options);
        },
      };
      (window as any).mParticle.forwarder.flushPendingPreselectDispatches();

      expect(selectPlacementsCalls).toHaveLength(0);
    });

    it('queues rather than drops the attempt when identity is not yet known at enqueue time, and re-evaluates it at flush', async () => {
      pushPreselectConfig(['loyaltyTier']);
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };

      (window as any).mParticle.forwarder.isInitialized = false;
      (window as any).mParticle.forwarder.launcher = null;
      (window as any).mParticle.forwarder.filters = {};

      firePreselectPageview();

      expect(selectPlacementsCalls).toHaveLength(0);
      expect((window as any).mParticle.forwarder._preselectState.pending).toHaveLength(1);

      (window as any).mParticle.forwarder.isInitialized = true;
      (window as any).mParticle.forwarder.launcher = {
        enablePreselection: true,
        selectPlacements: function (options: any) {
          selectPlacementsCalls.push(options);
        },
      };
      (window as any).mParticle.forwarder.filters = {
        filteredUser: {
          getMPID: function () {
            return '123';
          },
          getUserIdentities: function () {
            return { userIdentities: { email: 'test@example.com' } };
          },
        },
      };

      (window as any).mParticle.forwarder.flushPendingPreselectDispatches();

      await waitForCondition(() => selectPlacementsCalls.length > 0);
      expect(selectPlacementsCalls[0].preselect).toBe(true);
      expect((window as any).mParticle.forwarder._preselectState.pending).toHaveLength(0);
    });

    it('logs a hit diagnostic when preselect fires', async () => {
      pushPreselectConfig(['loyaltyTier']);
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };

      const logPlacementDiagnosticSpy = vi.spyOn(
        (window as any).mParticle.forwarder.loggingService,
        'logPlacementDiagnostic',
      );

      firePreselectPageview();

      expect(logPlacementDiagnosticSpy).toHaveBeenCalledWith(
        expect.objectContaining({ code: 'PRESELECT_FIRED', message: expect.stringContaining('reason=fired') }),
      );

      await waitForCondition(() => selectPlacementsCalls.length > 0);
      logPlacementDiagnosticSpy.mockRestore();
    });

    it('reports no queued diagnostic while the kit is not ready, then fires once the launcher attaches', () => {
      pushPreselectConfig(['loyaltyTier']);
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };

      const attachedLauncher = forwarder().launcher;
      forwarder().isInitialized = false;
      forwarder().launcher = null;

      const logPlacementDiagnosticSpy = vi.spyOn(forwarder().loggingService, 'logPlacementDiagnostic');

      firePreselectPageview();

      expect(logPlacementDiagnosticSpy).not.toHaveBeenCalledWith(
        expect.objectContaining({ code: 'PRESELECT_QUEUED' }),
      );
      expect(logPlacementDiagnosticSpy).not.toHaveBeenCalledWith(expect.objectContaining({ code: 'PRESELECT_FIRED' }));

      forwarder().isInitialized = true;
      forwarder().launcher = attachedLauncher;
      forwarder().setUserAttribute('loyaltyTier', 'from-user-attrs');

      expect(logPlacementDiagnosticSpy).not.toHaveBeenCalledWith(
        expect.objectContaining({ code: 'PRESELECT_QUEUED' }),
      );
      expect(logPlacementDiagnosticSpy).toHaveBeenCalledWith(expect.objectContaining({ code: 'PRESELECT_FIRED' }));
      logPlacementDiagnosticSpy.mockRestore();
    });

    it('never reports a queued diagnostic for a not-ready pageview that turns out to be outside the rollout', () => {
      pushPreselectConfig(['loyaltyTier']);
      forwarder().userAttributes = { loyaltyTier: 'from-user-attrs' };

      const attachedLauncher = forwarder().launcher!;
      attachedLauncher.enablePreselection = false;
      forwarder().isInitialized = false;
      forwarder().launcher = null;

      const logPlacementDiagnosticSpy = vi.spyOn(forwarder().loggingService, 'logPlacementDiagnostic');

      firePreselectPageview();

      forwarder().isInitialized = true;
      forwarder().launcher = attachedLauncher;
      forwarder().setUserAttribute('loyaltyTier', 'from-user-attrs');

      expect(logPlacementDiagnosticSpy).not.toHaveBeenCalledWith(
        expect.objectContaining({ code: 'PRESELECT_QUEUED' }),
      );
      expect(selectPlacementsCalls).toHaveLength(0);
      logPlacementDiagnosticSpy.mockRestore();
    });

    it('logs a miss diagnostic when there is no valid identity', () => {
      pushPreselectConfig(['loyaltyTier']);
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };
      (window as any).mParticle.forwarder.filters.filteredUser = {
        getMPID: function () {
          return '123';
        },
        getUserIdentities: function () {
          return { userIdentities: {} };
        },
      };

      const logPlacementDiagnosticSpy = vi.spyOn(
        (window as any).mParticle.forwarder.loggingService,
        'logPlacementDiagnostic',
      );

      firePreselectPageview();

      expect(logPlacementDiagnosticSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          code: 'PRESELECT_MISSED',
          message: expect.stringContaining('reason=no_valid_identity'),
        }),
      );
      logPlacementDiagnosticSpy.mockRestore();
    });

    it("compares the kit's user with mParticle's current user when there is no valid identity", () => {
      pushPreselectConfig(['loyaltyTier']);
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };
      (window as any).mParticle.forwarder.filters.filteredUser = {
        getMPID: function () {
          return '0';
        },
        getUserIdentities: function () {
          return { userIdentities: {} };
        },
      };
      const originalGetCurrentUser = (window as any).mParticle.Identity.getCurrentUser;
      (window as any).mParticle.Identity.getCurrentUser = () => ({
        getMPID: () => '123',
        getUserIdentities: () => ({ userIdentities: { email: 'test@example.com' } }),
      });

      const logPlacementDiagnosticSpy = vi.spyOn(
        (window as any).mParticle.forwarder.loggingService,
        'logPlacementDiagnostic',
      );

      try {
        firePreselectPageview();

        expect(logPlacementDiagnosticSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            code: 'PRESELECT_MISSED',
            message: expect.stringContaining(
              '[reason=no_valid_identity] [identity_reason=mpid_mismatch] [kit_identity_types=none] [current_identity_types=email] [mpid_match=false]',
            ),
          }),
        );
      } finally {
        (window as any).mParticle.Identity.getCurrentUser = originalGetCurrentUser;
        logPlacementDiagnosticSpy.mockRestore();
      }
    });

    it('requeues on a guest pageview with no identity, and fires once onUserIdentified reports a real identity', async () => {
      pushPreselectConfig(['loyaltyTier']);
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: 'from-user-attrs' };
      (window as any).mParticle.forwarder.filters.filteredUser = {
        getMPID: function () {
          return '0';
        },
        getUserIdentities: function () {
          return { userIdentities: {} };
        },
      };

      firePreselectPageview();

      expect(selectPlacementsCalls).toHaveLength(0);
      expect((window as any).mParticle.forwarder._preselectState.pending).toHaveLength(1);

      (window as any).mParticle.forwarder.onUserIdentified({
        getMPID: function () {
          return '123';
        },
        getUserIdentities: function () {
          return { userIdentities: { email: 'guest@example.com' } };
        },
        getAllUserAttributes: function () {
          return { loyaltyTier: 'from-user-attrs' };
        },
      });

      await waitForCondition(() => selectPlacementsCalls.length > 0);
      expect(selectPlacementsCalls[0].preselect).toBe(true);
      expect((window as any).mParticle.forwarder._preselectState.pending).toHaveLength(0);
    });

    it('logs a miss diagnostic naming the missing attribute key', () => {
      pushPreselectConfig(['loyaltyTier']);

      const logPlacementDiagnosticSpy = vi.spyOn(
        (window as any).mParticle.forwarder.loggingService,
        'logPlacementDiagnostic',
      );

      firePreselectPageview();

      expect(logPlacementDiagnosticSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          code: 'PRESELECT_MISSED',
          message: expect.stringContaining('reason=missing_attribute:loyaltyTier'),
        }),
      );
      logPlacementDiagnosticSpy.mockRestore();
    });

    it('logs a miss diagnostic for every missing attribute key, not just the first', () => {
      pushPreselectConfig(['loyaltyTier', 'missingAttr']);

      const logPlacementDiagnosticSpy = vi.spyOn(
        (window as any).mParticle.forwarder.loggingService,
        'logPlacementDiagnostic',
      );

      firePreselectPageview();

      expect(logPlacementDiagnosticSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          code: 'PRESELECT_MISSED',
          message: expect.stringContaining('reason=missing_attribute:loyaltyTier'),
        }),
      );
      expect(logPlacementDiagnosticSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          code: 'PRESELECT_MISSED',
          message: expect.stringContaining('reason=missing_attribute:missingAttr'),
        }),
      );
      expect(selectPlacementsCalls).toHaveLength(0);
      logPlacementDiagnosticSpy.mockRestore();
    });

    it('caps the pending queue at one entry per pathname when a required attribute never arrives', () => {
      pushPreselectConfig(['neverArrives']);

      firePreselectPageview();
      firePreselectPageview();
      firePreselectPageview();
      firePreselectPageview();
      firePreselectPageview();

      expect((window as any).mParticle.forwarder._preselectState.pending).toHaveLength(1);
      expect(selectPlacementsCalls).toHaveLength(0);
    });

    it('treats an empty-string attribute value as missing, not present', () => {
      pushPreselectConfig(['loyaltyTier']);
      (window as any).mParticle.forwarder.userAttributes = { loyaltyTier: '' };

      const logPlacementDiagnosticSpy = vi.spyOn(
        (window as any).mParticle.forwarder.loggingService,
        'logPlacementDiagnostic',
      );

      firePreselectPageview();

      expect(logPlacementDiagnosticSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          code: 'PRESELECT_MISSED',
          message: expect.stringContaining('reason=missing_attribute:loyaltyTier'),
        }),
      );
      expect(selectPlacementsCalls).toHaveLength(0);
      logPlacementDiagnosticSpy.mockRestore();
    });
  });

  describe('#_setRoktSessionId', () => {
    let setIntegrationAttributeCalls: any[];

    beforeEach(() => {
      setIntegrationAttributeCalls = [];
      (window as any).Rokt = new (MockRoktForwarder as any)();
      (window as any).mParticle.Rokt = (window as any).Rokt;
      (window as any).mParticle.Rokt.attachKitCalled = false;
      (window as any).mParticle.Rokt.attachKit = async (kit: any) => {
        (window as any).mParticle.Rokt.attachKitCalled = true;
        (window as any).mParticle.Rokt.kit = kit;
        Promise.resolve();
      };
      (window as any).mParticle.Rokt.setLocalSessionAttribute = function (key: any, value: any) {
        (window as any).mParticle._Store.localSessionAttributes[key] = value;
      };
      (window as any).mParticle.Rokt.getLocalSessionAttributes = function () {
        return (window as any).mParticle._Store.localSessionAttributes;
      };
      (window as any).mParticle.Rokt.filters = {
        userAttributeFilters: [],
        filterUserAttributes: function (attributes: any) {
          return attributes;
        },
        filteredUser: {
          getMPID: function () {
            return '123';
          },
        },
      };
      (window as any).mParticle.getInstance = function () {
        return {
          setIntegrationAttribute: function (id: any, attrs: any) {
            setIntegrationAttributeCalls.push({
              id: id,
              attrs: attrs,
            });
          },
        };
      };
    });

    afterEach(() => {
      delete (window as any).mParticle.getInstance;
      (window as any).mParticle.forwarder.isInitialized = false;
      (window as any).mParticle.Rokt.attachKitCalled = false;
    });

    function createMockSelection(sessionId: any) {
      return {
        context: {
          sessionId: sessionId ? Promise.resolve(sessionId) : Promise.resolve(''),
        },
      };
    }

    function setupLauncherWithSelection(mockSelection: any) {
      (window as any).Rokt.createLauncher = async function (_options: any) {
        return Promise.resolve({
          selectPlacements: function () {
            return Promise.resolve(mockSelection);
          },
        });
      };
    }

    it('should set integration attribute when session ID is available via context', async () => {
      const mockSelection = createMockSelection('rokt-session-abc');
      setupLauncherWithSelection(mockSelection);

      await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

      await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);

      await (window as any).mParticle.forwarder.selectPlacements({
        identifier: 'test-placement',
        attributes: {},
      });

      await waitForCondition(() => setIntegrationAttributeCalls.length > 0);

      expect(setIntegrationAttributeCalls.length).toBe(1);
      expect(setIntegrationAttributeCalls[0].id).toBe(181);
      expect(setIntegrationAttributeCalls[0].attrs).toEqual({
        roktSessionId: 'rokt-session-abc',
      });
    });

    it('should not set integration attribute when session ID is empty', async () => {
      const mockSelection = createMockSelection('');
      setupLauncherWithSelection(mockSelection);

      await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

      await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);

      await (window as any).mParticle.forwarder.selectPlacements({
        identifier: 'test-placement',
        attributes: {},
      });

      // Give time for any async operations to settle
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(setIntegrationAttributeCalls.length).toBe(0);
    });

    it('should not throw when mParticle.getInstance is unavailable', async () => {
      const mockSelection = createMockSelection('rokt-session-abc');
      setupLauncherWithSelection(mockSelection);
      delete (window as any).mParticle.getInstance;

      await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

      await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);

      // Should not throw
      await (window as any).mParticle.forwarder.selectPlacements({
        identifier: 'test-placement',
        attributes: {},
      });

      // Give time for async operations
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(setIntegrationAttributeCalls.length).toBe(0);
    });

    it('should return the selection promise to callers', async () => {
      const mockSelection = createMockSelection('rokt-session-abc');
      setupLauncherWithSelection(mockSelection);

      await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

      await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);

      const result = await (window as any).mParticle.forwarder.selectPlacements({
        identifier: 'test-placement',
        attributes: {},
      });

      expect(result).toBe(mockSelection);
    });

    it('should not set integration attribute for a preselect selection', async () => {
      const mockSelection = createMockSelection('rokt-session-abc');
      setupLauncherWithSelection(mockSelection);

      await (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

      await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);

      await (window as any).mParticle.forwarder.selectPlacements({
        identifier: 'test-placement',
        attributes: {},
        preselect: true,
      });

      // Give time for any async operations to settle
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(setIntegrationAttributeCalls.length).toBe(0);
    });
  });

  describe('#parseSettingsString', () => {
    it('should parse null values in a settings string appropriately', () => {
      const settingsString =
        '[{&quot;jsmap&quot;:null,&quot;map&quot;:&quot;f.name&quot;,&quot;maptype&quot;:&quot;UserAttributeClass.Name&quot;,&quot;value&quot;:&quot;firstname&quot;},{&quot;jsmap&quot;:null,&quot;map&quot;:&quot;last_name&quot;,&quot;maptype&quot;:&quot;UserAttributeClass.Name&quot;,&quot;value&quot;:&quot;lastname&quot;}]';

      expect((window as any).mParticle.forwarder.testHelpers.parseSettingsString(settingsString)).toEqual([
        {
          jsmap: null,
          map: 'f.name',
          maptype: 'UserAttributeClass.Name',
          value: 'firstname',
        },
        {
          jsmap: null,
          map: 'last_name',
          maptype: 'UserAttributeClass.Name',
          value: 'lastname',
        },
      ]);
    });

    it('should convert jmap and map number values to stringified numbers when parsed', () => {
      const settingsString =
        '[{&quot;jsmap&quot;:&quot;-1484452948&quot;,&quot;map&quot;:&quot;-5208850776883573773&quot;,&quot;maptype&quot;:&quot;EventClass.Id&quot;,&quot;value&quot;:&quot;abc&quot;},{&quot;jsmap&quot;:&quot;1838502119&quot;,&quot;map&quot;:&quot;1324617889422969328&quot;,&quot;maptype&quot;:&quot;EventClass.Id&quot;,&quot;value&quot;:&quot;bcd&quot;},{&quot;jsmap&quot;:&quot;-355458063&quot;,&quot;map&quot;:&quot;5878452521714063084&quot;,&quot;maptype&quot;:&quot;EventClass.Id&quot;,&quot;value&quot;:&quot;card_viewed_test&quot;}]';

      expect((window as any).mParticle.forwarder.testHelpers.parseSettingsString(settingsString)).toEqual([
        {
          jsmap: '-1484452948',
          map: '-5208850776883573773',
          maptype: 'EventClass.Id',
          value: 'abc',
        },
        {
          jsmap: '1838502119',
          map: '1324617889422969328',
          maptype: 'EventClass.Id',
          value: 'bcd',
        },
        {
          jsmap: '-355458063',
          map: '5878452521714063084',
          maptype: 'EventClass.Id',
          value: 'card_viewed_test',
        },
      ]);
    });

    it('returns an empty array if the settings string is empty', () => {
      const settingsString = '';

      expect((window as any).mParticle.forwarder.testHelpers.parseSettingsString(settingsString)).toEqual([]);
    });

    it('returns an empty array if the settings string is not a valid JSON', () => {
      const settingsString = 'not a valid JSON';

      expect((window as any).mParticle.forwarder.testHelpers.parseSettingsString(settingsString)).toEqual([]);
    });
  });

  describe('#isSelectPlacementsAttributePersistenceDenied', () => {
    it('should identify denylisted attributes case-insensitively', () => {
      expect(isSelectPlacementsAttributePersistenceDenied('confirmationref')).toBe(true);
      expect(isSelectPlacementsAttributePersistenceDenied('confirmationRef')).toBe(true);
      expect(isSelectPlacementsAttributePersistenceDenied('CONFIRMATIONREF')).toBe(true);
      expect(isSelectPlacementsAttributePersistenceDenied('paymentServiceProvider')).toBe(true);
      expect(isSelectPlacementsAttributePersistenceDenied('cartItems')).toBe(true);
      expect(isSelectPlacementsAttributePersistenceDenied('rokt.preselectdefaulted')).toBe(true);
      expect(isSelectPlacementsAttributePersistenceDenied('conversionType')).toBe(true);
      expect(isSelectPlacementsAttributePersistenceDenied('active_time_on_site_ms')).toBe(true);
      expect(isSelectPlacementsAttributePersistenceDenied('Active_Time_On_Site_Ms')).toBe(true);
    });

    it('should return false for attributes that are not denylisted', () => {
      expect(isSelectPlacementsAttributePersistenceDenied('loyaltyTier')).toBe(false);
      expect(isSelectPlacementsAttributePersistenceDenied('favoriteStore')).toBe(false);
      expect(isSelectPlacementsAttributePersistenceDenied('email')).toBe(false);
      expect(isSelectPlacementsAttributePersistenceDenied('total')).toBe(false);
    });

    it.each([
      'payment_type',
      'Payment-Type',
      'PAYMENT TYPE',
      'raw_payment_type',
      'payment_method',
      'cc_bin',
      'card_type',
      'last_4',
      'confirmation_ref',
      'confirmation_number',
      'order_id',
      'Order-Number',
      'transaction_id',
      'amount',
      'total_price',
      'sub_total',
      'tax',
      'shipping',
      'discount',
      'currency',
      'cart_items',
      'quantity',
      'conversion_type',
      'payment_service_provider_name',
    ])('denies the order and payment key %s', (key) => {
      expect(isPerCallAttribute(key)).toBe(true);
      expect(isSelectPlacementsAttributePersistenceDenied(key)).toBe(true);
    });

    it.each(['country', 'Language', 'couponCode', 'shippingMethod', 'billingzipcode', 'rokt.preselecttrigger'])(
      'still denies %s from the cache without counting it as an order or payment key',
      (key) => {
        expect(isSelectPlacementsAttributePersistenceDenied(key)).toBe(true);
        expect(isPerCallAttribute(key)).toBe(false);
      },
    );

    // Only order and payment keys are matched after normalizing; the rest of the list matches as before, so a value
    // such as a dynamic target page's shipping_country is still cached.
    it.each(['shipping_country', 'coupon_code', 'billing_city', 'rokt.preselect_trigger'])(
      'still caches %s, as before',
      (key) => {
        expect(isSelectPlacementsAttributePersistenceDenied(key)).toBe(false);
      },
    );
  });

  describe('#isLegacyPersistenceDenied', () => {
    it('denies the list as it was, in lower case only', () => {
      expect(isLegacyPersistenceDenied('PaymentType')).toBe(true);
      expect(isLegacyPersistenceDenied('active_time_on_site_ms')).toBe(true);
      expect(isLegacyPersistenceDenied('payment_type')).toBe(false);
      expect(isLegacyPersistenceDenied('amount')).toBe(false);
      expect(isLegacyPersistenceDenied('shipping_country')).toBe(false);
    });

    it('is not used by the cache, which denies the normalized keys too', () => {
      expect(isSelectPlacementsAttributePersistenceDenied('payment_type')).toBe(true);
      expect(isSelectPlacementsAttributePersistenceDenied('amount')).toBe(true);
    });
  });

  describe('#removeSelectPlacementsAttributePersistenceDeniedAttributes', () => {
    it('should remove denylisted attributes case-insensitively', () => {
      const attributes = {
        confirmationRef: 'previous-order',
        PaymentServiceProvider: 'test-provider',
        cartItems: [{ sku: 'test-sku' }],
        conversionType: 'purchase',
        loyaltyTier: 'gold',
      };

      expect(removeSelectPlacementsAttributePersistenceDeniedAttributes(attributes)).toEqual({
        loyaltyTier: 'gold',
      });
      expect(attributes).toEqual({
        confirmationRef: 'previous-order',
        PaymentServiceProvider: 'test-provider',
        cartItems: [{ sku: 'test-sku' }],
        conversionType: 'purchase',
        loyaltyTier: 'gold',
      });
    });

    it('should return an empty object for null or undefined attributes', () => {
      expect(removeSelectPlacementsAttributePersistenceDeniedAttributes(null)).toEqual({});
      expect(removeSelectPlacementsAttributePersistenceDeniedAttributes(undefined)).toEqual({});
    });
  });

  describe('#hashEventMessage', () => {
    it('should hash event message using generateHash in the proper order', () => {
      const eventName = 'Test Event';
      const eventType = EventType.Other;
      const messageType = MessageType.PageEvent;
      const resultHash = (window as any).mParticle.forwarder.testHelpers.hashEventMessage(
        messageType,
        eventType,
        eventName,
      );

      // Order should be messageType (4), eventType (8), eventName (Test Event)
      expect(resultHash).toBe('hashed-<48Test Event>-value');
    });
  });

  describe('#createAutoRemovedIframe', () => {
    beforeEach(() => {
      (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true);
    });

    it('should create a hidden iframe with the given src and append it to the document', () => {
      const src = 'https://example.com/test';
      (window as any).mParticle.forwarder.testHelpers.createAutoRemovedIframe(src);

      const iframe = document.querySelector('iframe[src="' + src + '"]') as HTMLIFrameElement;
      expect(iframe).toBeTruthy();
      expect(iframe.style.display).toBe('none');
      expect(iframe.getAttribute('sandbox')).toBe('allow-scripts allow-same-origin');
    });

    it('should remove the iframe from the DOM after it loads', () => {
      const src = 'https://example.com/auto-remove-test';
      (window as any).mParticle.forwarder.testHelpers.createAutoRemovedIframe(src);

      const iframe = document.querySelector('iframe[src="' + src + '"]') as any;
      expect(iframe).toBeTruthy();

      // Simulate load event
      iframe.onload();

      // iframe should be removed
      const removed = document.querySelector('iframe[src="' + src + '"]');
      expect(removed).toBeNull();
    });
  });

  describe('#sendAdBlockMeasurementSignals', () => {
    let originalRandom: () => number;

    beforeEach(() => {
      originalRandom = Math.random;
      (window as any).mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true);
      // Set allowed origin hash to match the test environment origin
      const testOriginHash = (window as any).mParticle.forwarder.testHelpers.djb2(window.location.origin);
      (window as any).mParticle.forwarder.testHelpers.setAllowedOriginHashes([testOriginHash]);
      // Clean up any iframes from previous tests
      document.querySelectorAll('iframe').forEach((iframe) => {
        if (iframe.parentNode) {
          iframe.parentNode.removeChild(iframe);
        }
      });
    });

    afterEach(() => {
      Math.random = originalRandom;
      delete (window as any).__rokt_li_guid__;
      // Clean up iframes
      document.querySelectorAll('iframe').forEach((iframe) => {
        if (iframe.parentNode) {
          iframe.parentNode.removeChild(iframe);
        }
      });
    });

    it('should create two iframes with correct URLs when sampled in and guid is set', () => {
      Math.random = () => 0.05; // Below 0.1 threshold
      (window as any).__rokt_li_guid__ = 'test-guid-123';

      (window as any).mParticle.forwarder.testHelpers.sendAdBlockMeasurementSignals('custom.rokt.com', 'test-version');

      const iframes = document.querySelectorAll('iframe');
      const srcs = Array.prototype.map.call(iframes, (iframe: any) => iframe.src) as string[];

      expect(srcs.length).toBeGreaterThanOrEqual(2);

      const existingDomainIframe = srcs.find((src) => src.indexOf('custom.rokt.com/v1/wsdk-init/index.html') !== -1);
      const controlDomainIframe = srcs.find(
        (src) => src.indexOf('apps.roktecommerce.com/v1/wsdk-init/index.html') !== -1,
      );

      expect(existingDomainIframe).toBeTruthy();
      expect(controlDomainIframe).toBeTruthy();

      expect(existingDomainIframe).toContain('version=test-version');
      expect(existingDomainIframe).toContain('launcherInstanceGuid=test-guid-123');
      expect(existingDomainIframe).not.toContain('isControl');

      expect(controlDomainIframe).toContain('version=test-version');
      expect(controlDomainIframe).toContain('launcherInstanceGuid=test-guid-123');
      expect(controlDomainIframe).toContain('isControl=true');
    });

    it('should use apps.rokt.com as the default domain when no domain is provided', () => {
      Math.random = () => 0.05;
      (window as any).__rokt_li_guid__ = 'test-guid-123';

      (window as any).mParticle.forwarder.testHelpers.sendAdBlockMeasurementSignals(undefined, 'test-version');

      const iframes = document.querySelectorAll('iframe');
      const srcs = Array.prototype.map.call(iframes, (iframe: any) => iframe.src) as string[];

      const defaultDomainIframe = srcs.find(
        (src) =>
          src.indexOf('apps.rokt.com/v1/wsdk-init/index.html') !== -1 && src.indexOf('apps.roktecommerce.com') === -1,
      );

      expect(defaultDomainIframe).toBeTruthy();
    });

    it('should still create the probe for a full https origin', () => {
      Math.random = () => 0.05;
      (window as any).__rokt_li_guid__ = 'test-guid-123';

      (window as any).mParticle.forwarder.testHelpers.sendAdBlockMeasurementSignals(
        'https://custom.rokt.com',
        'test-version',
      );

      const iframes = document.querySelectorAll('iframe');
      const srcs = Array.prototype.map.call(iframes, (iframe: any) => iframe.src) as string[];

      const httpsDomainIframe = srcs.find(
        (src) => src.indexOf('https://custom.rokt.com/v1/wsdk-init/index.html') !== -1,
      );

      expect(httpsDomainIframe).toBeTruthy();
    });

    it('should not create the probe for a chrome-extension origin', () => {
      Math.random = () => 0.05;
      (window as any).__rokt_li_guid__ = 'test-guid-123';

      (window as any).mParticle.forwarder.testHelpers.sendAdBlockMeasurementSignals(
        'chrome-extension://abcdef123/rokt',
        'test-version',
      );

      const iframes = document.querySelectorAll('iframe');
      const srcs = Array.prototype.map.call(iframes, (iframe: any) => iframe.src) as string[];

      const anyProbe = srcs.find((src) => src.indexOf('/v1/wsdk-init/index.html') !== -1);

      expect(anyProbe).toBeUndefined();
    });

    it('should not create iframes when sampled out', () => {
      Math.random = () => 0.5; // Above 0.1 threshold
      (window as any).__rokt_li_guid__ = 'test-guid-123';

      const iframeCountBefore = document.querySelectorAll('iframe').length;

      (window as any).mParticle.forwarder.testHelpers.sendAdBlockMeasurementSignals('apps.rokt.com', 'test-version');

      const iframeCountAfter = document.querySelectorAll('iframe').length;
      expect(iframeCountAfter).toBe(iframeCountBefore);
    });

    it('should not create iframes when __rokt_li_guid__ is not set', () => {
      Math.random = () => 0.05;
      delete (window as any).__rokt_li_guid__;

      const iframeCountBefore = document.querySelectorAll('iframe').length;

      (window as any).mParticle.forwarder.testHelpers.sendAdBlockMeasurementSignals('apps.rokt.com', 'test-version');

      const iframeCountAfter = document.querySelectorAll('iframe').length;
      expect(iframeCountAfter).toBe(iframeCountBefore);
    });

    it('should not create iframes when origin does not match allowed hash', () => {
      Math.random = () => 0.05;
      (window as any).__rokt_li_guid__ = 'test-guid-123';

      // Set to a hash that won't match any real origin
      (window as any).mParticle.forwarder.testHelpers.setAllowedOriginHashes([0]);

      const iframeCountBefore = document.querySelectorAll('iframe').length;

      (window as any).mParticle.forwarder.testHelpers.sendAdBlockMeasurementSignals('apps.rokt.com', 'test-version');

      const iframeCountAfter = document.querySelectorAll('iframe').length;
      expect(iframeCountAfter).toBe(iframeCountBefore);
    });

    it('should send pageUrl without the query string or fragment', () => {
      Math.random = () => 0.05;
      (window as any).__rokt_li_guid__ = 'test-guid-123';
      const originalHref = window.location.href;
      window.history.replaceState({}, '', '/checkout?email=shopper%40example.com#token=abc123');

      try {
        (window as any).mParticle.forwarder.testHelpers.sendAdBlockMeasurementSignals('apps.rokt.com', 'test-version');

        const iframes = document.querySelectorAll('iframe');
        const srcs = Array.prototype.map.call(iframes, (iframe: any) => iframe.src) as string[];

        expect(srcs.length).toBeGreaterThan(0);
        srcs.forEach((src) => {
          const match = src.match(/pageUrl=([^&]*)/);
          expect(match).toBeTruthy();
          expect(decodeURIComponent(match![1])).toBe(`${window.location.origin}/checkout`);
        });
      } finally {
        window.history.replaceState({}, '', originalHref);
      }
    });

    it('should fire measurement signals during initRoktLauncher when guid exists', async () => {
      Math.random = () => 0.05;
      (window as any).__rokt_li_guid__ = 'init-test-guid';
      // Ensure origin hash matches test environment
      const testOriginHash = (window as any).mParticle.forwarder.testHelpers.djb2(window.location.origin);
      (window as any).mParticle.forwarder.testHelpers.setAllowedOriginHashes([testOriginHash]);

      (window as any).Rokt = new (MockRoktForwarder as any)();
      (window as any).mParticle.Rokt = (window as any).Rokt;
      (window as any).mParticle.Rokt.attachKitCalled = false;
      (window as any).mParticle.Rokt.attachKit = async (kit: any) => {
        (window as any).mParticle.Rokt.attachKitCalled = true;
        (window as any).mParticle.Rokt.kit = kit;
        Promise.resolve();
      };
      (window as any).mParticle.Rokt.filters = {
        userAttributesFilters: [],
        filterUserAttributes: function (attributes: any) {
          return attributes;
        },
        filteredUser: {
          getMPID: function () {
            return '123';
          },
        },
      };

      await mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

      await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);

      const iframes = document.querySelectorAll('iframe');
      const srcs = Array.prototype.map.call(iframes, (iframe: any) => iframe.src) as string[];

      const controlIframe = srcs.find((src) => src.indexOf('apps.roktecommerce.com/v1/wsdk-init/index.html') !== -1);

      expect(controlIframe).toBeTruthy();
      expect(controlIframe).toContain('launcherInstanceGuid=init-test-guid');
    });

    it('should not fire measurement signals during init when guid is absent', async () => {
      Math.random = () => 0.05;
      delete (window as any).__rokt_li_guid__;
      // Ensure origin hash matches test environment
      const testOriginHash = (window as any).mParticle.forwarder.testHelpers.djb2(window.location.origin);
      (window as any).mParticle.forwarder.testHelpers.setAllowedOriginHashes([testOriginHash]);

      (window as any).Rokt = new (MockRoktForwarder as any)();
      (window as any).mParticle.Rokt = (window as any).Rokt;
      (window as any).mParticle.Rokt.attachKitCalled = false;
      (window as any).mParticle.Rokt.attachKit = async (kit: any) => {
        (window as any).mParticle.Rokt.attachKitCalled = true;
        (window as any).mParticle.Rokt.kit = kit;
        Promise.resolve();
      };
      (window as any).mParticle.Rokt.filters = {
        userAttributesFilters: [],
        filterUserAttributes: function (attributes: any) {
          return attributes;
        },
        filteredUser: {
          getMPID: function () {
            return '123';
          },
        },
      };

      await mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

      await waitForCondition(() => (window as any).mParticle.forwarder.isInitialized);

      const iframes = document.querySelectorAll('iframe');
      const srcs = Array.prototype.map.call(iframes, (iframe: any) => iframe.src) as string[];

      const controlIframe = srcs.find((src) => src.indexOf('apps.roktecommerce.com/v1/wsdk-init/index.html') !== -1);

      expect(controlIframe).toBeUndefined();
    });
  });

  describe('ErrorReportingService', () => {
    let originalFetch: typeof window.fetch;
    let fetchCalls: Array<{ url: string; options: any }>;

    beforeEach(() => {
      fetchCalls = [];
      originalFetch = window.fetch;
      (window as any).fetch = (url: string, options: any) => {
        fetchCalls.push({ url, options });
        return Promise.resolve({ ok: true });
      };
    });

    afterEach(() => {
      window.fetch = originalFetch;
    });

    it('should send error reports to the errors endpoint', () => {
      const service = new ErrorReportingServiceClass(
        { errorUrl: 'test.com/v1/errors', isLoggingEnabled: true },
        '1.0.0',
        'test-guid',
      );
      service.report({
        message: 'test error',
        code: ErrorCodesConst.UNHANDLED_EXCEPTION,
        severity: WSDKErrorSeverityConst.ERROR,
        stackTrace: 'stack',
      });
      expect(fetchCalls.length).toBe(1);
      expect(fetchCalls[0].url).toBe('https://test.com/v1/errors');
      const body = JSON.parse(fetchCalls[0].options.body);
      expect(body.severity).toBe('ERROR');
      expect(body.code).toBe('UNHANDLED_EXCEPTION');
      expect(body.stackTrace).toBe('stack');
      expect(body.reporter).toBe('mp-wsdk');
    });

    it('should send warning reports to the errors endpoint', () => {
      const service = new ErrorReportingServiceClass(
        { errorUrl: 'test.com/v1/errors', isLoggingEnabled: true },
        '1.0.0',
        'test-guid',
      );
      service.report({
        message: 'test warning',
        code: ErrorCodesConst.UNHANDLED_EXCEPTION,
        severity: WSDKErrorSeverityConst.WARNING,
      });
      expect(fetchCalls.length).toBe(1);
      const body = JSON.parse(fetchCalls[0].options.body);
      expect(body.severity).toBe('WARNING');
    });

    it('strips the query string and the fragment from the page url in the envelope', () => {
      const originalHref = window.location.href;
      window.history.replaceState({}, '', '/checkout?email=shopper%40example.com#token=abc123');

      try {
        const service = new ErrorReportingServiceClass(
          { errorUrl: 'test.com/v1/errors', isLoggingEnabled: true },
          '1.0.0',
          'test-guid',
        );
        service.report({
          message: 'test error',
          code: ErrorCodesConst.UNHANDLED_EXCEPTION,
          severity: WSDKErrorSeverityConst.ERROR,
        });

        const body = JSON.parse(fetchCalls[0].options.body);
        expect(body.url).toBe(`${window.location.origin}/checkout`);
        expect(body.url).not.toContain('shopper');
        expect(body.url).not.toContain('abc123');
      } finally {
        window.history.replaceState({}, '', originalHref);
      }
    });

    it('should send info reports to the errors endpoint', () => {
      const service = new ErrorReportingServiceClass(
        { errorUrl: 'test.com/v1/errors', isLoggingEnabled: true },
        '1.0.0',
        'test-guid',
      );
      service.report({
        message: 'info message',
        code: ErrorCodesConst.UNHANDLED_EXCEPTION,
        severity: WSDKErrorSeverityConst.INFO,
      });
      expect(fetchCalls.length).toBe(1);
      const body = JSON.parse(fetchCalls[0].options.body);
      expect(body.severity).toBe('INFO');
    });

    it('should send when logging flag is enabled without ROKT_DOMAIN', () => {
      (window as any).ROKT_DOMAIN = undefined;
      const service = new ErrorReportingServiceClass({ isLoggingEnabled: true }, '1.0.0', 'test-guid');
      service.report({ message: 'should send', severity: WSDKErrorSeverityConst.ERROR });
      expect(fetchCalls.length).toBe(1);
    });

    it('should not send when logging flag is off', () => {
      const service = new ErrorReportingServiceClass({ isLoggingEnabled: false }, '1.0.0', 'test-guid');
      service.report({ message: 'should not send', severity: WSDKErrorSeverityConst.ERROR });
      expect(fetchCalls.length).toBe(0);
    });

    it('should not send when logging flag is off and debug mode is off', () => {
      const service = new ErrorReportingServiceClass({ isLoggingEnabled: false }, '1.0.0', 'test-guid');
      service.report({ message: 'should not send', severity: WSDKErrorSeverityConst.ERROR });
      expect(fetchCalls.length).toBe(0);
    });

    it('should send when debug mode is enabled even when logging flag is off', () => {
      const originalSearch = window.location.search;
      window.history.pushState({}, '', window.location.pathname + '?mp_enable_logging=true');
      const service = new ErrorReportingServiceClass({ isLoggingEnabled: false }, '1.0.0', 'test-guid');
      service.report({ message: 'debug message', severity: WSDKErrorSeverityConst.ERROR });
      expect(fetchCalls.length).toBe(1);
      window.history.pushState({}, '', window.location.pathname + originalSearch);
    });

    it('should include correct headers', () => {
      const service = new ErrorReportingServiceClass({ isLoggingEnabled: true }, '1.0.0', 'test-guid');
      service.report({ message: 'test', severity: WSDKErrorSeverityConst.ERROR });
      expect(fetchCalls.length).toBe(1);
      const headers = fetchCalls[0].options.headers;
      expect(headers['Accept']).toBe('text/plain;charset=UTF-8');
      expect(headers['Content-Type']).toBe('application/json');
      expect(headers['rokt-launcher-instance-guid']).toBe('test-guid');
      expect(headers['rokt-wsdk-version']).toBe('joint');
    });

    it('should omit rokt-launcher-instance-guid header when guid is undefined', () => {
      const service = new ErrorReportingServiceClass({ isLoggingEnabled: true }, '1.0.0', undefined);
      service.report({ message: 'test', severity: WSDKErrorSeverityConst.ERROR });
      expect(fetchCalls.length).toBe(1);
      expect(fetchCalls[0].options.headers['rokt-launcher-instance-guid']).toBeUndefined();
    });

    it('should include rokt-account-id header when accountId is provided', () => {
      const service = new ErrorReportingServiceClass(
        { isLoggingEnabled: true },
        'test-integration',
        'test-guid',
        '1234567890',
      );
      service.report({ message: 'test', severity: WSDKErrorSeverityConst.WARNING });
      expect(fetchCalls.length).toBe(1);
      expect(fetchCalls[0].options.headers['rokt-account-id']).toBe('1234567890');
    });

    it('should not include rokt-account-id header when accountId is not provided', () => {
      const service = new ErrorReportingServiceClass({ isLoggingEnabled: true }, 'test-integration', 'test-guid');
      service.report({ message: 'test', severity: WSDKErrorSeverityConst.ERROR });
      expect(fetchCalls.length).toBe(1);
      expect(fetchCalls[0].options.headers['rokt-account-id']).toBeUndefined();
    });

    it('should use default UNKNOWN_ERROR code when code is not provided', () => {
      const service = new ErrorReportingServiceClass({ isLoggingEnabled: true }, '1.0.0', 'test-guid');
      service.report({ message: 'test', severity: WSDKErrorSeverityConst.ERROR });
      const body = JSON.parse(fetchCalls[0].options.body);
      expect(body.code).toBe('UNKNOWN_ERROR');
    });

    it('should use default Rokt error URL when not configured', () => {
      const service = new ErrorReportingServiceClass({ isLoggingEnabled: true }, '1.0.0', 'test-guid');
      service.report({ message: 'test error', severity: WSDKErrorSeverityConst.ERROR });
      expect(fetchCalls[0].url).toBe('https://apps.rokt-api.com/v1/errors');
    });

    it('should use a full https integration domain for the error URL', () => {
      const service = new ErrorReportingServiceClass(
        { isLoggingEnabled: true, integrationDomain: 'https://custom.rokt.com' },
        '1.0.0',
        'test-guid',
      );
      service.report({ message: 'test error', severity: WSDKErrorSeverityConst.ERROR });
      expect(fetchCalls[0].url).toBe('https://custom.rokt.com/v1/errors');
    });

    it('should fall back to the default error URL for a chrome-extension integration domain', () => {
      const service = new ErrorReportingServiceClass(
        { isLoggingEnabled: true, integrationDomain: 'chrome-extension://abcdef123/rokt' },
        '1.0.0',
        'test-guid',
      );
      service.report({ message: 'test error', severity: WSDKErrorSeverityConst.ERROR });
      expect(fetchCalls[0].url).toBe('https://apps.rokt-api.com/v1/errors');
    });

    it('should include all required fields in the log request body', () => {
      const service = new ErrorReportingServiceClass({ isLoggingEnabled: true }, 'test-integration', 'test-guid');
      service.report({
        message: 'error message',
        code: ErrorCodesConst.IDENTITY_REQUEST,
        severity: WSDKErrorSeverityConst.ERROR,
        stackTrace: 'stack trace here',
      });
      const body = JSON.parse(fetchCalls[0].options.body);
      expect(body.additionalInformation.message).toBe('error message');
      expect(body.additionalInformation.version).toBe('test-integration');
      expect(body.severity).toBe('ERROR');
      expect(body.code).toBe('IDENTITY_REQUEST');
      expect(body.stackTrace).toBe('stack trace here');
      expect(body.reporter).toBe('mp-wsdk');
      expect(body.integration).toBe('test-integration');
    });

    it('should use empty integration values when no integration name is provided', () => {
      const service = new ErrorReportingServiceClass({ isLoggingEnabled: true }, '', 'test-guid');
      service.report({ message: 'test', severity: WSDKErrorSeverityConst.ERROR });
      const body = JSON.parse(fetchCalls[0].options.body);
      expect(body.reporter).toBe('mp-wsdk');
      expect(body.integration).toBe('');
      expect(body.additionalInformation.version).toBe('');
    });

    it('should not throw when fetch fails', async () => {
      (window as any).fetch = () => Promise.reject(new Error('Network failure'));
      const consoleErrors: any[][] = [];
      const originalConsoleError = console.error;
      console.error = (...args: any[]) => {
        consoleErrors.push(args);
      };

      const service = new ErrorReportingServiceClass({ isLoggingEnabled: true }, '1.0.0', 'test-guid');
      service.report({ message: 'test', severity: WSDKErrorSeverityConst.ERROR });

      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(consoleErrors.length).toBeGreaterThan(0);
      expect(consoleErrors[0][0]).toBe('ReportingTransport: Failed to send log');
      console.error = originalConsoleError;
    });

    it('should surface a server-side 5xx response that fetch does not reject', async () => {
      (window as any).fetch = () => Promise.resolve({ ok: false, status: 500 });
      const consoleErrors: any[][] = [];
      const originalConsoleError = console.error;
      console.error = (...args: any[]) => {
        consoleErrors.push(args);
      };

      const service = new ErrorReportingServiceClass({ isLoggingEnabled: true }, '1.0.0', 'test-guid');
      service.report({ message: 'test', severity: WSDKErrorSeverityConst.ERROR });

      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(consoleErrors.length).toBeGreaterThan(0);
      expect(consoleErrors[0][0]).toBe('ReportingTransport: Failed to send log');
      console.error = originalConsoleError;
    });

    it('should not send when report is called with null', () => {
      const service = new ErrorReportingServiceClass({ isLoggingEnabled: true }, '1.0.0', 'test-guid');
      service.report(null);
      expect(fetchCalls.length).toBe(0);
    });
  });

  describe('LoggingService', () => {
    let originalFetch: typeof window.fetch;
    let fetchCalls: Array<{ url: string; options: any }>;

    beforeEach(() => {
      fetchCalls = [];
      originalFetch = window.fetch;
      (window as any).fetch = (url: string, options: any) => {
        fetchCalls.push({ url, options });
        return Promise.resolve({ ok: true });
      };
    });

    afterEach(() => {
      window.fetch = originalFetch;
    });

    it('should always send to the logging endpoint with severity INFO', () => {
      const errorService = new ErrorReportingServiceClass({ isLoggingEnabled: true }, '1.0.0', 'test-guid');
      const service = new LoggingServiceClass(
        { loggingUrl: 'test.com/v1/log', isLoggingEnabled: true },
        errorService,
        '1.0.0',
        'test-guid',
      );
      service.log({ message: 'log entry', code: ErrorCodesConst.UNKNOWN_ERROR });
      expect(fetchCalls.length).toBe(1);
      expect(fetchCalls[0].url).toBe('https://test.com/v1/log');
      const body = JSON.parse(fetchCalls[0].options.body);
      expect(body.severity).toBe('INFO');
      expect(body.additionalInformation.message).toBe('log entry');
    });

    it('should report a network failure as a WARNING-level LOG_DELIVERY_FAILURE', async () => {
      const errorReports: any[] = [];
      const errorService = {
        report: (error: any) => {
          errorReports.push(error);
        },
      };
      (window as any).fetch = () => Promise.reject(new Error('Network failure'));
      const originalConsoleError = console.error;
      console.error = () => {};

      const service = new LoggingServiceClass({ isLoggingEnabled: true }, errorService, '1.0.0', 'test-guid');
      service.log({ message: 'test' });

      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(errorReports.length).toBeGreaterThan(0);
      expect(errorReports[0].severity).toBe('WARNING');
      expect(errorReports[0].code).toBe('LOG_DELIVERY_FAILURE');
      expect(errorReports[0].message).toContain('Failed to send log');
      console.error = originalConsoleError;
    });

    it('should report a server-side 5xx as an ERROR-level LOG_DELIVERY_FAILURE', async () => {
      const errorReports: any[] = [];
      const errorService = {
        report: (error: any) => {
          errorReports.push(error);
        },
      };
      (window as any).fetch = () => Promise.resolve({ ok: false, status: 503 });
      const originalConsoleError = console.error;
      console.error = () => {};

      const service = new LoggingServiceClass({ isLoggingEnabled: true }, errorService, '1.0.0', 'test-guid');
      service.log({ message: 'test' });

      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(errorReports.length).toBeGreaterThan(0);
      expect(errorReports[0].severity).toBe('ERROR');
      expect(errorReports[0].code).toBe('LOG_DELIVERY_FAILURE');
      expect(errorReports[0].message).toContain('503');
      console.error = originalConsoleError;
    });

    it('should not send when log is called with null', () => {
      const errorService = new ErrorReportingServiceClass({ isLoggingEnabled: true }, '1.0.0', 'test-guid');
      const service = new LoggingServiceClass({ isLoggingEnabled: true }, errorService, '1.0.0', 'test-guid');
      service.log(null);
      expect(fetchCalls.length).toBe(0);
    });

    it('logPlacementDiagnostic should send to the logging endpoint with severity INFO', () => {
      const errorService = new ErrorReportingServiceClass({ isLoggingEnabled: true }, '1.0.0', 'test-guid');
      const service = new LoggingServiceClass(
        { loggingUrl: 'test.com/v1/log', isLoggingEnabled: true },
        errorService,
        '1.0.0',
        'test-guid',
      );
      service.logPlacementDiagnostic({ message: 'diagnostic entry', code: 'PRESELECT_FIRED' });
      expect(fetchCalls).toHaveLength(1);
      const body = JSON.parse(fetchCalls[0].options.body);
      expect(body.severity).toBe('INFO');
      expect(body.additionalInformation.message).toBe('diagnostic entry');
    });

    it('reserves diagnostic capacity after four intent observations', () => {
      const service = new LoggingServiceClass({ isLoggingEnabled: true }, { report: vi.fn() }, '1.0.0');
      for (let i = 0; i < 10; i++) {
        service.logPlacementDiagnostic({ code: 'PRESELECT_SKIPPED', message: 'Rokt Kit: preselect skipped [reason=intent_observed]' });
      }
      service.logPlacementDiagnostic({ code: 'PRESELECT_HELD', message: 'held' });
      service.logPlacementDiagnostic({ code: 'PRESELECT_FIRED', message: 'fired' });
      expect(fetchCalls.map((call) => JSON.parse(call.options.body).code)).toEqual([
        'PRESELECT_SKIPPED', 'PRESELECT_SKIPPED', 'PRESELECT_SKIPPED', 'PRESELECT_SKIPPED', 'PRESELECT_HELD', 'PRESELECT_FIRED',
      ]);
    });

    it('keeps fired and arrived lines on their own budget after ten other pre-selection lines', () => {
      const errorService = new ErrorReportingServiceClass({ isLoggingEnabled: true }, '1.0.0', 'test-guid');
      const service = new LoggingServiceClass(
        { loggingUrl: 'test.com/v1/log', isLoggingEnabled: true },
        errorService,
        '1.0.0',
        'test-guid',
      );
      for (let i = 0; i < 10; i++) {
        service.logPlacementDiagnostic({ code: 'PRESELECT_HELD', message: 'held ' + i });
      }
      service.logPlacementDiagnostic({ code: 'PRESELECT_MISSED', message: 'over the budget' });
      service.logPlacementDiagnostic({ code: 'PRESELECT_FIRED', message: 'fired' });
      service.logPlacementDiagnostic({ code: 'PRESELECT_ARRIVED', message: 'arrived' });
      const codes = fetchCalls.map((call) => JSON.parse(call.options.body).code);
      expect(codes.filter((code) => code === 'PRESELECT_HELD')).toHaveLength(10);
      expect(codes).not.toContain('PRESELECT_MISSED');
      expect(codes.slice(-2)).toEqual(['PRESELECT_FIRED', 'PRESELECT_ARRIVED']);
    });

    it('logPlacementDiagnostic should not share its rate-limit budget with log()', () => {
      const errorService = new ErrorReportingServiceClass({ isLoggingEnabled: true }, '1.0.0', 'test-guid');
      const service = new LoggingServiceClass(
        { loggingUrl: 'test.com/v1/log', isLoggingEnabled: true },
        errorService,
        '1.0.0',
        'test-guid',
      );

      for (let i = 0; i < 10; i++) {
        service.log({ message: 'operational log ' + i });
      }
      expect(fetchCalls).toHaveLength(10);
      service.log({ message: 'rate limited operational log' });
      expect(fetchCalls).toHaveLength(10);

      service.logPlacementDiagnostic({ message: 'preselect diagnostic', code: 'PRESELECT_FIRED' });
      expect(fetchCalls).toHaveLength(11);
    });
  });

  describe('RateLimiter', () => {
    it('should allow up to 10 logs per severity then rate limit', () => {
      const limiter = new RateLimiterClass();
      for (let i = 0; i < 10; i++) {
        expect(limiter.incrementAndCheck('ERROR')).toBe(false);
      }
      expect(limiter.incrementAndCheck('ERROR')).toBe(true);
      expect(limiter.incrementAndCheck('ERROR')).toBe(true);
    });

    it('should allow up to 10 warning logs then rate limit', () => {
      const limiter = new RateLimiterClass();
      for (let i = 0; i < 10; i++) {
        expect(limiter.incrementAndCheck('WARNING')).toBe(false);
      }
      expect(limiter.incrementAndCheck('WARNING')).toBe(true);
    });

    it('should allow up to 10 info logs then rate limit', () => {
      const limiter = new RateLimiterClass();
      for (let i = 0; i < 10; i++) {
        expect(limiter.incrementAndCheck('INFO')).toBe(false);
      }
      expect(limiter.incrementAndCheck('INFO')).toBe(true);
    });

    it('should track rate limits independently per severity', () => {
      const limiter = new RateLimiterClass();
      for (let i = 0; i < 10; i++) {
        limiter.incrementAndCheck('ERROR');
      }
      expect(limiter.incrementAndCheck('ERROR')).toBe(true);
      expect(limiter.incrementAndCheck('WARNING')).toBe(false);
    });
  });

  describe('ErrorReportingService rate limiting', () => {
    let originalFetch: typeof window.fetch;
    let fetchCalls: Array<{ url: string; options: any }>;

    beforeEach(() => {
      fetchCalls = [];
      originalFetch = window.fetch;
      (window as any).fetch = (url: string, options: any) => {
        fetchCalls.push({ url, options });
        return Promise.resolve({ ok: true });
      };
    });

    afterEach(() => {
      window.fetch = originalFetch;
    });

    it('should rate limit after 10 errors', () => {
      const service = new ErrorReportingServiceClass({ isLoggingEnabled: true }, '1.0.0', 'test-guid');
      for (let i = 0; i < 15; i++) {
        service.report({ message: `error ${i}`, severity: WSDKErrorSeverityConst.ERROR });
      }
      expect(fetchCalls.length).toBe(10);
    });

    it('should rate limit with custom rate limiter', () => {
      let count = 0;
      const customLimiter = { incrementAndCheck: () => ++count > 3 };
      const service = new ErrorReportingServiceClass(
        { isLoggingEnabled: true },
        'test-integration',
        'test-guid',
        null,
        customLimiter,
      );
      for (let i = 0; i < 5; i++) {
        service.report({ message: `error ${i}`, severity: WSDKErrorSeverityConst.ERROR });
      }
      expect(fetchCalls.length).toBe(3);
    });
  });

  describe('Reporting service registration', () => {
    it('should register services with mParticle if methods exist', async () => {
      let registeredErrorService: any = null;
      let registeredLoggingService: any = null;

      (window as any).mParticle._registerErrorReportingService = (service: any) => {
        registeredErrorService = service;
      };
      (window as any).mParticle._registerLoggingService = (service: any) => {
        registeredLoggingService = service;
      };

      (window as any).Rokt = new (MockRoktForwarder as any)();
      (window as any).mParticle.Rokt = (window as any).Rokt;
      (window as any).mParticle.Rokt.attachKitCalled = false;
      (window as any).mParticle.Rokt.attachKit = async (kit: any) => {
        (window as any).mParticle.Rokt.attachKitCalled = true;
        (window as any).mParticle.Rokt.kit = kit;
      };
      (window as any).mParticle.Rokt.filters = {
        userAttributesFilters: [],
        filterUserAttributes: (attributes: any) => attributes,
        filteredUser: { getMPID: () => '123' },
      };

      await mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

      expect(registeredErrorService).not.toBeNull();
      expect(registeredLoggingService).not.toBeNull();
      expect(typeof registeredErrorService.report).toBe('function');
      expect(typeof registeredLoggingService.log).toBe('function');

      delete (window as any).mParticle._registerErrorReportingService;
      delete (window as any).mParticle._registerLoggingService;
    });

    it('should enable registered logging service from mParticle config', async () => {
      let registeredLoggingService: any = null;
      const fetchCalls: Array<{ url: string; options: any }> = [];
      const originalFetch = window.fetch;
      const originalConfig = (window as any).mParticle.config;

      try {
        (window as any).fetch = (url: string, options: any) => {
          fetchCalls.push({ url, options });
          return Promise.resolve({ ok: true });
        };
        (window as any).mParticle.config = {
          ...originalConfig,
          isLoggingEnabled: true,
        };

        (window as any).mParticle._registerErrorReportingService = () => {};
        (window as any).mParticle._registerLoggingService = (service: any) => {
          registeredLoggingService = service;
        };

        (window as any).Rokt = new (MockRoktForwarder as any)();
        (window as any).mParticle.Rokt = (window as any).Rokt;
        (window as any).mParticle.Rokt.attachKit = async (kit: any) => {
          (window as any).mParticle.Rokt.kit = kit;
        };
        (window as any).mParticle.Rokt.filters = {
          userAttributesFilters: [],
          filterUserAttributes: (attributes: any) => attributes,
          filteredUser: { getMPID: () => '123' },
        };

        await mParticle.forwarder.init(
          { accountId: '123456', loggingUrl: 'test.com/v1/log' },
          reportService.cb,
          true,
          null,
          {},
        );

        expect(registeredLoggingService).not.toBeNull();

        registeredLoggingService.log({
          message: 'global logging flag is enabled',
          code: ErrorCodesConst.UNKNOWN_ERROR,
        });

        expect(fetchCalls.length).toBe(1);
        expect(fetchCalls[0].url).toBe('https://test.com/v1/log');
        const body = JSON.parse(fetchCalls[0].options.body);
        expect(body.additionalInformation.message).toBe('global logging flag is enabled');
        expect(body.code).toBe(ErrorCodesConst.UNKNOWN_ERROR);
      } finally {
        window.fetch = originalFetch;
        (window as any).mParticle.config = originalConfig;
        delete (window as any).mParticle._registerErrorReportingService;
        delete (window as any).mParticle._registerLoggingService;
      }
    });

    it('should default registered reporting services to the integration domain', async () => {
      let registeredErrorService: any = null;
      let registeredLoggingService: any = null;
      const fetchCalls: Array<{ url: string; options: any }> = [];
      const originalFetch = window.fetch;
      const originalConfig = (window as any).mParticle.config;

      try {
        (window as any).fetch = (url: string, options: any) => {
          fetchCalls.push({ url, options });
          return Promise.resolve({ ok: true });
        };
        (window as any).mParticle.config = {
          ...originalConfig,
          isLoggingEnabled: true,
        };

        (window as any).mParticle._registerErrorReportingService = (service: any) => {
          registeredErrorService = service;
        };
        (window as any).mParticle._registerLoggingService = (service: any) => {
          registeredLoggingService = service;
        };

        (window as any).Rokt = new (MockRoktForwarder as any)();
        (window as any).mParticle.Rokt = (window as any).Rokt;
        (window as any).mParticle.Rokt.domain = 'rkt.carrot.com';
        (window as any).mParticle.Rokt.attachKit = async (kit: any) => {
          (window as any).mParticle.Rokt.kit = kit;
        };
        (window as any).mParticle.Rokt.filters = {
          userAttributesFilters: [],
          filterUserAttributes: (attributes: any) => attributes,
          filteredUser: { getMPID: () => '123' },
        };

        await mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

        registeredLoggingService.log({
          message: 'integration domain log',
          code: ErrorCodesConst.UNKNOWN_ERROR,
        });
        registeredErrorService.report({
          message: 'integration domain error',
          severity: WSDKErrorSeverityConst.ERROR,
        });

        expect(fetchCalls.map((call) => call.url)).toEqual([
          'https://rkt.carrot.com/v1/log',
          'https://rkt.carrot.com/v1/errors',
        ]);
      } finally {
        window.fetch = originalFetch;
        (window as any).mParticle.config = originalConfig;
        delete (window as any).mParticle._registerErrorReportingService;
        delete (window as any).mParticle._registerLoggingService;
      }
    });

    it('should not throw when registration methods do not exist', async () => {
      delete (window as any).mParticle._registerErrorReportingService;
      delete (window as any).mParticle._registerLoggingService;

      (window as any).Rokt = new (MockRoktForwarder as any)();
      (window as any).mParticle.Rokt = (window as any).Rokt;
      (window as any).mParticle.Rokt.attachKit = async (kit: any) => {
        (window as any).mParticle.Rokt.kit = kit;
      };
      (window as any).mParticle.Rokt.filters = {
        userAttributesFilters: [],
        filterUserAttributes: (attributes: any) => attributes,
        filteredUser: { getMPID: () => '123' },
      };

      await mParticle.forwarder.init({ accountId: '123456' }, reportService.cb, true, null, {});

      expect((window as any).mParticle.forwarder.isInitialized).toBeDefined();
    });
  });

  describe('targetPagePathnames preselectTarget option and launcher marker', () => {
    let kit: any;
    let placements: ReturnType<typeof vi.fn>;
    let clock = 5000000000000;
    const ACCOUNT_ID = 'blank-target-acct';
    const HOST = window.location.hostname.toLowerCase();

    const BLANK_ONLY_ENTRY = {
      pathname: '/path-checkout',
      targetPageIdentifier: 'checkout/complete',
      targetPagePathnames: ['/path-confirmation'],
      targetPageId: 'page-confirm-99',
      hosts: [HOST],
      attributeKeys: ['tier'],
    };
    const ORDINARY_ENTRY = {
      pathname: '/ordinary-checkout',
      targetPageIdentifier: 'ordinary-confirm',
      attributeKeys: ['tier'],
    };

    const setupKit = async (
      config: {
        entries?: Record<string, unknown>[];
        pathnameTargets?: Record<string, unknown>[];
        queryPathnameTargets?: Record<string, unknown>[];
      },
      launcherExtras: Record<string, unknown> = { supportsPreselectTarget: true },
    ) => {
      kit.init(
        {
          accountId: ACCOUNT_ID,
          preselectionConfig: JSON.stringify({
            schemaVersion: 1,
            entries: config.entries ?? [],
            ...(config.pathnameTargets !== undefined ? { pathnameTargets: config.pathnameTargets } : {}),
            ...(config.queryPathnameTargets !== undefined
              ? { queryPathnameTargets: config.queryPathnameTargets }
              : {}),
          }),
        },
        reportService.cb,
        true,
        null,
        {},
      );
      await vi.advanceTimersByTimeAsync(1);
      if (kit.launcher) {
        Object.assign(kit.launcher, launcherExtras);
      }
    };

    const emitCommit = () => {
      vi.setSystemTime(Date.now() + 1);
      kit.onCheckoutIntent(Object.freeze({ kind: 'commit', t: Date.now() }));
    };

    beforeEach(() => {
      vi.useFakeTimers();
      clock += 10000;
      vi.setSystemTime(clock);
      window.history.replaceState({}, '', '/path-checkout');
      window.sessionStorage.clear();
      setDevicePersistenceDisabled(false);
      kit = (window as any).mParticle.forwarder;
      kit.launcher = null;
      kit.isInitialized = false;
      kit._preselectState = { pending: [] };
      kit._lastPreselectPathname = undefined;
      kit._launcherAttachState = { lifecycle: 'unattached' };
      kit._workspaceSearchInFlightPromise = null;
      kit._workspaceLastSearchedIdentitiesKey = undefined;
      const user = {
        getMPID: () => 'path-user',
        getUserIdentities: () => ({
          userIdentities: { customerid: 'path-user', email: 'path-user@example.test' },
        }),
        getAllUserAttributes: () => ({ tier: 'gold' }),
      };
      const rokt = new (MockRoktForwarder as any)();
      (window as any).Rokt = rokt;
      (window as any).mParticle.Rokt = rokt;
      rokt.launcherOptions = {};
      rokt.attachKit = vi.fn();
      rokt.filters = {
        filteredUser: user,
        userAttributeFilters: [],
        filterUserAttributes: (attributes: any) => attributes,
      };
      kit.filters = rokt.filters;
      kit.userAttributes = { tier: 'gold' };
      placements = vi.fn();
      rokt.createLauncher = vi.fn(async () => ({
        selectPlacements: placements,
        terminate: async () => undefined,
        enablePreselection: true,
      }));
      rokt.isCheckoutIntentLive = () => true;
    });

    afterEach(() => {
      vi.useRealTimers();
      window.history.replaceState({}, '', '/');
      window.sessionStorage.clear();
      delete (window as any).supportsPreselectTarget;
      kit.userIdentifiedInWorkspace = false;
      kit._workspaceSearchInFlightPromise = null;
      kit._workspaceLastSearchedIdentitiesKey = undefined;
      kit._preselectState = { pending: [] };
      kit._lastPreselectPathname = undefined;
      kit.onCheckoutIntent = undefined;
      kit.onPaymentPick = undefined;
      applyPreselectionConfigSetting(ACCOUNT_ID, undefined);
    });

    it('sets preselectTarget on the early call and blank-identifier arrival for a blank-only entry, and on no other call', async () => {
      await setupKit({ entries: [ORDINARY_ENTRY], pathnameTargets: [BLANK_ONLY_ENTRY] }, { supportsPreselectTarget: true });

      // Early call for blank-only entry.
      emitCommit();
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(1);
      const earlyOptions = placements.mock.calls[0][0];
      expect(earlyOptions.preselect).toBe(true);
      expect(earlyOptions.identifier).toBe('checkout/complete');
      expect(earlyOptions.preselectTarget).toEqual({
        key: 'checkout/complete',
        kind: 'pathname',
        pageId: 'page-confirm-99',
      });
      expect(earlyOptions.attributes.preselectTarget).toBeUndefined();

      // Blank-identifier arrival on the matching path and host.
      window.history.replaceState({}, '', '/path-confirmation');
      await kit.selectPlacements({ identifier: '', attributes: { tier: 'gold' } });
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(2);
      const arrivalOptions = placements.mock.calls[1][0];
      expect(arrivalOptions.preselect).toBeUndefined();
      expect(arrivalOptions.identifier).toBe('');
      expect(arrivalOptions.preselectTarget).toEqual({
        key: 'checkout/complete',
        kind: 'pathname',
        pageId: 'page-confirm-99',
      });
      expect(arrivalOptions.attributes.preselectTarget).toBeUndefined();

      // Non-blank arrival equal to the blank-only entry key gets no preselectTarget.
      await kit.selectPlacements({
        identifier: 'checkout/complete',
        attributes: { tier: 'gold' },
        preselectTarget: { key: 'spoofed', kind: 'pathname', pageId: 'spoofed' },
      });
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(3);
      expect(placements.mock.calls[2][0].preselectTarget).toBeUndefined();

      // Ordinary entry early call and arrival get no preselectTarget.
      window.history.replaceState({}, '', '/ordinary-checkout');
      kit.onRouteChange?.();
      emitCommit();
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(4);
      expect(placements.mock.calls[3][0].preselect).toBe(true);
      expect(placements.mock.calls[3][0].identifier).toBe('ordinary-confirm');
      expect(placements.mock.calls[3][0].preselectTarget).toBeUndefined();

      await kit.selectPlacements({ identifier: 'ordinary-confirm', attributes: { tier: 'gold' } });
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(5);
      expect(placements.mock.calls[4][0].preselectTarget).toBeUndefined();
    });

    describe('a blank-only entry that carries the last arrival', () => {
      const CARRY_ENTRY = {
        ...BLANK_ONLY_ENTRY,
        attributeKeys: ['tier', 'paymenttype'],
        preselectAttributeDefaults: { paymenttype: { value: 'visa', byLastArrival: ['visa', 'amex'] } },
      };
      const STORED = () => window.localStorage.getItem('mp-rokt-kit') ?? '';
      const arrive = async (paymenttype: string) => {
        window.history.replaceState({}, '', '/path-confirmation');
        await kit.selectPlacements({ identifier: '', attributes: { tier: 'gold', paymenttype } });
        await vi.advanceTimersByTimeAsync(1);
      };

      afterEach(() => {
        clearPreselectLastArrivals(ACCOUNT_ID);
      });

      it('forgets the carried value after an order the kit may not record, so the early call sends the plain value', async () => {
        await setupKit({ pathnameTargets: [CARRY_ENTRY] });
        await arrive('amex');
        expect(STORED()).toContain('preselectLastArrival');
        const privacy = vi.spyOn(kit, 'isPreselectionPrivacyAllowed').mockReturnValue(false);
        await arrive('visa');
        privacy.mockRestore();

        expect(placements).toHaveBeenCalledTimes(2);
        expect(STORED()).not.toContain('preselectLastArrival');

        window.history.replaceState({}, '', '/path-checkout');
        kit.onRouteChange?.();
        emitCommit();
        await vi.advanceTimersByTimeAsync(1);
        const earlyCall = placements.mock.calls.map(([options]) => options).find((options) => options.preselect === true);
        expect(earlyCall.attributes.paymenttype).toBe('visa');
      });

      describe('beside an ordinary target that carries one too', () => {
        const LISTED = ['visa', 'amex'];
        const ORDINARY_CARRY_ENTRY = {
          ...ORDINARY_ENTRY,
          attributeKeys: ['tier', 'paymenttype'],
          preselectAttributeDefaults: { paymenttype: { value: 'visa', byLastArrival: LISTED } },
        };
        const carried = (targetPageIdentifier: string) =>
          readPreselectLastArrival(ACCOUNT_ID, targetPageIdentifier, 'paymenttype', LISTED, 'path-user');
        const arriveAtBoth = async () => {
          await setupKit({ entries: [ORDINARY_CARRY_ENTRY], pathnameTargets: [CARRY_ENTRY] });
          await kit.selectPlacements({ identifier: 'ordinary-confirm', attributes: { tier: 'gold', paymenttype: 'amex' } });
          await vi.advanceTimersByTimeAsync(1);
          await arrive('amex');
          expect([carried('ordinary-confirm'), carried('checkout/complete')]).toEqual(['amex', 'amex']);
        };

        it("forgets only the blank-only target's value after its order on a launcher without the target marker", async () => {
          await arriveAtBoth();
          kit.launcher.supportsPreselectTarget = undefined;
          await arrive('visa');

          expect([carried('ordinary-confirm'), carried('checkout/complete')]).toEqual(['amex', undefined]);
        });

        it("forgets every target's value after a blank-only order the kit may not record", async () => {
          await arriveAtBoth();
          const privacy = vi.spyOn(kit, 'isPreselectionPrivacyAllowed').mockReturnValue(false);
          await arrive('visa');
          privacy.mockRestore();

          expect([carried('ordinary-confirm'), carried('checkout/complete')]).toEqual([undefined, undefined]);
        });
      });

      it('forgets the carried value after an order on a launcher without the target marker', async () => {
        await setupKit({ pathnameTargets: [CARRY_ENTRY] });
        await arrive('amex');
        expect(STORED()).toContain('preselectLastArrival');
        kit.launcher.supportsPreselectTarget = undefined;
        await arrive('visa');

        expect(STORED()).not.toContain('preselectLastArrival');
      });
    });

    it('treats a null identifier as blank for cache-entry lookup, preselectTarget, and arrival reporting', async () => {
      await setupKit({ entries: [ORDINARY_ENTRY], pathnameTargets: [BLANK_ONLY_ENTRY] }, { supportsPreselectTarget: true });
      const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');

      emitCommit();
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(1);

      window.history.replaceState({}, '', '/path-confirmation');
      await kit.selectPlacements({ identifier: null as unknown as string, attributes: { tier: 'gold' } });
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(2);
      const arrivalOptions = placements.mock.calls[1][0];
      expect(arrivalOptions.preselect).toBeUndefined();
      expect(arrivalOptions.identifier).toBeNull();
      expect(arrivalOptions.cacheMatchKeys).toEqual(['tier']);
      expect(arrivalOptions.preselectTarget).toEqual({
        key: 'checkout/complete',
        kind: 'pathname',
        pageId: 'page-confirm-99',
      });
      expect(arrivalOptions.attributes.preselectTarget).toBeUndefined();
      expect(
        logSpy.mock.calls.some(([entry]) => {
          const message = String((entry as { message?: string })?.message);
          return message.includes('[reason=intent_arrival]') && message.includes('[fired=true]');
        }),
      ).toBe(true);
    });

    it('makes no early call for a blank-only entry without the launcher marker, counts it, ignores page globals, and still fires ordinary entries', async () => {
      (window as any).supportsPreselectTarget = true;
      await setupKit({ entries: [ORDINARY_ENTRY], pathnameTargets: [BLANK_ONLY_ENTRY] }, { supportsPreselectTarget: undefined });
      const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');

      // Blank-only entry does not fire when launcher lacks supportsPreselectTarget === true.
      emitCommit();
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).not.toHaveBeenCalled();
      expect(
        logSpy.mock.calls.some(([entry]) =>
          String((entry as { message?: string })?.message).includes('[reason=unsupported_launcher]'),
        ),
      ).toBe(true);

      // A later call with a non-blank identifier equal to the entry key goes live with no preselectTarget.
      window.history.replaceState({}, '', '/path-confirmation');
      await kit.selectPlacements({ identifier: 'checkout/complete', attributes: { tier: 'gold' } });
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(1);
      expect(placements.mock.calls[0][0].preselect).toBeUndefined();
      expect(placements.mock.calls[0][0].identifier).toBe('checkout/complete');
      expect(placements.mock.calls[0][0].preselectTarget).toBeUndefined();

      // Ordinary entries still make their early calls on the same launcher.
      window.history.replaceState({}, '', '/ordinary-checkout');
      kit.onRouteChange?.();
      emitCommit();
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(2);
      expect(placements.mock.calls[1][0].preselect).toBe(true);
      expect(placements.mock.calls[1][0].identifier).toBe('ordinary-confirm');
      expect(placements.mock.calls[1][0].preselectTarget).toBeUndefined();
    });

    it('selects the host-matching blank-only entry for early call and arrival when two disjoint hosts share a checkout path', async () => {
      const otherHostEntry = {
        pathname: '/path-checkout',
        targetPageIdentifier: 'other_confirm',
        targetPagePathnames: ['/path-confirmation'],
        targetPageId: 'page-other',
        hosts: ['other-store.example.test'],
        attributeKeys: ['tier'],
      };
      const currentHostEntry = {
        pathname: '/path-checkout',
        targetPageIdentifier: 'current_confirm',
        targetPagePathnames: ['/path-confirmation'],
        targetPageId: 'page-current',
        hosts: [HOST],
        attributeKeys: ['tier'],
      };
      await setupKit({ pathnameTargets: [otherHostEntry, currentHostEntry] }, { supportsPreselectTarget: true });

      emitCommit();
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(1);
      expect(placements.mock.calls[0][0].preselect).toBe(true);
      expect(placements.mock.calls[0][0].identifier).toBe('current_confirm');
      expect(placements.mock.calls[0][0].preselectTarget).toEqual({
        key: 'current_confirm',
        kind: 'pathname',
        pageId: 'page-current',
      });

      window.history.replaceState({}, '', '/path-confirmation');
      await kit.selectPlacements({ identifier: '', attributes: { tier: 'gold' } });
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(2);
      expect(placements.mock.calls[1][0].preselect).toBeUndefined();
      expect(placements.mock.calls[1][0].preselectTarget).toEqual({
        key: 'current_confirm',
        kind: 'pathname',
        pageId: 'page-current',
      });
    });

    it('fires the blank-only entry on its own host when an ordinary entry shares the same checkout path on another host', async () => {
      const otherHostOrdinaryEntry = {
        pathname: '/path-checkout',
        targetPageIdentifier: 'ordinary-other-host',
        hosts: ['other-store.example.test'],
        attributeKeys: ['tier'],
      };
      await setupKit(
        { entries: [otherHostOrdinaryEntry], pathnameTargets: [BLANK_ONLY_ENTRY] },
        { supportsPreselectTarget: true },
      );

      emitCommit();
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(1);
      expect(placements.mock.calls[0][0].preselect).toBe(true);
      expect(placements.mock.calls[0][0].identifier).toBe('checkout/complete');
      expect(placements.mock.calls[0][0].preselectTarget).toEqual({
        key: 'checkout/complete',
        kind: 'pathname',
        pageId: 'page-confirm-99',
      });

      window.history.replaceState({}, '', '/path-confirmation');
      await kit.selectPlacements({ identifier: '', attributes: { tier: 'gold' } });
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(2);
      expect(placements.mock.calls[1][0].preselect).toBeUndefined();
      expect(placements.mock.calls[1][0].preselectTarget).toEqual({
        key: 'checkout/complete',
        kind: 'pathname',
        pageId: 'page-confirm-99',
      });
    });

    it('judges each arrival on its live raw pathname after a route change', async () => {
      const checkoutEntry = {
        ...BLANK_ONLY_ENTRY,
        targetPagePathnames: ['/checkout/complete'],
      };
      await setupKit({ pathnameTargets: [checkoutEntry] }, { supportsPreselectTarget: true });

      // Early call fires on /path-checkout.
      emitCommit();
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(1);
      expect(placements.mock.calls[0][0].preselect).toBe(true);
      expect(placements.mock.calls[0][0].preselectTarget).toEqual({
        key: 'checkout/complete',
        kind: 'pathname',
        pageId: 'page-confirm-99',
      });

      // Route changes to a non-matching path before arrival: judged on the arrival's own pathname.
      window.history.replaceState({}, '', '/other-page');
      await kit.selectPlacements({ identifier: '', attributes: { tier: 'gold' } });
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(2);
      expect(placements.mock.calls[1][0].preselectTarget).toBeUndefined();

      // Percent-encoded path does not match raw /checkout/complete.
      window.history.replaceState({}, '', '/checkout/%63omplete');
      await kit.selectPlacements({ identifier: '', attributes: { tier: 'gold' } });
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(3);
      expect(placements.mock.calls[2][0].preselectTarget).toBeUndefined();

      // Route changes to the matching raw pathname: arrival receives preselectTarget.
      window.history.replaceState({}, '', '/checkout/complete');
      await kit.selectPlacements({ identifier: '', attributes: { tier: 'gold' } });
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(4);
      expect(placements.mock.calls[3][0].preselectTarget).toEqual({
        key: 'checkout/complete',
        kind: 'pathname',
        pageId: 'page-confirm-99',
      });
    });

    it('still fires an ordinary off-route commit when a blank-only entry is present on an unsupported launcher', async () => {
      const loggedInUser = {
        getMPID: () => 'path-user',
        isLoggedIn: () => true,
        getUserIdentities: () => ({
          userIdentities: { customerid: 'path-user', email: 'path-user@example.test' },
        }),
        getAllUserAttributes: () => ({ tier: 'gold' }),
      };
      const originalGetCurrentUser = (window as any).mParticle.Identity?.getCurrentUser;
      (window as any).mParticle.Identity = {
        ...((window as any).mParticle.Identity || {}),
        getCurrentUser: () => loggedInUser,
      };
      kit.filters.filteredUser = loggedInUser;

      try {
        window.history.replaceState({}, '', '/other-page');
        await setupKit({ entries: [ORDINARY_ENTRY], pathnameTargets: [BLANK_ONLY_ENTRY] }, { supportsPreselectTarget: undefined });

        emitCommit();
        await vi.advanceTimersByTimeAsync(1);
        expect(placements).toHaveBeenCalledTimes(1);
        expect(placements.mock.calls[0][0].preselect).toBe(true);
        expect(placements.mock.calls[0][0].identifier).toBe('ordinary-confirm');
        expect(placements.mock.calls[0][0].preselectTarget).toBeUndefined();
      } finally {
        if ((window as any).mParticle.Identity) {
          (window as any).mParticle.Identity.getCurrentUser = originalGetCurrentUser;
        }
      }
    });

    it('fires an eligible blank-only entry on an off-route commit when an ordinary entry is scoped to another host', async () => {
      const loggedInUser = {
        getMPID: () => 'path-user',
        isLoggedIn: () => true,
        getUserIdentities: () => ({
          userIdentities: { customerid: 'path-user', email: 'path-user@example.test' },
        }),
        getAllUserAttributes: () => ({ tier: 'gold' }),
      };
      const originalGetCurrentUser = (window as any).mParticle.Identity?.getCurrentUser;
      (window as any).mParticle.Identity = {
        ...((window as any).mParticle.Identity || {}),
        getCurrentUser: () => loggedInUser,
      };
      kit.filters.filteredUser = loggedInUser;

      try {
        window.history.replaceState({}, '', '/other-page');
        await setupKit(
          {
            entries: [{ ...ORDINARY_ENTRY, hosts: ['other-store.example.test'] }],
            pathnameTargets: [BLANK_ONLY_ENTRY],
          },
          { supportsPreselectTarget: true },
        );

        emitCommit();
        await vi.advanceTimersByTimeAsync(1);
        expect(placements).toHaveBeenCalledTimes(1);
        expect(placements.mock.calls[0][0].preselect).toBe(true);
        expect(placements.mock.calls[0][0].identifier).toBe('checkout/complete');
        expect(placements.mock.calls[0][0].preselectTarget).toEqual({
          key: 'checkout/complete',
          kind: 'pathname',
          pageId: 'page-confirm-99',
        });
      } finally {
        if ((window as any).mParticle.Identity) {
          (window as any).mParticle.Identity.getCurrentUser = originalGetCurrentUser;
        }
      }
    });

    it('keeps an exact whitespace ordinary entry usable without supportsPreselectTarget and sends no preselectTarget', async () => {
      const whitespaceOrdinaryEntry = {
        pathname: '/ordinary-checkout',
        targetPageIdentifier: '   ',
        attributeKeys: ['email', 'tier'],
        identityKeys: ['email'],
      };
      window.history.replaceState({}, '', '/ordinary-checkout');
      await setupKit({ entries: [whitespaceOrdinaryEntry], pathnameTargets: [BLANK_ONLY_ENTRY] }, { supportsPreselectTarget: undefined });

      emitCommit();
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(1);
      expect(placements.mock.calls[0][0].preselect).toBe(true);
      expect(placements.mock.calls[0][0].identifier).toBe('   ');
      expect(placements.mock.calls[0][0].cacheMatchKeys).toEqual(['email', 'tier']);
      expect(placements.mock.calls[0][0].preselectTarget).toBeUndefined();

      window.history.replaceState({}, '', '/path-confirmation');
      await kit.selectPlacements({ identifier: '   ', attributes: { tier: 'gold' } });
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(2);
      expect(placements.mock.calls[1][0].preselect).toBeUndefined();
      expect(placements.mock.calls[1][0].identifier).toBe('   ');
      expect(placements.mock.calls[1][0].cacheMatchKeys).toEqual(['email', 'tier']);
      expect(placements.mock.calls[1][0].preselectTarget).toBeUndefined();

      // Even when the launcher supports preselectTarget, the exact whitespace ordinary match sends no preselectTarget.
      kit.launcher.supportsPreselectTarget = true;
      await kit.selectPlacements({ identifier: '   ', attributes: { tier: 'gold' } });
      await vi.advanceTimersByTimeAsync(1);
      expect(placements).toHaveBeenCalledTimes(3);
      expect(placements.mock.calls[2][0].cacheMatchKeys).toEqual(['email', 'tier']);
      expect(placements.mock.calls[2][0].preselectTarget).toBeUndefined();
    });

    it('blocks an off-route blank-only cart page-view entry on an excluded host even with launcher support', async () => {
      const populatedCartUser = {
        getMPID: () => 'path-user',
        isLoggedIn: () => true,
        getUserIdentities: () => ({
          userIdentities: { customerid: 'path-user', email: 'path-user@example.test' },
        }),
        getAllUserAttributes: () => ({ tier: 'gold', cart: ['sku-1'] }),
      };
      const originalGetCurrentUser = (window as any).mParticle.Identity?.getCurrentUser;
      (window as any).mParticle.Identity = {
        ...((window as any).mParticle.Identity || {}),
        getCurrentUser: () => populatedCartUser,
      };
      const otherHostCartEntry = {
        pathname: '/product/*',
        targetPageIdentifier: 'other_cart_confirm',
        targetPagePathnames: ['/bag/complete'],
        targetPageId: 'page-bag-other',
        hosts: ['other-store.example.test'],
        attributeKeys: ['tier'],
        cartIntent: true,
        cartUserAttribute: 'cart',
      };
      kit.filters.filteredUser = populatedCartUser;
      kit.userAttributes = { tier: 'gold', cart: ['sku-1'] };
      window.history.replaceState({}, '', '/browse');
      try {
        await setupKit({ pathnameTargets: [otherHostCartEntry] }, { supportsPreselectTarget: true });

        kit.process({ EventDataType: MessageType.PageView, EventName: 'Browse', EventAttributes: {} });
        await vi.advanceTimersByTimeAsync(1);
        expect(placements).toHaveBeenCalledTimes(0);
      } finally {
        if ((window as any).mParticle.Identity) {
          (window as any).mParticle.Identity.getCurrentUser = originalGetCurrentUser;
        }
      }
    });

    it('fires an off-route blank-only cart page-view entry on a listed host when the launcher supports preselectTarget', async () => {
      const populatedCartUser = {
        getMPID: () => 'path-user',
        isLoggedIn: () => true,
        getUserIdentities: () => ({
          userIdentities: { customerid: 'path-user', email: 'path-user@example.test' },
        }),
        getAllUserAttributes: () => ({ tier: 'gold', cart: ['sku-1'] }),
      };
      const originalGetCurrentUser = (window as any).mParticle.Identity?.getCurrentUser;
      (window as any).mParticle.Identity = {
        ...((window as any).mParticle.Identity || {}),
        getCurrentUser: () => populatedCartUser,
      };
      const listedHostCartEntry = {
        pathname: '/product/*',
        targetPageIdentifier: 'listed_cart_confirm',
        targetPagePathnames: ['/bag/complete'],
        targetPageId: 'page-bag-listed',
        hosts: [HOST],
        attributeKeys: ['tier'],
        cartIntent: true,
        cartUserAttribute: 'cart',
      };
      kit.filters.filteredUser = populatedCartUser;
      kit.userAttributes = { tier: 'gold', cart: ['sku-1'] };
      window.history.replaceState({}, '', '/browse');
      try {
        await setupKit({ pathnameTargets: [listedHostCartEntry] }, { supportsPreselectTarget: true });

        kit.process({ EventDataType: MessageType.PageView, EventName: 'Browse', EventAttributes: {} });
        await vi.advanceTimersByTimeAsync(1);
        expect(placements).toHaveBeenCalledTimes(1);
        expect(placements.mock.calls[0][0].preselect).toBe(true);
        expect(placements.mock.calls[0][0].identifier).toBe('listed_cart_confirm');
        expect(placements.mock.calls[0][0].preselectTarget).toEqual({
          key: 'listed_cart_confirm',
          kind: 'pathname',
          pageId: 'page-bag-listed',
        });
      } finally {
        if ((window as any).mParticle.Identity) {
          (window as any).mParticle.Identity.getCurrentUser = originalGetCurrentUser;
        }
      }
    });

    describe('query-string include and exclude lists on arrival', () => {
      const LISTED = ['visa', 'amex'];
      const QUERY_CARRY_ENTRY = {
        ...BLANK_ONLY_ENTRY,
        targetPageQueryInclude: ['booking_success'],
        targetPageQueryExclude: ['booking_success=preview'],
        attributeKeys: ['tier', 'paymenttype'],
        preselectAttributeDefaults: { paymenttype: { value: 'visa', byLastArrival: LISTED } },
      };
      const carried = () =>
        readPreselectLastArrival(ACCOUNT_ID, 'checkout/complete', 'paymenttype', LISTED, 'path-user');

      afterEach(() => {
        clearPreselectLastArrivals(ACCOUNT_ID);
      });

      it('omits preselectTarget, logs no arrival_without_fire, and keeps carried payment value intact on disqualified arrivals', async () => {
        await setupKit({ queryPathnameTargets: [QUERY_CARRY_ENTRY] }, { supportsPreselectTarget: true });
        const logSpy = vi.spyOn(kit.loggingService, 'logPlacementDiagnostic');
        const hasArrivalWithoutFire = () =>
          logSpy.mock.calls.some(([entry]) =>
            String((entry as { message?: string })?.message).includes('[reason=arrival_without_fire]'),
          );

        // Qualifying arrival attaches preselectTarget, logs arrival_without_fire (no prior fire),
        // and records the carried payment value.
        window.history.replaceState({}, '', '/path-confirmation?booking_success=1');
        await kit.selectPlacements({ identifier: '', attributes: { tier: 'gold', paymenttype: 'amex' } });
        await vi.advanceTimersByTimeAsync(1);
        expect(placements).toHaveBeenCalledTimes(1);
        expect(placements.mock.calls[0][0].preselectTarget).toEqual({
          key: 'checkout/complete',
          kind: 'pathname',
          pageId: 'page-confirm-99',
        });
        expect(hasArrivalWithoutFire()).toBe(true);
        expect(carried()).toBe('amex');

        logSpy.mockClear();

        // Disqualified arrival (missing include term): omits preselectTarget, logs no arrival_without_fire,
        // and neither records 'visa' nor clears the carried 'amex' value.
        window.history.replaceState({}, '', '/path-confirmation?tab=notes');
        await kit.selectPlacements({ identifier: '', attributes: { tier: 'gold', paymenttype: 'visa' } });
        await vi.advanceTimersByTimeAsync(1);
        expect(placements).toHaveBeenCalledTimes(2);
        expect(placements.mock.calls[1][0].preselectTarget).toBeUndefined();
        expect(hasArrivalWithoutFire()).toBe(false);
        expect(carried()).toBe('amex');

        // Disqualified arrival (excluded term beats include term): same guarantees.
        window.history.replaceState({}, '', '/path-confirmation?booking_success=preview');
        await kit.selectPlacements({ identifier: '', attributes: { tier: 'gold', paymenttype: 'visa' } });
        await vi.advanceTimersByTimeAsync(1);
        expect(placements).toHaveBeenCalledTimes(3);
        expect(placements.mock.calls[2][0].preselectTarget).toBeUndefined();
        expect(hasArrivalWithoutFire()).toBe(false);
        expect(carried()).toBe('amex');

        // Next early call still carries 'amex'.
        window.history.replaceState({}, '', '/path-checkout');
        kit.onRouteChange?.();
        emitCommit();
        await vi.advanceTimersByTimeAsync(1);
        const earlyCall = placements.mock.calls
          .map(([options]) => options)
          .find((options) => options.preselect === true);
        expect(earlyCall.attributes.paymenttype).toBe('amex');
      });

      it('strips both hosts gate-only cart keys from the launcher placement call on a host B query target cart page view', async () => {
        const hostACartKey = 'hostACartItems';
        const hostBCartKey = 'hostBCartItems';
        const cartAttributes = {
          tier: 'gold',
          [hostACartKey]: ['sku-a'],
          [hostBCartKey]: ['sku-b'],
        };
        const populatedCartUser = {
          getMPID: () => 'path-user',
          isLoggedIn: () => true,
          getUserIdentities: () => ({
            userIdentities: { customerid: 'path-user', email: 'path-user@example.test' },
          }),
          getAllUserAttributes: () => cartAttributes,
        };
        const originalGetCurrentUser = (window as any).mParticle.Identity?.getCurrentUser;
        (window as any).mParticle.Identity = {
          ...((window as any).mParticle.Identity || {}),
          getCurrentUser: () => populatedCartUser,
        };
        kit.filters.filteredUser = populatedCartUser;
        kit.userAttributes = { ...cartAttributes };
        window.history.replaceState({}, '', '/browse');
        try {
          await setupKit(
            {
              entries: [
                {
                  pathname: '/product/*',
                  targetPageIdentifier: 'host_a_cart_confirm',
                  hosts: ['other-store.example.test'],
                  attributeKeys: ['tier'],
                  cartIntent: true,
                  cartUserAttribute: hostACartKey,
                },
              ],
              queryPathnameTargets: [
                {
                  pathname: '/other-cart',
                  targetPageIdentifier: 'host_b_query_cart_confirm',
                  targetPagePathnames: ['/other-confirm'],
                  targetPageId: 'page-other-1',
                  hosts: [HOST],
                  attributeKeys: ['tier'],
                  cartIntent: true,
                  cartUserAttribute: hostBCartKey,
                  targetPageQueryExclude: ['preview=1'],
                },
              ],
            },
            { supportsPreselectTarget: true },
          );
          kit.setUserAttribute(hostACartKey, ['sku-a']);
          kit.setUserAttribute(hostBCartKey, ['sku-b']);
          await vi.advanceTimersByTimeAsync(1);

          kit.process({ EventDataType: MessageType.PageView, EventName: 'Browse', EventAttributes: {} });
          await vi.advanceTimersByTimeAsync(1);
          expect(placements).toHaveBeenCalledTimes(1);
          expect(placements.mock.calls[0][0].preselect).toBe(true);
          expect(placements.mock.calls[0][0].identifier).toBe('host_b_query_cart_confirm');
          expect(placements.mock.calls[0][0].attributes).toEqual(expect.objectContaining({ tier: 'gold' }));
          expect(placements.mock.calls[0][0].attributes).not.toHaveProperty(hostACartKey);
          expect(placements.mock.calls[0][0].attributes).not.toHaveProperty(hostBCartKey);
        } finally {
          if ((window as any).mParticle.Identity) {
            (window as any).mParticle.Identity.getCurrentUser = originalGetCurrentUser;
          }
        }
      });

      it('preserves both cart attributes on an on-route preselection call when two ordinary cart entries have no query targets', async () => {
        const hostACartKey = 'hostACartItems';
        const hostBCartKey = 'hostBCartItems';
        const cartAttributes = {
          tier: 'gold',
          [hostACartKey]: ['sku-a'],
          [hostBCartKey]: ['sku-b'],
        };
        const populatedCartUser = {
          getMPID: () => 'path-user',
          isLoggedIn: () => true,
          getUserIdentities: () => ({
            userIdentities: { customerid: 'path-user', email: 'path-user@example.test' },
          }),
          getAllUserAttributes: () => cartAttributes,
        };
        const originalGetCurrentUser = (window as any).mParticle.Identity?.getCurrentUser;
        (window as any).mParticle.Identity = {
          ...((window as any).mParticle.Identity || {}),
          getCurrentUser: () => populatedCartUser,
        };
        kit.filters.filteredUser = populatedCartUser;
        kit.userAttributes = { ...cartAttributes };
        window.history.replaceState({}, '', '/ordinary-checkout');
        try {
          await setupKit(
            {
              entries: [
                {
                  pathname: '/ordinary-checkout',
                  targetPageIdentifier: 'ordinary-confirm',
                  hosts: [HOST],
                  attributeKeys: ['tier'],
                  cartIntent: true,
                  cartUserAttribute: hostACartKey,
                },
                {
                  pathname: '/other-checkout',
                  targetPageIdentifier: 'other-confirm',
                  hosts: ['other-store.example.test'],
                  attributeKeys: ['tier'],
                  cartIntent: true,
                  cartUserAttribute: hostBCartKey,
                },
              ],
            },
            { supportsPreselectTarget: true },
          );
          kit.setUserAttribute(hostACartKey, ['sku-a']);
          kit.setUserAttribute(hostBCartKey, ['sku-b']);
          await vi.advanceTimersByTimeAsync(1);

          kit.onRouteChange?.();
          vi.setSystemTime(Date.now() + 1);
          kit.onCheckoutIntent(
            Object.freeze({ kind: 'cart', t: Date.now(), source: 'label', pathname: '/ordinary-checkout' }),
          );
          await vi.advanceTimersByTimeAsync(1);
          expect(placements).toHaveBeenCalledTimes(1);
          expect(placements.mock.calls[0][0].preselect).toBe(true);
          expect(placements.mock.calls[0][0].identifier).toBe('ordinary-confirm');
          expect(placements.mock.calls[0][0].attributes).toEqual(
            expect.objectContaining({
              tier: 'gold',
              [hostACartKey]: ['sku-a'],
              [hostBCartKey]: ['sku-b'],
            }),
          );
        } finally {
          if ((window as any).mParticle.Identity) {
            (window as any).mParticle.Identity.getCurrentUser = originalGetCurrentUser;
          }
        }
      });
    });
  });

  describe('empty-value attribute overrides and protected keys', () => {
    it('lets an empty call attribute override and clear a case-mismatched cached user attribute without overriding protected keys', async () => {
      const kit = (window as any).mParticle.forwarder;
      const placements = vi.fn().mockResolvedValue({});
      const prevLauncher = kit.launcher;
      const prevFilters = kit.filters;
      const prevMpid = kit._userAttributesMpid;
      try {
        await kit.init({ accountId: '123456' }, reportService.cb, true, null, {});
        kit.launcher = { selectPlacements: placements } as any;
        kit.filters = {
          userAttributeFilters: [],
          filterUserAttributes: (attrs: Record<string, unknown>) => ({ ...attrs }),
          filteredUser: {
            getMPID: () => '12345',
            getUserIdentities: () => ({ userIdentities: {} }),
            getAllUserAttributes: () => ({}),
          },
        } as any;
        kit.userAttributes = {
          FirstName: 'Ada',
          custom_attr: 'stored',
          noFunctional: 'true',
          noTargeting: 'true',
          doNotShareOrSell: 'true',
          gpcEnabled: 'true',
          sandbox: 'true',
        };
        kit._userAttributesMpid = '12345';

        await kit.selectPlacements({
          identifier: 'checkout',
          attributes: {
            firstname: '',
            custom_attr: '',
            noFunctional: '',
            NOTARGETING: '',
            doNotShareOrSell: '',
            gpcEnabled: '',
            SANDBOX: '',
          },
        });

        expect(placements).toHaveBeenCalledTimes(1);
        const firstSent = placements.mock.calls[0][0].attributes;
        expect(firstSent.firstname).toBe('');
        expect(firstSent.FirstName).toBeUndefined();
        expect(firstSent.custom_attr).toBe('');
        expect(firstSent.noFunctional).toBe('true');
        expect(firstSent.noTargeting).toBe('true');
        expect(firstSent.doNotShareOrSell).toBe('true');
        expect(firstSent.gpcEnabled).toBe('true');
        expect(firstSent.sandbox).toBe('true');
        expect(firstSent.SANDBOX).toBeUndefined();

        await kit.selectPlacements({
          identifier: 'checkout',
          attributes: {},
        });

        expect(placements).toHaveBeenCalledTimes(2);
        const secondSent = placements.mock.calls[1][0].attributes;
        expect(secondSent.FirstName).toBeUndefined();
        expect(secondSent.firstname).toBe('');
        expect(secondSent.custom_attr).toBe('');
        expect(secondSent.noFunctional).toBe('true');
        expect(secondSent.noTargeting).toBe('true');
        expect(secondSent.doNotShareOrSell).toBe('true');
        expect(secondSent.gpcEnabled).toBe('true');
        expect(secondSent.sandbox).toBe('true');
      } finally {
        kit.launcher = prevLauncher;
        kit.filters = prevFilters;
        kit._userAttributesMpid = prevMpid;
      }
    });

    it('does not restore a cached attribute excluded by the active workspace filter after a blank override', async () => {
      const kit = (window as any).mParticle.forwarder;
      const placements = vi.fn().mockResolvedValue({});
      const prevLauncher = kit.launcher;
      const prevFilters = kit.filters;
      const prevMpid = kit._userAttributesMpid;
      try {
        await kit.init({ accountId: '123456' }, reportService.cb, true, null, {});
        kit.launcher = { selectPlacements: placements } as any;
        kit.filters = {
          userAttributeFilters: [],
          filterUserAttributes: (attrs: Record<string, unknown>) =>
            Object.fromEntries(Object.entries(attrs).filter(([key]) => key.toLowerCase() !== 'tier')),
          filteredUser: {
            getMPID: () => '12345',
            getUserIdentities: () => ({ userIdentities: {} }),
            getAllUserAttributes: () => ({}),
          },
        } as any;
        kit.userAttributes = { tier: 'gold', other: 'keep' };
        kit._userAttributesMpid = '12345';

        await kit.selectPlacements({
          identifier: 'checkout',
          attributes: { tier: '' },
        });

        expect(placements).toHaveBeenCalledTimes(1);
        expect(placements.mock.calls[0][0].attributes.tier).toBeUndefined();
        expect(kit.userAttributes).toEqual({ other: 'keep' });

        await kit.selectPlacements({
          identifier: 'checkout',
          attributes: {},
        });

        expect(placements).toHaveBeenCalledTimes(2);
        expect(placements.mock.calls[1][0].attributes.tier).toBeUndefined();
        expect(placements.mock.calls[1][0].attributes.other).toBe('keep');
      } finally {
        kit.launcher = prevLauncher;
        kit.filters = prevFilters;
        kit._userAttributesMpid = prevMpid;
      }
    });

    it('reads each incoming property once in mergePlacementAttributes so changing getters stay consistent', () => {
      let reads = 0;
      const incoming: Record<string, unknown> = {};
      Object.defineProperty(incoming, 'sandbox', {
        enumerable: true,
        get() {
          reads += 1;
          return reads === 1 ? 'false' : '';
        },
      });

      const merged = mergePlacementAttributes({ sandbox: 'true' }, incoming);
      expect(reads).toBe(1);
      expect(merged.sandbox).toBe('false');
    });

    it('clears an ordinary attribute while preserving a protected key across three selectPlacements calls on the attached RoktKit', async () => {
      const kit = (window as any).mParticle.forwarder;
      const placements = vi.fn().mockResolvedValue({});
      const prevLauncher = kit.launcher;
      const prevFilters = kit.filters;
      const prevMpid = kit._userAttributesMpid;
      const profileAttributes: Record<string, unknown> = {};

      try {
        const currentUser = {
          getMPID: () => '12345',
          getUserIdentities: () => ({ userIdentities: { email: 'shopper@example.com' } }),
          getAllUserAttributes: () => ({ ...profileAttributes }),
        };

        await kit.init({ accountId: '123456' }, reportService.cb, true, null, {});
        kit.launcher = { selectPlacements: placements } as any;
        kit.filters = {
          userAttributeFilters: [],
          filterUserAttributes: (attrs: Record<string, unknown>) => ({ ...attrs }),
          filteredUser: currentUser,
        } as any;
        kit._userAttributesMpid = '12345';

        profileAttributes.tier = 'gold';
        profileAttributes.noTargeting = true;
        kit.setUserAttribute('tier', 'gold');
        kit.setUserAttribute('noTargeting', true);
        await kit.selectPlacements({ identifier: 'checkout', attributes: { tier: 'gold', noTargeting: true } });
        profileAttributes.tier = '';
        kit.setUserAttribute('tier', '');
        await kit.selectPlacements({ identifier: 'checkout', attributes: { tier: '', noTargeting: '' } });
        await kit.selectPlacements({ identifier: 'checkout', attributes: {} });

        expect(kit.userAttributes.tier).toBe('');
        expect(kit.userAttributes.noTargeting).toBe(true);
        expect(placements).toHaveBeenCalledTimes(3);
        expect(placements.mock.calls[0][0].attributes.tier).toBe('gold');
        expect(placements.mock.calls[0][0].attributes.noTargeting).toBe(true);
        expect(placements.mock.calls[1][0].attributes.tier).toBe('');
        expect(placements.mock.calls[1][0].attributes.noTargeting).toBe(true);
        expect(placements.mock.calls[2][0].attributes.tier).toBe('');
        expect(placements.mock.calls[2][0].attributes.noTargeting).toBe(true);
      } finally {
        kit.launcher = prevLauncher;
        kit.filters = prevFilters;
        kit._userAttributesMpid = prevMpid;
      }
    });
  });
});
