const s = "RoktPayPlus";
const l = {
  PageView: 3,
  PageEvent: 4
}, o = {
  INITIATED: "initiated",
  STEP_COMPLETE: "stepComplete",
  APPROVED: "approved",
  PENDING: "pending",
  LOGGED_IN: "loggedIn",
  ACCOUNT_CREATED: "accountCreated",
  OFFER_SAVED: "offerSaved",
  PURCHASE_COMPLETED: "purchaseCompleted",
  FORM_SUBMITTED: "formSubmitted",
  PENDING_SUCCESS: "pendingSuccess",
  CLOSE: "close",
  REMOVE_LOADING_OVERLAY: "removeLoadingOverlay",
  GWP_APPROVED: "gwpApproved"
}, m = "conversion", h = [
  "https://apps.rokt.com",
  "https://apps.rokt-api.com",
  "https://wsdk.rokt.com",
  "https://apps-demo.rokt.com"
], O = [
  { setting: "approvedEventName", signal: o.APPROVED },
  { setting: "pendingEventName", signal: o.PENDING },
  { setting: "loggedInEventName", signal: o.LOGGED_IN },
  { setting: "accountCreatedEventName", signal: o.ACCOUNT_CREATED },
  { setting: "offerSavedEventName", signal: o.OFFER_SAVED },
  { setting: "purchaseCompletedEventName", signal: o.PURCHASE_COMPLETED },
  { setting: "formSubmittedEventName", signal: o.FORM_SUBMITTED },
  { setting: "pendingSuccessEventName", signal: o.PENDING_SUCCESS },
  { setting: "closeEventName", signal: o.CLOSE },
  { setting: "removeLoadingOverlayEventName", signal: o.REMOVE_LOADING_OVERLAY },
  { setting: "gwpApprovedEventName", signal: o.GWP_APPROVED }
];
function c(e) {
  return !e || typeof e != "string" ? [] : e.split(",").map((t) => t.trim()).filter(Boolean);
}
function N(e) {
  const t = [];
  for (const n of c(e)) {
    if (!/^https?:\/\/[^/\\?#@]+\/?$/i.test(n))
      continue;
    let i;
    try {
      i = new URL(n);
    } catch {
      continue;
    }
    const r = i.protocol === "http:" && (i.hostname === "localhost" || i.hostname === "127.0.0.1");
    (i.protocol === "https:" || r) && t.indexOf(i.origin) === -1 && t.push(i.origin);
  }
  return t;
}
function d(e) {
  const t = c(e.progressionScreenNames), n = {};
  for (const { setting: i, signal: r } of O)
    for (const a of c(e[i]))
      n[a] = r;
  return {
    progressionScreens: t,
    progressionConfigured: t.length > 0,
    eventNameToSignal: n,
    eventConfigured: Object.keys(n).length > 0,
    defaultConversionEventName: e.conversionEventName || m,
    allowedParentOrigins: c(e.allowedParentOrigins).length > 0 ? N(e.allowedParentOrigins) : h.slice()
  };
}
function P(e) {
  return e.EventAttributes && e.EventAttributes.screen_name || e.EventName;
}
function w() {
  return typeof window > "u" ? null : window.parent && window.parent !== window ? window.parent : null;
}
function v(e) {
  const t = window.location.ancestorOrigins, n = t && t.length > 0 ? t[0] : void 0;
  return n && n !== "null" ? e.indexOf(n) !== -1 ? [n] : [] : e;
}
function S(e, t, n, i) {
  const r = w();
  if (!r || typeof r.postMessage != "function")
    return !0;
  const a = v(e);
  if (a.length === 0)
    return !1;
  const g = { source: "rokt-payplus-kit", type: t };
  n !== void 0 && (g.detail = n), i !== void 0 && (g.trigger = i);
  for (const p of a)
    r.postMessage(g, p);
  return !0;
}
function f(e) {
  const t = e.EventAttributes && e.EventAttributes.step;
  return typeof t == "string" ? { step: t } : void 0;
}
function u(e) {
  return e != null && typeof e == "object" && Array.isArray(e) === !1;
}
class E {
  constructor() {
    this.name = s, this.id = 184, this.isInitialized = !1, this.config = d({}), this.warnedOrigin = !1;
  }
  init(t) {
    return this.config = d(t || {}), this.emit(o.INITIATED, void 0, "SDK forwarder init (app loaded)"), this.isInitialized = !0, "Successfully initialized forwarder: " + s;
  }
  process(t) {
    if (!this.isInitialized)
      return "Kit not initialized: " + s;
    switch (t.EventDataType) {
      case l.PageView:
        this.handlePageView(t);
        break;
      case l.PageEvent:
        this.handleCustomEvent(t);
        break;
    }
    return "Successfully sent to forwarder: " + s;
  }
  // Page views are funnel progression only. A configured progression screen (or any page
  // view when none are configured) emits stepComplete. A page view is never the conversion.
  handlePageView(t) {
    const n = P(t);
    if (!n)
      return;
    (!this.config.progressionConfigured || this.config.progressionScreens.indexOf(n) !== -1) && this.emit(o.STEP_COMPLETE, { step: n }, "logPageView('" + n + "')");
  }
  // Custom events carry the conversion and other outcomes, matched on the event name. Of the
  // event's attributes (which can include order and personal details) only a string `step` is
  // forwarded, as detail.step: the placement's progress header can advance on it. Nothing else is.
  handleCustomEvent(t) {
    const n = t.EventName;
    if (!n)
      return;
    const i = this.config.eventNameToSignal[n];
    if (i) {
      this.emit(i, f(t), "logEvent('" + n + "')");
      return;
    }
    !this.config.eventConfigured && n === this.config.defaultConversionEventName && this.emit(o.APPROVED, f(t), "logEvent('" + n + "', Transaction)");
  }
  // Warn once, through the SDK logger, when the framing origin is not allowed, so a missing
  // allowedParentOrigins entry shows up in the log instead of signals going missing without a trace.
  emit(t, n, i) {
    !S(this.config.allowedParentOrigins, t, n, i) && !this.warnedOrigin && (this.warnedOrigin = !0, this.logger && typeof this.logger.warning == "function" && this.logger.warning(s + ": not sending Pay+ signals because the framing origin is not in allowedParentOrigins"));
  }
}
function A() {
  return 184;
}
function C(e) {
  if (!u(e)) {
    window.console.log("'config' must be an object. You passed in a " + typeof e);
    return;
  }
  u(e.kits) || (e.kits = {}), e.kits[s] = { constructor: E }, window.console.log("Successfully registered " + s + " to your mParticle configuration");
}
if (typeof window < "u") {
  const e = window;
  e.mParticle && typeof e.mParticle.addForwarder == "function" && e.mParticle.addForwarder({ name: s, constructor: E, getId: A });
}
export {
  E as RoktPayPlusKit,
  C as register
};
//# sourceMappingURL=RoktPayPlus-Kit.esm.js.map
