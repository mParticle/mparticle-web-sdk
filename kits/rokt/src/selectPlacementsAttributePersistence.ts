// Keys that describe one order or one payment. They are true only for the call that passes them: a value carried into
// a later call can describe an earlier order, so none of them is ever saved, filled in from the cache or the user
// profile, or kept between calls. Matched after normalizeAttributeKey, so payment_type, PaymentType and payment-type
// are one key. core's src/roktPerCallAttributes.ts keeps its own copy, which test/jest/roktPerCallAttributes.spec.ts compares.
export const PER_CALL_ATTRIBUTE_KEYS = [
  'amount',
  'cardtype',
  'cartitems',
  'ccbin',
  'confirmationnum',
  'confirmationnumber',
  'confirmationref',
  'conversiontype',
  'currency',
  'discount',
  'last4',
  'orderid',
  'ordernumber',
  'paymentbinfirst6',
  'paymentmethod',
  'paymenttype',
  'paypalpayerid',
  'quantity',
  'rawccbin',
  'rawpaymenttype',
  'shipping',
  'subtotal',
  'tax',
  'totalprice',
  'transactionid',
];
// Any key starting with one of these, once normalized.
export const PER_CALL_ATTRIBUTE_KEY_PREFIXES = ['paymentserviceprovider'];

const PER_CALL_ATTRIBUTE_KEY_SET = new Set(PER_CALL_ATTRIBUTE_KEYS);

// The deny list also includes the two timer keys below. Before order and payment keys were matched after normalizing,
// it was compared in lower case only. The kit's cache adds the normalized order and payment keys to it. Pre-selection
// config checks and the pending-dispatch snapshot use it alone: a setting or a snapshot that worked before keeps
// working, and neither ever reads an earlier order's value.
const LEGACY_PERSISTENCE_DENY_SET = new Set([
  'active_time_on_site_ms',
  'billingaddress1',
  'billingaddress2',
  'billingcity',
  'billingstate',
  'billingzipcode',
  'cartitems',
  'ccbin',
  'confirmationref',
  'conversiontype',
  'country',
  'couponcode',
  'currency',
  'exitintentreason',
  'language',
  'paymentserviceprovider',
  'paymentserviceproviderattribute',
  'paymenttype',
  'rokt.preselectdefaulted',
  'rokt.preselecttrigger',
  'shippingaddress1',
  'shippingcity',
  'shippingcountry',
  'shippingmethod',
  'shippingstate',
  'shippingzipcode',
  'total_time_on_site_ms',
  'totalprice',
]);

export function isLegacyPersistenceDenied(key: string): boolean {
  return LEGACY_PERSISTENCE_DENY_SET.has(String(key).toLowerCase());
}

// Lower case, then only letters, digits and dots.
export function normalizeAttributeKey(key: string): string {
  return String(key)
    .toLowerCase()
    .replace(/[^a-z0-9.]/g, '');
}

export function isPerCallAttribute(key: string): boolean {
  const normalized = normalizeAttributeKey(key);
  if (PER_CALL_ATTRIBUTE_KEY_SET.has(normalized)) {
    return true;
  }
  for (let i = 0; i < PER_CALL_ATTRIBUTE_KEY_PREFIXES.length; i++) {
    if (normalized.indexOf(PER_CALL_ATTRIBUTE_KEY_PREFIXES[i]) === 0) {
      return true;
    }
  }
  return false;
}

export function isSelectPlacementsAttributePersistenceDenied(key: string): boolean {
  return isPerCallAttribute(key) || isLegacyPersistenceDenied(key);
}

function withoutKeys(
  attributes: Record<string, unknown> | null | undefined,
  isDropped: (key: string) => boolean,
): Record<string, unknown> {
  const filteredAttributes: Record<string, unknown> = {};
  const sourceAttributes = attributes || {};
  const attributeKeys = Object.keys(sourceAttributes);

  for (let i = 0; i < attributeKeys.length; i++) {
    const key = attributeKeys[i];
    if (!isDropped(key)) {
      filteredAttributes[key] = sourceAttributes[key];
    }
  }

  return filteredAttributes;
}

