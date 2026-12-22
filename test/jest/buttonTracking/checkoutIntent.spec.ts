import {
    classifyIntent,
    classifyIntentControl,
    classifyPaymentFrame,
    namesWallet,
} from '../../../src/buttonTracking/checkoutIntent';
import {
    describeButtonClick,
    IButtonClick,
} from '../../../src/buttonTracking/buttonDescription';
import { findControl } from '../../../src/buttonTracking/controls';

const frameKind = (frame: Element) => {
    const found = classifyPaymentFrame(frame, window);
    return found ? found.kind : undefined;
};

// Classifies the control a click path lands on, as the tracker does.
const classify = (path: Array<EventTarget | null>, pathname: string) => {
    const control = findControl(path);
    return control ? classifyIntentControl(control, pathname) : undefined;
};

describe('checkoutIntent', () => {
    const control = (html: string) => {
        const parent = document.createElement('div');
        parent.innerHTML = html;
        return parent.firstElementChild!;
    };
    // A host element with an open shadow root holding the clicked button, as a
    // vendor web component renders it. Returns the path a click would report.
    const shadowPath = (hostTag: string, innerHtml: string, attrs = '') => {
        const host = control(`<${hostTag} ${attrs}></${hostTag}>`);
        const root = host.attachShadow({ mode: 'open' });
        root.innerHTML = innerHtml;
        const inner = root.firstElementChild!;
        return [inner, root, host];
    };

    describe('kit-supplied selectors', () => {
        const selectors = {
            commit: ['button.btnSubmitOrder', '[data-test-id="place-order"]'],
            checkout_step: ['#go-to-checkout'],
        };

        it('counts a control matching a commit selector as a commit, whatever its label', () => {
            const button = control(
                '<button class="btn btnSubmitOrder">Weiter</button>'
            );
            expect(classifyIntent(button, '/cart', selectors)).toEqual({
                kind: 'commit',
                source: 'selector',
            });
        });

        it('counts a control matching a checkout-step selector as a checkout step', () => {
            const button = control(
                '<button id="go-to-checkout">Sign in to continue</button>'
            );
            expect(classifyIntent(button, '/cart', selectors)).toEqual({
                kind: 'checkout_step',
                source: 'selector',
            });
        });

        it('prefers the commit selector when a control matches both kinds', () => {
            const button = control(
                '<button id="go-to-checkout" class="btnSubmitOrder">Go</button>'
            );
            expect(classifyIntent(button, '/checkout', selectors)!.kind).toBe(
                'commit'
            );
        });

        it('keeps a confirm label a commit when a checkout-step selector also matches it', () => {
            // A step selector written for one route can match the confirm
            // button on another when both share a class.
            const shared = { checkout_step: ['.btn-primary'] };
            const placeOrder = control(
                '<button class="btn-primary">Place order</button>'
            );
            expect(classifyIntent(placeOrder, '/checkout/review', shared)).toEqual({
                kind: 'commit',
                source: 'label',
            });
            const next = control('<button class="btn-primary">Continue</button>');
            expect(classifyIntent(next, '/checkout/review', shared)).toEqual({
                kind: 'checkout_step',
                source: 'selector',
            });
        });

        it('keeps an add-to-cart or wallet label when a checkout-step selector also matches it', () => {
            const shared = { checkout_step: ['.btn-primary'] };
            const add = control('<button class="btn-primary">Add to bag</button>');
            expect(classifyIntent(add, '/product/123', shared)).toEqual({
                kind: 'cart',
                source: 'label',
                adds: true,
            });
            const jpAdd = control(
                '<button class="btn-primary">カートに追加</button>'
            );
            expect(classifyIntent(jpAdd, '/product/123', shared)).toEqual({
                kind: 'cart',
                source: 'label',
                adds: true,
            });
            const payWith = control(
                '<button class="btn-primary">Pay with PayPal</button>'
            );
            expect(classifyIntent(payWith, '/checkout', shared)).toEqual({
                kind: 'wallet',
                source: 'label',
            });
            const brand = control('<button class="btn-primary">PayPal</button>');
            expect(classifyIntent(brand, '/checkout', shared)).toEqual({
                kind: 'wallet',
                source: 'brand',
            });
            // Only a cart click that adds wins; one that opens the cart stays the step.
            const opener = control(
                '<button class="btn-primary" aria-haspopup="dialog">Bag</button>'
            );
            expect(classifyIntent(opener, '/product/123')).toEqual({
                kind: 'cart',
                source: 'label',
            });
            expect(classifyIntent(opener, '/product/123', shared)).toEqual({
                kind: 'checkout_step',
                source: 'selector',
            });
            // A generic "Add" label without a cart noun stays the step.
            const genericAdd = control('<button class="btn-primary">追加</button>');
            expect(classifyIntent(genericAdd, '/checkout', shared)).toEqual({
                kind: 'checkout_step',
                source: 'selector',
            });
        });

        it('lets a checkout-step selector keep a route-gated label off a checkout route', () => {
            const shared = { checkout_step: ['.btn-primary'] };
            const buyNow = control('<button class="btn-primary">Buy now</button>');
            expect(classifyIntent(buyNow, '/product/123', shared)).toEqual({
                kind: 'checkout_step',
                source: 'selector',
            });
            expect(classifyIntent(buyNow, '/checkout', shared)).toEqual({
                kind: 'commit',
                source: 'label',
            });
        });

        it('falls back to the label rules when no selector matches', () => {
            const button = control('<button class="other">Place order</button>');
            expect(classifyIntent(button, '/checkout', selectors)).toEqual({
                kind: 'commit',
                source: 'label',
            });
        });

        it('skips a selector the browser cannot parse and keeps checking the rest', () => {
            const button = control(
                '<button data-test-id="place-order">Go</button>'
            );
            const withBadSelector = {
                commit: ['button[[', '[data-test-id="place-order"]'],
            };
            expect(classifyIntent(button, '/checkout', withBadSelector)).toEqual({
                kind: 'commit',
                source: 'selector',
            });
        });

        it('never counts a picker, even when a selector matches it', () => {
            const radio = control(
                '<input type="radio" name="pay" class="pay-choice">'
            );
            const matchingPicker = {
                commit: ['.pay-choice'],
                checkout_step: ['input[name="pay"]'],
            };
            expect(radio.matches('.pay-choice')).toBe(true);
            expect(
                classifyIntent(radio, '/checkout', matchingPicker)
            ).toBeUndefined();
        });

        it('matches only the control itself, not a container around it', () => {
            const parent = document.createElement('div');
            parent.className = 'btnSubmitOrder';
            parent.innerHTML = '<button>Weiter</button>';
            const button = parent.firstElementChild!;
            const containerOnly = { commit: ['.btnSubmitOrder'] };
            expect(classifyIntent(button, '/checkout', containerOnly)).toBeUndefined();
        });

        it('keeps a vendor wallet button a wallet when a broad selector matches it', () => {
            const gpay = control('<button id="gpay-button-online-api-id" class="pay-row-btn"></button>');
            const broad = { commit: ['.pay-row-btn'], checkout_step: ['button'] };
            expect(classifyIntent(gpay, '/checkout', broad)).toEqual({
                kind: 'wallet',
                source: 'vendor',
            });
        });

        it('never counts a vendor set-up button, even when a selector matches it', () => {
            const setUp = control('<apple-pay-button type="set-up" class="pay-row-btn"></apple-pay-button>');
            expect(
                classifyIntent(setUp, '/checkout', { commit: ['.pay-row-btn'] })
            ).toBeUndefined();
        });

        it('behaves as before with no selectors', () => {
            const button = control('<button class="btnSubmitOrder">Weiter</button>');
            expect(classifyIntent(button, '/checkout')).toBeUndefined();
        });
    });

    describe('kit-supplied commit labels', () => {
        const listed = { commit_labels: ['book now', 'buy', 'Close tab'] };
        const commitBySelector = { kind: 'commit', source: 'selector' };

        it('counts a button or submit input whose label is listed as a commit', () => {
            expect(classifyIntent(control('<button>Book now</button>'), '/checkout/123', listed)).toEqual(
                commitBySelector
            );
            expect(classifyIntent(control('<input type="submit" value="BUY">'), '/tickets', listed)).toEqual(
                commitBySelector
            );
            expect(
                classifyIntent(control('<div role="button" aria-label="Close tab"><span>x</span></div>'), '/tab', listed)
            ).toEqual(commitBySelector);
            expect(classifyIntent(control('<a href="#" role="button">Buy</a>'), '/tickets', listed)).toEqual(
                commitBySelector
            );
        });

        it('tells apart buttons with identical markup by their listed label alone', () => {
            const markup = (label: string) =>
                control(`<button type="button" class="tab-row__action btn">${label}</button>`);
            const closeTab = { commit_labels: ['close tab'] };
            expect(classifyIntent(markup('Close tab'), '/tab', closeTab)).toEqual(commitBySelector);
            expect(classifyIntent(markup('Add item'), '/tab', closeTab)).toBeUndefined();
            expect(classifyIntent(markup('Split tab'), '/tab', closeTab)).toBeUndefined();
        });

        it('reads an ampersand on the page as the "and" in a listed label', () => {
            const setPassword = { commit_labels: ['set password and continue'] };
            expect(
                classifyIntent(control('<button type="submit">Set password &amp; continue</button>'), '/set-password', setPassword)
            ).toEqual(commitBySelector);
        });

        it('leaves the same labels alone without the list', () => {
            expect(classifyIntent(control('<button>Buy</button>'), '/checkout/123')).toBeUndefined();
            expect(classifyIntent(control('<button>Close tab</button>'), '/tab', {})).toBeUndefined();
            expect(
                classifyIntent(control('<button>Buy</button>'), '/checkout/123', { commit: ['#other'] })
            ).toBeUndefined();
        });

        it('never counts a listed label on a plain link', () => {
            expect(classifyIntent(control('<a href="/tickets/9">Buy</a>'), '/tickets', listed)).toBeUndefined();
        });

        it('compares amounts, currency, ampersands and case as the label rules read them', () => {
            const amounts = { commit_labels: ['Buy for $5', 'Save and Buy'] };
            expect(classifyIntent(control('<button>Buy for $1,234.50</button>'), '/play', amounts)).toEqual(
                commitBySelector
            );
            expect(classifyIntent(control('<button>buy for CA$ 12</button>'), '/play', amounts)).toEqual(
                commitBySelector
            );
            expect(classifyIntent(control('<button>SAVE AND BUY</button>'), '/play', amounts)).toEqual(
                commitBySelector
            );
            expect(classifyIntent(control('<button>Save + buy -</button>'), '/play', amounts)).toEqual(
                commitBySelector
            );
            expect(classifyIntent(control('<button>Save &amp; Buy</button>'), '/play', amounts)).toEqual(
                commitBySelector
            );
        });

        it('matches the whole label, never a part of it', () => {
            expect(classifyIntent(control('<button>Buy tickets</button>'), '/tickets', listed)).toBeUndefined();
            expect(classifyIntent(control('<button>Book now or later</button>'), '/tickets', listed)).toBeUndefined();
        });

        it('never matches a listed label that reads as nothing', () => {
            const blank = { commit_labels: ['$5', '!!!'] };
            expect(classifyIntent(control('<button>!!!</button>'), '/play', blank)).toBeUndefined();
            expect(classifyIntent(control('<button>$5</button>'), '/play', blank)).toBeUndefined();
        });

        it('counts a listed label on a control a checkout-step selector matches as a commit', () => {
            const both = { checkout_step: ['.btn-primary'], commit_labels: ['continue'] };
            const stepBySelector = { kind: 'checkout_step', source: 'selector' };
            expect(classifyIntent(control('<button class="btn-primary">Continue</button>'), '/checkout', both)).toEqual(
                commitBySelector
            );
            expect(classifyIntent(control('<button class="btn-primary">Next</button>'), '/checkout', both)).toEqual(
                stepBySelector
            );
            // A cart opener the step selector matches stays a step, its label listed or not.
            const opener = control('<button class="btn-primary" aria-haspopup="dialog">Bag</button>');
            expect(classifyIntent(opener, '/product/123', both)).toEqual(stepBySelector);
            expect(classifyIntent(opener, '/product/123', { ...both, commit_labels: ['bag'] })).toEqual(stepBySelector);
        });

        it('keeps a control a checkout-step selector matches a checkout step when the kit asks for the step', () => {
            const stepWins = {
                checkout_step: ['.btn-primary'],
                commit_labels: ['continue'],
                step_beats_commit_labels: true,
            };
            expect(classifyIntent(control('<button class="btn-primary">Continue</button>'), '/checkout', stepWins)).toEqual(
                { kind: 'checkout_step', source: 'selector' }
            );
            expect(classifyIntent(control('<button class="btn-primary">Place order</button>'), '/checkout', stepWins)).toEqual(
                { kind: 'commit', source: 'label' }
            );
            expect(classifyIntent(control('<button>Continue</button>'), '/checkout', stepWins)).toEqual(commitBySelector);
            const opener = control('<button class="btn-primary" aria-haspopup="dialog">Bag</button>');
            expect(classifyIntent(opener, '/product/123', stepWins)).toEqual({ kind: 'checkout_step', source: 'selector' });
            expect(classifyIntent(opener, '/product/123', { ...stepWins, commit_labels: ['bag'] })).toEqual({
                kind: 'checkout_step',
                source: 'selector',
            });
        });

        it('never counts a picker whose label is listed', () => {
            const radio = control('<input type="radio" name="pay" aria-label="Buy">');
            expect(classifyIntent(radio, '/checkout', listed)).toBeUndefined();
        });

        it('counts a listed label that a look-alike exclusion would veto', () => {
            const button = control('<button>Sign up and pay</button>');
            expect(classifyIntent(button, '/checkout')).toBeUndefined();
            expect(classifyIntent(button, '/checkout', { commit_labels: ['sign up and pay'] })).toEqual(
                commitBySelector
            );
        });

        it.each(['aria-expanded="false"', 'aria-haspopup="dialog"'])(
            'keeps a cart flyout button (%s) a cart click when its label is listed',
            attr => {
                const bag = control(`<button ${attr}>Bag</button>`);
                expect(classifyIntent(bag, '/checkout', { commit_labels: ['bag'] })).toEqual({
                    kind: 'cart',
                    source: 'label',
                });
            }
        );

        it('keeps an add-to-cart button that opens a flyout a cart click when its label is listed', () => {
            const add = control('<button aria-haspopup="dialog">Add to bag</button>');
            expect(classifyIntent(add, '/checkout', { commit_labels: ['add to bag'] })).toEqual({
                kind: 'cart',
                source: 'label',
                adds: true,
            });
        });
    });

    describe('English grammar', () => {
        // [visible text, aria-label or null, expected kind]
        it.each([
            ['Place Order', null, 'commit'],
            ['Place order Total: $54.10', null, 'commit'],
            ['Place order \u00B7 3 items', null, 'commit'],
            ['Complete purchase - 2 tickets', null, 'commit'],
            ['Place order with gift card', null, 'commit'],
            ['Agree & Place Order', null, 'commit'],
            ['Review & Place Order', null, 'commit'],
            ['Pay CHF 32.65', null, 'commit'],
            ['Pay A$45.00', null, 'commit'],
            ['Place your delivery order', null, 'commit'],
            ['Complete Purchase', null, 'commit'],
            ['Submit order', null, 'commit'],
            ['Pay', null, 'commit'],
            ['Submit gift card payment', null, undefined],
            ['Pay in full', null, undefined],
            ['Place another order', null, undefined],
            ['Confirm donation', null, undefined],
            ['Pay with Klarna', null, 'wallet'],
            ['Buy with GPay', null, 'wallet'],
            ['Pay with PayPal', null, 'wallet'],
            ['Buy with Apple Pay', null, 'wallet'],
            ['Check out with Afterpay', null, 'wallet'],
            ['Checkout with Cash App Afterpay', null, 'wallet'],
            ['Pay with Cash App Afterpay', null, 'wallet'],
            ['Cash App Afterpay', null, 'wallet'],
            ['Pay with Cash App Pay', null, 'wallet'],
            ['Cash App Pay', null, 'wallet'],
            ['Cash App', null, 'wallet'],
            ['Learn more about Cash App Afterpay', null, undefined],
            ['Cash App Afterpay available', null, undefined],
            ['Continue to PayPal', null, 'wallet'],
            ['applepay', null, 'wallet'],
            ['googlepay checkout', null, 'wallet'],
            ['GOOGLEPAY', null, 'wallet'],
            ['googlepay', 'Google Pay available', undefined],
            ['apple pay logo', null, 'wallet'],
            ['PayPal', null, 'wallet'],
            ['Continue with Link', null, undefined],
            ['Sign in with PayPal', null, undefined],
            ['Set up Apple Pay', null, undefined],
            ['Apple Pay available', null, undefined],
            ['Klarna', 'Pay later', undefined],
            ['Klarna', 'Pay later with Klarna', undefined],
            ['Pay in 4 interest-free payments. Learn more', null, undefined],
            ["Let's Check Out", null, 'checkout_step'],
            ['Proceed to Checkout', null, 'checkout_step'],
            ['Checkout Without Shipping Protection', null, 'checkout_step'],
            ['Check Out Without Protection', null, 'checkout_step'],
            ['Proceed to Checkout Without Shipping Protection', null, 'checkout_step'],
            ['Checkout without package shipping transit protection', null, 'checkout_step'],
            ['Checkout without extra package shipping transit protection', null, undefined],
            ['Checkout without account', null, undefined],
            ['Checkout without signing in', null, undefined],
            ['Checkout without protection plan', null, undefined],
            ['Continue to Review', null, 'checkout_step'],
            ['Continue to checkout', null, 'checkout_step'],
            ['Continue to Checkout >', null, 'checkout_step'],
            ['Continue as guest', null, 'checkout_step'],
            ['Continue as a guest', null, 'checkout_step'],
            ['Continue shopping', null, undefined],
            ['Continue as guest user', null, undefined],
            ['Sign in or continue as guest', null, undefined],
            ['Continue as guest', 'Sign in or continue as guest', undefined],
            ['Pay With Card', null, 'checkout_step'],
            ['Pay with credit card', null, 'checkout_step'],
            ['Pay with gift card', null, undefined],
            ['Confirm My Choices', null, undefined],
            ['Accept and continue', null, undefined],
            ['Apply', null, undefined],
            ['Submit', null, undefined],
            ['Continue', null, undefined],
            ['Edit payment', null, undefined],
        ])('reads "%s" (aria-label %s) as %s', (text, ariaLabel, expected) => {
            const button = document.createElement('button');
            button.textContent = text;
            if (ariaLabel) {
                button.setAttribute('aria-label', ariaLabel);
            }
            expect(classify([button], '/checkout')).toBe(expected);
        });
        it('keeps wallet and add-to-cart intent ahead of a without-protection checkout suffix', () => {
            const wallet = control(
                '<button aria-label="Checkout without protection">PayPal</button>'
            );
            expect(classifyIntent(wallet, '/cart')).toEqual({
                kind: 'wallet',
                source: 'brand',
            });
            const add = control(
                '<button class="btn-primary" aria-label="Checkout without protection">Add item to bag</button>'
            );
            expect(classifyIntent(add, '/product/123')).toEqual({
                kind: 'cart',
                source: 'label',
                adds: true,
            });
            expect(
                classifyIntent(add, '/product/123', {
                    checkout_step: ['.btn-primary'],
                })
            ).toEqual({
                kind: 'cart',
                source: 'label',
                adds: true,
            });
        });
        it('reads a plain link as a commit only when it places, submits or completes an order', () => {
            expect(classify([control('<a href="/order">Place order</a>')], '/checkout')).toBe('commit');
            expect(classify([control('<a href="/bill">Pay</a>')], '/account')).toBeUndefined();
            expect(classify([control('<a href="/pay">Confirm and pay</a>')], '/account')).toBeUndefined();
            expect(classify([control('<a href="#" role="button">Pay</a>')], '/checkout')).toBe('commit');
        });
        it('reads continue to checkout and continue as guest links as checkout steps', () => {
            expect(classify([control('<a href="/checkout">Continue to checkout</a>')], '/cart')).toBe('checkout_step');
            expect(classify([control('<a href="/checkout/guest">Continue as guest</a>')], '/checkout/login')).toBe(
                'checkout_step'
            );
        });
        it('never reads buy now or purchase on a plain link as a commit', () => {
            expect(classify([control('<a href="/product/1">Buy now</a>')], '/checkout')).toBeUndefined();
            expect(classify([control('<a href="/checkout/next">Purchase</a>')], '/checkout')).toBeUndefined();
            expect(classify([control('<button>Buy now</button>')], '/checkout')).toBe('commit');
        });
        it('does not read a wallet name on a plain link as a wallet tap', () => {
            expect(classify([control('<a href="/paypal-info">PayPal</a>')], '/checkout')).toBeUndefined();
            expect(classify([control('<a href="#" role="button">PayPal</a>')], '/checkout')).toBe('wallet');
        });
        it('reads a Cash App Afterpay button as a wallet tap, by its phrase or its bare name', () => {
            // An icon-only button carries the phrase in its aria-label.
            const icon = control('<button aria-label="Checkout with Cash App Afterpay"><img alt=""></button>');
            expect(classifyIntent(icon, '/cart')).toEqual({ kind: 'wallet', source: 'label' });
            expect(classifyIntent(control('<button>Pay with Cash App Afterpay</button>'), '/checkout')).toEqual({
                kind: 'wallet',
                source: 'label',
            });
            expect(classifyIntent(control('<button>Cash App Afterpay</button>'), '/checkout')).toEqual({
                kind: 'wallet',
                source: 'brand',
            });
        });
        it('does not read Cash App Afterpay on a plain link as a wallet tap', () => {
            expect(classify([control('<a href="/pay-later">Cash App Afterpay</a>')], '/checkout')).toBeUndefined();
            expect(
                classify([control('<a href="/pay-later">Learn more about Cash App Afterpay</a>')], '/checkout')
            ).toBeUndefined();
        });
        it('reads save and continue as a checkout step only on a checkout route', () => {
            expect(classify([control('<button type="submit">Save &amp; Continue</button>')], '/checkout/billing')).toBe(
                'checkout_step'
            );
            expect(classify([control('<button>Save and continue</button>')], '/checkout')).toBe('checkout_step');
            expect(classify([control('<button>Save and continue</button>')], '/express-checkout/shipping')).toBe(
                'checkout_step'
            );
            expect(classify([control('<button>Save and continue</button>')], '/account/profile')).toBeUndefined();
            expect(classify([control('<button>Save and continue</button>')], '/account/payment')).toBeUndefined();
            expect(classify([control('<button>Save and continue</button>')], '/my-account/payment/')).toBeUndefined();
            expect(classify([control('<button>Save and continue</button>')], '/order/123/edit')).toBeUndefined();
            expect(classify([control('<button>Save and continue</button>')], '/checkout/account')).toBeUndefined();
            expect(classify([control('<button>Save and continue</button>')], '/checkout/confirmation')).toBeUndefined();
            expect(classify([control('<a href="/checkout/review">Save and continue</a>')], '/checkout')).toBeUndefined();
        });
        it('ignores labels longer than eight words, so they neither match nor veto', () => {
            const button = control(
                '<button aria-label="Apply your gift card balance to this order before you continue">Checkout</button>'
            );
            expect(classify([button], '/cart')).toBe('checkout_step');
        });
    });

    describe('order and booking buttons', () => {
        // [control markup, pathname, expected kind]
        it.each([
            ['<button>Confirm and Pay $54.10</button>', '/checkout/review', 'commit'],
            ['<button type="submit">Confirm &amp; Place Order</button>', '/order/review', 'commit'],
            ['<button type="button">place order secure payment</button>', '/funnel/step-2', 'commit'],
            ['<button type="button">Place your order <small>Secure payment</small></button>', '/funnel/step-2', 'commit'],
            ['<button type="button">Place your order <small>Secure checkout</small></button>', '/funnel/step-2', 'commit'],
            ['<button type="button">Place your order securely</button>', '/funnel/step-2', 'commit'],
            ['<button type="button">Place your order <small>Secure</small></button>', '/funnel/step-2', 'commit'],
            ['<input type="submit" value="Verify &amp; Place order">', '/menu/checkout.aspx', 'commit'],
            ['<button>Book now</button>', '/reservation/guest-details', 'commit'],
            ['<button type="submit">Book now</button>', '/en/reservation/review-details', 'commit'],
            ['<button type="submit">Book reservation</button>', '/en/book/payment', 'commit'],
            ['<button>Book your reservation</button>', '/booking/guest', 'commit'],
            ['<button>Book now</button>', '/book/reservation/payment', 'commit'],
            ['<button>Book now</button>', '/reservation/reviewdetails', 'commit'],
            ['<button>Book now</button>', '/booking/checkout', 'commit'],
            ['<input type="submit" value="Reserve for Free">', '/storage/city/reserve/101/0f8e2c4a-1b2c-4d5e-8f90-a1b2c3d4e5f6/', 'commit'],
        ])('reads %s on %s as %s', (html, pathname, expected) => {
            expect(classify([control(html)], pathname)).toBe(expected);
        });

        it.each([
            ['<button>Book now</button>', '/hotels/new-york'],
            ['<button>Book now</button>', '/experiences/123'],
            ['<button>Book now</button>', '/tours/checkout'],
            ['<button>Book now</button>', '/reservation/confirmation.html'],
            ['<button>Book now</button>', '/booking/checkout/success.aspx'],
            ['<button>Book now</button>', '/booking/payment/complete.html'],
            ['<button>Book now</button>', '/booking/checkout/completed.aspx'],
            ['<button>Book now</button>', '/reservations'],
            ['<button>Book now</button>', '/reservations/'],
            ['<button>Book now</button>', '/book'],
            ['<button>Reserve for free</button>', '/booking/'],
            ['<button>Book now</button>', '/reservation/rates'],
            ['<button>Book now</button>', '/booking/rooms'],
            ['<button>Book now</button>', '/booking/search'],
            ['<button>Book now</button>', '/reservations/select-room'],
            ['<button>Book now</button>', '/book/grand-hotel'],
            ['<button>Book now</button>', '/book/grand-hotel/details'],
            ['<button>Book now</button>', '/booking/guests'],
            ['<button>Reserve for free</button>', '/storage/city/reserve/units/'],
            ['<button>Book now</button>', '/booking/checkout/rooms'],
            ['<button>Book now</button>', '/booking/review-rates'],
            ['<button>Book now</button>', '/booking/reviews'],
            ['<button>Reserve for free</button>', '/storage/city/reserve/101/select-unit'],
            ['<button>Reserve for free</button>', '/storage/city/reserve/1st-floor'],
            ['<button>Book now</button>', '/account/reservations/'],
            ['<a href="/reservation/review">Book now</a>', '/reservation/rates'],
            ['<button>Book reservation</button>', '/hotel/overview'],
            ['<button>Book a reservation</button>', '/reservations/'],
            ['<button>Reserve for free</button>', '/storage/city/101.html'],
            ['<a href="/storage/city/reserve/101/0f8e2c4a-1b2c-4d5e-8f90-a1b2c3d4e5f6/">Reserve For Free</a>', '/storage/city/101.html'],
            ['<a href="/storage/city/reserve/101/0f8e2c4a-1b2c-4d5e-8f90-a1b2c3d4e5f6/">Reserve For Free</a>', '/storage/city/reserve/101/0f8e2c4a-1b2c-4d5e-8f90-a1b2c3d4e5f6/'],
            ['<button>Reserve</button>', '/reservation/rates'],
            ['<button>Reserve now</button>', '/storage/city/reserve/101/0f8e2c4a-1b2c-4d5e-8f90-a1b2c3d4e5f6/'],
            ['<button>Select</button>', '/reservation/rates'],
            ['<button>Attend</button>', '/events/123/checkout'],
            ['<button>Verify &amp; Continue</button>', '/menu/checkout.aspx'],
            ['<button aria-expanded="false">Checkout</button>', '/cart'],
            [
                '<button>Complete order <span>Try it free for 30 days with a money back guarantee</span></button>',
                '/funnel/checkout',
            ],
        ])('gives no commit for %s on %s', (html, pathname) => {
            expect(classify([control(html)], pathname)).not.toBe('commit');
        });

        it('leaves a confirm label followed by a promotional line out, even when it is short enough to be read', () => {
            const short = control('<button>COMPLETE ORDER / TRY IT RISK FREE!</button>');
            expect(classify([short], '/funnel/checkout')).toBeUndefined();
            const long = control(
                '<button>COMPLETE ORDER <span>TRY IT RISK FREE! 30 DAY MONEY BACK GUARANTEE</span></button>'
            );
            expect(classify([long], '/funnel/checkout')).toBeUndefined();
        });

        it('keeps the steps before the order button as steps', () => {
            expect(classify([control('<button>Proceed to payment</button>')], '/checkout')).toBe('checkout_step');
            expect(classify([control('<button type="submit">Continue to Review</button>')], '/check-out/pay')).toBe(
                'checkout_step'
            );
            expect(classify([control('<button>Proceed to payment</button>')], '/reservation/rates')).toBe(
                'checkout_step'
            );
        });

        it('gives no intent at all for a checkout button that opens a menu', () => {
            expect(classify([control('<button aria-expanded="false">Checkout</button>')], '/checkout')).toBeUndefined();
        });

        it('reads Attend as nothing, since it also opens free sign-ups', () => {
            expect(classify([control('<button>Attend</button>')], '/events/123')).toBeUndefined();
            expect(classify([control('<button>Attend</button>')], '/events/123/checkout')).toBeUndefined();
        });

        it('does not count a buy-now button on a confirmation page whose name has a file extension', () => {
            expect(classify([control('<button>Buy now</button>')], '/checkout/confirmation.aspx')).toBeUndefined();
            expect(classify([control('<button>Buy now</button>')], '/checkout/success.aspx')).toBeUndefined();
            expect(classify([control('<button>Buy now</button>')], '/checkout/complete.html')).toBeUndefined();
            expect(classify([control('<button>Buy now</button>')], '/checkout/payment.aspx')).toBe('commit');
        });
    });

    describe('quiet guards', () => {
        it.each([
            ['a payment method row acting as a radio', '<button role="radio" aria-checked="false"><span>PayPal</span></button>'],
            ['a wallet tab', '<button role="tab">Apple Pay</button>'],
            ['an option', '<button role="option">Google Pay</button>'],
            ['an accordion header', '<button aria-expanded="false">PayPal</button>'],
            ['a toggle', '<button aria-pressed="false">Klarna</button>'],
            ['a selected tile', '<div role="button" aria-selected="true">Venmo</div>'],
        ])('gives no intent for %s', (_, html) => {
            const element = control(html);
            expect(findControl([element])).toBe(element);
            expect(classify([element], '/checkout')).toBeUndefined();
        });
        it('gives no intent for a button wrapped inside a tab list or list box', () => {
            const tabs = control('<div role="tablist"><div class="tab-wrap"><button>Apple Pay</button></div></div>');
            const tabButton = tabs.querySelector('button')!;
            expect(classify([tabButton, tabButton.parentElement, tabs], '/checkout')).toBeUndefined();
            const list = control('<ul role="listbox"><li><span><button>Place order</button></span></li></ul>');
            const listButton = list.querySelector('button')!;
            expect(classify([listButton], '/checkout')).toBeUndefined();
        });
        it('gives no intent for a button inside a radio group', () => {
            const group = control('<div role="radiogroup"><button>Google Pay</button></div>');
            const button = group.querySelector('button')!;
            expect(classify([button, group], '/checkout')).toBeUndefined();
        });
        it.each([
            ['<afterpay-placement><button>Afterpay</button></afterpay-placement>'],
            ['<afterpay-placement><button>Cash App Afterpay</button></afterpay-placement>'],
            ['<div data-pp-message><button>PayPal</button></div>'],
            ['<div class="affirm-as-low-as"><button>Affirm</button></div>'],
        ])('gives no intent for a button inside pay-later messaging: %s', html => {
            const wrapper = control(html);
            const button = wrapper.querySelector('button')!;
            expect(classify([button, wrapper], '/checkout')).toBeUndefined();
        });
        it('gives no intent inside messaging that renders in a shadow root', () => {
            const path = shadowPath('klarna-placement', '<button>Klarna</button>');
            expect(classify(path, '/checkout')).toBeUndefined();
        });
    });

    describe('label text as the control renders it', () => {
        const rendered = (html: string) => {
            document.body.innerHTML = html;
            return document.body.firstElementChild!;
        };
        const firstButton = (html: string) => {
            document.body.innerHTML = html;
            return document.querySelector('button')!;
        };
        afterEach(() => {
            document.body.innerHTML = '';
        });

        it.each([
            ['a display:none status line', '<button type="submit">Place order - $123.45<span style="display:none">Processing</span></button>'],
            ['a hidden attribute', '<button type="submit">Place order - $123.45<span hidden>Please wait</span></button>'],
            ['a visibility:hidden span', '<button type="submit">Place order - $123.45<span style="visibility:hidden">Processing</span></button>'],
        ])('reads a confirm button past %s, as its logged label does', (_, html) => {
            const button = rendered(html);
            expect(button.textContent).not.toBe('Place order - $123.45');
            expect(classify([button], '/checkout/order-review')).toBe('commit');
            expect(describeButtonClick(button, [button]).label).toBe('place order - $#');
        });

        describe.each([['aria-hidden', 'aria-hidden="true"'], ['inert', 'inert']])(
            '%s text, which is still on screen',
            (_, attribute) => {
                it('is read, though the logged label leaves it out', () => {
                    const button = rendered(
                        `<button type="submit">Place order - $123.45<span ${attribute}>Loading</span></button>`
                    );
                    expect(classify([button], '/checkout/order-review')).toBeUndefined();
                    expect(describeButtonClick(button, [button]).label).toBe('place order - $#');
                    expect(classify([rendered(`<button><span ${attribute}>Place order</span></button>`)], '/checkout')).toBe(
                        'commit'
                    );
                });

                it.each([
                    ['a financing suffix', `<button>Pay <span ${attribute}>in 4 installments</span></button>`],
                    [
                        'a financing suffix the aria-label repeats',
                        `<button aria-label="Pay in 4 installments">Pay <span ${attribute}>in 4 installments</span></button>`,
                    ],
                    ['a pay-later suffix', `<button>Pay <span ${attribute}>later</span></button>`],
                ])('keeps %s from reading as a confirm click', (_, html) => {
                    expect(classify([rendered(html)], '/checkout')).toBeUndefined();
                });

                it('keeps a hidden ampersand in a confirm label', () => {
                    expect(
                        classify([rendered(`<button>Agree <span ${attribute}>&amp;</span> Place Order</button>`)], '/checkout')
                    ).toBe('commit');
                });

                it('reads a suffix a shadow root slots inside such an element, while the logged label leaves it out', () => {
                    const host = rendered('<pay-button role="button">Pay <span slot="suffix">in 4 installments</span></pay-button>');
                    host.attachShadow({ mode: 'open' }).innerHTML = `<slot></slot> <span ${attribute}><slot name="suffix"></slot></span>`;
                    expect(classify([host], '/checkout')).toBeUndefined();
                    expect(describeButtonClick(host, [host]).label).toBe('pay');
                });
            }
        );

        it('reads a [hidden] element that page CSS shows', () => {
            const button = firstButton(
                '<style>.shown[hidden] { display: inline; }</style><button>Pay <span class="shown" hidden>with PayPal</span></button>'
            );
            expect(classify([button], '/checkout')).toBe('wallet');
            expect(classify([firstButton('<button>Pay <span hidden>with PayPal</span></button>')], '/checkout')).toBe(
                'commit'
            );
        });

        it.each([
            ['lowercase', 'until-found'],
            ['uppercase', 'UNTIL-FOUND'],
        ])('skips %s hidden="until-found" block content even when display is not none', (_, value) => {
            const button = firstButton(
                `<style>[hidden] { display: block; }</style><button>Pay <span hidden="${value}">with PayPal</span></button>`
            );
            expect(classify([button], '/checkout')).toBe('commit');
            expect(describeButtonClick(button, [button]).label).toBe('pay');
        });

        it.each([
            ['display:inline', 'inline'],
            ['display:contents', 'contents'],
        ])('reads hidden="until-found" content on a %s wrapper', (_, display) => {
            const button = firstButton(
                `<style>[hidden] { display: ${display}; }</style><button>Pay <span hidden="until-found">with PayPal</span></button>`
            );
            expect(classify([button], '/checkout')).toBe('wallet');
        });

        it('does not recombine all-hidden text with a display:none sibling into an intent', () => {
            const combined = firstButton(
                '<style>.cv[hidden] { display: block; }</style>' +
                    '<button><span class="cv" hidden="until-found">Place</span><span style="display:none"> order</span></button>'
            );
            const single = firstButton(
                '<style>.cv[hidden] { display: block; }</style>' +
                    '<button><span class="cv" hidden="until-found">Place order</span></button>'
            );
            expect(classify([combined], '/checkout')).toBeUndefined();
            expect(classify([single], '/checkout')).toBeUndefined();
        });

        it('reads a non-Latin confirm label past a hidden status line', () => {
            const label = '\u6CE8\u6587\u3092\u78BA\u5B9A';
            expect(classify([rendered(`<button>${label}</button>`)], '/checkout')).toBe('commit');
            expect(classify([rendered(`<button>${label}<span hidden>Processing</span></button>`)], '/checkout')).toBe(
                'commit'
            );
        });

        it('reads a confirm button whose markup indentation runs its raw text past 128 characters', () => {
            const pad = '\n' + ' '.repeat(40);
            const button = rendered(
                `<button type="submit">${pad}<span>Place order</span>${pad}<span>-</span>${pad}<span>$123.45</span>${pad}</button>`
            );
            expect(button.textContent.length).toBeGreaterThan(128);
            expect(classify([button], '/checkout/order-review')).toBe('commit');
            expect(describeButtonClick(button, [button]).label).toBe('place order - $#');
        });

        it('counts only rendered words toward the eight-word limit', () => {
            expect(classify([rendered('<button>Agree and place your final order using card</button>')], '/checkout')).toBe(
                'commit'
            );
            expect(
                classify([rendered('<button>Agree and place your final order using credit card</button>')], '/checkout')
            ).toBeUndefined();
            expect(
                classify(
                    [rendered('<button>Agree and place your final order using <span hidden>credit </span>card</button>')],
                    '/checkout'
                )
            ).toBe('commit');
        });

        it('keeps the 128-character limit on the rendered text', () => {
            const label = (length: number) => 'Place order ' + '1'.repeat(length - 'Place order '.length);
            expect(classify([rendered(`<button>${label(128)}</button>`)], '/checkout')).toBe('commit');
            expect(classify([rendered(`<button>${label(129)}</button>`)], '/checkout')).toBeUndefined();
            const hiddenTail = rendered(`<button>${label(124)}<span hidden>Processing</span></button>`);
            expect(hiddenTail.textContent.length).toBeGreaterThan(128);
            expect(classify([hiddenTail], '/checkout')).toBe('commit');
        });

        it.each([
            ['a disclosure toggle', '<button aria-expanded="false">Place order<span hidden>Processing</span></button>'],
            ['a pressed toggle', '<button aria-pressed="false">Place order<span hidden>Processing</span></button>'],
            ['a button in a radio group', '<div role="radiogroup"><button>Place order<span hidden>Processing</span></button></div>'],
            ['a button in a tab list', '<div role="tablist"><button>Place order<span hidden>Processing</span></button></div>'],
        ])('keeps %s quiet once hidden words no longer block its label', (_, html) => {
            const button = firstButton(html);
            expect(findControl([button])).toBe(button);
            expect(classify([button], '/checkout')).toBeUndefined();
        });

        it.each([
            ['a hidden submit button a script submits its form with', '<button type="submit" style="display:none">Place order</button>'],
            ['a hidden submit button holding an aria-hidden icon', '<button type="submit" style="display:none"><i aria-hidden="true"></i> Place order</button>'],
        ])('reads the raw text of %s, which renders none', (_, html) => {
            expect(classify([rendered(html)], '/checkout')).toBe('commit');
        });

        it('reads no text label from a control that renders only a price or a glyph, so only its aria-label counts', () => {
            expect(classify([rendered('<button><span hidden>Place order</span> $123.45</button>')], '/checkout')).toBeUndefined();
            expect(classify([rendered('<button><span hidden>Place order</span> \u2192</button>')], '/checkout')).toBeUndefined();
            expect(
                classify([rendered('<button aria-label="Place order"><span hidden>Place order</span> $123.45</button>')], '/checkout')
            ).toBe('commit');
        });

        it('reads the raw text of a control nested past the node budget of the rendered-text reader', () => {
            const button = rendered(`<button type="submit">${'<span>'.repeat(65)}Place order${'</span>'.repeat(65)}</button>`);
            expect(describeButtonClick(button, [button]).label).toBeUndefined();
            expect(classify([button], '/checkout/order-review')).toBe('commit');
        });
    });

    describe('cart clicks', () => {
        it.each([
            ['Add to cart'],
            ['Add to Bag'],
            ['Add to basket'],
            ['Add to my bag'],
            ['Add to shopping bag'],
            ['Add 2 to cart'],
            ["Add Women's Crew Sweater to Bag"],
            ['Add to bag - $49.99'],
            ['カートに追加'],
            ['カートに追加する'],
            ['マルゲリータをカートに追加する'],
            ['1,980円をカートに追加する'],
            ['￥1,980をカートに追加'],
        ])('reads "%s" as a cart click', text => {
            const button = document.createElement('button');
            button.textContent = text;
            expect(classify([button], '/product/1')).toBe('cart');
        });
        it('marks a click that adds to the cart, and not one that opens it', () => {
            const add = document.createElement('button');
            add.textContent = 'Add to bag';
            const icon = document.createElement('button');
            icon.setAttribute('title', 'Add to cart');
            const flyout = document.createElement('button');
            flyout.textContent = 'My bag';
            flyout.setAttribute('aria-expanded', 'false');
            expect(classifyIntent(add, '/product/1')).toEqual({ kind: 'cart', source: 'label', adds: true });
            expect(classifyIntent(icon, '/product/1')).toEqual({ kind: 'cart', source: 'label', adds: true });
            expect(classifyIntent(flyout, '/product/1')).toEqual({ kind: 'cart', source: 'label' });
        });
        const openCart = [
            ['View cart'],
            ['View my bag'],
            ['View shopping basket'],
            ['Go to cart'],
            ['My bag'],
            ['Your cart'],
            ['Shopping bag'],
            ['Shopping cart'],
            ['Cart'],
            ['Bag'],
            ['Basket'],
            ['Cart (3)'],
            ['Bag, 2 items'],
            ['1 item in bag'],
            ['3 items in your bag'],
            ['Item(s) in cart'],
        ];
        it.each(openCart)('reads "%s" as a cart click on a button that opens the cart on the page', text => {
            const flyout = document.createElement('button');
            flyout.textContent = text;
            flyout.setAttribute('aria-expanded', 'false');
            const dialog = document.createElement('button');
            dialog.textContent = text;
            dialog.setAttribute('aria-haspopup', 'dialog');
            expect(classify([flyout], '/product/1')).toBe('cart');
            expect(classify([dialog], '/product/1')).toBe('cart');
        });
        it.each(openCart)('does not read "%s" as a cart click on a button that leads to the cart page', text => {
            const button = document.createElement('button');
            button.textContent = text;
            expect(classify([button], '/product/1')).toBeUndefined();
        });
        it.each([
            ['Bags'],
            ['Sleeping bag'],
            ['Tote bag'],
            ['Added to bag'],
            ['Remove from bag'],
            ['Edit bag'],
            ['Empty cart'],
            ['Add to wishlist'],
            ['Add to bag and checkout'],
            ['View bag and checkout'],
            ['Basketball'],
            ['Warenkorb'],
            ['3'],
            ['追加'],
            ['住所を追加'],
            ['クーポンを追加'],
            ['カードを追加'],
            ['お気に入りに追加'],
            ['ウィッシュリストに追加'],
            ['支払い方法を追加'],
            ['あ'.repeat(41) + 'をカートに追加する'],
        ])('does not read "%s" as a cart click', text => {
            const button = document.createElement('button');
            button.textContent = text;
            expect(classify([button], '/product/1')).not.toBe('cart');
        });
        it('reads a bag icon by its aria-label, with the item count stripped', () => {
            const icon = control(
                '<button aria-expanded="false" title="Shopping bag" aria-label="1 item in bag" data-testid="header-cart"><svg></svg><span>1</span></button>'
            );
            expect(classify([icon], '/')).toBe('cart');
        });
        it('does not count a bag icon that leads to the cart page', () => {
            const icon = control(
                '<button title="Shopping bag" aria-label="1 item in bag" data-testid="header-cart"><svg></svg><span>1</span></button>'
            );
            expect(classify([icon], '/')).toBeUndefined();
        });
        it('reads the title of an icon button that has no other label', () => {
            expect(classify([control('<button aria-expanded="false" title="Shopping bag"><svg></svg></button>')], '/')).toBe('cart');
            expect(classify([control('<button aria-haspopup="dialog" title="Shopping bag"><span>2</span></button>')], '/')).toBe('cart');
            expect(classify([control('<button title="Add to bag"><svg></svg></button>')], '/product/1')).toBe('cart');
        });
        it('reads no title once the button has a label of its own', () => {
            expect(classify([control('<button title="Shopping bag">Menu</button>')], '/')).toBeUndefined();
            expect(classify([control('<button title="Place order"><svg></svg></button>')], '/checkout')).toBeUndefined();
            expect(classify([control('<button title="PayPal"><svg></svg></button>')], '/checkout')).toBeUndefined();
        });
        it('never counts a link to the cart page, which leaves before a call can return', () => {
            expect(classify([control('<a href="/bag">Bag</a>')], '/')).toBeUndefined();
            expect(classify([control('<a href="/cart" aria-label="Cart, 3 items"><svg></svg></a>')], '/')).toBeUndefined();
            expect(classify([control('<a href="/bag" title="Shopping bag"><svg></svg></a>')], '/')).toBeUndefined();
        });
        it('reads add to bag on a link', () => {
            expect(classify([control('<a href="/bag?add=1">Add to bag</a>')], '/product/1')).toBe('cart');
        });
        it('counts a bag button that opens a flyout', () => {
            expect(classify([control('<button aria-expanded="false" aria-label="1 item in bag"><svg></svg></button>')], '/')).toBe('cart');
            expect(classify([control('<button aria-expanded="false" title="Shopping bag"><svg></svg></button>')], '/')).toBe('cart');
        });
        it('keeps other toggles quiet, a pressed bag button included', () => {
            expect(classify([control('<button aria-expanded="false">Place order</button>')], '/checkout')).toBeUndefined();
            expect(classify([control('<button aria-expanded="false">Checkout</button>')], '/cart')).toBeUndefined();
            expect(classify([control('<button aria-pressed="false">Bag</button>')], '/')).toBeUndefined();
            expect(classify([control('<button aria-expanded="true" aria-pressed="false">Bag</button>')], '/')).toBeUndefined();
        });
        it('reads a flyout toggle only as cart, whatever its other label says', () => {
            expect(
                classify([control('<button aria-expanded="false" aria-label="Bag">Place order</button>')], '/checkout')
            ).toBe('cart');
            expect(
                classify([control('<button aria-expanded="false" aria-label="Pay with PayPal">Bag</button>')], '/checkout')
            ).toBe('cart');
        });
        it.each([
            ['a radio', '<input type="radio" aria-label="Add to bag">'],
            ['a checkbox', '<input type="checkbox" aria-label="Shopping bag">'],
            ['a radio row', '<button role="radio" aria-checked="false">Add to bag</button>'],
            ['a tab', '<button role="tab">Bag</button>'],
            ['an option', '<button role="option">Shopping bag</button>'],
            ['a selected tile', '<div role="button" aria-selected="true">Add to cart</div>'],
        ])('keeps %s quiet', (_, html) => {
            const element = control(html);
            expect(findControl([element])).toBe(element);
            expect(classify([element], '/')).toBeUndefined();
        });
        it('keeps a cart button inside a tab list or pay-later messaging quiet', () => {
            const tabs = control('<div role="tablist"><button>Bag</button></div>');
            expect(classify([tabs.querySelector('button')!, tabs], '/')).toBeUndefined();
            const message = control('<div data-pp-message><button>Add to bag</button></div>');
            expect(classify([message.querySelector('button')!, message], '/')).toBeUndefined();
        });
        it('lets add to bag past the exclusions as cart, and never as a commit', () => {
            expect(classify([control('<button>Add to bag</button>')], '/checkout')).toBe('cart');
            expect(classify([control('<a href="/bag">Add to bag</a>')], '/checkout')).toBe('cart');
            expect(classify([control('<button aria-label="Add to bag">Apply promo</button>')], '/checkout')).toBe('cart');
        });
        it('leaves commit, wallet and step labels as they were', () => {
            expect(classify([control('<button aria-label="Bag">Place order</button>')], '/checkout')).toBe('commit');
            expect(classify([control('<button aria-label="Shopping bag">Pay with PayPal</button>')], '/cart')).toBe('wallet');
            expect(classify([control('<button aria-label="Bag">Checkout</button>')], '/cart')).toBe('checkout_step');
            expect(classify([control('<button aria-label="Add to cart">Buy now</button>')], '/checkout')).toBe('commit');
            expect(classify([control('<button aria-label="Add to cart">Buy now</button>')], '/product/1')).toBe('cart');
        });
        it('leaves a vendor wallet button a wallet', () => {
            expect(classify([control('<apple-pay-button aria-label="Add to bag"></apple-pay-button>')], '/cart')).toBe('wallet');
            expect(classify([control('<apple-pay-button type="set-up" aria-label="Bag"></apple-pay-button>')], '/cart')).toBeUndefined();
        });
    });

    describe('vendor wallet signatures', () => {
        it.each([
            ['a merchant button with Apple Pay styling and no text', '<button class="button apple-pay-button apple-pay-button--link"><svg aria-label="apple pay logo"></svg></button>'],
            ['the Google Pay card button', '<button id="gpay-button-online-api-id" class="gpay-card-info-container black" aria-label="Buy with GPay"></button>'],
            ['the plain Google Pay button', '<button class="gpay-button black" aria-label="Google Pay"></button>'],
            ['an Afterpay entry point', '<button data-afterpay-entry-point="cart"><img alt=""></button>'],
            ['the Amazon Pay focusable button', '<div class="amazonpay-button-focusable" role="button" tabindex="0"></div>'],
        ])('reads %s as a wallet', (_, html) => {
            expect(classify([control(html)], '/cart')).toBe('wallet');
        });
        it.each(['apple-pay-button', 'paypal-button', 'venmo-button', 'shop-pay-wallet-button', 'shopify-accelerated-checkout'])(
            'reads the inner button of <%s> as a wallet',
            tag => {
                expect(classify(shadowPath(tag, '<button aria-label="Pay"><span></span></button>'), '/cart')).toBe('wallet');
            }
        );
        it('reads a vendor Pay Later button as a wallet ahead of the pay-later exclusion', () => {
            const path = shadowPath('paypal-pay-later-button', '<button aria-label="Pay Later">Pay Later</button>');
            expect(classify(path, '/checkout')).toBe('wallet');
        });
        it('reads a vendor host with a closed shadow root as the control', () => {
            const host = control('<paypal-button type="pay"></paypal-button>');
            host.attachShadow({ mode: 'closed' });
            expect(findControl([host])).toBe(host);
            expect(classify([host], '/checkout')).toBe('wallet');
        });
        it('does not turn a link inside a merchant wrapper with a vendor class into a wallet', () => {
            const wrapper = control('<div class="apple-pay-button"><a href="/apple-pay">Learn more</a></div>');
            const link = wrapper.querySelector('a')!;
            expect(classify([link, wrapper], '/checkout')).toBeUndefined();
        });
        it.each(['set-up', 'add-money', 'reload', 'top-up'])('gives no intent for an Apple Pay %s button', type => {
            expect(classify([control(`<apple-pay-button type="${type}"></apple-pay-button>`)], '/checkout')).toBeUndefined();
        });
        it("reads PayPal's card button as a checkout step", () => {
            const path = shadowPath('paypal-basic-card-button', '<button aria-label="Debit or Credit Card">Debit or Credit Card</button>');
            expect(classify(path, '/checkout')).toBe('checkout_step');
        });
        it('still lets a picker role win over a vendor class', () => {
            expect(classify([control('<button role="radio" class="gpay-button" aria-checked="false"></button>')], '/checkout')).toBeUndefined();
        });
    });

    describe('merchant wallet buttons named in an id or test id', () => {
        // A click lands on inner text; the path climbs to the named element.
        const pathFrom = (html: string, innerSelector: string) => {
            const root = control(html);
            const path: Element[] = [];
            let node: Element | null = root.querySelector(innerSelector) || root;
            while (node) {
                path.push(node);
                node = node.parentElement;
            }
            return path;
        };

        it('reads a div drawn as an Apple Pay button, whose logo carries the wallet name, as a wallet', () => {
            const path = pathFrom(
                '<div data-testid="applepay-checkout-button" class="sc-a1"><span class="text"><span class="caption">Checkout with</span></span><span class="mark"></span></div>',
                '.caption'
            );
            expect(findControl(path)).toBe(path[2]);
            expect(classify(path, '/checkout/review')).toBe('wallet');
        });
        it.each([
            ['an upper-case row id', '<div id="VENMO_CHECKOUT_BTN"><div><svg aria-label="Venmo"></svg></div><div><span>Venmo</span></div></div>'],
            ['an express row id', '<div id="PAYPAL_WALLET_BTN"><div><span>PayPal</span></div></div>'],
            ['a cash app test id', '<div data-testid="cashAppPayButton"><span>Cash App Pay</span></div>'],
            ['a kebab-case id', '<div id="amazon-pay-btn"><span>Amazon Pay</span></div>'],
            ['a test id that leads with the button word', '<div data-testid="btn-google-pay"><span>Google Pay</span></div>'],
        ])('reads a payment row named with %s as a wallet', (_, html) => {
            expect(classify(pathFrom(html, 'span'), '/checkout/review')).toBe('wallet');
        });
        it.each([
            ['a card row', '<div id="CARD_PAYMENT_BTN"><span>Credit card</span></div>'],
            ['a generic button id', '<div id="SUBMIT_BTN"><span>Continue</span></div>'],
            ['a wallet name without a button word', '<div id="apple-pay-option"><span>Apple Pay</span></div>'],
            ['a wallet container', '<div id="paypal-button-container"><span>PayPal</span></div>'],
            ['a wallet logo', '<div id="apple-pay-button-logo"><span>Apple Pay</span></div>'],
            ['a dropdown toggle showing the chosen wallet', '<span data-testid="payment-dropdown-toggle"><span>Apple Pay</span></span>'],
            ['a wallet word inside another word', '<div id="unvenmoable-btn"><span>Pay</span></div>'],
        ])('finds no control for %s', (_, html) => {
            expect(findControl(pathFrom(html, 'span'))).toBeUndefined();
        });
        it('skips a wallet-named button that marks itself disabled', () => {
            const path = pathFrom('<div data-testid="applepay-checkout-button" class="disabled"><span>Checkout with</span></div>', 'span');
            expect(findControl(path)).toBeUndefined();
        });
        it('reads a wallet-named button inside a wallet-named wrapper by its label', () => {
            // The wrapper's name keeps the button's id from counting, so only the label can make it a wallet tap.
            const path = pathFrom(
                '<div data-testid="afterpay-checkout-button"><button id="afterpay-button" aria-label="Checkout with Cash App Afterpay"><img alt=""></button></div>',
                'button'
            );
            expect(findControl(path)).toBe(path[0]);
            expect(classifyIntent(path[0], '/checkout')).toEqual({ kind: 'wallet', source: 'label' });
        });
        it('keeps the look-alike exclusions ahead of the name', () => {
            expect(classify(pathFrom('<div id="paypal-pay-btn"><span>Learn more</span></div>', 'span'), '/checkout')).toBeUndefined();
        });
        it('keeps a wallet-named row inside a radio group quiet', () => {
            const path = pathFrom('<div role="radiogroup"><div id="venmo-pay-btn"><span>Venmo</span></div></div>', 'span');
            expect(findControl(path)).toBe(path[1]);
            expect(classify(path, '/checkout')).toBeUndefined();
        });
        it('keeps a wallet-named picker quiet', () => {
            expect(classify([control('<div id="paypal-pay-btn" role="option" aria-selected="false">PayPal</div>')], '/checkout')).toBeUndefined();
        });
        it('lets a real button inside a wallet-named element stay the control', () => {
            const path = pathFrom('<div id="paypal-pay-btn"><button>Place order</button></div>', 'button');
            expect(findControl(path)).toBe(path[0]);
            expect(classify(path, '/checkout')).toBe('commit');
        });
        it.each([
            ['radio', '<div id="paypal-pay-btn"><input type="radio" name="pay"><span>PayPal</span></div>'],
            ['checkbox', '<div id="paypal-pay-btn"><input type="checkbox" name="save"><span>Save PayPal</span></div>'],
        ])('keeps a %s inside a wallet-named row as the quiet control', (_, html) => {
            const path = pathFrom(html, 'input');
            expect(findControl(path)).toBe(path[0]);
            expect(classify(path, '/checkout')).toBeUndefined();
        });
        it.each([
            ['a native select', '<div id="paypal-pay-btn"><select><option>PayPal</option></select></div>', 'select'],
            ['a disclosure toggle', '<div id="paypal-pay-btn"><div aria-expanded="false"><span>More</span></div></div>', 'span'],
            ['a pressed toggle', '<div id="paypal-pay-btn"><div aria-pressed="false"><span>Save</span></div></div>', 'span'],
            ['a radio group caption', '<div id="paypal-pay-btn"><div role="radiogroup"><span>Pay with</span></div></div>', 'span'],
            ['a tab list', '<div id="paypal-pay-btn"><div role="tablist"><span>Wallets</span></div></div>', 'span'],
            ['a list box', '<div id="paypal-pay-btn"><ul role="listbox"><li><span>PayPal</span></li></ul></div>', 'span'],
            ['a text field', '<div id="paypal-pay-btn"><input type="email" name="email"></div>', 'input'],
        ])('keeps %s inside a wallet-named row from becoming its tap', (_, html, inner) => {
            const path = pathFrom(html, inner);
            expect(classify(path, '/checkout')).toBeUndefined();
        });
        it('finds no control for a label tapped inside a wallet-named row', () => {
            const path = pathFrom(
                '<div id="venmo-pay-btn"><label><span>Venmo</span><input type="radio" name="pay"></label></div>',
                'span'
            );
            expect(findControl(path)).toBeUndefined();
        });
        it.each([
            ['a label', '<label for="pm-wallet"><div id="paypal-button"><span>PayPal</span></div></label>'],
            ['a radio row', '<div role="radio" aria-checked="false"><span data-testid="venmoPayBtn">Venmo</span></div>'],
            ['a selected option', '<div role="option" aria-selected="true"><div id="cash-app-pay-btn"><span>Cash App Pay</span></div></div>'],
        ])('finds no control for a wallet-named element inside %s', (_, html) => {
            const path = pathFrom(html, 'span');
            expect(findControl(path)).toBeUndefined();
            expect(classify(path, '/checkout')).toBeUndefined();
        });
        it.each([
            ['a select', '<select id="paypal-button"><option>PayPal</option></select>'],
            ['a text field', '<input type="text" id="paypal-button">'],
            ['a text area', '<textarea id="paypal-button"></textarea>'],
            ['an editable region', '<div contenteditable="true" id="paypal-button">PayPal</div>'],
            ['a disclosure toggle', '<div aria-expanded="false" id="paypal-button">PayPal</div>'],
        ])('finds no control for %s named after a wallet', (_, html) => {
            const element = control(html);
            expect(findControl([element])).toBeUndefined();
            expect(classify([element], '/checkout')).toBeUndefined();
        });
        it('reads a real button inside a picker by its label, not its wallet name', () => {
            const path = pathFrom('<div role="radio"><button id="paypal-pay-btn">Select</button></div>', 'button');
            expect(findControl(path)).toBe(path[0]);
            expect(classify(path, '/checkout')).toBeUndefined();
        });
        it('still reads a wallet-named element outside any picker as a wallet by its name', () => {
            const path = pathFrom('<div><div data-testid="venmoPayBtn"><span>Venmo</span></div></div>', 'span');
            expect(classifyIntent(findControl(path)!, '/checkout')).toEqual({ kind: 'wallet', source: 'name' });
        });
        it.each([
            ['its text', '<div id="paypal-pay-btn"><input type="radio" name="pm"><span>PayPal</span></div>', 'span'],
            ['its logo, beside a hidden radio', '<div id="paypal-pay-btn"><input type="radio" name="pm" hidden><img alt="PayPal"></div>', 'img'],
            ['its text, beside a role radio', '<div data-testid="venmoPayBtn"><div role="radio" aria-checked="false"></div><span>Venmo</span></div>', 'span'],
        ])('gives no intent for a tap on %s in a wallet-named row that holds a picker', (_, html, inner) => {
            const path = pathFrom(html, inner);
            expect(findControl(path)).toBeUndefined();
            expect(classify(path, '/checkout')).toBeUndefined();
        });
        it.each(['paypal-select-btn', 'venmo-option-btn', 'applepay-tab-button', 'payment-method-paypal-button', 'pay-pal-toggle-btn', 'paypalRadioButton', 'venmo-choice-btn'])(
            'finds no control for a button named %s, which only chooses a wallet',
            id => {
                expect(findControl(pathFrom(`<div id="${id}"><span>PayPal</span></div>`, 'span'))).toBeUndefined();
            }
        );
        it.each(['affirm-btn', 'affirmButton', 'affirm-continue-btn'])('finds no control for %s, where affirm is only a verb', id => {
            expect(findControl(pathFrom(`<div id="${id}"><span>I agree</span></div>`, 'span'))).toBeUndefined();
        });
        it.each(['affirm-checkout-btn', 'affirmPayButton', 'affirm-payment-button'])('reads %s as a wallet', id => {
            expect(classify(pathFrom(`<div id="${id}"><span>Affirm</span></div>`, 'span'), '/checkout')).toBe('wallet');
        });
        it.each([
            ['a collapsed disclosure button', '<button aria-expanded="false"><span id="paypal-button">PayPal</span></button>'],
            ['an expanded disclosure button', '<button aria-expanded="true"><span id="paypal-button">PayPal</span></button>'],
            ['an unpressed toggle button', '<button aria-pressed="false"><span data-testid="venmoPayBtn">Venmo</span></button>'],
            ['a pressed toggle button', '<button aria-pressed="true"><span data-testid="venmoPayBtn">Venmo</span></button>'],
        ])('keeps a wallet-named element inside %s quiet', (_, html) => {
            const path = pathFrom(html, 'span');
            expect(findControl(path)).toBe(path[1]);
            expect(classify(path, '/checkout')).toBeUndefined();
        });
        it.each([
            ['an aria-disabled button', '<button aria-disabled="true"><span id="paypal-button">PayPal</span></button>'],
            ['a disabled button', '<button disabled><span id="paypal-button">PayPal</span></button>'],
        ])('finds no control for a wallet-named element inside %s', (_, html) => {
            expect(findControl(pathFrom(html, 'span'))).toBeUndefined();
        });
        it('finds no control for a wallet-named element inside an editable region', () => {
            const path = pathFrom('<div contenteditable="true"><span id="paypal-button">PayPal</span></div>', 'span');
            expect(findControl(path)).toBeUndefined();
            expect(classify(path, '/checkout')).toBeUndefined();
        });
        it('gives no intent for a tap beside a select in a wallet-named row', () => {
            const path = pathFrom('<div id="paypal-button"><select><option>PayPal</option></select><span>PayPal</span></div>', 'span');
            expect(findControl(path)).toBeUndefined();
            expect(classify(path, '/checkout')).toBeUndefined();
        });
        it('still reads a wallet-named row that carries a hidden input as a wallet', () => {
            const path = pathFrom('<div id="paypal-pay-btn"><input type="hidden" name="method" value="wallet"><span>PayPal</span></div>', 'span');
            expect(classify(path, '/checkout')).toBe('wallet');
        });
        it.each([
            ['an aria-disabled', '<div id="paypal-button" aria-disabled="true"><span id="paypal-btn">PayPal</span></div>'],
            ['a disabled-class', '<div id="paypal-button" class="disabled"><span id="paypal-btn">PayPal</span></div>'],
        ])('keeps a wallet-named child of %s wallet-named row from taking the click', (_, html) => {
            expect(findControl(pathFrom(html, 'span'))).toBeUndefined();
        });
        it('keeps a wallet-named child of a row that holds a radio from taking the click', () => {
            const path = pathFrom('<div id="paypal-button"><input type="radio" name="pm"><span data-testid="paypalButton">PayPal</span></div>', 'span');
            expect(findControl(path)).toBeUndefined();
            expect(classify(path, '/checkout')).toBeUndefined();
        });
        it('gives no intent for a caption tap in a wallet-named host whose shadow root holds a radio', () => {
            const path = shadowPath('div', '<span>PayPal</span><input type="radio" name="pm">', 'id="paypal-pay-btn"');
            expect(findControl(path)).toBeUndefined();
            expect(classify(path, '/checkout')).toBeUndefined();
        });
        it.each([
            ['submit', '<input type="submit" id="applePayButton" value="">'],
            ['button', '<input type="button" id="applePayButton" value="">'],
            ['image', '<input type="image" id="applePayButton" src="pay.png">'],
        ])('reads a wallet-named %s input with no label as a wallet', (_, html) => {
            const element = control(html);
            expect(classifyIntent(findControl([element])!, '/checkout')).toEqual({ kind: 'wallet', source: 'name' });
        });
        it('still keeps a plain radio quiet', () => {
            const radio = control('<input type="radio" name="pay" value="wallet">');
            expect(findControl([radio])).toBe(radio);
            expect(classify([radio], '/checkout')).toBeUndefined();
        });
    });

    it('recognizes hosted plural checkout routes for buy now', () => {
        expect(
            classify(
                [control('<button>Buy now</button>')],
                '/checkouts/token'
            )
        ).toBe('commit');
    });
    it('reads the visible text when a long aria-label does not match', () => {
        const link = control(
            '<a href="#javascript" role="button" aria-label="Submit order when press enter navigate to order confirmation page">Submit order<i aria-hidden="true"></i></a>'
        );
        expect(classify([link], '/cart/review')).toBe('commit');
    });
    it('ignores an icon and the order total inside a commit button', () => {
        const button = control(
            '<button type="submit"><svg aria-hidden="true"></svg><span> Place Order </span><span>$31.98</span></button>'
        );
        expect(classify([button.querySelector('span')!, button], '/check-out/review')).toBe('commit');
    });
    it.each([
        ['Place order', 'commit'],
        ['Pay now $12.99', 'commit'],
        ['Complete purchase', 'commit'],
        ['Confirm order', 'commit'],
        ['Zahlungspflichtig bestellen', 'commit'],
        ['Jetzt bezahlen', 'commit'],
        ['Commande avec obligation de paiement', 'commit'],
        ['Payer maintenant', 'commit'],
        ['Finaliser l’achat', 'commit'],
        ['Pagar ahora', 'commit'],
        ['Realizar pedido', 'commit'],
        ['Submit order', 'commit'],
        ['Place your order', 'commit'],
        ['Place your delivery order', 'commit'],
        ['Complete your purchase', 'commit'],
        ['Confirm booking', 'commit'],
        ['Submit payment', 'commit'],
        ['Pay $19.13', 'commit'],
        ['Confirm and pay', 'commit'],
        ['Pay securely now', 'commit'],
        ['Order and pay', 'commit'],
        ['Jetzt zahlungspflichtig bestellen', 'commit'],
        ['Kostenpflichtig bestellen', 'commit'],
        ['Commander et payer', 'commit'],
        ['Finalizar pedido', 'commit'],
        ['Realizar el pedido', 'commit'],
        ['Pagar', 'commit'],
        ['Effettua l’ordine', 'commit'],
        ['Ordine con obbligo di pagamento', 'commit'],
        ['Bestelling plaatsen', 'commit'],
        ['Bestellen en betalen', 'commit'],
        ['注文を確定する', 'commit'],
        ['注文を確定', 'commit'],
        ['この内容で注文する', 'commit'],
        ['注文する', 'commit'],
        ['この内容で購入する', 'commit'],
        ['この内容で予約する', 'commit'],
        ['予約する', undefined],
        ['予約を確定する', 'commit'],
        ['今すぐ支払う', 'commit'],
        ['１，９８０円を支払う', 'commit'],
        ['￥1,980を支払う', 'commit'],
        ['支払いを行う', 'commit'],
        ['お支払いを行う', 'commit'],
        ['支払い方法を追加', undefined],
        ['お支払い方法を選択', undefined],
        ['Check out', 'checkout_step'],
        ['Tramitar pedido', 'checkout_step'],
        ['Procedi al pagamento', 'checkout_step'],
        ['Afrekenen', 'checkout_step'],
        ['レジに進む', 'checkout_step'],
        ['ご購入手続きへ', 'checkout_step'],
        ['購入手続きに進む', 'checkout_step'],
        ['購入手続き', 'checkout_step'],
        ['ご購入手続き', 'checkout_step'],
        ['注文手続き', 'checkout_step'],
        ['購入手続きについて', undefined],
        ['購入手続きを中止する', undefined],
        ['Check-out', 'checkout_step'],
        ['Auschecken', 'checkout_step'],
        ['Subscribe', undefined],
        ['Book now', undefined],
        ['Get tickets', undefined],
        ['Buy tickets', undefined],
        ['Achteraf betalen', undefined],
        ['カートに入れる', undefined],
        ['クーポンを使う', undefined],
        ['追加', undefined],
        ['住所を追加', undefined],
        ['クーポンを追加', undefined],
        ['カードを追加', undefined],
        ['お気に入りに追加', undefined],
        ['Place another order', undefined],
        ['Place a new order', undefined],
        ['Place new order', undefined],
        ['Submit a new order', undefined],
        ['Place your next order', undefined],
        ['Edit order', undefined],
        ['Track order', undefined],
        ['Review order', 'checkout_step'],
        ['Apple Pay', 'wallet'],
        ['Google Pay', 'wallet'],
        ['PayPal', 'wallet'],
        ['Venmo', 'wallet'],
        ['Amazon Pay', 'wallet'],
        ['Shop Pay', 'wallet'],
        ['Klarna', 'wallet'],
        ['Afterpay', 'wallet'],
        ['Affirm', 'wallet'],
        ['Checkout', 'checkout_step'],
        ['Continue to payment', 'checkout_step'],
        ['Zur Kasse', 'checkout_step'],
        ['Passer à la caisse', 'checkout_step'],
        ['Continuar al pago', 'checkout_step'],
        ['Coupon', undefined],
        ['Promo pay now', undefined],
        ['Newsletter', undefined],
        ['Sign in', undefined],
        ['Add to cart', 'cart'],
        ['Gift card', undefined],
        ['Pay later with Klarna', undefined],
        ['Gutschein', undefined],
        ['Connexion', undefined],
        ['Carrito', undefined],
    ])('classifies %s', (text, expected) => {
        const button = document.createElement('button');
        button.textContent = text!;
        expect(classify([button], '/checkout')).toBe(expected);
    });
    it('classifies a bare purchase-procedure button on a cart route as a checkout step', () => {
        const button = document.createElement('button');
        button.setAttribute('aria-label', '購入手続き');
        button.textContent = '購入手続き';
        expect(classify([button], '/cart')).toBe('checkout_step');
    });
    it.each([
        ['Place order \u00B7 $43.95', 'commit'],
        ['Place order \u2022 $43.95', 'commit'],
        ['Place order - $43.95', 'commit'],
        ['Place order \u2013 $43.95', 'commit'],
        ['Place order \u2014 $43.95', 'commit'],
        ['Place order | $43.95', 'commit'],
        ['Place order: $43.95', 'commit'],
        ['Place order / $43.95', 'commit'],
        ['Place order (2 items)', 'commit'],
        ['Place order [2 items]', 'commit'],
        ['[Place order]', 'commit'],
        ['Place order \u2192', 'commit'],
        ['Place order \u00BB', 'commit'],
        ['Place order >', 'commit'],
        ['Place order!', 'commit'],
        ['\uD83D\uDD12 Place order', 'commit'],
        ['Pay $43.95 now', 'commit'],
        ['Pay now \u00B7 $43.95', 'commit'],
        ['Pay now ($43.95)', 'commit'],
        ['Pay $43.95 \u2192', 'commit'],
        ['Zahlungspflichtig bestellen \u2192', 'commit'],
        ['Commander et payer (3 articles)', 'commit'],
        ['\u6CE8\u6587\u3092\u78BA\u5B9A\u3059\u308B\uFF08\uFF12\u70B9\uFF09', 'commit'],
        ['\u6CE8\u6587\u3092\u78BA\u5B9A\u3059\u308B \uFF1E', 'commit'],
        ['\u3010\u6CE8\u6587\u3092\u78BA\u5B9A\u3059\u308B\u3011', 'commit'],
        ['Checkout (3)', 'checkout_step'],
        ['\u2192 Continue to payment', 'checkout_step'],
        ['PayPal (opens in a new window)', 'wallet'],
        ['Place order history', undefined],
        ['Place order \u00B7 history', undefined],
        ['Learn how to place order', undefined],
        ['Order status', undefined],
        ['Learn more about payment', undefined],
        ['Pay later', undefined],
        ['Pay later \u2192', undefined],
        ['Place order (pay later)', 'commit'],
        ['Place another order \u2192', undefined],
        ['Track order (2 items)', undefined],
        ['\u2192', undefined],
    ])('reads %s around the action', (text, expected) => {
        const button = document.createElement('button');
        button.textContent = text!;
        expect(classify([button], '/checkout')).toBe(expected);
    });
    it.each([
        'Purchase',
        'Jetzt kaufen',
        'Comprar ahora',
        '今すぐ購入',
        '購入する',
        'この内容で申し込む',
        'Commander',
        'Passer la commande',
        'Valider la commande',
        'Valider ma commande',
        'Finalizar compra',
    ])('limits %s to checkout paths', text => {
        const button = document.createElement('button');
        button.textContent = text;
        expect(classify([button], '/product')).toBeUndefined();
        expect(classify([button], '/checkout')).toBe('commit');
        expect(classify([button], '/panier')).toBeUndefined();
    });
    it('does not read re-order buttons on a confirmation page as commits', () => {
        expect(
            classify(
                [control('<button>Place a new order</button>')],
                '/order/received'
            )
        ).toBeUndefined();
    });
    it('records the French WooCommerce commit on the place-order button, not the cart button', () => {
        const cartButton = control(
            '<a class="checkout wc-forward" href="/commander/">Valider la commande</a>'
        );
        expect(
            classify([cartButton], '/boutique/produit-x/')
        ).toBeUndefined();
        expect(classify([cartButton], '/panier/')).toBeUndefined();
        const placeOrder = control(
            '<button type="submit" id="place_order" value="Commander">Commander</button>'
        );
        expect(classify([placeOrder], '/commander/')).toBe(
            'commit'
        );
    });
    it('limits buy now to checkout paths', () => {
        const button = control('<button>Buy now</button>');
        expect(classify([button], '/product')).toBeUndefined();
        expect(classify([button], '/checkout')).toBe('commit');
    });
    it.each(['Register', 'Register now', 'Complete registration', 'Complete your registration'])(
        'reads %s as the confirm click only on a checkout path',
        text => {
            const button = document.createElement('button');
            button.textContent = text;
            expect(classify([button], '/checkout')).toBe('commit');
            expect(classify([button], '/events/123')).toBeUndefined();
            expect(classify([button], '/account/register')).toBeUndefined();
        }
    );
    it('never reads register on a plain link or in a longer sign-up label', () => {
        expect(classify([control('<a href="/account/new">Register</a>')], '/checkout')).toBeUndefined();
        expect(classify([control('<button>Register for an account</button>')], '/checkout')).toBeUndefined();
    });
    it.each(['/checkout-v2', '/checkout-flow/step-2', '/express-checkout', '/en/guest-checkouts/abc', '/checkout-external'])(
        'counts the hyphenated checkout segment %s as a checkout path',
        pathname => {
            expect(classify([control('<button>Register</button>')], pathname)).toBe('commit');
            expect(classify([control('<button>Buy now</button>')], pathname)).toBe('commit');
        }
    );
    it.each([
        ['/checkouts/token', 'commit'],
        ['/checkout/confirm', 'commit'],
        ['/complete-checkout', 'commit'],
        ['/checkout/complete-registration', 'commit'],
        ['/checkoutpage', undefined],
        ['/checkout_v2', undefined],
    ])('still classes %s as a checkout route or not', (pathname, expected) => {
        expect(classify([control('<button>Purchase</button>')], pathname)).toBe(expected);
    });
    it.each([
        '/orders/12345/purchase',
        '/orders/12345/food-and-drink',
        '/orders/12345/shipping/details',
        '/purchase',
        '/en/purchase/step-2',
        '/ORDERS/abc/PURCHASE',
    ])(
        'counts the order flow %s as a checkout path',
        pathname => {
            expect(classify([control('<button>Purchase</button>')], pathname)).toBe('commit');
            expect(classify([control('<button>Buy now</button>')], pathname)).toBe('commit');
        }
    );
    it.each([
        '/orders/12345/tracking',
        '/orders/12345/tracking.html',
        '/orders/12345/delivery/tracking',
        '/orders/7/tracking/details',
        '/orders/12345/delivery/return',
        '/orders/12345/details',
        '/orders/12345/invoice',
        '/orders/12345/return',
        '/orders/12345/cancel',
    ])('never counts post-purchase order route %s as a checkout path', pathname => {
        expect(classify([control('<button>Buy now</button>')], pathname)).toBeUndefined();
    });
    it.each([
        '/orders/12345/details/payment',
        '/orders/12345/details/payment.html',
        '/orders/12345/details/purchase',
        '/orders/12345/payment/return',
        '/orders/7/purchase/details',
    ])('keeps explicit payment or purchase route %s as a checkout path', pathname => {
        expect(classify([control('<button>Buy now</button>')], pathname)).toBe('commit');
    });
    it.each([
        '/orders/12345/confirmation',
        '/orders/12345/purchase/thank-you',
        '/purchase/complete',
        '/orders/12345/done',
        '/checkout/done.html',
        '/orders/12345/finish',
        '/orders/12345/finished',
        '/orders/12345/order-placed',
        '/checkout/placed',
    ])('never reads a route-gated label as a commit on the order confirmation page %s', pathname => {
        expect(classify([control('<button>Purchase</button>')], pathname)).toBeUndefined();
        expect(classify([control('<button>Buy now</button>')], pathname)).toBeUndefined();
        expect(classify([control('<button>Place order</button>')], pathname)).toBe('commit');
    });

    it('still counts checkout finish and non-terminal order routes as checkout routes', () => {
        expect(classify([control('<button>Buy now</button>')], '/checkout/finish')).toBe('commit');
        expect(classify([control('<button>Buy now</button>')], '/checkout/finish/payment')).toBe('commit');
        expect(classify([control('<button>Buy now</button>')], '/orders/placed/purchase')).toBe('commit');
        expect(classify([control('<button>Buy now</button>')], '/checkout/finish-order')).toBe('commit');
        expect(classify([control('<button>Buy now</button>')], '/checkout/not-placed')).toBe('commit');
    });
    it.each([
        '/orders',
        '/orders/12345',
        '/orders/12345/',
        '/account/orders',
        '/account/purchase',
        '/my-account/orders/12345/details',
        '/my-account/orders/12345',
        '/myaccount/orders',
        '/profile/orders',
        '/order-history/orders/12345',
        '/purchase-history',
        '/purchases',
        '/blog/how-to-purchase',
        '/products/purchase-protection',
    ])('never counts the account or content page %s as an order flow', pathname => {
        expect(classify([control('<button>Purchase</button>')], pathname)).toBeUndefined();
        expect(classify([control('<button>Buy now</button>')], pathname)).toBeUndefined();
    });
    it.each(['/products/self-checkout-kiosk', '/blog/fast-checkout-tips', '/help/checkout-faq', '/blog/10-checkout-best-practices'])(
        'never counts a content slug with checkout in it, %s, as a checkout path',
        pathname => {
            expect(classify([control('<button>Register</button>')], pathname)).toBeUndefined();
            expect(classify([control('<button>Buy now</button>')], pathname)).toBeUndefined();
        }
    );
    it.each(['/checkout/register', '/checkout/login', '/checkout/sign-in', '/checkout/account'])(
        "never reads a bare Register on a checkout's account step %s as a commit",
        pathname => {
            expect(classify([control('<button>Register</button>')], pathname)).toBeUndefined();
            expect(classify([control('<button>Complete registration</button>')], pathname)).toBe('commit');
        }
    );
    it('never reads a bare Register in a form that asks for a password as a commit', () => {
        const form = document.createElement('form');
        form.innerHTML = '<input type="email"><input type="password"><button>Register now</button>';
        document.body.appendChild(form);
        try {
            expect(classify([form.querySelector('button')], '/checkout')).toBeUndefined();
        } finally {
            form.remove();
        }
    });
    it.each([
        ['a button outside the form that names it', '<form id="acct"><input type="password"></form><button form="acct">Register</button>'],
        ['a password field outside the form that names it', '<form id="acct"><button>Register</button></form><input type="password" form="acct">'],
    ])('never reads a bare Register with %s as a commit', (_name, html) => {
        const root = document.createElement('div');
        root.innerHTML = html;
        document.body.appendChild(root);
        try {
            expect(classify([root.querySelector('button')], '/checkout')).toBeUndefined();
        } finally {
            root.remove();
        }
    });
    it('finds the password field when a field named elements shadows the form property, as browsers do', () => {
        const form = document.createElement('form');
        form.innerHTML = '<input name="elements"><input type="password"><button>Register</button>';
        Object.defineProperty(form, 'elements', { value: form.querySelector('input[name="elements"]') });
        document.body.appendChild(form);
        try {
            expect(classify([form.querySelector('button')], '/checkout')).toBeUndefined();
        } finally {
            form.remove();
        }
    });
    it('still reads Register in a checkout form with no password as a commit', () => {
        const form = document.createElement('form');
        form.innerHTML = '<input type="email"><button>Register</button>';
        document.body.appendChild(form);
        try {
            expect(classify([form.querySelector('button')], '/checkout-external')).toBe('commit');
        } finally {
            form.remove();
        }
    });
    it.each([
        '/checkout/thankyou/1ABC2DE',
        '/checkout/thank-you',
        '/checkouts/abc123/thank_you',
        '/checkout/order_received/1',
        '/checkout/payment_success',
        '/checkout/confirmation/42',
        '/checkout-complete',
        '/checkout/success',
        '/order/received',
    ])('never reads a route-gated label as a commit on the confirmation page %s', pathname => {
        expect(classify([control('<button>Register</button>')], pathname)).toBeUndefined();
        expect(classify([control('<button>Buy now</button>')], pathname)).toBeUndefined();
        expect(classify([control('<button>Purchase</button>')], pathname)).toBeUndefined();
        expect(classify([control('<button>Place order</button>')], pathname)).toBe('commit');
    });
    it.each([
        'apple-pay-button',
        'shop-pay-button',
        'button class="gpay-button"',
        'div id="AmazonPayButton"',
    ])('recognizes %s', tag => {
        const element = control(`<${tag}></${tag.split(' ')[0]}>`);
        expect(classify([element], '/')).toBe('wallet');
    });
    it('does not classify wallet links or banners', () => {
        expect(
            classify(
                [control('<a href="/">PayPal</a>')],
                '/checkout'
            )
        ).toBeUndefined();
        expect(
            classify(
                [control('<div>Apple Pay</div>')],
                '/checkout'
            )
        ).toBeUndefined();
    });
    it.each([
        '<button>' + 'a'.repeat(129) + '</button>',
        '<button><input value="Pay now"></button>',
        '<button><i></i><i></i><i></i><i></i><i></i>Pay now</button>',
    ])('rejects oversized or field-containing controls', html => {
        expect(
            classify([control(html)], '/checkout')
        ).toBeUndefined();
    });
    it.each([
        ['an editable region', '<div role="button" contenteditable>Place order</div>'],
        ['a select', '<select role="button"><option>Place order</option></select>'],
        ['a control under an editable region', '<div contenteditable><span role="button">Place order</span></div>'],
    ])('never reads the text of %s', (_, html) => {
        document.body.innerHTML = html;
        const target = document.querySelector('[role="button"]');
        expect(classify([target], '/checkout')).toBeUndefined();
        document.body.innerHTML = '';
    });
    it.each([
        ['more than four children', '<button aria-label="%s"><i></i><i></i><i></i><i></i><i></i>%s</button>'],
        ['a form field', '<button aria-label="%s"><input value="x">%s</button>'],
        ['an editable region', '<div role="button" contenteditable aria-label="%s">%s</div>'],
    ])('reads only the aria-label of a control with %s', (_, template) => {
        const html = (label: string, text: string) =>
            template.replace('%s', label).replace('%s', text);
        document.body.innerHTML = html('Place order', 'Continue');
        const labelled = document.querySelector('button, [role="button"]')!;
        const read = jest.fn(() => 'Place order');
        Object.defineProperty(labelled, 'textContent', { get: read });
        expect(classify([labelled], '/checkout')).toBe('commit');
        document.body.innerHTML = html('Continue', 'Place order');
        expect(
            classify([document.querySelector('button, [role="button"]')], '/checkout')
        ).toBeUndefined();
        expect(read).not.toHaveBeenCalled();
        document.body.innerHTML = '';
    });
    it.each([
        ['text', ' type="text"'],
        ['password', ' type="password"'],
        ['email', ' type="email"'],
        ['number', ' type="number"'],
        ['untyped', ''],
        ['unknown type', ' type="anything-at-all"'],
    ])(
        'never reads %s input values even with button role',
        (_, typeAttribute) => {
            const input = control(`<input${typeAttribute} role="button">`);
            const read = jest.fn(() => {
                throw new Error('field value read');
            });
            Object.defineProperty(input, 'value', { get: read });
            expect(classify([input], '/checkout')).toBeUndefined();
            expect(read).not.toHaveBeenCalled();
        }
    );
    it.each(['submit', 'button'])('reads %s button labels', type => {
        expect(
            classify(
                [control(`<input type="${type}" value="Pay now">`)],
                '/checkout'
            )
        ).toBe('commit');
    });
    it('reads image alt and prefers aria-label', () => {
        expect(
            classify(
                [control('<input type="image" alt="Pay now">')],
                '/checkout'
            )
        ).toBe('commit');
        expect(
            classify(
                [control('<button aria-label="Pay now">different</button>')],
                '/checkout'
            )
        ).toBe('commit');
    });
    it('falls back to visible text when a sentence-length aria-label does not match', () => {
        expect(
            classify(
                [
                    control(
                        '<a href="#javascript" role="button" aria-label="Submit order when press enter navigate to order confirmation page">Submit order<i></i></a>'
                    ),
                ],
                '/cart/review'
            )
        ).toBe('commit');
    });
    it('lets a confirm label win over an excluded label on the same control', () => {
        expect(classify([control('<button aria-label="Apply promo">Place order</button>')], '/checkout')).toBe('commit');
        expect(classify([control('<button aria-label="Place order">Apply promo</button>')], '/checkout')).toBe('commit');
    });
    it('lets an excluded aria-label or text veto wallet and step labels', () => {
        expect(classify([control('<button aria-label="Apply promo">Checkout</button>')], '/cart')).toBe(undefined);
        expect(classify([control('<button aria-label="Pay later">Klarna</button>')], '/checkout')).toBe(undefined);
        expect(classify([control('<button aria-label="Klarna">Learn more</button>')], '/checkout')).toBe(undefined);
    });
    it('matches an open shadow button and rejects Rokt ancestry', () => {
        const host = document.createElement('div');
        const root = host.attachShadow({ mode: 'open' });
        root.innerHTML = '<button>Place order</button>';
        expect(
            classify(
                [root.firstElementChild, root, host],
                '/checkout'
            )
        ).toBe('commit');
        host.setAttribute('data-core-type', 'plugin');
        expect(
            classify(
                [root.firstElementChild, root, host],
                '/checkout'
            )
        ).toBeUndefined();
        expect(
            classify(
                [
                    control(
                        '<button src="https://example.test/proxy/wsdk/button">Pay now</button>'
                    ),
                ],
                '/checkout'
            )
        ).toBeUndefined();
    });
    it('treats an unparseable src as a partner control, not Rokt', () => {
        expect(
            classify(
                [control('<button src="http://[">Place order</button>')],
                '/checkout'
            )
        ).toBe('commit');
    });
    it('classifies a control in a browser without getRootNode', () => {
        const button = control('<button>Place order</button>');
        Object.defineProperty(button, 'getRootNode', { value: undefined });
        expect(classify([button], '/checkout')).toBe('commit');
    });
    it('bounds traversal to twelve path entries', () => {
        expect(
            classify(
                [
                    ...Array.from({ length: 12 }, () =>
                        document.createElement('span')
                    ),
                    control('<button>Pay now</button>'),
                ],
                '/checkout'
            )
        ).toBeUndefined();
    });
    const HASH = '0123456789abcdef0123456789abcdef';
    it.each([
        ['https://www.paypal.com/smart/buttons?style=x', 'wallet'],
        ['https://www.sandbox.paypal.com/smart/buttons', 'wallet'],
        ['https://www.paypal.com/smart/menu', 'wallet'],
        ['https://pay.google.com/gp/p/ui/payframe', 'wallet'],
        ['https://applepay.cdn-apple.com/jsapi/frame', 'wallet'],
        ['https://payments.amazon.com/checkout', 'wallet'],
        ['https://pay.shopify.com/frame', 'wallet'],
        [`https://js.stripe.com/v3/elements-inner-payment-request-${HASH}.html#k=v`, 'wallet'],
        [`https://js.stripe.com/v3/elements-inner-express-checkout-${HASH}.html#k=v`, 'wallet'],
        [`https://js.stripe.com/v3/elements-inner-card-${HASH}.html#k=v`, 'frame'],
        [`https://js.stripe.com/v3/elements-inner-payment-${HASH}.html#k=v`, 'frame'],
        [`https://js.stripe.com/v3/elements-inner-address-${HASH}.html#k=v`, 'frame'],
        ['https://checkoutshopper-live.adyen.com/checkoutshopper/securedfields/live_KEY/5.0.0/securedFields.html?type=card', 'frame'],
        ['https://checkoutshopper-live.adyen.com/checkoutshopper/other.html', 'frame'],
        ['https://checkoutshopper-live-us.adyen.com/checkoutshopper/securedfields/live_KEY/5.0.0/securedFields.html', 'frame'],
        ['https://assets.braintreegateway.com/web/3.97.2/html/hosted-fields-frame.min.html', 'frame'],
        ['https://flex.cybersource.com/microform/bundle/v2/iframe.html', 'frame'],
        ['https://web.squarecdn.com/v1/square.js/card.html', 'frame'],
        ['https://checkout-web-components.checkout.com/index.html', 'frame'],
        ['https://www.paypal.com/frame', 'frame'],
        ['https://www.paypal.com/smart/card-fields', 'frame'],
        ['https://www.paypal.com/smart/card-field', 'frame'],
        ['https://www.paypal.com/credit-presentment/smart/message', 'frame'],
        ['https://www.paypal.com/credit-presentment/smart/modal', 'frame'],
        ['https://pay.google.com.example.test/frame', undefined],
        ['https://example.test/v3/elements-inner-payment-request-x.html', undefined],
    ])('classifies focus into %s as %s', (src, expected) => {
        Object.defineProperty(document, 'visibilityState', {
            configurable: true,
            value: 'visible',
        });
        const frame = control(`<iframe src="${src}"></iframe>`);
        expect(frameKind(frame)).toBe(expected);
    });
    // PayPal's JS SDK names each frame __zoid__<component>__<payload>__ and
    // loads it by navigating the frame, so the frame has no src of its own.
    const ZOID_PAYLOAD = 'eyJzZW5kZXIiOnsiZG9tYWluIjoiaHR0cHM6Ly9zaG9wLmV4YW1wbGUifX0=';
    const zoidName = (component: string) => `__zoid__${component}__${ZOID_PAYLOAD}__`;
    it.each([
        ['a button frame with no src', zoidName('paypal_buttons'), null, 'wallet'],
        ['a button frame with an about:blank src', zoidName('paypal_buttons'), 'about:blank', 'wallet'],
        ['a button frame with its PayPal src', zoidName('paypal_buttons'), 'https://www.paypal.com/smart/buttons?style.label=paypal', 'wallet'],
        ['a button frame with its sandbox src', zoidName('paypal_buttons'), 'https://www.sandbox.paypal.com/smart/buttons', 'wallet'],
        ['a menu frame with no src', zoidName('paypal_menu'), null, 'wallet'],
        ['a pay later message frame', zoidName('paypal_message'), null, 'frame'],
        ['a pay later message frame with its PayPal src', zoidName('paypal_message'), 'https://www.paypal.com/credit-presentment/smart/message', 'frame'],
        ['a pay later modal frame', zoidName('paypal_credit_modal'), null, 'frame'],
        ['a card field frame', zoidName('paypal_card_number_field'), null, 'frame'],
        ['a card fields frame', zoidName('paypal_card_fields'), 'about:blank', 'frame'],
        ['a checkout overlay frame', zoidName('paypal_checkout'), null, 'frame'],
        ['a button-named frame loading a message', zoidName('paypal_buttons'), 'https://www.paypal.com/credit-presentment/smart/message', 'frame'],
        ['a button-named frame loading another host', zoidName('paypal_buttons'), 'https://example.test/smart/buttons', undefined],
        ['a button-named frame loading over HTTP', zoidName('paypal_buttons'), 'http://www.paypal.com/smart/buttons', undefined],
        ['a prerender placeholder frame', '__zoid_prerender_frame__paypal_buttons_uid_0123456789__', null, undefined],
        ['another zoid component', zoidName('venmo_checkout'), null, undefined],
        ['a frame named like the component without the zoid prefix', 'paypal_buttons', null, undefined],
        ['an unnamed frame with no src', '', null, undefined],
    ])('classifies focus into a PayPal SDK %s', (_, name, src, expected) => {
        Object.defineProperty(document, 'visibilityState', {
            configurable: true,
            value: 'visible',
        });
        const frame = document.createElement('iframe');
        frame.name = name;
        if (src !== null) {
            frame.setAttribute('src', src);
        }
        expect(frameKind(frame)).toBe(expected);
    });
    it('names no payment family for a PayPal SDK frame, which can draw more than one method', () => {
        Object.defineProperty(document, 'visibilityState', {
            configurable: true,
            value: 'visible',
        });
        const frame = document.createElement('iframe');
        frame.name = zoidName('paypal_buttons');
        expect(classifyPaymentFrame(frame, window)).toEqual({ kind: 'wallet' });
        frame.name = zoidName('paypal_card_fields');
        expect(classifyPaymentFrame(frame, window)).toEqual({ kind: 'frame' });
    });
    it('ignores a PayPal SDK button frame while the page is hidden or marked no-track', () => {
        const frame = control(
            `<div data-mp-no-track><iframe name="${zoidName('paypal_buttons')}"></iframe></div>`
        ).querySelector('iframe')!;
        Object.defineProperty(document, 'visibilityState', {
            configurable: true,
            value: 'visible',
        });
        expect(frameKind(frame)).toBeUndefined();
        frame.parentElement!.removeAttribute('data-mp-no-track');
        expect(frameKind(frame)).toBe('wallet');
        Object.defineProperty(document, 'visibilityState', {
            configurable: true,
            value: 'hidden',
        });
        expect(frameKind(frame)).toBeUndefined();
        Object.defineProperty(document, 'visibilityState', {
            configurable: true,
            value: 'visible',
        });
    });
    it.each([
        ['marked itself', '<iframe data-mp-no-track src="https://pay.google.com/frame"></iframe>'],
        ['under a marked ancestor', '<div data-mp-no-track><iframe src="https://pay.google.com/frame"></iframe></div>'],
    ])('ignores a wallet frame %s with data-mp-no-track', (_, html) => {
        Object.defineProperty(document, 'visibilityState', {
            configurable: true,
            value: 'visible',
        });
        const element = control(html);
        const frame = element.querySelector('iframe') || element;
        expect(frameKind(frame)).toBeUndefined();
    });
    it('accepts only visible HTTPS frames on the exact hosts or their own subdomains', () => {
        const frame = control(
            '<iframe src="https://www.paypal.com/frame"></iframe>'
        );
        Object.defineProperty(document, 'visibilityState', {
            configurable: true,
            value: 'visible',
        });
        expect(frameKind(frame)).toBe('frame');
        frame.setAttribute('src', 'https://www.paypal.com/smart/buttons');
        expect(frameKind(frame)).toBe('wallet');
        frame.setAttribute('src', 'https://www.paypal.com.example.test/smart/buttons');
        expect(frameKind(frame)).toBeUndefined();
        frame.setAttribute('src', 'http://www.paypal.com/smart/buttons');
        expect(frameKind(frame)).toBeUndefined();
        frame.setAttribute('src', 'https://evil-adyen.com/checkoutshopper');
        expect(frameKind(frame)).toBeUndefined();
        frame.setAttribute('src', 'https://adyen.com.example.test/checkoutshopper');
        expect(frameKind(frame)).toBeUndefined();
    });
    it.each([
        ['https://pay.google.com/gp/p/ui/payframe', 'wallet', 'google_pay'],
        ['https://applepay.cdn-apple.com/jsapi/frame', 'wallet', 'apple_pay'],
        ['https://payments.amazon.com/checkout', 'wallet', 'amazon_pay'],
        ['https://pay.shopify.com/frame', 'wallet', 'shop_pay'],
        [`https://js.stripe.com/v3/elements-inner-card-${HASH}.html#k=v`, 'frame', 'card'],
        ['https://www.paypal.com/smart/card-fields', 'frame', 'card'],
        // Each draws or holds more than one method, so the frame alone names none.
        ['https://www.paypal.com/smart/buttons?style=x', 'wallet', undefined],
        ['https://www.paypal.com/smart/menu', 'wallet', undefined],
        [`https://js.stripe.com/v3/elements-inner-payment-request-${HASH}.html#k=v`, 'wallet', undefined],
        [`https://js.stripe.com/v3/elements-inner-express-checkout-${HASH}.html#k=v`, 'wallet', undefined],
        [`https://js.stripe.com/v3/elements-inner-payment-${HASH}.html#k=v`, 'frame', undefined],
        [`https://js.stripe.com/v3/elements-inner-address-${HASH}.html#k=v`, 'frame', undefined],
        ['https://www.paypal.com/credit-presentment/smart/message', 'frame', undefined],
        // Card hosts, some of which also serve gift card or bank account fields.
        ['https://assets.braintreegateway.com/web/3.97.2/html/hosted-fields-frame.min.html', 'frame', undefined],
        ['https://checkoutshopper-live.adyen.com/checkoutshopper/securedfields/live_KEY/5.0.0/securedFields.html', 'frame', undefined],
        ['https://flex.cybersource.com/microform/bundle/v2/iframe.html', 'frame', undefined],
        ['https://web.squarecdn.com/v1/square.js/card.html', 'frame', undefined],
        ['https://checkout-web-components.checkout.com/index.html', 'frame', undefined],
    ])('reads focus into %s as a %s naming %s', (src, kind, family) => {
        Object.defineProperty(document, 'visibilityState', {
            configurable: true,
            value: 'visible',
        });
        const frame = control(`<iframe src="${src}"></iframe>`);
        expect(classifyPaymentFrame(frame, window)).toEqual(
            family ? { kind, family } : { kind }
        );
    });
    it('names no payment method for a frame it does not classify', () => {
        Object.defineProperty(document, 'visibilityState', {
            configurable: true,
            value: 'visible',
        });
        const frame = control(
            '<iframe data-mp-no-track src="https://pay.google.com/frame"></iframe>'
        );
        expect(classifyPaymentFrame(frame, window)).toBeUndefined();
        frame.removeAttribute('data-mp-no-track');
        frame.setAttribute('src', 'http://pay.google.com/frame');
        expect(classifyPaymentFrame(frame, window)).toBeUndefined();
    });
});

