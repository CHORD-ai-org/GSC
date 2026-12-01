import { describe, expect, it } from 'vitest';
import { consumeCheckoutParam } from './checkout-return.ts';

describe('C2 — checkout return handling', () => {
  it('detects return and strips the param while keeping section', () => {
    expect(consumeCheckoutParam('?section=billing&checkout=return')).toEqual({ action: 'return', url: '?section=billing' });
  });
  it('detects cancel and strips the param', () => {
    expect(consumeCheckoutParam('?checkout=cancel')).toEqual({ action: 'cancel', url: '' });
  });
  it('leaves unrelated URLs untouched', () => {
    expect(consumeCheckoutParam('?section=billing')).toEqual({ action: null, url: '?section=billing' });
    expect(consumeCheckoutParam('')).toEqual({ action: null, url: '' });
  });
});
