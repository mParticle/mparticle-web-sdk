const po = [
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
], Ui = ["paymentserviceprovider"], mo = new Set(po), _o = /* @__PURE__ */ new Set([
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
function zn(t) {
  return _o.has(String(t).toLowerCase());
}
function nt(t) {
  return String(t).toLowerCase().replace(/[^a-z0-9.]/g, "");
}
function qn(t) {
  const e = nt(t);
  if (mo.has(e))
    return !0;
  for (let n = 0; n < Ui.length; n++)
    if (e.indexOf(Ui[n]) === 0)
      return !0;
  return !1;
}
function wr(t) {
  return qn(t) || zn(t);
}
function Xn(t, e) {
  const n = {}, i = t || {}, r = Object.keys(i);
  for (let s = 0; s < r.length; s++) {
    const o = r[s];
    e(o) || (n[o] = i[o]);
  }
  return n;
}
function Cr(t) {
  return Xn(t, zn);
}
function yo(t, e) {
  return Xn(
    t,
    (n) => qn(n) || !!e && e.has(nt(n))
  );
}
function vo(t) {
  const e = /* @__PURE__ */ new Set();
  if (!Array.isArray(t))
    return e;
  const n = /* @__PURE__ */ new Map();
  for (let i = 0; i < t.length; i++) {
    const r = t[i];
    r && typeof r.map == "string" && typeof r.value == "string" && n.set(r.map, r.value);
  }
  return n.forEach((i, r) => {
    qn(r) && e.add(nt(i));
  }), e;
}
function Io(t, e) {
  return Xn(
    t,
    (n) => wr(n) || e.has(nt(n))
  );
}
function v(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
function h(t) {
  return typeof t == "string";
}
function F(t) {
  return typeof t == "function";
}
function Sr(t) {
  try {
    return JSON.parse(t.replace(/&quot;/g, '"'));
  } catch {
    return;
  }
}
function L(t) {
  return t == null ? !0 : typeof t == "string" ? t.length === 0 : typeof t == "object" ? Object.keys(t).length === 0 : !1;
}
function O(t, e) {
  return Object.prototype.hasOwnProperty.call(t, e) ? t[e] : void 0;
}
function Mt(t) {
  const e = Lr(), n = e ? e(t, "full") : t, i = n.indexOf("#"), r = i === -1 ? "" : n.slice(i);
  return (i === -1 ? n : n.slice(0, i)).split("?")[0] + r.split("?")[0];
}
function Jn(t) {
  const e = Lr();
  return e ? e(t, "report") : t.split(/[?#]/)[0];
}
function Lr() {
  const t = window.mParticle;
  return t && typeof t._cleanUrl == "function" ? t._cleanUrl : void 0;
}
function re(t) {
  let e = 5381;
  for (let n = 0; n < t.length; n++)
    e = (e << 5) + e + t.charCodeAt(n), e = e & e;
  return e;
}
const A = "mp-rokt-kit", Fi = "__rokt_ls_probe__";
function Ki() {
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
const we = /* @__PURE__ */ new Map();
let Je = null;
function Yt() {
  we.forEach((t, e) => {
    t && !t() && we.delete(e);
  }), we.size || (Je = null);
}
function Eo(t, e, n) {
  e === void 0 ? (we.clear(), t && we.set("", null)) : t ? we.set(e, n ?? null) : we.delete(e), Yt(), we.size && !Je && (Je = { local: Ki(), session: Ki() });
}
function Ao() {
  return Yt(), Je !== null;
}
const Te = () => (Yt(), Je?.local ?? window.localStorage), Z = () => (Yt(), Je?.session ?? window.sessionStorage);
function Sn() {
  try {
    const t = Te();
    return t.setItem(Fi, "1"), t.removeItem(Fi), !0;
  } catch {
    return !1;
  }
}
function zt(t, e = Te) {
  try {
    const n = e().getItem(t);
    return n === null ? null : JSON.parse(n);
  } catch {
    return null;
  }
}
function Or(t, e, n = Te) {
  try {
    return n().setItem(t, JSON.stringify(e)), !0;
  } catch {
    return !1;
  }
}
function Ln(t, e = Te) {
  try {
    e().removeItem(t);
  } catch {
  }
}
function xi() {
  Ln(A, () => window.localStorage), Ln(A, () => window.sessionStorage);
}
function ae(t, e, n = Te) {
  const i = zt(t, n);
  return v(i) ? i[e] : void 0;
}
function le(t, e, n, i = Te) {
  const r = zt(t, i), s = v(r) ? { ...r } : {};
  return s[e] = n, Or(t, s, i);
}
function Tr(t, e, n) {
  Object.keys(e).length === 0 ? Ln(t, n) : Or(t, e, n);
}
function me(t, e, n = Te) {
  const i = zt(t, n);
  if (!v(i) || !(e in i))
    return;
  const r = { ...i };
  delete r[e], Tr(t, r, n);
}
function Le(t, e, n = Te) {
  const i = zt(t, n);
  if (!v(i))
    return;
  const r = Object.keys(i).filter((o) => o.startsWith(e));
  if (r.length === 0)
    return;
  const s = { ...i };
  r.forEach((o) => delete s[o]), Tr(t, s, n);
}
const Qn = "pageViews", Nt = "utmParams", kr = 25, Po = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"];
function Rr(t) {
  return t.slice(-kr);
}
function Hi() {
  const t = ae(A, Qn);
  return Array.isArray(t) ? t.filter(v).map(bo) : [];
}
function bo(t) {
  return {
    ...t,
    ...h(t.pageUrl) ? { pageUrl: Mt(t.pageUrl) } : {},
    ...h(t.canonicalUrl) ? { canonicalUrl: Mt(t.canonicalUrl) } : {}
  };
}
function wo(t) {
  const e = Rr(t);
  for (let n = 0; n < e.length; n++) {
    const i = e.slice(n);
    if (le(A, Qn, i))
      return i.length;
  }
  return 0;
}
function St() {
  me(A, Qn);
}
function Co(t) {
  const e = Rr(t);
  return e.map((n, i) => {
    const r = n.activeTimeOnSite, s = r !== void 0 && Number.isFinite(r), a = e[i + 1]?.activeTimeOnSite, c = a !== void 0 && Number.isFinite(a), l = s && c ? a - r : void 0;
    return {
      pageUrl: n.pageUrl,
      sourceMessageId: n.sourceMessageId,
      timestamp: n.timestamp,
      ...n.pageTitle !== void 0 ? { pageTitle: n.pageTitle } : {},
      ...n.canonicalUrl !== void 0 ? { canonicalUrl: n.canonicalUrl } : {},
      ...s ? { activeTimeOnSite: r } : {},
      ...l !== void 0 && l >= 0 ? { activeTimeOnPage: l } : {}
    };
  });
}
function Dr(t, e = !1) {
  return e || !!t && t.is_auto_page_view === !0;
}
function So(t, e, n = !1) {
  if (ae(A, Nt) !== void 0)
    return;
  const i = Dr(e, n), r = new URLSearchParams(window.location.search), s = {};
  for (const a of Po) {
    const c = i ? (e || {})[a] : r.get(a);
    h(c) && c && (s[a] = c);
  }
  if (Object.keys(s).length === 0)
    return;
  const o = Object.keys(s).join(", ");
  if (!le(A, Nt, s)) {
    const a = Sn() ? "quota" : "ls_unavailable";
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
function Lo() {
  const t = ae(A, Nt);
  return v(t) ? t : null;
}
function Lt() {
  me(A, Nt);
}
function Oo() {
  const e = document.querySelector('link[rel="canonical"]')?.href;
  if (e)
    return Mt(e);
}
const Mr = "skip", Nr = [], qt = "enc", Ut = ["email", "emailsha256", "email_sha256"], Gi = ["emailsha256", "email_sha256"];
function Ur(t) {
  return h(t) && t !== "" ? [...Ut, t.toLowerCase()] : Ut;
}
function To(t) {
  return h(t) && t !== "" ? [...Gi, t.toLowerCase()] : Gi;
}
function ye(t, e) {
  const n = t.toLowerCase();
  return Ur(e).some(
    (i) => n === i || n === i + qt
  );
}
function ko(t, e) {
  const n = t.toLowerCase();
  return To(e).some(
    (i) => n === i || n === i + qt
  );
}
function Ro(t, e) {
  const n = t.toLowerCase();
  return Ur(e).some((i) => n === i + qt);
}
function Fr(t, e) {
  return Object.keys(t).some(
    (n) => ye(n, e) && !L(O(t, n))
  );
}
function Kr(t, e) {
  return Object.keys(t).some(
    (n) => ko(n, e) && !L(O(t, n))
  );
}
const Do = 200, Mo = /^data-[a-z0-9_.-]{1,64}$/, No = 8, Uo = /^[\w$-]{1,64}$/, Fo = ["__proto__", "constructor", "prototype"];
function xr(t) {
  if (!h(t))
    return !1;
  const e = t.split(".");
  return e.length <= No && e.every((n) => Uo.test(n) && !Fo.includes(n));
}
function Ko(t) {
  if (xr(t))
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
function Hr(t, e) {
  return e === void 0 ? void 0 : O(t, e.trim().toLowerCase());
}
function xo({ path: t, values: e }) {
  return Hr(e, Ko(t));
}
function Gr(t) {
  return h(t) && Mo.test(t);
}
function jr(t) {
  if (!h(t) || t.trim() === "" || t.length > Do)
    return !1;
  try {
    return document.createDocumentFragment().querySelector(t), !0;
  } catch {
    return !1;
  }
}
function Ho({ selector: t, attribute: e, values: n }) {
  if (!jr(t) || !Gr(e))
    return;
  const i = document.querySelector(t);
  return Hr(n, i ? i.getAttribute(e) ?? void 0 : void 0);
}
const On = {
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
}, Go = /\b(?:gift cards?|store credit|rewards?|points?|balance|vouchers?|promo codes?|coupons?)\b/g, jo = 12;
function Wo(t) {
  return t.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().replace(/[^a-z]+/g, " ").trim();
}
function it(t) {
  if (typeof t != "string" || t.length > 128)
    return;
  const e = Wo(t).replace(Go, " ").replace(/\s+/g, " ").trim();
  if (!e || e.split(" ").length > jo)
    return;
  const n = Object.keys(On).filter((r) => On[r].test(e)), i = n.filter((r) => r !== "card");
  return i.length === 1 ? i[0] : i.length === 0 && n.length === 1 ? n[0] : void 0;
}
function Xt(t) {
  return typeof t == "string" && Object.prototype.hasOwnProperty.call(On, t);
}
const Vo = "radio", $o = ["button", "role", "wallet"], Bo = ["label", "aria_label", "test_id", "element_id", "element_name"], Yo = ["label", "aria_label"];
function zo(t) {
  return !!t.label && t.label_source !== "heading" || !!t.aria_label;
}
function qo(t) {
  if (!t)
    return;
  const e = String(t.checked), n = t.type === Vo;
  if (e === "false" || n && e !== "true" || t.type === "checkbox" || t.element === "link" || !n && t.type === void 0 && !$o.includes(String(t.element)))
    return;
  const i = !n && zo(t) ? Yo : Bo;
  for (const r of i) {
    const s = it(t[r]);
    if (s && (n || s !== "card"))
      return s;
  }
}
function Xo(t) {
  if (Xt(t.family))
    return t.family;
  for (const e of Array.isArray(t.names) ? t.names : []) {
    const n = it(e);
    if (n)
      return n;
  }
}
const Jo = ["paymenttype", "payment_type", "paymentmethod", "payment_method"];
function Tn(t) {
  return Jo.includes(t.toLowerCase());
}
function Wr(t) {
  return typeof t == "string" && t.trim() !== "";
}
function Qo(t) {
  const e = t ? Object.keys(t).find(Tn) : void 0, n = e ? t[e] : void 0;
  return Wr(n) ? it(n) ?? "other" : "absent";
}
const Zo = 1, ea = 6e4, ta = /^[A-Za-z0-9._/-]{1,256}$/;
function T(t) {
  return t.length > 1 && t.endsWith("/") ? t.slice(0, -1) : t;
}
function ft(t, e) {
  const n = T(t), i = T(e);
  if (!n.includes("*"))
    return n === i;
  const r = n.split("/"), s = i.split("/");
  return r.length !== s.length ? !1 : r.every(
    (o, a) => o === "*" ? s[a] !== "" : o === s[a]
  );
}
function kn(t, e) {
  const n = T(t).split("/"), i = T(e).split("/");
  return n.length !== i.length ? !1 : n.every((r, s) => {
    const o = i[s];
    return r === o ? !0 : r === "*" ? o !== "" : o === "*" ? r !== "" : !1;
  });
}
function na(t) {
  if (!h(t) || !t.startsWith("/") || t.includes("?") || t.includes("#") || /\s/.test(t))
    return !1;
  const e = T(t);
  if (e === "/")
    return !1;
  const n = e.split("/").slice(1);
  return n.every((i) => i !== "" && (!i.includes("*") || i === "*")) && n.some((i) => i !== "*");
}
function se(t) {
  return t.targetPagePathnames !== void 0;
}
function ia(t) {
  if (!(!t || t.targetPagePathnames === void 0 || t.targetPageId === void 0))
    return {
      key: t.targetPageIdentifier,
      kind: "pathname",
      pageId: t.targetPageId
    };
}
function G(t) {
  return Array.isArray(t) && t.every(h);
}
function ra(t) {
  if (t === "" || t !== t.toLowerCase() || /\s/.test(t) || t.startsWith(".") || t.includes(".."))
    return !1;
  try {
    const e = new URL(`https://${t}`);
    return e.hostname === t && e.port === "" && e.username === "" && e.password === "" && e.pathname === "/" && e.search === "" && e.hash === "";
  } catch {
    return !1;
  }
}
function he(t) {
  return h(t) && t !== "";
}
const Vr = ["DesktopWeb", "MobileWeb"], sa = 50;
function oa(t, e) {
  if (!Array.isArray(t) || t.length === 0 || !t.every((r) => G(r) && r.length >= 2 && r.every(he)))
    return !1;
  const n = t.flat();
  if (n.length > sa || new Set(n).size !== n.length)
    return !1;
  const i = G(e) ? e.map((r) => r.toLowerCase()) : [];
  return !n.some((r) => i.includes(r.toLowerCase()));
}
const aa = 10, ca = 256, la = ["commit", "checkoutStep"];
function ua(t) {
  if (!v(t))
    return !1;
  const e = la.filter((n) => t[n] !== void 0);
  return e.length > 0 && e.every((n) => {
    const i = t[n];
    return G(i) && i.length > 0 && i.length <= aa && i.every((r) => r.trim() !== "" && r.length <= ca);
  });
}
const da = 10, fa = 128, ga = /[&<>]|[^ -~]/;
function ha(t) {
  if (!v(t))
    return !1;
  const e = t.commit;
  return G(e) && e.length > 0 && e.length <= da && e.every(
    (n) => n.trim() !== "" && n.length <= fa && !ga.test(n)
  );
}
function $r(t) {
  return v(t) && Object.keys(t).length > 0 && Object.entries(t).every(
    ([e, n]) => e !== "" && e === e.trim().toLowerCase() && he(n)
  );
}
function pa(t) {
  return v(t) && xr(t.path) && $r(t.values);
}
function ma(t) {
  return v(t) && jr(t.selector) && Gr(t.attribute) && $r(t.values);
}
const _a = ["paymenttype", "paymentmethod", "rawpaymenttype", "cardtype"];
function ji(t) {
  if (he(t))
    return !0;
  if (!v(t))
    return !1;
  const { byClientType: e, byHostname: n, byPaymentPick: i, skipRemembered: r, skipValues: s, matchGroups: o, matchPaymentFamily: a } = t, { byPageValue: c, byPageAttribute: l, matchUnsent: u, byLastArrival: d } = t;
  if (t.value !== void 0 && !he(t.value) || d !== void 0 && (!G(d) || d.length === 0 || !d.every(he)) || c !== void 0 && !pa(c) || l !== void 0 && !ma(l) || e !== void 0 && (!v(e) || !Object.entries(e).every(
    ([f, g]) => Vr.includes(f) && he(g)
  )) || n !== void 0 && (!v(n) || !Object.entries(n).every(
    ([f, g]) => f !== "" && f === f.toLowerCase() && he(g)
  )) || i !== void 0 && (!v(i) || Object.keys(i).length === 0 || !Object.entries(i).every(
    ([f, g]) => Xt(f) && he(g)
  )) || r !== void 0 && typeof r != "boolean" || a !== void 0 && typeof a != "boolean" || u !== void 0 && (typeof u != "boolean" || u && a === !0) || s !== void 0 && (!G(s) || s.length === 0 || !s.every(he)))
    return !1;
  if (G(s)) {
    const f = s.map((p) => p.toLowerCase());
    if ([
      t.value,
      ...Object.values(e ?? {}).filter((p) => p !== Mr),
      ...Object.values(n ?? {}),
      ...Object.values(i ?? {}),
      ...d ?? [],
      ...Object.values(c?.values ?? {}),
      ...Object.values(l?.values ?? {})
    ].some((p) => h(p) && f.includes(p.toLowerCase())))
      return !1;
  }
  return o !== void 0 && !oa(o, s) ? !1 : t.value !== void 0 || e !== void 0 || n !== void 0 || i !== void 0;
}
function Zn(t) {
  return he(t) && !/\s/.test(t) && !Array.from(t).some(
    (e) => e.charCodeAt(0) < 32 || e.charCodeAt(0) >= 127 && e.charCodeAt(0) <= 159
  );
}
function ya(t, e) {
  return v(t) && Object.keys(t).length > 0 && Object.entries(t).every(([n, i]) => e(n) && Zn(i));
}
function va(t) {
  if (!v(t))
    return !1;
  const { byPaymentPick: e, byHostname: n, byClientType: i } = t, s = [
    [e, Xt],
    [n, (o) => o !== "" && o === o.toLowerCase()],
    [i, (o) => Vr.includes(o)]
  ].filter(([o]) => o !== void 0);
  return s.length > 0 && s.every(([o, a]) => ya(o, a));
}
function Be(t) {
  const e = t.alternateTargetPageIdentifiers;
  return [
    t.targetPageIdentifier,
    ...Object.values(e?.byPaymentPick ?? {}),
    ...Object.values(e?.byHostname ?? {}),
    ...Object.values(e?.byClientType ?? {})
  ];
}
function Wi(t, e, n = "entry") {
  if (!v(e))
    return "not an object";
  const { pathname: i, pathnames: r, targetPageIdentifier: s, attributeKeys: o, optionalAttributeKeys: a, identityKeys: c, dispatchDelayMs: l } = e, { triggerEventNames: u, releaseHoldOnRouteChange: d, readEmailInput: f, cartIntent: g, cartUserAttribute: p } = e, { checkoutStepIntent: y, intentSelectors: m, intentLabels: I, hosts: k, targetPagePathnames: b, targetPageId: P } = e, D = e.preselectAttributeOverrides, _ = e.preselectAttributeDefaults !== void 0 ? e.preselectAttributeDefaults : D, E = e.widenedOptionalAttributeKeys, { targetPageIdentifierAttribute: w } = e, M = e.alternateTargetPageIdentifiers;
  if (e.accountId !== void 0 && e.accountId !== t)
    return "accountId";
  if (!h(i) || !i.startsWith("/"))
    return "pathname";
  if (r !== void 0 && (!G(r) || r.length === 0 || !r.every((S) => S.startsWith("/"))))
    return "pathnames";
  if (!h(s) || s === "")
    return "targetPageIdentifier";
  if (w !== void 0 && (!h(w) || w.trim() === "" || zn(w.trim())))
    return "targetPageIdentifierAttribute";
  if (M !== void 0 && (w !== void 0 || !va(M)))
    return "alternateTargetPageIdentifiers";
  if (!G(o) || o.length === 0)
    return "attributeKeys";
  if (a !== void 0 && (!G(a) || !a.every((S) => o.includes(S))))
    return "optionalAttributeKeys";
  if (E !== void 0 && (!G(E) || !E.every((S) => o.includes(S))))
    return "widenedOptionalAttributeKeys";
  if (c !== void 0 && (!G(c) || c.length === 0 || !c.every((S) => o.includes(S))))
    return "identityKeys";
  if (G(E) && E.length > 0) {
    const S = (G(a) ? a : []).concat(E).map((K) => K.toLowerCase());
    if (!G(c) || c.some((K) => S.includes(K.toLowerCase())))
      return "identityKeys";
  }
  if (l !== void 0 && (!Number.isInteger(l) || l < 0 || l > ea))
    return "dispatchDelayMs";
  if (d !== void 0 && typeof d != "boolean")
    return "releaseHoldOnRouteChange";
  if (y !== void 0 && typeof y != "boolean")
    return "checkoutStepIntent";
  if (g !== void 0 && typeof g != "boolean")
    return "cartIntent";
  if (m !== void 0 && !ua(m))
    return "intentSelectors";
  if (I !== void 0 && (g === !0 || !ha(I)))
    return "intentLabels";
  if (k !== void 0 && (!G(k) || k.length === 0 || !k.every(ra)))
    return "hosts";
  if (n === "entry") {
    if (b !== void 0)
      return "targetPagePathnames";
    if (P !== void 0)
      return "targetPageId";
  } else {
    if (!ta.test(s))
      return "targetPageIdentifier";
    if (!G(b) || b.length === 0 || !b.every(na) || w !== void 0 || M !== void 0)
      return "targetPagePathnames";
    if (k === void 0)
      return "hosts";
    if (!Zn(P))
      return "targetPageId";
    const S = G(r) ? [i, ...r] : [i];
    if (b.some(
      (K) => S.some((z) => kn(K, z))
    ))
      return "targetPagePathnames";
  }
  const x = o.includes("email") ? "email" : !o.some((S) => S.toLowerCase() === "email") && o.includes("emailsha256") ? "emailsha256" : void 0;
  if (f !== void 0 && (typeof f != "boolean" || x === void 0 || // The runtime matches optional keys in any casing, so an 'Email' key would make email optional too.
  [a, E].some(
    (S) => G(S) && S.some((K) => K.toLowerCase() === x)
  ) || // A default makes its key optional too, and would send a guessed email as the shopper's.
  v(_) && Object.keys(_).some((S) => S.toLowerCase() === x)))
    return "readEmailInput";
  if (e.preselectAttributeDefaults !== void 0 && D !== void 0)
    return "preselectAttributeDefaults";
  let $;
  if (_ !== void 0) {
    const S = e.preselectAttributeDefaults !== void 0 ? "preselectAttributeDefaults" : "preselectAttributeOverrides";
    if (!v(_))
      return S;
    const K = (G(c) ? c : []).map((j) => j.toLowerCase()), z = ([j, ne]) => ji(ne) && o.includes(j) && !ye(j) && !K.includes(j.toLowerCase()) && (!v(ne) || ne.byLastArrival === void 0 || _a.includes(nt(j))), de = ([j, ne]) => ji(ne) && o.includes(j) && ye(j) && !["email", "emailsha256"].includes(j.toLowerCase()) && !K.includes(j.toLowerCase()), ce = ([j, ne]) => D !== void 0 && h(ne) && o.includes(j) && !(G(c) && c.includes(j)), bt = Object.entries(_);
    if (!bt.every(
      (j) => z(j) || de(j) || ce(j)
    ))
      return S;
    $ = Object.fromEntries(bt.filter(z));
  }
  if (u !== void 0 && (!G(u) || u.length === 0 || u.some((S) => S === "")))
    return "triggerEventNames";
  const Y = { accountId: t, pathname: i, targetPageIdentifier: s, attributeKeys: o }, H = (S, K, z) => z.forEach((de) => {
    S[de] !== void 0 && (K[de] = S[de]);
  });
  return H(e, Y, ["pathnames"]), w !== void 0 && (Y.targetPageIdentifierAttribute = w.trim()), M !== void 0 && (Y.alternateTargetPageIdentifiers = {}, H(M, Y.alternateTargetPageIdentifiers, [
    "byPaymentPick",
    "byHostname",
    "byClientType"
  ])), H(e, Y, [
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
  ]), n === "pathnameTarget" && H(e, Y, ["targetPagePathnames", "targetPageId"]), $ !== void 0 && (Y.preselectAttributeDefaults = $), H(e, Y, ["triggerEventNames", "cartIntent"]), g === !0 && h(p) && p !== "" && (Y.cartUserAttribute = p), Y;
}
function Ia(t, e) {
  const n = Sr(e);
  if (n === void 0)
    return { error: "invalid JSON" };
  if (!v(n))
    return { error: "not an object" };
  if (n.schemaVersion !== Zo)
    return { error: "schemaVersion" };
  if (!Array.isArray(n.entries))
    return { error: "entries" };
  const i = [];
  for (let s = 0; s < n.entries.length; s++) {
    const o = Wi(t, n.entries[s], "entry");
    if (h(o))
      return { error: `entry ${s + 1} ${o}` };
    const a = Be(o);
    if (i.some((c) => Be(c).some((l) => a.includes(l))))
      return { error: `entry ${s + 1} targetPageIdentifier` };
    i.push(o);
  }
  if (n.pathnameTargets === void 0)
    return { entries: i };
  if (!Array.isArray(n.pathnameTargets))
    return { error: "pathnameTargets" };
  const r = [];
  for (let s = 0; s < n.pathnameTargets.length; s++) {
    const o = Wi(t, n.pathnameTargets[s], "pathnameTarget");
    if (h(o))
      return { error: `pathnameTarget ${s + 1} ${o}` };
    const a = Be(o);
    if (i.some((c) => Be(c).some((l) => a.includes(l))) || r.some((c) => Be(c).some((l) => a.includes(l))))
      return { error: `pathnameTarget ${s + 1} targetPageIdentifier` };
    if (o.targetPagePathnames && o.hosts) {
      const c = o.hosts, l = o.targetPagePathnames;
      if (r.some(
        (g) => g.targetPagePathnames !== void 0 && g.hosts !== void 0 && g.hosts.some((p) => c.includes(p)) && g.targetPagePathnames.some(
          (p) => l.some((y) => kn(p, y))
        )
      ))
        return { error: `pathnameTarget ${s + 1} targetPagePathnames` };
      const d = o.pathnames ? [o.pathname, ...o.pathnames] : [o.pathname];
      if (i.some((g) => g.hosts === void 0 || g.hosts.some((m) => c.includes(m)) ? (g.pathnames ? [g.pathname, ...g.pathnames] : [g.pathname]).some(
        (m) => d.some((I) => kn(m, I))
      ) : !1))
        return { error: `pathnameTarget ${s + 1} pathname` };
    }
    r.push(o);
  }
  return { entries: i, pathnameTargets: r };
}
const Ea = 6e4, ei = "activePreselect:";
function Aa(t) {
  return v(t) && typeof t.expiresAt == "number" && typeof t.attributesDigest == "number";
}
function Pa(t, e) {
  return `${ei}${t}:${e}`;
}
function Xe(t) {
  const e = ae(A, t, Z);
  return Aa(e) && e.expiresAt > Date.now() ? e : null;
}
function ba(t, e, n = !1) {
  le(
    A,
    t,
    { expiresAt: Date.now() + Ea, attributesDigest: e, ...n ? { byEvent: !0 } : {} },
    Z
  );
}
function wa(t, e, n) {
  const i = Xe(t);
  i && i.attributesDigest !== n || (e && e.expiresAt > Date.now() ? le(A, t, e, Z) : me(A, t, Z));
}
function Ot(t) {
  Le(
    A,
    `${ei}${t}:`,
    Z
  );
}
function Ca() {
  Le(A, ei);
}
const Sa = 5 * 6e4, Br = "pendingPreselect:";
function La(t) {
  return v(t) && typeof t.expiresAt == "number" && h(t.pathname) && h(t.identifier) && v(t.attributes) && h(t.mpid);
}
function ti(t) {
  return `${Br}${t}`;
}
function Jt(t) {
  const e = ti(t), n = ae(A, e, Z);
  return La(n) ? n.expiresAt <= Date.now() ? (me(A, e, Z), null) : n : null;
}
function Vi(t, e, n, i, r, s = !1) {
  return le(
    A,
    ti(t),
    {
      expiresAt: Date.now() + Sa,
      pathname: e,
      identifier: n,
      attributes: i,
      mpid: r,
      ...s ? { byEvent: !0 } : {}
    },
    Z
  );
}
function pe(t) {
  me(A, ti(t), Z);
}
function Oa() {
  Le(A, Br);
}
const Yr = "preselectArrival:", zr = "preselectTriggerAnyTab:", Qt = "preselectCartAdd:", qr = "preselectTargetPath:", Xr = "preselectCartArrival:", Ta = 30 * 6e4, Ft = 30 * 6e4, ka = 10080 * 6e4, Ra = 10080 * 6e4, Rn = ["commit", "wallet", "frame", "checkout_step", "cart"], Da = [
  "triggeredAt",
  "identitySeenAt",
  "firedAt",
  "firedDigest",
  "arrivedAt",
  "nearMissAt",
  "paymentPickAt"
], Ma = ["paymentPick", "paymentAtFire"];
function ue(t, e) {
  return `${Yr}${t}:${e}`;
}
function Jr(t, e) {
  return `${zr}${t}:${e}`;
}
function It(t) {
  const e = ae(A, t, Z), n = {};
  if (!v(e))
    return n;
  for (const i of Da)
    typeof e[i] == "number" && (n[i] = e[i]);
  typeof e.intentAt == "number" && Rn.includes(e.intentKind) && (n.intentAt = e.intentAt, n.intentKind = e.intentKind);
  for (const i of Ma)
    Xt(e[i]) && (n[i] = e[i]);
  return n.firedAt !== void 0 && e.firedByCart === !0 && (n.firedByCart = !0), n;
}
function je(t, e) {
  return le(A, t, e, Z);
}
function ke(t) {
  const e = It(t);
  return e.arrivedAt === void 0 ? e : e.paymentPick !== void 0 && e.paymentPickAt !== void 0 && e.paymentPickAt > e.arrivedAt ? { paymentPick: e.paymentPick, paymentPickAt: e.paymentPickAt } : {};
}
function Na(t, e, n) {
  const i = ue(t, e), r = ke(i), s = Date.now();
  je(i, {
    ...r,
    triggeredAt: r.triggeredAt ?? s,
    ...n ? { identitySeenAt: r.identitySeenAt ?? s } : {}
  }), le(A, Jr(t, e), {
    triggeredAt: s
  });
}
function Ua(t, e) {
  const n = ae(A, Jr(t, e));
  return !v(n) || typeof n.triggeredAt != "number" ? !1 : fe(n.triggeredAt, Ta);
}
function Fa(t, e, n) {
  const i = `${Qt}${t}`, r = ae(A, i), s = v(r) ? r.addedAt ?? r.forgottenAt : void 0;
  typeof s == "number" && e <= s || le(A, i, { addedAt: e, mpid: n });
}
function Ka(t, e) {
  const n = `${Qt}${t}`, i = ae(A, n);
  if (!v(i))
    return !1;
  const r = typeof i.addedAt == "number" ? i.addedAt : void 0, s = r ?? i.forgottenAt;
  return typeof s != "number" ? !1 : fe(s, ka) ? r !== void 0 && e !== null && i.mpid === e : (me(A, n), !1);
}
function xa(t, e) {
  const n = `${Qt}${t}`;
  e ? le(A, n, { forgottenAt: Date.now() }) : me(A, n);
}
function Ha(t, e) {
  const n = ue(t, e), i = It(n);
  i.arrivedAt !== void 0 || i.nearMissAt !== void 0 || je(n, { ...i, nearMissAt: Date.now() });
}
function Ga(t, e, n, i = !1, r) {
  const s = ue(t, e), o = ke(s), a = o.firedAt !== void 0 && fe(o.firedAt) ? {
    firedAt: o.firedAt,
    ...o.firedDigest !== void 0 ? { firedDigest: o.firedDigest } : {},
    ...o.firedByCart ? { firedByCart: !0 } : {},
    ...o.paymentAtFire !== void 0 ? { paymentAtFire: o.paymentAtFire } : {}
  } : void 0, c = r !== void 0 ? r ?? void 0 : o.paymentPick !== void 0 && o.paymentPickAt !== void 0 && fe(o.paymentPickAt) ? o.paymentPick : void 0;
  return je(
    s,
    Qr(o, {
      firedAt: a && !(a.firedByCart && !i) ? a.firedAt : Date.now(),
      firedDigest: n,
      ...i ? { firedByCart: !0 } : {},
      paymentAtFire: c
    })
  ), a;
}
function ja(t, e, n, i) {
  const r = ue(t, e), s = ke(r);
  s.firedAt === void 0 || s.firedDigest !== i || je(r, Qr(s, n));
}
function Qr(t, e) {
  const n = { ...t };
  return delete n.firedAt, delete n.firedDigest, delete n.firedByCart, delete n.paymentAtFire, e ? {
    ...n,
    firedAt: e.firedAt,
    ...e.firedDigest !== void 0 ? { firedDigest: e.firedDigest } : {},
    ...e.firedByCart ? { firedByCart: !0 } : {},
    ...e.paymentAtFire !== void 0 ? { paymentAtFire: e.paymentAtFire } : {}
  } : n;
}
function Wa(t, e) {
  const n = ke(ue(t, e));
  return n.triggeredAt === void 0 ? !1 : fe(n.triggeredAt);
}
function Dn(t, e, n, i = !1) {
  const r = ke(ue(t, e));
  return r.firedAt === void 0 || i && r.firedByCart || n !== void 0 && r.firedDigest !== void 0 && r.firedDigest !== n ? !1 : fe(r.firedAt);
}
function Va(t, e, n, i) {
  const r = ue(t, e), s = ke(r);
  if (s.intentAt !== void 0 && s.intentKind !== void 0 && fe(s.intentAt)) {
    const o = Rn.indexOf(s.intentKind), a = Rn.indexOf(n);
    if (o < a || o === a && s.intentAt >= i)
      return;
  }
  je(r, { ...s, intentAt: i, intentKind: n });
}
function fe(t, e = Ft) {
  const n = Date.now() - t;
  return n >= 0 && n < e;
}
function $a(t, e, n, i) {
  const r = ue(t, e), s = It(r);
  s.arrivedAt !== void 0 && i <= s.arrivedAt || s.paymentPickAt !== void 0 && s.paymentPickAt > i || je(r, { ...s, paymentPick: n, paymentPickAt: i });
}
function Ba(t, e) {
  const n = ke(ue(t, e));
  return n.firedAt !== void 0 && fe(n.firedAt) ? n.paymentAtFire : void 0;
}
function $i(t, e, n) {
  const i = ke(ue(t, e));
  return i.paymentPick !== void 0 && i.paymentPickAt !== void 0 && fe(i.paymentPickAt) && (n === void 0 || i.paymentPickAt >= n) ? i.paymentPick : void 0;
}
function Ya(t, e) {
  const n = ue(t, e), i = It(n);
  if (i.arrivedAt !== void 0)
    return;
  const r = { ...i, arrivedAt: Date.now() };
  if (delete r.paymentPick, delete r.paymentPickAt, !!je(n, r))
    return i;
}
function Zr(t, e) {
  return `${Xr}${t}:${e}`;
}
function za(t, e, n, i) {
  const r = Zr(t, e);
  if (n === void 0 || i === null) {
    me(A, r, Z);
    return;
  }
  le(
    A,
    r,
    { arrivedAt: Date.now(), cartDigest: n, mpid: i },
    Z
  );
}
function qa(t, e, n, i) {
  const r = ae(
    A,
    Zr(t, e),
    Z
  );
  if (!v(r) || typeof r.arrivedAt != "number" || r.cartDigest !== n || i === null || r.mpid !== i)
    return !1;
  const { firedAt: s } = It(ue(t, e)), o = ae(A, `${Qt}${t}`), a = v(o) && typeof o.addedAt == "number" && o.mpid === i ? o.addedAt : void 0;
  return fe(r.arrivedAt) && !(s !== void 0 && s >= r.arrivedAt) && !(a !== void 0 && a >= r.arrivedAt);
}
function Xa(t, e, n) {
  le(A, `${qr}${t}:${e}`, {
    pathDigest: n,
    learnedAt: Date.now()
  });
}
function Ja(t, e, n) {
  const i = ae(
    A,
    `${qr}${t}:${e}`
  );
  return !v(i) || i.pathDigest !== n || typeof i.learnedAt != "number" ? !1 : fe(i.learnedAt, Ra);
}
function Tt(t) {
  Le(
    A,
    `${Yr}${t}:`,
    Z
  ), Le(
    A,
    `${Xr}${t}:`,
    Z
  ), Le(A, `${zr}${t}:`);
}
function Kt(t, e, n = {}) {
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
function Zt(t) {
  return t === void 0 ? {} : { since_trigger_ms: Date.now() - t };
}
const es = /^[^\s@]+@[^\s@]+\.(?:[a-zA-Z]{2,}|xn--[a-zA-Z0-9-]+|[^\s@.\x00-\x7F]{2,})$/, ts = 254;
function mt(t) {
  return t.length <= ts && es.test(t);
}
const be = /* @__PURE__ */ new WeakSet(), Ue = /* @__PURE__ */ new WeakSet(), Ce = /* @__PURE__ */ new WeakMap(), ze = /* @__PURE__ */ new WeakSet(), Se = /* @__PURE__ */ new WeakSet(), Mn = /* @__PURE__ */ new WeakSet(), Bi = /* @__PURE__ */ new WeakSet();
function xt(t) {
  if (!(t instanceof HTMLInputElement)) return !1;
  const e = t.type;
  return e === "text" || e === "email" || t.getAttribute("autocomplete") === "email" && e !== "hidden" && e !== "password";
}
function Qa(t) {
  return t.type === "email" || t.getAttribute("autocomplete") === "email";
}
function Za(t, e) {
  const n = t.trim();
  if (mt(n))
    return { digest: re(n), length: n.length, mpid: e };
}
function ec(t, e, n) {
  const i = Ce.get(t);
  if (!i || i.mpid !== n) return !1;
  const r = e.trim();
  return r.length === i.length && re(r) === i.digest;
}
function Nn(t, e = !1, n = null) {
  const i = t.target;
  if (!(i instanceof HTMLInputElement)) return;
  if (t.type === "blur" || t.type === "focusout") {
    if (t.isTrusted !== !0) return;
    !xt(i) || !Ue.has(i) ? (be.delete(i), Ue.delete(i), Ce.delete(i), ze.delete(i), Se.delete(i)) : be.has(i) || Se.add(i);
    return;
  }
  const r = !Bi.has(t);
  if (Bi.add(t), t.isTrusted !== !0) {
    Mn.add(i), be.delete(i), Ue.delete(i), Ce.delete(i), ze.delete(i), Se.delete(i);
    return;
  }
  if (r && Mn.delete(i), !xt(i)) {
    be.delete(i), Ue.delete(i), Ce.delete(i), ze.delete(i), Se.delete(i);
    return;
  }
  if (r)
    if (ze.add(i), Se.delete(i), i.addEventListener("input", Nn, !0), i.addEventListener("change", Nn, !0), t.type === "change") {
      be.add(i), Ue.add(i);
      const s = e === !0 && Qa(i) ? Za(i.value, n) : void 0;
      s ? Ce.set(i, s) : Ce.delete(i);
    } else
      be.delete(i);
}
function ns(t) {
  return xt(t) && (t.type === "email" || t.getAttribute("autocomplete") === "email" || mt(t.value.trim()));
}
function is(t) {
  return !mt(t.trim());
}
function tc(t) {
  return t.type === "email" || t.getAttribute("autocomplete") === "email" || t.value.includes("@");
}
function nc(t) {
  return tc(t) || Ue.has(t) && !be.has(t) && !(Se.has(t) && t !== document.activeElement);
}
function rs(t, e = null) {
  const n = /* @__PURE__ */ new Map(), i = [];
  let r = 0, s = !1;
  document.querySelectorAll("input").forEach((c) => {
    if (!xt(c)) return;
    let l, u = be.has(c);
    !u && Ue.has(c) && Se.has(c) && Ce.has(c) && c !== document.activeElement && (l = c.value, u = ec(c, l, e), u || (Se.delete(c), Ce.delete(c)));
    const d = ze.has(c);
    if (!u) {
      d && nc(c) && (r += 1), t && i.push(c);
      return;
    }
    const f = (l !== void 0 ? l : c.value).trim();
    mt(f) ? n.has(f.toLowerCase()) || n.set(f.toLowerCase(), f) : f.length > ts && es.test(f) && (s = !0);
  });
  const o = n.size > 0 && (r > 0 || s);
  let a;
  return t && !o && n.size === 0 && i.forEach((c) => {
    const l = c.value.trim();
    mt(l) && (Mn.has(c) ? a = "untrusted_fill" : a !== "untrusted_fill" && (ze.has(c) || c === document.activeElement ? a = "uncommitted_fill" : a !== "uncommitted_fill" && (a = "unseen_fill")));
  }), { emails: n, ambiguous: o, unfilled: a };
}
function ni(t = null) {
  const { emails: e, ambiguous: n } = rs(!1, t);
  return e.size === 1 && !n ? e.values().next().value : void 0;
}
const ss = "emailsha256", ic = /^[0-9a-f]{64}$/, Yi = /* @__PURE__ */ new WeakMap(), en = {};
function tn(t) {
  const e = Yi.get(t) ?? {};
  return Yi.set(t, e), e;
}
function os(t = en) {
  const e = tn(t);
  e.held = void 0, e.hashing = void 0;
}
function rc(t, e = en) {
  const n = tn(e);
  n.held && n.held.user !== t && (n.held = void 0), n.hashing && n.hashing.user !== t && (n.hashing = void 0);
}
function ii(t, e, n = en) {
  const i = tn(n).held;
  return i?.id === re(t.toLowerCase()) && i.user === e ? i.hash : void 0;
}
function sc(t, e, n, i, r = en) {
  const s = t.toLowerCase(), o = re(s), a = tn(r);
  if (ii(s, e, r))
    return a.hashing = void 0, !1;
  if (a.hashing?.id === o && a.hashing.user === e)
    return a.hashing.waiters.push(i), !0;
  const c = { id: o, user: e, waiters: [i] };
  a.hashing = c;
  const l = (u) => {
    if (a.hashing !== c) return;
    a.hashing = void 0;
    const d = c.waiters.filter((f) => f.keep());
    typeof u == "string" && ic.test(u) && d.length > 0 && (a.held = { id: o, user: e, hash: u }, d.forEach((f) => f.onHashed()));
  };
  return Promise.resolve().then(() => n(s)).then(l, () => l(void 0)), !0;
}
function nn(t) {
  const e = R(t.filteredUser), n = t.getCurrentUser();
  return e !== null && R(n) === e && n?.isLoggedIn?.() === !0;
}
function _t(t) {
  if (!t?.getUserIdentities)
    return [];
  const e = t.getUserIdentities().userIdentities;
  return e ? Object.keys(e).filter((n) => {
    const i = e[n];
    return h(i) && i.length > 0;
  }).sort() : [];
}
function ee(t) {
  return _t(t).length > 0;
}
function Ht(t) {
  return t.length > 0 ? t.join(",") : "none";
}
function R(t) {
  const e = t?.getMPID?.();
  return e == null ? null : String(e);
}
function Fe(t) {
  return !t.isTargetingDisabled() && t.isPreselectionPrivacyAllowed() && t.isForwardingAllowed();
}
function ri(t) {
  return !t.isTargetingDisabled() && t.isPreselectionPrivacyAllowed() && t.isKitReady() && t.isPreselectionEnabled();
}
function si(t) {
  return t.isCheckoutIntentActive() && t.isPreselectionPrivacyAllowed();
}
function rn(t) {
  return si(t) && !t.isLinkIntentWithheld();
}
function N(t, e, n, i) {
  t.logPlacementDiagnostic(Kt(e, n, i));
}
const Un = /* @__PURE__ */ new Map(), Fn = /* @__PURE__ */ new Map(), W = [], Gt = /* @__PURE__ */ new Map();
function oc(t, e) {
  Un.delete(t), Fn.delete(t);
  const n = `${t}:`;
  for (const r of Gt.keys())
    r.startsWith(n) && Gt.delete(r);
  if (!e)
    return;
  const i = Ia(t, e);
  if ("error" in i)
    return i.error;
  Un.set(t, i.entries), Fn.set(t, i.pathnameTargets ?? []);
}
function ac(t) {
  return Un.get(t) ?? Nr.filter((e) => e.accountId === t);
}
function as(t) {
  const e = Fn.get(t);
  return e !== void 0 ? e : Nr.filter((n) => n.accountId === t && se(n));
}
function te(t) {
  const e = ac(t), n = as(t);
  if (n.length === 0)
    return e.filter((s) => !se(s));
  const i = new Set(n), r = [];
  for (const s of e)
    (!se(s) || i.delete(s)) && r.push(s);
  return i.size === 0 ? r : [...r, ...i];
}
function cs(t) {
  return t.pathnames ? [t.pathname, ...t.pathnames] : [t.pathname];
}
function ls(t, e) {
  return cs(t).find((n) => ft(n, e));
}
function us(t, e) {
  return ls(t, e) !== void 0;
}
function cc(t, e) {
  const n = T(t).toLowerCase(), i = T(e).toLowerCase().split("/"), r = n.split("/").length;
  return ft(n, i.join("/")) || ft(n, ["", ...i.slice(2)].join("/")) || i.length > r && ft(n, i.slice(0, r).join("/"));
}
function sn(t) {
  return te(t).filter((e) => e.cartIntent === !0);
}
function Et(t, e = window.location.hostname) {
  return !se(t) || t.hosts !== void 0 && t.hosts.includes(e.toLowerCase());
}
function lc(t, e) {
  const n = e.toLowerCase();
  return !t.hosts || t.hosts.some((i) => i.toLowerCase() === n);
}
function V(t, e, n = window.location.hostname) {
  if (!t)
    return;
  let i;
  for (const r of te(t))
    if (!(!us(r, e) || !Et(r, n))) {
      if (se(r))
        return r;
      if (!i) {
        if (lc(r, n))
          return r;
        i = r;
      }
    }
  return i;
}
function uc(t, e) {
  const n = new Set(
    Object.keys(e).filter((r) => !L(e[r])).map((r) => r.toLowerCase())
  ), i = {};
  for (const r of Object.keys(t))
    n.has(r.toLowerCase()) || (i[r] = t[r]);
  for (const r of Object.keys(e))
    L(e[r]) || (i[r] = e[r]);
  return i;
}
function ds(t) {
  return !!t && te(t).some((e) => e.targetPageIdentifierAttribute !== void 0);
}
function gt(t, e) {
  if (!(!t || e === void 0))
    return te(t).find((n) => n.targetPageIdentifier === e);
}
function Rt(t) {
  return t ? te(t).length > 0 : !1;
}
function dc(t) {
  return !!t && te(t).some((e) => e.readEmailInput === !0);
}
const fc = "preselectLastArrival:", gc = 720 * 60 * 6e4;
function fs(t, e, n) {
  return `${gs(t, e)}${oi(n.toLowerCase())}`;
}
function gs(t, e) {
  return `${hs(t)}${oi(e)}:`;
}
function hs(t) {
  return `${fc}${oi(t)}:`;
}
function oi(t) {
  try {
    return encodeURIComponent(t);
  } catch {
    let e = "#";
    for (let n = 0; n < t.length; n++)
      e += t.charCodeAt(n).toString(16).padStart(4, "0");
    return e;
  }
}
function hc(t, e, n, i, r) {
  const s = fs(t, e, n);
  if (i === void 0) {
    me(A, s);
    return;
  }
  le(A, s, { digest: re(i), mpid: r, sentAt: Date.now() });
}
function pc(t, e, n, i, r) {
  const s = fs(t, e, n), o = ae(A, s);
  if (!v(o) || typeof o.digest != "number" || typeof o.sentAt != "number")
    return;
  const a = Date.now() - o.sentAt;
  if (a < 0 || a > gc) {
    me(A, s);
    return;
  }
  if (!(r === null || o.mpid !== r))
    return i.find((c) => re(c) === o.digest);
}
function ps(t, e) {
  Le(A, gs(t, e));
}
function ut(t) {
  Le(A, hs(t));
}
const zi = "rokt.preselectdefaulted", mc = /^[A-Za-z][A-Za-z0-9_.]{0,63}$/, _c = 16;
function ms(t) {
  return t == null || h(t) && t.trim() === "";
}
function jt(t, e, n, i = window.location.pathname, r = window.location.hostname) {
  if (!t)
    return;
  if (h(e)) {
    const a = te(t).filter((c) => c.targetPagePathnames !== void 0 ? !1 : c.targetPageIdentifierAttribute === void 0 ? Be(c).includes(e) : n !== void 0 && Qe(c, n) === e);
    if (a.length > 0)
      return a.length === 1 ? a[0] : void 0;
  }
  if (!ms(e))
    return;
  const s = r.toLowerCase(), o = as(t).filter(
    (a) => a.targetPagePathnames !== void 0 && a.hosts !== void 0 && a.hosts.includes(s) && a.targetPagePathnames.some((c) => ft(c, i))
  );
  return o.length === 1 ? o[0] : void 0;
}
function He(t, e) {
  const n = O(t, e);
  if (!L(n))
    return n;
  const i = e.toLowerCase(), r = Object.keys(t).filter((s) => s.toLowerCase() === i && !L(t[s])).map((s) => t[s]);
  return r.length > 0 && r.every((s) => s === r[0]) ? r[0] : void 0;
}
const yc = Date.now();
function qi(t, e) {
  return V(t.accountId, e) === t;
}
function vc(t) {
  _s(t);
}
function _s(t) {
  const e = `${t.accountId}:${t.targetPageIdentifier}`, n = Gt.get(e);
  let i = W.length - 1;
  for (; i >= 0 && !qi(t, W[i].pathname); )
    i -= 1;
  if (i < 0)
    return n?.enteredAt;
  const r = W[i].seq;
  let s = W[i].since;
  for (; i > 0 && qi(t, W[i - 1].pathname); )
    i -= 1, s = W[i].since;
  return i === 0 && n && n.lastSeq >= W[0].seq - 1 && (s = Math.min(n.enteredAt, s)), Gt.set(e, { enteredAt: s, lastSeq: r }), s;
}
function ai(t) {
  const { accountId: e, targetPageIdentifier: n } = t;
  if (!t.alternateTargetPageIdentifiers)
    return $i(e, n);
  const i = _s(t) ?? yc;
  return $i(e, n, i);
}
function Ic(t, e) {
  return ys(
    e,
    e.byPaymentPick ? ai(t) : void 0
  );
}
function ys(t, e) {
  const { byPaymentPick: n, byHostname: i, byClientType: r } = t, s = r ? Is(navigator.userAgent) : void 0;
  return [
    n && e ? O(n, e) : void 0,
    i ? O(i, window.location.hostname) : void 0,
    r && s ? O(r, s) : void 0
  ].find(h);
}
function Qe(t, e) {
  const n = t.targetPageIdentifierAttribute;
  if (n === void 0) {
    const s = t.alternateTargetPageIdentifiers;
    return (s ? Ic(t, s) : void 0) ?? t.targetPageIdentifier;
  }
  const i = He(e, n);
  if (!h(i))
    return;
  const r = i.trim();
  return Zn(r) ? r : void 0;
}
function Kn(t, e) {
  if (!e)
    return t;
  const n = new Set(Object.keys(e).map((r) => r.toLowerCase())), i = {};
  for (const [r, s] of Object.entries(t))
    n.has(r.toLowerCase()) || (i[r] = s);
  return { ...i, ...e };
}
function vs(t) {
  return t.getPreselectVariant() === "widened";
}
const Ec = /iP(hone|od|ad)|Android|BlackBerry|BB10|IEMobile|Kindle/, Ac = /Win(dows|16|95|98|CE)|Pocket Internet Explorer|OpenBSD|SunOS|CrOS|Linux|X11|Mac_PowerPC|Macintosh|QNX|BeOS|OS\/2/;
function Is(t) {
  return Ec.test(t) ? "MobileWeb" : Ac.test(t) ? "DesktopWeb" : void 0;
}
function Wt(t, e, n) {
  if (h(t))
    return t;
  const i = Is(navigator.userAgent), r = i ? t.byClientType?.[i] : void 0;
  if (r === Mr)
    return;
  const s = e && t.byPaymentPick ? O(t.byPaymentPick, e) : void 0, o = t.byHostname ? O(t.byHostname, window.location.hostname) : void 0, a = t.byPageValue ? xo(t.byPageValue) : void 0, c = t.byPageAttribute ? Ho(t.byPageAttribute) : void 0, l = n === void 0 ? void 0 : it(n);
  return a ?? c ?? (n !== void 0 && (e === void 0 || (l === void 0 ? s === void 0 : l === e)) ? n : void 0) ?? s ?? o ?? r ?? t.value;
}
function ci(t, e, n) {
  const i = O(e.preselectAttributeDefaults ?? {}, n), r = v(i) ? i.byLastArrival : void 0;
  return r ? pc(
    e.accountId,
    e.targetPageIdentifier,
    n,
    r,
    R(t.filteredUser)
  ) : void 0;
}
function Pc(t, e, n) {
  ps(t.accountId, t.targetPageIdentifier);
  for (const [i, r] of Object.entries(t.preselectAttributeDefaults ?? {})) {
    if (h(r) || !r.byLastArrival)
      continue;
    const s = He(e, i);
    h(s) && r.byLastArrival.includes(s) && hc(t.accountId, t.targetPageIdentifier, i, s, n);
  }
}
function Es(t) {
  return Object.values(t.preselectAttributeDefaults ?? {}).some(As) ? ai(t) : void 0;
}
function As(t) {
  return v(t) && (t.byPaymentPick !== void 0 || t.byLastArrival !== void 0);
}
function En(t) {
  return new Set(
    Object.keys(t).filter((e) => !L(t[e])).map((e) => e.toLowerCase())
  );
}
function Ps(t, e) {
  return !vs(t) || !h(e) && !!(e.matchGroups || e.skipValues);
}
function on(t, e, n) {
  const i = e.preselectAttributeDefaults;
  if (!i)
    return {};
  const r = /* @__PURE__ */ new Set([...En(t.getUserIdentities()), ...En(n)]), s = En(t.userAttributes ?? {}), o = Es(e), a = {};
  for (const c of Object.keys(i)) {
    const l = c.toLowerCase();
    if (!Ps(t, i[c]) || ye(c, t.mappedEmailSha256Key) || r.has(l) || s.has(l) && !bs(t, e, c))
      continue;
    const u = ci(t, e, c), d = Wt(i[c], o, u);
    d !== void 0 && (a[c] = d);
  }
  return a;
}
function bs(t, e, n) {
  const i = O(e.preselectAttributeDefaults ?? {}, n);
  return v(i) && i.skipRemembered === !0 && Ps(t, i) && !ye(n, t.mappedEmailSha256Key) && Wt(
    i,
    Es(e),
    ci(t, e, n)
  ) !== void 0;
}
function bc(t, e) {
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
function li(t) {
  const e = t.getPreselectVariant();
  return e === "widened" || e === "standard" ? { variant: e } : {};
}
function wc(t, e, n, i) {
  const r = t?.identityKeys;
  if (!t || !r?.length || !e)
    return r;
  const s = t.preselectAttributeDefaults, o = t.targetPagePathnames !== void 0 || !ds(t.accountId) && jt(t.accountId, i) === t, a = (l) => o && (Cs(s?.[l]) && !kc(l) || ws(s?.[l]) && it(e[l]) !== void 0), c = an(e, n).filter((l) => !a(l));
  return c.length > 0 ? [...r, ...c] : r;
}
function Cc(t, e, n) {
  const i = t?.preselectAttributeDefaults;
  if (!i || !e)
    return;
  const r = {};
  return an(e, n).forEach((s) => {
    const o = i[s], a = h(o) ? void 0 : o?.matchGroups?.find((c) => c.includes(e[s]));
    a && (r[s] = a);
  }), Object.keys(r).length > 0 ? r : void 0;
}
const Sc = "none", Lc = "default", Oc = "other";
function ws(t) {
  return !h(t) && t?.matchPaymentFamily === !0;
}
function Cs(t) {
  return !h(t) && t?.matchUnsent === !0;
}
const Tc = /* @__PURE__ */ new Set([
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
function kc(t) {
  return Tc.has(t.toLowerCase().replace(/[^a-z0-9]/g, ""));
}
function Rc(t, e, n, i) {
  const r = t?.preselectAttributeDefaults;
  if (!r)
    return;
  const s = {}, o = !n && i ? an(i, e) : [];
  return Object.keys(r).forEach((a) => {
    if (Cs(r[a])) {
      (n ? Dc(e, a) : o.includes(a)) && (s[a] = n ? Oc : Lc);
      return;
    }
    if (!ws(r[a]))
      return;
    const c = O(e, a), l = ui(e, a) || L(c), u = l ? void 0 : it(c);
    u ? s[a] = u : l && n && (s[a] = Sc);
  }), Object.keys(s).length > 0 ? s : void 0;
}
function an(t, e) {
  return Object.keys(t).filter(
    (n) => O(e, n) === t[n] && !ui(e, n)
  );
}
function ui(t, e) {
  return Object.keys(t).some(
    (n) => n !== e && n.toLowerCase() === e.toLowerCase() && !L(t[n])
  );
}
function Dc(t, e) {
  return ui(t, e) || Tn(e) && L(O(t, e)) && Object.keys(t).some(
    (n) => n.toLowerCase() !== e.toLowerCase() && Tn(n) && Wr(t[n])
  );
}
function Ss(t, e) {
  if (!t)
    return;
  const n = an(t, e).filter((i) => mc.test(i)).slice(0, _c);
  return n.length > 0 ? n.join(",") : void 0;
}
function Ls(t) {
  const e = Object.keys(t.preselectAttributeDefaults ?? {});
  return [...t.attributeKeys, ...e.filter((n) => !t.attributeKeys.includes(n))];
}
const Mc = ["", "0", "[]", "{}", "false", "null"];
function Os(t) {
  if (L(t)) return !1;
  if (Array.isArray(t)) return !0;
  const e = String(t).trim();
  if (Mc.includes(e.toLowerCase())) return !1;
  try {
    const n = JSON.parse(e);
    return !Array.isArray(n) || n.length > 0;
  } catch {
    return !0;
  }
}
function rt(t) {
  const e = t ? sn(t) : [];
  return e.length === 1 && e[0].cartUserAttribute ? e[0] : void 0;
}
function Nc(t) {
  return rt(t) !== void 0;
}
function An(t, e) {
  const n = rt(t)?.cartUserAttribute;
  return h(n) && n.toLowerCase() === e.toLowerCase();
}
function Xi(t, e, n) {
  const i = rt(t)?.cartUserAttribute?.toLowerCase();
  if (!i || n && Ls(n).some((s) => s.toLowerCase() === i))
    return e;
  const r = {};
  for (const [s, o] of Object.entries(e))
    s.toLowerCase() !== i && (r[s] = o);
  return r;
}
function Ts(t, e) {
  const n = t.filteredUser?.getAllUserAttributes?.() ?? {}, i = Object.keys(n).find((r) => r.toLowerCase() === e.toLowerCase());
  return i === void 0 ? void 0 : n[i];
}
function ks(t) {
  const { search: e, hash: n } = window.location, i = /^#!|^#[^?&]*\//.test(n);
  return T(t) + e + (i ? n : "");
}
function Rs(t) {
  try {
    return re(h(t) ? t : JSON.stringify(t) ?? "");
  } catch {
    return;
  }
}
function Uc(t) {
  const e = W[W.length - 1];
  return t !== void 0 && (e === void 0 || t < e.since);
}
function Fc() {
  try {
    return new URL(document.referrer).origin === window.location.origin ? "same_origin" : "other_origin";
  } catch {
    return "none";
  }
}
function Kc(t, e, n, i = n) {
  if (!t.accountId || !ri(t))
    return;
  const r = jt(t.accountId, e, i);
  if (!r || se(r) && t.supportsPreselectTarget?.() !== !0)
    return;
  const s = rt(t.accountId);
  if (s?.targetPageIdentifier === r.targetPageIdentifier) {
    const c = ks(window.location.pathname);
    c !== "/" && Xa(t.accountId, r.targetPageIdentifier, re(c));
    const l = Ts(t, s.cartUserAttribute);
    za(
      t.accountId,
      r.targetPageIdentifier,
      Os(l) ? Rs(l) : void 0,
      R(t.filteredUser)
    );
  }
  const o = Ya(t.accountId, r.targetPageIdentifier);
  if (!o || (si(t) && t.isForwardingAllowed() && N(t, "arrived", "intent_arrival", {
    ...xc(o),
    ...Hc(o, n)
  }), o.firedAt !== void 0))
    return;
  const a = o.triggeredAt !== void 0;
  N(t, "missed", "arrival_without_fire", {
    trigger_seen: a,
    identity_seen_on_trigger_path: o.identitySeenAt !== void 0,
    has_identity: ee(t.filteredUser),
    // Another tab's checkout caches its offers in that tab, so this arrival still misses. This tab's
    // own trigger counts too: the device marker can expire, be cleared by another tab or fail to save.
    trigger_seen_any_tab: a || Ua(t.accountId, r.targetPageIdentifier),
    ...Zt(o.triggeredAt),
    near_miss_seen: Uc(o.nearMissAt),
    // Page memory loses the trigger record on a full navigation, so trigger_seen reads false.
    storage: Ao() ? "page" : "device",
    referrer: Fc()
  });
}
function xc(t) {
  const e = t.intentAt === void 0 || t.intentKind === void 0 ? "none" : jc(Date.now() - t.intentAt);
  return {
    intent_seen: e === "none" ? "none" : t.intentKind,
    lead: e,
    fired: t.firedAt !== void 0
  };
}
function Hc(t, e) {
  const n = Qo(e), i = t.paymentPickAt === void 0 ? -1 : Date.now() - t.paymentPickAt, r = t.paymentPick && i >= 0 && i < Ft ? t.paymentPick : "none";
  if (r === "none" && n === "absent")
    return {};
  const s = t.firedAt === void 0 ? -1 : Date.now() - t.firedAt, o = t.paymentAtFire && s >= 0 && s < Ft ? t.paymentAtFire : "none";
  return {
    payment_guess: o,
    payment_pick: r,
    payment_arrival: n,
    payment_match: o !== "none" && n !== "absent" && n !== "other" ? o === n : "n/a"
  };
}
const Gc = [
  [1e3, "lt1s"],
  [2e3, "1s_2s"],
  [5e3, "2s_5s"],
  [1e4, "5s_10s"],
  [2e4, "10s_20s"],
  [6e4, "20s_60s"],
  [3e5, "60s_300s"],
  [Ft, "300s_1800s"]
];
function jc(t) {
  if (t < 0)
    return "none";
  const e = Gc.find(([n]) => t < n);
  return e ? e[1] : "none";
}
const Ds = {}, Ms = {}, Ns = {}, di = {}, Us = {}, Wc = {}, Vc = ["commit", "wallet", "checkout_step", "frame", "cart"], $c = ["vendor", "label", "brand", "frame", "submit", "name", "api", "selector"], Bc = 512;
function Fs(t) {
  return t === "commit" ? "intent_commit" : t === "checkout_step" ? "intent_checkout_step" : t === "cart" ? "intent_cart" : "intent_wallet";
}
function Ks(t) {
  return t === "intent_commit" ? Ms : t === "intent_checkout_step" ? di : t === "intent_cart" ? Us : Ns;
}
const Yc = 1e3;
function xn(t) {
  const e = Date.now() - t.t;
  return e >= 0 && e < Yc;
}
function cn(t) {
  return typeof t.source == "string" && $c.includes(t.source) ? t.source : void 0;
}
function xs(t) {
  return [...new Set(te(t).map((n) => n.targetPageIdentifier))].some((n) => Wa(t, n)) ? "left" : "before_entry";
}
const Hs = 2e4;
function zc(t) {
  const e = t.pathname;
  return typeof e == "string" && e.charAt(0) === "/" && e.length <= Bc ? T(e) : void 0;
}
const dt = /* @__PURE__ */ new Set(), Hn = /* @__PURE__ */ new Set();
function Oe(t) {
  if (t === Ms) return "intent_commit";
  if (t === Ns) return "intent_wallet";
  if (t === di) return "intent_checkout_step";
  if (t === Us) return "intent_cart";
}
function st(t) {
  return Oe(t) !== void 0;
}
let Ji = 0;
function Pn(t, e = Date.now()) {
  t = T(t), W[W.length - 1]?.pathname !== t && (Ji += 1, W.push({ pathname: t, since: e, seq: Ji }), W.length > 8 && W.shift(), Hn.clear());
}
function ln(t) {
  return !t.isTargetingDisabled() && t.isForwardingAllowed() && si(t) && t.isKitReady() && t.isPreselectionEnabled() && Rt(t.accountId);
}
function qc(t, e) {
  const n = e.kind === "cart" ? sn(t) : te(t);
  new Set(n.map((r) => r.targetPageIdentifier)).forEach((r) => Va(t, r, e.kind, e.t));
}
function Ze(t) {
  return t === Ds;
}
function Gs(t) {
  return ln(t) ? t.accountId : void 0;
}
function js(t) {
  const e = Date.now();
  return typeof t == "number" && Number.isFinite(t) && t <= e ? t : e;
}
function Ws(t, e, n) {
  if (!e) return;
  const i = new Set(te(t).map((s) => s.targetPageIdentifier)), r = js(n);
  i.forEach((s) => $a(t, s, e, r));
}
const Xc = 1e3;
function un(t, e, n, i, r = {}, s = !1) {
  const o = `${i}:${n}:${e.kind}${s ? ":wait" : ""}`;
  if (Hn.has(o)) return;
  Hn.add(o);
  const a = cn(e);
  N(t, "skipped", "intent_observed", {
    intent_kind: e.kind,
    intent_route: n,
    ...a ? { intent_source: a } : {},
    has_email: Pt(t, {}),
    has_identity: ee(t.filteredUser),
    ...r
  });
}
function Vs(t) {
  return !t.hosts || t.hosts.includes(window.location.hostname);
}
function Gn(t, e, n, i, r, s = !1) {
  const o = e.accountId, a = xs(o), c = nn(e), l = (E, w = s) => un(e, n, a, r, { logged_in: c, ...E ? { cause: E } : {} }, w), u = n.kind === "cart", d = n.kind === "wallet" && !c && (s || !ee(e.filteredUser));
  if (!u && !c && (s || l(), !d))
    return;
  const f = u ? sn(o) : te(o).filter((E) => E.cartIntent !== !0), g = f.filter(
    (E) => !se(E) || e.supportsPreselectTarget?.() === !0
  );
  if (g.length === 0)
    return l(
      f.length > 0 ? "unsupported_launcher" : "cart_entry_only",
      f.length > 0 ? d : s
    );
  const p = V(o, i)?.targetPageIdentifier, y = (E) => (se(E) ? Et(E) : !E.hosts || E.hosts.includes(window.location.hostname)) || p === E.targetPageIdentifier, m = g.length > 1 ? g.filter(y) : g;
  if (m.length === 0) return l("unlisted_host", d);
  if (m.length !== 1) return l("multiple_entries");
  if (i !== T(window.location.pathname) && !(u && xn(n)))
    return l("path_changed");
  const I = m[0];
  if (!y(I)) return l("unlisted_host", d);
  if (!ee(e.filteredUser))
    return d && !s ? Qc(t, e, n, i, r) : l("no_valid_identity");
  const k = Fs(n.kind), b = `${k}_off_entry`, { collected: P, missingKeys: D } = Re(e, Ks(k), I, !1), _ = pn(e, o, I.targetPageIdentifier, P);
  if (pi(o, I.targetPageIdentifier, _, !u))
    return l("active_preselection");
  if (D.length > 0) return l("missing_attribute");
  if (!Pt(e, P, I.targetPageIdentifier)) return l("no_strict_email");
  mn(
    e,
    o,
    I.targetPageIdentifier,
    P,
    "intent",
    At(b, I),
    k,
    cn(n),
    { route: a, loggedIn: c, requireLogin: !u && !d }
  );
}
function Jc(t, e, n, i, r) {
  const s = (c) => un(t, e, "entry", r, { cause: c }), { collected: o, missingKeys: a } = Re(t, di, n, !1);
  if (!ee(t.filteredUser) && !Kr(t.getOutgoingAttributes(o, n.targetPageIdentifier), t.mappedEmailSha256Key))
    return s("no_valid_identity");
  if (a.length > 0) return s("missing_attribute");
  if (!Pt(t, o, n.targetPageIdentifier)) return s("no_strict_email");
  mn(
    t,
    t.accountId,
    n.targetPageIdentifier,
    o,
    "intent",
    At("intent_checkout_step", n, i),
    "intent_checkout_step",
    cn(e),
    { route: "entry", loggedIn: nn(t), requireLogin: !1 }
  );
}
function Qc(t, e, n, i, r) {
  $s(t);
  const s = () => {
    t.identityWait = void 0;
    const a = e.getCurrentHost();
    ln(a) && Bs(a, o);
  }, o = {
    signal: n,
    clickPathname: i,
    visitKey: r,
    route: W[W.length - 1],
    timer: setTimeout(s, Math.max(0, n.t + Hs - Date.now()))
  };
  t.identityWait = o;
}
function $s(t) {
  t.identityWait && clearTimeout(t.identityWait.timer), t.identityWait = void 0;
}
function Bs(t, e) {
  const n = xs(t.accountId), i = { logged_in: nn(t), cause: "identity_wait_expired" };
  un(t, e.signal, n, e.visitKey, i, !0);
}
function Zc(t, e) {
  const n = t.identityWait;
  if (!n || !ee(e.filteredUser) || ($s(t), !ln(e))) return;
  if (N(e, "identity_arrived", "pending_identity", {
    intent_kind: n.signal.kind,
    ...Zt(n.signal.t)
  }), W[W.length - 1] !== n.route || n.clickPathname !== T(window.location.pathname) || Date.now() - n.signal.t >= Hs) return Bs(e, n);
  Gn(t, e, n.signal, n.clickPathname, n.visitKey, !0);
}
function el(t, e, n) {
  if (!n || !Vc.includes(n.kind) || typeof n.t != "number" || !Number.isFinite(n.t))
    return;
  const i = `${n.kind}:${n.t}${n.adds === !0 ? ":adds" : ""}`;
  if (dt.has(i) || (dt.add(i), dt.size > 4096 && dt.delete(dt.values().next().value), !ln(e)) || n.kind === "cart" && sn(e.accountId).length === 0) return;
  qc(e.accountId, n);
  const r = R(e.filteredUser), s = rt(e.accountId);
  n.kind === "cart" && n.adds === !0 && r !== null && s && (se(s) ? Et(s) : Vs(s)) && Fa(e.accountId, n.t, r);
  const o = [...W].reverse().find((P) => P.since <= n.t), a = zc(n) ?? o?.pathname;
  if (!a) return;
  const c = o && o.pathname === a ? o.since : 0, l = `${a}:${c}`, u = n.kind === "cart", d = n.kind === "commit" || n.kind === "wallet" || u, f = V(e.accountId, a);
  if (!f || (u ? f.cartIntent !== !0 : f.cartIntent === !0)) {
    d && Gn(t, e, n, a, l);
    return;
  }
  const g = window.location.pathname, p = a === T(g);
  if (u && !p && xn(n)) {
    if (se(f) && e.supportsPreselectTarget?.() !== !0) {
      N(e, "skipped", "unsupported_launcher", { intent_kind: n.kind });
      return;
    }
    Gn(t, e, n, a, l);
    return;
  }
  const y = n.kind === "checkout_step" && f.checkoutStepIntent === !0;
  if (y && !p && xn(n)) {
    Jc(e, n, f, a, l);
    return;
  }
  if (!(d || y) || !p) {
    un(e, n, "entry", l);
    return;
  }
  t.intentSource = cn(n);
  const m = Fs(n.kind), I = (P) => (t.latestIntentFire = u ? void 0 : { pathname: T(g), t: n.t, userId: R(e.filteredUser), refire: P }, P), k = t.scheduledDispatch;
  if (k && T(k.pathname) === T(g)) {
    Ke(t), I((P) => _i(t, P, k, "intent_released", m))(e);
    return;
  }
  const b = t.pending.find(
    (P) => T(P.pathname) === T(g)
  );
  if (b) {
    b.intentSeen = m, b.lateRefire = void 0;
    const { event: P, triggeringUserId: D, triggeredAt: _ } = b, E = I(
      (w) => et(t, w, P, g, D, _, m)
    );
    (b.waitingFor === "intent" || b.waitingFor === "identity" && gn(e, f, P, m)) && (t.pending = t.pending.filter((w) => w !== b), E(e));
    return;
  }
  I(
    (P) => et(t, P, Ks(m), g, void 0, n.t)
  )(e);
}
const dn = 4, tl = ["Auto Button Click", "Auto Link Click"], nl = ["is_auto_button_click", "is_auto_link_click"];
function Vt(t) {
  return t.EventDataType === dn && tl.includes(t.EventName ?? "") || nl.some((e) => String(t.EventAttributes?.[e]) === "true");
}
function il(t, e) {
  const n = Vt(e) ? Gs(t) : void 0;
  n && Ws(
    n,
    qo(e.EventAttributes),
    e.Timestamp
  );
}
function rl(t, e, n) {
  const i = Gs(e);
  if (!i) return;
  const r = Xo(n), s = sl(t, e, i, r, n?.t);
  Ws(i, r, n?.t), s && (t.latestIntentFire = void 0, Ys(t, !0, () => s.refire(e)));
}
function Ys(t, e, n) {
  const i = t.lateRefire;
  t.lateRefire = e;
  try {
    n();
  } finally {
    t.lateRefire = i;
  }
}
function sl(t, e, n, i, r) {
  const s = t.latestIntentFire;
  if (!s || !i) return;
  const o = js(r) - s.t, a = T(window.location.pathname);
  if (o < 0 || o > Xc || a !== s.pathname || R(e.filteredUser) !== s.userId) return;
  const l = t.pending.some((u) => T(u.pathname) === a) || t.scheduledDispatch !== void 0 && T(t.scheduledDispatch.pathname) === a ? void 0 : V(n, a);
  if (!(!l || l.cartIntent === !0 || !Dn(n, l.targetPageIdentifier)))
    return ol(e, l, Ba(n, l.targetPageIdentifier), i) ? s : void 0;
}
function ol(t, e, n, i) {
  if (n === i) return !1;
  const r = Object.entries(e.preselectAttributeDefaults ?? {}).some(([a, c]) => {
    if (!As(c)) return !1;
    const l = ci(t, e, a);
    return Wt(c, n, l) !== Wt(c, i, l);
  }), s = e.targetPageIdentifierAttribute === void 0 ? e.alternateTargetPageIdentifiers : void 0, o = (a) => (s ? ys(s, a) : void 0) ?? e.targetPageIdentifier;
  return r || o(n) !== o(i);
}
function xe(t, e) {
  return e.EventDataType === dn && h(e.EventName) && !Vt(e) && (t.triggerEventNames ?? []).includes(e.EventName);
}
const zs = "rokt.preselecttrigger", $t = "preselectFormEmail", jn = "preselectSessionEmail", Wn = "preselectBoundUser", Vn = "preselectEntry";
function At(t, e, n) {
  const i = (n !== void 0 ? ls(e, n) : void 0) ?? e.pathname;
  return `${t}|${i}`;
}
function al(t, e) {
  if (!t)
    return;
  const n = te(t), i = V(t, e), r = i?.intentLabels?.commit, s = [...new Set(n.flatMap((a) => a.intentSelectors?.commit ?? []))], o = [...new Set(n.flatMap((a) => a.intentSelectors?.checkoutStep ?? []))];
  if (!(s.length === 0 && o.length === 0 && !r))
    return {
      ...s.length > 0 ? { commit: s } : {},
      ...o.length > 0 ? { checkout_step: o } : {},
      ...r ? { commit_labels: r } : {},
      ...r && i?.checkoutStepIntent === !0 ? { step_beats_commit_labels: !0 } : {}
    };
}
function cl(t, e, n = window.location.pathname) {
  if (t.pending.some((r) => r.pathname === n && !Ze(r.event)))
    return;
  const i = t.scheduledDispatch;
  i && i.pathname === n && !Ze(i.event) || et(t, e, Ds, n);
}
function ll(t, e) {
  return !t || !h(e) ? !1 : te(t).some((n) => (n.triggerEventNames ?? []).includes(e));
}
function yt(t) {
  return !Ze(t) && !st(t) && t.EventDataType !== dn;
}
function ul(t, e) {
  const n = t.scheduledDispatch;
  return n && n.pathname === e && yt(n.event) ? !0 : t.pending.some((i) => i.pathname === e && yt(i.event));
}
function fi(t, e, n, i) {
  const r = n?.alternateTargetPageIdentifiers ? Qe(n, i) : void 0;
  return Pa(
    t,
    r !== void 0 && r !== n?.targetPageIdentifier ? `${e}@${r}` : e
  );
}
function dl(t, e, n, i) {
  if (!t.isKitReady() || !t.isPreselectionEnabled() || !gn(t, n, e))
    return "waits";
  if (se(n) && t.supportsPreselectTarget?.() !== !0)
    return "skipped";
  const { collected: r, missingKeys: s } = Re(t, e, n);
  if (s.length > 0)
    return "waits";
  const o = t.accountId || "", a = Xe(
    fi(o, T(i), n, r)
  );
  if (!a)
    return "now";
  const c = pn(t, o, n.targetPageIdentifier, r);
  return a.byEvent || hi(a.attributesDigest, c) ? "skipped" : "now";
}
function fl(t, e, n) {
  t.pending = t.pending.filter((r) => r.pathname !== n);
  const i = e.accountId ? Jt(e.accountId) : null;
  e.accountId && i && i.pathname === n && pe(e.accountId);
}
function gl(t, e, n, i = window.location.pathname) {
  const r = V(e.accountId, i);
  if (!r || !xe(r, n))
    return;
  const s = dl(e, n, r, i);
  if (s === "now")
    fl(t, e, i);
  else if (ul(t, i) || s === "skipped" && t.scheduledDispatch?.pathname === i)
    return;
  et(t, e, n, i);
}
function hl(t, e) {
  if (!t)
    return !1;
  const n = e.toLowerCase();
  return te(t).some(
    (i) => i.attributeKeys.includes(e) || i.targetPageIdentifierAttribute !== void 0 && i.targetPageIdentifierAttribute.toLowerCase() === n
  );
}
function pl() {
  return { pending: [] };
}
function Ke(t) {
  if (t.dispatchTimer === void 0)
    return;
  const e = t.scheduledDispatch;
  return clearTimeout(t.dispatchTimer), t.dispatchTimer = void 0, t.scheduledDispatch = void 0, e;
}
function qs(t, e) {
  return t === void 0 ? e : e === void 0 ? t : Math.min(t, e);
}
function qe(t) {
  return Ze(t) ? 0 : st(t) || t.EventDataType === dn ? 2 : 1;
}
function Xs(t, e) {
  const n = V(t.accountId, e.pathname);
  return !!n && Re(t, e.event, n).missingKeys.length > 0;
}
function Js(t, e, n, i) {
  const r = t.pending.find((s) => s.pathname === i);
  return !!r && qe(n) < qe(r.event) && !(yt(n) && Xs(e, r));
}
function ml(t, e, n) {
  const i = t.scheduledDispatch;
  if (i?.pathname === n.pathname && (n.triggeringUserId === void 0 || n.triggeringUserId === i.heldForUserId) && (qe(n.event) <= qe(i.event) || yt(i.event) && Xs(e, n))) {
    i.triggeredAt = Math.min(i.triggeredAt, n.triggeredAt ?? i.triggeredAt), i.intentSeen ?? (i.intentSeen = n.intentSeen ?? Oe(n.event));
    return;
  }
  const r = t.pending.findIndex((o) => o.pathname === n.pathname), s = t.pending[r];
  if (!s || qe(n.event) > qe(s.event)) {
    ve(t, e, n);
    return;
  }
  t.pending[r] = {
    ...s,
    triggeredAt: qs(s.triggeredAt, n.triggeredAt),
    intentSeen: s.intentSeen ?? n.intentSeen ?? Oe(n.event)
  };
}
function ve(t, e, n) {
  const i = t.pending.findIndex((r) => r.pathname === n.pathname);
  if (i >= 0) {
    if (Js(t, e, n.event, n.pathname))
      return;
    const r = t.pending[i];
    t.pending[i] = {
      ...n,
      triggeredAt: qs(r.triggeredAt, n.triggeredAt),
      intentSeen: n.intentSeen ?? r.intentSeen ?? Oe(r.event),
      ...t.lateRefire || r.lateRefire ? { lateRefire: !0 } : {}
    };
    return;
  }
  t.pending.push(t.lateRefire ? { ...n, lateRefire: !0 } : n);
}
function Ie(t) {
  const e = t.attributeKeys;
  return e.find((n) => n.toLowerCase() === "email") ?? (t.readEmailInput === !0 ? e.find((n) => n.toLowerCase() === ss) : void 0);
}
function fn(t) {
  return t.toLowerCase() === ss;
}
function vt(t) {
  const e = R(t.filteredUser);
  return e === null ? null : `${e}:${nn(t)}`;
}
function _l(t) {
  rc(vt(t), t.formEmailOwner);
}
function gi(t, e, n = {}, i = () => !0, r = !0) {
  const s = e.toLowerCase(), o = new Set(
    [e, ...Ut, t.mappedEmailSha256Key].filter((u) => h(u) && u !== "").flatMap((u) => [u.toLowerCase(), u.toLowerCase() + qt])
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
    (u) => Object.keys(u).some((d) => {
      const f = d.toLowerCase(), g = O(u, d);
      return o.has(f) && !L(g) && (f !== s || i(g));
    })
  );
}
function Qs(t) {
  return (e) => !h(e) || !is(e) && (t === void 0 || e.trim().toLowerCase() !== t.toLowerCase());
}
function Pt(t, e, n) {
  return Fr(t.getOutgoingAttributes(e, n), t.mappedEmailSha256Key);
}
function Ge(t, e, n, i = {}, r) {
  return e.readEmailInput !== !0 ? "read_disabled" : us(e, window.location.pathname) ? !t.isForwardingAllowed() || !t.isPreselectionPrivacyAllowed() || t.isTargetingDisabled() ? (os(t.formEmailOwner), "privacy_blocked") : t.isEmailIdentityFiltered() ? "email_filtered" : gi(t, n, i, r) ? "partner_email" : void 0 : "off_route";
}
function yl(t, e, n, i) {
  const r = Ge(t, e, n, i.EventAttributes ?? {});
  if (r) return r;
  const { emails: s, ambiguous: o, unfilled: a } = rs(!0, R(t.filteredUser));
  return s.size > 1 || o ? "multiple_emails" : s.size === 1 && fn(n) ? "unhashed" : a ?? "no_field";
}
function vl(t, e) {
  if (e.isKitReady() && !e.isPreselectionEnabled()) return !1;
  const n = window.location.pathname, i = V(e.accountId, n), r = i && Ie(i);
  if (!r) return !1;
  const s = Bt(t, n);
  return s.length > 0 ? s.every(
    (o) => !Ge(e, i, r, o.event.EventAttributes ?? {})
  ) : !Ge(e, i, r, {});
}
function Il(t, e, n) {
  const i = window.location.pathname, r = V(e.accountId, i), s = r && Ie(r);
  return !!s && Bt(t, i).length > 0 && Bt(t, i).every(
    (o) => !Ge(e, r, s, o.event.EventAttributes ?? {})
  ) && n.isTrusted === !0 && ns(n.target);
}
function Bt(t, e) {
  return [...t.scheduledDispatch?.pathname === e ? [t.scheduledDispatch] : [], ...t.pending.filter((i) => i.pathname === e)];
}
function Zs(t, e, n, i) {
  const r = Ie(e);
  if (!r) return;
  const s = fn(r), o = O(n, r), a = !L(o), c = i.EventAttributes ?? {};
  if (
    // A partner's hash never looks like an email, so it would read as malformed: it is never replaced.
    a && (s || !(h(o) && is(o))) || Ge(t, e, r, c, a ? Qs() : void 0)
  )
    return;
  const l = ni(R(t.filteredUser)), u = l && s ? ii(l, vt(t), t.formEmailOwner) : l;
  if (u)
    return n[r] = u, { key: r, replaced: a };
}
function El(t, e, n, i) {
  const r = window.location.pathname, s = V(e.accountId, r), o = s && Ie(s), a = e.hashSha256, c = vt(e), l = (f) => {
    if (f.isKitReady() && !f.isPreselectionEnabled()) return !1;
    const g = Bt(t, r), p = (y) => Ge(f, s, o, y);
    return g.length === 0 ? !p() : g.every((y) => !p(y.event.EventAttributes ?? {}));
  };
  if (!o || !fn(o) || !a || n.isTrusted !== !0 || !l(e) || !ns(n.target))
    return !1;
  const u = ni(R(e.filteredUser));
  return !!u && sc(u, c, a, { keep: () => {
    const f = e.getCurrentHost();
    return vt(f) === c && l(f);
  }, onHashed: i }, e.formEmailOwner);
}
function Al(t, e, n, i) {
  if (!fn(e)) return !0;
  const r = V(t.accountId, window.location.pathname);
  if (!r || r !== i || Ge(t, r, e)) return !1;
  const s = ni(R(t.filteredUser));
  return !!s && ii(s, vt(t), t.formEmailOwner) === n;
}
function Pl(t, e, n) {
  const { collected: i } = Re(t, e, n, !1);
  return Kr(
    t.getOutgoingAttributes(i, n.targetPageIdentifier),
    t.mappedEmailSha256Key
  );
}
function gn(t, e, n, i) {
  const r = Ie(e);
  return ee(t.filteredUser) || e.readEmailInput === !0 && !!r && hn(t, e, {}).includes(r) || !!n && (i !== void 0 || st(n)) && Pl(t, n, e);
}
function eo(t, e) {
  const n = _t(t.filteredUser), i = t.getCurrentUser(), r = _t(i), s = R(t.filteredUser), o = R(i), a = [...e.identityKeys ?? [], ...Ut];
  t.mappedEmailSha256Key && a.push(t.mappedEmailSha256Key);
  const c = new Set(a.map((f) => f.toLowerCase())), l = i?.getAllUserAttributes?.() ?? {}, u = [t.userAttributes, l].some(
    (f) => Object.entries(f).some(
      ([g, p]) => c.has(g.toLowerCase()) && h(p) && p.length > 0
    )
  );
  let d = "no_identities";
  return t.filteredUser ? o !== null && s !== o ? d = "mpid_mismatch" : r.length > 0 && (d = "kit_user_lacks_identities") : d = "no_filtered_user", {
    identity_reason: d,
    kit_identity_types: Ht(n),
    current_identity_types: Ht(r),
    mpid_match: o === null ? "unknown" : s === o,
    identity_attribute_present: u
  };
}
function to(t) {
  return L(t) || ms(t);
}
function hn(t, e, n) {
  const i = vs(t) ? e.widenedOptionalAttributeKeys ?? [] : [], r = new Set(
    [...e.optionalAttributeKeys ?? [], ...i].map((c) => c.toLowerCase())
  ), s = on(t, e, n), o = e.attributeKeys.filter(
    (c) => !r.has(c.toLowerCase()) && L(O(n, c)) && O(s, c) === void 0
  ), a = e.targetPageIdentifierAttribute;
  return a !== void 0 && to(He(n, a)) && He(s, a) === void 0 && !o.some((c) => c.toLowerCase() === a.toLowerCase()) && o.push(a), o;
}
function Re(t, e, n, i = !0) {
  const r = yo(
    t.filteredUser?.getAllUserAttributes?.() || {},
    t.perCallMappedNames
  ), s = new Set(n.identityKeys ?? []);
  let o;
  const a = {};
  for (const d of n.attributeKeys) {
    const f = t.getEventAttributeValue(e, d), g = O(t.userAttributes, d);
    let p = !L(f) || bs(t, n, d) ? f : L(g) ? O(r, d) : g;
    if (L(p) && s.has(d)) {
      o || (o = t.getUserIdentities());
      const y = O(o, d);
      p = h(y) && y !== "" ? y : void 0;
    }
    L(p) || (a[d] = p);
  }
  const c = n.targetPageIdentifierAttribute;
  if (c !== void 0) {
    const d = [e.EventAttributes ?? {}, t.userAttributes, r].map((f) => He(f, c)).find((f) => !to(f));
    if (d !== void 0) {
      const f = c.toLowerCase(), g = Object.keys(a).filter((p) => p.toLowerCase() === f);
      for (const p of g.length > 0 ? g : [c])
        a[p] = d;
    }
  }
  const l = e.EventAttributes ?? {};
  for (const d of Object.keys(n.preselectAttributeDefaults ?? {})) {
    if (!L(t.getEventAttributeValue(e, d)))
      continue;
    const f = Object.keys(l).find(
      (g) => g.toLowerCase() === d.toLowerCase() && !L(l[g])
    );
    f !== void 0 && (a[f] = l[f]);
  }
  const u = i ? Zs(t, n, a, e) : void 0;
  return {
    collected: a,
    missingKeys: no(t, n, a),
    formEmail: u
  };
}
function no(t, e, n) {
  const i = { ...n };
  return $n(e, i, t.getLocalSessionAttributes()), hn(t, e, i);
}
function bl(t, e, n, i) {
  return e ? hn(t, e, n).includes(i) : L(O(n, i));
}
function wl(t, e, n) {
  const i = e.readEmailInput === !0 ? Ie(e) : void 0;
  return i && hn(t, e, n).includes(i) && !L(He(t.getLocalSessionAttributes(), i)) ? i : void 0;
}
function $n(t, e, n, i = !1) {
  const r = t?.readEmailInput === !0 ? Ie(t) : void 0;
  if (!r || !i && !L(O(e, r))) return;
  const s = He(n, r);
  L(s) || (e[r] = s);
}
const io = /* @__PURE__ */ new WeakMap();
function bn(t) {
  return io.get(t);
}
const ro = /* @__PURE__ */ new WeakMap();
function Cl(t) {
  return ro.get(t);
}
function Sl(t, e, n) {
  n && io.set(e, n);
  const i = (s) => {
    n?.();
    const o = e[$t] ? "redacted" : s instanceof Error ? s.message : String(s);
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
const Qi = /* @__PURE__ */ new Map(), Zi = /* @__PURE__ */ new Map();
function er(t, e, n) {
  const i = t.get(e), r = { previous: n, earlier: i };
  return i && (i.later = r), t.set(e, r), r;
}
function tr(t, e, n, i) {
  const { earlier: r, later: s } = n;
  if (s) {
    s.previous = n.previous, s.earlier = r, r && (r.later = s);
    return;
  }
  i(n.previous), r && (r.later = void 0), t.get(e) === n && (r ? t.set(e, r) : t.delete(e));
}
function pn(t, e, n, i) {
  try {
    const r = gt(e, n), s = r ? on(t, r, i) : void 0, o = Kn(i, s), a = t.getOutgoingAttributes(i, n), c = Object.keys(a).sort().filter((_) => ye(_, t.mappedEmailSha256Key) && !L(O(a, _))), l = (_) => Ro(_, t.mappedEmailSha256Key), u = [...new Set(c.filter(l).map((_) => _.toLowerCase()))].sort().map((_) => [_, !0]), d = [
      ...c.filter((_) => !l(_)).map((_) => [_, O(a, _)]),
      ...u
    ], f = Object.keys(r?.preselectAttributeDefaults ?? {}), g = (_) => f.some((E) => E.toLowerCase() === _.toLowerCase()), p = {};
    for (const [_, E] of Object.entries(o))
      g(_) || (p[_] = l(_) ? !L(E) : E);
    for (const _ of f) {
      const E = Object.keys(a).filter((w) => w.toLowerCase() === _.toLowerCase() && !L(a[w])).sort().map((w) => [w, a[w]]);
      E.length > 0 && (p[_] = l(_) ? !0 : E);
    }
    const y = JSON.stringify(p), m = [.../* @__PURE__ */ new Set([...r?.attributeKeys ?? [], ...Object.keys(o)])].filter((_) => !g(_) && !l(_)).sort().filter((_) => {
      const E = O(a, _);
      return E !== void 0 && E !== O(o, _);
    }).map((_) => [_, O(a, _)]), I = d.length > 0 ? `${y}|${JSON.stringify(d)}` : y, k = m.length > 0 ? `${I}>${JSON.stringify(m)}` : I, b = r?.alternateTargetPageIdentifiers ? Qe(r, i) : void 0, P = b !== void 0 && b !== n ? `${k}@${b}` : k, D = Ss(t.getPreselectFills(i, n) ?? s, a);
    return D ? { digest: re(`${P}#${D}`), unmarkedDigest: re(P) } : { digest: re(P) };
  } catch {
    return {};
  }
}
function hi(t, e) {
  return t !== void 0 && e.digest !== void 0 && (t === e.digest || t === e.unmarkedDigest);
}
function pi(t, e, n, i) {
  return Dn(t, e, n.digest, i) || n.unmarkedDigest !== void 0 && Dn(t, e, n.unmarkedDigest, i);
}
function so(t, e, n, i, r, s, o, a = !1, c, l = a, u, d, f, g = !1, p) {
  if (!Fe(t))
    return !1;
  const y = c ? { intent_kind: c.replace("intent_", "") } : {}, m = gt(e, i);
  if (m && !Et(m))
    return !1;
  if (m && se(m) && t.supportsPreselectTarget?.() !== !0)
    return N(t, "skipped", "unsupported_launcher", y), !1;
  const I = m?.targetPageIdentifierAttribute !== void 0, k = m && (I || m.alternateTargetPageIdentifiers) ? Qe(m, t.filterAttributes(r)) : i;
  if (k === void 0) {
    const ce = m !== void 0 && Qe(m, r) !== void 0;
    return N(t, "missed", "no_target_page_identifier", {
      ...y,
      ...ce ? { cause: "filtered" } : {}
    }), !1;
  }
  const b = m ? on(t, m, r) : {}, P = t.getOutgoingAttributes(r, i), D = m ? bc(m, P) : void 0;
  if (D)
    return N(t, "skipped", `skip_value:${D}`, y), !1;
  const _ = fi(e, n, m, r), E = pn(t, e, i, r), w = E.digest;
  if (c && pi(e, i, E, c !== "intent_cart"))
    return N(t, "skipped", "active_preselection", y), !0;
  if (a && Xe(_)?.byEvent)
    return N(t, "skipped", "active_preselection"), !1;
  const M = w !== void 0 ? Xe(_) : null;
  if (w !== void 0) {
    if (hi(M?.attributesDigest, E))
      return N(t, "skipped", "active_preselection", y), !0;
    ba(
      _,
      w,
      l || !!c && Xe(_)?.byEvent === !0
    );
  }
  const x = Object.keys(b).filter((ce) => O(P, ce) === b[ce]);
  N(t, "fired", g ? "intent_refire" : s, {
    identity_types: Ht(_t(t.filteredUser)),
    ...u ? { email_source: "input" } : {},
    ...u?.replaced ? { email_replaced: !0 } : {},
    ...c ? {
      ...y,
      intent_route: f ? f.route : "entry",
      ...d ? { intent_source: d } : {},
      ...f ? { logged_in: f.loggedIn } : {}
    } : {},
    ...li(t),
    ...x.length > 0 ? { defaulted_keys: x.join(",") } : {}
  });
  const $ = `${e}:${i}`, Y = er(
    Qi,
    $,
    Ga(
      e,
      i,
      w,
      c === "intent_cart",
      m ? ai(m) ?? null : void 0
    )
  ), H = w !== void 0 ? er(Zi, _, M) : void 0;
  let S = !1;
  const K = () => {
    S || (S = !0, H && tr(
      Zi,
      _,
      H,
      (ce) => wa(_, ce, w)
    ), tr(
      Qi,
      $,
      Y,
      (ce) => ja(e, i, ce, w)
    ));
  }, z = m ? wl(t, m, r) : void 0, de = {
    attributes: { ...r, [zs]: o },
    preselect: !0,
    identifier: k,
    // The entry that fired travels with the call, so its defaults and cache keys never come from another entry whose
    // target value the call's identifier also matches.
    ...k !== i ? { [Vn]: i } : {},
    omitUrl: !0,
    ...u ? {
      [$t]: {
        key: u.key,
        mpid: R(t.filteredUser),
        ...u.replaced ? { replaced: !0 } : {}
      }
    } : {},
    ...f ? {
      [Wn]: {
        mpid: R(t.filteredUser),
        requireLogin: f.requireLogin,
        ...typeof t.getIdentityCallCount == "function" ? { identityCallCount: t.getIdentityCallCount() } : {}
      }
    } : {},
    ...z ? { [jn]: z } : {}
  };
  return z && p && ro.set(de, p), Sl(t, de, K), !0;
}
function mn(t, e, n, i, r, s, o, a, c) {
  return so(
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
function Ll(t, e) {
  if (!e.accountId || !e.isKitReady())
    return;
  const n = Jt(e.accountId);
  if (!n)
    return;
  if (t.pending.some((o) => o.pathname === n.pathname)) {
    pe(e.accountId);
    return;
  }
  if (!e.isPreselectionEnabled()) {
    pe(e.accountId);
    return;
  }
  if (!ee(e.filteredUser) || (pe(e.accountId), R(e.filteredUser) !== n.mpid))
    return;
  const i = V(e.accountId, n.pathname);
  if (!i || i.targetPageIdentifier !== n.identifier)
    return;
  if (!n.byEvent && rn(e)) {
    N(e, "missed", "recovery_awaits_intent");
    return;
  }
  const r = Cr(n.attributes), s = no(e, i, r);
  if (s.length > 0) {
    for (const o of s)
      N(e, "missed", `missing_persisted_attribute:${o}`, li(e));
    return;
  }
  mn(
    e,
    e.accountId,
    n.identifier,
    r,
    "recovered",
    At("recovered", i, n.pathname)
  );
}
function oo(t, e, n) {
  if (e.waitingFor !== "intent" || e.intentSeen)
    return !1;
  const i = V(t.accountId, e.pathname);
  return !!i && i === V(t.accountId, n);
}
function Bn(t, e) {
  ri(t) && N(t, "missed", "left_trigger_path", {
    waiting_for: e.waitingFor,
    has_identity: ee(t.filteredUser),
    ...Zt(e.triggeredAt)
  });
}
function et(t, e, n, i = window.location.pathname, r, s = Date.now(), o) {
  const a = t.pending.filter((u) => u.pathname !== i);
  if (a.length > 0) {
    const u = e.accountId ? Jt(e.accountId) : null;
    e.accountId && u && a.some((d) => d.pathname === u.pathname) && pe(e.accountId), a.forEach((d) => {
      oo(e, d, i) ? t.intentWaitMovedWithin = V(e.accountId, i) : Bn(e, d);
    }), t.pending = t.pending.filter((d) => d.pathname === i);
  }
  const c = Ke(t), l = c !== void 0 && c.pathname === i && Ze(c.event);
  if (c && !l) {
    const u = V(e.accountId, c.pathname);
    T(c.pathname) !== T(i) && u?.releaseHoldOnRouteChange ? (_i(t, e, c, "hold_released_on_route_change"), t.pending = t.pending.filter((d) => d.pathname === c.pathname ? (Bn(e, d), !1) : !0)) : nr(e, c, i);
  }
  Ol(t, e, n, i, r, s, l, o), l && t.scheduledDispatch === void 0 && nr(e, c, i);
}
function nr(t, e, n) {
  N(t, "missed", "hold_cancelled", {
    held_ms: Date.now() - e.heldAt,
    same_path: e.pathname === n
  });
}
function Ol(t, e, n, i, r, s, o, a) {
  const c = t.pending.find((d) => T(d.pathname) === T(i));
  a ?? (a = Oe(n) ?? c?.intentSeen ?? Oe(c?.event));
  const l = { event: n, pathname: i, triggeringUserId: r, triggeredAt: s, intentSeen: a };
  if (e.isTargetingDisabled() || !e.isPreselectionPrivacyAllowed())
    return;
  const u = V(e.accountId, i);
  if (!u) {
    Dl(e, i);
    return;
  }
  if (u.alternateTargetPageIdentifiers && !Oe(n) && !xe(u, n) && vc(u), !(r !== void 0 && R(e.filteredUser) !== r)) {
    if (!a && !xe(u, n) && rn(e))
      return Tl(t, e, l, u, c);
    if (!e.isKitReady())
      return kl(t, e, l, u);
    if (e.isPreselectionEnabled()) {
      if (mi(e, u, n), !gn(e, u, n, a)) {
        N(e, "missed", "no_valid_identity", eo(e, u)), ve(t, e, { ...l, waitingFor: "identity" });
        return;
      }
      if (u.dispatchDelayMs !== void 0 && !xe(u, n) && !st(n) && !a)
        return Rl(t, e, l, u.dispatchDelayMs, o);
      ao(
        t,
        e,
        n,
        i,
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
function Tl(t, e, n, i, r) {
  const s = t.intentWaitMovedWithin === i;
  t.intentWaitMovedWithin = void 0;
  const o = s || r?.waitingFor === "intent" && r.awaitingIntentLogged === !0, a = e.isKitReady() && e.isPreselectionEnabled();
  ve(t, e, {
    ...n,
    // Bound to an identified shopper, as a timer hold is, so another user's click never sends
    // this page view's attributes. A guest stays unbound so signing in at checkout still fires.
    triggeringUserId: n.triggeringUserId ?? (ee(e.filteredUser) ? R(e.filteredUser) : void 0),
    waitingFor: "intent",
    awaitingIntentLogged: o || a
  }), !o && a && N(e, "held", "awaiting_intent"), a && mi(e, i, n.event);
}
function kl(t, e, n, i) {
  const { event: r, pathname: s, intentSeen: o } = n;
  if (Js(t, e, r, s))
    return;
  const a = [], c = R(e.filteredUser);
  if (e.accountId && c && ee(e.filteredUser)) {
    const { collected: l, missingKeys: u, formEmail: d } = Re(e, r, i);
    if (u.length === 0 && !d) {
      const f = Cr(l);
      (xe(i, r) || !!o ? Vi(
        e.accountId,
        s,
        i.targetPageIdentifier,
        f,
        c,
        !0
      ) : Vi(e.accountId, s, i.targetPageIdentifier, f, c)) || a.push(Kt("queued", "persist_failed"));
    } else if (i.targetPageIdentifierAttribute !== void 0 && u.some((f) => f.toLowerCase() === i.targetPageIdentifierAttribute.toLowerCase())) {
      const f = Jt(e.accountId);
      f && T(f.pathname) === T(s) && pe(e.accountId);
    }
  }
  ve(t, e, { ...n, storedDiagnostics: a, waitingFor: "launcher" });
}
function Rl(t, e, n, i, r) {
  const { event: s, pathname: o, triggeredAt: a } = n, c = R(e.filteredUser), l = Math.min(i, Math.max(0, a + i - Date.now())), u = { event: s, pathname: o, heldAt: Date.now(), heldForUserId: c, triggeredAt: a };
  t.scheduledDispatch = u, r || N(e, "held", "dispatch_delay", { delay_ms: l }), t.dispatchTimer = setTimeout(() => {
    t.dispatchTimer = void 0, t.scheduledDispatch = void 0, _i(t, e, u);
  }, l);
}
function mi(t, e, n) {
  if (!t.accountId) return;
  const i = Ie(e), r = e.readEmailInput === !0 && !!i && (gi(t, i, n.EventAttributes ?? {}) || Zs(t, e, {}, n) !== void 0);
  Na(
    t.accountId,
    e.targetPageIdentifier,
    ee(t.filteredUser) || r
  );
}
function Dl(t, e) {
  const n = t.accountId;
  !n || t.isKitReady() && !t.isPreselectionEnabled() || te(n).forEach((i) => {
    cs(i).some((r) => cc(r, e)) && Ha(n, i.targetPageIdentifier);
  });
}
function _i(t, e, n, i, r) {
  Ml(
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
function Ml(t, e, n, i, r, s, o, a) {
  const c = V(e.accountId, i);
  if (!c || e.isTargetingDisabled() || !e.isPreselectionPrivacyAllowed())
    return;
  const l = { event: n, pathname: i, triggeringUserId: r, triggeredAt: s, intentSeen: a };
  if (!a && !xe(c, n) && !st(n) && rn(e)) {
    const u = e.isKitReady() && e.isPreselectionEnabled();
    ve(t, e, { ...l, waitingFor: "intent", awaitingIntentLogged: u }), u && N(e, "held", "awaiting_intent");
    return;
  }
  if (!e.isKitReady()) {
    ve(t, e, { ...l, waitingFor: "launcher" });
    return;
  }
  if (e.isPreselectionEnabled()) {
    if (!gn(e, c, n, a)) {
      N(e, "missed", "no_valid_identity", eo(e, c)), ve(t, e, { ...l, waitingFor: "identity" });
      return;
    }
    R(e.filteredUser) === r && ao(t, e, n, i, c, r, s, o, a);
  }
}
function ao(t, e, n, i, r, s, o, a, c, l) {
  if (!e.isPreselectionPrivacyAllowed()) return;
  const { collected: u, missingKeys: d, formEmail: f } = Re(e, n, r), g = { event: n, pathname: i, triggeringUserId: s, triggeredAt: o, intentSeen: c }, p = t.lastResolvedPageView, y = W[W.length - 1], m = T(i);
  if (st(n) && p && p.accountId === e.accountId && p.pathname === m && p.route === y && p.userId === R(e.filteredUser) && p.identifier === r.targetPageIdentifier && p.attributeKeys.some(
    (_) => r.attributeKeys.includes(_) && L(O(u, _))
  ))
    return;
  if (d.length > 0) {
    const _ = _t(e.filteredUser), E = Ie(r);
    for (const w of d)
      N(e, "missed", `missing_attribute:${w}`, {
        identity_types: Ht(_),
        key_is_identity: _.some((M) => M.toLowerCase() === w.toLowerCase()),
        ...w === E ? { email_reason: yl(e, r, w, n) } : {},
        ...li(e)
      });
    ve(t, e, { ...g, waitingFor: "attribute" });
    return;
  }
  const I = c ?? Oe(n);
  if (I && !Pt(e, u, r.targetPageIdentifier)) {
    t.noEmailLoggedPathname !== m && (t.noEmailLoggedPathname = m, N(e, "missed", "no_strict_email", {
      intent_kind: I.replace("intent_", ""),
      has_identity: ee(e.filteredUser)
    })), ve(t, e, { ...g, intentSeen: I, waitingFor: "attribute" });
    return;
  }
  t.noEmailLoggedPathname = void 0, l && (t.pending = t.pending.filter((_) => _ !== l));
  const k = xe(r, n), b = I ?? (k ? "event" : Ze(n) ? "pathname" : "pageview"), P = s !== void 0 ? s : ee(e.filteredUser) ? R(e.filteredUser) : void 0;
  so(
    e,
    e.accountId || "",
    T(i),
    r.targetPageIdentifier,
    u,
    a ?? (I ? "intent" : k ? "event_trigger" : "fired"),
    At(b, r, i),
    k && !I,
    I,
    k,
    f,
    I ? t.intentSource : void 0,
    void 0,
    t.lateRefire === !0,
    () => ml(t, e, { ...g, triggeringUserId: P, waitingFor: "attribute" })
  ) && (yt(n) || k) && (t.lastResolvedPageView = {
    accountId: e.accountId,
    pathname: m,
    route: y,
    userId: R(e.filteredUser),
    identifier: r.targetPageIdentifier,
    attributeKeys: Object.keys(u)
  });
}
function ir(t, e, n = window.location.pathname) {
  t.cartPageViewPathname = T(n), co(t, e, n);
}
function co(t, e, n) {
  const i = rt(e.accountId);
  if (!i || !Et(i) || t.cartPageViewPathname !== T(n) || !Vs(i) || // The cart entry's own route waits for its add-to-cart click, and another entry's route is a checkout step the
  // shopper reaches after the cart, where a call made for the cart page is rarely used.
  V(e.accountId, n) !== void 0 || !Fe(e)) {
    t.cartPageViewPathname = void 0;
    return;
  }
  if (!e.isKitReady()) return;
  if (!e.isPreselectionEnabled()) {
    t.cartPageViewPathname = void 0;
    return;
  }
  const r = e.accountId;
  if (Ja(r, i.targetPageIdentifier, re(ks(n)))) {
    t.cartPageViewPathname = void 0;
    return;
  }
  const s = Ts(e, i.cartUserAttribute);
  if (!(Os(s) || Ka(r, R(e.filteredUser))) || !ee(e.filteredUser)) return;
  const a = Rs(s);
  if (a !== void 0 && qa(r, i.targetPageIdentifier, a, R(e.filteredUser)))
    return;
  const { collected: c, missingKeys: l } = Re(e, Wc, i, !1);
  if (l.length > 0 || !Pt(e, c, i.targetPageIdentifier)) return;
  t.cartPageViewPathname = void 0;
  const u = pn(e, r, i.targetPageIdentifier, c), d = Xe(fi(r, i.targetPageIdentifier, i, c));
  pi(r, i.targetPageIdentifier, u) || hi(d?.attributesDigest, u) || mn(
    e,
    r,
    i.targetPageIdentifier,
    c,
    "fired",
    At("pageview_cart", i),
    void 0,
    void 0,
    { requireLogin: !1 }
  );
}
function Nl(t, e, n = window.location.pathname) {
  if (Ll(t, e), Zc(t, e), t.cartPageViewPathname !== void 0 && co(t, e, n), t.pending.length === 0)
    return;
  const i = t.pending;
  t.pending = [], i.forEach((r) => {
    const { event: s, pathname: o, storedDiagnostics: a, triggeringUserId: c, triggeredAt: l, waitingFor: u, intentSeen: d } = r, f = ri(e), g = ee(e.filteredUser), p = Zt(l);
    if (f && u === "identity" && g && N(e, "identity_arrived", "pending_identity", {
      ...p,
      on_trigger_path: o === n
    }), o !== n) {
      oo(e, r, n) ? t.intentWaitMovedWithin = V(e.accountId, n) : Bn(e, { waitingFor: u, triggeredAt: l });
      return;
    }
    if (u === "intent" && !d) {
      const y = V(e.accountId, o);
      if (y && rn(e)) {
        !r.awaitingIntentLogged && e.isKitReady() && e.isPreselectionEnabled() && (N(e, "held", "awaiting_intent"), mi(e, y, s), r.awaitingIntentLogged = !0), t.pending.push(r);
        return;
      }
    }
    f && a?.forEach((y) => e.logPlacementDiagnostic(y)), t.scheduledDispatch?.pathname !== o && Ys(
      t,
      r.lateRefire === !0,
      () => et(t, e, s, o, c, l, d)
    );
  });
}
function Ul() {
  return {
    context: null,
    lifecycle: "idle",
    recreateInFlight: null
  };
}
function Fl(t, e) {
  t.context = {
    accountId: e.accountId,
    launcherOptions: { ...e.launcherOptions },
    legacyRoktExtensions: [...e.legacyRoktExtensions]
  };
}
function Kl(t) {
  t.lifecycle = "attached";
}
function xl(t) {
  t.lifecycle !== "idle" && (t.lifecycle = "terminated");
}
function Hl(t) {
  t.lifecycle = "terminated";
}
function Gl(t) {
  t.context = null, t.lifecycle = "idle", t.recreateInFlight = null;
}
function jl(t, e, n) {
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
const rr = "rokt:intent", sr = "LEAD_CAPTURE_SUBMITTED";
class Wl {
  constructor(e) {
    this.handlers = e, this.config = null, this.dispatchedForPageView = !1;
  }
  configure(e) {
    this.config = e, this.dispatchedForPageView = !1, this.detachListeners(), this.isIdentityCaptureBridgeEnabled(this.config) && (this.leadCaptureSubmittedListener = (n) => {
      const i = this.parseLeadCaptureSubmittedPayload(n);
      i && this.handlers.onLeadCaptureSubmitted(i);
    }, window.addEventListener(sr, this.leadCaptureSubmittedListener)), this.isExitIntentBridgeEnabled(this.config) && (this.exitIntentListener = (n) => this.handleExitIntentEvent(n), window.addEventListener(rr, this.exitIntentListener));
  }
  resetPageViewState() {
    this.dispatchedForPageView = !1;
  }
  dispose() {
    this.detachListeners(), this.config = null, this.dispatchedForPageView = !1;
  }
  detachListeners() {
    this.exitIntentListener && (window.removeEventListener(rr, this.exitIntentListener), this.exitIntentListener = void 0), this.leadCaptureSubmittedListener && (window.removeEventListener(sr, this.leadCaptureSubmittedListener), this.leadCaptureSubmittedListener = void 0);
  }
  isExitIntentBridgeEnabled(e) {
    return !!(e && e.enabled !== !1);
  }
  isIdentityCaptureBridgeEnabled(e) {
    if (!this.isExitIntentBridgeEnabled(e))
      return !1;
    const n = e ? e.identityCapture : void 0;
    return v(n) ? n.enabled === !0 : !1;
  }
  allowCustomUserAttributes(e) {
    const n = e ? e.identityCapture : void 0;
    return v(n) ? n.allowCustomUserAttributes === !0 : !1;
  }
  getAllowedUserAttributeKeys(e) {
    const n = e ? e.identityCapture : void 0;
    if (!v(n))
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
    const r = this.config && v(this.config.attributes) ? this.config.attributes : {};
    this.handlers.onExitIntent(
      n,
      r
    ) || (this.dispatchedForPageView = !1);
  }
  parseLeadCaptureSubmittedPayload(e) {
    if (!(e instanceof CustomEvent) || !v(e.detail))
      return null;
    const n = e.detail;
    if (!v(n.body))
      return null;
    const i = n.body, r = h(i.email) ? i.email : void 0, s = h(i.mobile_number) ? i.mobile_number : void 0, o = {};
    h(r) && r.length > 0 && (o.email = r), h(s) && s.length > 0 && (o.mobile_number = s);
    const a = {}, c = this.allowCustomUserAttributes(this.config), l = this.getAllowedUserAttributeKeys(this.config);
    this.mergeLeadCaptureUserAttributes(
      a,
      v(i.userAttributes) ? i.userAttributes : null,
      c,
      l
    );
    const u = h(i.rclid) ? i.rclid : void 0;
    u && u.length > 0 && (a.rokt_rclid = u);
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
const kt = ["noTargeting", "noFunctional", "doNotShareOrSell"], Vl = { noTargeting: !1, noFunctional: !1, doNotShareOrSell: !1 }, ie = "Rokt", $l = 7, Bl = {
  other: !0,
  customerid: !0,
  facebook: !0,
  twitter: !0,
  google: !0,
  microsoft: !0,
  yahoo: !0,
  email: !0,
  facebookcustomaudienceid: !0,
  other2: !0,
  other3: !0,
  other4: !0,
  other5: !0,
  other6: !0,
  other7: !0,
  other8: !0,
  other9: !0,
  other10: !0,
  mobile_number: !0,
  phone_number_2: !0,
  phone_number_3: !0,
  email_sha256: !0,
  mobile_sha256: !0
};
function or(t) {
  if (!h(t) || t === "")
    return;
  const e = t.toLowerCase(), n = C().IdentityType;
  return n && F(n.getIdentityType) ? n.getIdentityType(e) !== !1 ? e : void 0 : Object.prototype.hasOwnProperty.call(Bl, e) ? e : void 0;
}
const Dt = 181, Yl = "selectPlacements", zl = ["paypalpayerid"], ql = "Auto Button Click", Xl = "Auto Link Click", ar = "rokt_placement", Jl = /^[a-z0-9-]+(\.[a-z0-9-]+)*$/, Ql = 500, Zl = "apps.roktecommerce.com", eu = 0.1, tu = "ThankYouPageJourney", nu = "rokt-launcher", iu = "rokt-thank-you-element", cr = "data-rokt-kit", lr = "userIdentifiedInWorkspace", ur = 3, ru = 2, su = "page_events", ou = "page_view_attributes", au = "mparticle_session_id", dr = "mparticle_device_id", wn = "exit-intent", cu = [
  "3479519924056514560",
  "3484183287406608384",
  "3198447216177237634",
  "3292347205549055462"
], lu = "exit-intent-placement", Cn = "exitIntentOrigin", uu = 500, yi = {
  UNKNOWN_ERROR: "UNKNOWN_ERROR",
  UNHANDLED_EXCEPTION: "UNHANDLED_EXCEPTION",
  IDENTITY_REQUEST: "IDENTITY_REQUEST",
  LOG_DELIVERY_FAILURE: "LOG_DELIVERY_FAILURE"
}, ht = {
  ERROR: "ERROR",
  INFO: "INFO",
  WARNING: "WARNING"
}, du = "apps.rokt-api.com", fu = "/v1/log", gu = "/v1/errors", hu = 10, pu = 200, mu = ["active_time_on_site_ms", "total_time_on_site_ms"];
function C() {
  return window.mParticle;
}
function fr(t, e) {
  const i = [_n(t), "/wsdk/integrations/launcher.js"].join("");
  return !e || e.length === 0 ? i : i + "?extensions=" + e.join(",");
}
function gr(t) {
  return [_n(t), "/rokt-elements/rokt-element-thank-you.js"].join("");
}
function _n(t) {
  const e = t !== void 0 ? t : du;
  return e.includes("://") ? e.replace(/\/+$/, "") : ["https://", e].join("");
}
function lo(t, e, n) {
  if (t)
    return t.startsWith("http://") || t.startsWith("https://") ? t : "https://" + t;
  const r = e?.includes("://") && !/^https?:\/\//i.test(e) ? void 0 : e;
  return _n(r) + n;
}
function hr(t, e, n) {
  const i = document.getElementById(t);
  if (i)
    return i.hasAttribute(cr) ? null : (n?.onLoad && i.addEventListener("load", n.onLoad, { once: !0 }), n?.onError && i.addEventListener("error", n.onError, { once: !0 }), i);
  const r = document.head || document.body, s = document.createElement("script");
  return s.id = t, s.setAttribute(cr, ""), s.type = "text/javascript", s.src = e, s.async = !0, s.crossOrigin = "anonymous", s.fetchPriority = "high", n?.onLoad && (s.onload = n.onLoad), n?.onError && (s.onerror = n.onError), r.appendChild(s), null;
}
function pr(t) {
  try {
    return new URL(t, window.location.href);
  } catch {
    return null;
  }
}
function mr(t) {
  if (!t)
    return "origin=unparseable extensions=";
  const e = (t.searchParams.get("extensions") ?? "").slice(0, pu);
  return `origin=${t.origin} extensions=${e}`;
}
function Ye(t) {
  if (!t)
    return [];
  const e = Sr(t);
  return e === void 0 ? (console.error("Settings string contains invalid JSON"), []) : e;
}
function _r(t) {
  const e = t ? Ye(t) : [], n = [], i = [];
  let r = !1;
  for (let s = 0; s < e.length; s++) {
    const o = e[s].value;
    o === "thank-you-journey" ? (r = !0, i.push(tu)) : n.push(o);
  }
  return {
    roktExtensionsQueryParams: n,
    legacyRoktExtensions: i,
    loadThankYouElement: r
  };
}
async function _u(t, e) {
  const n = [];
  if (e)
    for (const i of t)
      n.push(e.use(i));
  return Promise.all(n);
}
function yr(t) {
  if (!t)
    return {};
  const e = {};
  for (let n = 0; n < t.length; n++) {
    const i = t[n];
    e[i.jsmap] = i.value;
  }
  return e;
}
function vr(t) {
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
function Ir(t, e, n) {
  return C().generateHash([t, e, n].join(""));
}
function yu(t) {
  let i = "mParticle_wsdkv_" + C().getVersion() + "_kitv_" + "3.45.0";
  return t && (i += "_" + t), i;
}
function Er(t) {
  return !!(t && cu.includes(t));
}
function Yn(t) {
  const e = document.createElement("iframe");
  e.style.display = "none", e.setAttribute("sandbox", "allow-scripts allow-same-origin"), e.src = t, e.onload = function() {
    e.onload = null, e.parentNode && e.parentNode.removeChild(e);
  };
  const n = document.body || document.head;
  n && n.appendChild(e);
}
function Ar(t, e) {
  const n = re(window.location.origin);
  if (tt._allowedOriginHashes.indexOf(n) === -1 || Math.random() >= eu)
    return;
  const r = window.__rokt_li_guid__;
  if (!r || t && t.includes("://") && !/^https:\/\//i.test(t))
    return;
  const s = Jn(window.location.href), o = "version=" + encodeURIComponent(e ?? "") + "&launcherInstanceGuid=" + encodeURIComponent(r) + "&pageUrl=" + encodeURIComponent(s), a = t ? _n(t) : "https://apps.rokt.com";
  Yn(a + "/v1/wsdk-init/index.html?" + o), Yn(
    "https://" + Zl + "/v1/wsdk-init/index.html?" + o + "&isControl=true"
  );
}
function vu() {
  return typeof window < "u" && !!window.location?.search?.toLowerCase().includes("mp_enable_logging=true");
}
function Iu() {
  if (typeof window > "u")
    return;
  const t = window.location?.href;
  return t ? Jn(t) : void 0;
}
function Eu() {
  return typeof window < "u" ? window.navigator?.userAgent : void 0;
}
class uo {
  constructor() {
    this._logCount = {};
  }
  incrementAndCheck(e) {
    const i = (this._logCount[e] || 0) + 1;
    return this._logCount[e] = i, i > hu;
  }
}
class pt {
  constructor(e, n, i, r, s) {
    this._reporter = "mp-wsdk";
    const o = e.isLoggingEnabled;
    this._integrationName = n || "", this._launcherInstanceGuid = i, this._accountId = r || null, this._rateLimiter = s || new uo(), this._isEnabled = vu() || o;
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
          code: r || yi.UNKNOWN_ERROR,
          url: Iu(),
          deviceInfo: Eu(),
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
class Pr {
  constructor(e, n, i, r, s) {
    this._transport = new pt(e, n, i, r, s), this._errorUrl = lo(e?.errorUrl, e?.integrationDomain, gu);
  }
  report(e) {
    if (!e) return;
    const n = e.severity || ht.ERROR;
    this._transport.send(this._errorUrl, n, e.message, e.code, e.stackTrace);
  }
}
class br {
  constructor(e, n, i, r, s, o) {
    this._intentObserveLines = 0, this._transport = new pt(e, i, r, s, o), this._placementDiagnosticTransport = new pt(
      e,
      i,
      r,
      s
    ), this._preselectOutcomeTransport = new pt(e, i, r, s), this._loggingUrl = lo(e?.loggingUrl, e?.integrationDomain, fu), this._errorReportingService = n;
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
      ht.INFO,
      n.message,
      n.code,
      void 0,
      (i) => {
        if (this._errorReportingService) {
          const r = typeof i.statusCode == "number";
          this._errorReportingService.report({
            message: "LoggingService: Failed to send log: " + i.message,
            code: yi.LOG_DELIVERY_FAILURE,
            severity: r ? ht.ERROR : ht.WARNING
          });
        }
      }
    );
  }
}
function Au(t, e) {
  const n = Mt(window.location.href), i = t.EventAttributes?.title, r = h(i) ? i : void 0, s = Dr(t.EventAttributes, e) ? r : r || document.title, o = Oo(), a = t.ActiveTimeOnSite;
  return {
    pageUrl: n,
    sourceMessageId: t.SourceMessageId,
    timestamp: t.Timestamp,
    ...s ? { pageTitle: s } : {},
    ...o !== void 0 ? { canonicalUrl: o } : {},
    ...Number.isFinite(a) ? { activeTimeOnSite: a } : {}
  };
}
const B = class B {
  constructor() {
    this.name = ie, this.id = Dt, this.moduleId = Dt, this.isInitialized = !1, this.launcher = null, this.filters = {}, this.userAttributes = {}, this._perCallMappedNames = /* @__PURE__ */ new Set(), this.userIdentifiedInWorkspace = !1, this.testHelpers = null, this.placementEventMappingLookup = {}, this.placementEventAttributeMappingLookup = {}, this.integrationName = null, this.errorReportingService = null, this.loggingService = null, this._thankYouElementOnLoadCallback = null, this._isThankYouElementLoaded = !1, this._workspaceSearchInFlightPromise = null, this._launcherAttachState = Ul(), this._exitIntentConfig = null, this._exitIntentWatcher = new Wl({
      isKitReady: () => this.isKitReady(),
      onExitIntent: (e, n) => this.handleExitIntent(e, n),
      onLeadCaptureSubmitted: (e) => this.applyIdentityCapturePayload(e.identities, e.userAttributes)
    }), this._exitIntentEnabledForAccount = !1, this._pendingInitWarnings = [], this._consentPrivacyWarnings = /* @__PURE__ */ new Set(), this._consentMappings = [], this._effectivePrivacyFlags = null, this._privacyControlLauncher = null, this._privacyControlUnsent = !1, this._isRefreshingConsentPrivacy = !1, this._hasDerivedPrivacyFlags = !1, this._isLauncherCreatedRestricted = !1, this._launcherBeforeCreation = null, this.accountId = null, this._preselectState = pl(), this._identityCallCount = 0, this._initGeneration = 0, this._lastNonModifyCallCount = 0, this._lastIdentifyCallCount = 0, this._lastObservedIdentityCallCount = 0, this._hasCoreIdentityHook = !1, this._lastSeenLoggedIn = !1, this._isModifyIdentityCallInProgress = !1, this._isIdentifyIdentityCallInProgress = !1, this._optOutGeneration = 0, this._logoutGeneration = 0, this._loginClearedGeneration = 0, this._waitCancelers = /* @__PURE__ */ new Set(), this._isOptedOut = !1, this._needsWorkspaceSearch = !1, this._launcherAttachSeq = 0, this._workspaceSearchSeq = 0, this.supportsLinkIntentWithholding = !0;
  }
  // Read by the core SDK on each click, before the click can move the route, so an entry's commit labels apply only on
  // its own pathnames.
  get checkoutIntentSelectors() {
    return al(this.accountId, window.location.pathname);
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
      if (L(s))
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
      i = Jn(window.location.href);
      const r = Hi(), s = Au(e, n);
      r.push(s);
      const o = Math.min(r.length, kr), a = wo(r);
      if (a === 0) {
        const c = Sn() ? "quota" : "ls_unavailable";
        this.loggingService?.log({
          message: `Rokt Kit: Failed to persist page view for ${i} [reason: ${c}]`,
          code: "PAGE_VIEW_CAPTURE_FAILED"
        });
      } else a < o && this.loggingService?.log({
        message: `Rokt Kit: Page view storage reduced from ${o} to ${a} record(s) under quota pressure [reason: quota_eviction]`,
        code: "PAGE_VIEW_QUOTA_EVICTION"
      });
    } catch (r) {
      const s = Sn() ? "exception" : "ls_unavailable", o = r instanceof Error ? r.message : String(r);
      this.loggingService?.log({
        message: `Rokt Kit: Failed to capture page view for ${i}: ${o} [reason: ${s}]`,
        code: "PAGE_VIEW_CAPTURE_FAILED"
      });
    }
  }
  isPreselectionEnabled() {
    return this.launcher?.enablePreselection === !0;
  }
  supportsPreselectTarget() {
    return this.launcher?.supportsPreselectTarget === !0;
  }
  // The entry a target page's own call goes to, matched on the call's own attributes as well as its identifier.
  findCacheConfigEntry(e, n) {
    if (!this.isPreselectionEnabled())
      return;
    const i = jt(this.accountId, e, n);
    if (!(i && se(i) && (!this.supportsPreselectTarget() || !Fe(this.buildPreselectHost()))))
      return i;
  }
  // The entry a speculative call was fired for, by the targetPageIdentifier its fire keys its records under.
  findFiredEntry(e) {
    if (this.isPreselectionEnabled())
      return gt(this.accountId, e);
  }
  // What the speculative call for the entry keyed entryKey fills in over these attributes, the ones it was fired with.
  // An identity the call carries already holds its key, so a default never stands in for it.
  buildPreselectAttributeDefaults(e, n) {
    const i = this.findFiredEntry(e);
    if (!i)
      return;
    const r = on(this.buildPreselectHost(), i, n), s = this.filters || {};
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
      supportsPreselectTarget: () => this.supportsPreselectTarget(),
      getPreselectVariant: () => this.launcher?.preselectVariant,
      getEventAttributeValue: (e, n) => this.getEventAttributeValue(e, n),
      logPlacementDiagnostic: (e) => this.loggingService?.logPlacementDiagnostic(e),
      log: (e) => this.loggingService?.log(e),
      selectPlacements: (e) => this.selectPlacements(e),
      isPreselectionPrivacyAllowed: () => this.isPreselectionPrivacyAllowedNow(),
      getCurrentUser: () => this.getOwningCurrentUser(),
      getIdentityCallCount: () => this._identityCallCount,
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
    const e = C().Rokt;
    return F(e?.hashSha256) ? (n) => e.hashSha256(n) : void 0;
  }
  flushPendingPreselectDispatches() {
    Nl(this._preselectState, this.buildPreselectHost());
  }
  isLauncherReadyToAttach() {
    return !!window.Rokt && F(window.Rokt.createLauncher);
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
    return i && e[i] && (n[B.EMAIL_SHA256_KEY] = e[i]), i && delete n[i], n;
  }
  getOwningLogEvent() {
    const e = this.getOwningInstanceName(), n = this.getOwningInstance();
    if (F(n?.logEvent))
      return n.logEvent.bind(n);
    if (!(e && e !== "default_instance"))
      return F(C()?.logEvent) ? C().logEvent.bind(C()) : void 0;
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
    if (!window.mParticle || !n || !v(e))
      return;
    const i = C().EventType.Other, r = {}, s = Object.keys(e);
    for (let o = 0; o < s.length; o++)
      zl.indexOf(s[o].toLowerCase()) === -1 && (r[s[o]] = e[s[o]]);
    n(Yl, i, r);
  }
  setRoktSessionId(e) {
    if (!(!e || typeof e != "string"))
      try {
        const n = this.getOwningInstance();
        n && F(n.setIntegrationAttribute) && n.setIntegrationAttribute(Dt, {
          roktSessionId: e
        });
      } catch {
      }
  }
  readMpSessionId() {
    const e = this.getOwningInstanceName(), n = this.getOwningInstance(), r = n?._SessionManager ?? n?.sessionManager ?? (!e || e === "default_instance" ? C()?.sessionManager : void 0), s = r?.getSessionId ?? r?.getSession;
    if (F(s))
      return s.call(r) || void 0;
  }
  readMpDeviceId() {
    if (this.isDeviceIdDisabled())
      return;
    const e = this.getOwningInstanceName(), n = this.getOwningInstance();
    if (F(n?.getDeviceId))
      return n.getDeviceId() || void 0;
    if (!(e && e !== "default_instance"))
      return C()?.getDeviceId?.() || void 0;
  }
  // The default instance's store, as on a page's own call: every Rokt kit attaches to mParticle.Rokt, the default
  // instance's manager, which adds core's timers from that store. Keep the keys and the empty check in step with
  // src/roktManager.ts.
  readTimeOnSite() {
    const e = C().getInstance?.()?._Store, n = e?.getTimeOnSite?.(), i = e?.getTotalTimeOnSite?.();
    return {
      ...n ? { active_time_on_site_ms: n } : {},
      ...i ? { total_time_on_site_ms: i } : {}
    };
  }
  attachLauncher(e, n, i = []) {
    Fl(this._launcherAttachState, {
      accountId: e,
      launcherOptions: n || {},
      legacyRoktExtensions: i
    });
    const r = {
      accountId: e,
      ...n || {}
    };
    this.applyPrivacyFlagsToOptions(r, this._effectivePrivacyFlags || Vl), this._isLauncherCreatedRestricted = this._effectivePrivacyFlags !== null, this._launcherBeforeCreation = this.launcher;
    let s;
    this.isPartnerInLocalLauncherTestGroup() ? s = Promise.resolve(window.Rokt.createLocalLauncher(r)) : s = window.Rokt.createLauncher(r);
    const o = ++this._launcherAttachSeq, a = this._initStore, c = this._initManager, l = this._initRoktGen;
    return s.then(async (u) => {
      if (!(o !== this._launcherAttachSeq || !this.isOwningInitCurrent(a, c, l))) {
        try {
          await _u([...i], u);
        } catch (d) {
          if (o !== this._launcherAttachSeq || !this.isOwningInitCurrent(a, c, l))
            return;
          throw d;
        }
        o !== this._launcherAttachSeq || !this.isOwningInitCurrent(a, c, l) || this.initRoktLauncher(u);
      }
    }).catch((u) => {
      if (o !== this._launcherAttachSeq || !this.isOwningInitCurrent(a, c, l))
        return;
      const d = this._launcherAttachState.lifecycle === "attached";
      if (Hl(this._launcherAttachState), !d) {
        const f = u instanceof Error ? u.message : String(u);
        this.loggingService?.log({
          message: `Rokt Kit: Failed to attach Rokt launcher: ${f}`,
          code: "LAUNCHER_ATTACH_FAILED"
        });
      }
      console.error("Error creating Rokt launcher:", u);
    });
  }
  recreateLauncherIfTerminated() {
    return jl(
      this._launcherAttachState,
      this.isLauncherReadyToAttach(),
      (e) => this.attachLauncher(e.accountId, e.launcherOptions, e.legacyRoktExtensions)
    );
  }
  initRoktLauncher(e) {
    window.Rokt && (window.Rokt.currentLauncher = e), this.launcher = e, this.refreshConsentPrivacy(), Kl(this._launcherAttachState);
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
    this.isInitialized = !0, Ar(this.domain, this.integrationName), n?.attachKit(this), this.pushExitIntentExtensionConfig(), this.flushPendingPreselectDispatches();
  }
  // Leaving the hook unset is what keeps History unpatched for workspaces that never
  // preselect. The core SDK reads onCheckoutIntent when it has a signal, so an account without
  // pre-selection entries never hears one.
  armPreselectPathnameTrigger() {
    Pn(window.location.pathname), this.onRouteChange = Rt(this.accountId) ? () => {
      this.refreshConsentPrivacy(), this.evaluatePreselectPathname();
    } : void 0, this.armPreselectEmailInputListener(), this.onCheckoutIntent = Rt(this.accountId) ? (e) => {
      try {
        this.refreshConsentPrivacy(), el(this._preselectState, this.buildPreselectHost(), e);
      } catch {
        return;
      }
    } : void 0, this.onPaymentPick = Rt(this.accountId) ? (e) => {
      try {
        this.refreshConsentPrivacy(), rl(this._preselectState, this.buildPreselectHost(), e);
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
    this.disarmPreselectEmailInputListener(), dc(this.accountId) && (this._preselectEmailInputListener = (e) => {
      if (!this.isOwningInitCurrent(this._initStore, this._initManager, this._initRoktGen)) {
        this.disarmPreselectEmailInputListener();
        return;
      }
      this.refreshConsentPrivacy();
      const n = e.type === "change" && e.isTrusted === !0 ? this.buildPreselectHost() : void 0, i = n?.filteredUser?.getMPID?.();
      if (Nn(
        e,
        n !== void 0 && vl(this._preselectState, n),
        i == null ? null : String(i)
      ), n === void 0) return;
      !El(this._preselectState, n, e, () => {
        this.refreshConsentPrivacy(), this._preselectState.pending.length > 0 && this.flushPendingPreselectDispatches();
      }) && this._preselectState.pending.length > 0 && Il(this._preselectState, n, e) && this.flushPendingPreselectDispatches();
    }, document.addEventListener("input", this._preselectEmailInputListener, !0), document.addEventListener("change", this._preselectEmailInputListener, !0), document.addEventListener("blur", this._preselectEmailInputListener, !0));
  }
  // A core released without the check reads false, so its page views are judged by their marker alone.
  isAutoLogPageViewOn() {
    const e = this.getOwningRoktManager();
    try {
      return F(e?.isAutoLogPageViewEnabled) && e.isAutoLogPageViewEnabled() === !0;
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
      return F(e?.isCheckoutIntentLive) && e.isCheckoutIntentLive() === !0;
    } catch {
      return !1;
    }
  }
  // True when the core SDK gives link clicks no checkout intent because this connection does not receive Auto Link
  // Click events. A core released without the check reads false, and turns intent off entirely in that case.
  isLinkIntentWithheld() {
    const e = this.getOwningRoktManager();
    try {
      return F(e?.areAutoLinkClicksForwarded) && e.areAutoLinkClicksForwarded() === !1;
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
    const e = this.getOwningInstanceName(), n = C()?.getInstance;
    if (F(n))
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
    Eo(
      e,
      n,
      o || s ? () => this.isOwnerStorageStillDisabled(o, s) : void 0
    );
  }
  getOwningCurrentUser() {
    const e = this.getOwningInstanceName(), n = this.getOwningInstance();
    return n?.Identity && F(n.Identity.getCurrentUser) ? n.Identity.getCurrentUser() ?? null : e && e !== "default_instance" ? null : C()?.Identity?.getCurrentUser?.() ?? null;
  }
  getOwningRoktManager() {
    const e = this.getOwningInstanceName(), n = this.getOwningInstance();
    if (n?._RoktManager)
      return n._RoktManager;
    if (!(e && e !== "default_instance"))
      return C()?.Rokt;
  }
  getOwningActiveForwarders() {
    const e = this.getOwningInstanceName(), n = this.getOwningInstance();
    return Array.isArray(n?._Store?.activeForwarders) ? n._Store.activeForwarders : F(n?._getActiveForwarders) ? n._getActiveForwarders() : !e || e === "default_instance" ? C()._getActiveForwarders() : [];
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
    if (F(n?._Consent?.isEnabledForUserConsent))
      return n._Consent.isEnabledForUserConsent(r, s);
    if (!s || !F(C().generateHash))
      return !1;
    const c = {}, l = s.getConsentState?.();
    if (l) {
      const d = l.getGDPRConsentState?.();
      if (d) {
        for (const g in d)
          if (Object.prototype.hasOwnProperty.call(d, g)) {
            const p = String(C().generateHash("1" + g));
            c[p] = d[g]?.Consented;
          }
      }
      const f = l.getCCPAConsentState?.();
      if (f) {
        const g = String(C().generateHash("2data_sale_opt_out"));
        c[g] = f.Consented;
      }
    }
    const u = r.values.some((d) => {
      const f = d.consentPurpose;
      return typeof f == "string" && Object.prototype.hasOwnProperty.call(c, f) ? c[f] === d.hasConsented : !1;
    });
    return r.includeOnMatch === u;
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
    const o = r === void 0 ? void 0 : Qs(r), a = this.buildPreselectHost();
    if (gi(a, e, {}, o, !1)) return "partner_email";
    if (!Al(a, e, i, s)) return "form_changed";
  }
  // Whether this connection filters out the Email identity, or the identity mapped to the hashed email.
  isEmailIdentityFiltered() {
    const e = this.userIdentityFilters || [];
    if (e.includes($l))
      return !0;
    const n = this._mappedEmailSha256Key, i = C().IdentityType || {}, r = n ? Object.keys(i).find((o) => o.toLowerCase() === n) : void 0, s = r ? i[r] : void 0;
    return typeof s == "number" && e.includes(s);
  }
  evaluatePreselectPathname() {
    const e = window.location.pathname;
    Pn(e), e !== this._lastPreselectPathname && (this.isTargetingDisabled() || (this._lastPreselectPathname = e, cl(this._preselectState, this.buildPreselectHost(), e), ir(this._preselectState, this.buildPreselectHost(), e)));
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
    for (const r of kt)
      n[r] ? e[r] = !0 : Object.prototype.hasOwnProperty.call(i, r) ? e[r] = i[r] : delete e[r];
  }
  // Values match the flag names in any letter case; an unknown value is reported rather than dropped silently.
  parseConsentMappings(e) {
    if (!Array.isArray(e)) return [];
    const n = [];
    for (const i of e) {
      if (!i || !h(i.map) || !h(i.value)) continue;
      const r = i.value.trim().toLowerCase(), s = kt.find((a) => a.toLowerCase() === r);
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
      for (const y of this._consentMappings)
        Object.prototype.hasOwnProperty.call(p, y.map) && p[y.map]?.Consented === !1 && (r[y.value] = !0);
      n?.replaceDerivedFlags?.(r), this._hasDerivedPrivacyFlags = this._consentMappings.length > 0;
    }
    const s = this.getInitPrivacyFlags(), o = {
      noTargeting: s.noTargeting || r.noTargeting || n?.getNoTargeting?.() === !0,
      noFunctional: s.noFunctional || r.noFunctional || n?.getNoFunctional?.() === !0,
      doNotShareOrSell: s.doNotShareOrSell || r.doNotShareOrSell || n?.getDoNotShareOrSell?.() === !0
    }, a = kt.some((p) => o[p] !== s[p]), c = this._effectivePrivacyFlags || s, l = !!this.launcher && this.launcher !== this._launcherBeforeCreation, u = this._isLauncherCreatedRestricted && l && this._privacyControlLauncher !== this.launcher;
    if (!a && !this._effectivePrivacyFlags && !u && !this._privacyControlUnsent || (this._effectivePrivacyFlags = a ? o : null, e)) return;
    c.noFunctional !== o.noFunctional && this.setOwnerDevicePersistenceDisabled(o.noFunctional), (o.noFunctional || o.noTargeting) && !(c.noFunctional || c.noTargeting) && xi(), this.isPageHistoryAllowed() || (St(), Lt()), c.noTargeting !== o.noTargeting && this._exitIntentEnabledForAccount && (this.configureExitIntentBridge(this.getEffectiveExitIntentConfig(this.accountId)), this.launcher && this.pushExitIntentExtensionConfig());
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
    const g = kt.some((p) => c[p] !== o[p]);
    this.launcher && (g || this._privacyControlLauncher !== this.launcher) && this.sendPrivacyControl(this.launcher, o, l);
  }
  // A launcher marked as sent is never sent the same flags again, so it is marked only once the call is made,
  // and unmarked if the call fails, so the next refresh retries it.
  sendPrivacyControl(e, n, i) {
    if (i && (this._isLauncherCreatedRestricted = !1), !F(e.setPrivacyControl)) {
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
    return !!(C().config && C().config.isLocalLauncherEnabled && this.isAssignedToSampleGroup());
  }
  isAssignedToSampleGroup() {
    return Math.random() > 0.5;
  }
  getEffectiveExitIntentConfig(e) {
    return Er(e) ? {
      identifier: lu,
      signals: {
        mouseExitTop: !0,
        scrollUpFast: !0,
        idle: !0
      }
    } : null;
  }
  applyExitIntentExtensionOverride(e, n) {
    return e ? n.includes(wn) ? n : [...n, wn] : n;
  }
  extractExitIntentIdentifier(e) {
    return e ? h(e.identifier) && e.identifier.length > 0 ? e.identifier : h(e.placementIdentifier) && e.placementIdentifier.length > 0 ? e.placementIdentifier : null : null;
  }
  applyIdentityCapturePayload(e, n) {
    const i = {}, r = e.email;
    h(r) && r.length > 0 && (i.email = r);
    const s = e.mobile_number;
    h(s) && s.length > 0 && (i.mobile_number = s);
    const o = C().Identity?.modify;
    if (F(o) && Object.keys(i).length > 0)
      try {
        o({ userIdentities: i });
      } catch (c) {
        this.loggingService?.log({
          message: "Rokt Kit: identity capture modify failed",
          code: "EXIT_INTENT_IDENTITY_MODIFY_FAILED",
          additional_info: c instanceof Error ? { errorName: c.name, errorMessage: c.message } : void 0
        });
      }
    const a = C().Identity?.getCurrentUser?.();
    for (const [c, l] of Object.entries(n))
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
      r[Cn] = !0;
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
    const i = pr(e.src), r = pr(n), s = mr(i);
    this.loggingService?.log({
      message: `Rokt Kit: attached to a launcher script already on the page [${s}]`,
      code: "LAUNCHER_SCRIPT_ADOPTED"
    }), i?.href !== r?.href && this.loggingService?.log({
      message: `Rokt Kit: the launcher script on the page differs from the one the kit builds [expected ${mr(r)}] [actual ${s}]`,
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
    !this._exitIntentConfig || !F(window.Rokt?.setExtensionData) || window.Rokt.setExtensionData({
      [wn]: this._exitIntentConfig
    });
  }
  captureTiming(e) {
    window && C() && C().captureTiming && e && C().captureTiming(e);
  }
  // ---- Public methods (mParticle Kit Callbacks) ----
  /**
   * Initializes the Rokt forwarder with settings from the mParticle server.
   */
  init(e, n, i, r, s) {
    this._launcherAttachSeq += 1;
    const o = this.getOwningInstance(), a = this.getOwningInstance();
    this._initStore = o?._Store && o._Store === a?._Store ? o._Store : void 0, this._initManager = o?._CookieConsentManager && o._CookieConsentManager === a?._CookieConsentManager ? o._CookieConsentManager : void 0, this._initRoktGen = this.getOwningRoktManager()?._s?.initGeneration;
    const c = this._initStore, l = this._initManager, u = this._initRoktGen, d = Ye(e.consentMappingSDK);
    this._consentMappings = this.parseConsentMappings(d), this._consentMappings.length && !F(this.getOwningInstance()?._CookieConsentManager?.replaceDerivedFlags) && this.warnConsentPrivacyOnce(
      "core_derived_flags",
      "Rokt Kit: consent mapping is configured but this mParticle SDK version cannot apply it"
    ), this.refreshConsentPrivacy(!0);
    const f = this._effectivePrivacyFlags?.noFunctional === !0 || this.getOwningRoktManager()?.launcherOptions?.noFunctional === !0 || this.isDeviceIdDisabled();
    this.setOwnerDevicePersistenceDisabled(f), f || this.isTargetingDisabled() ? xi() : (Ca(), Oa()), this.isPageHistoryAllowed() || (St(), Lt());
    const g = e, p = g.accountId;
    this._initGeneration += 1, this._identityCallCount = 0, this._lastNonModifyCallCount = 0, this._lastIdentifyCallCount = 0, this._lastObservedIdentityCallCount = 0, this._hasCoreIdentityHook = !1, this._lastSeenLoggedIn = !1, this._loginClearedGeneration = 0, this._isModifyIdentityCallInProgress = !1, this._isIdentifyIdentityCallInProgress = !1, this._needsWorkspaceSearch = !1, this._workspaceSearchSeq += 1, this._userAttributesMpid = void 0, this._exitIntentEnabledForAccount = Er(p);
    const y = this._exitIntentEnabledForAccount ? this.getEffectiveExitIntentConfig(p) : null;
    this._exitIntentEnabledForAccount ? this.configureExitIntentBridge(y) : this.configureExitIntentBridge(null), this.accountId = p || null;
    const m = this.accountId ? oc(this.accountId, g.preselectionConfig) : void 0;
    this._perCallMappedNames = vo(
      Ye(g.placementAttributesMapping)
    ), this.userAttributes = this.withoutCarryDeniedAttributes(s), this.armPreselectPathnameTrigger(), this._onboardingExpProvider = g.onboardingExpProvider;
    const I = Ye(g.placementEventMapping);
    this.placementEventMappingLookup = yr(I);
    const k = Ye(
      g.placementEventAttributeMapping
    );
    this.placementEventAttributeMappingLookup = vr(k), this._mappedEmailSha256Key = or(g.hashedEmailUserIdentityType), this._workspaceIdSyncApiKey = h(g.workspaceIdSyncApiKey) ? g.workspaceIdSyncApiKey : void 0;
    const b = this.getOwningRoktManager(), P = b?.domain, { roktExtensionsQueryParams: D, legacyRoktExtensions: _, loadThankYouElement: E } = _r(
      g.roktExtensions
    ), w = this.applyExitIntentExtensionOverride(
      y,
      D
    ), M = {
      ...b?.launcherOptions || {}
    };
    this._effectivePrivacyFlags && this.applyPrivacyFlagsToOptions(M, this._effectivePrivacyFlags), this.integrationName = yu(M.integrationName), M.integrationName = this.integrationName, this.domain = P;
    const x = {
      loggingUrl: g.loggingUrl,
      errorUrl: g.errorUrl,
      integrationDomain: P,
      isLoggingEnabled: C().config?.isLoggingEnabled === !0
    }, $ = new Pr(
      x,
      this.integrationName,
      window.__rokt_li_guid__,
      g.accountId
    ), Y = new br(
      x,
      $,
      this.integrationName,
      window.__rokt_li_guid__,
      g.accountId
    );
    if (this.errorReportingService = $, this.loggingService = Y, this._flushInitWarnings(), m && Y.log({
      message: `Rokt Kit: preselectionConfig setting is invalid [reason=${m}], using the built-in preselection config`,
      code: "PRESELECT_CONFIG_INVALID"
    }), C()._registerErrorReportingService && C()._registerErrorReportingService($), C()._registerLoggingService && C()._registerLoggingService(Y), i)
      return this.testHelpers = {
        generateLauncherScript: fr,
        generateThankYouElementScript: gr,
        extractRoktExtensionConfig: _r,
        hashEventMessage: Ir,
        parseSettingsString: Ye,
        generateMappedEventLookup: yr,
        generateMappedEventAttributeLookup: vr,
        sendAdBlockMeasurementSignals: Ar,
        createAutoRemovedIframe: Yn,
        djb2: re,
        setAllowedOriginHashes: (H) => {
          B._allowedOriginHashes = H;
        },
        ReportingTransport: pt,
        ErrorReportingService: Pr,
        LoggingService: br,
        RateLimiter: uo,
        ErrorCodes: yi,
        WSDKErrorSeverity: ht,
        resetLauncherAttachState: () => Gl(this._launcherAttachState)
      }, this.attachLauncher(p, M), "Successfully initialized: " + ie;
    if (E && (this.getOwningRoktManager()?.flushOnShoppableAdsReadyMessageQueue?.(this), hr(iu, gr(P), {
      onLoad: () => {
        this._isThankYouElementLoaded = !0, this._thankYouElementOnLoadCallback && this._thankYouElementOnLoadCallback();
      },
      onError: (H) => {
        console.error("Error loading Rokt Thank You Element script:", H);
      }
    })), this.isLauncherReadyToAttach())
      this.attachLauncher(p, M, _);
    else {
      const H = fr(P, w), S = hr(nu, H, {
        onLoad: () => {
          this.isOwningInitCurrent(c, l, u) && (this.isLauncherReadyToAttach() ? (this.refreshConsentPrivacy(), this.attachLauncher(p, M, _)) : console.error("Rokt object is not available after script load."));
        },
        onError: (K) => {
          console.error("Error loading Rokt launcher script:", K);
        }
      });
      S && this.logAdoptedLauncherScript(S, H), this.captureTiming(B.PERFORMANCE_MARKS.RoktScriptAppended);
    }
    return "Successfully initialized: " + ie;
  }
  process(e) {
    if (this.refreshConsentPrivacy(), e.EventDataType === ur && Pn(window.location.pathname), !this.isTargetingDisabled()) {
      if (e.EventDataType === ur) {
        if (this._exitIntentEnabledForAccount && this._exitIntentWatcher.resetPageViewState(), this.isPageHistoryAllowed()) {
          const i = this.isAutoLogPageViewOn();
          So(this.loggingService, e.EventAttributes, i), this.capturePageView(e, i);
        } else
          St(), Lt();
        et(this._preselectState, this.buildPreselectHost(), e), ir(this._preselectState, this.buildPreselectHost());
      }
      Vt(e) && il(this.buildPreselectHost(), e), ll(this.accountId, e.EventName) && gl(this._preselectState, this.buildPreselectHost(), e);
    }
    if (e.EventDataType === ru && (St(), Lt(), Ke(this._preselectState), this.accountId && (pe(this.accountId), Ot(this.accountId), Tt(this.accountId))), !this.isKitReady())
      return "Kit not ready for forwarder: " + ie;
    const n = this.getOwningRoktManager();
    if (F(n?.setLocalSessionAttribute) && !Vt(e) && (L(this.placementEventAttributeMappingLookup) || this.applyPlacementEventAttributeMapping(e), !L(this.placementEventMappingLookup))) {
      const i = Ir(e.EventDataType, e.EventCategory, e.EventName ?? "");
      this.placementEventMappingLookup[String(i)] && n.setLocalSessionAttribute(this.placementEventMappingLookup[String(i)], !0);
    }
    return "Successfully sent to forwarder: " + ie;
  }
  setExtensionData(e) {
    if (!this.isKitReady()) {
      console.error("Rokt Kit: Not initialized");
      return;
    }
    window.Rokt.setExtensionData(e);
  }
  isCarryDenied(e) {
    return wr(e) || this._perCallMappedNames.has(nt(e));
  }
  withoutCarryDeniedAttributes(e) {
    return Io(e, this._perCallMappedNames);
  }
  // Core saves no order or payment key to the profile, except one the kit reads back from there itself: the account's
  // pre-selection cart attribute, a gate only, which no call ever sends on.
  isProfileKeptAttribute(e) {
    return h(e) && An(this.accountId, e);
  }
  setUserAttribute(e, n) {
    this.isCarryDenied(e) || (this.userAttributes[e] = n);
    const i = An(this.accountId, e);
    return i && this.forgetCartAdd(), (hl(this.accountId, e) || ye(e, this._mappedEmailSha256Key) || i) && this.flushPendingPreselectDispatches(), "Successfully set user attribute for forwarder: " + ie;
  }
  // The page's cart attribute or a logout replaces a remembered add-to-cart click. Under noTargeting, or for an account
  // that never remembers one, nothing is written to the device.
  forgetCartAdd() {
    this.refreshConsentPrivacy(), this.accountId && xa(this.accountId, !this.isTargetingDisabled() && Nc(this.accountId));
  }
  removeUserAttribute(e) {
    return delete this.userAttributes[e], An(this.accountId, e) && this.forgetCartAdd(), "Successfully removed user attribute for forwarder: " + ie;
  }
  handleIdentityComplete(e, n) {
    return n !== "onUserIdentified" && (this._needsWorkspaceSearch = !1), this.userAttributes = this.withoutCarryDeniedAttributes(e.getAllUserAttributes()), this._userAttributesMpid = String(e?.getMPID?.() ?? "") || void 0, "Successfully called " + n + " for forwarder: " + ie;
  }
  onUserIdentified(e) {
    this._isModifyIdentityCallInProgress || this._isIdentifyIdentityCallInProgress ? (this._isModifyIdentityCallInProgress = !1, this._isIdentifyIdentityCallInProgress = !1) : (this._identityCallCount += 1, this._lastNonModifyCallCount = this._identityCallCount, this._lastSeenLoggedIn = this.getOwningCurrentUser()?.isLoggedIn?.() === !0, this.isUserLoggedIn(e) || (this._loginClearedGeneration += 1)), this.refreshConsentPrivacy();
    const n = e;
    this.filters.filteredUser = n, this._needsWorkspaceSearch = !1, _l(this.buildPreselectHost()), this._workspaceSearchInFlightPromise = this.search(n);
    const i = this.handleIdentityComplete(e, "onUserIdentified");
    return this.flushPendingPreselectDispatches(), i;
  }
  search(e) {
    const n = this._workspaceIdSyncApiKey;
    if (!n)
      return this._workspaceSearchSeq += 1, this._workspaceSearchInFlightPromise = null, this.userIdentifiedInWorkspace = !1, this._workspaceLastSearchedIdentitiesKey = void 0, Promise.resolve();
    if (this.isInstanceOptedOut(this.getOwningInstance()))
      return this._needsWorkspaceSearch = !0, this._workspaceSearchSeq += 1, this._workspaceSearchInFlightPromise = null, this.userIdentifiedInWorkspace = !1, this._workspaceLastSearchedIdentitiesKey = void 0, Promise.resolve();
    const i = this.getOwningInstance()?.Identity, r = typeof i?.search == "function" ? i.search : C().Identity?.search;
    if (typeof r != "function")
      return this._workspaceSearchSeq += 1, this._workspaceSearchInFlightPromise = null, this.userIdentifiedInWorkspace = !1, this._workspaceLastSearchedIdentitiesKey = void 0, Promise.resolve();
    const s = e.getUserIdentities ? e.getUserIdentities().userIdentities : null, o = {};
    if (s)
      for (const u of Object.keys(s)) {
        const d = s[u];
        h(d) && d.length > 0 && (o[u] = d);
      }
    const a = Object.keys(o);
    if (a.length === 0)
      return this._workspaceSearchSeq += 1, this._workspaceSearchInFlightPromise = null, this.userIdentifiedInWorkspace = !1, this._workspaceLastSearchedIdentitiesKey = void 0, Promise.resolve();
    const c = a.sort().map((u) => `${u}=${o[u]}`).join("&");
    if (c === this._workspaceLastSearchedIdentitiesKey)
      return this._workspaceSearchInFlightPromise || Promise.resolve();
    this.userIdentifiedInWorkspace = !1, this._workspaceLastSearchedIdentitiesKey = c;
    const l = ++this._workspaceSearchSeq;
    return new Promise((u) => {
      try {
        r(n, o, (d) => {
          l === this._workspaceSearchSeq && (this._workspaceSearchInFlightPromise = null, d?.httpCode === 200 && (this.userIdentifiedInWorkspace = !0)), u();
        });
      } catch (d) {
        console.error("Rokt Kit: Workspace IDSync search failed", d), l === this._workspaceSearchSeq && (this._workspaceSearchInFlightPromise = null, this._workspaceLastSearchedIdentitiesKey = void 0), u();
      }
    });
  }
  onIdentifyComplete(e, n) {
    return this._isModifyIdentityCallInProgress = !1, this._identityCallCount += 1, this._lastNonModifyCallCount = this._identityCallCount, this._lastIdentifyCallCount = this._identityCallCount, this._isIdentifyIdentityCallInProgress = !0, this._lastSeenLoggedIn = this.getOwningCurrentUser()?.isLoggedIn?.() === !0, this.isUserLoggedIn(e) || (this._loginClearedGeneration += 1), this.handleIdentityComplete(e, "onIdentifyComplete");
  }
  onLoginComplete(e, n) {
    return this._isModifyIdentityCallInProgress = !1, this._isIdentifyIdentityCallInProgress = !1, this._identityCallCount += 1, this._lastNonModifyCallCount = this._identityCallCount, this._lastSeenLoggedIn = this.getOwningCurrentUser()?.isLoggedIn?.() === !0, this.isUserLoggedIn(e) || (this._loginClearedGeneration += 1), this.handleIdentityComplete(e, "onLoginComplete");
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
    this._logoutGeneration += 1, this._loginClearedGeneration += 1, this._lastSeenLoggedIn = !1, this.invalidateWorkspaceSearch(!1), Ke(this._preselectState), this._preselectState.pending = [], this.cancelPendingWaits(), this.accountId && (pe(this.accountId), Ot(this.accountId), Tt(this.accountId), ut(this.accountId), this.forgetCartAdd());
  }
  onLogoutComplete(e, n) {
    return this._isModifyIdentityCallInProgress = !1, this._isIdentifyIdentityCallInProgress = !1, this._identityCallCount += 1, this._lastNonModifyCallCount = this._identityCallCount, this.onLogout(), this.handleIdentityComplete(e, "onLogoutComplete");
  }
  onModifyComplete(e, n) {
    this._isIdentifyIdentityCallInProgress = !1;
    const i = this.getOwningCurrentUser()?.isLoggedIn?.() === !0, r = this._lastSeenLoggedIn && !i, s = this._identityCallCount > this._lastNonModifyCallCount;
    return this._identityCallCount += 1, this._isModifyIdentityCallInProgress = !0, (i || !r && !s) && (this._lastNonModifyCallCount = this._identityCallCount), this._lastSeenLoggedIn = i, this.handleIdentityComplete(e, "onModifyComplete");
  }
  // Called by RoktManager after every parsed identity response, including failed responses
  // (such as an HTTP 400 logout) that clear core's login flag without firing a forwarder callback.
  onIdentityComplete(e) {
    this._hasCoreIdentityHook = !0;
    const n = this.getOwningCurrentUser(), i = n?.isLoggedIn?.() === !0, r = String(n?.getMPID?.() ?? "") !== "";
    this._identityCallCount === this._lastObservedIdentityCallCount && (this._lastSeenLoggedIn && !i || e === !0 || !r) && (this._identityCallCount += 1, this._lastNonModifyCallCount = this._identityCallCount), this._lastObservedIdentityCallCount = this._identityCallCount, this._lastSeenLoggedIn = i;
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
    this._optOutGeneration += 1, this.invalidateWorkspaceSearch(!0), Ke(this._preselectState), this._preselectState.pending = [], this.cancelPendingWaits(), this.accountId && (pe(this.accountId), Ot(this.accountId), Tt(this.accountId), ut(this.accountId), this.forgetCartAdd());
  }
  /**
   * Releases listeners, waits, and device persistence ownership when core detaches this kit.
   * Persisted preselect records are preserved here and cleared only on revocation, opt-out, or logout.
   */
  onDetach() {
    this._launcherAttachSeq += 1, this._optOutGeneration += 1, this.invalidateWorkspaceSearch(!0), Ke(this._preselectState), this._preselectState.pending = [], this.cancelPendingWaits(), this.disarmPreselectEmailInputListener(), this.onRouteChange = void 0, this.onCheckoutIntent = void 0, this.onPaymentPick = void 0, this.getOwningInstance()?._Store?.configurationLoaded !== !1 && this.setOwnerDevicePersistenceDisabled(!1);
  }
  /**
   * Cancels any scheduled or pending pre-selection dispatches when the user opts out.
   */
  setOptOut(e) {
    return this._isOptedOut = !!e, e ? (this._optOutGeneration += 1, this.invalidateWorkspaceSearch(!0), Ke(this._preselectState), this._preselectState.pending = [], this.cancelPendingWaits(), this.accountId && (pe(this.accountId), Ot(this.accountId), Tt(this.accountId), ut(this.accountId), this.forgetCartAdd())) : this.restartSkippedWorkspaceSearch(), "Successfully set opt out for forwarder: " + ie;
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
      return e && bn(e)?.(), e?.preselect === !0 ? void 0 : (this.loggingService?.log({
        message: "Rokt Kit: Dropped a selectPlacements call because consent or opt-out disallows forwarding",
        code: "SELECT_PLACEMENTS_FORWARDING_DISALLOWED"
      }), this.createEmptySelection());
    this.restartSkippedWorkspaceSearch();
    const n = this.currentUserSnapshot(), i = this._optOutGeneration, r = this.getOwningInstance(), s = this.getOwningInstance(), o = (r?._Store && r._Store === s?._Store ? r._Store : void 0) ?? this._initStore, a = (r?._CookieConsentManager && r._CookieConsentManager === s?._CookieConsentManager ? r._CookieConsentManager : void 0) ?? this._initManager, c = this.getOwningRoktManager()?._s?.initGeneration ?? this._initRoktGen, l = this.recreateLauncherIfTerminated();
    if (l || this._workspaceSearchInFlightPromise) {
      const u = this.filters?.filteredUser?.getAllUserAttributes?.(), d = u ? { ...u } : void 0;
      let f, g;
      const p = new Promise((b) => {
        g = b;
      });
      this._waitCancelers.add(g);
      const y = () => {
        this._waitCancelers.delete(g), f !== void 0 && clearTimeout(f);
      }, m = this._workspaceSearchInFlightPromise, I = m ? new Promise((b) => {
        f = setTimeout(b, uu);
      }) : void 0;
      return (l ? Promise.race([
        m ? Promise.all([l, Promise.race([m, I])]) : l,
        p
      ]) : Promise.race([m, I, p])).then(
        () => (y(), !this.isOwningInitCurrent(o, a, c) || this._optOutGeneration !== i ? (e && bn(e)?.(), e?.preselect === !0 ? void 0 : this.createEmptySelection()) : this._dispatchPlacements(
          e,
          n,
          i,
          d
        )),
        (b) => {
          throw y(), b;
        }
      );
    }
    return this._dispatchPlacements(e);
  }
  // Whether a pre-selection call's identifier is still the value of its entry's targetPageIdentifierAttribute among the
  // attributes the workspace's attribute filter lets the call send. A call for an entry with a fixed
  // targetPageIdentifier always is. The entry is the one the fire named, else the one its identifier keys.
  isPreselectTargetAllowed(e, n) {
    const i = n.identifier, r = h(e) ? e : h(i) ? i : void 0, s = gt(this.accountId, r);
    if (s?.targetPageIdentifierAttribute === void 0)
      return !0;
    const o = v(n.attributes) ? n.attributes : {};
    return Qe(s, this.filterPreselectAttributes(o)) === i;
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
    const i = { ...this.withoutCarryDeniedAttributes(this.userAttributes), ...e }, r = this.filterPreselectAttributes(i), s = this.returnUserIdentities(this.filters?.filteredUser || null), o = Xi(
      this.accountId,
      n ? Kn(r, this.buildPreselectAttributeDefaults(n, e)) : r,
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
      ...v(e.attributes) ? e.attributes : {}
    };
    if (n?.readEmailInput === !0)
      Object.assign(r, i);
    else
      for (const s of Object.keys(i)) {
        const o = O(i, s);
        ye(s, this._mappedEmailSha256Key) && !L(o) && (r[s] = o);
      }
    return $n(n, r, i, !0), r;
  }
  isStillCurrentUser(e, n, i) {
    const r = this.getOwningCurrentUser(), s = this._hasCoreIdentityHook && typeof i == "number" && this._identityCallCount > i && this._lastNonModifyCallCount <= i;
    return e !== "" && String(this.filters?.filteredUser?.getMPID?.() ?? "") === e && String(r?.getMPID?.() ?? "") === e && (!n || s || r?.isLoggedIn?.() === !0);
  }
  currentUserSnapshot() {
    const e = this.getOwningCurrentUser(), n = this.getOwningInstance()?._Store, i = String(e?.getMPID?.() ?? ""), r = e?.isLoggedIn?.() === !0;
    return this._lastSeenLoggedIn = r, {
      mpid: i,
      loggedIn: r,
      hasIdentities: Object.values(e?.getUserIdentities?.()?.userIdentities || {}).some(
        (s) => h(s) && s !== ""
      ),
      identityCallCount: this._identityCallCount,
      initGeneration: this._initGeneration,
      awaitingStartupIdentify: i === "" && this._identityCallCount === 0 && n?.identityCallInFlight === !0 && n?.identityCallFailed !== !0 && n?.isInitialized !== !0,
      logoutGeneration: this._logoutGeneration,
      loginClearedGeneration: this._loginClearedGeneration
    };
  }
  isLoginClearedByModifySince(e) {
    return this._identityCallCount > e.identityCallCount && this._lastNonModifyCallCount <= e.identityCallCount;
  }
  // A modify response carries no login flag, so core can report the user as logged out after a modify while keeping
  // the MPID; exempt the cleared flag only when every identity callback since the snapshot was such a modify. A failed
  // identity call clears the flag without any kit callback, so a modify that left the flag set never takes it.
  hasUserSnapshotChangedSince(e) {
    const n = this.getOwningCurrentUser(), i = this.isLoginClearedByModifySince(e);
    return String(n?.getMPID?.() ?? "") !== e.mpid || e.loggedIn && !i && n?.isLoggedIn?.() !== !0;
  }
  getMappedEmailSha256Key() {
    return or(this._mappedEmailSha256Key);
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
        if (!this.mayGoOutForNewUser(e, n, !1))
          return !0;
      } else if (e.hasIdentities)
        return !0;
    }
    return e.loggedIn && e.loginClearedGeneration !== this._loginClearedGeneration && i?.isLoggedIn?.() !== !0;
  }
  // A call whose user changed while it waited goes out for the new user only when nothing it carries belongs to
  // someone else: its user had no identities and it carries no email, as when an anonymous shopper logs in, or the
  // new user holds every canonical email form it carries, as when core identifies with a passed email that differs
  // from the user's. Aliased, cased, and encrypted email forms cannot establish ownership via core's identify path,
  // so they always drop. A logout during the wait drops a logged-in call even when the email or MPID survives logout.
  mayGoOutForNewUser(e, n, i = !0) {
    if (e.logoutGeneration !== this._logoutGeneration)
      return !1;
    const r = this.getOwningCurrentUser(), s = r?.isLoggedIn?.() === !0;
    if (e.loggedIn && !s)
      return !1;
    const o = r?.getUserIdentities?.()?.userIdentities || {}, a = this.getMappedEmailSha256Key(), c = n[B.EMAIL_SHA256_KEY] || (a ? n[a] : void 0), l = [];
    n.email && l.push([n.email, o.email]);
    const u = e.awaitingStartupIdentify && e.initGeneration === this._initGeneration && this._identityCallCount === e.identityCallCount + 1 && this._lastIdentifyCallCount === this._identityCallCount, d = Object.keys(o).some((m) => {
      const I = o[m];
      return (h(I) ? I !== "" : I != null) ? m === "email" && n.email ? I !== n.email : a && m === a && c ? I !== c : !0 : !1;
    }), f = h(o.email) && o.email !== "" && !n.email || !!a && h(o[a]) && o[a] !== "" && !c, g = h(o.email) && o.email !== "" || !!a && h(o[a]) && o[a] !== "", p = e.mpid === "" && !s && !d, y = e.mpid === "" && !f && (u || p);
    if (i && !(y && !g)) {
      for (const m of Object.keys(n))
        if (ye(m, a) && !(m === "email" || m === B.EMAIL_SHA256_KEY || a !== void 0 && m === a) && !L(O(n, m)))
          return !1;
    }
    if (c) {
      if (a)
        i ? (n[B.EMAIL_SHA256_KEY] && l.push([n[B.EMAIL_SHA256_KEY], o[a]]), n[a] && l.push([n[a], o[a]])) : l.push([c, o[a]]);
      else if (!n.email && !y)
        return !1;
    }
    return l.length === 0 ? !e.hasIdentities && !e.loggedIn : l.every(
      ([m, I]) => h(m) && (m === I || y && (!h(I) || I === ""))
    );
  }
  // Reports why a pre-selection call was dropped and undoes the records its fire wrote: a dropped call is not the
  // checkout's pre-selection, so it must not hold off the next fire.
  dropPreselect(e, n, i) {
    this.loggingService?.logPlacementDiagnostic(Kt("missed", n, i)), e?.();
  }
  _dispatchPlacements(e, n, i, r) {
    this.refreshConsentPrivacy();
    const s = e ? bn(e) : void 0, o = e ? Cl(e) : void 0;
    if (e?.preselect === !0 && !Fe(this.buildPreselectHost())) {
      os(this), s?.();
      return;
    }
    if (e?.[Cn] === !0 && this.isTargetingDisabled())
      return;
    const a = e?.[$t], c = e?.[Wn], l = e?.[Vn], u = h(l) ? l : h(e?.identifier) ? e.identifier : void 0, d = e?.preselect === !0 ? this.findFiredEntry(u) : void 0, f = e?.preselect === !0 ? e[jn] : void 0, g = { ...e };
    if (delete g[jn], delete g[$t], delete g[Wn], delete g[Vn], delete g.preselectTarget, delete g[Cn], e = g, e.preselect === !0 && !this.isPreselectTargetAllowed(l, e))
      return this.dropPreselect(s, "no_target_page_identifier", { cause: "filtered" });
    const p = e.preselect === !0 ? gt(this.accountId, u) : void 0;
    if (e.preselect === !0 && p && se(p) && !this.supportsPreselectTarget()) {
      s?.(), this.loggingService?.logPlacementDiagnostic(Kt("skipped", "unsupported_launcher"));
      return;
    }
    if (c !== void 0) {
      const U = v(c) ? c : {}, X = U.requireLogin !== !1, _e = typeof U.identityCallCount == "number" ? U.identityCallCount : n?.identityCallCount;
      if (!this.isStillCurrentUser(String(U.mpid ?? ""), X, _e))
        return this.dropPreselect(s, X ? "logged_in_dropped" : "user_changed_dropped");
    }
    const y = n !== void 0 && this.hasUserSnapshotChangedSince(n), m = n !== void 0 && (n.logoutGeneration !== this._logoutGeneration || y), I = m && n?.hasIdentities === !0;
    if (n && m && // A session email only ever adds a check: it is the page's, not proof the queued attributes are the new user's.
    (!this.mayGoOutForNewUser(n, v(e.attributes) ? e.attributes : {}) || !this.mayGoOutForNewUser(n, this.withPreselectSessionEmail(e, d))))
      return e.preselect === !0 ? this.dropPreselect(s, n.loggedIn ? "logged_in_dropped" : "user_changed_dropped") : (this.loggingService?.log({
        message: "Rokt Kit: Dropped a selectPlacements call whose user changed while it waited",
        code: "SELECT_PLACEMENTS_USER_CHANGED"
      }), s?.(), y ? void 0 : this.createEmptySelection());
    if (i !== void 0 && i !== this._optOutGeneration || !this.isPlacementConsentAllowed())
      return s?.(), e.preselect === !0 ? void 0 : (this.loggingService?.log({
        message: "Rokt Kit: Dropped a selectPlacements call because consent or opt-out disallows forwarding",
        code: "SELECT_PLACEMENTS_FORWARDING_DISALLOWED"
      }), this.createEmptySelection());
    const b = v(a) ? a : void 0, P = b && h(b.key) ? b.key : void 0;
    if (P) {
      const U = O(e.attributes || {}, P), X = b.replaced === !0 && h(U) ? U : void 0, _e = this.getFormEmailDropCause(
        P,
        b.mpid,
        U,
        X,
        d
      );
      if (_e)
        return this.dropPreselect(s, "form_email_dropped", { cause: _e });
    }
    const D = this.filters || {}, _ = D.userAttributeFilters || [], E = D.filteredUser || null, w = E ? E.getMPID() : null, M = w ? String(w) : "";
    this._userAttributesMpid && M && M !== this._userAttributesMpid ? (this.userAttributes = this.withoutCarryDeniedAttributes(
      E?.getAllUserAttributes?.() || {}
    ), this.invalidateWorkspaceSearch(!1), this._userAttributesMpid = M) : !this._userAttributesMpid && M && (this._userAttributesMpid = M);
    const x = e.attributes || {}, $ = this.withoutCarryDeniedAttributes(this.userAttributes), Y = m && !this.getMappedEmailSha256Key() && Object.prototype.hasOwnProperty.call(x, B.EMAIL_SHA256_KEY), H = { ...$, ...x };
    Y && delete H[B.EMAIL_SHA256_KEY];
    const S = e.preselect === !0 ? this.readTimeOnSite() : void 0;
    S && (mu.forEach((U) => delete H[U]), Object.assign(H, S));
    let K;
    D ? D.filterUserAttributes ? K = D.filterUserAttributes(H, _) : K = H : (console.warn("Rokt Kit: No filters available, using user attributes"), K = H);
    const z = this.withoutCarryDeniedAttributes(K);
    P && (Object.prototype.hasOwnProperty.call($, P) ? z[P] = $[P] : delete z[P]);
    const de = Array.isArray(e._staleAttrKeys) ? e._staleAttrKeys : [], ce = r !== void 0;
    if (de.length || ce) {
      const U = E?.getAllUserAttributes?.(), X = U ? this.withoutCarryDeniedAttributes(
        D?.filterUserAttributes ? D.filterUserAttributes(U, _) : U
      ) : void 0, _e = r ? this.withoutCarryDeniedAttributes(
        D?.filterUserAttributes ? D.filterUserAttributes(r, _) : r
      ) : void 0;
      for (const Ee of Object.keys(z)) {
        const De = Ee.toLowerCase(), Ae = de.indexOf(De) !== -1;
        let lt = !1;
        if (!Ae && _e !== void 0 && X !== void 0) {
          const oe = Object.keys(_e).find((Ne) => Ne.toLowerCase() === De), Pe = Object.keys(X).find((Ne) => Ne.toLowerCase() === De), Ve = oe !== void 0, $e = Pe !== void 0, Me = Ve ? _e[oe] : void 0, J = $e ? X[Pe] : void 0, Q = Me === J || Array.isArray(Me) && Array.isArray(J) && Me.length === J.length && Me.every((Ne, ho) => Ne === J[ho]);
          (Ve !== $e || Ve && $e && !Q) && (lt = !0);
        }
        if (Ae || lt)
          if (X !== void 0) {
            const oe = Object.keys(X).find((Pe) => Pe.toLowerCase() === De);
            oe !== void 0 ? z[Ee] = X[oe] : delete z[Ee];
          } else Object.prototype.hasOwnProperty.call($, Ee) ? z[Ee] = $[Ee] : delete z[Ee];
      }
    }
    this.userAttributes = z;
    const bt = this._onboardingExpProvider === "Optimizely" ? this.fetchOptimizely() : {}, j = this.returnUserIdentities(E), ne = this.returnLocalSessionAttributes(), vi = this.isPageHistoryAllowed(), Ii = vi ? Co(Hi()) : [], Ei = vi ? Lo() : null, Ai = this.readMpSessionId(), Pi = this.readMpDeviceId(), fo = typeof e.identifier == "string" ? e.identifier : void 0, yn = e.preselect !== !0 && this.isPreselectionEnabled() && ds(this.accountId) ? this.filterPreselectAttributes(uc($, x)) : {}, ge = e.preselect === !0 ? this.findFiredEntry(u) : this.findCacheConfigEntry(e.identifier, yn), ot = e.preselect === !0 ? this.buildPreselectAttributeDefaults(u, x) : void 0, wt = e.preselect === !0 ? Xi(
      this.accountId,
      Kn(K, ot),
      ge
    ) : K, q = {
      ...j,
      ...wt,
      ...bt,
      ...ne,
      ...Ii.length ? { [su]: JSON.stringify(Ii) } : {},
      ...Ei ? { [ou]: Ei } : {},
      ...!I && this.userIdentifiedInWorkspace ? { [lr]: !0 } : {},
      ...Ai ? { [au]: Ai } : {},
      ...Pi ? { [dr]: Pi } : {},
      mpid: w
    };
    if (e.preselect === !0 && $n(d, q, ne), m && !this.getMappedEmailSha256Key() && (!Y && Object.prototype.hasOwnProperty.call($, B.EMAIL_SHA256_KEY) ? q[B.EMAIL_SHA256_KEY] = $[B.EMAIL_SHA256_KEY] : delete q[B.EMAIL_SHA256_KEY]), this.isDeviceIdDisabled() && delete q[dr], e.preselect !== !0) {
      if (Kc(
        this.buildPreselectHost(),
        e.identifier,
        q,
        yn
      ), ge && M && Fe(this.buildPreselectHost()))
        Pc(ge, q, M);
      else if (this.accountId && (ge || !this.isPreselectionEnabled()))
        ut(this.accountId);
      else if (this.accountId) {
        const U = jt(this.accountId, e.identifier, yn);
        U && !Fe(this.buildPreselectHost()) ? ut(this.accountId) : U && ps(U.accountId, U.targetPageIdentifier);
      }
    }
    const at = wt[zs];
    if (e.preselect === !0 && h(at) && (at.indexOf("intent_") === 0 || at.indexOf("pageview_cart|") === 0) && !Fr(q, this.getMappedEmailSha256Key()))
      return this.dropPreselect(s, "no_strict_email", { cause: "lost_before_dispatch" });
    if (h(f) && bl(this.buildPreselectHost(), d, q, f)) {
      this.dropPreselect(
        s,
        h(at) && at.indexOf("recovered|") === 0 ? `missing_persisted_attribute:${f}` : `missing_attribute:${f}`,
        { cause: "lost_before_dispatch" }
      ), o?.();
      return;
    }
    const bi = wc(
      ge,
      ot,
      q,
      fo
    ), wi = Cc(ge, ot, q), Ci = Rc(
      ge,
      q,
      e.preselect !== !0,
      ot
    );
    delete q[zi];
    const Si = Ss(ot, q);
    Si && (q[zi] = Si);
    const Li = this.supportsPreselectTarget() && Fe(this.buildPreselectHost()) ? ia(ge) : void 0, Oi = {
      ...e,
      attributes: q,
      ...ge ? { cacheMatchKeys: Ls(ge) } : {},
      ...bi ? { cacheIdentityKeys: bi } : {},
      ...wi ? { cacheMatchValues: wi } : {},
      ...Ci ? { cacheMatchTokens: Ci } : {},
      ...Li ? { preselectTarget: Li } : {}
    };
    delete Oi._staleAttrKeys;
    const vn = this.currentUserSnapshot(), In = this._optOutGeneration, We = this.getOwningInstance(), Ti = this.getOwningInstance(), ki = (We?._Store && We._Store === Ti?._Store ? We._Store : void 0) ?? this._initStore, Ri = (We?._CookieConsentManager && We._CookieConsentManager === Ti?._CookieConsentManager ? We._CookieConsentManager : void 0) ?? this._initManager, Di = this.getOwningRoktManager()?._s?.initGeneration ?? this._initRoktGen, Ct = n && (!n.awaitingStartupIdentify || n.initGeneration !== vn.initGeneration) ? { ...vn, awaitingStartupIdentify: !1 } : vn, ct = n?.loggedIn && !m && !Ct.loggedIn && Ct.mpid === n.mpid && this.isLoginClearedByModifySince(n) ? { ...Ct, loggedIn: !0, identityCallCount: n.identityCallCount } : Ct, Mi = this.launcher.selectPlacements(Oi), Ni = e.preselect === !0, go = () => {
      if (!Ni && !(!this.isOwningInitCurrent(ki, Ri, Di) || !this.isPlacementConsentAllowed() || this._optOutGeneration !== In)) {
        if (this.hasUserChangedSince(ct)) {
          const U = {
            ...x,
            ...v(ne) ? ne : {}
          }, X = this.getMappedEmailSha256Key();
          if (!!(x.email || x[B.EMAIL_SHA256_KEY] || X && x[X]) && !this.mayGoOutForNewUser(ct, x) || !this.mayGoOutForNewUser(ct, U)) {
            this.loggingService?.log({
              message: "Rokt Kit: Skipped the selectPlacements event because its user changed before the selection resolved",
              code: "SELECT_PLACEMENTS_EVENT_USER_CHANGED"
            });
            return;
          }
          const De = this.getOwningCurrentUser()?.getMPID?.() ?? null, Ae = this.filters?.filteredUser || null, lt = Ae && String(Ae.getMPID?.() ?? "") === String(De ?? "") ? this.returnUserIdentities(Ae) : {}, oe = { ...q };
          delete oe[lr], this.getMappedEmailSha256Key() || delete oe[B.EMAIL_SHA256_KEY];
          const Pe = v(ne) ? ne : {}, Ve = Object.keys($);
          for (let J = 0; J < Ve.length; J++) {
            const Q = Ve[J];
            !Object.prototype.hasOwnProperty.call(x, Q) && !Object.prototype.hasOwnProperty.call(Pe, Q) && delete oe[Q];
          }
          const $e = Object.keys(j);
          for (let J = 0; J < $e.length; J++) {
            const Q = $e[J];
            !(Object.prototype.hasOwnProperty.call(x, Q) && Object.prototype.hasOwnProperty.call(wt, Q)) && !Object.prototype.hasOwnProperty.call(Pe, Q) && delete oe[Q];
          }
          const Me = Object.keys(lt);
          for (let J = 0; J < Me.length; J++) {
            const Q = Me[J];
            !(Object.prototype.hasOwnProperty.call(x, Q) && Object.prototype.hasOwnProperty.call(wt, Q)) && !Object.prototype.hasOwnProperty.call(Pe, Q) && (oe[Q] = lt[Q]);
          }
          oe.mpid = De ?? (Ae ? Ae.getMPID() : null), this.logSelectPlacementsEvent(oe);
          return;
        }
        this.logSelectPlacementsEvent(q);
      }
    };
    return Promise.resolve(Mi).then((U) => {
      if (!Ni)
        return this.trackPlacementEngagement(U, ct, In, q), U?.context?.sessionId?.then((X) => {
          !this.isPlacementConsentAllowed() || !this.isOwningInitCurrent(ki, Ri, Di) || this._optOutGeneration !== In || this.hasConfirmedUserChangedSince(ct, q) || this.setRoktSessionId(X);
        });
    }).catch(() => {
    }).finally(go), Mi;
  }
  // Logs each press of a placement's response buttons, and each close, as an auto button click. The
  // placement's frame keeps its buttons and text from the page, so only the response kind goes out.
  trackPlacementEngagement(e, n, i, r) {
    if (!e || !F(e.on))
      return;
    const s = n || this.currentUserSnapshot(), o = i ?? this._optOutGeneration, a = {}, c = (u, d, f) => {
      const g = a[u] || [];
      g.splice(g.indexOf(d), 1), clearTimeout(d), this.logPlacementEngagement(u, f, s, o, r);
    }, l = (u, d) => {
      try {
        e.on(u)?.subscribe?.((f) => d(String(f?.placement?.id ?? ""), f));
      } catch {
      }
    };
    l("OFFER_ENGAGEMENT", (u) => {
      if (!this.canLogPlacementClick(s, o, r))
        return;
      const d = setTimeout(
        () => c(u, d, "negative"),
        Ql
      );
      (a[u] = a[u] || []).push(d);
    }), l("POSITIVE_ENGAGEMENT", (u) => {
      const d = (a[u] || [])[0];
      d !== void 0 && c(u, d, "positive");
    }), l("PLACEMENT_CLOSED", (u) => {
      (a[u] || []).slice().forEach((d) => c(u, d, "negative")), this.logPlacementEngagement(u, "close", s, o, r);
    }), l("LINK_ENGAGEMENT", (u, d) => {
      const f = d?.body?.domain;
      this.logPlacementLink(
        u,
        typeof f == "string" && f.length <= 253 && Jl.test(f.toLowerCase()) ? f.toLowerCase() : void 0,
        s,
        o,
        r
      );
    });
  }
  // Checked when each click is logged, since the launcher calls back outside core's own gates.
  canLogPlacementClick(e, n, i) {
    return n !== void 0 && this._optOutGeneration !== n || e && this.hasConfirmedUserChangedSince(e, i) ? !1 : this.isCheckoutIntentActive() && this.isForwardingAllowed() && F(this.getOwningLogEvent());
  }
  canLogPlacementLink(e, n, i) {
    if (!this.canLogPlacementClick(e, n, i))
      return !1;
    const r = this.getOwningRoktManager();
    try {
      const o = this.getOwningInstance()?._Store?.SDKConfig?.flags?.autoLinkTracking === !0, a = F(r?.areAutoLinkClicksForwarded) ? r.areAutoLinkClicksForwarded() === !0 : !0;
      return o && a;
    } catch {
      return !1;
    }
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
      label_source: ar,
      hostname: window.location.hostname,
      rokt_response: n
    };
    this.logEventWithPrivateRuleAttributes(ql, C().EventType.Other, a, {
      ...a,
      rokt_placement_id: e
    });
  }
  // A link pressed inside a placement, logged like an auto link click to another site.
  logPlacementLink(e, n, i, r, s) {
    const o = this.getOwningLogEvent();
    if (!this.canLogPlacementLink(i, r, s) || !o)
      return;
    const a = {
      is_auto_link_click: !0,
      is_rokt_placement_click: !0,
      element: "link",
      type: "link",
      label_source: ar,
      hostname: window.location.hostname,
      link_type: "external"
    };
    n && (a.link_domain = n), this.logEventWithPrivateRuleAttributes(Xl, C().EventType.Other, a, {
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
    return this.isKitReady() ? (xl(this._launcherAttachState), this.launcher.terminate()) : (console.error("Rokt Kit: Not initialized"), Promise.resolve());
  }
  /**
   * Registers a callback to be invoked once rokt-thank-you-element.js becomes available.
   */
  onShoppableAdsReady(e) {
    this._isThankYouElementLoaded ? e() : this._thankYouElementOnLoadCallback = e;
  }
};
B._allowedOriginHashes = [-553112570, 549508659], B.PERFORMANCE_MARKS = {
  RoktScriptAppended: "mp:RoktScriptAppended"
}, B.EMAIL_SHA256_KEY = "emailsha256";
let tt = B;
function Pu() {
  return Dt;
}
function bu(t) {
  if (!t) {
    window.console.log("You must pass a config object to register the kit " + ie);
    return;
  }
  if (!v(t)) {
    window.console.log("'config' must be an object. You passed in a " + typeof t);
    return;
  }
  v(t.kits) ? t.kits[ie] = {
    constructor: tt
  } : (t.kits = {}, t.kits[ie] = {
    constructor: tt
  }), window.console.log("Successfully registered " + ie + " to your mParticle configuration");
}
typeof window < "u" && window.mParticle && C().addForwarder && C().addForwarder({
  name: ie,
  constructor: tt,
  getId: Pu
});
export {
  bu as register
};
//# sourceMappingURL=Rokt-Kit.esm.js.map
