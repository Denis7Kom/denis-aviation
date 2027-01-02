# assets/icons

Icons used by the installable web app: `icon-192.png` and `icon-512.png` (referenced by `manifest.webmanifest`) and `apple-touch-icon.png`. The favicon `favicon.svg` is in the repository root. Replace a file with an image of the same size and keep the names, otherwise update the manifest and [the PWA test](../../tests/pwa.cjs).

The ARC assets (#723) are the exact owner-selected vector kit exports, with full-square backing and mark inside the mask-safe 40% radius. The existing dimensions and names remain unchanged (192/512/180 px). The static favicon and the PWA notification image share the same identity; the service worker content revision changes when these bytes change.

# Content revision (#737)

The same four approved ARC artwork files keep their stable names, sizes and mask-safe shape. The build hashes their exact bytes into the favicon/AppleTouch links, two manifest icon URLs, matching service-worker precache and push icon URL. The manifest URL, app ID, start URL and scope stay stable. An older unversioned icon request maps to the current canonical offline key without a duplicate cache entry; a new content URL misses an old worker's stale cached URL. Normal service-worker activation cleans previous caches, without forced reload. Installed OS shortcut icons can refresh on their own schedule; installing again may be necessary if the OS retains old artwork.
