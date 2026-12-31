import { isFunction, queryStringParser } from '../utils';
import {
    attr,
    CONTROL_SELECTOR,
    hasComposedAncestor,
    isNoTrack,
    isUnsafeTextSource,
    isWalletElement,
    nameWords,
    rootNode,
    someComposedAncestor,
} from './controls';
import { maskLabel, maskNumbers, MAX_RAW_LABEL_LENGTH } from './labelMasking';
import {
    decodeFully,
    hidesSegmentAfter,
    LEFTOVER_ESCAPE,
    maskTokenSegment,
    routeSegments,
} from '../pathMasking';

// Describes a clicked button for auto button tracking: its masked name, icon,
// hand-written identifiers and kind. Never reads form field values.
export type ButtonElementKind = 'button' | 'input' | 'role' | 'wallet' | 'link';

// A same_page link acts as a button. The others leave the page: to another page
// of the site, another site or a file.
export type LinkType = 'same_page' | 'internal' | 'outbound' | 'download';

const DOWNLOAD_EXTENSIONS = /\.(pdf|zip|csv|txt|ics|docx?|xlsx?|pptx?|dmg|exe|apk|mp3|mp4)$/i;

export type ButtonLabelSource =
    | 'labelledby'
    | 'aria'
    | 'text'
    | 'alt'
    | 'title'
    | 'value'
    | 'heading'
    | 'none';

export interface IButtonClick {
    label?: string;
    labelSource: ButtonLabelSource;
    ariaLabel?: string;
    icon?: string;
    elementId?: string;
    elementName?: string;
    testId?: string;
    controls?: string;
    form?: string;
    group?: string;
    element: ButtonElementKind;
    type: string;
    linkType?: LinkType;
    linkDomain?: string;
    linkPath?: string;
    fileExtension?: string;
    productId?: string;
    checked?: boolean;
}

// A link run by script reads as a link, as an anchor does, so whoever reads
// the click treats it the same.
const LINK_CONTROL =
    'a[href]:not([role="button"]), [role~="link"]:not([role~="button"])';

function elementKind(control: Element): ButtonElementKind {
    if (isWalletElement(control)) {
        return 'wallet';
    }
    const tag = control.tagName.toLowerCase();
    if (tag === 'button' || tag === 'input') {
        return tag;
    }
    return control.matches(LINK_CONTROL) ? 'link' : 'role';
}

// aria-hidden and inert text is still drawn on screen, and page CSS can show a
// [hidden] element: a label leaves them out, naming the button as a screen
// reader would, but a reader of what the shopper sees goes by computed display
// and content-visibility (which also hides hidden="until-found").
// Both are written out in full: Terser keeps a join of the two at runtime,
// which costs extra bytes in the module.
/** @internal */
export const NOT_DRAWN = 'script, style, template';
const NOT_RENDERED =
    'script, style, template, [hidden], [aria-hidden="true"], [inert]';

// The most nodes read for one label source, and images looked at for one
// button. Each costs a style lookup in the click handler.
const MAX_READS = 64;

function assignedNodes(element: Element): Node[] {
    const slot = element as HTMLSlotElement;
    return isFunction(slot.assignedNodes) ? slot.assignedNodes() : [];
}

// Left out of what is drawn by its parent: a light child of an open shadow host
// that no slot takes, or a slot's own child while nodes are assigned to the
// slot. A closed shadow root can't be seen, so its host's children count.
function isUnslotted(node: Element | Text): boolean {
    const parent = node.parentElement;
    if (!parent) {
        return false;
    }
    return parent.shadowRoot
        ? !node.assignedSlot
        : assignedNodes(parent).length > 0;
}

// Hides the element and all it holds, whatever their own style says.
// Screen-reader-only text is clipped rather than hidden, so it is not. An SVG
// title is never drawn but names its icon, so it is not either.
function hidesSubtree(element: Element, hides?: string): boolean {
    if (element.matches(hides || NOT_RENDERED) || isUnslotted(element)) {
        return true;
    }
    if (element instanceof SVGTitleElement) {
        return false;
    }
    const style = window.getComputedStyle(element);
    const contentVisibility = style.getPropertyValue('content-visibility');
    return (
        style.display === 'none' ||
        (!/^(?:$|contents|inline$|ruby|table-(?!caption))/.test(
            style.display
        ) &&
            (contentVisibility === 'hidden' ||
                (!contentVisibility &&
                    (attr(element, 'hidden') || '').toLowerCase() ===
                        'until-found')))
    );
}

// Visibility is inherited and a child can set it back to visible, so only the
// element's own counts.
function isVisible(element: Element): boolean {
    const visibility = window.getComputedStyle(element).visibility;
    return visibility !== 'hidden' && visibility !== 'collapse';
}

function isShown(element: Element, until?: Element, hides?: string): boolean {
    return !someComposedAncestor(
        element,
        ancestor => hidesSubtree(ancestor, hides),
        until
    );
}

function isElementVisible(element: Element, until?: Element): boolean {
    return isShown(element, until) && isVisible(element);
}

function inputLabels(element: Element): HTMLLabelElement[] {
    return element instanceof HTMLInputElement && element.labels
        ? Array.from(element.labels)
        : [];
}

// A shadow host shows a light child only through a slot, and only while
// nothing from that slot up to the host hides it under the active hide rule.
function isShownThroughSlot(
    node: Element | Text,
    host: Element,
    hides?: string
): boolean {
    const slot = node.assignedSlot;
    return !!slot && isShown(slot, host, hides);
}

// Whitespace hides nothing, so a node holding only whitespace is taken as it
// is, without a style lookup: an icon's paths cost nothing. A slot's text can
// sit in the nodes assigned to it, so a slot is never blank.
function isBlank(node: Element | Text): boolean {
    return (
        !/\S/.test(node.textContent || '') &&
        !(
            node instanceof Element &&
            (node.matches('slot') || !!node.querySelector('slot'))
        )
    );
}

