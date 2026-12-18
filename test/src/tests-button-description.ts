import { expect } from 'chai';
import {
    describeButtonClick,
    describePaymentChoice,
} from '../../src/buttonTracking/buttonDescription';
import { classifyIntentControl } from '../../src/buttonTracking/checkoutIntent';
import { findControl } from '../../src/buttonTracking/controls';
import { maskLabel } from '../../src/buttonTracking/labelMasking';

// jsdom computes styles only in part, so these run where the browser does.
describe('button description in a browser', () => {
    let root: HTMLDivElement;

    // Browsers without Unicode property escapes send no labels at all.
    const sendsLabels = maskLabel('label') !== undefined;
    const expectedLabel = (label: string) => (sendsLabels ? label : undefined);

    const labelOf = (html: string) => {
        root.innerHTML = html;
        const click = describeButtonClick(root.querySelector('button, input'));
        return click ? click.label : undefined;
    };

    beforeEach(() => {
        root = document.createElement('div');
        document.body.appendChild(root);
    });

    afterEach(() => {
        root.remove();
    });

    describe('option rows beside a picked answer', () => {
        // A card with one shown radio and a row holding a transparent radio:
        // the group name may go out only when the row draws text of its own.
        const groupOf = (row: string, setUp?: (row: Element) => void) => {
            root.innerHTML =
                '<div role="group" aria-label="Jane Doe"><input type="radio" name="to">' +
                '<div role="button" id="mp-test-row"><input type="radio" name="to" style="opacity:0">' +
                row +
                '</div></div>';
            if (setUp) {
                setUp(root.querySelector('#mp-test-row'));
            }
            const choice = root.querySelector('input');
            return describeButtonClick(choice, [choice, root, document.body]).group;
        };

        // Older browsers can't report composed visibility, so no row counts.
        const readsVisibility = typeof Element.prototype.checkVisibility === 'function';

        it('names the group when the row draws text, where the browser reports visibility', () => {
            expect(groupOf('<span>Home</span>')).to.equal(
                readsVisibility ? expectedLabel('jane doe') : undefined
            );
        });

        [
            ['an SVG title', '<svg><title>Home</title></svg>'],
            ['an SVG definition', '<svg><defs style="display:inline"><text>Home</text></defs></svg>'],
            ['canvas fallback', '<canvas>Home</canvas>'],
            ['closed details', '<details><summary></summary>Home</details>'],
        ].forEach(([name, row]) => {
            it(`names no group for a row whose only text is ${name}`, () => {
                expect(groupOf(row)).to.equal(undefined);
            });
        });

        it('names no group for a row whose summary sits in nested closed details', () => {
            expect(
                groupOf('<details><summary></summary><details><summary>Home</summary></details></details>')
            ).to.equal(undefined);
        });

        it('names no group for a row whose text a closed shadow root shows only through a transparent wrapper', function(this: Mocha.Context) {
            if (typeof root.attachShadow !== 'function') {
                this.skip();
            }
            const group = groupOf('<span>Home</span>', row => {
                row.querySelector('input').setAttribute('slot', 'r');
                row.attachShadow({ mode: 'closed' }).innerHTML =
                    '<slot name="r"></slot><div style="opacity:0"><slot></slot></div>';
            });
            expect(group).to.equal(undefined);
        });

        it('names no group for a row whose text a closed shadow root leaves unslotted', function(this: Mocha.Context) {
            if (typeof root.attachShadow !== 'function') {
                this.skip();
            }
            const group = groupOf('Home', row => {
                row.querySelector('input').setAttribute('slot', 'r');
                row.attachShadow({ mode: 'closed' }).innerHTML = '<slot name="r"></slot>';
            });
            expect(group).to.equal(undefined);
        });
    });

    it('reads screen-reader-only text', () => {
        expect(
            labelOf(
                '<button><span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)">Close</span></button>'
            )
        ).to.equal(expectedLabel('close'));
    });

    it('reads an SVG title', () => {
        expect(labelOf('<button><svg><title>Remove item</title></svg></button>')).to.equal(
            expectedLabel('remove item')
        );
    });

    it('leaves out text a stylesheet hides', () => {
        expect(
            labelOf(
                '<style>.mp-test-secret { display: none } .mp-test-ghost { visibility: hidden }</style>' +
                    '<button>Save <span class="mp-test-secret">Jane</span> <span class="mp-test-ghost">Doe</span></button>'
            )
        ).to.equal(expectedLabel('save'));
    });

    it('leaves out an aria-labelledby reference inside a container a stylesheet hides', () => {
        expect(
            labelOf(
                '<style>.mp-test-secret { display: none }</style>' +
                    '<button aria-labelledby="mp-test-ref">Save</button>' +
                    '<div class="mp-test-secret"><span id="mp-test-ref">Jane Doe</span></div>'
            )
        ).to.equal(expectedLabel('save'));
    });

    it('leaves out SVG text a stylesheet hides', () => {
        expect(
            labelOf(
                '<style>.mp-test-secret { display: none } .mp-test-ghost { visibility: hidden }</style>' +
                    '<button>Save <svg class="mp-test-secret"><text>Jane</text></svg>' +
                    '<svg><text class="mp-test-ghost">Doe</text></svg></button>'
            )
        ).to.equal(expectedLabel('save'));
    });

    it('never names a button from an image a stylesheet hides', () => {
        expect(
            labelOf(
                '<style>.mp-test-secret { display: none }</style>' +
                    '<button><img class="mp-test-secret" alt="Jane Doe"></button>'
            )
        ).to.equal(undefined);
    });

    it('reads text that sets visibility back to visible inside a container a stylesheet hides', () => {
        expect(
            labelOf(
                '<style>.mp-test-ghost { visibility: hidden } .mp-test-ghost b { visibility: visible }</style>' +
                    '<button class="mp-test-ghost">Jane Doe <b>Place order</b></button>'
            )
        ).to.equal(expectedLabel('place order'));
    });

    it('leaves out text a shadow host shows through a slot its stylesheet hides, and reads a shown one', function(this: Mocha.Context) {
        if (typeof root.attachShadow !== 'function') {
            this.skip();
        }

        const labelThroughSlot = (shadow: string) => {
            root.innerHTML = '<button>Save <span id="mp-test-host"><span slot="name">Draft</span></span></button>';
            root.querySelector('#mp-test-host').attachShadow({ mode: 'open' }).innerHTML = shadow;
            return describeButtonClick(root.querySelector('button')).label;
        };

        expect(labelThroughSlot('<style>slot { display: none }</style><slot name="name"></slot>')).to.equal(
            expectedLabel('save')
        );
        expect(labelThroughSlot('<slot name="name"></slot>')).to.equal(expectedLabel('save draft'));
    });

    describe('with shadow DOM', () => {
        beforeEach(function(this: Mocha.Context) {
            if (typeof root.attachShadow !== 'function') {
                this.skip();
            }
        });

        const labelWithShadow = (html: string, shadow: string) => {
            root.innerHTML = html;
            root.querySelector('#mp-test-host').attachShadow({ mode: 'open' }).innerHTML = shadow;
            const button = root.querySelector('#mp-test-host').shadowRoot.querySelector('button') || root.querySelector('button');
            return describeButtonClick(button).label;
        };

        it('leaves out text whose slot is the fallback of a slot that shows assigned nodes instead', () => {
            expect(
                labelWithShadow(
                    '<button>Save <span id="mp-test-host"><span slot="name">Jane Doe</span><span slot="outer">Draft</span></span></button>',
                    '<slot name="outer"><slot name="name"></slot></slot>'
                )
            ).to.equal(expectedLabel('save draft'));
        });

        it('never names a button from an aria-labelledby reference that no slot shows', () => {
            expect(
                labelWithShadow(
                    '<button aria-labelledby="mp-test-ref">Save</button><span id="mp-test-host"><span id="mp-test-ref" slot="name">Jane Doe</span></span>',
                    '<slot></slot>'
                )
            ).to.equal(expectedLabel('save'));
        });

        it('never names a button from an image that no slot shows', () => {
            expect(
                labelWithShadow(
                    '<button><span id="mp-test-host"><img alt="Jane Doe" slot="name"></span></button>',
                    '<slot></slot>'
                )
            ).to.equal(undefined);
        });

        it('reads what is assigned to a slot in a button inside a shadow root, never the fallback', () => {
            expect(
                labelWithShadow('<div id="mp-test-host">Place order</div>', '<button><slot>Jane Doe</slot></button>')
            ).to.equal(expectedLabel('place order'));
            expect(labelWithShadow('<div id="mp-test-host"></div>', '<button><slot>Checkout</slot></button>')).to.equal(
                expectedLabel('checkout')
            );
        });

        it('sends no text from a row around a slotted radio or a checkbox in a shadow root, as the click reaches it', () => {
            const describeRealClick = (target: Element) => {
                let path: EventTarget[] = [];
                const record = (event: Event) => {
                    path = event.composedPath();
                };
                document.addEventListener('click', record, true);
                // A shopper's click is always composed; click() was not before Safari 12.
                target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true }));
                document.removeEventListener('click', record, true);
                return describeButtonClick(findControl(path), path);
            };

            root.innerHTML = '<div id="mp-test-host"><input type="radio" name="mp-test-address"></div>';
            root.querySelector('#mp-test-host').attachShadow({ mode: 'open' }).innerHTML =
                '<div role="button" aria-label="Ship to Jane Doe"><slot></slot></div>';
            const slotted = describeRealClick(root.querySelector('input'));

            root.innerHTML = '<div role="button" aria-label="I have a disability"><span id="mp-test-host"></span></div>';
            const shadow = root.querySelector('#mp-test-host').attachShadow({ mode: 'open' });
            shadow.innerHTML = '<input type="checkbox">';
            const inShadow = describeRealClick(shadow.querySelector('input'));

            [slotted, inShadow].forEach(click => {
                expect(click.element).to.equal('role');
                expect(click.label).to.equal(undefined);
                expect(click.ariaLabel).to.equal(undefined);
            });
        });
    });

    it('sends no label with a checkbox', () => {
        expect(labelOf('<label><input type="checkbox"> I have a disability</label>')).to.equal(undefined);
    });

    it('sends no text or option id with a label acting as a button for a radio, or a row around one, only its question', () => {
        root.innerHTML =
            '<input type="radio" id="mp-test-yes" name="mp-test-question">' +
            '<label role="button" id="mp-test-label" for="mp-test-yes" aria-label="Jane Doe">I have a disability</label>' +
            '<div role="button" id="mp-test-row" name="mp-test-yes" aria-label="Ship to Jane Doe"><input type="radio" name="mp-test-question"></div>';

        ['#mp-test-label', '#mp-test-row'].forEach(selector => {
            const click = describeButtonClick(root.querySelector(selector));
            expect(click.label).to.equal(undefined);
            expect(click.ariaLabel).to.equal(undefined);
            expect(click.elementId).to.equal(undefined);
            expect(click.elementName).to.equal('mp-test-question');
        });
    });

    it('names a payment radio from what its label shows, for the Rokt kit alone', () => {
        root.innerHTML =
            '<label><input type="radio" name="payment_method" id="mp-test-paypal"> Pay with ' +
            '<span style="display:none">Jane Doe</span>PayPal <img src="data:," alt="PayPal"></label>';
        const radio = root.querySelector('input');

        const choice = describePaymentChoice(radio, [radio, radio.parentElement, root, document.body]);

        expect(choice.names).to.deep.equal(
            sendsLabels ? ['pay with paypal', 'paypal', 'mp-test-paypal'] : ['mp-test-paypal']
        );
        expect(describeButtonClick(radio).label).to.equal(undefined);
    });

    describe('checkout intent rendered text', () => {
        const supportsContentVisibility =
            typeof CSS !== 'undefined' &&
            typeof CSS.supports === 'function' &&
            CSS.supports('content-visibility', 'hidden');

        const intentOf = (html: string) => {
            root.innerHTML = html;
            return classifyIntentControl(root.querySelector('button'), '/checkout');
        };

        it('keeps inline hidden="until-found" text that the browser still paints', () => {
            expect(
                intentOf(
                    '<button>Pay <span hidden="until-found" style="display:inline">with PayPal</span></button>'
                )
            ).to.equal('wallet');
        });

        it('skips block hidden="until-found" text that content-visibility hides', () => {
            expect(
                intentOf(
                    '<button>Pay <span hidden="until-found" style="display:block">with PayPal</span></button>'
                )
            ).to.equal('commit');
        });

        it('does not recombine all-hidden text with a display:none sibling into a confirm click', () => {
            expect(
                intentOf(
                    '<button><span style="display:block;content-visibility:hidden">Place</span>' +
                        '<span style="display:none"> order</span></button>'
                )
            ).to.equal(undefined);
            if (supportsContentVisibility) {
                expect(
                    intentOf(
                        '<button><span style="display:block;content-visibility:hidden">Place order</span></button>'
                    )
                ).to.equal(undefined);
            }
        });
    });
});
