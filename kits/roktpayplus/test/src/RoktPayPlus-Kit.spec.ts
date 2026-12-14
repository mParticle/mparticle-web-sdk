import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { SDKEvent } from '@mparticle/web-sdk/internal';
import { RoktPayPlusKit } from '../../src/RoktPayPlus-Kit';

const PAGE_VIEW = 3;
const PAGE_EVENT = 4;
const SESSION_START = 1;

interface Posted {
  message: { source: string; type: string; detail?: Record<string, unknown>; trigger?: string };
  targetOrigin: string;
}

function pageView(name: string, attrs: Record<string, string> = {}): SDKEvent {
  return { EventDataType: PAGE_VIEW, EventName: name, EventAttributes: attrs } as unknown as SDKEvent;
}
// Report the framing window's origin the way Chromium and Safari do (location.ancestorOrigins).
// jsdom does not implement it, which is how Firefox behaves; pass undefined to model that.
// Pass several origins for nested frames: the first is the direct parent, the last the top window.
function setAncestorOrigin(...origins: Array<string | undefined>): void {
  const list = origins.filter((o): o is string => o !== undefined);
  Object.defineProperty(window.location, 'ancestorOrigins', {
    value: list.length === 0 ? undefined : Object.assign(list.slice(), { item: (i: number) => list[i] }),
    configurable: true,
  });
}

// A kit with the SDK logger stub mParticle sets before init().
function kitWithLogger(): { kit: RoktPayPlusKit; warning: ReturnType<typeof vi.fn> } {
  const kit = new RoktPayPlusKit();
  const warning = vi.fn();
  kit.logger = { warning };
  return { kit, warning };
}

function customEvent(name: string, attrs: Record<string, string> = {}): SDKEvent {
  return { EventDataType: PAGE_EVENT, EventName: name, EventAttributes: attrs } as unknown as SDKEvent;
}

