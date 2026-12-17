/* eslint-env node, es2021 */

// Runs a bundle and its CDN-minified copy through the same calls and reports
// error types only the minified copy produces. Messages are not compared,
// because minification renames the identifiers they quote.
//
// Usage: node scripts/smoke-cdn-minified.js <bundle.js>...
// Every *.unminified baseline under the working tree (including baselines
// written by `npm run build:modular` under cdn-minifier-input/test/modular/)
// must match a bundle passed on the command line. Clear stale baselines in
// cdn-minifier-input/ before running a core-only or subset smoke check.

const SETTLE_MS = 200;
const ATTACH_MS = 50;

const settle = ms => new Promise(resolve => setTimeout(resolve, ms));

const linterConfig = {
    env: { browser: true, es2022: true },
    parserOptions: { ecmaVersion: 'latest', sourceType: 'script' },
    rules: { 'no-undef': 'error' },
};

function undeclaredNames(code) {
    const { Linter } = require('eslint');
    const linter = new Linter();
    // Ignore /* global */ and eslint comments: the minifier strips them, so only code may count.
    const messages = linter.verify(code, linterConfig, {
        allowInlineConfig: false,
    });
    const fatal = messages.find(message => message.fatal);
    if (fatal) {
        throw new Error(`does not parse: ${fatal.message}`);
    }
    return new Set(
        messages
            .filter(message => message.ruleId === 'no-undef')
            .map(message => /'(.+)' is not defined/.exec(message.message)[1])
    );
}

function introducedUndeclaredNames(original, minified) {
    const before = undeclaredNames(original);
    return Array.from(undeclaredNames(minified)).filter(
        name => !before.has(name)
    );
}

const VITE_BUNDLES = new Set(['Rokt-Kit.iife.js', 'RoktPayPlus-Kit.iife.js']);
const LEAN_CORE_BASENAME = 'mparticle.lean.js';
const MODULE_BUNDLES = {
    'mparticle.buttonTracking.js': 'buttonTracking',
};

function isViteBundle(bundle) {
    const path = require('path');
    return Boolean(bundle) && VITE_BUNDLES.has(path.basename(bundle));
}

function isLeanCore(bundle) {
    const path = require('path');
    return Boolean(bundle) && path.basename(bundle) === LEAN_CORE_BASENAME;
}

function moduleNameForBundle(bundle) {
    if (!bundle) {
        return undefined;
    }
    const path = require('path');
    const base = path.basename(bundle);
    return Object.prototype.hasOwnProperty.call(MODULE_BUNDLES, base)
        ? MODULE_BUNDLES[base]
        : undefined;
}

function readUnminified(bundle) {
    const fs = require('fs');
    const path = require('path');
    const candidates = [
        `${bundle}.unminified`,
        path.join('cdn-minifier-input', `${bundle}.unminified`),
    ];
    for (const candidate of candidates) {
        if (fs.existsSync(candidate)) {
            return fs.readFileSync(candidate, 'utf8');
        }
    }
    return undefined;
}

function readMinified(bundle) {
    if (!bundle) {
        return undefined;
    }
    const fs = require('fs');
    return fs.readFileSync(bundle, 'utf8');
}

function readOriginal(bundle) {
    if (!bundle) {
        return undefined;
    }
    const unminified = readUnminified(bundle);
    if (unminified !== undefined) {
        return unminified;
    }
    if (isViteBundle(bundle)) {
        return readMinified(bundle);
    }
    throw new Error(`no baseline for ${bundle}`);
}

const SETTINGS = { accountId: '1' };
const SMOKE_USER = {
    getMPID: () => '1',
    getAllUserAttributes: () => ({}),
    getUserIdentities: () => ({ userIdentities: {} }),
    getConsentState: () => null,
};
const NO_FILTERS = [];

