# src/pages

Templates for the multipage site, assembled by `scripts/build-pages.mjs`.

| File                                                                                                                                                                           | Responsibility                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| `routes.mjs`                                                                                                                                                                   | Route table: page names, paths, labels, descriptions and the scripts each page loads (with cache version) |
| `head.html`, `footer.html`, `guide.html`, `requests.html`                                                                                                                      | Shared head, footer, site guide and request page parts                                                    |
| `home.html`, `booking.html`, `account.html`, `flights.html`, `fleet.html`, `destinations.html`, `gallery.html`, `resources.html`, `skyclub.html`, `about.html`, `contact.html` | Main content of each page                                                                                 |
| `booking-article.html`                                                                                                                                                         | The reservation block, included by both the home and booking pages at the `<!--booking-article-->` marker |
| `console.js`, `fleet-links.js`                                                                                                                                                 | Small page scripts for the flights console and fleet deep links                                           |

Maintenance: after an edit run `npm run build`. When a bundle or the stylesheet changes, bump its `?v=` value in `routes.mjs` or `build-pages.mjs`. A change to `home.html` or `style.css` also needs the reviewed hash in `tests/fixtures/refactor-contract.json` to be updated. Related: [multipage navigation](../../docs/MULTIPAGE_NAVIGATION.md).
