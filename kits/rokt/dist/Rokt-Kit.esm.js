const Kr = [
  "amount",
  "cardtype",
  "cartitems",
  "ccbin",
  "confirmationnum",
  "confirmationnumber",
  "confirmationref",
  "conversiontype",
  "currency",
  "discount",
  "last4",
  "orderid",
  "ordernumber",
  "paymentbinfirst6",
  "paymentmethod",
  "paymenttype",
  "paypalpayerid",
  "quantity",
  "rawccbin",
  "rawpaymenttype",
  "shipping",
  "subtotal",
  "tax",
  "totalprice",
  "transactionid"
], Ti = ["paymentserviceprovider"], Mr = new Set(Kr), xr = /* @__PURE__ */ new Set([
  "active_time_on_site_ms",
  "billingaddress1",
  "billingaddress2",
  "billingcity",
  "billingstate",
  "billingzipcode",
  "cartitems",
  "ccbin",
  "confirmationref",
  "conversiontype",
  "country",
  "couponcode",
  "currency",
  "exitintentreason",
  "language",
  "paymentserviceprovider",
  "paymentserviceproviderattribute",
  "paymenttype",
  "rokt.preselectdefaulted",
  "rokt.preselecttrigger",
  "shippingaddress1",
  "shippingcity",
  "shippingcountry",
  "shippingmethod",
  "shippingstate",
  "shippingzipcode",
  "totalprice"
]);
function Wt(t) {
  return xr.has(String(t).toLowerCase());
}
function Oe(t) {
  return String(t).toLowerCase().replace(/[^a-z0-9.]/g, "");
}
function Gt(t) {
  const e = Oe(t);
  if (Mr.has(e))
    return !0;
  for (let i = 0; i < Ti.length; i++)
    if (e.indexOf(Ti[i]) === 0)
      return !0;
  return !1;
}
function pn(t) {
  return Gt(t) || Wt(t);
}
function Yt(t, e) {
  const i = {}, n = t || {}, r = Object.keys(n);
  for (let s = 0; s < r.length; s++) {
    const o = r[s];
    e(o) || (i[o] = n[o]);
  }
  return i;
}
function mn(t) {
  return Yt(t, Wt);
}
function Vr(t, e) {
  return Yt(
    t,
    (i) => Gt(i) || !!e && e.has(Oe(i))
  );
}
function jr(t) {
  const e = /* @__PURE__ */ new Set();
  if (!Array.isArray(t))
    return e;
  const i = /* @__PURE__ */ new Map();
  for (let n = 0; n < t.length; n++) {
    const r = t[n];
    r && typeof r.map == "string" && typeof r.value == "string" && i.set(r.map, r.value);
  }
  return i.forEach((n, r) => {
    Gt(r) && e.add(Oe(n));
  }), e;
}
function $r(t, e) {
  return Yt(
    t,
    (i) => pn(i) || e.has(Oe(i))
  );
}
function I(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
function f(t) {
  return typeof t == "string";
}
function W(t) {
  return typeof t == "function";
}
function yn(t) {
  try {
    return JSON.parse(t.replace(/&quot;/g, '"'));
  } catch {
    return;
  }
}
function R(t) {
  return t == null ? !0 : typeof t == "string" ? t.length === 0 : typeof t == "object" ? Object.keys(t).length === 0 : !1;
}
function L(t, e) {
  return Object.prototype.hasOwnProperty.call(t, e) ? t[e] : void 0;
}
function Be(t) {
  const e = _n(), i = e ? e(t, "full") : t, n = i.indexOf("#"), r = n === -1 ? "" : i.slice(n);
  return (n === -1 ? i : i.slice(0, n)).split("?")[0] + r.split("?")[0];
}
function Bt(t) {
  const e = _n();
  return e ? e(t, "report") : t.split(/[?#]/)[0];
}
function _n() {
  const t = window.mParticle;
  return t && typeof t._cleanUrl == "function" ? t._cleanUrl : void 0;
}
function re(t) {
  let e = 5381;
  for (let i = 0; i < t.length; i++)
    e = (e << 5) + e + t.charCodeAt(i), e = e & e;
  return e;
}
const P = "mp-rokt-kit", Si = "__rokt_ls_probe__";
function Li() {
  const t = /* @__PURE__ */ new Map();
  return {
    getItem: (e) => t.get(e) ?? null,
    setItem: (e, i) => {
      t.set(e, i);
    },
    removeItem: (e) => {
      t.delete(e);
    }
  };
}
let ye = null;
function ki(t) {
  t ? ye || (ye = { local: Li(), session: Li() }) : ye = null;
}
function Hr() {
  return ye !== null;
}
const oe = () => ye?.local ?? window.localStorage, K = () => ye?.session ?? window.sessionStorage;
function Ct() {
  try {
    const t = oe();
    return t.setItem(Si, "1"), t.removeItem(Si), !0;
  } catch {
    return !1;
  }
}
function rt(t, e = oe) {
  try {
    const i = e().getItem(t);
    return i === null ? null : JSON.parse(i);
  } catch {
    return null;
  }
}
function vn(t, e, i = oe) {
  try {
    return i().setItem(t, JSON.stringify(e)), !0;
  } catch {
    return !1;
  }
}
function Tt(t, e = oe) {
  try {
    e().removeItem(t);
  } catch {
  }
}
function Ri() {
  Tt(P, () => window.localStorage), Tt(P, () => window.sessionStorage);
}
function Y(t, e, i = oe) {
  const n = rt(t, i);
  return I(n) ? n[e] : void 0;
}
function J(t, e, i, n = oe) {
  const r = rt(t, n), s = I(r) ? { ...r } : {};
  return s[e] = i, vn(t, s, n);
}
function En(t, e, i) {
  Object.keys(e).length === 0 ? Tt(t, i) : vn(t, e, i);
}
function ae(t, e, i = oe) {
  const n = rt(t, i);
  if (!I(n) || !(e in n))
    return;
  const r = { ...n };
  delete r[e], En(t, r, i);
}
function _e(t, e, i = oe) {
  const n = rt(t, i);
  if (!I(n))
    return;
  const r = Object.keys(n).filter((o) => o.startsWith(e));
  if (r.length === 0)
    return;
  const s = { ...n };
  r.forEach((o) => delete s[o]), En(t, s, i);
}
const zt = "pageViews", ze = "utmParams", In = 25, Wr = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"];
function Pn(t) {
  return t.slice(-In);
}
function Oi() {
  const t = Y(P, zt);
  return Array.isArray(t) ? t.filter(I).map(Gr) : [];
}
function Gr(t) {
  return {
    ...t,
    ...f(t.pageUrl) ? { pageUrl: Be(t.pageUrl) } : {},
    ...f(t.canonicalUrl) ? { canonicalUrl: Be(t.canonicalUrl) } : {}
  };
}
function Yr(t) {
  const e = Pn(t);
  for (let i = 0; i < e.length; i++) {
    const n = e.slice(i);
    if (J(P, zt, n))
      return n.length;
  }
  return 0;
}
function je() {
  ae(P, zt);
}
function Br(t) {
  const e = Pn(t);
  return e.map((i, n) => {
    const r = i.activeTimeOnSite, s = r !== void 0 && Number.isFinite(r), a = e[n + 1]?.activeTimeOnSite, c = a !== void 0 && Number.isFinite(a), l = s && c ? a - r : void 0;
    return {
      pageUrl: i.pageUrl,
      sourceMessageId: i.sourceMessageId,
      timestamp: i.timestamp,
      ...i.pageTitle !== void 0 ? { pageTitle: i.pageTitle } : {},
      ...i.canonicalUrl !== void 0 ? { canonicalUrl: i.canonicalUrl } : {},
      ...s ? { activeTimeOnSite: r } : {},
      ...l !== void 0 && l >= 0 ? { activeTimeOnPage: l } : {}
    };
  });
}
function An(t, e = !1) {
  return e || !!t && t.is_auto_page_view === !0;
}
function zr(t, e, i = !1) {
  if (Y(P, ze) !== void 0)
    return;
  const n = An(e, i), r = new URLSearchParams(window.location.search), s = {};
  for (const a of Wr) {
    const c = n ? (e || {})[a] : r.get(a);
    f(c) && c && (s[a] = c);
  }
  if (Object.keys(s).length === 0)
    return;
  const o = Object.keys(s).join(", ");
  if (!J(P, ze, s)) {
    const a = Ct() ? "quota" : "ls_unavailable";
    t?.log({
      message: `Rokt Kit: Failed to persist UTM params [reason: ${a}]`,
      code: "UTM_CAPTURE_FAILED"
    });
    return;
  }
  t?.log({
    message: `Rokt Kit: Captured UTM params [${o}]`,
    code: "UTM_CAPTURE_SUCCESS"
  });
}
function Xr() {
  const t = Y(P, ze);
  return I(t) ? t : null;
}
function $e() {
  ae(P, ze);
}
function qr() {
  const e = document.querySelector('link[rel="canonical"]')?.href;
  if (e)
    return Be(e);
}
const Jr = 6e4, Xt = "activePreselect:";
function Qr(t) {
  return I(t) && typeof t.expiresAt == "number" && typeof t.attributesDigest == "number";
}
function Zr(t, e) {
  return `${Xt}${t}:${e}`;
}
function ve(t) {
  const e = Y(P, t, K);
  return Qr(e) && e.expiresAt > Date.now() ? e : null;
}
function es(t, e, i = !1) {
  J(
    P,
    t,
    { expiresAt: Date.now() + Jr, attributesDigest: e, ...i ? { byEvent: !0 } : {} },
    K
  );
}
function ts(t, e, i) {
  const n = ve(t);
  n && n.attributesDigest !== i || (e && e.expiresAt > Date.now() ? J(P, t, e, K) : ae(P, t, K));
}
function Di(t) {
  _e(
    P,
    `${Xt}${t}:`,
    K
  );
}
function is() {
  _e(P, Xt);
}
const ns = 5 * 6e4, bn = "pendingPreselect:";
function rs(t) {
  return I(t) && typeof t.expiresAt == "number" && f(t.pathname) && f(t.identifier) && I(t.attributes) && f(t.mpid);
}
function qt(t) {
  return `${bn}${t}`;
}
function Jt(t) {
  const e = qt(t), i = Y(P, e, K);
  return rs(i) ? i.expiresAt <= Date.now() ? (ae(P, e, K), null) : i : null;
}
function Ni(t, e, i, n, r, s = !1) {
  return J(
    P,
    qt(t),
    {
      expiresAt: Date.now() + ns,
      pathname: e,
      identifier: i,
      attributes: n,
      mpid: r,
      ...s ? { byEvent: !0 } : {}
    },
    K
  );
}
function le(t) {
  ae(P, qt(t), K);
}
function ss() {
  _e(P, bn);
}
const St = {
  apple_pay: /\bapple ?pay\b/,
  google_pay: /\b(?:google ?pay|g ?pay|android ?pay)\b/,
  venmo: /\bvenmo\b/,
  paypal: /\bpay ?pal\b/,
  amazon_pay: /\bamazon ?pay\b/,
  shop_pay: /\bshop ?pay\b/,
  klarna: /\bklarna\b/,
  afterpay: /\b(?:after ?pay|clear ?pay)\b/,
  affirm: /\baffirm\b/,
  // "Cash App Afterpay" is Afterpay under its newer name, so Cash App ahead of Afterpay is not a second wallet.
  cash_app: /\bcash ?app\b(?! after ?pay\b)/,
  sezzle: /\bsezzle\b/,
  samsung_pay: /\bsamsung ?pay\b/,
  card: /\b(?:credit ?card|debit ?card|credit|debit|cards?|visa|master ?card|mc|am ?ex|american ?express|discover)\b/
}, os = /\b(?:gift cards?|store credit|rewards?|points?|balance|vouchers?|promo codes?|coupons?)\b/g, as = 12;
function cs(t) {
  return t.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().replace(/[^a-z]+/g, " ").trim();
}
function De(t) {
  if (typeof t != "string" || t.length > 128)
    return;
  const e = cs(t).replace(os, " ").replace(/\s+/g, " ").trim();
  if (!e || e.split(" ").length > as)
    return;
  const i = Object.keys(St).filter((r) => St[r].test(e)), n = i.filter((r) => r !== "card");
  return n.length === 1 ? n[0] : n.length === 0 && i.length === 1 ? i[0] : void 0;
}
function st(t) {
  return typeof t == "string" && Object.prototype.hasOwnProperty.call(St, t);
}
const ls = "radio", us = ["button", "role", "wallet"], ds = ["label", "aria_label", "test_id", "element_id", "element_name"], fs = ["label", "aria_label"];
function gs(t) {
  return !!t.label && t.label_source !== "heading" || !!t.aria_label;
}
function hs(t) {
  if (!t)
    return;
  const e = String(t.checked), i = t.type === ls;
  if (e === "false" || i && e !== "true" || t.type === "checkbox" || t.element === "link" || !i && t.type === void 0 && !us.includes(String(t.element)))
    return;
  const n = !i && gs(t) ? fs : ds;
  for (const r of n) {
    const s = De(t[r]);
    if (s && (i || s !== "card"))
      return s;
  }
}
function ps(t) {
  if (st(t.family))
    return t.family;
  for (const e of Array.isArray(t.names) ? t.names : []) {
    const i = De(e);
    if (i)
      return i;
  }
}
const ms = ["paymenttype", "payment_type", "paymentmethod", "payment_method"];
function ys(t) {
  const e = t ? Object.keys(t).find((n) => ms.includes(n.toLowerCase())) : void 0, i = e ? t[e] : void 0;
  return typeof i != "string" || !i.trim() ? "absent" : De(i) ?? "other";
}
const wn = "preselectArrival:", Cn = "preselectTriggerAnyTab:", ot = "preselectCartAdd:", Tn = "preselectTargetPath:", Sn = "preselectCartArrival:", _s = 30 * 6e4, Xe = 30 * 6e4, vs = 10080 * 6e4, Es = 10080 * 6e4, Lt = ["commit", "wallet", "frame", "checkout_step", "cart"], Is = [
  "triggeredAt",
  "identitySeenAt",
  "firedAt",
  "firedDigest",
  "arrivedAt",
  "nearMissAt",
  "paymentPickAt"
], Ps = ["paymentPick", "paymentAtFire"];
function B(t, e) {
  return `${wn}${t}:${e}`;
}
function Ln(t, e) {
  return `${Cn}${t}:${e}`;
}
function Ne(t) {
  const e = Y(P, t, K), i = {};
  if (!I(e))
    return i;
  for (const n of Is)
    typeof e[n] == "number" && (i[n] = e[n]);
  typeof e.intentAt == "number" && Lt.includes(e.intentKind) && (i.intentAt = e.intentAt, i.intentKind = e.intentKind);
  for (const n of Ps)
    st(e[n]) && (i[n] = e[n]);
  return i.firedAt !== void 0 && e.firedByCart === !0 && (i.firedByCart = !0), i;
}
function de(t, e) {
  return J(P, t, e, K);
}
function ce(t) {
  const e = Ne(t);
  return e.arrivedAt === void 0 ? e : e.paymentPick !== void 0 && e.paymentPickAt !== void 0 && e.paymentPickAt > e.arrivedAt ? { paymentPick: e.paymentPick, paymentPickAt: e.paymentPickAt } : {};
}
function As(t, e, i) {
  const n = B(t, e), r = ce(n), s = Date.now();
  de(n, {
    ...r,
    triggeredAt: r.triggeredAt ?? s,
    ...i ? { identitySeenAt: r.identitySeenAt ?? s } : {}
  }), J(P, Ln(t, e), {
    triggeredAt: s
  });
}
function bs(t, e) {
  const i = Y(P, Ln(t, e));
  return !I(i) || typeof i.triggeredAt != "number" ? !1 : q(i.triggeredAt, _s);
}
function ws(t, e, i) {
  const n = `${ot}${t}`, r = Y(P, n), s = I(r) ? r.addedAt ?? r.forgottenAt : void 0;
  typeof s == "number" && e <= s || J(P, n, { addedAt: e, mpid: i });
}
function Cs(t, e) {
  const i = `${ot}${t}`, n = Y(P, i);
  if (!I(n))
    return !1;
  const r = typeof n.addedAt == "number" ? n.addedAt : void 0, s = r ?? n.forgottenAt;
  return typeof s != "number" ? !1 : q(s, vs) ? r !== void 0 && e !== null && n.mpid === e : (ae(P, i), !1);
}
function Ts(t, e) {
  const i = `${ot}${t}`;
  e ? J(P, i, { forgottenAt: Date.now() }) : ae(P, i);
}
function Ss(t, e) {
  const i = B(t, e), n = Ne(i);
  n.arrivedAt !== void 0 || n.nearMissAt !== void 0 || de(i, { ...n, nearMissAt: Date.now() });
}
function Ls(t, e, i, n = !1, r) {
  const s = B(t, e), o = ce(s), a = o.firedAt !== void 0 && q(o.firedAt) ? {
    firedAt: o.firedAt,
    ...o.firedDigest !== void 0 ? { firedDigest: o.firedDigest } : {},
    ...o.firedByCart ? { firedByCart: !0 } : {},
    ...o.paymentAtFire !== void 0 ? { paymentAtFire: o.paymentAtFire } : {}
  } : void 0, c = r !== void 0 ? r ?? void 0 : o.paymentPick !== void 0 && o.paymentPickAt !== void 0 && q(o.paymentPickAt) ? o.paymentPick : void 0;
  return de(
    s,
    kn(o, {
      firedAt: a && !(a.firedByCart && !n) ? a.firedAt : Date.now(),
      firedDigest: i,
      ...n ? { firedByCart: !0 } : {},
      paymentAtFire: c
    })
  ), a;
}
function ks(t, e, i, n) {
  const r = B(t, e), s = ce(r);
  s.firedAt === void 0 || s.firedDigest !== n || de(r, kn(s, i));
}
function kn(t, e) {
  const i = { ...t };
  return delete i.firedAt, delete i.firedDigest, delete i.firedByCart, delete i.paymentAtFire, e ? {
    ...i,
    firedAt: e.firedAt,
    ...e.firedDigest !== void 0 ? { firedDigest: e.firedDigest } : {},
    ...e.firedByCart ? { firedByCart: !0 } : {},
    ...e.paymentAtFire !== void 0 ? { paymentAtFire: e.paymentAtFire } : {}
  } : i;
}
function Rs(t, e) {
  const i = ce(B(t, e));
  return i.triggeredAt === void 0 ? !1 : q(i.triggeredAt);
}
function kt(t, e, i, n = !1) {
  const r = ce(B(t, e));
  return r.firedAt === void 0 || n && r.firedByCart || i !== void 0 && r.firedDigest !== void 0 && r.firedDigest !== i ? !1 : q(r.firedAt);
}
function Os(t, e, i, n) {
  const r = B(t, e), s = ce(r);
  if (s.intentAt !== void 0 && s.intentKind !== void 0 && q(s.intentAt)) {
    const o = Lt.indexOf(s.intentKind), a = Lt.indexOf(i);
    if (o < a || o === a && s.intentAt >= n)
      return;
  }
  de(r, { ...s, intentAt: n, intentKind: i });
}
function q(t, e = Xe) {
  const i = Date.now() - t;
  return i >= 0 && i < e;
}
function Ds(t, e, i, n) {
  const r = B(t, e), s = Ne(r);
  s.arrivedAt !== void 0 && n <= s.arrivedAt || s.paymentPickAt !== void 0 && s.paymentPickAt > n || de(r, { ...s, paymentPick: i, paymentPickAt: n });
}
function Ns(t, e) {
  const i = ce(B(t, e));
  return i.firedAt !== void 0 && q(i.firedAt) ? i.paymentAtFire : void 0;
}
function Fi(t, e, i) {
  const n = ce(B(t, e));
  return n.paymentPick !== void 0 && n.paymentPickAt !== void 0 && q(n.paymentPickAt) && (i === void 0 || n.paymentPickAt >= i) ? n.paymentPick : void 0;
}
function Fs(t, e) {
  const i = B(t, e), n = Ne(i);
  if (n.arrivedAt !== void 0)
    return;
  const r = { ...n, arrivedAt: Date.now() };
  if (delete r.paymentPick, delete r.paymentPickAt, !!de(i, r))
    return n;
}
function Rn(t, e) {
  return `${Sn}${t}:${e}`;
}
function Us(t, e, i, n) {
  const r = Rn(t, e);
  if (i === void 0 || n === null) {
    ae(P, r, K);
    return;
  }
  J(
    P,
    r,
    { arrivedAt: Date.now(), cartDigest: i, mpid: n },
    K
  );
}
function Ks(t, e, i, n) {
  const r = Y(
    P,
    Rn(t, e),
    K
  );
  if (!I(r) || typeof r.arrivedAt != "number" || r.cartDigest !== i || n === null || r.mpid !== n)
    return !1;
  const { firedAt: s } = Ne(B(t, e)), o = Y(P, `${ot}${t}`), a = I(o) && typeof o.addedAt == "number" && o.mpid === n ? o.addedAt : void 0;
  return q(r.arrivedAt) && !(s !== void 0 && s >= r.arrivedAt) && !(a !== void 0 && a >= r.arrivedAt);
}
function Ms(t, e, i) {
  J(P, `${Tn}${t}:${e}`, {
    pathDigest: i,
    learnedAt: Date.now()
  });
}
function xs(t, e, i) {
  const n = Y(
    P,
    `${Tn}${t}:${e}`
  );
  return !I(n) || n.pathDigest !== i || typeof n.learnedAt != "number" ? !1 : q(n.learnedAt, Es);
}
function Ui(t) {
  _e(
    P,
    `${wn}${t}:`,
    K
  ), _e(
    P,
    `${Sn}${t}:`,
    K
  ), _e(P, `${Cn}${t}:`);
}
function Qt(t, e, i = {}) {
  const n = {
    fired: "PRESELECT_FIRED",
    missed: "PRESELECT_MISSED",
    queued: "PRESELECT_QUEUED",
    skipped: "PRESELECT_SKIPPED",
    held: "PRESELECT_HELD",
    identity_arrived: "PRESELECT_IDENTITY_ARRIVED",
    arrived: "PRESELECT_ARRIVED"
  }, r = Object.entries(i).map(([s, o]) => ` [${s}=${o}]`).join("");
  return {
    message: `Rokt Kit: preselect ${t} [reason=${e}]${r}`,
    code: n[t]
  };
}
function at(t) {
  return t === void 0 ? {} : { since_trigger_ms: Date.now() - t };
}
const On = /^[^\s@]+@[^\s@]+\.(?:[a-zA-Z]{2,}|xn--[a-zA-Z0-9-]+|[^\s@.\x00-\x7F]{2,})$/, Dn = 254;
function qe(t) {
  return t.length <= Dn && On.test(t);
}
const ne = /* @__PURE__ */ new WeakSet(), Te = /* @__PURE__ */ new WeakSet(), me = /* @__PURE__ */ new WeakSet(), Se = /* @__PURE__ */ new WeakSet(), Rt = /* @__PURE__ */ new WeakSet(), Ki = /* @__PURE__ */ new WeakSet();
function Je(t) {
  if (!(t instanceof HTMLInputElement)) return !1;
  const e = t.type;
  return e === "text" || e === "email" || t.getAttribute("autocomplete") === "email" && e !== "hidden" && e !== "password";
}
function Ot(t) {
  const e = t.target;
  if (!(e instanceof HTMLInputElement)) return;
  if (t.type === "blur" || t.type === "focusout") {
    if (t.isTrusted !== !0) return;
    !Je(e) || !Te.has(e) ? (ne.delete(e), me.delete(e)) : ne.has(e) || Se.add(e);
    return;
  }
  const i = !Ki.has(t);
  if (Ki.add(t), t.isTrusted !== !0) {
    Rt.add(e), ne.delete(e), Te.delete(e), me.delete(e), Se.delete(e);
    return;
  }
  if (i && Rt.delete(e), !Je(e)) {
    ne.delete(e), Te.delete(e), me.delete(e), Se.delete(e);
    return;
  }
  i && (me.add(e), Se.delete(e), e.addEventListener("input", Ot, !0), e.addEventListener("change", Ot, !0), t.type === "change" ? (ne.add(e), Te.add(e)) : ne.delete(e));
}
function Vs(t) {
  return Je(t) && (t.type === "email" || t.getAttribute("autocomplete") === "email" || qe(t.value.trim()));
}
function Nn(t) {
  return !qe(t.trim());
}
function js(t) {
  return t.type === "email" || t.getAttribute("autocomplete") === "email" || t.value.includes("@");
}
function $s(t) {
  return js(t) || Te.has(t) && !ne.has(t) && !(Se.has(t) && t !== document.activeElement);
}
function Fn(t) {
  const e = /* @__PURE__ */ new Map(), i = [];
  let n = 0, r = !1;
  document.querySelectorAll("input").forEach((a) => {
    if (!Je(a)) return;
    const c = ne.has(a), l = me.has(a);
    if (!c) {
      l && $s(a) && (n += 1), t && i.push(a);
      return;
    }
    const u = a.value.trim();
    qe(u) ? e.has(u.toLowerCase()) || e.set(u.toLowerCase(), u) : u.length > Dn && On.test(u) && (r = !0);
  });
  const s = e.size > 0 && (n > 0 || r);
  let o;
  return t && !s && e.size === 0 && i.forEach((a) => {
    const c = a.value.trim();
    qe(c) && (Rt.has(a) ? o = "untrusted_fill" : o !== "untrusted_fill" && (me.has(a) || a === document.activeElement ? o = "uncommitted_fill" : o !== "uncommitted_fill" && (o = "unseen_fill")));
  }), { emails: e, ambiguous: s, unfilled: o };
}
function Hs() {
  const { emails: t, ambiguous: e } = Fn(!1);
  return t.size === 1 && !e ? t.values().next().value : void 0;
}
function Zt(t) {
  const e = N(t.filteredUser), i = t.getCurrentUser();
  return e !== null && N(i) === e && i?.isLoggedIn?.() === !0;
}
function Re(t) {
  if (!t?.getUserIdentities)
    return [];
  const e = t.getUserIdentities().userIdentities;
  return e ? Object.keys(e).filter((i) => {
    const n = e[i];
    return f(n) && n.length > 0;
  }).sort() : [];
}
function V(t) {
  return Re(t).length > 0;
}
function Qe(t) {
  return t.length > 0 ? t.join(",") : "none";
}
function N(t) {
  const e = t?.getMPID?.();
  return e == null ? null : String(e);
}
function ei(t) {
  return !t.isTargetingDisabled() && t.isPreselectionPrivacyAllowed() && t.isForwardingAllowed();
}
function ti(t) {
  return !t.isTargetingDisabled() && t.isPreselectionPrivacyAllowed() && t.isKitReady() && t.isPreselectionEnabled();
}
function ii(t) {
  return t.isCheckoutIntentActive() && t.isPreselectionPrivacyAllowed();
}
function ct(t) {
  return ii(t) && !t.isLinkIntentWithheld();
}
function O(t, e, i, n) {
  t.logPlacementDiagnostic(Qt(e, i, n));
}
const Un = "skip", Ws = [], Gs = 8, Ys = /^[\w$-]{1,64}$/, Bs = ["__proto__", "constructor", "prototype"];
function Kn(t) {
  if (!f(t))
    return !1;
  const e = t.split(".");
  return e.length <= Gs && e.every((i) => Ys.test(i) && !Bs.includes(i));
}
function zs(t) {
  if (Kn(t))
    try {
      let e = window;
      for (const i of t.split(".")) {
        if (typeof e != "object" || e === null)
          return;
        const n = Object.getOwnPropertyDescriptor(e, i);
        if (!n || !("value" in n))
          return;
        e = n.value;
      }
      return f(e) ? e : typeof e == "number" && Number.isFinite(e) ? String(e) : void 0;
    } catch {
      return;
    }
}
function Xs({ path: t, values: e }) {
  const i = zs(t);
  return i === void 0 ? void 0 : L(e, i.trim().toLowerCase());
}
const qs = 1, Js = 6e4;
function F(t) {
  return Array.isArray(t) && t.every(f);
}
function te(t) {
  return f(t) && t !== "";
}
const Mn = ["DesktopWeb", "MobileWeb"], Qs = 50;
function Zs(t, e) {
  if (!Array.isArray(t) || t.length === 0 || !t.every((r) => F(r) && r.length >= 2 && r.every(te)))
    return !1;
  const i = t.flat();
  if (i.length > Qs || new Set(i).size !== i.length)
    return !1;
  const n = F(e) ? e.map((r) => r.toLowerCase()) : [];
  return !i.some((r) => n.includes(r.toLowerCase()));
}
const eo = 10, to = 256, io = ["commit", "checkoutStep"];
function no(t) {
  if (!I(t))
    return !1;
  const e = io.filter((i) => t[i] !== void 0);
  return e.length > 0 && e.every((i) => {
    const n = t[i];
    return F(n) && n.length > 0 && n.length <= eo && n.every((r) => r.trim() !== "" && r.length <= to);
  });
}
function ro(t) {
  return I(t) && Kn(t.path) && I(t.values) && Object.keys(t.values).length > 0 && Object.entries(t.values).every(
    ([e, i]) => e !== "" && e === e.trim().toLowerCase() && te(i)
  );
}
function so(t) {
  if (te(t))
    return !0;
  if (!I(t))
    return !1;
  const { byClientType: e, byHostname: i, byPaymentPick: n, skipRemembered: r, skipValues: s, matchGroups: o, matchPaymentFamily: a } = t, { byPageValue: c } = t;
  if (t.value !== void 0 && !te(t.value) || c !== void 0 && !ro(c) || e !== void 0 && (!I(e) || !Object.entries(e).every(
    ([l, u]) => Mn.includes(l) && te(u)
  )) || i !== void 0 && (!I(i) || !Object.entries(i).every(
    ([l, u]) => l !== "" && l === l.toLowerCase() && te(u)
  )) || n !== void 0 && (!I(n) || Object.keys(n).length === 0 || !Object.entries(n).every(
    ([l, u]) => st(l) && te(u)
  )) || r !== void 0 && typeof r != "boolean" || a !== void 0 && typeof a != "boolean" || s !== void 0 && (!F(s) || s.length === 0 || !s.every(te)))
    return !1;
  if (F(s)) {
    const l = s.map((d) => d.toLowerCase());
    if ([
      t.value,
      ...Object.values(e ?? {}).filter((d) => d !== Un),
      ...Object.values(i ?? {}),
      ...Object.values(n ?? {}),
      ...Object.values(c?.values ?? {})
    ].some((d) => f(d) && l.includes(d.toLowerCase())))
      return !1;
  }
  return o !== void 0 && !Zs(o, s) ? !1 : t.value !== void 0 || e !== void 0 || i !== void 0 || n !== void 0;
}
function xn(t) {
  return te(t) && !/\s/.test(t) && !Array.from(t).some(
    (e) => e.charCodeAt(0) < 32 || e.charCodeAt(0) >= 127 && e.charCodeAt(0) <= 159
  );
}
function oo(t, e) {
  return I(t) && Object.keys(t).length > 0 && Object.entries(t).every(([i, n]) => e(i) && xn(n));
}
function ao(t) {
  if (!I(t))
    return !1;
  const { byPaymentPick: e, byHostname: i, byClientType: n } = t, s = [
    [e, st],
    [i, (o) => o !== "" && o === o.toLowerCase()],
    [n, (o) => Mn.includes(o)]
  ].filter(([o]) => o !== void 0);
  return s.length > 0 && s.every(([o, a]) => oo(o, a));
}
function Dt(t) {
  const e = t.alternateTargetPageIdentifiers;
  return [
    t.targetPageIdentifier,
    ...Object.values(e?.byPaymentPick ?? {}),
    ...Object.values(e?.byHostname ?? {}),
    ...Object.values(e?.byClientType ?? {})
  ];
}
function co(t, e) {
  if (!I(e))
    return "not an object";
  const { pathname: i, pathnames: n, targetPageIdentifier: r, attributeKeys: s, optionalAttributeKeys: o, identityKeys: a, dispatchDelayMs: c } = e, { triggerEventNames: l, releaseHoldOnRouteChange: u, readEmailInput: d, cartIntent: h, cartUserAttribute: v } = e, { checkoutStepIntent: g, intentSelectors: m, hosts: T } = e, b = e.preselectAttributeOverrides, C = e.preselectAttributeDefaults !== void 0 ? e.preselectAttributeDefaults : b, _ = e.widenedOptionalAttributeKeys, { targetPageIdentifierAttribute: k } = e, w = e.alternateTargetPageIdentifiers;
  if (e.accountId !== void 0 && e.accountId !== t)
    return "accountId";
  if (!f(i) || !i.startsWith("/"))
    return "pathname";
  if (n !== void 0 && (!F(n) || n.length === 0 || !n.every((A) => A.startsWith("/"))))
    return "pathnames";
  if (!f(r) || r === "")
    return "targetPageIdentifier";
  if (k !== void 0 && (!f(k) || k.trim() === "" || Wt(k.trim())))
    return "targetPageIdentifierAttribute";
  if (w !== void 0 && (k !== void 0 || !ao(w)))
    return "alternateTargetPageIdentifiers";
  if (!F(s) || s.length === 0)
    return "attributeKeys";
  if (o !== void 0 && (!F(o) || !o.every((A) => s.includes(A))))
    return "optionalAttributeKeys";
  if (_ !== void 0 && (!F(_) || !_.every((A) => s.includes(A))))
    return "widenedOptionalAttributeKeys";
  if (a !== void 0 && (!F(a) || a.length === 0 || !a.every((A) => s.includes(A))))
    return "identityKeys";
  if (F(_) && _.length > 0) {
    const A = (F(o) ? o : []).concat(_).map((H) => H.toLowerCase());
    if (!F(a) || a.some((H) => A.includes(H.toLowerCase())))
      return "identityKeys";
  }
  if (c !== void 0 && (!Number.isInteger(c) || c < 0 || c > Js))
    return "dispatchDelayMs";
  if (u !== void 0 && typeof u != "boolean")
    return "releaseHoldOnRouteChange";
  if (g !== void 0 && typeof g != "boolean")
    return "checkoutStepIntent";
  if (h !== void 0 && typeof h != "boolean")
    return "cartIntent";
  if (m !== void 0 && !no(m))
    return "intentSelectors";
  if (T !== void 0 && (!F(T) || T.length === 0 || !T.every((A) => A !== "" && A === A.toLowerCase())))
    return "hosts";
  if (d !== void 0 && (typeof d != "boolean" || !s.includes("email") || F(o) && o.includes("email") || // The runtime matches optional keys in any casing, so an 'Email' key would make email optional too.
  F(_) && _.some((A) => A.toLowerCase() === "email") || // A default makes its key optional too, and would send a guessed email as the shopper's.
  I(C) && Object.keys(C).some((A) => A.toLowerCase() === "email")))
    return "readEmailInput";
  if (e.preselectAttributeDefaults !== void 0 && b !== void 0)
    return "preselectAttributeDefaults";
  let y;
  if (C !== void 0) {
    const A = e.preselectAttributeDefaults !== void 0 ? "preselectAttributeDefaults" : "preselectAttributeOverrides";
    if (!I(C))
      return A;
    const H = (F(a) ? a : []).map((U) => U.toLowerCase()), Z = ([U, x]) => so(x) && s.includes(U) && !["email", "emailsha256"].includes(U.toLowerCase()) && !H.includes(U.toLowerCase()), z = ([U, x]) => b !== void 0 && f(x) && s.includes(U) && !(F(a) && a.includes(U)), Q = Object.entries(C);
    if (!Q.every((U) => Z(U) || z(U)))
      return A;
    y = Object.fromEntries(Q.filter(Z));
  }
  if (l !== void 0 && (!F(l) || l.length === 0 || l.some((A) => A === "")))
    return "triggerEventNames";
  const E = { accountId: t, pathname: i, targetPageIdentifier: r, attributeKeys: s }, D = (A, H, Z) => Z.forEach((z) => {
    A[z] !== void 0 && (H[z] = A[z]);
  });
  return D(e, E, ["pathnames"]), k !== void 0 && (E.targetPageIdentifierAttribute = k.trim()), w !== void 0 && (E.alternateTargetPageIdentifiers = {}, D(w, E.alternateTargetPageIdentifiers, [
    "byPaymentPick",
    "byHostname",
    "byClientType"
  ])), D(e, E, [
    "optionalAttributeKeys",
    "widenedOptionalAttributeKeys",
    "identityKeys",
    "dispatchDelayMs",
    "releaseHoldOnRouteChange",
    "checkoutStepIntent",
    "intentSelectors",
    "hosts",
    "readEmailInput"
  ]), y !== void 0 && (E.preselectAttributeDefaults = y), D(e, E, ["triggerEventNames", "cartIntent"]), h === !0 && f(v) && v !== "" && (E.cartUserAttribute = v), E;
}
function lo(t, e) {
  const i = yn(e);
  if (i === void 0)
    return { error: "invalid JSON" };
  if (!I(i))
    return { error: "not an object" };
  if (i.schemaVersion !== qs)
    return { error: "schemaVersion" };
  if (!Array.isArray(i.entries))
    return { error: "entries" };
  const n = [];
  for (let r = 0; r < i.entries.length; r++) {
    const s = co(t, i.entries[r]);
    if (f(s))
      return { error: `entry ${r + 1} ${s}` };
    const o = Dt(s);
    if (n.some((a) => Dt(a).some((c) => o.includes(c))))
      return { error: `entry ${r + 1} targetPageIdentifier` };
    n.push(s);
  }
  return { entries: n };
}
const Nt = /* @__PURE__ */ new Map();
function uo(t, e) {
  if (Nt.delete(t), !e)
    return;
  const i = lo(t, e);
  if ("error" in i)
    return i.error;
  Nt.set(t, i.entries);
}
function j(t) {
  return Nt.get(t) ?? Ws.filter((e) => e.accountId === t);
}
function Vn(t) {
  return t.pathnames ? [t.pathname, ...t.pathnames] : [t.pathname];
}
function jn(t, e) {
  return Vn(t).find((i) => We(i, e));
}
function $n(t, e) {
  return jn(t, e) !== void 0;
}
function We(t, e) {
  const i = S(t), n = S(e);
  if (!i.includes("*"))
    return i === n;
  const r = i.split("/"), s = n.split("/");
  return r.length !== s.length ? !1 : r.every(
    (o, a) => o === "*" ? s[a] !== "" : o === s[a]
  );
}
function S(t) {
  return t.length > 1 && t.endsWith("/") ? t.slice(0, -1) : t;
}
function fo(t, e) {
  const i = S(t).toLowerCase(), n = S(e).toLowerCase().split("/"), r = i.split("/").length;
  return We(i, n.join("/")) || We(i, ["", ...n.slice(2)].join("/")) || n.length > r && We(i, n.slice(0, r).join("/"));
}
function lt(t) {
  return j(t).filter((e) => e.cartIntent === !0);
}
function M(t, e) {
  if (t)
    return j(t).find((i) => $n(i, e));
}
function go(t, e) {
  const i = new Set(
    Object.keys(e).filter((r) => !R(e[r])).map((r) => r.toLowerCase())
  ), n = {};
  for (const r of Object.keys(t))
    i.has(r.toLowerCase()) || (n[r] = t[r]);
  for (const r of Object.keys(e))
    R(e[r]) || (n[r] = e[r]);
  return n;
}
function Hn(t) {
  return !!t && j(t).some((e) => e.targetPageIdentifierAttribute !== void 0);
}
function Ze(t, e) {
  if (!(!t || e === void 0))
    return j(t).find((i) => i.targetPageIdentifier === e);
}
function Ge(t) {
  return t ? j(t).length > 0 : !1;
}
function ho(t) {
  return !!t && j(t).some((e) => e.readEmailInput === !0);
}
const ni = "enc", Mi = ["email", "emailsha256"];
function Wn(t) {
  return f(t) && t !== "" ? [...Mi, t.toLowerCase()] : Mi;
}
function Fe(t, e) {
  const i = t.toLowerCase();
  return Wn(e).some(
    (n) => i === n || i === n + ni
  );
}
function po(t, e) {
  const i = t.toLowerCase();
  return Wn(e).some((n) => i === n + ni);
}
function Gn(t, e) {
  return Object.keys(t).some(
    (i) => Fe(i, e) && !R(L(t, i))
  );
}
const xi = "rokt.preselectdefaulted", mo = /^[A-Za-z][A-Za-z0-9_.]{0,63}$/, yo = 16;
function ri(t, e, i) {
  if (!t || !f(e))
    return;
  const n = j(t).filter(
    (r) => r.targetPageIdentifierAttribute === void 0 ? Dt(r).includes(e) : i !== void 0 && Ie(r, i) === e
  );
  return n.length === 1 ? n[0] : void 0;
}
function Yn(t, e) {
  const i = L(t, e);
  if (!R(i))
    return i;
  const n = e.toLowerCase(), r = Object.keys(t).filter((s) => s.toLowerCase() === n && !R(t[s])).map((s) => t[s]);
  return r.length > 0 && r.every((s) => s === r[0]) ? r[0] : void 0;
}
const _o = Date.now(), Ft = /* @__PURE__ */ new Map();
function vo(t, e) {
  const i = `${t.accountId}:${t.targetPageIdentifier}`;
  Ft.set(i, Math.max(Ft.get(i) ?? 0, e));
}
function si(t) {
  const { accountId: e, targetPageIdentifier: i } = t;
  if (!t.alternateTargetPageIdentifiers)
    return Fi(e, i);
  const n = Ft.get(`${e}:${i}`) ?? _o;
  return Fi(e, i, n);
}
function Eo(t, e) {
  return Bn(
    e,
    e.byPaymentPick ? si(t) : void 0
  );
}
function Bn(t, e) {
  const { byPaymentPick: i, byHostname: n, byClientType: r } = t, s = r ? Xn(navigator.userAgent) : void 0;
  return [
    i && e ? L(i, e) : void 0,
    n ? L(n, window.location.hostname) : void 0,
    r && s ? L(r, s) : void 0
  ].find(f);
}
function Ie(t, e) {
  const i = t.targetPageIdentifierAttribute;
  if (i === void 0) {
    const s = t.alternateTargetPageIdentifiers;
    return (s ? Eo(t, s) : void 0) ?? t.targetPageIdentifier;
  }
  const n = Yn(e, i);
  if (!f(n))
    return;
  const r = n.trim();
  return xn(r) ? r : void 0;
}
function Ut(t, e) {
  if (!e)
    return t;
  const i = new Set(Object.keys(e).map((r) => r.toLowerCase())), n = {};
  for (const [r, s] of Object.entries(t))
    i.has(r.toLowerCase()) || (n[r] = s);
  return { ...n, ...e };
}
function zn(t) {
  return t.getPreselectVariant() === "widened";
}
const Io = /iP(hone|od|ad)|Android|BlackBerry|BB10|IEMobile|Kindle/, Po = /Win(dows|16|95|98|CE)|Pocket Internet Explorer|OpenBSD|SunOS|CrOS|Linux|X11|Mac_PowerPC|Macintosh|QNX|BeOS|OS\/2/;
function Xn(t) {
  return Io.test(t) ? "MobileWeb" : Po.test(t) ? "DesktopWeb" : void 0;
}
function et(t, e) {
  if (f(t))
    return t;
  const i = Xn(navigator.userAgent), n = i ? t.byClientType?.[i] : void 0;
  if (n === Un)
    return;
  const r = e && t.byPaymentPick ? L(t.byPaymentPick, e) : void 0, s = t.byHostname ? L(t.byHostname, window.location.hostname) : void 0;
  return (t.byPageValue ? Xs(t.byPageValue) : void 0) ?? r ?? s ?? n ?? t.value;
}
function qn(t) {
  return Object.values(t.preselectAttributeDefaults ?? {}).some((i) => I(i) && i.byPaymentPick) ? si(t) : void 0;
}
function It(t) {
  return new Set(
    Object.keys(t).filter((e) => !R(t[e])).map((e) => e.toLowerCase())
  );
}
function Jn(t, e) {
  return !zn(t) || !f(e) && !!(e.matchGroups || e.skipValues);
}
function ut(t, e, i) {
  const n = e.preselectAttributeDefaults;
  if (!n)
    return {};
  const r = /* @__PURE__ */ new Set([...It(t.getUserIdentities()), ...It(i)]), s = It(t.userAttributes ?? {}), o = qn(e), a = {};
  for (const c of Object.keys(n)) {
    const l = c.toLowerCase();
    if (!Jn(t, n[c]) || Fe(c, t.mappedEmailSha256Key) || r.has(l) || s.has(l) && !Qn(t, e, c))
      continue;
    const u = et(n[c], o);
    u !== void 0 && (a[c] = u);
  }
  return a;
}
function Qn(t, e, i) {
  const n = L(e.preselectAttributeDefaults ?? {}, i);
  return I(n) && n.skipRemembered === !0 && Jn(t, n) && !Fe(i, t.mappedEmailSha256Key) && et(
    n,
    qn(e)
  ) !== void 0;
}
function Ao(t, e) {
  const i = t.preselectAttributeDefaults ?? {};
  return Object.keys(i).find((n) => {
    const r = i[n];
    if (f(r) || !r.skipValues)
      return !1;
    const s = r.skipValues.map((o) => o.toLowerCase());
    return Object.keys(e).some((o) => {
      const a = e[o];
      return o.toLowerCase() === n.toLowerCase() && (f(a) || typeof a == "number" || typeof a == "boolean") && s.includes(String(a).toLowerCase());
    });
  });
}
function oi(t) {
  const e = t.getPreselectVariant();
  return e === "widened" || e === "standard" ? { variant: e } : {};
}
function bo(t, e, i, n) {
  const r = t?.identityKeys;
  if (!t || !r?.length || !e)
    return r;
  const s = t.preselectAttributeDefaults, o = !Hn(t.accountId) && ri(t.accountId, n) === t, a = ai(e, i).filter(
    (c) => !(o && Zn(s?.[c]) && De(e[c]) !== void 0)
  );
  return a.length > 0 ? [...r, ...a] : r;
}
function wo(t, e, i) {
  const n = t?.preselectAttributeDefaults;
  if (!n || !e)
    return;
  const r = {};
  return ai(e, i).forEach((s) => {
    const o = n[s], a = f(o) ? void 0 : o?.matchGroups?.find((c) => c.includes(e[s]));
    a && (r[s] = a);
  }), Object.keys(r).length > 0 ? r : void 0;
}
const Co = "none";
function Zn(t) {
  return !f(t) && t?.matchPaymentFamily === !0;
}
function To(t, e, i) {
  const n = t?.preselectAttributeDefaults;
  if (!n)
    return;
  const r = {};
  return Object.keys(n).forEach((s) => {
    if (!Zn(n[s]))
      return;
    const o = L(e, s), a = er(e, s) || R(o), c = a ? void 0 : De(o);
    c ? r[s] = c : a && i && (r[s] = Co);
  }), Object.keys(r).length > 0 ? r : void 0;
}
function ai(t, e) {
  return Object.keys(t).filter(
    (i) => L(e, i) === t[i] && !er(e, i)
  );
}
function er(t, e) {
  return Object.keys(t).some(
    (i) => i !== e && i.toLowerCase() === e.toLowerCase() && !R(t[i])
  );
}
function tr(t, e) {
  if (!t)
    return;
  const i = ai(t, e).filter((n) => mo.test(n)).slice(0, yo);
  return i.length > 0 ? i.join(",") : void 0;
}
function ir(t) {
  const e = Object.keys(t.preselectAttributeDefaults ?? {});
  return [...t.attributeKeys, ...e.filter((i) => !t.attributeKeys.includes(i))];
}
const So = ["", "0", "[]", "{}", "false", "null"];
function nr(t) {
  if (R(t)) return !1;
  if (Array.isArray(t)) return !0;
  const e = String(t).trim();
  if (So.includes(e.toLowerCase())) return !1;
  try {
    const i = JSON.parse(e);
    return !Array.isArray(i) || i.length > 0;
  } catch {
    return !0;
  }
}
function we(t) {
  const e = t ? lt(t) : [];
  return e.length === 1 && e[0].cartUserAttribute ? e[0] : void 0;
}
function Lo(t) {
  return we(t) !== void 0;
}
function Pt(t, e) {
  const i = we(t)?.cartUserAttribute;
  return f(i) && i.toLowerCase() === e.toLowerCase();
}
function Vi(t, e, i) {
  const n = we(t)?.cartUserAttribute?.toLowerCase();
  if (!n || i && ir(i).some((s) => s.toLowerCase() === n))
    return e;
  const r = {};
  for (const [s, o] of Object.entries(e))
    s.toLowerCase() !== n && (r[s] = o);
  return r;
}
function rr(t, e) {
  const i = t.filteredUser?.getAllUserAttributes?.() ?? {}, n = Object.keys(i).find((r) => r.toLowerCase() === e.toLowerCase());
  return n === void 0 ? void 0 : i[n];
}
function sr(t) {
  const { search: e, hash: i } = window.location, n = /^#!|^#[^?&]*\//.test(i);
  return S(t) + e + (n ? i : "");
}
function or(t) {
  try {
    return re(f(t) ? t : JSON.stringify(t) ?? "");
  } catch {
    return;
  }
}
const $ = [];
function ko(t) {
  const e = $[$.length - 1];
  return t !== void 0 && (e === void 0 || t < e.since);
}
function Ro() {
  try {
    return new URL(document.referrer).origin === window.location.origin ? "same_origin" : "other_origin";
  } catch {
    return "none";
  }
}
function Oo(t, e, i, n = i) {
  if (!t.accountId || !ti(t))
    return;
  const r = ri(t.accountId, e, n);
  if (!r)
    return;
  const s = we(t.accountId);
  if (s?.targetPageIdentifier === r.targetPageIdentifier) {
    const c = sr(window.location.pathname);
    c !== "/" && Ms(t.accountId, r.targetPageIdentifier, re(c));
    const l = rr(t, s.cartUserAttribute);
    Us(
      t.accountId,
      r.targetPageIdentifier,
      nr(l) ? or(l) : void 0,
      N(t.filteredUser)
    );
  }
  const o = Fs(t.accountId, r.targetPageIdentifier);
  if (!o || (ii(t) && t.isForwardingAllowed() && O(t, "arrived", "intent_arrival", {
    ...Do(o),
    ...No(o, i)
  }), o.firedAt !== void 0))
    return;
  const a = o.triggeredAt !== void 0;
  O(t, "missed", "arrival_without_fire", {
    trigger_seen: a,
    identity_seen_on_trigger_path: o.identitySeenAt !== void 0,
    has_identity: V(t.filteredUser),
    // Another tab's checkout caches its offers in that tab, so this arrival still misses. This tab's
    // own trigger counts too: the device marker can expire, be cleared by another tab or fail to save.
    trigger_seen_any_tab: a || bs(t.accountId, r.targetPageIdentifier),
    ...at(o.triggeredAt),
    near_miss_seen: ko(o.nearMissAt),
    // Page memory loses the trigger record on a full navigation, so trigger_seen reads false.
    storage: Hr() ? "page" : "device",
    referrer: Ro()
  });
}
function Do(t) {
  const e = t.intentAt === void 0 || t.intentKind === void 0 ? "none" : Uo(Date.now() - t.intentAt);
  return {
    intent_seen: e === "none" ? "none" : t.intentKind,
    lead: e,
    fired: t.firedAt !== void 0
  };
}
function No(t, e) {
  const i = ys(e), n = t.paymentPickAt === void 0 ? -1 : Date.now() - t.paymentPickAt, r = t.paymentPick && n >= 0 && n < Xe ? t.paymentPick : "none";
  if (r === "none" && i === "absent")
    return {};
  const s = t.firedAt === void 0 ? -1 : Date.now() - t.firedAt, o = t.paymentAtFire && s >= 0 && s < Xe ? t.paymentAtFire : "none";
  return {
    payment_guess: o,
    payment_pick: r,
    payment_arrival: i,
    payment_match: o !== "none" && i !== "absent" && i !== "other" ? o === i : "n/a"
  };
}
const Fo = [
  [1e3, "lt1s"],
  [2e3, "1s_2s"],
  [5e3, "2s_5s"],
  [1e4, "5s_10s"],
  [2e4, "10s_20s"],
  [6e4, "20s_60s"],
  [3e5, "60s_300s"],
  [Xe, "300s_1800s"]
];
function Uo(t) {
  if (t < 0)
    return "none";
  const e = Fo.find(([i]) => t < i);
  return e ? e[1] : "none";
}
const ar = {}, cr = {}, lr = {}, ci = {}, ur = {}, Ko = {}, Mo = ["commit", "wallet", "checkout_step", "frame", "cart"], xo = ["vendor", "label", "brand", "frame", "submit", "name", "api", "selector"], Vo = 512;
function dr(t) {
  return t === "commit" ? "intent_commit" : t === "checkout_step" ? "intent_checkout_step" : t === "cart" ? "intent_cart" : "intent_wallet";
}
function fr(t) {
  return t === "intent_commit" ? cr : t === "intent_checkout_step" ? ci : t === "intent_cart" ? ur : lr;
}
const jo = 1e3;
function Kt(t) {
  const e = Date.now() - t.t;
  return e >= 0 && e < jo;
}
function dt(t) {
  return typeof t.source == "string" && xo.includes(t.source) ? t.source : void 0;
}
function gr(t) {
  return [...new Set(j(t).map((i) => i.targetPageIdentifier))].some((i) => Rs(t, i)) ? "left" : "before_entry";
}
const hr = 2e4;
function $o(t) {
  const e = t.pathname;
  return typeof e == "string" && e.charAt(0) === "/" && e.length <= Vo ? S(e) : void 0;
}
const Ce = /* @__PURE__ */ new Set(), Mt = /* @__PURE__ */ new Set();
function Ee(t) {
  if (t === cr) return "intent_commit";
  if (t === lr) return "intent_wallet";
  if (t === ci) return "intent_checkout_step";
  if (t === ur) return "intent_cart";
}
function Ue(t) {
  return Ee(t) !== void 0;
}
function At(t, e = Date.now()) {
  t = S(t), $[$.length - 1]?.pathname !== t && ($.push({ pathname: t, since: e }), $.length > 8 && $.shift(), Mt.clear());
}
function ft(t) {
  return !t.isTargetingDisabled() && t.isForwardingAllowed() && ii(t) && t.isKitReady() && t.isPreselectionEnabled() && Ge(t.accountId);
}
function Ho(t, e) {
  const i = e.kind === "cart" ? lt(t) : j(t);
  new Set(i.map((r) => r.targetPageIdentifier)).forEach((r) => Os(t, r, e.kind, e.t));
}
function Pe(t) {
  return t === ar;
}
function pr(t) {
  return ft(t) ? t.accountId : void 0;
}
function mr(t) {
  const e = Date.now();
  return typeof t == "number" && Number.isFinite(t) && t <= e ? t : e;
}
function yr(t, e, i) {
  if (!e) return;
  const n = new Set(j(t).map((s) => s.targetPageIdentifier)), r = mr(i);
  n.forEach((s) => Ds(t, s, e, r));
}
const Wo = 1e3;
function gt(t, e, i, n, r = {}, s = !1) {
  const o = `${n}:${i}:${e.kind}${s ? ":wait" : ""}`;
  if (Mt.has(o)) return;
  Mt.add(o);
  const a = dt(e);
  O(t, "skipped", "intent_observed", {
    intent_kind: e.kind,
    intent_route: i,
    ...a ? { intent_source: a } : {},
    has_email: xe(t, {}),
    has_identity: V(t.filteredUser),
    ...r
  });
}
function xt(t, e, i, n, r, s = !1) {
  const o = e.accountId, a = gr(o), c = Zt(e), l = (_, k = s) => gt(e, i, a, r, { logged_in: c, ..._ ? { cause: _ } : {} }, k), u = i.kind === "cart", d = i.kind === "wallet" && !c && (s || !V(e.filteredUser));
  if (!u && !c && (s || l(), !d))
    return;
  const h = u ? lt(o) : j(o).filter((_) => _.cartIntent !== !0);
  if (h.length === 0) return l("cart_entry_only");
  if (h.length !== 1) return l("multiple_entries");
  if (n !== S(window.location.pathname) && !(u && Kt(i)))
    return l("path_changed");
  const v = h[0];
  if (v.hosts && !v.hosts.includes(window.location.hostname) && M(o, n)?.targetPageIdentifier !== v.targetPageIdentifier)
    return l("unlisted_host", d);
  if (!V(e.filteredUser))
    return d && !s ? Yo(t, e, i, n, r) : l("no_valid_identity");
  const g = dr(i.kind), m = `${g}_off_entry`, { collected: T, missingKeys: b } = fe(e, fr(g), v, !1), C = pt(e, o, v.targetPageIdentifier, T);
  if (mi(o, v.targetPageIdentifier, C, !u))
    return l("active_preselection");
  if (b.length > 0) return l("missing_attribute");
  if (!xe(e, T, v.targetPageIdentifier)) return l("no_strict_email");
  mt(
    e,
    o,
    v.targetPageIdentifier,
    T,
    "intent",
    Ke(m, v),
    g,
    dt(i),
    { route: a, loggedIn: c, requireLogin: !u && !d }
  );
}
function Go(t, e, i, n, r) {
  const s = (c) => gt(t, e, "entry", r, { cause: c });
  if (!V(t.filteredUser)) return s("no_valid_identity");
  const { collected: o, missingKeys: a } = fe(t, ci, i, !1);
  if (a.length > 0) return s("missing_attribute");
  if (!xe(t, o, i.targetPageIdentifier)) return s("no_strict_email");
  mt(
    t,
    t.accountId,
    i.targetPageIdentifier,
    o,
    "intent",
    Ke("intent_checkout_step", i, n),
    "intent_checkout_step",
    dt(e),
    { route: "entry", loggedIn: Zt(t), requireLogin: !1 }
  );
}
function Yo(t, e, i, n, r) {
  _r(t);
  const s = () => {
    t.identityWait = void 0;
    const a = e.getCurrentHost();
    ft(a) && vr(a, o);
  }, o = {
    signal: i,
    clickPathname: n,
    visitKey: r,
    route: $[$.length - 1],
    timer: setTimeout(s, Math.max(0, i.t + hr - Date.now()))
  };
  t.identityWait = o;
}
function _r(t) {
  t.identityWait && clearTimeout(t.identityWait.timer), t.identityWait = void 0;
}
function vr(t, e) {
  const i = gr(t.accountId), n = { logged_in: Zt(t), cause: "identity_wait_expired" };
  gt(t, e.signal, i, e.visitKey, n, !0);
}
function Bo(t, e) {
  const i = t.identityWait;
  if (!i || !V(e.filteredUser) || (_r(t), !ft(e))) return;
  if (O(e, "identity_arrived", "pending_identity", {
    intent_kind: i.signal.kind,
    ...at(i.signal.t)
  }), $[$.length - 1] !== i.route || i.clickPathname !== S(window.location.pathname) || Date.now() - i.signal.t >= hr) return vr(e, i);
  xt(t, e, i.signal, i.clickPathname, i.visitKey, !0);
}
function zo(t, e, i) {
  if (!i || !Mo.includes(i.kind) || typeof i.t != "number" || !Number.isFinite(i.t))
    return;
  const n = `${i.kind}:${i.t}${i.adds === !0 ? ":adds" : ""}`;
  if (Ce.has(n) || (Ce.add(n), Ce.size > 4096 && Ce.delete(Ce.values().next().value), !ft(e)) || i.kind === "cart" && lt(e.accountId).length === 0) return;
  Ho(e.accountId, i);
  const r = N(e.filteredUser);
  i.kind === "cart" && i.adds === !0 && r !== null && we(e.accountId) && ws(e.accountId, i.t, r);
  const s = [...$].reverse().find((_) => _.since <= i.t), o = $o(i) ?? s?.pathname;
  if (!o) return;
  const a = s && s.pathname === o ? s.since : 0, c = `${o}:${a}`, l = i.kind === "cart", u = i.kind === "commit" || i.kind === "wallet" || l, d = M(e.accountId, o);
  if (!d || (l ? d.cartIntent !== !0 : d.cartIntent === !0)) {
    u && xt(t, e, i, o, c);
    return;
  }
  const h = window.location.pathname, v = o === S(h);
  if (l && !v && Kt(i)) {
    xt(t, e, i, o, c);
    return;
  }
  const g = i.kind === "checkout_step" && d.checkoutStepIntent === !0;
  if (g && !v && Kt(i)) {
    Go(e, i, d, o, c);
    return;
  }
  if (!(u || g) || !v) {
    gt(e, i, "entry", c);
    return;
  }
  t.intentSource = dt(i);
  const m = dr(i.kind), T = (_) => (t.latestIntentFire = l ? void 0 : { pathname: S(h), t: i.t, userId: N(e.filteredUser), refire: _ }, _), b = t.scheduledDispatch;
  if (b && S(b.pathname) === S(h)) {
    ui(t), T((_) => Lr(t, _, b, "intent_released", m))(e);
    return;
  }
  const C = t.pending.find(
    (_) => S(_.pathname) === S(h)
  );
  if (C) {
    C.intentSeen = m, C.lateRefire = void 0;
    const { event: _, triggeringUserId: k, triggeredAt: w } = C, y = T(
      (E) => Ae(t, E, _, h, k, w, m)
    );
    C.waitingFor === "intent" && (t.pending = t.pending.filter((E) => E !== C), y(e));
    return;
  }
  T(
    (_) => Ae(t, _, fr(m), h, void 0, i.t)
  )(e);
}
const ht = 4, Xo = ["Auto Button Click", "Auto Link Click"], qo = ["is_auto_button_click", "is_auto_link_click"];
function tt(t) {
  return t.EventDataType === ht && Xo.includes(t.EventName ?? "") || qo.some((e) => String(t.EventAttributes?.[e]) === "true");
}
function Jo(t, e) {
  const i = tt(e) ? pr(t) : void 0;
  i && yr(
    i,
    hs(e.EventAttributes),
    e.Timestamp
  );
}
function Qo(t, e, i) {
  const n = pr(e);
  if (!n) return;
  const r = ps(i), s = Zo(t, e, n, r, i?.t);
  yr(n, r, i?.t), s && (t.latestIntentFire = void 0, Er(t, !0, () => s.refire(e)));
}
function Er(t, e, i) {
  const n = t.lateRefire;
  t.lateRefire = e;
  try {
    i();
  } finally {
    t.lateRefire = n;
  }
}
function Zo(t, e, i, n, r) {
  const s = t.latestIntentFire;
  if (!s || !n) return;
  const o = mr(r) - s.t, a = S(window.location.pathname);
  if (o < 0 || o > Wo || a !== s.pathname || N(e.filteredUser) !== s.userId) return;
  const l = t.pending.some((u) => S(u.pathname) === a) || t.scheduledDispatch !== void 0 && S(t.scheduledDispatch.pathname) === a ? void 0 : M(i, a);
  if (!(!l || l.cartIntent === !0 || !kt(i, l.targetPageIdentifier)))
    return ea(l, Ns(i, l.targetPageIdentifier), n) ? s : void 0;
}
function ea(t, e, i) {
  if (e === i) return !1;
  const n = Object.values(t.preselectAttributeDefaults ?? {}).some(
    (o) => I(o) && o.byPaymentPick !== void 0 && et(o, e) !== et(o, i)
  ), r = t.targetPageIdentifierAttribute === void 0 ? t.alternateTargetPageIdentifiers : void 0, s = (o) => (r ? Bn(r, o) : void 0) ?? t.targetPageIdentifier;
  return n || s(e) !== s(i);
}
function ue(t, e) {
  return e.EventDataType === ht && f(e.EventName) && !tt(e) && (t.triggerEventNames ?? []).includes(e.EventName);
}
const Ir = "rokt.preselecttrigger", it = "preselectFormEmail", Vt = "preselectBoundUser", jt = "preselectEntry";
function Ke(t, e, i) {
  const n = (i !== void 0 ? jn(e, i) : void 0) ?? e.pathname;
  return `${t}|${n}`;
}
function ta(t) {
  if (!t)
    return;
  const e = j(t), i = [...new Set(e.flatMap((r) => r.intentSelectors?.commit ?? []))], n = [...new Set(e.flatMap((r) => r.intentSelectors?.checkoutStep ?? []))];
  if (!(i.length === 0 && n.length === 0))
    return {
      ...i.length > 0 ? { commit: i } : {},
      ...n.length > 0 ? { checkout_step: n } : {}
    };
}
function ia(t, e, i = window.location.pathname) {
  if (t.pending.some((r) => r.pathname === i && !Pe(r.event)))
    return;
  const n = t.scheduledDispatch;
  n && n.pathname === i && !Pe(n.event) || Ae(t, e, ar, i);
}
function na(t, e) {
  return !t || !f(e) ? !1 : j(t).some((i) => (i.triggerEventNames ?? []).includes(e));
}
function nt(t) {
  return !Pe(t) && !Ue(t) && t.EventDataType !== ht;
}
function ra(t, e) {
  const i = t.scheduledDispatch;
  return i && i.pathname === e && nt(i.event) ? !0 : t.pending.some((n) => n.pathname === e && nt(n.event));
}
function li(t, e, i, n) {
  const r = i?.alternateTargetPageIdentifiers ? Ie(i, n) : void 0;
  return Zr(
    t,
    r !== void 0 && r !== i?.targetPageIdentifier ? `${e}@${r}` : e
  );
}
function sa(t, e, i, n) {
  if (!t.isKitReady() || !t.isPreselectionEnabled() || !gi(t, i))
    return "waits";
  const { collected: r, missingKeys: s } = fe(t, e, i);
  if (s.length > 0)
    return "waits";
  const o = t.accountId || "", a = ve(
    li(o, S(n), i, r)
  );
  if (!a)
    return "now";
  const c = pt(t, o, i.targetPageIdentifier, r);
  return a.byEvent || pi(a.attributesDigest, c) ? "skipped" : "now";
}
function oa(t, e, i) {
  t.pending = t.pending.filter((r) => r.pathname !== i);
  const n = e.accountId ? Jt(e.accountId) : null;
  e.accountId && n && n.pathname === i && le(e.accountId);
}
function aa(t, e, i, n = window.location.pathname) {
  const r = M(e.accountId, n);
  if (!r || !ue(r, i))
    return;
  const s = sa(e, i, r, n);
  if (s === "now")
    oa(t, e, n);
  else if (ra(t, n) || s === "skipped" && t.scheduledDispatch?.pathname === n)
    return;
  Ae(t, e, i, n);
}
function ca(t, e) {
  return t ? j(t).some((i) => i.attributeKeys.includes(e)) : !1;
}
function la() {
  return { pending: [] };
}
function ui(t) {
  if (t.dispatchTimer === void 0)
    return;
  const e = t.scheduledDispatch;
  return clearTimeout(t.dispatchTimer), t.dispatchTimer = void 0, t.scheduledDispatch = void 0, e;
}
function ua(t, e) {
  return t === void 0 ? e : e === void 0 ? t : Math.min(t, e);
}
function ji(t) {
  return Pe(t) ? 0 : Ue(t) || t.EventDataType === ht ? 2 : 1;
}
function da(t, e) {
  const i = M(t.accountId, e.pathname);
  return !!i && fe(t, e.event, i).missingKeys.length > 0;
}
function Pr(t, e, i, n) {
  const r = t.pending.find((s) => s.pathname === n);
  return !!r && ji(i) < ji(r.event) && !(nt(i) && da(e, r));
}
function se(t, e, i) {
  const n = t.pending.findIndex((r) => r.pathname === i.pathname);
  if (n >= 0) {
    if (Pr(t, e, i.event, i.pathname))
      return;
    const r = t.pending[n];
    t.pending[n] = {
      ...i,
      triggeredAt: ua(r.triggeredAt, i.triggeredAt),
      intentSeen: i.intentSeen ?? r.intentSeen ?? Ee(r.event),
      ...t.lateRefire || r.lateRefire ? { lateRefire: !0 } : {}
    };
    return;
  }
  t.pending.push(t.lateRefire ? { ...i, lateRefire: !0 } : i);
}
function Me(t) {
  return t.attributeKeys.find((e) => e.toLowerCase() === "email");
}
function di(t, e, i = {}, n = () => !0) {
  const r = e.toLowerCase(), s = new Set(
    [e, "emailsha256", t.mappedEmailSha256Key].filter((c) => f(c) && c !== "").flatMap((c) => [c.toLowerCase(), c.toLowerCase() + ni])
  ), o = t.getCurrentUser();
  return [
    i,
    t.userAttributes,
    t.filteredUser?.getAllUserAttributes?.() ?? {},
    t.getUserIdentities(),
    o?.getAllUserAttributes?.() ?? {},
    o?.getUserIdentities?.().userIdentities ?? {}
  ].some(
    (c) => Object.keys(c).some((l) => {
      const u = l.toLowerCase(), d = L(c, l);
      return s.has(u) && !R(d) && (u !== r || n(d));
    })
  );
}
function Ar(t) {
  return (e) => !f(e) || !Nn(e) && (t === void 0 || e.trim().toLowerCase() !== t.toLowerCase());
}
function xe(t, e, i) {
  return Gn(t.getOutgoingAttributes(e, i), t.mappedEmailSha256Key);
}
function fi(t, e, i, n = {}, r) {
  return e.readEmailInput !== !0 ? "read_disabled" : $n(e, window.location.pathname) ? !t.isForwardingAllowed() || !t.isPreselectionPrivacyAllowed() || t.isTargetingDisabled() ? "privacy_blocked" : t.isEmailIdentityFiltered() ? "email_filtered" : di(t, i, n, r) ? "partner_email" : void 0 : "off_route";
}
function fa(t, e, i, n) {
  const r = fi(t, e, i, n.EventAttributes ?? {});
  if (r) return r;
  const { emails: s, ambiguous: o, unfilled: a } = Fn(!0);
  return s.size > 1 || o ? "multiple_emails" : a ?? "no_field";
}
function ga(t, e, i) {
  const n = window.location.pathname, r = M(e.accountId, n), s = r && Me(r);
  return !!s && t.pending.some(
    (o) => o.pathname === n && !fi(e, r, s, o.event.EventAttributes ?? {})
  ) && i.isTrusted === !0 && Vs(i.target);
}
function br(t, e, i, n) {
  const r = Me(e);
  if (!r) return;
  const s = L(i, r), o = !R(s), a = n.EventAttributes ?? {};
  if (o && !(f(s) && Nn(s)) || fi(t, e, r, a, o ? Ar() : void 0))
    return;
  const c = Hs();
  if (c)
    return i[r] = c, { key: r, replaced: o };
}
function gi(t, e) {
  const i = Me(e);
  return V(t.filteredUser) || e.readEmailInput === !0 && !!i && hi(t, e, {}).includes(i);
}
function wr(t, e) {
  const i = Re(t.filteredUser), n = t.getCurrentUser(), r = Re(n), s = N(t.filteredUser), o = N(n), a = [...e.identityKeys ?? [], "email", "emailsha256"];
  t.mappedEmailSha256Key && a.push(t.mappedEmailSha256Key);
  const c = new Set(a.map((h) => h.toLowerCase())), l = n?.getAllUserAttributes?.() ?? {}, u = [t.userAttributes, l].some(
    (h) => Object.entries(h).some(
      ([v, g]) => c.has(v.toLowerCase()) && f(g) && g.length > 0
    )
  );
  let d = "no_identities";
  return t.filteredUser ? o !== null && s !== o ? d = "mpid_mismatch" : r.length > 0 && (d = "kit_user_lacks_identities") : d = "no_filtered_user", {
    identity_reason: d,
    kit_identity_types: Qe(i),
    current_identity_types: Qe(r),
    mpid_match: o === null ? "unknown" : s === o,
    identity_attribute_present: u
  };
}
function hi(t, e, i) {
  const n = zn(t) ? e.widenedOptionalAttributeKeys ?? [] : [], r = new Set(
    [...e.optionalAttributeKeys ?? [], ...n].map((o) => o.toLowerCase())
  ), s = ut(t, e, i);
  return e.attributeKeys.filter(
    (o) => !r.has(o.toLowerCase()) && R(L(i, o)) && L(s, o) === void 0
  );
}
function fe(t, e, i, n = !0) {
  const r = Vr(
    t.filteredUser?.getAllUserAttributes?.() || {},
    t.perCallMappedNames
  ), s = new Set(i.identityKeys ?? []);
  let o;
  const a = {};
  for (const d of i.attributeKeys) {
    const h = t.getEventAttributeValue(e, d), v = L(t.userAttributes, d);
    let g = !R(h) || Qn(t, i, d) ? h : R(v) ? L(r, d) : v;
    if (R(g) && s.has(d)) {
      o || (o = t.getUserIdentities());
      const m = L(o, d);
      g = f(m) && m !== "" ? m : void 0;
    }
    R(g) || (a[d] = g);
  }
  const c = i.targetPageIdentifierAttribute;
  if (c !== void 0) {
    const d = [e.EventAttributes ?? {}, t.userAttributes, r].map((h) => Yn(h, c)).find((h) => !R(h));
    if (d !== void 0) {
      const h = c.toLowerCase(), v = Object.keys(a).filter((g) => g.toLowerCase() === h);
      for (const g of v.length > 0 ? v : [c])
        a[g] = d;
    }
  }
  const l = e.EventAttributes ?? {};
  for (const d of Object.keys(i.preselectAttributeDefaults ?? {})) {
    if (!R(t.getEventAttributeValue(e, d)))
      continue;
    const h = Object.keys(l).find(
      (v) => v.toLowerCase() === d.toLowerCase() && !R(l[v])
    );
    h !== void 0 && (a[h] = l[h]);
  }
  const u = n ? br(t, i, a, e) : void 0;
  return {
    collected: a,
    missingKeys: hi(t, i, a),
    formEmail: u
  };
}
const Cr = /* @__PURE__ */ new WeakMap();
function ha(t) {
  return Cr.get(t);
}
function pa(t, e, i) {
  i && Cr.set(e, i);
  const n = (s) => {
    i?.();
    const o = e[it] ? "redacted" : s instanceof Error ? s.message : String(s);
    t.log({
      message: `Rokt Kit: Preselect selectPlacements call failed: ${o}`,
      code: "PRESELECT_DISPATCH_FAILED"
    });
  };
  let r;
  try {
    r = t.selectPlacements(e);
  } catch (s) {
    n(s);
    return;
  }
  Promise.resolve(r).catch(n);
}
const $i = /* @__PURE__ */ new Map(), Hi = /* @__PURE__ */ new Map();
function Wi(t, e, i) {
  const n = t.get(e), r = { previous: i, earlier: n };
  return n && (n.later = r), t.set(e, r), r;
}
function Gi(t, e, i, n) {
  const { earlier: r, later: s } = i;
  if (s) {
    s.previous = i.previous, s.earlier = r, r && (r.later = s);
    return;
  }
  n(i.previous), r && (r.later = void 0), t.get(e) === i && (r ? t.set(e, r) : t.delete(e));
}
function pt(t, e, i, n) {
  try {
    const r = Ze(e, i), s = r ? ut(t, r, n) : void 0, o = Ut(n, s), a = t.getOutgoingAttributes(n, i), c = Object.keys(a).sort().filter((y) => Fe(y, t.mappedEmailSha256Key) && !R(L(a, y))), l = (y) => po(y, t.mappedEmailSha256Key), u = [...new Set(c.filter(l).map((y) => y.toLowerCase()))].sort().map((y) => [y, !0]), d = [
      ...c.filter((y) => !l(y)).map((y) => [y, L(a, y)]),
      ...u
    ], h = Object.keys(r?.preselectAttributeDefaults ?? {}), v = (y) => h.some((E) => E.toLowerCase() === y.toLowerCase()), g = {};
    for (const [y, E] of Object.entries(o))
      v(y) || (g[y] = l(y) ? !R(E) : E);
    for (const y of h) {
      const E = Object.keys(a).filter((D) => D.toLowerCase() === y.toLowerCase() && !R(a[D])).sort().map((D) => [D, a[D]]);
      E.length > 0 && (g[y] = l(y) ? !0 : E);
    }
    const m = JSON.stringify(g), T = [.../* @__PURE__ */ new Set([...r?.attributeKeys ?? [], ...Object.keys(o)])].filter((y) => !v(y) && !l(y)).sort().filter((y) => {
      const E = L(a, y);
      return E !== void 0 && E !== L(o, y);
    }).map((y) => [y, L(a, y)]), b = d.length > 0 ? `${m}|${JSON.stringify(d)}` : m, C = T.length > 0 ? `${b}>${JSON.stringify(T)}` : b, _ = r?.alternateTargetPageIdentifiers ? Ie(r, n) : void 0, k = _ !== void 0 && _ !== i ? `${C}@${_}` : C, w = tr(t.getPreselectFills(n, i) ?? s, a);
    return w ? { digest: re(`${k}#${w}`), unmarkedDigest: re(k) } : { digest: re(k) };
  } catch {
    return {};
  }
}
function pi(t, e) {
  return t !== void 0 && e.digest !== void 0 && (t === e.digest || t === e.unmarkedDigest);
}
function mi(t, e, i, n) {
  return kt(t, e, i.digest, n) || i.unmarkedDigest !== void 0 && kt(t, e, i.unmarkedDigest, n);
}
function Tr(t, e, i, n, r, s, o, a = !1, c, l = a, u, d, h, v = !1) {
  if (!ei(t))
    return !1;
  const g = c ? { intent_kind: c.replace("intent_", "") } : {}, m = Ze(e, n), T = m?.targetPageIdentifierAttribute !== void 0, b = m && (T || m.alternateTargetPageIdentifiers) ? Ie(m, t.filterAttributes(r)) : n;
  if (b === void 0) {
    const x = m !== void 0 && Ie(m, r) !== void 0;
    return O(t, "missed", "no_target_page_identifier", {
      ...g,
      ...x ? { cause: "filtered" } : {}
    }), !1;
  }
  const C = m ? ut(t, m, r) : {}, _ = t.getOutgoingAttributes(r, n), k = m ? Ao(m, _) : void 0;
  if (k)
    return O(t, "skipped", `skip_value:${k}`, g), !1;
  const w = li(e, i, m, r), y = pt(t, e, n, r), E = y.digest;
  if (c && mi(e, n, y, c !== "intent_cart"))
    return O(t, "skipped", "active_preselection", g), !0;
  if (a && ve(w)?.byEvent)
    return O(t, "skipped", "active_preselection"), !1;
  const D = E !== void 0 ? ve(w) : null;
  if (E !== void 0) {
    if (pi(D?.attributesDigest, y))
      return O(t, "skipped", "active_preselection", g), !0;
    es(
      w,
      E,
      l || !!c && ve(w)?.byEvent === !0
    );
  }
  const A = Object.keys(C).filter((x) => L(_, x) === C[x]);
  O(t, "fired", v ? "intent_refire" : s, {
    identity_types: Qe(Re(t.filteredUser)),
    ...u ? { email_source: "input" } : {},
    ...u?.replaced ? { email_replaced: !0 } : {},
    ...c ? {
      ...g,
      intent_route: h ? h.route : "entry",
      ...d ? { intent_source: d } : {},
      ...h ? { logged_in: h.loggedIn } : {}
    } : {},
    ...oi(t),
    ...A.length > 0 ? { defaulted_keys: A.join(",") } : {}
  });
  const H = `${e}:${n}`, Z = Wi(
    $i,
    H,
    Ls(
      e,
      n,
      E,
      c === "intent_cart",
      m ? si(m) ?? null : void 0
    )
  ), z = E !== void 0 ? Wi(Hi, w, D) : void 0;
  let Q = !1;
  const U = () => {
    Q || (Q = !0, z && Gi(
      Hi,
      w,
      z,
      (x) => ts(w, x, E)
    ), Gi(
      $i,
      H,
      Z,
      (x) => ks(e, n, x, E)
    ));
  };
  return pa(t, {
    attributes: { ...r, [Ir]: o },
    preselect: !0,
    identifier: b,
    // The entry that fired travels with the call, so its defaults and cache keys never come from another entry whose
    // target value the call's identifier also matches.
    ...b !== n ? { [jt]: n } : {},
    omitUrl: !0,
    ...u ? {
      [it]: {
        key: u.key,
        mpid: N(t.filteredUser),
        ...u.replaced ? { replaced: !0 } : {}
      }
    } : {},
    ...h ? { [Vt]: { mpid: N(t.filteredUser), requireLogin: h.requireLogin } } : {}
  }, U), !0;
}
function mt(t, e, i, n, r, s, o, a, c) {
  return Tr(
    t,
    e,
    i,
    i,
    n,
    r,
    s,
    !1,
    o,
    !1,
    void 0,
    a,
    c
  );
}
function ma(t, e) {
  if (!e.accountId || !e.isKitReady())
    return;
  const i = Jt(e.accountId);
  if (!i)
    return;
  if (t.pending.some((o) => o.pathname === i.pathname)) {
    le(e.accountId);
    return;
  }
  if (!e.isPreselectionEnabled()) {
    le(e.accountId);
    return;
  }
  if (!V(e.filteredUser) || (le(e.accountId), N(e.filteredUser) !== i.mpid))
    return;
  const n = M(e.accountId, i.pathname);
  if (!n || n.targetPageIdentifier !== i.identifier)
    return;
  if (!i.byEvent && ct(e)) {
    O(e, "missed", "recovery_awaits_intent");
    return;
  }
  const r = mn(i.attributes), s = hi(e, n, r);
  if (s.length > 0) {
    for (const o of s)
      O(e, "missed", `missing_persisted_attribute:${o}`, oi(e));
    return;
  }
  mt(
    e,
    e.accountId,
    i.identifier,
    r,
    "recovered",
    Ke("recovered", n, i.pathname)
  );
}
function Sr(t, e, i) {
  if (e.waitingFor !== "intent" || e.intentSeen)
    return !1;
  const n = M(t.accountId, e.pathname);
  return !!n && n === M(t.accountId, i);
}
function $t(t, e) {
  ti(t) && O(t, "missed", "left_trigger_path", {
    waiting_for: e.waitingFor,
    has_identity: V(t.filteredUser),
    ...at(e.triggeredAt)
  });
}
function Ae(t, e, i, n = window.location.pathname, r, s = Date.now(), o) {
  const a = t.pending.filter((u) => u.pathname !== n);
  if (a.length > 0) {
    const u = e.accountId ? Jt(e.accountId) : null;
    e.accountId && u && a.some((d) => d.pathname === u.pathname) && le(e.accountId), a.forEach((d) => {
      Sr(e, d, n) ? t.intentWaitMovedWithin = M(e.accountId, n) : $t(e, d);
    }), t.pending = t.pending.filter((d) => d.pathname === n);
  }
  const c = ui(t), l = c !== void 0 && c.pathname === n && Pe(c.event);
  if (c && !l) {
    const u = M(e.accountId, c.pathname);
    S(c.pathname) !== S(n) && u?.releaseHoldOnRouteChange ? (Lr(t, e, c, "hold_released_on_route_change"), t.pending = t.pending.filter((d) => d.pathname === c.pathname ? ($t(e, d), !1) : !0)) : Yi(e, c, n);
  }
  ya(t, e, i, n, r, s, l, o), l && t.scheduledDispatch === void 0 && Yi(e, c, n);
}
function Yi(t, e, i) {
  O(t, "missed", "hold_cancelled", {
    held_ms: Date.now() - e.heldAt,
    same_path: e.pathname === i
  });
}
function ya(t, e, i, n, r, s, o, a) {
  const c = t.pending.find((d) => S(d.pathname) === S(n));
  a ?? (a = Ee(i) ?? c?.intentSeen ?? Ee(c?.event));
  const l = { event: i, pathname: n, triggeringUserId: r, triggeredAt: s, intentSeen: a };
  if (e.isTargetingDisabled() || !e.isPreselectionPrivacyAllowed())
    return;
  const u = M(e.accountId, n);
  if (!u) {
    Ia(e, n);
    return;
  }
  if (u.alternateTargetPageIdentifiers && !Ee(i) && !ue(u, i) && vo(u, s), !(r !== void 0 && N(e.filteredUser) !== r)) {
    if (!a && !ue(u, i) && ct(e))
      return _a(t, e, l, u, c);
    if (!e.isKitReady())
      return va(t, e, l, u);
    if (e.isPreselectionEnabled()) {
      if (yi(e, u, i), !gi(e, u)) {
        O(e, "missed", "no_valid_identity", wr(e, u)), se(t, e, { ...l, waitingFor: "identity" });
        return;
      }
      if (u.dispatchDelayMs !== void 0 && !ue(u, i) && !Ue(i) && !a)
        return Ea(t, e, l, u.dispatchDelayMs, o);
      Rr(
        t,
        e,
        i,
        n,
        u,
        r,
        s,
        void 0,
        a,
        a ? c : void 0
      );
    }
  }
}
function _a(t, e, i, n, r) {
  const s = t.intentWaitMovedWithin === n;
  t.intentWaitMovedWithin = void 0;
  const o = s || r?.waitingFor === "intent" && r.awaitingIntentLogged === !0, a = e.isKitReady() && e.isPreselectionEnabled();
  se(t, e, {
    ...i,
    // Bound to an identified shopper, as a timer hold is, so another user's click never sends
    // this page view's attributes. A guest stays unbound so signing in at checkout still fires.
    triggeringUserId: i.triggeringUserId ?? (V(e.filteredUser) ? N(e.filteredUser) : void 0),
    waitingFor: "intent",
    awaitingIntentLogged: o || a
  }), !o && a && O(e, "held", "awaiting_intent"), a && yi(e, n, i.event);
}
function va(t, e, i, n) {
  const { event: r, pathname: s, intentSeen: o } = i;
  if (Pr(t, e, r, s))
    return;
  const a = [], c = N(e.filteredUser);
  if (e.accountId && c && V(e.filteredUser)) {
    const { collected: l, missingKeys: u, formEmail: d } = fe(e, r, n);
    if (u.length === 0 && !d) {
      const h = mn(l);
      (ue(n, r) || !!o ? Ni(
        e.accountId,
        s,
        n.targetPageIdentifier,
        h,
        c,
        !0
      ) : Ni(e.accountId, s, n.targetPageIdentifier, h, c)) || a.push(Qt("queued", "persist_failed"));
    }
  }
  se(t, e, { ...i, storedDiagnostics: a, waitingFor: "launcher" });
}
function Ea(t, e, i, n, r) {
  const { event: s, pathname: o, triggeredAt: a } = i, c = N(e.filteredUser), l = Math.min(n, Math.max(0, a + n - Date.now()));
  t.scheduledDispatch = { event: s, pathname: o, heldAt: Date.now(), heldForUserId: c, triggeredAt: a }, r || O(e, "held", "dispatch_delay", { delay_ms: l }), t.dispatchTimer = setTimeout(() => {
    t.dispatchTimer = void 0, t.scheduledDispatch = void 0, kr(t, e.getCurrentHost(), s, o, c, a);
  }, l);
}
function yi(t, e, i) {
  if (!t.accountId) return;
  const n = Me(e), r = e.readEmailInput === !0 && !!n && (di(t, n, i.EventAttributes ?? {}) || br(t, e, {}, i) !== void 0);
  As(
    t.accountId,
    e.targetPageIdentifier,
    V(t.filteredUser) || r
  );
}
function Ia(t, e) {
  const i = t.accountId;
  !i || t.isKitReady() && !t.isPreselectionEnabled() || j(i).forEach((n) => {
    Vn(n).some((r) => fo(r, e)) && Ss(i, n.targetPageIdentifier);
  });
}
function Lr(t, e, i, n, r) {
  kr(
    t,
    e.getCurrentHost(),
    i.event,
    i.pathname,
    i.heldForUserId,
    i.triggeredAt,
    n,
    r
  );
}
function kr(t, e, i, n, r, s, o, a) {
  const c = M(e.accountId, n);
  if (!c || e.isTargetingDisabled() || !e.isPreselectionPrivacyAllowed())
    return;
  const l = { event: i, pathname: n, triggeringUserId: r, triggeredAt: s, intentSeen: a };
  if (!a && !ue(c, i) && !Ue(i) && ct(e)) {
    const u = e.isKitReady() && e.isPreselectionEnabled();
    se(t, e, { ...l, waitingFor: "intent", awaitingIntentLogged: u }), u && O(e, "held", "awaiting_intent");
    return;
  }
  if (!e.isKitReady()) {
    se(t, e, { ...l, waitingFor: "launcher" });
    return;
  }
  if (e.isPreselectionEnabled()) {
    if (!gi(e, c)) {
      O(e, "missed", "no_valid_identity", wr(e, c)), se(t, e, { ...l, waitingFor: "identity" });
      return;
    }
    N(e.filteredUser) === r && Rr(t, e, i, n, c, r, s, o, a);
  }
}
function Rr(t, e, i, n, r, s, o, a, c, l) {
  if (!e.isPreselectionPrivacyAllowed()) return;
  const { collected: u, missingKeys: d, formEmail: h } = fe(e, i, r), v = { event: i, pathname: n, triggeringUserId: s, triggeredAt: o, intentSeen: c }, g = t.lastResolvedPageView, m = $[$.length - 1], T = S(n);
  if (Ue(i) && g && g.accountId === e.accountId && g.pathname === T && g.route === m && g.userId === N(e.filteredUser) && g.identifier === r.targetPageIdentifier && g.attributeKeys.some(
    (w) => r.attributeKeys.includes(w) && R(L(u, w))
  ))
    return;
  if (d.length > 0) {
    const w = Re(e.filteredUser), y = Me(r);
    for (const E of d)
      O(e, "missed", `missing_attribute:${E}`, {
        identity_types: Qe(w),
        key_is_identity: w.some((D) => D.toLowerCase() === E.toLowerCase()),
        ...E === y ? { email_reason: fa(e, r, E, i) } : {},
        ...oi(e)
      });
    se(t, e, { ...v, waitingFor: "attribute" });
    return;
  }
  const b = c ?? Ee(i);
  if (b && !xe(e, u, r.targetPageIdentifier)) {
    t.noEmailLoggedPathname !== T && (t.noEmailLoggedPathname = T, O(e, "missed", "no_strict_email", {
      intent_kind: b.replace("intent_", ""),
      has_identity: V(e.filteredUser)
    })), se(t, e, { ...v, intentSeen: b, waitingFor: "attribute" });
    return;
  }
  t.noEmailLoggedPathname = void 0, l && (t.pending = t.pending.filter((w) => w !== l));
  const C = ue(r, i), _ = b ?? (C ? "event" : Pe(i) ? "pathname" : "pageview");
  Tr(
    e,
    e.accountId || "",
    S(n),
    r.targetPageIdentifier,
    u,
    a ?? (b ? "intent" : C ? "event_trigger" : "fired"),
    Ke(_, r, n),
    C && !b,
    b,
    C,
    h,
    b ? t.intentSource : void 0,
    void 0,
    t.lateRefire === !0
  ) && (nt(i) || C) && (t.lastResolvedPageView = {
    accountId: e.accountId,
    pathname: T,
    route: m,
    userId: N(e.filteredUser),
    identifier: r.targetPageIdentifier,
    attributeKeys: Object.keys(u)
  });
}
function Bi(t, e, i = window.location.pathname) {
  t.cartPageViewPathname = S(i), Or(t, e, i);
}
function Or(t, e, i) {
  const n = we(e.accountId);
  if (!n || t.cartPageViewPathname !== S(i) || // The cart entry's own route waits for its add-to-cart click, and another entry's route is a checkout step the
  // shopper reaches after the cart, where a call made for the cart page is rarely used.
  M(e.accountId, i) !== void 0 || !ei(e)) {
    t.cartPageViewPathname = void 0;
    return;
  }
  if (!e.isKitReady()) return;
  if (!e.isPreselectionEnabled()) {
    t.cartPageViewPathname = void 0;
    return;
  }
  const r = e.accountId;
  if (xs(r, n.targetPageIdentifier, re(sr(i)))) {
    t.cartPageViewPathname = void 0;
    return;
  }
  const s = rr(e, n.cartUserAttribute);
  if (!(nr(s) || Cs(r, N(e.filteredUser))) || !V(e.filteredUser)) return;
  const a = or(s);
  if (a !== void 0 && Ks(r, n.targetPageIdentifier, a, N(e.filteredUser)))
    return;
  const { collected: c, missingKeys: l } = fe(e, Ko, n, !1);
  if (l.length > 0 || !xe(e, c, n.targetPageIdentifier)) return;
  t.cartPageViewPathname = void 0;
  const u = pt(e, r, n.targetPageIdentifier, c), d = ve(li(r, n.targetPageIdentifier, n, c));
  mi(r, n.targetPageIdentifier, u) || pi(d?.attributesDigest, u) || mt(
    e,
    r,
    n.targetPageIdentifier,
    c,
    "fired",
    Ke("pageview_cart", n),
    void 0,
    void 0,
    { requireLogin: !1 }
  );
}
function Pa(t, e, i = window.location.pathname) {
  if (ma(t, e), Bo(t, e), t.cartPageViewPathname !== void 0 && Or(t, e, i), t.pending.length === 0)
    return;
  const n = t.pending;
  t.pending = [], n.forEach((r) => {
    const { event: s, pathname: o, storedDiagnostics: a, triggeringUserId: c, triggeredAt: l, waitingFor: u, intentSeen: d } = r, h = ti(e), v = V(e.filteredUser), g = at(l);
    if (h && u === "identity" && v && O(e, "identity_arrived", "pending_identity", {
      ...g,
      on_trigger_path: o === i
    }), o !== i) {
      Sr(e, r, i) ? t.intentWaitMovedWithin = M(e.accountId, i) : $t(e, { waitingFor: u, triggeredAt: l });
      return;
    }
    if (u === "intent" && !d) {
      const m = M(e.accountId, o);
      if (m && ct(e)) {
        !r.awaitingIntentLogged && e.isKitReady() && e.isPreselectionEnabled() && (O(e, "held", "awaiting_intent"), yi(e, m, s), r.awaitingIntentLogged = !0), t.pending.push(r);
        return;
      }
    }
    h && a?.forEach((m) => e.logPlacementDiagnostic(m)), t.scheduledDispatch?.pathname !== o && Er(
      t,
      r.lateRefire === !0,
      () => Ae(t, e, s, o, c, l, d)
    );
  });
}
function Aa() {
  return {
    context: null,
    lifecycle: "idle",
    recreateInFlight: null
  };
}
function ba(t, e) {
  t.context = {
    accountId: e.accountId,
    launcherOptions: { ...e.launcherOptions },
    legacyRoktExtensions: [...e.legacyRoktExtensions]
  };
}
function wa(t) {
  t.lifecycle = "attached";
}
function Ca(t) {
  t.lifecycle !== "idle" && (t.lifecycle = "terminated");
}
function Ta(t) {
  t.lifecycle = "terminated";
}
function Sa(t) {
  t.context = null, t.lifecycle = "idle", t.recreateInFlight = null;
}
function La(t, e, i) {
  if (t.recreateInFlight)
    return t.recreateInFlight;
  if (t.lifecycle !== "terminated" || !t.context || !e)
    return;
  t.lifecycle = "recreating";
  const n = t.context;
  return t.recreateInFlight = i(n).finally(() => {
    t.recreateInFlight = null;
  }), t.recreateInFlight;
}
const zi = "rokt:intent", Xi = "LEAD_CAPTURE_SUBMITTED";
class ka {
  constructor(e) {
    this.handlers = e, this.config = null, this.dispatchedForPageView = !1;
  }
  configure(e) {
    this.config = e, this.dispatchedForPageView = !1, this.detachListeners(), this.isIdentityCaptureBridgeEnabled(this.config) && (this.leadCaptureSubmittedListener = (i) => {
      const n = this.parseLeadCaptureSubmittedPayload(i);
      n && this.handlers.onLeadCaptureSubmitted(n);
    }, window.addEventListener(Xi, this.leadCaptureSubmittedListener)), this.isExitIntentBridgeEnabled(this.config) && (this.exitIntentListener = (i) => this.handleExitIntentEvent(i), window.addEventListener(zi, this.exitIntentListener));
  }
  resetPageViewState() {
    this.dispatchedForPageView = !1;
  }
  dispose() {
    this.detachListeners(), this.config = null, this.dispatchedForPageView = !1;
  }
  detachListeners() {
    this.exitIntentListener && (window.removeEventListener(zi, this.exitIntentListener), this.exitIntentListener = void 0), this.leadCaptureSubmittedListener && (window.removeEventListener(Xi, this.leadCaptureSubmittedListener), this.leadCaptureSubmittedListener = void 0);
  }
  isExitIntentBridgeEnabled(e) {
    return !!(e && e.enabled !== !1);
  }
  isIdentityCaptureBridgeEnabled(e) {
    if (!this.isExitIntentBridgeEnabled(e))
      return !1;
    const i = e ? e.identityCapture : void 0;
    return I(i) ? i.enabled === !0 : !1;
  }
  allowCustomUserAttributes(e) {
    const i = e ? e.identityCapture : void 0;
    return I(i) ? i.allowCustomUserAttributes === !0 : !1;
  }
  getAllowedUserAttributeKeys(e) {
    const i = e ? e.identityCapture : void 0;
    if (!I(i))
      return /* @__PURE__ */ new Set();
    const n = i.allowedUserAttributeKeys;
    if (!Array.isArray(n))
      return /* @__PURE__ */ new Set();
    const r = n.filter((s) => f(s)).map((s) => s.trim()).filter((s) => s.length > 0);
    return new Set(r);
  }
  extractExitIntentReason(e) {
    return e instanceof CustomEvent && e.detail && f(e.detail.reason) ? e.detail.reason : "unknown";
  }
  handleExitIntentEvent(e) {
    const i = this.extractExitIntentReason(e);
    if (this.dispatchedForPageView || !this.handlers.isKitReady() || !(i === "mouse-exit-top" || i === "scroll-up-fast" || i === "idle" || i === "leave-link"))
      return;
    this.dispatchedForPageView = !0;
    const r = this.config && I(this.config.attributes) ? this.config.attributes : {};
    this.handlers.onExitIntent(
      i,
      r
    ) || (this.dispatchedForPageView = !1);
  }
  parseLeadCaptureSubmittedPayload(e) {
    if (!(e instanceof CustomEvent) || !I(e.detail))
      return null;
    const i = e.detail;
    if (!I(i.body))
      return null;
    const n = i.body, r = f(n.email) ? n.email : void 0, s = f(n.mobile_number) ? n.mobile_number : void 0, o = {};
    f(r) && r.length > 0 && (o.email = r), f(s) && s.length > 0 && (o.mobile_number = s);
    const a = {}, c = this.allowCustomUserAttributes(this.config), l = this.getAllowedUserAttributeKeys(this.config);
    this.mergeLeadCaptureUserAttributes(
      a,
      I(n.userAttributes) ? n.userAttributes : null,
      c,
      l
    );
    const u = f(n.rclid) ? n.rclid : void 0;
    u && u.length > 0 && (a.rokt_rclid = u);
    const d = f(n.accountID) ? n.accountID : void 0;
    d && d.length > 0 && (a.rokt_account_id = d);
    const h = f(n.referralCreativeID) ? n.referralCreativeID : void 0;
    return h && h.length > 0 && (a.rokt_referral_creative_id = h), { identities: o, userAttributes: a };
  }
  isSafeLeadCaptureUserAttributeKey(e) {
    return e === "__proto__" || e === "constructor" || e === "prototype" ? !1 : /^[a-zA-Z0-9_.-]+$/.test(e);
  }
  isSupportedLeadCaptureUserAttributeValue(e) {
    return f(e) || typeof e == "number" || typeof e == "boolean" ? !0 : Array.isArray(e) ? e.every((i) => f(i)) : !1;
  }
  mergeLeadCaptureUserAttributes(e, i, n, r) {
    if (i)
      for (const [s, o] of Object.entries(i))
        !n || !r.has(s) || this.isSafeLeadCaptureUserAttributeKey(s) && this.isSupportedLeadCaptureUserAttributeValue(o) && (e[s] = o);
  }
}
const He = ["noTargeting", "noFunctional", "doNotShareOrSell"], Ra = { noTargeting: !1, noFunctional: !1, doNotShareOrSell: !1 }, G = "Rokt", Oa = 7, Ye = 181, Da = "selectPlacements", Na = ["paypalpayerid"], Fa = "Auto Button Click", Ua = "Auto Link Click", qi = "rokt_placement", Ka = /^[a-z0-9-]+(\.[a-z0-9-]+)*$/, Ma = 500, xa = "apps.roktecommerce.com", Va = 0.1, ja = "ThankYouPageJourney", $a = "rokt-launcher", Ha = "rokt-thank-you-element", Ji = "data-rokt-kit", Wa = "userIdentifiedInWorkspace", Qi = 3, Ga = 2, Ya = "page_events", Ba = "page_view_attributes", za = "mparticle_session_id", Zi = "mparticle_device_id", bt = "exit-intent", Xa = [
  "3479519924056514560",
  "3484183287406608384",
  "3198447216177237634",
  "3292347205549055462"
], qa = "exit-intent-placement", wt = "exitIntentOrigin", en = 500, _i = {
  UNKNOWN_ERROR: "UNKNOWN_ERROR",
  UNHANDLED_EXCEPTION: "UNHANDLED_EXCEPTION",
  IDENTITY_REQUEST: "IDENTITY_REQUEST",
  LOG_DELIVERY_FAILURE: "LOG_DELIVERY_FAILURE"
}, Le = {
  ERROR: "ERROR",
  INFO: "INFO",
  WARNING: "WARNING"
}, Ja = "apps.rokt-api.com", Qa = "/v1/log", Za = "/v1/errors", ec = 10, tc = 200;
function p() {
  return window.mParticle;
}
function tn(t, e) {
  const n = [yt(t), "/wsdk/integrations/launcher.js"].join("");
  return !e || e.length === 0 ? n : n + "?extensions=" + e.join(",");
}
function nn(t) {
  return [yt(t), "/rokt-elements/rokt-element-thank-you.js"].join("");
}
function yt(t) {
  const e = t !== void 0 ? t : Ja;
  return e.includes("://") ? e.replace(/\/+$/, "") : ["https://", e].join("");
}
function Dr(t, e, i) {
  if (t)
    return t.startsWith("http://") || t.startsWith("https://") ? t : "https://" + t;
  const r = e?.includes("://") && !/^https?:\/\//i.test(e) ? void 0 : e;
  return yt(r) + i;
}
function rn(t, e, i) {
  const n = document.getElementById(t);
  if (n)
    return n.hasAttribute(Ji) ? null : (i?.onLoad && n.addEventListener("load", i.onLoad, { once: !0 }), i?.onError && n.addEventListener("error", i.onError, { once: !0 }), n);
  const r = document.head || document.body, s = document.createElement("script");
  return s.id = t, s.setAttribute(Ji, ""), s.type = "text/javascript", s.src = e, s.async = !0, s.crossOrigin = "anonymous", s.fetchPriority = "high", i?.onLoad && (s.onload = i.onLoad), i?.onError && (s.onerror = i.onError), r.appendChild(s), null;
}
function sn(t) {
  try {
    return new URL(t, window.location.href);
  } catch {
    return null;
  }
}
function on(t) {
  if (!t)
    return "origin=unparseable extensions=";
  const e = (t.searchParams.get("extensions") ?? "").slice(0, tc);
  return `origin=${t.origin} extensions=${e}`;
}
function pe(t) {
  if (!t)
    return [];
  const e = yn(t);
  return e === void 0 ? (console.error("Settings string contains invalid JSON"), []) : e;
}
function an(t) {
  const e = t ? pe(t) : [], i = [], n = [];
  let r = !1;
  for (let s = 0; s < e.length; s++) {
    const o = e[s].value;
    o === "thank-you-journey" ? (r = !0, n.push(ja)) : i.push(o);
  }
  return {
    roktExtensionsQueryParams: i,
    legacyRoktExtensions: n,
    loadThankYouElement: r
  };
}
async function ic(t, e) {
  const i = [];
  if (e)
    for (const n of t)
      i.push(e.use(n));
  return Promise.all(i);
}
function cn(t) {
  if (!t)
    return {};
  const e = {};
  for (let i = 0; i < t.length; i++) {
    const n = t[i];
    e[n.jsmap] = n.value;
  }
  return e;
}
function ln(t) {
  const e = {};
  if (!Array.isArray(t))
    return e;
  for (let i = 0; i < t.length; i++) {
    const n = t[i];
    if (!n || !f(n.value) || !f(n.map))
      continue;
    const r = n.value, s = n.map;
    e[r] || (e[r] = []), e[r].push({
      eventAttributeKey: s,
      conditions: Array.isArray(n.conditions) ? n.conditions : []
    });
  }
  return e;
}
function un(t, e, i) {
  return p().generateHash([t, e, i].join(""));
}
function nc(t) {
  let n = "mParticle_wsdkv_" + p().getVersion() + "_kitv_" + "3.43.2";
  return t && (n += "_" + t), n;
}
function dn(t) {
  return !!(t && Xa.includes(t));
}
function Ht(t) {
  const e = document.createElement("iframe");
  e.style.display = "none", e.setAttribute("sandbox", "allow-scripts allow-same-origin"), e.src = t, e.onload = function() {
    e.onload = null, e.parentNode && e.parentNode.removeChild(e);
  };
  const i = document.body || document.head;
  i && i.appendChild(e);
}
function fn(t, e) {
  const i = re(window.location.origin);
  if (be._allowedOriginHashes.indexOf(i) === -1 || Math.random() >= Va)
    return;
  const r = window.__rokt_li_guid__;
  if (!r || t && t.includes("://") && !/^https:\/\//i.test(t))
    return;
  const s = Bt(window.location.href), o = "version=" + encodeURIComponent(e ?? "") + "&launcherInstanceGuid=" + encodeURIComponent(r) + "&pageUrl=" + encodeURIComponent(s), a = t ? yt(t) : "https://apps.rokt.com";
  Ht(a + "/v1/wsdk-init/index.html?" + o), Ht(
    "https://" + xa + "/v1/wsdk-init/index.html?" + o + "&isControl=true"
  );
}
function rc() {
  return typeof window < "u" && !!window.location?.search?.toLowerCase().includes("mp_enable_logging=true");
}
function sc() {
  if (typeof window > "u")
    return;
  const t = window.location?.href;
  return t ? Bt(t) : void 0;
}
function oc() {
  return typeof window < "u" ? window.navigator?.userAgent : void 0;
}
class Nr {
  constructor() {
    this._logCount = {};
  }
  incrementAndCheck(e) {
    const n = (this._logCount[e] || 0) + 1;
    return this._logCount[e] = n, n > ec;
  }
}
class ke {
  constructor(e, i, n, r, s) {
    this._reporter = "mp-wsdk";
    const o = e.isLoggingEnabled;
    this._integrationName = i || "", this._launcherInstanceGuid = n, this._accountId = r || null, this._rateLimiter = s || new Nr(), this._isEnabled = rc() || o;
  }
  send(e, i, n, r, s, o) {
    if (!(!this._isEnabled || this._rateLimiter.incrementAndCheck(i)))
      try {
        const a = {
          additionalInformation: {
            message: n,
            version: this._integrationName
          },
          severity: i,
          code: r || _i.UNKNOWN_ERROR,
          url: sc(),
          deviceInfo: oc(),
          stackTrace: s,
          reporter: this._reporter,
          integration: this._integrationName
        }, c = {
          Accept: "text/plain;charset=UTF-8",
          "Content-Type": "application/json",
          "rokt-launcher-version": this._integrationName,
          "rokt-wsdk-version": "joint"
        };
        this._launcherInstanceGuid && (c["rokt-launcher-instance-guid"] = this._launcherInstanceGuid), this._accountId && (c["rokt-account-id"] = this._accountId), fetch(e, {
          method: "POST",
          headers: c,
          body: JSON.stringify(a)
        }).then((l) => {
          if (!l.ok) {
            const u = new Error("HTTP " + l.status + " from log endpoint");
            throw u.statusCode = l.status, u;
          }
        }).catch((l) => {
          console.error("ReportingTransport: Failed to send log", l), o && o(l);
        });
      } catch (a) {
        console.error("ReportingTransport: Failed to send log", a), o && o(a);
      }
  }
}
class gn {
  constructor(e, i, n, r, s) {
    this._transport = new ke(e, i, n, r, s), this._errorUrl = Dr(e?.errorUrl, e?.integrationDomain, Za);
  }
  report(e) {
    if (!e) return;
    const i = e.severity || Le.ERROR;
    this._transport.send(this._errorUrl, i, e.message, e.code, e.stackTrace);
  }
}
class hn {
  constructor(e, i, n, r, s, o) {
    this._intentObserveLines = 0, this._transport = new ke(e, n, r, s, o), this._placementDiagnosticTransport = new ke(
      e,
      n,
      r,
      s
    ), this._preselectOutcomeTransport = new ke(e, n, r, s), this._loggingUrl = Dr(e?.loggingUrl, e?.integrationDomain, Qa), this._errorReportingService = i;
  }
  log(e) {
    e && this._send(this._transport, e);
  }
  logPlacementDiagnostic(e) {
    if (!e) return;
    if (e.code === "PRESELECT_SKIPPED" && e.message.includes("[reason=intent_observed]")) {
      if (this._intentObserveLines >= 4) return;
      this._intentObserveLines++;
    }
    const i = e.code === "PRESELECT_FIRED" || e.code === "PRESELECT_ARRIVED";
    this._send(i ? this._preselectOutcomeTransport : this._placementDiagnosticTransport, e);
  }
  _send(e, i) {
    e.send(
      this._loggingUrl,
      Le.INFO,
      i.message,
      i.code,
      void 0,
      (n) => {
        if (this._errorReportingService) {
          const r = typeof n.statusCode == "number";
          this._errorReportingService.report({
            message: "LoggingService: Failed to send log: " + n.message,
            code: _i.LOG_DELIVERY_FAILURE,
            severity: r ? Le.ERROR : Le.WARNING
          });
        }
      }
    );
  }
}
function ac(t, e) {
  const i = Be(window.location.href), n = t.EventAttributes?.title, r = f(n) ? n : void 0, s = An(t.EventAttributes, e) ? r : r || document.title, o = qr(), a = t.ActiveTimeOnSite;
  return {
    pageUrl: i,
    sourceMessageId: t.SourceMessageId,
    timestamp: t.Timestamp,
    ...s ? { pageTitle: s } : {},
    ...o !== void 0 ? { canonicalUrl: o } : {},
    ...Number.isFinite(a) ? { activeTimeOnSite: a } : {}
  };
}
const ee = class ee {
  constructor() {
    this.name = G, this.id = Ye, this.moduleId = Ye, this.isInitialized = !1, this.launcher = null, this.filters = {}, this.userAttributes = {}, this._perCallMappedNames = /* @__PURE__ */ new Set(), this.userIdentifiedInWorkspace = !1, this.testHelpers = null, this.placementEventMappingLookup = {}, this.placementEventAttributeMappingLookup = {}, this.integrationName = null, this.errorReportingService = null, this.loggingService = null, this._thankYouElementOnLoadCallback = null, this._isThankYouElementLoaded = !1, this._workspaceSearchInFlightPromise = null, this._launcherAttachState = Aa(), this._exitIntentConfig = null, this._exitIntentWatcher = new ka({
      isKitReady: () => this.isKitReady(),
      onExitIntent: (e, i) => this.handleExitIntent(e, i),
      onLeadCaptureSubmitted: (e) => this.applyIdentityCapturePayload(e.identities, e.userAttributes)
    }), this._exitIntentEnabledForAccount = !1, this._pendingInitWarnings = [], this._consentPrivacyWarnings = /* @__PURE__ */ new Set(), this._consentMappings = [], this._effectivePrivacyFlags = null, this._privacyControlLauncher = null, this._privacyControlUnsent = !1, this._isRefreshingConsentPrivacy = !1, this._hasDerivedPrivacyFlags = !1, this._isLauncherCreatedRestricted = !1, this._launcherBeforeCreation = null, this.accountId = null, this._preselectState = la(), this._identityCallCount = 0, this._lastNonModifyCallCount = 0, this._isModifyIdentityCallInProgress = !1;
  }
  // ---- Private helpers ----
  getEventAttributeValue(e, i) {
    const n = e && e.EventAttributes;
    if (!n)
      return null;
    const r = L(n, i);
    return r === void 0 ? null : r;
  }
  doesEventAttributeConditionMatch(e, i) {
    if (!e || !f(e.operator))
      return !1;
    const n = e.operator.toLowerCase(), r = e.attributeValue;
    return n === "exists" ? i !== null : i == null ? !1 : n === "equals" ? String(i) === String(r) : n === "contains" ? String(i).indexOf(String(r)) !== -1 : !1;
  }
  doesEventMatchRule(e, i) {
    if (!i || !f(i.eventAttributeKey))
      return !1;
    const n = i.conditions;
    if (!Array.isArray(n))
      return !1;
    const r = this.getEventAttributeValue(e, i.eventAttributeKey);
    if (n.length === 0)
      return r !== null;
    for (let s = 0; s < n.length; s++)
      if (!this.doesEventAttributeConditionMatch(n[s], r))
        return !1;
    return !0;
  }
  applyPlacementEventAttributeMapping(e) {
    const i = Object.keys(this.placementEventAttributeMappingLookup);
    for (let n = 0; n < i.length; n++) {
      const r = i[n], s = this.placementEventAttributeMappingLookup[r];
      if (R(s))
        continue;
      let o = !0;
      for (let a = 0; a < s.length; a++)
        if (!this.doesEventMatchRule(e, s[a])) {
          o = !1;
          break;
        }
      o && p().Rokt.setLocalSessionAttribute?.(r, !0);
    }
  }
  capturePageView(e, i) {
    let n;
    try {
      n = Bt(window.location.href);
      const r = Oi(), s = ac(e, i);
      r.push(s);
      const o = Math.min(r.length, In), a = Yr(r);
      if (a === 0) {
        const c = Ct() ? "quota" : "ls_unavailable";
        this.loggingService?.log({
          message: `Rokt Kit: Failed to persist page view for ${n} [reason: ${c}]`,
          code: "PAGE_VIEW_CAPTURE_FAILED"
        });
      } else a < o && this.loggingService?.log({
        message: `Rokt Kit: Page view storage reduced from ${o} to ${a} record(s) under quota pressure [reason: quota_eviction]`,
        code: "PAGE_VIEW_QUOTA_EVICTION"
      });
    } catch (r) {
      const s = Ct() ? "exception" : "ls_unavailable", o = r instanceof Error ? r.message : String(r);
      this.loggingService?.log({
        message: `Rokt Kit: Failed to capture page view for ${n}: ${o} [reason: ${s}]`,
        code: "PAGE_VIEW_CAPTURE_FAILED"
      });
    }
  }
  isPreselectionEnabled() {
    return this.launcher?.enablePreselection === !0;
  }
  // The entry a target page's own call goes to, matched on the call's own attributes as well as its identifier.
  findCacheConfigEntry(e, i) {
    if (this.isPreselectionEnabled())
      return ri(this.accountId, e, i);
  }
  // The entry a speculative call was fired for, by the targetPageIdentifier its fire keys its records under.
  findFiredEntry(e) {
    if (this.isPreselectionEnabled())
      return Ze(this.accountId, e);
  }
  // What the speculative call for the entry keyed entryKey fills in over these attributes, the ones it was fired with.
  // An identity the call carries already holds its key, so a default never stands in for it.
  buildPreselectAttributeDefaults(e, i) {
    const n = this.findFiredEntry(e);
    if (!n)
      return;
    const r = ut(this.buildPreselectHost(), n, i), s = this.filters || {};
    if (!s.filterUserAttributes)
      return r;
    const o = s.userAttributeFilters || [];
    return s.filterUserAttributes(r, o);
  }
  buildPreselectHost() {
    return {
      accountId: this.accountId,
      filteredUser: this.filters.filteredUser,
      userAttributes: this.userAttributes,
      isKitReady: () => this.isKitReady(),
      isPreselectionEnabled: () => this.isPreselectionEnabled(),
      getPreselectVariant: () => this.launcher?.preselectVariant,
      getEventAttributeValue: (e, i) => this.getEventAttributeValue(e, i),
      logPlacementDiagnostic: (e) => this.loggingService?.logPlacementDiagnostic(e),
      log: (e) => this.loggingService?.log(e),
      selectPlacements: (e) => this.selectPlacements(e),
      isPreselectionPrivacyAllowed: () => this.isPreselectionPrivacyAllowedNow(),
      getCurrentUser: () => p().Identity?.getCurrentUser?.(),
      getCurrentHost: () => this.buildPreselectHost(),
      isTargetingDisabled: () => this.isTargetingDisabledNow(),
      getUserIdentities: () => this.returnUserIdentities(this.filters.filteredUser),
      getOutgoingAttributes: (e, i) => this.getOutgoingPreselectAttributes(e, i),
      filterAttributes: (e) => this.filterPreselectAttributes(e),
      getPreselectFills: (e, i) => this.buildPreselectAttributeDefaults(i, e),
      mappedEmailSha256Key: this._mappedEmailSha256Key,
      perCallMappedNames: this._perCallMappedNames,
      isForwardingAllowed: () => this.isForwardingAllowed(),
      isCheckoutIntentActive: () => this.isCheckoutIntentActive(),
      isLinkIntentWithheld: () => this.isLinkIntentWithheld(),
      isEmailIdentityFiltered: () => this.isEmailIdentityFiltered()
    };
  }
  flushPendingPreselectDispatches() {
    Pa(this._preselectState, this.buildPreselectHost());
  }
  isLauncherReadyToAttach() {
    return !!window.Rokt && W(window.Rokt.createLauncher);
  }
  /**
   * Returns the user identities from the filtered user, if any.
   */
  returnUserIdentities(e) {
    if (!e || !e.getUserIdentities)
      return {};
    const i = e.getUserIdentities().userIdentities;
    return this.replaceOtherIdentityWithEmailsha256(i);
  }
  returnLocalSessionAttributes() {
    return !p().Rokt || typeof p().Rokt.getLocalSessionAttributes != "function" ? {} : p().Rokt.getLocalSessionAttributes();
  }
  replaceOtherIdentityWithEmailsha256(e) {
    const i = { ...e || {} }, n = this._mappedEmailSha256Key;
    return n && e[n] && (i[ee.EMAIL_SHA256_KEY] = e[n]), n && delete i[n], i;
  }
  logSelectPlacementsEvent(e) {
    if (!window.mParticle || typeof p().logEvent != "function" || !I(e))
      return;
    const i = p().EventType.Other, n = {}, r = Object.keys(e);
    for (let s = 0; s < r.length; s++)
      Na.indexOf(r[s].toLowerCase()) === -1 && (n[r[s]] = e[r[s]]);
    p().logEvent(Da, i, n);
  }
  setRoktSessionId(e) {
    if (!(!e || typeof e != "string"))
      try {
        const i = p().getInstance();
        i && W(i.setIntegrationAttribute) && i.setIntegrationAttribute(Ye, {
          roktSessionId: e
        });
      } catch {
      }
  }
  readMpSessionId() {
    const e = p()?.sessionManager, i = e?.getSessionId ?? e?.getSession;
    if (W(i))
      return i.call(e) || void 0;
  }
  readMpDeviceId() {
    if (!this.isDeviceIdDisabled())
      return p()?.getDeviceId?.() || void 0;
  }
  attachLauncher(e, i, n = []) {
    ba(this._launcherAttachState, {
      accountId: e,
      launcherOptions: i || {},
      legacyRoktExtensions: n
    });
    const r = {
      accountId: e,
      ...i || {}
    };
    this.applyPrivacyFlagsToOptions(r, this._effectivePrivacyFlags || Ra), this._isLauncherCreatedRestricted = this._effectivePrivacyFlags !== null, this._launcherBeforeCreation = this.launcher;
    let s;
    return this.isPartnerInLocalLauncherTestGroup() ? s = Promise.resolve(window.Rokt.createLocalLauncher(r)) : s = window.Rokt.createLauncher(r), s.then(async (o) => {
      await ic([...n], o), this.initRoktLauncher(o);
    }).catch((o) => {
      const a = this._launcherAttachState.lifecycle === "attached";
      if (Ta(this._launcherAttachState), !a) {
        const c = o instanceof Error ? o.message : String(o);
        this.loggingService?.log({
          message: `Rokt Kit: Failed to attach Rokt launcher: ${c}`,
          code: "LAUNCHER_ATTACH_FAILED"
        });
      }
      console.error("Error creating Rokt launcher:", o);
    });
  }
  recreateLauncherIfTerminated() {
    return La(
      this._launcherAttachState,
      this.isLauncherReadyToAttach(),
      (e) => this.attachLauncher(e.accountId, e.launcherOptions, e.legacyRoktExtensions)
    );
  }
  initRoktLauncher(e) {
    window.Rokt && (window.Rokt.currentLauncher = e), this.launcher = e, this.refreshConsentPrivacy(), wa(this._launcherAttachState);
    const i = p().Rokt?.filters;
    i ? (!this.isInitialized && this.filters.filteredUser && (i.filteredUser = this.filters.filteredUser), this.filters = i, i.filteredUser ? this._workspaceSearchInFlightPromise = this.search(i.filteredUser) : console.warn("Rokt Kit: No filtered user has been set.")) : console.warn("Rokt Kit: No filters have been set."), this.isInitialized = !0, fn(this.domain, this.integrationName), p().Rokt.attachKit(this), this.pushExitIntentExtensionConfig(), this.flushPendingPreselectDispatches();
  }
  // Leaving the hook unset is what keeps History unpatched for workspaces that never
  // preselect. The core SDK reads onCheckoutIntent when it has a signal, so an account without
  // pre-selection entries never hears one.
  armPreselectPathnameTrigger() {
    At(window.location.pathname), this.onRouteChange = Ge(this.accountId) ? () => {
      this.refreshConsentPrivacy(), this.evaluatePreselectPathname();
    } : void 0, this.armPreselectEmailInputListener(), this.onCheckoutIntent = Ge(this.accountId) ? (e) => {
      try {
        this.refreshConsentPrivacy(), zo(this._preselectState, this.buildPreselectHost(), e);
      } catch {
        return;
      }
    } : void 0, this.checkoutIntentSelectors = ta(this.accountId), this.onPaymentPick = Ge(this.accountId) ? (e) => {
      try {
        this.refreshConsentPrivacy(), Qo(this._preselectState, this.buildPreselectHost(), e);
      } catch {
        return;
      }
    } : void 0;
  }
  // A guest often types their email after the trigger page view has queued for want of one, so a
  // committed email input retries the queue. Only accounts with an entry that reads the form listen.
  armPreselectEmailInputListener() {
    this._preselectEmailInputListener && (document.removeEventListener("input", this._preselectEmailInputListener, !0), document.removeEventListener("change", this._preselectEmailInputListener, !0), document.removeEventListener("blur", this._preselectEmailInputListener, !0), this._preselectEmailInputListener = void 0), ho(this.accountId) && (this._preselectEmailInputListener = (e) => {
      this.refreshConsentPrivacy(), Ot(e), e.type === "change" && this._preselectState.pending.length > 0 && ga(this._preselectState, this.buildPreselectHost(), e) && this.flushPendingPreselectDispatches();
    }, document.addEventListener("input", this._preselectEmailInputListener, !0), document.addEventListener("change", this._preselectEmailInputListener, !0), document.addEventListener("blur", this._preselectEmailInputListener, !0));
  }
  // A core released without the check reads false, so its page views are judged by their marker alone.
  isAutoLogPageViewOn() {
    const e = p().Rokt;
    try {
      return W(e?.isAutoLogPageViewEnabled) && e.isAutoLogPageViewEnabled() === !0;
    } catch {
      return !1;
    }
  }
  // True while the core SDK says the confirm click can be waited for: auto button tracking is on, no
  // opt-out or privacy option suppresses it, and the browser supports the detector. A core released
  // without the check reads false, so its entries keep dispatchDelayMs.
  isCheckoutIntentActive() {
    const e = p().Rokt;
    try {
      return W(e?.isCheckoutIntentLive) && e.isCheckoutIntentLive() === !0;
    } catch {
      return !1;
    }
  }
  // True when the core SDK gives link clicks no checkout intent because this connection does not receive Auto Link
  // Click events. A core released without the check reads false, and turns intent off entirely in that case.
  isLinkIntentWithheld() {
    const e = p().Rokt;
    try {
      return W(e?.areAutoLinkClicksForwarded) && e.areAutoLinkClicksForwarded() === !1;
    } catch {
      return !1;
    }
  }
  // Core gates every kit callback on opt-out and consent, but a DOM listener is called by the browser
  // directly, so it checks both itself.
  isForwardingAllowed() {
    return p().getInstance?.()?._Store?.isEnabled !== !1 && p()._getActiveForwarders().some((i) => i === this);
  }
  // A call carrying a form email can wait on identity search or launcher setup. A skipped one costs only
  // the cached hit, so it goes out only if nothing changed: same user, still allowed, and no partner
  // email has appeared, filtered or not; for a form email that replaced a malformed one, a malformed raw email or the
  // same address doesn't count.
  getFormEmailDropCause(e, i, n) {
    if (!this.isForwardingAllowed()) return "forwarding_disallowed";
    if (this.isTargetingDisabledNow() || !this.isPreselectionPrivacyAllowedNow()) return "privacy_signal";
    if (String(this.filters?.filteredUser?.getMPID?.() ?? "") !== String(i ?? "")) return "user_changed";
    const r = n === void 0 ? void 0 : Ar(n);
    if (di(this.buildPreselectHost(), e, {}, r)) return "partner_email";
  }
  // Whether this connection filters out the Email identity, or the identity mapped to the hashed email.
  isEmailIdentityFiltered() {
    const e = this.userIdentityFilters || [];
    if (e.includes(Oa))
      return !0;
    const i = this._mappedEmailSha256Key, n = p().IdentityType || {}, r = i ? Object.keys(n).find((o) => o.toLowerCase() === i) : void 0, s = r ? n[r] : void 0;
    return typeof s == "number" && e.includes(s);
  }
  evaluatePreselectPathname() {
    const e = window.location.pathname;
    At(e), e !== this._lastPreselectPathname && (this.isTargetingDisabled() || (this._lastPreselectPathname = e, ia(this._preselectState, this.buildPreselectHost(), e), Bi(this._preselectState, this.buildPreselectHost(), e)));
  }
  fetchOptimizely() {
    const e = p()._getActiveForwarders().filter((i) => i.name === "Optimizely");
    try {
      if (e.length > 0 && window.optimizely) {
        const i = window.optimizely.get("state");
        return !i || !i.getActiveExperimentIds ? {} : i.getActiveExperimentIds().reduce((s, o) => (s["rokt.custom.optimizely.experiment." + o + ".variationId"] = i.getVariationMap()[o].id, s), {});
      }
    } catch (i) {
      console.error("Error fetching Optimizely attributes:", i);
    }
    return {};
  }
  isKitReady() {
    return !!(this.isInitialized && this.launcher);
  }
  // What init launcherOptions already restrict today, with noDeviceId implying noTargeting and noFunctional.
  getInitPrivacyFlags() {
    const e = p().Rokt?.launcherOptions || {}, i = this.isDeviceIdDisabled();
    return {
      noTargeting: e.noTargeting === !0 || i,
      noFunctional: e.noFunctional === !0 || i,
      doNotShareOrSell: e.doNotShareOrSell === !0
    };
  }
  // Writes restricting flags into launcher options; an unrestricted flag goes back to its init value.
  applyPrivacyFlagsToOptions(e, i) {
    const n = p().Rokt?.launcherOptions || {};
    for (const r of He)
      i[r] ? e[r] = !0 : Object.prototype.hasOwnProperty.call(n, r) ? e[r] = n[r] : delete e[r];
  }
  // Values match the flag names in any letter case; an unknown value is reported rather than dropped silently.
  parseConsentMappings(e) {
    if (!Array.isArray(e)) return [];
    const i = [];
    for (const n of e) {
      if (!n || !f(n.map) || !f(n.value)) continue;
      const r = n.value.trim().toLowerCase(), s = He.find((a) => a.toLowerCase() === r);
      if (!s) {
        this.warnConsentPrivacyOnce(
          `mapping_value:${r}`,
          `Rokt Kit: consent mapping value "${n.value}" is not a privacy flag and is ignored`
        );
        continue;
      }
      const o = n.map.trim().toLowerCase();
      o.length > 0 && i.push({ map: o, value: s });
    }
    return i;
  }
  // Replaces only consent's contribution in core; never feeds combined flags back as init or page flags.
  // The effective flags are init launcherOptions OR core's flags (init, page and consent-derived). While they
  // restrict no more than init launcherOptions do, nothing here acts, so integrations without a mapping or a
  // page opt-out keep today's launcher options, storage and attributes.
  refreshConsentPrivacy(e = !1) {
    if (!this._isRefreshingConsentPrivacy) {
      this._isRefreshingConsentPrivacy = !0;
      try {
        this.applyConsentPrivacy(e);
      } finally {
        this._isRefreshingConsentPrivacy = !1;
      }
    }
  }
  applyConsentPrivacy(e) {
    const i = p().getInstance?.()?._CookieConsentManager, n = p().Identity?.getCurrentUser?.() || null, r = { noTargeting: !1, noFunctional: !1, doNotShareOrSell: !1 };
    if (this._consentMappings.length || this._hasDerivedPrivacyFlags) {
      const g = n?.getConsentState?.()?.getGDPRConsentState?.() || {};
      for (const m of this._consentMappings)
        Object.prototype.hasOwnProperty.call(g, m.map) && g[m.map]?.Consented === !1 && (r[m.value] = !0);
      i?.replaceDerivedFlags?.(r), this._hasDerivedPrivacyFlags = this._consentMappings.length > 0;
    }
    const s = this.getInitPrivacyFlags(), o = {
      noTargeting: s.noTargeting || r.noTargeting || i?.getNoTargeting?.() === !0,
      noFunctional: s.noFunctional || r.noFunctional || i?.getNoFunctional?.() === !0,
      doNotShareOrSell: s.doNotShareOrSell || r.doNotShareOrSell || i?.getDoNotShareOrSell?.() === !0
    }, a = He.some((g) => o[g] !== s[g]), c = this._effectivePrivacyFlags || s, l = !!this.launcher && this.launcher !== this._launcherBeforeCreation, u = this._isLauncherCreatedRestricted && l && this._privacyControlLauncher !== this.launcher;
    if (!a && !this._effectivePrivacyFlags && !u && !this._privacyControlUnsent || (this._effectivePrivacyFlags = a ? o : null, e)) return;
    c.noFunctional !== o.noFunctional && ki(o.noFunctional), (o.noFunctional || o.noTargeting) && !(c.noFunctional || c.noTargeting) && Ri(), this.isPageHistoryAllowed() || (je(), $e()), c.noTargeting !== o.noTargeting && this._exitIntentEnabledForAccount && (this.configureExitIntentBridge(this.getEffectiveExitIntentConfig(this.accountId)), this.launcher && this.pushExitIntentExtensionConfig());
    const d = n?.getMPID?.() ?? null;
    if (n && (c.noTargeting !== o.noTargeting || o.noTargeting !== s.noTargeting && this._noTargetingSyncedMpid !== d)) {
      this._noTargetingSyncedMpid = d;
      try {
        i?.syncNoTargetingAttribute?.(n);
      } catch (g) {
        this.warnConsentPrivacyOnce(
          "no_targeting_sync",
          `Rokt Kit: $NoTargeting sync failed: ${g instanceof Error ? g.message : String(g)}`
        );
      }
    }
    const h = this._launcherAttachState.context;
    h && this.applyPrivacyFlagsToOptions(h.launcherOptions, o);
    const v = He.some((g) => c[g] !== o[g]);
    this.launcher && (v || this._privacyControlLauncher !== this.launcher) && this.sendPrivacyControl(this.launcher, o, l);
  }
  // A launcher marked as sent is never sent the same flags again, so it is marked only once the call is made,
  // and unmarked if the call fails, so the next refresh retries it.
  sendPrivacyControl(e, i, n) {
    if (n && (this._isLauncherCreatedRestricted = !1), !W(e.setPrivacyControl)) {
      this._privacyControlLauncher = e, this._consentMappings.length && this.warnConsentPrivacyOnce(
        "launcher_setter",
        "Rokt Kit: consent mapping is configured but the launcher cannot apply privacy changes after it loads"
      );
      return;
    }
    const r = (s) => {
      this._privacyControlLauncher === e && (this._privacyControlLauncher = null, this._privacyControlUnsent = !0), this.warnConsentPrivacyOnce(
        "launcher_setter_failed",
        `Rokt Kit: setPrivacyControl failed: ${s instanceof Error ? s.message : String(s)}`
      );
    };
    try {
      const s = e.setPrivacyControl(i);
      this._privacyControlLauncher = e, this._privacyControlUnsent = !1, Promise.resolve(s).catch(r);
    } catch (s) {
      r(s);
    }
  }
  // When the partner has opted out of targeting (noTargeting launcher option),
  // the kit must not collect behavioral targeting signals such as page views.
  isTargetingDisabled() {
    return this._effectivePrivacyFlags?.noTargeting === !0 || p().Rokt?.launcherOptions?.noTargeting === !0 || this.isDeviceIdDisabled();
  }
  // Core's normalizeRoktLauncherOptions turns noDeviceId or noDeviceID into noDeviceId, noFunctional and
  // noTargeting, but an older core passes either spelling through as written, so the kit applies the same rule.
  isDeviceIdDisabled() {
    const e = p()?.Rokt?.launcherOptions;
    return e?.noDeviceId === !0 || e?.noDeviceID === !0;
  }
  isPreselectionPrivacyAllowed() {
    return this._effectivePrivacyFlags?.doNotShareOrSell !== !0 && p().Rokt?.launcherOptions?.doNotShareOrSell !== !0 && navigator.globalPrivacyControl !== !0;
  }
  // Preselection reads the form and writes storage from browser callbacks and timers, outside any placement
  // dispatch, so its gates apply a consent change made since the last refresh before answering.
  isTargetingDisabledNow() {
    return this.refreshConsentPrivacy(), this.isTargetingDisabled();
  }
  isPreselectionPrivacyAllowedNow() {
    return this.refreshConsentPrivacy(), this.isPreselectionPrivacyAllowed();
  }
  isPageHistoryAllowed() {
    return !this.isTargetingDisabled() && this.isPreselectionPrivacyAllowed();
  }
  isPartnerInLocalLauncherTestGroup() {
    return !!(p().config && p().config.isLocalLauncherEnabled && this.isAssignedToSampleGroup());
  }
  isAssignedToSampleGroup() {
    return Math.random() > 0.5;
  }
  getEffectiveExitIntentConfig(e) {
    return dn(e) ? {
      identifier: qa,
      signals: {
        mouseExitTop: !0,
        scrollUpFast: !0,
        idle: !0
      }
    } : null;
  }
  applyExitIntentExtensionOverride(e, i) {
    return e ? i.includes(bt) ? i : [...i, bt] : i;
  }
  extractExitIntentIdentifier(e) {
    return e ? f(e.identifier) && e.identifier.length > 0 ? e.identifier : f(e.placementIdentifier) && e.placementIdentifier.length > 0 ? e.placementIdentifier : null : null;
  }
  applyIdentityCapturePayload(e, i) {
    const n = {}, r = e.email;
    f(r) && r.length > 0 && (n.email = r);
    const s = e.mobile_number;
    f(s) && s.length > 0 && (n.mobile_number = s);
    const o = p().Identity?.modify;
    if (W(o) && Object.keys(n).length > 0)
      try {
        o({ userIdentities: n });
      } catch (c) {
        this.loggingService?.log({
          message: "Rokt Kit: identity capture modify failed",
          code: "EXIT_INTENT_IDENTITY_MODIFY_FAILED",
          additional_info: c instanceof Error ? { errorName: c.name, errorMessage: c.message } : void 0
        });
      }
    const a = p().Identity?.getCurrentUser?.();
    for (const [c, l] of Object.entries(i))
      if (a?.setUserAttribute)
        try {
          a.setUserAttribute(c, l);
        } catch (u) {
          this.loggingService?.log({
            message: "Rokt Kit: identity capture user attribute update failed",
            code: "EXIT_INTENT_IDENTITY_SET_ATTRIBUTE_FAILED",
            additional_info: u instanceof Error ? { errorName: u.name, errorMessage: u.message, key: c } : { key: c }
          });
        }
  }
  configureExitIntentBridge(e) {
    this._exitIntentConfig = this.isTargetingDisabled() ? null : e, this._exitIntentWatcher.configure(this._exitIntentConfig);
  }
  handleExitIntent(e, i) {
    if (this.refreshConsentPrivacy(), !this._exitIntentConfig)
      return !1;
    const n = this.extractExitIntentIdentifier(this._exitIntentConfig);
    if (!n)
      return !1;
    try {
      const r = {
        identifier: n,
        attributes: {
          ...i,
          exitIntentReason: e
        }
      };
      r[wt] = !0;
      const s = p().Rokt?.selectPlacements?.(r);
      return Promise.resolve(s).catch(() => {
      }), !0;
    } catch {
      return !1;
    }
  }
  _recordInitWarning(e, i = "EXIT_INTENT_CONFIG_INVALID") {
    if (this.loggingService) {
      this.loggingService.log({ message: e, code: i });
      return;
    }
    this._pendingInitWarnings.push({ message: e, code: i });
  }
  // Each consent privacy problem is reported once per page, so a mapping that cannot apply is visible.
  warnConsentPrivacyOnce(e, i) {
    this._consentPrivacyWarnings.has(e) || (this._consentPrivacyWarnings.add(e), this._recordInitWarning(i, "CONSENT_PRIVACY_WARNING"));
  }
  logAdoptedLauncherScript(e, i) {
    const n = sn(e.src), r = sn(i), s = on(n);
    this.loggingService?.log({
      message: `Rokt Kit: attached to a launcher script already on the page [${s}]`,
      code: "LAUNCHER_SCRIPT_ADOPTED"
    }), n?.href !== r?.href && this.loggingService?.log({
      message: `Rokt Kit: the launcher script on the page differs from the one the kit builds [expected ${on(r)}] [actual ${s}]`,
      code: "LAUNCHER_SCRIPT_SRC_MISMATCH"
    });
  }
  _flushInitWarnings() {
    if (!(!this.loggingService || this._pendingInitWarnings.length === 0)) {
      for (let e = 0; e < this._pendingInitWarnings.length; e += 1)
        this.loggingService.log(this._pendingInitWarnings[e]);
      this._pendingInitWarnings = [];
    }
  }
  pushExitIntentExtensionConfig() {
    !this._exitIntentConfig || !W(window.Rokt?.setExtensionData) || window.Rokt.setExtensionData({
      [bt]: this._exitIntentConfig
    });
  }
  captureTiming(e) {
    window && p() && p().captureTiming && e && p().captureTiming(e);
  }
  // ---- Public methods (mParticle Kit Callbacks) ----
  /**
   * Initializes the Rokt forwarder with settings from the mParticle server.
   */
  init(e, i, n, r, s) {
    const o = pe(e.consentMappingSDK);
    this._consentMappings = this.parseConsentMappings(o), this._consentMappings.length && !W(p().getInstance?.()?._CookieConsentManager?.replaceDerivedFlags) && this.warnConsentPrivacyOnce(
      "core_derived_flags",
      "Rokt Kit: consent mapping is configured but this mParticle SDK version cannot apply it"
    ), this.refreshConsentPrivacy(!0);
    const a = this._effectivePrivacyFlags?.noFunctional === !0 || p().Rokt?.launcherOptions?.noFunctional === !0 || this.isDeviceIdDisabled();
    ki(a), a || this.isTargetingDisabled() ? Ri() : (is(), ss()), this.isPageHistoryAllowed() || (je(), $e());
    const c = e, l = c.accountId;
    this._identityCallCount = 0, this._lastNonModifyCallCount = 0, this._isModifyIdentityCallInProgress = !1, this._exitIntentEnabledForAccount = dn(l);
    const u = this._exitIntentEnabledForAccount ? this.getEffectiveExitIntentConfig(l) : null;
    this._exitIntentEnabledForAccount ? this.configureExitIntentBridge(u) : this.configureExitIntentBridge(null), this.accountId = l || null;
    const d = this.accountId ? uo(this.accountId, c.preselectionConfig) : void 0;
    this._perCallMappedNames = jr(
      pe(c.placementAttributesMapping)
    ), this.userAttributes = this.withoutCarryDeniedAttributes(s), this.armPreselectPathnameTrigger(), this._onboardingExpProvider = c.onboardingExpProvider;
    const h = pe(c.placementEventMapping);
    this.placementEventMappingLookup = cn(h);
    const v = pe(
      c.placementEventAttributeMapping
    );
    this.placementEventAttributeMappingLookup = ln(v), c.hashedEmailUserIdentityType && (this._mappedEmailSha256Key = c.hashedEmailUserIdentityType.toLowerCase()), this._workspaceIdSyncApiKey = f(c.workspaceIdSyncApiKey) ? c.workspaceIdSyncApiKey : void 0;
    const g = p().Rokt?.domain, { roktExtensionsQueryParams: m, legacyRoktExtensions: T, loadThankYouElement: b } = an(
      c.roktExtensions
    ), C = this.applyExitIntentExtensionOverride(
      u,
      m
    ), _ = {
      ...p().Rokt?.launcherOptions || {}
    };
    this._effectivePrivacyFlags && this.applyPrivacyFlagsToOptions(_, this._effectivePrivacyFlags), this.integrationName = nc(_.integrationName), _.integrationName = this.integrationName, this.domain = g;
    const k = {
      loggingUrl: c.loggingUrl,
      errorUrl: c.errorUrl,
      integrationDomain: g,
      isLoggingEnabled: p().config?.isLoggingEnabled === !0
    }, w = new gn(
      k,
      this.integrationName,
      window.__rokt_li_guid__,
      c.accountId
    ), y = new hn(
      k,
      w,
      this.integrationName,
      window.__rokt_li_guid__,
      c.accountId
    );
    if (this.errorReportingService = w, this.loggingService = y, this._flushInitWarnings(), d && y.log({
      message: `Rokt Kit: preselectionConfig setting is invalid [reason=${d}], using the built-in preselection config`,
      code: "PRESELECT_CONFIG_INVALID"
    }), p()._registerErrorReportingService && p()._registerErrorReportingService(w), p()._registerLoggingService && p()._registerLoggingService(y), n)
      return this.testHelpers = {
        generateLauncherScript: tn,
        generateThankYouElementScript: nn,
        extractRoktExtensionConfig: an,
        hashEventMessage: un,
        parseSettingsString: pe,
        generateMappedEventLookup: cn,
        generateMappedEventAttributeLookup: ln,
        sendAdBlockMeasurementSignals: fn,
        createAutoRemovedIframe: Ht,
        djb2: re,
        setAllowedOriginHashes: (E) => {
          ee._allowedOriginHashes = E;
        },
        ReportingTransport: ke,
        ErrorReportingService: gn,
        LoggingService: hn,
        RateLimiter: Nr,
        ErrorCodes: _i,
        WSDKErrorSeverity: Le,
        resetLauncherAttachState: () => Sa(this._launcherAttachState)
      }, this.attachLauncher(l, _), "Successfully initialized: " + G;
    if (b && (p().Rokt.flushOnShoppableAdsReadyMessageQueue?.(this), rn(Ha, nn(g), {
      onLoad: () => {
        this._isThankYouElementLoaded = !0, this._thankYouElementOnLoadCallback && this._thankYouElementOnLoadCallback();
      },
      onError: (E) => {
        console.error("Error loading Rokt Thank You Element script:", E);
      }
    })), this.isLauncherReadyToAttach())
      this.attachLauncher(l, _, T);
    else {
      const E = tn(g, C), D = rn($a, E, {
        onLoad: () => {
          this.isLauncherReadyToAttach() ? (this.refreshConsentPrivacy(), this.attachLauncher(l, _, T)) : console.error("Rokt object is not available after script load.");
        },
        onError: (A) => {
          console.error("Error loading Rokt launcher script:", A);
        }
      });
      D && this.logAdoptedLauncherScript(D, E), this.captureTiming(ee.PERFORMANCE_MARKS.RoktScriptAppended);
    }
    return "Successfully initialized: " + G;
  }
  process(e) {
    if (this.refreshConsentPrivacy(), e.EventDataType === Qi && At(window.location.pathname), !this.isTargetingDisabled()) {
      if (e.EventDataType === Qi) {
        if (this._exitIntentEnabledForAccount && this._exitIntentWatcher.resetPageViewState(), this.isPageHistoryAllowed()) {
          const i = this.isAutoLogPageViewOn();
          zr(this.loggingService, e.EventAttributes, i), this.capturePageView(e, i);
        } else
          je(), $e();
        Ae(this._preselectState, this.buildPreselectHost(), e), Bi(this._preselectState, this.buildPreselectHost());
      }
      tt(e) && Jo(this.buildPreselectHost(), e), na(this.accountId, e.EventName) && aa(this._preselectState, this.buildPreselectHost(), e);
    }
    if (e.EventDataType === Ga && (je(), $e(), ui(this._preselectState), this.accountId && (le(this.accountId), Di(this.accountId), Ui(this.accountId))), !this.isKitReady())
      return "Kit not ready for forwarder: " + G;
    if (W(p().Rokt?.setLocalSessionAttribute) && !tt(e) && (R(this.placementEventAttributeMappingLookup) || this.applyPlacementEventAttributeMapping(e), !R(this.placementEventMappingLookup))) {
      const i = un(e.EventDataType, e.EventCategory, e.EventName ?? "");
      this.placementEventMappingLookup[String(i)] && p().Rokt.setLocalSessionAttribute?.(this.placementEventMappingLookup[String(i)], !0);
    }
    return "Successfully sent to forwarder: " + G;
  }
  setExtensionData(e) {
    if (!this.isKitReady()) {
      console.error("Rokt Kit: Not initialized");
      return;
    }
    window.Rokt.setExtensionData(e);
  }
  isCarryDenied(e) {
    return pn(e) || this._perCallMappedNames.has(Oe(e));
  }
  withoutCarryDeniedAttributes(e) {
    return $r(e, this._perCallMappedNames);
  }
  // Core saves no order or payment key to the profile, except one the kit reads back from there itself: the account's
  // pre-selection cart attribute, a gate only, which no call ever sends on.
  isProfileKeptAttribute(e) {
    return f(e) && Pt(this.accountId, e);
  }
  setUserAttribute(e, i) {
    this.isCarryDenied(e) || (this.userAttributes[e] = i);
    const n = Pt(this.accountId, e);
    return n && this.forgetCartAdd(), (ca(this.accountId, e) || Fe(e, this._mappedEmailSha256Key) || n) && this.flushPendingPreselectDispatches(), "Successfully set user attribute for forwarder: " + G;
  }
  // The page's cart attribute or a logout replaces a remembered add-to-cart click. Under noTargeting, or for an account
  // that never remembers one, nothing is written to the device.
  forgetCartAdd() {
    this.refreshConsentPrivacy(), this.accountId && Ts(this.accountId, !this.isTargetingDisabled() && Lo(this.accountId));
  }
  removeUserAttribute(e) {
    return delete this.userAttributes[e], Pt(this.accountId, e) && this.forgetCartAdd(), "Successfully removed user attribute for forwarder: " + G;
  }
  handleIdentityComplete(e, i) {
    return this.userAttributes = this.withoutCarryDeniedAttributes(e.getAllUserAttributes()), "Successfully called " + i + " for forwarder: " + G;
  }
  onUserIdentified(e) {
    this._isModifyIdentityCallInProgress ? this._isModifyIdentityCallInProgress = !1 : (this._identityCallCount += 1, this._lastNonModifyCallCount = this._identityCallCount), this.refreshConsentPrivacy();
    const i = e;
    this.filters.filteredUser = i, this._workspaceSearchInFlightPromise = this.search(i);
    const n = this.handleIdentityComplete(e, "onUserIdentified");
    return this.flushPendingPreselectDispatches(), n;
  }
  search(e) {
    const i = this._workspaceIdSyncApiKey;
    if (!i)
      return this.userIdentifiedInWorkspace = !1, this._workspaceLastSearchedIdentitiesKey = void 0, Promise.resolve();
    const n = p().Identity?.search;
    if (typeof n != "function")
      return this.userIdentifiedInWorkspace = !1, this._workspaceLastSearchedIdentitiesKey = void 0, Promise.resolve();
    const r = e.getUserIdentities ? e.getUserIdentities().userIdentities : null, s = {};
    if (r)
      for (const c of Object.keys(r)) {
        const l = r[c];
        f(l) && l.length > 0 && (s[c] = l);
      }
    const o = Object.keys(s);
    if (o.length === 0)
      return this.userIdentifiedInWorkspace = !1, this._workspaceLastSearchedIdentitiesKey = void 0, Promise.resolve();
    const a = o.sort().map((c) => `${c}=${s[c]}`).join("&");
    return a === this._workspaceLastSearchedIdentitiesKey ? this._workspaceSearchInFlightPromise || Promise.resolve() : (this.userIdentifiedInWorkspace = !1, this._workspaceLastSearchedIdentitiesKey = a, new Promise((c) => {
      try {
        n(i, s, (l) => {
          l?.httpCode === 200 && (this.userIdentifiedInWorkspace = !0), c();
        });
      } catch (l) {
        console.error("Rokt Kit: Workspace IDSync search failed", l), this._workspaceLastSearchedIdentitiesKey = void 0, c();
      }
    }));
  }
  onLoginComplete(e, i) {
    return this._isModifyIdentityCallInProgress = !1, this._identityCallCount += 1, this._lastNonModifyCallCount = this._identityCallCount, this.handleIdentityComplete(e, "onLoginComplete");
  }
  onLogoutComplete(e, i) {
    return this._isModifyIdentityCallInProgress = !1, this._identityCallCount += 1, this._lastNonModifyCallCount = this._identityCallCount, this.userIdentifiedInWorkspace = !1, this._workspaceSearchInFlightPromise = null, this._workspaceLastSearchedIdentitiesKey = void 0, this.accountId && (le(this.accountId), Di(this.accountId), Ui(this.accountId), this.forgetCartAdd()), this.handleIdentityComplete(e, "onLogoutComplete");
  }
  onModifyComplete(e, i) {
    return this._identityCallCount += 1, this._isModifyIdentityCallInProgress = !0, p()?.Identity?.getCurrentUser?.()?.isLoggedIn?.() === !0 && (this._lastNonModifyCallCount = this._identityCallCount), this.handleIdentityComplete(e, "onModifyComplete");
  }
  /**
   * Selects placements for Rokt Web SDK with merged attributes, filters, and experimentation options.
   *
   * If a Workspace IDSync search is in flight from a recent onUserIdentified
   * call, this method waits up to `WORKSPACE_SEARCH_SELECT_TIMEOUT_MS` for it
   * to settle so the first placement call can include the
   * `userIdentifiedInWorkspace` flag without racing the network response.
   * The timeout protects against a stalled or slow search blocking placement
   * rendering — if it fires, selectPlacements proceeds without the flag.
   *
   * Implementation note: this method stays non-async deliberately. First,
   * the public return type is `RoktSelection | Promise<RoktSelection> |
   * undefined` — a superset of the `RoktSelection | Promise<RoktSelection>`
   * shape declared for `RoktLauncher.selectPlacements` above (line ~70).
   * Marking this `async` would narrow it to `Promise<RoktSelection |
   * undefined>` and silently change the contract for callers that read
   * the result synchronously. Second, `RoktSelection` has an optional
   * `then?` member, so TS treats it as ambiguously promise-like and
   * rejects it as the awaited return of an async function (TS1058) —
   * working around that would require a cast or wrapping every return in
   * `Promise.resolve(...)`. The inner work runs in `_dispatchPlacements`;
   * this wrapper just gates it on the in-flight search via `Promise.race`,
   * and on a post-terminate createLauncher when the SPA needs a new instance.
   */
  selectPlacements(e) {
    this.refreshConsentPrivacy();
    const i = this.currentUserSnapshot(), n = this.recreateLauncherIfTerminated();
    if (n) {
      const r = this._workspaceSearchInFlightPromise, s = r ? Promise.race([
        r,
        new Promise((o) => setTimeout(o, en))
      ]) : Promise.resolve();
      return Promise.all([n, s]).then(
        () => this._dispatchPlacements(e, i)
      );
    }
    if (this._workspaceSearchInFlightPromise) {
      const r = this._workspaceSearchInFlightPromise;
      return Promise.race([
        r,
        new Promise((s) => setTimeout(s, en))
      ]).then(() => this._dispatchPlacements(e, i));
    }
    return this._dispatchPlacements(e);
  }
  // Whether a pre-selection call's identifier is still the value of its entry's targetPageIdentifierAttribute among the
  // attributes the workspace's attribute filter lets the call send. A call for an entry with a fixed
  // targetPageIdentifier always is. The entry is the one the fire named, else the one its identifier keys.
  isPreselectTargetAllowed(e, i) {
    const n = i.identifier, r = f(e) ? e : f(n) ? n : void 0, s = Ze(this.accountId, r);
    if (s?.targetPageIdentifierAttribute === void 0)
      return !0;
    const o = I(i.attributes) ? i.attributes : {};
    return Ie(s, this.filterPreselectAttributes(o)) === n;
  }
  // These attributes less those the workspace's attribute filter keeps off this kit's calls.
  filterPreselectAttributes(e) {
    const i = this.filters || {};
    return i.filterUserAttributes ? i.filterUserAttributes(e, i.userAttributeFilters || []) : e;
  }
  // What a pre-selection call with these attributes would send, mirroring _dispatchPlacements: identities,
  // then the cached user attributes merged in, filtered and overridden for the target page, then the
  // session attributes, so a later source wins as it does on the wire.
  getOutgoingPreselectAttributes(e, i) {
    const n = { ...this.withoutCarryDeniedAttributes(this.userAttributes), ...e }, r = this.filterPreselectAttributes(n), s = this.returnUserIdentities(this.filters?.filteredUser || null), o = Vi(
      this.accountId,
      i ? Ut(r, this.buildPreselectAttributeDefaults(i, e)) : r,
      this.findFiredEntry(i)
    );
    return {
      ...s,
      ...o,
      ...this.returnLocalSessionAttributes()
    };
  }
  isStillCurrentUser(e, i) {
    const n = p().Identity?.getCurrentUser?.();
    return e !== "" && String(this.filters?.filteredUser?.getMPID?.() ?? "") === e && String(n?.getMPID?.() ?? "") === e && (!i || n?.isLoggedIn?.() === !0);
  }
  currentUserSnapshot() {
    const e = p()?.Identity?.getCurrentUser?.();
    return {
      mpid: String(e?.getMPID?.() ?? ""),
      loggedIn: e?.isLoggedIn?.() === !0,
      hasIdentities: Object.values(e?.getUserIdentities?.()?.userIdentities || {}).some(
        (i) => f(i) && i !== ""
      ),
      identityCallCount: this._identityCallCount
    };
  }
  // A modify response carries no login flag, so core can report the user as logged out after a modify while keeping
  // the MPID; exempt the cleared flag only when every identity callback since the snapshot was such a modify. A failed
  // identity call clears the flag without any kit callback, so a modify that left the flag set never takes it.
  hasUserChangedSince(e) {
    const i = p().Identity?.getCurrentUser?.(), n = this._identityCallCount > e.identityCallCount && this._lastNonModifyCallCount <= e.identityCallCount;
    return String(i?.getMPID?.() ?? "") !== e.mpid || e.loggedIn && !n && i?.isLoggedIn?.() !== !0;
  }
  // A call whose user changed while it waited goes out for the new user only when nothing it carries belongs to
  // someone else: its user had no identities and it carries no email, as when an anonymous shopper logs in, or the
  // new user holds every email form it carries, as when core identifies with a passed email that differs from the
  // user's. A logout during the wait drops the call even when the email or MPID survives the logout.
  mayGoOutForNewUser(e, i) {
    const n = p().Identity?.getCurrentUser?.();
    if (e.loggedIn && n?.isLoggedIn?.() !== !0)
      return !1;
    const r = n?.getUserIdentities?.()?.userIdentities || {}, s = this._mappedEmailSha256Key, o = i[ee.EMAIL_SHA256_KEY] || (s ? i[s] : void 0), a = [];
    return i.email && a.push([i.email, r.email]), o && a.push([o, s ? r[s] : void 0]), a.length === 0 ? !e.hasIdentities : a.every(([c, l]) => f(c) && c === l);
  }
  // Reports why a pre-selection call was dropped and undoes the records its fire wrote: a dropped call is not the
  // checkout's pre-selection, so it must not hold off the next fire.
  dropPreselect(e, i, n) {
    this.loggingService?.logPlacementDiagnostic(Qt("missed", i, n)), e?.();
  }
  _dispatchPlacements(e, i) {
    this.refreshConsentPrivacy();
    const n = e ? ha(e) : void 0;
    if (e?.preselect === !0 && !ei(this.buildPreselectHost())) {
      n?.();
      return;
    }
    if (e?.[wt] === !0 && this.isTargetingDisabled())
      return;
    const r = e?.[it], s = e?.[Vt], o = e?.[jt], a = { ...e };
    if (delete a[it], delete a[Vt], delete a[jt], delete a[wt], e = a, e.preselect === !0 && !this.isPreselectTargetAllowed(o, e))
      return this.dropPreselect(n, "no_target_page_identifier", { cause: "filtered" });
    if (s !== void 0) {
      const ie = I(s) ? s : {}, he = ie.requireLogin !== !1;
      if (!this.isStillCurrentUser(String(ie.mpid ?? ""), he))
        return this.dropPreselect(n, he ? "logged_in_dropped" : "user_changed_dropped");
    }
    const c = i !== void 0 && this.hasUserChangedSince(i), l = c && i?.hasIdentities === !0;
    if (i && c && !this.mayGoOutForNewUser(i, I(e.attributes) ? e.attributes : {})) {
      if (e.preselect === !0)
        return this.dropPreselect(n, i.loggedIn ? "logged_in_dropped" : "user_changed_dropped");
      this.loggingService?.log({
        message: "Rokt Kit: Dropped a selectPlacements call whose user changed while it waited",
        code: "SELECT_PLACEMENTS_USER_CHANGED"
      }), n?.();
      return;
    }
    const u = I(r) ? r : void 0, d = u && f(u.key) ? u.key : void 0;
    if (d) {
      const ie = L(e.attributes || {}, d), he = u.replaced === !0 && f(ie) ? ie : void 0, Ci = this.getFormEmailDropCause(d, u.mpid, he);
      if (Ci)
        return this.dropPreselect(n, "form_email_dropped", { cause: Ci });
    }
    const h = e.attributes || {}, v = this.withoutCarryDeniedAttributes(this.userAttributes), g = { ...v, ...h }, m = this.filters || {}, T = m.userAttributeFilters || [], b = m.filteredUser || null, C = b ? b.getMPID() : null;
    let _;
    m ? m.filterUserAttributes ? _ = m.filterUserAttributes(g, T) : _ = g : (console.warn("Rokt Kit: No filters available, using user attributes"), _ = g);
    const k = this.withoutCarryDeniedAttributes(_);
    d && (Object.prototype.hasOwnProperty.call(v, d) ? k[d] = v[d] : delete k[d]), this.userAttributes = k;
    const w = this._onboardingExpProvider === "Optimizely" ? this.fetchOptimizely() : {}, y = this.returnUserIdentities(b), E = this.returnLocalSessionAttributes(), D = this.isPageHistoryAllowed(), A = D ? Br(Oi()) : [], H = D ? Xr() : null, Z = this.readMpSessionId(), z = this.readMpDeviceId(), Q = typeof e.identifier == "string" ? e.identifier : void 0, U = f(o) ? o : Q, x = e.preselect !== !0 && this.isPreselectionEnabled() && Hn(this.accountId) ? this.filterPreselectAttributes(go(v, h)) : {}, ge = e.preselect === !0 ? this.findFiredEntry(U) : this.findCacheConfigEntry(Q, x), Ve = e.preselect === !0 ? this.buildPreselectAttributeDefaults(U, h) : void 0, vi = e.preselect === !0 ? Vi(
      this.accountId,
      Ut(_, Ve),
      ge
    ) : _, X = {
      ...y,
      ...vi,
      ...w,
      ...E,
      ...A.length ? { [Ya]: JSON.stringify(A) } : {},
      ...H ? { [Ba]: H } : {},
      ...!l && this.userIdentifiedInWorkspace ? { [Wa]: !0 } : {},
      ...Z ? { [za]: Z } : {},
      ...z ? { [Zi]: z } : {},
      mpid: C
    };
    this.isDeviceIdDisabled() && delete X[Zi], e.preselect !== !0 && Oo(this.buildPreselectHost(), Q, X, x);
    const _t = vi[Ir];
    if (e.preselect === !0 && f(_t) && (_t.indexOf("intent_") === 0 || _t.indexOf("pageview_cart|") === 0) && !Gn(X, this._mappedEmailSha256Key))
      return this.dropPreselect(n, "no_strict_email", { cause: "lost_before_dispatch" });
    const Ei = bo(
      ge,
      Ve,
      X,
      Q
    ), Ii = wo(ge, Ve, X), Pi = To(
      ge,
      X,
      e.preselect !== !0
    );
    delete X[xi];
    const Ai = tr(Ve, X);
    Ai && (X[xi] = Ai);
    const Fr = {
      ...e,
      attributes: X,
      ...ge ? { cacheMatchKeys: ir(ge) } : {},
      ...Ei ? { cacheIdentityKeys: Ei } : {},
      ...Ii ? { cacheMatchValues: Ii } : {},
      ...Pi ? { cacheMatchTokens: Pi } : {}
    }, vt = this.currentUserSnapshot(), Et = i?.loggedIn && !c && !vt.loggedIn ? { ...vt, loggedIn: !0, identityCallCount: i.identityCallCount } : vt, bi = this.launcher.selectPlacements(Fr), wi = e.preselect === !0, Ur = () => {
      if (!wi) {
        if (this.hasUserChangedSince(Et) && (Et.loggedIn || Et.hasIdentities)) {
          this.loggingService?.log({
            message: "Rokt Kit: Skipped the selectPlacements event because its user changed before the selection resolved",
            code: "SELECT_PLACEMENTS_EVENT_USER_CHANGED"
          });
          return;
        }
        this.logSelectPlacementsEvent(X);
      }
    };
    return Promise.resolve(bi).then((ie) => {
      if (!wi)
        return this.trackPlacementEngagement(ie), ie?.context?.sessionId?.then((he) => this.setRoktSessionId(he));
    }).catch(() => {
    }).finally(Ur), bi;
  }
  // Logs each press of a placement's response buttons, and each close, as an auto button click. The
  // placement's frame keeps its buttons and text from the page, so only the response kind goes out.
  trackPlacementEngagement(e) {
    if (!e || !W(e.on))
      return;
    const i = {}, n = (s, o, a) => {
      const c = i[s] || [];
      c.splice(c.indexOf(o), 1), clearTimeout(o), this.logPlacementEngagement(s, a);
    }, r = (s, o) => {
      try {
        e.on(s)?.subscribe?.((a) => o(String(a?.placement?.id ?? ""), a));
      } catch {
      }
    };
    r("OFFER_ENGAGEMENT", (s) => {
      if (!this.canLogPlacementClick())
        return;
      const o = setTimeout(
        () => n(s, o, "negative"),
        Ma
      );
      (i[s] = i[s] || []).push(o);
    }), r("POSITIVE_ENGAGEMENT", (s) => {
      const o = (i[s] || [])[0];
      o !== void 0 && n(s, o, "positive");
    }), r("PLACEMENT_CLOSED", (s) => {
      (i[s] || []).slice().forEach((o) => n(s, o, "negative")), this.logPlacementEngagement(s, "close");
    }), r("LINK_ENGAGEMENT", (s, o) => {
      const a = o?.body?.domain;
      this.logPlacementLink(
        s,
        typeof a == "string" && a.length <= 253 && Ka.test(a.toLowerCase()) ? a.toLowerCase() : void 0
      );
    });
  }
  // Checked when each click is logged, since the launcher calls back outside core's own gates.
  canLogPlacementClick() {
    return this.isCheckoutIntentActive() && this.isForwardingAllowed() && W(p().logEvent);
  }
  logPlacementEngagement(e, i) {
    this.canLogPlacementClick() && p().logEvent(Fa, p().EventType.Other, {
      is_auto_button_click: !0,
      is_rokt_placement_click: !0,
      element: "button",
      type: "button",
      label_source: qi,
      hostname: window.location.hostname,
      rokt_response: i,
      rokt_placement_id: e
    });
  }
  // A link pressed inside a placement, logged like an auto link click to another site.
  logPlacementLink(e, i) {
    if (!this.canLogPlacementClick())
      return;
    const n = {
      is_auto_link_click: !0,
      is_rokt_placement_click: !0,
      element: "link",
      type: "link",
      label_source: qi,
      hostname: window.location.hostname,
      link_type: "external",
      rokt_placement_id: e
    };
    i && (n.link_domain = i), p().logEvent(Ua, p().EventType.Other, n);
  }
  /**
   * Passes attributes to the Rokt Web SDK for client-side hashing.
   */
  hashAttributes(e) {
    return this.isKitReady() ? this.launcher.hashAttributes(e) : (console.error("Rokt Kit: Not initialized"), null);
  }
  /**
   * Enables optional Integration Launcher extensions before selecting placements.
   *
   * @deprecated This functionality has been internalized and will be removed in a future release.
   */
  use(e) {
    return this.isKitReady() ? !e || !f(e) ? Promise.reject(new Error("Rokt Kit: Invalid extension name")) : this.launcher.use(e) : (console.error("Rokt Kit: Not initialized"), Promise.reject(new Error("Rokt Kit: Not initialized")));
  }
  /**
   * Tears down the Rokt launcher and the placements it rendered.
   *
   * The kit's launcher reference is left in place so isKitReady() stays true.
   * The Web SDK clears its memoized launcher on terminate, so a later
   * createLauncher (SPA navigation) produces a new instance. The next
   * selectPlacements call re-attaches that instance. Nulling the reference
   * here would flip the kit to not-ready with no drain path for queued calls.
   */
  terminate() {
    return this.isKitReady() ? (Ca(this._launcherAttachState), this.launcher.terminate()) : (console.error("Rokt Kit: Not initialized"), Promise.resolve());
  }
  /**
   * Registers a callback to be invoked once rokt-thank-you-element.js becomes available.
   */
  onShoppableAdsReady(e) {
    this._isThankYouElementLoaded ? e() : this._thankYouElementOnLoadCallback = e;
  }
};
ee._allowedOriginHashes = [-553112570, 549508659], ee.PERFORMANCE_MARKS = {
  RoktScriptAppended: "mp:RoktScriptAppended"
}, ee.EMAIL_SHA256_KEY = "emailsha256";
let be = ee;
function cc() {
  return Ye;
}
function lc(t) {
  if (!t) {
    window.console.log("You must pass a config object to register the kit " + G);
    return;
  }
  if (!I(t)) {
    window.console.log("'config' must be an object. You passed in a " + typeof t);
    return;
  }
  I(t.kits) ? t.kits[G] = {
    constructor: be
  } : (t.kits = {}, t.kits[G] = {
    constructor: be
  }), window.console.log("Successfully registered " + G + " to your mParticle configuration");
}
typeof window < "u" && window.mParticle && p().addForwarder && p().addForwarder({
  name: G,
  constructor: be,
  getId: cc
});
export {
  lc as register
};
//# sourceMappingURL=Rokt-Kit.esm.js.map