// The text a sighted user or a screen reader gets from an element, whitespace
// collapsed. Undefined when that runs past what maskLabel keeps, takes more
// than MAX_READS nodes to read, or takes in a form field through a slot, so a
// label is never cut short at a node boundary.
/** @internal */
export function renderedText(
    root: Element,
    hides?: string,
    skip?: (element: Element) => boolean
): string | undefined {
    let text = '';
    let reads = 0;
    const append = (value: string) => {
        text = (text + value).replace(/\s+/g, ' ');
    };
    const read = (element: Element): boolean => {
        if (hidesSubtree(element, hides) || (skip && skip(element))) {
            return true;
        }
        const assigned = assignedNodes(element);
        const nodes = assigned.length ? assigned : element.childNodes;
        for (let i = 0; i < nodes.length; i++) {
            const node = nodes[i] as Element | Text;
            const isText = node.nodeType === Node.TEXT_NODE;
            if (!isText && !(node instanceof Element)) {
                continue;
            }
            if (isBlank(node)) {
                append(node.textContent);
                continue;
            }
            if (++reads > MAX_READS) {
                return false;
            }
            if (element.shadowRoot && !isShownThroughSlot(node, element, hides)) {
                continue;
            }
            if (isText) {
                if (isVisible(node.assignedSlot || element)) {
                    append(node.nodeValue);
                }
            } else if (
                // Assigned nodes sit outside the label source, where its own
                // form field check never looked.
                (assigned.length && isUnsafeTextSource(node as Element)) ||
                !read(node as Element)
            ) {
                return false;
            }
            if (text.trim().length > MAX_RAW_LABEL_LENGTH) {
                return false;
            }
        }
        return true;
    };
    const result = read(root) ? text.trim() : undefined;
    return result === '' &&
        hides &&
        (window.getComputedStyle(root).display === 'none' || !isVisible(root))
        ? undefined
        : result;
}

// '' when the element can't name the button, undefined when its text can't be
// read in full.
function textOf(element: Element | null): string | undefined {
    return element && !isUnsafeTextSource(element) && isShown(element)
        ? renderedText(element)
        : '';
}

// The control itself is already known to be shown. An inline icon names
// itself with aria-label rather than alt.
function shownImageAlt(control: Element): string | undefined {
    const images = control.querySelectorAll(
        'img[alt], svg[aria-label], [role="img"][aria-label]'
    );
    for (let i = 0; i < images.length && i < MAX_READS; i++) {
        const alt = nonBlank(
            attr(images[i], 'alt') || attr(images[i], 'aria-label')
        );
        if (alt && isElementVisible(images[i], control)) {
            return alt;
        }
    }
    return undefined;
}

function nonBlank(value: string | null): string | undefined {
    return value && value.trim() ? value : undefined;
}

// The button's name as a screen reader would read it, simplified: the first of
// aria-labelledby, aria-label, own text (or an inner image's alt), title, and
// for inputs their value. The text sources are skipped for controls that hold
// form fields or more than four children, so a typed value is never read.
function accessibleName(
    control: Element
): { raw?: string; source: ButtonLabelSource } {
    const labelledBy = attr(control, 'aria-labelledby');
    if (labelledBy) {
        const root = rootNode(control);
        const parts = labelledBy
            .split(/\s+/)
            .map(id =>
                textOf(root.getElementById ? root.getElementById(id) : null)
            );
        if (parts.indexOf(undefined) !== -1) {
            return { source: 'none' };
        }
        const text = parts.filter(part => !!part).join(' ');
        if (text) {
            return { raw: text, source: 'labelledby' };
        }
    }
    const aria = nonBlank(attr(control, 'aria-label'));
    if (aria) {
        return { raw: aria, source: 'aria' };
    }
    const readable =
        control.children.length <= 4 && !isUnsafeTextSource(control);
    if (control instanceof HTMLInputElement) {
        // The browser's normalised type: an unknown value reads as 'text'.
        const type = control.type;
        if (type === 'image') {
            const alt = nonBlank(attr(control, 'alt'));
            if (alt) {
                return { raw: alt, source: 'alt' };
            }
        } else if (type === 'submit' || type === 'button' || type === 'reset') {
            const value = nonBlank(control.value);
            if (value) {
                return { raw: value, source: 'value' };
            }
            if (type !== 'button') {
                // What the browser shows on an input without a value.
                return { raw: type, source: 'value' };
            }
        }
    } else if (readable && isShown(control)) {
        const text = renderedText(control);
        if (text === undefined) {
            return headingName(control) || { source: 'none' };
        }
        if (text) {
            return { raw: text, source: 'text' };
        }
        const alt = shownImageAlt(control);
        if (alt) {
            return { raw: alt, source: 'alt' };
        }
    }
    if (!(control instanceof HTMLInputElement) && isShown(control)) {
        const heading = headingName(control);
        if (heading) {
            return heading;
        }
    }
    const title = nonBlank(attr(control, 'title'));
    if (title) {
        return { raw: title, source: 'title' };
    }
    return { source: 'none' };
}

// A card whose text runs too long to keep, or has too many parts to read, is
// named by its first heading, as a product or menu card usually is. Not a card
// holding a form field, nor one that takes in slotted content or holds a
// shadow root, whose fields the form field check can't see.
function headingName(
    control: Element
): { raw: string; source: ButtonLabelSource } | undefined {
    if (
        isUnsafeTextSource(control) ||
        control.shadowRoot ||
        control.querySelector('slot') ||
        // A custom element can hide fields in a closed shadow root, which
        // nothing outside it can see.
        control.tagName.indexOf('-') !== -1 ||
        Array.from(control.querySelectorAll('*')).some(
            element =>
                !!element.shadowRoot || element.tagName.indexOf('-') !== -1
        )
    ) {
        return undefined;
    }
    const text = textOf(
        control.querySelector('h1, h2, h3, h4, h5, h6, [role="heading"]')
    );
    return text ? { raw: text, source: 'heading' } : undefined;
}

const ICON_CLASS = /^(?:fa|fas|far|fal|icon|bi|glyphicon|ti|mdi|ri|la|lucide|ion|feather|ph)-([a-z][a-z-]{1,31})$/;
// Size, style and animation classes that share the icon prefixes.
const ICON_MODIFIER = /^(?:solid|regular|light|thin|duotone|brands|sharp|fw|lg|xs|sm|xl|spin|pulse|border|inverse|stack|flip(?:-[a-z]+)?|rotate(?:-[a-z]+)?|pull-[a-z]+)$/;

function iconToken(candidate: string | null): string | undefined {
    if (!candidate) {
        return undefined;
    }
    const token = candidate.toLowerCase().replace(/^icon-/, '');
    return /^[a-z][a-z-]{1,31}$/.test(token) ? token : undefined;
}

// An icon name from an SVG sprite reference or an icon-font class, for buttons
// whose only content is an icon. Letters and hyphens only.
function iconHint(control: Element): string | undefined {
    const allowed = (element: Element) => !isNoTrack(element);
    const use = Array.from(control.querySelectorAll('use')).filter(allowed)[0];
    if (use) {
        const href = attr(use, 'href') || attr(use, 'xlink:href') || '';
        const hash = href.indexOf('#');
        const sprite = iconToken(hash === -1 ? null : href.slice(hash + 1));
        if (sprite) {
            return sprite;
        }
    }
    const candidates = [control]
        .concat(Array.from(control.querySelectorAll('i, span, svg')))
        .filter(allowed)
        .slice(0, 5);
    for (let i = 0; i < candidates.length; i++) {
        const classes = (attr(candidates[i], 'class') || '').split(/\s+/);
        for (let j = 0; j < classes.length; j++) {
            const match = ICON_CLASS.exec(classes[j].toLowerCase());
            if (match && !ICON_MODIFIER.test(match[1])) {
                return match[1];
            }
        }
    }
    return undefined;
}

