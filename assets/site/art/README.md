# The site's backdrop images

The owner's art for the public site (F45, "the seal", 2026-11-28). One file per slot, named `<slot>.<webp|avif|jpg|png>`:

- `hero` — behind the first screen (the dark band with the headline and the Inbox).
- `panel` — behind every screenshot's tile and the story's phone.
- `close` — behind the closing call to action.

A slot with no file keeps its gradient, so an image swaps in with no other change (`ART` in `src/api/web/siteHome.ts`).
Keep each under about 150 KB (WebP or AVIF, about 2400 px wide) so the first screen still paints in under 2.5 s on a
phone. The text over `hero` and `close` is white: those two need to be dark enough behind it.
