const Io = [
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
], Ki = ["paymentserviceprovider"], Eo = new Set(Io), Po = /* @__PURE__ */ new Set([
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
function Jn(t) {
  return Po.has(String(t).toLowerCase());
}
function rt(t) {
  return String(t).toLowerCase().replace(/[^a-z0-9.]/g, "");
}
function Zn(t) {
  const e = rt(t);
  if (Eo.has(e))
    return !0;
  for (let n = 0; n < Ki.length; n++)
    if (e.indexOf(Ki[n]) === 0)
      return !0;
  return !1;
}
function Tr(t) {
  return Zn(t) || Jn(t);
}
function ei(t, e) {
  const n = {}, i = t || {}, r = Object.keys(i);
  for (let s = 0; s < r.length; s++) {
    const o = r[s];
    e(o) || (n[o] = i[o]);
  }
  return n;
}
function kr(t) {
  return ei(t, Jn);
}
function Ao(t, e) {
  return ei(
    t,
    (n) => Zn(n) || !!e && e.has(rt(n))
  );
}
function wo(t) {
  const e = /* @__PURE__ */ new Set();
  if (!Array.isArray(t))
    return e;
  const n = /* @__PURE__ */ new Map();
  for (let i = 0; i < t.length; i++) {
    const r = t[i];
    r && typeof r.map == "string" && typeof r.value == "string" && n.set(r.map, r.value);
  }
  return n.forEach((i, r) => {
    Zn(r) && e.add(rt(i));
  }), e;
}
const bo = /* @__PURE__ */ new Set([
  "nofunctional",
  "notargeting",
  "donotshareorsell",
  "gpcenabled",
  "sandbox"
]);
function xi(t) {
  return bo.has(t.toLowerCase());
}
function Hi(t, e, n) {
  Object.defineProperty(t, e, {
    value: n,
    enumerable: !0,
    writable: !0,
    configurable: !0
  });
}
function Gi(t, e) {
  const n = [], i = /* @__PURE__ */ new Set();
  if (e) {
    const s = Object.keys(e);
    for (let o = 0; o < s.length; o++) {
      const a = s[o], c = e[a];
      c === "" && xi(a) || (i.add(a.toLowerCase()), n.push([a, c]));
    }
  }
  const r = {};
  if (t) {
    const s = Object.keys(t);
    for (let o = 0; o < s.length; o++) {
      const a = s[o], c = t[a];
      c === "" && xi(a) || i.has(a.toLowerCase()) || Hi(r, a, c);
    }
  }
  for (let s = 0; s < n.length; s++)
    Hi(r, n[s][0], n[s][1]);
  return r;
}
function Co(t, e) {
  return ei(
    t,
    (n) => Tr(n) || e.has(rt(n))
  );
}
function v(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
function h(t) {
  return typeof t == "string";
}
function K(t) {
  return typeof t == "function";
}
function Rr(t) {
  try {
    return JSON.parse(t.replace(/&quot;/g, '"'));
  } catch {
    return;
  }
}
function O(t) {
  return t == null ? !0 : typeof t == "string" ? t.length === 0 : typeof t == "object" ? Object.keys(t).length === 0 : !1;
}
function T(t, e) {
  return Object.prototype.hasOwnProperty.call(t, e) ? t[e] : void 0;
}
function Kt(t) {
  const e = Mr(), n = e ? e(t, "full") : t, i = n.indexOf("#"), r = i === -1 ? "" : n.slice(i);
  return (i === -1 ? n : n.slice(0, i)).split("?")[0] + r.split("?")[0];
}
function ti(t) {
  const e = Mr();
  return e ? e(t, "report") : t.split(/[?#]/)[0];
}
function Mr() {
  const t = window.mParticle;
  return t && typeof t._cleanUrl == "function" ? t._cleanUrl : void 0;
}
function se(t) {
  let e = 5381;
  for (let n = 0; n < t.length; n++)
    e = (e << 5) + e + t.charCodeAt(n), e = e & e;
  return e;
}
const P = "mp-rokt-kit", ji = "__rokt_ls_probe__";
function Wi() {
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
const Se = /* @__PURE__ */ new Map();
let Ze = null;
function Qt() {
  Se.forEach((t, e) => {
    t && !t() && Se.delete(e);
  }), Se.size || (Ze = null);
}
function So(t, e, n) {
  e === void 0 ? (Se.clear(), t && Se.set("", null)) : t ? Se.set(e, n ?? null) : Se.delete(e), Qt(), Se.size && !Ze && (Ze = { local: Wi(), session: Wi() });
}
function Lo() {
  return Qt(), Ze !== null;
}
const Re = () => (Qt(), Ze?.local ?? window.localStorage), ee = () => (Qt(), Ze?.session ?? window.sessionStorage);
function kn() {
  try {
    const t = Re();
    return t.setItem(ji, "1"), t.removeItem(ji), !0;
  } catch {
    return !1;
  }
}
function Jt(t, e = Re) {
  try {
    const n = e().getItem(t);
    return n === null ? null : JSON.parse(n);
  } catch {
    return null;
  }
}
function Dr(t, e, n = Re) {
  try {
    return n().setItem(t, JSON.stringify(e)), !0;
  } catch {
    return !1;
  }
}
function Rn(t, e = Re) {
  try {
    e().removeItem(t);
  } catch {
  }
}
function Vi() {
  Rn(P, () => window.localStorage), Rn(P, () => window.sessionStorage);
}
function ae(t, e, n = Re) {
  const i = Jt(t, n);
  return v(i) ? i[e] : void 0;
}
function le(t, e, n, i = Re) {
  const r = Jt(t, i), s = v(r) ? { ...r } : {};
  return s[e] = n, Dr(t, s, i);
}
function Nr(t, e, n) {
  Object.keys(e).length === 0 ? Rn(t, n) : Dr(t, e, n);
}
function me(t, e, n = Re) {
  const i = Jt(t, n);
  if (!v(i) || !(e in i))
    return;
  const r = { ...i };
  delete r[e], Nr(t, r, n);
}
function Te(t, e, n = Re) {
  const i = Jt(t, n);
  if (!v(i))
    return;
  const r = Object.keys(i).filter((o) => o.startsWith(e));
  if (r.length === 0)
    return;
  const s = { ...i };
  r.forEach((o) => delete s[o]), Nr(t, s, n);
}
const ni = "pageViews", xt = "utmParams", Ur = 25, Oo = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"];
function Fr(t) {
  return t.slice(-Ur);
}
function $i() {
  const t = ae(P, ni);
  return Array.isArray(t) ? t.filter(v).map(To) : [];
}
function To(t) {
  return {
    ...t,
    ...h(t.pageUrl) ? { pageUrl: Kt(t.pageUrl) } : {},
    ...h(t.canonicalUrl) ? { canonicalUrl: Kt(t.canonicalUrl) } : {}
  };
}
function ko(t) {
  const e = Fr(t);
  for (let n = 0; n < e.length; n++) {
    const i = e.slice(n);
    if (le(P, ni, i))
      return i.length;
  }
  return 0;
}
function Tt() {
  me(P, ni);
}
function Ro(t) {
  const e = Fr(t);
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
function Kr(t, e = !1) {
  return e || !!t && t.is_auto_page_view === !0;
}
function Mo(t, e, n = !1) {
  if (ae(P, xt) !== void 0)
    return;
  const i = Kr(e, n), r = new URLSearchParams(window.location.search), s = {};
  for (const a of Oo) {
    const c = i ? (e || {})[a] : r.get(a);
    h(c) && c && (s[a] = c);
  }
  if (Object.keys(s).length === 0)
    return;
  const o = Object.keys(s).join(", ");
  if (!le(P, xt, s)) {
    const a = kn() ? "quota" : "ls_unavailable";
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
function Do() {
  const t = ae(P, xt);
  return v(t) ? t : null;
}
function kt() {
  me(P, xt);
}
function No() {
  const e = document.querySelector('link[rel="canonical"]')?.href;
  if (e)
    return Kt(e);
}
const xr = "skip", Hr = [], Zt = "enc", Ht = ["email", "emailsha256", "email_sha256"], Bi = ["emailsha256", "email_sha256"];
function Gr(t) {
  return h(t) && t !== "" ? [...Ht, t.toLowerCase()] : Ht;
}
function Uo(t) {
  return h(t) && t !== "" ? [...Bi, t.toLowerCase()] : Bi;
}
function Ie(t, e) {
  const n = t.toLowerCase();
  return Gr(e).some(
    (i) => n === i || n === i + Zt
  );
}
function Fo(t, e) {
  const n = t.toLowerCase();
  return Uo(e).some(
    (i) => n === i || n === i + Zt
  );
}
function Ko(t, e) {
  const n = t.toLowerCase();
  return Gr(e).some((i) => n === i + Zt);
}
function jr(t, e) {
  return Object.keys(t).some(
    (n) => Ie(n, e) && !O(T(t, n))
  );
}
function Wr(t, e) {
  return Object.keys(t).some(
    (n) => Fo(n, e) && !O(T(t, n))
  );
}
const xo = 200, Ho = /^data-[a-z0-9_.-]{1,64}$/, Go = 8, jo = /^[\w$-]{1,64}$/, Wo = ["__proto__", "constructor", "prototype"];
function Vr(t) {
  if (!h(t))
    return !1;
  const e = t.split(".");
  return e.length <= Go && e.every((n) => jo.test(n) && !Wo.includes(n));
}
function Vo(t) {
  if (Vr(t))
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
function $r(t, e) {
  return e === void 0 ? void 0 : T(t, e.trim().toLowerCase());
}
function $o({ path: t, values: e }) {
  return $r(e, Vo(t));
}
function Br(t) {
  return h(t) && Ho.test(t);
}
function Yr(t) {
  if (!h(t) || t.trim() === "" || t.length > xo)
    return !1;
  try {
    return document.createDocumentFragment().querySelector(t), !0;
  } catch {
    return !1;
  }
}
function Bo({ selector: t, attribute: e, values: n }) {
  if (!Yr(t) || !Br(e))
    return;
  const i = document.querySelector(t);
  return $r(n, i ? i.getAttribute(e) ?? void 0 : void 0);
}
const Mn = {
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
}, Yo = /\b(?:gift cards?|store credit|rewards?|points?|balance|vouchers?|promo codes?|coupons?)\b/g, qo = 12;
function zo(t) {
  return t.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().replace(/[^a-z]+/g, " ").trim();
}
function st(t) {
  if (typeof t != "string" || t.length > 128)
    return;
  const e = zo(t).replace(Yo, " ").replace(/\s+/g, " ").trim();
  if (!e || e.split(" ").length > qo)
    return;
  const n = Object.keys(Mn).filter((r) => Mn[r].test(e)), i = n.filter((r) => r !== "card");
  return i.length === 1 ? i[0] : i.length === 0 && n.length === 1 ? n[0] : void 0;
}
function en(t) {
  return typeof t == "string" && Object.prototype.hasOwnProperty.call(Mn, t);
}
const Xo = "radio", Qo = ["button", "role", "wallet"], Jo = ["label", "aria_label", "test_id", "element_id", "element_name"], Zo = ["label", "aria_label"];
function ea(t) {
  return !!t.label && t.label_source !== "heading" || !!t.aria_label;
}
function ta(t) {
  if (!t)
    return;
  const e = String(t.checked), n = t.type === Xo;
  if (e === "false" || n && e !== "true" || t.type === "checkbox" || t.element === "link" || !n && t.type === void 0 && !Qo.includes(String(t.element)))
    return;
  const i = !n && ea(t) ? Zo : Jo;
  for (const r of i) {
    const s = st(t[r]);
    if (s && (n || s !== "card"))
      return s;
  }
}
function na(t) {
  if (en(t.family))
    return t.family;
  for (const e of Array.isArray(t.names) ? t.names : []) {
    const n = st(e);
    if (n)
      return n;
  }
}
const ia = ["paymenttype", "payment_type", "paymentmethod", "payment_method"];
function Dn(t) {
  return ia.includes(t.toLowerCase());
}
function qr(t) {
  return typeof t == "string" && t.trim() !== "";
}
function ra(t) {
  const e = t ? Object.keys(t).find(Dn) : void 0, n = e ? t[e] : void 0;
  return qr(n) ? st(n) ?? "other" : "absent";
}
const sa = 1, oa = 6e4, aa = /^[A-Za-z0-9._/-]{1,256}$/, ca = 10, la = 128, ua = /[&<>?#"']|[^!-~]/;
function Yi(t) {
  if (!Array.isArray(t) || t.length < 1 || t.length > ca)
    return !1;
  const e = /* @__PURE__ */ new Set();
  for (const n of t) {
    if (!h(n) || n === "" || n.length > la || ua.test(n))
      return !1;
    const i = n.toLowerCase();
    if (e.has(i))
      return !1;
    e.add(i);
  }
  return !0;
}
function R(t) {
  return t.length > 1 && t.endsWith("/") ? t.slice(0, -1) : t;
}
function ht(t, e) {
  const n = R(t), i = R(e);
  if (!n.includes("*"))
    return n === i;
  const r = n.split("/"), s = i.split("/");
  return r.length !== s.length ? !1 : r.every(
    (o, a) => o === "*" ? s[a] !== "" : o === s[a]
  );
}
function Nt(t, e) {
  const n = R(t).split("/"), i = R(e).split("/");
  return n.length !== i.length ? !1 : n.every((r, s) => {
    const o = i[s];
    return r === o ? !0 : r === "*" ? o !== "" : o === "*" ? r !== "" : !1;
  });
}
function da(t) {
  if (!h(t) || !t.startsWith("/") || t.includes("?") || t.includes("#") || /\s/.test(t))
    return !1;
  const e = R(t);
  if (e === "/")
    return !1;
  const n = e.split("/").slice(1);
  return n.every((i) => i !== "" && (!i.includes("*") || i === "*")) && n.some((i) => i !== "*");
}
function ne(t) {
  return t.targetPagePathnames !== void 0;
}
function fa(t) {
  if (!(!t || t.targetPagePathnames === void 0 || t.targetPageId === void 0))
    return {
      key: t.targetPageIdentifier,
      kind: "pathname",
      pageId: t.targetPageId
    };
}
function H(t) {
  return Array.isArray(t) && t.every(h);
}
function ga(t) {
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
const zr = ["DesktopWeb", "MobileWeb"], ha = 50;
function pa(t, e) {
  if (!Array.isArray(t) || t.length === 0 || !t.every((r) => H(r) && r.length >= 2 && r.every(he)))
    return !1;
  const n = t.flat();
  if (n.length > ha || new Set(n).size !== n.length)
    return !1;
  const i = H(e) ? e.map((r) => r.toLowerCase()) : [];
  return !n.some((r) => i.includes(r.toLowerCase()));
}
const ma = 10, _a = 256, ya = ["commit", "checkoutStep"];
function va(t) {
  if (!v(t))
    return !1;
  const e = ya.filter((n) => t[n] !== void 0);
  return e.length > 0 && e.every((n) => {
    const i = t[n];
    return H(i) && i.length > 0 && i.length <= ma && i.every((r) => r.trim() !== "" && r.length <= _a);
  });
}
const Ia = 10, Ea = 128, Pa = /[&<>]|[^ -~]/;
function Aa(t) {
  if (!v(t))
    return !1;
  const e = t.commit;
  return H(e) && e.length > 0 && e.length <= Ia && e.every(
    (n) => n.trim() !== "" && n.length <= Ea && !Pa.test(n)
  );
}
function Xr(t) {
  return v(t) && Object.keys(t).length > 0 && Object.entries(t).every(
    ([e, n]) => e !== "" && e === e.trim().toLowerCase() && he(n)
  );
}
function wa(t) {
  return v(t) && Vr(t.path) && Xr(t.values);
}
function ba(t) {
  return v(t) && Yr(t.selector) && Br(t.attribute) && Xr(t.values);
}
const Ca = ["paymenttype", "paymentmethod", "rawpaymenttype", "cardtype"];
function qi(t) {
  if (he(t))
    return !0;
  if (!v(t))
    return !1;
  const { byClientType: e, byHostname: n, byPaymentPick: i, skipRemembered: r, skipValues: s, matchGroups: o, matchPaymentFamily: a } = t, { byPageValue: c, byPageAttribute: u, matchUnsent: l, byLastArrival: d } = t;
  if (t.value !== void 0 && !he(t.value) || d !== void 0 && (!H(d) || d.length === 0 || !d.every(he)) || c !== void 0 && !wa(c) || u !== void 0 && !ba(u) || e !== void 0 && (!v(e) || !Object.entries(e).every(
    ([f, g]) => zr.includes(f) && he(g)
  )) || n !== void 0 && (!v(n) || !Object.entries(n).every(
    ([f, g]) => f !== "" && f === f.toLowerCase() && he(g)
  )) || i !== void 0 && (!v(i) || Object.keys(i).length === 0 || !Object.entries(i).every(
    ([f, g]) => en(f) && he(g)
  )) || r !== void 0 && typeof r != "boolean" || a !== void 0 && typeof a != "boolean" || l !== void 0 && (typeof l != "boolean" || l && a === !0) || s !== void 0 && (!H(s) || s.length === 0 || !s.every(he)))
    return !1;
  if (H(s)) {
    const f = s.map((p) => p.toLowerCase());
    if ([
      t.value,
      ...Object.values(e ?? {}).filter((p) => p !== xr),
      ...Object.values(n ?? {}),
      ...Object.values(i ?? {}),
      ...d ?? [],
      ...Object.values(c?.values ?? {}),
      ...Object.values(u?.values ?? {})
    ].some((p) => h(p) && f.includes(p.toLowerCase())))
      return !1;
  }
  return o !== void 0 && !pa(o, s) ? !1 : t.value !== void 0 || e !== void 0 || n !== void 0 || i !== void 0;
}
function ii(t) {
  return he(t) && !/\s/.test(t) && !Array.from(t).some(
    (e) => e.charCodeAt(0) < 32 || e.charCodeAt(0) >= 127 && e.charCodeAt(0) <= 159
  );
}
function Sa(t, e) {
  return v(t) && Object.keys(t).length > 0 && Object.entries(t).every(([n, i]) => e(n) && ii(i));
}
function La(t) {
  if (!v(t))
    return !1;
  const { byPaymentPick: e, byHostname: n, byClientType: i } = t, s = [
    [e, en],
    [n, (o) => o !== "" && o === o.toLowerCase()],
    [i, (o) => zr.includes(o)]
  ].filter(([o]) => o !== void 0);
  return s.length > 0 && s.every(([o, a]) => Sa(o, a));
}
function Nn(t) {
  const e = t.alternateTargetPageIdentifiers;
  return [
    t.targetPageIdentifier,
    ...Object.values(e?.byPaymentPick ?? {}),
    ...Object.values(e?.byHostname ?? {}),
    ...Object.values(e?.byClientType ?? {})
  ];
}
function zi(t, e, n = "entry") {
  if (!v(e))
    return "not an object";
  const { pathname: i, pathnames: r, targetPageIdentifier: s, attributeKeys: o, optionalAttributeKeys: a, identityKeys: c, dispatchDelayMs: u } = e, { triggerEventNames: l, releaseHoldOnRouteChange: d, readEmailInput: f, cartIntent: g, cartUserAttribute: p } = e, { checkoutStepIntent: y, intentSelectors: _, intentLabels: I, hosts: k, targetPagePathnames: C, targetPageId: A } = e, { targetPageQueryInclude: b, targetPageQueryExclude: m } = e, E = e.preselectAttributeOverrides, w = e.preselectAttributeDefaults !== void 0 ? e.preselectAttributeDefaults : E, M = e.widenedOptionalAttributeKeys, { targetPageIdentifierAttribute: D } = e, x = e.alternateTargetPageIdentifiers;
  if (e.accountId !== void 0 && e.accountId !== t)
    return "accountId";
  if (!h(i) || !i.startsWith("/"))
    return "pathname";
  if (r !== void 0 && (!H(r) || r.length === 0 || !r.every((S) => S.startsWith("/"))))
    return "pathnames";
  if (!h(s) || s === "")
    return "targetPageIdentifier";
  if (D !== void 0 && (!h(D) || D.trim() === "" || Jn(D.trim())))
    return "targetPageIdentifierAttribute";
  if (x !== void 0 && (D !== void 0 || !La(x)))
    return "alternateTargetPageIdentifiers";
  if (!H(o) || o.length === 0)
    return "attributeKeys";
  if (a !== void 0 && (!H(a) || !a.every((S) => o.includes(S))))
    return "optionalAttributeKeys";
  if (M !== void 0 && (!H(M) || !M.every((S) => o.includes(S))))
    return "widenedOptionalAttributeKeys";
  if (c !== void 0 && (!H(c) || c.length === 0 || !c.every((S) => o.includes(S))))
    return "identityKeys";
  if (H(M) && M.length > 0) {
    const S = (H(a) ? a : []).concat(M).map((Y) => Y.toLowerCase());
    if (!H(c) || c.some((Y) => S.includes(Y.toLowerCase())))
      return "identityKeys";
  }
  if (u !== void 0 && (!Number.isInteger(u) || u < 0 || u > oa))
    return "dispatchDelayMs";
  if (d !== void 0 && typeof d != "boolean")
    return "releaseHoldOnRouteChange";
  if (y !== void 0 && typeof y != "boolean")
    return "checkoutStepIntent";
  if (g !== void 0 && typeof g != "boolean")
    return "cartIntent";
  if (_ !== void 0 && !va(_))
    return "intentSelectors";
  if (I !== void 0 && (g === !0 || !Aa(I)))
    return "intentLabels";
  if (k !== void 0 && (!H(k) || k.length === 0 || !k.every(ga)))
    return "hosts";
  if (n === "entry") {
    if (C !== void 0)
      return "targetPagePathnames";
    if (A !== void 0)
      return "targetPageId";
    if (b !== void 0)
      return "targetPageQueryInclude";
    if (m !== void 0)
      return "targetPageQueryExclude";
  } else {
    if (!aa.test(s))
      return "targetPageIdentifier";
    if (!H(C) || C.length === 0 || !C.every(da) || D !== void 0 || x !== void 0)
      return "targetPagePathnames";
    if (k === void 0)
      return "hosts";
    if (!ii(A))
      return "targetPageId";
    if (n === "pathnameTarget") {
      if (b !== void 0)
        return "targetPageQueryInclude";
      if (m !== void 0)
        return "targetPageQueryExclude";
    } else {
      if (b === void 0 && m === void 0 || b !== void 0 && !Yi(b))
        return "targetPageQueryInclude";
      if (m !== void 0 && !Yi(m))
        return "targetPageQueryExclude";
      if (b !== void 0 && m !== void 0) {
        const Y = m.map((G) => G.toLowerCase());
        if (b.some((G) => {
          const _e = G.toLowerCase();
          return Y.some((Ne) => _e.includes(Ne));
        }))
          return "targetPageQueryExclude";
      }
    }
    const S = H(r) ? [i, ...r] : [i];
    if (C.some(
      (Y) => S.some((G) => Nt(Y, G))
    ))
      return "targetPagePathnames";
  }
  const ce = o.includes("email") ? "email" : !o.some((S) => S.toLowerCase() === "email") && o.includes("emailsha256") ? "emailsha256" : void 0;
  if (f !== void 0 && (typeof f != "boolean" || ce === void 0 || // The runtime matches optional keys in any casing, so an 'Email' key would make email optional too.
  [a, M].some(
    (S) => H(S) && S.some((Y) => Y.toLowerCase() === ce)
  ) || // A default makes its key optional too, and would send a guessed email as the shopper's.
  v(w) && Object.keys(w).some((S) => S.toLowerCase() === ce)))
    return "readEmailInput";
  if (e.preselectAttributeDefaults !== void 0 && E !== void 0)
    return "preselectAttributeDefaults";
  let $;
  if (w !== void 0) {
    const S = e.preselectAttributeDefaults !== void 0 ? "preselectAttributeDefaults" : "preselectAttributeOverrides";
    if (!v(w))
      return S;
    const Y = (H(c) ? c : []).map((j) => j.toLowerCase()), G = ([j, fe]) => qi(fe) && o.includes(j) && !Ie(j) && !Y.includes(j.toLowerCase()) && (!v(fe) || fe.byLastArrival === void 0 || Ca.includes(rt(j))), _e = ([j, fe]) => qi(fe) && o.includes(j) && Ie(j) && !["email", "emailsha256"].includes(j.toLowerCase()) && !Y.includes(j.toLowerCase()), Ne = ([j, fe]) => E !== void 0 && h(fe) && o.includes(j) && !(H(c) && c.includes(j)), ye = Object.entries(w);
    if (!ye.every(
      (j) => G(j) || _e(j) || Ne(j)
    ))
      return S;
    $ = Object.fromEntries(ye.filter(G));
  }
  if (l !== void 0 && (!H(l) || l.length === 0 || l.some((S) => S === "")))
    return "triggerEventNames";
  const B = { accountId: t, pathname: i, targetPageIdentifier: s, attributeKeys: o }, X = (S, Y, G) => G.forEach((_e) => {
    S[_e] !== void 0 && (Y[_e] = S[_e]);
  });
  return X(e, B, ["pathnames"]), D !== void 0 && (B.targetPageIdentifierAttribute = D.trim()), x !== void 0 && (B.alternateTargetPageIdentifiers = {}, X(x, B.alternateTargetPageIdentifiers, [
    "byPaymentPick",
    "byHostname",
    "byClientType"
  ])), X(e, B, [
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
  ]), n === "pathnameTarget" ? X(e, B, ["targetPagePathnames", "targetPageId"]) : n === "queryPathnameTarget" && X(e, B, [
    "targetPagePathnames",
    "targetPageId",
    "targetPageQueryInclude",
    "targetPageQueryExclude"
  ]), $ !== void 0 && (B.preselectAttributeDefaults = $), X(e, B, ["triggerEventNames", "cartIntent"]), g === !0 && h(p) && p !== "" && (B.cartUserAttribute = p), B;
}
function Oa(t, e) {
  const n = Rr(e);
  if (n === void 0)
    return { error: "invalid JSON" };
  if (!v(n))
    return { error: "not an object" };
  if (n.schemaVersion !== sa)
    return { error: "schemaVersion" };
  if (!Array.isArray(n.entries))
    return { error: "entries" };
  if (n.pathnameTargets !== void 0 && !Array.isArray(n.pathnameTargets))
    return { error: "pathnameTargets" };
  if (n.queryPathnameTargets !== void 0 && !Array.isArray(n.queryPathnameTargets))
    return { error: "queryPathnameTargets" };
  const i = [], r = /* @__PURE__ */ new Set();
  for (let l = 0; l < n.entries.length; l++) {
    const d = zi(t, n.entries[l], "entry");
    if (h(d))
      return { error: `entry ${l + 1} ${d}` };
    const f = Nn(d);
    if (f.some((g) => r.has(g)))
      return { error: `entry ${l + 1} targetPageIdentifier` };
    f.forEach((g) => r.add(g)), i.push(d);
  }
  const s = [], o = (l, d) => {
    const f = [];
    for (let g = 0; g < l.length; g++) {
      const p = zi(t, l[g], d);
      if (h(p))
        return `${d} ${g + 1} ${p}`;
      const y = Nn(p);
      if (y.some((_) => r.has(_)))
        return `${d} ${g + 1} targetPageIdentifier`;
      if (p.targetPagePathnames && p.hosts) {
        const _ = p.hosts, I = p.targetPagePathnames, k = p.pathnames ? [p.pathname, ...p.pathnames] : [p.pathname];
        if (s.some(
          (b) => b.targetPagePathnames !== void 0 && b.hosts !== void 0 && b.hosts.some((m) => _.includes(m)) && b.targetPagePathnames.some(
            (m) => I.some((E) => Nt(m, E))
          )
        ))
          return `${d} ${g + 1} targetPagePathnames`;
        if (d === "queryPathnameTarget" && s.some((m) => m.hosts === void 0 || !m.hosts.some((w) => _.includes(w)) ? !1 : (m.pathnames ? [m.pathname, ...m.pathnames] : [m.pathname]).some(
          (w) => k.some((M) => Nt(w, M))
        )))
          return `${d} ${g + 1} pathname`;
        if (i.some((b) => b.hosts === void 0 || b.hosts.some((w) => _.includes(w)) ? (b.pathnames ? [b.pathname, ...b.pathnames] : [b.pathname]).some(
          (w) => k.some((M) => Nt(w, M))
        ) : !1))
          return `${d} ${g + 1} pathname`;
      }
      y.forEach((_) => r.add(_)), s.push(p), f.push(p);
    }
    return f;
  };
  let a;
  if (n.pathnameTargets !== void 0) {
    const l = o(n.pathnameTargets, "pathnameTarget");
    if (h(l))
      return { error: l };
    a = l;
  }
  let c;
  if (n.queryPathnameTargets !== void 0) {
    const l = o(n.queryPathnameTargets, "queryPathnameTarget");
    if (h(l))
      return { error: l };
    c = l;
  }
  const u = { entries: i };
  return a !== void 0 && (u.pathnameTargets = a), c !== void 0 && (u.queryPathnameTargets = c), u;
}
const Ta = 6e4, ri = "activePreselect:";
function ka(t) {
  return v(t) && typeof t.expiresAt == "number" && typeof t.attributesDigest == "number";
}
function Ra(t, e) {
  return `${ri}${t}:${e}`;
}
function Je(t) {
  const e = ae(P, t, ee);
  return ka(e) && e.expiresAt > Date.now() ? e : null;
}
function Ma(t, e, n = !1) {
  le(
    P,
    t,
    { expiresAt: Date.now() + Ta, attributesDigest: e, ...n ? { byEvent: !0 } : {} },
    ee
  );
}
function Da(t, e, n) {
  const i = Je(t);
  i && i.attributesDigest !== n || (e && e.expiresAt > Date.now() ? le(P, t, e, ee) : me(P, t, ee));
}
function Rt(t) {
  Te(
    P,
    `${ri}${t}:`,
    ee
  );
}
function Na() {
  Te(P, ri);
}
const Ua = 5 * 6e4, Qr = "pendingPreselect:";
function Fa(t) {
  return v(t) && typeof t.expiresAt == "number" && h(t.pathname) && h(t.identifier) && v(t.attributes) && h(t.mpid);
}
function si(t) {
  return `${Qr}${t}`;
}
function tn(t) {
  const e = si(t), n = ae(P, e, ee);
  return Fa(n) ? n.expiresAt <= Date.now() ? (me(P, e, ee), null) : n : null;
}
function Xi(t, e, n, i, r, s = !1) {
  return le(
    P,
    si(t),
    {
      expiresAt: Date.now() + Ua,
      pathname: e,
      identifier: n,
      attributes: i,
      mpid: r,
      ...s ? { byEvent: !0 } : {}
    },
    ee
  );
}
function pe(t) {
  me(P, si(t), ee);
}
function Ka() {
  Te(P, Qr);
}
const Jr = "preselectArrival:", Zr = "preselectTriggerAnyTab:", nn = "preselectCartAdd:", es = "preselectTargetPath:", ts = "preselectCartArrival:", xa = 30 * 6e4, Gt = 30 * 6e4, Ha = 10080 * 6e4, Ga = 10080 * 6e4, Un = ["commit", "wallet", "frame", "checkout_step", "cart"], ja = [
  "triggeredAt",
  "identitySeenAt",
  "firedAt",
  "firedDigest",
  "arrivedAt",
  "nearMissAt",
  "paymentPickAt"
], Wa = ["paymentPick", "paymentAtFire"];
function ue(t, e) {
  return `${Jr}${t}:${e}`;
}
function ns(t, e) {
  return `${Zr}${t}:${e}`;
}
function At(t) {
  const e = ae(P, t, ee), n = {};
  if (!v(e))
    return n;
  for (const i of ja)
    typeof e[i] == "number" && (n[i] = e[i]);
  typeof e.intentAt == "number" && Un.includes(e.intentKind) && (n.intentAt = e.intentAt, n.intentKind = e.intentKind);
  for (const i of Wa)
    en(e[i]) && (n[i] = e[i]);
  return n.firedAt !== void 0 && e.firedByCart === !0 && (n.firedByCart = !0), n;
}
function $e(t, e) {
  return le(P, t, e, ee);
}
function Me(t) {
  const e = At(t);
  return e.arrivedAt === void 0 ? e : e.paymentPick !== void 0 && e.paymentPickAt !== void 0 && e.paymentPickAt > e.arrivedAt ? { paymentPick: e.paymentPick, paymentPickAt: e.paymentPickAt } : {};
}
function Va(t, e, n) {
  const i = ue(t, e), r = Me(i), s = Date.now();
  $e(i, {
    ...r,
    triggeredAt: r.triggeredAt ?? s,
    ...n ? { identitySeenAt: r.identitySeenAt ?? s } : {}
  }), le(P, ns(t, e), {
    triggeredAt: s
  });
}
function $a(t, e) {
  const n = ae(P, ns(t, e));
  return !v(n) || typeof n.triggeredAt != "number" ? !1 : de(n.triggeredAt, xa);
}
function Ba(t, e, n) {
  const i = `${nn}${t}`, r = ae(P, i), s = v(r) ? r.addedAt ?? r.forgottenAt : void 0;
  typeof s == "number" && e <= s || le(P, i, { addedAt: e, mpid: n });
}
function Ya(t, e) {
  const n = `${nn}${t}`, i = ae(P, n);
  if (!v(i))
    return !1;
  const r = typeof i.addedAt == "number" ? i.addedAt : void 0, s = r ?? i.forgottenAt;
  return typeof s != "number" ? !1 : de(s, Ha) ? r !== void 0 && e !== null && i.mpid === e : (me(P, n), !1);
}
function qa(t, e) {
  const n = `${nn}${t}`;
  e ? le(P, n, { forgottenAt: Date.now() }) : me(P, n);
}
function za(t, e) {
  const n = ue(t, e), i = At(n);
  i.arrivedAt !== void 0 || i.nearMissAt !== void 0 || $e(n, { ...i, nearMissAt: Date.now() });
}
function Xa(t, e, n, i = !1, r) {
  const s = ue(t, e), o = Me(s), a = o.firedAt !== void 0 && de(o.firedAt) ? {
    firedAt: o.firedAt,
    ...o.firedDigest !== void 0 ? { firedDigest: o.firedDigest } : {},
    ...o.firedByCart ? { firedByCart: !0 } : {},
    ...o.paymentAtFire !== void 0 ? { paymentAtFire: o.paymentAtFire } : {}
  } : void 0, c = r !== void 0 ? r ?? void 0 : o.paymentPick !== void 0 && o.paymentPickAt !== void 0 && de(o.paymentPickAt) ? o.paymentPick : void 0;
  return $e(
    s,
    is(o, {
      firedAt: a && !(a.firedByCart && !i) ? a.firedAt : Date.now(),
      firedDigest: n,
      ...i ? { firedByCart: !0 } : {},
      paymentAtFire: c
    })
  ), a;
}
function Qa(t, e, n, i) {
  const r = ue(t, e), s = Me(r);
  s.firedAt === void 0 || s.firedDigest !== i || $e(r, is(s, n));
}
function is(t, e) {
  const n = { ...t };
  return delete n.firedAt, delete n.firedDigest, delete n.firedByCart, delete n.paymentAtFire, e ? {
    ...n,
    firedAt: e.firedAt,
    ...e.firedDigest !== void 0 ? { firedDigest: e.firedDigest } : {},
    ...e.firedByCart ? { firedByCart: !0 } : {},
    ...e.paymentAtFire !== void 0 ? { paymentAtFire: e.paymentAtFire } : {}
  } : n;
}
function Ja(t, e) {
  const n = Me(ue(t, e));
  return n.triggeredAt === void 0 ? !1 : de(n.triggeredAt);
}
function Fn(t, e, n, i = !1) {
  const r = Me(ue(t, e));
  return r.firedAt === void 0 || i && r.firedByCart || n !== void 0 && r.firedDigest !== void 0 && r.firedDigest !== n ? !1 : de(r.firedAt);
}
function Za(t, e, n, i) {
  const r = ue(t, e), s = Me(r);
  if (s.intentAt !== void 0 && s.intentKind !== void 0 && de(s.intentAt)) {
    const o = Un.indexOf(s.intentKind), a = Un.indexOf(n);
    if (o < a || o === a && s.intentAt >= i)
      return;
  }
  $e(r, { ...s, intentAt: i, intentKind: n });
}
function de(t, e = Gt) {
  const n = Date.now() - t;
  return n >= 0 && n < e;
}
function ec(t, e, n, i) {
  const r = ue(t, e), s = At(r);
  s.arrivedAt !== void 0 && i <= s.arrivedAt || s.paymentPickAt !== void 0 && s.paymentPickAt > i || $e(r, { ...s, paymentPick: n, paymentPickAt: i });
}
function tc(t, e) {
  const n = Me(ue(t, e));
  return n.firedAt !== void 0 && de(n.firedAt) ? n.paymentAtFire : void 0;
}
function Qi(t, e, n) {
  const i = Me(ue(t, e));
  return i.paymentPick !== void 0 && i.paymentPickAt !== void 0 && de(i.paymentPickAt) && (n === void 0 || i.paymentPickAt >= n) ? i.paymentPick : void 0;
}
function nc(t, e) {
  const n = ue(t, e), i = At(n);
  if (i.arrivedAt !== void 0)
    return;
  const r = { ...i, arrivedAt: Date.now() };
  if (delete r.paymentPick, delete r.paymentPickAt, !!$e(n, r))
    return i;
}
function rs(t, e) {
  return `${ts}${t}:${e}`;
}
function ic(t, e, n, i) {
  const r = rs(t, e);
  if (n === void 0 || i === null) {
    me(P, r, ee);
    return;
  }
  le(
    P,
    r,
    { arrivedAt: Date.now(), cartDigest: n, mpid: i },
    ee
  );
}
function rc(t, e, n, i) {
  const r = ae(
    P,
    rs(t, e),
    ee
  );
  if (!v(r) || typeof r.arrivedAt != "number" || r.cartDigest !== n || i === null || r.mpid !== i)
    return !1;
  const { firedAt: s } = At(ue(t, e)), o = ae(P, `${nn}${t}`), a = v(o) && typeof o.addedAt == "number" && o.mpid === i ? o.addedAt : void 0;
  return de(r.arrivedAt) && !(s !== void 0 && s >= r.arrivedAt) && !(a !== void 0 && a >= r.arrivedAt);
}
function sc(t, e, n) {
  le(P, `${es}${t}:${e}`, {
    pathDigest: n,
    learnedAt: Date.now()
  });
}
function oc(t, e, n) {
  const i = ae(
    P,
    `${es}${t}:${e}`
  );
  return !v(i) || i.pathDigest !== n || typeof i.learnedAt != "number" ? !1 : de(i.learnedAt, Ga);
}
function Mt(t) {
  Te(
    P,
    `${Jr}${t}:`,
    ee
  ), Te(
    P,
    `${ts}${t}:`,
    ee
  ), Te(P, `${Zr}${t}:`);
}
function jt(t, e, n = {}) {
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
function rn(t) {
  return t === void 0 ? {} : { since_trigger_ms: Date.now() - t };
}
const ss = /^[^\s@]+@[^\s@]+\.(?:[a-zA-Z]{2,}|xn--[a-zA-Z0-9-]+|[^\s@.\x00-\x7F]{2,})$/, os = 254;
function vt(t) {
  return t.length <= os && ss.test(t);
}
const Ce = /* @__PURE__ */ new WeakSet(), xe = /* @__PURE__ */ new WeakSet(), Le = /* @__PURE__ */ new WeakMap(), Xe = /* @__PURE__ */ new WeakSet(), Oe = /* @__PURE__ */ new WeakSet(), Kn = /* @__PURE__ */ new WeakSet(), Ji = /* @__PURE__ */ new WeakSet();
function Wt(t) {
  if (!(t instanceof HTMLInputElement)) return !1;
  const e = t.type;
  return e === "text" || e === "email" || t.getAttribute("autocomplete") === "email" && e !== "hidden" && e !== "password";
}
function ac(t) {
  return t.type === "email" || t.getAttribute("autocomplete") === "email";
}
function cc(t, e) {
  const n = t.trim();
  if (vt(n))
    return { digest: se(n), length: n.length, mpid: e };
}
function lc(t, e, n) {
  const i = Le.get(t);
  if (!i || i.mpid !== n) return !1;
  const r = e.trim();
  return r.length === i.length && se(r) === i.digest;
}
function xn(t, e = !1, n = null) {
  const i = t.target;
  if (!(i instanceof HTMLInputElement)) return;
  if (t.type === "blur" || t.type === "focusout") {
    if (t.isTrusted !== !0) return;
    !Wt(i) || !xe.has(i) ? (Ce.delete(i), xe.delete(i), Le.delete(i), Xe.delete(i), Oe.delete(i)) : Ce.has(i) || Oe.add(i);
    return;
  }
  const r = !Ji.has(t);
  if (Ji.add(t), t.isTrusted !== !0) {
    Kn.add(i), Ce.delete(i), xe.delete(i), Le.delete(i), Xe.delete(i), Oe.delete(i);
    return;
  }
  if (r && Kn.delete(i), !Wt(i)) {
    Ce.delete(i), xe.delete(i), Le.delete(i), Xe.delete(i), Oe.delete(i);
    return;
  }
  if (r)
    if (Xe.add(i), Oe.delete(i), i.addEventListener("input", xn, !0), i.addEventListener("change", xn, !0), t.type === "change") {
      Ce.add(i), xe.add(i);
      const s = e === !0 && ac(i) ? cc(i.value, n) : void 0;
      s ? Le.set(i, s) : Le.delete(i);
    } else
      Ce.delete(i);
}
function as(t) {
  return Wt(t) && (t.type === "email" || t.getAttribute("autocomplete") === "email" || vt(t.value.trim()));
}
function cs(t) {
  return !vt(t.trim());
}
function uc(t) {
  return t.type === "email" || t.getAttribute("autocomplete") === "email" || t.value.includes("@");
}
function dc(t) {
  return uc(t) || xe.has(t) && !Ce.has(t) && !(Oe.has(t) && t !== document.activeElement);
}
function ls(t, e = null) {
  const n = /* @__PURE__ */ new Map(), i = [];
  let r = 0, s = !1;
  document.querySelectorAll("input").forEach((c) => {
    if (!Wt(c)) return;
    let u, l = Ce.has(c);
    !l && xe.has(c) && Oe.has(c) && Le.has(c) && c !== document.activeElement && (u = c.value, l = lc(c, u, e), l || (Oe.delete(c), Le.delete(c)));
    const d = Xe.has(c);
    if (!l) {
      d && dc(c) && (r += 1), t && i.push(c);
      return;
    }
    const f = (u !== void 0 ? u : c.value).trim();
    vt(f) ? n.has(f.toLowerCase()) || n.set(f.toLowerCase(), f) : f.length > os && ss.test(f) && (s = !0);
  });
  const o = n.size > 0 && (r > 0 || s);
  let a;
  return t && !o && n.size === 0 && i.forEach((c) => {
    const u = c.value.trim();
    vt(u) && (Kn.has(c) ? a = "untrusted_fill" : a !== "untrusted_fill" && (Xe.has(c) || c === document.activeElement ? a = "uncommitted_fill" : a !== "uncommitted_fill" && (a = "unseen_fill")));
  }), { emails: n, ambiguous: o, unfilled: a };
}
function oi(t = null) {
  const { emails: e, ambiguous: n } = ls(!1, t);
  return e.size === 1 && !n ? e.values().next().value : void 0;
}
const us = "emailsha256", fc = /^[0-9a-f]{64}$/, Zi = /* @__PURE__ */ new WeakMap(), sn = {};
function on(t) {
  const e = Zi.get(t) ?? {};
  return Zi.set(t, e), e;
}
function ds(t = sn) {
  const e = on(t);
  e.held = void 0, e.hashing = void 0;
}
function gc(t, e = sn) {
  const n = on(e);
  n.held && n.held.user !== t && (n.held = void 0), n.hashing && n.hashing.user !== t && (n.hashing = void 0);
}
function ai(t, e, n = sn) {
  const i = on(n).held;
  return i?.id === se(t.toLowerCase()) && i.user === e ? i.hash : void 0;
}
function hc(t, e, n, i, r = sn) {
  const s = t.toLowerCase(), o = se(s), a = on(r);
  if (ai(s, e, r))
    return a.hashing = void 0, !1;
  if (a.hashing?.id === o && a.hashing.user === e)
    return a.hashing.waiters.push(i), !0;
  const c = { id: o, user: e, waiters: [i] };
  a.hashing = c;
  const u = (l) => {
    if (a.hashing !== c) return;
    a.hashing = void 0;
    const d = c.waiters.filter((f) => f.keep());
    typeof l == "string" && fc.test(l) && d.length > 0 && (a.held = { id: o, user: e, hash: l }, d.forEach((f) => f.onHashed()));
  };
  return Promise.resolve().then(() => n(s)).then(u, () => u(void 0)), !0;
}
function an(t) {
  const e = N(t.filteredUser), n = t.getCurrentUser();
  return e !== null && N(n) === e && n?.isLoggedIn?.() === !0;
}
function It(t) {
  if (!t?.getUserIdentities)
    return [];
  const e = t.getUserIdentities().userIdentities;
  return e ? Object.keys(e).filter((n) => {
    const i = e[n];
    return h(i) && i.length > 0;
  }).sort() : [];
}
function te(t) {
  return It(t).length > 0;
}
function Vt(t) {
  return t.length > 0 ? t.join(",") : "none";
}
function N(t) {
  const e = t?.getMPID?.();
  return e == null ? null : String(e);
}
function He(t) {
  return !t.isTargetingDisabled() && t.isPreselectionPrivacyAllowed() && t.isForwardingAllowed();
}
function ci(t) {
  return !t.isTargetingDisabled() && t.isPreselectionPrivacyAllowed() && t.isKitReady() && t.isPreselectionEnabled();
}
function li(t) {
  return t.isCheckoutIntentActive() && t.isPreselectionPrivacyAllowed();
}
function cn(t) {
  return li(t) && !t.isLinkIntentWithheld();
}
function U(t, e, n, i) {
  t.logPlacementDiagnostic(jt(e, n, i));
}
const Hn = /* @__PURE__ */ new Map(), Gn = /* @__PURE__ */ new Map(), W = [], $t = /* @__PURE__ */ new Map();
function pc(t, e) {
  Hn.delete(t), Gn.delete(t);
  const n = `${t}:`;
  for (const r of $t.keys())
    r.startsWith(n) && $t.delete(r);
  if (!e)
    return;
  const i = Oa(t, e);
  if ("error" in i)
    return i.error;
  Hn.set(t, i.entries), Gn.set(t, [
    ...i.pathnameTargets ?? [],
    ...i.queryPathnameTargets ?? []
  ]);
}
function mc(t) {
  return Hn.get(t) ?? Hr.filter((e) => e.accountId === t);
}
function fs(t) {
  const e = Gn.get(t);
  return e !== void 0 ? e : Hr.filter((n) => n.accountId === t && ne(n));
}
function ie(t) {
  const e = mc(t), n = fs(t);
  if (n.length === 0)
    return e.filter((s) => !ne(s));
  const i = new Set(n), r = [];
  for (const s of e)
    (!ne(s) || i.delete(s)) && r.push(s);
  return i.size === 0 ? r : [...r, ...i];
}
function gs(t) {
  return t.pathnames ? [t.pathname, ...t.pathnames] : [t.pathname];
}
function hs(t, e) {
  return gs(t).find((n) => ht(n, e));
}
function ps(t, e) {
  return hs(t, e) !== void 0;
}
function _c(t, e) {
  const n = R(t).toLowerCase(), i = R(e).toLowerCase().split("/"), r = n.split("/").length;
  return ht(n, i.join("/")) || ht(n, ["", ...i.slice(2)].join("/")) || i.length > r && ht(n, i.slice(0, r).join("/"));
}
function wt(t) {
  return ie(t).filter((e) => e.cartIntent === !0);
}
function ot(t, e = window.location.hostname) {
  return !ne(t) || t.hosts !== void 0 && t.hosts.includes(e.toLowerCase());
}
function yc(t, e) {
  const n = e.toLowerCase();
  return !t.hosts || t.hosts.some((i) => i.toLowerCase() === n);
}
function V(t, e, n = window.location.hostname) {
  if (!t)
    return;
  let i;
  for (const r of ie(t))
    if (!(!ps(r, e) || !ot(r, n))) {
      if (ne(r))
        return r;
      if (!i) {
        if (yc(r, n))
          return r;
        i = r;
      }
    }
  return i;
}
function vc(t, e) {
  const n = new Set(
    Object.keys(e).filter((r) => !O(e[r])).map((r) => r.toLowerCase())
  ), i = {};
  for (const r of Object.keys(t))
    n.has(r.toLowerCase()) || (i[r] = t[r]);
  for (const r of Object.keys(e))
    O(e[r]) || (i[r] = e[r]);
  return i;
}
function ms(t) {
  return !!t && ie(t).some((e) => e.targetPageIdentifierAttribute !== void 0);
}
function pt(t, e) {
  if (!(!t || e === void 0))
    return ie(t).find((n) => n.targetPageIdentifier === e);
}
function Ut(t) {
  return t ? ie(t).length > 0 : !1;
}
function Ic(t) {
  return !!t && ie(t).some((e) => e.readEmailInput === !0);
}
const Ec = "preselectLastArrival:", Pc = 720 * 60 * 6e4;
function _s(t, e, n) {
  return `${ys(t, e)}${ui(n.toLowerCase())}`;
}
function ys(t, e) {
  return `${vs(t)}${ui(e)}:`;
}
function vs(t) {
  return `${Ec}${ui(t)}:`;
}
function ui(t) {
  try {
    return encodeURIComponent(t);
  } catch {
    let e = "#";
    for (let n = 0; n < t.length; n++)
      e += t.charCodeAt(n).toString(16).padStart(4, "0");
    return e;
  }
}
function Ac(t, e, n, i, r) {
  const s = _s(t, e, n);
  if (i === void 0) {
    me(P, s);
    return;
  }
  le(P, s, { digest: se(i), mpid: r, sentAt: Date.now() });
}
function wc(t, e, n, i, r) {
  const s = _s(t, e, n), o = ae(P, s);
  if (!v(o) || typeof o.digest != "number" || typeof o.sentAt != "number")
    return;
  const a = Date.now() - o.sentAt;
  if (a < 0 || a > Pc) {
    me(P, s);
    return;
  }
  if (!(r === null || o.mpid !== r))
    return i.find((c) => se(c) === o.digest);
}
function Is(t, e) {
  Te(P, ys(t, e));
}
function ft(t) {
  Te(P, vs(t));
}
const er = "rokt.preselectdefaulted", bc = /^[A-Za-z][A-Za-z0-9_.]{0,63}$/, Cc = 16;
function Es(t) {
  return t == null || h(t) && t.trim() === "";
}
function Sc(t, e) {
  return !(t.targetPageQueryInclude !== void 0 && !t.targetPageQueryInclude.some((n) => e.includes(n.toLowerCase())) || t.targetPageQueryExclude !== void 0 && t.targetPageQueryExclude.some((n) => e.includes(n.toLowerCase())));
}
function Bt(t, e, n, i = typeof window < "u" ? window.location.pathname : "", r = typeof window < "u" ? window.location.hostname : "", s = typeof window < "u" ? window.location.search : "") {
  if (!t)
    return;
  if (h(e)) {
    const l = ie(t).filter((d) => d.targetPagePathnames !== void 0 ? !1 : d.targetPageIdentifierAttribute === void 0 ? Nn(d).includes(e) : n !== void 0 && et(d, n) === e);
    if (l.length > 0)
      return l.length === 1 ? l[0] : void 0;
  }
  if (!Es(e))
    return;
  const o = r.toLowerCase(), c = (s.startsWith("?") ? s.slice(1) : s).toLowerCase(), u = fs(t).filter(
    (l) => l.targetPagePathnames !== void 0 && l.hosts !== void 0 && l.hosts.includes(o) && l.targetPagePathnames.some((d) => ht(d, i)) && Sc(l, c)
  );
  return u.length === 1 ? u[0] : void 0;
}
function We(t, e) {
  const n = T(t, e);
  if (!O(n))
    return n;
  const i = e.toLowerCase(), r = Object.keys(t).filter((s) => s.toLowerCase() === i && !O(t[s])).map((s) => t[s]);
  return r.length > 0 && r.every((s) => s === r[0]) ? r[0] : void 0;
}
const Lc = Date.now();
function tr(t, e) {
  return V(t.accountId, e) === t;
}
function Oc(t) {
  Ps(t);
}
function Ps(t) {
  const e = `${t.accountId}:${t.targetPageIdentifier}`, n = $t.get(e);
  let i = W.length - 1;
  for (; i >= 0 && !tr(t, W[i].pathname); )
    i -= 1;
  if (i < 0)
    return n?.enteredAt;
  const r = W[i].seq;
  let s = W[i].since;
  for (; i > 0 && tr(t, W[i - 1].pathname); )
    i -= 1, s = W[i].since;
  return i === 0 && n && n.lastSeq >= W[0].seq - 1 && (s = Math.min(n.enteredAt, s)), $t.set(e, { enteredAt: s, lastSeq: r }), s;
}
function di(t) {
  const { accountId: e, targetPageIdentifier: n } = t;
  if (!t.alternateTargetPageIdentifiers)
    return Qi(e, n);
  const i = Ps(t) ?? Lc;
  return Qi(e, n, i);
}
function Tc(t, e) {
  return As(
    e,
    e.byPaymentPick ? di(t) : void 0
  );
}
function As(t, e) {
  const { byPaymentPick: n, byHostname: i, byClientType: r } = t, s = r ? bs(navigator.userAgent) : void 0;
  return [
    n && e ? T(n, e) : void 0,
    i ? T(i, window.location.hostname) : void 0,
    r && s ? T(r, s) : void 0
  ].find(h);
}
function et(t, e) {
  const n = t.targetPageIdentifierAttribute;
  if (n === void 0) {
    const s = t.alternateTargetPageIdentifiers;
    return (s ? Tc(t, s) : void 0) ?? t.targetPageIdentifier;
  }
  const i = We(e, n);
  if (!h(i))
    return;
  const r = i.trim();
  return ii(r) ? r : void 0;
}
function jn(t, e) {
  if (!e)
    return t;
  const n = new Set(Object.keys(e).map((r) => r.toLowerCase())), i = {};
  for (const [r, s] of Object.entries(t))
    n.has(r.toLowerCase()) || (i[r] = s);
  return { ...i, ...e };
}
function ws(t) {
  return t.getPreselectVariant() === "widened";
}
const kc = /iP(hone|od|ad)|Android|BlackBerry|BB10|IEMobile|Kindle/, Rc = /Win(dows|16|95|98|CE)|Pocket Internet Explorer|OpenBSD|SunOS|CrOS|Linux|X11|Mac_PowerPC|Macintosh|QNX|BeOS|OS\/2/;
function bs(t) {
  return kc.test(t) ? "MobileWeb" : Rc.test(t) ? "DesktopWeb" : void 0;
}
function Yt(t, e, n) {
  if (h(t))
    return t;
  const i = bs(navigator.userAgent), r = i ? t.byClientType?.[i] : void 0;
  if (r === xr)
    return;
  const s = e && t.byPaymentPick ? T(t.byPaymentPick, e) : void 0, o = t.byHostname ? T(t.byHostname, window.location.hostname) : void 0, a = t.byPageValue ? $o(t.byPageValue) : void 0, c = t.byPageAttribute ? Bo(t.byPageAttribute) : void 0, u = n === void 0 ? void 0 : st(n);
  return a ?? c ?? (n !== void 0 && (e === void 0 || (u === void 0 ? s === void 0 : u === e)) ? n : void 0) ?? s ?? o ?? r ?? t.value;
}
function fi(t, e, n) {
  const i = T(e.preselectAttributeDefaults ?? {}, n), r = v(i) ? i.byLastArrival : void 0;
  return r ? wc(
    e.accountId,
    e.targetPageIdentifier,
    n,
    r,
    N(t.filteredUser)
  ) : void 0;
}
function Mc(t, e, n) {
  Is(t.accountId, t.targetPageIdentifier);
  for (const [i, r] of Object.entries(t.preselectAttributeDefaults ?? {})) {
    if (h(r) || !r.byLastArrival)
      continue;
    const s = We(e, i);
    h(s) && r.byLastArrival.includes(s) && Ac(t.accountId, t.targetPageIdentifier, i, s, n);
  }
}
function Cs(t) {
  return Object.values(t.preselectAttributeDefaults ?? {}).some(Ss) ? di(t) : void 0;
}
function Ss(t) {
  return v(t) && (t.byPaymentPick !== void 0 || t.byLastArrival !== void 0);
}
function wn(t) {
  return new Set(
    Object.keys(t).filter((e) => !O(t[e])).map((e) => e.toLowerCase())
  );
}
function Ls(t, e) {
  return !ws(t) || !h(e) && !!(e.matchGroups || e.skipValues);
}
function ln(t, e, n) {
  const i = e.preselectAttributeDefaults;
  if (!i)
    return {};
  const r = /* @__PURE__ */ new Set([...wn(t.getUserIdentities()), ...wn(n)]), s = wn(t.userAttributes ?? {}), o = Cs(e), a = {};
  for (const c of Object.keys(i)) {
    const u = c.toLowerCase();
    if (!Ls(t, i[c]) || Ie(c, t.mappedEmailSha256Key) || r.has(u) || s.has(u) && !Os(t, e, c))
      continue;
    const l = fi(t, e, c), d = Yt(i[c], o, l);
    d !== void 0 && (a[c] = d);
  }
  return a;
}
function Os(t, e, n) {
  const i = T(e.preselectAttributeDefaults ?? {}, n);
  return v(i) && i.skipRemembered === !0 && Ls(t, i) && !Ie(n, t.mappedEmailSha256Key) && Yt(
    i,
    Cs(e),
    fi(t, e, n)
  ) !== void 0;
}
function Dc(t, e) {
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
function gi(t) {
  const e = t.getPreselectVariant();
  return e === "widened" || e === "standard" ? { variant: e } : {};
}
function Nc(t, e, n, i) {
  const r = t?.identityKeys;
  if (!t || !r?.length || !e)
    return r;
  const s = t.preselectAttributeDefaults, o = t.targetPagePathnames !== void 0 || !ms(t.accountId) && Bt(t.accountId, i) === t, a = (u) => o && (ks(s?.[u]) && !Gc(u) || Ts(s?.[u]) && st(e[u]) !== void 0), c = un(e, n).filter((u) => !a(u));
  return c.length > 0 ? [...r, ...c] : r;
}
function Uc(t, e, n) {
  const i = t?.preselectAttributeDefaults;
  if (!i || !e)
    return;
  const r = {};
  return un(e, n).forEach((s) => {
    const o = i[s], a = h(o) ? void 0 : o?.matchGroups?.find((c) => c.includes(e[s]));
    a && (r[s] = a);
  }), Object.keys(r).length > 0 ? r : void 0;
}
const Fc = "none", Kc = "default", xc = "other";
function Ts(t) {
  return !h(t) && t?.matchPaymentFamily === !0;
}
function ks(t) {
  return !h(t) && t?.matchUnsent === !0;
}
const Hc = /* @__PURE__ */ new Set([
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
function Gc(t) {
  return Hc.has(t.toLowerCase().replace(/[^a-z0-9]/g, ""));
}
function jc(t, e, n, i) {
  const r = t?.preselectAttributeDefaults;
  if (!r)
    return;
  const s = {}, o = !n && i ? un(i, e) : [];
  return Object.keys(r).forEach((a) => {
    if (ks(r[a])) {
      (n ? Wc(e, a) : o.includes(a)) && (s[a] = n ? xc : Kc);
      return;
    }
    if (!Ts(r[a]))
      return;
    const c = T(e, a), u = hi(e, a) || O(c), l = u ? void 0 : st(c);
    l ? s[a] = l : u && n && (s[a] = Fc);
  }), Object.keys(s).length > 0 ? s : void 0;
}
function un(t, e) {
  return Object.keys(t).filter(
    (n) => T(e, n) === t[n] && !hi(e, n)
  );
}
function hi(t, e) {
  return Object.keys(t).some(
    (n) => n !== e && n.toLowerCase() === e.toLowerCase() && !O(t[n])
  );
}
function Wc(t, e) {
  return hi(t, e) || Dn(e) && O(T(t, e)) && Object.keys(t).some(
    (n) => n.toLowerCase() !== e.toLowerCase() && Dn(n) && qr(t[n])
  );
}
function Rs(t, e) {
  if (!t)
    return;
  const n = un(t, e).filter((i) => bc.test(i)).slice(0, Cc);
  return n.length > 0 ? n.join(",") : void 0;
}
function Ms(t) {
  const e = Object.keys(t.preselectAttributeDefaults ?? {});
  return [...t.attributeKeys, ...e.filter((n) => !t.attributeKeys.includes(n))];
}
const Vc = ["", "0", "[]", "{}", "false", "null"];
function Ds(t) {
  if (O(t)) return !1;
  if (Array.isArray(t)) return !0;
  const e = String(t).trim();
  if (Vc.includes(e.toLowerCase())) return !1;
  try {
    const n = JSON.parse(e);
    return !Array.isArray(n) || n.length > 0;
  } catch {
    return !0;
  }
}
function mt(t) {
  return t.targetPageQueryInclude !== void 0 || t.targetPageQueryExclude !== void 0;
}
function $c(t, e) {
  const n = e.toLowerCase();
  return ne(t) ? ot(t, n) : !t.hosts || t.hosts.some((i) => i.toLowerCase() === n);
}
function bt(t, e = window.location.hostname) {
  if (!t) return;
  const n = wt(t);
  if (n.length === 0) return;
  if (n.length === 1)
    return n[0].cartUserAttribute ? n[0] : void 0;
  if (!n.some(mt))
    return;
  const i = n.filter((s) => !mt(s)).length, r = n.filter((s) => $c(s, e));
  if (!(r.length !== 1 || !r[0].cartUserAttribute) && !(!mt(r[0]) && i > 1))
    return r[0];
}
function Bc(t) {
  return bt(t) !== void 0;
}
function bn(t, e) {
  const n = bt(t)?.cartUserAttribute;
  return h(n) && n.toLowerCase() === e.toLowerCase();
}
function nr(t, e, n) {
  if (!t)
    return e;
  const i = wt(t);
  if (i.length === 0)
    return e;
  const r = i.filter((c) => !mt(c)).length, s = new Set(
    n ? Ms(n).map((c) => c.toLowerCase()) : []
  ), o = /* @__PURE__ */ new Set();
  for (const c of i) {
    if (!mt(c) && r > 1)
      continue;
    const u = c.cartUserAttribute?.toLowerCase();
    u && !s.has(u) && o.add(u);
  }
  if (o.size === 0)
    return e;
  const a = {};
  for (const [c, u] of Object.entries(e))
    o.has(c.toLowerCase()) || (a[c] = u);
  return a;
}
function Ns(t, e) {
  const n = t.filteredUser?.getAllUserAttributes?.() ?? {}, i = Object.keys(n).find((r) => r.toLowerCase() === e.toLowerCase());
  return i === void 0 ? void 0 : n[i];
}
function Us(t) {
  const { search: e, hash: n } = window.location, i = /^#!|^#[^?&]*\//.test(n);
  return R(t) + e + (i ? n : "");
}
function Fs(t) {
  try {
    return se(h(t) ? t : JSON.stringify(t) ?? "");
  } catch {
    return;
  }
}
function Yc(t) {
  const e = W[W.length - 1];
  return t !== void 0 && (e === void 0 || t < e.since);
}
function qc() {
  try {
    return new URL(document.referrer).origin === window.location.origin ? "same_origin" : "other_origin";
  } catch {
    return "none";
  }
}
function zc(t, e, n, i = n) {
  if (!t.accountId || !ci(t))
    return;
  const r = Bt(t.accountId, e, i);
  if (!r || ne(r) && t.supportsPreselectTarget?.() !== !0)
    return;
  const s = bt(t.accountId);
  if (s?.targetPageIdentifier === r.targetPageIdentifier) {
    const c = Us(window.location.pathname);
    c !== "/" && sc(t.accountId, r.targetPageIdentifier, se(c));
    const u = Ns(t, s.cartUserAttribute);
    ic(
      t.accountId,
      r.targetPageIdentifier,
      Ds(u) ? Fs(u) : void 0,
      N(t.filteredUser)
    );
  }
  const o = nc(t.accountId, r.targetPageIdentifier);
  if (!o || (li(t) && t.isForwardingAllowed() && U(t, "arrived", "intent_arrival", {
    ...Xc(o),
    ...Qc(o, n)
  }), o.firedAt !== void 0))
    return;
  const a = o.triggeredAt !== void 0;
  U(t, "missed", "arrival_without_fire", {
    trigger_seen: a,
    identity_seen_on_trigger_path: o.identitySeenAt !== void 0,
    has_identity: te(t.filteredUser),
    // Another tab's checkout caches its offers in that tab, so this arrival still misses. This tab's
    // own trigger counts too: the device marker can expire, be cleared by another tab or fail to save.
    trigger_seen_any_tab: a || $a(t.accountId, r.targetPageIdentifier),
    ...rn(o.triggeredAt),
    near_miss_seen: Yc(o.nearMissAt),
    // Page memory loses the trigger record on a full navigation, so trigger_seen reads false.
    storage: Lo() ? "page" : "device",
    referrer: qc()
  });
}
function Xc(t) {
  const e = t.intentAt === void 0 || t.intentKind === void 0 ? "none" : Zc(Date.now() - t.intentAt);
  return {
    intent_seen: e === "none" ? "none" : t.intentKind,
    lead: e,
    fired: t.firedAt !== void 0
  };
}
function Qc(t, e) {
  const n = ra(e), i = t.paymentPickAt === void 0 ? -1 : Date.now() - t.paymentPickAt, r = t.paymentPick && i >= 0 && i < Gt ? t.paymentPick : "none";
  if (r === "none" && n === "absent")
    return {};
  const s = t.firedAt === void 0 ? -1 : Date.now() - t.firedAt, o = t.paymentAtFire && s >= 0 && s < Gt ? t.paymentAtFire : "none";
  return {
    payment_guess: o,
    payment_pick: r,
    payment_arrival: n,
    payment_match: o !== "none" && n !== "absent" && n !== "other" ? o === n : "n/a"
  };
}
const Jc = [
  [1e3, "lt1s"],
  [2e3, "1s_2s"],
  [5e3, "2s_5s"],
  [1e4, "5s_10s"],
  [2e4, "10s_20s"],
  [6e4, "20s_60s"],
  [3e5, "60s_300s"],
  [Gt, "300s_1800s"]
];
function Zc(t) {
  if (t < 0)
    return "none";
  const e = Jc.find(([n]) => t < n);
  return e ? e[1] : "none";
}
const Ks = {}, xs = {}, Hs = {}, pi = {}, Gs = {}, el = {}, tl = ["commit", "wallet", "checkout_step", "frame", "cart"], nl = ["vendor", "label", "brand", "frame", "submit", "name", "api", "selector"], il = 512;
function js(t) {
  return t === "commit" ? "intent_commit" : t === "checkout_step" ? "intent_checkout_step" : t === "cart" ? "intent_cart" : "intent_wallet";
}
function Ws(t) {
  return t === "intent_commit" ? xs : t === "intent_checkout_step" ? pi : t === "intent_cart" ? Gs : Hs;
}
const rl = 1e3;
function Wn(t) {
  const e = Date.now() - t.t;
  return e >= 0 && e < rl;
}
function dn(t) {
  return typeof t.source == "string" && nl.includes(t.source) ? t.source : void 0;
}
function Vs(t) {
  return [...new Set(ie(t).map((n) => n.targetPageIdentifier))].some((n) => Ja(t, n)) ? "left" : "before_entry";
}
const $s = 2e4;
function sl(t) {
  const e = t.pathname;
  return typeof e == "string" && e.charAt(0) === "/" && e.length <= il ? R(e) : void 0;
}
const gt = /* @__PURE__ */ new Set(), Vn = /* @__PURE__ */ new Set();
function ke(t) {
  if (t === xs) return "intent_commit";
  if (t === Hs) return "intent_wallet";
  if (t === pi) return "intent_checkout_step";
  if (t === Gs) return "intent_cart";
}
function at(t) {
  return ke(t) !== void 0;
}
let ir = 0;
function Cn(t, e = Date.now()) {
  t = R(t), W[W.length - 1]?.pathname !== t && (ir += 1, W.push({ pathname: t, since: e, seq: ir }), W.length > 8 && W.shift(), Vn.clear());
}
function fn(t) {
  return !t.isTargetingDisabled() && t.isForwardingAllowed() && li(t) && t.isKitReady() && t.isPreselectionEnabled() && Ut(t.accountId);
}
function ol(t, e) {
  const n = e.kind === "cart" ? wt(t) : ie(t);
  new Set(n.map((r) => r.targetPageIdentifier)).forEach((r) => Za(t, r, e.kind, e.t));
}
function tt(t) {
  return t === Ks;
}
function Bs(t) {
  return fn(t) ? t.accountId : void 0;
}
function Ys(t) {
  const e = Date.now();
  return typeof t == "number" && Number.isFinite(t) && t <= e ? t : e;
}
function qs(t, e, n) {
  if (!e) return;
  const i = new Set(ie(t).map((s) => s.targetPageIdentifier)), r = Ys(n);
  i.forEach((s) => ec(t, s, e, r));
}
const al = 1e3;
function gn(t, e, n, i, r = {}, s = !1) {
  const o = `${i}:${n}:${e.kind}${s ? ":wait" : ""}`;
  if (Vn.has(o)) return;
  Vn.add(o);
  const a = dn(e);
  U(t, "skipped", "intent_observed", {
    intent_kind: e.kind,
    intent_route: n,
    ...a ? { intent_source: a } : {},
    has_email: St(t, {}),
    has_identity: te(t.filteredUser),
    ...r
  });
}
function zs(t) {
  return !t.hosts || t.hosts.includes(window.location.hostname);
}
function $n(t, e, n, i, r, s = !1) {
  const o = e.accountId, a = Vs(o), c = an(e), u = (E, w = s) => gn(e, n, a, r, { logged_in: c, ...E ? { cause: E } : {} }, w), l = n.kind === "cart", d = n.kind === "wallet" && !c && (s || !te(e.filteredUser));
  if (!l && !c && (s || u(), !d))
    return;
  const f = l ? wt(o) : ie(o).filter((E) => E.cartIntent !== !0), g = f.filter(
    (E) => !ne(E) || e.supportsPreselectTarget?.() === !0
  );
  if (g.length === 0)
    return u(
      f.length > 0 ? "unsupported_launcher" : "cart_entry_only",
      f.length > 0 ? d : s
    );
  const p = V(o, i)?.targetPageIdentifier, y = (E) => (ne(E) ? ot(E) : !E.hosts || E.hosts.includes(window.location.hostname)) || p === E.targetPageIdentifier, _ = g.length > 1 ? g.filter(y) : g;
  if (_.length === 0) return u("unlisted_host", d);
  if (_.length !== 1) return u("multiple_entries");
  if (i !== R(window.location.pathname) && !(l && Wn(n)))
    return u("path_changed");
  const I = _[0];
  if (!y(I)) return u("unlisted_host", d);
  if (!te(e.filteredUser))
    return d && !s ? ll(t, e, n, i, r) : u("no_valid_identity");
  const k = js(n.kind), C = `${k}_off_entry`, { collected: A, missingKeys: b } = De(e, Ws(k), I, !1), m = yn(e, o, I.targetPageIdentifier, A);
  if (vi(o, I.targetPageIdentifier, m, !l))
    return u("active_preselection");
  if (b.length > 0) return u("missing_attribute");
  if (!St(e, A, I.targetPageIdentifier)) return u("no_strict_email");
  vn(
    e,
    o,
    I.targetPageIdentifier,
    A,
    "intent",
    Ct(C, I),
    k,
    dn(n),
    { route: a, loggedIn: c, requireLogin: !l && !d }
  );
}
function cl(t, e, n, i, r) {
  const s = (c) => gn(t, e, "entry", r, { cause: c }), { collected: o, missingKeys: a } = De(t, pi, n, !1);
  if (!te(t.filteredUser) && !Wr(t.getOutgoingAttributes(o, n.targetPageIdentifier), t.mappedEmailSha256Key))
    return s("no_valid_identity");
  if (a.length > 0) return s("missing_attribute");
  if (!St(t, o, n.targetPageIdentifier)) return s("no_strict_email");
  vn(
    t,
    t.accountId,
    n.targetPageIdentifier,
    o,
    "intent",
    Ct("intent_checkout_step", n, i),
    "intent_checkout_step",
    dn(e),
    { route: "entry", loggedIn: an(t), requireLogin: !1 }
  );
}
function ll(t, e, n, i, r) {
  Xs(t);
  const s = () => {
    t.identityWait = void 0;
    const a = e.getCurrentHost();
    fn(a) && Qs(a, o);
  }, o = {
    signal: n,
    clickPathname: i,
    visitKey: r,
    route: W[W.length - 1],
    timer: setTimeout(s, Math.max(0, n.t + $s - Date.now()))
  };
  t.identityWait = o;
}
function Xs(t) {
  t.identityWait && clearTimeout(t.identityWait.timer), t.identityWait = void 0;
}
function Qs(t, e) {
  const n = Vs(t.accountId), i = { logged_in: an(t), cause: "identity_wait_expired" };
  gn(t, e.signal, n, e.visitKey, i, !0);
}
function ul(t, e) {
  const n = t.identityWait;
  if (!n || !te(e.filteredUser) || (Xs(t), !fn(e))) return;
  if (U(e, "identity_arrived", "pending_identity", {
    intent_kind: n.signal.kind,
    ...rn(n.signal.t)
  }), W[W.length - 1] !== n.route || n.clickPathname !== R(window.location.pathname) || Date.now() - n.signal.t >= $s) return Qs(e, n);
  $n(t, e, n.signal, n.clickPathname, n.visitKey, !0);
}
function dl(t, e, n) {
  if (!n || !tl.includes(n.kind) || typeof n.t != "number" || !Number.isFinite(n.t))
    return;
  const i = `${n.kind}:${n.t}${n.adds === !0 ? ":adds" : ""}`;
  if (gt.has(i) || (gt.add(i), gt.size > 4096 && gt.delete(gt.values().next().value), !fn(e)) || n.kind === "cart" && wt(e.accountId).length === 0) return;
  ol(e.accountId, n);
  const r = N(e.filteredUser), s = bt(e.accountId);
  n.kind === "cart" && n.adds === !0 && r !== null && s && (ne(s) ? ot(s) : zs(s)) && Ba(e.accountId, n.t, r);
  const o = [...W].reverse().find((A) => A.since <= n.t), a = sl(n) ?? o?.pathname;
  if (!a) return;
  const c = o && o.pathname === a ? o.since : 0, u = `${a}:${c}`, l = n.kind === "cart", d = n.kind === "commit" || n.kind === "wallet" || l, f = V(e.accountId, a);
  if (!f || (l ? f.cartIntent !== !0 : f.cartIntent === !0)) {
    d && $n(t, e, n, a, u);
    return;
  }
  const g = window.location.pathname, p = a === R(g);
  if (l && !p && Wn(n)) {
    if (ne(f) && e.supportsPreselectTarget?.() !== !0) {
      U(e, "skipped", "unsupported_launcher", { intent_kind: n.kind });
      return;
    }
    $n(t, e, n, a, u);
    return;
  }
  const y = n.kind === "checkout_step" && f.checkoutStepIntent === !0;
  if (y && !p && Wn(n)) {
    cl(e, n, f, a, u);
    return;
  }
  if (!(d || y) || !p) {
    gn(e, n, "entry", u);
    return;
  }
  t.intentSource = dn(n);
  const _ = js(n.kind), I = (A) => (t.latestIntentFire = l ? void 0 : { pathname: R(g), t: n.t, userId: N(e.filteredUser), refire: A }, A), k = t.scheduledDispatch;
  if (k && R(k.pathname) === R(g)) {
    Ge(t), I((A) => Ei(t, A, k, "intent_released", _))(e);
    return;
  }
  const C = t.pending.find(
    (A) => R(A.pathname) === R(g)
  );
  if (C) {
    C.intentSeen = _, C.lateRefire = void 0;
    const { event: A, triggeringUserId: b, triggeredAt: m } = C, E = I(
      (w) => nt(t, w, A, g, b, m, _)
    );
    (C.waitingFor === "intent" || C.waitingFor === "identity" && mn(e, f, A, _)) && (t.pending = t.pending.filter((w) => w !== C), E(e));
    return;
  }
  I(
    (A) => nt(t, A, Ws(_), g, void 0, n.t)
  )(e);
}
const hn = 4, fl = ["Auto Button Click", "Auto Link Click"], gl = ["is_auto_button_click", "is_auto_link_click"];
function qt(t) {
  return t.EventDataType === hn && fl.includes(t.EventName ?? "") || gl.some((e) => String(t.EventAttributes?.[e]) === "true");
}
function hl(t, e) {
  const n = qt(e) ? Bs(t) : void 0;
  n && qs(
    n,
    ta(e.EventAttributes),
    e.Timestamp
  );
}
function pl(t, e, n) {
  const i = Bs(e);
  if (!i) return;
  const r = na(n), s = ml(t, e, i, r, n?.t);
  qs(i, r, n?.t), s && (t.latestIntentFire = void 0, Js(t, !0, () => s.refire(e)));
}
function Js(t, e, n) {
  const i = t.lateRefire;
  t.lateRefire = e;
  try {
    n();
  } finally {
    t.lateRefire = i;
  }
}
function ml(t, e, n, i, r) {
  const s = t.latestIntentFire;
  if (!s || !i) return;
  const o = Ys(r) - s.t, a = R(window.location.pathname);
  if (o < 0 || o > al || a !== s.pathname || N(e.filteredUser) !== s.userId) return;
  const u = t.pending.some((l) => R(l.pathname) === a) || t.scheduledDispatch !== void 0 && R(t.scheduledDispatch.pathname) === a ? void 0 : V(n, a);
  if (!(!u || u.cartIntent === !0 || !Fn(n, u.targetPageIdentifier)))
    return _l(e, u, tc(n, u.targetPageIdentifier), i) ? s : void 0;
}
function _l(t, e, n, i) {
  if (n === i) return !1;
  const r = Object.entries(e.preselectAttributeDefaults ?? {}).some(([a, c]) => {
    if (!Ss(c)) return !1;
    const u = fi(t, e, a);
    return Yt(c, n, u) !== Yt(c, i, u);
  }), s = e.targetPageIdentifierAttribute === void 0 ? e.alternateTargetPageIdentifiers : void 0, o = (a) => (s ? As(s, a) : void 0) ?? e.targetPageIdentifier;
  return r || o(n) !== o(i);
}
function je(t, e) {
  return e.EventDataType === hn && h(e.EventName) && !qt(e) && (t.triggerEventNames ?? []).includes(e.EventName);
}
const Zs = "rokt.preselecttrigger", zt = "preselectFormEmail", Bn = "preselectSessionEmail", Yn = "preselectBoundUser", qn = "preselectEntry";
function Ct(t, e, n) {
  const i = (n !== void 0 ? hs(e, n) : void 0) ?? e.pathname;
  return `${t}|${i}`;
}
function yl(t, e) {
  if (!t)
    return;
  const n = ie(t), i = V(t, e), r = i?.intentLabels?.commit, s = [...new Set(n.flatMap((a) => a.intentSelectors?.commit ?? []))], o = [...new Set(n.flatMap((a) => a.intentSelectors?.checkoutStep ?? []))];
  if (!(s.length === 0 && o.length === 0 && !r))
    return {
      ...s.length > 0 ? { commit: s } : {},
      ...o.length > 0 ? { checkout_step: o } : {},
      ...r ? { commit_labels: r } : {},
      ...r && i?.checkoutStepIntent === !0 ? { step_beats_commit_labels: !0 } : {}
    };
}
function vl(t, e, n = window.location.pathname) {
  if (t.pending.some((r) => r.pathname === n && !tt(r.event)))
    return;
  const i = t.scheduledDispatch;
  i && i.pathname === n && !tt(i.event) || nt(t, e, Ks, n);
}
function Il(t, e) {
  return !t || !h(e) ? !1 : ie(t).some((n) => (n.triggerEventNames ?? []).includes(e));
}
function Et(t) {
  return !tt(t) && !at(t) && t.EventDataType !== hn;
}
function El(t, e) {
  const n = t.scheduledDispatch;
  return n && n.pathname === e && Et(n.event) ? !0 : t.pending.some((i) => i.pathname === e && Et(i.event));
}
function mi(t, e, n, i) {
  const r = n?.alternateTargetPageIdentifiers ? et(n, i) : void 0;
  return Ra(
    t,
    r !== void 0 && r !== n?.targetPageIdentifier ? `${e}@${r}` : e
  );
}
function Pl(t, e, n, i) {
  if (!t.isKitReady() || !t.isPreselectionEnabled() || !mn(t, n, e))
    return "waits";
  if (ne(n) && t.supportsPreselectTarget?.() !== !0)
    return "skipped";
  const { collected: r, missingKeys: s } = De(t, e, n);
  if (s.length > 0)
    return "waits";
  const o = t.accountId || "", a = Je(
    mi(o, R(i), n, r)
  );
  if (!a)
    return "now";
  const c = yn(t, o, n.targetPageIdentifier, r);
  return a.byEvent || yi(a.attributesDigest, c) ? "skipped" : "now";
}
function Al(t, e, n) {
  t.pending = t.pending.filter((r) => r.pathname !== n);
  const i = e.accountId ? tn(e.accountId) : null;
  e.accountId && i && i.pathname === n && pe(e.accountId);
}
function wl(t, e, n, i = window.location.pathname) {
  const r = V(e.accountId, i);
  if (!r || !je(r, n))
    return;
  const s = Pl(e, n, r, i);
  if (s === "now")
    Al(t, e, i);
  else if (El(t, i) || s === "skipped" && t.scheduledDispatch?.pathname === i)
    return;
  nt(t, e, n, i);
}
function bl(t, e) {
  if (!t)
    return !1;
  const n = e.toLowerCase();
  return ie(t).some(
    (i) => i.attributeKeys.includes(e) || i.targetPageIdentifierAttribute !== void 0 && i.targetPageIdentifierAttribute.toLowerCase() === n
  );
}
function Cl() {
  return { pending: [] };
}
function Ge(t) {
  if (t.dispatchTimer === void 0)
    return;
  const e = t.scheduledDispatch;
  return clearTimeout(t.dispatchTimer), t.dispatchTimer = void 0, t.scheduledDispatch = void 0, e;
}
function eo(t, e) {
  return t === void 0 ? e : e === void 0 ? t : Math.min(t, e);
}
function Qe(t) {
  return tt(t) ? 0 : at(t) || t.EventDataType === hn ? 2 : 1;
}
function to(t, e) {
  const n = V(t.accountId, e.pathname);
  return !!n && De(t, e.event, n).missingKeys.length > 0;
}
function no(t, e, n, i) {
  const r = t.pending.find((s) => s.pathname === i);
  return !!r && Qe(n) < Qe(r.event) && !(Et(n) && to(e, r));
}
function Sl(t, e, n) {
  const i = t.scheduledDispatch;
  if (i?.pathname === n.pathname && (n.triggeringUserId === void 0 || n.triggeringUserId === i.heldForUserId) && (Qe(n.event) <= Qe(i.event) || Et(i.event) && to(e, n))) {
    i.triggeredAt = Math.min(i.triggeredAt, n.triggeredAt ?? i.triggeredAt), i.intentSeen ?? (i.intentSeen = n.intentSeen ?? ke(n.event));
    return;
  }
  const r = t.pending.findIndex((o) => o.pathname === n.pathname), s = t.pending[r];
  if (!s || Qe(n.event) > Qe(s.event)) {
    Ee(t, e, n);
    return;
  }
  t.pending[r] = {
    ...s,
    triggeredAt: eo(s.triggeredAt, n.triggeredAt),
    intentSeen: s.intentSeen ?? n.intentSeen ?? ke(n.event)
  };
}
function Ee(t, e, n) {
  const i = t.pending.findIndex((r) => r.pathname === n.pathname);
  if (i >= 0) {
    if (no(t, e, n.event, n.pathname))
      return;
    const r = t.pending[i];
    t.pending[i] = {
      ...n,
      triggeredAt: eo(r.triggeredAt, n.triggeredAt),
      intentSeen: n.intentSeen ?? r.intentSeen ?? ke(r.event),
      ...t.lateRefire || r.lateRefire ? { lateRefire: !0 } : {}
    };
    return;
  }
  t.pending.push(t.lateRefire ? { ...n, lateRefire: !0 } : n);
}
function Pe(t) {
  const e = t.attributeKeys;
  return e.find((n) => n.toLowerCase() === "email") ?? (t.readEmailInput === !0 ? e.find((n) => n.toLowerCase() === us) : void 0);
}
function pn(t) {
  return t.toLowerCase() === us;
}
function Pt(t) {
  const e = N(t.filteredUser);
  return e === null ? null : `${e}:${an(t)}`;
}
function Ll(t) {
  gc(Pt(t), t.formEmailOwner);
}
function _i(t, e, n = {}, i = () => !0, r = !0) {
  const s = e.toLowerCase(), o = new Set(
    [e, ...Ht, t.mappedEmailSha256Key].filter((l) => h(l) && l !== "").flatMap((l) => [l.toLowerCase(), l.toLowerCase() + Zt])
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
      const f = d.toLowerCase(), g = T(l, d);
      return o.has(f) && !O(g) && (f !== s || i(g));
    })
  );
}
function io(t) {
  return (e) => !h(e) || !cs(e) && (t === void 0 || e.trim().toLowerCase() !== t.toLowerCase());
}
function St(t, e, n) {
  return jr(t.getOutgoingAttributes(e, n), t.mappedEmailSha256Key);
}
function Ve(t, e, n, i = {}, r) {
  return e.readEmailInput !== !0 ? "read_disabled" : ps(e, window.location.pathname) ? !t.isForwardingAllowed() || !t.isPreselectionPrivacyAllowed() || t.isTargetingDisabled() ? (ds(t.formEmailOwner), "privacy_blocked") : t.isEmailIdentityFiltered() ? "email_filtered" : _i(t, n, i, r) ? "partner_email" : void 0 : "off_route";
}
function Ol(t, e, n, i) {
  const r = Ve(t, e, n, i.EventAttributes ?? {});
  if (r) return r;
  const { emails: s, ambiguous: o, unfilled: a } = ls(!0, N(t.filteredUser));
  return s.size > 1 || o ? "multiple_emails" : s.size === 1 && pn(n) ? "unhashed" : a ?? "no_field";
}
function Tl(t, e) {
  if (e.isKitReady() && !e.isPreselectionEnabled()) return !1;
  const n = window.location.pathname, i = V(e.accountId, n), r = i && Pe(i);
  if (!r) return !1;
  const s = Xt(t, n);
  return s.length > 0 ? s.every(
    (o) => !Ve(e, i, r, o.event.EventAttributes ?? {})
  ) : !Ve(e, i, r, {});
}
function kl(t, e, n) {
  const i = window.location.pathname, r = V(e.accountId, i), s = r && Pe(r);
  return !!s && Xt(t, i).length > 0 && Xt(t, i).every(
    (o) => !Ve(e, r, s, o.event.EventAttributes ?? {})
  ) && n.isTrusted === !0 && as(n.target);
}
function Xt(t, e) {
  return [...t.scheduledDispatch?.pathname === e ? [t.scheduledDispatch] : [], ...t.pending.filter((i) => i.pathname === e)];
}
function ro(t, e, n, i) {
  const r = Pe(e);
  if (!r) return;
  const s = pn(r), o = T(n, r), a = !O(o), c = i.EventAttributes ?? {};
  if (
    // A partner's hash never looks like an email, so it would read as malformed: it is never replaced.
    a && (s || !(h(o) && cs(o))) || Ve(t, e, r, c, a ? io() : void 0)
  )
    return;
  const u = oi(N(t.filteredUser)), l = u && s ? ai(u, Pt(t), t.formEmailOwner) : u;
  if (l)
    return n[r] = l, { key: r, replaced: a };
}
function Rl(t, e, n, i) {
  const r = window.location.pathname, s = V(e.accountId, r), o = s && Pe(s), a = e.hashSha256, c = Pt(e), u = (f) => {
    if (f.isKitReady() && !f.isPreselectionEnabled()) return !1;
    const g = Xt(t, r), p = (y) => Ve(f, s, o, y);
    return g.length === 0 ? !p() : g.every((y) => !p(y.event.EventAttributes ?? {}));
  };
  if (!o || !pn(o) || !a || n.isTrusted !== !0 || !u(e) || !as(n.target))
    return !1;
  const l = oi(N(e.filteredUser));
  return !!l && hc(l, c, a, { keep: () => {
    const f = e.getCurrentHost();
    return Pt(f) === c && u(f);
  }, onHashed: i }, e.formEmailOwner);
}
function Ml(t, e, n, i) {
  if (!pn(e)) return !0;
  const r = V(t.accountId, window.location.pathname);
  if (!r || r !== i || Ve(t, r, e)) return !1;
  const s = oi(N(t.filteredUser));
  return !!s && ai(s, Pt(t), t.formEmailOwner) === n;
}
function Dl(t, e, n) {
  const { collected: i } = De(t, e, n, !1);
  return Wr(
    t.getOutgoingAttributes(i, n.targetPageIdentifier),
    t.mappedEmailSha256Key
  );
}
function mn(t, e, n, i) {
  const r = Pe(e);
  return te(t.filteredUser) || e.readEmailInput === !0 && !!r && _n(t, e, {}).includes(r) || !!n && (i !== void 0 || at(n)) && Dl(t, n, e);
}
function so(t, e) {
  const n = It(t.filteredUser), i = t.getCurrentUser(), r = It(i), s = N(t.filteredUser), o = N(i), a = [...e.identityKeys ?? [], ...Ht];
  t.mappedEmailSha256Key && a.push(t.mappedEmailSha256Key);
  const c = new Set(a.map((f) => f.toLowerCase())), u = i?.getAllUserAttributes?.() ?? {}, l = [t.userAttributes, u].some(
    (f) => Object.entries(f).some(
      ([g, p]) => c.has(g.toLowerCase()) && h(p) && p.length > 0
    )
  );
  let d = "no_identities";
  return t.filteredUser ? o !== null && s !== o ? d = "mpid_mismatch" : r.length > 0 && (d = "kit_user_lacks_identities") : d = "no_filtered_user", {
    identity_reason: d,
    kit_identity_types: Vt(n),
    current_identity_types: Vt(r),
    mpid_match: o === null ? "unknown" : s === o,
    identity_attribute_present: l
  };
}
function oo(t) {
  return O(t) || Es(t);
}
function _n(t, e, n) {
  const i = ws(t) ? e.widenedOptionalAttributeKeys ?? [] : [], r = new Set(
    [...e.optionalAttributeKeys ?? [], ...i].map((c) => c.toLowerCase())
  ), s = ln(t, e, n), o = e.attributeKeys.filter(
    (c) => !r.has(c.toLowerCase()) && O(T(n, c)) && T(s, c) === void 0
  ), a = e.targetPageIdentifierAttribute;
  return a !== void 0 && oo(We(n, a)) && We(s, a) === void 0 && !o.some((c) => c.toLowerCase() === a.toLowerCase()) && o.push(a), o;
}
function De(t, e, n, i = !0) {
  const r = Ao(
    t.filteredUser?.getAllUserAttributes?.() || {},
    t.perCallMappedNames
  ), s = new Set(n.identityKeys ?? []);
  let o;
  const a = {};
  for (const d of n.attributeKeys) {
    const f = t.getEventAttributeValue(e, d), g = T(t.userAttributes, d);
    let p = !O(f) || Os(t, n, d) ? f : O(g) ? T(r, d) : g;
    if (O(p) && s.has(d)) {
      o || (o = t.getUserIdentities());
      const y = T(o, d);
      p = h(y) && y !== "" ? y : void 0;
    }
    O(p) || (a[d] = p);
  }
  const c = n.targetPageIdentifierAttribute;
  if (c !== void 0) {
    const d = [e.EventAttributes ?? {}, t.userAttributes, r].map((f) => We(f, c)).find((f) => !oo(f));
    if (d !== void 0) {
      const f = c.toLowerCase(), g = Object.keys(a).filter((p) => p.toLowerCase() === f);
      for (const p of g.length > 0 ? g : [c])
        a[p] = d;
    }
  }
  const u = e.EventAttributes ?? {};
  for (const d of Object.keys(n.preselectAttributeDefaults ?? {})) {
    if (!O(t.getEventAttributeValue(e, d)))
      continue;
    const f = Object.keys(u).find(
      (g) => g.toLowerCase() === d.toLowerCase() && !O(u[g])
    );
    f !== void 0 && (a[f] = u[f]);
  }
  const l = i ? ro(t, n, a, e) : void 0;
  return {
    collected: a,
    missingKeys: ao(t, n, a),
    formEmail: l
  };
}
function ao(t, e, n) {
  const i = { ...n };
  return zn(e, i, t.getLocalSessionAttributes()), _n(t, e, i);
}
function Nl(t, e, n, i) {
  return e ? _n(t, e, n).includes(i) : O(T(n, i));
}
function Ul(t, e, n) {
  const i = e.readEmailInput === !0 ? Pe(e) : void 0;
  return i && _n(t, e, n).includes(i) && !O(We(t.getLocalSessionAttributes(), i)) ? i : void 0;
}
function zn(t, e, n, i = !1) {
  const r = t?.readEmailInput === !0 ? Pe(t) : void 0;
  if (!r || !i && !O(T(e, r))) return;
  const s = We(n, r);
  O(s) || (e[r] = s);
}
const co = /* @__PURE__ */ new WeakMap();
function Sn(t) {
  return co.get(t);
}
const lo = /* @__PURE__ */ new WeakMap();
function Fl(t) {
  return lo.get(t);
}
function Kl(t, e, n) {
  n && co.set(e, n);
  const i = (s) => {
    n?.();
    const o = e[zt] ? "redacted" : s instanceof Error ? s.message : String(s);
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
const rr = /* @__PURE__ */ new Map(), sr = /* @__PURE__ */ new Map();
function or(t, e, n) {
  const i = t.get(e), r = { previous: n, earlier: i };
  return i && (i.later = r), t.set(e, r), r;
}
function ar(t, e, n, i) {
  const { earlier: r, later: s } = n;
  if (s) {
    s.previous = n.previous, s.earlier = r, r && (r.later = s);
    return;
  }
  i(n.previous), r && (r.later = void 0), t.get(e) === n && (r ? t.set(e, r) : t.delete(e));
}
function yn(t, e, n, i) {
  try {
    const r = pt(e, n), s = r ? ln(t, r, i) : void 0, o = jn(i, s), a = t.getOutgoingAttributes(i, n), c = Object.keys(a).sort().filter((m) => Ie(m, t.mappedEmailSha256Key) && !O(T(a, m))), u = (m) => Ko(m, t.mappedEmailSha256Key), l = [...new Set(c.filter(u).map((m) => m.toLowerCase()))].sort().map((m) => [m, !0]), d = [
      ...c.filter((m) => !u(m)).map((m) => [m, T(a, m)]),
      ...l
    ], f = Object.keys(r?.preselectAttributeDefaults ?? {}), g = (m) => f.some((E) => E.toLowerCase() === m.toLowerCase()), p = {};
    for (const [m, E] of Object.entries(o))
      g(m) || (p[m] = u(m) ? !O(E) : E);
    for (const m of f) {
      const E = Object.keys(a).filter((w) => w.toLowerCase() === m.toLowerCase() && !O(a[w])).sort().map((w) => [w, a[w]]);
      E.length > 0 && (p[m] = u(m) ? !0 : E);
    }
    const y = JSON.stringify(p), _ = [.../* @__PURE__ */ new Set([...r?.attributeKeys ?? [], ...Object.keys(o)])].filter((m) => !g(m) && !u(m)).sort().filter((m) => {
      const E = T(a, m);
      return E !== void 0 && E !== T(o, m);
    }).map((m) => [m, T(a, m)]), I = d.length > 0 ? `${y}|${JSON.stringify(d)}` : y, k = _.length > 0 ? `${I}>${JSON.stringify(_)}` : I, C = r?.alternateTargetPageIdentifiers ? et(r, i) : void 0, A = C !== void 0 && C !== n ? `${k}@${C}` : k, b = Rs(t.getPreselectFills(i, n) ?? s, a);
    return b ? { digest: se(`${A}#${b}`), unmarkedDigest: se(A) } : { digest: se(A) };
  } catch {
    return {};
  }
}
function yi(t, e) {
  return t !== void 0 && e.digest !== void 0 && (t === e.digest || t === e.unmarkedDigest);
}
function vi(t, e, n, i) {
  return Fn(t, e, n.digest, i) || n.unmarkedDigest !== void 0 && Fn(t, e, n.unmarkedDigest, i);
}
function uo(t, e, n, i, r, s, o, a = !1, c, u = a, l, d, f, g = !1, p) {
  if (!He(t))
    return !1;
  const y = c ? { intent_kind: c.replace("intent_", "") } : {}, _ = pt(e, i);
  if (_ && !ot(_))
    return !1;
  if (_ && ne(_) && t.supportsPreselectTarget?.() !== !0)
    return U(t, "skipped", "unsupported_launcher", y), !1;
  const I = _?.targetPageIdentifierAttribute !== void 0, k = _ && (I || _.alternateTargetPageIdentifiers) ? et(_, t.filterAttributes(r)) : i;
  if (k === void 0) {
    const G = _ !== void 0 && et(_, r) !== void 0;
    return U(t, "missed", "no_target_page_identifier", {
      ...y,
      ...G ? { cause: "filtered" } : {}
    }), !1;
  }
  const C = _ ? ln(t, _, r) : {}, A = t.getOutgoingAttributes(r, i), b = _ ? Dc(_, A) : void 0;
  if (b)
    return U(t, "skipped", `skip_value:${b}`, y), !1;
  const m = mi(e, n, _, r), E = yn(t, e, i, r), w = E.digest;
  if (c && vi(e, i, E, c !== "intent_cart"))
    return U(t, "skipped", "active_preselection", y), !0;
  if (a && Je(m)?.byEvent)
    return U(t, "skipped", "active_preselection"), !1;
  const M = w !== void 0 ? Je(m) : null;
  if (w !== void 0) {
    if (yi(M?.attributesDigest, E))
      return U(t, "skipped", "active_preselection", y), !0;
    Ma(
      m,
      w,
      u || !!c && Je(m)?.byEvent === !0
    );
  }
  const D = Object.keys(C).filter((G) => T(A, G) === C[G]);
  U(t, "fired", g ? "intent_refire" : s, {
    identity_types: Vt(It(t.filteredUser)),
    ...l ? { email_source: "input" } : {},
    ...l?.replaced ? { email_replaced: !0 } : {},
    ...c ? {
      ...y,
      intent_route: f ? f.route : "entry",
      ...d ? { intent_source: d } : {},
      ...f ? { logged_in: f.loggedIn } : {}
    } : {},
    ...gi(t),
    ...D.length > 0 ? { defaulted_keys: D.join(",") } : {}
  });
  const x = `${e}:${i}`, ce = or(
    rr,
    x,
    Xa(
      e,
      i,
      w,
      c === "intent_cart",
      _ ? di(_) ?? null : void 0
    )
  ), $ = w !== void 0 ? or(sr, m, M) : void 0;
  let B = !1;
  const X = () => {
    B || (B = !0, $ && ar(
      sr,
      m,
      $,
      (G) => Da(m, G, w)
    ), ar(
      rr,
      x,
      ce,
      (G) => Qa(e, i, G, w)
    ));
  }, S = _ ? Ul(t, _, r) : void 0, Y = {
    attributes: { ...r, [Zs]: o },
    preselect: !0,
    identifier: k,
    // The entry that fired travels with the call, so its defaults and cache keys never come from another entry whose
    // target value the call's identifier also matches.
    ...k !== i ? { [qn]: i } : {},
    omitUrl: !0,
    ...l ? {
      [zt]: {
        key: l.key,
        mpid: N(t.filteredUser),
        ...l.replaced ? { replaced: !0 } : {}
      }
    } : {},
    ...f ? {
      [Yn]: {
        mpid: N(t.filteredUser),
        requireLogin: f.requireLogin,
        ...typeof t.getIdentityCallCount == "function" ? { identityCallCount: t.getIdentityCallCount() } : {}
      }
    } : {},
    ...S ? { [Bn]: S } : {}
  };
  return S && p && lo.set(Y, p), Kl(t, Y, X), !0;
}
function vn(t, e, n, i, r, s, o, a, c) {
  return uo(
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
function xl(t, e) {
  if (!e.accountId || !e.isKitReady())
    return;
  const n = tn(e.accountId);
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
  if (!te(e.filteredUser) || (pe(e.accountId), N(e.filteredUser) !== n.mpid))
    return;
  const i = V(e.accountId, n.pathname);
  if (!i || i.targetPageIdentifier !== n.identifier)
    return;
  if (!n.byEvent && cn(e)) {
    U(e, "missed", "recovery_awaits_intent");
    return;
  }
  const r = kr(n.attributes), s = ao(e, i, r);
  if (s.length > 0) {
    for (const o of s)
      U(e, "missed", `missing_persisted_attribute:${o}`, gi(e));
    return;
  }
  vn(
    e,
    e.accountId,
    n.identifier,
    r,
    "recovered",
    Ct("recovered", i, n.pathname)
  );
}
function fo(t, e, n) {
  if (e.waitingFor !== "intent" || e.intentSeen)
    return !1;
  const i = V(t.accountId, e.pathname);
  return !!i && i === V(t.accountId, n);
}
function Xn(t, e) {
  ci(t) && U(t, "missed", "left_trigger_path", {
    waiting_for: e.waitingFor,
    has_identity: te(t.filteredUser),
    ...rn(e.triggeredAt)
  });
}
function nt(t, e, n, i = window.location.pathname, r, s = Date.now(), o) {
  const a = t.pending.filter((l) => l.pathname !== i);
  if (a.length > 0) {
    const l = e.accountId ? tn(e.accountId) : null;
    e.accountId && l && a.some((d) => d.pathname === l.pathname) && pe(e.accountId), a.forEach((d) => {
      fo(e, d, i) ? t.intentWaitMovedWithin = V(e.accountId, i) : Xn(e, d);
    }), t.pending = t.pending.filter((d) => d.pathname === i);
  }
  const c = Ge(t), u = c !== void 0 && c.pathname === i && tt(c.event);
  if (c && !u) {
    const l = V(e.accountId, c.pathname);
    R(c.pathname) !== R(i) && l?.releaseHoldOnRouteChange ? (Ei(t, e, c, "hold_released_on_route_change"), t.pending = t.pending.filter((d) => d.pathname === c.pathname ? (Xn(e, d), !1) : !0)) : cr(e, c, i);
  }
  Hl(t, e, n, i, r, s, u, o), u && t.scheduledDispatch === void 0 && cr(e, c, i);
}
function cr(t, e, n) {
  U(t, "missed", "hold_cancelled", {
    held_ms: Date.now() - e.heldAt,
    same_path: e.pathname === n
  });
}
function Hl(t, e, n, i, r, s, o, a) {
  const c = t.pending.find((d) => R(d.pathname) === R(i));
  a ?? (a = ke(n) ?? c?.intentSeen ?? ke(c?.event));
  const u = { event: n, pathname: i, triggeringUserId: r, triggeredAt: s, intentSeen: a };
  if (e.isTargetingDisabled() || !e.isPreselectionPrivacyAllowed())
    return;
  const l = V(e.accountId, i);
  if (!l) {
    Vl(e, i);
    return;
  }
  if (l.alternateTargetPageIdentifiers && !ke(n) && !je(l, n) && Oc(l), !(r !== void 0 && N(e.filteredUser) !== r)) {
    if (!a && !je(l, n) && cn(e))
      return Gl(t, e, u, l, c);
    if (!e.isKitReady())
      return jl(t, e, u, l);
    if (e.isPreselectionEnabled()) {
      if (Ii(e, l, n), !mn(e, l, n, a)) {
        U(e, "missed", "no_valid_identity", so(e, l)), Ee(t, e, { ...u, waitingFor: "identity" });
        return;
      }
      if (l.dispatchDelayMs !== void 0 && !je(l, n) && !at(n) && !a)
        return Wl(t, e, u, l.dispatchDelayMs, o);
      go(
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
function Gl(t, e, n, i, r) {
  const s = t.intentWaitMovedWithin === i;
  t.intentWaitMovedWithin = void 0;
  const o = s || r?.waitingFor === "intent" && r.awaitingIntentLogged === !0, a = e.isKitReady() && e.isPreselectionEnabled();
  Ee(t, e, {
    ...n,
    // Bound to an identified shopper, as a timer hold is, so another user's click never sends
    // this page view's attributes. A guest stays unbound so signing in at checkout still fires.
    triggeringUserId: n.triggeringUserId ?? (te(e.filteredUser) ? N(e.filteredUser) : void 0),
    waitingFor: "intent",
    awaitingIntentLogged: o || a
  }), !o && a && U(e, "held", "awaiting_intent"), a && Ii(e, i, n.event);
}
function jl(t, e, n, i) {
  const { event: r, pathname: s, intentSeen: o } = n;
  if (no(t, e, r, s))
    return;
  const a = [], c = N(e.filteredUser);
  if (e.accountId && c && te(e.filteredUser)) {
    const { collected: u, missingKeys: l, formEmail: d } = De(e, r, i);
    if (l.length === 0 && !d) {
      const f = kr(u);
      (je(i, r) || !!o ? Xi(
        e.accountId,
        s,
        i.targetPageIdentifier,
        f,
        c,
        !0
      ) : Xi(e.accountId, s, i.targetPageIdentifier, f, c)) || a.push(jt("queued", "persist_failed"));
    } else if (i.targetPageIdentifierAttribute !== void 0 && l.some((f) => f.toLowerCase() === i.targetPageIdentifierAttribute.toLowerCase())) {
      const f = tn(e.accountId);
      f && R(f.pathname) === R(s) && pe(e.accountId);
    }
  }
  Ee(t, e, { ...n, storedDiagnostics: a, waitingFor: "launcher" });
}
function Wl(t, e, n, i, r) {
  const { event: s, pathname: o, triggeredAt: a } = n, c = N(e.filteredUser), u = Math.min(i, Math.max(0, a + i - Date.now())), l = { event: s, pathname: o, heldAt: Date.now(), heldForUserId: c, triggeredAt: a };
  t.scheduledDispatch = l, r || U(e, "held", "dispatch_delay", { delay_ms: u }), t.dispatchTimer = setTimeout(() => {
    t.dispatchTimer = void 0, t.scheduledDispatch = void 0, Ei(t, e, l);
  }, u);
}
function Ii(t, e, n) {
  if (!t.accountId) return;
  const i = Pe(e), r = e.readEmailInput === !0 && !!i && (_i(t, i, n.EventAttributes ?? {}) || ro(t, e, {}, n) !== void 0);
  Va(
    t.accountId,
    e.targetPageIdentifier,
    te(t.filteredUser) || r
  );
}
function Vl(t, e) {
  const n = t.accountId;
  !n || t.isKitReady() && !t.isPreselectionEnabled() || ie(n).forEach((i) => {
    gs(i).some((r) => _c(r, e)) && za(n, i.targetPageIdentifier);
  });
}
function Ei(t, e, n, i, r) {
  $l(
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
function $l(t, e, n, i, r, s, o, a) {
  const c = V(e.accountId, i);
  if (!c || e.isTargetingDisabled() || !e.isPreselectionPrivacyAllowed())
    return;
  const u = { event: n, pathname: i, triggeringUserId: r, triggeredAt: s, intentSeen: a };
  if (!a && !je(c, n) && !at(n) && cn(e)) {
    const l = e.isKitReady() && e.isPreselectionEnabled();
    Ee(t, e, { ...u, waitingFor: "intent", awaitingIntentLogged: l }), l && U(e, "held", "awaiting_intent");
    return;
  }
  if (!e.isKitReady()) {
    Ee(t, e, { ...u, waitingFor: "launcher" });
    return;
  }
  if (e.isPreselectionEnabled()) {
    if (!mn(e, c, n, a)) {
      U(e, "missed", "no_valid_identity", so(e, c)), Ee(t, e, { ...u, waitingFor: "identity" });
      return;
    }
    N(e.filteredUser) === r && go(t, e, n, i, c, r, s, o, a);
  }
}
function go(t, e, n, i, r, s, o, a, c, u) {
  if (!e.isPreselectionPrivacyAllowed()) return;
  const { collected: l, missingKeys: d, formEmail: f } = De(e, n, r), g = { event: n, pathname: i, triggeringUserId: s, triggeredAt: o, intentSeen: c }, p = t.lastResolvedPageView, y = W[W.length - 1], _ = R(i);
  if (at(n) && p && p.accountId === e.accountId && p.pathname === _ && p.route === y && p.userId === N(e.filteredUser) && p.identifier === r.targetPageIdentifier && p.attributeKeys.some(
    (m) => r.attributeKeys.includes(m) && O(T(l, m))
  ))
    return;
  if (d.length > 0) {
    const m = It(e.filteredUser), E = Pe(r);
    for (const w of d)
      U(e, "missed", `missing_attribute:${w}`, {
        identity_types: Vt(m),
        key_is_identity: m.some((M) => M.toLowerCase() === w.toLowerCase()),
        ...w === E ? { email_reason: Ol(e, r, w, n) } : {},
        ...gi(e)
      });
    Ee(t, e, { ...g, waitingFor: "attribute" });
    return;
  }
  const I = c ?? ke(n);
  if (I && !St(e, l, r.targetPageIdentifier)) {
    t.noEmailLoggedPathname !== _ && (t.noEmailLoggedPathname = _, U(e, "missed", "no_strict_email", {
      intent_kind: I.replace("intent_", ""),
      has_identity: te(e.filteredUser)
    })), Ee(t, e, { ...g, intentSeen: I, waitingFor: "attribute" });
    return;
  }
  t.noEmailLoggedPathname = void 0, u && (t.pending = t.pending.filter((m) => m !== u));
  const k = je(r, n), C = I ?? (k ? "event" : tt(n) ? "pathname" : "pageview"), A = s !== void 0 ? s : te(e.filteredUser) ? N(e.filteredUser) : void 0;
  uo(
    e,
    e.accountId || "",
    R(i),
    r.targetPageIdentifier,
    l,
    a ?? (I ? "intent" : k ? "event_trigger" : "fired"),
    Ct(C, r, i),
    k && !I,
    I,
    k,
    f,
    I ? t.intentSource : void 0,
    void 0,
    t.lateRefire === !0,
    () => Sl(t, e, { ...g, triggeringUserId: A, waitingFor: "attribute" })
  ) && (Et(n) || k) && (t.lastResolvedPageView = {
    accountId: e.accountId,
    pathname: _,
    route: y,
    userId: N(e.filteredUser),
    identifier: r.targetPageIdentifier,
    attributeKeys: Object.keys(l)
  });
}
function lr(t, e, n = window.location.pathname) {
  t.cartPageViewPathname = R(n), ho(t, e, n);
}
function ho(t, e, n) {
  const i = bt(e.accountId);
  if (!i || !ot(i) || t.cartPageViewPathname !== R(n) || !zs(i) || // The cart entry's own route waits for its add-to-cart click, and another entry's route is a checkout step the
  // shopper reaches after the cart, where a call made for the cart page is rarely used.
  V(e.accountId, n) !== void 0 || !He(e)) {
    t.cartPageViewPathname = void 0;
    return;
  }
  if (!e.isKitReady()) return;
  if (!e.isPreselectionEnabled()) {
    t.cartPageViewPathname = void 0;
    return;
  }
  const r = e.accountId;
  if (oc(r, i.targetPageIdentifier, se(Us(n)))) {
    t.cartPageViewPathname = void 0;
    return;
  }
  const s = Ns(e, i.cartUserAttribute);
  if (!(Ds(s) || Ya(r, N(e.filteredUser))) || !te(e.filteredUser)) return;
  const a = Fs(s);
  if (a !== void 0 && rc(r, i.targetPageIdentifier, a, N(e.filteredUser)))
    return;
  const { collected: c, missingKeys: u } = De(e, el, i, !1);
  if (u.length > 0 || !St(e, c, i.targetPageIdentifier)) return;
  t.cartPageViewPathname = void 0;
  const l = yn(e, r, i.targetPageIdentifier, c), d = Je(mi(r, i.targetPageIdentifier, i, c));
  vi(r, i.targetPageIdentifier, l) || yi(d?.attributesDigest, l) || vn(
    e,
    r,
    i.targetPageIdentifier,
    c,
    "fired",
    Ct("pageview_cart", i),
    void 0,
    void 0,
    { requireLogin: !1 }
  );
}
function Bl(t, e, n = window.location.pathname) {
  if (xl(t, e), ul(t, e), t.cartPageViewPathname !== void 0 && ho(t, e, n), t.pending.length === 0)
    return;
  const i = t.pending;
  t.pending = [], i.forEach((r) => {
    const { event: s, pathname: o, storedDiagnostics: a, triggeringUserId: c, triggeredAt: u, waitingFor: l, intentSeen: d } = r, f = ci(e), g = te(e.filteredUser), p = rn(u);
    if (f && l === "identity" && g && U(e, "identity_arrived", "pending_identity", {
      ...p,
      on_trigger_path: o === n
    }), o !== n) {
      fo(e, r, n) ? t.intentWaitMovedWithin = V(e.accountId, n) : Xn(e, { waitingFor: l, triggeredAt: u });
      return;
    }
    if (l === "intent" && !d) {
      const y = V(e.accountId, o);
      if (y && cn(e)) {
        !r.awaitingIntentLogged && e.isKitReady() && e.isPreselectionEnabled() && (U(e, "held", "awaiting_intent"), Ii(e, y, s), r.awaitingIntentLogged = !0), t.pending.push(r);
        return;
      }
    }
    f && a?.forEach((y) => e.logPlacementDiagnostic(y)), t.scheduledDispatch?.pathname !== o && Js(
      t,
      r.lateRefire === !0,
      () => nt(t, e, s, o, c, u, d)
    );
  });
}
function Yl() {
  return {
    context: null,
    lifecycle: "idle",
    recreateInFlight: null
  };
}
function ql(t, e) {
  t.context = {
    accountId: e.accountId,
    launcherOptions: { ...e.launcherOptions },
    legacyRoktExtensions: [...e.legacyRoktExtensions]
  };
}
function zl(t) {
  t.lifecycle = "attached";
}
function Xl(t) {
  t.lifecycle !== "idle" && (t.lifecycle = "terminated");
}
function Ql(t) {
  t.lifecycle = "terminated";
}
function Jl(t) {
  t.context = null, t.lifecycle = "idle", t.recreateInFlight = null;
}
function Zl(t, e, n) {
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
const ur = "rokt:intent", dr = "LEAD_CAPTURE_SUBMITTED";
class eu {
  constructor(e) {
    this.handlers = e, this.config = null, this.dispatchedForPageView = !1;
  }
  configure(e) {
    this.config = e, this.dispatchedForPageView = !1, this.detachListeners(), this.isIdentityCaptureBridgeEnabled(this.config) && (this.leadCaptureSubmittedListener = (n) => {
      const i = this.parseLeadCaptureSubmittedPayload(n);
      i && this.handlers.onLeadCaptureSubmitted(i);
    }, window.addEventListener(dr, this.leadCaptureSubmittedListener)), this.isExitIntentBridgeEnabled(this.config) && (this.exitIntentListener = (n) => this.handleExitIntentEvent(n), window.addEventListener(ur, this.exitIntentListener));
  }
  resetPageViewState() {
    this.dispatchedForPageView = !1;
  }
  dispose() {
    this.detachListeners(), this.config = null, this.dispatchedForPageView = !1;
  }
  detachListeners() {
    this.exitIntentListener && (window.removeEventListener(ur, this.exitIntentListener), this.exitIntentListener = void 0), this.leadCaptureSubmittedListener && (window.removeEventListener(dr, this.leadCaptureSubmittedListener), this.leadCaptureSubmittedListener = void 0);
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
    const a = {}, c = this.allowCustomUserAttributes(this.config), u = this.getAllowedUserAttributeKeys(this.config);
    this.mergeLeadCaptureUserAttributes(
      a,
      v(i.userAttributes) ? i.userAttributes : null,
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
const Dt = ["noTargeting", "noFunctional", "doNotShareOrSell"], tu = { noTargeting: !1, noFunctional: !1, doNotShareOrSell: !1 }, re = "Rokt", nu = 7, iu = {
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
function fr(t) {
  if (!h(t) || t === "")
    return;
  const e = t.toLowerCase(), n = L().IdentityType;
  return n && K(n.getIdentityType) ? n.getIdentityType(e) !== !1 ? e : void 0 : Object.prototype.hasOwnProperty.call(iu, e) ? e : void 0;
}
const Ft = 181, ru = "selectPlacements", su = ["paypalpayerid"], ou = "Auto Button Click", au = "Auto Link Click", gr = "rokt_placement", cu = /^[a-z0-9-]+(\.[a-z0-9-]+)*$/, lu = 500, uu = "apps.roktecommerce.com", du = 0.1, fu = "ThankYouPageJourney", gu = "rokt-launcher", hu = "rokt-thank-you-element", hr = "data-rokt-kit", pr = "userIdentifiedInWorkspace", mr = 3, pu = 2, mu = "page_events", _u = "page_view_attributes", yu = "mparticle_session_id", Ln = "mparticle_device_id", vu = "mpid", On = "exit-intent", Iu = [
  "3479519924056514560",
  "3484183287406608384",
  "3198447216177237634",
  "3292347205549055462"
], Eu = "exit-intent-placement", Tn = "exitIntentOrigin", Pu = 500, Pi = {
  UNKNOWN_ERROR: "UNKNOWN_ERROR",
  UNHANDLED_EXCEPTION: "UNHANDLED_EXCEPTION",
  IDENTITY_REQUEST: "IDENTITY_REQUEST",
  LOG_DELIVERY_FAILURE: "LOG_DELIVERY_FAILURE"
}, _t = {
  ERROR: "ERROR",
  INFO: "INFO",
  WARNING: "WARNING"
}, Au = "apps.rokt-api.com", wu = "/v1/log", bu = "/v1/errors", Cu = 10, Su = 200, Lu = ["active_time_on_site_ms", "total_time_on_site_ms"];
function L() {
  return window.mParticle;
}
function _r(t, e) {
  const i = [In(t), "/wsdk/integrations/launcher.js"].join("");
  return !e || e.length === 0 ? i : i + "?extensions=" + e.join(",");
}
function yr(t) {
  return [In(t), "/rokt-elements/rokt-element-thank-you.js"].join("");
}
function In(t) {
  const e = t !== void 0 ? t : Au;
  return e.includes("://") ? e.replace(/\/+$/, "") : ["https://", e].join("");
}
function po(t, e, n) {
  if (t)
    return t.startsWith("http://") || t.startsWith("https://") ? t : "https://" + t;
  const r = e?.includes("://") && !/^https?:\/\//i.test(e) ? void 0 : e;
  return In(r) + n;
}
function vr(t, e, n) {
  const i = document.getElementById(t);
  if (i)
    return i.hasAttribute(hr) ? null : (n?.onLoad && i.addEventListener("load", n.onLoad, { once: !0 }), n?.onError && i.addEventListener("error", n.onError, { once: !0 }), i);
  const r = document.head || document.body, s = document.createElement("script");
  return s.id = t, s.setAttribute(hr, ""), s.type = "text/javascript", s.src = e, s.async = !0, s.crossOrigin = "anonymous", s.fetchPriority = "high", n?.onLoad && (s.onload = n.onLoad), n?.onError && (s.onerror = n.onError), r.appendChild(s), null;
}
function Ir(t) {
  try {
    return new URL(t, window.location.href);
  } catch {
    return null;
  }
}
function Er(t) {
  if (!t)
    return "origin=unparseable extensions=";
  const e = (t.searchParams.get("extensions") ?? "").slice(0, Su);
  return `origin=${t.origin} extensions=${e}`;
}
function ze(t) {
  if (!t)
    return [];
  const e = Rr(t);
  return e === void 0 ? (console.error("Settings string contains invalid JSON"), []) : e;
}
function Pr(t) {
  const e = t ? ze(t) : [], n = [], i = [];
  let r = !1;
  for (let s = 0; s < e.length; s++) {
    const o = e[s].value;
    o === "thank-you-journey" ? (r = !0, i.push(fu)) : n.push(o);
  }
  return {
    roktExtensionsQueryParams: n,
    legacyRoktExtensions: i,
    loadThankYouElement: r
  };
}
async function Ou(t, e) {
  const n = [];
  if (e)
    for (const i of t)
      n.push(e.use(i));
  return Promise.all(n);
}
function Ar(t) {
  if (!t)
    return {};
  const e = {};
  for (let n = 0; n < t.length; n++) {
    const i = t[n];
    e[i.jsmap] = i.value;
  }
  return e;
}
function wr(t) {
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
function br(t, e, n) {
  return L().generateHash([t, e, n].join(""));
}
function Tu(t) {
  let i = "mParticle_wsdkv_" + L().getVersion() + "_kitv_" + "3.46.0";
  return t && (i += "_" + t), i;
}
function Cr(t) {
  return !!(t && Iu.includes(t));
}
function Qn(t) {
  const e = document.createElement("iframe");
  e.style.display = "none", e.setAttribute("sandbox", "allow-scripts allow-same-origin"), e.src = t, e.onload = function() {
    e.onload = null, e.parentNode && e.parentNode.removeChild(e);
  };
  const n = document.body || document.head;
  n && n.appendChild(e);
}
function Sr(t, e) {
  const n = se(window.location.origin);
  if (it._allowedOriginHashes.indexOf(n) === -1 || Math.random() >= du)
    return;
  const r = window.__rokt_li_guid__;
  if (!r || t && t.includes("://") && !/^https:\/\//i.test(t))
    return;
  const s = ti(window.location.href), o = "version=" + encodeURIComponent(e ?? "") + "&launcherInstanceGuid=" + encodeURIComponent(r) + "&pageUrl=" + encodeURIComponent(s), a = t ? In(t) : "https://apps.rokt.com";
  Qn(a + "/v1/wsdk-init/index.html?" + o), Qn(
    "https://" + uu + "/v1/wsdk-init/index.html?" + o + "&isControl=true"
  );
}
function ku() {
  return typeof window < "u" && !!window.location?.search?.toLowerCase().includes("mp_enable_logging=true");
}
function Ru() {
  if (typeof window > "u")
    return;
  const t = window.location?.href;
  return t ? ti(t) : void 0;
}
function Mu() {
  return typeof window < "u" ? window.navigator?.userAgent : void 0;
}
class mo {
  constructor() {
    this._logCount = {};
  }
  incrementAndCheck(e) {
    const i = (this._logCount[e] || 0) + 1;
    return this._logCount[e] = i, i > Cu;
  }
}
class yt {
  constructor(e, n, i, r, s) {
    this._reporter = "mp-wsdk";
    const o = e.isLoggingEnabled;
    this._integrationName = n || "", this._launcherInstanceGuid = i, this._accountId = r || null, this._rateLimiter = s || new mo(), this._isEnabled = ku() || o;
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
          code: r || Pi.UNKNOWN_ERROR,
          url: Ru(),
          deviceInfo: Mu(),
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
class Lr {
  constructor(e, n, i, r, s) {
    this._transport = new yt(e, n, i, r, s), this._errorUrl = po(e?.errorUrl, e?.integrationDomain, bu);
  }
  report(e) {
    if (!e) return;
    const n = e.severity || _t.ERROR;
    this._transport.send(this._errorUrl, n, e.message, e.code, e.stackTrace);
  }
}
class Or {
  constructor(e, n, i, r, s, o) {
    this._intentObserveLines = 0, this._transport = new yt(e, i, r, s, o), this._placementDiagnosticTransport = new yt(
      e,
      i,
      r,
      s
    ), this._preselectOutcomeTransport = new yt(e, i, r, s), this._loggingUrl = po(e?.loggingUrl, e?.integrationDomain, wu), this._errorReportingService = n;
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
      _t.INFO,
      n.message,
      n.code,
      void 0,
      (i) => {
        if (this._errorReportingService) {
          const r = typeof i.statusCode == "number";
          this._errorReportingService.report({
            message: "LoggingService: Failed to send log: " + i.message,
            code: Pi.LOG_DELIVERY_FAILURE,
            severity: r ? _t.ERROR : _t.WARNING
          });
        }
      }
    );
  }
}
function Du(t, e) {
  const n = Kt(window.location.href), i = t.EventAttributes?.title, r = h(i) ? i : void 0, s = Kr(t.EventAttributes, e) ? r : r || document.title, o = No(), a = t.ActiveTimeOnSite;
  return {
    pageUrl: n,
    sourceMessageId: t.SourceMessageId,
    timestamp: t.Timestamp,
    ...s ? { pageTitle: s } : {},
    ...o !== void 0 ? { canonicalUrl: o } : {},
    ...Number.isFinite(a) ? { activeTimeOnSite: a } : {}
  };
}
const q = class q {
  constructor() {
    this.name = re, this.id = Ft, this.moduleId = Ft, this.isInitialized = !1, this.launcher = null, this.filters = {}, this.userAttributes = {}, this._perCallMappedNames = /* @__PURE__ */ new Set(), this.userIdentifiedInWorkspace = !1, this.testHelpers = null, this.placementEventMappingLookup = {}, this.placementEventAttributeMappingLookup = {}, this.integrationName = null, this.errorReportingService = null, this.loggingService = null, this._thankYouElementOnLoadCallback = null, this._isThankYouElementLoaded = !1, this._workspaceSearchInFlightPromise = null, this._launcherAttachState = Yl(), this._exitIntentConfig = null, this._exitIntentWatcher = new eu({
      isKitReady: () => this.isKitReady(),
      onExitIntent: (e, n) => this.handleExitIntent(e, n),
      onLeadCaptureSubmitted: (e) => this.applyIdentityCapturePayload(e.identities, e.userAttributes)
    }), this._exitIntentEnabledForAccount = !1, this._pendingInitWarnings = [], this._consentPrivacyWarnings = /* @__PURE__ */ new Set(), this._consentMappings = [], this._effectivePrivacyFlags = null, this._privacyControlLauncher = null, this._privacyControlUnsent = !1, this._isRefreshingConsentPrivacy = !1, this._hasDerivedPrivacyFlags = !1, this._isLauncherCreatedRestricted = !1, this._launcherBeforeCreation = null, this.accountId = null, this._preselectState = Cl(), this._identityCallCount = 0, this._initGeneration = 0, this._lastNonModifyCallCount = 0, this._lastIdentifyCallCount = 0, this._lastObservedIdentityCallCount = 0, this._hasCoreIdentityHook = !1, this._lastSeenLoggedIn = !1, this._isModifyIdentityCallInProgress = !1, this._isIdentifyIdentityCallInProgress = !1, this._optOutGeneration = 0, this._logoutGeneration = 0, this._loginClearedGeneration = 0, this._waitCancelers = /* @__PURE__ */ new Set(), this._isOptedOut = !1, this._needsWorkspaceSearch = !1, this._launcherAttachSeq = 0, this._workspaceSearchSeq = 0, this.supportsLinkIntentWithholding = !0;
  }
  // Read by the core SDK on each click, before the click can move the route, so an entry's commit labels apply only on
  // its own pathnames.
  get checkoutIntentSelectors() {
    return yl(this.accountId, window.location.pathname);
  }
  // ---- Private helpers ----
  getEventAttributeValue(e, n) {
    const i = e && e.EventAttributes;
    if (!i)
      return null;
    const r = T(i, n);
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
      if (O(s))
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
      i = ti(window.location.href);
      const r = $i(), s = Du(e, n);
      r.push(s);
      const o = Math.min(r.length, Ur), a = ko(r);
      if (a === 0) {
        const c = kn() ? "quota" : "ls_unavailable";
        this.loggingService?.log({
          message: `Rokt Kit: Failed to persist page view for ${i} [reason: ${c}]`,
          code: "PAGE_VIEW_CAPTURE_FAILED"
        });
      } else a < o && this.loggingService?.log({
        message: `Rokt Kit: Page view storage reduced from ${o} to ${a} record(s) under quota pressure [reason: quota_eviction]`,
        code: "PAGE_VIEW_QUOTA_EVICTION"
      });
    } catch (r) {
      const s = kn() ? "exception" : "ls_unavailable", o = r instanceof Error ? r.message : String(r);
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
    const i = Bt(this.accountId, e, n);
    if (!(i && ne(i) && (!this.supportsPreselectTarget() || !He(this.buildPreselectHost()))))
      return i;
  }
  // The entry a speculative call was fired for, by the targetPageIdentifier its fire keys its records under.
  findFiredEntry(e) {
    if (this.isPreselectionEnabled())
      return pt(this.accountId, e);
  }
  // What the speculative call for the entry keyed entryKey fills in over these attributes, the ones it was fired with.
  // An identity the call carries already holds its key, so a default never stands in for it.
  buildPreselectAttributeDefaults(e, n) {
    const i = this.findFiredEntry(e);
    if (!i)
      return;
    const r = ln(this.buildPreselectHost(), i, n), s = this.filters || {};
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
    const e = L().Rokt;
    return K(e?.hashSha256) ? (n) => e.hashSha256(n) : void 0;
  }
  flushPendingPreselectDispatches() {
    Bl(this._preselectState, this.buildPreselectHost());
  }
  isLauncherReadyToAttach() {
    return !!window.Rokt && K(window.Rokt.createLauncher);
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
    return i && e[i] && (n[q.EMAIL_SHA256_KEY] = e[i]), i && delete n[i], n;
  }
  getOwningLogEvent() {
    const e = this.getOwningInstanceName(), n = this.getOwningInstance();
    if (K(n?.logEvent))
      return n.logEvent.bind(n);
    if (!(e && e !== "default_instance"))
      return K(L()?.logEvent) ? L().logEvent.bind(L()) : void 0;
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
    const i = L().EventType.Other, r = {}, s = Object.keys(e);
    for (let o = 0; o < s.length; o++)
      su.indexOf(s[o].toLowerCase()) === -1 && (r[s[o]] = e[s[o]]);
    n(ru, i, r);
  }
  setRoktSessionId(e) {
    if (!(!e || typeof e != "string"))
      try {
        const n = this.getOwningInstance();
        n && K(n.setIntegrationAttribute) && n.setIntegrationAttribute(Ft, {
          roktSessionId: e
        });
      } catch {
      }
  }
  readMpSessionId() {
    const e = this.getOwningInstanceName(), n = this.getOwningInstance(), r = n?._SessionManager ?? n?.sessionManager ?? (!e || e === "default_instance" ? L()?.sessionManager : void 0), s = r?.getSessionId ?? r?.getSession;
    if (K(s))
      return s.call(r) || void 0;
  }
  // Under noRoktFunctional, Rokt does not receive an anonymous shopper's MPID or device ID: one with no identity the
  // connection passes on. A copy goes to Rokt, so the selectPlacements event logged to mParticle keeps both. The keys
  // are removed last, so a partner, user or session attribute of the same name cannot put them back.
  withoutAnonymousMparticleIds(e, n) {
    if (!!Object.values(n || {}).some((s) => h(s) && s !== "") || !this.isRoktOnlyFunctionalOptOut())
      return e;
    const r = { ...e };
    return delete r[vu], delete r[Ln], r;
  }
  readMpDeviceId() {
    if (this.isDeviceIdDisabled())
      return;
    const e = this.getOwningInstanceName(), n = this.getOwningInstance();
    if (K(n?.getDeviceId))
      return n.getDeviceId() || void 0;
    if (!(e && e !== "default_instance"))
      return L()?.getDeviceId?.() || void 0;
  }
  // The default instance's store, as on a page's own call: every Rokt kit attaches to mParticle.Rokt, the default
  // instance's manager, which adds core's timers from that store. Keep the keys and the empty check in step with
  // src/roktManager.ts.
  readTimeOnSite() {
    const e = L().getInstance?.()?._Store, n = e?.getTimeOnSite?.(), i = e?.getTotalTimeOnSite?.();
    return {
      ...n ? { active_time_on_site_ms: n } : {},
      ...i ? { total_time_on_site_ms: i } : {}
    };
  }
  attachLauncher(e, n, i = []) {
    ql(this._launcherAttachState, {
      accountId: e,
      launcherOptions: n || {},
      legacyRoktExtensions: i
    });
    const r = {
      accountId: e,
      ...n || {}
    };
    this.applyPrivacyFlagsToOptions(r, this._effectivePrivacyFlags || tu), this._isLauncherCreatedRestricted = this._effectivePrivacyFlags !== null, this._launcherBeforeCreation = this.launcher;
    let s;
    this.isPartnerInLocalLauncherTestGroup() ? s = Promise.resolve(window.Rokt.createLocalLauncher(r)) : s = window.Rokt.createLauncher(r);
    const o = ++this._launcherAttachSeq, a = this._initStore, c = this._initManager, u = this._initRoktGen;
    return s.then(async (l) => {
      if (!(o !== this._launcherAttachSeq || !this.isOwningInitCurrent(a, c, u))) {
        try {
          await Ou([...i], l);
        } catch (d) {
          if (o !== this._launcherAttachSeq || !this.isOwningInitCurrent(a, c, u))
            return;
          throw d;
        }
        o !== this._launcherAttachSeq || !this.isOwningInitCurrent(a, c, u) || this.initRoktLauncher(l);
      }
    }).catch((l) => {
      if (o !== this._launcherAttachSeq || !this.isOwningInitCurrent(a, c, u))
        return;
      const d = this._launcherAttachState.lifecycle === "attached";
      if (Ql(this._launcherAttachState), !d) {
        const f = l instanceof Error ? l.message : String(l);
        this.loggingService?.log({
          message: `Rokt Kit: Failed to attach Rokt launcher: ${f}`,
          code: "LAUNCHER_ATTACH_FAILED"
        });
      }
      console.error("Error creating Rokt launcher:", l);
    });
  }
  recreateLauncherIfTerminated() {
    return Zl(
      this._launcherAttachState,
      this.isLauncherReadyToAttach(),
      (e) => this.attachLauncher(e.accountId, e.launcherOptions, e.legacyRoktExtensions)
    );
  }
  initRoktLauncher(e) {
    window.Rokt && (window.Rokt.currentLauncher = e), this.launcher = e, this.refreshConsentPrivacy(), zl(this._launcherAttachState);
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
    this.isInitialized = !0, Sr(this.domain, this.integrationName), n?.attachKit(this), this.pushExitIntentExtensionConfig(), this.flushPendingPreselectDispatches();
  }
  // Leaving the hook unset is what keeps History unpatched for workspaces that never
  // preselect. The core SDK reads onCheckoutIntent when it has a signal, so an account without
  // pre-selection entries never hears one.
  armPreselectPathnameTrigger() {
    Cn(window.location.pathname), this.onRouteChange = Ut(this.accountId) ? () => {
      this.refreshConsentPrivacy(), this.evaluatePreselectPathname();
    } : void 0, this.armPreselectEmailInputListener(), this.onCheckoutIntent = Ut(this.accountId) ? (e) => {
      try {
        this.refreshConsentPrivacy(), dl(this._preselectState, this.buildPreselectHost(), e);
      } catch {
        return;
      }
    } : void 0, this.onPaymentPick = Ut(this.accountId) ? (e) => {
      try {
        this.refreshConsentPrivacy(), pl(this._preselectState, this.buildPreselectHost(), e);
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
    this.disarmPreselectEmailInputListener(), Ic(this.accountId) && (this._preselectEmailInputListener = (e) => {
      if (!this.isOwningInitCurrent(this._initStore, this._initManager, this._initRoktGen)) {
        this.disarmPreselectEmailInputListener();
        return;
      }
      this.refreshConsentPrivacy();
      const n = e.type === "change" && e.isTrusted === !0 ? this.buildPreselectHost() : void 0, i = n?.filteredUser?.getMPID?.();
      if (xn(
        e,
        n !== void 0 && Tl(this._preselectState, n),
        i == null ? null : String(i)
      ), n === void 0) return;
      !Rl(this._preselectState, n, e, () => {
        this.refreshConsentPrivacy(), this._preselectState.pending.length > 0 && this.flushPendingPreselectDispatches();
      }) && this._preselectState.pending.length > 0 && kl(this._preselectState, n, e) && this.flushPendingPreselectDispatches();
    }, document.addEventListener("input", this._preselectEmailInputListener, !0), document.addEventListener("change", this._preselectEmailInputListener, !0), document.addEventListener("blur", this._preselectEmailInputListener, !0));
  }
  // A core released without the check reads false, so its page views are judged by their marker alone.
  isAutoLogPageViewOn() {
    const e = this.getOwningRoktManager();
    try {
      return K(e?.isAutoLogPageViewEnabled) && e.isAutoLogPageViewEnabled() === !0;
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
      return K(e?.isCheckoutIntentLive) && e.isCheckoutIntentLive() === !0;
    } catch {
      return !1;
    }
  }
  // True when the core SDK gives link clicks no checkout intent because this connection does not receive Auto Link
  // Click events. A core released without the check reads false, and turns intent off entirely in that case.
  isLinkIntentWithheld() {
    const e = this.getOwningRoktManager();
    try {
      return K(e?.areAutoLinkClicksForwarded) && e.areAutoLinkClicksForwarded() === !1;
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
    const e = this.getOwningInstanceName(), n = L()?.getInstance;
    if (K(n))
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
    So(
      e,
      n,
      o || s ? () => this.isOwnerStorageStillDisabled(o, s) : void 0
    );
  }
  getOwningCurrentUser() {
    const e = this.getOwningInstanceName(), n = this.getOwningInstance();
    return n?.Identity && K(n.Identity.getCurrentUser) ? n.Identity.getCurrentUser() ?? null : e && e !== "default_instance" ? null : L()?.Identity?.getCurrentUser?.() ?? null;
  }
  getOwningRoktManager() {
    const e = this.getOwningInstanceName(), n = this.getOwningInstance();
    if (n?._RoktManager)
      return n._RoktManager;
    if (!(e && e !== "default_instance"))
      return L()?.Rokt;
  }
  getOwningActiveForwarders() {
    const e = this.getOwningInstanceName(), n = this.getOwningInstance();
    return Array.isArray(n?._Store?.activeForwarders) ? n._Store.activeForwarders : K(n?._getActiveForwarders) ? n._getActiveForwarders() : !e || e === "default_instance" ? L()._getActiveForwarders() : [];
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
    if (K(n?._Consent?.isEnabledForUserConsent))
      return n._Consent.isEnabledForUserConsent(r, s);
    if (!s || !K(L().generateHash))
      return !1;
    const c = {}, u = s.getConsentState?.();
    if (u) {
      const d = u.getGDPRConsentState?.();
      if (d) {
        for (const g in d)
          if (Object.prototype.hasOwnProperty.call(d, g)) {
            const p = String(L().generateHash("1" + g));
            c[p] = d[g]?.Consented;
          }
      }
      const f = u.getCCPAConsentState?.();
      if (f) {
        const g = String(L().generateHash("2data_sale_opt_out"));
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
    const o = r === void 0 ? void 0 : io(r), a = this.buildPreselectHost();
    if (_i(a, e, {}, o, !1)) return "partner_email";
    if (!Ml(a, e, i, s)) return "form_changed";
  }
  // Whether this connection filters out the Email identity, or the identity mapped to the hashed email.
  isEmailIdentityFiltered() {
    const e = this.userIdentityFilters || [];
    if (e.includes(nu))
      return !0;
    const n = this._mappedEmailSha256Key, i = L().IdentityType || {}, r = n ? Object.keys(i).find((o) => o.toLowerCase() === n) : void 0, s = r ? i[r] : void 0;
    return typeof s == "number" && e.includes(s);
  }
  evaluatePreselectPathname() {
    const e = window.location.pathname;
    Cn(e), e !== this._lastPreselectPathname && (this.isTargetingDisabled() || (this._lastPreselectPathname = e, vl(this._preselectState, this.buildPreselectHost(), e), lr(this._preselectState, this.buildPreselectHost(), e)));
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
  // noRoktFunctional is noFunctional for the kit and the launcher only; core keeps mParticle's storage on.
  getInitPrivacyFlags() {
    const e = this.getOwningRoktManager()?.launcherOptions || {}, n = this.isDeviceIdDisabled();
    return {
      noTargeting: e.noTargeting === !0 || n,
      noFunctional: e.noFunctional === !0 || e.noRoktFunctional === !0 || n,
      doNotShareOrSell: e.doNotShareOrSell === !0
    };
  }
  // Writes restricting flags into launcher options; an unrestricted flag goes back to its init value.
  applyPrivacyFlagsToOptions(e, n) {
    const i = this.getOwningRoktManager()?.launcherOptions || {};
    for (const r of Dt)
      n[r] ? e[r] = !0 : Object.prototype.hasOwnProperty.call(i, r) ? e[r] = i[r] : delete e[r];
    i.noRoktFunctional === !0 && (e.noFunctional = !0), delete e.noRoktFunctional;
  }
  // Values match the flag names in any letter case; an unknown value is reported rather than dropped silently.
  parseConsentMappings(e) {
    if (!Array.isArray(e)) return [];
    const n = [];
    for (const i of e) {
      if (!i || !h(i.map) || !h(i.value)) continue;
      const r = i.value.trim().toLowerCase(), s = Dt.find((a) => a.toLowerCase() === r);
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
      noFunctional: s.noFunctional || r.noFunctional || n?.getNoFunctional?.() === !0 || n?.getNoRoktFunctional?.() === !0,
      doNotShareOrSell: s.doNotShareOrSell || r.doNotShareOrSell || n?.getDoNotShareOrSell?.() === !0
    }, a = Dt.some((p) => o[p] !== s[p]), c = this._effectivePrivacyFlags || s, u = !!this.launcher && this.launcher !== this._launcherBeforeCreation, l = this._isLauncherCreatedRestricted && u && this._privacyControlLauncher !== this.launcher;
    if (!a && !this._effectivePrivacyFlags && !l && !this._privacyControlUnsent || (this._effectivePrivacyFlags = a ? o : null, e)) return;
    c.noFunctional !== o.noFunctional && this.setOwnerDevicePersistenceDisabled(o.noFunctional), (o.noFunctional || o.noTargeting) && !(c.noFunctional || c.noTargeting) && Vi(), this.isPageHistoryAllowed() || (Tt(), kt()), c.noTargeting !== o.noTargeting && this._exitIntentEnabledForAccount && (this.configureExitIntentBridge(this.getEffectiveExitIntentConfig(this.accountId)), this.launcher && this.pushExitIntentExtensionConfig());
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
    const g = Dt.some((p) => c[p] !== o[p]);
    this.launcher && (g || this._privacyControlLauncher !== this.launcher) && this.sendPrivacyControl(this.launcher, o, u);
  }
  // A launcher marked as sent is never sent the same flags again, so it is marked only once the call is made,
  // and unmarked if the call fails, so the next refresh retries it.
  sendPrivacyControl(e, n, i) {
    if (i && (this._isLauncherCreatedRestricted = !1), !K(e.setPrivacyControl)) {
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
  // noRoktFunctional from the owning instance's init launcherOptions or the page, as getInitPrivacyFlags and
  // applyConsentPrivacy read them for the launcher. It holds whether or not noFunctional is also set, so a stricter
  // opt-out, such as noFunctional from consent mid-page, never turns the strip off.
  isRoktOnlyFunctionalOptOut() {
    const e = this.getOwningRoktManager()?.launcherOptions || {}, n = this.getOwningInstance()?._CookieConsentManager;
    return e.noRoktFunctional === !0 || n?.getNoRoktFunctional?.() === !0;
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
    return !!(L().config && L().config.isLocalLauncherEnabled && this.isAssignedToSampleGroup());
  }
  isAssignedToSampleGroup() {
    return Math.random() > 0.5;
  }
  getEffectiveExitIntentConfig(e) {
    return Cr(e) ? {
      identifier: Eu,
      signals: {
        mouseExitTop: !0,
        scrollUpFast: !0,
        idle: !0
      }
    } : null;
  }
  applyExitIntentExtensionOverride(e, n) {
    return e ? n.includes(On) ? n : [...n, On] : n;
  }
  extractExitIntentIdentifier(e) {
    return e ? h(e.identifier) && e.identifier.length > 0 ? e.identifier : h(e.placementIdentifier) && e.placementIdentifier.length > 0 ? e.placementIdentifier : null : null;
  }
  applyIdentityCapturePayload(e, n) {
    const i = {}, r = e.email;
    h(r) && r.length > 0 && (i.email = r);
    const s = e.mobile_number;
    h(s) && s.length > 0 && (i.mobile_number = s);
    const o = L().Identity?.modify;
    if (K(o) && Object.keys(i).length > 0)
      try {
        o({ userIdentities: i });
      } catch (c) {
        this.loggingService?.log({
          message: "Rokt Kit: identity capture modify failed",
          code: "EXIT_INTENT_IDENTITY_MODIFY_FAILED",
          additional_info: c instanceof Error ? { errorName: c.name, errorMessage: c.message } : void 0
        });
      }
    const a = L().Identity?.getCurrentUser?.();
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
      r[Tn] = !0;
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
    const i = Ir(e.src), r = Ir(n), s = Er(i);
    this.loggingService?.log({
      message: `Rokt Kit: attached to a launcher script already on the page [${s}]`,
      code: "LAUNCHER_SCRIPT_ADOPTED"
    }), i?.href !== r?.href && this.loggingService?.log({
      message: `Rokt Kit: the launcher script on the page differs from the one the kit builds [expected ${Er(r)}] [actual ${s}]`,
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
    !this._exitIntentConfig || !K(window.Rokt?.setExtensionData) || window.Rokt.setExtensionData({
      [On]: this._exitIntentConfig
    });
  }
  captureTiming(e) {
    window && L() && L().captureTiming && e && L().captureTiming(e);
  }
  // ---- Public methods (mParticle Kit Callbacks) ----
  /**
   * Initializes the Rokt forwarder with settings from the mParticle server.
   */
  init(e, n, i, r, s) {
    this._launcherAttachSeq += 1;
    const o = this.getOwningInstance(), a = this.getOwningInstance();
    this._initStore = o?._Store && o._Store === a?._Store ? o._Store : void 0, this._initManager = o?._CookieConsentManager && o._CookieConsentManager === a?._CookieConsentManager ? o._CookieConsentManager : void 0, this._initRoktGen = this.getOwningRoktManager()?._s?.initGeneration;
    const c = this._initStore, u = this._initManager, l = this._initRoktGen, d = ze(e.consentMappingSDK);
    this._consentMappings = this.parseConsentMappings(d), this._consentMappings.length && !K(this.getOwningInstance()?._CookieConsentManager?.replaceDerivedFlags) && this.warnConsentPrivacyOnce(
      "core_derived_flags",
      "Rokt Kit: consent mapping is configured but this mParticle SDK version cannot apply it"
    ), this.refreshConsentPrivacy(!0);
    const f = this._effectivePrivacyFlags?.noFunctional === !0 || this.getInitPrivacyFlags().noFunctional;
    this.setOwnerDevicePersistenceDisabled(f), f || this.isTargetingDisabled() ? Vi() : (Na(), Ka()), this.isPageHistoryAllowed() || (Tt(), kt());
    const g = e, p = g.accountId;
    this._initGeneration += 1, this._identityCallCount = 0, this._lastNonModifyCallCount = 0, this._lastIdentifyCallCount = 0, this._lastObservedIdentityCallCount = 0, this._hasCoreIdentityHook = !1, this._lastSeenLoggedIn = !1, this._loginClearedGeneration = 0, this._isModifyIdentityCallInProgress = !1, this._isIdentifyIdentityCallInProgress = !1, this._needsWorkspaceSearch = !1, this._workspaceSearchSeq += 1, this._userAttributesMpid = void 0, this._exitIntentEnabledForAccount = Cr(p);
    const y = this._exitIntentEnabledForAccount ? this.getEffectiveExitIntentConfig(p) : null;
    this._exitIntentEnabledForAccount ? this.configureExitIntentBridge(y) : this.configureExitIntentBridge(null), this.accountId = p || null;
    const _ = this.accountId ? pc(this.accountId, g.preselectionConfig) : void 0;
    this._perCallMappedNames = wo(
      ze(g.placementAttributesMapping)
    ), this.userAttributes = this.withoutCarryDeniedAttributes(s), this.armPreselectPathnameTrigger(), this._onboardingExpProvider = g.onboardingExpProvider;
    const I = ze(g.placementEventMapping);
    this.placementEventMappingLookup = Ar(I);
    const k = ze(
      g.placementEventAttributeMapping
    );
    this.placementEventAttributeMappingLookup = wr(k), this._mappedEmailSha256Key = fr(g.hashedEmailUserIdentityType), this._workspaceIdSyncApiKey = h(g.workspaceIdSyncApiKey) ? g.workspaceIdSyncApiKey : void 0;
    const C = this.getOwningRoktManager(), A = C?.domain, { roktExtensionsQueryParams: b, legacyRoktExtensions: m, loadThankYouElement: E } = Pr(
      g.roktExtensions
    ), w = this.applyExitIntentExtensionOverride(
      y,
      b
    ), M = {
      ...C?.launcherOptions || {}
    };
    this._effectivePrivacyFlags && this.applyPrivacyFlagsToOptions(M, this._effectivePrivacyFlags), this.integrationName = Tu(M.integrationName), M.integrationName = this.integrationName, this.domain = A;
    const D = {
      loggingUrl: g.loggingUrl,
      errorUrl: g.errorUrl,
      integrationDomain: A,
      isLoggingEnabled: L().config?.isLoggingEnabled === !0
    }, x = new Lr(
      D,
      this.integrationName,
      window.__rokt_li_guid__,
      g.accountId
    ), ce = new Or(
      D,
      x,
      this.integrationName,
      window.__rokt_li_guid__,
      g.accountId
    );
    if (this.errorReportingService = x, this.loggingService = ce, this._flushInitWarnings(), _ && ce.log({
      message: `Rokt Kit: preselectionConfig setting is invalid [reason=${_}], using the built-in preselection config`,
      code: "PRESELECT_CONFIG_INVALID"
    }), L()._registerErrorReportingService && L()._registerErrorReportingService(x), L()._registerLoggingService && L()._registerLoggingService(ce), i)
      return this.testHelpers = {
        generateLauncherScript: _r,
        generateThankYouElementScript: yr,
        extractRoktExtensionConfig: Pr,
        hashEventMessage: br,
        parseSettingsString: ze,
        generateMappedEventLookup: Ar,
        generateMappedEventAttributeLookup: wr,
        sendAdBlockMeasurementSignals: Sr,
        createAutoRemovedIframe: Qn,
        djb2: se,
        setAllowedOriginHashes: ($) => {
          q._allowedOriginHashes = $;
        },
        ReportingTransport: yt,
        ErrorReportingService: Lr,
        LoggingService: Or,
        RateLimiter: mo,
        ErrorCodes: Pi,
        WSDKErrorSeverity: _t,
        resetLauncherAttachState: () => Jl(this._launcherAttachState)
      }, this.attachLauncher(p, M), "Successfully initialized: " + re;
    if (E && (this.getOwningRoktManager()?.flushOnShoppableAdsReadyMessageQueue?.(this), vr(hu, yr(A), {
      onLoad: () => {
        this._isThankYouElementLoaded = !0, this._thankYouElementOnLoadCallback && this._thankYouElementOnLoadCallback();
      },
      onError: ($) => {
        console.error("Error loading Rokt Thank You Element script:", $);
      }
    })), this.isLauncherReadyToAttach())
      this.attachLauncher(p, M, m);
    else {
      const $ = _r(A, w), B = vr(gu, $, {
        onLoad: () => {
          this.isOwningInitCurrent(c, u, l) && (this.isLauncherReadyToAttach() ? (this.refreshConsentPrivacy(), this.attachLauncher(p, M, m)) : console.error("Rokt object is not available after script load."));
        },
        onError: (X) => {
          console.error("Error loading Rokt launcher script:", X);
        }
      });
      B && this.logAdoptedLauncherScript(B, $), this.captureTiming(q.PERFORMANCE_MARKS.RoktScriptAppended);
    }
    return "Successfully initialized: " + re;
  }
  process(e) {
    if (this.refreshConsentPrivacy(), e.EventDataType === mr && Cn(window.location.pathname), !this.isTargetingDisabled()) {
      if (e.EventDataType === mr) {
        if (this._exitIntentEnabledForAccount && this._exitIntentWatcher.resetPageViewState(), this.isPageHistoryAllowed()) {
          const i = this.isAutoLogPageViewOn();
          Mo(this.loggingService, e.EventAttributes, i), this.capturePageView(e, i);
        } else
          Tt(), kt();
        nt(this._preselectState, this.buildPreselectHost(), e), lr(this._preselectState, this.buildPreselectHost());
      }
      qt(e) && hl(this.buildPreselectHost(), e), Il(this.accountId, e.EventName) && wl(this._preselectState, this.buildPreselectHost(), e);
    }
    if (e.EventDataType === pu && (Tt(), kt(), Ge(this._preselectState), this.accountId && (pe(this.accountId), Rt(this.accountId), Mt(this.accountId))), !this.isKitReady())
      return "Kit not ready for forwarder: " + re;
    const n = this.getOwningRoktManager();
    if (K(n?.setLocalSessionAttribute) && !qt(e) && (O(this.placementEventAttributeMappingLookup) || this.applyPlacementEventAttributeMapping(e), !O(this.placementEventMappingLookup))) {
      const i = br(e.EventDataType, e.EventCategory, e.EventName ?? "");
      this.placementEventMappingLookup[String(i)] && n.setLocalSessionAttribute(this.placementEventMappingLookup[String(i)], !0);
    }
    return "Successfully sent to forwarder: " + re;
  }
  setExtensionData(e) {
    if (!this.isKitReady()) {
      console.error("Rokt Kit: Not initialized");
      return;
    }
    window.Rokt.setExtensionData(e);
  }
  isCarryDenied(e) {
    return Tr(e) || this._perCallMappedNames.has(rt(e));
  }
  withoutCarryDeniedAttributes(e) {
    return Co(e, this._perCallMappedNames);
  }
  // Core saves no order or payment key to the profile, except one the kit reads back from there itself: the account's
  // pre-selection cart attribute, a gate only, which no call ever sends on.
  isProfileKeptAttribute(e) {
    return h(e) && bn(this.accountId, e);
  }
  setUserAttribute(e, n) {
    this.isCarryDenied(e) || (this.userAttributes[e] = n);
    const i = bn(this.accountId, e);
    return i && this.forgetCartAdd(), (bl(this.accountId, e) || Ie(e, this._mappedEmailSha256Key) || i) && this.flushPendingPreselectDispatches(), "Successfully set user attribute for forwarder: " + re;
  }
  // The page's cart attribute or a logout replaces a remembered add-to-cart click. Under noTargeting, or for an account
  // that never remembers one, nothing is written to the device.
  forgetCartAdd() {
    this.refreshConsentPrivacy(), this.accountId && qa(this.accountId, !this.isTargetingDisabled() && Bc(this.accountId));
  }
  removeUserAttribute(e) {
    return delete this.userAttributes[e], bn(this.accountId, e) && this.forgetCartAdd(), "Successfully removed user attribute for forwarder: " + re;
  }
  handleIdentityComplete(e, n) {
    return n !== "onUserIdentified" && (this._needsWorkspaceSearch = !1), this.userAttributes = this.withoutCarryDeniedAttributes(e.getAllUserAttributes()), this._userAttributesMpid = String(e?.getMPID?.() ?? "") || void 0, "Successfully called " + n + " for forwarder: " + re;
  }
  onUserIdentified(e) {
    this._isModifyIdentityCallInProgress || this._isIdentifyIdentityCallInProgress ? (this._isModifyIdentityCallInProgress = !1, this._isIdentifyIdentityCallInProgress = !1) : (this._identityCallCount += 1, this._lastNonModifyCallCount = this._identityCallCount, this._lastSeenLoggedIn = this.getOwningCurrentUser()?.isLoggedIn?.() === !0, this.isUserLoggedIn(e) || (this._loginClearedGeneration += 1)), this.refreshConsentPrivacy();
    const n = e;
    this.filters.filteredUser = n, this._needsWorkspaceSearch = !1, Ll(this.buildPreselectHost()), this._workspaceSearchInFlightPromise = this.search(n);
    const i = this.handleIdentityComplete(e, "onUserIdentified");
    return this.flushPendingPreselectDispatches(), i;
  }
  search(e) {
    const n = this._workspaceIdSyncApiKey;
    if (!n)
      return this._workspaceSearchSeq += 1, this._workspaceSearchInFlightPromise = null, this.userIdentifiedInWorkspace = !1, this._workspaceLastSearchedIdentitiesKey = void 0, Promise.resolve();
    if (this.isInstanceOptedOut(this.getOwningInstance()))
      return this._needsWorkspaceSearch = !0, this._workspaceSearchSeq += 1, this._workspaceSearchInFlightPromise = null, this.userIdentifiedInWorkspace = !1, this._workspaceLastSearchedIdentitiesKey = void 0, Promise.resolve();
    const i = this.getOwningInstance()?.Identity, r = typeof i?.search == "function" ? i.search : L().Identity?.search;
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
    this._logoutGeneration += 1, this._loginClearedGeneration += 1, this._lastSeenLoggedIn = !1, this.invalidateWorkspaceSearch(!1), Ge(this._preselectState), this._preselectState.pending = [], this.cancelPendingWaits(), this.accountId && (pe(this.accountId), Rt(this.accountId), Mt(this.accountId), ft(this.accountId), this.forgetCartAdd());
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
    this._optOutGeneration += 1, this.invalidateWorkspaceSearch(!0), Ge(this._preselectState), this._preselectState.pending = [], this.cancelPendingWaits(), this.accountId && (pe(this.accountId), Rt(this.accountId), Mt(this.accountId), ft(this.accountId), this.forgetCartAdd());
  }
  /**
   * Releases listeners, waits, and device persistence ownership when core detaches this kit.
   * Persisted preselect records are preserved here and cleared only on revocation, opt-out, or logout.
   */
  onDetach() {
    this._launcherAttachSeq += 1, this._optOutGeneration += 1, this.invalidateWorkspaceSearch(!0), Ge(this._preselectState), this._preselectState.pending = [], this.cancelPendingWaits(), this.disarmPreselectEmailInputListener(), this.onRouteChange = void 0, this.onCheckoutIntent = void 0, this.onPaymentPick = void 0, this.getOwningInstance()?._Store?.configurationLoaded !== !1 && this.setOwnerDevicePersistenceDisabled(!1);
  }
  /**
   * Cancels any scheduled or pending pre-selection dispatches when the user opts out.
   */
  setOptOut(e) {
    return this._isOptedOut = !!e, e ? (this._optOutGeneration += 1, this.invalidateWorkspaceSearch(!0), Ge(this._preselectState), this._preselectState.pending = [], this.cancelPendingWaits(), this.accountId && (pe(this.accountId), Rt(this.accountId), Mt(this.accountId), ft(this.accountId), this.forgetCartAdd())) : this.restartSkippedWorkspaceSearch(), "Successfully set opt out for forwarder: " + re;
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
      return e && Sn(e)?.(), e?.preselect === !0 ? void 0 : (this.loggingService?.log({
        message: "Rokt Kit: Dropped a selectPlacements call because consent or opt-out disallows forwarding",
        code: "SELECT_PLACEMENTS_FORWARDING_DISALLOWED"
      }), this.createEmptySelection());
    this.restartSkippedWorkspaceSearch();
    const n = this.currentUserSnapshot(), i = this._optOutGeneration, r = this.getOwningInstance(), s = this.getOwningInstance(), o = (r?._Store && r._Store === s?._Store ? r._Store : void 0) ?? this._initStore, a = (r?._CookieConsentManager && r._CookieConsentManager === s?._CookieConsentManager ? r._CookieConsentManager : void 0) ?? this._initManager, c = this.getOwningRoktManager()?._s?.initGeneration ?? this._initRoktGen, u = this.recreateLauncherIfTerminated();
    if (u || this._workspaceSearchInFlightPromise) {
      const l = this.filters?.filteredUser?.getAllUserAttributes?.(), d = l ? { ...l } : void 0;
      let f, g;
      const p = new Promise((C) => {
        g = C;
      });
      this._waitCancelers.add(g);
      const y = () => {
        this._waitCancelers.delete(g), f !== void 0 && clearTimeout(f);
      }, _ = this._workspaceSearchInFlightPromise, I = _ ? new Promise((C) => {
        f = setTimeout(C, Pu);
      }) : void 0;
      return (u ? Promise.race([
        _ ? Promise.all([u, Promise.race([_, I])]) : u,
        p
      ]) : Promise.race([_, I, p])).then(
        () => (y(), !this.isOwningInitCurrent(o, a, c) || this._optOutGeneration !== i ? (e && Sn(e)?.(), e?.preselect === !0 ? void 0 : this.createEmptySelection()) : this._dispatchPlacements(
          e,
          n,
          i,
          d
        )),
        (C) => {
          throw y(), C;
        }
      );
    }
    return this._dispatchPlacements(e);
  }
  // Whether a pre-selection call's identifier is still the value of its entry's targetPageIdentifierAttribute among the
  // attributes the workspace's attribute filter lets the call send. A call for an entry with a fixed
  // targetPageIdentifier always is. The entry is the one the fire named, else the one its identifier keys.
  isPreselectTargetAllowed(e, n) {
    const i = n.identifier, r = h(e) ? e : h(i) ? i : void 0, s = pt(this.accountId, r);
    if (s?.targetPageIdentifierAttribute === void 0)
      return !0;
    const o = v(n.attributes) ? n.attributes : {};
    return et(s, this.filterPreselectAttributes(o)) === i;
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
    const i = Gi(this.withoutCarryDeniedAttributes(this.userAttributes), e), r = this.filterPreselectAttributes(i), s = this.returnUserIdentities(this.filters?.filteredUser || null), o = nr(
      this.accountId,
      n ? jn(r, this.buildPreselectAttributeDefaults(n, e)) : r,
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
        const o = T(i, s);
        Ie(s, this._mappedEmailSha256Key) && !O(o) && (r[s] = o);
      }
    return zn(n, r, i, !0), r;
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
    return fr(this._mappedEmailSha256Key);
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
    const o = r?.getUserIdentities?.()?.userIdentities || {}, a = this.getMappedEmailSha256Key(), c = n[q.EMAIL_SHA256_KEY] || (a ? n[a] : void 0), u = [];
    n.email && u.push([n.email, o.email]);
    const l = e.awaitingStartupIdentify && e.initGeneration === this._initGeneration && this._identityCallCount === e.identityCallCount + 1 && this._lastIdentifyCallCount === this._identityCallCount, d = Object.keys(o).some((_) => {
      const I = o[_];
      return (h(I) ? I !== "" : I != null) ? _ === "email" && n.email ? I !== n.email : a && _ === a && c ? I !== c : !0 : !1;
    }), f = h(o.email) && o.email !== "" && !n.email || !!a && h(o[a]) && o[a] !== "" && !c, g = h(o.email) && o.email !== "" || !!a && h(o[a]) && o[a] !== "", p = e.mpid === "" && !s && !d, y = e.mpid === "" && !f && (l || p);
    if (i && !(y && !g)) {
      for (const _ of Object.keys(n))
        if (Ie(_, a) && !(_ === "email" || _ === q.EMAIL_SHA256_KEY || a !== void 0 && _ === a) && !O(T(n, _)))
          return !1;
    }
    if (c) {
      if (a)
        i ? (n[q.EMAIL_SHA256_KEY] && u.push([n[q.EMAIL_SHA256_KEY], o[a]]), n[a] && u.push([n[a], o[a]])) : u.push([c, o[a]]);
      else if (!n.email && !y)
        return !1;
    }
    return u.length === 0 ? !e.hasIdentities && !e.loggedIn : u.every(
      ([_, I]) => h(_) && (_ === I || y && (!h(I) || I === ""))
    );
  }
  // Reports why a pre-selection call was dropped and undoes the records its fire wrote: a dropped call is not the
  // checkout's pre-selection, so it must not hold off the next fire.
  dropPreselect(e, n, i) {
    this.loggingService?.logPlacementDiagnostic(jt("missed", n, i)), e?.();
  }
  _dispatchPlacements(e, n, i, r) {
    this.refreshConsentPrivacy();
    const s = e ? Sn(e) : void 0, o = e ? Fl(e) : void 0;
    if (e?.preselect === !0 && !He(this.buildPreselectHost())) {
      ds(this), s?.();
      return;
    }
    if (e?.[Tn] === !0 && this.isTargetingDisabled())
      return;
    const a = e?.[zt], c = e?.[Yn], u = e?.[qn], l = h(u) ? u : h(e?.identifier) ? e.identifier : void 0, d = e?.preselect === !0 ? this.findFiredEntry(l) : void 0, f = e?.preselect === !0 ? e[Bn] : void 0, g = { ...e };
    if (delete g[Bn], delete g[zt], delete g[Yn], delete g[qn], delete g.preselectTarget, delete g[Tn], e = g, e.preselect === !0 && !this.isPreselectTargetAllowed(u, e))
      return this.dropPreselect(s, "no_target_page_identifier", { cause: "filtered" });
    const p = e.preselect === !0 ? pt(this.accountId, l) : void 0;
    if (e.preselect === !0 && p && ne(p) && !this.supportsPreselectTarget()) {
      s?.(), this.loggingService?.logPlacementDiagnostic(jt("skipped", "unsupported_launcher"));
      return;
    }
    if (c !== void 0) {
      const F = v(c) ? c : {}, Q = F.requireLogin !== !1, ve = typeof F.identityCallCount == "number" ? F.identityCallCount : n?.identityCallCount;
      if (!this.isStillCurrentUser(String(F.mpid ?? ""), Q, ve))
        return this.dropPreselect(s, Q ? "logged_in_dropped" : "user_changed_dropped");
    }
    const y = n !== void 0 && this.hasUserSnapshotChangedSince(n), _ = n !== void 0 && (n.logoutGeneration !== this._logoutGeneration || y), I = _ && n?.hasIdentities === !0;
    if (n && _ && // A session email only ever adds a check: it is the page's, not proof the queued attributes are the new user's.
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
    const C = v(a) ? a : void 0, A = C && h(C.key) ? C.key : void 0;
    if (A) {
      const F = T(e.attributes || {}, A), Q = C.replaced === !0 && h(F) ? F : void 0, ve = this.getFormEmailDropCause(
        A,
        C.mpid,
        F,
        Q,
        d
      );
      if (ve)
        return this.dropPreselect(s, "form_email_dropped", { cause: ve });
    }
    const b = this.filters || {}, m = b.userAttributeFilters || [], E = b.filteredUser || null, w = E ? E.getMPID() : null, M = w ? String(w) : "";
    this._userAttributesMpid && M && M !== this._userAttributesMpid ? (this.userAttributes = this.withoutCarryDeniedAttributes(
      E?.getAllUserAttributes?.() || {}
    ), this.invalidateWorkspaceSearch(!1), this._userAttributesMpid = M) : !this._userAttributesMpid && M && (this._userAttributesMpid = M);
    const D = e.attributes || {}, x = this.withoutCarryDeniedAttributes(this.userAttributes), ce = _ && !this.getMappedEmailSha256Key() && Object.prototype.hasOwnProperty.call(D, q.EMAIL_SHA256_KEY), $ = Gi(x, D);
    ce && delete $[q.EMAIL_SHA256_KEY];
    const B = e.preselect === !0 ? this.readTimeOnSite() : void 0;
    B && (Lu.forEach((F) => delete $[F]), Object.assign($, B));
    let X;
    b ? b.filterUserAttributes ? X = b.filterUserAttributes($, m) : X = $ : (console.warn("Rokt Kit: No filters available, using user attributes"), X = $);
    const S = this.withoutCarryDeniedAttributes(X);
    A && (Object.prototype.hasOwnProperty.call(x, A) ? S[A] = x[A] : delete S[A]);
    const Y = Array.isArray(e._staleAttrKeys) ? e._staleAttrKeys : [], G = r !== void 0;
    if (Y.length || G) {
      const F = E?.getAllUserAttributes?.(), Q = F ? this.withoutCarryDeniedAttributes(
        b?.filterUserAttributes ? b.filterUserAttributes(F, m) : F
      ) : void 0, ve = r ? this.withoutCarryDeniedAttributes(
        b?.filterUserAttributes ? b.filterUserAttributes(r, m) : r
      ) : void 0;
      for (const Ae of Object.keys(S)) {
        const Ue = Ae.toLowerCase(), we = Y.indexOf(Ue) !== -1;
        let dt = !1;
        if (!we && ve !== void 0 && Q !== void 0) {
          const oe = Object.keys(ve).find((Ke) => Ke.toLowerCase() === Ue), be = Object.keys(Q).find((Ke) => Ke.toLowerCase() === Ue), Ye = oe !== void 0, qe = be !== void 0, Fe = Ye ? ve[oe] : void 0, J = qe ? Q[be] : void 0, Z = Fe === J || Array.isArray(Fe) && Array.isArray(J) && Fe.length === J.length && Fe.every((Ke, vo) => Ke === J[vo]);
          (Ye !== qe || Ye && qe && !Z) && (dt = !0);
        }
        if (we || dt)
          if (Q !== void 0) {
            const oe = Object.keys(Q).find((be) => be.toLowerCase() === Ue);
            oe !== void 0 ? S[Ae] = Q[oe] : delete S[Ae];
          } else Object.prototype.hasOwnProperty.call(x, Ae) ? S[Ae] = x[Ae] : delete S[Ae];
      }
    }
    this.userAttributes = S;
    const _e = this._onboardingExpProvider === "Optimizely" ? this.fetchOptimizely() : {}, Ne = this.returnUserIdentities(E), ye = this.returnLocalSessionAttributes(), j = this.isPageHistoryAllowed(), fe = j ? Ro($i()) : [], Ai = j ? Do() : null, wi = this.readMpSessionId(), bi = this.readMpDeviceId(), _o = typeof e.identifier == "string" ? e.identifier : void 0, En = e.preselect !== !0 && this.isPreselectionEnabled() && ms(this.accountId) ? this.filterPreselectAttributes(vc(x, D)) : {}, ge = e.preselect === !0 ? this.findFiredEntry(l) : this.findCacheConfigEntry(e.identifier, En), ct = e.preselect === !0 ? this.buildPreselectAttributeDefaults(l, D) : void 0, Lt = e.preselect === !0 ? nr(
      this.accountId,
      jn(X, ct),
      ge
    ) : X, z = {
      ...Ne,
      ...Lt,
      ..._e,
      ...ye,
      ...fe.length ? { [mu]: JSON.stringify(fe) } : {},
      ...Ai ? { [_u]: Ai } : {},
      ...!I && this.userIdentifiedInWorkspace ? { [pr]: !0 } : {},
      ...wi ? { [yu]: wi } : {},
      ...bi ? { [Ln]: bi } : {},
      mpid: w
    };
    if (e.preselect === !0 && zn(d, z, ye), _ && !this.getMappedEmailSha256Key() && (!ce && Object.prototype.hasOwnProperty.call(x, q.EMAIL_SHA256_KEY) ? z[q.EMAIL_SHA256_KEY] = x[q.EMAIL_SHA256_KEY] : delete z[q.EMAIL_SHA256_KEY]), this.isDeviceIdDisabled() && delete z[Ln], e.preselect !== !0) {
      if (zc(
        this.buildPreselectHost(),
        e.identifier,
        z,
        En
      ), ge && M && He(this.buildPreselectHost()))
        Mc(ge, z, M);
      else if (this.accountId && (ge || !this.isPreselectionEnabled()))
        ft(this.accountId);
      else if (this.accountId) {
        const F = Bt(this.accountId, e.identifier, En);
        F && !He(this.buildPreselectHost()) ? ft(this.accountId) : F && Is(F.accountId, F.targetPageIdentifier);
      }
    }
    const lt = Lt[Zs];
    if (e.preselect === !0 && h(lt) && (lt.indexOf("intent_") === 0 || lt.indexOf("pageview_cart|") === 0) && !jr(z, this.getMappedEmailSha256Key()))
      return this.dropPreselect(s, "no_strict_email", { cause: "lost_before_dispatch" });
    if (h(f) && Nl(this.buildPreselectHost(), d, z, f)) {
      this.dropPreselect(
        s,
        h(lt) && lt.indexOf("recovered|") === 0 ? `missing_persisted_attribute:${f}` : `missing_attribute:${f}`,
        { cause: "lost_before_dispatch" }
      ), o?.();
      return;
    }
    const Ci = Nc(
      ge,
      ct,
      z,
      _o
    ), Si = Uc(ge, ct, z), Li = jc(
      ge,
      z,
      e.preselect !== !0,
      ct
    );
    delete z[er];
    const Oi = Rs(ct, z);
    Oi && (z[er] = Oi);
    const Ti = this.supportsPreselectTarget() && He(this.buildPreselectHost()) ? fa(ge) : void 0, ki = {
      ...e,
      attributes: this.withoutAnonymousMparticleIds(z, Ne),
      ...ge ? { cacheMatchKeys: Ms(ge) } : {},
      ...Ci ? { cacheIdentityKeys: Ci } : {},
      ...Si ? { cacheMatchValues: Si } : {},
      ...Li ? { cacheMatchTokens: Li } : {},
      ...Ti ? { preselectTarget: Ti } : {}
    };
    delete ki._staleAttrKeys;
    const Pn = this.currentUserSnapshot(), An = this._optOutGeneration, Be = this.getOwningInstance(), Ri = this.getOwningInstance(), Mi = (Be?._Store && Be._Store === Ri?._Store ? Be._Store : void 0) ?? this._initStore, Di = (Be?._CookieConsentManager && Be._CookieConsentManager === Ri?._CookieConsentManager ? Be._CookieConsentManager : void 0) ?? this._initManager, Ni = this.getOwningRoktManager()?._s?.initGeneration ?? this._initRoktGen, Ot = n && (!n.awaitingStartupIdentify || n.initGeneration !== Pn.initGeneration) ? { ...Pn, awaitingStartupIdentify: !1 } : Pn, ut = n?.loggedIn && !_ && !Ot.loggedIn && Ot.mpid === n.mpid && this.isLoginClearedByModifySince(n) ? { ...Ot, loggedIn: !0, identityCallCount: n.identityCallCount } : Ot, Ui = this.launcher.selectPlacements(ki), Fi = e.preselect === !0, yo = () => {
      if (!Fi && !(!this.isOwningInitCurrent(Mi, Di, Ni) || !this.isPlacementConsentAllowed() || this._optOutGeneration !== An)) {
        if (this.hasUserChangedSince(ut)) {
          const F = {
            ...D,
            ...v(ye) ? ye : {}
          }, Q = this.getMappedEmailSha256Key();
          if (!!(D.email || D[q.EMAIL_SHA256_KEY] || Q && D[Q]) && !this.mayGoOutForNewUser(ut, D) || !this.mayGoOutForNewUser(ut, F)) {
            this.loggingService?.log({
              message: "Rokt Kit: Skipped the selectPlacements event because its user changed before the selection resolved",
              code: "SELECT_PLACEMENTS_EVENT_USER_CHANGED"
            });
            return;
          }
          const Ue = this.getOwningCurrentUser()?.getMPID?.() ?? null, we = this.filters?.filteredUser || null, dt = we && String(we.getMPID?.() ?? "") === String(Ue ?? "") ? this.returnUserIdentities(we) : {}, oe = { ...z };
          delete oe[pr], this.getMappedEmailSha256Key() || delete oe[q.EMAIL_SHA256_KEY];
          const be = v(ye) ? ye : {}, Ye = Object.keys(x);
          for (let J = 0; J < Ye.length; J++) {
            const Z = Ye[J];
            !Object.prototype.hasOwnProperty.call(D, Z) && !Object.prototype.hasOwnProperty.call(be, Z) && delete oe[Z];
          }
          const qe = Object.keys(Ne);
          for (let J = 0; J < qe.length; J++) {
            const Z = qe[J];
            !(Object.prototype.hasOwnProperty.call(D, Z) && Object.prototype.hasOwnProperty.call(Lt, Z)) && !Object.prototype.hasOwnProperty.call(be, Z) && delete oe[Z];
          }
          const Fe = Object.keys(dt);
          for (let J = 0; J < Fe.length; J++) {
            const Z = Fe[J];
            !(Object.prototype.hasOwnProperty.call(D, Z) && Object.prototype.hasOwnProperty.call(Lt, Z)) && !Object.prototype.hasOwnProperty.call(be, Z) && (oe[Z] = dt[Z]);
          }
          oe.mpid = Ue ?? (we ? we.getMPID() : null), this.logSelectPlacementsEvent(oe);
          return;
        }
        this.logSelectPlacementsEvent(z);
      }
    };
    return Promise.resolve(Ui).then((F) => {
      if (!Fi)
        return this.trackPlacementEngagement(F, ut, An, z), F?.context?.sessionId?.then((Q) => {
          !this.isPlacementConsentAllowed() || !this.isOwningInitCurrent(Mi, Di, Ni) || this._optOutGeneration !== An || this.hasConfirmedUserChangedSince(ut, z) || this.setRoktSessionId(Q);
        });
    }).catch(() => {
    }).finally(yo), Ui;
  }
  // Logs each press of a placement's response buttons, and each close, as an auto button click. The
  // placement's frame keeps its buttons and text from the page, so only the response kind goes out.
  trackPlacementEngagement(e, n, i, r) {
    if (!e || !K(e.on))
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
        lu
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
        typeof f == "string" && f.length <= 253 && cu.test(f.toLowerCase()) ? f.toLowerCase() : void 0,
        s,
        o,
        r
      );
    });
  }
  // Checked when each click is logged, since the launcher calls back outside core's own gates.
  canLogPlacementClick(e, n, i) {
    return n !== void 0 && this._optOutGeneration !== n || e && this.hasConfirmedUserChangedSince(e, i) ? !1 : this.isCheckoutIntentActive() && this.isForwardingAllowed() && K(this.getOwningLogEvent());
  }
  canLogPlacementLink(e, n, i) {
    if (!this.canLogPlacementClick(e, n, i))
      return !1;
    const r = this.getOwningRoktManager();
    try {
      const o = this.getOwningInstance()?._Store?.SDKConfig?.flags?.autoLinkTracking === !0, a = K(r?.areAutoLinkClicksForwarded) ? r.areAutoLinkClicksForwarded() === !0 : !0;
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
      label_source: gr,
      hostname: window.location.hostname,
      rokt_response: n
    };
    this.logEventWithPrivateRuleAttributes(ou, L().EventType.Other, a, {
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
      label_source: gr,
      hostname: window.location.hostname,
      link_type: "external"
    };
    n && (a.link_domain = n), this.logEventWithPrivateRuleAttributes(au, L().EventType.Other, a, {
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
    return this.isKitReady() ? (Xl(this._launcherAttachState), this.launcher.terminate()) : (console.error("Rokt Kit: Not initialized"), Promise.resolve());
  }
  /**
   * Registers a callback to be invoked once rokt-thank-you-element.js becomes available.
   */
  onShoppableAdsReady(e) {
    this._isThankYouElementLoaded ? e() : this._thankYouElementOnLoadCallback = e;
  }
};
q._allowedOriginHashes = [-553112570, 549508659], q.PERFORMANCE_MARKS = {
  RoktScriptAppended: "mp:RoktScriptAppended"
}, q.EMAIL_SHA256_KEY = "emailsha256";
let it = q;
function Nu() {
  return Ft;
}
function Uu(t) {
  if (!t) {
    window.console.log("You must pass a config object to register the kit " + re);
    return;
  }
  if (!v(t)) {
    window.console.log("'config' must be an object. You passed in a " + typeof t);
    return;
  }
  v(t.kits) ? t.kits[re] = {
    constructor: it
  } : (t.kits = {}, t.kits[re] = {
    constructor: it
  }), window.console.log("Successfully registered " + re + " to your mParticle configuration");
}
typeof window < "u" && window.mParticle && L().addForwarder && L().addForwarder({
  name: re,
  constructor: it,
  getId: Nu
});
export {
  Uu as register
};
//# sourceMappingURL=Rokt-Kit.esm.js.map
