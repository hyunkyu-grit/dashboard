# Paperlogy

Font files in this directory: `Paperlogy-3Light.woff2`, `Paperlogy-4Regular.woff2`,
`Paperlogy-5Medium.woff2`, `Paperlogy-6SemiBold.woff2`.

**Licence: SIL Open Font License 1.1.**

Under OFL the fonts may be used, embedded and redistributed, including
commercially. The licence requires that this notice travels with the files, that
derivatives stay under OFL, and that the fonts are not sold on their own.

Obtained from the publisher's jsDelivr distribution
(`cdn.jsdelivr.net/gh/projectnoonnu/2408-3@1.0`) and **self-hosted here**, which
is deliberate on two counts:

- The brief for this project is local-only. A font loaded from a CDN at runtime
  would be the single outbound request on an otherwise self-contained page.
- The Argus canon requires the same of Pretendard, and forbids `local()`
  specifically - a machine without the font installed silently falls back to
  something else, and the layout is measured against metrics it no longer has.

`next/font/local` inlines these at build time, so nothing is fetched when the
page is served.
