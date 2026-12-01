/** C2 — PayPal return/cancel handling. Pure helper so it can be tested. */
export type CheckoutReturn = { action: 'return' | 'cancel' | null; url: string };

export function consumeCheckoutParam(search: string): CheckoutReturn {
  const params = new URLSearchParams(search);
  const value = params.get('checkout');
  if (value !== 'return' && value !== 'cancel') return { action: null, url: search };
  params.delete('checkout');
  const qs = params.toString();
  return { action: value, url: qs ? `?${qs}` : '' };
}
