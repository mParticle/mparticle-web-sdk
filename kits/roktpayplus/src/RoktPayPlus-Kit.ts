//  Copyright 2026 Rokt Pte Ltd
//
//  Licensed under the Apache License, Version 2.0 (the "License");
//  you may not use this file except in compliance with the License.
//  You may obtain a copy of the License at
//
//      http://www.apache.org/licenses/LICENSE-2.0
//
//  Unless required by applicable law or agreed to in writing, software
//  distributed under the License is distributed on an "AS IS" BASIS,
//  WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
//  See the License for the specific language governing permissions and
//  limitations under the License.
//
// Rokt Pay+ mParticle web kit.
//
// Re-emits the events an advertiser already logs through the mParticle web SDK to the
// embedding Rokt Pay+ plugin as postMessage signals. Everything lives in this single file.
//
//   - Page views drive funnel progression (stepComplete), matched on the screen name.
//   - Custom events drive the conversion and other outcomes, matched on the event name.
//   - initiated is emitted once when the kit initializes.

import type { KitInterface, SDKEvent } from '@mparticle/web-sdk/internal';

// ============================================================
// Constants
// ============================================================

const name = 'RoktPayPlus';

// Module ID assigned by mParticle when the kit is registered.
const moduleId = 184;

// mParticle message types (SDKEvent.EventDataType values).
const MessageType = {
  SessionStart: 1,
  SessionEnd: 2,
  PageView: 3,
  PageEvent: 4,
} as const;

// The Pay+ signals the Rokt plugin understands. Values match the plugin's MessageEventType.
// `stepComplete` is the progression signal used by the Pay+ plugin.
const SIGNALS = {
  INITIATED: 'initiated',
  STEP_COMPLETE: 'stepComplete',
  APPROVED: 'approved',
  PENDING: 'pending',
  LOGGED_IN: 'loggedIn',
  ACCOUNT_CREATED: 'accountCreated',
  OFFER_SAVED: 'offerSaved',
  PURCHASE_COMPLETED: 'purchaseCompleted',
  FORM_SUBMITTED: 'formSubmitted',
  PENDING_SUCCESS: 'pendingSuccess',
  CLOSE: 'close',
  REMOVE_LOADING_OVERLAY: 'removeLoadingOverlay',
  GWP_APPROVED: 'gwpApproved',
} as const;

const DEFAULT_CONVERSION_EVENT_NAME = 'conversion';

// Origins the kit posts to when allowedParentOrigins is not configured: the Rokt-hosted origins
// that serve the Pay+ placement. A placement served from any other origin (a custom domain, a
// first-party proxy or a test environment) needs allowedParentOrigins set to its origin.
const DEFAULT_ALLOWED_PARENT_ORIGINS: ReadonlyArray<string> = [
  'https://apps.rokt.com',
  'https://apps.rokt-api.com',
  'https://wsdk.rokt.com',
  'https://apps-demo.rokt.com',
];

// Custom event settings: each maps a custom event name (or comma-separated list) to a signal.
const EVENT_SETTING_TO_SIGNAL: ReadonlyArray<{ setting: keyof RoktPayPlusKitSettings; signal: string }> = [
  { setting: 'approvedEventName', signal: SIGNALS.APPROVED },
  { setting: 'pendingEventName', signal: SIGNALS.PENDING },
  { setting: 'loggedInEventName', signal: SIGNALS.LOGGED_IN },
  { setting: 'accountCreatedEventName', signal: SIGNALS.ACCOUNT_CREATED },
  { setting: 'offerSavedEventName', signal: SIGNALS.OFFER_SAVED },
  { setting: 'purchaseCompletedEventName', signal: SIGNALS.PURCHASE_COMPLETED },
  { setting: 'formSubmittedEventName', signal: SIGNALS.FORM_SUBMITTED },
  { setting: 'pendingSuccessEventName', signal: SIGNALS.PENDING_SUCCESS },
  { setting: 'closeEventName', signal: SIGNALS.CLOSE },
  { setting: 'removeLoadingOverlayEventName', signal: SIGNALS.REMOVE_LOADING_OVERLAY },
  { setting: 'gwpApprovedEventName', signal: SIGNALS.GWP_APPROVED },
];

// ============================================================
// Types
// ============================================================

// Settings configured in the mParticle dashboard, delivered to init() as forwarderSettings.
interface RoktPayPlusKitSettings {
  progressionScreenNames?: string;
  approvedEventName?: string;
  pendingEventName?: string;
  loggedInEventName?: string;
  accountCreatedEventName?: string;
  offerSavedEventName?: string;
  purchaseCompletedEventName?: string;
  formSubmittedEventName?: string;
  pendingSuccessEventName?: string;
  closeEventName?: string;
  removeLoadingOverlayEventName?: string;
  conversionEventName?: string;
  // Custom event name(s) that signal a gift-with-purchase conversion.
  gwpApprovedEventName?: string;
  // Comma-separated exact origins (scheme://host[:port]) of the window that frames this page.
  // Signals are posted only to these origins. Unset or blank uses DEFAULT_ALLOWED_PARENT_ORIGINS.
  allowedParentOrigins?: string;
}