// Words of letters, each optionally ending in up to three digits, joined by
// hyphens or underscores: `add-to-cart`, `btnCheckout`, `step_2`. Generated ids
// (`ember1234`, `a8f3e2c1`, `radix-:r1:`) and long numbers don't match.
const HAND_WRITTEN_ID = /^[A-Za-z]+[0-9]{0,3}(?:[-_](?:[A-Za-z]+[0-9]{0,3}|[0-9]{1,3}))*$/;

// A developer-written identifier, or nothing.
function stableIdentifier(value: string | null): string | undefined {
    if (!value) {
        return undefined;
    }
    const id = value.trim();
    // At most three digits in all, so numbers split into groups don't pass.
    const digits = id.replace(/[^0-9]/g, '').length;
    return id.length <= 64 && digits <= 3 && HAND_WRITTEN_ID.test(id)
        ? id
        : undefined;
}

// An id React's useId generates, in any of the forms React has used: `:r1:`,
// guillemet `r1` and `_r_1_`. On the client it is r and a short base-32 counter
// (all-letter colon counters only at a boundary, so colon-namespaced words like
// `orderForm:radio:0` or `orderForm:red:0` never match); on the server, R and
// a base-32 tree id, where a component's later ids add an H and a counter.
const REACT_ID = /:(?:r(?=[0-9a-v]{0,3}[0-9])[0-9a-v]{1,4}|R[0-9a-v]+(?:H[0-9a-v]+)?):|\u00ab(?:r[0-9a-v]{1,4}|R[0-9a-v]+(?:H[0-9a-v]+)?)\u00bb|_(?:r_[0-9a-v]{1,4}|R_[0-9a-v]+(?:H[0-9a-v]+)?)_/g;
const REACT_ALPHA_ID = /(^|[-_]):r[a-v]{1,4}:(?=$|[-_])/g;

// What a UI library puts before the React id or numeric counter it names an
// unnamed group with (`radix-:r1:`, `react-aria-:R1:`, `mui-7`). Left on its
// own once that id is removed, it names the library, not the question.
const LIBRARY_ID_PREFIX = /^(?:radix|react-aria|headlessui(?:-[a-z]+)*|mui|chakra|reach|ark|mantine|base-ui)$/i;
const LIBRARY_COUNTER_PREFIX = /^(?:radix|react-aria|headlessui|mui|chakra|mantine|base-ui)$/i;

// A picker's input name, which names its question. Sites often end it with the
// id of the product it belongs to (`color-swatches-48213907`), or build it
// with a React id (`variant_group__R_1mn59b_`); without either it still names
// the question.
function questionName(value: string | null): string | undefined {
    if (!value) {
        return undefined;
    }
    const trimmed = value.trim();
    const withoutReactId = trimmed
        .replace(REACT_ID, '-')
        .replace(REACT_ALPHA_ID, '$1-');
    const strippedReactId = withoutReactId !== trimmed;
    const cleaned = strippedReactId
        ? withoutReactId
              .replace(/([-_])[-_]+/g, '$1')
              .replace(/^[-_]+|[-_]+$/g, '')
        : trimmed;
    const withoutProductId = cleaned.replace(/[-_]+[0-9]{4,}$/, '');
    const withoutCounter = withoutProductId.replace(/[-_]+[0-9]+$/, '');
    const name = stableIdentifier(withoutProductId);
    return !name ||
        (strippedReactId && LIBRARY_ID_PREFIX.test(name)) ||
        (withoutProductId !== cleaned && LIBRARY_COUNTER_PREFIX.test(name)) ||
        (withoutCounter !== withoutProductId &&
            LIBRARY_COUNTER_PREFIX.test(withoutCounter))
        ? undefined
        : name;
}

export const TEST_ID_ATTRIBUTES = [
    'data-testid',
    'data-test-id',
    'data-test',
    'data-qa',
    'data-cy',
];

// The first of these attributes that holds a developer-written identifier.
function firstIdentifier(
    control: Element,
    attributes: string[]
): string | undefined {
    for (let i = 0; i < attributes.length; i++) {
        const id = stableIdentifier(attr(control, attributes[i]));
        if (id) {
            return id;
        }
    }
    return undefined;
}

// What the button opens or acts on: a menu, drawer or dialog. aria-controls can
// list several ids, so only the first is used.
function controlsIdentifier(control: Element): string | undefined {
    const ariaControls = attr(control, 'aria-controls');
    return (
        stableIdentifier(
            ariaControls ? ariaControls.trim().split(/\s+/)[0] : null
        ) || firstIdentifier(control, ['popovertarget', 'commandfor'])
    );
}

// The id of the form a button or input actually submits, which the browser
// resolves from its form attribute or its owning form. A role control, such as
// a styled radio box, belongs to the form around it unless it sits inside
// banner or contentinfo chrome within that form, read without following a form
// attribute or leaving its shadow root; a link, anchor or role, to none.
// getAttribute, because a field named "id" shadows form.id.
const PAGE_CHROME_LANDMARK = '[role~="banner"], [role~="contentinfo"]';
const LANDMARK_SECTION =
    'article, aside, main, nav, section, [role~="article"], [role~="complementary"], [role~="main"], [role~="navigation"], [role~="region"]';

function isPageChromeInForm(control: Element, form: Element): boolean {
    const explicit = control.closest(PAGE_CHROME_LANDMARK);
    if (explicit && Node.prototype.contains.call(form, explicit)) {
        return true;
    }
    const landmark = control.closest('header, footer');
    return (
        !!landmark &&
        Node.prototype.contains.call(form, landmark) &&
        !nonBlank(landmark.getAttribute('role')) &&
        !landmark.closest(LANDMARK_SECTION)
    );
}

function formIdentifier(control: Element): string | undefined {
    const isNative =
        control instanceof HTMLButtonElement ||
        control instanceof HTMLInputElement;
    const form = isNative
        ? control.form
        : control.matches(LINK_CONTROL)
        ? null
        : control.closest('form');
    if (!form) {
        return undefined;
    }
    if (!isNative && isPageChromeInForm(control, form)) {
        return undefined;
    }
    return stableIdentifier(attr(form, 'id'));
}

// The browser's normalised type: a button defaults to 'submit' and an unknown
// input type reads as 'text'. A native button or input reports its own type, a
// wallet-named one included. A role control that isn't a button reads as its
// role: 'radio', 'option', 'tab', 'link' and so on. Any other control, such as
// a role button or a vendor's wallet element, reads as 'button'.
const CONTROL_ROLES = [
    'radio',
    'menuitemradio',
    'checkbox',
    'menuitemcheckbox',
    'switch',
    'option',
    'tab',
    'link',
];