function kitConfig(registered) {
    return {
        name: registered.name,
        suffix: registered.suffix,
        moduleId:
            typeof registered.getId === 'function' ? registered.getId() : 0,
        isDebug: false,
        isVisible: true,
        isDebugString: 'false',
        hasDebugString: 'false',
        settings: SETTINGS,
        eventSubscriptionId: 1,
        excludeAnonymousUser: false,
        eventTypeFilters: NO_FILTERS,
        eventNameFilters: NO_FILTERS,
        screenNameFilters: NO_FILTERS,
        screenAttributeFilters: NO_FILTERS,
        userIdentityFilters: NO_FILTERS,
        userAttributeFilters: NO_FILTERS,
        attributeFilters: NO_FILTERS,
    };
}

const KIT_CALLS = [
    [
        'process',
        [
            {
                EventName: 'smoke',
                EventDataType: 4,
                EventCategory: 1,
                EventAttributes: {},
            },
        ],
    ],
    ['setUserIdentity', ['smoke-id', 1]],
    ['onUserIdentified', [SMOKE_USER]],
    ['setUserAttribute', ['smoke', 'value']],
    ['removeUserAttribute', ['smoke']],
    ['selectPlacements', [{ identifier: 'smoke', attributes: {} }]],
];

async function outcomes(core, kit) {
    const { JSDOM } = require('jsdom');
    const dom = new JSDOM('<!doctype html><html><body></body></html>', {
        runScripts: 'outside-only',
        url: 'https://example.com/',
        pretendToBeVisual: true,
        beforeParse(window) {
            // Offline and silent, so both runs see the same thing.
            window.XMLHttpRequest = class {
                open() {}
                send() {}
                setRequestHeader() {}
                abort() {}
            };
            window.navigator.sendBeacon = () => true;
            window.WebSocket = class {
                send() {}
                close() {}
            };
            // A ready launcher lets the Rokt kit take its production path.
            const selection = {
                close() {},
                on: () => ({ subscribe() {} }),
                getPlacements: () => Promise.resolve([]),
            };
            const launcher = {
                selectPlacements: () => Promise.resolve(selection),
                hashAttributes: () => Promise.resolve({}),
                use: () => Promise.resolve({}),
                terminate() {},
            };
            window.Rokt = {
                createLauncher: () => Promise.resolve(launcher),
                createLocalLauncher: () => launcher,
                setExtensionData() {},
            };
        },
    });
    const window = dom.window;
    const results = [];
    const record = (step, error) =>
        results.push(`${step}: ${(error && error.name) || 'Error'}`);
    window.addEventListener('error', event => record('async', event.error));
    const onRejection = reason => record('async', reason);
    process.on('unhandledRejection', onRejection);
    const step = (name, run) => {
        try {
            const result = run();
            if (result && typeof result.then === 'function') {
                result.catch(error => record(name, error));
            }
        } catch (error) {
            record(name, error);
        }
    };

    step('core', () => window.eval(core));
    let registered;
    if (kit && window.mParticle) {
        const addForwarder = window.mParticle.addForwarder;
        window.mParticle.addForwarder = kitRegistration => {
            registered = kitRegistration;
            step('addForwarder', () =>
                addForwarder.call(window.mParticle, kitRegistration)
            );
        };
        step('kit', () => window.eval(kit));
    }
    step('init', () =>
        window.mParticle.init('smoke-test-key', {
            isDevelopmentMode: true,
            requestConfig: false,
            kitConfigs: registered ? [kitConfig(registered)] : [],
        })
    );
    step('logEvent', () => window.mParticle.logEvent('smoke'));

    if (kit && !registered) {
        results.push('kit: not registered');
    } else if (registered) {
        let instance;
        step('construct', () => {
            instance = new registered.constructor();
        });
        if (instance) {
            step('kit init', () => instance.init(SETTINGS, () => {}, false));
            await settle(ATTACH_MS);
            for (const [method, args] of KIT_CALLS) {
                if (typeof instance[method] === 'function') {
                    step(method, () => instance[method](...args));
                }
            }
        }
    }

    try {
        await settle(SETTLE_MS);
    } finally {
        process.off('unhandledRejection', onRejection);
        window.close();
    }
    return { results, kitName: registered && registered.name };
}