describe('namesWallet', () => {
    const control = (text: string) => {
        const element = document.createElement('button');
        element.textContent = text;
        return element;
    };
    const loggedClick = (fields: Partial<IButtonClick>): IButtonClick => ({
        labelSource: 'text',
        element: 'button',
        type: 'button',
        ...fields,
    });

    // One sample per wallet family the Rokt kit reads from a click.
    it.each([
        'Apple Pay',
        'Google Pay',
        'GPay',
        'Android Pay',
        'Venmo',
        'PayPal',
        'Amazon Pay',
        'Shop Pay',
        'Klarna',
        'Afterpay',
        'Clearpay',
        'Affirm',
        'Cash App',
        'Sezzle',
        'Samsung Pay',
    ])('reads %s from a confirm label, logged or not', wallet => {
        expect(namesWallet(control(`Place order with ${wallet}`))).toBe(true);
        expect(
            namesWallet(
                control('Place order'),
                loggedClick({ label: `place order with ${wallet.toLowerCase()}` })
            )
        ).toBe(true);
    });

    it.each([
        ['its label', { label: 'pay with paypal' }],
        ['its aria-label', { ariaLabel: 'Pay with PayPal' }],
        ['its id when unnamed', { elementId: 'paypal2' }],
        ['its name when unnamed', { elementName: 'applePayCheckout' }],
        ['its test id when unnamed', { testId: 'venmo-place-order' }],
        ['its id when label came from a heading', { label: 'review order', labelSource: 'heading' as const, elementId: 'paypal2' }],
    ])('reads a wallet from %s on a logged click', (_, fields) => {
        expect(namesWallet(control('Place order'), loggedClick(fields))).toBe(true);
    });

    it.each([
        ['its id', { label: 'place order', elementId: 'paypal2' }],
        ['its name', { label: 'place order', elementName: 'applePayCheckout' }],
        ['its test id', { label: 'place order', testId: 'venmo-place-order' }],
    ])('ignores %s on a named confirm button, matching the Rokt kit', (_, fields) => {
        expect(namesWallet(control('Place order'), loggedClick(fields))).toBe(false);
    });

    it('judges a logged click on its own fields, not the control it came from', () => {
        const element = control('Place order with PayPal');

        expect(namesWallet(element, loggedClick({ label: 'place order' }))).toBe(false);
    });

    it('reads no wallet from a plain confirm label', () => {
        expect(namesWallet(control('Place order'))).toBe(false);
        expect(namesWallet(control('Place order'), loggedClick({ label: 'place order', testId: 'place-order' }))).toBe(false);
    });

    it('reads no wallet from a label naming two wallets or exceeding the word limit', () => {
        expect(namesWallet(control('Pay with PayPal or Venmo'))).toBe(false);
        expect(
            namesWallet(
                control('Place order'),
                loggedClick({ label: 'Pay with PayPal or Venmo' })
            )
        ).toBe(false);
        expect(
            namesWallet(
                control('Click here to place your order now and complete your payment with PayPal')
            )
        ).toBe(false);
    });

    it('reads an unlogged control by the text it renders, as a logged click is read by its label', () => {
        document.body.innerHTML = '<button>Place order<span hidden> with PayPal</span></button>';
        const element = document.querySelector('button')!;

        expect(namesWallet(element)).toBe(false);
        expect(namesWallet(element, describeButtonClick(element, [element]))).toBe(false);
        document.body.innerHTML = '';
    });
});
