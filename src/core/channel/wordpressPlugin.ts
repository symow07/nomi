/**
 * Rule 182 — THE WORDPRESS PLUGIN (website support chat, block 5). One small plugin, made for the workspace that
 * downloads it: activating it puts the chat's one line in the footer of every page, the same line the setup page
 * shows (rule 173). Nothing else: no settings page, no call home, no data read from the site. Its name is what the
 * site's own administrators see in their plugin list, never a customer.
 *
 * The zip is written here, stored (no compression), so it needs no library: a .zip of two small text files.
 */

/** The plugin's folder inside the zip, and its main file. */
export const WP_PLUGIN_SLUG = 'website-chat';

/** The chat's address must be the plain https address the setup page shows; anything else makes no plugin. */
const CHAT_URL = /^https:\/\/[a-z0-9.-]+(?::\d{1,5})?\/chat\/[A-Za-z0-9_-]{8,64}$/;

export function wordpressPluginFiles(chatUrl: string, version: string): readonly { readonly name: string; readonly text: string }[] | null {
  if (!CHAT_URL.test(chatUrl)) return null;
  const src = `${chatUrl}/widget.js`;
  const php = `<?php
/**
 * Plugin Name: Website chat
 * Description: Puts your shop's chat on every page of this site.
 * Version: ${version}
 * Requires at least: 5.0
 * Requires PHP: 7.0
 * License: Proprietary
 */

if (!defined('ABSPATH')) {
    exit;
}

function website_chat_footer() {
    echo '<script src="' . esc_url('${src}') . '" async></script>' . "\\n";
}
add_action('wp_footer', 'website_chat_footer');
`;
  const readme = `=== Website chat ===
Stable tag: ${version}
Requires at least: 5.0
Requires PHP: 7.0

Puts your shop's chat on every page of this site.

== Description ==

Activate the plugin and your chat appears on every page. To take it off, deactivate the plugin.
`;
  return [{ name: `${WP_PLUGIN_SLUG}/${WP_PLUGIN_SLUG}.php`, text: php }, { name: `${WP_PLUGIN_SLUG}/readme.txt`, text: readme }];
}

/** A stored .zip of text files. `crc32` and `encode` are taken as arguments: this folder does no I/O and imports nothing. */
export function storedZip(files: readonly { readonly name: string; readonly bytes: Uint8Array }[], crc32: (b: Uint8Array) => number, encode: (s: string) => Uint8Array): Uint8Array {
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  const u16 = (v: DataView, at: number, n: number) => v.setUint16(at, n, true);
  const u32 = (v: DataView, at: number, n: number) => v.setUint32(at, n >>> 0, true);
  // 1980-01-01 00:00: the zip's own epoch. A fixed time keeps the same plugin the same bytes.
  const DOS_DATE = (0 << 9) | (1 << 5) | 1;
  for (const f of files) {
    const name = encode(f.name);
    const crc = crc32(f.bytes);
    const local = new Uint8Array(30 + name.length);
    const lv = new DataView(local.buffer);
    u32(lv, 0, 0x04034b50); u16(lv, 4, 20); u16(lv, 6, 0x0800); u16(lv, 8, 0); u16(lv, 10, 0); u16(lv, 12, DOS_DATE);
    u32(lv, 14, crc); u32(lv, 18, f.bytes.length); u32(lv, 22, f.bytes.length); u16(lv, 26, name.length); u16(lv, 28, 0);
    local.set(name, 30);
    const head = new Uint8Array(46 + name.length);
    const hv = new DataView(head.buffer);
    u32(hv, 0, 0x02014b50); u16(hv, 4, 20); u16(hv, 6, 20); u16(hv, 8, 0x0800); u16(hv, 10, 0); u16(hv, 12, 0); u16(hv, 14, DOS_DATE);
    u32(hv, 16, crc); u32(hv, 20, f.bytes.length); u32(hv, 24, f.bytes.length); u16(hv, 28, name.length);
    u16(hv, 30, 0); u16(hv, 32, 0); u16(hv, 34, 0); u16(hv, 36, 0); u32(hv, 38, 0); u32(hv, 42, offset);
    head.set(name, 46);
    parts.push(local, f.bytes);
    central.push(head);
    offset += local.length + f.bytes.length;
  }
  const size = central.reduce((n, c) => n + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  u32(ev, 0, 0x06054b50); u16(ev, 4, 0); u16(ev, 6, 0); u16(ev, 8, files.length); u16(ev, 10, files.length);
  u32(ev, 12, size); u32(ev, 16, offset); u16(ev, 20, 0);
  const all = [...parts, ...central, end];
  const out = new Uint8Array(all.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of all) { out.set(p, at); at += p.length; }
  return out;
}