// The Rokt kit's guest checkout, which the calls above never reach: its pre-selection entry reads the email
// a shopper types and sends it once the field changes or, with checkout intent on, on the confirm click.
const CHECKOUT_PATHNAME = '/checkout';
const CHECKOUT_IDENTIFIER = 'smoke-confirmation';
const SHOPPER_EMAIL = 'shopper@example.com';
const CHECKOUT_PAGE =
    '<!doctype html><html><body><input type="text" id="email">' +
    '<input type="text" id="recipient"><button type="button">Place order</button></body></html>';
const CHECKOUT_SETTINGS = {
    accountId: '1',
    preselectionConfig: JSON.stringify({
        schemaVersion: 1,
        entries: [
            {
                pathname: CHECKOUT_PATHNAME,
                targetPageIdentifier: CHECKOUT_IDENTIFIER,
                attributeKeys: ['email'],
                identityKeys: ['email'],
                readEmailInput: true,
            },
        ],
    }),
};
const WAIT_MS = 2000;

async function until(check) {
    const deadline = Date.now() + WAIT_MS;
    while (!check() && Date.now() < deadline) {
        await settle(10);
    }
    return check();
}

// Returns what the copy got wrong; an empty list means the checkout went as a browser runs it.
async function checkoutMisses(core, kit, withCheckoutIntent) {
    const { JSDOM, VirtualConsole } = require('jsdom');
    const calls = [];
    const misses = [];
    const virtualConsole = new VirtualConsole();
    virtualConsole.on('error', () => misses.push('console.error'));
    const dom = new JSDOM(CHECKOUT_PAGE, {
        runScripts: 'outside-only',
        url: `https://example.com${CHECKOUT_PATHNAME}`,
        pretendToBeVisual: true,
        virtualConsole,
        beforeParse(window) {
            // Identify is answered so the core initializes the kit; every other request goes unanswered.
            window.XMLHttpRequest = class {
                open(method, url) {
                    this.url = url;
                }
                send() {
                    if (/\/identify$/.test(this.url)) {
                        setTimeout(() => {
                            this.readyState = 4;
                            this.status = 200;
                            this.responseText = '{"mpid":"1"}';
                            this.onreadystatechange();
                        }, 0);
                    }
                }
                setRequestHeader() {}
                getResponseHeader() {
                    return null;
                }
                abort() {}
            };
            window.navigator.sendBeacon = () => true;
            window.WebSocket = class {
                send() {}
                close() {}
            };
            const selection = {
                close() {},
                on: () => ({ subscribe() {} }),
                getPlacements: () => Promise.resolve([]),
            };
            const launcher = {
                enablePreselection: true,
                selectPlacements: options => {
                    calls.push(options);
                    return Promise.resolve(selection);
                },
                hashAttributes: () => Promise.resolve({}),
                use: () => Promise.resolve({}),
                terminate() {},
            };
            window.Rokt = {
                createLauncher: () => Promise.resolve(launcher),
                createLocalLauncher: () => launcher,
                setExtensionData() {},
            };
        },
    });
    const window = dom.window;
    const document = window.document;
    const name = error => (error && error.name) || 'Error';
    window.addEventListener('error', event =>
        misses.push(`uncaught ${name(event.error)}`)
    );
    const onRejection = reason => misses.push(`unhandled ${name(reason)}`);
    process.on('unhandledRejection', onRejection);

    // jsdom marks every dispatched event untrusted. This one stays trusted for its one dispatch, as a
    // shopper's typing or click does; dispatching it again would make it untrusted, as in a browser.
    const dispatchAsShopper = (target, event) => {
        const impl = Object.getOwnPropertySymbols(event).find(
            symbol => symbol.description === 'impl'
        );
        let trusted = true;
        Object.defineProperty(event[impl], 'isTrusted', {
            get: () => trusted,
            set() {},
        });
        target.dispatchEvent(event);
        if (event.isTrusted !== true) {
            misses.push(`${event.type} was not trusted`);
        }
        trusted = false;
    };
    const typeInto = (input, value, commit) => {
        input.value = value;
        dispatchAsShopper(input, new window.Event('input', { bubbles: true }));
        if (commit) {
            dispatchAsShopper(
                input,
                new window.Event('change', { bubbles: true })
            );
        }
    };
    const sent = expectedTrigger =>
        calls.length === 1 &&
        calls[0].preselect === true &&
        calls[0].identifier === CHECKOUT_IDENTIFIER &&
        calls[0].attributes.email === SHOPPER_EMAIL &&
        calls[0].attributes['rokt.preselecttrigger'] === expectedTrigger;

    try {
        window.eval(core);
        window.eval(kit);
        window.mParticle.init('smoke-test-key', {
            isDevelopmentMode: true,
            requestConfig: false,
            flags: withCheckoutIntent ? { autoButtonTracking: 'True' } : {},
            kitConfigs: [
                {
                    ...kitConfig({ name: 'Rokt', getId: () => 181 }),
                    // The core starts a kit only when its debug flag matches the workspace mode.
                    isDebug: true,
                    settings: CHECKOUT_SETTINGS,
                },
            ],
        });
        if (!(await until(() => window.Rokt.currentLauncher))) {
            misses.push('kit never attached');
            return misses;
        }
        window.mParticle.logPageView();

        // The shopper starts typing a second email, then a script rewrites it and announces the change.
        const recipient = document.getElementById('recipient');
        typeInto(recipient, 'recipient@example.com', false);
        recipient.value = 'script@example.com';
        recipient.dispatchEvent(new window.Event('change', { bubbles: true }));
        await settle(SETTLE_MS);
        if (calls.length > 0) {
            misses.push("sent on a script's change");
        }
        typeInto(document.getElementById('email'), SHOPPER_EMAIL, true);

        if (withCheckoutIntent) {
            await settle(SETTLE_MS);
            if (calls.length > 0) {
                misses.push('sent before the confirm click');
            }
            dispatchAsShopper(
                document.querySelector('button'),
                new window.MouseEvent('click', { bubbles: true })
            );
        }
        // Sent with the typed email only if the script's change dropped the second field. Checked after
        // settling, so a late second call counts as a miss.
        const trigger = withCheckoutIntent ? 'intent_commit' : 'pageview';
        const expected = `${trigger}|${CHECKOUT_PATHNAME}`;
        await until(() => sent(expected));
        await settle(SETTLE_MS);
        if (!sent(expected)) {
            misses.push(`no single ${trigger} call with the typed email`);
        }
    } catch (error) {
        misses.push(`threw ${name(error)}`);
    } finally {
        process.off('unhandledRejection', onRejection);
        window.close();
    }
    return misses;
}

