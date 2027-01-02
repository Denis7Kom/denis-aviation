# assets/icons

Icons used by the installable web app: `icon-192.png` and `icon-512.png` (referenced by `manifest.webmanifest`) and `apple-touch-icon.png`. The favicon `favicon.svg` is in the repository root. Replace a file with an image of the same size and keep the names, otherwise update the manifest and [the PWA test](../../tests/pwa.cjs).

The ARC assets (#723) are the exact owner-selected vector kit exports, with full-square backing and mark inside the mask-safe 40% radius. The existing dimensions and names remain unchanged (192/512/180 px). The static favicon and the PWA notification image share the same identity; the service worker content revision changes when these bytes change.
