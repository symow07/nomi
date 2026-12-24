import { Resolver } from 'node:dns/promises';
import { DNS_RECORDS, recordHost, type LookupResult } from '../core/outreach/domain.js';

/** the only I/O the domain check needs. */

/** Short, because an owner is watching this run on a page. */
const TIMEOUT_MS = 5000;

export type DnsLookup = (domain: string, dkimSelector: string) => Promise<LookupResult>;

export const resolveSendingRecords: DnsLookup = async (domain, dkimSelector) => {
  const resolver = new Resolver({ timeout: TIMEOUT_MS, tries: 2 });
  const one = async (host: string): Promise<readonly string[]> => {
    try {
      // TXT records arrive as arrays of chunks; a long DKIM key is split across
      // several and means nothing until they are joined.
      return (await resolver.resolveTxt(host)).map((chunks) => chunks.join(''));
    } catch {
      return [];
    }
  };
  const entries = await Promise.all(
    DNS_RECORDS.map(async (kind) => [kind, await one(recordHost(kind, domain, dkimSelector))] as const),
  );
  return Object.fromEntries(entries) as unknown as LookupResult;
};
