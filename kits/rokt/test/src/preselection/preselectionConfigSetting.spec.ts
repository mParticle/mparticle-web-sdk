import { describe, it, expect } from 'vitest';
import { parsePreselectionConfigSetting } from '../../../src/preselection/preselectionConfigSetting';
import { PRESELECTION_CONFIG } from '../../../src/preselection/preselectionConfig';

const ACCOUNT_ID = '900001';

const ENTRY = {
  pathname: '/checkout/*/review',
  targetPageIdentifier: 'confirmation_page',
  attributeKeys: ['email', 'firstname', 'showPlacement'],
  optionalAttributeKeys: ['firstname'],
  dispatchDelayMs: 20000,
  preselectAttributeDefaults: { showPlacement: 'rokt' },
};

// ENTRY without its defaults, for the older preselectAttributeOverrides name.
const BARE_ENTRY = {
  pathname: ENTRY.pathname,
  targetPageIdentifier: ENTRY.targetPageIdentifier,
  attributeKeys: ENTRY.attributeKeys,
  optionalAttributeKeys: ENTRY.optionalAttributeKeys,
  dispatchDelayMs: ENTRY.dispatchDelayMs,
};

const buildSetting = (entries: unknown[], schemaVersion: unknown = 1): string =>
  JSON.stringify({ schemaVersion, entries });

