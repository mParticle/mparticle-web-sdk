import {
    ROKT_PER_CALL_ATTRIBUTE_KEYS,
    ROKT_PER_CALL_ATTRIBUTE_KEY_PREFIXES,
    isRoktPerCallAttribute,
    normalizeRoktAttributeKey,
} from '../../src/roktPerCallAttributes';
import {
    PER_CALL_ATTRIBUTE_KEYS,
    PER_CALL_ATTRIBUTE_KEY_PREFIXES,
    isPerCallAttribute,
    normalizeAttributeKey,
} from '../../kits/rokt/src/selectPlacementsAttributePersistence';

// Core keeps its own copy of the Rokt kit's order and payment keys, so a key core
// does not save to the profile is one the kit does not fill from it.
describe('order and payment keys in core and the Rokt kit', () => {
    it('list the same keys and prefixes', () => {
        expect(ROKT_PER_CALL_ATTRIBUTE_KEYS).toEqual(PER_CALL_ATTRIBUTE_KEYS);
        expect(ROKT_PER_CALL_ATTRIBUTE_KEY_PREFIXES).toEqual(PER_CALL_ATTRIBUTE_KEY_PREFIXES);
    });

    it('list the agreed keys, normalized', () => {
        expect([...ROKT_PER_CALL_ATTRIBUTE_KEYS].sort()).toEqual(
            [
                'paymenttype',
                'rawpaymenttype',
                'paymentmethod',
                'ccbin',
                'rawccbin',
                'paymentbinfirst6',
                'cardtype',
                'last4',
                'paypalpayerid',
                'confirmationref',
                'confirmationnum',
                'confirmationnumber',
                'orderid',
                'ordernumber',
                'transactionid',
                'amount',
                'totalprice',
                'subtotal',
                'tax',
                'shipping',
                'discount',
                'currency',
                'cartitems',
                'quantity',
                'conversiontype',
            ].sort()
        );
        expect(ROKT_PER_CALL_ATTRIBUTE_KEY_PREFIXES).toEqual(['paymentserviceprovider']);
        ROKT_PER_CALL_ATTRIBUTE_KEYS.forEach(key => {
            expect(normalizeRoktAttributeKey(key)).toBe(key);
        });
    });

    it.each([
        'payment_type',
        'PaymentType',
        'payment-type',
        'Payment Type',
        'raw_payment_type',
        'CC_BIN',
        'order_id',
        'Order-Number',
        'transactionId',
        'total_price',
        'cart_items',
        'paymentServiceProvider',
        'payment_service_provider_attribute',
        'conversion_type',
        'last_4',
        'paypal_payer_id',
        'cartitems',
        'amount',
        'Tax',
    ])('both read %s as an order or payment key', key => {
        expect(isRoktPerCallAttribute(key)).toBe(true);
        expect(isPerCallAttribute(key)).toBe(true);
        expect(normalizeRoktAttributeKey(key)).toBe(normalizeAttributeKey(key));
    });

    it.each([
        'email',
        'loyaltyTier',
        'firstname',
        'total',
        'price',
        'taxid',
        'currencycode',
        'orderids',
        'paymenttypes',
        'payment',
        'shippingmethod',
        'country',
        'sandbox',
        // Dots are kept, as in rokt.preselecttrigger, so a dotted name is another key.
        'confirmation.ref',
    ])('neither reads %s as an order or payment key', key => {
        expect(isRoktPerCallAttribute(key)).toBe(false);
        expect(isPerCallAttribute(key)).toBe(false);
    });
});