export function removeSelectPlacementsAttributePersistenceDeniedAttributes(
  attributes: Record<string, unknown> | null | undefined,
): Record<string, unknown> {
  return withoutKeys(attributes, isSelectPlacementsAttributePersistenceDenied);
}

export function removeLegacyPersistenceDeniedAttributes(
  attributes: Record<string, unknown> | null | undefined,
): Record<string, unknown> {
  return withoutKeys(attributes, isLegacyPersistenceDenied);
}

// Order and payment keys, and the names attribute mapping gives them (see getPerCallMappedNames).
export function removePerCallAttributes(
  attributes: Record<string, unknown> | null | undefined,
  perCallMappedNames?: ReadonlySet<string>,
): Record<string, unknown> {
  return withoutKeys(
    attributes,
    (key) => isPerCallAttribute(key) || (!!perCallMappedNames && perCallMappedNames.has(normalizeAttributeKey(key))),
  );
}

// The names core sends listed keys under after placementAttributesMapping (each passed key is mapped once), normalized.
// The kit only ever sees the mapped name, so a listed key renamed to an unlisted one, paymenttype to tender say, is
// kept from carrying over under its new name too. Where several rows map one passed name, the last wins, as in core,
// so a name an earlier row gave and a later row replaced stays an ordinary attribute.
export function getPerCallMappedNames(mappings: unknown): Set<string> {
  const names = new Set<string>();
  if (!Array.isArray(mappings)) {
    return names;
  }
  const valueByMap = new Map<string, string>();
  for (let i = 0; i < mappings.length; i++) {
    const mapping = mappings[i] as { map?: unknown; value?: unknown } | null;
    if (mapping && typeof mapping.map === 'string' && typeof mapping.value === 'string') {
      valueByMap.set(mapping.map, mapping.value);
    }
  }
  valueByMap.forEach((value, map) => {
    if (isPerCallAttribute(map)) {
      names.add(normalizeAttributeKey(value));
    }
  });
  return names;
}

const PROTECTED_EMPTY_ATTRIBUTE_KEYS = new Set<string>([
  'nofunctional',
  'notargeting',
  'donotshareorsell',
  'gpcenabled',
  'sandbox',
]);

export function isProtectedEmptyAttributeKey(key: string): boolean {
  return PROTECTED_EMPTY_ATTRIBUTE_KEYS.has(key.toLowerCase());
}

function setOwnProperty(target: Record<string, unknown>, key: string, value: unknown): void {
  Object.defineProperty(target, key, {
    value,
    enumerable: true,
    writable: true,
    configurable: true,
  });
}

export function mergePlacementAttributes(
  cached: Record<string, unknown> | null | undefined,
  incoming: Record<string, unknown> | null | undefined,
): Record<string, unknown> {
  const incomingEntries: Array<[string, unknown]> = [];
  const overriddenLowerKeys = new Set<string>();
  if (incoming) {
    const incomingKeys = Object.keys(incoming);
    for (let i = 0; i < incomingKeys.length; i++) {
      const key = incomingKeys[i];
      const value = incoming[key];
      if (value === '' && isProtectedEmptyAttributeKey(key)) {
        continue;
      }
      overriddenLowerKeys.add(key.toLowerCase());
      incomingEntries.push([key, value]);
    }
  }

  const merged: Record<string, unknown> = {};
  if (cached) {
    const cachedKeys = Object.keys(cached);
    for (let i = 0; i < cachedKeys.length; i++) {
      const key = cachedKeys[i];
      const value = cached[key];
      if (value === '' && isProtectedEmptyAttributeKey(key)) {
        continue;
      }
      if (!overriddenLowerKeys.has(key.toLowerCase())) {
        setOwnProperty(merged, key, value);
      }
    }
  }
  for (let i = 0; i < incomingEntries.length; i++) {
    setOwnProperty(merged, incomingEntries[i][0], incomingEntries[i][1]);
  }
  return merged;
}

export function removeCarryDeniedAttributes(
  attributes: Record<string, unknown> | null | undefined,
  perCallMappedNames: Set<string>,
): Record<string, unknown> {
  return withoutKeys(
    attributes,
    (key) => isSelectPlacementsAttributePersistenceDenied(key) || perCallMappedNames.has(normalizeAttributeKey(key)),
  );
}
