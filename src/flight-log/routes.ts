// The airports of the log and the routes between them (DA-FR-242).
export type Route = { from: string; to: string; sample: boolean; index: number | null };
export type Link = Route & { flights: number };
export type Airport = { code: string; routes: number };

type Known = { from: string; to: string; demo?: boolean };
type Recorded = { departure: string; arrival: string };

// The flights the section names itself, then the ones the site has recorded.
export const routesOf = (known: Known[], recorded: Recorded[]): Route[] => [
  ...known.map(({ from, to, demo }, index) => ({ from, to, sample: Boolean(demo), index })),
  ...recorded.map(({ departure, arrival }) => ({
    ...{ from: departure, to: arrival, sample: false, index: null },
  })),
];

// One link for both directions. A flown route is never shown as an example.
export function network(routes: Route[]): { airports: Airport[]; links: Link[] } {
  const links = new Map<string, Link>();
  for (const route of routes) {
    if (!route.from || !route.to || route.from === route.to) continue;
    const key = [route.from, route.to].sort().join();
    const link = links.get(key);
    if (!link) links.set(key, { ...route, flights: route.sample ? 0 : 1 });
    else {
      if (!route.sample) link.flights += 1;
      link.sample &&= route.sample;
      link.index ??= route.index;
    }
  }
  const airports = new Map<string, Airport>();
  for (const { from, to } of links.values())
    for (const code of [from, to]) {
      const airport = airports.get(code) ?? { code, routes: 0 };
      airport.routes += 1;
      airports.set(code, airport);
    }
  return {
    airports: [...airports.values()].sort(
      (a, b) => b.routes - a.routes || (a.code < b.code ? -1 : 1),
    ),
    links: [...links.values()],
  };
}