async function roktCheckoutMisses(copy) {
    const typed = await checkoutMisses(copy.core, copy.kit, false);
    const clicked = await checkoutMisses(copy.core, copy.kit, true);
    const misses = typed
        .map(miss => `typed email: ${miss}`)
        .concat(clicked.map(miss => `confirm click: ${miss}`));
    return Array.from(new Set(misses));
}

const MODULE_TRACKING_PAGE =
    '<!doctype html><html><body>' +
    '<button type="button" id="smoke-btn">Place order</button>' +
    '</body></html>';

async function moduleTrackingMisses(leanCore, moduleCode, moduleName) {
    const vm = require('vm');
    const { JSDOM, VirtualConsole } = require('jsdom');
    const misses = [];
    const loggedEvents = [];
    const virtualConsole = new VirtualConsole();
    virtualConsole.on('error', () => misses.push('console.error'));
    const dom = new JSDOM(MODULE_TRACKING_PAGE, {
        runScripts: 'outside-only',
        url: 'https://example.com/checkout',
        pretendToBeVisual: true,
        virtualConsole,
        beforeParse(window) {
            window.XMLHttpRequest = class {
                open(method, url) {
                    this.url = url;
                }
                send() {
                    if (/\/identify$/.test(this.url)) {
                        setTimeout(() => {
                            this.readyState = 4;
                            this.status = 200;
                            this.responseText = '{"mpid":"1"}';
                            this.onreadystatechange();
                        }, 0);
                    }
                }
                setRequestHeader() {}
                getResponseHeader() {
                    return null;
                }
                abort() {}
            };
            window.navigator.sendBeacon = () => true;
            window.WebSocket = class {
                send() {}
                close() {}
            };
        },
    });
    const window = dom.window;
    const document = window.document;
    const name = error => (error && error.name) || 'Error';
    window.addEventListener('error', event =>
        misses.push(`uncaught ${name(event.error)}`)
    );
    const onRejection = reason => misses.push(`unhandled ${name(reason)}`);
    process.on('unhandledRejection', onRejection);

    const dispatchAsShopper = (target, event) => {
        const impl = Object.getOwnPropertySymbols(event).find(
            symbol => symbol.description === 'impl'
        );
        let trusted = true;
        Object.defineProperty(event[impl], 'isTrusted', {
            get: () => trusted,
            set() {},
        });
        target.dispatchEvent(event);
        if (event.isTrusted !== true) {
            misses.push(`${event.type} was not trusted`);
        }
        trusted = false;
    };

    try {
        const vmContext = dom.getInternalVMContext();
        vm.runInContext(leanCore, vmContext);
        if (
            !window.mParticle ||
            typeof window.mParticle._registerModule !== 'function'
        ) {
            misses.push('lean core missing _registerModule');
            return misses;
        }
        const registered = [];
        const registerModule = window.mParticle._registerModule;
        window.mParticle._registerModule = (modName, mod) => {
            registered.push(modName);
            return registerModule.call(window.mParticle, modName, mod);
        };
        vm.runInContext(moduleCode, vmContext);
        if (!registered.includes(moduleName)) {
            misses.push(`module ${moduleName} did not register`);
            return misses;
        }

        window.mParticle.init('smoke-test-key', {
            isDevelopmentMode: true,
            requestConfig: false,
            flags: { autoButtonTracking: 'True' },
        });
        const trackerReady = await until(() =>
            Boolean(window.__mpBtn__ && window.__mpBtn__.tracker)
        );
        if (!trackerReady) {
            misses.push('button tracker never attached');
            return misses;
        }
        const instance = window.mParticle.getInstance();
        const events = instance && instance._Events;
        if (!events || typeof events.logEvent !== 'function') {
            misses.push('instance._Events.logEvent missing');
            return misses;
        }
        const originalLogEvent = events.logEvent.bind(events);
        events.logEvent = (event, eventOptions, capturedAt) => {
            loggedEvents.push(event);
            return originalLogEvent(event, eventOptions, capturedAt);
        };

        const button = document.getElementById('smoke-btn');
        dispatchAsShopper(
            button,
            new window.MouseEvent('click', { bubbles: true })
        );
        const tracked = await until(() =>
            loggedEvents.some(
                event =>
                    event &&
                    event.name === 'Auto Button Click' &&
                    event.data &&
                    event.data.is_auto_button_click === true
            )
        );
        if (!tracked) {
            misses.push('button click was not tracked');
        }
        await settle(SETTLE_MS);
    } catch (error) {
        misses.push(`threw ${name(error)}`);
    } finally {
        process.off('unhandledRejection', onRejection);
        window.close();
    }
    return Array.from(new Set(misses));
}

