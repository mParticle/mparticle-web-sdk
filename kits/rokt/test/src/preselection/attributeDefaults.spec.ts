import { describe, it, expect, afterEach } from 'vitest';
import { resolvePreselectAttributeDefault } from '../../../src/preselection/attributeDefaults';

describe('resolvePreselectAttributeDefault with the last arrival', () => {
  const PICKED = {
    value: 'visa',
    byPaymentPick: { card: 'visa', paypal: 'paypal' },
    byLastArrival: ['amex', 'paypal'],
  };

  afterEach(() => {
    delete (window as unknown as { checkoutData?: unknown }).checkoutData;
  });

  it('beats the plain value', () => {
    expect(resolvePreselectAttributeDefault({ value: 'visa', byLastArrival: ['amex'] }, undefined, 'amex')).toBe(
      'amex',
    );
  });

  it('beats a payment pick of its own family', () => {
    expect(resolvePreselectAttributeDefault(PICKED, 'card', 'amex')).toBe('amex');
  });

  it('gives way to a payment pick of another family', () => {
    expect(resolvePreselectAttributeDefault(PICKED, 'paypal', 'amex')).toBe('paypal');
  });

  it('gives way to a pick of another family that maps to nothing', () => {
    expect(resolvePreselectAttributeDefault(PICKED, 'apple_pay', 'amex')).toBe('visa');
  });

  it('beats a pick of its own family that maps to nothing', () => {
    const paypalOnly = { value: 'visa', byPaymentPick: { paypal: 'paypal' }, byLastArrival: ['amex', 'paypal'] };

    expect(resolvePreselectAttributeDefault(paypalOnly, 'card', 'amex')).toBe('amex');
    expect(resolvePreselectAttributeDefault(paypalOnly, 'card', 'paypal')).toBe('visa');
  });

  it('keeps a value of no known family over a pick that maps to nothing', () => {
    expect(resolvePreselectAttributeDefault({ value: 'visa', byLastArrival: ['jcb'] }, 'card', 'jcb')).toBe('jcb');
    expect(resolvePreselectAttributeDefault(PICKED, 'apple_pay', 'jcb')).toBe('jcb');
  });

  it('gives a value of no known family way to a mapped pick', () => {
    expect(resolvePreselectAttributeDefault(PICKED, 'card', 'jcb')).toBe('visa');
  });

  it("gives way to the page's own mapped value", () => {
    (window as unknown as { checkoutData: unknown }).checkoutData = { payment: 'MC' };
    const attributeDefault = {
      value: 'visa',
      byPageValue: { path: 'checkoutData.payment', values: { mc: 'mastercard' } },
      byLastArrival: ['amex'],
    };

    expect(resolvePreselectAttributeDefault(attributeDefault, undefined, 'amex')).toBe('mastercard');
  });

  it('leaves the default as it was without one', () => {
    expect(resolvePreselectAttributeDefault(PICKED, undefined, undefined)).toBe('visa');
    expect(resolvePreselectAttributeDefault(PICKED, 'paypal', undefined)).toBe('paypal');
  });
});
