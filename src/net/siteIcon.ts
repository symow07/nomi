import type { StoreFetcher } from './publicFetch.js';
import { ICON_MAX_BYTES, iconCandidates, iconType } from '../core/channel/siteIcon.js';

/**
 * Rule 197 — reads a shop's own site icon (the favicon its browser tab shows) for the website chat's head, through the
 * one public fetcher (https, public addresses only, 10 s, 5 MB). Kept in this process for a day (an hour when the
 * site had none), so a chat window asks the site at most once a day; the window never waits on it longer than
 * `waitMs`: a first reader still being fetched draws the next stand-in (the invoice logo, else the first letter).
 */
export type SiteIcon = { readonly type: string; readonly bytes: Buffer; readonly at: number };
export type SiteIconReader = {
  /** The icon if it is known now or arrives within `waitMs`; null otherwise (and the fetch carries on). */
  get(siteUrl: string, waitMs: number): Promise<SiteIcon | null>;
  /** The icon if it is already known, without asking the site. */
  known(siteUrl: string): SiteIcon | null;
};

const DAY_MS = 24 * 3600_000;
const NONE_MS = 3600_000;

export function siteIconReader(fetcher: StoreFetcher, now: () => number = Date.now): SiteIconReader {
  const kept = new Map<string, { at: number; icon: SiteIcon | null }>();
  const running = new Map<string, Promise<SiteIcon | null>>();

  async function read(siteUrl: string): Promise<SiteIcon | null> {
    const home = await fetcher.get(`${siteUrl}/`).catch(() => null);
    const html = home && home.status === 200 ? home.body.slice(0, 200_000) : '';
    for (const url of iconCandidates(html, `${siteUrl}/`)) {
      const r = await fetcher.get(url).catch(() => null);
      if (!r || r.status !== 200 || !r.bytes || r.bytes.length === 0 || r.bytes.length > ICON_MAX_BYTES) continue;
      const type = iconType(r.contentType, url);
      if (type) return { type, bytes: r.bytes, at: now() };
    }
    return null;
  }

  function fresh(siteUrl: string): SiteIcon | null | undefined {
    const k = kept.get(siteUrl);
    if (!k) return undefined;
    return now() - k.at < (k.icon ? DAY_MS : NONE_MS) ? k.icon : undefined;
  }

  return {
    known: (siteUrl) => fresh(siteUrl) ?? null,
    async get(siteUrl, waitMs) {
      const f = fresh(siteUrl);
      if (f !== undefined) return f;
      let p = running.get(siteUrl);
      if (!p) {
        p = read(siteUrl).catch(() => null).then((icon) => {
          kept.set(siteUrl, { at: now(), icon });
          if (kept.size > 5000) kept.delete(kept.keys().next().value!);
          running.delete(siteUrl);
          return icon;
        });
        running.set(siteUrl, p);
      }
      let timer: ReturnType<typeof setTimeout> | undefined;
      const late = new Promise<null>((res) => { timer = setTimeout(() => res(null), waitMs); });
      const out = await Promise.race([p, late]);
      clearTimeout(timer);
      return out;
    },
  };
}
