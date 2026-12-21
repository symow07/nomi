/**
 * Publish operator details on the refund page only when both the legal
 * name and postal address are available.
 */
export const OPERATOR: { readonly name: string; readonly address: string } = { name: '', address: '' };

export const operatorNamed = (): boolean => OPERATOR.name.trim() !== '' && OPERATOR.address.trim() !== '';
