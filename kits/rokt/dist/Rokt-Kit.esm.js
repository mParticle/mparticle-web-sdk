const us = [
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
], Gi = ["paymentserviceprovider"], ds = new Set(us), fs = /* @__PURE__ */ new Set([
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
  "total_time_on_site_ms",
  "totalprice"
]);
function ai(t) {
  return fs.has(String(t).toLowerCase());
}
function Ve(t) {
  return String(t).toLowerCase().replace(/[^a-z0-9.]/g, "");
}
function ci(t) {
  const e = Ve(t);
  if (ds.has(e))
    return !0;
  for (let i = 0; i < Gi.length; i++)
    if (e.indexOf(Gi[i]) === 0)
      return !0;
  return !1;
}
function Dn(t) {
  return ci(t) || ai(t);
}
function li(t, e) {
  const i = {}, n = t || {}, r = Object.keys(n);
  for (let s = 0; s < r.length; s++) {
    const o = r[s];
    e(o) || (i[o] = n[o]);
  }
  return i;
}
function Nn(t) {
  return li(t, ai);
}
function gs(t, e) {
  return li(
    t,
    (i) => ci(i) || !!e && e.has(Ve(i))
  );
}
function hs(t) {
  const e = /* @__PURE__ */ new Set();
  if (!Array.isArray(t))
    return e;
  const i = /* @__PURE__ */ new Map();
  for (let n = 0; n < t.length; n++) {
    const r = t[n];
    r && typeof r.map == "string" && typeof r.value == "string" && i.set(r.map, r.value);
  }
  return i.forEach((n, r) => {
    ci(r) && e.add(Ve(n));
  }), e;
}
function ps(t, e) {
  return li(
    t,
    (i) => Dn(i) || e.has(Ve(i))
  );
}
function v(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
function g(t) {
  return typeof t == "string";
}
function j(t) {
  return typeof t == "function";
}
function Fn(t) {
  try {
    return JSON.parse(t.replace(/&quot;/g, '"'));
  } catch {
    return;
  }
}
function T(t) {
  return t == null ? !0 : typeof t == "string" ? t.length === 0 : typeof t == "object" ? Object.keys(t).length === 0 : !1;
}
function L(t, e) {
  return Object.prototype.hasOwnProperty.call(t, e) ? t[e] : void 0;
}
function tt(t) {
  const e = Un(), i = e ? e(t, "full") : t, n = i.indexOf("#"), r = n === -1 ? "" : i.slice(n);
  return (n === -1 ? i : i.slice(0, n)).split("?")[0] + r.split("?")[0];
}
function ui(t) {
  const e = Un();
  return e ? e(t, "report") : t.split(/[?#]/)[0];
}
function Un() {
  const t = window.mParticle;
  return t && typeof t._cleanUrl == "function" ? t._cleanUrl : void 0;
}
function te(t) {
  let e = 5381;
  for (let i = 0; i < t.length; i++)
    e = (e << 5) + e + t.charCodeAt(i), e = e & e;
  return e;
}
const I = "mp-rokt-kit", Yi = "__rokt_ls_probe__";
function Bi() {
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
let Pe = null;
function zi(t) {
  t ? Pe || (Pe = { local: Bi(), session: Bi() }) : Pe = null;
}
function ms() {
  return Pe !== null;
}
const le = () => Pe?.local ?? window.localStorage, x = () => Pe?.session ?? window.sessionStorage;
function xt() {
  try {
    const t = le();
    return t.setItem(Yi, "1"), t.removeItem(Yi), !0;
  } catch {
    return !1;
  }
}
function dt(t, e = le) {
  try {
    const i = e().getItem(t);
    return i === null ? null : JSON.parse(i);
  } catch {
    return null;
  }
}
function Kn(t, e, i = le) {
  try {
    return i().setItem(t, JSON.stringify(e)), !0;
  } catch {
    return !1;
  }
}
function Ht(t, e = le) {
  try {
    e().removeItem(t);
  } catch {
  }
}
function Xi() {
  Ht(I, () => window.localStorage), Ht(I, () => window.sessionStorage);
}
function z(t, e, i = le) {
  const n = dt(t, i);
  return v(n) ? n[e] : void 0;
}
function Z(t, e, i, n = le) {
  const r = dt(t, n), s = v(r) ? { ...r } : {};
  return s[e] = i, Kn(t, s, n);
}
function Mn(t, e, i) {
  Object.keys(e).length === 0 ? Ht(t, i) : Kn(t, e, i);
}
function ue(t, e, i = le) {
  const n = dt(t, i);
  if (!v(n) || !(e in n))
    return;
  const r = { ...n };
  delete r[e], Mn(t, r, i);
}
function be(t, e, i = le) {
  const n = dt(t, i);
  if (!v(n))
    return;
  const r = Object.keys(n).filter((o) => o.startsWith(e));
  if (r.length === 0)
    return;
  const s = { ...n };
  r.forEach((o) => delete s[o]), Mn(t, s, i);
}
const di = "pageViews", it = "utmParams", xn = 25, _s = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"];
function Hn(t) {
  return t.slice(-xn);
}
function qi() {
  const t = z(I, di);
  return Array.isArray(t) ? t.filter(v).map(ys) : [];
}
function ys(t) {
  return {
    ...t,
    ...g(t.pageUrl) ? { pageUrl: tt(t.pageUrl) } : {},
    ...g(t.canonicalUrl) ? { canonicalUrl: tt(t.canonicalUrl) } : {}
  };
}
function vs(t) {
  const e = Hn(t);
  for (let i = 0; i < e.length; i++) {
    const n = e.slice(i);
    if (Z(I, di, n))
      return n.length;
  }
  return 0;
}
function Xe() {
  ue(I, di);
}
function Es(t) {
  const e = Hn(t);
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
function Vn(t, e = !1) {
  return e || !!t && t.is_auto_page_view === !0;
}
function As(t, e, i = !1) {
  if (z(I, it) !== void 0)
    return;
  const n = Vn(e, i), r = new URLSearchParams(window.location.search), s = {};
  for (const a of _s) {
    const c = n ? (e || {})[a] : r.get(a);
    g(c) && c && (s[a] = c);
  }
  if (Object.keys(s).length === 0)
    return;
  const o = Object.keys(s).join(", ");
  if (!Z(I, it, s)) {
    const a = xt() ? "quota" : "ls_unavailable";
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
function Is() {
  const t = z(I, it);
  return v(t) ? t : null;
}
function qe() {
  ue(I, it);
}
function Ps() {
  const e = document.querySelector('link[rel="canonical"]')?.href;
  if (e)
    return tt(e);
}
const bs = 6e4, fi = "activePreselect:";
function ws(t) {
  return v(t) && typeof t.expiresAt == "number" && typeof t.attributesDigest == "number";
}
function Cs(t, e) {
  return `${fi}${t}:${e}`;
}
function we(t) {
  const e = z(I, t, x);
  return ws(e) && e.expiresAt > Date.now() ? e : null;
}
function Ss(t, e, i = !1) {
  Z(
    I,
    t,
    { expiresAt: Date.now() + bs, attributesDigest: e, ...i ? { byEvent: !0 } : {} },
    x
  );
}
function Ts(t, e, i) {
  const n = we(t);
  n && n.attributesDigest !== i || (e && e.expiresAt > Date.now() ? Z(I, t, e, x) : ue(I, t, x));
}
function Ji(t) {
  be(
    I,
    `${fi}${t}:`,
    x
  );
}
function Ls() {
  be(I, fi);
}
const ks = 5 * 6e4, $n = "pendingPreselect:";
function Rs(t) {
  return v(t) && typeof t.expiresAt == "number" && g(t.pathname) && g(t.identifier) && v(t.attributes) && g(t.mpid);
}
function gi(t) {
  return `${$n}${t}`;
}
function hi(t) {
  const e = gi(t), i = z(I, e, x);
  return Rs(i) ? i.expiresAt <= Date.now() ? (ue(I, e, x), null) : i : null;
}
function Qi(t, e, i, n, r, s = !1) {
  return Z(
    I,
    gi(t),
    {
      expiresAt: Date.now() + ks,
      pathname: e,
      identifier: i,
      attributes: n,
      mpid: r,
      ...s ? { byEvent: !0 } : {}
    },
    x
  );
}
function he(t) {
  ue(I, gi(t), x);
}
function Os() {
  be(I, $n);
}
const Vt = {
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
}, Ds = /\b(?:gift cards?|store credit|rewards?|points?|balance|vouchers?|promo codes?|coupons?)\b/g, Ns = 12;
function Fs(t) {
  return t.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().replace(/[^a-z]+/g, " ").trim();
}
function $e(t) {
  if (typeof t != "string" || t.length > 128)
    return;
  const e = Fs(t).replace(Ds, " ").replace(/\s+/g, " ").trim();
  if (!e || e.split(" ").length > Ns)
    return;
  const i = Object.keys(Vt).filter((r) => Vt[r].test(e)), n = i.filter((r) => r !== "card");
  return n.length === 1 ? n[0] : n.length === 0 && i.length === 1 ? i[0] : void 0;
}
function ft(t) {
  return typeof t == "string" && Object.prototype.hasOwnProperty.call(Vt, t);
}
const Us = "radio", Ks = ["button", "role", "wallet"], Ms = ["label", "aria_label", "test_id", "element_id", "element_name"], xs = ["label", "aria_label"];
function Hs(t) {
  return !!t.label && t.label_source !== "heading" || !!t.aria_label;
}
function Vs(t) {
  if (!t)
    return;
  const e = String(t.checked), i = t.type === Us;
  if (e === "false" || i && e !== "true" || t.type === "checkbox" || t.element === "link" || !i && t.type === void 0 && !Ks.includes(String(t.element)))
    return;
  const n = !i && Hs(t) ? xs : Ms;
  for (const r of n) {
    const s = $e(t[r]);
    if (s && (i || s !== "card"))
      return s;
  }
}
function $s(t) {
  if (ft(t.family))
    return t.family;
  for (const e of Array.isArray(t.names) ? t.names : []) {
    const i = $e(e);
    if (i)
      return i;
  }
}
const js = ["paymenttype", "payment_type", "paymentmethod", "payment_method"];
function $t(t) {
  return js.includes(t.toLowerCase());
}
function jn(t) {
  return typeof t == "string" && t.trim() !== "";
}
function Ws(t) {
  const e = t ? Object.keys(t).find($t) : void 0, i = e ? t[e] : void 0;
  return jn(i) ? $e(i) ?? "other" : "absent";
}
const Wn = "preselectArrival:", Gn = "preselectTriggerAnyTab:", gt = "preselectCartAdd:", Yn = "preselectTargetPath:", Bn = "preselectCartArrival:", Gs = 30 * 6e4, nt = 30 * 6e4, Ys = 10080 * 6e4, Bs = 10080 * 6e4, jt = ["commit", "wallet", "frame", "checkout_step", "cart"], zs = [
  "triggeredAt",
  "identitySeenAt",
  "firedAt",
  "firedDigest",
  "arrivedAt",
  "nearMissAt",
  "paymentPickAt"
], Xs = ["paymentPick", "paymentAtFire"];
function X(t, e) {
  return `${Wn}${t}:${e}`;
}
function zn(t, e) {
  return `${Gn}${t}:${e}`;
}
function je(t) {
  const e = z(I, t, x), i = {};
  if (!v(e))
    return i;
  for (const n of zs)
    typeof e[n] == "number" && (i[n] = e[n]);
  typeof e.intentAt == "number" && jt.includes(e.intentKind) && (i.intentAt = e.intentAt, i.intentKind = e.intentKind);
  for (const n of Xs)
    ft(e[n]) && (i[n] = e[n]);
  return i.firedAt !== void 0 && e.firedByCart === !0 && (i.firedByCart = !0), i;
}
function me(t, e) {
  return Z(I, t, e, x);
}
function de(t) {
  const e = je(t);
  return e.arrivedAt === void 0 ? e : e.paymentPick !== void 0 && e.paymentPickAt !== void 0 && e.paymentPickAt > e.arrivedAt ? { paymentPick: e.paymentPick, paymentPickAt: e.paymentPickAt } : {};
}
function qs(t, e, i) {
  const n = X(t, e), r = de(n), s = Date.now();
  me(n, {
    ...r,
    triggeredAt: r.triggeredAt ?? s,
    ...i ? { identitySeenAt: r.identitySeenAt ?? s } : {}
  }), Z(I, zn(t, e), {
    triggeredAt: s
  });
}
function Js(t, e) {
  const i = z(I, zn(t, e));
  return !v(i) || typeof i.triggeredAt != "number" ? !1 : Q(i.triggeredAt, Gs);
}
function Qs(t, e, i) {
  const n = `${gt}${t}`, r = z(I, n), s = v(r) ? r.addedAt ?? r.forgottenAt : void 0;
  typeof s == "number" && e <= s || Z(I, n, { addedAt: e, mpid: i });
}
function Zs(t, e) {
  const i = `${gt}${t}`, n = z(I, i);
  if (!v(n))
    return !1;
  const r = typeof n.addedAt == "number" ? n.addedAt : void 0, s = r ?? n.forgottenAt;
  return typeof s != "number" ? !1 : Q(s, Ys) ? r !== void 0 && e !== null && n.mpid === e : (ue(I, i), !1);
}
function eo(t, e) {
  const i = `${gt}${t}`;
  e ? Z(I, i, { forgottenAt: Date.now() }) : ue(I, i);
}
function to(t, e) {
  const i = X(t, e), n = je(i);
  n.arrivedAt !== void 0 || n.nearMissAt !== void 0 || me(i, { ...n, nearMissAt: Date.now() });
}
function io(t, e, i, n = !1, r) {
  const s = X(t, e), o = de(s), a = o.firedAt !== void 0 && Q(o.firedAt) ? {
    firedAt: o.firedAt,
    ...o.firedDigest !== void 0 ? { firedDigest: o.firedDigest } : {},
    ...o.firedByCart ? { firedByCart: !0 } : {},
    ...o.paymentAtFire !== void 0 ? { paymentAtFire: o.paymentAtFire } : {}
  } : void 0, c = r !== void 0 ? r ?? void 0 : o.paymentPick !== void 0 && o.paymentPickAt !== void 0 && Q(o.paymentPickAt) ? o.paymentPick : void 0;
  return me(
    s,
    Xn(o, {
      firedAt: a && !(a.firedByCart && !n) ? a.firedAt : Date.now(),
      firedDigest: i,
      ...n ? { firedByCart: !0 } : {},
      paymentAtFire: c
    })
  ), a;
}
function no(t, e, i, n) {
  const r = X(t, e), s = de(r);
  s.firedAt === void 0 || s.firedDigest !== n || me(r, Xn(s, i));
}
function Xn(t, e) {
  const i = { ...t };
  return delete i.firedAt, delete i.firedDigest, delete i.firedByCart, delete i.paymentAtFire, e ? {
    ...i,
    firedAt: e.firedAt,
    ...e.firedDigest !== void 0 ? { firedDigest: e.firedDigest } : {},
    ...e.firedByCart ? { firedByCart: !0 } : {},
    ...e.paymentAtFire !== void 0 ? { paymentAtFire: e.paymentAtFire } : {}
  } : i;
}
function ro(t, e) {
  const i = de(X(t, e));
  return i.triggeredAt === void 0 ? !1 : Q(i.triggeredAt);
}
function Wt(t, e, i, n = !1) {
  const r = de(X(t, e));
  return r.firedAt === void 0 || n && r.firedByCart || i !== void 0 && r.firedDigest !== void 0 && r.firedDigest !== i ? !1 : Q(r.firedAt);
}
function so(t, e, i, n) {
  const r = X(t, e), s = de(r);
  if (s.intentAt !== void 0 && s.intentKind !== void 0 && Q(s.intentAt)) {
    const o = jt.indexOf(s.intentKind), a = jt.indexOf(i);
    if (o < a || o === a && s.intentAt >= n)
      return;
  }
  me(r, { ...s, intentAt: n, intentKind: i });
}
function Q(t, e = nt) {
  const i = Date.now() - t;
  return i >= 0 && i < e;
}
function oo(t, e, i, n) {
  const r = X(t, e), s = je(r);
  s.arrivedAt !== void 0 && n <= s.arrivedAt || s.paymentPickAt !== void 0 && s.paymentPickAt > n || me(r, { ...s, paymentPick: i, paymentPickAt: n });
}
function ao(t, e) {
  const i = de(X(t, e));
  return i.firedAt !== void 0 && Q(i.firedAt) ? i.paymentAtFire : void 0;
}
function Zi(t, e, i) {
  const n = de(X(t, e));
  return n.paymentPick !== void 0 && n.paymentPickAt !== void 0 && Q(n.paymentPickAt) && (i === void 0 || n.paymentPickAt >= i) ? n.paymentPick : void 0;
}
function co(t, e) {
  const i = X(t, e), n = je(i);
  if (n.arrivedAt !== void 0)
    return;
  const r = { ...n, arrivedAt: Date.now() };
  if (delete r.paymentPick, delete r.paymentPickAt, !!me(i, r))
    return n;
}
function qn(t, e) {
  return `${Bn}${t}:${e}`;
}
function lo(t, e, i, n) {
  const r = qn(t, e);
  if (i === void 0 || n === null) {
    ue(I, r, x);
    return;
  }
  Z(
    I,
    r,
    { arrivedAt: Date.now(), cartDigest: i, mpid: n },
    x
  );
}
function uo(t, e, i, n) {
  const r = z(
    I,
    qn(t, e),
    x
  );
  if (!v(r) || typeof r.arrivedAt != "number" || r.cartDigest !== i || n === null || r.mpid !== n)
    return !1;
  const { firedAt: s } = je(X(t, e)), o = z(I, `${gt}${t}`), a = v(o) && typeof o.addedAt == "number" && o.mpid === n ? o.addedAt : void 0;
  return Q(r.arrivedAt) && !(s !== void 0 && s >= r.arrivedAt) && !(a !== void 0 && a >= r.arrivedAt);
}
function fo(t, e, i) {
  Z(I, `${Yn}${t}:${e}`, {
    pathDigest: i,
    learnedAt: Date.now()
  });
}
function go(t, e, i) {
  const n = z(
    I,
    `${Yn}${t}:${e}`
  );
  return !v(n) || n.pathDigest !== i || typeof n.learnedAt != "number" ? !1 : Q(n.learnedAt, Bs);
}
function en(t) {
  be(
    I,
    `${Wn}${t}:`,
    x
  ), be(
    I,
    `${Bn}${t}:`,
    x
  ), be(I, `${Gn}${t}:`);
}
function pi(t, e, i = {}) {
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
function ht(t) {
  return t === void 0 ? {} : { since_trigger_ms: Date.now() - t };
}
const Jn = /^[^\s@]+@[^\s@]+\.(?:[a-zA-Z]{2,}|xn--[a-zA-Z0-9-]+|[^\s@.\x00-\x7F]{2,})$/, Qn = 254;
function rt(t) {
  return t.length <= Qn && Jn.test(t);
}
const ae = /* @__PURE__ */ new WeakSet(), Ne = /* @__PURE__ */ new WeakSet(), Ae = /* @__PURE__ */ new WeakSet(), Fe = /* @__PURE__ */ new WeakSet(), Gt = /* @__PURE__ */ new WeakSet(), tn = /* @__PURE__ */ new WeakSet();
function st(t) {
  if (!(t instanceof HTMLInputElement)) return !1;
  const e = t.type;
  return e === "text" || e === "email" || t.getAttribute("autocomplete") === "email" && e !== "hidden" && e !== "password";
}
function Yt(t) {
  const e = t.target;
  if (!(e instanceof HTMLInputElement)) return;
  if (t.type === "blur" || t.type === "focusout") {
    if (t.isTrusted !== !0) return;
    !st(e) || !Ne.has(e) ? (ae.delete(e), Ae.delete(e)) : ae.has(e) || Fe.add(e);
    return;
  }
  const i = !tn.has(t);
  if (tn.add(t), t.isTrusted !== !0) {
    Gt.add(e), ae.delete(e), Ne.delete(e), Ae.delete(e), Fe.delete(e);
    return;
  }
  if (i && Gt.delete(e), !st(e)) {
    ae.delete(e), Ne.delete(e), Ae.delete(e), Fe.delete(e);
    return;
  }
  i && (Ae.add(e), Fe.delete(e), e.addEventListener("input", Yt, !0), e.addEventListener("change", Yt, !0), t.type === "change" ? (ae.add(e), Ne.add(e)) : ae.delete(e));
}
function Zn(t) {
  return st(t) && (t.type === "email" || t.getAttribute("autocomplete") === "email" || rt(t.value.trim()));
}
function er(t) {
  return !rt(t.trim());
}
function ho(t) {
  return t.type === "email" || t.getAttribute("autocomplete") === "email" || t.value.includes("@");
}
function po(t) {
  return ho(t) || Ne.has(t) && !ae.has(t) && !(Fe.has(t) && t !== document.activeElement);
}
function tr(t) {
  const e = /* @__PURE__ */ new Map(), i = [];
  let n = 0, r = !1;
  document.querySelectorAll("input").forEach((a) => {
    if (!st(a)) return;
    const c = ae.has(a), l = Ae.has(a);
    if (!c) {
      l && po(a) && (n += 1), t && i.push(a);
      return;
    }
    const u = a.value.trim();
    rt(u) ? e.has(u.toLowerCase()) || e.set(u.toLowerCase(), u) : u.length > Qn && Jn.test(u) && (r = !0);
  });
  const s = e.size > 0 && (n > 0 || r);
  let o;
  return t && !s && e.size === 0 && i.forEach((a) => {
    const c = a.value.trim();
    rt(c) && (Gt.has(a) ? o = "untrusted_fill" : o !== "untrusted_fill" && (Ae.has(a) || a === document.activeElement ? o = "uncommitted_fill" : o !== "uncommitted_fill" && (o = "unseen_fill")));
  }), { emails: e, ambiguous: s, unfilled: o };
}
function mi() {
  const { emails: t, ambiguous: e } = tr(!1);
  return t.size === 1 && !e ? t.values().next().value : void 0;
}
const ir = "emailsha256", mo = /^[0-9a-f]{64}$/, nn = /* @__PURE__ */ new WeakMap(), pt = {};
function mt(t) {
  const e = nn.get(t) ?? {};
  return nn.set(t, e), e;
}
function nr(t = pt) {
  const e = mt(t);
  e.held = void 0, e.hashing = void 0;
}
function _o(t, e = pt) {
  const i = mt(e);
  i.held && i.held.user !== t && (i.held = void 0), i.hashing && i.hashing.user !== t && (i.hashing = void 0);
}
function _i(t, e, i = pt) {
  const n = mt(i).held;
  return n?.id === te(t.toLowerCase()) && n.user === e ? n.hash : void 0;
}
function yo(t, e, i, n, r = pt) {
  const s = t.toLowerCase(), o = te(s), a = mt(r);
  if (_i(s, e, r))
    return a.hashing = void 0, !1;
  if (a.hashing?.id === o && a.hashing.user === e)
    return a.hashing.waiters.push(n), !0;
  const c = { id: o, user: e, waiters: [n] };
  a.hashing = c;
  const l = (u) => {
    if (a.hashing !== c) return;
    a.hashing = void 0;
    const d = c.waiters.filter((f) => f.keep());
    typeof u == "string" && mo.test(u) && d.length > 0 && (a.held = { id: o, user: e, hash: u }, d.forEach((f) => f.onHashed()));
  };
  return Promise.resolve().then(() => i(s)).then(l, () => l(void 0)), !0;
}
function _t(t) {
  const e = N(t.filteredUser), i = t.getCurrentUser();
  return e !== null && N(i) === e && i?.isLoggedIn?.() === !0;
}
function Me(t) {
  if (!t?.getUserIdentities)
    return [];
  const e = t.getUserIdentities().userIdentities;
  return e ? Object.keys(e).filter((i) => {
    const n = e[i];
    return g(n) && n.length > 0;
  }).sort() : [];
}
function H(t) {
  return Me(t).length > 0;
}
function ot(t) {
  return t.length > 0 ? t.join(",") : "none";
}
function N(t) {
  const e = t?.getMPID?.();
  return e == null ? null : String(e);
}
function yi(t) {
  return !t.isTargetingDisabled() && t.isPreselectionPrivacyAllowed() && t.isForwardingAllowed();
}
function vi(t) {
  return !t.isTargetingDisabled() && t.isPreselectionPrivacyAllowed() && t.isKitReady() && t.isPreselectionEnabled();
}
function Ei(t) {
  return t.isCheckoutIntentActive() && t.isPreselectionPrivacyAllowed();
}
function yt(t) {
  return Ei(t) && !t.isLinkIntentWithheld();
}
function O(t, e, i, n) {
  t.logPlacementDiagnostic(pi(e, i, n));
}
const rr = "skip", vo = [], Eo = 200, Ao = /^data-[a-z0-9_.-]{1,64}$/, Io = 8, Po = /^[\w$-]{1,64}$/, bo = ["__proto__", "constructor", "prototype"];
function sr(t) {
  if (!g(t))
    return !1;
  const e = t.split(".");
  return e.length <= Io && e.every((i) => Po.test(i) && !bo.includes(i));
}
function wo(t) {
  if (sr(t))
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
      return g(e) ? e : typeof e == "number" && Number.isFinite(e) ? String(e) : void 0;
    } catch {
      return;
    }
}
function or(t, e) {
  return e === void 0 ? void 0 : L(t, e.trim().toLowerCase());
}
function Co({ path: t, values: e }) {
  return or(e, wo(t));
}
function ar(t) {
  return g(t) && Ao.test(t);
}
function cr(t) {
  if (!g(t) || t.trim() === "" || t.length > Eo)
    return !1;
  try {
    return document.createDocumentFragment().querySelector(t), !0;
  } catch {
    return !1;
  }
}
function So({ selector: t, attribute: e, values: i }) {
  if (!cr(t) || !ar(e))
    return;
  const n = document.querySelector(t);
  return or(i, n ? n.getAttribute(e) ?? void 0 : void 0);
}
const To = 1, Lo = 6e4;
function U(t) {
  return Array.isArray(t) && t.every(g);
}
function se(t) {
  return g(t) && t !== "";
}
const lr = ["DesktopWeb", "MobileWeb"], ko = 50;
function Ro(t, e) {
  if (!Array.isArray(t) || t.length === 0 || !t.every((r) => U(r) && r.length >= 2 && r.every(se)))
    return !1;
  const i = t.flat();
  if (i.length > ko || new Set(i).size !== i.length)
    return !1;
  const n = U(e) ? e.map((r) => r.toLowerCase()) : [];
  return !i.some((r) => n.includes(r.toLowerCase()));
}
const Oo = 10, Do = 256, No = ["commit", "checkoutStep"];
function Fo(t) {
  if (!v(t))
    return !1;
  const e = No.filter((i) => t[i] !== void 0);
  return e.length > 0 && e.every((i) => {
    const n = t[i];
    return U(n) && n.length > 0 && n.length <= Oo && n.every((r) => r.trim() !== "" && r.length <= Do);
  });
}
const Uo = 10, Ko = 128, Mo = /[&<>]|[^ -~]/;
function xo(t) {
  if (!v(t))
    return !1;
  const e = t.commit;
  return U(e) && e.length > 0 && e.length <= Uo && e.every(
    (i) => i.trim() !== "" && i.length <= Ko && !Mo.test(i)
  );
}
function ur(t) {
  return v(t) && Object.keys(t).length > 0 && Object.entries(t).every(
    ([e, i]) => e !== "" && e === e.trim().toLowerCase() && se(i)
  );
}
function Ho(t) {
  return v(t) && sr(t.path) && ur(t.values);
}
function Vo(t) {
  return v(t) && cr(t.selector) && ar(t.attribute) && ur(t.values);
}
function $o(t) {
  if (se(t))
    return !0;
  if (!v(t))
    return !1;
  const { byClientType: e, byHostname: i, byPaymentPick: n, skipRemembered: r, skipValues: s, matchGroups: o, matchPaymentFamily: a } = t, { byPageValue: c, byPageAttribute: l, matchUnsent: u } = t;
  if (t.value !== void 0 && !se(t.value) || c !== void 0 && !Ho(c) || l !== void 0 && !Vo(l) || e !== void 0 && (!v(e) || !Object.entries(e).every(
    ([d, f]) => lr.includes(d) && se(f)
  )) || i !== void 0 && (!v(i) || !Object.entries(i).every(
    ([d, f]) => d !== "" && d === d.toLowerCase() && se(f)
  )) || n !== void 0 && (!v(n) || Object.keys(n).length === 0 || !Object.entries(n).every(
    ([d, f]) => ft(d) && se(f)
  )) || r !== void 0 && typeof r != "boolean" || a !== void 0 && typeof a != "boolean" || u !== void 0 && (typeof u != "boolean" || u && a === !0) || s !== void 0 && (!U(s) || s.length === 0 || !s.every(se)))
    return !1;
  if (U(s)) {
    const d = s.map((_) => _.toLowerCase());
    if ([
      t.value,
      ...Object.values(e ?? {}).filter((_) => _ !== rr),
      ...Object.values(i ?? {}),
      ...Object.values(n ?? {}),
      ...Object.values(c?.values ?? {}),
      ...Object.values(l?.values ?? {})
    ].some((_) => g(_) && d.includes(_.toLowerCase())))
      return !1;
  }
  return o !== void 0 && !Ro(o, s) ? !1 : t.value !== void 0 || e !== void 0 || i !== void 0 || n !== void 0;
}
function dr(t) {
  return se(t) && !/\s/.test(t) && !Array.from(t).some(
    (e) => e.charCodeAt(0) < 32 || e.charCodeAt(0) >= 127 && e.charCodeAt(0) <= 159
  );
}
function jo(t, e) {
  return v(t) && Object.keys(t).length > 0 && Object.entries(t).every(([i, n]) => e(i) && dr(n));
}
function Wo(t) {
  if (!v(t))
    return !1;
  const { byPaymentPick: e, byHostname: i, byClientType: n } = t, s = [
    [e, ft],
    [i, (o) => o !== "" && o === o.toLowerCase()],
    [n, (o) => lr.includes(o)]
  ].filter(([o]) => o !== void 0);
  return s.length > 0 && s.every(([o, a]) => jo(o, a));
}
function Bt(t) {
  const e = t.alternateTargetPageIdentifiers;
  return [
    t.targetPageIdentifier,
    ...Object.values(e?.byPaymentPick ?? {}),
    ...Object.values(e?.byHostname ?? {}),
    ...Object.values(e?.byClientType ?? {})
  ];
}
function Go(t, e) {
  if (!v(e))
    return "not an object";
  const { pathname: i, pathnames: n, targetPageIdentifier: r, attributeKeys: s, optionalAttributeKeys: o, identityKeys: a, dispatchDelayMs: c } = e, { triggerEventNames: l, releaseHoldOnRouteChange: u, readEmailInput: d, cartIntent: f, cartUserAttribute: _ } = e, { checkoutStepIntent: h, intentSelectors: y, intentLabels: A, hosts: S } = e, P = e.preselectAttributeOverrides, E = e.preselectAttributeDefaults !== void 0 ? e.preselectAttributeDefaults : P, k = e.widenedOptionalAttributeKeys, { targetPageIdentifierAttribute: D } = e, m = e.alternateTargetPageIdentifiers;
  if (e.accountId !== void 0 && e.accountId !== t)
    return "accountId";
  if (!g(i) || !i.startsWith("/"))
    return "pathname";
  if (n !== void 0 && (!U(n) || n.length === 0 || !n.every((w) => w.startsWith("/"))))
    return "pathnames";
  if (!g(r) || r === "")
    return "targetPageIdentifier";
  if (D !== void 0 && (!g(D) || D.trim() === "" || ai(D.trim())))
    return "targetPageIdentifierAttribute";
  if (m !== void 0 && (D !== void 0 || !Wo(m)))
    return "alternateTargetPageIdentifiers";
  if (!U(s) || s.length === 0)
    return "attributeKeys";
  if (o !== void 0 && (!U(o) || !o.every((w) => s.includes(w))))
    return "optionalAttributeKeys";
  if (k !== void 0 && (!U(k) || !k.every((w) => s.includes(w))))
    return "widenedOptionalAttributeKeys";
  if (a !== void 0 && (!U(a) || a.length === 0 || !a.every((w) => s.includes(w))))
    return "identityKeys";
  if (U(k) && k.length > 0) {
    const w = (U(o) ? o : []).concat(k).map(($) => $.toLowerCase());
    if (!U(a) || a.some(($) => w.includes($.toLowerCase())))
      return "identityKeys";
  }
  if (c !== void 0 && (!Number.isInteger(c) || c < 0 || c > Lo))
    return "dispatchDelayMs";
  if (u !== void 0 && typeof u != "boolean")
    return "releaseHoldOnRouteChange";
  if (h !== void 0 && typeof h != "boolean")
    return "checkoutStepIntent";
  if (f !== void 0 && typeof f != "boolean")
    return "cartIntent";
  if (y !== void 0 && !Fo(y))
    return "intentSelectors";
  if (A !== void 0 && (f === !0 || !xo(A)))
    return "intentLabels";
  if (S !== void 0 && (!U(S) || S.length === 0 || !S.every((w) => w !== "" && w === w.toLowerCase())))
    return "hosts";
  const b = s.includes("email") ? "email" : !s.some((w) => w.toLowerCase() === "email") && s.includes("emailsha256") ? "emailsha256" : void 0;
  if (d !== void 0 && (typeof d != "boolean" || b === void 0 || // The runtime matches optional keys in any casing, so an 'Email' key would make email optional too.
  [o, k].some(
    (w) => U(w) && w.some(($) => $.toLowerCase() === b)
  ) || // A default makes its key optional too, and would send a guessed email as the shopper's.
  v(E) && Object.keys(E).some((w) => w.toLowerCase() === b)))
    return "readEmailInput";
  if (e.preselectAttributeDefaults !== void 0 && P !== void 0)
    return "preselectAttributeDefaults";
  let C;
  if (E !== void 0) {
    const w = e.preselectAttributeDefaults !== void 0 ? "preselectAttributeDefaults" : "preselectAttributeOverrides";
    if (!v(E))
      return w;
    const $ = (U(a) ? a : []).map((M) => M.toLowerCase()), ee = ([M, ne]) => $o(ne) && s.includes(M) && !["email", "emailsha256"].includes(M.toLowerCase()) && !$.includes(M.toLowerCase()), q = ([M, ne]) => P !== void 0 && g(ne) && s.includes(M) && !(U(a) && a.includes(M)), ge = Object.entries(E);
    if (!ge.every((M) => ee(M) || q(M)))
      return w;
    C = Object.fromEntries(ge.filter(ee));
  }
  if (l !== void 0 && (!U(l) || l.length === 0 || l.some((w) => w === "")))
    return "triggerEventNames";
  const F = { accountId: t, pathname: i, targetPageIdentifier: r, attributeKeys: s }, ie = (w, $, ee) => ee.forEach((q) => {
    w[q] !== void 0 && ($[q] = w[q]);
  });
  return ie(e, F, ["pathnames"]), D !== void 0 && (F.targetPageIdentifierAttribute = D.trim()), m !== void 0 && (F.alternateTargetPageIdentifiers = {}, ie(m, F.alternateTargetPageIdentifiers, [
    "byPaymentPick",
    "byHostname",
    "byClientType"
  ])), ie(e, F, [
    "optionalAttributeKeys",
    "widenedOptionalAttributeKeys",
    "identityKeys",
    "dispatchDelayMs",
    "releaseHoldOnRouteChange",
    "checkoutStepIntent",
    "intentSelectors",
    "intentLabels",
    "hosts",
    "readEmailInput"
  ]), C !== void 0 && (F.preselectAttributeDefaults = C), ie(e, F, ["triggerEventNames", "cartIntent"]), f === !0 && g(_) && _ !== "" && (F.cartUserAttribute = _), F;
}
function Yo(t, e) {
  const i = Fn(e);
  if (i === void 0)
    return { error: "invalid JSON" };
  if (!v(i))
    return { error: "not an object" };
  if (i.schemaVersion !== To)
    return { error: "schemaVersion" };
  if (!Array.isArray(i.entries))
    return { error: "entries" };
  const n = [];
  for (let r = 0; r < i.entries.length; r++) {
    const s = Go(t, i.entries[r]);
    if (g(s))
      return { error: `entry ${r + 1} ${s}` };
    const o = Bt(s);
    if (n.some((a) => Bt(a).some((c) => o.includes(c))))
      return { error: `entry ${r + 1} targetPageIdentifier` };
    n.push(s);
  }
  return { entries: n };
}
const zt = /* @__PURE__ */ new Map();
function Bo(t, e) {
  if (zt.delete(t), !e)
    return;
  const i = Yo(t, e);
  if ("error" in i)
    return i.error;
  zt.set(t, i.entries);
}
function V(t) {
  return zt.get(t) ?? vo.filter((e) => e.accountId === t);
}
function fr(t) {
  return t.pathnames ? [t.pathname, ...t.pathnames] : [t.pathname];
}
function gr(t, e) {
  return fr(t).find((i) => Qe(i, e));
}
function hr(t, e) {
  return gr(t, e) !== void 0;
}
function Qe(t, e) {
  const i = R(t), n = R(e);
  if (!i.includes("*"))
    return i === n;
  const r = i.split("/"), s = n.split("/");
  return r.length !== s.length ? !1 : r.every(
    (o, a) => o === "*" ? s[a] !== "" : o === s[a]
  );
}
function R(t) {
  return t.length > 1 && t.endsWith("/") ? t.slice(0, -1) : t;
}
function zo(t, e) {
  const i = R(t).toLowerCase(), n = R(e).toLowerCase().split("/"), r = i.split("/").length;
  return Qe(i, n.join("/")) || Qe(i, ["", ...n.slice(2)].join("/")) || n.length > r && Qe(i, n.slice(0, r).join("/"));
}
function vt(t) {
  return V(t).filter((e) => e.cartIntent === !0);
}
function K(t, e) {
  if (t)
    return V(t).find((i) => hr(i, e));
}
function Xo(t, e) {
  const i = new Set(
    Object.keys(e).filter((r) => !T(e[r])).map((r) => r.toLowerCase())
  ), n = {};
  for (const r of Object.keys(t))
    i.has(r.toLowerCase()) || (n[r] = t[r]);
  for (const r of Object.keys(e))
    T(e[r]) || (n[r] = e[r]);
  return n;
}
function pr(t) {
  return !!t && V(t).some((e) => e.targetPageIdentifierAttribute !== void 0);
}
function at(t, e) {
  if (!(!t || e === void 0))
    return V(t).find((i) => i.targetPageIdentifier === e);
}
function Ze(t) {
  return t ? V(t).length > 0 : !1;
}
function qo(t) {
  return !!t && V(t).some((e) => e.readEmailInput === !0);
}
const Ai = "enc", rn = ["email", "emailsha256"];
function mr(t) {
  return g(t) && t !== "" ? [...rn, t.toLowerCase()] : rn;
}
function We(t, e) {
  const i = t.toLowerCase();
  return mr(e).some(
    (n) => i === n || i === n + Ai
  );
}
function Jo(t, e) {
  const i = t.toLowerCase();
  return mr(e).some((n) => i === n + Ai);
}
function _r(t, e) {
  return Object.keys(t).some(
    (i) => We(i, e) && !T(L(t, i))
  );
}
const sn = "rokt.preselectdefaulted", Qo = /^[A-Za-z][A-Za-z0-9_.]{0,63}$/, Zo = 16;
function Ii(t, e, i) {
  if (!t || !g(e))
    return;
  const n = V(t).filter(
    (r) => r.targetPageIdentifierAttribute === void 0 ? Bt(r).includes(e) : i !== void 0 && Ce(r, i) === e
  );
  return n.length === 1 ? n[0] : void 0;
}
function Et(t, e) {
  const i = L(t, e);
  if (!T(i))
    return i;
  const n = e.toLowerCase(), r = Object.keys(t).filter((s) => s.toLowerCase() === n && !T(t[s])).map((s) => t[s]);
  return r.length > 0 && r.every((s) => s === r[0]) ? r[0] : void 0;
}
const ea = Date.now(), Xt = /* @__PURE__ */ new Map();
function ta(t, e) {
  const i = `${t.accountId}:${t.targetPageIdentifier}`;
  Xt.set(i, Math.max(Xt.get(i) ?? 0, e));
}
function Pi(t) {
  const { accountId: e, targetPageIdentifier: i } = t;
  if (!t.alternateTargetPageIdentifiers)
    return Zi(e, i);
  const n = Xt.get(`${e}:${i}`) ?? ea;
  return Zi(e, i, n);
}
function ia(t, e) {
  return yr(
    e,
    e.byPaymentPick ? Pi(t) : void 0
  );
}
function yr(t, e) {
  const { byPaymentPick: i, byHostname: n, byClientType: r } = t, s = r ? Er(navigator.userAgent) : void 0;
  return [
    i && e ? L(i, e) : void 0,
    n ? L(n, window.location.hostname) : void 0,
    r && s ? L(r, s) : void 0
  ].find(g);
}
function Ce(t, e) {
  const i = t.targetPageIdentifierAttribute;
  if (i === void 0) {
    const s = t.alternateTargetPageIdentifiers;
    return (s ? ia(t, s) : void 0) ?? t.targetPageIdentifier;
  }
  const n = Et(e, i);
  if (!g(n))
    return;
  const r = n.trim();
  return dr(r) ? r : void 0;
}
function qt(t, e) {
  if (!e)
    return t;
  const i = new Set(Object.keys(e).map((r) => r.toLowerCase())), n = {};
  for (const [r, s] of Object.entries(t))
    i.has(r.toLowerCase()) || (n[r] = s);
  return { ...n, ...e };
}
function vr(t) {
  return t.getPreselectVariant() === "widened";
}
const na = /iP(hone|od|ad)|Android|BlackBerry|BB10|IEMobile|Kindle/, ra = /Win(dows|16|95|98|CE)|Pocket Internet Explorer|OpenBSD|SunOS|CrOS|Linux|X11|Mac_PowerPC|Macintosh|QNX|BeOS|OS\/2/;
function Er(t) {
  return na.test(t) ? "MobileWeb" : ra.test(t) ? "DesktopWeb" : void 0;
}
function ct(t, e) {
  if (g(t))
    return t;
  const i = Er(navigator.userAgent), n = i ? t.byClientType?.[i] : void 0;
  if (n === rr)
    return;
  const r = e && t.byPaymentPick ? L(t.byPaymentPick, e) : void 0, s = t.byHostname ? L(t.byHostname, window.location.hostname) : void 0, o = t.byPageValue ? Co(t.byPageValue) : void 0, a = t.byPageAttribute ? So(t.byPageAttribute) : void 0;
  return o ?? a ?? r ?? s ?? n ?? t.value;
}
function Ar(t) {
  return Object.values(t.preselectAttributeDefaults ?? {}).some((i) => v(i) && i.byPaymentPick) ? Pi(t) : void 0;
}
function Nt(t) {
  return new Set(
    Object.keys(t).filter((e) => !T(t[e])).map((e) => e.toLowerCase())
  );
}
function Ir(t, e) {
  return !vr(t) || !g(e) && !!(e.matchGroups || e.skipValues);
}
function At(t, e, i) {
  const n = e.preselectAttributeDefaults;
  if (!n)
    return {};
  const r = /* @__PURE__ */ new Set([...Nt(t.getUserIdentities()), ...Nt(i)]), s = Nt(t.userAttributes ?? {}), o = Ar(e), a = {};
  for (const c of Object.keys(n)) {
    const l = c.toLowerCase();
    if (!Ir(t, n[c]) || We(c, t.mappedEmailSha256Key) || r.has(l) || s.has(l) && !Pr(t, e, c))
      continue;
    const u = ct(n[c], o);
    u !== void 0 && (a[c] = u);
  }
  return a;
}
function Pr(t, e, i) {
  const n = L(e.preselectAttributeDefaults ?? {}, i);
  return v(n) && n.skipRemembered === !0 && Ir(t, n) && !We(i, t.mappedEmailSha256Key) && ct(
    n,
    Ar(e)
  ) !== void 0;
}
function sa(t, e) {
  const i = t.preselectAttributeDefaults ?? {};
  return Object.keys(i).find((n) => {
    const r = i[n];
    if (g(r) || !r.skipValues)
      return !1;
    const s = r.skipValues.map((o) => o.toLowerCase());
    return Object.keys(e).some((o) => {
      const a = e[o];
      return o.toLowerCase() === n.toLowerCase() && (g(a) || typeof a == "number" || typeof a == "boolean") && s.includes(String(a).toLowerCase());
    });
  });
}
function bi(t) {
  const e = t.getPreselectVariant();
  return e === "widened" || e === "standard" ? { variant: e } : {};
}
function oa(t, e, i, n) {
  const r = t?.identityKeys;
  if (!t || !r?.length || !e)
    return r;
  const s = t.preselectAttributeDefaults, o = !pr(t.accountId) && Ii(t.accountId, n) === t, a = (l) => o && (wr(s?.[l]) && !fa(l) || br(s?.[l]) && $e(e[l]) !== void 0), c = It(e, i).filter((l) => !a(l));
  return c.length > 0 ? [...r, ...c] : r;
}
function aa(t, e, i) {
  const n = t?.preselectAttributeDefaults;
  if (!n || !e)
    return;
  const r = {};
  return It(e, i).forEach((s) => {
    const o = n[s], a = g(o) ? void 0 : o?.matchGroups?.find((c) => c.includes(e[s]));
    a && (r[s] = a);
  }), Object.keys(r).length > 0 ? r : void 0;
}
const ca = "none", la = "default", ua = "other";
function br(t) {
  return !g(t) && t?.matchPaymentFamily === !0;
}
function wr(t) {
  return !g(t) && t?.matchUnsent === !0;
}
const da = /* @__PURE__ */ new Set([
  "email",
  "identityemail",
  "emailsha256",
  "hashedemail",
  "emailmd5",
  "phone",
  "identityphone",
  "mobile",
  "mobilenumber",
  "mobilephonenumber",
  "mobilesha256"
]);
function fa(t) {
  return da.has(t.toLowerCase().replace(/[^a-z0-9]/g, ""));
}
function ga(t, e, i, n) {
  const r = t?.preselectAttributeDefaults;
  if (!r)
    return;
  const s = {}, o = !i && n ? It(n, e) : [];
  return Object.keys(r).forEach((a) => {
    if (wr(r[a])) {
      (i ? ha(e, a) : o.includes(a)) && (s[a] = i ? ua : la);
      return;
    }
    if (!br(r[a]))
      return;
    const c = L(e, a), l = wi(e, a) || T(c), u = l ? void 0 : $e(c);
    u ? s[a] = u : l && i && (s[a] = ca);
  }), Object.keys(s).length > 0 ? s : void 0;
}
function It(t, e) {
  return Object.keys(t).filter(
    (i) => L(e, i) === t[i] && !wi(e, i)
  );
}
function wi(t, e) {
  return Object.keys(t).some(
    (i) => i !== e && i.toLowerCase() === e.toLowerCase() && !T(t[i])
  );
}
function ha(t, e) {
  return wi(t, e) || $t(e) && T(L(t, e)) && Object.keys(t).some(
    (i) => i.toLowerCase() !== e.toLowerCase() && $t(i) && jn(t[i])
  );
}
function Cr(t, e) {
  if (!t)
    return;
  const i = It(t, e).filter((n) => Qo.test(n)).slice(0, Zo);
  return i.length > 0 ? i.join(",") : void 0;
}
function Sr(t) {
  const e = Object.keys(t.preselectAttributeDefaults ?? {});
  return [...t.attributeKeys, ...e.filter((i) => !t.attributeKeys.includes(i))];
}
const pa = ["", "0", "[]", "{}", "false", "null"];
function Tr(t) {
  if (T(t)) return !1;
  if (Array.isArray(t)) return !0;
  const e = String(t).trim();
  if (pa.includes(e.toLowerCase())) return !1;
  try {
    const i = JSON.parse(e);
    return !Array.isArray(i) || i.length > 0;
  } catch {
    return !0;
  }
}
function ke(t) {
  const e = t ? vt(t) : [];
  return e.length === 1 && e[0].cartUserAttribute ? e[0] : void 0;
}
function ma(t) {
  return ke(t) !== void 0;
}
function Ft(t, e) {
  const i = ke(t)?.cartUserAttribute;
  return g(i) && i.toLowerCase() === e.toLowerCase();
}
function on(t, e, i) {
  const n = ke(t)?.cartUserAttribute?.toLowerCase();
  if (!n || i && Sr(i).some((s) => s.toLowerCase() === n))
    return e;
  const r = {};
  for (const [s, o] of Object.entries(e))
    s.toLowerCase() !== n && (r[s] = o);
  return r;
}
function Lr(t, e) {
  const i = t.filteredUser?.getAllUserAttributes?.() ?? {}, n = Object.keys(i).find((r) => r.toLowerCase() === e.toLowerCase());
  return n === void 0 ? void 0 : i[n];
}
function kr(t) {
  const { search: e, hash: i } = window.location, n = /^#!|^#[^?&]*\//.test(i);
  return R(t) + e + (n ? i : "");
}
function Rr(t) {
  try {
    return te(g(t) ? t : JSON.stringify(t) ?? "");
  } catch {
    return;
  }
}
const W = [];
function _a(t) {
  const e = W[W.length - 1];
  return t !== void 0 && (e === void 0 || t < e.since);
}
function ya() {
  try {
    return new URL(document.referrer).origin === window.location.origin ? "same_origin" : "other_origin";
  } catch {
    return "none";
  }
}
function va(t, e, i, n = i) {
  if (!t.accountId || !vi(t))
    return;
  const r = Ii(t.accountId, e, n);
  if (!r)
    return;
  const s = ke(t.accountId);
  if (s?.targetPageIdentifier === r.targetPageIdentifier) {
    const c = kr(window.location.pathname);
    c !== "/" && fo(t.accountId, r.targetPageIdentifier, te(c));
    const l = Lr(t, s.cartUserAttribute);
    lo(
      t.accountId,
      r.targetPageIdentifier,
      Tr(l) ? Rr(l) : void 0,
      N(t.filteredUser)
    );
  }
  const o = co(t.accountId, r.targetPageIdentifier);
  if (!o || (Ei(t) && t.isForwardingAllowed() && O(t, "arrived", "intent_arrival", {
    ...Ea(o),
    ...Aa(o, i)
  }), o.firedAt !== void 0))
    return;
  const a = o.triggeredAt !== void 0;
  O(t, "missed", "arrival_without_fire", {
    trigger_seen: a,
    identity_seen_on_trigger_path: o.identitySeenAt !== void 0,
    has_identity: H(t.filteredUser),
    // Another tab's checkout caches its offers in that tab, so this arrival still misses. This tab's
    // own trigger counts too: the device marker can expire, be cleared by another tab or fail to save.
    trigger_seen_any_tab: a || Js(t.accountId, r.targetPageIdentifier),
    ...ht(o.triggeredAt),
    near_miss_seen: _a(o.nearMissAt),
    // Page memory loses the trigger record on a full navigation, so trigger_seen reads false.
    storage: ms() ? "page" : "device",
    referrer: ya()
  });
}
function Ea(t) {
  const e = t.intentAt === void 0 || t.intentKind === void 0 ? "none" : Pa(Date.now() - t.intentAt);
  return {
    intent_seen: e === "none" ? "none" : t.intentKind,
    lead: e,
    fired: t.firedAt !== void 0
  };
}
function Aa(t, e) {
  const i = Ws(e), n = t.paymentPickAt === void 0 ? -1 : Date.now() - t.paymentPickAt, r = t.paymentPick && n >= 0 && n < nt ? t.paymentPick : "none";
  if (r === "none" && i === "absent")
    return {};
  const s = t.firedAt === void 0 ? -1 : Date.now() - t.firedAt, o = t.paymentAtFire && s >= 0 && s < nt ? t.paymentAtFire : "none";
  return {
    payment_guess: o,
    payment_pick: r,
    payment_arrival: i,
    payment_match: o !== "none" && i !== "absent" && i !== "other" ? o === i : "n/a"
  };
}
const Ia = [
  [1e3, "lt1s"],
  [2e3, "1s_2s"],
  [5e3, "2s_5s"],
  [1e4, "5s_10s"],
  [2e4, "10s_20s"],
  [6e4, "20s_60s"],
  [3e5, "60s_300s"],
  [nt, "300s_1800s"]
];
function Pa(t) {
  if (t < 0)
    return "none";
  const e = Ia.find(([i]) => t < i);
  return e ? e[1] : "none";
}
const Or = {}, Dr = {}, Nr = {}, Ci = {}, Fr = {}, ba = {}, wa = ["commit", "wallet", "checkout_step", "frame", "cart"], Ca = ["vendor", "label", "brand", "frame", "submit", "name", "api", "selector"], Sa = 512;
function Ur(t) {
  return t === "commit" ? "intent_commit" : t === "checkout_step" ? "intent_checkout_step" : t === "cart" ? "intent_cart" : "intent_wallet";
}
function Kr(t) {
  return t === "intent_commit" ? Dr : t === "intent_checkout_step" ? Ci : t === "intent_cart" ? Fr : Nr;
}
const Ta = 1e3;
function Jt(t) {
  const e = Date.now() - t.t;
  return e >= 0 && e < Ta;
}
function Pt(t) {
  return typeof t.source == "string" && Ca.includes(t.source) ? t.source : void 0;
}
function Mr(t) {
  return [...new Set(V(t).map((i) => i.targetPageIdentifier))].some((i) => ro(t, i)) ? "left" : "before_entry";
}
const xr = 2e4;
function La(t) {
  const e = t.pathname;
  return typeof e == "string" && e.charAt(0) === "/" && e.length <= Sa ? R(e) : void 0;
}
const De = /* @__PURE__ */ new Set(), Qt = /* @__PURE__ */ new Set();
function ce(t) {
  if (t === Dr) return "intent_commit";
  if (t === Nr) return "intent_wallet";
  if (t === Ci) return "intent_checkout_step";
  if (t === Fr) return "intent_cart";
}
function Ge(t) {
  return ce(t) !== void 0;
}
function Ut(t, e = Date.now()) {
  t = R(t), W[W.length - 1]?.pathname !== t && (W.push({ pathname: t, since: e }), W.length > 8 && W.shift(), Qt.clear());
}
function bt(t) {
  return !t.isTargetingDisabled() && t.isForwardingAllowed() && Ei(t) && t.isKitReady() && t.isPreselectionEnabled() && Ze(t.accountId);
}
function ka(t, e) {
  const i = e.kind === "cart" ? vt(t) : V(t);
  new Set(i.map((r) => r.targetPageIdentifier)).forEach((r) => so(t, r, e.kind, e.t));
}
function Se(t) {
  return t === Or;
}
function Hr(t) {
  return bt(t) ? t.accountId : void 0;
}
function Vr(t) {
  const e = Date.now();
  return typeof t == "number" && Number.isFinite(t) && t <= e ? t : e;
}
function $r(t, e, i) {
  if (!e) return;
  const n = new Set(V(t).map((s) => s.targetPageIdentifier)), r = Vr(i);
  n.forEach((s) => oo(t, s, e, r));
}
const Ra = 1e3;
function wt(t, e, i, n, r = {}, s = !1) {
  const o = `${n}:${i}:${e.kind}${s ? ":wait" : ""}`;
  if (Qt.has(o)) return;
  Qt.add(o);
  const a = Pt(e);
  O(t, "skipped", "intent_observed", {
    intent_kind: e.kind,
    intent_route: i,
    ...a ? { intent_source: a } : {},
    has_email: Be(t, {}),
    has_identity: H(t.filteredUser),
    ...r
  });
}
function Zt(t, e, i, n, r, s = !1) {
  const o = e.accountId, a = Mr(o), c = _t(e), l = (E, k = s) => wt(e, i, a, r, { logged_in: c, ...E ? { cause: E } : {} }, k), u = i.kind === "cart", d = i.kind === "wallet" && !c && (s || !H(e.filteredUser));
  if (!u && !c && (s || l(), !d))
    return;
  const f = u ? vt(o) : V(o).filter((E) => E.cartIntent !== !0);
  if (f.length === 0) return l("cart_entry_only");
  if (f.length !== 1) return l("multiple_entries");
  if (n !== R(window.location.pathname) && !(u && Jt(i)))
    return l("path_changed");
  const _ = f[0];
  if (_.hosts && !_.hosts.includes(window.location.hostname) && K(o, n)?.targetPageIdentifier !== _.targetPageIdentifier)
    return l("unlisted_host", d);
  if (!H(e.filteredUser))
    return d && !s ? Da(t, e, i, n, r) : l("no_valid_identity");
  const h = Ur(i.kind), y = `${h}_off_entry`, { collected: A, missingKeys: S } = _e(e, Kr(h), _, !1), P = Lt(e, o, _.targetPageIdentifier, A);
  if (Oi(o, _.targetPageIdentifier, P, !u))
    return l("active_preselection");
  if (S.length > 0) return l("missing_attribute");
  if (!Be(e, A, _.targetPageIdentifier)) return l("no_strict_email");
  kt(
    e,
    o,
    _.targetPageIdentifier,
    A,
    "intent",
    Ye(y, _),
    h,
    Pt(i),
    { route: a, loggedIn: c, requireLogin: !u && !d }
  );
}
function Oa(t, e, i, n, r) {
  const s = (c) => wt(t, e, "entry", r, { cause: c });
  if (!H(t.filteredUser)) return s("no_valid_identity");
  const { collected: o, missingKeys: a } = _e(t, Ci, i, !1);
  if (a.length > 0) return s("missing_attribute");
  if (!Be(t, o, i.targetPageIdentifier)) return s("no_strict_email");
  kt(
    t,
    t.accountId,
    i.targetPageIdentifier,
    o,
    "intent",
    Ye("intent_checkout_step", i, n),
    "intent_checkout_step",
    Pt(e),
    { route: "entry", loggedIn: _t(t), requireLogin: !1 }
  );
}
function Da(t, e, i, n, r) {
  jr(t);
  const s = () => {
    t.identityWait = void 0;
    const a = e.getCurrentHost();
    bt(a) && Wr(a, o);
  }, o = {
    signal: i,
    clickPathname: n,
    visitKey: r,
    route: W[W.length - 1],
    timer: setTimeout(s, Math.max(0, i.t + xr - Date.now()))
  };
  t.identityWait = o;
}
function jr(t) {
  t.identityWait && clearTimeout(t.identityWait.timer), t.identityWait = void 0;
}
function Wr(t, e) {
  const i = Mr(t.accountId), n = { logged_in: _t(t), cause: "identity_wait_expired" };
  wt(t, e.signal, i, e.visitKey, n, !0);
}
function Na(t, e) {
  const i = t.identityWait;
  if (!i || !H(e.filteredUser) || (jr(t), !bt(e))) return;
  if (O(e, "identity_arrived", "pending_identity", {
    intent_kind: i.signal.kind,
    ...ht(i.signal.t)
  }), W[W.length - 1] !== i.route || i.clickPathname !== R(window.location.pathname) || Date.now() - i.signal.t >= xr) return Wr(e, i);
  Zt(t, e, i.signal, i.clickPathname, i.visitKey, !0);
}
function Fa(t, e, i) {
  if (!i || !wa.includes(i.kind) || typeof i.t != "number" || !Number.isFinite(i.t))
    return;
  const n = `${i.kind}:${i.t}${i.adds === !0 ? ":adds" : ""}`;
  if (De.has(n) || (De.add(n), De.size > 4096 && De.delete(De.values().next().value), !bt(e)) || i.kind === "cart" && vt(e.accountId).length === 0) return;
  ka(e.accountId, i);
  const r = N(e.filteredUser);
  i.kind === "cart" && i.adds === !0 && r !== null && ke(e.accountId) && Qs(e.accountId, i.t, r);
  const s = [...W].reverse().find((E) => E.since <= i.t), o = La(i) ?? s?.pathname;
  if (!o) return;
  const a = s && s.pathname === o ? s.since : 0, c = `${o}:${a}`, l = i.kind === "cart", u = i.kind === "commit" || i.kind === "wallet" || l, d = K(e.accountId, o);
  if (!d || (l ? d.cartIntent !== !0 : d.cartIntent === !0)) {
    u && Zt(t, e, i, o, c);
    return;
  }
  const f = window.location.pathname, _ = o === R(f);
  if (l && !_ && Jt(i)) {
    Zt(t, e, i, o, c);
    return;
  }
  const h = i.kind === "checkout_step" && d.checkoutStepIntent === !0;
  if (h && !_ && Jt(i)) {
    Oa(e, i, d, o, c);
    return;
  }
  if (!(u || h) || !_) {
    wt(e, i, "entry", c);
    return;
  }
  t.intentSource = Pt(i);
  const y = Ur(i.kind), A = (E) => (t.latestIntentFire = l ? void 0 : { pathname: R(f), t: i.t, userId: N(e.filteredUser), refire: E }, E), S = t.scheduledDispatch;
  if (S && R(S.pathname) === R(f)) {
    Ti(t), A((E) => Ni(t, E, S, "intent_released", y))(e);
    return;
  }
  const P = t.pending.find(
    (E) => R(E.pathname) === R(f)
  );
  if (P) {
    P.intentSeen = y, P.lateRefire = void 0;
    const { event: E, triggeringUserId: k, triggeredAt: D } = P, m = A(
      (b) => Te(t, b, E, f, k, D, y)
    );
    P.waitingFor === "intent" && (t.pending = t.pending.filter((b) => b !== P), m(e));
    return;
  }
  A(
    (E) => Te(t, E, Kr(y), f, void 0, i.t)
  )(e);
}
const Ct = 4, Ua = ["Auto Button Click", "Auto Link Click"], Ka = ["is_auto_button_click", "is_auto_link_click"];
function lt(t) {
  return t.EventDataType === Ct && Ua.includes(t.EventName ?? "") || Ka.some((e) => String(t.EventAttributes?.[e]) === "true");
}
function Ma(t, e) {
  const i = lt(e) ? Hr(t) : void 0;
  i && $r(
    i,
    Vs(e.EventAttributes),
    e.Timestamp
  );
}
function xa(t, e, i) {
  const n = Hr(e);
  if (!n) return;
  const r = $s(i), s = Ha(t, e, n, r, i?.t);
  $r(n, r, i?.t), s && (t.latestIntentFire = void 0, Gr(t, !0, () => s.refire(e)));
}
function Gr(t, e, i) {
  const n = t.lateRefire;
  t.lateRefire = e;
  try {
    i();
  } finally {
    t.lateRefire = n;
  }
}
function Ha(t, e, i, n, r) {
  const s = t.latestIntentFire;
  if (!s || !n) return;
  const o = Vr(r) - s.t, a = R(window.location.pathname);
  if (o < 0 || o > Ra || a !== s.pathname || N(e.filteredUser) !== s.userId) return;
  const l = t.pending.some((u) => R(u.pathname) === a) || t.scheduledDispatch !== void 0 && R(t.scheduledDispatch.pathname) === a ? void 0 : K(i, a);
  if (!(!l || l.cartIntent === !0 || !Wt(i, l.targetPageIdentifier)))
    return Va(l, ao(i, l.targetPageIdentifier), n) ? s : void 0;
}
function Va(t, e, i) {
  if (e === i) return !1;
  const n = Object.values(t.preselectAttributeDefaults ?? {}).some(
    (o) => v(o) && o.byPaymentPick !== void 0 && ct(o, e) !== ct(o, i)
  ), r = t.targetPageIdentifierAttribute === void 0 ? t.alternateTargetPageIdentifiers : void 0, s = (o) => (r ? yr(r, o) : void 0) ?? t.targetPageIdentifier;
  return n || s(e) !== s(i);
}
function pe(t, e) {
  return e.EventDataType === Ct && g(e.EventName) && !lt(e) && (t.triggerEventNames ?? []).includes(e.EventName);
}
const Yr = "rokt.preselecttrigger", ut = "preselectFormEmail", ei = "preselectSessionEmail", ti = "preselectBoundUser", ii = "preselectEntry";
function Ye(t, e, i) {
  const n = (i !== void 0 ? gr(e, i) : void 0) ?? e.pathname;
  return `${t}|${n}`;
}
function $a(t, e) {
  if (!t)
    return;
  const i = V(t), n = K(t, e), r = n?.intentLabels?.commit, s = [...new Set(i.flatMap((a) => a.intentSelectors?.commit ?? []))], o = [...new Set(i.flatMap((a) => a.intentSelectors?.checkoutStep ?? []))];
  if (!(s.length === 0 && o.length === 0 && !r))
    return {
      ...s.length > 0 ? { commit: s } : {},
      ...o.length > 0 ? { checkout_step: o } : {},
      ...r ? { commit_labels: r } : {},
      ...r && n?.checkoutStepIntent === !0 ? { step_beats_commit_labels: !0 } : {}
    };
}
function ja(t, e, i = window.location.pathname) {
  if (t.pending.some((r) => r.pathname === i && !Se(r.event)))
    return;
  const n = t.scheduledDispatch;
  n && n.pathname === i && !Se(n.event) || Te(t, e, Or, i);
}
function Wa(t, e) {
  return !t || !g(e) ? !1 : V(t).some((i) => (i.triggerEventNames ?? []).includes(e));
}
function xe(t) {
  return !Se(t) && !Ge(t) && t.EventDataType !== Ct;
}
function Ga(t, e) {
  const i = t.scheduledDispatch;
  return i && i.pathname === e && xe(i.event) ? !0 : t.pending.some((n) => n.pathname === e && xe(n.event));
}
function Si(t, e, i, n) {
  const r = i?.alternateTargetPageIdentifiers ? Ce(i, n) : void 0;
  return Cs(
    t,
    r !== void 0 && r !== i?.targetPageIdentifier ? `${e}@${r}` : e
  );
}
function Ya(t, e, i, n) {
  if (!t.isKitReady() || !t.isPreselectionEnabled() || !ki(t, i))
    return "waits";
  const { collected: r, missingKeys: s } = _e(t, e, i);
  if (s.length > 0)
    return "waits";
  const o = t.accountId || "", a = we(
    Si(o, R(n), i, r)
  );
  if (!a)
    return "now";
  const c = Lt(t, o, i.targetPageIdentifier, r);
  return a.byEvent || Ri(a.attributesDigest, c) ? "skipped" : "now";
}
function Ba(t, e, i) {
  t.pending = t.pending.filter((r) => r.pathname !== i);
  const n = e.accountId ? hi(e.accountId) : null;
  e.accountId && n && n.pathname === i && he(e.accountId);
}
function za(t, e, i, n = window.location.pathname) {
  const r = K(e.accountId, n);
  if (!r || !pe(r, i))
    return;
  const s = Ya(e, i, r, n);
  if (s === "now")
    Ba(t, e, n);
  else if (Ga(t, n) || s === "skipped" && t.scheduledDispatch?.pathname === n)
    return;
  Te(t, e, i, n);
}
function Xa(t, e) {
  return t ? V(t).some((i) => i.attributeKeys.includes(e)) : !1;
}
function qa() {
  return { pending: [] };
}
function Ti(t) {
  if (t.dispatchTimer === void 0)
    return;
  const e = t.scheduledDispatch;
  return clearTimeout(t.dispatchTimer), t.dispatchTimer = void 0, t.scheduledDispatch = void 0, e;
}
function Br(t, e) {
  return t === void 0 ? e : e === void 0 ? t : Math.min(t, e);
}
function Ie(t) {
  return Se(t) ? 0 : Ge(t) || t.EventDataType === Ct ? 2 : 1;
}
function zr(t, e) {
  const i = K(t.accountId, e.pathname);
  return !!i && _e(t, e.event, i).missingKeys.length > 0;
}
function Xr(t, e, i, n) {
  const r = t.pending.find((s) => s.pathname === n);
  return !!r && Ie(i) < Ie(r.event) && !(xe(i) && zr(e, r));
}
function Ja(t, e, i) {
  const n = t.scheduledDispatch;
  if (n?.pathname === i.pathname && (i.triggeringUserId === void 0 || i.triggeringUserId === n.heldForUserId) && (Ie(i.event) <= Ie(n.event) || xe(n.event) && zr(e, i))) {
    n.triggeredAt = Math.min(n.triggeredAt, i.triggeredAt ?? n.triggeredAt), n.intentSeen ?? (n.intentSeen = i.intentSeen ?? ce(i.event));
    return;
  }
  const r = t.pending.findIndex((o) => o.pathname === i.pathname), s = t.pending[r];
  if (!s || Ie(i.event) > Ie(s.event)) {
    oe(t, e, i);
    return;
  }
  t.pending[r] = {
    ...s,
    triggeredAt: Br(s.triggeredAt, i.triggeredAt),
    intentSeen: s.intentSeen ?? i.intentSeen ?? ce(i.event)
  };
}
function oe(t, e, i) {
  const n = t.pending.findIndex((r) => r.pathname === i.pathname);
  if (n >= 0) {
    if (Xr(t, e, i.event, i.pathname))
      return;
    const r = t.pending[n];
    t.pending[n] = {
      ...i,
      triggeredAt: Br(r.triggeredAt, i.triggeredAt),
      intentSeen: i.intentSeen ?? r.intentSeen ?? ce(r.event),
      ...t.lateRefire || r.lateRefire ? { lateRefire: !0 } : {}
    };
    return;
  }
  t.pending.push(t.lateRefire ? { ...i, lateRefire: !0 } : i);
}
function fe(t) {
  const e = t.attributeKeys;
  return e.find((i) => i.toLowerCase() === "email") ?? (t.readEmailInput === !0 ? e.find((i) => i.toLowerCase() === ir) : void 0);
}
function St(t) {
  return t.toLowerCase() === ir;
}
function He(t) {
  const e = N(t.filteredUser);
  return e === null ? null : `${e}:${_t(t)}`;
}
function Qa(t) {
  _o(He(t), t.formEmailOwner);
}
function Li(t, e, i = {}, n = () => !0, r = !0) {
  const s = e.toLowerCase(), o = new Set(
    [e, "email", "emailsha256", t.mappedEmailSha256Key].filter((u) => g(u) && u !== "").flatMap((u) => [u.toLowerCase(), u.toLowerCase() + Ai])
  ), a = t.getCurrentUser(), c = { ...t.getLocalSessionAttributes() };
  return r || delete c[e], [
    i,
    t.userAttributes,
    t.filteredUser?.getAllUserAttributes?.() ?? {},
    t.getUserIdentities(),
    a?.getAllUserAttributes?.() ?? {},
    a?.getUserIdentities?.().userIdentities ?? {},
    c
  ].some(
    (u) => Object.keys(u).some((d) => {
      const f = d.toLowerCase(), _ = L(u, d);
      return o.has(f) && !T(_) && (f !== s || n(_));
    })
  );
}
function qr(t) {
  return (e) => !g(e) || !er(e) && (t === void 0 || e.trim().toLowerCase() !== t.toLowerCase());
}
function Be(t, e, i) {
  return _r(t.getOutgoingAttributes(e, i), t.mappedEmailSha256Key);
}
function ze(t, e, i, n = {}, r) {
  return e.readEmailInput !== !0 ? "read_disabled" : hr(e, window.location.pathname) ? !t.isForwardingAllowed() || !t.isPreselectionPrivacyAllowed() || t.isTargetingDisabled() ? (nr(t.formEmailOwner), "privacy_blocked") : t.isEmailIdentityFiltered() ? "email_filtered" : Li(t, i, n, r) ? "partner_email" : void 0 : "off_route";
}
function Za(t, e, i, n) {
  const r = ze(t, e, i, n.EventAttributes ?? {});
  if (r) return r;
  const { emails: s, ambiguous: o, unfilled: a } = tr(!0);
  return s.size > 1 || o ? "multiple_emails" : s.size === 1 && St(i) ? "unhashed" : a ?? "no_field";
}
function ec(t, e, i) {
  const n = window.location.pathname, r = K(e.accountId, n), s = r && fe(r);
  return !!s && ni(t, n).length > 0 && ni(t, n).every(
    (o) => !ze(e, r, s, o.event.EventAttributes ?? {})
  ) && i.isTrusted === !0 && Zn(i.target);
}
function ni(t, e) {
  return [...t.scheduledDispatch?.pathname === e ? [t.scheduledDispatch] : [], ...t.pending.filter((n) => n.pathname === e)];
}
function Jr(t, e, i, n) {
  const r = fe(e);
  if (!r) return;
  const s = St(r), o = L(i, r), a = !T(o), c = n.EventAttributes ?? {};
  if (
    // A partner's hash never looks like an email, so it would read as malformed: it is never replaced.
    a && (s || !(g(o) && er(o))) || ze(t, e, r, c, a ? qr() : void 0)
  )
    return;
  const l = mi(), u = l && s ? _i(l, He(t), t.formEmailOwner) : l;
  if (u)
    return i[r] = u, { key: r, replaced: a };
}
function tc(t, e, i, n) {
  const r = window.location.pathname, s = K(e.accountId, r), o = s && fe(s), a = e.hashSha256, c = He(e), l = (f) => {
    if (f.isKitReady() && !f.isPreselectionEnabled()) return !1;
    const _ = ni(t, r), h = (y) => ze(f, s, o, y);
    return _.length === 0 ? !h() : _.every((y) => !h(y.event.EventAttributes ?? {}));
  };
  if (!o || !St(o) || !a || i.isTrusted !== !0 || !l(e) || !Zn(i.target))
    return !1;
  const u = mi();
  return !!u && yo(u, c, a, { keep: () => {
    const f = e.getCurrentHost();
    return He(f) === c && l(f);
  }, onHashed: n }, e.formEmailOwner);
}
function ic(t, e, i, n) {
  if (!St(e)) return !0;
  const r = K(t.accountId, window.location.pathname);
  if (!r || r !== n || ze(t, r, e)) return !1;
  const s = mi();
  return !!s && _i(s, He(t), t.formEmailOwner) === i;
}
function ki(t, e) {
  const i = fe(e);
  return H(t.filteredUser) || e.readEmailInput === !0 && !!i && Tt(t, e, {}).includes(i);
}
function Qr(t, e) {
  const i = Me(t.filteredUser), n = t.getCurrentUser(), r = Me(n), s = N(t.filteredUser), o = N(n), a = [...e.identityKeys ?? [], "email", "emailsha256"];
  t.mappedEmailSha256Key && a.push(t.mappedEmailSha256Key);
  const c = new Set(a.map((f) => f.toLowerCase())), l = n?.getAllUserAttributes?.() ?? {}, u = [t.userAttributes, l].some(
    (f) => Object.entries(f).some(
      ([_, h]) => c.has(_.toLowerCase()) && g(h) && h.length > 0
    )
  );
  let d = "no_identities";
  return t.filteredUser ? o !== null && s !== o ? d = "mpid_mismatch" : r.length > 0 && (d = "kit_user_lacks_identities") : d = "no_filtered_user", {
    identity_reason: d,
    kit_identity_types: ot(i),
    current_identity_types: ot(r),
    mpid_match: o === null ? "unknown" : s === o,
    identity_attribute_present: u
  };
}
function Tt(t, e, i) {
  const n = vr(t) ? e.widenedOptionalAttributeKeys ?? [] : [], r = new Set(
    [...e.optionalAttributeKeys ?? [], ...n].map((o) => o.toLowerCase())
  ), s = At(t, e, i);
  return e.attributeKeys.filter(
    (o) => !r.has(o.toLowerCase()) && T(L(i, o)) && L(s, o) === void 0
  );
}
function _e(t, e, i, n = !0) {
  const r = gs(
    t.filteredUser?.getAllUserAttributes?.() || {},
    t.perCallMappedNames
  ), s = new Set(i.identityKeys ?? []);
  let o;
  const a = {};
  for (const d of i.attributeKeys) {
    const f = t.getEventAttributeValue(e, d), _ = L(t.userAttributes, d);
    let h = !T(f) || Pr(t, i, d) ? f : T(_) ? L(r, d) : _;
    if (T(h) && s.has(d)) {
      o || (o = t.getUserIdentities());
      const y = L(o, d);
      h = g(y) && y !== "" ? y : void 0;
    }
    T(h) || (a[d] = h);
  }
  const c = i.targetPageIdentifierAttribute;
  if (c !== void 0) {
    const d = [e.EventAttributes ?? {}, t.userAttributes, r].map((f) => Et(f, c)).find((f) => !T(f));
    if (d !== void 0) {
      const f = c.toLowerCase(), _ = Object.keys(a).filter((h) => h.toLowerCase() === f);
      for (const h of _.length > 0 ? _ : [c])
        a[h] = d;
    }
  }
  const l = e.EventAttributes ?? {};
  for (const d of Object.keys(i.preselectAttributeDefaults ?? {})) {
    if (!T(t.getEventAttributeValue(e, d)))
      continue;
    const f = Object.keys(l).find(
      (_) => _.toLowerCase() === d.toLowerCase() && !T(l[_])
    );
    f !== void 0 && (a[f] = l[f]);
  }
  const u = n ? Jr(t, i, a, e) : void 0;
  return {
    collected: a,
    missingKeys: Zr(t, i, a),
    formEmail: u
  };
}
function Zr(t, e, i) {
  const n = { ...i };
  return ri(e, n, t.getLocalSessionAttributes()), Tt(t, e, n);
}
function nc(t, e, i, n) {
  return e ? Tt(t, e, i).includes(n) : T(L(i, n));
}
function rc(t, e, i) {
  const n = e.readEmailInput === !0 ? fe(e) : void 0;
  return n && Tt(t, e, i).includes(n) && !T(Et(t.getLocalSessionAttributes(), n)) ? n : void 0;
}
function ri(t, e, i, n = !1) {
  const r = t?.readEmailInput === !0 ? fe(t) : void 0;
  if (!r || !n && !T(L(e, r))) return;
  const s = Et(i, r);
  T(s) || (e[r] = s);
}
const es = /* @__PURE__ */ new WeakMap();
function sc(t) {
  return es.get(t);
}
const ts = /* @__PURE__ */ new WeakMap();
function oc(t) {
  return ts.get(t);
}
function ac(t, e, i) {
  i && es.set(e, i);
  const n = (s) => {
    i?.();
    const o = e[ut] ? "redacted" : s instanceof Error ? s.message : String(s);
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
const an = /* @__PURE__ */ new Map(), cn = /* @__PURE__ */ new Map();
function ln(t, e, i) {
  const n = t.get(e), r = { previous: i, earlier: n };
  return n && (n.later = r), t.set(e, r), r;
}
function un(t, e, i, n) {
  const { earlier: r, later: s } = i;
  if (s) {
    s.previous = i.previous, s.earlier = r, r && (r.later = s);
    return;
  }
  n(i.previous), r && (r.later = void 0), t.get(e) === i && (r ? t.set(e, r) : t.delete(e));
}
function Lt(t, e, i, n) {
  try {
    const r = at(e, i), s = r ? At(t, r, n) : void 0, o = qt(n, s), a = t.getOutgoingAttributes(n, i), c = Object.keys(a).sort().filter((m) => We(m, t.mappedEmailSha256Key) && !T(L(a, m))), l = (m) => Jo(m, t.mappedEmailSha256Key), u = [...new Set(c.filter(l).map((m) => m.toLowerCase()))].sort().map((m) => [m, !0]), d = [
      ...c.filter((m) => !l(m)).map((m) => [m, L(a, m)]),
      ...u
    ], f = Object.keys(r?.preselectAttributeDefaults ?? {}), _ = (m) => f.some((b) => b.toLowerCase() === m.toLowerCase()), h = {};
    for (const [m, b] of Object.entries(o))
      _(m) || (h[m] = l(m) ? !T(b) : b);
    for (const m of f) {
      const b = Object.keys(a).filter((C) => C.toLowerCase() === m.toLowerCase() && !T(a[C])).sort().map((C) => [C, a[C]]);
      b.length > 0 && (h[m] = l(m) ? !0 : b);
    }
    const y = JSON.stringify(h), A = [.../* @__PURE__ */ new Set([...r?.attributeKeys ?? [], ...Object.keys(o)])].filter((m) => !_(m) && !l(m)).sort().filter((m) => {
      const b = L(a, m);
      return b !== void 0 && b !== L(o, m);
    }).map((m) => [m, L(a, m)]), S = d.length > 0 ? `${y}|${JSON.stringify(d)}` : y, P = A.length > 0 ? `${S}>${JSON.stringify(A)}` : S, E = r?.alternateTargetPageIdentifiers ? Ce(r, n) : void 0, k = E !== void 0 && E !== i ? `${P}@${E}` : P, D = Cr(t.getPreselectFills(n, i) ?? s, a);
    return D ? { digest: te(`${k}#${D}`), unmarkedDigest: te(k) } : { digest: te(k) };
  } catch {
    return {};
  }
}
function Ri(t, e) {
  return t !== void 0 && e.digest !== void 0 && (t === e.digest || t === e.unmarkedDigest);
}
function Oi(t, e, i, n) {
  return Wt(t, e, i.digest, n) || i.unmarkedDigest !== void 0 && Wt(t, e, i.unmarkedDigest, n);
}
function is(t, e, i, n, r, s, o, a = !1, c, l = a, u, d, f, _ = !1, h) {
  if (!yi(t))
    return !1;
  const y = c ? { intent_kind: c.replace("intent_", "") } : {}, A = at(e, n), S = A?.targetPageIdentifierAttribute !== void 0, P = A && (S || A.alternateTargetPageIdentifiers) ? Ce(A, t.filterAttributes(r)) : n;
  if (P === void 0) {
    const B = A !== void 0 && Ce(A, r) !== void 0;
    return O(t, "missed", "no_target_page_identifier", {
      ...y,
      ...B ? { cause: "filtered" } : {}
    }), !1;
  }
  const E = A ? At(t, A, r) : {}, k = t.getOutgoingAttributes(r, n), D = A ? sa(A, k) : void 0;
  if (D)
    return O(t, "skipped", `skip_value:${D}`, y), !1;
  const m = Si(e, i, A, r), b = Lt(t, e, n, r), C = b.digest;
  if (c && Oi(e, n, b, c !== "intent_cart"))
    return O(t, "skipped", "active_preselection", y), !0;
  if (a && we(m)?.byEvent)
    return O(t, "skipped", "active_preselection"), !1;
  const F = C !== void 0 ? we(m) : null;
  if (C !== void 0) {
    if (Ri(F?.attributesDigest, b))
      return O(t, "skipped", "active_preselection", y), !0;
    Ss(
      m,
      C,
      l || !!c && we(m)?.byEvent === !0
    );
  }
  const ie = Object.keys(E).filter((B) => L(k, B) === E[B]);
  O(t, "fired", _ ? "intent_refire" : s, {
    identity_types: ot(Me(t.filteredUser)),
    ...u ? { email_source: "input" } : {},
    ...u?.replaced ? { email_replaced: !0 } : {},
    ...c ? {
      ...y,
      intent_route: f ? f.route : "entry",
      ...d ? { intent_source: d } : {},
      ...f ? { logged_in: f.loggedIn } : {}
    } : {},
    ...bi(t),
    ...ie.length > 0 ? { defaulted_keys: ie.join(",") } : {}
  });
  const w = `${e}:${n}`, $ = ln(
    an,
    w,
    io(
      e,
      n,
      C,
      c === "intent_cart",
      A ? Pi(A) ?? null : void 0
    )
  ), ee = C !== void 0 ? ln(cn, m, F) : void 0;
  let q = !1;
  const ge = () => {
    q || (q = !0, ee && un(
      cn,
      m,
      ee,
      (B) => Ts(m, B, C)
    ), un(
      an,
      w,
      $,
      (B) => no(e, n, B, C)
    ));
  }, M = A ? rc(t, A, r) : void 0, ne = {
    attributes: { ...r, [Yr]: o },
    preselect: !0,
    identifier: P,
    // The entry that fired travels with the call, so its defaults and cache keys never come from another entry whose
    // target value the call's identifier also matches.
    ...P !== n ? { [ii]: n } : {},
    omitUrl: !0,
    ...u ? {
      [ut]: {
        key: u.key,
        mpid: N(t.filteredUser),
        ...u.replaced ? { replaced: !0 } : {}
      }
    } : {},
    ...f ? { [ti]: { mpid: N(t.filteredUser), requireLogin: f.requireLogin } } : {},
    ...M ? { [ei]: M } : {}
  };
  return M && h && ts.set(ne, h), ac(t, ne, ge), !0;
}
function kt(t, e, i, n, r, s, o, a, c) {
  return is(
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
function cc(t, e) {
  if (!e.accountId || !e.isKitReady())
    return;
  const i = hi(e.accountId);
  if (!i)
    return;
  if (t.pending.some((o) => o.pathname === i.pathname)) {
    he(e.accountId);
    return;
  }
  if (!e.isPreselectionEnabled()) {
    he(e.accountId);
    return;
  }
  if (!H(e.filteredUser) || (he(e.accountId), N(e.filteredUser) !== i.mpid))
    return;
  const n = K(e.accountId, i.pathname);
  if (!n || n.targetPageIdentifier !== i.identifier)
    return;
  if (!i.byEvent && yt(e)) {
    O(e, "missed", "recovery_awaits_intent");
    return;
  }
  const r = Nn(i.attributes), s = Zr(e, n, r);
  if (s.length > 0) {
    for (const o of s)
      O(e, "missed", `missing_persisted_attribute:${o}`, bi(e));
    return;
  }
  kt(
    e,
    e.accountId,
    i.identifier,
    r,
    "recovered",
    Ye("recovered", n, i.pathname)
  );
}
function ns(t, e, i) {
  if (e.waitingFor !== "intent" || e.intentSeen)
    return !1;
  const n = K(t.accountId, e.pathname);
  return !!n && n === K(t.accountId, i);
}
function si(t, e) {
  vi(t) && O(t, "missed", "left_trigger_path", {
    waiting_for: e.waitingFor,
    has_identity: H(t.filteredUser),
    ...ht(e.triggeredAt)
  });
}
function Te(t, e, i, n = window.location.pathname, r, s = Date.now(), o) {
  const a = t.pending.filter((u) => u.pathname !== n);
  if (a.length > 0) {
    const u = e.accountId ? hi(e.accountId) : null;
    e.accountId && u && a.some((d) => d.pathname === u.pathname) && he(e.accountId), a.forEach((d) => {
      ns(e, d, n) ? t.intentWaitMovedWithin = K(e.accountId, n) : si(e, d);
    }), t.pending = t.pending.filter((d) => d.pathname === n);
  }
  const c = Ti(t), l = c !== void 0 && c.pathname === n && Se(c.event);
  if (c && !l) {
    const u = K(e.accountId, c.pathname);
    R(c.pathname) !== R(n) && u?.releaseHoldOnRouteChange ? (Ni(t, e, c, "hold_released_on_route_change"), t.pending = t.pending.filter((d) => d.pathname === c.pathname ? (si(e, d), !1) : !0)) : dn(e, c, n);
  }
  lc(t, e, i, n, r, s, l, o), l && t.scheduledDispatch === void 0 && dn(e, c, n);
}
function dn(t, e, i) {
  O(t, "missed", "hold_cancelled", {
    held_ms: Date.now() - e.heldAt,
    same_path: e.pathname === i
  });
}
function lc(t, e, i, n, r, s, o, a) {
  const c = t.pending.find((d) => R(d.pathname) === R(n));
  a ?? (a = ce(i) ?? c?.intentSeen ?? ce(c?.event));
  const l = { event: i, pathname: n, triggeringUserId: r, triggeredAt: s, intentSeen: a };
  if (e.isTargetingDisabled() || !e.isPreselectionPrivacyAllowed())
    return;
  const u = K(e.accountId, n);
  if (!u) {
    gc(e, n);
    return;
  }
  if (u.alternateTargetPageIdentifiers && !ce(i) && !pe(u, i) && ta(u, s), !(r !== void 0 && N(e.filteredUser) !== r)) {
    if (!a && !pe(u, i) && yt(e))
      return uc(t, e, l, u, c);
    if (!e.isKitReady())
      return dc(t, e, l, u);
    if (e.isPreselectionEnabled()) {
      if (Di(e, u, i), !ki(e, u)) {
        O(e, "missed", "no_valid_identity", Qr(e, u)), oe(t, e, { ...l, waitingFor: "identity" });
        return;
      }
      if (u.dispatchDelayMs !== void 0 && !pe(u, i) && !Ge(i) && !a)
        return fc(t, e, l, u.dispatchDelayMs, o);
      rs(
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
function uc(t, e, i, n, r) {
  const s = t.intentWaitMovedWithin === n;
  t.intentWaitMovedWithin = void 0;
  const o = s || r?.waitingFor === "intent" && r.awaitingIntentLogged === !0, a = e.isKitReady() && e.isPreselectionEnabled();
  oe(t, e, {
    ...i,
    // Bound to an identified shopper, as a timer hold is, so another user's click never sends
    // this page view's attributes. A guest stays unbound so signing in at checkout still fires.
    triggeringUserId: i.triggeringUserId ?? (H(e.filteredUser) ? N(e.filteredUser) : void 0),
    waitingFor: "intent",
    awaitingIntentLogged: o || a
  }), !o && a && O(e, "held", "awaiting_intent"), a && Di(e, n, i.event);
}
function dc(t, e, i, n) {
  const { event: r, pathname: s, intentSeen: o } = i;
  if (Xr(t, e, r, s))
    return;
  const a = [], c = N(e.filteredUser);
  if (e.accountId && c && H(e.filteredUser)) {
    const { collected: l, missingKeys: u, formEmail: d } = _e(e, r, n);
    if (u.length === 0 && !d) {
      const f = Nn(l);
      (pe(n, r) || !!o ? Qi(
        e.accountId,
        s,
        n.targetPageIdentifier,
        f,
        c,
        !0
      ) : Qi(e.accountId, s, n.targetPageIdentifier, f, c)) || a.push(pi("queued", "persist_failed"));
    }
  }
  oe(t, e, { ...i, storedDiagnostics: a, waitingFor: "launcher" });
}
function fc(t, e, i, n, r) {
  const { event: s, pathname: o, triggeredAt: a } = i, c = N(e.filteredUser), l = Math.min(n, Math.max(0, a + n - Date.now())), u = { event: s, pathname: o, heldAt: Date.now(), heldForUserId: c, triggeredAt: a };
  t.scheduledDispatch = u, r || O(e, "held", "dispatch_delay", { delay_ms: l }), t.dispatchTimer = setTimeout(() => {
    t.dispatchTimer = void 0, t.scheduledDispatch = void 0, Ni(t, e, u);
  }, l);
}
function Di(t, e, i) {
  if (!t.accountId) return;
  const n = fe(e), r = e.readEmailInput === !0 && !!n && (Li(t, n, i.EventAttributes ?? {}) || Jr(t, e, {}, i) !== void 0);
  qs(
    t.accountId,
    e.targetPageIdentifier,
    H(t.filteredUser) || r
  );
}
function gc(t, e) {
  const i = t.accountId;
  !i || t.isKitReady() && !t.isPreselectionEnabled() || V(i).forEach((n) => {
    fr(n).some((r) => zo(r, e)) && to(i, n.targetPageIdentifier);
  });
}
function Ni(t, e, i, n, r) {
  hc(
    t,
    e.getCurrentHost(),
    i.event,
    i.pathname,
    i.heldForUserId,
    i.triggeredAt,
    n,
    r ?? i.intentSeen
  );
}
function hc(t, e, i, n, r, s, o, a) {
  const c = K(e.accountId, n);
  if (!c || e.isTargetingDisabled() || !e.isPreselectionPrivacyAllowed())
    return;
  const l = { event: i, pathname: n, triggeringUserId: r, triggeredAt: s, intentSeen: a };
  if (!a && !pe(c, i) && !Ge(i) && yt(e)) {
    const u = e.isKitReady() && e.isPreselectionEnabled();
    oe(t, e, { ...l, waitingFor: "intent", awaitingIntentLogged: u }), u && O(e, "held", "awaiting_intent");
    return;
  }
  if (!e.isKitReady()) {
    oe(t, e, { ...l, waitingFor: "launcher" });
    return;
  }
  if (e.isPreselectionEnabled()) {
    if (!ki(e, c)) {
      O(e, "missed", "no_valid_identity", Qr(e, c)), oe(t, e, { ...l, waitingFor: "identity" });
      return;
    }
    N(e.filteredUser) === r && rs(t, e, i, n, c, r, s, o, a);
  }
}
function rs(t, e, i, n, r, s, o, a, c, l) {
  if (!e.isPreselectionPrivacyAllowed()) return;
  const { collected: u, missingKeys: d, formEmail: f } = _e(e, i, r), _ = { event: i, pathname: n, triggeringUserId: s, triggeredAt: o, intentSeen: c }, h = t.lastResolvedPageView, y = W[W.length - 1], A = R(n);
  if (Ge(i) && h && h.accountId === e.accountId && h.pathname === A && h.route === y && h.userId === N(e.filteredUser) && h.identifier === r.targetPageIdentifier && h.attributeKeys.some(
    (m) => r.attributeKeys.includes(m) && T(L(u, m))
  ))
    return;
  if (d.length > 0) {
    const m = Me(e.filteredUser), b = fe(r);
    for (const C of d)
      O(e, "missed", `missing_attribute:${C}`, {
        identity_types: ot(m),
        key_is_identity: m.some((F) => F.toLowerCase() === C.toLowerCase()),
        ...C === b ? { email_reason: Za(e, r, C, i) } : {},
        ...bi(e)
      });
    oe(t, e, { ..._, waitingFor: "attribute" });
    return;
  }
  const S = c ?? ce(i);
  if (S && !Be(e, u, r.targetPageIdentifier)) {
    t.noEmailLoggedPathname !== A && (t.noEmailLoggedPathname = A, O(e, "missed", "no_strict_email", {
      intent_kind: S.replace("intent_", ""),
      has_identity: H(e.filteredUser)
    })), oe(t, e, { ..._, intentSeen: S, waitingFor: "attribute" });
    return;
  }
  t.noEmailLoggedPathname = void 0, l && (t.pending = t.pending.filter((m) => m !== l));
  const P = pe(r, i), E = S ?? (P ? "event" : Se(i) ? "pathname" : "pageview"), k = s !== void 0 ? s : H(e.filteredUser) ? N(e.filteredUser) : void 0;
  is(
    e,
    e.accountId || "",
    R(n),
    r.targetPageIdentifier,
    u,
    a ?? (S ? "intent" : P ? "event_trigger" : "fired"),
    Ye(E, r, n),
    P && !S,
    S,
    P,
    f,
    S ? t.intentSource : void 0,
    void 0,
    t.lateRefire === !0,
    () => Ja(t, e, { ..._, triggeringUserId: k, waitingFor: "attribute" })
  ) && (xe(i) || P) && (t.lastResolvedPageView = {
    accountId: e.accountId,
    pathname: A,
    route: y,
    userId: N(e.filteredUser),
    identifier: r.targetPageIdentifier,
    attributeKeys: Object.keys(u)
  });
}
function fn(t, e, i = window.location.pathname) {
  t.cartPageViewPathname = R(i), ss(t, e, i);
}
function ss(t, e, i) {
  const n = ke(e.accountId);
  if (!n || t.cartPageViewPathname !== R(i) || // The cart entry's own route waits for its add-to-cart click, and another entry's route is a checkout step the
  // shopper reaches after the cart, where a call made for the cart page is rarely used.
  K(e.accountId, i) !== void 0 || !yi(e)) {
    t.cartPageViewPathname = void 0;
    return;
  }
  if (!e.isKitReady()) return;
  if (!e.isPreselectionEnabled()) {
    t.cartPageViewPathname = void 0;
    return;
  }
  const r = e.accountId;
  if (go(r, n.targetPageIdentifier, te(kr(i)))) {
    t.cartPageViewPathname = void 0;
    return;
  }
  const s = Lr(e, n.cartUserAttribute);
  if (!(Tr(s) || Zs(r, N(e.filteredUser))) || !H(e.filteredUser)) return;
  const a = Rr(s);
  if (a !== void 0 && uo(r, n.targetPageIdentifier, a, N(e.filteredUser)))
    return;
  const { collected: c, missingKeys: l } = _e(e, ba, n, !1);
  if (l.length > 0 || !Be(e, c, n.targetPageIdentifier)) return;
  t.cartPageViewPathname = void 0;
  const u = Lt(e, r, n.targetPageIdentifier, c), d = we(Si(r, n.targetPageIdentifier, n, c));
  Oi(r, n.targetPageIdentifier, u) || Ri(d?.attributesDigest, u) || kt(
    e,
    r,
    n.targetPageIdentifier,
    c,
    "fired",
    Ye("pageview_cart", n),
    void 0,
    void 0,
    { requireLogin: !1 }
  );
}
function pc(t, e, i = window.location.pathname) {
  if (cc(t, e), Na(t, e), t.cartPageViewPathname !== void 0 && ss(t, e, i), t.pending.length === 0)
    return;
  const n = t.pending;
  t.pending = [], n.forEach((r) => {
    const { event: s, pathname: o, storedDiagnostics: a, triggeringUserId: c, triggeredAt: l, waitingFor: u, intentSeen: d } = r, f = vi(e), _ = H(e.filteredUser), h = ht(l);
    if (f && u === "identity" && _ && O(e, "identity_arrived", "pending_identity", {
      ...h,
      on_trigger_path: o === i
    }), o !== i) {
      ns(e, r, i) ? t.intentWaitMovedWithin = K(e.accountId, i) : si(e, { waitingFor: u, triggeredAt: l });
      return;
    }
    if (u === "intent" && !d) {
      const y = K(e.accountId, o);
      if (y && yt(e)) {
        !r.awaitingIntentLogged && e.isKitReady() && e.isPreselectionEnabled() && (O(e, "held", "awaiting_intent"), Di(e, y, s), r.awaitingIntentLogged = !0), t.pending.push(r);
        return;
      }
    }
    f && a?.forEach((y) => e.logPlacementDiagnostic(y)), t.scheduledDispatch?.pathname !== o && Gr(
      t,
      r.lateRefire === !0,
      () => Te(t, e, s, o, c, l, d)
    );
  });
}
function mc() {
  return {
    context: null,
    lifecycle: "idle",
    recreateInFlight: null
  };
}
function _c(t, e) {
  t.context = {
    accountId: e.accountId,
    launcherOptions: { ...e.launcherOptions },
    legacyRoktExtensions: [...e.legacyRoktExtensions]
  };
}
function yc(t) {
  t.lifecycle = "attached";
}
function vc(t) {
  t.lifecycle !== "idle" && (t.lifecycle = "terminated");
}
function Ec(t) {
  t.lifecycle = "terminated";
}
function Ac(t) {
  t.context = null, t.lifecycle = "idle", t.recreateInFlight = null;
}
function Ic(t, e, i) {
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
const gn = "rokt:intent", hn = "LEAD_CAPTURE_SUBMITTED";
class Pc {
  constructor(e) {
    this.handlers = e, this.config = null, this.dispatchedForPageView = !1;
  }
  configure(e) {
    this.config = e, this.dispatchedForPageView = !1, this.detachListeners(), this.isIdentityCaptureBridgeEnabled(this.config) && (this.leadCaptureSubmittedListener = (i) => {
      const n = this.parseLeadCaptureSubmittedPayload(i);
      n && this.handlers.onLeadCaptureSubmitted(n);
    }, window.addEventListener(hn, this.leadCaptureSubmittedListener)), this.isExitIntentBridgeEnabled(this.config) && (this.exitIntentListener = (i) => this.handleExitIntentEvent(i), window.addEventListener(gn, this.exitIntentListener));
  }
  resetPageViewState() {
    this.dispatchedForPageView = !1;
  }
  dispose() {
    this.detachListeners(), this.config = null, this.dispatchedForPageView = !1;
  }
  detachListeners() {
    this.exitIntentListener && (window.removeEventListener(gn, this.exitIntentListener), this.exitIntentListener = void 0), this.leadCaptureSubmittedListener && (window.removeEventListener(hn, this.leadCaptureSubmittedListener), this.leadCaptureSubmittedListener = void 0);
  }
  isExitIntentBridgeEnabled(e) {
    return !!(e && e.enabled !== !1);
  }
  isIdentityCaptureBridgeEnabled(e) {
    if (!this.isExitIntentBridgeEnabled(e))
      return !1;
    const i = e ? e.identityCapture : void 0;
    return v(i) ? i.enabled === !0 : !1;
  }
  allowCustomUserAttributes(e) {
    const i = e ? e.identityCapture : void 0;
    return v(i) ? i.allowCustomUserAttributes === !0 : !1;
  }
  getAllowedUserAttributeKeys(e) {
    const i = e ? e.identityCapture : void 0;
    if (!v(i))
      return /* @__PURE__ */ new Set();
    const n = i.allowedUserAttributeKeys;
    if (!Array.isArray(n))
      return /* @__PURE__ */ new Set();
    const r = n.filter((s) => g(s)).map((s) => s.trim()).filter((s) => s.length > 0);
    return new Set(r);
  }
  extractExitIntentReason(e) {
    return e instanceof CustomEvent && e.detail && g(e.detail.reason) ? e.detail.reason : "unknown";
  }
  handleExitIntentEvent(e) {
    const i = this.extractExitIntentReason(e);
    if (this.dispatchedForPageView || !this.handlers.isKitReady() || !(i === "mouse-exit-top" || i === "scroll-up-fast" || i === "idle" || i === "leave-link"))
      return;
    this.dispatchedForPageView = !0;
    const r = this.config && v(this.config.attributes) ? this.config.attributes : {};
    this.handlers.onExitIntent(
      i,
      r
    ) || (this.dispatchedForPageView = !1);
  }
  parseLeadCaptureSubmittedPayload(e) {
    if (!(e instanceof CustomEvent) || !v(e.detail))
      return null;
    const i = e.detail;
    if (!v(i.body))
      return null;
    const n = i.body, r = g(n.email) ? n.email : void 0, s = g(n.mobile_number) ? n.mobile_number : void 0, o = {};
    g(r) && r.length > 0 && (o.email = r), g(s) && s.length > 0 && (o.mobile_number = s);
    const a = {}, c = this.allowCustomUserAttributes(this.config), l = this.getAllowedUserAttributeKeys(this.config);
    this.mergeLeadCaptureUserAttributes(
      a,
      v(n.userAttributes) ? n.userAttributes : null,
      c,
      l
    );
    const u = g(n.rclid) ? n.rclid : void 0;
    u && u.length > 0 && (a.rokt_rclid = u);
    const d = g(n.accountID) ? n.accountID : void 0;
    d && d.length > 0 && (a.rokt_account_id = d);
    const f = g(n.referralCreativeID) ? n.referralCreativeID : void 0;
    return f && f.length > 0 && (a.rokt_referral_creative_id = f), { identities: o, userAttributes: a };
  }
  isSafeLeadCaptureUserAttributeKey(e) {
    return e === "__proto__" || e === "constructor" || e === "prototype" ? !1 : /^[a-zA-Z0-9_.-]+$/.test(e);
  }
  isSupportedLeadCaptureUserAttributeValue(e) {
    return g(e) || typeof e == "number" || typeof e == "boolean" ? !0 : Array.isArray(e) ? e.every((i) => g(i)) : !1;
  }
  mergeLeadCaptureUserAttributes(e, i, n, r) {
    if (i)
      for (const [s, o] of Object.entries(i))
        !n || !r.has(s) || this.isSafeLeadCaptureUserAttributeKey(s) && this.isSupportedLeadCaptureUserAttributeValue(o) && (e[s] = o);
  }
}
const Je = ["noTargeting", "noFunctional", "doNotShareOrSell"], bc = { noTargeting: !1, noFunctional: !1, doNotShareOrSell: !1 }, Y = "Rokt", wc = 7, et = 181, Cc = "selectPlacements", Sc = ["paypalpayerid"], Tc = "Auto Button Click", Lc = "Auto Link Click", pn = "rokt_placement", kc = /^[a-z0-9-]+(\.[a-z0-9-]+)*$/, Rc = 500, Oc = "apps.roktecommerce.com", Dc = 0.1, Nc = "ThankYouPageJourney", Fc = "rokt-launcher", Uc = "rokt-thank-you-element", mn = "data-rokt-kit", Kc = "userIdentifiedInWorkspace", _n = 3, Mc = 2, xc = "page_events", Hc = "page_view_attributes", Vc = "mparticle_session_id", yn = "mparticle_device_id", Kt = "exit-intent", $c = [
  "3479519924056514560",
  "3484183287406608384",
  "3198447216177237634",
  "3292347205549055462"
], jc = "exit-intent-placement", Mt = "exitIntentOrigin", vn = 500, Fi = {
  UNKNOWN_ERROR: "UNKNOWN_ERROR",
  UNHANDLED_EXCEPTION: "UNHANDLED_EXCEPTION",
  IDENTITY_REQUEST: "IDENTITY_REQUEST",
  LOG_DELIVERY_FAILURE: "LOG_DELIVERY_FAILURE"
}, Ue = {
  ERROR: "ERROR",
  INFO: "INFO",
  WARNING: "WARNING"
}, Wc = "apps.rokt-api.com", Gc = "/v1/log", Yc = "/v1/errors", Bc = 10, zc = 200, Xc = ["active_time_on_site_ms", "total_time_on_site_ms"];
function p() {
  return window.mParticle;
}
function En(t, e) {
  const n = [Rt(t), "/wsdk/integrations/launcher.js"].join("");
  return !e || e.length === 0 ? n : n + "?extensions=" + e.join(",");
}
function An(t) {
  return [Rt(t), "/rokt-elements/rokt-element-thank-you.js"].join("");
}
function Rt(t) {
  const e = t !== void 0 ? t : Wc;
  return e.includes("://") ? e.replace(/\/+$/, "") : ["https://", e].join("");
}
function os(t, e, i) {
  if (t)
    return t.startsWith("http://") || t.startsWith("https://") ? t : "https://" + t;
  const r = e?.includes("://") && !/^https?:\/\//i.test(e) ? void 0 : e;
  return Rt(r) + i;
}
function In(t, e, i) {
  const n = document.getElementById(t);
  if (n)
    return n.hasAttribute(mn) ? null : (i?.onLoad && n.addEventListener("load", i.onLoad, { once: !0 }), i?.onError && n.addEventListener("error", i.onError, { once: !0 }), n);
  const r = document.head || document.body, s = document.createElement("script");
  return s.id = t, s.setAttribute(mn, ""), s.type = "text/javascript", s.src = e, s.async = !0, s.crossOrigin = "anonymous", s.fetchPriority = "high", i?.onLoad && (s.onload = i.onLoad), i?.onError && (s.onerror = i.onError), r.appendChild(s), null;
}
function Pn(t) {
  try {
    return new URL(t, window.location.href);
  } catch {
    return null;
  }
}
function bn(t) {
  if (!t)
    return "origin=unparseable extensions=";
  const e = (t.searchParams.get("extensions") ?? "").slice(0, zc);
  return `origin=${t.origin} extensions=${e}`;
}
function Ee(t) {
  if (!t)
    return [];
  const e = Fn(t);
  return e === void 0 ? (console.error("Settings string contains invalid JSON"), []) : e;
}
function wn(t) {
  const e = t ? Ee(t) : [], i = [], n = [];
  let r = !1;
  for (let s = 0; s < e.length; s++) {
    const o = e[s].value;
    o === "thank-you-journey" ? (r = !0, n.push(Nc)) : i.push(o);
  }
  return {
    roktExtensionsQueryParams: i,
    legacyRoktExtensions: n,
    loadThankYouElement: r
  };
}
async function qc(t, e) {
  const i = [];
  if (e)
    for (const n of t)
      i.push(e.use(n));
  return Promise.all(i);
}
function Cn(t) {
  if (!t)
    return {};
  const e = {};
  for (let i = 0; i < t.length; i++) {
    const n = t[i];
    e[n.jsmap] = n.value;
  }
  return e;
}
function Sn(t) {
  const e = {};
  if (!Array.isArray(t))
    return e;
  for (let i = 0; i < t.length; i++) {
    const n = t[i];
    if (!n || !g(n.value) || !g(n.map))
      continue;
    const r = n.value, s = n.map;
    e[r] || (e[r] = []), e[r].push({
      eventAttributeKey: s,
      conditions: Array.isArray(n.conditions) ? n.conditions : []
    });
  }
  return e;
}
function Tn(t, e, i) {
  return p().generateHash([t, e, i].join(""));
}
function Jc(t) {
  let n = "mParticle_wsdkv_" + p().getVersion() + "_kitv_" + "3.44.0";
  return t && (n += "_" + t), n;
}
function Ln(t) {
  return !!(t && $c.includes(t));
}
function oi(t) {
  const e = document.createElement("iframe");
  e.style.display = "none", e.setAttribute("sandbox", "allow-scripts allow-same-origin"), e.src = t, e.onload = function() {
    e.onload = null, e.parentNode && e.parentNode.removeChild(e);
  };
  const i = document.body || document.head;
  i && i.appendChild(e);
}
function kn(t, e) {
  const i = te(window.location.origin);
  if (Le._allowedOriginHashes.indexOf(i) === -1 || Math.random() >= Dc)
    return;
  const r = window.__rokt_li_guid__;
  if (!r || t && t.includes("://") && !/^https:\/\//i.test(t))
    return;
  const s = ui(window.location.href), o = "version=" + encodeURIComponent(e ?? "") + "&launcherInstanceGuid=" + encodeURIComponent(r) + "&pageUrl=" + encodeURIComponent(s), a = t ? Rt(t) : "https://apps.rokt.com";
  oi(a + "/v1/wsdk-init/index.html?" + o), oi(
    "https://" + Oc + "/v1/wsdk-init/index.html?" + o + "&isControl=true"
  );
}
function Qc() {
  return typeof window < "u" && !!window.location?.search?.toLowerCase().includes("mp_enable_logging=true");
}
function Zc() {
  if (typeof window > "u")
    return;
  const t = window.location?.href;
  return t ? ui(t) : void 0;
}
function el() {
  return typeof window < "u" ? window.navigator?.userAgent : void 0;
}
class as {
  constructor() {
    this._logCount = {};
  }
  incrementAndCheck(e) {
    const n = (this._logCount[e] || 0) + 1;
    return this._logCount[e] = n, n > Bc;
  }
}
class Ke {
  constructor(e, i, n, r, s) {
    this._reporter = "mp-wsdk";
    const o = e.isLoggingEnabled;
    this._integrationName = i || "", this._launcherInstanceGuid = n, this._accountId = r || null, this._rateLimiter = s || new as(), this._isEnabled = Qc() || o;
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
          code: r || Fi.UNKNOWN_ERROR,
          url: Zc(),
          deviceInfo: el(),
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
class Rn {
  constructor(e, i, n, r, s) {
    this._transport = new Ke(e, i, n, r, s), this._errorUrl = os(e?.errorUrl, e?.integrationDomain, Yc);
  }
  report(e) {
    if (!e) return;
    const i = e.severity || Ue.ERROR;
    this._transport.send(this._errorUrl, i, e.message, e.code, e.stackTrace);
  }
}
class On {
  constructor(e, i, n, r, s, o) {
    this._intentObserveLines = 0, this._transport = new Ke(e, n, r, s, o), this._placementDiagnosticTransport = new Ke(
      e,
      n,
      r,
      s
    ), this._preselectOutcomeTransport = new Ke(e, n, r, s), this._loggingUrl = os(e?.loggingUrl, e?.integrationDomain, Gc), this._errorReportingService = i;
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
      Ue.INFO,
      i.message,
      i.code,
      void 0,
      (n) => {
        if (this._errorReportingService) {
          const r = typeof n.statusCode == "number";
          this._errorReportingService.report({
            message: "LoggingService: Failed to send log: " + n.message,
            code: Fi.LOG_DELIVERY_FAILURE,
            severity: r ? Ue.ERROR : Ue.WARNING
          });
        }
      }
    );
  }
}
function tl(t, e) {
  const i = tt(window.location.href), n = t.EventAttributes?.title, r = g(n) ? n : void 0, s = Vn(t.EventAttributes, e) ? r : r || document.title, o = Ps(), a = t.ActiveTimeOnSite;
  return {
    pageUrl: i,
    sourceMessageId: t.SourceMessageId,
    timestamp: t.Timestamp,
    ...s ? { pageTitle: s } : {},
    ...o !== void 0 ? { canonicalUrl: o } : {},
    ...Number.isFinite(a) ? { activeTimeOnSite: a } : {}
  };
}
const re = class re {
  constructor() {
    this.name = Y, this.id = et, this.moduleId = et, this.isInitialized = !1, this.launcher = null, this.filters = {}, this.userAttributes = {}, this._perCallMappedNames = /* @__PURE__ */ new Set(), this.userIdentifiedInWorkspace = !1, this.testHelpers = null, this.placementEventMappingLookup = {}, this.placementEventAttributeMappingLookup = {}, this.integrationName = null, this.errorReportingService = null, this.loggingService = null, this._thankYouElementOnLoadCallback = null, this._isThankYouElementLoaded = !1, this._workspaceSearchInFlightPromise = null, this._launcherAttachState = mc(), this._exitIntentConfig = null, this._exitIntentWatcher = new Pc({
      isKitReady: () => this.isKitReady(),
      onExitIntent: (e, i) => this.handleExitIntent(e, i),
      onLeadCaptureSubmitted: (e) => this.applyIdentityCapturePayload(e.identities, e.userAttributes)
    }), this._exitIntentEnabledForAccount = !1, this._pendingInitWarnings = [], this._consentPrivacyWarnings = /* @__PURE__ */ new Set(), this._consentMappings = [], this._effectivePrivacyFlags = null, this._privacyControlLauncher = null, this._privacyControlUnsent = !1, this._isRefreshingConsentPrivacy = !1, this._hasDerivedPrivacyFlags = !1, this._isLauncherCreatedRestricted = !1, this._launcherBeforeCreation = null, this.accountId = null, this._preselectState = qa(), this._identityCallCount = 0, this._lastNonModifyCallCount = 0, this._isModifyIdentityCallInProgress = !1;
  }
  // Read by the core SDK on each click, before the click can move the route, so an entry's commit labels apply only on
  // its own pathnames.
  get checkoutIntentSelectors() {
    return $a(this.accountId, window.location.pathname);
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
    if (!e || !g(e.operator))
      return !1;
    const n = e.operator.toLowerCase(), r = e.attributeValue;
    return n === "exists" ? i !== null : i == null ? !1 : n === "equals" ? String(i) === String(r) : n === "contains" ? String(i).indexOf(String(r)) !== -1 : !1;
  }
  doesEventMatchRule(e, i) {
    if (!i || !g(i.eventAttributeKey))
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
      if (T(s))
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
      n = ui(window.location.href);
      const r = qi(), s = tl(e, i);
      r.push(s);
      const o = Math.min(r.length, xn), a = vs(r);
      if (a === 0) {
        const c = xt() ? "quota" : "ls_unavailable";
        this.loggingService?.log({
          message: `Rokt Kit: Failed to persist page view for ${n} [reason: ${c}]`,
          code: "PAGE_VIEW_CAPTURE_FAILED"
        });
      } else a < o && this.loggingService?.log({
        message: `Rokt Kit: Page view storage reduced from ${o} to ${a} record(s) under quota pressure [reason: quota_eviction]`,
        code: "PAGE_VIEW_QUOTA_EVICTION"
      });
    } catch (r) {
      const s = xt() ? "exception" : "ls_unavailable", o = r instanceof Error ? r.message : String(r);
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
      return Ii(this.accountId, e, i);
  }
  // The entry a speculative call was fired for, by the targetPageIdentifier its fire keys its records under.
  findFiredEntry(e) {
    if (this.isPreselectionEnabled())
      return at(this.accountId, e);
  }
  // What the speculative call for the entry keyed entryKey fills in over these attributes, the ones it was fired with.
  // An identity the call carries already holds its key, so a default never stands in for it.
  buildPreselectAttributeDefaults(e, i) {
    const n = this.findFiredEntry(e);
    if (!n)
      return;
    const r = At(this.buildPreselectHost(), n, i), s = this.filters || {};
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
      formEmailOwner: this,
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
      getLocalSessionAttributes: () => this.returnLocalSessionAttributes(),
      filterAttributes: (e) => this.filterPreselectAttributes(e),
      getPreselectFills: (e, i) => this.buildPreselectAttributeDefaults(i, e),
      mappedEmailSha256Key: this._mappedEmailSha256Key,
      perCallMappedNames: this._perCallMappedNames,
      isForwardingAllowed: () => this.isForwardingAllowed(),
      isCheckoutIntentActive: () => this.isCheckoutIntentActive(),
      isLinkIntentWithheld: () => this.isLinkIntentWithheld(),
      isEmailIdentityFiltered: () => this.isEmailIdentityFiltered(),
      hashSha256: this.coreHashSha256()
    };
  }
  coreHashSha256() {
    const e = p().Rokt;
    return j(e?.hashSha256) ? (i) => e.hashSha256(i) : void 0;
  }
  flushPendingPreselectDispatches() {
    pc(this._preselectState, this.buildPreselectHost());
  }
  isLauncherReadyToAttach() {
    return !!window.Rokt && j(window.Rokt.createLauncher);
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
    return n && e[n] && (i[re.EMAIL_SHA256_KEY] = e[n]), n && delete i[n], i;
  }
  logEventWithPrivateRuleAttributes(e, i, n, r) {
    const s = typeof p().getInstance == "function" ? p().getInstance() : void 0;
    if (s && typeof s._logEventWithForwardingRuleAttributes == "function") {
      s._logEventWithForwardingRuleAttributes(e, i, n, r);
      return;
    }
    p().logEvent(e, i, r);
  }
  logSelectPlacementsEvent(e) {
    if (!window.mParticle || typeof p().logEvent != "function" || !v(e))
      return;
    const i = p().EventType.Other, n = {}, r = Object.keys(e);
    for (let s = 0; s < r.length; s++)
      Sc.indexOf(r[s].toLowerCase()) === -1 && (n[r[s]] = e[r[s]]);
    p().logEvent(Cc, i, n);
  }
  setRoktSessionId(e) {
    if (!(!e || typeof e != "string"))
      try {
        const i = p().getInstance();
        i && j(i.setIntegrationAttribute) && i.setIntegrationAttribute(et, {
          roktSessionId: e
        });
      } catch {
      }
  }
  readMpSessionId() {
    const e = p()?.sessionManager, i = e?.getSessionId ?? e?.getSession;
    if (j(i))
      return i.call(e) || void 0;
  }
  readMpDeviceId() {
    if (!this.isDeviceIdDisabled())
      return p()?.getDeviceId?.() || void 0;
  }
  // The default instance's store, as on a page's own call: every Rokt kit attaches to mParticle.Rokt, the default
  // instance's manager, which adds core's timers from that store. Keep the keys and the empty check in step with
  // src/roktManager.ts.
  readTimeOnSite() {
    const e = p().getInstance?.()?._Store, i = e?.getTimeOnSite?.(), n = e?.getTotalTimeOnSite?.();
    return {
      ...i ? { active_time_on_site_ms: i } : {},
      ...n ? { total_time_on_site_ms: n } : {}
    };
  }
  attachLauncher(e, i, n = []) {
    _c(this._launcherAttachState, {
      accountId: e,
      launcherOptions: i || {},
      legacyRoktExtensions: n
    });
    const r = {
      accountId: e,
      ...i || {}
    };
    this.applyPrivacyFlagsToOptions(r, this._effectivePrivacyFlags || bc), this._isLauncherCreatedRestricted = this._effectivePrivacyFlags !== null, this._launcherBeforeCreation = this.launcher;
    let s;
    return this.isPartnerInLocalLauncherTestGroup() ? s = Promise.resolve(window.Rokt.createLocalLauncher(r)) : s = window.Rokt.createLauncher(r), s.then(async (o) => {
      await qc([...n], o), this.initRoktLauncher(o);
    }).catch((o) => {
      const a = this._launcherAttachState.lifecycle === "attached";
      if (Ec(this._launcherAttachState), !a) {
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
    return Ic(
      this._launcherAttachState,
      this.isLauncherReadyToAttach(),
      (e) => this.attachLauncher(e.accountId, e.launcherOptions, e.legacyRoktExtensions)
    );
  }
  initRoktLauncher(e) {
    window.Rokt && (window.Rokt.currentLauncher = e), this.launcher = e, this.refreshConsentPrivacy(), yc(this._launcherAttachState);
    const i = p().Rokt?.filters;
    i ? (!this.isInitialized && this.filters.filteredUser && (i.filteredUser = this.filters.filteredUser), this.filters = i, i.filteredUser ? this._workspaceSearchInFlightPromise = this.search(i.filteredUser) : console.warn("Rokt Kit: No filtered user has been set.")) : console.warn("Rokt Kit: No filters have been set."), this.isInitialized = !0, kn(this.domain, this.integrationName), p().Rokt.attachKit(this), this.pushExitIntentExtensionConfig(), this.flushPendingPreselectDispatches();
  }
  // Leaving the hook unset is what keeps History unpatched for workspaces that never
  // preselect. The core SDK reads onCheckoutIntent when it has a signal, so an account without
  // pre-selection entries never hears one.
  armPreselectPathnameTrigger() {
    Ut(window.location.pathname), this.onRouteChange = Ze(this.accountId) ? () => {
      this.refreshConsentPrivacy(), this.evaluatePreselectPathname();
    } : void 0, this.armPreselectEmailInputListener(), this.onCheckoutIntent = Ze(this.accountId) ? (e) => {
      try {
        this.refreshConsentPrivacy(), Fa(this._preselectState, this.buildPreselectHost(), e);
      } catch {
        return;
      }
    } : void 0, this.onPaymentPick = Ze(this.accountId) ? (e) => {
      try {
        this.refreshConsentPrivacy(), xa(this._preselectState, this.buildPreselectHost(), e);
      } catch {
        return;
      }
    } : void 0;
  }
  // A guest often types their email after the trigger page view has queued for want of one, so a
  // committed email input retries the queue. Only accounts with an entry that reads the form listen.
  armPreselectEmailInputListener() {
    this._preselectEmailInputListener && (document.removeEventListener("input", this._preselectEmailInputListener, !0), document.removeEventListener("change", this._preselectEmailInputListener, !0), document.removeEventListener("blur", this._preselectEmailInputListener, !0), this._preselectEmailInputListener = void 0), qo(this.accountId) && (this._preselectEmailInputListener = (e) => {
      if (this.refreshConsentPrivacy(), Yt(e), e.type !== "change") return;
      !tc(this._preselectState, this.buildPreselectHost(), e, () => {
        this.refreshConsentPrivacy(), this._preselectState.pending.length > 0 && this.flushPendingPreselectDispatches();
      }) && this._preselectState.pending.length > 0 && ec(this._preselectState, this.buildPreselectHost(), e) && this.flushPendingPreselectDispatches();
    }, document.addEventListener("input", this._preselectEmailInputListener, !0), document.addEventListener("change", this._preselectEmailInputListener, !0), document.addEventListener("blur", this._preselectEmailInputListener, !0));
  }
  // A core released without the check reads false, so its page views are judged by their marker alone.
  isAutoLogPageViewOn() {
    const e = p().Rokt;
    try {
      return j(e?.isAutoLogPageViewEnabled) && e.isAutoLogPageViewEnabled() === !0;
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
      return j(e?.isCheckoutIntentLive) && e.isCheckoutIntentLive() === !0;
    } catch {
      return !1;
    }
  }
  // True when the core SDK gives link clicks no checkout intent because this connection does not receive Auto Link
  // Click events. A core released without the check reads false, and turns intent off entirely in that case.
  isLinkIntentWithheld() {
    const e = p().Rokt;
    try {
      return j(e?.areAutoLinkClicksForwarded) && e.areAutoLinkClicksForwarded() === !1;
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
  // the cached hit, so it goes out only if nothing changed: same user, still allowed, no partner email has appeared,
  // filtered or not, and a hashed form email still the form's; for a form email that replaced a malformed one, a
  // malformed raw email or the same address doesn't count.
  getFormEmailDropCause(e, i, n, r, s) {
    if (!this.isForwardingAllowed()) return "forwarding_disallowed";
    if (this.isTargetingDisabledNow() || !this.isPreselectionPrivacyAllowedNow()) return "privacy_signal";
    if (String(this.filters?.filteredUser?.getMPID?.() ?? "") !== String(i ?? "")) return "user_changed";
    const o = r === void 0 ? void 0 : qr(r), a = this.buildPreselectHost();
    if (Li(a, e, {}, o, !1)) return "partner_email";
    if (!ic(a, e, n, s)) return "form_changed";
  }
  // Whether this connection filters out the Email identity, or the identity mapped to the hashed email.
  isEmailIdentityFiltered() {
    const e = this.userIdentityFilters || [];
    if (e.includes(wc))
      return !0;
    const i = this._mappedEmailSha256Key, n = p().IdentityType || {}, r = i ? Object.keys(n).find((o) => o.toLowerCase() === i) : void 0, s = r ? n[r] : void 0;
    return typeof s == "number" && e.includes(s);
  }
  evaluatePreselectPathname() {
    const e = window.location.pathname;
    Ut(e), e !== this._lastPreselectPathname && (this.isTargetingDisabled() || (this._lastPreselectPathname = e, ja(this._preselectState, this.buildPreselectHost(), e), fn(this._preselectState, this.buildPreselectHost(), e)));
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
    for (const r of Je)
      i[r] ? e[r] = !0 : Object.prototype.hasOwnProperty.call(n, r) ? e[r] = n[r] : delete e[r];
  }
  // Values match the flag names in any letter case; an unknown value is reported rather than dropped silently.
  parseConsentMappings(e) {
    if (!Array.isArray(e)) return [];
    const i = [];
    for (const n of e) {
      if (!n || !g(n.map) || !g(n.value)) continue;
      const r = n.value.trim().toLowerCase(), s = Je.find((a) => a.toLowerCase() === r);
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
      const h = n?.getConsentState?.()?.getGDPRConsentState?.() || {};
      for (const y of this._consentMappings)
        Object.prototype.hasOwnProperty.call(h, y.map) && h[y.map]?.Consented === !1 && (r[y.value] = !0);
      i?.replaceDerivedFlags?.(r), this._hasDerivedPrivacyFlags = this._consentMappings.length > 0;
    }
    const s = this.getInitPrivacyFlags(), o = {
      noTargeting: s.noTargeting || r.noTargeting || i?.getNoTargeting?.() === !0,
      noFunctional: s.noFunctional || r.noFunctional || i?.getNoFunctional?.() === !0,
      doNotShareOrSell: s.doNotShareOrSell || r.doNotShareOrSell || i?.getDoNotShareOrSell?.() === !0
    }, a = Je.some((h) => o[h] !== s[h]), c = this._effectivePrivacyFlags || s, l = !!this.launcher && this.launcher !== this._launcherBeforeCreation, u = this._isLauncherCreatedRestricted && l && this._privacyControlLauncher !== this.launcher;
    if (!a && !this._effectivePrivacyFlags && !u && !this._privacyControlUnsent || (this._effectivePrivacyFlags = a ? o : null, e)) return;
    c.noFunctional !== o.noFunctional && zi(o.noFunctional), (o.noFunctional || o.noTargeting) && !(c.noFunctional || c.noTargeting) && Xi(), this.isPageHistoryAllowed() || (Xe(), qe()), c.noTargeting !== o.noTargeting && this._exitIntentEnabledForAccount && (this.configureExitIntentBridge(this.getEffectiveExitIntentConfig(this.accountId)), this.launcher && this.pushExitIntentExtensionConfig());
    const d = n?.getMPID?.() ?? null;
    if (n && (c.noTargeting !== o.noTargeting || o.noTargeting !== s.noTargeting && this._noTargetingSyncedMpid !== d)) {
      this._noTargetingSyncedMpid = d;
      try {
        i?.syncNoTargetingAttribute?.(n);
      } catch (h) {
        this.warnConsentPrivacyOnce(
          "no_targeting_sync",
          `Rokt Kit: $NoTargeting sync failed: ${h instanceof Error ? h.message : String(h)}`
        );
      }
    }
    const f = this._launcherAttachState.context;
    f && this.applyPrivacyFlagsToOptions(f.launcherOptions, o);
    const _ = Je.some((h) => c[h] !== o[h]);
    this.launcher && (_ || this._privacyControlLauncher !== this.launcher) && this.sendPrivacyControl(this.launcher, o, l);
  }
  // A launcher marked as sent is never sent the same flags again, so it is marked only once the call is made,
  // and unmarked if the call fails, so the next refresh retries it.
  sendPrivacyControl(e, i, n) {
    if (n && (this._isLauncherCreatedRestricted = !1), !j(e.setPrivacyControl)) {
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
    return Ln(e) ? {
      identifier: jc,
      signals: {
        mouseExitTop: !0,
        scrollUpFast: !0,
        idle: !0
      }
    } : null;
  }
  applyExitIntentExtensionOverride(e, i) {
    return e ? i.includes(Kt) ? i : [...i, Kt] : i;
  }
  extractExitIntentIdentifier(e) {
    return e ? g(e.identifier) && e.identifier.length > 0 ? e.identifier : g(e.placementIdentifier) && e.placementIdentifier.length > 0 ? e.placementIdentifier : null : null;
  }
  applyIdentityCapturePayload(e, i) {
    const n = {}, r = e.email;
    g(r) && r.length > 0 && (n.email = r);
    const s = e.mobile_number;
    g(s) && s.length > 0 && (n.mobile_number = s);
    const o = p().Identity?.modify;
    if (j(o) && Object.keys(n).length > 0)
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
      r[Mt] = !0;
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
    const n = Pn(e.src), r = Pn(i), s = bn(n);
    this.loggingService?.log({
      message: `Rokt Kit: attached to a launcher script already on the page [${s}]`,
      code: "LAUNCHER_SCRIPT_ADOPTED"
    }), n?.href !== r?.href && this.loggingService?.log({
      message: `Rokt Kit: the launcher script on the page differs from the one the kit builds [expected ${bn(r)}] [actual ${s}]`,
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
    !this._exitIntentConfig || !j(window.Rokt?.setExtensionData) || window.Rokt.setExtensionData({
      [Kt]: this._exitIntentConfig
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
    const o = Ee(e.consentMappingSDK);
    this._consentMappings = this.parseConsentMappings(o), this._consentMappings.length && !j(p().getInstance?.()?._CookieConsentManager?.replaceDerivedFlags) && this.warnConsentPrivacyOnce(
      "core_derived_flags",
      "Rokt Kit: consent mapping is configured but this mParticle SDK version cannot apply it"
    ), this.refreshConsentPrivacy(!0);
    const a = this._effectivePrivacyFlags?.noFunctional === !0 || p().Rokt?.launcherOptions?.noFunctional === !0 || this.isDeviceIdDisabled();
    zi(a), a || this.isTargetingDisabled() ? Xi() : (Ls(), Os()), this.isPageHistoryAllowed() || (Xe(), qe());
    const c = e, l = c.accountId;
    this._identityCallCount = 0, this._lastNonModifyCallCount = 0, this._isModifyIdentityCallInProgress = !1, this._exitIntentEnabledForAccount = Ln(l);
    const u = this._exitIntentEnabledForAccount ? this.getEffectiveExitIntentConfig(l) : null;
    this._exitIntentEnabledForAccount ? this.configureExitIntentBridge(u) : this.configureExitIntentBridge(null), this.accountId = l || null;
    const d = this.accountId ? Bo(this.accountId, c.preselectionConfig) : void 0;
    this._perCallMappedNames = hs(
      Ee(c.placementAttributesMapping)
    ), this.userAttributes = this.withoutCarryDeniedAttributes(s), this.armPreselectPathnameTrigger(), this._onboardingExpProvider = c.onboardingExpProvider;
    const f = Ee(c.placementEventMapping);
    this.placementEventMappingLookup = Cn(f);
    const _ = Ee(
      c.placementEventAttributeMapping
    );
    this.placementEventAttributeMappingLookup = Sn(_), c.hashedEmailUserIdentityType && (this._mappedEmailSha256Key = c.hashedEmailUserIdentityType.toLowerCase()), this._workspaceIdSyncApiKey = g(c.workspaceIdSyncApiKey) ? c.workspaceIdSyncApiKey : void 0;
    const h = p().Rokt?.domain, { roktExtensionsQueryParams: y, legacyRoktExtensions: A, loadThankYouElement: S } = wn(
      c.roktExtensions
    ), P = this.applyExitIntentExtensionOverride(
      u,
      y
    ), E = {
      ...p().Rokt?.launcherOptions || {}
    };
    this._effectivePrivacyFlags && this.applyPrivacyFlagsToOptions(E, this._effectivePrivacyFlags), this.integrationName = Jc(E.integrationName), E.integrationName = this.integrationName, this.domain = h;
    const k = {
      loggingUrl: c.loggingUrl,
      errorUrl: c.errorUrl,
      integrationDomain: h,
      isLoggingEnabled: p().config?.isLoggingEnabled === !0
    }, D = new Rn(
      k,
      this.integrationName,
      window.__rokt_li_guid__,
      c.accountId
    ), m = new On(
      k,
      D,
      this.integrationName,
      window.__rokt_li_guid__,
      c.accountId
    );
    if (this.errorReportingService = D, this.loggingService = m, this._flushInitWarnings(), d && m.log({
      message: `Rokt Kit: preselectionConfig setting is invalid [reason=${d}], using the built-in preselection config`,
      code: "PRESELECT_CONFIG_INVALID"
    }), p()._registerErrorReportingService && p()._registerErrorReportingService(D), p()._registerLoggingService && p()._registerLoggingService(m), n)
      return this.testHelpers = {
        generateLauncherScript: En,
        generateThankYouElementScript: An,
        extractRoktExtensionConfig: wn,
        hashEventMessage: Tn,
        parseSettingsString: Ee,
        generateMappedEventLookup: Cn,
        generateMappedEventAttributeLookup: Sn,
        sendAdBlockMeasurementSignals: kn,
        createAutoRemovedIframe: oi,
        djb2: te,
        setAllowedOriginHashes: (b) => {
          re._allowedOriginHashes = b;
        },
        ReportingTransport: Ke,
        ErrorReportingService: Rn,
        LoggingService: On,
        RateLimiter: as,
        ErrorCodes: Fi,
        WSDKErrorSeverity: Ue,
        resetLauncherAttachState: () => Ac(this._launcherAttachState)
      }, this.attachLauncher(l, E), "Successfully initialized: " + Y;
    if (S && (p().Rokt.flushOnShoppableAdsReadyMessageQueue?.(this), In(Uc, An(h), {
      onLoad: () => {
        this._isThankYouElementLoaded = !0, this._thankYouElementOnLoadCallback && this._thankYouElementOnLoadCallback();
      },
      onError: (b) => {
        console.error("Error loading Rokt Thank You Element script:", b);
      }
    })), this.isLauncherReadyToAttach())
      this.attachLauncher(l, E, A);
    else {
      const b = En(h, P), C = In(Fc, b, {
        onLoad: () => {
          this.isLauncherReadyToAttach() ? (this.refreshConsentPrivacy(), this.attachLauncher(l, E, A)) : console.error("Rokt object is not available after script load.");
        },
        onError: (F) => {
          console.error("Error loading Rokt launcher script:", F);
        }
      });
      C && this.logAdoptedLauncherScript(C, b), this.captureTiming(re.PERFORMANCE_MARKS.RoktScriptAppended);
    }
    return "Successfully initialized: " + Y;
  }
  process(e) {
    if (this.refreshConsentPrivacy(), e.EventDataType === _n && Ut(window.location.pathname), !this.isTargetingDisabled()) {
      if (e.EventDataType === _n) {
        if (this._exitIntentEnabledForAccount && this._exitIntentWatcher.resetPageViewState(), this.isPageHistoryAllowed()) {
          const i = this.isAutoLogPageViewOn();
          As(this.loggingService, e.EventAttributes, i), this.capturePageView(e, i);
        } else
          Xe(), qe();
        Te(this._preselectState, this.buildPreselectHost(), e), fn(this._preselectState, this.buildPreselectHost());
      }
      lt(e) && Ma(this.buildPreselectHost(), e), Wa(this.accountId, e.EventName) && za(this._preselectState, this.buildPreselectHost(), e);
    }
    if (e.EventDataType === Mc && (Xe(), qe(), Ti(this._preselectState), this.accountId && (he(this.accountId), Ji(this.accountId), en(this.accountId))), !this.isKitReady())
      return "Kit not ready for forwarder: " + Y;
    if (j(p().Rokt?.setLocalSessionAttribute) && !lt(e) && (T(this.placementEventAttributeMappingLookup) || this.applyPlacementEventAttributeMapping(e), !T(this.placementEventMappingLookup))) {
      const i = Tn(e.EventDataType, e.EventCategory, e.EventName ?? "");
      this.placementEventMappingLookup[String(i)] && p().Rokt.setLocalSessionAttribute?.(this.placementEventMappingLookup[String(i)], !0);
    }
    return "Successfully sent to forwarder: " + Y;
  }
  setExtensionData(e) {
    if (!this.isKitReady()) {
      console.error("Rokt Kit: Not initialized");
      return;
    }
    window.Rokt.setExtensionData(e);
  }
  isCarryDenied(e) {
    return Dn(e) || this._perCallMappedNames.has(Ve(e));
  }
  withoutCarryDeniedAttributes(e) {
    return ps(e, this._perCallMappedNames);
  }
  // Core saves no order or payment key to the profile, except one the kit reads back from there itself: the account's
  // pre-selection cart attribute, a gate only, which no call ever sends on.
  isProfileKeptAttribute(e) {
    return g(e) && Ft(this.accountId, e);
  }
  setUserAttribute(e, i) {
    this.isCarryDenied(e) || (this.userAttributes[e] = i);
    const n = Ft(this.accountId, e);
    return n && this.forgetCartAdd(), (Xa(this.accountId, e) || We(e, this._mappedEmailSha256Key) || n) && this.flushPendingPreselectDispatches(), "Successfully set user attribute for forwarder: " + Y;
  }
  // The page's cart attribute or a logout replaces a remembered add-to-cart click. Under noTargeting, or for an account
  // that never remembers one, nothing is written to the device.
  forgetCartAdd() {
    this.refreshConsentPrivacy(), this.accountId && eo(this.accountId, !this.isTargetingDisabled() && ma(this.accountId));
  }
  removeUserAttribute(e) {
    return delete this.userAttributes[e], Ft(this.accountId, e) && this.forgetCartAdd(), "Successfully removed user attribute for forwarder: " + Y;
  }
  handleIdentityComplete(e, i) {
    return this.userAttributes = this.withoutCarryDeniedAttributes(e.getAllUserAttributes()), "Successfully called " + i + " for forwarder: " + Y;
  }
  onUserIdentified(e) {
    this._isModifyIdentityCallInProgress ? this._isModifyIdentityCallInProgress = !1 : (this._identityCallCount += 1, this._lastNonModifyCallCount = this._identityCallCount), this.refreshConsentPrivacy();
    const i = e;
    this.filters.filteredUser = i, Qa(this.buildPreselectHost()), this._workspaceSearchInFlightPromise = this.search(i);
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
        g(l) && l.length > 0 && (s[c] = l);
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
    return this._isModifyIdentityCallInProgress = !1, this._identityCallCount += 1, this._lastNonModifyCallCount = this._identityCallCount, this.userIdentifiedInWorkspace = !1, this._workspaceSearchInFlightPromise = null, this._workspaceLastSearchedIdentitiesKey = void 0, this.accountId && (he(this.accountId), Ji(this.accountId), en(this.accountId), this.forgetCartAdd()), this.handleIdentityComplete(e, "onLogoutComplete");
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
        new Promise((o) => setTimeout(o, vn))
      ]) : Promise.resolve();
      return Promise.all([n, s]).then(
        () => this._dispatchPlacements(e, i)
      );
    }
    if (this._workspaceSearchInFlightPromise) {
      const r = this._workspaceSearchInFlightPromise;
      return Promise.race([
        r,
        new Promise((s) => setTimeout(s, vn))
      ]).then(() => this._dispatchPlacements(e, i));
    }
    return this._dispatchPlacements(e);
  }
  // Whether a pre-selection call's identifier is still the value of its entry's targetPageIdentifierAttribute among the
  // attributes the workspace's attribute filter lets the call send. A call for an entry with a fixed
  // targetPageIdentifier always is. The entry is the one the fire named, else the one its identifier keys.
  isPreselectTargetAllowed(e, i) {
    const n = i.identifier, r = g(e) ? e : g(n) ? n : void 0, s = at(this.accountId, r);
    if (s?.targetPageIdentifierAttribute === void 0)
      return !0;
    const o = v(i.attributes) ? i.attributes : {};
    return Ce(s, this.filterPreselectAttributes(o)) === n;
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
    const n = { ...this.withoutCarryDeniedAttributes(this.userAttributes), ...e }, r = this.filterPreselectAttributes(n), s = this.returnUserIdentities(this.filters?.filteredUser || null), o = on(
      this.accountId,
      i ? qt(r, this.buildPreselectAttributeDefaults(i, e)) : r,
      this.findFiredEntry(i)
    );
    return {
      ...s,
      ...o,
      ...this.returnLocalSessionAttributes()
    };
  }
  withPreselectSessionEmail(e, i) {
    const n = this.returnLocalSessionAttributes(), r = {
      ...v(e.attributes) ? e.attributes : {},
      ...i?.readEmailInput === !0 ? n : {}
    };
    return ri(i, r, n, !0), r;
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
        (i) => g(i) && i !== ""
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
    const r = n?.getUserIdentities?.()?.userIdentities || {}, s = this._mappedEmailSha256Key, o = i[re.EMAIL_SHA256_KEY] || (s ? i[s] : void 0), a = [];
    return i.email && a.push([i.email, r.email]), o && a.push([o, s ? r[s] : void 0]), a.length === 0 ? !e.hasIdentities : a.every(([c, l]) => g(c) && c === l);
  }
  // Reports why a pre-selection call was dropped and undoes the records its fire wrote: a dropped call is not the
  // checkout's pre-selection, so it must not hold off the next fire.
  dropPreselect(e, i, n) {
    this.loggingService?.logPlacementDiagnostic(pi("missed", i, n)), e?.();
  }
  _dispatchPlacements(e, i) {
    this.refreshConsentPrivacy();
    const n = e ? sc(e) : void 0, r = e ? oc(e) : void 0;
    if (e?.preselect === !0 && !yi(this.buildPreselectHost())) {
      nr(this), n?.();
      return;
    }
    if (e?.[Mt] === !0 && this.isTargetingDisabled())
      return;
    const s = e?.[ut], o = e?.[ti], a = e?.[ii], c = g(a) ? a : g(e?.identifier) ? e.identifier : void 0, l = e?.preselect === !0 ? this.findFiredEntry(c) : void 0, u = e?.preselect === !0 ? e[ei] : void 0, d = { ...e };
    if (delete d[ei], delete d[ut], delete d[ti], delete d[ii], delete d[Mt], e = d, e.preselect === !0 && !this.isPreselectTargetAllowed(a, e))
      return this.dropPreselect(n, "no_target_page_identifier", { cause: "filtered" });
    if (o !== void 0) {
      const J = v(o) ? o : {}, ve = J.requireLogin !== !1;
      if (!this.isStillCurrentUser(String(J.mpid ?? ""), ve))
        return this.dropPreselect(n, ve ? "logged_in_dropped" : "user_changed_dropped");
    }
    const f = i !== void 0 && this.hasUserChangedSince(i), _ = f && i?.hasIdentities === !0;
    if (i && f && // A session email only ever adds a check: it is the page's, not proof the queued attributes are the new user's.
    (!this.mayGoOutForNewUser(i, v(e.attributes) ? e.attributes : {}) || !this.mayGoOutForNewUser(i, this.withPreselectSessionEmail(e, l)))) {
      if (e.preselect === !0)
        return this.dropPreselect(n, i.loggedIn ? "logged_in_dropped" : "user_changed_dropped");
      this.loggingService?.log({
        message: "Rokt Kit: Dropped a selectPlacements call whose user changed while it waited",
        code: "SELECT_PLACEMENTS_USER_CHANGED"
      }), n?.();
      return;
    }
    const h = v(s) ? s : void 0, y = h && g(h.key) ? h.key : void 0;
    if (y) {
      const J = L(e.attributes || {}, y), ve = h.replaced === !0 && g(J) ? J : void 0, Wi = this.getFormEmailDropCause(
        y,
        h.mpid,
        J,
        ve,
        l
      );
      if (Wi)
        return this.dropPreselect(n, "form_email_dropped", { cause: Wi });
    }
    const A = e.attributes || {}, S = this.withoutCarryDeniedAttributes(this.userAttributes), P = { ...S, ...A }, E = e.preselect === !0 ? this.readTimeOnSite() : void 0;
    E && (Xc.forEach((J) => delete P[J]), Object.assign(P, E));
    const k = this.filters || {}, D = k.userAttributeFilters || [], m = k.filteredUser || null, b = m ? m.getMPID() : null;
    let C;
    k ? k.filterUserAttributes ? C = k.filterUserAttributes(P, D) : C = P : (console.warn("Rokt Kit: No filters available, using user attributes"), C = P);
    const F = this.withoutCarryDeniedAttributes(C);
    y && (Object.prototype.hasOwnProperty.call(S, y) ? F[y] = S[y] : delete F[y]), this.userAttributes = F;
    const ie = this._onboardingExpProvider === "Optimizely" ? this.fetchOptimizely() : {}, w = this.returnUserIdentities(m), $ = this.returnLocalSessionAttributes(), ee = this.isPageHistoryAllowed(), q = ee ? Es(qi()) : [], ge = ee ? Is() : null, M = this.readMpSessionId(), ne = this.readMpDeviceId(), B = typeof e.identifier == "string" ? e.identifier : void 0, Ui = e.preselect !== !0 && this.isPreselectionEnabled() && pr(this.accountId) ? this.filterPreselectAttributes(Xo(S, A)) : {}, ye = e.preselect === !0 ? this.findFiredEntry(c) : this.findCacheConfigEntry(B, Ui), Re = e.preselect === !0 ? this.buildPreselectAttributeDefaults(c, A) : void 0, Ki = e.preselect === !0 ? on(
      this.accountId,
      qt(C, Re),
      ye
    ) : C, G = {
      ...w,
      ...Ki,
      ...ie,
      ...$,
      ...q.length ? { [xc]: JSON.stringify(q) } : {},
      ...ge ? { [Hc]: ge } : {},
      ...!_ && this.userIdentifiedInWorkspace ? { [Kc]: !0 } : {},
      ...M ? { [Vc]: M } : {},
      ...ne ? { [yn]: ne } : {},
      mpid: b
    };
    e.preselect === !0 && ri(l, G, $), this.isDeviceIdDisabled() && delete G[yn], e.preselect !== !0 && va(this.buildPreselectHost(), B, G, Ui);
    const Oe = Ki[Yr];
    if (e.preselect === !0 && g(Oe) && (Oe.indexOf("intent_") === 0 || Oe.indexOf("pageview_cart|") === 0) && !_r(G, this._mappedEmailSha256Key))
      return this.dropPreselect(n, "no_strict_email", { cause: "lost_before_dispatch" });
    if (g(u) && nc(this.buildPreselectHost(), l, G, u)) {
      this.dropPreselect(
        n,
        g(Oe) && Oe.indexOf("recovered|") === 0 ? `missing_persisted_attribute:${u}` : `missing_attribute:${u}`,
        { cause: "lost_before_dispatch" }
      ), r?.();
      return;
    }
    const Mi = oa(
      ye,
      Re,
      G,
      B
    ), xi = aa(ye, Re, G), Hi = ga(
      ye,
      G,
      e.preselect !== !0,
      Re
    );
    delete G[sn];
    const Vi = Cr(Re, G);
    Vi && (G[sn] = Vi);
    const cs = {
      ...e,
      attributes: G,
      ...ye ? { cacheMatchKeys: Sr(ye) } : {},
      ...Mi ? { cacheIdentityKeys: Mi } : {},
      ...xi ? { cacheMatchValues: xi } : {},
      ...Hi ? { cacheMatchTokens: Hi } : {}
    }, Ot = this.currentUserSnapshot(), Dt = i?.loggedIn && !f && !Ot.loggedIn ? { ...Ot, loggedIn: !0, identityCallCount: i.identityCallCount } : Ot, $i = this.launcher.selectPlacements(cs), ji = e.preselect === !0, ls = () => {
      if (!ji) {
        if (this.hasUserChangedSince(Dt) && (Dt.loggedIn || Dt.hasIdentities)) {
          this.loggingService?.log({
            message: "Rokt Kit: Skipped the selectPlacements event because its user changed before the selection resolved",
            code: "SELECT_PLACEMENTS_EVENT_USER_CHANGED"
          });
          return;
        }
        this.logSelectPlacementsEvent(G);
      }
    };
    return Promise.resolve($i).then((J) => {
      if (!ji)
        return this.trackPlacementEngagement(J), J?.context?.sessionId?.then((ve) => this.setRoktSessionId(ve));
    }).catch(() => {
    }).finally(ls), $i;
  }
  // Logs each press of a placement's response buttons, and each close, as an auto button click. The
  // placement's frame keeps its buttons and text from the page, so only the response kind goes out.
  trackPlacementEngagement(e) {
    if (!e || !j(e.on))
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
        Rc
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
        typeof a == "string" && a.length <= 253 && kc.test(a.toLowerCase()) ? a.toLowerCase() : void 0
      );
    });
  }
  // Checked when each click is logged, since the launcher calls back outside core's own gates.
  canLogPlacementClick() {
    return this.isCheckoutIntentActive() && this.isForwardingAllowed() && j(p().logEvent);
  }
  logPlacementEngagement(e, i) {
    if (!this.canLogPlacementClick())
      return;
    const n = {
      is_auto_button_click: !0,
      is_rokt_placement_click: !0,
      element: "button",
      type: "button",
      label_source: pn,
      hostname: window.location.hostname,
      rokt_response: i
    };
    this.logEventWithPrivateRuleAttributes(Tc, p().EventType.Other, n, {
      ...n,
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
      label_source: pn,
      hostname: window.location.hostname,
      link_type: "external"
    };
    i && (n.link_domain = i), this.logEventWithPrivateRuleAttributes(Lc, p().EventType.Other, n, {
      ...n,
      rokt_placement_id: e
    });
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
    return this.isKitReady() ? !e || !g(e) ? Promise.reject(new Error("Rokt Kit: Invalid extension name")) : this.launcher.use(e) : (console.error("Rokt Kit: Not initialized"), Promise.reject(new Error("Rokt Kit: Not initialized")));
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
    return this.isKitReady() ? (vc(this._launcherAttachState), this.launcher.terminate()) : (console.error("Rokt Kit: Not initialized"), Promise.resolve());
  }
  /**
   * Registers a callback to be invoked once rokt-thank-you-element.js becomes available.
   */
  onShoppableAdsReady(e) {
    this._isThankYouElementLoaded ? e() : this._thankYouElementOnLoadCallback = e;
  }
};
re._allowedOriginHashes = [-553112570, 549508659], re.PERFORMANCE_MARKS = {
  RoktScriptAppended: "mp:RoktScriptAppended"
}, re.EMAIL_SHA256_KEY = "emailsha256";
let Le = re;
function il() {
  return et;
}
function nl(t) {
  if (!t) {
    window.console.log("You must pass a config object to register the kit " + Y);
    return;
  }
  if (!v(t)) {
    window.console.log("'config' must be an object. You passed in a " + typeof t);
    return;
  }
  v(t.kits) ? t.kits[Y] = {
    constructor: Le
  } : (t.kits = {}, t.kits[Y] = {
    constructor: Le
  }), window.console.log("Successfully registered " + Y + " to your mParticle configuration");
}
typeof window < "u" && window.mParticle && p().addForwarder && p().addForwarder({
  name: Y,
  constructor: Le,
  getId: il
});
export {
  nl as register
};
//# sourceMappingURL=Rokt-Kit.esm.js.map
