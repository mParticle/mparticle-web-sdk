// Order and payment keys, true only for the call that passes them. They go to Rokt on that call
// and are never saved to the user's profile, from where a later call that leaves the key out could
// be filled with an earlier order's value. Matched after normalizeRoktAttributeKey, so
// payment_type, PaymentType and payment-type are one key. The Rokt kit keeps its own copy in
// kits/rokt/src/selectPlacementsAttributePersistence.ts; test/jest/roktPerCallAttributes.spec.ts
// keeps the two the same.
export const ROKT_PER_CALL_ATTRIBUTE_KEYS = [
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
export const ROKT_PER_CALL_ATTRIBUTE_KEY_PREFIXES = ['paymentserviceprovider'];

// Lower case, then only letters, digits and dots.
export function normalizeRoktAttributeKey(key: string): string {
    return String(key)
        .toLowerCase()
        .replace(/[^a-z0-9.]/g, '');
}

export function isRoktPerCallAttribute(key: string): boolean {
    const normalized = normalizeRoktAttributeKey(key);
    if (ROKT_PER_CALL_ATTRIBUTE_KEYS.indexOf(normalized) !== -1) {
        return true;
    }
    for (let i = 0; i < ROKT_PER_CALL_ATTRIBUTE_KEY_PREFIXES.length; i++) {
        if (normalized.indexOf(ROKT_PER_CALL_ATTRIBUTE_KEY_PREFIXES[i]) === 0) {
            return true;
        }
    }
    return false;
}
