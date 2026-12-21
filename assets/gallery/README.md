# assets/gallery

185 gallery photos in WebP, grouped by file name prefix and number:

| Prefix        | Count | Content                          |
| ------------- | ----: | -------------------------------- |
| `moment-*`    |    83 | Moments from flights             |
| `nov-2026-*`  |    76 | November 2026 flights            |
| `msfs-2026-*` |    20 | Microsoft Flight Simulator shots |
| `delta-apron-*` |   3 | Apron views                      |
| `delta-flight-*` |  3 | In-flight views                  |

The gallery page reads the list and categories from `gallery-data.js` (root) and `gallery-page.js`; adding a photo means adding the file here and an entry there. The test [gallery-categories](../../tests/gallery-categories.cjs) checks that every entry has a file and a category. Use the next free number for a prefix and keep names lowercase with hyphens.