interface KitConfig {
  progressionScreens: string[];
  progressionConfigured: boolean;
  eventNameToSignal: Record<string, string>;
  eventConfigured: boolean;
  defaultConversionEventName: string;
  allowedParentOrigins: string[];
}

interface RoktSignalMessage {
  source: 'rokt-payplus-kit';
  type: string;
  detail?: Record<string, unknown>;
  trigger?: string;
}

// ============================================================
// Module-level helpers
// ============================================================

function parseList(value?: string): string[] {
  if (!value || typeof value !== 'string') {
    return [];
  }
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

// Keep only entries written as an origin, optionally followed by one '/': no path, query, fragment
// or credentials (http is accepted for localhost only, for local testing). Host case and a default
// port are normalised, and duplicates are removed so no signal is delivered twice. Anything else,
// '*' included, is dropped, so a bad entry can never widen where signals go.
function parseOrigins(value?: string): string[] {
  const origins: string[] = [];
  for (const entry of parseList(value)) {
    // A backslash is excluded too: URL parsing treats it as a path separator in http(s) URLs.
    if (!/^https?:\/\/[^/\\?#@]+\/?$/i.test(entry)) {
      continue;
    }
    let url: URL;
    try {
      url = new URL(entry);
    } catch (_e) {
      continue;
    }
    const isLocalHttp = url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1');
    if ((url.protocol === 'https:' || isLocalHttp) && origins.indexOf(url.origin) === -1) {
      origins.push(url.origin);
    }
  }
  return origins;
}

function buildConfig(settings: RoktPayPlusKitSettings): KitConfig {
  const progressionScreens = parseList(settings.progressionScreenNames);

  const eventNameToSignal: Record<string, string> = {};
  for (const { setting, signal } of EVENT_SETTING_TO_SIGNAL) {
    for (const eventName of parseList(settings[setting])) {
      eventNameToSignal[eventName] = signal;
    }
  }

  return {
    progressionScreens,
    progressionConfigured: progressionScreens.length > 0,
    eventNameToSignal,
    eventConfigured: Object.keys(eventNameToSignal).length > 0,
    defaultConversionEventName: settings.conversionEventName || DEFAULT_CONVERSION_EVENT_NAME,
    allowedParentOrigins:
      parseList(settings.allowedParentOrigins).length > 0
        ? parseOrigins(settings.allowedParentOrigins)
        : DEFAULT_ALLOWED_PARENT_ORIGINS.slice(),
  };
}

// The meaningful screen name lives in the page view's screen_name attribute (the server
// upload nests this as custom_attributes.screen_name; the top-level page name is generic).
// Fall back to the event name when the attribute is absent.
function resolveScreenName(event: SDKEvent): string {
  const fromAttr = event.EventAttributes && event.EventAttributes.screen_name;
  return fromAttr || event.EventName;
}

// Resolve the window the kit should post Pay+ signals to. Pay+ only ever runs inside an
// iframe, so the kit signals only when framed: window.parent differs from self (which also
// covers nested frames). On a standalone top-level page parent === self, so this returns null
// and the kit stays silent instead of messaging its own window.
function getEmbeddingTarget(): Window | null {
  if (typeof window === 'undefined') {
    return null;
  }
  if (window.parent && window.parent !== window) {
    return window.parent;
  }
  return null;
}

// The origins to post a signal to. Where the browser reports the framing window's origin
// (location.ancestorOrigins), post only when that origin is allowed, and only to it. Where it
// does not (Firefox, or an opaque 'null' origin), post to each allowed origin: the browser
// delivers a message only when its target origin matches the receiving window, so the
// message still reaches no other origin.
function resolveTargetOrigins(allowed: string[]): string[] {
  const ancestors = window.location.ancestorOrigins;
  const parentOrigin = ancestors && ancestors.length > 0 ? ancestors[0] : undefined;
  if (parentOrigin && parentOrigin !== 'null') {
    return allowed.indexOf(parentOrigin) !== -1 ? [parentOrigin] : [];
  }
  return allowed;
}

// Emit a Pay+ signal to the embedding parent (the Rokt plugin). No-ops when the page is not
// framed, so the SDK running on a standalone advertiser page never makes postMessage calls.
// Returns false when the page is framed by an origin that is not allowed.
function emitSignal(allowedOrigins: string[], type: string, detail?: Record<string, unknown>, trigger?: string): boolean {
  const target = getEmbeddingTarget();
  if (!target || typeof target.postMessage !== 'function') {
    return true;
  }
  const origins = resolveTargetOrigins(allowedOrigins);
  if (origins.length === 0) {
    return false;
  }
  const message: RoktSignalMessage = { source: 'rokt-payplus-kit', type };
  if (detail !== undefined) {
    message.detail = detail;
  }
  if (trigger !== undefined) {
    message.trigger = trigger;
  }
  for (const origin of origins) {
    target.postMessage(message, origin);
  }
  return true;
}

// The allow-listed part of a custom event's attributes: a string `step`, or nothing.
function stepDetail(event: SDKEvent): { step: string } | undefined {
  const step = event.EventAttributes && event.EventAttributes.step;
  return typeof step === 'string' ? { step } : undefined;
}

function isObject(val: unknown): val is Record<string, unknown> {
  return val != null && typeof val === 'object' && Array.isArray(val) === false;
}

// ============================================================
// Kit
// ============================================================

class RoktPayPlusKit implements KitInterface {
  public name = name;
  public id = moduleId;
  public isInitialized = false;
  // Set by the mParticle SDK before init(); honours the SDK's logging configuration.
  public logger?: { warning?: (message: string) => void };

  private config: KitConfig = buildConfig({});
  private warnedOrigin = false;

  public init(settings: Record<string, unknown>): string {
    this.config = buildConfig((settings || {}) as RoktPayPlusKitSettings);

    // Initialization is the reliable "app loaded and ready" moment. The session-start event
    // is not consistently forwarded to a kit that registers during init, so we emit here.
    this.emit(SIGNALS.INITIATED, undefined, 'SDK forwarder init (app loaded)');
    this.isInitialized = true;

    return 'Successfully initialized forwarder: ' + name;
  }

  public process(event: SDKEvent): string {
    if (!this.isInitialized) {
      return 'Kit not initialized: ' + name;
    }

    switch (event.EventDataType) {
      case MessageType.PageView:
        this.handlePageView(event);
        break;
      case MessageType.PageEvent:
        this.handleCustomEvent(event);
        break;
      default:
        break;
    }

    return 'Successfully sent to forwarder: ' + name;
  }

  // Page views are funnel progression only. A configured progression screen (or any page
  // view when none are configured) emits stepComplete. A page view is never the conversion.
  private handlePageView(event: SDKEvent): void {
    const screen = resolveScreenName(event);
    if (!screen) {
      return;
    }
    const isStep = !this.config.progressionConfigured || this.config.progressionScreens.indexOf(screen) !== -1;
    if (isStep) {
      this.emit(SIGNALS.STEP_COMPLETE, { step: screen }, "logPageView('" + screen + "')");
    }
  }

  // Custom events carry the conversion and other outcomes, matched on the event name. Of the
  // event's attributes (which can include order and personal details) only a string `step` is
  // forwarded, as detail.step: the placement's progress header can advance on it. Nothing else is.
  private handleCustomEvent(event: SDKEvent): void {
    const eventName = event.EventName;
    if (!eventName) {
      return;
    }

    const mapped = this.config.eventNameToSignal[eventName];
    if (mapped) {
      this.emit(mapped, stepDetail(event), "logEvent('" + eventName + "')");
      return;
    }

    if (!this.config.eventConfigured && eventName === this.config.defaultConversionEventName) {
      this.emit(SIGNALS.APPROVED, stepDetail(event), "logEvent('" + eventName + "', Transaction)");
    }
  }

  // Warn once, through the SDK logger, when the framing origin is not allowed, so a missing
  // allowedParentOrigins entry shows up in the log instead of signals going missing without a trace.
  private emit(type: string, detail?: Record<string, unknown>, trigger?: string): void {
    if (!emitSignal(this.config.allowedParentOrigins, type, detail, trigger) && !this.warnedOrigin) {
      this.warnedOrigin = true;
      if (this.logger && typeof this.logger.warning === 'function') {
        this.logger.warning(name + ': not sending Pay+ signals because the framing origin is not in allowedParentOrigins');
      }
    }
  }
}

// ============================================================
// Kit registration
// ============================================================

function getId(): number {
  return moduleId;
}

function register(config: { kits?: Record<string, unknown> }): void {
  if (!isObject(config)) {
    window.console.log("'config' must be an object. You passed in a " + typeof config);
    return;
  }
  if (!isObject(config.kits)) {
    config.kits = {};
  }
  config.kits[name] = { constructor: RoktPayPlusKit };
  window.console.log('Successfully registered ' + name + ' to your mParticle configuration');
}

if (typeof window !== 'undefined') {
  const w = window as unknown as { mParticle?: { addForwarder?: (c: unknown) => void } };
  if (w.mParticle && typeof w.mParticle.addForwarder === 'function') {
    w.mParticle.addForwarder({ name, constructor: RoktPayPlusKit, getId });
  }
}

export { register, RoktPayPlusKit };
export type { RoktPayPlusKitSettings };