describe('parsePreselectionConfigSetting', () => {
  it('parses every field and scopes each entry to the connection account', () => {
    expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([ENTRY]))).toEqual({
      entries: [{ accountId: ACCOUNT_ID, ...ENTRY }],
    });
  });

  it('omits optional fields the entry leaves out', () => {
    const entry = { pathname: '/cart/review', targetPageIdentifier: 'photo', attributeKeys: ['emailsha256'] };

    expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([entry]))).toEqual({
      entries: [{ accountId: ACCOUNT_ID, ...entry }],
    });
  });

  it('unescapes &quot; the way the other kit JSON settings arrive', () => {
    const escaped = buildSetting([ENTRY]).replace(/"/g, '&quot;');

    expect(parsePreselectionConfigSetting(ACCOUNT_ID, escaped)).toEqual({
      entries: [{ accountId: ACCOUNT_ID, ...ENTRY }],
    });
  });

  it('accepts an entry whose accountId matches the connection', () => {
    expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([{ ...ENTRY, accountId: ACCOUNT_ID }]))).toEqual({
      entries: [{ accountId: ACCOUNT_ID, ...ENTRY }],
    });
  });

  it('parses identityKeys alongside a default on a different key', () => {
    const entry = { ...ENTRY, identityKeys: ['email'] };

    expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([entry]))).toEqual({
      entries: [{ accountId: ACCOUNT_ID, ...entry }],
    });
  });

  it('reads the older preselectAttributeOverrides name as defaults', () => {
    const entry = { ...BARE_ENTRY, preselectAttributeOverrides: { showPlacement: 'rokt' } };

    expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([entry]))).toEqual({
      entries: [{ accountId: ACCOUNT_ID, ...BARE_ENTRY, preselectAttributeDefaults: { showPlacement: 'rokt' } }],
    });
  });

  it('keeps the entry and drops an older-name value the released kit accepted but a default may not take', () => {
    const attributeKeys = [...BARE_ENTRY.attributeKeys, 'emailsha256', 'customerid', 'CustomerId'];
    const entry = {
      ...BARE_ENTRY,
      attributeKeys,
      identityKeys: ['customerid'],
      preselectAttributeOverrides: {
        showPlacement: 'rokt',
        firstname: '',
        email: 'x',
        emailsha256: 'y',
        CustomerId: 'z',
      },
    };

    expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([entry]))).toEqual({
      entries: [
        {
          accountId: ACCOUNT_ID,
          ...BARE_ENTRY,
          attributeKeys,
          identityKeys: ['customerid'],
          preselectAttributeDefaults: { showPlacement: 'rokt' },
        },
      ],
    });
  });

  it('parses checkoutStepIntent', () => {
    const entry = { ...ENTRY, checkoutStepIntent: true };

    expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([entry]))).toEqual({
      entries: [{ accountId: ACCOUNT_ID, ...entry }],
    });
  });

  it('parses intentSelectors with either or both kinds', () => {
    const both = { ...ENTRY, intentSelectors: { commit: ['button.place-order'], checkoutStep: ['#to-checkout'] } };
    const commitOnly = {
      ...ENTRY,
      targetPageIdentifier: 'other_page',
      intentSelectors: { commit: ['[data-test-id="submit"]'] },
    };

    expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([both, commitOnly]))).toEqual({
      entries: [
        { accountId: ACCOUNT_ID, ...both },
        { accountId: ACCOUNT_ID, ...commitOnly },
      ],
    });
  });

  it('ignores an intentSelectors kind this kit does not know when a known kind is set', () => {
    const entry = { ...ENTRY, intentSelectors: { commit: ['#buy'], cart: [1] } };

    expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([entry]))).toEqual({
      entries: [{ accountId: ACCOUNT_ID, ...entry }],
    });
  });

  it('parses intentLabels, ignoring a kind this kit does not know', () => {
    const entry = {
      ...ENTRY,
      intentLabels: { commit: ['Book now', 'Buy', 'Buy for $5', "Let's go", 'Save and Buy'], checkoutStep: [1] },
    };

    expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([entry]))).toEqual({
      entries: [{ accountId: ACCOUNT_ID, ...entry }],
    });
  });

  it('rejects a label that arrived HTML-escaped rather than letting it silently never match', () => {
    const entry = { ...ENTRY, intentLabels: { commit: ['Save and Buy'] } };
    const setting = buildSetting([entry]).replace('Save and Buy', 'Save &amp; Buy').replace(/"/g, '&quot;');

    expect(parsePreselectionConfigSetting(ACCOUNT_ID, setting)).toEqual({ error: 'entry 1 intentLabels' });
    expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([entry]).replace(/"/g, '&quot;'))).toEqual({
      entries: [{ accountId: ACCOUNT_ID, ...entry }],
    });
  });

  it('keeps a selector the browser could not parse, since it is skipped when a click is matched', () => {
    const entry = { ...ENTRY, intentSelectors: { commit: ['button[['] } };

    expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([entry]))).toEqual({
      entries: [{ accountId: ACCOUNT_ID, ...entry }],
    });
  });

  it('parses the hosts an entry runs on', () => {
    const entry = { ...ENTRY, hosts: ['shop.example.test', 'www.shop.example.test'] };

    expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([entry]))).toEqual({
      entries: [{ accountId: ACCOUNT_ID, ...entry }],
    });
  });

  it('parses triggerEventNames', () => {
    const entry = { ...ENTRY, triggerEventNames: ['Ready to Checkout'] };

    expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([entry]))).toEqual({
      entries: [{ accountId: ACCOUNT_ID, ...entry }],
    });
  });

  it('parses pathnames', () => {
    const entry = { ...ENTRY, pathname: '/checkout', pathnames: ['/checkout/payment', '/checkout/*/review'] };

    expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([entry]))).toEqual({
      entries: [{ accountId: ACCOUNT_ID, ...entry }],
    });
  });

  it.each([true, false])('parses the boolean route-release flag %s', (releaseHoldOnRouteChange) => {
    const entry = { ...ENTRY, releaseHoldOnRouteChange };
    expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([entry]))).toEqual({
      entries: [{ accountId: ACCOUNT_ID, ...entry }],
    });
  });

  it.each(['true', 1, null, [], {}])('rejects a non-boolean route-release flag %j', (releaseHoldOnRouteChange) => {
    expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([ENTRY, { ...ENTRY, releaseHoldOnRouteChange }]))).toEqual({
      error: 'entry 2 releaseHoldOnRouteChange',
    });
  });

  it.each([true, false])('parses the boolean cart-intent flag %s', (cartIntent) => {
    const entry = { ...ENTRY, cartIntent };
    expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([entry]))).toEqual({
      entries: [{ accountId: ACCOUNT_ID, ...entry }],
    });
  });

  it('leaves cartIntent off an entry that omits it', () => {
    const result = parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([ENTRY]));
    expect('entries' in result && result.entries[0]).not.toHaveProperty('cartIntent');
  });

  it.each(['true', 1, null, [], {}])('rejects a non-boolean cart-intent flag %j', (cartIntent) => {
    expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([{ ...ENTRY, cartIntent }]))).toEqual({
      error: 'entry 1 cartIntent',
    });
  });

  it('parses the cart attribute on a cartIntent entry', () => {
    const entry = { ...ENTRY, cartIntent: true, cartUserAttribute: 'cartItems' };
    expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([entry]))).toEqual({
      entries: [{ accountId: ACCOUNT_ID, ...entry }],
    });
  });

  it.each([
    ['without cartIntent', {}],
    ['with cartIntent false', { cartIntent: false }],
  ])('ignores the cart attribute on an entry %s, and keeps the rest of the entry', (_, fields) => {
    const entry = { ...ENTRY, ...fields };
    expect(
      parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([{ ...entry, cartUserAttribute: 'cartItems' }])),
    ).toEqual({ entries: [{ accountId: ACCOUNT_ID, ...entry }] });
  });

  it('parses the attribute that names the target page', () => {
    const entry = { ...ENTRY, targetPageIdentifierAttribute: 'pageGroup' };
    expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([entry]))).toEqual({
      entries: [{ accountId: ACCOUNT_ID, ...entry }],
    });
  });

  describe('alternateTargetPageIdentifiers', () => {
    const ALTERNATES = {
      byPaymentPick: { card: 'paid_page', paypal: 'paid_page' },
      byHostname: { 'shop.example.com': 'shop_page' },
      byClientType: { MobileWeb: 'mobile_page' },
    };

    it('parses the alternate target pages and drops keys it does not know', () => {
      const entry = { ...ENTRY, alternateTargetPageIdentifiers: { ...ALTERNATES, byLater: { x: 'y' } } };
      expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([entry]))).toEqual({
        entries: [{ accountId: ACCOUNT_ID, ...ENTRY, alternateTargetPageIdentifiers: ALTERNATES }],
      });
    });

    it('parses one map on its own', () => {
      const alternateTargetPageIdentifiers = { byPaymentPick: { apple_pay: 'paid_page' } };
      expect(
        parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([{ ...ENTRY, alternateTargetPageIdentifiers }])),
      ).toEqual({ entries: [{ accountId: ACCOUNT_ID, ...ENTRY, alternateTargetPageIdentifiers }] });
    });

    it.each([
      ['a string', 'paid_page'],
      ['an array', ['paid_page']],
      ['no map', {}],
      ['only unknown keys', { byLater: { x: 'y' } }],
      ['an empty map', { byPaymentPick: {} }],
      ['an unknown payment family', { byPaymentPick: { bitcoin: 'paid_page' } }],
      ['a host not in lower case', { byHostname: { 'Shop.example.com': 'shop_page' } }],
      ['an unknown device', { byClientType: { Tablet: 'tablet_page' } }],
      ['an empty identifier', { byPaymentPick: { card: '' } }],
      ['an identifier with a space', { byPaymentPick: { card: 'paid page' } }],
      ['an identifier with a control character', { byPaymentPick: { card: 'paid\u0007page' } }],
      ['an identifier that is not a string', { byPaymentPick: { card: 1 } }],
      ['one valid map beside an invalid one', { byPaymentPick: { card: 'paid_page' }, byClientType: { Tablet: 'x' } }],
    ])('rejects %s', (_, alternateTargetPageIdentifiers) => {
      expect(
        parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([{ ...ENTRY, alternateTargetPageIdentifiers }])),
      ).toEqual({ error: 'entry 1 alternateTargetPageIdentifiers' });
    });

    it('rejects an entry that also names targetPageIdentifierAttribute', () => {
      const entry = {
        ...ENTRY,
        targetPageIdentifierAttribute: 'pageGroup',
        alternateTargetPageIdentifiers: ALTERNATES,
      };
      expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([entry]))).toEqual({
        error: 'entry 1 alternateTargetPageIdentifiers',
      });
    });

    it.each([
      ["another entry's targetPageIdentifier", { pathname: '/other', targetPageIdentifier: 'paid_page' }],
      [
        "another entry's alternate",
        {
          pathname: '/other',
          targetPageIdentifier: 'other_page',
          alternateTargetPageIdentifiers: { byClientType: { DesktopWeb: 'paid_page' } },
        },
      ],
    ])('rejects a setting where an alternate is %s', (_, other) => {
      const entries = [
        { ...ENTRY, alternateTargetPageIdentifiers: { byPaymentPick: { card: 'paid_page' } } },
        { ...ENTRY, ...other },
      ];
      expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting(entries))).toEqual({
        error: 'entry 2 targetPageIdentifier',
      });
    });

    it('accepts an alternate equal to its own entry targetPageIdentifier', () => {
      const alternateTargetPageIdentifiers = { byHostname: { 'shop.example.com': ENTRY.targetPageIdentifier } };
      expect(
        parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([{ ...ENTRY, alternateTargetPageIdentifiers }])),
      ).toEqual({ entries: [{ accountId: ACCOUNT_ID, ...ENTRY, alternateTargetPageIdentifiers }] });
    });
  });

  it('trims the attribute that names the target page, so a padded name still finds its value', () => {
    const entry = { ...ENTRY, targetPageIdentifierAttribute: ' pageGroup ' };
    expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([entry]))).toEqual({
      entries: [{ accountId: ACCOUNT_ID, ...entry, targetPageIdentifierAttribute: 'pageGroup' }],
    });
  });

  // The kit never saves these, so a fire recovered after a navigation, and a target call read from saved attributes,
  // could never find the value.
  it.each(['country', 'Language', ' currency ', 'SHIPPINGCOUNTRY', 'totalprice', 'total_time_on_site_ms', ' Total_Time_On_Site_Ms '])(
    'rejects a targetPageIdentifierAttribute %j the kit never persists, in any casing',
    (targetPageIdentifierAttribute) => {
      expect(
        parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([{ ...ENTRY, targetPageIdentifierAttribute }])),
      ).toEqual({ error: 'entry 1 targetPageIdentifierAttribute' });
    },
  );

  // One bad entry rejects the whole setting, so a name accepted before keys were normalized is still accepted.
  it.each(['payment_type', 'Order-ID', 'shipping_country', 'amount'])(
    'still accepts a targetPageIdentifierAttribute %j it accepted before',
    (targetPageIdentifierAttribute) => {
      const entry = { ...ENTRY, targetPageIdentifierAttribute };
      expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([entry]))).toEqual({
        entries: [{ accountId: ACCOUNT_ID, ...entry }],
      });
    },
  );

  // An order or payment key in attributeKeys is kept: the trigger event or the entry's default (a payment pick, say)
  // still supplies it. Only an earlier call's saved value and the user profile never do.
  it('keeps an order or payment key in attributeKeys, with its default', () => {
    const entry = {
      ...ENTRY,
      attributeKeys: [...ENTRY.attributeKeys, 'paymenttype'],
      preselectAttributeDefaults: { showPlacement: 'rokt', paymenttype: { value: 'card', byPaymentPick: { paypal: 'paypal' } } },
    };
    expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([entry]))).toEqual({
      entries: [{ accountId: ACCOUNT_ID, ...entry }],
    });
  });

  it.each(['', '   ', 1, true, null, ['pageGroup'], {}])(
    'rejects a targetPageIdentifierAttribute %j that is not a non-empty string',
    (targetPageIdentifierAttribute) => {
      expect(
        parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([{ ...ENTRY, targetPageIdentifierAttribute }])),
      ).toEqual({ error: 'entry 1 targetPageIdentifierAttribute' });
    },
  );

  it.each(['', 1, true, null, ['cartItems'], {}])(
    'ignores a cart attribute %j that is not a non-empty string on a cartIntent entry',
    (cartUserAttribute) => {
      const entry = { ...ENTRY, cartIntent: true };
      expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([{ ...entry, cartUserAttribute }]))).toEqual({
        entries: [{ accountId: ACCOUNT_ID, ...entry }],
      });
    },
  );

  it.each([
    [{ widenedOptionalAttributeKeys: ['firstname', 'showPlacement'], identityKeys: ['email'] }],
    [{ widenedOptionalAttributeKeys: [] }],
    [{ widenedOptionalAttributeKeys: [], optionalAttributeKeys: ['firstname', 'email'], identityKeys: ['email'] }],
    [{ optionalAttributeKeys: ['firstname', 'email'], identityKeys: ['email'] }],
  ])('parses an entry whose widened keys are absent, empty or clear of identityKeys: %j', (fields) => {
    const entry = { ...ENTRY, ...fields };

    expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([entry]))).toEqual({
      entries: [{ accountId: ACCOUNT_ID, ...entry }],
    });
  });

  it('parses readEmailInput on an entry whose only email key is the hashed one', () => {
    const entry = {
      ...BARE_ENTRY,
      attributeKeys: ['emailsha256'],
      identityKeys: ['emailsha256'],
      readEmailInput: true,
    };
    delete (entry as { optionalAttributeKeys?: string[] }).optionalAttributeKeys;

    expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([entry]))).toEqual({
      entries: [{ accountId: ACCOUNT_ID, ...entry }],
    });
  });

  it('parses identityKeys that are listed in attributeKeys', () => {
    const entry = { ...ENTRY, identityKeys: ['email'] };

    expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([entry]))).toEqual({
      entries: [{ accountId: ACCOUNT_ID, ...entry }],
    });
  });

  it('rejects a second entry with the same targetPageIdentifier and names it', () => {
    const duplicate = { ...ENTRY, pathname: '/cart' };

    expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([ENTRY, duplicate]))).toEqual({
      error: 'entry 2 targetPageIdentifier',
    });
  });

  it('accepts an empty entries list', () => {
    expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([]))).toEqual({ entries: [] });
  });

  it('accepts the largest dispatchDelayMs the server allows', () => {
    expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([{ ...ENTRY, dispatchDelayMs: 60000 }]))).toEqual({
      entries: [{ accountId: ACCOUNT_ID, ...ENTRY, dispatchDelayMs: 60000 }],
    });
  });

  it.each([
    ['malformed JSON', '{"schemaVersion": 1,', 'invalid JSON'],
    ['a non-object payload', '[]', 'not an object'],
    ['an unknown schemaVersion', buildSetting([ENTRY], 2), 'schemaVersion'],
    ['a missing schemaVersion', JSON.stringify({ entries: [ENTRY] }), 'schemaVersion'],
    ['entries that are not an array', JSON.stringify({ schemaVersion: 1, entries: {} }), 'entries'],
  ])('rejects %s', (_label, setting, error) => {
    expect(parsePreselectionConfigSetting(ACCOUNT_ID, setting)).toEqual({ error });
  });

  it.each([
    ['a non-object entry', 'entry', 'not an object'],
    ['another account', { ...ENTRY, accountId: 'some-other-account' }, 'accountId'],
    ['a pathname without a leading slash', { ...ENTRY, pathname: 'checkout' }, 'pathname'],
    ['a missing pathname', { ...ENTRY, pathname: undefined }, 'pathname'],
    ['empty pathnames', { ...ENTRY, pathnames: [] }, 'pathnames'],
    ['a pathnames entry without a leading slash', { ...ENTRY, pathnames: ['checkout'] }, 'pathnames'],
    ['an empty pathnames entry', { ...ENTRY, pathnames: [''] }, 'pathnames'],
    ['a non-string pathnames entry', { ...ENTRY, pathnames: ['/checkout', 7] }, 'pathnames'],
    ['pathnames that are not an array', { ...ENTRY, pathnames: '/checkout' }, 'pathnames'],
    ['a null pathnames', { ...ENTRY, pathnames: null }, 'pathnames'],
    ['an empty targetPageIdentifier', { ...ENTRY, targetPageIdentifier: '' }, 'targetPageIdentifier'],
    ['no attributeKeys', { ...ENTRY, attributeKeys: [] }, 'attributeKeys'],
    ['a non-string attribute key', { ...ENTRY, attributeKeys: ['email', 7] }, 'attributeKeys'],
    [
      'an optional key outside attributeKeys',
      { ...ENTRY, optionalAttributeKeys: ['lastname'] },
      'optionalAttributeKeys',
    ],
    [
      'a widened optional key outside attributeKeys',
      { ...ENTRY, widenedOptionalAttributeKeys: ['lastname'] },
      'widenedOptionalAttributeKeys',
    ],
    [
      'a non-string widened optional key',
      { ...ENTRY, widenedOptionalAttributeKeys: ['firstname', 7] },
      'widenedOptionalAttributeKeys',
    ],
    [
      'widenedOptionalAttributeKeys that are not an array',
      { ...ENTRY, widenedOptionalAttributeKeys: 'firstname' },
      'widenedOptionalAttributeKeys',
    ],
    [
      'a null widenedOptionalAttributeKeys',
      { ...ENTRY, widenedOptionalAttributeKeys: null },
      'widenedOptionalAttributeKeys',
    ],
    ['an identity key outside attributeKeys', { ...ENTRY, identityKeys: ['lastname'] }, 'identityKeys'],
    ['empty identityKeys', { ...ENTRY, identityKeys: [] }, 'identityKeys'],
    ['a non-string identity key', { ...ENTRY, identityKeys: ['email', 7] }, 'identityKeys'],
    ['identityKeys that are not an array', { ...ENTRY, identityKeys: 'email' }, 'identityKeys'],
    ['a null identityKeys', { ...ENTRY, identityKeys: null }, 'identityKeys'],
    [
      'widenedOptionalAttributeKeys without identityKeys',
      { ...ENTRY, widenedOptionalAttributeKeys: ['showPlacement'] },
      'identityKeys',
    ],
    [
      'an identity key that is optional on a widened entry',
      { ...ENTRY, widenedOptionalAttributeKeys: ['showPlacement'], identityKeys: ['firstname'] },
      'identityKeys',
    ],
    [
      'an identity key optional in another casing on a widened entry',
      {
        ...ENTRY,
        attributeKeys: [...ENTRY.attributeKeys, 'Email'],
        optionalAttributeKeys: ['firstname', 'Email'],
        widenedOptionalAttributeKeys: ['showPlacement'],
        identityKeys: ['email'],
      },
      'identityKeys',
    ],
    [
      'an identity key widened in another casing',
      {
        ...ENTRY,
        attributeKeys: [...ENTRY.attributeKeys, 'Email'],
        widenedOptionalAttributeKeys: ['Email'],
        identityKeys: ['email'],
      },
      'identityKeys',
    ],
    ['empty triggerEventNames', { ...ENTRY, triggerEventNames: [] }, 'triggerEventNames'],
    ['an empty trigger event name', { ...ENTRY, triggerEventNames: [''] }, 'triggerEventNames'],
    ['a non-string trigger event name', { ...ENTRY, triggerEventNames: ['Ready', 7] }, 'triggerEventNames'],
    ['triggerEventNames that are not an array', { ...ENTRY, triggerEventNames: 'Ready' }, 'triggerEventNames'],
    ['a negative dispatchDelayMs', { ...ENTRY, dispatchDelayMs: -1 }, 'dispatchDelayMs'],
    ['a decimal dispatchDelayMs', { ...ENTRY, dispatchDelayMs: 1500.5 }, 'dispatchDelayMs'],
    ['a dispatchDelayMs above the limit', { ...ENTRY, dispatchDelayMs: 60001 }, 'dispatchDelayMs'],
    ['a string dispatchDelayMs', { ...ENTRY, dispatchDelayMs: '20000' }, 'dispatchDelayMs'],
    ['a null dispatchDelayMs', { ...ENTRY, dispatchDelayMs: null }, 'dispatchDelayMs'],
    [
      'an older-name key outside attributeKeys',
      { ...BARE_ENTRY, preselectAttributeOverrides: { other: 'x' } },
      'preselectAttributeOverrides',
    ],
    [
      'a non-string older-name value',
      { ...BARE_ENTRY, preselectAttributeOverrides: { showPlacement: true } },
      'preselectAttributeOverrides',
    ],
    [
      'an older-name value on a declared identity key',
      { ...BARE_ENTRY, identityKeys: ['email'], preselectAttributeOverrides: { email: 'x' } },
      'preselectAttributeOverrides',
    ],
    ['a list as intentSelectors', { ...ENTRY, intentSelectors: ['button'] }, 'intentSelectors'],
    ['empty intentSelectors', { ...ENTRY, intentSelectors: {} }, 'intentSelectors'],
    ['only an unknown intentSelectors kind', { ...ENTRY, intentSelectors: { wallet: ['button'] } }, 'intentSelectors'],
    ['an empty selector list', { ...ENTRY, intentSelectors: { commit: [] } }, 'intentSelectors'],
    ['a blank selector', { ...ENTRY, intentSelectors: { commit: [' '] } }, 'intentSelectors'],
    ['a non-string selector', { ...ENTRY, intentSelectors: { checkoutStep: [1] } }, 'intentSelectors'],
    [
      'more than 10 selectors for a kind',
      { ...ENTRY, intentSelectors: { commit: Array.from({ length: 11 }, (_, i) => `#b${i}`) } },
      'intentSelectors',
    ],
    ['a selector over 256 characters', { ...ENTRY, intentSelectors: { commit: ['#' + 'a'.repeat(256)] } }, 'intentSelectors'],
    ['a list as intentLabels', { ...ENTRY, intentLabels: ['buy'] }, 'intentLabels'],
    ['intentLabels without commit', { ...ENTRY, intentLabels: { checkoutStep: ['next'] } }, 'intentLabels'],
    ['an empty label list', { ...ENTRY, intentLabels: { commit: [] } }, 'intentLabels'],
    ['a blank label', { ...ENTRY, intentLabels: { commit: [' '] } }, 'intentLabels'],
    ['a non-string label', { ...ENTRY, intentLabels: { commit: [1] } }, 'intentLabels'],
    [
      'more than 10 labels',
      { ...ENTRY, intentLabels: { commit: Array.from({ length: 11 }, (_, i) => `buy ${i}`) } },
      'intentLabels',
    ],
    ['a label over 128 characters', { ...ENTRY, intentLabels: { commit: ['b'.repeat(129)] } }, 'intentLabels'],
    ['a label with &', { ...ENTRY, intentLabels: { commit: ['Save & Buy'] } }, 'intentLabels'],
    ['a label with < or >', { ...ENTRY, intentLabels: { commit: ['buy', 'a<b>'] } }, 'intentLabels'],
    ['a non-ASCII label', { ...ENTRY, intentLabels: { commit: ['R\u00e9server'] } }, 'intentLabels'],
    ['a label with a control character', { ...ENTRY, intentLabels: { commit: ['buy\nnow'] } }, 'intentLabels'],
    [
      'intentLabels on a cartIntent entry',
      { ...ENTRY, cartIntent: true, intentLabels: { commit: ['buy'] } },
      'intentLabels',
    ],
    ['a string as hosts', { ...ENTRY, hosts: 'shop.example.test' }, 'hosts'],
    ['an empty hosts list', { ...ENTRY, hosts: [] }, 'hosts'],
    ['an empty host', { ...ENTRY, hosts: [''] }, 'hosts'],
    ['a host in upper case', { ...ENTRY, hosts: ['Shop.example.test'] }, 'hosts'],
    ['a host with a scheme', { ...ENTRY, hosts: ['https://shop.example.test'] }, 'hosts'],
    ['a host with a port', { ...ENTRY, hosts: ['shop.example.test:8080'] }, 'hosts'],
    ['a host with the default port', { ...ENTRY, hosts: ['shop.example.test:443'] }, 'hosts'],
    ['a host with a path', { ...ENTRY, hosts: ['shop.example.test/checkout'] }, 'hosts'],
    ['a host with a trailing slash', { ...ENTRY, hosts: ['shop.example.test/'] }, 'hosts'],
    ['a host with leading whitespace', { ...ENTRY, hosts: [' shop.example.test'] }, 'hosts'],
    ['a host with trailing whitespace', { ...ENTRY, hosts: ['shop.example.test '] }, 'hosts'],
    ['a host with inner whitespace', { ...ENTRY, hosts: ['shop .example.test'] }, 'hosts'],
    ['a host with userinfo', { ...ENTRY, hosts: ['user@shop.example.test'] }, 'hosts'],
    ['a host with a query', { ...ENTRY, hosts: ['shop.example.test?a=1'] }, 'hosts'],
    ['a host with a fragment', { ...ENTRY, hosts: ['shop.example.test#frag'] }, 'hosts'],
    ['a host with an empty DNS label', { ...ENTRY, hosts: ['shop..example.test'] }, 'hosts'],
    ['a non-string host', { ...ENTRY, hosts: [1] }, 'hosts'],
    ['a string checkoutStepIntent', { ...ENTRY, checkoutStepIntent: 'true' }, 'checkoutStepIntent'],
    ['a null checkoutStepIntent', { ...ENTRY, checkoutStepIntent: null }, 'checkoutStepIntent'],
    [
      'readEmailInput with no email key',
      { ...BARE_ENTRY, attributeKeys: ['firstname'], readEmailInput: true },
      'readEmailInput',
    ],
    [
      'readEmailInput with only an Email key in another casing',
      { ...BARE_ENTRY, attributeKeys: ['Email', 'emailsha256', 'firstname'], readEmailInput: true },
      'readEmailInput',
    ],
    [
      'an optional hashed email on a readEmailInput entry',
      {
        ...BARE_ENTRY,
        attributeKeys: ['emailsha256', 'firstname'],
        optionalAttributeKeys: ['emailsha256'],
        readEmailInput: true,
      },
      'readEmailInput',
    ],
    [
      'an optional hashed email in another casing on a readEmailInput entry',
      {
        ...BARE_ENTRY,
        attributeKeys: ['emailsha256', 'EmailSha256', 'firstname'],
        optionalAttributeKeys: ['EmailSha256'],
        readEmailInput: true,
      },
      'readEmailInput',
    ],
    [
      'an optional email in another casing on a readEmailInput entry',
      {
        ...BARE_ENTRY,
        attributeKeys: ['email', 'Email', 'firstname'],
        optionalAttributeKeys: ['Email'],
        readEmailInput: true,
      },
      'readEmailInput',
    ],
    [
      'an email default on a readEmailInput entry',
      { ...ENTRY, readEmailInput: true, preselectAttributeDefaults: { email: 'x' } },
      'readEmailInput',
    ],
    [
      'an older-name email value on a readEmailInput entry',
      { ...BARE_ENTRY, readEmailInput: true, preselectAttributeOverrides: { email: 'x' } },
      'readEmailInput',
    ],
    ['null defaults', { ...ENTRY, preselectAttributeDefaults: null }, 'preselectAttributeDefaults'],
    ['a null older-name value', { ...BARE_ENTRY, preselectAttributeOverrides: null }, 'preselectAttributeOverrides'],
    [
      'both names at once',
      { ...ENTRY, preselectAttributeOverrides: { showPlacement: 'rokt' } },
      'preselectAttributeDefaults',
    ],
    ['defaults that are not an object', { ...ENTRY, preselectAttributeDefaults: ['x'] }, 'preselectAttributeDefaults'],
    [
      'a default key outside attributeKeys',
      { ...ENTRY, preselectAttributeDefaults: { other: 'x' } },
      'preselectAttributeDefaults',
    ],
    [
      'a non-string default value',
      { ...ENTRY, preselectAttributeDefaults: { firstname: false } },
      'preselectAttributeDefaults',
    ],
    [
      'a default on a declared identity key',
      { ...ENTRY, identityKeys: ['email'], preselectAttributeDefaults: { email: 'x' } },
      'preselectAttributeDefaults',
    ],
  ])('rejects the whole setting for %s and names the entry and field', (_label, badEntry, field) => {
    expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([ENTRY, badEntry]))).toEqual({
      error: `entry 2 ${field}`,
    });
  });

  describe('preselectAttributeDefaults', () => {
    const DEFAULTS_ENTRY = {
      ...ENTRY,
      attributeKeys: [...ENTRY.attributeKeys, 'placementType', 'segment', 'experience', 'payment_Type'],
    };

    it('parses a plain value and each field of a default object', () => {
      const preselectAttributeDefaults = {
        placementType: 'overlay',
        segment: { value: 'standard', byClientType: { DesktopWeb: 'corporate', MobileWeb: 'skip' } },
        experience: { byHostname: { 'shop.example.com': 'alternate' }, skipRemembered: true, skipValues: ['none'] },
      };

      expect(
        parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([{ ...DEFAULTS_ENTRY, preselectAttributeDefaults }])),
      ).toEqual({ entries: [{ accountId: ACCOUNT_ID, ...DEFAULTS_ENTRY, preselectAttributeDefaults }] });
    });

    it('parses a default that fills only from the payment family the shopper picked', () => {
      const preselectAttributeDefaults = {
        placementType: { byPaymentPick: { paypal: 'PayPal', apple_pay: 'applepay' }, matchGroups: [['PayPal', 'paypal']] },
      };

      expect(
        parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([{ ...DEFAULTS_ENTRY, preselectAttributeDefaults }])),
      ).toEqual({ entries: [{ accountId: ACCOUNT_ID, ...DEFAULTS_ENTRY, preselectAttributeDefaults }] });
    });

    it("accepts skipValues beside a device's skip, which fills nothing", () => {
      const preselectAttributeDefaults = {
        placementType: { value: 'overlay', byClientType: { MobileWeb: 'skip' }, skipValues: ['skip', 'embed'] },
      };

      expect(
        parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([{ ...DEFAULTS_ENTRY, preselectAttributeDefaults }])),
      ).toEqual({ entries: [{ accountId: ACCOUNT_ID, ...DEFAULTS_ENTRY, preselectAttributeDefaults }] });
    });

    it('parses matchGroups beside a value by device', () => {
      const preselectAttributeDefaults = {
        segment: {
          byClientType: { DesktopWeb: 'goldcard', MobileWeb: 'acmepay' },
          matchGroups: [
            ['goldcard', 'bluecard'],
            ['acmepay', 'acmepay|loyalty'],
          ],
        },
      };

      expect(
        parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([{ ...DEFAULTS_ENTRY, preselectAttributeDefaults }])),
      ).toEqual({ entries: [{ accountId: ACCOUNT_ID, ...DEFAULTS_ENTRY, preselectAttributeDefaults }] });
    });

    it('parses matchPaymentFamily beside a fill from the payment pick', () => {
      const preselectAttributeDefaults = {
        placementType: { value: 'Credit Card', byPaymentPick: { apple_pay: 'apple pay' }, matchPaymentFamily: true },
      };

      expect(
        parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([{ ...DEFAULTS_ENTRY, preselectAttributeDefaults }])),
      ).toEqual({ entries: [{ accountId: ACCOUNT_ID, ...DEFAULTS_ENTRY, preselectAttributeDefaults }] });
    });

    it('parses matchUnsent beside a value and its match groups', () => {
      const preselectAttributeDefaults = {
        segment: { value: 'goldcard', matchUnsent: true, matchGroups: [['goldcard', 'bluecard']] },
        placementType: { value: 'Credit Card', matchUnsent: false, matchPaymentFamily: true },
      };

      expect(
        parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([{ ...DEFAULTS_ENTRY, preselectAttributeDefaults }])),
      ).toEqual({ entries: [{ accountId: ACCOUNT_ID, ...DEFAULTS_ENTRY, preselectAttributeDefaults }] });
    });

    it('accepts matchGroups that leave the filled value out of every group', () => {
      const preselectAttributeDefaults = { segment: { value: 'standard', matchGroups: [['goldcard', 'bluecard']] } };

      expect(
        parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([{ ...DEFAULTS_ENTRY, preselectAttributeDefaults }])),
      ).toEqual({ entries: [{ accountId: ACCOUNT_ID, ...DEFAULTS_ENTRY, preselectAttributeDefaults }] });
    });

    it('parses the values a default carries from the last arrival', () => {
      const preselectAttributeDefaults = {
        payment_Type: { value: 'visa', byLastArrival: ['visa', 'amex', 'store card'] },
      };

      expect(
        parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([{ ...DEFAULTS_ENTRY, preselectAttributeDefaults }])),
      ).toEqual({ entries: [{ accountId: ACCOUNT_ID, ...DEFAULTS_ENTRY, preselectAttributeDefaults }] });
    });

    const pageDefault = (byPageValue: unknown, skipValues?: string[]) => ({
      segment: { value: 'r', byPageValue, ...(skipValues ? { skipValues } : {}) },
    });
    const PAGE_ATTRIBUTE = { selector: '#site-theme', attribute: 'data-theme', values: { gray: 'g' } };
    const attributeDefault = (byPageAttribute: unknown, skipValues?: string[]) => ({
      segment: { value: 'r', byPageAttribute, ...(skipValues ? { skipValues } : {}) },
    });

    it('parses a value mapped from the page beside the value it falls back to', () => {
      const preselectAttributeDefaults = {
        segment: {
          value: 'registered',
          byPageValue: { path: 'siteData.visitor.status', values: { guest: 'guest', 'not signed in': 'guest' } },
        },
      };

      expect(
        parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([{ ...DEFAULTS_ENTRY, preselectAttributeDefaults }])),
      ).toEqual({ entries: [{ accountId: ACCOUNT_ID, ...DEFAULTS_ENTRY, preselectAttributeDefaults }] });
    });

    it('parses a value mapped from an element attribute beside the value it falls back to', () => {
      const preselectAttributeDefaults = {
        segment: {
          value: 'red',
          byPageAttribute: { selector: '#site-theme', attribute: 'data-theme', values: { gray: 'gray', red: 'red' } },
        },
      };

      expect(
        parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([{ ...DEFAULTS_ENTRY, preselectAttributeDefaults }])),
      ).toEqual({ entries: [{ accountId: ACCOUNT_ID, ...DEFAULTS_ENTRY, preselectAttributeDefaults }] });
    });

    it('accepts a field it does not know inside a default, so a later kit can add one', () => {
      const preselectAttributeDefaults = { placementType: { value: 'overlay', byPathname: { '/a': 'embed' } } };

      expect(
        parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([{ ...DEFAULTS_ENTRY, preselectAttributeDefaults }])),
      ).toEqual({ entries: [{ accountId: ACCOUNT_ID, ...DEFAULTS_ENTRY, preselectAttributeDefaults }] });
    });

    it.each([
      ['defaults that are not an object', ['overlay']],
      ['a null defaults', null],
      ['a key outside attributeKeys', { lastname: 'x' }],
      ['an empty value', { placementType: '' }],
      ['a non-string value', { placementType: true }],
      ['a null value', { placementType: null }],
      ['an object with nothing to fill', { placementType: { skipRemembered: true } }],
      ['an empty value field', { placementType: { value: '' } }],
      ['an unknown client type', { placementType: { byClientType: { TabletWeb: 'overlay' } } }],
      ['an empty client type value', { placementType: { byClientType: { MobileWeb: '' } } }],
      ['a byClientType that is not an object', { placementType: { byClientType: 'overlay' } }],
      ['a host in upper case', { placementType: { byHostname: { 'Shop.example.com': 'overlay' } } }],
      ['an empty host', { placementType: { byHostname: { '': 'overlay' } } }],
      ['a non-string host value', { placementType: { byHostname: { 'shop.example.com': 1 } } }],
      ['a byPaymentPick that is not an object', { placementType: { byPaymentPick: 'PayPal' } }],
      ['an empty byPaymentPick', { placementType: { byPaymentPick: {} } }],
      ['a payment family the kit does not know', { placementType: { byPaymentPick: { bitcoin: 'crypto' } } }],
      ['an empty payment pick value', { placementType: { byPaymentPick: { paypal: '' } } }],
      ['a non-string payment pick value', { placementType: { byPaymentPick: { paypal: 1 } } }],
      ['a byLastArrival that is not an array', { payment_Type: { value: 'visa', byLastArrival: 'amex' } }],
      ['an empty byLastArrival', { payment_Type: { value: 'visa', byLastArrival: [] } }],
      ['an empty byLastArrival value', { payment_Type: { value: 'visa', byLastArrival: [''] } }],
      ['a non-string byLastArrival value', { payment_Type: { value: 'visa', byLastArrival: [1] } }],
      ['byLastArrival with nothing else to fill', { payment_Type: { byLastArrival: ['amex'] } }],
      [
        'a skip value the default carries from the last arrival',
        { payment_Type: { value: 'visa', byLastArrival: ['amex'], skipValues: ['AMEX'] } },
      ],
      [
        'byLastArrival on a key that names no payment method',
        { placementType: { value: 'visa', byLastArrival: ['amex'] } },
      ],
      ['a matchPaymentFamily that is not a boolean', { placementType: { value: 'overlay', matchPaymentFamily: 'yes' } }],
      ['a matchUnsent that is not a boolean', { placementType: { value: 'overlay', matchUnsent: 'yes' } }],
      ['matchUnsent with nothing to fill', { placementType: { matchUnsent: true } }],
      [
        'matchUnsent beside matchPaymentFamily',
        { placementType: { value: 'Credit Card', matchUnsent: true, matchPaymentFamily: true } },
      ],
      [
        'a skip value the default fills on a payment pick',
        { placementType: { value: 'visa', byPaymentPick: { paypal: 'PayPal' }, skipValues: ['paypal'] } },
      ],
      ['a non-boolean skipRemembered', { placementType: { value: 'overlay', skipRemembered: 'true' } }],
      ['skipValues that are not an array', { placementType: { value: 'overlay', skipValues: 'embed' } }],
      ['empty skipValues', { placementType: { value: 'overlay', skipValues: [] } }],
      ['an empty skip value', { placementType: { value: 'overlay', skipValues: [''] } }],
      ['a non-string skip value', { placementType: { value: 'overlay', skipValues: [true] } }],
      ['skipValues with nothing to fill', { placementType: { skipValues: ['embed'] } }],
      ['a skip value the default fills', { placementType: { value: 'embed', skipValues: ['EMBED'] } }],
      [
        'a skip value the default fills on a device',
        { placementType: { value: 'overlay', byClientType: { MobileWeb: 'embed' }, skipValues: ['embed'] } },
      ],
      ['a plain skip fill it also skips', { placementType: { value: 'skip', skipValues: ['skip'] } }],
      [
        'a host skip fill it also skips',
        { placementType: { value: 'overlay', byHostname: { 'shop.example.com': 'skip' }, skipValues: ['SKIP'] } },
      ],
      [
        'a skip value the default fills on a host',
        { placementType: { value: 'overlay', byHostname: { 'shop.example.com': 'embed' }, skipValues: ['embed'] } },
      ],
      ['matchGroups that are not an array', { segment: { value: 'goldcard', matchGroups: 'goldcard' } }],
      ['empty matchGroups', { segment: { value: 'goldcard', matchGroups: [] } }],
      ['a match group that is not an array', { segment: { value: 'goldcard', matchGroups: ['goldcard'] } }],
      ['a match group of one value', { segment: { value: 'goldcard', matchGroups: [['goldcard']] } }],
      ['an empty match value', { segment: { value: 'goldcard', matchGroups: [['goldcard', '']] } }],
      ['a non-string match value', { segment: { value: 'goldcard', matchGroups: [['goldcard', 1]] } }],
      [
        'a value in two match groups',
        { segment: { value: 'goldcard', matchGroups: [['goldcard', 'bluecard'], ['bluecard', 'acmepay']] } },
      ],
      ['a value twice in one match group', { segment: { value: 'goldcard', matchGroups: [['goldcard', 'goldcard']] } }],
      [
        'a match value the default skips',
        { segment: { value: 'goldcard', skipValues: ['NONE'], matchGroups: [['goldcard', 'none']] } },
      ],
      [
        'more than 50 match values',
        {
          segment: {
            value: 'card0',
            matchGroups: Array.from({ length: 17 }, (_, group) => [0, 1, 2].map((index) => `card${group * 3 + index}`)),
          },
        },
      ],
      ['a page value with nothing else to fill', { segment: { byPageValue: { path: 'a.b', values: { guest: 'g' } } } }],
      ['a page value that is not an object', pageDefault('a.b')],
      ['a page path that is not a string', pageDefault({ path: 1, values: { guest: 'g' } })],
      ['a __proto__ page path', pageDefault({ path: 'a.__proto__.b', values: { guest: 'g' } })],
      ['a constructor page path', pageDefault({ path: 'a.constructor', values: { guest: 'g' } })],
      ['a prototype page path', pageDefault({ path: 'a.prototype.b', values: { guest: 'g' } })],
      ['a page path with an empty segment', pageDefault({ path: 'a..b', values: { guest: 'g' } })],
      ['a page path over eight segments', pageDefault({ path: 'a.b.c.d.e.f.g.h.i', values: { guest: 'g' } })],
      ['page values that are not an object', pageDefault({ path: 'a.b', values: ['guest'] })],
      ['empty page values', pageDefault({ path: 'a.b', values: {} })],
      ['a page value key in upper case', pageDefault({ path: 'a.b', values: { Guest: 'g' } })],
      ['a page value key with spaces around it', pageDefault({ path: 'a.b', values: { ' guest': 'g' } })],
      ['an empty page value key', pageDefault({ path: 'a.b', values: { '': 'g' } })],
      ['an empty page fill', pageDefault({ path: 'a.b', values: { guest: '' } })],
      ['a non-string page fill', pageDefault({ path: 'a.b', values: { guest: 1 } })],
      ['a skip value the default fills from the page', pageDefault({ path: 'a.b', values: { guest: 'g' } }, ['G'])],
      ['a page attribute with nothing else to fill', { segment: { byPageAttribute: PAGE_ATTRIBUTE } }],
      ['a page attribute that is not an object', attributeDefault('#site-theme')],
      ['a page attribute selector that does not parse', attributeDefault({ ...PAGE_ATTRIBUTE, selector: 'div[' })],
      ['an empty page attribute selector', attributeDefault({ ...PAGE_ATTRIBUTE, selector: '' })],
      ['a page attribute outside data-*', attributeDefault({ ...PAGE_ATTRIBUTE, attribute: 'value' })],
      ['a page attribute name in upper case', attributeDefault({ ...PAGE_ATTRIBUTE, attribute: 'data-Theme' })],
      ['empty page attribute values', attributeDefault({ ...PAGE_ATTRIBUTE, values: {} })],
      ['a page attribute value key in upper case', attributeDefault({ ...PAGE_ATTRIBUTE, values: { Gray: 'g' } })],
      ['an empty page attribute fill', attributeDefault({ ...PAGE_ATTRIBUTE, values: { gray: '' } })],
      ['a skip value the default fills from a page attribute', attributeDefault(PAGE_ATTRIBUTE, ['G'])],
      ['a default on email', { email: 'x' }],
      ['a default on email in another casing', { EMAIL: 'x' }, ['EMAIL']],
      ['a default on a hashed email', { emailSha256: 'x' }, ['emailSha256']],
    ])('rejects %s', (_label, preselectAttributeDefaults, extraKeys: string[] = []) => {
      const badEntry = {
        ...DEFAULTS_ENTRY,
        attributeKeys: [...DEFAULTS_ENTRY.attributeKeys, ...extraKeys],
        preselectAttributeDefaults,
      };

      expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([ENTRY, badEntry]))).toEqual({
        error: 'entry 2 preselectAttributeDefaults',
      });
    });

    it.each<[string, Record<string, unknown>, string[]]>([
      ['an underscored hashed email', { email_sha256: 'x', segment: 'vip' }, ['email_sha256']],
      ['an underscored hashed email in another casing', { EMAIL_SHA256: 'x', segment: 'vip' }, ['EMAIL_SHA256']],
      ['an encrypted underscored hashed email', { email_sha256enc: 'x', segment: 'vip' }, ['email_sha256enc']],
    ])('drops a default on %s without rejecting the setting', (_label, preselectAttributeDefaults, extraKeys) => {
      const entry = {
        ...DEFAULTS_ENTRY,
        attributeKeys: [...DEFAULTS_ENTRY.attributeKeys, ...extraKeys],
        preselectAttributeDefaults,
      };

      expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([entry]))).toEqual({
        entries: [{ accountId: ACCOUNT_ID, ...entry, preselectAttributeDefaults: { segment: 'vip' } }],
      });
    });

    it('rejects a default on a declared identity key in any casing', () => {
      const badEntry = {
        ...DEFAULTS_ENTRY,
        attributeKeys: [...DEFAULTS_ENTRY.attributeKeys, 'customerid', 'CustomerId'],
        identityKeys: ['customerid'],
        preselectAttributeDefaults: { CustomerId: 'x' },
      };

      expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([badEntry]))).toEqual({
        error: 'entry 1 preselectAttributeDefaults',
      });
    });

    it('checks a default under the older name by the same rules, and names that field', () => {
      const badEntry = {
        ...BARE_ENTRY,
        attributeKeys: [...BARE_ENTRY.attributeKeys, 'placementType'],
        preselectAttributeOverrides: { placementType: { byClientType: { TabletWeb: 'overlay' } } },
      };

      expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([badEntry]))).toEqual({
        error: 'entry 1 preselectAttributeOverrides',
      });
    });
  });

  it('rejects a dispatchDelayMs that JSON.parse reads as Infinity', () => {
    const setting = buildSetting([{ ...ENTRY, dispatchDelayMs: 0 }]).replace(
      '"dispatchDelayMs":0',
      '"dispatchDelayMs":1e400',
    );

    expect(parsePreselectionConfigSetting(ACCOUNT_ID, setting)).toEqual({ error: 'entry 1 dispatchDelayMs' });
  });

  describe('targetPagePathnames', () => {
    const BLANK_ONLY_ENTRY = {
      pathname: '/checkout/payment',
      targetPageIdentifier: 'checkout/complete',
      targetPagePathnames: ['/checkout/complete', '/checkout/*/thank-you', '/Order/Confirmation'],
      targetPageId: 'page-confirm-1',
      hosts: ['shop.example.com', 'checkout.example.com', 'store.example.net'],
      attributeKeys: ['email', 'firstname'],
    };

    const buildPathnameTargetsSetting = (pathnameTargets: unknown, entries: unknown[] = []): string =>
      JSON.stringify({ schemaVersion: 1, entries, pathnameTargets });

    it('parses an entry in pathnameTargets with targetPagePathnames, hosts and targetPageId', () => {
      expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildPathnameTargetsSetting([BLANK_ONLY_ENTRY]))).toEqual({
        entries: [],
        pathnameTargets: [{ accountId: ACCOUNT_ID, ...BLANK_ONLY_ENTRY }],
      });
    });

    it('parses ordinary entries alongside pathnameTargets in the same setting', () => {
      expect(
        parsePreselectionConfigSetting(ACCOUNT_ID, buildPathnameTargetsSetting([BLANK_ONLY_ENTRY], [ENTRY])),
      ).toEqual({
        entries: [{ accountId: ACCOUNT_ID, ...ENTRY }],
        pathnameTargets: [{ accountId: ACCOUNT_ID, ...BLANK_ONLY_ENTRY }],
      });
    });

    it.each([
      ['null', null],
      ['object', {}],
      ['string', 'invalid'],
      ['number', 1],
    ])('rejects non-array pathnameTargets (%s)', (_label, pathnameTargets) => {
      expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildPathnameTargetsSetting(pathnameTargets))).toEqual({
        error: 'pathnameTargets',
      });
    });

    it('rejects a pathnameTargets entry without targetPagePathnames', () => {
      const withoutPathnames = { ...BLANK_ONLY_ENTRY };
      delete (withoutPathnames as Record<string, unknown>).targetPagePathnames;

      expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildPathnameTargetsSetting([withoutPathnames]))).toEqual({
        error: 'pathnameTarget 1 targetPagePathnames',
      });
    });

    it('rejects targetPagePathnames without hosts', () => {
      const withoutHosts = { ...BLANK_ONLY_ENTRY };
      delete (withoutHosts as Record<string, unknown>).hosts;

      expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildPathnameTargetsSetting([withoutHosts]))).toEqual({
        error: 'pathnameTarget 1 hosts',
      });
    });

    it('rejects targetPagePathnames without targetPageId', () => {
      const withoutPageId = { ...BLANK_ONLY_ENTRY };
      delete (withoutPageId as Record<string, unknown>).targetPageId;

      expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildPathnameTargetsSetting([withoutPageId]))).toEqual({
        error: 'pathnameTarget 1 targetPageId',
      });
    });

    it('rejects an entry in entries carrying targetPagePathnames', () => {
      expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([BLANK_ONLY_ENTRY]))).toEqual({
        error: 'entry 1 targetPagePathnames',
      });
    });

    it('rejects an entry in entries carrying targetPageId', () => {
      expect(
        parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([{ ...ENTRY, targetPageId: 'page-confirm-1' }])),
      ).toEqual({
        error: 'entry 1 targetPageId',
      });
    });

    it('rejects an identifier shared between entries and pathnameTargets', () => {
      expect(
        parsePreselectionConfigSetting(
          ACCOUNT_ID,
          buildPathnameTargetsSetting([{ ...BLANK_ONLY_ENTRY, targetPageIdentifier: ENTRY.targetPageIdentifier }], [
            ENTRY,
          ]),
        ),
      ).toEqual({
        error: 'pathnameTarget 1 targetPageIdentifier',
      });

      const entryWithAlternate = {
        ...ENTRY,
        alternateTargetPageIdentifiers: { byHostname: { 'shop.example.com': BLANK_ONLY_ENTRY.targetPageIdentifier } },
      };
      expect(
        parsePreselectionConfigSetting(
          ACCOUNT_ID,
          buildPathnameTargetsSetting([BLANK_ONLY_ENTRY], [entryWithAlternate]),
        ),
      ).toEqual({
        error: 'pathnameTarget 1 targetPageIdentifier',
      });
    });

    it('rejects duplicate targetPageIdentifier across pathnameTargets', () => {
      const second = {
        ...BLANK_ONLY_ENTRY,
        pathname: '/step-b',
        targetPagePathnames: ['/other-confirm'],
      };
      expect(
        parsePreselectionConfigSetting(ACCOUNT_ID, buildPathnameTargetsSetting([BLANK_ONLY_ENTRY, second])),
      ).toEqual({
        error: 'pathnameTarget 2 targetPageIdentifier',
      });
    });

    it.each([
      ['an empty list', []],
      ['not an array', '/checkout/complete'],
      ['root slash', ['/']],
      ['root single-segment wildcard', ['/*']],
      ['root wildcard with trailing slash', ['/*/']],
      ['two-segment all-wildcard', ['/*/*']],
      ['two-segment all-wildcard with trailing slash', ['/*/*/']],
      ['three-segment all-wildcard', ['/*/*/*']],
      ['missing leading slash', ['checkout/complete']],
      ['empty segment', ['/checkout//complete']],
      ['partial-segment wildcard', ['/checkout/order*']],
      ['query string', ['/checkout/complete?ok=1']],
      ['fragment', ['/checkout/complete#done']],
      ['whitespace', ['/checkout/complete page']],
    ])('rejects invalid targetPagePathnames (%s)', (_label, targetPagePathnames) => {
      expect(
        parsePreselectionConfigSetting(
          ACCOUNT_ID,
          buildPathnameTargetsSetting([{ ...BLANK_ONLY_ENTRY, targetPagePathnames }]),
        ),
      ).toEqual({ error: 'pathnameTarget 1 targetPagePathnames' });
    });

    it.each([
      ['trailing wildcard with literal prefix', ['/order-confirmation/*']],
      ['interior wildcard with literal segments', ['/m/appointment/*/details']],
    ])('accepts targetPagePathnames with at least one literal segment (%s)', (_label, targetPagePathnames) => {
      const entry = { ...BLANK_ONLY_ENTRY, targetPagePathnames };
      expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildPathnameTargetsSetting([entry]))).toEqual({
        entries: [],
        pathnameTargets: [{ accountId: ACCOUNT_ID, ...entry }],
      });
    });

    it.each([
      ['trailing slash against bare path', '/checkout', ['/checkout/']],
      ['bare path against trailing slash', '/checkout/', ['/checkout']],
      ['wildcard against literal segment', '/checkout/*', ['/checkout/complete']],
      ['literal segment against wildcard', '/checkout/complete', ['/checkout/*']],
      ['two intersecting wildcards', '/checkout/*/confirm', ['/checkout/us/*']],
    ])('rejects target pattern intersecting same-entry trigger pathname (%s)', (_label, pathname, targetPagePathnames) => {
      expect(
        parsePreselectionConfigSetting(
          ACCOUNT_ID,
          buildPathnameTargetsSetting([{ ...BLANK_ONLY_ENTRY, pathname, targetPagePathnames }]),
        ),
      ).toEqual({ error: 'pathnameTarget 1 targetPagePathnames' });
    });

    it('rejects target pattern intersecting same-entry additional trigger pathnames', () => {
      const entry = {
        ...BLANK_ONLY_ENTRY,
        pathname: '/cart',
        pathnames: ['/checkout/*'],
        targetPagePathnames: ['/checkout/complete'],
      };

      expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildPathnameTargetsSetting([entry]))).toEqual({
        error: 'pathnameTarget 1 targetPagePathnames',
      });
    });

    it.each([
      ['trailing slash against bare path', ['/checkout/'], ['/checkout']],
      ['wildcard against literal segment', ['/checkout/*'], ['/checkout/complete']],
      ['literal segment against wildcard', ['/checkout/complete'], ['/checkout/*']],
      ['two intersecting wildcards', ['/checkout/*/confirm'], ['/checkout/us/*']],
    ])('rejects intersecting target patterns across entries on a shared host (%s)', (_label, first, second) => {
      const entryA = {
        ...BLANK_ONLY_ENTRY,
        pathname: '/step-a',
        targetPageIdentifier: 'confirm_a',
        targetPagePathnames: first,
        hosts: ['shop.example.com'],
      };
      const entryB = {
        ...BLANK_ONLY_ENTRY,
        pathname: '/step-b',
        targetPageIdentifier: 'confirm_b',
        targetPagePathnames: second,
        hosts: ['other.example.com', 'shop.example.com'],
      };

      expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildPathnameTargetsSetting([entryA, entryB]))).toEqual({
        error: 'pathnameTarget 2 targetPagePathnames',
      });
    });

    it('accepts intersecting target patterns across entries on disjoint hosts', () => {
      const entryA = {
        ...BLANK_ONLY_ENTRY,
        pathname: '/step-a',
        targetPageIdentifier: 'confirm_a',
        targetPagePathnames: ['/checkout/*'],
        hosts: ['shop-a.example.com'],
      };
      const entryB = {
        ...BLANK_ONLY_ENTRY,
        pathname: '/step-b',
        targetPageIdentifier: 'confirm_b',
        targetPagePathnames: ['/checkout/complete'],
        hosts: ['shop-b.example.com'],
      };

      expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildPathnameTargetsSetting([entryA, entryB]))).toEqual({
        entries: [],
        pathnameTargets: [
          { accountId: ACCOUNT_ID, ...entryA },
          { accountId: ACCOUNT_ID, ...entryB },
        ],
      });
    });

    it('rejects combining targetPagePathnames with targetPageIdentifierAttribute', () => {
      const entry = {
        ...BLANK_ONLY_ENTRY,
        targetPageIdentifierAttribute: 'pageGroup',
      };

      expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildPathnameTargetsSetting([entry]))).toEqual({
        error: 'pathnameTarget 1 targetPagePathnames',
      });
    });

    it('rejects combining targetPagePathnames with alternateTargetPageIdentifiers', () => {
      const entry = {
        ...BLANK_ONLY_ENTRY,
        alternateTargetPageIdentifiers: { byHostname: { 'shop.example.com': 'shop_confirm' } },
      };

      expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildPathnameTargetsSetting([entry]))).toEqual({
        error: 'pathnameTarget 1 targetPagePathnames',
      });
    });

    it.each([
      ['exact trigger pathname', '/checkout/payment'],
      ['wildcard trigger pathname', '/checkout/*'],
    ])(
      'accepts an ordinary entry and a pathnameTargets entry with intersecting triggers on disjoint hosts (%s)',
      (_label, ordinaryPathname) => {
        const ordinaryOnA = {
          ...ENTRY,
          pathname: ordinaryPathname,
          hosts: ['shop-a.example.com'],
        };
        const blankOnlyOnB = {
          ...BLANK_ONLY_ENTRY,
          pathname: '/checkout/payment',
          hosts: ['shop-b.example.com'],
        };

        expect(
          parsePreselectionConfigSetting(ACCOUNT_ID, buildPathnameTargetsSetting([blankOnlyOnB], [ordinaryOnA])),
        ).toEqual({
          entries: [{ accountId: ACCOUNT_ID, ...ordinaryOnA }],
          pathnameTargets: [{ accountId: ACCOUNT_ID, ...blankOnlyOnB }],
        });
      },
    );

    it.each([
      [
        'same-host exact overlap',
        { ...ENTRY, pathname: '/checkout/payment', hosts: ['shop.example.com'] },
        { ...BLANK_ONLY_ENTRY, hosts: ['other.example.com', 'shop.example.com'] },
      ],
      [
        'same-host wildcard overlap',
        { ...ENTRY, pathname: '/checkout/*', hosts: ['shop.example.com'] },
        BLANK_ONLY_ENTRY,
      ],
      [
        'same-host overlap via ordinary pathnames with trailing slash',
        {
          ...ENTRY,
          pathname: '/step-1',
          pathnames: ['/checkout/payment/'],
          hosts: ['other.example.com', 'shop.example.com'],
        },
        BLANK_ONLY_ENTRY,
      ],
      [
        'same-host overlap via pathnameTargets pathnames',
        { ...ENTRY, pathname: '/checkout/payment', hosts: ['shop.example.com'] },
        {
          ...BLANK_ONLY_ENTRY,
          pathname: '/cart',
          pathnames: ['/checkout/*'],
          targetPagePathnames: ['/order-confirmation'],
          hosts: ['shop.example.com'],
        },
      ],
      ['unscoped-host wildcard overlap', { ...ENTRY, pathname: '/checkout/*' }, BLANK_ONLY_ENTRY],
      ['unscoped-host exact overlap', { ...ENTRY, pathname: '/checkout/payment' }, BLANK_ONLY_ENTRY],
    ])(
      'rejects a pathnameTargets trigger shadowed by an ordinary entry (%s)',
      (_label, ordinaryEntry, blankOnlyEntry) => {
        expect(
          parsePreselectionConfigSetting(ACCOUNT_ID, buildPathnameTargetsSetting([blankOnlyEntry], [ordinaryEntry])),
        ).toEqual({
          error: 'pathnameTarget 1 pathname',
        });
      },
    );

    describe('queryPathnameTargets (targetPageQueryInclude and targetPageQueryExclude)', () => {
      const buildQueryPathnameTargetsSetting = (
        queryPathnameTargets: unknown,
        {
          entries = [],
          pathnameTargets,
        }: { entries?: unknown[]; pathnameTargets?: unknown } = {},
      ): string =>
        JSON.stringify({
          schemaVersion: 1,
          entries,
          ...(pathnameTargets !== undefined ? { pathnameTargets } : {}),
          queryPathnameTargets,
        });

      it('accepts an empty queryPathnameTargets array', () => {
        expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildQueryPathnameTargetsSetting([]))).toEqual({
          entries: [],
          queryPathnameTargets: [],
        });
      });

      it.each([
        ['null', null],
        ['object', {}],
        ['string', '[]'],
        ['number', 1],
      ])('rejects non-array queryPathnameTargets (%s)', (_label, queryPathnameTargets) => {
        expect(
          parsePreselectionConfigSetting(ACCOUNT_ID, buildQueryPathnameTargetsSetting(queryPathnameTargets)),
        ).toEqual({
          error: 'queryPathnameTargets',
        });
      });

      it('parses targetPageQueryInclude only, preserving author casing', () => {
        const entry = { ...BLANK_ONLY_ENTRY, targetPageQueryInclude: ['Booking_Success', 'status=CONFIRMED'] };
        expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildQueryPathnameTargetsSetting([entry]))).toEqual({
          entries: [],
          queryPathnameTargets: [{ accountId: ACCOUNT_ID, ...entry }],
        });
      });

      it('parses targetPageQueryExclude only, preserving author casing', () => {
        const entry = { ...BLANK_ONLY_ENTRY, targetPageQueryExclude: ['BuildMode=MobileApp'] };
        expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildQueryPathnameTargetsSetting([entry]))).toEqual({
          entries: [],
          queryPathnameTargets: [{ accountId: ACCOUNT_ID, ...entry }],
        });
      });

      it('parses both lists together including when include is a substring of exclude', () => {
        const entry = {
          ...BLANK_ONLY_ENTRY,
          targetPageQueryInclude: ['confirmation'],
          targetPageQueryExclude: ['confirmation=preview'],
        };
        expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildQueryPathnameTargetsSetting([entry]))).toEqual({
          entries: [],
          queryPathnameTargets: [{ accountId: ACCOUNT_ID, ...entry }],
        });
      });

      it('accepts boundary sizes of 10 terms and 128-character terms', () => {
        const tenTerms = Array.from({ length: 10 }, (_, idx) => `term_${idx}`);
        const maxLenTerm = 'a'.repeat(128);
        const entry = {
          ...BLANK_ONLY_ENTRY,
          targetPageQueryInclude: tenTerms,
          targetPageQueryExclude: [maxLenTerm],
        };
        expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildQueryPathnameTargetsSetting([entry]))).toEqual({
          entries: [],
          queryPathnameTargets: [{ accountId: ACCOUNT_ID, ...entry }],
        });
      });

      it('rejects a queryPathnameTargets entry omitting both query lists', () => {
        expect(
          parsePreselectionConfigSetting(ACCOUNT_ID, buildQueryPathnameTargetsSetting([BLANK_ONLY_ENTRY])),
        ).toEqual({ error: 'queryPathnameTarget 1 targetPageQueryInclude' });
      });

      it('rejects targetPageQueryInclude in ordinary entries', () => {
        expect(
          parsePreselectionConfigSetting(
            ACCOUNT_ID,
            buildSetting([{ ...ENTRY, targetPageQueryInclude: ['booking_success'] }]),
          ),
        ).toEqual({ error: 'entry 1 targetPageQueryInclude' });
      });

      it('rejects targetPageQueryExclude in ordinary entries', () => {
        expect(
          parsePreselectionConfigSetting(
            ACCOUNT_ID,
            buildSetting([{ ...ENTRY, targetPageQueryExclude: ['mode=app'] }]),
          ),
        ).toEqual({ error: 'entry 1 targetPageQueryExclude' });
      });

      it('rejects targetPageQueryInclude in pathnameTargets', () => {
        expect(
          parsePreselectionConfigSetting(
            ACCOUNT_ID,
            buildPathnameTargetsSetting([{ ...BLANK_ONLY_ENTRY, targetPageQueryInclude: ['booking_success'] }]),
          ),
        ).toEqual({ error: 'pathnameTarget 1 targetPageQueryInclude' });
      });

      it('rejects targetPageQueryExclude in pathnameTargets', () => {
        expect(
          parsePreselectionConfigSetting(
            ACCOUNT_ID,
            buildPathnameTargetsSetting([{ ...BLANK_ONLY_ENTRY, targetPageQueryExclude: ['preview=1'] }]),
          ),
        ).toEqual({ error: 'pathnameTarget 1 targetPageQueryExclude' });
      });

      const INVALID_QUERY_LISTS: Array<[string, unknown]> = [
        ['null', null],
        ['object', {}],
        ['string', 'booking_success'],
        ['number', 42],
        ['non-string element', [123]],
        ['empty array', []],
        ['11 items', Array.from({ length: 11 }, (_, idx) => `term_${idx}`)],
        ['empty string', ['']],
        ['129 characters', ['a'.repeat(129)]],
        ['space', ['booking success']],
        ['tab', ['booking\tsuccess']],
        ['newline', ['booking\nsuccess']],
        ['leading whitespace', [' booking_success']],
        ['trailing whitespace', ['booking_success ']],
        ['ampersand', ['a=1&b=2']],
        ['less-than', ['a<b']],
        ['greater-than', ['a>b']],
        ['question mark', ['?booking_success']],
        ['hash', ['booking_success#top']],
        ['double quote', ['mode="preview"']],
        ['single quote', ["mode='preview'"]],
        ['control character (NUL)', ['a\x00b']],
        ['control character (DEL)', ['a\x7fb']],
        ['non-ASCII character', ['caf\u00e9']],
        ['case-insensitive duplicate', ['booking_success', 'BOOKING_SUCCESS']],
      ];

      it.each(INVALID_QUERY_LISTS)('rejects invalid targetPageQueryInclude (%s)', (_label, targetPageQueryInclude) => {
        expect(
          parsePreselectionConfigSetting(
            ACCOUNT_ID,
            buildQueryPathnameTargetsSetting([{ ...BLANK_ONLY_ENTRY, targetPageQueryInclude }]),
          ),
        ).toEqual({ error: 'queryPathnameTarget 1 targetPageQueryInclude' });
      });

      it.each(INVALID_QUERY_LISTS)('rejects invalid targetPageQueryExclude (%s)', (_label, targetPageQueryExclude) => {
        expect(
          parsePreselectionConfigSetting(
            ACCOUNT_ID,
            buildQueryPathnameTargetsSetting([{ ...BLANK_ONLY_ENTRY, targetPageQueryExclude }]),
          ),
        ).toEqual({ error: 'queryPathnameTarget 1 targetPageQueryExclude' });
      });

      it('accepts percent-encoded quote terms in queryPathnameTargets', () => {
        const entry = {
          ...BLANK_ONLY_ENTRY,
          targetPageQueryExclude: ['mode=%27preview%27', 'mode=%22preview%22'],
        };
        expect(
          parsePreselectionConfigSetting(ACCOUNT_ID, buildQueryPathnameTargetsSetting([entry])),
        ).toEqual({
          entries: [],
          queryPathnameTargets: [{ accountId: ACCOUNT_ID, ...entry }],
        });
      });

      it.each([
        ['exact case-insensitive equality', ['Booking_Success'], ['booking_success']],
        ['exclude is case-insensitive substring of include', ['mode=app_web'], ['MODE=APP']],
      ])(
        'rejects cross-list contradiction (%s)',
        (_label, targetPageQueryInclude, targetPageQueryExclude) => {
          expect(
            parsePreselectionConfigSetting(
              ACCOUNT_ID,
              buildQueryPathnameTargetsSetting([
                { ...BLANK_ONLY_ENTRY, targetPageQueryInclude, targetPageQueryExclude },
              ]),
            ),
          ).toEqual({ error: 'queryPathnameTarget 1 targetPageQueryExclude' });
        },
      );

      it('rejects duplicate targetPageIdentifier across pathnameTargets and queryPathnameTargets', () => {
        const plain = {
          ...BLANK_ONLY_ENTRY,
          pathname: '/step-plain',
          targetPageIdentifier: 'shared_confirm',
          targetPagePathnames: ['/plain/complete'],
        };
        const queried = {
          ...BLANK_ONLY_ENTRY,
          pathname: '/step-query',
          targetPageIdentifier: 'shared_confirm',
          targetPagePathnames: ['/query/complete'],
          targetPageQueryExclude: ['preview=1'],
        };
        expect(
          parsePreselectionConfigSetting(
            ACCOUNT_ID,
            buildQueryPathnameTargetsSetting([queried], { pathnameTargets: [plain] }),
          ),
        ).toEqual({ error: 'queryPathnameTarget 1 targetPageIdentifier' });
      });

      it('rejects duplicate trigger pathname on a shared host across pathnameTargets and queryPathnameTargets', () => {
        const plain = {
          ...BLANK_ONLY_ENTRY,
          pathname: '/checkout/payment',
          targetPageIdentifier: 'plain_confirm',
          targetPagePathnames: ['/plain/complete'],
        };
        const queried = {
          ...BLANK_ONLY_ENTRY,
          pathname: '/checkout/payment/',
          targetPageIdentifier: 'query_confirm',
          targetPagePathnames: ['/query/complete'],
          targetPageQueryExclude: ['preview=1'],
        };
        expect(
          parsePreselectionConfigSetting(
            ACCOUNT_ID,
            buildQueryPathnameTargetsSetting([queried], { pathnameTargets: [plain] }),
          ),
        ).toEqual({ error: 'queryPathnameTarget 1 pathname' });
      });

      it('rejects overlapping targetPagePathnames on a shared host across pathnameTargets and queryPathnameTargets', () => {
        const plain = {
          ...BLANK_ONLY_ENTRY,
          pathname: '/step-plain',
          targetPageIdentifier: 'plain_confirm',
          targetPagePathnames: ['/checkout/*'],
        };
        const queried = {
          ...BLANK_ONLY_ENTRY,
          pathname: '/step-query',
          targetPageIdentifier: 'query_confirm',
          targetPagePathnames: ['/checkout/complete'],
          targetPageQueryExclude: ['preview=1'],
        };
        expect(
          parsePreselectionConfigSetting(
            ACCOUNT_ID,
            buildQueryPathnameTargetsSetting([queried], { pathnameTargets: [plain] }),
          ),
        ).toEqual({ error: 'queryPathnameTarget 1 targetPagePathnames' });
      });

      it('keeps accepting overlapping trigger pathnames between plain pathnameTargets entries as on base', () => {
        const first = {
          ...BLANK_ONLY_ENTRY,
          pathname: '/checkout/*',
          targetPageIdentifier: 'plain_first',
          targetPagePathnames: ['/plain/first'],
        };
        const second = {
          ...BLANK_ONLY_ENTRY,
          pathname: '/checkout/payment',
          targetPageIdentifier: 'plain_second',
          targetPagePathnames: ['/plain/second'],
        };
        expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildPathnameTargetsSetting([first, second]))).toEqual({
          entries: [],
          pathnameTargets: [
            { accountId: ACCOUNT_ID, ...first },
            { accountId: ACCOUNT_ID, ...second },
          ],
        });
      });

      it('keeps accepting multiple cartIntent entries across entries, pathnameTargets and queryPathnameTargets', () => {
        const firstOrdinary = { ...ENTRY, pathname: '/bag/*', targetPageIdentifier: 'bag_confirm', cartIntent: true };
        const secondOrdinary = {
          ...ENTRY,
          pathname: '/deals/*',
          targetPageIdentifier: 'deals_confirm',
          cartIntent: true,
        };
        const queriedCart = {
          ...BLANK_ONLY_ENTRY,
          pathname: '/step-query',
          targetPageIdentifier: 'query_cart_confirm',
          targetPagePathnames: ['/query/complete'],
          targetPageQueryExclude: ['preview=1'],
          cartIntent: true,
        };
        expect(
          parsePreselectionConfigSetting(
            ACCOUNT_ID,
            buildQueryPathnameTargetsSetting([queriedCart], { entries: [firstOrdinary, secondOrdinary] }),
          ),
        ).toEqual({
          entries: [
            { accountId: ACCOUNT_ID, ...firstOrdinary },
            { accountId: ACCOUNT_ID, ...secondOrdinary },
          ],
          queryPathnameTargets: [{ accountId: ACCOUNT_ID, ...queriedCart }],
        });
      });

      it('rejects a queryPathnameTargets trigger shadowed by an ordinary entry', () => {
        const ordinary = { ...ENTRY, pathname: '/checkout/*', hosts: ['shop.example.com'] };
        const queried = {
          ...BLANK_ONLY_ENTRY,
          pathname: '/checkout/payment',
          targetPageQueryInclude: ['booking_success'],
        };
        expect(
          parsePreselectionConfigSetting(
            ACCOUNT_ID,
            buildQueryPathnameTargetsSetting([queried], { entries: [ordinary] }),
          ),
        ).toEqual({ error: 'queryPathnameTarget 1 pathname' });
      });
    });
  });

  describe('targetPageIdentifier bounded class', () => {
    const BLANK_ONLY_ENTRY = {
      pathname: '/checkout/payment',
      targetPageIdentifier: 'checkout/complete',
      targetPagePathnames: ['/checkout/complete'],
      targetPageId: 'page-confirm-1',
      hosts: ['shop.example.com'],
      attributeKeys: ['email', 'firstname'],
    };

    const buildPathnameTargetsSetting = (pathnameTargets: unknown[]): string =>
      JSON.stringify({ schemaVersion: 1, entries: [], pathnameTargets });

    it.each([
      ['simple underscore', 'confirmation_page'],
      ['path fragment with slash', 'checkout/confirm'],
      ['leading slash path fragment', '/checkout/complete'],
      ['hyphenated versioned id', 'order-confirm-v1.0'],
      ['all allowed character classes', 'AZaz09._/-'],
      ['256 characters', 'a'.repeat(256)],
    ])('accepts valid blank-only targetPageIdentifier (%s)', (_label, targetPageIdentifier) => {
      const entry = { ...BLANK_ONLY_ENTRY, targetPageIdentifier };
      expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildPathnameTargetsSetting([entry]))).toEqual({
        entries: [],
        pathnameTargets: [{ accountId: ACCOUNT_ID, ...entry }],
      });
    });

    it.each([
      ['empty string', ''],
      ['257 characters', 'a'.repeat(257)],
      ['space', 'confirm page'],
      ['query string', 'confirm?a=1'],
      ['fragment', 'confirm#top'],
      ['colon', 'confirm:1'],
      ['at sign', 'confirm@1'],
      ['backslash', 'confirm\\path'],
      ['newline', 'confirm\npage'],
      ['non-ASCII', 'confirm\u00e9'],
      ['non-string', 123],
    ])('rejects blank-only targetPageIdentifier outside bounded class (%s)', (_label, targetPageIdentifier) => {
      expect(
        parsePreselectionConfigSetting(
          ACCOUNT_ID,
          buildPathnameTargetsSetting([{ ...BLANK_ONLY_ENTRY, targetPageIdentifier }]),
        ),
      ).toEqual({ error: 'pathnameTarget 1 targetPageIdentifier' });
    });

    it.each([
      ['space', 'confirm page'],
      ['over 256 characters', 'a'.repeat(257)],
    ])('keeps existing ordinary entry parsing for targetPageIdentifier with %s', (_label, targetPageIdentifier) => {
      const entry = { ...ENTRY, targetPageIdentifier };
      expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([entry]))).toEqual({
        entries: [{ accountId: ACCOUNT_ID, ...entry }],
      });
    });

    it.each([
      ['empty string', ''],
      ['non-string', 123],
    ])('still rejects ordinary entry targetPageIdentifier when %s', (_label, targetPageIdentifier) => {
      expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([{ ...ENTRY, targetPageIdentifier }]))).toEqual({
        error: 'entry 1 targetPageIdentifier',
      });
    });
  });
});

describe('intentTrigger settings', () => {
  // The key no longer configures anything, so the entry parses with any value and drops it.
  it.each([['observe'], ['fire'], ['FIRE'], [true], [null], [1], [{}], [[]]])('ignores %j', (intentTrigger) => {
    expect(parsePreselectionConfigSetting(ACCOUNT_ID, buildSetting([{ ...ENTRY, intentTrigger }]))).toEqual({
      entries: [{ accountId: ACCOUNT_ID, ...ENTRY }],
    });
  });
});

describe('built-in preselection entries', () => {
  // Grouped by account as the fallback serves them, so the cross-entry rules apply, and read back unchanged.
  it('each pass the same rules as the server setting', () => {
    const accountIds = Array.from(new Set(PRESELECTION_CONFIG.map((entry) => entry.accountId)));
    for (const accountId of accountIds) {
      const entries = PRESELECTION_CONFIG.filter((entry) => entry.accountId === accountId);
      const setting = JSON.stringify({ schemaVersion: 1, entries });
      expect(parsePreselectionConfigSetting(accountId, setting), accountId).toEqual({ entries });
    }
  });
});