function controlType(control: Element): string {
    const tag = control.tagName.toLowerCase();
    if (tag === 'button' || tag === 'input') {
        return (control as HTMLButtonElement | HTMLInputElement).type;
    }
    if (control.matches('[role~="button"]')) {
        return 'button';
    }
    const roles = (attr(control, 'role') || '').trim().split(/\s+/);
    for (let i = 0; i < roles.length; i++) {
        if (CONTROL_ROLES.indexOf(roles[i]) !== -1) {
            return roles[i];
        }
    }
    return 'button';
}

interface ILinkDetails {
    type: LinkType;
    domain?: string;
    path?: string;
    fileExtension?: string;
    productId?: string;
}

// A catalog key: 1-64 of `[A-Za-z0-9_.:-]`, never a card-length run of digits, separators or not.
const PRODUCT_ID = /^[A-Za-z0-9_.:-]{1,64}$/;
const CARD_LIKE = /^[0-9]{13,}$/;
const ID_SEPARATORS = /[_.:-]/g;

function catalogKey(value: string | null | undefined): string | undefined {
    const id = value ? value.trim() : '';
    return PRODUCT_ID.test(id) && !CARD_LIKE.test(id.replace(ID_SEPARATORS, ''))
        ? id
        : undefined;
}

// Product attributes on a control or its container; never a bare data-id or data-pid, which can hold user ids.
const PRODUCT_ID_ATTRIBUTES = [
    'data-product-id',
    'data-productid',
    'data-sku',
    'data-product-sku',
];

// The product params page views keep, read from a clicked link; never `cid`, a customer id on many sites.
const PRODUCT_ID_QUERY_PARAMS = ['pid', 'productId', 'sku', 'skuId', 'variant'];

// Ancestors above the control searched for a product container.
const MAX_PRODUCT_ANCESTORS = 8;

// The catalog key on the nearest element with a product attribute; none further up is read.
function productIdAttribute(control: Element): string | undefined {
    let container: Element | undefined;
    let depth = 0;
    someComposedAncestor(control, node => {
        if (PRODUCT_ID_ATTRIBUTES.some(name => node.hasAttribute(name))) {
            container = node;
            return true;
        }
        depth++;
        return depth > MAX_PRODUCT_ANCESTORS;
    });
    return container ? productIdOn(container) : undefined;
}

function productIdOn(element: Element): string | undefined {
    for (let i = 0; i < PRODUCT_ID_ATTRIBUTES.length; i++) {
        const id = catalogKey(attr(element, PRODUCT_ID_ATTRIBUTES[i]));
        if (id) {
            return id;
        }
    }
    return undefined;
}

// The first catalog key among a link's product query params.
function linkProductId(link: HTMLAnchorElement): string | undefined {
    const found = queryStringParser(link.href, PRODUCT_ID_QUERY_PARAMS);
    for (let i = 0; i < PRODUCT_ID_QUERY_PARAMS.length; i++) {
        const id = catalogKey(found[PRODUCT_ID_QUERY_PARAMS[i]]);
        if (id) {
            return id;
        }
    }
    return undefined;
}

// The first visible segment that names the last as a product id, when only
// words without numbers or hidden parts sit between them.
const PRODUCT_WORD = /^(?:p|product|products|dp|pd|item)$/i;
const LINK_PATH_PRODUCT_ID = /^[0-9]+(?:_[0-9]+)*$/;

