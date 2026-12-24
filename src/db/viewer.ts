import { AsyncLocalStorage } from 'node:async_hooks';

const scope = new AsyncLocalStorage<{ readonly personId: string }>();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Run `fn` as this person. The environment's owner before M47 has no person row ('owner'): no viewer is set. */
export function asViewer<T>(personId: string, fn: () => T): T {
  return UUID.test(personId) ? scope.run({ personId }, fn) : fn();
}

/** The person this transaction is opened for, or '' (the setting's "nobody"). */
export function viewerId(): string {
  return scope.getStore()?.personId ?? '';
}