async function smokeModuleTest(original, minified, moduleName) {
    const beforeErrors = await moduleTrackingMisses(
        original.core,
        original.module,
        moduleName
    );
    const afterErrors = await moduleTrackingMisses(
        minified.core,
        minified.module,
        moduleName
    );
    return { beforeErrors, afterErrors };
}

async function smokeTest(original, minified) {
    const before = await outcomes(original.core, original.kit);
    const after = await outcomes(minified.core, minified.kit);
    const remaining = before.results.slice();
    const errors = after.results.filter(outcome => {
        const index = remaining.indexOf(outcome);
        if (index === -1) {
            return true;
        }
        remaining.splice(index, 1);
        return false;
    });
    const result = {
        errors,
        loadOnly: before.results.includes('kit: not registered'),
        baselineErrors: before.results.filter(
            outcome => outcome !== 'kit: not registered'
        ),
    };
    if (before.kitName === 'Rokt') {
        // A miss on the built copy means the scenario no longer matches the kit, which would leave
        // the minified copy's run proving nothing, so it fails the check as well.
        const built = await roktCheckoutMisses(original);
        const shipped = await roktCheckoutMisses(minified);
        errors.push(...shipped.filter(miss => !built.includes(miss)));
        result.checkoutMissesBeforeMinification = built;
    }
    return result;
}

