import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  LAST_ARRIVAL_TTL_MS,
  clearPreselectLastArrivals,
  clearPreselectLastArrivalsForPage,
  readPreselectLastArrival,
  recordPreselectLastArrival,
} from '../../../src/preselection/lastArrivalStorage';
import { setDevicePersistenceDisabled } from '../../../src/storage';

const LISTED = ['visa', 'amex', 'store card'];
const read = (mpid: string | null = '123', listed: readonly string[] = LISTED) =>
  readPreselectLastArrival('1', 'confirmation', 'paymenttype', listed, mpid);

describe('lastArrivalStorage', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000);
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    setDevicePersistenceDisabled(false);
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('writes and reads nothing, without throwing, when storage throws', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });

    expect(() => recordPreselectLastArrival('1', 'confirmation', 'paymenttype', 'amex', '123')).not.toThrow();
    expect(read()).toBeUndefined();
    expect(() => clearPreselectLastArrivals('1')).not.toThrow();
  });

  it("clears one target page's records and leaves the others", () => {
    recordPreselectLastArrival('1', 'confirmation', 'paymenttype', 'amex', '123');
    recordPreselectLastArrival('1', 'receipt', 'paymenttype', 'visa', '123');

    clearPreselectLastArrivalsForPage('1', 'confirmation');

    expect(read()).toBeUndefined();
    expect(readPreselectLastArrival('1', 'receipt', 'paymenttype', LISTED, '123')).toBe('visa');
  });

  it("keeps another account's records when one account is cleared, even past a colon", () => {
    recordPreselectLastArrival('1', 'confirmation', 'paymenttype', 'amex', '123');
    recordPreselectLastArrival('1:2', 'confirmation', 'paymenttype', 'visa', '123');

    clearPreselectLastArrivals('1');

    expect(read()).toBeUndefined();
    expect(readPreselectLastArrival('1:2', 'confirmation', 'paymenttype', LISTED, '123')).toBe('visa');
  });

  it("keeps another page's record when one page is cleared, even past a colon", () => {
    recordPreselectLastArrival('1', 'confirmation', 'paymenttype', 'amex', '123');
    recordPreselectLastArrival('1', 'confirmation:receipt', 'paymenttype', 'visa', '123');

    clearPreselectLastArrivalsForPage('1', 'confirmation');

    expect(read()).toBeUndefined();
    expect(readPreselectLastArrival('1', 'confirmation:receipt', 'paymenttype', LISTED, '123')).toBe('visa');
  });

  it('reads back the listed value for the same user and key, in any casing of the key', () => {
    recordPreselectLastArrival('1', 'confirmation', 'paymentType', 'store card', '123');

    expect(read()).toBe('store card');
  });

  it('keeps a hash of the value on the device, never the value itself', () => {
    recordPreselectLastArrival('1', 'confirmation', 'paymenttype', 'store card', '123');

    const stored = window.localStorage.getItem('mp-rokt-kit') ?? '';
    expect(stored).toContain('preselectLastArrival:1:confirmation:paymenttype');
    expect(stored).not.toContain('store card');
    expect(window.sessionStorage.getItem('mp-rokt-kit')).toBeNull();
  });

  it('gives another user nothing, and leaves the record for its own user', () => {
    recordPreselectLastArrival('1', 'confirmation', 'paymenttype', 'amex', '123');

    expect(read('456')).toBeUndefined();
    expect(read(null)).toBeUndefined();
    expect(read('123')).toBe('amex');
  });

  it('gives nothing once the value is no longer listed', () => {
    recordPreselectLastArrival('1', 'confirmation', 'paymenttype', 'amex', '123');

    expect(read('123', ['visa'])).toBeUndefined();
  });

  it('holds for the full window and removes the record once it expires', () => {
    recordPreselectLastArrival('1', 'confirmation', 'paymenttype', 'amex', '123');

    vi.setSystemTime(1_000 + LAST_ARRIVAL_TTL_MS);
    expect(read()).toBe('amex');

    vi.setSystemTime(1_000 + LAST_ARRIVAL_TTL_MS + 1);
    expect(read()).toBeUndefined();
    expect(window.localStorage.getItem('mp-rokt-kit') ?? '').not.toContain('preselectLastArrival');
  });

  it('treats a record from a later clock as expired', () => {
    vi.setSystemTime(5_000);
    recordPreselectLastArrival('1', 'confirmation', 'paymenttype', 'amex', '123');

    vi.setSystemTime(4_000);
    expect(read()).toBeUndefined();
  });

  it('removes the record when a later arrival sends an unlisted value', () => {
    recordPreselectLastArrival('1', 'confirmation', 'paymenttype', 'amex', '123');
    recordPreselectLastArrival('1', 'confirmation', 'paymenttype', undefined, '123');

    expect(read()).toBeUndefined();
    expect(window.localStorage.getItem('mp-rokt-kit') ?? '').not.toContain('preselectLastArrival');
  });

  it('records, reads and clears a page whose identifier holds a lone surrogate, without touching another page', () => {
    recordPreselectLastArrival('1', '\uD800', 'paymenttype', 'amex', '123');
    recordPreselectLastArrival('1', 'confirmation', 'paymenttype', 'visa', '123');

    expect(readPreselectLastArrival('1', '\uD800', 'paymenttype', LISTED, '123')).toBe('amex');
    expect(() => clearPreselectLastArrivalsForPage('1', '\uD800')).not.toThrow();
    expect(readPreselectLastArrival('1', '\uD800', 'paymenttype', LISTED, '123')).toBeUndefined();
    expect(read()).toBe('visa');
  });

  it('keeps two pages whose identifiers hold different lone surrogates apart', () => {
    recordPreselectLastArrival('1', '\uD800a', 'paymenttype', 'amex', '123');

    expect(readPreselectLastArrival('1', '\uD801@', 'paymenttype', LISTED, '123')).toBeUndefined();
    clearPreselectLastArrivalsForPage('1', '\uD801@');
    expect(readPreselectLastArrival('1', '\uD800a', 'paymenttype', LISTED, '123')).toBe('amex');
  });

  it("clears only the account's own records", () => {
    recordPreselectLastArrival('1', 'confirmation', 'paymenttype', 'amex', '123');
    recordPreselectLastArrival('2', 'confirmation', 'paymenttype', 'visa', '123');

    clearPreselectLastArrivals('1');

    expect(read()).toBeUndefined();
    expect(readPreselectLastArrival('2', 'confirmation', 'paymenttype', LISTED, '123')).toBe('visa');
  });

  it('writes nothing to the device under noFunctional', () => {
    setDevicePersistenceDisabled(true);
    recordPreselectLastArrival('1', 'confirmation', 'paymenttype', 'amex', '123');

    expect(window.localStorage.getItem('mp-rokt-kit')).toBeNull();
    expect(read()).toBe('amex');
  });
});