// The page a link to another page of the site opens: its decoded path alone,
// since an id in a path can point at one shopper. A segment holding a token,
// or following a route word that names a person or carries a code, goes as
// `*`, and numbers in any script are masked as in labels. Dropped when it
// holds an @, `;` or `=` (session ids and matrix parameters), is too long to
// be a route, or the browser can't mask every script's digits.
function linkPath(link: HTMLAnchorElement): string | undefined {
    // Each segment decodes on its own, so a literal `%` in one never stops the
    // next from decoding.
    const decoded = link.pathname.split('/').map(decodeFully);
    if (decoded.some(segment => segment === undefined)) {
        return undefined;
    }
    const path = decoded.join('/');
    if (
        path.length > MAX_RAW_LABEL_LENGTH ||
        /[@;=]/.test(path) ||
        LEFTOVER_ESCAPE.test(path)
    ) {
        return undefined;
    }
    const segments = path.split('/');
    const routes = routeSegments(segments);
    const masked = segments.map((segment, i) => {
        if (i > 0 && segment && hidesSegmentAfter(routes[i], segment)) {
            return '*';
        }
        const tokens = maskTokenSegment(
            segment,
            segment,
            i > 0 ? routes[i] : undefined
        );
        return tokens === undefined ? segment : tokens;
    });
    const shown = maskNumbers(masked.join('/'));
    if (shown === undefined) {
        return undefined;
    }
    const shownSegments = shown.split('/');
    const last = shownSegments.length - 1;
    let word = 1;
    while (word < last && !PRODUCT_WORD.test(shownSegments[word])) {
        word++;
    }
    const keepsId =
        word < last &&
        LINK_PATH_PRODUCT_ID.test(masked[last]) &&
        shownSegments
            .slice(word + 1, last)
            .every(segment => !/[#*]/.test(segment));
    return keepsId
        ? shownSegments.slice(0, last).concat(masked[last]).join('/')
        : shown;
}

// Reads the link's own resolved URL parts, never its full href: only the hostname of
// a link that leaves the site, the path and product query param of one to another
// page of the site and the extension of a file it downloads travel. mailto:, tel:
// and other schemes give undefined.
function describeLink(link: Element): ILinkDetails | undefined {
    const href = (attr(link, 'href') || '').trim();
    if (!href || href.charAt(0) === '#') {
        return { type: 'same_page' };
    }
    if (!(link instanceof HTMLAnchorElement)) {
        return undefined;
    }
    const protocol = link.protocol.toLowerCase();
    if (protocol === 'javascript:') {
        return { type: 'same_page' };
    }
    if (protocol !== 'http:' && protocol !== 'https:') {
        return undefined;
    }
    const domain =
        link.hostname !== window.location.hostname
            ? link.hostname.toLowerCase()
            : undefined;
    const extension = DOWNLOAD_EXTENSIONS.exec(link.pathname);
    if (link.hasAttribute('download') || extension) {
        return {
            type: 'download',
            domain,
            fileExtension: extension ? extension[1].toLowerCase() : undefined,
        };
    }
    if (domain) {
        return { type: 'outbound', domain };
    }
    return link.pathname === window.location.pathname &&
        link.search === window.location.search
        ? { type: 'same_page' }
        : {
              type: 'internal',
              path: linkPath(link),
              productId: linkProductId(link),
          };
}

// Whether a described click is on a link that leaves the page, logged as a link
// click rather than a button click.
export function isLinkClick(click: IButtonClick): boolean {
    return !!click.linkType && click.linkType !== 'same_page';
}

// Checkboxes and radios, and the roles that act as them. A role can list
// fallbacks, so any of its tokens counts.
const CHOICE =
    'input[type="checkbox"], input[type="radio"], [role~="checkbox"], [role~="radio"], ' +
    '[role~="switch"], [role~="menuitemcheckbox"], [role~="menuitemradio"], [role~="option"]';
const RADIO_ROLE = '[role~="radio"], [role~="menuitemradio"]';

function boxOf(element: Element): Element | null {
    const box = element instanceof HTMLLabelElement ? element.control : element;
    return box && box.matches(CHOICE) ? box : null;
}

function isRadio(choice: Element | null): boolean {
    return choice instanceof HTMLInputElement
        ? choice.type === 'radio'
        : !!choice && choice.matches(RADIO_ROLE);
}

// The box a click on this control picks. One the click passed through below
// the control comes first: querySelector can't reach a slotted box, a box in a
// shadow root or the box of a label inside the control, and a row can hold
// more than one box. Else the control itself, the box it labels, or the first
// one it wraps, as on an option row whose name repeats the option's text.
function choiceOf(
    control: Element,
    path: Array<EventTarget | null>
): Element | null {
    for (let i = 0; i < path.length; i++) {
        const target = path[i];
        if (target === control) {
            break;
        }
        const box = target instanceof Element ? boxOf(target) : null;
        if (box) {
            return box;
        }
    }
    return boxOf(control) || control.querySelector(CHOICE);
}

// Describes a clicked control for auto button and link tracking. A link carries its
// link type, and one to another scheme is skipped. A role="button" anchor carries one
// only when it leaves the page; otherwise it stays a plain button.
export function describeButtonClick(
    control: Element,
    path: Array<EventTarget | null> = []
): IButtonClick | undefined {
    let link: ILinkDetails | undefined;
    if (control.matches('a[href]:not([role="button"])')) {
        link = describeLink(control);
        if (!link) {
            return undefined;
        }
    } else if (control.matches('a[href]')) {
        link = describeLink(control);
        if (link && link.type === 'same_page') {
            link = undefined;
        }
    }
    const element = elementKind(control);
    const box =
        control instanceof HTMLInputElement &&
        (control.type === 'checkbox' || control.type === 'radio')
            ? control
            : undefined;
    // A box's text sent with its state is the shopper's answer, and the text
    // can be a name, an address or a sensitive choice, so a box goes by its
    // hand-written identifiers alone. So does a control acting as one or
    // wrapping one, and a label, whose click the browser passes on to its box
    // as a second event.
    const choice = box || choiceOf(control, path);
    // A checkbox's identifiers name its question, which its state answers. A
    // radio's id, test id and the panel it opens name the option picked, so
    // only the name of its input, the question, goes with it. A wrapper's own
    // name, or a role radio's, can name the option instead.
    // An option of a list box, like a radio, names the answer picked.
    const radio =
        isRadio(choice) || (!!choice && choice.matches('[role~="option"]'));
    const named = !radio
        ? control
        : choice instanceof HTMLInputElement &&
          !choice.matches('[role~="option"]')
        ? choice
        : null;
    // A link run by script has no address to say where it goes, so it goes
    // without its text, as a plain link to another page of the site does: the
    // text can name the shopper ("Hi, Jane").
    // A native button keeps its name whatever its role, as it always has.
    const textless =
        !!choice ||
        (!link &&
            element !== 'wallet' &&
            control.matches('[role~="link"]') &&
            !control.matches(CONTROL_SELECTOR));
    const name = textless ? undefined : accessibleName(control);
    const label = name ? maskLabel(name.raw) : undefined;
    return {
        label,
        labelSource: label ? name.source : 'none',
        // Kept on its own as well: it often says more than the visible text,
        // such as which item a remove button removes.
        ariaLabel: textless ? undefined : maskLabel(attr(control, 'aria-label')),
        icon: choice ? undefined : iconHint(control),
        elementId: radio ? undefined : stableIdentifier(attr(control, 'id')),
        elementName: (choice ? questionName : stableIdentifier)(
            named && attr(named, 'name')
        ),
        testId: radio
            ? undefined
            : firstIdentifier(control, TEST_ID_ATTRIBUTES),
        controls: radio ? undefined : controlsIdentifier(control),
        form: formIdentifier(control),
        group: choice ? groupName(choice) : undefined,
        element,
        type: controlType(control),
        linkType: link ? link.type : undefined,
        linkDomain: link ? link.domain : undefined,
        linkPath: link ? link.path : undefined,
        fileExtension: link ? link.fileExtension : undefined,
        productId:
            productIdOn(control) ||
            (link ? link.productId : undefined) ||
            productIdAttribute(control),
        // The box as the click left it: the browser toggles it before the click
        // reaches listeners, and puts it back if the click is cancelled.
        checked: box ? box.checked : undefined,
    };
}

// The question a picker answers, from the group around it: the group's
// aria-label, aria-labelledby or legend, masked like a label and cut at its
// first colon, since a legend can repeat the pick ("Color: Navy"). Never the
// option's own text, which is the shopper's answer.
const NAMED_GROUP =
    '[role="radiogroup"], [role="listbox"], [role="group"], fieldset, ' +
    '[role="region"][aria-label], [role="region"][aria-labelledby]';
// A control such as the button that opens a list box shows the option picked.
const NOT_A_QUESTION =
    CHOICE +
    ', ' +
    CONTROL_SELECTOR +
    ', a[href], input, select, textarea, slot, [aria-haspopup], [role~="button"], ' +
    '[role~="link"], [role~="tab"], [role~="combobox"]';

const OPTION_KINDS = [
    'radio',
    'menuitemradio',
    'checkbox',
    'menuitemcheckbox',
    'switch',
    'option',
];

function optionKind(option: Element): string | undefined {
    if (option instanceof HTMLInputElement) {
        return option.type;
    }
    const roles = (attr(option, 'role') || '').trim().split(/\s+/);
    return roles.filter(role => OPTION_KINDS.indexOf(role) !== -1)[0];
}

// Whether two options answer the same question. A native box shares its
// question only with a box of the same name in the same form, as the browser
// groups radios, so separate shipping and billing radios ask two.
function sameQuestion(option: Element, choice: Element): boolean {
    if (!(choice instanceof HTMLInputElement)) {
        // A role option answers only within its own radio group or list box.
        const container = '[role="radiogroup"], [role="listbox"]';
        return (
            !(option instanceof HTMLInputElement) &&
            optionKind(option) === optionKind(choice) &&
            option.closest(container) === choice.closest(container)
        );
    }
    const name = attr(choice, 'name');
    return (
        option instanceof HTMLInputElement &&
        option.type === choice.type &&
        !!name &&
        attr(option, 'name') === name &&
        option.form === choice.form
    );
}

function isTransparent(element: Element, until: Element): boolean {
    return someComposedAncestor(
        element,
        node => window.getComputedStyle(node).opacity === '0',
        until
    );
}

// Content that is never painted where it sits: SVG that is only referenced or
// read, and a canvas's fallback, which some browsers still give boxes.
const UNDRAWN =
    'svg title, svg desc, svg metadata, svg defs, svg symbol, svg clipPath, ' +
    'svg mask, svg pattern, svg marker, svg linearGradient, ' +
    'svg radialGradient, svg filter, canvas';

// Whether text sits in any closed details element outside its summary.
function isInClosedDetails(text: Node, parent: Element): boolean {
    let details = parent.closest('details:not([open])');
    while (details) {
        const summary = Array.from(details.children).filter(
            child => child.tagName === 'SUMMARY'
        )[0];
        if (!summary || !summary.contains(text)) {
            return true;
        }
        details = details.parentElement
            ? details.parentElement.closest('details:not([open])')
            : null;
    }
    return false;
}

// Whether the browser shows an element through every ancestor it renders
// under, shadow trees included, which a walk of light ancestors can't see
// into when a shadow root is closed. Where it can't say (checkVisibility
// arrived in Chrome 105, Firefox 125 and Safari 17.4), the element counts as
// not shown, so option rows name no group in older browsers.
function isComposedVisible(element: Element): boolean {
    const check = (element as Element & {
        checkVisibility?: (options: { [key: string]: boolean }) => boolean;
    }).checkVisibility;
    return (
        isFunction(check) &&
        // Older Chrome versions read the first two names, newer browsers the rest.
        check.call(element, {
            checkOpacity: true,
            checkVisibilityCSS: true,
            opacityProperty: true,
            visibilityProperty: true,
        })
    );
}

// Whether the browser lays a text node out in a box of its own. Text it never
// draws, such as an SVG definition, canvas fallback, closed details or an
// unslotted child of a shadow host, has none. Where boxes can't be read, the
// text counts as not drawn.
function isDrawn(text: Node): boolean {
    const range = isFunction(document.createRange)
        ? document.createRange()
        : null;
    if (!range || !isFunction(range.getClientRects)) {
        return false;
    }
    range.selectNodeContents(text);
    return Array.from(range.getClientRects()).some(
        box => box.width > 0 && box.height > 0
    );
}

// Whether a row shows text of its own: a drawn, shown, non-transparent text
// node, outside any form field, editable area or opted-out part, beside
// nothing but the row's own input. Not a row with a shadow root, slot or
// custom element, whose rendered text a walk of its light children can't see.
function showsText(row: Element, own: Element): boolean {
    if (
        isUnsafeTextSource(row, own) ||
        isNoTrack(own) ||
        row.shadowRoot ||
        row.tagName.indexOf('-') !== -1 ||
        row.querySelector('slot')
    ) {
        return false;
    }
    // A row too large to check in full counts as showing nothing.
    const descendants = row.querySelectorAll('*');
    if (descendants.length > MAX_READS) {
        return false;
    }
    for (let i = 0; i < descendants.length; i++) {
        if (
            descendants[i].shadowRoot ||
            descendants[i].tagName.indexOf('-') !== -1
        ) {
            return false;
        }
    }
    const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
    for (let i = 0; i < MAX_READS && walker.nextNode(); i++) {
        const parent = walker.currentNode.parentElement;
        if (
            parent &&
            nonBlank(walker.currentNode.nodeValue) &&
            // Undrawn content, and the body of a closed details element,
            // which browsers still give layout boxes.
            !parent.closest(UNDRAWN) &&
            !isInClosedDetails(walker.currentNode, parent) &&
            isElementVisible(parent, row) &&
            !isTransparent(parent, row) &&
            isComposedVisible(parent) &&
            isDrawn(walker.currentNode)
        ) {
            return true;
        }
    }
    return false;
}

// A native input inside a shown control of its own, such as a menu option row
// with a styled radio, which shows text of its own and doesn't also hold the
// option picked.
function showsRow(option: Element, choice: Element, group: Element): boolean {
    const row =
        option instanceof HTMLInputElement && option.parentElement
            ? option.parentElement.closest(CONTROL_SELECTOR)
            : null;
    return (
        !!row &&
        group.contains(row) &&
        !row.contains(choice) &&
        isElementVisible(row, group) &&
        !isTransparent(row, group) &&
        showsText(row, option)
    );
}

// Native boxes with no name, which the browser doesn't group, answer one
// question only as menu option rows do: each in a shown row of its own, in the
// same group. A card around a "make default" checkbox and another box has no
// such rows. Rows alone can't tell a question from a card named for a person
// around separate settings, so only a group that shows its question and holds
// the rows directly counts.
function unnamedOptionRows(
    option: Element,
    choice: Element,
    group: Element
): boolean {
    return (
        option instanceof HTMLInputElement &&
        choice instanceof HTMLInputElement &&
        option.type === choice.type &&
        !attr(option, 'name') &&
        !attr(choice, 'name') &&
        option.form === choice.form &&
        option.closest(NAMED_GROUP) === group &&
        choice.closest(NAMED_GROUP) === group &&
        showsRow(option, choice, group) &&
        showsRow(choice, option, group) &&
        showsQuestion(group)
    );
}

// A native input the page hides, styling its label as the option instead, is
// shown by that label: one of its own, in the group, that the browser draws
// and that shows text of its own, as an option row must. Neither an opted-out
// input nor an opted-out label counts.
function showsLabel(option: Element, choice: Element, group: Element): boolean {
    return (
        !isNoTrack(option) &&
        inputLabels(option).some(
            label =>
                group.contains(label) &&
                !label.contains(choice) &&
                !isNoTrack(label) &&
                isElementVisible(label, group) &&
                !isTransparent(label, group) &&
                isComposedVisible(label) &&
                showsText(label, option)
        )
    );
}

// Whether a group offers another answer to the question picked: a shown option
// to the same question that isn't part of the one picked. A card around one
// address radio and a "make default" checkbox, or around a role radio and the
// hidden input behind it, offers none.
function holdsOptions(group: Element, choice: Element): boolean {
    const options = group.querySelectorAll(CHOICE);
    for (let i = 0; i < options.length; i++) {
        const option = options[i];
        if (
            !option.contains(choice) &&
            !choice.contains(option) &&
            (sameQuestion(option, choice) ||
                unnamedOptionRows(option, choice, group)) &&
            ((isElementVisible(option, group) &&
                // A fully transparent option, as a native input behind a
                // styled one often is, shows the shopper no second answer,
                // unless a shown row around it does.
                (!isTransparent(option, group) ||
                    showsRow(option, choice, group))) ||
                showsLabel(option, choice, group))
        ) {
            return true;
        }
    }
    return false;
}

// The elements an option is named by: those its aria-labelledby points at and
// a native box's labels.
function optionLabels(option: Element, root: Document | ShadowRoot): Element[] {
    const labels: Element[] = inputLabels(option);
    (attr(option, 'aria-labelledby') || '')
        .trim()
        .split(/\s+/)
        .forEach(ref => {
            const target =
                ref && root.getElementById ? root.getElementById(ref) : null;
            if (target) {
                labels.push(target);
            }
        });
    return labels;
}

// The name of the group asking the question a pick answers. A role radio's
// group is its radiogroup and an option's its list box; a role toggle, such as
// a switch, stands alone. A native box's is the nearest group offering other
// answers, since a group around one option, such as a saved address card, can
// be named by that option. A region with no usable name is passed over, so a
// group around it can still name the pick. Each group's name is read once.
function groupName(choice: Element): string | undefined {
    if (!(choice instanceof HTMLInputElement)) {
        const container = choice.matches('[role~="option"]')
            ? choice.closest('[role="listbox"]')
            : choice.matches('[role~="radio"]')
            ? choice.closest('[role="radiogroup"]')
            : null;
        return container && holdsOptions(container, choice)
            ? nameOf(container)
            : undefined;
    }
    let group = choice.closest(NAMED_GROUP);
    while (group) {
        if (holdsOptions(group, choice)) {
            const name = nameOf(group);
            if (name || !group.matches('[role="region"]')) {
                return name;
            }
        }
        group = group.parentElement
            ? group.parentElement.closest(NAMED_GROUP)
            : null;
    }
    return undefined;
}

// Whether what names a group is shown as its question: a fieldset's own
// legend, or the header that opens a section. nameOf reads an aria-label first,
// so a group carrying one is named by that instead.
function showsQuestion(group: Element): boolean {
    if (group.tagName === 'FIELDSET') {
        return namedByLegend(group);
    }
    return (
        !nonBlank(attr(group, 'aria-label')) &&
        opensRegion(group, labelledBy(group))
    );
}

// A fieldset's own legend, a direct child, as the browser reads it.
function legendOf(group: Element): Element | undefined {
    return group.tagName === 'FIELDSET'
        ? Array.from(group.children).filter(
              child => child.tagName === 'LEGEND'
          )[0]
        : undefined;
}

function isVisuallyClipped(element: Element): boolean {
    const s = window.getComputedStyle(element);
    if (s.opacity === '0') {
        return true;
    }
    if (
        (s.position === 'absolute' || s.position === 'fixed') &&
        /^rect\(\s*(0(?:px)?(?:\s*,?\s*0(?:px)?){3}|1px(?:\s*,?\s*1px){3})\s*\)$/.test(
            s.clip || ''
        )
    ) {
        return true;
    }
    const inset = /^inset\(\s*([^)]+)\)/.exec(s.clipPath || '');
    if (inset) {
        const p = inset[1].trim().split(/\s+/);
        const pct = (v: string) =>
            v.indexOf('%') !== -1 ? parseFloat(v) : 0;
        if (
            pct(p[0]) + pct(p[2] || p[0]) >= 100 ||
            pct(p[1] || p[0]) + pct(p[3] || p[1] || p[0]) >= 100
        ) {
            return true;
        }
    }
    return (
        (s.overflow === 'hidden' || s.overflow === 'clip') &&
        s.display !== 'inline' &&
        (parseFloat(s.width) +
            (parseFloat(s.paddingLeft) || 0) +
            (parseFloat(s.paddingRight) || 0) <=
            1 ||
            parseFloat(s.height) +
                (parseFloat(s.paddingTop) || 0) +
                (parseFloat(s.paddingBottom) || 0) <=
                1)
    );
}

// Reads a legend or its descendant while omitting transparent or
// screen-reader-only clipped subtrees, bounded by renderedText's MAX_READS.
function visibleLegendText(
    source: Element,
    group: Element
): string | undefined {
    return !isUnsafeTextSource(source) &&
        isShown(source) &&
        !someComposedAncestor(source, isVisuallyClipped, group)
        ? renderedText(source, undefined, isVisuallyClipped)
        : '';
}

// Whether a fieldset is named by its own legend, which nameOf reads only when
// no aria-label overrides it, any aria-labelledby points at that legend, and
// the legend renders visible text.
function namedByLegend(group: Element): boolean {
    const legend = legendOf(group);
    return (
        !!legend &&
        !nonBlank(attr(group, 'aria-label')) &&
        (!attr(group, 'aria-labelledby') || labelledBy(group) === legend) &&
        !!visibleLegendText(legend, group)
    );
}

// The first element a group's aria-labelledby points at.
function labelledBy(group: Element): Element | null {
    const ids = attr(group, 'aria-labelledby');
    const root = rootNode(group);
    return ids && root.getElementById
        ? root.getElementById(ids.trim().split(/\s+/)[0])
        : null;
}

// Whether a region is opened by this accordion header: a tab outside any tab
// list, holding no control or option of its own.
function opensRegion(group: Element, header: Element | null): boolean {
    return (
        !!header &&
        group.matches('[role="region"]') &&
        (attr(header, 'role') || '').trim() === 'tab' &&
        !hasComposedAncestor(header, '[role~="tablist"]') &&
        !header.querySelector(NOT_A_QUESTION)
    );
}

function nameOf(group: Element): string | undefined {
    let raw = nonBlank(attr(group, 'aria-label'));
    if (!raw) {
        const ids = attr(group, 'aria-labelledby');
        const legend = legendOf(group);
        const root = rootNode(group);
        const target = ids ? labelledBy(group) : legend || null;
        // A region opened by an accordion header is named by the header's
        // first heading, never the rest of what it shows.
        const header = ids && opensRegion(group, target) ? target : null;
        const source = header
            ? header.querySelector('h1, h2, h3, h4, h5, h6, [role="heading"]')
            : target;
        // A label that is, holds or sits in an option or a control, or in an
        // option's label, would name the answer.
        const holder = source ? source.closest('label') : null;
        // Nor one that holds, or sits in, what an option of the group names
        // itself by.
        const labelsOption =
            !!source &&
            Array.from(group.querySelectorAll(CHOICE)).some(option =>
                optionLabels(option, root).some(
                    label => source.contains(label) || label.contains(source)
                )
            );
        raw =
            source &&
            !labelsOption &&
            !someComposedAncestor(
                source,
                node => node !== header && node.matches(NOT_A_QUESTION)
            ) &&
            !source.querySelector(NOT_A_QUESTION) &&
            !(holder && (holder.control || holder.querySelector(CHOICE)))
                ? source.closest('legend')
                    ? visibleLegendText(source, group)
                    : textOf(source)
                : undefined;
    }
    return raw ? maskLabel(raw.split(':')[0]) : undefined;
}

// A question about payment, read from the names its author gave it, so
// "checkout[payment_gateway]", "paymentMethod" and "tender_type" all count and
// "payee" does not. A radio's input name is its question; its group or
// fieldset speaks only for a radio with no name, as a role radio usually is.
const PAYMENT_QUESTION = /(?:^| )(?:pay|payment\w*|tenders?|gateways?)(?: |$)/;
const QUESTION_GROUP = '[role="radiogroup"], fieldset';

function isPaymentQuestion(radio: Element): boolean {
    const name = attr(radio, 'name');
    const group = name ? null : radio.closest(QUESTION_GROUP);
    const question = group
        ? [attr(group, 'id'), attr(group, 'name'), attr(group, 'aria-label')]
        : [name];
    return question.some(words => PAYMENT_QUESTION.test(nameWords(words)));
}

// What names a payment option to shoppers: the radio's accessible name and the
// text and image of each label, masked like a label.
function shownOptionNames(radio: Element): Array<string | undefined> {
    const names: Array<string | undefined> = [
        maskLabel(accessibleName(radio).raw),
    ];
    inputLabels(radio)
        .slice(0, 2)
        .forEach(label => {
        if (isShown(label) && !isUnsafeTextSource(label, radio)) {
            names.push(maskLabel(renderedText(label)));
            names.push(maskLabel(shownImageAlt(label)));
        }
    });
    return names;
}

function distinctNames(names: Array<string | undefined>): string[] {
    return names.filter(
        (name, index) => !!name && names.indexOf(name) === index
    );
}

function optionNamesFromShown(
    radio: Element,
    shown: Array<string | undefined>
): string[] {
    const hasShown = shown.some(name => !!name);
    return distinctNames(
        shown.concat(
            stableIdentifier(attr(radio, 'id')),
            firstIdentifier(radio, TEST_ID_ATTRIBUTES),
            hasShown ? undefined : stableIdentifier(attr(radio, 'value'))
        )
    );
}

// What names a payment option: the names shoppers read, then its hand-written
// ids. An option shoppers read no name for, such as a bare radio beside its
// text, is named by its hand-written value last.
function optionNames(radio: Element): string[] {
    return optionNamesFromShown(radio, shownOptionNames(radio));
}

// The payment radio a click picks and the names of its option, for the Rokt
// kit alone to read a payment method from. A radio's option is the shopper's
// answer, so these names never go into the logged click.
export interface IPaymentChoice {
    radio: Element;
    names: string[];
}

export function describePaymentChoice(
    control: Element,
    path: Array<EventTarget | null> = []
): IPaymentChoice | undefined {
    const choice = choiceOf(control, path);
    if (
        !isRadio(choice) ||
        isNoTrack(choice) ||
        !isPaymentQuestion(choice)
    ) {
        return undefined;
    }
    const names = optionNames(choice);
    return names.length ? { radio: choice, names } : undefined;
}

const CHECKED_RADIO =
    'input[type="radio"]:checked, [role~="radio"][aria-checked="true"], [role~="menuitemradio"][aria-checked="true"]';

function checkedPaymentCandidates(): NodeListOf<Element> | undefined {
    const checked = document.querySelectorAll(CHECKED_RADIO);
    const budget = MAX_READS * 4;
    if (checked.length <= budget) {
        return checked;
    }

    // Unrelated controls should not spend the payment-scan budget. Keep this
    // selector a superset of isPaymentQuestion, which still decides eligibility.
    const selectors: string[] = [];
    for (const radio of CHECKED_RADIO.split(', ')) {
        for (const stem of ['pay', 'tender', 'gateway']) {
            selectors.push(`${radio}[name*="${stem}" i]`);
            for (const group of QUESTION_GROUP.split(', ')) {
                for (const attribute of ['id', 'name', 'aria-label']) {
                    const question = `${group}[${attribute}*="${stem}" i]`;
                    selectors.push(`${question} ${radio}`);
                    // closest() can also name a radio that is itself the group.
                    if (group.charAt(0) === '[') {
                        selectors.push(`${radio}${question}`);
                    } else if (radio.charAt(0) === '[') {
                        selectors.push(`${question}${radio}`);
                    }
                }
            }
        }
    }
    try {
        const candidates = document.querySelectorAll(selectors.join(', '));
        return candidates.length <= budget ? candidates : undefined;
    } catch {
        // Older browsers may not support the case-insensitive attribute selector.
        return undefined;
    }
}

function isRadioShown(radio: Element): boolean {
    return (
        isElementVisible(radio) ||
        inputLabels(radio).some(
            label => !isNoTrack(label) && isElementVisible(label)
        )
    );
}

// The payment radio the page holds checked, such as a card option checked by
// default that the shopper never clicked. A page holding more than one option
// names no single method, so it describes nothing. One option drawn twice
// counts once: a role radio wrapping its native input, a hidden input a
// component library keeps beside its role radio, or one group rendered for two
// layouts, whose copies share the names shoppers read but not their ids. An
// option shoppers see no name for is told apart by its ids.
export function describeCheckedPaymentChoice(): IPaymentChoice | undefined {
    const checked = checkedPaymentCandidates();
    if (!checked) {
        return undefined;
    }
    const allRadios: Element[] = [];
    for (let i = 0; i < checked.length; i++) {
        const radio = checked[i];
        if (
            isPicked(radio) &&
            attr(radio, 'aria-hidden') !== 'true' &&
            !isNoTrack(radio) &&
            isPaymentQuestion(radio)
        ) {
            allRadios.push(radio);
            // A partial scan could report a payment method on an ambiguous page.
            if (allRadios.length > MAX_READS) {
                return undefined;
            }
        }
    }
    // Query results are in document order, where each subtree is contiguous.
    const leafRadios = allRadios.filter(
        (radio, index) =>
            index === allRadios.length - 1 ||
            !radio.contains(allRadios[index + 1])
    );
    const shownRadios = leafRadios.filter(isRadioShown);
    const radios = shownRadios.length ? shownRadios : leafRadios;
    let firstOption: string | undefined;
    let firstChoice: IPaymentChoice | undefined;
    for (const radio of radios) {
        const shown = distinctNames(shownOptionNames(radio));
        const names = optionNamesFromShown(radio, shown);
        const option = (shown.length ? shown : names).join('\n');
        if (firstOption === undefined) {
            firstOption = option;
            firstChoice = names.length ? { radio, names } : undefined;
        } else if (option !== firstOption) {
            return undefined;
        }
    }
    return firstChoice;
}

// Read once the page has handled the click, which may have cancelled it.
export function isPicked(radio: Element): boolean {
    return radio instanceof HTMLInputElement
        ? radio.checked
        : attr(radio, 'aria-checked') === 'true';
}