// A bundle that drops out of the run would otherwise go unchecked without failing anything, so every saved
// baseline must belong to a bundle the run checks.
function baselinesWithoutBundles(bundles) {
    const fs = require('fs');
    const path = require('path');
    const checked = new Set(bundles.map(bundle => path.resolve(bundle)));
    const unchecked = [];
    const walk = dir => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const file = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                if (entry.name !== 'node_modules' && entry.name !== '.git') {
                    walk(file);
                }
            } else if (entry.name.endsWith('.unminified')) {
                const bundle = path
                    .relative('.', file.slice(0, -'.unminified'.length))
                    .replace(/^cdn-minifier-input[\\/]/, '');
                if (!checked.has(path.resolve(bundle))) {
                    unchecked.push(path.relative('.', file));
                }
            }
        }
    };
    walk('.');
    return unchecked;
}

async function main(bundles) {
    if (bundles.length === 0) {
        console.error(
            'usage: smoke-cdn-minified.js <bundle.js>... (every *.unminified baseline under cdn-minifier-input/ must be included, or cleared before a subset run)'
        );
        return 2;
    }

    const fs = require('fs');
    const path = require('path');
    let failed = false;
    const staleBaselines = baselinesWithoutBundles(bundles);
    for (const baseline of staleBaselines) {
        failed = true;
        console.error(
            `CDN minifier check failed: ${baseline} has no minified bundle in this run`
        );
    }
    if (staleBaselines.length > 0) {
        console.error(
            'Pass those bundles too, or remove stale *.unminified files from cdn-minifier-input/ before running a subset check.'
        );
    }
    for (const bundle of bundles) {
        const minified = fs.readFileSync(bundle, 'utf8');
        const unminified = readUnminified(bundle);
        if (unminified === undefined && !isViteBundle(bundle)) {
            failed = true;
            console.error(
                `CDN minifier check failed: ${bundle} has no baseline`
            );
            continue;
        }
        const original = unminified !== undefined ? unminified : '';
        let introduced;
        try {
            introduced = introducedUndeclaredNames(original, minified);
        } catch (error) {
            failed = true;
            console.error(
                `CDN minifier check failed: ${bundle} ${error.message}`
            );
            continue;
        }
        if (introduced.length > 0) {
            failed = true;
            console.error(
                `CDN minifier check failed: ${bundle} references undeclared ${introduced.join(
                    ', '
                )} after minification.`
            );
        } else {
            console.log(`CDN minifier check passed: ${bundle}`);
        }
    }
    const core = bundles.find(
        bundle => path.basename(bundle) === 'mparticle.js'
    );
    const leanCore = bundles.find(isLeanCore);
    const moduleBundles = bundles.filter(bundle =>
        Boolean(moduleNameForBundle(bundle))
    );
    const kits = bundles.filter(
        bundle =>
            bundle !== core &&
            bundle !== leanCore &&
            !moduleNameForBundle(bundle)
    );
    if (core) {
        for (const kit of [undefined, ...kits]) {
            const label = kit || core;
            let originalCore;
            let originalKit;
            try {
                originalCore = readOriginal(core);
                originalKit = readOriginal(kit);
            } catch (error) {
                failed = true;
                console.error(
                    `CDN minifier smoke test failed: ${label} ${error.message}`
                );
                continue;
            }
            const {
                errors,
                loadOnly,
                baselineErrors,
                checkoutMissesBeforeMinification,
            } = await smokeTest(
                { core: originalCore, kit: originalKit },
                { core: readMinified(core), kit: readMinified(kit) }
            );
            const checkoutMisses = checkoutMissesBeforeMinification || [];
            // Errors both copies share cancel out, so a core that already throws would hide a break in every kit run.
            const coreThrows = !kit && baselineErrors.length > 0;
            if (coreThrows) {
                failed = true;
                console.error(
                    `CDN minifier smoke test failed: ${core} throws before minification: ${baselineErrors.join(
                        ', '
                    )}`
                );
            } else if (baselineErrors.length > 0) {
                console.log(
                    `CDN minifier smoke test: ${label} before minification: ${baselineErrors.join(
                        ', '
                    )}`
                );
            }
            if (errors.length > 0) {
                failed = true;
                console.error(
                    `CDN minifier smoke test failed: ${label} only after minification: ${errors.join(
                        ', '
                    )}`
                );
            }
            if (checkoutMisses.length > 0) {
                failed = true;
                console.error(
                    `CDN minifier smoke test failed: ${label} checkout scenario before minification: ${checkoutMisses.join(
                        ', '
                    )}`
                );
            }
            if (
                !coreThrows &&
                errors.length === 0 &&
                checkoutMisses.length === 0
            ) {
                console.log(
                    `CDN minifier smoke test passed: ${label}${
                        loadOnly
                            ? ' (load only: it does not register as a kit)'
                            : ''
                    }${
                        checkoutMissesBeforeMinification
                            ? ' (with its checkout scenario)'
                            : ''
                    }`
                );
            }
        }
    }
    if (leanCore) {
        let originalLean;
        try {
            originalLean = readOriginal(leanCore);
        } catch (error) {
            failed = true;
            console.error(
                `CDN minifier smoke test failed: ${leanCore} ${error.message}`
            );
            originalLean = undefined;
        }
        if (originalLean !== undefined) {
            const { errors, baselineErrors } = await smokeTest(
                { core: originalLean },
                { core: readMinified(leanCore) }
            );
            if (baselineErrors.length > 0) {
                failed = true;
                console.error(
                    `CDN minifier smoke test failed: ${leanCore} throws before minification: ${baselineErrors.join(
                        ', '
                    )}`
                );
            }
            if (errors.length > 0) {
                failed = true;
                console.error(
                    `CDN minifier smoke test failed: ${leanCore} only after minification: ${errors.join(
                        ', '
                    )}`
                );
            }
            if (baselineErrors.length === 0 && errors.length === 0) {
                console.log(`CDN minifier smoke test passed: ${leanCore}`);
            }
        }
    }
    for (const moduleBundle of moduleBundles) {
        if (!leanCore) {
            failed = true;
            console.error(
                `CDN minifier smoke test failed: ${moduleBundle} requires ${LEAN_CORE_BASENAME} in the same run`
            );
            continue;
        }
        let originalLean;
        let originalModule;
        try {
            originalLean = readOriginal(leanCore);
            originalModule = readOriginal(moduleBundle);
        } catch (error) {
            failed = true;
            console.error(
                `CDN minifier smoke test failed: ${moduleBundle} ${error.message}`
            );
            continue;
        }
        const { beforeErrors, afterErrors } = await smokeModuleTest(
            { core: originalLean, module: originalModule },
            {
                core: readMinified(leanCore),
                module: readMinified(moduleBundle),
            },
            moduleNameForBundle(moduleBundle)
        );
        if (beforeErrors.length > 0) {
            failed = true;
            console.error(
                `CDN minifier smoke test failed: ${moduleBundle} before minification: ${beforeErrors.join(
                    ', '
                )}`
            );
        }
        if (afterErrors.length > 0) {
            failed = true;
            console.error(
                `CDN minifier smoke test failed: ${moduleBundle} after minification: ${afterErrors.join(
                    ', '
                )}`
            );
        }
        if (beforeErrors.length === 0 && afterErrors.length === 0) {
            console.log(
                `CDN minifier smoke test passed: ${moduleBundle} (with ${leanCore} and tracking scenario)`
            );
        }
    }
    return failed ? 1 : 0;
}

if (require.main === module) {
    main(process.argv.slice(2)).then(
        code => process.exit(code),
        error => {
            console.error(
                `CDN minified smoke test could not run: ${error.message}`
            );
            process.exit(1);
        }
    );
}

module.exports = {
    smokeTest,
    smokeModuleTest,
    isLeanCore,
    moduleNameForBundle,
    main,
    undeclaredNames,
    introducedUndeclaredNames,
};
