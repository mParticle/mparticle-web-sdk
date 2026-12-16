const Fs = [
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
], Ai = ["paymentserviceprovider"], Ks = new Set(Fs), xs = /* @__PURE__ */ new Set([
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
function Cn(t) {
  return xs.has(String(t).toLowerCase());
}
function qe(t) {
  return String(t).toLowerCase().replace(/[^a-z0-9.]/g, "");
}
function Ln(t) {
  const e = qe(t);
  if (Ks.has(e))
    return !0;
  for (let n = 0; n < Ai.length; n++)
    if (e.indexOf(Ai[n]) === 0)
      return !0;
  return !1;
}
function sr(t) {
  return Ln(t) || Cn(t);
}
function Tn(t, e) {
  const n = {}, i = t || {}, r = Object.keys(i);
  for (let s = 0; s < r.length; s++) {
    const o = r[s];
    e(o) || (n[o] = i[o]);
  }
  return n;
}
function or(t) {
  return Tn(t, Cn);
}
function Gs(t, e) {
  return Tn(
    t,
    (n) => Ln(n) || !!e && e.has(qe(n))
  );
}
function Ws(t) {
  const e = /* @__PURE__ */ new Set();
  if (!Array.isArray(t))
    return e;
  const n = /* @__PURE__ */ new Map();
  for (let i = 0; i < t.length; i++) {
    const r = t[i];
    r && typeof r.map == "string" && typeof r.value == "string" && n.set(r.map, r.value);
  }
  return n.forEach((i, r) => {
    Ln(r) && e.add(qe(i));
  }), e;
}
function Hs(t, e) {
  return Tn(
    t,
    (n) => sr(n) || e.has(qe(n))
  );
}
function y(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
function h(t) {
  return typeof t == "string";
}
function D(t) {
  return typeof t == "function";
}
function ar(t) {
  try {
    return JSON.parse(t.replace(/&quot;/g, '"'));
  } catch {
    return;
  }
}
function S(t) {
  return t == null ? !0 : typeof t == "string" ? t.length === 0 : typeof t == "object" ? Object.keys(t).length === 0 : !1;
}
function O(t, e) {
  return Object.prototype.hasOwnProperty.call(t, e) ? t[e] : void 0;
}
function pt(t) {
  const e = cr(), n = e ? e(t, "full") : t, i = n.indexOf("#"), r = i === -1 ? "" : n.slice(i);
  return (i === -1 ? n : n.slice(0, i)).split("?")[0] + r.split("?")[0];
}
function On(t) {
  const e = cr();
  return e ? e(t, "report") : t.split(/[?#]/)[0];
}
function cr() {
  const t = window.mParticle;
  return t && typeof t._cleanUrl == "function" ? t._cleanUrl : void 0;
}
function re(t) {
  let e = 5381;
  for (let n = 0; n < t.length; n++)
    e = (e << 5) + e + t.charCodeAt(n), e = e & e;
  return e;
}
const A = "mp-rokt-kit", Pi = "__rokt_ls_probe__";
function bi() {
  const t = /* @__PURE__ */ new Map();
  return {
    getItem: (e) => t.get(e) ?? null,
    setItem: (e, n) => {
      t.set(e, n);
    },
    removeItem: (e) => {
      t.delete(e);
    }
  };
}
const de = /* @__PURE__ */ new Map();
let ke = null;
function wt() {
  de.forEach((t, e) => {
    t && !t() && de.delete(e);
  }), de.size || (ke = null);
}
function Vs(t, e, n) {
  e === void 0 ? (de.clear(), t && de.set("", null)) : t ? de.set(e, n ?? null) : de.delete(e), wt(), de.size && !ke && (ke = { local: bi(), session: bi() });
}
function js() {
  return wt(), ke !== null;
}
const ge = () => (wt(), ke?.local ?? window.localStorage), j = () => (wt(), ke?.session ?? window.sessionStorage);
function sn() {
  try {
    const t = ge();
    return t.setItem(Pi, "1"), t.removeItem(Pi), !0;
  } catch {
    return !1;
  }
}
function St(t, e = ge) {
  try {
    const n = e().getItem(t);
    return n === null ? null : JSON.parse(n);
  } catch {
    return null;
  }
}
function lr(t, e, n = ge) {
  try {
    return n().setItem(t, JSON.stringify(e)), !0;
  } catch {
    return !1;
  }
}
function on(t, e = ge) {
  try {
    e().removeItem(t);
  } catch {
  }
}
function wi() {
  on(A, () => window.localStorage), on(A, () => window.sessionStorage);
}
function Q(t, e, n = ge) {
  const i = St(t, n);
  return y(i) ? i[e] : void 0;
}
function te(t, e, n, i = ge) {
  const r = St(t, i), s = y(r) ? { ...r } : {};
  return s[e] = n, lr(t, s, i);
}
function ur(t, e, n) {
  Object.keys(e).length === 0 ? on(t, n) : lr(t, e, n);
}
function he(t, e, n = ge) {
  const i = St(t, n);
  if (!y(i) || !(e in i))
    return;
  const r = { ...i };
  delete r[e], ur(t, r, n);
}
function Te(t, e, n = ge) {
  const i = St(t, n);
  if (!y(i))
    return;
  const r = Object.keys(i).filter((o) => o.startsWith(e));
  if (r.length === 0)
    return;
  const s = { ...i };
  r.forEach((o) => delete s[o]), ur(t, s, n);
}
const kn = "pageViews", mt = "utmParams", dr = 25, $s = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"];
function fr(t) {
  return t.slice(-dr);
}
function Si() {
  const t = Q(A, kn);
  return Array.isArray(t) ? t.filter(y).map(Ys) : [];
}
function Ys(t) {
  return {
    ...t,
    ...h(t.pageUrl) ? { pageUrl: pt(t.pageUrl) } : {},
    ...h(t.canonicalUrl) ? { canonicalUrl: pt(t.canonicalUrl) } : {}
  };
}
function Bs(t) {
  const e = fr(t);
  for (let n = 0; n < e.length; n++) {
    const i = e.slice(n);
    if (te(A, kn, i))
      return i.length;
  }
  return 0;
}
function at() {
  he(A, kn);
}
function zs(t) {
  const e = fr(t);
  return e.map((n, i) => {
    const r = n.activeTimeOnSite, s = r !== void 0 && Number.isFinite(r), a = e[i + 1]?.activeTimeOnSite, c = a !== void 0 && Number.isFinite(a), u = s && c ? a - r : void 0;
    return {
      pageUrl: n.pageUrl,
      sourceMessageId: n.sourceMessageId,
      timestamp: n.timestamp,
      ...n.pageTitle !== void 0 ? { pageTitle: n.pageTitle } : {},
      ...n.canonicalUrl !== void 0 ? { canonicalUrl: n.canonicalUrl } : {},
      ...s ? { activeTimeOnSite: r } : {},
      ...u !== void 0 && u >= 0 ? { activeTimeOnPage: u } : {}
    };
  });
}
function gr(t, e = !1) {
  return e || !!t && t.is_auto_page_view === !0;
}
function qs(t, e, n = !1) {
  if (Q(A, mt) !== void 0)
    return;
  const i = gr(e, n), r = new URLSearchParams(window.location.search), s = {};
  for (const a of $s) {
    const c = i ? (e || {})[a] : r.get(a);
    h(c) && c && (s[a] = c);
  }
  if (Object.keys(s).length === 0)
    return;
  const o = Object.keys(s).join(", ");
  if (!te(A, mt, s)) {
    const a = sn() ? "quota" : "ls_unavailable";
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
function Xs() {
  const t = Q(A, mt);
  return y(t) ? t : null;
}
function ct() {
  he(A, mt);
}
function Js() {
  const e = document.querySelector('link[rel="canonical"]')?.href;
  if (e)
    return pt(e);
}
const Qs = 6e4, Rn = "activePreselect:";
function Zs(t) {
  return y(t) && typeof t.expiresAt == "number" && typeof t.attributesDigest == "number";
}
function eo(t, e) {
  return `${Rn}${t}:${e}`;
}
function Oe(t) {
  const e = Q(A, t, j);
  return Zs(e) && e.expiresAt > Date.now() ? e : null;
}
function to(t, e, n = !1) {
  te(
    A,
    t,
    { expiresAt: Date.now() + Qs, attributesDigest: e, ...n ? { byEvent: !0 } : {} },
    j
  );
}
function no(t, e, n) {
  const i = Oe(t);
  i && i.attributesDigest !== n || (e && e.expiresAt > Date.now() ? te(A, t, e, j) : he(A, t, j));
}
function lt(t) {
  Te(
    A,
    `${Rn}${t}:`,
    j
  );
}
function io() {
  Te(A, Rn);
}
const ro = 5 * 6e4, hr = "pendingPreselect:";
function so(t) {
  return y(t) && typeof t.expiresAt == "number" && h(t.pathname) && h(t.identifier) && y(t.attributes) && h(t.mpid);
}
function Dn(t) {
  return `${hr}${t}`;
}
function Nn(t) {
  const e = Dn(t), n = Q(A, e, j);
  return so(n) ? n.expiresAt <= Date.now() ? (he(A, e, j), null) : n : null;
}
function Ci(t, e, n, i, r, s = !1) {
  return te(
    A,
    Dn(t),
    {
      expiresAt: Date.now() + ro,
      pathname: e,
      identifier: n,
      attributes: i,
      mpid: r,
      ...s ? { byEvent: !0 } : {}
    },
    j
  );
}
function ae(t) {
  he(A, Dn(t), j);
}
function oo() {
  Te(A, hr);
}
const an = {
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
}, ao = /\b(?:gift cards?|store credit|rewards?|points?|balance|vouchers?|promo codes?|coupons?)\b/g, co = 12;
function lo(t) {
  return t.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().replace(/[^a-z]+/g, " ").trim();
}
function Xe(t) {
  if (typeof t != "string" || t.length > 128)
    return;
  const e = lo(t).replace(ao, " ").replace(/\s+/g, " ").trim();
  if (!e || e.split(" ").length > co)
    return;
  const n = Object.keys(an).filter((r) => an[r].test(e)), i = n.filter((r) => r !== "card");
  return i.length === 1 ? i[0] : i.length === 0 && n.length === 1 ? n[0] : void 0;
}
function Ct(t) {
  return typeof t == "string" && Object.prototype.hasOwnProperty.call(an, t);
}
const uo = "radio", fo = ["button", "role", "wallet"], go = ["label", "aria_label", "test_id", "element_id", "element_name"], ho = ["label", "aria_label"];
function po(t) {
  return !!t.label && t.label_source !== "heading" || !!t.aria_label;
}
function mo(t) {
  if (!t)
    return;
  const e = String(t.checked), n = t.type === uo;
  if (e === "false" || n && e !== "true" || t.type === "checkbox" || t.element === "link" || !n && t.type === void 0 && !fo.includes(String(t.element)))
    return;
  const i = !n && po(t) ? ho : go;
  for (const r of i) {
    const s = Xe(t[r]);
    if (s && (n || s !== "card"))
      return s;
  }
}
function _o(t) {
  if (Ct(t.family))
    return t.family;
  for (const e of Array.isArray(t.names) ? t.names : []) {
    const n = Xe(e);
    if (n)
      return n;
  }
}
const yo = ["paymenttype", "payment_type", "paymentmethod", "payment_method"];
function cn(t) {
  return yo.includes(t.toLowerCase());
}
function pr(t) {
  return typeof t == "string" && t.trim() !== "";
}
function vo(t) {
  const e = t ? Object.keys(t).find(cn) : void 0, n = e ? t[e] : void 0;
  return pr(n) ? Xe(n) ?? "other" : "absent";
}
const mr = "preselectArrival:", _r = "preselectTriggerAnyTab:", Lt = "preselectCartAdd:", yr = "preselectTargetPath:", vr = "preselectCartArrival:", Eo = 30 * 6e4, _t = 30 * 6e4, Io = 10080 * 6e4, Ao = 10080 * 6e4, ln = ["commit", "wallet", "frame", "checkout_step", "cart"], Po = [
  "triggeredAt",
  "identitySeenAt",
  "firedAt",
  "firedDigest",
  "arrivedAt",
  "nearMissAt",
  "paymentPickAt"
], bo = ["paymentPick", "paymentAtFire"];
function Z(t, e) {
  return `${mr}${t}:${e}`;
}
function Er(t, e) {
  return `${_r}${t}:${e}`;
}
function Je(t) {
  const e = Q(A, t, j), n = {};
  if (!y(e))
    return n;
  for (const i of Po)
    typeof e[i] == "number" && (n[i] = e[i]);
  typeof e.intentAt == "number" && ln.includes(e.intentKind) && (n.intentAt = e.intentAt, n.intentKind = e.intentKind);
  for (const i of bo)
    Ct(e[i]) && (n[i] = e[i]);
  return n.firedAt !== void 0 && e.firedByCart === !0 && (n.firedByCart = !0), n;
}
function Ee(t, e) {
  return te(A, t, e, j);
}
function pe(t) {
  const e = Je(t);
  return e.arrivedAt === void 0 ? e : e.paymentPick !== void 0 && e.paymentPickAt !== void 0 && e.paymentPickAt > e.arrivedAt ? { paymentPick: e.paymentPick, paymentPickAt: e.paymentPickAt } : {};
}
function wo(t, e, n) {
  const i = Z(t, e), r = pe(i), s = Date.now();
  Ee(i, {
    ...r,
    triggeredAt: r.triggeredAt ?? s,
    ...n ? { identitySeenAt: r.identitySeenAt ?? s } : {}
  }), te(A, Er(t, e), {
    triggeredAt: s
  });
}
function So(t, e) {
  const n = Q(A, Er(t, e));
  return !y(n) || typeof n.triggeredAt != "number" ? !1 : ee(n.triggeredAt, Eo);
}
function Co(t, e, n) {
  const i = `${Lt}${t}`, r = Q(A, i), s = y(r) ? r.addedAt ?? r.forgottenAt : void 0;
  typeof s == "number" && e <= s || te(A, i, { addedAt: e, mpid: n });
}
function Lo(t, e) {
  const n = `${Lt}${t}`, i = Q(A, n);
  if (!y(i))
    return !1;
  const r = typeof i.addedAt == "number" ? i.addedAt : void 0, s = r ?? i.forgottenAt;
  return typeof s != "number" ? !1 : ee(s, Io) ? r !== void 0 && e !== null && i.mpid === e : (he(A, n), !1);
}
function To(t, e) {
  const n = `${Lt}${t}`;
  e ? te(A, n, { forgottenAt: Date.now() }) : he(A, n);
}
function Oo(t, e) {
  const n = Z(t, e), i = Je(n);
  i.arrivedAt !== void 0 || i.nearMissAt !== void 0 || Ee(n, { ...i, nearMissAt: Date.now() });
}
function ko(t, e, n, i = !1, r) {
  const s = Z(t, e), o = pe(s), a = o.firedAt !== void 0 && ee(o.firedAt) ? {
    firedAt: o.firedAt,
    ...o.firedDigest !== void 0 ? { firedDigest: o.firedDigest } : {},
    ...o.firedByCart ? { firedByCart: !0 } : {},
    ...o.paymentAtFire !== void 0 ? { paymentAtFire: o.paymentAtFire } : {}
  } : void 0, c = r !== void 0 ? r ?? void 0 : o.paymentPick !== void 0 && o.paymentPickAt !== void 0 && ee(o.paymentPickAt) ? o.paymentPick : void 0;
  return Ee(
    s,
    Ir(o, {
      firedAt: a && !(a.firedByCart && !i) ? a.firedAt : Date.now(),
      firedDigest: n,
      ...i ? { firedByCart: !0 } : {},
      paymentAtFire: c
    })
  ), a;
}
function Ro(t, e, n, i) {
  const r = Z(t, e), s = pe(r);
  s.firedAt === void 0 || s.firedDigest !== i || Ee(r, Ir(s, n));
}
function Ir(t, e) {
  const n = { ...t };
  return delete n.firedAt, delete n.firedDigest, delete n.firedByCart, delete n.paymentAtFire, e ? {
    ...n,
    firedAt: e.firedAt,
    ...e.firedDigest !== void 0 ? { firedDigest: e.firedDigest } : {},
    ...e.firedByCart ? { firedByCart: !0 } : {},
    ...e.paymentAtFire !== void 0 ? { paymentAtFire: e.paymentAtFire } : {}
  } : n;
}
function Do(t, e) {
  const n = pe(Z(t, e));
  return n.triggeredAt === void 0 ? !1 : ee(n.triggeredAt);
}
function un(t, e, n, i = !1) {
  const r = pe(Z(t, e));
  return r.firedAt === void 0 || i && r.firedByCart || n !== void 0 && r.firedDigest !== void 0 && r.firedDigest !== n ? !1 : ee(r.firedAt);
}
function No(t, e, n, i) {
  const r = Z(t, e), s = pe(r);
  if (s.intentAt !== void 0 && s.intentKind !== void 0 && ee(s.intentAt)) {
    const o = ln.indexOf(s.intentKind), a = ln.indexOf(n);
    if (o < a || o === a && s.intentAt >= i)
      return;
  }
  Ee(r, { ...s, intentAt: i, intentKind: n });
}
function ee(t, e = _t) {
  const n = Date.now() - t;
  return n >= 0 && n < e;
}
function Mo(t, e, n, i) {
  const r = Z(t, e), s = Je(r);
  s.arrivedAt !== void 0 && i <= s.arrivedAt || s.paymentPickAt !== void 0 && s.paymentPickAt > i || Ee(r, { ...s, paymentPick: n, paymentPickAt: i });
}
function Uo(t, e) {
  const n = pe(Z(t, e));
  return n.firedAt !== void 0 && ee(n.firedAt) ? n.paymentAtFire : void 0;
}
function Li(t, e, n) {
  const i = pe(Z(t, e));
  return i.paymentPick !== void 0 && i.paymentPickAt !== void 0 && ee(i.paymentPickAt) && (n === void 0 || i.paymentPickAt >= n) ? i.paymentPick : void 0;
}
function Fo(t, e) {
  const n = Z(t, e), i = Je(n);
  if (i.arrivedAt !== void 0)
    return;
  const r = { ...i, arrivedAt: Date.now() };
  if (delete r.paymentPick, delete r.paymentPickAt, !!Ee(n, r))
    return i;
}
function Ar(t, e) {
  return `${vr}${t}:${e}`;
}
function Ko(t, e, n, i) {
  const r = Ar(t, e);
  if (n === void 0 || i === null) {
    he(A, r, j);
    return;
  }
  te(
    A,
    r,
    { arrivedAt: Date.now(), cartDigest: n, mpid: i },
    j
  );
}
function xo(t, e, n, i) {
  const r = Q(
    A,
    Ar(t, e),
    j
  );
  if (!y(r) || typeof r.arrivedAt != "number" || r.cartDigest !== n || i === null || r.mpid !== i)
    return !1;
  const { firedAt: s } = Je(Z(t, e)), o = Q(A, `${Lt}${t}`), a = y(o) && typeof o.addedAt == "number" && o.mpid === i ? o.addedAt : void 0;
  return ee(r.arrivedAt) && !(s !== void 0 && s >= r.arrivedAt) && !(a !== void 0 && a >= r.arrivedAt);
}
function Go(t, e, n) {
  te(A, `${yr}${t}:${e}`, {
    pathDigest: n,
    learnedAt: Date.now()
  });
}
function Wo(t, e, n) {
  const i = Q(
    A,
    `${yr}${t}:${e}`
  );
  return !y(i) || i.pathDigest !== n || typeof i.learnedAt != "number" ? !1 : ee(i.learnedAt, Ao);
}
function ut(t) {
  Te(
    A,
    `${mr}${t}:`,
    j
  ), Te(
    A,
    `${vr}${t}:`,
    j
  ), Te(A, `${_r}${t}:`);
}
function Mn(t, e, n = {}) {
  const i = {
    fired: "PRESELECT_FIRED",
    missed: "PRESELECT_MISSED",
    queued: "PRESELECT_QUEUED",
    skipped: "PRESELECT_SKIPPED",
    held: "PRESELECT_HELD",
    identity_arrived: "PRESELECT_IDENTITY_ARRIVED",
    arrived: "PRESELECT_ARRIVED"
  }, r = Object.entries(n).map(([s, o]) => ` [${s}=${o}]`).join("");
  return {
    message: `Rokt Kit: preselect ${t} [reason=${e}]${r}`,
    code: i[t]
  };
}
function Tt(t) {
  return t === void 0 ? {} : { since_trigger_ms: Date.now() - t };
}
const Pr = /^[^\s@]+@[^\s@]+\.(?:[a-zA-Z]{2,}|xn--[a-zA-Z0-9-]+|[^\s@.\x00-\x7F]{2,})$/, br = 254;
function yt(t) {
  return t.length <= br && Pr.test(t);
}
const ue = /* @__PURE__ */ new WeakSet(), He = /* @__PURE__ */ new WeakSet(), Ce = /* @__PURE__ */ new WeakSet(), Ve = /* @__PURE__ */ new WeakSet(), dn = /* @__PURE__ */ new WeakSet(), Ti = /* @__PURE__ */ new WeakSet();
function vt(t) {
  if (!(t instanceof HTMLInputElement)) return !1;
  const e = t.type;
  return e === "text" || e === "email" || t.getAttribute("autocomplete") === "email" && e !== "hidden" && e !== "password";
}
function fn(t) {
  const e = t.target;
  if (!(e instanceof HTMLInputElement)) return;
  if (t.type === "blur" || t.type === "focusout") {
    if (t.isTrusted !== !0) return;
    !vt(e) || !He.has(e) ? (ue.delete(e), Ce.delete(e)) : ue.has(e) || Ve.add(e);
    return;
  }
  const n = !Ti.has(t);
  if (Ti.add(t), t.isTrusted !== !0) {
    dn.add(e), ue.delete(e), He.delete(e), Ce.delete(e), Ve.delete(e);
    return;
  }
  if (n && dn.delete(e), !vt(e)) {
    ue.delete(e), He.delete(e), Ce.delete(e), Ve.delete(e);
    return;
  }
  n && (Ce.add(e), Ve.delete(e), e.addEventListener("input", fn, !0), e.addEventListener("change", fn, !0), t.type === "change" ? (ue.add(e), He.add(e)) : ue.delete(e));
}
function wr(t) {
  return vt(t) && (t.type === "email" || t.getAttribute("autocomplete") === "email" || yt(t.value.trim()));
}
function Sr(t) {
  return !yt(t.trim());
}
function Ho(t) {
  return t.type === "email" || t.getAttribute("autocomplete") === "email" || t.value.includes("@");
}
function Vo(t) {
  return Ho(t) || He.has(t) && !ue.has(t) && !(Ve.has(t) && t !== document.activeElement);
}
function Cr(t) {
  const e = /* @__PURE__ */ new Map(), n = [];
  let i = 0, r = !1;
  document.querySelectorAll("input").forEach((a) => {
    if (!vt(a)) return;
    const c = ue.has(a), u = Ce.has(a);
    if (!c) {
      u && Vo(a) && (i += 1), t && n.push(a);
      return;
    }
    const l = a.value.trim();
    yt(l) ? e.has(l.toLowerCase()) || e.set(l.toLowerCase(), l) : l.length > br && Pr.test(l) && (r = !0);
  });
  const s = e.size > 0 && (i > 0 || r);
  let o;
  return t && !s && e.size === 0 && n.forEach((a) => {
    const c = a.value.trim();
    yt(c) && (dn.has(a) ? o = "untrusted_fill" : o !== "untrusted_fill" && (Ce.has(a) || a === document.activeElement ? o = "uncommitted_fill" : o !== "uncommitted_fill" && (o = "unseen_fill")));
  }), { emails: e, ambiguous: s, unfilled: o };
}
function Un() {
  const { emails: t, ambiguous: e } = Cr(!1);
  return t.size === 1 && !e ? t.values().next().value : void 0;
}
const Lr = "emailsha256", jo = /^[0-9a-f]{64}$/, Oi = /* @__PURE__ */ new WeakMap(), Ot = {};
function kt(t) {
  const e = Oi.get(t) ?? {};
  return Oi.set(t, e), e;
}
function Tr(t = Ot) {
  const e = kt(t);
  e.held = void 0, e.hashing = void 0;
}
function $o(t, e = Ot) {
  const n = kt(e);
  n.held && n.held.user !== t && (n.held = void 0), n.hashing && n.hashing.user !== t && (n.hashing = void 0);
}
function Fn(t, e, n = Ot) {
  const i = kt(n).held;
  return i?.id === re(t.toLowerCase()) && i.user === e ? i.hash : void 0;
}
function Yo(t, e, n, i, r = Ot) {
  const s = t.toLowerCase(), o = re(s), a = kt(r);
  if (Fn(s, e, r))
    return a.hashing = void 0, !1;
  if (a.hashing?.id === o && a.hashing.user === e)
    return a.hashing.waiters.push(i), !0;
  const c = { id: o, user: e, waiters: [i] };
  a.hashing = c;
  const u = (l) => {
    if (a.hashing !== c) return;
    a.hashing = void 0;
    const d = c.waiters.filter((f) => f.keep());
    typeof l == "string" && jo.test(l) && d.length > 0 && (a.held = { id: o, user: e, hash: l }, d.forEach((f) => f.onHashed()));
  };
  return Promise.resolve().then(() => n(s)).then(u, () => u(void 0)), !0;
}
function Rt(t) {
  const e = U(t.filteredUser), n = t.getCurrentUser();
  return e !== null && U(n) === e && n?.isLoggedIn?.() === !0;
}
function Ye(t) {
  if (!t?.getUserIdentities)
    return [];
  const e = t.getUserIdentities().userIdentities;
  return e ? Object.keys(e).filter((n) => {
    const i = e[n];
    return h(i) && i.length > 0;
  }).sort() : [];
}
function $(t) {
  return Ye(t).length > 0;
}
function Et(t) {
  return t.length > 0 ? t.join(",") : "none";
}
function U(t) {
  const e = t?.getMPID?.();
  return e == null ? null : String(e);
}
function Kn(t) {
  return !t.isTargetingDisabled() && t.isPreselectionPrivacyAllowed() && t.isForwardingAllowed();
}
function xn(t) {
  return !t.isTargetingDisabled() && t.isPreselectionPrivacyAllowed() && t.isKitReady() && t.isPreselectionEnabled();
}
function Gn(t) {
  return t.isCheckoutIntentActive() && t.isPreselectionPrivacyAllowed();
}
function Dt(t) {
  return Gn(t) && !t.isLinkIntentWithheld();
}
function N(t, e, n, i) {
  t.logPlacementDiagnostic(Mn(e, n, i));
}
const Or = "skip", Bo = [], zo = 200, qo = /^data-[a-z0-9_.-]{1,64}$/, Xo = 8, Jo = /^[\w$-]{1,64}$/, Qo = ["__proto__", "constructor", "prototype"];
function kr(t) {
  if (!h(t))
    return !1;
  const e = t.split(".");
  return e.length <= Xo && e.every((n) => Jo.test(n) && !Qo.includes(n));
}
function Zo(t) {
  if (kr(t))
    try {
      let e = window;
      for (const n of t.split(".")) {
        if (typeof e != "object" || e === null)
          return;
        const i = Object.getOwnPropertyDescriptor(e, n);
        if (!i || !("value" in i))
          return;
        e = i.value;
      }
      return h(e) ? e : typeof e == "number" && Number.isFinite(e) ? String(e) : void 0;
    } catch {
      return;
    }
}
function Rr(t, e) {
  return e === void 0 ? void 0 : O(t, e.trim().toLowerCase());
}
function ea({ path: t, values: e }) {
  return Rr(e, Zo(t));
}
function Dr(t) {
  return h(t) && qo.test(t);
}
function Nr(t) {
  if (!h(t) || t.trim() === "" || t.length > zo)
    return !1;
  try {
    return document.createDocumentFragment().querySelector(t), !0;
  } catch {
    return !1;
  }
}
function ta({ selector: t, attribute: e, values: n }) {
  if (!Nr(t) || !Dr(e))
    return;
  const i = document.querySelector(t);
  return Rr(n, i ? i.getAttribute(e) ?? void 0 : void 0);
}
const na = 1, ia = 6e4;
function x(t) {
  return Array.isArray(t) && t.every(h);
}
function oe(t) {
  return h(t) && t !== "";
}
const Mr = ["DesktopWeb", "MobileWeb"], ra = 50;
function sa(t, e) {
  if (!Array.isArray(t) || t.length === 0 || !t.every((r) => x(r) && r.length >= 2 && r.every(oe)))
    return !1;
  const n = t.flat();
  if (n.length > ra || new Set(n).size !== n.length)
    return !1;
  const i = x(e) ? e.map((r) => r.toLowerCase()) : [];
  return !n.some((r) => i.includes(r.toLowerCase()));
}
const oa = 10, aa = 256, ca = ["commit", "checkoutStep"];
function la(t) {
  if (!y(t))
    return !1;
  const e = ca.filter((n) => t[n] !== void 0);
  return e.length > 0 && e.every((n) => {
    const i = t[n];
    return x(i) && i.length > 0 && i.length <= oa && i.every((r) => r.trim() !== "" && r.length <= aa);
  });
}
const ua = 10, da = 128, fa = /[&<>]|[^ -~]/;
function ga(t) {
  if (!y(t))
    return !1;
  const e = t.commit;
  return x(e) && e.length > 0 && e.length <= ua && e.every(
    (n) => n.trim() !== "" && n.length <= da && !fa.test(n)
  );
}
function Ur(t) {
  return y(t) && Object.keys(t).length > 0 && Object.entries(t).every(
    ([e, n]) => e !== "" && e === e.trim().toLowerCase() && oe(n)
  );
}
function ha(t) {
  return y(t) && kr(t.path) && Ur(t.values);
}
function pa(t) {
  return y(t) && Nr(t.selector) && Dr(t.attribute) && Ur(t.values);
}
function ma(t) {
  if (oe(t))
    return !0;
  if (!y(t))
    return !1;
  const { byClientType: e, byHostname: n, byPaymentPick: i, skipRemembered: r, skipValues: s, matchGroups: o, matchPaymentFamily: a } = t, { byPageValue: c, byPageAttribute: u, matchUnsent: l } = t;
  if (t.value !== void 0 && !oe(t.value) || c !== void 0 && !ha(c) || u !== void 0 && !pa(u) || e !== void 0 && (!y(e) || !Object.entries(e).every(
    ([d, f]) => Mr.includes(d) && oe(f)
  )) || n !== void 0 && (!y(n) || !Object.entries(n).every(
    ([d, f]) => d !== "" && d === d.toLowerCase() && oe(f)
  )) || i !== void 0 && (!y(i) || Object.keys(i).length === 0 || !Object.entries(i).every(
    ([d, f]) => Ct(d) && oe(f)
  )) || r !== void 0 && typeof r != "boolean" || a !== void 0 && typeof a != "boolean" || l !== void 0 && (typeof l != "boolean" || l && a === !0) || s !== void 0 && (!x(s) || s.length === 0 || !s.every(oe)))
    return !1;
  if (x(s)) {
    const d = s.map((g) => g.toLowerCase());
    if ([
      t.value,
      ...Object.values(e ?? {}).filter((g) => g !== Or),
      ...Object.values(n ?? {}),
      ...Object.values(i ?? {}),
      ...Object.values(c?.values ?? {}),
      ...Object.values(u?.values ?? {})
    ].some((g) => h(g) && d.includes(g.toLowerCase())))
      return !1;
  }
  return o !== void 0 && !sa(o, s) ? !1 : t.value !== void 0 || e !== void 0 || n !== void 0 || i !== void 0;
}
function Fr(t) {
  return oe(t) && !/\s/.test(t) && !Array.from(t).some(
    (e) => e.charCodeAt(0) < 32 || e.charCodeAt(0) >= 127 && e.charCodeAt(0) <= 159
  );
}
function _a(t, e) {
  return y(t) && Object.keys(t).length > 0 && Object.entries(t).every(([n, i]) => e(n) && Fr(i));
}
function ya(t) {
  if (!y(t))
    return !1;
  const { byPaymentPick: e, byHostname: n, byClientType: i } = t, s = [
    [e, Ct],
    [n, (o) => o !== "" && o === o.toLowerCase()],
    [i, (o) => Mr.includes(o)]
  ].filter(([o]) => o !== void 0);
  return s.length > 0 && s.every(([o, a]) => _a(o, a));
}
function gn(t) {
  const e = t.alternateTargetPageIdentifiers;
  return [
    t.targetPageIdentifier,
    ...Object.values(e?.byPaymentPick ?? {}),
    ...Object.values(e?.byHostname ?? {}),
    ...Object.values(e?.byClientType ?? {})
  ];
}
function va(t, e) {
  if (!y(e))
    return "not an object";
  const { pathname: n, pathnames: i, targetPageIdentifier: r, attributeKeys: s, optionalAttributeKeys: o, identityKeys: a, dispatchDelayMs: c } = e, { triggerEventNames: u, releaseHoldOnRouteChange: l, readEmailInput: d, cartIntent: f, cartUserAttribute: g } = e, { checkoutStepIntent: p, intentSelectors: v, intentLabels: E, hosts: C } = e, w = e.preselectAttributeOverrides, _ = e.preselectAttributeDefaults !== void 0 ? e.preselectAttributeDefaults : w, P = e.widenedOptionalAttributeKeys, { targetPageIdentifierAttribute: M } = e, m = e.alternateTargetPageIdentifiers;
  if (e.accountId !== void 0 && e.accountId !== t)
    return "accountId";
  if (!h(n) || !n.startsWith("/"))
    return "pathname";
  if (i !== void 0 && (!x(i) || i.length === 0 || !i.every((I) => I.startsWith("/"))))
    return "pathnames";
  if (!h(r) || r === "")
    return "targetPageIdentifier";
  if (M !== void 0 && (!h(M) || M.trim() === "" || Cn(M.trim())))
    return "targetPageIdentifierAttribute";
  if (m !== void 0 && (M !== void 0 || !ya(m)))
    return "alternateTargetPageIdentifiers";
  if (!x(s) || s.length === 0)
    return "attributeKeys";
  if (o !== void 0 && (!x(o) || !o.every((I) => s.includes(I))))
    return "optionalAttributeKeys";
  if (P !== void 0 && (!x(P) || !P.every((I) => s.includes(I))))
    return "widenedOptionalAttributeKeys";
  if (a !== void 0 && (!x(a) || a.length === 0 || !a.every((I) => s.includes(I))))
    return "identityKeys";
  if (x(P) && P.length > 0) {
    const I = (x(o) ? o : []).concat(P).map((W) => W.toLowerCase());
    if (!x(a) || a.some((W) => I.includes(W.toLowerCase())))
      return "identityKeys";
  }
  if (c !== void 0 && (!Number.isInteger(c) || c < 0 || c > ia))
    return "dispatchDelayMs";
  if (l !== void 0 && typeof l != "boolean")
    return "releaseHoldOnRouteChange";
  if (p !== void 0 && typeof p != "boolean")
    return "checkoutStepIntent";
  if (f !== void 0 && typeof f != "boolean")
    return "cartIntent";
  if (v !== void 0 && !la(v))
    return "intentSelectors";
  if (E !== void 0 && (f === !0 || !ga(E)))
    return "intentLabels";
  if (C !== void 0 && (!x(C) || C.length === 0 || !C.every((I) => I !== "" && I === I.toLowerCase())))
    return "hosts";
  const L = s.includes("email") ? "email" : !s.some((I) => I.toLowerCase() === "email") && s.includes("emailsha256") ? "emailsha256" : void 0;
  if (d !== void 0 && (typeof d != "boolean" || L === void 0 || // The runtime matches optional keys in any casing, so an 'Email' key would make email optional too.
  [o, P].some(
    (I) => x(I) && I.some((W) => W.toLowerCase() === L)
  ) || // A default makes its key optional too, and would send a guessed email as the shopper's.
  y(_) && Object.keys(_).some((I) => I.toLowerCase() === L)))
    return "readEmailInput";
  if (e.preselectAttributeDefaults !== void 0 && w !== void 0)
    return "preselectAttributeDefaults";
  let T;
  if (_ !== void 0) {
    const I = e.preselectAttributeDefaults !== void 0 ? "preselectAttributeDefaults" : "preselectAttributeOverrides";
    if (!y(_))
      return I;
    const W = (x(a) ? a : []).map((V) => V.toLowerCase()), F = ([V, le]) => ma(le) && s.includes(V) && !["email", "emailsha256"].includes(V.toLowerCase()) && !W.includes(V.toLowerCase()), K = ([V, le]) => w !== void 0 && h(le) && s.includes(V) && !(x(a) && a.includes(V)), se = Object.entries(_);
    if (!se.every((V) => F(V) || K(V)))
      return I;
    T = Object.fromEntries(se.filter(F));
  }
  if (u !== void 0 && (!x(u) || u.length === 0 || u.some((I) => I === "")))
    return "triggerEventNames";
  const R = { accountId: t, pathname: n, targetPageIdentifier: r, attributeKeys: s }, H = (I, W, F) => F.forEach((K) => {
    I[K] !== void 0 && (W[K] = I[K]);
  });
  return H(e, R, ["pathnames"]), M !== void 0 && (R.targetPageIdentifierAttribute = M.trim()), m !== void 0 && (R.alternateTargetPageIdentifiers = {}, H(m, R.alternateTargetPageIdentifiers, [
    "byPaymentPick",
    "byHostname",
    "byClientType"
  ])), H(e, R, [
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
  ]), T !== void 0 && (R.preselectAttributeDefaults = T), H(e, R, ["triggerEventNames", "cartIntent"]), f === !0 && h(g) && g !== "" && (R.cartUserAttribute = g), R;
}
function Ea(t, e) {
  const n = ar(e);
  if (n === void 0)
    return { error: "invalid JSON" };
  if (!y(n))
    return { error: "not an object" };
  if (n.schemaVersion !== na)
    return { error: "schemaVersion" };
  if (!Array.isArray(n.entries))
    return { error: "entries" };
  const i = [];
  for (let r = 0; r < n.entries.length; r++) {
    const s = va(t, n.entries[r]);
    if (h(s))
      return { error: `entry ${r + 1} ${s}` };
    const o = gn(s);
    if (i.some((a) => gn(a).some((c) => o.includes(c))))
      return { error: `entry ${r + 1} targetPageIdentifier` };
    i.push(s);
  }
  return { entries: i };
}
const hn = /* @__PURE__ */ new Map();
function Ia(t, e) {
  if (hn.delete(t), !e)
    return;
  const n = Ea(t, e);
  if ("error" in n)
    return n.error;
  hn.set(t, n.entries);
}
function z(t) {
  return hn.get(t) ?? Bo.filter((e) => e.accountId === t);
}
function Kr(t) {
  return t.pathnames ? [t.pathname, ...t.pathnames] : [t.pathname];
}
function xr(t, e) {
  return Kr(t).find((n) => ft(n, e));
}
function Gr(t, e) {
  return xr(t, e) !== void 0;
}
function ft(t, e) {
  const n = k(t), i = k(e);
  if (!n.includes("*"))
    return n === i;
  const r = n.split("/"), s = i.split("/");
  return r.length !== s.length ? !1 : r.every(
    (o, a) => o === "*" ? s[a] !== "" : o === s[a]
  );
}
function k(t) {
  return t.length > 1 && t.endsWith("/") ? t.slice(0, -1) : t;
}
function Aa(t, e) {
  const n = k(t).toLowerCase(), i = k(e).toLowerCase().split("/"), r = n.split("/").length;
  return ft(n, i.join("/")) || ft(n, ["", ...i.slice(2)].join("/")) || i.length > r && ft(n, i.slice(0, r).join("/"));
}
function Nt(t) {
  return z(t).filter((e) => e.cartIntent === !0);
}
function G(t, e) {
  if (t)
    return z(t).find((n) => Gr(n, e));
}
function Pa(t, e) {
  const n = new Set(
    Object.keys(e).filter((r) => !S(e[r])).map((r) => r.toLowerCase())
  ), i = {};
  for (const r of Object.keys(t))
    n.has(r.toLowerCase()) || (i[r] = t[r]);
  for (const r of Object.keys(e))
    S(e[r]) || (i[r] = e[r]);
  return i;
}
function Wr(t) {
  return !!t && z(t).some((e) => e.targetPageIdentifierAttribute !== void 0);
}
function It(t, e) {
  if (!(!t || e === void 0))
    return z(t).find((n) => n.targetPageIdentifier === e);
}
function gt(t) {
  return t ? z(t).length > 0 : !1;
}
function ba(t) {
  return !!t && z(t).some((e) => e.readEmailInput === !0);
}
const Wn = "enc", ki = ["email", "emailsha256"];
function Hr(t) {
  return h(t) && t !== "" ? [...ki, t.toLowerCase()] : ki;
}
function Qe(t, e) {
  const n = t.toLowerCase();
  return Hr(e).some(
    (i) => n === i || n === i + Wn
  );
}
function wa(t, e) {
  const n = t.toLowerCase();
  return Hr(e).some((i) => n === i + Wn);
}
function Vr(t, e) {
  return Object.keys(t).some(
    (n) => Qe(n, e) && !S(O(t, n))
  );
}
const Ri = "rokt.preselectdefaulted", Sa = /^[A-Za-z][A-Za-z0-9_.]{0,63}$/, Ca = 16;
function Hn(t, e, n) {
  if (!t || !h(e))
    return;
  const i = z(t).filter(
    (r) => r.targetPageIdentifierAttribute === void 0 ? gn(r).includes(e) : n !== void 0 && Re(r, n) === e
  );
  return i.length === 1 ? i[0] : void 0;
}
function Mt(t, e) {
  const n = O(t, e);
  if (!S(n))
    return n;
  const i = e.toLowerCase(), r = Object.keys(t).filter((s) => s.toLowerCase() === i && !S(t[s])).map((s) => t[s]);
  return r.length > 0 && r.every((s) => s === r[0]) ? r[0] : void 0;
}
const La = Date.now(), pn = /* @__PURE__ */ new Map();
function Ta(t, e) {
  const n = `${t.accountId}:${t.targetPageIdentifier}`;
  pn.set(n, Math.max(pn.get(n) ?? 0, e));
}
function Vn(t) {
  const { accountId: e, targetPageIdentifier: n } = t;
  if (!t.alternateTargetPageIdentifiers)
    return Li(e, n);
  const i = pn.get(`${e}:${n}`) ?? La;
  return Li(e, n, i);
}
function Oa(t, e) {
  return jr(
    e,
    e.byPaymentPick ? Vn(t) : void 0
  );
}
function jr(t, e) {
  const { byPaymentPick: n, byHostname: i, byClientType: r } = t, s = r ? Yr(navigator.userAgent) : void 0;
  return [
    n && e ? O(n, e) : void 0,
    i ? O(i, window.location.hostname) : void 0,
    r && s ? O(r, s) : void 0
  ].find(h);
}
function Re(t, e) {
  const n = t.targetPageIdentifierAttribute;
  if (n === void 0) {
    const s = t.alternateTargetPageIdentifiers;
    return (s ? Oa(t, s) : void 0) ?? t.targetPageIdentifier;
  }
  const i = Mt(e, n);
  if (!h(i))
    return;
  const r = i.trim();
  return Fr(r) ? r : void 0;
}
function mn(t, e) {
  if (!e)
    return t;
  const n = new Set(Object.keys(e).map((r) => r.toLowerCase())), i = {};
  for (const [r, s] of Object.entries(t))
    n.has(r.toLowerCase()) || (i[r] = s);
  return { ...i, ...e };
}
function $r(t) {
  return t.getPreselectVariant() === "widened";
}
const ka = /iP(hone|od|ad)|Android|BlackBerry|BB10|IEMobile|Kindle/, Ra = /Win(dows|16|95|98|CE)|Pocket Internet Explorer|OpenBSD|SunOS|CrOS|Linux|X11|Mac_PowerPC|Macintosh|QNX|BeOS|OS\/2/;
function Yr(t) {
  return ka.test(t) ? "MobileWeb" : Ra.test(t) ? "DesktopWeb" : void 0;
}
function At(t, e) {
  if (h(t))
    return t;
  const n = Yr(navigator.userAgent), i = n ? t.byClientType?.[n] : void 0;
  if (i === Or)
    return;
  const r = e && t.byPaymentPick ? O(t.byPaymentPick, e) : void 0, s = t.byHostname ? O(t.byHostname, window.location.hostname) : void 0, o = t.byPageValue ? ea(t.byPageValue) : void 0, a = t.byPageAttribute ? ta(t.byPageAttribute) : void 0;
  return o ?? a ?? r ?? s ?? i ?? t.value;
}
function Br(t) {
  return Object.values(t.preselectAttributeDefaults ?? {}).some((n) => y(n) && n.byPaymentPick) ? Vn(t) : void 0;
}
function Qt(t) {
  return new Set(
    Object.keys(t).filter((e) => !S(t[e])).map((e) => e.toLowerCase())
  );
}
function zr(t, e) {
  return !$r(t) || !h(e) && !!(e.matchGroups || e.skipValues);
}
function Ut(t, e, n) {
  const i = e.preselectAttributeDefaults;
  if (!i)
    return {};
  const r = /* @__PURE__ */ new Set([...Qt(t.getUserIdentities()), ...Qt(n)]), s = Qt(t.userAttributes ?? {}), o = Br(e), a = {};
  for (const c of Object.keys(i)) {
    const u = c.toLowerCase();
    if (!zr(t, i[c]) || Qe(c, t.mappedEmailSha256Key) || r.has(u) || s.has(u) && !qr(t, e, c))
      continue;
    const l = At(i[c], o);
    l !== void 0 && (a[c] = l);
  }
  return a;
}
function qr(t, e, n) {
  const i = O(e.preselectAttributeDefaults ?? {}, n);
  return y(i) && i.skipRemembered === !0 && zr(t, i) && !Qe(n, t.mappedEmailSha256Key) && At(
    i,
    Br(e)
  ) !== void 0;
}
function Da(t, e) {
  const n = t.preselectAttributeDefaults ?? {};
  return Object.keys(n).find((i) => {
    const r = n[i];
    if (h(r) || !r.skipValues)
      return !1;
    const s = r.skipValues.map((o) => o.toLowerCase());
    return Object.keys(e).some((o) => {
      const a = e[o];
      return o.toLowerCase() === i.toLowerCase() && (h(a) || typeof a == "number" || typeof a == "boolean") && s.includes(String(a).toLowerCase());
    });
  });
}
function jn(t) {
  const e = t.getPreselectVariant();
  return e === "widened" || e === "standard" ? { variant: e } : {};
}
function Na(t, e, n, i) {
  const r = t?.identityKeys;
  if (!t || !r?.length || !e)
    return r;
  const s = t.preselectAttributeDefaults, o = !Wr(t.accountId) && Hn(t.accountId, i) === t, a = (u) => o && (Jr(s?.[u]) && !Ga(u) || Xr(s?.[u]) && Xe(e[u]) !== void 0), c = Ft(e, n).filter((u) => !a(u));
  return c.length > 0 ? [...r, ...c] : r;
}
function Ma(t, e, n) {
  const i = t?.preselectAttributeDefaults;
  if (!i || !e)
    return;
  const r = {};
  return Ft(e, n).forEach((s) => {
    const o = i[s], a = h(o) ? void 0 : o?.matchGroups?.find((c) => c.includes(e[s]));
    a && (r[s] = a);
  }), Object.keys(r).length > 0 ? r : void 0;
}
const Ua = "none", Fa = "default", Ka = "other";
function Xr(t) {
  return !h(t) && t?.matchPaymentFamily === !0;
}
function Jr(t) {
  return !h(t) && t?.matchUnsent === !0;
}
const xa = /* @__PURE__ */ new Set([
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
function Ga(t) {
  return xa.has(t.toLowerCase().replace(/[^a-z0-9]/g, ""));
}
function Wa(t, e, n, i) {
  const r = t?.preselectAttributeDefaults;
  if (!r)
    return;
  const s = {}, o = !n && i ? Ft(i, e) : [];
  return Object.keys(r).forEach((a) => {
    if (Jr(r[a])) {
      (n ? Ha(e, a) : o.includes(a)) && (s[a] = n ? Ka : Fa);
      return;
    }
    if (!Xr(r[a]))
      return;
    const c = O(e, a), u = $n(e, a) || S(c), l = u ? void 0 : Xe(c);
    l ? s[a] = l : u && n && (s[a] = Ua);
  }), Object.keys(s).length > 0 ? s : void 0;
}
function Ft(t, e) {
  return Object.keys(t).filter(
    (n) => O(e, n) === t[n] && !$n(e, n)
  );
}
function $n(t, e) {
  return Object.keys(t).some(
    (n) => n !== e && n.toLowerCase() === e.toLowerCase() && !S(t[n])
  );
}
function Ha(t, e) {
  return $n(t, e) || cn(e) && S(O(t, e)) && Object.keys(t).some(
    (n) => n.toLowerCase() !== e.toLowerCase() && cn(n) && pr(t[n])
  );
}
function Qr(t, e) {
  if (!t)
    return;
  const n = Ft(t, e).filter((i) => Sa.test(i)).slice(0, Ca);
  return n.length > 0 ? n.join(",") : void 0;
}
function Zr(t) {
  const e = Object.keys(t.preselectAttributeDefaults ?? {});
  return [...t.attributeKeys, ...e.filter((n) => !t.attributeKeys.includes(n))];
}
const Va = ["", "0", "[]", "{}", "false", "null"];
function es(t) {
  if (S(t)) return !1;
  if (Array.isArray(t)) return !0;
  const e = String(t).trim();
  if (Va.includes(e.toLowerCase())) return !1;
  try {
    const n = JSON.parse(e);
    return !Array.isArray(n) || n.length > 0;
  } catch {
    return !0;
  }
}
function Ue(t) {
  const e = t ? Nt(t) : [];
  return e.length === 1 && e[0].cartUserAttribute ? e[0] : void 0;
}
function ja(t) {
  return Ue(t) !== void 0;
}
function Zt(t, e) {
  const n = Ue(t)?.cartUserAttribute;
  return h(n) && n.toLowerCase() === e.toLowerCase();
}
function Di(t, e, n) {
  const i = Ue(t)?.cartUserAttribute?.toLowerCase();
  if (!i || n && Zr(n).some((s) => s.toLowerCase() === i))
    return e;
  const r = {};
  for (const [s, o] of Object.entries(e))
    s.toLowerCase() !== i && (r[s] = o);
  return r;
}
function ts(t, e) {
  const n = t.filteredUser?.getAllUserAttributes?.() ?? {}, i = Object.keys(n).find((r) => r.toLowerCase() === e.toLowerCase());
  return i === void 0 ? void 0 : n[i];
}
function ns(t) {
  const { search: e, hash: n } = window.location, i = /^#!|^#[^?&]*\//.test(n);
  return k(t) + e + (i ? n : "");
}
function is(t) {
  try {
    return re(h(t) ? t : JSON.stringify(t) ?? "");
  } catch {
    return;
  }
}
const X = [];
function $a(t) {
  const e = X[X.length - 1];
  return t !== void 0 && (e === void 0 || t < e.since);
}
function Ya() {
  try {
    return new URL(document.referrer).origin === window.location.origin ? "same_origin" : "other_origin";
  } catch {
    return "none";
  }
}
function Ba(t, e, n, i = n) {
  if (!t.accountId || !xn(t))
    return;
  const r = Hn(t.accountId, e, i);
  if (!r)
    return;
  const s = Ue(t.accountId);
  if (s?.targetPageIdentifier === r.targetPageIdentifier) {
    const c = ns(window.location.pathname);
    c !== "/" && Go(t.accountId, r.targetPageIdentifier, re(c));
    const u = ts(t, s.cartUserAttribute);
    Ko(
      t.accountId,
      r.targetPageIdentifier,
      es(u) ? is(u) : void 0,
      U(t.filteredUser)
    );
  }
  const o = Fo(t.accountId, r.targetPageIdentifier);
  if (!o || (Gn(t) && t.isForwardingAllowed() && N(t, "arrived", "intent_arrival", {
    ...za(o),
    ...qa(o, n)
  }), o.firedAt !== void 0))
    return;
  const a = o.triggeredAt !== void 0;
  N(t, "missed", "arrival_without_fire", {
    trigger_seen: a,
    identity_seen_on_trigger_path: o.identitySeenAt !== void 0,
    has_identity: $(t.filteredUser),
    // Another tab's checkout caches its offers in that tab, so this arrival still misses. This tab's
    // own trigger counts too: the device marker can expire, be cleared by another tab or fail to save.
    trigger_seen_any_tab: a || So(t.accountId, r.targetPageIdentifier),
    ...Tt(o.triggeredAt),
    near_miss_seen: $a(o.nearMissAt),
    // Page memory loses the trigger record on a full navigation, so trigger_seen reads false.
    storage: js() ? "page" : "device",
    referrer: Ya()
  });
}
function za(t) {
  const e = t.intentAt === void 0 || t.intentKind === void 0 ? "none" : Ja(Date.now() - t.intentAt);
  return {
    intent_seen: e === "none" ? "none" : t.intentKind,
    lead: e,
    fired: t.firedAt !== void 0
  };
}
function qa(t, e) {
  const n = vo(e), i = t.paymentPickAt === void 0 ? -1 : Date.now() - t.paymentPickAt, r = t.paymentPick && i >= 0 && i < _t ? t.paymentPick : "none";
  if (r === "none" && n === "absent")
    return {};
  const s = t.firedAt === void 0 ? -1 : Date.now() - t.firedAt, o = t.paymentAtFire && s >= 0 && s < _t ? t.paymentAtFire : "none";
  return {
    payment_guess: o,
    payment_pick: r,
    payment_arrival: n,
    payment_match: o !== "none" && n !== "absent" && n !== "other" ? o === n : "n/a"
  };
}
const Xa = [
  [1e3, "lt1s"],
  [2e3, "1s_2s"],
  [5e3, "2s_5s"],
  [1e4, "5s_10s"],
  [2e4, "10s_20s"],
  [6e4, "20s_60s"],
  [3e5, "60s_300s"],
  [_t, "300s_1800s"]
];
function Ja(t) {
  if (t < 0)
    return "none";
  const e = Xa.find(([n]) => t < n);
  return e ? e[1] : "none";
}
const rs = {}, ss = {}, os = {}, Yn = {}, as = {}, Qa = {}, Za = ["commit", "wallet", "checkout_step", "frame", "cart"], ec = ["vendor", "label", "brand", "frame", "submit", "name", "api", "selector"], tc = 512;
function cs(t) {
  return t === "commit" ? "intent_commit" : t === "checkout_step" ? "intent_checkout_step" : t === "cart" ? "intent_cart" : "intent_wallet";
}
function ls(t) {
  return t === "intent_commit" ? ss : t === "intent_checkout_step" ? Yn : t === "intent_cart" ? as : os;
}
const nc = 1e3;
function _n(t) {
  const e = Date.now() - t.t;
  return e >= 0 && e < nc;
}
function Kt(t) {
  return typeof t.source == "string" && ec.includes(t.source) ? t.source : void 0;
}
function us(t) {
  return [...new Set(z(t).map((n) => n.targetPageIdentifier))].some((n) => Do(t, n)) ? "left" : "before_entry";
}
const ds = 2e4;
function ic(t) {
  const e = t.pathname;
  return typeof e == "string" && e.charAt(0) === "/" && e.length <= tc ? k(e) : void 0;
}
const We = /* @__PURE__ */ new Set(), yn = /* @__PURE__ */ new Set();
function fe(t) {
  if (t === ss) return "intent_commit";
  if (t === os) return "intent_wallet";
  if (t === Yn) return "intent_checkout_step";
  if (t === as) return "intent_cart";
}
function Ze(t) {
  return fe(t) !== void 0;
}
function en(t, e = Date.now()) {
  t = k(t), X[X.length - 1]?.pathname !== t && (X.push({ pathname: t, since: e }), X.length > 8 && X.shift(), yn.clear());
}
function xt(t) {
  return !t.isTargetingDisabled() && t.isForwardingAllowed() && Gn(t) && t.isKitReady() && t.isPreselectionEnabled() && gt(t.accountId);
}
function rc(t, e) {
  const n = e.kind === "cart" ? Nt(t) : z(t);
  new Set(n.map((r) => r.targetPageIdentifier)).forEach((r) => No(t, r, e.kind, e.t));
}
function De(t) {
  return t === rs;
}
function fs(t) {
  return xt(t) ? t.accountId : void 0;
}
function gs(t) {
  const e = Date.now();
  return typeof t == "number" && Number.isFinite(t) && t <= e ? t : e;
}
function hs(t, e, n) {
  if (!e) return;
  const i = new Set(z(t).map((s) => s.targetPageIdentifier)), r = gs(n);
  i.forEach((s) => Mo(t, s, e, r));
}
const sc = 1e3;
function Gt(t, e, n, i, r = {}, s = !1) {
  const o = `${i}:${n}:${e.kind}${s ? ":wait" : ""}`;
  if (yn.has(o)) return;
  yn.add(o);
  const a = Kt(e);
  N(t, "skipped", "intent_observed", {
    intent_kind: e.kind,
    intent_route: n,
    ...a ? { intent_source: a } : {},
    has_email: tt(t, {}),
    has_identity: $(t.filteredUser),
    ...r
  });
}
function vn(t, e, n, i, r, s = !1) {
  const o = e.accountId, a = us(o), c = Rt(e), u = (_, P = s) => Gt(e, n, a, r, { logged_in: c, ..._ ? { cause: _ } : {} }, P), l = n.kind === "cart", d = n.kind === "wallet" && !c && (s || !$(e.filteredUser));
  if (!l && !c && (s || u(), !d))
    return;
  const f = l ? Nt(o) : z(o).filter((_) => _.cartIntent !== !0);
  if (f.length === 0) return u("cart_entry_only");
  if (f.length !== 1) return u("multiple_entries");
  if (i !== k(window.location.pathname) && !(l && _n(n)))
    return u("path_changed");
  const g = f[0];
  if (g.hosts && !g.hosts.includes(window.location.hostname) && G(o, i)?.targetPageIdentifier !== g.targetPageIdentifier)
    return u("unlisted_host", d);
  if (!$(e.filteredUser))
    return d && !s ? ac(t, e, n, i, r) : u("no_valid_identity");
  const p = cs(n.kind), v = `${p}_off_entry`, { collected: E, missingKeys: C } = Ie(e, ls(p), g, !1), w = jt(e, o, g.targetPageIdentifier, E);
  if (Jn(o, g.targetPageIdentifier, w, !l))
    return u("active_preselection");
  if (C.length > 0) return u("missing_attribute");
  if (!tt(e, E, g.targetPageIdentifier)) return u("no_strict_email");
  $t(
    e,
    o,
    g.targetPageIdentifier,
    E,
    "intent",
    et(v, g),
    p,
    Kt(n),
    { route: a, loggedIn: c, requireLogin: !l && !d }
  );
}
function oc(t, e, n, i, r) {
  const s = (c) => Gt(t, e, "entry", r, { cause: c });
  if (!$(t.filteredUser)) return s("no_valid_identity");
  const { collected: o, missingKeys: a } = Ie(t, Yn, n, !1);
  if (a.length > 0) return s("missing_attribute");
  if (!tt(t, o, n.targetPageIdentifier)) return s("no_strict_email");
  $t(
    t,
    t.accountId,
    n.targetPageIdentifier,
    o,
    "intent",
    et("intent_checkout_step", n, i),
    "intent_checkout_step",
    Kt(e),
    { route: "entry", loggedIn: Rt(t), requireLogin: !1 }
  );
}
function ac(t, e, n, i, r) {
  ps(t);
  const s = () => {
    t.identityWait = void 0;
    const a = e.getCurrentHost();
    xt(a) && ms(a, o);
  }, o = {
    signal: n,
    clickPathname: i,
    visitKey: r,
    route: X[X.length - 1],
    timer: setTimeout(s, Math.max(0, n.t + ds - Date.now()))
  };
  t.identityWait = o;
}
function ps(t) {
  t.identityWait && clearTimeout(t.identityWait.timer), t.identityWait = void 0;
}
function ms(t, e) {
  const n = us(t.accountId), i = { logged_in: Rt(t), cause: "identity_wait_expired" };
  Gt(t, e.signal, n, e.visitKey, i, !0);
}
function cc(t, e) {
  const n = t.identityWait;
  if (!n || !$(e.filteredUser) || (ps(t), !xt(e))) return;
  if (N(e, "identity_arrived", "pending_identity", {
    intent_kind: n.signal.kind,
    ...Tt(n.signal.t)
  }), X[X.length - 1] !== n.route || n.clickPathname !== k(window.location.pathname) || Date.now() - n.signal.t >= ds) return ms(e, n);
  vn(t, e, n.signal, n.clickPathname, n.visitKey, !0);
}
function lc(t, e, n) {
  if (!n || !Za.includes(n.kind) || typeof n.t != "number" || !Number.isFinite(n.t))
    return;
  const i = `${n.kind}:${n.t}${n.adds === !0 ? ":adds" : ""}`;
  if (We.has(i) || (We.add(i), We.size > 4096 && We.delete(We.values().next().value), !xt(e)) || n.kind === "cart" && Nt(e.accountId).length === 0) return;
  rc(e.accountId, n);
  const r = U(e.filteredUser);
  n.kind === "cart" && n.adds === !0 && r !== null && Ue(e.accountId) && Co(e.accountId, n.t, r);
  const s = [...X].reverse().find((_) => _.since <= n.t), o = ic(n) ?? s?.pathname;
  if (!o) return;
  const a = s && s.pathname === o ? s.since : 0, c = `${o}:${a}`, u = n.kind === "cart", l = n.kind === "commit" || n.kind === "wallet" || u, d = G(e.accountId, o);
  if (!d || (u ? d.cartIntent !== !0 : d.cartIntent === !0)) {
    l && vn(t, e, n, o, c);
    return;
  }
  const f = window.location.pathname, g = o === k(f);
  if (u && !g && _n(n)) {
    vn(t, e, n, o, c);
    return;
  }
  const p = n.kind === "checkout_step" && d.checkoutStepIntent === !0;
  if (p && !g && _n(n)) {
    oc(e, n, d, o, c);
    return;
  }
  if (!(l || p) || !g) {
    Gt(e, n, "entry", c);
    return;
  }
  t.intentSource = Kt(n);
  const v = cs(n.kind), E = (_) => (t.latestIntentFire = u ? void 0 : { pathname: k(f), t: n.t, userId: U(e.filteredUser), refire: _ }, _), C = t.scheduledDispatch;
  if (C && k(C.pathname) === k(f)) {
    ye(t), E((_) => Zn(t, _, C, "intent_released", v))(e);
    return;
  }
  const w = t.pending.find(
    (_) => k(_.pathname) === k(f)
  );
  if (w) {
    w.intentSeen = v, w.lateRefire = void 0;
    const { event: _, triggeringUserId: P, triggeredAt: M } = w, m = E(
      (L) => Ne(t, L, _, f, P, M, v)
    );
    w.waitingFor === "intent" && (t.pending = t.pending.filter((L) => L !== w), m(e));
    return;
  }
  E(
    (_) => Ne(t, _, ls(v), f, void 0, n.t)
  )(e);
}
const Wt = 4, uc = ["Auto Button Click", "Auto Link Click"], dc = ["is_auto_button_click", "is_auto_link_click"];
function Pt(t) {
  return t.EventDataType === Wt && uc.includes(t.EventName ?? "") || dc.some((e) => String(t.EventAttributes?.[e]) === "true");
}
function fc(t, e) {
  const n = Pt(e) ? fs(t) : void 0;
  n && hs(
    n,
    mo(e.EventAttributes),
    e.Timestamp
  );
}
function gc(t, e, n) {
  const i = fs(e);
  if (!i) return;
  const r = _o(n), s = hc(t, e, i, r, n?.t);
  hs(i, r, n?.t), s && (t.latestIntentFire = void 0, _s(t, !0, () => s.refire(e)));
}
function _s(t, e, n) {
  const i = t.lateRefire;
  t.lateRefire = e;
  try {
    n();
  } finally {
    t.lateRefire = i;
  }
}
function hc(t, e, n, i, r) {
  const s = t.latestIntentFire;
  if (!s || !i) return;
  const o = gs(r) - s.t, a = k(window.location.pathname);
  if (o < 0 || o > sc || a !== s.pathname || U(e.filteredUser) !== s.userId) return;
  const u = t.pending.some((l) => k(l.pathname) === a) || t.scheduledDispatch !== void 0 && k(t.scheduledDispatch.pathname) === a ? void 0 : G(n, a);
  if (!(!u || u.cartIntent === !0 || !un(n, u.targetPageIdentifier)))
    return pc(u, Uo(n, u.targetPageIdentifier), i) ? s : void 0;
}
function pc(t, e, n) {
  if (e === n) return !1;
  const i = Object.values(t.preselectAttributeDefaults ?? {}).some(
    (o) => y(o) && o.byPaymentPick !== void 0 && At(o, e) !== At(o, n)
  ), r = t.targetPageIdentifierAttribute === void 0 ? t.alternateTargetPageIdentifiers : void 0, s = (o) => (r ? jr(r, o) : void 0) ?? t.targetPageIdentifier;
  return i || s(e) !== s(n);
}
function ve(t, e) {
  return e.EventDataType === Wt && h(e.EventName) && !Pt(e) && (t.triggerEventNames ?? []).includes(e.EventName);
}
const ys = "rokt.preselecttrigger", bt = "preselectFormEmail", En = "preselectSessionEmail", In = "preselectBoundUser", An = "preselectEntry";
function et(t, e, n) {
  const i = (n !== void 0 ? xr(e, n) : void 0) ?? e.pathname;
  return `${t}|${i}`;
}
function mc(t, e) {
  if (!t)
    return;
  const n = z(t), i = G(t, e), r = i?.intentLabels?.commit, s = [...new Set(n.flatMap((a) => a.intentSelectors?.commit ?? []))], o = [...new Set(n.flatMap((a) => a.intentSelectors?.checkoutStep ?? []))];
  if (!(s.length === 0 && o.length === 0 && !r))
    return {
      ...s.length > 0 ? { commit: s } : {},
      ...o.length > 0 ? { checkout_step: o } : {},
      ...r ? { commit_labels: r } : {},
      ...r && i?.checkoutStepIntent === !0 ? { step_beats_commit_labels: !0 } : {}
    };
}
function _c(t, e, n = window.location.pathname) {
  if (t.pending.some((r) => r.pathname === n && !De(r.event)))
    return;
  const i = t.scheduledDispatch;
  i && i.pathname === n && !De(i.event) || Ne(t, e, rs, n);
}
function yc(t, e) {
  return !t || !h(e) ? !1 : z(t).some((n) => (n.triggerEventNames ?? []).includes(e));
}
function Be(t) {
  return !De(t) && !Ze(t) && t.EventDataType !== Wt;
}
function vc(t, e) {
  const n = t.scheduledDispatch;
  return n && n.pathname === e && Be(n.event) ? !0 : t.pending.some((i) => i.pathname === e && Be(i.event));
}
function Bn(t, e, n, i) {
  const r = n?.alternateTargetPageIdentifiers ? Re(n, i) : void 0;
  return eo(
    t,
    r !== void 0 && r !== n?.targetPageIdentifier ? `${e}@${r}` : e
  );
}
function Ec(t, e, n, i) {
  if (!t.isKitReady() || !t.isPreselectionEnabled() || !qn(t, n))
    return "waits";
  const { collected: r, missingKeys: s } = Ie(t, e, n);
  if (s.length > 0)
    return "waits";
  const o = t.accountId || "", a = Oe(
    Bn(o, k(i), n, r)
  );
  if (!a)
    return "now";
  const c = jt(t, o, n.targetPageIdentifier, r);
  return a.byEvent || Xn(a.attributesDigest, c) ? "skipped" : "now";
}
function Ic(t, e, n) {
  t.pending = t.pending.filter((r) => r.pathname !== n);
  const i = e.accountId ? Nn(e.accountId) : null;
  e.accountId && i && i.pathname === n && ae(e.accountId);
}
function Ac(t, e, n, i = window.location.pathname) {
  const r = G(e.accountId, i);
  if (!r || !ve(r, n))
    return;
  const s = Ec(e, n, r, i);
  if (s === "now")
    Ic(t, e, i);
  else if (vc(t, i) || s === "skipped" && t.scheduledDispatch?.pathname === i)
    return;
  Ne(t, e, n, i);
}
function Pc(t, e) {
  return t ? z(t).some((n) => n.attributeKeys.includes(e)) : !1;
}
function bc() {
  return { pending: [] };
}
function ye(t) {
  if (t.dispatchTimer === void 0)
    return;
  const e = t.scheduledDispatch;
  return clearTimeout(t.dispatchTimer), t.dispatchTimer = void 0, t.scheduledDispatch = void 0, e;
}
function vs(t, e) {
  return t === void 0 ? e : e === void 0 ? t : Math.min(t, e);
}
function Le(t) {
  return De(t) ? 0 : Ze(t) || t.EventDataType === Wt ? 2 : 1;
}
function Es(t, e) {
  const n = G(t.accountId, e.pathname);
  return !!n && Ie(t, e.event, n).missingKeys.length > 0;
}
function Is(t, e, n, i) {
  const r = t.pending.find((s) => s.pathname === i);
  return !!r && Le(n) < Le(r.event) && !(Be(n) && Es(e, r));
}
function wc(t, e, n) {
  const i = t.scheduledDispatch;
  if (i?.pathname === n.pathname && (n.triggeringUserId === void 0 || n.triggeringUserId === i.heldForUserId) && (Le(n.event) <= Le(i.event) || Be(i.event) && Es(e, n))) {
    i.triggeredAt = Math.min(i.triggeredAt, n.triggeredAt ?? i.triggeredAt), i.intentSeen ?? (i.intentSeen = n.intentSeen ?? fe(n.event));
    return;
  }
  const r = t.pending.findIndex((o) => o.pathname === n.pathname), s = t.pending[r];
  if (!s || Le(n.event) > Le(s.event)) {
    ce(t, e, n);
    return;
  }
  t.pending[r] = {
    ...s,
    triggeredAt: vs(s.triggeredAt, n.triggeredAt),
    intentSeen: s.intentSeen ?? n.intentSeen ?? fe(n.event)
  };
}
function ce(t, e, n) {
  const i = t.pending.findIndex((r) => r.pathname === n.pathname);
  if (i >= 0) {
    if (Is(t, e, n.event, n.pathname))
      return;
    const r = t.pending[i];
    t.pending[i] = {
      ...n,
      triggeredAt: vs(r.triggeredAt, n.triggeredAt),
      intentSeen: n.intentSeen ?? r.intentSeen ?? fe(r.event),
      ...t.lateRefire || r.lateRefire ? { lateRefire: !0 } : {}
    };
    return;
  }
  t.pending.push(t.lateRefire ? { ...n, lateRefire: !0 } : n);
}
function me(t) {
  const e = t.attributeKeys;
  return e.find((n) => n.toLowerCase() === "email") ?? (t.readEmailInput === !0 ? e.find((n) => n.toLowerCase() === Lr) : void 0);
}
function Ht(t) {
  return t.toLowerCase() === Lr;
}
function ze(t) {
  const e = U(t.filteredUser);
  return e === null ? null : `${e}:${Rt(t)}`;
}
function Sc(t) {
  $o(ze(t), t.formEmailOwner);
}
function zn(t, e, n = {}, i = () => !0, r = !0) {
  const s = e.toLowerCase(), o = new Set(
    [e, "email", "emailsha256", t.mappedEmailSha256Key].filter((l) => h(l) && l !== "").flatMap((l) => [l.toLowerCase(), l.toLowerCase() + Wn])
  ), a = t.getCurrentUser(), c = { ...t.getLocalSessionAttributes() };
  return r || delete c[e], [
    n,
    t.userAttributes,
    t.filteredUser?.getAllUserAttributes?.() ?? {},
    t.getUserIdentities(),
    a?.getAllUserAttributes?.() ?? {},
    a?.getUserIdentities?.().userIdentities ?? {},
    c
  ].some(
    (l) => Object.keys(l).some((d) => {
      const f = d.toLowerCase(), g = O(l, d);
      return o.has(f) && !S(g) && (f !== s || i(g));
    })
  );
}
function As(t) {
  return (e) => !h(e) || !Sr(e) && (t === void 0 || e.trim().toLowerCase() !== t.toLowerCase());
}
function tt(t, e, n) {
  return Vr(t.getOutgoingAttributes(e, n), t.mappedEmailSha256Key);
}
function nt(t, e, n, i = {}, r) {
  return e.readEmailInput !== !0 ? "read_disabled" : Gr(e, window.location.pathname) ? !t.isForwardingAllowed() || !t.isPreselectionPrivacyAllowed() || t.isTargetingDisabled() ? (Tr(t.formEmailOwner), "privacy_blocked") : t.isEmailIdentityFiltered() ? "email_filtered" : zn(t, n, i, r) ? "partner_email" : void 0 : "off_route";
}
function Cc(t, e, n, i) {
  const r = nt(t, e, n, i.EventAttributes ?? {});
  if (r) return r;
  const { emails: s, ambiguous: o, unfilled: a } = Cr(!0);
  return s.size > 1 || o ? "multiple_emails" : s.size === 1 && Ht(n) ? "unhashed" : a ?? "no_field";
}
function Lc(t, e, n) {
  const i = window.location.pathname, r = G(e.accountId, i), s = r && me(r);
  return !!s && Pn(t, i).length > 0 && Pn(t, i).every(
    (o) => !nt(e, r, s, o.event.EventAttributes ?? {})
  ) && n.isTrusted === !0 && wr(n.target);
}
function Pn(t, e) {
  return [...t.scheduledDispatch?.pathname === e ? [t.scheduledDispatch] : [], ...t.pending.filter((i) => i.pathname === e)];
}
function Ps(t, e, n, i) {
  const r = me(e);
  if (!r) return;
  const s = Ht(r), o = O(n, r), a = !S(o), c = i.EventAttributes ?? {};
  if (
    // A partner's hash never looks like an email, so it would read as malformed: it is never replaced.
    a && (s || !(h(o) && Sr(o))) || nt(t, e, r, c, a ? As() : void 0)
  )
    return;
  const u = Un(), l = u && s ? Fn(u, ze(t), t.formEmailOwner) : u;
  if (l)
    return n[r] = l, { key: r, replaced: a };
}
function Tc(t, e, n, i) {
  const r = window.location.pathname, s = G(e.accountId, r), o = s && me(s), a = e.hashSha256, c = ze(e), u = (f) => {
    if (f.isKitReady() && !f.isPreselectionEnabled()) return !1;
    const g = Pn(t, r), p = (v) => nt(f, s, o, v);
    return g.length === 0 ? !p() : g.every((v) => !p(v.event.EventAttributes ?? {}));
  };
  if (!o || !Ht(o) || !a || n.isTrusted !== !0 || !u(e) || !wr(n.target))
    return !1;
  const l = Un();
  return !!l && Yo(l, c, a, { keep: () => {
    const f = e.getCurrentHost();
    return ze(f) === c && u(f);
  }, onHashed: i }, e.formEmailOwner);
}
function Oc(t, e, n, i) {
  if (!Ht(e)) return !0;
  const r = G(t.accountId, window.location.pathname);
  if (!r || r !== i || nt(t, r, e)) return !1;
  const s = Un();
  return !!s && Fn(s, ze(t), t.formEmailOwner) === n;
}
function qn(t, e) {
  const n = me(e);
  return $(t.filteredUser) || e.readEmailInput === !0 && !!n && Vt(t, e, {}).includes(n);
}
function bs(t, e) {
  const n = Ye(t.filteredUser), i = t.getCurrentUser(), r = Ye(i), s = U(t.filteredUser), o = U(i), a = [...e.identityKeys ?? [], "email", "emailsha256"];
  t.mappedEmailSha256Key && a.push(t.mappedEmailSha256Key);
  const c = new Set(a.map((f) => f.toLowerCase())), u = i?.getAllUserAttributes?.() ?? {}, l = [t.userAttributes, u].some(
    (f) => Object.entries(f).some(
      ([g, p]) => c.has(g.toLowerCase()) && h(p) && p.length > 0
    )
  );
  let d = "no_identities";
  return t.filteredUser ? o !== null && s !== o ? d = "mpid_mismatch" : r.length > 0 && (d = "kit_user_lacks_identities") : d = "no_filtered_user", {
    identity_reason: d,
    kit_identity_types: Et(n),
    current_identity_types: Et(r),
    mpid_match: o === null ? "unknown" : s === o,
    identity_attribute_present: l
  };
}
function Vt(t, e, n) {
  const i = $r(t) ? e.widenedOptionalAttributeKeys ?? [] : [], r = new Set(
    [...e.optionalAttributeKeys ?? [], ...i].map((o) => o.toLowerCase())
  ), s = Ut(t, e, n);
  return e.attributeKeys.filter(
    (o) => !r.has(o.toLowerCase()) && S(O(n, o)) && O(s, o) === void 0
  );
}
function Ie(t, e, n, i = !0) {
  const r = Gs(
    t.filteredUser?.getAllUserAttributes?.() || {},
    t.perCallMappedNames
  ), s = new Set(n.identityKeys ?? []);
  let o;
  const a = {};
  for (const d of n.attributeKeys) {
    const f = t.getEventAttributeValue(e, d), g = O(t.userAttributes, d);
    let p = !S(f) || qr(t, n, d) ? f : S(g) ? O(r, d) : g;
    if (S(p) && s.has(d)) {
      o || (o = t.getUserIdentities());
      const v = O(o, d);
      p = h(v) && v !== "" ? v : void 0;
    }
    S(p) || (a[d] = p);
  }
  const c = n.targetPageIdentifierAttribute;
  if (c !== void 0) {
    const d = [e.EventAttributes ?? {}, t.userAttributes, r].map((f) => Mt(f, c)).find((f) => !S(f));
    if (d !== void 0) {
      const f = c.toLowerCase(), g = Object.keys(a).filter((p) => p.toLowerCase() === f);
      for (const p of g.length > 0 ? g : [c])
        a[p] = d;
    }
  }
  const u = e.EventAttributes ?? {};
  for (const d of Object.keys(n.preselectAttributeDefaults ?? {})) {
    if (!S(t.getEventAttributeValue(e, d)))
      continue;
    const f = Object.keys(u).find(
      (g) => g.toLowerCase() === d.toLowerCase() && !S(u[g])
    );
    f !== void 0 && (a[f] = u[f]);
  }
  const l = i ? Ps(t, n, a, e) : void 0;
  return {
    collected: a,
    missingKeys: ws(t, n, a),
    formEmail: l
  };
}
function ws(t, e, n) {
  const i = { ...n };
  return bn(e, i, t.getLocalSessionAttributes()), Vt(t, e, i);
}
function kc(t, e, n, i) {
  return e ? Vt(t, e, n).includes(i) : S(O(n, i));
}
function Rc(t, e, n) {
  const i = e.readEmailInput === !0 ? me(e) : void 0;
  return i && Vt(t, e, n).includes(i) && !S(Mt(t.getLocalSessionAttributes(), i)) ? i : void 0;
}
function bn(t, e, n, i = !1) {
  const r = t?.readEmailInput === !0 ? me(t) : void 0;
  if (!r || !i && !S(O(e, r))) return;
  const s = Mt(n, r);
  S(s) || (e[r] = s);
}
const Ss = /* @__PURE__ */ new WeakMap();
function tn(t) {
  return Ss.get(t);
}
const Cs = /* @__PURE__ */ new WeakMap();
function Dc(t) {
  return Cs.get(t);
}
function Nc(t, e, n) {
  n && Ss.set(e, n);
  const i = (s) => {
    n?.();
    const o = e[bt] ? "redacted" : s instanceof Error ? s.message : String(s);
    t.log({
      message: `Rokt Kit: Preselect selectPlacements call failed: ${o}`,
      code: "PRESELECT_DISPATCH_FAILED"
    });
  };
  let r;
  try {
    r = t.selectPlacements(e);
  } catch (s) {
    i(s);
    return;
  }
  Promise.resolve(r).catch(i);
}
const Ni = /* @__PURE__ */ new Map(), Mi = /* @__PURE__ */ new Map();
function Ui(t, e, n) {
  const i = t.get(e), r = { previous: n, earlier: i };
  return i && (i.later = r), t.set(e, r), r;
}
function Fi(t, e, n, i) {
  const { earlier: r, later: s } = n;
  if (s) {
    s.previous = n.previous, s.earlier = r, r && (r.later = s);
    return;
  }
  i(n.previous), r && (r.later = void 0), t.get(e) === n && (r ? t.set(e, r) : t.delete(e));
}
function jt(t, e, n, i) {
  try {
    const r = It(e, n), s = r ? Ut(t, r, i) : void 0, o = mn(i, s), a = t.getOutgoingAttributes(i, n), c = Object.keys(a).sort().filter((m) => Qe(m, t.mappedEmailSha256Key) && !S(O(a, m))), u = (m) => wa(m, t.mappedEmailSha256Key), l = [...new Set(c.filter(u).map((m) => m.toLowerCase()))].sort().map((m) => [m, !0]), d = [
      ...c.filter((m) => !u(m)).map((m) => [m, O(a, m)]),
      ...l
    ], f = Object.keys(r?.preselectAttributeDefaults ?? {}), g = (m) => f.some((L) => L.toLowerCase() === m.toLowerCase()), p = {};
    for (const [m, L] of Object.entries(o))
      g(m) || (p[m] = u(m) ? !S(L) : L);
    for (const m of f) {
      const L = Object.keys(a).filter((T) => T.toLowerCase() === m.toLowerCase() && !S(a[T])).sort().map((T) => [T, a[T]]);
      L.length > 0 && (p[m] = u(m) ? !0 : L);
    }
    const v = JSON.stringify(p), E = [.../* @__PURE__ */ new Set([...r?.attributeKeys ?? [], ...Object.keys(o)])].filter((m) => !g(m) && !u(m)).sort().filter((m) => {
      const L = O(a, m);
      return L !== void 0 && L !== O(o, m);
    }).map((m) => [m, O(a, m)]), C = d.length > 0 ? `${v}|${JSON.stringify(d)}` : v, w = E.length > 0 ? `${C}>${JSON.stringify(E)}` : C, _ = r?.alternateTargetPageIdentifiers ? Re(r, i) : void 0, P = _ !== void 0 && _ !== n ? `${w}@${_}` : w, M = Qr(t.getPreselectFills(i, n) ?? s, a);
    return M ? { digest: re(`${P}#${M}`), unmarkedDigest: re(P) } : { digest: re(P) };
  } catch {
    return {};
  }
}
function Xn(t, e) {
  return t !== void 0 && e.digest !== void 0 && (t === e.digest || t === e.unmarkedDigest);
}
function Jn(t, e, n, i) {
  return un(t, e, n.digest, i) || n.unmarkedDigest !== void 0 && un(t, e, n.unmarkedDigest, i);
}
function Ls(t, e, n, i, r, s, o, a = !1, c, u = a, l, d, f, g = !1, p) {
  if (!Kn(t))
    return !1;
  const v = c ? { intent_kind: c.replace("intent_", "") } : {}, E = It(e, i), C = E?.targetPageIdentifierAttribute !== void 0, w = E && (C || E.alternateTargetPageIdentifiers) ? Re(E, t.filterAttributes(r)) : i;
  if (w === void 0) {
    const ne = E !== void 0 && Re(E, r) !== void 0;
    return N(t, "missed", "no_target_page_identifier", {
      ...v,
      ...ne ? { cause: "filtered" } : {}
    }), !1;
  }
  const _ = E ? Ut(t, E, r) : {}, P = t.getOutgoingAttributes(r, i), M = E ? Da(E, P) : void 0;
  if (M)
    return N(t, "skipped", `skip_value:${M}`, v), !1;
  const m = Bn(e, n, E, r), L = jt(t, e, i, r), T = L.digest;
  if (c && Jn(e, i, L, c !== "intent_cart"))
    return N(t, "skipped", "active_preselection", v), !0;
  if (a && Oe(m)?.byEvent)
    return N(t, "skipped", "active_preselection"), !1;
  const R = T !== void 0 ? Oe(m) : null;
  if (T !== void 0) {
    if (Xn(R?.attributesDigest, L))
      return N(t, "skipped", "active_preselection", v), !0;
    to(
      m,
      T,
      u || !!c && Oe(m)?.byEvent === !0
    );
  }
  const H = Object.keys(_).filter((ne) => O(P, ne) === _[ne]);
  N(t, "fired", g ? "intent_refire" : s, {
    identity_types: Et(Ye(t.filteredUser)),
    ...l ? { email_source: "input" } : {},
    ...l?.replaced ? { email_replaced: !0 } : {},
    ...c ? {
      ...v,
      intent_route: f ? f.route : "entry",
      ...d ? { intent_source: d } : {},
      ...f ? { logged_in: f.loggedIn } : {}
    } : {},
    ...jn(t),
    ...H.length > 0 ? { defaulted_keys: H.join(",") } : {}
  });
  const I = `${e}:${i}`, W = Ui(
    Ni,
    I,
    ko(
      e,
      i,
      T,
      c === "intent_cart",
      E ? Vn(E) ?? null : void 0
    )
  ), F = T !== void 0 ? Ui(Mi, m, R) : void 0;
  let K = !1;
  const se = () => {
    K || (K = !0, F && Fi(
      Mi,
      m,
      F,
      (ne) => no(m, ne, T)
    ), Fi(
      Ni,
      I,
      W,
      (ne) => Ro(e, i, ne, T)
    ));
  }, V = E ? Rc(t, E, r) : void 0, le = {
    attributes: { ...r, [ys]: o },
    preselect: !0,
    identifier: w,
    // The entry that fired travels with the call, so its defaults and cache keys never come from another entry whose
    // target value the call's identifier also matches.
    ...w !== i ? { [An]: i } : {},
    omitUrl: !0,
    ...l ? {
      [bt]: {
        key: l.key,
        mpid: U(t.filteredUser),
        ...l.replaced ? { replaced: !0 } : {}
      }
    } : {},
    ...f ? { [In]: { mpid: U(t.filteredUser), requireLogin: f.requireLogin } } : {},
    ...V ? { [En]: V } : {}
  };
  return V && p && Cs.set(le, p), Nc(t, le, se), !0;
}
function $t(t, e, n, i, r, s, o, a, c) {
  return Ls(
    t,
    e,
    n,
    n,
    i,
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
function Mc(t, e) {
  if (!e.accountId || !e.isKitReady())
    return;
  const n = Nn(e.accountId);
  if (!n)
    return;
  if (t.pending.some((o) => o.pathname === n.pathname)) {
    ae(e.accountId);
    return;
  }
  if (!e.isPreselectionEnabled()) {
    ae(e.accountId);
    return;
  }
  if (!$(e.filteredUser) || (ae(e.accountId), U(e.filteredUser) !== n.mpid))
    return;
  const i = G(e.accountId, n.pathname);
  if (!i || i.targetPageIdentifier !== n.identifier)
    return;
  if (!n.byEvent && Dt(e)) {
    N(e, "missed", "recovery_awaits_intent");
    return;
  }
  const r = or(n.attributes), s = ws(e, i, r);
  if (s.length > 0) {
    for (const o of s)
      N(e, "missed", `missing_persisted_attribute:${o}`, jn(e));
    return;
  }
  $t(
    e,
    e.accountId,
    n.identifier,
    r,
    "recovered",
    et("recovered", i, n.pathname)
  );
}
function Ts(t, e, n) {
  if (e.waitingFor !== "intent" || e.intentSeen)
    return !1;
  const i = G(t.accountId, e.pathname);
  return !!i && i === G(t.accountId, n);
}
function wn(t, e) {
  xn(t) && N(t, "missed", "left_trigger_path", {
    waiting_for: e.waitingFor,
    has_identity: $(t.filteredUser),
    ...Tt(e.triggeredAt)
  });
}
function Ne(t, e, n, i = window.location.pathname, r, s = Date.now(), o) {
  const a = t.pending.filter((l) => l.pathname !== i);
  if (a.length > 0) {
    const l = e.accountId ? Nn(e.accountId) : null;
    e.accountId && l && a.some((d) => d.pathname === l.pathname) && ae(e.accountId), a.forEach((d) => {
      Ts(e, d, i) ? t.intentWaitMovedWithin = G(e.accountId, i) : wn(e, d);
    }), t.pending = t.pending.filter((d) => d.pathname === i);
  }
  const c = ye(t), u = c !== void 0 && c.pathname === i && De(c.event);
  if (c && !u) {
    const l = G(e.accountId, c.pathname);
    k(c.pathname) !== k(i) && l?.releaseHoldOnRouteChange ? (Zn(t, e, c, "hold_released_on_route_change"), t.pending = t.pending.filter((d) => d.pathname === c.pathname ? (wn(e, d), !1) : !0)) : Ki(e, c, i);
  }
  Uc(t, e, n, i, r, s, u, o), u && t.scheduledDispatch === void 0 && Ki(e, c, i);
}
function Ki(t, e, n) {
  N(t, "missed", "hold_cancelled", {
    held_ms: Date.now() - e.heldAt,
    same_path: e.pathname === n
  });
}
function Uc(t, e, n, i, r, s, o, a) {
  const c = t.pending.find((d) => k(d.pathname) === k(i));
  a ?? (a = fe(n) ?? c?.intentSeen ?? fe(c?.event));
  const u = { event: n, pathname: i, triggeringUserId: r, triggeredAt: s, intentSeen: a };
  if (e.isTargetingDisabled() || !e.isPreselectionPrivacyAllowed())
    return;
  const l = G(e.accountId, i);
  if (!l) {
    Gc(e, i);
    return;
  }
  if (l.alternateTargetPageIdentifiers && !fe(n) && !ve(l, n) && Ta(l, s), !(r !== void 0 && U(e.filteredUser) !== r)) {
    if (!a && !ve(l, n) && Dt(e))
      return Fc(t, e, u, l, c);
    if (!e.isKitReady())
      return Kc(t, e, u, l);
    if (e.isPreselectionEnabled()) {
      if (Qn(e, l, n), !qn(e, l)) {
        N(e, "missed", "no_valid_identity", bs(e, l)), ce(t, e, { ...u, waitingFor: "identity" });
        return;
      }
      if (l.dispatchDelayMs !== void 0 && !ve(l, n) && !Ze(n) && !a)
        return xc(t, e, u, l.dispatchDelayMs, o);
      Os(
        t,
        e,
        n,
        i,
        l,
        r,
        s,
        void 0,
        a,
        a ? c : void 0
      );
    }
  }
}
function Fc(t, e, n, i, r) {
  const s = t.intentWaitMovedWithin === i;
  t.intentWaitMovedWithin = void 0;
  const o = s || r?.waitingFor === "intent" && r.awaitingIntentLogged === !0, a = e.isKitReady() && e.isPreselectionEnabled();
  ce(t, e, {
    ...n,
    // Bound to an identified shopper, as a timer hold is, so another user's click never sends
    // this page view's attributes. A guest stays unbound so signing in at checkout still fires.
    triggeringUserId: n.triggeringUserId ?? ($(e.filteredUser) ? U(e.filteredUser) : void 0),
    waitingFor: "intent",
    awaitingIntentLogged: o || a
  }), !o && a && N(e, "held", "awaiting_intent"), a && Qn(e, i, n.event);
}
function Kc(t, e, n, i) {
  const { event: r, pathname: s, intentSeen: o } = n;
  if (Is(t, e, r, s))
    return;
  const a = [], c = U(e.filteredUser);
  if (e.accountId && c && $(e.filteredUser)) {
    const { collected: u, missingKeys: l, formEmail: d } = Ie(e, r, i);
    if (l.length === 0 && !d) {
      const f = or(u);
      (ve(i, r) || !!o ? Ci(
        e.accountId,
        s,
        i.targetPageIdentifier,
        f,
        c,
        !0
      ) : Ci(e.accountId, s, i.targetPageIdentifier, f, c)) || a.push(Mn("queued", "persist_failed"));
    }
  }
  ce(t, e, { ...n, storedDiagnostics: a, waitingFor: "launcher" });
}
function xc(t, e, n, i, r) {
  const { event: s, pathname: o, triggeredAt: a } = n, c = U(e.filteredUser), u = Math.min(i, Math.max(0, a + i - Date.now())), l = { event: s, pathname: o, heldAt: Date.now(), heldForUserId: c, triggeredAt: a };
  t.scheduledDispatch = l, r || N(e, "held", "dispatch_delay", { delay_ms: u }), t.dispatchTimer = setTimeout(() => {
    t.dispatchTimer = void 0, t.scheduledDispatch = void 0, Zn(t, e, l);
  }, u);
}
function Qn(t, e, n) {
  if (!t.accountId) return;
  const i = me(e), r = e.readEmailInput === !0 && !!i && (zn(t, i, n.EventAttributes ?? {}) || Ps(t, e, {}, n) !== void 0);
  wo(
    t.accountId,
    e.targetPageIdentifier,
    $(t.filteredUser) || r
  );
}
function Gc(t, e) {
  const n = t.accountId;
  !n || t.isKitReady() && !t.isPreselectionEnabled() || z(n).forEach((i) => {
    Kr(i).some((r) => Aa(r, e)) && Oo(n, i.targetPageIdentifier);
  });
}
function Zn(t, e, n, i, r) {
  Wc(
    t,
    e.getCurrentHost(),
    n.event,
    n.pathname,
    n.heldForUserId,
    n.triggeredAt,
    i,
    r ?? n.intentSeen
  );
}
function Wc(t, e, n, i, r, s, o, a) {
  const c = G(e.accountId, i);
  if (!c || e.isTargetingDisabled() || !e.isPreselectionPrivacyAllowed())
    return;
  const u = { event: n, pathname: i, triggeringUserId: r, triggeredAt: s, intentSeen: a };
  if (!a && !ve(c, n) && !Ze(n) && Dt(e)) {
    const l = e.isKitReady() && e.isPreselectionEnabled();
    ce(t, e, { ...u, waitingFor: "intent", awaitingIntentLogged: l }), l && N(e, "held", "awaiting_intent");
    return;
  }
  if (!e.isKitReady()) {
    ce(t, e, { ...u, waitingFor: "launcher" });
    return;
  }
  if (e.isPreselectionEnabled()) {
    if (!qn(e, c)) {
      N(e, "missed", "no_valid_identity", bs(e, c)), ce(t, e, { ...u, waitingFor: "identity" });
      return;
    }
    U(e.filteredUser) === r && Os(t, e, n, i, c, r, s, o, a);
  }
}
function Os(t, e, n, i, r, s, o, a, c, u) {
  if (!e.isPreselectionPrivacyAllowed()) return;
  const { collected: l, missingKeys: d, formEmail: f } = Ie(e, n, r), g = { event: n, pathname: i, triggeringUserId: s, triggeredAt: o, intentSeen: c }, p = t.lastResolvedPageView, v = X[X.length - 1], E = k(i);
  if (Ze(n) && p && p.accountId === e.accountId && p.pathname === E && p.route === v && p.userId === U(e.filteredUser) && p.identifier === r.targetPageIdentifier && p.attributeKeys.some(
    (m) => r.attributeKeys.includes(m) && S(O(l, m))
  ))
    return;
  if (d.length > 0) {
    const m = Ye(e.filteredUser), L = me(r);
    for (const T of d)
      N(e, "missed", `missing_attribute:${T}`, {
        identity_types: Et(m),
        key_is_identity: m.some((R) => R.toLowerCase() === T.toLowerCase()),
        ...T === L ? { email_reason: Cc(e, r, T, n) } : {},
        ...jn(e)
      });
    ce(t, e, { ...g, waitingFor: "attribute" });
    return;
  }
  const C = c ?? fe(n);
  if (C && !tt(e, l, r.targetPageIdentifier)) {
    t.noEmailLoggedPathname !== E && (t.noEmailLoggedPathname = E, N(e, "missed", "no_strict_email", {
      intent_kind: C.replace("intent_", ""),
      has_identity: $(e.filteredUser)
    })), ce(t, e, { ...g, intentSeen: C, waitingFor: "attribute" });
    return;
  }
  t.noEmailLoggedPathname = void 0, u && (t.pending = t.pending.filter((m) => m !== u));
  const w = ve(r, n), _ = C ?? (w ? "event" : De(n) ? "pathname" : "pageview"), P = s !== void 0 ? s : $(e.filteredUser) ? U(e.filteredUser) : void 0;
  Ls(
    e,
    e.accountId || "",
    k(i),
    r.targetPageIdentifier,
    l,
    a ?? (C ? "intent" : w ? "event_trigger" : "fired"),
    et(_, r, i),
    w && !C,
    C,
    w,
    f,
    C ? t.intentSource : void 0,
    void 0,
    t.lateRefire === !0,
    () => wc(t, e, { ...g, triggeringUserId: P, waitingFor: "attribute" })
  ) && (Be(n) || w) && (t.lastResolvedPageView = {
    accountId: e.accountId,
    pathname: E,
    route: v,
    userId: U(e.filteredUser),
    identifier: r.targetPageIdentifier,
    attributeKeys: Object.keys(l)
  });
}
function xi(t, e, n = window.location.pathname) {
  t.cartPageViewPathname = k(n), ks(t, e, n);
}
function ks(t, e, n) {
  const i = Ue(e.accountId);
  if (!i || t.cartPageViewPathname !== k(n) || // The cart entry's own route waits for its add-to-cart click, and another entry's route is a checkout step the
  // shopper reaches after the cart, where a call made for the cart page is rarely used.
  G(e.accountId, n) !== void 0 || !Kn(e)) {
    t.cartPageViewPathname = void 0;
    return;
  }
  if (!e.isKitReady()) return;
  if (!e.isPreselectionEnabled()) {
    t.cartPageViewPathname = void 0;
    return;
  }
  const r = e.accountId;
  if (Wo(r, i.targetPageIdentifier, re(ns(n)))) {
    t.cartPageViewPathname = void 0;
    return;
  }
  const s = ts(e, i.cartUserAttribute);
  if (!(es(s) || Lo(r, U(e.filteredUser))) || !$(e.filteredUser)) return;
  const a = is(s);
  if (a !== void 0 && xo(r, i.targetPageIdentifier, a, U(e.filteredUser)))
    return;
  const { collected: c, missingKeys: u } = Ie(e, Qa, i, !1);
  if (u.length > 0 || !tt(e, c, i.targetPageIdentifier)) return;
  t.cartPageViewPathname = void 0;
  const l = jt(e, r, i.targetPageIdentifier, c), d = Oe(Bn(r, i.targetPageIdentifier, i, c));
  Jn(r, i.targetPageIdentifier, l) || Xn(d?.attributesDigest, l) || $t(
    e,
    r,
    i.targetPageIdentifier,
    c,
    "fired",
    et("pageview_cart", i),
    void 0,
    void 0,
    { requireLogin: !1 }
  );
}
function Hc(t, e, n = window.location.pathname) {
  if (Mc(t, e), cc(t, e), t.cartPageViewPathname !== void 0 && ks(t, e, n), t.pending.length === 0)
    return;
  const i = t.pending;
  t.pending = [], i.forEach((r) => {
    const { event: s, pathname: o, storedDiagnostics: a, triggeringUserId: c, triggeredAt: u, waitingFor: l, intentSeen: d } = r, f = xn(e), g = $(e.filteredUser), p = Tt(u);
    if (f && l === "identity" && g && N(e, "identity_arrived", "pending_identity", {
      ...p,
      on_trigger_path: o === n
    }), o !== n) {
      Ts(e, r, n) ? t.intentWaitMovedWithin = G(e.accountId, n) : wn(e, { waitingFor: l, triggeredAt: u });
      return;
    }
    if (l === "intent" && !d) {
      const v = G(e.accountId, o);
      if (v && Dt(e)) {
        !r.awaitingIntentLogged && e.isKitReady() && e.isPreselectionEnabled() && (N(e, "held", "awaiting_intent"), Qn(e, v, s), r.awaitingIntentLogged = !0), t.pending.push(r);
        return;
      }
    }
    f && a?.forEach((v) => e.logPlacementDiagnostic(v)), t.scheduledDispatch?.pathname !== o && _s(
      t,
      r.lateRefire === !0,
      () => Ne(t, e, s, o, c, u, d)
    );
  });
}
function Vc() {
  return {
    context: null,
    lifecycle: "idle",
    recreateInFlight: null
  };
}
function jc(t, e) {
  t.context = {
    accountId: e.accountId,
    launcherOptions: { ...e.launcherOptions },
    legacyRoktExtensions: [...e.legacyRoktExtensions]
  };
}
function $c(t) {
  t.lifecycle = "attached";
}
function Yc(t) {
  t.lifecycle !== "idle" && (t.lifecycle = "terminated");
}
function Bc(t) {
  t.lifecycle = "terminated";
}
function zc(t) {
  t.context = null, t.lifecycle = "idle", t.recreateInFlight = null;
}
function qc(t, e, n) {
  if (t.recreateInFlight)
    return t.recreateInFlight;
  if (t.lifecycle !== "terminated" || !t.context || !e)
    return;
  t.lifecycle = "recreating";
  const i = t.context;
  return t.recreateInFlight = n(i).finally(() => {
    t.recreateInFlight = null;
  }), t.recreateInFlight;
}
const Gi = "rokt:intent", Wi = "LEAD_CAPTURE_SUBMITTED";
class Xc {
  constructor(e) {
    this.handlers = e, this.config = null, this.dispatchedForPageView = !1;
  }
  configure(e) {
    this.config = e, this.dispatchedForPageView = !1, this.detachListeners(), this.isIdentityCaptureBridgeEnabled(this.config) && (this.leadCaptureSubmittedListener = (n) => {
      const i = this.parseLeadCaptureSubmittedPayload(n);
      i && this.handlers.onLeadCaptureSubmitted(i);
    }, window.addEventListener(Wi, this.leadCaptureSubmittedListener)), this.isExitIntentBridgeEnabled(this.config) && (this.exitIntentListener = (n) => this.handleExitIntentEvent(n), window.addEventListener(Gi, this.exitIntentListener));
  }
  resetPageViewState() {
    this.dispatchedForPageView = !1;
  }
  dispose() {
    this.detachListeners(), this.config = null, this.dispatchedForPageView = !1;
  }
  detachListeners() {
    this.exitIntentListener && (window.removeEventListener(Gi, this.exitIntentListener), this.exitIntentListener = void 0), this.leadCaptureSubmittedListener && (window.removeEventListener(Wi, this.leadCaptureSubmittedListener), this.leadCaptureSubmittedListener = void 0);
  }
  isExitIntentBridgeEnabled(e) {
    return !!(e && e.enabled !== !1);
  }
  isIdentityCaptureBridgeEnabled(e) {
    if (!this.isExitIntentBridgeEnabled(e))
      return !1;
    const n = e ? e.identityCapture : void 0;
    return y(n) ? n.enabled === !0 : !1;
  }
  allowCustomUserAttributes(e) {
    const n = e ? e.identityCapture : void 0;
    return y(n) ? n.allowCustomUserAttributes === !0 : !1;
  }
  getAllowedUserAttributeKeys(e) {
    const n = e ? e.identityCapture : void 0;
    if (!y(n))
      return /* @__PURE__ */ new Set();
    const i = n.allowedUserAttributeKeys;
    if (!Array.isArray(i))
      return /* @__PURE__ */ new Set();
    const r = i.filter((s) => h(s)).map((s) => s.trim()).filter((s) => s.length > 0);
    return new Set(r);
  }
  extractExitIntentReason(e) {
    return e instanceof CustomEvent && e.detail && h(e.detail.reason) ? e.detail.reason : "unknown";
  }
  handleExitIntentEvent(e) {
    const n = this.extractExitIntentReason(e);
    if (this.dispatchedForPageView || !this.handlers.isKitReady() || !(n === "mouse-exit-top" || n === "scroll-up-fast" || n === "idle" || n === "leave-link"))
      return;
    this.dispatchedForPageView = !0;
    const r = this.config && y(this.config.attributes) ? this.config.attributes : {};
    this.handlers.onExitIntent(
      n,
      r
    ) || (this.dispatchedForPageView = !1);
  }
  parseLeadCaptureSubmittedPayload(e) {
    if (!(e instanceof CustomEvent) || !y(e.detail))
      return null;
    const n = e.detail;
    if (!y(n.body))
      return null;
    const i = n.body, r = h(i.email) ? i.email : void 0, s = h(i.mobile_number) ? i.mobile_number : void 0, o = {};
    h(r) && r.length > 0 && (o.email = r), h(s) && s.length > 0 && (o.mobile_number = s);
    const a = {}, c = this.allowCustomUserAttributes(this.config), u = this.getAllowedUserAttributeKeys(this.config);
    this.mergeLeadCaptureUserAttributes(
      a,
      y(i.userAttributes) ? i.userAttributes : null,
      c,
      u
    );
    const l = h(i.rclid) ? i.rclid : void 0;
    l && l.length > 0 && (a.rokt_rclid = l);
    const d = h(i.accountID) ? i.accountID : void 0;
    d && d.length > 0 && (a.rokt_account_id = d);
    const f = h(i.referralCreativeID) ? i.referralCreativeID : void 0;
    return f && f.length > 0 && (a.rokt_referral_creative_id = f), { identities: o, userAttributes: a };
  }
  isSafeLeadCaptureUserAttributeKey(e) {
    return e === "__proto__" || e === "constructor" || e === "prototype" ? !1 : /^[a-zA-Z0-9_.-]+$/.test(e);
  }
  isSupportedLeadCaptureUserAttributeValue(e) {
    return h(e) || typeof e == "number" || typeof e == "boolean" ? !0 : Array.isArray(e) ? e.every((n) => h(n)) : !1;
  }
  mergeLeadCaptureUserAttributes(e, n, i, r) {
    if (n)
      for (const [s, o] of Object.entries(n))
        !i || !r.has(s) || this.isSafeLeadCaptureUserAttributeKey(s) && this.isSupportedLeadCaptureUserAttributeValue(o) && (e[s] = o);
  }
}
const dt = ["noTargeting", "noFunctional", "doNotShareOrSell"], Jc = { noTargeting: !1, noFunctional: !1, doNotShareOrSell: !1 }, q = "Rokt", Qc = 7, ht = 181, Zc = "selectPlacements", el = ["paypalpayerid"], tl = "Auto Button Click", nl = "Auto Link Click", Hi = "rokt_placement", il = /^[a-z0-9-]+(\.[a-z0-9-]+)*$/, rl = 500, sl = "apps.roktecommerce.com", ol = 0.1, al = "ThankYouPageJourney", cl = "rokt-launcher", ll = "rokt-thank-you-element", Vi = "data-rokt-kit", ul = "userIdentifiedInWorkspace", ji = 3, dl = 2, fl = "page_events", gl = "page_view_attributes", hl = "mparticle_session_id", $i = "mparticle_device_id", nn = "exit-intent", pl = [
  "3479519924056514560",
  "3484183287406608384",
  "3198447216177237634",
  "3292347205549055462"
], ml = "exit-intent-placement", rn = "exitIntentOrigin", _l = 500, ei = {
  UNKNOWN_ERROR: "UNKNOWN_ERROR",
  UNHANDLED_EXCEPTION: "UNHANDLED_EXCEPTION",
  IDENTITY_REQUEST: "IDENTITY_REQUEST",
  LOG_DELIVERY_FAILURE: "LOG_DELIVERY_FAILURE"
}, je = {
  ERROR: "ERROR",
  INFO: "INFO",
  WARNING: "WARNING"
}, yl = "apps.rokt-api.com", vl = "/v1/log", El = "/v1/errors", Il = 10, Al = 200, Pl = ["active_time_on_site_ms", "total_time_on_site_ms"];
function b() {
  return window.mParticle;
}
function Yi(t, e) {
  const i = [Yt(t), "/wsdk/integrations/launcher.js"].join("");
  return !e || e.length === 0 ? i : i + "?extensions=" + e.join(",");
}
function Bi(t) {
  return [Yt(t), "/rokt-elements/rokt-element-thank-you.js"].join("");
}
function Yt(t) {
  const e = t !== void 0 ? t : yl;
  return e.includes("://") ? e.replace(/\/+$/, "") : ["https://", e].join("");
}
function Rs(t, e, n) {
  if (t)
    return t.startsWith("http://") || t.startsWith("https://") ? t : "https://" + t;
  const r = e?.includes("://") && !/^https?:\/\//i.test(e) ? void 0 : e;
  return Yt(r) + n;
}
function zi(t, e, n) {
  const i = document.getElementById(t);
  if (i)
    return i.hasAttribute(Vi) ? null : (n?.onLoad && i.addEventListener("load", n.onLoad, { once: !0 }), n?.onError && i.addEventListener("error", n.onError, { once: !0 }), i);
  const r = document.head || document.body, s = document.createElement("script");
  return s.id = t, s.setAttribute(Vi, ""), s.type = "text/javascript", s.src = e, s.async = !0, s.crossOrigin = "anonymous", s.fetchPriority = "high", n?.onLoad && (s.onload = n.onLoad), n?.onError && (s.onerror = n.onError), r.appendChild(s), null;
}
function qi(t) {
  try {
    return new URL(t, window.location.href);
  } catch {
    return null;
  }
}
function Xi(t) {
  if (!t)
    return "origin=unparseable extensions=";
  const e = (t.searchParams.get("extensions") ?? "").slice(0, Al);
  return `origin=${t.origin} extensions=${e}`;
}
function Se(t) {
  if (!t)
    return [];
  const e = ar(t);
  return e === void 0 ? (console.error("Settings string contains invalid JSON"), []) : e;
}
function Ji(t) {
  const e = t ? Se(t) : [], n = [], i = [];
  let r = !1;
  for (let s = 0; s < e.length; s++) {
    const o = e[s].value;
    o === "thank-you-journey" ? (r = !0, i.push(al)) : n.push(o);
  }
  return {
    roktExtensionsQueryParams: n,
    legacyRoktExtensions: i,
    loadThankYouElement: r
  };
}
async function bl(t, e) {
  const n = [];
  if (e)
    for (const i of t)
      n.push(e.use(i));
  return Promise.all(n);
}
function Qi(t) {
  if (!t)
    return {};
  const e = {};
  for (let n = 0; n < t.length; n++) {
    const i = t[n];
    e[i.jsmap] = i.value;
  }
  return e;
}
function Zi(t) {
  const e = {};
  if (!Array.isArray(t))
    return e;
  for (let n = 0; n < t.length; n++) {
    const i = t[n];
    if (!i || !h(i.value) || !h(i.map))
      continue;
    const r = i.value, s = i.map;
    e[r] || (e[r] = []), e[r].push({
      eventAttributeKey: s,
      conditions: Array.isArray(i.conditions) ? i.conditions : []
    });
  }
  return e;
}
function er(t, e, n) {
  return b().generateHash([t, e, n].join(""));
}
function wl(t) {
  let i = "mParticle_wsdkv_" + b().getVersion() + "_kitv_" + "3.44.1";
  return t && (i += "_" + t), i;
}
function tr(t) {
  return !!(t && pl.includes(t));
}
function Sn(t) {
  const e = document.createElement("iframe");
  e.style.display = "none", e.setAttribute("sandbox", "allow-scripts allow-same-origin"), e.src = t, e.onload = function() {
    e.onload = null, e.parentNode && e.parentNode.removeChild(e);
  };
  const n = document.body || document.head;
  n && n.appendChild(e);
}
function nr(t, e) {
  const n = re(window.location.origin);
  if (Me._allowedOriginHashes.indexOf(n) === -1 || Math.random() >= ol)
    return;
  const r = window.__rokt_li_guid__;
  if (!r || t && t.includes("://") && !/^https:\/\//i.test(t))
    return;
  const s = On(window.location.href), o = "version=" + encodeURIComponent(e ?? "") + "&launcherInstanceGuid=" + encodeURIComponent(r) + "&pageUrl=" + encodeURIComponent(s), a = t ? Yt(t) : "https://apps.rokt.com";
  Sn(a + "/v1/wsdk-init/index.html?" + o), Sn(
    "https://" + sl + "/v1/wsdk-init/index.html?" + o + "&isControl=true"
  );
}
function Sl() {
  return typeof window < "u" && !!window.location?.search?.toLowerCase().includes("mp_enable_logging=true");
}
function Cl() {
  if (typeof window > "u")
    return;
  const t = window.location?.href;
  return t ? On(t) : void 0;
}
function Ll() {
  return typeof window < "u" ? window.navigator?.userAgent : void 0;
}
class Ds {
  constructor() {
    this._logCount = {};
  }
  incrementAndCheck(e) {
    const i = (this._logCount[e] || 0) + 1;
    return this._logCount[e] = i, i > Il;
  }
}
class $e {
  constructor(e, n, i, r, s) {
    this._reporter = "mp-wsdk";
    const o = e.isLoggingEnabled;
    this._integrationName = n || "", this._launcherInstanceGuid = i, this._accountId = r || null, this._rateLimiter = s || new Ds(), this._isEnabled = Sl() || o;
  }
  send(e, n, i, r, s, o) {
    if (!(!this._isEnabled || this._rateLimiter.incrementAndCheck(n)))
      try {
        const a = {
          additionalInformation: {
            message: i,
            version: this._integrationName
          },
          severity: n,
          code: r || ei.UNKNOWN_ERROR,
          url: Cl(),
          deviceInfo: Ll(),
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
        }).then((u) => {
          if (!u.ok) {
            const l = new Error("HTTP " + u.status + " from log endpoint");
            throw l.statusCode = u.status, l;
          }
        }).catch((u) => {
          console.error("ReportingTransport: Failed to send log", u), o && o(u);
        });
      } catch (a) {
        console.error("ReportingTransport: Failed to send log", a), o && o(a);
      }
  }
}
class ir {
  constructor(e, n, i, r, s) {
    this._transport = new $e(e, n, i, r, s), this._errorUrl = Rs(e?.errorUrl, e?.integrationDomain, El);
  }
  report(e) {
    if (!e) return;
    const n = e.severity || je.ERROR;
    this._transport.send(this._errorUrl, n, e.message, e.code, e.stackTrace);
  }
}
class rr {
  constructor(e, n, i, r, s, o) {
    this._intentObserveLines = 0, this._transport = new $e(e, i, r, s, o), this._placementDiagnosticTransport = new $e(
      e,
      i,
      r,
      s
    ), this._preselectOutcomeTransport = new $e(e, i, r, s), this._loggingUrl = Rs(e?.loggingUrl, e?.integrationDomain, vl), this._errorReportingService = n;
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
    const n = e.code === "PRESELECT_FIRED" || e.code === "PRESELECT_ARRIVED";
    this._send(n ? this._preselectOutcomeTransport : this._placementDiagnosticTransport, e);
  }
  _send(e, n) {
    e.send(
      this._loggingUrl,
      je.INFO,
      n.message,
      n.code,
      void 0,
      (i) => {
        if (this._errorReportingService) {
          const r = typeof i.statusCode == "number";
          this._errorReportingService.report({
            message: "LoggingService: Failed to send log: " + i.message,
            code: ei.LOG_DELIVERY_FAILURE,
            severity: r ? je.ERROR : je.WARNING
          });
        }
      }
    );
  }
}
function Tl(t, e) {
  const n = pt(window.location.href), i = t.EventAttributes?.title, r = h(i) ? i : void 0, s = gr(t.EventAttributes, e) ? r : r || document.title, o = Js(), a = t.ActiveTimeOnSite;
  return {
    pageUrl: n,
    sourceMessageId: t.SourceMessageId,
    timestamp: t.Timestamp,
    ...s ? { pageTitle: s } : {},
    ...o !== void 0 ? { canonicalUrl: o } : {},
    ...Number.isFinite(a) ? { activeTimeOnSite: a } : {}
  };
}
const ie = class ie {
  constructor() {
    this.name = q, this.id = ht, this.moduleId = ht, this.isInitialized = !1, this.launcher = null, this.filters = {}, this.userAttributes = {}, this._perCallMappedNames = /* @__PURE__ */ new Set(), this.userIdentifiedInWorkspace = !1, this.testHelpers = null, this.placementEventMappingLookup = {}, this.placementEventAttributeMappingLookup = {}, this.integrationName = null, this.errorReportingService = null, this.loggingService = null, this._thankYouElementOnLoadCallback = null, this._isThankYouElementLoaded = !1, this._workspaceSearchInFlightPromise = null, this._launcherAttachState = Vc(), this._exitIntentConfig = null, this._exitIntentWatcher = new Xc({
      isKitReady: () => this.isKitReady(),
      onExitIntent: (e, n) => this.handleExitIntent(e, n),
      onLeadCaptureSubmitted: (e) => this.applyIdentityCapturePayload(e.identities, e.userAttributes)
    }), this._exitIntentEnabledForAccount = !1, this._pendingInitWarnings = [], this._consentPrivacyWarnings = /* @__PURE__ */ new Set(), this._consentMappings = [], this._effectivePrivacyFlags = null, this._privacyControlLauncher = null, this._privacyControlUnsent = !1, this._isRefreshingConsentPrivacy = !1, this._hasDerivedPrivacyFlags = !1, this._isLauncherCreatedRestricted = !1, this._launcherBeforeCreation = null, this.accountId = null, this._preselectState = bc(), this._identityCallCount = 0, this._lastNonModifyCallCount = 0, this._isModifyIdentityCallInProgress = !1, this._optOutGeneration = 0, this._logoutGeneration = 0, this._loginClearedGeneration = 0, this._waitCancelers = /* @__PURE__ */ new Set(), this._isOptedOut = !1, this._needsWorkspaceSearch = !1, this._launcherAttachSeq = 0, this._workspaceSearchSeq = 0;
  }
  // Read by the core SDK on each click, before the click can move the route, so an entry's commit labels apply only on
  // its own pathnames.
  get checkoutIntentSelectors() {
    return mc(this.accountId, window.location.pathname);
  }
  // ---- Private helpers ----
  getEventAttributeValue(e, n) {
    const i = e && e.EventAttributes;
    if (!i)
      return null;
    const r = O(i, n);
    return r === void 0 ? null : r;
  }
  doesEventAttributeConditionMatch(e, n) {
    if (!e || !h(e.operator))
      return !1;
    const i = e.operator.toLowerCase(), r = e.attributeValue;
    return i === "exists" ? n !== null : n == null ? !1 : i === "equals" ? String(n) === String(r) : i === "contains" ? String(n).indexOf(String(r)) !== -1 : !1;
  }
  doesEventMatchRule(e, n) {
    if (!n || !h(n.eventAttributeKey))
      return !1;
    const i = n.conditions;
    if (!Array.isArray(i))
      return !1;
    const r = this.getEventAttributeValue(e, n.eventAttributeKey);
    if (i.length === 0)
      return r !== null;
    for (let s = 0; s < i.length; s++)
      if (!this.doesEventAttributeConditionMatch(i[s], r))
        return !1;
    return !0;
  }
  applyPlacementEventAttributeMapping(e) {
    const n = Object.keys(this.placementEventAttributeMappingLookup);
    for (let i = 0; i < n.length; i++) {
      const r = n[i], s = this.placementEventAttributeMappingLookup[r];
      if (S(s))
        continue;
      let o = !0;
      for (let a = 0; a < s.length; a++)
        if (!this.doesEventMatchRule(e, s[a])) {
          o = !1;
          break;
        }
      o && this.getOwningRoktManager()?.setLocalSessionAttribute?.(r, !0);
    }
  }
  capturePageView(e, n) {
    let i;
    try {
      i = On(window.location.href);
      const r = Si(), s = Tl(e, n);
      r.push(s);
      const o = Math.min(r.length, dr), a = Bs(r);
      if (a === 0) {
        const c = sn() ? "quota" : "ls_unavailable";
        this.loggingService?.log({
          message: `Rokt Kit: Failed to persist page view for ${i} [reason: ${c}]`,
          code: "PAGE_VIEW_CAPTURE_FAILED"
        });
      } else a < o && this.loggingService?.log({
        message: `Rokt Kit: Page view storage reduced from ${o} to ${a} record(s) under quota pressure [reason: quota_eviction]`,
        code: "PAGE_VIEW_QUOTA_EVICTION"
      });
    } catch (r) {
      const s = sn() ? "exception" : "ls_unavailable", o = r instanceof Error ? r.message : String(r);
      this.loggingService?.log({
        message: `Rokt Kit: Failed to capture page view for ${i}: ${o} [reason: ${s}]`,
        code: "PAGE_VIEW_CAPTURE_FAILED"
      });
    }
  }
  isPreselectionEnabled() {
    return this.launcher?.enablePreselection === !0;
  }
  // The entry a target page's own call goes to, matched on the call's own attributes as well as its identifier.
  findCacheConfigEntry(e, n) {
    if (this.isPreselectionEnabled())
      return Hn(this.accountId, e, n);
  }
  // The entry a speculative call was fired for, by the targetPageIdentifier its fire keys its records under.
  findFiredEntry(e) {
    if (this.isPreselectionEnabled())
      return It(this.accountId, e);
  }
  // What the speculative call for the entry keyed entryKey fills in over these attributes, the ones it was fired with.
  // An identity the call carries already holds its key, so a default never stands in for it.
  buildPreselectAttributeDefaults(e, n) {
    const i = this.findFiredEntry(e);
    if (!i)
      return;
    const r = Ut(this.buildPreselectHost(), i, n), s = this.filters || {};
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
      getEventAttributeValue: (e, n) => this.getEventAttributeValue(e, n),
      logPlacementDiagnostic: (e) => this.loggingService?.logPlacementDiagnostic(e),
      log: (e) => this.loggingService?.log(e),
      selectPlacements: (e) => this.selectPlacements(e),
      isPreselectionPrivacyAllowed: () => this.isPreselectionPrivacyAllowedNow(),
      getCurrentUser: () => this.getOwningCurrentUser(),
      getCurrentHost: () => this.buildPreselectHost(),
      isTargetingDisabled: () => this.isTargetingDisabledNow(),
      getUserIdentities: () => this.returnUserIdentities(this.filters.filteredUser),
      getOutgoingAttributes: (e, n) => this.getOutgoingPreselectAttributes(e, n),
      getLocalSessionAttributes: () => this.returnLocalSessionAttributes(),
      filterAttributes: (e) => this.filterPreselectAttributes(e),
      getPreselectFills: (e, n) => this.buildPreselectAttributeDefaults(n, e),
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
    const e = b().Rokt;
    return D(e?.hashSha256) ? (n) => e.hashSha256(n) : void 0;
  }
  flushPendingPreselectDispatches() {
    Hc(this._preselectState, this.buildPreselectHost());
  }
  isLauncherReadyToAttach() {
    return !!window.Rokt && D(window.Rokt.createLauncher);
  }
  /**
   * Returns the user identities from the filtered user, if any.
   */
  returnUserIdentities(e) {
    if (!e || !e.getUserIdentities)
      return {};
    const n = e.getUserIdentities().userIdentities;
    return this.replaceOtherIdentityWithEmailsha256(n);
  }
  returnLocalSessionAttributes() {
    const e = this.getOwningRoktManager();
    return !e || typeof e.getLocalSessionAttributes != "function" ? {} : e.getLocalSessionAttributes();
  }
  replaceOtherIdentityWithEmailsha256(e) {
    const n = { ...e || {} }, i = this._mappedEmailSha256Key;
    return i && e[i] && (n[ie.EMAIL_SHA256_KEY] = e[i]), i && delete n[i], n;
  }
  getOwningLogEvent() {
    const e = this.getOwningInstanceName(), n = this.getOwningInstance();
    if (D(n?.logEvent))
      return n.logEvent.bind(n);
    if (!(e && e !== "default_instance"))
      return D(b()?.logEvent) ? b().logEvent.bind(b()) : void 0;
  }
  logEventWithPrivateRuleAttributes(e, n, i, r) {
    const s = this.getOwningInstance();
    if (s && typeof s._logEventWithForwardingRuleAttributes == "function") {
      s._logEventWithForwardingRuleAttributes(e, n, i, r);
      return;
    }
    const o = this.getOwningLogEvent();
    o && o(e, n, r);
  }
  logSelectPlacementsEvent(e) {
    const n = this.getOwningLogEvent();
    if (!window.mParticle || !n || !y(e))
      return;
    const i = b().EventType.Other, r = {}, s = Object.keys(e);
    for (let o = 0; o < s.length; o++)
      el.indexOf(s[o].toLowerCase()) === -1 && (r[s[o]] = e[s[o]]);
    n(Zc, i, r);
  }
  setRoktSessionId(e) {
    if (!(!e || typeof e != "string"))
      try {
        const n = this.getOwningInstance();
        n && D(n.setIntegrationAttribute) && n.setIntegrationAttribute(ht, {
          roktSessionId: e
        });
      } catch {
      }
  }
  readMpSessionId() {
    const e = this.getOwningInstanceName(), n = this.getOwningInstance(), r = n?._SessionManager ?? n?.sessionManager ?? (!e || e === "default_instance" ? b()?.sessionManager : void 0), s = r?.getSessionId ?? r?.getSession;
    if (D(s))
      return s.call(r) || void 0;
  }
  readMpDeviceId() {
    if (this.isDeviceIdDisabled())
      return;
    const e = this.getOwningInstanceName(), n = this.getOwningInstance();
    if (D(n?.getDeviceId))
      return n.getDeviceId() || void 0;
    if (!(e && e !== "default_instance"))
      return b()?.getDeviceId?.() || void 0;
  }
  // The default instance's store, as on a page's own call: every Rokt kit attaches to mParticle.Rokt, the default
  // instance's manager, which adds core's timers from that store. Keep the keys and the empty check in step with
  // src/roktManager.ts.
  readTimeOnSite() {
    const e = b().getInstance?.()?._Store, n = e?.getTimeOnSite?.(), i = e?.getTotalTimeOnSite?.();
    return {
      ...n ? { active_time_on_site_ms: n } : {},
      ...i ? { total_time_on_site_ms: i } : {}
    };
  }
  attachLauncher(e, n, i = []) {
    jc(this._launcherAttachState, {
      accountId: e,
      launcherOptions: n || {},
      legacyRoktExtensions: i
    });
    const r = {
      accountId: e,
      ...n || {}
    };
    this.applyPrivacyFlagsToOptions(r, this._effectivePrivacyFlags || Jc), this._isLauncherCreatedRestricted = this._effectivePrivacyFlags !== null, this._launcherBeforeCreation = this.launcher;
    let s;
    this.isPartnerInLocalLauncherTestGroup() ? s = Promise.resolve(window.Rokt.createLocalLauncher(r)) : s = window.Rokt.createLauncher(r);
    const o = ++this._launcherAttachSeq, a = this._initStore, c = this._initManager, u = this._initRoktGen, l = async (d) => {
      try {
        const f = d?.terminate;
        D(f) && await Promise.resolve(f.call(d));
      } catch {
        return;
      }
    };
    return s.then(async (d) => {
      if (o !== this._launcherAttachSeq || !this.isOwningInitCurrent(a, c, u)) {
        await l(d);
        return;
      }
      try {
        await bl([...i], d);
      } catch (f) {
        if (o !== this._launcherAttachSeq || !this.isOwningInitCurrent(a, c, u)) {
          await l(d);
          return;
        }
        throw f;
      }
      if (o !== this._launcherAttachSeq || !this.isOwningInitCurrent(a, c, u)) {
        await l(d);
        return;
      }
      this.initRoktLauncher(d);
    }).catch((d) => {
      if (o !== this._launcherAttachSeq || !this.isOwningInitCurrent(a, c, u))
        return;
      const f = this._launcherAttachState.lifecycle === "attached";
      if (Bc(this._launcherAttachState), !f) {
        const g = d instanceof Error ? d.message : String(d);
        this.loggingService?.log({
          message: `Rokt Kit: Failed to attach Rokt launcher: ${g}`,
          code: "LAUNCHER_ATTACH_FAILED"
        });
      }
      console.error("Error creating Rokt launcher:", d);
    });
  }
  recreateLauncherIfTerminated() {
    return qc(
      this._launcherAttachState,
      this.isLauncherReadyToAttach(),
      (e) => this.attachLauncher(e.accountId, e.launcherOptions, e.legacyRoktExtensions)
    );
  }
  initRoktLauncher(e) {
    window.Rokt && (window.Rokt.currentLauncher = e), this.launcher = e, this.refreshConsentPrivacy(), $c(this._launcherAttachState);
    const n = this.getOwningRoktManager(), i = this.getOwningInstance()?._Store, r = n?._isOptedOut, s = typeof r == "function" ? !!r.call(n) : typeof i?.isEnabled == "boolean" ? !i.isEnabled : void 0;
    s !== void 0 && s !== this._isOptedOut && this.setOptOut(s);
    const o = n?.filters;
    if (!o)
      console.warn("Rokt Kit: No filters have been set.");
    else if (!this.isInitialized && this.filters.filteredUser && (o.filteredUser = this.filters.filteredUser), this.filters = o, !o.filteredUser)
      console.warn("Rokt Kit: No filtered user has been set.");
    else if (this.isPlacementConsentAllowed()) {
      const a = String(o.filteredUser.getMPID?.() ?? "");
      a && (this._userAttributesMpid = a), this._needsWorkspaceSearch = !1, this._workspaceSearchInFlightPromise = this.search(o.filteredUser);
    } else
      this._needsWorkspaceSearch = !0;
    this.isInitialized = !0, nr(this.domain, this.integrationName), n?.attachKit(this), this.pushExitIntentExtensionConfig(), this.flushPendingPreselectDispatches();
  }
  // Leaving the hook unset is what keeps History unpatched for workspaces that never
  // preselect. The core SDK reads onCheckoutIntent when it has a signal, so an account without
  // pre-selection entries never hears one.
  armPreselectPathnameTrigger() {
    en(window.location.pathname), this.onRouteChange = gt(this.accountId) ? () => {
      this.refreshConsentPrivacy(), this.evaluatePreselectPathname();
    } : void 0, this.armPreselectEmailInputListener(), this.onCheckoutIntent = gt(this.accountId) ? (e) => {
      try {
        this.refreshConsentPrivacy(), lc(this._preselectState, this.buildPreselectHost(), e);
      } catch {
        return;
      }
    } : void 0, this.onPaymentPick = gt(this.accountId) ? (e) => {
      try {
        this.refreshConsentPrivacy(), gc(this._preselectState, this.buildPreselectHost(), e);
      } catch {
        return;
      }
    } : void 0;
  }
  disarmPreselectEmailInputListener() {
    this._preselectEmailInputListener && (document.removeEventListener("input", this._preselectEmailInputListener, !0), document.removeEventListener("change", this._preselectEmailInputListener, !0), document.removeEventListener("blur", this._preselectEmailInputListener, !0), this._preselectEmailInputListener = void 0);
  }
  // A guest often types their email after the trigger page view has queued for want of one, so a
  // committed email input retries the queue. Only accounts with an entry that reads the form listen.
  armPreselectEmailInputListener() {
    this.disarmPreselectEmailInputListener(), ba(this.accountId) && (this._preselectEmailInputListener = (e) => {
      if (!this.isOwningInitCurrent(this._initStore, this._initManager, this._initRoktGen)) {
        this.disarmPreselectEmailInputListener();
        return;
      }
      if (this.refreshConsentPrivacy(), fn(e), e.type !== "change") return;
      !Tc(this._preselectState, this.buildPreselectHost(), e, () => {
        this.refreshConsentPrivacy(), this._preselectState.pending.length > 0 && this.flushPendingPreselectDispatches();
      }) && this._preselectState.pending.length > 0 && Lc(this._preselectState, this.buildPreselectHost(), e) && this.flushPendingPreselectDispatches();
    }, document.addEventListener("input", this._preselectEmailInputListener, !0), document.addEventListener("change", this._preselectEmailInputListener, !0), document.addEventListener("blur", this._preselectEmailInputListener, !0));
  }
  // A core released without the check reads false, so its page views are judged by their marker alone.
  isAutoLogPageViewOn() {
    const e = this.getOwningRoktManager();
    try {
      return D(e?.isAutoLogPageViewEnabled) && e.isAutoLogPageViewEnabled() === !0;
    } catch {
      return !1;
    }
  }
  // True while the core SDK says the confirm click can be waited for: auto button tracking is on, no
  // opt-out or privacy option suppresses it, and the browser supports the detector. A core released
  // without the check reads false, so its entries keep dispatchDelayMs.
  isCheckoutIntentActive() {
    const e = this.getOwningRoktManager();
    try {
      return D(e?.isCheckoutIntentLive) && e.isCheckoutIntentLive() === !0;
    } catch {
      return !1;
    }
  }
  // True when the core SDK gives link clicks no checkout intent because this connection does not receive Auto Link
  // Click events. A core released without the check reads false, and turns intent off entirely in that case.
  isLinkIntentWithheld() {
    const e = this.getOwningRoktManager();
    try {
      return D(e?.areAutoLinkClicksForwarded) && e.areAutoLinkClicksForwarded() === !1;
    } catch {
      return !1;
    }
  }
  createEmptySelection() {
    return {
      close: () => {
      },
      getPlacements: () => Promise.resolve([]),
      on: () => ({ subscribe: () => ({ unsubscribe: () => {
      } }) }),
      context: { sessionId: Promise.resolve("") }
    };
  }
  getOwningInstanceName() {
    const e = this, n = e._mpInstanceName || e._instanceName;
    return h(n) && n.length > 0 ? n : void 0;
  }
  getOwningInstance() {
    const e = this.getOwningInstanceName(), n = b()?.getInstance;
    if (D(n))
      return e ? n(e) : n();
  }
  isOwningInitCurrent(e, n, i) {
    if (!e && !n && i === void 0)
      return !0;
    const r = this.getOwningInstance();
    return !(!r || e && r._Store !== e || n && r._CookieConsentManager !== n || i !== void 0 && this.getOwningRoktManager()?._s?.initGeneration !== i);
  }
  isOwnerStorageStillDisabled(e, n) {
    const i = this.getOwningInstance();
    if (!i)
      return !1;
    if (this.isOwningInitCurrent(e, n))
      return !0;
    const r = this.getOwningRoktManager();
    if (r) {
      if (r.kit === this)
        return !0;
      if (i._Store && r.store === i._Store)
        return !1;
    }
    const s = i._Store;
    return s ? s.configurationLoaded !== void 0 ? s.configurationLoaded !== !0 : s.isInitialized !== !0 : !1;
  }
  setOwnerDevicePersistenceDisabled(e) {
    const n = this.getOwningInstanceName() || "default_instance", i = this.getOwningInstance(), r = this.getOwningInstance(), s = this._initManager ?? (i?._CookieConsentManager && i._CookieConsentManager === r?._CookieConsentManager ? i._CookieConsentManager : void 0), o = this._initStore ?? (i?._Store && i._Store === r?._Store ? i._Store : void 0);
    Vs(
      e,
      n,
      o || s ? () => this.isOwnerStorageStillDisabled(o, s) : void 0
    );
  }
  getOwningCurrentUser() {
    const e = this.getOwningInstanceName(), n = this.getOwningInstance();
    return n?.Identity && D(n.Identity.getCurrentUser) ? n.Identity.getCurrentUser() ?? null : e && e !== "default_instance" ? null : b()?.Identity?.getCurrentUser?.() ?? null;
  }
  getOwningRoktManager() {
    const e = this.getOwningInstanceName(), n = this.getOwningInstance();
    if (n?._RoktManager)
      return n._RoktManager;
    if (!(e && e !== "default_instance"))
      return b()?.Rokt;
  }
  getOwningActiveForwarders() {
    const e = this.getOwningInstanceName(), n = this.getOwningInstance();
    return Array.isArray(n?._Store?.activeForwarders) ? n._Store.activeForwarders : D(n?._getActiveForwarders) ? n._getActiveForwarders() : !e || e === "default_instance" ? b()._getActiveForwarders() : [];
  }
  isInstanceOptedOut(e) {
    const n = this.getOwningRoktManager();
    return typeof n?._isOptedOut == "function" ? n._isOptedOut() === !0 : typeof e?._Store?.isEnabled == "boolean" ? e._Store.isEnabled === !1 : this._isOptedOut;
  }
  // Evaluates opt-out and consent filtering rules alone (never user-attribute or anonymous filters)
  // so explicit selectPlacements calls enforce consent and opt-out without altering unrelated eligibility.
  isPlacementConsentAllowed() {
    const e = this.getOwningInstanceName(), n = this.getOwningInstance();
    if (e && e !== "default_instance" && !n || this.isInstanceOptedOut(n))
      return !1;
    const i = n?._RoktManager?._getConsentRules?.(), r = i !== void 0 ? i : this.filteringConsentRuleValues;
    if (!r || !Array.isArray(r.values) || r.values.length === 0)
      return !0;
    const s = this.getOwningCurrentUser(), o = String(this.filters?.filteredUser?.getMPID?.() ?? ""), a = String(s?.getMPID?.() ?? "");
    if (o !== "" && o !== a)
      return !1;
    if (D(n?._Consent?.isEnabledForUserConsent))
      return n._Consent.isEnabledForUserConsent(r, s);
    if (!s || !D(b().generateHash))
      return !1;
    const c = {}, u = s.getConsentState?.();
    if (u) {
      const d = u.getGDPRConsentState?.();
      if (d) {
        for (const g in d)
          if (Object.prototype.hasOwnProperty.call(d, g)) {
            const p = String(b().generateHash("1" + g));
            c[p] = d[g]?.Consented;
          }
      }
      const f = u.getCCPAConsentState?.();
      if (f) {
        const g = String(b().generateHash("2data_sale_opt_out"));
        c[g] = f.Consented;
      }
    }
    const l = r.values.some((d) => {
      const f = d.consentPurpose;
      return typeof f == "string" && Object.prototype.hasOwnProperty.call(c, f) ? c[f] === d.hasConsented : !1;
    });
    return r.includeOnMatch === l;
  }
  // Core gates every kit callback on opt-out and consent, but a DOM listener is called by the browser
  // directly, so it checks both itself.
  isForwardingAllowed() {
    const e = this.getOwningInstanceName(), n = this.getOwningInstance();
    return e && e !== "default_instance" && !n || this.isInstanceOptedOut(n) ? !1 : this.getOwningActiveForwarders().some((i) => i === this);
  }
  // A call carrying a form email can wait on identity search or launcher setup. A skipped one costs only
  // the cached hit, so it goes out only if nothing changed: same user, still allowed, no partner email has appeared,
  // filtered or not, and a hashed form email still the form's; for a form email that replaced a malformed one, a
  // malformed raw email or the same address doesn't count.
  getFormEmailDropCause(e, n, i, r, s) {
    if (!this.isForwardingAllowed()) return "forwarding_disallowed";
    if (this.isTargetingDisabledNow() || !this.isPreselectionPrivacyAllowedNow()) return "privacy_signal";
    if (String(this.filters?.filteredUser?.getMPID?.() ?? "") !== String(n ?? "")) return "user_changed";
    const o = r === void 0 ? void 0 : As(r), a = this.buildPreselectHost();
    if (zn(a, e, {}, o, !1)) return "partner_email";
    if (!Oc(a, e, i, s)) return "form_changed";
  }
  // Whether this connection filters out the Email identity, or the identity mapped to the hashed email.
  isEmailIdentityFiltered() {
    const e = this.userIdentityFilters || [];
    if (e.includes(Qc))
      return !0;
    const n = this._mappedEmailSha256Key, i = b().IdentityType || {}, r = n ? Object.keys(i).find((o) => o.toLowerCase() === n) : void 0, s = r ? i[r] : void 0;
    return typeof s == "number" && e.includes(s);
  }
  evaluatePreselectPathname() {
    const e = window.location.pathname;
    en(e), e !== this._lastPreselectPathname && (this.isTargetingDisabled() || (this._lastPreselectPathname = e, _c(this._preselectState, this.buildPreselectHost(), e), xi(this._preselectState, this.buildPreselectHost(), e)));
  }
  fetchOptimizely() {
    const e = this.getOwningActiveForwarders().filter((n) => n.name === "Optimizely");
    try {
      if (e.length > 0 && window.optimizely) {
        const n = window.optimizely.get("state");
        return !n || !n.getActiveExperimentIds ? {} : n.getActiveExperimentIds().reduce((s, o) => (s["rokt.custom.optimizely.experiment." + o + ".variationId"] = n.getVariationMap()[o].id, s), {});
      }
    } catch (n) {
      console.error("Error fetching Optimizely attributes:", n);
    }
    return {};
  }
  isKitReady() {
    return !!(this.isInitialized && this.launcher);
  }
  // What init launcherOptions already restrict today, with noDeviceId implying noTargeting and noFunctional.
  getInitPrivacyFlags() {
    const e = this.getOwningRoktManager()?.launcherOptions || {}, n = this.isDeviceIdDisabled();
    return {
      noTargeting: e.noTargeting === !0 || n,
      noFunctional: e.noFunctional === !0 || n,
      doNotShareOrSell: e.doNotShareOrSell === !0
    };
  }
  // Writes restricting flags into launcher options; an unrestricted flag goes back to its init value.
  applyPrivacyFlagsToOptions(e, n) {
    const i = this.getOwningRoktManager()?.launcherOptions || {};
    for (const r of dt)
      n[r] ? e[r] = !0 : Object.prototype.hasOwnProperty.call(i, r) ? e[r] = i[r] : delete e[r];
  }
  // Values match the flag names in any letter case; an unknown value is reported rather than dropped silently.
  parseConsentMappings(e) {
    if (!Array.isArray(e)) return [];
    const n = [];
    for (const i of e) {
      if (!i || !h(i.map) || !h(i.value)) continue;
      const r = i.value.trim().toLowerCase(), s = dt.find((a) => a.toLowerCase() === r);
      if (!s) {
        this.warnConsentPrivacyOnce(
          `mapping_value:${r}`,
          `Rokt Kit: consent mapping value "${i.value}" is not a privacy flag and is ignored`
        );
        continue;
      }
      const o = i.map.trim().toLowerCase();
      o.length > 0 && n.push({ map: o, value: s });
    }
    return n;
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
    const n = this.getOwningInstance()?._CookieConsentManager, i = this.getOwningCurrentUser(), r = { noTargeting: !1, noFunctional: !1, doNotShareOrSell: !1 };
    if (this._consentMappings.length || this._hasDerivedPrivacyFlags) {
      const p = i?.getConsentState?.()?.getGDPRConsentState?.() || {};
      for (const v of this._consentMappings)
        Object.prototype.hasOwnProperty.call(p, v.map) && p[v.map]?.Consented === !1 && (r[v.value] = !0);
      n?.replaceDerivedFlags?.(r), this._hasDerivedPrivacyFlags = this._consentMappings.length > 0;
    }
    const s = this.getInitPrivacyFlags(), o = {
      noTargeting: s.noTargeting || r.noTargeting || n?.getNoTargeting?.() === !0,
      noFunctional: s.noFunctional || r.noFunctional || n?.getNoFunctional?.() === !0,
      doNotShareOrSell: s.doNotShareOrSell || r.doNotShareOrSell || n?.getDoNotShareOrSell?.() === !0
    }, a = dt.some((p) => o[p] !== s[p]), c = this._effectivePrivacyFlags || s, u = !!this.launcher && this.launcher !== this._launcherBeforeCreation, l = this._isLauncherCreatedRestricted && u && this._privacyControlLauncher !== this.launcher;
    if (!a && !this._effectivePrivacyFlags && !l && !this._privacyControlUnsent || (this._effectivePrivacyFlags = a ? o : null, e)) return;
    c.noFunctional !== o.noFunctional && this.setOwnerDevicePersistenceDisabled(o.noFunctional), (o.noFunctional || o.noTargeting) && !(c.noFunctional || c.noTargeting) && wi(), this.isPageHistoryAllowed() || (at(), ct()), c.noTargeting !== o.noTargeting && this._exitIntentEnabledForAccount && (this.configureExitIntentBridge(this.getEffectiveExitIntentConfig(this.accountId)), this.launcher && this.pushExitIntentExtensionConfig());
    const d = i?.getMPID?.() ?? null;
    if (i && (c.noTargeting !== o.noTargeting || o.noTargeting !== s.noTargeting && this._noTargetingSyncedMpid !== d)) {
      this._noTargetingSyncedMpid = d;
      try {
        n?.syncNoTargetingAttribute?.(i);
      } catch (p) {
        this.warnConsentPrivacyOnce(
          "no_targeting_sync",
          `Rokt Kit: $NoTargeting sync failed: ${p instanceof Error ? p.message : String(p)}`
        );
      }
    }
    const f = this._launcherAttachState.context;
    f && this.applyPrivacyFlagsToOptions(f.launcherOptions, o);
    const g = dt.some((p) => c[p] !== o[p]);
    this.launcher && (g || this._privacyControlLauncher !== this.launcher) && this.sendPrivacyControl(this.launcher, o, u);
  }
  // A launcher marked as sent is never sent the same flags again, so it is marked only once the call is made,
  // and unmarked if the call fails, so the next refresh retries it.
  sendPrivacyControl(e, n, i) {
    if (i && (this._isLauncherCreatedRestricted = !1), !D(e.setPrivacyControl)) {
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
      const s = e.setPrivacyControl(n);
      this._privacyControlLauncher = e, this._privacyControlUnsent = !1, Promise.resolve(s).catch(r);
    } catch (s) {
      r(s);
    }
  }
  // When the partner has opted out of targeting (noTargeting launcher option),
  // the kit must not collect behavioral targeting signals such as page views.
  isTargetingDisabled() {
    return this._effectivePrivacyFlags?.noTargeting === !0 || this.getOwningRoktManager()?.launcherOptions?.noTargeting === !0 || this.isDeviceIdDisabled();
  }
  // Core's normalizeRoktLauncherOptions turns noDeviceId or noDeviceID into noDeviceId, noFunctional and
  // noTargeting, but an older core passes either spelling through as written, so the kit applies the same rule.
  isDeviceIdDisabled() {
    const e = this.getOwningRoktManager()?.launcherOptions;
    return e?.noDeviceId === !0 || e?.noDeviceID === !0;
  }
  isPreselectionPrivacyAllowed() {
    return this._effectivePrivacyFlags?.doNotShareOrSell !== !0 && this.getOwningRoktManager()?.launcherOptions?.doNotShareOrSell !== !0 && navigator.globalPrivacyControl !== !0;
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
    return !!(b().config && b().config.isLocalLauncherEnabled && this.isAssignedToSampleGroup());
  }
  isAssignedToSampleGroup() {
    return Math.random() > 0.5;
  }
  getEffectiveExitIntentConfig(e) {
    return tr(e) ? {
      identifier: ml,
      signals: {
        mouseExitTop: !0,
        scrollUpFast: !0,
        idle: !0
      }
    } : null;
  }
  applyExitIntentExtensionOverride(e, n) {
    return e ? n.includes(nn) ? n : [...n, nn] : n;
  }
  extractExitIntentIdentifier(e) {
    return e ? h(e.identifier) && e.identifier.length > 0 ? e.identifier : h(e.placementIdentifier) && e.placementIdentifier.length > 0 ? e.placementIdentifier : null : null;
  }
  applyIdentityCapturePayload(e, n) {
    const i = {}, r = e.email;
    h(r) && r.length > 0 && (i.email = r);
    const s = e.mobile_number;
    h(s) && s.length > 0 && (i.mobile_number = s);
    const o = b().Identity?.modify;
    if (D(o) && Object.keys(i).length > 0)
      try {
        o({ userIdentities: i });
      } catch (c) {
        this.loggingService?.log({
          message: "Rokt Kit: identity capture modify failed",
          code: "EXIT_INTENT_IDENTITY_MODIFY_FAILED",
          additional_info: c instanceof Error ? { errorName: c.name, errorMessage: c.message } : void 0
        });
      }
    const a = b().Identity?.getCurrentUser?.();
    for (const [c, u] of Object.entries(n))
      if (a?.setUserAttribute)
        try {
          a.setUserAttribute(c, u);
        } catch (l) {
          this.loggingService?.log({
            message: "Rokt Kit: identity capture user attribute update failed",
            code: "EXIT_INTENT_IDENTITY_SET_ATTRIBUTE_FAILED",
            additional_info: l instanceof Error ? { errorName: l.name, errorMessage: l.message, key: c } : { key: c }
          });
        }
  }
  configureExitIntentBridge(e) {
    this._exitIntentConfig = this.isTargetingDisabled() ? null : e, this._exitIntentWatcher.configure(this._exitIntentConfig);
  }
  handleExitIntent(e, n) {
    if (this.refreshConsentPrivacy(), !this._exitIntentConfig)
      return !1;
    const i = this.extractExitIntentIdentifier(this._exitIntentConfig);
    if (!i)
      return !1;
    try {
      const r = {
        identifier: i,
        attributes: {
          ...n,
          exitIntentReason: e
        }
      };
      r[rn] = !0;
      const s = this.getOwningRoktManager()?.selectPlacements?.(r);
      return Promise.resolve(s).catch(() => {
      }), !0;
    } catch {
      return !1;
    }
  }
  _recordInitWarning(e, n = "EXIT_INTENT_CONFIG_INVALID") {
    if (this.loggingService) {
      this.loggingService.log({ message: e, code: n });
      return;
    }
    this._pendingInitWarnings.push({ message: e, code: n });
  }
  // Each consent privacy problem is reported once per page, so a mapping that cannot apply is visible.
  warnConsentPrivacyOnce(e, n) {
    this._consentPrivacyWarnings.has(e) || (this._consentPrivacyWarnings.add(e), this._recordInitWarning(n, "CONSENT_PRIVACY_WARNING"));
  }
  logAdoptedLauncherScript(e, n) {
    const i = qi(e.src), r = qi(n), s = Xi(i);
    this.loggingService?.log({
      message: `Rokt Kit: attached to a launcher script already on the page [${s}]`,
      code: "LAUNCHER_SCRIPT_ADOPTED"
    }), i?.href !== r?.href && this.loggingService?.log({
      message: `Rokt Kit: the launcher script on the page differs from the one the kit builds [expected ${Xi(r)}] [actual ${s}]`,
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
    !this._exitIntentConfig || !D(window.Rokt?.setExtensionData) || window.Rokt.setExtensionData({
      [nn]: this._exitIntentConfig
    });
  }
  captureTiming(e) {
    window && b() && b().captureTiming && e && b().captureTiming(e);
  }
  // ---- Public methods (mParticle Kit Callbacks) ----
  /**
   * Initializes the Rokt forwarder with settings from the mParticle server.
   */
  init(e, n, i, r, s) {
    this._launcherAttachSeq += 1;
    const o = this.getOwningInstance(), a = this.getOwningInstance();
    this._initStore = o?._Store && o._Store === a?._Store ? o._Store : void 0, this._initManager = o?._CookieConsentManager && o._CookieConsentManager === a?._CookieConsentManager ? o._CookieConsentManager : void 0, this._initRoktGen = this.getOwningRoktManager()?._s?.initGeneration;
    const c = this._initStore, u = this._initManager, l = this._initRoktGen, d = Se(e.consentMappingSDK);
    this._consentMappings = this.parseConsentMappings(d), this._consentMappings.length && !D(this.getOwningInstance()?._CookieConsentManager?.replaceDerivedFlags) && this.warnConsentPrivacyOnce(
      "core_derived_flags",
      "Rokt Kit: consent mapping is configured but this mParticle SDK version cannot apply it"
    ), this.refreshConsentPrivacy(!0);
    const f = this._effectivePrivacyFlags?.noFunctional === !0 || this.getOwningRoktManager()?.launcherOptions?.noFunctional === !0 || this.isDeviceIdDisabled();
    this.setOwnerDevicePersistenceDisabled(f), f || this.isTargetingDisabled() ? wi() : (io(), oo()), this.isPageHistoryAllowed() || (at(), ct());
    const g = e, p = g.accountId;
    this._identityCallCount = 0, this._lastNonModifyCallCount = 0, this._loginClearedGeneration = 0, this._isModifyIdentityCallInProgress = !1, this._needsWorkspaceSearch = !1, this._workspaceSearchSeq += 1, this._userAttributesMpid = void 0, this._exitIntentEnabledForAccount = tr(p);
    const v = this._exitIntentEnabledForAccount ? this.getEffectiveExitIntentConfig(p) : null;
    this._exitIntentEnabledForAccount ? this.configureExitIntentBridge(v) : this.configureExitIntentBridge(null), this.accountId = p || null;
    const E = this.accountId ? Ia(this.accountId, g.preselectionConfig) : void 0;
    this._perCallMappedNames = Ws(
      Se(g.placementAttributesMapping)
    ), this.userAttributes = this.withoutCarryDeniedAttributes(s), this.armPreselectPathnameTrigger(), this._onboardingExpProvider = g.onboardingExpProvider;
    const C = Se(g.placementEventMapping);
    this.placementEventMappingLookup = Qi(C);
    const w = Se(
      g.placementEventAttributeMapping
    );
    this.placementEventAttributeMappingLookup = Zi(w), g.hashedEmailUserIdentityType && (this._mappedEmailSha256Key = g.hashedEmailUserIdentityType.toLowerCase()), this._workspaceIdSyncApiKey = h(g.workspaceIdSyncApiKey) ? g.workspaceIdSyncApiKey : void 0;
    const _ = this.getOwningRoktManager(), P = _?.domain, { roktExtensionsQueryParams: M, legacyRoktExtensions: m, loadThankYouElement: L } = Ji(
      g.roktExtensions
    ), T = this.applyExitIntentExtensionOverride(
      v,
      M
    ), R = {
      ..._?.launcherOptions || {}
    };
    this._effectivePrivacyFlags && this.applyPrivacyFlagsToOptions(R, this._effectivePrivacyFlags), this.integrationName = wl(R.integrationName), R.integrationName = this.integrationName, this.domain = P;
    const H = {
      loggingUrl: g.loggingUrl,
      errorUrl: g.errorUrl,
      integrationDomain: P,
      isLoggingEnabled: b().config?.isLoggingEnabled === !0
    }, I = new ir(
      H,
      this.integrationName,
      window.__rokt_li_guid__,
      g.accountId
    ), W = new rr(
      H,
      I,
      this.integrationName,
      window.__rokt_li_guid__,
      g.accountId
    );
    if (this.errorReportingService = I, this.loggingService = W, this._flushInitWarnings(), E && W.log({
      message: `Rokt Kit: preselectionConfig setting is invalid [reason=${E}], using the built-in preselection config`,
      code: "PRESELECT_CONFIG_INVALID"
    }), b()._registerErrorReportingService && b()._registerErrorReportingService(I), b()._registerLoggingService && b()._registerLoggingService(W), i)
      return this.testHelpers = {
        generateLauncherScript: Yi,
        generateThankYouElementScript: Bi,
        extractRoktExtensionConfig: Ji,
        hashEventMessage: er,
        parseSettingsString: Se,
        generateMappedEventLookup: Qi,
        generateMappedEventAttributeLookup: Zi,
        sendAdBlockMeasurementSignals: nr,
        createAutoRemovedIframe: Sn,
        djb2: re,
        setAllowedOriginHashes: (F) => {
          ie._allowedOriginHashes = F;
        },
        ReportingTransport: $e,
        ErrorReportingService: ir,
        LoggingService: rr,
        RateLimiter: Ds,
        ErrorCodes: ei,
        WSDKErrorSeverity: je,
        resetLauncherAttachState: () => zc(this._launcherAttachState)
      }, this.attachLauncher(p, R), "Successfully initialized: " + q;
    if (L && (this.getOwningRoktManager()?.flushOnShoppableAdsReadyMessageQueue?.(this), zi(ll, Bi(P), {
      onLoad: () => {
        this._isThankYouElementLoaded = !0, this._thankYouElementOnLoadCallback && this._thankYouElementOnLoadCallback();
      },
      onError: (F) => {
        console.error("Error loading Rokt Thank You Element script:", F);
      }
    })), this.isLauncherReadyToAttach())
      this.attachLauncher(p, R, m);
    else {
      const F = Yi(P, T), K = zi(cl, F, {
        onLoad: () => {
          this.isOwningInitCurrent(c, u, l) && (this.isLauncherReadyToAttach() ? (this.refreshConsentPrivacy(), this.attachLauncher(p, R, m)) : console.error("Rokt object is not available after script load."));
        },
        onError: (se) => {
          console.error("Error loading Rokt launcher script:", se);
        }
      });
      K && this.logAdoptedLauncherScript(K, F), this.captureTiming(ie.PERFORMANCE_MARKS.RoktScriptAppended);
    }
    return "Successfully initialized: " + q;
  }
  process(e) {
    if (this.refreshConsentPrivacy(), e.EventDataType === ji && en(window.location.pathname), !this.isTargetingDisabled()) {
      if (e.EventDataType === ji) {
        if (this._exitIntentEnabledForAccount && this._exitIntentWatcher.resetPageViewState(), this.isPageHistoryAllowed()) {
          const i = this.isAutoLogPageViewOn();
          qs(this.loggingService, e.EventAttributes, i), this.capturePageView(e, i);
        } else
          at(), ct();
        Ne(this._preselectState, this.buildPreselectHost(), e), xi(this._preselectState, this.buildPreselectHost());
      }
      Pt(e) && fc(this.buildPreselectHost(), e), yc(this.accountId, e.EventName) && Ac(this._preselectState, this.buildPreselectHost(), e);
    }
    if (e.EventDataType === dl && (at(), ct(), ye(this._preselectState), this.accountId && (ae(this.accountId), lt(this.accountId), ut(this.accountId))), !this.isKitReady())
      return "Kit not ready for forwarder: " + q;
    const n = this.getOwningRoktManager();
    if (D(n?.setLocalSessionAttribute) && !Pt(e) && (S(this.placementEventAttributeMappingLookup) || this.applyPlacementEventAttributeMapping(e), !S(this.placementEventMappingLookup))) {
      const i = er(e.EventDataType, e.EventCategory, e.EventName ?? "");
      this.placementEventMappingLookup[String(i)] && n.setLocalSessionAttribute(this.placementEventMappingLookup[String(i)], !0);
    }
    return "Successfully sent to forwarder: " + q;
  }
  setExtensionData(e) {
    if (!this.isKitReady()) {
      console.error("Rokt Kit: Not initialized");
      return;
    }
    window.Rokt.setExtensionData(e);
  }
  isCarryDenied(e) {
    return sr(e) || this._perCallMappedNames.has(qe(e));
  }
  withoutCarryDeniedAttributes(e) {
    return Hs(e, this._perCallMappedNames);
  }
  // Core saves no order or payment key to the profile, except one the kit reads back from there itself: the account's
  // pre-selection cart attribute, a gate only, which no call ever sends on.
  isProfileKeptAttribute(e) {
    return h(e) && Zt(this.accountId, e);
  }
  setUserAttribute(e, n) {
    this.isCarryDenied(e) || (this.userAttributes[e] = n);
    const i = Zt(this.accountId, e);
    return i && this.forgetCartAdd(), (Pc(this.accountId, e) || Qe(e, this._mappedEmailSha256Key) || i) && this.flushPendingPreselectDispatches(), "Successfully set user attribute for forwarder: " + q;
  }
  // The page's cart attribute or a logout replaces a remembered add-to-cart click. Under noTargeting, or for an account
  // that never remembers one, nothing is written to the device.
  forgetCartAdd() {
    this.refreshConsentPrivacy(), this.accountId && To(this.accountId, !this.isTargetingDisabled() && ja(this.accountId));
  }
  removeUserAttribute(e) {
    return delete this.userAttributes[e], Zt(this.accountId, e) && this.forgetCartAdd(), "Successfully removed user attribute for forwarder: " + q;
  }
  handleIdentityComplete(e, n) {
    return n !== "onUserIdentified" && (this._needsWorkspaceSearch = !1), this.userAttributes = this.withoutCarryDeniedAttributes(e.getAllUserAttributes()), this._userAttributesMpid = String(e?.getMPID?.() ?? "") || void 0, "Successfully called " + n + " for forwarder: " + q;
  }
  onUserIdentified(e) {
    this._isModifyIdentityCallInProgress ? this._isModifyIdentityCallInProgress = !1 : (this._identityCallCount += 1, this._lastNonModifyCallCount = this._identityCallCount, this.isUserLoggedIn(e) || (this._loginClearedGeneration += 1)), this.refreshConsentPrivacy();
    const n = e;
    this.filters.filteredUser = n, this._needsWorkspaceSearch = !1, Sc(this.buildPreselectHost()), this._workspaceSearchInFlightPromise = this.search(n);
    const i = this.handleIdentityComplete(e, "onUserIdentified");
    return this.flushPendingPreselectDispatches(), i;
  }
  search(e) {
    const n = this._workspaceIdSyncApiKey;
    if (!n)
      return this._workspaceSearchSeq += 1, this._workspaceSearchInFlightPromise = null, this.userIdentifiedInWorkspace = !1, this._workspaceLastSearchedIdentitiesKey = void 0, Promise.resolve();
    if (this.isInstanceOptedOut(this.getOwningInstance()))
      return this._needsWorkspaceSearch = !0, this._workspaceSearchSeq += 1, this._workspaceSearchInFlightPromise = null, this.userIdentifiedInWorkspace = !1, this._workspaceLastSearchedIdentitiesKey = void 0, Promise.resolve();
    const i = this.getOwningInstance()?.Identity, r = typeof i?.search == "function" ? i.search : b().Identity?.search;
    if (typeof r != "function")
      return this._workspaceSearchSeq += 1, this._workspaceSearchInFlightPromise = null, this.userIdentifiedInWorkspace = !1, this._workspaceLastSearchedIdentitiesKey = void 0, Promise.resolve();
    const s = e.getUserIdentities ? e.getUserIdentities().userIdentities : null, o = {};
    if (s)
      for (const l of Object.keys(s)) {
        const d = s[l];
        h(d) && d.length > 0 && (o[l] = d);
      }
    const a = Object.keys(o);
    if (a.length === 0)
      return this._workspaceSearchSeq += 1, this._workspaceSearchInFlightPromise = null, this.userIdentifiedInWorkspace = !1, this._workspaceLastSearchedIdentitiesKey = void 0, Promise.resolve();
    const c = a.sort().map((l) => `${l}=${o[l]}`).join("&");
    if (c === this._workspaceLastSearchedIdentitiesKey)
      return this._workspaceSearchInFlightPromise || Promise.resolve();
    this.userIdentifiedInWorkspace = !1, this._workspaceLastSearchedIdentitiesKey = c;
    const u = ++this._workspaceSearchSeq;
    return new Promise((l) => {
      try {
        r(n, o, (d) => {
          u === this._workspaceSearchSeq && (this._workspaceSearchInFlightPromise = null, d?.httpCode === 200 && (this.userIdentifiedInWorkspace = !0)), l();
        });
      } catch (d) {
        console.error("Rokt Kit: Workspace IDSync search failed", d), u === this._workspaceSearchSeq && (this._workspaceSearchInFlightPromise = null, this._workspaceLastSearchedIdentitiesKey = void 0), l();
      }
    });
  }
  onLoginComplete(e, n) {
    return this._isModifyIdentityCallInProgress = !1, this._identityCallCount += 1, this._lastNonModifyCallCount = this._identityCallCount, this.isUserLoggedIn(e) || (this._loginClearedGeneration += 1), this.handleIdentityComplete(e, "onLoginComplete");
  }
  isUserLoggedIn(e) {
    const n = this.getOwningCurrentUser(), i = typeof e?.isLoggedIn == "function", r = typeof n?.isLoggedIn == "function";
    return i && e.isLoggedIn() !== !0 || r && n.isLoggedIn() !== !0 ? !1 : i || r;
  }
  cancelPendingWaits() {
    const e = Array.from(this._waitCancelers);
    this._waitCancelers.clear();
    for (let n = 0; n < e.length; n++)
      e[n]();
  }
  invalidateWorkspaceSearch(e) {
    this._workspaceSearchSeq += 1, this.userIdentifiedInWorkspace = !1, this._workspaceSearchInFlightPromise = null, this._workspaceLastSearchedIdentitiesKey = void 0, e && (this._needsWorkspaceSearch = !0);
  }
  onLogout() {
    this._logoutGeneration += 1, this._loginClearedGeneration += 1, this.invalidateWorkspaceSearch(!1), ye(this._preselectState), this._preselectState.pending = [], this.cancelPendingWaits(), this.accountId && (ae(this.accountId), lt(this.accountId), ut(this.accountId), this.forgetCartAdd());
  }
  onLogoutComplete(e, n) {
    return this._isModifyIdentityCallInProgress = !1, this._identityCallCount += 1, this._lastNonModifyCallCount = this._identityCallCount, this.onLogout(), this.handleIdentityComplete(e, "onLogoutComplete");
  }
  onModifyComplete(e, n) {
    return this._identityCallCount += 1, this._isModifyIdentityCallInProgress = !0, this.getOwningCurrentUser()?.isLoggedIn?.() === !0 && (this._lastNonModifyCallCount = this._identityCallCount), this.handleIdentityComplete(e, "onModifyComplete");
  }
  restartSkippedWorkspaceSearch() {
    if (!this._needsWorkspaceSearch || !this.launcher || !this.filters?.filteredUser || !this.isPlacementConsentAllowed())
      return;
    const e = String(this.getOwningCurrentUser()?.getMPID?.() ?? ""), n = String(this.filters.filteredUser.getMPID?.() ?? "");
    e && n && e !== n || (n && this._userAttributesMpid !== n && (this.userAttributes = this.withoutCarryDeniedAttributes(
      this.filters.filteredUser.getAllUserAttributes?.() || {}
    ), this._userAttributesMpid = n), this._needsWorkspaceSearch = !1, this._workspaceSearchInFlightPromise = this.search(this.filters.filteredUser));
  }
  /**
   * Invalidates pending waits when consent is revoked so a later re-grant requires a fresh call.
   */
  onConsentRevoked() {
    this._optOutGeneration += 1, this.invalidateWorkspaceSearch(!0), ye(this._preselectState), this._preselectState.pending = [], this.cancelPendingWaits(), this.accountId && (ae(this.accountId), lt(this.accountId), ut(this.accountId), this.forgetCartAdd());
  }
  /**
   * Releases listeners, waits, and device persistence ownership when core detaches this kit.
   * Persisted preselect records are preserved here and cleared only on revocation, opt-out, or logout.
   */
  onDetach() {
    this._launcherAttachSeq += 1, this._optOutGeneration += 1, this.invalidateWorkspaceSearch(!0), ye(this._preselectState), this._preselectState.pending = [], this.cancelPendingWaits(), this.disarmPreselectEmailInputListener(), this.onRouteChange = void 0, this.onCheckoutIntent = void 0, this.onPaymentPick = void 0, this.getOwningInstance()?._Store?.configurationLoaded !== !1 && this.setOwnerDevicePersistenceDisabled(!1), this.isKitReady() && D(this.launcher?.terminate) && Promise.resolve().then(() => this.terminate()).catch(() => {
    });
  }
  /**
   * Cancels any scheduled or pending pre-selection dispatches when the user opts out.
   */
  setOptOut(e) {
    return this._isOptedOut = !!e, e ? (this._optOutGeneration += 1, this.invalidateWorkspaceSearch(!0), ye(this._preselectState), this._preselectState.pending = [], this.cancelPendingWaits(), this.accountId && (ae(this.accountId), lt(this.accountId), ut(this.accountId), this.forgetCartAdd())) : this.restartSkippedWorkspaceSearch(), "Successfully set opt out for forwarder: " + q;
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
    if (this.refreshConsentPrivacy(), !this.isPlacementConsentAllowed())
      return e && tn(e)?.(), e?.preselect === !0 ? void 0 : (this.loggingService?.log({
        message: "Rokt Kit: Dropped a selectPlacements call because consent or opt-out disallows forwarding",
        code: "SELECT_PLACEMENTS_FORWARDING_DISALLOWED"
      }), this.createEmptySelection());
    this.restartSkippedWorkspaceSearch();
    const n = this.currentUserSnapshot(), i = this._optOutGeneration, r = this.getOwningInstance(), s = this.getOwningInstance(), o = (r?._Store && r._Store === s?._Store ? r._Store : void 0) ?? this._initStore, a = (r?._CookieConsentManager && r._CookieConsentManager === s?._CookieConsentManager ? r._CookieConsentManager : void 0) ?? this._initManager, c = this.getOwningRoktManager()?._s?.initGeneration ?? this._initRoktGen, u = this.recreateLauncherIfTerminated();
    if (u || this._workspaceSearchInFlightPromise) {
      const l = this.filters?.filteredUser?.getAllUserAttributes?.(), d = l ? { ...l } : void 0;
      let f, g;
      const p = new Promise((_) => {
        g = _;
      });
      this._waitCancelers.add(g);
      const v = () => {
        this._waitCancelers.delete(g), f !== void 0 && clearTimeout(f);
      }, E = this._workspaceSearchInFlightPromise, C = E ? new Promise((_) => {
        f = setTimeout(_, _l);
      }) : void 0;
      return (u ? Promise.race([
        E ? Promise.all([u, Promise.race([E, C])]) : u,
        p
      ]) : Promise.race([E, C, p])).then(
        () => (v(), !this.isOwningInitCurrent(o, a, c) || this._optOutGeneration !== i ? (e && tn(e)?.(), e?.preselect === !0 ? void 0 : this.createEmptySelection()) : this._dispatchPlacements(
          e,
          n,
          i,
          d
        )),
        (_) => {
          throw v(), _;
        }
      );
    }
    return this._dispatchPlacements(e);
  }
  // Whether a pre-selection call's identifier is still the value of its entry's targetPageIdentifierAttribute among the
  // attributes the workspace's attribute filter lets the call send. A call for an entry with a fixed
  // targetPageIdentifier always is. The entry is the one the fire named, else the one its identifier keys.
  isPreselectTargetAllowed(e, n) {
    const i = n.identifier, r = h(e) ? e : h(i) ? i : void 0, s = It(this.accountId, r);
    if (s?.targetPageIdentifierAttribute === void 0)
      return !0;
    const o = y(n.attributes) ? n.attributes : {};
    return Re(s, this.filterPreselectAttributes(o)) === i;
  }
  // These attributes less those the workspace's attribute filter keeps off this kit's calls.
  filterPreselectAttributes(e) {
    const n = this.filters || {};
    return n.filterUserAttributes ? n.filterUserAttributes(e, n.userAttributeFilters || []) : e;
  }
  // What a pre-selection call with these attributes would send, mirroring _dispatchPlacements: identities,
  // then the cached user attributes merged in, filtered and overridden for the target page, then the
  // session attributes, so a later source wins as it does on the wire.
  getOutgoingPreselectAttributes(e, n) {
    const i = { ...this.withoutCarryDeniedAttributes(this.userAttributes), ...e }, r = this.filterPreselectAttributes(i), s = this.returnUserIdentities(this.filters?.filteredUser || null), o = Di(
      this.accountId,
      n ? mn(r, this.buildPreselectAttributeDefaults(n, e)) : r,
      this.findFiredEntry(n)
    );
    return {
      ...s,
      ...o,
      ...this.returnLocalSessionAttributes()
    };
  }
  withPreselectSessionEmail(e, n) {
    const i = this.returnLocalSessionAttributes(), r = {
      ...y(e.attributes) ? e.attributes : {},
      ...n?.readEmailInput === !0 ? i : {}
    };
    return bn(n, r, i, !0), r;
  }
  isStillCurrentUser(e, n) {
    const i = this.getOwningCurrentUser();
    return e !== "" && String(this.filters?.filteredUser?.getMPID?.() ?? "") === e && String(i?.getMPID?.() ?? "") === e && (!n || i?.isLoggedIn?.() === !0);
  }
  currentUserSnapshot() {
    const e = this.getOwningCurrentUser();
    return {
      mpid: String(e?.getMPID?.() ?? ""),
      loggedIn: e?.isLoggedIn?.() === !0,
      hasIdentities: Object.values(e?.getUserIdentities?.()?.userIdentities || {}).some(
        (n) => h(n) && n !== ""
      ),
      identityCallCount: this._identityCallCount,
      logoutGeneration: this._logoutGeneration,
      loginClearedGeneration: this._loginClearedGeneration
    };
  }
  // A modify response carries no login flag, so core can report the user as logged out after a modify while keeping
  // the MPID; exempt the cleared flag only when every identity callback since the snapshot was such a modify. A failed
  // identity call clears the flag without any kit callback, so a modify that left the flag set never takes it.
  hasUserSnapshotChangedSince(e) {
    const n = this.getOwningCurrentUser(), i = this._identityCallCount > e.identityCallCount && this._lastNonModifyCallCount <= e.identityCallCount;
    return String(n?.getMPID?.() ?? "") !== e.mpid || e.loggedIn && !i && n?.isLoggedIn?.() !== !0;
  }
  hasUserChangedSince(e) {
    return e.logoutGeneration !== this._logoutGeneration || this.hasUserSnapshotChangedSince(e);
  }
  // Returns true only on a confirmed shopper change (MPID change from a logged-in user, MPID
  // change from an identified or guest user whose carried email does not match the new user,
  // explicit logout, or a completed non-modify identity callback that cleared login state).
  // An email-driven MPID change from a guest or identified-but-not-logged-in user without logout
  // keeps the same shopper, and a failed identity call such as HTTP 400 logout clears isLoggedIn
  // without changing MPID or firing any kit identity callback, so neither is treated as a shopper
  // switch for session ID persistence or engagement click logging.
  hasConfirmedUserChangedSince(e, n) {
    if (e.logoutGeneration !== this._logoutGeneration)
      return !0;
    const i = this.getOwningCurrentUser();
    if (String(i?.getMPID?.() ?? "") !== e.mpid) {
      if (e.loggedIn)
        return !0;
      if (n) {
        if (!this.mayGoOutForNewUser(e, n))
          return !0;
      } else if (e.hasIdentities)
        return !0;
    }
    return e.loggedIn && e.loginClearedGeneration !== this._loginClearedGeneration && i?.isLoggedIn?.() !== !0;
  }
  // A call whose user changed while it waited goes out for the new user only when nothing it carries belongs to
  // someone else: its user had no identities and it carries no email, as when an anonymous shopper logs in, or the
  // new user holds every email form it carries, as when core identifies with a passed email that differs from the
  // user's. A logout during the wait drops the call even when the email or MPID survives the logout.
  mayGoOutForNewUser(e, n) {
    if (e.logoutGeneration !== this._logoutGeneration)
      return !1;
    const i = this.getOwningCurrentUser();
    if (e.loggedIn && i?.isLoggedIn?.() !== !0)
      return !1;
    const r = i?.getUserIdentities?.()?.userIdentities || {}, s = this._mappedEmailSha256Key, o = s ? n[ie.EMAIL_SHA256_KEY] || n[s] : void 0, a = [];
    return n.email && a.push([n.email, r.email]), o && s && a.push([o, r[s]]), a.length === 0 ? n[ie.EMAIL_SHA256_KEY] ? !1 : !e.hasIdentities && !e.loggedIn : a.every(([c, u]) => h(c) && c === u);
  }
  // Reports why a pre-selection call was dropped and undoes the records its fire wrote: a dropped call is not the
  // checkout's pre-selection, so it must not hold off the next fire.
  dropPreselect(e, n, i) {
    this.loggingService?.logPlacementDiagnostic(Mn("missed", n, i)), e?.();
  }
  _dispatchPlacements(e, n, i, r) {
    this.refreshConsentPrivacy();
    const s = e ? tn(e) : void 0, o = e ? Dc(e) : void 0;
    if (e?.preselect === !0 && !Kn(this.buildPreselectHost())) {
      Tr(this), s?.();
      return;
    }
    if (e?.[rn] === !0 && this.isTargetingDisabled())
      return;
    const a = e?.[bt], c = e?.[In], u = e?.[An], l = h(u) ? u : h(e?.identifier) ? e.identifier : void 0, d = e?.preselect === !0 ? this.findFiredEntry(l) : void 0, f = e?.preselect === !0 ? e[En] : void 0, g = { ...e };
    if (delete g[En], delete g[bt], delete g[In], delete g[An], delete g[rn], e = g, e.preselect === !0 && !this.isPreselectTargetAllowed(u, e))
      return this.dropPreselect(s, "no_target_page_identifier", { cause: "filtered" });
    if (c !== void 0) {
      const B = y(c) ? c : {}, J = B.requireLogin !== !1;
      if (!this.isStillCurrentUser(String(B.mpid ?? ""), J))
        return this.dropPreselect(s, J ? "logged_in_dropped" : "user_changed_dropped");
    }
    const p = n !== void 0 && this.hasUserSnapshotChangedSince(n), v = n !== void 0 && (n.logoutGeneration !== this._logoutGeneration || p), E = v && n?.hasIdentities === !0;
    if (n && v && // A session email only ever adds a check: it is the page's, not proof the queued attributes are the new user's.
    (!this.mayGoOutForNewUser(n, y(e.attributes) ? e.attributes : {}) || !this.mayGoOutForNewUser(n, this.withPreselectSessionEmail(e, d))))
      return e.preselect === !0 ? this.dropPreselect(s, n.loggedIn ? "logged_in_dropped" : "user_changed_dropped") : (this.loggingService?.log({
        message: "Rokt Kit: Dropped a selectPlacements call whose user changed while it waited",
        code: "SELECT_PLACEMENTS_USER_CHANGED"
      }), s?.(), p ? void 0 : this.createEmptySelection());
    if (i !== void 0 && i !== this._optOutGeneration || !this.isPlacementConsentAllowed())
      return s?.(), e.preselect === !0 ? void 0 : (this.loggingService?.log({
        message: "Rokt Kit: Dropped a selectPlacements call because consent or opt-out disallows forwarding",
        code: "SELECT_PLACEMENTS_FORWARDING_DISALLOWED"
      }), this.createEmptySelection());
    const w = y(a) ? a : void 0, _ = w && h(w.key) ? w.key : void 0;
    if (_) {
      const B = O(e.attributes || {}, _), J = w.replaced === !0 && h(B) ? B : void 0, we = this.getFormEmailDropCause(
        _,
        w.mpid,
        B,
        J,
        d
      );
      if (we)
        return this.dropPreselect(s, "form_email_dropped", { cause: we });
    }
    const P = this.filters || {}, M = P.userAttributeFilters || [], m = P.filteredUser || null, L = m ? m.getMPID() : null, T = L ? String(L) : "";
    this._userAttributesMpid && T && T !== this._userAttributesMpid ? (this.userAttributes = this.withoutCarryDeniedAttributes(
      m?.getAllUserAttributes?.() || {}
    ), this.invalidateWorkspaceSearch(!1), this._userAttributesMpid = T) : !this._userAttributesMpid && T && (this._userAttributesMpid = T);
    const R = e.attributes || {}, H = this.withoutCarryDeniedAttributes(this.userAttributes), I = { ...H, ...R }, W = e.preselect === !0 ? this.readTimeOnSite() : void 0;
    W && (Pl.forEach((B) => delete I[B]), Object.assign(I, W));
    let F;
    P ? P.filterUserAttributes ? F = P.filterUserAttributes(I, M) : F = I : (console.warn("Rokt Kit: No filters available, using user attributes"), F = I);
    const K = this.withoutCarryDeniedAttributes(F);
    _ && (Object.prototype.hasOwnProperty.call(H, _) ? K[_] = H[_] : delete K[_]);
    const se = Array.isArray(e._staleAttrKeys) ? e._staleAttrKeys : [], V = r !== void 0;
    if (se.length || V) {
      const B = m?.getAllUserAttributes?.(), J = B ? this.withoutCarryDeniedAttributes(
        P?.filterUserAttributes ? P.filterUserAttributes(B, M) : B
      ) : void 0, we = r ? this.withoutCarryDeniedAttributes(
        P?.filterUserAttributes ? P.filterUserAttributes(r, M) : r
      ) : void 0;
      for (const _e of Object.keys(K)) {
        const it = _e.toLowerCase(), Ei = se.indexOf(it) !== -1;
        let Ii = !1;
        if (!Ei && we !== void 0 && J !== void 0) {
          const xe = Object.keys(we).find((Ge) => Ge.toLowerCase() === it), rt = Object.keys(J).find((Ge) => Ge.toLowerCase() === it), Xt = xe !== void 0, Jt = rt !== void 0, st = Xt ? we[xe] : void 0, ot = Jt ? J[rt] : void 0, Ms = st === ot || Array.isArray(st) && Array.isArray(ot) && st.length === ot.length && st.every((Ge, Us) => Ge === ot[Us]);
          (Xt !== Jt || Xt && Jt && !Ms) && (Ii = !0);
        }
        if (Ei || Ii)
          if (J !== void 0) {
            const xe = Object.keys(J).find((rt) => rt.toLowerCase() === it);
            xe !== void 0 ? K[_e] = J[xe] : delete K[_e];
          } else Object.prototype.hasOwnProperty.call(H, _e) ? K[_e] = H[_e] : delete K[_e];
      }
    }
    this.userAttributes = K;
    const le = this._onboardingExpProvider === "Optimizely" ? this.fetchOptimizely() : {}, ne = this.returnUserIdentities(m), ti = this.returnLocalSessionAttributes(), ni = this.isPageHistoryAllowed(), ii = ni ? zs(Si()) : [], ri = ni ? Xs() : null, si = this.readMpSessionId(), oi = this.readMpDeviceId(), Bt = typeof e.identifier == "string" ? e.identifier : void 0, ai = e.preselect !== !0 && this.isPreselectionEnabled() && Wr(this.accountId) ? this.filterPreselectAttributes(Pa(H, R)) : {}, Ae = e.preselect === !0 ? this.findFiredEntry(l) : this.findCacheConfigEntry(Bt, ai), Fe = e.preselect === !0 ? this.buildPreselectAttributeDefaults(l, R) : void 0, ci = e.preselect === !0 ? Di(
      this.accountId,
      mn(F, Fe),
      Ae
    ) : F, Y = {
      ...ne,
      ...ci,
      ...le,
      ...ti,
      ...ii.length ? { [fl]: JSON.stringify(ii) } : {},
      ...ri ? { [gl]: ri } : {},
      ...!E && this.userIdentifiedInWorkspace ? { [ul]: !0 } : {},
      ...si ? { [hl]: si } : {},
      ...oi ? { [$i]: oi } : {},
      mpid: L
    };
    e.preselect === !0 && bn(d, Y, ti), this.isDeviceIdDisabled() && delete Y[$i], e.preselect !== !0 && Ba(this.buildPreselectHost(), Bt, Y, ai);
    const Ke = ci[ys];
    if (e.preselect === !0 && h(Ke) && (Ke.indexOf("intent_") === 0 || Ke.indexOf("pageview_cart|") === 0) && !Vr(Y, this._mappedEmailSha256Key))
      return this.dropPreselect(s, "no_strict_email", { cause: "lost_before_dispatch" });
    if (h(f) && kc(this.buildPreselectHost(), d, Y, f)) {
      this.dropPreselect(
        s,
        h(Ke) && Ke.indexOf("recovered|") === 0 ? `missing_persisted_attribute:${f}` : `missing_attribute:${f}`,
        { cause: "lost_before_dispatch" }
      ), o?.();
      return;
    }
    const li = Na(
      Ae,
      Fe,
      Y,
      Bt
    ), ui = Ma(Ae, Fe, Y), di = Wa(
      Ae,
      Y,
      e.preselect !== !0,
      Fe
    );
    delete Y[Ri];
    const fi = Qr(Fe, Y);
    fi && (Y[Ri] = fi);
    const gi = {
      ...e,
      attributes: Y,
      ...Ae ? { cacheMatchKeys: Zr(Ae) } : {},
      ...li ? { cacheIdentityKeys: li } : {},
      ...ui ? { cacheMatchValues: ui } : {},
      ...di ? { cacheMatchTokens: di } : {}
    };
    delete gi._staleAttrKeys;
    const zt = this.currentUserSnapshot(), qt = this._optOutGeneration, Pe = this.getOwningInstance(), hi = this.getOwningInstance(), pi = (Pe?._Store && Pe._Store === hi?._Store ? Pe._Store : void 0) ?? this._initStore, mi = (Pe?._CookieConsentManager && Pe._CookieConsentManager === hi?._CookieConsentManager ? Pe._CookieConsentManager : void 0) ?? this._initManager, _i = this.getOwningRoktManager()?._s?.initGeneration ?? this._initRoktGen, be = n?.loggedIn && !v && !zt.loggedIn ? { ...zt, loggedIn: !0, identityCallCount: n.identityCallCount } : zt, yi = this.launcher.selectPlacements(gi), vi = e.preselect === !0, Ns = () => {
      if (!vi && !(!this.isOwningInitCurrent(pi, mi, _i) || !this.isPlacementConsentAllowed() || this._optOutGeneration !== qt)) {
        if (this.hasUserChangedSince(be)) {
          if (be.loggedIn || be.hasIdentities) {
            this.loggingService?.log({
              message: "Rokt Kit: Skipped the selectPlacements event because its user changed before the selection resolved",
              code: "SELECT_PLACEMENTS_EVENT_USER_CHANGED"
            });
            return;
          }
          if (be.logoutGeneration !== this._logoutGeneration)
            return;
        }
        this.logSelectPlacementsEvent(Y);
      }
    };
    return Promise.resolve(yi).then((B) => {
      if (!vi)
        return this.trackPlacementEngagement(B, be, qt, Y), B?.context?.sessionId?.then((J) => {
          !this.isPlacementConsentAllowed() || !this.isOwningInitCurrent(pi, mi, _i) || this._optOutGeneration !== qt || this.hasConfirmedUserChangedSince(be, Y) || this.setRoktSessionId(J);
        });
    }).catch(() => {
    }).finally(Ns), yi;
  }
  // Logs each press of a placement's response buttons, and each close, as an auto button click. The
  // placement's frame keeps its buttons and text from the page, so only the response kind goes out.
  trackPlacementEngagement(e, n, i, r) {
    if (!e || !D(e.on))
      return;
    const s = n || this.currentUserSnapshot(), o = i ?? this._optOutGeneration, a = {}, c = (l, d, f) => {
      const g = a[l] || [];
      g.splice(g.indexOf(d), 1), clearTimeout(d), this.logPlacementEngagement(l, f, s, o, r);
    }, u = (l, d) => {
      try {
        e.on(l)?.subscribe?.((f) => d(String(f?.placement?.id ?? ""), f));
      } catch {
      }
    };
    u("OFFER_ENGAGEMENT", (l) => {
      if (!this.canLogPlacementClick(s, o, r))
        return;
      const d = setTimeout(
        () => c(l, d, "negative"),
        rl
      );
      (a[l] = a[l] || []).push(d);
    }), u("POSITIVE_ENGAGEMENT", (l) => {
      const d = (a[l] || [])[0];
      d !== void 0 && c(l, d, "positive");
    }), u("PLACEMENT_CLOSED", (l) => {
      (a[l] || []).slice().forEach((d) => c(l, d, "negative")), this.logPlacementEngagement(l, "close", s, o, r);
    }), u("LINK_ENGAGEMENT", (l, d) => {
      const f = d?.body?.domain;
      this.logPlacementLink(
        l,
        typeof f == "string" && f.length <= 253 && il.test(f.toLowerCase()) ? f.toLowerCase() : void 0,
        s,
        o,
        r
      );
    });
  }
  // Checked when each click is logged, since the launcher calls back outside core's own gates.
  canLogPlacementClick(e, n, i) {
    return n !== void 0 && this._optOutGeneration !== n || e && this.hasConfirmedUserChangedSince(e, i) ? !1 : this.isCheckoutIntentActive() && this.isForwardingAllowed() && D(this.getOwningLogEvent());
  }
  logPlacementEngagement(e, n, i, r, s) {
    const o = this.getOwningLogEvent();
    if (!this.canLogPlacementClick(i, r, s) || !o)
      return;
    const a = {
      is_auto_button_click: !0,
      is_rokt_placement_click: !0,
      element: "button",
      type: "button",
      label_source: Hi,
      hostname: window.location.hostname,
      rokt_response: n
    };
    this.logEventWithPrivateRuleAttributes(tl, b().EventType.Other, a, {
      ...a,
      rokt_placement_id: e
    });
  }
  // A link pressed inside a placement, logged like an auto link click to another site.
  logPlacementLink(e, n, i, r, s) {
    const o = this.getOwningLogEvent();
    if (!this.canLogPlacementClick(i, r, s) || !o)
      return;
    const a = {
      is_auto_link_click: !0,
      is_rokt_placement_click: !0,
      element: "link",
      type: "link",
      label_source: Hi,
      hostname: window.location.hostname,
      link_type: "external"
    };
    n && (a.link_domain = n), this.logEventWithPrivateRuleAttributes(nl, b().EventType.Other, a, {
      ...a,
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
    return this.isKitReady() ? !e || !h(e) ? Promise.reject(new Error("Rokt Kit: Invalid extension name")) : this.launcher.use(e) : (console.error("Rokt Kit: Not initialized"), Promise.reject(new Error("Rokt Kit: Not initialized")));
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
    return this.isKitReady() ? (Yc(this._launcherAttachState), this.launcher.terminate()) : (console.error("Rokt Kit: Not initialized"), Promise.resolve());
  }
  /**
   * Registers a callback to be invoked once rokt-thank-you-element.js becomes available.
   */
  onShoppableAdsReady(e) {
    this._isThankYouElementLoaded ? e() : this._thankYouElementOnLoadCallback = e;
  }
};
ie._allowedOriginHashes = [-553112570, 549508659], ie.PERFORMANCE_MARKS = {
  RoktScriptAppended: "mp:RoktScriptAppended"
}, ie.EMAIL_SHA256_KEY = "emailsha256";
let Me = ie;
function Ol() {
  return ht;
}
function kl(t) {
  if (!t) {
    window.console.log("You must pass a config object to register the kit " + q);
    return;
  }
  if (!y(t)) {
    window.console.log("'config' must be an object. You passed in a " + typeof t);
    return;
  }
  y(t.kits) ? t.kits[q] = {
    constructor: Me
  } : (t.kits = {}, t.kits[q] = {
    constructor: Me
  }), window.console.log("Successfully registered " + q + " to your mParticle configuration");
}
typeof window < "u" && window.mParticle && b().addForwarder && b().addForwarder({
  name: q,
  constructor: Me,
  getId: Ol
});
export {
  kl as register
};
//# sourceMappingURL=Rokt-Kit.esm.js.map