describe('RoktPayPlusKit', () => {
  let posted: Posted[];
  let parentDescriptor: PropertyDescriptor | undefined;

  beforeEach(() => {
    posted = [];
    // Pay+ runs in an iframe; the kit posts to window.parent. Stub it to capture.
    parentDescriptor = Object.getOwnPropertyDescriptor(window, 'parent');
    Object.defineProperty(window, 'parent', {
      value: {
        postMessage: (message: Posted['message'], targetOrigin: string) => posted.push({ message, targetOrigin }),
      },
      configurable: true,
    });
  });

  afterEach(() => {
    if (parentDescriptor) {
      Object.defineProperty(window, 'parent', parentDescriptor);
    }
    setAncestorOrigin(undefined);
    vi.restoreAllMocks();
  });

  const typesOf = () => posted.map((p) => p.message.type);
  const ofType = (t: string) => posted.filter((p) => p.message.type === t);

  describe('default behavior (no settings)', () => {
    let kit: RoktPayPlusKit;
    beforeEach(() => {
      kit = new RoktPayPlusKit();
      kit.init({});
      // Later signals in this block are checked with the parent's origin known.
      setAncestorOrigin('https://apps.rokt.com');
    });

    it('emits initiated on init, never to the wildcard origin', () => {
      // No ancestorOrigins (as in Firefox): one post per default origin; the browser delivers
      // only the one matching the parent.
      expect(ofType('initiated').length).toBe(4);
      expect(posted[0].message.source).toBe('rokt-payplus-kit');
      expect(posted.map((p) => p.targetOrigin)).toEqual([
        'https://apps.rokt.com',
        'https://apps.rokt-api.com',
        'https://wsdk.rokt.com',
        'https://apps-demo.rokt.com',
      ]);
    });

    it('emits stepComplete for any page view', () => {
      kit.process(pageView('signup-email'));
      const steps = ofType('stepComplete');
      expect(steps.length).toBe(1);
      expect(steps[0].message.detail).toEqual({ step: 'signup-email' });
    });

    it('emits approved for a custom event named conversion, without its attributes', () => {
      kit.process(customEvent('conversion', { conversiontype: 'signup', email: 'a@example.com' }));
      const approved = ofType('approved');
      expect(approved.length).toBe(1);
      expect(approved[0].targetOrigin).toBe('https://apps.rokt.com');
      expect(approved[0].message.detail).toBeUndefined();
      expect(approved[0].message.type).toBe('approved');
    });

    it('ignores custom events that are not the conversion', () => {
      kit.process(customEvent('Button Clicked'));
      expect(ofType('approved').length).toBe(0);
      expect(ofType('stepComplete').length).toBe(0);
    });

    it('does not emit on session start', () => {
      kit.process({ EventDataType: SESSION_START } as unknown as SDKEvent);
      expect(typesOf().filter((t) => t !== 'initiated').length).toBe(0);
    });
  });

  describe('configured funnel', () => {
    let kit: RoktPayPlusKit;
    beforeEach(() => {
      setAncestorOrigin('https://apps.rokt.com');
      kit = new RoktPayPlusKit();
      kit.init({
        progressionScreenNames: 'signup-password, signup-verify',
        approvedEventName: 'Account Created',
      });
    });

    it('emits stepComplete only for the configured progression screens', () => {
      kit.process(pageView('signup-email'));
      kit.process(pageView('signup-password'));
      kit.process(pageView('signup-verify'));
      const steps = ofType('stepComplete');
      expect(steps.length).toBe(2);
      expect(steps.map((s) => s.message.detail)).toEqual([{ step: 'signup-password' }, { step: 'signup-verify' }]);
    });

    it('reads the screen name from the screen_name attribute, not the generic page name', () => {
      kit.process(pageView('page view', { screen_name: 'signup-verify', url: 'https://example.com/signup' }));
      const steps = ofType('stepComplete');
      expect(steps.length).toBe(1);
      expect(steps[0].message.detail).toEqual({ step: 'signup-verify' });
    });

    it('emits approved on the configured conversion custom event, without its attributes', () => {
      kit.process(customEvent('Account Created', { plan: 'pro' }));
      const approved = ofType('approved');
      expect(approved.length).toBe(1);
      expect(approved[0].message.detail).toBeUndefined();
    });

    it('does not treat a page view as the conversion', () => {
      kit.process(pageView('Account Created'));
      expect(ofType('approved').length).toBe(0);
    });
  });

  describe('gwpApprovedEventName setting', () => {
    it('emits gwpApproved for the configured custom event, without the event attributes', () => {
      setAncestorOrigin('https://apps.rokt.com');
      const kit = new RoktPayPlusKit();
      kit.init({ gwpApprovedEventName: 'Gift Purchase Completed' });
      kit.process(customEvent('Gift Purchase Completed', { sku: 'gwp-123', amount: '49.99' }));
      const gwp = ofType('gwpApproved');
      expect(gwp.length).toBe(1);
      expect(gwp[0].message.detail).toBeUndefined();
      expect(Object.keys(gwp[0].message).sort()).toEqual(['source', 'trigger', 'type']);
      expect(gwp[0].message.trigger).toBe("logEvent('Gift Purchase Completed')");
      expect(ofType('approved').length).toBe(0);
    });

    it('suppresses the default conversion fallback once gwpApprovedEventName is configured', () => {
      setAncestorOrigin('https://apps.rokt.com');
      const kit = new RoktPayPlusKit();
      kit.init({ gwpApprovedEventName: 'Gift Purchase Completed' });
      kit.process(customEvent('conversion'));
      expect(ofType('approved').length).toBe(0);
    });
  });

  describe('custom event detail allow-list', () => {
    beforeEach(() => setAncestorOrigin('https://apps.rokt.com'));

    it('forwards only a string step attribute as detail.step', () => {
      const kit = new RoktPayPlusKit();
      kit.init({ purchaseCompletedEventName: 'Order Placed' });
      kit.process(customEvent('Order Placed', { step: 'payment', amount: '49.99', email: 'a@example.com' }));
      const done = ofType('purchaseCompleted');
      expect(done.length).toBe(1);
      expect(done[0].message.detail).toEqual({ step: 'payment' });
    });

    it('forwards step on the default conversion too', () => {
      const kit = new RoktPayPlusKit();
      kit.init({});
      kit.process(customEvent('conversion', { step: 'done', orderId: '123' }));
      expect(ofType('approved')[0].message.detail).toEqual({ step: 'done' });
    });

    it('sends no detail when step is missing or not a string', () => {
      const kit = new RoktPayPlusKit();
      kit.init({ approvedEventName: 'Approved' });
      kit.process(customEvent('Approved', { orderId: '123' }));
      kit.process({ EventDataType: PAGE_EVENT, EventName: 'Approved', EventAttributes: { step: 3 } } as unknown as SDKEvent);
      expect(ofType('approved').map((p) => p.message.detail)).toEqual([undefined, undefined]);
    });
  });

  describe('target origin', () => {
    it('posts only to the parent origin when it is allowed', () => {
      setAncestorOrigin('https://apps.rokt-api.com');
      new RoktPayPlusKit().init({});
      expect(posted.map((p) => p.targetOrigin)).toEqual(['https://apps.rokt-api.com']);
    });

    it('does not post, and warns once, when the parent origin is not allowed', () => {
      setAncestorOrigin('https://attacker.example');
      const consoleWarn = vi.spyOn(window.console, 'warn');
      const { kit, warning } = kitWithLogger();
      kit.init({});
      kit.process(pageView('signup-email'));
      kit.process(customEvent('conversion', { email: 'a@example.com' }));
      expect(posted.length).toBe(0);
      expect(warning).toHaveBeenCalledTimes(1);
      expect(consoleWarn).not.toHaveBeenCalled();
    });

    it('replaces the defaults with allowedParentOrigins', () => {
      setAncestorOrigin('https://rokt.partner.example');
      new RoktPayPlusKit().init({ allowedParentOrigins: 'https://rokt.partner.example, https://other.example/' });
      expect(posted.map((p) => p.targetOrigin)).toEqual(['https://rokt.partner.example']);

      posted = [];
      setAncestorOrigin('https://apps.rokt.com');
      new RoktPayPlusKit().init({ allowedParentOrigins: 'https://rokt.partner.example' });
      expect(posted.length).toBe(0);
    });

    it('posts to each configured origin when the browser does not report the parent origin', () => {
      new RoktPayPlusKit().init({ allowedParentOrigins: 'https://a.example,https://b.example' });
      expect(posted.map((p) => p.targetOrigin)).toEqual(['https://a.example', 'https://b.example']);
    });

    it('ignores entries that are not https origins, and never posts to *', () => {
      new RoktPayPlusKit().init({
        allowedParentOrigins:
          '*, http://insecure.example, https://a.example/path, https://q.example/?x=1, https://u:p@c.example, not a url, https://ok.example',
      });
      expect(posted.map((p) => p.targetOrigin)).toEqual(['https://ok.example']);
    });

    it('posts once per origin when entries normalise to the same origin', () => {
      // Without ancestorOrigins every allowed origin is posted to; a duplicate would deliver twice.
      new RoktPayPlusKit().init({ allowedParentOrigins: 'https://a.example, https://A.example:443/, https://a.example/' });
      expect(posted.map((p) => p.targetOrigin)).toEqual(['https://a.example']);
    });

    it('drops an entry with a backslash, which URL parsing would turn into a path', () => {
      new RoktPayPlusKit().init({ allowedParentOrigins: 'https://a.test\\folder, https://ok.example' });
      expect(posted.map((p) => p.targetOrigin)).toEqual(['https://ok.example']);
    });

    it('does not warn or throw without an SDK logger', () => {
      setAncestorOrigin('https://attacker.example');
      expect(() => new RoktPayPlusKit().init({})).not.toThrow();
      expect(posted.length).toBe(0);
    });

    it('drops an entry whose path only normalises to the root', () => {
      new RoktPayPlusKit().init({ allowedParentOrigins: 'https://a.example/./, https://b.example/x/.., https://ok.example' });
      expect(posted.map((p) => p.targetOrigin)).toEqual(['https://ok.example']);
    });

    it('normalises host case, a default port and a trailing slash', () => {
      new RoktPayPlusKit().init({ allowedParentOrigins: 'https://Apps.Example.com:443/' });
      expect(posted.map((p) => p.targetOrigin)).toEqual(['https://apps.example.com']);
    });

    it('checks the direct parent, not the top window, when frames are nested', () => {
      setAncestorOrigin('https://apps.rokt.com', 'https://partner.example');
      const first = kitWithLogger();
      first.kit.init({});
      expect(posted.map((p) => p.targetOrigin)).toEqual(['https://apps.rokt.com']);
      expect(first.warning).not.toHaveBeenCalled();

      posted = [];
      setAncestorOrigin('https://partner.example', 'https://apps.rokt.com');
      const second = kitWithLogger();
      second.kit.init({});
      expect(posted.length).toBe(0);
      expect(second.warning).toHaveBeenCalledTimes(1);
    });

    it("posts to each allowed origin when the parent origin is reported as 'null'", () => {
      // Treated like a browser that does not report the origin: the browser still delivers only
      // to a window whose origin matches the target, so nothing reaches an opaque origin.
      setAncestorOrigin('null');
      new RoktPayPlusKit().init({ allowedParentOrigins: 'https://a.example,https://b.example' });
      expect(posted.map((p) => p.targetOrigin)).toEqual(['https://a.example', 'https://b.example']);
    });

    it('does not post when every configured entry is invalid', () => {
      const { kit, warning } = kitWithLogger();
      kit.init({ allowedParentOrigins: '*' });
      expect(posted.length).toBe(0);
      expect(warning).toHaveBeenCalledTimes(1);
    });

    it('allows http only for localhost', () => {
      new RoktPayPlusKit().init({ allowedParentOrigins: 'http://localhost:9009, http://127.0.0.1:8080' });
      expect(posted.map((p) => p.targetOrigin)).toEqual(['http://localhost:9009', 'http://127.0.0.1:8080']);
    });
  });

  describe('embedding guard', () => {
    it('makes no postMessage calls when not framed (parent === self)', () => {
      // Restore the real window.parent so the page looks top-level (jsdom: parent === window).
      if (parentDescriptor) {
        Object.defineProperty(window, 'parent', parentDescriptor);
      }
      const spy = vi.spyOn(window, 'postMessage');
      const { kit, warning } = kitWithLogger();
      kit.init({});
      kit.process(pageView('signup-email'));
      kit.process(customEvent('conversion'));

      expect(spy).not.toHaveBeenCalled();
      expect(posted.length).toBe(0);
      expect(warning).not.toHaveBeenCalled();
      spy.mockRestore();
    });
  });

  describe('registration', () => {
    it('register() populates config.kits with the constructor', async () => {
      const mod = await import('../../src/RoktPayPlus-Kit');
      const config: { kits?: Record<string, { constructor: new () => RoktPayPlusKit }> } = {};
      mod.register(config);
      expect(config.kits).toBeTruthy();
      expect(typeof config.kits!.RoktPayPlus.constructor).toBe('function');
      const instance = new config.kits!.RoktPayPlus.constructor();
      expect(instance.name).toBe('RoktPayPlus');
    });
  });
});
